import twilio from 'twilio';
import { randomBytes } from 'node:crypto';
import DoseLog from '../models/DoseLog.js';
import Medication from '../models/Medication.js';
import Patient from '../models/Patient.js';
import Account from '../models/Account.js';
import { ensureTodayDoseLogs, publishDose } from './doses.js';
import { exotelMode, exotelConfigured, exotelKeypad, exotelNumber, exotelRetryMs, placeExotelCall } from './exotelCalls.js';

export const trialCalls = () => !exotelMode() && process.env.TWILIO_CALL_MODE === 'trial-template';
export const phoneOptInField = () => exotelMode() ? 'exotelCallNumber' : trialCalls() ? 'trialCallNumber' : null;
const attemptField = () => exotelMode() && !exotelKeypad() ? 'exotelCallAttemptedAt' : trialCalls() ? 'trialCallAttemptedAt' : null;
export const scheduleEnabled = patient => {
  const field = phoneOptInField();
  return !field || Boolean(patient.phoneNumber && patient[field] === patient.phoneNumber);
};
export const callConfigured = () => exotelMode() ? exotelConfigured() :
  Boolean(process.env.TWILIO_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VIRTUAL_NUMBER && (trialCalls() || process.env.PUBLIC_URL));
export const voiceUrl = (route, dose) => new URL('/api/voice/' + route + '?doseId=' + dose.id + '&attempt=' + dose.callAttempt, process.env.PUBLIC_URL).href;

export async function triggerOutboundCall(dose, io, { scheduled = false } = {}) {
  if (!callConfigured()) throw Object.assign(new Error('Live calling is unavailable. Use the simulator.'), { status: 503 });
  const [patient, medication] = await Promise.all([Patient.findById(dose.patientId), Medication.findById(dose.medicationId)]);
  if (patient?.demo || !patient?.phoneNumber || !medication?.isActive || !await Account.exists({ familyId: patient.familyId, role: 'OWNER' })) throw Object.assign(new Error('An active medication and patient phone number are required.'), { status: 409 });
  if (scheduled && !scheduleEnabled(patient)) return;
  if (exotelMode() && !exotelNumber(patient.phoneNumber)) throw Object.assign(new Error('Exotel requires an Indian mobile number starting with +91.'), { status: 422 });
  const once = attemptField();
  const keypad = exotelKeypad();
  const claimedAt = Date.now();
  const claimed = await DoseLog.findOneAndUpdate({
    ...(once && { [once]: null }),
    _id: dose.id, status: { $in: ['PENDING', 'CALLING'] }, attemptCount: { $lt: 3 },
    $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: new Date() } }]
  }, { $set: {
    ...(once && { [once]: new Date(claimedAt) }),
    status: 'CALLING',
    nextRetryAt: new Date(claimedAt + (keypad ? exotelRetryMs : 900_000)),
    callAttempt: randomBytes(32).toString('hex'),
    exotelKeypadUntil: keypad ? new Date(claimedAt + 10 * 60_000) : null,
    lastCallSid: null
  }, $inc: { attemptCount: 1 } }, { new: true });
  if (!claimed) throw Object.assign(new Error('This dose is already recorded or waiting for a retry.'), { status: 409 });
  try {
    const sid = exotelMode() ? await placeExotelCall(patient, medication, claimed.callAttempt) : await placeTwilioCall(patient, claimed);
    const update = once ? [{ $set: {
      lastCallSid: sid,
      status: { $cond: [{ $eq: ['$status', 'CALLING'] }, 'PENDING', '$status'] },
      nextRetryAt: null
    } }] : { lastCallSid: sid };
    await DoseLog.updateOne({ _id: claimed.id, callAttempt: claimed.callAttempt }, update);
  } catch (error) {
    await DoseLog.updateOne({ _id: claimed.id, callAttempt: claimed.callAttempt, status: 'CALLING' }, { status: 'PENDING' });
    const message = exotelMode() && /^(Exotel rejected the call|Speech synthesis failed) \(HTTP \d{3}\)\.$/.test(error.message) ? error.message : 'The call provider could not start a call.';
    throw Object.assign(new Error(message), { status: 502 });
  } finally {
    await publishDose(io, await DoseLog.findById(claimed.id));
  }
}

async function placeTwilioCall(patient, dose) {
  const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);
  const instructions = trialCalls() ? {
    url: 'https://webhooks.twilio.com/v1/Voice/Template/voice_speech_recognition'
  } : {
    url: voiceUrl('prompt', dose), timeLimit: 90,
    statusCallback: voiceUrl('status', dose), statusCallbackEvent: ['completed']
  };
  const call = await client.calls.create({
    to: patient.phoneNumber, from: process.env.TWILIO_VIRTUAL_NUMBER, ...instructions
  });
  return call.sid;
}

export function startCallScheduler(io) {
  let running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      const familyIds = await Account.distinct('familyId', { role: 'OWNER' });
      const patientIds = await Patient.distinct('_id', { demo: { $ne: true }, familyId: { $in: familyIds } });
      for await (const patient of Patient.find({ _id: { $in: patientIds } }).cursor()) await ensureTodayDoseLogs(patient);
      const now = new Date();
      const cutoff = new Date(now.getTime() - 90 * 60_000);
      const field = phoneOptInField();
      const once = attemptField();
      const optedIn = field ? await Patient.distinct('_id', {
        _id: { $in: patientIds }, [field]: { $type: 'string', $ne: '' },
        $expr: { $eq: ['$' + field, '$phoneNumber'] }
      }) : null;
      const ready = await DoseLog.find({
        ...(optedIn && { $and: [{ $or: [
          { scheduledFor: { $lt: cutoff } },
          { attemptCount: { $gte: 3 } },
          { patientId: { $in: optedIn }, ...(once && { [once]: null }) }
        ] }] }),
        status: { $in: ['PENDING', 'CALLING'] }, scheduledFor: { $lte: now }, patientId: { $in: patientIds },
        $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: now } }]
      }).sort({ scheduledFor: -1 }).limit(500);
      for (const dose of ready) {
        if (dose.attemptCount >= 3 || dose.scheduledFor < cutoff) {
          const missed = await DoseLog.findOneAndUpdate({ _id: dose.id, status: dose.status, attemptCount: dose.attemptCount }, { status: 'MISSED' }, { new: true });
          if (missed) await publishDose(io, missed, 'dose:missed');
        } else if (callConfigured() && process.env.ENABLE_SCHEDULED_CALLS === 'true') {
          try {
            await triggerOutboundCall(dose, io, { scheduled: true });
          } catch (error) {
            if (error.status !== 409) console.error('Scheduled call failed', error.status === 502 ? error.message : error.status || error.name);
          }
        }
      }
    } catch (error) {
      console.error('Scheduler failed', error.name);
    } finally {
      running = false;
    }
  }

  const interval = setInterval(tick, 60_000);
  void tick();
  return { stop: () => clearInterval(interval) };
}
