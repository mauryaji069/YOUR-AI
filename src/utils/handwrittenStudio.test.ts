import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  buildGoogleFontsStylesheetUrl,
  filterFonts,
  FONT_CATEGORIES,
  GOOGLE_HANDWRITING_FONTS,
} from './fontLibrary';
import {
  computePageDimensionsMm,
  computePageDimensionsPx,
  DEFAULT_INK_COLORS,
  INK_COLOR_PRESETS,
  INK_ROLE_LABELS,
  NOTEBOOK_TEMPLATES,
} from './notebookTemplates';
import {
  blocksToEditableText,
  extractTextFromDocx,
  hasDevanagari,
  parseInlineRuns,
  parseRawTextToBlocks,
} from './documentBlocks';
import { paginateLayoutLines, type LayoutLine } from './handwrittenEngine';

test('Google Fonts Handwriting Library contains all 157 official families with OFL/Apache licensing', () => {
  assert.equal(GOOGLE_HANDWRITING_FONTS.length, 157);
  const uniqueFamilies = new Set(GOOGLE_HANDWRITING_FONTS.map((f) => f.family));
  assert.equal(uniqueFamilies.size, 157);

  const oflCount = GOOGLE_HANDWRITING_FONTS.filter((f) => f.license === 'OFL-1.1').length;
  const apacheCount = GOOGLE_HANDWRITING_FONTS.filter((f) => f.license === 'Apache-2.0').length;
  assert.equal(oflCount, 141);
  assert.equal(apacheCount, 16);

  // Every required category is represented
  assert.equal(FONT_CATEGORIES.length, 9);
  for (const cat of FONT_CATEGORIES) {
    const matches = filterFonts(GOOGLE_HANDWRITING_FONTS, '', cat, false);
    assert.ok(matches.length > 0, `Expected fonts in category: ${cat}`);
  }

  // Official Google Fonts CSS URL uses valid family name encoding
  assert.equal(
    buildGoogleFontsStylesheetUrl('Dancing Script'),
    'https://fonts.googleapis.com/css2?family=Dancing+Script&display=swap'
  );
});

test('Devanagari / Hindi verification is honest and only marks verified fonts', () => {
  const hindiFonts = filterFonts(GOOGLE_HANDWRITING_FONTS, '', 'All', true).map((f) => f.family);
  assert.deepEqual(hindiFonts.sort(), ['Amita', 'Dekko', 'Kalam']);
});

test('Notebook Template Gallery contains at least 50 unique designs', () => {
  assert.ok(NOTEBOOK_TEMPLATES.length >= 50);
  const ids = new Set(NOTEBOOK_TEMPLATES.map((t) => t.id));
  const names = new Set(NOTEBOOK_TEMPLATES.map((t) => t.name));
  assert.equal(ids.size, NOTEBOOK_TEMPLATES.length);
  assert.equal(names.size, NOTEBOOK_TEMPLATES.length);
});

