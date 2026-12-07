import React, { useEffect, useState } from 'react';
import { PhoneCall, Volume2 } from 'lucide-react';
import { Dialog } from './Shared.jsx';

const prompts = {
  'mr-IN': [
    'नमस्कार. औषध घेण्याची वेळ झाली आहे.',
    'औषध घेतल्यानंतर एक दाबा. पुन्हा ऐकण्यासाठी दोन दाबा.',
    'धन्यवाद. सराव पूर्ण झाला.',
    'कृपया एक किंवा दोन दाबा.',
  ],
  'hi-IN': [
    'नमस्कार। दवा लेने का समय हो गया है।',
    'दवा लेने के बाद एक दबाएँ। फिर से सुनने के लिए दो दबाएँ।',
    'धन्यवाद। अभ्यास पूरा हुआ।',
    'कृपया एक या दो दबाएँ।',
  ],
  'en-IN': [
    'Medication reminder.',
    'Press one after taking the medicine. Press two to repeat.',
    'Thank you. Dose confirmed.',
    'Please press one or two.',
  ],
};
export default function IVRSimulatorModal({ dose, patient, onClose }) {
  const language = patient.preferredLanguage || 'hi-IN';
  const [intro, instructions, confirmed, invalid] =
    prompts[language] || prompts['hi-IN'];
  const full = [intro, dose.medicationId?.brandName, instructions].join(' ');
  const [message, setMessage] = useState(instructions),
    [audio, setAudio] = useState('');
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  function speak(text) {
    const synth = window.speechSynthesis;
    if (!synth) {
      setAudio('Speech playback is unavailable in this browser.');
      return;
    }
    synth.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = language;
    const voice = synth
      .getVoices()
      .find((v) => v.lang.split('-')[0] === language.split('-')[0]);
    if (voice) speech.voice = voice;
    speech.onerror = (e) => {
      if (!['interrupted', 'canceled'].includes(e.error))
        setAudio(
          'Speech playback unavailable. Check the installed voices for this language.',
        );
    };
    synth.speak(speech);
  }
  function press(key) {
    const reply =
      key === '1' ? confirmed : key === '2' ? instructions : invalid;
    setMessage(reply);
    speak(key === '2' ? full : reply);
  }
  return (
    <Dialog title="Keypad call simulator" onClose={onClose}>
      <div className="call-prompt" lang={language}>
        <PhoneCall />
        <strong>
          {intro} {dose.medicationId?.brandName}
        </strong>
        <p aria-live="polite">{message}</p>
      </div>
      <button onClick={() => speak(full)}>
        <Volume2 size={17} /> Play reminder
      </button>
      <p role="status">{audio}</p>
      <div className="keypad">
        {'123456789*0#'.split('').map((key) => (
          <button key={key} onClick={() => press(key)}>
            {key}
          </button>
        ))}
      </div>
      <small>Voice Reminder · Interactive Call</small>
    </Dialog>
  );
}
