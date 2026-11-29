# C1 — Cadrage et échelle de l'œuvre · rapport

> Chantier C1 de la refonte, arbitrage **A1** (« distance par œuvre », `docs/plan/refonte-suivi.md`).
> Branche `vibe/chantier-c1-cadrage-et-e-chelle`, serveur de contrôle `:5202`.
> Mesures produites par `.vibe/shotkit/c1-measure.mjs`, `c1-sweep.mjs`, `c1-nonregression.mjs`
> (hors dépôt, gitignoré) — aucun chiffre recopié d'un rapport antérieur.

## 1. Ce qui change, en une phrase

Le recul n'est plus une constante (2,85 m sur desktop, 4,2 m sur mobile) : il est **calculé pour
chaque œuvre à partir de ses dimensions réelles en cm**, pour qu'elle occupe 44 à 49 % de la
hauteur du viewport, on s'arrête **de biais** (11°, 15° ou 17° selon le mur) et le regard **vise le
centre de la toile** — recul, cap et inclinaison tous amortis par la même famille de lissage
exponentiel `1 − exp(−dt/τ)` que le correctif caméra de `2696dd5`.

Effet le plus visible : la plus petite aquarelle du catalogue passe de **1,0 % à 10,9 % de la
surface de l'écran**, la plus grande huile de 8,1 à 13,7 % sur desktop, et de 4,7 à 24 % sur
téléphone.

## 2. La formule (aucune table de 15 valeurs)

`src/gallery/layout.ts` → `standDistance(w, h, framing, tiltDeg)`, avec `framing = { fov, aspect }`
(le format réel du viewport) :

```
tanHalf = tan(fov / 2)
near    = (w + 2·marge) / 2 · sin(tilt)          // la moitié du cadre la plus proche de l'œil

1. lisibilité       d₁ = h / (2·tanHalf·0,46)                      → 46 % de la hauteur
2. tenue en hauteur d₂ = (h + 2·marge) / (2·tanHalf·0,96) + near   → le cadre ne sort pas
3. tenue en largeur d₃ = (w + 2·marge) / (2·tanHalf·aspect·0,96) + near

recul = clamp( max(d₁, d₂, d₃), 0,55 m, 2,60 m )
```

* `marge = FRAME_MARGIN = 0,13 m` par côté : moulure + passe-partout, la même valeur que celle
  déjà utilisée par l'accrochage (`spread()`).
* `d₁` vise le **milieu de la bande 35–55 %** arbitrée en A1. Les deux exemples de l'arbitrage
  tombent juste : une aquarelle de 32 × 40 cm se regarde à **0,89 m**, une huile de 1 m à **2,23 m**
  (A1 annonçait « ≈ 0,9 m » et « ≈ 2,3 m »).
* `d₂`/`d₃` n'existaient pas dans le prototype : **vue de biais, la moitié du cadre la plus proche
  est plus près de `(w/2 + marge)·sin θ`**, donc elle grossit plus vite et sort du bord avant le
  reste. Sans elles, deux petits formats paysage (36 × 25 et 40 × 28) avaient la moulure tranchée
  par le bord de l'écran alors que la toile, elle, tenait. La borne est appliquée au cadre *à plat* :
  la marge réelle mesurée est plus large que 4 % (voir tableaux, colonne « cadre »).
* Les bornes `0,55 / 2,60 m` sont des garde-fous : le catalogue actuel (25 cm → 1 m de haut) ne les
  atteint pas (0,62 m à 2,44 m).

Le **recul de mise en page** reste une constante (`VIEW_DIST = 2,85 m`, ex-2,9) : il ne sert plus
qu'à la garde des congés, au jour latéral du mur du fond et à la position des sommets de virage.
Conséquence utile : l'accrochage au mur est désormais **le même sur tous les appareils** (il
dépendait de `viewDist = touch ? 4,2 : 2,85`, donc un téléphone accrochait différemment).

## 3. L'angle 3/4

* **Aucune toile vue de face.** `WALL_TILT_DEG = [15, 11, 17]` (mur de gauche, mur du fond, mur de
  droite) : un angle constant par mur, pour que lumière, reflet du verre et lecture du cadre varient
  d'un mur à l'autre sans dépendre du hasard d'un arrêt.
