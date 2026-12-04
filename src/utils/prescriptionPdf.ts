import { Prescription } from '../types/meditrack';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const GREEN = [0, 0.365, 0.259] as const;
const DARK = [0.098, 0.11, 0.11] as const;
const MUTED = [0.243, 0.286, 0.263] as const;
const BORDER = [0.741, 0.788, 0.757] as const;
const PALE_GREEN = [0.949, 0.965, 0.953] as const;

export interface PrescriptionPdfData {
  id: string;
  title: string;
  patientName: string;
  patientMuhid: string;
  doctorName: string;
  hospital: string;
  issuedDate: string;
  verificationStatus: string;
  diagnosis: string;
  followUpDate?: string;
  clinicalNotes: string;
  medicines: Prescription['medicines'];
  version?: number;
}

function ascii(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[–—]/g, '-')
    .replace(/[·•]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/µ/g, 'u')
    .replace(/[^\x20-\x7E]/g, '');
}

function escapePdfText(value: string): string {
  return ascii(value).replace(/([\\()])/g, '\\$1');
}

function wrapText(value: string, width: number, fontSize: number): string[] {
  const maxCharacters = Math.max(1, Math.floor(width / (fontSize * 0.52)));
  const words = ascii(value).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';

  words.forEach((word) => {
    if (word.length > maxCharacters) {
      if (line) {
        lines.push(line);
        line = '';
      }
      for (let index = 0; index < word.length; index += maxCharacters) {
        lines.push(word.slice(index, index + maxCharacters));
      }
      return;
    }

    const nextLine = line ? `${line} ${word}` : word;
    if (nextLine.length > maxCharacters && line) {
      lines.push(line);
      line = word;
    } else {
      line = nextLine;
    }
  });

  if (line) lines.push(line);
  return lines.length ? lines : ['-'];
}

