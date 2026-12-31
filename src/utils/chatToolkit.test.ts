import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampHandwrittenPages,
  clampStickyNoteCount,
  detectLocalRedesignCommand,
  formatToolkitResultSummary,
  normalizeStickyNotesList,
  parseToolkitPromptDirectives,
  type InlineToolkitBundle,
} from './chatToolkit.ts';

test('parseToolkitPromptDirectives parses handwritten page count and caps at 20', () => {
  const ten = parseToolkitPromptDirectives('Create 10 pages of handwritten Biology notes on Photosynthesis.');
  assert.equal(ten.handwrittenPages, 10);
  assert.equal(ten.subject, 'Biology');

  const over = parseToolkitPromptDirectives('Generate 45 pages of handwritten Physics notes on Electricity');
  assert.equal(over.handwrittenPages, 20);
  assert.equal(over.subject, 'Physics');
});

test('parseToolkitPromptDirectives parses sticky note count, class, and visual preferences', () => {
  const parsed = parseToolkitPromptDirectives(
    'Create 6 colorful sticky notes for Class 10 History - French Revolution'
  );
  assert.equal(parsed.stickyCount, 6);
  assert.equal(parsed.subject, 'History');
  assert.equal(parsed.studentClass, 'Class 10');
  assert.equal(parsed.stickyTheme, 'colorful');
  assert.match(parsed.stylePreference, /colorful/);
});

test('parseToolkitPromptDirectives recognizes detailed mind map and notebook theme', () => {
  const mm = parseToolkitPromptDirectives('Make a complete detailed mind map for Newton laws');
  assert.equal(mm.detailLevel, 'detailed');
  assert.equal(mm.subject, 'Physics');

  const nb = parseToolkitPromptDirectives('Write 5 pages using warm cream notebook layout');
  assert.equal(nb.handwrittenPages, 5);
  assert.equal(nb.paperTheme, 'warm-cream');
});

test('clamp helpers enforce safe bounds', () => {
  assert.equal(clampHandwrittenPages(0), 1);
  assert.equal(clampHandwrittenPages(99), 20);
  assert.equal(clampStickyNoteCount(1), 3);
  assert.equal(clampStickyNoteCount(50), 12);
});

test('detectLocalRedesignCommand handles instant restyling without consuming AI quota', () => {
  const bundle: InlineToolkitBundle = {
    version: 1,
    topic: 'Photosynthesis',
    prompt: 'Create sticky notes',
    medium: 'en',
    level: 'Class 9–10',
    tools: ['sticky-notes', 'handwritten', 'short-notes', 'mindmap'],
    results: {
      'sticky-notes': {
        notes: [
          {
            id: 's1',
            title: 'Chlorophyll',
            content: 'Absorbs sunlight.',
            category: 'Definition',
            color: 'mint',
            subject: 'Biology',
            createdAt: 1,
            updatedAt: 1,
          },
        ],
      },
      handwritten: {
        title: 'Photosynthesis',
        subject: 'Biology',
        detailLevel: 'short',
        paperTheme: 'classic-ruled',
        pages: [],
      },
      'short-notes': {
        title: 'Photosynthesis',
        level: 'Class 9–10',
        detailLevel: 'short',
        summary: 'Summary',
        definitions: [],
        keyPoints: [],
        sections: [],
        quickTip: 'Tip',
      },
      mindmap: {
        title: 'Photosynthesis',
        root: { id: 'root', label: 'Photosynthesis', children: [] },
      },
    },
    generatedAt: 1,
  };

  assert.equal(detectLocalRedesignCommand('Make my sticky notes colorful.', bundle)?.stickyTheme, 'colorful');
  assert.equal(detectLocalRedesignCommand('Use a clean notebook-style layout.', bundle)?.paperTheme, 'classic-ruled');
  assert.equal(detectLocalRedesignCommand('Use a professional study-notes design.', bundle)?.notesStyle, 'clean');
  assert.equal(detectLocalRedesignCommand('Make the mind map vibrant', bundle)?.mindMapStyle, 'vibrant');
  assert.equal(detectLocalRedesignCommand('Create a new mind map on Gravity', bundle), null);
});

test('normalizeStickyNotesList filters invalid entries and assigns fallback colors', () => {
  const list = normalizeStickyNotesList(
    [
      { title: 'Rule 1', content: 'Force equals mass times acceleration.', color: 'unknown' },
      { title: 'Empty', content: '' },
    ],
    'Physics'
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].color, 'sky');
  assert.equal(list[0].subject, 'Physics');
});

test('formatToolkitResultSummary summarizes multi-tool outputs cleanly', () => {
  const summary = formatToolkitResultSummary({
    version: 1,
    topic: 'Electricity',
    prompt: 'Create short notes and quiz',
    medium: 'en',
    level: 'Class 9–10',
    tools: ['short-notes', 'quiz'],
    results: {
      'short-notes': {
        title: 'Electricity Basics',
        level: 'Class 9–10',
        detailLevel: 'short',
        summary: 'Flow of charge in a conductor.',
        definitions: [],
        keyPoints: [],
        sections: [],
        quickTip: '',
      },
      quiz: {
        title: 'Electricity Quiz',
        topic: 'Electricity',
        difficulty: 'Medium',
        questions: [
          { id: 'q1', type: 'mcq', question: 'Unit of current?', options: ['A', 'V'], correctAnswer: 'A', explanation: '' },
        ],
      },
    },
    generatedAt: 1,
  });
  assert.match(summary, /Short Notes: Electricity Basics/);
  assert.match(summary, /Quiz Generator: 1 questions/);
});