* Le point d'arrêt est **décalé vers l'avant de la marche** de `d·sin θ` : on s'approche de biais,
  comme un visiteur qui vient de longer le mur.
* Le cap et l'inclinaison sont **déduits du centre de la toile** (`yawFor` + `atan2`), donc le centre
  du tableau est exactement au centre de l'écran — mesuré : écart **0 px** sur les 15 arrêts, aux
  deux formats.
* Amortissement : cap `1 − exp(−dt/0,28)` avec plafond de 115°/s (conservé de `2696dd5`) et
  inclinaison `1 − exp(−dt/0,42)`, tous deux sur la *même* famille de lissage. Les téléportations
  (`snapToT`, `poseGuided`, fondu de salle) posent la cible directement — c'est voulu, elles sont
  sous voile.

## 4. Cadrage mobile : la focale *et* le recul (choix documenté)

À 390 × 844 le champ horizontal d'une focale 52° ne couvre que **0,45·d** mètres : à 0,9 m on ne voit
pas 0,5 m de mur, et toute toile large se ferait couper. Trois constats mesurés :

1. **Une focale fixe ne peut pas suffire** : pour qu'un cadre de 36 × 25 cm occupe 45 % de la
   largeur *sans* sortir, il faudrait un champ vertical de 72° à la distance desktop — la perspective
   diverge (montants verticaux en éventail).
2. **La distance seule ne suffit pas non plus** : à 52° il faudrait 4,9 m devant l'huile de 1 m, soit
   dans le banc du centre de salle.
3. On combine donc : **focale 64° en portrait** (52° en paysage, rampe continue entre 1,0 et 0,75 de
   format) **et** recul par œuvre qui tient compte de ce champ (`d₃`). Résultat mesuré : l'œuvre
   occupe **45,9 à 69,1 % de la largeur** (exigence : ≥ 45 %), le cadre 86 à 91 %, et **rien n'est
   coupé** sur les 15 arrêts.

L'ancien portrait utilisait 78° et 4,2 m : les toiles faisaient 34 à 124 px de large (9 à 32 % de la
largeur), soit deux fois moins que l'exigence.

Le recul est recalculé **à chaud** si le format change (rotation téléphone / redimensionnement) :
`layout.standPose(i, framing)` rejoue la formule, `controls.poseAt()` applique l'écart *par rapport
au cadrage du chargement* sur un rayon de 1,8 m autour de l'arrêt. Vérifié : 1440 × 900 → 390 × 844
sur la plus grande toile, recul 2,23 → 2,44 m, cadre à 87,4 % de la largeur, rien de coupé.

## 5. Bords : ni toile ni voisin tranchés

Deux mécanismes, tous deux dans `layout.ts` :

* **Plancher de jour entre cadres.** À l'arrêt, le coin le plus proche du cadre voisin doit sortir du
  demi-champ horizontal :
  `Δ·cos θ / (d − Δ·sin θ) ≥ tan(hfov/2)` ⟹ `jour ≥ d·k − (largeur du cadre)/2` avec
  `k = tan(hfov/2)/(cos θ − tan(hfov/2)·sin θ)`, plus 12 cm de marge (`GAP_EDGE`). Sans cela, 6
  arrêts sur 15 laissaient voir un morceau de moulure tranché net par le bord — mesuré.
  Effet de bord assumé : le jour entre cadres s'élargit (0,40 → 0,55 m entre deux aquarelles,
  jusqu'à 1,46 m entre l'huile de 1 m et l'aquarelle voisine). C'est ce qu'il faut pour qu'on
  s'approche : les murs respirent au lieu de s'entasser.
* **Borne de tenue du cadre** (`d₂`/`d₃` ci-dessus).

Mesuré après travaux : **0 toile coupée, 0 cadre coupé, 0 voisin tranché**, sur les 15 arrêts et les
deux formats.

## 6. Géométrie : le recul de 0,9 m ne rentre dans rien

Dégagements mesurés à chaque arrêt (distance 2D au premier obstacle, capsule 0,35 m + marge) :

| Format | mur | meuble | plante | toile voisine |
|---|---|---|---|---|
| 1440 × 900 | **0,56 m** | 2,22 m | 2,86 m | 0,60 m |
| 390 × 844 | **0,96 m** | 1,92 m | 3,34 m | 1,01 m |

