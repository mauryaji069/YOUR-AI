import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCleanTranscript,
  buildQuestionPaperBlueprint,
  formatOutputExportText,
  getDefaultOutputConfig,
  HANDWRITTEN_PAGE_OPTIONS,
  QUESTION_COUNT_OPTIONS,
  QUESTION_MARKS_OPTIONS,
  splitTranscriptIntoChunks,
  STICKY_COUNT_OPTIONS,
  STUDY_CATEGORIES,
  STUDY_MATERIALS,
} from './studyCatalog';
import { buildDocxZip } from './docxExport';

test('catalog contains all 42 unique study material options across 5 categories (A-E)', () => {
  assert.equal(STUDY_CATEGORIES.length, 5);
  assert.deepEqual(STUDY_CATEGORIES.map((c) => c.code), ['A', 'B', 'C', 'D', 'E']);
  assert.equal(STUDY_MATERIALS.length, 42);

  const ids = new Set(STUDY_MATERIALS.map((m) => m.id));
  assert.equal(ids.size, 42);

  const countByCat = (cat: string) => STUDY_MATERIALS.filter((m) => m.category === cat).length;
  assert.equal(countByCat('notes'), 10);
  assert.equal(countByCat('visual'), 8);
  assert.equal(countByCat('quick'), 6);
  assert.equal(countByCat('questions'), 12);
  assert.equal(countByCat('lecture'), 6);
});

test('dynamic settings show only relevant controls per output type', () => {
  const hw = STUDY_MATERIALS.find((m) => m.id === 'handwritten-style-notes')!;
  assert.deepEqual(hw.settings.pageOptions, HANDWRITTEN_PAGE_OPTIONS);
  assert.equal(hw.settings.hasStyle, true);

  const sticky = STUDY_MATERIALS.find((m) => m.id === 'sticky-notes')!;
  assert.equal(sticky.settings.pageOptions, undefined); // never confuse sticky notes with PDF pages
  assert.deepEqual(sticky.settings.stickyCountOptions, STICKY_COUNT_OPTIONS);
  assert.ok(STICKY_COUNT_OPTIONS.includes(30));

  const mindmap = STUDY_MATERIALS.find((m) => m.id === 'mind-maps')!;
  assert.equal(mindmap.settings.pageOptions, undefined);
  assert.equal(mindmap.settings.stickyCountOptions, undefined);

  const flowchart = STUDY_MATERIALS.find((m) => m.id === 'flowcharts')!;
  assert.equal(flowchart.settings.pageOptions, undefined);

  const shortNotes = STUDY_MATERIALS.find((m) => m.id === 'short-notes')!;
  assert.deepEqual(shortNotes.settings.pageOptions, [1, 2, 3, 5, 10]);
  assert.equal(shortNotes.settings.hasNotesFormat, true);

  const detailed = STUDY_MATERIALS.find((m) => m.id === 'detailed-notes')!;
  assert.deepEqual(detailed.settings.pageOptions, [2, 5, 10, 15, 20]);
  assert.equal(detailed.settings.hasDetailIncludes, true);

  assert.equal(getDefaultOutputConfig('sticky-notes').pages, undefined);
  assert.equal(getDefaultOutputConfig('mind-maps').pages, undefined);
});

