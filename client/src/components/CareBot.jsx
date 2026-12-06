import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Sparkles, Mic, Send, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { request } from '../api.js';
import { exportIntakeCsv } from './exports.js';

const actions = {
  doctor:['Book digital doctor','/app/consult-doctor'],
  family:['Switch to family profile','/app/family'],self:['Open my health','/app/my-health'],
  scanner: ['Open prescription scanner', '/app/scanner'],
  marathi: ['Test Marathi IVR', '/app/medications?sim=mr'],
  safety: ['Open safety card', '/app/emergency'],
  refill: ['Open pharmacy list', '/app/family-refills'],
  vault: ['Open lab vault', '/app/vitals-labs'],
  history: ['Open intake history', '/app/history'],
  csv: ['Download full CSV', '/app/history'],
  qr: ['Open strip stickers', '/app/medications'],
};
const guides = [
  [/switch.*(aai|baba|family)|parent care|family care/i,'Choose a family mate in the context bar.','family'],
  [/consult|book.*doctor/i,'Filter by specialty, fee and language, choose the patient, then book a simulated consultation.','doctor'],
  [/pricing|cost|price/i,'The guest workspace is free to explore. The demo specialist directory lists illustrative consultation fees in rupees.','doctor'],
  [/security|private|encrypted/i,'Your personal profile is account-scoped. Invited family caregivers share family profiles. Consultation briefs are included only when sharing is enabled.','self'],
  [/my health|personal care/i,'Open My Health to manage your own medications, reports, allergies and readings.','self'],
  [
    /marathi|मराठी/i,
    'In Medication & IVR, choose मराठी under Call language. Use Simulate IVR to hear the reminder before enabling live calls.',
    'marathi',
  ],
  [
    /scan.*prescription|prescription.*scan|ocr/i,
    'Upload a clear JPEG or PNG in the scanner. Review the extracted lines and compare the salts with the original prescription.',
    'scanner',
  ],
  [
    /qr|sticker/i,
    'Open QR sticker beside an active medicine and print it. Scanning shows the due dose. The person giving the tablet confirms after it is taken.',
    'qr',
  ],
  [
    /csv/i,
    'Download all dose records available in your workspace as a CSV.',
    'csv',
  ],
  [
    /export|pdf/i,
    'Choose Doctor summary PDF in Intake history, or open Doctor visits for a one-page visit brief.',
    'history',
  ],
];
export default function CareSaathi({ token }) {
  const [open, setOpen] = useState(false),
    [messages, setMessages] = useState([]),
    [input, setInput] = useState(''),
    [busy, setBusy] = useState(false),
    [listening, setListening] = useState(false);
  const nav = useNavigate(),
    location = useLocation(),
    recognizer = useRef(null),
    bottom = useRef(null);
  const privateView = !!token && location.pathname.startsWith('/app/');
  useEffect(() => {
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const openGuide=()=>setOpen(true);window.addEventListener('care-guide-open',openGuide);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('care-guide-open',openGuide);
      window.removeEventListener('keydown', key);
      recognizer.current?.abort();
    };
  }, []);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, busy]);
  async function ask(question) {
    if (busy || !question.trim()) return;
    setInput('');
    setMessages((m) => [...m, { question }]);
    setBusy(true);
    try {
      if(privateView && /switch|open.*profile/i.test(question)){
        const {members}=await request('/bootstrap',{token});
        const mate=members.find(m=>question.toLowerCase().includes(m.name.toLowerCase()));
        if(mate){setMessages(m=>[...m,{answer:'Open '+mate.name+'’s health record.',action:'family',memberId:mate._id,label:'Switch to '+mate.name+'’s profile'}]);return;}
      }
      const guide = guides.find(([r]) => r.test(question));
      const reply = guide
        ? { answer: guide[1], action: guide[2] }
        : privateView
          ? await request('/ai/chat', {
              method: 'POST',
              body: { question },
              token,
            })
          : {
              answer:
                'Open your family workspace to ask about private records. I can guide you through scanning, language settings, QR stickers and exports here.',
            };
      setMessages((m) => [...m, reply]);
    } catch (e) {
      setMessages((m) => [...m, { answer: e.message }]);
    } finally {
      setBusy(false);
    }
  }
  async function act(action,memberId) {
    try {
      if (action === 'csv' && privateView) {
        const data = await request('/bootstrap', { token });
        if (data.patient) exportIntakeCsv(data, data.doses);
        return;
      }
      if(action==='family'&&memberId){sessionStorage.setItem('care-member',memberId);window.dispatchEvent(new Event('care-member-change'));}
      nav(actions[action][1]);
      setOpen(false);
    } catch (e) {
      setMessages((m) => [...m, { answer: e.message }]);
    }
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  function mic() {
    if (listening) {
      recognizer.current?.stop();
      return;
    }
    const speech = new Speech();
    recognizer.current = speech;
    speech.lang = navigator.language;
    speech.onresult = (e) => setInput(e.results[0][0].transcript);
    speech.onend = () => setListening(false);
    speech.onerror = () => setListening(false);
    speech.start();
    setListening(true);
  }
  return (
    <div className="carebot">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="CareSaathi"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            <header>
              <Sparkles />
              <strong>CareSaathi</strong>
              <button aria-label="Close CareSaathi" onClick={() => setOpen(false)}>
                <X size={16} />
              </button>
            </header>
            <small>
              AI care companion · Medical decisions need a clinician
            </small>
            <div className="chat-log" aria-live="polite">
              {messages.map((m, i) => (
                <div key={i} className={m.question ? 'question' : 'reply'}>
                  {m.question || m.answer}
                  {m.source && (
                    <p>
                      <a href={m.source} target="_blank" rel="noreferrer">
                        Manufacturer product information
                      </a>
                    </p>
                  )}
                  {actions[m.action] && (
                    <button onClick={() => act(m.action,m.memberId)}>
                      {m.label||actions[m.action][0]} ↗
                    </button>
                  )}
                </div>
              ))}
              {busy && <p>CareSaathi is typing…</p>}
              <span ref={bottom} />
            </div>
            <div className="chips">
              {(privateView ? [
                'Set up Marathi calls',
                'Which medicines are running low?',
                'Download full CSV',
              ] : ['How do Marathi calls work?', 'Explore family care', 'How do I book a doctor?']).map((q) => (
                <button disabled={busy} key={q} onClick={() => ask(q)}>
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
            >
              <input
                autoFocus
                aria-label="Ask CareSaathi"
                placeholder="Ask CareSaathi…"
                maxLength={800}
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                type="button"
                disabled={!Speech}
                aria-label="Dictate question"
                title={
                  Speech
                    ? 'Dictate question'
                    : 'Voice input unavailable in this browser'
                }
                onClick={mic}
              >
                <Mic color={listening ? '#10b981' : undefined} size={17} />
              </button>
              <button disabled={busy || !input.trim()} aria-label="Send">
                <Send size={17} />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
      <motion.button
        whileTap={{ scale: 0.97 }}
        className="orb"
        aria-expanded={open}
        aria-label="Open CareSaathi"
        onClick={() => setOpen(!open)}
      >
        <Sparkles /><span>CareSaathi</span>
      </motion.button>
    </div>
  );
}
