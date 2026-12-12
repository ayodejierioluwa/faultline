"use client";

import { formatOffsetClock } from "@/lib/format";
import type { EventType, TimelineEvent } from "@/types/incident";

interface TimelineFeedProps {
  events: TimelineEvent[];
  currentSeconds: number;
  selectedServiceKey: string | null;
  onJumpToEvent: (offsetSeconds: number) => void;
}

const EVENT_BADGE_STYLES: Record<EventType, string> = {
  alert: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  symptom: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  action: "border-slate-600 bg-slate-800 text-slate-300",
  decision: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  mitigation: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
  recovery: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
};

export function TimelineFeed({
  events,
  currentSeconds,
  selectedServiceKey,
  onJumpToEvent
}: TimelineFeedProps) {
  const filtered = selectedServiceKey
    ? events.filter((ev) => ev.service_key === selectedServiceKey)
    : events;

  // Determine the latest event that has occurred at or before currentSeconds
  let latestActiveIdx = -1;
  filtered.forEach((ev, idx) => {
    if (ev.offset_seconds <= currentSeconds) latestActiveIdx = idx;
  });

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#101726] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">
            War-Room &amp; Telemetry Stream
          </h2>
          <p className="text-xs text-slate-400">
            {selectedServiceKey
              ? `Filtered to ${selectedServiceKey} (${filtered.length} events)`
              : `${filtered.length} chronological events`}
          </p>
        </div>
      </div>

      <div className="max-h-[410px] space-y-2.5 overflow-y-auto pr-1">
        {filtered.map((ev, idx) => {
          const isReached = ev.offset_seconds <= currentSeconds;
          const isCurrent = idx === latestActiveIdx;

          return (
            <button
              key={`${ev.offset_seconds}-${ev.service_key}-${idx}`}
              type="button"
              onClick={() => onJumpToEvent(ev.offset_seconds)}
              className={`w-full rounded-lg border p-3 text-left transition ${
                isCurrent
                  ? "border-cyan-500/70 bg-cyan-500/10 shadow-sm"
                  : isReached
                  ? "border-slate-700/80 bg-[#090D16]"
                  : "border-slate-800/70 bg-[#090D16]/50 opacity-55 hover:opacity-90"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                    {formatOffsetClock(ev.offset_seconds)}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      EVENT_BADGE_STYLES[ev.event_type]
                    }`}
                  >
                    {ev.event_type}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {ev.service_key}
                  </span>
                </div>
                {ev.metric_label && ev.metric_value && (
                  <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-200 tabular-nums">
                    {ev.metric_label}: {ev.metric_value}
                  </span>
                )}
              </div>

              <h3 className="mt-1.5 text-xs font-semibold text-slate-100">
                {ev.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {ev.detail}
              </p>
              <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                actor: @{ev.actor}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

