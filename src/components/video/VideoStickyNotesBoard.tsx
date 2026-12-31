import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Clock,
  Download,
  GripVertical,
  Pin,
  PinOff,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Language, StickyNote, StickyNoteColor } from '../../types';
import {
  buildTimestampJumpUrl,
  formatTimestamp,
  type GeneratedStickyCard,
  type VideoPlatform,
} from '../../utils/videoParser';
import { loadStickyNotes, saveStickyNotes } from '../../utils/studentStorage';

const COLOR_STYLES: Record<
  StickyNoteColor,
  { bg: string; border: string; badge: string; swatch: string; label: string }
> = {
  sky: {
    bg: 'bg-[#EEF6FF] dark:bg-[#132642]',
    border: 'border-[#BFD8FF] dark:border-[#2C4E80]',
    badge: 'bg-[#DCEBFF] text-[#004AC6] dark:bg-[#1F3A66] dark:text-[#93C5FD]',
    swatch: 'bg-sky-300',
    label: 'Sky',
  },
  lavender: {
    bg: 'bg-[#F5F1FF] dark:bg-[#231D3C]',
    border: 'border-[#D9CEFF] dark:border-[#493D7A]',
    badge: 'bg-[#EAE2FF] text-[#5B21B6] dark:bg-[#382E61] dark:text-[#C4B5FD]',
    swatch: 'bg-violet-300',
    label: 'Lavender',
  },
  lemon: {
    bg: 'bg-[#FFFBE6] dark:bg-[#2E2914]',
    border: 'border-[#F5E193] dark:border-[#6A5A22]',
    badge: 'bg-[#FFF1B8] text-[#854D0E] dark:bg-[#4A3F19] dark:text-[#FDE047]',
    swatch: 'bg-amber-300',
    label: 'Lemon',
  },
  mint: {
    bg: 'bg-[#ECFDF5] dark:bg-[#122D25]',
    border: 'border-[#A7F3D0] dark:border-[#225C49]',
    badge: 'bg-[#D1FAE5] text-[#065F46] dark:bg-[#1B4739] dark:text-[#6EE7B7]',
    swatch: 'bg-emerald-300',
    label: 'Mint',
  },
  peach: {
    bg: 'bg-[#FFF2EC] dark:bg-[#331F1A]',
    border: 'border-[#FCCBB8] dark:border-[#6D3D30]',
    badge: 'bg-[#FFE1D4] text-[#9A3412] dark:bg-[#522D24] dark:text-[#FDBA74]',
    swatch: 'bg-orange-300',
    label: 'Peach',
  },
};

const COLOR_ORDER: StickyNoteColor[] = ['sky', 'lemon', 'mint', 'lavender', 'peach'];

interface VideoStickyNotesBoardProps {
  cards: GeneratedStickyCard[];
  onChange: (next: GeneratedStickyCard[]) => void;
  title: string;
  subject: string;
  platform: VideoPlatform;
  sourceUrl: string;
  videoId: string | null;
  uid: string | null;
  language: Language;
  onNotify: (msg: string) => void;
}

