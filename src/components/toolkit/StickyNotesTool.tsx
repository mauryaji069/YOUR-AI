import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  StickyNote as StickyIcon,
  Trash2,
  X,
} from 'lucide-react';
import type { ImageQuotaStatus, Language, StickyNote, StickyNoteColor } from '../../types';
import { getAuthHeaders } from '../../utils/apiAuth';
import { generateSafeId } from '../../utils/chatHelpers';
import { loadStickyNotes, saveStickyNotes } from '../../utils/studentStorage';
import type { StudyMedium } from '../../utils/studyScope';

interface StickyNotesToolProps {
  language: Language;
  medium?: StudyMedium;
  uid?: string | null;
  initialTopic?: string;
  onRequireLogin?: () => void;
  quota?: ImageQuotaStatus | null;
  onQuotaUpdate?: (q: ImageQuotaStatus) => void;
}

const COLOR_STYLES: Record<StickyNoteColor, { bg: string; border: string; dot: string; label: string }> = {
  sky: {
    bg: 'bg-[#E8F3FF] dark:bg-[#10253D]',
    border: 'border-[#B8DAFF] dark:border-[#245082]',
    dot: 'bg-[#60A5FA]',
    label: 'Sky',
  },
  lavender: {
    bg: 'bg-[#F1ECFF] dark:bg-[#21183B]',
    border: 'border-[#D4C6FF] dark:border-[#493482]',
    dot: 'bg-[#A78BFA]',
    label: 'Lavender',
  },
  lemon: {
    bg: 'bg-[#FFF9D6] dark:bg-[#332B10]',
    border: 'border-[#FDE68A] dark:border-[#6B5A1E]',
    dot: 'bg-[#FACC15]',
    label: 'Lemon',
  },
  mint: {
    bg: 'bg-[#E6FAF2] dark:bg-[#102E23]',
    border: 'border-[#A7F3D0] dark:border-[#1E6147]',
    dot: 'bg-[#34D399]',
    label: 'Mint',
  },
  peach: {
    bg: 'bg-[#FFF0E6] dark:bg-[#361E14]',
    border: 'border-[#FDBA74] dark:border-[#783E26]',
    dot: 'bg-[#FB923C]',
    label: 'Peach',
  },
};

const CATEGORIES: StickyNote['category'][] = ['Definition', 'Formula', 'Reminder', 'Key Point'];

