import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatMathForPlainText,
  formatMathForSpeech,
  isLikelyMathInline,
  latexToReadableFallback,
  prepareMarkdownWithMath,
} from './mathFormat.ts';

describe('prepareMarkdownWithMath', () => {
  it('converts all 8 required \\(...\\) expressions to clean inline $...$', () => {
    const cases: Array<[string, string]> = [
      ['\\(\\sqrt{25}=5\\)', '$\\sqrt{25}=5$'],
      ['\\(\\frac{1}{2}+\\frac{1}{4}=\\frac{3}{4}\\)', '$\\frac{1}{2}+\\frac{1}{4}=\\frac{3}{4}$'],
      ['\\(a^2+b^2=c^2\\)', '$a^2+b^2=c^2$'],
      ['\\(F=ma\\)', '$F=ma$'],
      ['\\(E=mc^2\\)', '$E=mc^2$'],
      ['\\(\\int_0^1 x^2e^x\\,dx=e-2\\)', '$\\int_0^1 x^2e^x\\,dx=e-2$'],
      ['\\(v=u+at\\)', '$v=u+at$'],
      ['\\(6.674\\times10^{-11}\\)', '$6.674\\times10^{-11}$'],
    ];

    for (const [input, expected] of cases) {
      assert.equal(prepareMarkdownWithMath(input), expected);
    }
  });

  it('converts \\[...\\] display math into standalone $$ blocks', () => {
    const out = prepareMarkdownWithMath('Formula:\\[F = \\frac{G m_1 m_2}{r^2}\\]Done.');
    assert.ok(out.includes('$$\nF = \\frac{G m_1 m_2}{r^2}\n$$'));
  });

  it('trims whitespace inside \\( ... \\) so remark-math parses reliably', () => {
    assert.equal(prepareMarkdownWithMath('\\( x^2 + 1 \\)'), '$x^2 + 1$');
  });

  it('preserves fenced code blocks and inline code untouched', () => {
    const input = [
      'Use `\\(\\frac{1}{2}\\)` and `$5` in code:',
      '```bash',
      'PRICE=$5',
      'echo "\\[x^2\\]"',
      '```',
      'Result: \\(\\sqrt{25}=5\\)',
    ].join('\n');

    const out = prepareMarkdownWithMath(input);
    assert.ok(out.includes('`\\(\\frac{1}{2}\\)`'));
    assert.ok(out.includes('PRICE=$5'));
    assert.ok(out.includes('echo "\\[x^2\\]"'));
    assert.ok(out.includes('Result: $\\sqrt{25}=5$'));
  });

  it('preserves ordinary currency dollar amounts without mangling them into math', () => {
    assert.equal(
      prepareMarkdownWithMath('The book costs $5 and the pen costs $10.'),
      'The book costs \\$5 and the pen costs \\$10.'
    );
    assert.equal(
      prepareMarkdownWithMath('Your total is $1,250.50 today.'),
      'Your total is \\$1,250.50 today.'
    );
  });

  it('handles bare \\boxed{...} with nested braces', () => {
    assert.equal(
      prepareMarkdownWithMath('Final Answer: \\boxed{\\frac{3}{4}\\text{ m}}'),
      'Final Answer: $\\boxed{\\frac{3}{4}\\text{ m}}$'
    );
  });

  it('wraps bare aligned/matrix environments into display $$ blocks', () => {
    const input = '\\begin{aligned}x &= 2 \\\\ y &= 3\\end{aligned}';
    const out = prepareMarkdownWithMath(input);
    assert.equal(out, '$$\n\\begin{aligned}x &= 2 \\\\ y &= 3\\end{aligned}\n$$');
  });

  it('produces readable fallback for unclosed streaming delimiters', () => {
    const partialDisplay = 'Step 1:\\[\\frac{1}{2} + \\sqrt{25}';
    const outDisplay = prepareMarkdownWithMath(partialDisplay);
    assert.ok(!outDisplay.includes('\\['));
    assert.ok(outDisplay.includes('1/2 + √25'));

    const partialInline = 'Value is \\(6.674 \\times 10^{-11}';
    const outInline = prepareMarkdownWithMath(partialInline);
    assert.ok(!outInline.includes('\\('));
    assert.ok(outInline.includes('6.674 × 10⁻¹¹'));

    const partialSingle = 'Half is $\\frac{1}{2';
    const outSingle = prepareMarkdownWithMath(partialSingle);
    assert.ok(!outSingle.includes('$\\frac'));
    assert.ok(outSingle.includes('1/2'));
  });

  it('rescues bare LaTeX commands outside delimiters without affecting currency', () => {
    const out = prepareMarkdownWithMath('We compute \\frac{1}{2} and 50 \\times 0.5 = 25 and \\sqrt{25} = 5. Price: $25.');
    assert.equal(out, 'We compute 1/2 and 50 × 0.5 = 25 and √25 = 5. Price: \\$25.');
  });
});

