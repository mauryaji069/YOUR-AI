// Complete 42-option Study Material Catalog, Dynamic Settings Schema,
// Exact Question Paper Marks Distributor, and Long-Lecture Chunking Engine.

import type { TranscriptSegment } from './videoParser';

export type StudyCategoryId =
  | 'notes'
  | 'visual'
  | 'quick'
  | 'questions'
  | 'lecture';

export type StudyMaterialId =
  // A. Notes (10)
  | 'handwritten-style-notes'
  | 'short-notes'
  | 'detailed-notes'
  | 'chapter-notes'
  | 'topic-wise-notes'
  | 'revision-notes'
  | 'easy-language-notes'
  | 'exam-oriented-notes'
  | 'important-points'
  | 'summary-notes'
  // B. Visual Learning (8)
  | 'mind-maps'
  | 'flowcharts'
  | 'concept-maps'
  | 'diagrams'
  | 'timelines'
  | 'infographics'
  | 'tables-comparisons'
  | 'process-charts'
  // C. Quick Study Material (6)
  | 'sticky-notes'
  | 'flashcards'
  | 'formula-sheets'
  | 'important-definitions'
  | 'key-terms'
  | 'quick-revision-cards'
  // D. Questions & Tests (12)
  | 'mcqs'
  | 'short-answer-questions'
  | 'long-answer-questions'
  | 'very-short-answer-questions'
  | 'fill-in-the-blanks'
  | 'true-or-false'
  | 'match-the-following'
  | 'question-paper'
  | 'practice-test'
  | 'chapter-test'
  | 'important-exam-questions'
  | 'answers-with-explanations'
  // E. Lecture Content (6)
  | 'complete-transcript'
  | 'lecture-summary'
  | 'topic-wise-transcript'
  | 'key-takeaways'
  | 'important-timestamps'
  | 'simple-explanation';

export type StudyOutputRenderer =
  | 'markdown'
  | 'handwritten'
  | 'sticky'
  | 'mindmap'
  | 'diagram'
  | 'flashcards'
  | 'quiz'
  | 'question-paper'
  | 'transcript';

export interface StudyCategoryMeta {
  id: StudyCategoryId;
  code: string;
  label: string;
  labelHi: string;
  description: string;
}

export const STUDY_CATEGORIES: ReadonlyArray<StudyCategoryMeta> = [
  { id: 'notes', code: 'A', label: 'Notes', labelHi: 'नोट्स', description: 'Structured written study notes' },
  { id: 'visual', code: 'B', label: 'Visual Learning', labelHi: 'विज़ुअल लर्निंग', description: 'Mind maps, flowcharts, timelines & diagrams' },
  { id: 'quick', code: 'C', label: 'Quick Study Material', labelHi: 'त्वरित अध्ययन', description: 'Sticky notes, flashcards, formulas & terms' },
  { id: 'questions', code: 'D', label: 'Questions & Tests', labelHi: 'प्रश्न व टेस्ट', description: 'MCQs, papers, tests & answer keys' },
  { id: 'lecture', code: 'E', label: 'Lecture Content', labelHi: 'लेक्चर सामग्री', description: 'Transcripts, summaries & timestamps' },
];

export interface StudyMaterialMeta {
  id: StudyMaterialId;
  number: number;
  category: StudyCategoryId;
  label: string;
  labelHi: string;
  description: string;
  renderer: StudyOutputRenderer;
  lectureOnly?: boolean;
  /** Which dynamic settings are actually relevant for this selection */
  settings: {
    pageOptions?: readonly number[];
    defaultPages?: number;
    stickyCountOptions?: readonly number[];
    defaultStickyCount?: number;
    hasStyle?: boolean;
    hasNotesFormat?: boolean;
    hasDetailIncludes?: boolean;
    hasQuestionConfig?: boolean;
    hasCardCount?: boolean;
    cardCountOptions?: readonly number[];
    defaultCardCount?: number;
    hasTranscriptVariant?: boolean;
  };
}

export const HANDWRITTEN_PAGE_OPTIONS = [1, 2, 5, 10, 15, 20] as const;
export const SHORT_NOTES_PAGE_OPTIONS = [1, 2, 3, 5, 10] as const;
export const DETAILED_NOTES_PAGE_OPTIONS = [2, 5, 10, 15, 20] as const;
export const STICKY_COUNT_OPTIONS = [1, 5, 10, 15, 20, 25, 30] as const;
export const QUESTION_COUNT_OPTIONS = [10, 20, 30, 40] as const;
export const QUESTION_MARKS_OPTIONS = [20, 50, 100] as const;
export const CARD_COUNT_OPTIONS = [6, 10, 15, 20, 30] as const;
export const HANDWRITTEN_STYLES = ['Notebook', 'School Notes', 'Clean Handwritten'] as const;
export const STUDY_LANGUAGES = ['English', 'Hindi', 'Hinglish'] as const;
export const NOTES_DIFFICULTIES = ['Easy', 'Medium', 'Advanced'] as const;
export const QUESTION_DIFFICULTIES = ['Easy', 'Medium', 'Hard', 'Mixed'] as const;
export const QUESTION_PAPER_TYPES = [
  'MCQ',
  'Very Short Answer',
  'Short Answer',
  'Long Answer',
  'Mixed Question Paper',
] as const;
export const TRANSCRIPT_VARIANTS = [
  { id: 'full', label: 'Full Transcript' },
  { id: 'clean', label: 'Clean Transcript' },
  { id: 'topic-wise', label: 'Topic-wise Transcript' },
  { id: 'timestamped', label: 'With Timestamps' },
  { id: 'hindi', label: 'Hindi Transcript' },
  { id: 'english', label: 'English Transcript' },
] as const;

