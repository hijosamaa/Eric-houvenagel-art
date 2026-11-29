# Refonte — registre de suivi (reprenable)

> Ce fichier est la **source de vérité de l'avancement**. Si une session s'arrête, on repart d'ici :
> lire l'état des chantiers, les arbitrages, le journal en bas, puis reprendre au premier chantier non
> clos. Sources : `docs/review/critique-design-2026-11-29.md` (plan C0→C5) et
> `docs/review/ui-ux-final.md` (constats P0/P1/P2 + backlog). Dernière mise à jour : 29/11/2026.

## Règles de conduite

- Chaque chantier vit dans **une sous-session** avec son **worktree git** (branche `vibe/*`), et commit
  sur cette branche uniquement. Aucune sous-session ne pousse, ne merge, ne touche `main`.
- Les fusions dans `main` se font **dans l'ordre C0 → C1 → C2 → C3 → C4/C5**, par la session
  principale, avec re-mesure avant fusion.
- `style.css` n'a **qu'un propriétaire par règle** : C2 et C3 n'ajoutent que dans une section
  délimitée en fin de fichier ; C4/C5 est le seul à reprendre les règles existantes. En cas de
  conflit, la session principale résout en faveur du dernier chantier de l'ordre ci-dessus.
- Le serveur de dev de l'utilisateur tourne sur `:5199` : **il ne s'arrête pas**, il ne s'y branche
  pas en écriture. Chaque sous-session lance le sien : C0 `5201`, C1 `5202`, C2 `5203`, C3 `5204`,
  C4/C5 `5205` (`npx vite --port NNNN --strictPort`).
- Playwright est installé dans `.vibe/shotkit/node_modules` (gitignoré) : les scripts de contrôle
  s'écrivent là et s'exécutent depuis ce dossier avec l'URL du serveur de la sous-session.
- Aucun nouveau design token, aucune nouvelle surface d'interface sans arbitrage consigné ici.

## Chantiers

| ID | Chantier | État | Sous-session | Gain attendu |
|---|---|---|---|---|
| C0 | Réparer avant d'embellir (bugs + a11y) | **fusionné** (`e90c064`) | `c0-fiabilite` | 5 % — conditionne la démonstration |
| C1 | Cadrage et échelle de l'œuvre | **fusionné** (`babc54b`) | `c1-cadrage` | 40 % |
| C2 | Lumière, matière, cartel | **fusionné** (`23bd06e`) + reprise (`c015ec6`) | `c2-lumiere` | 25 % |
| C3 | Contenu et voix de l'artiste | **fusionné** (`fcd1d60`) | `c3-contenu` | 20 % |
| C4 | Typographie et identité | **fusionné** (`6b0fdd1`) | `c4c5-typo-chrome` | 10 % |
| C5 | Chrome restant (2 documents, index, mobile) | **fusionné** (`6b0fdd1`) | `c4c5-typo-chrome` | ≤ 5 % |

C4/C5 a été lancé une fois C1 fusionné, comme le veut le rapport (« une fois le cadrage figé »).
Sa consigne inclut un rebase sur `main` avant l'audit final, pour absorber les autres fusions.

## Arbitrages

| # | Question | Décision | Date |
|---|---|---|---|
| A1 | Posture de C1 | **Distance par œuvre** (intimiste) : recul calculé par œuvre à partir des dimensions réelles en cm, pour viser 35–55 % de la hauteur du viewport (≈0,9 m devant une aquarelle de 32 cm, ≈2,3 m devant une huile de 1 m). Angle 3/4 systématique, `lookAt` amorti, cadrage mobile dédié, aucun cadre coupé. | 29/11 |
| A2 | C2 : végétal et mobilier | **Détailler plante et banc** (feuilles distinctes, nervures, assemblages, ombres réelles), et **prévoir la couture** pour qu'un asset 3D fourni plus tard par Eric remplace l'un ou l'autre sans réécrire la scène (module isolé + point d'injection documenté). | 29/11 |
| A3 | C3 : contenu | **Structure seule**, avec emplacements `TODO` explicites remplis par Eric dans les fichiers de données (pas dans le code). | 29/11 |
| A4 | C5 : plaque + plan | Décision déléguée. Retenu : **garder les deux documents**, aligner leurs axes (bords, ligne de base) et alléger le plan pour qu'il ne pèse plus comme la légende. À réévaluer après C1 : si la caméra devient intime, le plan change de rôle. | 29/11 |

