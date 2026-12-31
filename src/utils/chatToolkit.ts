import type {
  HandwrittenNoteData,
  MindMapData,
  QuestionPaperData,
  QuizData,
  ShortNotesData,
  StickyNote,
  StickyNoteColor,
  StudyPlan,
} from '../types.ts';
import type { ToolkitCatalogId } from './toolkitSelection.ts';

export type StickyBoardTheme = 'pastel' | 'colorful' | 'minimal';
export type NotesCardStyle = 'clean' | 'exam' | 'compact';
export type MindMapVisualStyle = 'classic' | 'vibrant' | 'minimal';
export type HandwrittenPaperTheme = 'classic-ruled' | 'warm-cream';

export interface AssignmentNoteQuestion {
  number: number;
  question: string;
  answer: string;
  marks?: number;
}

export interface AssignmentNotesData {
  title: string;
  subject: string;
  studentClass: string;
  summary: string;
  questions: AssignmentNoteQuestion[];
}

export interface HandwrittenBundleData {
  title: string;
  subject: string;
  detailLevel: 'short' | 'detailed';
  paperTheme: HandwrittenPaperTheme;
  pages: HandwrittenNoteData[];
}

export interface InlineToolkitBundle {
  version: 1;
  topic: string;
  prompt: string;
  medium: 'en' | 'hi';
  level: string;
  tools: ToolkitCatalogId[];
  results: Partial<{
    'short-notes': ShortNotesData;
    'assignment-builder': AssignmentNotesData;
    'sticky-notes': { notes: StickyNote[]; theme?: StickyBoardTheme };
    mindmap: MindMapData & { style?: MindMapVisualStyle; detailed?: boolean };
    flashcards: { title?: string; subject?: string; cards: { id?: string; front: string; back: string }[] };
    quiz: QuizData;
    'question-paper': QuestionPaperData;
    'study-planner': StudyPlan;
    handwritten: HandwrittenBundleData;
  }>;
  errors?: Record<string, string>;
  uiPrefs?: {
    stickyTheme?: StickyBoardTheme;
    notesStyle?: NotesCardStyle;
    mindMapStyle?: MindMapVisualStyle;
    paperTheme?: HandwrittenPaperTheme;
  };
  generatedAt: number;
}

export interface ToolkitPromptDirectives {
  stickyCount: number;
  handwrittenPages: number;
  detailLevel: 'short' | 'detailed';
  flashcardCount: number;
  quizCount: number;
  totalMarks: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  subject: string;
  studentClass?: string;
  stylePreference: string;
  stickyTheme?: StickyBoardTheme;
  notesStyle?: NotesCardStyle;
  mindMapStyle?: MindMapVisualStyle;
  paperTheme?: HandwrittenPaperTheme;
}

const SUBJECT_PATTERNS: { pattern: RegExp; subject: string }[] = [
  { pattern: /\b(biology|bio|photosynthesis|cell|dna|human body|plant|ecology)\b/i, subject: 'Biology' },
  { pattern: /\b(physics|electricity|magnetism|optics|motion|force|newton|thermodynamics)\b/i, subject: 'Physics' },
  { pattern: /\b(chemistry|chem|acid|base|atom|molecule|reaction|periodic)\b/i, subject: 'Chemistry' },
  { pattern: /\b(math|maths|mathematics|algebra|geometry|calculus|trigonometry|quadratic)\b/i, subject: 'Mathematics' },
  { pattern: /\b(history|french revolution|mughal|gandhi|world war|independence|civics)\b/i, subject: 'History' },
  { pattern: /\b(geography|climate|river|soil|monsoon|continent|earth)\b/i, subject: 'Geography' },
  { pattern: /\b(english|grammar|essay|poem|literature|tense)\b/i, subject: 'English' },
  { pattern: /\b(hindi|हिंदी|व्याकरण|निबंध|कविता)\b/i, subject: 'Hindi' },
  { pattern: /\b(computer|coding|python|javascript|programming|algorithm|sql)\b/i, subject: 'Computer Science' },
  { pattern: /\b(economics|gdp|inflation|market|demand|supply)\b/i, subject: 'Economics' },
  { pattern: /\b(science|विज्ञान)\b/i, subject: 'Science' },
];

export function clampHandwrittenPages(n: number): number {
  if (!Number.isFinite(n)) return 5;
  return Math.max(1, Math.min(20, Math.round(n)));
}

export function clampStickyNoteCount(n: number): number {
  if (!Number.isFinite(n)) return 6;
  return Math.max(3, Math.min(12, Math.round(n)));
}

/**
 * Extracts counts, subject, class, detail level, and visual style hints from natural user chat prompts.
 */
