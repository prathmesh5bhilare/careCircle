import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowUpRight, Droplet, HeartPulse, Package, PhoneCall, Pill, Plus, TriangleAlert } from 'lucide-react';
import {toast} from 'sonner';
import {motion} from 'framer-motion';
import {useSearchParams} from 'react-router-dom';
import { Dialog, Empty, Field, Panel, QR, Status, dayInZone, formatDate, split } from './Shared.jsx';
import IVRSimulatorModal from './IVRSimulatorModal.jsx';

const medicineGroups = [['Morning', '00:00', '12:00'], ['Afternoon', '12:00', '18:00'], ['Night', '18:00', '24:00']];
const stockFields = ['stockRemaining', 'lowStockThreshold', 'tabletsPerStrip', 'tabletsPerDose'];
export const todayDoses = data => data.doses.filter(dose => dayInZone(dose.scheduledFor, data.patient.timezone) === data.today).sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
export const adherence = doses => {
  const eligible = doses.filter(dose => dose.status !== 'SKIPPED' && (dose.status === 'TAKEN' || new Date(dose.scheduledFor) <= new Date()));
  const taken = eligible.filter(dose => dose.status === 'TAKEN').length;
  return { eligible: eligible.length, taken, percent: eligible.length ? Math.round(100 * taken / eligible.length) : null };
};

export function Refill({ medications }) {
  const low = medications.filter(medication => medication.stockRemaining <= medication.lowStockThreshold);
  if (!low.length) return <Empty title="Stock levels are healthy">Refill alerts appear when a medicine reaches its threshold.</Empty>;
  const lines = low.map(medication => {
    const strips = Math.max(1, Math.ceil((medication.lowStockThreshold + medication.tabletsPerStrip - medication.stockRemaining) / medication.tabletsPerStrip));
    return medication.genericSalts.join(' + ') + ' (' + medication.brandName + ') — ' + strips + (strips === 1 ? ' strip' : ' strips') + ' of ' + medication.tabletsPerStrip;
  });
  const message = ['Hello, please confirm availability for:', ...lines].join('\n');
  return <div className="stack"><ul className="plain-list">{low.map((medication, index) => <li key={medication._id}>
    <Package size={18} /><div><strong>{medication.brandName}</strong><small>{lines[index]}</small></div><span className="status missed">{medication.stockRemaining} left</span>
  </li>)}</ul><div className="actions">
    <button onClick={async () => {
      try { await navigator.clipboard.writeText(message); toast.success('Refill list copied'); } catch { toast.error('Could not copy the refill list.'); }
    }}>Copy pharmacy list</button>
    <a className="button" target="_blank" rel="noreferrer" href={'https://wa.me/?text=' + encodeURIComponent(message)}>Share on WhatsApp</a>
  </div></div>;
}

