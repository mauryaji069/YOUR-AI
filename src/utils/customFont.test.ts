import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCoverageWarningMessage,
  containsDevanagari,
  detectFontFormatFromBytes,
  getFontExtension,
  parseSfntCmapCodePoints,
} from './customFont.ts';
import {
  formatQuotaLabel,
  getLimitReachedMessage,
  MAX_DAILY_HANDWRITTEN_REQUESTS,
} from './usageLimiter.ts';

function buildMinimalTtfWithCmapFormat4(ranges: [number, number][]): ArrayBuffer {
  // Build a minimal valid SFNT/TTF containing only a 'cmap' table (format 4, Windows Unicode BMP)
  const segCount = ranges.length + 1; // + sentinel 0xFFFF
  const segCountX2 = segCount * 2;
  const endCodes = [...ranges.map((r) => r[1]), 0xffff];
  const startCodes = [...ranges.map((r) => r[0]), 0xffff];
  const idDeltas = [...ranges.map(() => 1), 1];
  const idRangeOffsets = new Array(segCount).fill(0);

  const subtableLength = 14 + segCount * 8 + 2; // + reservedPad
  const cmapLength = 4 + 8 + subtableLength;
  const cmapOffset = 12 + 16; // offset header (12) + 1 table record (16)
  const totalLen = cmapOffset + cmapLength;

  const buf = new ArrayBuffer(totalLen);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  // SFNT version 0x00010000 (TrueType)
  view.setUint32(0, 0x00010000, false);
  view.setUint16(4, 1, false); // numTables

  // Table record: 'cmap'
  bytes[12] = 'c'.charCodeAt(0);
  bytes[13] = 'm'.charCodeAt(0);
  bytes[14] = 'a'.charCodeAt(0);
  bytes[15] = 'p'.charCodeAt(0);
  view.setUint32(20, cmapOffset, false);
  view.setUint32(24, cmapLength, false);

  // cmap header
  view.setUint16(cmapOffset, 0, false); // version
  view.setUint16(cmapOffset + 2, 1, false); // numTables

  // Encoding record: platform 3 (Windows), encoding 1 (Unicode BMP)
  view.setUint16(cmapOffset + 4, 3, false);
  view.setUint16(cmapOffset + 6, 1, false);
  view.setUint32(cmapOffset + 8, 12, false); // subtable offset relative to cmapOffset

  const sub = cmapOffset + 12;
  view.setUint16(sub, 4, false); // format 4
  view.setUint16(sub + 2, subtableLength, false);
  view.setUint16(sub + 6, segCountX2, false);

  const endBase = sub + 14;
  const startBase = endBase + segCountX2 + 2;
  const deltaBase = startBase + segCountX2;
  const rangeBase = deltaBase + segCountX2;

  for (let i = 0; i < segCount; i++) {
    view.setUint16(endBase + i * 2, endCodes[i], false);
    view.setUint16(startBase + i * 2, startCodes[i], false);
    view.setInt16(deltaBase + i * 2, idDeltas[i], false);
    view.setUint16(rangeBase + i * 2, idRangeOffsets[i], false);
  }
  return buf;
}

test('getFontExtension accepts only ttf, otf, woff, woff2', () => {
  assert.equal(getFontExtension('MyHandwriting.TTF'), 'ttf');
  assert.equal(getFontExtension('script.otf'), 'otf');
  assert.equal(getFontExtension('notes.woff'), 'woff');
  assert.equal(getFontExtension('notes.woff2'), 'woff2');
  assert.equal(getFontExtension('evil.exe'), null);
  assert.equal(getFontExtension('script.js'), null);
  assert.equal(getFontExtension('noext'), null);
});

test('detectFontFormatFromBytes checks real font magic bytes', () => {
  assert.equal(detectFontFormatFromBytes(new Uint8Array([0x00, 0x01, 0x00, 0x00])), 'ttf');
  assert.equal(detectFontFormatFromBytes(new Uint8Array([0x4f, 0x54, 0x54, 0x4f])), 'otf');
  assert.equal(detectFontFormatFromBytes(new Uint8Array([0x77, 0x4f, 0x46, 0x46])), 'woff');
  assert.equal(detectFontFormatFromBytes(new Uint8Array([0x77, 0x4f, 0x46, 0x32])), 'woff2');
  assert.equal(detectFontFormatFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null); // PNG
});

test('parseSfntCmapCodePoints detects Latin-only vs Hindi+Latin fonts deterministically', () => {
  const latinOnlyBuf = buildMinimalTtfWithCmapFormat4([
    [0x0030, 0x0039], // digits
    [0x0041, 0x005a], // A-Z
    [0x0061, 0x007a], // a-z
  ]);
  const hasLatinOnly = parseSfntCmapCodePoints(latinOnlyBuf);
  assert.ok(hasLatinOnly);
  assert.equal(hasLatinOnly(0x0041), true); // 'A'
  assert.equal(hasLatinOnly(0x0915), false); // 'क'

  const bilingualBuf = buildMinimalTtfWithCmapFormat4([
    [0x0030, 0x0039],
    [0x0041, 0x007a],
    [0x0905, 0x093f], // Devanagari block
  ]);
  const hasBilingual = parseSfntCmapCodePoints(bilingualBuf);
  assert.ok(hasBilingual);
  assert.equal(hasBilingual(0x0041), true);
  assert.equal(hasBilingual(0x0915), true);
});

test('buildCoverageWarningMessage warns clearly instead of silently substituting', () => {
  const warnHi = buildCoverageWarningMessage(
    { latin: true, devanagari: false, digits: true, method: 'cmap', missingScripts: ['hi'], checkedAt: 0 },
    'hi',
    'MyEnglishHand.ttf'
  );
  assert.ok(warnHi && warnHi.includes('MyEnglishHand.ttf') && warnHi.includes('Hindi'));

  const okEn = buildCoverageWarningMessage(
    { latin: true, devanagari: false, digits: true, method: 'cmap', missingScripts: ['hi'], checkedAt: 0 },
    'en',
    'MyEnglishHand.ttf'
  );
  assert.equal(okEn, null);
  assert.equal(containsDevanagari('प्रकाश संश्लेषण'), true);
  assert.equal(containsDevanagari('Photosynthesis'), false);
});

test('handwritten daily request quota uses 10 requests/day wording', () => {
  assert.equal(MAX_DAILY_HANDWRITTEN_REQUESTS, 10);
  assert.equal(formatQuotaLabel(10, 10, false, 'request'), '10/10 Requests Today');
  assert.equal(formatQuotaLabel(0, 10, false, 'request'), '0/10 Requests Today');
  assert.equal(
    getLimitReachedMessage(10, 'Asia/Kolkata', 'request'),
    "You have reached today's limit of 10 handwritten notes requests. Your limit resets tomorrow (Asia/Kolkata)."
  );
});
