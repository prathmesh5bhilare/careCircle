import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

const PatientSchema = new mongoose.Schema({
  demo: {type:Boolean,default:false},
  scheduleRevision:{type:Number,default:0},
  personalOwner:{type:mongoose.Schema.Types.ObjectId,index:true},relationship:String,
  trialCallNumber: String,
  exotelCallNumber: String,
  conditions: [String],
  contacts: [{ name: String, phone: String }],
  emergencyEnabled: { type: Boolean, default: false },
  timezone: { type: String, default: 'Asia/Kolkata' },
  familyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Family' },
  name: { type: String, required: true },
  age: { type: Number, default: 68 },
  bloodGroup: { type: String, default: 'Unknown' },
  allergies: [{ type: String, lowercase: true }],
  phoneNumber: { type: String, default: '' },
  preferredLanguage: { type: String, enum: ['mr-IN', 'hi-IN', 'en-IN'], default: 'hi-IN' },
  emergencyToken: { type: String, unique: true, default: () => randomUUID() },
  vitals: [{
    bmi:Number,
    systolic: Number,
    diastolic: Number,
    glucose: Number,
    spo2: Number,
    pulse: Number,
    notes: String,
    bp: String,
    sugar: String,
    recordedAt: { type: Date, default: Date.now }
  }]
});

export default mongoose.model('Patient', PatientSchema);
