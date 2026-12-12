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
    <div className="flex flex-wrap items-center gap-3 border-t border-slate-800/70 bg-[#0A0F1A] px-4 py-3">
      {/* Compact Transport */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? "Pause replay" : "Play replay"}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-cyan-500 px-3 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{isPlaying ? "Pause" : "Replay"}</span>
        </button>
        <button
          type="button"
          onClick={onStepPrev}
          aria-label="Previous event"
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <SkipBack className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onStepNext}
          aria-label="Next event"
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onReset}
          aria-label="Reset replay to start"
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Inline Scrubber */}
      <div className="relative h-5 min-w-[160px] flex-1 select-none">
        <div className="absolute top-2 h-1 w-full rounded-full bg-slate-800" />
        <div
          className="absolute top-2 h-1 rounded-full bg-cyan-400 transition-all duration-150"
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
              className={`absolute top-1 h-3 w-1 -translate-x-1/2 rounded-full ${tickColor} opacity-80 transition hover:scale-125 hover:opacity-100`}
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
          className="absolute inset-0 h-5 w-full cursor-pointer opacity-0"
        />
      </div>

      {/* Time & Speed */}
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs text-slate-300 tabular-nums">
          {formatOffsetClock(currentSeconds)}
          <span className="text-slate-600"> / {formatOffsetClock(maxSeconds)}</span>
        </span>
        <div className="flex items-center rounded-md border border-slate-800 bg-[#0D1320] p-0.5">
          {[1, 2, 4].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChangeSpeed(s)}
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition ${
                speed === s ? "bg-slate-800 text-cyan-300" : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
