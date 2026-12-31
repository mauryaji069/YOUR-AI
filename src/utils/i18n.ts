import { Language, ThinkingPhase, TypographyMode } from '../types';

export const TYPOGRAPHY_MODES: {
  id: TypographyMode;
  label: string;
  labelHi: string;
  desc: string;
  descHi: string;
}[] = [
  {
    id: 'student',
    label: 'Student',
    labelHi: 'स्टूडेंट',
    desc: 'Easy language, clear headings, step-by-step explanations & highlighted key concepts.',
    descHi: 'सरल भाषा, स्पष्ट शीर्षक, चरणबद्ध व्याख्या और मुख्य बिंदु हाइलाइट।',
  },
  {
    id: 'bold',
    label: 'Bold',
    labelHi: 'बोल्ड',
    desc: 'Strong section titles and emphasized keywords for fast, confident scanning.',
    descHi: 'तेज़ पढ़ने के लिए मज़बूत शीर्षक और मुख्य शब्दों पर विशेष ज़ोर।',
  },
  {
    id: 'normal',
    label: 'Normal',
    labelHi: 'सामान्य',
    desc: 'Balanced standard typography with natural paragraphs and clean spacing.',
    descHi: 'संतुलित पैराग्राफ और साफ़ स्पेसिंग के साथ मानक लेखन।',
  },
];

export function getThinkingLabel(phase: ThinkingPhase, language: Language | 'hinglish'): string {
  const en: Record<ThinkingPhase, string> = {
    understanding: 'Understanding your question...',
    thinking: 'Thinking...',
    analyzing: 'Analyzing information...',
    preparing: 'Preparing your answer...',
    writing: 'Writing your response...',
  };
  const hi: Record<ThinkingPhase, string> = {
    understanding: 'आपका प्रश्न समझा जा रहा है...',
    thinking: 'सोच रहा है...',
    analyzing: 'जानकारी का विश्लेषण हो रहा है...',
    preparing: 'आपका उत्तर तैयार हो रहा है...',
    writing: 'उत्तर लिखा जा रहा है...',
  };
  const hinglish: Record<ThinkingPhase, string> = {
    understanding: 'Aapka sawal samajh rahe hain...',
    thinking: 'Soch rahe hain...',
    analyzing: 'Information analyze kar rahe hain...',
    preparing: 'Answer ready kar rahe hain...',
    writing: 'Jawab likh rahe hain...',
  };
  if (language === 'hi') return hi[phase];
  if (language === 'hinglish') return hinglish[phase];
  return en[phase];
}

export function getStudyAidDisclaimer(medium: Language | 'hinglish'): string {
  if (medium === 'hi') {
    return 'AI अध्ययन सहायक — अंतिम तथ्यों की पुष्टि पाठ्यपुस्तकों, सिलेबस या शिक्षकों से करें।';
  }
  if (medium === 'hinglish') {
    return 'AI study aid — final facts textbooks, syllabus ya teachers se zaroor verify karein.';
  }
  return 'AI study aid — verify final facts with textbooks, syllabus, or teachers.';
}

