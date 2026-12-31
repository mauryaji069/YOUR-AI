export interface SvgLayerInfo {
  id: string;
  name: string;
  visible: boolean;
  index: number;
}

export interface SvgTextNode {
  index: number;
  text: string;
}

export const STARTER_LAYERED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <g id="layer-background" data-name="Background Canvas">
    <rect x="0" y="0" width="800" height="500" rx="24" fill="#0B1020" />
    <circle cx="670" cy="110" r="180" fill="#2A1E5C" opacity="0.45" />
    <circle cx="140" cy="410" r="150" fill="#172554" opacity="0.5" />
  </g>
  <g id="layer-grid" data-name="Reference Grid">
    <line x1="80" y1="250" x2="720" y2="250" stroke="#334155" stroke-width="1" stroke-dasharray="6 6" />
    <line x1="400" y1="70" x2="400" y2="430" stroke="#334155" stroke-width="1" stroke-dasharray="6 6" />
    <rect x="64" y="56" width="672" height="388" rx="16" fill="none" stroke="#1E293B" stroke-width="1.5" />
  </g>
  <g id="layer-nodes" data-name="Workflow Nodes">
    <rect x="110" y="190" width="145" height="120" rx="14" fill="#141C33" stroke="#4F46E5" stroke-width="2" />
    <rect x="328" y="165" width="145" height="170" rx="14" fill="#1A173B" stroke="#7C5CFF" stroke-width="2.5" />
    <rect x="546" y="190" width="145" height="120" rx="14" fill="#141C33" stroke="#38BDF8" stroke-width="2" />
  </g>
  <g id="layer-connectors" data-name="Data Flow Arrows">
    <line x1="255" y1="250" x2="320" y2="250" stroke="#818CF8" stroke-width="3" stroke-linecap="round" />
    <polygon points="326,250 314,242 314,258" fill="#818CF8" />
    <line x1="473" y1="250" x2="538" y2="250" stroke="#38BDF8" stroke-width="3" stroke-linecap="round" />
    <polygon points="544,250 532,242 532,258" fill="#38BDF8" />
  </g>
  <g id="layer-accents" data-name="Core Emblems">
    <circle cx="182" cy="230" r="20" fill="#2563EB" opacity="0.25" />
    <circle cx="182" cy="230" r="9" fill="#60A5FA" />
    <polygon points="400,202 424,252 400,240 376,252" fill="#004AC6" />
    <circle cx="618" cy="230" r="20" fill="#38BDF8" opacity="0.22" />
    <circle cx="618" cy="230" r="9" fill="#38BDF8" />
  </g>
  <g id="layer-typography" data-name="Labels and Copy">
    <text x="400" y="106" text-anchor="middle" fill="#EEF2FF" font-family="Alata, sans-serif" font-size="22" font-weight="400">Your AI Processing Pipeline</text>
    <text x="400" y="130" text-anchor="middle" fill="#94A3B8" font-family="Instrument Sans, sans-serif" font-size="13">Toggle layers, reorder groups, edit labels, and export clean SVG</text>
    <text x="182" y="276" text-anchor="middle" fill="#E2E8F0" font-family="Alata, sans-serif" font-size="15" font-weight="400">Input</text>
    <text x="182" y="294" text-anchor="middle" fill="#94A3B8" font-family="Instrument Sans, sans-serif" font-size="11">Text, Image, PDF</text>
    <text x="400" y="286" text-anchor="middle" fill="#EEF2FF" font-family="Alata, sans-serif" font-size="16" font-weight="400">Your AI</text>
    <text x="400" y="306" text-anchor="middle" fill="#BFDBFE" font-family="Instrument Sans, sans-serif" font-size="11">Smart Reasoning</text>
    <text x="618" y="276" text-anchor="middle" fill="#E2E8F0" font-family="Alata, sans-serif" font-size="15" font-weight="400">Output</text>
    <text x="618" y="294" text-anchor="middle" fill="#94A3B8" font-family="Instrument Sans, sans-serif" font-size="11">Steps, Code, SVG</text>
  </g>
