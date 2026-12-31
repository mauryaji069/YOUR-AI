// 50+ distinct notebook page templates, 22 ink colors, 8 independent ink roles,
// and page geometry helpers for A4 / A5 / Letter / Custom sizes.

export type TemplateCategory =
  | 'All'
  | 'Ruled'
  | 'Grid & Graph'
  | 'Academic'
  | 'Colors & Paper'
  | 'Special & Project';

export const TEMPLATE_CATEGORIES: ReadonlyArray<TemplateCategory> = [
  'All',
  'Ruled',
  'Grid & Graph',
  'Academic',
  'Colors & Paper',
  'Special & Project',
];

export type PaperPattern =
  | 'plain'
  | 'single-line'
  | 'double-line'
  | 'four-line'
  | 'grid'
  | 'dot'
  | 'isometric'
  | 'hex'
  | 'music'
  | 'cornell'
  | 'narrow'
  | 'wide'
  | 'margin-only'
  | 'double-margin'
  | 'header-box'
  | 'cover-frame'
  | 'exam'
  | 'checklist'
  | 'qa-split'
  | 'summary-bottom'
  | 'timeline'
  | 'flowchart'
  | 'lab-report'
  | 'mindmap'
  | 'flashcard'
  | 'diary'
  | 'index'
  | 'revision'
  | 'diagram-box'
  | 'sticky'
  | 'custom';

export interface NotebookTemplate {
  id: string;
  number: number;
  name: string;
  category: Exclude<TemplateCategory, 'All'>;
  paperBg: string;
  paperBgEnd?: string;
  ruleColor: string;
  secondaryRuleColor?: string;
  marginColor?: string;
  pattern: PaperPattern;
  lineSpacingScale?: number;
  gridStepPx?: number;
  spiral?: boolean;
  punchedHoles?: boolean;
  bindingShadow?: 'left' | 'right' | 'center' | 'none';
  topHeaderBar?: boolean;
  headerAccent?: string;
  borderColor?: string;
  borderDouble?: boolean;
  roundedCorners?: boolean;
  darkInkFriendly?: boolean;
  defaultTextColor?: string;
  hasWatermarkLabel?: string;
  textureDots?: boolean;
}

