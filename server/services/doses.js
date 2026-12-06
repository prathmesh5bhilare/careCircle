import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import DoseLog from '../models/DoseLog.js';
import Medication from '../models/Medication.js';
import Patient from '../models/Patient.js';

export function calendarDay(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return [values.year, values.month, values.day].join('-');
}

function scheduledInstant(day, time, timezone) {
  const desired = Date.parse(day + 'T' + time + ':00Z');
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
  let instant = desired;
  for (let attempt = 0; attempt < 3; attempt++) {
    const date = new Date(instant);
    const displayed = Date.parse(calendarDay(date, timezone) + 'T' + format.format(date) + ':00Z');
    if (displayed === desired) return date;
    instant += desired - displayed;
  }
  return new Date(instant);
}

export function nextScheduledCall(medications, doses, timezone, now = new Date()) {
  const today = calendarDay(now, timezone);
  const tomorrow = new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  const candidates = doses.filter(d=>['PENDING','CALLING'].includes(d.status))
    .map(d=>d.nextRetryAt || d.scheduledFor).filter(date=>date>now);
  for(const med of medications) for(const time of med.scheduleTimes){
    if(/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) candidates.push(scheduledInstant(tomorrow,time,timezone));
  }
  return candidates.length ? new Date(Math.min(...candidates.map(Number))) : null;
}

export async function ensureTodayDoseLogs(patient) {
  const now = new Date();
  const timezone = patient.timezone || 'Asia/Kolkata';
  const day = calendarDay(now, timezone);
  const meds = await Medication.find({ patientId: patient.id, isActive: true });
  for (const medication of meds) {
    for (const time of new Set(medication.scheduleTimes)) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) continue;
      const scheduledFor = scheduledInstant(day, time, timezone);
      if (medication.createdAt?.getTime() > scheduledFor.getTime() + 60_000) continue;
      if (await DoseLog.exists({ medicationId: medication.id, scheduledFor })) continue;
      const id = createHash('sha256').update(medication.id + day + time).digest('hex').slice(0, 24);
      try {
        await DoseLog.updateOne({ _id: id }, { $setOnInsert: { patientId: patient.id, medicationId: medication.id, scheduledFor, scheduledTimeStr: time } }, { upsert: true });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
  }
}

export function notify(io, familyId, event, data) {
  io.to('family:' + familyId).emit(event, data);
}

export async function publishDose(io, dose, event = 'dose:updated') {
  const patient = await Patient.findById(dose.patientId).select('familyId personalOwner');
  if(patient)io.to(patient.personalOwner?'account:'+patient.personalOwner:'family:'+patient.familyId).emit(event,{id:dose.id,status:dose.status,patientId:patient.id});
}

export async function confirmDose(id, patientId, via, io, extra = {}) {
  const dose = await mongoose.connection.transaction(async session => {
    const updated = await DoseLog.findOneAndUpdate(
      { _id: id, patientId, status: { $in: ['PENDING', 'CALLING', 'MISSED'] }, ...extra },
      { status: 'TAKEN', confirmedVia: via, confirmedAt: new Date(), nextRetryAt: null, exotelKeypadUntil: null },
      { new: true, session }
    );
    if (!updated) return null;
    const medication = await Medication.findById(updated.medicationId).session(session);
    if (!medication?.isActive) throw Object.assign(new Error('Medication is no longer active.'), { status: 409 });
    medication.stockRemaining = Math.max(0, medication.stockRemaining - medication.tabletsPerDose);
    await medication.save({ session });
    return updated;
  });
  if (dose) await publishDose(io, dose);
  return dose;
}