export type TranscriptVariantId = (typeof TRANSCRIPT_VARIANTS)[number]['id'];
export type HandwrittenStyle = (typeof HANDWRITTEN_STYLES)[number];
export type StudyLanguage = (typeof STUDY_LANGUAGES)[number];
export type NotesDifficulty = (typeof NOTES_DIFFICULTIES)[number];
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];
export type QuestionPaperType = (typeof QUESTION_PAPER_TYPES)[number];

export const STUDY_MATERIALS: ReadonlyArray<StudyMaterialMeta> = [
  // A. NOTES (10)
  {
    id: 'handwritten-style-notes',
    number: 1,
    category: 'notes',
    label: 'Handwritten-Style Notes',
    labelHi: 'हैंडराइटिंग-स्टाइल नोट्स',
    description: 'Organized notebook pages in a handwriting-style font',
    renderer: 'handwritten',
    settings: { pageOptions: HANDWRITTEN_PAGE_OPTIONS, defaultPages: 2, hasStyle: true },
  },
  {
    id: 'short-notes',
    number: 2,
    category: 'notes',
    label: 'Short Notes',
    labelHi: 'शॉर्ट नोट्स',
    description: 'Concise or exam-focused rapid study notes',
    renderer: 'markdown',
    settings: { pageOptions: SHORT_NOTES_PAGE_OPTIONS, defaultPages: 2, hasNotesFormat: true },
  },
  {
    id: 'detailed-notes',
    number: 3,
    category: 'notes',
    label: 'Detailed Notes',
    labelHi: 'विस्तृत नोट्स',
    description: 'Full explanations with definitions, examples & key points',
    renderer: 'markdown',
    settings: { pageOptions: DETAILED_NOTES_PAGE_OPTIONS, defaultPages: 5, hasDetailIncludes: true },
  },
  {
    id: 'chapter-notes',
    number: 4,
    category: 'notes',
    label: 'Chapter Notes',
    labelHi: 'अध्याय नोट्स',
    description: 'Structured chapter-by-chapter study coverage',
    renderer: 'markdown',
    settings: { pageOptions: DETAILED_NOTES_PAGE_OPTIONS, defaultPages: 5 },
  },
  {
    id: 'topic-wise-notes',
    number: 5,
    category: 'notes',
    label: 'Topic-wise Notes',
    labelHi: 'विषयवार नोट्स',
    description: 'Separate headings and points for every subtopic',
    renderer: 'markdown',
    settings: { pageOptions: SHORT_NOTES_PAGE_OPTIONS, defaultPages: 3 },
  },
  {
    id: 'revision-notes',
    number: 6,
    category: 'notes',
    label: 'Revision Notes',
    labelHi: 'रिवीज़न नोट्स',
    description: 'High-yield bullet notes for last-minute review',
    renderer: 'markdown',
    settings: { pageOptions: SHORT_NOTES_PAGE_OPTIONS, defaultPages: 2 },
  },
  {
    id: 'easy-language-notes',
    number: 7,
    category: 'notes',
    label: 'Easy Language Notes',
    labelHi: 'सरल भाषा नोट्स',
    description: 'Beginner-friendly notes with simple everyday examples',
    renderer: 'markdown',
    settings: { pageOptions: SHORT_NOTES_PAGE_OPTIONS, defaultPages: 2 },
  },
  {
    id: 'exam-oriented-notes',
    number: 8,
    category: 'notes',
    label: 'Exam-Oriented Notes',
    labelHi: 'परीक्षा-उन्मुख नोट्स',
    description: 'Key scoring points, keywords & expected question hints',
    renderer: 'markdown',
    settings: { pageOptions: SHORT_NOTES_PAGE_OPTIONS, defaultPages: 3 },
  },
  {
    id: 'important-points',
    number: 9,
    category: 'notes',
    label: 'Important Points',
    labelHi: 'महत्वपूर्ण बिंदु',
    description: 'Numbered list of must-remember facts and rules',
    renderer: 'markdown',
    settings: {},
  },
  {
    id: 'summary-notes',
    number: 10,
    category: 'notes',
    label: 'Summary Notes',
    labelHi: 'सारांश नोट्स',
    description: 'Compact overview capturing the entire core idea',
    renderer: 'markdown',
    settings: { pageOptions: SHORT_NOTES_PAGE_OPTIONS, defaultPages: 1 },
  },

  // B. VISUAL LEARNING (8) — No page selector!
  {
    id: 'mind-maps',
    number: 11,
    category: 'visual',
    label: 'Mind Maps',
    labelHi: 'माइंड मैप',
    description: 'Zoomable visual hierarchy of topic, branches & subtopics',
    renderer: 'mindmap',
    settings: {},
  },
  {
    id: 'flowcharts',
    number: 12,
    category: 'visual',
    label: 'Flowcharts',
    labelHi: 'फ़्लोचार्ट',
    description: 'Directional step-by-step process & decision chart',
    renderer: 'diagram',
    settings: {},
  },
  {
    id: 'concept-maps',
    number: 13,
    category: 'visual',
    label: 'Concept Maps',
    labelHi: 'कॉन्सेप्ट मैप',
    description: 'Connected concepts showing how ideas relate',
    renderer: 'diagram',
    settings: {},
  },
  {
    id: 'diagrams',
    number: 14,
    category: 'visual',
    label: 'Diagrams',
    labelHi: 'आरेख / डायग्राम',
    description: 'Labeled structural schematic & component breakdown',
    renderer: 'diagram',
    settings: {},
  },
  {
    id: 'timelines',
    number: 15,
    category: 'visual',
    label: 'Timelines',
    labelHi: 'टाइमलाइन',
    description: 'Chronological events, milestones, or sequence stages',
    renderer: 'diagram',
    settings: {},
  },
  {
    id: 'infographics',
    number: 16,
    category: 'visual',
    label: 'Infographics',
    labelHi: 'इंफ़ोग्राफ़िक',
    description: 'Visual summary grid of key concepts, numbers & rules',
    renderer: 'diagram',
    settings: {},
  },
  {
    id: 'tables-comparisons',
    number: 17,
    category: 'visual',
    label: 'Tables and Comparisons',
    labelHi: 'तालिकाएँ व तुलना',
    description: 'Side-by-side comparison tables and differences',
    renderer: 'markdown',
    settings: {},
  },
  {
    id: 'process-charts',
    number: 18,
    category: 'visual',
    label: 'Process Charts',
    labelHi: 'प्रोसेस चार्ट',
    description: 'Sequential workflow stages from input to outcome',
    renderer: 'diagram',
    settings: {},
  },

  // C. QUICK STUDY MATERIAL (6)
  {
    id: 'sticky-notes',
    number: 19,
    category: 'quick',
    label: 'Sticky Notes',
    labelHi: 'स्टिकी नोट्स',
    description: 'Colorful digital concept, definition & formula cards',
    renderer: 'sticky',
    settings: { stickyCountOptions: STICKY_COUNT_OPTIONS, defaultStickyCount: 10 },
  },
  {
    id: 'flashcards',
    number: 20,
    category: 'quick',
    label: 'Flashcards',
    labelHi: 'फ़्लैशकार्ड',
    description: 'Interactive flip cards for active recall revision',
    renderer: 'flashcards',
    settings: { hasCardCount: true, cardCountOptions: CARD_COUNT_OPTIONS, defaultCardCount: 10 },
  },
  {
    id: 'formula-sheets',
    number: 21,
    category: 'quick',
    label: 'Formula Sheets',
    labelHi: 'सूत्र शीट',
    description: 'Equations, units, laws & key mathematical rules',
    renderer: 'markdown',
    settings: {},
  },
  {
    id: 'important-definitions',
    number: 22,
    category: 'quick',
    label: 'Important Definitions',
    labelHi: 'महत्वपूर्ण परिभाषाएँ',
    description: 'Clear exam-ready definitions of essential terms',
    renderer: 'markdown',
    settings: {},
  },
  {
    id: 'key-terms',
    number: 23,
    category: 'quick',
    label: 'Key Terms',
    labelHi: 'प्रमुख शब्दावली',
    description: 'Alphabetical glossary of vocabulary & concepts',
    renderer: 'markdown',
    settings: {},
  },
  {
    id: 'quick-revision-cards',
    number: 24,
    category: 'quick',
    label: 'Quick Revision Cards',
    labelHi: 'त्वरित रिवीज़न कार्ड',
    description: 'One-glance memory cards with formulas and hooks',
    renderer: 'sticky',
    settings: { stickyCountOptions: STICKY_COUNT_OPTIONS, defaultStickyCount: 10 },
  },

  // D. QUESTIONS AND TESTS (12)
  {
    id: 'mcqs',
    number: 25,
    category: 'questions',
    label: 'Multiple Choice Questions (MCQs)',
    labelHi: 'बहुविकल्पीय प्रश्न (MCQs)',
    description: '4-option MCQs with answers, explanations & score check',
    renderer: 'quiz',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'short-answer-questions',
    number: 26,
    category: 'questions',
    label: 'Short Answer Questions',
    labelHi: 'लघु उत्तरीय प्रश्न',
    description: '2–3 sentence exam questions with crisp model answers',
    renderer: 'markdown',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'long-answer-questions',
    number: 27,
    category: 'questions',
    label: 'Long Answer Questions',
    labelHi: 'दीर्घ उत्तरीय प्रश्न',
    description: 'Detailed analytical questions with structured answers',
    renderer: 'markdown',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'very-short-answer-questions',
    number: 28,
    category: 'questions',
    label: 'Very Short Answer Questions',
    labelHi: 'अति लघु उत्तरीय प्रश्न',
    description: '1-mark factual questions & concise answers',
    renderer: 'markdown',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'fill-in-the-blanks',
    number: 29,
    category: 'questions',
    label: 'Fill in the Blanks',
    labelHi: 'रिक्त स्थान भरें',
    description: 'Targeted completion exercises with answer key',
    renderer: 'markdown',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'true-or-false',
    number: 30,
    category: 'questions',
    label: 'True or False',
    labelHi: 'सही या गलत',
    description: 'Conceptual statements with verified answers & reasons',
    renderer: 'markdown',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'match-the-following',
    number: 31,
    category: 'questions',
    label: 'Match the Following',
    labelHi: 'सुमेलित कीजिए',
    description: 'Two-column matching sets with answer key',
    renderer: 'markdown',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'question-paper',
    number: 32,
    category: 'questions',
    label: 'Question Paper',
    labelHi: 'प्रश्न पत्र',
    description: 'Full exam paper with exact mark distribution & timer',
    renderer: 'question-paper',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'practice-test',
    number: 33,
    category: 'questions',
    label: 'Practice Test',
    labelHi: 'अभ्यास परीक्षा',
    description: 'Timed mixed test paper with marking scheme',
    renderer: 'question-paper',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'chapter-test',
    number: 34,
    category: 'questions',
    label: 'Chapter Test',
    labelHi: 'अध्याय परीक्षा',
    description: 'Complete chapter assessment with exact marks',
    renderer: 'question-paper',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'important-exam-questions',
    number: 35,
    category: 'questions',
    label: 'Important Exam Questions',
    labelHi: 'महत्वपूर्ण परीक्षा प्रश्न',
    description: 'High-priority expected exam questions with answers',
    renderer: 'markdown',
    settings: { hasQuestionConfig: true },
  },
  {
    id: 'answers-with-explanations',
    number: 36,
    category: 'questions',
    label: 'Answers with Explanations',
    labelHi: 'व्याख्या सहित उत्तर',
    description: 'Step-by-step solved questions and concept notes',
    renderer: 'markdown',
    settings: { hasQuestionConfig: true },
  },

  // E. LECTURE CONTENT (6)
  {
    id: 'complete-transcript',
    number: 37,
    category: 'lecture',
    label: 'Complete Lecture Transcript',
    labelHi: 'पूर्ण लेक्चर ट्रांसक्रिप्ट',
    description: 'Full, clean, timestamped, or translated transcript',
    renderer: 'transcript',
    lectureOnly: true,
    settings: { hasTranscriptVariant: true },
  },
  {
    id: 'lecture-summary',
    number: 38,
    category: 'lecture',
    label: 'Lecture Summary',
    labelHi: 'लेक्चर सारांश',
    description: 'Structured overview of the complete session',
    renderer: 'markdown',
    settings: {},
  },
  {
    id: 'topic-wise-transcript',
    number: 39,
    category: 'lecture',
    label: 'Topic-wise Transcript',
    labelHi: 'विषयवार ट्रांसक्रिप्ट',
    description: 'Transcript grouped cleanly under topic headings',
    renderer: 'transcript',
    lectureOnly: true,
    settings: { hasTranscriptVariant: true },
  },
  {
    id: 'key-takeaways',
    number: 40,
    category: 'lecture',
    label: 'Key Takeaways',
    labelHi: 'मुख्य निष्कर्ष',
    description: 'Actionable highlights and must-know conclusions',
    renderer: 'markdown',
    settings: {},
  },
  {
    id: 'important-timestamps',
    number: 41,
    category: 'lecture',
    label: 'Important Timestamps',
    labelHi: 'महत्वपूर्ण टाइमस्टैम्प',
    description: 'Real clickable timestamps for key lecture moments',
    renderer: 'markdown',
    lectureOnly: true,
    settings: {},
  },
  {
    id: 'simple-explanation',
    number: 42,
    category: 'lecture',
    label: 'Lecture Explanation in Simple Language',
    labelHi: 'सरल भाषा में व्याख्या',
    description: 'Plain-language teacher walkthrough with analogies',
    renderer: 'markdown',
    settings: {},
  },
];

