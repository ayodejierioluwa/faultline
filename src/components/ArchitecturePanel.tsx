"use client";

import { Check, Cpu, Database, Lock, Shield, Terminal } from "lucide-react";

export function ArchitecturePanel() {
  const pillars = [
    {
      title: "AWS Amplify Gen 3 Hosting & Next.js BFF",
      icon: Cpu,
      detail:
        "Deployed via `aws amplifygen3 deploy` using `@aws-amplifygen3/adapter-nextjs`. Per-request nonce CSP, strict HTTP method allow-lists, and double-submit CSRF tokens protect every route."
    },
    {
      title: "Managed Aurora PostgreSQL 17 + RPC",
      icon: Database,
      detail:
        "Versioned SQL migrations (`migrations/<14-digit-timestamp>_*.sql`) create 6 normalized relational tables plus a `SECURITY INVOKER` `get_incident_metrics` RPC."
    },
    {
      title: "Row-Level Security (RLS) + Better Auth",
      icon: Lock,
      detail:
        "Public demos (`is_public = true`) are readable with zero login wall. Private incidents and GameDay runs enforce `(select auth.uid()) = owner_id` via PostgreSQL RLS and HttpOnly cookies."
    },
    {
      title: "Zero-Cost Basic Plan ($0/month)",
      icon: Shield,
      detail:
        "Runs entirely on the AWS Amplify Gen 3 Basic free tier with deterministic log-to-DAG synthesis (zero external LLM API bills) and no automatic billing."
    }
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#101726] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              AWS Amplify Gen 3 Architecture &amp; Cost Profile
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Built with the official AWS Agent Toolkit (`aws-amplify` v3 skill)
              on Next.js App Router, Managed PostgreSQL 17, PostgREST Data API,
              and Better Auth.
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-300">
            $0.00 / month · Amplify Basic Plan
          </span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-xl border border-slate-800 bg-[#090D16] p-4"
              >
                <div className="flex items-center gap-2 text-cyan-300">
                  <Icon className="h-4 w-4" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-white">
                    {pillar.title}
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {pillar.detail}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#101726] p-6">
        <div className="flex items-center gap-2 text-white">
          <Terminal className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-semibold">
            Security &amp; Verification Guarantees
          </h3>
        </div>
        <ul className="mt-3 grid gap-2 text-xs text-slate-300 sm:grid-cols-2">
          {[
            "RLS enabled on all 6 tables in public schema",
            "Explicit GRANTs for anon (read-only public) and authenticated",
            "Session tokens kept strictly in HttpOnly cookies (no localStorage)",
            "Double-submit CSRF + Origin verification on state changes",
            "Per-IP sliding-window rate limiting on every API route",
            "Per-request nonce CSP + X-Frame-Options: DENY + nosniff"
          ].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

