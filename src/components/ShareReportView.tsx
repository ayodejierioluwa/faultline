"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { MetricsStrip } from "@/components/MetricsStrip";
import { PlaybackControls } from "@/components/PlaybackControls";
import { TimelineFeed } from "@/components/TimelineFeed";
import { TopologyCanvas } from "@/components/TopologyCanvas";
import { buildCoeMarkdown, computeServiceStatesAtTime } from "@/lib/format";
import type { Incident } from "@/types/incident";

interface ShareReportViewProps {
  incident: Incident;
}

export function ShareReportView({ incident }: ShareReportViewProps) {
  const maxSeconds = useMemo(
    () =>
      Math.max(
        60,
        ...incident.events.map((e) => e.offset_seconds),
        incident.metrics.ttm_seconds
      ),
    [incident]
  );

  const [currentSeconds, setCurrentSeconds] = useState(
    incident.events[2]?.offset_seconds ?? maxSeconds
  );
  const [selectedServiceKey, setSelectedServiceKey] = useState<string | null>(
    null
  );

  const nodeStates = useMemo(
    () =>
      computeServiceStatesAtTime(
        incident.nodes.map((n) => n.node_key),
        incident.events,
        currentSeconds
      ),
    [incident, currentSeconds]
  );

  const activeEvent = useMemo(() => {
    let latest = null;
    for (const ev of incident.events) {
      if (ev.offset_seconds <= currentSeconds) latest = ev;
    }
    return latest;
  }, [incident, currentSeconds]);

  let failingCount = 0;
  for (const st of nodeStates.values()) {
    if (st === "failing" || st === "degraded") failingCount += 1;
  }

  function handleDownload() {
    const md = buildCoeMarkdown(incident);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${incident.slug}-coe.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E0] pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57564F] transition hover:text-[#111110]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Faultline</span>
          </Link>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#111110] shadow-[0_1px_2px_rgba(17,17,16,0.03)] hover:bg-[#FAFAF8]"
          >
            <Download className="h-3.5 w-3.5 text-[#57564F]" />
            <span>Download COE Markdown</span>
          </button>
        </div>

        <MetricsStrip
          title={incident.title}
          severity={incident.severity}
          summary={incident.summary}
          metrics={incident.metrics}
          activeImpactedCount={failingCount}
          totalNodes={incident.nodes.length}
        />

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <TopologyCanvas
              nodes={incident.nodes}
              edges={incident.edges}
              nodeStates={nodeStates}
              activeServiceKey={activeEvent?.service_key ?? null}
              selectedServiceKey={selectedServiceKey}
              rootCauseNodeKey={incident.root_cause_node_key}
              onSelectService={setSelectedServiceKey}
              footer={
                <PlaybackControls
                  nodes={incident.nodes}
                  events={incident.events}
                  currentSeconds={currentSeconds}
                  maxSeconds={maxSeconds}
                  isPlaying={false}
                  speed={1}
                  onTogglePlay={() => {}}
                  onReset={() => setCurrentSeconds(0)}
                  onStepPrev={() => {
                    const prev = incident.events.filter((e) => e.offset_seconds < currentSeconds);
                    setCurrentSeconds(prev[prev.length - 1]?.offset_seconds ?? 0);
                  }}
                  onStepNext={() => {
                    const next = incident.events.find((e) => e.offset_seconds > currentSeconds);
                    setCurrentSeconds(next?.offset_seconds ?? maxSeconds);
                  }}
                  onSeek={setCurrentSeconds}
                  onChangeSpeed={() => {}}
                />
              }
            />
            <div className="rounded-xl border border-[#E5E5E0] bg-white px-4 py-3 text-xs shadow-[0_1px_2px_rgba(17,17,16,0.03)]">
              <div className="font-semibold text-[#111110]">Root Cause</div>
              <p className="mt-1 leading-relaxed text-[#57564F]">
                {incident.root_cause}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5">
            <TimelineFeed
              events={incident.events}
              currentSeconds={currentSeconds}
              selectedServiceKey={selectedServiceKey}
              onJumpToEvent={setCurrentSeconds}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
