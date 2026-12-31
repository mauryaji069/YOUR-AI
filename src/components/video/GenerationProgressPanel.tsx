import React from 'react';
import { AlertCircle, CheckCircle2, Clock, Loader2, RotateCcw } from 'lucide-react';
import { STUDY_MATERIAL_MAP, type StudyMaterialId } from '../../utils/studyCatalog';

export type GenerationItemStatus = 'idle' | 'pending' | 'generating' | 'done' | 'error';

interface GenerationProgressPanelProps {
  sourceMode: 'lecture' | 'topic';
  hasAnalysis: boolean;
  isAnalyzing: boolean;
  itemIds: StudyMaterialId[];
  statuses: Partial<Record<StudyMaterialId, GenerationItemStatus>>;
  errors: Partial<Record<StudyMaterialId, string>>;
  isRunning: boolean;
  onRetryItem: (id: StudyMaterialId) => void;
  onRetryAllFailed: () => void;
  onSelectTab: (id: StudyMaterialId) => void;
}

export function GenerationProgressPanel({
  sourceMode,
  hasAnalysis,
  isAnalyzing,
  itemIds,
  statuses,
  errors,
  isRunning,
  onRetryItem,
  onRetryAllFailed,
  onSelectTab,
}: GenerationProgressPanelProps) {
  const total = itemIds.length;
  const completedCount = itemIds.filter((id) => statuses[id] === 'done').length;
  const failedIds = itemIds.filter((id) => statuses[id] === 'error');
  const generatingCount = itemIds.filter((id) => statuses[id] === 'generating').length;
  const pendingCount = itemIds.filter((id) => statuses[id] === 'pending').length;

  const doneOrFailed = completedCount + failedIds.length;
  const realPct = total > 0 ? Math.round((doneOrFailed / total) * 100) : 0;
  const allDone = !isRunning && !isAnalyzing && total > 0 && doneOrFailed === total;
  const anySucceeded = completedCount > 0;

  // Stage states strictly derived from REAL progress flags — never fake timers!
  const stages: Array<{ label: string; state: 'done' | 'active' | 'pending' }> = [
    {
      label: sourceMode === 'lecture' ? 'Analyzing lecture...' : 'Preparing topic context...',
      state: isAnalyzing ? 'active' : hasAnalysis || sourceMode === 'topic' || doneOrFailed > 0 ? 'done' : 'pending',
    },
    {
      label: 'Extracting important concepts...',
      state: isAnalyzing ? 'active' : hasAnalysis || sourceMode === 'topic' ? 'done' : 'pending',
    },
    {
      label: 'Organizing topics...',
      state: isRunning && generatingCount === 0 && pendingCount > 0 ? 'active' : doneOrFailed > 0 || generatingCount > 0 ? 'done' : 'pending',
    },
    {
      label: `Generating selected material... (${completedCount}/${total})`,
      state: generatingCount > 0 ? 'active' : allDone ? 'done' : 'pending',
    },
    {
      label: 'Formatting document...',
      state: allDone ? 'done' : completedCount > 0 && generatingCount > 0 ? 'active' : 'pending',
    },
    {
      label: 'Preparing download...',
      state: allDone && anySucceeded ? 'done' : 'pending',
    },
  ];

  return (
    <section
      aria-label="Generation progress"
      data-testid="generation-progress-panel"
      className="no-print rounded-2xl border border-[#BFD8FF] dark:border-[#2C4E80] bg-[#F5F9FF] dark:bg-[#0F1E3A] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
            {isRunning || isAnalyzing ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#004AC6] dark:text-[#93C5FD]" />
            ) : failedIds.length > 0 ? (
              <AlertCircle className="h-4 w-4 text-rose-500" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>
              {isAnalyzing
                ? 'Analyzing Source Lecture…'
                : isRunning
                  ? `Generating Study Materials (${doneOrFailed} of ${total} finished)`
                  : failedIds.length === total
                    ? 'Generation failed — please retry'
                    : failedIds.length > 0
                      ? `Completed ${completedCount} of ${total} (${failedIds.length} failed)`
                      : `Generated ${completedCount} of ${total} study ${total === 1 ? 'material' : 'materials'}`}
            </span>
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            Actual completed tasks: {completedCount} succeeded · {failedIds.length} failed · {generatingCount} generating · {pendingCount} queued
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-bold tabular-nums text-[#004AC6] dark:text-[#93C5FD]">
            {realPct}%
          </span>
          {failedIds.length > 0 && !isRunning && (
            <button
              type="button"
              onClick={onRetryAllFailed}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry Failed ({failedIds.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Real completion bar */}
      <div className="h-2 w-full rounded-full bg-[#DCEBFF] dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            failedIds.length > 0 && completedCount === 0 ? 'bg-rose-500' : 'bg-[#004AC6]'
          }`}
          style={{ width: `${realPct}%` }}
        />
      </div>

      {/* Pipeline stages */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px]">
        {stages.map((st, idx) => (
          <div
            key={idx}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 ${
              st.state === 'done'
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                : st.state === 'active'
                  ? 'border-[#004AC6]/50 bg-white dark:bg-[#132648] text-[#004AC6] dark:text-[#93C5FD] font-semibold'
                  : 'border-[#E4E7F5] dark:border-slate-800 bg-white/60 dark:bg-[#0D1528] text-slate-500 dark:text-slate-400'
            }`}
          >
            {st.state === 'done' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : st.state === 'active' ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0 opacity-60" />
            )}
            <span className="leading-snug">{st.label}</span>
          </div>
        ))}
      </div>

      {/* Per-output real status list */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {itemIds.map((id) => {
          const meta = STUDY_MATERIAL_MAP.get(id);
          const st = statuses[id] ?? 'idle';
          const err = errors[id];
          return (
            <div
              key={id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] px-3 py-2 text-xs"
            >
              <button
                type="button"
                onClick={() => onSelectTab(id)}
                className="flex items-center gap-2 min-w-0 text-left hover:text-[#004AC6] dark:hover:text-[#93C5FD]"
              >
                {st === 'generating' && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#004AC6] shrink-0" />}
                {st === 'done' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                {st === 'error' && <AlertCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />}
                {(st === 'pending' || st === 'idle') && <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
                <span className="font-medium truncate text-slate-800 dark:text-slate-100">
                  {meta?.label ?? id}
                </span>
              </button>

              {st === 'error' ? (
                <button
                  type="button"
                  title={err || 'Retry this output'}
                  onClick={() => onRetryItem(id)}
                  className="inline-flex items-center gap-1 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-200 shrink-0 hover:bg-rose-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Retry</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 capitalize shrink-0">
                  {st === 'pending' ? 'Queued' : st}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
