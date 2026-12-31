import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Check, Copy } from 'lucide-react';
import { TypographyMode } from '../types';
import { latexToReadableFallback, prepareMarkdownWithMath } from '../utils/mathFormat';

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: {
    className?: string[] | string;
    [key: string]: unknown;
  };
  children?: HastNode[];
}

function getClasses(node: HastNode): string[] {
  const cls = node.properties?.className;
  if (Array.isArray(cls)) return cls.map(String);
  if (typeof cls === 'string') return cls.split(/\s+/).filter(Boolean);
  return [];
}

function extractNodeText(node: HastNode): string {
  if (node.type === 'text') return node.value ?? '';
  if (!Array.isArray(node.children)) return '';
  return node.children.map(extractNodeText).join('');
}

function canRenderKatex(latex: string, displayMode: boolean): boolean {
  try {
    katex.renderToString(latex, {
      displayMode,
      throwOnError: true,
      strict: 'ignore',
      trust: false,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Rehype plugin that validates each remark-math node against KaTeX before rehype-katex runs.
 * If a single equation is malformed or incomplete, it is replaced with a clean readable
 * plain-text math fallback instead of breaking the response or displaying raw error markup.
 */
function rehypeFallbackInvalidMath() {
  return (tree: HastNode) => {
    const visit = (node: HastNode) => {
      if (!Array.isArray(node.children)) return;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        if (child.type !== 'element') continue;

        // Block math: <pre><code class="language-math math-display">...</code></pre>
        if (child.tagName === 'pre' && Array.isArray(child.children) && child.children.length === 1) {
          const inner = child.children[0];
          const classes = getClasses(inner);
          if (inner.type === 'element' && inner.tagName === 'code' && classes.includes('language-math')) {
            const latex = extractNodeText(inner);
            if (!canRenderKatex(latex, true)) {
              node.children[i] = {
                type: 'element',
                tagName: 'div',
                properties: {
                  className: ['math-fallback', 'math-fallback-display'],
                  role: 'math',
                  'aria-label': latexToReadableFallback(latex),
                },
                children: [{ type: 'text', value: latexToReadableFallback(latex) }],
              };
            }
            continue;
          }
        }

        // Inline math: <code class="language-math math-inline">...</code>
        if (child.tagName === 'code') {
          const classes = getClasses(child);
          if (classes.includes('language-math')) {
            const latex = extractNodeText(child);
            const isDisplay = classes.includes('math-display');
            if (!canRenderKatex(latex, isDisplay)) {
              node.children[i] = {
                type: 'element',
                tagName: isDisplay ? 'div' : 'span',
                properties: {
                  className: isDisplay ? ['math-fallback', 'math-fallback-display'] : ['math-fallback'],
                  role: 'math',
                  'aria-label': latexToReadableFallback(latex),
                },
                children: [{ type: 'text', value: latexToReadableFallback(latex) }],
              };
            }
            continue;
          }
        }

        visit(child);
      }
    };
    visit(tree);
  };
}

interface CodeBlockProps {
  language: string;
  code: string;
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800/80 border-b border-slate-700/60">
        <span className="font-mono text-xs text-slate-300 lowercase">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Code copied' : 'Copy code'}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700/80 transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function sanitizeHref(href?: string): string | undefined {
  if (!href) return undefined;
  try {
    const url = new URL(href, 'https://example.com');
    if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:') {
      return href;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

interface MarkdownRendererProps {
  content: string;
  typographyMode?: TypographyMode;
  isStreaming?: boolean;
}

const REMARK_PLUGINS = [
  remarkGfm,
  [remarkMath, { singleDollarTextMath: true }],
] as const;

const REHYPE_PLUGINS = [
  rehypeFallbackInvalidMath,
  [rehypeKatex, { strict: 'ignore', throwOnError: false, trust: false }],
] as const;

export function MarkdownRenderer({
  content,
  typographyMode = 'student',
  isStreaming = false,
}: MarkdownRendererProps) {
  const preparedContent = useMemo(() => prepareMarkdownWithMath(content), [content]);
  const modeClass = `typography-${typographyMode}`;

  return (
    <div
      className={`markdown-body ${modeClass}${isStreaming ? ' streaming-cursor' : ''}`}
      data-typography-mode={typographyMode}
    >
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS as unknown as Parameters<typeof ReactMarkdown>[0]['remarkPlugins']}
        rehypePlugins={REHYPE_PLUGINS as unknown as Parameters<typeof ReactMarkdown>[0]['rehypePlugins']}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children }) {
            const match = /language-([\w-]+)/.exec(className || '');
            const text = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || text.includes('\n');
            if (isBlock) {
              return <CodeBlock language={match?.[1] ?? 'text'} code={text} />;
            }
            return <code>{children}</code>;
          },
          a({ href, children }) {
            const safe = sanitizeHref(href);
            if (!safe) return <span>{children}</span>;
            return (
              <a href={safe} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
          table({ children }) {
            return (
              <div className="overflow-x-auto my-3">
                <table>{children}</table>
              </div>
            );
          },
        }}
      >
        {preparedContent}
      </ReactMarkdown>
    </div>
  );
}
