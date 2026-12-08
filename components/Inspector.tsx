"use client";

import { useState } from "react";
import ClipUploader from "./ClipUploader";
import { formatClock } from "./Timeline";
import { ELEMENT_ICONS, IconTrash } from "./icons";
import {
  ELEMENT_LABELS,
  PLAYER_COLORS,
  spawnName,
  PLAYER_SLOTS,
  PlayerSlot,
  ROUND_DURATION,
  StratElement,
  elementColor,
} from "@/lib/types";

type Props = {
  element: StratElement;
  players: Record<PlayerSlot, string>;
  onChange: (el: StratElement) => void;
  onDelete: () => void;
  onSetFrom: () => void;
  settingFrom: boolean;
  teamId: string;
  stratId: string;
};

export default function Inspector(props: Props) {
  const { element: el, players, onChange, onDelete, onSetFrom, settingFrom, teamId, stratId } = props;
  const title = ELEMENT_LABELS[el.kind];
  const Icon = ELEMENT_ICONS[el.kind];
  const color = elementColor(el);

  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-center gap-3">
        <span
          className="flex h-10 w-10 items-center justify-center rounded-xl border-2 bg-ground"
          style={{ borderColor: PLAYER_COLORS[el.player], color }}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-tight">{title}</h3>
          <p className="text-xs text-muted">{spawnName(players, el.player)}</p>
        </div>
        <button
          onClick={onDelete}
          title="Supprimer (Suppr)"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted hover:border-danger hover:text-danger"
        >
          <IconTrash className="h-4 w-4" />
        </button>
      </div>

      <Field label={el.kind === "player" ? "Nom (ex : Hold long, Entry)" : "Nom (ex : Smoke CT, Rush B)"}>
        <input className="input" value={el.label ?? ""} onChange={(e) => onChange({ ...el, label: e.target.value })} />
      </Field>

      <Field label="Spawn">
        <div className="grid grid-cols-5 gap-1">
          {PLAYER_SLOTS.map((s) => (
            <button
              key={s}
              title={spawnName(players, s)}
              onClick={() => onChange({ ...el, player: s })}
              className={`h-8 rounded-lg border text-sm font-bold transition ${
                el.player === s ? "bg-raised" : "border-line opacity-50 hover:opacity-100"
              }`}
              style={{ color: PLAYER_COLORS[s], borderColor: el.player === s ? PLAYER_COLORS[s] : undefined }}
            >
              {s}
            </button>
          ))}
        </div>
      </Field>

      {el.kind === "path" ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Départ">
              <ClockInput value={el.startTime} onChange={(t) => onChange({ ...el, startTime: Math.min(t, el.endTime) })} />
            </Field>
            <Field label="Arrivée">
              <ClockInput value={el.endTime} onChange={(t) => onChange({ ...el, endTime: Math.max(t, el.startTime) })} />
            </Field>
          </div>
          <Field label="Style">
            <Segmented
              value={el.style}
              options={[
                ["rush", "Rush"],
                ["walk", "Marche (shift)"],
              ]}
              onChange={(style) => onChange({ ...el, style })}
            />
          </Field>
        </>
      ) : el.kind === "player" ? (
        <Field label="En place à">
          <ClockInput value={el.time} onChange={(t) => onChange({ ...el, time: t })} />
        </Field>
      ) : (
        <>
          <Field label="Lancée à">
            <ClockInput value={el.time} onChange={(t) => onChange({ ...el, time: t })} />
          </Field>
          <Field label="Position de lancer">
            <div className="flex gap-1">
              <button
                onClick={onSetFrom}
                className={`flex-1 rounded-lg border px-2 py-1.5 text-sm ${
                  settingFrom ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink"
                }`}
              >
                {settingFrom ? "Clique sur la map…" : el.from ? "Déplacer" : "Placer sur la map"}
              </button>
              {el.from && (
                <button
                  onClick={() => onChange({ ...el, from: undefined })}
                  className="rounded-lg border border-line px-3 text-sm text-muted hover:text-ink"
                >
                  Retirer
                </button>
              )}
            </div>
          </Field>
          <div className="space-y-1.5">
            <span className="label">Clip du lineup</span>
            <ClipUploader
              clipPath={el.clipPath}
              teamId={teamId}
              stratId={stratId}
              onChange={(clipPath) => onChange({ ...el, clipPath })}
            />
          </div>
          <Field label="Ou un lien (YouTube, image…)">
            <input
              className="input"
              placeholder="https://…"
              value={el.lineupUrl ?? ""}
              onChange={(e) => onChange({ ...el, lineupUrl: e.target.value })}
            />
          </Field>
          {el.lineupUrl && (
            <div className="overflow-hidden rounded-xl border border-line">
              <LineupPreview url={el.lineupUrl} />
            </div>
          )}
        </>
      )}

      <Field label="Note">
        <textarea
          className="input min-h-20"
          placeholder={
            el.kind === "player"
              ? "Ex : AWP, joue l'info, recule si flash…"
              : el.kind === "path"
                ? "Ex : attendre la flash avant de sortir…"
                : "Ex : jump-throw, viser l'antenne…"
          }
          value={el.note ?? ""}
          onChange={(e) => onChange({ ...el, note: e.target.value })}
        />
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-ground p-1">
      {options.map(([v, label]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`rounded-lg py-1.5 text-sm ${value === v ? "bg-raised font-semibold text-ink shadow" : "text-muted hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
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
      className="input font-mono text-base tabular-nums"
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
      <iframe className="aspect-video w-full" src={`https://www.youtube-nocookie.com/embed/${yt[1]}`} allowFullScreen />
    );
  }
  if (/\.(mp4|webm)(\?|$)/i.test(url)) {
    return <video className="w-full" src={url} controls loop muted />;
  }
  if (/\.(png|jpe?g|gif|webp)(\?|$)/i.test(url)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="w-full" src={url} alt="Lineup" />;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block p-3 text-accent underline">
      Ouvrir le lineup ↗
    </a>
  );
}
