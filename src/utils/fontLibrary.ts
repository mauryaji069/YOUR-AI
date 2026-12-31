// Official Google Fonts Handwriting Library (157 families transcribed from the user's attached catalog)
// Licenses verified from Google Fonts repository paths: ofl/* (SIL OFL 1.1) and apache/* (Apache License 2.0).

export type FontCategory =
  | 'Natural Handwriting'
  | 'Neat Student'
  | 'Cursive'
  | 'College Notes'
  | 'Indian Handwriting'
  | 'Rounded'
  | 'Thin Pen'
  | 'Bold Pen'
  | 'Calligraphy';

export const FONT_CATEGORIES: ReadonlyArray<FontCategory> = [
  'Natural Handwriting',
  'Neat Student',
  'Cursive',
  'College Notes',
  'Indian Handwriting',
  'Rounded',
  'Thin Pen',
  'Bold Pen',
  'Calligraphy',
];

export type ScriptSupport =
  | 'latin'
  | 'devanagari'
  | 'tamil'
  | 'telugu'
  | 'malayalam'
  | 'hebrew'
  | 'thai'
  | 'korean'
  | 'cjk';

export type FontLicense = 'OFL-1.1' | 'Apache-2.0';

export interface HandwritingFontMeta {
  id: string;
  family: string;
  slug: string;
  repoPath: string;
  license: FontLicense;
  licenseUrl: string;
  category: FontCategory;
  tags: FontCategory[];
  scripts: ScriptSupport[];
  supportsDevanagari: boolean;
  isFeatured: boolean;
  sampleText: string;
  googleFontsUrl: string;
  githubDirUrl: string;
}

type RawFontEntry = [
  family: string,
  slug: string,
  lic: 'ofl' | 'apache',
  cat: FontCategory,
  scripts?: ScriptSupport[],
  featured?: boolean,
];

const DEVANAGARI_VERIFIED_SET = new Set(['Kalam', 'Amita', 'Dekko']);

