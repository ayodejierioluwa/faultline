import { NextRequest, NextResponse } from "next/server";
import {
  createBackendDataClient,
  getAmplifyBackendConfig,
  getIncidentBySlug,
  getServerSession
} from "@/lib/amplify-backend";
import { verifyCsrf } from "@/lib/csrf";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { updateIncidentSchema } from "@/lib/validation";

const SLUG_REGEX = /^[a-z0-9-]+$/;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const rl = checkRateLimit(`incident:get:${getClientIp(request)}`, 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { slug } = await context.params;
  if (!SLUG_REGEX.test(slug)) {
    return NextResponse.json(
      { error: "Invalid incident slug." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { accessToken } = await getServerSession();
  const result = await getIncidentBySlug(slug, accessToken);
  if (!result.incident) {
    return NextResponse.json(
      { error: "Incident not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const rl = checkRateLimit(`incident:patch:${getClientIp(request)}`, 30, 60_000);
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
      { error: "Amplify Gen 3 Postgres backend is not connected." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const session = await getServerSession();
  if (!session.user || !session.accessToken) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { slug } = await context.params;
  if (!SLUG_REGEX.test(slug)) {
    return NextResponse.json(
      { error: "Invalid incident slug." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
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

  const parsed = updateIncidentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const existing = await getIncidentBySlug(slug, session.accessToken);
  if (!existing.incident) {
    return NextResponse.json(
      { error: "Incident not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (existing.incident.owner_id !== session.user.id) {
    return NextResponse.json(
      { error: "You do not have permission to modify this incident." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const client = createBackendDataClient(session.accessToken);
  if (!client) {
    return NextResponse.json(
      { error: "Backend client unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data, error } = await client
    .from("incidents")
    .update({
      ...parsed.data,
      updated_at: new Date().toISOString()
    })
    .eq("id", existing.incident.id)
    .select("id, slug, summary, root_cause, status, is_public");

  if (error || !data || data.length === 0) {
    return NextResponse.json(
      { error: "Update could not be applied." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { incident: data[0] },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const rl = checkRateLimit(`incident:delete:${getClientIp(request)}`, 20, 60_000);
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
      { error: "Amplify Gen 3 Postgres backend is not connected." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const session = await getServerSession();
  if (!session.user || !session.accessToken) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { slug } = await context.params;
  if (!SLUG_REGEX.test(slug)) {
    return NextResponse.json(
      { error: "Invalid incident slug." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const existing = await getIncidentBySlug(slug, session.accessToken);
  if (!existing.incident) {
    return NextResponse.json(
      { error: "Incident not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (existing.incident.owner_id !== session.user.id) {
    return NextResponse.json(
      { error: "You do not have permission to delete this incident." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const client = createBackendDataClient(session.accessToken);
  if (!client) {
    return NextResponse.json(
      { error: "Backend client unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data, error } = await client
    .from("incidents")
    .delete()
    .eq("id", existing.incident.id)
    .select("id");

  if (error || !data || data.length === 0) {
    return NextResponse.json(
      { error: "Delete could not be applied." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { deleted: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