export const NOTEBOOK_TEMPLATES: ReadonlyArray<NotebookTemplate> = [
  { id: 'plain-white', number: 1, name: 'Plain White Paper', category: 'Colors & Paper', paperBg: '#FFFFFF', ruleColor: 'transparent', pattern: 'plain' },
  { id: 'blue-single-line', number: 2, name: 'Blue Single Line', category: 'Ruled', paperBg: '#FCFDFF', ruleColor: 'rgba(96, 152, 232, 0.48)', marginColor: 'rgba(239, 108, 128, 0.50)', pattern: 'single-line', topHeaderBar: true },
  { id: 'red-margin', number: 3, name: 'Red Margin Notebook', category: 'Ruled', paperBg: '#FFFEFC', ruleColor: 'rgba(116, 162, 224, 0.46)', marginColor: 'rgba(220, 68, 86, 0.72)', pattern: 'single-line', topHeaderBar: true, headerAccent: '#DC4456' },
  { id: 'double-line', number: 4, name: 'Double Line', category: 'Ruled', paperBg: '#FFFDF9', ruleColor: 'rgba(84, 138, 222, 0.52)', secondaryRuleColor: 'rgba(84, 138, 222, 0.28)', marginColor: 'rgba(235, 94, 112, 0.55)', pattern: 'double-line', topHeaderBar: true },
  { id: 'four-line', number: 5, name: 'Four Line', category: 'Ruled', paperBg: '#FFFFFF', ruleColor: 'rgba(228, 88, 108, 0.55)', secondaryRuleColor: 'rgba(92, 148, 230, 0.45)', pattern: 'four-line', lineSpacingScale: 1.2 },
  { id: 'square-grid', number: 6, name: 'Square Grid', category: 'Grid & Graph', paperBg: '#FCFDFF', ruleColor: 'rgba(120, 156, 210, 0.34)', pattern: 'grid', gridStepPx: 32 },
  { id: 'small-grid', number: 7, name: 'Small Grid', category: 'Grid & Graph', paperBg: '#FCFDFF', ruleColor: 'rgba(130, 160, 200, 0.32)', pattern: 'grid', gridStepPx: 18 },
  { id: 'engineering-graph', number: 8, name: 'Engineering Graph Paper', category: 'Grid & Graph', paperBg: '#F4FBF6', ruleColor: 'rgba(56, 161, 105, 0.24)', secondaryRuleColor: 'rgba(39, 128, 80, 0.46)', pattern: 'grid', gridStepPx: 20 },
  { id: 'spiral-notebook', number: 9, name: 'Spiral Notebook', category: 'Academic', paperBg: '#FDFEFF', ruleColor: 'rgba(104, 154, 226, 0.45)', marginColor: 'rgba(236, 98, 120, 0.52)', pattern: 'single-line', spiral: true, bindingShadow: 'left', topHeaderBar: true },
  { id: 'classmate-style', number: 10, name: 'Classmate-Style Notebook', category: 'Academic', paperBg: '#FFFFFF', paperBgEnd: '#F8FAFF', ruleColor: 'rgba(92, 142, 228, 0.44)', marginColor: 'rgba(225, 72, 92, 0.58)', pattern: 'header-box', topHeaderBar: true, headerAccent: '#004AC6', hasWatermarkLabel: 'NOTES' },
  { id: 'college-ruled', number: 11, name: 'College Ruled Paper', category: 'Ruled', paperBg: '#FEFEFF', ruleColor: 'rgba(100, 148, 218, 0.46)', marginColor: 'rgba(232, 98, 118, 0.55)', pattern: 'single-line', lineSpacingScale: 0.9 },
  { id: 'wide-ruled', number: 12, name: 'Wide Ruled Paper', category: 'Ruled', paperBg: '#FEFEFE', ruleColor: 'rgba(100, 148, 218, 0.46)', marginColor: 'rgba(232, 98, 118, 0.55)', pattern: 'wide', lineSpacingScale: 1.25 },
  { id: 'dotted-grid', number: 13, name: 'Dotted Grid Paper', category: 'Grid & Graph', paperBg: '#FCFDFE', ruleColor: 'rgba(100, 116, 139, 0.42)', pattern: 'dot', gridStepPx: 28 },
  { id: 'cornell-note', number: 14, name: 'Cornell Note Template', category: 'Academic', paperBg: '#FFFFFF', ruleColor: 'rgba(116, 160, 222, 0.40)', marginColor: 'rgba(220, 72, 92, 0.62)', pattern: 'cornell', topHeaderBar: true },
  { id: 'cream-vintage', number: 15, name: 'Cream Vintage Paper', category: 'Colors & Paper', paperBg: '#FDF6E3', paperBgEnd: '#F3E7CA', ruleColor: 'rgba(166, 134, 88, 0.34)', marginColor: 'rgba(180, 96, 72, 0.45)', pattern: 'single-line', textureDots: true },
  { id: 'light-yellow', number: 16, name: 'Light Yellow Legal Pad', category: 'Colors & Paper', paperBg: '#FFFBE0', paperBgEnd: '#FFF4B8', ruleColor: 'rgba(130, 175, 220, 0.48)', marginColor: 'rgba(225, 86, 102, 0.62)', pattern: 'single-line', topHeaderBar: true, headerAccent: '#8C6D1F' },
  { id: 'pastel-pink', number: 17, name: 'Pastel Pink Page', category: 'Colors & Paper', paperBg: '#FFF5F7', paperBgEnd: '#FFE8EE', ruleColor: 'rgba(224, 128, 152, 0.40)', marginColor: 'rgba(219, 68, 114, 0.48)', pattern: 'single-line' },
  { id: 'pastel-blue', number: 18, name: 'Pastel Blue Page', category: 'Colors & Paper', paperBg: '#F2F8FF', paperBgEnd: '#E6F1FF', ruleColor: 'rgba(72, 134, 214, 0.38)', marginColor: 'rgba(59, 130, 246, 0.52)', pattern: 'single-line' },
  { id: 'pastel-green', number: 19, name: 'Pastel Green Page', category: 'Colors & Paper', paperBg: '#F2FBF5', paperBgEnd: '#E6F6EC', ruleColor: 'rgba(56, 158, 106, 0.36)', marginColor: 'rgba(22, 163, 74, 0.45)', pattern: 'single-line' },
  { id: 'pastel-lavender', number: 20, name: 'Pastel Lavender Page', category: 'Colors & Paper', paperBg: '#F7F4FF', paperBgEnd: '#EDE8FF', ruleColor: 'rgba(136, 112, 214, 0.36)', marginColor: 'rgba(124, 58, 237, 0.45)', pattern: 'single-line' },
  { id: 'exam-answer-sheet', number: 21, name: 'Exam Answer Sheet', category: 'Academic', paperBg: '#FFFFFF', ruleColor: 'rgba(100, 116, 139, 0.36)', marginColor: 'rgba(51, 65, 85, 0.60)', pattern: 'exam', borderColor: '#334155', headerAccent: '#0F172A' },
  { id: 'school-register', number: 22, name: 'School Register Page', category: 'Academic', paperBg: '#FBFDFB', ruleColor: 'rgba(92, 156, 128, 0.42)', marginColor: 'rgba(196, 78, 88, 0.60)', pattern: 'double-margin', topHeaderBar: true },
  { id: 'college-project', number: 23, name: 'College Project Page', category: 'Special & Project', paperBg: '#FFFFFF', paperBgEnd: '#F8FAFF', ruleColor: 'rgba(100, 148, 218, 0.34)', borderColor: '#004AC6', borderDouble: true, pattern: 'cover-frame', headerAccent: '#004AC6' },
  { id: 'assignment-cover', number: 24, name: 'Assignment Cover Page', category: 'Special & Project', paperBg: '#F8FAFF', paperBgEnd: '#EDF3FF', ruleColor: 'rgba(0, 74, 198, 0.20)', borderColor: '#1E3A8A', borderDouble: true, pattern: 'cover-frame', headerAccent: '#1E3A8A', hasWatermarkLabel: 'ASSIGNMENT' },
  { id: 'lab-manual', number: 25, name: 'Lab Manual Page', category: 'Academic', paperBg: '#FFFFFF', ruleColor: 'rgba(92, 148, 218, 0.40)', marginColor: 'rgba(30, 64, 175, 0.45)', pattern: 'lab-report', borderColor: '#334155' },
  { id: 'practical-notebook', number: 26, name: 'Practical Notebook Page', category: 'Academic', paperBg: '#FFFEFC', ruleColor: 'rgba(84, 136, 208, 0.42)', marginColor: 'rgba(216, 76, 92, 0.56)', pattern: 'diagram-box', topHeaderBar: true },
  { id: 'double-margin', number: 27, name: 'Double Margin Paper', category: 'Ruled', paperBg: '#FFFFFF', ruleColor: 'rgba(106, 152, 224, 0.44)', marginColor: 'rgba(225, 78, 96, 0.62)', pattern: 'double-margin', topHeaderBar: true },
  { id: 'narrow-ruled', number: 28, name: 'Narrow Ruled Paper', category: 'Ruled', paperBg: '#FEFEFF', ruleColor: 'rgba(120, 156, 210, 0.42)', marginColor: 'rgba(232, 102, 118, 0.45)', pattern: 'narrow', lineSpacingScale: 0.78 },
  { id: 'black-margin', number: 29, name: 'Black Margin Paper', category: 'Ruled', paperBg: '#FFFFFF', ruleColor: 'rgba(71, 85, 105, 0.30)', marginColor: 'rgba(15, 23, 42, 0.78)', pattern: 'single-line', topHeaderBar: true, headerAccent: '#0F172A' },
  { id: 'blue-bordered', number: 30, name: 'Blue Bordered Paper', category: 'Colors & Paper', paperBg: '#FCFEFF', ruleColor: 'rgba(96, 152, 232, 0.38)', borderColor: '#2563EB', pattern: 'single-line' },
  { id: 'clean-modern', number: 31, name: 'Clean Modern Notebook', category: 'Colors & Paper', paperBg: '#FFFFFF', ruleColor: 'rgba(148, 163, 184, 0.28)', pattern: 'single-line', topHeaderBar: true, headerAccent: '#004AC6' },
  { id: 'minimal-dot', number: 32, name: 'Minimal Dot Notebook', category: 'Grid & Graph', paperBg: '#FAFBFD', ruleColor: 'rgba(148, 163, 184, 0.46)', pattern: 'dot', gridStepPx: 32 },
  { id: 'a4-loose-leaf', number: 33, name: 'A4 Loose Leaf', category: 'Academic', paperBg: '#FFFFFF', ruleColor: 'rgba(98, 150, 224, 0.44)', marginColor: 'rgba(232, 92, 112, 0.56)', pattern: 'single-line', punchedHoles: true, bindingShadow: 'left', topHeaderBar: true },
  { id: 'diary-page', number: 34, name: 'Diary Page', category: 'Special & Project', paperBg: '#FFFBF5', paperBgEnd: '#F8EFE3', ruleColor: 'rgba(180, 146, 114, 0.38)', marginColor: 'rgba(180, 106, 92, 0.36)', pattern: 'diary', borderColor: 'rgba(180, 146, 114, 0.45)', bindingShadow: 'left' },
  { id: 'index-page', number: 35, name: 'Index Page', category: 'Special & Project', paperBg: '#FFFFFF', ruleColor: 'rgba(100, 148, 218, 0.42)', marginColor: 'rgba(220, 72, 92, 0.55)', pattern: 'index', topHeaderBar: true, headerAccent: '#004AC6' },
  { id: 'study-planner', number: 36, name: 'Study Planner Page', category: 'Special & Project', paperBg: '#F9FBFF', ruleColor: 'rgba(96, 148, 228, 0.34)', pattern: 'checklist', headerAccent: '#004AC6' },
  { id: 'qa-sheet', number: 37, name: 'Question & Answer Sheet', category: 'Academic', paperBg: '#FFFFFF', ruleColor: 'rgba(104, 152, 224, 0.42)', marginColor: 'rgba(220, 76, 96, 0.56)', pattern: 'qa-split', topHeaderBar: true },
  { id: 'revision-sheet', number: 38, name: 'Revision Sheet', category: 'Academic', paperBg: '#FFFDF7', ruleColor: 'rgba(148, 163, 184, 0.34)', borderColor: '#D97706', pattern: 'revision', topHeaderBar: true, headerAccent: '#B45309' },
  { id: 'summary-notes', number: 39, name: 'Summary Notes Sheet', category: 'Academic', paperBg: '#FFFFFF', ruleColor: 'rgba(100, 148, 218, 0.38)', marginColor: 'rgba(220, 76, 96, 0.44)', pattern: 'summary-bottom', topHeaderBar: true },
  { id: 'science-diagram', number: 40, name: 'Science Diagram Page', category: 'Academic', paperBg: '#F9FEFF', ruleColor: 'rgba(14, 116, 144, 0.24)', pattern: 'diagram-box', borderColor: 'rgba(14, 116, 144, 0.4)' },
  { id: 'math-grid', number: 41, name: 'Mathematics Grid Page', category: 'Grid & Graph', paperBg: '#FFFFFF', ruleColor: 'rgba(59, 130, 246, 0.26)', secondaryRuleColor: 'rgba(30, 64, 175, 0.42)', pattern: 'grid', gridStepPx: 26 },
  { id: 'english-four-line', number: 42, name: 'English Four Line', category: 'Ruled', paperBg: '#FFFEFC', ruleColor: 'rgba(224, 76, 96, 0.58)', secondaryRuleColor: 'rgba(66, 135, 245, 0.52)', pattern: 'four-line', lineSpacingScale: 1.25 },
  { id: 'hindi-ruled', number: 43, name: 'Hindi Ruled Paper', category: 'Ruled', paperBg: '#FFFDF8', ruleColor: 'rgba(72, 128, 206, 0.56)', marginColor: 'rgba(218, 72, 86, 0.62)', pattern: 'single-line', lineSpacingScale: 1.15, topHeaderBar: true, headerAccent: '#9A3412' },
  { id: 'sanskrit-notebook', number: 44, name: 'Sanskrit Notebook Page', category: 'Ruled', paperBg: '#FDF8EC', paperBgEnd: '#F8EED8', ruleColor: 'rgba(162, 108, 48, 0.36)', marginColor: 'rgba(180, 68, 48, 0.48)', pattern: 'single-line', borderColor: 'rgba(162, 108, 48, 0.55)', borderDouble: true, lineSpacingScale: 1.18 },
  { id: 'isometric-grid', number: 45, name: 'Isometric Grid Paper', category: 'Grid & Graph', paperBg: '#FCFEFF', ruleColor: 'rgba(99, 132, 196, 0.28)', pattern: 'isometric', gridStepPx: 28 },
  { id: 'music-staff', number: 46, name: 'Music Staff Paper', category: 'Special & Project', paperBg: '#FFFEFA', ruleColor: 'rgba(51, 65, 85, 0.48)', pattern: 'music', lineSpacingScale: 1.12 },
  { id: 'hex-grid', number: 47, name: 'Chemistry Hex Grid', category: 'Grid & Graph', paperBg: '#F9FDFF', ruleColor: 'rgba(14, 165, 233, 0.28)', pattern: 'hex', gridStepPx: 24 },
  { id: 'vintage-kraft', number: 48, name: 'Recycled Kraft Paper', category: 'Colors & Paper', paperBg: '#F1E2C6', paperBgEnd: '#E5CFA8', ruleColor: 'rgba(120, 82, 48, 0.30)', marginColor: 'rgba(146, 64, 48, 0.42)', pattern: 'single-line', textureDots: true, darkInkFriendly: false },
  { id: 'slate-blueprint', number: 49, name: 'Midnight Blueprint Grid', category: 'Colors & Paper', paperBg: '#0F2547', paperBgEnd: '#0A1A33', ruleColor: 'rgba(147, 197, 253, 0.22)', secondaryRuleColor: 'rgba(191, 219, 254, 0.38)', pattern: 'grid', gridStepPx: 28, darkInkFriendly: true, defaultTextColor: '#E2EFFF' },
  { id: 'custom-template', number: 50, name: 'Custom Page Template', category: 'Special & Project', paperBg: '#FFFFFF', ruleColor: 'rgba(100, 148, 218, 0.42)', marginColor: 'rgba(220, 72, 92, 0.50)', pattern: 'custom', topHeaderBar: true },
];

