import JSZip from 'jszip';

export type DocumentBlockType =
  | 'mainHeading'
  | 'chapterHeading'
  | 'subheading'
  | 'question'
  | 'answer'
  | 'definition'
  | 'formula'
  | 'paragraph'
  | 'note'
  | 'listItem';

export interface DocumentBlock {
  id: string;
  type: DocumentBlockType;
  text: string;
  label?: string; // optional prefix like "Q1." or "Ans." or "Note:"
  highlight?: boolean;
}

export interface InlineRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  highlight: boolean;
}

export type DocModeType = 'notes' | 'assignment' | 'qa' | 'project';

export interface NotebookDocument {
  id: string;
  title: string;
  subject: string;
  docType: DocModeType;
  blocks: DocumentBlock[];
  rawText: string;
  updatedAt: number;
}

/**
 * Parses mixed inline formatting inside a single paragraph/line:
 *   **bold**, *italic*, __underline__, ==highlight==
 * Preserves all user characters accurately without stripping Devanagari or math symbols.
 */
export function parseInlineRuns(input: string): InlineRun[] {
  if (!input) return [];
  const runs: InlineRun[] = [];
  // Match tokens greedily in order of specificity
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|==[^=]+==|\*[^*\n]+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIdx) {
      runs.push({
        text: input.slice(lastIdx, match.index),
        bold: false,
        italic: false,
        underline: false,
        highlight: false,
      });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      runs.push({ text: token.slice(2, -2), bold: true, italic: false, underline: false, highlight: false });
    } else if (token.startsWith('__') && token.endsWith('__')) {
      runs.push({ text: token.slice(2, -2), bold: false, italic: false, underline: true, highlight: false });
    } else if (token.startsWith('==') && token.endsWith('==')) {
      runs.push({ text: token.slice(2, -2), bold: false, italic: false, underline: false, highlight: true });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      runs.push({ text: token.slice(1, -1), bold: false, italic: true, underline: false, highlight: false });
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < input.length) {
    runs.push({
      text: input.slice(lastIdx),
      bold: false,
      italic: false,
      underline: false,
      highlight: false,
    });
  }

  return runs;
}

export function stripInlineMarkers(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1');
}

export function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

let blockCounter = 0;
function makeBlockId(): string {
  blockCounter += 1;
  return `blk_${Date.now().toString(36)}_${blockCounter}`;
}

/**
 * Deterministically organizes raw/imported/edited text into typed notebook blocks
 * while preserving every word and fact exactly as written by the user.
 */
export function parseRawTextToBlocks(rawText: string, fallbackTitle?: string): DocumentBlock[] {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const blocks: DocumentBlock[] = [];
  let seenMainHeading = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('# ')) {
      seenMainHeading = true;
      blocks.push({ id: makeBlockId(), type: 'mainHeading', text: trimmed.slice(2).trim() });
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ id: makeBlockId(), type: 'chapterHeading', text: trimmed.slice(3).trim() });
      continue;
    }
    if (trimmed.startsWith('### ')) {
      blocks.push({ id: makeBlockId(), type: 'subheading', text: trimmed.slice(4).trim() });
      continue;
    }

    // Chapter heading pattern (English & Hindi)
    if (/^(chapter|unit|lesson|section|अध्याय|इकाई|पाठ)\s+[\dIVXLCDM]+[:.\s-]/i.test(trimmed)) {
      blocks.push({ id: makeBlockId(), type: 'chapterHeading', text: trimmed });
      continue;
    }

    // Questions (English & Hindi)
    const qMatch = trimmed.match(/^(Q\.?\s*\d+[:.)]|Question\s*\d+[:.)]|Q[:.]|प्रश्न\s*\d*[:.)]?)\s*(.+)$/i);
    if (qMatch) {
      blocks.push({
        id: makeBlockId(),
        type: 'question',
        label: qMatch[1].trim(),
        text: qMatch[2].trim(),
      });
      continue;
    }

    // Answers (English & Hindi)
    const aMatch = trimmed.match(/^(Ans\.?[:.)]|Answer[:.)]|A[:.]|उत्तर\s*\d*[:.)]?)\s*(.+)$/i);
    if (aMatch) {
      blocks.push({
        id: makeBlockId(),
        type: 'answer',
        label: aMatch[1].trim(),
        text: aMatch[2].trim(),
      });
      continue;
    }

    // Definitions
    const defMatch = trimmed.match(/^(Definition|Def\.|परिभाषा)[:\s-]+(.+)$/i);
    if (defMatch) {
      blocks.push({
        id: makeBlockId(),
        type: 'definition',
        label: `${defMatch[1]}:`,
        text: defMatch[2].trim(),
      });
      continue;
    }

    // Formulas
    const formMatch = trimmed.match(/^(Formula|Equation|सूत्र)[:\s-]+(.+)$/i);
    if (formMatch) {
      blocks.push({
        id: makeBlockId(),
        type: 'formula',
        label: `${formMatch[1]}:`,
        text: formMatch[2].trim(),
      });
      continue;
    }

    // Highlighted Notes / Key Takeaways
    const noteMatch = trimmed.match(/^(Note|Important|Tip|Remember|Key Point|मुख्य बिंदु|नोट)[:\s-]+(.+)$/i);
    if (noteMatch) {
      blocks.push({
        id: makeBlockId(),
        type: 'note',
        label: `${noteMatch[1]}:`,
        text: noteMatch[2].trim(),
        highlight: true,
      });
      continue;
    }

    // Bulleted or numbered list items
    const listMatch = trimmed.match(/^([-*•]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      blocks.push({
        id: makeBlockId(),
        type: 'listItem',
        label: listMatch[1] === '-' || listMatch[1] === '*' ? '•' : listMatch[1],
        text: listMatch[2].trim(),
      });
      continue;
    }

    // Treat a short first line as main heading if none yet
    if (!seenMainHeading && trimmed.length <= 72 && blocks.length === 0 && !/[.।?!]$/.test(trimmed)) {
      seenMainHeading = true;
      blocks.push({ id: makeBlockId(), type: 'mainHeading', text: trimmed });
      continue;
    }

    blocks.push({ id: makeBlockId(), type: 'paragraph', text: trimmed });
  }

  if (!seenMainHeading && fallbackTitle?.trim() && blocks.length > 0 && blocks[0].type !== 'mainHeading') {
    blocks.unshift({ id: makeBlockId(), type: 'mainHeading', text: fallbackTitle.trim() });
  }

  return blocks;
}

