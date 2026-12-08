import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import Account from '../models/Account.js';
import Family from '../models/Family.js';
import Session from '../models/Session.js';

import {personalProfile} from '../services/members.js';
import {recovery} from './recovery.js';
import {createDemo} from '../services/demo.js';

export const auth = express.Router();
const login = z.object({ email: z.email().max(254).transform(value => value.toLowerCase()), password: z.string().min(10).refine(value => Buffer.byteLength(value) <= 72, 'Use a password of up to 72 bytes') });
const signup = login.extend({ setup:z.enum(['personal','personal-family']).default('personal-family'), mobile:z.string().regex(/^\+[1-9]\d{7,14}$/).optional(), name: z.string().trim().min(1).max(80), familyName: z.string().trim().min(1).max(80).optional(), inviteCode: z.string().regex(/^\d{6}$/).optional() });
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, message: { error: 'Too many attempts. Try again in 15 minutes.' } });
auth.use(recovery);
const issuer = 'carecircle';

async function respond(account, res) {
  const session = await Session.create({ accountId: account.id, expiresAt: new Date(Date.now() + 8 * 3600_000) });
  res.json({ token: jwt.sign({ sid: session.id }, process.env.JWT_SECRET, { subject: account.id, expiresIn: '8h', issuer, algorithm: 'HS256' }) });
}

export async function identity(token) {
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, { issuer, algorithms: ['HS256'] });
  } catch {
    throw Object.assign(new Error('Sign in to continue.'), { status: 401 });
  }
  const session = await Session.findOne({ _id: claims.sid, accountId: claims.sub, expiresAt: { $gt: new Date() } });
  const account = session && await Account.findById(claims.sub);
  if (!account) throw Object.assign(new Error('Session expired.'), { status: 401 });
  return { account, session };
}

export async function authenticate(req, res, next) {
  Object.assign(req, await identity(req.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]));
  next();
}

export function owner(req, res, next) {
  if (req.account.role !== 'OWNER') return res.status(403).json({ error: 'Only the family owner can do this.' });
  next();
}

auth.post(['/demo', '/family-access'], rateLimit({windowMs:3600000,limit:30}), async (req,res)=>respond(await createDemo(req.body?.familyKey),res));

auth.post(['/signup','/register'], limiter, async (req, res) => {
  const data = signup.parse(req.body);
  if(req.path==='/register'&&!data.inviteCode&&!data.familyName)data.familyName=data.name+' family';
  if ((!data.inviteCode && !data.familyName) || (data.inviteCode && data.familyName)) return res.status(400).json({ error: 'Enter either a family name or an invite code.' });
  const existingEmail = await Account.findOne({ email: data.email });
  if (existingEmail) return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  if (data.mobile) {
    const existingMobile = await Account.findOne({ mobile: data.mobile });
    if (existingMobile) return res.status(409).json({ error: 'An account with this mobile number already exists. Please sign in.' });
  }
  const passwordHash = await bcrypt.hash(data.password, 12);
  const account = await mongoose.connection.transaction(async session => {
    const family = data.inviteCode
      ? await Family.findOneAndUpdate({ inviteCode: data.inviteCode, inviteExpiresAt: { $gt: new Date() } }, { $unset: { inviteCode: 1, inviteExpiresAt: 1 } }, { session })
      : (await Family.create([{ familyName: data.familyName }], { session }))[0];
    if (!family) throw Object.assign(new Error('Invite code is invalid or expired.'), { status: 400 });
    const created=(await Account.create([{ setup:data.setup, mobile:data.mobile, name: data.name, email: data.email, passwordHash, familyId: family.id, role: data.inviteCode ? 'CAREGIVER' : 'OWNER' }], { session }))[0];
    await personalProfile(created,session);return created;
  });
  await respond(account, res);
});

auth.post('/login', limiter, async (req, res) => {
  const identifier=z.string().trim().min(1).max(254).parse(req.body.identifier||req.body.email).toLowerCase();
  const data={password:login.shape.password.parse(req.body.password)};
  const account = await Account.findOne(identifier.includes('@')?{email:identifier}:{mobile:identifier}).select('+passwordHash');
  const valid = await bcrypt.compare(data.password, account?.passwordHash || '$2b$12$MsR05MgHktl/WedJLmOtkedM2iw3OC9OVkk4JK6FVYYgaQH3pY7/O');
  if (!account || !valid) return res.status(401).json({ error: 'Invalid email or password.' });
  await respond(account, res);
});

auth.post('/logout', authenticate, async (req, res) => {
  await req.session.deleteOne();
  req.app.get('io').in('session:' + req.session.id).disconnectSockets(true);
  res.sendStatus(204);
});

auth.post('/invite', authenticate, owner, limiter, async (req, res) => {
  const inviteExpiresAt = new Date(Date.now() + 30 * 60_000);
  for (let attempt = 0; attempt < 5; attempt++) {
    const inviteCode = String(randomInt(0, 1_000_000)).padStart(6, '0');
    try {
      await Family.updateOne({ _id: req.account.familyId }, { inviteCode, inviteExpiresAt });
      return res.json({ inviteCode, inviteExpiresAt });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  res.status(503).json({ error: 'Could not generate an invite. Try again.' });
});