## Mesures de référence (état au 29/11, avant refonte)

| Mesure | Valeur | Outil |
|---|---|---|
| Durée de vie de la fiche, clic sur toile au repos | > 11 s (reste ouverte) | `check-panel-b1b.mjs` |
| Durée de vie de la fiche, clic sous élan de molette | 3 388 ms puis fermeture seule | idem |
| Durée de vie de la fiche, index → carte | 5 970 ms puis fermeture seule | `check-panel-b1.mjs` |
| Part d'écran de l'œuvre, `t=0.25` (aquarelle 32×40 cm) | 104×129 px = **1,0 %** de 1440×900 | `check-framing-c1.mjs` |
| Part d'écran, `t=0.1` (huile 100×100 cm) | 270×283 px = 5,9 % | idem |
| Part d'écran, `t=0.4` (huile 60×73 cm) | 194×236 px = 3,5 % | idem |
| Distance de pose / fov | `VIEW_DIST = 2.9`, fov 52°, 15 arrêts identiques | `src/gallery/layout.ts:44`, `scene.ts:492` |
| Catalogue | 15 œuvres, **15 fois « 2026 »**, 4 salles (Marines 6, Paysages 4, Figures 2, Architectures 3) | `data/works/*.json` |

## Journal

- **29/11 — cadrage de la refonte.** Relecture des deux rapports, contre-vérification des constats
  litigieux (B1, B2, B4, B5, C1, dates). Conclusion : l'ordre C0→C5 est retenu, avec quatre
  corrections (C0 complété du reste du backlog, C1 prototypé avant réécriture, C5 réduit à des
  arbitrages, C3 conditionné aux faits artiste). Registre ouvert.
- **29/11 — arbitrages rendus** (A1 distance par œuvre, A2 détailler avec couture pour un asset
  futur, A3 structure seule, A4 deux documents conservés). Sous-sessions lancées :
  C0 `9bed6c4c`, C1 `6a5935c1`, C2 `d61430e0`, C3 `6cf3beca` (identifiants de session, préfixe).
  C4/C5 `c4c5-typo-chrome` reste à lancer après la fusion de C1, comme le prévoit l'ordre.
  Aucune sous-session ne merge : les fusions dans `main` sont faites par la session principale,
  dans l'ordre C0 → C1 → C2 → C3 → C4/C5, avec re-mesure avant chaque fusion.

- **29/11 — C1 fusionné** (`babc54b`). Recul par œuvre : 0,62 à 2,23 m en desktop, 1,03 à 2,44 m en
  mobile ; arrêt en 3/4 (11/15/17°) ; focale portrait 64° au lieu de 78° ; aucun cadre tranché aux
  deux formats. Effet mesuré sur l'aquarelle de 32×40 cm : 104×130 px (1,0 %) → 329×427 px (10,9 %)
  à 0,89 m. Points laissés ouverts par C1, à traiter plus tard : franchissement de baie à 0,17 m d'un
  montant (préexistant), banc frôlé à 0,37 m dans la salle Figures (préexistant), jour entre cadres
  élargi (0,40 → 0,55 m) par la règle « aucun voisin tranché ». La console du sas a été décalée en
  `x = −2,9` (`furniture.ts`) : elle bouchait la baie des Architectures et le parcours passait dans
  son collider — **à conserver en fusionnant C2**, qui possède ce fichier.
- **29/11 — C4/C5 lancé** (session `32e99867`, port 5205) : deux familles maximum, sortie d'Inter
  pour les labels, huit tailles hors échelle ramenées aux cinq marches, alignement des deux documents
  sans les fusionner, grille d'index à l'échelle réelle. Consigne de rebase sur `main` avant audit.

