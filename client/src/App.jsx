import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
} from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  BarChart3,
  ChevronRight,
  CircleUserRound,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  ShieldPlus,
  Sparkles,
} from 'lucide-react';
import { io } from 'socket.io-client';
import { toast, Toaster } from 'sonner';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { ScanLine, Users } from 'lucide-react';
import Portal from './components/Portal.jsx';
import Consult from './components/Consult.jsx';
import { ProfileHome } from './components/ProfileHome.jsx';
import { Scanner, FamilyRefills } from './components/Studio.jsx';
import CareBot from './components/CareBot.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import AmbientCanvas from './components/AmbientCanvas.jsx';
import { request, sessionKey, socketUrl } from './api.js';
import { Brand, Dialog, Field, Panel, Skeleton } from './components/Shared.jsx';
import { PublicView } from './components/PublicViews.jsx';
import { Overview, Schedule } from './components/MedicationViews.jsx';
import { Safety, PatientForm } from './components/Safety.jsx';

const Analytics = lazy(() =>
  import('./components/ClinicalViews.jsx').then((module) => ({
    default: module.Analytics,
  })),
);
const Vault = lazy(() =>
  import('./components/ClinicalViews.jsx').then((module) => ({
    default: module.Vault,
  })),
);
const Visits = lazy(() =>
  import('./components/ClinicalViews.jsx').then((module) => ({
    default: module.Visits,
  })),
);

const sections = [
  ['/app/my-health', 'My Health', 'My Health', LayoutDashboard, ProfileHome],
  ['/app/family', 'Family Circle Mates', 'Family circle', Users, ProfileHome],
  [
    '/app/consult-doctor',
    'Consult a Doctor',
    'Consult doctor',
    Activity,
    Consult,
  ],
  ['/app/medications', 'Medication & IVR', 'Schedule', Pill, Schedule],
  ['/app/scanner', 'Prescription Scanner', 'Scanner', ScanLine, Scanner],
  [
    '/app/history',
    'Intake Logs & Analytics',
    'Analytics',
    BarChart3,
    Analytics,
  ],
  ['/app/vitals-labs', 'Lab Reports & Vitals', 'Health vault', Activity, Vault],
  [
    '/app/family-refills',
    'Refills & Family Circle',
    'Family & refills',
    Users,
    FamilyRefills,
  ],
  ['/app/emergency', 'Safety & Emergency Card', 'Safety', ShieldPlus, Safety],
];

const workspaceGroups = [
  ['Profiles', ['my-health','family']],
  ['Daily care', ['medications','scanner','history','family-refills']],
  ['Clinical care', ['consult-doctor','vitals-labs','emergency']]
].map(([label, routes]) => [label, routes.map(route => sections.find(([path]) => path === '/app/' + route))]);

