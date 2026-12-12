"use client";

import { useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import type { ServiceEdge, ServiceNode, ServiceState, ServiceTier } from "@/types/incident";

interface TopologyCanvasProps {
  nodes: ServiceNode[];
  edges: ServiceEdge[];
  nodeStates: Map<string, ServiceState>;
  activeServiceKey: string | null;
  selectedServiceKey: string | null;
  rootCauseNodeKey: string | null;
  onSelectService: (nodeKey: string | null) => void;
  guardrailLabel?: string;
  guardrailActive?: boolean;
  onToggleGuardrail?: () => void;
  shieldedKeys?: Set<string>;
  footer?: ReactNode;
}

const STATE_STYLES: Record<
  ServiceState | "shielded",
  { border: string; fill: string; rail: string; text: string; label: string | null; dashed?: boolean }
> = {
  healthy: {
    border: "#DCDCD5",
    fill: "#FFFFFF",
    rail: "#10B981",
    text: "#059669",
    label: null
  },
  degraded: {
    border: "#F59E0B",
    fill: "#FFFBEB",
    rail: "#D97706",
    text: "#B45309",
    label: "DEGRADED"
  },
  failing: {
    border: "#EF4444",
    fill: "#FEF2F2",
    rail: "#DC2626",
    text: "#DC2626",
    label: "FAILING"
  },
  recovering: {
    border: "#3B82F6",
    fill: "#EFF6FF",
    rail: "#2563EB",
    text: "#1D4ED8",
    label: "RECOVERING"
  },
  shielded: {
    border: "#10B981",
    fill: "#ECFDF5",
    rail: "#059669",
    text: "#047857",
    label: "SHIELDED",
    dashed: true
  }
};

const TIER_COLUMNS: Array<{ tier: ServiceTier; label: string; x: number }> = [
  { tier: "edge", label: "EDGE", x: 145 },
  { tier: "compute", label: "COMPUTE", x: 380 },
  { tier: "data", label: "DATA", x: 625 },
  { tier: "external", label: "EXTERNAL", x: 845 }
];

const X_OFFSET = 55;

export function TopologyCanvas({
  nodes,
  edges,
  nodeStates,
  activeServiceKey,
  selectedServiceKey,
  rootCauseNodeKey,
  onSelectService,
  guardrailLabel,
  guardrailActive = false,
  onToggleGuardrail,
  shieldedKeys,
  footer
}: TopologyCanvasProps) {
  const [hoveredEdge, setHoveredEdge] = useState<ServiceEdge | null>(null);
  const nodeMap = new Map(nodes.map((n) => [n.node_key, n]));

  return (
    <div className="overflow-hidden rounded-xl border border-[#E5E5E0] bg-white shadow-[0_1px_3px_rgba(17,17,16,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEA] px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-[#111110]">
          <span>System Schematic</span>
          {selectedServiceKey && (
            <button
              type="button"
              onClick={() => onSelectService(null)}
              className="rounded bg-[#F1F1EC] px-1.5 py-0.5 font-mono text-[11px] text-[#57564F] hover:text-[#111110]"
            >
              {selectedServiceKey} ×
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#8A8980]">
          {hoveredEdge && (
            <span className="hidden font-mono text-[#111110] sm:inline">
              {nodeMap.get(hoveredEdge.source_key)?.label ?? hoveredEdge.source_key}
              {" → "}
              {nodeMap.get(hoveredEdge.target_key)?.label ?? hoveredEdge.target_key}
              {" · "}
              <span className="text-[#57564F]">{hoveredEdge.relation_label}</span>
            </span>
          )}

          {guardrailLabel && onToggleGuardrail && (
            <button
              type="button"
              onClick={onToggleGuardrail}
              aria-pressed={guardrailActive}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                guardrailActive
                  ? "border-emerald-700 bg-emerald-700 text-white shadow-xs"
                  : "border-[#E2E2DC] bg-[#F7F7F4] text-[#111110] hover:border-[#C8C8BE] hover:bg-[#EFEFEA]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {guardrailActive
                  ? `Guardrail Active: ${guardrailLabel}`
                  : `What-If: ${guardrailLabel}`}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto bg-white">
        <svg
          viewBox="0 0 1070 355"
          className="h-[310px] w-full min-w-[700px]"
          role="img"
          aria-label="Service dependency and failure cascade schematic"
        >
          <defs>
            <pattern
              id="studio-dots"
              width="22"
              height="22"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="11" cy="11" r="0.9" fill="#DCDCD3" />
            </pattern>
            <marker
              id="arrow-calm"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#C4C4BA" />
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
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
            </marker>
            <marker
              id="arrow-shield"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#10B981" />
            </marker>
          </defs>

          <rect width="1070" height="355" fill="url(#studio-dots)" />

          {/* Architectural Tier Headers */}
          {TIER_COLUMNS.map((col) => (
            <g key={col.tier}>
              <line
                x1={col.x}
                y1={30}
                x2={col.x}
                y2={336}
                stroke="#ECECE6"
                strokeWidth="1"
              />
              <text
                x={col.x}
                y={20}
                textAnchor="middle"
                fill="#8A8980"
                fontSize="9.5"
                fontWeight="600"
                letterSpacing="1.8"
              >
                {col.label}
              </text>
            </g>
          ))}

          {/* Dependency Traces */}
          {edges.map((edge, idx) => {
            const src = nodeMap.get(edge.source_key);
            const dst = nodeMap.get(edge.target_key);
            if (!src || !dst) return null;

            const srcState = nodeStates.get(src.node_key) ?? "healthy";
            const dstState = nodeStates.get(dst.node_key) ?? "healthy";
            const involvesShielded =
              guardrailActive &&
              (shieldedKeys?.has(src.node_key) || shieldedKeys?.has(dst.node_key));
            const isHot =
              !involvesShielded &&
              (srcState === "failing" ||
                dstState === "failing" ||
                srcState === "degraded" ||
                dstState === "degraded");
            const isHovered =
              hoveredEdge?.source_key === edge.source_key &&
              hoveredEdge?.target_key === edge.target_key;

            const sx = src.pos_x + X_OFFSET;
            const dx = dst.pos_x + X_OFFSET;
            const x1 = sx + 93;
            const y1 = src.pos_y;
            const x2 = dx - 93;
            const y2 = dst.pos_y;
            const midX = (x1 + x2) / 2;

            const d =
              Math.abs(dx - sx) < 40
                ? `M ${sx} ${src.pos_y} Q ${sx + 98} ${(src.pos_y + dst.pos_y) / 2} ${dx} ${dst.pos_y}`
                : `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

            const strokeColor = involvesShielded
              ? "#10B981"
              : isHot
              ? "#DC2626"
              : isHovered
              ? "#111110"
              : "#C9C9C0";

            return (
              <g
                key={`${edge.source_key}-${edge.target_key}-${idx}`}
                onMouseEnter={() => setHoveredEdge(edge)}
                onMouseLeave={() => setHoveredEdge(null)}
                className="cursor-crosshair"
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                <path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isHot || isHovered ? 2 : 1.4}
                  strokeDasharray={involvesShielded ? "4 4" : undefined}
                  className={isHot ? "edge-flow" : undefined}
                  markerEnd={
                    involvesShielded
                      ? "url(#arrow-shield)"
                      : isHot
                      ? "url(#arrow-hot)"
                      : "url(#arrow-calm)"
                  }
                >
                  <title>{edge.relation_label}</title>
                </path>
              </g>
            );
          })}

          {/* Crisp Drafting-Card Service Nodes */}
          {nodes.map((node) => {
            const rawState = nodeStates.get(node.node_key) ?? "healthy";
            const isShielded =
              guardrailActive && Boolean(shieldedKeys?.has(node.node_key));
            const visualKey: ServiceState | "shielded" = isShielded
              ? "shielded"
              : rawState;
            const style = STATE_STYLES[visualKey];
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
                    x={-99}
                    y={-34}
                    width={198}
                    height={68}
                    rx={12}
                    fill="none"
                    stroke={style.rail}
                    strokeWidth={1.6}
                    className="node-pulse"
                  />
                )}
                <rect
                  x={-93}
                  y={-28}
                  width={186}
                  height={56}
                  rx={8}
                  fill={style.fill}
                  stroke={isSelected ? "#111110" : style.border}
                  strokeWidth={isSelected ? 2 : 1.2}
                  strokeDasharray={style.dashed ? "4 3" : undefined}
                />
                {/* Left Telemetry Status Rail */}
                <rect
                  x={-93}
                  y={-28}
                  width={4}
                  height={56}
                  rx={2}
                  fill={style.rail}
                />
                <text
                  x={-79}
                  y={style.label || isRootCause ? -3 : 4}
                  fill="#111110"
                  fontSize="12"
                  fontWeight="600"
                >
                  {node.label.slice(0, 22)}
                </text>
                {style.label && (
                  <text
                    x={-79}
                    y={15}
                    fill={style.text}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="var(--font-mono), ui-monospace, monospace"
                  >
                    {style.label}
                  </text>
                )}
                {isRootCause && (
                  <g transform="translate(46, 6)">
                    <rect
                      x={0}
                      y={0}
                      width={40}
                      height={15}
                      rx={4}
                      fill="#111110"
                    />
                    <text
                      x={20}
                      y={10.5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="8"
                      fontWeight="700"
                      letterSpacing="0.5"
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
