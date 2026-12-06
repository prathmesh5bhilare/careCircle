import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Plus } from 'lucide-react';
import { CartesianGrid, Area, ReferenceLine, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import {toast} from 'sonner';
import { Dialog, Empty, Field, Panel, Skeleton, Status, dayInZone, formatDate, localInput } from './Shared.jsx';
import { adherence } from './MedicationViews.jsx';
import { exportIntakeCsv, exportIntakePdf, exportVisit } from './exports.js';

const colors = ['#0f766e', '#1d63dc', '#b45309', '#9333a8'];
const dateKey = date => date.toISOString().slice(0, 10);
const dateSequence = (today, count) => Array.from({ length: count }, (_, index) => {
  const day = new Date(today + 'T12:00:00Z');
  day.setUTCDate(day.getUTCDate() - (count - index - 1));
  return dateKey(day);
});
const shortDay = day => day.slice(5).replace('-', '/');

function trend(data) {
  const dailyDoses = new Map();
  const readings = new Map();
  for (const dose of data.doses) {
    const day = dayInZone(dose.scheduledFor, data.patient.timezone);
    if (!dailyDoses.has(day)) dailyDoses.set(day, []);
    dailyDoses.get(day).push(dose);
  }
  for (const item of [...data.patient.vitals].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))) {
    const day = dayInZone(item.recordedAt, data.patient.timezone);
    const point = readings.get(day) || {};
    const pressure = item.bp?.match(/^(\d+)\s*\/\s*(\d+)/);
    if (item.systolic || pressure) {
      point.systolic = item.systolic || Number(pressure[1]);
      point.diastolic = item.diastolic || Number(pressure[2]);
    }
    const sugar = Number.parseFloat(item.sugar);
    if (item.glucose || Number.isFinite(sugar)) point.glucose = item.glucose || sugar;
    if (item.spo2) point.spo2 = item.spo2;
    if (item.pulse) point.pulse = item.pulse;
    readings.set(day, point);
  }
  return dateSequence(data.today, 30).map(day => {
    const { percent } = adherence(dailyDoses.get(day) || []);
    return { day, percent, missed:(dailyDoses.get(day)||[]).filter(d=>d.status==='MISSED').length, ...readings.get(day) };
  });
}

function Chart({ points, metrics, dual = false }) {
  if (!points.some(point => metrics.some(([key]) => point[key] != null))) return <Empty title="No readings in the last 30 days" />;
  return <div className="chart">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <ComposedChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" />
        <XAxis dataKey="day" tickFormatter={shortDay} minTickGap={30} tick={{ fill: '#475569', fontSize: 12 }} />
        <YAxis yAxisId="main" domain={metrics.length === 1 && metrics[0][0] === 'percent' ? [0, 100] : ['auto', 'auto']} tick={{ fill: '#475569', fontSize: 12 }} width={40} />
        {dual && <YAxis yAxisId="adherence" orientation="right" domain={[0, 100]} tick={{ fill: '#475569', fontSize: 12 }} width={40} />}
        <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10 }} labelStyle={{ color: '#0f172a' }} />
        <Legend />
        {dual&&points.filter(p=>p.missed).map(p=><ReferenceLine key={p.day} yAxisId="main" x={p.day} stroke="#F43F5E" strokeDasharray="3 4" label="!"/>)}
        {metrics.map(([key, name], index) => !dual&&key==='percent'?<Area key={key} yAxisId="main" dataKey={key} name={name} stroke={colors[0]} fill="#10b98140"/>:<Line key={key} yAxisId={dual && key === 'percent' ? 'adherence' : 'main'} type="linear" dataKey={key} name={name} stroke={colors[index]} strokeWidth={2} dot={{ r: 2 }} connectNulls={key !== 'percent'} isAnimationActive={false} />)}
      </ComposedChart>
    </ResponsiveContainer>
  </div>;
}

