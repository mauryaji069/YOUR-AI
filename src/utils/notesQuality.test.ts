import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  fingerprintDiagramSvg,
  dedupeNotebookDiagrams,
  dedupeNotebookBullets,
  buildTeacherStyleNoteRules,
} from './notesQuality';

describe('fingerprintDiagramSvg', () => {
  it('returns identical fingerprints for trivially reformatted SVGs', () => {
    const a = '<svg viewBox="0 0 100 100"><text x="10" y="20">Sunlight</text><text x="10" y="40">Glucose</text></svg>';
    const b = '<svg viewBox="0 0 100 100" id="d2"> <!-- note --> <text x="10" y="20">Sunlight</text>  <text x="10" y="40">Glucose</text> </svg>';
    assert.equal(fingerprintDiagramSvg(a), fingerprintDiagramSvg(b));
    assert.equal(fingerprintDiagramSvg(''), '');
  });
});

describe('dedupeNotebookDiagrams', () => {
  it('keeps the first unique diagram and clears duplicate SVGs or labels on later pages', () => {
    const pages = [
      {
        pageNumber: 1,
        heading: 'Photosynthesis',
        diagramLabel: 'Light Reaction Cycle',
        diagramSvg: '<svg viewBox="0 0 100 100"><text>Light Reaction</text><text>Chlorophyll</text></svg>',
      },
      {
        pageNumber: 2,
        heading: 'Leaf Anatomy',
        diagramLabel: 'Leaf Cross Section',
        diagramSvg: '<svg viewBox="0 0 100 100"><text>Stomata</text><text>Cuticle</text></svg>',
      },
      {
        pageNumber: 3,
        heading: 'Recap',
        diagramLabel: 'Light Reaction Cycle',
        diagramSvg: '<svg viewBox="0 0 100 100"><rect x="1" y="1" width="10" height="10"/><text>Different Wrapper</text></svg>',
      },
      {
        pageNumber: 4,
        heading: 'Summary',
        diagramLabel: 'Leaf Structure Again',
        diagramSvg: '<svg viewBox="0 0 100 100"><text>Stomata</text><text>Cuticle</text></svg>',
      },
    ];
    const result = dedupeNotebookDiagrams(pages);
    assert.equal(result.removedCount, 2);
    assert.ok(result.pages[0].diagramSvg);
    assert.ok(result.pages[1].diagramSvg);
    assert.equal(result.pages[2].diagramSvg, '');
    assert.equal(result.pages[3].diagramSvg, '');
  });

  it('tracks seen fingerprints across chunk calls', () => {
    const chunk1 = dedupeNotebookDiagrams([
      {
        pageNumber: 1,
        diagramLabel: 'Water Cycle',
        diagramSvg: '<svg><text>Evaporation</text><text>Condensation</text></svg>',
      },
    ]);
    const chunk2 = dedupeNotebookDiagrams(
      [
        {
          pageNumber: 2,
          diagramLabel: 'Water Cycle Overview',
          diagramSvg: '<svg><text>Evaporation</text><text>Condensation</text></svg>',
        },
      ],
      chunk1.seenFingerprints,
      chunk1.seenLabels
    );
    assert.equal(chunk2.removedCount, 1);
    assert.equal(chunk2.pages[0].diagramSvg, '');
  });
});

describe('dedupeNotebookBullets', () => {
  it('removes repeated long sentences across pages while preserving short labels', () => {
    const pages = [
      {
        pageNumber: 1,
        lines: ['Key Points', 'Force equals mass multiplied by acceleration in standard units.'],
      },
      {
        pageNumber: 2,
        lines: ['Key Points', 'Force equals mass multiplied by acceleration in standard units.', 'Momentum is the product of mass and velocity of a moving body.'],
      },
    ];
    const result = dedupeNotebookBullets(pages);
    assert.equal(result.removedCount, 1);
    assert.deepEqual(result.pages[1].lines, [
      'Key Points',
      'Momentum is the product of mass and velocity of a moving body.',
    ]);
  });
});

describe('buildTeacherStyleNoteRules', () => {
  it('includes anti-repetition, accuracy, and honest short-source guidance', () => {
    const rules = buildTeacherStyleNoteRules();
    assert.match(rules, /ZERO REPEATED DIAGRAMS/i);
    assert.match(rules, /ACCURACY, SPELLING & FORMULA/i);
    assert.match(rules, /HONEST SOURCE LIMITATION/i);
  });
});
