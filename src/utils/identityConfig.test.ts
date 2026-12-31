import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_IDENTITY,
  buildIdentitySystemInstruction,
  buildInstagramUrl,
  matchCanonicalIdentityReply,
  normalizeInstagramHandle,
  resolveIdentityReply,
} from './identityConfig.ts';
import {
  detectIdentityIntent,
  getCategoryVariationCount,
  getIdentitySearchSuggestions,
  type IdentityCategory,
} from './identityIntents.ts';

test('all core categories A–H have at least 100 distinct keyword/phrase variations', () => {
  const coreCategories: IdentityCategory[] = [
    'developer',
    'google_gemini',
    'location',
    'profession',
    'youtube',
    'instagram',
    'model_identity',
    'launch_date',
  ];
  for (const cat of coreCategories) {
    const count = getCategoryVariationCount(cat);
    assert.ok(count >= 100, `Expected category "${cat}" to have >= 100 variations, got ${count}`);
  }
  assert.ok(getCategoryVariationCount('update_info') >= 30);
  assert.ok(getCategoryVariationCount('developer_photo') >= 50);
});

test('all 14 required final test prompts resolve to exact Your AI Nova answers', () => {
  assert.equal(
    matchCanonicalIdentityReply('Who developed you?'),
    'I was developed by Anand Kumar Maurya.'
  );
  assert.equal(
    matchCanonicalIdentityReply('Who made u?'),
    'I was developed by Anand Kumar Maurya.'
  );
  assert.equal(
    matchCanonicalIdentityReply('Who is your devloper?'),
    'I was developed by Anand Kumar Maurya.'
  );

  const googleReply =
    'No. Your AI Nova was developed by Anand Kumar Maurya. It uses the Google Gemini API for AI capabilities. Google provides the API technology; Anand Kumar Maurya is the developer of this application.';
  assert.equal(matchCanonicalIdentityReply('Are you made by Google?'), googleReply);
  assert.equal(matchCanonicalIdentityReply('Did Gemini create you?'), googleReply);

  const locationReply = 'My developer, Anand Kumar Maurya, is from Rohtas district, Bihar, India.';
  assert.equal(matchCanonicalIdentityReply('Where does your developer live?'), locationReply);
  assert.equal(matchCanonicalIdentityReply('Which country is your developer from?'), locationReply);

  const professionReply =
    'My developer, Anand Kumar Maurya, is a student and content creator who is currently studying in Class 8.';
  assert.equal(matchCanonicalIdentityReply('What does your developer do?'), professionReply);
  assert.equal(matchCanonicalIdentityReply('Is your developer a student?'), professionReply);

  const ytReply = matchCanonicalIdentityReply("What is your developer's YouTube channel?");
  assert.ok(ytReply);
  assert.ok(ytReply.includes('The Power Within'));
  assert.ok(ytReply.includes('@ThePowerWithinn-YT'));
  assert.ok(ytReply.includes('https://www.youtube.com/@ThePowerWithinn-YT'));

  // Without a confirmed Instagram handle, never fabricate one or emit [INSTAGRAM_HANDLE]
  const igUnconfirmed = matchCanonicalIdentityReply("Give me Anand's Instagram.");
  assert.ok(igUnconfirmed);
  assert.doesNotMatch(igUnconfirmed, /\[INSTAGRAM_HANDLE\]/i);
  assert.match(igUnconfirmed, /not been confirmed/i);

  assert.equal(
    matchCanonicalIdentityReply('What is your model name?'),
    'My model name is Your AI Nova.'
  );
  assert.equal(
    matchCanonicalIdentityReply('When were you launched?'),
    'Your AI was published on 24 December 2026 at approximately 1:15 PM.'
  );
  assert.equal(
    matchCanonicalIdentityReply('At what time were you published?'),
    'Your AI was published on 24 December 2026 at approximately 1:15 PM.'
  );
});

test('greetings return developer-aware greeting without mentioning Gemini or AI Studio', () => {
  for (const prompt of ['Hello', 'Hi', 'Hey', 'Hello!', 'hi there', 'Good morning']) {
    const reply = matchCanonicalIdentityReply(prompt, { language: 'en' });
    assert.equal(
      reply,
      'Hello! I am Your AI, developed by Anand Kumar Maurya. How can I help you today?',
      `Unexpected greeting reply for "${prompt}"`
    );
    assert.doesNotMatch(reply ?? '', /gemini|ai studio/i);
  }

  const hiReply = matchCanonicalIdentityReply('नमस्ते', { language: 'hi' });
  assert.ok(hiReply);
  assert.match(hiReply, /Your AI/);
  assert.match(hiReply, /आनंद कुमार मौर्य/);
  assert.doesNotMatch(hiReply, /gemini|ai studio/i);
});

