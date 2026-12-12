"use client";

import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { formatOffsetClock } from "@/lib/format";
import type { TimelineEvent } from "@/types/incident";

interface PlaybackControlsProps {
  events: TimelineEvent[];
  currentSeconds: number;
  maxSeconds: number;
  isPlaying: boolean;
  speed: number;
  onTogglePlay: () => void;
  onReset: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onSeek: (seconds: number) => void;
  onChangeSpeed: (speed: number) => void;
}

export function PlaybackControls({
  events,
  currentSeconds,
  maxSeconds,
  isPlaying,
  speed,
  onTogglePlay,
  onReset,
  onStepPrev,
  onStepNext,
  onSeek,
  onChangeSpeed
}: PlaybackControlsProps) {
  const safeMax = Math.max(1, maxSeconds);
  const progressPct = Math.min(100, Math.max(0, (currentSeconds / safeMax) * 100));

  return (
    <div className="rounded-xl border border-slate-800 bg-[#101726] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset replay to start"
            className="rounded-lg border border-slate-700 bg-[#090D16] p-2 text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onStepPrev}
            aria-label="Previous event"
            className="rounded-lg border border-slate-700 bg-[#090D16] p-2 text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause replay" : "Play replay"}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? "Pause" : "Replay"}</span>
          </button>
          <button
            type="button"
            onClick={onStepNext}
            aria-label="Next event"
            className="rounded-lg border border-slate-700 bg-[#090D16] p-2 text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-md border border-slate-700 bg-[#090D16] px-2.5 py-1 font-mono text-xs text-cyan-300 tabular-nums">
            {formatOffsetClock(currentSeconds)} / {formatOffsetClock(maxSeconds)}
          </div>
          <div className="flex items-center rounded-lg border border-slate-800 bg-[#090D16] p-0.5">
            {[1, 2, 4].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChangeSpeed(s)}
                className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition ${
                  speed === s
                    ? "bg-slate-800 text-cyan-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Scrub Track with Event Ticks */}
      <div className="mt-4">
        <div className="relative h-6 select-none">
          <div className="absolute top-2.5 h-1.5 w-full rounded-full bg-slate-800" />
          <div
            className="absolute top-2.5 h-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-400 transition-all duration-150"
            style={{ width: `${progressPct}%` }}
          />
          {events.map((ev, idx) => {
            const leftPct = Math.min(99, Math.max(1, (ev.offset_seconds / safeMax) * 100));
            const tickColor =
              ev.service_state === "failing"
                ? "bg-rose-400"
                : ev.service_state === "degraded"
                ? "bg-amber-400"
                : ev.service_state === "recovering"
                ? "bg-cyan-400"
                : "bg-emerald-400";
            return (
              <button
                key={`${ev.offset_seconds}-${ev.service_key}-${idx}`}
                type="button"
                title={`${formatOffsetClock(ev.offset_seconds)} · ${ev.title}`}
                onClick={() => onSeek(ev.offset_seconds)}
                style={{ left: `${leftPct}%` }}
                className={`absolute top-1.5 h-3.5 w-1.5 -translate-x-1/2 rounded-full ${tickColor} opacity-85 transition hover:scale-125 hover:opacity-100`}
              />
            );
          })}
          <input
            type="range"
            aria-label="Timeline scrubber"
            min={0}
            max={safeMax}
            value={Math.min(currentSeconds, safeMax)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="absolute inset-0 h-6 w-full cursor-pointer opacity-0"
          />
        </div>
      </div>
    </div>
  );
}

