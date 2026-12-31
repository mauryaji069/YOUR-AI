import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  ExternalLink,
  Heart,
  Search,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { CustomFontInfo, FontCoverageReport } from '../../types';
import {
  filterFonts,
  FONT_CATEGORIES,
  GOOGLE_HANDWRITING_FONTS,
  loadFavoriteFonts,
  loadGoogleFontFamily,
  loadRecentFonts,
  pushRecentFont,
  saveFavoriteFonts,
  type FontCategory,
  type HandwritingFontMeta,
} from '../../utils/fontLibrary';
import {
  buildCoverageWarningMessage,
  detectFontCoverageFromBuffer,
  loadAndRegisterCustomFont,
  MAX_FONT_SIZE_BYTES,
} from '../../utils/customFont';
import { getAuthHeaders } from '../../utils/apiAuth';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

type FontTabId = 'installed' | 'online' | 'uploaded' | 'favorites' | 'recent' | 'preview';

interface FontManagerPanelProps {
  uid: string | null;
  selectedFontFamily: string;
  customFont: CustomFontInfo | null;
  usingCustomFont: boolean;
  onSelectGoogleFont: (family: string) => void;
  onCustomFontChange: (font: CustomFontInfo | null, useNow: boolean) => void;
  language: 'en' | 'hi';
}

