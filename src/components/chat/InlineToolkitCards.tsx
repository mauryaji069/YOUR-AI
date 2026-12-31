import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  Eye,
  EyeOff,
  FilePenLine,
  FileSpreadsheet,
  Layers,
  Loader2,
  Network,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Shuffle,
  StickyNote as StickyNoteIcon,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import type {
  HandwrittenNoteData,
  MindMapData,
  QuestionPaperData,
  QuizData,
  ShortNotesData,
  StickyNote,
  StickyNoteColor,
  StudyPlan,
} from '../../types';
import type {
  AssignmentNotesData,
  HandwrittenPaperTheme,
  InlineToolkitBundle,
  MindMapVisualStyle,
  NotesCardStyle,
  StickyBoardTheme,
} from '../../utils/chatToolkit';
import { renderHandwrittenNotesToPng } from '../../utils/handwrittenCanvas';
import { exportStudyMaterialToPdf } from '../../utils/pdfExport';
import type { ToolkitCatalogId } from '../../utils/toolkitSelection';

interface InlineToolkitCardsProps {
  bundle: InlineToolkitBundle;
  onUpdateBundle: (next: InlineToolkitBundle) => void;
  onPromptRedesign?: (promptText: string, toolId: ToolkitCatalogId) => void;
}

const STICKY_THEMES: Record<StickyBoardTheme, Record<StickyNoteColor, string>> = {
  pastel: {
    sky: 'bg-[#E8F3FF] dark:bg-[#10253D] border-[#B8DAFF] dark:border-[#245082] text-slate-900 dark:text-slate-100',
    lavender: 'bg-[#F1ECFF] dark:bg-[#21183B] border-[#D4C6FF] dark:border-[#493482] text-slate-900 dark:text-slate-100',
    lemon: 'bg-[#FFF9D6] dark:bg-[#332B10] border-[#FDE68A] dark:border-[#6B5A1E] text-slate-900 dark:text-slate-100',
    mint: 'bg-[#E6FAF2] dark:bg-[#102E23] border-[#A7F3D0] dark:border-[#1E6147] text-slate-900 dark:text-slate-100',
    peach: 'bg-[#FFF0E6] dark:bg-[#361E14] border-[#FDBA74] dark:border-[#783E26] text-slate-900 dark:text-slate-100',
  },
  colorful: {
    sky: 'bg-sky-500 text-white border-sky-600 shadow-sm',
    lavender: 'bg-violet-500 text-white border-violet-600 shadow-sm',
    lemon: 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm',
    mint: 'bg-emerald-500 text-white border-emerald-600 shadow-sm',
    peach: 'bg-orange-500 text-white border-orange-600 shadow-sm',
  },
  minimal: {
    sky: 'bg-white dark:bg-[#111A2E] border-l-4 border-l-sky-500 border-y border-r border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100',
    lavender: 'bg-white dark:bg-[#111A2E] border-l-4 border-l-violet-500 border-y border-r border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100',
    lemon: 'bg-white dark:bg-[#111A2E] border-l-4 border-l-amber-400 border-y border-r border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100',
    mint: 'bg-white dark:bg-[#111A2E] border-l-4 border-l-emerald-500 border-y border-r border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100',
    peach: 'bg-white dark:bg-[#111A2E] border-l-4 border-l-orange-500 border-y border-r border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100',
  },
};

const STICKY_SWATCHES: { id: StickyNoteColor; dot: string }[] = [
  { id: 'sky', dot: 'bg-sky-400' },
  { id: 'lavender', dot: 'bg-violet-400' },
  { id: 'lemon', dot: 'bg-amber-300' },
  { id: 'mint', dot: 'bg-emerald-400' },
  { id: 'peach', dot: 'bg-orange-400' },
];

const CARD_META: Record<
  ToolkitCatalogId,
  { label: string; labelHi: string; icon: typeof BookOpen; badgeClass: string }
