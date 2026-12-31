import React, { useMemo } from 'react';
import { MarkdownRenderer } from '../MarkdownRenderer';
import { isExplicitPageBreakLine, splitIntoDocumentPages } from '../../utils/studyGeneration';

interface PaginatedMarkdownViewProps {
  title: string;
  markdown: string;
  subtitle?: string;
}

export function PaginatedMarkdownView({
  title,
  markdown,
  subtitle,
}: PaginatedMarkdownViewProps) {
  const hasPageBreaks = useMemo(
    () => String(markdown || '').split('\n').some(isExplicitPageBreakLine),
    [markdown]
  );

  const pages = useMemo(
    () => (hasPageBreaks ? splitIntoDocumentPages(markdown) : []),
    [hasPageBreaks, markdown]
  );

  if (!hasPageBreaks || pages.length <= 1) {
    return (
      <div className="prose prose-slate dark:prose-invert max-w-none rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 sm:p-7 shadow-sm">
        <MarkdownRenderer content={markdown || ''} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <span>Paginated document preview with page breaks & print layout</span>
        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
          {pages.length} Pages
        </span>
      </div>

      {pages.map((pageLines, idx) => (
        <article
          key={idx}
          className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0D1528] shadow-sm overflow-hidden print:break-after-page print:shadow-none print:rounded-none"
        >
          <header className="flex items-center justify-between gap-3 border-b border-[#E4E7F5] dark:border-slate-800 bg-[#F8FAFF] dark:bg-[#111A2E] px-5 sm:px-7 py-2.5 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
              {title}
            </span>
            <span className="font-mono text-[#004AC6] dark:text-[#93C5FD] shrink-0 tabular-nums">
              Page {idx + 1} / {pages.length}
            </span>
          </header>

          <div className="prose prose-slate dark:prose-invert max-w-none px-5 sm:px-8 py-6 min-h-[340px]">
            <MarkdownRenderer content={pageLines.join('\n')} />
          </div>

          <footer className="flex items-center justify-between border-t border-[#E4E7F5] dark:border-slate-800 px-5 sm:px-7 py-2 text-[10px] text-slate-400">
            <span className="truncate">{subtitle || 'Your AI Study Material'}</span>
            <span className="tabular-nums shrink-0">
              {idx + 1} of {pages.length}
            </span>
          </footer>
        </article>
      ))}
    </div>
  );
}
