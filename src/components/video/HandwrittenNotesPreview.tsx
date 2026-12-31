import React, { useMemo } from 'react';
import type { HandwrittenStyle } from '../../utils/studyCatalog';
import type { Language } from '../../types';
import { hasDevanagariScript, splitIntoDocumentPages } from '../../utils/studyGeneration';

interface HandwrittenNotesPreviewProps {
  title: string;
  text: string;
  style?: HandwrittenStyle;
  requestedPages?: number;
  language: Language;
  sourceNotice?: string;
}

function renderInlineMarkup(line: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|==[^=]+==)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={keyIdx++} className="font-bold text-[#0D2B6B]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('==') && token.endsWith('==')) {
      parts.push(
        <mark key={keyIdx++} className="rounded px-1 bg-amber-200/80 text-slate-900">
          {token.slice(2, -2)}
        </mark>
      );
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

export function HandwrittenNotesPreview({
  title,
  text,
  style = 'Notebook',
  requestedPages,
  language,
  sourceNotice,
}: HandwrittenNotesPreviewProps) {
  const hi = language === 'hi';
  const useHindiFont = hasDevanagariScript(text) || hasDevanagariScript(title);

  // Split content into balanced notebook pages honoring explicit ---PAGE N--- breaks
  const pages = useMemo(() => splitIntoDocumentPages(text, { linesPerPage: 24 }), [text]);

  const pageTheme =
    style === 'School Notes'
      ? 'bg-[#FFFEF7] border-[#E8DEC0]'
      : style === 'Clean Handwritten'
        ? 'bg-[#FFFFFF] border-[#E2E8F0]'
        : 'bg-[#FFFDF5] border-[#DCE2F3]';

  const ruledBgClass =
    style === 'Clean Handwritten'
      ? ''
      : 'bg-[repeating-linear-gradient(to_bottom,transparent,transparent_31px,rgba(96,142,214,0.22)_32px)]';

  const noticeAlreadyDisclosesFont = Boolean(
    sourceNotice && /handwriting-style font|हैंडराइटिंग-स्टाइल/i.test(sourceNotice)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <span>
          {noticeAlreadyDisclosesFont
            ? sourceNotice
            : hi
              ? 'यह सामग्री हैंडराइटिंग-स्टाइल फ़ॉन्ट में तैयार की गई है (वास्तविक हस्तलेखन नहीं)।'
              : 'Formatted using a handwriting-style font (not physical handwriting).'}
        </span>
        <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
          {pages.length} {pages.length === 1 ? 'page' : 'pages'}
          {requestedPages && requestedPages !== pages.length ? ` (target: ${requestedPages})` : ''}
          {' · '}
          {style}
        </span>
      </div>

      {sourceNotice && !noticeAlreadyDisclosesFont && (
        <p className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          {sourceNotice}
        </p>
      )}

      <div className="space-y-6">
        {pages.map((pageLines, pIdx) => (
          <article
            key={pIdx}
            className={`relative rounded-2xl border shadow-sm overflow-hidden text-[#1C2A5A] ${pageTheme} print:break-after-page print:shadow-none print:rounded-none`}
          >
            {/* Notebook header bar */}
            <div className="flex items-center justify-between border-b border-rose-300/65 px-5 sm:px-8 py-3 bg-[#FFF8EB]/60">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-[11px] font-mono font-semibold text-rose-700/80 uppercase tracking-wider shrink-0">
                  Page {pIdx + 1} / {pages.length}
                </span>
                <span className="text-xs font-medium text-slate-600 truncate">
                  {title}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-500 shrink-0">
                {style}
              </span>
            </div>

            {/* Margin line + ruled lines */}
            <div className={`relative px-5 sm:px-14 py-6 min-h-[420px] ${ruledBgClass}`}>
              {style !== 'Clean Handwritten' && (
                <div
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute top-0 bottom-0 left-10 w-[1.5px] bg-rose-400/55"
                />
              )}

              <div
                className={`${useHindiFont ? 'font-handwriting-hi' : 'font-handwriting'} text-[18px] sm:text-[20px] leading-[32px] space-y-1`}
              >
                {pageLines.map((rawLine, lIdx) => {
                  const trimmed = rawLine.trim();
                  if (!trimmed) {
                    return <div key={lIdx} className="h-4" aria-hidden="true" />;
                  }
                  if (trimmed.startsWith('### ')) {
                    return (
                      <h4 key={lIdx} className="text-[21px] font-bold text-[#0E3F8A] underline decoration-[#0E3F8A]/30 underline-offset-4 pt-2">
                        {renderInlineMarkup(trimmed.slice(4))}
                      </h4>
                    );
                  }
                  if (trimmed.startsWith('## ')) {
                    return (
                      <h3 key={lIdx} className="text-[23px] font-bold text-[#003C9E] underline decoration-rose-400/60 underline-offset-4 pt-2.5">
                        {renderInlineMarkup(trimmed.slice(3))}
                      </h3>
                    );
                  }
                  if (trimmed.startsWith('# ')) {
                    return (
                      <h2 key={lIdx} className="text-[26px] font-bold text-[#8A1C32] pt-1 pb-1">
                        {renderInlineMarkup(trimmed.slice(2))}
                      </h2>
                    );
                  }
                  if (/^(Definition|Formula|Example|Note|Key Point|Important|Ans|Answer|Q\d+):/i.test(trimmed)) {
                    const colonIdx = trimmed.indexOf(':');
                    const head = trimmed.slice(0, colonIdx + 1);
                    const rest = trimmed.slice(colonIdx + 1).trim();
                    const headColor = /^Formula:/i.test(head)
                      ? 'text-[#6D28D9]'
                      : /^(Note|Important):/i.test(head)
                        ? 'text-[#B45309]'
                        : /^(Definition|Example):/i.test(head)
                          ? 'text-[#047857]'
                          : 'text-[#004AC6]';
                    return (
                      <p key={lIdx} className="rounded-lg bg-white/60 px-2.5 -mx-2.5">
                        <span className={`font-bold ${headColor}`}>{head}</span>{' '}
                        <span>{renderInlineMarkup(rest)}</span>
                      </p>
                    );
                  }
                  if (/^[-*•]\s+/.test(trimmed)) {
                    return (
                      <p key={lIdx} className="pl-5 relative">
                        <span aria-hidden="true" className="absolute left-1 text-[#004AC6] font-bold">
                          •
                        </span>
                        {renderInlineMarkup(trimmed.replace(/^[-*•]\s+/, ''))}
                      </p>
                    );
                  }
                  return <p key={lIdx}>{renderInlineMarkup(trimmed)}</p>;
                })}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
