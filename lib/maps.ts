// Config des maps du map pool (Active Duty CS2). `scale` = unités du jeu par pixel sur une radar 1024px
// (valeurs des fichiers resource/overviews/<map>.txt du jeu). Sert à calculer la taille réelle des smokes.
import type { Point, Side } from "./types";

export type MapConfig = {
  id: string;
  name: string;
  radar: string; // chemin dans /public
  scale: number;
  // Étages supplémentaires (même repère que la radar principale), ex : niveau inférieur de Nuke
  lowerLevels?: { name: string; radar: string }[];
  // 5 positions de spawn par camp (index 0 = spawn 1), coordonnées normalisées 0 → 1
  spawns: Record<Side, Point[]>;
};

const RADAR_PX = 1024;

// Positions en pixels de la radar 1024px → coordonnées normalisées
const px = (pts: [number, number][]): Point[] => pts.map(([x, y]) => ({ x: x / RADAR_PX, y: y / RADAR_PX }));

// 5 spawns à égale distance sur une ligne horizontale (pixels de la radar 1024px)
const line = (x1: number, x2: number, y: number): Point[] =>
  px([0, 1, 2, 3, 4].map((i) => [x1 + ((x2 - x1) * i) / 4, y] as [number, number]));

// Spawns : centrés sur CTSpawn / TSpawn des fichiers overview, alignés dans la zone verte de la radar
export const MAPS: Record<string, MapConfig> = {
  de_ancient: {
    id: "de_ancient",
    name: "Ancient",
    radar: "/maps/de_ancient.png",
    scale: 5,
    spawns: {
      T: px([[458, 886], [477, 886], [495, 886], [514, 886], [532, 886]]),
      CT: line(476, 561, 153), // à l'horizontale dans la zone verte
    },
  },
  de_anubis: {
    id: "de_anubis",
    name: "Anubis",
    radar: "/maps/de_anubis.png",
    scale: 5.22,
    spawns: {
      T: px([[497, 934], [516, 934], [535, 934], [555, 934], [574, 934]]),
      // CTSpawn du fichier overview d'Anubis est faux (0.61) : on utilise la zone verte de la radar
      CT: px([[372, 226], [401, 226], [430, 226], [458, 226], [487, 226]]),
    },
  },
  de_cache: {
    id: "de_cache",
    name: "Cache",
    radar: "/maps/de_cache.png",
    scale: 5.5,
    spawns: {
      T: px([[908, 541], [908, 568], [908, 596], [908, 624], [908, 652]]),
      CT: px([[90, 418], [90, 450], [90, 482], [90, 514], [90, 545]]),
    },
  },
  de_dust2: {
    id: "de_dust2",
    name: "Dust II",
    radar: "/maps/de_dust2.png",
    scale: 4.4,
    spawns: {
      T: line(318, 465, 915),
      CT: line(588, 660, 206),
    },
  },
  de_inferno: {
    id: "de_inferno",
    name: "Inferno",
    radar: "/maps/de_inferno.png",
    scale: 4.9,
    spawns: {
      T: px([[102, 646], [102, 666], [102, 686], [102, 706], [102, 726]]),
      CT: px([[922, 318], [922, 338], [922, 358], [922, 378], [922, 398]]),
    },
  },
  de_mirage: {
    id: "de_mirage",
    name: "Mirage",
    radar: "/maps/de_mirage.png",
    scale: 5,
    spawns: {
      T: px([[901, 329], [901, 348], [901, 368], [901, 388], [901, 408]]),
      CT: px([[319, 668], [319, 691], [319, 713], [319, 736], [319, 759]]),
    },
  },
  de_nuke: {
    id: "de_nuke",
    name: "Nuke",
    radar: "/maps/de_nuke.png",
    lowerLevels: [{ name: "Bas", radar: "/maps/de_nuke_lower.png" }],
    scale: 7,
    spawns: {
      T: px([[170, 567], [188, 567], [207, 567], [225, 567], [243, 567]]),
      CT: px([[795, 480], [816, 480], [836, 480], [857, 480], [877, 480]]),
    },
  },
};

// Ordre d'affichage des dossiers (map pool Active Duty, ordre alphabétique)
export const MAP_POOL = ["de_ancient", "de_anubis", "de_cache", "de_dust2", "de_inferno", "de_mirage", "de_nuke"];

export const DEFAULT_MAP = "de_dust2";

// Map d'une strat (repli sur Dust II si la map n'existe plus)
export function getMap(id: string): MapConfig {
  return MAPS[id] ?? MAPS[DEFAULT_MAP];
}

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

// Étages d'une map : 0 = niveau principal, puis les niveaux inférieurs éventuels
export function mapLevels(map: MapConfig): { name: string; radar: string }[] {
  return [{ name: "Haut", radar: map.radar }, ...(map.lowerLevels ?? [])];
}
