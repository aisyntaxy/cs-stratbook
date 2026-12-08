"use client";

import { useEffect, useRef } from "react";
import { ELEMENT_ICONS, IconPause, IconPlay } from "./icons";
import {
  PLAYER_COLORS,
  spawnName,
  PLAYER_SLOTS,
  PlayerSlot,
  ROUND_DURATION,
  StratElement,
  ELEMENT_LABELS,
  elementColor,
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
  selectedIds: string[];
  onPreviewTime: (t: number | null) => void;
  onPlaying: (p: boolean) => void;
  onSelect: (id: string) => void;
};

export default function Timeline(props: Props) {
  const { elements, players, previewTime, playing, selectedIds } = props;
  const raf = useRef<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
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

  const lastTime = Math.max(20, ...elements.map((el) => (el.kind === "path" ? el.endTime : el.time + 5)));
  const scrubMax = Math.min(ROUND_DURATION, Math.ceil(lastTime / 5) * 5);
  const pos = (t: number) => `${(Math.min(scrubMax, Math.max(0, t)) / scrubMax) * 100}%`;

  // Déplacement du curseur : position de la souris → temps (pas de 0,5 s)
  function seek(clientX: number) {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    props.onPlaying(false);
    props.onPreviewTime(Math.round(ratio * scrubMax * 2) / 2);
  }

  // Graduations toutes les 5 s (ou 10 s si la timeline est longue)
  const step = scrubMax > 60 ? 10 : 5;
  const ticks = Array.from({ length: Math.floor(scrubMax / step) + 1 }, (_, i) => i * step);

  return (
    <div className="rounded-2xl border border-line bg-panel/90 p-4 shadow-xl shadow-black/20">
      <div className="mb-3 flex items-center gap-3">
        <button
          onClick={() => {
            if (previewTime === null || previewTime >= scrubMax) props.onPreviewTime(0);
            props.onPlaying(!playing);
          }}
          className="flex h-9 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-ground shadow-lg shadow-accent/20 hover:brightness-110"
        >
          {playing ? <IconPause className="h-3.5 w-3.5" /> : <IconPlay className="h-3.5 w-3.5" />}
          {playing ? "Pause" : "Jouer le round"}
        </button>
        <button
          onClick={() => {
            props.onPlaying(false);
            props.onPreviewTime(null);
          }}
          className={`h-9 rounded-xl border px-3 text-sm ${
            previewTime === null ? "border-line-strong bg-raised text-ink" : "border-line text-muted hover:text-ink"
          }`}
        >
          Tout afficher
        </button>
        <div className="flex-1" />
        <div className="flex items-baseline gap-2">
          <span className="label">Horloge</span>
          <span
            className={`font-mono text-2xl tabular-nums ${previewTime === null ? "text-line-strong" : "text-ink"}`}
          >
            {previewTime === null ? "-:--" : formatClock(previewTime)}
          </span>
        </div>
      </div>

      {/* Règle + curseur déplaçable (clic n'importe où sur la règle, ou glisser la poignée) */}
      <div className="flex items-center gap-2">
        <div className="w-24 shrink-0" />
        <div
          ref={trackRef}
          className="relative h-9 flex-1 cursor-ew-resize touch-none select-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragging.current = true;
            seek(e.clientX);
          }}
          onPointerMove={(e) => dragging.current && seek(e.clientX)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* Rail du curseur (partie parcourue en couleur) */}
          <div className="absolute inset-x-0 top-3 h-1.5 -translate-y-1/2 rounded-full bg-ground">
            <div
              className={`h-full rounded-full ${previewTime === null ? "bg-line-strong" : "bg-accent"}`}
              style={{ width: pos(previewTime ?? 0) }}
            />
          </div>
          {ticks.map((t) => (
            <div key={t} className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: pos(t) }}>
              <span className="h-1.5 w-px bg-line-strong" />
              <span className="font-mono text-[9px] text-muted">{formatClock(t)}</span>
            </div>
          ))}
          {/* Point à faire glisser ; ← → pour avancer / reculer d'1 s */}
          <button
            type="button"
            aria-label="Curseur du temps"
            title="Glisse pour remonter le temps (← → : 1 s)"
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              e.stopPropagation();
              props.onPlaying(false);
              const t = (previewTime ?? 0) + (e.key === "ArrowRight" ? 1 : -1);
              props.onPreviewTime(Math.min(scrubMax, Math.max(0, t)));
            }}
            className={`absolute top-3 z-20 h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-[3px] border-white outline-none transition-transform hover:scale-125 active:scale-125 active:cursor-grabbing focus-visible:ring-4 focus-visible:ring-accent/40 ${
              previewTime === null ? "bg-line-strong shadow-md shadow-black/50" : "bg-accent shadow-[0_0_12px] shadow-accent"
            }`}
            style={{ left: pos(previewTime ?? 0) }}
          />
        </div>
      </div>

      <div className="relative space-y-1">
        {PLAYER_SLOTS.map((slot) => (
          <div key={slot} className="flex items-center gap-2">
            <div className="flex w-24 shrink-0 items-center gap-1.5 truncate text-xs">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: PLAYER_COLORS[slot] }} />
              <span className="truncate text-muted">{spawnName(players, slot)}</span>
            </div>
            <div className="relative h-7 flex-1 rounded-lg bg-ground">
              {elements
                .filter((el) => el.player === slot)
                .map((el) => {
                  const sel = selectedIds.includes(el.id);
                  if (el.kind === "path") {
                    const w = ((el.endTime - el.startTime) / scrubMax) * 100;
                    return (
                      <button
                        key={el.id}
                        title={`${el.style === "rush" ? "Rush" : "Déplacement"} ${formatClock(el.startTime)} → ${formatClock(el.endTime)}`}
                        onClick={() => props.onSelect(el.id)}
                        className={`absolute top-1.5 h-4 rounded-md ${sel ? "ring-2 ring-ink" : ""}`}
                        style={{
                          left: pos(el.startTime),
                          width: `${Math.max(1, w)}%`,
                          background: `${PLAYER_COLORS[slot]}${el.style === "rush" ? "bb" : "55"}`,
                        }}
                      />
                    );
                  }
                  const Icon = ELEMENT_ICONS[el.kind];
                  return (
                    <button
                      key={el.id}
                      title={`${ELEMENT_LABELS[el.kind]} ${el.label ?? ""} à ${formatClock(el.time)}`}
                      onClick={() => props.onSelect(el.id)}
                      className={`absolute top-0.5 z-10 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border-2 bg-panel ${
                        sel ? "scale-110 ring-2 ring-ink" : ""
                      }`}
                      style={{ left: pos(el.time), borderColor: PLAYER_COLORS[slot], color: elementColor(el) }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
        {/* Ligne du curseur à travers les spawns (grisée en mode « Tout afficher ») */}
        <div className="pointer-events-none absolute inset-y-0 left-[6.5rem] right-0">
          <div
            className={`absolute -top-1 bottom-0 w-0.5 -translate-x-1/2 ${
              previewTime === null ? "bg-line-strong" : "bg-accent shadow-[0_0_10px] shadow-accent"
            }`}
            style={{ left: pos(previewTime ?? 0) }}
          />
        </div>
      </div>
    </div>
  );
}