export function Overview({ data,activity=[] }) {
  const { patient, medications } = data;
  const doses = todayDoses(data);
  const stats = adherence(doses);
  const missed = doses.filter(dose => dose.status === 'MISSED');
  const upcoming = data.scheduledCalling ? doses.filter(dose => dose.status === 'CALLING' || (dose.status === 'PENDING' && (new Date(dose.scheduledFor) > new Date() || new Date(dose.nextRetryAt) > new Date()))).slice(0, 5) : [];
  const [clock,setClock]=useState(Date.now());
  React.useEffect(()=>{const tick=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(tick);},[]);
  const minutesToCall=data.nextCallAt?Math.max(0,Math.ceil((Date.parse(data.nextCallAt)-clock)/60000)):null;
  const readings = [...patient.vitals].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const bp = readings.find(item => item.systolic || item.bp);
  const glucose = readings.find(item => item.glucose || item.sugar);
  const oxygen = readings.find(item => item.spo2);
  const pulse = readings.find(item => item.pulse);
  const metrics = [
    ['Blood pressure', bp?.systolic ? bp.systolic + '/' + bp.diastolic : bp?.bp, 'mmHg', HeartPulse, bp],
    ['Blood sugar', glucose?.glucose || glucose?.sugar?.split(' ')[0], 'mg/dL', Droplet, glucose],
    ['Oxygen saturation', oxygen?.spo2, '%', Activity, oxygen],
    ['Pulse', pulse?.pulse, 'bpm', HeartPulse, pulse]
  ];
  return <div className="stack">
    <div className="metric-grid">{[['Adherence',stats.percent==null?'—':stats.percent+'%'],['Active salts',new Set(medications.flatMap(m=>m.genericSalts)).size],['Low-stock alerts',medications.filter(m=>m.stockRemaining<=m.lowStockThreshold).length],[patient.demo?'Next practice reminder':'Next call',(patient.demo||data.scheduledCalling)&&minutesToCall!==null?minutesToCall+' min':'Unscheduled']].map(([label,value],i)=><motion.div className="panel metric" key={label} initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{delay:i*.05}}><small>{label}</small><strong>{value}</strong></motion.div>)}</div>
    <div className="actions"><Link className="button" to="/app/scanner">Scan prescription</Link><Link className="button" to="/app/visits">Doctor visits</Link><Link className="button" to="/app/vitals-labs">Log vitals</Link></div>
    <div className="metric-grid">{metrics.map(([name, value, unit, Icon, reading]) => <Panel key={name} className="metric">
      <div><span className="metric-icon"><Icon size={18} /></span><span>{name}</span></div>
      <strong>{value || '—'} {value && <small>{unit}</small>}</strong>
      {reading && <small>{formatDate(reading.recordedAt, patient.timezone)}</small>}
    </Panel>)}</div>
    <div className="grid-two overview-grid">
      <Panel title="Today’s adherence" action={<Link to="/app/history" className="subtle-link">View analytics <ArrowUpRight size={15} /></Link>}>
        <div className="adherence"><div className="ring svg-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><motion.circle cx="50" cy="50" r="45" initial={{pathLength:0}} animate={{pathLength:(stats.percent||0)/100}}/></svg><strong>{stats.percent === null ? '—' : stats.percent + '%'}</strong></div>
          <div><strong>{stats.taken} of {stats.eligible} due doses taken</strong><p className="muted">{doses.length} scheduled today</p><Link to="/app/medications">Open today’s schedule</Link></div></div>
      </Panel>
      <Panel title="Upcoming IVR calls">
        {upcoming.length ? <ul className="plain-list">{upcoming.map(dose => <li key={dose._id}><PhoneCall size={18} /><div><strong>{dose.medicationId?.brandName}</strong><small>{dose.nextRetryAt && dose.status !== 'CALLING' ? formatDate(dose.nextRetryAt, patient.timezone) : dose.scheduledTimeStr}</small></div><Status status={dose.status} /></li>)}</ul>
          : <Empty title="No upcoming calls">{data.scheduledCalling ? 'Scheduled reminders appear here.' : 'Automatic live calling is disabled.'}</Empty>}
      </Panel>
      <Panel title="Live family activity">{activity.length?activity.map((a,i)=><p key={i}>{formatDate(a.time,patient.timezone)} · {a.message}</p>):<p>Listening for family updates.</p>}</Panel>
      <Panel title="Missed doses">{missed.length ? <ul className="plain-list">{missed.map(dose => <li key={dose._id}><TriangleAlert size={18} /><div><strong>{dose.medicationId?.brandName}</strong><small>{dose.scheduledTimeStr}</small></div><Status status={dose.status} /></li>)}</ul> : <Empty title="No missed doses today" />}</Panel>
      <Panel title="Refill alerts"><Refill medications={medications} /></Panel>
    </div>
  </div>;
}

