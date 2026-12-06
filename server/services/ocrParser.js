import Tesseract from 'tesseract.js';

const COMMON_BRAND_SALT_MAP = {
  'combiflam': ['ibuprofen','paracetamol'],
  'telma': ['telmisartan'],
  'amlong': ['amlodipine'],
  'glycomet': ['metformin'],
  'ecosprin': ['aspirin'],
  'pan': ['pantoprazole'],
  'dolo': ['paracetamol'],
  'crocin': ['paracetamol'],
  'calpol': ['paracetamol'],
  'atorva': ['atorvastatin'],
  'thyronorm': ['levothyroxine'],
  'augmentin': ['amoxicillin', 'clavulanic acid']
};

export function inferSaltsFromBrand(brandName) {
  const lower = brandName.toLowerCase();
  for (const [brand, salts] of Object.entries(COMMON_BRAND_SALT_MAP)) {
    if (lower.includes(brand)) return salts;
  }
  return [];
}

export function parsePrescriptionText(rawText) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const extracted = [];
  const freqRegex = /(1-0-1|1-1-1|1-0-0|0-0-1|0-1-0|BD|OD|TDS)/i;

  for (const line of lines) {
    const freqMatch = line.match(freqRegex);
    let scheduleTimes = ['09:00'];
    let dosageInstruction = '1 tablet after breakfast';

    if (freqMatch) {
      const code = freqMatch[1].toUpperCase();
      if (code === '1-0-1' || code === 'BD') {
        scheduleTimes = ['09:00', '21:00'];
        dosageInstruction = '1 tablet morning & night';
      } else if (code === '1-1-1' || code === 'TDS') {
        scheduleTimes = ['09:00', '14:00', '21:00'];
        dosageInstruction = '1 tablet morning, afternoon & night';
      } else if (code === '0-0-1') {
        scheduleTimes = ['21:00'];
        dosageInstruction = '1 tablet after dinner';
      }
    }

    const cleanName = line.replace(freqRegex, '').replace(/[^a-zA-Z0-9\s-]/g, '').trim();
    if (cleanName.length >= 3) {
      const salts = inferSaltsFromBrand(cleanName);
      if (salts.length > 0 || freqMatch) {
        extracted.push({
          brandName: cleanName,
          genericSalts: salts,
          scheduleTimes,
          dosageInstruction
        });
      }
    }
  }
  return extracted;
}

export async function extractPrescriptionFromImage(filePath) {
  const { data: { text, lines = [] } } = await Tesseract.recognize(filePath, 'eng');
  const medicines = parsePrescriptionText(text);
  return { rawText: text, medicines, boxes: lines.filter(line=>line.bbox).map(({text,bbox})=>({text,...bbox})) };
}
