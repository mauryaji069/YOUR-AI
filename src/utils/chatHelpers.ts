import {
  ChatMessage,
  ConversationRecord,
  FIELD_LIMITS,
  Language,
  SolverMode,
} from '../types';

export interface SolverModeInfo {
  id: SolverMode;
  titleEn: string;
  titleHi: string;
  shortEn: string;
  shortHi: string;
  descriptionEn: string;
  descriptionHi: string;
  capabilitiesEn: string[];
  capabilitiesHi: string[];
  examplePromptEn: string;
  examplePromptHi: string;
}

export const SOLVER_MODES: SolverModeInfo[] = [
  {
    id: 'general',
    titleEn: 'General Knowledge',
    titleHi: 'सामान्य ज्ञान',
    shortEn: 'General',
    shortHi: 'सामान्य',
    descriptionEn:
      'Technology, history, geography, current concepts, and everyday reasoning answered clearly.',
    descriptionHi:
      'प्रौद्योगिकी, इतिहास, भूगोल और रोज़मर्रा के सवालों के स्पष्ट और सटीक उत्तर।',
    capabilitiesEn: ['Technology & AI', 'History & geography', 'Daily decisions', 'Quick facts'],
    capabilitiesHi: ['तकनीक और विज्ञान', 'इतिहास और भूगोल', 'दैनिक सवाल', 'त्वरित जानकारी'],
    examplePromptEn: 'Compare how fiber optics and satellite internet transmit data.',
    examplePromptHi: 'फाइबर ऑप्टिक्स और सैटेलाइट इंटरनेट डेटा कैसे भेजते हैं, तुलना करें।',
  },
  {
    id: 'math',
    titleEn: 'Mathematics Solver',
    titleHi: 'गणित सॉल्वर',
    shortEn: 'Math',
    shortHi: 'गणित',
    descriptionEn:
      'Step-by-step solutions for arithmetic, algebra, geometry, calculus, and equations.',
    descriptionHi:
      'अंकगणित, बीजगणित, ज्यामिति और समीकरणों के चरण-दर-चरण हल।',
    capabilitiesEn: ['Algebra & equations', 'Geometry proofs', 'Arithmetic steps', 'Answer verification'],
    capabilitiesHi: ['बीजगणित व समीकरण', 'ज्यामिति प्रश्न', 'अंकगणित हल', 'उत्तर की जाँच'],
    examplePromptEn: 'Solve 3x² - 11x + 6 = 0 step by step using factoring and the quadratic formula.',
    examplePromptHi: '3x² - 11x + 6 = 0 को चरण-दर-चरण गुणनखंड और द्विघात सूत्र से हल करें।',
  },
  {
    id: 'science',
    titleEn: 'Science Assistant',
    titleHi: 'विज्ञान सहायक',
    shortEn: 'Science',
    shortHi: 'विज्ञान',
    descriptionEn:
      'Clear explanations for physics, chemistry, and biology with real-world intuition.',
    descriptionHi:
      'भौतिकी, रसायन और जीव विज्ञान के सिद्धांत सरल उदाहरणों के साथ।',
    capabilitiesEn: ['Physics laws & units', 'Chemical reactions', 'Biology systems', 'Diagrams & analogies'],
    capabilitiesHi: ['भौतिकी के नियम', 'रासायनिक समीकरण', 'जीव विज्ञान प्रक्रियाएँ', 'सरल उदाहरण'],
    examplePromptEn: 'Explain Bernoulli’s principle and how airplane wings generate lift.',
    examplePromptHi: 'बर्नौली का सिद्धांत समझाएँ और बताएँ कि हवाई जहाज़ के पंख लिफ्ट कैसे बनाते हैं।',
  },
  {
    id: 'coding',
    titleEn: 'Coding Assistant',
    titleHi: 'कोडिंग सहायक',
    shortEn: 'Coding',
    shortHi: 'कोडिंग',
    descriptionEn:
      'Write, explain, refactor, and debug HTML, CSS, JavaScript, TypeScript, and Python.',
    descriptionHi:
      'HTML, CSS, JavaScript, TypeScript और Python कोड लिखें, समझें और डिबग करें।',
    capabilitiesEn: ['Bug debugging', 'Clean code generation', 'Algorithm explanation', 'HTML, CSS, JS, Python'],
    capabilitiesHi: ['बग सुधारना', 'साफ़ कोड लिखना', 'कोड व्याख्या', 'HTML, CSS, JS, Python'],
    examplePromptEn: 'Write a debounced search hook in React TypeScript and explain why cleanup matters.',
    examplePromptHi: 'React TypeScript में एक डिबाउंस्ड सर्च हुक लिखें और समझाएँ।',
  },
  {
    id: 'education',
    titleEn: 'Education Assistant',
    titleHi: 'शिक्षा सहायक',
    shortEn: 'Education',
    shortHi: 'शिक्षा',
    descriptionEn:
      'Homework guidance, chapter explanations, concise study notes, and practice quizzes.',
    descriptionHi:
      'होमवर्क सहायता, अध्याय सारांश, अध्ययन नोट्स और अभ्यास प्रश्न।',
    capabilitiesEn: ['Chapter summaries', 'Structured notes', 'Practice questions', 'Exam prep'],
    capabilitiesHi: ['अध्याय सारांश', 'सुव्यवस्थित नोट्स', 'अभ्यास प्रश्न', 'परीक्षा तैयारी'],
    examplePromptEn: 'Create concise study notes and 5 practice questions on photosynthesis.',
    examplePromptHi: 'प्रकाश संश्लेषण पर संक्षिप्त नोट्स और 5 अभ्यास प्रश्न बनाएँ।',
  },
  {
    id: 'writing',
    titleEn: 'Writing Assistant',
    titleHi: 'लेखन सहायक',
    shortEn: 'Writing',
    shortHi: 'लेखन',
    descriptionEn:
      'Draft professional emails, articles, essays, summaries, and fix grammar effortlessly.',
    descriptionHi:
      'ईमेल, निबंध, लेख, सारांश लिखें और व्याकरण को आसानी से सुधारें।',
    capabilitiesEn: ['Emails & proposals', 'Essays & articles', 'Grammar correction', 'Tone refinement'],
    capabilitiesHi: ['ईमेल लेखन', 'निबंध व लेख', 'व्याकरण सुधार', 'भाषा शैली सुधार'],
    examplePromptEn: 'Draft a polite follow-up email after a software developer interview.',
    examplePromptHi: 'सॉफ़्टवेयर डेवलपर इंटरव्यू के बाद एक विनम्र फ़ॉलो-अप ईमेल लिखें।',
  },
];

