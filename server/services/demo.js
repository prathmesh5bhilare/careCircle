import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Appointment, Report } from '../models/Clinical.js';
import Family from '../models/Family.js';
import Account from '../models/Account.js';
import Patient from '../models/Patient.js';
import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';
import { calendarDay } from './doses.js';

export const FAMILY_PROFILES = {
  bhilare: {
    familyName: 'Bhilare Family',
    caregiverName: 'Prathmesh Bhilare',
    email: 'bhilare@carecircle.in',
    password: 'BhilareCare@2026',
    selfName: 'Prathmesh',
    selfAge: 34,
    selfBlood: 'O+',
    members: [
      {
        name: 'Aai (Sunita)',
        relationship: 'Mother',
        age: 67,
        bloodGroup: 'B+',
        allergies: ['ibuprofen', 'penicillin'],
        conditions: ['Hypertension', 'Type 2 Diabetes'],
        preferredLanguage: 'mr-IN',
        meds: [
          {
            brandName: 'Telma 40',
            genericSalts: ['telmisartan'],
            dosageInstruction: '1 tablet after breakfast',
            visualCue: 'small white round BP tablet',
            scheduleTimes: ['09:00'],
            stockRemaining: 4,
          },
          {
            brandName: 'Glycomet 500 SR',
            genericSalts: ['metformin'],
            dosageInstruction: '1 tablet after dinner',
            visualCue: 'oval white sugar tablet',
            scheduleTimes: ['21:00'],
            stockRemaining: 22,
          },
        ],
        reports: [
          {
            name: 'Fasting Blood Glucose Report.pdf',
            category: 'LAB',
            notes: 'Fasting glucose 108 mg/dL, HbA1c 6.4% — well controlled.',
          },
          {
            name: 'Cardiology Prescription - Dr. Kulkarni.pdf',
            category: 'PRESCRIPTION',
            notes: 'Continue Telma 40 mg once daily after breakfast.',
          },
        ],
        appointment: {
          clinician: 'Dr. Anjali Kulkarni (Cardiology)',
          location: 'Sahyadri Speciality Clinic, Pune',
          notes: '3-month BP & HbA1c follow-up',
          checklist: [
            { label: 'Carry fasting blood sugar report', done: true },
            { label: 'Check morning BP log', done: false },
          ],
        },
      },
      {
        name: 'Baba (Rajendra)',
        relationship: 'Father',
        age: 71,
        bloodGroup: 'A+',
        allergies: ['sulfa drugs'],
        conditions: ['Hyperlipidemia', 'Mild Arthritis'],
        preferredLanguage: 'mr-IN',
        meds: [
          {
            brandName: 'Atorva 10',
            genericSalts: ['atorvastatin'],
            dosageInstruction: '1 tablet at bedtime',
            visualCue: 'small white oval cholesterol tablet',
            scheduleTimes: ['21:30'],
            stockRemaining: 16,
          },
          {
            brandName: 'Ecosprin 75',
            genericSalts: ['aspirin'],
            dosageInstruction: '1 tablet after lunch',
            visualCue: 'tiny white heart tablet',
            scheduleTimes: ['13:30'],
            stockRemaining: 5,
          },
        ],
        reports: [
          {
            name: 'Lipid Profile & Renal Panel.pdf',
            category: 'LAB',
            notes: 'LDL 96 mg/dL, Serum Creatinine 0.95 mg/dL — within target.',
          },
        ],
        appointment: {
          clinician: 'Dr. Sameer Deshpande (General Medicine)',
          location: 'Deenanath Clinic, Pune',
          notes: 'Annual lipid & cardiac review',
          checklist: [{ label: 'Bring updated medication strip list', done: true }],
        },
      },
    ],
  },
  shinde: {
    familyName: 'Shinde Family',
    caregiverName: 'Rohan Shinde',
    email: 'shinde@carecircle.in',
    password: 'ShindeCare@2026',
    selfName: 'Rohan',
    selfAge: 36,
    selfBlood: 'A+',
    members: [
      {
        name: 'Aai (Mangal)',
        relationship: 'Mother',
        age: 64,
        bloodGroup: 'O+',
        allergies: ['aspirin'],
        conditions: ['Hypothyroidism', 'Hypertension'],
        preferredLanguage: 'mr-IN',
        meds: [
          {
            brandName: 'Thyronorm 50',
            genericSalts: ['levothyroxine'],
            dosageInstruction: '1 tablet empty stomach at 7 AM',
            visualCue: 'tiny white thyroid tablet',
            scheduleTimes: ['07:00'],
            stockRemaining: 18,
          },
          {
            brandName: 'Amlokind 5',
            genericSalts: ['amlodipine'],
            dosageInstruction: '1 tablet after breakfast',
            visualCue: 'white round BP tablet',
            scheduleTimes: ['09:00'],
            stockRemaining: 3,
          },
        ],
        reports: [
          {
            name: 'Thyroid Function Panel (TSH).pdf',
            category: 'LAB',
            notes: 'TSH 2.8 mIU/L — stable on 50 mcg dose.',
          },
        ],
        appointment: {
          clinician: 'Dr. Meera Joshi (Endocrinology)',
          location: 'Jupiter Hospital OPD, Thane',
          notes: 'Quarterly thyroid review',
          checklist: [{ label: 'Morning TSH test prior to visit', done: true }],
        },
      },
      {
        name: 'Baba (Suresh)',
        relationship: 'Father',
        age: 69,
        bloodGroup: 'B+',
        allergies: ['ibuprofen'],
        conditions: ['Type 2 Diabetes'],
        preferredLanguage: 'mr-IN',
        meds: [
          {
            brandName: 'Janumet 50/500',
            genericSalts: ['sitagliptin', 'metformin'],
            dosageInstruction: '1 tablet after dinner',
            visualCue: 'pinkish oval diabetes tablet',
            scheduleTimes: ['21:00'],
            stockRemaining: 14,
          },
        ],
        reports: [
          {
            name: 'HbA1c & Post-Meal Sugar Report.pdf',
            category: 'LAB',
            notes: 'HbA1c 6.7%, PPBS 134 mg/dL.',
          },
        ],
      },
    ],
  },
  bohara: {
    familyName: 'Bohara Family',
    caregiverName: 'Aarav Bohara',
    email: 'bohara@carecircle.in',
    password: 'BoharaCare@2026',
    selfName: 'Aarav',
    selfAge: 32,
    selfBlood: 'B+',
    members: [
      {
        name: 'Maa (Kavita)',
        relationship: 'Mother',
        age: 63,
        bloodGroup: 'AB+',
        allergies: ['penicillin'],
        conditions: ['Osteoarthritis', 'Vitamin D Deficiency'],
        preferredLanguage: 'hi-IN',
        meds: [
          {
            brandName: 'Shelcal 500',
            genericSalts: ['calcium carbonate', 'vitamin d3'],
            dosageInstruction: '1 tablet after lunch',
            visualCue: 'large white oval calcium tablet',
            scheduleTimes: ['13:30'],
            stockRemaining: 24,
          },
          {
            brandName: 'Pan 40',
            genericSalts: ['pantoprazole'],
            dosageInstruction: '1 tablet before breakfast',
            visualCue: 'yellow enteric-coated tablet',
            scheduleTimes: ['08:00'],
            stockRemaining: 4,
          },
        ],
        reports: [
          {
            name: 'Vitamin D & Bone Density Report.pdf',
            category: 'LAB',
            notes: '25-OH Vitamin D: 34 ng/mL (normalized).',
          },
        ],
        appointment: {
          clinician: 'Dr. Rakesh Verma (Orthopedics)',
          location: 'Apollo Spectra, Mumbai',
          notes: 'Knee mobility & calcium follow-up',
          checklist: [{ label: 'Carry knee X-ray summary', done: false }],
        },
      },
      {
        name: 'Pita (Mahesh)',
        relationship: 'Father',
        age: 68,
        bloodGroup: 'O+',
        allergies: ['sulfa drugs'],
        conditions: ['Hypertension'],
        preferredLanguage: 'hi-IN',
        meds: [
          {
            brandName: 'Losar 50',
            genericSalts: ['losartan'],
            dosageInstruction: '1 tablet morning',
            visualCue: 'white scored BP tablet',
            scheduleTimes: ['09:00'],
            stockRemaining: 19,
          },
        ],
        reports: [
          {
            name: 'ECG & Blood Pressure Summary.pdf',
            category: 'LAB',
            notes: 'Normal sinus rhythm, resting BP 124/80 mmHg.',
          },
        ],
      },
    ],
  },
  paramane: {
    familyName: 'Paramane Family',
    caregiverName: 'Sneha Paramane',
    email: 'paramane@carecircle.in',
    password: 'ParamaneCare@2026',
    selfName: 'Sneha',
    selfAge: 31,
    selfBlood: 'O-',
    members: [
      {
        name: 'Aai (Vandana)',
        relationship: 'Mother',
        age: 65,
        bloodGroup: 'A+',
        allergies: ['ibuprofen'],
        conditions: ['Type 2 Diabetes', 'Hyperlipidemia'],
        preferredLanguage: 'mr-IN',
        meds: [
          {
            brandName: 'Glimestar M1',
            genericSalts: ['glimepiride', 'metformin'],
            dosageInstruction: '1 tablet before breakfast',
            visualCue: 'pale yellow capsule-shaped tablet',
            scheduleTimes: ['08:30'],
            stockRemaining: 5,
          },
          {
            brandName: 'Rosuvas 10',
            genericSalts: ['rosuvastatin'],
            dosageInstruction: '1 tablet at night',
            visualCue: 'small pink round tablet',
            scheduleTimes: ['21:30'],
            stockRemaining: 20,
          },
        ],
        reports: [
          {
            name: 'Comprehensive Metabolic & Lipid Panel.pdf',
            category: 'LAB',
            notes: 'HbA1c 6.5%, Total Cholesterol 172 mg/dL.',
          },
        ],
        appointment: {
          clinician: 'Dr. Priya Nair (Diabetology)',
          location: 'Ruby Hall Clinic, Pune',
          notes: 'Quarterly diabetes & lipid check',
          checklist: [{ label: 'Log 7-day fasting sugar readings', done: true }],
        },
      },
      {
        name: 'Baba (Prakash)',
        relationship: 'Father',
        age: 70,
        bloodGroup: 'B+',
        allergies: ['amoxicillin'],
        conditions: ['Mild Asthma', 'Hypertension'],
        preferredLanguage: 'mr-IN',
        meds: [
          {
            brandName: 'Montair LC',
            genericSalts: ['montelukast', 'levocetirizine'],
            dosageInstruction: '1 tablet at bedtime',
            visualCue: 'beige oval night tablet',
            scheduleTimes: ['22:00'],
            stockRemaining: 15,
          },
        ],
        reports: [
          {
            name: 'Pulmonary Function & SpO2 Report.pdf',
            category: 'LAB',
            notes: 'SpO2 98%, clear breath sounds.',
          },
        ],
      },
    ],
  },
  jadhav: {
    familyName: 'Jadhav Family',
    caregiverName: 'Vikram Jadhav',
    email: 'jadhav@carecircle.in',
    password: 'JadhavCare@2026',
    selfName: 'Vikram',
    selfAge: 35,
    selfBlood: 'B+',
    members: [
      {
        name: 'Aai (Usha)',
        relationship: 'Mother',
        age: 66,
        bloodGroup: 'O+',
        allergies: ['diclofenac'],
        conditions: ['Hypertension', 'Mild Anemia'],
        preferredLanguage: 'mr-IN',
        meds: [
          {
            brandName: 'Stamlo 5',
            genericSalts: ['amlodipine'],
            dosageInstruction: '1 tablet after breakfast',
            visualCue: 'small white round BP tablet',
            scheduleTimes: ['09:00'],
            stockRemaining: 17,
          },
          {
            brandName: 'Autrin',
            genericSalts: ['ferrous fumarate', 'folic acid', 'vitamin b12'],
            dosageInstruction: '1 capsule after lunch',
            visualCue: 'dark red oval iron capsule',
            scheduleTimes: ['14:00'],
            stockRemaining: 4,
          },
        ],
        reports: [
          {
            name: 'Complete Blood Count (CBC) Report.pdf',
            category: 'LAB',
            notes: 'Hemoglobin improved to 12.1 g/dL.',
          },
        ],
        appointment: {
          clinician: 'Dr. Nitin Patil (General Physician)',
          location: 'KIMS Multispeciality, Satara',
          notes: 'Hemoglobin & BP follow-up',
          checklist: [{ label: 'Carry latest CBC report', done: true }],
        },
      },
      {
        name: 'Baba (Dattatray)',
        relationship: 'Father',
        age: 72,
        bloodGroup: 'A+',
        allergies: ['aspirin'],
        conditions: ['Type 2 Diabetes', 'Hypertension'],
        preferredLanguage: 'mr-IN',
        meds: [
          {
            brandName: 'Metlong 500',
            genericSalts: ['metformin'],
            dosageInstruction: '1 tablet after dinner',
            visualCue: 'white oblong sugar tablet',
            scheduleTimes: ['21:00'],
            stockRemaining: 21,
          },
        ],
        reports: [
          {
            name: 'Fasting Blood Glucose Report.pdf',
            category: 'LAB',
            notes: 'Fasting glucose 112 mg/dL, BP 126/82 mmHg.',
          },
        ],
      },
    ],
  },
};