export const STUDY_MATERIAL_MAP = new Map<StudyMaterialId, StudyMaterialMeta>(
  STUDY_MATERIALS.map((m) => [m.id, m])
);

export function getStudyMaterialMeta(id: StudyMaterialId): StudyMaterialMeta | undefined {
  return STUDY_MATERIAL_MAP.get(id);
}

export interface OutputConfigState {
  pages?: number;
  stickyCount?: number;
  cardCount?: number;
  language: StudyLanguage;
  difficulty: NotesDifficulty;
  style: HandwrittenStyle;
  notesFormat: 'concise' | 'exam-focused';
  includeDefinitions: boolean;
  includeExamples: boolean;
  includeImportantPoints: boolean;
  // Question generator config
  questionCount: number;
  questionType: QuestionPaperType;
  totalMarks: number;
  questionDifficulty: QuestionDifficulty;
  includeAnswers: boolean;
  includeExplanations: boolean;
  includeAnswerKey: boolean;
  // Transcript config
  transcriptVariant: TranscriptVariantId;
}

export function getDefaultOutputConfig(id: StudyMaterialId, defaultLang: StudyLanguage = 'English'): OutputConfigState {
  const meta = STUDY_MATERIAL_MAP.get(id);
  return {
    pages: meta?.settings.defaultPages,
    stickyCount: meta?.settings.defaultStickyCount,
    cardCount: meta?.settings.defaultCardCount ?? 10,
    language: defaultLang,
    difficulty: 'Medium',
    style: 'Notebook',
    notesFormat: 'concise',
    includeDefinitions: true,
    includeExamples: true,
    includeImportantPoints: true,
    questionCount: id === 'mcqs' ? 20 : 20,
    questionType:
      id === 'mcqs'
        ? 'MCQ'
        : id === 'very-short-answer-questions'
          ? 'Very Short Answer'
          : id === 'short-answer-questions'
            ? 'Short Answer'
            : id === 'long-answer-questions'
              ? 'Long Answer'
              : 'Mixed Question Paper',
    totalMarks: id === 'question-paper' || id === 'chapter-test' ? 50 : 20,
    questionDifficulty: 'Mixed',
    includeAnswers: true,
    includeExplanations: true,
    includeAnswerKey: true,
    transcriptVariant: id === 'topic-wise-transcript' ? 'topic-wise' : 'clean',
  };
}

