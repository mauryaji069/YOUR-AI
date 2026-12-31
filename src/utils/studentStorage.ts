import type { FlashcardDeck, StickyNote, StudyPlan } from '../types';

function safeKey(prefix: string, uid?: string | null): string {
  const safeUid = (uid || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return `${prefix}_${safeUid}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage quota exceeded or unavailable
  }
}

export function loadStickyNotes(uid?: string | null): StickyNote[] {
  const items = readJson<StickyNote[]>(safeKey('your_ai_sticky_notes', uid), []);
  return Array.isArray(items) ? items : [];
}

export function saveStickyNotes(notes: StickyNote[], uid?: string | null): void {
  writeJson(safeKey('your_ai_sticky_notes', uid), notes);
}

export function loadFlashcardDecks(uid?: string | null): FlashcardDeck[] {
  const items = readJson<FlashcardDeck[]>(safeKey('your_ai_flashcards', uid), []);
  return Array.isArray(items) ? items : [];
}

export function saveFlashcardDecks(decks: FlashcardDeck[], uid?: string | null): void {
  writeJson(safeKey('your_ai_flashcards', uid), decks);
}

export function loadStudyPlans(uid?: string | null): StudyPlan[] {
  const items = readJson<StudyPlan[]>(safeKey('your_ai_study_plans', uid), []);
  return Array.isArray(items) ? items : [];
}

export function saveStudyPlans(plans: StudyPlan[], uid?: string | null): void {
  writeJson(safeKey('your_ai_study_plans', uid), plans);
}
