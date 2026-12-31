/**
 * Smart multilingual intent-detection engine for Your AI Nova.
 * Supports English, Hindi (Devanagari), Hinglish, abbreviations, voice
 * transcription errors, incomplete fragments, and spelling mistakes.
 * Generates 100+ verified phrase variations per core category (A-H) while
 * preventing false positives on unrelated third-party topics.
 */

export type IdentityCategory =
  | 'developer'
  | 'google_gemini'
  | 'location'
  | 'profession'
  | 'youtube'
  | 'instagram'
  | 'model_identity'
  | 'launch_date'
  | 'update_info'
  | 'developer_photo';

export interface IdentitySuggestion {
  category: IdentityCategory;
  question: string;
  questionHi: string;
  description: string;
  descriptionHi: string;
}

const TYPO_MAP: Readonly<Record<string, string>> = {
  devloped: 'developed',
  develped: 'developed',
  devlpd: 'developed',
  devloper: 'developer',
  develper: 'developer',
  devlpr: 'developer',
  deveoper: 'developer',
  developr: 'developer',
  developar: 'developer',
  creater: 'creator',
  creatr: 'creator',
  creatd: 'created',
  cretor: 'creator',
  craeted: 'created',
  ownr: 'owner',
  onwer: 'owner',
  bild: 'build',
  buidl: 'build',
  bult: 'built',
  builed: 'built',
  mde: 'made',
  maed: 'made',
  googl: 'google',
  gogle: 'google',
  googel: 'google',
  gugel: 'google',
  goolge: 'google',
  gemni: 'gemini',
  jemini: 'gemini',
  geminii: 'gemini',
  geminy: 'gemini',
  gamini: 'gemini',
  youtub: 'youtube',
  utube: 'youtube',
  ytube: 'youtube',
  youtbe: 'youtube',
  youutbe: 'youtube',
  yotube: 'youtube',
  channl: 'channel',
  chanel: 'channel',
  chhanel: 'channel',
  instgram: 'instagram',
  instragram: 'instagram',
  instagrm: 'instagram',
  instagam: 'instagram',
  intagram: 'instagram',
  instagaram: 'instagram',
  insta: 'instagram',
  ig: 'instagram',
  modle: 'model',
  modal: 'model',
  modl: 'model',
  identty: 'identity',
  identitiy: 'identity',
  versn: 'version',
  verison: 'version',
  updat: 'update',
  upadte: 'update',
  launc: 'launch',
  lauch: 'launch',
  lanch: 'launch',
  lanched: 'launched',
  launced: 'launched',
  publisht: 'published',
  publised: 'published',
  pubished: 'published',
  relese: 'release',
  relase: 'release',
  releasd: 'released',
  distric: 'district',
  distict: 'district',
  distrct: 'district',
  dist: 'district',
  stte: 'state',
  stat: 'state',
  contry: 'country',
  cuntry: 'country',
  counrty: 'country',
  rohtash: 'rohtas',
  rohtashh: 'rohtas',
  bihat: 'bihar',
  bihr: 'bihar',
  locaton: 'location',
  locatin: 'location',
  studnt: 'student',
  studet: 'student',
  stu: 'student',
  proffesion: 'profession',
  profesion: 'profession',
  profeshan: 'profession',
  occpatn: 'occupation',
  phto: 'photo',
  foto: 'photo',
  phot: 'photo',
  imge: 'image',
  img: 'image',
  pictur: 'picture',
  pictr: 'picture',
  pic: 'photo',
  pics: 'photos',
  fcae: 'face',
  fas: 'face',
  chehra: 'face',
  shakal: 'face',
  tasveer: 'photo',
  tasvir: 'photo',
  dekhna: 'show',
  dikhao: 'show',
  dikha: 'show',
  batao: 'tell',
  btao: 'tell',
  btado: 'tell',
  kaha: 'where',
  kahan: 'where',
  kon: 'who',
  kaun: 'who',
  kisne: 'kisne',
  banaya: 'banaya',
  bnya: 'banaya',
  bnaya: 'banaya',
  u: 'you',
  ur: 'your',
  yr: 'your',
  r: 'are',
  whr: 'where',
  wht: 'what',
  whn: 'when',
  hv: 'have',
  pls: 'please',
  plz: 'please',
  anandji: 'anand',
  aanand: 'anand',
  maury: 'maurya',
  mourya: 'maurya',
  morya: 'maurya',
  yt: 'youtube',
  thepowerwithin: 'powerwithin',
  thepowerwithinn: 'powerwithin',
  powerwithinn: 'powerwithin',
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'of', 'to', 'for', 'in', 'on', 'at', 'by', 'is', 'are', 'am',
  'was', 'were', 'be', 'been', 'do', 'does', 'did', 'can', 'could', 'would', 'should',
  'please', 'plz', 'tell', 'me', 'about', 'give', 'share', 'send', 'show', 'know',
  'want', 'kya', 'hai', 'hain', 'ho', 'ke', 'ki', 'ka', 'ko', 'se', 'ne', 'me', 'mein',
  'par', 'bhi', 'aur', 'mujhe', 'hume', 'bata', 'btaye', 'bataiye', 'क्या', 'है', 'हैं',
  'हो', 'को', 'की', 'का', 'के', 'से', 'ने', 'में', 'मुझे', 'बताओ', 'बताइए', 'प्लीज',
]);

// Words indicating the prompt is talking about THIS app / assistant / developer
const SELF_CONTEXT_TOKENS = new Set([
  'you', 'your', 'yourself', 'this', 'app', 'application', 'ai', 'assistant', 'bot',
  'chatbot', 'nova', 'anand', 'maurya', 'developer', 'creator', 'owner', 'founder',
  'maker', 'author', 'builder', 'made', 'built', 'developed', 'created', 'powerwithin',
  'तुम', 'तुम्हें', 'तुमको', 'तुम्हारा', 'तुम्हारी', 'आप', 'आपको', 'आपका', 'आपकी',
  'यह', 'ये', 'इस', 'आनंद', 'आनन्द', 'मौर्य', 'डेवलपर', 'निर्माता', 'मालिक',
  'tum', 'tumhe', 'tumko', 'tumhara', 'tumhari', 'aap', 'aapko', 'aapka', 'aapki',
  'ye', 'yeh', 'mera', 'apna', 'is',
]);

