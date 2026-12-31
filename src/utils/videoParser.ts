// Pure, unit-testable utilities for Universal Video & Lecture Analyzer

export type VideoPlatform =
  | 'youtube'
  | 'youtube-shorts'
  | 'vimeo'
  | 'direct-video'
  | 'uploaded-file'
  | 'unsupported';

export interface ParsedVideoUrl {
  valid: boolean;
  platform: VideoPlatform;
  platformLabel: string;
  videoId: string | null;
  normalizedUrl: string;
  embedUrl: string | null;
  thumbnailUrl: string | null;
  supportsAutoCaptions: boolean;
  compatibilityNote: string;
  error?: string;
}

export interface TranscriptSegment {
  startSec: number;
  endSec?: number;
  text: string;
}

export interface VideoChapter {
  index: number;
  title: string;
  startSec: number;
  timestampLabel: string;
  summary: string;
}

export interface VideoFactItem {
  term?: string;
  text: string;
  startSec: number | null;
  timestampLabel: string;
}

export interface VideoAnalysisResult {
  videoKey: string;
  title: string;
  channelName: string;
  platform: VideoPlatform;
  sourceUrl: string;
  videoId: string | null;
  durationSec: number | null;
  detectedLanguage: string;
  transcriptStatus: 'available' | 'manual' | 'missing' | 'restricted';
  overview: string;
  chapters: VideoChapter[];
  definitions: VideoFactItem[];
  explanations: VideoFactItem[];
  formulas: string[];
  examples: VideoFactItem[];
  importantMoments: VideoFactItem[];
  missingSectionsNote: string;
  analyzedAt: number;
}

export type VideoOutputId =
  | 'short-notes'
  | 'detailed-notes'
  | 'handwritten-notes'
  | 'sticky-notes'
  | 'qa'
  | 'mcqs'
  | 'quiz'
  | 'flashcards'
  | 'revision-sheet'
  | 'formula-sheet'
  | 'mind-map'
  | 'chapter-summary'
  | 'glossary'
  | 'assignment'
  | 'study-guide';

export interface VideoOutputMeta {
  id: VideoOutputId;
  code: string;
  label: string;
  labelHi: string;
  description: string;
  defaultCount?: number;
  countLabel?: string;
}

export const ALL_VIDEO_OUTPUTS: ReadonlyArray<VideoOutputMeta> = [
  { id: 'short-notes', code: 'A', label: 'Short Notes', labelHi: 'शॉर्ट नोट्स', description: 'Concise key concepts & takeaways' },
  { id: 'detailed-notes', code: 'B', label: 'Detailed Notes', labelHi: 'विस्तृत नोट्स', description: 'Complete topic-wise structured notes' },
  { id: 'handwritten-notes', code: 'C', label: 'Handwritten Notes', labelHi: 'हस्तलिखित नोट्स', description: 'Opens directly in Handwritten Studio' },
  { id: 'sticky-notes', code: 'D', label: 'Sticky Notes', labelHi: 'स्टिकी नोट्स', description: 'Color cards with drag, edit & pin' },
  { id: 'qa', code: 'E', label: 'Question & Answers', labelHi: 'प्रश्न व उत्तर', description: 'Very short, short, long & exam Q&A', defaultCount: 15, countLabel: 'Q&As' },
  { id: 'mcqs', code: 'F', label: 'MCQ Generator', labelHi: 'MCQ निर्माता', description: '4 options, answer & explanation', defaultCount: 20, countLabel: 'MCQs' },
  { id: 'quiz', code: 'G', label: 'Quiz Mode', labelHi: 'क्विज़ मोड', description: 'Interactive self-test quiz', defaultCount: 10, countLabel: 'Questions' },
  { id: 'flashcards', code: 'H', label: 'Flashcards', labelHi: 'फ़्लैशकार्ड', description: 'Flip cards for fast revision', defaultCount: 12, countLabel: 'Cards' },
  { id: 'revision-sheet', code: 'I', label: 'Revision Sheet', labelHi: 'रिवीज़न शीट', description: 'One-glance exam revision summary' },
  { id: 'formula-sheet', code: 'J', label: 'Formula Sheet', labelHi: 'सूत्र शीट', description: 'Math & science formulas extracted' },
  { id: 'mind-map', code: 'K', label: 'Mind Map', labelHi: 'माइंड मैप', description: 'Visual topic hierarchy diagram' },
  { id: 'chapter-summary', code: 'L', label: 'Chapter Summary', labelHi: 'अध्याय सारांश', description: 'Summaries with clickable timestamps' },
  { id: 'glossary', code: 'M', label: 'Glossary', labelHi: 'शब्दावली', description: 'Important terms & definitions' },
  { id: 'assignment', code: 'N', label: 'Assignment', labelHi: 'असाइनमेंट', description: 'Submission-ready assignment' },
  { id: 'study-guide', code: 'O', label: 'Study Guide', labelHi: 'स्टडी गाइड', description: 'Full guide with examples & practice' },
];

