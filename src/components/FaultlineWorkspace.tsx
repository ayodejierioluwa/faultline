"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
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
      incidents.find((item) => item.slug === selectedSlug) ?? incidents[0],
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

  const activeImpactedCount = useMemo(() => {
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
    <div className="flex min-h-screen flex-col bg-[#090D16]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        incidents={incidents}
        selectedSlug={activeIncident.slug}
        onSelectIncident={handleSelectIncident}
        canShareReport={!activeIncident.id.startsWith("draft-")}
        onExportMarkdown={handleExportMarkdown}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 sm:px-6">
        {activeTab === "replay" && (
          <>
            <MetricsStrip
              title={activeIncident.title}
              severity={activeIncident.severity}
              summary={activeIncident.summary}
              metrics={activeIncident.metrics}
              activeImpactedCount={activeImpactedCount}
              totalNodes={activeIncident.nodes.length}
            />

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <TopologyCanvas
                  nodes={activeIncident.nodes}
                  edges={activeIncident.edges}
                  nodeStates={nodeStates}
                  activeServiceKey={activeEvent?.service_key ?? null}
                  selectedServiceKey={selectedServiceKey}
                  rootCauseNodeKey={activeIncident.root_cause_node_key}
                  onSelectService={setSelectedServiceKey}
                  footer={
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
                  }
                />

                <details className="group rounded-xl border border-slate-800/70 bg-[#0D1320]/60 px-4 py-2.5 text-xs">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-slate-300 hover:text-white">
                    <span>Root Cause Analysis</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-500 transition group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 leading-relaxed text-slate-400">
                    {activeIncident.root_cause}
                  </p>
                </details>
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

      <footer className="border-t border-slate-800/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 text-[11px] text-slate-500 sm:px-6">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                backendMode === "amplify-postgres" ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {backendMode === "amplify-postgres"
              ? "AWS Amplify Gen 3 · Aurora Postgres 17"
              : "Local Preview Mode"}
          </span>

          <button
            type="button"
            onClick={() =>
              setActiveTab(activeTab === "architecture" ? "replay" : "architecture")
            }
            className="hover:text-slate-300"
          >
            {activeTab === "architecture"
              ? "Back to Replay"
              : "AWS Stack · $0/mo Basic Plan"}
          </button>
        </div>
      </footer>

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
