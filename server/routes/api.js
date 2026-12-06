import express from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import Family from '../models/Family.js';
import Patient from '../models/Patient.js';
import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';
import { Report, Appointment } from '../models/Clinical.js';
import { extractPrescriptionFromImage, inferSaltsFromBrand } from '../services/ocrParser.js';
import { trialCalls, phoneOptInField, scheduleEnabled, callConfigured, triggerOutboundCall } from '../services/callScheduler.js';
import { exotelMode, exotelRecorded, exotelKeypad, exotelNumber } from '../services/exotelCalls.js';
import { calendarDay, confirmDose, ensureTodayDoseLogs, notify, nextScheduledCall } from '../services/doses.js';
import { fileType, storeFile, readStoredFile, deleteStoredFile } from '../services/storage.js';
import { authenticate, owner } from './auth.js';
import { appointmentSchema, idSchema, label, medicationSchema, notes, patientSchema, safetySchema, vitalSchema } from './schemas.js';

import {selectMember,sharedScope,memberEditor,memberRoom} from '../services/members.js';
import consultations from './consultations.js';
import {chat, chatLimit} from '../services/copilot.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 4, fieldSize: 4096 } });
const publicLimit = rateLimit({ windowMs: 60_000, limit: 60, message: { error: 'Too many requests. Try again shortly.' } });
const ocrLimit = rateLimit({ windowMs: 60_000, limit: 4, message: { error: 'Too many OCR requests. Try again shortly.' } });
const token = z.string().regex(/^[a-f\d-]{8,36}$/i);
const error = (status, message) => Object.assign(new Error(message), { status });
const change = req => req.app.get('io').to(memberRoom(req.patient)).emit('workspace:updated');
const scope = req => ({ patientId: req.patient.id });
const publicDoseStates = ['PENDING', 'CALLING'];

function emergencyPayload(patient, medications) {
  return {
    name: patient.name, bloodGroup: patient.bloodGroup, allergies: patient.allergies,
    conditions: patient.conditions, contacts: patient.contacts,
    salts: [...new Set(medications.flatMap(medication => medication.genericSalts))]
  };
}

router.get('/emergency/:token', publicLimit, async (req, res) => {
  const patient = await Patient.findOne({ emergencyToken: token.parse(req.params.token), emergencyEnabled: true });
  if (!patient) throw error(404, 'Emergency card unavailable.');
  const medications = await Medication.find({ patientId: patient.id, isActive: true }).select('genericSalts');
  res.json(emergencyPayload(patient, medications));
});

async function scanContext(qrCodeId) {
  const medication = await Medication.findOne({ qrCodeId: token.parse(qrCodeId), isActive: true }).select('brandName patientId');
  if (!medication) throw error(404, 'Medicine sticker unavailable.');
  const now = new Date();
  const dose = await DoseLog.findOne({
    medicationId: medication.id, status: { $in: publicDoseStates },
    scheduledFor: { $gte: new Date(now.getTime() - 90 * 60_000), $lte: now }
  }).sort({ scheduledFor: -1 }).select('scheduledFor');
  return { medication, dose };
}

router.get('/scan/:qrCodeId', publicLimit, async (req, res) => {
  const { medication, dose } = await scanContext(req.params.qrCodeId);
  res.json({ brandName: medication.brandName, doseId: dose?.id, scheduledFor: dose?.scheduledFor });
});

router.post('/scan/:qrCodeId', publicLimit, async (req, res) => {
  const doseId = idSchema.parse(req.body.doseId);
  const { medication, dose } = await scanContext(req.params.qrCodeId);
  if (dose?.id !== doseId) throw error(409, 'This dose is no longer available for confirmation.');
  const result = await confirmDose(doseId, medication.patientId, 'QR_SCAN', req.app.get('io'), { medicationId: medication.id, status: { $in: publicDoseStates } });
  if (!result) throw error(409, 'This dose has already been recorded.');
  res.json({ message: 'Dose confirmed.' });
});

router.use(authenticate,selectMember);
router.use('/consultations',consultations);
router.post('/family/members',owner,async(req,res)=>{
 const data=patientSchema.extend({relationship:label}).parse(req.body);
 const member=await Patient.create({...data,familyId:req.account.familyId,demo:req.account.email.endsWith('@demo.invalid')});
 notify(req.app.get('io'),req.account.familyId,'workspace:updated');
 res.status(201).json({id:member.id});
});
router.get('/bootstrap', async (req, res) => {
  const family = await Family.findById(req.account.familyId).select('familyName');
  const patient=req.patient;
  const members=await Patient.find({...sharedScope(req.account)}).select('name relationship preferredLanguage');
  const user = { name: req.account.name, setup:req.account.setup, role: req.account.role };
  if (!patient) return res.json({ family, user, patient: null });
  await ensureTodayDoseLogs(patient);
  const [medications, doses, reports, appointments] = await Promise.all([
    Medication.find({ patientId: patient.id, isActive: true }),
    DoseLog.find({ patientId: patient.id })
      .select('-callAttempt -exotelKeypadUntil').populate('medicationId', 'brandName genericSalts dosageInstruction').sort({ scheduledFor: -1 }),
    Report.find({ patientId: patient.id }).select('-key -storage').sort({ createdAt: -1 }),
    Appointment.find({ patientId: patient.id }).sort({ date: 1 })
  ]);
  res.json({ family, user, patient, members, selfId:req.account.id, nextCallAt:nextScheduledCall(medications,doses,patient.timezone), medications, doses, reports, appointments, trialCalls: trialCalls() && !patient.demo, exotelCalls: exotelMode() && !patient.demo, exotelRecorded: exotelRecorded(), exotelKeypad: exotelKeypad(), phoneOptInAvailable: callConfigured() && process.env.ENABLE_SCHEDULED_CALLS === 'true', callingAvailable: !patient.demo && callConfigured(), scheduledCalling: !patient.demo && scheduleEnabled(patient) && callConfigured() && process.env.ENABLE_SCHEDULED_CALLS === 'true', today: calendarDay(new Date(), patient.timezone) });
});

