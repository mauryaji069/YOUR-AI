import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  buildTimestampJumpUrl,
  formatTimestamp,
  type GeneratedMcqItem,
  type VideoPlatform,
} from '../../utils/videoParser';

interface VideoQuizPlayerProps {
  items: GeneratedMcqItem[];
  mode: 'quiz' | 'mcqs';
  platform: VideoPlatform;
  sourceUrl: string;
  videoId: string | null;
  language: Language;
}

export function VideoQuizPlayer({
  items,
  mode,
  platform,
  sourceUrl,
  videoId,
  language,
}: VideoQuizPlayerProps) {
  const hi = language === 'hi';
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | 'Easy' | 'Medium' | 'Hard'>('All');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showAllAnswers, setShowAllAnswers] = useState(mode === 'mcqs');

  const filtered = useMemo(
    () =>
      difficultyFilter === 'All'
        ? items
        : items.filter((q) => q.difficulty === difficultyFilter),
    [items, difficultyFilter]
  );

  const score = useMemo(() => {
    let correct = 0;
    for (const q of filtered) {
      if (answers[q.id] === q.correctIndex) correct += 1;
    }
    return correct;
  }, [filtered, answers]);

  const answeredCount = filtered.filter((q) => answers[q.id] !== undefined).length;
  const pct = filtered.length > 0 ? Math.round((score / filtered.length) * 100) : 0;

  const handleReset = () => {
    setAnswers({});
    setSubmitted(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#F7F9FF] dark:bg-[#111A2E] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'Easy', 'Medium', 'Hard'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setDifficultyFilter(lvl);
                setSubmitted(false);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                difficultyFilter === lvl
                  ? 'bg-[#004AC6] text-white'
                  : 'bg-white dark:bg-[#18243E] text-slate-600 dark:text-slate-300 border border-[#DCE2F3] dark:border-slate-700'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {mode === 'mcqs' && (
            <button
              type="button"
              onClick={() => setShowAllAnswers((v) => !v)}
              className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#18243E] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {showAllAnswers
                ? hi
                  ? 'उत्तर छुपाएँ'
                  : 'Hide Answer Key'
                : hi
                  ? 'उत्तर कुंजी दिखाएँ'
                  : 'Show Answer Key'}
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#18243E] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{hi ? 'रीसेट' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {submitted && (
        <div
          data-testid="video-quiz-score"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#004AC6]/30 bg-gradient-to-r from-[#EFF5FF] to-white dark:from-[#122548] dark:to-[#10182B] p-4"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#004AC6] text-white">
              <Trophy className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {hi ? `आपका स्कोर: ${score} / ${filtered.length} (${pct}%)` : `Your Score: ${score} / ${filtered.length} (${pct}%)`}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {pct >= 80
                  ? hi
                    ? 'शानदार तैयारी!'
                    : 'Excellent mastery of this lecture!'
                  : pct >= 50
                    ? hi
                      ? 'अच्छी कोशिश — नीचे व्याख्या पढ़ें।'
                      : 'Good progress — review the explanations below.'
                    : hi
                      ? 'नोट्स दोबारा पढ़ें और फिर प्रयास करें।'
                      : 'Revisit the notes and try once more!'}
              </div>
            </div>
          </div>
          <div className="w-full sm:w-44 h-2.5 rounded-full bg-[#DCE2F3] dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#004AC6] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      <div className="space-y-3.5">
        {filtered.map((q, idx) => {
          const picked = answers[q.id];
          const revealed = submitted || showAllAnswers || (mode === 'quiz' && picked !== undefined);
          const jumpUrl =
            q.timestampSec !== null && q.timestampSec !== undefined
              ? buildTimestampJumpUrl(platform, sourceUrl, videoId, q.timestampSec)
              : null;

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug flex-1">
                  <span className="text-[#004AC6] dark:text-[#93C5FD] mr-1.5">Q{idx + 1}.</span>
                  {q.question}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      q.difficulty === 'Easy'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : q.difficulty === 'Hard'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                    }`}
                  >
                    {q.difficulty}
                  </span>
                  {jumpUrl && q.timestampSec !== null && q.timestampSec !== undefined && (
                    <a
                      href={jumpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#004AC6] dark:text-[#93C5FD] hover:underline"
                    >
                      <Clock className="h-3 w-3" />
                      <span>{formatTimestamp(q.timestampSec)}</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isCorrect = q.correctIndex === optIdx;
                  let cls =
                    'border-[#DCE2F3] dark:border-slate-700 bg-[#FAFBFD] dark:bg-[#131C30] text-slate-800 dark:text-slate-200 hover:border-[#004AC6]/60';
                  if (revealed) {
                    if (isCorrect) {
                      cls =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold';
                    } else if (isPicked && !isCorrect) {
                      cls =
                        'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                    }
                  } else if (isPicked) {
                    cls =
                      'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#182B4E] text-[#004AC6] dark:text-[#93C5FD] font-semibold';
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => {
                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                      }}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all ${cls}`}
                    >
                      <span>
                        <span className="font-bold mr-1.5">{String.fromCharCode(65 + optIdx)}.</span>
                        {opt}
                      </span>
                      {revealed && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      {revealed && isPicked && !isCorrect && (
                        <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {revealed && q.explanation && (
                <p className="mt-3 rounded-xl bg-[#F4F7FF] dark:bg-[#131E36] px-3 py-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-[#004AC6] dark:text-[#93C5FD]">
                    {hi ? 'व्याख्या: ' : 'Explanation: '}
                  </strong>
                  {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {filtered.length > 0 && !submitted && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {hi
              ? `${answeredCount} / ${filtered.length} प्रश्नों के उत्तर दिए गए`
              : `${answeredCount} of ${filtered.length} answered`}
          </span>
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2 text-xs font-semibold shadow-sm"
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>{hi ? 'स्कोर देखें' : 'Check Final Score'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
