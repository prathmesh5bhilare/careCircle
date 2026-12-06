import mongoose from 'mongoose';
import { randomBytes, createHash } from 'node:crypto';
import DoseLog from '../models/DoseLog.js';
import { confirmDose, publishDose } from './doses.js';

const audioSchema = new mongoose.Schema({
  _id: String,
  wav: { type: Buffer, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }
});
const ReminderAudio = mongoose.model('ReminderAudio', audioSchema);
const digest = token => createHash('sha256').update(token).digest('hex');
const voices = {
  'mr-IN': 'mr-IN-AarohiNeural',
  'hi-IN': 'hi-IN-SwaraNeural',
  'en-IN': 'en-IN-NeerjaNeural'
};
const xml = text => text.replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[char]);
const tokenPattern = /^[a-f0-9]{64}$/;

export const exotelMode = () => process.env.CALL_PROVIDER === 'exotel';
export const exotelRecorded = () => process.env.EXOTEL_MESSAGE_MODE === 'recorded';
export const exotelKeypad = () => exotelMode() && process.env.EXOTEL_KEYPAD_ENABLED === 'true';
export const exotelRetryMs = 30 * 60_000;
export const exotelNumber = phone => /^\+91[6-9]\d{9}$/.test(phone || '');
export function exotelConfigured() {
  const env = process.env;
  if (!env.EXOTEL_ACCOUNT_SID || !env.EXOTEL_API_KEY || !env.EXOTEL_API_TOKEN || !env.EXOTEL_CALLER_ID ||
    !/^https?:\/\/(?:my\.exotel\.(?:com|in))\/[^\s]+\/exoml\/start_voice\/[^\s/]+$/.test(env.EXOTEL_FLOW_URL || '')) return false;
  const origin = URL.parse(env.PUBLIC_URL || '');
  if (exotelKeypad() && origin?.protocol !== 'https:') return false;
  if (exotelRecorded()) return true;
  return Boolean(origin?.protocol === 'https:' && env.AZURE_SPEECH_KEY && /^[a-z0-9]+$/.test(env.AZURE_SPEECH_REGION || ''));
}

async function createAudio(message, language, token = randomBytes(32).toString('hex')) {
  const locale = Object.hasOwn(voices, language) ? language : 'mr-IN';
  const response = await fetch(`https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': process.env.AZURE_SPEECH_KEY,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'riff-8khz-16bit-mono-pcm',
      'User-Agent': 'CareCircle'
    },
    body: `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${locale}"><voice name="${voices[locale]}">${xml(message)}</voice></speak>`,
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error(`Speech synthesis failed (HTTP ${response.status}).`);
  const wav = Buffer.from(await response.arrayBuffer());
  if (wav.length < 44 || wav.length > 2_000_000 || wav.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error('Speech service returned invalid WAV audio.');
  }
  await ReminderAudio.create({ _id: digest(token), wav, expiresAt: new Date(Date.now() + 10 * 60_000) });
  return token;
}

export async function placeExotelCall(patient, medication, attempt) {
  const env = process.env;
  const form = new URLSearchParams({
    From: patient.phoneNumber,
    CallerId: env.EXOTEL_CALLER_ID,
    Url: env.EXOTEL_FLOW_URL,
    TimeLimit: '90',
    TimeOut: '35'
  });
  const keypadToken = exotelKeypad() ? attempt : undefined;
  if (!exotelRecorded()) form.set('CustomField', await createAudio(medication.visualCue, patient.preferredLanguage, keypadToken));
  else if (keypadToken) form.set('CustomField', keypadToken);
  const host = env.EXOTEL_REGION === 'sg' ? 'api.exotel.com' : 'api.in.exotel.com';
  const credentials = Buffer.from(env.EXOTEL_API_KEY + ':' + env.EXOTEL_API_TOKEN).toString('base64');
  const response = await fetch(`https://${host}/v1/Accounts/${encodeURIComponent(env.EXOTEL_ACCOUNT_SID)}/Calls/connect.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + credentials },
    body: form,
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error(`Exotel rejected the call (HTTP ${response.status}).`);
  const { Call } = await response.json();
  if (!Call?.Sid) throw new Error('Exotel did not return a call ID.');
  return Call.Sid;
}

export async function exotelGreeting(req, res) {
  const token = req.query.CustomField;
  if (typeof token !== 'string' || !tokenPattern.test(token)) return res.sendStatus(404);
  const ready = await ReminderAudio.exists({ _id: digest(token), expiresAt: { $gt: new Date() } });
  if (!ready) return res.sendStatus(404);
  const url = new URL('/api/exotel/audio/' + token + '.wav', process.env.PUBLIC_URL);
  res.setHeader('Content-Type', 'text/plain');
  res.set('Content-Length', String(Buffer.byteLength(url.href)));
  if (req.method === 'HEAD') return res.end();
  res.end(url.href);
}

export async function exotelAudio(req, res) {
  const token = req.params.token;
  if (!tokenPattern.test(token)) return res.sendStatus(404);
  const audio = await ReminderAudio.findOne({ _id: digest(token), expiresAt: { $gt: new Date() } });
  if (!audio) return res.sendStatus(404);
  res.type('audio/wav').send(audio.wav);
}

export async function exotelKeypress(req, res) {
  const { CustomField: token, CallSid: sid, digits } = req.query;
  const key = typeof digits === 'string' ? digits.trim().replace(/^"(.*)"$/, '$1').trim() : '';
  if (typeof token !== 'string' || !tokenPattern.test(token) || typeof sid !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(sid) || !['1', '2'].includes(key)) return res.sendStatus(400);

  const activeAttempt = {
    callAttempt: token,
    status: 'CALLING',
    exotelKeypadUntil: { $gt: new Date() },
    $or: [{ lastCallSid: null }, { lastCallSid: sid }]
  };
  const dose = await DoseLog.findOne(activeAttempt).select('patientId attemptCount');
  if (!dose) return res.sendStatus(200);
  const io = req.app.get('io');
  if (key === '1') {
    await confirmDose(dose.id, dose.patientId, 'IVR_KEYPAD', io, activeAttempt);
  } else {
    const exhausted = dose.attemptCount >= 3;
    const updated = await DoseLog.findOneAndUpdate({ _id: dose.id, ...activeAttempt }, {
      status: exhausted ? 'MISSED' : 'PENDING',
      nextRetryAt: exhausted ? null : new Date(Date.now() + exotelRetryMs),
      exotelKeypadUntil: null
    }, { new: true });
    if (updated) await publishDose(io, updated, exhausted ? 'dose:missed' : 'dose:updated');
  }
  res.sendStatus(200);
}
