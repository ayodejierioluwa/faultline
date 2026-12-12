import { NextRequest, NextResponse } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { parseIncidentLogs } from "@/lib/log-parser";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { parseRequestSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(`parse:${getClientIp(request)}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many parse requests. Please wait a moment." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
          "Cache-Control": "no-store"
        }
      }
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

  const parsedInput = parseRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        error: parsedInput.error.issues[0]?.message ?? "Invalid log input payload."
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const draft = parseIncidentLogs(
      parsedInput.data.rawLog,
      parsedInput.data.titleHint
    );
    return NextResponse.json(
      { draft },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to parse incident logs.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
}