> = {
  'short-notes': {
    label: 'Short Notes',
    labelHi: 'शॉर्ट नोट्स',
    icon: BookOpen,
    badgeClass: 'bg-blue-50 text-[#004AC6] dark:bg-blue-500/15 dark:text-[#93C5FD]',
  },
  'assignment-builder': {
    label: 'Assignment Notes',
    labelHi: 'असाइनमेंट नोट्स',
    icon: FilePenLine,
    badgeClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  },
  handwritten: {
    label: 'Handwritten Notes',
    labelHi: 'हस्तलिखित नोट्स',
    icon: BookOpen,
    badgeClass: 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300',
  },
  'sticky-notes': {
    label: 'Sticky Notes',
    labelHi: 'स्टिकी नोट्स',
    icon: StickyNoteIcon,
    badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
  mindmap: {
    label: 'Mind Map',
    labelHi: 'माइंड मैप',
    icon: Network,
    badgeClass: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  },
  flashcards: {
    label: 'Smart Flashcards',
    labelHi: 'स्मार्ट फ़्लैशकार्ड',
    icon: Layers,
    badgeClass: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',
  },
  quiz: {
    label: 'Quiz Generator',
    labelHi: 'क्विज़ जनरेटर',
    icon: ClipboardCheck,
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  'question-paper': {
    label: 'Question Paper Generator',
    labelHi: 'प्रश्न पत्र जनरेटर',
    icon: FileSpreadsheet,
    badgeClass: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  },
  'study-planner': {
    label: 'Study Planner & Timetable',
    labelHi: 'स्टडी प्लानर व टाइमटेबल',
    icon: CalendarCheck2,
    badgeClass: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  },
};

function sanitizeFileSlug(raw: string): string {
  return (raw || 'study_notes')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40) || 'study-notes';
}

/* =====================================================================
   1. Short Notes Document Card (with inline editing + Download PDF)
   ===================================================================== */
function ShortNotesCard({
  data,
  topic,
  hi,
  styleMode,
  onChangeStyle,
  onUpdate,
}: {
  data: ShortNotesData;
  topic: string;
  hi: boolean;
  styleMode: NotesCardStyle;
  onChangeStyle: (style: NotesCardStyle) => void;
  onUpdate: (next: ShortNotesData) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftSummary, setDraftSummary] = useState(data.summary || '');
  const [draftPoints, setDraftPoints] = useState((data.keyPoints ?? []).join('\n'));
  const [draftTip, setDraftTip] = useState(data.quickTip || '');

  const handleDownloadPdf = () => {
    const body = [
      `# ${data.title || topic}`,
      data.summary || '',
      '',
      ...(Array.isArray(data.definitions) && data.definitions.length > 0
        ? ['## Key Definitions', ...data.definitions.map((d) => `- **${d.term}**: ${d.meaning}`), '']
        : []),
      ...(Array.isArray(data.keyPoints) && data.keyPoints.length > 0
        ? ['## Important Points & Formulas', ...data.keyPoints.map((p) => `- ${p}`), '']
        : []),
      ...(Array.isArray(data.sections)
        ? data.sections.flatMap((s) => [`## ${s.heading}`, s.content, ''])
        : []),
      data.quickTip ? `### Exam Tip\n${data.quickTip}` : '',
    ]
      .filter((l) => l !== undefined)
      .join('\n');

    exportStudyMaterialToPdf({
      title: data.title || topic,
      subtitle: `Short Notes · ${data.level || 'Your AI'}`,
      bodyText: body,
      style: 'document',
      fileName: `short-notes-${sanitizeFileSlug(data.title || topic)}`,
    });
  };

  const handleSaveEdit = () => {
    onUpdate({
      ...data,
      summary: draftSummary.trim(),
      keyPoints: draftPoints
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      quickTip: draftTip.trim(),
    });
    setEditing(false);
  };

  const wrapperClass =
    styleMode === 'exam'
      ? 'space-y-3 bg-[#FFFDF4] dark:bg-[#171A26] rounded-xl p-3.5 border border-amber-200/80 dark:border-amber-500/25'
      : styleMode === 'compact'
        ? 'space-y-2 text-xs'
        : 'space-y-3';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F6FE] dark:bg-[#131C30] p-0.5 text-[11px]">
          {(['clean', 'exam', 'compact'] as NotesCardStyle[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onChangeStyle(st)}
              className={`rounded-md px-2 py-1 font-medium capitalize transition-colors ${
                styleMode === st
                  ? 'bg-[#004AC6] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (!editing) {
                setDraftSummary(data.summary || '');
                setDraftPoints((data.keyPoints ?? []).join('\n'));
                setDraftTip(data.quickTip || '');
              }
              setEditing((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
          >
            <Pencil className="h-3 w-3" />
            <span>{editing ? (hi ? 'बंद करें' : 'Cancel') : hi ? 'संपादित' : 'Edit'}</span>
          </button>
          <button
            type="button"
            data-testid="download-short-notes-pdf"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-[11px] font-semibold transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{hi ? 'PDF डाउनलोड' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      {editing ? (
        <div className="space-y-2.5 rounded-xl border border-[#C7D7FE] dark:border-blue-500/35 bg-[#F8FAFF] dark:bg-[#131C30] p-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {hi ? 'सारांश' : 'Summary'}
            </span>
            <textarea
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#004AC6]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {hi ? 'मुख्य बिंदु (प्रति पंक्ति एक)' : 'Important Points (one per line)'}
            </span>
            <textarea
              value={draftPoints}
              onChange={(e) => setDraftPoints(e.target.value)}
              rows={4}
              className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#004AC6]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {hi ? 'परीक्षा टिप' : 'Exam Tip'}
            </span>
            <input
              type="text"
              value={draftTip}
              onChange={(e) => setDraftTip(e.target.value)}
              className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#004AC6]"
            />
          </label>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveEdit}
              className="inline-flex items-center gap-1 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-xs font-semibold"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{hi ? 'सहेजें' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className={wrapperClass}>
          {data.title && (
            <h4 className="font-display text-base text-slate-900 dark:text-white">{data.title}</h4>
          )}
          {data.summary && (
            <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
              {data.summary}
            </p>
          )}
          {Array.isArray(data.definitions) && data.definitions.length > 0 && (
            <div className="rounded-xl bg-[#F4F3FF] dark:bg-[#131C30] p-3 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#004AC6] dark:text-[#93C5FD]">
                {hi ? 'परिभाषाएँ' : 'Definitions'}
              </div>
              {data.definitions.map((def, i) => (
                <div key={i} className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                  <strong className="text-slate-900 dark:text-white">{def.term}:</strong> {def.meaning}
                </div>
              ))}
            </div>
          )}
          {Array.isArray(data.keyPoints) && data.keyPoints.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {hi ? 'महत्वपूर्ण बिंदु व सूत्र' : 'Important Points & Formulas'}
              </div>
              <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {data.keyPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
          {Array.isArray(data.sections) &&
            data.sections.map((sec, i) => (
              <div key={i} className="space-y-1">
                <h5 className="text-xs font-bold text-slate-900 dark:text-white">{sec.heading}</h5>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {sec.content}
                </p>
              </div>
            ))}
          {data.quickTip && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/25 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              <strong>{hi ? 'परीक्षा टिप:' : 'Exam Tip:'}</strong> {data.quickTip}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* =====================================================================
   2. Sticky Notes Board Card (color picker, edit, delete, add, theme, download)
   ===================================================================== */
function StickyNotesBoardCard({
  notes,
  topic,
  hi,
  theme,
  onChangeTheme,
  onUpdateNotes,
}: {
  notes: StickyNote[];
  topic: string;
  hi: boolean;
  theme: StickyBoardTheme;
  onChangeTheme: (t: StickyBoardTheme) => void;
  onUpdateNotes: (next: StickyNote[]) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');

  const handleStartEdit = (note: StickyNote) => {
    setEditingId(note.id);
    setDraftTitle(note.title);
    setDraftContent(note.content);
  };

  const handleSaveEdit = (id: string) => {
    onUpdateNotes(
      notes.map((n) =>
        n.id === id
          ? { ...n, title: draftTitle.trim() || n.title, content: draftContent.trim() || n.content, updatedAt: Date.now() }
          : n
      )
    );
    setEditingId(null);
  };

  const handleColorChange = (id: string, color: StickyNoteColor) => {
    onUpdateNotes(notes.map((n) => (n.id === id ? { ...n, color, updatedAt: Date.now() } : n)));
  };

  const handleDelete = (id: string) => {
    onUpdateNotes(notes.filter((n) => n.id !== id));
  };

  const handleAddNote = () => {
    const palette: StickyNoteColor[] = ['sky', 'lavender', 'lemon', 'mint', 'peach'];
    const now = Date.now();
    const newNote: StickyNote = {
      id: `sticky-${now}`,
      title: hi ? 'नया नोट' : 'New Note',
      content: hi ? 'अपना मुख्य बिंदु यहाँ लिखें...' : 'Click edit to add your study note...',
      category: 'Key Point',
      color: palette[notes.length % palette.length],
      subject: topic,
      createdAt: now,
      updatedAt: now,
    };
    onUpdateNotes([...notes, newNote]);
    handleStartEdit(newNote);
  };

  const handleDownloadBoard = () => {
    const body = notes
      .map((n, i) => `### ${i + 1}. ${n.title} [${n.category}]\n${n.content}`)
      .join('\n\n');
    exportStudyMaterialToPdf({
      title: `Sticky Notes Board — ${topic}`,
      subtitle: `${notes.length} revision cards · Style: ${theme}`,
      bodyText: body || 'No sticky notes on board.',
      style: 'document',
      fileName: `sticky-notes-board-${sanitizeFileSlug(topic)}`,
    });
  };

  const colorMap = STICKY_THEMES[theme] ?? STICKY_THEMES.pastel;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F6FE] dark:bg-[#131C30] p-0.5 text-[11px]">
          <Palette className="h-3 w-3 ml-1.5 text-slate-400" />
          {(['pastel', 'colorful', 'minimal'] as StickyBoardTheme[]).map((tm) => (
            <button
              key={tm}
              type="button"
              onClick={() => onChangeTheme(tm)}
              className={`rounded-md px-2 py-1 font-medium capitalize transition-colors ${
                theme === tm
                  ? 'bg-[#004AC6] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tm}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddNote}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
          >
            <Plus className="h-3 w-3" />
            <span>{hi ? 'नोट जोड़ें' : 'Add Note'}</span>
          </button>
          <button
            type="button"
            data-testid="download-sticky-board"
            onClick={handleDownloadBoard}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-[11px] font-semibold transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{hi ? 'बोर्ड डाउनलोड करें' : 'Download Board'}</span>
          </button>
        </div>
      </div>

      {notes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#DCE2F3] dark:border-slate-700 py-6 text-center text-xs text-slate-500">
          {hi ? 'सभी स्टिकी नोट्स हटा दिए गए हैं। नया नोट जोड़ें।' : 'All sticky notes removed. Click "Add Note" to create one.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="inline-sticky-grid">
          {notes.map((note) => {
            const isEditing = editingId === note.id;
            const styleCls = colorMap[note.color] ?? colorMap.lemon;
            const isLightText = theme === 'colorful' && note.color !== 'lemon';
            return (
              <div
                key={note.id}
                data-testid={`inline-sticky-card-${note.id}`}
                className={`rounded-2xl border p-3.5 flex flex-col gap-2 transition-all ${styleCls}`}
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="w-full rounded-lg border border-black/15 bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                    <textarea
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      rows={3}
                      className="w-full rounded-lg border border-black/15 bg-white/90 px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg bg-white/80 px-2 py-1 text-[11px] font-medium text-slate-700"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(note.id)}
                        className="rounded-lg bg-slate-900 text-white px-2.5 py-1 text-[11px] font-semibold"
                      >
                        {hi ? 'सहेजें' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h5 className="text-xs font-bold leading-snug">{note.title}</h5>
                        <span className={`text-[10px] font-medium ${isLightText ? 'text-white/80' : 'opacity-70'}`}>
                          {note.category}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(note)}
                          aria-label="Edit sticky note"
                          className={`rounded-md p-1 transition-colors ${isLightText ? 'hover:bg-white/20' : 'hover:bg-black/10 dark:hover:bg-white/10'}`}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(note.id)}
                          aria-label="Delete sticky note"
                          className={`rounded-md p-1 transition-colors ${isLightText ? 'hover:bg-white/20' : 'hover:bg-rose-500/15 hover:text-rose-600'}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <p className={`text-xs leading-relaxed ${isLightText ? 'text-white/95' : 'opacity-90'}`}>
                      {note.content}
                    </p>
                    <div className="flex items-center gap-1.5 pt-1 mt-auto">
                      {STICKY_SWATCHES.map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          aria-label={`Set color ${sw.id}`}
                          onClick={() => handleColorChange(note.id, sw.id)}
                          className={`h-3.5 w-3.5 rounded-full ${sw.dot} border ${
                            note.color === sw.id
                              ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white border-white'
                              : 'border-black/15 opacity-75 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =====================================================================
   3. Handwritten Notebook Preview Card (page nav, theme toggle, Download PDF)
   ===================================================================== */
function HandwrittenNotebookCard({
  pages,
  title,
  hi,
  paperTheme,
  onChangePaperTheme,
}: {
  pages: HandwrittenNoteData[];
  title: string;
  hi: boolean;
  paperTheme: HandwrittenPaperTheme;
  onChangePaperTheme: (t: HandwrittenPaperTheme) => void;
}) {
  const [pageIdx, setPageIdx] = useState(0);
  const [renderedMap, setRenderedMap] = useState<Record<number, string>>({});
  const [rendering, setRendering] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const total = pages.length;
  const safeIdx = Math.max(0, Math.min(total - 1, pageIdx));
  const currentPage = pages[safeIdx];

  // Clear cached PNGs whenever paper theme changes
  useEffect(() => {
    setRenderedMap({});
  }, [paperTheme]);

  // Render active page to realistic ruled notebook canvas PNG
  useEffect(() => {
    if (!currentPage || renderedMap[safeIdx]) return;
    let active = true;
    setRendering(true);
    void renderHandwrittenNotesToPng(currentPage, {
      paperTheme: paperTheme === 'warm-cream' ? 'cream' : 'classic',
      pageNumber: safeIdx + 1,
      totalPages: total,
    })
      .then((pngUrl) => {
        if (!active) return;
        setRenderedMap((prev) => ({ ...prev, [safeIdx]: pngUrl }));
      })
      .catch(() => {
        // leave blank gracefully
      })
      .finally(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [currentPage, safeIdx, total, paperTheme, renderedMap]);

  const handleDownloadPdf = async () => {
    if (total === 0) return;
    setPdfBusy(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const nextCache: Record<number, string> = { ...renderedMap };

      for (let i = 0; i < total; i++) {
        let pngUrl = nextCache[i];
        if (!pngUrl) {
          pngUrl = await renderHandwrittenNotesToPng(pages[i], {
            paperTheme: paperTheme === 'warm-cream' ? 'cream' : 'classic',
            pageNumber: i + 1,
            totalPages: total,
          });
          nextCache[i] = pngUrl;
        }
        if (i > 0) pdf.addPage();
        pdf.addImage(pngUrl, 'PNG', 0, 0, pdfW, pdfH, undefined, 'FAST');
      }
      setRenderedMap(nextCache);
      pdf.save(`handwritten-notes-${sanitizeFileSlug(title)}.pdf`);
    } finally {
      setPdfBusy(false);
    }
  };

  const activePng = renderedMap[safeIdx];

  return (
    <div className="space-y-3" data-testid="inline-handwritten-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="rounded-lg bg-purple-50 dark:bg-purple-500/15 px-2.5 py-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 tabular-nums">
            {hi ? `पेज ${safeIdx + 1} / ${total}` : `Page ${safeIdx + 1} of ${total}`}
          </span>
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F6FE] dark:bg-[#131C30] p-0.5 text-[11px]">
            {(
              [
                { id: 'classic-ruled' as const, label: hi ? 'रूल्ड' : 'Classic Ruled' },
                { id: 'warm-cream' as const, label: hi ? 'क्रीम' : 'Warm Cream' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePaperTheme(opt.id)}
                className={`rounded-md px-2 py-1 font-medium transition-colors ${
                  paperTheme === opt.id
                    ? 'bg-[#004AC6] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          data-testid="download-handwritten-pdf"
          disabled={pdfBusy || total === 0}
          onClick={() => void handleDownloadPdf()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-55 text-white px-3 py-1.5 text-[11px] font-semibold transition-colors"
        >
          {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          <span>{pdfBusy ? (hi ? 'PDF बन रही है...' : 'Building PDF...') : hi ? 'PDF डाउनलोड' : 'Download PDF'}</span>
        </button>
      </div>

      {/* Notebook Preview Frame */}
      <div className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F2F3F8] dark:bg-[#0B1221] p-2 sm:p-3">
        {activePng ? (
          <img
            src={activePng}
            alt={`${title} — Page ${safeIdx + 1}`}
            className="w-full h-auto max-h-[540px] object-contain mx-auto rounded-lg shadow-md bg-white"
          />
        ) : (
          <div className="flex flex-col items-center justify-center py-14 text-xs text-slate-500 gap-2">
            <Loader2 className={`h-5 w-5 text-[#004AC6] ${rendering ? 'animate-spin' : ''}`} />
            <span>{hi ? 'नोटबुक पेज तैयार हो रहा है...' : 'Rendering notebook page...'}</span>
          </div>
        )}
      </div>

      {/* Page Navigation */}
      {total > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>{hi ? 'पिछला' : 'Prev'}</span>
          </button>

          <div className="flex items-center gap-1 overflow-x-auto max-w-[60%] py-0.5">
            {pages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPageIdx(idx)}
                className={`h-7 min-w-[28px] rounded-md px-1.5 text-[11px] font-semibold tabular-nums transition-colors ${
                  idx === safeIdx
                    ? 'bg-[#004AC6] text-white'
                    : 'bg-[#EFF3FF] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-[#DCE7FF]'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={safeIdx === total - 1}
            onClick={() => setPageIdx((p) => Math.min(total - 1, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
          >
            <span>{hi ? 'अगला' : 'Next'}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
   4. Interactive Mind Map Card (NO download button — interactive expand/style)
   ===================================================================== */
function MindMapInteractiveCard({
  data,
  topic,
  hi,
  styleMode,
  onChangeStyle,
}: {
  data: MindMapData;
  topic: string;
  hi: boolean;
  styleMode: MindMapVisualStyle;
  onChangeStyle: (st: MindMapVisualStyle) => void;
}) {
  const branches = data.root?.children ?? [];
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const vibrantColors = [
    'border-blue-400 bg-blue-50 dark:bg-blue-950/35 text-blue-900 dark:text-blue-200',
    'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200',
    'border-violet-400 bg-violet-50 dark:bg-violet-950/35 text-violet-900 dark:text-violet-200',
    'border-amber-400 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200',
    'border-rose-400 bg-rose-50 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200',
    'border-cyan-400 bg-cyan-50 dark:bg-cyan-950/35 text-cyan-900 dark:text-cyan-200',
  ];

  const allCollapsed = branches.length > 0 && branches.every((b, idx) => collapsedMap[b.id || String(idx)]);

  return (
    <div className="space-y-3" data-testid="inline-mindmap-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F6FE] dark:bg-[#131C30] p-0.5 text-[11px]">
          {(['classic', 'vibrant', 'minimal'] as MindMapVisualStyle[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onChangeStyle(st)}
              className={`rounded-md px-2 py-1 font-medium capitalize transition-colors ${
                styleMode === st
                  ? 'bg-[#004AC6] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (allCollapsed) {
              setCollapsedMap({});
            } else {
              const next: Record<string, boolean> = {};
              branches.forEach((b, idx) => {
                next[b.id || String(idx)] = true;
              });
              setCollapsedMap(next);
            }
          }}
          className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
        >
          {allCollapsed ? (hi ? 'सभी खोलें' : 'Expand All') : hi ? 'सभी समेटें' : 'Collapse All'}
        </button>
      </div>

      <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E4E7F5] dark:border-slate-700/80 bg-[#FAF9FF] dark:bg-[#0D1526] p-4">
        <div className="rounded-xl bg-[#004AC6] text-white px-4 py-2 text-xs sm:text-sm font-bold shadow-sm text-center">
          {data.root?.label || data.title || topic}
        </div>

        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
          {branches.map((branch, idx) => {
            const bKey = branch.id || String(idx);
            const collapsed = Boolean(collapsedMap[bKey]);
            const cardCls =
              styleMode === 'vibrant'
                ? vibrantColors[idx % vibrantColors.length]
                : styleMode === 'minimal'
                  ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-900 dark:text-slate-100'
                  : 'border-[#C7D7FE] dark:border-blue-500/35 bg-white dark:bg-[#131C30] text-slate-900 dark:text-slate-100';
            return (
              <div key={bKey} className={`rounded-xl border p-3 transition-all ${cardCls}`}>
                <button
                  type="button"
                  onClick={() => setCollapsedMap((prev) => ({ ...prev, [bKey]: !prev[bKey] }))}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-bold">{branch.label}</span>
                  <span className="text-[10px] font-semibold opacity-70">
                    {collapsed ? '+' : '−'} {(branch.children ?? []).length}
                  </span>
                </button>
                {!collapsed && (branch.children ?? []).length > 0 && (
                  <ul className="mt-2 space-y-1 border-t border-current/15 pt-2 text-[11px] opacity-90">
                    {(branch.children ?? []).map((child, ci) => (
                      <li key={child.id || ci} className="flex items-start gap-1.5">
                        <span className="font-bold">•</span>
                        <span>{child.label}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   5. Interactive Flashcards Card (NO download button — flip, prev/next, shuffle)
   ===================================================================== */
function FlashcardsInteractiveCard({
  cards,
  hi,
}: {
  cards: { id?: string; front: string; back: string }[];
  hi: boolean;
}) {
  const [order, setOrder] = useState<number[]>(() => cards.map((_, i) => i));
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setOrder(cards.map((_, i) => i));
    setIdx(0);
    setFlipped(false);
  }, [cards.length]);

  if (cards.length === 0) return null;
  const safeIdx = Math.max(0, Math.min(order.length - 1, idx));
  const activeCard = cards[order[safeIdx] ?? 0] ?? cards[0];

  const handleShuffle = () => {
    const next = [...order];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setOrder(next);
    setIdx(0);
    setFlipped(false);
  };

  return (
    <div className="space-y-3" data-testid="inline-flashcards-card">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-semibold tabular-nums">
          {hi ? `कार्ड ${safeIdx + 1} / ${cards.length}` : `Card ${safeIdx + 1} of ${cards.length}`}
        </span>
        <button
          type="button"
          onClick={handleShuffle}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
        >
          <Shuffle className="h-3 w-3" />
          <span>{hi ? 'शफ़ल करें' : 'Shuffle'}</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className={`w-full min-h-[140px] rounded-2xl border p-5 text-left transition-all flex flex-col justify-between ${
          flipped
            ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-950/30'
            : 'border-[#C7D7FE] dark:border-blue-500/35 bg-[#F4F7FF] dark:bg-[#131C30] hover:border-[#004AC6]'
        }`}
      >
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <span>{flipped ? (hi ? 'उत्तर' : 'Answer') : hi ? 'प्रश्न (पलटने के लिए क्लिक करें)' : 'Question (Click to flip)'}</span>
          <RotateCcw className="h-3.5 w-3.5" />
        </div>
        <p className="mt-3 text-sm leading-relaxed font-medium text-slate-900 dark:text-white">
          {flipped ? activeCard.back : activeCard.front}
        </p>
      </button>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={safeIdx === 0}
          onClick={() => {
            setIdx((p) => Math.max(0, p - 1));
            setFlipped(false);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>{hi ? 'पिछला' : 'Prev'}</span>
        </button>
        <button
          type="button"
          disabled={safeIdx === order.length - 1}
          onClick={() => {
            setIdx((p) => Math.min(order.length - 1, p + 1));
            setFlipped(false);
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
        >
          <span>{hi ? 'अगला' : 'Next'}</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   6. Interactive Quiz Card (NO download button — scoring & explanations)
   ===================================================================== */
function QuizInteractiveCard({ data, hi }: { data: QuizData; hi: boolean }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const qs = data.questions ?? [];

  const isCorrect = (q: QuizData['questions'][number]) => {
    const chosen = (answers[q.id] ?? '').trim().toLowerCase();
    const expected = (q.correctAnswer ?? '').trim().toLowerCase();
    return Boolean(chosen && (chosen === expected || expected.startsWith(chosen + ')')));
  };
  const score = qs.filter(isCorrect).length;

  return (
    <div className="space-y-3" data-testid="inline-quiz-card">
      {qs.map((q, i) => {
        const chosen = answers[q.id] ?? '';
        const ok = submitted && isCorrect(q);
        return (
          <div
            key={q.id || i}
            className="rounded-xl border border-[#E4E7F5] dark:border-slate-700/80 bg-[#FAF9FF] dark:bg-[#131C30] p-3 space-y-2"
          >
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              {i + 1}. {q.question}
            </p>
            {q.options?.length ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {q.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={submitted}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                    className={`text-left rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      chosen === opt
                        ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-blue-500/20 text-[#004AC6] dark:text-[#93C5FD] font-semibold'
                        : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/40'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="text"
                disabled={submitted}
                value={chosen}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                placeholder={hi ? 'अपना उत्तर लिखें...' : 'Type your answer...'}
                className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#004AC6] focus:outline-none"
              />
            )}
            {submitted && (
              <div className={`text-[11px] flex items-start gap-1.5 ${ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                {ok ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" /> : <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
                <span>
                  <strong>{hi ? 'उत्तर:' : 'Answer:'}</strong> {q.correctAnswer}
                  {q.explanation ? ` — ${q.explanation}` : ''}
                </span>
              </div>
            )}
          </div>
        );
      })}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (submitted) {
              setSubmitted(false);
              setAnswers({});
            } else {
              setSubmitted(true);
            }
          }}
          className="rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-1.5 text-xs font-semibold"
        >
          {submitted ? (hi ? 'पुनः प्रयास करें' : 'Retry Quiz') : hi ? 'उत्तर जाँचें' : 'Check Answers'}
        </button>
        {submitted && (
          <span className="text-xs font-bold text-[#004AC6] dark:text-[#93C5FD] tabular-nums">
            {hi ? `स्कोर: ${score}/${qs.length}` : `Score: ${score}/${qs.length}`}
          </span>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
   7. Question Paper Card (NO download button — toggle answer key)
   ===================================================================== */
function QuestionPaperInlineCard({ data, hi }: { data: QuestionPaperData; hi: boolean }) {
  const [showKey, setShowKey] = useState(false);
  return (
    <div className="space-y-3" data-testid="inline-question-paper-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7F5] dark:border-slate-700 pb-2">
        <div>
          <h5 className="font-semibold text-sm text-slate-900 dark:text-white">{data.title}</h5>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {data.studentClass} · {data.subject} · {data.totalMarks} Marks · {data.timeAllowed}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowKey((s) => !s)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
        >
          {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          <span>{showKey ? (hi ? 'उत्तर कुंजी छिपाएँ' : 'Hide Answer Key') : hi ? 'उत्तर कुंजी दिखाएँ' : 'Show Answer Key'}</span>
        </button>
      </div>
      {(data.sections ?? []).map((sec, si) => (
        <div key={si} className="space-y-1.5">
          <div className="text-xs font-bold text-[#004AC6] dark:text-[#93C5FD]">{sec.sectionTitle}</div>
          {(sec.questions ?? []).map((q, qi) => (
            <div key={qi} className="text-xs text-slate-700 dark:text-slate-200 pl-2 space-y-0.5">
              <div className="flex items-start justify-between gap-2">
                <span>
                  <strong>Q{q.number}.</strong> {q.question}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 shrink-0">[{q.marks}M]</span>
              </div>
              {q.options?.length ? (
                <div className="pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                  {q.options.join('   ')}
                </div>
              ) : null}
              {showKey && q.answer && (
                <div className="pl-4 text-[11px] text-emerald-700 dark:text-emerald-300">
                  <strong>Ans:</strong> {q.answer}
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* =====================================================================
   8. Assignment Document Card (NO download button — live editing)
   ===================================================================== */
function AssignmentNotesInlineCard({
  data,
  hi,
  onUpdate,
}: {
  data: AssignmentNotesData;
  hi: boolean;
  onUpdate: (next: AssignmentNotesData) => void;
}) {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [draftAns, setDraftAns] = useState('');

  return (
    <div className="space-y-3" data-testid="inline-assignment-card">
      <div className="border-b border-[#E4E7F5] dark:border-slate-700 pb-2">
        <h5 className="font-semibold text-sm text-slate-900 dark:text-white">{data.title}</h5>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {data.subject} · {data.studentClass}
        </p>
        {data.summary && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{data.summary}</p>}
      </div>
      <div className="space-y-2.5">
        {(data.questions ?? []).map((item, idx) => (
          <div key={idx} className="rounded-xl border border-[#E4E7F5] dark:border-slate-700/80 bg-[#FAF9FF] dark:bg-[#131C30] p-3 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Q{item.number || idx + 1}. {item.question}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {item.marks ? (
                  <span className="text-[10px] font-semibold text-[#004AC6] dark:text-[#93C5FD]">[{item.marks}M]</span>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (editingIdx === idx) {
                      setEditingIdx(null);
                    } else {
                      setEditingIdx(idx);
                      setDraftAns(item.answer);
                    }
                  }}
                  aria-label="Edit answer"
                  className="p-1 rounded hover:bg-[#EFF4FF] dark:hover:bg-slate-800 text-slate-500"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              </div>
            </div>
            {editingIdx === idx ? (
              <div className="space-y-1.5">
                <textarea
                  value={draftAns}
                  onChange={(e) => setDraftAns(e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const nextQs = [...(data.questions ?? [])];
                      nextQs[idx] = { ...item, answer: draftAns.trim() || item.answer };
                      onUpdate({ ...data, questions: nextQs });
                      setEditingIdx(null);
                    }}
                    className="rounded-lg bg-[#004AC6] text-white px-2.5 py-1 text-[11px] font-semibold"
                  >
                    {hi ? 'सहेजें' : 'Save'}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">
                {item.answer}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* =====================================================================
   9. Study Planner & Timetable Card (NO download button — interactive check-off)
   ===================================================================== */
function StudyPlannerInlineCard({
  data,
  hi,
  onUpdate,
}: {
  data: StudyPlan;
  hi: boolean;
  onUpdate: (next: StudyPlan) => void;
}) {
  const tasks = data.tasks ?? [];
  return (
    <div className="space-y-2.5" data-testid="inline-study-planner-card">
      <div>
        <h5 className="font-semibold text-sm text-slate-900 dark:text-white">{data.title}</h5>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {tasks.length} {hi ? 'अध्ययन सत्र' : 'scheduled sessions'}
        </p>
      </div>
      <div className="space-y-1.5">
        {tasks.map((task, idx) => {
          const tid = task.id || `task-${idx}`;
          const done = Boolean(task.completed);
          return (
            <button
              key={tid}
              type="button"
              onClick={() => {
                const nextTasks = tasks.map((t, ti) =>
                  ti === idx ? { ...t, completed: !t.completed } : t
                );
                onUpdate({ ...data, tasks: nextTasks });
              }}
              className={`w-full text-left flex items-start gap-2.5 rounded-xl border p-2.5 transition-colors ${
                done
                  ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20'
                  : 'border-[#E4E7F5] dark:border-slate-700/80 bg-[#FAF9FF] dark:bg-[#131C30] hover:border-[#004AC6]/40'
              }`}
            >
              <span className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0 ${done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600'}`}>
                {done && <Check className="h-3 w-3" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-bold text-[#004AC6] dark:text-[#93C5FD]">{task.dayLabel}</span>
                  <span className={`font-semibold ${done ? 'line-through text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                    {task.subject} — {task.topic}
                  </span>
                  <span className="text-[10px] text-slate-500 tabular-nums">{task.durationMinutes} min</span>
                </div>
                {task.tip && <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{task.tip}</p>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* =====================================================================
   Main Wrapper — Renders All Selected Tool Output Cards Inside Chat Bubble
   ===================================================================== */
export function InlineToolkitCards({ bundle, onUpdateBundle }: InlineToolkitCardsProps) {
  const hi = bundle.medium === 'hi';

  const updatePrefs = (patch: Partial<NonNullable<InlineToolkitBundle['uiPrefs']>>) => {
    onUpdateBundle({
      ...bundle,
      uiPrefs: { ...(bundle.uiPrefs ?? {}), ...patch },
    });
  };

  return (
    <div className="space-y-4 mt-1" data-testid="inline-toolkit-bundle">
      {bundle.tools.map((toolId) => {
        const meta = CARD_META[toolId];
        if (!meta) return null;
        const Icon = meta.icon;
        const err = bundle.errors?.[toolId];
        const hasResult = Boolean(bundle.results[toolId as keyof typeof bundle.results]);

        return (
          <section
            key={toolId}
            data-testid={`chat-tool-card-${toolId}`}
            className="rounded-2xl border border-[#DCE2F3] dark:border-slate-700/90 bg-white dark:bg-[#0F172A] shadow-sm overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#EEF1FA] dark:border-slate-800 bg-[#F8F7FF] dark:bg-[#131C30]">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${meta.badgeClass}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-display text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                    {hi ? meta.labelHi : meta.label}
                  </h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {bundle.topic}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5">
              {err && !hasResult && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{err}</span>
                </div>
              )}

              {toolId === 'short-notes' && bundle.results['short-notes'] && (
                <ShortNotesCard
                  data={bundle.results['short-notes']}
                  topic={bundle.topic}
                  hi={hi}
                  styleMode={bundle.uiPrefs?.notesStyle ?? 'clean'}
                  onChangeStyle={(notesStyle) => updatePrefs({ notesStyle })}
                  onUpdate={(next) =>
                    onUpdateBundle({ ...bundle, results: { ...bundle.results, 'short-notes': next } })
                  }
                />
              )}

              {toolId === 'sticky-notes' && bundle.results['sticky-notes'] && (
                <StickyNotesBoardCard
                  notes={bundle.results['sticky-notes'].notes}
                  topic={bundle.topic}
                  hi={hi}
                  theme={bundle.uiPrefs?.stickyTheme ?? bundle.results['sticky-notes'].theme ?? 'pastel'}
                  onChangeTheme={(stickyTheme) => updatePrefs({ stickyTheme })}
                  onUpdateNotes={(notes) =>
                    onUpdateBundle({
                      ...bundle,
                      results: {
                        ...bundle.results,
                        'sticky-notes': { ...(bundle.results['sticky-notes'] ?? {}), notes },
                      },
                    })
                  }
                />
              )}

              {toolId === 'handwritten' && bundle.results.handwritten && (
                <HandwrittenNotebookCard
                  pages={bundle.results.handwritten.pages}
                  title={bundle.results.handwritten.title || bundle.topic}
                  hi={hi}
                  paperTheme={
                    bundle.uiPrefs?.paperTheme ??
                    bundle.results.handwritten.paperTheme ??
                    'classic-ruled'
                  }
                  onChangePaperTheme={(paperTheme) => updatePrefs({ paperTheme })}
                />
              )}

              {toolId === 'mindmap' && bundle.results.mindmap && (
                <MindMapInteractiveCard
                  data={bundle.results.mindmap}
                  topic={bundle.topic}
                  hi={hi}
                  styleMode={bundle.uiPrefs?.mindMapStyle ?? 'classic'}
                  onChangeStyle={(mindMapStyle) => updatePrefs({ mindMapStyle })}
                />
              )}

              {toolId === 'flashcards' && bundle.results.flashcards && (
                <FlashcardsInteractiveCard
                  cards={bundle.results.flashcards.cards}
                  hi={hi}
                />
              )}

              {toolId === 'quiz' && bundle.results.quiz && (
                <QuizInteractiveCard data={bundle.results.quiz} hi={hi} />
              )}

              {toolId === 'question-paper' && bundle.results['question-paper'] && (
                <QuestionPaperInlineCard data={bundle.results['question-paper']} hi={hi} />
              )}

              {toolId === 'assignment-builder' && bundle.results['assignment-builder'] && (
                <AssignmentNotesInlineCard
                  data={bundle.results['assignment-builder']}
                  hi={hi}
                  onUpdate={(next) =>
                    onUpdateBundle({
                      ...bundle,
                      results: { ...bundle.results, 'assignment-builder': next },
                    })
                  }
                />
              )}

              {toolId === 'study-planner' && bundle.results['study-planner'] && (
                <StudyPlannerInlineCard
                  data={bundle.results['study-planner']}
                  hi={hi}
                  onUpdate={(next) =>
                    onUpdateBundle({
                      ...bundle,
                      results: { ...bundle.results, 'study-planner': next },
                    })
                  }
                />
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
