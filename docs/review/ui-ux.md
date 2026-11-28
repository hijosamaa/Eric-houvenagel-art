# Critique UI/UX — Eric Houvenagel, galerie virtuelle

Revue visuelle et code. Méthode : `src/style.css` (1471 l.), `src/ui.ts`, `src/gallery/minimap.ts`,
`src/gallery/controls.ts`, `src/main.ts`, `DESIGN.md`, et 3 captures réelles
(`?dev=1&t=0.10` desktop 1600×1000, `t=0.45` desktop, 390×844 mobile).

> **Note de méthode sur la capture mobile.** La capture 390×844 montre un layout qui continue
> au-delà de 390 px (pastilles et plan coupés au bord droit) : Chrome sous Windows impose une
> fenêtre minimale d'environ 500 px, la capture est donc un recadrage d'un layout ~500 px. Je ne
> conclus **pas** au débordement depuis cette seule image. Les défauts mobile listés en §3 sont
> mesurés dans le CSS et recalculés à l'échelle 390 px.

---

## 1. Notes par critère

| Critère | Note | Constat en une phrase |
|---|---|---|
| Hiérarchie / grille | **3,5 / 10** | Le chrome est plus lumineux que la scène : le regard va aux pastilles, pas au tableau. |
| Typographie | **5,5 / 10** | Tokens justes, application fausse : 6 tailles hors échelle, un label à 1,39:1. |
| Mini-plan | **3 / 10** | Un « + » de pièces pâles de 232 × 140 px, illisible à 1 m de l'écran. |
| Navigation | **4,5 / 10** | Tout est cliquable, rien n'est hiérarchisé : 3 indicateurs de position, 5 amas. |
| Motion | **4 / 10** | Amortissement trop court (`dt*14`) : les virages à 90° sont des à-coups, pas des virages. |
| Mobile | **4 / 10** | L'œuvre fait 160 px de large, « INDEX » 27 px de haut, le mode libre a disparu. |
| Accessibilité | **4,5 / 10** | Focus et `aria` soignés, mais un texte réel à 1,39:1 et des cibles de 27 px. |
| Cohérence DESIGN.md | **3 / 10** | Les 3 principes sont contredits par le chrome le plus visible du site. |
| Crédibilité premium | **4 / 10** | On lit « galerie d'art avec des boutons » : la scène est bonne, l'interface date. |

---

## 2. Verdict

### **4,0 / 10 — pas SOTD.**

La scène 3D tient le niveau (cadrage, moulures, cartels, parquet). **L'interface au-dessus est un
autre site** : cinq pilules opaques, un cartel en papier plein, un plan pâle. Les trois principes de
`DESIGN.md` sont inversés, pas approximés :

