import { NextRequest, NextResponse } from "next/server";
import {
  generateCsrfToken,
  getCsrfCookieName,
  isHttpsRequest
} from "@/lib/csrf";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`csrf:${getClientIp(request)}`, 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const token = generateCsrfToken();
  const cookieName = getCsrfCookieName(request);
  const https = isHttpsRequest(request);

  const response = NextResponse.json(
    { csrfToken: token },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );

  response.cookies.set(cookieName, token, {
    httpOnly: false,
    secure: https,
    sameSite: "lax",
    path: "/",
    maxAge: 3600
  });

  return response;
}

