import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { FlashcardDeck, FlashcardItem, ImageQuotaStatus, Language } from '../../types';
import { getAuthHeaders } from '../../utils/apiAuth';
import { generateSafeId } from '../../utils/chatHelpers';
import { loadFlashcardDecks, saveFlashcardDecks } from '../../utils/studentStorage';
import type { StudentLevel, StudyMedium } from '../../utils/studyScope';

interface FlashcardToolProps {
  language: Language;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  uid?: string | null;
  initialTopic?: string;
  initialSubject?: string;
  onRequireLogin?: () => void;
  quota?: ImageQuotaStatus | null;
  onQuotaUpdate?: (q: ImageQuotaStatus) => void;
}

const COUNT_OPTIONS = [4, 6, 8, 10, 12, 15, 20, 25, 30] as const;

export function FlashcardTool({
  language,
  medium,
  studentLevel = 'Class 9–10',
  uid,
  initialTopic = '',
  initialSubject = '',
  onRequireLogin,
  quota = null,
  onQuotaUpdate,
}: FlashcardToolProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const hg = effectiveMedium === 'hinglish';
  const isLimitReached = Boolean(quota && quota.remaining <= 0);

  const [decks, setDecks] = useState<FlashcardDeck[]>(() => loadFlashcardDecks(uid));
  const [activeDeckId, setActiveDeckId] = useState<string | null>(() => decks[0]?.id ?? null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [topic, setTopic] = useState(initialTopic);
  const [subject, setSubject] = useState(initialSubject || 'General');
  const [count, setCount] = useState<number>(10);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadFlashcardDecks(uid);
    setDecks(loaded);
    setActiveDeckId((prev) => (prev && loaded.some((d) => d.id === prev) ? prev : loaded[0]?.id ?? null));
  }, [uid]);

  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
    if (initialSubject) setSubject(initialSubject);
  }, [initialTopic, initialSubject]);

  const persistDecks = (next: FlashcardDeck[]) => {
    setDecks(next);
    saveFlashcardDecks(next, uid);
  };

  const activeDeck = decks.find((d) => d.id === activeDeckId) ?? null;
  const totalCards = activeDeck?.cards.length ?? 0;
  const safeIndex = totalCards > 0 ? Math.min(cardIndex, totalCards - 1) : 0;
  const activeCard = activeDeck?.cards[safeIndex] ?? null;

  // Single source-of-truth counters derived strictly from activeDeck.cards
  const hardCount = activeDeck ? activeDeck.cards.filter((c) => c.status === 'hard' || c.status === 'review').length : 0;
  const goodCount = activeDeck ? activeDeck.cards.filter((c) => c.status === 'good').length : 0;
  const easyCount = activeDeck ? activeDeck.cards.filter((c) => c.status === 'easy' || c.status === 'known').length : 0;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError(hi ? 'कृपया कोई टॉपिक लिखें।' : 'Please enter a topic or chapter.');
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
          tool: 'flashcards',
          topic: topic.trim(),
          subject: subject.trim() || 'General',
          count,
          level: studentLevel,
          medium: effectiveMedium,
          language: effectiveMedium === 'hi' ? 'hi' : 'en',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { title?: string; subject?: string; topic?: string; cards?: { front: string; back: string }[] };
        quota?: ImageQuotaStatus;
        error?: string;
        code?: string;
      };
      if (json.quota && typeof json.quota.remaining === 'number') {
        onQuotaUpdate?.(json.quota);
      }
      if (res.status === 401 || json.code === 'AUTH_REQUIRED') {
        onRequireLogin?.();
        setError(json.error || (hi ? 'कृपया जारी रखने के लिए साइन-इन करें।' : 'Please sign in to generate flashcards.'));
        return;
      }
      if (!res.ok || !json.data?.cards?.length) {
        throw new Error(json.error || 'Could not generate flashcards.');
      }

      // Deduplicate fronts cleanly & keep exact capped count
      const seen = new Set<string>();
      const uniqueCards: FlashcardItem[] = [];
      for (const c of json.data.cards) {
        const front = String(c.front || '').trim();
        const back = String(c.back || '').trim();
        const key = front.toLowerCase();
        if (!front || !back || seen.has(key)) continue;
        seen.add(key);
        uniqueCards.push({
          id: generateSafeId('card'),
          front,
          back,
          status: 'new',
        });
        if (uniqueCards.length >= count) break;
      }

      if (uniqueCards.length === 0) {
        throw new Error('Could not generate valid unique flashcards. Please retry.');
      }

      const now = Date.now();
      const newDeck: FlashcardDeck = {
        id: generateSafeId('deck'),
        title: json.data.title || topic.trim(),
        subject: json.data.subject || subject.trim() || 'General',
        topic: json.data.topic || topic.trim(),
        cards: uniqueCards,
        createdAt: now,
        updatedAt: now,
      };
      const updated = [newDeck, ...decks];
      persistDecks(updated);
      setActiveDeckId(newDeck.id);
      setCardIndex(0);
      setFlipped(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate flashcards.');
    } finally {
      setIsLoading(false);
    }
  };

  const rateCard = (rating: 'hard' | 'good' | 'easy') => {
    if (!activeDeck || !activeCard) return;
    const updated = decks.map((deck) =>
      deck.id === activeDeck.id
        ? {
            ...deck,
            updatedAt: Date.now(),
            cards: deck.cards.map((c) => (c.id === activeCard.id ? { ...c, status: rating } : c)),
          }
        : deck
    );
    persistDecks(updated);
    if (safeIndex < totalCards - 1) {
      setCardIndex(safeIndex + 1);
      setFlipped(false);
    }
  };

  const deleteDeck = (id: string) => {
    const updated = decks.filter((d) => d.id !== id);
    persistDecks(updated);
    if (activeDeckId === id) {
      setActiveDeckId(updated[0]?.id ?? null);
      setCardIndex(0);
      setFlipped(false);
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => void handleGenerate(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={hi ? 'टॉपिक (जैसे: प्रकाश संश्लेषण, डेटा स्ट्रक्चर्स)' : 'Topic (e.g., Cell Division, Linear Algebra, Supply & Demand)'}
          className="sm:col-span-5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
        />
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={hi ? 'विषय' : 'Subject'}
          className="sm:col-span-3 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
        />
        <select
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          aria-label="Flashcard count"
          data-testid="flashcard-count-select"
          className="sm:col-span-2 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
        >
          {COUNT_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n} {hi ? 'कार्ड' : 'Cards'}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={isLoading || isLimitReached}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{hi ? 'बनाएँ' : 'Generate'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/15 dark:border-red-500/35 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {decks.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {decks.map((d) => {
            const active = d.id === activeDeckId;
            return (
              <div
                key={d.id}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium shrink-0 ${
                  active
                    ? 'border-[#004AC6] bg-[#EBF2FF] dark:bg-blue-500/20 text-[#004AC6] dark:text-[#93C5FD]'
                    : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveDeckId(d.id);
                    setCardIndex(0);
                    setFlipped(false);
                  }}
                >
                  {d.title} ({d.cards.length})
                </button>
                <button
                  type="button"
                  onClick={() => deleteDeck(d.id)}
                  aria-label={`Delete deck ${d.title}`}
                  className="text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activeDeck && activeCard ? (
        <div className="space-y-4">
          {/* Single Source-of-Truth Progress Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {hi ? `कार्ड ${safeIndex + 1} / ${totalCards}` : `Card ${safeIndex + 1} of ${totalCards}`}
            </span>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="rounded-md bg-rose-50 dark:bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                Hard: {hardCount}
              </span>
              <span className="rounded-md bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Good: {goodCount}
              </span>
              <span className="rounded-md bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Easy: {easyCount}
              </span>
            </div>
          </div>

          {/* Flip Card */}
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            data-testid="smart-flashcard-surface"
            className="w-full min-h-[220px] rounded-3xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] p-8 text-center flex flex-col items-center justify-center gap-4 shadow-sm hover:border-[#004AC6]/60 transition-all cursor-pointer"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#004AC6] dark:text-[#93C5FD]">
              {flipped
                ? hi ? 'उत्तर (Answer)' : 'Answer'
                : hi ? 'प्रश्न / शब्द (Question)' : 'Question / Term'}
            </span>
            <p className="font-display text-lg sm:text-xl leading-relaxed text-slate-900 dark:text-white max-w-2xl">
              {flipped ? activeCard.back : activeCard.front}
            </p>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{hi ? 'पलटने के लिए क्लिक करें' : hg ? 'Flip karne ke liye click karein' : 'Click card to flip'}</span>
            </span>
          </button>

          {/* Rating & Nav Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => {
                  setCardIndex((i) => Math.max(0, i - 1));
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{hi ? 'पिछला' : 'Previous'}</span>
              </button>
              <button
                type="button"
                disabled={safeIndex >= totalCards - 1}
                onClick={() => {
                  setCardIndex((i) => Math.min(totalCards - 1, i + 1));
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <span>{hi ? 'अगला' : 'Next'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2" role="group" aria-label="Rate difficulty">
              <button
                type="button"
                data-testid="rate-hard-btn"
                onClick={() => rateCard('hard')}
                className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
              >
                {hi ? 'कठिन (Hard)' : 'Hard'}
              </button>
              <button
                type="button"
                data-testid="rate-good-btn"
                onClick={() => rateCard('good')}
                className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100"
              >
                {hi ? 'अच्छा (Good)' : 'Good'}
              </button>
              <button
                type="button"
                data-testid="rate-easy-btn"
                onClick={() => rateCard('easy')}
                className="rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
              >
                {hi ? 'आसान (Easy)' : 'Easy'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0D1526]/70 py-14 px-6 text-center space-y-2">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#EBF2FF] dark:bg-blue-500/15 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center">
            <Layers className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {hi ? 'कोई भी विषय चुनें और स्मार्ट फ़्लैशकार्ड बनाएँ' : 'Create Smart Flashcards for Active Recall'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose 4 to 30 unique cards, flip to reveal answers, and track mastery with Hard / Good / Easy.
          </p>
        </div>
      )}
    </div>
  );
}
