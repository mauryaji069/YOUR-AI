import { TypographyMode } from '../types';

export const DEFAULT_TYPOGRAPHY_MODE: TypographyMode = 'student';

export function isValidTypographyMode(value: unknown): value is TypographyMode {
  return value === 'student' || value === 'bold' || value === 'normal';
}

export function normalizeTypographyMode(value: unknown): TypographyMode {
  return isValidTypographyMode(value) ? value : DEFAULT_TYPOGRAPHY_MODE;
}

export function getTypographyStorageKey(uid?: string | null): string {
  const safeUid = typeof uid === 'string' && uid.trim().length > 0 ? uid.trim() : 'guest';
  return `your_ai_typography_${safeUid}`;
}

export function loadTypographyMode(uid?: string | null): TypographyMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_TYPOGRAPHY_MODE;
    }
    const stored = window.localStorage.getItem(getTypographyStorageKey(uid));
    return normalizeTypographyMode(stored);
  } catch {
    return DEFAULT_TYPOGRAPHY_MODE;
  }
}

export function saveTypographyMode(mode: TypographyMode, uid?: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(getTypographyStorageKey(uid), normalizeTypographyMode(mode));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

/**
 * Smart auto-scroll check: returns true only when the user is close enough to the
 * bottom of the scroll container that following streaming tokens won't yank them
 * away from content they deliberately scrolled up to read.
 */
export function isNearScrollBottom(
  scrollHeight: number,
  scrollTop: number,
  clientHeight: number,
  thresholdPx: number = 140
): boolean {
  return scrollHeight - scrollTop - clientHeight <= thresholdPx;
}
