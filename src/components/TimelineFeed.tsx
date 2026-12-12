"use client";

import { formatOffsetClock } from "@/lib/format";
import type { ServiceState, TimelineEvent } from "@/types/incident";

interface TimelineFeedProps {
  events: TimelineEvent[];
  currentSeconds: number;
  selectedServiceKey: string | null;
  onJumpToEvent: (offsetSeconds: number) => void;
}

const STATE_DOT: Record<ServiceState, string> = {
  healthy: "bg-emerald-400",
  degraded: "bg-amber-400",
  failing: "bg-rose-400",
  recovering: "bg-cyan-400"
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

  let activeIdx = -1;
  filtered.forEach((ev, idx) => {
    if (ev.offset_seconds <= currentSeconds) activeIdx = idx;
  });

  const activeEvent = activeIdx >= 0 ? filtered[activeIdx] : filtered[0] ?? null;

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Focused Spotlight Card for Current Moment */}
      {activeEvent && (
        <div className="rounded-2xl border border-slate-800/90 bg-[#0D1320] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-cyan-300 tabular-nums">
              <span
                className={`h-2 w-2 rounded-full ${STATE_DOT[activeEvent.service_state]}`}
              />
              {formatOffsetClock(activeEvent.offset_seconds)} · {activeEvent.service_key}
            </span>
            {activeEvent.metric_label && activeEvent.metric_value && (
              <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                {activeEvent.metric_label}:{" "}
                <strong className="text-white">{activeEvent.metric_value}</strong>
              </span>
            )}
          </div>
          <h2 className="mt-2 text-sm font-semibold text-white">
            {activeEvent.title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {activeEvent.detail}
          </p>
        </div>
      )}

      {/* Quiet Borderless Scannable Timeline List */}
      <div className="flex-1 rounded-2xl border border-slate-800/70 bg-[#0D1320]/60 p-2">
        <div className="max-h-[250px] space-y-0.5 overflow-y-auto pr-1">
          {filtered.map((ev, idx) => {
            const isReached = ev.offset_seconds <= currentSeconds;
            const isCurrent = idx === activeIdx;

            return (
              <button
                key={`${ev.offset_seconds}-${ev.service_key}-${idx}`}
                type="button"
                onClick={() => onJumpToEvent(ev.offset_seconds)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                  isCurrent
                    ? "bg-slate-800/90 text-white"
                    : isReached
                    ? "text-slate-300 hover:bg-slate-800/40"
                    : "text-slate-500 opacity-60 hover:bg-slate-800/30 hover:opacity-95"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATE_DOT[ev.service_state]}`}
                />
                <span className="w-14 shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                  {formatOffsetClock(ev.offset_seconds)}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-medium">
                  {ev.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
