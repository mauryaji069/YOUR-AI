import React from 'react';
import {
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  FileText,
  GraduationCap,
  Layers,
  Network,
  PenTool,
  ShieldCheck,
  Sparkles,
  StickyNote,
  ArrowRight,
} from 'lucide-react';
import type { StudentToolId } from '../../types';
import { STUDENT_LEVELS, type StudyMedium } from '../../utils/studyScope';
import { getStudyAidDisclaimer } from '../../utils/i18n';

interface ProjectIntroToolProps {
  medium: StudyMedium;
  onLaunchTool: (tool: StudentToolId) => void;
  onOpenAssignmentBuilder: () => void;
}

export function ProjectIntroTool({
  medium,
  onLaunchTool,
  onOpenAssignmentBuilder,
}: ProjectIntroToolProps) {
  const hi = medium === 'hi';
  const hg = medium === 'hinglish';

  const featuredCoreTools = [
    {
      id: 'assignment-builder' as const,
      icon: PenTool,
      accentBg: 'bg-[#EBF2FF] dark:bg-blue-500/20 text-[#004AC6] dark:text-[#60A5FA]',
      borderHover: 'hover:border-[#004AC6]/60 dark:hover:border-blue-400/60',
      title: 'Assignment Notes Builder',
      desc: hi
        ? 'प्रश्न या सामग्री अपलोड करके शीर्षक, बिंदु, डायग्राम व पेपर स्टाइल सहित हस्तलिखित असाइनमेंट ड्राफ्ट बनाएँ।'
        : hg
          ? 'Questions ya study material se headings, numbered points aur diagrams ke saath handwritten assignment draft banayein.'
          : 'Turn assignment questions or uploaded material into structured handwritten-style assignments with live preview, print, and PDF export.',
      action: onOpenAssignmentBuilder,
    },
    {
      id: 'handwritten' as const,
      icon: FileText,
      accentBg: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
      borderHover: 'hover:border-emerald-300 dark:hover:border-emerald-500/50',
      title: hi ? 'हस्तलिखित नोट्स (1–20 पेज)' : 'Handwritten Notes',
      desc: hi
        ? 'आउटलाइन-फर्स्ट बिना दोहराव 1, 2, 5, 10, 15 या 20 पेज, कस्टम फ़ॉन्ट, PNG/ZIP और PDF डाउनलोड।'
        : 'Generate 1, 2, 5, 10, 15, or 20 unique handwritten pages with custom fonts, preview, PNG/ZIP, and PDF download.',
      action: () => onLaunchTool('handwritten'),
    },
  ];

  const quickTools = [
    {
      id: 'short-notes' as const,
      icon: BookOpen,
      title: hi ? 'शॉर्ट नोट्स / चीट शीट' : 'Short Notes / Cheat Sheets',
      desc: hi
        ? 'संक्षिप्त परिभाषाएँ, मुख्य सूत्र और परीक्षा-उपयोगी पुनरावृत्ति बिंदु।'
        : 'Concise definitions, key formulas, and exam-ready revision bullets.',
      action: () => onLaunchTool('short-notes'),
    },
    {
      id: 'sticky-notes' as const,
      icon: StickyNote,
      title: hi ? 'स्टिकी नोट बोर्ड' : 'Sticky Note Board',
      desc: hi
        ? 'रंगीन कार्ड, तुरंत जोड़ें/संपादित करें, पिन व फ़िल्टर करें।'
        : 'Color-coded cards with instant add, edit modal, pin & filter controls.',
      action: () => onLaunchTool('sticky-notes'),
    },
    {
      id: 'mindmap' as const,
      icon: Network,
      title: hi ? 'माइंड मैप' : 'Mind Map',
      desc: hi
        ? 'संरचित शाखाएँ व उप-विषय, SVG/PNG के रूप में डाउनलोड करें।'
        : 'Hierarchical topic branches exportable directly as PNG or SVG.',
      action: () => onLaunchTool('mindmap'),
    },
    {
      id: 'flashcards' as const,
      icon: Layers,
      title: hi ? 'स्मार्ट फ़्लैशकार्ड' : 'Smart Flashcards',
      desc: hi
        ? 'सटीक कार्ड संख्या, आगे/पीछे फ़्लिप और Hard / Good / Easy रेटिंग।'
        : 'Exact card count matching your selector, flip animation & Hard/Good/Easy rating.',
      action: () => onLaunchTool('flashcards'),
    },
    {
      id: 'study-planner' as const,
      icon: CalendarCheck2,
      title: hi ? 'स्टडी प्लानर व टाइमटेबल' : 'Study Planner & Timetable',
      desc: hi
        ? 'टकराव-रहित दैनिक टाइमटेबल, साप्ताहिक चेकलिस्ट और बफ़र स्लॉट।'
        : 'Conflict-free daily routine, weekly checklist & buffer revision slots.',
      action: () => onLaunchTool('study-planner'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero overview */}
      <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-gradient-to-br from-[#EFF5FF] via-white to-[#FAF8FF] dark:from-[#101C36] dark:via-[#0E1629] dark:to-[#0B1221] p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-[#004AC6] text-white flex items-center justify-center shrink-0 shadow-sm">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div className="space-y-2 min-w-0">
            <h3 className="font-display text-xl text-slate-900 dark:text-white">
              {hi
                ? 'Your AI — सभी स्तरों के विद्यार्थियों के लिए अध्ययन कार्यक्षेत्र'
                : hg
                  ? 'Your AI — Har Student Level ka Smart Study Workspace'
                  : 'Introduction to Project — Your AI for Every Student'}
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {hi
                ? 'Your AI कक्षा 1 से कक्षा 12, कॉलेज और ग्रेजुएशन के सभी विद्यार्थियों के लिए बोर्ड-निरपेक्ष अध्ययन सहायक है। अपना माध्यम (English / हिंदी) चुनें ताकि पूरा इंटरफ़ेस और हर उत्तर उसी भाषा में रहे।'
                : 'Your AI is a board-neutral study workspace built for learners from Class 1 through Class 12, College, and Graduation. Select English or हिंदी so every screen and generated study material stays aligned.'}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {STUDENT_LEVELS.map((lvl) => (
                <span
                  key={lvl}
                  className="inline-flex items-center rounded-lg border border-[#C7D7FE] dark:border-blue-500/30 bg-white/80 dark:bg-blue-500/10 px-2.5 py-1 text-[11px] font-medium text-[#004AC6] dark:text-[#93C5FD]"
                >
                  {lvl}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Start Steps */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            step: '1',
            title: hi ? 'भाषा चुनें' : 'Pick Language',
            body: hi
              ? 'शीर्ष बार में English या हिंदी चुनें।'
              : 'Select English or हिंदी from the top bar.',
          },
          {
            step: '2',
            title: hi ? 'टूल चुनें या सामग्री पेस्ट करें' : 'Choose Tool or Paste Material',
            body: hi
              ? 'कोई भी टूल खोलें और अपना विषय, प्रश्न या नोट्स सीधे पेस्ट करें।'
              : 'Open any tool and paste your topic, question, or study material directly.',
          },
          {
            step: '3',
            title: hi ? 'टूल चुनें व डाउनलोड करें' : 'Generate & Export',
            body: hi
              ? 'नोट्स, माइंड मैप, फ़्लैशकार्ड या टाइमटेबल बनाएँ और PDF/PNG/SVG में सहेजें।'
              : 'Build notes, mind maps, flashcards, or timetables and export cleanly.',
          },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 space-y-1.5"
          >
            <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF2FF] dark:bg-blue-500/20 text-xs font-bold text-[#004AC6] dark:text-[#93C5FD]">
              {item.step}
            </div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h4>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{item.body}</p>
          </div>
        ))}
      </div>

      {/* Featured Core Studio Tools (3 separate premium cards with Open Tool button) */}
      <div className="space-y-3" data-testid="toolkit-featured-studios">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#004AC6] dark:text-[#60A5FA]" />
          <span>{hi ? 'मुख्य स्टडी टूल्स' : 'Featured Study Tools'}</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {featuredCoreTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.id}
                data-testid={`toolkit-card-${tool.id}`}
                className={`flex flex-col rounded-2xl border border-[#DCE2F3] dark:border-slate-700/90 bg-white dark:bg-[#0F172A] p-5 cloud-card transition-all ${tool.borderHover}`}
              >
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${tool.accentBg}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h5 className="mt-3.5 font-display text-[16px] text-slate-900 dark:text-white leading-snug">
                  {tool.title}
                </h5>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 flex-1">
                  {tool.desc}
                </p>
                <button
                  type="button"
                  data-testid={`toolkit-open-${tool.id}`}
                  onClick={tool.action}
                  className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-xs font-semibold shadow-sm shadow-[#004AC6]/20 transition-colors"
                >
                  <span>{hi ? 'टूल खोलें' : 'Open Tool'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Phase-1 Tool Directory */}
      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-[#004AC6] dark:text-[#60A5FA]" />
          <span>{hi ? 'अन्य अध्ययन टूल्स' : 'More Study Tools'}</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={tool.action}
                className="text-left rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 hover:border-[#004AC6]/60 hover:shadow-sm transition-all space-y-2"
              >
                <div className="h-8 w-8 rounded-xl bg-[#EBF2FF] dark:bg-blue-500/20 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{tool.title}</div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{tool.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Privacy & Accuracy Note */}
      <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/20 p-4 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs leading-relaxed text-emerald-900 dark:text-emerald-200">
          <div className="font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{hi ? 'गोपनीयता व सटीकता सूचना' : 'Privacy & Academic Accuracy Note'}</span>
          </div>
          <p>
            {hi
              ? 'आपके सहेजे गए नोट्स, स्टिकी कार्ड, फ़्लैशकार्ड और अध्ययन योजनाएँ आपके ब्राउज़र में स्थानीय रूप से सुरक्षित रहती हैं। कोई कॉपीराइट पाठ्यपुस्तक PDF होस्ट नहीं किया जाता। '
              : 'Your saved sticky notes, flashcard decks, and study plans stay saved in your browser. No copyrighted textbook PDFs are hosted here. '}
            {getStudyAidDisclaimer(medium)}
          </p>
        </div>
      </div>
    </div>
  );
}
