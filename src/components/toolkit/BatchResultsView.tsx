import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Layers,
  Network,
  RotateCcw,
  StickyNote,
  XCircle,
} from 'lucide-react';
import type {
  MindMapData,
  QuestionPaperData,
  QuizData,
  ShortNotesData,
  StickyNoteColor,
} from '../../types';
import { exportStudyMaterialToPdf } from '../../utils/pdfExport';
import type { StudyMedium } from '../../utils/studyScope';
import type { ToolkitCatalogId } from '../../utils/toolkitSelection';

interface BatchResultsViewProps {
  tools: ToolkitCatalogId[];
  results: Record<string, Record<string, unknown>>;
  errors: Record<string, string>;
  medium: StudyMedium;
  topic: string;
}

const STICKY_COLORS: Record<StickyNoteColor, string> = {
  sky: 'bg-[#E8F3FF] dark:bg-[#10253D] border-[#B8DAFF] dark:border-[#245082]',
  lavender: 'bg-[#F1ECFF] dark:bg-[#21183B] border-[#D4C6FF] dark:border-[#493482]',
  lemon: 'bg-[#FFF9D6] dark:bg-[#332B10] border-[#FDE68A] dark:border-[#6B5A1E]',
  mint: 'bg-[#E6FAF2] dark:bg-[#102E23] border-[#A7F3D0] dark:border-[#1E6147]',
  peach: 'bg-[#FFF0E6] dark:bg-[#361E14] border-[#FDBA74] dark:border-[#783E26]',
};

const TOOL_META: Record<string, { label: string; labelHi: string; icon: typeof BookOpen; accent: string }> = {
  'short-notes': {
    label: 'Short Notes Generator',
    labelHi: 'शॉर्ट नोट्स जनरेटर',
    icon: BookOpen,
    accent: 'text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15',
  },
  'sticky-notes': {
    label: 'Sticky Notes Board',
    labelHi: 'स्टिकी नोट्स बोर्ड',
    icon: StickyNote,
    accent: 'text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15',
  },
  mindmap: {
    label: 'Mind Map Generator',
    labelHi: 'माइंड मैप जनरेटर',
    icon: Network,
    accent: 'text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15',
  },
  flashcards: {
    label: 'Smart Flashcards',
    labelHi: 'स्मार्ट फ़्लैशकार्ड',
    icon: Layers,
    accent: 'text-violet-600 dark:text-violet-300 bg-violet-50 dark:bg-violet-500/15',
  },
  quiz: {
    label: 'Quiz Generator',
    labelHi: 'क्विज़ जनरेटर',
    icon: ClipboardCheck,
    accent: 'text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15',
  },
  'question-paper': {
    label: 'Question Paper Generator',
    labelHi: 'प्रश्न पत्र जनरेटर',
    icon: FileSpreadsheet,
    accent: 'text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15',
  },
};

