import { cookies } from "next/headers";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { DEMO_INCIDENTS } from "@/data/demo-incidents";
import type {
  Incident,
  IncidentMetrics,
  RunbookStep,
  ServiceEdge,
  ServiceNode,
  SessionUser,
  TimelineEvent
} from "@/types/incident";

export type BackendMode = "amplify-postgres" | "local-preview";

export function getAmplifyBackendConfig(): {
  configured: boolean;
  mode: BackendMode;
  backendUrl: string;
  publishableKey: string;
} {
  const backendUrl = (process.env.AMPLIFY_BACKEND_URL ?? "").trim().replace(/\/+$/, "");
  const publishableKey = (process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "").trim();
  const configured = Boolean(backendUrl && publishableKey);
  return {
    configured,
    mode: configured ? "amplify-postgres" : "local-preview",
    backendUrl,
    publishableKey
  };
}

export async function getServerSession(): Promise<{
  user: SessionUser | null;
  accessToken: string | null;
}> {
  const cfg = getAmplifyBackendConfig();
  if (!cfg.configured) {
    return { user: null, accessToken: null };
  }

  try {
    const cookieStore = await cookies();
    const serverAuth = createServerAuth({
      baseUrl: `${cfg.backendUrl}/auth`,
      publishableKey: cfg.publishableKey,
      cookies: cookieStore
    });
    const { data, error } = await serverAuth.getSession();
    if (error || !data?.session?.user) {
      return { user: null, accessToken: null };
    }
    const u = data.session.user;
    const accessToken =
      typeof (data.session as { access_token?: unknown }).access_token === "string"
        ? (data.session as { access_token: string }).access_token
        : null;
    return {
      user: {
        id: u.id,
        email: u.email ?? "",
        name: u.name ?? null
      },
      accessToken
    };
  } catch {
    return { user: null, accessToken: null };
  }
}

export function createBackendDataClient(accessToken?: string | null) {
  const cfg = getAmplifyBackendConfig();
  if (!cfg.configured) return null;

  return createClient(cfg.backendUrl, cfg.publishableKey, {
    webTokenProvider: accessToken ? () => accessToken : undefined
  });
}

function computeLocalMetrics(incident: {
  started_at: string;
  mitigated_at: string | null;
  events: TimelineEvent[];
  runbook: RunbookStep[];
}): IncidentMetrics {
  const alertOffset =
    incident.events.find((e) => e.event_type === "alert")?.offset_seconds ?? 0;
  const decisionOffset =
    incident.events.find((e) => e.event_type === "decision")?.offset_seconds ?? alertOffset;
  const lastOffset =
    incident.events.length > 0
      ? Math.max(...incident.events.map((e) => e.offset_seconds))
      : 0;
  const ttm = incident.mitigated_at
    ? Math.max(
        0,
        Math.round(
          (new Date(incident.mitigated_at).getTime() -
            new Date(incident.started_at).getTime()) /
            1000
        )
      )
    : lastOffset;
  const cascadeDepth = new Set(
    incident.events
      .filter((e) => e.service_state === "degraded" || e.service_state === "failing")
      .map((e) => e.service_key)
  ).size;

  return {
    ttd_seconds: alertOffset,
    ttm_seconds: ttm,
    cascade_depth: Math.max(1, cascadeDepth),
    decision_latency_seconds: Math.max(0, decisionOffset - alertOffset),
    total_events: incident.events.length,
    runbook_step_count: incident.runbook.length
  };
}

