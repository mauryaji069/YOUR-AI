import React, { useMemo, useState } from 'react';
import { Clock, Eye, EyeOff, FileCheck2, KeyRound, ListChecks } from 'lucide-react';
import type { Language } from '../../types';
import type { GeneratedQuestionPaperOutput } from '../../utils/studyCatalog';

interface QuestionPaperViewProps {
  paper: GeneratedQuestionPaperOutput;
  language: Language;
  sourceNotice?: string;
}

export function QuestionPaperView({ paper, language, sourceNotice }: QuestionPaperViewProps) {
  const hi = language === 'hi';
  const [showAnswers, setShowAnswers] = useState(paper.includeAnswers);
  const [showExplanations, setShowExplanations] = useState(paper.includeExplanations);
  const [showAnswerKey, setShowAnswerKey] = useState(paper.includeAnswerKey);

  const computedStats = useMemo(() => {
    let qCount = 0;
    let totalMarks = 0;
    for (const sec of paper.sections) {
      for (const q of sec.questions) {
        qCount += 1;
        totalMarks += Number(q.marks) || sec.marksEach || 0;
      }
    }
    return { qCount, totalMarks };
  }, [paper.sections]);

  return (
    <div className="space-y-4">
      {/* Interactive visibility toggles */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#F7F9FF] dark:bg-[#111A2E] p-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
          <span>
            <strong className="text-slate-900 dark:text-white">{computedStats.totalMarks}</strong> {hi ? 'कुल अंक' : 'Total Marks'}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span>
            <strong className="text-slate-900 dark:text-white">{computedStats.qCount}</strong> {hi ? 'प्रश्न' : 'Questions'}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#93C5FD]" />
            <strong className="text-slate-900 dark:text-white">{paper.estimatedMinutes}</strong> {hi ? 'मिनट' : 'min'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAnswers((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              showAnswers
                ? 'border-[#004AC6] bg-[#EFF5FF] text-[#004AC6] dark:bg-[#182B4E] dark:text-[#93C5FD]'
                : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#18243E] text-slate-600 dark:text-slate-300'
            }`}
          >
            {showAnswers ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{hi ? 'उत्तर' : 'Answers'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowExplanations((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              showExplanations
                ? 'border-[#004AC6] bg-[#EFF5FF] text-[#004AC6] dark:bg-[#182B4E] dark:text-[#93C5FD]'
                : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#18243E] text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>{hi ? 'व्याख्या' : 'Explanations'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAnswerKey((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              showAnswerKey
                ? 'border-[#004AC6] bg-[#EFF5FF] text-[#004AC6] dark:bg-[#182B4E] dark:text-[#93C5FD]'
                : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#18243E] text-slate-600 dark:text-slate-300'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>{hi ? 'उत्तर कुंजी' : 'Answer Key'}</span>
          </button>
        </div>
      </div>

      {sourceNotice && (
        <p className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          {sourceNotice}
        </p>
      )}

      {/* Printable Exam Sheet */}
      <article className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-6 sm:p-8 shadow-sm space-y-6">
        <header className="text-center border-b-2 border-slate-900/80 dark:border-slate-600 pb-4 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Your AI · Examination Paper
          </div>
          <h2 className="font-display text-xl sm:text-2xl text-slate-900 dark:text-white">
            {paper.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {paper.subject} · {paper.studentClass} · Difficulty: {paper.difficulty}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
            <span>Time Allowed: {paper.estimatedMinutes} Minutes</span>
            <span>Total Questions: {computedStats.qCount}</span>
            <span>Maximum Marks: {computedStats.totalMarks}</span>
          </div>
        </header>

        {/* General Instructions */}
        {paper.generalInstructions && paper.generalInstructions.length > 0 && (
          <section className="rounded-xl bg-[#F8FAFF] dark:bg-[#131C30] border border-[#E4E7F5] dark:border-slate-800 p-4 space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <ListChecks className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#93C5FD]" />
              <span>{hi ? 'सामान्य निर्देश' : 'General Instructions'}</span>
            </h3>
            <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-300 space-y-0.5 leading-relaxed">
              {paper.generalInstructions.map((ins, i) => (
                <li key={i}>{ins}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Sections */}
        <div className="space-y-6">
          {paper.sections.map((sec) => {
            const secMarks = sec.questions.reduce((acc, q) => acc + (Number(q.marks) || sec.marksEach || 0), 0);
            return (
              <section key={sec.code} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#DCE2F3] dark:border-slate-700 pb-2">
                  <div>
                    <h3 className="font-display text-base text-slate-900 dark:text-white">
                      Section {sec.code}: {sec.title}
                    </h3>
                    {sec.instructions && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {sec.instructions}
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-[#004AC6] dark:text-[#93C5FD]">
                    {sec.questions.length} × {sec.marksEach} = {secMarks} Marks
                  </span>
                </div>

                <ol className="space-y-4">
                  {sec.questions.map((q) => (
                    <li key={q.number} className="text-sm text-slate-900 dark:text-slate-100 space-y-2">
                      <div className="flex items-start justify-between gap-4">
                        <p className="leading-relaxed">
                          <span className="font-bold text-[#004AC6] dark:text-[#93C5FD] mr-1.5 tabular-nums">
                            Q{q.number}.
                          </span>
                          {q.question}
                        </p>
                        <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          [{q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}]
                        </span>
                      </div>

                      {q.options && q.options.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-6 text-xs text-slate-700 dark:text-slate-300">
                          {q.options.map((opt, oi) => (
                            <div key={oi}>
                              <span className="font-semibold mr-1">{String.fromCharCode(65 + oi)}.</span>
                              {opt}
                            </div>
                          ))}
                        </div>
                      )}

                      {showAnswers && q.answer && (
                        <div className="ml-6 rounded-lg bg-[#F0FDF4] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                          <strong className="font-semibold">{hi ? 'उत्तर: ' : 'Answer: '}</strong>
                          {q.answer}
                        </div>
                      )}

                      {showExplanations && q.explanation && (
                        <p className="ml-6 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          <strong className="text-slate-800 dark:text-slate-200">{hi ? 'व्याख्या: ' : 'Explanation: '}</strong>
                          {q.explanation}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>

        {/* End-of-paper Answer Key */}
        {showAnswerKey && (
          <section className="border-t-2 border-dashed border-[#DCE2F3] dark:border-slate-700 pt-5 space-y-3">
            <h3 className="font-display text-base text-slate-900 dark:text-white">
              {hi ? 'उत्तर कुंजी (Answer Key)' : 'Answer Key'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {paper.sections.flatMap((sec) =>
                sec.questions.map((q) => (
                  <div
                    key={`ak_${q.number}`}
                    className="rounded-lg border border-[#E4E7F5] dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#131C30] px-2.5 py-1.5 text-slate-700 dark:text-slate-300"
                  >
                    <strong className="text-[#004AC6] dark:text-[#93C5FD] tabular-nums mr-1">
                      Q{q.number}:
                    </strong>
                    <span className="line-clamp-2 inline">{q.answer || '—'}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
