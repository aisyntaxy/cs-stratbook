"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MAPS } from "@/lib/maps";
import { createStrat, deleteStrat, listStrats } from "@/lib/storage";
import { Team, getCurrentTeam } from "@/lib/team";
import { STRAT_TYPES, Side, Strat, UTILITY_LABELS } from "@/lib/types";

export default function StratBookPage() {
  const router = useRouter();
  const [team, setTeam] = useState<Team | null>(null);
  const [strats, setStrats] = useState<Strat[] | null>(null);
  const [side, setSide] = useState<Side | "all">("all");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCurrentTeam()
      .then(async ({ team }) => {
        if (!team) return router.replace("/equipe");
        setTeam(team);
        setStrats(await listStrats(team.id));
      })
      .catch((e: Error) => setError(e.message));
  }, [router]);

  async function create(s: Side) {
    if (!team) return;
    try {
      const strat = await createStrat(team.id, s);
      router.push(`/strat/${strat.id}`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const shown = (strats ?? []).filter((s) => side === "all" || s.side === side);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Strat book</h1>
          <p className="text-sm text-zinc-400">
            {team?.name ?? "…"} · {MAPS.de_dust2.name} ·{" "}
            <Link href="/equipe" className="text-emerald-400 hover:underline">Équipe</Link>
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => create("T")} className="rounded bg-amber-600 px-4 py-2 font-semibold hover:bg-amber-500">
            + Strat T
          </button>
          <button onClick={() => create("CT")} className="rounded bg-sky-600 px-4 py-2 font-semibold hover:bg-sky-500">
            + Setup CT
          </button>
        </div>
      </header>

      <div className="flex gap-2 text-sm">
        {(["all", "T", "CT"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSide(s)}
            className={`rounded px-3 py-1 ${side === s ? "bg-zinc-700" : "bg-zinc-900 text-zinc-400"}`}
          >
            {s === "all" ? "Toutes" : s}
          </button>
        ))}
      </div>

      {error && <p className="rounded bg-red-950 p-2 text-sm text-red-300">{error}</p>}

      {strats === null ? (
        <p className="text-zinc-500">Chargement…</p>
      ) : shown.length === 0 ? (
        <p className="text-zinc-500">Aucune strat pour l&apos;instant. Crée ta première strat avec les boutons en haut.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {shown.map((s) => {
            const counts = s.elements.reduce<Record<string, number>>((acc, el) => {
              acc[el.kind] = (acc[el.kind] ?? 0) + 1;
              return acc;
            }, {});
            return (
              <li key={s.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/strat/${s.id}`} className="font-semibold hover:text-emerald-400">
                    {s.name}
                  </Link>
                  <span className={`rounded px-2 text-xs font-bold ${s.side === "T" ? "bg-amber-700" : "bg-sky-700"}`}>
                    {s.side}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  {STRAT_TYPES.find((t) => t.value === s.type)?.label} ·{" "}
                  {(["smoke", "flash", "molotov", "he"] as const)
                    .filter((k) => counts[k])
                    .map((k) => `${counts[k]} ${UTILITY_LABELS[k].toLowerCase()}`)
                    .join(", ") || "aucun utilitaire"}
                  {counts.path ? ` · ${counts.path} chemin(s)` : ""}
                </p>
                {s.description && <p className="mt-2 line-clamp-2 text-sm text-zinc-300">{s.description}</p>}
                <div className="mt-3 flex justify-end">
                  {confirmId === s.id ? (
                    <span className="flex gap-2 text-xs">
                      <button
                        onClick={async () => {
                          await deleteStrat(s.id);
                          setStrats((list) => list?.filter((x) => x.id !== s.id) ?? null);
                          setConfirmId(null);
                        }}
                        className="text-red-400 hover:underline"
                      >
                        Confirmer la suppression
                      </button>
                      <button onClick={() => setConfirmId(null)} className="text-zinc-400">Annuler</button>
                    </span>
                  ) : (
                    <button onClick={() => setConfirmId(s.id)} className="text-xs text-zinc-500 hover:text-red-400">
                      Supprimer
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
