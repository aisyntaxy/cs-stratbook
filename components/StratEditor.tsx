"use client";

import Link from "next/link";
import { RefObject, useCallback, useEffect, useRef, useState } from "react";
import MapCanvas, { Tool } from "./MapCanvas";
import Timeline, { formatClock } from "./Timeline";
import Inspector from "./Inspector";
import ClipPreview from "./ClipPreview";
import {
  IconBack,
  IconUndo,
  IconFlash,
  IconHE,
  IconMolotov,
  IconPath,
  IconSelect,
  IconSmoke,
  IconTrash,
  ELEMENT_ICONS,
  IconPlayer,
} from "./icons";
import { dedupe, dist, offsetPath, pathLength, simplify, smooth } from "@/lib/geometry";
import { DEFAULT_MAP, getMap, mapLevels } from "@/lib/maps";
import { WalkMask, fitToFloor, loadWalkMask } from "@/lib/walkmask";
import { getStrat, newId, saveStrat } from "@/lib/storage";
import {
  PLAYER_COLORS,
  spawnName,
  spawnRole,
  PLAYER_SLOTS,
  PathElement,
  PlayerSlot,
  Point,
  ROUND_DURATION,
  STRAT_TYPES,
  Strat,
  StratElement,
  elementColor,
  isUtility,
  UTILITY_LABELS,
  UtilityKind,
} from "@/lib/types";

const TOOLS: { id: Tool; label: string; key: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: "select", label: "Sélection", key: "V", Icon: IconSelect },
  { id: "smoke", label: "Smoke", key: "S", Icon: IconSmoke },
  { id: "flash", label: "Flash", key: "F", Icon: IconFlash },
  { id: "molotov", label: "Molotov", key: "M", Icon: IconMolotov },
  { id: "he", label: "HE", key: "H", Icon: IconHE },
  { id: "path", label: "Chemin", key: "P", Icon: IconPath },
  { id: "player", label: "Joueur", key: "J", Icon: IconPlayer },
];

// Vitesses en unités/seconde (couteau sorti / shift)
const SPEED = { rush: 250, walk: 130 };
// Écart entre les chemins quand plusieurs spawns prennent le même tracé (≈ 1,5 % de la map)
const GROUP_SPACING = 0.016;
// Nombre max d'étapes gardées pour Ctrl+Z
const HISTORY_LIMIT = 100;

const card = "rounded-2xl border border-line bg-panel/90 shadow-xl shadow-black/20";