/* =====================================================================
   Exact Question Paper Marks Distribution Engine
   Guarantees sum(section.count * section.marksEach) === totalMarks
   AND sum(section.count) === questionCount whenever mathematically possible.
   ===================================================================== */

export interface QuestionSectionPlan {
  code: string;
  title: string;
  type: 'mcq' | 'very-short' | 'short' | 'long';
  count: number;
  marksEach: number;
  totalMarks: number;
}

export interface QuestionPaperBlueprint {
  totalMarks: number;
  questionCount: number;
  estimatedMinutes: number;
  exactMatch: boolean;
  sections: QuestionSectionPlan[];
}

export function buildQuestionPaperBlueprint(
  totalMarksRaw: number,
  questionCountRaw: number,
  questionType: QuestionPaperType
): QuestionPaperBlueprint {
  const totalMarks = Math.max(10, Math.round(totalMarksRaw || 50));
  const requestedCount = Math.max(1, Math.min(40, Math.round(questionCountRaw || 20)));
  // If requested count exceeds total marks, cap question count to totalMarks so every question is worth >= 1 mark
  const questionCount = Math.min(requestedCount, totalMarks);

  const allocateSingleType = (
    type: 'mcq' | 'very-short' | 'short' | 'long',
    title: string
  ): QuestionSectionPlan[] => {
    const baseMark = Math.floor(totalMarks / questionCount);
    const remainder = totalMarks - baseMark * questionCount;
    if (remainder === 0) {
      return [
        {
          code: 'A',
          title,
          type,
          count: questionCount,
          marksEach: baseMark,
          totalMarks,
        },
      ];
    }
    const lowerCount = questionCount - remainder;
    return [
      {
        code: 'A',
        title: `${title} (${baseMark} ${baseMark === 1 ? 'Mark' : 'Marks'} each)`,
        type,
        count: lowerCount,
        marksEach: baseMark,
        totalMarks: lowerCount * baseMark,
      },
      {
        code: 'B',
        title: `${title} (${baseMark + 1} Marks each)`,
        type,
        count: remainder,
        marksEach: baseMark + 1,
        totalMarks: remainder * (baseMark + 1),
      },
    ];
  };

  let sections: QuestionSectionPlan[];

  if (questionType === 'MCQ') {
    sections = allocateSingleType('mcq', 'Multiple Choice Questions');
  } else if (questionType === 'Very Short Answer') {
    sections = allocateSingleType('very-short', 'Very Short Answer Questions');
  } else if (questionType === 'Short Answer') {
    sections = allocateSingleType('short', 'Short Answer Questions');
  } else if (questionType === 'Long Answer') {
    sections = allocateSingleType('long', 'Long Answer Questions');
  } else {
    // Mixed Question Paper: intelligently pick integer marks (1, 2, 3, 5) to hit exact totalMarks & questionCount
    sections = buildMixedSections(totalMarks, questionCount);
  }

  const sumMarks = sections.reduce((s, sec) => s + sec.totalMarks, 0);
  const sumCount = sections.reduce((s, sec) => s + sec.count, 0);
  const estimatedMinutes = Math.max(
    15,
    Math.round(
      sections.reduce((mins, sec) => {
        const perQ =
          sec.type === 'mcq' ? 1.2 : sec.type === 'very-short' ? 1.8 : sec.type === 'short' ? 4 : 8;
        return mins + sec.count * perQ;
      }, 0) / 5
    ) * 5
  );

  return {
    totalMarks: sumMarks,
    questionCount: sumCount,
    estimatedMinutes,
    exactMatch: sumMarks === totalMarks && sumCount === requestedCount,
    sections,
  };
}

