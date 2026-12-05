'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { DependencyEdgeDTO, ItineraryItemDTO } from '@/lib/api';
import { MOTION_EASE } from '@/lib/motion';

export function RouteMapVisualizer({
  items,
  edges,
  selectedItemId,
  onSelectItem,
}: {
  items: ItineraryItemDTO[];
  edges: DependencyEdgeDTO[];
  selectedItemId?: string | null;
  onSelectItem?: (id: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong bg-surface/60 p-6 text-center text-xs text-ink-secondary">
        Add itinerary legs to visualize your multi-modal route corridor map.
      </div>
    );
  }

  const width = 420;
  const height = Math.max(220, 68 + items.length * 46);
  const points = items.map((item, idx) => {
    const x = 68 + ((idx % 2 === 0 ? 0.18 : 0.72) + (idx * 0.08)) * 180;
    const clampedX = Math.min(315, Math.max(64, x));
    const y = 44 + idx * 48;
    return { item, x: clampedX, y };
  });
  const pointMap = Object.fromEntries(points.map((p) => [p.item.id, p]));

  const edgeColor = (edge: DependencyEdgeDTO) => {
    if (edge.status === 'infeasible') return 'text-rose-500';
    if (edge.status === 'tight') return 'text-amber-500';
    if (edge.status === 'unknown') return 'text-slate-400';
    return 'text-teal-500';
  };

  const nodeClass = (item: ItineraryItemDTO, isSel: boolean) => {
    if (item.dependency_status === 'DIRECT' || item.dependency_status === 'AT_RISK') {
      return isSel ? 'fill-rose-500 stroke-surface' : 'fill-rose-500/80 stroke-rose-300';
    }
    if (item.dependency_status === 'DOWNSTREAM') {
      return isSel ? 'fill-amber-500 stroke-surface' : 'fill-amber-500/80 stroke-amber-300';
    }
    if (item.dependency_status === 'NEEDS_VERIFICATION') {
      return 'fill-slate-400 stroke-surface';
    }
    return isSel ? 'fill-sky-500 stroke-surface' : 'fill-sky-600/85 stroke-sky-300';
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            Interactive Dependency Topology
          </div>
          <div className="font-headline text-sm font-bold text-ink">Corridor &amp; Handoff Map</div>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-ink-muted">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-teal-500" /> Safe</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> Tight</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> Risk</span>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-canvas p-2 overflow-hidden bg-telemetry-grid">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Trip route graph">
          {/* Dependency Edges */}
          {edges.map((edge, idx) => {
            const p1 = pointMap[edge.predecessor_item_id];
            const p2 = pointMap[edge.successor_item_id];
            if (!p1 || !p2) return null;
            const midX = (p1.x + p2.x) / 2 + (idx % 2 === 0 ? 28 : -28);
            const midY = (p1.y + p2.y) / 2;
            const d = `M ${p1.x} ${p1.y} Q ${midX} ${midY} ${p2.x} ${p2.y}`;
            return (
              <motion.path
                key={edge.id}
                d={d}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeDasharray={edge.status === 'healthy' ? undefined : '5 4'}
                className={edgeColor(edge)}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, delay: idx * 0.08, ease: MOTION_EASE }}
              />
            );
          })}

          {/* Fallback linear sequence guides when unlinked */}
          {edges.length === 0 &&
            points.slice(0, -1).map((p, idx) => {
              const next = points[idx + 1];
              return (
                <line
                  key={`seq-${p.item.id}`}
                  x1={p.x}
                  y1={p.y}
                  x2={next.x}
                  y2={next.y}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  className="text-line-strong"
                />
              );
            })}

          {/* Nodes */}
          {points.map(({ item, x, y }, idx) => {
            const isSel = selectedItemId === item.id;
            return (
              <g
                key={item.id}
                onClick={() => onSelectItem?.(item.id)}
                className="cursor-pointer"
              >
                {isSel && (
                  <circle
                    cx={x}
                    cy={y}
                    r="16"
                    className="fill-sky-500/15 stroke-sky-500/50"
                    strokeWidth="1.5"
                  />
                )}
                <circle cx={x} cy={y} r="7.5" className={nodeClass(item, isSel)} strokeWidth="2.5" />
                <text x={x + 13} y={y - 2} className="fill-ink font-mono text-[10px] font-bold">
                  {idx + 1}. {item.location_code || item.item_type.toUpperCase()}
                </text>
                <text x={x + 13} y={y + 10} className="fill-ink-secondary text-[10px]">
                  {item.title.length > 30 ? `${item.title.slice(0, 30)}…` : item.title}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
