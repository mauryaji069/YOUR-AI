import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Layers,
  RotateCw,
  Shuffle,
} from 'lucide-react';
import type { FlashcardDeck, Language } from '../../types';
import { loadFlashcardDecks, saveFlashcardDecks } from '../../utils/studentStorage';

interface FlashcardsFlipViewerProps {
  cards: Array<{ id: string; front: string; back: string }>;
  title: string;
  subject: string;
  uid: string | null;
  language: Language;
  onNotify: (msg: string) => void;
}

export function FlashcardsFlipViewer({
  cards,
  title,
  subject,
  uid,
  language,
  onNotify,
}: FlashcardsFlipViewerProps) {
  const hi = language === 'hi';
  const [viewMode, setViewMode] = useState<'deck' | 'grid'>('deck');
  const [order, setOrder] = useState<number[]>(() => cards.map((_, i) => i));
  const [currentIdx, setCurrentIdx] = useState(0);
  const [deckFlipped, setDeckFlipped] = useState(false);
  const [gridFlipped, setGridFlipped] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);

  // Sync order when card count changes (e.g., after regenerate)
  const orderedCards = useMemo(() => {
    const valid = order.filter((i) => i >= 0 && i < cards.length);
    if (valid.length === cards.length) {
      return valid.map((i) => cards[i]);
    }
    return cards;
  }, [cards, order]);

  const safeIdx = Math.min(currentIdx, Math.max(0, orderedCards.length - 1));
  const currentCard = orderedCards[safeIdx];

  const handlePrev = () => {
    setDeckFlipped(false);
    setCurrentIdx((i) => (i <= 0 ? orderedCards.length - 1 : i - 1));
  };

  const handleNext = () => {
    setDeckFlipped(false);
    setCurrentIdx((i) => (i >= orderedCards.length - 1 ? 0 : i + 1));
  };

  const handleShuffle = () => {
    const next = cards.map((_, i) => i);
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setOrder(next);
    setCurrentIdx(0);
    setDeckFlipped(false);
    onNotify(hi ? 'फ़्लैशकार्ड शफल किए गए।' : 'Flashcards shuffled.');
  };

  const handleSaveDeck = () => {
    const existing = loadFlashcardDecks(uid);
    const now = Date.now();
    const deck: FlashcardDeck = {
      id: `vfc_deck_${now.toString(36)}`,
      title: title || 'Study Flashcards',
      subject: subject || 'Study Notes',
      topic: title || 'Lecture Study',
      cards: cards.map((c, i) => ({
        id: `fc_${now.toString(36)}_${i}`,
        front: c.front,
        back: c.back,
        status: 'new',
      })),
      createdAt: now,
      updatedAt: now,
    };
    saveFlashcardDecks([deck, ...existing].slice(0, 40), uid);
    setSaved(true);
    onNotify(hi ? 'फ़्लैशकार्ड डेक टूलकिट में सेव हुआ।' : 'Flashcard deck saved to your Student Toolkit.');
    setTimeout(() => setSaved(false), 3000);
  };

  if (cards.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[#DCE2F3] dark:border-slate-700 p-6 text-center text-xs text-slate-500">
        {hi ? 'कोई फ़्लैशकार्ड उपलब्ध नहीं है।' : 'No flashcards available yet.'}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#131C30] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('deck')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              viewMode === 'deck'
                ? 'bg-white dark:bg-[#0B1221] text-[#004AC6] dark:text-[#93C5FD] shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{hi ? 'फ़ोकस कार्ड' : 'Focus Deck'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-[#0B1221] text-[#004AC6] dark:text-[#93C5FD] shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>{hi ? `सभी (${cards.length})` : `All (${cards.length})`}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>{hi ? 'शफल' : 'Shuffle'}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveDeck}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-xs font-semibold shadow-sm"
          >
            {saved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
            <span>{saved ? (hi ? 'डेक सेव हुआ' : 'Saved to Toolkit') : (hi ? 'फ़्लैशकार्ड डेक सेव करें' : 'Save Deck to Toolkit')}</span>
          </button>
        </div>
      </div>

      {viewMode === 'deck' && currentCard ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            <span>
              {hi ? `कार्ड ${safeIdx + 1} / ${orderedCards.length}` : `Card ${safeIdx + 1} of ${orderedCards.length}`}
            </span>
            <span>{deckFlipped ? (hi ? 'उत्तर दिखाया जा रहा है' : 'Showing Answer') : (hi ? 'प्रश्न दिखाया जा रहा है' : 'Showing Question')}</span>
          </div>

          <button
            type="button"
            data-testid="flashcard-active-card"
            onClick={() => setDeckFlipped((f) => !f)}
            className={`w-full min-h-[240px] flex flex-col items-center justify-between rounded-2xl border-2 p-6 sm:p-8 text-center transition-all shadow-sm ${
              deckFlipped
                ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#132648]'
                : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] hover:border-[#004AC6]/60'
            }`}
          >
            <span className={`text-[11px] font-bold uppercase tracking-widest ${deckFlipped ? 'text-[#004AC6] dark:text-[#93C5FD]' : 'text-slate-400'}`}>
              {deckFlipped ? (hi ? 'उत्तर (Answer)' : 'Answer') : (hi ? 'प्रश्न (Prompt)' : 'Question / Term')}
            </span>
            <div className="my-6 max-w-2xl text-base sm:text-xl font-medium leading-relaxed text-slate-900 dark:text-white">
              {deckFlipped ? currentCard.back : currentCard.front}
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD]">
              <RotateCw className="h-3.5 w-3.5" />
              <span>{hi ? 'पलटने के लिए टैप करें' : 'Click card to flip'}</span>
            </span>
          </button>

          {/* Navigation bar */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] hover:border-[#004AC6]/60 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>{hi ? 'पिछला' : 'Previous'}</span>
            </button>
            <div className="flex-1 max-w-xs h-1.5 rounded-full bg-[#E4E7F5] dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#004AC6] transition-all duration-300"
                style={{ width: `${Math.round(((safeIdx + 1) / orderedCards.length) * 100)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2 text-xs font-semibold"
            >
              <span>{hi ? 'अगला' : 'Next'}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {orderedCards.map((card, idx) => {
            const isBack = Boolean(gridFlipped[card.id]);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setGridFlipped((prev) => ({ ...prev, [card.id]: !prev[card.id] }))}
                className={`min-h-[144px] flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                  isBack
                    ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#132648]'
                    : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] hover:border-[#004AC6]/60'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span>#{idx + 1}</span>
                  <span className={isBack ? 'text-[#004AC6] dark:text-[#93C5FD]' : ''}>
                    {isBack ? (hi ? 'उत्तर' : 'Answer') : (hi ? 'प्रश्न' : 'Front')}
                  </span>
                </div>
                <div className="my-2 text-xs sm:text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                  {isBack ? card.back : card.front}
                </div>
                <div className="inline-flex items-center gap-1 text-[10px] text-[#004AC6] dark:text-[#93C5FD] font-semibold">
                  <RotateCw className="h-3 w-3" />
                  <span>{hi ? 'पलटने के लिए टैप करें' : 'Click to flip'}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
