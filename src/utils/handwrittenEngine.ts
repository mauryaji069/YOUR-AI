import { jsPDF } from 'jspdf';
import type { DocumentBlock, DocModeType, InlineRun } from './documentBlocks';
import { hasDevanagari, parseInlineRuns } from './documentBlocks';
import { buildCanvasFontStack, loadGoogleFontFamily } from './fontLibrary';
import type { InkRoleColors, NotebookSettings, NotebookTemplate } from './notebookTemplates';
import {
  computePageDimensionsMm,
  computePageDimensionsPx,
  getTemplateById,
} from './notebookTemplates';

export interface LayoutSpan {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  highlight: boolean;
  isLabel?: boolean;
  width: number;
  fontSize: number;
  color: string;
  isDevanagari: boolean;
}

export interface LayoutLine {
  blockId: string;
  blockType: DocumentBlock['type'];
  spans: LayoutSpan[];
  xOffset: number;
  lineHeight: number;
  spaceBefore: number;
  spaceAfter: number;
  drawBox?: 'formula' | 'definition' | 'note' | 'headingUnderline';
  isFirstLineOfBlock: boolean;
  isLastLineOfBlock: boolean;
  highlightColor?: string;
}

export interface PaginatedPage {
  pageNumber: number;
  totalPages: number;
  lines: Array<LayoutLine & { y: number }>;
  contentHeightUsed: number;
}

export interface RenderedNotebookPage {
  pageNumber: number;
  totalPages: number;
  dataUrl: string;
  widthPx: number;
  heightPx: number;
}

export interface SavedHandwrittenProject {
  id: string;
  title: string;
  subject: string;
  docType: DocModeType;
  rawText: string;
  settings: NotebookSettings;
  pageCount: number;
  createdAt: number;
  updatedAt: number;
}

// Deterministic seeded jitter (-1..+1) so handwriting looks organic without jumping on re-render
function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export function getInkColorForBlock(type: DocumentBlock['type'], ink: InkRoleColors): string {
  switch (type) {
    case 'mainHeading':
      return ink.mainHeading;
    case 'chapterHeading':
      return ink.chapterHeading;
    case 'subheading':
      return ink.subheading;
    case 'question':
      return ink.question;
    case 'definition':
    case 'formula':
      return ink.important;
    case 'note':
    case 'answer':
    case 'listItem':
    case 'paragraph':
    default:
      return ink.answer;
  }
}

function getFontSizeForBlock(type: DocumentBlock['type'], baseSize: number): number {
  switch (type) {
    case 'mainHeading':
      return Math.round(baseSize * 1.48);
    case 'chapterHeading':
      return Math.round(baseSize * 1.24);
    case 'subheading':
      return Math.round(baseSize * 1.12);
    case 'formula':
      return Math.round(baseSize * 1.04);
    case 'note':
      return Math.round(baseSize * 0.94);
    default:
      return Math.round(baseSize);
  }
}

function resolveCanvasFont(
  settings: NotebookSettings,
  fontSize: number,
  bold: boolean,
  italic: boolean,
  isDev: boolean
): string {
  const activeFamily = settings.customFontFamily || settings.fontFamily;
  const stack = buildCanvasFontStack(activeFamily, Boolean(settings.customFontFamily), isDev);
  const weight = bold ? 700 : settings.fontWeight;
  const style = italic || settings.italicDefault ? 'italic' : 'normal';
  return `${style} ${weight} ${fontSize}px ${stack}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(254, 240, 138, ${alpha})`;
}

/**
 * Pure pagination engine (works in Node unit tests too — no DOM required!).
 * Splits measured layout lines across unlimited dynamic pages without stranding headings.
 */
export function paginateLayoutLines(
  lines: ReadonlyArray<LayoutLine>,
  topY: number,
  bottomLimitY: number
): PaginatedPage[] {
  const maxUsableHeight = Math.max(200, bottomLimitY - topY);
  const pages: PaginatedPage[] = [];
  let currentLines: Array<LayoutLine & { y: number }> = [];
  let cursorY = topY;

  const flushPage = () => {
    pages.push({
      pageNumber: pages.length + 1,
      totalPages: 0,
      lines: currentLines,
      contentHeightUsed: Math.max(0, cursorY - topY),
    });
    currentLines = [];
    cursorY = topY;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isHeading =
      line.blockType === 'mainHeading' ||
      line.blockType === 'chapterHeading' ||
      line.blockType === 'subheading' ||
      line.blockType === 'question';
    const nextLine = lines[i + 1];
    const keepWithNextExtra =
      isHeading && line.isLastLineOfBlock && nextLine ? Math.min(nextLine.lineHeight, 64) : 0;

    const needed = line.spaceBefore + line.lineHeight + line.spaceAfter;
    const fitsHere = cursorY + needed + keepWithNextExtra <= bottomLimitY;

    if (!fitsHere && currentLines.length > 0 && needed <= maxUsableHeight) {
      flushPage();
    }

    if (currentLines.length > 0) {
      cursorY += line.spaceBefore;
    }
    const baselineY = cursorY + line.lineHeight * 0.78;
    currentLines.push({ ...line, y: baselineY });
    cursorY += line.lineHeight + line.spaceAfter;
  }

  if (currentLines.length > 0 || pages.length === 0) {
    flushPage();
  }

  const total = pages.length;
  for (const p of pages) {
    p.totalPages = total;
  }
  return pages;
}

