"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StratThumbnail from "@/components/StratThumbnail";
import { IconBack, IconCopy, IconPath, IconTrash, IconUsers, UTILITY_ICONS } from "@/components/icons";
import { deleteStratClips } from "@/lib/clips";
import { getMap } from "@/lib/maps";
import { createStrat, deleteStrat, duplicateStrat, listStrats } from "@/lib/storage";
import { Team, getCurrentTeam } from "@/lib/team";
import { STRAT_TYPES, Side, Strat, UTILITY_COLORS } from "@/lib/types";

const rtf = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
function timeAgo(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [u, n] of units) if (Math.abs(s) >= n) return rtf.format(Math.round(s / n), u);
  return "à l'instant";
}

// Liste des strats d'une map (le « dossier » de la map)
export default function StratList({ mapId }: { mapId: string }) {
  const router = useRouter();
  const [team, setTeam] = useState<Team | null>(null);
  const [strats, setStrats] = useState<Strat[] | null>(null);
  const [side, setSide] = useState<Side | "all">("all");
  const [search, setSearch] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const map = getMap(mapId);

  useEffect(() => {
    getCurrentTeam()
      .then(async ({ team }) => {
        if (!team) return router.replace("/equipe");
        setTeam(team);
        setStrats((await listStrats(team.id)).filter((s) => s.map === map.id));
      })
      .catch((e: Error) => setError(e.message));
  }, [router, map.id]);

  async function create(s: Side) {
    if (!team) return;
    try {
      const strat = await createStrat(team.id, s, map.id);
      router.push(`/strat/${strat.id}`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  // Duplique la strat : la copie apparaît en tête de liste
  async function duplicate(s: Strat) {
    setCopyingId(s.id);
    try {
      const copy = await duplicateStrat(s);
      setStrats((list) => [copy, ...(list ?? [])]);
    } catch (e) {
      setError((e as Error).message);
    }
    setCopyingId(null);
  }

  const all = strats ?? [];
  const q = search.trim().toLowerCase();
  const shown = all.filter(
    (s) =>
      (side === "all" || s.side === side) &&
      (!q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)),
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/" className="mb-2 flex items-center gap-1.5 text-sm text-muted hover:text-ink">
            <IconBack className="h-4 w-4" /> Toutes les maps
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight">{map.name}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            <span className="font-semibold text-ink">{team?.name ?? "…"}</span>
            <span className="h-1 w-1 rounded-full bg-line-strong" />
            <Link href="/equipe" className="flex items-center gap-1 text-accent hover:underline">
              <IconUsers className="h-3.5 w-3.5" /> Équipe
            </Link>
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => create("T")}
            className="rounded-xl bg-t px-4 py-2.5 text-sm font-bold text-ground shadow-lg shadow-t/20 transition hover:brightness-110"
          >
            + Strat T
          </button>
          <button
            onClick={() => create("CT")}
            className="rounded-xl bg-ct px-4 py-2.5 text-sm font-bold text-ground shadow-lg shadow-ct/20 transition hover:brightness-110"
          >
            + Setup CT
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-xl border border-line bg-panel p-1">
          {(["all", "T", "CT"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSide(s)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                side === s
                  ? s === "T"
                    ? "bg-t text-ground"
                    : s === "CT"
                      ? "bg-ct text-ground"
                      : "bg-raised text-ink"
                  : "text-muted hover:text-ink"
              }`}
            >
              {s === "all" ? `Toutes (${all.length})` : s}
            </button>
          ))}
        </div>
        <input
          className="input max-w-xs text-sm"
          placeholder="Rechercher une strat…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{error}</p>}

      {strats === null ? (
        <p className="text-sm text-muted">Chargement…</p>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong p-10 text-center text-muted">
          {all.length === 0
            ? "Aucune strat pour l'instant. Crée la première avec les boutons en haut."
            : "Aucune strat ne correspond à ces filtres."}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((s) => {
            const counts = s.elements.reduce<Record<string, number>>((acc, el) => {
              acc[el.kind] = (acc[el.kind] ?? 0) + 1;
              return acc;
            }, {});
            const isT = s.side === "T";
            return (
              <li
                key={s.id}
                className="group relative overflow-hidden rounded-2xl border border-line bg-panel/90 shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:border-line-strong"
              >
                <Link href={`/strat/${s.id}`} className="block">
                  <div className="relative aspect-[16/10] overflow-hidden bg-ground">
                    <div className="absolute inset-x-0 top-1/2 aspect-square -translate-y-1/2 transition duration-300 group-hover:scale-105">
                      <StratThumbnail strat={s} />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-panel via-transparent to-transparent" />
                    <span
                      className={`absolute left-3 top-3 rounded-lg px-2.5 py-0.5 text-xs font-bold ${
                        isT ? "bg-t text-ground" : "bg-ct text-ground"
                      }`}
                    >
                      {s.side}
                    </span>
                  </div>
                  <div className="space-y-2 p-4 pt-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="truncate text-base font-bold">{s.name}</h2>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          isT ? "bg-t-soft text-t" : "bg-ct-soft text-ct"
                        }`}
                      >
                        {STRAT_TYPES.find((t) => t.value === s.type)?.label}
                      </span>
                    </div>
                    {s.description && <p className="line-clamp-2 text-sm text-muted">{s.description}</p>}
                    <div className="flex items-center gap-3 text-xs text-muted">
                      {(["smoke", "flash", "molotov", "he"] as const)
                        .filter((k) => counts[k])
                        .map((k) => {
                          const Icon = UTILITY_ICONS[k];
                          return (
                            <span key={k} className="flex items-center gap-1" style={{ color: UTILITY_COLORS[k] }}>
                              <Icon className="h-4 w-4" />
                              {counts[k]}
                            </span>
                          );
                        })}
                      {counts.path ? (
                        <span className="flex items-center gap-1">
                          <IconPath className="h-4 w-4" />
                          {counts.path}
                        </span>
                      ) : null}
                      {s.elements.length === 0 && <span>Vide</span>}
                      <span className="ml-auto">{timeAgo(s.updatedAt)}</span>
                    </div>
                  </div>
                </Link>

                {/* Dupliquer + supprimer (avec confirmation) */}
                <div className="absolute right-3 top-3 flex gap-1.5">
                  {confirmId !== s.id && (
                    <button
                      onClick={() => duplicate(s)}
                      disabled={copyingId !== null}
                      title="Dupliquer la strat"
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-panel/90 text-muted backdrop-blur transition hover:border-accent hover:text-accent ${
                        copyingId === s.id ? "animate-pulse opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      <IconCopy className="h-4 w-4" />
                    </button>
                  )}
                  {confirmId === s.id ? (
                    <span className="flex gap-1 rounded-xl border border-line bg-panel/95 p-1 text-xs backdrop-blur">
                      <button
                        onClick={async () => {
                          try {
                            await deleteStrat(s.id);
                            deleteStratClips(s.teamId, s.id).catch(() => {});
                            setStrats((list) => list?.filter((x) => x.id !== s.id) ?? null);
                          } catch (e) {
                            setError((e as Error).message);
                          }
                          setConfirmId(null);
                        }}
                        className="rounded-lg bg-danger px-2.5 py-1 font-semibold text-ground"
                      >
                        Supprimer
                      </button>
                      <button onClick={() => setConfirmId(null)} className="px-2 py-1 text-muted hover:text-ink">
                        Annuler
                      </button>
                    </span>
                  ) : (
                    <button
                      onClick={() => setConfirmId(s.id)}
                      title="Supprimer la strat"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-panel/90 text-muted opacity-0 backdrop-blur transition group-hover:opacity-100 hover:border-danger hover:text-danger"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