export function getTemplateById(id: string): NotebookTemplate {
  return NOTEBOOK_TEMPLATES.find((t) => t.id === id) ?? NOTEBOOK_TEMPLATES[1];
}

export interface InkPreset {
  id: string;
  name: string;
  hex: string;
  group: 'Blue' | 'Neutral' | 'Red' | 'Green' | 'Purple' | 'Brown' | 'Teal' | 'Accent';
}

export const INK_COLOR_PRESETS: ReadonlyArray<InkPreset> = [
  { id: 'blue', name: 'Blue', hex: '#1D4ED8', group: 'Blue' },
  { id: 'royal-blue', name: 'Royal Blue', hex: '#1641B3', group: 'Blue' },
  { id: 'dark-blue', name: 'Dark Blue', hex: '#1E3A8A', group: 'Blue' },
  { id: 'navy-blue', name: 'Navy Blue', hex: '#0F2557', group: 'Blue' },
  { id: 'black', name: 'Black', hex: '#0F172A', group: 'Neutral' },
  { id: 'soft-black', name: 'Soft Black', hex: '#1F2937', group: 'Neutral' },
  { id: 'dark-grey', name: 'Dark Grey', hex: '#374151', group: 'Neutral' },
  { id: 'red', name: 'Red', hex: '#DC2626', group: 'Red' },
  { id: 'dark-red', name: 'Dark Red', hex: '#991B1B', group: 'Red' },
  { id: 'burgundy', name: 'Burgundy', hex: '#7F1D1D', group: 'Red' },
  { id: 'green', name: 'Green', hex: '#15803D', group: 'Green' },
  { id: 'dark-green', name: 'Dark Green', hex: '#14532D', group: 'Green' },
  { id: 'purple', name: 'Purple', hex: '#6D28D9', group: 'Purple' },
  { id: 'violet', name: 'Violet', hex: '#7C3AED', group: 'Purple' },
  { id: 'brown', name: 'Brown', hex: '#78350F', group: 'Brown' },
  { id: 'dark-brown', name: 'Dark Brown', hex: '#451A03', group: 'Brown' },
  { id: 'teal', name: 'Teal', hex: '#0F766E', group: 'Teal' },
  { id: 'turquoise', name: 'Turquoise', hex: '#0891B2', group: 'Teal' },
  { id: 'pink', name: 'Pink', hex: '#BE185D', group: 'Accent' },
  { id: 'white-gel', name: 'White Gel Ink', hex: '#F1F5F9', group: 'Neutral' },
  { id: 'cobalt-gel', name: 'Gel Pen Blue', hex: '#004AC6', group: 'Blue' },
  { id: 'highlight-gold', name: 'Amber Highlight', hex: '#B45309', group: 'Accent' },
];