test('Ink selection provides >= 20 colors and 8 independent roles', () => {
  assert.ok(INK_COLOR_PRESETS.length >= 20);
  assert.equal(INK_ROLE_LABELS.length, 8);
  for (const role of INK_ROLE_LABELS) {
    assert.match(DEFAULT_INK_COLORS[role.key], /^#[0-9A-Fa-f]{6}$/);
  }
});

test('Page geometry computes exact mm and aspect-matched canvas pixels for A4/A5/Letter/Custom', () => {
  assert.deepEqual(
    computePageDimensionsMm({ paperSize: 'A4', customWidthMm: 210, customHeightMm: 297, orientation: 'portrait' }),
    { widthMm: 210, heightMm: 297 }
  );
  assert.deepEqual(
    computePageDimensionsMm({ paperSize: 'A4', customWidthMm: 210, customHeightMm: 297, orientation: 'landscape' }),
    { widthMm: 297, heightMm: 210 }
  );
  assert.deepEqual(
    computePageDimensionsMm({ paperSize: 'A5', customWidthMm: 148, customHeightMm: 210, orientation: 'portrait' }),
    { widthMm: 148, heightMm: 210 }
  );
  assert.deepEqual(
    computePageDimensionsMm({ paperSize: 'Custom', customWidthMm: 180, customHeightMm: 240, orientation: 'portrait' }),
    { widthMm: 180, heightMm: 240 }
  );
  const pxLand = computePageDimensionsPx({ paperSize: 'Letter', customWidthMm: 215.9, customHeightMm: 279.4, orientation: 'landscape' });
  assert.ok(pxLand.width > pxLand.height);
});

test('Inline formatting parser preserves mixed bold, italic, underline, and highlight spans', () => {
  const runs = parseInlineRuns('Plants use **sunlight**, *water*, __stomata__, and ==chlorophyll== daily.');
  assert.equal(runs.some((r) => r.bold && r.text === 'sunlight'), true);
  assert.equal(runs.some((r) => r.italic && r.text === 'water'), true);
  assert.equal(runs.some((r) => r.underline && r.text === 'stomata'), true);
  assert.equal(runs.some((r) => r.highlight && r.text === 'chlorophyll'), true);
  assert.equal(runs.map((r) => r.text).join(''), 'Plants use sunlight, water, stomata, and chlorophyll daily.');
});

test('Raw text organizer detects headings, Q&A, formulas, definitions, notes, and Hindi script accurately', () => {
  const sample = `# प्रकाश संश्लेषण
## अध्याय 1: परिचय
Definition: Making food using sunlight.
Formula: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂
Note: Oxygen is released.
प्रश्न 1: क्लोरोफिल कहाँ पाया जाता है?
उत्तर: हरी पत्तियों के क्लोरोप्लास्ट में।`;

  const blocks = parseRawTextToBlocks(sample);
  assert.equal(blocks[0].type, 'mainHeading');
  assert.equal(blocks[1].type, 'chapterHeading');
  assert.equal(blocks[2].type, 'definition');
  assert.equal(blocks[3].type, 'formula');
  assert.equal(blocks[4].type, 'note');
  assert.equal(blocks[5].type, 'question');
  assert.equal(blocks[6].type, 'answer');
  assert.equal(hasDevanagari(blocks[0].text), true);
  assert.ok(blocksToEditableText(blocks).includes('प्रश्न 1:'));
});

test('DOCX XML extractor reads paragraphs cleanly via JSZip', async () => {
  const zip = new JSZip();
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8"?><w:document><w:body><w:p><w:r><w:t>Chapter 1: Cell Biology</w:t></w:r></w:p><w:p><w:r><w:t>Mitochondria is the powerhouse of the cell.</w:t></w:r></w:p></w:body></w:document>`
  );
  const buf = await zip.generateAsync({ type: 'arraybuffer' });
  const text = await extractTextFromDocx(buf);
  assert.match(text, /Chapter 1: Cell Biology/);
  assert.match(text, /Mitochondria is the powerhouse/);
});

test('Dynamic pagination engine splits long documents across unlimited pages without stranding headings', () => {
  const lines: LayoutLine[] = [];
  for (let i = 0; i < 60; i++) {
    lines.push({
      blockId: `blk_${i}`,
      blockType: i % 10 === 0 ? 'chapterHeading' : 'paragraph',
      spans: [],
      xOffset: 0,
      lineHeight: 42,
      spaceBefore: i % 10 === 0 ? 12 : 0,
      spaceAfter: 8,
      isFirstLineOfBlock: true,
      isLastLineOfBlock: true,
    });
  }
  const pages = paginateLayoutLines(lines, 100, 500);
  assert.ok(pages.length >= 6, `Expected >= 6 dynamic pages, got ${pages.length}`);
  assert.equal(pages[0].totalPages, pages.length);

  // Ensure no page ends with an orphaned chapterHeading
  for (let p = 0; p < pages.length - 1; p++) {
    const last = pages[p].lines[pages[p].lines.length - 1];
    assert.notEqual(last.blockType, 'chapterHeading', `Page ${p + 1} stranded a heading`);
  }
});
