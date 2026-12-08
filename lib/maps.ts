// Config des maps. `scale` = unités du jeu par pixel sur une radar 1024px
// (valeurs du fichier overview de la map). Sert à calculer la taille réelle des smokes.
export type MapConfig = {
  id: string;
  name: string;
  radar: string; // chemin dans /public
  scale: number;
};

export const MAPS: Record<string, MapConfig> = {
  de_dust2: {
    id: "de_dust2",
    name: "Dust II",
    radar: "/maps/de_dust2.png",
    scale: 4.4,
  },
};

export const DEFAULT_MAP = "de_dust2";

const RADAR_PX = 1024;

// Convertit un rayon en unités du jeu en rayon normalisé (0 → 1)
export function unitsToNormalized(map: MapConfig, units: number) {
  return units / (map.scale * RADAR_PX);
}

// Rayons approximatifs en jeu
export const UTILITY_RADIUS_UNITS = {
  smoke: 144,
  molotov: 110,
  flash: 0,
  he: 0,
};
