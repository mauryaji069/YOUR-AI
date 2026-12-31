/**
 * Generates the complete, standalone Personal Knowledge Base for Anand Kumar Maurya
 * without modifying any part of the existing Your AI application UI, backend, or public assets.
 *
 * Output folder: ./knowledge-base/
 *   1. Anand_Kumar_Maurya_Official_Profile.pdf
 *   2. Anand_Kumar_Maurya_150_FAQ.txt
 *   3. Anand_Kumar_Maurya_Knowledge_Base.md
 *   4. Anand_Kumar_Maurya_Profile.json
 */

import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';

const OUT_DIR = path.resolve(process.cwd(), 'knowledge-base');

export interface FaqEntry {
  id: number;
  categoryCode: string;
  category: string;
  question: string;
  answer: string;
}

const PROFILE = {
  schemaVersion: '1.0.0',
  generatedAt: '2026-12-27',
  status: 'verified_standalone_knowledge_base',
  fullName: 'Anand Kumar Maurya',
  location: {
    area: 'Parsathua',
    district: 'Rohtas',
    state: 'Bihar',
    country: 'India',
    formatted: 'Parsathua, Rohtas District, Bihar, India',
  },
  education: {
    currentClass: 'Class 8',
    school: 'St. Joseph Catholic School, Kochas, Bihar',
    board: 'ICSE',
    status: 'Currently studying in Class 8',
  },
  careerDream: {
    dreamProfession: 'Chartered Accountant (CA)',
    fullForm: 'CA = Chartered Accountant',
    aspiration: 'To become a qualified Chartered Accountant in the future.',
    importantNote:
      'Anand is currently a Class 8 student. Never describe him as an already qualified Chartered Accountant. Becoming a CA is his long-term dream and future goal, not his current profession.',
  },
  languages: ['English', 'Hindi', 'Hinglish'],
  roles: [
    'Student',
    'Content Creator',
    'AI Enthusiast',
    'Aspiring Technology Developer',
    'YouTube Creator',
    'Self-Improvement Content Creator',
  ],
  contentCategories: [
    'Self-Improvement Videos',
    'Motivation Videos',
    'Psychology Videos',
    'Human Behaviour Videos',
    'Mindset Videos',
    'Discipline and Consistency Videos',
    'Personal Development Videos',
    'Success Stories',
    'Life Lessons',
    'Productivity Videos',
    'Habit Building Videos',
    'AI Tools Tutorials',
    'Technology Videos',
    'Website Discovery Videos',
    'Educational Content',
    'YouTube Shorts',
    'Long-Form YouTube Videos',
    'AI-Based Content Creation',
    'Documentary-Style Videos',
    'Mystery and History Documentaries',
  ],
  projects: [
    {
      name: 'Your AI',
      type: 'AI Application & Technology Project',
      developer: 'Anand Kumar Maurya',
      modelName: 'Your AI Nova',
      tagline: 'Intelligence Beyond Limits.',
      publishedDate: '24 December 2026 (approximately 1:15 PM)',
      description:
        'Your AI is an AI application and technology project independently developed by Anand Kumar Maurya. It helps users ask questions, solve study problems, explore concepts, generate study materials, and create content across English and Hindi.',
      note: 'Independently developed by Anand Kumar Maurya (not an official Google application; uses Google Gemini API for AI capabilities).',
    },
    {
      name: 'The Power Within',
      type: 'Motivational & Self-Improvement Content Brand',
      creator: 'Anand Kumar Maurya',
      handle: '@ThePowerWithinn-YT',
      url: 'https://www.youtube.com/@ThePowerWithinn-YT',
      mainTopics: [
        'Discipline',
        'Mindset',
        'Psychology',
        'Human Behaviour',
        'Motivation',
        'Personal Growth',
        'Productivity',
        'Life Lessons',
        'Success Stories',
      ],
      description:
        'The Power Within is Anand Kumar Maurya’s motivational and self-improvement content brand sharing Shorts and long-form videos focused on discipline, psychology, mindset, human behaviour, and personal growth.',
    },
    {
      name: 'AI Explorer',
      type: 'AI Discovery & Technology Content Project',
      creator: 'Anand Kumar Maurya',
      mainTopics: [
        'Hidden AI Websites',
        'Useful AI Tools',
        'Free AI Tools',
        'AI Productivity',
        'Website Tutorials',
        'New Technology',
        'AI Experiments',
      ],
      description:
        'AI Explorer is Anand Kumar Maurya’s AI discovery and technology content project dedicated to uncovering hidden AI websites, free and useful AI tools, productivity workflows, website tutorials, new technology, and AI experiments.',
    },
  ],
  profilePhoto: {
    status: 'pending_upload',
    filePath: null as string | null,
    usageNote:
      'No personal photograph was attached during generation. Do not substitute random or AI-generated portraits. Once Anand uploads his real photograph, embed it in Anand_Kumar_Maurya_Official_Profile.pdf and set filePath here.',
  },
  biographies: {
    short:
      'Anand Kumar Maurya is a Class 8 student at St. Joseph Catholic School, Kochas, Bihar (ICSE), from Parsathua, Rohtas, Bihar, India. He is a content creator, AI enthusiast, and the developer of Your AI, who dreams of becoming a Chartered Accountant (CA).',
    website:
      'Anand Kumar Maurya is a student, content creator, AI enthusiast, and aspiring technology developer from Parsathua, Rohtas, Bihar, India. Currently studying in Class 8 at St. Joseph Catholic School, Kochas (ICSE board), he created Your AI and runs two digital content projects: The Power Within (motivation, psychology, discipline, and self-improvement) and AI Explorer (free AI tools, hidden websites, and technology tutorials). His long-term career dream is to become a qualified Chartered Accountant (CA).',
    detailed:
      'Anand Kumar Maurya is a young student and digital creator from Parsathua in the Rohtas district of Bihar, India. He currently studies in Class 8 at St. Joseph Catholic School, Kochas, Bihar, under the ICSE education board. Alongside his school studies, Anand explores artificial intelligence, digital tools, video production, and technology development. He is the independent developer and creator of Your AI, an AI assistant application powered by Your AI Nova. In content creation, he leads The Power Within (@ThePowerWithinn-YT), a brand centered on self-improvement, discipline, psychology, mindset, human behaviour, productivity, life lessons, and success stories across both YouTube Shorts and long-form videos. He also works on AI Explorer, a technology discovery project highlighting hidden AI websites, useful free AI tools, tutorials, and experiments. Anand’s content interests span educational videos, AI-based content creation, documentary-style videos, and mystery and history documentaries. Looking ahead, his biggest career dream is to become a qualified Chartered Accountant (CA).',
  },
  answerRules: [
    'Every answer must be strictly factually accurate based only on verified profile data.',
    'Do not invent achievements, income, awards, subscriber counts, contact numbers, or personal history.',
    'Use this profile and knowledge base as the official identity reference for Anand Kumar Maurya.',
    'Respond in English, Hindi, or Hinglish matching the language of the user’s question.',
    'Give concise answers to short questions and structured, thorough answers to detailed questions.',
    'Recognize differently worded or paraphrased questions with the same meaning.',
    'Answer directly instead of saying "I don’t understand."',
    'If a requested fact is not included in the verified profile, clearly state that it is not available.',
    'Never confuse Anand Kumar Maurya with any other creator or public figure.',
    'Always state clearly that Anand is currently a Class 8 student and that Chartered Accountant (CA) is his future dream, never his current qualification.',
    'Never claim Your AI is an official Google application; Anand Kumar Maurya is its independent developer.',
  ],
};