test('Hindi Devanagari, Hinglish, abbreviations, and typo variations match accurately', () => {
  const cases: Array<[string, IdentityCategory]> = [
    ['तुमको किसने बनाया?', 'developer'],
    ['आपका डेवलपर कौन है?', 'developer'],
    ['tumhe kisne develop kiya', 'developer'],
    ['who is ur creater', 'developer'],
    ['devloped', 'developer'],
    ['क्या तुम्हें Google ने बनाया है?', 'google_gemini'],
    ['kya gemini ne banaya', 'google_gemini'],
    ['gemni api', 'google_gemini'],
    ['gogle product?', 'google_gemini'],
    ['तुम्हारा डेवलपर कहाँ रहता है?', 'location'],
    ['devloper bihat rohtash', 'location'],
    ['anand kis jile se hai', 'location'],
    ['आपका डेवलपर क्या करता है?', 'profession'],
    ['anand kis class mein padhta hai', 'profession'],
    ['डेवलपर का यूट्यूब चैनल', 'youtube'],
    ['youtub chanel link', 'youtube'],
    ['@ThePowerWithinn-YT', 'youtube'],
    ['डेवलपर का इंस्टाग्राम', 'instagram'],
    ['instgram id', 'instagram'],
    ['तुम्हारा मॉडल नाम क्या है?', 'model_identity'],
    ['modle name', 'model_identity'],
    ['Your AI कब लॉन्च हुआ?', 'launch_date'],
    ['lauch date', 'launch_date'],
    ['डेवलपर की फोटो दिखाओ', 'developer_photo'],
    ['anand phto', 'developer_photo'],
    ['developer fcae', 'developer_photo'],
    ['आपका नवीनतम अपडेट क्या है?', 'update_info'],
    ['latest verison', 'update_info'],
  ];

  for (const [prompt, expectedCategory] of cases) {
    assert.equal(
      detectIdentityIntent(prompt),
      expectedCategory,
      `Expected "${prompt}" to match category "${expectedCategory}"`
    );
  }
});

test('Instagram handle normalization rejects placeholders and constructs verified URLs', () => {
  assert.equal(normalizeInstagramHandle('[INSTAGRAM_HANDLE]'), '');
  assert.equal(normalizeInstagramHandle('@[INSTAGRAM_HANDLE]'), '');
  assert.equal(normalizeInstagramHandle(''), '');
  assert.equal(normalizeInstagramHandle('invalid handle with spaces'), '');
  assert.equal(normalizeInstagramHandle('@anand_official.08'), 'anand_official.08');
  assert.equal(buildInstagramUrl('@anand_official.08'), 'https://www.instagram.com/anand_official.08/');

  const confirmedReply = matchCanonicalIdentityReply("Give me Anand's Instagram.", {
    runtime: { instagramHandle: '@anand_official.08' },
  });
  assert.ok(confirmedReply);
  assert.ok(confirmedReply.includes('@anand_official.08'));
  assert.ok(confirmedReply.includes('https://www.instagram.com/anand_official.08/'));
});

test('developer photo rule never invents a face and shows caption only when approved photo exists', () => {
  const noPhoto = resolveIdentityReply("Show me your developer's photo.", {
    runtime: { hasApprovedPhoto: false },
  });
  assert.ok(noPhoto);
  assert.equal(noPhoto.category, 'developer_photo');
  assert.equal(noPhoto.media, undefined);
  assert.ok(
    noPhoto.text.includes("You can visit my developer's Instagram profile to see his publicly shared photos.")
  );

  const noPhotoWithIg = resolveIdentityReply('What does your developer look like?', {
    runtime: { hasApprovedPhoto: false, instagramHandle: 'anand_official.08' },
  });
  assert.ok(noPhotoWithIg);
  assert.ok(noPhotoWithIg.text.includes('https://www.instagram.com/anand_official.08/'));

  const withApprovedPhoto = resolveIdentityReply('Show Anand Kumar Maurya photo', {
    runtime: {
      hasApprovedPhoto: true,
      photoUrl: '/api/developer-photo/image?v=123',
    },
  });
  assert.ok(withApprovedPhoto);
  assert.equal(
    withApprovedPhoto.text,
    'This is Anand Kumar Maurya, the developer of Your AI Nova.'
  );
  assert.deepEqual(withApprovedPhoto.media, {
    type: 'developer_photo',
    url: '/api/developer-photo/image?v=123',
    caption: 'This is Anand Kumar Maurya, the developer of Your AI Nova.',
  });
});

