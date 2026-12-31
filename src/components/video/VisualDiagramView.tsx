import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { Language } from '../../types';
import type { VisualDiagramData } from '../../utils/studyCatalog';

const ACCENT_PALETTE = ['#004AC6', '#0EA5E9', '#7C3AED', '#059669', '#D97706', '#DB2777'];

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapLines(text: string, maxChars: number, maxLines = 3): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const trimmed = lines.slice(0, maxLines);
    const last = trimmed[maxLines - 1];
    trimmed[maxLines - 1] = last.length > 3 ? `${last.slice(0, maxChars - 1)}…` : last;
    return trimmed;
  }
  return lines;
}

interface VisualDiagramViewProps {
  data: VisualDiagramData;
  language: Language;
  onNotify: (msg: string) => void;
}

export function VisualDiagramView({ data, language, onNotify }: VisualDiagramViewProps) {
  const hi = language === 'hi';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);

  const layout = useMemo(() => {
    const nodes = data.nodes || [];
    const edges = data.edges || [];
    const kind = data.kind;

    if (kind === 'timeline') {
      const cardW = 220;
      const cardH = 128;
      const gap = 42;
      const padX = 52;
      const count = Math.max(1, nodes.length);
      const width = Math.max(920, padX * 2 + count * cardW + (count - 1) * gap);
      const height = 410;
      const axisY = 205;
      return {
        kind,
        width,
        height,
        axisY,
        items: nodes.map((n, i) => ({
          ...n,
          x: padX + i * (cardW + gap),
          y: i % 2 === 0 ? 40 : 242,
          w: cardW,
          h: cardH,
          cx: padX + i * (cardW + gap) + cardW / 2,
          color: ACCENT_PALETTE[i % ACCENT_PALETTE.length],
          above: i % 2 === 0,
        })),
        edges,
      };
    }

    if (kind === 'infographic') {
      const cols = Math.min(3, Math.max(2, nodes.length <= 4 ? 2 : 3));
      const rows = Math.max(1, Math.ceil(nodes.length / cols));
      const cardW = 276;
      const cardH = 148;
      const gapX = 28;
      const gapY = 26;
      const padX = 44;
      const headerH = 92;
      const width = padX * 2 + cols * cardW + (cols - 1) * gapX;
      const height = headerH + rows * cardH + (rows - 1) * gapY + 46;
      return {
        kind,
        width,
        height,
        axisY: 0,
        items: nodes.map((n, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          return {
            ...n,
            x: padX + col * (cardW + gapX),
            y: headerH + row * (cardH + gapY),
            w: cardW,
            h: cardH,
            cx: padX + col * (cardW + gapX) + cardW / 2,
            color: ACCENT_PALETTE[i % ACCENT_PALETTE.length],
            above: true,
          };
        }),
        edges: [],
      };
    }

    if (kind === 'concept-map') {
      // Radial center + orbiting concepts
      const width = 980;
      const height = Math.max(540, nodes.length > 6 ? 620 : 540);
      const centerX = width / 2;
      const centerY = height / 2 + 12;
      const count = nodes.length;
      const rx = 315;
      const ry = 185;
      const items = nodes.map((n, i) => {
        if (i === 0) {
          return {
            ...n,
            x: centerX - 115,
            y: centerY - 52,
            w: 230,
            h: 104,
            cx: centerX,
            color: '#004AC6',
            above: true,
          };
        }
        const orbitCount = Math.max(1, count - 1);
        const angle = ((i - 1) / orbitCount) * Math.PI * 2 - Math.PI / 2;
        const cx = centerX + Math.cos(angle) * rx;
        const cy = centerY + Math.sin(angle) * ry;
        const w = 210;
        const h = 92;
        return {
          ...n,
          x: cx - w / 2,
          y: cy - h / 2,
          w,
          h,
          cx,
          color: ACCENT_PALETTE[(i - 1) % ACCENT_PALETTE.length],
          above: true,
        };
      });
      return { kind, width, height, axisY: 0, items, edges };
    }

    // Flowchart / Process Chart / Schematic Diagram — structured 2-column snake or clean vertical flow
    const isHorizontal = kind === 'process-chart';
    if (isHorizontal) {
      const cardW = 200;
      const cardH = 148;
      const gap = 40;
      const padX = 44;
      const perRow = Math.min(4, Math.max(2, nodes.length));
      const rows = Math.max(1, Math.ceil(nodes.length / perRow));
      const width = padX * 2 + perRow * cardW + (perRow - 1) * gap;
      const height = 96 + rows * cardH + (rows - 1) * 64 + 44;
      const items = nodes.map((n, i) => {
        const row = Math.floor(i / perRow);
        const posInRow = i % perRow;
        const col = row % 2 === 1 ? perRow - 1 - posInRow : posInRow;
        return {
          ...n,
          x: padX + col * (cardW + gap),
          y: 92 + row * (cardH + 64),
          w: cardW,
          h: cardH,
          cx: padX + col * (cardW + gap) + cardW / 2,
          color: ACCENT_PALETTE[i % ACCENT_PALETTE.length],
          above: true,
        };
      });
      return { kind, width, height, axisY: 0, items, edges };
    }

    // Flowchart / Diagram: clean 2-column balanced flow
    const cols = nodes.length <= 4 ? 1 : 2;
    const width = cols === 1 ? 660 : 960;
    const cardW = cols === 1 ? 520 : 370;
    const cardH = 108;
    const gapX = 92;
    const gapY = 48;
    const startX = (width - (cols * cardW + (cols - 1) * gapX)) / 2;
    const rows = Math.max(1, Math.ceil(nodes.length / cols));
    const height = 100 + rows * cardH + (rows - 1) * gapY + 48;

    const items = nodes.map((n, i) => {
      const row = Math.floor(i / cols);
      const rawCol = i % cols;
      const col = cols === 2 && row % 2 === 1 ? 1 - rawCol : rawCol;
      return {
        ...n,
        x: startX + col * (cardW + gapX),
        y: 96 + row * (cardH + gapY),
        w: cardW,
        h: cardH,
        cx: startX + col * (cardW + gapX) + cardW / 2,
        color: ACCENT_PALETTE[i % ACCENT_PALETTE.length],
        above: true,
      };
    });

    return { kind, width, height, axisY: 0, items, edges };
  }, [data]);

  const itemById = useMemo(() => new Map(layout.items.map((item) => [item.id, item])), [layout.items]);

  const safeFileName = (data.title || data.kind).replace(/[^a-z0-9_-]+/gi, '_').slice(0, 44) || 'diagram';

  const downloadSvg = () => {
    const el = svgRef.current;
    if (!el) return;
    const xml = new XMLSerializer().serializeToString(el);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFileName}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(hi ? 'आरेख SVG डाउनलोड हुआ।' : 'Diagram exported as SVG.');
  };

  const downloadPng = () => {
    const el = svgRef.current;
    if (!el) return;
    const xml = new XMLSerializer().serializeToString(el);
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = layout.width * 2;
      canvas.height = layout.height * 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${safeFileName}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        onNotify(hi ? 'आरेख PNG डाउनलोड हुआ।' : 'Diagram exported as PNG.');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const zoomPercent = Math.round(zoom * 100);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {data.subtitle || (hi ? 'ज़ूम करें या उच्च-गुणवत्ता SVG/PNG डाउनलोड करें।' : 'Interactive diagram — zoom to inspect or download as SVG/PNG.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out diagram"
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#004AC6]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in diagram"
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#004AC6]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset diagram zoom"
              className="p-1.5 border-l border-[#DCE2F3] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#004AC6]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={downloadSvg}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {layout.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DCE2F3] dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {hi ? 'इस आरेख के लिए पर्याप्त चरण उपलब्ध नहीं हैं।' : 'Not enough structured points to draw this diagram.'}
        </div>
      ) : (
        <div className="overflow-auto rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white p-3 shadow-sm max-h-[680px]">
          <div style={{ width: `${Math.round(zoom * 100)}%`, minWidth: zoom < 1 ? 'auto' : '640px' }} className="mx-auto transition-[width] duration-150">
            <svg
              ref={svgRef}
              xmlns="http://www.w3.org/2000/svg"
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              className="w-full h-auto block"
              role="img"
              aria-label={escapeXml(data.title)}
            >
              <defs>
                <marker id="diag-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto">
                  <polygon points="0 0, 10 3.5, 0 7" fill="#64748B" />
                </marker>
              </defs>

              <rect width={layout.width} height={layout.height} fill="#F8FAFF" rx="16" />

              {/* Title Header */}
              <text
                x={layout.width / 2}
                y={38}
                textAnchor="middle"
                fill="#0F172A"
                fontFamily="system-ui, -apple-system, sans-serif"
                fontSize="18"
                fontWeight="700"
              >
                {escapeXml(data.title.slice(0, 68))}
              </text>
              {layout.kind !== 'timeline' && data.subtitle && (
                <text
                  x={layout.width / 2}
                  y={60}
                  textAnchor="middle"
                  fill="#475569"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  fontSize="12"
                >
                  {escapeXml(data.subtitle.slice(0, 96))}
                </text>
              )}

              {/* Timeline axis */}
              {layout.kind === 'timeline' && (
                <g>
                  <line x1={40} y1={layout.axisY} x2={layout.width - 40} y2={layout.axisY} stroke="#004AC6" strokeWidth="4" strokeLinecap="round" />
                  {layout.items.map((item) => (
                    <g key={`axis_${item.id}`}>
                      <line
                        x1={item.cx}
                        y1={layout.axisY}
                        x2={item.cx}
                        y2={item.above ? item.y + item.h : item.y}
                        stroke={item.color}
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                      <circle cx={item.cx} cy={layout.axisY} r="9" fill="#FFFFFF" stroke={item.color} strokeWidth="3.5" />
                    </g>
                  ))}
                </g>
              )}

              {/* Edges for concept maps, flowcharts, diagrams, process charts */}
              {layout.kind !== 'timeline' && layout.kind !== 'infographic' && (
                <g>
                  {layout.edges.map((edge, idx) => {
                    const from = itemById.get(edge.from);
                    const to = itemById.get(edge.to);
                    if (!from || !to) return null;
                    const fx = from.x + from.w / 2;
                    const fy = from.y + from.h / 2;
                    const tx = to.x + to.w / 2;
                    const ty = to.y + to.h / 2;

                    // Choose edge anchors cleanly so arrows don't start inside node text
                    const dx = tx - fx;
                    const dy = ty - fy;
                    let sx = fx;
                    let sy = fy;
                    let ex = tx;
                    let ey = ty;
                    if (Math.abs(dx) > Math.abs(dy)) {
                      sx = dx > 0 ? from.x + from.w : from.x;
                      ex = dx > 0 ? to.x - 4 : to.x + to.w + 4;
                    } else {
                      sy = dy > 0 ? from.y + from.h : from.y;
                      ey = dy > 0 ? to.y - 4 : to.y + to.h + 4;
                    }
                    const mx = (sx + ex) / 2;
                    const my = (sy + ey) / 2;
                    return (
                      <g key={`e_${idx}`}>
                        <path
                          d={`M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`}
                          fill="none"
                          stroke="#64748B"
                          strokeWidth="2"
                          strokeOpacity="0.65"
                          markerEnd="url(#diag-arrow)"
                        />
                        {edge.label && (
                          <g>
                            <rect
                              x={mx - Math.min(70, edge.label.length * 3.8 + 8)}
                              y={my - 10}
                              width={Math.min(140, edge.label.length * 7.6 + 16)}
                              height={20}
                              rx={6}
                              fill="#FFFFFF"
                              stroke="#CBD5E1"
                              strokeWidth="1"
                            />
                            <text
                              x={mx}
                              y={my + 4}
                              textAnchor="middle"
                              fill="#334155"
                              fontFamily="system-ui, -apple-system, sans-serif"
                              fontSize="10.5"
                              fontWeight="600"
                            >
                              {escapeXml(edge.label.slice(0, 22))}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Nodes */}
              {layout.items.map((item, idx) => {
                const isRootConcept = layout.kind === 'concept-map' && idx === 0;
                const titleChars = Math.max(18, Math.floor((item.w - 30) / 7.2));
                const detailChars = Math.max(22, Math.floor((item.w - 30) / 6.1));
                const labelLines = wrapLines(item.label, titleChars, 2);
                const detailLines = wrapLines(item.detail || '', detailChars, isRootConcept ? 2 : 3);
                const badgeText = item.badge || `Step ${idx + 1}`;
                const badgeW = Math.min(item.w - 28, Math.max(54, badgeText.length * 6.5 + 18));

                return (
                  <g key={item.id}>
                    <rect
                      x={item.x}
                      y={item.y}
                      width={item.w}
                      height={item.h}
                      rx="14"
                      fill={isRootConcept ? '#004AC6' : '#FFFFFF'}
                      stroke={isRootConcept ? '#003CA3' : item.color}
                      strokeWidth={isRootConcept ? '2.5' : '2'}
                    />
                    {!isRootConcept && (
                      <rect
                        x={item.x}
                        y={item.y}
                        width={item.w}
                        height={6}
                        rx="3"
                        fill={item.color}
                      />
                    )}
                    <rect
                      x={item.x + 14}
                      y={item.y + 14}
                      width={badgeW}
                      height={19}
                      rx="6"
                      fill={isRootConcept ? '#FFFFFF2E' : `${item.color}18`}
                    />
                    <text
                      x={item.x + 14 + badgeW / 2}
                      y={item.y + 27}
                      textAnchor="middle"
                      fill={isRootConcept ? '#FFFFFF' : item.color}
                      fontFamily="system-ui, -apple-system, sans-serif"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {escapeXml(badgeText.slice(0, 22))}
                    </text>

                    <text
                      x={item.x + 14}
                      y={item.y + 52}
                      fill={isRootConcept ? '#FFFFFF' : '#0F172A'}
                      fontFamily="system-ui, -apple-system, sans-serif"
                      fontSize="13"
                      fontWeight="700"
                    >
                      {labelLines.map((line, li) => (
                        <tspan key={li} x={item.x + 14} dy={li === 0 ? 0 : 15}>
                          {escapeXml(line)}
                        </tspan>
                      ))}
                    </text>

                    {detailLines.length > 0 && (
                      <text
                        x={item.x + 14}
                        y={item.y + 52 + labelLines.length * 15 + 4}
                        fill={isRootConcept ? '#DBEAFE' : '#475569'}
                        fontFamily="system-ui, -apple-system, sans-serif"
                        fontSize="11"
                      >
                        {detailLines.map((line, li) => (
                          <tspan key={li} x={item.x + 14} dy={li === 0 ? 0 : 13.5}>
                            {escapeXml(line)}
                          </tspan>
                        ))}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