- **Principe 1 (l'œuvre seule lumineuse)** — mesuré au pixel dans `uiux2-1.png` : mur `#89816d`
  (L 0,22), pastille `#faf7f2` (L 0,93), cartel `#ebe8e1` (L 0,85), ciel du tableau `#094aa2`.
  **Le chrome est 4× plus lumineux que le mur et plus clair que n'importe quel tableau.** Le
  premier regard va au coin haut-droit.
- **Principe 2 (un seul rayon : le cercle)** — `.room-chip` et `.nav-btn` portent `border-radius:
  999px` sur des rectangles de 30–36 px de haut : ce sont des **pilules**, exactement ce que le
  document interdit.
- **Principe 3 (trois amas)** — il y en a **cinq** : `#brand`, `#rooms-bar`, `#caption`, `#minimap`,
  `#nav`. Et **trois** d'entre eux disent la même chose (salle courante).

### Les 5 points qui coûtent le plus

1. **Inversion lumineuse** : papier UI (L 0,85–0,93) > mur (L 0,22). Le chrome gagne la scène.
2. **Les 5 pastilles-pilules** : le seul élément qui dit « template SaaS » ; elles doublent le plan
   et le cartel, et occupent 24 % de la largeur utile en haut.
3. **Le mini-plan** : remplissage à 2,8 % d'alpha, murs 1,4 px sur 232 × 140 px — il se lit comme
   une salissure blanche sur le parquet, pas comme un plan.
4. **Le cartel-slab** : dégradé jusqu'à 0,94 puis 0,985 d'opacité sur 160 px de haut = une plaque de
   papier pleine largeur qui renie « pas de surface pleine ».
5. **Mobile** : l'œuvre ne pèse que 41 % de la largeur (160 px sur 390), décentrée de +75 px, et le
   mode libre n'existe plus (`#btn-free { display:none }`).

---

## 3. P0 / P1 / P2

### P0 — à corriger avant toute démo

**P0-1 · Le chrome est plus lumineux que l'œuvre** — `src/gallery/lights.ts`, `textures.ts` +
`style.css:260` (`.room-chip`), `style.css:299` (`#cartel`)
*Capture 1 :* mur `#89816d`, cartel `#ebe8e1`, pastilles `#faf7f2`. Le tableau, lui, est sombre.
*Pourquoi :* le principe 1 est une mesure, pas une intention. Tant que l'UI est en papier clair sur
un mur sombre, l'œil entre par le coin haut-droit.
*Correction chiffrée :* deux mouvements, dans cet ordre.
1. Dégrader le chrome : plus **aucun fond** sur `#rooms-bar`, `.nav-btn`, `#minimap` ;
   `--paper` réservé au passe-partout et à la fiche. Le chrome devient encre + filets.
2. Remonter le mur à **L ≥ 0,45** (`#c9c0ad`, albedo `0.72`) et poser **un** spot par cadre
   (cône 38°, intensité +18 %, chute à 2,4 m) pour que la toile soit localement plus claire que
   son mur de 12 % minimum.

**P0-2 · `#rooms-bar` : cinq pilules opaques** — `src/style.css:245-291`, `src/ui.ts:277-310`
*Capture 1 :* `ENTRÉE · MARINES & BRETAGNE · PAYSAGES · FIGURES · ARCHITECTURES`, 30 px de haut,
`border-radius: 999px`, fond `rgba(250,247,242,.78)`, actif `rgba(51,86,110,.08)`, interlettrage
`0.16em`.
*Pourquoi :* (a) surface pleine + rayon 999 + fond teinté = trois interdits du §1 et du §5 ;
(b) elles redisent la position déjà dite par `SALLE 1/4` et par le plan ; (c) 5 cibles de 30 px de
haut (sous le plancher desktop de 36 px).
*Correction :* **supprimer la barre sur desktop** (voir maquette §4). La salle courante se lit dans
la légende (`SALLE 1/4 · MARINES & BRETAGNE`, déjà là) ; les autres salles se prennent dans le plan
(4 zones cliquables) et au clavier (`1`–`4`, déjà câblé `main.ts:416`). Si la barre doit survivre en
tablette : texte seul, `border-radius: 0`, pas de fond, `height: 44px`, `letter-spacing: 0.22em`,
actif = `color: var(--accent)` + filet bas `1px` à `offset 6px`.

**P0-3 · Mini-plan illisible** — `src/style.css:389-560` (bloc `.mm-*`), `minimap.ts`
*Captures 1 et 2 :* un « + » de 4 rectangles blancs sur un parquet clair, chiffres à ~12 px, aucun
repère « je suis ici » autre qu'un contour accent de 1,7 px.
*Pourquoi :* trois mécanismes de lecture (surface, contour, numéro) sont tous au même poids faible :
`.mm-room-fill` 2,8 % d'alpha, `.mm-walls` 1,4 px, `.mm-num` `--muted` 500. Rien ne gagne.
*Correction chiffrée :* voir maquette §4 + `fill: rgba(32,36,42,.06)` / `.lobby .10` /
actif `rgba(51,86,110,.14)` + mur actif `2px #33566e`, murs `1.5px #4a453d`, numéros `600` à `11px`,
plan **200 × 112 px** desktop (au lieu de 232 × 140), et un **halo papier 3 px** sous les murs
(conservé, c'est la bonne idée).

**P0-4 · Filet de progression : 2 px, au mauvais endroit** — `src/style.css:325-334`
*Code :* `#cartel-progress { height: 2px }`, `#progress-fill { height: 2px }`, placé **dans le
cartel** (donc à ~160 px du bas), sans piste.
*Pourquoi :* 2 px au lieu de 1 px, et un segment bleu collé au papier se lit comme un filet
décoratif, pas comme un avancement — d'autant qu'il n'a pas de piste pour donner l'échelle.
*Correction :* `position: fixed; top: 0; left: 0; height: 1px; background: var(--accent);
width: var(--p)` sur `#progress-fill` seul, `transition: width 160ms linear` conservé, et **piste**
`rgba(32,36,42,.10)` de 1 px sur toute la largeur, sous le remplissage.

**P0-5 · `#brand-sub` à 1,39:1** — `src/style.css:229-243`
*Capture 1 (mesuré) :* `— HUILE & AQUARELLE`, 10 px, `#6f6a60` sur mur `#89816d` → **1,39:1**.
*Pourquoi :* c'est du texte réel, pas du décor ; `DESIGN.md` §9 promet un `text-shadow` de papier,
il n'est appliqué qu'à la légende.
*Correction :* soit `color: var(--ink); opacity: .72` + `text-shadow: 0 1px 0 rgba(250,247,242,.55)`,
soit suppression pure. Aucune troisième voie : 10 px sous 4,5:1 est illisible, pas « discret ».

### P1 — semaine de travail

| # | Fichier:ligne / capture | Ce qu'on voit | Pourquoi c'est un problème | Correction chiffrée |
|---|---|---|---|---|
| P1-1 | `style.css:783-792` `.btn-primary` | Bouton plein `--accent` + texte `#fff` dans la fiche | `DESIGN.md` §2 : accent « jamais en fond de bouton large » ; l'accent ne signale plus la position | Fond `transparent`, `border: 1px solid var(--accent)`, `color: var(--ink)`, `height: 44px` ; l'accent ne reste que sur 1 élément par vue |
| P1-2 | `style.css:719`, `:715`, `:824`, `:1280`, `:1325`, `:1345` | 6 tailles hors échelle : marque 19, fiche 28, index `clamp(26,4vw,40)`, mobile 15,5 / 9 / 20 | Le §3 promet 5 marches ; il en existe 10. C'est la sensation de « bricolage » | Marque `--t4` (24 px) ou `--t2` ; fiche `--t4` 24 px ; index h2 `--t4` ; mobile marque 15,5→**14** (à créer comme `--t2-m`), `#cap-room` 9→**10**, `#cap-title` 20→**20** (garder) |
| P1-3 | `style.css:273`, `:1326` | Interlettrage caps à `0.16em` (pastilles, `#cap-room` mobile) | Sous le plancher `+0.18em` du §3 : les capitales collent | `0.22em` partout, `padding-left: .22em` pour recentrer (déjà fait sur `#cursor-hint`) |
| P1-4 | `controls.ts:326` et `:337` | `this.t += (targetT - t) * min(1, dt*7.5)` ; `viewYaw += angDiff * min(1, dt*14)` | `dt*14` = convergence en ~70 ms : à un virage de 90° la vitesse angulaire initiale est de **~12,6 rad/s (720°/s)**. C'est le tournis. | Limiter la vitesse angulaire à **110°/s** et amortir en critique : `k = 1 - Math.exp(-dt / 0.35)`, `viewYaw += clamp(angDiff, -2.0*dt, 2.0*dt) * k` ; position `1 - exp(-dt/0.18)` ; ajouter un **hold de 120 ms** au palier de chaque porte |
| P1-5 | `style.css:254`, `:591-601` | Entrée des amas en `700ms` et délais 120 / 180 / 260 ms | §6 : `--d-ui 240ms` et cascade **60 ms**. On attend 0,7 s avant de voir le site. | `240ms`, délais **60 / 120 / 180 ms**, translation `8px` + fade (jamais d'`opacity` seule) |
| P1-6 | `style.css:1350-1359` | Mobile : plan `96 × 84 px`, `.mm-num { display:none }` | À 96 px pour 41 m : **2,3 px/m**. Les murs font 1,4 px, les toiles 2,2 px : c'est une texture, pas un plan. Et sans numéros, on ne sait plus quelle pièce est laquelle. | Sous 720 px : **supprimer le plan**, le remplacer par un rail de 4 traits de 1 px (48 × 24 px) à côté de la légende, ou un bouton « Plan » 44×44 qui ouvre le plan en plein écran |
| P1-7 | `style.css:1355` `#btn-free{display:none}` | Mobile : plus aucun moyen de découvrir le mode libre | Le mode libre est le cœur de l'expérience (4 salles, 15 œuvres) et devient invisible au tactile | Rétablir une commande de 44 px « Libre » dans le cartel, **ou** un hint `--t2` one-shot qui disparaît au premier glissement |
| P1-8 | `style.css:610-620` `.nav-link` | « INDEX » 10 px + `padding: 6px 0` = cible **≈ 78 × 27 px** sur mobile | Sous le plancher 44 px ; au pouce, on rate une fois sur trois | `min-height: 44px; padding: 0 8px; display: inline-flex; align-items: center` |
| P1-9 | `style.css:166-180` `#cursor-hint` | Pastille « Voir » de **58 px** qui suit la souris | Un bouton plus gros que les flèches (36 px), opaque à 92 %, qui masque l'œuvre qu'il désigne ; le §7 plafonne les commandes à 36 px | `32 × 32`, fond `transparent`, filet 1 px `--ink`, libellé `8.5px` — ou supprimer et garder `cursor: pointer` + un trait de 24 px |
| P1-10 | `style.css:299-320` `#cartel` | Dégradé `0 → 0,42 → 0,78 → 0,94`, puis `0,985` en mobile | Une plaque de papier pleine largeur sur 160 px : c'est une surface, pas un filet | Voile unique `linear-gradient(to top, rgba(250,247,242,.86), rgba(250,247,242,0))` sur **96 px**, + filet `1px var(--line)` à la base du bloc texte |
| P1-11 | capture 1 (cadrage) | Le 2ᵉ tableau (aquarelle, x 1280–1420) flotte à une hauteur différente, sans rapport avec l'œuvre principale | Deux centres de gravité dans la même vue : l'œil oscille, on perd « l'œuvre seule » | Aligner l'accrochage sur une ligne de cimaise unique (`y = 1,55 m`) et décaler les petites pièces de `≥ 1,8 m` de la toile focale, ou les sortir du champ de la pose d'ouverture |
| P1-12 | capture 1 (cartels 3D) | Les étiquettes de toile font ~72 × 42 px à l'écran, texte de 3–4 px | Elles sont illisibles et **concurrentes** du cartel DOM qui dit la même chose en 24 px | Soit les texturer à 2× (texte ≥ 8 px à l'écran à 1,6 m), soit les réduire à une plaque blanche muette de 60 × 24 px et laisser le DOM porter l'information |

### P2 — dette / finition

| # | Fichier:ligne | Constat | Correction |
|---|---|---|---|
| P2-1 | `style.css:1300-1327` | **Bloc `#veil` + `#toast` dupliqué à l'intérieur du `@media (max-width: 720px)`** (copier-coller accidentel, 28 lignes mortes ; `#toast { top: 86px }` s'y retrouve orphelin) | Supprimer les lignes 1300-1326 et ne garder que `#toast { top: 86px; max-width: min(86vw,360px) }` |
| P2-2 | `style.css:337-355` | `grid-template-columns: minmax(0,1fr) 232px auto` + `column-gap: 48` : le plan n'est pas sur l'axe de la légende, et son bloc de 140 px dépasse la hauteur du texte (82 px) | `112px auto` avec le plan **200 px** ; `align-items: baseline` sur la 3ᵉ colonne ; `#nav { padding-bottom: 0 }` (le `1px` actuel désaligne les flèches de la ligne de base) |
| P2-3 | `style.css:389-400` | Le plan n'a **aucun fond ni filet** en desktop (il n'en a qu'à ≤ 1100 px) | `background: rgba(255,253,249,.55)` + `border: 1px solid var(--line-soft)` + `padding: 4px`, identique à tous les paliers |
| P2-4 | `style.css:362-372` | `#cap-title { white-space: nowrap; text-overflow: ellipsis }` à 24 px dans une colonne `1fr` : un titre long est tronqué sans recours | `white-space: normal` + `line-height: 1.1`, `max-width: 46ch` |
| P2-5 | `style.css:822-830` | `#index-head h2 { clamp(26px, 4vw, 40px) }` : une 4ᵉ échelle display | `--t4` 24 px |
| P2-6 | `ui.ts:394-406` | `aria-modal="true"` posé sur un `<aside>`/`div` sans `role="dialog"`, et pas de piège de focus (Tab sort de la fiche) | `role="dialog"` + boucle Tab sur `[panel-back, panel-nav, panel-close, actions]` + `inert` sur `#app > :not(#panel)` |
| P2-7 | `main.ts:409+` | Raccourcis `1–9`, flèches, `Échap`, `Entrée` existent mais **aucun endroit ne les liste** ; `?` ou `Aide` absent | Une ligne de hint `--t1` dans le cartel au premier chargement, `Esc` listé dans la fiche |
| P2-8 | `style.css:1178-1210` | `#veil` 340 ms / 170 ms : plus lent que `--d-ui` (240 ms) et sans easing nommé | `240ms var(--e-out)` entrée, `160ms var(--e-inout)` sortie |

---

## 4. Maquettes textuelles

### 4.1 Mini-plan cible

**Structure SVG** (conservée : `viewBox` en mètres, `preserveAspectRatio="xMidYMid meet"`)

```
<svg class="mm-svg" role="img" aria-label="Plan de la galerie">
  <g class="mm-room" data-zone="0">           <!-- 4 salles + sas -->
    <rect class="mm-fill"/>                   <!-- surface cliquable, 44px mini -->
    <path class="mm-halo"/>                   <!-- papier 3px, sous les murs -->
    <path class="mm-walls"/>                  <!-- 1.5px, coupé aux baies -->
    <text class="mm-num">1</text>             <!-- 11px / 600 -->
  </g>
  <line class="mm-stop"/> ×15                 <!-- la toile, à sa largeur -->
  <line class="mm-hit"/> ×15                  <!-- cible 14px -->
  <g class="mm-cam">                          <!-- flèche 7×10 + cône 24° -->
    <path class="mm-cone"/><path class="mm-cam-arrow"/>
  </g>
</svg>
```

**Tailles**

| Palier | Boîte | Échelle | Numéros | Toiles (trait) | Cible de clic |
|---|---|---|---|---|---|
| Desktop ≥ 1101 | **200 × 112 px** | ~4,6 px/m | 11 px / 600 | 2,4 px | 14 px |
| Tablette 721–1100 | **148 × 96 px** | 3,4 px/m | 10 px / 600 | 2,2 px | 18 px |
| Mobile ≤ 720 | **supprimé** → rail de 4 traits `48 × 24 px` | — | — | — | 44 px par trait |

**États**

- `.mm-fill` repos `rgba(32,36,42,.06)` · `.lobby` `.09` · `:hover` `rgba(51,86,110,.10)` ·
  `.active` `rgba(51,86,110,.14)` + `.mm-walls { stroke: #33566e; stroke-width: 2px }`
- `.mm-num` repos `#6f6a60` 500 · actif `#33566e` **600**
- `.mm-stop` repos `#20242a` opacité **.42**, 2 px · `:hover` accent 2,4 px · `.active` accent
  **3,4 px** + halo papier 4 px
- `.mm-cam` flèche accent pleine + cône 24° à `.14` ; **aucune animation** sur le plan
  (le plan se met à jour, il ne bouge pas)
- `:focus-visible` sur chaque zone : `outline: 2px solid var(--accent); outline-offset: 1px`
  (un `<rect>` focusable `tabindex="0"` avec `aria-current="true"` sur la salle courante)

**Hiérarchie attendue** : 1) salle courante (seule surface teintée + seul mur à 2 px) → 2) toiles
(15 traits) → 3) caméra (petite, mais seule forme pleine) → 4) numéros. Aujourd'hui ces 4 niveaux
sont au même contraste.