function buildMixedSections(totalMarks: number, n: number): QuestionSectionPlan[] {
  // Choose balanced counts across 4 sections: A (1-mark MCQ), B (2-mark Very Short), C (3-mark Short), D (5-mark Long)
  const avg = totalMarks / n;
  // Seed initial counts based on ratio
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;

  if (n < 4) {
    const baseType: QuestionSectionPlan['type'] = avg >= 4 ? 'long' : avg >= 2.5 ? 'short' : 'very-short';
    const baseMark = Math.floor(totalMarks / n);
    const rem = totalMarks % n;
    const shortList: QuestionSectionPlan[] = [
      {
        code: 'A',
        title: 'Mixed Questions',
        type: baseType,
        count: rem === 0 ? n : n - 1,
        marksEach: baseMark,
        totalMarks: (rem === 0 ? n : n - 1) * baseMark,
      },
    ];
    if (rem !== 0) {
      shortList.push({
        code: 'B',
        title: 'Analytical Question',
        type: 'long',
        count: 1,
        marksEach: baseMark + rem,
        totalMarks: baseMark + rem,
      });
    }
    return shortList;
  }

  // Target ideal proportions
  if (totalMarks === 100 && n === 40) {
    a = 15; b = 10; c = 10; d = 5; // 15 + 20 + 30 + 25 = 90 -> adjusted below
  } else {
    d = Math.max(1, Math.min(Math.floor(n * 0.2), Math.floor(totalMarks / 10)));
    c = Math.max(1, Math.floor(n * 0.25));
    b = Math.max(1, Math.floor(n * 0.25));
    a = Math.max(1, n - b - c - d);
  }

  const currentMarks = () => a * 1 + b * 2 + c * 3 + d * 5;

  // Greedily adjust counts while keeping sum = n to reach exact totalMarks
  let guard = 0;
  while (currentMarks() < totalMarks && guard < 200) {
    guard++;
    const diff = totalMarks - currentMarks();
    if (diff >= 4 && a > 1) { a--; d++; }
    else if (diff >= 3 && b > 1) { b--; d++; }
    else if (diff >= 2 && a > 1) { a--; c++; }
    else if (diff >= 1 && a > 0) { a--; b++; }
    else if (diff >= 1 && b > 0) { b--; c++; }
    else if (diff >= 2 && c > 0) { c--; d++; }
    else break;
  }

  while (currentMarks() > totalMarks && guard < 400) {
    guard++;
    const diff = currentMarks() - totalMarks;
    if (diff >= 4 && d > 1) { d--; a++; }
    else if (diff >= 3 && d > 1) { d--; b++; }
    else if (diff >= 2 && d > 0) { d--; c++; }
    else if (diff >= 2 && c > 1) { c--; a++; }
    else if (diff >= 1 && b > 1) { b--; a++; }
    else if (diff >= 1 && c > 0) { c--; b++; }
    else break;
  }

  const built: QuestionSectionPlan[] = [];
  const push = (type: QuestionSectionPlan['type'], title: string, count: number, marksEach: number) => {
    if (count <= 0) return;
    built.push({
      code: String.fromCharCode(65 + built.length),
      title,
      type,
      count,
      marksEach,
      totalMarks: count * marksEach,
    });
  };

  push('mcq', 'Multiple Choice Questions', a, 1);
  push('very-short', 'Very Short Answer Questions', b, 2);
  push('short', 'Short Answer Questions', c, 3);
  push('long', 'Long Answer Questions', d, 5);

  // Final safety: if average marks/question > 5 (e.g., 100 marks with only 10 questions), scale marks up cleanly!
  const remaining = totalMarks - currentMarks();
  if (remaining !== 0 && built.length > 0) {
    const last = built[built.length - 1];
    const perLastAdd = Math.floor(remaining / last.count);
    const remAfter = remaining - perLastAdd * last.count;
    if (last.marksEach + perLastAdd >= 1) {
      last.marksEach += perLastAdd;
      last.totalMarks = last.count * last.marksEach;
      if (remAfter !== 0) {
        if (last.count === 1) {
          last.marksEach += remAfter;
          last.totalMarks = last.marksEach;
        } else if (last.marksEach + remAfter >= 1) {
          last.count -= 1;
          last.totalMarks = last.count * last.marksEach;
          built.push({
            code: String.fromCharCode(65 + built.length),
            title: 'Extended Analytical Question',
            type: 'long',
            count: 1,
            marksEach: last.marksEach + remAfter,
            totalMarks: last.marksEach + remAfter,
          });
        }
      }
    }
  }

  return built;
}