export async function createDemo(familyKey = 'bhilare') {
  const key = String(familyKey || 'bhilare').toLowerCase();
  const profile = FAMILY_PROFILES[key] || FAMILY_PROFILES.bhilare;

  const existing = await Account.findOne({ email: profile.email });
  if (existing) return existing;

  const passwordHash = await bcrypt.hash(profile.password, 10);

  return mongoose.connection.transaction(async (session) => {
    const [family] = await Family.create(
      [{ familyName: profile.familyName }],
      { session },
    );
    const [account] = await Account.create(
      [
        {
          familyId: family.id,
          role: 'OWNER',
          name: profile.caregiverName,
          email: profile.email,
          passwordHash,
        },
      ],
      { session },
    );

    const past = (days) => new Date(Date.now() - days * 86400000);

    await Patient.create(
      [
        {
          _id: account.id,
          personalOwner: account.id,
          familyId: family.id,
          name: profile.selfName,
          age: profile.selfAge,
          bloodGroup: profile.selfBlood,
          demo: false,
          vitals: [
            {
              bmi: 23.4,
              systolic: 118,
              diastolic: 76,
              glucose: 92,
              pulse: 70,
              spo2: 99,
              recordedAt: new Date(),
            },
          ],
        },
      ],
      { session },
    );

    for (let mIdx = 0; mIdx < profile.members.length; mIdx++) {
      const m = profile.members[mIdx];
      const [patient] = await Patient.create(
        [
          {
            familyId: family.id,
            demo: false,
            name: m.name,
            relationship: m.relationship,
            age: m.age,
            bloodGroup: m.bloodGroup,
            allergies: m.allergies,
            chronicConditions: m.conditions,
            preferredLanguage: m.preferredLanguage,
            vitals: Array.from({ length: 14 }, (_, i) => ({
              recordedAt: past(i),
              systolic: 122 + ((i + mIdx) % 7),
              diastolic: 79 + ((i + mIdx) % 4),
              glucose: 106 + ((i + mIdx * 2) % 9),
              pulse: 71 + (i % 5),
              spo2: 98,
              ...(i === 0 ? { bmi: 24.1 + mIdx * 0.6 } : {}),
            })),
          },
        ],
        { session },
      );

      if (m.reports?.length) {
        await Report.create(
          m.reports.map((rep, rIdx) => ({
            patientId: patient.id,
            name: rep.name,
            category: rep.category || 'LAB',
            type: 'application/pdf',
            storage: 'demo',
            key: 'sample-lab',
            testDate: calendarDay(past(2 + rIdx * 5), 'Asia/Kolkata'),
            notes: rep.notes,
          })),
          { session },
        );
      }

      if (m.appointment) {
        await Appointment.create(
          [
            {
              patientId: patient.id,
              date: new Date(Date.now() + (3 + mIdx * 4) * 86400000),
              clinician: m.appointment.clinician,
              location: m.appointment.location,
              notes: m.appointment.notes,
              checklist: m.appointment.checklist,
            },
          ],
          { session },
        );
      }

      const meds = await Medication.create(
        m.meds.map((med) => ({
          ...med,
          patientId: patient.id,
          createdAt: past(16),
        })),
        { session, ordered: true },
      );

      const logs = [];
      for (let i = 0; i < 14; i++) {
        for (const med of meds) {
          const scheduledTimeStr = med.scheduleTimes[0];
          const scheduledFor = new Date(
            calendarDay(past(i), 'Asia/Kolkata') + 'T' + scheduledTimeStr + ':00+05:30',
          );
          if (scheduledFor > Date.now()) continue;
          const taken = (i + mIdx) % 7 !== 3;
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
      }
      if (logs.length) {
        await DoseLog.insertMany(logs, { session });
      }
    }

    return account;
  });
}

export async function ensureStarterFamilies() {
  for (const key of Object.keys(FAMILY_PROFILES)) {
    await createDemo(key);
  }
}
