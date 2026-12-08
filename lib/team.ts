// Équipes : liste de mes équipes, équipe active (mémorisée dans le navigateur), création / rejoindre.
import { createClient } from "./supabase/client";

export type Team = {
  id: string;
  name: string;
  inviteCode: string;
  role: "owner" | "member";
  pseudo: string;
};

export type TeamMember = { userId: string; pseudo: string; role: "owner" | "member" };

const CURRENT_KEY = "cs-stratbook:team";

type TeamRow = { id: string; name: string; invite_code: string };

export async function listMyTeams(): Promise<Team[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from("team_members")
    .select("role, pseudo, teams(id, name, invite_code)")
    .eq("user_id", user.id)
    .order("joined_at");
  if (error) throw error;
  return (data ?? []).flatMap((row) => {
    const t = row.teams as unknown as TeamRow | null;
    return t ? [{ id: t.id, name: t.name, inviteCode: t.invite_code, role: row.role, pseudo: row.pseudo }] : [];
  });
}

export function getCurrentTeamId(): string | null {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}

export function setCurrentTeamId(id: string | null) {
  try {
    if (id) localStorage.setItem(CURRENT_KEY, id);
    else localStorage.removeItem(CURRENT_KEY);
  } catch {
    /* rien */
  }
}

// Renvoie l'équipe active (ou la première), null si l'utilisateur n'a pas d'équipe
export async function getCurrentTeam(): Promise<{ team: Team | null; teams: Team[] }> {
  const teams = await listMyTeams();
  const saved = getCurrentTeamId();
  const team = teams.find((t) => t.id === saved) ?? teams[0] ?? null;
  setCurrentTeamId(team?.id ?? null);
  return { team, teams };
}

export async function createTeam(name: string, pseudo: string) {
  const { data, error } = await createClient().rpc("create_team", { team_name: name, my_pseudo: pseudo });
  if (error) throw error;
  setCurrentTeamId((data as TeamRow).id);
}

export async function joinTeam(code: string, pseudo: string) {
  const { data, error } = await createClient().rpc("join_team", { code, my_pseudo: pseudo });
  if (error) throw new Error(error.message.includes("invalide") ? "Code d'invitation invalide." : error.message);
  setCurrentTeamId((data as TeamRow).id);
}

export async function listMembers(teamId: string): Promise<TeamMember[]> {
  const { data, error } = await createClient()
    .from("team_members")
    .select("user_id, pseudo, role")
    .eq("team_id", teamId)
    .order("joined_at");
  if (error) throw error;
  return (data ?? []).map((m) => ({ userId: m.user_id, pseudo: m.pseudo, role: m.role }));
}

export async function regenerateInviteCode(teamId: string): Promise<string> {
  const { data, error } = await createClient().rpc("regenerate_invite_code", { t: teamId });
  if (error) throw error;
  return data as string;
}

export async function leaveTeam(teamId: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase.from("team_members").delete().eq("team_id", teamId).eq("user_id", user!.id);
  if (error) throw error;
  setCurrentTeamId(null);
}

export async function signOut() {
  await createClient().auth.signOut();
  setCurrentTeamId(null);
  window.location.href = "/login";
}
