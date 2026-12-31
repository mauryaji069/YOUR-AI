import React, { useEffect } from 'react';
import { GraduationCap, Loader2, Lock, Sparkles, X } from 'lucide-react';
import type { Language } from '../types';
import { BrandLogo } from './BrandLogo';

interface LoginPromptModalProps {
  open: boolean;
  onClose: () => void;
  onSignIn: () => void;
  isSigningIn: boolean;
  language: Language;
  featureLabel?: string;
  errorMessage?: string | null;
}

export function LoginPromptModal({
  open,
  onClose,
  onSignIn,
  isSigningIn,
  language,
  featureLabel,
  errorMessage,
}: LoginPromptModalProps) {
  const hi = language === 'hi';

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-prompt-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-3xl border border-[#DCE2F3] dark:border-slate-700/80 bg-white dark:bg-[#0E1628] shadow-2xl overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#004AC6] via-[#2563EB] to-[#6366F1]" />

        <button
          type="button"
          onClick={onClose}
          aria-label={hi ? 'बंद करें' : 'Close dialog'}
          className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#F1F5FF] dark:hover:bg-slate-800 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3">
            <BrandLogo size={42} />
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#004AC6] dark:text-[#60A5FA]">
                <Lock className="h-3 w-3" />
                {hi ? 'साइन-इन आवश्यक' : 'Sign in required'}
              </span>
              <h2
                id="login-prompt-title"
                className="font-display text-xl text-slate-900 dark:text-white leading-tight"
              >
                {hi ? 'Student Tools का उपयोग करें' : 'Unlock Student Tools'}
              </h2>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {hi
              ? `${featureLabel ? `${featureLabel} सहित ` : ''}Student Tools केवल लॉग-इन उपयोगकर्ताओं के लिए उपलब्ध हैं ताकि आपके फ़्लैशकार्ड, नोट्स और स्टडी प्लान सुरक्षित रूप से सहेजे जा सकें।`
              : `${featureLabel ? `${featureLabel} and all other ` : 'All '}Student Tools are available only to logged-in users so your flashcards, notes, and study plans stay securely saved to your account.`}
          </p>

          <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-700/70 bg-[#F4F8FF] dark:bg-[#131E36] p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-100">
              <GraduationCap className="h-4 w-4 text-[#004AC6] dark:text-[#60A5FA] shrink-0" />
              <span>
                {hi
                  ? 'प्रश्न पत्र, फ़्लैशकार्ड, माइंड मैप, क्विज़, स्टडी प्लान और अन्य टूल्स'
                  : 'Question papers, flashcards, mind maps, quizzes, study planner & more'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {hi
                  ? 'चैट और अन्य सभी सामान्य फ़ीचर्स बिना लॉग-इन के बिल्कुल मुफ़्त हैं।'
                  : 'Regular AI Chat and all other features remain completely free without signing in.'}
              </span>
            </div>
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-300"
            >
              {errorMessage}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-3 text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span className="h-4 w-4 rounded-full bg-white text-[#004AC6] font-bold text-[11px] flex items-center justify-center">
                  G
                </span>
              )}
              <span>
                {isSigningIn
                  ? hi
                    ? 'साइन-इन हो रहा है…'
                    : 'Signing in…'
                  : hi
                    ? 'Google के साथ जारी रखें'
                    : 'Continue with Google'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-[#F4F8FF] dark:hover:bg-slate-800 transition-colors"
            >
              {hi ? 'अभी नहीं' : 'Not now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
