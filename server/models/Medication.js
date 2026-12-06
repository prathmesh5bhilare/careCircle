import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

const MedicationSchema = new mongoose.Schema({
  tabletsPerStrip: { type: Number, default: 10 },
  tabletsPerDose: { type: Number, default: 1 },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  brandName: { type: String, required: true },
  genericSalts: [{ type: String, lowercase: true, trim: true }],
  dosageInstruction: { type: String, default: '1 tablet after meal' },
  visualCue: { type: String, default: 'small white tablet' },
  scheduleTimes: [{ type: String }],
  stockRemaining: { type: Number, default: 30 },
  lowStockThreshold: { type: Number, default: 5 },
  qrCodeId: { type: String, unique: true, default: () => randomUUID() },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('Medication', MedicationSchema);