/* =====================================================================
   Structured Visual Diagrams (Flowcharts, Concept Maps, Timelines, etc.)
   ===================================================================== */

export type DiagramKind =
  | 'flowchart'
  | 'concept-map'
  | 'diagram'
  | 'timeline'
  | 'infographic'
  | 'process-chart';

export interface VisualDiagramNode {
  id: string;
  label: string;
  detail?: string;
  badge?: string;
}

export interface VisualDiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface VisualDiagramData {
  kind: DiagramKind;
  title: string;
  subtitle?: string;
  nodes: VisualDiagramNode[];
  edges?: VisualDiagramEdge[];
}

/* =====================================================================
   Structured Lecture Analysis Engine Schema
   ===================================================================== */

export interface StructuredLectureAnalysis {
  videoKey: string;
  title: string;
  channelName: string;
  platform: string;
  sourceUrl: string;
  videoId: string | null;
  durationSec: number | null;
  detectedLanguage: string;
  transcriptStatus: 'available' | 'manual' | 'missing' | 'restricted';
  sourceMode: 'lecture' | 'topic';
  mainSubject: string;
  mainChapter: string;
  subtopics: string[];
  overview: string;
  chapters: Array<{ index: number; title: string; startSec: number; timestampLabel: string; summary: string }>;
  definitions: Array<{ term?: string; text: string; startSec: number | null; timestampLabel: string }>;
  concepts: Array<{ term?: string; text: string; startSec: number | null; timestampLabel: string }>;
  formulas: string[];
  examples: Array<{ term?: string; text: string; startSec: number | null; timestampLabel: string }>;
  datesAndFacts: Array<{ term?: string; text: string; startSec: number | null; timestampLabel: string }>;
  explanations: Array<{ term?: string; text: string; startSec: number | null; timestampLabel: string }>;
  examPoints: Array<{ term?: string; text: string; startSec: number | null; timestampLabel: string }>;
  importantMoments: Array<{ term?: string; text: string; startSec: number | null; timestampLabel: string }>;
  missingSectionsNote: string;
  chunkCount: number;
  analyzedAt: number;
}