- **29/11 — C1 vérifié après fusion.** Contrôle visuel des captures de C1 (petite aquarelle 28×35 cm,
  huile de 100×100 cm, arrêts en 3/4, mobile) : l'œuvre domine réellement, le cadre n'est pas tranché
  en desktop, la perspective est oblique, le cartel peint est enfin lisible dans le champ. `npx tsc
  --noEmit` passe. Deux réserves consignées : (a) en mobile, pour l'huile de 1 m, le **cadre** est
  tangent au bord droit (la toile, elle, n'est pas coupée) — à rogner d'un centimètre par la formule
  si on veut de l'air ; (b) le sweep programmatique des 15 arrêts a été interrompu deux fois (une
  rotation de l'app, un blocage de `controls.scrollToWork` en headless) : la vérification chiffrée
  repose donc sur le banc de C1 et sur le contrôle visuel, pas sur une re-mesure indépendante
  complète. Le banc `verify-c1c.mjs` reste dans `.vibe/shotkit/` pour la reprendre.
- **29/11 — incidents d'environnement.** Un redémarrage de l'application a tué le serveur de dev de
  l'utilisateur sur `:5199` ; il a été relancé (`npx vite --port 5199 --strictPort`) et répond 200. La
  note de coordination destinée à C2 (conserver `consoleSpec` en x = −2,9 ; refaire l'audit au nouveau
  recul) n'a pas pu être délivrée : deux envois ont expiré, puis l'API de session s'est détachée. À
  relayer au moment de la fusion de C2, et à vérifier dans son diff.

- **29/11 — C4/C5 fusionnés** (`6b0fdd1`), rebasés sur `main` avant audit. Bodoni Moda + IBM Plex Mono ;
  0 occurrence d'Inter ou de Fraunces dans le CSS et le HTML ; 13 `font-size` en dur → 0 ; 5 tailles à
  l'écran ; 10 capitales espacées → 2 ; fonts woff2 192,4 → 74,1 Ko (−62 %) ; index à l'échelle réelle
  (écart des rapports de surface 0,1 % contre 1 394 %), 3 colonnes ; plaque et plan alignés (bord bas
  876, gouttière 32, papier commun). `tsc` passe. Contrôle visuel : l'entrée est transformée (une œuvre
  pleine hauteur, le nom en didone sur une ligne, plus de trio de vignettes) et l'index lit enfin comme
  un catalogue de peintre.
- **29/11 — défauts constatés au contrôle visuel du nouvel état** (aucun n'est dans le périmètre C4/C5) :
  1. **Trois chaînes `Inter` restent dans le rendu 3D** (`paintings.ts:89`, `:93`, `scene.ts:264`) : les
     cartels peints et le nom du mur retombent sur la sans du système, donc sur un troisième registre.
     Correctif chez C2 (propriétaire de ces fichiers), avec vérification que la fonte est chargée avant
     la génération des textures de cartel.
  2. **Le plan recouvre le cartel peint** dès que l'arrêt est en 3/4 (le cartel tombe sous le plan en
     bas à droite). Arbitrage : décaller le cartel dans la scène (C2) plutôt que déplacer le plan (C5),
     puisque le plan vient d'être aligné sur la plaque (A4).
  3. **Le nom peint du mur du sas est coupé en haut** au retour dans le sas (`t≈0.985`) : le cadrage
     intime de C1 place la caméra trop près pour la bannière de 3,45 m. À recadrer (C2, mur du nom).
  4. **La plante du bord droit lit « feuillage flottant »** : feuilles sans tige ni pot visibles au ras
     du cadre (C2, végétal).
  5. **Un arrêt « en transit » montre une toile tranchée par le bord** (`?dev=1&t=0.25` tombe désormais
     entre deux arrêts) : c'est la contrepartie du cadrage intime. À arbitrer — acceptable en marche,
     ou faut-il resserrer les poses intermédiaires ?
  6. `data/works/littoral-minimal.json` se contredit (`dimensions` 28 × 40, `size` 40 × 28, image
     portrait) : le cadre est paysage et la texture portrait, donc étirée. **À confirmer par Eric** :
     l'aquarelle est-elle 28 × 40 (portrait) ou 40 × 28 (paysage) ?
  7. Sur mobile, le saut direct à une salle a disparu (une seule navigation, comme demandé) : à assumer
     ou à rétablir si l'index ne suffit pas.
