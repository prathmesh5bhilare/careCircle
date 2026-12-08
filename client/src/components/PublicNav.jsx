import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  X,
  HeartPulse,
  Route,
  Users,
  Stethoscope,
  CircleHelp,
  Sparkles,
} from 'lucide-react';
import { Brand } from './Shared.jsx';
import './PublicNav.css';

const sections = [
  { id: 'care-options', label: 'Care options', Icon: HeartPulse },
  { id: 'why', label: 'Why CareCircle', Icon: HeartPulse },
  { id: 'how', label: 'How it works', Icon: Route },
  { id: 'family', label: 'Family care', Icon: Users },
  { id: 'doctors', label: 'Digital doctors', Icon: Stethoscope },
  { id: 'faq', label: 'Support', Icon: CircleHelp },
];

export default function PublicNav({
  paths,
  onPath,
  onGuide,
  signedIn,
  busy,
  onSignIn,
  onRegister,
  onLaunch,
}) {
  const [active, setActive] = useState('home');
  const [expanded, setExpanded] = useState(false);
  const discover = useRef(null);
  const trigger = useRef(null);
  const drawer = useRef(null);
  const bar = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      if (!bar.current) return;
      const offset = bar.current.getBoundingClientRect().bottom + 40;
      const current = sections
        .map(({ id }) => document.getElementById(id))
        .filter((el) => el && el.getBoundingClientRect().top <= offset)
        .sort((a, b) => b.offsetTop - a.offsetTop)[0];
      setActive(current?.id || 'home');
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const media = window.matchMedia('(min-width: 1024px)');
    const resize = () => {
      drawer.current?.close();
      setExpanded(false);
      schedule();
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    media.addEventListener('change', resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      media.removeEventListener('change', resize);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!expanded) return;
    const outside = (e) => {
      if (discover.current && !discover.current.contains(e.target))
        setExpanded(false);
    };
    const escape = (e) => {
      if (e.key === 'Escape') {
        setExpanded(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [expanded]);

  function jump(event, id) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setExpanded(false);
    drawer.current?.close();
    const target = document.getElementById(id);
    if (!target) {
      event.preventDefault();
      navigate('/#' + id);
      return;
    }
    const heading = document.querySelector('#' + id + ' h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  function navLink({ id, label, Icon }, withIcon = false) {
    const isCurrent = active === id;
    return (
      <a
        key={id}
        href={'#' + id}
        aria-current={isCurrent ? 'location' : undefined}
        onClick={(e) => jump(e, id)}
        className={
          withIcon
            ? ''
            : `relative inline-flex items-center px-3 py-1.5 rounded-full text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
                isCurrent
                  ? 'bg-emerald-950/10 text-[#0B3B2D]'
                  : 'text-[#355449] hover:text-[#0B3B2D] hover:bg-emerald-950/5'
              }`
        }
      >
        {withIcon && <Icon size={18} aria-hidden="true" />}
        <span>{label}</span>
        {!withIcon && isCurrent && (
          <span
            aria-hidden="true"
            className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full bg-[#0B5D4B]"
          />
        )}
      </a>
    );
  }

  function accountAction(fn) {
    drawer.current?.close();
    setExpanded(false);
    fn();
  }

  const cta = signedIn ? 'Consult doctor' : 'Open workspace';

  return (
    <header
      ref={bar}
      className="sticky top-4 z-50 max-w-7xl mx-auto px-4 flex items-center justify-between gap-4"
    >
      {/* Left Island Pill */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/70 rounded-full px-4 sm:px-5 py-2 sm:py-2.5 shadow-lg flex items-center gap-4 lg:gap-6 min-w-0">
        <a
          href="#home"
          aria-label="CareCircle home"
          onClick={(e) => {
            setExpanded(false);
            if (location.pathname !== '/') {
              e.preventDefault();
              navigate('/');
            }
          }}
          className="no-underline flex-none"
        >
          <Brand />
        </a>

        <span
          aria-hidden="true"
          className="hidden lg:block h-5 w-px bg-emerald-950/10"
        />

        <nav
          aria-label="Main navigation"
          className="hidden lg:flex items-center gap-1"
        >
          <div className="relative" ref={discover}>
            <button
              ref={trigger}
              type="button"
              aria-expanded={expanded}
              aria-controls="discover-links"
              onClick={() => setExpanded((v) => !v)}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full text-sm font-semibold border-0 shadow-none transition-all duration-200 whitespace-nowrap ${
                ['home', 'why', 'care-options', 'family'].includes(active)
                  ? 'bg-emerald-950/10 text-[#0B3B2D]'
                  : 'bg-transparent text-[#355449] hover:text-[#0B3B2D] hover:bg-emerald-950/5'
              }`}
            >
              <span>Care options</span>
              <ChevronDown
                size={14}
                className={`transition-transform duration-200 ${
                  expanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div id="discover-links" className="discover-links" hidden={!expanded}>
              <div className="nav-path-grid">
                {paths.map(([Icon, title, detail, path]) => (
                  <button
                    key={path}
                    type="button"
                    onClick={() => accountAction(() => onPath(path))}
                  >
                    <Icon size={20} />
                    <span>
                      <strong>{title}</strong>
                      <small>{detail}</small>
                    </span>
                  </button>
                ))}
              </div>
              <div className="nav-secondary">
                {sections
                  .filter((s) => ['why', 'faq'].includes(s.id))
                  .map((s) => navLink(s))}
              </div>
            </div>
          </div>

          {sections
            .filter((s) => ['how', 'doctors'].includes(s.id))
            .map((s) => navLink(s))}
        </nav>
      </div>

      {/* Right Island Pill */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/70 rounded-full p-1.5 sm:p-2 pl-2.5 sm:pl-3 shadow-lg flex items-center gap-2 sm:gap-3 flex-none">
        <button
          type="button"
          onClick={() => accountAction(onGuide)}
          className="care-shimmer relative overflow-hidden inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border border-amber-600/30 bg-amber-50/60 hover:bg-amber-100/70 text-amber-900 text-xs sm:text-sm font-semibold shadow-none transition-all whitespace-nowrap"
        >
          <Sparkles size={15} className="text-amber-700" />
          <span className="hidden sm:inline">CareSaathi</span>
        </button>

        <span
          aria-hidden="true"
          className="hidden lg:block h-5 w-px bg-emerald-950/10"
        />

        <button
          type="button"
          onClick={() => accountAction(onSignIn)}
          className="hidden lg:inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-full border-0 bg-transparent hover:bg-emerald-950/5 text-[#0F2E24] text-sm font-semibold shadow-none whitespace-nowrap"
        >
          {signedIn ? 'My workspace' : 'Sign in'}
        </button>

        {!signedIn && (
          <button
            type="button"
            onClick={() => accountAction(onRegister)}
            className="hidden lg:inline-flex items-center min-h-[36px] px-3.5 py-1.5 rounded-full border border-emerald-900/15 bg-white/70 hover:bg-white text-[#0F2E24] text-sm font-semibold shadow-none whitespace-nowrap"
          >
            Register
          </button>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => accountAction(onLaunch)}
          className="inline-flex items-center gap-1.5 min-h-[38px] bg-[#B44329] hover:bg-[#9A361F] text-white border-[#B44329] hover:border-[#9A361F] rounded-full px-4 sm:px-5 py-2 text-xs sm:text-sm font-medium shadow-sm transition-all whitespace-nowrap"
        >
          <span>{busy ? 'Opening…' : cta}</span>
          <ArrowRight size={15} />
        </button>

        <button
          type="button"
          aria-label="Open navigation menu"
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 min-h-[36px] p-0 rounded-full border border-emerald-900/15 bg-white/75 text-[#0F2E24] shadow-none"
        >
          <Menu size={18} />
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      <dialog
        className="site-drawer"
        ref={drawer}
        aria-labelledby="nav-title"
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current?.close();
        }}
      >
        <div className="drawer-inner">
          <div className="drawer-head">
            <h2 id="nav-title">Explore CareCircle</h2>
            <button
              type="button"
              aria-label="Close navigation menu"
              autoFocus
              onClick={() => drawer.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <nav aria-label="Mobile navigation">
            {sections.map((s) => navLink(s, true))}
            <button
              type="button"
              className="guide-shortcut"
              onClick={() => accountAction(onGuide)}
            >
              <Sparkles size={16} /> Ask CareSaathi
            </button>
          </nav>
          <div className="drawer-account">
            <button type="button" onClick={() => accountAction(onSignIn)}>
              {signedIn ? 'My workspace' : 'Sign in'}
            </button>
            {!signedIn && (
              <button type="button" onClick={() => accountAction(onRegister)}>
                Register
              </button>
            )}
          </div>
        </div>
      </dialog>
    </header>
  );
}
