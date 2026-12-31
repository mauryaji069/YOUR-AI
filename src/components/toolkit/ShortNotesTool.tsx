import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import type { ImageQuotaStatus, Language, ShortNotesData } from '../../types';
import { getAuthHeaders } from '../../utils/apiAuth';
import { STUDENT_LEVELS, type StudentLevel, type StudyMedium } from '../../utils/studyScope';

interface ShortNotesToolProps {
  language: Language;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  initialTopic?: string;
  initialDetailLevel?: 'short' | 'detailed';
  onSendToChat?: (text: string) => void;
  onRequireLogin?: () => void;
  quota?: ImageQuotaStatus | null;
  onQuotaUpdate?: (q: ImageQuotaStatus) => void;
}

const LEVELS = STUDENT_LEVELS;

export function ShortNotesTool({
  language,
  medium,
  studentLevel,
  initialTopic = '',
  initialDetailLevel = 'short',
  onSendToChat,
  onRequireLogin,
  quota = null,
  onQuotaUpdate,
}: ShortNotesToolProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const isLimitReached = Boolean(quota && quota.remaining <= 0);
  const [topic, setTopic] = useState(initialTopic);
  const [level, setLevel] = useState<string>(studentLevel || LEVELS[2]);
  const [detailLevel, setDetailLevel] = useState<'short' | 'detailed'>(initialDetailLevel);
  const [notes, setNotes] = useState<ShortNotesData | null>(null);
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
    if (initialTopic) setTopic(initialTopic);
    if (initialDetailLevel) setDetailLevel(initialDetailLevel);
  }, [initialTopic, initialDetailLevel]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError(hi ? 'कृपया कोई विषय दर्ज करें।' : 'Please enter a topic or chapter name.');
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
          tool: 'short-notes',
          topic: topic.trim(),
          level,
          detailLevel,
          language: effectiveMedium === 'hi' ? 'hi' : 'en',
          medium: effectiveMedium,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: ShortNotesData;
        quota?: ImageQuotaStatus;
        error?: string;
        code?: string;
      };
      if (json.quota && typeof json.quota.remaining === 'number') {
        onQuotaUpdate?.(json.quota);
      }
      if (res.status === 401 || json.code === 'AUTH_REQUIRED') {
        onRequireLogin?.();
        setError(json.error || (hi ? 'कृपया जारी रखने के लिए साइन-इन करें।' : 'Please sign in to create study notes.'));
        return;
      }
      if (!res.ok || !json.data?.title) {
        throw new Error(json.error || 'Could not generate study notes.');
      }
      setNotes(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study notes.');
    } finally {
      setIsLoading(false);
    }
  };

  const toPlainText = () => {
    if (!notes) return '';
    const parts = [
      notes.title,
      `Level: ${notes.level}`,
      '',
      notes.summary,
      '',
      'Key Definitions:',
      ...(notes.definitions ?? []).map((d) => `- ${d.term}: ${d.meaning}`),
      '',
      'Key Points:',
      ...(notes.keyPoints ?? []).map((p) => `- ${p}`),
      '',
      ...(notes.sections ?? []).map((s) => `${s.heading}\n${s.content}`),
      '',
      notes.quickTip ? `Exam Tip: ${notes.quickTip}` : '',
    ];
    return parts.filter(Boolean).join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(toPlainText());
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          {hi ? 'शॉर्ट नोट्स / चीट शीट (Short Notes / Cheat Sheets)' : 'Short Notes / Cheat Sheets'}
        </h3>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {hi ? 'संक्षिप्त परिभाषाएँ, सूत्र व मुख्य बिंदु' : 'Concise definitions, formulas & revision bullets'}
        </span>
      </div>
      <form onSubmit={(e) => void handleGenerate(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={hi ? 'टॉपिक (जैसे: द्वितीय विश्व युद्ध, विद्युत धारा)' : 'Topic (e.g., World War 2, Electricity, Photosynthesis)'}
          className="sm:col-span-5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
        />
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          aria-label="Academic level"
          className="sm:col-span-3 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
        <div className="sm:col-span-2 inline-flex rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] p-1">
          {(['short', 'detailed'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDetailLevel(lvl)}
              className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                detailLevel === lvl
                  ? 'bg-[#EBF2FF] text-[#004AC6] dark:bg-blue-500/25 dark:text-[#93C5FD]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lvl === 'short' ? (hi ? 'संक्षिप्त' : 'Short') : hi ? 'विस्तृत' : 'Full'}
            </button>
          ))}
        </div>
        <button
          type="submit"
          disabled={isLoading || isLimitReached}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-50 whitespace-nowrap"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{hi ? 'नोट्स बनाएँ' : 'Generate'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/15 dark:border-red-500/35 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notes ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl text-slate-900 dark:text-white">{notes.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {notes.level} · {notes.detailLevel === 'detailed' ? 'Detailed Study Guide' : 'Quick Revision Notes'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? (hi ? 'कॉपी हुआ' : 'Copied') : hi ? 'कॉपी' : 'Copy'}</span>
              </button>
              {onSendToChat && (
                <button
                  type="button"
                  onClick={() => onSendToChat(`Turn these study notes into practice questions:\n\n${toPlainText()}`)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-3.5 py-1.5 text-xs font-semibold shadow-sm"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{hi ? 'चैट में अभ्यास करें' : 'Practice in Chat'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-[#F4F8FF] dark:bg-[#10182B] p-4">
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">{notes.summary}</p>
          </div>

          {notes.definitions?.length > 0 && (
            <div className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0D1526] p-4 space-y-2.5">
              <h4 className="font-display text-sm text-[#004AC6] dark:text-[#60A5FA]">
                {hi ? 'मुख्य परिभाषाएँ' : 'Highlighted Definitions'}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {notes.definitions.map((d, i) => (
                  <div key={i} className="rounded-xl bg-[#F7FAFF] dark:bg-[#131D33] border border-[#E4ECFF] dark:border-slate-800 p-3">
                    <span className="inline-block rounded bg-[#DBEAFE] dark:bg-blue-500/25 px-1.5 py-0.5 text-xs font-semibold text-[#003A9B] dark:text-[#BFDBFE]">
                      {d.term}
                    </span>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{d.meaning}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {notes.keyPoints?.length > 0 && (
            <div className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0D1526] p-4 space-y-2">
              <h4 className="font-display text-sm text-slate-900 dark:text-white">
                {hi ? 'महत्वपूर्ण बिंदु' : 'Key Takeaways'}
              </h4>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                {notes.keyPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {notes.sections?.length > 0 && (
            <div className="space-y-3">
              {notes.sections.map((sec, i) => (
                <div key={i} className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0D1526] p-4">
                  <h4 className="font-display text-base text-slate-900 dark:text-white mb-1">{sec.heading}</h4>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{sec.content}</p>
                </div>
              ))}
            </div>
          )}

          {notes.quickTip && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
              <strong className="font-semibold">{hi ? 'परीक्षा टिप: ' : 'Quick Exam Tip: '}</strong>
              {notes.quickTip}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0D1526]/70 py-14 px-6 text-center">
          <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-[#EBF2FF] dark:bg-blue-500/15 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center">
            <BookOpen className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {hi ? 'सरल और परीक्षा-उपयोगी अध्ययन सामग्री बनाएँ' : 'Generate clean Short or Detailed Study Notes'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {hi ? 'मुख्य परिभाषाएँ, बिंदु और आसान व्याख्याएँ।' : 'Includes highlighted definitions, key points, and exam memory tips.'}
          </p>
        </div>
      )}
    </div>
  );
}
