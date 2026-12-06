import React, { useState } from 'react';
import { Dialog, Field, Panel, QR, split } from './Shared.jsx';
import { EmergencyCard } from './PublicViews.jsx';

export function PatientForm({ patient, mutate }) {
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try { await mutate('/patient', 'PUT', { ...fields, age: Number(fields.age) }, 'Patient profile saved'); } catch {} finally { setBusy(false); }
  }
  return <form className="form-grid" onSubmit={submit}>
    <Field label="Patient name"><input name="name" required defaultValue={patient?.name} maxLength={120} /></Field>
    <Field label="Age"><input name="age" type="number" min="0" max="130" required defaultValue={patient?.age} /></Field>
    <Field label="Blood group"><select name="bloodGroup" defaultValue={patient?.bloodGroup || 'Unknown'}>{['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(group => <option key={group}>{group}</option>)}</select></Field>
    <Field label="Patient phone for IVR (optional)"><input name="phoneNumber" type="tel" placeholder="+919000000000" defaultValue={patient?.phoneNumber} /></Field>
    <Field label="Call language"><select name="preferredLanguage" defaultValue={patient?.preferredLanguage || 'hi-IN'}><option value="hi-IN">Hindi</option><option value="en-IN">English</option><option value="mr-IN">Marathi (मराठी)</option></select></Field>
    <Field label="Medication time zone"><input name="timezone" required defaultValue={patient?.timezone || 'Asia/Kolkata'} /></Field>
    <div className="actions full"><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save patient profile'}</button></div>
  </form>;
}

export function Safety({ data, mutate, owner }) {
  const { patient, medications } = data;
  const [allergies, setAllergies] = useState(patient.allergies.join(', '));
  const [conditions, setConditions] = useState(patient.conditions.join(', '));
  const [contacts, setContacts] = useState(patient.contacts);
  const [enabled, setEnabled] = useState(patient.emergencyEnabled);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const payload = { allergies: split(allergies), conditions: split(conditions), contacts: contacts.map(({ name, phone }) => ({ name, phone })), emergencyEnabled: enabled };
  const preview = { ...patient, ...(owner && payload), salts: [...new Set(medications.flatMap(medication => medication.genericSalts))] };

  async function save() {
    setBusy(true);
    try { await mutate('/safety', 'PUT', payload, 'Safety settings saved'); setConfirm(false); } catch {} finally { setBusy(false); }
  }

  return <div className="stack">
    <div className="grid-two">
      <Panel title="Allergies and chronic conditions">
        {owner ? <form className="form-stack" onSubmit={event => {
          event.preventDefault();
          if (patient.emergencyEnabled || enabled) setConfirm(true); else save();
        }}>
          <Field label="Drug allergies (comma separated)"><textarea value={allergies} onChange={event => setAllergies(event.target.value)} /></Field>
          <Field label="Chronic conditions (comma separated)"><textarea value={conditions} onChange={event => setConditions(event.target.value)} /></Field>
          <div className="form-stack"><strong>Emergency contacts</strong>
            {contacts.map((contact, index) => <div className="contact-row" key={index}>
              <Field label="Name"><input required value={contact.name} onChange={event => setContacts(contacts.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /></Field>
              <Field label="Phone"><input required type="tel" value={contact.phone} onChange={event => setContacts(contacts.map((item, i) => i === index ? { ...item, phone: event.target.value } : item))} /></Field>
              <button type="button" onClick={() => setContacts(contacts.filter((_, i) => i !== index))}>Remove</button>
            </div>)}
            <div><button type="button" disabled={contacts.length >= 8} onClick={() => setContacts([...contacts, { name: '', phone: '' }])}>Add contact</button></div>
          </div>
          <label className="check"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} /> Enable the public emergency card</label>
          <div><button className="primary" disabled={busy}>Save safety settings</button></div>
        </form> : <p>Contact the family owner to update safety settings.</p>}
      </Panel>
      <Panel title="Emergency card preview"><EmergencyCard data={preview} />
        {patient.emergencyEnabled && <QR path={'/emergency/' + patient.emergencyToken} name="Emergency card" wallet={patient} printable />}
      </Panel>
    </div>
    {owner && <Panel title="Patient profile"><PatientForm patient={patient} mutate={mutate} /></Panel>}
    {confirm && <Dialog title="Confirm safety changes" onClose={() => setConfirm(false)}>
      <p>{enabled ? 'Anyone with the emergency link can see the published medical card and family contacts.' : 'The current emergency link and its QR code will stop working.'}</p>
      <div className="actions"><button className="primary" disabled={busy} onClick={save}>Confirm changes</button><button onClick={() => setConfirm(false)}>Cancel</button></div>
    </Dialog>}
  </div>;
}

