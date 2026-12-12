import crypto from "node:crypto";
import { NextRequest } from "next/server";

export const CSRF_COOKIE_HTTPS = "__Host-faultline_csrf";
export const CSRF_COOKIE_DEV = "faultline_csrf";
export const CSRF_HEADER = "x-csrf-token";

export function isHttpsRequest(request: NextRequest | Request): boolean {
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim().toLowerCase() === "https";
  return request.url.startsWith("https://");
}

export function getCsrfCookieName(request: NextRequest | Request): string {
  return isHttpsRequest(request) ? CSRF_COOKIE_HTTPS : CSRF_COOKIE_DEV;
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function verifyCsrf(request: NextRequest): { ok: boolean; reason?: string } {
  // Check Origin / Host alignment when Origin header is present
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return { ok: false, reason: "Origin mismatch" };
      }
    } catch {
      return { ok: false, reason: "Invalid origin header" };
    }
  }

  const headerToken = request.headers.get(CSRF_HEADER)?.trim() ?? "";
  const cookieToken =
    request.cookies.get(CSRF_COOKIE_HTTPS)?.value ??
    request.cookies.get(CSRF_COOKIE_DEV)?.value ??
    "";

  if (!headerToken || !cookieToken || headerToken.length !== cookieToken.length) {
    return { ok: false, reason: "Missing or invalid CSRF token" };
  }

  const a = Buffer.from(headerToken, "utf8");
  const b = Buffer.from(cookieToken, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: "CSRF token verification failed" };
  }

  return { ok: true };
}