### 4.2 Barre de salles cible

**Desktop — supprimer la barre.** Remplacer par une ligne de texte unique, dans le cartel, au-dessus
de `SALLE 1/4` :

```
MARINES & BRETAGNE ── PAYSAGES ── FIGURES ── ARCHITECTURES
      ▲ accent, 10px/500, +0.22em      filets 1px var(--line) de 20px entre les items
```

- `font: 500 10px/1 var(--sans); letter-spacing: .22em; text-transform: uppercase`
- inactif `#6f6a60`, actif `#33566e` + filet bas `1px` à `padding-bottom: 5px`
- `border-radius: 0`, **aucun fond**, aucun `box-shadow`
- hauteur de cible **44 px** (`padding: 16px 4px`), `gap: 20px`
- le séparateur est un `::after` de 20 × 1 px, pas un caractère

**Mobile ≤ 720 — une seule rangée, 4 pastilles numérotées, pas de sas :**

```
┌ 44 ┐ ┌ 44 ┐ ┌ 44 ┐ ┌ 44 ┐      gap 8px, haut 16px, droite 16px
│ 1  │ │ 2  │ │ 3  │ │ 4  │      filet 1px #ddd5c7, radius 999 (des carrés ronds :
└────┘ └────┘ └────┘ └────┘      hauteur = largeur, seul cas autorisé par le §5)
  ▲ actif : filet #33566e 1px + chiffre #33566e, fond transparent
```

