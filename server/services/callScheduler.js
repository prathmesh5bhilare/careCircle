import twilio from 'twilio';
import { randomUUID } from 'node:crypto';
import DoseLog from '../models/DoseLog.js';
import Medication from '../models/Medication.js';
import Patient from '../models/Patient.js';
import Account from '../models/Account.js';
import { ensureTodayDoseLogs, publishDose } from './doses.js';

export const trialCalls = () => process.env.TWILIO_CALL_MODE === 'trial-template';
export const trialScheduleEnabled = patient => Boolean(patient.phoneNumber && patient.trialCallNumber === patient.phoneNumber);
export const callConfigured = () => Boolean(process.env.TWILIO_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VIRTUAL_NUMBER && (trialCalls() || process.env.PUBLIC_URL));
export const voiceUrl = (route, dose) => new URL('/api/voice/' + route + '?doseId=' + dose.id + '&attempt=' + dose.callAttempt, process.env.PUBLIC_URL).href;

export async function triggerOutboundCall(dose, io, { scheduled = false } = {}) {
  if (!callConfigured()) throw Object.assign(new Error('Live calling is unavailable. Use the simulator.'), { status: 503 });
  const [patient, medication] = await Promise.all([Patient.findById(dose.patientId), Medication.findById(dose.medicationId)]);
  if (patient?.demo || !patient?.phoneNumber || !medication?.isActive || !await Account.exists({ familyId: patient.familyId, role: 'OWNER' })) throw Object.assign(new Error('An active medication and patient phone number are required.'), { status: 409 });
  const trial = trialCalls();
  if (trial && scheduled && !trialScheduleEnabled(patient)) return;
  const claimed = await DoseLog.findOneAndUpdate({
    ...(trial ? { trialCallAttemptedAt: null } : {}),
    _id: dose.id, status: { $in: ['PENDING', 'CALLING'] }, attemptCount: { $lt: 3 },
    $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: new Date() } }]
  }, { $set: { ...(trial ? { trialCallAttemptedAt: new Date() } : {}), status: 'CALLING', nextRetryAt: new Date(Date.now() + 900_000), callAttempt: randomUUID() }, $inc: { attemptCount: 1 } }, { new: true });
  if (!claimed) throw Object.assign(new Error('This dose is already recorded or waiting for a retry.'), { status: 409 });
  try {
    const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);
    const instructions = trial ? {
      url: 'https://webhooks.twilio.com/v1/Voice/Template/voice_speech_recognition'
    } : {
      url: voiceUrl('prompt', claimed), timeLimit: 90,
      statusCallback: voiceUrl('status', claimed), statusCallbackEvent: ['completed']
    };
    const call = await client.calls.create({
      to: patient.phoneNumber, from: process.env.TWILIO_VIRTUAL_NUMBER, ...instructions
    });
    const update = trial ? [{ $set: {
      lastCallSid: call.sid,
      status: { $cond: [{ $eq: ['$status', 'CALLING'] }, 'PENDING', '$status'] },
      nextRetryAt: null
    } }] : { lastCallSid: call.sid };
    await DoseLog.updateOne({ _id: claimed.id, callAttempt: claimed.callAttempt }, update);
  } catch {
    await DoseLog.updateOne({ _id: claimed.id, callAttempt: claimed.callAttempt, status: 'CALLING' }, { status: 'PENDING' });
    throw Object.assign(new Error('The call provider could not start a call.'), { status: 502 });
  } finally {
    await publishDose(io, await DoseLog.findById(claimed.id));
  }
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
      const trialPatients = trialCalls() ? await Patient.distinct('_id', {
        _id: { $in: patientIds }, trialCallNumber: { $type: 'string', $ne: '' },
        $expr: { $eq: ['$trialCallNumber', '$phoneNumber'] }
      }) : null;
      const ready = await DoseLog.find({
        ...(trialPatients && { $and: [{ $or: [
          { scheduledFor: { $lt: cutoff } },
          { attemptCount: { $gte: 3 } },
          { patientId: { $in: trialPatients }, trialCallAttemptedAt: null }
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
            if (error.status !== 409) console.error('Scheduled call failed', error.status || error.name);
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