export function Analytics({ data }) {
  const [status, setStatus] = useState('');
  const [medication, setMedication] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(0);
  const points = useMemo(() => trend(data), [data]);
  const medicines = [...new Set(data.doses.map(dose => dose.medicationId?.brandName).filter(Boolean))].sort();
  const doses = data.doses.filter(dose => (!status || dose.status === status) && (!medication || dose.medicationId?.brandName === medication) && (!date || dayInZone(dose.scheduledFor, data.patient.timezone) === date));
  let streak = 0;
  const completed = [...points].reverse();
  if (completed[0].percent !== 100) completed.shift();
  for (const day of completed) {
    if (day.percent !== 100) break;
    streak++;
  }
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(doses.length / 20) - 1));
  return <div className="stack">
    <div className="grid-two">
      <Panel title="30-day adherence"><Chart points={points} metrics={[[ 'percent', 'Due doses taken (%)' ]]} /></Panel>
      <Panel title="Adherence calendar" action={<span className="status taken">{streak} day streak</span>}>
        <p className="muted">Select a day to filter dose history.</p><div className="calendar">
          {points.map(point => <button key={point.day} aria-pressed={date === point.day} aria-label={point.day + ': ' + (point.percent == null ? 'No due doses' : point.percent + '% taken')} className={point.percent === 100 ? 'complete' : point.percent != null ? 'partial' : ''} onClick={() => { setDate(date === point.day ? '' : point.day); setPage(0); }}>{Number(point.day.slice(-2))}</button>)}
        </div><p className="muted">{points[0].day} to {data.today}</p>
      </Panel>
    </div>
    <Panel title="Dose history" action={<div className="actions"><button onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(doses,null,2)],{type:'application/json'}));Object.assign(document.createElement('a'),{href:url,download:'carecircle-history.json'}).click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>JSON</button><button onClick={() => exportIntakeCsv(data, doses)}><Download size={15} /> CSV</button><button onClick={() => exportIntakePdf(data, doses, adherence(doses)).catch(() => toast.error('Could not generate the doctor summary.'))}><Download size={15} /> Doctor summary PDF</button></div>}>
      <div className="filters">
        <Field label="Status"><select value={status} onChange={event => { setStatus(event.target.value); setPage(0); }}><option value="">All statuses</option>{['PENDING', 'CALLING', 'TAKEN', 'MISSED', 'SKIPPED'].map(value => <option key={value}>{value}</option>)}</select></Field>
        <Field label="Medication"><select value={medication} onChange={event => { setMedication(event.target.value); setPage(0); }}><option value="">All medications</option>{medicines.map(name => <option key={name}>{name}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={date} onChange={event => { setDate(event.target.value); setPage(0); }} /></Field>
      </div>
      {!doses.length ? <Empty title="No matching doses" /> : <>
        <div className="table-wrap"><table><thead><tr><th>Scheduled</th><th>Medication</th><th>Status</th><th>Confirmation</th></tr></thead>
          <tbody>{doses.slice(pageIndex * 20, pageIndex * 20 + 20).map(dose => <tr key={dose._id}><td>{formatDate(dose.scheduledFor, data.patient.timezone)}</td><td>{dose.medicationId?.brandName}</td><td><Status status={dose.status} /></td><td>{({ IVR_KEYPAD: 'IVR keypad', QR_SCAN: 'QR scan', CAREGIVER_MANUAL: 'Caregiver' })[dose.confirmedVia] || '—'}</td></tr>)}</tbody>
        </table></div>
        <div className="actions pagination"><button disabled={!pageIndex} onClick={() => setPage(pageIndex - 1)}>Previous</button><span>{pageIndex * 20 + 1}–{Math.min(doses.length, pageIndex * 20 + 20)} of {doses.length}</span><button disabled={(pageIndex + 1) * 20 >= doses.length} onClick={() => setPage(pageIndex + 1)}>Next</button></div>
      </>}
    </Panel>
  </div>;
}

function FormDialog({ title, children, onClose, onSubmit, submitLabel }) {
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try { await onSubmit(form); onClose(); } catch {} finally { setBusy(false); }
  }
  return <Dialog title={title} onClose={onClose}><form className="form-grid" onSubmit={submit}>
    {children}<div className="full actions"><button className="primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button></div>
  </form></Dialog>;
}