Total 200 px : à 390 px, on garde 174 px pour la marque sur une 2ᵉ ligne. Le retour à l'entrée se
fait par le **logo** (déjà cliquable) et non par une 5ᵉ pastille maison de 11 px illisible.

---

## 5. Ce qu'il faut supprimer

1. **`#rooms-bar` en desktop** (5 pilules, 30 px, 999 px de rayon, fond teinté) → 4 mots dans la
   légende + 4 zones cliquables dans le plan + touches `1`–`4` déjà câblées.
2. **La 5ᵉ pastille « maison »** (icône 11 px dans un rond de 36 px) : elle ne se lit pas, elle
   occupe une cible de choix, et le logo fait déjà « retour à l'entrée ».
3. **Tous les fonds de commande en papier** : `.nav-btn` `rgba(255,253,249,.72)`, `.room-chip`,
   `#cursor-hint` `rgba(250,247,242,.92)`. Trois surfaces opaques = trois fois le principe 1.
4. **La pastille « Voir » de 58 px** (elle masque ce qu'elle annonce).
5. **Le mini-plan sous 720 px** (`96 × 84`, numéros masqués) : à cette échelle c'est du bruit.
6. **Le bloc CSS dupliqué `#veil` / `#toast`** (`style.css:1300-1327`), copier-coller mort dans une
   media query.
7. **Le `#cartel-progress` de 2 px placé dans le cartel** → filet de 1 px en haut de fenêtre, avec
   piste.
8. **Les 3 autres indicateurs de position redondants** : garder `SALLE 1/4` (légende) + le plan.
   Supprimer l'état « active » de la barre de salles et le compteur de la fiche s'il répète `k/n`.
9. **Les étiquettes 3D de toile** telles quelles (3 px de texte) : soit 2× plus grandes, soit
   muettes.
10. **La 6ᵉ et la 7ᵉ taille de police** (19, 28, `clamp(26,4vw,40)`, 15,5, 9, 20) : retour aux
    5 marches, sinon les tokens ne servent à rien.

---

### Ce qui fonctionne et qu'il ne faut pas casser

- La **paire Fraunces italique / Inter capitales** de la légende : c'est déjà du musée.
- Le **cartel à trois lignes** (salle · titre · méta) : bonne hiérarchie interne, bon rythme
  `--s1 / --s1`.
- Les **flèches 36 px** en filet, sans fond plein (elles seules respectent le §5).
- Le **halo papier sous les murs du plan** : c'est la bonne technique, il manque juste le contraste
  des murs.
- `prefers-reduced-motion` (CSS + `controls.reduced`, téléportation caméra) et
  `:focus-visible` global : le socle a11y est en place, il manque le contraste et les cibles.