export function getSolverMode(mode: SolverMode): SolverModeInfo {
  return SOLVER_MODES.find((m) => m.id === mode) ?? SOLVER_MODES[0];
}

export interface SuggestedPrompt {
  mode: SolverMode;
  title: string;
  prompt: string;
}

export function getSuggestedPrompts(language: Language): SuggestedPrompt[] {
  if (language === 'hi') {
    return [
      {
        mode: 'math',
        title: 'समीकरण हल करें',
        prompt: '2x² + 5x - 12 = 0 को चरण-दर-चरण हल करें और उत्तर सत्यापित करें।',
      },
      {
        mode: 'coding',
        title: 'Python कोड डिबग',
        prompt: 'पायथन में किसी सूची से डुप्लीकेट हटाने का सबसे साफ़ तरीका और समय जटिलता बताएँ।',
      },
      {
        mode: 'education',
        title: 'अध्ययन नोट्स बनाएँ',
        prompt: 'सौर मंडल के ग्रहों पर परीक्षा के लिए संक्षिप्त नोट्स और 5 प्रश्न तैयार करें।',
      },
      {
        mode: 'writing',
        title: 'पेशेवर ईमेल लिखें',
        prompt: 'अपने मैनेजर को प्रोजेक्ट की प्रगति बताने के लिए एक स्पष्ट और संक्षिप्त ईमेल लिखें।',
      },
    ];
  }

  return [
    {
      mode: 'math',
      title: 'Solve step by step',
      prompt: 'Solve 2x² + 5x - 12 = 0 step by step and verify both roots.',
    },
    {
      mode: 'coding',
      title: 'Clean code pattern',
      prompt: 'Explain async/await vs Promises in JavaScript with a practical fetch example.',
    },
    {
      mode: 'science',
      title: 'Biology explained',
      prompt: 'How does CRISPR gene editing work? Break it down into simple stages.',
    },
    {
      mode: 'writing',
      title: 'Draft sharp copy',
      prompt: 'Write a concise, polite email requesting a project deadline extension by three days.',
    },
  ];
}