function MedicationForm({ api, mutate, onClose }) {
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [fields, setFields] = useState({ brandName: '', genericSalts: '', scheduleTimes: '09:00', dosageInstruction: '', visualCue: '' });

  function update(event) {
    const { name, value } = event.target;
    setFields({ ...fields, [name]: value });
    setReview(null);
  }

  async function submit(event) {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const body = { ...raw, genericSalts: split(raw.genericSalts), scheduleTimes: split(raw.scheduleTimes) };
    for (const field of stockFields) body[field] = Number(raw[field]);
    setBusy(true);
    try {
      const result = await api('/medications/check-conflicts', { method: 'POST', body });
      if (!body.genericSalts.length || result.allergyMatches.length || (result.duplicateSalts.length && !review?.acknowledged)) {
        setReview({ ...result, acknowledged: false });
        return;
      }
      await mutate('/medications', 'POST', { ...body, reviewedDuplicate: Boolean(review?.acknowledged) }, 'Medication added');
      onClose();
    } catch (error) {
      toast.error(error.message, { id: 'medication-save' });
    } finally { setBusy(false); }
  }

  async function ocr(event) {
    const file = event.target.files[0];
    if (!file) return;
    const body = new FormData();
    body.append('prescription', file);
    setBusy(true);
    try {
      const result = await api('/prescriptions/ocr', { method: 'POST', body });
      setSuggestions(result.medicines);
      if (!result.medicines.length) toast('No medication suggestions found.');
    } catch (error) { toast.error(error.message); } finally { setBusy(false); }
  }

  return <div className="stack">
    <Field label="Extract suggestions from a prescription image"><input type="file" accept="image/png,image/jpeg" onChange={ocr} disabled={busy} /></Field>
    {!!suggestions.length && <div className="actions">{suggestions.map((item, index) => <button key={index} onClick={() => {
      setFields({ ...fields, ...item, genericSalts: item.genericSalts.join(', '), scheduleTimes: item.scheduleTimes.join(', ') });
      setReview(null);
    }}>{item.brandName}</button>)}<small>Verify suggestions against the prescription before saving.</small></div>}
    <form className="form-grid" onSubmit={submit}>
      {[['brandName', 'Medicine name'], ['genericSalts', 'Exact generic salts (comma separated)'], ['dosageInstruction', 'Prescribed dose instructions'], ['visualCue', 'Spoken description for the call'], ['scheduleTimes', 'Times (HH:mm, comma separated)']].map(([name, title]) =>
        <Field key={name} label={title}><input name={name} required={name !== 'genericSalts'} value={fields[name]} onChange={update} /></Field>)}
      {[['stockRemaining', 'Tablets on hand', 30, 0], ['lowStockThreshold', 'Low stock threshold', 5, 0], ['tabletsPerStrip', 'Tablets per strip', 10, 1], ['tabletsPerDose', 'Tablets per dose', 1, 0.25]].map(([name, title, initial, min]) =>
        <Field key={name} label={title}><input name={name} type="number" defaultValue={initial} min={min} step={name === 'tabletsPerDose' ? 'any' : 1} required /></Field>)}
      {review && <div className="full error-banner" role="status">
        {!fields.genericSalts && <p>Enter the verified generic salts.{review.resolvedSalts.length > 0 && ' Possible matches: ' + review.resolvedSalts.join(', ') + '.'}</p>}
        {!!review.allergyMatches.length && <p>Listed allergy matches: {review.allergyMatches.join(', ')}.</p>}
        {!!review.duplicateSalts.length && <><p>Active salt matches: {review.duplicateSalts.map(match => match.salt + ' (' + match.existingBrand + ')').join(', ')}.</p>
          <label className="check"><input type="checkbox" checked={review.acknowledged} onChange={event => setReview({ ...review, acknowledged: event.target.checked })} /> I verified the duplicate against the prescription</label></>}
      </div>}
      <div className="actions full"><button className="primary" disabled={busy || !!review?.allergyMatches.length}>{busy ? 'Checking…' : 'Check salts and save'}</button></div>
    </form>
  </div>;
}

function StockForm({ medication, mutate, close }) {
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const body = Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, Number(value)]));
    setBusy(true);
    try { await mutate('/medications/' + medication._id + '/stock', 'PATCH', body, 'Stock updated'); close(); } catch {} finally { setBusy(false); }
  }
  return <form className="form-stack" onSubmit={submit}>
    {[['stockRemaining', 'Tablets on hand', 0], ['lowStockThreshold', 'Low stock threshold', 0], ['tabletsPerStrip', 'Tablets per strip', 1]].map(([name, title, min]) =>
      <Field key={name} label={title}><input type="number" name={name} min={min} step={name === 'stockRemaining' ? 'any' : 1} required defaultValue={medication[name]} /></Field>)}
    <button className="primary" disabled={busy}>Save stock</button>
  </form>;
}

