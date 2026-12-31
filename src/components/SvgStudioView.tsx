import React, { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Layers,
  Loader2,
  Menu,
  RotateCcw,
  Save,
  Trash2,
  Type,
} from 'lucide-react';
import type { ImageQuotaStatus, Language, SvgProjectRecord, UserProfile } from '../types';
import type { AccessPolicy } from '../utils/accessPolicy';
import { getAuthHeaders } from '../utils/apiAuth';
import { generateSafeId } from '../utils/chatHelpers';
import { getUiStrings } from '../utils/i18n';
import { formatQuotaLabel, getLimitReachedMessage, MAX_DAILY_IMAGES } from '../utils/usageLimiter';
import { BrandLogo } from './BrandLogo';
import {
  extractSvgLayers,
  extractSvgTextNodes,
  moveSvgLayer,
  recolorSvgLayer,
  STARTER_LAYERED_SVG,
  toggleSvgLayerVisibility,
  updateSvgTextNode,
} from '../utils/svgLayers';

interface SvgStudioViewProps {
  language: Language;
  user: UserProfile | null;
  savedProjects: SvgProjectRecord[];
  onSaveProject: (project: { id: string; title: string; prompt: string; svgContent: string }, exists: boolean) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onOpenMobileSidebar: () => void;
  imageQuota: ImageQuotaStatus | null;
  onQuotaUpdate: (quota: ImageQuotaStatus) => void;
  accessPolicy: AccessPolicy;
}

const STYLE_OPTIONS = [
  'Modern geometric vector',
  'Clean architectural diagram',
  'Minimal editorial infographic',
  'Flat isometric system map',
];

