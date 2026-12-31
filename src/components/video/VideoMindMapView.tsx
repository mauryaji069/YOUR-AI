import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { Language } from '../../types';
import type { GeneratedMindMapNode } from '../../utils/videoParser';

const BRANCH_COLORS = ['#004AC6', '#0EA5E9', '#7C3AED', '#059669', '#D97706', '#DB2777'];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapLabel(text: string, maxLen = 22): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxLen) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

interface VideoMindMapViewProps {
  root: GeneratedMindMapNode;
  title: string;
  language: Language;
  onNotify: (msg: string) => void;
}

export function VideoMindMapView({ root, title, language, onNotify }: VideoMindMapViewProps) {
  const hi = language === 'hi';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);

  const layout = useMemo(() => {
    const branches = root.children ?? [];
    const totalSub = branches.reduce((acc, b) => acc + Math.max(1, (b.children ?? []).length), 0);
    const height = Math.max(460, totalSub * 48 + 90);
    const width = 980;
    const rootX = 125;
    const rootY = height / 2;
    const branchX = 415;
    const leafX = 760;

    let cursorY = 55;
    const usableH = height - 110;
    const unitH = totalSub > 0 ? usableH / totalSub : 70;

    const nodes = branches.map((b, bIdx) => {
      const children = b.children ?? [];
      const span = Math.max(1, children.length);
      const startY = cursorY;
      const bCenterY = startY + (span * unitH) / 2;
      const leaves = children.map((leaf, lIdx) => ({
        label: leaf.label,
        x: leafX,
        y: startY + (lIdx + 0.5) * unitH,
      }));
      cursorY += span * unitH;
      return {
        label: b.label,
        color: BRANCH_COLORS[bIdx % BRANCH_COLORS.length],
        x: branchX,
        y: bCenterY,
        leaves,
      };
    });

    return { width, height, rootX, rootY, nodes };
  }, [root]);

  const downloadSvg = () => {
    const el = svgRef.current;
    if (!el) return;
    const xml = new XMLSerializer().serializeToString(el);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40) || 'mindmap'}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(hi ? 'माइंड मैप SVG डाउनलोड हुआ।' : 'Mind Map exported as SVG.');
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
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${title.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40) || 'mindmap'}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        onNotify(hi ? 'माइंड मैप PNG डाउनलोड हुआ।' : 'Mind Map exported as PNG.');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const rootLines = wrapLabel(root.label, 18);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {hi ? 'व्याख्यान के सभी मुख्य विषयों का विज़ुअल माइंड मैप' : 'Interactive mind map — zoom to inspect or export high-resolution SVG/PNG.'}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out mind map"
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#004AC6]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in mind map"
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#004AC6]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset mind map zoom"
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

      <div className="overflow-auto rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-white p-3 shadow-sm max-h-[680px]">
        <div
          style={{ width: `${Math.round(zoom * 100)}%`, minWidth: zoom < 1 ? 'auto' : '680px' }}
          className="mx-auto transition-[width] duration-150"
        >
        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="w-full h-auto block"
          role="img"
          aria-label={`Mind map for ${escapeXml(root.label)}`}
        >
          <rect width={layout.width} height={layout.height} fill="#F8FAFF" rx="16" />

          {/* Connectors */}
          {layout.nodes.map((branch, bi) => (
            <g key={`links_${bi}`}>
              <path
                d={`M ${layout.rootX + 86} ${layout.rootY} C ${(layout.rootX + branch.x) / 2} ${layout.rootY}, ${(layout.rootX + branch.x) / 2} ${branch.y}, ${branch.x - 95} ${branch.y}`}
                fill="none"
                stroke={branch.color}
                strokeWidth={2.5}
                strokeOpacity={0.65}
              />
              {branch.leaves.map((leaf, li) => (
                <path
                  key={`ll_${bi}_${li}`}
                  d={`M ${branch.x + 95} ${branch.y} C ${(branch.x + leaf.x) / 2} ${branch.y}, ${(branch.x + leaf.x) / 2} ${leaf.y}, ${leaf.x - 108} ${leaf.y}`}
                  fill="none"
                  stroke={branch.color}
                  strokeWidth={1.8}
                  strokeOpacity={0.45}
                />
              ))}
            </g>
          ))}

          {/* Root node */}
          <g>
            <rect
              x={layout.rootX - 88}
              y={layout.rootY - 38}
              width={176}
              height={76}
              rx={16}
              fill="#004AC6"
            />
            <text
              x={layout.rootX}
              y={layout.rootY - (rootLines.length - 1) * 8 + 4}
              textAnchor="middle"
              fill="#ffffff"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontSize="13.5"
              fontWeight="700"
            >
              {rootLines.map((line, i) => (
                <tspan key={i} x={layout.rootX} dy={i === 0 ? 0 : 17}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>

          {/* Branch & Leaf nodes */}
          {layout.nodes.map((branch, bi) => {
            const bLines = wrapLabel(branch.label, 20);
            return (
              <g key={`b_${bi}`}>
                <rect
                  x={branch.x - 95}
                  y={branch.y - 26}
                  width={190}
                  height={52}
                  rx={12}
                  fill="#ffffff"
                  stroke={branch.color}
                  strokeWidth={2}
                />
                <text
                  x={branch.x}
                  y={branch.y - (bLines.length - 1) * 7 + 4}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  fontSize="12"
                  fontWeight="650"
                >
                  {bLines.map((line, i) => (
                    <tspan key={i} x={branch.x} dy={i === 0 ? 0 : 14}>
                      {line}
                    </tspan>
                  ))}
                </text>

                {branch.leaves.map((leaf, li) => {
                  const lLines = wrapLabel(leaf.label, 26);
                  return (
                    <g key={`l_${bi}_${li}`}>
                      <rect
                        x={leaf.x - 108}
                        y={leaf.y - 20}
                        width={216}
                        height={40}
                        rx={10}
                        fill="#ffffff"
                        stroke="#DCE2F3"
                        strokeWidth={1.3}
                      />
                      <circle cx={leaf.x - 94} cy={leaf.y} r={3.5} fill={branch.color} />
                      <text
                        x={leaf.x - 84}
                        y={leaf.y - (lLines.length - 1) * 6 + 4}
                        fill="#334155"
                        fontFamily="system-ui, -apple-system, sans-serif"
                        fontSize="11"
                        fontWeight="500"
                      >
                        {lLines.map((line, i) => (
                          <tspan key={i} x={leaf.x - 84} dy={i === 0 ? 0 : 12.5}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
        </div>
      </div>
    </div>
  );
}
