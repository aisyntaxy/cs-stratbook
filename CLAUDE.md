@AGENTS.md

# 🎯 CS Stratbook — Contexte Projet

> Ce fichier est lu automatiquement par Claude Code à chaque session. Ne pas supprimer.

## 🤖 Instructions pour Claude Code

- Toujours lire ce fichier en entier avant de commencer à coder
- Expliquer ce que tu fais avant de le faire, en langage simple
- Poser des questions courtes pour vérifier la compréhension
- Travailler étape par étape, ne pas enchaîner trop d'actions à la fois
- Mettre à jour la colonne "Statut" du tableau de développement quand une étape est terminée
- En cas de doute sur une fonctionnalité, demander confirmation avant de coder
- **Ne jamais push automatiquement** — uniquement quand l'utilisateur le demande explicitement
- **Git** : repo privé `https://github.com/aisyntaxy/cs-stratbook`, une seule branche `main` → `git push origin main`

---

## 🎯 Description du projet

Application web de création de **strat book Counter-Strike 2** pour une équipe :
- Éditeur visuel sur la radar de la map : smokes, flashs, molotovs, HE, chemins de rush
- Preview des smokes (zone couverte + lineup image / vidéo)
- Timings par joueur (T et CT) avec une timeline qu'on peut faire défiler
- Strat book partagé avec l'équipe (Supabase), rangé par map
- Spawns 1-5, joueurs placés avec cône de vision, clips de lineup

---

## 🛠️ Stack technique

| Rôle | Outil |
|---|---|
| Pages + API | Next.js 16 (App Router, TypeScript) |
| Styles | Tailwind CSS 4 |
| Dessin sur la map | SVG (viewBox 0 → 1000, coordonnées stockées normalisées 0 → 1) |
| Base de données + Auth + Storage | Supabase |
| Hébergement | Vercel → https://cs-stratbook.vercel.app (déploiement auto à chaque push sur `main`) |

---

## 📁 Arborescence

```
cs-stratbook/
├── app/
│   ├── page.tsx               ← Accueil : un dossier par map du map pool
│   ├── map/[map]/page.tsx     ← Dossier d'une map (id = de_dust2, de_nuke…) → components/StratList.tsx
│   ├── login/ · equipe/ · auth/callback/  ← Connexion, gestion d'équipe
│   └── strat/[id]/page.tsx    ← Éditeur d'une strat
├── components/
│   ├── StratEditor.tsx        ← Écran éditeur (outils + map + timeline + inspecteur)
│   ├── MapCanvas.tsx          ← Radar + dessin SVG des éléments
│   ├── Timeline.tsx           ← Point glissable (temps) + une ligne par spawn
│   ├── StratList.tsx          ← Liste des strats d'une map (filtres T/CT, recherche)
│   ├── StratThumbnail.tsx     ← Mini-aperçu d'une strat dans la liste
│   ├── ClipPreview.tsx        ← Aperçu du clip en bas à gauche de la map + plein écran
│   ├── ClipUploader.tsx       ← Envoi d'un clip de lineup (inspecteur)
│   ├── Inspector.tsx          ← Détail de l'élément sélectionné (timing, lineup…)
│   └── icons.tsx              ← Icônes SVG + ELEMENT_ICONS
├── lib/
│   ├── types.ts               ← Types Strat, StratElement, Side…
│   ├── maps.ts                ← Config des maps (radar, échelle, rayons utilitaires)
│   ├── storage.ts             ← Lecture / sauvegarde des strats (Supabase)
│   ├── team.ts                ← Équipe active
│   ├── supabase/              ← Clients Supabase (navigateur + serveur)
│   ├── clips.ts               ← Upload + liens signés des clips (Storage)
│   ├── geometry.ts            ← Simplification RDP + courbe Catmull-Rom
│   └── walkmask.ts            ← Murs de la radar → recentrage des tracés
├── supabase/                  ← schema.sql + 02-storage-lineups.sql (à coller dans le SQL Editor)
├── scripts/                   ← Extraction des radars depuis les fichiers de CS2
└── public/maps/               ← Radars des maps (ex: de_dust2.png)
```

---

## 🧠 Modèle de données (côté app)

- **Strat** : nom, map, côté (T/CT), type (exec, rush, default, retake, setup…), description, éléments
- **Élément utilitaire** (smoke / flash / molotov / he) : point d'impact, point de lancer (optionnel), joueur (1-5), temps (secondes depuis le début du round), lien lineup (image ou vidéo), note
- **Chemin** : liste de points, joueur, temps de départ, temps d'arrivée, style (rush / marche)
- Les coordonnées sont **normalisées entre 0 et 1** → on peut changer l'image de radar sans casser les strats
- Le temps est stocké en **secondes depuis le début du round** (0 = freeze time fini), affiché en compte à rebours (1:55 → 0:00)

