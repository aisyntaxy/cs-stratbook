// Stockage des strats dans Supabase (table `strats`).
// La sécurité (qui voit quoi) est gérée par la RLS : un joueur ne voit que les strats de ses équipes.
import { DEFAULT_MAP } from "./maps";
import { createClient } from "./supabase/client";
import type { Side, Strat } from "./types";

type StratRow = {
  id: string;
  team_id: string;
  name: string;
  map: string;
  side: Side;
  type: Strat["type"];
  description: string;
  players: Strat["players"];
  elements: Strat["elements"];
  updated_at: string;
};

function fromRow(r: StratRow): Strat {
  return {
    id: r.id,
    teamId: r.team_id,
    name: r.name,
    map: r.map,
    side: r.side,
    type: r.type,
    description: r.description,
    players: r.players,
    elements: r.elements ?? [],
    updatedAt: r.updated_at,
  };
}

export function newId() {
  return crypto.randomUUID();
}

export async function listStrats(teamId: string): Promise<Strat[]> {
  const { data, error } = await createClient()
    .from("strats")
    .select("*")
    .eq("team_id", teamId)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data as StratRow[]).map(fromRow);
}

export async function getStrat(id: string): Promise<Strat | null> {
  const { data, error } = await createClient().from("strats").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? fromRow(data as StratRow) : null;
}

export async function saveStrat(strat: Strat): Promise<Strat> {
  const { data, error } = await createClient()
    .from("strats")
    .update({
      name: strat.name,
      map: strat.map,
      side: strat.side,
      type: strat.type,
      description: strat.description,
      players: strat.players,
      elements: strat.elements,
    })
    .eq("id", strat.id)
    .select()
    .single();
  if (error) throw error;
  return fromRow(data as StratRow);
}

export async function deleteStrat(id: string): Promise<void> {
  const { error } = await createClient().from("strats").delete().eq("id", id);
  if (error) throw error;
}

export async function createStrat(teamId: string, side: Side, map: string = DEFAULT_MAP): Promise<Strat> {
  const { data, error } = await createClient()
    .from("strats")
    .insert({
      team_id: teamId,
      name: side === "T" ? "Nouvelle strat T" : "Nouveau setup CT",
      map,
      side,
      type: side === "T" ? "exec" : "setup",
      players: { 1: "", 2: "", 3: "", 4: "", 5: "" }, // rôle / pseudo facultatif de chaque spawn
      elements: [],
    })
    .select()
    .single();
  if (error) throw error;
  return fromRow(data as StratRow);
}