export function StickyNotesTool({
  language,
  medium,
  uid,
  initialTopic = '',
  onRequireLogin,
  quota = null,
  onQuotaUpdate,
}: StickyNotesToolProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const isLimitReached = Boolean(quota && quota.remaining <= 0);

  const [notes, setNotes] = useState<StickyNote[]>(() => loadStickyNotes(uid));
  const [search, setSearch] = useState('');
  const [colorFilter, setColorFilter] = useState<StickyNoteColor | 'all'>('all');
  const [onlyPinned, setOnlyPinned] = useState(false);

  const [aiTopic, setAiTopic] = useState(initialTopic);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Instant quick-add / edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftCategory, setDraftCategory] = useState<StickyNote['category']>('Key Point');
  const [draftColor, setDraftColor] = useState<StickyNoteColor>('lemon');
  const [draftSubject, setDraftSubject] = useState('General');

  useEffect(() => {
    setNotes(loadStickyNotes(uid));
  }, [uid]);

  useEffect(() => {
    if (initialTopic) setAiTopic(initialTopic);
  }, [initialTopic]);

  const persist = (next: StickyNote[]) => {
    setNotes(next);
    saveStickyNotes(next, uid);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setDraftTitle('');
    setDraftContent('');
    setDraftCategory('Key Point');
    setDraftColor('lemon');
    setDraftSubject('General');
    setEditorOpen(true);
  };

  const openEditModal = (note: StickyNote) => {
    setEditingId(note.id);
    setDraftTitle(note.title);
    setDraftContent(note.content);
    setDraftCategory(note.category);
    setDraftColor(note.color);
    setDraftSubject(note.subject);
    setEditorOpen(true);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim() && !draftContent.trim()) return;
    const now = Date.now();
    if (editingId) {
      persist(
        notes.map((n) =>
          n.id === editingId
            ? {
                ...n,
                title: draftTitle.trim() || 'Quick Note',
                content: draftContent.trim(),
                category: draftCategory,
                color: draftColor,
                subject: draftSubject.trim() || 'General',
                updatedAt: now,
              }
            : n
        )
      );
    } else {
      const note: StickyNote = {
        id: generateSafeId('sticky'),
        title: draftTitle.trim() || 'Quick Note',
        content: draftContent.trim(),
        category: draftCategory,
        color: draftColor,
        subject: draftSubject.trim() || 'General',
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      persist([note, ...notes]);
    }
    setEditorOpen(false);
    setEditingId(null);
  };

  const togglePin = (id: string) => {
    persist(notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n)));
  };

  const deleteNote = (id: string) => {
    persist(notes.filter((n) => n.id !== id));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) {
      setError(hi ? 'कृपया कोई टॉपिक लिखें।' : 'Please enter a topic to generate sticky notes.');
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/student/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tool: 'sticky-notes',
          topic: aiTopic.trim(),
          medium: effectiveMedium,
          language: effectiveMedium === 'hi' ? 'hi' : 'en',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { notes?: Partial<StickyNote>[] };
        quota?: ImageQuotaStatus;
        error?: string;
        code?: string;
      };
      if (json.quota && typeof json.quota.remaining === 'number') {
        onQuotaUpdate?.(json.quota);
      }
      if (res.status === 401 || json.code === 'AUTH_REQUIRED') {
        onRequireLogin?.();
        setError(json.error || (hi ? 'कृपया जारी रखने के लिए साइन-इन करें।' : 'Please sign in to generate sticky notes.'));
        return;
      }
      if (!res.ok || !Array.isArray(json.data?.notes) || json.data.notes.length === 0) {
        throw new Error(json.error || 'Could not generate sticky notes.');
      }
      const now = Date.now();
      const colors: StickyNoteColor[] = ['sky', 'lavender', 'lemon', 'mint', 'peach'];
      const generated: StickyNote[] = json.data.notes.map((n, i) => {
        const rawColor = String(n.color || '').toLowerCase() as StickyNoteColor;
        const validColor = rawColor in COLOR_STYLES ? rawColor : colors[i % colors.length];
        const rawCat = String(n.category || 'Key Point') as StickyNote['category'];
        return {
          id: generateSafeId('sticky'),
          title: String(n.title || aiTopic.trim()).slice(0, 80),
          content: String(n.content || '').slice(0, 320),
          category: CATEGORIES.includes(rawCat) ? rawCat : 'Key Point',
          color: validColor,
          subject: String(n.subject || aiTopic.trim()).slice(0, 40),
          pinned: false,
          createdAt: now,
          updatedAt: now,
        };
      });
      persist([...generated, ...notes]);
      setAiTopic('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate sticky notes.');
    } finally {
      setIsLoading(false);
    }
  };

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (onlyPinned && !n.pinned) return false;
        if (colorFilter !== 'all' && n.color !== colorFilter) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.subject.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt);
  }, [notes, search, colorFilter, onlyPinned]);

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col md:flex-row gap-2.5">
        <form onSubmit={(e) => void handleGenerate(e)} className="flex-1 flex gap-2">
          <input
            type="text"
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder={hi ? 'AI से स्टिकी नोट्स बनाएँ (टॉपिक लिखें)' : 'Generate AI sticky notes on a topic…'}
            className="flex-1 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isLoading || isLimitReached}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{hi ? 'बनाएँ' : 'AI Notes'}</span>
          </button>
        </form>
        <button
          type="button"
          data-testid="add-sticky-note-btn"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#004AC6] text-[#004AC6] dark:text-[#93C5FD] bg-[#EFF5FF] dark:bg-blue-500/15 px-4 py-2 text-xs font-semibold hover:bg-[#E1ECFF] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{hi ? 'नया नोट जोड़ें' : 'Add Note'}</span>
        </button>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={hi ? 'नोट्स खोजें…' : 'Search notes…'}
            className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] pl-8 pr-3 py-1.5 text-xs focus:border-[#004AC6] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOnlyPinned((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              onlyPinned
                ? 'border-[#004AC6] bg-[#004AC6] text-white'
                : 'border-[#DCE2F3] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Pin className="h-3 w-3" />
            <span>{hi ? 'पिन किए गए' : 'Pinned'}</span>
          </button>
          <button
            type="button"
            onClick={() => setColorFilter('all')}
            className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
              colorFilter === 'all'
                ? 'border-[#004AC6] bg-[#EBF2FF] text-[#004AC6]'
                : 'border-[#DCE2F3] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            All ({notes.length})
          </button>
          {(Object.keys(COLOR_STYLES) as StickyNoteColor[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColorFilter(c)}
              aria-label={`Filter ${COLOR_STYLES[c].label}`}
              className={`h-6 w-6 rounded-full flex items-center justify-center border ${
                colorFilter === c ? 'border-[#004AC6] ring-2 ring-[#004AC6]/30' : 'border-transparent'
              }`}
            >
              <span className={`h-4 w-4 rounded-full ${COLOR_STYLES[c].dot}`} />
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/15 dark:border-red-500/35 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Board Grid */}
      {visibleNotes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0D1526]/70 py-14 px-6 text-center space-y-2">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#FFF9D6] dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
            <StickyIcon className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {hi ? 'कोई स्टिकी नोट नहीं मिला' : 'Your Sticky Note Board is ready'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click “Add Note” for an instant note or generate a topic set with AI.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleNotes.map((note) => {
            const st = COLOR_STYLES[note.color] || COLOR_STYLES.lemon;
            return (
              <div
                key={note.id}
                className={`rounded-2xl border p-4 flex flex-col gap-2 shadow-sm ${st.bg} ${st.border}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 opacity-80">
                      {note.category}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {note.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePin(note.id)}
                      aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                      className={`p-1 rounded-lg transition-colors ${
                        note.pinned
                          ? 'text-[#004AC6] bg-white/70 dark:bg-slate-900/50'
                          : 'text-slate-500 hover:bg-white/50'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(note)}
                      aria-label={`Edit ${note.title}`}
                      className="p-1 rounded-lg text-slate-500 hover:bg-white/50 hover:text-slate-900"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNote(note.id)}
                      aria-label={`Delete ${note.title}`}
                      className="p-1 rounded-lg text-slate-500 hover:bg-red-100 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap flex-1">
                  {note.content}
                </p>
                <div className="pt-1 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">{note.subject}</span>
                  {note.pinned && <span className="font-semibold text-[#004AC6] dark:text-[#93C5FD]">Pinned</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Sticky Note' : 'Add Sticky Note'}
        >
          <form
            onSubmit={handleSaveEditor}
            className="w-full max-w-md rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base text-slate-900 dark:text-white">
                {editingId
                  ? hi ? 'स्टिकी नोट संपादित करें' : 'Edit Sticky Note'
                  : hi ? 'नया स्टिकी नोट जोड़ें' : 'Add Sticky Note'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close note editor"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder={hi ? 'शीर्षक' : 'Note heading'}
              autoFocus
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3.5 py-2 text-sm focus:border-[#004AC6] focus:outline-none"
            />
            <textarea
              rows={4}
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder={hi ? 'मुख्य बिंदु, सूत्र या रिमाइंडर लिखें…' : 'Definition, formula, or reminder…'}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3.5 py-2 text-sm focus:border-[#004AC6] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value as StickyNote['category'])}
                aria-label="Note category"
                className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="text"
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                placeholder="Subject tag"
                className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#091120] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {(Object.keys(COLOR_STYLES) as StickyNoteColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDraftColor(c)}
                    aria-label={COLOR_STYLES[c].label}
                    className={`h-7 w-7 rounded-full flex items-center justify-center border-2 ${
                      draftColor === c ? 'border-[#004AC6]' : 'border-transparent'
                    }`}
                  >
                    <span className={`h-5 w-5 rounded-full ${COLOR_STYLES[c].dot}`} />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-1.5 text-xs font-semibold"
                >
                  {editingId ? 'Save Changes' : 'Add Note'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