function measureWidthWithTracking(
  ctx: CanvasRenderingContext2D,
  text: string,
  charSpacing: number
): number {
  const base = ctx.measureText(text).width;
  if (!charSpacing || text.length <= 1) return base;
  return base + (text.length - 1) * charSpacing;
}

/**
 * Splits a block's inline runs into accurately wrapped canvas lines that preserve
 * bold/italic/underline/highlight formatting seamlessly across line breaks.
 */
function wrapBlockToLines(
  ctx: CanvasRenderingContext2D,
  block: DocumentBlock,
  maxWidth: number,
  settings: NotebookSettings,
  tpl: NotebookTemplate
): LayoutLine[] {
  const baseSize = getFontSizeForBlock(block.type, settings.fontSizePx);
  const scaleFactor = tpl.lineSpacingScale ?? 1;
  const lineHeight = Math.round(baseSize * settings.lineSpacing * scaleFactor);
  const baseColor = getInkColorForBlock(block.type, settings.inkColors);
  const isHeading =
    block.type === 'mainHeading' ||
    block.type === 'chapterHeading' ||
    block.type === 'subheading';
  const isBoldDefault =
    block.type === 'mainHeading' ||
    block.type === 'chapterHeading' ||
    block.type === 'subheading' ||
    block.type === 'question';
  const xOffset =
    block.type === 'listItem'
      ? 28
      : block.type === 'answer'
        ? 18
        : block.type === 'formula' || block.type === 'definition' || block.type === 'note'
          ? 16
          : 0;
  const effectiveWidth = Math.max(120, maxWidth - xOffset - (block.type === 'formula' || block.type === 'note' ? 20 : 0));

  const runs: InlineRun[] = [];
  if (block.label) {
    runs.push({
      text: `${block.label} `,
      bold: true,
      italic: false,
      underline: false,
      highlight: block.type === 'note' || block.type === 'definition',
    });
  }
  runs.push(...parseInlineRuns(block.text));

  // Break runs into word tokens while keeping style tags intact
  interface StyledToken {
    text: string;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    highlight: boolean;
    isSpace: boolean;
    isLabel?: boolean;
    isDev: boolean;
    width: number;
    color: string;
  }

  const tokens: StyledToken[] = [];
  runs.forEach((run, rIdx) => {
    const pieces = run.text.split(/(\s+)/);
    const isLabel = Boolean(block.label && rIdx === 0);
    for (const piece of pieces) {
      if (!piece) continue;
      const isSpace = /^\s+$/.test(piece);
      const isDev = hasDevanagari(piece);
      const bold = isBoldDefault || run.bold;
      const color =
        run.bold && !isHeading && block.type !== 'question'
          ? settings.inkColors.important
          : isLabel && block.type === 'definition'
            ? settings.inkColors.important
            : baseColor;
      ctx.font = resolveCanvasFont(settings, baseSize, bold, run.italic, isDev);
      const width = measureWidthWithTracking(ctx, piece, settings.charSpacingPx);
      tokens.push({
        text: piece,
        bold,
        italic: run.italic,
        underline: run.underline,
        highlight: run.highlight,
        isSpace,
        isLabel,
        isDev,
        width,
        color,
      });
    }
  });

  const wrapped: LayoutLine[] = [];
  let currentSpans: LayoutSpan[] = [];
  let currentW = 0;

  const pushCurrentLine = (isLast: boolean) => {
    // Trim trailing whitespace span
    while (currentSpans.length > 0 && /^\s+$/.test(currentSpans[currentSpans.length - 1].text)) {
      currentSpans.pop();
    }
    const isFirst = wrapped.length === 0;
    const drawBox =
      block.type === 'formula'
        ? 'formula'
        : block.type === 'definition'
          ? 'definition'
          : block.type === 'note'
            ? 'note'
            : block.type === 'mainHeading' && settings.underlineHeadings
              ? 'headingUnderline'
              : undefined;

    wrapped.push({
      blockId: block.id,
      blockType: block.type,
      spans: currentSpans,
      xOffset,
      lineHeight,
      spaceBefore: isFirst
        ? block.type === 'mainHeading'
          ? 6
          : block.type === 'chapterHeading'
            ? settings.paragraphSpacingPx + 14
            : block.type === 'question'
              ? settings.paragraphSpacingPx + 6
              : block.type === 'subheading'
                ? settings.paragraphSpacingPx + 6
                : 0
        : 0,
      spaceAfter: isLast
        ? block.type === 'mainHeading'
          ? settings.paragraphSpacingPx + 6
          : block.type === 'chapterHeading'
            ? 8
            : block.type === 'question'
              ? 4
              : block.type === 'listItem'
                ? Math.max(4, Math.round(settings.paragraphSpacingPx * 0.45))
                : settings.paragraphSpacingPx
        : 0,
      drawBox,
      isFirstLineOfBlock: isFirst,
      isLastLineOfBlock: isLast,
      highlightColor: settings.inkColors.notesHighlight,
    });
    currentSpans = [];
    currentW = 0;
  };

  for (const tok of tokens) {
    if (tok.isSpace && currentSpans.length === 0) continue;

    if (currentW + tok.width > effectiveWidth && currentSpans.length > 0 && !tok.isSpace) {
      pushCurrentLine(false);
    }

    // Handle extraordinarily long single token (e.g. long URL or chemical formula) gracefully
    if (tok.width > effectiveWidth && !tok.isSpace) {
      ctx.font = resolveCanvasFont(settings, baseSize, tok.bold, tok.italic, tok.isDev);
      let chunk = '';
      let chunkW = 0;
      for (const ch of tok.text) {
        const w = measureWidthWithTracking(ctx, ch, settings.charSpacingPx);
        if (chunkW + w > effectiveWidth && chunk) {
          currentSpans.push({
            text: chunk,
            bold: tok.bold,
            italic: tok.italic,
            underline: tok.underline,
            highlight: tok.highlight,
            isLabel: tok.isLabel,
            width: chunkW,
            fontSize: baseSize,
            color: tok.color,
            isDevanagari: tok.isDev,
          });
          pushCurrentLine(false);
          chunk = ch;
          chunkW = w;
        } else {
          chunk += ch;
          chunkW += w;
        }
      }
      if (chunk) {
        currentSpans.push({
          text: chunk,
          bold: tok.bold,
          italic: tok.italic,
          underline: tok.underline,
          highlight: tok.highlight,
          isLabel: tok.isLabel,
          width: chunkW,
          fontSize: baseSize,
          color: tok.color,
          isDevanagari: tok.isDev,
        });
        currentW += chunkW;
      }
      continue;
    }

    currentSpans.push({
      text: tok.text,
      bold: tok.bold,
      italic: tok.italic,
      underline: tok.underline,
      highlight: tok.highlight,
      isLabel: tok.isLabel,
      width: tok.width,
      fontSize: baseSize,
      color: tok.color,
      isDevanagari: tok.isDev,
    });
    currentW += tok.width;
  }

  if (currentSpans.length > 0 || wrapped.length === 0) {
    pushCurrentLine(true);
  }
  return wrapped;
}

