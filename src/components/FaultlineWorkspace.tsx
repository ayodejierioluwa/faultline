"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, ShieldAlert } from "lucide-react";
import { ArchitecturePanel } from "@/components/ArchitecturePanel";
import { AuthModal } from "@/components/AuthModal";
import { GameDayRunner } from "@/components/GameDayRunner";
import { LogIngestStudio } from "@/components/LogIngestStudio";
import { MetricsStrip } from "@/components/MetricsStrip";
import { Navbar, type WorkspaceTab } from "@/components/Navbar";
import { PlaybackControls } from "@/components/PlaybackControls";
import { TimelineFeed } from "@/components/TimelineFeed";
import { TopologyCanvas } from "@/components/TopologyCanvas";
import { buildCoeMarkdown, computeServiceStatesAtTime } from "@/lib/format";
import type { BackendMode } from "@/lib/amplify-backend";
import type { Incident, SessionUser } from "@/types/incident";

interface FaultlineWorkspaceProps {
  initialIncidents: Incident[];
  backendMode: BackendMode;
  backendConfigured: boolean;
  initialUser: SessionUser | null;
}

const SEVERITY_BADGE: Record<string, string> = {
  "SEV-1": "border-rose-500/40 bg-rose-500/15 text-rose-300",
  "SEV-2": "border-amber-500/40 bg-amber-500/15 text-amber-300",
  "SEV-3": "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
};

