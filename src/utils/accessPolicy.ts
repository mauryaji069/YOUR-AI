import type { StudentToolId } from '../types.ts';

export const DEFAULT_ADMIN_EMAIL = 'anandkumarmaurya0609011@gmail.com';

export interface AccessPolicy {
  studentToolsRequireLogin: boolean;
  handwrittenNotesReminderEnabled: boolean;
  handwrittenNotesReminderText: string;
  handwrittenNotesReminderTextHi: string;
  enforceImageDailyLimit: boolean;
  imageDailyLimit: number;
  resetTimeZone: string;
  freeFeaturesOpen: boolean;
  updatedAt: number;
  updatedBy: string;
}

export const DEFAULT_ACCESS_POLICY: AccessPolicy = {
  studentToolsRequireLogin: true,
  handwrittenNotesReminderEnabled: true,
  handwrittenNotesReminderText:
    'Generate 1 to 20 neat handwritten pages in a single request. Every successful request counts as 1 use (up to 10 requests/day). Failed requests never count.',
  handwrittenNotesReminderTextHi:
    'एक अनुरोध में 1 से 20 साफ़ हस्तलिखित पेज बनाएँ। हर सफल अनुरोध केवल 1 उपयोग गिना जाएगा (दिन में 10 अनुरोध तक)। विफल अनुरोध नहीं गिने जाते।',
  enforceImageDailyLimit: true,
  imageDailyLimit: 10,
  resetTimeZone: 'Asia/Kolkata',
  freeFeaturesOpen: true,
  updatedAt: 0,
  updatedBy: 'default',
};

export const LOGIN_GATED_STUDENT_TOOLS: ReadonlySet<StudentToolId> = new Set<StudentToolId>([
  'question-paper',
  'flashcards',
  'mindmap',
  'sticky-notes',
  'short-notes',
  'study-planner',
  'quiz',
]);

export function isValidTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== 'string' || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function isStudentToolLoginRequired(
  tool: StudentToolId,
  policy: Pick<AccessPolicy, 'studentToolsRequireLogin'>
): boolean {
  if (!policy.studentToolsRequireLogin) return false;
  return LOGIN_GATED_STUDENT_TOOLS.has(tool);
}

export function parseAdminAllowlist(envCsv: string | undefined): string[] {
  const raw = (envCsv ?? '').trim();
  const source = raw || DEFAULT_ADMIN_EMAIL;
  const seen = new Set<string>();
  const list: string[] = [];
  for (const part of source.split(',')) {
    const email = part.trim().toLowerCase();
    if (email && email.includes('@') && !seen.has(email)) {
      seen.add(email);
      list.push(email);
    }
  }
  return list;
}

export function isAdminEmail(email: string | null | undefined, envCsv: string | undefined): boolean {
  if (!email || typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const allowlist = parseAdminAllowlist(envCsv);
  return allowlist.includes(normalized);
}

export interface PolicyValidationResult {
  ok: boolean;
  policy?: AccessPolicy;
  error?: string;
}

export function validateAccessPolicyPatch(
  rawPatch: unknown,
  current: AccessPolicy,
  updatedBy: string
): PolicyValidationResult {
  if (!rawPatch || typeof rawPatch !== 'object' || Array.isArray(rawPatch)) {
    return { ok: false, error: 'Invalid settings payload.' };
  }

  const patch = rawPatch as Record<string, unknown>;
  const next: AccessPolicy = { ...current };

  if ('studentToolsRequireLogin' in patch) {
    if (typeof patch.studentToolsRequireLogin !== 'boolean') {
      return { ok: false, error: 'studentToolsRequireLogin must be true or false.' };
    }
    next.studentToolsRequireLogin = patch.studentToolsRequireLogin;
  }

  if ('handwrittenNotesReminderEnabled' in patch) {
    if (typeof patch.handwrittenNotesReminderEnabled !== 'boolean') {
      return { ok: false, error: 'handwrittenNotesReminderEnabled must be true or false.' };
    }
    next.handwrittenNotesReminderEnabled = patch.handwrittenNotesReminderEnabled;
  }

  if ('handwrittenNotesReminderText' in patch) {
    if (typeof patch.handwrittenNotesReminderText !== 'string') {
      return { ok: false, error: 'Reminder text (English) must be a string.' };
    }
    const trimmed = patch.handwrittenNotesReminderText.trim();
    if (trimmed.length > 400) {
      return { ok: false, error: 'Reminder text (English) must be 400 characters or fewer.' };
    }
    next.handwrittenNotesReminderText =
      trimmed || DEFAULT_ACCESS_POLICY.handwrittenNotesReminderText;
  }

  if ('handwrittenNotesReminderTextHi' in patch) {
    if (typeof patch.handwrittenNotesReminderTextHi !== 'string') {
      return { ok: false, error: 'Reminder text (Hindi) must be a string.' };
    }
    const trimmed = patch.handwrittenNotesReminderTextHi.trim();
    if (trimmed.length > 400) {
      return { ok: false, error: 'Reminder text (Hindi) must be 400 characters or fewer.' };
    }
    next.handwrittenNotesReminderTextHi =
      trimmed || DEFAULT_ACCESS_POLICY.handwrittenNotesReminderTextHi;
  }

  if ('enforceImageDailyLimit' in patch) {
    if (typeof patch.enforceImageDailyLimit !== 'boolean') {
      return { ok: false, error: 'enforceImageDailyLimit must be true or false.' };
    }
    next.enforceImageDailyLimit = patch.enforceImageDailyLimit;
  }

  if ('imageDailyLimit' in patch) {
    const val = Number(patch.imageDailyLimit);
    if (!Number.isInteger(val) || val < 1 || val > 500) {
      return { ok: false, error: 'Daily image limit must be a whole number between 1 and 500.' };
    }
    next.imageDailyLimit = val;
  }

  if ('resetTimeZone' in patch) {
    if (typeof patch.resetTimeZone !== 'string' || !isValidTimeZone(patch.resetTimeZone.trim())) {
      return { ok: false, error: 'Please enter a valid IANA timezone (e.g., Asia/Kolkata or UTC).' };
    }
    next.resetTimeZone = patch.resetTimeZone.trim();
  }

  if ('freeFeaturesOpen' in patch) {
    if (typeof patch.freeFeaturesOpen !== 'boolean') {
      return { ok: false, error: 'freeFeaturesOpen must be true or false.' };
    }
    next.freeFeaturesOpen = patch.freeFeaturesOpen;
  }

  next.updatedAt = Date.now();
  next.updatedBy = updatedBy.slice(0, 120);

  return { ok: true, policy: next };
}
