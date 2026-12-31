/**
 * Utilities for normalizing LaTeX math delimiters, preserving currency/code,
 * and generating readable plain-text fallbacks for malformed or incomplete math.
 */

export interface MarkdownSegment {
  type: 'code' | 'text';
  content: string;
}

const ENGLISH_CURRENCY_WORDS =
  /\b(and|or|to|for|is|are|was|were|in|at|per|off|usd|eur|inr|gbp|each|more|less|only|from|with|the|costs?|save|spend|total|both|about|around|roughly|between|under|over|price|fee|bill|paid|pay|worth|budget|month|year|day|hour)\b/i;

const MATH_LATEX_CMD_RE = /\\[a-zA-Z]+|\\[,;:!]/;
const STRONG_MATH_CHARS_RE = /[\^_{}=+\-×÷±∓√∫∑∏∂∇≤≥≠≈≡→⇒↔∞·*]/;

/**
 * Splits Markdown into protected code segments (fenced & inline) and prose segments.
 * Handles unclosed streaming fences gracefully.
 */
export function splitMarkdownSegments(input: string): MarkdownSegment[] {
  const segments: MarkdownSegment[] = [];
  let textBuf = '';
  let i = 0;

  const flushText = () => {
    if (textBuf) {
      segments.push({ type: 'text', content: textBuf });
      textBuf = '';
    }
  };

  while (i < input.length) {
    // Check for fenced code block at start of line (up to 3 leading spaces)
    const atLineStart = i === 0 || input[i - 1] === '\n';
    if (atLineStart) {
      const fenceMatch = /^( {0,3})(`{3,}|~{3,})/.exec(input.slice(i));
      if (fenceMatch) {
        const fenceChar = fenceMatch[2][0];
        const fenceLen = fenceMatch[2].length;
        const openEnd = input.indexOf('\n', i);
        if (openEnd === -1) {
          flushText();
          segments.push({ type: 'code', content: input.slice(i) });
          return segments;
        }
        const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}[ \\t]*$`, 'gm');
        closeRe.lastIndex = openEnd + 1;
        const closeMatch = closeRe.exec(input);
        flushText();
        if (closeMatch) {
          const endIdx = input.indexOf('\n', closeMatch.index);
          const sliceEnd = endIdx === -1 ? input.length : endIdx + 1;
          segments.push({ type: 'code', content: input.slice(i, sliceEnd) });
          i = sliceEnd;
        } else {
          // Unclosed streaming fence: protect remainder
          segments.push({ type: 'code', content: input.slice(i) });
          return segments;
        }
        continue;
      }
    }

    // Check for inline code span (`...`)
    if (input[i] === '`') {
      let ticks = 0;
      while (input[i + ticks] === '`') ticks++;
      const marker = '`'.repeat(ticks);
      const searchFrom = i + ticks;
      let closeIdx = -1;
      let pos = searchFrom;
      while (pos < input.length) {
        const found = input.indexOf(marker, pos);
        if (found === -1) break;
        // Ensure exact backtick count
        if (input[found - 1] !== '`' && input[found + ticks] !== '`') {
          closeIdx = found;
          break;
        }
        pos = found + ticks;
      }
      if (closeIdx !== -1) {
        flushText();
        segments.push({ type: 'code', content: input.slice(i, closeIdx + ticks) });
        i = closeIdx + ticks;
        continue;
      }
      // Unclosed backtick(s): treat literally as text
      textBuf += marker;
      i += ticks;
      continue;
    }

    textBuf += input[i];
    i++;
  }

  flushText();
  return segments;
}

/**
 * Finds the index of the matching closing brace `}` starting from `openBraceIdx` (pointing at `{`).
 * Returns -1 if unbalanced.
 */
