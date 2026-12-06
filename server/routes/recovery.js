import express from 'express';
import mongoose from 'mongoose';
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import Account from '../models/Account.js';
import Session from '../models/Session.js';

export const recovery = express.Router();
const limit = rateLimit({
  windowMs: 900000,
  limit: 6,
  message: { error: 'Please try again later.' },
});
const hash = (value) => createHash('sha256').update(value).digest('hex');
recovery.post('/forgot', limit, async (req, res) => {
  const email = z.email().parse(req.body.email).toLowerCase();
  if (!process.env.RESET_EMAIL_KEY || !process.env.RESET_EMAIL_FROM)
    return res
      .status(503)
      .json({
        error:
          'Password reset email is unavailable. Contact the workspace administrator.',
      });
  const account = await Account.findOne({ email });
  if (account) {
    const token = randomBytes(32).toString('hex');
    await account.updateOne({
      resetHash: hash(token),
      resetUntil: new Date(Date.now() + 15 * 60000),
    });
    const link = new URL('/', process.env.CLIENT_URL);
    link.hash = 'reset=' + token;
    const delivery = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + process.env.RESET_EMAIL_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESET_EMAIL_FROM,
        to: email,
        subject: 'Reset your CareCircle password',
        text: 'Use this link within 15 minutes: ' + link.href,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!delivery.ok)
      console.error('Reset email provider failed', delivery.status);
  }
  res.json({
    message: 'If your account exists, check your email for a reset link.',
  });
});
recovery.post('/reset', limit, async (req, res) => {
  const { token, password } = z
    .object({
      token: z.string().regex(/^[a-f0-9]{64}$/),
      password: z
        .string()
        .min(10)
        .refine((v) => Buffer.byteLength(v) <= 72),
    })
    .parse(req.body);
  const passwordHash = await bcrypt.hash(password, 12);
  const id = await mongoose.connection.transaction(async (session) => {
    const account = await Account.findOneAndUpdate(
      { resetHash: hash(token), resetUntil: { $gt: new Date() } },
      { $set: { passwordHash }, $unset: { resetHash: 1, resetUntil: 1 } },
      { session },
    );
    if (!account)
      throw Object.assign(new Error('Reset link is invalid or expired.'), {
        status: 400,
      });
    await Session.deleteMany({ accountId: account._id }, { session });
    return account.id;
  });
  req.app
    .get('io')
    .in('account:' + id)
    .disconnectSockets(true);
  res.sendStatus(204);
});
