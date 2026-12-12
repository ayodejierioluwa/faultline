"use client";

import type { ReactNode } from "react";
import type { ServiceEdge, ServiceNode, ServiceState, ServiceTier } from "@/types/incident";

interface TopologyCanvasProps {
  nodes: ServiceNode[];
  edges: ServiceEdge[];
  nodeStates: Map<string, ServiceState>;
  activeServiceKey: string | null;
  selectedServiceKey: string | null;
  rootCauseNodeKey: string | null;
  onSelectService: (nodeKey: string | null) => void;
  footer?: ReactNode;
}

const STATE_STYLES: Record<
  ServiceState,
  { stroke: string; fill: string; dot: string; label: string | null }
> = {
  healthy: {
    stroke: "#1F2B42",
    fill: "#11192B",
    dot: "#34D399",
    label: null
  },
  degraded: {
    stroke: "#D97706",
    fill: "#23190B",
    dot: "#FBBF24",
    label: "DEGRADED"
  },
  failing: {
    stroke: "#E11D48",
    fill: "#2A1019",
    dot: "#FB7185",
    label: "FAILING"
  },
  recovering: {
    stroke: "#0891B2",
    fill: "#0A202B",
    dot: "#22D3EE",
    label: "RECOVERING"
  }
};

const TIER_COLUMNS: Array<{ tier: ServiceTier; label: string; x: number }> = [
  { tier: "edge", label: "EDGE", x: 135 },
  { tier: "compute", label: "COMPUTE", x: 370 },
  { tier: "data", label: "DATA", x: 615 },
  { tier: "external", label: "EXTERNAL", x: 845 }
];

const X_OFFSET = 45;

export function TopologyCanvas({
  nodes,
  edges,
  nodeStates,
  activeServiceKey,
  selectedServiceKey,
  rootCauseNodeKey,
  onSelectService,
  footer
}: TopologyCanvasProps) {
  const nodeMap = new Map(nodes.map((n) => [n.node_key, n]));

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1320]">
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <span className="text-xs font-medium text-slate-300">
          Outage Map
          {selectedServiceKey && (
            <span className="ml-2 font-mono text-[11px] text-cyan-300">
              · {selectedServiceKey}
            </span>
          )}
        </span>
        {selectedServiceKey ? (
          <button
            type="button"
            onClick={() => onSelectService(null)}
            className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
          >
            Show all services
          </button>
        ) : (
          <span className="text-[11px] text-slate-500">
            Click a node to filter timeline
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 1000 355"
          className="h-[310px] w-full min-w-[680px]"
          role="img"
          aria-label="Service dependency and failure cascade topology"
        >
          <defs>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
            </marker>
            <marker
              id="arrow-hot"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#FB7185" />
            </marker>
          </defs>

          {/* Subtle Tier Guides */}
          {TIER_COLUMNS.map((col) => (
            <g key={col.tier}>
              <line
                x1={col.x}
                y1={28}
                x2={col.x}
                y2={336}
                stroke="#162033"
                strokeDasharray="3 7"
              />
              <text
                x={col.x}
                y={20}
                textAnchor="middle"
                fill="#475569"
                fontSize="10"
                fontWeight="600"
                letterSpacing="1.6"
              >
                {col.label}
              </text>
            </g>
          ))}

          {/* Clean Dependency Paths (hover tooltip instead of colliding labels) */}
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

            const sx = src.pos_x + X_OFFSET;
            const dx = dst.pos_x + X_OFFSET;
            const x1 = sx + 84;
            const y1 = src.pos_y;
            const x2 = dx - 84;
            const y2 = dst.pos_y;
            const midX = (x1 + x2) / 2;

            const d =
              Math.abs(dx - sx) < 40
                ? `M ${sx} ${src.pos_y} Q ${sx + 90} ${(src.pos_y + dst.pos_y) / 2} ${dx} ${dst.pos_y}`
                : `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

            return (
              <path
                key={`${edge.source_key}-${edge.target_key}-${idx}`}
                d={d}
                fill="none"
                stroke={isHot ? "#F43F5E" : "#243249"}
                strokeWidth={isHot ? 2 : 1.4}
                className={isHot ? "edge-flow" : undefined}
                markerEnd={isHot ? "url(#arrow-hot)" : "url(#arrow-muted)"}
              >
                <title>{edge.relation_label}</title>
              </path>
            );
          })}

          {/* Calm Service Nodes */}
          {nodes.map((node) => {
            const state = nodeStates.get(node.node_key) ?? "healthy";
            const style = STATE_STYLES[state];
            const isActive = activeServiceKey === node.node_key;
            const isSelected = selectedServiceKey === node.node_key;
            const isRootCause = rootCauseNodeKey === node.node_key;
            const cx = node.pos_x + X_OFFSET;

            return (
              <g
                key={node.node_key}
                transform={`translate(${cx}, ${node.pos_y})`}
                onClick={() =>
                  onSelectService(isSelected ? null : node.node_key)
                }
                className="cursor-pointer"
              >
                {isActive && (
                  <rect
                    x={-90}
                    y={-32}
                    width={180}
                    height={64}
                    rx={13}
                    fill="none"
                    stroke={style.dot}
                    strokeWidth={1.6}
                    className="node-pulse"
                  />
                )}
                <rect
                  x={-84}
                  y={-26}
                  width={168}
                  height={52}
                  rx={10}
                  fill={style.fill}
                  stroke={isSelected ? "#38BDF8" : style.stroke}
                  strokeWidth={isSelected ? 2.2 : 1.3}
                />
                <circle
                  cx={-66}
                  cy={style.label || isRootCause ? -6 : 0}
                  r={4}
                  fill={style.dot}
                />
                <text
                  x={-54}
                  y={style.label || isRootCause ? -2 : 4}
                  fill="#F8FAFC"
                  fontSize="11.5"
                  fontWeight="600"
                >
                  {node.label.slice(0, 19)}
                </text>
                {style.label && (
                  <text
                    x={-54}
                    y={13}
                    fill={style.dot}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {style.label}
                  </text>
                )}
                {isRootCause && (
                  <g transform="translate(36, 5)">
                    <rect
                      x={0}
                      y={0}
                      width={42}
                      height={14}
                      rx={4}
                      fill="#881337"
                      stroke="#FB7185"
                      strokeWidth={0.7}
                    />
                    <text
                      x={21}
                      y={10}
                      textAnchor="middle"
                      fill="#FFE4E6"
                      fontSize="8"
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

      {footer}
    </div>
  );
}
