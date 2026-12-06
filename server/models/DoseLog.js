import mongoose from 'mongoose';

const DoseLogSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  medicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medication', required: true },
  scheduledTimeStr: { type: String, required: true },
  scheduledFor: { type: Date, required: true, index: true },
  status: {
    type: String,
    enum: ['PENDING', 'CALLING', 'TAKEN', 'MISSED', 'SKIPPED'],
    default: 'PENDING'
  },
  confirmedVia: {
    type: String,
    enum: ['IVR_KEYPAD', 'QR_SCAN', 'CAREGIVER_MANUAL', null],
    default: null
  },
  attemptCount: { type: Number, default: 0 },
  nextRetryAt: { type: Date, default: null },
  callAttempt: String,
  practice: Boolean,
  trialCallAttemptedAt: Date,
  exotelCallAttemptedAt: Date,
  exotelKeypadUntil: Date,
  lastCallSid: { type: String, default: null },
  confirmedAt: { type: Date, default: null }
});

export default mongoose.model('DoseLog', DoseLogSchema);
