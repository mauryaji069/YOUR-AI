import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPageBatches,
  countTotalPaperMarks,
  countTotalPaperQuestions,
  dedupeFlashcards,
  dedupeMcqItems,
  dedupeStickyCards,
  hasDevanagariScript,
  isPlaceholderQuestion,
  splitIntoDocumentPages,
} from './studyGeneration';

test('hasDevanagariScript detects Hindi vs English accurately', () => {
  assert.equal(hasDevanagariScript('प्रकाश संश्लेषण की प्रक्रिया'), true);
  assert.equal(hasDevanagariScript('Photosynthesis in Green Plants'), false);
  assert.equal(hasDevanagariScript('Mixed प्रकाश Notes'), true);
});

test('dedupeStickyCards removes duplicate cards and caps cleanly at requested count', () => {
  const input = [
    { id: '1', title: 'ATP', content: 'Energy currency used inside cells.', color: 'sky' as const, category: 'Definition' as const, pinned: false, timestampSec: null },
    { id: '2', title: 'atp!', content: 'Energy currency used inside cells.', color: 'lemon' as const, category: 'Definition' as const, pinned: false, timestampSec: null },
    { id: '3', title: 'Chloroplast', content: 'Double-membrane organelle where photosynthesis happens.', color: 'mint' as const, category: 'Key Point' as const, pinned: false, timestampSec: null },
    { id: '4', title: 'Stomata', content: 'Tiny pores on leaves enabling gas exchange.', color: 'peach' as const, category: 'Key Point' as const, pinned: false, timestampSec: null },
  ];
  const out = dedupeStickyCards(input, 2);
  assert.equal(out.length, 2);
  assert.equal(out[0].title, 'ATP');
  assert.equal(out[1].title, 'Chloroplast');
});

test('dedupeMcqItems rejects duplicates and questions with fewer than 4 unique options', () => {
  const items = [
    {
      id: 'm1',
      question: 'Which pigment absorbs light in photosynthesis?',
      options: ['Chlorophyll', 'Hemoglobin', 'Melanin', 'Keratin'],
      correctIndex: 0,
      explanation: 'Chlorophyll absorbs blue and red light.',
      difficulty: 'Easy' as const,
      timestampSec: null,
    },
    {
      id: 'm2',
      question: 'Which pigment absorbs light in photosynthesis',
      options: ['Chlorophyll', 'Hemoglobin', 'Melanin', 'Keratin'],
      correctIndex: 0,
      explanation: 'Duplicate.',
      difficulty: 'Easy' as const,
      timestampSec: null,
    },
    {
      id: 'm3',
      question: 'Broken MCQ with duplicate option?',
      options: ['Same', 'Same', 'Other', 'Fourth'],
      correctIndex: 0,
      explanation: '',
      difficulty: 'Medium' as const,
      timestampSec: null,
    },
    {
      id: 'm4',
      question: 'Where does the Calvin cycle take place?',
      options: ['Stroma', 'Thylakoid', 'Mitochondria', 'Nucleus'],
      correctIndex: 0,
      explanation: 'It runs inside the stroma.',
      difficulty: 'Medium' as const,
      timestampSec: null,
    },
  ];
  const clean = dedupeMcqItems(items, 40);
  assert.equal(clean.length, 2);
  assert.deepEqual(clean.map((q) => q.id), ['m1', 'm4']);
});

test('dedupeFlashcards removes duplicate fronts', () => {
  const out = dedupeFlashcards([
    { id: 'f1', front: 'Newton First Law', back: 'Law of inertia' },
    { id: 'f2', front: 'newton first law?', back: 'Duplicate' },
    { id: 'f3', front: 'Newton Second Law', back: 'F = m × a' },
  ]);
  assert.equal(out.length, 2);
});

test('buildPageBatches splits 20 pages into 4 clean batches of 5 pages', () => {
  const batches = buildPageBatches(20, 5);
  assert.equal(batches.length, 4);
  assert.deepEqual(
    batches.map((b) => [b.startPage, b.endPage, b.count]),
    [
      [1, 5, 5],
      [6, 10, 5],
      [11, 15, 5],
      [16, 20, 5],
    ]
  );
  assert.equal(batches.reduce((s, b) => s + b.count, 0), 20);
});

test('splitIntoDocumentPages honors explicit ---PAGE N--- markers', () => {
  const doc = [
    '---PAGE 1---',
    '# Title',
    'Intro text',
    '---PAGE 2---',
    '## Section 2',
    'Details here',
    '---PAGE 3---',
    '## Section 3',
    'Summary here',
  ].join('\n');
  const pages = splitIntoDocumentPages(doc);
  assert.equal(pages.length, 3);
  assert.equal(pages[0][0], '# Title');
  assert.equal(pages[2][1], 'Summary here');
});

test('question paper mark and placeholder checks behave accurately', () => {
  const sections = [
    {
      code: 'A',
      title: 'MCQ',
      type: 'mcq' as const,
      marksEach: 1,
      instructions: '',
      questions: [
        { number: 1, marks: 1, question: 'Real Q1?' },
        { number: 2, marks: 1, question: 'Real Q2?' },
      ],
    },
    {
      code: 'B',
      title: 'Long',
      type: 'long' as const,
      marksEach: 5,
      instructions: '',
      questions: [{ number: 3, marks: 5, question: 'Real Q3?' }],
    },
  ];
  assert.equal(countTotalPaperQuestions(sections), 3);
  assert.equal(countTotalPaperMarks(sections), 7);
  assert.equal(isPlaceholderQuestion('Explain key concept 14 from this topic (5 marks).'), true);
  assert.equal(isPlaceholderQuestion('Explain the mechanism of photolysis in PS II.'), false);
});
