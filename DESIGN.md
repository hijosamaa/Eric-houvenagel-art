# DESIGN.md — Eric Houvenagel, galerie contemporaine & rotonde 3D

Source de vérité du nouveau projet (refonte de zéro sur la branche `refonte-v2`). Ce document fige toutes les décisions validées lors du brainstorming design, typographique, UX, fonctionnel et architectural.

---

## 1. Vision & Objectifs

Offrir un écrin numérique d'exception pour les huiles et aquarelles d'**Eric Houvenagel**, pensé comme une monographie d'art parisienne reliée à une **rotonde circulaire lisse et lumineuse en 3D**.

Objectifs prioritaires :
1. **Mettre en valeur le prestige et l'univers de l'artiste** (portfolio / vitrine d'exception).
2. **Servir de catalogue complet et lisible** par série thématique et par technique (huile / aquarelle).
3. **Offrir une expérience mémorable, partageable et accessible à tous** (PC, tablette, mobile — y compris pour un public peu familier de la 3D ou plus âgé).

---

## 2. Système visuel & Design Tokens

- **Direction artistique** : **Classique éditorial parisien** — monographie d'art lumineuse, grands espaces de respiration, hiérarchie silencieuse et lisibilité irréprochable.
- **Unité Landing ↔ 3D** : Même langage visuel (blancs galerie lumineux, typographies identiques, angles vifs `0px`, cartels de musée) et transitions directes entre la page et la rotonde.

### 2.1 Palette — Papier chaud & albâtre galerie

| Token | Valeur | Rôle |
|---|---|---|
| `--bg` | `#F8F5F0` | Fond de page principal (papier d'archive chaud) |
| `--surface` | `#EFEBE3` | Surfaces douces, chapitres, fonds de cartel |
| `--wall` | `#F7F6F2` | Murs courbes lisses blanc galerie / albâtre pur dans la rotonde 3D |
| `--ink` | `#1E1D1B` | Titres, textes principaux, bouton primaire |
| `--muted` | `#5F5A52` | Cartels, métadonnées, légendes (contraste renforcé pour le confort de lecture) |
| `--line` | `#DDD6C9` | Filets fins de `1px`, séparateurs |
| `--accent` | `#33566E` | Bleu ardoise très discret (tiré des marines) — signal de position / lien actif |

### 2.2 Typographie

- **Titres & éditorial** : **`Cormorant Garamond`** (serif fin, littéraire, esprit maison d'édition d'art).
- **Cartels, interface & navigation** : **`Inter`** (sans-serif net, ultra-lisible).
- **Taille minimale** : `13–14 px` minimum sur les éléments de navigation et cartels (jamais de micro-texte difficile à lire).

### 2.3 Finitions & géométrie d'interface

- **Angles vifs (`border-radius: 0px`)** sur les images, cadres, boutons, panneaux et cartels — esprit papier et cadre d'exposition.
- **Filets fins de `1px`** (`--line`) et espaces blancs généreux plutôt que des ombres portées lourdes.
- **Zones tactiles généreuses** : au moins **`44 × 44 px`** cliquables/tactiles sur tous les contrôles PC et mobile.

### 2.4 Rythme & animations

- **Mouvements lents & muséaux** : apparitions douces au scroll (fade + léger glissement vertical), zoom subtil au survol des toiles, transition fondue fluide à l'entrée et à la sortie de la galerie 3D.
- Respect strict de **`prefers-reduced-motion`**.

---

## 3. Architecture de la Landing Page

Deux expériences complémentaires : une landing page éditoriale forte et une visite 3D plein écran accessible en un clic (et depuis chaque œuvre ou série).

### 3.1 Hero éditorial plein écran
- Mise en scène asymétrique d'une œuvre majeure en grand format.
- Titre serif (`Cormorant Garamond`) **Eric Houvenagel** et sous-titre sobre **Huile & aquarelle**.
- Deux actions claires (`0px`) :
  - **« Explorer les œuvres »** (fond `#1E1D1B`, texte `#F8F5F0`).
  - **« Entrer dans la galerie 3D »** (filet fin `1px`).

### 3.2 Parcours par chapitres / séries
- Les 4 séries thématiques (**Marines & Bretagne**, **Architectures**, **Paysages**, **Figures**) sont présentées comme des chapitres d'exposition.
- **Accrochage asymétrique** respectant les proportions réelles des tableaux (sans grille rigide).
- Bouton **« Visiter cette salle en 3D »** propre à chaque chapitre, ouvrant la rotonde directement face au quadrant correspondant.
- Filtre discret par technique (**Toutes / Huiles / Aquarelles**).

### 3.3 Vue détaillée d'une œuvre (« Voir en grand »)
- **Mode contemplation plein écran** avec **zoom HD** : pincement tactile / molette **et** boutons visibles **`+` / `−` / `Réinitialiser`** pour les visiteurs moins habitués aux gestes cachés.
- **Bouton « Voir dans la galerie 3D »** qui téléporte directement devant le tableau accroché dans la rotonde.
- Cartouche muséal clair (titre, année si renseignée, technique, dimensions, série, description) + boutons `Précédent` / `Suivant` explicites.

### 3.4 Section « L'Artiste & Démarche »
- Section sobre et élégante en bas de page, alimentée dynamiquement par `data/site.json`.
- **Règle absolue** : tout champ encore marqué `TODO` dans `data/site.json` est masqué proprement — aucun texte provisoire ni fictif n'apparaît jamais en production.

---

## 4. Architecture de la Visite 3D — La Rotonde Lisse Évolutive

### 4.1 Lieu, courbes & évolutivité (15 → 50+ œuvres)
- **Rotonde parfaitement lisse et continue** : vrai mur cylindrique continu **sans arêtes ni joints verticaux**.
- **Îlot / cylindre central courbe** : double la capacité d'accrochage et crée une promenade en anneau fluide avec de belles perspectives traversantes.
  - À **15 œuvres** : espace compact, intime et respirant.
  - Jusqu'à **50+ œuvres** : le rayon et la répartition mur externe / îlot central s'adaptent automatiquement via le script générateur Blender (`bpy`).
- **Hauteur sous plafond humaine et aérée** (~`4,2 – 4,5 m`).
- **Murs** en **blanc galerie / albâtre pur (`#F7F6F2`)**, fins et soyeux, avec plinthe creuse (*shadow-gap*) ultra-discrète.
- **Sol** en **parquet en chêne très clair / blanchi mat**, frais et lumineux, avec doux reflets naturels et occlusion ambiante le long des plinthes.
- **Plafond minimaliste avec couronne lumineuse périphérique seule** (sans oculus central) : large gorge zénithale circulaire faisant couler une lumière naturelle douce et homogène directement le long des murs courbes, plafond central plat et calme, complété par des spots muséaux discrets sur chaque tableau.
- **Repère d'échelle** : banc bas sculptural en chêne clair blanchi / lin crème.
- **Accrochage sur mur courbe** : tasseau muséal invisible en léger retrait (ombre portée très douce tout autour, aucun coin qui traverse la courbe).

### 4.2 Qualité visuelle & stratégie 3D web (Hybride « Awwwards »)
- **Coque architecturale paramétrique en Blender (`bpy`)** :
  - Script Python Blender reproductible générant la coque lisse selon le nombre d'œuvres dans `data/`.
  - **Lightmaps / occlusion ambiante précalculées (baked)** en Cycles → export **`.glb` léger compressé (Draco/Meshopt + WebP/KTX2)** (objectif ~2–6 Mo, 60 fps desktop & mobile).
- **Accrochage 100 % dynamique dans Three.js** : œuvres, cadres, tasseaux, cartels et spots créés depuis `data/` (pleinement compatible Decap CMS).
- **Matérialité des œuvres** :
  - **Huiles** : vraie épaisseur de toile/châssis + **caisse américaine** en chêne naturel très clair.
  - **Aquarelles** : **passe-partout** + cadre fin sous verre discret (reflets maîtrisés).
- **Éclairage dynamique** : tone mapping **ACES Filmic** et lumière naturelle muséale unique (**mode Jour uniquement** : couronne lumineuse périphérique douce et spots directionnels discrets sur chaque tableau — interface plus simple et poids allégé).

### 4.3 Caméra, déplacements & accessibilité (PC + Mobile)
- **Arrivée** : plan d'ensemble apaisé + léger glissement d'entrée vers la 1re œuvre montrant la courbe et l'îlot central (si l'on arrive depuis une série ou une œuvre précise, la caméra cadre directement celle-ci).
- **Glissement entre tableaux** : trajectoire en **arc de cercle** avec `ease-in-out` lent (~`1,2 s`), contourne toujours l'îlot central, distance calculée selon la taille réelle de la toile (cadre complet + marge d'air).
- **Navigation hybride « zéro stress »** :
  - **Simple (accessible à tous)** : utiliser uniquement `Précédent` / `Suivant` ou choisir une série suffit pour visiter 100 % de la galerie dans l'ordre, toujours bien face aux tableaux.
  - **Directe** : clic / toucher sur un tableau pour s'en approcher de face.
  - **Libre** : glisser (souris/doigt) pour tourner la tête doucement ; clic au sol (avec petit anneau discret au curseur) ou `ZQSD`/flèches pour se déplacer librement avec collision douce contre les murs et l'îlot.
  - **Anti-perte** : tout clic sur `Précédent`, `Suivant` ou une série recentre immédiatement la caméra droite face à l'œuvre.
