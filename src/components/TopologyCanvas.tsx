"use client";

import type { ServiceEdge, ServiceNode, ServiceState, ServiceTier } from "@/types/incident";

interface TopologyCanvasProps {
  nodes: ServiceNode[];
  edges: ServiceEdge[];
  nodeStates: Map<string, ServiceState>;
  activeServiceKey: string | null;
  selectedServiceKey: string | null;
  rootCauseNodeKey: string | null;
  onSelectService: (nodeKey: string | null) => void;
}

const STATE_STYLES: Record<
  ServiceState,
  { stroke: string; fill: string; badge: string; dot: string; label: string }
> = {
  healthy: {
    stroke: "#10B981",
    fill: "#0B1F1B",
    badge: "text-emerald-300",
    dot: "#34D399",
    label: "HEALTHY"
  },
  degraded: {
    stroke: "#F59E0B",
    fill: "#231A0B",
    badge: "text-amber-300",
    dot: "#FBBF24",
    label: "DEGRADED"
  },
  failing: {
    stroke: "#F43F5E",
    fill: "#291019",
    badge: "text-rose-300",
    dot: "#FB7185",
    label: "FAILING"
  },
  recovering: {
    stroke: "#06B6D4",
    fill: "#0A222D",
    badge: "text-cyan-300",
    dot: "#22D3EE",
    label: "RECOVERING"
  }
};

const TIER_COLUMNS: Array<{ tier: ServiceTier; label: string; x: number }> = [
  { tier: "edge", label: "EDGE", x: 110 },
  { tier: "compute", label: "COMPUTE", x: 340 },
  { tier: "data", label: "DATA", x: 580 },
  { tier: "external", label: "EXTERNAL", x: 810 }
];

export function TopologyCanvas({
  nodes,
  edges,
  nodeStates,
  activeServiceKey,
  selectedServiceKey,
  rootCauseNodeKey,
  onSelectService
}: TopologyCanvasProps) {
  const nodeMap = new Map(nodes.map((n) => [n.node_key, n]));

  return (
    <div className="rounded-xl border border-slate-800 bg-[#101726] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Live Blast-Radius Dependency Graph
          </h2>
          <p className="text-xs text-slate-400">
            Click any service node to filter its events in the timeline stream
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {(["healthy", "degraded", "failing", "recovering"] as ServiceState[]).map(
            (st) => (
              <span key={st} className="inline-flex items-center gap-1.5 text-slate-300">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: STATE_STYLES[st].dot }}
                />
                {STATE_STYLES[st].label}
              </span>
            )
          )}
          {selectedServiceKey && (
            <button
              type="button"
              onClick={() => onSelectService(null)}
              className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
            >
              Clear filter
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-800/90 bg-[#090D16]">
        <svg
          viewBox="0 0 940 390"
          className="h-[340px] w-full min-w-[680px]"
          role="img"
          aria-label="Service dependency and failure cascade topology"
        >
          <defs>
            <pattern
              id="grid-pattern"
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="#162033"
                strokeWidth="1"
              />
            </pattern>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
            </marker>
            <marker
              id="arrow-hot"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#FB7185" />
            </marker>
          </defs>

          <rect width="940" height="390" fill="url(#grid-pattern)" />

          {/* Tier Column Headers */}
          {TIER_COLUMNS.map((col) => (
            <g key={col.tier}>
              <line
                x1={col.x}
                y1={28}
                x2={col.x}
                y2={372}
                stroke="#1E293B"
                strokeDasharray="3 6"
              />
              <text
                x={col.x}
                y={22}
                textAnchor="middle"
                fill="#64748B"
                fontSize="10"
                fontWeight="700"
                letterSpacing="1.6"
              >
                {col.label}
              </text>
            </g>
          ))}

          {/* Dependency Edges */}
          {edges.map((edge, idx) => {
            const src = nodeMap.get(edge.source_key);
            const dst = nodeMap.get(edge.target_key);
            if (!src || !dst) return null;

            const srcState = nodeStates.get(src.node_key) ?? "healthy";
            const dstState = nodeStates.get(dst.node_key) ?? "healthy";
            const isHot =
              srcState === "failing" ||
              dstState === "failing" ||
              srcState === "degraded" ||
              dstState === "degraded";

            const x1 = src.pos_x + 76;
            const y1 = src.pos_y;
            const x2 = dst.pos_x - 76;
            const y2 = dst.pos_y;
            const midX = (x1 + x2) / 2;
            const d =
              Math.abs(x2 - x1) < 40
                ? `M ${src.pos_x} ${src.pos_y} Q ${src.pos_x + 70} ${(src.pos_y + dst.pos_y) / 2} ${dst.pos_x} ${dst.pos_y}`
                : `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

            const labelX = (x1 + x2) / 2;
            const labelY = (y1 + y2) / 2 - 7;

            return (
              <g key={`${edge.source_key}-${edge.target_key}-${idx}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={isHot ? "#F43F5E" : "#334155"}
                  strokeWidth={isHot ? 2.2 : 1.5}
                  className={isHot ? "edge-flow" : undefined}
                  markerEnd={isHot ? "url(#arrow-hot)" : "url(#arrow-muted)"}
                />
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  fill={isHot ? "#FDA4AF" : "#64748B"}
                  fontSize="10"
                >
                  {edge.relation_label}
                </text>
              </g>
            );
          })}

          {/* Service Nodes */}
          {nodes.map((node) => {
            const state = nodeStates.get(node.node_key) ?? "healthy";
            const style = STATE_STYLES[state];
            const isActive = activeServiceKey === node.node_key;
            const isSelected = selectedServiceKey === node.node_key;
            const isRootCause = rootCauseNodeKey === node.node_key;

            return (
              <g
                key={node.node_key}
                transform={`translate(${node.pos_x}, ${node.pos_y})`}
                onClick={() =>
                  onSelectService(isSelected ? null : node.node_key)
                }
                className="cursor-pointer"
              >
                {isActive && (
                  <rect
                    x={-84}
                    y={-36}
                    width={168}
                    height={72}
                    rx={14}
                    fill="none"
                    stroke={style.stroke}
                    strokeWidth={2}
                    className="node-pulse"
                  />
                )}
                <rect
                  x={-78}
                  y={-30}
                  width={156}
                  height={60}
                  rx={10}
                  fill={style.fill}
                  stroke={isSelected ? "#38BDF8" : style.stroke}
                  strokeWidth={isSelected ? 2.5 : 1.6}
                />
                <circle cx={-60} cy={-9} r={4.5} fill={style.dot} />
                <text
                  x={-48}
                  y={-5}
                  fill="#F8FAFC"
                  fontSize="12"
                  fontWeight="600"
                >
                  {node.label.slice(0, 17)}
                </text>
                <text
                  x={-60}
                  y={14}
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {style.label}
                </text>
                {isRootCause && (
                  <g transform="translate(22, -41)">
                    <rect
                      x={0}
                      y={0}
                      width={56}
                      height={16}
                      rx={4}
                      fill="#9F1239"
                      stroke="#FB7185"
                      strokeWidth={0.8}
                    />
                    <text
                      x={28}
                      y={11}
                      textAnchor="middle"
                      fill="#FFE4E6"
                      fontSize="8.5"
                      fontWeight="700"
                    >
                      ROOT
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