function toolDataToPlainText(toolId: string, data: Record<string, unknown>, topic: string): string {
  if (toolId === 'short-notes') {
    const d = data as unknown as ShortNotesData;
    return [
      d.title || topic,
      d.summary || '',
      '',
      ...(Array.isArray(d.definitions) && d.definitions.length > 0
        ? ['Key Definitions:', ...d.definitions.map((def) => `- ${def.term}: ${def.meaning}`), '']
        : []),
      ...(Array.isArray(d.keyPoints) && d.keyPoints.length > 0
        ? ['Key Points:', ...d.keyPoints.map((p) => `- ${p}`), '']
        : []),
      ...(Array.isArray(d.sections)
        ? d.sections.flatMap((s) => [s.heading, s.content, ''])
        : []),
      d.quickTip ? `Exam Tip: ${d.quickTip}` : '',
    ]
      .filter((line) => line !== undefined)
      .join('\n');
  }

  if (toolId === 'sticky-notes') {
    const notes = Array.isArray(data.notes) ? (data.notes as Record<string, unknown>[]) : [];
    return notes
      .map((n, i) => `${i + 1}. ${String(n.title || '')} [${String(n.category || 'Key Point')}]\n${String(n.content || '')}`)
      .join('\n\n');
  }

  if (toolId === 'mindmap') {
    const mm = data as unknown as MindMapData;
    const lines: string[] = [mm.title || topic, `Central Topic: ${mm.root?.label || topic}`, ''];
    for (const branch of mm.root?.children ?? []) {
      lines.push(`• ${branch.label}`);
      for (const child of branch.children ?? []) {
        lines.push(`   - ${child.label}`);
      }
    }
    return lines.join('\n');
  }

  if (toolId === 'flashcards') {
    const cards = Array.isArray(data.cards) ? (data.cards as { front?: string; back?: string }[]) : [];
    return cards.map((c, i) => `Card ${i + 1}\nQ: ${c.front || ''}\nA: ${c.back || ''}`).join('\n\n');
  }

  if (toolId === 'quiz') {
    const qz = data as unknown as QuizData;
    return (qz.questions ?? [])
      .map((q, i) => {
        const opts = q.options?.length ? `\n   ${q.options.join(' | ')}` : '';
        return `${i + 1}. ${q.question}${opts}\n   Answer: ${q.correctAnswer}${q.explanation ? ` (${q.explanation})` : ''}`;
      })
      .join('\n\n');
  }

  if (toolId === 'question-paper') {
    const qp = data as unknown as QuestionPaperData;
    const lines: string[] = [
      qp.title || topic,
      `Class: ${qp.studentClass || ''} | Subject: ${qp.subject || ''} | Total Marks: ${qp.totalMarks || ''} | Time: ${qp.timeAllowed || ''}`,
      '',
    ];
    for (const sec of qp.sections ?? []) {
      lines.push(sec.sectionTitle);
      for (const q of sec.questions ?? []) {
        lines.push(`${q.number}. ${q.question} [${q.marks}M]`);
        if (q.options?.length) lines.push(`   ${q.options.join('   ')}`);
        if (q.answer) lines.push(`   Ans: ${q.answer}`);
      }
      lines.push('');
    }
    return lines.join('\n');
  }

  return JSON.stringify(data, null, 2);
}

