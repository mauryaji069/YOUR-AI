// Pure helper logic for exact study-material counts, deduplication,
// multi-page batching, document pagination, and completeness checks.

import type { GeneratedMcqItem, GeneratedStickyCard } from './videoParser';
import type { GeneratedPaperSection } from './studyCatalog';

export interface SimpleFlashcard {
  id: string;
  front: string;
  back: string;
}

export interface PageBatch {
  index: number;
  startPage: number;
  endPage: number;
  count: number;
  totalBatches: number;
  totalPages: number;
}

export function hasDevanagariScript(text: string): boolean {
  return /[\u0900-\u097F]/.test(String(text || ''));
}

export function normalizeDedupeKey(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function dedupeStickyCards(
  cards: GeneratedStickyCard[],
  targetCount?: number
): GeneratedStickyCard[] {
  const seen = new Set<string>();
  const result: GeneratedStickyCard[] = [];
  for (const card of cards) {
    const title = String(card.title || '').trim();
    const content = String(card.content || '').trim();
    if (!title || !content) continue;
    const key = `${normalizeDedupeKey(title)}::${normalizeDedupeKey(content).slice(0, 60)}`;
    const contentOnly = normalizeDedupeKey(content).slice(0, 80);
    if (seen.has(key) || (contentOnly.length > 20 && seen.has(contentOnly))) continue;
    seen.add(key);
    if (contentOnly.length > 20) seen.add(contentOnly);
    result.push({
      ...card,
      title,
      content,
    });
    if (targetCount && result.length >= targetCount) break;
  }
  return result;
}

export function dedupeMcqItems(
  items: GeneratedMcqItem[],
  targetCount?: number
): GeneratedMcqItem[] {
  const seen = new Set<string>();
  const result: GeneratedMcqItem[] = [];
  for (const item of items) {
    const question = String(item.question || '').trim();
    if (!question) continue;
    const qKey = normalizeDedupeKey(question);
    if (qKey.length < 6 || seen.has(qKey)) continue;
    const cleanOpts = (item.options || [])
      .map((o) => String(o || '').trim())
      .filter(Boolean);
    if (cleanOpts.length < 4) continue;
    const uniqueOpts: string[] = [];
    const optSeen = new Set<string>();
    for (const opt of cleanOpts) {
      const ok = normalizeDedupeKey(opt);
      if (!optSeen.has(ok)) {
        optSeen.add(ok);
        uniqueOpts.push(opt);
      }
    }
    if (uniqueOpts.length < 4) continue;
    const fourOpts = uniqueOpts.slice(0, 4);
    const ci = Number.isFinite(Number(item.correctIndex))
      ? Math.max(0, Math.min(3, Math.floor(Number(item.correctIndex))))
      : 0;
    seen.add(qKey);
    result.push({
      ...item,
      question,
      options: fourOpts,
      correctIndex: ci,
      explanation: String(item.explanation || '').trim(),
    });
    if (targetCount && result.length >= targetCount) break;
  }
  return result;
}

export function dedupeFlashcards(
  cards: SimpleFlashcard[],
  targetCount?: number
): SimpleFlashcard[] {
  const seen = new Set<string>();
  const result: SimpleFlashcard[] = [];
  for (const card of cards) {
    const front = String(card.front || '').trim();
    const back = String(card.back || '').trim();
    if (!front || !back) continue;
    const key = normalizeDedupeKey(front);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({ ...card, front, back });
    if (targetCount && result.length >= targetCount) break;
  }
  return result;
}

export function buildPageBatches(totalPages: number, maxPerBatch = 5): PageBatch[] {
  const safeTotal = Math.max(1, Math.min(20, Math.round(totalPages || 1)));
  const safeStep = Math.max(1, Math.min(10, Math.round(maxPerBatch || 5)));
  const batches: Array<{ startPage: number; endPage: number }> = [];
  for (let start = 1; start <= safeTotal; start += safeStep) {
    batches.push({ startPage: start, endPage: Math.min(safeTotal, start + safeStep - 1) });
  }
  return batches.map((b, idx) => ({
    index: idx,
    startPage: b.startPage,
    endPage: b.endPage,
    count: b.endPage - b.startPage + 1,
    totalBatches: batches.length,
    totalPages: safeTotal,
  }));
}

export function isExplicitPageBreakLine(line: string): boolean {
  const trimmed = line.trim();
  return /^---\s*page\s*\d*\s*---$/i.test(trimmed) || trimmed === '---PAGE---';
}

export function splitIntoDocumentPages(
  text: string,
  options?: { linesPerPage?: number }
): string[][] {
  const rawLines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const hasExplicit = rawLines.some(isExplicitPageBreakLine);

  if (hasExplicit) {
    const result: string[][] = [];
    let current: string[] = [];
    for (const line of rawLines) {
      if (isExplicitPageBreakLine(line)) {
        if (current.some((x) => x.trim())) result.push(current);
        current = [];
      } else {
        current.push(line);
      }
    }
    if (current.some((x) => x.trim())) result.push(current);
    return result.length > 0 ? result : [rawLines];
  }

  const linesPerPage = Math.max(12, Math.min(40, options?.linesPerPage ?? 24));
  const pages: string[][] = [];
  let current: string[] = [];

  for (const line of rawLines) {
    if (
      current.length >= linesPerPage &&
      (!line.trim() || /^#{1,3}\s+/.test(line.trim()))
    ) {
      pages.push(current);
      current = [];
    }
    current.push(line);
    if (current.length >= linesPerPage + 8) {
      pages.push(current);
      current = [];
    }
  }
  if (current.some((x) => x.trim())) pages.push(current);
  return pages.length > 0 ? pages : [rawLines];
}

export function countTotalPaperQuestions(sections: GeneratedPaperSection[]): number {
  return sections.reduce((sum, sec) => sum + (sec.questions?.length ?? 0), 0);
}

export function countTotalPaperMarks(sections: GeneratedPaperSection[]): number {
  return sections.reduce(
    (sum, sec) =>
      sum +
      (sec.questions ?? []).reduce(
        (s, q) => s + (Number(q.marks) || Number(sec.marksEach) || 0),
        0
      ),
    0
  );
}

export function isPlaceholderQuestion(text: string): boolean {
  const s = String(text || '').trim();
  if (!s) return true;
  return /^explain key concept \d+ from this (topic|lecture)/i.test(s);
}
