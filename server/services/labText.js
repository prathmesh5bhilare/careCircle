import { readStoredFile } from './storage.js';
import { Report } from '../models/Clinical.js';

export async function labExcerpt(report) {
  if (!report) return '';
  if (report.excerpt !== undefined) return report.excerpt;
  const bytes = await readStoredFile(report);
  let text = '';
  if (report.type === 'application/pdf') {
    const { getDocumentProxy } = await import('unpdf');
    const document = await getDocumentProxy(new Uint8Array(bytes));
    try {
      for (let number = 1; number <= Math.min(3, document.numPages); number++) {
        const page = await document.getPage(number);
        const content = await page.getTextContent();
        text +=
          content.items
            .map((item) => (item.str || '') + (item.hasEOL ? '\n' : ' '))
            .join('') + '\n';
        page.cleanup();
      }
    } finally {
      await document.cleanup();
    }
  } else if (report.type?.startsWith('image/')) {
    const { default: Tesseract } = await import('tesseract.js');
    text = (await Tesseract.recognize(bytes, 'eng')).data.text;
  }
  const excerpt = text.trim().slice(0, 2500);
  await Report.updateOne(
    { _id: report._id, patientId: report.patientId },
    { $set: { excerpt } },
  );
  return excerpt;
}