function findMatchingBrace(str: string, openBraceIdx: number): number {
  if (str[openBraceIdx] !== '{') return -1;
  let depth = 0;
  for (let i = openBraceIdx; i < str.length; i++) {
    const ch = str[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
};

function toMappedScript(raw: string, map: Record<string, string>, prefix: string): string {
  const chars = [...raw];
  if (chars.length > 0 && chars.every((c) => c in map)) {
    return chars.map((c) => map[c]).join('');
  }
  return `${prefix}(${raw})`;
}

/**
 * Converts malformed or incomplete LaTeX into a clean, readable plain-text math fallback.
 */
export function latexToReadableFallback(rawLatex: string): string {
  let out = rawLatex.trim();
  if (!out) return '';

  // Unwrap sizing/styling commands repeatedly
  const unwrapCmds = ['boxed', 'text', 'textrm', 'textsf', 'mathrm', 'mathbf', 'mathit', 'mathsf', 'operatorname'];
  let changed = true;
  let guard = 0;
  while (changed && guard < 12) {
    changed = false;
    guard++;
    for (const cmd of unwrapCmds) {
      const token = `\\${cmd}{`;
      let idx = out.indexOf(token);
      while (idx !== -1) {
        const braceStart = idx + token.length - 1;
        const braceEnd = findMatchingBrace(out, braceStart);
        if (braceEnd !== -1) {
          const inner = out.slice(braceStart + 1, braceEnd);
          out = out.slice(0, idx) + inner + out.slice(braceEnd + 1);
          changed = true;
          idx = out.indexOf(token, idx + inner.length);
        } else {
          // Incomplete brace during streaming: strip command prefix
          out = out.slice(0, idx) + out.slice(braceStart + 1);
          changed = true;
          break;
        }
      }
    }
  }

  // Convert balanced fractions: \frac{a}{b}, \dfrac{a}{b}, \tfrac{a}{b}
  const fracRe = /\\[dt]?frac\{/;
  guard = 0;
  while (guard < 20) {
    guard++;
    const m = fracRe.exec(out);
    if (!m) break;
    const numStart = m.index + m[0].length - 1;
    const numEnd = findMatchingBrace(out, numStart);
    if (numEnd === -1) {
      out = out.slice(0, m.index) + out.slice(numStart + 1);
      break;
    }
    const num = out.slice(numStart + 1, numEnd).trim();
    const afterNum = out.slice(numEnd + 1);
    const denMatch = /^\s*\{/.exec(afterNum);
    if (!denMatch) {
      out = out.slice(0, m.index) + `(${num})/` + afterNum;
      break;
    }
    const denStart = numEnd + 1 + denMatch[0].length - 1;
    const denEnd = findMatchingBrace(out, denStart);
    if (denEnd === -1) {
      const den = out.slice(denStart + 1).trim();
      const simpleNum = /^[a-zA-Z0-9.]+$/.test(num) ? num : `(${num})`;
      const simpleDen = /^[a-zA-Z0-9.]+$/.test(den) ? den : `(${den})`;
      out = out.slice(0, m.index) + `${simpleNum}/${simpleDen}`;
      break;
    }
    const den = out.slice(denStart + 1, denEnd).trim();
    const simpleNum = /^[a-zA-Z0-9.]+$/.test(num) ? num : `(${num})`;
    const simpleDen = /^[a-zA-Z0-9.]+$/.test(den) ? den : `(${den})`;
    out = out.slice(0, m.index) + `${simpleNum}/${simpleDen}` + out.slice(denEnd + 1);
  }

  // Convert \sqrt[n]{x} and \sqrt{x}
  guard = 0;
  while (guard < 20) {
    guard++;
    const idx = out.indexOf('\\sqrt');
    if (idx === -1) break;
    let cursor = idx + 5;
    let rootPrefix = '√';
    while (out[cursor] === ' ') cursor++;
    if (out[cursor] === '[') {
      const closeBr = out.indexOf(']', cursor + 1);
      if (closeBr !== -1) {
        const deg = out.slice(cursor + 1, closeBr).trim();
        rootPrefix = `${toMappedScript(deg, SUPERSCRIPT_MAP, '^')}√`;
        cursor = closeBr + 1;
        while (out[cursor] === ' ') cursor++;
      }
    }
    if (out[cursor] === '{') {
      const end = findMatchingBrace(out, cursor);
      if (end !== -1) {
        const inner = out.slice(cursor + 1, end).trim();
        const formatted = /^[a-zA-Z0-9.]+$/.test(inner) ? `${rootPrefix}${inner}` : `${rootPrefix}(${inner})`;
        out = out.slice(0, idx) + formatted + out.slice(end + 1);
      } else {
        out = out.slice(0, idx) + rootPrefix + out.slice(cursor + 1);
      }
    } else {
      out = out.slice(0, idx) + rootPrefix + out.slice(cursor);
    }
  }

  // Remove \left and \right sizing keywords
  out = out.replace(/\\(?:left|right|big|Big|bigg|Bigg)\s*/g, '');

  // Symbol replacements (use (?![a-zA-Z]) so compact forms like \times10 work)
  const symbols: Array<[RegExp, string]> = [
    [/\\times(?![a-zA-Z])/g, '×'],
    [/\\cdot(?![a-zA-Z])/g, '·'],
    [/\\div(?![a-zA-Z])/g, '÷'],
    [/\\pm(?![a-zA-Z])/g, '±'],
    [/\\mp(?![a-zA-Z])/g, '∓'],
    [/\\neq?(?![a-zA-Z])/g, '≠'],
    [/\\leq?(?![a-zA-Z])/g, '≤'],
    [/\\geq?(?![a-zA-Z])/g, '≥'],
    [/\\approx(?![a-zA-Z])/g, '≈'],
    [/\\equiv(?![a-zA-Z])/g, '≡'],
    [/\\propto(?![a-zA-Z])/g, '∝'],
    [/\\infty(?![a-zA-Z])/g, '∞'],
    [/\\int(?![a-zA-Z])/g, '∫'],
    [/\\sum(?![a-zA-Z])/g, '∑'],
    [/\\prod(?![a-zA-Z])/g, '∏'],
    [/\\partial(?![a-zA-Z])/g, '∂'],
    [/\\nabla(?![a-zA-Z])/g, '∇'],
    [/\\rightarrow(?![a-zA-Z])|\\to(?![a-zA-Z])/g, '→'],
    [/\\leftarrow(?![a-zA-Z])/g, '←'],
    [/\\Rightarrow(?![a-zA-Z])/g, '⇒'],
    [/\\leftrightarrow(?![a-zA-Z])/g, '↔'],
    [/\\therefore(?![a-zA-Z])/g, '∴'],
    [/\\because(?![a-zA-Z])/g, '∵'],
    [/\\alpha(?![a-zA-Z])/g, 'α'],
    [/\\beta(?![a-zA-Z])/g, 'β'],
    [/\\gamma(?![a-zA-Z])/g, 'γ'],
    [/\\Gamma(?![a-zA-Z])/g, 'Γ'],
    [/\\delta(?![a-zA-Z])/g, 'δ'],
    [/\\Delta(?![a-zA-Z])/g, 'Δ'],
    [/\\epsilon(?![a-zA-Z])|\\varepsilon(?![a-zA-Z])/g, 'ε'],
    [/\\theta(?![a-zA-Z])/g, 'θ'],
    [/\\Theta(?![a-zA-Z])/g, 'Θ'],
    [/\\lambda(?![a-zA-Z])/g, 'λ'],
    [/\\Lambda(?![a-zA-Z])/g, 'Λ'],
    [/\\mu(?![a-zA-Z])/g, 'μ'],
    [/\\nu(?![a-zA-Z])/g, 'ν'],
    [/\\pi(?![a-zA-Z])/g, 'π'],
    [/\\rho(?![a-zA-Z])/g, 'ρ'],
    [/\\sigma(?![a-zA-Z])/g, 'σ'],
    [/\\Sigma(?![a-zA-Z])/g, 'Σ'],
    [/\\tau(?![a-zA-Z])/g, 'τ'],
    [/\\phi(?![a-zA-Z])|\\varphi(?![a-zA-Z])/g, 'φ'],
    [/\\psi(?![a-zA-Z])/g, 'ψ'],
    [/\\omega(?![a-zA-Z])/g, 'ω'],
    [/\\Omega(?![a-zA-Z])/g, 'Ω'],
    [/\\(sin|cos|tan|cot|sec|csc|log|ln|lim|exp)(?![a-zA-Z])/g, '$1'],
    [/\^\\circ(?![a-zA-Z])|\\degree(?![a-zA-Z])/g, '°'],
    [/\\(?:quad|qquad)(?![a-zA-Z])/g, '  '],
    [/\\[,;:!]/g, ' '],
    [/\\\\/g, ' ; '],
  ];
  for (const [re, replacement] of symbols) {
    out = out.replace(re, replacement);
  }

  // Convert superscripts/subscripts with braces or single characters
  out = out.replace(/\^\{([^{}]+)\}/g, (_, g1: string) => toMappedScript(g1.trim(), SUPERSCRIPT_MAP, '^'));
  out = out.replace(/\^([0-9+\-ni])/g, (_, c: string) => SUPERSCRIPT_MAP[c] ?? `^${c}`);
  out = out.replace(/_\{([^{}]+)\}/g, (_, g1: string) => toMappedScript(g1.trim(), SUBSCRIPT_MAP, '_'));
  out = out.replace(/_([0-9+\-])/g, (_, c: string) => SUBSCRIPT_MAP[c] ?? `_${c}`);

  // Clean remaining redundant braces / extra whitespace
  out = out.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
  return out;
}

/**
 * Decides whether the content between a pair of single `$...$` delimiters is likely inline math
 * rather than ordinary currency prose (e.g. "$5 and $10").
 */
export function isLikelyMathInline(inner: string): boolean {
  if (!inner) return false;
  // Standard inline math shouldn't have leading or trailing whitespace
  if (/^\s|\s$/.test(inner)) return false;
  if (inner.includes('\n')) return false;

  // Explicit LaTeX command always signals math
  if (MATH_LATEX_CMD_RE.test(inner)) return true;

  // Clearly currency prose: contains common English currency stop words alongside digits
  if (/\d/.test(inner) && ENGLISH_CURRENCY_WORDS.test(inner)) return false;

  // Explicit math operators/structures
  if (STRONG_MATH_CHARS_RE.test(inner)) return true;

  // Division or comparison like 1/2, x/y, a < b, m/s
  if (/[0-9a-zA-Z]\s*[/<>]\s*[0-9a-zA-Z]/.test(inner)) {
    // Exclude URL-like or word/word English patterns like "month/year"
    if (/\/[a-zA-Z]{4,}/.test(inner)) return false;
    return true;
  }

  // Single variable letter (e.g. $x$, $F$, $t'$)
  if (/^[a-zA-Z]'+$|^[a-zA-Z]$/.test(inner)) return true;

  // Numeric value or simple monomial like $2x$, $9.8$, $5.0$
  if (/^-?\d+(?:[.,]\d+)?\s*[a-zA-Z]{0,3}$/.test(inner)) return true;
  if (/^[a-zA-Z]{1,3}\d+$/.test(inner)) return true;

  // Short plain multi-word prose without math symbols is not math
  if (/\s/.test(inner)) return false;

  // Fallback for compact alphanumeric variable tokens (e.g., $dx$, $ma$, $KE$)
  return /^[a-zA-Z0-9.,]+$/.test(inner) && inner.length <= 6;
}

/**
 * Formats a block math expression surrounded by clean blank lines so remark-math always parses it.
 */
function formatDisplayBlock(tex: string, source: string, start: number, end: number): string {
  const before = source.slice(0, start);
  const after = source.slice(end);
  const needsLeadingNL = before.length > 0 && !before.endsWith('\n\n') && !/^[ \t]*$/.test(before.slice(before.lastIndexOf('\n') + 1));
  const prefix = needsLeadingNL ? '\n\n' : before.length > 0 && !before.endsWith('\n') ? '\n' : '';
  const needsTrailingNL = after.length > 0 && !after.startsWith('\n');
  const suffix = needsTrailingNL ? '\n\n' : '';
  return `${prefix}$$\n${tex.trim()}\n$$${suffix}`;
}

/**
 * Normalizes bare \boxed{...} occurrences outside math delimiters into inline math $\boxed{...}$.
 */
function wrapBareBoxed(text: string, addPlaceholder: (value: string) => string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const idx = text.indexOf('\\boxed{', i);
    if (idx === -1) {
      out += text.slice(i);
      break;
    }
    const braceStart = idx + 6;
    const braceEnd = findMatchingBrace(text, braceStart);
    if (braceEnd === -1) {
      out += text.slice(i);
      break;
    }
    out += text.slice(i, idx);
    const expr = text.slice(idx, braceEnd + 1);
    out += addPlaceholder(`$${expr}$`);
    i = braceEnd + 1;
  }
  return out;
}

/**
 * Escapes currency `$` signs in prose while preserving valid single-dollar inline math.
 */
function processSingleDollarSpans(text: string): string {
  let result = '';
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // Preserve already-escaped dollar signs
    if (ch === '\\' && text[i + 1] === '$') {
      result += '\\$';
      i += 2;
      continue;
    }

    if (ch !== '$') {
      result += ch;
      i++;
      continue;
    }

    // Ignore stray $$ that weren't matched as display blocks
    if (text[i + 1] === '$') {
      result += '\\$\\$';
      i += 2;
      continue;
    }

    // Search for a matching closing single '$' before a blank line
    const paraBreak = text.indexOf('\n\n', i + 1);
    const searchLimit = paraBreak === -1 ? text.length : paraBreak;
    let closeIdx = -1;
    let pos = i + 1;
    while (pos < searchLimit) {
      if (text[pos] === '\\' && pos + 1 < searchLimit) {
        pos += 2;
        continue;
      }
      if (text[pos] === '$') {
        if (text[pos + 1] === '$') {
          pos += 2;
          continue;
        }
        closeIdx = pos;
        break;
      }
      pos++;
    }

    if (closeIdx === -1) {
      // Unpaired '$' (e.g., "Costs $50.") -> escape so it renders as plain '$'
      result += '\\$';
      i++;
      continue;
    }

    const inner = text.slice(i + 1, closeIdx);
    if (isLikelyMathInline(inner)) {
      result += `$${inner}$`;
      i = closeIdx + 1;
    } else {
      // Opening '$' is likely currency (e.g., "$5 and $10") -> escape only this '$'
      result += '\\$';
      i++;
    }
  }

  return result;
}

/**
 * Converts any stray bare LaTeX math commands left outside math delimiters in plain prose
 * (e.g. "50 \times 0.5" or "\frac{1}{2}" or "\sqrt{25}") into crisp readable Unicode math.
 */
function convertBareLatexInProse(text: string): string {
  if (!text.includes('\\') && !text.includes('^\\circ')) return text;

  // Replace balanced \frac{a}{b}, \dfrac{a}{b}, \tfrac{a}{b}, \sqrt[n]{x}, \sqrt{x}
  let out = text;
  const cmdPattern = /\\(?:[dt]?frac|sqrt)\b/;
  let guard = 0;
  while (guard < 24 && cmdPattern.test(out)) {
    guard++;
    const m = /\\(?:[dt]?frac|sqrt)(?:\[[^\]]*\])?\s*\{/.exec(out);
    if (!m) break;
    const isFrac = m[0].includes('frac');
    const firstBraceStart = m.index + m[0].length - 1;
    const firstBraceEnd = findMatchingBrace(out, firstBraceStart);
    if (firstBraceEnd === -1) {
      // Unclosed brace: convert the partial command safely
      const partial = latexToReadableFallback(out.slice(m.index));
      out = out.slice(0, m.index) + partial;
      break;
    }
    if (isFrac) {
      const afterFirst = out.slice(firstBraceEnd + 1);
      const denStartMatch = /^\s*\{/.exec(afterFirst);
      if (!denStartMatch) {
        out =
          out.slice(0, m.index) +
          latexToReadableFallback(out.slice(m.index, firstBraceEnd + 1)) +
          afterFirst;
        continue;
      }
      const denBraceStart = firstBraceEnd + 1 + denStartMatch[0].length - 1;
      const denBraceEnd = findMatchingBrace(out, denBraceStart);
      if (denBraceEnd === -1) {
        const partial = latexToReadableFallback(out.slice(m.index));
        out = out.slice(0, m.index) + partial;
        break;
      }
      const converted = latexToReadableFallback(out.slice(m.index, denBraceEnd + 1));
      out = out.slice(0, m.index) + converted + out.slice(denBraceEnd + 1);
    } else {
      const converted = latexToReadableFallback(out.slice(m.index, firstBraceEnd + 1));
      out = out.slice(0, m.index) + converted + out.slice(firstBraceEnd + 1);
    }
  }

  // Replace standalone bare math symbol commands without disturbing \$ or placeholders
  const bareSymbols: Array<[RegExp, string]> = [
    [/\\times(?![a-zA-Z])/g, '×'],
    [/\\cdot(?![a-zA-Z])/g, '·'],
    [/\\div(?![a-zA-Z])/g, '÷'],
    [/\\pm(?![a-zA-Z])/g, '±'],
    [/\\mp(?![a-zA-Z])/g, '∓'],
    [/\\neq?(?![a-zA-Z])/g, '≠'],
    [/\\leq?(?![a-zA-Z])/g, '≤'],
    [/\\geq?(?![a-zA-Z])/g, '≥'],
    [/\\approx(?![a-zA-Z])/g, '≈'],
    [/\\equiv(?![a-zA-Z])/g, '≡'],
    [/\\propto(?![a-zA-Z])/g, '∝'],
    [/\\infty(?![a-zA-Z])/g, '∞'],
    [/\\int(?![a-zA-Z])/g, '∫'],
    [/\\sum(?![a-zA-Z])/g, '∑'],
    [/\\prod(?![a-zA-Z])/g, '∏'],
    [/\\partial(?![a-zA-Z])/g, '∂'],
    [/\\nabla(?![a-zA-Z])/g, '∇'],
    [/\\rightarrow(?![a-zA-Z])|\\to(?![a-zA-Z])/g, '→'],
    [/\\leftarrow(?![a-zA-Z])/g, '←'],
    [/\\Rightarrow(?![a-zA-Z])/g, '⇒'],
    [/\\leftrightarrow(?![a-zA-Z])/g, '↔'],
    [/\\therefore(?![a-zA-Z])/g, '∴'],
    [/\\because(?![a-zA-Z])/g, '∵'],
    [/\\alpha(?![a-zA-Z])/g, 'α'],
    [/\\beta(?![a-zA-Z])/g, 'β'],
    [/\\gamma(?![a-zA-Z])/g, 'γ'],
    [/\\delta(?![a-zA-Z])/g, 'δ'],
    [/\\Delta(?![a-zA-Z])/g, 'Δ'],
    [/\\theta(?![a-zA-Z])/g, 'θ'],
    [/\\lambda(?![a-zA-Z])/g, 'λ'],
    [/\\mu(?![a-zA-Z])/g, 'μ'],
    [/\\pi(?![a-zA-Z])/g, 'π'],
    [/\\rho(?![a-zA-Z])/g, 'ρ'],
    [/\\sigma(?![a-zA-Z])/g, 'σ'],
    [/\\omega(?![a-zA-Z])/g, 'ω'],
    [/\\Omega(?![a-zA-Z])/g, 'Ω'],
    [/\\(sin|cos|tan|cot|sec|csc|log|ln|lim|exp)(?![a-zA-Z])/g, '$1'],
    [/\^\\circ(?![a-zA-Z])|\\degree(?![a-zA-Z])/g, '°'],
  ];

  for (const [re, replacement] of bareSymbols) {
    out = out.replace(re, replacement);
  }

  return out;
}

/**
 * Normalizes prose segment math delimiters while protecting code, currency, and streaming partials.
 */
function processProseSegment(prose: string): string {
  const placeholders: string[] = [];
  const addPlaceholder = (value: string): string => {
    const token = `\uE000MATH${placeholders.length}\uE001`;
    placeholders.push(value);
    return token;
  };

  let text = prose;

  // 1. Protect valid display $$...$$ blocks and ensure clean block spacing
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (full, inner: string, offset: number, src: string) => {
    const formatted = formatDisplayBlock(inner, src, offset, offset + full.length);
    return addPlaceholder(formatted);
  });

  // 2. Convert \[...\] display math blocks into $$\n...\n$$
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, (full, inner: string, offset: number, src: string) => {
    const formatted = formatDisplayBlock(inner, src, offset, offset + full.length);
    return addPlaceholder(formatted);
  });

  // 3. Convert \(...\) inline math delimiters into $...$
  text = text.replace(/\\\(([\s\S]+?)\\\)/g, (_full, inner: string) => {
    const cleaned = inner.replace(/\s*\n\s*/g, ' ').trim();
    if (!cleaned) return '';
    return addPlaceholder(`$${cleaned}$`);
  });

  // 4. Wrap bare standard LaTeX math environments not already inside delimiters
  const envRe =
    /\\begin\{(aligned|align\*?|equation\*?|gather\*?|pmatrix|bmatrix|vmatrix|Vmatrix|matrix|cases)\}([\s\S]*?)\\end\{\1\}/g;
  text = text.replace(envRe, (full, _env: string, _body: string, offset: number, src: string) => {
    const formatted = formatDisplayBlock(full, src, offset, offset + full.length);
    return addPlaceholder(formatted);
  });

  // 5. Handle trailing unclosed display/inline LaTeX delimiters (common while streaming)
  const unclosedDisplay = /(?:\\\[|\$\$)([\s\S]+)$/.exec(text);
  if (unclosedDisplay) {
    const fallback = latexToReadableFallback(unclosedDisplay[1]);
    text = text.slice(0, unclosedDisplay.index) + (fallback ? `\n\n${fallback}\n\n` : '');
  }
  const unclosedInline = /\\\(([\s\S]+)$/.exec(text);
  if (unclosedInline) {
    const fallback = latexToReadableFallback(unclosedInline[1]);
    text = text.slice(0, unclosedInline.index) + fallback;
  }

  // 5b. Rescue trailing unclosed single-$ containing a LaTeX command (e.g., streaming "$\frac{1}{2")
  const unclosedSingleLatex = /(^|[^\\])\$([^$\n]*\\[a-zA-Z][^$\n]*)$/.exec(text);
  if (unclosedSingleLatex) {
    const prefixStart = unclosedSingleLatex.index + unclosedSingleLatex[1].length;
    const fallback = latexToReadableFallback(unclosedSingleLatex[2]);
    text = text.slice(0, prefixStart) + fallback;
  }

  // 6. Rescue bare \boxed{...} outside delimiters
  text = wrapBareBoxed(text, addPlaceholder);

  // 7. Escape currency single '$' while keeping valid single-dollar inline math
  text = processSingleDollarSpans(text);

  // 7b. Protect newly validated inline $...$ spans before rescuing bare LaTeX commands
  text = text.replace(/(?<!\\)\$([^$\n]+?)(?<!\\)\$/g, (full) => addPlaceholder(full));

  // 7c. Convert any stray bare LaTeX commands in prose into clean readable Unicode
  text = convertBareLatexInProse(text);

  // 8. Restore all protected math placeholders
  return text.replace(/\uE000MATH(\d+)\uE001/g, (_m, idx: string) => placeholders[Number(idx)] ?? '');
}

/**
 * Prepares Markdown containing LaTeX math for remark-math + rehype-katex rendering.
 * - Preserves fenced & inline code blocks untouched.
 * - Normalizes \(...\), \[...\], and bare environments/boxed answers.
 * - Converts stray bare LaTeX outside delimiters to clean readable Unicode.
 * - Preserves currency dollar signs in prose.
 * - Smoothly formats unclosed trailing math delimiters during live streaming.
 */
export function prepareMarkdownWithMath(content: string): string {
  if (!content) return '';
  // Fast exit if there are no math or code markers
  if (!content.includes('$') && !content.includes('\\') && !content.includes('`')) {
    return content;
  }

  const segments = splitMarkdownSegments(content);
  return segments
    .map((seg) => (seg.type === 'code' ? seg.content : processProseSegment(seg.content)))
    .join('');
}

/**
 * Converts Markdown containing LaTeX math into clean, student-friendly plain text
 * (no $, $$, \frac, \sqrt, \boxed, or \times), preserving code blocks and ordinary currency.
 */
export function formatMathForPlainText(content: string): string {
  if (!content) return '';
  const segments = splitMarkdownSegments(content);
  return segments
    .map((seg) => {
      if (seg.type === 'code') return seg.content;
      // First normalize delimiters and currency safely
      let text = processProseSegment(seg.content);
      // Convert display $$...$$ blocks to clean readable math
      text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner: string) => latexToReadableFallback(inner));
      // Convert inline $...$ (ignoring escaped \$ currency) to clean readable math
      text = text.replace(/(?<!\\)\$([^$\n]+?)(?<!\\)\$/g, (_m, inner: string) =>
        latexToReadableFallback(inner)
      );
      // Unescape currency \$ back to literal $
      text = text.replace(/\\\$/g, '$');
      return text;
    })
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Converts an assistant answer into natural, teacher-style spoken text for Web Speech TTS
 * so equations and symbols are read aloud clearly without LaTeX commands or dollar syntax.
 */
export function formatMathForSpeech(content: string): string {
  if (!content) return '';
  const withoutCode = content.replace(/```[\s\S]*?```/g, ' code block ');
  let plain = formatMathForPlainText(withoutCode);
  // Remove Markdown structural tokens
  plain = plain
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^[>\-*]\s+/gm, '')
    .replace(/\|/g, ' ');
  // Turn common math symbols into natural spoken words
  plain = plain
    .replace(/√\(([^)]+)\)/g, 'square root of $1')
    .replace(/√(\d+(?:\.\d+)?|[a-zA-Z])/g, 'square root of $1')
    .replace(/×/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/·/g, ' times ')
    .replace(/±/g, ' plus or minus ')
    .replace(/≠/g, ' is not equal to ')
    .replace(/≤/g, ' is less than or equal to ')
    .replace(/≥/g, ' is greater than or equal to ')
    .replace(/≈/g, ' is approximately ')
    .replace(/=/g, ' equals ')
    .replace(/°/g, ' degrees ')
    .replace(/²/g, ' squared ')
    .replace(/³/g, ' cubed ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain;
}
