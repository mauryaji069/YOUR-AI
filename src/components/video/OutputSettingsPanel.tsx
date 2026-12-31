import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { Language } from '../../types';
import {
  buildQuestionPaperBlueprint,
  HANDWRITTEN_STYLES,
  NOTES_DIFFICULTIES,
  QUESTION_COUNT_OPTIONS,
  QUESTION_DIFFICULTIES,
  QUESTION_MARKS_OPTIONS,
  QUESTION_PAPER_TYPES,
  STUDY_LANGUAGES,
  STUDY_MATERIAL_MAP,
  TRANSCRIPT_VARIANTS,
  type OutputConfigState,
  type StudyMaterialId,
} from '../../utils/studyCatalog';

interface OutputSettingsPanelProps {
  selectedIds: StudyMaterialId[];
  configs: Partial<Record<StudyMaterialId, OutputConfigState>>;
  onUpdateConfig: (id: StudyMaterialId, patch: Partial<OutputConfigState>) => void;
  language: Language;
}

export function OutputSettingsPanel({
  selectedIds,
  configs,
  onUpdateConfig,
  language,
}: OutputSettingsPanelProps) {
  const hi = language === 'hi';

  if (selectedIds.length === 0) return null;

  return (
    <section
      aria-label="Output settings"
      className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 sm:p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#004AC6] dark:text-[#93C5FD]" />
          <h2 className="font-display text-sm sm:text-base text-slate-900 dark:text-white">
            {hi ? 'चयनित सामग्री की सेटिंग्स' : 'Settings for Selected Outputs'}
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {hi ? 'हर विकल्प के लिए केवल आवश्यक सेटिंग्स दिखेंगी' : 'Only relevant controls appear for each selected item'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {selectedIds.map((id) => {
          const meta = STUDY_MATERIAL_MAP.get(id);
          const cfg = configs[id];
          if (!meta || !cfg) return null;

          const s = meta.settings;
          const isVisualAuto = meta.renderer === 'mindmap' || meta.renderer === 'diagram';
          const blueprint = s.hasQuestionConfig
            ? buildQuestionPaperBlueprint(cfg.totalMarks, cfg.questionCount, cfg.questionType)
            : null;
          const isPaperMode = meta.renderer === 'question-paper';

          return (
            <div
              key={id}
              data-testid={`settings-card-${id}`}
              className="rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0D1528] p-3.5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {hi ? meta.labelHi : meta.label}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {meta.description}
                  </p>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0 tabular-nums">
                  #{meta.number}
                </span>
              </div>

              {isVisualAuto && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-[#131C30] border border-[#E4E7F5] dark:border-slate-800 rounded-lg px-2.5 py-2">
                  {hi
                    ? 'पेज संख्या की आवश्यकता नहीं — स्वतः व्यवस्थित, ज़ूम करने योग्य और SVG/PNG डाउनलोड समर्थित।'
                    : 'No page selector needed — automatically structured, zoomable, and downloadable as SVG/PNG.'}
                </p>
              )}

              {/* Common language selector (except transcript which picks variant directly) */}
              {!s.hasTranscriptVariant && (
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {hi ? 'भाषा' : 'Language'}
                    </span>
                    <select
                      value={cfg.language}
                      onChange={(e) => onUpdateConfig(id, { language: e.target.value as OutputConfigState['language'] })}
                      className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                    >
                      {STUDY_LANGUAGES.map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </label>

                  {/* Page selector ONLY for written notes types that specify pageOptions */}
                  {s.pageOptions && s.pageOptions.length > 0 && (
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {hi ? 'पेज संख्या' : 'Pages'}
                      </span>
                      <select
                        value={cfg.pages ?? s.defaultPages ?? s.pageOptions[0]}
                        onChange={(e) => onUpdateConfig(id, { pages: Number(e.target.value) })}
                        aria-label={`${meta.label} pages`}
                        className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-[#004AC6] focus:outline-none"
                      >
                        {s.pageOptions.map((p) => (
                          <option key={p} value={p}>{p} {p === 1 ? 'Page' : 'Pages'}</option>
                        ))}
                      </select>
                    </label>
                  )}

                  {/* Sticky notes count selector (NO page selector!) */}
                  {s.stickyCountOptions && s.stickyCountOptions.length > 0 && (
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {hi ? 'कार्ड की संख्या' : 'Sticky Note Count'}
                      </span>
                      <select
                        value={cfg.stickyCount ?? s.defaultStickyCount ?? 10}
                        onChange={(e) => onUpdateConfig(id, { stickyCount: Number(e.target.value) })}
                        aria-label={`${meta.label} count`}
                        className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-[#004AC6] focus:outline-none"
                      >
                        {s.stickyCountOptions.map((c) => (
                          <option key={c} value={c}>{c} {c === 1 ? 'Card' : 'Cards'}</option>
                        ))}
                      </select>
                    </label>
                  )}

                  {/* Flashcard count */}
                  {s.hasCardCount && s.cardCountOptions && (
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {hi ? 'फ़्लैशकार्ड संख्या' : 'Card Count'}
                      </span>
                      <select
                        value={cfg.cardCount ?? s.defaultCardCount ?? 10}
                        onChange={(e) => onUpdateConfig(id, { cardCount: Number(e.target.value) })}
                        aria-label={`${meta.label} card count`}
                        className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-[#004AC6] focus:outline-none"
                      >
                        {s.cardCountOptions.map((c) => (
                          <option key={c} value={c}>{c} Cards</option>
                        ))}
                      </select>
                    </label>
                  )}

                  {/* Handwritten style */}
                  {s.hasStyle && (
                    <>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          {hi ? 'स्टाइल' : 'Style'}
                        </span>
                        <select
                          value={cfg.style}
                          onChange={(e) => onUpdateConfig(id, { style: e.target.value as OutputConfigState['style'] })}
                          className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                        >
                          {HANDWRITTEN_STYLES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          {hi ? 'कठिनाई स्तर' : 'Difficulty'}
                        </span>
                        <select
                          value={cfg.difficulty}
                          onChange={(e) => onUpdateConfig(id, { difficulty: e.target.value as OutputConfigState['difficulty'] })}
                          className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                        >
                          {NOTES_DIFFICULTIES.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}

                  {/* Short notes format */}
                  {s.hasNotesFormat && (
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {hi ? 'फ़ॉर्मेट' : 'Format'}
                      </span>
                      <select
                        value={cfg.notesFormat}
                        onChange={(e) => onUpdateConfig(id, { notesFormat: e.target.value as OutputConfigState['notesFormat'] })}
                        className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                      >
                        <option value="concise">Concise</option>
                        <option value="exam-focused">Exam-focused</option>
                      </select>
                    </label>
                  )}

                  {/* Question difficulty & count */}
                  {s.hasQuestionConfig && (
                    <>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          {hi ? 'प्रश्न संख्या' : 'Questions'}
                        </span>
                        <select
                          value={cfg.questionCount}
                          onChange={(e) => onUpdateConfig(id, { questionCount: Number(e.target.value) })}
                          aria-label={`${meta.label} question count`}
                          className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-[#004AC6] focus:outline-none"
                        >
                          {QUESTION_COUNT_OPTIONS.map((c) => (
                            <option key={c} value={c}>{c} Questions</option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          {hi ? 'कठिनाई स्तर' : 'Difficulty'}
                        </span>
                        <select
                          value={cfg.questionDifficulty}
                          onChange={(e) => onUpdateConfig(id, { questionDifficulty: e.target.value as OutputConfigState['questionDifficulty'] })}
                          className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                        >
                          {QUESTION_DIFFICULTIES.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </label>

                      {isPaperMode && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                              {hi ? 'कुल अंक' : 'Total Marks'}
                            </span>
                            <select
                              value={cfg.totalMarks}
                              onChange={(e) => onUpdateConfig(id, { totalMarks: Number(e.target.value) })}
                              aria-label={`${meta.label} total marks`}
                              className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-[#004AC6] focus:outline-none"
                            >
                              {QUESTION_MARKS_OPTIONS.map((m) => (
                                <option key={m} value={m}>{m} Marks</option>
                              ))}
                            </select>
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                              {hi ? 'पेपर प्रकार' : 'Question Type'}
                            </span>
                            <select
                              value={cfg.questionType}
                              onChange={(e) => onUpdateConfig(id, { questionType: e.target.value as OutputConfigState['questionType'] })}
                              className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                            >
                              {QUESTION_PAPER_TYPES.map((t) => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                          </label>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Detailed notes include checkboxes */}
              {s.hasDetailIncludes && (
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-700 dark:text-slate-300">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfg.includeDefinitions}
                      onChange={(e) => onUpdateConfig(id, { includeDefinitions: e.target.checked })}
                      className="rounded border-slate-300 text-[#004AC6] focus:ring-[#004AC6]"
                    />
                    <span>{hi ? 'परिभाषाएँ' : 'Definitions'}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfg.includeExamples}
                      onChange={(e) => onUpdateConfig(id, { includeExamples: e.target.checked })}
                      className="rounded border-slate-300 text-[#004AC6] focus:ring-[#004AC6]"
                    />
                    <span>{hi ? 'उदाहरण' : 'Examples'}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfg.includeImportantPoints}
                      onChange={(e) => onUpdateConfig(id, { includeImportantPoints: e.target.checked })}
                      className="rounded border-slate-300 text-[#004AC6] focus:ring-[#004AC6]"
                    />
                    <span>{hi ? 'मुख्य बिंदु' : 'Important points'}</span>
                  </label>
                </div>
              )}

              {/* Question paper checkboxes + live exact marks blueprint preview */}
              {s.hasQuestionConfig && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700 dark:text-slate-300">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.includeAnswers}
                        onChange={(e) => onUpdateConfig(id, { includeAnswers: e.target.checked })}
                        className="rounded border-slate-300 text-[#004AC6] focus:ring-[#004AC6]"
                      />
                      <span>{hi ? 'उत्तर शामिल करें' : 'Include answers'}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.includeExplanations}
                        onChange={(e) => onUpdateConfig(id, { includeExplanations: e.target.checked })}
                        className="rounded border-slate-300 text-[#004AC6] focus:ring-[#004AC6]"
                      />
                      <span>{hi ? 'व्याख्या शामिल करें' : 'Include explanations'}</span>
                    </label>
                    {isPaperMode && (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.includeAnswerKey}
                          onChange={(e) => onUpdateConfig(id, { includeAnswerKey: e.target.checked })}
                          className="rounded border-slate-300 text-[#004AC6] focus:ring-[#004AC6]"
                        />
                        <span>{hi ? 'उत्तर कुंजी' : 'Answer key'}</span>
                      </label>
                    )}
                  </div>

                  {isPaperMode && blueprint && (
                    <div className="rounded-lg bg-white dark:bg-[#131C30] border border-[#E4E7F5] dark:border-slate-800 px-3 py-2 text-[11px] text-slate-700 dark:text-slate-300 tabular-nums space-y-1">
                      <div className="font-semibold text-[#004AC6] dark:text-[#93C5FD]">
                        Exact Distribution: {blueprint.totalMarks} Marks · {blueprint.questionCount} Qs · ~{blueprint.estimatedMinutes} min
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-slate-600 dark:text-slate-400">
                        {blueprint.sections.map((sec) => (
                          <span key={sec.code}>
                            Sec {sec.code}: {sec.count}×{sec.marksEach}m ({sec.totalMarks}m)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Transcript variant selector */}
              {s.hasTranscriptVariant && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {hi ? 'ट्रांसक्रिप्ट प्रारूप' : 'Transcript Format'}
                  </span>
                  <select
                    value={cfg.transcriptVariant}
                    onChange={(e) => onUpdateConfig(id, { transcriptVariant: e.target.value as OutputConfigState['transcriptVariant'] })}
                    className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                  >
                    {TRANSCRIPT_VARIANTS.map((v) => (
                      <option key={v.id} value={v.id}>{v.label}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