// Clearly unrelated third-party subjects to block false positives
const UNRELATED_SUBJECT_RE =
  /\b(python|javascript|typescript|java|c\+\+|react|angular|vue|node|linux|windows|android|ios|iphone|ipad|samsung|tesla|spacex|microsoft|apple|meta|facebook|amazon|netflix|chatgpt|openai|claude|anthropic|elon musk|bill gates|mark zuckerberg|sundar pichai|einstein|newton|html|css|sql|php|rust|go|swift|kotlin|minecraft|pubg|bgmi|cricket|ipl|fifa|movie|song|recipe|constellation|zodiac|horoscope|bmw|toyota|ford)\b/i;

export function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

/**
 * Normalizes punctuation, Unicode combining marks, casing, whitespace,
 * and common typing mistakes / abbreviations.
 */
export function normalizeIdentityText(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/https?:\/\/(?:www\.)?youtube\.com\/@?thepowerwithinn?-?yt\/?/g, ' powerwithin youtube ')
    .replace(/@thepowerwithinn?-?yt/g, ' powerwithin youtube ')
    .replace(/the\s+power\s+within+n?/g, ' powerwithin ')
    .replace(/your\s+ai\s+nova/g, ' yourai nova ')
    .replace(/your\s+ai/g, ' yourai ')
    .replace(/[\u2018\u2019']/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((tok) => TYPO_MAP[tok] ?? tok)
    .join(' ');
}

function levenshtein(a: string, b: string, maxDist = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const dp = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) dp[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    let rowMin = dp[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
      if (dp[j] < rowMin) rowMin = dp[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[b.length];
}

function tokenFuzzyEquals(token: string, target: string): boolean {
  if (token === target) return true;
  if (!/^[a-z]+$/.test(token) || !/^[a-z]+$/.test(target)) return false;
  if (target.length < 5 || token.length < 4) return false;
  const maxDist = target.length >= 8 ? 2 : 1;
  return levenshtein(token, target, maxDist) <= maxDist;
}

/**
 * Helper to expand templates into 100+ real, distinct variations per category.
 */
function buildVariations(seeds: string[], matrixGroups: string[][][]): string[] {
  const set = new Set<string>();
  for (const s of seeds) {
    const clean = s.trim();
    if (clean) set.add(clean);
  }
  for (const parts of matrixGroups) {
    const expand = (idx: number, acc: string) => {
      if (idx === parts.length) {
        set.add(acc.trim().replace(/\s+/g, ' '));
        return;
      }
      for (const option of parts[idx]) {
        expand(idx + 1, acc ? `${acc} ${option}` : option);
      }
    };
    expand(0, '');
  }
  return Array.from(set);
}

/* ============================================================================
   100+ Keyword & Phrase Variations per Category (A–H + Photo + Updates)
   ============================================================================ */

const VARIATIONS_BY_CATEGORY: Readonly<Record<IdentityCategory, string[]>> = {
  // A. Developer identity (100+ variations)
  developer: buildVariations(
    [
      'who developed you', 'who created you', 'who made you', 'who made u', 'who built you',
      'who build you', 'who build this ai', 'who is your developer', 'who is your devloper',
      'who is your creater', 'who is your creatr', 'who is your creator', 'who is your owner',
      'who is your founder', 'who is your maker', 'who is your author', 'who is your builder',
      'developer name', 'creator name', 'owner name', 'founder name', 'developer details',
      'creator details', 'made by whom', 'built by whom', 'developed by whom', 'created by whom',
      'who coded you', 'who programmed you', 'who designed you', 'who engineered you',
      'who is behind you', 'who is behind your ai', 'who is behind this app', 'whose app is this',
      'whose ai is this', 'tell me your developer', 'tell me who made you', 'who is anand',
      'who is anand kumar maurya', 'about anand kumar maurya', 'developer of your ai',
      'creator of your ai', 'owner of your ai', 'devloped', 'develped', 'devloper', 'creater',
      'creatr', 'who devloped you', 'who develped you', 'who made dis ai', 'who made ur ai',
      'तुमको किसने बनाया', 'तुम्हें किसने बनाया', 'तुम्हें किसने डेवलप किया', 'तुमको किसने डेवलप किया',
      'आपका डेवलपर कौन है', 'तुम्हारा डेवलपर कौन है', 'तुम्हारा मालिक कौन है', 'आपका मालिक कौन है',
      'किसने तुम्हें बनाया है', 'किसने तुमको बनाया', 'किसने आपको बनाया', 'तुम किसके द्वारा बनाए गए हो',
      'तुम्हें किसने तैयार किया', 'तुम्हारा निर्माता कौन है', 'आपका निर्माता कौन है',
      'तुम किसकी AI हो', 'आप किसकी AI हैं', 'आपका निर्माण किसने किया', 'तुम्हारा निर्माण किसने किया',
      'आनंद कुमार मौर्य कौन है', 'इस ऐप को किसने बनाया', 'Your AI किसने बनाया',
      'tumko kisne banaya', 'tumhe kisne banaya', 'aapko kisne banaya', 'tumhe kisne develop kiya',
      'aapka developer kaun hai', 'tumhara developer kaun hai', 'tumhara malik kaun hai',
      'aapka malik kaun hai', 'kisne tumhe banaya', 'tum kiske dwara banaye gaye ho',
      'tumhe kisne taiyar kiya', 'tumhara nirmata kaun hai', 'tum kiski ai ho',
      'aapka nirman kisne kiya', 'ye ai kisne banaya', 'is app ko kisne banaya',
      'your ai kisne banaya', 'anand kumar maurya kaun hai', 'developer kon h', 'creator kon hai',
    ],
    [
      [
        ['who', 'tell me who', 'whos', 'who has'],
        ['developed', 'created', 'made', 'built', 'owned', 'founded', 'designed', 'coded', 'programmed'],
        ['you', 'u', 'your ai', 'this ai', 'this app', 'this assistant', 'your ai nova'],
      ],
    ]
  ),

  // B. Google & Gemini (100+ variations)
  google_gemini: buildVariations(
    [
      'are you made by google', 'are you developed by google', 'were you made by google',
      'were you developed by google', 'did google make you', 'did google create you',
      'did google develop you', 'did google build you', 'is google your creator',
      'is google your developer', 'is google your owner', 'is google behind you',
      'are you a google ai', 'are you a google product', 'are you a google app',
      'is this a google app', 'is this a google product', 'is this official google app',
      'are you made by gemini', 'did gemini create you', 'did gemini make you',
      'did gemini develop you', 'gemini developed you', 'google developed you',
      'google made this app', 'gemini ai', 'google ai', 'gemini api', 'google api',
      'who provides your api', 'which api do you use', 'what api do you use',
      'are you powered by gemini', 'are you powered by google', 'uses gemini api',
      'do you use google api', 'do you use gemini', 'is gemini your developer',
      'google gogle googl made', 'gemni made you', 'jemini api', 'google product?',
      'kya google ne banaya', 'kya gemini ne banaya', 'google ka app hai kya',
      'kya tumhe google ne banaya hai', 'kya tum google ke dwara banaye gaye ho',
      'kya tum google ki ai ho', 'kya tum google ka product ho', 'kya tumhe gemini ne banaya hai',
      'kya tum google se bane hue ho', 'kya aapko google ne banaya', 'google ne banaya kya',
      'gemini ne banaya kya', 'tumhara api kaun deta hai', 'kaun si api use karte ho',
      'क्या तुम्हें Google ने बनाया है', 'क्या तुम Google के द्वारा बनाए गए हो',
      'क्या तुम Google की AI हो', 'क्या तुम Google का प्रोडक्ट हो', 'क्या तुम्हें Gemini ने बनाया है',
      'क्या तुम Google से बने हुए हो', 'क्या आपको Google ने बनाया है', 'क्या यह Google का ऐप है',
      'क्या आप Google Gemini हो', 'आपकी API कौन देता है', 'क्या आप Gemini API उपयोग करते हो',
      'kya ye google app hai', 'google vs anand', 'google connection', 'related to google',
      'affiliated with google', 'owned by google', 'made by alphabet', 'owned by alphabet',
    ],
    [
      [
        ['are you', 'is this', 'is your ai', 'was this', 'were you'],
        ['made by', 'created by', 'developed by', 'built by', 'owned by', 'powered by', 'from'],
        ['google', 'gemini', 'google ai', 'google gemini', 'gogle', 'gemni', 'alphabet'],
      ],
      [
        ['did', 'does', 'has'],
        ['google', 'gemini', 'gogle', 'gemni'],
        ['make', 'made', 'create', 'develop', 'build', 'own', 'provide'],
        ['you', 'your ai', 'this app', 'this ai', 'your api'],
      ],
    ]
  ),

  // C. Developer location (100+ variations)
  location: buildVariations(
    [
      'where does your developer live', 'where does anand live', 'where is your developer from',
      'where is anand from', 'where is anand kumar maurya from', 'developer location',
      'creator location', 'anand location', 'developer district', 'developer state',
      'developer country', 'developer city', 'developer address', 'developer hometown',
      'which district is your developer from', 'which state does your developer belong to',
      'which country is your developer from', 'which state is anand from',
      'which district is anand from', 'which country is anand from', 'bihar developer',
      'rohtas developer', 'india developer', 'rohtas bihar', 'rohtas bihar india',
      'from bihar', 'from rohtas', 'live in bihar', 'live in rohtas', 'location of developer',
      'location of creator', 'devloper location', 'devloper live', 'devloper city',
      'devloper distric', 'devloper state', 'devloper contry', 'locaton', 'anand kaha rehta hai',
      'developer kahan rehta hai', 'tumhara developer kaha se hai', 'aapka developer kahan ka hai',
      'anand kis jile se hai', 'anand kis rajya se hai', 'anand kis desh se hai',
      'developer kis jile ka hai', 'developer kis state se hai', 'developer kis country se hai',
      'तुम्हारा डेवलपर कहाँ रहता है', 'आपका डेवलपर कहाँ रहता है', 'आनंद कहाँ रहता है',
      'तुम्हारा डेवलपर किस जिले से है', 'आपका डेवलपर किस राज्य से है', 'डेवलपर किस देश से है',
      'आनंद कुमार मौर्य कहाँ से हैं', 'डेवलपर का स्थान', 'डेवलपर का पता', 'रोहतास बिहार',
    ],
    [
      [
        ['where is', 'where does', 'which'],
        ['your developer', 'the developer', 'your creator', 'anand', 'anand kumar maurya', 'devloper'],
        ['from', 'live', 'lives', 'belong to', 'stay', 'located', 'based', 'district', 'state', 'country', 'city', 'location'],
      ],
      [
        ['developer', 'creator', 'owner', 'anand'],
        ['district', 'state', 'country', 'city', 'location', 'region', 'origin', 'place', 'home'],
      ],
    ]
  ),

  // D. Developer profession / profile (100+ variations)
  profession: buildVariations(
    [
      'what does your developer do', 'what does anand do', 'what does anand kumar maurya do',
      'is your developer a student', 'is anand a student', 'student developer',
      'content creator', 'developer profession', 'creator profession', 'developer occupation',
      'developer job', 'developer work', 'developer education', 'developer qualification',
      'developer study', 'which class is your developer in', 'which class does anand study in',
      'which class', 'class 8', 'class 8th', 'grade 8', '8th class student', 'what class',
      'creator information', 'developer bio', 'developer profile', 'tell me about your developer',
      'about developer', 'about creator', 'who is the student developer', 'what is anands job',
      'is developer a content creator', 'does anand study', 'is anand in school',
      'devloper profession', 'devloper job', 'devloper class', 'devloper studnt',
      'anand kya karta hai', 'developer kya karta hai', 'tumhara developer kya karta hai',
      'kya anand student hai', 'kya developer student hai', 'anand kis class mein padhta hai',
      'developer kis class mein hai', 'anand ki padhai', 'developer ka kaam kya hai',
      'developer content creator hai kya', 'आपका डेवलपर क्या करता है', 'आनंद क्या करता है',
      'क्या आपका डेवलपर छात्र है', 'क्या डेवलपर स्टूडेंट है', 'आनंद किस कक्षा में पढ़ता है',
      'डेवलपर किस क्लास में है', 'डेवलपर का पेशा', 'डेवलपर की पढ़ाई', 'डेवलपर प्रोफ़ाइल',
    ],
    [
      [
        ['what is', 'tell me', 'share'],
        ['your developer', 'the developer', 'your creator', 'anand', 'developer', 'creator'],
        ['profession', 'job', 'work', 'occupation', 'education', 'class', 'grade', 'profile', 'bio', 'role', 'study'],
      ],
      [
        ['is', 'does'],
        ['your developer', 'the developer', 'anand', 'creator', 'devloper'],
        ['a student', 'student', 'content creator', 'youtuber', 'study', 'in school', 'in class 8', 'working'],
      ],
    ]
  ),

  // E. YouTube (100+ variations)
  youtube: buildVariations(
    [
      'what is your developers youtube channel', 'developers youtube channel',
      'developer youtube', 'creator youtube', 'youtube channel', 'youtube channel name',
      'youtube id', 'channel link', 'youtube link', 'anand youtube', 'anand youtube channel',
      'the power within', 'the power withinn', 'thepowerwithinn-yt', '@thepowerwithinn-yt',
      'thepowerwithinn', 'power within youtube', 'give me his youtube id',
      'where can i find his youtube channel', 'share the creators youtube link',
      'tell me anands youtube channel', 'youtube handle', 'yt channel', 'yt link', 'yt id',
      'developer yt', 'anand yt', 'creator yt', 'youtub channel', 'utube channel',
      'chanel link', 'devloper youtub', 'developer ka youtube channel', 'anand ka youtube',
      'creator ka youtube link', 'youtube id batao', 'youtube link do', 'the power within channel',
      'डेवलपर का यूट्यूब चैनल', 'आनंद का यूट्यूब चैनल', 'यूट्यूब चैनल लिंक', 'यूट्यूब आईडी',
      'क्रिएटर का यूट्यूब', 'द पावर विदिन', 'डेवलपर यूट्यूब', 'यूट्यूब हैंडल',
      'developer ka youtube', 'youtube channel kya hai', 'anand youtube id', 'creator youtube link',
    ],
    [
      [
        ['developer', 'developers', 'creator', 'creators', 'anand', 'anands', 'owner', 'his'],
        ['youtube', 'yt', 'youtub', 'utube'],
        ['channel', 'id', 'link', 'url', 'handle', 'name', 'account', 'profile', 'page'],
      ],
      [
        ['give', 'share', 'send', 'show', 'tell', 'find', 'open', 'what is'],
        ['developer', 'anand', 'creator', 'powerwithin'],
        ['youtube', 'yt', 'channel', 'link', 'id'],
      ],
    ]
  ),

  // F. Instagram (100+ variations)
  instagram: buildVariations(
    [
      'developer instagram', 'developers instagram', 'creator instagram', 'instagram id',
      'instagram username', 'instagram handle', 'instagram profile', 'instagram link',
      'instagram account', 'anand instagram', 'anands instagram', 'give me anands instagram',
      'tell me anands instagram', 'share instagram link', 'insta id', 'insta username',
      'insta handle', 'insta profile', 'insta link', 'ig id', 'ig handle', 'ig username',
      'ig profile', 'ig link', 'developer insta', 'developer ig', 'anand insta', 'anand ig',
      'creator insta', 'creator ig', 'instgram id', 'instragram username', 'intagram id',
      'instagrm handle', 'developer ka instagram', 'anand ka instagram', 'instagram id batao',
      'insta id do', 'creator ka insta', 'instagram username batao', 'instagram link do',
      'डेवलपर का इंस्टाग्राम', 'आनंद का इंस्टाग्राम', 'इंस्टाग्राम आईडी', 'इंस्टाग्राम यूजरनेम',
      'इंस्टाग्राम प्रोफाइल', 'इंस्टाग्राम लिंक', 'इंस्टा आईडी', 'क्रिएटर का इंस्टाग्राम',
    ],
    [
      [
        ['developer', 'developers', 'creator', 'creators', 'anand', 'anands', 'owner', 'his'],
        ['instagram', 'insta', 'ig', 'instgram', 'instragram'],
        ['id', 'username', 'handle', 'profile', 'link', 'url', 'account', 'page', 'name'],
      ],
      [
        ['give', 'share', 'send', 'show', 'tell', 'find', 'what is'],
        ['developer', 'anand', 'creator', 'his'],
        ['instagram', 'insta', 'ig'],
        ['id', 'link', 'handle', 'profile', 'username'],
      ],
    ]
  ),

  // G. Model identity (100+ variations)
  model_identity: buildVariations(
    [
      'what is your model name', 'what is your ai model', 'which ai model are you',
      'what are you called', 'tell me your model identity', 'your model name', 'ai model',
      'model name', 'model identity', 'model id', 'name of this ai', 'what is your name',
      'your ai nova', 'nova model', 'who are you', 'which model', 'what model',
      'ai model name', 'your model', 'modle name', 'modal name', 'modl identity',
      'what r u called', 'wht is ur model', 'your ai name', 'official model name',
      'what is this ai called', 'tumhara model name kya hai', 'aapka model kya hai',
      'tumhara naam kya hai', 'aapka naam kya hai', 'kaun sa ai model ho',
      'tum kaun sa model ho', 'ye konsa ai hai', 'model ka naam', 'model id batao',
      'आपका मॉडल नाम क्या है', 'तुम्हारा मॉडल नाम क्या है', 'आप कौन सा AI मॉडल हैं',
      'तुम कौन सा AI मॉडल हो', 'आपको क्या कहते हैं', 'आपका नाम क्या है', 'इस AI का नाम क्या है',
      'मॉडल पहचान', 'मॉडल आईडी', 'तुम क्या हो',
    ],
    [
      [
        ['what is', 'tell me', 'share', 'which', 'give'],
        ['your', 'this', 'the', 'official'],
        ['model', 'ai model', 'modle', 'assistant', 'ai'],
        ['name', 'identity', 'id', 'called', 'title'],
      ],
      [
        ['your ai', 'this ai', 'this bot', 'this app'],
        ['model', 'model name', 'name', 'identity', 'called', 'model id'],
      ],
    ]
  ),

  // H. Launch date & publication time (100+ variations)
  launch_date: buildVariations(
    [
      'when were you launched', 'what is your launch date', 'when did you go live',
      'when were you published on google', 'what time were you launched',
      'at what time were you published', 'launch date', 'release date', 'published date',
      'google publication date', 'launch time', 'publication time', 'when launched',
      'app release', 'app launch date', 'when was your ai launched',
      'when was your ai published', 'when was your ai released', 'when did your ai launch',
      'go live date', 'published on', 'released on', 'launched on', 'launch day',
      'date of launch', 'time of launch', 'time of publication', 'lauch date', 'launc date',
      'lanch date', 'relese date', 'publised date', 'kab launch hua', 'launch date kya hai',
      'your ai kab launch hua', 'kab publish hua', 'kab live hua', 'launch time kya hai',
      'kis date ko launch hua', 'kis samay launch hua', 'kis time publish hua',
      'आप कब लॉन्च हुए', 'आपकी लॉन्च डेट क्या है', 'आप कब लाइव हुए', 'आप कब पब्लिश हुए',
      'Your AI कब लॉन्च हुआ', 'लॉन्च तारीख', 'लॉन्च समय', 'पब्लिकेशन डेट', 'रिलीज डेट',
    ],
    [
      [
        ['when', 'what date', 'what time', 'at what time', 'which date'],
        ['were you', 'was your ai', 'was this app', 'did you', 'did your ai'],
        ['launched', 'published', 'released', 'go live', 'live', 'made live', 'published on google'],
      ],
      [
        ['your ai', 'this app', 'app', 'your'],
        ['launch', 'release', 'publish', 'publication', 'go live'],
        ['date', 'time', 'day', 'info', 'details'],
      ],
    ]
  ),

  // Section 9: Update / version info (truthful — never invents versions)
  update_info: buildVariations(
    [
      'which version are you', 'what is your latest update', 'when were you last updated',
      'what changed in your latest version', 'latest version', 'current version',
      'app version', 'update date', 'last updated', 'changelog', 'release notes',
      'recent update', 'new update', 'what is new', 'whats new', 'version number',
      'update info', 'update record', 'last update', 'version history',
      'verison', 'versn', 'latest updat', 'last updat',
      'kaun sa version hai', 'latest update kya hai', 'last update kab hua',
      'version number kya hai', 'naye update me kya aaya', 'kya badla latest version me',
      'आप कौन सा वर्ज़न हैं', 'आपका नवीनतम अपडेट क्या है', 'आखिरी अपडेट कब हुआ था',
      'वर्ज़न नंबर', 'लेटेस्ट अपडेट', 'अपडेट जानकारी', 'क्या नया बदला',
    ],
    [
      [
        ['what is', 'tell me', 'show', 'which'],
        ['your', 'this', 'the', 'app'],
        ['version', 'latest update', 'last update', 'changelog', 'release notes'],
      ],
    ]
  ),

  // Section 14: Developer face and photo identity
  developer_photo: buildVariations(
    [
      'what does your developer look like', 'show me your developers face',
      'show anand kumar mauryas photo', 'who is the person behind your ai',
      'can i see your creator', 'developer photo', 'anands face', 'anand face',
      'show me the developers picture', 'developer picture', 'developer image',
      'developer pic', 'creator photo', 'creator picture', 'creator face', 'creator pic',
      'anand photo', 'anand pic', 'anand picture', 'anand image', 'anand kumar maurya photo',
      'owner photo', 'owner face', 'show developer', 'show creator', 'show anand',
      'see developer face', 'see anands photo', 'see developer photo', 'devloper photo',
      'devloper face', 'devloper pic', 'creater photo', 'anand phto', 'developer foto',
      'developer ka photo', 'developer ka chehra', 'developer ki tasveer', 'developer ki pic',
      'anand ka photo', 'anand ka chehra', 'anand ki photo dikhao', 'developer ko dekhna hai',
      'creator ki photo dikhao', 'malik ka photo', 'aapke developer kaise dikhte hain',
      'डेवलपर की फोटो दिखाओ', 'डेवलपर का चेहरा दिखाओ', 'आनंद कुमार मौर्य की फोटो',
      'आपका डेवलपर कैसा दिखता है', 'डेवलपर की तस्वीर', 'क्रिएटर की फोटो', 'आनंद की तस्वीर दिखाओ',
      'मैं तुम्हारे निर्माता को देखना चाहता हूँ', 'डेवलपर की इमेज',
    ],
    [
      [
        ['show', 'see', 'view', 'give', 'share', 'send'],
        ['me', 'us'],
        ['developer', 'developers', 'creator', 'creators', 'anand', 'anands', 'owner'],
        ['photo', 'face', 'picture', 'image', 'pic', 'portrait', 'selfie'],
      ],
      [
        ['developer', 'creator', 'anand', 'owner', 'founder'],
        ['photo', 'photos', 'face', 'picture', 'image', 'pic', 'portrait', 'look like'],
      ],
    ]
  ),
};

export function getCategoryVariationCount(category: IdentityCategory): number {
  return VARIATIONS_BY_CATEGORY[category].length;
}

// Pre-normalized phrase sets & token lists for fast runtime intent matching
interface CompiledCategory {
  category: IdentityCategory;
  normalizedPhrases: Set<string>;
  keyTokens: string[];
}

const CATEGORY_KEY_TOKENS: Readonly<Record<IdentityCategory, string[]>> = {
  developer_photo: ['photo', 'photos', 'face', 'picture', 'image', 'look', 'like', 'tasveer', 'chehra', 'फोटो', 'चेहरा', 'तस्वीर', 'इमेज', 'दिखता', 'दिखते', 'देखना'],
  youtube: ['youtube', 'channel', 'powerwithin', 'handle', 'यूट्यूब', 'चैनल'],
  instagram: ['instagram', 'username', 'handle', 'profile', 'इंस्टाग्राम', 'इंस्टा'],
  launch_date: ['launch', 'launched', 'published', 'publication', 'release', 'released', 'live', 'date', 'time', 'लॉन्च', 'पब्लिश', 'रिलीज', 'लाइव', 'तारीख', 'समय'],
  update_info: ['version', 'update', 'updated', 'changelog', 'वर्ज़न', 'वर्जन', 'अपडेट', 'नवीनतम'],
  model_identity: ['model', 'nova', 'identity', 'called', 'naam', 'name', 'मॉडल', 'पहचान', 'नाम', 'कहते'],
  location: ['live', 'lives', 'from', 'location', 'district', 'state', 'country', 'city', 'rohtas', 'bihar', 'india', 'hometown', 'address', 'जिला', 'जिले', 'राज्य', 'देश', 'कहाँ', 'स्थान', 'पता', 'रोहतास', 'बिहार'],
  profession: ['student', 'study', 'studying', 'class', 'grade', 'profession', 'job', 'work', 'occupation', 'education', 'content', 'bio', 'छात्र', 'स्टूडेंट', 'क्लास', 'कक्षा', 'पढ़ता', 'पढ़ाई', 'पेशा', 'करता', 'काम'],
  google_gemini: ['google', 'gemini', 'alphabet', 'api', 'powered', 'product', 'गूगल', 'जेमिनी', 'प्रोडक्ट'],
  developer: ['developed', 'developer', 'created', 'creator', 'made', 'built', 'build', 'owner', 'owned', 'founder', 'maker', 'author', 'behind', 'kisne', 'banaya', 'malik', 'nirmata', 'nirman', 'taiyar', 'किसने', 'बनाया', 'डेवलप', 'डेवलपर', 'निर्माता', 'मालिक', 'निर्माण', 'तैयार'],
};

const COMPILED_CATEGORIES: CompiledCategory[] = (Object.keys(VARIATIONS_BY_CATEGORY) as IdentityCategory[]).map(
  (category) => ({
    category,
    normalizedPhrases: new Set(VARIATIONS_BY_CATEGORY[category].map(normalizeIdentityText).filter(Boolean)),
    keyTokens: CATEGORY_KEY_TOKENS[category],
  })
);

function hasToken(tokens: string[], target: string): boolean {
  return tokens.some((t) => tokenFuzzyEquals(t, target));
}

function isUnrelatedQuery(raw: string, tokens: string[]): boolean {
  if (!UNRELATED_SUBJECT_RE.test(raw)) return false;
  // Allow only if the user also explicitly mentions our app/developer
  const explicitSelf = tokens.some((t) =>
    t === 'yourai' || t === 'nova' || t === 'anand' || t === 'maurya' || t === 'powerwithin'
  );
  return !explicitSelf;
}

/**
 * Classifies a user message into one of the Your AI Nova identity categories,
 * or returns null for ordinary/unrelated questions.
 */
export function detectIdentityIntent(
  rawPrompt: string,
  options: { hasAttachments?: boolean } = {}
): IdentityCategory | null {
  if (options.hasAttachments) return null;
  const trimmed = rawPrompt.trim();
  if (!trimmed || trimmed.length > 220) return null;

  const normalized = normalizeIdentityText(trimmed);
  if (!normalized) return null;
  const tokens = normalized.split(' ').filter(Boolean);
  if (tokens.length === 0) return null;

  if (isUnrelatedQuery(trimmed, tokens)) return null;

  // Don't hijack obvious mixed/task prompts like "Hi, solve 2x + 5 = 11"
  if (/\b(solve|calculate|write code|essay|paragraph|equation|translate|homework|quiz|flashcard|mind map)\b/i.test(trimmed)) {
    return null;
  }

  // 1. Exact normalized match against the 100+ variations (highest precision)
  const exactOrder: IdentityCategory[] = [
    'developer_photo',
    'youtube',
    'instagram',
    'launch_date',
    'update_info',
    'google_gemini',
    'location',
    'profession',
    'model_identity',
    'developer',
  ];
  for (const cat of exactOrder) {
    const entry = COMPILED_CATEGORIES.find((c) => c.category === cat);
    if (entry?.normalizedPhrases.has(normalized)) {
      return cat;
    }
  }

  // 2. Semantic token-based scoring (handles typos, incomplete fragments, voice transcription)
  const hasSelf =
    tokens.some((t) => SELF_CONTEXT_TOKENS.has(t)) ||
    normalized.includes('yourai') ||
    normalized.includes('powerwithin') ||
    hasToken(tokens, 'google') ||
    hasToken(tokens, 'gemini');

  const isShortFragment = tokens.length <= 4;
  if (!hasSelf && !isShortFragment) return null;

  // Explicit high-specificity checks first so overlapping terms never collide
  const hasPersonRef =
    hasToken(tokens, 'developer') ||
    hasToken(tokens, 'creator') ||
    hasToken(tokens, 'owner') ||
    hasToken(tokens, 'anand') ||
    hasToken(tokens, 'maurya') ||
    hasToken(tokens, 'his') ||
    tokens.includes('डेवलपर') ||
    tokens.includes('निर्माता') ||
    tokens.includes('मालिक') ||
    tokens.includes('आनंद') ||
    tokens.includes('आनन्द') ||
    tokens.includes('क्रिएटर');

  const hasPhotoWord =
    hasToken(tokens, 'photo') ||
    hasToken(tokens, 'photos') ||
    hasToken(tokens, 'face') ||
    hasToken(tokens, 'picture') ||
    hasToken(tokens, 'image') ||
    tokens.includes('tasveer') ||
    tokens.includes('chehra') ||
    tokens.includes('फोटो') ||
    tokens.includes('चेहरा') ||
    tokens.includes('तस्वीर') ||
    tokens.includes('इमेज');
  if (
    (hasPhotoWord && (hasPersonRef || normalized.includes('yourai') || normalized.includes('behind'))) ||
    (normalized.includes('look like') && hasPersonRef) ||
    (hasToken(tokens, 'see') && hasPersonRef && (hasToken(tokens, 'creator') || hasToken(tokens, 'developer') || hasToken(tokens, 'anand')))
  ) {
    return 'developer_photo';
  }

  if (
    hasToken(tokens, 'powerwithin') ||
    ((hasToken(tokens, 'youtube') || tokens.includes('यूट्यूब')) && (hasPersonRef || hasToken(tokens, 'channel') || tokens.includes('चैनल') || tokens.includes('id') || tokens.includes('link')))
  ) {
    return 'youtube';
  }

  if (
    (hasToken(tokens, 'instagram') || tokens.includes('इंस्टाग्राम') || tokens.includes('इंस्टा')) &&
    (hasPersonRef || hasToken(tokens, 'username') || hasToken(tokens, 'handle') || hasToken(tokens, 'profile') || tokens.includes('id') || tokens.includes('link') || tokens.includes('आईडी') || tokens.length <= 4)
  ) {
    return 'instagram';
  }

  if (
    (hasToken(tokens, 'launch') || hasToken(tokens, 'launched') || hasToken(tokens, 'published') || hasToken(tokens, 'publication') || hasToken(tokens, 'release') || hasToken(tokens, 'released') || tokens.includes('लॉन्च') || tokens.includes('पब्लिश') || tokens.includes('रिलीज') || (hasToken(tokens, 'live') && (hasToken(tokens, 'go') || hasToken(tokens, 'when')))) &&
    (hasSelf || hasToken(tokens, 'date') || hasToken(tokens, 'time') || hasToken(tokens, 'when') || tokens.includes('कब') || tokens.includes('तारीख') || tokens.includes('समय') || tokens.includes('kab'))
  ) {
    return 'launch_date';
  }

  if (
    (hasToken(tokens, 'version') || hasToken(tokens, 'update') || hasToken(tokens, 'updated') || hasToken(tokens, 'changelog') || tokens.includes('वर्ज़न') || tokens.includes('वर्जन') || tokens.includes('अपडेट')) &&
    (hasSelf || hasToken(tokens, 'latest') || hasToken(tokens, 'last') || hasToken(tokens, 'current') || hasToken(tokens, 'what') || hasToken(tokens, 'which'))
  ) {
    return 'update_info';
  }

  if (
    (hasToken(tokens, 'google') || hasToken(tokens, 'gemini') || hasToken(tokens, 'alphabet') || tokens.includes('गूगल') || tokens.includes('जेमिनी')) &&
    (hasToken(tokens, 'made') || hasToken(tokens, 'make') || hasToken(tokens, 'created') || hasToken(tokens, 'create') || hasToken(tokens, 'developed') || hasToken(tokens, 'develop') || hasToken(tokens, 'built') || hasToken(tokens, 'build') || hasToken(tokens, 'owned') || hasToken(tokens, 'own') || hasToken(tokens, 'creator') || hasToken(tokens, 'developer') || hasToken(tokens, 'product') || hasToken(tokens, 'powered') || hasToken(tokens, 'api') || hasToken(tokens, 'ai') || hasToken(tokens, 'app') || tokens.includes('banaya') || tokens.includes('बनाया') || tokens.includes('प्रोडक्ट') || tokens.includes('एआई'))
  ) {
    return 'google_gemini';
  }

  if (
    hasToken(tokens, 'api') &&
    (hasToken(tokens, 'provide') || hasToken(tokens, 'provides') || hasToken(tokens, 'provider') || hasToken(tokens, 'which') || hasToken(tokens, 'what') || hasToken(tokens, 'who') || hasToken(tokens, 'use'))
  ) {
    return 'google_gemini';
  }

  if (
    hasPersonRef &&
    (hasToken(tokens, 'live') || hasToken(tokens, 'lives') || hasToken(tokens, 'from') || hasToken(tokens, 'where') || hasToken(tokens, 'location') || hasToken(tokens, 'district') || hasToken(tokens, 'state') || hasToken(tokens, 'country') || hasToken(tokens, 'city') || hasToken(tokens, 'hometown') || hasToken(tokens, 'address') || hasToken(tokens, 'stay') || hasToken(tokens, 'rohtas') || hasToken(tokens, 'bihar') || tokens.includes('कहाँ') || tokens.includes('जिला') || tokens.includes('जिले') || tokens.includes('राज्य') || tokens.includes('देश') || tokens.includes('kahan') || tokens.includes('rehta'))
  ) {
    return 'location';
  }
  if ((hasToken(tokens, 'rohtas') || hasToken(tokens, 'bihar')) && tokens.length <= 4) {
    return 'location';
  }

  if (
    (hasPersonRef &&
      (hasToken(tokens, 'student') || hasToken(tokens, 'study') || hasToken(tokens, 'studying') || hasToken(tokens, 'class') || hasToken(tokens, 'grade') || hasToken(tokens, 'school') || hasToken(tokens, 'profession') || hasToken(tokens, 'job') || hasToken(tokens, 'work') || hasToken(tokens, 'occupation') || hasToken(tokens, 'education') || hasToken(tokens, 'bio') || hasToken(tokens, 'profile') || hasToken(tokens, 'content') || tokens.includes('kya') || tokens.includes('karta') || tokens.includes('padhta') || tokens.includes('छात्र') || tokens.includes('स्टूडेंट') || tokens.includes('क्लास') || tokens.includes('कक्षा') || tokens.includes('पेशा') || tokens.includes('पढ़ता') || tokens.includes('पढ़ाई'))) ||
    (normalized.includes('what does') && hasPersonRef && hasToken(tokens, 'do')) ||
    (hasToken(tokens, 'student') && hasToken(tokens, 'developer')) ||
    (hasToken(tokens, 'content') && hasToken(tokens, 'creator') && tokens.length <= 5)
  ) {
    return 'profession';
  }

  if (
    (hasToken(tokens, 'model') || hasToken(tokens, 'nova') || hasToken(tokens, 'identity') || tokens.includes('मॉडल') || tokens.includes('पहचान')) &&
    (hasSelf || hasToken(tokens, 'name') || hasToken(tokens, 'version') || hasToken(tokens, 'id') || hasToken(tokens, 'what') || hasToken(tokens, 'which'))
  ) {
    return 'model_identity';
  }
  if (
    (normalized === 'what are you called' || normalized === 'what is your name' || normalized === 'who are you' || normalized === 'aapka naam kya hai' || normalized === 'tumhara naam kya hai')
  ) {
    return 'model_identity';
  }

  const hasBuildVerb =
    hasToken(tokens, 'developed') ||
    hasToken(tokens, 'created') ||
    hasToken(tokens, 'made') ||
    hasToken(tokens, 'built') ||
    hasToken(tokens, 'build') ||
    hasToken(tokens, 'coded') ||
    hasToken(tokens, 'designed') ||
    hasToken(tokens, 'developer') ||
    hasToken(tokens, 'creator') ||
    hasToken(tokens, 'owner') ||
    hasToken(tokens, 'founder') ||
    hasToken(tokens, 'maker') ||
    tokens.includes('kisne') ||
    tokens.includes('banaya') ||
    tokens.includes('malik') ||
    tokens.includes('nirmata') ||
    tokens.includes('nirman') ||
    tokens.includes('किसने') ||
    tokens.includes('बनाया') ||
    tokens.includes('डेवलपर') ||
    tokens.includes('डेवलप') ||
    tokens.includes('निर्माता') ||
    tokens.includes('मालिक') ||
    tokens.includes('निर्माण') ||
    tokens.includes('तैयार');

  const hasWhoWord =
    hasToken(tokens, 'who') ||
    hasToken(tokens, 'whose') ||
    hasToken(tokens, 'whom') ||
    tokens.includes('kaun') ||
    tokens.includes('kisne') ||
    tokens.includes('kiski') ||
    tokens.includes('kiska') ||
    tokens.includes('kiske') ||
    tokens.includes('कौन') ||
    tokens.includes('किसने') ||
    tokens.includes('किसकी') ||
    tokens.includes('किसका') ||
    tokens.includes('किसके');

  if (
    (hasBuildVerb && hasWhoWord && (hasSelf || tokens.length <= 6)) ||
    (hasPersonRef && hasToken(tokens, 'name') && (hasSelf || tokens.length <= 5)) ||
    (normalized.startsWith('developer ') && tokens.length <= 3) ||
    (normalized.startsWith('creator ') && tokens.length <= 3) ||
    (hasWhoWord && hasToken(tokens, 'anand'))
  ) {
    return 'developer';
  }

  // Filter unused variable notice while ensuring STOP_WORDS stays useful for future expansion
  void STOP_WORDS;
  return null;
}

/* ============================================================================
   Search Suggestions (Intent-based, never exposes internal keyword database)
   ============================================================================ */

export const IDENTITY_SEARCH_SUGGESTIONS: Readonly<IdentitySuggestion[]> = [
  {
    category: 'developer',
    question: 'Who developed you?',
    questionHi: 'तुमको किसने बनाया?',
    description: 'Developer identity',
    descriptionHi: 'डेवलपर पहचान',
  },
  {
    category: 'model_identity',
    question: 'What is your model name?',
    questionHi: 'आपका मॉडल नाम क्या है?',
    description: 'Your AI Nova model info',
    descriptionHi: 'Your AI Nova मॉडल जानकारी',
  },
  {
    category: 'google_gemini',
    question: 'Are you made by Google?',
    questionHi: 'क्या तुम्हें Google ने बनाया है?',
    description: 'App ownership & API technology',
    descriptionHi: 'स्वामित्व और API तकनीक',
  },
  {
    category: 'location',
    question: 'Where does your developer live?',
    questionHi: 'आपका डेवलपर कहाँ रहता है?',
    description: 'Developer location',
    descriptionHi: 'डेवलपर का स्थान',
  },
  {
    category: 'profession',
    question: 'What does your developer do?',
    questionHi: 'आपका डेवलपर क्या करता है?',
    description: 'Student & creator profile',
    descriptionHi: 'छात्र और क्रिएटर प्रोफ़ाइल',
  },
  {
    category: 'youtube',
    question: "What is your developer's YouTube channel?",
    questionHi: 'डेवलपर का यूट्यूब चैनल कौन सा है?',
    description: '@ThePowerWithinn-YT',
    descriptionHi: '@ThePowerWithinn-YT',
  },
  {
    category: 'instagram',
    question: "Give me Anand's Instagram.",
    questionHi: 'आनंद का इंस्टाग्राम बताओ।',
    description: 'Developer Instagram profile',
    descriptionHi: 'डेवलपर इंस्टाग्राम प्रोफ़ाइल',
  },
  {
    category: 'launch_date',
    question: 'When were you launched?',
    questionHi: 'Your AI कब लॉन्च हुआ?',
    description: 'Official launch date & time',
    descriptionHi: 'लॉन्च तारीख और समय',
  },
  {
    category: 'update_info',
    question: 'What is your latest update?',
    questionHi: 'आपका नवीनतम अपडेट क्या है?',
    description: 'Version & update records',
    descriptionHi: 'वर्ज़न व अपडेट जानकारी',
  },
  {
    category: 'developer_photo',
    question: "Show me your developer's photo.",
    questionHi: 'डेवलपर की फोटो दिखाओ।',
    description: 'Approved developer photo',
    descriptionHi: 'स्वीकृत डेवलपर फ़ोटो',
  },
];

/**
 * Returns relevant intent-matched search suggestions for sidebar search
 * without exposing any internal keyword lists.
 */
export function getIdentitySearchSuggestions(
  rawQuery: string,
  limit = 4
): IdentitySuggestion[] {
  const trimmed = rawQuery.trim();
  if (trimmed.length < 2) return [];

  const normalized = normalizeIdentityText(trimmed);
  if (!normalized) return [];
  const tokens = normalized.split(' ').filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  if (tokens.length === 0) return [];

  const detected = detectIdentityIntent(trimmed);
  const scored: { suggestion: IdentitySuggestion; score: number }[] = [];

  for (const suggestion of IDENTITY_SEARCH_SUGGESTIONS) {
    let score = 0;
    if (detected === suggestion.category) {
      score += 100;
    }

    const qNorm = normalizeIdentityText(`${suggestion.question} ${suggestion.description} ${suggestion.questionHi}`);
    const qTokens = qNorm.split(' ').filter(Boolean);
    const keyTokens = CATEGORY_KEY_TOKENS[suggestion.category];

    for (const tok of tokens) {
      if (qTokens.some((qt) => qt.startsWith(tok) || tokenFuzzyEquals(tok, qt))) {
        score += 18;
      } else if (keyTokens.some((kt) => kt.startsWith(tok) || tokenFuzzyEquals(tok, kt))) {
        score += 14;
      }
    }

    if (score > 0) {
      scored.push({ suggestion, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.suggestion);
}