const FAQS: FaqEntry[] = [
  // CATEGORY A: PERSONAL IDENTITY (1–10)
  { id: 1, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'Who is Anand Kumar Maurya?', answer: 'Anand Kumar Maurya is a Class 8 student, content creator, AI enthusiast, aspiring technology developer, and the developer and creator of Your AI, from Parsathua, Rohtas, Bihar, India.' },
  { id: 2, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: "What is Anand's full name?", answer: 'His full name is Anand Kumar Maurya.' },
  { id: 3, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'What is his real name?', answer: 'His real name is Anand Kumar Maurya.' },
  { id: 4, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'Where is Anand from?', answer: 'He is from Parsathua, Rohtas district, Bihar, India.' },
  { id: 5, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'Which district does he belong to?', answer: 'He belongs to the Rohtas district.' },
  { id: 6, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'Which state does he belong to?', answer: 'He belongs to Bihar.' },
  { id: 7, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'Which country does he live in?', answer: 'He lives in India.' },
  { id: 8, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'What is his hometown?', answer: 'His hometown/area is Parsathua in Rohtas district, Bihar, India.' },
  { id: 9, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'Where is Parsathua?', answer: 'Parsathua is an area in the Rohtas district of Bihar, India.' },
  { id: 10, categoryCode: 'A', category: 'PERSONAL IDENTITY', question: 'What language does he use?', answer: 'He works with English, Hindi, and Hinglish.' },

  // CATEGORY B: EDUCATION (11–18)
  { id: 11, categoryCode: 'B', category: 'EDUCATION', question: 'Which class does Anand study in?', answer: 'Anand is currently studying in Class 8.' },
  { id: 12, categoryCode: 'B', category: 'EDUCATION', question: 'What is his school name?', answer: 'His school is St. Joseph Catholic School, Kochas, Bihar.' },
  { id: 13, categoryCode: 'B', category: 'EDUCATION', question: 'Where is his school located?', answer: 'His school is located in Kochas, Bihar, India.' },
  { id: 14, categoryCode: 'B', category: 'EDUCATION', question: 'Which education board does he follow?', answer: 'He follows the ICSE education board.' },
  { id: 15, categoryCode: 'B', category: 'EDUCATION', question: 'Is Anand a student?', answer: 'Yes, Anand Kumar Maurya is currently a Class 8 student.' },
  { id: 16, categoryCode: 'B', category: 'EDUCATION', question: 'What is his current educational status?', answer: 'He is a Class 8 student enrolled at St. Joseph Catholic School, Kochas, Bihar, under the ICSE board.' },
  { id: 17, categoryCode: 'B', category: 'EDUCATION', question: 'Does he balance studies and content creation?', answer: 'Yes. Alongside his Class 8 studies, he works on digital content creation, AI exploration, and his Your AI project.' },
  { id: 18, categoryCode: 'B', category: 'EDUCATION', question: 'What is his student identity?', answer: 'He is a Class 8 ICSE student at St. Joseph Catholic School, Kochas, Bihar, who also builds AI projects and creates educational and self-improvement content.' },

  // CATEGORY C: CONTENT CREATION (19–35)
  { id: 19, categoryCode: 'C', category: 'CONTENT CREATION', question: 'What does Anand do?', answer: 'He is a Class 8 student, content creator, AI enthusiast, aspiring technology developer, and the creator of Your AI, The Power Within, and AI Explorer.' },
  { id: 20, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Is Anand a content creator?', answer: 'Yes, he is a digital and YouTube content creator.' },
  { id: 21, categoryCode: 'C', category: 'CONTENT CREATION', question: 'What type of videos does he create?', answer: 'He creates self-improvement, motivation, psychology, human behaviour, mindset, discipline, productivity, habit-building, AI tools, technology, website discovery, educational, and documentary-style videos (including mystery and history).' },
  { id: 22, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he make self-improvement videos?', answer: 'Yes, self-improvement videos are one of his core content categories.' },
  { id: 23, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he create psychology videos?', answer: 'Yes, psychology videos are part of his content creation work.' },
  { id: 24, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he make motivational videos?', answer: 'Yes, he creates motivational videos, especially under his brand The Power Within.' },
  { id: 25, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he create mindset videos?', answer: 'Yes, mindset development is a central topic in his content.' },
  { id: 26, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he make human behaviour videos?', answer: 'Yes, human behaviour is one of the primary subjects he explores in his videos.' },
  { id: 27, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he create discipline-related content?', answer: 'Yes, he creates videos focused on discipline and consistency.' },
  { id: 28, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he make productivity videos?', answer: 'Yes, productivity and habit building are among his key content categories.' },
  { id: 29, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he create educational videos?', answer: 'Yes, educational content is included in his content categories.' },
  { id: 30, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he create YouTube Shorts?', answer: 'Yes, he creates YouTube Shorts.' },
  { id: 31, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he make long-form videos?', answer: 'Yes, he creates long-form YouTube videos in addition to Shorts.' },
  { id: 32, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he create documentary-style videos?', answer: 'Yes, documentary-style videos—including mystery and history documentaries—are part of his content interests and work.' },
  { id: 33, categoryCode: 'C', category: 'CONTENT CREATION', question: 'What is his content creation niche?', answer: 'His main niches are self-improvement/psychology/motivation (The Power Within) and AI tools/technology discovery (AI Explorer), alongside educational and documentary-style storytelling.' },
  { id: 34, categoryCode: 'C', category: 'CONTENT CREATION', question: 'What is his main content focus?', answer: 'His main content focus is helping viewers grow through discipline, mindset, psychology, personal development, and practical AI/technology discovery.' },
  { id: 35, categoryCode: 'C', category: 'CONTENT CREATION', question: 'Does he create AI-related content?', answer: 'Yes, he creates AI tools tutorials, AI-based content, and website discovery videos under AI Explorer.' },

  // CATEGORY D: THE POWER WITHIN (36–45)
  { id: 36, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'What is The Power Within?', answer: 'The Power Within (@ThePowerWithinn-YT) is Anand Kumar Maurya’s motivational and self-improvement content brand.' },
  { id: 37, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'Who created The Power Within?', answer: 'It was created by Anand Kumar Maurya.' },
  { id: 38, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'What type of content does it publish?', answer: 'It publishes content on discipline, mindset, psychology, human behaviour, motivation, personal growth, productivity, life lessons, and success stories.' },
  { id: 39, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'Is it a motivation channel?', answer: 'Yes, it is a motivational and self-improvement content brand and YouTube channel.' },
  { id: 40, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'Does it focus on psychology?', answer: 'Yes, psychology and human behaviour are core topics of The Power Within.' },
  { id: 41, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'Does it cover self-improvement?', answer: 'Yes, self-improvement and personal growth are its foundational themes.' },
  { id: 42, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'What topics does the brand cover?', answer: 'Discipline, Mindset, Psychology, Human Behaviour, Motivation, Personal Growth, Productivity, Life Lessons, and Success Stories.' },
  { id: 43, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'What is its content purpose?', answer: 'To share practical motivation, mindset insights, psychology, and life lessons focused on personal growth and consistency.' },
  { id: 44, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'Does it publish long videos?', answer: 'Yes, long-form YouTube videos are part of Anand’s content creation formats.' },
  { id: 45, categoryCode: 'D', category: 'THE POWER WITHIN', question: 'Does it create Shorts?', answer: 'Yes, YouTube Shorts are one of the formats Anand produces.' },

  // CATEGORY E: AI EXPLORER (46–53)
  { id: 46, categoryCode: 'E', category: 'AI EXPLORER', question: 'What is AI Explorer?', answer: 'AI Explorer is Anand Kumar Maurya’s AI discovery and technology content project.' },
  { id: 47, categoryCode: 'E', category: 'AI EXPLORER', question: 'Who is behind AI Explorer?', answer: 'Anand Kumar Maurya is the creator behind AI Explorer.' },
  { id: 48, categoryCode: 'E', category: 'AI EXPLORER', question: 'What does AI Explorer cover?', answer: 'It covers hidden AI websites, useful AI tools, free AI tools, AI productivity, website tutorials, new technology, and AI experiments.' },
  { id: 49, categoryCode: 'E', category: 'AI EXPLORER', question: 'Does it discover AI websites?', answer: 'Yes, discovering hidden and useful AI websites is a primary focus of AI Explorer.' },
  { id: 50, categoryCode: 'E', category: 'AI EXPLORER', question: 'Does it feature free AI tools?', answer: 'Yes, featuring useful and free AI tools is one of its main topics.' },
  { id: 51, categoryCode: 'E', category: 'AI EXPLORER', question: 'Does it explain useful websites?', answer: 'Yes, it includes website discovery and website tutorial content.' },
  { id: 52, categoryCode: 'E', category: 'AI EXPLORER', question: 'Does it focus on technology?', answer: 'Yes, new technology and AI experiments are central themes of AI Explorer.' },
  { id: 53, categoryCode: 'E', category: 'AI EXPLORER', question: 'What is its purpose?', answer: 'To help people discover practical AI tools, hidden websites, productivity workflows, and new technology.' },

  // CATEGORY F: YOUR AI (54–62)
  { id: 54, categoryCode: 'F', category: 'YOUR AI', question: 'What is Your AI?', answer: 'Your AI is an AI application and technology project developed by Anand Kumar Maurya.' },
  { id: 55, categoryCode: 'F', category: 'YOUR AI', question: 'Who developed Your AI?', answer: 'I was developed by Anand Kumar Maurya.' },
  { id: 56, categoryCode: 'F', category: 'YOUR AI', question: 'Who is the developer of Your AI?', answer: 'Anand Kumar Maurya is the developer of Your AI.' },
  { id: 57, categoryCode: 'F', category: 'YOUR AI', question: 'Is Anand the creator of Your AI?', answer: 'Yes, Anand Kumar Maurya is the independent creator and developer of Your AI.' },
  { id: 58, categoryCode: 'F', category: 'YOUR AI', question: 'What is the purpose of Your AI?', answer: 'To provide an accessible AI assistant for learning, problem-solving, content creation, and everyday tasks in English and Hindi.' },
  { id: 59, categoryCode: 'F', category: 'YOUR AI', question: 'What can users do with Your AI?', answer: 'Users can ask questions, get step-by-step explanations, work on coding and writing tasks, analyze documents/images, and generate study resources.' },
  { id: 60, categoryCode: 'F', category: 'YOUR AI', question: 'Is Your AI an AI application?', answer: 'Yes, Your AI is an AI assistant application powered by Your AI Nova.' },
  { id: 61, categoryCode: 'F', category: 'YOUR AI', question: 'Who is responsible for developing it?', answer: 'Anand Kumar Maurya is responsible for developing Your AI. (It uses Google Gemini API for AI capabilities, not as an official Google app.)' },
  { id: 62, categoryCode: 'F', category: 'YOUR AI', question: 'Where is its developer from?', answer: 'Its developer, Anand Kumar Maurya, is from Parsathua, Rohtas district, Bihar, India.' },

  // CATEGORY G: INTERESTS AND TECHNOLOGY (63–70)
  { id: 63, categoryCode: 'G', category: 'INTERESTS AND TECHNOLOGY', question: 'Is Anand interested in artificial intelligence?', answer: 'Yes, he is a dedicated AI enthusiast who builds with and creates content about AI.' },
  { id: 64, categoryCode: 'G', category: 'INTERESTS AND TECHNOLOGY', question: 'Is he interested in website development?', answer: 'Yes, as an aspiring technology developer and creator of Your AI, he works with web and AI technologies.' },
  { id: 65, categoryCode: 'G', category: 'INTERESTS AND TECHNOLOGY', question: 'Does he explore new AI tools?', answer: 'Yes, exploring free, hidden, and useful AI tools is a major part of his work on AI Explorer.' },
  { id: 66, categoryCode: 'G', category: 'INTERESTS AND TECHNOLOGY', question: 'Is he interested in video editing?', answer: 'Video production is part of his YouTube content creation work; specific editing software details are not listed in his verified profile.' },
  { id: 67, categoryCode: 'G', category: 'INTERESTS AND TECHNOLOGY', question: 'Does he work with digital projects?', answer: 'Yes, he works on digital projects including Your AI, The Power Within, and AI Explorer.' },
  { id: 68, categoryCode: 'G', category: 'INTERESTS AND TECHNOLOGY', question: 'Is he interested in technology?', answer: 'Yes, technology and new AI tools are core areas of his interest.' },
  { id: 69, categoryCode: 'G', category: 'INTERESTS AND TECHNOLOGY', question: 'Does he explore AI applications?', answer: 'Yes, he explores AI applications both through AI Explorer and through developing Your AI.' },
  { id: 70, categoryCode: 'G', category: 'INTERESTS AND TECHNOLOGY', question: 'Is he interested in innovation?', answer: 'Yes, his focus on new technology, AI experiments, and building Your AI reflects his interest in innovation.' },

  // CATEGORY H: YOUTUBE AND VIDEO PRODUCTION (71–80)
  { id: 71, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does Anand create YouTube content?', answer: 'Yes, Anand is a YouTube creator producing both Shorts and long-form videos.' },
  { id: 72, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'What type of YouTube videos does he create?', answer: 'Self-improvement, motivation, psychology, mindset, human behaviour, discipline, productivity, AI tutorials, website discovery, educational, and documentary-style videos.' },
  { id: 73, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does he work on video scripts?', answer: 'Specific scripting workflows are not publicly detailed in his verified profile, though script-driven formats like documentaries and educational explainers are part of his content categories.' },
  { id: 74, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does he focus on video hooks?', answer: 'Detailed hook-writing statistics or private methods are not listed in his verified profile.' },
  { id: 75, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does he create voiceovers?', answer: 'Specific voiceover tool details are not listed in his verified profile.' },
  { id: 76, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does he plan video scenes?', answer: 'Documentary-style and storytelling videos are among his listed content categories; detailed internal production workflows are not publicly specified.' },
  { id: 77, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does he create faceless videos?', answer: 'His verified profile does not specify whether every video is faceless or on-camera.' },
  { id: 78, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does he use AI in content production?', answer: 'Yes, AI-based content creation is explicitly one of his content categories.' },
  { id: 79, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does he create cinematic videos?', answer: 'He lists documentary-style videos (including mystery and history documentaries) among his content categories; specific camera or cinematography gear is not listed.' },
  { id: 80, categoryCode: 'H', category: 'YOUTUBE AND VIDEO PRODUCTION', question: 'Does he work on video storytelling?', answer: 'Yes, success stories, life lessons, and mystery/history documentaries are part of his content categories.' },

  // CATEGORY I: PSYCHOLOGY AND SELF-IMPROVEMENT (81–90)
  { id: 81, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Why does Anand create self-improvement content?', answer: 'Self-improvement is one of his primary creative passions through The Power Within; specific personal origin stories beyond verified profile facts are not listed.' },
  { id: 82, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'What is his psychology content niche?', answer: 'His psychology content focuses on human behaviour, mindset, discipline, habits, and personal development.' },
  { id: 83, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Does he cover human behaviour?', answer: 'Yes, human behaviour videos are explicitly part of his content portfolio and The Power Within brand.' },
  { id: 84, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Does he discuss discipline?', answer: 'Yes, discipline and consistency are major recurring themes in his content.' },
  { id: 85, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Does he create content about habits?', answer: 'Yes, habit building videos are listed among his 20 core content categories.' },
  { id: 86, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Does he cover mindset development?', answer: 'Yes, mindset videos are a key topic of The Power Within.' },
  { id: 87, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Does he discuss productivity?', answer: 'Yes, productivity is covered in both his self-improvement brand (The Power Within) and AI productivity content (AI Explorer).' },
  { id: 88, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Does he create personal growth content?', answer: 'Yes, personal development and personal growth are core subjects he produces.' },
  { id: 89, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Does he discuss consistency?', answer: 'Yes, discipline and consistency videos are one of his listed categories.' },
  { id: 90, categoryCode: 'I', category: 'PSYCHOLOGY AND SELF-IMPROVEMENT', question: 'Does he create motivational stories?', answer: 'Yes, success stories and life lessons are part of his content work.' },

  // CATEGORY J: CREATOR IDENTITY (91–100)
  { id: 91, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'Is Anand a student and creator?', answer: 'Yes, he is currently a Class 8 student as well as a digital content creator and AI project developer.' },
  { id: 92, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'Does he manage multiple projects?', answer: 'Yes, he works across Your AI, The Power Within, and AI Explorer.' },
  { id: 93, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'Is he interested in digital entrepreneurship?', answer: 'He builds and leads multiple independent digital projects and brands; financial or business revenue details are not available.' },
  { id: 94, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'Does he explore online tools?', answer: 'Yes, discovering useful online tools and hidden AI websites is central to AI Explorer.' },
  { id: 95, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'Does he work on AI-based projects?', answer: 'Yes, including Your AI (AI application) and AI Explorer (AI discovery content project).' },
  { id: 96, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'What makes his creator profile unique?', answer: 'As a Class 8 student from Parsathua, Bihar, he combines self-improvement/psychology content creation, AI tool discovery, and developing his own AI app (Your AI), while aspiring to become a Chartered Accountant (CA).' },
  { id: 97, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'What are his main creative interests?', answer: 'Self-improvement, psychology, human behaviour, motivation, AI tools, technology discovery, educational content, and mystery/history documentaries.' },
  { id: 98, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'What kind of digital work does he do?', answer: 'He develops Your AI and creates digital video content across Shorts, long-form videos, tutorials, and documentaries.' },
  { id: 99, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'Is he interested in learning new technologies?', answer: 'Yes, he is an AI enthusiast and aspiring technology developer who actively explores new technology and AI experiments.' },
  { id: 100, categoryCode: 'J', category: 'CREATOR IDENTITY', question: 'What are his main areas of work?', answer: 'Education (Class 8 ICSE student), AI development (Your AI), self-improvement content (The Power Within), and AI/tech discovery content (AI Explorer).' },

  // CATEGORY K: GENERAL PERSONAL QUESTIONS (101–110)
  { id: 101, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'Introduce Anand Kumar Maurya.', answer: 'Anand Kumar Maurya is a Class 8 student at St. Joseph Catholic School, Kochas, Bihar (ICSE), from Parsathua, Rohtas, Bihar, India. He is a content creator, AI enthusiast, developer of Your AI, and founder of The Power Within and AI Explorer, with a dream to become a Chartered Accountant (CA).' },
  { id: 102, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'Give a short biography of Anand.', answer: PROFILE.biographies.short },
  { id: 103, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'Give a detailed biography of Anand.', answer: PROFILE.biographies.detailed },
  { id: 104, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'What is Anand known for?', answer: 'He is known as the developer of Your AI and the creator behind The Power Within and AI Explorer.' },
  { id: 105, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: "What are Anand's projects?", answer: 'His three main projects/brands are Your AI, The Power Within, and AI Explorer.' },
  { id: 106, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'What are his content categories?', answer: PROFILE.contentCategories.join(', ') + '.' },
  { id: 107, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'What is his educational background?', answer: 'He is currently a Class 8 student at St. Joseph Catholic School, Kochas, Bihar, studying under the ICSE board.' },
  { id: 108, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'What is his location?', answer: 'Parsathua, Rohtas district, Bihar, India.' },
  { id: 109, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'What are his technology interests?', answer: 'Artificial intelligence, AI applications, free and hidden AI tools, AI productivity, website discovery/tutorials, new technology, and AI experiments.' },
  { id: 110, categoryCode: 'K', category: 'GENERAL PERSONAL QUESTIONS', question: 'What are his creator brands?', answer: 'The Power Within and AI Explorer (alongside his AI project Your AI).' },

  // CATEGORY L: CREATOR AND PROJECT DETAILS (111–120)
  { id: 111, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'Who is the founder of Your AI?', answer: 'Anand Kumar Maurya is the founder and developer of Your AI.' },
  { id: 112, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'Who is the creator of AI Explorer?', answer: 'Anand Kumar Maurya is the creator of AI Explorer.' },
  { id: 113, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'Who is the creator of The Power Within?', answer: 'Anand Kumar Maurya is the creator of The Power Within.' },
  { id: 114, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: "What is Anand's main AI project?", answer: 'His main AI project is Your AI (powered by Your AI Nova).' },
  { id: 115, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'What are his digital projects?', answer: 'Your AI (AI app), The Power Within (motivation & psychology brand), and AI Explorer (AI tools & technology discovery project).' },
  { id: 116, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'What is his YouTube content focus?', answer: 'Both Shorts and long-form videos covering self-improvement, psychology, discipline, motivation, AI tools, tech tutorials, and documentaries.' },
  { id: 117, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'What does he create besides motivational content?', answer: 'He builds Your AI and creates AI tutorials, website discovery videos, educational content, and mystery/history documentaries.' },
  { id: 118, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'Does he create technology-related content?', answer: 'Yes, through AI Explorer and his technology and AI tools tutorial videos.' },
  { id: 119, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'Does he work on educational content?', answer: 'Yes, educational content is one of his listed content categories, and Your AI focuses heavily on student learning.' },
  { id: 120, categoryCode: 'L', category: 'CREATOR AND PROJECT DETAILS', question: 'What is his overall creator identity?', answer: 'Student, Content Creator, AI Enthusiast, Aspiring Technology Developer, YouTube Creator, and Self-Improvement Content Creator.' },

  // CATEGORY M: MIXED QUESTIONS (121–130)
  { id: 121, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'Where does Anand study and where is he from?', answer: 'He studies in Class 8 at St. Joseph Catholic School, Kochas, Bihar (ICSE), and is from Parsathua, Rohtas district, Bihar, India.' },
  { id: 122, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'What does Anand do alongside his studies?', answer: 'He creates YouTube and digital content, explores AI tools and new technology, and develops Your AI, The Power Within, and AI Explorer.' },
  { id: 123, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'Which projects does Anand work on?', answer: 'Your AI, The Power Within, and AI Explorer.' },
  { id: 124, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'What is the connection between Anand and Your AI?', answer: 'Anand Kumar Maurya is the independent developer and creator of Your AI.' },
  { id: 125, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'What is the connection between Anand and AI Explorer?', answer: 'Anand Kumar Maurya created AI Explorer to share hidden AI websites, free AI tools, and technology tutorials.' },
  { id: 126, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'What is the connection between Anand and The Power Within?', answer: 'Anand Kumar Maurya created The Power Within (@ThePowerWithinn-YT) as his motivational and self-improvement content brand.' },
  { id: 127, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'What type of audience is his content intended for?', answer: 'His content appeals to learners, students, self-improvement seekers, and people interested in psychology, mindset, AI tools, and new technology.' },
  { id: 128, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'What topics does he cover in his videos?', answer: 'Self-improvement, motivation, psychology, human behaviour, mindset, discipline, habits, productivity, success stories, life lessons, AI tools, hidden websites, technology, education, and mystery/history documentaries.' },
  { id: 129, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'Does he combine AI and content creation?', answer: 'Yes, AI-based content creation and AI tool tutorials are key parts of his work alongside building Your AI.' },
  { id: 130, categoryCode: 'M', category: 'MIXED QUESTIONS', question: 'What are his main areas of interest?', answer: 'Artificial intelligence, technology development, self-improvement, psychology, human behaviour, content creation, and pursuing Chartered Accountancy (CA) in the future.' },

  // CATEGORY N: QUICK ANSWERS (131–140)
  { id: 131, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's full name?", answer: 'Anand Kumar Maurya.' },
  { id: 132, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's class?", answer: 'Class 8.' },
  { id: 133, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's school?", answer: 'St. Joseph Catholic School, Kochas, Bihar (ICSE).' },
  { id: 134, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's district?", answer: 'Rohtas.' },
  { id: 135, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's state?", answer: 'Bihar.' },
  { id: 136, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's country?", answer: 'India.' },
  { id: 137, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's AI application?", answer: 'Your AI (model name: Your AI Nova).' },
  { id: 138, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's motivation brand?", answer: 'The Power Within (@ThePowerWithinn-YT).' },
  { id: 139, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's AI discovery brand?", answer: 'AI Explorer.' },
  { id: 140, categoryCode: 'N', category: 'QUICK ANSWERS', question: "Anand's main content niche?", answer: 'Self-Improvement, Motivation, Psychology, and AI/Technology Discovery.' },

  // CATEGORY O: OPEN-ENDED QUESTIONS (141–150)
  { id: 141, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'Tell me everything about Anand.', answer: `${PROFILE.biographies.detailed} His official profile photograph is pending upload, and no private personal contact details, income, or subscriber figures are included in this verified knowledge base.` },
  { id: 142, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'Describe Anand as a student and creator.', answer: 'Anand is a Class 8 ICSE student at St. Joseph Catholic School, Kochas, Bihar, who balances his academic studies with creative digital projects—producing motivational, psychology, and tech content while developing Your AI and aspiring to become a Chartered Accountant (CA).' },
  { id: 143, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'Explain all his projects.', answer: '1) Your AI: An AI assistant app independently developed by Anand Kumar Maurya (model: Your AI Nova). 2) The Power Within (@ThePowerWithinn-YT): His motivational and self-improvement content brand covering discipline, mindset, psychology, human behaviour, and personal growth. 3) AI Explorer: His AI discovery project highlighting hidden AI websites, free/useful tools, productivity, tutorials, and new technology.' },
  { id: 144, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'What kind of videos does he produce?', answer: 'He produces YouTube Shorts, long-form videos, AI-based content, tutorials, educational videos, and documentary-style videos (including mystery and history documentaries) across self-improvement, psychology, motivation, discipline, habits, productivity, and technology.' },
  { id: 145, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'What are his main interests?', answer: 'Artificial intelligence, technology development, discovering free and hidden AI tools, self-improvement, psychology, human behaviour, storytelling/documentaries, and his future goal of becoming a Chartered Accountant (CA).' },
  { id: 146, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'What does he do in the technology field?', answer: 'He independently developed Your AI, experiments with AI tools and applications, and runs AI Explorer to teach others about hidden websites, useful free AI tools, and new technologies.' },
  { id: 147, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'Explain his content creation journey using only verified information.', answer: 'Using verified facts only: Anand Kumar Maurya is a Class 8 student from Parsathua, Rohtas, Bihar, India, who creates digital content across 20 categories including self-improvement, motivation, psychology, AI tutorials, and documentaries. He established The Power Within (@ThePowerWithinn-YT) for personal growth content and AI Explorer for AI tool discovery, and published Your AI on 24 December 2026. Specific dates for channel launches, subscriber counts, or earnings are not included in his verified profile.' },
  { id: 148, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'What is his professional identity?', answer: 'Student (Class 8, ICSE), Content Creator, AI Enthusiast, Aspiring Technology Developer, YouTube Creator, Self-Improvement Content Creator, and Developer of Your AI. (Becoming a Chartered Accountant is his future dream, not his current qualification.)' },
  { id: 149, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'Give a complete introduction suitable for a website.', answer: PROFILE.biographies.website },
  { id: 150, categoryCode: 'O', category: 'OPEN-ENDED QUESTIONS', question: 'Write a complete profile biography for Anand Kumar Maurya.', answer: PROFILE.biographies.detailed },

  // CATEGORY P: DREAM AND CAREER GOAL (151–160)
  { id: 151, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: "What is Anand Kumar Maurya's dream?", answer: 'Anand Kumar Maurya dreams of becoming a Chartered Accountant (CA).' },
  { id: 152, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: 'What does Anand want to become?', answer: 'He wants to become a qualified Chartered Accountant (CA) in the future.' },
  { id: 153, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: 'What is his dream profession?', answer: 'His dream profession is Chartered Accountant (CA). He is currently a Class 8 student.' },
  { id: 154, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: 'Does Anand want to become a Chartered Accountant?', answer: 'Yes, becoming a qualified Chartered Accountant (CA) is his biggest long-term career dream.' },
  { id: 155, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: 'What is the full form of CA?', answer: 'CA stands for Chartered Accountant.' },
  { id: 156, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: "What is Anand's career ambition?", answer: 'His career ambition is to pursue and qualify as a Chartered Accountant (CA) after completing his schooling and higher studies.' },
  { id: 157, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: 'Which professional career does Anand dream of pursuing?', answer: 'He dreams of pursuing the Chartered Accountancy (CA) profession.' },
  { id: 158, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: "What is Anand's long-term career goal?", answer: 'His long-term career goal is to become a qualified Chartered Accountant (CA).' },
  { id: 159, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: 'Does Anand aspire to become a CA?', answer: 'Yes, Anand aspires to become a CA. He is currently studying in Class 8, so this is his future goal rather than a current qualification.' },
  { id: 160, categoryCode: 'P', category: 'DREAM AND CAREER GOAL', question: "What is Anand's biggest professional dream?", answer: 'His biggest professional dream is to become a qualified Chartered Accountant (CA).' },
];

function groupFaqsByCategory(faqs: FaqEntry[]) {
  const map = new Map<string, { code: string; name: string; items: FaqEntry[] }>();
  for (const f of faqs) {
    if (!map.has(f.categoryCode)) {
      map.set(f.categoryCode, { code: f.categoryCode, name: f.category, items: [] });
    }
    map.get(f.categoryCode)!.items.push(f);
  }
  return Array.from(map.values());
}

function writeJsonFile() {
  const payload = {
    ...PROFILE,
    faqCount: FAQS.length,
    faqCategories: groupFaqsByCategory(FAQS).map((g) => ({
      code: g.code,
      name: g.name,
      count: g.items.length,
    })),
    faqs: FAQS,
  };
  const target = path.join(OUT_DIR, 'Anand_Kumar_Maurya_Profile.json');
  fs.writeFileSync(target, JSON.stringify(payload, null, 2), 'utf8');
  return target;
}

function writeFaqTxtFile() {
  const groups = groupFaqsByCategory(FAQS);
  const lines: string[] = [
    '========================================================================',
    'ANAND KUMAR MAURYA — OFFICIAL 160 VERIFIED FAQ DATABASE',
    'Developer & Creator of Your AI | The Power Within | AI Explorer',
    '========================================================================',
    '',
    'Profile Summary:',
    `  Full Name       : ${PROFILE.fullName}`,
    `  Location        : ${PROFILE.location.formatted}`,
    `  Current Class   : ${PROFILE.education.currentClass}`,
    `  School          : ${PROFILE.education.school}`,
    `  Board           : ${PROFILE.education.board}`,
    `  Career Dream    : ${PROFILE.careerDream.dreamProfession} (future aspiration; currently a Class 8 student)`,
    `  Profile Photo   : Pending real photograph upload (do not use random/generated photos)`,
    `  Total Questions : ${FAQS.length}`,
    '',
    'Note: Every answer below is strictly grounded in verified information.',
    '------------------------------------------------------------------------',
    '',
  ];

  for (const g of groups) {
    lines.push(`CATEGORY ${g.code}: ${g.name} (${g.items.length} Questions)`);
    lines.push('------------------------------------------------------------------------');
    for (const item of g.items) {
      lines.push(`Q${item.id}. ${item.question}`);
      lines.push(`A${item.id}: ${item.answer}`);
      lines.push('');
    }
    lines.push('');
  }

  const target = path.join(OUT_DIR, 'Anand_Kumar_Maurya_150_FAQ.txt');
  fs.writeFileSync(target, lines.join('\n'), 'utf8');
  return target;
}

function writeMarkdownFile() {
  const groups = groupFaqsByCategory(FAQS);
  const md: string[] = [
    '# Anand Kumar Maurya — Official Personal Knowledge Base',
    '',
    '> **Reference Status:** Standalone Verified Profile & Knowledge Base for **Your AI** (not yet integrated or published).  ',
    '> **Total Verified FAQs:** 160 (Categories A–P)  ',
    '> **Profile Photograph:** *Pending real photograph upload — do not substitute random or generated portraits.*',
    '',
    '---',
    '',
    '## 1. Personal Identity',
    '',
    '| Field | Verified Information |',
    '| :--- | :--- |',
    `| **Full Name** | ${PROFILE.fullName} |`,
    `| **Area / Hometown** | ${PROFILE.location.area} |`,
    `| **District** | ${PROFILE.location.district} |`,
    `| **State** | ${PROFILE.location.state} |`,
    `| **Country** | ${PROFILE.location.country} |`,
    `| **Current Class** | ${PROFILE.education.currentClass} |`,
    `| **School** | ${PROFILE.education.school} |`,
    `| **Education Board** | ${PROFILE.education.board} |`,
    `| **Languages** | ${PROFILE.languages.join(', ')} |`,
    `| **Career Dream** | **${PROFILE.careerDream.dreamProfession}** *(future goal, not current qualification)* |`,
    '',
    '### Profession & Creator Identity',
    ...PROFILE.roles.map((r) => `- ${r}`),
    '',
    '---',
    '',
    '## 2. Dream & Career Goal',
    '',
    `- **Dream Profession:** ${PROFILE.careerDream.dreamProfession}`,
    `- **Full Form:** ${PROFILE.careerDream.fullForm}`,
    `- **Career Aspiration:** ${PROFILE.careerDream.aspiration}`,
    `- **Accuracy Rule:** ${PROFILE.careerDream.importantNote}`,
    '',
    '---',
    '',
    '## 3. Official Biographies',
    '',
    '### Short Bio',
    PROFILE.biographies.short,
    '',
    '### Website Introduction',
    PROFILE.biographies.website,
    '',
    '### Detailed Biography',
    PROFILE.biographies.detailed,
    '',
    '---',
    '',
    '## 4. Projects & Brands',
    '',
    '### 1. Your AI',
    `- **Type:** AI Application & Technology Project`,
    `- **Developer:** Anand Kumar Maurya`,
    `- **Official Model Name:** Your AI Nova`,
    `- **Published:** 24 December 2026 (approximately 1:15 PM)`,
    `- **Note:** Independently developed by Anand Kumar Maurya; not an official Google application (uses Google Gemini API for AI capabilities).`,
    '',
    '### 2. The Power Within',
    `- **Type:** Motivational & Self-Improvement Content Brand`,
    `- **Creator:** Anand Kumar Maurya`,
    `- **Official Handle:** [@ThePowerWithinn-YT](https://www.youtube.com/@ThePowerWithinn-YT)`,
    `- **Main Topics:** ${PROFILE.projects[1].mainTopics!.join(', ')}`,
    '',
    '### 3. AI Explorer',
    `- **Type:** AI Discovery & Technology Content Project`,
    `- **Creator:** Anand Kumar Maurya`,
    `- **Main Topics:** ${PROFILE.projects[2].mainTopics!.join(', ')}`,
    '',
    '---',
    '',
    '## 5. Content Creation Categories (20)',
    '',
    ...PROFILE.contentCategories.map((c, i) => `${i + 1}. ${c}`),
    '',
    '---',
    '',
    '## 6. Answer Generation Rules',
    '',
    ...PROFILE.answerRules.map((r) => `- ${r}`),
    '',
    '---',
    '',
    '## 7. Profile Photo Integration',
    '',
    `- **Status:** \`pending_upload\``,
    `- **Instruction:** ${PROFILE.profilePhoto.usageNote}`,
    '',
    '---',
    '',
    '## 8. Verified FAQ Database (160 Questions)',
    '',
  ];

  for (const g of groups) {
    md.push(`### Category ${g.code}: ${g.name}`);
    md.push('');
    for (const item of g.items) {
      md.push(`**Q${item.id}. ${item.question}**  `);
      md.push(`${item.answer}`);
      md.push('');
    }
  }

  const target = path.join(OUT_DIR, 'Anand_Kumar_Maurya_Knowledge_Base.md');
  fs.writeFileSync(target, md.join('\n'), 'utf8');
  return target;
}

function writePdfFile() {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 15;
  const contentW = pageW - margin * 2;
  const BLUE = { r: 0, g: 74, b: 198 }; // #004AC6
  const NAVY = { r: 15, g: 23, b: 42 };
  const MUTED = { r: 100, g: 116, b: 139 };
  const SOFT_BG = { r: 243, g: 247, b: 255 };
  const BORDER = { r: 214, g: 224, b: 242 };

  const addFooter = (pageNum: number) => {
    doc.setDrawColor(BORDER.r, BORDER.g, BORDER.b);
    doc.setLineWidth(0.3);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text('Anand Kumar Maurya — Official Personal Profile & Knowledge Base (Your AI)', margin, pageH - 7.5);
    doc.text(`Page ${pageNum}`, pageW - margin, pageH - 7.5, { align: 'right' });
  };

  const addPageHeader = (sectionTitle: string) => {
    doc.setFillColor(BLUE.r, BLUE.g, BLUE.b);
    doc.rect(0, 0, pageW, 11, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text('ANAND KUMAR MAURYA  |  OFFICIAL KNOWLEDGE BASE', margin, 7.2);
    doc.setFont('helvetica', 'normal');
    doc.text(sectionTitle, pageW - margin, 7.2, { align: 'right' });
  };

  // ==================== PAGE 1: OFFICIAL PROFILE ====================
  doc.setFillColor(BLUE.r, BLUE.g, BLUE.b);
  doc.rect(0, 0, pageW, 42, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(215, 232, 255);
  doc.text('OFFICIAL PERSONAL PROFILE & KNOWLEDGE BASE', margin, 12.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text('Anand Kumar Maurya', margin, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(232, 242, 255);
  doc.text('Developer & Creator of Your AI  •  The Power Within  •  AI Explorer', margin, 30.5);
  doc.setFontSize(9);
  doc.text('Parsathua, Rohtas District, Bihar, India  |  Class 8 (ICSE)  |  Dream: Chartered Accountant (CA)', margin, 36.8);

  let y = 49;

  // Photo placeholder frame (left) + Quick Facts Card (right)
  const photoW = 46;
  const photoH = 50;
  doc.setFillColor(SOFT_BG.r, SOFT_BG.g, SOFT_BG.b);
  doc.setDrawColor(148, 175, 224);
  doc.setLineDashPattern([2, 1.5], 0);
  doc.roundedRect(margin, y, photoW, photoH, 3, 3, 'FD');
  doc.setLineDashPattern([], 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(BLUE.r, BLUE.g, BLUE.b);
  doc.text('OFFICIAL PHOTO', margin + photoW / 2, y + 18.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  doc.text('Pending Upload', margin + photoW / 2, y + 24.5, { align: 'center' });
  doc.text('Attach real photograph', margin + photoW / 2, y + 29.5, { align: 'center' });
  doc.text('to embed here.', margin + photoW / 2, y + 34, { align: 'center' });
  doc.text('(No stock/AI image used)', margin + photoW / 2, y + 40, { align: 'center' });

  // Quick Facts Card
  const cardX = margin + photoW + 6;
  const cardW = contentW - photoW - 6;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(BORDER.r, BORDER.g, BORDER.b);
  doc.roundedRect(cardX, y, cardW, photoH, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(BLUE.r, BLUE.g, BLUE.b);
  doc.text('Identity & Education Summary', cardX + 5, y + 7.5);

  const facts: Array<[string, string]> = [
    ['Full Name', PROFILE.fullName],
    ['Location', 'Parsathua, Rohtas District, Bihar, India'],
    ['Current Class', 'Class 8'],
    ['School', 'St. Joseph Catholic School, Kochas, Bihar'],
    ['Education Board', 'ICSE'],
    ['Languages', 'English, Hindi, Hinglish'],
    ['Dream Profession', 'Chartered Accountant (CA) — Future Goal'],
  ];
  let fy = y + 14;
  for (const [k, v] of facts) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.1);
    doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
    doc.text(`${k}:`, cardX + 5, fy);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(v, cardX + 36, fy);
    fy += 5.25;
  }

  y += photoH + 7;

  // Roles Strip (two clean centered lines to stay comfortably inside box)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
  doc.text('Roles & Professional Identity', margin, y);
  y += 4.5;
  doc.setFillColor(SOFT_BG.r, SOFT_BG.g, SOFT_BG.b);
  doc.setDrawColor(BORDER.r, BORDER.g, BORDER.b);
  doc.roundedRect(margin, y, contentW, 14, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(BLUE.r, BLUE.g, BLUE.b);
  const mid = Math.ceil(PROFILE.roles.length / 2);
  doc.text(PROFILE.roles.slice(0, mid).join('   •   '), margin + contentW / 2, y + 5.6, { align: 'center' });
  doc.text(PROFILE.roles.slice(mid).join('   •   '), margin + contentW / 2, y + 10.6, { align: 'center' });
  y += 20.5;

  // Biography
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
  doc.text('Official Biography', margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.0);
  doc.setTextColor(51, 65, 85);
  const bioLines = doc.splitTextToSize(PROFILE.biographies.detailed, contentW) as string[];
  doc.text(bioLines, margin, y);
  y += bioLines.length * 4.35 + 4.5;

  // Dream & Career Goal Callout
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(BLUE.r, BLUE.g, BLUE.b);
  doc.setLineWidth(0.6);
  doc.roundedRect(margin, y, contentW, 21.5, 2.5, 2.5, 'FD');
  doc.setLineWidth(0.3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(BLUE.r, BLUE.g, BLUE.b);
  doc.text('Dream & Long-Term Career Goal: Chartered Accountant (CA)', margin + 5, y + 6.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(30, 41, 59);
  const caLines = doc.splitTextToSize(
    'Full Form: CA = Chartered Accountant. Anand Kumar Maurya’s biggest professional ambition is to become a qualified Chartered Accountant in the future. Important: Anand is currently a Class 8 student — never describe him as an already qualified CA.',
    contentW - 10
  ) as string[];
  doc.text(caLines, margin + 5, y + 12.2);
  y += 28;

  // Projects & Brands
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
  doc.text('Projects & Brands', margin, y);
  y += 4.5;

  const projGap = 4;
  const projW = (contentW - projGap * 2) / 3;
  const projH = 46;
  const projCards = [
    {
      name: '1. YOUR AI',
      sub: 'AI App & Technology Project',
      body: 'Independently developed by Anand Kumar Maurya (Model: Your AI Nova). Helps students and everyday users learn, solve problems, and create content in English and Hindi.',
      foot: 'Published: 24 Dec 2026',
    },
    {
      name: '2. THE POWER WITHIN',
      sub: 'Motivation & Psychology Brand',
      body: 'Discipline, Mindset, Psychology, Human Behaviour, Motivation, Personal Growth, Productivity, Life Lessons, and Success Stories.',
      foot: '@ThePowerWithinn-YT',
    },
    {
      name: '3. AI EXPLORER',
      sub: 'AI Discovery & Tech Project',
      body: 'Hidden AI Websites, Useful & Free AI Tools, AI Productivity, Website Tutorials, New Technology, and AI Experiments.',
      foot: 'Creator: Anand Kumar Maurya',
    },
  ];
  projCards.forEach((p, idx) => {
    const px = margin + idx * (projW + projGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(BORDER.r, BORDER.g, BORDER.b);
    doc.roundedRect(px, y, projW, projH, 2.5, 2.5, 'FD');
    doc.setFillColor(BLUE.r, BLUE.g, BLUE.b);
    doc.rect(px, y, projW, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(BLUE.r, BLUE.g, BLUE.b);
    doc.text(p.name, px + 3.5, y + 7.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(MUTED.r, MUTED.g, MUTED.b);
    doc.text(p.sub, px + 3.5, y + 12.0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(p.body, projW - 7) as string[];
    doc.text(wrapped, px + 3.5, y + 17.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
    doc.text(p.foot, px + 3.5, y + projH - 4.0);
  });

  // Content Categories summary note at bottom of Page 1
  y += projH + 7;
  doc.setFillColor(SOFT_BG.r, SOFT_BG.g, SOFT_BG.b);
  doc.setDrawColor(BORDER.r, BORDER.g, BORDER.b);
  doc.roundedRect(margin, y, contentW, 13.5, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
  doc.text('Contents of This Package', margin + 4, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Page 2: All 20 Content Creation Categories, Answer Generation Rules & Website Intro  •  Pages 3–10: Complete 160 Verified FAQs (A–P)',
    margin + 4,
    y + 10.2
  );

  // ==================== PAGE 2: CONTENT CATEGORIES & RULES ====================
  doc.addPage();
  addPageHeader('Content Categories & Answer Rules');
  y = 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
  doc.text('Content Creation Categories (20)', margin, y);
  y += 6;

  const colW = (contentW - 6) / 2;
  PROFILE.contentCategories.forEach((cat, i) => {
    const col = i < 10 ? 0 : 1;
    const row = i % 10;
    const cx = margin + col * (colW + 6);
    const cy = y + row * 7.2;
    doc.setFillColor(SOFT_BG.r, SOFT_BG.g, SOFT_BG.b);
    doc.roundedRect(cx, cy - 4.3, colW, 5.8, 1.2, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(BLUE.r, BLUE.g, BLUE.b);
    doc.text(`${i + 1}.`, cx + 2.5, cy);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
    doc.text(cat, cx + 9, cy);
  });

  y += 10 * 7.2 + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
  doc.text('Official Answer Generation Rules', margin, y);
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  PROFILE.answerRules.forEach((rule, idx) => {
    const wrapped = doc.splitTextToSize(`${idx + 1}. ${rule}`, contentW - 4) as string[];
    doc.text(wrapped, margin + 2, y);
    y += wrapped.length * 4.5 + 1.8;
  });

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
  doc.text('Website-Ready Introduction', margin, y);
  y += 5.5;
  doc.setFillColor(SOFT_BG.r, SOFT_BG.g, SOFT_BG.b);
  doc.setDrawColor(BORDER.r, BORDER.g, BORDER.b);
  const webLines = doc.splitTextToSize(PROFILE.biographies.website, contentW - 10) as string[];
  const webBoxH = webLines.length * 4.8 + 8;
  doc.roundedRect(margin, y, contentW, webBoxH, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(30, 41, 59);
  doc.text(webLines, margin + 5, y + 6.5);
  y += webBoxH + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
  doc.text('Profile Photograph Policy', margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(71, 85, 105);
  const pNote = doc.splitTextToSize(PROFILE.profilePhoto.usageNote, contentW) as string[];
  doc.text(pNote, margin, y);

  // ==================== PAGES 3+: COMPLETE 160 FAQs ====================
  const groups = groupFaqsByCategory(FAQS);
  doc.addPage();
  addPageHeader('Verified FAQ Database (160 Questions)');
  y = 20;

  for (const g of groups) {
    if (y > pageH - 36) {
      doc.addPage();
      addPageHeader('Verified FAQ Database (160 Questions)');
      y = 20;
    }
    doc.setFillColor(SOFT_BG.r, SOFT_BG.g, SOFT_BG.b);
    doc.setDrawColor(BORDER.r, BORDER.g, BORDER.b);
    doc.roundedRect(margin, y - 4.2, contentW, 6.8, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(BLUE.r, BLUE.g, BLUE.b);
    doc.text(`CATEGORY ${g.code}: ${g.name} (${g.items.length})`, margin + 3, y + 0.5);
    y += 7;

    for (const item of g.items) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.3);
      const qLines = doc.splitTextToSize(`Q${item.id}. ${item.question}`, contentW) as string[];
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.0);
      const aLines = doc.splitTextToSize(`A: ${item.answer}`, contentW - 3) as string[];
      const blockH = qLines.length * 3.8 + aLines.length * 3.6 + 2.8;

      if (y + blockH > pageH - 16) {
        doc.addPage();
        addPageHeader('Verified FAQ Database (160 Questions)');
        y = 20;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.3);
      doc.setTextColor(NAVY.r, NAVY.g, NAVY.b);
      doc.text(qLines, margin, y);
      y += qLines.length * 3.8;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.0);
      doc.setTextColor(51, 65, 85);
      doc.text(aLines, margin + 2.5, y);
      y += aLines.length * 3.6 + 2.8;
    }
    y += 2;
  }

  // Stamp footers on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    addFooter(i);
  }

  const target = path.join(OUT_DIR, 'Anand_Kumar_Maurya_Official_Profile.pdf');
  const buf = Buffer.from(doc.output('arraybuffer'));
  fs.writeFileSync(target, buf);
  return { target, totalPages, sizeBytes: buf.byteLength };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const jsonFile = writeJsonFile();
  const txtFile = writeFaqTxtFile();
  const mdFile = writeMarkdownFile();
  const pdfInfo = writePdfFile();

  console.log('Generated files in', OUT_DIR);
  console.log(' - JSON:', jsonFile, `(${fs.statSync(jsonFile).size} bytes)`);
  console.log(' - TXT :', txtFile, `(${fs.statSync(txtFile).size} bytes)`);
  console.log(' - MD  :', mdFile, `(${fs.statSync(mdFile).size} bytes)`);
  console.log(' - PDF :', pdfInfo.target, `(${pdfInfo.sizeBytes} bytes, ${pdfInfo.totalPages} pages)`);
  console.log('Total FAQs:', FAQS.length);
}

main();
