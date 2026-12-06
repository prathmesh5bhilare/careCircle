import mongoose from 'mongoose';

const patientId = { type: mongoose.Schema.Types.ObjectId, required: true, index: true };
export const Report = mongoose.model('Report', new mongoose.Schema({
  patientId, excerpt:{type:String,select:false}, testDate:String, name: String, type: String, key: String, storage: String, notes: String,
  category: { type: String, enum: ['LAB', 'PRESCRIPTION'], default: 'LAB' }
}, { timestamps: true }));
export const Appointment = mongoose.model('Appointment', new mongoose.Schema({
  patientId, date: Date, clinician: String, location: String, notes: String,
  checklist: [{ label: String, done: Boolean }]
}, { timestamps: true }));