function Workspace({ token, onLogout, member, onMember }) {
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState('');
  const [live, setLive] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [adding, setAdding] = useState(false);
  const [invite, setInvite] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [activity, setActivity] = useState([]);
  const addEvent = (message) =>
    setActivity((items) =>
      [{ message, time: new Date().toISOString() }, ...items].slice(0, 8),
    );
  const selfId = useRef(null);
  const generation = useRef(0);
  const location = useLocation();
  const api = useCallback(
    async (path, options) => {
      try {
        return await request(path, { ...options, token, member });
      } catch (error) {
        if (error.status === 401) onLogout();
        throw error;
      }
    },
    [token, onLogout, member],
  );

  const refresh = useCallback(async () => {
    const version = ++generation.current;
    try {
      const result = await api('/bootstrap');
      if (version === generation.current) {
        selfId.current = result.selfId;
        sessionStorage.setItem('care-self', result.selfId);
        setData(result);
        setFailure('');
      }
    } catch (error) {
      if (version === generation.current) setFailure(error.message);
    }
  }, [api]);

  useEffect(() => {
    refresh();
    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket'],
    });
    socket.on('connect', () => {
      setLive(true);
      refresh();
    });
    socket.on('disconnect', () => setLive(false));
    socket.on('consultation:updated', (e) => {
      if (e.patientId === (member === 'self' ? selfId.current : member))
        window.dispatchEvent(new Event('care-room-update'));
    });
    socket.on('dose:updated', ({ status, patientId }) => {
      if (
        patientId &&
        patientId !== (member === 'self' ? selfId.current : member)
      )
        return;
      addEvent('Dose status · ' + status);
      toast(status === 'TAKEN' ? 'Dose confirmed' : 'Reminder status updated', {
        id: 'dose',
      });
      refresh();
    });
    socket.on('dose:missed', () => {
      addEvent('Missed dose');
      toast.error('A scheduled dose was missed.', { id: 'missed' });
      refresh();
    });
    socket.on('workspace:updated', () => {
      addEvent('Family records updated');
      refresh();
    });
    const timer = setInterval(refresh, 60_000);
    return () => {
      generation.current++;
      clearInterval(timer);
      socket.disconnect();
    };
  }, [refresh, token]);

  async function mutate(path, method, body, message) {
    try {
      const result = await api(path, { method, body });
      if (message) toast.success(message);
      await refresh();
      return result;
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  }

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      onLogout();
    } catch (error) {
      toast.error(error.message);
    }
  }

  const active =
    sections.find(([path]) => path === location.pathname) ||
    (location.pathname === '/app/visits'
      ? ['/app/visits', 'Doctor Visits', 'Appointments']
      : sections[0]);
  const owner = data?.user.role === 'OWNER';
  const nav = (
    <nav aria-label="Workspace">
      {workspaceGroups.map(([group, entries]) => <div className="workspace-links-group" role="group" aria-label={group} key={group}><small>{group}</small>{entries.map(([path, label, short, Icon]) => (
        <NavLink
          aria-label={short}
          title={short}
          to={path}
          key={path}
          onClick={() => setDrawer(false)}
        >
          <Icon size={19} />
          <span>{short}</span>
        </NavLink>
      ))}</div>)}
    </nav>
  );
  const onInvite = async () => {
    try {
      setInvite(await api('/auth/invite', { method: 'POST' }));
    } catch (e) {
      toast.error(e.message);
    }
  };
  const props = {
    data,
    api,
    mutate,
    owner: owner || data?.patient?._id === data?.selfId,
    activity,
    onInvite,
    onMember,
  };
  useEffect(() => {
    if (
      location.pathname === '/app/family' &&
      member === 'self' &&
      data?.members?.length
    )
      onMember(data.members[0]._id, '/app/family');
  }, [location.pathname, member, data?.members, onMember]);

  return (
    <div className={'workspace ' + (collapsed ? 'collapsed' : '')}>
      <aside className="sidebar">
        <button
          className="collapse-toggle"
          aria-label="Toggle sidebar"
          onClick={() => setCollapsed(!collapsed)}
        >
          <Menu size={17} />
        </button>
        <Link to="/" className="no-underline" aria-label="CareCircle home">
          <Brand />
        </Link>
        {nav}
        <div className="account">
          <CircleUserRound size={23} />
          <div>
            <strong>{data?.user.name || 'Caregiver'}</strong>
            <small>{owner ? 'Family owner' : 'Caregiver'}</small>
          </div>
          <button
            className="icon-button"
            onClick={logout}
            aria-label="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      {drawer && (
        <Dialog title="CareCircle" onClose={() => setDrawer(false)}>
          {nav}
          <button onClick={logout}>
            <LogOut size={16} /> Sign out
          </button>
        </Dialog>
      )}
      <div className="workspace-body">
        <header className="sticky top-4 z-40 flex flex-wrap items-center justify-between gap-3 pb-1">
          {/* Left Island Pill */}
          <div className="bg-white/80 backdrop-blur-xl border border-white/70 rounded-full px-4 py-2 shadow-lg flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setDrawer(true)}
            >
              <Menu size={18} />
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-[#0B3B2D] bg-emerald-950/5 hover:bg-emerald-950/10 transition-colors whitespace-nowrap"
            >
              <Home size={14} />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <span
              aria-hidden="true"
              className="hidden sm:block h-4 w-px bg-emerald-950/10"
            />
            <div className="flex items-center gap-1.5 text-sm text-[#355449] truncate">
              <span className="hidden sm:inline truncate">
                {data?.family.familyName || 'Family workspace'}
              </span>
              <ChevronRight size={14} className="hidden sm:inline flex-none" />
              <strong className="text-[#0F2E24] font-bold truncate">
                {active[2]}
              </strong>
            </div>
          </div>

          {/* Right Island Pill */}
          <div className="bg-white/80 backdrop-blur-xl border border-white/70 rounded-full p-1.5 pl-3 shadow-lg flex items-center gap-2.5 flex-none">
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new Event('care-guide-open'))
              }
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-full border border-amber-600/30 bg-amber-50/60 hover:bg-amber-100/70 text-amber-900 text-xs font-semibold shadow-none transition-all whitespace-nowrap"
            >
              <Sparkles size={14} className="text-amber-700" />
              <span className="hidden sm:inline">CareSaathi</span>
            </button>
            <span
              aria-hidden="true"
              className="hidden sm:block h-4 w-px bg-emerald-950/10"
            />
            <span
              className={
                'inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ' +
                (live
                  ? 'bg-emerald-50 text-[#0B5D4B]'
                  : 'bg-amber-50 text-amber-800')
              }
            >
              <span
                className={
                  'w-2 h-2 rounded-full ' +
                  (live ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse')
                }
              />
              <span className="hidden md:inline">
                {live ? 'Live sync' : 'Connecting'}
              </span>
            </span>
            {owner && (
              <button
                type="button"
                className="min-h-[34px] px-4 py-1.5 rounded-full bg-[#B44329] hover:bg-[#9A361F] text-white border-[#B44329] text-xs font-semibold shadow-sm transition-all whitespace-nowrap"
                onClick={async () => {
                  try {
                    setInvite(await api('/auth/invite', { method: 'POST' }));
                  } catch (error) {
                    toast.error(error.message);
                  }
                }}
              >
                Invite caregiver
              </button>
            )}
          </div>
        </header>
        {data && (
          <section
            className="context-switch"
            aria-label="Active health profile"
          >
            <button
              aria-pressed={member === 'self'}
              onClick={() => onMember('self', '/app/my-health')}
            >
              My Health · {data.user.name}
            </button>
            {data.members.map((m) => (
              <button
                key={m._id}
                aria-pressed={member === m._id}
                onClick={() => onMember(m._id, '/app/family')}
              >
                {m.name}
                {m.relationship ? ' · ' + m.relationship : ''} ·{' '}
                {
                  { 'mr-IN': 'मराठी', 'hi-IN': 'हिंदी', 'en-IN': 'English' }[
                    m.preferredLanguage
                  ]
                }
              </button>
            ))}
            {owner && (
              <button onClick={() => setAdding(true)}>+ Add family mate</button>
            )}
          </section>
        )}
        {adding && (
          <Dialog title="Add family mate" onClose={() => setAdding(false)}>
            <form
              className="form-grid"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                try {
                  const r = await api('/family/members', {
                    method: 'POST',
                    body: { ...f, age: Number(f.age), bloodGroup: 'Unknown' },
                  });
                  setAdding(false);
                  onMember(r.id, '/app/family');
                } catch (err) {
                  toast.error(err.message);
                }
              }}
            >
              {[
                ['name', 'Name'],
                ['relationship', 'Relationship'],
                ['age', 'Age'],
                ['phoneNumber', 'Keypad phone (optional)'],
              ].map(([n, l]) => (
                <Field key={n} label={l}>
                  <input
                    name={n}
                    required={n !== 'phoneNumber'}
                    type={n === 'age' ? 'number' : 'text'}
                  />
                </Field>
              ))}
              <Field label="Call language">
                <select name="preferredLanguage">
                  <option value="mr-IN">मराठी Marathi</option>
                  <option value="hi-IN">हिंदी Hindi</option>
                  <option value="en-IN">English</option>
                </select>
              </Field>
              <button className="primary">Add member</button>
            </form>
          </Dialog>
        )}
        <main id="main" className="content">
          <header className="page-heading">
            <div>
              <h1>
                {data && !data.patient ? 'Set up patient care' : active[1]}
              </h1>
              {data?.patient && (
                <p>
                  {data.patient.name} <span>·</span> {data.patient.timezone}
                </p>
              )}
            </div>
          </header>
          {failure && (
            <p className="error-banner" role="alert">
              {failure} <button onClick={refresh}>Retry</button>
            </p>
          )}
          {!data ? (
            !failure && <Skeleton />
          ) : location.pathname === '/app/family' && !data.members.length ? (
            <Panel title="Your family circle">
              <p>
                {owner
                  ? 'Add a family mate to start a separate medication schedule and care record.'
                  : 'Ask your family owner to add a shared care profile.'}
              </p>
              {owner && (
                <button className="primary" onClick={() => setAdding(true)}>
                  Add first family mate
                </button>
              )}
            </Panel>
          ) : !data.patient ? (
            <Panel title="Patient profile">
              {owner ? (
                <PatientForm mutate={mutate} />
              ) : (
                <p>The family owner can create the patient profile.</p>
              )}
            </Panel>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={member + location.pathname}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                <Routes location={location}>
                  {sections.map(([path, label, short, Icon, View]) => (
                    <Route
                      key={path}
                      path={path}
                      element={
                        <Suspense fallback={<Skeleton />}>
                          <View {...props} />
                        </Suspense>
                      }
                    />
                  ))}
                  <Route
                    path="/app/visits"
                    element={
                      <Suspense fallback={<Skeleton />}>
                        <Visits {...props} />
                      </Suspense>
                    }
                  />
                  {Object.entries({
                    '/overview': '/app/my-health',
                    '/app/overview': '/app/my-health',
                    '/schedule': '/app/medications',
                    '/analytics': '/app/history',
                    '/vault': '/app/vitals-labs',
                    '/visits': '/app/visits',
                    '/safety': '/app/emergency',
                  }).map(([from, to]) => (
                    <Route
                      key={from}
                      path={from}
                      element={<Navigate to={to} replace />}
                    />
                  ))}
                  <Route
                    path="*"
                    element={<Navigate to="/app/my-health" replace />}
                  />
                </Routes>
              </motion.div>
            </AnimatePresence>
          )}
        </main>
        <SiteFooter />
      </div>
      {invite && (
        <Dialog title="Invite a caregiver" onClose={() => setInvite(null)}>
          <p>
            Share this single-use code with a family member. It expires in 30
            minutes.
          </p>
          <strong className="invite-code">{invite.inviteCode}</strong>
          <div className="actions">
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(invite.inviteCode);
                  toast.success('Invite code copied');
                } catch {
                  toast.error('Select and copy the code above.');
                }
              }}
            >
              Copy code
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function ContextWorkspace({ token, onLogout, member }) {
  const nav = useNavigate(),
    { pathname } = useLocation();
  const choose = useCallback(
    (id, path) => {
      const selected = id === sessionStorage.getItem('care-self') ? 'self' : id;
      sessionStorage.setItem('care-member', selected);
      window.dispatchEvent(new Event('care-member-change'));
      nav(path);
    },
    [nav],
  );
  const visited = useRef(null);
  React.useLayoutEffect(() => {
    if (visited.current === pathname) return;
    visited.current = pathname;
    if (pathname === '/app/my-health' && member !== 'self')
      choose('self', pathname);
  }, [pathname, member, choose]);
  if (pathname === '/app/my-health' && member !== 'self') return null;
  return (
    <Workspace
      key={member}
      token={token}
      onLogout={onLogout}
      member={member}
      onMember={choose}
    />
  );
}
function CareBotBoundary({ token, member }) {
  const { pathname } = useLocation();
  return (
    <CareBot
      key={
        (token || 'public') +
        member +
        (pathname.startsWith('/app/') ? 'private' : 'public')
      }
      token={token}
    />
  );
}

