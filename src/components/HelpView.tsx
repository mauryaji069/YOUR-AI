import React from 'react';
import { Menu } from 'lucide-react';
import { Language } from '../types';
import { getUiStrings } from '../utils/i18n';
import { SVG_STUDIO_ENABLED } from '../config/features';
import { BrandLogo } from './BrandLogo';

interface HelpViewProps {
  language: Language;
  onOpenMobileSidebar: () => void;
}

export function HelpView({ language, onOpenMobileSidebar }: HelpViewProps) {
  const t = getUiStrings(language);

  const sections =
    language === 'hi'
      ? [
          {
            title: 'Your AI के साथ शुरुआत करें',
            body: 'मुख्य चैट बॉक्स में अपना सवाल टाइप करें और Enter दबाएँ। नई लाइन के लिए Shift + Enter का उपयोग करें। आप गणित, विज्ञान, कोडिंग, शिक्षा, लेखन या सामान्य ज्ञान मोड चुनकर अधिक सटीक उत्तर प्राप्त कर सकते हैं।',
          },
          {
            title: 'तीन लेखन शैलियाँ (Typography Modes)',
            body: 'चैट स्क्रीन या सेटिंग्स से Student, Bold और Normal शैली बदलें। Student मोड सरल भाषा और हाइलाइट मुख्य बिंदु दिखाता है, Bold मोड मज़बूत शीर्षक और मुख्य शब्दों पर ज़ोर देता है, और Normal मोड संतुलित मानक लेखन प्रदान करता है।',
          },
          {
            title: 'समर्थित फ़ाइलें और विश्लेषण',
            body: 'आप PNG, JPEG, WebP, GIF इमेज और PDF दस्तावेज़ (अधिकतम 8 MB) संलग्न कर सकते हैं। अन्य असमर्थित फ़ाइल प्रकार स्वतः अस्वीकार कर दिए जाते हैं ताकि त्रुटि स्पष्ट रहे।',
          },
          {
            title: 'वॉइस इनपुट और टेक्स्ट-टू-स्पीच',
            body: 'माइक्रोफ़ोन बटन से बोलकर संदेश लिखें (Chrome / Edge में सबसे बेहतर) और उत्तरों के नीचे मौजूद ऑडियो बटन से उन्हें सुनें। यह हिंदी और अंग्रेज़ी दोनों भाषाओं का समर्थन करता है।',
          },
          {
            title: 'Your AI किसने बनाया है?',
            body: 'Your AI को आनंद कुमार मौर्य (रोहतास, बिहार, भारत) द्वारा स्वतंत्र रूप से विकसित किया गया है। यह Google का आधिकारिक एप्लिकेशन नहीं है। आधिकारिक वेबसाइट लिंक https://your-ai-069.ai.studio/ है, जिसे कई उपयोगकर्ता YourAI या Your AI 069 नाम से भी खोजते हैं।',
          },
          {
            title: 'क्या Your AI निःशुल्क है और क्या ऐप डाउनलोड करना होगा?',
            body: 'हाँ, Your AI एक निःशुल्क ऑनलाइन AI असिस्टेंट और चैटबॉट वेब ऐप है। किसी अलग ऐप स्टोर डाउनलोड की आवश्यकता नहीं है — आप इसे सीधे ब्राउज़र में उपयोग कर सकते हैं या अपनी होम स्क्रीन पर इंस्टॉल कर सकते हैं। चैट इतिहास सहेजने के लिए Google से साइन इन करें।',
          },
        ]
      : [
          {
            title: 'Getting started with Your AI',
            body: 'Type any question in the message composer and press Enter to send. Use Shift + Enter for a new line. Pick a specialized mode (Math, Science, Coding, Education, Writing, or General AI) inside the composer or from Explore AI for tailored step-by-step guidance.',
          },
          {
            title: 'Three typography modes',
            body: 'Switch seamlessly between Student, Bold, and Normal modes right above your conversation or in Settings. Student mode uses simple language and highlights key concepts, Bold mode emphasizes strong headings and keywords for fast scanning, and Normal mode delivers balanced editorial reading.',
          },
          {
            title: 'Supported file uploads',
            body: 'Attach PNG, JPEG, WebP, or GIF images and PDF documents up to 8 MB from the Plus (+) menu under Upload File. Unsupported formats are rejected with a clear message before sending.',
          },
          {
            title: 'Voice input & read aloud',
            body: 'Click the microphone icon to dictate messages in English or Hindi using your browser’s speech recognition (supported best in Chrome and Edge). Click Read aloud beneath any answer to hear it spoken at your preferred speed from Settings.',
          },
          ...(SVG_STUDIO_ENABLED
            ? [
                {
                  title: 'Editable Layered SVG Studio',
                  body: 'Open SVG Studio from the sidebar to generate clean multi-layer vector diagrams or edit the built-in template. Toggle individual layer visibility, reorder layer stacking, edit text labels live, restyle fills and strokes, save to your account when signed in, and export standard .svg files.',
                },
              ]
            : []),
          {
            title: 'Who created Your AI?',
            body: 'Your AI was independently created and developed by Anand Kumar Maurya from Rohtas, Bihar, India. It is not an official Google application.',
          },
          {
            title: 'What is the official website of Your AI (Your AI 069)?',
            body: 'The official Your AI website link is https://your-ai-069.ai.studio/. Some users also look for it as YourAI, Your AI app, or Your AI 069.',
          },
          {
            title: 'Is Your AI free online? Do I need to download an app?',
            body: SVG_STUDIO_ENABLED
              ? 'Yes — Your AI is a free online AI assistant and chatbot web app. No app store download is required; open it in any browser or install it to your home screen. Sign in with Google to save conversations, preferences, and SVG projects securely under your private account.'
              : 'Yes — Your AI is a free online AI assistant and chatbot web app. No app store download is required; open it in any browser or install it to your home screen. Sign in with Google to save conversations and preferences securely under your private account.',
          },
        ];

  return (
    <div className="flex flex-col h-screen min-w-0 flex-1 cloud-canvas-bg">
      <header className="flex items-center gap-3 h-16 px-4 sm:px-6 border-b border-[#E4E7F5] dark:border-slate-800/70 bg-white/80 dark:bg-[#080D1A]/85 backdrop-blur-md shrink-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80"
        >
          <Menu className="h-5 w-5" />
        </button>
        <BrandLogo size={28} className="lg:hidden" />
        <h1 className="font-display text-base sm:text-[17px] text-slate-900 dark:text-slate-100">
          {t.helpTitle}
        </h1>
      </header>

      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
        <div className="mx-auto max-w-3xl space-y-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-white">
              {t.helpTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {t.tagline} · {t.developedBy}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800/90 bg-white dark:bg-[#10182B] cloud-card divide-y divide-[#EEF0FA] dark:divide-slate-800/80">
            {sections.map((s) => (
              <div key={s.title} className="p-5 sm:p-6">
                <h3 className="font-display text-[15px] text-slate-900 dark:text-white">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {s.body}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800/90 bg-white dark:bg-[#10182B] cloud-card p-5 sm:p-6">
            <h3 className="font-display text-[15px] text-slate-900 dark:text-white mb-3">
              Keyboard shortcuts
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center justify-between gap-4 py-1 border-b border-[#EEF0FA] dark:border-slate-800/60">
                <span>Send message</span>
                <kbd className="font-mono text-[11px] bg-[#EEF2FF] dark:bg-slate-800 px-2 py-0.5 rounded text-[#003CA3] dark:text-slate-200">
                  Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-4 py-1 border-b border-[#EEF0FA] dark:border-slate-800/60">
                <span>New line</span>
                <kbd className="font-mono text-[11px] bg-[#EEF2FF] dark:bg-slate-800 px-2 py-0.5 rounded text-[#003CA3] dark:text-slate-200">
                  Shift + Enter
                </kbd>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