export function parseToolkitPromptDirectives(rawPrompt: string): ToolkitPromptDirectives {
  const prompt = String(rawPrompt || '').trim();
  const lower = prompt.toLowerCase();

  // Handwritten page count (e.g., "10 pages of handwritten notes", "5-page notebook", "12 पेज")
  let handwrittenPages = 3;
  const pageMatch =
    prompt.match(/\b(\d{1,2})\s*(?:-\s*)?(?:pages?|pgs?|sheets?|पेज|पृष्ठ)\b/i);
  if (pageMatch) {
    handwrittenPages = clampHandwrittenPages(Number(pageMatch[1]));
  }

  // Sticky note count (e.g., "6 sticky notes", "8 flashcards")
  let stickyCount = 6;
  const stickyMatch = prompt.match(/\b(\d{1,2})\s*(?:sticky\s*notes?|notes?\s*cards?|स्टिकी\s*नोट्स?)\b/i);
  if (stickyMatch) {
    stickyCount = clampStickyNoteCount(Number(stickyMatch[1]));
  }

  let flashcardCount = 8;
  const flashMatch = prompt.match(/\b(\d{1,2})\s*(?:flash\s*cards?|cards?|फ़्लैशकार्ड)\b/i);
  if (flashMatch) {
    flashcardCount = Math.max(4, Math.min(20, Number(flashMatch[1])));
  }

  let quizCount = 6;
  const quizMatch = prompt.match(/\b(\d{1,2})\s*(?:questions?|mcqs?|quiz\s*questions?|प्रश्न)\b/i);
  if (quizMatch) {
    quizCount = Math.max(3, Math.min(12, Number(quizMatch[1])));
  }

  let totalMarks = 40;
  const marksMatch = prompt.match(/\b(\d{2,3})\s*(?:marks?|अंक)\b/i);
  if (marksMatch) {
    totalMarks = Math.max(10, Math.min(100, Number(marksMatch[1])));
  }

  // Detail level
  const isDetailed = /\b(detailed|complete|comprehensive|in-depth|full|thorough|विस्तृत|पूरा|संपूर्ण)\b/i.test(prompt);
  const isShort = /\b(short|brief|quick|concise|compact|summary|संक्षिप्त|छोटा)\b/i.test(prompt);
  const detailLevel: 'short' | 'detailed' = isDetailed && !isShort ? 'detailed' : isDetailed ? 'detailed' : 'short';

  // Difficulty
  let difficulty: 'Easy' | 'Medium' | 'Hard' = 'Medium';
  if (/\b(easy|beginner|basic|simple|आसान)\b/i.test(prompt)) difficulty = 'Easy';
  else if (/\b(hard|difficult|advanced|tough|challenging|कठिन)\b/i.test(prompt)) difficulty = 'Hard';

  // Subject
  let subject = 'General';
  for (const entry of SUBJECT_PATTERNS) {
    if (entry.pattern.test(prompt)) {
      subject = entry.subject;
      break;
    }
  }

  // Class level
  let studentClass: string | undefined;
  const classMatch = prompt.match(/\b(?:class|grade|std|कक्षा)\s*(\d{1,2})\b/i);
  if (classMatch) {
    studentClass = `Class ${classMatch[1]}`;
  } else if (/\b(college|ug|undergraduate|bsc|btech|ba|bcom)\b/i.test(prompt)) {
    studentClass = 'College / UG';
  }

  // Visual customization hints
  let stickyTheme: StickyBoardTheme | undefined;
  if (/\b(colorful|colourful|vibrant|bright|rainbow|रंगीन)\b/i.test(lower)) stickyTheme = 'colorful';
  else if (/\b(minimal|clean|simple|monochrome|सादा)\b/i.test(lower)) stickyTheme = 'minimal';
  else if (/\b(pastel|soft|पेस्टल)\b/i.test(lower)) stickyTheme = 'pastel';

  let notesStyle: NotesCardStyle | undefined;
  if (/\b(professional|clean|structured|formal)\b/i.test(lower)) notesStyle = 'clean';
  else if (/\b(exam|revision|bullet|highlight)\b/i.test(lower)) notesStyle = 'exam';
  else if (/\b(compact|dense|minimal)\b/i.test(lower)) notesStyle = 'compact';

  let mindMapStyle: MindMapVisualStyle | undefined;
  if (/\b(colorful|colourful|vibrant|bright|रंगीन)\b/i.test(lower)) mindMapStyle = 'vibrant';
  else if (/\b(minimal|clean|simple)\b/i.test(lower)) mindMapStyle = 'minimal';
  else if (/\b(classic|structured)\b/i.test(lower)) mindMapStyle = 'classic';

  let paperTheme: HandwrittenPaperTheme | undefined;
  if (/\b(cream|warm|vintage|yellowed|aesthetic)\b/i.test(lower)) paperTheme = 'warm-cream';
  else if (/\b(notebook|ruled|clean notebook|classic|white)\b/i.test(lower)) paperTheme = 'classic-ruled';

  const styleHints: string[] = [];
  if (stickyTheme) styleHints.push(`sticky board style: ${stickyTheme}`);
  if (notesStyle) styleHints.push(`notes style: ${notesStyle}`);
  if (mindMapStyle) styleHints.push(`mind map style: ${mindMapStyle}`);
  if (paperTheme) styleHints.push(`notebook layout: ${paperTheme}`);
  if (detailLevel === 'detailed') styleHints.push('detailed depth');

  return {
    stickyCount,
    handwrittenPages,
    detailLevel,
    flashcardCount,
    quizCount,
    totalMarks,
    difficulty,
    subject,
    studentClass,
    stylePreference: styleHints.join(', '),
    stickyTheme,
    notesStyle,
    mindMapStyle,
    paperTheme,
  };
}