/* =====================================================================
   Question Paper Generated Output Schema
   ===================================================================== */

export interface GeneratedPaperQuestion {
  number: number;
  marks: number;
  question: string;
  options?: string[];
  answer?: string;
  explanation?: string;
}

export interface GeneratedPaperSection {
  code: string;
  title: string;
  type: 'mcq' | 'very-short' | 'short' | 'long';
  marksEach: number;
  instructions?: string;
  questions: GeneratedPaperQuestion[];
}

export interface GeneratedQuestionPaperOutput {
  title: string;
  subject: string;
  studentClass: string;
  difficulty: QuestionDifficulty;
  totalMarks: number;
  questionCount: number;
  estimatedMinutes: number;
  includeAnswers: boolean;
  includeExplanations: boolean;
  includeAnswerKey: boolean;
  generalInstructions: string[];
  sections: GeneratedPaperSection[];
}

export interface StudyGeneratedOutput {
  id: StudyMaterialId;
  title: string;
  renderer: StudyOutputRenderer;
  sourceMode: 'lecture' | 'topic';
  sourceNotice?: string;
  isTranslated?: boolean;
  configSummary: string;
  markdown?: string;
  handwrittenText?: string;
  handwrittenStyle?: HandwrittenStyle;
  handwrittenPages?: number;
  stickyCards?: Array<{
    id: string;
    title: string;
    content: string;
    color: 'sky' | 'lavender' | 'lemon' | 'mint' | 'peach';
    category: 'Definition' | 'Formula' | 'Reminder' | 'Key Point';
    pinned?: boolean;
    timestampSec?: number | null;
  }>;
  mcqs?: Array<{
    id: string;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    timestampSec?: number | null;
  }>;
  flashcards?: Array<{ id: string; front: string; back: string }>;
  mindMap?: { label: string; children?: Array<{ label: string; children?: Array<{ label: string }> }> };
  diagram?: VisualDiagramData;
  questionPaper?: GeneratedQuestionPaperOutput;
  transcriptText?: string;
  transcriptVariant?: TranscriptVariantId;
  generatedAt: number;
}

/* =====================================================================
   Long-Lecture Chunking Engine (targets up to 24-hour lectures)
   ===================================================================== */

export interface TranscriptChunk {
  index: number;
  totalChunks: number;
  startSec: number;
  endSec: number;
  text: string;
}

export function splitTranscriptIntoChunks(
  segments: ReadonlyArray<TranscriptSegment>,
  maxCharsPerChunk = 18_000,
  maxChunks = 16
): TranscriptChunk[] {
  if (segments.length === 0) return [];

  const formattedLines = segments.map((s) => ({
    sec: s.startSec,
    endSec: s.endSec ?? s.startSec,
    line: `[${formatSecLabel(s.startSec)}] ${s.text}`,
  }));

  const rawChunks: Array<{ startSec: number; endSec: number; lines: string[] }> = [];
  let currentLines: string[] = [];
  let currentLen = 0;
  let chunkStart = formattedLines[0].sec;
  let chunkEnd = formattedLines[0].endSec;

  for (const item of formattedLines) {
    if (currentLines.length > 0 && currentLen + item.line.length + 1 > maxCharsPerChunk) {
      rawChunks.push({ startSec: chunkStart, endSec: chunkEnd, lines: currentLines });
      currentLines = [];
      currentLen = 0;
      chunkStart = item.sec;
    }
    currentLines.push(item.line);
    currentLen += item.line.length + 1;
    chunkEnd = Math.max(chunkEnd, item.endSec);
  }
  if (currentLines.length > 0) {
    rawChunks.push({ startSec: chunkStart, endSec: chunkEnd, lines: currentLines });
  }

  // If the lecture is extraordinarily long (e.g. 24h), evenly select up to maxChunks windows covering start → end
  let selected = rawChunks;
  if (rawChunks.length > maxChunks) {
    const picked: typeof rawChunks = [];
    for (let i = 0; i < maxChunks; i++) {
      const idx = Math.floor((i * (rawChunks.length - 1)) / (maxChunks - 1));
      picked.push(rawChunks[idx]);
    }
    selected = picked;
  }

  return selected.map((c, idx) => ({
    index: idx,
    totalChunks: selected.length,
    startSec: c.startSec,
    endSec: c.endSec,
    text: c.lines.join('\n'),
  }));
}

