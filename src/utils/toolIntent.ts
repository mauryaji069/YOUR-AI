import type { StudentToolId, ToolLaunchPayload } from '../types';

export interface DetectedToolIntent extends ToolLaunchPayload {
  label: string;
  labelHi: string;
  confidence: 'high' | 'medium';
}

const TOOL_LABELS: Record<StudentToolId, { en: string; hi: string }> = {
  intro: { en: 'Introduction to Project', hi: 'प्रोजेक्ट परिचय' },
  'youtube-lecture': { en: 'Lecture to Notes Converter', hi: 'लेक्चर-टू-नोट्स कन्वर्टर' },
  'assignment-builder': { en: 'Assignment Handwritten Notes Builder', hi: 'असाइनमेंट हस्तलिखित नोट्स बिल्डर' },
  'handwritten-studio': { en: 'Handwritten Notes Studio', hi: 'हस्तलिखित नोट्स स्टूडियो' },
  handwritten: { en: 'Handwritten Notes Generator', hi: 'हस्तलिखित नोट्स जनरेटर' },
  'question-paper': { en: 'Question Paper Maker', hi: 'प्रश्न पत्र निर्माता' },
  flashcards: { en: 'Flashcard Maker', hi: 'फ़्लैशकार्ड मेकर' },
  mindmap: { en: 'Mind Map Creator', hi: 'माइंड मैप क्रिएटर' },
  'sticky-notes': { en: 'Sticky Notes', hi: 'स्टिकी नोट्स' },
  'short-notes': { en: 'Short Notes Maker', hi: 'शॉर्ट नोट्स मेकर' },
  'study-planner': { en: 'Study Planner & Timetable Builder', hi: 'स्टडी प्लानर व टाइमटेबल बिल्डर' },
  quiz: { en: 'Quiz Generator', hi: 'क्विज़ जनरेटर' },
};

