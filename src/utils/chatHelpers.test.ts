import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveFallbackTitle,
  filterConversations,
  formatConversationExport,
  formatFileSize,
  generateSafeId,
  getSolverMode,
  validateAttachmentFile,
} from './chatHelpers';
import { ConversationRecord, ChatMessage } from '../types';

test('validateAttachmentFile accepts valid images and PDFs under 8 MB', () => {
  assert.deepEqual(
    validateAttachmentFile({ name: 'diagram.png', type: 'image/png', size: 1024 * 50 }),
    { ok: true }
  );
  assert.deepEqual(
    validateAttachmentFile({ name: 'notes.pdf', type: 'application/pdf', size: 1024 * 500 }),
    { ok: true }
  );
});

test('validateAttachmentFile rejects unsupported MIME types and oversized files', () => {
  const badType = validateAttachmentFile({
    name: 'archive.zip',
    type: 'application/zip',
    size: 1000,
  });
  assert.equal(badType.ok, false);

  const tooLarge = validateAttachmentFile({
    name: 'huge.png',
    type: 'image/png',
    size: 12 * 1024 * 1024,
  });
  assert.equal(tooLarge.ok, false);

  const empty = validateAttachmentFile({
    name: 'empty.pdf',
    type: 'application/pdf',
    size: 0,
  });
  assert.equal(empty.ok, false);
});

test('filterConversations matches title, preview, and mode case-insensitively', () => {
  const sample: ConversationRecord[] = [
    {
      id: 'c1',
      ownerId: 'u1',
      title: 'Quadratic Equations Help',
      mode: 'math',
      language: 'en',
      messageCount: 2,
      lastMessagePreview: 'Factoring steps for 2x^2',
      createdAt: 1,
      updatedAt: 2,
    },
    {
      id: 'c2',
      ownerId: 'u1',
      title: 'Python Sorting Script',
      mode: 'coding',
      language: 'en',
      messageCount: 4,
      lastMessagePreview: 'Merge sort complexity',
      createdAt: 3,
      updatedAt: 4,
    },
  ];
  assert.equal(filterConversations(sample, '').length, 2);
  assert.equal(filterConversations(sample, 'quadratic').length, 1);
  assert.equal(filterConversations(sample, 'coding')[0].id, 'c2');
  assert.equal(filterConversations(sample, 'merge').length, 1);
  assert.equal(filterConversations(sample, 'nonexistent').length, 0);
});

test('formatConversationExport produces clean md, txt, and json outputs', () => {
  const conv = { title: 'Test Chat', mode: 'science' as const, language: 'en' as const };
  const msgs: ChatMessage[] = [
    {
      id: 'm1',
      ownerId: 'u1',
      conversationId: 'c1',
      role: 'user',
      content: 'Why is the sky blue?',
      attachmentName: '',
      attachmentMimeType: '',
      mode: 'science',
      createdAt: 1700000000000,
      updatedAt: 1700000000000,
    },
    {
      id: 'm2',
      ownerId: 'u1',
      conversationId: 'c1',
      role: 'assistant',
      content: 'Rayleigh scattering scatters shorter blue wavelengths.',
      attachmentName: '',
      attachmentMimeType: '',
      mode: 'science',
      createdAt: 1700000005000,
      updatedAt: 1700000005000,
    },
  ];

  const md = formatConversationExport(conv, msgs, 'md');
  assert.equal(md.extension, 'md');
  assert.ok(md.content.includes('# Test Chat'));
  assert.ok(md.content.includes('Rayleigh scattering'));

  const json = formatConversationExport(conv, msgs, 'json');
  const parsed = JSON.parse(json.content);
  assert.equal(parsed.messages.length, 2);
  assert.equal(parsed.mode, 'science');

  const txt = formatConversationExport(conv, msgs, 'txt');
  assert.ok(txt.content.includes('[Your AI]'));
});

test('generateSafeId matches Firestore ID regex rules', () => {
  const id = generateSafeId('conv');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.ok(id.length <= 128);
});

test('formatFileSize and deriveFallbackTitle format cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(deriveFallbackTitle('   Hello   world  '), 'Hello world');
  assert.equal(getSolverMode('math').shortEn, 'Math');
});
