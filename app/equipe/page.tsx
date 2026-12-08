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

  if (loading) return <div className="p-8 text-muted">Chargement…</div>;

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        {team ? (
          <Link href="/" className="text-sm text-muted hover:text-white">← Strat book</Link>
        ) : (
          <span />
        )}
        <button onClick={signOut} className="text-sm text-muted hover:text-white">Se déconnecter</button>
      </header>

      {error && <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}

      {team && (
        <section className="space-y-4 rounded-2xl border border-line bg-panel/90 shadow-xl shadow-black/20 p-5">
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
            <p className="text-xs text-muted">Code d&apos;invitation — à envoyer à tes coéquipiers</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <code className="rounded-lg bg-raised px-3 py-1.5 font-mono text-xl tracking-widest">{team.inviteCode}</code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(team.inviteCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="rounded-lg bg-raised px-3 py-1.5 text-sm hover:bg-line-strong"
              >
                {copied ? "Copié ✓" : "Copier"}
              </button>
              {team.role === "owner" && (
                <button
                  onClick={() => run(() => regenerateInviteCode(team.id))}
                  className="rounded-lg bg-raised px-3 py-1.5 text-sm hover:bg-line-strong"
                  title="L'ancien code ne marchera plus"
                >
                  Nouveau code
                </button>
              )}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs text-muted">Membres ({members.length})</p>
            <ul className="space-y-1">
              {members.map((m) => (
                <li key={m.userId} className="flex justify-between rounded-lg bg-raised px-3 py-1.5 text-sm">
                  <span>{m.pseudo || "Sans pseudo"}</span>
                  <span className="text-xs text-muted">{m.role === "owner" ? "Propriétaire" : "Membre"}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="text-right">
            {confirmLeave ? (
              <span className="space-x-3 text-sm">
                <button onClick={() => run(() => leaveTeam(team.id))} className="text-danger hover:underline">
                  Confirmer : quitter {team.name}
                </button>
                <button onClick={() => setConfirmLeave(false)} className="text-muted">Annuler</button>
              </span>
            ) : (
              <button onClick={() => setConfirmLeave(true)} className="text-sm text-muted hover:text-danger">
                Quitter l&apos;équipe
              </button>
            )}
          </div>
        </section>
      )}

      {!team && (
        <div>
          <h1 className="text-2xl font-bold">Bienvenue !</h1>
          <p className="text-sm text-muted">Crée ton équipe ou rejoins celle de tes coéquipiers avec leur code.</p>
        </div>
      )}

      <label className="block space-y-1">
        <span className="text-xs text-muted">Ton pseudo dans l&apos;équipe</span>
        <input className="input" placeholder="Ex : s1mple" value={pseudo} onChange={(e) => setPseudo(e.target.value)} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => createTeam(teamName, pseudo));
          }}
          className="space-y-2 rounded-2xl border border-line bg-panel/90 shadow-xl shadow-black/20 p-4"
        >
          <h2 className="font-semibold">Créer une équipe</h2>
          <input className="input" required placeholder="Nom de l'équipe" value={teamName} onChange={(e) => setTeamName(e.target.value)} />
          <button className="w-full rounded-xl bg-accent py-2 font-bold text-ground hover:brightness-110">Créer</button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => joinTeam(code, pseudo));
          }}
          className="space-y-2 rounded-2xl border border-line bg-panel/90 shadow-xl shadow-black/20 p-4"
        >
          <h2 className="font-semibold">Rejoindre une équipe</h2>
          <input
            className="input font-mono uppercase tracking-widest"
            required
            placeholder="CODE"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="w-full rounded-xl bg-ct py-2 font-bold text-ground hover:brightness-110">Rejoindre</button>
        </form>
      </div>
    </div>
  );
}