function cleanExtractedTopic(raw: string): string {
  return raw
    .replace(/^\s*(?:on|about|for|of|regarding|covering|from|topic|chapter)\s+/i, '')
    .replace(/\s*(?:please|plz|for me|in english|in hindi|now)\s*[.?!]*$/i, '')
    .replace(/^[:"'\s]+|[:"'\s.?!]+$/g, '')
    .trim()
    .slice(0, 120);
}

function extractClassAndSubject(text: string): { studentClass?: string; subject?: string } {
  const classMatch = text.match(/\b(?:class|grade|std)\s*(\d{1,2})\b/i);
  const studentClass = classMatch ? `Class ${classMatch[1]}` : undefined;

  const subjectMatch = text.match(
    /\b(mathematics|maths|math|science|physics|chemistry|biology|history|geography|civics|economics|english|hindi|computer science|social science|sst)\b/i
  );
  let subject: string | undefined;
  if (subjectMatch) {
    const raw = subjectMatch[1].toLowerCase();
    const map: Record<string, string> = {
      maths: 'Mathematics',
      math: 'Mathematics',
      mathematics: 'Mathematics',
      science: 'Science',
      physics: 'Physics',
      chemistry: 'Chemistry',
      biology: 'Biology',
      history: 'History',
      geography: 'Geography',
      civics: 'Civics',
      economics: 'Economics',
      english: 'English',
      hindi: 'Hindi',
      'computer science': 'Computer Science',
      'social science': 'Social Science',
      sst: 'Social Science',
    };
    subject = map[raw] ?? subjectMatch[1];
  }

  return { studentClass, subject };
}

function makeIntent(
  tool: StudentToolId,
  rawTopic: string,
  fullText: string,
  confidence: 'high' | 'medium',
  detailLevel?: 'short' | 'detailed'
): DetectedToolIntent {
  const { studentClass, subject } = extractClassAndSubject(fullText);
  const topic = cleanExtractedTopic(rawTopic);
  return {
    tool,
    label: TOOL_LABELS[tool].en,
    labelHi: TOOL_LABELS[tool].hi,
    confidence,
    topic: topic || undefined,
    studentClass,
    subject,
    detailLevel,
  };
}

/**
 * Detects natural-language requests that clearly map to one of the Student Toolkit tools.
 * Returns null for ordinary questions, math problems, greetings, or creator queries.
 */
export function detectToolIntent(input: string): DetectedToolIntent | null {
  const text = input.trim();
  if (text.length < 5) return null;

  // 1. Handwritten Notes Image
  const handwrittenMatch = text.match(
    /(?:create|make|generate|draw|prepare|give me|want)?\s*(?:a\s+)?(?:detailed\s+|short\s+)?(?:handwritten\s+notes?(?:\s+image)?|hand\s+written\s+notes?|notebook\s+notes?\s+image|हस्तलिखित\s*नोट्स?)(?:\s+(?:on|about|for|of))?\s*(.*)/i
  );
  if (handwrittenMatch && /(handwritten|hand\s+written|notebook\s+notes?\s+image|हस्तलिखित\s*नोट्स)/i.test(text)) {
    const detailLevel = /\b(detailed|long|complete|full)\b/i.test(text) ? 'detailed' : 'short';
    return makeIntent('handwritten', handwrittenMatch[1] ?? '', text, 'high', detailLevel);
  }

  // 2. Question Paper Maker
  const paperMatch = text.match(
    /(?:create|make|generate|prepare|build|design)?\s*(?:a\s+)?(?:question\s+paper|exam\s+paper|test\s+paper|sample\s+paper|model\s+paper|mock\s+paper|प्रश्न\s*पत्र)(?:\s+(?:on|about|for|of))?\s*(.*)/i
  );
  if (paperMatch && /(question\s+paper|exam\s+paper|test\s+paper|sample\s+paper|model\s+paper|mock\s+paper|प्रश्न\s*पत्र)/i.test(text)) {
    return makeIntent('question-paper', paperMatch[1] ?? '', text, 'high');
  }

  // 3. Flashcard Maker
  const flashMatch = text.match(
    /(?:create|make|generate|prepare|build)?\s*(?:some\s+|a\s+set\s+of\s+)?(?:flash\s*cards?|फ़्लैश\s*कार्ड)(?:\s+(?:on|about|for|of))?\s*(.*)/i
  );
  if (flashMatch && /(flash\s*cards?|फ़्लैश\s*कार्ड)/i.test(text)) {
    return makeIntent('flashcards', flashMatch[1] ?? '', text, 'high');
  }

  // 4. Mind Map Creator
  const mindMapMatch = text.match(
    /(?:create|make|generate|draw|build)?\s*(?:a\s+)?(?:mind\s*map|concept\s*map|माइंड\s*मैप)(?:\s+(?:on|about|for|of))?\s*(.*)/i
  );
  if (mindMapMatch && /(mind\s*map|concept\s*map|माइंड\s*मैप)/i.test(text)) {
    return makeIntent('mindmap', mindMapMatch[1] ?? '', text, 'high');
  }

  // 5. Sticky Notes
  const stickyMatch = text.match(
    /(?:create|make|generate|add|save)?\s*(?:some\s+|a\s+)?(?:sticky\s+notes?|स्टिकी\s*नोट्स?)(?:\s+(?:on|about|for|of))?\s*(.*)/i
  );
  if (stickyMatch && /(sticky\s+notes?|स्टिकी\s*नोट्स)/i.test(text)) {
    return makeIntent('sticky-notes', stickyMatch[1] ?? '', text, 'high');
  }

  // 6. Study Planner
  const planMatch = text.match(
    /(?:create|make|generate|prepare|build)?\s*(?:a\s+)?(?:daily\s+|weekly\s+)?(?:study\s+plan(?:ner)?|study\s+schedule|study\s+timetable|revision\s+plan|स्टडी\s*प्लान|टाइम\s*टेबल)(?:\s+(?:on|about|for|of))?\s*(.*)/i
  );
  if (planMatch && /(study\s+plan|study\s+schedule|study\s+timetable|revision\s+plan|स्टडी\s*प्लान|टाइम\s*टेबल)/i.test(text)) {
    return makeIntent('study-planner', planMatch[1] ?? '', text, 'high');
  }

  // 7. Quiz Generator
  const quizMatch = text.match(
    /(?:create|make|generate|prepare|start|give me)?\s*(?:a\s+)?(?:quiz|mcq\s+test|practice\s+quiz|क्विज़)(?:\s+(?:on|about|for|of))?\s*(.*)/i
  );
  if (quizMatch && /\b(quiz|mcq\s+test|practice\s+quiz)\b|क्विज़/i.test(text)) {
    return makeIntent('quiz', quizMatch[1] ?? '', text, 'high');
  }

  // 8. Short Notes Maker
  const shortNotesMatch = text.match(
    /(?:create|make|generate|prepare|write|give me)?\s*(?:some\s+)?(?:short\s+notes?|revision\s+notes?|study\s+material|quick\s+notes?|summary\s+notes?|शॉर्ट\s*नोट्स?)(?:\s+(?:on|about|for|of))?\s*(.*)/i
  );
  if (
    shortNotesMatch &&
    /(short\s+notes?|revision\s+notes?|study\s+material|quick\s+notes?|summary\s+notes?|शॉर्ट\s*नोट्स)/i.test(text)
  ) {
    return makeIntent('short-notes', shortNotesMatch[1] ?? '', text, 'medium', 'short');
  }

  return null;
}

export function getToolDisplayLabel(tool: StudentToolId, language: 'en' | 'hi'): string {
  return language === 'hi' ? TOOL_LABELS[tool].hi : TOOL_LABELS[tool].en;
}
