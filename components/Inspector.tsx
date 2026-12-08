"use client";

import { useState } from "react";
import { formatClock } from "./Timeline";
import {
  PLAYER_COLORS,
  PLAYER_SLOTS,
  PlayerSlot,
  ROUND_DURATION,
  StratElement,
  UTILITY_LABELS,
} from "@/lib/types";

type Props = {
  element: StratElement;
  players: Record<PlayerSlot, string>;
  onChange: (el: StratElement) => void;
  onDelete: () => void;
  onSetFrom: () => void;
  settingFrom: boolean;
};

export default function Inspector({ element: el, players, onChange, onDelete, onSetFrom, settingFrom }: Props) {
  const title = el.kind === "path" ? "Chemin" : UTILITY_LABELS[el.kind];

  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">{title}</h3>
        <button onClick={onDelete} className="rounded bg-red-900/60 px-2 py-1 text-xs hover:bg-red-800">
          Supprimer
        </button>
      </div>

      <Field label="Nom (ex : Smoke CT, Rush B)">
        <input
          className="input"
          value={el.label ?? ""}
          onChange={(e) => onChange({ ...el, label: e.target.value })}
        />
      </Field>

      <Field label="Joueur">
        <div className="flex gap-1">
          {PLAYER_SLOTS.map((s) => (
            <button
              key={s}
              title={players[s]}
              onClick={() => onChange({ ...el, player: s })}
              className={`h-8 flex-1 rounded text-xs font-bold text-zinc-950 ${el.player === s ? "ring-2 ring-white" : "opacity-50"}`}
              style={{ background: PLAYER_COLORS[s] }}
            >
              {s}
            </button>
          ))}
        </div>
      </Field>

      {el.kind === "path" ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Départ (horloge)">
              <ClockInput value={el.startTime} onChange={(t) => onChange({ ...el, startTime: Math.min(t, el.endTime) })} />
            </Field>
            <Field label="Arrivée (horloge)">
              <ClockInput value={el.endTime} onChange={(t) => onChange({ ...el, endTime: Math.max(t, el.startTime) })} />
            </Field>
          </div>
          <Field label="Style">
            <div className="flex gap-1">
              {(["rush", "walk"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => onChange({ ...el, style: s })}
                  className={`flex-1 rounded px-2 py-1 ${el.style === s ? "bg-zinc-600" : "bg-zinc-800"}`}
                >
                  {s === "rush" ? "Rush (plein)" : "Marche (pointillé)"}
                </button>
              ))}
            </div>
          </Field>
        </>
      ) : (
        <>
          <Field label="Lancée à (horloge)">
            <ClockInput value={el.time} onChange={(t) => onChange({ ...el, time: t })} />
          </Field>
          <Field label="Position de lancer">
            <div className="flex gap-1">
              <button
                onClick={onSetFrom}
                className={`flex-1 rounded px-2 py-1 ${settingFrom ? "bg-emerald-700" : "bg-zinc-800 hover:bg-zinc-700"}`}
              >
                {settingFrom ? "Clique sur la map…" : el.from ? "Déplacer" : "Placer sur la map"}
              </button>
              {el.from && (
                <button
                  onClick={() => onChange({ ...el, from: undefined })}
                  className="rounded bg-zinc-800 px-2 py-1 hover:bg-zinc-700"
                >
                  Retirer
                </button>
              )}
            </div>
          </Field>
          <Field label="Lineup (lien image, vidéo ou YouTube)">
            <input
              className="input"
              placeholder="https://…"
              value={el.lineupUrl ?? ""}
              onChange={(e) => onChange({ ...el, lineupUrl: e.target.value })}
            />
          </Field>
          {el.lineupUrl && <LineupPreview url={el.lineupUrl} />}
        </>
      )}

      <Field label="Note">
        <textarea
          className="input min-h-20"
          placeholder="Ex : jump-throw, viser l'antenne…"
          value={el.note ?? ""}
          onChange={(e) => onChange({ ...el, note: e.target.value })}
        />
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-zinc-400">{label}</span>
      {children}
    </label>
  );
}

// Saisie du temps façon horloge CS : "1:40" = 15 s après le début du round
function ClockInput({ value, onChange }: { value: number; onChange: (secondsFromStart: number) => void }) {
  // draft = texte en cours de saisie (null = on affiche la valeur enregistrée)
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const m = draft.trim().match(/^(\d+):(\d{1,2})$|^(\d+)$/);
    setDraft(null);
    if (!m) return;
    const left = m[3] !== undefined ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
    onChange(Math.min(ROUND_DURATION, Math.max(0, ROUND_DURATION - left)));
  }

  return (
    <input
      className="input font-mono"
      value={draft ?? formatClock(value)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && commit()}
    />
  );
}

function LineupPreview({ url }: { url: string }) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) {
    return (
      <iframe
        className="aspect-video w-full rounded"
        src={`https://www.youtube-nocookie.com/embed/${yt[1]}`}
        allowFullScreen
      />
    );
  }
  if (/\.(mp4|webm)(\?|$)/i.test(url)) {
    return <video className="w-full rounded" src={url} controls loop muted />;
  }
  if (/\.(png|jpe?g|gif|webp)(\?|$)/i.test(url)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="w-full rounded" src={url} alt="Lineup" />;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="text-emerald-400 underline">
      Ouvrir le lineup
    </a>
  );
}