- **Indication de 1re visite** : phrase unique et claire (*« Touchez une œuvre ou utilisez les flèches pour avancer »* / *« Cliquez sur une œuvre ou utilisez les flèches pour avancer »*), qui s'efface dès la 1re action.

### 4.4 Interface (HUD) intuitive & ultra-discrète (PC + Mobile)
- Maximum **2 zones fixes** + cartel contextuel :
  1. **Haut gauche** : bouton explicite **`← Catalogue`** (zone tactile ≥ 44 px).
  2. **Bas** : barre fine papier chaud translucide (`0px`, libellés clairs et lisibles) :
     - **PC** : les 4 séries directement cliquables, un mini-repère d'arc très fin (position sur la rotonde), `Précédent` / `Suivant`.
     - **Mobile** : `‹` / `›` généreux et bouton de série courante (ouvre un sélecteur clair des 4 séries).
  3. **Cartel contextuel** : apparaît doucement quand une œuvre est focalisée (titre, technique, dimensions + bouton explicite **`Voir en grand`** vers le zoom HD) et s'efface dès que la caméra repart. Sur mobile, présenté en petit tiroir bas propre et facile à fermer.

---

## 5. Socle technique conservé vs recréé

### Conservé du dépôt existant
- `references/` : photos haute résolution des 15 œuvres originales.
- `data/` : données structurées (`site.json`, `rooms/*.json`, `works/*.json`).
- `scripts/build-data.mjs` : pipeline d'optimisation des images (`sharp`) vers `public/data/`.
- **Decap CMS** (`public/admin/` + pont OAuth Vercel) pour l'édition sans code.

### Recréé de zéro (branche `refonte-v2`)
- Tout le code applicatif et visuel dans `src/` (design tokens, landing page éditoriale, parcours par chapitres, vue détail + zoom HD accessible, moteur Three.js de la rotonde hybride).
- Script Python Blender (`bpy`) paramétrique de génération et de bake des lightmaps de la coque `.glb`.
