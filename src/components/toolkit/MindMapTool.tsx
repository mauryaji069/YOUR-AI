import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  Network,
  Sparkles,
} from 'lucide-react';
import type { ImageQuotaStatus, Language, MindMapData, MindMapNode } from '../../types';
import { getAuthHeaders } from '../../utils/apiAuth';
import type { StudentLevel, StudyMedium } from '../../utils/studyScope';

interface MindMapToolProps {
  language: Language;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  initialTopic?: string;
  onRequireLogin?: () => void;
  quota?: ImageQuotaStatus | null;
  onQuotaUpdate?: (q: ImageQuotaStatus) => void;
}

const BRANCH_COLORS = ['#004AC6', '#7C3AED', '#0D9488', '#D97706', '#E11D48', '#2563EB'];

function buildMindMapSvg(data: MindMapData): string {
  const root = data.root;
  const branches: MindMapNode[] = Array.isArray(root.children) ? root.children.slice(0, 6) : [];
  const leftBranches = branches.filter((_, i) => i % 2 === 1);
  const rightBranches = branches.filter((_, i) => i % 2 === 0);

  const width = 1080;
  const maxSideNodes = Math.max(
    leftBranches.reduce((sum, b) => sum + Math.max(1, b.children?.length ?? 1) + 0.6, 0),
    rightBranches.reduce((sum, b) => sum + Math.max(1, b.children?.length ?? 1) + 0.6, 0),
    3
  );
  const height = Math.max(540, Math.round(maxSideNodes * 72 + 120));
  const cx = width / 2;
  const cy = height / 2;

  const esc = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `<rect width="${width}" height="${height}" fill="#FAF8FF" rx="16"/>`,
    `<text x="${cx}" y="38" text-anchor="middle" font-family="Alata, sans-serif" font-size="22" fill="#0F172A">${esc(data.title)}</text>`,
  ];

  const renderSide = (items: MindMapNode[], direction: -1 | 1, colorOffset: number) => {
    const totalSlots = items.reduce((s, b) => s + Math.max(1, b.children?.length ?? 1), 0) || 1;
    const usableHeight = height - 130;
    let cursorY = 82;

    items.forEach((branch, idx) => {
      const color = BRANCH_COLORS[(idx * 2 + colorOffset) % BRANCH_COLORS.length];
      const children = (branch.children ?? []).slice(0, 4);
      const slotWeight = Math.max(1, children.length);
      const groupHeight = (slotWeight / totalSlots) * usableHeight;
      const by = cursorY + groupHeight / 2;
      const bx = cx + direction * 235;

      // Curved connector from root to branch
      lines.push(
        `<path d="M ${cx + direction * 96} ${cy} C ${cx + direction * 155} ${cy}, ${cx + direction * 155} ${by}, ${bx - direction * 86} ${by}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" opacity="0.85"/>`
      );

      // Subtopic children
      children.forEach((child, ci) => {
        const step = groupHeight / Math.max(1, children.length);
        const sy = cursorY + step * ci + step / 2;
        const sx = cx + direction * 435;
        lines.push(
          `<path d="M ${bx + direction * 86} ${by} C ${bx + direction * 125} ${by}, ${sx - direction * 115} ${sy}, ${sx - direction * 84} ${sy}" fill="none" stroke="${color}" stroke-width="1.8" opacity="0.65"/>`
        );
        const label = child.label.length > 26 ? `${child.label.slice(0, 24)}…` : child.label;
        lines.push(
          `<rect x="${sx - 84}" y="${sy - 17}" width="168" height="34" rx="10" fill="#FFFFFF" stroke="${color}" stroke-width="1.5"/>`,
          `<text x="${sx}" y="${sy + 5}" text-anchor="middle" font-family="Instrument Sans, sans-serif" font-size="12" font-weight="500" fill="#1E293B">${esc(label)}</text>`
        );
      });

      // Main branch pill
      const bLabel = branch.label.length > 22 ? `${branch.label.slice(0, 20)}…` : branch.label;
      lines.push(
        `<rect x="${bx - 86}" y="${by - 22}" width="172" height="44" rx="12" fill="${color}"/>`,
        `<text x="${bx}" y="${by + 5}" text-anchor="middle" font-family="Instrument Sans, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">${esc(bLabel)}</text>`
      );

      cursorY += groupHeight;
    });
  };

  renderSide(rightBranches, 1, 0);
  renderSide(leftBranches, -1, 1);

  // Central root node on top
  const rootLabel = root.label.length > 22 ? `${root.label.slice(0, 20)}…` : root.label;
  lines.push(
    `<rect x="${cx - 98}" y="${cy - 34}" width="196" height="68" rx="18" fill="#004AC6" stroke="#BFDBFE" stroke-width="5"/>`,
    `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-family="Alata, sans-serif" font-size="16" fill="#FFFFFF">${esc(rootLabel)}</text>`,
    `</svg>`
  );

  return lines.join('\n');
}

