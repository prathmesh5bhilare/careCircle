import { formatDate } from './Shared.jsx';

function saveCsv(rows, filename) {
  const encode = value => {
    const text = String(value ?? '');
    const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(row => row.map(encode).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const doseRows = (doses, zone) => doses.map(dose => [
  formatDate(dose.scheduledFor, zone), dose.medicationId?.brandName || '', dose.status, dose.confirmedVia || '',
  dose.confirmedAt ? formatDate(dose.confirmedAt, zone) : ''
]);

export function exportIntakeCsv(data, doses) {
  saveCsv([['Scheduled time (' + data.patient.timezone + ')', 'Medication', 'Status', 'Source', 'Confirmed time'], ...doseRows(doses, data.patient.timezone)], 'carecircle-intake.csv');
}

async function report(title, patient) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF();
  let y = 18;
  function line(text, size = 10, maxLines = 4, paginate = true) {
    pdf.setFontSize(size);
    const wrapped = pdf.splitTextToSize(String(text), 180);
    const rows = wrapped.slice(0, maxLines);
    if (wrapped.length > maxLines) rows[rows.length - 1] = rows.at(-1).slice(0, -3) + '...';
    for (const row of rows) {
      if (y > 279 && paginate) { pdf.addPage(); y = 18; }
      if (y <= 282) pdf.text(row, 15, y);
      y += size * 0.44 + 1;
    }
  }
  function section(title) { y += 3; line(title, 12, 1); }
  line(title, 19);
  line(patient.name + ' | Age ' + patient.age + ' | Blood group ' + patient.bloodGroup, 11, 2);
  line('Generated ' + formatDate(new Date(), patient.timezone) + ' (' + patient.timezone + ')', 9);
  return { pdf, line, section };
}

export async function exportIntakePdf(data, doses, stats) {
  const { pdf, line, section } = await report('Medication adherence summary', data.patient);
  line(stats.taken + ' / ' + stats.eligible + ' due doses taken in the selected view.');
  section('Dose history');
  for (const row of doseRows(doses, data.patient.timezone)) line(row.filter(Boolean).join(' | '), 9, 2);
  pdf.save('carecircle-doctor-summary.pdf');
}

export async function exportVisit(data, visit, api) {
  const { patient, reports, medications } = data;
  const { pdf, line, section } = await report('Doctor visit brief', patient);
  const compact = value => line(value, 9, 1, false);
  compact(visit.clinician + ' | ' + visit.location + ' | ' + formatDate(visit.date, patient.timezone));
  compact('Allergies: ' + (patient.allergies.join(', ') || 'None recorded'));
  compact('Conditions: ' + (patient.conditions.join(', ') || 'None recorded'));
  if (visit.notes) compact('Visit notes: ' + visit.notes);
  section('Active medicines');
  medications.slice(0, 8).forEach(medication => compact(medication.genericSalts.join(' + ') + ' | ' + medication.brandName + ' | ' + medication.dosageInstruction));
  if (!medications.length) compact('None recorded');
  if (medications.length > 8) compact((medications.length - 8) + ' additional medicines in the workspace');
  section('Recent readings');
  const readings = [...patient.vitals].filter(item => item.bp || item.systolic || item.sugar || item.glucose)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)).slice(0, 5);
  readings.forEach(item => compact(formatDate(item.recordedAt, patient.timezone) + ' | BP ' + (item.systolic ? item.systolic + '/' + item.diastolic : item.bp || '-') + ' | Glucose ' + (item.glucose ? item.glucose + ' mg/dL' : item.sugar || '-')));
  if (!readings.length) compact('None recorded');
  section('Recent lab reports');
  const labs = reports.filter(item => item.category === 'LAB').slice(0, 4);
  labs.forEach(item => compact(formatDate(item.createdAt, patient.timezone) + ' | ' + item.name + (item.notes ? ' | ' + item.notes : '')));
  if (!labs.length) compact('None recorded');
  section('Visit checklist');
  visit.checklist.forEach(item => compact((item.done ? '[x] ' : '[ ] ') + item.label));
  const { PDFDocument } = await import('pdf-lib');
  const document = await PDFDocument.load(pdf.output('arraybuffer'));
  for (const lab of labs) {
    const blob = await api('/reports/' + lab._id + '/file', { blob: true });
    await document.attach(await blob.arrayBuffer(), lab.name, {
      mimeType: lab.type, creationDate: new Date(lab.createdAt)
    });
  }
  const url = URL.createObjectURL(new Blob([await document.save()], { type: 'application/pdf' }));
  Object.assign(window.document.createElement('a'), { href: url, download: 'carecircle-visit-brief.pdf' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

