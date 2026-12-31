import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  Layers,
  Loader2,
  PenTool,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { getAuthHeaders } from '../../utils/apiAuth';
import { getStudyAidDisclaimer } from '../../utils/i18n';
import {
  STUDY_MEDIUMS,
  type StudentLevel,
  type StudyMedium,
} from '../../utils/studyScope';
import {
  formatTimestamp,
  parseTranscriptText,
  type VideoAnalysisResult,
} from '../../utils/videoParser';
import type { DocModeType } from '../../utils/documentBlocks';

type ConverterFormatId = 'short-notes' | 'handwritten-notes' | 'formula-sheet' | 'flashcards';

interface ConverterFormatOption {
  id: ConverterFormatId;
  label: string;
  labelHi: string;
  desc: string;
  icon: typeof FileText;
}

const FORMAT_OPTIONS: ConverterFormatOption[] = [
  {
    id: 'short-notes',
    label: 'Short Notes',
    labelHi: 'शॉर्ट नोट्स',
    desc: 'TL;DR, headings, timestamps & exam-ready bullets',
    icon: FileText,
  },
  {
    id: 'handwritten-notes',
    label: 'Handwritten Notes Draft',
    labelHi: 'हस्तलिखित नोट्स ड्राफ्ट',
    desc: 'Structured draft ready for Assignment Notes Builder',
    icon: PenTool,
  },
  {
    id: 'formula-sheet',
    label: 'Key Formulas / Terms',
    labelHi: 'मुख्य सूत्र व परिभाषाएँ',
    desc: 'Compact definitions, laws, equations & symbols',
    icon: BookOpen,
  },
  {
    id: 'flashcards',
    label: 'Flashcards',
    labelHi: 'फ्लैशकार्ड्स',
    desc: 'Active-recall Q&A cards with flip interaction',
    icon: Layers,
  },
];

interface GeneratedOutputResult {
  id: ConverterFormatId;
  title: string;
  markdown?: string;
  flashcards?: Array<{ front: string; back: string; category?: string }>;
  error?: string;
}

interface YouTubeLectureConverterProps {
  medium: StudyMedium;
  studentLevel: StudentLevel;
  onOpenInHandwrittenStudio: (payload: {
    mode: DocModeType;
    text: string;
    title: string;
    subject: string;
  }) => void;
  onSwitchToFullStudio: () => void;
}

function mediumToApiLanguage(m: StudyMedium): string {
  if (m === 'hi') return 'Hindi';
  if (m === 'hinglish') return 'Hinglish';
  return 'English';
}

