import mongoose from 'mongoose';
export default mongoose.model(
  'Consultation',
  new mongoose.Schema(
    {
      patientId: { type: mongoose.Schema.Types.ObjectId, index: true },
      doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
      shared: Boolean,
      brief: mongoose.Schema.Types.Mixed,
      messages: [
        { author: String, text: String, at: { type: Date, default: Date.now } },
      ],
      medicationId: mongoose.Schema.Types.ObjectId,
    },
    { timestamps: true },
  ),
);