Aucun arrêt n'est contraint : `viewClamped` est faux pour les 15 œuvres, aux deux formats. Le point
d'arrêt est malgré tout borné dans la pièce (marge 0,5 m aux murs) au cas où un format extrême
entrerait un jour au catalogue.

**Franchissement des baies** : 7 échantillons sur 1 201 du parcours desktop passent à moins de 0,50 m
d'un mur, le minimum étant **0,17 m** — contre 0,17 m avant travaux. C'est le passage en diagonale
d'une baie à l'autre dans le sas, qui frôle le montant ; **préexistant, non aggravé** (voir §10).

## 7. Le parcours reste valide

Échantillonnage de 1 200 poses entre `t = 0` et `t = 1` (`.vibe/shotkit/c1-sweep.mjs`) :

| Contrôle | Avant | Après |
|---|---|---|
| `scrollT` strictement croissant | oui | **oui** |
| `viewU` strictement croissant | oui | **oui** |
| Meuble traversé | **0,00 m** (dans la console) | **0,37 m** |
| Plante la plus proche | 1,88 m | 1,88 m |
| Toile la plus proche (cadre) | 3,84 m | 1,01 m |
| Écart de cap max entre deux échantillons | 78,5° | **64,7°** |
| Longueur du parcours | 158,3 m | 169,8 m |

* **Marche face au mur puis rotation dans le congé** (correctif `3f5613c`) : conservé. J'y ai ajouté
  une chose : le rayon du congé suit désormais **le plus exigeant du virage au sol et du virage de la
  tête**. Depuis qu'on s'arrête à 0,6 m d'une aquarelle, on aborde le congé du fond en biais — la
  direction changeait peu (17°) mais le cap passait de 105° à 0°, donc le pivot se faisait en 21 cm
  (500°/m mesuré). En tenant compte de l'écart de cap, la rotation se déplie sur un mètre : **le
  maximum mesuré est passé de 750 à 255°/m**.
* **`?dev=1&t=`** : pose exactement celle du parcours (`erreur de position 0,000 m`, `erreur
  d'inclinaison 0,000 rad` sur 8 valeurs de t, dont 0 et 1).
* **`?dev=1&cam=`** : visite libre toujours pilotable (mode `free`, x/z/yaw/pitch appliqués, libellé
  affiché).
