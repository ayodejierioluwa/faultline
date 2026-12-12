"use client";

import { useState } from "react";
import { Lock, X } from "lucide-react";
import type { SessionUser } from "@/types/incident";

interface AuthModalProps {
  open: boolean;
  backendConfigured: boolean;
  csrfToken: string;
  onClose: () => void;
  onAuthenticated: (user: SessionUser) => void;
}

export function AuthModal({
  open,
  backendConfigured,
  csrfToken,
  onClose,
  onAuthenticated
}: AuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const endpoint = mode === "signin" ? "/api/auth/sign-in" : "/api/auth/sign-up";
      const payload =
        mode === "signin" ? { email, password } : { name, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify(payload)
      });

      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        user?: SessionUser | null;
        requiresVerification?: boolean;
      };

      if (!res.ok) {
        setFeedback(json.error ?? "Authentication failed.");
        return;
      }

      if (json.requiresVerification) {
        setFeedback("Account created. Check your inbox to verify your email before signing in.");
        return;
      }

      if (json.user) {
        onAuthenticated(json.user);
        onClose();
      }
    } catch {
      setFeedback("Network error while reaching authentication endpoint.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111110]/40 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E5E5E0] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E0] bg-[#F7F7F4] text-[#111110]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-base font-semibold text-[#111110]">
                {mode === "signin" ? "Sign in to Faultline" : "Create Faultline account"}
              </h2>
              <p className="text-xs text-[#57564F]">
                AWS Amplify Gen 3 Better Auth (HttpOnly cookies)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-md p-1 text-[#8A8980] hover:bg-[#F1F1EC] hover:text-[#111110]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!backendConfigured && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Running in <strong>Local Preview Mode</strong> (no Amplify Postgres backend attached).
            You can test Replay, Parse Logs, and GameDay Drills immediately without signing in.
          </div>
        )}

        <div className="mt-4 flex rounded-lg border border-[#E5E5E0] bg-[#F1F1EC] p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setFeedback(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
              mode === "signin"
                ? "bg-white text-[#111110] shadow-xs"
                : "text-[#57564F] hover:text-[#111110]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setFeedback(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
              mode === "signup"
                ? "bg-white text-[#111110] shadow-xs"
                : "text-[#57564F] hover:text-[#111110]"
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === "signup" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57564F]">
                Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded-lg border border-[#E2E2DC] bg-[#FAFAF8] px-3 py-2 text-sm text-[#111110] placeholder:text-[#9A9990] focus:border-[#111110] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#57564F]">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sre@company.com"
              className="w-full rounded-lg border border-[#E2E2DC] bg-[#FAFAF8] px-3 py-2 text-sm text-[#111110] placeholder:text-[#9A9990] focus:border-[#111110] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#57564F]">
              Password {mode === "signup" ? "(min 12 characters)" : ""}
            </label>
            <input
              type="password"
              required
              minLength={mode === "signup" ? 12 : 1}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full rounded-lg border border-[#E2E2DC] bg-[#FAFAF8] px-3 py-2 text-sm text-[#111110] placeholder:text-[#9A9990] focus:border-[#111110] focus:bg-white focus:outline-none"
            />
          </div>

          {feedback && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#111110] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2A2A27] disabled:opacity-50"
          >
            {submitting
              ? "Working..."
              : mode === "signin"
              ? "Sign in"
              : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
