import assert from 'node:assert/strict';
import test from 'node:test';
import { detectToolIntent } from './toolIntent.ts';

test('detectToolIntent matches handwritten notes, question paper, and flashcards', () => {
  const hw = detectToolIntent('Create handwritten notes on Photosynthesis');
  assert.ok(hw);
  assert.equal(hw.tool, 'handwritten');
  assert.equal(hw.topic, 'Photosynthesis');

  const qp = detectToolIntent('Create a question paper on Class 8 Science');
  assert.ok(qp);
  assert.equal(qp.tool, 'question-paper');
  assert.equal(qp.studentClass, 'Class 8');
  assert.equal(qp.subject, 'Science');

  const fc = detectToolIntent('Make flashcards about the Solar System');
  assert.ok(fc);
  assert.equal(fc.tool, 'flashcards');
  assert.equal(fc.topic, 'the Solar System');
});

test('detectToolIntent matches mind map, sticky notes, short notes, study planner, and quiz', () => {
  assert.equal(detectToolIntent('Draw a mind map of the water cycle')?.tool, 'mindmap');
  assert.equal(detectToolIntent('Make sticky notes for Newton laws')?.tool, 'sticky-notes');
  assert.equal(detectToolIntent('Give me short notes on World War 2')?.tool, 'short-notes');
  assert.equal(detectToolIntent('Create a study plan for Class 10 boards')?.tool, 'study-planner');
  assert.equal(detectToolIntent('Generate a quiz on fractions')?.tool, 'quiz');
});

test('detectToolIntent ignores ordinary questions, math sums, and identity prompts', () => {
  assert.equal(detectToolIntent('What is 2 + 2?'), null);
  assert.equal(detectToolIntent('Who created you?'), null);
  assert.equal(detectToolIntent('Explain gravity in simple words'), null);
  assert.equal(detectToolIntent('hi'), null);
});
