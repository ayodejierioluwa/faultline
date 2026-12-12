import { NextRequest, NextResponse } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  parseCloudWebhookPayload,
  verifyHmacSignature
} from "@/lib/webhook-parser";

const MAX_WEBHOOK_BYTES = 65_536;

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(`webhook:${getClientIp(request)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many webhook ingest requests." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
          "Cache-Control": "no-store"
        }
      }
    );
  }

  const isBrowserPreview = request.headers.get("x-faultline-preview") === "1";

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { error: "Webhook payload exceeds 64 KiB limit." },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (isBrowserPreview) {
    const csrf = verifyCsrf(request);
    if (!csrf.ok) {
      return NextResponse.json(
        { error: "Invalid or missing CSRF token." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }
  } else {
    const secret = (process.env.FAULTLINE_WEBHOOK_SECRET ?? "").trim();
    if (!secret) {
      return NextResponse.json(
        {
          error:
            "FAULTLINE_WEBHOOK_SECRET is not configured on this environment."
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
    const sig = request.headers.get("x-faultline-signature") ?? "";
    if (!verifyHmacSignature(rawBody, sig, secret)) {
      return NextResponse.json(
        { error: "Invalid or missing webhook HMAC signature." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Webhook body must be valid JSON." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const result = parseCloudWebhookPayload(payload);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" }
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unsupported webhook payload.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
}

