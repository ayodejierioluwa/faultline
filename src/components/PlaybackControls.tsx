"use client";

import { useMemo } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { computeServiceStatesAtTime, formatOffsetClock } from "@/lib/format";
import type { ServiceNode, TimelineEvent } from "@/types/incident";

interface PlaybackControlsProps {
  nodes: ServiceNode[];
  events: TimelineEvent[];
  comparisonEvents?: TimelineEvent[];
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

const WAVE_BINS = 28;

function sampleIntensityBins(
  nodes: ServiceNode[],
  events: TimelineEvent[],
  safeMax: number
) {
  const nodeKeys = nodes.map((n) => n.node_key);
  const total = Math.max(1, nodeKeys.length);
  return Array.from({ length: WAVE_BINS }, (_, i) => {
    const sampleTime = ((i + 0.5) / WAVE_BINS) * safeMax;
    const states = computeServiceStatesAtTime(nodeKeys, events, sampleTime);
    let impacted = 0;
    let hasFailing = false;
    for (const st of states.values()) {
      if (st === "failing") {
        impacted += 1;
        hasFailing = true;
      } else if (st === "degraded") {
        impacted += 0.65;
      } else if (st === "recovering") {
        impacted += 0.35;
      }
    }
    const heightPct = Math.max(
      18,
      Math.min(100, Math.round((impacted / total) * 115))
    );
    return { sampleTime, heightPct, hasFailing };
  });
}

export function PlaybackControls({
  nodes,
  events,
  comparisonEvents,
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

  const primaryBins = useMemo(
    () => sampleIntensityBins(nodes, events, safeMax),
    [nodes, events, safeMax]
  );

  const baselineBins = useMemo(
    () =>
      comparisonEvents
        ? sampleIntensityBins(nodes, comparisonEvents, safeMax)
        : null,
    [nodes, comparisonEvents, safeMax]
  );

  return (
    <div className="border-t border-[#E5E5E0] bg-[#FAFAF8] px-4 py-3">
      {/* Impact Intensity Waveform Scrubber (layered actual vs simulated when Guardrail is active) */}
      <div className="relative mb-2.5 h-8 select-none">
        <div className="flex h-6 items-end gap-[3px]">
          {primaryBins.map((bar, idx) => {
            const passed = bar.sampleTime <= currentSeconds;
            const ghostBar = baselineBins?.[idx];
            return (
              <div
                key={idx}
                className="relative flex h-full flex-1 items-end"
              >
                {ghostBar && (
                  <div
                    className="absolute inset-x-0 bottom-0 rounded-t-[2px] bg-red-200/80"
                    style={{ height: `${ghostBar.heightPct}%` }}
                  />
                )}
                <div
                  className={`relative z-10 w-full rounded-t-[2px] transition-colors ${
                    baselineBins
                      ? passed
                        ? "bg-emerald-600"
                        : "bg-emerald-300"
                      : passed
                      ? bar.hasFailing
                        ? "bg-red-500"
                        : "bg-[#111110]"
                      : "bg-[#E2E2DA]"
                  }`}
                  style={{ height: `${bar.heightPct}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-1 h-[2px] w-full rounded-full bg-[#E5E5E0]">
          <div
            className={`h-[2px] rounded-full transition-all duration-150 ${
              baselineBins ? "bg-emerald-600" : "bg-[#111110]"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <input
          type="range"
          aria-label="Timeline scrubber"
          min={0}
          max={safeMax}
          value={Math.min(currentSeconds, safeMax)}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="absolute inset-0 h-8 w-full cursor-pointer opacity-0"
        />
      </div>

      {/* Tactile Transport Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause replay" : "Play replay"}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#111110] px-3 text-xs font-medium text-white transition hover:bg-[#2A2A27]"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? "Pause" : "Replay"}</span>
          </button>
          <button
            type="button"
            onClick={onStepPrev}
            aria-label="Previous event"
            title="Previous event (←)"
            className="rounded-md p-1.5 text-[#57564F] transition hover:bg-[#ECECE6] hover:text-[#111110]"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onStepNext}
            aria-label="Next event"
            title="Next event (→)"
            className="rounded-md p-1.5 text-[#57564F] transition hover:bg-[#ECECE6] hover:text-[#111110]"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset replay to start"
            title="Reset to start"
            className="rounded-md p-1.5 text-[#57564F] transition hover:bg-[#ECECE6] hover:text-[#111110]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <span className="ml-1 hidden font-mono text-[10px] text-[#8A8980] sm:inline">
            Space · ← →
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs text-[#111110] tabular-nums">
            {formatOffsetClock(currentSeconds)}
            <span className="text-[#8A8980]"> / {formatOffsetClock(maxSeconds)}</span>
          </span>
          <div className="flex items-center rounded-md border border-[#E2E2DC] bg-white p-0.5">
            {[1, 2, 4].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChangeSpeed(s)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium transition ${
                  speed === s
                    ? "bg-[#111110] text-white"
                    : "text-[#57564F] hover:text-[#111110]"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
