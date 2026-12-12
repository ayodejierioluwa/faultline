import type {
  EventType,
  IncidentMetrics,
  ParsedIncidentDraft,
  RunbookStep,
  ServiceEdge,
  ServiceNode,
  ServiceState,
  ServiceTier,
  Severity,
  TimelineEvent
} from "@/types/incident";

const MAX_LOG_CHARS = 30_000;
const MAX_LOG_LINES = 250;

interface RawParsedLine {
  secondsOfDay: number;
  isoTimestamp?: string;
  serviceKey: string;
  serviceLabel: string;
  actor: string;
  eventType: EventType;
  serviceState: ServiceState;
  title: string;
  detail: string;
  metricLabel: string | null;
  metricValue: string | null;
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "incident-replay";
}

function toServiceLabel(key: string): string {
  return key
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => {
      const upper = part.toUpperCase();
      if (["API", "DB", "SQL", "RDS", "JWT", "JWKS", "SQS", "VPC", "NAT", "BFF", "CDN", "WAF"].includes(upper)) {
        return upper;
      }
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

function inferTier(serviceKey: string): ServiceTier {
  const s = serviceKey.toLowerCase();
  if (/(edge|gateway|cloudfront|waf|alb|ingress|cdn|proxy)/.test(s) && !/rds-proxy/.test(s)) {
    return "edge";
  }
  if (/(stripe|partner|webhook|external|psp|third-party|twilio|sendgrid)/.test(s)) {
    return "external";
  }
  if (/(db|aurora|postgres|rds|redis|cache|jwks|queue|sqs|dlq|storage|s3|nat-gateway)/.test(s)) {
    return "data";
  }
  return "compute";
}

function parseClockSeconds(raw: string): { seconds: number; iso?: string } | null {
  const isoMatch = raw.match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)/);
  if (isoMatch) {
    const dt = new Date(isoMatch[1]);
    if (!Number.isNaN(dt.getTime())) {
      return {
        seconds: Math.floor(dt.getTime() / 1000),
        iso: dt.toISOString()
      };
    }
  }

  const hmsMatch = raw.match(/(?:\[|^|\s)(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\]|\s|$)/);
  if (hmsMatch) {
    const h = Number(hmsMatch[1]);
    const m = Number(hmsMatch[2]);
    const s = Number(hmsMatch[3] ?? "0");
    if (h >= 0 && h < 24 && m >= 0 && m < 60 && s >= 0 && s < 60) {
      return { seconds: h * 3600 + m * 60 + s };
    }
  }
  return null;
}

function inferEventType(text: string): EventType {
  const t = text.toLowerCase();
  if (/\b(recovery|recovered|resolved|restored|normal|0\.0\d%)\b/.test(t)) return "recovery";
  if (/\b(mitigation|mitigated|rolled back|rollback|enabled|applied|capped|paused)\b/.test(t)) return "mitigation";
  if (/\b(decision|decided|root cause|identified|approved|plan)\b/.test(t)) return "decision";
  if (/\b(alert|paged|threshold|crossed|spiking|alarm)\b/.test(t)) return "alert";
  if (/\b(symptom|timeout|spike|exhausted|pegged|collapsed|throttled|502|503|504|401|failing|degraded)\b/.test(t)) {
    return "symptom";
  }
  return "action";
}

function inferServiceState(text: string, eventType: EventType): ServiceState {
  const t = text.toLowerCase();
  if (eventType === "recovery") return "healthy";
  if (eventType === "mitigation" || /\brecovering\b/.test(t)) return "recovering";
  if (/\b(failing|exhausted|pegged|collapsed|throttled|100%|502|503|504|timeout|error|401 spike)\b/.test(t)) {
    return "failing";
  }
  if (eventType === "alert" || eventType === "symptom" || /\b(degraded|climbing|elevated|latency|miss)\b/.test(t)) {
    return "degraded";
  }
  return "healthy";
}

function extractMetric(text: string): { label: string | null; value: string | null } {
  const kvMatch = text.match(/metric="([^"=]+)=([^"]+)"/i);
  if (kvMatch) {
    return { label: kvMatch[1].trim().slice(0, 24), value: kvMatch[2].trim().slice(0, 24) };
  }
  const pctMatch = text.match(/(\d+(?:\.\d+)?%)/);
  if (pctMatch) {
    return { label: "Rate / Load", value: pctMatch[1] };
  }
  const msMatch = text.match(/(\d[\d,]*\s*ms)/i);
  if (msMatch) {
    return { label: "Latency", value: msMatch[1] };
  }
  const qpsMatch = text.match(/(\d[\d,]*(?:\.\d+)?\s*(?:req\/s|\/s|\/min|\/m))/i);
  if (qpsMatch) {
    return { label: "Throughput", value: qpsMatch[1] };
  }
  return { label: null, value: null };
}

