import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildToolkitUsageDisplay,
  filterToolkitCatalog,
  MAX_DAILY_TOOLKIT_REQUESTS,
  MAX_SELECTED_TOOLS,
  toggleToolkitSelection,
  TOOLKIT_CATALOG,
  TOOLKIT_LIMIT_REACHED_MESSAGE,
  TOOLKIT_LIMIT_REACHED_TITLE,
  type ToolkitCatalogId,
} from './toolkitSelection.ts';

test('TOOLKIT_CATALOG contains required 8 core tools plus integrated Handwritten Notes without YouTube or duplicate Studio entries', () => {
  const ids = TOOLKIT_CATALOG.map((t) => t.id);
  const expected: ToolkitCatalogId[] = [
    'short-notes',
    'assignment-builder',
    'sticky-notes',
    'mindmap',
    'flashcards',
    'quiz',
    'question-paper',
    'study-planner',
    'handwritten',
  ];
  assert.deepEqual(ids, expected);
  assert.equal((ids as string[]).includes('youtube-lecture'), false);
  assert.equal((ids as string[]).includes('handwritten-studio'), false);
});

test('toggleToolkitSelection enforces maximum 4 tools and prevents duplicates', () => {
  let state: ToolkitCatalogId[] = [];
  for (const id of ['short-notes', 'mindmap', 'quiz', 'flashcards'] as ToolkitCatalogId[]) {
    const res = toggleToolkitSelection(state, id);
    assert.equal(res.limitError, false);
    state = res.next;
  }
  assert.equal(state.length, MAX_SELECTED_TOOLS);

  // Attempting a 5th selection must be blocked
  const fifth = toggleToolkitSelection(state, 'sticky-notes');
  assert.equal(fifth.limitError, true);
  assert.equal(fifth.next.length, 4);
  assert.equal(fifth.next.includes('sticky-notes'), false);

  // Deselecting one allows adding another
  const removed = toggleToolkitSelection(state, 'mindmap');
  assert.equal(removed.limitError, false);
  assert.equal(removed.next.length, 3);
  const added = toggleToolkitSelection(removed.next, 'sticky-notes');
  assert.equal(added.limitError, false);
  assert.equal(added.next.length, 4);
  assert.equal(added.next.includes('sticky-notes'), true);
});

test('filterToolkitCatalog searches by English and Hindi names and descriptions', () => {
  const byEn = filterToolkitCatalog('mind map');
  assert.deepEqual(
    byEn.map((t) => t.id),
    ['mindmap']
  );
  const byHi = filterToolkitCatalog('फ़्लैशकार्ड');
  assert.deepEqual(
    byHi.map((t) => t.id),
    ['flashcards']
  );
  assert.equal(filterToolkitCatalog('').length, TOOLKIT_CATALOG.length);
});

test('buildToolkitUsageDisplay formats exact daily AI request labels and limit notification', () => {
  assert.equal(MAX_DAILY_TOOLKIT_REQUESTS, 10);
  const partial = buildToolkitUsageDisplay(7, 10, 'en');
  assert.equal(partial.usedLabel, 'Daily AI Requests: 7/10');
  assert.equal(partial.remainingLabel, '3 Requests Remaining');
  assert.equal(partial.reached, false);

  const oneLeft = buildToolkitUsageDisplay(9, 10, 'en');
  assert.equal(oneLeft.remainingLabel, '1 Request Remaining');

  const full = buildToolkitUsageDisplay(10, 10, 'en');
  assert.equal(full.usedLabel, 'Daily AI Requests: 10/10');
  assert.equal(full.remainingLabel, '0 Requests Remaining');
  assert.equal(full.reached, true);
  assert.equal(full.limitTitle, TOOLKIT_LIMIT_REACHED_TITLE);
  assert.equal(full.limitBody, TOOLKIT_LIMIT_REACHED_MESSAGE);
});
