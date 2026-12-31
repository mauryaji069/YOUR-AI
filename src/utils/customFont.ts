import type { FontCoverageReport } from '../types.ts';

export const ALLOWED_FONT_EXTENSIONS = new Set(['ttf', 'otf', 'woff', 'woff2']);
export const MAX_FONT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const FONT_MIME_BY_EXT: Record<'ttf' | 'otf' | 'woff' | 'woff2', string> = {
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
};

const LATIN_SAMPLES = [0x41, 0x42, 0x43, 0x61, 0x62, 0x65, 0x6f, 0x73]; // A B C a b e o s
const DIGIT_SAMPLES = [0x30, 0x31, 0x32, 0x35, 0x39]; // 0 1 2 5 9
const DEVANAGARI_SAMPLES = [0x0915, 0x0916, 0x0917, 0x092e, 0x0905, 0x0906, 0x093e]; // क ख ग म अ आ ा

export function getFontExtension(filename: string): 'ttf' | 'otf' | 'woff' | 'woff2' | null {
  const lower = filename.trim().toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot < 0) return null;
  const ext = lower.slice(dot + 1);
  if (ext === 'ttf' || ext === 'otf' || ext === 'woff' || ext === 'woff2') {
    return ext;
  }
  return null;
}

/**
 * Validates raw font binary header bytes (magic numbers) to ensure uploaded files are real fonts.
 */
export function detectFontFormatFromBytes(bytes: Uint8Array): 'ttf' | 'otf' | 'woff' | 'woff2' | null {
  if (bytes.length < 4) return null;
  const b0 = bytes[0];
  const b1 = bytes[1];
  const b2 = bytes[2];
  const b3 = bytes[3];

  // TTF: 0x00010000 or 'true' (0x74727565)
  if ((b0 === 0x00 && b1 === 0x01 && b2 === 0x00 && b3 === 0x00) ||
      (b0 === 0x74 && b1 === 0x72 && b2 === 0x75 && b3 === 0x65)) {
    return 'ttf';
  }
  // OTF: 'OTTO' (0x4F54544F)
  if (b0 === 0x4f && b1 === 0x54 && b2 === 0x54 && b3 === 0x4f) {
    return 'otf';
  }
  // WOFF: 'wOFF' (0x774F4646)
  if (b0 === 0x77 && b1 === 0x4f && b2 === 0x46 && b3 === 0x46) {
    return 'woff';
  }
  // WOFF2: 'wOF2' (0x774F4632)
  if (b0 === 0x77 && b1 === 0x4f && b2 === 0x46 && b3 === 0x32) {
    return 'woff2';
  }
  return null;
}

/**
 * Parses OpenType/TrueType SFNT cmap table (formats 4 and 12) directly from raw bytes
 * to deterministically check which Unicode code points a font truly supports.
 * Returns null if the buffer is compressed (WOFF/WOFF2) or has an unsupported cmap format.
 */
