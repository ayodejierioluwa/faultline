"use client";

import type { GuardrailDelta } from "@/lib/counterfactual";
import { formatDurationCompact } from "@/lib/format";
import type { IncidentMetrics, Severity } from "@/types/incident";

interface MetricsStripProps {
  title: string;
  severity: Severity;
  summary: string;
  metrics: IncidentMetrics;
  activeImpactedCount: number;
  totalNodes: number;
  guardrailDelta?: GuardrailDelta | null;
}

const SEV_STYLE: Record<Severity, string> = {
  "SEV-1": "border-red-200 bg-red-50 text-red-700",
  "SEV-2": "border-amber-200 bg-amber-50 text-amber-800",
  "SEV-3": "border-blue-200 bg-blue-50 text-blue-700"
};

export function MetricsStrip({
  title,
  severity,
  summary,
  metrics,
  activeImpactedCount,
  totalNodes,
  guardrailDelta
}: MetricsStripProps) {
  return (
    <div className="flex flex-col gap-2.5 border-b border-[#E5E5E0] pb-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide ${SEV_STYLE[severity]}`}
          >
            {severity}
          </span>
          <h1 className="text-xl font-semibold tracking-[-0.025em] text-[#111110]">
            {title}
          </h1>
        </div>
        <p className="max-w-2xl truncate text-xs text-[#57564F]" title={summary}>
          {summary}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[#57564F] tabular-nums">
        <span>
          Detected{" "}
          <strong className="font-semibold text-[#111110]">
            {formatDurationCompact(metrics.ttd_seconds)}
          </strong>
        </span>
        <span aria-hidden="true" className="text-[#D6D6CE]">
          ·
        </span>
        {guardrailDelta ? (
          <span>
            Mitigated{" "}
            <span className="text-[#8A8980] line-through">
              {formatDurationCompact(guardrailDelta.actualTtmSeconds)}
            </span>{" "}
            <strong className="font-semibold text-emerald-700">
              {formatDurationCompact(guardrailDelta.projectedTtmSeconds)} (−
              {formatDurationCompact(guardrailDelta.timeSavedSeconds)})
            </strong>
          </span>
        ) : (
          <span>
            Mitigated{" "}
            <strong className="font-semibold text-[#111110]">
              {formatDurationCompact(metrics.ttm_seconds)}
            </strong>
          </span>
        )}
        <span aria-hidden="true" className="text-[#D6D6CE]">
          ·
        </span>
        {guardrailDelta ? (
          <span className="font-semibold text-emerald-700">
            {guardrailDelta.servicesSparedCount} services spared
          </span>
        ) : (
          <span>
            Impact{" "}
            <strong
              className={`font-semibold ${
                activeImpactedCount > 0 ? "text-red-600" : "text-emerald-700"
              }`}
            >
              {activeImpactedCount}/{totalNodes} active
            </strong>{" "}
            <span className="text-[#8A8980]">({metrics.cascade_depth} peak)</span>
          </span>
        )}
      </div>
    </div>
  );
}