export const EDUCATION_LEVELS = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'College',
  'Competitive Exam Preparation',
  'Self Learning',
  'Professional Learning',
] as const;

export const VIDEO_SUBJECTS = [
  'Physics',
  'Mathematics',
  'Chemistry',
  'Biology',
  'History',
  'Geography',
  'English',
  'Hindi',
  'Computer Science',
  'Other',
] as const;

export const VIDEO_LANGUAGES = [
  'English',
  'Hindi',
  'Hinglish',
  'Sanskrit',
  'Auto / Original',
] as const;

export const DIFFICULTY_LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;

export interface VideoEduSettings {
  level: (typeof EDUCATION_LEVELS)[number];
  subject: (typeof VIDEO_SUBJECTS)[number];
  language: (typeof VIDEO_LANGUAGES)[number];
  difficulty: (typeof DIFFICULTY_LEVELS)[number];
}

export const DEFAULT_VIDEO_EDU_SETTINGS: VideoEduSettings = {
  level: 'Class 10',
  subject: 'Physics',
  language: 'English',
  difficulty: 'Intermediate',
};

export interface GeneratedStickyCard {
  id: string;
  title: string;
  content: string;
  color: 'sky' | 'lavender' | 'lemon' | 'mint' | 'peach';
  category: 'Definition' | 'Formula' | 'Reminder' | 'Key Point';
  pinned?: boolean;
  timestampSec?: number | null;
}

export interface GeneratedMcqItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  timestampSec?: number | null;
}

export interface GeneratedFlashcard {
  id: string;
  front: string;
  back: string;
}

export interface GeneratedMindMapNode {
  label: string;
  children?: GeneratedMindMapNode[];
}

export interface GeneratedVideoOutput {
  outputId: VideoOutputId;
  title: string;
  markdown?: string;
  handwrittenText?: string;
  stickyCards?: GeneratedStickyCard[];
  mcqs?: GeneratedMcqItem[];
  flashcards?: GeneratedFlashcard[];
  mindMap?: GeneratedMindMapNode;
  generatedAt: number;
}

/**
 * Formats seconds cleanly into MM:SS or H:MM:SS.
 */