export function BatchResultsView({ tools, results, errors, medium, topic }: BatchResultsViewProps) {
  const hi = medium === 'hi';
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [showPaperAnswers, setShowPaperAnswers] = useState(false);

  const handleCopy = async (toolId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(toolId);
      setTimeout(() => setCopiedKey((prev) => (prev === toolId ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportPdf = (toolId: string, label: string, text: string) => {
    exportStudyMaterialToPdf({
      title: `${label} — ${topic}`,
      subtitle: 'Generated by Your AI Student Toolkit',
      bodyText: text,
      style: 'document',
      fileName: `your-ai-${toolId}-${topic.slice(0, 24)}`,
    });
  };

  return (
    <div className="space-y-4" data-testid="toolkit-batch-results">
      {tools.map((toolId) => {
        const meta = TOOL_META[toolId] ?? {
          label: toolId,
          labelHi: toolId,
          icon: BookOpen,
          accent: 'text-[#004AC6] bg-[#EFF5FF]',
        };
        const Icon = meta.icon;
        const data = results[toolId];
        const err = errors[toolId];
        const displayLabel = hi ? meta.labelHi : meta.label;
        const plainText = data ? toolDataToPlainText(toolId, data, topic) : '';

        return (
          <article
            key={toolId}
            data-testid={`batch-output-card-${toolId}`}
            className="rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-sm overflow-hidden"
          >
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#EEF1FA] dark:border-slate-800 bg-[#F8F7FF] dark:bg-[#131C30]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${meta.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-display text-sm text-slate-900 dark:text-white truncate">
                    {displayLabel}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{topic}</p>
                </div>
              </div>

              {data && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy(toolId, plainText)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:border-[#004AC6]/50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {copiedKey === toolId ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{hi ? 'कॉपी हुआ' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{hi ? 'कॉपी' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportPdf(toolId, displayLabel, plainText)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-xs font-semibold transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{hi ? 'PDF डाउनलोड' : 'Export PDF'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Card Body */}
            <div className="p-4">
              {err && !data && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{err}</span>
                </div>
              )}

              {data && toolId === 'short-notes' && (() => {
                const sn = data as unknown as ShortNotesData;
                return (
                  <div className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
                    {sn.title && <h5 className="font-semibold text-base text-slate-900 dark:text-white">{sn.title}</h5>}
                    {sn.summary && <p className="leading-relaxed text-slate-600 dark:text-slate-300">{sn.summary}</p>}
                    {Array.isArray(sn.definitions) && sn.definitions.length > 0 && (
                      <div className="rounded-xl bg-[#F5F4FF] dark:bg-[#131C30] p-3 space-y-1.5">
                        <div className="text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD]">
                          {hi ? 'मुख्य परिभाषाएँ' : 'Key Definitions'}
                        </div>
                        {sn.definitions.map((def, i) => (
                          <div key={i} className="text-xs leading-relaxed">
                            <span className="font-semibold text-slate-900 dark:text-white">{def.term}:</span>{' '}
                            <span>{def.meaning}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {Array.isArray(sn.keyPoints) && sn.keyPoints.length > 0 && (
                      <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed">
                        {sn.keyPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    )}
                    {Array.isArray(sn.sections) && sn.sections.map((sec, i) => (
                      <div key={i} className="space-y-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">{sec.heading}</div>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{sec.content}</p>
                      </div>
                    ))}
                    {sn.quickTip && (
                      <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/25 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                        <span className="font-semibold">{hi ? 'परीक्षा टिप:' : 'Exam Tip:'}</span> {sn.quickTip}
                      </div>
                    )}
                  </div>
                );
              })()}

              {data && toolId === 'sticky-notes' && (() => {
                const notes = Array.isArray(data.notes) ? (data.notes as Record<string, unknown>[]) : [];
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {notes.map((n, i) => {
                      const rawColor = String(n.color || 'lemon').toLowerCase() as StickyNoteColor;
                      const bgClass = STICKY_COLORS[rawColor] ?? STICKY_COLORS.lemon;
                      return (
                        <div key={i} className={`rounded-2xl border p-3.5 space-y-1.5 ${bgClass}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {String(n.title || '')}
                            </span>
                            <span className="text-[10px] font-medium opacity-75 text-slate-700 dark:text-slate-200">
                              {String(n.category || 'Key Point')}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                            {String(n.content || '')}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {data && toolId === 'mindmap' && (() => {
                const mm = data as unknown as MindMapData;
                return (
                  <div className="space-y-3">
                    <div className="inline-flex items-center rounded-xl bg-[#004AC6] text-white px-3.5 py-2 text-xs font-bold">
                      {mm.root?.label || mm.title || topic}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {(mm.root?.children ?? []).map((branch, idx) => (
                        <div
                          key={branch.id || idx}
                          className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F8F7FF] dark:bg-[#131C30] p-3 space-y-1.5"
                        >
                          <div className="text-xs font-bold text-[#004AC6] dark:text-[#93C5FD]">
                            {branch.label}
                          </div>
                          <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                            {(branch.children ?? []).map((child, ci) => (
                              <li key={child.id || ci} className="flex items-start gap-1.5">
                                <span className="text-[#004AC6] dark:text-[#60A5FA] font-bold">•</span>
                                <span>{child.label}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {data && toolId === 'flashcards' && (() => {
                const cards = Array.isArray(data.cards) ? (data.cards as { front: string; back: string }[]) : [];
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {cards.map((card, i) => {
                      const key = `${toolId}-${i}`;
                      const isFlipped = Boolean(flippedMap[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setFlippedMap((prev) => ({ ...prev, [key]: !prev[key] }))}
                          className={`text-left rounded-2xl border p-4 transition-all ${
                            isFlipped
                              ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/25'
                              : 'border-[#DCE2F3] dark:border-slate-700 bg-[#F8F7FF] dark:bg-[#131C30] hover:border-[#004AC6]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                            <span>{isFlipped ? (hi ? 'उत्तर' : 'Answer') : (hi ? `कार्ड ${i + 1} · प्रश्न` : `Card ${i + 1} · Question`)}</span>
                            <RotateCcw className="h-3 w-3" />
                          </div>
                          <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                            {isFlipped ? card.back : card.front}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                );
              })()}

              {data && toolId === 'quiz' && (() => {
                const qz = data as unknown as QuizData;
                const qs = qz.questions ?? [];
                const correctCount = qs.filter((q) => {
                  const ans = (quizAnswers[q.id] ?? '').trim().toLowerCase();
                  const expected = (q.correctAnswer ?? '').trim().toLowerCase();
                  return Boolean(ans && (ans === expected || expected.startsWith(ans + ')')));
                }).length;
                return (
                  <div className="space-y-3">
                    {qs.map((q, idx) => {
                      const chosen = quizAnswers[q.id] ?? '';
                      const isRight =
                        quizSubmitted &&
                        Boolean(
                          chosen.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase() ||
                            q.correctAnswer.trim().toLowerCase().startsWith(chosen.trim().toLowerCase() + ')')
                        );
                      return (
                        <div
                          key={q.id || idx}
                          className="rounded-xl border border-[#E4E7F5] dark:border-slate-700/90 bg-[#FAF9FF] dark:bg-[#131C30] p-3.5 space-y-2"
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {idx + 1}. {q.question}
                          </div>
                          {q.options?.length ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {q.options.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={quizSubmitted}
                                  onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: opt }))}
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
                              value={chosen}
                              disabled={quizSubmitted}
                              onChange={(e) => setQuizAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                              placeholder={hi ? 'उत्तर लिखें...' : 'Type your answer...'}
                              className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#004AC6] focus:outline-none"
                            />
                          )}
                          {quizSubmitted && (
                            <div className={`text-[11px] flex items-start gap-1.5 ${isRight ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                              {isRight ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" /> : <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
                              <span>
                                <strong>{hi ? 'सही उत्तर:' : 'Answer:'}</strong> {q.correctAnswer}
                                {q.explanation ? ` — ${q.explanation}` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (quizSubmitted) {
                            setQuizSubmitted(false);
                            setQuizAnswers({});
                          } else {
                            setQuizSubmitted(true);
                          }
                        }}
                        className="rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2 text-xs font-semibold transition-colors"
                      >
                        {quizSubmitted ? (hi ? 'पुनः प्रयास करें' : 'Retry Quiz') : (hi ? 'उत्तर जाँचें' : 'Check Answers')}
                      </button>
                      {quizSubmitted && (
                        <span className="text-xs font-bold text-[#004AC6] dark:text-[#93C5FD]">
                          {hi ? `स्कोर: ${correctCount}/${qs.length}` : `Score: ${correctCount}/${qs.length}`}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}

              {data && toolId === 'question-paper' && (() => {
                const qp = data as unknown as QuestionPaperData;
                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7F5] dark:border-slate-700 pb-2">
                      <div>
                        <h5 className="font-semibold text-sm text-slate-900 dark:text-white">{qp.title}</h5>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {qp.studentClass} · {qp.subject} · {qp.totalMarks} Marks · {qp.timeAllowed}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPaperAnswers((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
                      >
                        {showPaperAnswers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        <span>{showPaperAnswers ? (hi ? 'उत्तर कुंजी छिपाएँ' : 'Hide Answer Key') : (hi ? 'उत्तर कुंजी दिखाएँ' : 'Show Answer Key')}</span>
                      </button>
                    </div>
                    {(qp.sections ?? []).map((sec, si) => (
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
                            {showPaperAnswers && q.answer && (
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
              })()}
            </div>
          </article>
        );
      })}
    </div>
  );
}