export type InkRoleKey =
  | 'mainHeading'
  | 'chapterHeading'
  | 'question'
  | 'answer'
  | 'subheading'
  | 'important'
  | 'pageNumber'
  | 'notesHighlight';

export const INK_ROLE_LABELS: ReadonlyArray<{ key: InkRoleKey; label: string; hint: string }> = [
  { key: 'mainHeading', label: 'Main Heading', hint: 'Document title & cover header' },
  { key: 'chapterHeading', label: 'Chapter Heading', hint: 'Chapter & section dividers' },
  { key: 'question', label: 'Questions', hint: 'Q1, Q2… prompt ink' },
  { key: 'answer', label: 'Answers', hint: 'Body paragraphs & answers' },
  { key: 'subheading', label: 'Subheadings', hint: 'Minor topic headings' },
  { key: 'important', label: 'Important Words', hint: 'Bold, definitions & formulas' },
  { key: 'pageNumber', label: 'Page Numbers', hint: 'Header & footer page indicator' },
  { key: 'notesHighlight', label: 'Notes & Highlights', hint: 'Side notes & highlight accent' },
];

export type InkRoleColors = Record<InkRoleKey, string>;

export const DEFAULT_INK_COLORS: InkRoleColors = {
  mainHeading: '#0F2557',
  chapterHeading: '#991B1B',
  question: '#1641B3',
  answer: '#1F2937',
  subheading: '#1E3A8A',
  important: '#7F1D1D',
  pageNumber: '#374151',
  notesHighlight: '#FEF08A',
};

