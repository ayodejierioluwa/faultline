"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ClipboardCopy, Play, RotateCcw, ShieldCheck, Square } from "lucide-react";
import { formatDurationCompact, formatOffsetClock } from "@/lib/format";
import type { GameDayEvaluation, Incident } from "@/types/incident";

interface GameDayRunnerProps {
  incident: Incident;
  csrfToken: string;
}

const PHASE_STYLES: Record<string, string> = {
  detect: "border-amber-200 bg-amber-50 text-amber-800",
  contain: "border-red-200 bg-red-50 text-red-700",
  mitigate: "border-blue-200 bg-blue-50 text-blue-700",
  verify: "border-emerald-200 bg-emerald-50 text-emerald-700"
};

export function GameDayRunner({ incident, csrfToken }: GameDayRunnerProps) {
  const [running, setRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [runnerName, setRunnerName] = useState("On-Call Drill Team");
  const [copiedOrder, setCopiedOrder] = useState<number | null>(null);
  const [evaluation, setEvaluation] = useState<GameDayEvaluation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  function toggleStep(stepOrder: number) {
    if (!running) setRunning(true);
    setCompletedSteps((prev) =>
      prev.includes(stepOrder)
        ? prev.filter((s) => s !== stepOrder)
        : [...prev, stepOrder]
    );
  }

  async function copyCommand(stepOrder: number, command: string) {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedOrder(stepOrder);
      window.setTimeout(() => setCopiedOrder(null), 1500);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  }

  async function finishDrill() {
    setRunning(false);
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/gameday", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify({
          incident_id: incident.id,
          runner_name: runnerName || "On-Call Drill Team",
          total_seconds: Math.max(1, elapsedSeconds),
          completed_steps: completedSteps,
          total_steps: incident.runbook.length,
          historical_ttm_seconds: Math.max(60, incident.metrics.ttm_seconds)
        })
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        evaluation?: GameDayEvaluation;
      };
      if (!res.ok || !json.evaluation) {
        setError(json.error ?? "Failed to score GameDay drill.");
        return;
      }
      setEvaluation(json.evaluation);
    } catch {
      setError("Network error while submitting GameDay run.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetDrill() {
    setRunning(false);
    setElapsedSeconds(0);
    setCompletedSteps([]);
    setEvaluation(null);
    setError(null);
  }

  const completionPct = Math.round(
    (completedSteps.length / Math.max(1, incident.runbook.length)) * 100
  );

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        <div className="rounded-xl border border-[#E5E5E0] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,16,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-[#111110]">
                  GameDay Drill: {incident.title}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#57564F]">
                Execute each runbook phase under a live stopwatch and benchmark
                against historical TTM (
                {formatDurationCompact(incident.metrics.ttm_seconds)}).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetDrill}
                className="rounded-lg border border-[#E2E2DC] bg-[#F7F7F4] p-2 text-[#57564F] transition hover:text-[#111110]"
                aria-label="Reset drill"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              {!running ? (
                <button
                  type="button"
                  onClick={() => setRunning(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#111110] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#2A2A27]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{elapsedSeconds > 0 ? "Resume Drill" : "Start Drill"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finishDrill}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-emerald-700"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>{submitting ? "Scoring..." : "Complete & Score"}</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {incident.runbook.map((step) => {
              const checked = completedSteps.includes(step.step_order);
              return (
                <div
                  key={step.step_order}
                  className={`rounded-lg border p-3.5 transition ${
                    checked
                      ? "border-emerald-300 bg-emerald-50/60"
                      : "border-[#E5E5E0] bg-[#FAFAF8]"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleStep(step.step_order)}
                      className="flex items-start gap-2.5 text-left"
                    >
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          checked ? "text-emerald-600" : "text-[#B5B5AC]"
                        }`}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                              PHASE_STYLES[step.phase] ?? ""
                            }`}
                          >
                            {step.phase}
                          </span>
                          <span className="text-xs font-semibold text-[#111110]">
                            {step.step_order}. {step.title}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#57564F]">
                          Owner: {step.owner_role} · Target:{" "}
                          {formatDurationCompact(step.expected_seconds)}
                        </p>
                      </div>
                    </button>
                  </div>

                  {step.command_hint && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md border border-[#E5E5E0] bg-white px-3 py-2">
                      <code className="overflow-x-auto font-mono text-[11px] text-[#111110]">
                        {step.command_hint}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          copyCommand(step.step_order, step.command_hint ?? "")
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E2E2DC] bg-[#F7F7F4] px-2 py-1 text-[10px] font-medium text-[#57564F] hover:text-[#111110]"
                      >
                        <ClipboardCopy className="h-3 w-3" />
                        <span>{copiedOrder === step.step_order ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#E5E5E0] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,16,0.03)]">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8A8980]">
            Live Drill Clock
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#111110] tabular-nums">
            {formatOffsetClock(elapsedSeconds)}
          </div>
          <div className="mt-1.5 text-xs text-[#57564F]">
            Progress: {completedSteps.length} / {incident.runbook.length} steps (
            {completionPct}%)
          </div>

          <div className="mt-4">
            <label className="mb-1 block text-xs font-medium text-[#57564F]">
              Drill Participant / Squad
            </label>
            <input
              type="text"
              maxLength={64}
              value={runnerName}
              onChange={(e) => setRunnerName(e.target.value)}
              className="w-full rounded-lg border border-[#E2E2DC] bg-[#FAFAF8] px-3 py-2 text-xs text-[#111110] focus:border-[#111110] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={submitting || completedSteps.length === 0}
            onClick={finishDrill}
            className="mt-4 w-full rounded-lg bg-[#111110] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2A2A27] disabled:opacity-40"
          >
            {submitting ? "Evaluating..." : "Submit GameDay Scorecard"}
          </button>

          {error && (
            <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
        </div>

        {evaluation && (
          <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-[0_1px_2px_rgba(17,17,16,0.03)]">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
              GameDay Readiness Scorecard
            </div>
            <div className="mt-2 font-mono text-4xl font-semibold text-emerald-700 tabular-nums">
              {evaluation.readiness_score}/100
            </div>
            <dl className="mt-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#57564F]">Drill Time:</dt>
                <dd className="font-mono font-medium text-[#111110]">
                  {formatDurationCompact(evaluation.drill_seconds)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#57564F]">Historical Outage TTM:</dt>
                <dd className="font-mono text-[#57564F]">
                  {formatDurationCompact(evaluation.historical_ttm_seconds)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#57564F]">Time Saved vs Outage:</dt>
                <dd className="font-mono font-medium text-emerald-700">
                  {formatDurationCompact(evaluation.time_saved_seconds)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#57564F]">Postgres Persistence:</dt>
                <dd className="font-mono text-[#57564F]">
                  {evaluation.persisted ? "Saved (RLS verified)" : "Session score only"}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
