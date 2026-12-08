"use client";

import { useEffect, useRef } from "react";
import {
  PLAYER_COLORS,
  PLAYER_SLOTS,
  PlayerSlot,
  ROUND_DURATION,
  StratElement,
  UTILITY_LABELS,
} from "@/lib/types";

export function formatClock(secondsFromStart: number) {
  const left = Math.max(0, Math.round(ROUND_DURATION - secondsFromStart));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

type Props = {
  elements: StratElement[];
  players: Record<PlayerSlot, string>;
  previewTime: number | null;
  playing: boolean;
  selectedId: string | null;
  onPreviewTime: (t: number | null) => void;
  onPlaying: (p: boolean) => void;
  onSelect: (id: string) => void;
};

export default function Timeline(props: Props) {
  const { elements, players, previewTime, playing, selectedId } = props;
  const raf = useRef<number | null>(null);
  const previewTimeRef = useRef(previewTime);
  useEffect(() => {
    previewTimeRef.current = previewTime;
  }, [previewTime]);

  // Lecture : avance le temps en temps réel
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      props.onPreviewTime(Math.min(ROUND_DURATION, (previewTimeRef.current ?? 0) + dt));
      if ((previewTimeRef.current ?? 0) >= ROUND_DURATION) props.onPlaying(false);
      else raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const lastTime = Math.max(
    20,
    ...elements.map((el) => (el.kind === "path" ? el.endTime : el.time + 5)),
  );
  const scrubMax = Math.min(ROUND_DURATION, Math.ceil(lastTime / 5) * 5);

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button
          className="rounded bg-emerald-600 px-3 py-1 text-sm font-semibold hover:bg-emerald-500"
          onClick={() => {
            if (previewTime === null || previewTime >= scrubMax) props.onPreviewTime(0);
            props.onPlaying(!playing);
          }}
        >
          {playing ? "⏸ Pause" : "▶ Jouer le round"}
        </button>
        <button
          className={`rounded px-3 py-1 text-sm ${previewTime === null ? "bg-zinc-700" : "bg-zinc-800 hover:bg-zinc-700"}`}
          onClick={() => {
            props.onPlaying(false);
            props.onPreviewTime(null);
          }}
        >
          Tout afficher
        </button>
        <input
          type="range"
          min={0}
          max={scrubMax}
          step={0.5}
          value={previewTime ?? 0}
          onChange={(e) => {
            props.onPlaying(false);
            props.onPreviewTime(Number(e.target.value));
          }}
          className="flex-1 accent-emerald-500"
        />
        <span className="w-20 text-right font-mono text-lg tabular-nums">
          {previewTime === null ? "—" : formatClock(previewTime)}
        </span>
      </div>

      <div className="space-y-1">
        {PLAYER_SLOTS.map((slot) => (
          <div key={slot} className="flex items-center gap-2">
            <div className="w-28 truncate text-xs" style={{ color: PLAYER_COLORS[slot] }}>
              {slot}. {players[slot]}
            </div>
            <div className="relative h-6 flex-1 rounded bg-zinc-900">
              {elements
                .filter((el) => el.player === slot)
                .map((el) => {
                  const sel = el.id === selectedId ? "ring-2 ring-white" : "";
                  if (el.kind === "path") {
                    const w = ((el.endTime - el.startTime) / scrubMax) * 100;
                    return (
                      <button
                        key={el.id}
                        title={`${el.style === "rush" ? "Rush" : "Déplacement"} ${formatClock(el.startTime)} → ${formatClock(el.endTime)}`}
                        onClick={() => props.onSelect(el.id)}
                        className={`absolute top-1 h-4 rounded-sm opacity-70 ${sel}`}
                        style={{
                          left: `${(el.startTime / scrubMax) * 100}%`,
                          width: `${Math.max(1, w)}%`,
                          background: PLAYER_COLORS[slot],
                        }}
                      />
                    );
                  }
                  return (
                    <button
                      key={el.id}
                      title={`${UTILITY_LABELS[el.kind]} ${el.label ?? ""} à ${formatClock(el.time)}`}
                      onClick={() => props.onSelect(el.id)}
                      className={`absolute top-0.5 z-10 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border border-zinc-950 text-[10px] font-bold text-zinc-950 ${sel}`}
                      style={{
                        left: `${(el.time / scrubMax) * 100}%`,
                        background: { smoke: "#d4d4d8", flash: "#fef08a", molotov: "#fb923c", he: "#f87171" }[el.kind],
                      }}
                    >
                      {UTILITY_LABELS[el.kind][0]}
                    </button>
                  );
                })}
              {previewTime !== null && (
                <div
                  className="pointer-events-none absolute top-0 h-full w-0.5 bg-emerald-400"
                  style={{ left: `${(previewTime / scrubMax) * 100}%` }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between pl-30 text-[10px] text-zinc-500">
        <span>{formatClock(0)}</span>
        <span>{formatClock(scrubMax / 2)}</span>
        <span>{formatClock(scrubMax)}</span>
      </div>
    </div>
  );
}
