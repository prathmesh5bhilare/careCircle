import React from 'react';
import { Link } from 'react-router-dom';
import { Panel } from './Shared.jsx';
import { Overview } from './MedicationViews.jsx';
import { exportIntakeCsv } from './exports.js';
export function ProfileHome(props) {
  const { data } = props,
    p = data.patient;
  const bmi = [...p.vitals]
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .find((v) => v.bmi)?.bmi;
  return (
    <div className="stack">
      <div className="grid-two">
        <Panel title="Health record">
          <p>Allergies · {p.allergies.join(', ') || 'None recorded'}</p>
          <p>BMI · {bmi || 'No reading yet'}</p>
          <div className="actions">
            <Link className="button" to="/app/vitals-labs">
              Log vitals or upload a report
            </Link>
          </div>
        </Panel>
        <Panel title="Daily medications">
          {data.medications.map((m) => (
            <p key={m._id}>
              {m.brandName} · {m.scheduleTimes.join(', ')}
            </p>
          ))}
          {!data.medications.length && <p>No active medication.</p>}
          <div className="actions">
            <Link className="button" to="/app/medications">
              Manage medication and calls
            </Link>
          </div>
        </Panel>
      </div>
      <Panel title="Diagnostic reports">
        {data.reports.slice(0, 3).map((r) => (
          <p key={r._id}>{r.name}</p>
        ))}
        {!data.reports.length && <p>No diagnostic reports recorded.</p>}
        <div className="actions">
          <Link className="button primary" to="/app/vitals-labs">
            Open lab vault
          </Link>
          <button onClick={() => exportIntakeCsv(data, data.doses)}>
            Download intake CSV
          </button>
          <button
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob(
                  [
                    JSON.stringify(
                      {
                        profile: {
                          name: p.name,
                          allergies: p.allergies,
                          conditions: p.conditions,
                          vitals: p.vitals,
                        },
                        medications: data.medications.map(
                          ({ qrCodeId, ...m }) => m,
                        ),
                        doses: data.doses,
                        reports: data.reports,
                      },
                      null,
                      2,
                    ),
                  ],
                  { type: 'application/json' },
                ),
              );
              Object.assign(document.createElement('a'), {
                href: url,
                download: 'health-record.json',
              }).click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Download health JSON
          </button>
        </div>
      </Panel>
      <Overview {...props} />
    </div>
  );
}
