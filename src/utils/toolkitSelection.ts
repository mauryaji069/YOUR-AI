import type { StudentToolId } from '../types.ts';

export const MAX_SELECTED_TOOLS = 4;
export const MAX_DAILY_TOOLKIT_REQUESTS = 10;

export const TOOLKIT_LIMIT_REACHED_TITLE = 'Daily Limit Reached!';
export const TOOLKIT_LIMIT_REACHED_MESSAGE =
  'You have used all 10 of your daily Student Toolkit requests. Your limit will reset tomorrow. Please come back after the daily reset to continue generating study materials.';
export const TOOLKIT_LIMIT_REACHED_TITLE_HI = 'दैनिक सीमा समाप्त हो गई!';
export const TOOLKIT_LIMIT_REACHED_MESSAGE_HI =
  'आपने आज के सभी 10 Student Toolkit अनुरोधों का उपयोग कर लिया है। आपकी सीमा कल स्वतः रीसेट हो जाएगी। अध्ययन सामग्री बनाना जारी रखने के लिए कृपया कल फिर आएँ।';

export const MAX_TOOLS_ERROR_MESSAGE =
  'You can select a maximum of 4 tools at a time. Please deselect an existing tool first.';
export const MAX_TOOLS_ERROR_MESSAGE_HI =
  'आप एक बार में अधिकतम 4 टूल्स चुन सकते हैं। नया टूल जोड़ने से पहले कृपया किसी चुने हुए टूल को हटाएँ।';

export type ToolkitCatalogId = Exclude<
  StudentToolId,
  'intro' | 'youtube-lecture' | 'handwritten-studio'
>;

export interface ToolkitCatalogItem {
  id: ToolkitCatalogId;
  name: string;
  nameHi: string;
  shortName: string;
  shortNameHi: string;
  description: string;
  descriptionHi: string;
  batchSupported: boolean;
  requiresExternalView?: boolean;
  accentClass: string;
}

