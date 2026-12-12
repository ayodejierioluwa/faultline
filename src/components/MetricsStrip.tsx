"use client";

import { formatDurationCompact } from "@/lib/format";
import type { IncidentMetrics, Severity } from "@/types/incident";

interface MetricsStripProps {
  title: string;
  severity: Severity;
  summary: string;
  metrics: IncidentMetrics;
  activeImpactedCount: number;
  totalNodes: number;
}

const SEV_DOT: Record<Severity, string> = {
  "SEV-1": "bg-rose-400",
  "SEV-2": "bg-amber-400",
  "SEV-3": "bg-cyan-400"
};

export function MetricsStrip({
  title,
  severity,
  summary,
  metrics,
  activeImpactedCount,
  totalNodes
}: MetricsStripProps) {
  return (
    <div className="flex flex-col gap-2 border-b border-slate-800/60 pb-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-slate-300">
            <span className={`h-2 w-2 rounded-full ${SEV_DOT[severity]}`} />
            {severity}
          </span>
          <h1 className="truncate text-lg font-semibold tracking-tight text-white">
            {title}
          </h1>
        </div>
        <p className="max-w-2xl truncate text-xs text-slate-400" title={summary}>
          {summary}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-slate-400 tabular-nums">
        <span>
          Detected{" "}
          <strong className="font-medium text-slate-200">
            {formatDurationCompact(metrics.ttd_seconds)}
          </strong>
        </span>
        <span aria-hidden="true" className="text-slate-700">
          ·
        </span>
        <span>
          Mitigated{" "}
          <strong className="font-medium text-slate-200">
            {formatDurationCompact(metrics.ttm_seconds)}
          </strong>
        </span>
        <span aria-hidden="true" className="text-slate-700">
          ·
        </span>
        <span>
          Impact{" "}
          <strong
            className={`font-medium ${
              activeImpactedCount > 0 ? "text-rose-300" : "text-emerald-300"
            }`}
          >
            {activeImpactedCount}/{totalNodes} active
          </strong>{" "}
          <span className="text-slate-500">({metrics.cascade_depth} peak)</span>
        </span>
      </div>
    </div>
  );
}
