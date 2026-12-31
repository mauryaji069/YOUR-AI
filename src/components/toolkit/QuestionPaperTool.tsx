import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Printer,
  Sparkles,
} from 'lucide-react';
import type { ImageQuotaStatus, Language, QuestionPaperData } from '../../types';
import { getAuthHeaders } from '../../utils/apiAuth';
import type { StudyMedium } from '../../utils/studyScope';

interface QuestionPaperToolProps {
  language: Language;
  medium?: StudyMedium;
  initialClass?: string;
  initialSubject?: string;
  initialTopic?: string;
  onRequireLogin?: () => void;
  quota?: ImageQuotaStatus | null;
  onQuotaUpdate?: (q: ImageQuotaStatus) => void;
}

const CLASSES = ['Class 1–5', 'Class 6–8', 'Class 9–10', 'Class 11–12', 'College / UG', 'Graduation / General'];

export function QuestionPaperTool({
  language,
  medium,
  initialClass = 'Class 9–10',
  initialSubject = 'Science',
  initialTopic = '',
  onRequireLogin,
  quota = null,
  onQuotaUpdate,
}: QuestionPaperToolProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const isLimitReached = Boolean(quota && quota.remaining <= 0);
  const [studentClass, setStudentClass] = useState(initialClass);
  const [subject, setSubject] = useState(initialSubject);
  const [chapter, setChapter] = useState(initialTopic);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [totalMarks, setTotalMarks] = useState(40);
  const [paper, setPaper] = useState<QuestionPaperData | null>(null);
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (initialClass) setStudentClass(initialClass);
    if (initialSubject) setSubject(initialSubject);
    if (initialTopic) setChapter(initialTopic);
  }, [initialClass, initialSubject, initialTopic]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      setError(hi ? 'कृपया विषय लिखें।' : 'Please enter a subject.');
      return;
    }
    setError(null);
    setIsLoading(true);
    setShowAnswerKey(false);

    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/student/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tool: 'question-paper',
          studentClass,
          subject: subject.trim(),
          chapter: chapter.trim() || subject.trim(),
          difficulty,
          totalMarks,
          level: studentClass,
          medium: effectiveMedium,
          language: effectiveMedium === 'hi' ? 'hi' : 'en',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: QuestionPaperData;
        quota?: ImageQuotaStatus;
        error?: string;
        code?: string;
      };
      if (json.quota && typeof json.quota.remaining === 'number') {
        onQuotaUpdate?.(json.quota);
      }
      if (res.status === 401 || json.code === 'AUTH_REQUIRED') {
        onRequireLogin?.();
        setError(json.error || (hi ? 'कृपया जारी रखने के लिए साइन-इन करें।' : 'Please sign in to generate a question paper.'));
        return;
      }
      if (!res.ok || !json.data || !Array.isArray(json.data.sections)) {
        throw new Error(json.error || 'Could not generate question paper.');
      }
      setPaper(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create question paper.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!paper) return;
    const lines: string[] = [
      paper.schoolHeader,
      paper.title,
      `Class: ${paper.studentClass} | Subject: ${paper.subject} | Max Marks: ${paper.totalMarks} | Time: ${paper.timeAllowed}`,
      '',
    ];
    for (const sec of paper.sections) {
      lines.push(`${sec.sectionTitle} (${sec.instructions})`);
      for (const q of sec.questions) {
        lines.push(`${q.number}. ${q.question} [${q.marks}M]`);
        if (q.options?.length) {
          lines.push(`   ${q.options.join('   ')}`);
        }
      }
      lines.push('');
    }
    if (showAnswerKey) {
      lines.push('--- ANSWER KEY ---');
      for (const sec of paper.sections) {
        lines.push(sec.sectionTitle);
        for (const q of sec.questions) {
          lines.push(`${q.number}. ${q.answer}`);
        }
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => void handleGenerate(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <label className="block">
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            {hi ? 'कक्षा' : 'Class'}
          </span>
          <select
            value={studentClass}
            onChange={(e) => setStudentClass(e.target.value)}
            className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
          >
            {CLASSES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            {hi ? 'विषय' : 'Subject'}
          </span>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Science, Maths"
            className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
          />
        </label>

        <label className="block sm:col-span-2 lg:col-span-1">
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            {hi ? 'अध्याय / टॉपिक' : 'Chapter / Topic'}
          </span>
          <input
            type="text"
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            placeholder="e.g., Force & Pressure"
            className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            {hi ? 'कठिनाई स्तर' : 'Difficulty'}
          </span>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')}
            className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
          >
            <option value="Easy">{hi ? 'आसान' : 'Easy'}</option>
            <option value="Medium">{hi ? 'मध्यम' : 'Medium'}</option>
            <option value="Hard">{hi ? 'कठिन' : 'Hard'}</option>
          </select>
        </label>

        <div className="flex items-end gap-2">
          <label className="block w-24 shrink-0">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'कुल अंक' : 'Marks'}
            </span>
            <input
              type="number"
              min={10}
              max={100}
              step={5}
              value={totalMarks}
              onChange={(e) => setTotalMarks(Number(e.target.value) || 40)}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={isLoading || isLimitReached}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-50 whitespace-nowrap"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{isLoading ? (hi ? 'बन रहा...' : 'Building...') : hi ? 'बनाएँ' : 'Generate'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/15 dark:border-red-500/35 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {paper ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <button
              type="button"
              onClick={() => setShowAnswerKey((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF] dark:hover:bg-slate-800"
            >
              {showAnswerKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showAnswerKey ? (hi ? 'उत्तर कुंजी छिपाएँ' : 'Hide Answer Key') : hi ? 'उत्तर कुंजी दिखाएँ' : 'Show Answer Key'}</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF] dark:hover:bg-slate-800"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? (hi ? 'कॉपी हुआ' : 'Copied') : hi ? 'कॉपी करें' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-3.5 py-1.5 text-xs font-semibold shadow-sm"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{hi ? 'प्रिंट / PDF सेव' : 'Print / Save PDF'}</span>
              </button>
            </div>
          </div>

          {/* Printable Question Paper sheet */}
          <div className="print-area rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white text-slate-900 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="text-center border-b-2 border-slate-900 pb-4">
              <p className="text-xs uppercase tracking-[0.16em] text-slate-600 font-semibold">
                {paper.schoolHeader || 'YOUR AI Academic Assessment'}
              </p>
              <h3 className="font-display text-xl sm:text-2xl text-slate-900 mt-1">{paper.title}</h3>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700">
                <span>Class: {paper.studentClass}</span>
                <span>Subject: {paper.subject}</span>
                <span>Time: {paper.timeAllowed}</span>
                <span>Max Marks: {paper.totalMarks}</span>
              </div>
            </div>

            {paper.generalInstructions?.length > 0 && (
              <div className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200">
                <p className="font-semibold mb-1">{hi ? 'सामान्य निर्देश:' : 'General Instructions:'}</p>
                <ul className="list-disc pl-5 space-y-0.5">
                  {paper.generalInstructions.map((inst, i) => (
                    <li key={i}>{inst}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-6">
              {paper.sections.map((sec, sIdx) => (
                <section key={sIdx} className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2 border-b border-slate-300 pb-1">
                    <h4 className="font-bold text-sm text-slate-900">{sec.sectionTitle}</h4>
                    <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {sec.instructions}
                    </span>
                  </div>
                  <ol className="space-y-3 text-sm leading-relaxed">
                    {sec.questions.map((q, qIdx) => (
                      <li key={qIdx} className="space-y-1">
                        <div className="flex items-start justify-between gap-3">
                          <span>
                            <strong className="mr-1.5">{q.number}.</strong>
                            {q.question}
                          </span>
                          <span className="text-xs font-semibold text-slate-600 shrink-0 tabular-nums">
                            [{q.marks} {q.marks === 1 ? 'mark' : 'marks'}]
                          </span>
                        </div>
                        {q.options && q.options.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pl-5 text-xs text-slate-700">
                            {q.options.map((opt, oi) => (
                              <span key={oi}>{opt}</span>
                            ))}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>

            {showAnswerKey && (
              <div className="mt-6 pt-5 border-t-2 border-dashed border-[#004AC6]/50 space-y-4">
                <h4 className="font-display text-lg text-[#004AC6]">
                  {hi ? 'उत्तर कुंजी (Answer Key)' : 'Answer Key'}
                </h4>
                {paper.sections.map((sec, sIdx) => (
                  <div key={sIdx} className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-800">{sec.sectionTitle}</p>
                    <ul className="space-y-1 text-xs text-slate-700 pl-4 list-disc">
                      {sec.questions.map((q, qi) => (
                        <li key={qi}>
                          <strong>Q{q.number}:</strong> {q.answer}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0D1526]/70 py-14 px-6 text-center">
          <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-[#EBF2FF] dark:bg-blue-500/15 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {hi ? 'प्रिंट करने योग्य परीक्षा प्रश्न पत्र बनाएँ' : 'Generate printable exam papers with Answer Keys'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {hi ? 'MCQ, रिक्त स्थान, लघु और दीर्घ उत्तरीय प्रश्न अपने आप तैयार।' : 'Includes MCQs, Fill in the Blanks, Short & Long Answer questions with Print/PDF export.'}
          </p>
        </div>
      )}
    </div>
  );
}
