"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import MapCanvas, { Tool } from "./MapCanvas";
import Timeline, { formatClock } from "./Timeline";
import Inspector from "./Inspector";
import { MAPS } from "@/lib/maps";
import { getStrat, newId, saveStrat } from "@/lib/storage";
import {
  PLAYER_COLORS,
  PLAYER_SLOTS,
  PathElement,
  PlayerSlot,
  Point,
  ROUND_DURATION,
  STRAT_TYPES,
  Strat,
  StratElement,
  UTILITY_LABELS,
  UtilityKind,
} from "@/lib/types";

const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: "select", label: "Sélection", key: "V" },
  { id: "smoke", label: "Smoke", key: "S" },
  { id: "flash", label: "Flash", key: "F" },
  { id: "molotov", label: "Molotov", key: "M" },
  { id: "he", label: "HE", key: "H" },
  { id: "path", label: "Chemin", key: "P" },
];

// Vitesses en unités/seconde (couteau sorti / shift)
const SPEED = { rush: 250, walk: 130 };

export default function StratEditor({ id }: { id: string }) {
  const [strat, setStrat] = useState<Strat | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tool, setTool] = useState<Tool>("select");
  const [player, setPlayer] = useState<PlayerSlot>(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftPath, setDraftPath] = useState<Point[]>([]);
  const [previewTime, setPreviewTime] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [saved, setSaved] = useState<true | false | "error">(true);
  // Dernière version enregistrée : on ne sauvegarde que si quelque chose a changé
  const lastSaved = useRef<string | null>(null);

  useEffect(() => {
    getStrat(id)
      .then((s) => {
        if (!s) return setNotFound(true);
        lastSaved.current = JSON.stringify(s);
        setStrat(s);
      })
      .catch(() => setNotFound(true));
  }, [id]);

  // Sauvegarde automatique
  useEffect(() => {
    if (!strat) return;
    const snapshot = JSON.stringify(strat);
    if (snapshot === lastSaved.current) return;
    setSaved(false);
    const t = setTimeout(
      () =>
        saveStrat(strat)
          .then(() => {
            lastSaved.current = snapshot;
            setSaved(true);
          })
          .catch(() => setSaved("error")),
      400,
    );
    return () => clearTimeout(t);
  }, [strat]);

  const update = useCallback((fn: (s: Strat) => Strat) => setStrat((s) => (s ? fn(s) : s)), []);
  const setElements = useCallback(
    (fn: (els: StratElement[]) => StratElement[]) => update((s) => ({ ...s, elements: fn(s.elements) })),
    [update],
  );

  const map = MAPS[strat?.map ?? "de_dust2"];
  const selected = strat?.elements.find((e) => e.id === selectedId) ?? null;

  const finishPath = useCallback(() => {
    // le double-clic ajoute des points en double : on les retire
    const raw = draftPath;
    const pts = raw.filter((p, i) => i === 0 || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 0.005);
    setDraftPath([]);
    if (pts.length >= 2) {
      {
        const length = pts.slice(1).reduce((acc, p, i) => acc + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
        const seconds = (length * map.scale * 1024) / SPEED.rush;
        const start = previewTime ?? 0;
        const el: PathElement = {
          id: newId(),
          kind: "path",
          player,
          points: pts,
          startTime: start,
          endTime: Math.min(ROUND_DURATION, Math.round((start + seconds) * 2) / 2),
          style: "rush",
        };
        setElements((els) => [...els, el]);
        setSelectedId(el.id);
      }
    }
  }, [draftPath, map.scale, player, previewTime, setElements]);

  function handleMapClick(p: Point) {
    if (tool === "path") {
      setDraftPath((pts) => [...pts, p]);
      return;
    }
    if (tool === "setFrom") {
      if (selectedId) setElements((els) => els.map((e) => (e.id === selectedId && e.kind !== "path" ? { ...e, from: p } : e)));
      setTool("select");
      return;
    }
    if (tool === "select") return;
    const el: StratElement = { id: newId(), kind: tool as UtilityKind, player, at: p, time: previewTime ?? 0 };
    setElements((els) => [...els, el]);
    setSelectedId(el.id);
  }

  // Raccourcis clavier
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        setDraftPath([]);
        setSelectedId(null);
        setTool("select");
      } else if (e.key === "Enter" && tool === "path") finishPath();
      else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        setElements((els) => els.filter((el) => el.id !== selectedId));
        setSelectedId(null);
      } else if (/^[1-5]$/.test(e.key)) setPlayer(Number(e.key) as PlayerSlot);
      else {
        const t = TOOLS.find((t) => t.key === e.key.toUpperCase());
        if (t) {
          setDraftPath([]);
          setTool(t.id);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tool, selectedId, finishPath, setElements]);

  if (notFound)
    return (
      <div className="p-8">
        Strat introuvable. <Link href="/" className="text-emerald-400 underline">Retour au strat book</Link>
      </div>
    );
  if (!strat) return <div className="p-8 text-zinc-500">Chargement…</div>;

  const sorted = [...strat.elements].sort(
    (a, b) => (a.kind === "path" ? a.startTime : a.time) - (b.kind === "path" ? b.startTime : b.time),
  );

  return (
    <div className="grid min-h-screen grid-cols-1 gap-4 p-4 lg:grid-cols-[260px_minmax(0,1fr)_320px]">
      {/* Colonne gauche : infos de la strat + outils */}
      <aside className="space-y-4">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm text-zinc-400 hover:text-white">← Strat book</Link>
          <span className={`text-xs ${saved === "error" ? "text-red-400" : "text-zinc-500"}`}>
            {saved === "error" ? "⚠ Erreur d'enregistrement" : saved ? "✓ Enregistré" : "Enregistrement…"}
          </span>
        </div>
        <input
          className="input text-lg font-semibold"
          value={strat.name}
          onChange={(e) => update((s) => ({ ...s, name: e.target.value }))}
        />
        <div className="flex gap-2">
          {(["T", "CT"] as const).map((side) => (
            <button
              key={side}
              onClick={() => update((s) => ({ ...s, side }))}
              className={`flex-1 rounded py-1 font-bold ${
                strat.side === side ? (side === "T" ? "bg-amber-600" : "bg-sky-600") : "bg-zinc-800 text-zinc-400"
              }`}
            >
              {side}
            </button>
          ))}
        </div>
        <select
          className="input"
          value={strat.type}
          onChange={(e) => update((s) => ({ ...s, type: e.target.value as Strat["type"] }))}
        >
          {STRAT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
        <textarea
          className="input min-h-20"
          placeholder="Description, appels, plan B…"
          value={strat.description}
          onChange={(e) => update((s) => ({ ...s, description: e.target.value }))}
        />

        <div>
          <h4 className="mb-2 text-xs uppercase text-zinc-500">Outils</h4>
          <div className="grid grid-cols-2 gap-1">
            {TOOLS.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setDraftPath([]);
                  setTool(t.id);
                }}
                className={`rounded px-2 py-1.5 text-left text-sm ${tool === t.id ? "bg-emerald-700" : "bg-zinc-800 hover:bg-zinc-700"}`}
              >
                {t.label} <span className="float-right text-xs text-zinc-400">{t.key}</span>
              </button>
            ))}
          </div>
          {tool === "path" && (
            <p className="mt-2 text-xs text-zinc-400">
              Clique pour poser des points. <b>Double-clic</b> ou <b>Entrée</b> pour terminer, <b>Échap</b> pour annuler.
              {draftPath.length >= 2 && (
                <button onClick={finishPath} className="ml-1 text-emerald-400 underline">Terminer</button>
              )}
            </p>
          )}
          {tool !== "select" && tool !== "path" && (
            <p className="mt-2 text-xs text-zinc-400">
              Placé à {previewTime === null ? "1:55" : formatClock(previewTime)} — bouge le curseur de la timeline pour changer.
            </p>
          )}
        </div>

        <div>
          <h4 className="mb-2 text-xs uppercase text-zinc-500">Joueurs (touches 1-5)</h4>
          <div className="space-y-1">
            {PLAYER_SLOTS.map((slot) => (
              <div key={slot} className="flex items-center gap-2">
                <button
                  onClick={() => setPlayer(slot)}
                  className={`h-7 w-7 shrink-0 rounded text-xs font-bold text-zinc-950 ${player === slot ? "ring-2 ring-white" : "opacity-60"}`}
                  style={{ background: PLAYER_COLORS[slot] }}
                >
                  {slot}
                </button>
                <input
                  className="input py-1"
                  value={strat.players[slot]}
                  onChange={(e) => update((s) => ({ ...s, players: { ...s.players, [slot]: e.target.value } }))}
                />
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Centre : map + timeline */}
      <main className="space-y-4">
        <div className="mx-auto max-w-[min(100%,calc(100vh-260px))]">
          <MapCanvas
            map={map}
            elements={strat.elements}
            tool={tool}
            selectedId={selectedId}
            draftPath={draftPath}
            previewTime={previewTime}
            onMapClick={handleMapClick}
            onMapDoubleClick={finishPath}
            onSelect={setSelectedId}
            onMoveUtility={(eid, p) =>
              setElements((els) => els.map((e) => (e.id === eid && e.kind !== "path" ? { ...e, at: p } : e)))
            }
          />
        </div>
        <Timeline
          elements={strat.elements}
          players={strat.players}
          previewTime={previewTime}
          playing={playing}
          selectedId={selectedId}
          onPreviewTime={setPreviewTime}
          onPlaying={setPlaying}
          onSelect={setSelectedId}
        />
      </main>

      {/* Droite : inspecteur ou déroulé */}
      <aside className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
        {selected ? (
          <Inspector
            element={selected}
            players={strat.players}
            settingFrom={tool === "setFrom"}
            onSetFrom={() => setTool("setFrom")}
            onChange={(el) => setElements((els) => els.map((e) => (e.id === el.id ? el : e)))}
            onDelete={() => {
              setElements((els) => els.filter((e) => e.id !== selected.id));
              setSelectedId(null);
            }}
          />
        ) : (
          <div className="space-y-3 text-sm">
            <h3 className="text-base font-semibold">Déroulé du round</h3>
            {sorted.length === 0 && (
              <p className="text-zinc-500">
                Choisis un outil à gauche et clique sur la map pour poser une smoke ou tracer un chemin.
              </p>
            )}
            <ol className="space-y-1">
              {sorted.map((el) => (
                <li key={el.id}>
                  <button
                    onClick={() => setSelectedId(el.id)}
                    className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-zinc-900"
                  >
                    <span className="font-mono text-xs text-zinc-400">
                      {formatClock(el.kind === "path" ? el.startTime : el.time)}
                    </span>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PLAYER_COLORS[el.player] }} />
                    <span className="truncate">
                      {strat.players[el.player]} — {el.kind === "path" ? (el.style === "rush" ? "rush" : "se déplace") : UTILITY_LABELS[el.kind]}
                      {el.label ? ` ${el.label}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </aside>
    </div>
  );
}
