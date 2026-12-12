"use client";

import { Clock, Flame, GitBranch, ShieldAlert, Zap } from "lucide-react";
import { formatDurationCompact } from "@/lib/format";
import type { IncidentMetrics } from "@/types/incident";

interface MetricsStripProps {
  metrics: IncidentMetrics;
  activeFailingCount: number;
  totalNodes: number;
}

export function MetricsStrip({
  metrics,
  activeFailingCount,
  totalNodes
}: MetricsStripProps) {
  const cards = [
    {
      label: "Time to Detect (TTD)",
      value: formatDurationCompact(metrics.ttd_seconds),
      hint: "First telemetry alert",
      icon: Zap,
      tone: "text-amber-300"
    },
    {
      label: "Time to Mitigate (TTM)",
      value: formatDurationCompact(metrics.ttm_seconds),
      hint: "Start to SLO recovery",
      icon: Clock,
      tone: "text-cyan-300"
    },
    {
      label: "Decision Latency",
      value: formatDurationCompact(metrics.decision_latency_seconds),
      hint: "Alert to root-cause call",
      icon: ShieldAlert,
      tone: "text-violet-300"
    },
    {
      label: "Blast Radius",
      value: `${metrics.cascade_depth} / ${totalNodes} svcs`,
      hint: `${activeFailingCount} impacted at current frame`,
      icon: Flame,
      tone: activeFailingCount > 0 ? "text-rose-400" : "text-emerald-300"
    },
    {
      label: "Living Runbook",
      value: `${metrics.runbook_step_count} steps`,
      hint: `${metrics.total_events} timeline events`,
      icon: GitBranch,
      tone: "text-emerald-300"
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800 bg-[#101726] px-4 py-3"
          >
            <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <span>{card.label}</span>
              <Icon className={`h-3.5 w-3.5 ${card.tone}`} />
            </div>
            <div className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${card.tone}`}>
              {card.value}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">{card.hint}</p>
          </div>
        );
      })}
    </div>
  );
}