export function SvgStudioView({
  language,
  user,
  savedProjects,
  onSaveProject,
  onDeleteProject,
  onOpenMobileSidebar,
  imageQuota,
  onQuotaUpdate,
  accessPolicy,
}: SvgStudioViewProps) {
  const t = getUiStrings(language);
  const [svgMarkup, setSvgMarkup] = useState(STARTER_LAYERED_SVG);
  const [title, setTitle] = useState('Your AI Processing Pipeline');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState(STYLE_OPTIONS[0]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'layers' | 'text' | 'saved'>('layers');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const sanitizedSvg = useMemo(() => {
    return DOMPurify.sanitize(svgMarkup, {
      USE_PROFILES: { svg: true },
      ADD_ATTR: ['data-name', 'display', 'visibility'],
    });
  }, [svgMarkup]);

  const layers = useMemo(() => extractSvgLayers(svgMarkup), [svgMarkup]);
  const textNodes = useMemo(() => extractSvgTextNodes(svgMarkup), [svgMarkup]);

  const isUnlimited = imageQuota?.unlimited === true || !accessPolicy.enforceImageDailyLimit;
  const effectiveLimit =
    imageQuota?.limit && imageQuota.limit > 0
      ? imageQuota.limit
      : accessPolicy.imageDailyLimit || MAX_DAILY_IMAGES;
  const effectiveTz = imageQuota?.timeZone || accessPolicy.resetTimeZone;
  const remaining = isUnlimited ? effectiveLimit : (imageQuota?.remaining ?? effectiveLimit);
  const limitReached = !isUnlimited && remaining <= 0;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setError('Please enter a description of the layered SVG graphic you want to create.');
      return;
    }
    if (limitReached) {
      setError(imageQuota?.message || getLimitReachedMessage(effectiveLimit, effectiveTz));
      return;
    }
    setError(null);
    setStatusMsg(null);
    setIsGenerating(true);

    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/svg-layers', {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt: prompt.trim(), style }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        svg?: string;
        quota?: ImageQuotaStatus;
        error?: string;
      };
      if (data.quota) {
        onQuotaUpdate(data.quota);
      }
      if (!res.ok || !data.svg) {
        throw new Error(data.error || 'Could not generate layered SVG.');
      }
      const clean = DOMPurify.sanitize(data.svg, {
        USE_PROFILES: { svg: true },
        ADD_ATTR: ['data-name', 'display', 'visibility'],
      });
      setSvgMarkup(clean);
      setTitle(prompt.trim().slice(0, 56));
      setActiveProjectId(null);
      setActiveTab('layers');
      setStatusMsg('Layered vector generated. Toggle layers, edit text, or restyle colors below.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate layered SVG.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportSvg = () => {
    const clean = DOMPurify.sanitize(svgMarkup, {
      USE_PROFILES: { svg: true },
      ADD_ATTR: ['data-name', 'display', 'visibility'],
    });
    const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    a.href = url;
    a.download = `${safeName || 'your-ai-graphic'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveCloud = async () => {
    if (!user) {
      setError('Sign in with Google from the sidebar to save SVG projects to your account.');
      return;
    }
    setError(null);
    setStatusMsg(null);
    setIsSaving(true);
    try {
      const id = activeProjectId ?? generateSafeId('svg');
      const exists = Boolean(activeProjectId && savedProjects.some((p) => p.id === activeProjectId));
      await onSaveProject(
        {
          id,
          title: title.trim() || 'Untitled Vector',
          prompt: prompt.trim(),
          svgContent: sanitizedSvg,
        },
        exists
      );
      setActiveProjectId(id);
      setStatusMsg('Saved to your cloud library.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save SVG project.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadProject = (proj: SvgProjectRecord) => {
    setActiveProjectId(proj.id);
    setTitle(proj.title);
    setPrompt(proj.prompt);
    setSvgMarkup(proj.svgContent);
    setError(null);
    setStatusMsg(`Loaded "${proj.title}".`);
  };

  return (
    <div className="flex flex-col h-screen min-w-0 flex-1 cloud-canvas-bg">
      <header className="flex items-center justify-between gap-3 h-16 px-4 sm:px-6 border-b border-[#E4E7F5] dark:border-slate-800/70 bg-white/80 dark:bg-[#080D1A]/85 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo size={28} className="lg:hidden" />
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-[17px] text-slate-900 dark:text-slate-100 truncate">
              {t.svgStudio}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Editable layered vector diagrams · {t.brandTitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSvgMarkup(STARTER_LAYERED_SVG);
              setTitle('Your AI Processing Pipeline');
              setActiveProjectId(null);
              setError(null);
              setStatusMsg('Starter template loaded.');
            }}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white/80 dark:bg-[#10182B] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/70 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          {user && (
            <button
              type="button"
              onClick={handleSaveCloud}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white/80 dark:bg-[#10182B] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/70 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shadow-sm shadow-[#004AC6]/20"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export .svg</span>
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto lg:overflow-hidden flex flex-col lg:flex-row">
        {/* Main workspace canvas + prompt bar */}
        <div className="flex-1 min-w-0 flex flex-col p-4 sm:p-6 gap-4 lg:overflow-y-auto">
          <form onSubmit={handleGenerate} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe a layered diagram or illustration (e.g., Water cycle diagram with labeled arrows)..."
              aria-label="Layered SVG prompt"
              className="flex-1 min-w-0 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#004AC6] focus:outline-none"
            />
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              aria-label="Vector visual style"
              className="rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] px-3 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-[#004AC6] focus:outline-none"
            >
              {STYLE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={isGenerating || limitReached}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 shadow-sm shadow-[#004AC6]/20"
            >
              {isGenerating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isGenerating ? 'Generating...' : 'Generate SVG'}</span>
            </button>
          </form>

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {isUnlimited
                ? 'Editing, exporting, and SVG generation are open with no daily cap.'
                : `Shared daily image limit across Handwritten Notes & SVG Studio (resets in ${effectiveTz})`}
            </span>
            <span className={`font-semibold tabular-nums ${limitReached ? 'text-red-600 dark:text-red-400' : 'text-[#004AC6] dark:text-[#93C5FD]'}`}>
              {formatQuotaLabel(remaining, effectiveLimit, isUnlimited)}
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {statusMsg && !error && (
            <p className="text-xs text-slate-600 dark:text-slate-400">{statusMsg}</p>
          )}

          {/* Sanitized SVG preview canvas */}
          <div className="flex-1 min-h-[340px] rounded-2xl border border-slate-200 dark:border-slate-800 svg-grid-bg bg-white dark:bg-[#0D1220] flex items-center justify-center p-4 sm:p-6 overflow-hidden">
            <div
              data-testid="svg-canvas"
              className="w-full max-w-[820px] [&_svg]:w-full [&_svg]:h-auto [&_svg]:max-h-[540px] [&_svg]:rounded-xl"
              dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
            />
          </div>

          <div className="flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <label className="flex items-center gap-2 flex-1 min-w-0">
              <span className="shrink-0">Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="flex-1 min-w-0 max-w-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 focus:border-[#7C5CFF] focus:outline-none"
              />
            </label>
            <span className="tabular-nums shrink-0">{layers.length} layers</span>
          </div>
        </div>

        {/* Side inspector panel */}
        <aside className="w-full lg:w-[320px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#E4E7F5] dark:border-slate-800/80 bg-white dark:bg-[#0B1221] flex flex-col lg:h-full">
          <div className="grid grid-cols-3 border-b border-[#E4E7F5] dark:border-slate-800/80 p-1.5 gap-1">
            {[
              { id: 'layers' as const, label: 'Layers', icon: Layers },
              { id: 'text' as const, label: 'Text', icon: Type },
              { id: 'saved' as const, label: 'Saved', icon: FolderOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#EBF2FF] text-[#004AC6] dark:bg-[#1D4ED8]/20 dark:text-[#93C5FD]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-[#F4F7FF] dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {activeTab === 'layers' && (
              <>
                {layers.length === 0 ? (
                  <p className="p-3 text-xs text-slate-500 dark:text-slate-400">
                    No top-level &lt;g&gt; layer groups detected in this SVG.
                  </p>
                ) : (
                  [...layers].reverse().map((layer) => (
                    <div
                      key={layer.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-slate-50/70 dark:bg-[#111726] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`truncate text-xs font-medium ${
                            layer.visible
                              ? 'text-slate-900 dark:text-slate-100'
                              : 'text-slate-400 line-through'
                          }`}
                        >
                          {layer.name}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSvgMarkup((s) => toggleSvgLayerVisibility(s, layer.id))
                            }
                            aria-label={`${layer.visible ? 'Hide' : 'Show'} layer ${layer.name}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
                          >
                            {layer.visible ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSvgMarkup((s) => moveSvgLayer(s, layer.id, 'up'))}
                            disabled={layer.index === layers.length - 1}
                            aria-label={`Move ${layer.name} forward`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSvgMarkup((s) => moveSvgLayer(s, layer.id, 'down'))}
                            disabled={layer.index === 0}
                            aria-label={`Move ${layer.name} backward`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <span>Fill</span>
                          <input
                            key={`fill-${activeProjectId ?? 'starter'}-${layer.id}`}
                            type="color"
                            defaultValue="#004AC6"
                            onChange={(e) =>
                              setSvgMarkup((s) =>
                                recolorSvgLayer(s, layer.id, e.target.value, 'fill')
                              )
                            }
                            aria-label={`Restyle fill color for ${layer.name}`}
                            className="h-5 w-7 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <span>Stroke</span>
                          <input
                            key={`stroke-${activeProjectId ?? 'starter'}-${layer.id}`}
                            type="color"
                            defaultValue="#38BDF8"
                            onChange={(e) =>
                              setSvgMarkup((s) =>
                                recolorSvgLayer(s, layer.id, e.target.value, 'stroke')
                              )
                            }
                            aria-label={`Restyle stroke color for ${layer.name}`}
                            className="h-5 w-7 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {activeTab === 'text' && (
              <>
                {textNodes.length === 0 ? (
                  <p className="p-3 text-xs text-slate-500 dark:text-slate-400">
                    No editable &lt;text&gt; nodes found in this SVG.
                  </p>
                ) : (
                  textNodes.map((node) => (
                    <label
                      key={node.index}
                      className="block rounded-xl border border-[#E4E7F5] dark:border-slate-800/90 bg-[#F7F9FF] dark:bg-[#10182B] p-3"
                    >
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1 tabular-nums">
                        Text {node.index + 1}
                      </span>
                      <input
                        type="text"
                        value={node.text}
                        onChange={(e) =>
                          setSvgMarkup((s) => updateSvgTextNode(s, node.index, e.target.value))
                        }
                        className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0B1221] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                      />
                    </label>
                  ))
                )}
              </>
            )}

            {activeTab === 'saved' && (
              <>
                {!user ? (
                  <p className="p-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Sign in with Google from the sidebar to save and reload your editable SVG projects.
                  </p>
                ) : savedProjects.length === 0 ? (
                  <p className="p-3 text-xs text-slate-500 dark:text-slate-400">
                    No saved SVG projects yet. Click Save in the top bar to store this graphic.
                  </p>
                ) : (
                  savedProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800/90 bg-slate-50/70 dark:bg-[#111726] p-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadProject(proj)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                          {proj.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {proj.prompt || 'Layered vector'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteProject(proj.id)}
                        aria-label={`Delete project ${proj.title}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