export const ALLOWED_UPLOAD_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
] as const;

export function validateAttachmentFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.type as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number])) {
    return {
      ok: false,
      error: `Unsupported file type "${file.type || 'unknown'}". Please attach a PNG, JPEG, WebP, GIF image, or PDF document.`,
    };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'The selected file is empty.' };
  }
  if (file.size > FIELD_LIMITS.ATTACHMENT_BYTES_MAX) {
    return {
      ok: false,
      error: 'File is too large. Please choose an image or PDF smaller than 8 MB.',
    };
  }
  return { ok: true };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function generateSafeId(prefix = 'id'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'id';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${cleanPrefix}_${rand}`.slice(0, FIELD_LIMITS.ID_MAX);
}

export function deriveFallbackTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Chat';
  return cleaned.length > 52 ? `${cleaned.slice(0, 49).trim()}...` : cleaned;
}

export function filterConversations(
  conversations: ConversationRecord[],
  queryText: string
): ConversationRecord[] {
  const q = queryText.trim().toLowerCase();
  if (!q) return conversations;
  return conversations.filter(
    (c) =>
      c.title.toLowerCase().includes(q) ||
      c.lastMessagePreview.toLowerCase().includes(q) ||
      c.mode.toLowerCase().includes(q)
  );
}

export function formatConversationExport(
  conversation: { title: string; mode: SolverMode; language: Language },
  messages: ChatMessage[],
  format: 'md' | 'txt' | 'json'
): { content: string; mimeType: string; extension: string } {
  const safeBase = conversation.title || 'YOUR AI Conversation';

  if (format === 'json') {
    const payload = {
      app: 'YOUR AI',
      title: safeBase,
      mode: conversation.mode,
      language: conversation.language,
      exportedAt: new Date().toISOString(),
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
        attachment: m.attachmentName || undefined,
        createdAt: new Date(m.createdAt).toISOString(),
      })),
    };
    return {
      content: JSON.stringify(payload, null, 2),
      mimeType: 'application/json',
      extension: 'json',
    };
  }

  if (format === 'txt') {
    const lines = [
      `Your AI — ${safeBase}`,
      `Mode: ${conversation.mode} | Language: ${conversation.language}`,
      `Exported: ${new Date().toLocaleString()}`,
      '----------------------------------------',
      '',
    ];
    for (const m of messages) {
      const label = m.role === 'user' ? 'You' : 'Your AI';
      lines.push(`[${label}]`);
      if (m.attachmentName) lines.push(`Attachment: ${m.attachmentName}`);
      lines.push(m.content);
      lines.push('');
    }
    return {
      content: lines.join('\n'),
      mimeType: 'text/plain;charset=utf-8',
      extension: 'txt',
    };
  }

  const md = [
    `# ${safeBase}`,
    '',
    `> Exported from **Your AI** · Mode: ${conversation.mode} · Language: ${conversation.language}`,
    '',
  ];
  for (const m of messages) {
    const heading = m.role === 'user' ? '### You' : '### Your AI';
    md.push(heading);
    if (m.attachmentName) {
      md.push(`*Attachment: ${m.attachmentName}*`);
      md.push('');
    }
    md.push(m.content);
    md.push('');
    md.push('---');
    md.push('');
  }
  return {
    content: md.join('\n'),
    mimeType: 'text/markdown;charset=utf-8',
    extension: 'md',
  };
}