function parseSingleLine(line: string, fallbackSeconds: number): RawParsedLine | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Support JSON log lines safely
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      const rawMsg = String(obj.msg ?? obj.message ?? obj.detail ?? obj.title ?? "Log event").slice(0, 280);
      const rawService = String(obj.service ?? obj.component ?? "core-service").toLowerCase().replace(/[^a-z0-9-_]/g, "-");
      const rawActor = String(obj.actor ?? obj.user ?? "telemetry").slice(0, 40);
      const clock = parseClockSeconds(String(obj.timestamp ?? obj.time ?? "")) ?? { seconds: fallbackSeconds };
      const eventType = inferEventType(String(obj.type ?? rawMsg));
      const serviceState = inferServiceState(String(obj.state ?? rawMsg), eventType);
      const metric = extractMetric(rawMsg);
      return {
        secondsOfDay: clock.seconds,
        isoTimestamp: clock.iso,
        serviceKey: rawService || "core-service",
        serviceLabel: toServiceLabel(rawService || "core-service"),
        actor: rawActor,
        eventType,
        serviceState,
        title: rawMsg.slice(0, 88),
        detail: rawMsg,
        metricLabel: metric.label,
        metricValue: metric.value
      };
    } catch {
      // Fall through to line regex parser
    }
  }

  const clock = parseClockSeconds(trimmed) ?? { seconds: fallbackSeconds };

  // Structured key=value format: service=foo actor=bar msg="..."
  const kvService = trimmed.match(/\bservice=([a-zA-Z0-9_-]+)/);
  const kvActor = trimmed.match(/\bactor=([a-zA-Z0-9_.-]+)/);
  const kvMsg = trimmed.match(/\bmsg="([^"]+)"/);
  if (kvService) {
    const serviceKey = kvService[1].toLowerCase();
    const actor = kvActor ? kvActor[1] : "telemetry";
    const message = kvMsg ? kvMsg[1] : trimmed;
    const typeOverride = trimmed.match(/\btype=(alert|symptom|action|decision|mitigation|recovery)\b/i)?.[1]?.toLowerCase() as
      | EventType
      | undefined;
    const stateOverride = trimmed.match(/\bstate=(healthy|degraded|failing|recovering)\b/i)?.[1]?.toLowerCase() as
      | ServiceState
      | undefined;
    const eventType = typeOverride ?? inferEventType(message);
    const serviceState = stateOverride ?? inferServiceState(message, eventType);
    const metric = extractMetric(trimmed);
    const cleanTitle = message.replace(/^(ALERT|SYMPTOM|DECISION|MITIGATION|RECOVERY)\s+/i, "").slice(0, 88);
    return {
      secondsOfDay: clock.seconds,
      isoTimestamp: clock.iso,
      serviceKey,
      serviceLabel: toServiceLabel(serviceKey),
      actor,
      eventType,
      serviceState,
      title: cleanTitle,
      detail: message,
      metricLabel: metric.label,
      metricValue: metric.value
    };
  }

  // Slack / War-room format: [14:04:15] @cloudwatch: [aurora-pg] ALERT ...
  const actorMatch = trimmed.match(/@([a-zA-Z0-9_.-]+)/);
  const serviceBrackets = [...trimmed.matchAll(/\[([a-zA-Z][a-zA-Z0-9_-]{1,36})\]/g)].map((m) => m[1]);
  const serviceKey = (serviceBrackets[0] ?? "core-api").toLowerCase();
  const actor = actorMatch?.[1] ?? "oncall";

  let message = trimmed
    .replace(/^\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/, "")
    .replace(/^\d{4}-\d{2}-\d{2}T\S+\s*/, "")
    .replace(/@[a-zA-Z0-9_.-]+:?\s*/, "")
    .replace(/\[[a-zA-Z][a-zA-Z0-9_-]{1,36}\]\s*/, "")
    .trim();

  if (!message) message = trimmed;

  const eventType = inferEventType(message);
  const serviceState = inferServiceState(message, eventType);
  const metric = extractMetric(message);
  const cleanTitle = message.replace(/^(ALERT|SYMPTOM|DECISION|MITIGATION|RECOVERY)\s+/i, "").slice(0, 88);

  return {
    secondsOfDay: clock.seconds,
    isoTimestamp: clock.iso,
    serviceKey,
    serviceLabel: toServiceLabel(serviceKey),
    actor,
    eventType,
    serviceState,
    title: cleanTitle,
    detail: message,
    metricLabel: metric.label,
    metricValue: metric.value
  };
}