export function VideoStickyNotesBoard({
  cards,
  onChange,
  title,
  subject,
  platform,
  sourceUrl,
  videoId,
  uid,
  language,
  onNotify,
}: VideoStickyNotesBoardProps) {
  const hi = language === 'hi';
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [savedToolkit, setSavedToolkit] = useState(false);

  const orderedCards = useMemo(() => {
    const pinned = cards.filter((c) => c.pinned);
    const rest = cards.filter((c) => !c.pinned);
    return [...pinned, ...rest];
  }, [cards]);

  const updateCard = (id: string, patch: Partial<GeneratedStickyCard>) => {
    onChange(cards.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const deleteCard = (id: string) => {
    onChange(cards.filter((c) => c.id !== id));
  };

  const addCard = () => {
    const nextColor = COLOR_ORDER[cards.length % COLOR_ORDER.length];
    onChange([
      {
        id: `vsn_custom_${Date.now().toString(36)}`,
        title: hi ? 'नया नोट' : 'New Sticky Note',
        content: hi ? 'यहाँ मुख्य बिंदु लिखें…' : 'Write your key takeaway here…',
        color: nextColor,
        category: 'Key Point',
        pinned: false,
        timestampSec: null,
      },
      ...cards,
    ]);
  };

  const handleDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = orderedCards.findIndex((c) => c.id === draggedId);
    const toIdx = orderedCards.findIndex((c) => c.id === targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const reordered = [...orderedCards];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    onChange(reordered);
    setDraggedId(null);
    setDragOverId(null);
  };

  const exportTxt = () => {
    const text = [
      title,
      '='.repeat(Math.min(60, title.length || 12)),
      '',
      ...orderedCards.map((c, i) => {
        const ts = c.timestampSec !== null && c.timestampSec !== undefined ? ` [${formatTimestamp(c.timestampSec)}]` : '';
        return `${i + 1}. ${c.pinned ? '[PINNED] ' : ''}[${c.category}] ${c.title}${ts}\n   ${c.content}`;
      }),
    ].join('\n\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40) || 'sticky_notes'}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(hi ? 'स्टिकी नोट्स TXT डाउनलोड हुआ।' : 'Sticky notes exported as TXT.');
  };

  const saveToToolkit = () => {
    const existing = loadStickyNotes(uid);
    const now = Date.now();
    const mapped: StickyNote[] = orderedCards.map((c, idx) => ({
      id: `vsn_tk_${now.toString(36)}_${idx}`,
      title: c.title,
      content: c.content,
      category: c.category,
      color: c.color,
      subject: subject || 'Lecture Notes',
      createdAt: now,
      updatedAt: now,
    }));
    saveStickyNotes([...mapped, ...existing].slice(0, 120), uid);
    setSavedToolkit(true);
    onNotify(
      hi
        ? `${mapped.length} नोट्स आपके Sticky Notes Toolkit में सेव हुए।`
        : `Saved ${mapped.length} cards to your Sticky Notes Toolkit.`
    );
    setTimeout(() => setSavedToolkit(false), 3000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {hi
            ? 'कार्ड को ड्रैग करके क्रम बदलें, पिन करें या सीधे संपादित करें।'
            : 'Drag cards to reorder, pin favorites to the top, edit inline, or save to your toolkit.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addCard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{hi ? 'नया कार्ड' : 'Add Note'}</span>
          </button>
          <button
            type="button"
            onClick={exportTxt}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{hi ? 'TXT एक्सपोर्ट' : 'Export TXT'}</span>
          </button>
          <button
            type="button"
            onClick={saveToToolkit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-xs font-semibold shadow-sm"
          >
            {savedToolkit ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
            <span>
              {savedToolkit
                ? hi
                  ? 'टूलकिट में सेव'
                  : 'Saved to Toolkit'
                : hi
                  ? 'स्टिकी नोट्स में सेव करें'
                  : 'Save to Toolkit'}
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {orderedCards.map((card) => {
          const style = COLOR_STYLES[card.color] ?? COLOR_STYLES.sky;
          const jumpUrl =
            card.timestampSec !== null && card.timestampSec !== undefined
              ? buildTimestampJumpUrl(platform, sourceUrl, videoId, card.timestampSec)
              : null;
          const isOver = dragOverId === card.id && draggedId !== card.id;

          return (
            <div
              key={card.id}
              draggable
              onDragStart={() => setDraggedId(card.id)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverId !== card.id) setDragOverId(card.id);
              }}
              onDragLeave={() => {
                if (dragOverId === card.id) setDragOverId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(card.id);
              }}
              onDragEnd={() => {
                setDraggedId(null);
                setDragOverId(null);
              }}
              className={`group flex flex-col rounded-2xl border p-3.5 shadow-sm transition-all ${style.bg} ${style.border} ${
                isOver ? 'ring-2 ring-[#004AC6] scale-[1.01]' : ''
              } ${draggedId === card.id ? 'opacity-60' : ''}`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title={hi ? 'क्रम बदलने के लिए खींचें' : 'Drag to reorder'}
                  >
                    <GripVertical className="h-3.5 w-3.5" />
                  </span>
                  <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}>
                    {card.category}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateCard(card.id, { pinned: !card.pinned })}
                    aria-label={card.pinned ? `Unpin ${card.title}` : `Pin ${card.title}`}
                    title={card.pinned ? (hi ? 'अनपिन करें' : 'Unpin') : (hi ? 'पिन करें' : 'Pin')}
                    className={`p-1 rounded-md transition-colors ${
                      card.pinned
                        ? 'text-[#004AC6] dark:text-[#93C5FD] bg-white/70 dark:bg-black/25'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {card.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCard(card.id)}
                    aria-label={`Delete note ${card.title}`}
                    className="p-1 rounded-md text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={card.title}
                onChange={(e) => updateCard(card.id, { title: e.target.value })}
                aria-label="Sticky note title"
                className="w-full bg-transparent text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#004AC6]/40 rounded px-1 -mx-1"
              />
              <textarea
                value={card.content}
                onChange={(e) => updateCard(card.id, { content: e.target.value })}
                aria-label="Sticky note content"
                rows={3}
                className="mt-1.5 w-full resize-none bg-transparent text-xs leading-relaxed text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#004AC6]/40 rounded px-1 -mx-1"
              />

              <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {COLOR_ORDER.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updateCard(card.id, { color: c })}
                      aria-label={`Set color ${c} for ${card.title}`}
                      className={`h-3.5 w-3.5 rounded-full border transition-transform ${COLOR_STYLES[c].swatch} ${
                        card.color === c ? 'border-slate-900 dark:border-white scale-110' : 'border-black/15 opacity-70 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
                {jumpUrl && card.timestampSec !== null && card.timestampSec !== undefined && (
                  <a
                    href={jumpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#004AC6] dark:text-[#93C5FD] hover:underline"
                  >
                    <Clock className="h-3 w-3" />
                    <span>{formatTimestamp(card.timestampSec)}</span>
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
