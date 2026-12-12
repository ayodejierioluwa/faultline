import { NextRequest, NextResponse } from "next/server";
import {
  createBackendDataClient,
  getAmplifyBackendConfig,
  getServerSession
} from "@/lib/amplify-backend";
import { verifyCsrf } from "@/lib/csrf";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { gamedaySubmitSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(`gameday:${getClientIp(request)}`, 40, 60_000);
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = gamedaySubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid GameDay submission." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const {
    incident_id,
    runner_name,
    total_seconds,
    completed_steps,
    total_steps,
    historical_ttm_seconds
  } = parsed.data;

  const uniqueSteps = Array.from(new Set(completed_steps));
  const completionPct = Math.min(
    100,
    Math.round((uniqueSteps.length / Math.max(1, total_steps)) * 100)
  );
  const timeSavedSeconds = Math.max(0, historical_ttm_seconds - total_seconds);
  const speedRatio = Math.min(
    1,
    historical_ttm_seconds / Math.max(15, total_seconds)
  );
  const readinessScore = Math.min(
    100,
    Math.round(completionPct * 0.7 + speedRatio * 30)
  );

  let persisted = false;
  const cfg = getAmplifyBackendConfig();
  if (cfg.configured) {
    const session = await getServerSession();
    if (session.user && session.accessToken) {
      const client = createBackendDataClient(session.accessToken);
      if (client) {
        const { error } = await client.from("gameday_runs").insert({
          incident_id,
          owner_id: session.user.id,
          runner_name,
          completed_at: new Date().toISOString(),
          total_seconds,
          completed_steps: uniqueSteps,
          readiness_score: readinessScore
        });
        persisted = !error;
      }
    }
  }

  return NextResponse.json(
    {
      evaluation: {
        incident_id,
        historical_ttm_seconds,
        drill_seconds: total_seconds,
        time_saved_seconds: timeSavedSeconds,
        completion_pct: completionPct,
        readiness_score: readinessScore,
        persisted
      }
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

