"use client";

import { useState } from "react";
import { ArrowRight, Database, FileCode2, Sparkles } from "lucide-react";
import { SAMPLE_WAR_ROOM_LOGS } from "@/data/demo-incidents";
import { formatDurationCompact } from "@/lib/format";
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
  const [titleHint, setTitleHint] = useState(SAMPLE_WAR_ROOM_LOGS[0].titleHint);
  const [rawLog, setRawLog] = useState(SAMPLE_WAR_ROOM_LOGS[0].rawLog);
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
    } catch {
      setError("Network error while calling /api/parse.");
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
      metrics: d.metrics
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
      <section className="rounded-xl border border-slate-800 bg-[#101726] p-5 lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">
              Raw Log &amp; War-Room Transcript Studio
            </h2>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Zero LLM cost · Deterministic DAG
          </span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Paste Slack war-room transcripts, CloudWatch alerts, structured ISO-8601
          lines, or JSON logs. Faultline extracts services, builds a directed
          cascade graph, computes TTD/TTM, and synthesizes a 4-phase runbook.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {SAMPLE_WAR_ROOM_LOGS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setTitleHint(sample.titleHint);
                setRawLog(sample.rawLog);
                setError(null);
                setSaveNotice(null);
              }}
              className="rounded-lg border border-slate-700 bg-[#090D16] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-200"
            >
              Load: {sample.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleParse} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Incident Title
            </label>
            <input
              type="text"
              maxLength={120}
              value={titleHint}
              onChange={(e) => setTitleHint(e.target.value)}
              placeholder="e.g., Redis Cache Eviction Storm"
              className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Raw Logs / War-Room Lines (max 250 lines)
            </label>
            <textarea
              rows={11}
              required
              value={rawLog}
              onChange={(e) => setRawLog(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#090D16] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={parsing}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {parsing ? "Synthesizing Replay & Runbook..." : "Generate Causal Graph & Replay"}
            </span>
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-slate-800 bg-[#101726] p-5 lg:col-span-6">
        <h2 className="text-sm font-semibold text-white">
          Synthesized Incident Blueprint
        </h2>

        {!draft ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-700 bg-[#090D16] p-8 text-center">
            <p className="text-sm font-medium text-slate-300">
              Ready to parse incident telemetry
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click &ldquo;Generate Causal Graph &amp; Replay&rdquo; to inspect
              detected nodes, edges, metrics, and your generated runbook.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">{draft.title}</h3>
                <span className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
                  {draft.severity}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-300">{draft.summary}</p>
              <p className="mt-2 rounded border border-slate-800 bg-[#101726] p-2.5 text-xs text-slate-300">
                <strong className="text-cyan-300">Root Cause ({draft.root_cause_node_key}):</strong>{" "}
                {draft.root_cause}
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                <div className="rounded border border-slate-800 bg-[#101726] p-2">
                  <div className="text-[10px] text-slate-400">TTD</div>
                  <div className="text-amber-300">
                    {formatDurationCompact(draft.metrics.ttd_seconds)}
                  </div>
                </div>
                <div className="rounded border border-slate-800 bg-[#101726] p-2">
                  <div className="text-[10px] text-slate-400">TTM</div>
                  <div className="text-cyan-300">
                    {formatDurationCompact(draft.metrics.ttm_seconds)}
                  </div>
                </div>
                <div className="rounded border border-slate-800 bg-[#101726] p-2">
                  <div className="text-[10px] text-slate-400">CASCADE</div>
                  <div className="text-rose-300">
                    {draft.metrics.cascade_depth} / {draft.nodes.length} svcs
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Extracted Services &amp; Synthesized Runbook
              </h4>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {draft.nodes.map((node) => (
                  <span
                    key={node.node_key}
                    className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                  >
                    {node.label} ({node.tier})
                  </span>
                ))}
              </div>
              <ol className="mt-3 space-y-1.5 text-xs text-slate-300">
                {draft.runbook.map((step) => (
                  <li key={step.step_order} className="flex items-start gap-2">
                    <span className="mt-0.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-cyan-300">
                      {step.phase}
                    </span>
                    <span>{step.title}</span>
                  </li>
                ))}
              </ol>
            </div>

            {saveNotice && (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                {saveNotice}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenDraftInReplay(toIncidentObject(draft))}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <span>Open in Flight Recorder</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveToAmplify}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#090D16] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50"
              >
                <Database className="h-3.5 w-3.5" />
                <span>{saving ? "Saving..." : "Save to Postgres"}</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

