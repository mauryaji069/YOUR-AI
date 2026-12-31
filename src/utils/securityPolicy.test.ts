import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCKED_APP_ATTRIBUTION,
  LOCKED_OFFICIAL_WELCOME,
  detectIdentityTamperFields,
  isSafeExternalCaptionUrl,
  hasOwnerConfirmationHeader,
  appendSecurityEvent,
  type SecurityEventRecord,
} from './securityPolicy';

describe('LOCKED_APP_ATTRIBUTION', () => {
  it('locks official identity and attribution strings immutably', () => {
    assert.equal(LOCKED_APP_ATTRIBUTION.appName, 'Your AI');
    assert.equal(LOCKED_APP_ATTRIBUTION.modelName, 'Your AI Nova');
    assert.equal(LOCKED_APP_ATTRIBUTION.developer, 'Anand Kumar Maurya');
    assert.equal(LOCKED_APP_ATTRIBUTION.attributionLine, 'Developed by Anand Kumar Maurya');
    assert.equal(Object.isFrozen(LOCKED_APP_ATTRIBUTION), true);
  });

  it('locks exact official welcome screen wording immutably', () => {
    assert.equal(LOCKED_OFFICIAL_WELCOME.heading, 'Hello! I am Your AI.');
    assert.equal(
      LOCKED_OFFICIAL_WELCOME.subtitle,
      'Developed by Anand Kumar Maurya. How can I help you today?'
    );
    assert.equal(LOCKED_OFFICIAL_WELCOME.tagline, 'Intelligence Beyond Limits.');
    assert.equal(Object.isFrozen(LOCKED_OFFICIAL_WELCOME), true);
  });
});

describe('detectIdentityTamperFields', () => {
  it('flags direct and nested attempts to overwrite protected fields', () => {
    const flagged = detectIdentityTamperFields({
      bio: 'Updated bio',
      developerName: 'Impostor',
      nested: { isAdmin: true, appName: 'Fake AI' },
    });
    assert.deepEqual(flagged.sort(), ['developerName', 'nested.appName', 'nested.isAdmin']);
  });

  it('allows normal profile update fields and explicitly allowlisted names', () => {
    assert.deepEqual(
      detectIdentityTamperFields({ bio: 'Student & creator', tagline: 'Building Your AI' }),
      []
    );
    assert.deepEqual(
      detectIdentityTamperFields({ bio: 'ok', developer: 'Anand' }, { allowFieldNames: ['developer'] }),
      []
    );
  });

  it('handles null, primitives, and deep nesting safely', () => {
    assert.deepEqual(detectIdentityTamperFields(null), []);
    assert.deepEqual(detectIdentityTamperFields('hello'), []);
    assert.deepEqual(
      detectIdentityTamperFields({ a: { b: { c: { d: { e: { role: 'owner' } } } } } }),
      []
    );
  });
});

describe('isSafeExternalCaptionUrl', () => {
  it('allows legitimate HTTPS YouTube and GoogleVideo caption URLs', () => {
    assert.equal(
      isSafeExternalCaptionUrl('https://www.youtube.com/api/timedtext?v=abc123&lang=en'),
      true
    );
    assert.equal(
      isSafeExternalCaptionUrl('https://youtube.com/api/timedtext?v=abc123'),
      true
    );
    assert.equal(
      isSafeExternalCaptionUrl('https://rr1---sn-abc.googlevideo.com/videoplayback?expire=1'),
      true
    );
  });

  it('blocks non-HTTPS, loopback, private IP, metadata, credentials, and lookalike domains', () => {
    const blocked = [
      'http://www.youtube.com/api/timedtext?v=abc123',
      'https://localhost/api/timedtext',
      'https://127.0.0.1/api/timedtext',
      'https://169.254.169.254/latest/meta-data/',
      'https://10.0.0.5/secret',
      'https://192.168.1.1/admin',
      'https://172.16.0.1/internal',
      'https://evil.com/youtube.com',
      'https://notyoutube.com/api/timedtext',
      'https://user:pass@www.youtube.com/api/timedtext',
      'https://www.youtube.com:8443/api/timedtext',
      'javascript:alert(1)',
      '',
      null,
    ];
    for (const url of blocked) {
      assert.equal(isSafeExternalCaptionUrl(url), false, `Expected blocked: ${String(url)}`);
    }
  });
});

describe('hasOwnerConfirmationHeader', () => {
  it('accepts exact confirmation token case-insensitively and rejects others', () => {
    assert.equal(hasOwnerConfirmationHeader('owner-approved'), true);
    assert.equal(hasOwnerConfirmationHeader(' OWNER-APPROVED '), true);
    assert.equal(hasOwnerConfirmationHeader('yes'), false);
    assert.equal(hasOwnerConfirmationHeader(''), false);
    assert.equal(hasOwnerConfirmationHeader(undefined), false);
  });
});

describe('appendSecurityEvent', () => {
  it('keeps newest events first and caps buffer size', () => {
    let list: SecurityEventRecord[] = [];
    for (let i = 1; i <= 5; i++) {
      list = appendSecurityEvent(
        list,
        {
          type: 'admin_access_denied',
          actor: `user${i}`,
          route: '/api/admin/access-policy',
          detail: `Attempt ${i}`,
        },
        3
      );
    }
    assert.equal(list.length, 3);
    assert.equal(list[0].detail, 'Attempt 5');
    assert.equal(list[2].detail, 'Attempt 3');
  });
});