export default function StratEditor({ id }: { id: string }) {
  const [strat, setStrat] = useState<Strat | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tool, setTool] = useState<Tool>("select");
  const [player, setPlayer] = useState<PlayerSlot>(1);
  // Spawns dont on affiche les stuffs et chemins (vide = rien, pour ne pas surcharger la map).
  // Shift+clic pour en choisir plusieurs : un chemin tracé est alors donné à chacun.
  const [focusSpawns, setFocusSpawns] = useState<PlayerSlot[]>([]);
  // « Afficher tous les stuffs » : montre les stuffs et chemins de tous les spawns
  const [showAll, setShowAll] = useState(false);
  // Étage affiché (0 = niveau principal ; 1 = niveau inférieur, ex : Nuke)
  const [level, setLevel] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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

  const map = getMap(strat?.map ?? DEFAULT_MAP);
  const levels = mapLevels(map);
  const radar = levels[level]?.radar ?? map.radar;
  // champ « étage » à ajouter aux nouveaux éléments (rien sur le niveau principal)
  const levelField = level > 0 ? { level } : {};
  // les spawns sont sur le niveau principal
  const spawns = strat && level === 0 ? map.spawns[strat.side] : [];

  // Zones praticables de l'étage affiché (sert à recentrer les tracés qui mordent sur un mur)
  const walkMask = useRef<WalkMask | null>(null);
  useEffect(() => {
    walkMask.current = null;
    loadWalkMask(radar).then((m) => (walkMask.current = m));
  }, [radar]);
  const selectedId = selectedIds.length === 1 ? selectedIds[0] : null;
  const selected = strat?.elements.find((e) => e.id === selectedId) ?? null;
  // Sélection depuis la liste / la timeline : on passe à l'étage de l'élément
  const selectOne = useCallback(
    (id: string | null) => {
      setSelectedIds(id ? [id] : []);
      const el = strat?.elements.find((e) => e.id === id);
      if (el) setLevel(el.level ?? 0);
    },
    [strat?.elements],
  );
  // Les clips des éléments effacés restent dans le Storage : Ctrl+Z doit pouvoir les retrouver.
  // Ils sont supprimés avec la strat (dossier entier).
  const deleteSelected = useCallback(() => {
    setElements((els) => els.filter((el) => !selectedIds.includes(el.id)));
    setSelectedIds([]);
  }, [selectedIds, setElements]);

  // ---------- Annuler / rétablir (Ctrl+Z / Ctrl+Y) ----------
  // past = états précédents, future = états annulés. Une action continue (glisser un stuff,
  // taper un nom) ne fait qu'une seule étape : les changements à moins de 500 ms d'écart sont regroupés.
  const past = useRef<Strat[]>([]);
  const future = useRef<Strat[]>([]);
  const current = useRef<Strat | null>(null);
  const groupUntil = useRef(0);
  const fromHistory = useRef(false);
  const [historySize, setHistorySize] = useState({ past: 0, future: 0 });
  useEffect(() => {
    if (!strat || current.current === strat) return;
    const before = current.current;
    current.current = strat;
    if (!before || fromHistory.current) {
      fromHistory.current = false;
      return;
    }
    // un clic sur un stuff sans le bouger recrée la strat à l'identique : pas une vraie étape
    if (JSON.stringify(before) === JSON.stringify(strat)) return;
    const now = Date.now();
    if (now > groupUntil.current) {
      past.current.push(before);
      if (past.current.length > HISTORY_LIMIT) past.current.shift();
      future.current = [];
      setHistorySize({ past: past.current.length, future: 0 });
    }
    groupUntil.current = now + 500;
  }, [strat]);

  const travel = useCallback((from: RefObject<Strat[]>, to: RefObject<Strat[]>) => {
    const target = from.current.pop();
    if (!target || !current.current) return;
    to.current.push(current.current);
    fromHistory.current = true;
    groupUntil.current = 0;
    setStrat(target);
    // on garde la sélection seulement pour les éléments qui existent encore
    setSelectedIds((ids) => ids.filter((id) => target.elements.some((el) => el.id === id)));
    setHistorySize({ past: past.current.length, future: future.current.length });
  }, []);
  const undo = useCallback(() => travel(past, future), [travel]);
  const redo = useCallback(() => travel(future, past), [travel]);

  // Crée un chemin à partir d'un tracé à main levée
  const commitPath = useCallback(
    (raw: Point[]) => {
      const pts = dedupe(raw);
      if (pts.length < 2) return;
      // Tracé commencé sur un carré de spawn : il part pile du spawn et appartient à ce spawn
      let slot = player;
      const near = spawns
        .map((p, i) => ({ i, d: dist(p, pts[0]) }))
        .sort((a, b) => a.d - b.d)[0];
      const fromSpawn = !!near && near.d < 0.025;
      if (fromSpawn) {
        slot = (near.i + 1) as PlayerSlot;
        setPlayer(slot);
      }
      // Plusieurs spawns choisis (Shift+clic) : chacun reçoit le même chemin, légèrement décalé
      // sur le côté pour qu'on voie tous les joueurs (sinon les tracés se superposent),
      // et qui part de son propre carré si le tracé a commencé sur un spawn
      const group =
        focusSpawns.length > 1 ? [...new Set([...focusSpawns, slot])].sort() : [slot];
      const start = previewTime ?? 0;
      const created: PathElement[] = group.map((s, i) => {
        const shift = (i - (group.length - 1) / 2) * GROUP_SPACING;
        const points = group.length > 1 ? fitToFloor(offsetPath(pts, shift), walkMask.current) : [...pts];
        if (fromSpawn && spawns[s - 1]) points[0] = spawns[s - 1];
        // durée calculée sur la vraie longueur de la courbe lissée
        const seconds = (pathLength(smooth(points)) * map.scale * 1024) / SPEED.rush;
        return {
          id: newId(),
          kind: "path",
          player: s,
          points,
          startTime: start,
          endTime: Math.min(ROUND_DURATION, Math.round((start + seconds) * 2) / 2),
          style: "rush",
          ...levelField,
        };
      });
      setElements((els) => [...els, ...created]);
      setSelectedIds(created.map((el) => el.id));
      setFocusSpawns(group); // on garde visibles les chemins des spawns qu'on vient de tracer
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- levelField et spawns dérivent de `level` et `strat`
    [map, player, previewTime, setElements, strat, level, focusSpawns],
  );

  function handleMapClick(p: Point) {
    if (tool === "setFrom") {
      if (selectedId) setElements((els) => els.map((e) => (e.id === selectedId && isUtility(e) ? { ...e, from: p } : e)));
      setTool("select");
      return;
    }
    if (tool === "select") return;
    const el: StratElement = { id: newId(), kind: tool as UtilityKind, player, at: p, time: previewTime ?? 0, ...levelField };
    setElements((els) => [...els, el]);
    setSelectedIds([el.id]);
    setFocusSpawns((f) => (f.includes(player) ? f : [player])); // le stuff qu'on vient de poser reste visible
  }

  function chooseTool(t: Tool) {
    setTool(t);
  }

  // Clic sur un spawn : il devient le spawn actif et on n'affiche que ses stuffs et chemins
  // (re-clic = plus rien). Shift+clic : ajoute / retire ce spawn de la sélection.
  function pickSpawn(slot: PlayerSlot, additive = false) {
    setPlayer(slot);
    setShowAll(false);
    setFocusSpawns((f) =>
      additive
        ? f.includes(slot)
          ? f.filter((s) => s !== slot)
          : [...f, slot].sort()
        : f.length === 1 && f[0] === slot
          ? []
          : [slot],
    );
  }

  // « Afficher tous les stuffs » : on repasse aussi la timeline en « Tout afficher »,
  // sinon les stuffs qui ne sont pas encore lancés à ce moment-là restent cachés
  function toggleShowAll() {
    const next = !showAll;
    setShowAll(next);
    if (next) {
      setPlaying(false);
      setPreviewTime(null);
    }
  }

  // Raccourcis clavier
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        setSelectedIds([]);
        setFocusSpawns([]);
        setTool("select");
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedIds.length) deleteSelected();
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        // Ctrl+Z : annuler
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
        // Ctrl+Y (ou Ctrl+Maj+Z) : rétablir
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        // Ctrl+A : tout sélectionner
        e.preventDefault();
        setTool("select");
        setSelectedIds(strat?.elements.map((el) => el.id) ?? []);
      } else if (e.ctrlKey || e.metaKey || e.altKey) return;
      else if (/^[1-5]$/.test(e.key)) {
        setPlayer(Number(e.key) as PlayerSlot);
        setFocusSpawns([Number(e.key) as PlayerSlot]);
        setShowAll(false);
      }
      else {
        const t = TOOLS.find((t) => t.key === e.key.toUpperCase());
        if (t) chooseTool(t.id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedIds, deleteSelected, strat?.elements, undo, redo]);

  if (notFound)
    return (
      <div className="p-8">
        Strat introuvable.{" "}
        <Link href="/" className="text-accent underline">
          Retour au strat book
        </Link>
      </div>
    );
  if (!strat) return <div className="p-8 text-sm text-muted">Chargement…</div>;

  const timeOf = (el: StratElement) => (el.kind === "path" ? el.startTime : el.time);
  const sorted = [...strat.elements].sort((a, b) => timeOf(a) - timeOf(b));

  return (
    <div className="grid min-h-screen grid-cols-1 gap-4 p-4 lg:grid-cols-[272px_minmax(0,1fr)_330px]">
      {/* ---------- Colonne gauche : infos de la strat + outils + joueurs ---------- */}
      <aside className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <Link href={`/map/${map.id}`} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink">
            <IconBack className="h-4 w-4" /> Strat book
          </Link>
          <span className="ml-auto mr-3 flex gap-1">
            <button
              onClick={undo}
              disabled={historySize.past === 0}
              title="Annuler (Ctrl+Z)"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-muted transition hover:border-line-strong hover:text-ink disabled:opacity-30"
            >
              <IconUndo className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={historySize.future === 0}
              title="Rétablir (Ctrl+Y)"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-muted transition hover:border-line-strong hover:text-ink disabled:opacity-30"
            >
              <IconUndo className="h-3.5 w-3.5 -scale-x-100" />
            </button>
          </span>
          <span
            className={`flex items-center gap-1.5 text-xs ${
              saved === "error" ? "text-danger" : saved ? "text-ok" : "text-muted"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${saved === "error" ? "bg-danger" : saved ? "bg-ok" : "bg-muted animate-pulse"}`} />
            {saved === "error" ? "Erreur" : saved ? "Enregistré" : "Enregistrement…"}
          </span>
        </div>

        <section className={`${card} space-y-3 p-4`}>
          <input
            className="input text-lg font-bold"
            value={strat.name}
            onChange={(e) => update((s) => ({ ...s, name: e.target.value }))}
            aria-label="Nom de la strat"
          />
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-ground p-1">
            {(["T", "CT"] as const).map((side) => (
              <button
                key={side}
                onClick={() => update((s) => ({ ...s, side }))}
                className={`rounded-lg py-1.5 text-sm font-bold transition ${
                  strat.side === side
                    ? side === "T"
                      ? "bg-t text-ground shadow"
                      : "bg-ct text-ground shadow"
                    : "text-muted hover:text-ink"
                }`}
              >
                {side}
              </button>
            ))}
          </div>
          <select
            className="input text-sm"
            value={strat.type}
            onChange={(e) => update((s) => ({ ...s, type: e.target.value as Strat["type"] }))}
          >
            {STRAT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <textarea
            className="input min-h-20 text-sm"
            placeholder="Description, appels, plan B…"
            value={strat.description}
            onChange={(e) => update((s) => ({ ...s, description: e.target.value }))}
          />
        </section>

        <section className={`${card} p-4`}>
          <h4 className="label mb-2.5">Outils</h4>
          <div className="grid grid-cols-2 gap-1.5">
            {TOOLS.map(({ id, label, key, Icon }) => {
              const active = tool === id || (id === "select" && tool === "setFrom");
              return (
                <button
                  key={id}
                  onClick={() => chooseTool(id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                    active
                      ? "bg-accent text-ground font-semibold shadow-lg shadow-accent/20"
                      : "bg-raised text-ink hover:bg-line-strong"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{label}</span>
                  <kbd className={`font-mono text-[10px] ${active ? "text-ground/70" : "text-muted"}`}>{key}</kbd>
                </button>
              );
            })}
          </div>
          {tool === "path" && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              <b className="text-ink">Maintiens le clic</b> et dessine le chemin d&apos;un geste. Relâche pour
              terminer.
            </p>
          )}
          {tool === "select" && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Glisse sur la map pour sélectionner plusieurs éléments. <b className="text-ink">Shift+clic</b> pour
              ajouter/retirer, <b className="text-ink">Ctrl+A</b> pour tout, <b className="text-ink">Suppr</b> pour
              effacer.
            </p>
          )}
          {tool === "setFrom" && (
            <p className="mt-3 text-xs text-muted">Clique à l&apos;endroit d&apos;où la grenade est lancée.</p>
          )}
          {tool !== "select" && tool !== "path" && tool !== "setFrom" && tool !== "player" && (
            <p className="mt-3 text-xs text-muted">
              Lancée à <b className="font-mono text-ink">{formatClock(previewTime ?? 0)}</b> — bouge la timeline pour
              changer le moment.
            </p>
          )}
          {tool === "player" && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Clique sur la map pour placer le joueur du spawn actif, ou <b className="text-ink">clique et glisse</b> pour
              choisir où il regarde. En place à{" "}
              <b className="font-mono text-ink">{formatClock(previewTime ?? 0)}</b>. Déplace-le ensuite avec l&apos;outil
              Sélection.
            </p>
          )}
        </section>

        <section className={`${card} p-4`}>
          <h4 className="label mb-1">Spawns · touches 1-5</h4>
          <p className="mb-2.5 text-xs text-muted">
            Clique un spawn pour n&apos;afficher que ses stuffs et chemins. <b className="text-ink">Shift+clic</b> pour en
            choisir plusieurs : un chemin tracé est alors donné à chacun.
          </p>
          <button
            onClick={toggleShowAll}
            className={`mb-2.5 flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
              showAll
                ? "border-accent bg-accent-soft text-ink"
                : "border-line text-muted hover:border-line-strong hover:text-ink"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${showAll ? "bg-accent" : "bg-line-strong"}`} />
            {showAll ? "Tous les stuffs affichés" : "Afficher tous les stuffs"}
          </button>
          <div className="space-y-1.5">
            {PLAYER_SLOTS.map((slot) => {
              const focused = focusSpawns.includes(slot);
              const paths = strat.elements.filter((el) => el.kind === "path" && el.player === slot).length;
              return (
                <div
                  key={slot}
                  className={`flex items-center gap-2 rounded-xl p-1 transition ${focused ? "bg-raised" : ""}`}
                >
                  <button
                    onClick={(e) => pickSpawn(slot, e.shiftKey)}
                    title={focused ? "Masquer ses stuffs (Shift+clic : sélection multiple)" : "Afficher ses stuffs (Shift+clic : en ajouter plusieurs)"}
                    className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-ground transition ${
                      focused ? "ring-2 ring-ink/80 ring-offset-2 ring-offset-panel" : "opacity-60 hover:opacity-100"
                    }`}
                    style={{ background: PLAYER_COLORS[slot] }}
                  >
                    Spawn {slot}
                    {paths > 0 && (
                      <span className="flex items-center gap-0.5 rounded bg-ground/25 px-1 py-px text-[10px]">
                        <IconPath className="h-3 w-3" />
                        {paths}
                      </span>
                    )}
                  </button>
                  <input
                    className="input min-w-0 py-1.5 text-sm"
                    placeholder="Rôle (facultatif)"
                    value={spawnRole(strat.players, slot)}
                    onChange={(e) => update((s) => ({ ...s, players: { ...s.players, [slot]: e.target.value } }))}
                  />
                </div>
              );
            })}
          </div>
        </section>
      </aside>

      {/* ---------- Centre : map + timeline ---------- */}
      <main className="space-y-4">
        <div className="relative mx-auto max-w-[min(100%,calc(100vh-320px))]">
          {/* Choix de l'étage (maps à plusieurs niveaux, ex : Nuke) */}
          {levels.length > 1 && (
            <div className="absolute left-3 top-3 z-10 flex gap-1 rounded-xl border border-line bg-panel/95 p-1 shadow-xl shadow-black/40 backdrop-blur">
              {levels.map((lv, i) => {
                const count = strat.elements.filter((el) => (el.level ?? 0) === i).length;
                return (
                  <button
                    key={lv.name}
                    onClick={() => {
                      setLevel(i);
                      setSelectedIds([]);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                      level === i ? "bg-accent text-ground" : "text-muted hover:text-ink"
                    }`}
                  >
                    {lv.name}
                    {count > 0 && <span className="ml-1.5 text-xs opacity-70">{count}</span>}
                  </button>
                );
              })}
            </div>
          )}
          {/* Preview du clip du stuff sélectionné (clic → plein écran) */}
          {selected && isUtility(selected) && selected.clipPath && (
            <ClipPreview
              clipPath={selected.clipPath}
              color={PLAYER_COLORS[selected.player]}
              title={`${UTILITY_LABELS[selected.kind]}${selected.label ? ` ${selected.label}` : ""} · ${spawnName(strat.players, selected.player)} · ${formatClock(selected.time)}`}
            />
          )}
          <MapCanvas
            map={map}
            elements={strat.elements}
            tool={tool}
            selectedIds={selectedIds}
            previewTime={previewTime}
            spawns={spawns}
            radar={radar}
            level={level}
            focusSpawns={focusSpawns}
            playing={playing}
            showAll={showAll}
            onSpawnClick={pickSpawn}
            onMapClick={handleMapClick}
            onFreehandPath={(pts) => commitPath(simplify(fitToFloor(pts, walkMask.current)))}
            onSelectionChange={setSelectedIds}
            activePlayer={player}
            onPlacePlayer={(at, facing) => {
              const el: StratElement = {
                id: newId(),
                kind: "player",
                player,
                at,
                facing,
                time: previewTime ?? 0,
                ...levelField,
              };
              setElements((els) => [...els, el]);
              setSelectedIds([el.id]);
              setFocusSpawns((f) => (f.includes(player) ? f : [player])); // le joueur qu'on vient de poser reste visible
            }}
            onRotatePlayer={(eid, facing) =>
              setElements((els) => els.map((e) => (e.id === eid && e.kind === "player" ? { ...e, facing } : e)))
            }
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
          selectedIds={selectedIds}
          onPreviewTime={setPreviewTime}
          onPlaying={setPlaying}
          onSelect={selectOne}
        />
      </main>

      {/* ---------- Droite : inspecteur ou déroulé ---------- */}
      <aside className={`${card} h-fit p-4 lg:sticky lg:top-4`}>
        {selected ? (
          <>
            <button
              onClick={() => setSelectedIds([])}
              className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-ink"
            >
              <IconBack className="h-3 w-3" /> Déroulé du round
            </button>
            <Inspector
              element={selected}
              players={strat.players}
              settingFrom={tool === "setFrom"}
              teamId={strat.teamId}
              stratId={strat.id}
              onSetFrom={() => setTool("setFrom")}
              onChange={(el) => setElements((els) => els.map((e) => (e.id === el.id ? el : e)))}
              onDelete={deleteSelected}
            />
          </>
        ) : (
          <div className="space-y-3">
            <h3 className="text-base font-bold">Déroulé du round</h3>
            {selectedIds.length > 1 && (
              <div className="flex items-center gap-2 rounded-xl border border-accent/40 bg-accent-soft p-2.5">
                <span className="flex-1 text-sm">
                  <b>{selectedIds.length}</b> éléments sélectionnés
                </span>
                <button
                  onClick={() => setSelectedIds([])}
                  className="rounded-lg px-2.5 py-1 text-xs text-muted hover:text-ink"
                >
                  Annuler
                </button>
                <button
                  onClick={deleteSelected}
                  className="flex items-center gap-1.5 rounded-lg bg-danger px-3 py-1 text-xs font-bold text-ground hover:brightness-110"
                >
                  <IconTrash className="h-3.5 w-3.5" /> Supprimer
                </button>
              </div>
            )}
            {sorted.length === 0 ? (
              <p className="rounded-xl bg-ground p-4 text-sm leading-relaxed text-muted">
                Choisis un outil à gauche et clique sur la map pour poser une smoke ou tracer un chemin.
              </p>
            ) : (
              <ol className="space-y-1">
                {sorted.map((el) => {
                  const Icon = ELEMENT_ICONS[el.kind];
                  const color = elementColor(el);
                  return (
                    <li key={el.id}>
                      <button
                        onClick={(e) =>
                          e.shiftKey || e.ctrlKey || e.metaKey
                            ? setSelectedIds((ids) =>
                                ids.includes(el.id) ? ids.filter((x) => x !== el.id) : [...ids, el.id],
                              )
                            : selectOne(el.id)
                        }
                        className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition ${
                          selectedIds.includes(el.id) ? "bg-accent-soft" : "hover:bg-raised"
                        }`}
                      >
                        <span className="w-9 font-mono text-xs text-muted">{formatClock(timeOf(el))}</span>
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                          style={{ background: `${PLAYER_COLORS[el.player]}22`, color }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm">
                          <span className="font-semibold" style={{ color: PLAYER_COLORS[el.player] }}>
                            {spawnName(strat.players, el.player)}
                          </span>{" "}
                          <span className="text-muted">
                            {el.kind === "path"
                              ? el.style === "rush"
                                ? "rush"
                                : "se déplace"
                              : el.kind === "player"
                                ? "en position"
                                : UTILITY_LABELS[el.kind].toLowerCase()}
                          </span>
                          {el.label ? <span> {el.label}</span> : null}
                          {el.level ? (
                            <span className="ml-1 rounded bg-raised px-1 text-[10px] text-muted">
                              {levels[el.level]?.name ?? "étage"}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
