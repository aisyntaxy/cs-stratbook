// Coordonnées normalisées : 0 = bord gauche/haut de la radar, 1 = bord droit/bas
export type Point = { x: number; y: number };

export type Side = "T" | "CT";
export type StratType = "exec" | "rush" | "default" | "fake" | "setup" | "retake" | "eco";
export type UtilityKind = "smoke" | "flash" | "molotov" | "he";
export type PlayerSlot = 1 | 2 | 3 | 4 | 5;

export type UtilityElement = {
  id: string;
  kind: UtilityKind;
  player: PlayerSlot;
  at: Point; // point d'impact
  from?: Point; // position du lanceur (optionnel)
  time: number; // secondes depuis le début du round
  label?: string; // ex: "Smoke CT"
  lineupUrl?: string; // lien externe (YouTube, image…)
  clipPath?: string; // clip uploadé dans Supabase Storage (bucket "lineups")
  level?: number; // étage (absent = niveau principal ; 1 = niveau inférieur de Nuke)
  note?: string;
};

export type PathElement = {
  id: string;
  kind: "path";
  player: PlayerSlot;
  points: Point[];
  startTime: number;
  endTime: number;
  style: "rush" | "walk";
  level?: number; // étage (absent = niveau principal)
  label?: string;
  note?: string;
};

// Position d'un joueur sur la map (ex : où il hold, où il se place à tel moment)
export type PlayerElement = {
  id: string;
  kind: "player";
  player: PlayerSlot;
  at: Point;
  time: number; // secondes depuis le début du round : moment où il est en place
  facing?: number; // direction du regard en degrés, sur la radar (0 = droite, 90 = bas, 180 = gauche, -90 = haut)
  level?: number; // étage (absent = niveau principal)
  label?: string; // ex: "Hold long", "Entry"
  note?: string;
};

export type StratElement = UtilityElement | PathElement | PlayerElement;

// Éléments posés en un point (stuffs + joueurs), par opposition aux chemins
export type PointElement = UtilityElement | PlayerElement;

export type Strat = {
  id: string;
  teamId: string;
  name: string;
  map: string; // ex: "de_dust2"
  side: Side;
  type: StratType;
  description: string;
  players: Record<PlayerSlot, string>; // rôle / pseudo de chaque joueur
  elements: StratElement[];
  updatedAt: string;
};

export const PLAYER_SLOTS: PlayerSlot[] = [1, 2, 3, 4, 5];

// Rôle / pseudo facultatif d'un spawn (les anciens noms par défaut « Joueur N » sont ignorés)
export function spawnRole(players: Record<PlayerSlot, string>, slot: PlayerSlot) {
  const name = players[slot]?.trim() ?? "";
  return /^joueur \d$/i.test(name) ? "" : name;
}

// Nom affiché : « Spawn 2 » ou « Spawn 2 · AWP »
export function spawnName(players: Record<PlayerSlot, string>, slot: PlayerSlot) {
  const role = spawnRole(players, slot);
  return role ? `Spawn ${slot} · ${role}` : `Spawn ${slot}`;
}

export const PLAYER_COLORS: Record<PlayerSlot, string> = {
  1: "#60a5fa", // bleu
  2: "#f472b6", // rose
  3: "#4ade80", // vert
  4: "#facc15", // jaune
  5: "#c084fc", // violet
};

export const STRAT_TYPES: { value: StratType; label: string }[] = [
  { value: "exec", label: "Exécution" },
  { value: "rush", label: "Rush" },
  { value: "default", label: "Default" },
  { value: "fake", label: "Fake" },
  { value: "setup", label: "Setup (CT)" },
  { value: "retake", label: "Retake" },
  { value: "eco", label: "Éco" },
];

export const UTILITY_LABELS: Record<UtilityKind, string> = {
  smoke: "Smoke",
  flash: "Flash",
  molotov: "Molotov",
  he: "HE",
};

// Couleur de chaque type d'utilitaire (timeline, déroulé, miniatures)
export const UTILITY_COLORS: Record<UtilityKind, string> = {
  smoke: "#c9ced6",
  flash: "#f4e27a",
  molotov: "#f08a3c",
  he: "#e5534b",
};

// Durée d'effet en secondes (pour la preview dans la timeline)
export const UTILITY_DURATION: Record<UtilityKind, number> = {
  smoke: 18,
  flash: 2,
  molotov: 7,
  he: 1,
};

export const ROUND_DURATION = 115; // 1:55

// ---- Helpers communs à tous les types d'éléments ----
export type ElementKind = StratElement["kind"];

export const ELEMENT_LABELS: Record<ElementKind, string> = {
  ...UTILITY_LABELS,
  path: "Chemin",
  player: "Joueur",
};

export function isUtility(el: StratElement): el is UtilityElement {
  return el.kind !== "path" && el.kind !== "player";
}

// Couleur de l'icône : couleur du stuff, ou couleur du spawn pour un chemin / un joueur
export function elementColor(el: StratElement) {
  return isUtility(el) ? UTILITY_COLORS[el.kind] : PLAYER_COLORS[el.player];
}
