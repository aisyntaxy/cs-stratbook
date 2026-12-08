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
  lineupUrl?: string; // image ou vidéo du lineup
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
  label?: string;
  note?: string;
};

export type StratElement = UtilityElement | PathElement;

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

// Durée d'effet en secondes (pour la preview dans la timeline)
export const UTILITY_DURATION: Record<UtilityKind, number> = {
  smoke: 18,
  flash: 2,
  molotov: 7,
  he: 1,
};

export const ROUND_DURATION = 115; // 1:55
