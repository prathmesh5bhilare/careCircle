import React,{useState,useEffect} from 'react';
import {Link} from 'react-router-dom';
import {ScanLine} from 'lucide-react';
import {toast} from 'sonner';
import {Panel} from './Shared.jsx';
import {Refill} from './MedicationViews.jsx';
export function FamilyRefills({ data, onInvite, owner }) {
  return (
    <div className="grid-two">
      <Panel title="Pharmacy reorder">
        <Refill medications={data.medications} />
      </Panel>
      <Panel title={data.family.familyName}>
        <p>
          You are signed in as {data.user.name}. Family members receive the same
          live dose updates.
        </p>
        {owner && (
          <button className="primary" onClick={onInvite}>
            Create caregiver invite
          </button>
        )}
      </Panel>
    </div>
  );
}

export function Scanner({ api }) {
  const [file, setFile] = useState(null),
    [url, setUrl] = useState(''),
    [size, setSize] = useState(null),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!file) return;
    const address = URL.createObjectURL(file);
    setUrl(address);
    return () => URL.revokeObjectURL(address);
  }, [file]);
  function choose(item) {
    if (busy || !item) return;
    if (
      !['image/jpeg', 'image/png'].includes(item.type) ||
      item.size > 10 * 1024 * 1024
    ) {
      toast.error('Choose a JPEG or PNG under 10 MB.');
      return;
    }
    setFile(item);
    setResult(null);
    setSize(null);
  }
  async function scan() {
    setBusy(true);
    try {
      const body = new FormData();
      body.append('prescription', file);
      const extracted = await api('/prescriptions/ocr', {
        method: 'POST',
        body,
      });
      const rows = await Promise.all(
        extracted.medicines.map(async (med) => ({
          ...med,
          ...(await api('/medications/check-conflicts', {
            method: 'POST',
            body: med,
          })),
        })),
      );
      setResult({ ...extracted, rows });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid-two">
      <Panel title="Prescription image">
        <label
          className="dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            choose(e.dataTransfer.files[0]);
          }}
        >
          <ScanLine />
          Drop a prescription or choose a file
          <input
            type="file"
            accept="image/png,image/jpeg"
            disabled={busy}
            onChange={(e) => choose(e.target.files[0])}
          />
        </label>
        {url && (
          <div className="scan-image">
            <img
              src={url}
              alt="Selected prescription"
              onLoad={(e) =>
                setSize([e.target.naturalWidth, e.target.naturalHeight])
              }
            />
            {size && result && (
              <svg viewBox={'0 0 ' + size.join(' ')}>
                {result.boxes.map((b, i) => (
                  <rect
                    key={i}
                    x={b.x0}
                    y={b.y0}
                    width={b.x1 - b.x0}
                    height={b.y1 - b.y0}
                  />
                ))}
              </svg>
            )}
          </div>
        )}
        <button disabled={!file || busy} onClick={scan}>
          {busy ? 'Reading prescription…' : 'Extract and check salts'}
        </button>
      </Panel>
      <Panel title="Allergy and duplicate-salt checks">
        {!result ? (
          <p>Scan an image to review extracted ingredients.</p>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Medicine / salts</th>
                  <th>Allergy match</th>
                  <th>Active duplicate</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      {r.brandName}
                      <small>
                        {r.resolvedSalts.join(', ') || 'Unknown ingredients'}
                      </small>
                    </td>
                    <td>{r.allergyMatches.join(', ') || 'No exact match'}</td>
                    <td>
                      {r.duplicateSalts
                        .map((d) => d.existingBrand)
                        .join(', ') || 'No exact match'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <details>
              <summary>Extracted text</summary>
              <pre>{result.rawText || 'No readable text'}</pre>
            </details>
            <p>Verify the ingredients and schedule against the prescription.</p>
            <Link className="button" to="/app/medications">Open medication studio</Link>
          </>
        )}
      </Panel>
    </div>
  );
}