export interface LocalRedesignAction {
  stickyTheme?: StickyBoardTheme;
  notesStyle?: NotesCardStyle;
  mindMapStyle?: MindMapVisualStyle;
  paperTheme?: HandwrittenPaperTheme;
  message: string;
}

/**
 * Detects pure visual-style follow-up commands so users can instantly restyle
 * the latest generated chat card without consuming an AI request!
 */
export function detectLocalRedesignCommand(
  rawPrompt: string,
  bundle: InlineToolkitBundle | null | undefined
): LocalRedesignAction | null {
  if (!bundle) return null;
  const lower = String(rawPrompt || '').trim().toLowerCase();
  if (!lower || lower.length > 120) return null;

  const isStyleCommand =
    /\b(make|turn|change|switch|use|style|redesign|layout|theme|look|color|colour)\b/i.test(lower) &&
    !/\b(create|generate|write|build|new|another|about|on)\b/i.test(lower);

  if (!isStyleCommand) return null;

  if (bundle.results.mindmap && /mind\s*map|माइंड\s*मैप/i.test(lower)) {
    if (/colorful|colourful|vibrant|bright|रंगीन/i.test(lower)) {
      return { mindMapStyle: 'vibrant', message: 'Updated your Mind Map to vibrant branch colors.' };
    }
    if (/minimal|clean|simple/i.test(lower)) {
      return { mindMapStyle: 'minimal', message: 'Updated your Mind Map to a minimal layout.' };
    }
    if (/classic/i.test(lower)) {
      return { mindMapStyle: 'classic', message: 'Updated your Mind Map to the classic structured theme.' };
    }
  }

  if (bundle.results['sticky-notes'] && /sticky|स्टिकी/i.test(lower)) {
    if (/colorful|colourful|vibrant|bright|rainbow|रंगीन/i.test(lower)) {
      return { stickyTheme: 'colorful', message: 'Updated your Sticky Notes board to a colorful theme.' };
    }
    if (/pastel|soft/i.test(lower)) {
      return { stickyTheme: 'pastel', message: 'Updated your Sticky Notes board to a pastel theme.' };
    }
    if (/minimal|clean|simple/i.test(lower)) {
      return { stickyTheme: 'minimal', message: 'Updated your Sticky Notes board to a minimal layout.' };
    }
  }

  if (bundle.results.handwritten && /notebook|ruled|cream|warm|paper|page|handwritten/i.test(lower)) {
    if (/cream|warm|vintage/i.test(lower)) {
      return { paperTheme: 'warm-cream', message: 'Switched your Handwritten Notes to warm cream paper.' };
    }
    if (/clean|classic|ruled|white|notebook/i.test(lower)) {
      return { paperTheme: 'classic-ruled', message: 'Switched your Handwritten Notes to a clean classic ruled notebook layout.' };
    }
  }

  if (bundle.results['short-notes'] && /study-notes|study\s*notes|short\s*notes|notes/i.test(lower)) {
    if (/professional|clean/i.test(lower)) {
      return { notesStyle: 'clean', message: 'Restyled your Short Notes with a clean professional study design.' };
    }
    if (/exam|highlight/i.test(lower)) {
      return { notesStyle: 'exam', message: 'Restyled your Short Notes with exam-focused highlights.' };
    }
    if (/compact|minimal/i.test(lower)) {
      return { notesStyle: 'compact', message: 'Switched your Short Notes to a compact revision layout.' };
    }
  }

  if (bundle.results['sticky-notes'] && /color|colour|pastel|vibrant/i.test(lower)) {
    if (/colorful|colourful|vibrant|bright|rainbow/i.test(lower)) {
      return { stickyTheme: 'colorful', message: 'Updated your Sticky Notes board to a colorful theme.' };
    }
    if (/pastel|soft/i.test(lower)) {
      return { stickyTheme: 'pastel', message: 'Updated your Sticky Notes board to a pastel theme.' };
    }
  }

  return null;
}