export function createPrescriptionPdf(data: PrescriptionPdfData): string {
  const pages: string[][] = [[]];
  let pageIndex = 0;
  let y = 0;

  const drawRect = (
    x: number,
    top: number,
    width: number,
    height: number,
    color: readonly [number, number, number],
    stroke?: readonly [number, number, number]
  ) => {
    const commands = pages[pageIndex];
    commands.push(`${color.join(' ')} rg`);
    if (stroke) commands.push(`${stroke.join(' ')} RG 0.7 w`);
    commands.push(
      `${x.toFixed(2)} ${(PAGE_HEIGHT - top - height).toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re ${stroke ? 'B' : 'f'}`
    );
  };

  const drawLine = (x1: number, top: number, x2: number, color = BORDER) => {
    pages[pageIndex].push(
      `${color.join(' ')} RG 0.7 w ${x1.toFixed(2)} ${(PAGE_HEIGHT - top).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_HEIGHT - top).toFixed(2)} l S`
    );
  };

  const drawText = (
    text: string,
    x: number,
    top: number,
    size: number,
    font: 'F1' | 'F2' = 'F1',
    color: readonly [number, number, number] = DARK
  ) => {
    pages[pageIndex].push(
      `BT /${font} ${size} Tf ${color.join(' ')} rg 1 0 0 1 ${x.toFixed(2)} ${(PAGE_HEIGHT - top - size).toFixed(2)} Tm (${escapePdfText(text)}) Tj ET`
    );
  };

  const drawWrapped = (
    text: string,
    x: number,
    top: number,
    width: number,
    size: number,
    font: 'F1' | 'F2' = 'F1',
    color: readonly [number, number, number] = DARK,
    lineHeight = size + 4
  ) => {
    const lines = wrapText(text, width, size);
    lines.forEach((line, index) => drawText(line, x, top + index * lineHeight, size, font, color));
    return lines.length * lineHeight;
  };

  const drawPageHeader = (firstPage: boolean) => {
    if (firstPage) {
      drawRect(0, 0, PAGE_WIDTH, 105, GREEN);
      drawText('MEDITRACK  |  DIGITAL PRESCRIPTION', MARGIN, 20, 9, 'F2', [1, 1, 1]);
      drawText('Clinical Diagnosis & Digital Prescription', MARGIN, 40, 19, 'F2', [1, 1, 1]);
      drawText(`${data.title}  |  ${data.hospital}`, MARGIN, 72, 10, 'F1', [0.9, 0.96, 0.93]);
      y = 124;
      return;
    }

    drawText('MEDITRACK  |  DIGITAL PRESCRIPTION', MARGIN, 28, 9, 'F2', GREEN);
    drawLine(MARGIN, 46, PAGE_WIDTH - MARGIN);
    y = 62;
  };

  const nextPage = () => {
    pageIndex += 1;
    pages.push([]);
    drawPageHeader(false);
  };

  const ensureSpace = (height: number) => {
    if (y + height > PAGE_HEIGHT - 56) nextPage();
  };

  const drawFlowText = (
    text: string,
    width: number,
    size: number,
    lineHeight: number,
    continuationHeading: string
  ) => {
    wrapText(text, width, size).forEach((line) => {
      if (y + lineHeight > PAGE_HEIGHT - 56) {
        nextPage();
        drawText(continuationHeading, MARGIN, y, 8, 'F2', GREEN);
        y += 14;
      }
      drawText(line, MARGIN, y, size, 'F1');
      y += lineHeight;
    });
  };

  drawPageHeader(true);

  drawRect(MARGIN, y, CONTENT_WIDTH, 70, PALE_GREEN, BORDER);
  drawText('PATIENT', MARGIN + 14, y + 12, 8, 'F2', MUTED);
  drawWrapped(data.patientName, MARGIN + 14, y + 28, CONTENT_WIDTH - 28, 13, 'F2');
  drawText(`MUHID  ${data.patientMuhid}`, MARGIN + 14, y + 49, 9, 'F1', MUTED);
  y += 84;

  const columnGap = 20;
  const columnWidth = (CONTENT_WIDTH - columnGap) / 2;
  drawText('PRESCRIPTION ID', MARGIN, y, 8, 'F2', MUTED);
  drawText('ISSUED', MARGIN + columnWidth + columnGap, y, 8, 'F2', MUTED);
  drawText(data.id, MARGIN, y + 14, 10, 'F2');
  drawText(data.issuedDate, MARGIN + columnWidth + columnGap, y + 14, 10);
  y += 42;
  drawText('FOLLOW-UP DATE', MARGIN, y, 8, 'F2', MUTED);
  drawText('PRESCRIPTION STATUS', MARGIN + columnWidth + columnGap, y, 8, 'F2', MUTED);
  drawText(data.followUpDate || 'Not specified', MARGIN, y + 14, 10);
  drawText(data.verificationStatus, MARGIN + columnWidth + columnGap, y + 14, 10);
  y += 44;

  drawLine(MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 16;
  drawText('PRIMARY DIAGNOSIS', MARGIN, y, 9, 'F2', GREEN);
  y += 16;
  drawFlowText(data.diagnosis, CONTENT_WIDTH, 11, 15, 'PRIMARY DIAGNOSIS (CONTINUED)');
  y += 15;

  const drawMedicationHeader = () => {
    drawText('MEDICINE', MARGIN + 9, y + 8, 8, 'F2');
    drawText('DOSAGE', MARGIN + 188, y + 8, 8, 'F2');
    drawText('FREQUENCY', MARGIN + 276, y + 8, 8, 'F2');
    drawText('DURATION', MARGIN + 408, y + 8, 8, 'F2');
    y += 28;
  };

  const drawMedicationTableHeading = (continued = false) => {
    drawText(continued ? 'MEDICATIONS (CONTINUED)' : 'MEDICATIONS', MARGIN, y, 9, 'F2', GREEN);
    y += 16;
    drawRect(MARGIN, y, CONTENT_WIDTH, 26, PALE_GREEN, BORDER);
    drawMedicationHeader();
  };

  drawMedicationTableHeading();

  const medicines = data.medicines.length
    ? data.medicines
    : [{ name: 'See clinical summary', dosage: '-', frequency: '-', duration: '-', instructions: '' }];

  medicines.forEach((medicine) => {
    const nameLines = wrapText(medicine.name, 162, 9);
    const dosageLines = wrapText(medicine.dosage, 78, 9);
    const frequencyLines = wrapText(medicine.frequency, 120, 9);
    const durationLines = wrapText(medicine.duration, 90, 9);
    const instructionLines = medicine.instructions ? wrapText(medicine.instructions, 162, 7.5) : [];
    const rowHeight =
      Math.max(
        nameLines.length + instructionLines.length,
        dosageLines.length,
        frequencyLines.length,
        durationLines.length
      ) *
        11 +
      18;

    if (y + rowHeight + 8 > PAGE_HEIGHT - 56) {
      nextPage();
      drawMedicationTableHeading(true);
    }
    const rowTop = y;
    let textY = rowTop + 9;
    nameLines.forEach((line) => {
      drawText(line, MARGIN + 9, textY, 9, 'F2');
      textY += 11;
    });
    instructionLines.forEach((line) => {
      drawText(line, MARGIN + 9, textY, 7.5, 'F1', MUTED);
      textY += 10;
    });
    [dosageLines, frequencyLines, durationLines].forEach((lines, index) => {
      const x = [MARGIN + 188, MARGIN + 276, MARGIN + 408][index];
      lines.forEach((line, lineIndex) => drawText(line, x, rowTop + 9 + lineIndex * 11, 9));
    });
    y += rowHeight;
    drawLine(MARGIN, y, PAGE_WIDTH - MARGIN);
    y += 4;
  });

  y += 14;
  ensureSpace(78);
  drawText('CLINICAL NOTES & PATIENT INSTRUCTIONS', MARGIN, y, 9, 'F2', GREEN);
  y += 17;
  drawFlowText(
    data.clinicalNotes || 'No additional instructions provided.',
    CONTENT_WIDTH,
    10,
    14,
    'CLINICAL NOTES (CONTINUED)'
  );
  y += 18;

  ensureSpace(76);
  drawLine(MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 17;
  drawText('PRESCRIBING CLINICIAN', MARGIN, y, 8, 'F2', MUTED);
  drawText(data.doctorName, MARGIN, y + 14, 10, 'F2');
  drawText(data.hospital, MARGIN, y + 29, 9, 'F1', MUTED);
  drawText(`Provider verified  |  Version ${data.version ?? 1}`, MARGIN, y + 45, 8, 'F1', MUTED);

  const objects: string[] = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
  const pageRefs: number[] = [];

  pages.forEach((commands) => {
    const streamObjectId = objects.length;
    const stream = commands.join('\n');
    objects[streamObjectId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    const pageObjectId = streamObjectId + 1;
    objects[pageObjectId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObjectId} 0 R >>`;
    pageRefs.push(pageObjectId);
  });

  objects[2] = `<< /Type /Pages /Kids [${pageRefs.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageRefs.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    if (!objects[id]) continue;
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) {
    pdf += offsets[id] === undefined
      ? '0000000000 00000 f \n'
      : `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return pdf;
}