export const DARK_PAPER_INK_COLORS: InkRoleColors = {
  mainHeading: '#E0F2FE',
  chapterHeading: '#FDE68A',
  question: '#93C5FD',
  answer: '#E2E8F0',
  subheading: '#BAE6FD',
  important: '#FCD34D',
  pageNumber: '#94A3B8',
  notesHighlight: '#3B82F6',
};

export type PaperSizeId = 'A4' | 'A5' | 'Letter' | 'Custom';
export type PageOrientation = 'portrait' | 'landscape';
export type BindingSide = 'left' | 'right' | 'none';
export type FontWeightChoice = 400 | 500 | 600 | 700;

export const PAPER_SIZES_MM: Record<Exclude<PaperSizeId, 'Custom'>, { w: number; h: number; label: string }> = {
  A4: { w: 210, h: 297, label: 'A4 (210 × 297 mm)' },
  A5: { w: 148, h: 210, label: 'A5 (148 × 210 mm)' },
  Letter: { w: 215.9, h: 279.4, label: 'Letter (216 × 279 mm)' },
};

export interface NotebookSettings {
  templateId: string;
  paperSize: PaperSizeId;
  customWidthMm: number;
  customHeightMm: number;
  orientation: PageOrientation;
  fontFamily: string;
  customFontFamily: string | null;
  fontSizePx: number;
  fontWeight: FontWeightChoice;
  italicDefault: boolean;
  underlineHeadings: boolean;
  lineSpacing: number; // multiplier around 1.0–2.2
  paragraphSpacingPx: number;
  charSpacingPx: number;
  marginLeftPx: number;
  marginRightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  handwritingJitter: number; // 0 to 1 subtle organic baseline & spacing variation
  bindingSide: BindingSide;
  showSpiral: boolean;
  showPageNumbers: boolean;
  showSubjectHeader: boolean;
  customPaperBg: string | null;
  customRuleColor: string | null;
  inkColors: InkRoleColors;
}

