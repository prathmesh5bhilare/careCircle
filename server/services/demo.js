import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { Report } from '../models/Clinical.js';
import Family from '../models/Family.js';
import Account from '../models/Account.js';
import Patient from '../models/Patient.js';
import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';
import { calendarDay } from './doses.js';

export function createDemo() {
  return mongoose.connection.transaction(async (session) => {
    const [family] = await Family.create(
      [{ familyName: 'Deshmukh family · Demo' }],
      { session },
    );
    const [account] = await Account.create(
      [
        {
          familyId: family.id,
          role: 'OWNER',
          name: 'Demo caregiver',
          email: randomUUID() + '@demo.invalid',
          passwordHash: randomUUID(),
        },
      ],
      { session },
    );
    await Patient.create([{_id:account.id,personalOwner:account.id,familyId:family.id,name:'Prathmesh · Demo',age:35,bloodGroup:'O+',demo:true,vitals:[{bmi:23.4,systolic:118,diastolic:76,glucose:92,pulse:70,recordedAt:new Date()}]},{name:'Baba',relationship:'Father',age:70,familyId:family.id,demo:true}],{session,ordered:true});
    const past = (days) => new Date(Date.now() - days * 86400000);
    const [patient] = await Patient.create(
      [
        {
          familyId: family.id,
          demo: true,
          name: 'Aai', relationship:'Mother',
          age: 68,
          bloodGroup: 'B+',
          allergies: ['ibuprofen'],
          preferredLanguage: 'mr-IN',
          vitals: Array.from({ length: 14 }, (_, i) => ({
            recordedAt: past(i),
            systolic: 124 + (i % 6),
            diastolic: 80 + (i % 3),
            glucose: 110 + (i % 7),
            pulse: 72 + (i % 4),
            spo2: 98,
          })),
        },
      ],
      { session },
    );
    await Report.create(
      [
        {
          patientId: patient.id,
          name: 'Sample fasting glucose.pdf',
          category: 'LAB',
          type: 'application/pdf',
          storage: 'demo',
          key: 'sample-lab',
          testDate: calendarDay(past(2), 'Asia/Kolkata'),
          notes: 'Bring this sample result to the next visit.',
        },
      ],
      { session },
    );
    const meds = await Medication.create(
      [
        {
          brandName: 'Telma 40',
          genericSalts: ['telmisartan'],
          scheduleTimes: ['09:00'],
          stockRemaining: 4,
        },
        {
          brandName: 'Glycomet',
          genericSalts: ['metformin'],
          scheduleTimes: ['21:00'],
          stockRemaining: 22,
        },
      ].map((med) => ({ ...med, patientId: patient.id, createdAt: past(16) })),
      { session, ordered: true },
    );
    const logs = [];
    for (let i = 0; i < 14; i++)
      for (const med of meds) {
        const scheduledTimeStr = med.scheduleTimes[0];
        const scheduledFor = new Date(
          calendarDay(past(i), 'Asia/Kolkata') +
            'T' +
            scheduledTimeStr +
            ':00+05:30',
        );
        if (scheduledFor > Date.now()) continue;
        const taken = i % 6 !== 3;
        logs.push({
          patientId: patient.id,
          medicationId: med.id,
          scheduledTimeStr,
          scheduledFor,
          status: taken ? 'TAKEN' : 'MISSED',
          confirmedVia: taken ? 'IVR_KEYPAD' : null,
          confirmedAt: taken ? scheduledFor : null,
        });
      }
    await DoseLog.insertMany(logs, { session });
    return account;
  });
}