---

## 🗺️ Ordre de développement

| Étape | Tâche | Statut |
|---|---|---|
| 1 | Setup Next.js + CLAUDE.md | ✅ Terminé |
| 2 | Éditeur de strat sur Dust2 (local) : utilitaires, chemins, timeline, preview | ✅ Terminé (v0) |
| 3 | Supabase : comptes, équipe, strats partagées | ✅ Terminé |
| 4 | Lineups : upload image/vidéo (Supabase Storage) | ✅ Terminé |
| 5 | Autres maps du map pool (7 maps Active Duty + dossiers par map) | ✅ Terminé |
| 6 | Mode présentation / animation du round | ⏳ À faire |
| 7 | GitHub + Vercel | ✅ Terminé — https://cs-stratbook.vercel.app |

---

## 🔧 Points techniques importants

- **Next.js épinglé en 16.1.6** (comme stock-boutique) : Windows Smart App Control bloque le binaire natif `@next/swc-win32-x64-msvc` des versions plus récentes (« An Application Control policy has blocked this file »). Ne pas mettre à jour Next sans vérifier que `npm run dev` démarre. ESLint reste en v9.
- **Next.js 16** : lire `node_modules/next/dist/docs/` en cas de doute (voir AGENTS.md). `params` des pages est une Promise.
- **Radars** : `public/maps/<map>.png` (1024×1024), extraites directement des fichiers de CS2 installé, sans outil externe :
  ```bash
  G="C:/Program Files (x86)/Steam/steamapps/common/Counter-Strike Global Offensive/game/csgo"
  node scripts/vpk-extract.mjs "$G" "panorama/images/overheadmaps/de_mirage_radar_psd.vtex_c" tmp.vtex_c
  node scripts/vtex-to-png.mjs tmp.vtex_c public/maps/de_mirage.png
  node scripts/vpk-extract.mjs "$G" "resource/overviews/de_mirage.txt" tmp.txt   # → valeur "scale" pour lib/maps.ts
  ```
  `vtex-to-png.mjs` gère le format BGRA8888 compressé LZ4 (celui des radars CS2). Sans image, l'éditeur affiche une grille.
  Dust2 : scale 4.4, pos_x -2476, pos_y 3239.