export function Schedule({ data, api, mutate, owner }) {
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [query,setQuery]=useSearchParams();
  React.useEffect(()=>{if(query.get('sim')==='mr'){setDialog({kind:'sim',marathi:true,dose:data.doses[0]||{medicationId:{brandName:'सकाळचे औषध'}}});setQuery({}, {replace:true});}},[query,setQuery,data.doses]);
  const close = () => setDialog(null);
  const doses = todayDoses(data);
  async function apply(path, method, body, message) {
    setBusy(true);
    try { await mutate(path, method, body, message); close(); } catch {} finally { setBusy(false); }
  }
  return <div className="stack">
    <Panel title="Regional calls">{(data.trialCalls || data.exotelCalls) && <div><p>{data.trialCalls ? 'Trial calls play Twilio’s sample greeting. Use the simulator to hear the Marathi reminder.' : data.exotelRecorded ? 'Exotel plays the recording configured for your workspace.' : 'Exotel reads the saved spoken description using the selected language.'} {data.exotelKeypad ? 'Press 1 on the call after taking the dose, or press 2 to get another call in 30 minutes.' : 'Record intake with Mark taken.'}</p><label className="check"><input type="checkbox" disabled={!owner || !data.phoneOptInAvailable || busy} checked={Boolean(data.scheduledCalling)} onChange={e => apply('/patient/scheduled-calls', 'PATCH', { enabled: e.target.checked }, 'Automatic call preference updated')} /> Automatically call this profile’s phone at medication times</label></div>}<Field label="Call language"><select disabled={!owner} value={data.patient.preferredLanguage} onChange={e=>mutate('/patient/language','PATCH',{preferredLanguage:e.target.value},'Call language updated').catch(()=>{})}><option value="mr-IN">मराठी Marathi</option><option value="hi-IN">हिंदी Hindi</option><option value="en-IN">English</option></select></Field></Panel>
    <Panel title="Today’s timeline" action={<button className="primary" onClick={() => setDialog({ kind: 'add' })}><Plus size={16} /> Add medication</button>}>
      {medicineGroups.map(([name, start, end]) => {
        const group = doses.filter(dose => dose.scheduledTimeStr >= start && dose.scheduledTimeStr < end && dose.status !== 'SKIPPED');
        return <section className="timeline" key={name}><h3>{name}</h3>{!group.length ? <p className="muted">No doses scheduled.</p> :
          group.map((dose,index) => <article key={dose._id} style={{animationDelay:index*.05+'s'}} className="dose-row">
            <time>{dose.scheduledTimeStr}</time><div><strong>{dose.medicationId?.brandName || 'Medication'}</strong><small>{dose.medicationId?.dosageInstruction}</small></div>
            <Status status={dose.status} /><div className="actions">
              <button onClick={() => setDialog({ kind: 'sim', dose })}>Simulate IVR</button>
              {data.callingAvailable && ['PENDING', 'CALLING'].includes(dose.status) && <button disabled={busy || (data.trialCalls && Boolean(dose.trialCallAttemptedAt)) || (data.exotelCalls && !data.exotelKeypad && Boolean(dose.exotelCallAttemptedAt)) || (data.exotelKeypad && new Date(dose.nextRetryAt) > new Date()) || Math.abs(Date.now() - Date.parse(dose.scheduledFor)) > 90 * 60_000} onClick={() => apply('/doses/' + dose._id + '/call-now', 'POST', {}, 'Call requested')}>{data.trialCalls ? (dose.trialCallAttemptedAt ? 'Trial call attempted' : 'Call now (trial)') : data.exotelCalls && !data.exotelKeypad && dose.exotelCallAttemptedAt ? 'Exotel call attempted' : 'Call now'}</button>}
              {dose.status !== 'TAKEN' && new Date(dose.scheduledFor) <= new Date() && <button disabled={busy} onClick={() => apply('/doses/' + dose._id + '/confirm', 'POST', {}, 'Dose recorded')}>Mark taken</button>}
            </div>
          </article>)}</section>;
      })}
    </Panel>
    <Panel title="Active medicines and stickers">
      {!data.medications.length ? <Empty title="No active medicines">Add a prescribed medication to create its schedule.</Empty> : <div className="stack">{data.medications.map(medication => <article className="medicine-row" key={medication._id}><Pill size={20} /><div><strong>{medication.brandName}</strong><small>{medication.genericSalts.join(' + ')} · {medication.stockRemaining} tablets on hand</small></div><div className="actions">
        <button onClick={() => setDialog({ kind: 'qr', medication })}>QR sticker</button><button onClick={() => setDialog({ kind: 'stock', medication })}>Update stock</button>
        {owner && <button onClick={() => setDialog({ kind: 'archive', medication })}>Archive</button>}
      </div></article>)}</div>}
    </Panel>
    {dialog?.kind === 'add' && <Dialog title="Add a medication" onClose={close}><MedicationForm api={api} mutate={mutate} onClose={close} /></Dialog>}
    {dialog?.kind === 'sim' && <IVRSimulatorModal dose={dialog.dose} patient={dialog.marathi?{preferredLanguage:'mr-IN'}:data.patient} onClose={close} />}
    {dialog?.kind === 'qr' && <Dialog title="Medicine strip sticker" onClose={close}><QR path={'/scan/' + dialog.medication.qrCodeId} name={dialog.medication.brandName} printable /></Dialog>}
    {dialog?.kind === 'stock' && <Dialog title="Update stock" onClose={close}><StockForm medication={dialog.medication} mutate={mutate} close={close} /></Dialog>}
    {dialog?.kind === 'archive' && <Dialog title="Archive medication?" onClose={close}><p>{dialog.medication.brandName} will leave the active schedule. Past dose records will stay in the intake history.</p>
      <div className="actions"><button className="danger-button" disabled={busy} onClick={() => apply('/medications/' + dialog.medication._id, 'DELETE', undefined, 'Medication archived')}>Archive medication</button><button onClick={close}>Cancel</button></div>
    </Dialog>}
  </div>;
}

