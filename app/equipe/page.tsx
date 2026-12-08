"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Team,
  TeamMember,
  createTeam,
  getCurrentTeam,
  joinTeam,
  leaveTeam,
  listMembers,
  regenerateInviteCode,
  setCurrentTeamId,
  signOut,
} from "@/lib/team";

export default function TeamPage() {
  const [team, setTeam] = useState<Team | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  // formulaires
  const [pseudo, setPseudo] = useState("");
  const [teamName, setTeamName] = useState("");
  const [code, setCode] = useState("");

  async function reload() {
    setLoading(true);
    try {
      const res = await getCurrentTeam();
      setTeam(res.team);
      setTeams(res.teams);
      setMembers(res.team ? await listMembers(res.team.id) : []);
    } catch (e) {
      setError((e as Error).message);
    }
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, []);

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (loading) return <div className="p-8 text-zinc-500">Chargement…</div>;

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        {team ? (
          <Link href="/" className="text-sm text-zinc-400 hover:text-white">← Strat book</Link>
        ) : (
          <span />
        )}
        <button onClick={signOut} className="text-sm text-zinc-400 hover:text-white">Se déconnecter</button>
      </header>

      {error && <p className="rounded bg-red-950 p-2 text-sm text-red-300">{error}</p>}

      {team && (
        <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-2xl font-bold">{team.name}</h1>
            {teams.length > 1 && (
              <select
                className="input w-auto"
                value={team.id}
                onChange={(e) => {
                  setCurrentTeamId(e.target.value);
                  reload();
                }}
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <p className="text-xs text-zinc-400">Code d&apos;invitation — à envoyer à tes coéquipiers</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <code className="rounded bg-zinc-900 px-3 py-1.5 font-mono text-xl tracking-widest">{team.inviteCode}</code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(team.inviteCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="rounded bg-zinc-800 px-3 py-1.5 text-sm hover:bg-zinc-700"
              >
                {copied ? "Copié ✓" : "Copier"}
              </button>
              {team.role === "owner" && (
                <button
                  onClick={() => run(() => regenerateInviteCode(team.id))}
                  className="rounded bg-zinc-800 px-3 py-1.5 text-sm hover:bg-zinc-700"
                  title="L'ancien code ne marchera plus"
                >
                  Nouveau code
                </button>
              )}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs text-zinc-400">Membres ({members.length})</p>
            <ul className="space-y-1">
              {members.map((m) => (
                <li key={m.userId} className="flex justify-between rounded bg-zinc-900 px-3 py-1.5 text-sm">
                  <span>{m.pseudo || "Sans pseudo"}</span>
                  <span className="text-xs text-zinc-500">{m.role === "owner" ? "Propriétaire" : "Membre"}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="text-right">
            {confirmLeave ? (
              <span className="space-x-3 text-sm">
                <button onClick={() => run(() => leaveTeam(team.id))} className="text-red-400 hover:underline">
                  Confirmer : quitter {team.name}
                </button>
                <button onClick={() => setConfirmLeave(false)} className="text-zinc-400">Annuler</button>
              </span>
            ) : (
              <button onClick={() => setConfirmLeave(true)} className="text-sm text-zinc-500 hover:text-red-400">
                Quitter l&apos;équipe
              </button>
            )}
          </div>
        </section>
      )}

      {!team && (
        <div>
          <h1 className="text-2xl font-bold">Bienvenue !</h1>
          <p className="text-sm text-zinc-400">Crée ton équipe ou rejoins celle de tes coéquipiers avec leur code.</p>
        </div>
      )}

      <label className="block space-y-1">
        <span className="text-xs text-zinc-400">Ton pseudo dans l&apos;équipe</span>
        <input className="input" placeholder="Ex : s1mple" value={pseudo} onChange={(e) => setPseudo(e.target.value)} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => createTeam(teamName, pseudo));
          }}
          className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
        >
          <h2 className="font-semibold">Créer une équipe</h2>
          <input className="input" required placeholder="Nom de l'équipe" value={teamName} onChange={(e) => setTeamName(e.target.value)} />
          <button className="w-full rounded bg-emerald-600 py-1.5 font-semibold hover:bg-emerald-500">Créer</button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => joinTeam(code, pseudo));
          }}
          className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
        >
          <h2 className="font-semibold">Rejoindre une équipe</h2>
          <input
            className="input font-mono uppercase tracking-widest"
            required
            placeholder="CODE"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="w-full rounded bg-sky-600 py-1.5 font-semibold hover:bg-sky-500">Rejoindre</button>
        </form>
      </div>
    </div>
  );
}