describe('isLikelyMathInline', () => {
  it('distinguishes math expressions from currency prose', () => {
    assert.equal(isLikelyMathInline('x^2 + 1'), true);
    assert.equal(isLikelyMathInline('\\frac{1}{2}'), true);
    assert.equal(isLikelyMathInline('F=ma'), true);
    assert.equal(isLikelyMathInline('x'), true);
    assert.equal(isLikelyMathInline('5 and '), false);
    assert.equal(isLikelyMathInline('10 per month'), false);
    assert.equal(isLikelyMathInline('1,200/month'), false);
  });
});

describe('latexToReadableFallback', () => {
  it('converts common LaTeX constructs into crisp readable Unicode text', () => {
    assert.equal(latexToReadableFallback('\\sqrt{25}=5'), '√25=5');
    assert.equal(latexToReadableFallback('\\frac{1}{2}+\\frac{1}{4}=\\frac{3}{4}'), '1/2+1/4=3/4');
    assert.equal(latexToReadableFallback('6.674\\times10^{-11}'), '6.674×10⁻¹¹');
    assert.equal(latexToReadableFallback('\\boxed{v = 10\\text{ m/s}}'), 'v = 10 m/s');
    assert.equal(latexToReadableFallback('\\frac{\\sqrt{x+1}}{2'), '(√(x+1))/2');
  });
});

describe('formatMathForPlainText & formatMathForSpeech', () => {
  it('strips LaTeX delimiters for clean student-friendly Copy while preserving currency and code', () => {
    const input = 'Cost is $25.\n\n$$\\boxed{F = 50 \\times 0.5 = 25\\text{ N}}$$\n\nHalf is $\\frac{1}{2}$ and $\\sqrt{25}=5$.';
    const plain = formatMathForPlainText(input);
    assert.ok(!plain.includes('$$'));
    assert.ok(!plain.includes('\\boxed'));
    assert.ok(!plain.includes('\\frac'));
    assert.ok(!plain.includes('\\sqrt'));
    assert.ok(!plain.includes('\\times'));
    assert.ok(plain.includes('$25'));
    assert.ok(plain.includes('F = 50 × 0.5 = 25 N'));
    assert.ok(plain.includes('1/2'));
    assert.ok(plain.includes('√25=5'));
  });

  it('produces natural spoken text for Web Speech TTS', () => {
    const spoken = formatMathForSpeech('### Final Answer\n**Result:** $$\\sqrt{25} = 5$$ and $50 \\times 0.5 = 25$, $\\sin 30^\\circ = 0.5$');
    assert.ok(!spoken.includes('$'));
    assert.ok(!spoken.includes('\\'));
    assert.ok(spoken.includes('square root of 25'));
    assert.ok(spoken.includes('equals'));
    assert.ok(spoken.includes('times'));
    assert.ok(spoken.includes('degrees'));
  });
});
