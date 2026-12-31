// Shared scope, language-lock, deduplication, and deterministic timetable utilities
// Board-neutral: supports Class 1 through Class 12, College, and Graduation.

export type StudyMedium = 'en' | 'hi' | 'hinglish';

export type StudentLevel =
  | 'Class 1–5'
  | 'Class 6–8'
  | 'Class 9–10'
  | 'Class 11–12'
  | 'College / UG'
  | 'Graduation / General';

export const STUDENT_LEVELS: ReadonlyArray<StudentLevel> = [
  'Class 1–5',
  'Class 6–8',
  'Class 9–10',
  'Class 11–12',
  'College / UG',
  'Graduation / General',
];

export const STUDY_MEDIUMS: ReadonlyArray<{
  id: StudyMedium;
  label: string;
  apiName: 'English' | 'Hindi';
  shortLabel: string;
}> = [
  { id: 'en', label: 'English', apiName: 'English', shortLabel: 'EN' },
  { id: 'hi', label: 'हिंदी', apiName: 'Hindi', shortLabel: 'हिंदी' },
];

export interface StudentContext {
  level: StudentLevel;
  medium: StudyMedium;
  subject: string;
  topic: string;
  referenceText: string;
  referenceFileName: string;
  updatedAt: number;
}

export const DEFAULT_STUDENT_CONTEXT: StudentContext = {
  level: 'Class 9–10',
  medium: 'en',
  subject: '',
  topic: '',
  referenceText: '',
  referenceFileName: '',
  updatedAt: 0,
};

export function normalizeStudyMedium(value: unknown): StudyMedium {
  if (value === 'hi' || value === 'Hindi' || value === 'hindi' || value === 'हिंदी') return 'hi';
  if (value === 'hinglish' || value === 'Hinglish') return 'hinglish';
  return 'en';
}

export function mediumToApiName(medium: StudyMedium): 'English' | 'Hindi' | 'Hinglish' {
  if (medium === 'hi') return 'Hindi';
  if (medium === 'hinglish') return 'Hinglish';
  return 'English';
}

export function mediumToBaseLanguage(medium: StudyMedium): 'en' | 'hi' {
  return medium === 'hi' ? 'hi' : 'en';
}

export function getMediumLockInstruction(medium: StudyMedium): string {
  if (medium === 'hi') {
    return (
      'STRICT LANGUAGE LOCK — HINDI (हिंदी / Devanagari):\n' +
      '- Write EVERY heading, subheading, bullet point, definition, card, node label, question, answer, and tip in clear natural Hindi using Devanagari script (हिंदी).\n' +
      '- Keep only standard mathematical symbols, chemical formulas, SI units, code identifiers, or essential proper nouns in Latin characters when necessary.\n' +
      '- NEVER output headings or full sentences mostly in English.'
    );
  }
  if (medium === 'hinglish') {
    return (
      'STRICT LANGUAGE LOCK — HINGLISH (Roman-script Hindi + English):\n' +
      '- Write EVERY heading, explanation, bullet point, card, mind map label, and tip in natural, student-friendly Hinglish (conversational Hindi written in Roman English letters mixed smoothly with standard academic terms).\n' +
      '- Example style: "Photosynthesis woh process hai jisme plants sunlight ki help se apna food banate hain."'
    );
  }
  return (
    'STRICT LANGUAGE LOCK — ENGLISH:\n' +
    '- Write EVERY heading, subheading, bullet point, definition, card, mind map label, question, answer, and tip in clear, well-structured English.'
  );
}

export function normalizeStudentLevel(value: unknown): StudentLevel {
  if (typeof value === 'string' && (STUDENT_LEVELS as ReadonlyArray<string>).includes(value)) {
    return value as StudentLevel;
  }
  return 'Class 9–10';
}

export const STUDY_CONTEXT_STORAGE_PREFIX = 'your_ai_study_context_v1_';
export const GLOBAL_MEDIUM_STORAGE_KEY = 'your_ai_global_medium_v1';
export const GLOBAL_LEVEL_STORAGE_KEY = 'your_ai_global_level_v1';

