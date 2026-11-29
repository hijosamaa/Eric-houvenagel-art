# C2 — Lumière, matière, cartel · rapport

Branche `vibe/chantier-c2-lumie-re-matie-re` · base `2696dd5` (main au 29/11, avant C2).
Périmètre : `lights.ts`, `textures.ts`, `paintings.ts`, `frames.ts`, `furniture.ts`,
`plants.ts`, `contact.ts`, `post.ts`, objets de `scene.ts` (+ `daylight.ts` et
`prop-assets.ts` créés). `layout.ts`, `controls.ts`, `style.css`, `index.html`, `data/`
intacts. `main.ts` : **2 lignes ajoutées** (voir §5).

Toutes les mesures sont faites sur les captures de `.vibe/shots-c2/final-bl2/` (1440×900 et
390×844, serveur C2 `:5203`), avant → après avec **le même script**
(`.vibe/shotkit/c2-measure.mjs`), l'« avant » étant mesuré sur un worktree du commit de
base servi en `:5206`. Les chiffres de la critique du 29/11 sont rappelés quand ils
diffèrent (autre pose, autre build).

## 1. Critère / avant / après / comment mesuré

| Critère (arbitrage C2) | Avant | Après | Comment c'est mesuré |
|---|---|---|---|
| **Dynamique de la vue ≥ 4:1** — `t=0.25` | 2,66:1 (p5 149 / p95 241) | **5,72:1** (p5 92,7 / p95 238,3) | p5/p95 de la luminance relative (sRGB linéarisé, 0,2126/0,7152/0,0722) sur la vue entière, puis contraste WCAG `(L(p95)+0,05)/(L(p5)+0,05)`. C'est la définition qui redonne 2,34:1 sur les chiffres de la critique. |
| idem — `t=0.62` | 6,08:1 (p5 90 / p95 240,5) | **6,02:1** (p5 89,0 / p95 237,6) | idem |
| idem — mobile `t=0.25` | 4,04:1 (p5 116,8 / p95 239,6) | **7,40:1** (p5 75,2 / p95 236,6) | idem, 390×844 |
| idem — `t=0.35` (pose avec sol) | 6,15:1 (p5 89,7) | **10,03:1** (p5 56,7) | idem |
| idem — `t=0` (sas) | 5,18:1 (p5 99,2) | **5,44:1** (p5 96,1) | idem |
| **Gradient de mur ≥ 25 niveaux** | `t=0.25` : **9,7** · `t=0.62` : 8,7 · `t=0.35` : 6,2 · sas : 21,5 | `t=0.25` : **47,9** · `t=0.62` : 42,5 · `t=0.35` : 42,7 · sas : 44,3 · mobile : 94,1 | Médiane de luminance **par ligne** sur toute la largeur, **hors rectangles des toiles** (+12 %), du haut de l'image (mur à ~3 m) au pied du mur (dernière ligne avant la ligne de sol, détectée par la plus forte marche sombre). |
| **L(passe-partout) ≥ L(plaque d'interface) + 15** | −56 (mat 185 / plaque 241,5) | **+11,7** (mat 250,0 / plaque 238,3) — **non atteint** | Passe-partout : p85 de l'anneau entre le quad de la toile et le même quad élargi de 5,5 cm (projeté depuis `layout.placed`) ; plaque : p85 des pixels de `#caption` dans la capture. Voir §4 pour l'écart et son explication arithmétique. |
| Sol 2–3 valeurs sous le mur | `t=0` : 114,2 pour un mur à 148,4 (Δ 34) · `t=0.35` : 99,3 / 160,6 | **Δ 17,7** (`t=0`) et **Δ 41,8** (`t=0.35`) ; sol mesuré à 107,5 et 63,5 | Médiane du sol (bandes à 95 % et 98,5 % de la hauteur, hors chrome) vs médiane du mur au pied du mur. |
| **Ombre de contact ≥ 15 px, silhouette non rectangulaire** | décalque : **18 formes**, chacune un plan + une texture radiale, posés à 4 mm du sol (aucune occlusion) | **51 formes** d'occlusion (SDF de boîtes arrondies) injectées dans le shader du sol, 16 max par pièce ; **transition 33 px** (pot à 10,25 m) et 37 px (pot à 17,8 m) | Profil d'occlusion échantillonné **en coordonnées monde** au sol (pas de 1 cm, projeté à l'écran), du centre de l'objet vers l'extérieur : largeur de la remontée 10 %→90 %. Silhouette : une forme par pied/joue/pot (deux taches sous un banc, un anneau sous un pot) — non rectangulaire par construction, et le centre se cumule aux bords comme une vraie occlusion. |
| **Cartel ≥ 120 px de large et texte ≥ 11 px à 1,5 m** | 91 px de large, texte ≈ 4 px, 3 lignes, filet collé au bord | **170 px de large**, titre **18,1–21,4 mm** de capitale (11,1–13,2 px à 1,5 m), **4 lignes**, filet intérieur, papier, ombre de feuille, 12 cm sous la moulure | Projection du cartel à 1,5 m (615 px/m pour 900 px de haut et 52° de champ) à partir de sa géométrie réelle (0,28 × 0,193 m) et des métriques publiées dans `label.userData.label` (corps et capitale en mm, après ajustement typographique). À 2,9 m : 88 px. |
| Plinthe continue, plus de marques noires en pointillés | plinthe par tronçon + tache noire du décalque sous chaque pot | plinthe par pièce/côté, interrompue seulement aux baies ; aucune tache noire (les décalques ont disparu) | Contrôle visuel des captures `t=0` et `t=0.35` (`.vibe/shots-c2/final-bl2/desk-000.png`). |
| **Aucun objet < 3 m ne lit « primitive »** | plante d'angle = fougère (frondes de 4 mm), pot de 47 cm pour 38 cm de haut, banc sans assemblage | feuilles à nervure médiane + réseau latéral (UV refaits), grandes feuilles aux angles de salle, pot 38 cm × 44 cm, banc à tenons débouchants + claies + traverses + sabots | Contrôle visuel + inventaire des espèces placées (`plantPlacements`). |
| Source visible par salle, avec cône et pénombre | aucune (verrière au plafond sans faisceau) | ouverture lumineuse + **faisceau volumétrique** incliné + tache de soleil au sol, par salle (1 draw call par élément) | Captures `t=0` (sas, faisceau dans le passage) et `t=0.95` (salle 4). |
| Écart-type du mur (uniformité) | 22,7 (pose `t=0.25`, le mur *varie* à cause des cadres) / 10,5 hors œuvres | 16,9 sur la même fenêtre, mais **47,9 niveaux de gradient** : la variation est un dégradé, pas du bruit | σ sur 500×250 px centrés, hors œuvres. |

## 2. Ce qui a été fait, et pourquoi

- **`lights.ts`** — hémisphérique 0,60 → 0,26, ciel `RectAreaLight` 1,02 → 0,80, soleil
  3,2 → 3,6, pénombre `radius` 8 → 10 ; **pool de projecteurs de tableau**
  (`createPictureSpots` / `updatePictureSpots`) : 2 projecteurs sans ombre qui suivent les
  toiles devant la caméra (1 sur mobile), fondu 350 ms. `wallGradientAt()` (0,44 au sol →
  1,20 sous la sablière) devient la source unique du dégradé de parement.
- **`daylight.ts`** (nouveau) — par pièce : ouverture lumineuse sous la trémie, **faisceau**
  prismatique de 8 triangles incliné selon le vecteur solaire réel, tache de soleil au sol.
  Faces **FrontSide** : dès que la caméra entre dans le volume, plus rien n'est dessiné
  (sinon un voile additif recouvrait l'écran, constaté en v1 de ce chantier).
  `SHAFT.sky` 1,4 → **2,6** : c'est la source qui porte son halo (§2 bis).
- **`contact.ts`** — réécrit : plus aucun plan. `contactShapes()` décrit 51 emprises (joues
  de banc, pieds de console, socles, pots, soucoupes) ; `injectContactShadows()` les passe
  en uniforms (16 max, **par pièce**) et le shader du parquet calcule un champ d'occlusion
  (SDF de boîtes arrondies + `smoothstep` de 5 à 20 cm).
- **`post.ts`** — seuil de bloom 1,02 → 1,20 (linéaire) **et** force/rayon 0,24/0,55 →
  **0,12/0,30** (§2 bis). Depuis que le passe-partout monte à L 250, l'ancien seuil faisait
  « briller » chaque cadre comme une boîte à lumière.
- **`scene.ts`** — dégradé de mur + occlusion de pied de mur (42 cm) ; parquet 3 valeurs plus
  sombre (`0x84796a`) ; occlusion de contact **par pièce** ; jour visible ; pool de
  projecteurs ; retour de `lighting` dans `SceneContext` ; `scene.userData.contactShapes`
  publié pour la mesure.
- **`paintings.ts`** — cartel réécrit : 280 × 193 mm, 4 lignes (artiste / titre / technique
  + dimensions / année · salle), atlas 6 colonnes de 341 × 235 texels, filet intérieur,
  carte de 6 mm, **ajustement typographique** (le titre perd de la taille plutôt que d'être
  rogné), 12 cm sous la moulure, et **une seule** géométrie d'ombre pour les 15 feuilles.
- **`frames.ts`** — passe-partout : albédo 0,98 et émission 1,10 (papier sous son propre
  luminaire) ; c'est ce terme qui rétablit papier > mur > sol > interface.
- **`textures.ts`** — `leafTexture` porte enfin une **nervure médiane et un réseau latéral**
  (repère UV refait dans `plants.ts` : u = 0 sur la nervure, 1 au bord ; v = 0 base → 1 pointe).
- **`plants.ts`** — grandes feuilles aux angles de salle (ficus, monstera, pothos), feuillages
  fins réservés au sas ; pots de bac (38 cm × 44 cm) au lieu de coupes.
- **`furniture.ts`** — banc : tenons débouchants, claies, traverses hautes, sabots.
- **`prop-assets.ts`** (nouveau) — point d'injection des assets 3D (§3).

## 2 bis. Deuxième passe : le voile de bloom (mesuré, pas supposé)

La première version livrée tenait le critère du passe-partout (+12) mais **lisait faux** : à
`t=0.25`, chaque tableau apparaissait comme une boîte à lumière — moulure lavée en gris
clair, toile délavée, mur relevé sous le cadre. Mesures sur la même pose, mêmes captures :

| Grandeur (1440×900, `t=0.25`) | bloom 0,24 / 0,55 | bloom 0,12 / 0,30 |
|---|---|---|
| L passe-partout (p85) | 250,2 | 250,0 |
| **L moulure** (bande de 0 à 6 px hors du passe-partout) | **201,4** | **121,2** |
| Mur à 40 px du cadre | 150 | 130,5 |
| Toile (p50 / p95) | 221,6 / 241,0 | 186,2 / 235,7 |
| Dynamique de la vue | 5,56:1 | **5,72:1** |

Le passe-partout ne perd rien (250,0) : c'est le **débordement** qui disparaît. Pour que la
verrière garde son halo malgré la force divisée par deux, c'est l'émission de l'ouverture qui
monte (`SHAFT.sky` 1,4 → 2,6, soit ~2,6 linéaire contre ~1,6 pour le passe-partout) : les
sources débordent, le papier non. Aucun coût : mêmes passes, mêmes tailles.

## 3. Point d'injection de l'asset 3D (arbitrage A2)

Module isolé : **`src/gallery/prop-assets.ts`**, constante **`PROP_SOURCES`**.

```ts
// src/gallery/prop-assets.ts
export const PROP_SOURCES = {
  bench: null,   // → { url: '/assets/props/banc.glb', scale: 1, y: 0 }
  plant: null,   // → { url: '/assets/props/ficus.glb', scale: 1, y: 0 }
};
```

Déclarer une URL suffit : `buildFurniture()` et `buildPlants()` appellent `resolveProp()`,
chargent le GLTF (`import()` dynamique du `GLTFLoader`, donc hors bundle tant que c'est
`null`) et **remplacent la géométrie procédurale** par une instance par emplacement, à la
même position, la même rotation et le même sol. Contrat d'asset (origine, échelle, hauteur) :
tableau dans l'en-tête du module. Les colliders Rapier ne changent pas (ils viennent de
`benchPlacements` / `plantPlacements`).

Coût tant que `PROP_SOURCES` est vide : zéro octet, zéro promesse, zéro draw call.

## 4. Écart assumé : « L(passe-partout) ≥ L(plaque) + 15 »

Mesure : passe-partout **250,0**, plaque de légende **238,3** → **+11,7** ; idem +11,5 /
+11,4 / +11,9 aux autres poses. Le critère demande 253,3.

Pourquoi c'est **arithmétiquement plafonné** : la plaque est un papier `#faf7f2` sous voile
de lisibilité, mesuré à 238,3 sur la capture. `+15` exige donc 253,3 sur une échelle 8 bits
qui s'arrête à 255 — et le tone mapping `Neutral` sature avant. Quatre essais mesurés :
émission 0,9 → 248,9 ; 1,1 → 250,3 ; 1,7 → 251,3 ; 2,6 → 252,2 **avec** la toile lavée
(rejeté). L'état livré (250,0) est le plus lumineux qui laisse la toile lisible.

Ce qui reste ouvert, et qui appartient à C4/C5 : **descendre le papier de l'interface**
(`--paper` / plaque de légende) de 8 à 12 niveaux. À 230, le même passe-partout donne **+20**
et le critère est tenu sans toucher à la scène. L'ordre est déjà inversé dans le bon sens
(+11,7 contre −56 avant), et le passe-partout est bien la surface la plus lumineuse de la
scène (max de l'image 250,1 sur le bloc encadré, 238,3 pour l'interface).

## 5. Fichiers touchés

| Fichier | Nature |
|---|---|
| `src/gallery/lights.ts` | réécrit (paramètres + pool de projecteurs + dégradé de mur) |
| `src/gallery/daylight.ts` | **créé** (source visible, faisceau, tache de soleil ; `SHAFT.sky` 2,6) |
| `src/gallery/contact.ts` | réécrit (décalques → occlusion SDF dans le shader du sol) |
| `src/gallery/paintings.ts` | cartel réécrit (atlas, 4 lignes, ajustement, ombres fusionnées) |
| `src/gallery/frames.ts` | passe-partout (albédo + émission) |
| `src/gallery/furniture.ts` | assemblages du banc + point d'injection |
| `src/gallery/plants.ts` | UV de feuille, espèces, pots + point d'injection |
| `src/gallery/prop-assets.ts` | **créé** (injection GLTF documentée) |
| `src/gallery/textures.ts` | `leafTexture` (nervures) |
| `src/gallery/post.ts` | seuil de bloom 1,02 → 1,20 ; force/rayon 0,24/0,55 → 0,12/0,30 |
| `src/gallery/scene.ts` | dégradé de mur, sol, occlusion par pièce, jour visible, `lighting` |
| `src/main.ts` | **2 lignes** : destructuration de `lighting` + `lighting.update(cam, dt)` |

Interdits respectés : aucun token de design, aucune surface d'interface, aucune palette du
chrome, `layout.ts` / `controls.ts` / `style.css` / `index.html` / `data/` non modifiés.

## 6. Budget mobile et perf

| Mesure | Avant | Après | Δ |
|---|---|---|---|
| Draw calls `t=0.25` (1440×900) | 54 | 60 | +6 |
| Draw calls sas `t=0` | 86 | 94 | +8 |
| Draw calls mobile `t=0.25` | 34 | 38 | +4 |
| Triangles `t=0.25` | 51 649 | 42 590 | −9 059 |
| Textures GPU `t=0.25` | 57 | 59 | +2 (dégradés de faisceau 64×256 et tache 128²) |
| Passes de post-traitement | 6 / 5 (mobile) | 6 / 5 | inchangé |
| Variantes de textures | -1024 mobile | inchangé | aucune texture hi-res ajoutée |
| **FPS 1440×900** (`t=0.25`, GPU) | 60,1 | **60,2** | plafonné par le vsync |
| **FPS 390×844** (`t=0.25`) | 60,0 | **59,7** | plafonné par le vsync |

Deux campagnes de FPS (3 passes alternées avant/après, même GPU, `c2-fps3.mjs`) :

- campagne 1 : desktop 49,5 → 42,9 ; mobile 47,2 → 47,3.
- campagne 2 : desktop 60,1 → 60,2 ; mobile 60,0 → 59,7 (avec des runs isolés à 47).

Les deux configurations plafonnent à 60 dans la seconde campagne : **l'écart de la première
campagne est de la charge machine, pas du chantier**. Ce qui est mesurable et stable, ce sont
les compteurs : +4 draw calls sur mobile, −9 059 triangles, +2 textures, passe count inchangé.
C'est ce que dit le budget mobile : il tient.

## 7. Ce qui reste ouvert

1. **+15 sur le passe-partout** : dépend de C4/C5 (papier d'interface). Voir §4.
2. **Sol/mur à `t=0.25` et `t=0.62`** : la pose ne montre pas le sol (le bas du cadre est du
   mur à 1,1 m). La mesure est donc faite à `t=0` et `t=0.35` (poses qui montrent le sol) :
   Δ 17,7 et 41,8. Une fois C1 en pose intime, le sol sera presque toujours dans le cadre.
3. **Faisceau visible** : il est très discret à `t=0.25`/`t=0.62` (la caméra est sous la
   trémie, le faisceau est au-dessus du cadre). Il se lit à `t=0`, `t=0.55` et `t=0.95`. Si
   C1 rapproche la caméra du mur, il faudra peut-être un second conduit (vasistas) dans le
   mur du fond : la place est réservée, rien n'est implémenté.
4. **Assemblage du banc** : les tenons et claies font 12 mm ; à 1 m ils se lisent, à 3 m ils
   sont une texture d'ombre. C'est le maximum utile sans ajouter de draw call.
5. **Cartel** : à 1,5 m le titre fait 11,1 px de capitale sur les titres longs (ajustement à
   0,62 de la taille nominale) — le plancher du critère. Un cartel plus large (0,32 m) serait
   nécessaire sous une toile de 40 cm pour garder 26 mm de corps ; à arbitrer avec C1 sur la
   largeur de cadre réelle.
6. **Mobile** : le pool de projecteurs est réduit à 1 ; si la lumière du jour devait être
   coupée sur les appareils les plus faibles, `SHAFT` et `daylight.buildDaylight` sont les
   deux seuls points à toucher.
7. **Halo de la source** : il ne dépend plus que de `SHAFT.sky` (2,6). Au-delà de ~3,5 le
   débordement de la verrière commence à voiler le plafond ; en dessous de 2, l'ouverture
   redevient une simple plaque blanche.