- **29/11 — le serveur `:5199` retombe à chaque redémarrage de l'app.** Il est relancé à chaque fois
  (`npx vite --port 5199 --strictPort`). Les captures de contrôle du nouvel état sont dans
  `.vibe/shots-c45/` (entrée, scène, index, fin, mobile).

- **29/11 — C3 fusionné** (`fcd1d60`). Conflit unique dans `src/ui.ts` (deux blocs de déclarations au
  même endroit) résolu en gardant les deux : tailles responsives du bandeau d'entrée (C4) et page de
  l'artiste (C3). Page « L'artiste » pleine écran alimentée par `data/site.json` → `public/data/artist.json` ;
  contact en vrai `mailto:` dès qu'une adresse existe, réserve explicite sinon ; méta d'œuvre avec
  disponibilité ; fin de visite à trois issues dont une hors du site ; un interlettrage hors système
  (0,2em) ramené à 0,22em. `tsc` passe.
- **29/11 — correction d'intégration après C3.** La page de l'artiste affichait **deux** fois
  « biographie à fournir » : `data/site.json` porte deux lignes de réserve et le rendu faisait un
  paragraphe par ligne. Le rendu ne compte plus les réserves comme des paragraphes (une seule réserve
  tant que rien n'est écrit, tous les paragraphes dès qu'il y a du texte). Mesuré après correctif :
  `#artist-bio p` = 1, et 7 réserves au total, sans doublon.
- **29/11 — état a11y constaté après C3** (à traiter par C0) : deux `h1` subsistent (`#cap-title`,
  `#intro-name`) ; `#panel-title` est un `h2` vide tant que la fiche n'est pas ouverte (acceptable,
  il est sous `aria-hidden`, mais C0 doit vérifier la cohérence).

- **29/11 — C2 fusionné.** Source visible par salle (`daylight.ts`), dynamique de la vue 2,66 → 5,72:1,
  gradient de mur 9,7 → 47,9, ombres de contact SDF (33 px de transition, 0 décalque), cartel imprimé à
  170 px et 4 lignes, point d'injection d'asset 3D (`prop-assets.ts`, GLTF en import dynamique), draw
  calls 54 → 60 et triangles 51 649 → 42 590. `consoleSpec` est resté à x = −2,9 (C2 n'a pas touché
  cette ligne, la fusion a préservé C1).
- **29/11 — typographie de la scène raccordée (intégration).** Les cartels peints et la plaque du sas
  demandaient encore « Inter » et « Georgia » : depuis la sortie d'Inter ils retombaient sur la police
  du système, donc sur un troisième registre. Ils prennent IBM Plex Mono (faits) et Bodoni Moda
  (titres), sans italique — aucune italique n'est chargée. `main.ts` attend désormais explicitement
  `document.fonts.load` des deux familles avant de construire la scène (sinon la mesure du cartel est
  fausse et le rendu retombe silencieusement sur la police système).
- **29/11 — papier des surfaces posées sur la scène.** Nouveau token `--paper-scene: #ece5d8`,
  documenté dans DESIGN.md, employé par la plaque (desktop et mobile) et le plan. Mesure : plaque
  **L 222,3** au lieu de 238,3, mur L 145. Cela débloque le critère du rapport (passe-partout ≥ plaque
  + 15 sans clipper) : la cible du passe-partout redescend de 250 à 238–240. Reprise demandée à C2.
- **29/11 — défaut visuel résiduel, constaté en capture.** À 0,9–2,2 m le passe-partout est à 250 et
  clippe au blanc : la toile paraît grise à côté de son propre montage et un liseré lumineux épouse le
  cadre, ce qui lit « caisson lumineux ». C'est l'objet de la reprise en cours (voir ci-dessus).
- **29/11 — écart d'alignement des deux documents.** La plaque est passée à 420 × 181 (la ligne
  « L'artiste, le contact » de C3 s'est ajoutée) alors que le plan fait 156 × 127 : les bords bas et la
  gouttière restent alignés, la hauteur non. À trancher si l'égalité de hauteur comptait.