export function FontManagerPanel({
  uid,
  selectedFontFamily,
  customFont,
  usingCustomFont,
  onSelectGoogleFont,
  onCustomFontChange,
  language,
}: FontManagerPanelProps) {
  const hi = language === 'hi';
  const [tab, setTab] = useState<FontTabId>('online');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FontCategory | 'All'>('All');
  const [hindiOnly, setHindiOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavoriteFonts(uid));
  const [recents, setRecents] = useState<string[]>(() => loadRecentFonts(uid));
  const [visibleLimit, setVisibleLimit] = useState(30);
  const [previewSample, setPreviewSample] = useState(
    hi
      ? 'प्रकाश संश्लेषण — Photosynthesis converts sunlight into chemical energy.'
      : 'Photosynthesis converts sunlight into chemical energy. 1234567890'
  );
  const [loadedSet, setLoadedSet] = useState<Set<string>>(() => new Set(['Caveat', 'Kalam']));
  const [licenseConfirmed, setLicenseConfirmed] = useState(false);
  const [uploadingFont, setUploadingFont] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [coverageReport, setCoverageReport] = useState<FontCoverageReport | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFavorites(loadFavoriteFonts(uid));
    setRecents(loadRecentFonts(uid));
  }, [uid]);

  const baseList = useMemo<ReadonlyArray<HandwritingFontMeta>>(() => {
    if (tab === 'installed') {
      return GOOGLE_HANDWRITING_FONTS.filter((f) => f.isFeatured);
    }
    if (tab === 'favorites') {
      return GOOGLE_HANDWRITING_FONTS.filter((f) => favorites.includes(f.family));
    }
    if (tab === 'recent') {
      return recents
        .map((fam) => GOOGLE_HANDWRITING_FONTS.find((f) => f.family === fam))
        .filter((x): x is HandwritingFontMeta => Boolean(x));
    }
    return GOOGLE_HANDWRITING_FONTS;
  }, [tab, favorites, recents]);

  const filtered = useMemo(
    () => filterFonts(baseList, query, category, hindiOnly),
    [baseList, query, category, hindiOnly]
  );

  const displayed = filtered.slice(0, visibleLimit);

  // Dynamically load visible font families for live preview inside cards
  useEffect(() => {
    if (tab === 'uploaded') return;
    let cancelled = false;
    const toLoad = displayed.slice(0, 18).map((f) => f.family);
    Promise.allSettled(
      toLoad.map(async (fam) => {
        const ok = await loadGoogleFontFamily(fam);
        if (ok && !cancelled) {
          setLoadedSet((prev) => {
            if (prev.has(fam)) return prev;
            const next = new Set(prev);
            next.add(fam);
            return next;
          });
        }
      })
    );
    return () => {
      cancelled = true;
    };
  }, [displayed, tab]);

  const handleToggleFavorite = (family: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = favorites.includes(family)
      ? favorites.filter((f) => f !== family)
      : [...favorites, family];
    setFavorites(next);
    saveFavoriteFonts(uid, next);
  };

  const handlePickFont = (family: string) => {
    void loadGoogleFontFamily(family).then((ok) => {
      if (ok) {
        setLoadedSet((prev) => new Set(prev).add(family));
      }
    });
    const nextRecents = pushRecentFont(uid, family);
    setRecents(nextRecents);
    onSelectGoogleFont(family);
  };

  const handleFontFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    if (!licenseConfirmed) {
      setUploadError(
        hi
          ? 'कृपया अपलोड करने से पहले फ़ॉन्ट लाइसेंस की पुष्टि करें।'
          : 'Please confirm that you own or have a license to use this font file before uploading.'
      );
      return;
    }
    if (!/\.(ttf|otf|woff|woff2)$/i.test(file.name)) {
      setUploadError('Unsupported font format. Please upload a .ttf, .otf, .woff, or .woff2 file.');
      return;
    }
    if (file.size > MAX_FONT_SIZE_BYTES) {
      setUploadError('Font file must be 5 MB or smaller.');
      return;
    }
    setUploadingFont(true);
    try {
      const arrayBuf = await file.arrayBuffer();
      const base64 = await fileToBase64(file);
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/handwriting-font', {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: file.name, base64 }),
      });
      const json = (await res.json().catch(() => ({}))) as { font?: CustomFontInfo; error?: string };
      if (!res.ok || !json.font) {
        throw new Error(json.error || 'Could not upload custom font.');
      }
      const authOnly = await getAuthHeaders();
      await loadAndRegisterCustomFont(json.font.url, json.font.familyName, authOnly);
      const report = detectFontCoverageFromBuffer(arrayBuf, json.font.familyName);
      setCoverageReport(report);
      onCustomFontChange(json.font, true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Font upload failed.');
    } finally {
      setUploadingFont(false);
    }
  };

  const handleDeleteCustomFont = async () => {
    try {
      const headers = await getAuthHeaders();
      await fetch('/api/handwriting-font', { method: 'DELETE', headers });
      setCoverageReport(null);
      onCustomFontChange(null, false);
    } catch {
      setUploadError('Could not remove uploaded font.');
    }
  };

  const tabs: { id: FontTabId; label: string; count?: number }[] = [
    { id: 'online', label: hi ? 'ऑनलाइन' : 'Online', count: GOOGLE_HANDWRITING_FONTS.length },
    { id: 'installed', label: hi ? 'चुनिंदा' : 'Featured' },
    { id: 'uploaded', label: hi ? 'अपलोड' : 'Uploaded', count: customFont ? 1 : 0 },
    { id: 'favorites', label: hi ? 'पसंदीदा' : 'Favorites', count: favorites.length },
    { id: 'recent', label: hi ? 'हाल के' : 'Recent', count: recents.length },
    { id: 'preview', label: hi ? 'प्रीव्यू' : 'Preview' },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Font manager sections">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setVisibleLimit(30);
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#004AC6] text-white'
                  : 'bg-[#F0F4FF] dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-[#E1EBFF] dark:hover:bg-slate-700'
              }`}
            >
              {item.label}
              {item.count !== undefined ? ` (${item.count})` : ''}
            </button>
          );
        })}
      </div>

      {/* Uploaded Fonts Tab */}
      {tab === 'uploaded' && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EBF2FF] text-[#004AC6] dark:bg-blue-500/15 dark:text-[#93C5FD]">
              <Upload className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                {hi ? 'अपना हस्तलेखन फ़ॉन्ट अपलोड करें' : 'Upload Custom Handwriting Font'}
              </h4>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                TTF, OTF, WOFF, WOFF2 · Max 5 MB
              </p>
            </div>
          </div>

          <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={licenseConfirmed}
              onChange={(e) => setLicenseConfirmed(e.target.checked)}
              className="mt-0.5 accent-[#004AC6]"
            />
            <span>
              {hi
                ? 'मैं पुष्टि करता हूँ कि मेरे पास इस फ़ॉन्ट का उपयोग करने का अधिकार या वैध लाइसेंस है।'
                : 'I confirm I own or hold a valid license (e.g. OFL / Apache / personal) to use this font.'}
            </span>
          </label>

          <input
            ref={fileRef}
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            onChange={(e) => void handleFontFileSelected(e)}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploadingFont}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-60 text-white px-3.5 py-2 text-xs font-semibold transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{uploadingFont ? 'Validating & uploading…' : hi ? 'फ़ॉन्ट फ़ाइल चुनें' : 'Choose Font File'}</span>
          </button>

          {uploadError && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 p-2.5 text-[11px] text-red-700 dark:text-red-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}

          {customFont && (
            <div className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#131C30] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {customFont.originalName}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {customFont.ext.toUpperCase()} · {Math.round(customFont.sizeBytes / 1024)} KB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteCustomFont()}
                  aria-label="Remove uploaded custom font"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p
                style={{ fontFamily: `"${customFont.familyName}", cursive` }}
                className="text-lg text-slate-800 dark:text-slate-100 leading-snug"
              >
                {previewSample}
              </p>
              <button
                type="button"
                onClick={() => onCustomFontChange(customFont, true)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  usingCustomFont
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#EBF2FF] dark:bg-slate-800 text-[#004AC6] dark:text-[#93C5FD]'
                }`}
              >
                {usingCustomFont ? '✓ Active Custom Font' : 'Use This Font'}
              </button>
              {coverageReport && coverageReport.missingScripts.length > 0 && (
                <p className="text-[10px] text-amber-700 dark:text-amber-300 leading-relaxed">
                  {buildCoverageWarningMessage(
                    coverageReport,
                    language === 'hi' ? 'hi' : 'en',
                    customFont.originalName
                  )}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Live Preview Tab */}
      {tab === 'preview' && (
        <div className="flex flex-col gap-2.5">
          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {hi ? 'लाइव टेस्ट टेक्स्ट लिखें' : 'Custom Live Preview Text'}
          </label>
          <textarea
            value={previewSample}
            onChange={(e) => setPreviewSample(e.target.value)}
            rows={2}
            className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#004AC6]/35"
          />
          <div className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FFFDF8] dark:bg-[#131C30] p-4">
            <div className="text-[10px] font-medium text-slate-500 mb-1.5">
              Active Font: {usingCustomFont && customFont ? customFont.originalName : selectedFontFamily}
            </div>
            <p
              style={{
                fontFamily:
                  usingCustomFont && customFont
                    ? `"${customFont.familyName}", "Kalam", cursive`
                    : `"${selectedFontFamily}", "Kalam", cursive`,
              }}
              className="text-2xl leading-relaxed text-[#1641B3] dark:text-[#93C5FD] break-words"
            >
              {previewSample || 'Your handwriting preview appears here.'}
            </p>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {hi
              ? 'नोट: हिंदी/संस्कृत के लिए केवल सत्यापित देवनागरी फ़ॉन्ट (Kalam, Amita, Dekko) या Noto Sans Devanagari फ़ॉलबैक उपयोग होता है।'
              : 'Honest script note: Only Kalam, Amita, and Dekko natively support Devanagari (Hindi/Sanskrit) among the 157 catalog fonts. Latin-only fonts automatically pair with Kalam / Noto Sans Devanagari for Hindi text.'}
          </p>
        </div>
      )}

      {/* Searchable Catalog List */}
      {tab !== 'uploaded' && tab !== 'preview' && (
        <>
          <label className="relative block">
            <span className="sr-only">Search handwriting fonts</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(30);
              }}
              placeholder={hi ? '157 फ़ॉन्ट खोजें...' : `Search ${GOOGLE_HANDWRITING_FONTS.length} Google handwriting fonts...`}
              aria-label="Search handwriting fonts"
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#004AC6]/35"
            />
          </label>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as FontCategory | 'All');
                setVisibleLimit(30);
              }}
              aria-label="Filter fonts by style category"
              className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#004AC6]/35"
            >
              <option value="All">{hi ? 'सभी श्रेणियाँ' : 'All 9 Categories'}</option>
              {FONT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setHindiOnly((v) => !v)}
              aria-pressed={hindiOnly}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors border ${
                hindiOnly
                  ? 'border-[#004AC6] bg-[#004AC6] text-white'
                  : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] text-slate-700 dark:text-slate-300'
              }`}
            >
              {hi ? 'केवल हिंदी सत्यापित' : 'Devanagari Verified'}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {filtered.length} {hi ? 'फ़ॉन्ट उपलब्ध' : 'fonts found'}
            </span>
            {tab === 'recent' && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> Recent
              </span>
            )}
          </div>

          <div data-testid="font-catalog-list" className="flex flex-col gap-2">
            {displayed.map((f) => {
              const isSelected = !usingCustomFont && selectedFontFamily === f.family;
              const isFav = favorites.includes(f.family);
              const isLoaded = loadedSet.has(f.family);
              return (
                <div
                  key={f.id}
                  className={`flex flex-col gap-1.5 rounded-xl border p-2.5 transition-all ${
                    isSelected
                      ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#172546] ring-2 ring-[#004AC6]/20'
                      : 'border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-[#004AC6]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handlePickFont(f.family)}
                      aria-pressed={isSelected}
                      aria-label={`Select font ${f.family}`}
                      className="flex flex-1 items-center gap-1.5 min-w-0 text-left"
                    >
                      <Type className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#60A5FA] shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {f.family}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#004AC6] shrink-0" />}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleToggleFavorite(f.family, e)}
                        aria-label={isFav ? `Remove ${f.family} from favorites` : `Add ${f.family} to favorites`}
                        className="p-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                          }`}
                        />
                      </button>
                      <a
                        href={f.googleFontsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${f.family} on Google Fonts`}
                        title="Official Google Fonts page & download"
                        className="p-1 rounded-md text-slate-400 hover:text-[#004AC6]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePickFont(f.family)}
                    style={{
                      fontFamily: isLoaded ? `"${f.family}", cursive` : 'inherit',
                    }}
                    className={`w-full text-left leading-snug text-slate-700 dark:text-slate-200 line-clamp-1 ${
                      isLoaded ? 'text-lg' : 'text-xs italic opacity-75'
                    }`}
                  >
                    {f.supportsDevanagari ? 'Photosynthesis · प्रकाश संश्लेषण' : 'Photosynthesis converts sunlight.'}
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                    <span>{f.category}</span>
                    <span>·</span>
                    <span>{f.license}</span>
                    {f.supportsDevanagari && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
                          <Sparkles className="h-2.5 w-2.5" /> Hindi / Devanagari
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {filtered.length > visibleLimit && (
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 40)}
              className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F4F7FF] dark:bg-slate-800/80 py-2 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD] hover:bg-[#E6EFFF] dark:hover:bg-slate-700 transition-colors"
            >
              {hi
                ? `और फ़ॉन्ट दिखाएँ (${filtered.length - visibleLimit} शेष)`
                : `Load More Fonts (${filtered.length - visibleLimit} remaining)`}
            </button>
          )}

          {filtered.length === 0 && (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {tab === 'favorites'
                ? 'Tap the heart icon on any font to save it here.'
                : 'No fonts match your filter.'}
            </p>
          )}
        </>
      )}
    </div>
  );
}
