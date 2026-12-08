import React, { useEffect, useId, useRef, useState } from 'react';
import { ClipboardList, ShieldPlus, X } from 'lucide-react';
import QRCode from 'qrcode';

export function Brand({ className = '' }) {
  return (
    <div className={'brand ' + className}>
      <span className="brand-icon">
        <svg
          width="21"
          height="23"
          viewBox="0 0 24 26"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          aria-hidden="true"
        >
          <path d="M12 2 21 5v7c0 5-4 9-9 12-5-3-9-7-9-12V5z" />
          <path
            d="M12 17c-1.4-1.2-5-3.7-5-6a2.7 2.7 0 0 1 5-1.4 2.7 2.7 0 0 1 5 1.4c0 2.3-3.6 4.8-5 6Z"
            fill="currentColor"
            fillOpacity="0.22"
          />
        </svg>
      </span>
      <span className="tracking-tight font-extrabold">CareCircle</span>
    </div>
  );
}

export function Empty({ title, children }) {
  return <div className="empty"><ClipboardList size={30} aria-hidden="true" /><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

export function Panel({ title, action, children, className = '' }) {
  return <section className={'panel ' + className}>
    {title && <header className="panel-heading"><h2>{title}</h2>{action}</header>}
    {children}
  </section>;
}

export function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Status({ status }) {
  return <span className={'status ' + status.toLowerCase()}><i />{({ TAKEN: 'Taken', PENDING: 'Pending', CALLING: 'Calling', MISSED: 'Missed', SKIPPED: 'Skipped' })[status] || status}</span>;
}

export function Skeleton() {
  return <div className="skeleton-grid" role="status" aria-label="Loading workspace"><span /><span /><span /></div>;
}

export function Dialog({ title, onClose, children }) {
  const dialog = useRef(null);
  const heading = useId();
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); onClose(); }} aria-labelledby={heading}>
    <header className="panel-heading"><h2 id={heading}>{title}</h2><button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}><X size={20} /></button></header>
    {children}
  </dialog>;
}

export function QR({ path, name, printable = false, wallet }) {
  const url = new URL(path, window.location.origin).href;
  const [image, setImage] = useState('');
  useEffect(() => {
    let current = true;
    QRCode.toDataURL(url, { width: 300, margin: 2 }).then(data => { if (current) setImage(data); });
    return () => { current = false; };
  }, [url]);
  if (!image) return <p role="status">Generating QR code…</p>;
  return <div className="qr">
    <div className="print-sheet"><strong>{name}</strong>{wallet&&<div className="wallet-details"><b>{wallet.name} · {wallet.bloodGroup}</b><div>Allergies · {wallet.allergies.join(', ')||'None recorded'}</div>{wallet.contacts.map((c,i)=><div key={i}>{c.name} · {c.phone}</div>)}</div>}<img src={image} alt={'QR code for ' + name} width={168} height={168} /></div>
    <div className="actions"><a className="button" href={image} download="carecircle-qr.png">Download QR</a><a className="button" href={url} target="_blank" rel="noreferrer">Open link</a>
      {printable && <button onClick={() => window.print()}>{wallet?'Print wallet card':'Print sticker'}</button>}
    </div>
  </div>;
}

export const split = value => [...new Set(value.split(',').map(part => part.trim()).filter(Boolean))];
export const formatDate = (date, timezone) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(date));
export const dayInZone = (date, timezone) => new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date));
export const localInput = date => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

