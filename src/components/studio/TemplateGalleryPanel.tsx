import React, { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import {
  NOTEBOOK_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type TemplateCategory,
} from '../../utils/notebookTemplates';
import { renderTemplateThumbnail } from '../../utils/handwrittenEngine';

interface TemplateGalleryPanelProps {
  selectedTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  language: 'en' | 'hi';
}

export function TemplateGalleryPanel({
  selectedTemplateId,
  onSelectTemplate,
  language,
}: TemplateGalleryPanelProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('All');
  const hi = language === 'hi';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NOTEBOOK_TEMPLATES.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        String(t.number) === q
      );
    });
  }, [query, category]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {hi
            ? `${NOTEBOOK_TEMPLATES.length} नोटबुक पेज डिज़ाइन`
            : `${NOTEBOOK_TEMPLATES.length} Notebook Page Designs`}
        </p>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {filtered.length} {hi ? 'दिख रहे हैं' : 'shown'}
        </span>
      </div>

      {/* Search */}
      <label className="relative block">
        <span className="sr-only">Search notebook templates</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={hi ? 'टेम्पलेट खोजें (जैसे Cornell, Spiral, Hindi)...' : 'Search templates (e.g. Cornell, Spiral, Grid)...'}
          aria-label="Search notebook templates"
          className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#004AC6]/35"
        />
      </label>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Template categories">
        {TEMPLATE_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#004AC6] text-white'
                  : 'bg-[#F0F4FF] dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-[#E1EBFF] dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Visual mini-preview grid */}
      <div
        data-testid="template-gallery-grid"
        className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pr-0.5"
      >
        {filtered.map((tpl) => {
          const active = tpl.id === selectedTemplateId;
          const thumbUrl = renderTemplateThumbnail(tpl.id, 128, 162);
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onSelectTemplate(tpl.id)}
              aria-pressed={active}
              aria-label={`Select template ${tpl.number}: ${tpl.name}`}
              className={`group relative flex flex-col items-stretch rounded-xl border p-1.5 text-left transition-all ${
                active
                  ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#172546] ring-2 ring-[#004AC6]/25'
                  : 'border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-[#004AC6]/50'
              }`}
            >
              <div className="relative overflow-hidden rounded-lg border border-black/5 dark:border-white/10 aspect-[4/5] bg-slate-100 dark:bg-slate-900">
                {thumbUrl && (
                  <img
                    src={thumbUrl}
                    alt={`${tpl.name} preview`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}
                {active && (
                  <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#004AC6] text-white shadow">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </div>
              <div className="mt-1.5 px-0.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold leading-tight text-slate-800 dark:text-slate-100 line-clamp-1">
                    {tpl.name}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  #{tpl.number} · {tpl.category}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          {hi ? 'कोई टेम्पलेट नहीं मिला।' : 'No templates match your search.'}
        </p>
      )}
    </div>
  );
}
