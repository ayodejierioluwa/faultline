import { NextRequest, NextResponse } from "next/server";
import {
  getAmplifyBackendConfig,
  getServerSession
} from "@/lib/amplify-backend";
import { verifyCsrf } from "@/lib/csrf";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { authSignInSchema, authSignUpSchema } from "@/lib/validation";

// TODO(security): Enable OAuth socialProviders, MFA (twoFactor plugin), and leaked-password detection
// in amplify.jsonc before scaling beyond the Amplify Basic free-tier hackathon deployment.

interface CookieToSet {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge?: number;
  };
}

function extractBackendSessionCookie(headers: Headers): CookieToSet | null {
  const setCookies = headers.getSetCookie ? headers.getSetCookie() : [];
  for (const line of setCookies) {
    const [pair, ...attributes] = line.split(";");
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx).trim();
    const rawValue = pair.slice(eqIdx + 1);
    if (!name.endsWith("amplifygen3.session_token") || !rawValue) {
      continue;
    }
    const maxAgeAttr = attributes.find((attr) =>
      attr.trim().toLowerCase().startsWith("max-age=")
    );
    const maxAge = maxAgeAttr ? Number(maxAgeAttr.split("=")[1]) : undefined;

    return {
      name,
      value: decodeURIComponent(rawValue),
      options: {
        httpOnly: true,
        secure: name.startsWith("__"),
        sameSite: "lax",
        path: "/",
        maxAge: Number.isFinite(maxAge) ? maxAge : undefined
      }
    };
  }
  return null;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const rl = checkRateLimit(`auth:get:${getClientIp(request)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { path } = await context.params;
  const action = path.join("/");
  if (action !== "session") {
    return NextResponse.json(
      { error: "Unknown auth endpoint." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const cfg = getAmplifyBackendConfig();
  const session = await getServerSession();
  return NextResponse.json(
    {
      backendConfigured: cfg.configured,
      user: session.user
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const rl = checkRateLimit(`auth:post:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many authentication attempts. Try again shortly." },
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

  const { path } = await context.params;
  const action = path.join("/");

  if (action === "sign-out") {
    const response = NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
    response.cookies.set("amplifygen3.session_token", "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0
    });
    response.cookies.set("__Host-amplifygen3.session_token", "", {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0
    });
    return response;
  }

  const cfg = getAmplifyBackendConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "Amplify Gen 3 Better Auth is unavailable in Local Preview mode. All Flight Recorder, Log-to-Graph, and GameDay features work without signing in."
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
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

  if (action === "sign-in") {
    const parsed = authSignInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid sign-in payload." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const upstream = await fetch(`${cfg.backendUrl}/auth/sign-in/email`, {
      method: "POST",
      headers: {
        apikey: cfg.publishableKey,
        "content-type": "application/json",
        origin: new URL(cfg.backendUrl).origin
      },
      body: JSON.stringify(parsed.data),
      cache: "no-store"
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const cookie = extractBackendSessionCookie(upstream.headers);
    if (!cookie) {
      return NextResponse.json(
        { error: "Authentication session could not be established." },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const data = (await upstream.json().catch(() => ({}))) as {
      user?: { id?: string; email?: string; name?: string | null };
    };
    const response = NextResponse.json(
      {
        user: data.user
          ? {
              id: String(data.user.id ?? ""),
              email: String(data.user.email ?? parsed.data.email),
              name: data.user.name ?? null
            }
          : null
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  }

  if (action === "sign-up") {
    const parsed = authSignUpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid sign-up payload." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const upstream = await fetch(`${cfg.backendUrl}/auth/sign-up/email`, {
      method: "POST",
      headers: {
        apikey: cfg.publishableKey,
        "content-type": "application/json",
        origin: new URL(cfg.backendUrl).origin
      },
      body: JSON.stringify(parsed.data),
      cache: "no-store"
    });

    if (!upstream.ok) {
      const status = upstream.status === 422 ? 422 : 400;
      return NextResponse.json(
        {
          error:
            status === 422
              ? "An account with that email already exists."
              : "Could not create account. Please check your details."
        },
        { status, headers: { "Cache-Control": "no-store" } }
      );
    }

    const cookie = extractBackendSessionCookie(upstream.headers);
    const data = (await upstream.json().catch(() => ({}))) as {
      user?: { id?: string; email?: string; name?: string | null } | null;
    };

    const response = NextResponse.json(
      {
        user: data.user
          ? {
              id: String(data.user.id ?? ""),
              email: String(data.user.email ?? parsed.data.email),
              name: data.user.name ?? parsed.data.name
            }
          : null,
        requiresVerification: !cookie
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
    if (cookie) {
      response.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    return response;
  }

  return NextResponse.json(
    { error: "Unknown auth endpoint." },
    { status: 404, headers: { "Cache-Control": "no-store" } }
  );
}

