import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { ImageQuotaStatus, Language, QuizData } from '../../types';
import { getAuthHeaders } from '../../utils/apiAuth';
import type { StudentLevel, StudyMedium } from '../../utils/studyScope';

interface QuizToolProps {
  language: Language;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  initialTopic?: string;
  onRequireLogin?: () => void;
  quota?: ImageQuotaStatus | null;
  onQuotaUpdate?: (q: ImageQuotaStatus) => void;
}

export function QuizTool({
  language,
  medium,
  studentLevel,
  initialTopic = '',
  onRequireLogin,
  quota = null,
  onQuotaUpdate,
}: QuizToolProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const isLimitReached = Boolean(quota && quota.remaining <= 0);
  const [topic, setTopic] = useState(initialTopic);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [count, setCount] = useState(6);
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
  }, [initialTopic]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError(hi ? 'कृपया क्विज़ के लिए कोई टॉपिक दर्ज करें।' : 'Please enter a topic or chapter name.');
      return;
    }
    setError(null);
    setIsLoading(true);
    setSubmitted(false);
    setAnswers({});

    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/student/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tool: 'quiz',
          topic: topic.trim(),
          difficulty,
          count,
          level: studentLevel,
          medium: effectiveMedium,
          language: effectiveMedium === 'hi' ? 'hi' : 'en',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: QuizData;
        quota?: ImageQuotaStatus;
        error?: string;
        code?: string;
      };
      if (json.quota && typeof json.quota.remaining === 'number') {
        onQuotaUpdate?.(json.quota);
      }
      if (res.status === 401 || json.code === 'AUTH_REQUIRED') {
        onRequireLogin?.();
        setError(json.error || (hi ? 'कृपया जारी रखने के लिए साइन-इन करें।' : 'Please sign in to generate a quiz.'));
        return;
      }
      if (!res.ok || !Array.isArray(json.data?.questions) || json.data.questions.length === 0) {
        throw new Error(json.error || 'Could not generate quiz.');
      }
      setQuiz(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz.');
    } finally {
      setIsLoading(false);
    }
  };

  const isAnswerCorrect = (questionId: string, correct: string) => {
    const userAns = (answers[questionId] ?? '').trim().toLowerCase();
    const expected = correct.trim().toLowerCase();
    if (!userAns) return false;
    return userAns === expected || expected.startsWith(userAns + ')');
  };

  const score = quiz
    ? quiz.questions.filter((q) => isAnswerCorrect(q.id, q.correctAnswer)).length
    : 0;
  const total = quiz?.questions.length ?? 0;

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => void handleGenerate(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={hi ? 'क्विज़ टॉपिक (जैसे: भिन्न, कोशिका, इतिहास)' : 'Quiz topic (e.g., Fractions, Cell Structure, Optics)'}
          className="sm:col-span-6 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
        />
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')}
          aria-label="Quiz difficulty"
          className="sm:col-span-2 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
        >
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <select
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          aria-label="Question count"
          className="sm:col-span-2 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
        >
          <option value={5}>5 Qs</option>
          <option value={6}>6 Qs</option>
          <option value={8}>8 Qs</option>
          <option value={10}>10 Qs</option>
        </select>
        <button
          type="submit"
          disabled={isLoading || isLimitReached}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-50 whitespace-nowrap"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{hi ? 'शुरू करें' : 'Generate'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/15 dark:border-red-500/35 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {quiz ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-[#F4F8FF] dark:bg-[#10182B] p-4">
            <div>
              <h3 className="font-display text-lg text-slate-900 dark:text-white">{quiz.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {quiz.topic} · {quiz.difficulty} · {total} questions
              </p>
            </div>
            {submitted && (
              <div className="rounded-xl bg-[#004AC6] text-white px-4 py-2 text-sm font-bold tabular-nums">
                Score: {score}/{total} ({total ? Math.round((score / total) * 100) : 0}%)
              </div>
            )}
          </div>

          <div className="space-y-3.5">
            {quiz.questions.map((q, idx) => {
              const userAns = answers[q.id] ?? '';
              const correct = isAnswerCorrect(q.id, q.correctAnswer);
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    submitted
                      ? correct
                        ? 'border-emerald-300 dark:border-emerald-500/35 bg-emerald-50/50 dark:bg-emerald-500/10'
                        : 'border-red-300 dark:border-red-500/35 bg-red-50/50 dark:bg-red-500/10'
                      : 'border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0D1526]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                      <span className="font-bold mr-1.5">{idx + 1}.</span>
                      {q.question}
                    </p>
                    {submitted && (
                      correct ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-500 shrink-0" />
                      )
                    )}
                  </div>

                  {q.type === 'fill_blank' || !q.options?.length ? (
                    <input
                      type="text"
                      value={userAns}
                      disabled={submitted}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder={hi ? 'अपना उत्तर लिखें...' : 'Type your answer...'}
                      className="w-full max-w-sm rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0B1221] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none disabled:opacity-75"
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => {
                        const selected = userAns === opt;
                        const isRightOpt = submitted && opt.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={submitted}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`text-left rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-all ${
                              isRightOpt
                                ? 'border-emerald-500 bg-emerald-100 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-200'
                                : selected
                                ? 'border-[#004AC6] bg-[#EBF2FF] text-[#004AC6] dark:bg-blue-500/25 dark:text-[#93C5FD]'
                                : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] text-slate-700 dark:text-slate-200 hover:bg-[#F4F7FF]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {submitted && (
                    <div className="rounded-xl bg-white/80 dark:bg-[#0B1221]/80 border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                      <p>
                        <strong>{hi ? 'सही उत्तर:' : 'Correct Answer:'}</strong> {q.correctAnswer}
                      </p>
                      <p>{q.explanation}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            {submitted ? (
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setAnswers({});
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{hi ? 'फिर से प्रयास करें' : 'Retake Quiz'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>{hi ? 'क्विज़ सबमिट करें' : 'Submit & Check Score'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0D1526]/70 py-14 px-6 text-center">
          <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-[#EBF2FF] dark:bg-blue-500/15 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center">
            <ClipboardCheck className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {hi ? 'इंटरएक्टिव क्विज़ के साथ अपनी तैयारी जाँचें' : 'Test your knowledge with interactive quizzes'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {hi ? 'MCQ, सही/गलत और रिक्त स्थान प्रश्न + तुरंत स्कोर।' : 'Includes MCQs, True/False, Fill in the Blanks, live score & explanations.'}
          </p>
        </div>
      )}
    </div>
  );
}