export function MindMapTool({
  language,
  medium,
  studentLevel = 'Class 9–10',
  initialTopic = '',
  onRequireLogin,
  quota = null,
  onQuotaUpdate,
}: MindMapToolProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const isLimitReached = Boolean(quota && quota.remaining <= 0);
  const [topic, setTopic] = useState(initialTopic);
  const [mindMap, setMindMap] = useState<MindMapData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
  }, [initialTopic]);

  const svgMarkup = useMemo(() => (mindMap ? buildMindMapSvg(mindMap) : ''), [mindMap]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError(hi ? 'कृपया माइंड मैप के लिए कोई विषय लिखें।' : 'Please enter a topic for your mind map.');
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/student/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tool: 'mindmap',
          topic: topic.trim(),
          level: studentLevel,
          medium: effectiveMedium,
          language: effectiveMedium === 'hi' ? 'hi' : 'en',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: MindMapData;
        quota?: ImageQuotaStatus;
        error?: string;
        code?: string;
      };
      if (json.quota && typeof json.quota.remaining === 'number') {
        onQuotaUpdate?.(json.quota);
      }
      if (res.status === 401 || json.code === 'AUTH_REQUIRED') {
        onRequireLogin?.();
        setError(json.error || (hi ? 'कृपया जारी रखने के लिए साइन-इन करें।' : 'Please sign in to create a mind map.'));
        return;
      }
      if (!res.ok || !json.data?.root) {
        throw new Error(json.error || 'Could not create mind map.');
      }
      setMindMap(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate mind map.');
    } finally {
      setIsLoading(false);
    }
  };

  const downloadSvg = () => {
    if (!svgMarkup || !mindMap) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mindMap.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'mindmap'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPng = () => {
    if (!svgMarkup || !mindMap) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `${mindMap.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'mindmap'}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => void handleGenerate(e)} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={hi ? 'विषय (जैसे: जल चक्र, भारतीय संविधान...)' : 'Enter topic (e.g., Water Cycle, Indian Constitution, Cell Structure)...'}
          className="flex-1 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isLoading || isLimitReached}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-5 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-50 whitespace-nowrap"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{isLoading ? (hi ? 'बना रहा...' : 'Generating...') : hi ? 'माइंड मैप बनाएँ' : 'Create Mind Map'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-500/15 dark:border-red-500/35 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {mindMap ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {mindMap.title}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={downloadSvg}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>SVG</span>
              </button>
              <button
                type="button"
                onClick={downloadPng}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-3.5 py-1.5 text-xs font-semibold shadow-sm"
              >
                <Download className="h-3.5 w-3.5" />
                <span>PNG</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-[#FAF8FF] p-3 overflow-x-auto">
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`}
              alt={mindMap.title}
              className="w-full min-w-[680px] h-auto rounded-xl"
            />
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0D1526]/70 py-14 px-6 text-center">
          <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-[#EBF2FF] dark:bg-blue-500/15 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center">
            <Network className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {hi ? 'किसी भी टॉपिक को सुंदर माइंड मैप में बदलें' : 'Turn any topic into a visual mind map'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {hi ? 'SVG और PNG दोनों फॉर्मेट में डाउनलोड करें।' : 'Downloads crisply in both SVG and PNG formats.'}
          </p>
        </div>
      )}
    </div>
  );
}
