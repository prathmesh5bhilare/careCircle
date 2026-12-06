import mongoose from 'mongoose';

export default mongoose.model('Account', new mongoose.Schema({
  setup:{type:String,enum:['personal','personal-family'],default:'personal-family'},
  mobile:{type:String,unique:true,sparse:true},
  resetHash:{type:String,select:false},resetUntil:Date,
  email: { type: String, unique: true, required: true },
  name: { type: String, required: true },
  passwordHash: { type: String, required: true, select: false },
  familyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true },
  role: { type: String, enum: ['OWNER', 'CAREGIVER'], required: true }
}, { timestamps: true }));