export const DEFAULT_NOTEBOOK_SETTINGS: NotebookSettings = {
  templateId: 'blue-single-line',
  paperSize: 'A4',
  customWidthMm: 210,
  customHeightMm: 297,
  orientation: 'portrait',
  fontFamily: 'Caveat',
  customFontFamily: null,
  fontSizePx: 26,
  fontWeight: 400,
  italicDefault: false,
  underlineHeadings: true,
  lineSpacing: 1.48,
  paragraphSpacingPx: 14,
  charSpacingPx: 0,
  marginLeftPx: 112,
  marginRightPx: 56,
  marginTopPx: 108,
  marginBottomPx: 72,
  handwritingJitter: 0.35,
  bindingSide: 'left',
  showSpiral: false,
  showPageNumbers: true,
  showSubjectHeader: true,
  customPaperBg: null,
  customRuleColor: null,
  inkColors: { ...DEFAULT_INK_COLORS },
};

export function computePageDimensionsMm(settings: Pick<NotebookSettings, 'paperSize' | 'customWidthMm' | 'customHeightMm' | 'orientation'>): { widthMm: number; heightMm: number } {
  const base =
    settings.paperSize === 'Custom'
      ? {
          w: Math.max(80, Math.min(450, Number(settings.customWidthMm) || 210)),
          h: Math.max(80, Math.min(600, Number(settings.customHeightMm) || 297)),
        }
      : PAPER_SIZES_MM[settings.paperSize];
  return settings.orientation === 'landscape'
    ? { widthMm: Math.max(base.w, base.h), heightMm: Math.min(base.w, base.h) }
    : { widthMm: Math.min(base.w, base.h), heightMm: Math.max(base.w, base.h) };
}

/**
 * Returns crisp logical canvas pixels matching exact paper aspect ratio (approx 96–120 dpi scaled nicely).
 */
export function computePageDimensionsPx(settings: Pick<NotebookSettings, 'paperSize' | 'customWidthMm' | 'customHeightMm' | 'orientation'>): { width: number; height: number } {
  const { widthMm, heightMm } = computePageDimensionsMm(settings);
  const baseLong = 1480;
  const ratio = widthMm / heightMm;
  if (ratio <= 1) {
    return { width: Math.round(baseLong * ratio), height: baseLong };
  }
  return { width: baseLong, height: Math.round(baseLong / ratio) };
}
