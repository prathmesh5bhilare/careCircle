import IVRSimulatorModal from './IVRSimulatorModal.jsx';
import PublicNav from './PublicNav.jsx';
import SiteFooter from './SiteFooter.jsx';
import familyPortrait from '../assets/family-veranda.jpg';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  HeartPulse,
  Phone,
  ScanLine,
  ShieldCheck,
  Stethoscope,
  Users,
  FileText,
  Eye,
  EyeOff,
  X,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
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
const specialists = [
  ['Meera Joshi', 'General Physician', 'MJ'],
  ['Arjun Shah', 'Cardiologist', 'AS'],
  ['Neha Kulkarni', 'Diabetologist', 'NK'],
];
export default function Portal({ token, onLogin, protectedPath }) {
  const nav = useNavigate(),
    reset = useRef(
      location.hash.startsWith('#reset=') ? location.hash.slice(7) : '',
    );
  const [mode, setMode] = useState(
      reset.current ? 'reset' : protectedPath ? 'login' : null,
    ),
    [target, setTarget] = useState(protectedPath || '/app/my-health'),
    [step, setStep] = useState(0),
    [busy, setBusy] = useState(false),
    [show, setShow] = useState(false),
    [notice, setNotice] = useState('');
  const [preview,setPreview]=useState(false);
  const [language,setLanguage]=useState('mr-IN');
  const modal = useRef(null);
  useEffect(() => {
    if (mode && !modal.current?.open) modal.current?.showModal();
  }, [mode]);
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
      onLogin((await request('/auth/family-access', { method: 'POST', body: { familyKey } })).token);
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
        if (!f.inviteCode) {
          delete f.inviteCode;
          f.familyName = f.name + ' family';
        }
        f.mobile = f.mobile.trim();
        if (/^\d{10}$/.test(f.mobile)) f.mobile = '+91' + f.mobile;
      }
      if (mode === 'login' && /^\d{10}$/.test(f.identifier))
        f.identifier = '+91' + f.identifier;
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
  const ask = () => window.dispatchEvent(new Event('care-guide-open'));
  return (
    <div className="portal" id="home">{preview&&<IVRSimulatorModal patient={{preferredLanguage:language}} dose={{medicationId:{brandName:({"mr-IN":"सकाळचे औषध","hi-IN":"सुबह की दवा","en-IN":"morning medicine"})[language]}}} onClose={()=>setPreview(false)}/>}
      <PublicNav paths={paths} onPath={open} onGuide={ask} signedIn={!!token} busy={busy} onSignIn={()=>open('/app/my-health')} onRegister={()=>open('/app/my-health','register')} onLaunch={token?()=>nav('/app/consult-doctor'):()=>openFamily('bhilare')}/>
      <main>
        <section className="welcome-hero">
          <div className="welcome-copy">
            <h1>Care for the people <em>you love.</em></h1>
            <p>Keep the whole family close, even from miles away. Share medicine reminders, health records and doctor visits in one family workspace.</p>
            <div className="actions"><button className="welcome-start" disabled={busy} onClick={token ? ()=>nav('/app/my-health') : ()=>openFamily('bhilare')}>{token?'Open my workspace':'Explore Family Workspace'} <ArrowRight size={18}/></button><a className="button welcome-consult" href="#reminder"><Phone size={18}/> Hear IVR Reminder</a></div>
            {!token && (
              <div className="family-pills" aria-label="Registered family workspaces">
                <small>Active families:</small>
                {families.map(([key, label]) => (
                  <button key={key} type="button" disabled={busy} onClick={() => openFamily(key)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div className="welcome-links"><button onClick={()=>open('/app/my-health')}>Today's health brief ↗</button><button onClick={ask}>Ask CareSaathi ↗</button></div>
          </div>
          <figure className="family-portrait"><img src={familyPortrait} alt="A mother and daughter laughing together on a sunny veranda" width="1536" height="1024" fetchPriority="high"/></figure>
        </section>
        <div className="public-content">
          <section id="care-options" className="care-paths" aria-labelledby="care-path-title"><h2 id="care-path-title">How can we help today?</h2><div className="path-options">{paths.map(([Icon,title,desc,path])=><button key={path} onClick={()=>open(path)}><span className="path-icon"><Icon size={23}/></span><strong>{title}</strong><small>{desc}</small><ArrowRight className="path-arrow" size={18}/></button>)}</div></section>
          <section id="how">
            <div className="journey-steps"><h2>How a reminder works</h2>
            <div className="walkthrough">
              {steps.map(([title], i) => (
                <button
                  aria-pressed={step === i}
                  key={title}
                  onClick={() => setStep(i)}
                >
                  <small>0{i + 1}</small>
                  {title}
                </button>
              ))}
            </div>
            <p aria-live="polite">{steps[step][1]}</p>
            </div>
            <aside id="reminder" className="reminder-preview">
              <span className="reminder-symbol"><Phone size={24}/></span>
              <h3>Try a keypad reminder</h3>
              <p>Hear the Marathi, Hindi, or English voice prompt and press 1 to confirm a dose.</p>
              <label className="field"><span>Call language</span><select value={language} onChange={e=>setLanguage(e.target.value)}><option value="mr-IN">मराठी · Marathi</option><option value="hi-IN">हिंदी · Hindi</option><option value="en-IN">English</option></select></label>
              <button onClick={()=>setPreview(true)}>Test IVR Call <ArrowRight size={16}/></button>
            </aside>
          </section>
          <section id="why">
            <h2>Why CareCircle?</h2>
            <div className="feature-grid">
              {[
                [
                  Phone,
                  'Zero-app keypad calls',
                  'Parents can confirm a dose in Marathi, Hindi or English using any keypad phone.',
                ],
                [
                  ShieldCheck,
                  'Ingredient and allergy guard',
                  'Compare prescriptions with the salts and allergies on record.',
                ],
                [
                  FileText,
                  'Unified lab vault',
                  'See reports beside blood pressure, sugar and medication history.',
                ],
                [
                  Stethoscope,
                  'Digital consultations',
                  'Walk through a specialist visit with a consent-based patient brief.',
                ],
              ].map(([Icon, title, body]) => (
                <article key={title}>
                  <Icon />
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </section>
          <section id="doctors">
            <h2>Meet the digital specialists</h2>
            <p>
              Preview the simulated specialist directory and consultation
              experience.
            </p>
            <div className="steps">
              {specialists.map(([name, specialty, initials]) => (
                <article key={name}>
                  <span className="avatar">{initials}</span>
                  <h3>Dr. {name}</h3>
                  <p>{specialty}</p>
                  <button onClick={() => open('/app/consult-doctor')}>
                    View consultations
                  </button>
                </article>
              ))}
            </div>
          </section>
          <section id="family" className="family-banner">
            <Users />
            <h2>One circle for the whole family</h2>
            <p>
              Give each parent a separate record and invite siblings with a
              six-digit code.
            </p>
            <button onClick={() => open('/app/family')}>
              Open family care
            </button>
          </section>
          <section id="faq">
            <h2>FAQ & support</h2>
            {[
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
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
            <button onClick={ask}>Ask CareSaathi</button>
          </section>
        </div>
      </main>
      <SiteFooter onNavigate={(to) => (to.startsWith('#') ? (document.getElementById(to.slice(1))?.scrollIntoView({ behavior: 'smooth' })) : open(to))} onOpenCareBot={ask} />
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
                      <button key={key} type="button" disabled={busy} onClick={() => openFamily(key)}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </aside>
              <div className="auth-fields">
                <button
                  className="close-auth"
                  aria-label="Close account window"
                  onClick={close}
                >
                  <X size={18} />
                </button>
                <div className="actions">
                  {['login', 'register'].map((m) => (
                    <button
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
                      <label>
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
                  {notice && <p role="status">{notice}</p>}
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
