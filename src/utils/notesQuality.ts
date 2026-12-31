/**
 * Quality control & deduplication helpers for Handwritten Notes & Assignment Generator:
 * - Document-wide SVG diagram fingerprinting & deduplication
 * - Cross-page duplicate bullet/definition removal
 * - Teacher-style explanation, accuracy check, and short-source honesty prompt rules
 */

export interface QualityNotebookPage {
  pageNumber?: number;
  heading?: string;
  section?: string;
  diagramLabel?: string;
  diagramSvg?: string;
  lines?: string[];
  bullets?: string[];
  [key: string]: unknown;
}

/**
 * Produces a normalized structural fingerprint for an SVG diagram so
 * identical or trivially tweaked duplicate diagrams (e.g. only whitespace or fill case)
 * are detected reliably across pages and generation chunks.
 */
export function fingerprintDiagramSvg(svg: string | undefined | null): string {
  if (!svg || typeof svg !== 'string') return '';
  const trimmed = svg.trim();
  if (!trimmed) return '';
  const stripped = trimmed
    .toLowerCase()
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+\bid="[^"]*"/g, '')
    .replace(/\s+data-[a-z0-9_-]+="[^"]*"/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*>/g, '>')
    .replace(/>\s+</g, '><')
    .trim();

  // Combine normalized text labels + primitive geometry tokens for near-duplicate resistance
  const textLabels = Array.from(stripped.matchAll(/<text[^>]*>([^<]+)<\/text>/g))
    .map((m) => m[1].trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .sort()
    .join('|');

  // Lightweight deterministic FNV-1a 32-bit hash of structure
  let hash = 0x811c9dc5;
  for (let i = 0; i < stripped.length; i++) {
    hash ^= stripped.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return textLabels ? `svg:${hex}:${textLabels.slice(0, 120)}` : `svg:${hex}`;
}

function normalizeTextKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/^[-*•–—\d.)\s]+/, '')
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Removes repeated SVG diagrams and repeated diagram labels across a full notebook document,
 * ensuring every unique visual appears at most once.
 */
export function dedupeNotebookDiagrams<T extends QualityNotebookPage>(
  pages: T[],
  existingFingerprints?: Set<string>,
  existingLabels?: Set<string>
): { pages: T[]; removedCount: number; seenFingerprints: Set<string>; seenLabels: Set<string> } {
  const seenFingerprints = new Set<string>(existingFingerprints || []);
  const seenLabels = new Set<string>(existingLabels || []);
  let removedCount = 0;

  const nextPages = pages.map((page) => {
    const rawSvg = typeof page.diagramSvg === 'string' ? page.diagramSvg.trim() : '';
    if (!rawSvg) return page;

    const fp = fingerprintDiagramSvg(rawSvg);
    const labelKey =
      typeof page.diagramLabel === 'string' ? normalizeTextKey(page.diagramLabel) : '';

    // Also compare text-only signature (part after 2nd colon) to catch redrawn same diagram
    const labelSignature = fp.includes(':', 4) ? fp.slice(fp.indexOf(':', 4) + 1) : '';

    const isDuplicate =
      (fp && seenFingerprints.has(fp)) ||
      (labelSignature.length >= 12 && seenFingerprints.has(`lbl:${labelSignature}`)) ||
      (labelKey.length >= 6 && seenLabels.has(labelKey));

    if (isDuplicate) {
      removedCount += 1;
      return {
        ...page,
        diagramSvg: '',
        diagramLabel: '',
      };
    }

    if (fp) seenFingerprints.add(fp);
    if (labelSignature.length >= 12) seenFingerprints.add(`lbl:${labelSignature}`);
    if (labelKey.length >= 6) seenLabels.add(labelKey);
    return page;
  });

  return { pages: nextPages, removedCount, seenFingerprints, seenLabels };
}

/**
 * Removes exact/near-exact repeated bullet or explanatory lines across pages
 * while preserving short structural labels (e.g. "Step 1", "Formula:", "Example:").
 */
export function dedupeNotebookBullets<T extends QualityNotebookPage>(
  pages: T[],
  existingKeys?: Set<string>
): { pages: T[]; removedCount: number; seenKeys: Set<string> } {
  const seenKeys = new Set<string>(existingKeys || []);
  let removedCount = 0;

  const cleanList = (items: unknown): string[] => {
    if (!Array.isArray(items)) return [];
    const out: string[] = [];
    for (const raw of items) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = normalizeTextKey(trimmed);
      // Only deduplicate substantive sentences/bullets so short labels like "Key Points" stay intact
      if (key.length >= 28) {
        if (seenKeys.has(key)) {
          removedCount += 1;
          continue;
        }
        seenKeys.add(key);
      }
      out.push(trimmed);
    }
    return out;
  };

  const nextPages = pages.map((page) => {
    let changed = false;
    const updated: Record<string, unknown> = { ...page };

    if (Array.isArray(page.lines)) {
      const cleaned = cleanList(page.lines);
      if (cleaned.length !== page.lines.length) {
        updated.lines = cleaned;
        changed = true;
      }
    }
    if (Array.isArray(page.bullets)) {
      const cleaned = cleanList(page.bullets);
      if (cleaned.length !== page.bullets.length) {
        updated.bullets = cleaned;
        changed = true;
      }
    }
    return (changed ? updated : page) as T;
  });

  return { pages: nextPages, removedCount, seenKeys };
}

/**
 * Shared prompt rules ensuring teacher-style clarity, unique diagrams,
 * intelligent page distribution, accuracy checks, and honest short-source handling.
 */
export function buildTeacherStyleNoteRules(): string {
  return [
    'TEACHER-STYLE QUALITY & ACCURACY RULES:',
    '1. Write like a clear, patient personal teacher explaining concepts to a beginner — simple words first, step-by-step logic, relatable examples, zero fluff or filler.',
    '2. ZERO REPEATED DIAGRAMS OR IMAGES: Never repeat the same SVG diagram, flowchart, cycle, or diagram label on multiple pages. Only draw a diagram when it directly clarifies that specific page\'s unique concept.',
    '3. INTELLIGENT PAGE DISTRIBUTION: Spread subtopics evenly across the requested page count (1 to 20 pages) so each page covers a distinct idea without padding or copy-pasting previous definitions.',
    '4. ACCURACY, SPELLING & FORMULA CHECK: Double-check every spelling, scientific term, date, unit, equation, and mathematical symbol before writing it.',
    '5. HONEST SOURCE LIMITATION: If the user\'s pasted notes or source material is very short for the requested page count, clearly add a brief note on the first or last page stating that the source was concise and clearly distinguish core source points from helpful teacher explanations/examples.',
  ].join('\n');
}