- **Rayon des smokes** : ~144 unités en jeu, converti via l'échelle de la radar (`scale` dans `lib/maps.ts`).
- **Stockage** : tout passe par `lib/storage.ts` (Supabase, table `strats`).
- **Supabase** : schéma complet dans `supabase/schema.sql` (à coller dans le SQL Editor, relançable). Tables `teams`, `team_members`, `strats` avec vraies clés étrangères. Sécurité 100 % RLS via `is_team_member()` / `is_team_owner()` ; création / rejoindre une équipe uniquement par les fonctions `create_team()` / `join_team()`.
- **Clés** : nouveau format Supabase → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`). La secret key n'est **pas** utilisée (pas de route API serveur pour l'instant).
- **Auth** : email + mot de passe, page `/login`, `proxy.ts` redirige vers `/login` si pas connecté. Lien de confirmation email → `/auth/callback` (adresse prise depuis `window.location.origin`). Supabase → Authentication → URL Configuration : Site URL = `https://cs-stratbook.vercel.app`, Redirect URLs = `https://cs-stratbook.vercel.app/**` + `http://localhost:3001/**`.
- **Vercel** : projet `cs-stratbook` (équipe aisyntaxy's projects), variables `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Production et Preview). Pas d'intégration Supabase Vercel.
- **Équipe active** : mémorisée dans le navigateur (`localStorage` `cs-stratbook:team`), gérée dans `lib/team.ts`. Page `/equipe` : créer / rejoindre par code / membres / quitter.
- **Clips de lineup** : bucket Supabase Storage privé `lineups` (SQL : `supabase/02-storage-lineups.sql`), chemin `<team_id>/<strat_id>/<uuid>.<ext>`, 50 Mo max, lus via liens signés (1 h) dans `lib/clips.ts`. Champ `clipPath` sur les utilitaires. Les clips sont supprimés avec l'élément ou la strat.
- **Chemins** : points de contrôle stockés simplifiés (RDP), affichés en courbe Catmull-Rom (`lib/geometry.ts`) — même courbe pour l'affichage, l'animation et le calcul de durée. Tracé à main levée uniquement (clic maintenu). Les points qui mordent sur un mur sont légèrement recentrés (`lib/walkmask.ts` : murs = pixels transparents de la radar, champ de distance 256×256, déplacement max ~2 % de la map) puis lissés.
- **Map pool** (déc. 2026, source : `gamemodes.txt` du jeu + Premier) : Ancient, Anubis, Cache, Dust II, Inferno, Mirage, Nuke → `MAPS` / `MAP_POOL` dans `lib/maps.ts`. `scale` et centres des spawns (`CTSpawn_x/y`, `TSpawn_x/y`) lus dans `resource/overviews/<map>.txt`. Étages : `lowerLevels` dans `MapConfig` (Nuke : `de_nuke_lower.png`, même repère que la radar principale), champ `level` sur les éléments (absent = niveau principal), bouton Haut/Bas sur la map, spawns uniquement sur le niveau principal. Anubis : `CTSpawn` du fichier overview faux → spawns CT placés d'après la zone verte de la radar. Pour une nouvelle map : extraire radar + overview (commandes ci-dessus), placer 5 spawns par camp dans la zone verte de la radar.
- **Spawns** : on parle en « Spawn 1-5 » (champ `player` = numéro du spawn ; `players` = rôle facultatif, les anciens « Joueur N » sont ignorés via `spawnRole()`). 5 positions par camp dans `MAPS[...].spawns` (Dust2 : réparties à égale distance dans les zones vertes de la radar). Un tracé commencé sur un carré de spawn part pile du spawn et lui est attribué. Tous les éléments (stuffs et chemins) sont masqués sauf ceux des spawns cliqués (`focusSpawns`, Shift+clic = plusieurs), les sélectionnés, et tout pendant la lecture du round (`playing`) ou avec le bouton « Afficher tous les stuffs » (`showAll`, qui remet aussi la timeline en « Tout afficher »). Bouger la timeline ne fait PAS réapparaître les autres spawns. Plusieurs spawns choisis + tracé d'un chemin = une copie du chemin par spawn, chacune partant de son carré si le tracé commence sur un spawn.
- **Dupliquer une strat** : bouton copie sur la carte de la liste → `duplicateStrat()` (`lib/storage.ts`) : nouveaux ids, nom « (copie) », clips recopiés dans le dossier de la copie (`copyClips()`).
- **Joueurs placés** : élément `kind: "player"` (position + spawn + temps « en place à » + nom + note), outil Joueur (touche J), rond numéroté à la couleur du spawn, déplaçable. Direction du regard `facing` (degrés, 0 = droite, 90 = bas) : cône de vision ; se règle en cliquant-glissant à la pose, avec la poignée blanche (joueur seul sélectionné) (pas de réglage dans l’inspecteur). Helpers communs : `ELEMENT_LABELS`, `ELEMENT_ICONS`, `elementColor()`, `isUtility()`.
- **Timeline** : point rond à faire glisser sur un rail (ou clic sur la règle, pas de 0,5 s ; flèches ← → = 1 s une fois le point cliqué). `previewTime` = temps affiché, `null` = mode « Tout afficher » (point gris). La map n'affiche que ce qui existe à ce temps-là. Bouton « Jouer le round » = lecture en temps réel.
- **Aperçu des clips** : quand un utilitaire avec clip est sélectionné, `ClipPreview` s'affiche en bas à gauche de la map (clic = plein écran, Échap pour fermer). Petit badge sur les utilitaires qui ont un clip. L'app ne recompresse pas les vidéos → la qualité dépend du fichier envoyé.
- **Annuler / rétablir** : Ctrl+Z / Ctrl+Y (ou Ctrl+Maj+Z) + 2 boutons en haut de l'éditeur. Historique de la strat dans `StratEditor` (`past` / `future`, 100 étapes max, changements à < 500 ms regroupés, changements identiques ignorés). Les clips d'un élément effacé ou remplacé restent dans le Storage (pour que Ctrl+Z les retrouve) et partent avec la strat.
- **Sélection** : `selectedIds` (multi), rectangle de sélection sur la map, Shift+clic, Ctrl+A, Suppr.
- **Édition simultanée** : pas encore gérée (le dernier qui enregistre gagne). À faire plus tard avec Supabase Realtime.

---

## 🚀 Lancer en local

```bash
npm install
npm run dev
# → http://localhost:3001 (3000 est pris par stock-boutique)
```

## 📝 Notes développeur

- Le projet est développé par quelqu'un avec TDAH — explications claires, étapes courtes
- Toujours expliquer ce que tu fais avant de le faire
- Ne jamais pusher sans que l'utilisateur le demande explicitement