export function parseSfntCmapCodePoints(buffer: ArrayBuffer): ((cp: number) => boolean) | null {
  const bytes = new Uint8Array(buffer);
  const fmt = detectFontFormatFromBytes(bytes);
  if (fmt !== 'ttf' && fmt !== 'otf') return null;
  if (bytes.length < 12) return null;

  const view = new DataView(buffer);
  const numTables = view.getUint16(4, false);
  if (12 + numTables * 16 > bytes.length) return null;

  let cmapOffset = 0;
  let cmapLength = 0;
  for (let i = 0; i < numTables; i++) {
    const entryOff = 12 + i * 16;
    const tag = String.fromCharCode(
      bytes[entryOff],
      bytes[entryOff + 1],
      bytes[entryOff + 2],
      bytes[entryOff + 3]
    );
    if (tag === 'cmap') {
      cmapOffset = view.getUint32(entryOff + 8, false);
      cmapLength = view.getUint32(entryOff + 12, false);
      break;
    }
  }
  if (!cmapOffset || cmapOffset + 4 > bytes.length || cmapOffset + cmapLength > bytes.length) {
    return null;
  }

  const numSubtables = view.getUint16(cmapOffset + 2, false);
  let format12Off = 0;
  let format4Off = 0;

  for (let i = 0; i < numSubtables; i++) {
    const recOff = cmapOffset + 4 + i * 8;
    if (recOff + 8 > bytes.length) break;
    const platformId = view.getUint16(recOff, false);
    const encodingId = view.getUint16(recOff + 2, false);
    const subOff = cmapOffset + view.getUint32(recOff + 4, false);
    if (subOff + 2 > bytes.length) continue;
    const subFormat = view.getUint16(subOff, false);

    // Prefer Unicode platform (0) or Windows Unicode (3,1 / 3,10)
    const isUnicode = platformId === 0 || (platformId === 3 && (encodingId === 1 || encodingId === 10));
    if (!isUnicode) continue;

    if (subFormat === 12 && !format12Off) {
      format12Off = subOff;
    } else if (subFormat === 4 && !format4Off) {
      format4Off = subOff;
    }
  }

  const ranges: { start: number; end: number; delta?: number; idRangeOff?: number; segIdx?: number; segOff?: number }[] = [];

  if (format12Off && format12Off + 16 <= bytes.length) {
    const numGroups = view.getUint32(format12Off + 12, false);
    const maxGroups = Math.min(numGroups, 50000);
    for (let g = 0; g < maxGroups; g++) {
      const goff = format12Off + 16 + g * 12;
      if (goff + 12 > bytes.length) break;
      const start = view.getUint32(goff, false);
      const end = view.getUint32(goff + 4, false);
      const startGlyphId = view.getUint32(goff + 8, false);
      if (startGlyphId >= 0) {
        ranges.push({ start, end });
      }
    }
    return (cp: number) => {
      for (const r of ranges) {
        if (cp >= r.start && cp <= r.end) return true;
        if (cp < r.start) return false;
      }
      return false;
    };
  }

  if (format4Off && format4Off + 14 <= bytes.length) {
    const segCountX2 = view.getUint16(format4Off + 6, false);
    const segCount = segCountX2 / 2;
    const endCodeBase = format4Off + 14;
    const startCodeBase = endCodeBase + segCountX2 + 2;
    const idDeltaBase = startCodeBase + segCountX2;
    const idRangeOffsetBase = idDeltaBase + segCountX2;
    if (idRangeOffsetBase + segCountX2 > bytes.length) return null;

    return (cp: number) => {
      if (cp > 0xffff) return false;
      for (let i = 0; i < segCount; i++) {
        const end = view.getUint16(endCodeBase + i * 2, false);
        if (cp > end) continue;
        const start = view.getUint16(startCodeBase + i * 2, false);
        if (cp < start) return false;
        const delta = view.getInt16(idDeltaBase + i * 2, false);
        const rangeOffsetPos = idRangeOffsetBase + i * 2;
        const rangeOffset = view.getUint16(rangeOffsetPos, false);
        if (rangeOffset === 0) {
          const glyphId = (cp + delta) & 0xffff;
          return glyphId !== 0;
        }
        const glyphIdxPos = rangeOffsetPos + rangeOffset + (cp - start) * 2;
        if (glyphIdxPos + 2 > bytes.length) return false;
        const glyphId = view.getUint16(glyphIdxPos, false);
        if (glyphId === 0) return false;
        return ((glyphId + delta) & 0xffff) !== 0;
      }
      return false;
    };
  }

  return null;
}

/**
 * Fallback glyph check for compressed WOFF/WOFF2 fonts by comparing rendered canvas pixels
 * against two distinct baseline fallback stacks.
 */
