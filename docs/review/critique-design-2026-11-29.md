# Critique de design — état au 29/11/2026, 00:15

**Aucun fichier de code n'a été modifié pour produire ce document.** Il contient une critique
mesurée de l'état courant (chrome HTML/CSS + rendu 3D + surfaces secondaires) puis un plan de
refonte ordonné par gain réel. Rien n'est engagé : chaque chantier attend un feu vert.

> ⚠️ **Contexte de captation.** Une session concurrente écrivait dans le dépôt pendant l'analyse
> (`3f96104 feat(chrome): plaque de légende, plan-document, une seule position` à 00:07). Les
> captures et mesures datent de **00:05–00:15**. Trois points ont bougé en cours de route et sont
> marqués **[corrigé à 00:07]** dans la suite : pilules de salle retirées en desktop, plan sorti du
> cartel vers un document 156×156 en bas à droite, `maximum-scale=1.0, user-scalable=no` remplacé
> par `viewport-fit=cover`.

**Méthode.** Chrome headless (SwiftShader) piloté en CDP, 1440×900 et 390×844, sur le serveur de dev
existant (`:5199`) via l'outil de mise en scène du dépôt (`?dev=1&t=…`). Mesures de luminance
relative sur les PNG, `getBoundingClientRect`, `getComputedStyle`, `MutationObserver`, CDP Network,
`impeccable detect` (fichiers + URL desktop + URL mobile). Deux revues indépendantes (design /
mesure) ont été produites séparément puis synthétisées ici.

Reproductibilité : `?dev=1&t=0.02|0.25|0.62|0.97` saute l'intro et pose le parcours ;
`?dev=1&cam=x,z,yaw,pitch` pose la caméra libre. Les captures de travail sont dans
`%TEMP%\crit-shots\` (`now-t025.png`, `now-mobile-t025.png`, `now-index.png`, `panel.png`,
`mobile-panel.png`, `scene-t0.62.png`), non versionnées.

---

## 1. Verdict

| Barème | Note | Bande |
|---|---|---|
| Usage — heuristiques Nielsen, 10 × 4 | **23 / 40** | Acceptable (« significant improvements needed ») |
| Craft — « mérite-t-il un Awwwards SOTD ou un FWA ? » | **12 / 40** | Poor |

**Le design system est bon et il est déjà appliqué.** Le chrome est discipliné : un seul rayon
(`--r: 0` + `--r-round` réservé aux ronds), deux ombres autorisées et employées, action primaire en
filet et non en aplat, quatre durées, tokens partout, `style.css` ne produit **aucun** finding du
détecteur. C'est un actif rare, à ne pas casser.

**Le chrome est néanmoins un gabarit.** Fraunces + Inter, crème `#faf7f2`, papier `#fffdf9`,
capitales à +0,22 em, trio de vignettes, micro-liens soulignés en coin : c'est la signature exacte du
« tasteful minimal » génératif de 2024-2026. Le détecteur le dit deux fois
(`overused-font: inter`, `overused-font: fraunces`, `cream-palette rgb(250,247,242)`).

**Ce qui rend le site moche n'est ni le chrome ni le slop.** C'est la scène : l'œuvre occupe **1,9 %
de l'écran**, le papier de l'interface est plus lumineux que le passe-partout des toiles, et il n'y a
aucune lumière. 80 % du malaise est du **travail non fait**, pas un mauvais choix.

---

## 2. Est-ce que ça fait « AI slop » ?

| Marqueur | Présent | Lecture |
|---|---|---|
| Fraunces + Inter | **oui, intact** | le duo par défaut du modèle. Seul choix vraiment générique à changer |
| Crème `#faf7f2` / papier `#fffdf9` | oui | **justifié** : la palette est tirée des aquarelles. À garder |
| Cartes blanches arrondies | **non** | rayon 0, ombres retirées, primaire en filet — vérifié dans le code |
| Pastilles pilule | moitié | retirées en desktop **[corrigé à 00:07]** ; restent **5 cercles blancs** de 44 px en mobile |
| Mini-plan flottant | **oui, le motif reste** | devenu un plan d'architecte propre (baies, toiles à leur largeur réelle, cône caméra), mais c'est toujours une mini-carte dans un coin d'une surface Experience |
| « Tasteful minimal » interchangeable | oui pour l'intro et l'index, non pour la scène | la scène a un vrai parti pris : plan en croix, verrière à meneaux, moulures, cartels, dimensions réelles |

