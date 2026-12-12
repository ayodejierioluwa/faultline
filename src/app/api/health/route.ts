import { NextRequest, NextResponse } from "next/server";
import { getAmplifyBackendConfig } from "@/lib/amplify-backend";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`health:${getClientIp(request)}`, 120, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const cfg = getAmplifyBackendConfig();
  return NextResponse.json(
    {
      ok: true,
      service: "faultline",
      mode: cfg.mode,
      backendConfigured: cfg.configured,
      timestamp: new Date().toISOString()
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