function buildLayout(serviceKeys: string[]): ServiceNode[] {
  const tierOrder: ServiceTier[] = ["edge", "compute", "data", "external"];
  const tierX: Record<ServiceTier, number> = {
    edge: 95,
    compute: 330,
    data: 580,
    external: 800
  };

  const grouped = new Map<ServiceTier, string[]>();
  for (const t of tierOrder) grouped.set(t, []);

  for (const key of serviceKeys) {
    const tier = inferTier(key);
    grouped.get(tier)!.push(key);
  }

  const nodes: ServiceNode[] = [];
  for (const tier of tierOrder) {
    const list = grouped.get(tier) ?? [];
    const count = list.length;
    list.forEach((key, idx) => {
      const spacing = count <= 1 ? 0 : 135;
      const startY = 205 - ((count - 1) * spacing) / 2;
      nodes.push({
        node_key: key,
        label: toServiceLabel(key),
        tier,
        pos_x: tierX[tier],
        pos_y: Math.round(Math.max(70, Math.min(340, startY + idx * spacing)))
      });
    });
  }
  return nodes;
}

function buildCausalEdges(nodes: ServiceNode[], events: TimelineEvent[]): ServiceEdge[] {
  const tierRank: Record<ServiceTier, number> = { edge: 0, compute: 1, data: 2, external: 3 };
  const nodeMap = new Map(nodes.map((n) => [n.node_key, n]));
  const edges: ServiceEdge[] = [];
  const seen = new Set<string>();

  const addEdge = (source: string, target: string, label: string) => {
    if (source === target) return;
    const key = `${source}->${target}`;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push({ source_key: source, target_key: target, relation_label: label });
  };

  // Connect adjacent tiers in architecture order
  const byTier = (tier: ServiceTier) => nodes.filter((n) => n.tier === tier);
  const edgesList = byTier("edge");
  const computeList = byTier("compute");
  const dataList = byTier("data");
  const externalList = byTier("external");

  if (edgesList.length > 0 && computeList.length > 0) {
    for (const e of edgesList) {
      addEdge(e.node_key, computeList[0].node_key, "routes traffic");
    }
  }
  if (computeList.length > 0 && dataList.length > 0) {
    computeList.forEach((c, idx) => {
      addEdge(c.node_key, dataList[idx % dataList.length].node_key, "reads / writes");
    });
  }
  if (computeList.length > 0 && externalList.length > 0) {
    for (const ext of externalList) {
      addEdge(computeList[0].node_key, ext.node_key, "egress RPC");
    }
  } else if (dataList.length > 0 && externalList.length > 0) {
    addEdge(dataList[0].node_key, externalList[0].node_key, "upstream call");
  }

  // Also link consecutive failing/degraded transitions observed in telemetry
  let prevProblemNode: string | null = null;
  for (const ev of events) {
    if (ev.service_state === "degraded" || ev.service_state === "failing") {
      if (prevProblemNode && prevProblemNode !== ev.service_key) {
        const a = nodeMap.get(prevProblemNode);
        const b = nodeMap.get(ev.service_key);
        if (a && b && tierRank[a.tier] >= tierRank[b.tier]) {
          addEdge(b.node_key, a.node_key, "impacted by");
        } else if (a && b) {
          addEdge(a.node_key, b.node_key, "cascades to");
        }
      }
      prevProblemNode = ev.service_key;
    }
  }

  return edges;
}

function synthesizeRunbook(rootCauseNode: string, nodes: ServiceNode[]): RunbookStep[] {
  const rootLabel = nodes.find((n) => n.node_key === rootCauseNode)?.label ?? toServiceLabel(rootCauseNode);
  const edgeLabel = nodes.find((n) => n.tier === "edge")?.label ?? "API Gateway";

  return [
    {
      step_order: 1,
      phase: "detect",
      title: `Inspect ${rootLabel} telemetry & error logs`,
      command_hint: `aws amplifygen3 logs get --log-type access --since 15m`,
      owner_role: "On-Call SRE",
      expected_seconds: 60
    },
    {
      step_order: 2,
      phase: "contain",
      title: `Shed non-critical load at ${edgeLabel}`,
      command_hint: `aws amplifygen3 var set RATE_LIMIT_STRICT true -e production`,
      owner_role: "Incident Commander",
      expected_seconds: 90
    },
    {
      step_order: 3,
      phase: "mitigate",
      title: `Stabilize ${rootLabel} & roll back or patch bottleneck`,
      command_hint: `aws amplifygen3 deployment list -e production`,
      owner_role: "Service Lead",
      expected_seconds: 150
    },
    {
      step_order: 4,
      phase: "verify",
      title: "Verify health check & error rate return below SLO",
      command_hint: `curl -sSf https://your-app.amplify.app/api/health`,
      owner_role: "On-Call SRE",
      expected_seconds: 60
    }
  ];
}

