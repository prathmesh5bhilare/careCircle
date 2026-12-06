import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Phone, ShieldAlert } from 'lucide-react';
import { request } from '../api.js';
import { Brand, Panel, Skeleton, formatDate } from './Shared.jsx';

export function EmergencyCard({ data }) {
  return <div className="emergency-card">
    <header><span className="emergency-label"><ShieldAlert size={20} /> Emergency medical card</span><h1>{data.name}</h1><strong>Blood group · {data.bloodGroup || 'Unknown'}</strong></header>
    <section className="allergy-box"><h2>Drug allergies</h2><p>{data.allergies?.length ? data.allergies.join(', ') : 'None recorded'}</p></section>
    <section><h2>Chronic conditions</h2><p>{data.conditions?.join(', ') || 'None recorded'}</p></section>
    <section><h2>Active generic salts</h2><p>{data.salts?.join(', ') || 'None recorded'}</p></section>
    <section><h2>Family contacts</h2>{data.contacts?.length ? <div className="actions">{data.contacts.map((contact, index) => <a className="button" key={index} href={'tel:' + contact.phone}><Phone size={16} />{contact.name} · {contact.phone}</a>)}</div> : <p>None recorded</p>}</section>
  </div>;
}

export function PublicView({ kind }) {
  const { emergencyToken, qrCodeId } = useParams();
  const path = kind === 'emergency' ? '/emergency/' + encodeURIComponent(emergencyToken) : '/scan/' + encodeURIComponent(qrCodeId);
  const [state, setState] = useState({ busy: true });
  const [sending, setSending] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setState({ busy: true });
    request(path, { signal: controller.signal }).then(data => setState({ data })).catch(error => {
      if (!controller.signal.aborted) setState({ error: error.message });
    });
    return () => controller.abort();
  }, [path]);

  async function confirm() {
    setSending(true);
    try {
      const result = await request(path, { method: 'POST', body: { doseId: state.data.doseId } });
      setState({ message: result.message });
    } catch (error) {
      setState({ error: error.message });
    } finally {
      setSending(false);
    }
  }

  return <main className="public-shell"><Brand />
    {state.busy ? <Skeleton /> : <Panel>
      {state.error && <p role="alert" className="danger-text">{state.error}</p>}
      {state.message && <h1 role="status">{state.message}</h1>}
      {state.data && (kind === 'emergency' ? <EmergencyCard data={state.data} /> : <>
        <h1>{state.data.brandName}</h1>
        {state.data.doseId ? <>
          <p>Scheduled for {formatDate(state.data.scheduledFor)}. Confirm after the medicine has been taken.</p>
          <button className="primary" disabled={sending} onClick={confirm}>{sending ? 'Confirming…' : 'Confirm dose taken'}</button>
        </> : <p>No dose is due for confirmation right now.</p>}
      </>)}
    </Panel>}
  </main>;
}

