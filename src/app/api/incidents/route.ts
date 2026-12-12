import { NextRequest, NextResponse } from "next/server";
import {
  createBackendDataClient,
  getAmplifyBackendConfig,
  getServerSession,
  listIncidents
} from "@/lib/amplify-backend";
import { verifyCsrf } from "@/lib/csrf";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createIncidentSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`incidents:get:${getClientIp(request)}`, 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { accessToken } = await getServerSession();
  const result = await listIncidents(accessToken);

  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(`incidents:post:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const csrf = verifyCsrf(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { error: "Invalid or missing CSRF token." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const cfg = getAmplifyBackendConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "Amplify Gen 3 Postgres backend is not connected in Local Preview mode. Deploy with `aws amplifygen3 deploy` or run `aws amplifygen3 local run` to persist incidents."
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const session = await getServerSession();
  if (!session.user || !session.accessToken) {
    return NextResponse.json(
      { error: "Sign in to save incidents to your Amplify PostgreSQL workspace." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = createIncidentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid incident payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const client = createBackendDataClient(session.accessToken);
  if (!client) {
    return NextResponse.json(
      { error: "Backend client unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const payload = parsed.data;
  const { data: created, error: insertError } = await client
    .from("incidents")
    .insert({
      owner_id: session.user.id,
      slug: payload.slug,
      title: payload.title,
      severity: payload.severity,
      status: payload.status,
      summary: payload.summary,
      root_cause: payload.root_cause,
      root_cause_node_key: payload.root_cause_node_key ?? null,
      started_at: payload.started_at,
      mitigated_at: payload.mitigated_at ?? null,
      is_public: payload.is_public,
      raw_log_excerpt: payload.raw_log_excerpt ?? null
    })
    .select("id, slug")
    .single();

  if (insertError || !created) {
    return NextResponse.json(
      { error: "Could not persist incident to Amplify PostgreSQL." },
      { status: 409, headers: { "Cache-Control": "no-store" } }
    );
  }

  const incidentId = String((created as { id: string }).id);

  await client.from("service_nodes").insert(
    payload.nodes.map((n) => ({ ...n, incident_id: incidentId }))
  );

  if (payload.edges.length > 0) {
    await client.from("service_edges").insert(
      payload.edges.map((e) => ({ ...e, incident_id: incidentId }))
    );
  }

  await client.from("timeline_events").insert(
    payload.events.map((ev) => ({ ...ev, incident_id: incidentId }))
  );

  await client.from("runbook_steps").insert(
    payload.runbook.map((step) => ({ ...step, incident_id: incidentId }))
  );

  return NextResponse.json(
    { id: incidentId, slug: (created as { slug: string }).slug },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}