</svg>`;

interface TopGroupSpan {
  start: number;
  end: number;
  openTagEnd: number;
  openTag: string;
  raw: string;
  id: string;
  name: string;
  visible: boolean;
}

function findTopLevelGroups(svg: string): TopGroupSpan[] {
  const rootMatch = svg.match(/<svg\b[^>]*>/i);
  if (!rootMatch || rootMatch.index === undefined) return [];
  const rootEnd = rootMatch.index + rootMatch[0].length;
  const closeIdx = svg.lastIndexOf('</svg>');
  const bodyEnd = closeIdx > rootEnd ? closeIdx : svg.length;

  const groups: TopGroupSpan[] = [];
  const tagRe = /<\/?g\b[^>]*>/gi;
  tagRe.lastIndex = rootEnd;

  let depth = 0;
  let currentStart = -1;
  let currentOpenTag = '';
  let currentOpenTagEnd = -1;

  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(svg)) !== null && m.index < bodyEnd) {
    const token = m[0];
    const isClosing = token.startsWith('</');
    const isSelfClosing = token.endsWith('/>');

    if (isClosing) {
      depth--;
      if (depth === 0 && currentStart !== -1) {
        const end = m.index + token.length;
        const idMatch = currentOpenTag.match(/\bid\s*=\s*"([^"]*)"/i);
        const nameMatch = currentOpenTag.match(/\bdata-name\s*=\s*"([^"]*)"/i);
        const hidden = /\bdisplay\s*=\s*"none"/i.test(currentOpenTag) || /\bvisibility\s*=\s*"hidden"/i.test(currentOpenTag);
        const id = idMatch ? idMatch[1] : `layer-${groups.length + 1}`;
        const name = nameMatch ? nameMatch[1] : id.replace(/[-_]/g, ' ');
        groups.push({
          start: currentStart,
          end,
          openTagEnd: currentOpenTagEnd,
          openTag: currentOpenTag,
          raw: svg.slice(currentStart, end),
          id,
          name,
          visible: !hidden,
        });
        currentStart = -1;
      }
      if (depth < 0) depth = 0;
    } else if (!isSelfClosing) {
      if (depth === 0) {
        currentStart = m.index;
        currentOpenTag = token;
        currentOpenTagEnd = m.index + token.length;
      }
      depth++;
    }
  }

  return groups;
}

export function extractSvgLayers(svg: string): SvgLayerInfo[] {
  return findTopLevelGroups(svg).map((g, index) => ({
    id: g.id,
    name: g.name,
    visible: g.visible,
    index,
  }));
}

export function toggleSvgLayerVisibility(svg: string, layerId: string): string {
  const groups = findTopLevelGroups(svg);
  const target = groups.find((g) => g.id === layerId);
  if (!target) return svg;

  let nextOpen = target.openTag;
  if (target.visible) {
    if (/\bdisplay\s*=\s*"[^"]*"/i.test(nextOpen)) {
      nextOpen = nextOpen.replace(/\bdisplay\s*=\s*"[^"]*"/i, 'display="none"');
    } else {
      nextOpen = nextOpen.replace(/>$/, ' display="none">');
    }
  } else {
    nextOpen = nextOpen.replace(/\s*\bdisplay\s*=\s*"none"/gi, '').replace(/\s*\bvisibility\s*=\s*"hidden"/gi, '');
  }

  return svg.slice(0, target.start) + nextOpen + svg.slice(target.openTagEnd);
}

export function moveSvgLayer(svg: string, layerId: string, direction: 'up' | 'down'): string {
  const groups = findTopLevelGroups(svg);
  const idx = groups.findIndex((g) => g.id === layerId);
  if (idx === -1) return svg;

  const swapWith = direction === 'up' ? idx + 1 : idx - 1;
  if (swapWith < 0 || swapWith >= groups.length) return svg;

  const before = svg.slice(0, groups[0].start);
  const after = svg.slice(groups[groups.length - 1].end);
  const reordered = groups.map((g) => g.raw);
  const temp = reordered[idx];
  reordered[idx] = reordered[swapWith];
  reordered[swapWith] = temp;

  return `${before}${reordered.join('\n  ')}${after}`;
}

export function extractSvgTextNodes(svg: string): SvgTextNode[] {
  const nodes: SvgTextNode[] = [];
  const textRe = /<text\b[^>]*>([\s\S]*?)<\/text>/gi;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = textRe.exec(svg)) !== null) {
    const cleanText = m[1].replace(/<[^>]+>/g, '').trim();
    nodes.push({ index: idx, text: cleanText });
    idx++;
  }
  return nodes;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function updateSvgTextNode(svg: string, targetIndex: number, newText: string): string {
  const textRe = /(<text\b[^>]*>)([\s\S]*?)(<\/text>)/gi;
  let current = 0;
  return svg.replace(textRe, (full, open: string, _body: string, close: string) => {
    const match = current === targetIndex;
    current++;
    if (!match) return full;
    return `${open}${escapeXml(newText)}${close}`;
  });
}

export function recolorSvgLayer(
  svg: string,
  layerId: string,
  newHex: string,
  targetAttr: 'fill' | 'stroke' = 'fill'
): string {
  if (!/^#[0-9a-fA-F]{3,8}$/.test(newHex)) return svg;
  const groups = findTopLevelGroups(svg);
  const target = groups.find((g) => g.id === layerId);
  if (!target) return svg;

  const attrRe = new RegExp(`\\b${targetAttr}\\s*=\\s*"(?!none)[^"]*"`, 'gi');
  const updatedGroup = target.raw.replace(attrRe, `${targetAttr}="${newHex}"`);
  return svg.slice(0, target.start) + updatedGroup + svg.slice(target.end);
}
