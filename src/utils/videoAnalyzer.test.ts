import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_VIDEO_OUTPUTS,
  buildTimestampJumpUrl,
  buildVideoCacheKey,
  detectBasicScriptLanguage,
  EDUCATION_LEVELS,
  estimateTranscriptDurationSec,
  extractVimeoId,
  extractYouTubeId,
  formatSegmentsForPrompt,
  formatTimestamp,
  parseTranscriptText,
  parseVideoUrl,
  parseTimestampToSeconds,
  VIDEO_LANGUAGES,
} from './videoParser';

test('parseVideoUrl identifies YouTube standard, youtu.be, embed, and Shorts links', () => {
  const std = parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(std.valid, true);
  assert.equal(std.platform, 'youtube');
  assert.equal(std.videoId, 'dQw4w9WgXcQ');
  assert.equal(std.supportsAutoCaptions, true);
  assert.match(std.embedUrl || '', /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);

  const shortLink = parseVideoUrl('https://youtu.be/dQw4w9WgXcQ?t=42');
  assert.equal(shortLink.valid, true);
  assert.equal(shortLink.platform, 'youtube');
  assert.equal(shortLink.videoId, 'dQw4w9WgXcQ');

  const shorts = parseVideoUrl('https://www.youtube.com/shorts/abc123DEF45');
  assert.equal(shorts.valid, true);
  assert.equal(shorts.platform, 'youtube-shorts');
  assert.equal(shorts.videoId, 'abc123DEF45');

  assert.equal(extractYouTubeId('https://www.youtube.com/embed/abc123DEF45')?.id, 'abc123DEF45');
});

test('parseVideoUrl identifies Vimeo and direct video URLs, and rejects unsupported platforms honestly', () => {
  const vimeo = parseVideoUrl('https://vimeo.com/123456789');
  assert.equal(vimeo.valid, true);
  assert.equal(vimeo.platform, 'vimeo');
  assert.equal(extractVimeoId('https://player.vimeo.com/video/987654321'), '987654321');
  assert.equal(vimeo.supportsAutoCaptions, false);

  const mp4 = parseVideoUrl('https://example.org/lectures/optics.mp4');
  assert.equal(mp4.valid, true);
  assert.equal(mp4.platform, 'direct-video');

  const unsupported = parseVideoUrl('https://private-drm-site.example.com/course/lesson-1');
  assert.equal(unsupported.valid, false);
  assert.equal(unsupported.platform, 'unsupported');
  assert.match(unsupported.compatibilityNote, /upload\/paste/i);

  const empty = parseVideoUrl('   ');
  assert.equal(empty.valid, false);
});

test('timestamp formatting, parsing, and deep-link jump URLs work cleanly', () => {
  assert.equal(formatTimestamp(0), '00:00');
  assert.equal(formatTimestamp(125), '02:05');
  assert.equal(formatTimestamp(3661), '1:01:01');
  assert.equal(parseTimestampToSeconds('02:05'), 125);
  assert.equal(parseTimestampToSeconds('1:01:01,500'), 3661);

  assert.equal(
    buildTimestampJumpUrl('youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ', 83.9),
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=83s'
  );
  assert.equal(
    buildTimestampJumpUrl('youtube-shorts', 'https://www.youtube.com/shorts/abc123DEF45', 'abc123DEF45', 15),
    'https://www.youtube.com/watch?v=abc123DEF45&t=15s'
  );
  assert.equal(
    buildTimestampJumpUrl('vimeo', 'https://vimeo.com/123456789', '123456789', 45),
    'https://vimeo.com/123456789#t=45s'
  );
});

test('parseTranscriptText handles SRT, VTT, timestamped text, and plain prose', () => {
  const srt = `1
00:00:05,000 --> 00:00:10,000
Newton's first law explains inertia.

2
00:00:11,000 --> 00:00:18,000
Force equals mass times acceleration.`;
  const srtSegs = parseTranscriptText(srt);
  assert.equal(srtSegs.length, 2);
  assert.equal(srtSegs[0].startSec, 5);
  assert.equal(srtSegs[1].endSec, 18);

  const vtt = `WEBVTT

00:01:00.000 --> 00:01:08.000
<c>Chlorophyll</c> absorbs sunlight.`;
  const vttSegs = parseTranscriptText(vtt);
  assert.equal(vttSegs.length, 1);
  assert.equal(vttSegs[0].text, 'Chlorophyll absorbs sunlight.');
  assert.equal(vttSegs[0].startSec, 60);

  const inline = `[00:00] Intro to Photosynthesis
[01:30] Light Reaction`;
  const inlineSegs = parseTranscriptText(inline);
  assert.equal(inlineSegs.length, 2);
  assert.equal(inlineSegs[1].startSec, 90);

  const prose = parseTranscriptText('Line one of lecture.\nLine two of lecture.');
  assert.equal(prose.length, 2);
});

test('formatSegmentsForPrompt samples long lectures evenly across start, middle, and end', () => {
  const longSegments = Array.from({ length: 400 }, (_, i) => ({
    startSec: i * 10,
    text: `Segment number ${i} discussing an important physics concept with equations and examples.`,
  }));
  const sample = formatSegmentsForPrompt(longSegments, 2500);
  assert.ok(sample.length <= 2500);
  assert.match(sample, /Segment number 0/);
  assert.ok(sample.includes('['));
  const est = estimateTranscriptDurationSec(longSegments);
  assert.ok(est && est >= 3990);
});

test('language detection, cache key determinism, and all 15 outputs (A-O) exist', () => {
  assert.equal(detectBasicScriptLanguage('This lecture covers Newton laws and momentum in physics.'), 'English');
  assert.equal(
    detectBasicScriptLanguage('आज हम प्रकाश संश्लेषण और क्लोरोफिल के बारे में विस्तार से पढ़ेंगे। यह बहुत महत्वपूर्ण अध्याय है।'),
    'Hindi / Devanagari'
  );

  const k1 = buildVideoCacheKey('youtube', 'abc123DEF45', 'Hello world lecture');
  const k2 = buildVideoCacheKey('youtube', 'abc123DEF45', 'Hello world lecture');
  const k3 = buildVideoCacheKey('youtube', 'abc123DEF45', 'Different transcript');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);

  assert.equal(ALL_VIDEO_OUTPUTS.length, 15);
  assert.deepEqual(
    ALL_VIDEO_OUTPUTS.map((o) => o.code),
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O']
  );
  assert.ok(EDUCATION_LEVELS.includes('Class 8'));
  assert.ok(EDUCATION_LEVELS.includes('Competitive Exam Preparation'));
  assert.ok(VIDEO_LANGUAGES.includes('Hindi'));
  assert.ok(VIDEO_LANGUAGES.includes('Hinglish'));
});
