import type { GeminiVoiceName } from './utils/voiceConfig';

export type SolverMode =
  | 'general'
  | 'math'
  | 'science'
  | 'coding'
  | 'education'
  | 'writing';

export type Language = 'en' | 'hi';
export type ThemeMode = 'dark' | 'light';
export type AppView = 'chat' | 'explore' | 'handwritten' | 'video' | 'studio' | 'settings' | 'help';
export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export type TypographyMode = 'student' | 'bold' | 'normal';

export type ThinkingPhase =
  | 'understanding'
  | 'thinking'
  | 'analyzing'
  | 'preparing'
  | 'writing';

export interface UserPreferences {
  theme: ThemeMode;
  language: Language;
  voiceEnabled: boolean;
  voiceRate: number;
  voiceName?: GeminiVoiceName;
  autoSpeak: boolean;
  defaultMode: SolverMode;
  showSuggestedPrompts: boolean;
  typographyMode: TypographyMode;
}

export interface UserProfile extends UserPreferences {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface ChatAttachment {
  name: string;
  mimeType: string;
  size: number;
  base64?: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName: string;
  attachmentMimeType: string;
  mode: SolverMode;
  createdAt: number;
  updatedAt: number;
  // Ephemeral UI-only fields (never persisted to Firestore)
  attachmentPreviewUrl?: string;
  attachmentBase64?: string;
  isStreaming?: boolean;
  isError?: boolean;
  developerPhoto?: {
    url: string;
    caption: string;
  };
  toolkitBundle?: import('./utils/chatToolkit').InlineToolkitBundle;
}

export interface DeveloperProfileConfig {
  instagramHandle: string;
  instagramUrl: string;
  hasApprovedPhoto: boolean;
  photoUrl: string;
  version: string;
  lastUpdated: string;
  changelog: string;
}

export interface ConversationRecord {
  id: string;
  ownerId: string;
  title: string;
  mode: SolverMode;
  language: Language;
  messageCount: number;
  lastMessagePreview: string;
  createdAt: number;
  updatedAt: number;
}

export interface SvgProjectRecord {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  svgContent: string;
  createdAt: number;
  updatedAt: number;
}

export const FIELD_LIMITS = {
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MAX: 254,
  PHOTO_URL_MAX: 500,
  TITLE_MAX: 120,
  PREVIEW_MAX: 240,
  CONTENT_MAX: 60000,
  ATTACHMENT_NAME_MAX: 200,
  ATTACHMENT_MIME_MAX: 100,
  SVG_PROMPT_MAX: 1000,
  SVG_CONTENT_MAX: 120000,
  ATTACHMENT_BYTES_MAX: 8 * 1024 * 1024, // 8 MB
} as const;

/* =====================================================================
   Student Productivity & Learning Toolkit Types
   ===================================================================== */

export type StudentToolId =
  | 'intro'
  | 'youtube-lecture'
  | 'assignment-builder'
  | 'handwritten-studio'
  | 'handwritten'
  | 'question-paper'
  | 'flashcards'
  | 'mindmap'
  | 'sticky-notes'
  | 'short-notes'
  | 'study-planner'
  | 'quiz';

export interface ToolLaunchPayload {
  tool: StudentToolId;
  topic?: string;
  studentClass?: string;
  subject?: string;
  detailLevel?: 'short' | 'detailed';
}

export interface ImageQuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  dateKey: string;
  timeZone: string;
  resetsAt: string;
  unlimited?: boolean;
  unit?: 'request' | 'image';
  message?: string;
}

export interface CustomFontInfo {
  id: string;
  originalName: string;
  familyName: string;
  ext: 'ttf' | 'otf' | 'woff' | 'woff2';
  mimeType: string;
  sizeBytes: number;
  uploadedAt: number;
  url: string;
}

export interface FontCoverageReport {
  latin: boolean;
  devanagari: boolean;
  digits: boolean;
  method: 'cmap' | 'canvas' | 'unavailable';
  missingScripts: ('en' | 'hi')[];
  checkedAt: number;
}

export interface HandwrittenNoteSection {
  heading: string;
  bullets: string[];
  highlightKeywords?: string[];
  formulaOrFact?: string;
}

export interface HandwrittenNoteData {
  pageNumber?: number;
  totalPages?: number;
  title: string;
  subject: string;
  subtitle: string;
  detailLevel: 'short' | 'detailed';
  language: Language;
  sections: HandwrittenNoteSection[];
  keyTakeaway: string;
  diagramLabel?: string;
  diagramSvg?: string;
}

export interface HandwrittenDocumentAttachment {
  name: string;
  mimeType: string;
  size: number;
  textContent?: string;
  base64?: string;
}

export interface ElevenLabsVoiceStatus {
  configured: boolean;
  voiceId: string;
  modelId: string;
  verified: boolean;
  voiceName?: string;
  category?: string;
  labels?: Record<string, string>;
  previewUrl?: string;
  message?: string;
}

export interface VoiceServiceStatus {
  provider: 'gemini-tts';
  configured: boolean;
  modelId: string;
  defaultVoice: GeminiVoiceName;
  verified: boolean;
  voices: ReadonlyArray<{
    name: GeminiVoiceName;
    label: string;
    styleTag: string;
    genderHint: 'Male' | 'Female' | 'Neutral';
    description: string;
    descriptionHi: string;
  }>;
  supportedLanguages: string[];
  pricingNote: string;
  message?: string;
}

export interface QuestionPaperQuestion {
  number: number;
  question: string;
  marks: number;
  options?: string[];
  answer: string;
}

export interface QuestionPaperSection {
  sectionTitle: string;
  instructions: string;
  type: 'mcq' | 'fill_blank' | 'short' | 'long';
  marksEach: number;
  questions: QuestionPaperQuestion[];
}

export interface QuestionPaperData {
  title: string;
  schoolHeader: string;
  studentClass: string;
  subject: string;
  chapter: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  totalMarks: number;
  timeAllowed: string;
  generalInstructions: string[];
  sections: QuestionPaperSection[];
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  status: 'new' | 'hard' | 'good' | 'easy' | 'known' | 'review';
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject: string;
  topic: string;
  cards: FlashcardItem[];
  createdAt: number;
  updatedAt: number;
}

export interface MindMapNode {
  id: string;
  label: string;
  color?: string;
  children?: MindMapNode[];
}

export interface MindMapData {
  title: string;
  root: MindMapNode;
}

export type StickyNoteColor = 'sky' | 'lavender' | 'lemon' | 'mint' | 'peach';

export interface StickyNote {
  id: string;
  title: string;
  content: string;
  category: 'Definition' | 'Formula' | 'Reminder' | 'Key Point';
  color: StickyNoteColor;
  subject: string;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ShortNotesData {
  title: string;
  level: string;
  detailLevel: 'short' | 'detailed';
  summary: string;
  definitions: { term: string; meaning: string }[];
  keyPoints: string[];
  sections: { heading: string; content: string; keywords?: string[] }[];
  quickTip: string;
}

export interface StudyTask {
  id: string;
  dayLabel: string;
  subject: string;
  topic: string;
  durationMinutes: number;
  tip: string;
  completed: boolean;
}

export interface StudyPlan {
  id: string;
  title: string;
  scheduleType: 'daily' | 'weekly';
  hoursPerDay: number;
  examDate: string;
  subjects: string;
  tasks: StudyTask[];
  createdAt: number;
  updatedAt: number;
}

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'true_false' | 'fill_blank';
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

export interface QuizData {
  title: string;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questions: QuizQuestion[];
}

