export type Severity = "SEV-1" | "SEV-2" | "SEV-3";

export type IncidentStatus = "active" | "mitigated" | "postmortem";

export type ServiceTier = "edge" | "compute" | "data" | "external";

export type EventType =
  | "alert"
  | "symptom"
  | "action"
  | "decision"
  | "mitigation"
  | "recovery";

export type ServiceState = "healthy" | "degraded" | "failing" | "recovering";

export type RunbookPhase = "detect" | "contain" | "mitigate" | "verify";

export interface ServiceNode {
  id?: string;
  node_key: string;
  label: string;
  tier: ServiceTier;
  pos_x: number;
  pos_y: number;
}

export interface ServiceEdge {
  id?: string;
  source_key: string;
  target_key: string;
  relation_label: string;
}

export interface TimelineEvent {
  id?: string;
  offset_seconds: number;
  event_type: EventType;
  service_key: string;
  service_state: ServiceState;
  actor: string;
  title: string;
  detail: string;
  metric_label?: string | null;
  metric_value?: string | null;
}

export interface RunbookStep {
  id?: string;
  step_order: number;
  phase: RunbookPhase;
  title: string;
  command_hint?: string | null;
  owner_role: string;
  expected_seconds: number;
}

export interface IncidentMetrics {
  ttd_seconds: number;
  ttm_seconds: number;
  cascade_depth: number;
  decision_latency_seconds: number;
  total_events: number;
  runbook_step_count: number;
}

export interface GuardrailScenario {
  id: string;
  label: string;
  description: string;
  trigger_offset_seconds: number;
  target_service_key: string;
  spared_service_keys: string[];
  projected_ttm_seconds: number;
}

export interface Incident {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  summary: string;
  root_cause: string;
  root_cause_node_key: string | null;
  started_at: string;
  mitigated_at: string | null;
  is_public: boolean;
  raw_log_excerpt?: string | null;
  nodes: ServiceNode[];
  edges: ServiceEdge[];
  events: TimelineEvent[];
  runbook: RunbookStep[];
  metrics: IncidentMetrics;
  guardrail?: GuardrailScenario;
}

export interface ParsedIncidentDraft {
  slug: string;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  summary: string;
  root_cause: string;
  root_cause_node_key: string | null;
  started_at: string;
  mitigated_at: string | null;
  raw_log_excerpt: string;
  nodes: ServiceNode[];
  edges: ServiceEdge[];
  events: TimelineEvent[];
  runbook: RunbookStep[];
  metrics: IncidentMetrics;
  guardrail?: GuardrailScenario;
}

export interface GameDayEvaluation {
  incident_id: string;
  historical_ttm_seconds: number;
  drill_seconds: number;
  time_saved_seconds: number;
  completion_pct: number;
  readiness_score: number;
  persisted: boolean;
}

export interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
}
