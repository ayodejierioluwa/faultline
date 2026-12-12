"use client";

import { useState } from "react";
import { ArrowRight, ChevronDown, Database, FileCode2, Sparkles, Webhook } from "lucide-react";
import { SAMPLE_WAR_ROOM_LOGS } from "@/data/demo-incidents";
import { formatDurationCompact } from "@/lib/format";
import { SAMPLE_WEBHOOK_PAYLOADS } from "@/lib/webhook-parser";
import type { BackendMode } from "@/lib/amplify-backend";
import type { Incident, ParsedIncidentDraft, SessionUser } from "@/types/incident";

interface LogIngestStudioProps {
  csrfToken: string;
  backendMode: BackendMode;
  user: SessionUser | null;
  onOpenDraftInReplay: (incident: Incident) => void;
  onRequireAuth: () => void;
}

export function LogIngestStudio({
  csrfToken,
  backendMode,
  user,
  onOpenDraftInReplay,
  onRequireAuth
}: LogIngestStudioProps) {
  const [ingestMode, setIngestMode] = useState<"logs" | "webhook">("logs");
  const [titleHint, setTitleHint] = useState(SAMPLE_WAR_ROOM_LOGS[0].titleHint);
  const [rawLog, setRawLog] = useState(SAMPLE_WAR_ROOM_LOGS[0].rawLog);
  const [webhookJson, setWebhookJson] = useState(SAMPLE_WEBHOOK_PAYLOADS[0].payload);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParsedIncidentDraft | null>(null);

  async function handleParse(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaveNotice(null);
    setParsing(true);

    try {
      if (ingestMode === "logs") {
        const res = await fetch("/api/parse", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken
          },
          body: JSON.stringify({ rawLog, titleHint: titleHint || undefined })
        });
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          draft?: ParsedIncidentDraft;
        };
        if (!res.ok || !json.draft) {
          setError(json.error ?? "Unable to parse log lines.");
          return;
        }
        setDraft(json.draft);
      } else {
        const res = await fetch("/api/webhooks/ingest", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
            "X-Faultline-Preview": "1"
          },
          body: webhookJson
        });
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          draft?: ParsedIncidentDraft;
        };
        if (!res.ok || !json.draft) {
          setError(json.error ?? "Unable to ingest webhook payload.");
          return;
        }
        setDraft(json.draft);
      }
    } catch {
      setError("Network error while processing incident input.");
    } finally {
      setParsing(false);
    }
  }

  function toIncidentObject(d: ParsedIncidentDraft): Incident {
    return {
      id: `draft-${d.slug}`,
      owner_id: user?.id ?? "local-draft",
      slug: d.slug,
      title: d.title,
      severity: d.severity,
      status: d.status,
      summary: d.summary,
      root_cause: d.root_cause,
      root_cause_node_key: d.root_cause_node_key,
      started_at: d.started_at,
      mitigated_at: d.mitigated_at,
      is_public: false,
      raw_log_excerpt: d.raw_log_excerpt,
      nodes: d.nodes,
      edges: d.edges,
      events: d.events,
      runbook: d.runbook,
      metrics: d.metrics,
      guardrail: d.guardrail
    };
  }

  async function handleSaveToAmplify() {
    if (!draft) return;
    if (backendMode !== "amplify-postgres") {
      setSaveNotice(
        "Local Preview Mode is active. Run `aws amplifygen3 local run` or `aws amplifygen3 deploy` to persist directly to Aurora PostgreSQL 17."
      );
      return;
    }
    if (!user) {
      onRequireAuth();
      return;
    }

    setSaving(true);
    setError(null);
    setSaveNotice(null);

    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify({ ...draft, is_public: false })
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        slug?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to save incident.");
        return;
      }
      setSaveNotice(`Saved to Amplify PostgreSQL (slug: ${json.slug}).`);
    } catch {
      setError("Network error while saving incident.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="rounded-xl border border-[#E5E5E0] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,16,0.03)] lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {ingestMode === "logs" ? (
              <FileCode2 className="h-4 w-4 text-[#111110]" />
            ) : (
              <Webhook className="h-4 w-4 text-[#111110]" />
            )}
            <h2 className="text-sm font-semibold text-[#111110]">
              {ingestMode === "logs"
                ? "Log & War-Room Parser"
                : "CloudWatch & Webhook Ingest"}
            </h2>
          </div>

          <div className="flex rounded-lg border border-[#E5E5E0] bg-[#F1F1EC] p-0.5">
            <button
              type="button"
              onClick={() => {
                setIngestMode("logs");
                setError(null);
              }}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                ingestMode === "logs"
                  ? "bg-white text-[#111110] shadow-xs"
                  : "text-[#57564F] hover:text-[#111110]"
              }`}
            >
              Raw Logs
            </button>
            <button
              type="button"
              onClick={() => {
                setIngestMode("webhook");
                setError(null);
              }}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                ingestMode === "webhook"
                  ? "bg-white text-[#111110] shadow-xs"
                  : "text-[#57564F] hover:text-[#111110]"
              }`}
            >
              CloudWatch / Webhook
            </button>
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#57564F]">
          {ingestMode === "logs"
            ? "Paste Slack war-room transcripts, CloudWatch alerts, ISO-8601 logs, or JSON lines. Faultline builds a directed outage map and 4-phase runbook."
            : "Test native AWS CloudWatch SNS Alarm JSON or GitHub Actions workflow failure payloads directly against `/api/webhooks/ingest`."}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {ingestMode === "logs"
            ? SAMPLE_WAR_ROOM_LOGS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setTitleHint(sample.titleHint);
                    setRawLog(sample.rawLog);
                    setError(null);
                    setSaveNotice(null);
                  }}
                  className="rounded-md border border-[#E2E2DC] bg-[#F7F7F4] px-3 py-1.5 text-xs font-medium text-[#111110] transition hover:border-[#C8C8BE] hover:bg-[#EFEFEA]"
                >
                  Sample: {sample.label}
                </button>
              ))
            : SAMPLE_WEBHOOK_PAYLOADS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setWebhookJson(sample.payload);
                    setError(null);
                    setSaveNotice(null);
                  }}
                  className="rounded-md border border-[#E2E2DC] bg-[#F7F7F4] px-3 py-1.5 text-xs font-medium text-[#111110] transition hover:border-[#C8C8BE] hover:bg-[#EFEFEA]"
                >
                  Sample: {sample.label}
                </button>
              ))}
        </div>

        <form onSubmit={handleParse} className="mt-4 space-y-3">
          {ingestMode === "logs" ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57564F]">
                  Incident Title
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={titleHint}
                  onChange={(e) => setTitleHint(e.target.value)}
                  placeholder="e.g., Redis Cache Eviction Storm"
                  className="w-full rounded-lg border border-[#E2E2DC] bg-[#FAFAF8] px-3 py-2 text-sm text-[#111110] placeholder:text-[#9A9990] focus:border-[#111110] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57564F]">
                  Raw Logs / Timeline Lines (max 250 lines)
                </label>
                <textarea
                  rows={11}
                  required
                  value={rawLog}
                  onChange={(e) => setRawLog(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E2DC] bg-[#FAFAF8] p-3 font-mono text-xs leading-relaxed text-[#111110] focus:border-[#111110] focus:bg-white focus:outline-none"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57564F]">
                AWS CloudWatch Alarm / SNS / GitHub Actions JSON
              </label>
              <textarea
                rows={13}
                required
                value={webhookJson}
                onChange={(e) => setWebhookJson(e.target.value)}
                className="w-full rounded-lg border border-[#E2E2DC] bg-[#FAFAF8] p-3 font-mono text-xs leading-relaxed text-[#111110] focus:border-[#111110] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={parsing}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#111110] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2A2A27] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {parsing
                ? "Synthesizing Replay & Runbook..."
                : ingestMode === "logs"
                ? "Generate Causal Graph & Replay"
                : "Ingest Webhook & Build Replay"}
            </span>
          </button>
        </form>

        {ingestMode === "webhook" && (
          <details className="group mt-3 rounded-lg border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-2 text-[11px] text-[#57564F]">
            <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-[#111110]">
              <span>Production HMAC Webhook Endpoint</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#8A8980] transition group-open:rotate-180" />
            </summary>
            <p className="mt-1.5 leading-relaxed">
              Set <code className="font-mono text-[#111110]">FAULTLINE_WEBHOOK_SECRET</code>{" "}
              via <code className="font-mono text-[#111110]">aws amplifygen3 var set</code>{" "}
              and send signed <code className="font-mono text-[#111110]">POST /api/webhooks/ingest</code>{" "}
              requests with header <code className="font-mono text-[#111110]">x-faultline-signature: sha256=&lt;hmac&gt;</code>.
            </p>
          </details>
        )}
      </section>

      <section className="rounded-xl border border-[#E5E5E0] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,16,0.03)] lg:col-span-6">
        <h2 className="text-sm font-semibold text-[#111110]">
          Synthesized Incident Blueprint
        </h2>

        {!draft ? (
          <div className="mt-6 rounded-xl border border-dashed border-[#D6D6CE] bg-[#FAFAF8] p-10 text-center">
            <p className="text-sm font-medium text-[#111110]">
              Ready to parse incident telemetry
            </p>
            <p className="mt-1 text-xs text-[#57564F]">
              Generate a blueprint from raw logs or a CloudWatch/GitHub webhook to
              inspect extracted services, metrics, and your generated runbook.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-lg border border-[#E5E5E0] bg-[#FAFAF8] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#111110]">{draft.title}</h3>
                <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-red-700">
                  {draft.severity}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#57564F]">{draft.summary}</p>
              <p className="mt-2 rounded border border-[#E5E5E0] bg-white p-2.5 text-xs text-[#57564F]">
                <strong className="text-[#111110]">
                  Root Cause ({draft.root_cause_node_key}):
                </strong>{" "}
                {draft.root_cause}
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                <div className="rounded border border-[#E5E5E0] bg-white p-2.5">
                  <div className="text-[10px] text-[#8A8980]">DETECTED</div>
                  <div className="font-semibold text-[#111110]">
                    {formatDurationCompact(draft.metrics.ttd_seconds)}
                  </div>
                </div>
                <div className="rounded border border-[#E5E5E0] bg-white p-2.5">
                  <div className="text-[10px] text-[#8A8980]">MITIGATED</div>
                  <div className="font-semibold text-[#111110]">
                    {formatDurationCompact(draft.metrics.ttm_seconds)}
                  </div>
                </div>
                <div className="rounded border border-[#E5E5E0] bg-white p-2.5">
                  <div className="text-[10px] text-[#8A8980]">CASCADE</div>
                  <div className="font-semibold text-red-600">
                    {draft.metrics.cascade_depth}/{draft.nodes.length} svcs
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E5E5E0] bg-[#FAFAF8] p-4">
              <h4 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8A8980]">
                Extracted Services &amp; Runbook
              </h4>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {draft.nodes.map((node) => (
                  <span
                    key={node.node_key}
                    className="rounded border border-[#E2E2DC] bg-white px-2 py-0.5 font-mono text-[11px] text-[#111110]"
                  >
                    {node.label} ({node.tier})
                  </span>
                ))}
              </div>
              <ol className="mt-3 space-y-1.5 text-xs text-[#57564F]">
                {draft.runbook.map((step) => (
                  <li key={step.step_order} className="flex items-start gap-2">
                    <span className="mt-0.5 rounded border border-[#E2E2DC] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#111110]">
                      {step.phase}
                    </span>
                    <span>{step.title}</span>
                  </li>
                ))}
              </ol>
            </div>

            {saveNotice && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {saveNotice}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenDraftInReplay(toIncidentObject(draft))}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#111110] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
              >
                <span>Open in Replay</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveToAmplify}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E2DC] bg-white px-4 py-2 text-xs font-semibold text-[#111110] transition hover:bg-[#F7F7F4] disabled:opacity-50"
              >
                <Database className="h-3.5 w-3.5 text-[#57564F]" />
                <span>{saving ? "Saving..." : "Save to Postgres"}</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
