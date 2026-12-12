import type {
  GuardrailScenario,
  Incident,
  TimelineEvent
} from "@/types/incident";

export interface GuardrailDelta {
  actualTtmSeconds: number;
  projectedTtmSeconds: number;
  timeSavedSeconds: number;
  servicesSparedCount: number;
}

export function deriveGuardrailScenario(incident: Incident): GuardrailScenario {
  if (incident.guardrail) {
    return incident.guardrail;
  }

  const firstAlert = incident.events.find((e) => e.event_type === "alert");
  const firstProblem = incident.events.find(
    (e) => e.service_state === "degraded" || e.service_state === "failing"
  );
  const triggerOffset = firstAlert?.offset_seconds ?? firstProblem?.offset_seconds ?? 120;
  const targetService =
    incident.root_cause_node_key ??
    firstAlert?.service_key ??
    incident.nodes[0]?.node_key ??
    "core-service";

  const impactedNonRoot = Array.from(
    new Set(
      incident.events
        .filter(
          (e) =>
            (e.service_state === "degraded" || e.service_state === "failing") &&
            e.service_key !== targetService
        )
        .map((e) => e.service_key)
    )
  );

  const spared =
    impactedNonRoot.length > 0
      ? impactedNonRoot
      : incident.nodes
          .filter((n) => n.node_key !== targetService)
          .slice(0, 2)
          .map((n) => n.node_key);

  const actualTtm = Math.max(180, incident.metrics.ttm_seconds);
  const projectedTtm = Math.max(
    triggerOffset + 120,
    Math.min(actualTtm - 60, Math.round(actualTtm * 0.3))
  );

  return {
    id: `auto-${incident.slug}`,
    label: `Auto-Contain ${targetService}`,
    description: `Trigger automated load-shedding and circuit isolation at ${targetService} upon first alert.`,
    trigger_offset_seconds: triggerOffset,
    target_service_key: targetService,
    spared_service_keys: spared,
    projected_ttm_seconds: projectedTtm
  };
}

export function buildSimulatedTimeline(
  incident: Incident,
  guardrail: GuardrailScenario
): TimelineEvent[] {
  const sparedSet = new Set(guardrail.spared_service_keys);

  const kept = incident.events
    .filter((ev) => {
      if (ev.offset_seconds <= guardrail.trigger_offset_seconds) {
        return true;
      }
      // Once guardrail engages, downstream spared services never degrade or fail
      if (
        sparedSet.has(ev.service_key) &&
        (ev.service_state === "degraded" || ev.service_state === "failing")
      ) {
        return false;
      }
      return ev.offset_seconds <= guardrail.projected_ttm_seconds;
    })
    .map((ev) => ({ ...ev }));

  const guardrailEvent: TimelineEvent = {
    offset_seconds: guardrail.trigger_offset_seconds + 15,
    event_type: "mitigation",
    service_key: guardrail.target_service_key,
    service_state: "recovering",
    actor: "faultline-guardrail",
    title: `Guardrail triggered: ${guardrail.label}`,
    detail: `${guardrail.description} Downstream services (${
      guardrail.spared_service_keys.join(", ") || "edge"
    }) remain shielded.`,
    metric_label: "Shielded",
    metric_value: `${guardrail.spared_service_keys.length} svcs`
  };

  const earlyRecovery: TimelineEvent = {
    offset_seconds: guardrail.projected_ttm_seconds,
    event_type: "recovery",
    service_key: guardrail.target_service_key,
    service_state: "healthy",
    actor: "faultline-guardrail",
    title: "Automated containment verified — SLO preserved",
    detail: `Incident contained without multi-tier cascade in ${Math.round(
      guardrail.projected_ttm_seconds / 60
    )}m.`,
    metric_label: "SLO",
    metric_value: "99.98%"
  };

  return [...kept, guardrailEvent, earlyRecovery].sort(
    (a, b) => a.offset_seconds - b.offset_seconds
  );
}

export function computeGuardrailDelta(
  incident: Incident,
  guardrail: GuardrailScenario
): GuardrailDelta {
  const actualTtmSeconds = Math.max(0, incident.metrics.ttm_seconds);
  const projectedTtmSeconds = Math.min(
    actualTtmSeconds,
    Math.max(0, guardrail.projected_ttm_seconds)
  );
  return {
    actualTtmSeconds,
    projectedTtmSeconds,
    timeSavedSeconds: Math.max(0, actualTtmSeconds - projectedTtmSeconds),
    servicesSparedCount: guardrail.spared_service_keys.length
  };
}