export function formatToolkitResultSummary(bundle: InlineToolkitBundle): string {
  const parts: string[] = [];
  const topic = bundle.topic || 'Study Material';

  if (bundle.results['short-notes']) {
    const sn = bundle.results['short-notes'];
    parts.push(`Short Notes: ${sn.title || topic}`);
    if (sn.summary) parts.push(sn.summary);
  }
  if (bundle.results['assignment-builder']) {
    const ab = bundle.results['assignment-builder'];
    parts.push(`Assignment Notes: ${ab.title || topic} (${ab.questions?.length ?? 0} questions)`);
  }
  if (bundle.results['sticky-notes']) {
    const count = bundle.results['sticky-notes'].notes?.length ?? 0;
    parts.push(`Sticky Notes: ${count} cards on "${topic}"`);
  }
  if (bundle.results.mindmap) {
    const branches = bundle.results.mindmap.root?.children?.length ?? 0;
    parts.push(`Mind Map: ${bundle.results.mindmap.title || topic} (${branches} main branches)`);
  }
  if (bundle.results.flashcards) {
    parts.push(`Smart Flashcards: ${bundle.results.flashcards.cards?.length ?? 0} cards`);
  }
  if (bundle.results.quiz) {
    parts.push(`Quiz Generator: ${bundle.results.quiz.questions?.length ?? 0} questions`);
  }
  if (bundle.results['question-paper']) {
    const qp = bundle.results['question-paper'];
    parts.push(`Question Paper: ${qp.title || topic} (${qp.totalMarks || 0} marks)`);
  }
  if (bundle.results['study-planner']) {
    const sp = bundle.results['study-planner'];
    parts.push(`Study Planner: ${sp.title || topic} (${sp.tasks?.length ?? 0} sessions)`);
  }
  if (bundle.results.handwritten) {
    const hw = bundle.results.handwritten;
    parts.push(`Handwritten Notes: ${hw.pages?.length ?? 0} notebook pages on "${hw.title || topic}"`);
  }

  return parts.length > 0
    ? parts.join('\n')
    : `Generated study materials for "${topic}".`;
}

export function normalizeStickyNotesList(rawNotes: unknown, fallbackSubject: string): StickyNote[] {
  if (!Array.isArray(rawNotes)) return [];
  const palette: StickyNoteColor[] = ['sky', 'lavender', 'lemon', 'mint', 'peach'];
  const now = Date.now();
  return rawNotes
    .map((entry, idx) => {
      const obj = (entry ?? {}) as Record<string, unknown>;
      const title = String(obj.title ?? '').trim() || `Note ${idx + 1}`;
      const content = String(obj.content ?? '').trim();
      if (!content) return null;
      const rawColor = String(obj.color ?? '').toLowerCase() as StickyNoteColor;
      const color: StickyNoteColor = palette.includes(rawColor) ? rawColor : palette[idx % palette.length];
      const rawCat = String(obj.category ?? 'Key Point');
      const category =
        rawCat === 'Definition' || rawCat === 'Formula' || rawCat === 'Reminder' || rawCat === 'Key Point'
          ? rawCat
          : 'Key Point';
      return {
        id: String(obj.id ?? `sticky-${now}-${idx}`),
        title,
        content,
        category,
        color,
        subject: String(obj.subject ?? fallbackSubject ?? 'Study'),
        createdAt: now,
        updatedAt: now,
      } satisfies StickyNote;
    })
    .filter((n): n is StickyNote => n !== null);
}

const BUNDLE_STORAGE_KEY = 'your_ai_inline_toolkit_bundles_v1';

export function loadInlineToolkitBundles(): Record<string, InlineToolkitBundle> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(BUNDLE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, InlineToolkitBundle>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveInlineToolkitBundle(messageId: string, bundle: InlineToolkitBundle): void {
  try {
    if (typeof localStorage === 'undefined' || !messageId) return;
    const existing = loadInlineToolkitBundles();
    existing[messageId] = bundle;
    // Keep last 40 bundles so storage stays lightweight
    const entries = Object.entries(existing).sort(
      (a, b) => (b[1]?.generatedAt ?? 0) - (a[1]?.generatedAt ?? 0)
    );
    const trimmed = Object.fromEntries(entries.slice(0, 40));
    localStorage.setItem(BUNDLE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors gracefully
  }
}