export function parseIncidentLogs(rawInput: string, titleHint?: string): ParsedIncidentDraft {
  const bounded = rawInput.slice(0, MAX_LOG_CHARS);
  const rawLines = bounded
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, MAX_LOG_LINES);

  if (rawLines.length === 0) {
    throw new Error("Please provide at least one log or war-room timeline line to parse.");
  }

  const parsedLines: RawParsedLine[] = [];
  let syntheticClock = 0;
  for (const line of rawLines) {
    const parsed = parseSingleLine(line, syntheticClock);
    if (parsed) {
      parsedLines.push(parsed);
      syntheticClock = parsed.secondsOfDay + 90;
    }
  }

  if (parsedLines.length === 0) {
    throw new Error("Could not extract any valid timeline events from the input.");
  }

  // Sort chronologically while preserving order for equal timestamps
  const baseTime = parsedLines[0].secondsOfDay;
  const normalizedEvents: TimelineEvent[] = parsedLines
    .map((entry, idx) => {
      const delta = entry.secondsOfDay >= baseTime ? entry.secondsOfDay - baseTime : idx * 90;
      return {
        offset_seconds: delta,
        event_type: entry.eventType,
        service_key: entry.serviceKey,
        service_state: entry.serviceState,
        actor: entry.actor,
        title: entry.title,
        detail: entry.detail,
        metric_label: entry.metricLabel,
        metric_value: entry.metricValue
      };
    })
    .sort((a, b) => a.offset_seconds - b.offset_seconds);

  const uniqueServices = Array.from(new Set(normalizedEvents.map((e) => e.service_key)));
  const nodes = buildLayout(uniqueServices);
  const edges = buildCausalEdges(nodes, normalizedEvents);

  // Identify primary root-cause node: prioritize explicit decision event, else first failing/degraded data/external node
  const decisionEvent = normalizedEvents.find((e) => e.event_type === "decision");
  const firstFailing = normalizedEvents.find((e) => e.service_state === "failing");
  const firstAlert = normalizedEvents.find((e) => e.event_type === "alert");
  const rootCauseNodeKey =
    decisionEvent?.service_key ??
    firstFailing?.service_key ??
    firstAlert?.service_key ??
    nodes[0]?.node_key ??
    null;

  const hasFailing = normalizedEvents.some((e) => e.service_state === "failing");
  const hasMultipleServices = uniqueServices.length >= 3;
  const severity: Severity = hasFailing && hasMultipleServices ? "SEV-1" : hasFailing ? "SEV-2" : "SEV-3";

  const lastEvent = normalizedEvents[normalizedEvents.length - 1];
  const isRecovered = lastEvent?.event_type === "recovery";

  const alertOffset = firstAlert?.offset_seconds ?? normalizedEvents.find((e) => e.service_state !== "healthy")?.offset_seconds ?? 0;
  const decisionOffset = decisionEvent?.offset_seconds ?? alertOffset;
  const ttmSeconds = lastEvent?.offset_seconds ?? 0;
  const cascadeDepth = new Set(
    normalizedEvents.filter((e) => e.service_state === "degraded" || e.service_state === "failing").map((e) => e.service_key)
  ).size;

  const title =
    titleHint?.trim() ||
    `${toServiceLabel(rootCauseNodeKey ?? "service")} ${severity} Incident Replay`;

  const startedAt = parsedLines.find((p) => p.isoTimestamp)?.isoTimestamp ?? new Date().toISOString();
  const mitigatedAt = isRecovered
    ? new Date(new Date(startedAt).getTime() + ttmSeconds * 1000).toISOString()
    : null;

  const rootCauseDetail =
    decisionEvent?.detail ??
    firstFailing?.detail ??
    `Degradation originated around ${toServiceLabel(rootCauseNodeKey ?? "core-service")} and propagated across ${cascadeDepth} service(s).`;

  const runbook = synthesizeRunbook(rootCauseNodeKey ?? uniqueServices[0], nodes);

  const metrics: IncidentMetrics = {
    ttd_seconds: alertOffset,
    ttm_seconds: ttmSeconds,
    cascade_depth: Math.max(1, cascadeDepth),
    decision_latency_seconds: Math.max(0, decisionOffset - alertOffset),
    total_events: normalizedEvents.length,
    runbook_step_count: runbook.length
  };

  return {
    slug: `${slugify(title)}-${Date.now().toString(36).slice(-4)}`,
    title,
    severity,
    status: isRecovered ? "postmortem" : "active",
    summary: `Synthesized ${normalizedEvents.length} timeline events across ${nodes.length} services (${uniqueServices.map(toServiceLabel).join(", ")}).`,
    root_cause: rootCauseDetail,
    root_cause_node_key: rootCauseNodeKey,
    started_at: startedAt,
    mitigated_at: mitigatedAt,
    raw_log_excerpt: rawLines.slice(0, 20).join("\n"),
    nodes,
    edges,
    events: normalizedEvents,
    runbook,
    metrics
  };
}