* **Changement de salle** : les 4 jetons de la barre posent la caméra **exactement** sur la première
  œuvre de la salle (`erreur 0,000 m`, `t` = `scrollT` de l'œuvre) — le fondu + `snapToT` fonctionne.
* **`prefers-reduced-motion`** : `controls.reduced = true`, `t` suit le scroll sans amortissement
  (0,500 → 0,500), position exacte.

## 8. Mesures avant / après

« px » et « % hauteur » sont la **boîte englobante projetée de la toile** (méthode de
`check-framing-c1.mjs`) ; « % surface » = px / (largeur × hauteur du viewport). « coupé » porte sur
la toile **et** le cadre (toile + 13 cm de moulure) ; « +voisin » signale un autre cadre tranché par
le bord.

### 1440 × 900 (fov 52°)

| Œuvre | Dimensions | Avant : recul | px | % hauteur | % surface | Avant : coupé | Après : recul | angle | px | % hauteur | % surface | Après : coupé |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Marina bleue | 100 × 100 cm | 2,85 m | 324×324 | 36 % | 8,1 % | non | **2,23 m** | 15° | 403×439 | **48,8 %** | **13,7 %** | non |
| Ferme au toit de chaume | 36 × 25 cm | 2,85 m | 117×81 | 9 % | 0,7 % | non | **0,62 m** | 15° | 523×396 | **44,0 %** | **16,0 %** | non |
| Trois études de voiliers | 32 × 40 cm | 2,85 m | 104×130 | 14,4 % | 1,0 % | non +voisin | **0,89 m** | 11° | 329×427 | **47,5 %** | **10,9 %** | non |
| Voilier au mouillage | 30 × 38 cm | 2,85 m | 97×123 | 13,7 % | 0,9 % | non | **0,85 m** | 11° | 325×427 | **47,4 %** | **10,7 %** | non |
| Voiliers au port | 32 × 40 cm | 2,85 m | 104×130 | 14,4 % | 1,0 % | non | **0,89 m** | 17° | 321×436 | **48,4 %** | **10,8 %** | non |
| Littoral | 40 × 28 cm | 2,85 m | 130×91 | 10,1 % | 0,9 % | non | **0,67 m** | 17° | 535×418 | **46,4 %** | **17,2 %** | non |
| Village sous la neige | 60 × 73 cm | 2,85 m | 194×236 | 26,3 % | 3,5 % | non | **1,63 m** | 15° | 332×434 | **48,3 %** | **11,1 %** | non |
| Deux arbres, bord de mer | 52 × 65 cm | 2,85 m | 168×210 | 23,4 % | 2,7 % | non | **1,45 m** | 11° | 328×428 | **47,6 %** | **10,8 %** | non |
| Chalet sous la neige | 28 × 35 cm | 2,85 m | 91×113 | 12,6 % | 0,8 % | non | **0,78 m** | 11° | 330×427 | **47,4 %** | **10,9 %** | non |
| Maison au toit rouge | 30 × 38 cm | 2,85 m | 97×123 | 13,7 % | 0,9 % | non | **0,85 m** | 17° | 317×435 | **48,3 %** | **10,6 %** | non |
| Baigneuse au bonnet | 80 × 100 cm | 2,85 m | 259×324 | 36 % | 6,5 % | non | **2,23 m** | 11° | 327×429 | **47,6 %** | **10,8 %** | non |
| Baigneuse, eau claire | 80 × 100 cm | 2,85 m | 259×324 | 36 % | 6,5 % | non | **2,23 m** | 11° | 327×429 | **47,6 %** | **10,8 %** | non |
| Maison blanche, ciel mauve | 74 × 92 cm | 2,85 m | 240×298 | 33,1 % | 5,5 % | non | **2,05 m** | 15° | 324×434 | **48,2 %** | **10,9 %** | non |
| Façades ocres | 80 × 100 cm | 2,85 m | 259×324 | 36 % | 6,5 % | non | **2,23 m** | 11° | 327×429 | **47,6 %** | **10,8 %** | non |
| Architecture ocre | 65 × 81 cm | 2,85 m | 210×262 | 29,1 % | 4,3 % | non | **1,81 m** | 17° | 321×437 | **48,5 %** | **10,8 %** | non |

Bande visée : 35–55 % de la hauteur → **44,0 à 48,8 %**, tous dans la bande. Cadres : 30 à 64 % de la
hauteur/largeur, aucun tranché.

### 390 × 844 (fov 64°)

| Œuvre | Dimensions | Avant : recul | px | % hauteur | % largeur | % surface | Avant : coupé | Après : recul | angle | px | % hauteur | % largeur | % surface | Après : coupé |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Marina bleue | 100 × 100 | 4,20 m | 124×124 | 14,7 % | 31,8 % | 4,7 % | non +voisin | **2,44 m** | 15° | 270×293 | 34,7 % | **69,1 %** | 24,0 % | non |
| Ferme au toit de chaume | 36 × 25 | 4,20 m | 45×31 | 3,7 % | 11,5 % | 0,4 % | non +voisin | **1,20 m** | 15° | 197×146 | 17,3 % | **50,5 %** | 8,8 % | non |
| Trois études de voiliers | 32 × 40 | 4,20 m | 40×50 | 5,9 % | 10,2 % | 0,6 % | non | **1,10 m** | 11° | 194×252 | 29,8 % | **49,8 %** | 14,8 % | non |
| Voilier au mouillage | 30 × 38 | 4,20 m | 37×47 | 5,6 % | 9,5 % | 0,5 % | non | **1,06 m** | 11° | 189×247 | 29,3 % | **48,3 %** | 14,2 % | non |
| Voiliers au port | 32 × 40 | 4,20 m | 40×50 | 5,9 % | 10,2 % | 0,6 % | non | **1,13 m** | 17° | 184×249 | 29,5 % | **47,3 %** | 13,9 % | non |
| Littoral | 40 × 28 | 4,20 m | 50×35 | 4,1 % | 12,7 % | 0,5 % | non | **1,29 m** | 17° | 202×154 | 18,2 % | **51,8 %** | 9,4 % | non |
| Village sous la neige | 60 × 73 | 4,20 m | 74×91 | 10,7 % | 19,1 % | 2,0 % | non | **1,66 m** | 15° | 237×311 | 36,8 % | **60,9 %** | 22,4 % | non |
| Deux arbres, bord de mer | 52 × 65 | 4,20 m | 65×81 | 9,6 % | 16,5 % | 1,6 % | non | **1,48 m** | 11° | 235×306 | 36,3 % | **60,1 %** | 21,8 % | non |
| Chalet sous la neige | 28 × 35 | 4,20 m | 35×43 | 5,1 % | 8,9 % | 0,5 % | non | **1,03 m** | 11° | 182×236 | 28,0 % | **46,8 %** | 13,1 % | non |
| Maison au toit rouge | 30 × 38 | 4,20 m | 37×47 | 5,6 % | 9,5 % | 0,5 % | non | **1,09 m** | 17° | 179×244 | 28,9 % | **45,9 %** | 13,3 % | non |
| Baigneuse au bonnet | 80 × 100 | 4,20 m | 99×124 | 14,7 % | 25,5 % | 3,7 % | non +voisin | **2,01 m** | 11° | 265×349 | 41,3 % | **68,0 %** | 28,1 % | non |
| Baigneuse, eau claire | 80 × 100 | 4,20 m | 99×124 | 14,7 % | 25,5 % | 3,7 % | non +voisin | **2,01 m** | 11° | 265×349 | 41,3 % | **68,0 %** | 28,1 % | non |
| Maison blanche, ciel mauve | 74 × 92 | 4,20 m | 92×114 | 13,5 % | 23,5 % | 3,2 % | non | **1,93 m** | 15° | 252×338 | 40,0 % | **64,6 %** | 25,8 % | non |
| Façades ocres | 80 × 100 | 4,20 m | 99×124 | 14,7 % | 25,5 % | 3,7 % | non +voisin | **2,01 m** | 11° | 265×349 | 41,3 % | **68,0 %** | 28,1 % | non |
| Architecture ocre | 65 × 81 | 4,20 m | 81×101 | 11,9 % | 20,7 % | 2,5 % | non | **1,77 m** | 17° | 239×326 | 38,6 % | **61,2 %** | 23,6 % | non |

Exigence mobile : **≥ 45 % de la largeur, sans sortie de cadre** → **45,9 à 69,1 %**, rien de tranché.
Les pourcentages de hauteur (17 à 41 %) sont plus bas que sur desktop **par construction** : sur un
écran portrait c'est la largeur qui est rare, et A1 exprimait sa bande pour un viewport paysage.

## 9. Captures

`docs/plan/c1-captures/` (1440 × 900 sauf mention) :

| Fichier | Contenu |
|---|---|
| `01-petite-aquarelle.jpg` | la plus petite aquarelle (Chalet sous la neige, 28 × 35 cm) à 0,78 m |
| `02-grande-huile.jpg` | la plus grande huile (Marina bleue, 100 × 100 cm) à 2,23 m |
| `03-arret-3-4.jpg` | arrêt en 3/4, 17° (Voiliers au port, 32 × 40 cm) à 0,89 m |
| `04-arret-3-4-aquarelle.jpg` | arrêt en 3/4, 11° (Trois études de voiliers) à 0,89 m |
| `05-mobile-grande-huile.jpg` | 390 × 844, la grande huile : 69 % de la largeur, rien de coupé |
| `06-mobile-petite-aquarelle.jpg` | 390 × 844, la petite aquarelle : 47 % de la largeur |
| `07-sas.jpg` | traversée du sas (contrôle des bords) |

## 10. Exceptions, écarts et points ouverts

1. **La console du sas a été déplacée** (`src/gallery/furniture.ts`, `consoleSpec` : x 0 → −2,9 m).
   Ce fichier n'est pas au périmètre de C1 et je le signale explicitement. Motif : le mur sud du sas
   porte la baie des Architectures et la console, centrée, la bouchait. Le parcours guidé passait
   **dans son collider** (distance 0,00 m, `t = 0,74` puis `t = 0,96`), ce que l'acceptation de C1
   interdit (« le défilement ne traverse ni mur ni meuble »). Constat **préexistant** (mesuré aussi
   sur l'état d'avant, `c1-sweep-before.json`), mais il fallait le lever : aucune solution de
   contournement ne tenait (la baie de 2,60 m, la console de 1,80 m : il ne reste que 2 × 0,40 m). Le
   déplacement est d'un seul nombre, ne touche ni le banc ni les plantes du chantier C2, et laisse
   le bandeau du nom au-dessus du passage. **À fusionner avec l'accord de C2.**
2. **Franchissement de baie à 0,17 m d'un montant** (7 échantillons sur 1 201). Préexistant, identique
   avant/après. Non corrigé : la correction demande d'insérer des sommets de traversée dans le sas,
   donc de modifier la forme du parcours — je préfère le signaler que l'improviser.
3. **Banc frôlé à 0,37 m** entre deux arrêts de la salle Figures (les deux Baigneuses sont sur le mur
   du fond, le retour passe près de l'extrémité du banc). Préexistant (0,37 m avant aussi).
4. **Le jour entre cadres s'est élargi** (0,40 → 0,55 m entre aquarelles, jusqu'à 1,46 m à côté de
   l'huile de 1 m). C'est la conséquence directe de « pas de voisin tranché » à 0,6 m d'une toile. Si
   l'accrochage resserré de `4d5fad7` doit être retrouvé, c'est le critère « aucun voisin tranché »
   qu'il faut rouvrir, pas la formule de recul.
5. **Focale portrait 64°** au lieu de 78°. Un cran plus large (70–72°) ferait entrer des toiles plus
   grandes dans la largeur sans reculer, au prix de montants qui s'ouvrent en éventail. Choix
   prudent, à revoir sur appareil réel.
6. **`docs/review/critique-design-2026-11-29.md` est absent** de toutes les branches (le registre le
   cite comme source). J'ai travaillé sur l'arbitrage **A1** du registre, qui est explicite et que la
   commande désigne comme spécification. Les §4 et §7 de cette critique restent donc non relus.
7. **Le chiffre « 270 × 283 px » du registre** (huile de 100 × 100 cm à `t = 0,1`) est introuvable :
   à 2,85 m et 52° la même toile mesure **324 × 324 px**. Le registre sera corrigé en fusion, pas ici.
8. **Non touché** : `lights.ts`, `textures.ts`, `paintings.ts`, `post.ts`, `contact.ts`, `style.css`,
   `index.html`, `data/`. `scene.ts` non plus (sa caméra à 52° est écrasée par `resize()` avant la
   première image, la focale est désormais calculée en un seul endroit : `fovForAspect`).

## 11. Fichiers touchés

| Fichier | Nature |
|---|---|
| `src/gallery/layout.ts` | formule de cadrage (`Framing`, `fovForAspect`, `standDistance`), pose d'arrêt 3/4 (`standPoseOf`, `hang`), `stopAt`/`standPose` sur `Layout`, `pitch` dans le tracé, plancher de jour (`spread`), rayon de congé tenant compte du cap |
| `src/gallery/controls.ts` | `setFraming`, `poseAt`, `applyGuided`, inclinaison amortie dans `update`, `focusOn` sur la consigne d'arrêt |
| `src/main.ts` | `framing()` au chargement, `computeLayout(data, framing)`, `resize()` → focale + `setFraming` (l'ancien `viewDist = touch ? 4,2 : 2,85` disparaît) |
| `src/gallery/furniture.ts` | **une valeur** : position x de la console du sas (voir §10.1) |
| `docs/plan/c1-rapport.md`, `docs/plan/c1-captures/` | ce rapport et ses captures |

## 12. Re-mesurer

```bash
# serveur de la sous-session C1
npx vite --port 5202 --strictPort
# dans .vibe/shotkit (Playwright installé là)
node c1-measure.mjs http://localhost:5202/ c1-after.json     # 15 arrêts × 2 formats
node c1-sweep.mjs   http://localhost:5202/ c1-sweep.json     # parcours, collisions, caps
node c1-nonregression.mjs http://localhost:5202/             # ?dev=, fondu, reduced-motion, rotation
node c1-shots.mjs   http://localhost:5202/                   # les captures
```