router.put('/patient', memberEditor, async (req, res) => {
  const profile = patientSchema.parse(req.body);
  const familyId = req.account.familyId;
  const existing=req.patient;
  if (existing && existing.timezone !== profile.timezone && await Medication.exists({ patientId: existing.id })) {
    throw error(409, 'The time zone is fixed after medication scheduling begins.');
  }
  const patient = await Patient.findOneAndUpdate({ _id: existing?._id || familyId, familyId }, { $set: profile }, { upsert: true, new: true });
  change(req);
  res.json(patient);
});

router.use(async (req, res, next) => {
  // Member access is resolved before all protected routes.
  if (!req.patient) throw error(409, 'Create the patient profile first.');
  next();
});

router.post('/ai/chat', chatLimit, chat);
router.patch(['/patient/trial-calls', '/patient/scheduled-calls'], memberEditor, async (req, res) => {
  const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body);
  const field = phoneOptInField();
  if (req.patient.demo || !field) throw error(409, 'Call preferences are unavailable.');
  if (enabled && exotelMode() && !exotelNumber(req.patient.phoneNumber)) throw error(422, 'Save your Indian mobile number with +91 first.');
  if (enabled && !/^\+[1-9]\d{6,14}$/.test(req.patient.phoneNumber)) throw error(422, 'Save your verified phone number with its country code in the patient profile first.');
  req.patient[field] = enabled ? req.patient.phoneNumber : '';
  await req.patient.save();
  change(req);
  res.sendStatus(204);
});

router.patch('/patient/language', memberEditor, async(req,res)=>{
  const preferredLanguage=patientSchema.shape.preferredLanguage.parse(req.body.preferredLanguage);
  await Patient.updateOne({_id:req.patient.id},{preferredLanguage}); change(req); res.sendStatus(204);
});
router.put('/safety', memberEditor, async (req, res) => {
  const data = safetySchema.parse(req.body);
  const rotate = req.patient.emergencyEnabled !== data.emergencyEnabled || req.patient.emergencyToken.length < 32;
  await Patient.updateOne({ _id: req.patient.id }, { $set: { ...data, ...(rotate && { emergencyToken: randomUUID() }) } });
  change(req);
  res.sendStatus(204);
});

router.post('/vitals', async (req, res) => {
  const reading = vitalSchema.parse(req.body);
  if (new Date(reading.recordedAt) > new Date(Date.now() + 60_000)) throw error(400, 'Enter a reading time in the past.');
  await Patient.updateOne({ _id: req.patient.id }, { $push: { vitals: reading } });
  change(req);
  res.sendStatus(201);
});

function conflicts(patient, medications, salts) {
  const resolvedSalts = [...new Set(salts.map(salt => salt.toLowerCase().trim()))];
  const duplicateSalts = medications.flatMap(med => resolvedSalts.filter(salt => med.genericSalts.includes(salt)).map(salt => ({ salt, existingBrand: med.brandName })));
  const allergyMatches = resolvedSalts.filter(salt => patient.allergies.some(allergy => allergy.trim().toLowerCase() === salt));
  return { resolvedSalts, duplicateSalts, allergyMatches, hasConflict: Boolean(duplicateSalts.length || allergyMatches.length) };
}

router.post('/medications/check-conflicts', async (req, res) => {
  const data = z.object({ brandName: label, genericSalts: z.array(label).max(15) }).parse(req.body);
  const active = await Medication.find({ ...scope(req), isActive: true });
  res.json(conflicts(req.patient, active, data.genericSalts.length ? data.genericSalts : inferSaltsFromBrand(data.brandName)));
});

router.post('/medications', async (req, res) => {
  const data = medicationSchema.parse(req.body);
  const medication=await mongoose.connection.transaction(async session=>{
    const patient=await Patient.findByIdAndUpdate(req.patient.id,{$inc:{scheduleRevision:1}},{session,new:true});
    const active=await Medication.find({...scope(req),isActive:true}).session(session);
    const result=conflicts(patient,active,data.genericSalts);
    if(result.allergyMatches.length)throw error(422,'Listed allergy matches: '+result.allergyMatches.join(', '));
    if(result.duplicateSalts.length&&req.body.reviewedDuplicate!==true)throw error(409,'Review the active medication salt matches before saving.');
    const [record]=await Medication.create([{...data,...scope(req)}],{session});
    return record;
  });
  await ensureTodayDoseLogs(req.patient);
  change(req);
  res.status(201).json(medication);
});

