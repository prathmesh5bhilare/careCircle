import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  FileText,
  HeartPulse,
  Phone,
  PhoneCall,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import IVRSimulatorModal from './IVRSimulatorModal.jsx';
import PublicNav from './PublicNav.jsx';
import SiteFooter from './SiteFooter.jsx';
import familyPortrait from '../assets/family-veranda.jpg';
import drMeeraJoshi from '../assets/dr-meera-joshi.jpg';
import drArjunShah from '../assets/dr-arjun-shah.jpg';
import drNehaKulkarni from '../assets/dr-neha-kulkarni.jpg';
import { Brand, Field } from './Shared.jsx';
import { request } from '../api.js';

const paths = [
  [
    Activity,
    'Manage my own health',
    'My vitals, tablets and lab reports',
    '/app/my-health',
  ],
  [
    Users,
    'Care for parents & family',
    'Regional reminders and a shared care record',
    '/app/family',
  ],
  [
    Stethoscope,
    'Consult a doctor digitally',
    'Specialist directory and consultation rooms',
    '/app/consult-doctor',
  ],
  [
    ScanLine,
    'Scan a prescription',
    'Review ingredients and allergy matches',
    '/app/scanner',
  ],
];

const pathStyles = [
  {
    card: 'bg-gradient-to-br from-emerald-50/85 via-white/75 to-teal-50/75',
    badge: 'bg-emerald-100/90 text-[#0B5D4B]',
    border: 'hover:border-emerald-500/35',
  },
  {
    card: 'bg-gradient-to-br from-orange-50/85 via-white/75 to-rose-50/75',
    badge: 'bg-orange-100/90 text-[#B44329]',
    border: 'hover:border-orange-500/35',
  },
  {
    card: 'bg-gradient-to-br from-amber-50/85 via-white/75 to-yellow-50/75',
    badge: 'bg-amber-100/90 text-amber-800',
    border: 'hover:border-amber-500/35',
  },
  {
    card: 'bg-gradient-to-br from-sky-50/85 via-white/75 to-cyan-50/75',
    badge: 'bg-sky-100/90 text-sky-800',
    border: 'hover:border-sky-500/35',
  },
];

const steps = [
  [
    'Upload a prescription',
    'Scan a clear image, check the extracted salts, and confirm the schedule.',
  ],
  [
    'Receive a regional call',
    'A scheduled reminder rings the patient’s keypad phone in Marathi, Hindi, or English.',
  ],
  [
    'Press 1 to confirm',
    'After taking the tablet, press 1. Press 2 to hear the reminder again.',
  ],
  [
    'Review care together',
    'Family members see the intake update and can share a brief in a digital consultation.',
  ],
];

const whyItems = [
  {
    Icon: Phone,
    title: 'Zero-app keypad calls',
    body: 'Parents can confirm a dose in Marathi, Hindi or English using any keypad phone.',
    badge: 'bg-emerald-100/90 text-[#0B5D4B]',
  },
  {
    Icon: ShieldCheck,
    title: 'Ingredient and allergy guard',
    body: 'Compare prescriptions with the salts and allergies on record.',
    badge: 'bg-orange-100/90 text-[#B44329]',
  },
  {
    Icon: FileText,
    title: 'Unified lab vault',
    body: 'See reports beside blood pressure, sugar and medication history.',
    badge: 'bg-amber-100/90 text-amber-800',
  },
  {
    Icon: Stethoscope,
    title: 'Digital consultations',
    body: 'Walk through a specialist visit with a consent-based patient brief.',
    badge: 'bg-sky-100/90 text-sky-800',
  },
];

const specialists = [
  {
    name: 'Meera Joshi',
    specialty: 'General Physician',
    photo: drMeeraJoshi,
    languages: 'Marathi · Hindi · English',
    badgeTone: 'bg-orange-50 text-[#9A361F] border-orange-200/80',
  },
  {
    name: 'Arjun Shah',
    specialty: 'Cardiologist',
    photo: drArjunShah,
    languages: 'Hindi · English · Marathi',
    badgeTone: 'bg-amber-50 text-amber-900 border-amber-200/80',
  },
  {
    name: 'Neha Kulkarni',
    specialty: 'Diabetologist',
    photo: drNehaKulkarni,
    languages: 'Marathi · English · Hindi',
    badgeTone: 'bg-emerald-50 text-[#0B5D4B] border-emerald-200/80',
  },
];