export function YouTubeLectureConverter({
  medium,
  studentLevel,
  onOpenInHandwrittenStudio,
  onSwitchToFullStudio,
}: YouTubeLectureConverterProps) {
  const [converterMedium, setConverterMedium] = useState<StudyMedium>(medium);
  const [selectedFormats, setSelectedFormats] = useState<ConverterFormatId[]>([
    'short-notes',
    'formula-sheet',
  ]);

  // Lecture transcript metadata
  const [lectureTitle, setLectureTitle] = useState('');
  const [manualText, setManualText] = useState('');
  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<Partial<Record<ConverterFormatId, GeneratedOutputResult>>>({});
  const [activeOutputTab, setActiveOutputTab] = useState<ConverterFormatId>('short-notes');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [flippedCardIdx, setFlippedCardIdx] = useState<Set<number>>(new Set());

  const hi = converterMedium === 'hi';

  useEffect(() => {
    setConverterMedium(medium);
  }, [medium]);

  const toggleFormat = (id: ConverterFormatId) => {
    setSelectedFormats((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleClear = () => {
    setLectureTitle('');
    setManualText('');
    setAnalysis(null);
    setOutputs({});
    setErrorMsg(null);
    setStatusMsg('');
  };

  const handleUploadTranscriptFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setManualText(text.slice(0, 60_000));
      if (!lectureTitle.trim()) setLectureTitle(file.name.replace(/\.[^.]+$/, ''));
      setErrorMsg(null);
    } catch {
      setErrorMsg('Could not read the uploaded transcript file.');
    }
  };

  const handleConvert = async () => {
    if (selectedFormats.length === 0) {
      setErrorMsg(
        hi
          ? 'कृपया कम से कम एक आउटपुट फ़ॉर्मेट चुनें।'
          : 'Please select at least one output format (e.g., Short Notes).'
      );
      return;
    }

    const effectiveSegments = manualText.trim().length > 0 ? parseTranscriptText(manualText.trim()) : [];

    if (effectiveSegments.length === 0) {
      setErrorMsg(
        hi
          ? 'कृपया नोट्स बनाने के लिए लेक्चर ट्रांसक्रिप्ट या मुख्य बिंदु पेस्ट करें या फ़ाइल अपलोड करें।'
          : 'Please paste a lecture transcript or key points (or upload a .TXT / .SRT / .VTT file) to generate notes.'
      );
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);
    setFlippedCardIdx(new Set());
    const apiLang = mediumToApiLanguage(converterMedium);
    const titleToUse = lectureTitle.trim() || 'Lecture Notes';

    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });

      // Step 1: Analyze lecture structure (overview, timestamps, TL;DR, key concepts)
      setStatusMsg(
        hi ? 'लेक्चर का विश्लेषण और टाइमस्टैम्प बनाए जा रहे हैं…' : 'Analyzing transcript & extracting timestamped structure…'
      );
      const analyzeRes = await fetch('/api/video/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: titleToUse,
          channelName: 'Uploaded Transcript',
          sourceUrl: '',
          platform: 'uploaded-file',
          videoId: null,
          durationSec: null,
          transcriptStatus: 'manual',
          segments: effectiveSegments,
          settings: {
            level: studentLevel,
            subject: 'General',
            language: apiLang,
            difficulty: 'Intermediate',
          },
        }),
      });
      const analyzeJson = (await analyzeRes.json().catch(() => ({}))) as {
        analysis?: VideoAnalysisResult;
        error?: string;
      };
      if (!analyzeRes.ok || !analyzeJson.analysis) {
        throw new Error(analyzeJson.error || 'Could not analyze the lecture transcript.');
      }

      const activeAnalysis = analyzeJson.analysis;
      setAnalysis(activeAnalysis);

      // Step 2: Generate each selected output format sequentially so partial progress is shown immediately
      const resultsMap: Partial<Record<ConverterFormatId, GeneratedOutputResult>> = {};
      for (let i = 0; i < selectedFormats.length; i++) {
        const fmt = selectedFormats[i];
        const meta = FORMAT_OPTIONS.find((f) => f.id === fmt);
        setStatusMsg(
          `Generating ${meta?.label || fmt} (${i + 1}/${selectedFormats.length}) in ${apiLang}…`
        );
        try {
          const outRes = await fetch('/api/video/generate-output', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              analysis: activeAnalysis,
              segments: effectiveSegments,
              outputId: fmt,
              settings: {
                level: studentLevel,
                subject: 'General',
                language: apiLang,
                difficulty: 'Intermediate',
              },
            }),
          });
          const outJson = (await outRes.json().catch(() => ({}))) as {
            output?: {
              title?: string;
              content?: string;
              markdown?: string;
              flashcards?: Array<{ front: string; back: string; category?: string }>;
            };
            error?: string;
          };
          if (!outRes.ok || !outJson.output) {
            resultsMap[fmt] = {
              id: fmt,
              title: meta?.label || fmt,
              error: outJson.error || `Could not generate ${meta?.label || fmt}.`,
            };
          } else {
            resultsMap[fmt] = {
              id: fmt,
              title: outJson.output.title || `${titleToUse} — ${meta?.label || fmt}`,
              markdown: outJson.output.markdown || outJson.output.content || '',
              flashcards: Array.isArray(outJson.output.flashcards) ? outJson.output.flashcards : undefined,
            };
          }
        } catch {
          resultsMap[fmt] = {
            id: fmt,
            title: meta?.label || fmt,
            error: `Network error while generating ${meta?.label || fmt}.`,
          };
        }
        setOutputs({ ...resultsMap });
        if (i === 0) setActiveOutputTab(fmt);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to convert this lecture right now.'
      );
    } finally {
      setIsGenerating(false);
      setStatusMsg('');
    }
  };

  const activeResult = outputs[activeOutputTab];

  const handleCopyOutput = async (res: GeneratedOutputResult) => {
    const text = res.flashcards?.length
      ? res.flashcards.map((c, idx) => `${idx + 1}. Q: ${c.front}\n   A: ${c.back}`).join('\n\n')
      : res.markdown || '';
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(res.id);
      setTimeout(() => setCopiedId((cur) => (cur === res.id ? null : cur)), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadTxt = (res: GeneratedOutputResult) => {
    const body = res.flashcards?.length
      ? res.flashcards.map((c, idx) => `${idx + 1}. Q: ${c.front}\n   A: ${c.back}`).join('\n\n')
      : res.markdown || '';
    const blob = new Blob([`${res.title}\n\n${body}`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${res.id}-${(lectureTitle || 'lecture').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const generatedKeys = Object.keys(outputs) as ConverterFormatId[];

  return (
    <div className="space-y-5" data-testid="youtube-lecture-converter">
      {/* Hero Header Card */}
      <section className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg sm:text-xl text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#004AC6] dark:text-[#60A5FA] shrink-0" />
              <span>
                {hi ? 'लेक्चर-टू-नोट्स कन्वर्टर' : 'Lecture to Notes Converter'}
              </span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {hi
                ? 'किसी भी लेक्चर ट्रांसक्रिप्ट या मुख्य बिंदुओं से टाइमस्टैम्प वाले नोट्स, TL;DR, मुख्य सूत्र और फ्लैशकार्ड्स बनाएँ।'
                : 'Turn any pasted or uploaded lecture transcript into structured notes with timestamps, headings, TL;DR, formulas & flashcards.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToFullStudio}
            className="text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD] hover:underline shrink-0"
          >
            {hi ? 'पूरा 42-विकल्प स्टूडियो खोलें →' : 'Open Full 42-Output Studio →'}
          </button>
        </div>

        {/* Transcript Input (YouTube link analyzer temporarily removed until API setup) */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label
              htmlFor="yt-converter-lecture-title"
              className="text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {hi ? 'लेक्चर ट्रांसक्रिप्ट या मुख्य बिंदु' : 'Lecture Transcript or Key Points'}
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.srt,.vtt"
                className="hidden"
                onChange={(e) => void handleUploadTranscriptFile(e)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF]"
              >
                <Upload className="h-3.5 w-3.5 text-[#004AC6]" />
                <span>Upload .TXT / .SRT / .VTT</span>
              </button>
              {(lectureTitle || manualText || analysis) && (
                <button
                  type="button"
                  onClick={handleClear}
                  title="Clear"
                  aria-label="Clear transcript and results"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-rose-500"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{hi ? 'साफ़ करें' : 'Clear'}</span>
                </button>
              )}
            </div>
          </div>

          <input
            id="yt-converter-lecture-title"
            type="text"
            value={lectureTitle}
            onChange={(e) => setLectureTitle(e.target.value)}
            placeholder={hi ? 'लेक्चर का शीर्षक (वैकल्पिक)' : 'Lecture title (optional)'}
            aria-label="Lecture title"
            className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#004AC6] focus:outline-none"
          />

          <textarea
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            rows={5}
            data-testid="yt-converter-manual-transcript"
            placeholder={
              hi
                ? 'यहाँ लेक्चर की ट्रांसक्रिप्ट (या 00:00 टाइमस्टैम्प सहित मुख्य बिंदु) पेस्ट करें...'
                : 'Paste the lecture transcript or key bullet points here (timestamps like 02:15 are automatically detected)...'
            }
            aria-label="Lecture transcript"
            className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] p-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#004AC6] focus:outline-none"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {hi
              ? 'लिंक विश्लेषण अभी अक्षम है। कृपया ट्रांसक्रिप्ट पेस्ट करें या .TXT / .SRT / .VTT फ़ाइल अपलोड करें।'
              : 'Link analysis is currently disabled until API setup. Paste a transcript or upload a .TXT / .SRT / .VTT file above.'}
          </p>
        </div>

        {/* Converter Medium Selector + Output Format Checkboxes */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-[#E4E7F5] dark:border-slate-800">
          <div className="lg:col-span-4 space-y-2">
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
              {hi ? 'आउटपुट भाषा (Medium Lock)' : 'Output Medium'}
            </span>
            <div
              role="radiogroup"
              aria-label="Converter output medium"
              className="inline-flex w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] p-1"
            >
              {STUDY_MEDIUMS.map((m) => {
                const active = converterMedium === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setConverterMedium(m.id)}
                    className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#004AC6] text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Level: <strong className="text-slate-700 dark:text-slate-200">{studentLevel}</strong>
            </p>
          </div>

          <div className="lg:col-span-8 space-y-2">
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
              {hi ? 'क्या बनाना है? (आउटपुट फ़ॉर्मेट चुनें)' : 'Select Output Formats'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {FORMAT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const checked = selectedFormats.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                      checked
                        ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#172546] dark:border-blue-500/60'
                        : 'border-[#DCE2F3] dark:border-slate-800 bg-[#FAF8FF] dark:bg-[#0D1526] hover:border-[#004AC6]/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFormat(opt.id)}
                      className="mt-0.5 accent-[#004AC6]"
                    />
                    <div className="min-w-0">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                        <Icon className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#60A5FA] shrink-0" />
                        <span>{hi ? opt.labelHi : opt.label}</span>
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        {opt.desc}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Primary Convert Action */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {selectedFormats.length} format{selectedFormats.length === 1 ? '' : 's'} selected ·{' '}
            {mediumToApiLanguage(converterMedium)}
          </span>
          <button
            type="button"
            onClick={() => void handleConvert()}
            disabled={isGenerating}
            data-testid="yt-converter-generate-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-5 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-50"
          >
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>
              {isGenerating
                ? statusMsg || 'Converting Lecture…'
                : hi
                  ? 'स्टडी नोट्स बनाएँ'
                  : 'Convert to Notes'}
            </span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 p-3 text-xs text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Structured TL;DR & Timestamped Chapters Summary */}
      {analysis && (
        <section className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 sm:p-5 space-y-4 shadow-sm">
          <div>
            <h3 className="font-display text-base text-slate-900 dark:text-white">
              {hi ? 'TL;DR सारांश व मुख्य टाइमस्टैम्प' : 'TL;DR & Timestamped Breakdown'}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {analysis.overview}
            </p>
          </div>

          {analysis.chapters?.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {hi ? 'टाइमस्टैम्प वाले मुख्य भाग' : 'Chapters with Timestamps'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {analysis.chapters.map((ch) => (
                  <div
                    key={ch.index}
                    className="rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#F7FAFF] dark:bg-[#0D1526] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {ch.title}
                      </span>
                      <span className="rounded bg-[#EBF2FF] dark:bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#004AC6] dark:text-[#93C5FD] tabular-nums shrink-0">
                        {ch.timestampLabel || formatTimestamp(ch.startSec)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {ch.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Generated Outputs Viewer */}
      {generatedKeys.length > 0 && (
        <section className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7F5] dark:border-slate-800 bg-[#F7FAFF] dark:bg-[#0D1526] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
              {generatedKeys.map((k) => {
                const meta = FORMAT_OPTIONS.find((f) => f.id === k);
                const active = activeOutputTab === k;
                return (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveOutputTab(k)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#004AC6] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    {hi ? meta?.labelHi || k : meta?.label || k}
                  </button>
                );
              })}
            </div>

            {activeResult && !activeResult.error && (
              <div className="flex items-center gap-2">
                {activeResult.id === 'handwritten-notes' && activeResult.markdown && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenInHandwrittenStudio({
                        mode: 'notes',
                        title: activeResult.title,
                        subject: 'Lecture Notes',
                        text: activeResult.markdown || '',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#004AC6] text-white px-3 py-1.5 text-[11px] font-semibold"
                  >
                    <PenTool className="h-3 w-3" />
                    <span>Open in Notes Builder</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopyOutput(activeResult)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF]"
                >
                  {copiedId === activeResult.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === activeResult.id ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadTxt(activeResult)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.TXT</span>
                </button>
              </div>
            )}
          </div>

          <div className="p-4 sm:p-5">
            {activeResult?.error ? (
              <div className="flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{activeResult.error}</span>
              </div>
            ) : activeResult?.flashcards?.length ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeResult.flashcards.map((card, idx) => {
                  const flipped = flippedCardIdx.has(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setFlippedCardIdx((prev) => {
                          const next = new Set(prev);
                          if (next.has(idx)) next.delete(idx);
                          else next.add(idx);
                          return next;
                        })
                      }
                      className={`text-left rounded-xl border p-4 min-h-[120px] flex flex-col justify-between transition-colors ${
                        flipped
                          ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#172546]'
                          : 'border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#0D1526]'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#004AC6] dark:text-[#93C5FD]">
                        {flipped ? 'Answer' : `Card ${idx + 1} · Click to flip`}
                      </span>
                      <p className="mt-2 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                        {flipped ? card.back : card.front}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {activeResult?.markdown || ''}
              </pre>
            )}
          </div>
        </section>
      )}

      <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
        {getStudyAidDisclaimer(converterMedium)}
      </p>
    </div>
  );
}
