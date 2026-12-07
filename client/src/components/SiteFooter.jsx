import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  FileText,
  HeartPulse,
  MessageCircle,
  PhoneCall,
  QrCode,
  ShieldCheck,
  Users,
} from 'lucide-react';

export default function SiteFooter({ onNavigate, onOpenCareBot }) {
  const navigate = useNavigate();

  const go = (to) => {
    if (onNavigate) {
      onNavigate(to);
      return;
    }
    if (to.startsWith('#')) {
      const el = document.getElementById(to.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      navigate('/' + to);
      return;
    }
    navigate(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <footer className="wave-footer" aria-label="CareCircle footer">
      <div className="wave-footer-crest" aria-hidden="true">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none">
          <path
            d="M0,48 C220,-18 520,12 820,66 C1080,112 1280,98 1440,38 L1440,120 L0,120 Z"
            fill="url(#careWaveGrad)"
          />
          <path
            d="M0,46 C220,-20 520,10 820,64 C1080,110 1280,96 1440,36"
            fill="none"
            stroke="rgba(220, 102, 106, 0.25)"
            strokeWidth="2"
          />
          <defs>
            <linearGradient id="careWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#556ee6" />
              <stop offset="50%" stopColor="#8b5598" />
              <stop offset="100%" stopColor="#d46063" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="wave-footer-body">
        <div className="wave-footer-glow" aria-hidden="true" />
        <div className="wave-footer-inner">
          <div className="wave-footer-col">
            <h3>Health</h3>
            <ul>
              <li>
                <button type="button" onClick={() => go('/app/my-health')}>
                  My Health Profile
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/app/medications')}>
                  Daily Medications &amp; IVR
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/app/consult-doctor')}>
                  Online Doctor Consult
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/app/vitals-labs')}>
                  Lab Reports &amp; Vitals
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/app/scanner')}>
                  Prescription OCR Scanner
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/app/history')}>
                  Intake Logs &amp; Analytics
                </button>
              </li>
            </ul>
          </div>

          <div className="wave-footer-col">
            <h3>Family Care</h3>
            <ul>
              <li>
                <button type="button" onClick={() => go('/app/family')}>
                  Family Circle Mates
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/app/family-refills')}>
                  Refill &amp; Stock Alerts
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/app/emergency')}>
                  Emergency ER Card
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/app/visits')}>
                  Doctor Visit Summary
                </button>
              </li>
            </ul>

            <h3 className="wave-footer-subhead">Our Policies</h3>
            <ul>
              <li>
                <button type="button" onClick={() => go('/#faq')}>
                  Privacy &amp; Consent
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/#faq')}>
                  Caregiver Data Security
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/#faq')}>
                  Terms of Use
                </button>
              </li>
            </ul>
          </div>

          <div className="wave-footer-col">
            <h3>About</h3>
            <ul>
              <li>
                <button type="button" onClick={() => go('/#how')}>
                  How CareCircle Works
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/#features')}>
                  Salt &amp; Allergy Guard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/#how')}>
                  Marathi &amp; Hindi Keypad IVR
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/#family')}>
                  Multi-Caregiver Sync
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('/#faq')}>
                  FAQ &amp; Support
                </button>
              </li>
            </ul>
          </div>

          <div className="wave-footer-col wave-footer-actions-col">
            <div className="wave-footer-icon-group">
              <h4>QUICK ACCESS</h4>
              <div className="wave-footer-circles">
                <button
                  type="button"
                  aria-label="Open Medication & IVR Schedule"
                  title="Medication & IVR"
                  onClick={() => go('/app/medications')}
                >
                  <PhoneCall size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Open Lab Reports & Vitals"
                  title="Lab Reports & Vitals"
                  onClick={() => go('/app/vitals-labs')}
                >
                  <FileText size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Open Emergency ER Card"
                  title="Emergency ER Card"
                  onClick={() => go('/app/emergency')}
                >
                  <QrCode size={17} />
                </button>
              </div>
            </div>

            <div className="wave-footer-icon-group">
              <h4>CARE CIRCLE</h4>
              <div className="wave-footer-circles">
                <button
                  type="button"
                  aria-label="My Health"
                  title="My Health"
                  onClick={() => go('/app/my-health')}
                >
                  <HeartPulse size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Family Circle"
                  title="Family Circle"
                  onClick={() => go('/app/family')}
                >
                  <Users size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Safety & Allergy Guard"
                  title="Safety & Allergy Guard"
                  onClick={() => go('/app/emergency')}
                >
                  <ShieldCheck size={17} />
                </button>
                {onOpenCareBot ? (
                  <button
                    type="button"
                    aria-label="Ask CareSaathi"
                    title="Ask CareSaathi"
                    onClick={onOpenCareBot}
                  >
                    <MessageCircle size={17} />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Back to top"
                    title="Back to top"
                    onClick={scrollToTop}
                  >
                    <ArrowUp size={17} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="wave-footer-bottom">
          <span>CareCircle · Parent Medication &amp; Elder-Care Sync</span>
          <button type="button" className="wave-footer-top" onClick={scrollToTop}>
            Back to top <ArrowUp size={14} />
          </button>
        </div>
      </div>
    </footer>
  );
}