test('question paper blueprint always produces EXACT totalMarks and questionCount across all combinations', () => {
  const types = ['MCQ', 'Very Short Answer', 'Short Answer', 'Long Answer', 'Mixed Question Paper'] as const;
  for (const marks of QUESTION_MARKS_OPTIONS) {
    for (const qCount of QUESTION_COUNT_OPTIONS) {
      for (const qType of types) {
        if (qCount > marks) {
          // 40 questions in 20 marks is capped cleanly so every question is worth >= 1 mark
          const bp = buildQuestionPaperBlueprint(marks, qCount, qType);
          const sumM = bp.sections.reduce((s, sec) => s + sec.totalMarks, 0);
          assert.equal(sumM, marks, `Expected marks ${marks} for capped ${qType} (${marks}M, ${qCount}Q)`);
          assert.equal(bp.exactMatch, false);
          continue;
        }
        const bp = buildQuestionPaperBlueprint(marks, qCount, qType);
        const sumM = bp.sections.reduce((s, sec) => s + sec.count * sec.marksEach, 0);
        const sumQ = bp.sections.reduce((s, sec) => s + sec.count, 0);
        assert.equal(sumM, marks, `Marks mismatch for ${qType} (${marks}M, ${qCount}Q): got ${sumM}`);
        assert.equal(sumQ, qCount, `Count mismatch for ${qType} (${marks}M, ${qCount}Q): got ${sumQ}`);
        assert.equal(bp.totalMarks, marks);
        assert.equal(bp.questionCount, qCount);
        assert.ok(bp.estimatedMinutes >= 15);
        assert.ok(bp.sections.every((s) => s.marksEach >= 1 && s.count >= 1));
      }
    }
  }
});

test('splitTranscriptIntoChunks segments ultra-long lectures (24-hour scale) across start to end', () => {
  const segments = Array.from({ length: 1440 }, (_, i) => ({
    startSec: i * 60, // 24 hours of 1-minute segments
    text: `Minute ${i}: Detailed educational lecture point covering key concepts, definitions, formulas, and practical examples.`,
  }));
  const chunks = splitTranscriptIntoChunks(segments, 12_000, 12);
  assert.ok(chunks.length >= 2 && chunks.length <= 12);
  assert.equal(chunks[0].startSec, 0);
  assert.ok(chunks[chunks.length - 1].endSec > 80_000);
});

test('buildCleanTranscript deduplicates auto-caption repeats without inventing timestamps', () => {
  const segs = [
    { startSec: 12, text: 'Force equals mass times acceleration.' },
    { startSec: 14, text: 'Force equals mass times acceleration.' },
    { startSec: 20, text: 'The SI unit of force is Newton.' },
  ];
  const withTs = buildCleanTranscript(segs, true);
  assert.equal(withTs.split('\n').length, 2);
  assert.match(withTs, /^\[00:12\] Force equals/);
  assert.match(withTs, /\[00:20\] The SI unit/);

  const plain = buildCleanTranscript(segs, false);
  assert.equal(plain.includes('['), false);
});

test('formatOutputExportText formats Question Papers accurately and DOCX builder produces valid OOXML entries', async () => {
  const text = formatOutputExportText({
    id: 'question-paper',
    title: 'Physics Test',
    renderer: 'question-paper',
    sourceMode: 'topic',
    sourceNotice: 'General subject knowledge',
    configSummary: '100 Marks · 20 Questions',
    generatedAt: Date.now(),
    questionPaper: {
      title: 'Physics Test',
      subject: 'Physics',
      studentClass: 'Class 10',
      difficulty: 'Mixed',
      totalMarks: 20,
      questionCount: 2,
      estimatedMinutes: 20,
      includeAnswers: true,
      includeExplanations: true,
      includeAnswerKey: true,
      generalInstructions: ['Answer all questions.'],
      sections: [
        {
          code: 'A',
          title: 'Long Answer',
          type: 'long',
          marksEach: 10,
          questions: [{ number: 1, marks: 10, question: 'Explain Ohm Law.', answer: 'V = I × R', explanation: 'Voltage is proportional to current.' }, { number: 2, marks: 10, question: 'Explain Power.', answer: 'P = V × I' }],
        },
      ],
    },
  });
  assert.match(text, /Total Marks: 20/);
  assert.match(text, /ANSWER KEY/);

  const zip = await buildDocxZip('Sample Notes', 'Generated by Your AI', '# Heading\n\n- Bullet one\nDefinition: Energy is the capacity to do work.');
  assert.ok(zip.file('[Content_Types].xml'));
  assert.ok(zip.file('word/document.xml'));
  const docXml = await zip.file('word/document.xml')!.async('string');
  assert.match(docXml, /Sample Notes/);
  assert.match(docXml, /Energy is the capacity to do work\./);
});
