import DOMPurify from 'dompurify';
import JSZip from 'jszip';
import type { HandwrittenNoteData } from '../types';

export type PaperTheme = 'classic' | 'cream';

export interface RenderHandwrittenOptions {
  paperTheme?: PaperTheme;
  customFontFamily?: string | null;
  pageNumber?: number;
  totalPages?: number;
}

interface TextLine {
  text: string;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): TextLine[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: TextLine[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push({ text: current });
      // Gracefully break very long single tokens so they never overflow margins
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          const tryChunk = chunk + ch;
          if (ctx.measureText(tryChunk).width <= maxWidth) {
            chunk = tryChunk;
          } else {
            if (chunk) lines.push({ text: chunk });
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push({ text: current });
  return lines.length ? lines : [{ text: '' }];
}

function drawHighlightedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color: string,
  keywords: string[] = []
) {
  ctx.font = font;
  if (keywords.length > 0) {
    const lower = text.toLowerCase();
    for (const kw of keywords) {
      const cleanKw = kw.trim().toLowerCase();
      if (cleanKw.length < 3) continue;
      const idx = lower.indexOf(cleanKw);
      if (idx !== -1) {
        const prefixWidth = ctx.measureText(text.slice(0, idx)).width;
        const kwWidth = ctx.measureText(text.slice(idx, idx + cleanKw.length)).width;
        ctx.save();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.70)';
        ctx.beginPath();
        ctx.roundRect(x + prefixWidth - 3, y - 22, kwWidth + 6, 28, 4);
        ctx.fill();
        ctx.restore();
        break;
      }
    }
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

async function rasterizeSvg(svgMarkup: string): Promise<HTMLImageElement | null> {
  try {
    const clean = DOMPurify.sanitize(svgMarkup, {
      USE_PROFILES: { svg: true },
      FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed'],
      FORBID_ATTR: ['onload', 'onclick', 'onerror'],
    });
    if (!clean.includes('<svg')) return null;

    const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('SVG diagram render error'));
        el.src = url;
      });
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

function buildFontSpecs(isHindi: boolean, customFontFamily?: string | null) {
  if (customFontFamily) {
    // Use the exact uploaded custom handwriting font across every heading, subheading,
    // body line, formula, metadata line, and takeaway — without mixing in random handwriting fonts.
    const quoted = `"${customFontFamily.replace(/"/g, '')}"`;
    return {
      headingFont: `700 36px ${quoted}`,
      subHeadingFont: `700 26px ${quoted}`,
      bodyFont: `400 23px ${quoted}`,
      smallFont: `400 19px ${quoted}`,
      footerFont: `400 16px ${quoted}`,
    };
  }
  return {
    headingFont: isHindi
      ? '700 32px "Kalam", cursive'
      : '700 38px "Caveat", "Patrick Hand", cursive',
    subHeadingFont: isHindi
      ? '700 24px "Kalam", cursive'
      : '700 28px "Caveat", "Patrick Hand", cursive',
    bodyFont: isHindi
      ? '400 21px "Kalam", cursive'
      : '400 24px "Patrick Hand", "Caveat", cursive',
    smallFont: isHindi
      ? '400 17px "Kalam", cursive'
      : '400 19px "Patrick Hand", cursive',
    footerFont: '500 15px "Instrument Sans", sans-serif',
  };
}

/**
 * Renders a single structured handwritten note page onto a high-DPI HTML5 Canvas styled
 * like real ruled student notebook paper with neat margins, spacing, blue/black ink,
 * highlighter strokes, optional diagram, and the exact uploaded custom handwriting font.
 */
export async function renderHandwrittenNotesToPng(
  notes: HandwrittenNoteData,
  paperThemeOrOptions: PaperTheme | RenderHandwrittenOptions = 'classic'
): Promise<string> {
  const opts: RenderHandwrittenOptions =
    typeof paperThemeOrOptions === 'string'
      ? { paperTheme: paperThemeOrOptions }
      : paperThemeOrOptions;

  const paperTheme: PaperTheme = opts.paperTheme ?? 'classic';
  const customFontFamily = opts.customFontFamily ?? null;
  const pageNumber = opts.pageNumber ?? notes.pageNumber ?? 1;
  const totalPages = opts.totalPages ?? notes.totalPages ?? 1;

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed with already loaded fonts
    }
  }

  const isHindi = notes.language === 'hi' || /[\u0900-\u097F]/.test(notes.title);
  const { headingFont, subHeadingFont, bodyFont, smallFont, footerFont } = buildFontSpecs(
    isHindi,
    customFontFamily
  );

  const pageWidth = 1120;
  const leftMargin = 118;
  const rightPadding = 64;
  const contentWidth = pageWidth - leftMargin - rightPadding;
  const lineHeight = 40;
  const blueInk = '#1641B3';
  const blackInk = '#1E293B';
  const ruleColor =
    paperTheme === 'cream' ? 'rgba(147, 197, 253, 0.44)' : 'rgba(125, 173, 240, 0.48)';
  const marginColor = 'rgba(239, 108, 128, 0.54)';
  const paperBg = paperTheme === 'cream' ? '#FFFDF5' : '#FCFDFE';

  // Pass 1: measure required vertical height so nothing ever clips or overlaps
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('Canvas 2D context is not available.');

  let cursorY = 152;
  mctx.font = headingFont;
  const titleLines = wrapTextLines(mctx, notes.title, contentWidth);
  cursorY += titleLines.length * 46 + 10;

  if (notes.subtitle) {
    mctx.font = smallFont;
    cursorY += wrapTextLines(mctx, notes.subtitle, contentWidth).length * 30 + 20;
  } else {
    cursorY += 18;
  }

  for (const sec of notes.sections) {
    mctx.font = subHeadingFont;
    const headingLines = wrapTextLines(mctx, `${sec.heading}`, contentWidth - 26);
    cursorY += headingLines.length * lineHeight + 6;
    mctx.font = bodyFont;
    for (const bullet of sec.bullets) {
      const wrapped = wrapTextLines(mctx, bullet, contentWidth - 32);
      cursorY += wrapped.length * lineHeight;
    }
    if (sec.formulaOrFact) {
      cursorY += lineHeight + 22;
    }
    cursorY += 20;
  }

  const diagramImg = notes.diagramSvg ? await rasterizeSvg(notes.diagramSvg) : null;
  if (diagramImg) {
    cursorY += 284;
  }

  if (notes.keyTakeaway) {
    mctx.font = bodyFont;
    const kwLines = wrapTextLines(mctx, notes.keyTakeaway, contentWidth - 42);
    cursorY += kwLines.length * lineHeight + 76;
  }

  // Keep clean consistent A4-ish minimum height for balanced multi-page decks
  const pageHeight = Math.max(1180, cursorY + 96);
  const dpr = 2;

  const canvas = document.createElement('canvas');
  canvas.width = pageWidth * dpr;
  canvas.height = pageHeight * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available.');

  ctx.scale(dpr, dpr);

  // Subtle paper background gradient
  const grad = ctx.createLinearGradient(0, 0, pageWidth, pageHeight);
  grad.addColorStop(0, paperBg);
  grad.addColorStop(1, paperTheme === 'cream' ? '#FAF4E1' : '#F4F7FC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, pageWidth, pageHeight);

  // Horizontal ruled lines aligned with lineHeight
  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 1.1;
  for (let y = 114; y < pageHeight - 44; y += lineHeight) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(pageWidth, y);
    ctx.stroke();
  }

  // Double red vertical margin line
  ctx.strokeStyle = marginColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(leftMargin - 22, 0);
  ctx.lineTo(leftMargin - 22, pageHeight);
  ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(leftMargin - 17, 0);
  ctx.lineTo(leftMargin - 17, pageHeight);
  ctx.stroke();

  // Top header double rule
  ctx.strokeStyle = marginColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.lineTo(pageWidth, 96);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 100);
  ctx.lineTo(pageWidth, 100);
  ctx.stroke();

  // Left punch holes
  for (let y = 140; y < pageHeight - 70; y += 260) {
    ctx.save();
    ctx.fillStyle = '#E2E8F0';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;
    ctx.beginPath();
    ctx.arc(44, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(44, y, 13, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subject, Page #, and Date metadata
  const todayLabel = new Date().toLocaleDateString(isHindi ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  ctx.font = smallFont;
  ctx.fillStyle = blueInk;
  ctx.fillText(`Subject: ${notes.subject || 'Study Notes'}`, leftMargin, 78);

  const metaRight =
    totalPages > 1 ? `Page ${pageNumber}/${totalPages}  |  ${todayLabel}` : `Date: ${todayLabel}`;
  const metaWidth = ctx.measureText(metaRight).width;
  ctx.strokeStyle = 'rgba(22, 65, 179, 0.35)';
  ctx.strokeRect(pageWidth - rightPadding - metaWidth - 24, 48, metaWidth + 26, 36);
  ctx.fillText(metaRight, pageWidth - rightPadding - metaWidth - 11, 73);

  // Title
  let y = 152;
  ctx.font = headingFont;
  for (const line of titleLines) {
    ctx.fillStyle = blueInk;
    ctx.fillText(line.text, leftMargin, y);
    const tw = ctx.measureText(line.text).width;
    ctx.strokeStyle = 'rgba(22, 65, 179, 0.42)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(leftMargin, y + 7);
    ctx.quadraticCurveTo(leftMargin + tw * 0.5, y + 10, leftMargin + tw, y + 6);
    ctx.stroke();
    y += 46;
  }

  if (notes.subtitle) {
    ctx.font = smallFont;
    ctx.fillStyle = '#475569';
    for (const sl of wrapTextLines(ctx, notes.subtitle, contentWidth)) {
      ctx.fillText(sl.text, leftMargin, y + 4);
      y += 30;
    }
  }
  y += 20;

  // Sections
  notes.sections.forEach((sec, idx) => {
    const headingText = `${idx + 1}. ${sec.heading}`;
    ctx.font = subHeadingFont;
    const wrappedHeading = wrapTextLines(ctx, headingText, contentWidth - 12);
    wrappedHeading.forEach((hl) => {
      const hw = ctx.measureText(hl.text).width;
      ctx.save();
      ctx.fillStyle = 'rgba(191, 219, 254, 0.56)';
      ctx.beginPath();
      ctx.roundRect(leftMargin - 6, y - 24, hw + 14, 32, 5);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = blueInk;
      ctx.fillText(hl.text, leftMargin, y);
      y += lineHeight;
    });
    y += 6;

    // Bullets in dark ink with highlighter strokes on key words
    for (const bullet of sec.bullets) {
      ctx.font = bodyFont;
      const wrapped = wrapTextLines(ctx, bullet, contentWidth - 32);
      ctx.fillStyle = blueInk;
      ctx.fillText('•', leftMargin + 4, y);
      wrapped.forEach((wline, li) => {
        drawHighlightedText(
          ctx,
          wline.text,
          leftMargin + 30,
          y,
          bodyFont,
          blackInk,
          li === 0 ? sec.highlightKeywords : undefined
        );
        y += lineHeight;
      });
    }

    if (sec.formulaOrFact) {
      y += 6;
      ctx.save();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.strokeStyle = 'rgba(0, 74, 198, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.roundRect(leftMargin + 8, y - 24, contentWidth - 24, 44, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.font = subHeadingFont;
      ctx.fillStyle = '#0B3A9E';
      ctx.fillText(sec.formulaOrFact.slice(0, 72), leftMargin + 24, y + 5);
      y += lineHeight + 14;
    }

    y += 20;
  });

  // Optional clean educational SVG diagram
  if (diagramImg) {
    const boxW = Math.min(contentWidth - 20, 680);
    const boxH = 228;
    const boxX = leftMargin + (contentWidth - boxW) / 2;
    const boxY = y + 8;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.strokeStyle = 'rgba(22, 65, 179, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    const aspect = diagramImg.width && diagramImg.height ? diagramImg.width / diagramImg.height : 1.6;
    let drawW = boxW - 28;
    let drawH = drawW / aspect;
    if (drawH > boxH - 28) {
      drawH = boxH - 28;
      drawW = drawH * aspect;
    }
    ctx.drawImage(
      diagramImg,
      boxX + (boxW - drawW) / 2,
      boxY + (boxH - drawH) / 2,
      drawW,
      drawH
    );
    ctx.restore();

    if (notes.diagramLabel) {
      ctx.font = smallFont;
      ctx.fillStyle = blueInk;
      const lw = ctx.measureText(notes.diagramLabel).width;
      ctx.fillText(notes.diagramLabel, boxX + (boxW - lw) / 2, boxY + boxH + 28);
    }
    y = boxY + boxH + 52;
  }

  // Key Takeaway box
  if (notes.keyTakeaway) {
    ctx.font = bodyFont;
    const kwLines = wrapTextLines(ctx, notes.keyTakeaway, contentWidth - 42);
    const boxH = kwLines.length * lineHeight + 56;
    ctx.save();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.72)';
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(leftMargin, y, contentWidth, boxH, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = subHeadingFont;
    ctx.fillStyle = '#92400E';
    ctx.fillText(isHindi ? 'मुख्य बिंदु:' : 'Remember This:', leftMargin + 18, y + 32);
    ctx.font = bodyFont;
    ctx.fillStyle = '#1E293B';
    kwLines.forEach((kl, i) => {
      ctx.fillText(kl.text, leftMargin + 18, y + 68 + i * lineHeight);
    });
  }

  // Subtle footer with page numbering & branding
  ctx.font = footerFont;
  ctx.fillStyle = 'rgba(71, 85, 105, 0.6)';
  if (totalPages > 1) {
    ctx.fillText(`Page ${pageNumber} of ${totalPages}`, leftMargin, pageHeight - 28);
  }
  const brandText = 'Generated with Your AI · Student Toolkit';
  const bw = ctx.measureText(brandText).width;
  ctx.fillText(brandText, pageWidth - rightPadding - bw, pageHeight - 28);

  return canvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Bundles multiple rendered PNG data URLs into a single clean ZIP file for one-click download.
 */
export async function downloadPagesAsZip(
  pages: { pageNumber: number; dataUrl: string }[],
  baseFilename: string
): Promise<void> {
  const zip = new JSZip();
  const safeBase =
    baseFilename
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'handwritten-notes';

  for (const p of pages) {
    const idx = p.dataUrl.indexOf(',');
    if (idx === -1) continue;
    const base64 = p.dataUrl.slice(idx + 1);
    const num = String(p.pageNumber).padStart(2, '0');
    zip.file(`${safeBase}-page-${num}.png`, base64, { base64: true });
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeBase}-${pages.length}-pages.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
