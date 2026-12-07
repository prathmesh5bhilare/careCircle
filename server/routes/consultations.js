import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Patient from '../models/Patient.js';
import { readStoredFile } from '../services/storage.js';
import Doctor from '../models/Doctor.js';
import Consultation from '../models/Consultation.js';
import Medication from '../models/Medication.js';
import { Report } from '../models/Clinical.js';
import { idSchema, medicationSchema } from './schemas.js';
import { memberRoom } from '../services/members.js';
import { ensureTodayDoseLogs } from '../services/doses.js';
const router = express.Router();
const directory = [
  [
    'gp',
    'Dr. Meera Joshi',
    'General Physician',
    ['Marathi', 'Hindi', 'English'],
    400,
    true,
  ],
  ['heart', 'Dr. Arjun Shah', 'Cardiologist', ['Hindi', 'English'], 800, true],
  [
    'diabetes',
    'Dr. Neha Kulkarni',
    'Diabetologist',
    ['Marathi', 'English'],
    650,
    true,
  ],
  [
    'geriatric',
    'Dr. Sara Thomas',
    'Geriatric Care',
    ['English', 'Hindi'],
    600,
    false,
  ],
];
export async function doctors() {
  await Promise.all(
    directory.map(([code, name, specialty, languages, fee, available]) =>
      Doctor.updateOne(
        { code },
        {
          $setOnInsert: {
            code,
            name,
            specialty,
            languages,
            fee,
            available,
            simulated: true,
          },
        },
        { upsert: true },
      ),
    ),
  );
  return Doctor.find().sort({ fee: 1 });
}
router.get('/doctors', async (req, res) => res.json(await doctors()));
router.get('/', async (req, res) =>
  res.json(
    await Consultation.find({ patientId: req.patient.id })
      .populate('doctorId')
      .sort({ createdAt: -1 })
      .limit(30),
  ),
);
const notify = (req) =>
  req.app
    .get('io')
    .to(memberRoom(req.patient))
    .emit('consultation:updated', { patientId: req.patient.id });
router.post('/', async (req, res) => {
  const { doctorId, share } = z
    .object({ doctorId: idSchema, share: z.boolean() })
    .parse(req.body);
  const doctor = await Doctor.findOne({ _id: doctorId, available: true });
  if (!doctor)
    return res.status(409).json({ error: 'Specialist unavailable.' });
  let brief = null;
  if (share) {
    const [meds, reports] = await Promise.all([
      Medication.find({ patientId: req.patient.id, isActive: true }).select(
        'brandName genericSalts',
      ),
      Report.find({ patientId: req.patient.id, category: 'LAB' })
        .sort({ createdAt: -1 })
        .limit(3)
        .select('name notes testDate'),
    ]);
    brief = {
      name: req.patient.name,
      allergies: req.patient.allergies,
      meds,
      reports,
    };
  }
  const room = await Consultation.create({
    patientId: req.patient.id,
    doctorId,
    shared: share,
    brief,
    messages: [],
  });
  notify(req);
  res.status(201).json(room);
});
router.get('/:id/reports/:reportId', async (req, res) => {
  const reportId = idSchema.parse(req.params.reportId);
  const room = await Consultation.exists({
    _id: idSchema.parse(req.params.id),
    patientId: req.patient.id,
    shared: true,
    'brief.reports._id': new mongoose.Types.ObjectId(reportId),
  });
  if (!room)
    return res
      .status(404)
      .json({ error: 'Report is not shared in this room.' });
  const report = await Report.findOne({
    _id: reportId,
    patientId: req.patient.id,
  });
  if (!report) return res.status(404).json({ error: 'Report unavailable.' });
  res.type(report.type).send(await readStoredFile(report));
});
router.post('/:id/messages', async (req, res) => {
  const text = z.string().trim().min(1).max(1500).parse(req.body.text);
  const room = await Consultation.findOneAndUpdate(
    {
      _id: idSchema.parse(req.params.id),
      patientId: req.patient.id,
      'messages.199': { $exists: false },
    },
    { $push: { messages: { author: req.account.name, text, at: new Date() } } },
  );
  if (!room)
    return res
      .status(409)
      .json({ error: 'Room unavailable or message limit reached.' });
  notify(req);
  res.sendStatus(204);
});
router.post('/:id/prescription', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const data = req.patient.demo
    ? {
        brandName: 'Atorva 10',
        genericSalts: ['atorvastatin'],
        dosageInstruction: '1 tablet at bedtime after dinner',
        visualCue: 'small white oval tablet',
        scheduleTimes: ['21:00'],
        stockRemaining: 15,
        tabletsPerStrip: 15,
        lowStockThreshold: 3,
        tabletsPerDose: 1,
      }
    : medicationSchema.parse(req.body);
  if (!req.patient.demo && req.body.verified !== true)
    return res
      .status(400)
      .json({
        error:
          'Verify these details against the clinician-issued prescription.',
      });
  await mongoose.connection.transaction(async (session) => {
    const room = await Consultation.findOne({
      _id: id,
      patientId: req.patient.id,
    }).session(session);
    if (!room)
      throw Object.assign(new Error('Consultation unavailable.'), {
        status: 404,
      });
    if (room.medicationId) return;
    const salts = data.genericSalts.map((s) => s.toLowerCase().trim());
    const patient = await Patient.findByIdAndUpdate(
      req.patient.id,
      { $inc: { scheduleRevision: 1 } },
      { session, new: true },
    );
    const collision = salts.filter((s) => patient.allergies.includes(s));
    if (
      collision.length ||
      (await Medication.exists({
        patientId: req.patient.id,
        isActive: true,
        genericSalts: { $in: salts },
      }).session(session))
    )
      throw Object.assign(
        new Error(
          'Allergy or duplicate ingredient conflict. Review with the prescriber.',
        ),
        { status: 409 },
      );
    const [med] = await Medication.create(
      [{ ...data, patientId: req.patient.id }],
      { session },
    );
    room.medicationId = med.id;
    await room.save({ session });
  });
  await ensureTodayDoseLogs(req.patient);
  notify(req);
  req.app.get('io').to(memberRoom(req.patient)).emit('workspace:updated');
  res.sendStatus(204);
});
export default router;