router.patch('/medications/:id/stock', async (req, res) => {
  const data = medicationSchema.pick({ stockRemaining: true, lowStockThreshold: true, tabletsPerStrip: true }).partial().parse(req.body);
  const result = await Medication.updateOne({ ...scope(req), _id: idSchema.parse(req.params.id), isActive: true }, { $set: data });
  if (!result.matchedCount) throw error(404, 'Medication unavailable.');
  change(req);
  res.sendStatus(204);
});

router.delete('/medications/:id', memberEditor, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  await mongoose.connection.transaction(async session => {
    const result = await Medication.updateOne({ ...scope(req), _id: id }, { isActive: false }, { session });
    if (!result.matchedCount) throw error(404, 'Medication unavailable.');
    await DoseLog.updateMany({ ...scope(req), medicationId: id, status: { $in: publicDoseStates } }, { status: 'SKIPPED' }, { session });
  });
  change(req);
  res.sendStatus(204);
});

router.post('/doses/:id/confirm', async (req, res) => {
  const data = z.object({ simulated: z.boolean().default(false) }).parse(req.body);
  const id = idSchema.parse(req.params.id);
  const dose = await DoseLog.findOne({ ...scope(req), _id: id }).select('scheduledFor status');
  if (!dose) throw error(404, 'Dose unavailable.');
  if (dose.status === 'TAKEN') return res.sendStatus(204);
  if (dose.scheduledFor > new Date()) throw error(409, 'This dose is scheduled for later.');
  if (data.simulated) return res.json({ message: 'Simulator received keypad 1.' });
  if (!await confirmDose(id, req.patient.id, 'CAREGIVER_MANUAL', req.app.get('io'))) throw error(409, 'Dose already recorded or inactive.');
  res.sendStatus(204);
});

router.post('/doses/:id/call-now', async (req, res) => {
  const dose = await DoseLog.findOne({ ...scope(req), _id: idSchema.parse(req.params.id) });
  if (!dose) throw error(404, 'Dose unavailable.');
  if (Math.abs(Date.now() - dose.scheduledFor.getTime()) > 90 * 60_000) throw error(409, 'Live calls are available within 90 minutes of the scheduled dose.');
  await triggerOutboundCall(dose, req.app.get('io'));
  res.sendStatus(204);
});

router.post('/reports', upload.single('file'), async (req, res) => {
  if (!req.file) throw error(400, 'Select a file.');
  const meta = z.object({ notes, testDate:z.iso.date().optional(), category: z.enum(['LAB', 'PRESCRIPTION']).default('LAB') }).parse(req.body);
  const type = fileType(req.file.buffer);
  const storage = await storeFile(req.file.buffer, type);
  try {
    const report = await Report.create({ ...scope(req), ...storage, ...meta, type, name: req.file.originalname.slice(0, 180) });
    change(req);
    res.status(201).json({ id: report.id });
  } catch (failure) {
    await deleteStoredFile(storage);
    throw failure;
  }
});

router.get('/reports/:id/file', async (req, res) => {
  const report = await Report.findOne({ ...scope(req), _id: idSchema.parse(req.params.id) });
  if (!report) throw error(404, 'Report unavailable.');
  res.type(report.type).send(await readStoredFile(report));
});

router.post('/prescriptions/ocr', ocrLimit, upload.single('prescription'), async (req, res) => {
  if (!req.file) throw error(400, 'Select a prescription image.');
  if (fileType(req.file.buffer) === 'application/pdf') throw error(415, 'Use a PNG or JPEG for text extraction.');
  res.json(await extractPrescriptionFromImage(req.file.buffer));
});

router.post('/appointments', async (req, res) => {
  const data = appointmentSchema.parse(req.body);
  if (new Date(data.date) <= new Date()) throw error(400, 'Choose a future appointment time.');
  const checklist = ['Review recent lab reports', 'Review blood pressure and glucose logs', 'Verify active salts and doses', 'Prepare questions for the doctor'].map(label => ({ label, done: false }));
  const appointment = await Appointment.create({ ...scope(req), ...data, checklist });
  change(req);
  res.status(201).json(appointment);
});

router.patch('/appointments/:id/checklist/:item', async (req, res) => {
  const done = z.boolean().parse(req.body.done);
  const result = await Appointment.updateOne({ ...scope(req), _id: idSchema.parse(req.params.id), 'checklist._id': idSchema.parse(req.params.item) }, { $set: { 'checklist.$.done': done } });
  if (!result.matchedCount) throw error(404, 'Checklist item unavailable.');
  change(req);
  res.sendStatus(204);
});

router.delete('/appointments/:id', async (req, res) => {
  const result = await Appointment.deleteOne({ ...scope(req), _id: idSchema.parse(req.params.id) });
  if (!result.deletedCount) throw error(404, 'Appointment unavailable.');
  change(req);
  res.sendStatus(204);
});

export default router;

