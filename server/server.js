import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import { Server } from 'socket.io';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import { ZodError } from 'zod';
import api from './routes/api.js';
import voice from './routes/voiceWebhooks.js';
import { auth, identity } from './routes/auth.js';
import { startCallScheduler } from './services/callScheduler.js';
import { ensureStarterFamilies } from './services/demo.js';
import { exotelMode, exotelConfigured, exotelRecorded, exotelKeypad, exotelKeypress, exotelGreeting, exotelAudio } from './services/exotelCalls.js';

if ((process.env.JWT_SECRET || '').length < 32) throw new Error('Set JWT_SECRET to at least 32 characters.');
if (process.env.NODE_ENV === 'production' && (!process.env.MONGO_URI || !process.env.CLIENT_URL)) {
  throw new Error('Set MONGO_URI and CLIENT_URL in production.');
}
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean)
  .map((entry) => new URL(entry).origin);
const isAllowedOrigin = (origin) => !origin || allowedOrigins.includes(origin);
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST'] },
  allowRequest: (req, callback) => callback(null, isAllowedOrigin(req.headers.origin))
});
app.set('io', io);
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0));
app.use(helmet());
app.use(cors({ origin: (origin, callback) => callback(null, isAllowedOrigin(origin)) }));
app.use(morgan(':method :status :response-time ms'));
app.use('/api', (req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
  next();
});
app.get('/api/health', (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
});
app.use('/api/voice', voice);
app.use('/api', rateLimit({ windowMs: 60_000, limit: 240, message: { error: 'Too many requests. Try again shortly.' } }));
if (exotelMode() && exotelConfigured() && !exotelRecorded()) {
  app.get('/api/exotel/greeting', exotelGreeting);
  app.get('/api/exotel/audio/:token.wav', exotelAudio);
}
if (exotelKeypad() && exotelConfigured()) {
  app.head('/api/exotel/keypress', (_req, res) => res.sendStatus(200));
  app.get('/api/exotel/keypress', exotelKeypress);
}
app.use(express.json({ limit: '64kb' }));
app.use('/api/auth', auth);
app.use('/api', api);
app.use((req, res) => res.status(404).json({ error: 'Route unavailable.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof ZodError) return res.status(400).json({ error: error.issues.map(issue => [issue.path.join('.'), issue.message].filter(Boolean).join(' ')).join('. ') });
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Files must be 10 MB or smaller.' });
  if (error.name === 'MulterError') return res.status(400).json({ error: 'Invalid upload.' });
  if (error.code === 11000) {
    const keys = Object.keys(error.keyPattern || error.keyValue || {});
    if (keys.includes('email')) return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    if (keys.includes('mobile')) return res.status(409).json({ error: 'An account with this mobile number already exists. Please sign in.' });
    if (keys.includes('inviteCode')) return res.status(409).json({ error: 'Invite code conflict. Please try again.' });
    return res.status(409).json({ error: 'That record already exists.' });
  }
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error('Request failed', error.name, status);
  res.status(status).json({ error: status === 500 ? 'Something went wrong.' : error.message });
});

io.use(async (socket, next) => {
  try {
    socket.data = await identity(socket.handshake.auth?.token);
    next();
  } catch {
    next(new Error('Session unavailable.'));
  }
});
io.on('connection', socket => {
  const { account, session } = socket.data;
  socket.join(['account:'+account.id,'family:' + account.familyId, 'session:' + session.id]);
  const timer = setTimeout(() => socket.disconnect(true), Math.max(0, session.expiresAt.getTime() - Date.now()));
  socket.on('disconnect', () => clearTimeout(timer));
});

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/carecircle?replicaSet=rs0', { serverSelectionTimeoutMS: 10000 });
try {
  const { default: Family } = await import('./models/Family.js');
  const { default: Account } = await import('./models/Account.js');
  await Family.updateMany({ inviteCode: null }, { $unset: { inviteCode: 1 } });
  await Account.updateMany({ mobile: null }, { $unset: { mobile: 1 } });
  const famIndexes = await Family.collection.indexes().catch(() => []);
  const inviteIdx = famIndexes.find(i => i.key?.inviteCode && !i.sparse);
  if (inviteIdx) await Family.collection.dropIndex(inviteIdx.name);
  const accIndexes = await Account.collection.indexes().catch(() => []);
  const mobileIdx = accIndexes.find(i => i.key?.mobile && !i.sparse);
  if (mobileIdx) await Account.collection.dropIndex(mobileIdx.name);
} catch (err) {
  console.error('Index migration note:', err.message);
}
await Promise.all(Object.values(mongoose.models).map(model => model.init()));
await ensureStarterFamilies().catch(err => console.error('Starter family seed error:', err.message));
const scheduler = startCallScheduler(io);
const port = process.env.PORT || 5000;
server.listen(port, '0.0.0.0', () => console.log('CareCircle listening on port ' + port));

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, async () => {
    scheduler.stop();
    await io.close();
    await mongoose.disconnect();
  });
}

