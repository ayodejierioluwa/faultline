import type { Incident, ServiceState, TimelineEvent } from "@/types/incident";

export function formatOffsetClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `T+${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDurationCompact(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function computeServiceStatesAtTime(
  nodeKeys: string[],
  events: TimelineEvent[],
  currentSeconds: number
): Map<string, ServiceState> {
  const states = new Map<string, ServiceState>();
  for (const key of nodeKeys) {
    states.set(key, "healthy");
  }
  for (const ev of events) {
    if (ev.offset_seconds <= currentSeconds) {
      states.set(ev.service_key, ev.service_state);
    }
  }
  return states;
}

export function buildCoeMarkdown(incident: Incident): string {
  const lines: string[] = [
    `# Correction of Errors (COE): ${incident.title}`,
    "",
    `- **Severity:** ${incident.severity}`,
    `- **Status:** ${incident.status.toUpperCase()}`,
    `- **Started:** ${incident.started_at}`,
    `- **Mitigated:** ${incident.mitigated_at ?? "Ongoing"}`,
    `- **Time to Detect (TTD):** ${formatDurationCompact(incident.metrics.ttd_seconds)}`,
    `- **Time to Mitigate (TTM):** ${formatDurationCompact(incident.metrics.ttm_seconds)}`,
    `- **Blast Radius:** ${incident.metrics.cascade_depth} service(s)`,
    "",
    "## Executive Summary",
    incident.summary,
    "",
    "## Root Cause",
    incident.root_cause,
    "",
    "## Incident Timeline",
    ...incident.events.map(
      (ev) =>
        `- **${formatOffsetClock(ev.offset_seconds)}** \`[${ev.event_type.toUpperCase()}]\` **${ev.service_key}** (${ev.actor}): ${ev.title} — ${ev.detail}`
    ),
    "",
    "## Living Runbook",
    ...incident.runbook.map(
      (step) =>
        `${step.step_order}. **[${step.phase.toUpperCase()}]** ${step.title} *(Owner: ${step.owner_role}, Est: ${formatDurationCompact(step.expected_seconds)})*${
          step.command_hint ? `\n   \`${step.command_hint}\`` : ""
        }`
    ),
    ""
  ];
  return lines.join("\n");
}

