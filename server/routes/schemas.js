import { z } from 'zod';

export const label = z.string().trim().min(1).max(120);
export const notes = z.string().trim().max(2000).default('');
const phone = z.string().regex(/^\+[1-9]\d{7,14}$/, 'Enter a phone number including its country code.');
const integer = (min, max) => z.number().int().min(min).max(max);
const instant = z.iso.datetime({ offset: true });
export const patientSchema = z.object({
  name: label, age: integer(0, 130), bloodGroup: z.enum(['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  phoneNumber: z.union([phone, z.literal('')]).default(''), preferredLanguage: z.enum(['hi-IN', 'en-IN', 'mr-IN']).default('hi-IN'),
  timezone: z.string().max(80).refine(zone => {
    try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; } catch { return false; }
  }, 'Enter a valid IANA time zone.').default('Asia/Kolkata')
});
export const safetySchema = z.object({
  allergies: z.array(label).max(40), conditions: z.array(label).max(40),
  contacts: z.array(z.object({ name: label, phone })).max(8), emergencyEnabled: z.boolean()
});
export const medicationSchema = z.object({
  brandName: label, genericSalts: z.array(label).min(1).max(15),
  dosageInstruction: label, visualCue: label,
  scheduleTimes: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).min(1).max(12).transform(values => [...new Set(values)].sort()),
  stockRemaining: z.number().min(0).max(100000), lowStockThreshold: integer(0, 10000),
  tabletsPerStrip: integer(1, 100), tabletsPerDose: z.number().positive().max(20)
});
export const vitalSchema = z.object({
  bmi:z.number().positive().max(200).optional(), systolic: integer(1, 500).optional(), diastolic: integer(1, 500).optional(), glucose: integer(1, 3000).optional(),
  spo2: integer(1, 100).optional(), pulse: integer(1, 400).optional(), notes, recordedAt: instant
}).refine(data => Boolean(data.bmi || data.systolic || data.glucose || data.spo2 || data.pulse), 'Enter at least one reading.')
  .refine(data => Boolean(data.systolic) === Boolean(data.diastolic), 'Enter both blood pressure values.');
export const appointmentSchema = z.object({ date: instant, clinician: label, location: label, notes });
export const idSchema = z.string().regex(/^[a-f\d]{24}$/i);

