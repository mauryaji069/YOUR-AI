// Multi-page A4 PDF Exporter supporting both Latin scripts (vector jsPDF)
// and Hindi / Devanagari scripts (high-DPI canvas pages embedded cleanly in jsPDF
// so Devanagari glyphs never turn into garbled boxes).

import { jsPDF } from 'jspdf';
import { hasDevanagariScript, splitIntoDocumentPages } from './studyGeneration';

export interface PdfExportOptions {
  title: string;
  subtitle?: string;
  bodyText: string;
  style?: 'document' | 'notebook';
  fileName?: string;
}

function sanitizeFileName(raw: string): string {
  const clean = (raw || 'study_material')
    .replace(/[^a-z0-9_-]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 52);
  return clean || 'study_material';
}

function stripInlineMarkup(text: string): string {
  return String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Renders Devanagari/Unicode text onto high-DPI A4 canvas pages using browser
 * fonts (Noto Sans Devanagari / Kalam / system sans) so Hindi exports accurately.
 */
function exportUnicodeCanvasPdf(opts: PdfExportOptions): void {
  const scale = 2;
  const pageW = 794; // A4 @ 96dpi
  const pageH = 1123;
  const marginX = opts.style === 'notebook' ? 68 : 54;
  const marginTop = 82;
  const marginBottom = 64;
  const usableW = pageW - marginX - 48;
  const lineH = opts.style === 'notebook' ? 30 : 25;
  const isNotebook = opts.style === 'notebook';
  const fontFamily = isNotebook
    ? '"Kalam", "Noto Sans Devanagari", system-ui, sans-serif'
    : '"Noto Sans Devanagari", "Instrument Sans", system-ui, sans-serif';

  const pagesLines = splitIntoDocumentPages(opts.bodyText, { linesPerPage: 24 });

  // First pass: lay out lines onto actual physical A4 sheets respecting explicit page breaks
  type DrawItem = {
    text: string;
    kind: 'h1' | 'h2' | 'h3' | 'label' | 'bullet' | 'body' | 'blank';
    labelHead?: string;
    y: number;
  };
  const sheets: DrawItem[][] = [];

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = pageW;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('Canvas context unavailable for PDF export.');

  for (const logicalPage of pagesLines) {
    let sheet: DrawItem[] = [];
    let y = marginTop;

    const flushSheet = () => {
      if (sheet.length > 0) sheets.push(sheet);
      sheet = [];
      y = marginTop;
    };

    for (const rawLine of logicalPage) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        y += Math.round(lineH * 0.5);
        if (y > pageH - marginBottom) flushSheet();
        continue;
      }

      let kind: DrawItem['kind'] = 'body';
      let content = stripInlineMarkup(trimmed);
      let labelHead: string | undefined;

      if (trimmed.startsWith('# ')) {
        kind = 'h1';
        content = stripInlineMarkup(trimmed.slice(2));
        mctx.font = `700 22px ${fontFamily}`;
      } else if (trimmed.startsWith('## ')) {
        kind = 'h2';
        content = stripInlineMarkup(trimmed.slice(3));
        mctx.font = `700 18px ${fontFamily}`;
      } else if (trimmed.startsWith('### ')) {
        kind = 'h3';
        content = stripInlineMarkup(trimmed.slice(4));
        mctx.font = `700 16px ${fontFamily}`;
      } else if (/^[-*•]\s+/.test(trimmed)) {
        kind = 'bullet';
        content = stripInlineMarkup(trimmed.replace(/^[-*•]\s+/, ''));
        mctx.font = `400 14.5px ${fontFamily}`;
      } else if (/^(Definition|Formula|Example|Note|Key Point|Important|Ans|Answer|Q\d+):/i.test(trimmed)) {
        kind = 'label';
        const colonIdx = trimmed.indexOf(':');
        labelHead = stripInlineMarkup(trimmed.slice(0, colonIdx + 1));
        content = stripInlineMarkup(trimmed.slice(colonIdx + 1).trim());
        mctx.font = `400 14.5px ${fontFamily}`;
      } else {
        mctx.font = `400 14.5px ${fontFamily}`;
      }

      const wrapMax = kind === 'bullet' ? usableW - 22 : kind === 'label' ? usableW - 10 : usableW;
      const wrapped = wrapCanvasText(mctx, kind === 'label' ? `${labelHead} ${content}` : content, wrapMax);
      const step = kind === 'h1' ? 32 : kind === 'h2' ? 28 : kind === 'h3' ? 25 : lineH;
      if (kind === 'h1' || kind === 'h2') y += 6;

      for (let i = 0; i < wrapped.length; i++) {
        if (y + step > pageH - marginBottom) {
          flushSheet();
        }
        sheet.push({
          text: wrapped[i],
          kind,
          labelHead: i === 0 ? labelHead : undefined,
          y,
        });
        y += step;
      }
      if (kind === 'h1' || kind === 'h2') y += 4;
    }

    flushSheet();
  }

  if (sheets.length === 0) {
    throw new Error('Nothing to export — generated content is empty.');
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const totalPages = sheets.length;

  sheets.forEach((items, pageIdx) => {
    const canvas = document.createElement('canvas');
    canvas.width = pageW * scale;
    canvas.height = pageH * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas rendering failed during PDF export.');
    ctx.scale(scale, scale);

    // Background
    ctx.fillStyle = isNotebook ? '#FFFDF5' : '#FFFFFF';
    ctx.fillRect(0, 0, pageW, pageH);

    // Notebook lines & red margin
    if (isNotebook) {
      ctx.strokeStyle = 'rgba(96, 142, 214, 0.25)';
      ctx.lineWidth = 1;
      for (let ly = marginTop + 8; ly < pageH - marginBottom; ly += lineH) {
        ctx.beginPath();
        ctx.moveTo(28, ly);
        ctx.lineTo(pageW - 28, ly);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(52, 0);
      ctx.lineTo(52, pageH);
      ctx.stroke();
    }

    // Running Header
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 13px ${fontFamily}`;
    ctx.fillText(opts.title.slice(0, 68), marginX, 36);
    if (opts.subtitle) {
      ctx.fillStyle = '#64748B';
      ctx.font = `400 10.5px ${fontFamily}`;
      ctx.fillText(opts.subtitle.slice(0, 92), marginX, 52);
    }
    ctx.strokeStyle = isNotebook ? 'rgba(225, 29, 72, 0.5)' : '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(28, 62);
    ctx.lineTo(pageW - 28, 62);
    ctx.stroke();

    // Content
    for (const item of items) {
      if (item.kind === 'h1') {
        ctx.fillStyle = '#8A1C32';
        ctx.font = `700 22px ${fontFamily}`;
        ctx.fillText(item.text, marginX, item.y);
      } else if (item.kind === 'h2') {
        ctx.fillStyle = '#003C9E';
        ctx.font = `700 18px ${fontFamily}`;
        ctx.fillText(item.text, marginX, item.y);
      } else if (item.kind === 'h3') {
        ctx.fillStyle = '#0E3F8A';
        ctx.font = `700 16px ${fontFamily}`;
        ctx.fillText(item.text, marginX, item.y);
      } else if (item.kind === 'bullet') {
        ctx.fillStyle = '#004AC6';
        ctx.font = `700 15px ${fontFamily}`;
        ctx.fillText('•', marginX + 4, item.y);
        ctx.fillStyle = '#1E293B';
        ctx.font = `400 14.5px ${fontFamily}`;
        ctx.fillText(item.text, marginX + 20, item.y);
      } else if (item.kind === 'label' && item.labelHead) {
        ctx.fillStyle = '#047857';
        ctx.font = `700 14.5px ${fontFamily}`;
        ctx.fillText(item.labelHead, marginX, item.y);
        const headW = ctx.measureText(`${item.labelHead} `).width;
        const remainder = item.text.slice(item.labelHead.length).trim();
        ctx.fillStyle = '#1E293B';
        ctx.font = `400 14.5px ${fontFamily}`;
        ctx.fillText(remainder, marginX + headW, item.y);
      } else {
        ctx.fillStyle = isNotebook ? '#1C2A5A' : '#1E293B';
        ctx.font = `400 14.5px ${fontFamily}`;
        ctx.fillText(item.text, marginX, item.y);
      }
    }

    // Footer with page number
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(28, pageH - 42);
    ctx.lineTo(pageW - 28, pageH - 42);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = `500 11px ${fontFamily}`;
    ctx.fillText('Your AI — Study Material Export', marginX, pageH - 22);
    const pText = `Page ${pageIdx + 1} of ${totalPages}`;
    const pW = ctx.measureText(pText).width;
    ctx.fillText(pText, pageW - 36 - pW, pageH - 22);

    const imgData = canvas.toDataURL('image/png');
    if (pageIdx > 0) doc.addPage();
    doc.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  });

  doc.save(`${sanitizeFileName(opts.fileName || opts.title)}.pdf`);
}

function exportLatinVectorPdf(opts: PdfExportOptions): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const isNotebook = opts.style === 'notebook';
  const margin = isNotebook ? 18 : 15;
  const usableWidth = pageWidth - margin * 2;
  const topY = 26;
  const bottomLimit = pageHeight - 18;

  const paintChrome = (pageNum: number, totalPages?: number) => {
    if (isNotebook) {
      doc.setFillColor(255, 253, 245);
      doc.rect(0, 0, pageWidth, pageHeight, 'F');
      doc.setDrawColor(210, 224, 244);
      doc.setLineWidth(0.15);
      for (let ly = topY; ly < bottomLimit; ly += 7) {
        doc.line(8, ly, pageWidth - 8, ly);
      }
      doc.setDrawColor(225, 110, 130);
      doc.setLineWidth(0.35);
      doc.line(13, 0, 13, pageHeight);
    }

    // Running header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text((opts.title || 'Study Material').slice(0, 74), margin, 11.5);
    if (opts.subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(opts.subtitle.slice(0, 100), margin, 16);
    }
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(margin, 19, pageWidth - margin, 19);

    // Footer
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Your AI — Study Material Export', margin, pageHeight - 7);
    const label = totalPages ? `Page ${pageNum} of ${totalPages}` : `Page ${pageNum}`;
    doc.text(label, pageWidth - margin, pageHeight - 7, { align: 'right' });
  };

  const logicalPages = splitIntoDocumentPages(opts.bodyText, { linesPerPage: 34 });
  if (logicalPages.length === 0) {
    throw new Error('Nothing to export — generated content is empty.');
  }

  let currentPage = 1;
  paintChrome(currentPage);

  logicalPages.forEach((lines, lpIdx) => {
    if (lpIdx > 0) {
      doc.addPage();
      currentPage += 1;
      paintChrome(currentPage);
    }

    let y = topY;
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        y += 3.2;
        continue;
      }

      let size = 10;
      let style: 'bold' | 'normal' = 'normal';
      let color: [number, number, number] = isNotebook ? [28, 42, 90] : [30, 41, 59];
      let text = stripInlineMarkup(trimmed);
      let indent = 0;

      if (trimmed.startsWith('# ')) {
        size = 14;
        style = 'bold';
        color = [138, 28, 50];
        text = stripInlineMarkup(trimmed.slice(2));
        y += 2;
      } else if (trimmed.startsWith('## ')) {
        size = 12;
        style = 'bold';
        color = [0, 60, 158];
        text = stripInlineMarkup(trimmed.slice(3));
        y += 1.8;
      } else if (trimmed.startsWith('### ')) {
        size = 10.8;
        style = 'bold';
        color = [14, 63, 138];
        text = stripInlineMarkup(trimmed.slice(4));
        y += 1;
      } else if (/^[-*•]\s+/.test(trimmed)) {
        indent = 4;
        text = `• ${stripInlineMarkup(trimmed.replace(/^[-*•]\s+/, ''))}`;
      }

      doc.setFont('helvetica', style);
      doc.setFontSize(size);
      doc.setTextColor(color[0], color[1], color[2]);
      const step = size >= 14 ? 6.8 : size >= 12 ? 6 : isNotebook ? 7 : 5.2;
      const wrapped = doc.splitTextToSize(text, usableWidth - indent) as string[];

      for (const wLine of wrapped) {
        if (y + step > bottomLimit) {
          doc.addPage();
          currentPage += 1;
          paintChrome(currentPage);
          y = topY;
          doc.setFont('helvetica', style);
          doc.setFontSize(size);
          doc.setTextColor(color[0], color[1], color[2]);
        }
        doc.text(wLine, margin + indent, y);
        y += step;
      }
      if (style === 'bold') y += 1.2;
    }
  });

  // Stamp exact total pages across footer on every sheet
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFillColor(isNotebook ? 255 : 255, isNotebook ? 253 : 255, isNotebook ? 245 : 255);
    doc.rect(pageWidth - margin - 34, pageHeight - 11, 35, 6, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  doc.save(`${sanitizeFileName(opts.fileName || opts.title)}.pdf`);
}

export function exportStudyMaterialToPdf(opts: PdfExportOptions): void {
  const cleanBody = String(opts.bodyText || '').trim();
  if (!cleanBody) {
    throw new Error('Cannot export PDF because the generated content is empty.');
  }
  const combined = `${opts.title} ${opts.subtitle || ''} ${cleanBody}`;
  if (hasDevanagariScript(combined)) {
    exportUnicodeCanvasPdf(opts);
  } else {
    exportLatinVectorPdf(opts);
  }
}
