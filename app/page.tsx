"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { IconUsers } from "@/components/icons";
import { MAPS, MAP_POOL } from "@/lib/maps";
import { listStrats } from "@/lib/storage";
import { Team, getCurrentTeam } from "@/lib/team";
import { Strat } from "@/lib/types";

// Accueil du strat book : un dossier par map du map pool
export default function MapFoldersPage() {
  const router = useRouter();
  const [team, setTeam] = useState<Team | null>(null);
  const [strats, setStrats] = useState<Strat[] | null>(null);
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

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight">Strat book</h1>
        <p className="mt-1 flex items-center gap-2 text-sm text-muted">
          <span className="font-semibold text-ink">{team?.name ?? "…"}</span>
          <span className="h-1 w-1 rounded-full bg-line-strong" />
          Map pool Active Duty
          <span className="h-1 w-1 rounded-full bg-line-strong" />
          <Link href="/equipe" className="flex items-center gap-1 text-accent hover:underline">
            <IconUsers className="h-3.5 w-3.5" /> Équipe
          </Link>
        </p>
      </header>

      {error && <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{error}</p>}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MAP_POOL.map((id) => {
          const map = MAPS[id];
          const mine = strats?.filter((s) => s.map === id) ?? [];
          const t = mine.filter((s) => s.side === "T").length;
          const ct = mine.length - t;
          return (
            <li key={id}>
              <Link
                href={`/map/${id}`}
                className="group block overflow-hidden rounded-2xl border border-line bg-panel/90 shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:border-line-strong"
              >
                <div className="relative aspect-square overflow-hidden bg-ground">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={map.radar}
                    alt={`Radar de ${map.name}`}
                    className="h-full w-full object-contain p-3 opacity-80 transition duration-300 group-hover:scale-105 group-hover:opacity-100"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-panel via-transparent to-transparent" />
                </div>
                <div className="flex items-center justify-between gap-2 p-4 pt-1">
                  <h2 className="text-lg font-bold">{map.name}</h2>
                  {strats === null ? (
                    <span className="text-xs text-muted">…</span>
                  ) : mine.length === 0 ? (
                    <span className="text-xs text-muted">Vide</span>
                  ) : (
                    <span className="flex gap-1 text-[11px] font-semibold">
                      {t > 0 && <span className="rounded-md bg-t-soft px-2 py-0.5 text-t">{t} T</span>}
                      {ct > 0 && <span className="rounded-md bg-ct-soft px-2 py-0.5 text-ct">{ct} CT</span>}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
