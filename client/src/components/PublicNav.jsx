import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Menu, X, HeartPulse, Route, Users, Stethoscope, CircleHelp, Sparkles } from 'lucide-react';
import { Brand } from './Shared.jsx';
import './PublicNav.css';

const sections = [
  { id: 'care-options', label: 'Care options', Icon: HeartPulse },
  { id: 'why', label: 'Why CareCircle', Icon: HeartPulse },
  { id: 'how', label: 'How it works', Icon: Route },
  { id: 'family', label: 'Family care', Icon: Users },
  { id: 'doctors', label: 'Digital doctors', Icon: Stethoscope },
  { id: 'faq', label: 'Support', Icon: CircleHelp, Sparkles },
];

export default function PublicNav({ paths,onPath,onGuide,signedIn, busy, onSignIn, onRegister, onLaunch }) {
  const [active, setActive] = useState('home');
  const [expanded, setExpanded] = useState(false);
  const discover = useRef(null);
  const trigger = useRef(null);
  const drawer = useRef(null);
  const bar = useRef(null);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const offset = bar.current.getBoundingClientRect().bottom + 40;
      const current = sections.map(({ id }) => document.getElementById(id))
        .filter(el => el && el.getBoundingClientRect().top <= offset)
        .sort((a,b) => b.offsetTop - a.offsetTop)[0];
      setActive(current?.id || 'home');
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const media = window.matchMedia('(min-width: 1081px)');
    const resize = () => { drawer.current?.close(); setExpanded(false); schedule(); };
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
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const outside = e => { if (!discover.current.contains(e.target)) setExpanded(false); };
    const escape = e => { if (e.key === 'Escape') { setExpanded(false); trigger.current.focus(); } };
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
    drawer.current.close();
    const heading = document.querySelector('#' + id + ' h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
  function link({ id, label, Icon }, withIcon = false) {
    return <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined} onClick={e => jump(e,id)}>
      {withIcon && <Icon size={18} aria-hidden="true"/>}{label}
    </a>;
  }
  function accountAction(fn) {
    drawer.current.close();
    setExpanded(false);
    fn();
  }
  const cta = signedIn ? 'Consult doctor' : 'Open workspace';
  return <header className="site-header" ref={bar}>
    <div className="site-bar">
      <a className="site-brand" href="#home" aria-label="CareCircle home" onClick={()=>setExpanded(false)}><Brand/></a>
      <nav className="site-links" aria-label="Main navigation">
        <div className="discover" ref={discover}>
          <button ref={trigger} aria-expanded={expanded} aria-controls="discover-links" className={['home','why','care-options','family'].includes(active)?'is-current':''} onClick={()=>setExpanded(v=>!v)}>Care options <ChevronDown size={14}/></button>
          <div id="discover-links" className="discover-links" hidden={!expanded}><div className="nav-path-grid">{paths.map(([Icon,title,detail,path])=><button key={path} onClick={()=>accountAction(()=>onPath(path))}><Icon size={20}/><span><strong>{title}</strong><small>{detail}</small></span></button>)}</div>
            <div className="nav-secondary">{sections.filter(s=>['why','faq'].includes(s.id)).map(s=>link(s))}</div></div>
        </div>
        {sections.filter(s=>['how','doctors'].includes(s.id)).map(s=>link(s))}<button className="guide-shortcut" onClick={()=>accountAction(onGuide)}><Sparkles size={15}/> CareSaathi</button>
      </nav>
      <div className="site-actions">
        <button className="site-signin" onClick={()=>accountAction(onSignIn)}>{signedIn?'My workspace':'Sign in'}</button>
        {!signedIn && <button className="site-register" onClick={()=>accountAction(onRegister)}>Register</button>}
        <button className="site-cta" disabled={busy} onClick={()=>accountAction(onLaunch)}>{busy?'Opening…':cta}<ArrowRight size={16}/></button>
        <button className="site-menu" aria-label="Open navigation menu" aria-haspopup="dialog" onClick={()=>drawer.current.showModal()}><Menu size={21}/></button>
      </div>
    </div>
    <dialog className="site-drawer" ref={drawer} aria-labelledby="nav-title" onClick={e=>{if(e.target===drawer.current)drawer.current.close();}}>
      <div className="drawer-inner"><div className="drawer-head"><h2 id="nav-title">Explore CareCircle</h2><button aria-label="Close navigation menu" autoFocus onClick={()=>drawer.current.close()}><X size={20}/></button></div>
      <nav aria-label="Mobile navigation">{sections.map(s=>link(s,true))}<button className="guide-shortcut" onClick={()=>accountAction(onGuide)}><Sparkles size={16}/> Ask CareSaathi</button></nav>
      <div className="drawer-account"><button onClick={()=>accountAction(onSignIn)}>{signedIn?'My workspace':'Sign in'}</button>{!signedIn&&<button onClick={()=>accountAction(onRegister)}>Register</button>}</div></div>
    </dialog>
  </header>;
}
