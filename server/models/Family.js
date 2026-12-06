import mongoose from 'mongoose';

const FamilySchema = new mongoose.Schema({
  inviteCode: { type: String, unique: true, sparse: true },
  inviteExpiresAt: Date,
  familyName: { type: String, required: true },
  caregivers: [{
    name: String,
    email: String,
    phone: String
  }],
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('Family', FamilySchema);