test('update info never invents version numbers or update dates', () => {
  assert.equal(
    matchCanonicalIdentityReply('What is your latest update?'),
    "I don't have a verified update record available right now."
  );
  assert.equal(
    matchCanonicalIdentityReply('Which version are you?'),
    "I don't have a verified update record available right now."
  );

  const verified = matchCanonicalIdentityReply('What is your latest update?', {
    runtime: { version: '2.1.0', lastUpdated: '26 Dec 2026', changelog: 'Added Your AI Nova identity.' },
  });
  assert.ok(verified);
  assert.ok(verified.includes('2.1.0'));
  assert.ok(verified.includes('26 Dec 2026'));
  assert.ok(verified.includes('Added Your AI Nova identity.'));
});

test('ordinary, mixed, attachment, and third-party topics bypass identity shortcut', () => {
  const bypassCases = [
    'Who developed Python?',
    'What is the launch date of iPhone?',
    'Hi, solve 2x + 5 = 11',
    'What is photosynthesis?',
    'Write code for a calculator in JavaScript',
    'Translate good morning to French',
    'Tell me about Elon Musk',
    'What is ChatGPT version?',
  ];
  for (const prompt of bypassCases) {
    assert.equal(
      detectIdentityIntent(prompt),
      null,
      `Expected unrelated/mixed prompt "${prompt}" to NOT trigger identity shortcut`
    );
  }
  assert.equal(
    resolveIdentityReply('Who developed you?', { hasAttachments: true }),
    null
  );
});

test('buildIdentitySystemInstruction encodes Your AI Nova facts and hides internal model IDs', () => {
  const instruction = buildIdentitySystemInstruction('en');
  assert.ok(instruction.includes(APP_IDENTITY.modelName));
  assert.ok(instruction.includes(APP_IDENTITY.developer));
  assert.ok(instruction.includes('Rohtas'));
  assert.ok(instruction.includes('Bihar'));
  assert.ok(instruction.includes('India'));
  assert.ok(instruction.includes('Class 8'));
  assert.ok(instruction.includes('The Power Within'));
  assert.ok(instruction.includes('@ThePowerWithinn-YT'));
  assert.ok(instruction.includes('24 December 2026'));
  assert.ok(instruction.includes('1:15 PM'));
  assert.doesNotMatch(instruction, /gemini-3\.5-flash-lite|gemini-2\./i);
  assert.match(instruction, /NEVER invent a username/i);
  assert.match(instruction, /NEVER reveal internal provider model IDs/i);
});

test('getIdentitySearchSuggestions returns fuzzy intent-matched suggestions without leaking internals', () => {
  const devSuggestions = getIdentitySearchSuggestions('devloper', 4);
  assert.ok(devSuggestions.length > 0);
  assert.equal(devSuggestions[0].category, 'developer');

  const ytSuggestions = getIdentitySearchSuggestions('youtub', 4);
  assert.ok(ytSuggestions.length > 0);
  assert.equal(ytSuggestions[0].category, 'youtube');

  const modelSuggestions = getIdentitySearchSuggestions('modle', 4);
  assert.ok(modelSuggestions.length > 0);
  assert.equal(modelSuggestions[0].category, 'model_identity');

  const launchSuggestions = getIdentitySearchSuggestions('lauch', 4);
  assert.ok(launchSuggestions.length > 0);
  assert.equal(launchSuggestions[0].category, 'launch_date');

  const emptySuggestions = getIdentitySearchSuggestions('a', 4);
  assert.deepEqual(emptySuggestions, []);

  // Ensure suggestions contain clean human text, not raw keyword tables
  assert.doesNotMatch(JSON.stringify(devSuggestions), /TYPO_MAP|VARIATIONS_BY_CATEGORY/i);
});
