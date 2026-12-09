// Icônes SVG maison (traits fins, 24×24)
type P = { className?: string };
const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export const IconSelect = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M5 3l14 8-6 1.5L10 19z" />
  </svg>
);

export const IconSmoke = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M7 17a4 4 0 0 1-.6-7.95A5 5 0 0 1 16 8a4 4 0 0 1 1 7.9" />
    <path d="M7 17h10" />
    <circle cx="9" cy="20" r="1" />
    <circle cx="14" cy="20.5" r="0.8" />
  </svg>
);

export const IconFlash = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const IconMolotov = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M12 21c-3.5 0-6-2.4-6-5.6 0-3.4 3-5.4 3.6-9.4 2 1.4 3.2 3.4 3.4 5.4.8-.6 1.4-1.6 1.6-2.8 1.8 1.6 3.4 4 3.4 6.8 0 3.2-2.5 5.6-6 5.6z" />
  </svg>
);

export const IconHE = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="14" r="6" />
    <path d="M10 8V5h4v3M14 5l3-2" />
  </svg>
);

export const IconPath = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="5" cy="19" r="2" />
    <path d="M7 18c4-1 3-6 7-7s4-4 4-6" />
    <path d="M15 5h3v3" />
  </svg>
);

export const IconPlay = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M7 4l13 8-13 8z" fill="currentColor" />
  </svg>
);

export const IconPause = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor" />
  </svg>
);

export const IconBack = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const IconTrash = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </svg>
);

export const IconCopy = ({ className }: P) => (
  <svg {...base} className={className}>
    <rect x="8" y="8" width="12" height="12" rx="2" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </svg>
);

export const IconUsers = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.8 3 2.6 3.5 5.2" />
  </svg>
);

export const UTILITY_ICONS = {
  smoke: IconSmoke,
  flash: IconFlash,
  molotov: IconMolotov,
  he: IconHE,
};

export const IconPlayer = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="7" r="3.5" />
    <path d="M5 21v-1.5A5.5 5.5 0 0 1 10.5 14h3a5.5 5.5 0 0 1 5.5 5.5V21" />
  </svg>
);

// Icône de n'importe quel élément (stuff, chemin, joueur)
export const ELEMENT_ICONS = { ...UTILITY_ICONS, path: IconPath, player: IconPlayer };

// Flèche « annuler » (retournée horizontalement pour « rétablir »)
export const IconUndo = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);