function formatSecLabel(sec: number): string {
  const total = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function buildCleanTranscript(segments: ReadonlyArray<TranscriptSegment>, withTimestamps: boolean): string {
  const cleaned: string[] = [];
  let prev = '';
  for (const s of segments) {
    const text = s.text.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    // Remove exact consecutive duplicate auto-caption cues
    if (text.toLowerCase() === prev.toLowerCase()) continue;
    prev = text;
    if (withTimestamps) {
      cleaned.push(`[${formatSecLabel(s.startSec)}] ${text}`);
    } else {
      cleaned.push(text);
    }
  }
  if (withTimestamps) return cleaned.join('\n');
  // Group plain sentences cleanly into readable paragraphs of 4 lines each
  const paras: string[] = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    paras.push(cleaned.slice(i, i + 4).join(' '));
  }
  return paras.join('\n\n');
}

export interface TopicModeInput {
  subject: string;
  studentClass: string;
  chapter: string;
  topic: string;
  board?: string;
  language: StudyLanguage;
}

export function formatOutputExportText(output: StudyGeneratedOutput): string {
  const parts: string[] = [output.title];
  if (output.sourceNotice) parts.push(`Note: ${output.sourceNotice}`);
  if (output.configSummary) parts.push(output.configSummary);
  parts.push('');

  if (output.markdown) return [...parts, output.markdown].join('\n');
  if (output.handwrittenText) return [...parts, output.handwrittenText].join('\n');
  if (output.transcriptText) return [...parts, output.transcriptText].join('\n');

  if (output.stickyCards && output.stickyCards.length > 0) {
    return [
      ...parts,
      ...output.stickyCards.map((c, i) => `${i + 1}. [${c.category}] ${c.title}\n   ${c.content}`),
    ].join('\n\n');
  }

  if (output.flashcards && output.flashcards.length > 0) {
    return [
      ...parts,
      ...output.flashcards.map((c, i) => `Card ${i + 1}\nQ: ${c.front}\nA: ${c.back}`),
    ].join('\n\n');
  }

  if (output.mcqs && output.mcqs.length > 0) {
    return [
      ...parts,
      ...output.mcqs.map((q, i) => {
        const opts = q.options.map((o, idx) => `   ${String.fromCharCode(65 + idx)}. ${o}`).join('\n');
        const ans = String.fromCharCode(65 + q.correctIndex);
        return `Q${i + 1}. ${q.question}\n${opts}\n   Answer: ${ans}${q.explanation ? ` — ${q.explanation}` : ''}`;
      }),
    ].join('\n\n');
  }

  if (output.questionPaper) {
    const qp = output.questionPaper;
    parts.push(`Class: ${qp.studentClass} | Subject: ${qp.subject} | Difficulty: ${qp.difficulty}`);
    parts.push(`Total Marks: ${qp.totalMarks} | Questions: ${qp.questionCount} | Time: ${qp.estimatedMinutes} min`);
    parts.push('');
    for (const sec of qp.sections) {
      parts.push(`SECTION ${sec.code}: ${sec.title} (${sec.questions.length} × ${sec.marksEach} = ${sec.questions.length * sec.marksEach} Marks)`);
      for (const q of sec.questions) {
        parts.push(`Q${q.number}. ${q.question} [${q.marks} ${q.marks === 1 ? 'Mark' : 'Marks'}]`);
        if (q.options && q.options.length > 0) {
          parts.push(q.options.map((o, idx) => `   ${String.fromCharCode(65 + idx)}. ${o}`).join('\n'));
        }
        if (qp.includeAnswers && q.answer) parts.push(`   Answer: ${q.answer}`);
        if (qp.includeExplanations && q.explanation) parts.push(`   Explanation: ${q.explanation}`);
      }
      parts.push('');
    }
    if (qp.includeAnswerKey) {
      parts.push('--- ANSWER KEY ---');
      for (const sec of qp.sections) {
        for (const q of sec.questions) {
          if (q.answer) parts.push(`Q${q.number}: ${q.answer}`);
        }
      }
    }
    return parts.join('\n');
  }

  if (output.mindMap) {
    const walk = (node: { label: string; children?: Array<{ label: string; children?: Array<{ label: string }> }> }, depth = 0): string[] => {
      const indent = '  '.repeat(depth);
      const lines = [`${indent}- ${node.label}`];
      for (const ch of node.children ?? []) lines.push(...walk(ch, depth + 1));
      return lines;
    };
    return [...parts, ...walk(output.mindMap)].join('\n');
  }

  if (output.diagram) {
    return [
      ...parts,
      ...output.diagram.nodes.map((n, i) => `${i + 1}. ${n.label}${n.detail ? ` — ${n.detail}` : ''}`),
    ].join('\n');
  }

  return parts.join('\n');
}
