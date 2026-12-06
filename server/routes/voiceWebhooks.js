import express from 'express';
import twilio from 'twilio';
import mongoose from 'mongoose';
import DoseLog from '../models/DoseLog.js';
import { confirmDose, publishDose } from '../services/doses.js';
import { callConfigured, voiceUrl } from '../services/callScheduler.js';
import { exotelMode } from '../services/exotelCalls.js';

const router = express.Router();
router.use(express.urlencoded({ extended: false, limit: '16kb' }));
router.use(async (req, res, next) => {
  if (exotelMode() || !process.env.PUBLIC_URL || !callConfigured()) return res.sendStatus(503);
  const valid = twilio.validateRequest(process.env.TWILIO_AUTH_TOKEN, req.get('x-twilio-signature') || '', new URL(req.originalUrl, process.env.PUBLIC_URL).href, req.body || {});
  if (!valid) return res.sendStatus(403);
  if (!mongoose.isObjectIdOrHexString(req.query.doseId) || typeof req.query.attempt !== 'string') return res.sendStatus(400);
  req.dose = await DoseLog.findOne({ _id: req.query.doseId, callAttempt: req.query.attempt, status: 'CALLING' });
  next();
});

router.post('/prompt', async (req, res) => {
  const response = new twilio.twiml.VoiceResponse();
  const dose = await req.dose?.populate('medicationId patientId');
  if (dose?.medicationId?.isActive && dose.patientId) {
    const gather = response.gather({ numDigits: 1, timeout: 10, action: voiceUrl('gather', dose), method: 'POST' });
    const { preferredLanguage } = dose.patientId;
    const cue = dose.medicationId.visualCue;
    const english = preferredLanguage === 'en-IN';
    if (preferredLanguage === 'mr-IN') {
      gather.say({ voice: 'Google.mr-IN-Standard-A', language: 'mr-IN' },
        dose.practice ? 'नमस्कार. ही केअर सर्कलची चाचणी आहे. औषध घेऊ नका. चाचणीची पुष्टी करण्यासाठी एक दाबा. पुन्हा ऐकण्यासाठी दोन दाबा.' :
          'नमस्कार. औषध घेण्याची वेळ झाली आहे. ' + cue + '. औषध घेतल्यानंतर एक दाबा. पुन्हा ऐकण्यासाठी दोन दाबा.');
    } else gather.say({ voice: 'Polly.Aditi', language: english ? 'en-IN' : 'hi-IN' },
      english ? 'Medication reminder for ' + cue + '. Press 1 after taking your dose, or 2 to repeat.' :
        'Namaskar. Dawai ka samay hai. ' + cue + '. Dawai lene ke baad ek dabayein. Dobara sunne ke liye do dabayein.');
  }
  response.hangup();
  res.type('text/xml').send(response.toString());
});

router.post('/gather', async (req, res) => {
  const response = new twilio.twiml.VoiceResponse();
  const dose = req.dose;
  if (dose && req.body.Digits === '1') {
    await confirmDose(dose.id, dose.patientId, 'IVR_KEYPAD', req.app.get('io'), { callAttempt: dose.callAttempt, status: 'CALLING' });
    await dose.populate('patientId', 'preferredLanguage');
    if (dose.patientId?.preferredLanguage === 'mr-IN') {
      response.say({ voice: 'Google.mr-IN-Standard-A', language: 'mr-IN' }, dose.practice ? 'धन्यवाद. चाचणी यशस्वी झाली.' : 'धन्यवाद. औषध घेतल्याची नोंद झाली आहे.');
    } else {
      response.say('Dose confirmation received.');
    }
    response.hangup();
  } else if (dose && req.body.Digits === '2') {
    response.redirect(voiceUrl('prompt', dose));
  } else {
    response.hangup();
  }
  res.type('text/xml').send(response.toString());
});

router.post('/status', async (req, res) => {
  const dose = req.dose;
  if (dose) {
    const status = dose.attemptCount >= 3 ? 'MISSED' : 'PENDING';
    const updated = await DoseLog.findOneAndUpdate({ _id: dose.id, callAttempt: dose.callAttempt, status: 'CALLING' }, { status }, { new: true });
    if (updated) await publishDose(req.app.get('io'), updated, status === 'MISSED' ? 'dose:missed' : 'dose:updated');
  }
  res.sendStatus(204);
});

export default router;