export async function listIncidents(accessToken?: string | null): Promise<{
  mode: BackendMode;
  incidents: Incident[];
}> {
  const cfg = getAmplifyBackendConfig();
  if (!cfg.configured) {
    return { mode: "local-preview", incidents: DEMO_INCIDENTS };
  }

  const client = createBackendDataClient(accessToken);
  if (!client) {
    return { mode: "local-preview", incidents: DEMO_INCIDENTS };
  }

  const { data: rows, error } = await client
    .from("incidents")
    .select(
      "id, owner_id, slug, title, severity, status, summary, root_cause, root_cause_node_key, started_at, mitigated_at, is_public, raw_log_excerpt, service_nodes(*), service_edges(*), timeline_events(*), runbook_steps(*)"
    )
    .order("created_at", { ascending: false })
    .limit(30);

  if (error || !Array.isArray(rows) || rows.length === 0) {
    return { mode: "amplify-postgres", incidents: DEMO_INCIDENTS };
  }

  const mapped: Incident[] = rows.map((r: Record<string, unknown>) => {
    const nodes = ((r.service_nodes as ServiceNode[]) ?? []).slice();
    const edges = ((r.service_edges as ServiceEdge[]) ?? []).slice();
    const events = ((r.timeline_events as TimelineEvent[]) ?? [])
      .slice()
      .sort((a, b) => a.offset_seconds - b.offset_seconds);
    const runbook = ((r.runbook_steps as RunbookStep[]) ?? [])
      .slice()
      .sort((a, b) => a.step_order - b.step_order);

    const startedAt = String(r.started_at);
    const mitigatedAt = r.mitigated_at ? String(r.mitigated_at) : null;

    return {
      id: String(r.id),
      owner_id: String(r.owner_id ?? "system-demo"),
      slug: String(r.slug),
      title: String(r.title),
      severity: r.severity as Incident["severity"],
      status: r.status as Incident["status"],
      summary: String(r.summary),
      root_cause: String(r.root_cause),
      root_cause_node_key: r.root_cause_node_key ? String(r.root_cause_node_key) : null,
      started_at: startedAt,
      mitigated_at: mitigatedAt,
      is_public: Boolean(r.is_public),
      raw_log_excerpt: r.raw_log_excerpt ? String(r.raw_log_excerpt) : null,
      nodes,
      edges,
      events,
      runbook,
      metrics: computeLocalMetrics({
        started_at: startedAt,
        mitigated_at: mitigatedAt,
        events,
        runbook
      })
    };
  });

  return { mode: "amplify-postgres", incidents: mapped };
}

export async function getIncidentBySlug(
  slug: string,
  accessToken?: string | null
): Promise<{ mode: BackendMode; incident: Incident | null }> {
  const cfg = getAmplifyBackendConfig();
  if (!cfg.configured) {
    return {
      mode: "local-preview",
      incident: DEMO_INCIDENTS.find((item) => item.slug === slug) ?? null
    };
  }

  const client = createBackendDataClient(accessToken);
  if (!client) {
    return {
      mode: "local-preview",
      incident: DEMO_INCIDENTS.find((item) => item.slug === slug) ?? null
    };
  }

  const { data: row, error } = await client
    .from("incidents")
    .select(
      "id, owner_id, slug, title, severity, status, summary, root_cause, root_cause_node_key, started_at, mitigated_at, is_public, raw_log_excerpt, service_nodes(*), service_edges(*), timeline_events(*), runbook_steps(*)"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (error || !row) {
    return {
      mode: "amplify-postgres",
      incident: DEMO_INCIDENTS.find((item) => item.slug === slug) ?? null
    };
  }

  const r = row as Record<string, unknown>;
  const nodes = ((r.service_nodes as ServiceNode[]) ?? []).slice();
  const edges = ((r.service_edges as ServiceEdge[]) ?? []).slice();
  const events = ((r.timeline_events as TimelineEvent[]) ?? [])
    .slice()
    .sort((a, b) => a.offset_seconds - b.offset_seconds);
  const runbook = ((r.runbook_steps as RunbookStep[]) ?? [])
    .slice()
    .sort((a, b) => a.step_order - b.step_order);

  let metrics: IncidentMetrics | null = null;
  const rpcRes = await client.rpc("get_incident_metrics", {
    p_incident_id: String(r.id)
  });
  if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === "object") {
    metrics = rpcRes.data as IncidentMetrics;
  }

  const startedAt = String(r.started_at);
  const mitigatedAt = r.mitigated_at ? String(r.mitigated_at) : null;

  return {
    mode: "amplify-postgres",
    incident: {
      id: String(r.id),
      owner_id: String(r.owner_id ?? "system-demo"),
      slug: String(r.slug),
      title: String(r.title),
      severity: r.severity as Incident["severity"],
      status: r.status as Incident["status"],
      summary: String(r.summary),
      root_cause: String(r.root_cause),
      root_cause_node_key: r.root_cause_node_key ? String(r.root_cause_node_key) : null,
      started_at: startedAt,
      mitigated_at: mitigatedAt,
      is_public: Boolean(r.is_public),
      raw_log_excerpt: r.raw_log_excerpt ? String(r.raw_log_excerpt) : null,
      nodes,
      edges,
      events,
      runbook,
      metrics:
        metrics ??
        computeLocalMetrics({
          started_at: startedAt,
          mitigated_at: mitigatedAt,
          events,
          runbook
        })
    }
  };
}