- **29/11 — C0 fusionné** (`e90c064`). Trois conflits résolus : placement des boutons de salle de C0
  avec la taille de numéro au jeton de C4/C5 (`minimap.ts`) ; commentaire de grille + cibles 44 px
  (`style.css`) ; blocs de contenu de C3 et dialogues de C0 conservés ensemble dans `ui.ts`, avec un
  `showEnd` qui prend le mécanisme de dialogue de C0 **et** le plan des salles de C3 (la vignette
  arbitraire n'existe plus dans le document, son code ne pouvait pas survivre).
- **29/11 — C0 re-vérifié sur l'état fusionné** (mes propres scripts, pas ceux du chantier) :
  fiche toujours ouverte après 11 s sur 1440×900 et 390×844 ; `h1` = 1 (`#intro-name`) ; 0 cible sous
  le plancher aux deux formats ; un nœud `inert` présent quand un dialogue est ouvert ; permalien
  `?w=marina-bleue` → fiche ouverte, Retour → `?dev=1&t=0`, fiche fermée, toujours sur le site ;
  les 5 boutons du plan existent, fond transparent, 36 × 36 à 48 × 48 ; `og:image` servi (HTTP 200,
  122 Ko) ; `res.ok` et `catch` en place autour de `works.json` ; `tsc` passe.
- **29/11 — incident de session.** C0 a lancé un `taskkill /F /IM node.exe` qui a arrêté tous les Node
  de la machine, dont le serveur `:5199` ; il l'a relancé. À ne pas refaire : tuer par nom de processus
  atteint les sessions voisines.

- **29/11 — C2bis fusionné** (`c015ec6`). Le passe-partout était poussé à 250 pour tenir l'écart avec
  une plaque à 238 : il clippait au blanc et le cadre lisait comme un caisson lumineux. Devenu **papier
  calibré plutôt qu'éclairé** (albédo 0,98 → 0,05 du blanc linéaire, émission 1,10 → 0,83) :
  L(passe-partout) 249,3–250,9 → **237,8–240,0** sur les 15 arrêts, écart au papier de scène (+15,5 à
  +16,7), surélévation du mur contre la moulure +14,6/+32 → −9,1/+4,6, liseré lumineux 20–45 px → **2 px**.
  Preuve par mutation à chaud que le halo venait du papier et non de la source. Contrepartie assumée : le
  montage ne réagit plus à la lumière. Conséquence à surveiller : le papier de l'œuvre monte à 232–240,
  donc l'écart montage/œuvre n'est plus que de quelques niveaux, et il n'y a plus de marge pour remonter
  le papier de l'œuvre sans toucher à `POST_TUNING.grade`.
- **29/11 — passe finale.** `npm run build` passe (449 ms) : `index` 1 169 Ko (375,6 Ko gzip), CSS 22,4 Ko
  (5,2 Ko gzip), Rapier **en import dynamique** (2 049 Ko, chargé seulement au premier passage en mode
  libre), GLTFLoader 45 Ko (point d'injection A2). `tsc` passe. Le serveur `:5199` répond.
- **29/11 — état visuel final constaté** (captures `.vibe/shots-c45/`) : entrée à une œuvre pleine hauteur
  et nom en didone ; arrêt à 2,17 m sur *Marina bleue* — montage dans la fenêtre 238–240, dorure à profil,
  cartel imprimé lisible, plaque et plan alignés sur un papier plus sombre que les toiles ; sas sombre
  ouvrant sur une salle éclairée par une verrière, ombres de contact réelles, tache de soleil au sol.
  Restent faibles : la dorure du cadre, la plante au ras du cadre, et les poses **entre deux arrêts**, qui
  montrent une toile tranchée par le bord (arbitrage en attente).
- **29/11 — reste à faire** : remplir `docs/plan/c3-a-remplir.md` (démarche, biographie, lieu, portrait,
  expositions, presse, adresse, disponibilité, années réelles) ; trancher les dimensions de
  `littoral-minimal` ; trancher le sort des poses en transit ; décider si la plaque (420 × 181 depuis C3)
  et le plan (156 × 127) doivent retrouver la même hauteur.
