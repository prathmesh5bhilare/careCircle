import 'dotenv/config';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import Account from './models/Account.js';
import Medication from './models/Medication.js';
import Patient from './models/Patient.js';

const [, , patientId, email] = process.argv;
if (!mongoose.isObjectIdOrHexString(patientId) || !email || !process.env.MONGO_URI) {
  throw new Error('Set MONGO_URI and provide the legacy patient ObjectId and destination owner email.');
}

await mongoose.connect(process.env.MONGO_URI);
try {
  await mongoose.connection.transaction(async session => {
    const owner = await Account.findOne({ email: email.toLowerCase().trim(), role: 'OWNER' }).session(session);
    const patient = await Patient.findById(patientId).session(session);
    if (!owner || !patient) throw new Error('Owner account or patient unavailable.');
    if (patient.familyId && await Account.exists({ familyId: patient.familyId }).session(session)) {
      throw new Error('This patient already belongs to an authenticated workspace.');
    }
    if (await Patient.exists({ familyId: owner.familyId,personalOwner:null }).session(session)) throw new Error('The destination workspace already has a patient.');
    patient.familyId = owner.familyId;
    patient.emergencyEnabled = false;
    patient.emergencyToken = randomUUID();
    await patient.save({ session });
    const medications = await Medication.find({ patientId }).session(session);
    for (const medication of medications) {
      medication.qrCodeId = randomUUID();
      await medication.save({ session });
    }
  });
  console.log('Legacy patient adopted. Regenerate public links in the destination workspace.');
} finally {
  await mongoose.disconnect();
}