export function FaultlineWorkspace({
  initialIncidents,
  backendMode,
  backendConfigured,
  initialUser
}: FaultlineWorkspaceProps) {
  const [incidents, setIncidents] = useState<Incident[]>(initialIncidents);
  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialIncidents[0]?.slug ?? ""
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("replay");
  const [currentSeconds, setCurrentSeconds] = useState<number>(
    initialIncidents[0]?.events[2]?.offset_seconds ?? 255
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(2);
  const [selectedServiceKey, setSelectedServiceKey] = useState<string | null>(null);
  const [csrfToken, setCsrfToken] = useState<string>("");
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);

  const activeIncident = useMemo(
    () =>
      incidents.find((item) => item.slug === selectedSlug) ??
      incidents[0],
    [incidents, selectedSlug]
  );

  const maxSeconds = useMemo(() => {
    if (!activeIncident || activeIncident.events.length === 0) return 600;
    return Math.max(
      60,
      ...activeIncident.events.map((e) => e.offset_seconds),
      activeIncident.metrics.ttm_seconds
    );
  }, [activeIncident]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/csrf", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { csrfToken?: string }) => {
        if (!cancelled && data.csrfToken) {
          setCsrfToken(data.csrfToken);
        }
      })
      .catch(() => {
        // Ignore transient CSRF fetch failures until next action
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const tickSeconds = Math.max(15, Math.round((maxSeconds / 28) * speed));
    const interval = window.setInterval(() => {
      setCurrentSeconds((prev) => {
        if (prev >= maxSeconds) {
          setIsPlaying(false);
          return maxSeconds;
        }
        return Math.min(maxSeconds, prev + tickSeconds);
      });
    }, 650);
    return () => window.clearInterval(interval);
  }, [isPlaying, maxSeconds, speed]);

  const nodeStates = useMemo(() => {
    if (!activeIncident) return new Map();
    return computeServiceStatesAtTime(
      activeIncident.nodes.map((n) => n.node_key),
      activeIncident.events,
      currentSeconds
    );
  }, [activeIncident, currentSeconds]);

  const activeEvent = useMemo(() => {
    if (!activeIncident) return null;
    let latest = null;
    for (const ev of activeIncident.events) {
      if (ev.offset_seconds <= currentSeconds) latest = ev;
    }
    return latest;
  }, [activeIncident, currentSeconds]);

  const activeFailingCount = useMemo(() => {
    let count = 0;
    for (const st of nodeStates.values()) {
      if (st === "failing" || st === "degraded") count += 1;
    }
    return count;
  }, [nodeStates]);

  function handleSelectIncident(slug: string) {
    const next = incidents.find((i) => i.slug === slug);
    setSelectedSlug(slug);
    setIsPlaying(false);
    setSelectedServiceKey(null);
    setCurrentSeconds(next?.events[2]?.offset_seconds ?? 0);
  }

  function handleStepPrev() {
    if (!activeIncident) return;
    setIsPlaying(false);
    const prevEvents = activeIncident.events.filter(
      (e) => e.offset_seconds < currentSeconds
    );
    const target = prevEvents[prevEvents.length - 1];
    setCurrentSeconds(target ? target.offset_seconds : 0);
  }

  function handleStepNext() {
    if (!activeIncident) return;
    setIsPlaying(false);
    const next = activeIncident.events.find(
      (e) => e.offset_seconds > currentSeconds
    );
    setCurrentSeconds(next ? next.offset_seconds : maxSeconds);
  }

  function handleOpenDraftInReplay(draftIncident: Incident) {
    setIncidents((prev) => [
      draftIncident,
      ...prev.filter((item) => item.slug !== draftIncident.slug)
    ]);
    setSelectedSlug(draftIncident.slug);
    setSelectedServiceKey(null);
    setCurrentSeconds(draftIncident.events[1]?.offset_seconds ?? 0);
    setIsPlaying(false);
    setActiveTab("replay");
  }

  function handleExportMarkdown() {
    if (!activeIncident) return;
    const markdown = buildCoeMarkdown(activeIncident);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeIncident.slug}-coe.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleSignOut() {
    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken }
      });
    } finally {
      setUser(null);
      window.location.reload();
    }
  }

  if (!activeIncident) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#090D16]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        backendMode={backendMode}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Scenario Bar */}
        <section className="rounded-xl border border-slate-800 bg-[#101726] p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    SEVERITY_BADGE[activeIncident.severity] ?? ""
                  }`}
                >
                  {activeIncident.severity}
                </span>
                <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] uppercase text-slate-300">
                  {activeIncident.status}
                </span>
                <h1 className="text-base font-semibold text-white sm:text-lg">
                  {activeIncident.title}
                </h1>
              </div>
              <p className="max-w-3xl text-xs leading-relaxed text-slate-400">
                {activeIncident.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="incident-select" className="sr-only">
                Select incident scenario
              </label>
              <select
                id="incident-select"
                value={activeIncident.slug}
                onChange={(e) => handleSelectIncident(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-xs font-medium text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {incidents.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.severity} · {item.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export COE</span>
              </button>

              {!activeIncident.id.startsWith("draft-") && (
                <Link
                  href={`/share/${activeIncident.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20"
                >
                  <span>COE Report</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </section>

        {activeTab === "replay" && (
          <>
            <MetricsStrip
              metrics={activeIncident.metrics}
              activeFailingCount={activeFailingCount}
              totalNodes={activeIncident.nodes.length}
            />

            <PlaybackControls
              events={activeIncident.events}
              currentSeconds={currentSeconds}
              maxSeconds={maxSeconds}
              isPlaying={isPlaying}
              speed={speed}
              onTogglePlay={() => {
                if (currentSeconds >= maxSeconds) setCurrentSeconds(0);
                setIsPlaying((p) => !p);
              }}
              onReset={() => {
                setIsPlaying(false);
                setCurrentSeconds(0);
              }}
              onStepPrev={handleStepPrev}
              onStepNext={handleStepNext}
              onSeek={(sec) => {
                setIsPlaying(false);
                setCurrentSeconds(sec);
              }}
              onChangeSpeed={setSpeed}
            />

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <TopologyCanvas
                  nodes={activeIncident.nodes}
                  edges={activeIncident.edges}
                  nodeStates={nodeStates}
                  activeServiceKey={activeEvent?.service_key ?? null}
                  selectedServiceKey={selectedServiceKey}
                  rootCauseNodeKey={activeIncident.root_cause_node_key}
                  onSelectService={setSelectedServiceKey}
                />

                <div className="rounded-xl border border-slate-800 bg-[#101726] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-300">
                    <ShieldAlert className="h-4 w-4" />
                    <span>Verified Root Cause Analysis</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {activeIncident.root_cause}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5">
                <TimelineFeed
                  events={activeIncident.events}
                  currentSeconds={currentSeconds}
                  selectedServiceKey={selectedServiceKey}
                  onJumpToEvent={(sec) => {
                    setIsPlaying(false);
                    setCurrentSeconds(sec);
                  }}
                />
              </div>
            </div>
          </>
        )}

        {activeTab === "ingest" && (
          <LogIngestStudio
            csrfToken={csrfToken}
            backendMode={backendMode}
            user={user}
            onOpenDraftInReplay={handleOpenDraftInReplay}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeTab === "gameday" && (
          <GameDayRunner
            key={activeIncident.id}
            incident={activeIncident}
            csrfToken={csrfToken}
          />
        )}

        {activeTab === "architecture" && <ArchitecturePanel />}
      </main>

      <AuthModal
        open={authModalOpen}
        backendConfigured={backendConfigured}
        csrfToken={csrfToken}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(signedInUser) => setUser(signedInUser)}
      />
    </div>
  );
}