Marqueurs supplémentaires, non évidents mais décisifs : **10 px capitales + 0,22 em sur tous les
labels** ; **le trio de vignettes** de l'intro ; **les micro-liens soulignés** en coin ; **le scroll
transformé en caméra** (genre très saturé depuis 2023) ; **un catalogue de 15 œuvres toutes datées
2026**.

**Test du remplacement.** Échange le nom du peintre, les toiles et la palette contre ceux d'un autre
artiste : le chrome tient, la scène tient, l'intro et l'index tiennent. C'est exactement le problème —
**ils tiendraient pour n'importe qui.**

Conclusion utile, parce qu'elle commande deux chantiers différents : ce n'est pas du slop génératif,
c'est du **slop de gabarit posé sur une charpente originale**.

- **Slop (3 décisions, ~3 jours)** : la fonte, l'intro, l'index-cartes, le genre « 3D gallery au scroll ».
- **Inachevé (~3 semaines)** : la lumière, la matière, le cadrage, le cartel, l'artiste absent, les bugs.

---

## 3. Ce qui est laid — mesuré, pas ressenti

1. **L'œuvre ne domine pas.** `t0.25` : deux aquarelles à **149×180 px** et **175×137 px**, soit
   **1,9 % de l'écran** chacune (3,9 % à deux). Mobile : **55×73 px CSS**. `t0.62` : la même distance
   donne 376×453 px à une huile de 100 cm — le cadrage n'est réglé que pour la plus grande toile, et
   le cadre suivant est coupé net au bord droit (x > 1415).
2. **Le chrome est l'objet le plus lumineux**, contre le principe n°1 de `DESIGN.md` : plaque de
   légende **L 241** > blanc du passe-partout **L 178** > mur **L 160**. Sur mobile, **15,5 % des
   pixels sont > 235** et ce sont tous du chrome.
3. **Pas de lumière.** Dynamique globale **2,34:1** sur `t0.25` (p5 151 / p95 230), écart-type du mur
   **2,1 sur 255** sur 500×250 px. Aucune source visible, aucun cône, aucune pénombre. Les toiles ne
   s'allument pas : leur blanc est plus sombre que l'interface.
4. **Matière « démo moteur ».** Ombres de contact en décalques (le sol passe de 119 à 45 en 20 px sous
   le banc, contour rectangulaire, aucune autre ombre portée) ; plante de gauche = 12 feuilles
   identiques, plates, sans nervure ; banc = plateau + 4 pieds, sans assemblage ; dorure du cadre
   Figures saturée sans gradient ; parquet uniforme qui pèle ; marques noires en pointillés le long de
   la plinthe dans le sas.
5. **Le cartel peint est un sticker.** `t0.25` : **52×32 px**, texte ≈ 4 px, filet noir de 1 px,
   aucune ombre de feuille. `t0.62` : 88×38 px, 4 lignes illisibles. C'est l'objet le plus « galerie »
   du site.
6. **Deux « documents » concurrents.** Plaque papier 420×158 en bas à gauche, plan papier 156×156 en
   bas à droite : même fond, même rayon, même poids. L'œil lit deux cartes, pas une salle + un outil.
7. **L'index efface l'échelle.** Toutes les plaques dans la même fenêtre 4:3 (248×186) : une huile de
   100×100 et une aquarelle de 25×36 occupent la même surface, et un portrait laisse ~60 % de papier
   mort. 5 colonnes à 1440 pour des salles de 6/4/2/3 œuvres → **10 cellules vides**. Des cartes
   blanches à filet = grille de marketplace, pas catalogue de peintre.
8. **Le dernier écran.** `t0.97` finit sur un mur nu avec un ficus, « ENTRÉE / Eric Houvenagel » en bas
   et « SALLE / Figures » peint sur le mur : trois labels qui se contredisent. Le bandeau de fin
   n'apparaît qu'à 98,5 %.
9. **La fiche est plus faible que la scène.** Quatre rangées de méta pleine largeur sur mobile
   (~480 px de haut) repoussent « Voir en grand » sous la ligne de flottaison ; la fiche se
   **referme 47 à 194 ms après son ouverture** (voir §5).

---

## 4. Face aux meilleurs (Awwwards SOTD / FWA / galeries d'art)

Références : Gagosian, Pace, Olafur Eliasson, Gerhard Richter (Atlas), Rijksmuseum, Google Arts
« Pocket Gallery », Lusion, Bruno Simon, Active Theory, Immersive Garden, teamLab.