export function blocksToEditableText(blocks: ReadonlyArray<DocumentBlock>): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'mainHeading':
          return `# ${b.text}`;
        case 'chapterHeading':
          return `## ${b.text}`;
        case 'subheading':
          return `### ${b.text}`;
        case 'question':
          return `${b.label || 'Q:'} ${b.text}`;
        case 'answer':
          return `${b.label || 'Ans:'} ${b.text}`;
        case 'definition':
          return `${b.label || 'Definition:'} ${b.text}`;
        case 'formula':
          return `${b.label || 'Formula:'} ${b.text}`;
        case 'note':
          return `${b.label || 'Note:'} ${b.text}`;
        case 'listItem':
          return `${b.label || '•'} ${b.text}`;
        default:
          return b.text;
      }
    })
    .join('\n\n');
}

/**
 * Extracts readable paragraphs from an uploaded .docx file purely client-side using JSZip.
 */
export async function extractTextFromDocx(arrayBuffer: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('This DOCX file does not contain a readable document.xml body.');
  }
  const xmlText = await docFile.async('string');

  // Parse XML safely using DOMParser when in browser, fallback regex in Node tests
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const xml = parser.parseFromString(xmlText, 'application/xml');
    const paragraphs = Array.from(xml.getElementsByTagName('w:p'));
    const lines: string[] = [];
    for (const p of paragraphs) {
      const texts = Array.from(p.getElementsByTagName('w:t')).map((n) => n.textContent || '');
      const joined = texts.join('').trim();
      if (joined) lines.push(joined);
    }
    return lines.join('\n\n');
  }

  return xmlText
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const SAMPLE_STARTER_TEXT = `# Photosynthesis — Complete Notes

## Chapter 1: Introduction
Photosynthesis is the biological process by which ==green plants, algae, and some bacteria== convert light energy into **chemical energy** stored in glucose.

Definition: Photosynthesis is the synthesis of organic food (glucose) using sunlight, carbon dioxide, and water inside chloroplasts containing chlorophyll.

Formula: 6CO₂ + 6H₂O + Sunlight → C₆H₁₂O₆ + 6O₂

### Key Requirements
• **Sunlight** — Primary energy source absorbed by chlorophyll
• **Chlorophyll** — Green pigment present inside thylakoid membranes
• **Carbon Dioxide** — Enters leaves through tiny pores called __stomata__
• **Water** — Absorbed by roots and transported via xylem vessels

Note: Oxygen released during photosynthesis comes from the photolysis (splitting) of water molecules, not from carbon dioxide.

Q1. What are the two main stages of photosynthesis?
Ans: The two main stages are the **Light-dependent reactions** (occurring in thylakoid membranes, producing ATP and NADPH) and the **Calvin Cycle / Light-independent reactions** (occurring in the stroma, fixing CO₂ into glucose).

Q2. Why do leaves appear green?
Ans: Chlorophyll absorbs red and blue wavelengths of visible light most strongly while reflecting green wavelengths, making leaves look green to our eyes.

Q3. Write the role of stomata in photosynthesis.
Ans: Stomata regulate the exchange of gases (intake of CO₂ and release of O₂) and control transpiration (water vapour loss) through guard cells.`;

export const SAMPLE_HINDI_TEXT = `# प्रकाश संश्लेषण (Photosynthesis)

## अध्याय 1: मुख्य परिचय
प्रकाश संश्लेषण वह प्रक्रिया है जिसमें **हरे पौधे** सूर्य के प्रकाश, कार्बन डाइऑक्साइड और जल की सहायता से अपना भोजन (ग्लूकोज़) बनाते हैं।

परिभाषा: क्लोरोफिल की उपस्थिति में सूर्य की ऊर्जा को रासायनिक ऊर्जा में बदलने की क्रिया को ==प्रकाश संश्लेषण== कहते हैं।

सूत्र: 6CO₂ + 6H₂O + सूर्य का प्रकाश → C₆H₁₂O₆ + 6O₂

नोट: इस प्रक्रिया में ऑक्सीजन गैस उप-उत्पाद के रूप में निकलती है जो सभी जीवों के श्वसन के लिए आवश्यक है।

प्रश्न 1: क्लोरोफिल कहाँ पाया जाता है?
उत्तर: क्लोरोफिल पौधों की हरी पत्तियों में स्थित क्लोरोप्लास्ट के भीतर पाया जाता है।

प्रश्न 2: रंध्र (Stomata) का क्या कार्य है?
उत्तर: रंध्र पत्तियों में गैसों (CO₂ और O₂) के आदान-प्रदान तथा वाष्पोत्सर्जन की क्रिया को नियंत्रित करते हैं।`;