export function getUiStrings(language: Language | 'hinglish') {
  const hi = language === 'hi';
  const hg = language === 'hinglish';
  return {
    brandTitle: 'Your AI',
    developedBy: 'Developed by Anand Kumar Maurya',
    tagline: 'Intelligence Beyond Limits.',
    newChat: hi ? 'नई चैट' : hg ? 'Nayi Chat' : 'New Chat',
    chatHistory: hi ? 'हाल की चैट' : hg ? 'Recent Chats' : 'Recent Chats',
    searchPlaceholder: hi ? 'चैट खोजें...' : hg ? 'Chats search karein...' : 'Search conversations...',
    guestSyncHint: hi
      ? 'विभिन्न डिवाइस पर चैट इतिहास सहेजने के लिए Google से साइन इन करें।'
      : hg
        ? 'Alag-alag devices par history save karne ke liye Google se sign in karein.'
        : 'Sign in with Google to save your conversations and preferences across sessions.',
    noChats: hi ? 'अभी कोई सहेजी गई चैट नहीं है।' : hg ? 'Abhi koi saved chat nahi hai.' : 'No conversations yet.',
    noMatches: hi ? 'कोई मिलती चैट नहीं मिली।' : hg ? 'Koi matching chat nahi mili.' : 'No matching conversations.',
    exploreAi: hi ? 'एक्सप्लोर AI' : hg ? 'Explore AI' : 'Explore AI',
    exploreTitle: hi ? 'विशेष AI मोड्स' : hg ? 'Special AI Modes' : 'Explore specialized AI modes',
    exploreSubtitle: hi
      ? 'सटीक और आसान उत्तरों के लिए अपना पसंदीदा सहायक मोड चुनें।'
      : hg
        ? 'Math, science, coding, study notes ya writing ke liye apna mode chunein.'
        : 'Pick a focused workspace tailored for math, science, coding, study notes, or writing.',
    startMode: hi ? 'इस मोड में शुरू करें' : hg ? 'Chat shuru karein' : 'Start chatting',
    svgStudio: hi ? 'SVG स्टूडियो' : 'SVG Studio',
    settings: hi ? 'सेटिंग्स' : 'Settings',
    settingsTitle: hi ? 'सेटिंग्स और प्राथमिकताएँ' : 'Settings',
    help: hi ? 'सहायता' : hg ? 'Help & Support' : 'Help & Support',
    helpTitle: hi ? 'सहायता और मार्गदर्शन' : 'Help & Support',
    signInGoogle: hi ? 'Google से साइन इन' : hg ? 'Google se Sign in' : 'Sign in with Google',
    signOut: hi ? 'साइन आउट' : 'Sign Out',
    welcomeTitle: 'Hello! I am Your AI.',
    welcomeSubtitle: 'Developed by Anand Kumar Maurya. How can I help you today?',
    composerPlaceholder: hi
      ? 'कुछ भी पूछें, या नोट्स/इमेज/PDF संलग्न करें...'
      : hg
        ? 'Kuch bhi poochhein, ya notes/image/PDF attach karein...'
        : 'Ask anything, or attach notes, an image, or PDF...',
    listening: hi ? 'सुन रहा हूँ... बोलिए' : hg ? 'Sun rahe hain... boliye' : 'Listening... speak now',
    attach: hi ? 'फ़ाइल संलग्न करें' : 'Attach image or PDF',
    voiceInput: hi ? 'वॉइस इनपुट' : 'Voice input',
    exportChat: hi ? 'एक्सपोर्ट' : 'Export',
    send: hi ? 'भेजें' : hg ? 'Bhejein' : 'Send',
    stop: hi ? 'रोकें' : hg ? 'Rokein' : 'Stop',
    copy: hi ? 'कॉपी' : 'Copy',
    copied: hi ? 'कॉपी हुआ' : hg ? 'Copy ho gaya' : 'Copied',
    regenerate: hi ? 'पुनः बनाएँ' : hg ? 'Dobara banayein' : 'Regenerate',
    save: hi ? 'सहेजें' : hg ? 'Save' : 'Save',
    cancel: hi ? 'रद्द करें' : hg ? 'Cancel' : 'Cancel',
    readAloud: hi ? 'सुनें' : hg ? 'Sunein' : 'Read aloud',
    stopReading: hi ? 'बंद करें' : hg ? 'Band karein' : 'Stop audio',
    clearHistory: hi ? 'सभी चैट हटाएँ' : 'Clear all history',
    clearChat: hi ? 'चैट साफ़ करें' : 'Clear chat',
    clearChatConfirm: hi ? 'इस चैट के सभी संदेश हटाएँ?' : 'Clear this conversation?',
    confirmClear: hi ? 'साफ़ करें' : 'Clear',
    disclaimer: hi
      ? 'AI अध्ययन सहायक — अंतिम तथ्यों की पुष्टि पाठ्यपुस्तकों, सिलेबस या शिक्षकों से करें।'
      : hg
        ? 'AI study aid — final facts textbooks, syllabus ya teachers se zaroor verify karein.'
        : 'AI study aid — verify final facts with textbooks, syllabus, or teachers.',
    typographyLabel: hi ? 'लेखन शैली' : hg ? 'Style' : 'Style',
  };
}