| Axe | Ce que font les meilleurs | Ici | Écart |
|---|---|---|---|
| Cadrage caméra | 1,2–1,5 m du mur, œuvre à 35–55 % de la hauteur, vue 3/4, un pas d'avance à la demande | distance fixe 2,9 m, fov 52°, frontal, 10 arrêts identiques | **rédhibitoire** |
| Échelle de l'œuvre | 60–80 % du viewport, marges 40–80 px | 1,9 % de l'écran | **rédhibitoire** |
| Hiérarchie | le papier d'interface toujours plus sombre que le papier de l'œuvre | plaque 241 > passe-partout 178 > mur 160 | majeur |
| Cartel | objet dessiné : papier, 4–5 lignes, filet, 10–15 cm sous le cadre, aligné sur son bord | 52×32 px, texte 4 px | majeur |
| Densité du vide | masse composée : ligne de sol, banc, ombre, baie, **un** objet | 81 % de mur sans événement, sans ligne de sol | majeur |
| Matière | réponse spéculaire, occlusion, hiérarchie des valeurs | chaux σ 2,1, décalques, primitives | **rédhibitoire** |
| Typographie | un parti pris : didone éditorial **ou** mono technique | Fraunces italique + Inter 10 px / 0,22 em | majeur |
| Mouvement | le mouvement *révèle* (ouverture, profondeur, son) | un tween de 700 ms + un voile | majeur |
| Contenu | bio, démarche, expositions, presse, contact, prix, permalien | aucun des sept | **rédhibitoire** |

**Les trois écarts les plus coûteux**, dans l'ordre : (1) cadrage et échelle de l'œuvre ; (2) lumière
et matière à 1 m ; (3) contenu et voix de l'artiste. Le quatrième, le moins cher : la typographie.

**Un jury tranche en dix secondes sur une capture.** Il verra un mur beige vide, deux timbres, une
plante en carton et un cartel de 4 px. Chacun de ces quatre éléments suffit à clore le dossier.

---

## 5. Faits techniques et conformité (hors design, mais bloquants)

Mesuré au 00:15, `?dev=1&t=0.25`, cache désactivé.