/**
 * Draws any of the 50 distinct notebook templates cleanly onto a Canvas 2D context.
 */
export function drawNotebookTemplateBackground(
  ctx: CanvasRenderingContext2D,
  tpl: NotebookTemplate,
  w: number,
  h: number,
  opts: {
    lineStep?: number;
    leftMargin?: number;
    rightMargin?: number;
    topY?: number;
    bottomY?: number;
    showSpiral?: boolean;
    bindingSide?: 'left' | 'right' | 'none';
    customPaperBg?: string | null;
    customRuleColor?: string | null;
    isThumbnail?: boolean;
  } = {}
): void {
  const lineStep = Math.max(12, opts.lineStep ?? 38);
  const leftMargin = opts.leftMargin ?? Math.round(w * 0.115);
  const rightMargin = opts.rightMargin ?? Math.round(w * 0.055);
  const topY = opts.topY ?? Math.round(h * 0.072);
  const bottomY = opts.bottomY ?? h - Math.round(h * 0.048);
  const bgStart = opts.customPaperBg || tpl.paperBg;
  const bgEnd = opts.customPaperBg || tpl.paperBgEnd || tpl.paperBg;
  const ruleColor = opts.customRuleColor || tpl.ruleColor;
  const marginColor = tpl.marginColor || 'rgba(220, 68, 86, 0.56)';
  const scale = opts.isThumbnail ? 0.35 : 1;

  // Base paper gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bgStart);
  grad.addColorStop(1, bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle organic paper speckles for vintage/kraft templates
  if (tpl.textureDots && !opts.isThumbnail) {
    ctx.save();
    ctx.fillStyle = 'rgba(120, 82, 48, 0.05)';
    for (let i = 0; i < 420; i++) {
      const px = ((seededNoise(i * 3.1) + 1) * 0.5) * w;
      const py = ((seededNoise(i * 7.7) + 1) * 0.5) * h;
      ctx.fillRect(px, py, 2, 2);
    }
    ctx.restore();
  }

  // Pattern drawing
  ctx.save();
  switch (tpl.pattern) {
    case 'plain':
      break;
    case 'single-line':
    case 'wide':
    case 'narrow':
    case 'header-box':
    case 'custom': {
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.7, 1.05 * scale);
      for (let y = topY + lineStep; y <= bottomY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      if (tpl.marginColor) {
        ctx.strokeStyle = marginColor;
        ctx.lineWidth = Math.max(1, 1.7 * scale);
        ctx.beginPath();
        ctx.moveTo(leftMargin - 18 * scale, 0);
        ctx.lineTo(leftMargin - 18 * scale, h);
        ctx.stroke();
      }
      break;
    }
    case 'double-margin': {
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.7, 1.05 * scale);
      for (let y = topY + lineStep; y <= bottomY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = marginColor;
      ctx.lineWidth = Math.max(0.9, 1.4 * scale);
      ctx.beginPath();
      ctx.moveTo(leftMargin - 20 * scale, 0);
      ctx.lineTo(leftMargin - 20 * scale, h);
      ctx.moveTo(leftMargin - 13 * scale, 0);
      ctx.lineTo(leftMargin - 13 * scale, h);
      ctx.moveTo(w - rightMargin + 8 * scale, 0);
      ctx.lineTo(w - rightMargin + 8 * scale, h);
      ctx.stroke();
      break;
    }
    case 'double-line': {
      for (let y = topY + lineStep; y <= bottomY; y += lineStep) {
        ctx.strokeStyle = ruleColor;
        ctx.lineWidth = Math.max(0.8, 1.1 * scale);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.strokeStyle = tpl.secondaryRuleColor || ruleColor;
        ctx.beginPath();
        ctx.moveTo(0, y - lineStep * 0.34);
        ctx.lineTo(w, y - lineStep * 0.34);
        ctx.stroke();
      }
      if (tpl.marginColor) {
        ctx.strokeStyle = marginColor;
        ctx.lineWidth = Math.max(1, 1.5 * scale);
        ctx.beginPath();
        ctx.moveTo(leftMargin - 18 * scale, 0);
        ctx.lineTo(leftMargin - 18 * scale, h);
        ctx.stroke();
      }
      break;
    }
    case 'four-line': {
      const band = lineStep;
      for (let y = topY + band; y <= bottomY; y += band) {
        ctx.strokeStyle = ruleColor;
        ctx.lineWidth = Math.max(0.8, 1.2 * scale);
        ctx.beginPath();
        ctx.moveTo(0, y - band * 0.72);
        ctx.lineTo(w, y - band * 0.72);
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();

        ctx.strokeStyle = tpl.secondaryRuleColor || ruleColor;
        ctx.lineWidth = Math.max(0.7, 0.95 * scale);
        ctx.beginPath();
        ctx.moveTo(0, y - band * 0.48);
        ctx.lineTo(w, y - band * 0.48);
        ctx.moveTo(0, y - band * 0.24);
        ctx.lineTo(w, y - band * 0.24);
        ctx.stroke();
      }
      break;
    }
    case 'grid': {
      const step = Math.max(6, (tpl.gridStepPx ?? 28) * (opts.isThumbnail ? 0.42 : 1));
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 0.9 * scale);
      let idx = 0;
      for (let x = 0; x <= w; x += step) {
        const major = Boolean(tpl.secondaryRuleColor && idx % 5 === 0);
        ctx.strokeStyle = major && tpl.secondaryRuleColor ? tpl.secondaryRuleColor : ruleColor;
        ctx.lineWidth = major ? Math.max(1, 1.3 * scale) : Math.max(0.5, 0.85 * scale);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        idx++;
      }
      idx = 0;
      for (let y = 0; y <= h; y += step) {
        const major = Boolean(tpl.secondaryRuleColor && idx % 5 === 0);
        ctx.strokeStyle = major && tpl.secondaryRuleColor ? tpl.secondaryRuleColor : ruleColor;
        ctx.lineWidth = major ? Math.max(1, 1.3 * scale) : Math.max(0.5, 0.85 * scale);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        idx++;
      }
      break;
    }
    case 'dot': {
      const step = Math.max(7, (tpl.gridStepPx ?? 28) * (opts.isThumbnail ? 0.42 : 1));
      ctx.fillStyle = ruleColor;
      const r = Math.max(1, 1.8 * scale);
      for (let y = step; y < h - step * 0.5; y += step) {
        for (let x = step; x < w - step * 0.5; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'isometric': {
      const step = Math.max(10, (tpl.gridStepPx ?? 28) * (opts.isThumbnail ? 0.48 : 1));
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.5, 0.85 * scale);
      for (let x = -h; x <= w + h; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h * 0.58, h);
        ctx.moveTo(x, 0);
        ctx.lineTo(x - h * 0.58, h);
        ctx.stroke();
      }
      break;
    }
    case 'hex': {
      const r = Math.max(6, (tpl.gridStepPx ?? 24) * (opts.isThumbnail ? 0.48 : 1));
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.5, 0.85 * scale);
      for (let col = 0; col * dx < w + r; col++) {
        for (let row = 0; row * dy < h + r; row++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 ? dy / 2 : 0);
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const ang = (Math.PI / 3) * s;
            const px = cx + r * Math.cos(ang);
            const py = cy + r * Math.sin(ang);
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      break;
    }
    case 'music': {
      const groupStep = Math.max(24, lineStep * 1.75);
      const staffGap = Math.max(2.5, 7 * scale);
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 1 * scale);
      for (let y = topY + groupStep * 0.6; y <= bottomY - staffGap * 4; y += groupStep) {
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(leftMargin * 0.55, y + i * staffGap);
          ctx.lineTo(w - rightMargin * 0.6, y + i * staffGap);
          ctx.stroke();
        }
      }
      break;
    }
    case 'cornell': {
      const cueX = Math.round(w * 0.27);
      const sumY = Math.round(h * 0.83);
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 0.95 * scale);
      for (let y = topY + lineStep; y < sumY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = marginColor;
      ctx.lineWidth = Math.max(1, 1.8 * scale);
      ctx.beginPath();
      ctx.moveTo(cueX, topY);
      ctx.lineTo(cueX, sumY);
      ctx.moveTo(0, sumY);
      ctx.lineTo(w, sumY);
      ctx.stroke();
      if (!opts.isThumbnail) {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
        ctx.font = '600 13px "Instrument Sans", sans-serif';
        ctx.fillText('CUE / KEYWORDS', 28, topY + 24);
        ctx.fillText('SUMMARY', 28, sumY + 26);
      }
      break;
    }
    case 'exam':
    case 'lab-report': {
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 0.95 * scale);
      for (let y = topY + lineStep; y <= bottomY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(leftMargin - 12 * scale, y);
        ctx.lineTo(w - rightMargin * 0.5, y);
        ctx.stroke();
      }
      ctx.strokeStyle = marginColor;
      ctx.lineWidth = Math.max(1, 1.6 * scale);
      ctx.beginPath();
      ctx.moveTo(leftMargin - 14 * scale, topY);
      ctx.lineTo(leftMargin - 14 * scale, bottomY);
      ctx.stroke();
      if (!opts.isThumbnail) {
        ctx.strokeStyle = tpl.borderColor || '#334155';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(24, 18, w - 48, 56);
        ctx.fillStyle = '#334155';
        ctx.font = '600 13px "Instrument Sans", sans-serif';
        ctx.fillText(tpl.pattern === 'exam' ? 'ROLL NO: ____________   SUBJECT: ____________' : 'EXP. NO: ____   AIM / OBSERVATION / RESULT', 42, 52);
      }
      break;
    }
    case 'qa-split': {
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 0.95 * scale);
      for (let y = topY + lineStep; y <= bottomY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = marginColor;
      ctx.lineWidth = Math.max(1, 1.6 * scale);
      ctx.beginPath();
      ctx.moveTo(leftMargin - 14 * scale, topY);
      ctx.lineTo(leftMargin - 14 * scale, h);
      ctx.stroke();
      break;
    }
    case 'summary-bottom': {
      const boxY = Math.round(h * 0.80);
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 0.95 * scale);
      for (let y = topY + lineStep; y < boxY - 8; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(239, 246, 255, 0.72)';
      ctx.fillRect(leftMargin - 12 * scale, boxY, w - leftMargin - rightMargin + 20 * scale, bottomY - boxY);
      ctx.strokeStyle = 'rgba(0, 74, 198, 0.35)';
      ctx.strokeRect(leftMargin - 12 * scale, boxY, w - leftMargin - rightMargin + 20 * scale, bottomY - boxY);
      break;
    }
    case 'index': {
      const cols = [0.14, 0.28, 0.78];
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 1 * scale);
      for (let y = topY + lineStep; y <= bottomY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(16 * scale, y);
        ctx.lineTo(w - 16 * scale, y);
        ctx.stroke();
      }
      ctx.strokeStyle = marginColor;
      ctx.lineWidth = Math.max(0.9, 1.3 * scale);
      for (const c of cols) {
        ctx.beginPath();
        ctx.moveTo(w * c, topY);
        ctx.lineTo(w * c, bottomY);
        ctx.stroke();
      }
      break;
    }
    case 'checklist': {
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 0.95 * scale);
      for (let y = topY + lineStep; y <= bottomY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(leftMargin - 12 * scale, y);
        ctx.lineTo(w - rightMargin * 0.7, y);
        ctx.stroke();
        const boxSz = Math.max(4, 14 * scale);
        ctx.strokeRect(leftMargin - 38 * scale, y - boxSz - 3 * scale, boxSz, boxSz);
      }
      break;
    }
    case 'diagram-box': {
      const boxH = Math.round(h * 0.28);
      ctx.strokeStyle = tpl.borderColor || 'rgba(14, 116, 144, 0.35)';
      ctx.lineWidth = Math.max(0.9, 1.5 * scale);
      ctx.strokeRect(leftMargin * 0.65, topY + 8 * scale, w - leftMargin * 1.15, boxH);
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 0.95 * scale);
      for (let y = topY + boxH + lineStep; y <= bottomY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      break;
    }
    case 'cover-frame': {
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.5, 0.8 * scale);
      for (let y = topY + lineStep * 2; y <= bottomY; y += lineStep * 1.5) {
        ctx.beginPath();
        ctx.moveTo(leftMargin * 0.8, y);
        ctx.lineTo(w - rightMargin * 0.8, y);
        ctx.stroke();
      }
      break;
    }
    case 'diary':
    case 'revision':
    default: {
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = Math.max(0.6, 1 * scale);
      for (let y = topY + lineStep; y <= bottomY; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(leftMargin * 0.4, y);
        ctx.lineTo(w - rightMargin * 0.4, y);
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();

  // Top double header line
  if (tpl.topHeaderBar) {
    ctx.save();
    ctx.strokeStyle = tpl.headerAccent || marginColor;
    ctx.lineWidth = Math.max(1, 1.7 * scale);
    ctx.beginPath();
    ctx.moveTo(0, topY - 4 * scale);
    ctx.lineTo(w, topY - 4 * scale);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.7, 0.9 * scale);
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(w, topY);
    ctx.stroke();
    ctx.restore();
  }

  // Decorative single or double border
  if (tpl.borderColor) {
    ctx.save();
    ctx.strokeStyle = tpl.borderColor;
    const pad = Math.max(5, 22 * scale);
    ctx.lineWidth = Math.max(1, 2.2 * scale);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    if (tpl.borderDouble) {
      const inner = pad + Math.max(3, 8 * scale);
      ctx.lineWidth = Math.max(0.7, 1.1 * scale);
      ctx.strokeRect(inner, inner, w - inner * 2, h - inner * 2);
    }
    ctx.restore();
  }

  // Subtle watermark tag on special pages
  if (tpl.hasWatermarkLabel && !opts.isThumbnail) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 74, 198, 0.05)';
    ctx.font = '700 84px "Instrument Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.35);
    ctx.fillText(tpl.hasWatermarkLabel, 0, 0);
    ctx.restore();
  }

  // Binding crease shadow
  const effectiveBinding = opts.bindingSide ?? tpl.bindingShadow ?? 'none';
  if (effectiveBinding === 'left') {
    const sh = ctx.createLinearGradient(0, 0, Math.round(w * 0.05), 0);
    sh.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
    sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, Math.round(w * 0.05), h);
  } else if (effectiveBinding === 'right') {
    const sh = ctx.createLinearGradient(w, 0, w - Math.round(w * 0.05), 0);
    sh.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
    sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = sh;
    ctx.fillRect(w - Math.round(w * 0.05), 0, Math.round(w * 0.05), h);
  }

  // Loose leaf punch holes
  if (tpl.punchedHoles) {
    const holeX = Math.round(28 * scale);
    const r = Math.max(2.5, 11 * scale);
    for (const frac of [0.18, 0.5, 0.82]) {
      ctx.save();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(holeX, h * frac, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Realistic spiral metal rings
  if (opts.showSpiral || tpl.spiral) {
    const isRight = effectiveBinding === 'right';
    const holeX = isRight ? w - Math.round(28 * scale) : Math.round(28 * scale);
    const step = Math.max(12, 46 * scale);
    const hr = Math.max(2, 7.5 * scale);
    for (let y = Math.round(36 * scale); y < h - Math.round(24 * scale); y += step) {
      // Punched hole
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(holeX, y, hr, 0, Math.PI * 2);
      ctx.fill();
      // Wire coil
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = Math.max(1.5, 4.2 * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(isRight ? holeX + 22 * scale : Math.max(2, holeX - 24 * scale), y - 4 * scale);
      ctx.quadraticCurveTo(isRight ? holeX + 9 * scale : holeX - 9 * scale, y - 10 * scale, holeX, y);
      ctx.stroke();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = Math.max(0.6, 1.4 * scale);
      ctx.beginPath();
      ctx.moveTo(isRight ? holeX + 20 * scale : Math.max(3, holeX - 22 * scale), y - 5 * scale);
      ctx.quadraticCurveTo(isRight ? holeX + 9 * scale : holeX - 9 * scale, y - 11 * scale, holeX, y - 1 * scale);
      ctx.stroke();
    }
  }
}

/**
 * Generates a crisp thumbnail data URL for any of the 50 templates in the visual gallery.
 */
const thumbnailCache = new Map<string, string>();
export function renderTemplateThumbnail(templateId: string, width = 128, height = 166): string {
  const key = `${templateId}_${width}x${height}`;
  const cached = thumbnailCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const tpl = getTemplateById(templateId);
  drawNotebookTemplateBackground(ctx, tpl, width, height, {
    lineStep: 13,
    leftMargin: 22,
    rightMargin: 10,
    topY: 20,
    bottomY: height - 10,
    isThumbnail: true,
  });

  // Add subtle faux handwriting lines so the preview looks alive
  ctx.save();
  ctx.strokeStyle = tpl.darkInkFriendly ? 'rgba(226,232,240,0.42)' : 'rgba(22,65,179,0.28)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  const rows = [34, 47, 60, 73, 86, 102, 115];
  rows.forEach((ry, i) => {
    const startX = tpl.pattern === 'cornell' ? 40 : 24;
    const len = ((i * 37) % 34) + 46;
    ctx.beginPath();
    ctx.moveTo(startX, ry);
    ctx.lineTo(Math.min(width - 14, startX + len), ry);
    ctx.stroke();
  });
  ctx.restore();

  const url = canvas.toDataURL('image/png');
  thumbnailCache.set(key, url);
  return url;
}

/**
 * Full multi-page HTML5 Canvas renderer producing accurate, print-ready PNG/JPEG page images
 * that match the on-screen preview and downloaded PDF identically.
 */
export async function renderNotebookDocumentPages(
  blocks: ReadonlyArray<DocumentBlock>,
  settings: NotebookSettings,
  meta: { title: string; subject: string }
): Promise<RenderedNotebookPage[]> {
  if (typeof document === 'undefined') return [];

  // Ensure selected Google font + Devanagari fallback are loaded before measuring text
  const needsDev = blocks.some((b) => hasDevanagari(b.text) || hasDevanagari(b.label || ''));
  const loads: Promise<boolean>[] = [];
  if (!settings.customFontFamily) {
    loads.push(loadGoogleFontFamily(settings.fontFamily));
  }
  if (needsDev) {
    loads.push(loadGoogleFontFamily('Kalam'));
  }
  await Promise.allSettled(loads);
  if ('fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  const tpl = getTemplateById(settings.templateId);
  const { width, height } = computePageDimensionsPx(settings);
  const leftMargin = Math.max(40, Math.min(width * 0.32, settings.marginLeftPx + (settings.showSpiral || tpl.spiral ? 28 : 0)));
  const rightMargin = Math.max(32, Math.min(width * 0.25, settings.marginRightPx));
  const topY = Math.max(56, Math.min(height * 0.22, settings.marginTopPx));
  const bottomLimitY = height - Math.max(48, Math.min(height * 0.16, settings.marginBottomPx));
  const contentWidth = Math.max(180, width - leftMargin - rightMargin);

  // Measure pass
  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d');
  if (!mCtx) throw new Error('Canvas 2D context is not available.');

  const allLines: LayoutLine[] = [];
  for (const blk of blocks) {
    if (!blk.text.trim() && !blk.label?.trim()) continue;
    allLines.push(...wrapBlockToLines(mCtx, blk, contentWidth, settings, tpl));
  }

  const pages = paginateLayoutLines(allLines, topY + 22, bottomLimitY);
  const baseLineStep = Math.round(settings.fontSizePx * settings.lineSpacing * (tpl.lineSpacingScale ?? 1));
  const renderScale = 1.5; // crisp 150%+ DPI for PDF & zooming without huge memory blowup
  const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const results: RenderedNotebookPage[] = [];

  for (const page of pages) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * renderScale);
    canvas.height = Math.round(height * renderScale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is not available.');
    ctx.scale(renderScale, renderScale);

    drawNotebookTemplateBackground(ctx, tpl, width, height, {
      lineStep: baseLineStep,
      leftMargin,
      rightMargin,
      topY,
      bottomY: bottomLimitY,
      showSpiral: settings.showSpiral,
      bindingSide: settings.bindingSide,
      customPaperBg: settings.customPaperBg,
      customRuleColor: settings.customRuleColor,
    });

    // Optional subject & date header bar
    if (settings.showSubjectHeader) {
      ctx.save();
      ctx.font = resolveCanvasFont(settings, 18, false, false, hasDevanagari(meta.subject || meta.title));
      ctx.fillStyle = settings.inkColors.pageNumber;
      const subjectLine = `Subject: ${meta.subject || 'General Notes'}`;
      ctx.fillText(subjectLine.slice(0, 56), leftMargin, topY - 18);
      const dateW = ctx.measureText(`Date: ${todayStr}`).width;
      ctx.fillText(`Date: ${todayStr}`, width - rightMargin - dateW, topY - 18);
      ctx.restore();
    }

    // Draw every wrapped line with mixed inline formatting + subtle organic jitter
    for (let li = 0; li < page.lines.length; li++) {
      const line = page.lines[li];
      const baseX = leftMargin + line.xOffset;
      const baselineJitter = settings.handwritingJitter * seededNoise(page.pageNumber * 97 + li * 13.3) * 1.4;
      const drawY = line.y + baselineJitter;

      // Subtle card/box behind formula / definition / note blocks
      if (line.drawBox === 'formula' && line.isFirstLineOfBlock) {
        let blockSpanLines = 1;
        for (let k = li + 1; k < page.lines.length && page.lines[k].blockId === line.blockId; k++) {
          blockSpanLines += 1;
        }
        const boxW = contentWidth - line.xOffset + 4;
        const boxH = blockSpanLines * line.lineHeight + 8;
        ctx.save();
        ctx.fillStyle = tpl.darkInkFriendly ? 'rgba(59,130,246,0.16)' : 'rgba(224,242,254,0.62)';
        ctx.strokeStyle = hexToRgba(settings.inkColors.important, 0.42);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.roundRect(baseX - 10, drawY - line.lineHeight * 0.72, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (line.drawBox === 'note') {
        ctx.save();
        ctx.fillStyle = hexToRgba(settings.inkColors.notesHighlight, tpl.darkInkFriendly ? 0.35 : 0.78);
        ctx.fillRect(baseX - 12, drawY - line.lineHeight * 0.78, 4, line.lineHeight + 2);
        ctx.restore();
      }

      let cursorX = baseX;
      for (let si = 0; si < line.spans.length; si++) {
        const span = line.spans[si];
        ctx.font = resolveCanvasFont(settings, span.fontSize, span.bold, span.italic, span.isDevanagari);

        // Highlighter stroke under ==highlight== spans
        if (span.highlight && span.text.trim()) {
          ctx.save();
          ctx.fillStyle = hexToRgba(line.highlightColor || '#FEF08A', tpl.darkInkFriendly ? 0.32 : 0.62);
          ctx.beginPath();
          ctx.roundRect(cursorX - 2, drawY - span.fontSize * 0.84, span.width + 4, span.fontSize * 1.08, 4);
          ctx.fill();
          ctx.restore();
        }

        // Organic tiny word slant / spacing wobble
        const spanJitterY =
          settings.handwritingJitter *
          seededNoise(page.pageNumber * 31 + li * 7 + si * 19.7) *
          0.9;
        ctx.fillStyle = span.color;

        if (settings.charSpacingPx && span.text.length > 1) {
          let cx = cursorX;
          for (const ch of span.text) {
            ctx.fillText(ch, cx, drawY + spanJitterY);
            cx += ctx.measureText(ch).width + settings.charSpacingPx;
          }
        } else {
          ctx.fillText(span.text, cursorX, drawY + spanJitterY);
        }

        // Underline for __underline__ spans
        if (span.underline && span.text.trim()) {
          ctx.save();
          ctx.strokeStyle = span.color;
          ctx.lineWidth = Math.max(1.1, span.fontSize * 0.055);
          ctx.beginPath();
          ctx.moveTo(cursorX, drawY + 4);
          ctx.quadraticCurveTo(cursorX + span.width * 0.5, drawY + 6, cursorX + span.width, drawY + 3.5);
          ctx.stroke();
          ctx.restore();
        }

        cursorX += span.width;
      }

      // Expressive hand-drawn underline beneath Main Headings
      if (line.drawBox === 'headingUnderline' && line.isLastLineOfBlock) {
        const lineW = Math.min(contentWidth, cursorX - baseX);
        if (lineW > 20) {
          ctx.save();
          ctx.strokeStyle = hexToRgba(settings.inkColors.mainHeading, 0.48);
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(baseX, drawY + 8);
          ctx.quadraticCurveTo(baseX + lineW * 0.5, drawY + 12, baseX + lineW, drawY + 7);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Page number footer in dedicated Page Numbers ink color
    if (settings.showPageNumbers) {
      ctx.save();
      ctx.font = `500 16px "Instrument Sans", sans-serif`;
      ctx.fillStyle = settings.inkColors.pageNumber;
      const pLabel = `Page ${page.pageNumber} of ${page.totalPages}`;
      const pw = ctx.measureText(pLabel).width;
      ctx.fillText(pLabel, width - rightMargin - pw, height - 26);

      ctx.globalAlpha = 0.55;
      ctx.font = `400 13px "Instrument Sans", sans-serif`;
      ctx.fillText('Your AI · Handwritten Notes', leftMargin, height - 26);
      ctx.restore();
    }

    results.push({
      pageNumber: page.pageNumber,
      totalPages: page.totalPages,
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
      widthPx: canvas.width,
      heightPx: canvas.height,
    });
  }

  return results;
}

/**
 * Downloads the complete multi-page notebook as a high-fidelity PDF matching exact paper size & orientation.
 */
export function exportNotebookToPdf(
  pages: ReadonlyArray<RenderedNotebookPage>,
  settings: NotebookSettings,
  title: string
): { filename: string; pageCount: number } {
  const { widthMm, heightMm } = computePageDimensionsMm(settings);
  const orient = widthMm > heightMm ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation: orient,
    unit: 'mm',
    format: [widthMm, heightMm],
    compress: true,
  });

  pages.forEach((p, idx) => {
    if (idx > 0) doc.addPage([widthMm, heightMm], orient);
    doc.addImage(p.dataUrl, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST');
  });

  const safeName =
    (title || 'handwritten-notes')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) || 'handwritten-notes';
  const filename = `${safeName}-${pages.length}p.pdf`;
  doc.save(filename);
  return { filename, pageCount: pages.length };
}

/**
 * Prints rendered notebook pages safely using a hidden iframe (never calls window.open / window.alert).
 */
export function printNotebookPages(
  pages: ReadonlyArray<RenderedNotebookPage>,
  title: string
): void {
  if (typeof document === 'undefined' || pages.length === 0) return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('title', title || 'Print Handwritten Notes');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  const safeTitle = (title || 'Handwritten Notes').replace(/[<>&"]/g, '');
  const imgsHtml = pages
    .map(
      (p) =>
        `<div class="page"><img src="${p.dataUrl}" alt="Page ${p.pageNumber}" /></div>`
    )
    .join('');

  doc.open();
  doc.write(
    `<!doctype html><html><head><title>${safeTitle}</title><style>@page{margin:0}body{margin:0;background:#fff}.page{page-break-after:always;display:flex;justify-content:center;align-items:center}img{width:100%;height:auto;display:block}.page:last-child{page-break-after:auto}</style></head><body>${imgsHtml}</body></html>`
  );
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 350);
}

// Saved Handwritten Projects (localStorage, scoped per user UID)
function projectsKey(uid: string | null) {
  return `yourai_hw_studio_projects_${uid || 'guest'}`;
}

export function loadSavedProjects(uid: string | null): SavedHandwrittenProject[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(projectsKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjectLocally(
  uid: string | null,
  project: SavedHandwrittenProject
): SavedHandwrittenProject[] {
  const existing = loadSavedProjects(uid).filter((p) => p.id !== project.id);
  const next = [project, ...existing].slice(0, 30);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(projectsKey(uid), JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function deleteProjectLocally(
  uid: string | null,
  id: string
): SavedHandwrittenProject[] {
  const next = loadSavedProjects(uid).filter((p) => p.id !== id);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(projectsKey(uid), JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}