export function formatTimestamp(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '00:00';
  }
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function parseTimestampToSeconds(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return Math.floor(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  if (parts.length === 2) return Math.floor(parts[0] * 60 + parts[1]);
  return Math.max(0, Math.floor(parts[0] || 0));
}

export function extractYouTubeId(urlStr: string): { id: string; isShort: boolean } | null {
  try {
    const u = new URL(urlStr.trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) return { id: seg, isShort: false };
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return { id: v, isShort: false };
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'shorts' && /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')) {
        return { id: parts[1], isShort: true };
      }
      if ((parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'v') && /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')) {
        return { id: parts[1], isShort: false };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractVimeoId(urlStr: string): string | null {
  try {
    const u = new URL(urlStr.trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = u.pathname.match(/\/(?:video\/)?(\d{6,12})/);
      if (match) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Validates and classifies a video link cleanly without claiming unsupported websites work.
 */
export function parseVideoUrl(input: string): ParsedVideoUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      valid: false,
      platform: 'unsupported',
      platformLabel: 'None',
      videoId: null,
      normalizedUrl: '',
      embedUrl: null,
      thumbnailUrl: null,
      supportsAutoCaptions: false,
      compatibilityNote: 'Paste a YouTube video/Shorts link, Vimeo link, or public .mp4/.webm URL.',
      error: 'Please paste a video link first.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      valid: false,
      platform: 'unsupported',
      platformLabel: 'Invalid URL',
      videoId: null,
      normalizedUrl: trimmed,
      embedUrl: null,
      thumbnailUrl: null,
      supportsAutoCaptions: false,
      compatibilityNote: 'Please enter a complete HTTPS link.',
      error: 'That does not look like a valid video URL.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      platform: 'unsupported',
      platformLabel: 'Unsupported Protocol',
      videoId: null,
      normalizedUrl: trimmed,
      embedUrl: null,
      thumbnailUrl: null,
      supportsAutoCaptions: false,
      compatibilityNote: 'Only HTTP/HTTPS links are supported.',
      error: 'Unsupported link protocol.',
    };
  }

  const yt = extractYouTubeId(parsed.toString());
  if (yt) {
    return {
      valid: true,
      platform: yt.isShort ? 'youtube-shorts' : 'youtube',
      platformLabel: yt.isShort ? 'YouTube Shorts' : 'YouTube',
      videoId: yt.id,
      normalizedUrl: yt.isShort
        ? `https://www.youtube.com/shorts/${yt.id}`
        : `https://www.youtube.com/watch?v=${yt.id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${yt.id}?rel=0`,
      thumbnailUrl: `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg`,
      supportsAutoCaptions: true,
      compatibilityNote: 'Public YouTube metadata & available captions supported. Videos without captions can use uploaded/pasted transcripts.',
    };
  }

  const vimeoId = extractVimeoId(parsed.toString());
  if (vimeoId) {
    return {
      valid: true,
      platform: 'vimeo',
      platformLabel: 'Vimeo',
      videoId: vimeoId,
      normalizedUrl: `https://vimeo.com/${vimeoId}`,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
      thumbnailUrl: null,
      supportsAutoCaptions: false,
      compatibilityNote: 'Vimeo preview is supported. Paste or upload a transcript (.txt/.srt/.vtt) to generate full study materials.',
    };
  }

  if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(parsed.pathname + parsed.search)) {
    return {
      valid: true,
      platform: 'direct-video',
      platformLabel: 'Direct Video URL',
      videoId: null,
      normalizedUrl: parsed.toString(),
      embedUrl: null,
      thumbnailUrl: null,
      supportsAutoCaptions: false,
      compatibilityNote: 'Public video file detected. Paste/upload transcript or use a smaller uploaded video file for AI analysis.',
    };
  }

  return {
    valid: false,
    platform: 'unsupported',
    platformLabel: parsed.hostname,
    videoId: null,
    normalizedUrl: parsed.toString(),
    embedUrl: null,
    thumbnailUrl: null,
    supportsAutoCaptions: false,
    compatibilityNote:
      'Automatic caption extraction is currently supported for public YouTube videos & Shorts with captions enabled. For other platforms, upload/paste the lecture transcript (.txt, .srt, .vtt) or a video file below.',
    error: `Automatic extraction from ${parsed.hostname} is not supported yet. Use a YouTube link or upload/paste a transcript.`,
  };
}

/**
 * Builds a clickable deep-link that jumps straight to a specific timestamp when permitted by the platform.
 */
export function buildTimestampJumpUrl(
  platform: VideoPlatform,
  sourceUrl: string,
  videoId: string | null,
  startSec: number | null | undefined
): string | null {
  if (startSec === null || startSec === undefined || !Number.isFinite(startSec) || startSec < 0) {
    return sourceUrl || null;
  }
  const sec = Math.floor(startSec);
  if ((platform === 'youtube' || platform === 'youtube-shorts') && videoId) {
    return `https://www.youtube.com/watch?v=${videoId}&t=${sec}s`;
  }
  if (platform === 'vimeo' && videoId) {
    return `https://vimeo.com/${videoId}#t=${sec}s`;
  }
  return sourceUrl || null;
}

/**
 * Parses .srt, .vtt, or timestamped plain text transcripts into ordered segments.
 */
export function parseTranscriptText(raw: string): TranscriptSegment[] {
  const text = raw.replace(/\r\n/g, '\n').trim();
  if (!text) return [];

  // SRT / VTT cue detection
  if (/-->/.test(text)) {
    const cleaned = text.replace(/^WEBVTT.*$/im, '').trim();
    const blocks = cleaned.split(/\n{2,}/);
    const segs: TranscriptSegment[] = [];
    for (const blk of blocks) {
      const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
      const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeLineIdx === -1) continue;
      const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
      const content = lines
        .slice(timeLineIdx + 1)
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .trim();
      if (!content) continue;
      segs.push({
        startSec: parseTimestampToSeconds(startRaw),
        endSec: parseTimestampToSeconds(endRaw),
        text: content,
      });
    }
    if (segs.length > 0) return segs;
  }

  // Inline "[02:15] text" or "02:15 text" lines
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const tsLineMatches: TranscriptSegment[] = [];
  let matchedTs = 0;
  for (const line of lines) {
    const m = line.match(/^[\[(]?(\d{1,2}:\d{2}(?::\d{2})?)[\])]?\s*[-–—]?\s*(.+)$/);
    if (m) {
      matchedTs += 1;
      tsLineMatches.push({
        startSec: parseTimestampToSeconds(m[1]),
        text: m[2].trim(),
      });
    }
  }
  if (matchedTs >= 2) return tsLineMatches;

  // Plain prose fallback: preserve paragraphs cleanly with null-free sequential indices
  return lines.map((line, i) => ({
    startSec: i * 30,
    text: line,
  }));
}

export function formatSegmentsForPrompt(
  segments: ReadonlyArray<TranscriptSegment>,
  maxChars = 28_000
): string {
  const lines = segments.map((s) => `[${formatTimestamp(s.startSec)}] ${s.text}`);
  const joined = lines.join('\n');
  if (joined.length <= maxChars) return joined;

  // Sample evenly across the entire lecture so start, middle, and conclusion are all covered!
  const step = Math.max(1, Math.ceil(joined.length / maxChars));
  const picked: string[] = [];
  let used = 0;
  for (let i = 0; i < lines.length; i += step) {
    const line = lines[i];
    if (used + line.length + 1 > maxChars) break;
    picked.push(line);
    used += line.length + 1;
  }
  return picked.join('\n');
}

export function estimateTranscriptDurationSec(segments: ReadonlyArray<TranscriptSegment>): number | null {
  if (segments.length === 0) return null;
  const last = segments[segments.length - 1];
  if (last.endSec && last.endSec > 0) return Math.round(last.endSec);
  if (last.startSec > 0) return Math.round(last.startSec + 10);
  return null;
}

export function detectBasicScriptLanguage(text: string): string {
  const devCount = (text.match(/[\u0900-\u097F]/g) || []).length;
  const latCount = (text.match(/[A-Za-z]/g) || []).length;
  if (devCount > 40 && latCount > 80) return 'Hindi / English (Mixed)';
  if (devCount > 20) return 'Hindi / Devanagari';
  if (latCount > 20) return 'English';
  return 'Unknown';
}

export function buildVideoCacheKey(platform: VideoPlatform, videoId: string | null, transcript: string): string {
  let hash = 2166136261;
  const sample = transcript.slice(0, 4000) + '|' + transcript.length;
  for (let i = 0; i < sample.length; i++) {
    hash ^= sample.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${platform}_${videoId || 'custom'}_${(hash >>> 0).toString(36)}`;
}