export function loadGlobalMedium(fallback: StudyMedium = 'en'): StudyMedium {
  try {
    const raw = localStorage.getItem(GLOBAL_MEDIUM_STORAGE_KEY);
    if (!raw) return fallback === 'hi' ? 'hi' : 'en';
    return normalizeStudyMedium(raw) === 'hi' ? 'hi' : 'en';
  } catch {
    return fallback === 'hi' ? 'hi' : 'en';
  }
}

export function saveGlobalMedium(medium: StudyMedium): void {
  try {
    localStorage.setItem(GLOBAL_MEDIUM_STORAGE_KEY, medium);
  } catch {
    // ignore storage errors
  }
}

export function loadGlobalLevel(): StudentLevel {
  try {
    const raw = localStorage.getItem(GLOBAL_LEVEL_STORAGE_KEY);
    return normalizeStudentLevel(raw);
  } catch {
    return 'Class 9–10';
  }
}

export function saveGlobalLevel(level: StudentLevel): void {
  try {
    localStorage.setItem(GLOBAL_LEVEL_STORAGE_KEY, level);
  } catch {
    // ignore storage errors
  }
}

export function loadStudentContext(uid?: string | null): StudentContext {
  const key = `${STUDY_CONTEXT_STORAGE_PREFIX}${uid || 'guest'}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return {
        ...DEFAULT_STUDENT_CONTEXT,
        medium: loadGlobalMedium('en'),
        level: loadGlobalLevel(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<StudentContext>;
    return {
      level: normalizeStudentLevel(parsed.level),
      medium: normalizeStudyMedium(parsed.medium) === 'hi' ? 'hi' : 'en',
      subject: typeof parsed.subject === 'string' ? parsed.subject.slice(0, 100) : '',
      topic: typeof parsed.topic === 'string' ? parsed.topic.slice(0, 180) : '',
      referenceText: typeof parsed.referenceText === 'string' ? parsed.referenceText.slice(0, 24000) : '',
      referenceFileName: typeof parsed.referenceFileName === 'string' ? parsed.referenceFileName.slice(0, 120) : '',
      updatedAt: Number.isFinite(Number(parsed.updatedAt)) ? Number(parsed.updatedAt) : 0,
    };
  } catch {
    return {
      ...DEFAULT_STUDENT_CONTEXT,
      medium: loadGlobalMedium('en'),
      level: loadGlobalLevel(),
    };
  }
}

export function saveStudentContext(ctx: StudentContext, uid?: string | null): void {
  const key = `${STUDY_CONTEXT_STORAGE_PREFIX}${uid || 'guest'}`;
  try {
    localStorage.setItem(key, JSON.stringify({ ...ctx, updatedAt: Date.now() }));
    saveGlobalMedium(ctx.medium);
    saveGlobalLevel(ctx.level);
  } catch {
    // ignore storage errors
  }
}

export function formatStudyContextForPrompt(ctx: Partial<StudentContext> | null | undefined): string {
  if (!ctx) return '';
  const parts: string[] = [];
  if (ctx.level) parts.push(`Student Level: ${ctx.level}`);
  if (ctx.subject?.trim()) parts.push(`Subject: ${ctx.subject.trim()}`);
  if (ctx.topic?.trim()) parts.push(`Chapter / Topic: ${ctx.topic.trim()}`);
  if (ctx.referenceText?.trim()) {
    parts.push(
      `Student-Provided Reference Notes${ctx.referenceFileName ? ` (${ctx.referenceFileName})` : ''}:\n"""\n${ctx.referenceText.trim().slice(0, 12000)}\n"""`
    );
  }
  return parts.join('\n');
}

/* =====================================================================
   Conflict-Free Deterministic Study Timetable & Weekly Checklist Engine
   ===================================================================== */

export type ActivityPreferredTime = 'morning' | 'afternoon' | 'evening' | 'night' | 'flexible';
export type ActivityPriority = 'High' | 'Medium' | 'Low';

export interface CustomActivityItem {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  preferredTime: ActivityPreferredTime;
  priority: ActivityPriority;
}

export interface RoutineInput {
  level: StudentLevel;
  wakeUpTime: string; // HH:MM
  schoolStartTime: string; // HH:MM
  schoolEndTime: string; // HH:MM
  hasSchool: boolean;
  tuitionStartTime: string; // HH:MM
  tuitionEndTime: string; // HH:MM
  hasTuition: boolean;
  selfStudyHours: number; // hours per day (0.5 - 10)
  revisionMinutes: number; // daily revision block
  exerciseMinutes: number; // physical exercise / running / breaks
  sleepHours: number; // target sleep hours (5 - 10)
  subjects: string;
  priorities: string;
  examDate: string;
  medium: StudyMedium;
  activities?: CustomActivityItem[];
}

export type TimetableBlockCategory =
  | 'morning'
  | 'meal'
  | 'school'
  | 'tuition'
  | 'study'
  | 'revision'
  | 'exercise'
  | 'activity'
  | 'buffer'
  | 'sleep';

export interface RoutineBlock {
  id: string;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
  title: string;
  detail: string;
  category: TimetableBlockCategory;
}

export interface WeeklyChecklistDay {
  day: string;
  focusSubject: string;
  tasks: { id: string; text: string; done: boolean }[];
}

export interface GeneratedRoutinePlan {
  id: string;
  title: string;
  medium: StudyMedium;
  level: StudentLevel;
  dailyBlocks: RoutineBlock[];
  weeklyChecklist: WeeklyChecklistDay[];
  bufferSlots: string[];
  hydrationNote: string;
  sleepNote: string;
  createdAt: number;
}

export function parseTimeToMinutes(hhmm: string, fallback = 360): number {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallback;
  const h = Math.max(0, Math.min(23, Number(m[1])));
  const min = Math.max(0, Math.min(59, Number(m[2])));
  return h * 60 + min;
}

export function formatMinutesToTime(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function hasScheduleOverlap(blocks: Pick<RoutineBlock, 'startMin' | 'endMin'>[]): boolean {
  const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].startMin < sorted[i - 1].endMin) return true;
  }
  return false;
}

function localizeBlockText(
  medium: StudyMedium,
  en: { title: string; detail: string },
  hi: { title: string; detail: string },
  hinglish: { title: string; detail: string }
) {
  if (medium === 'hi') return hi;
  if (medium === 'hinglish') return hinglish;
  return en;
}

export function buildRoutineSchedule(input: RoutineInput, variationOffset = 0): GeneratedRoutinePlan {
  const medium = input.medium;
  const wakeMin = parseTimeToMinutes(input.wakeUpTime, 360); // 6:00 AM
  const sleepHours = Math.max(5, Math.min(10, Number(input.sleepHours) || 8));
  const totalDayAwakeMin = Math.round((24 - sleepHours) * 60);
  const bedMin = wakeMin + totalDayAwakeMin;

  const subjectList = input.subjects
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const safeSubjects = subjectList.length > 0 ? subjectList : ['Core Subject 1', 'Core Subject 2', 'Practice'];
  const priorityNote = input.priorities.trim();

  // Fixed anchor intervals (clamped within awake window so zero conflicts)
  const fixed: Array<{ startMin: number; endMin: number; category: TimetableBlockCategory; title: string; detail: string }> = [];

  const pushFixed = (startMin: number, endMin: number, category: TimetableBlockCategory, title: string, detail: string) => {
    const s = Math.max(wakeMin, Math.min(bedMin - 15, startMin));
    const e = Math.max(s + 15, Math.min(bedMin, endMin));
    if (fixed.some((f) => s < f.endMin && e > f.startMin)) return false;
    fixed.push({ startMin: s, endMin: e, category, title, detail });
    return true;
  };

  // Morning wake-up + hydration
  const morningCopy = localizeBlockText(
    medium,
    { title: 'Wake Up & Morning Hydration', detail: 'Drink 2 glasses of water, freshen up, and plan top 3 goals.' },
    { title: 'जागना और सुबह का पानी / ताज़गी', detail: '2 गिलास पानी पिएँ, फ्रेश हों और आज के 3 मुख्य लक्ष्य लिखें।' },
    { title: 'Wake Up & Morning Hydration', detail: '2 glass paani piyo, fresh ho jao aur aaj ke top 3 goals likho.' }
  );
  pushFixed(wakeMin, wakeMin + 30, 'morning', morningCopy.title, morningCopy.detail);

  // Morning exercise if user requested
  const exMin = Math.max(0, Math.min(120, Math.round(Number(input.exerciseMinutes) || 0)));
  if (exMin > 0) {
    const exCopy = localizeBlockText(
      medium,
      { title: 'Exercise / Running / Stretching', detail: 'Light warm-up, running or stretching to boost focus.' },
      { title: 'व्यायाम / दौड़ / स्ट्रेचिंग', detail: 'ध्यान बढ़ाने के लिए हल्का वार्म-अप, दौड़ या स्ट्रेचिंग।' },
      { title: 'Exercise / Running / Stretching', detail: 'Focus badhane ke liye halka warm-up, running ya stretching.' }
    );
    pushFixed(wakeMin + 30, wakeMin + 30 + exMin, 'exercise', exCopy.title, exCopy.detail);
  }

  // Breakfast
  const bfCopy = localizeBlockText(
    medium,
    { title: 'Healthy Breakfast & Water', detail: 'Balanced meal + hydrate before classes or study.' },
    { title: 'पौष्टिक नाश्ता और पानी', detail: 'संतुलित नाश्ता करें और पानी पिएँ।' },
    { title: 'Healthy Breakfast & Water', detail: 'Balanced breakfast karo aur class/study se pehle paani piyo.' }
  );
  pushFixed(wakeMin + 30 + exMin, wakeMin + 60 + exMin, 'meal', bfCopy.title, bfCopy.detail);

  // School / College / Graduation hours
  if (input.hasSchool) {
    let sStart = parseTimeToMinutes(input.schoolStartTime, 480);
    let sEnd = parseTimeToMinutes(input.schoolEndTime, 840);
    if (sStart < wakeMin) sStart += 1440;
    if (sEnd <= sStart) sEnd = sStart + 300;
    if (sStart < bedMin) {
      const schCopy = localizeBlockText(
        medium,
        { title: `${input.level} Classes`, detail: 'Active note-taking, ask doubts immediately.' },
        { title: `${input.level} कक्षाएँ / स्कूल / कॉलेज`, detail: 'ध्यान से नोट्स बनाएँ और तुरंत सवाल पूछें।' },
        { title: `${input.level} Classes / College`, detail: 'Active notes banao aur doubts turant clear karo.' }
      );
      const clampedStart = Math.max(sStart, wakeMin + 60 + exMin);
      if (sEnd > clampedStart + 30) {
        pushFixed(clampedStart, Math.min(sEnd, bedMin - 60), 'school', schCopy.title, schCopy.detail);
      }
    }
  }

  // Lunch after school or midday
  const lunchAnchor = (() => {
    const schoolBlock = fixed.find((f) => f.category === 'school');
    if (schoolBlock) return schoolBlock.endMin;
    return Math.max(wakeMin + 360, 780); // ~1 PM
  })();
  const lunchCopy = localizeBlockText(
    medium,
    { title: 'Lunch, Rest & Hydration', detail: 'Nutritious meal + 20 min short break / eye rest.' },
    { title: 'दोपहर का भोजन, आराम और पानी', detail: 'पौष्टिक भोजन और 20 मिनट का छोटा आराम।' },
    { title: 'Lunch, Rest & Hydration', detail: 'Healthy lunch + 20 min short break aur eye rest.' }
  );
  pushFixed(lunchAnchor, lunchAnchor + 45, 'meal', lunchCopy.title, lunchCopy.detail);

  // Tuition / Coaching / Lab
  if (input.hasTuition) {
    let tStart = parseTimeToMinutes(input.tuitionStartTime, 960);
    let tEnd = parseTimeToMinutes(input.tuitionEndTime, 1080);
    if (tStart < wakeMin) tStart += 1440;
    if (tEnd <= tStart) tEnd = tStart + 90;
    const tCopy = localizeBlockText(
      medium,
      { title: 'Tuition / Coaching / Lab', detail: 'Practice numericals, lab work, and doubt clearing.' },
      { title: 'ट्यूशन / कोचिंग / लैब', detail: 'प्रैक्टिस प्रश्न, लैब कार्य और संदेह समाधान।' },
      { title: 'Tuition / Coaching / Lab', detail: 'Numericals, lab work aur doubts solve karo.' }
    );
    pushFixed(tStart, tEnd, 'tuition', tCopy.title, tCopy.detail);
  }

  // Dinner before sleep
  const dinnerStart = bedMin - 90;
  const dinCopy = localizeBlockText(
    medium,
    { title: 'Dinner & Light Walk', detail: 'Eat light, hydrate, and unwind from screens.' },
    { title: 'रात का भोजन और हल्की सैर', detail: 'हल्का भोजन लें, पानी पिएँ और स्क्रीन से दूरी बनाएँ।' },
    { title: 'Dinner & Light Walk', detail: 'Halka dinner karo, paani piyo aur screen se break lo.' }
  );
  pushFixed(dinnerStart, dinnerStart + 45, 'meal', dinCopy.title, dinCopy.detail);

  // Schedule Other Activities & Personal Work FIRST by priority so user-defined work
  // is guaranteed conflict-free slots near its preferred time of day.
  const priorityOrder: Record<ActivityPriority, number> = { High: 0, Medium: 1, Low: 2 };
  const requestedActivities = (input.activities ?? [])
    .filter((a) => a && a.name.trim() && Number(a.durationMinutes) >= 15)
    .map((a) => ({
      ...a,
      name: a.name.trim(),
      description: (a.description || '').trim(),
      durationMinutes: Math.max(15, Math.min(240, Math.round(Number(a.durationMinutes) || 30))),
    }))
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  const preferredAnchorMin = (pref: ActivityPreferredTime): number => {
    switch (pref) {
      case 'morning':
        return wakeMin + 60;
      case 'afternoon':
        return 14 * 60;
      case 'evening':
        return 17 * 60;
      case 'night':
        return Math.max(wakeMin, bedMin - 180);
      default:
        return Math.round((wakeMin + bedMin) / 2);
    }
  };

  const activityBlocks: typeof fixed = [];
  for (const act of requestedActivities) {
    const dur = act.durationMinutes;
    const targetStart = preferredAnchorMin(act.preferredTime);

    // Search free gaps between wakeMin and bedMin, picking the slot closest to preferredTime
    const occupied = [...fixed, ...activityBlocks].sort((a, b) => a.startMin - b.startMin);
    const candidateSlots: Array<{ startMin: number; endMin: number }> = [];
    let scan = wakeMin;
    for (const blk of occupied) {
      if (blk.startMin - scan >= dur) {
        candidateSlots.push({ startMin: scan, endMin: blk.startMin });
      }
      scan = Math.max(scan, blk.endMin);
    }
    if (bedMin - scan >= dur) {
      candidateSlots.push({ startMin: scan, endMin: bedMin });
    }

    if (candidateSlots.length === 0) continue;

    let bestStart = candidateSlots[0].startMin;
    let bestDist = Infinity;
    for (const slot of candidateSlots) {
      const latestValid = slot.endMin - dur;
      const clamped = Math.max(slot.startMin, Math.min(latestValid, targetStart));
      const dist = Math.abs(clamped - targetStart);
      if (dist < bestDist) {
        bestDist = dist;
        bestStart = clamped;
      }
    }

    const detailParts = [
      act.description ||
        (medium === 'hi'
          ? 'व्यक्तिगत कार्य व कौशल विकास सत्र।'
          : 'Personal work & focused creative session.'),
      medium === 'hi'
        ? `प्राथमिकता: ${act.priority} · ${dur} मिनट`
        : `Priority: ${act.priority} · ${dur} min`,
    ];
    activityBlocks.push({
      startMin: bestStart,
      endMin: bestStart + dur,
      category: 'activity',
      title: act.name,
      detail: detailParts.join(' — '),
    });
  }

  // Recompute free gaps excluding fixed anchors AND scheduled custom activities
  const reserved = [...fixed, ...activityBlocks].sort((a, b) => a.startMin - b.startMin);
  const freeGaps: Array<{ startMin: number; endMin: number }> = [];
  let cursor = wakeMin;
  for (const f of reserved) {
    if (f.startMin > cursor + 20) {
      freeGaps.push({ startMin: cursor, endMin: f.startMin });
    }
    cursor = Math.max(cursor, f.endMin);
  }
  if (bedMin > cursor + 20) {
    freeGaps.push({ startMin: cursor, endMin: bedMin });
  }

  // Allocate self-study, revision, and buffer blocks into remaining free gaps cleanly
  const targetStudyMin = Math.max(30, Math.min(600, Math.round((Number(input.selfStudyHours) || 2.5) * 60)));
  const targetRevMin = Math.max(15, Math.min(180, Math.round(Number(input.revisionMinutes) || 45)));

  let remainingStudy = targetStudyMin;
  let remainingRev = targetRevMin;
  let subjectIdx = variationOffset % safeSubjects.length;
  const dynamicBlocks: typeof fixed = [...activityBlocks];

  for (const gap of freeGaps) {
    let gCursor = gap.startMin;
    while (gap.endMin - gCursor >= 25 && (remainingStudy > 0 || remainingRev > 0)) {
      const avail = gap.endMin - gCursor;
      if (remainingStudy > 0) {
        const dur = Math.min(55, remainingStudy, avail >= 45 ? avail : avail);
        const subj = safeSubjects[subjectIdx % safeSubjects.length];
        subjectIdx += 1;
        const copy = localizeBlockText(
          medium,
          {
            title: `Self-Study: ${subj}`,
            detail: priorityNote ? `Focus: ${priorityNote}` : `Deep focus session on ${subj} concepts & practice.`,
          },
          {
            title: `स्व-अध्ययन: ${subj}`,
            detail: priorityNote ? `प्राथमिकता: ${priorityNote}` : `${subj} के मुख्य सिद्धांत और अभ्यास प्रश्न।`,
          },
          {
            title: `Self-Study: ${subj}`,
            detail: priorityNote ? `Priority: ${priorityNote}` : `${subj} ke concepts aur practice questions focus se karo.`,
          }
        );
        dynamicBlocks.push({ startMin: gCursor, endMin: gCursor + dur, category: 'study', title: copy.title, detail: copy.detail });
        remainingStudy -= dur;
        gCursor += dur;

        // Add 10-min hydration/stretch break if space allows
        if (gap.endMin - gCursor >= 35 && (remainingStudy > 0 || remainingRev > 0)) {
          const brkCopy = localizeBlockText(
            medium,
            { title: 'Break & Hydration', detail: 'Drink water, stretch eyes (20-20-20 rule).' },
            { title: 'ब्रेक और पानी', detail: 'पानी पिएँ और आँखों को आराम दें।' },
            { title: 'Break & Hydration', detail: 'Paani piyo aur eyes/body ko 10 min rest do.' }
          );
          dynamicBlocks.push({ startMin: gCursor, endMin: gCursor + 10, category: 'buffer', title: brkCopy.title, detail: brkCopy.detail });
          gCursor += 10;
        }
      } else if (remainingRev > 0) {
        const dur = Math.min(45, remainingRev, avail);
        const revCopy = localizeBlockText(
          medium,
          { title: 'Revision & Active Recall', detail: 'Review flashcards, sticky notes & key formulas from today.' },
          { title: 'पुनरावृत्ति (Revision) व दोहराव', detail: 'आज के नोट्स, फ़्लैशकार्ड और महत्वपूर्ण सूत्र दोहराएँ।' },
          { title: 'Revision & Active Recall', detail: 'Aaj ke notes, flashcards aur important formulas revise karo.' }
        );
        dynamicBlocks.push({ startMin: gCursor, endMin: gCursor + dur, category: 'revision', title: revCopy.title, detail: revCopy.detail });
        remainingRev -= dur;
        gCursor += dur;
      }
    }

    // Reserve leftover significant gap as buffer/catch-up slot
    if (gap.endMin - gCursor >= 20) {
      const bufCopy = localizeBlockText(
        medium,
        { title: 'Buffer / Pending Work Slot', detail: 'Catch up on missed tasks, homework, or relax.' },
        { title: 'बफ़र / बचे हुए कार्य', detail: 'छूटे हुए विषय, होमवर्क या आराम के लिए समय।' },
        { title: 'Buffer / Catch-up Slot', detail: 'Pending homework, backlog ya light relaxation ke liye time.' }
      );
      dynamicBlocks.push({ startMin: gCursor, endMin: gap.endMin, category: 'buffer', title: bufCopy.title, detail: bufCopy.detail });
    }
  }

  // Sleep block
  const sleepCopy = localizeBlockText(
    medium,
    { title: `Sleep Target (${sleepHours} hrs)`, detail: 'Phone away 30 min before bed for sharp memory.' },
    { title: `नींद का लक्ष्य (${sleepHours} घंटे)`, detail: 'बेहतर याददाश्त के लिए सोने से 30 मिनट पहले फ़ोन दूर रखें।' },
    { title: `Sleep Target (${sleepHours} hrs)`, detail: 'Sharp memory ke liye sone se 30 min pehle phone door rakho.' }
  );

  const allSorted = [...fixed, ...dynamicBlocks].sort((a, b) => a.startMin - b.startMin);
  allSorted.push({ startMin: bedMin, endMin: wakeMin + 1440, category: 'sleep', title: sleepCopy.title, detail: sleepCopy.detail });

  const dailyBlocks: RoutineBlock[] = allSorted.map((b, idx) => ({
    id: `blk_${idx}`,
    startMin: b.startMin,
    endMin: b.endMin,
    startLabel: formatMinutesToTime(b.startMin),
    endLabel: formatMinutesToTime(b.endMin),
    title: b.title,
    detail: b.detail,
    category: b.category,
  }));

  const dayNamesEn = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const dayNamesHi = ['सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार'];
  const dayNames = medium === 'hi' ? dayNamesHi : dayNamesEn;

  const weeklyChecklist: WeeklyChecklistDay[] = dayNames.map((day, idx) => {
    const subjA = safeSubjects[(idx + variationOffset) % safeSubjects.length];
    const subjB = safeSubjects[(idx + 1 + variationOffset) % safeSubjects.length];
    const isSunday = idx === 6;
    const tasks = isSunday
      ? localizeBlockText(
          medium,
          { title: 'Weekly Revision & Mock Check', detail: 'Revise weak chapters, update flashcards & clear buffer backlog.' },
          { title: 'साप्ताहिक पुनरावृत्ति व अभ्यास जांच', detail: 'कमज़ोर अध्यायों का दोहराव करें और बचे हुए कार्य पूरे करें।' },
          { title: 'Weekly Revision & Mock Check', detail: 'Weak chapters revise karo, flashcards update karo aur backlog clear karo.' }
        )
      : {
          title: `${subjA} + ${subjB}`,
          detail:
            medium === 'hi'
              ? `${subjA} का नया अध्याय + ${subjB} के प्रश्न अभ्यास`
              : medium === 'hinglish'
                ? `${subjA} ka main topic + ${subjB} ke practice questions`
                : `Core study on ${subjA} + practice & notes on ${subjB}`,
        };

    return {
      day,
      focusSubject: isSunday ? (medium === 'hi' ? 'सप्ताह का दोहराव' : 'Weekly Revision') : subjA,
      tasks: [
        { id: `wc_${idx}_0`, text: tasks.detail, done: false },
        {
          id: `wc_${idx}_1`,
          text:
            medium === 'hi'
              ? `15–20 मिनट फ़्लैशकार्ड व सूत्र दोहराएँ`
              : medium === 'hinglish'
                ? `15–20 min flashcards aur formulas revise karo`
                : `15–20 min flashcards & formula recall`,
          done: false,
        },
        {
          id: `wc_${idx}_2`,
          text:
            medium === 'hi'
              ? `बफ़र स्लॉट में बचे कार्य पूरे करें`
              : medium === 'hinglish'
                ? `Buffer slot me pending kaam complete karo`
                : `Clear pending items in buffer slot`,
          done: false,
        },
      ],
    };
  });

  const bufferSlots =
    medium === 'hi'
      ? [
          'सप्ताह के दिन: रात के भोजन से पहले 20–30 मिनट बचे हुए होमवर्क के लिए',
          'शनिवार शाम: कमज़ोर विषयों का त्वरित पुनरावृत्ति स्लॉट (45 मिनट)',
          'रविवार सुबह: पूरा साप्ताहिक दोहराव व आगामी सप्ताह की योजना',
        ]
      : medium === 'hinglish'
        ? [
            'Weekdays: Dinner se pehle 20–30 min pending homework/backlog ke liye',
            'Saturday evening: Weak topics ka quick revision slot (45 min)',
            'Sunday morning: Full weekly review aur next week ki planning',
          ]
        : [
            'Weekdays: 20–30 min before dinner for missed tasks or doubts',
            'Saturday evening: 45 min rapid revision of weakest chapter',
            'Sunday morning: Full weekly checkpoint & next-week priority reset',
          ];

  const hydrationNote =
    medium === 'hi'
      ? 'लक्ष्य: दिन भर में 2.5–3 लीटर पानी पिएँ (सुबह उठते ही, हर स्टडी ब्रेक में और भोजन से पहले)।'
      : medium === 'hinglish'
        ? 'Target: Roz 2.5–3L paani piyo (uthne ke baad, har study break me aur meals se pehle).'
        : 'Target: 2.5–3L water daily (on waking, at each study break, and before meals).';

  const sleepNote =
    medium === 'hi'
      ? `लक्ष्य: प्रतिदिन ${sleepHours} घंटे गहरी नींद (${formatMinutesToTime(bedMin)} से ${formatMinutesToTime(wakeMin)})।`
      : medium === 'hinglish'
        ? `Target: Roz ${sleepHours} hrs sleep (${formatMinutesToTime(bedMin)} se ${formatMinutesToTime(wakeMin)} tak).`
        : `Target: ${sleepHours} hrs sleep nightly (${formatMinutesToTime(bedMin)} to ${formatMinutesToTime(wakeMin)}).`;

  const title =
    medium === 'hi'
      ? `${input.level} — दैनिक व साप्ताहिक स्टडी टाइमटेबल`
      : medium === 'hinglish'
        ? `${input.level} — Daily & Weekly Study Timetable`
        : `${input.level} — Daily & Weekly Study Timetable`;

  return {
    id: `rt_${Date.now().toString(36)}_${variationOffset}`,
    title,
    medium,
    level: input.level,
    dailyBlocks,
    weeklyChecklist,
    bufferSlots,
    hydrationNote,
    sleepNote,
    createdAt: Date.now(),
  };
}

export function formatRoutineAsText(plan: GeneratedRoutinePlan): string {
  const lines: string[] = [
    plan.title,
    `Level: ${plan.level} | Medium: ${mediumToApiName(plan.medium)}`,
    '',
    '=== DAILY TIMETABLE ===',
    ...plan.dailyBlocks.map((b) => `${b.startLabel} – ${b.endLabel} | ${b.title} — ${b.detail}`),
    '',
    '=== BUFFER & REVISION SLOTS ===',
    ...plan.bufferSlots.map((s) => `• ${s}`),
    '',
    '=== WEEKLY CHECKLIST ===',
    ...plan.weeklyChecklist.flatMap((d) => [
      `${d.day} (${d.focusSubject}):`,
      ...d.tasks.map((t) => `  [${t.done ? 'x' : ' '}] ${t.text}`),
    ]),
    '',
    plan.hydrationNote,
    plan.sleepNote,
    '',
    'AI study aid — verify final facts with textbooks, syllabus, or teachers.',
  ];
  return lines.join('\n');
}
