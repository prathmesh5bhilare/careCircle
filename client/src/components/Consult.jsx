import React, { useEffect, useState } from 'react';
import { Video, ShieldCheck, Send, Stethoscope } from 'lucide-react';
import { toast } from 'sonner';
import { Panel, Field, Dialog, split } from './Shared.jsx';
import drMeeraJoshi from '../assets/dr-meera-joshi.jpg';
import drArjunShah from '../assets/dr-arjun-shah.jpg';
import drNehaKulkarni from '../assets/dr-neha-kulkarni.jpg';

const doctorPortraits = {
  'Dr. Meera Joshi': drMeeraJoshi,
  'Dr. Arjun Shah': drArjunShah,
  'Dr. Neha Kulkarni': drNehaKulkarni,
};
export default function Consult({ data, api, mutate, onMember }) {
  const [directory, setDirectory] = useState([]),
    [rooms, setRooms] = useState([]),
    [selected, setSelected] = useState(null),
    [share, setShare] = useState(false),
    [busy, setBusy] = useState(false),
    [filters, setFilters] = useState({
      specialty: '',
      language: '',
      fee: '',
      available: false,
    }),
    [text, setText] = useState(''),
    [rx, setRx] = useState(false);
  useEffect(() => {
    let active = true,
      version = 0;
    async function refresh() {
      const n = ++version;
      try {
        const rows = await api('/consultations');
        if (active && n === version) setRooms(rows);
      } catch (e) {
        if (active) toast.error(e.message);
      }
    }
    api('/consultations/doctors')
      .then((rows) => {
        if (active) setDirectory(rows);
      })
      .catch((e) => toast.error(e.message));
    refresh();
    window.addEventListener('care-room-update', refresh);
    return () => {
      active = false;
      window.removeEventListener('care-room-update', refresh);
    };
  }, [api]);
  const room = rooms.find((r) => r._id === selected);
  const filtered = directory.filter(
    (d) =>
      (!filters.specialty || d.specialty === filters.specialty) &&
      (!filters.language || d.languages.includes(filters.language)) &&
      (!filters.fee || d.fee <= Number(filters.fee)) &&
      (!filters.available || d.available),
  );
  async function action(fn) {
    setBusy(true);
    try {
      await fn();
      setRooms(await api('/consultations'));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  function receive(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    action(async () => {
      const body = data.patient.demo
        ? {}
        : {
            ...f,
            genericSalts: split(f.salts),
            scheduleTimes: split(f.times),
            stockRemaining: Number(f.stock),
            tabletsPerDose: Number(f.units),
            lowStockThreshold: 5,
            tabletsPerStrip: Number(f.strip),
            verified: f.verified === 'on',
          };
      await mutate(
        '/consultations/' + room._id + '/prescription',
        'POST',
        body,
        'Prescription added to schedule',
      );
      setRx(false);
    });
  }
  if (room)
    return (
      <div className="stack">
        <div className="actions">
          <button onClick={() => setSelected(null)}>
            ← Specialist directory
          </button>
        </div>
        <div className="grid-two">
          <Panel title={room.doctorId.name}>
            <div className="video-stage">
              <Video size={38} />
              <h3>Simulated consultation room</h3>
              <p>
                {room.doctorId.specialty} · {data.patient.name}
              </p>
            </div>
            <h3>Room chat</h3>
            <div className="room-chat" aria-live="polite">
              {room.messages.map((m) => (
                <p key={m._id}>
                  <b>{m.author}</b>
                  <br />
                  {m.text}
                </p>
              ))}
            </div>
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault();
                action(async () => {
                  await api('/consultations/' + room._id + '/messages', {
                    method: 'POST',
                    body: { text },
                  });
                  setText('');
                });
              }}
            >
              <input
                aria-label="Room message"
                maxLength={1500}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button disabled={busy || !text.trim()}>
                <Send size={16} />
                Send
              </button>
            </form>
          </Panel>
          <Panel title="Shared patient brief">
            {room.shared ? (
              <>
                <h3>{room.brief.name}</h3>
                <p>
                  Allergies ·{' '}
                  {room.brief.allergies.join(', ') || 'None recorded'}
                </p>
                <p>
                  Active tablets ·{' '}
                  {room.brief.meds
                    .map(
                      (m) =>
                        m.brandName + ' (' + m.genericSalts.join(', ') + ')',
                    )
                    .join(' · ') || 'None recorded'}
                </p>
                <h3>Recent lab reports</h3>
                {room.brief.reports.map((r) => (
                  <p key={r._id}>
                    {r.name} · {r.notes}{' '}
                    <button
                      onClick={async () => {
                        try {
                          const file = await api(
                            '/consultations/' + room._id + '/reports/' + r._id,
                            { blob: true },
                          );
                          const url = URL.createObjectURL(file);
                          Object.assign(document.createElement('a'), {
                            href: url,
                            download: r.name,
                          }).click();
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                        } catch (e) {
                          toast.error(e.message);
                        }
                      }}
                    >
                      Download shared report
                    </button>
                  </p>
                ))}
              </>
            ) : (
              <p>The patient brief is private for this visit.</p>
            )}
            <button
              className="primary"
              disabled={!!room.medicationId}
              onClick={() => setRx(true)}
            >
              {room.medicationId
                ? 'Prescription scheduled'
                : 'Receive digital prescription'}
            </button>
          </Panel>
        </div>
        {rx && (
          <Dialog
            title="Review digital prescription"
            onClose={() => setRx(false)}
          >
            <form className="form-stack" onSubmit={receive}>
              {data.patient.demo ? (
                <p>
                  Atorva 10 (atorvastatin) · 1 tablet at bedtime after dinner ·
                  21:00. Issued for {data.patient.name}.
                </p>
              ) : (
                <>
                  <p>
                    Transcribe a prescription already issued by your clinician.
                  </p>
                  {[
                    ['brandName', 'Prescribed medicine', 'Atorva 10'],
                    ['salts', 'Generic salts (comma separated)', 'atorvastatin'],
                    ['dosageInstruction', 'Dose instructions', '1 tablet at bedtime after dinner'],
                    ['visualCue', 'Spoken description', 'small white oval tablet'],
                    ['times', 'Times (HH:mm, comma separated)', '21:00'],
                    ['stock', 'Tablets on hand', '15'],
                    ['units', 'Tablets per dose', '1'],
                    ['strip', 'Tablets per strip', '15'],
                  ].map(([name, label, defaultVal]) => (
                    <Field key={name} label={label}>
                      <input name={name} defaultValue={defaultVal} required />
                    </Field>
                  ))}
                  <label>
                    <input required type="checkbox" name="verified" /> I checked
                    these details against the issued prescription.
                  </label>
                </>
              )}
              <button className="primary" disabled={busy}>
                Check salts and add to schedule
              </button>
            </form>
          </Dialog>
        )}
      </div>
    );
  return (
    <div className="stack">
      <Panel title="Book a simulated digital visit">
        <div className="filters">
          <Field label="Consultation for">
            <select
              value={data.patient._id}
              onChange={(e) => onMember(e.target.value, '/app/consult-doctor')}
            >
              <option value={data.selfId}>My Health</option>
              {data.members.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          {[
            [
              'specialty',
              'Specialty',
              [...new Set(directory.map((d) => d.specialty))],
            ],
            ['language', 'Language', ['Marathi', 'Hindi', 'English']],
            ['fee', 'Maximum fee (₹)', ['400', '600', '800']],
          ].map(([key, label, choices]) => (
            <Field key={key} label={label}>
              <select
                value={filters[key]}
                onChange={(e) =>
                  setFilters({ ...filters, [key]: e.target.value })
                }
              >
                <option value="">All</option>
                {choices.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          ))}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={filters.available}
            onChange={(e) =>
              setFilters({ ...filters, available: e.target.checked })
            }
          />{' '}
          Available now
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={share}
            onChange={(e) => setShare(e.target.checked)}
          />{' '}
          Share active tablets, allergies and recent lab information in this
          room
        </label>
      </Panel>
      <div className="feature-grid">
        {filtered.map((d) => {
          const portrait = doctorPortraits[d.name];
          return (
            <article key={d._id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-3.5 mb-3">
                  {portrait ? (
                    <div className="relative flex-none">
                      <img
                        src={portrait}
                        alt={d.name}
                        className="w-16 h-16 rounded-2xl object-cover object-top border-2 border-white shadow-sm"
                      />
                      <span
                        title={d.available ? 'Available' : 'Unavailable'}
                        className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full ring-2 ring-white ${
                          d.available ? 'bg-emerald-500' : 'bg-amber-400'
                        }`}
                      />
                    </div>
                  ) : (
                    <span className="w-12 h-12 rounded-xl bg-emerald-100 text-[#0B5D4B] flex items-center justify-center">
                      <Stethoscope size={22} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h3 className="m-0 text-base font-bold text-[#0F2E24]">{d.name}</h3>
                    <span className="inline-flex items-center px-2.5 py-0.5 mt-1 rounded-full text-xs font-semibold bg-emerald-50 text-[#0B5D4B] border border-emerald-200/70">
                      {d.specialty}
                    </span>
                  </div>
                </div>
                <p className="m-0 text-sm text-[#355449]">
                  Consultation fee · ₹{d.fee}
                </p>
                <small className="text-xs text-[#355449]">{d.languages.join(' · ')}</small>
              </div>
              <button
                className="primary w-full"
                disabled={busy || !d.available}
                onClick={() =>
                  action(async () => {
                    const r = await api('/consultations', {
                      method: 'POST',
                      body: { doctorId: d._id, share },
                    });
                    setSelected(r._id);
                  })
                }
              >
                {d.available ? 'Book consultation' : 'Unavailable'}
              </button>
            </article>
          );
        })}
      </div>
      {!filtered.length && <p>No specialists match these filters.</p>}
      <Panel title="Your consultation rooms">
        {rooms.length ? (
          rooms.map((r) => (
            <button key={r._id} onClick={() => setSelected(r._id)}>
              {r.doctorId.name} · {new Date(r.createdAt).toLocaleDateString()}
            </button>
          ))
        ) : (
          <p>No visits booked for this profile.</p>
        )}
      </Panel>
    </div>
  );
}
