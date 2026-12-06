import mongoose from 'mongoose';

export default mongoose.model('Session', new mongoose.Schema({
  accountId: { type: mongoose.Schema.Types.ObjectId, required: true },
  expiresAt: { type: Date, expires: 0, required: true }
}));