// Exact 157 families from handwriitten_front__4f7cb4d6.pdf (141 ofl/* + 16 apache/*)
const RAW_GOOGLE_HANDWRITING_FONTS: ReadonlyArray<RawFontEntry> = [
  ['Aguafina Script', 'aguafinascript', 'ofl', 'Calligraphy'],
  ['Alex Brush', 'alexbrush', 'ofl', 'Calligraphy', undefined, true],
  ['Allison', 'allison', 'ofl', 'Calligraphy'],
  ['Allura', 'allura', 'ofl', 'Cursive', undefined, true],
  ['Amatic SC', 'amaticsc', 'ofl', 'Thin Pen', undefined, true],
  ['Amita', 'amita', 'ofl', 'Indian Handwriting', ['latin', 'devanagari'], true],
  ['Annie Use Your Telescope', 'annieuseyourtelescope', 'ofl', 'Neat Student'],
  ['Architects Daughter', 'architectsdaughter', 'ofl', 'College Notes', undefined, true],
  ['Are You Serious', 'areyouserious', 'ofl', 'Calligraphy'],
  ['Arizonia', 'arizonia', 'ofl', 'Calligraphy'],
  ['Babylonica', 'babylonica', 'ofl', 'Thin Pen'],
  ['Bad Script', 'badscript', 'ofl', 'Natural Handwriting', undefined, true],
  ['Ballet', 'ballet', 'ofl', 'Calligraphy'],
  ['Beau Rivage', 'beaurivage', 'ofl', 'Calligraphy'],
  ['Berkshire Swash', 'berkshireswash', 'ofl', 'Bold Pen'],
  ['Betania Patmos', 'betaniapatmos', 'ofl', 'Cursive'],
  ['Betania Patmos GDL', 'betaniapatmosgdl', 'ofl', 'Neat Student'],
  ['Betania Patmos In', 'betaniapatmosin', 'ofl', 'Cursive'],
  ['Betania Patmos In GDL', 'betaniapatmosingdl', 'ofl', 'Neat Student'],
  ['Beth Ellen', 'bethellen', 'ofl', 'Natural Handwriting'],
  ['Bilbo', 'bilbo', 'ofl', 'Thin Pen'],
  ['Bilbo Swash Caps', 'bilboswashcaps', 'ofl', 'Calligraphy'],
  ['Birthstone', 'birthstone', 'ofl', 'Cursive'],
  ['Birthstone Bounce', 'birthstonebounce', 'ofl', 'Calligraphy'],
  ['Bonbon', 'bonbon', 'ofl', 'Rounded'],
  ['Bonheur Royale', 'bonheurroyale', 'ofl', 'Calligraphy'],
  ['Borel', 'borel', 'ofl', 'Cursive', undefined, true],
  ['Bpmf Iansui', 'bpmfiansui', 'ofl', 'Rounded', ['latin', 'cjk']],
  ['Butterfly Kids', 'butterflykids', 'ofl', 'Rounded'],
  ['Caramel', 'caramel', 'ofl', 'Cursive'],
  ['Carattere', 'carattere', 'ofl', 'Calligraphy'],
  ['Cause', 'cause', 'ofl', 'Natural Handwriting'],
  ['Caveat', 'caveat', 'ofl', 'Natural Handwriting', undefined, true],
  ['Caveat Brush', 'caveatbrush', 'ofl', 'Bold Pen', undefined, true],
  ['Cedarville Cursive', 'cedarvillecursive', 'ofl', 'Cursive'],
  ['Charm', 'charm', 'ofl', 'Cursive', ['latin', 'thai']],
  ['Charmonman', 'charmonman', 'ofl', 'Calligraphy', ['latin', 'thai']],
  ['Cherish', 'cherish', 'ofl', 'Calligraphy'],
  ['Chilanka', 'chilanka', 'ofl', 'Indian Handwriting', ['latin', 'malayalam']],
  ['Clicker Script', 'clickerscript', 'ofl', 'Cursive'],
  ['Comforter', 'comforter', 'ofl', 'Cursive'],
  ['Comforter Brush', 'comforterbrush', 'ofl', 'Bold Pen'],
  ['Comic Neue', 'comicneue', 'ofl', 'Rounded', undefined, true],
  ['Condiment', 'condiment', 'ofl', 'Bold Pen'],
  ['Cookie', 'cookie', 'ofl', 'Cursive'],
  ['Corinthia', 'corinthia', 'ofl', 'Calligraphy'],
  ['Courgette', 'courgette', 'ofl', 'Cursive'],
  ['Covered By Your Grace', 'coveredbyyourgrace', 'ofl', 'College Notes'],
  ['Damion', 'damion', 'ofl', 'Bold Pen'],
  ['Dancing Script', 'dancingscript', 'ofl', 'Cursive', undefined, true],
  ['Dawning of a New Day', 'dawningofanewday', 'ofl', 'Thin Pen'],
  ['Dekko', 'dekko', 'ofl', 'Indian Handwriting', ['latin', 'devanagari'], true],
  ['Delicious Handrawn', 'delicioushandrawn', 'ofl', 'Natural Handwriting'],
  ['Delius', 'delius', 'ofl', 'Neat Student', undefined, true],
  ['Delius Swash Caps', 'deliusswashcaps', 'ofl', 'Rounded'],
  ['Delius Unicase', 'deliusunicase', 'ofl', 'Rounded'],
  ['Devonshire', 'devonshire', 'ofl', 'Calligraphy'],
  ['Dr Sugiyama', 'drsugiyama', 'ofl', 'Calligraphy'],
  ['Eagle Lake', 'eaglelake', 'ofl', 'Calligraphy'],
  ['East Sea Dokdo', 'eastseadokdo', 'ofl', 'Bold Pen', ['latin', 'korean']],
  ['Edu AU VIC WA NT Arrows', 'eduauvicwantarrows', 'ofl', 'Neat Student'],
  ['Edu AU VIC WA NT Dots', 'eduauvicwantdots', 'ofl', 'Neat Student'],
  ['Edu AU VIC WA NT Guides', 'eduauvicwantguides', 'ofl', 'Neat Student'],
  ['Edu AU VIC WA NT Hand', 'eduauvicwanthand', 'ofl', 'Neat Student', undefined, true],
  ['Edu AU VIC WA NT Pre', 'eduauvicwantpre', 'ofl', 'Neat Student'],
  ['Edu NSW ACT Foundation', 'edunswactfoundation', 'ofl', 'Neat Student', undefined, true],
  ['Edu QLD Beginner', 'eduqldbeginner', 'ofl', 'Neat Student'],
  ['Edu SA Beginner', 'edusabeginner', 'ofl', 'Neat Student'],
  ['Edu TAS Beginner', 'edutasbeginner', 'ofl', 'Neat Student'],
  ['Edu VIC WA NT Beginner', 'eduvicwantbeginner', 'ofl', 'Neat Student'],
  ['Engagement', 'engagement', 'ofl', 'Calligraphy'],
  ['Ephesis', 'ephesis', 'ofl', 'Calligraphy'],
  ['Estonia', 'estonia', 'ofl', 'Thin Pen'],
  ['Euphoria Script', 'euphoriascript', 'ofl', 'Cursive'],
  ['Explora', 'explora', 'ofl', 'Thin Pen'],
  ['Felipa', 'felipa', 'ofl', 'Calligraphy'],
  ['Festive', 'festive', 'ofl', 'Calligraphy'],
  ['Fleur De Leah', 'fleurdeleah', 'ofl', 'Calligraphy'],
  ['Fondamento', 'fondamento', 'ofl', 'Calligraphy'],
  ['Fuggles', 'fuggles', 'ofl', 'Cursive'],
  ['Fuzzy Bubbles', 'fuzzybubbles', 'ofl', 'Rounded'],
  ['Gaegu', 'gaegu', 'ofl', 'Rounded', ['latin', 'korean']],
  ['Gamja Flower', 'gamjaflower', 'ofl', 'Rounded', ['latin', 'korean']],
  ['Give You Glory', 'giveyouglory', 'ofl', 'Thin Pen'],
  ['Gloria Hallelujah', 'gloriahallelujah', 'ofl', 'College Notes', undefined, true],
  ['Gochi Hand', 'gochihand', 'ofl', 'Rounded', undefined, true],
  ['Grand Hotel', 'grandhotel', 'ofl', 'Cursive'],
  ['Grape Nuts', 'grapenuts', 'ofl', 'College Notes'],
  ['Great Vibes', 'greatvibes', 'ofl', 'Calligraphy', undefined, true],
  ['Grechen Fuemen', 'grechenfuemen', 'ofl', 'Bold Pen'],
  ['Grey Qo', 'greyqo', 'ofl', 'Calligraphy'],
  ['Gveret Levin', 'gveretlevin', 'ofl', 'Natural Handwriting', ['latin', 'hebrew']],
  ['Gwendolyn', 'gwendolyn', 'ofl', 'Calligraphy'],
  ['Hachi Maru Pop', 'hachimarupop', 'ofl', 'Rounded', ['latin', 'cjk']],
  ['Handlee', 'handlee', 'ofl', 'Natural Handwriting', undefined, true],
  ['Herr Von Muellerhoff', 'herrvonmuellerhoff', 'ofl', 'Calligraphy'],
  ['Hi Melody', 'himelody', 'ofl', 'Rounded', ['latin', 'korean']],
  ['Hurricane', 'hurricane', 'ofl', 'Bold Pen'],
  ['Iansui', 'iansui', 'ofl', 'Neat Student', ['latin', 'cjk']],
  ['Imperial Script', 'imperialscript', 'ofl', 'Calligraphy'],
  ['Indie Flower', 'indieflower', 'ofl', 'College Notes', undefined, true],
  ['Ingrid Darling', 'ingriddarling', 'ofl', 'Thin Pen'],
  ['Inspiration', 'inspiration', 'ofl', 'Calligraphy'],
  ['Island Moments', 'islandmoments', 'ofl', 'Cursive'],
  ['Italianno', 'italianno', 'ofl', 'Calligraphy'],
  ['Itim', 'itim', 'ofl', 'Rounded', ['latin', 'thai']],
  ['Jim Nightshade', 'jimnightshade', 'ofl', 'Calligraphy'],
  ['Julee', 'julee', 'ofl', 'Cursive'],
  ['Just Me Again Down Here', 'justmeagaindownhere', 'ofl', 'Thin Pen'],
  ['Kalam', 'kalam', 'ofl', 'Indian Handwriting', ['latin', 'devanagari'], true],
  ['Kapakana', 'kapakana', 'ofl', 'Calligraphy'],
  ['Kaushan Script', 'kaushanscript', 'ofl', 'Bold Pen', undefined, true],
  ['Kavivanar', 'kavivanar', 'ofl', 'Indian Handwriting', ['latin', 'tamil']],
  ['Kings', 'kings', 'ofl', 'Calligraphy'],
  ['Klee One', 'kleeone', 'ofl', 'Neat Student', ['latin', 'cjk'], true],
  ['Kolker Brush', 'kolkerbrush', 'ofl', 'Bold Pen'],
  ['Kristi', 'kristi', 'ofl', 'Thin Pen'],
  ['La Belle Aurore', 'labelleaurore', 'ofl', 'Thin Pen'],
  ['Lakki Reddy', 'lakkireddy', 'ofl', 'Indian Handwriting', ['latin', 'telugu']],
  ['Lavishly Yours', 'lavishlyyours', 'ofl', 'Calligraphy'],
  ['League Script', 'leaguescript', 'ofl', 'Thin Pen'],
  ['Leckerli One', 'leckerlione', 'ofl', 'Bold Pen'],
  ['Licorice', 'licorice', 'ofl', 'Cursive'],
  ['Liu Jian Mao Cao', 'liujianmaocao', 'ofl', 'Calligraphy', ['latin', 'cjk']],
  ['Long Cang', 'longcang', 'ofl', 'Natural Handwriting', ['latin', 'cjk']],
  ['Loved by the King', 'lovedbytheking', 'ofl', 'Thin Pen'],
  ['Love Light', 'lovelight', 'ofl', 'Calligraphy'],
  ['Lovers Quarrel', 'loversquarrel', 'ofl', 'Calligraphy'],
  ['Lugrasimo', 'lugrasimo', 'ofl', 'Calligraphy'],
  ['Lumanosimo', 'lumanosimo', 'ofl', 'Natural Handwriting'],
  ['Luxurious Script', 'luxuriousscript', 'ofl', 'Calligraphy'],
  ['LXGW WenKai TC', 'lxgwwenkaitc', 'ofl', 'Neat Student', ['latin', 'cjk']],
  ['Mali', 'mali', 'ofl', 'Neat Student', ['latin', 'thai'], true],
  ['Mansalva', 'mansalva', 'ofl', 'Natural Handwriting'],
  ['Marck Script', 'marckscript', 'ofl', 'Cursive', undefined, true],
  ['Ma Shan Zheng', 'mashanzheng', 'ofl', 'Bold Pen', ['latin', 'cjk']],
  ['Mea Culpa', 'meaculpa', 'ofl', 'Calligraphy'],
  ['Meddon', 'meddon', 'ofl', 'Cursive'],
  ['Meie Script', 'meiescript', 'ofl', 'Calligraphy'],
  ['Meow Script', 'meowscript', 'ofl', 'Calligraphy'],
  ['Merienda', 'merienda', 'ofl', 'Rounded', undefined, true],
  // Apache License 2.0 (16 families)
  ['Calligraffitti', 'calligraffitti', 'apache', 'Calligraphy'],
  ['Coming Soon', 'comingsoon', 'apache', 'College Notes', undefined, true],
  ['Crafty Girls', 'craftygirls', 'apache', 'Rounded'],
  ['Homemade Apple', 'homemadeapple', 'apache', 'Natural Handwriting', undefined, true],
  ['Just Another Hand', 'justanotherhand', 'apache', 'Thin Pen'],
  ['Montez', 'montez', 'apache', 'Cursive'],
  ['Permanent Marker', 'permanentmarker', 'apache', 'Bold Pen', undefined, true],
  ['Rancho', 'rancho', 'apache', 'Bold Pen'],
  ['Redressed', 'redressed', 'apache', 'Cursive'],
  ['Rochester', 'rochester', 'apache', 'Calligraphy'],
  ['Rock Salt', 'rocksalt', 'apache', 'Bold Pen'],
  ['Satisfy', 'satisfy', 'apache', 'Cursive', undefined, true],
  ['Schoolbell', 'schoolbell', 'apache', 'Neat Student', undefined, true],
  ['Sunshiney', 'sunshiney', 'apache', 'Thin Pen'],
  ['Walter Turncoat', 'walterturncoat', 'apache', 'College Notes'],
  ['Yellowtail', 'yellowtail', 'apache', 'Bold Pen'],
];

