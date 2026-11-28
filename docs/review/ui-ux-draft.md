# Revue UI/UX — brouillon du sous-agent `uiux` (verbatim, non édité)

> Sauvegardé tel quel après compaction du contexte, pour ne rien perdre.
> Le sous-agent `uiux` avait produit ce travail avant de se bloquer sur Chrome.
> Les mesures annoncées ici sont à re-vérifier (elles datent d'un état antérieur du CSS) ;
> le sous-agent `uiux2` produit le rapport consolidé dans `docs/review/ui-ux.md`.

## Notes par axe

| Axe | Note |
| --- | --- |
| Hiérarchie / grille | 4/10 |
| Typographie | 5/10 |
| Mini-plan | 3/10 |
| Navigation / affordances | 5/10 |
| Motion | 4-5/10 |
| Mobile | 4/10 |
| Accessibilité | 3-4/10 |
| Cohérence DESIGN.md | 3/10 |
| Crédibilité premium | 5/10 |
| **Verdict global** | **~4,0-4,3/10** (scène 3D seule ≈ 7,5 ; c'est le chrome qui plombe) |

### Axe 1 — Hiérarchie / grille : 4/10

- Cinq amas visibles en permanence : marque (haut-g.), barre de salles (haut-dr., 5 pastilles),
  légende (bas-g.), plan (bas-centre), nav (bas-dr.), + le nom de salle peint sur le mur 3D +
  le carton de chaque œuvre. `DESIGN.md` en autorise trois.
- Aucun alignement commun : marque `left: 32` / cartel `left: 32` (ok), mais marque `top: 24`
  ≠ gouttière 32 ; barre de salles `top: 24` ; nav `bottom: 25` ; plan `bottom: 30`.
- Densité : ~4 % de surface de chrome mais 5 points de fixation du regard — le problème n'est
  pas la densité, c'est le nombre de foyers.
- Le plan est un 6e foyer au centre bas : il tombe sur le banc 3D et le parquet.
- Rien ne s'efface : aucune révélation au mouvement, tout est affiché en permanence.
- Grille du cartel : `1fr / 232 / auto` — la colonne du plan est à ~45 % vide (127 px de dessin
  dans 232 px mesurés). Le chrome ne s'efface pas : bande de 188 px en bas (19 % de la hauteur).

### Axe 2 — Typographie : 5/10

- Familles : justes (Fraunces + Inter).
- Échelle : le code utilise ≥ 20 tailles là où `DESIGN.md` en fixe 5. Mesuré : 9 (`mobile cap-room`),
  10 (`--t1`), 11 (`mobile cap-meta`), 12.5, 15, 15.5 (`mobile brand`), 16 (`.index-card-title`),
  19 (`brand`), 20 (`mobile cap-title` / `index h3`), 24 (`--t4`), 28 (`panel-title`),
  `clamp(26,4vw,40)` (`index h2`), `clamp(38,6.4vw,88)` (intro/end), 2.6 et 3.6 (SVG)
  → 14 valeurs + 2 clamps.
- Tracking : 0.3em, 0.22em, 0.2em, 0.16em (sous le plancher de 0.18), 0.14em (wordmark),
  0.06em, 0.04em, 0.02em, -0.004em, -0.005em, -0.01em → 10 valeurs là où 3 sont permises.
- Graisses : 500/600 seulement → conforme.
- Réel : le wordmark d'intro est en Fraunces caps 88 px avec 0.14em → correct mais générique ;
  à 390 px il casse / déborde.
- `#cap-title` en `nowrap` + ellipsis : un titre long est tronqué sans recours.
  Sur 390 px, « Baigneuse au bord de l'eau » ne passe pas.
- Contrastes réels mesurés sur pixels (`d-salle1.png`) :
  - `#brand-sub` (10 px) : **1,35:1** → illisible ;
  - `#cap-meta` (12,5 px) : **3,50:1** → échoue 4,5 ;
  - `#cap-room` (10 px, accent) : **4,07:1** → échoue ;
  - `.room-chip label` (10 px) : **3,53:1** → échoue ;
  - `#cap-title` (24 px) : 11,3:1 → ok ;
  - `.nav-link` : 8,74:1 → ok.
- Passe-partout : méta 12,5 sur 420 px, description 15/1.62 max 34ch → la colonne de texte fait
  255 px dans 372 px utiles → 30 % de vide à droite.

### Axe 3 — Mini-plan : 3/10

- Détail : 127 × 127 px de dessin dans 232 × 140 ; **3,1 px/m** ; une baie de 2,6 m = 8 px ;
  une toile de 1 m = 3 px (min forcé 7 px) ; 15 toiles sur 4 bras de 36 px → recouvrement.
- Halo papier 3,6 px + trait encre 2,2 px à 55 % → on lit des trous blancs, pas des toiles.
- Numéros 8 px à 1,07–2,64:1.
- Cône 28° / 3,2 m = 10 px ; ni plaque, ni échelle, ni légende.
- Au clic, `mm-hit` 12 px sur des traits espacés de 7 px → la dernière ligne du DOM gagne.
- Il est redondant avec la barre de salles **et** avec le nom de salle du cartel **et** avec
  l'inscription murale → la position est donnée 4 fois.
- Ce qui marche : `viewBox` en mètres (aucun décalage au resize), murs coupés aux baies
  (idée juste), salle active remplie, angle de caméra.

### Axe 4 — Navigation / affordances : 5/10

- Libellés incohérents : « ENTRÉE » (chip) / maison (mobile) / « Entrée » (cartel) /
  « Revenir à l'entrée » (aria) / pas de numéro pour le sas alors que le plan numérote 1-4
  et que le cartel écrit « SALLE 1/4 » → le visiteur doit traduire.
- 5 pastilles + 2 flèches + 2 liens texte + 15 toiles cliquables + 5 zones de plan
  + 15 traits de plan = **42 cibles**.
- Hover : seule la bordure change (160 ms) ; sur la scène 3D, le survol d'une toile grossit de
  2 % + pastille « Voir » qui masque 58 px de toile = deux affordances concurrentes.
- Pas de `:active` nulle part → aucun retour au clic.
- Clavier : ←/→/↑/↓/PageUp/PageDown/Espace = œuvre préc./suiv. ; 1-9 = salle ; Échap =
  fermeture en cascade ; Entrée = entrer. Manque : `I` (documenté `DESIGN.md` §7),
  pas de piège de focus, pas de raccourci `F` pour la visite libre.
- Tactile : seul moyen d'ouvrir une fiche = toucher une toile (raycast 3D) ou l'index.
  Le plan et les pastilles sautent à la première œuvre de la salle **sans le dire**.
- Cibles : `.nav-link` ≈ 27 px de haut < 36/44 px ; `#btn-index` mobile = seule porte vers
  l'index, 27 px.
- `#rooms-bar` disparaît quand la fiche est ouverte (opacité 0) → on perd la navigation entre
  salles (compensé par `panel-prev/next`).

### Axe 5 — Motion : 4-5/10

- Durées en pratique : 700 / 480 / 340 / 170 / 460 / 160 / 240 / 700 (`Cubic.Out`),
  EMA `dt*7.5` (guidé) et `dt*14` (cap), `scrollTo` smooth 300 ms, toasts 9/8/6 s.
  `DESIGN.md` : 4 durées + 2 courbes → 11 valeurs en pratique.
- Le guidé n'est pas un tween mais un EMA : `t += (targetT - t) * min(1, dt*7.5)`.
  Conséquences : (a) dépendant du framerate (`dt` clampé à 0,05 = 20 fps plancher),
  (b) jamais d'arrêt net, (c) sur un scroll rapide la caméra court après la cible en
  permanence → sensation de « drone ».
  Correction : `alpha = 1 - Math.exp(-k * dt)` avec k ≈ 9, ou un ressort critique.
- Le *dwell* (arrêt devant chaque œuvre) est une bonne idée mais il est avalé par cet EMA :
  on ne sent pas la pose, on sent un ralenti.
- Rotations : `viewYaw += angDiff * min(1, dt*14)` → 70 ms de constante : les virages sont
  des glissements, jamais un pivot.
- Le voile de changement de salle est **opaque** (`#faf7f2` à 1.0) → flash de papier plein
  écran, alors que `DESIGN.md` plafonne à 0.8. 320 ms + `snapToT` téléporte : on ne comprend
  pas qu'on a changé de salle, on voit un blanc.
- `#index-overlay`, `#lightbox`, `#end` : aucune transition (`display:none`) → les trois
  surfaces « document » coupent sec, alors que la fiche glisse (480 ms). Incohérence majeure.
- `#progress-fill` : `transition: width 160ms linear` sur une largeur écrite à chaque frame
  → 160 ms de retard permanent, un filet qui traîne.
- Curseur : `#cursor-hint` `scale(0.55→1)` sur du **texte** (« VOIR ») → interdit explicite
  de `DESIGN.md`, + pastille opaque 0.92 + 58 px.
- `prefers-reduced-motion` : CSS ok (1 ms), mais les timers JS de `ui.veil` (180/140 ms) et
  `hideIntro` (460 ms) ignorent le réglage → un flash subsiste.
- Cascade : `#brand`/`#cartel`/`#rooms-bar` entrent en 700 ms + délais 120/180/260
  (140 ms de décalage, pas les 60 ms prescrites).
- Le loader fait `transition: width 240ms linear` sur un `style.width` mis à jour par image
  → la barre de chargement lisse / ment.

### Axe 6 — Mobile : 4/10 (390 × 844)

- La barre de salles devient 5 pastilles 36 × 36 à 44 px du haut, à droite ; les noms sont
  masqués → on ne sait pas où l'on va ; le glyphe maison fait 11 px dans 36 px.
- La légende : « SALLE 1/4 » à 9 px / 0.16em (sous les planchers 10 px et 0.18em),
  titre 20 px, méta 11 px.
- Le plan : 96 × 84 px avec numéros masqués → 15 traits de 7 px sur 4 bras de ~14 px →
  bouillie ; il occupe 84 px de haut **dans la zone du pouce**.
- `INDEX` en lien texte de 27 px → cible sous 44 px, seule porte vers l'index.
- `#btn-free` masqué (`display:none` via JS si `!fine`).
- `user-scalable=no`, `maximum-scale=1.0` → zoom interdit : sur un site de peinture, c'est
  une faute (WCAG 1.4.4).
- Cartel + plan ≈ 190 px (22 %) du bas + 80 px en haut → **32 % de chrome**.
- Le panneau plein écran remplace tout : 56 px de barre + image bord à bord + 4 champs méta
  empilés = il faut défiler pour voir la description.
- Pas de retour visuel au tap.

### Axe 7 — Accessibilité : 3-4/10

- 4 contrastes sous 4,5:1 (1,35 / 3,5 / 4,07 / 3,53).
- `user-scalable=no`.
- Plan SVG : `role="img"` + 20 éléments cliquables non focalisables, sans `role="button"`
  → invisibles au clavier et à l'AT, alors que c'est le seul endroit où l'on peut cliquer
  une œuvre directement.
- `#index-overlay` a `aria-modal="true"` mais le focus n'y entre pas (`ui.ts openIndex` ne
  focus rien) et n'en ressort pas.
- `#panel` : `aria-modal="true"` sans piège de focus ; les 8 contrôles du cartel restent
  tabulables derrière.
- `#end` `role="status"` contient 2 boutons → rôle inadapté.
- `#cap-title` est un `h1` qui change à chaque pas (+ un second `h1` dans l'intro) →
  navigation par titres inutilisable ; pas d'`aria-live` sur la légende.
- Focus visible : outline 2 px accent offset 3 px → bon.
- `.mm-stop` a un `<title>` → info-bulle native, pas d'équivalent clavier.
- `prefers-reduced-motion` partiel.
- `lang=fr`, titres de dialogues ok.

### Axe 8 — Cohérence `DESIGN.md` : 3/10

| Écart | Référence | Réalisé |
| --- | --- | --- |
| Pastilles de salle (rayon 999) | §1.2 / §5 | cercles pleins |
| Surfaces pleines | §1.1 | `.room-chip` bg, `.nav-btn` bg, `.btn-primary`, `#cursor-hint`, plaque mobile |
| Accent | §2 | utilisé 12 fois sur un écran |
| Échelle typo | §3 (5 tailles) | 14 tailles + 2 clamps |
| Tracking | §3 (3 valeurs) | 10 valeurs |
| Planchers de taille | §3 | 9 px et 11 px sous `--t1` |
| `#panel-title` | §3/§8 | 28 px hors échelle |
| Filet de progression | §7 (1 px en haut) | 2 px en bas |
| Voile | §2 (≤ 0.8) | opacité 1 |
| Aperçus d'intro | §8 (56 px) | 62 px |
| Ombres | §1.1 | `#panel -18px 0 40px 6%` conforme ✓ |
| Rayons | §5 | 0 partout ailleurs ✓ |
| Amas | §7 (trois) | cinq |
| `touche I` | §7 | documentée, non implémentée |
| Texte < 11 px sur le sol | §9 | `text-shadow` de papier promis, absent |
| Cascade | §6 (60 ms) | 140 ms |

### Axe 9 — Crédibilité premium : 5/10

- Ce qui sonne juste : la scène (verrière, moulures, cartons, bancs), la palette,
  Fraunces/Inter, le cartel à l'italique, la fiche documentaire.
- Ce qui sonne « template » : l'intro centrée sur papier nu, le wordmark en caps espacées
  (cliché 2020), les pastilles de salle (pattern « app », pas « musée »), le curseur « VOIR »,
  les liens `INDEX` / `EXPLORER LIBREMENT` en caps 10 px, le filet de chargement, l'absence
  de crédits / commissariat, aucun texte de médiation, aucune notice de visite.
- Un vrai site de musée donne : une notice (durée de visite, nombre d'œuvres), un cartel
  typographié, une échelle. Ici : 0.
- Verdict : 4,7/10 → pas SOTD, pas nominable.

## Les 5 points qui coûtent le plus

1. Les contrastes du chrome sur la scène (1,35 / 3,5 / 4,07 / 3,53) — le texte disparaît.
2. Le plan illisible (127 px, 3,1 px/m, toiles = trous blancs).
3. Cinq amas + quatre indicateurs de position ; la scène n'est jamais seule.
4. Les pastilles (rayon 999) + surfaces pleines qui contredisent le système et datent le site.
5. Motion non systématique : EMA au lieu de tweens, index/lightbox/fin en coupe sèche,
   voile opaque.

## P0 (bloquant avant toute démo)

- **P0-1** `user-scalable=no` (`index.html:5`) → zoom interdit.
- **P0-2** `#brand-sub` 1,35:1 sur le mur → invisible.
- **P0-3** `#cap-meta` 3,50:1 et `#cap-room` 4,07:1 sur le voile du cartel → la légende,
  élément n°2 de la hiérarchie, est illisible par intermittence (dépend du sol derrière).
- **P0-4** Plan : numéros 1,07–2,64:1 + traits de toiles masqués par leur halo + cibles qui
  se chevauchent (`mm-hit` 12 px, espacement 7 px) → mauvais clic possible.
- **P0-5** Index : `aria-modal` sans déplacement ni piège de focus.

## P1

- Chevauchement des 4 indicateurs de position.
- Pastilles et surfaces pleines.
- 14 tailles / 10 trackings.
- Voile opaque + motion discontinu (index / lightbox / fin).
- Cibles < 36/44 px (`nav-link` 27 px, index mobile).
- Plan sans plaque sur le parquet.
- Accent utilisé partout.
- Titre de légende tronqué (`nowrap` / ellipsis).
- `#cap-title` `h1` mutant + pas d'`aria-live`.
- Curseur « VOIR » (`scale` sur du texte + pastille opaque).
- `#panel-title` 28 px hors échelle.
- Fiche : fermeture automatique du panneau pendant le trajet (`panelTravelUntil`) → clignotement
  possible si on ouvre une fiche depuis l'index loin de la caméra.

## P2

- Aperçus 62 px au lieu de 56 px.
- Cascade 140 ms au lieu de 60 ms.
- Filet de progression 2 px en bas.
- `.mm-halos` sur mobile.
- `#end` `role="status"`.
- Loader `transition 240ms linear`.
- Toast 9 s trop long.
- `.nav-link` `margin-left: 12px` incohérent.
- `#brand` `top: 24` au lieu de 32.
- `mobile cap-room` 9 px / 0.16em.

## Maquette cible du mini-plan (proposition)

> À cette taille un plan ne peut pas être lisible : soit il devient une **carte de position**
> (4 salles + caméra, sans toiles), soit il faut l'agrandir à **≥ 224 px de large**
> (≈ 5,5 px/m) pour que 15 arrêts soient individuellement cliquables.

Spécification retenue :

- **Desktop** : plaque carrée **148 × 148 px** (le bâtiment est un crois de ~41 × 41 m → la
  plaque doit être carrée pour utiliser la surface). Papier, filet 1 px `--line`, aucun
  rayon, aucun ombre, padding 10.
- `viewBox` = bornes + 0,8 m. Murs 1,5 px `#6f6a60` (4,6:1). Baies : le mur s'arrête +
  une croix de 1 px dans le vide.
- Salle active : remplissage accent 0.10 + mur accent 1,5 px. Autres salles : pas de
  remplissage.
- Numéros **11 px** (rendus en `font-size` calculé en px, pas en unités SVG), Inter 500,
  `--muted`, `tabular-nums`, centrés dans la salle et décalés de 0,45 m vers le fond
  (jamais sous la caméra).
- Caméra : flèche accent 2 px (7 × 9 px) + cône 24° à 0.14 sur 2,2 m.
- Survol d'une salle : remplissage encre 0.04 + `pointer` + la ligne méta du cartel affiche
  « Paysages — 4 œuvres · 1 » (le plan **prévisualise** la salle).
- Clavier : 4 `<button>` superposés en absolu sur les salles du SVG (transparents) →
  focalisables, anneau de focus, `aria-label`. Les 20 éléments SVG ne sont pas focalisables.
- **Mobile** : pas de plan, ou un glyphe de position 64 × 64 non interactif `aria-hidden` ;
  la barre de salles donne déjà les 4 salles. Libérer les 84 px de la zone du pouce.

## Ce qu'il faut supprimer

- Les 5 pastilles de salle → une ligne « Salle 2/4 · Paysages » (déjà dans le cartel) +
  un popover « Salles » discret, ou 4 liens texte sans pastille ni fond.
- `#cursor-hint` entièrement.
- Les 15 traits de toiles du mini-plan (ou le mini-plan entier sur mobile).
- `#btn-free` « Explorer librement » dans le chrome desktop → entrée dans l'index + touche `F`.
- Le fond accent de `.room-chip.active`.
- Les 3 vignettes d'aperçu de l'intro (arbitraires, 62 px, cheap) → rien, ou un seul recadrage
  16:9 d'une vraie toile à 40 % derrière le wordmark.
- Le pourcentage du loader (« Chargement de la galerie… 45 % ») → un trait 1 px, pas de nombre.
- L'indice sous le bouton « Entrer » (coquille + 2 lignes) → fusionner dans le sous-libellé du bouton.
- La vignette de la dernière œuvre sur `#end`.
- La vignette `#app::before` 5 % : garder le grain, supprimer le vignettage.
- `.btn-primary` en accent plein → filet 1 px + texte accent.
- Le toast d'entrée (« Faites défiler… ») — l'intro le dit déjà.
- Le tiret cadratin `::before` de `#brand-sub`.

## Ce qui manque pour être crédible

- Une notice de visite (durée, nombre d'œuvres).
- Une mention du commissariat / des crédits.
- Les dimensions réelles + la salle sur le cartel 3D.
- Un « à propos ».
- Un plan des salles une fois, dans l'index.
- Un vrai écran de fin.

## Périmètre et limites de ce brouillon

- Les captures du sous-agent sont hors du dépôt (dossier d'attachements) et n'ont pas été
  copiées ici.
- Les écrans panneau / index / lightbox / fin n'ont **pas** été capturés : ils sont jugés
  d'après le code et les propositions, pas d'après le rendu.