function ReportPreview({ report, api, onClose }) {
  const [state, setState] = useState({});
  useEffect(() => {
    let url;
    const controller = new AbortController();
    api('/reports/' + report._id + '/file', { blob: true, signal: controller.signal }).then(blob => {
      if (!controller.signal.aborted) {
        url = URL.createObjectURL(blob);
        setState({ url });
      }
    }).catch(error => { if (!controller.signal.aborted) setState({ error: error.message }); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [api, report._id]);
  return <Dialog title={report.name} onClose={onClose}>
    {report.notes && <p className="preserve-lines">{report.notes}</p>}
    {state.error ? <p role="alert">{state.error}</p> : state.url ? <>
      {report.type === 'application/pdf' ? <iframe className="report-preview" src={state.url} title={report.name} referrerPolicy="no-referrer" /> : <img className="report-image" src={state.url} alt={report.name} />}
      <a className="button" href={state.url} download={report.name}>Download report</a>
    </> : <Skeleton />}
  </Dialog>;
}

export function Vault({ data, api, mutate }) {
  const [dialog, setDialog] = useState(null);
  const [comparison, setComparison] = useState('pressure');
  const points = useMemo(() => trend(data), [data]);
  const metrics = comparison === 'pressure' ? [['systolic', 'Systolic (mmHg)'], ['diastolic', 'Diastolic (mmHg)']] : comparison === 'glucose' ? [['glucose', 'Glucose (mg/dL)']] : [['spo2', 'SpO₂ (%)'], ['pulse', 'Pulse (bpm)']];
  const readings = [...data.patient.vitals].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  return <div className="stack">
    <Panel title="30-day vitals and adherence" action={<button className="primary" onClick={() => setDialog({ kind: 'vital' })}><Plus size={16} /> Log vital signs</button>}>
      <div className="actions chart-tabs">{[['pressure', 'Blood pressure'], ['glucose', 'Blood sugar'], ['other', 'SpO₂ & pulse']].map(([value, name]) => <button key={value} aria-pressed={comparison === value} onClick={() => setComparison(value)}>{name}</button>)}</div>
      <Chart points={points} metrics={[...metrics, ['percent', 'Adherence (%)']]} dual />
      <p className="muted">Vital lines show the latest reading for each recorded day. Adherence uses the right axis. Rose markers indicate missed doses.</p>
    </Panel>
    <div className="grid-two">
      <Panel title="Lab reports and prescriptions" action={<button onClick={() => setDialog({ kind: 'upload' })}><Plus size={16} /> Upload file</button>}>
        {data.reports.length ? <ul className="plain-list">{data.reports.map((report,index) => <li key={report._id} style={{animationDelay:index*.05+'s'}}><FileText size={19} /><div><strong>{report.name}</strong><small>{report.category === 'PRESCRIPTION' ? 'Prescription' : 'Lab report'} · {report.testDate || formatDate(report.createdAt, data.patient.timezone)}</small></div><button onClick={() => setDialog({ kind: 'preview', report })}>Preview</button></li>)}</ul> : <Empty title="No documents yet">Upload a PDF, JPEG, or PNG of up to 10 MB.</Empty>}
      </Panel>
      <Panel title="Recent readings">{readings.length ? <ul className="plain-list">{readings.slice(0, 8).map(item => <li key={item._id}><div>
        <strong>{[
          item.systolic ? item.systolic + '/' + item.diastolic + ' mmHg' : item.bp,
          item.glucose ? item.glucose + ' mg/dL' : item.sugar,
          item.spo2 && item.spo2 + '% SpO₂', item.pulse && item.pulse + ' bpm',item.bmi&&item.bmi+' BMI'
        ].filter(Boolean).join(' · ')}</strong><small>{formatDate(item.recordedAt, data.patient.timezone)}</small>{item.notes && <p className="preserve-lines">{item.notes}</p>}</div></li>)}</ul> : <Empty title="No readings logged" />}</Panel>
    </div>
    {dialog?.kind === 'vital' && <FormDialog title="Log vital signs" submitLabel="Save reading" onClose={() => setDialog(null)} onSubmit={form => {
      const body = { notes: form.get('notes'), recordedAt: new Date(form.get('recordedAt')).toISOString() };
      for (const key of ['systolic', 'diastolic', 'glucose', 'spo2', 'pulse','bmi']) if (form.get(key)) body[key] = Number(form.get(key));
      return mutate('/vitals', 'POST', body, 'Reading recorded');
    }}>
      {[['systolic', 'Systolic (mmHg)', 500], ['diastolic', 'Diastolic (mmHg)', 500], ['glucose', 'Blood sugar (mg/dL)', 3000], ['spo2', 'SpO₂ (%)', 100], ['pulse', 'Pulse (bpm)', 400],['bmi','BMI (kg/m²)',200]].map(([name, label, max]) => <Field key={name} label={label}><input type="number" name={name} min={1} step={name==='bmi'?'0.1':1} max={max} /></Field>)}
      <Field label="Recorded at (your device time)"><input name="recordedAt" type="datetime-local" defaultValue={localInput(new Date())} required /></Field>
      <Field label="Doctor or caregiver notes"><textarea name="notes" maxLength={2000} /></Field>
    </FormDialog>}
    {dialog?.kind === 'upload' && <FormDialog title="Upload a health document" submitLabel="Upload document" onClose={() => setDialog(null)} onSubmit={form => mutate('/reports', 'POST', form, 'Document uploaded')}>
      <Field label="Test or document date"><input type="date" name="testDate" required defaultValue={localInput(new Date()).slice(0,10)}/></Field><Field label="Document type"><select name="category"><option value="LAB">Lab report</option><option value="PRESCRIPTION">Prescription</option></select></Field>
      <Field label="File"><input type="file" name="file" accept="application/pdf,image/jpeg,image/png" required /></Field>
      <Field label="Doctor or caregiver notes"><textarea name="notes" maxLength={2000} /></Field>
    </FormDialog>}
    {dialog?.kind === 'preview' && <ReportPreview report={dialog.report} api={api} onClose={() => setDialog(null)} />}
  </div>;
}

export function Visits({ data, mutate, api }) {
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const { patient, appointments } = data;
  return <div className="stack">
    <Panel title="Visit schedule" action={<button className="primary" onClick={() => setDialog({ kind: 'add' })}><Plus size={16} /> Schedule visit</button>}>
      {!appointments.length && <Empty title="No visits scheduled">Add your next clinic or hospital appointment.</Empty>}
      <div className="visit-list">{appointments.map(visit => <article className="visit" key={visit._id}>
        <header><h3>{visit.clinician}</h3><p>{visit.location} · {formatDate(visit.date, patient.timezone)}</p></header>
        {visit.notes && <p className="preserve-lines">{visit.notes}</p>}
        <div className="form-stack">{visit.checklist.map(item => <label className="check" key={item._id}>
          <input type="checkbox" checked={item.done} disabled={busy} onChange={async event => {
            setBusy(true);
            try { await mutate('/appointments/' + visit._id + '/checklist/' + item._id, 'PATCH', { done: event.target.checked }); } catch {} finally { setBusy(false); }
          }} />{item.label}</label>)}</div>
        <div className="actions"><button disabled={busy} onClick={async () => {
          setBusy(true);
          try { await exportVisit(data, visit, api); } catch { toast.error('Could not generate the visit brief.'); } finally { setBusy(false); }
        }}><Download size={16} /> One-page visit brief</button><button onClick={() => setDialog({ kind: 'remove', visit })}>Remove</button></div>
      </article>)}</div>
    </Panel>
    {dialog?.kind === 'add' && <FormDialog title="Schedule a visit" submitLabel="Save appointment" onClose={() => setDialog(null)} onSubmit={form => {
      const body = Object.fromEntries(form);
      body.date = new Date(body.date).toISOString();
      return mutate('/appointments', 'POST', body, 'Appointment saved');
    }}>
      <Field label="Clinician or specialty"><input name="clinician" maxLength={120} required /></Field>
      <Field label="Clinic or hospital"><input name="location" maxLength={120} required /></Field>
      <Field label="Appointment (your device time)"><input type="datetime-local" name="date" required /></Field>
      <Field label="Questions or notes"><textarea name="notes" maxLength={2000} /></Field>
    </FormDialog>}
    {dialog?.kind === 'remove' && <Dialog title="Remove this appointment?" onClose={() => setDialog(null)}><p>The visit and its checklist will be removed.</p><div className="actions">
      <button className="danger-button" disabled={busy} onClick={async () => {
        setBusy(true);
        try { await mutate('/appointments/' + dialog.visit._id, 'DELETE', undefined, 'Appointment removed'); setDialog(null); } catch {} finally { setBusy(false); }
      }}>Remove appointment</button><button onClick={() => setDialog(null)}>Cancel</button></div>
    </Dialog>}
  </div>;
}