export default function App() {
  const [token, setToken] = useState(
    () =>
      sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey),
  );
  const [member, setMember] = useState(
    sessionStorage.getItem('care-member') || 'self',
  );
  useEffect(() => {
    const update = () =>
      setMember(sessionStorage.getItem('care-member') || 'self');
    window.addEventListener('care-member-change', update);
    return () => window.removeEventListener('care-member-change', update);
  }, []);
  const onLogin = useCallback((value, remember = false) => {
    sessionStorage.setItem('care-member', 'self');
    setMember('self');
    if (remember) localStorage.setItem(sessionKey, value);
    else localStorage.removeItem(sessionKey);
    sessionStorage.setItem(sessionKey, value);
    setToken(value);
  }, []);
  const onLogout = useCallback(() => {
    localStorage.removeItem(sessionKey);
    sessionStorage.removeItem('care-member');
    setMember('self');
    sessionStorage.removeItem(sessionKey);
    setToken(null);
  }, []);
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <AmbientCanvas />
        <Toaster theme="light" position="top-right" />
        <Routes>
          <Route
            path="/"
            element={<Portal token={token} onLogin={onLogin} />}
          />
          <Route
            path="/emergency/:emergencyToken"
            element={<PublicView kind="emergency" />}
          />
          <Route path="/scan/:qrCodeId" element={<PublicView kind="scan" />} />
          <Route
            path="/*"
            element={
              token ? (
                <ContextWorkspace
                  token={token}
                  member={member}
                  onLogout={onLogout}
                />
              ) : (
                <Portal
                  protectedPath={window.location.pathname}
                  onLogin={onLogin}
                />
              )
            }
          />
        </Routes>
        <CareBotBoundary token={token} member={member} />
      </MotionConfig>
    </BrowserRouter>
  );
}
Print error for the assignment of cicd