const faqs = [
  [
    'Does my parent need a smartphone?',
    'A keypad phone is enough for voice reminders and confirmations.',
  ],
  [
    'Who can see my records?',
    'Your personal profile belongs to your account. Invited caregivers can access the shared family profiles.',
  ],
  [
    'Can I try a consultation?',
    'Open Workspace to book an online consultation, manage prescriptions, and track daily medication schedules.',
  ],
];

const waveformBars = [
  0.34, 0.56, 0.82, 0.48, 0.94, 0.65, 0.4, 0.78, 0.98, 0.54, 0.72, 0.88, 0.44,
  0.66, 0.9, 0.5, 0.68, 0.36,
];

function VoiceWaveform({ active }) {
  return (
    <div
      aria-hidden="true"
      className="my-4 flex items-center justify-between gap-1 rounded-2xl border border-emerald-950/10 bg-[#F4EFE6]/70 px-4 py-3"
    >
      <svg
        viewBox="0 0 216 44"
        className="h-9 w-full overflow-visible"
        preserveAspectRatio="none"
      >
        {waveformBars.map((level, index) => {
          const baseHeight = Math.round(level * 28) + 6;
          const x = index * 12 + 2;
          const y = 22 - baseHeight / 2;
          return (
            <motion.rect
              key={index}
              x={x}
              width="5"
              rx="2.5"
              fill={
                active
                  ? index % 3 === 0
                    ? '#B44329'
                    : '#0B5D4B'
                  : 'rgba(11, 93, 75, 0.36)'
              }
              initial={{ height: baseHeight, y }}
              animate={
                active
                  ? {
                      height: [
                        baseHeight * 0.55,
                        Math.min(38, baseHeight * 1.28),
                        baseHeight * 0.7,
                        Math.min(36, baseHeight * 1.15),
                        baseHeight * 0.55,
                      ],
                      y: [
                        22 - (baseHeight * 0.55) / 2,
                        22 - Math.min(38, baseHeight * 1.28) / 2,
                        22 - (baseHeight * 0.7) / 2,
                        22 - Math.min(36, baseHeight * 1.15) / 2,
                        22 - (baseHeight * 0.55) / 2,
                      ],
                    }
                  : {
                      height: [baseHeight * 0.85, baseHeight, baseHeight * 0.85],
                      y: [
                        22 - (baseHeight * 0.85) / 2,
                        22 - baseHeight / 2,
                        22 - (baseHeight * 0.85) / 2,
                      ],
                    }
              }
              transition={{
                duration: active ? 0.75 + (index % 4) * 0.12 : 2.6,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: index * 0.05,
              }}
            />
          );
        })}
      </svg>
    </div>
  );
}

