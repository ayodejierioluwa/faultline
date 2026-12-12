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
  healthy: "bg-emerald-500",
  degraded: "bg-amber-500",
  failing: "bg-red-500",
  recovering: "bg-blue-500"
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
      {/* Focused Spotlight Card for Current Frame */}
      {activeEvent && (
        <div className="rounded-xl border border-[#E5E5E0] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,16,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#57564F] tabular-nums">
              <span
                className={`h-2 w-2 rounded-full ${STATE_DOT[activeEvent.service_state]}`}
              />
              <span className="text-[#111110]">
                {formatOffsetClock(activeEvent.offset_seconds)}
              </span>
              <span>·</span>
              <span>{activeEvent.service_key}</span>
            </span>
            {activeEvent.metric_label && activeEvent.metric_value && (
              <span className="rounded border border-[#E5E5E0] bg-[#F7F7F4] px-2 py-0.5 font-mono text-[11px] text-[#57564F] tabular-nums">
                {activeEvent.metric_label}:{" "}
                <strong className="font-semibold text-[#111110]">
                  {activeEvent.metric_value}
                </strong>
              </span>
            )}
          </div>
          <h2 className="mt-2.5 text-sm font-semibold tracking-[-0.01em] text-[#111110]">
            {activeEvent.title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#57564F]">
            {activeEvent.detail}
          </p>
        </div>
      )}

      {/* Editorial Vertical Timeline Rail */}
      <div className="flex-1 rounded-xl border border-[#E5E5E0] bg-white/80 p-2">
        <div className="max-h-[268px] space-y-0.5 overflow-y-auto pr-1">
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
                    ? "bg-[#F1F1EC] text-[#111110]"
                    : isReached
                    ? "text-[#111110] hover:bg-[#F7F7F4]"
                    : "text-[#8A8980] opacity-70 hover:bg-[#F7F7F4] hover:opacity-100"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATE_DOT[ev.service_state]}`}
                />
                <span className="w-14 shrink-0 font-mono text-[11px] text-[#57564F] tabular-nums">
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