| # | Constat | Mesure | Sévérité |
|---|---|---|---|
| B1 | **La fiche se referme seule** après son ouverture | `.open` ajouté à 709–807 ms, retiré à 756–997 ms → **47 à 194 ms** de vie. Le contenu n'est jamais lisible ; `#panel-zoom` jamais cliquable ; la lightbox est inatteignable par ce chemin | **P0** |
| B2 | **Échec de chargement silencieux** | `src/main.ts:46` : `fetch` + `res.json()` sans `try/catch` ni `res.ok`. `works.json` absent → « Chargement de la galerie… » + bouton grisé, indéfiniment | **P0** |
| B3 | Aucun état adressable | zéro `pushState`, hash ou route. Pas de permalien d'œuvre ; le bouton Retour quitte le site | P1 |
| B4 | `og:image` vide | `index.html` — un lien partagé s'affiche sans image | P1 |
| B5 | Dialogue | `#panel` : `aria-modal="false"` au balisage, `"true"` à l'ouverture, **attribut supprimé** à la fermeture ; 6 focusables sous `aria-hidden="true"` fiche fermée ; `#index-overlay` n'a pas d'`aria-hidden` et laisse 4 tabbables actifs derrière ; focus non déplacé à l'ouverture de l'index | P1 |
| B6 | Cibles sous le plancher | `#index-close` **34×34** (desktop et mobile) ; `#btn-index` **41,5 px** de large en mobile (< 44) ; `#panel-prev/next` **12×25**, `#panel-close` **16×24** en desktop (< 36) | P2 |
| B7 | Focus | une seule règle, `:focus-visible` — 26/26 arrêts clavier avec indicateur, mais **aucun** style pour les deux éléments focalisés par script (`#panel-close`, `#lb-close`) | P2 |
| B8 | Contrastes | minimum réel **4,70:1** (`#cap-meta` 11 px en mobile) : AA tenu de justesse, AAA non. `#cap-meta` desktop 4,79. Aucun texte sous 11 px réellement porteur n'est en échec de contraste, mais **5 labels fonctionnels sont à 10 px** (`#btn-free`, `#btn-index`, `#end-note`, `#intro-tagline`, `#btn-enter`) | P2 |
| B9 | Poids à la première visite (dev, non minifié) | 15,7 Mo / 66 réponses desktop, 13,0 Mo mobile — dont `three.module` 6,0 Mo, textures 5,7 Mo. LCP mesuré de **1 164 à 5 048 ms** selon l'instant de premier rendu de la scène. **Le build de production n'a pas été mesuré** | à mesurer |
| B10 | `#minimap` | position stable (1252 / 720 aux 4 arrêts : la variation vue plus tôt venait d'un état intermédiaire), `display:none` en ≤ 720 px, **0 élément focusable** : les 4 salles sont des `<path>` cliquables au pointeur seulement | P2 |
| B11 | `.mm-num` | `font-size: 2.6px` (viewBox en mètres), rendu effectif **9,23 px** — sous le plancher fonctionnel | P3 |
| B12 | Autres | 15 œuvres toutes datées 2026 ; `role="status"` sur un conteneur à deux boutons (`#end`); « Explorer librement » visible alors que la doctrine dit « un mode, pas un bouton » | P2 |

---

## 6. Le système est-il bon, ou mauvais en soi ?

**Bon, meilleur que son rendu, et pas « mal exécuté »** au sens où le code trahirait la doctrine : le
code la suit et la cite. Trois défauts **structurels** expliquent les fuites.

1. **Il sous-spécifie les rôles.** Cinq marches pour huit rôles réels (marque, titre de fiche, titre
   d'index, titre de carte, méta mobile, curseur, titre de salle, libellé) → le code improvise :
   **8 tailles hors échelle** mesurées (8,5 / 11 / 15,5 / 16 / 19 / 20 / 28 / `clamp(26,4vw,40)`),
   alors que `DESIGN.md` promet « cinq tailles, aucune autre ». Ajouter **2–3 marches + une règle par
   rôle** suffit à supprimer la dérive.
2. **Deux principes se contredisent en production.** « L'œuvre est le seul objet lumineux » et « la
   profondeur vient de la scène, pas du CSS » sont justes, mais une légende lisible sur un sol clair
   exige une plaque — et la plaque livrée est à L 241, avec une ombre portée sur `panel.png`, c'est-à-
   dire la « couture visible » que le §5 interdit. Le système n'a pas tranché : il a reporté la
   tension sur l'exécution.
3. **Il est muet sur le contenu.** Aucune règle sur la bio, la démarche, les dates, le contact, les
   prix, l'adresse des œuvres. Un système pour un artiste sans règle pour la parole de l'artiste
   produit exactement ce résultat : un site très bien tenu qui ne dit rien de personne.

Et une décision à corriger : **l'indicateur de position unique est un filet de 1 px à y=0, à 1,17:1
sur le mur.** Le principe est bon, l'objet choisi ne peut pas faire le travail. Le compte lisible
(« 4 / 15 ») doit vivre dans la légende, le filet reste un bonus.

---

## 7. Plan de refonte, ordonné par gain

Rien n'est engagé. Chaque chantier est indépendant, numéroté, avec ses critères d'acceptation
mesurables. Les pourcentages sont la part du gain restant.

### C0 — Réparer avant d'embellir (~5 % du gain, 0 risque) — priorité absolue

| Action | Critère d'acceptation |
|---|---|
| Cesser la fermeture automatique de la fiche | la fiche reste ouverte > 10 s sans interaction ; `#panel-zoom` cliquable ; lightbox atteignable par clic |
| `try/catch` + `res.ok` sur le chargement de `works.json` | avec un `works.json` invalide : message explicite + bouton « Réessayer », jamais de loader infini |
| `og:image` renseigné (une œuvre, 1200×630) | un partage de lien affiche l'image |
| Permalien d'œuvre (`?w=<slug>` ou `#/<slug>`) | ouvrir l'URL ouvre directement la fiche de l'œuvre ; le bouton Retour revient à la salle |
| `aria-modal` cohérent, `inert` sur le fond quand un dialogue est ouvert, focus déplacé à l'ouverture et rendu à l'origine | 0 focusable atteignable derrière un dialogue ouvert ; `aria-modal` identique au balisage et au runtime |
| Cibles ≥ 36 px desktop / ≥ 44 px mobile, y compris `#index-close` et les trois boutons de la fiche | audit `getBoundingClientRect` : 0 élément sous le plancher |
| Style de focus pour les éléments focalisés par script | `#panel-close` et `#lb-close` affichent l'anneau après ouverture au clavier |

### C1 — Cadrage et échelle de l'œuvre (~40 %, le seul réglage qui améliore les 15 toiles)

**Constat de départ** : 1,9 % de l'écran, distance fixe, frontal, 10 arrêts identiques.

| Action | Critère d'acceptation |
|---|---|
| Distance de pose **calculée par œuvre** à partir de ses dimensions réelles en cm, pour viser 35–55 % de la hauteur du viewport | sur les 15 œuvres : surface à l'écran entre 25 % et 45 % ; plus aucune toile < 20 % |
| Angle 3/4 systématique (10–18° selon le mur), `lookAt` amorti | aucun tableau vu strictement de face sur le parcours guidé |
| Un « avancer d'un pas » à la demande (molette avant le clic, ou flèche haut) | à 1 m, l'œuvre occupe > 70 % de la hauteur, sans sortir du cadre |
| Cadrage mobile dédié (fov ou distance adaptés) | sur 390×844, l'œuvre occupe au moins 45 % de la largeur |
| Corriger les bords : aucun cadre coupé en fin d'arrêt | 0 œuvre traversant le bord du viewport à l'arrêt |

### C2 — Lumière et matière (~25 %)

**Constat de départ** : dynamique 2,34:1, σ du mur 2,1, aucune source visible, ombres en décalques,
végétal et mobilier en primitives, cartel en sticker.

| Action | Critère d'acceptation |
|---|---|
| Une **source visible** par salle (verrière, vasistas, conduit), avec son cône et sa pénombre | dynamique de la vue ≥ 4:1 ; gradient de mur mesuré ≥ 25 niveaux entre haut et bas |
| L'œuvre devient le point le plus lumineux : passe-partout > plaque d'interface | L(passe-partout) ≥ L(plaque) + 15 ; le blanc de la toile reste le maximum de l'image |
| Ombres de contact réelles (ombrage + occlusion), plus aucun décalque rectangulaire | gradient de contact ≥ 15 px de transition, silhouette non rectangulaire |
| Assombrir le sol de 2 à 3 valeurs par rapport au mur ; plinthe continue | contraste de valeur sol/mur ≥ 15 niveaux, aucune marque noire en pointillés à la plinthe |
| Cartel imprimé lisible : papier, 4 lignes, filet, ombre de feuille, 10–15 cm sous le cadre | à 1,5 m, le cartel occupe ≥ 120 px de large et son texte ≥ 11 px effectifs |
| Végétal et mobilier : soit détaillés (feuilles distinctes, nervures, assemblages), soit **retirés** | aucun objet à moins de 3 m ne doit lire « primitive » sur la capture de contrôle |

> Arbitrage à trancher : un **banc + une plante détaillés** coûtent cher. Retirer le végétal et garder
> le banc + une baie + la lumière est la version courte et la plus muséale.

### C3 — Contenu et voix (~20 %, aucune ligne de shader)

**Constat de départ** : zéro `mailto`, zéro bio, zéro démarche, zéro exposition, zéro prix, zéro
permalien. Trois des quatre personas n'ont aucun chemin.

| Action | Critère d'acceptation |
|---|---|
| Bloc « L'artiste » : 150–250 mots, une phrase de démarche, une photo ou un portrait, lieu | atteignable depuis la scène, l'index et la fin de visite en 1 clic |
| Repères factuels : dates réelles des œuvres, expositions, presse éventuelle | plus aucune date inventée ; 0 œuvre « 2026 » par défaut |
| Contact : `mailto`, et si l'artiste le souhaite, une mention « œuvres disponibles » | un formulaire ou un lien direct, visible sans scroller |
| Écran de fin qui **sort** de la boucle : « Écrire à l'artiste » + « Voir l'index » + « Revoir » | à `t≈1`, le visiteur a 3 issues dont une hors du site |
| Méta d'œuvre : année, technique, dimensions, salle, **et** disponibilité si applicable | la fiche permet de décider, pas seulement de regarder |

### C4 — Typographie et identité (~10 %, le moins cher)

**Constat de départ** : Fraunces + Inter, capitales à +0,22 em partout ; le seul choix vraiment
générique.

| Action | Critère d'acceptation |
|---|---|
| Sortir d'Inter pour les labels : une **mono** discrète (IBM Plex Mono, JetBrains Mono) ou une
  sans à personnalité — registre « cartel de musée », pas « éditorial IA » | 0 occurrence d'Inter dans le CSS |
| Remplacer ou rétrograder Fraunces : soit un **didone à fort contraste** (Bodoni Moda) pour les noms
  propres, soit garder Fraunces mais **un seul usage** (les titres d'œuvre), jamais l'italique + les
  capitales + le display | 2 familles maximum, ≤ 5 tailles, capitales espacées sur **2 rôles** (label de
  salle, méta) et pas sur 8 |
| Ramener les 8 tailles hors échelle aux 5 marches | audit `font-size` du CSS : 0 valeur en dur |
| Reprendre l'intro : une œuvre pleine largeur, nom en une ligne — ou **supprimer l'intro** et entrer
  dans la scène, la plaque 3D portant déjà le nom | plus de bloc centré nom / ruban / vignettes /
  bouton / hint |

> C'est le chantier qui change le plus la perception pour le moins d'effort — mais il rendra l'intro et
> l'index « autres », donc à faire **après** C1 pour éviter de retoucher deux fois les mêmes écrans.

### C5 — Chrome (≤ 5 %, à 90 % de son plafond) — à faire en dernier ou jamais

| Action | Critère d'acceptation |
|---|---|
| **Le cartel entre dans la scène** : le cartel peint devient la légende, le chrome ne garde qu'un
  compte de 12 px sur un sol volontairement assombri | plus aucune surface pleine sur la scène, sauf un
  dialogue ouvert ; ≤ 3 amas visibles |
| Ou, variante assumée : la plaque devient une **bande de sol pleine largeur** (cartel de salle), plus
  une carte flottante | 1 seule surface d'interface, alignée sur la grille de scène |
| Un seul indicateur de position, lisible (« 4 / 15 » dans la légende + filet 1 px) | 1 seul objet de
  position à l'écran ; contraste du compte ≥ 4,5:1 |
| Mobile : ne pas empiler les cercles de salle et la plaque ; une seule navigation | ≤ 4 décisions par
  écran mobile |
| Index : une grille qui respecte l'échelle réelle des œuvres, 3 colonnes à 1440, méta alignée sur une
  ligne de base, zéro carte blanche | les rapports de surface entre œuvres correspondent à leurs
  dimensions réelles à ±15 % ; 0 cellule vide ; titres alignés |

---

## 8. Ce qu'il ne faut pas faire

- **Ne pas continuer à optimiser le chrome.** Trois revues et quatre commits plus tard, la plaque, le
  plan et les pastilles sont propres — un jury ne les verra pas. Les trois prochains points sont dans
  la caméra, la lumière et la parole de l'artiste.
- **Ne pas changer la palette** : `#faf7f2` / `#33566e` / `#ddd5c7` vient des toiles. Le défaut n'est
  pas la valeur, c'est qu'elle soit indistinguable du réflexe — ce qui se corrige par la typographie
  et la matière, pas par la teinte.
- **Ne pas ajouter de surfaces** pour résoudre un problème de lisibilité : assombrir le sol ou entrer
  le cartel dans la scène, jamais une carte de plus.
- **Ne pas rogner les œuvres** pour aligner une grille.

---

## 9. Ordre recommandé

1. **C0** (bugs) — sans ça, la démo ne peut pas être montrée.
2. **C1** (cadrage) — le seul réglage qui améliore les 15 œuvres d'un coup.
3. **C2** (lumière, matière, cartel).
4. **C3** (contenu et voix) — en parallèle de C2, aucun conflit de fichier.
5. **C4** (typographie) — une fois le cadrage figé.
6. **C5** (chrome) — en dernier, ou pas.

---

## Annexe — rejouer les mesures

```bash
# captures de contrôle (serveur de dev existant, 1440×900 et 390×844)
impeccable shot "http://localhost:5199/?dev=1&t=0.25" --viewport 1440x900 --out "$TMPDIR/shots"
impeccable shot "http://localhost:5199/?dev=1&t=0.25" --viewport 390x844  --out "$TMPDIR/shots"

# détecteur, fichiers puis URL (le serveur doit tourner)
impeccable detect --json src/style.css index.html src/ui.ts
impeccable detect --json http://localhost:5199/
impeccable detect --json --viewport 390x844 http://localhost:5199/
```

Le pilotage CDP utilisé pour les états non atteignables par URL (fiche, index, lightbox, mesures de
durée, contrastes sur pixel rendu) est décrit dans `crit-shots/cdp*.mjs` (hors dépôt) : Chrome
`--headless=new --remote-debugging-port=<port>` + `--user-data-dir` séparé, `Page.navigate`,
`Runtime.evaluate`, `Input.dispatchMouseEvent`, `Page.captureScreenshot`. Le serveur de dev de
l'utilisateur n'a jamais été arrêté ni remplacé.
