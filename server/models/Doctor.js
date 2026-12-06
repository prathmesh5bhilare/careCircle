import mongoose from 'mongoose';
export default mongoose.model(
  'Doctor',
  new mongoose.Schema({
    code: { type: String, unique: true },
    name: String,
    specialty: String,
    languages: [String],
    fee: Number,
    available: Boolean,
    simulated: { type: Boolean, default: true },
  }),
);