export default function Portal({ token, onLogin, protectedPath }) {
  const nav = useNavigate();
  const reset = useRef(
    location.hash.startsWith('#reset=') ? location.hash.slice(7) : '',
  );
  const [mode, setMode] = useState(
    reset.current ? 'reset' : protectedPath ? 'login' : null,
  );
  const [target, setTarget] = useState(protectedPath || '/app/my-health');
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(false);
  const [waveActive, setWaveActive] = useState(false);
  const [language, setLanguage] = useState('mr-IN');
  const [openFaq, setOpenFaq] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const modal = useRef(null);

  useEffect(() => {
    if (mode && !modal.current?.open) modal.current?.showModal();
  }, [mode]);

  useEffect(() => {
    if (!preview && waveActive) {
      const timer = setTimeout(() => setWaveActive(false), 1800);
      return () => clearTimeout(timer);
    }
  }, [preview, waveActive]);

  function open(path, tab = 'login') {
    if (token) {
      nav(path);
      return;
    }
    setTarget(path);
    setNotice('');
    setMode(tab);
  }

  function close() {
    setMode(null);
    setNotice('');
    if (protectedPath) nav('/');
  }

  const families = [
    ['shinde', 'Shinde Family'],
    ['bhilare', 'Bhilare Family'],
    ['bohara', 'Bohara Family'],
    ['paramane', 'Paramane Family'],
    ['jadhav', 'Jadhav Family'],
  ];

  async function openFamily(familyKey = 'bhilare') {
    setBusy(true);
    try {
      onLogin(
        (
          await request('/auth/family-access', {
            method: 'POST',
            body: { familyKey },
          })
        ).token,
      );
      nav('/app/my-health');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const r = await request('/auth/forgot', {
          method: 'POST',
          body: { email: f.email },
        });
        setNotice(r.message);
        return;
      }
      if (mode === 'reset') {
        await request('/auth/reset', {
          method: 'POST',
          body: { token: reset.current, password: f.password },
        });
        history.replaceState(null, '', '/');
        setNotice('Password updated. Sign in to continue.');
        setMode('login');
        return;
      }
      if (mode === 'register') {
        const code = (f.inviteCode || '').trim();
        if (!code) {
          delete f.inviteCode;
          f.familyName = (f.name || '').trim() + ' family';
        } else {
          f.inviteCode = code;
        }
        const cleaned = (f.mobile || '').replace(/[\s()-]+/g, '');
        if (/^0\d{10}$/.test(cleaned)) f.mobile = '+91' + cleaned.slice(1);
        else if (/^\d{10}$/.test(cleaned)) f.mobile = '+91' + cleaned;
        else if (/^91\d{10}$/.test(cleaned)) f.mobile = '+' + cleaned;
        else f.mobile = cleaned;
      }
      if (mode === 'login') {
        const cleanedId = (f.identifier || '').trim();
        const digitsOnly = cleanedId.replace(/[\s()-]+/g, '');
        if (/^\d{10}$/.test(digitsOnly)) f.identifier = '+91' + digitsOnly;
        else if (/^0\d{10}$/.test(digitsOnly))
          f.identifier = '+91' + digitsOnly.slice(1);
        else f.identifier = cleanedId;
      }
      const r = await request(
        '/auth/' + (mode === 'register' ? 'register' : 'login'),
        { method: 'POST', body: f },
      );
      onLogin(r.token, !!f.remember);
      nav(target);
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  function triggerIvrPreview() {
    setWaveActive(true);
    setPreview(true);
  }

  async function copySampleCode() {
    try {
      await navigator.clipboard.writeText('849201');
      setCopiedInvite(true);
      toast.success('Family invite code 849201 copied');
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      toast.error('Could not copy invite code.');
    }
  }

  const ask = () => window.dispatchEvent(new Event('care-guide-open'));

  return (
    <div className="portal" id="home">
      {preview && (
        <IVRSimulatorModal
          patient={{ preferredLanguage: language }}
          dose={{
            medicationId: {
              brandName: {
                'mr-IN': 'सकाळचे औषध',
                'hi-IN': 'सुबह की दवा',
                'en-IN': 'morning medicine',
              }[language],
            },
          }}
          onClose={() => setPreview(false)}
        />
      )}

      <PublicNav
        paths={paths}
        onPath={open}
        onGuide={ask}
        signedIn={!!token}
        busy={busy}
        onSignIn={() => open('/app/my-health')}
        onRegister={() => open('/app/my-health', 'register')}
        onLaunch={
          token ? () => nav('/app/consult-doctor') : () => openFamily('bhilare')
        }
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 md:pt-10 pb-8 space-y-16 md:space-y-24">
        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-2 md:pt-6">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <h1 className="text-4xl sm:text-5xl lg:text-[4rem] font-extrabold tracking-[-0.02em] leading-[1.04] text-[#0F2E24] m-0">
              Care for the people{' '}
              <em className="font-serif italic font-medium text-[#B44329] whitespace-nowrap">
                you love.
              </em>
            </h1>

            <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#355449]">
              Keep the whole family close, even from miles away. Share medicine
              reminders, health records and doctor visits in one family
              workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={
                  token
                    ? () => nav('/app/my-health')
                    : () => openFamily('bhilare')
                }
                className="inline-flex items-center gap-2 min-h-[48px] bg-[#B44329] hover:bg-[#9A361F] text-white border-[#B44329] hover:border-[#9A361F] rounded-full px-6 py-3 font-semibold shadow-md transition-all"
              >
                <span>
                  {token ? 'Open my workspace' : 'Explore Family Workspace'}
                </span>
                <ArrowRight size={18} />
              </button>

              <a
                href="#reminder"
                className="button inline-flex items-center gap-2 min-h-[48px] bg-white/80 backdrop-blur-xl hover:bg-white text-[#0F2E24] border border-white/70 rounded-full px-5 py-3 font-semibold shadow-[0_12px_32px_-8px_rgba(6,78,59,0.08)]"
              >
                <Phone size={18} className="text-[#0B5D4B]" />
                <span>Hear IVR Reminder</span>
              </a>
            </div>

            {!token && (
              <div
                className="flex flex-wrap items-center gap-2 pt-1"
                aria-label="Registered family workspaces"
              >
                <small className="text-xs font-bold uppercase tracking-wider text-[#355449] mr-1">
                  Active families:
                </small>
                {families.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    disabled={busy}
                    onClick={() => openFamily(key)}
                    className="min-h-[34px] px-3.5 py-1 rounded-full text-xs font-semibold bg-white/75 backdrop-blur-md border border-white/70 text-[#0F2E24] hover:bg-[#0B3B2D] hover:text-white hover:border-[#0B3B2D] shadow-sm transition-all"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <button
                type="button"
                onClick={() => open('/app/my-health')}
                className="min-h-0 p-0 border-0 bg-transparent shadow-none hover:bg-transparent hover:shadow-none text-sm font-semibold text-[#0B5D4B] hover:text-[#084C3E] underline-offset-4 hover:underline"
              >
                Today's health brief ↗
              </button>
              <button
                type="button"
                onClick={ask}
                className="min-h-0 p-0 border-0 bg-transparent shadow-none hover:bg-transparent hover:shadow-none text-sm font-semibold text-[#0B5D4B] hover:text-[#084C3E] underline-offset-4 hover:underline"
              >
                Ask CareSaathi ↗
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <figure className="relative isolate m-0">
              <div
                aria-hidden="true"
                className="absolute -inset-2 -z-10 rounded-[2rem_5rem_2rem_2rem] bg-gradient-to-br from-amber-300/60 via-orange-200/45 to-emerald-200/40 -rotate-2 blur-[1px]"
              />
              <div className="p-2 rounded-[1.85rem_4.75rem_1.85rem_1.85rem] bg-white/75 backdrop-blur-xl border border-white/70 shadow-[0_22px_50px_-14px_rgba(6,78,59,0.16)]">
                <img
                  src={familyPortrait}
                  alt="A mother and daughter laughing together on a sunny veranda"
                  width="1536"
                  height="1024"
                  fetchPriority="high"
                  className="block w-full aspect-[1.42] object-cover object-[50%_40%] rounded-[1.5rem_4.25rem_1.5rem_1.5rem]"
                />
              </div>
            </figure>
          </motion.div>
        </section>

        {/* 1. How can we help today? (4 Action Cards) */}
        <section
          id="care-options"
          aria-labelledby="care-path-title"
          className="space-y-6"
        >
          <h2
            id="care-path-title"
            className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F2E24]"
          >
            How can we help today?
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {paths.map(([Icon, title, desc, path], idx) => {
              const style = pathStyles[idx];
              return (
                <button
                  key={path}
                  type="button"
                  onClick={() => open(path)}
                  className={`group relative flex flex-col items-start justify-start text-left rounded-2xl p-6 min-h-[172px] backdrop-blur-xl border border-white/60 shadow-[0_12px_32px_-8px_rgba(6,78,59,0.08)] hover:-translate-y-1 transition-all duration-300 ${style.card} ${style.border}`}
                >
                  <span
                    className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${style.badge}`}
                  >
                    <Icon size={22} />
                  </span>
                  <ArrowRight
                    size={18}
                    className="absolute top-6 right-6 text-[#0F2E24]/60 group-hover:text-[#0F2E24] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-300"
                  />
                  <strong className="text-base font-bold text-[#0F2E24] leading-snug mb-1.5">
                    {title}
                  </strong>
                  <small className="text-sm font-normal text-[#355449] leading-relaxed">
                    {desc}
                  </small>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. How a reminder works + Interactive Keypad Simulator */}
        <section
          id="how"
          className="rounded-3xl p-6 md:p-8 bg-white/45 backdrop-blur-xl border border-white/60 shadow-[0_12px_32px_-8px_rgba(6,78,59,0.08)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          {/* Left Side: Connected 4-Step Flow */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F2E24]">
                How a reminder works
              </h2>
            </div>

            <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-4">
              {steps.map(([title], i) => {
                const isSelected = step === i;
                return (
                  <div key={title} className="relative flex items-stretch">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setStep(i)}
                      className={`w-full flex flex-col items-start justify-center text-left rounded-2xl p-5 min-h-[104px] backdrop-blur-xl transition-all duration-300 ${
                        isSelected
                          ? 'bg-white/95 border border-emerald-500/45 ring-2 ring-emerald-500/25 shadow-[0_0_24px_rgba(16,185,129,0.18)] text-[#0F2E24]'
                          : 'bg-white/75 border border-white/65 shadow-[0_12px_32px_-8px_rgba(6,78,59,0.08)] hover:-translate-y-1 text-[#0F2E24]'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1.5">
                        <span
                          className={`text-xs font-extrabold tracking-wider px-2.5 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-[#0B5D4B] text-white'
                              : 'bg-emerald-950/10 text-[#0B5D4B]'
                          }`}
                        >
                          0{i + 1}
                        </span>
                        {i < steps.length - 1 && (
                          <motion.span
                            aria-hidden="true"
                            animate={{ x: [0, 3, 0] }}
                            transition={{
                              duration: 1.8,
                              repeat: Infinity,
                              ease: 'easeInOut',
                              delay: i * 0.25,
                            }}
                            className={`inline-flex items-center text-xs font-bold ${
                              isSelected
                                ? 'text-emerald-700'
                                : 'text-[#0B5D4B]/50'
                            }`}
                          >
                            <ArrowRight size={15} />
                          </motion.span>
                        )}
                      </div>
                      <span className="text-base font-bold leading-snug">
                        {title}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-white/70 backdrop-blur-md border border-white/70 px-5 py-4 min-h-[68px] flex items-center">
              <AnimatePresence mode="wait">
                <motion.p
                  key={step}
                  aria-live="polite"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.18 }}
                  className="m-0 text-sm sm:text-base font-medium text-[#0F2E24]"
                >
                  <span className="font-bold text-[#0B5D4B] mr-2">
                    Step 0{step + 1}:
                  </span>
                  {steps[step][1]}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>

          {/* Right Side: Try a keypad reminder Card */}
          <aside
            id="reminder"
            className="lg:col-span-5 scroll-mt-28 rounded-2xl bg-white/90 backdrop-blur-xl border border-white/80 p-6 shadow-[0_16px_40px_-12px_rgba(6,78,59,0.12)]"
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="w-11 h-11 rounded-xl bg-orange-100/90 text-[#B44329] flex items-center justify-center shadow-sm">
                <Phone size={22} />
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B5D4B] bg-emerald-50 border border-emerald-200/70 rounded-full px-3 py-1">
                <span
                  className={`w-2 h-2 rounded-full bg-emerald-500 ${
                    waveActive ? 'animate-ping' : ''
                  }`}
                />
                {waveActive ? 'Playing voice prompt' : 'Keypad voice ready'}
              </span>
            </div>

            <h3 className="text-xl font-bold text-[#0F2E24] mb-1.5">
              Try a keypad reminder
            </h3>
            <p className="text-sm text-[#355449] mb-1">
              Hear the Marathi, Hindi, or English voice prompt and press 1 to
              confirm a dose.
            </p>

            <VoiceWaveform active={waveActive} />

            <label className="field mb-4">
              <span>Call language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="mr-IN">मराठी · Marathi</option>
                <option value="hi-IN">हिन्दी · Hindi</option>
                <option value="en-IN">English</option>
              </select>
            </label>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={triggerIvrPreview}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] bg-[#0B3B2D] hover:bg-[#084C3E] text-white border-[#0B3B2D] rounded-full px-5 py-2.5 font-semibold shadow-sm transition-all"
              >
                <span>Test IVR Call</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                aria-label="Quick trigger keypad voice call"
                onClick={triggerIvrPreview}
                className="w-11 h-11 min-h-[44px] p-0 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-900/15 text-[#0B3B2D] flex items-center justify-center shadow-sm transition-all"
              >
                <PhoneCall size={18} />
              </button>
            </div>
          </aside>
        </section>

        {/* 3. Why CareCircle? (4 Value Cards) */}
        <section id="why" className="space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F2E24]">
            Why CareCircle?
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {whyItems.map(({ Icon, title, body, badge }) => (
              <article
                key={title}
                className="rounded-2xl p-6 bg-white/75 backdrop-blur-xl border border-white/60 shadow-[0_12px_32px_-8px_rgba(6,78,59,0.08)] hover:-translate-y-1 transition-all duration-300 flex flex-col items-start"
              >
                <span
                  className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${badge}`}
                >
                  <Icon size={21} />
                </span>
                <h3 className="text-lg font-bold text-[#0F2E24] mb-2">
                  {title}
                </h3>
                <p className="text-sm text-[#355449] m-0 leading-relaxed">
                  {body}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Meet the digital specialists (Real Doctor Portraits) */}
        <section id="doctors" className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F2E24]">
              Meet the digital specialists
            </h2>
            <p className="text-base text-[#355449] max-w-2xl">
              Preview the simulated specialist directory and consultation
              experience.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {specialists.map(
              ({ name, specialty, photo, languages, badgeTone }) => (
                <article
                  key={name}
                  className="rounded-2xl p-6 bg-white/75 backdrop-blur-xl border border-white/60 shadow-[0_12px_32px_-8px_rgba(6,78,59,0.08)] hover:-translate-y-1 transition-all duration-300 flex flex-col items-start justify-between gap-5"
                >
                  <div className="w-full space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="relative flex-none">
                        <img
                          src={photo}
                          alt={`Dr. ${name}, ${specialty}`}
                          className="w-20 h-20 rounded-2xl object-cover object-top border-2 border-white shadow-md"
                        />
                        <span
                          title="Online & available"
                          className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white shadow-sm"
                        />
                      </div>

                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border mb-2 ${badgeTone}`}
                        >
                          {specialty}
                        </span>
                        <h3 className="text-lg font-bold text-[#0F2E24] m-0">
                          Dr. {name}
                        </h3>
                        <small className="text-xs font-medium text-[#355449]">
                          {languages}
                        </small>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => open('/app/consult-doctor')}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] bg-[#0B3B2D] hover:bg-[#084C3E] text-white border-[#0B3B2D] rounded-full px-5 py-2.5 text-sm font-semibold shadow-sm transition-all"
                  >
                    <span>View consultations</span>
                    <ArrowRight size={16} />
                  </button>
                </article>
              ),
            )}
          </div>
        </section>

        {/* 5. One circle for the whole family (Split Emerald Banner) */}
        <section
          id="family"
          style={{
            background:
              'linear-gradient(115deg, #084C3E 0%, #0B5D4B 52%, #116E5A 100%)',
          }}
          className="bg-gradient-to-r from-[#084C3E] via-[#0B5D4B] to-[#116E5A] rounded-3xl p-8 md:p-10 text-white shadow-[0_22px_50px_-14px_rgba(8,76,62,0.35)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white/15 border border-white/25 text-white">
              <Users size={24} />
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-white m-0">
              One circle for the whole family
            </h2>
            <p className="text-base text-emerald-50/90 max-w-lg m-0 leading-relaxed">
              Give each parent a separate record and invite siblings with a
              six-digit code.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => open('/app/family')}
                className="inline-flex items-center gap-2 min-h-[46px] bg-white hover:bg-emerald-50 text-[#084C3E] border-white rounded-full px-6 py-3 font-bold shadow-md transition-all"
              >
                <span>Open family care</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/25 p-5 sm:p-6 shadow-inner">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-200 block">
                    Family Invite
                  </span>
                  <strong className="text-sm font-semibold text-white">
                    Share caregiver access code
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={copySampleCode}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-semibold shadow-none transition-all"
                >
                  {copiedInvite ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedInvite ? 'Copied' : 'Copy code'}</span>
                </button>
              </div>

              {/* 6-digit code digits */}
              <div
                aria-label="Sample six-digit invite code 849201"
                className="grid grid-cols-6 gap-2 mb-4"
              >
                {['8', '4', '9', '2', '0', '1'].map((digit, idx) => (
                  <div
                    key={idx}
                    className="h-12 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-xl font-extrabold tracking-widest text-white shadow-sm"
                  >
                    {digit}
                  </div>
                ))}
              </div>

              {/* Glowing network lines */}
              <svg
                aria-hidden="true"
                viewBox="0 0 360 44"
                className="w-full h-10 overflow-visible"
              >
                <defs>
                  <linearGradient
                    id="inviteLineGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="rgba(167,243,208,0.35)" />
                    <stop offset="50%" stopColor="rgba(167,243,208,0.9)" />
                    <stop offset="100%" stopColor="rgba(167,243,208,0.35)" />
                  </linearGradient>
                </defs>
                <path
                  d="M180 0 V18 M180 18 C180 28 60 16 60 40 M180 18 V40 M180 18 C180 28 300 16 300 40"
                  fill="none"
                  stroke="url(#inviteLineGrad)"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
                <circle cx="180" cy="18" r="4" fill="#6EE7B7" />
                <circle cx="60" cy="40" r="3.5" fill="#6EE7B7" />
                <circle cx="180" cy="40" r="3.5" fill="#6EE7B7" />
                <circle cx="300" cy="40" r="3.5" fill="#FCD34D" />
              </svg>

              {/* Connected family member avatars */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                {[
                  {
                    initials: 'SB',
                    name: 'Aai (Sunita)',
                    status: 'Active',
                    active: true,
                  },
                  {
                    initials: 'RB',
                    name: 'Baba (Ramesh)',
                    status: 'Active',
                    active: true,
                  },
                  {
                    initials: 'MK',
                    name: 'Meera (Sister)',
                    status: 'Invited',
                    active: false,
                  },
                ].map((member) => (
                  <div
                    key={member.name}
                    className="rounded-xl bg-white/10 border border-white/20 p-2.5 flex flex-col items-center text-center gap-1.5"
                  >
                    <span className="w-10 h-10 rounded-full bg-white/20 border border-white/40 flex items-center justify-center text-xs font-bold text-white">
                      {member.initials}
                    </span>
                    <span className="text-xs font-semibold text-white truncate max-w-full">
                      {member.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        member.active
                          ? 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/40'
                          : 'bg-amber-400/25 text-amber-100 border border-amber-300/40'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          member.active ? 'bg-emerald-300' : 'bg-amber-300'
                        }`}
                      />
                      {member.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 6. FAQ & support */}
        <section id="faq" className="space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F2E24]">
            FAQ & support
          </h2>

          <div className="space-y-3">
            {faqs.map(([q, a], idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={q}
                  className="rounded-2xl bg-white/85 backdrop-blur-xl border border-white/70 shadow-sm overflow-hidden transition-all duration-300"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left px-6 py-4 min-h-[60px] rounded-none border-0 bg-transparent hover:bg-emerald-950/[0.03] shadow-none font-bold text-base text-[#0F2E24]"
                  >
                    <span>{q}</span>
                    <ChevronDown
                      size={18}
                      className={`text-[#0B5D4B] flex-none transition-transform duration-300 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: 'easeInOut' }}
                        className="overflow-hidden"
                      >
                        <p className="px-6 pb-5 pt-0 m-0 text-sm sm:text-base text-[#355449]">
                          {a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          <div>
            <button
              type="button"
              onClick={ask}
              className="inline-flex items-center gap-2 min-h-[46px] px-6 py-2.5 rounded-full border border-emerald-900/20 bg-white/75 hover:bg-white text-[#0F2E24] font-semibold shadow-sm transition-all"
            >
              <Sparkles size={16} className="text-amber-600" />
              <span>Ask CareSaathi</span>
            </button>
          </div>
        </section>
      </main>

      <SiteFooter
        onNavigate={(to) =>
          to.startsWith('#')
            ? document
                .getElementById(to.slice(1))
                ?.scrollIntoView({ behavior: 'smooth' })
            : open(to)
        }
        onOpenCareBot={ask}
      />

      {import.meta.env.VITE_SUPPORT_PHONE ? (
        <a
          className="button quick-call"
          aria-label="Call CareCircle support"
          href={'tel:' + import.meta.env.VITE_SUPPORT_PHONE}
        >
          <Phone size={19} />
        </a>
      ) : (
        <button
          type="button"
          className="quick-call"
          aria-label="Open digital consultation"
          onClick={() => open('/app/consult-doctor')}
        >
          <Phone size={19} />
        </button>
      )}

      <AnimatePresence>
        {mode && (
          <motion.dialog
            ref={modal}
            className="auth-modal"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ type: 'spring', damping: 26, stiffness: 260 }}
            aria-label="CareCircle account"
            onCancel={(e) => {
              e.preventDefault();
              close();
            }}
          >
            <div className="auth-split">
              <aside>
                <Brand />
                <HeartPulse size={38} />
                <h2>Your care circle starts here.</h2>
                <p>Private health records • Marathi & Hindi IVR ready</p>
                <div className="auth-family-list">
                  <small>Quick family access</small>
                  <div className="auth-family-buttons">
                    {families.map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        disabled={busy}
                        onClick={() => openFamily(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </aside>
              <div className="auth-fields">
                <button
                  type="button"
                  className="close-auth"
                  aria-label="Close account window"
                  onClick={close}
                >
                  <X size={18} />
                </button>
                <div className="actions">
                  {['login', 'register'].map((m) => (
                    <button
                      type="button"
                      aria-pressed={mode === m}
                      key={m}
                      onClick={() => {
                        setMode(m);
                        setNotice('');
                      }}
                    >
                      {m === 'login' ? 'Sign In' : 'Register'}
                    </button>
                  ))}
                </div>
                <motion.form
                  key={mode}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="form-stack"
                  onSubmit={submit}
                >
                  <h2>
                    {
                      {
                        login: 'Welcome back',
                        register: 'Create your care account',
                        forgot: 'Reset your password',
                        reset: 'Choose a new password',
                      }[mode]
                    }
                  </h2>
                  {mode === 'register' && (
                    <Field label="Full name">
                      <input required name="name" autoComplete="name" />
                    </Field>
                  )}
                  {mode === 'login' ? (
                    <Field label="Email or phone">
                      <input
                        required
                        name="identifier"
                        autoComplete="username"
                      />
                    </Field>
                  ) : (
                    mode !== 'reset' && (
                      <Field label="Email">
                        <input
                          type="email"
                          required
                          name="email"
                          autoComplete="email"
                        />
                      </Field>
                    )
                  )}
                  {mode === 'register' && (
                    <>
                      <Field label="Mobile number (+91)">
                        <input
                          type="tel"
                          name="mobile"
                          required
                          placeholder="+919000000000"
                        />
                      </Field>
                      <Field label="Set up my workspace">
                        <select name="setup">
                          <option value="personal-family">
                            Manage my health + parents/family
                          </option>
                          <option value="personal">Manage my health</option>
                        </select>
                      </Field>
                      <Field label="Family invite code (optional)">
                        <input
                          name="inviteCode"
                          pattern="[0-9]{6}"
                          maxLength={6}
                        />
                      </Field>
                    </>
                  )}
                  {mode !== 'forgot' && (
                    <Field label="Password">
                      <span className="password-field">
                        <input
                          type={show ? 'text' : 'password'}
                          name="password"
                          minLength={10}
                          required
                          autoComplete={
                            mode === 'login'
                              ? 'current-password'
                              : 'new-password'
                          }
                        />
                        <button
                          type="button"
                          aria-label={show ? 'Hide password' : 'Show password'}
                          onClick={() => setShow(!show)}
                        >
                          {show ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </span>
                    </Field>
                  )}
                  {mode === 'login' && (
                    <div className="actions">
                      <label className="check">
                        <input type="checkbox" name="remember" /> Remember me
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setNotice('');
                        }}
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}
                  {notice && (
                    <p role="status" className="text-sm font-medium text-[#B91C3C]">
                      {notice}
                    </p>
                  )}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="primary"
                    disabled={busy}
                  >
                    {busy
                      ? 'Please wait…'
                      : {
                          login: 'Sign in',
                          register: 'Create account',
                          forgot: 'Send reset link',
                          reset: 'Save password',
                        }[mode]}
                  </motion.button>
                </motion.form>
              </div>
            </div>
          </motion.dialog>
        )}
      </AnimatePresence>
    </div>
  );
}
