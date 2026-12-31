import React from 'react';
import {
  ArrowRight,
  Atom,
  BookOpen,
  Calculator,
  Code2,
  Globe,
  Menu,
  PenTool,
} from 'lucide-react';
import { Language, SolverMode } from '../types';
import { SOLVER_MODES } from '../utils/chatHelpers';
import { getUiStrings } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';

const MODE_ICONS: Record<SolverMode, typeof Globe> = {
  general: Globe,
  math: Calculator,
  science: Atom,
  coding: Code2,
  education: BookOpen,
  writing: PenTool,
};

interface ExploreViewProps {
  language: Language;
  onStartMode: (mode: SolverMode, prefillPrompt?: string) => void;
  onOpenHandwrittenStudio?: () => void;
  onOpenMobileSidebar: () => void;
}

export function ExploreView({
  language,
  onStartMode,
  onOpenHandwrittenStudio,
  onOpenMobileSidebar,
}: ExploreViewProps) {
  const t = getUiStrings(language);
  const hi = language === 'hi';

  return (
    <div className="flex flex-col h-screen min-w-0 flex-1 cloud-canvas-bg">
      <header className="flex items-center gap-3 h-16 px-4 sm:px-6 border-b border-[#E4E7F5] dark:border-slate-800/70 bg-white/80 dark:bg-[#080D1A]/85 backdrop-blur-md shrink-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80"
        >
          <Menu className="h-5 w-5" />
        </button>
        <BrandLogo size={28} className="lg:hidden" />
        <h1 className="font-display text-base sm:text-[17px] text-slate-900 dark:text-slate-100">
          {t.exploreAi}
        </h1>
      </header>

      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-8 sm:py-10">
        <div className="mx-auto max-w-5xl">
          <div className="mb-8 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              {t.exploreTitle}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              {t.exploreSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {onOpenHandwrittenStudio && (
              <div
                data-testid="explore-handwritten-card"
                className="flex flex-col rounded-2xl border border-[#004AC6]/35 dark:border-[#60A5FA]/35 bg-gradient-to-br from-[#F4F8FF] to-white dark:from-[#122140] dark:to-[#10182B] cloud-card p-5 transition-all hover:border-[#004AC6]"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#004AC6] text-white">
                  <PenTool className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base text-slate-900 dark:text-white">
                  {hi ? 'असाइनमेंट नोट्स बिल्डर' : 'Assignment Notes Builder'}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {hi
                    ? 'AI से हस्तलिखित असाइनमेंट, प्रश्न-उत्तर व प्रोजेक्ट ड्राफ्ट बनाएँ और PDF डाउनलोड करें।'
                    : 'Build structured handwritten assignments, Q&A sheets, and project drafts with custom fonts, live preview, print, and PDF export.'}
                </p>

                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {hi
                    ? '50 नोटबुक पेज · 157 फ़ॉन्ट · Hindi व English · PDF एक्सपोर्ट'
                    : '50 Page Templates · 157 Fonts · 22 Inks · DOCX/TXT/PDF'}
                </p>

                <div className="mt-auto pt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={onOpenHandwrittenStudio}
                    className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shadow-sm"
                  >
                    <span>{hi ? 'असाइनमेंट बिल्डर खोलें' : 'Open Assignment Builder'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {SOLVER_MODES.map((m) => {
              const Icon = MODE_ICONS[m.id];
              const title = language === 'hi' ? m.titleHi : m.titleEn;
              const desc = language === 'hi' ? m.descriptionHi : m.descriptionEn;
              const caps = language === 'hi' ? m.capabilitiesHi : m.capabilitiesEn;
              const example = language === 'hi' ? m.examplePromptHi : m.examplePromptEn;

              return (
                <div
                  key={m.id}
                  className="flex flex-col rounded-2xl border border-[#E4E7F5] dark:border-slate-800/90 bg-white dark:bg-[#10182B] cloud-card p-5 transition-all hover:border-[#004AC6]/45"
                >
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF2FF] text-[#004AC6] dark:bg-[#1D4ED8]/20 dark:text-[#93C5FD]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-base text-slate-900 dark:text-white">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {desc}
                  </p>

                  <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {caps.join(' · ')}
                  </p>

                  <div className="mt-auto pt-5 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onStartMode(m.id, example)}
                      className="text-left text-xs text-slate-600 dark:text-slate-300 hover:text-[#004AC6] dark:hover:text-[#93C5FD] transition-colors line-clamp-2"
                    >
                      “{example}”
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartMode(m.id)}
                      className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F0F4FF] dark:bg-[#162138] hover:bg-[#004AC6] hover:text-white dark:hover:bg-[#004AC6] text-[#004AC6] dark:text-[#93C5FD] px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>{t.startMode}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