const DEVANAGARI_SAMPLE = 'अ आ इ ई — प्रकाश संश्लेषण के मुख्य चरण।';
const LATIN_SAMPLE = 'Photosynthesis converts sunlight into chemical energy.';

function buildTags(family: string, primary: FontCategory, supportsDev: boolean): FontCategory[] {
  const tags = new Set<FontCategory>([primary]);
  if (supportsDev) tags.add('Indian Handwriting');
  if (family === 'Caveat' || family === 'Kalam' || family === 'Handlee' || family === 'Bad Script') {
    tags.add('College Notes');
    tags.add('Natural Handwriting');
  }
  if (family === 'Delius' || family === 'Mali' || family === 'Schoolbell' || family === 'Dekko') {
    tags.add('Neat Student');
  }
  return Array.from(tags);
}

export const GOOGLE_HANDWRITING_FONTS: ReadonlyArray<HandwritingFontMeta> =
  RAW_GOOGLE_HANDWRITING_FONTS.map(([family, slug, lic, cat, scripts, featured]) => {
    const repoPath = `${lic}/${slug}`;
    const license: FontLicense = lic === 'ofl' ? 'OFL-1.1' : 'Apache-2.0';
    const licenseUrl =
      lic === 'ofl'
        ? 'https://scripts.sil.org/OFL'
        : 'https://www.apache.org/licenses/LICENSE-2.0';
    const resolvedScripts: ScriptSupport[] = scripts ?? ['latin'];
    const supportsDevanagari = DEVANAGARI_VERIFIED_SET.has(family);
    const encodedFamily = encodeURIComponent(family).replace(/%20/g, '+');
    return {
      id: `gf:${slug}`,
      family,
      slug,
      repoPath,
      license,
      licenseUrl,
      category: cat,
      tags: buildTags(family, cat, supportsDevanagari),
      scripts: resolvedScripts,
      supportsDevanagari,
      isFeatured: Boolean(featured),
      sampleText: supportsDevanagari ? `${LATIN_SAMPLE} | ${DEVANAGARI_SAMPLE}` : LATIN_SAMPLE,
      googleFontsUrl: `https://fonts.google.com/specimen/${encodedFamily}`,
      githubDirUrl: `https://github.com/google/fonts/tree/main/${repoPath}`,
    };
  });