export const TOOLKIT_CATALOG: ReadonlyArray<ToolkitCatalogItem> = [
  {
    id: 'short-notes',
    name: 'Short Notes Generator',
    nameHi: 'शॉर्ट नोट्स जनरेटर',
    shortName: 'Short Notes',
    shortNameHi: 'शॉर्ट नोट्स',
    description: 'Concise exam-ready summaries, key definitions, and revision bullets.',
    descriptionHi: 'संक्षिप्त परीक्षा-उपयोगी सारांश, मुख्य परिभाषाएँ और पुनरावृत्ति बिंदु।',
    batchSupported: true,
    accentClass: 'bg-blue-50 text-[#004AC6] dark:bg-blue-500/15 dark:text-[#60A5FA]',
  },
  {
    id: 'assignment-builder',
    name: 'Assignment Notes Builder',
    nameHi: 'असाइनमेंट नोट्स बिल्डर',
    shortName: 'Assignment Notes',
    shortNameHi: 'असाइनमेंट नोट्स',
    description: 'Structured Q&A assignments with page layout, live editing, print & PDF export.',
    descriptionHi: 'संरचित प्रश्न-उत्तर असाइनमेंट, पेज लेआउट, लाइव एडिटिंग, प्रिंट व PDF एक्सपोर्ट।',
    batchSupported: false,
    requiresExternalView: true,
    accentClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  },
  {
    id: 'sticky-notes',
    name: 'Sticky Notes Board',
    nameHi: 'स्टिकी नोट्स बोर्ड',
    shortName: 'Sticky Notes',
    shortNameHi: 'स्टिकी नोट्स',
    description: 'Color-coded quick cards for formulas, terms, reminders, and revision cues.',
    descriptionHi: 'सूत्र, परिभाषा, रिमाइंडर और रिवीज़न बिंदुओं के लिए रंगीन स्टिकी कार्ड्स।',
    batchSupported: true,
    accentClass: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
  {
    id: 'mindmap',
    name: 'Mind Map Generator',
    nameHi: 'माइंड मैप जनरेटर',
    shortName: 'Mind Map',
    shortNameHi: 'माइंड मैप',
    description: 'Visual topic hierarchy connecting main ideas, branches, and sub-concepts.',
    descriptionHi: 'मुख्य विषयों, शाखाओं और उप-अवधारणाओं को जोड़ने वाला विज़ुअल माइंड मैप।',
    batchSupported: true,
    accentClass: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  },
  {
    id: 'flashcards',
    name: 'Smart Flashcards',
    nameHi: 'स्मार्ट फ़्लैशकार्ड',
    shortName: 'Flashcards',
    shortNameHi: 'फ़्लैशकार्ड',
    description: 'Active-recall flip cards for quick memorization and self-testing.',
    descriptionHi: 'त्वरित याददाश्त और स्व-परीक्षण के लिए एक्टिव-रिकॉल फ्लिप कार्ड्स।',
    batchSupported: true,
    accentClass: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',
  },
  {
    id: 'quiz',
    name: 'Quiz Generator',
    nameHi: 'क्विज़ जनरेटर',
    shortName: 'Quiz Generator',
    shortNameHi: 'क्विज़ जनरेटर',
    description: 'Interactive MCQs, True/False, and fill-in-the-blank practice quizzes.',
    descriptionHi: 'इंटरैक्टिव MCQ, सही/गलत और रिक्त-स्थान अभ्यास क्विज़।',
    batchSupported: true,
    accentClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  {
    id: 'question-paper',
    name: 'Question Paper Generator',
    nameHi: 'प्रश्न पत्र जनरेटर',
    shortName: 'Question Paper',
    shortNameHi: 'प्रश्न पत्र',
    description: 'Formatted exam papers with sections, marks distribution & answer key.',
    descriptionHi: 'सेक्शन, अंक विभाजन और उत्तर कुंजी सहित परीक्षा प्रश्न पत्र।',
    batchSupported: true,
    accentClass: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  },
  {
    id: 'study-planner',
    name: 'Study Planner & Timetable',
    nameHi: 'स्टडी प्लानर व टाइमटेबल',
    shortName: 'Study Planner',
    shortNameHi: 'स्टडी प्लानर',
    description: 'Conflict-free daily routine with tuition toggle, custom work & 7-day plan.',
    descriptionHi: 'ट्यूशन विकल्प, निजी कार्यों और 7-दिन की योजना सहित टकराव-रहित टाइमटेबल।',
    batchSupported: false,
    accentClass: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  },
  {
    id: 'handwritten',
    name: 'Handwritten Notes',
    nameHi: 'हस्तलिखित नोट्स',
    shortName: 'Handwritten Notes',
    shortNameHi: 'हस्तलिखित नोट्स',
    description: 'Realistic ruled notebook pages (1–20 pages), custom fonts & PDF export.',
    descriptionHi: 'वास्तविक रूल्ड नोटबुक पेज (1–20 पेज), कस्टम फ़ॉन्ट और PDF एक्सपोर्ट।',
    batchSupported: false,
    accentClass: 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300',
  },
];

export const TOOLKIT_BATCH_TOOL_IDS = TOOLKIT_CATALOG.filter((t) => t.batchSupported).map(
  (t) => t.id
);

export function getToolkitItem(id: StudentToolId): ToolkitCatalogItem | undefined {
  return TOOLKIT_CATALOG.find((item) => item.id === id);
}

export function toggleToolkitSelection(
  current: ReadonlyArray<ToolkitCatalogId>,
  toolId: ToolkitCatalogId,
  maxAllowed: number = MAX_SELECTED_TOOLS
): { next: ToolkitCatalogId[]; limitError: boolean } {
  const unique = Array.from(new Set(current));
  if (unique.includes(toolId)) {
    return {
      next: unique.filter((id) => id !== toolId),
      limitError: false,
    };
  }
  if (unique.length >= maxAllowed) {
    return {
      next: unique,
      limitError: true,
    };
  }
  return {
    next: [...unique, toolId],
    limitError: false,
  };
}

export function filterToolkitCatalog(
  query: string,
  items: ReadonlyArray<ToolkitCatalogItem> = TOOLKIT_CATALOG
): ToolkitCatalogItem[] {
  const clean = query.trim().toLowerCase();
  if (!clean) return [...items];
  return items.filter(
    (item) =>
      item.name.toLowerCase().includes(clean) ||
      item.nameHi.toLowerCase().includes(clean) ||
      item.shortName.toLowerCase().includes(clean) ||
      item.description.toLowerCase().includes(clean) ||
      item.descriptionHi.toLowerCase().includes(clean)
  );
}

export interface ToolkitUsageDisplay {
  used: number;
  limit: number;
  remaining: number;
  reached: boolean;
  usedLabel: string;
  remainingLabel: string;
  limitTitle: string;
  limitBody: string;
}

export function buildToolkitUsageDisplay(
  used: number,
  limit: number = MAX_DAILY_TOOLKIT_REQUESTS,
  language: 'en' | 'hi' = 'en'
): ToolkitUsageDisplay {
  const safeLimit = limit > 0 ? limit : MAX_DAILY_TOOLKIT_REQUESTS;
  const safeUsed = Math.max(0, Math.min(safeLimit, Math.round(Number(used) || 0)));
  const remaining = Math.max(0, safeLimit - safeUsed);
  const reached = remaining <= 0;
  const hi = language === 'hi';

  return {
    used: safeUsed,
    limit: safeLimit,
    remaining,
    reached,
    usedLabel: hi
      ? `दैनिक AI अनुरोध: ${safeUsed}/${safeLimit}`
      : `Daily AI Requests: ${safeUsed}/${safeLimit}`,
    remainingLabel: hi
      ? `${remaining} अनुरोध शेष`
      : `${remaining} ${remaining === 1 ? 'Request' : 'Requests'} Remaining`,
    limitTitle: hi ? TOOLKIT_LIMIT_REACHED_TITLE_HI : TOOLKIT_LIMIT_REACHED_TITLE,
    limitBody: hi ? TOOLKIT_LIMIT_REACHED_MESSAGE_HI : TOOLKIT_LIMIT_REACHED_MESSAGE,
  };
}
