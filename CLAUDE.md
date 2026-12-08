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

---

## 🎯 Description du projet

Application web de création de **strat book Counter-Strike 2** pour une équipe :
- Éditeur visuel sur la radar de la map : smokes, flashs, molotovs, HE, chemins de rush
- Preview des smokes (zone couverte + lineup image / vidéo)
- Timings par joueur (T et CT) avec une timeline qu'on peut faire défiler
- Strat book partagé avec l'équipe (Supabase — étape 3)

---

## 🛠️ Stack technique

| Rôle | Outil |
|---|---|
| Pages + API | Next.js 16 (App Router, TypeScript) |
| Styles | Tailwind CSS 4 |
| Dessin sur la map | SVG (coordonnées normalisées 0 → 1) |
| Base de données + Auth | Supabase (étape 3) |
| Hébergement | Vercel (plus tard) |

---

## 📁 Arborescence

```
cs-stratbook/
├── app/
│   ├── page.tsx               ← Liste des strats (le strat book)
│   └── strat/[id]/page.tsx    ← Éditeur d'une strat
├── components/
│   ├── StratEditor.tsx        ← Écran éditeur (outils + map + timeline + inspecteur)
│   ├── MapCanvas.tsx          ← Radar + dessin SVG des éléments
│   ├── Timeline.tsx           ← Curseur de temps + lignes par joueur
│   └── Inspector.tsx          ← Détail de l'élément sélectionné (timing, lineup…)
├── lib/
│   ├── types.ts               ← Types Strat, StratElement, Side…
│   ├── maps.ts                ← Config des maps (radar, échelle, rayons utilitaires)
│   └── storage.ts             ← Sauvegarde (localStorage → Supabase à l'étape 3)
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
| 4 | Lineups : upload image/vidéo (Supabase Storage) | ⏳ À faire |
| 5 | Autres maps du map pool | ⏳ À faire |
| 6 | Mode présentation / animation du round | ⏳ À faire |
| 7 | GitHub + Vercel | ⏳ À faire |

---

## 🔧 Points techniques importants

- **Next.js épinglé en 16.1.6** (comme stock-boutique) : Windows Smart App Control bloque le binaire natif `@next/swc-win32-x64-msvc` des versions plus récentes (« An Application Control policy has blocked this file »). Ne pas mettre à jour Next sans vérifier que `npm run dev` démarre. ESLint reste en v9.
- **Next.js 16** : lire `node_modules/next/dist/docs/` en cas de doute (voir AGENTS.md). `params` des pages est une Promise.
- **Radar** : l'image doit être placée dans `public/maps/de_dust2.png` (carrée, 1024×1024). À extraire des fichiers du jeu (CS2 → `pak01_dir.vpk` → `panorama/images/overheadmaps/de_dust2_radar_psd.png`) avec Source 2 Viewer. Sans image, l'éditeur affiche une grille.
- **Rayon des smokes** : ~144 unités en jeu, converti via l'échelle de la radar (`scale` dans `lib/maps.ts`).
- **Stockage** : tout passe par `lib/storage.ts` (Supabase, table `strats`).
- **Supabase** : schéma complet dans `supabase/schema.sql` (à coller dans le SQL Editor, relançable). Tables `teams`, `team_members`, `strats` avec vraies clés étrangères. Sécurité 100 % RLS via `is_team_member()` / `is_team_owner()` ; création / rejoindre une équipe uniquement par les fonctions `create_team()` / `join_team()`.
- **Clés** : nouveau format Supabase → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`). La secret key n'est **pas** utilisée (pas de route API serveur pour l'instant).
- **Auth** : email + mot de passe, page `/login`, `proxy.ts` redirige vers `/login` si pas connecté. Lien de confirmation email → `/auth/callback`. Site URL Supabase = `http://localhost:3001`.
- **Équipe active** : mémorisée dans le navigateur (`localStorage` `cs-stratbook:team`), gérée dans `lib/team.ts`. Page `/equipe` : créer / rejoindre par code / membres / quitter.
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