export const DEVANAGARI_FALLBACK_FAMILY = 'Kalam';
export const NOTO_DEVANAGARI_FALLBACK = 'Noto Sans Devanagari';

export function getFontByFamily(family: string): HandwritingFontMeta | undefined {
  const lower = family.trim().toLowerCase();
  return GOOGLE_HANDWRITING_FONTS.find((f) => f.family.toLowerCase() === lower);
}

export function buildGoogleFontsStylesheetUrl(family: string): string {
  const encoded = encodeURIComponent(family).replace(/%20/g, '+');
  // Request regular & bold when possible; Google Fonts gracefully serves closest weight for single-weight scripts
  return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
}

const loadedFontCache = new Map<string, Promise<boolean>>();
const readyFonts = new Set<string>();

export function isFontLoadedInMemory(family: string): boolean {
  return readyFonts.has(family);
}

/**
 * Dynamically loads a Google Fonts handwriting family once and caches it.
 * Safe to call in SSR / Node test environments (resolves false cleanly).
 */
export function loadGoogleFontFamily(family: string): Promise<boolean> {
  if (typeof document === 'undefined') return Promise.resolve(false);
  const clean = family.trim();
  if (!clean) return Promise.resolve(false);
  if (readyFonts.has(clean)) return Promise.resolve(true);

  const existing = loadedFontCache.get(clean);
  if (existing) return existing;

  const task = new Promise<boolean>((resolve) => {
    const linkId = `gf-hw-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    let link = document.getElementById(linkId) as HTMLLinkElement | null;
    const finish = async () => {
      try {
        if ('fonts' in document) {
          await document.fonts.load(`400 24px "${clean}"`);
          await document.fonts.load(`700 24px "${clean}"`);
        }
      } catch {
        // Proceed even if bold weight isn't explicitly defined
      }
      readyFonts.add(clean);
      resolve(true);
    };

    if (link) {
      void finish();
      return;
    }

    link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = buildGoogleFontsStylesheetUrl(clean);
    link.crossOrigin = 'anonymous';
    link.onload = () => {
      void finish();
    };
    link.onerror = () => {
      loadedFontCache.delete(clean);
      resolve(false);
    };
    document.head.appendChild(link);

    // Timeout safeguard so canvas rendering never hangs on blocked CDNs
    setTimeout(() => {
      if (!readyFonts.has(clean)) {
        resolve(false);
      }
    }, 4500);
  });

  loadedFontCache.set(clean, task);
  return task;
}

export function buildCanvasFontStack(
  primaryFamily: string,
  hasCustomFont = false,
  needsDevanagariFallback = false
): string {
  const safe = primaryFamily.replace(/"/g, '').trim() || 'Caveat';
  const meta = getFontByFamily(safe);
  const parts = [`"${safe}"`];
  if (needsDevanagariFallback && (hasCustomFont || !meta?.supportsDevanagari)) {
    parts.push(`"${DEVANAGARI_FALLBACK_FAMILY}"`);
    parts.push(`"${NOTO_DEVANAGARI_FALLBACK}"`);
  }
  parts.push('cursive', 'sans-serif');
  return parts.join(', ');
}

export function filterFonts(
  fonts: ReadonlyArray<HandwritingFontMeta>,
  query: string,
  category: FontCategory | 'All',
  hindiOnly: boolean
): HandwritingFontMeta[] {
  const q = query.trim().toLowerCase();
  return fonts.filter((f) => {
    if (hindiOnly && !f.supportsDevanagari) return false;
    if (category !== 'All' && f.category !== category && !f.tags.includes(category)) return false;
    if (!q) return true;
    return (
      f.family.toLowerCase().includes(q) ||
      f.category.toLowerCase().includes(q) ||
      f.license.toLowerCase().includes(q) ||
      f.scripts.some((s) => s.includes(q))
    );
  });
}

// LocalStorage persistence for Favorites & Recently Used (scoped per user UID)
function favKey(uid: string | null) {
  return `yourai_hw_fav_fonts_${uid || 'guest'}`;
}

function recentKey(uid: string | null) {
  return `yourai_hw_recent_fonts_${uid || 'guest'}`;
}

export function loadFavoriteFonts(uid: string | null): string[] {
  try {
    if (typeof localStorage === 'undefined') return ['Caveat', 'Kalam'];
    const raw = localStorage.getItem(favKey(uid));
    if (!raw) return ['Caveat', 'Kalam'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : ['Caveat', 'Kalam'];
  } catch {
    return ['Caveat', 'Kalam'];
  }
}

export function saveFavoriteFonts(uid: string | null, families: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(favKey(uid), JSON.stringify(Array.from(new Set(families)).slice(0, 60)));
  } catch {
    // ignore storage quota errors
  }
}

export function loadRecentFonts(uid: string | null): string[] {
  try {
    if (typeof localStorage === 'undefined') return ['Caveat', 'Kalam', 'Indie Flower', 'Delius'];
    const raw = localStorage.getItem(recentKey(uid));
    if (!raw) return ['Caveat', 'Kalam', 'Indie Flower', 'Delius'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 20) : [];
  } catch {
    return ['Caveat', 'Kalam'];
  }
}

export function pushRecentFont(uid: string | null, family: string): string[] {
  const prev = loadRecentFonts(uid).filter((f) => f !== family);
  const next = [family, ...prev].slice(0, 20);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(recentKey(uid), JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}