function canvasSupportsSampleText(familyName: string, sampleText: string): boolean {
  if (typeof document === 'undefined') return true;
  const size = 40;
  const w = 260;
  const h = 64;
  const renderMask = (fontSpec: string): Uint8ClampedArray | null => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, w, h);
    ctx.font = `400 ${size}px ${fontSpec}`;
    ctx.fillStyle = '#000';
    ctx.textBaseline = 'middle';
    ctx.fillText(sampleText, 8, h / 2);
    return ctx.getImageData(0, 0, w, h).data;
  };

  for (const fallback of ['"Courier New", monospace', '"Georgia", serif']) {
    const baseData = renderMask(fallback);
    const customData = renderMask(`"${familyName}", ${fallback}`);
    if (!baseData || !customData) return true;
    let diffPixels = 0;
    for (let i = 3; i < baseData.length; i += 4) {
      if (Math.abs(baseData[i] - customData[i]) > 20) {
        diffPixels++;
      }
    }
    if (diffPixels > 18) return true;
  }
  return false;
}

export function detectFontCoverageFromBuffer(
  buffer: ArrayBuffer,
  familyName?: string
): FontCoverageReport {
  const hasCp = parseSfntCmapCodePoints(buffer);

  if (hasCp) {
    const latin = LATIN_SAMPLES.filter(hasCp).length >= 6;
    const digits = DIGIT_SAMPLES.filter(hasCp).length >= 4;
    const devanagari = DEVANAGARI_SAMPLES.filter(hasCp).length >= 5;
    const missingScripts: ('en' | 'hi')[] = [];
    if (!latin) missingScripts.push('en');
    if (!devanagari) missingScripts.push('hi');
    return {
      latin,
      devanagari,
      digits,
      method: 'cmap',
      missingScripts,
      checkedAt: Date.now(),
    };
  }

  if (familyName && typeof document !== 'undefined') {
    const latin = canvasSupportsSampleText(familyName, 'AaBbEeOoSs');
    const digits = canvasSupportsSampleText(familyName, '0123456789');
    const devanagari = canvasSupportsSampleText(familyName, 'कखगमअआइ');
    const missingScripts: ('en' | 'hi')[] = [];
    if (!latin) missingScripts.push('en');
    if (!devanagari) missingScripts.push('hi');
    return {
      latin,
      devanagari,
      digits,
      method: 'canvas',
      missingScripts,
      checkedAt: Date.now(),
    };
  }

  return {
    latin: true,
    devanagari: false,
    digits: true,
    method: 'unavailable',
    missingScripts: [],
    checkedAt: Date.now(),
  };
}

const loadedFontCache = new Map<string, { familyName: string; coverage: FontCoverageReport }>();

/**
 * Fetches and registers a custom handwriting font into document.fonts so it renders identically
 * inside HTML5 Canvas PNG exports (not just CSS previews).
 */
export async function loadAndRegisterCustomFont(
  url: string,
  familyName: string,
  authHeaders: Record<string, string> = {}
): Promise<{ familyName: string; coverage: FontCoverageReport }> {
  const cacheKey = `${familyName}::${url}`;
  const existing = loadedFontCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const resp = await fetch(url, { headers: authHeaders, cache: 'no-store' });
  if (!resp.ok) {
    throw new Error('Could not load your uploaded handwriting font.');
  }
  const buffer = await resp.arrayBuffer();
  const face = new FontFace(familyName, buffer.slice(0));
  const loadedFace = await face.load();
  document.fonts.add(loadedFace);

  const coverage = detectFontCoverageFromBuffer(buffer, familyName);
  const entry = { familyName, coverage };
  loadedFontCache.set(cacheKey, entry);
  return entry;
}

export function clearCustomFontCache(): void {
  loadedFontCache.clear();
}

export function buildCoverageWarningMessage(
  coverage: FontCoverageReport,
  requestedLanguage: 'en' | 'hi',
  fontName: string
): string | null {
  if (requestedLanguage === 'hi' && !coverage.devanagari) {
    return `Your uploaded font "${fontName}" does not contain Hindi (Devanagari) characters. We will not silently switch to a different font. Upload a font that supports Hindi, switch notes language to English, or choose to continue with a fallback font below.`;
  }
  if (requestedLanguage === 'en' && !coverage.latin) {
    return `Your uploaded font "${fontName}" does not contain English (Latin) characters. We will not silently switch to a different font. Upload a font that supports English, switch notes language to Hindi, or choose to continue with a fallback font below.`;
  }
  return null;
}

export function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}
