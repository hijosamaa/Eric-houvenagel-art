# Revue visuelle 3D — galerie Eric Houvenagel

| | |
|---|---|
| Dépôt | `C:/Users/Hijo/Documents/Antigravity/Mistral/Eric Houvenagel` |
| Branche | `feat/catalogue-visuel-2026` (travaillée en parallèle : mes chiffres valent pour l'état du 2026-11-28, ~22 h UTC) |
| Objet | critique de direction artistique du rendu WebGL (pas un audit de code) |
| Périmètre lu | `DESIGN.md`, `docs/design/audit-3d.md`, `src/gallery/{layout,scene,ceiling,lights,frames,plants,furniture,textures,wood,contact,post}.ts`, `data/rooms/*`, `data/works/*` |
| Nature | **lecture seule**. Aucun fichier source modifié, aucun `git add`, aucun `npm install`. Ce document est le seul fichier écrit. |
| Captures | 19 PNG, 1600×1000 ou 1584×849, `.../code-attachments/shots/r3d/*.png` (hors dépôt). Chrome headless, SwiftShader. |
| Mesure | décodeur PNG maison (`stats.mjs`, `points.mjs`, `patch.mjs`, `scan.mjs`) : luminance Rec.709, chroma R−B, écarts-types sur fenêtres 100×100, profils 1 px. Tous les « L » ci-dessous sont des luminances 0-255 mesurées **après** tone mapping. |

**Ce qui n'est pas jugé ici** : le code, la performance, l'accessibilité, le SEO. Le rendu est capturé en WebGL logiciel : l'anticrénelage fin est donc un peu dégradé, mais la géométrie, la lumière, les matériaux et les couleurs sont ceux du build. **Le dépôt bougeait pendant la session** : `src/gallery/{ceiling,frames,lights,scene,plants,minimap}.ts` et `src/style.css` ont été modifiés, et `data/rooms/abstractions.json` renommé en `architectures.json`, **après** les captures. Ce rapport décrit donc l'état capturé, pas l'état courant ; certains P0 peuvent être en cours de correction, mais tous ont été observés sur les 19 images listées.

---

## 0. Protocole et preuves

### 0.1 Les captures

| Fichier | Ce qu'on voit | Comment |
|---|---|---|
| `sas.png` | le sas depuis l'entrée, banc, deux plantes, baie vers Marines | `?dev=1&t=0.02` |
| `r1.png` | Marines, *Marina bleue* + deux aquarelles, mur très vide | `?dev=1&t=0.10` |
| `r2.png` | **écran d'entrée** (« Chargement de la galerie… ») | `?dev=1&t=0.30` : le parcours n'a pas démarré |
| `r3.png` | Figures, accrochage oblique en bord de cadre, plantes | `?dev=1&t=0.55` |
| `r4.png` | Figures, les deux *Baigneuses*, verrière, bandeau noir au pied du mur | `?dev=1&t=0.78` |
| `fin.png` | sas sud + 4e salle **vide**, console, coin de soleil dur | `?dev=1&t=1.00` |
| `ceil-sas.png` | plafond du sas, trémie, deux bandeaux qui flottent | `cam=0,4.6,0,0.75` |
| `ceil-sas-south.png` | jonction mur/plafond, plafond brun, trémie « plateau » | `cam=0,4.6,3.1416,0.75` |
| `ceil-marines.png` | verrière 3,6 × 8 m, panneau blanc, halo | `cam=0,-7,0,0.7` |
| `door.png` | Marines en large depuis la baie, trame de soleil au sol | `cam=0,-4.6,0,0` |
| `stop-marina.png` | l'arrêt guidé de *Marina bleue* (1 × 1 m) | `cam=-2.27,-10.82,1.5708,0.02` |
| `stop-baigneuse.png` | l'arrêt des deux *Baigneuses* (0,8 × 1 m) | `cam=-16.27,0.75,1.5708,0` |
| `stop-village.png` | l'arrêt de *Village sous la neige* (0,6 × 0,73 m) | `cam=11.35,-2.27,0,0` |
| `frame-close.png` | gros plan cadre + passe-partout + toile à 1,2 m | `cam=-3.9,-10.82,1.5708,0.05` |
| `floor-sas.png` | gros plan parquet + banc + carte de fin | `cam=0,-1,0.2,-0.7` |
| `plants-sas.png` | gros plan végétal + angle de mur | `cam=2.5,2.0,-2.46,0` |
| `wide-marines.png` | Marines en large (mur du fond) | `cam=0,-6.2,0,0.02` |
| `wide-figures.png` | Figures en large (banc, ombre, sol) | `cam=-6.4,0,1.5708,0.02` |
| `fin-close.png` | écran d'entrée (état par défaut) | `cam=0,1.2,3.1416,0` |

### 0.2 Les chiffres qui commandent tout le reste

| Grandeur | Où | Valeur mesurée | Lecture |
|---|---|---|---|
| Luminance d'un mur de salle | `stop-village` (180,240) | **143,1 ± 2,2** | un gris-beige à 56 % ; un mur de musée est à 210-235 |
| Luminance du plafond du sas | `ceil-sas` (500,250) | **126,2 ± 3,1**, R−B **14,2** | plus sombre **et** plus chaud que le mur : lit « contreplaqué » |
| Luminance du sol (sas) | `sas.png` (800,850) | **131,9** | identique au mur (132,1) : plus aucune base sombre |
| Sol, gros plan (plein soleil) | `floor-sas` (500,450) | **209,6 ± 5,6**, R−B 22 | parquet délavé, quasi sans variation |
| Sol au soleil, en salle | `door.png` (500,620) ; `wide-marines` (200,860) | **180,8 ± 9,8** (max 207) / **194,8** | l'écart avec le p95 des toiles (227) tombe à 20-30 niveaux |
| Voile du pied de page (UI) | `stop-marina` (800,820) | **230-234** | plus clair que tous les murs (143) et que les toiles (227) |
| p95 des toiles | `stop-village` | **227** | aucune valeur > 250 dans la scène (`clip 0,0 %`) |
| Point le plus clair de l'image | `frame-close` (800,50) | **251,245,240** | c'est **la dorure**, pas l'œuvre |
| Tache du spot au-dessus du cadre | `stop-village` (785,240-300) | **201 → 227** vs mur 144 | **+57 à +86 niveaux** (+45 à +65 %) |
| Chroma de cette tache | idem | R−B **57 → 78** vs 20 pour le mur | le mur vire au jaune |
| Dorure, face supérieure | `frame-close` (800,50) | **251,245,240** | brûlée |
| Dorure, couvre-joint intérieur | `frame-close` (430,200) | **41,20,8** | quasi noir : **10:1 dans la même moulure** |
| Dorure, saturation | `stop-village` (830,300) | **226,176,92**, R−B **134** | or de carnaval (une feuille vraie : R−B 60-90) |
| Verrière (vitrage) | `ceil-marines` (600,200) | **243,5 ± 1,4**, RGB 238,244,253, R−B **−14,5** | un aplat bleu pâle : pas de dégradé, pas de nuage, pas d'horizon |
| Contraste global | `stop-baigneuse` | p05 **80,3** / p95 **224,3** → **2,8:1** | image écrasée sur 145 niveaux |
| Noirs | toutes | `L < 20` : **0,0-0,4 %** | aucun noir |
| Bandes de z-fighting au pied du mur | `r4.png` (800, 698-710) | **32-40** vs parquet 105 | −65 % : un bandeau noir de 13 px |
| Plinthe | `r4.png` (800, 684-686) | **139-143** vs mur 110-123 | plinthe **+25 niveaux** plus claire que le mur |
| Œuvre à son arrêt guidé | calcul sur `camera.fov = 52°`, d = 2,9 m | **8,8 % à 35,4 %** de la hauteur | 7 œuvres sur 12 sous 15 % |
| Œuvres réellement posées | `layout.placed` | **12 / 15** | la salle Architectures est vide |
| Bandeaux de trémie | `ceiling.ts` | 3,02 m (sas) / 4,02 m (Marines), 0,16 × 0,07 m | bouts à **3,2 à 3,7 m** de tout mur |

Rapport utile : à 2,9 m, 1 px de la capture 1584 px ≈ **3,9 mm** ; à 1 m, 1 px ≈ 1,3 mm.

---

## 1. Note par axe

| Axe | Note /10 | Une phrase |
|---|---|---|
| **Architecture intérieure** | **3,5** | le plan est bon, l'exécution trahit la maquette : bandeaux qui flottent, trémie en plateau, arêtes au rasoir, plinthe à tablette. |
| **Lumière** | **3,0** | la seule réussite (la trame de la verrière au sol) est annulée par des bords de 3 px, un ciel bleu pâle sans aucun dégradé et des spots qui éclairent le mur au-dessus des toiles. |
| **Matières** | **3,0** | chaux plate, parquet délavé et brillant, dorure en deux tons saturés, toile sans vernis : rien ne tient à 1 m. |
| **Mobilier & végétal** | **1,5** | un banc de pique-nique et des plantes en carton découpé ; c'est le poste qui fait le plus « démo ». |
| **Accrochage & cadrage** | **4,0** | les dimensions réelles et les cadres papier sont justes, mais la distance de vue unique de 2,9 m réduit 7 œuvres à 9-14 % de l'image et 20 % du catalogue n'est pas accroché. |
| **Cohérence premium (UI + ensemble)** | **3,0** | filet bleu en travers de la scène, voile de pied à 94 % qui blanchit le bas de l'image, pastilles blanches plus lumineuses que les toiles. |

### 1.1 Architecture — 3,5
Le **plan** est la meilleure décision du projet : sas de 10,4 m, quatre salles en croix, hauteurs différenciées (4,20 / 3,55 / 3,20 / 3,80 m), baies de 2,6 × 2,9 m. On sent une intention de musée, pas un couloir.

Tout ce qui est *construit* la contredit :

- les quatre **bandeaux de trémie** sont des planches horizontales de 16 cm de large et 7 cm d'épaisseur posées à 3,5 cm sous la dalle, longues de 3,02 m (sas) ou 4,02 m (Marines), dont les bouts s'arrêtent **à 3,2-3,7 m de tout mur** (`sas.png`, `wide-marines.png`). Vus d'en bas, ce sont des poutres qui ne portent rien. C'est *le* signal « scène three.js ».
- la trémie est un **plateau** : le reveal fait 32 cm de profondeur, il est blanc pur, sans dégradé, et la verrière est collée au-dessus. On lit un caisson lumineux encastré, pas un puits de lumière (`ceil-sas.png`, `ceil-sas-south.png`).
- **aucune arête n'est adoucie** : mur/plafond, mur/mur, embrasures de baies. Partout une arête à 90° parfaitement vive, sans congé, sans ombre de contact, sans le moindre chanfrein de 2 mm qui accrocherait la lumière. À 4 m, une arête réelle fait 1 à 3 px de dégradé ; ici c'est un escalier de 1 px.
- les **baies** sont des trous bruts : pas de chambranle, pas de couvre-joint, pas de seuil. Le parquet change de sens et de teinte dans l'embrasure (`sas.png`, x 770-800, y 690-700).
- la **plinthe** a une tablette horizontale de 3,6 cm (`skirtProfile` `[0.036,0.115] → [0,0.115]`) : elle est donc toute en ombre, et le pied de mur porte un filet noir de 1 px (mesuré L 36 contre 104). Sa face inférieure est **exactement coplanaire avec le parquet** (y = 0), d'où le bandeau noir moucheté de 13 px mesuré (`r4.png`, y 698-710).
- la 4e salle est **vide** (voir P0-1).

### 1.2 Lumière — 3,0
Ce qui marche : dans `door.png`, la trame des meneaux se dessine au sol, et la géométrie du soleil (3,2 ; élévation ≈ 50°) est crédible. C'est la seule image du lot où l'on croit au lieu.

Ce qui casse :

- **les bords de la tache de soleil**. Transition de 3 à 9 px (mesurée `door.png` x 596-605 : 111 → 183), et une diagonale **pointillée** très visible (`door.png` x 960-1590 ; `wide-marines.png` x 1050-1590 ; `wide-figures.png` x 660-1200). À 10 m, 1 px ≈ 1,2 cm : la pénombre fait 4 à 11 cm pour une verrière de 3,6 m qui devrait en produire 30 à 50. **4 à 10 fois trop net**, et le noyau PCF se lit en pointillés.
- **le soleil n'éclaire pas les toiles** (normales perpendiculaires) : les tableaux sont donc uniquement au spot, ce qui explique le rendu « carton découpé » des cadres, sans ombre portée.
- **les spots éclairent le mur au-dessus des cadres** : +57 à +86 niveaux, chroma R−B +57 (`stop-village`, `stop-marina`, `stop-baigneuse`). La tache est l’élément le plus lumineux du mur, et elle est *jaune*.
- **aucun rebond** : hémisphérique 0,20, une seule RectAreaLight de 0,34, un IBL de boîte maison à `environmentIntensity 0.34`. Résultat : une plage utile de 80 à 230 (2,8:1), zéro noir, zéro blanc, et des pièces qui ne se répondent pas.
- **la verrière est un aplat bleu pâle** : 243,5 ± 1,4 (RGB 238,244,253) sur 200 × 120 px, sans le moindre dégradé, sans nuage, sans horizon ; les meneaux gris clair (0xcfc9c0) sont quasi invisibles ; halo de bloom de 100 px sur la dalle (`ceil-sas.png`, `ceil-marines.png`).
- **le plafond est plus sombre et plus chaud que les murs** (126 vs 143, R−B 14 à 18) : dans un lieu à verrière, c'est l'inverse qui doit se produire. L'émission de 0,05 ne compense pas ; on lit du kraft.

### 1.3 Matières — 3,0
- **chaux** : à 1 m (`plants-sas.png`), un aplat à 1,5 % d'écart-type, sans taloche, sans patine, sans variation basse fréquence. Ce n'est pas un enduit, c'est un `MeshStandardMaterial` gris.
- **parquet** : teinte finale 218,208,196 (R−B 22) — un chêne *gris rosé*, pas un chêne. Rugosité 0,5 + clearcoat 0,28 = un vinyle satiné. Les lames font toutes 0,20 m et le motif redémarre à chaque pièce (`floorGeometry` par pièce + seed par pièce). Au gros plan, l'écart-type de 5,6 sur 150 × 100 px le montre : **aucune variation de lame**.
- **dorure** : `color 0xd9ae62`, `metalness 0,55`, `roughness 0,52`, `envMapIntensity 3,5` ; le profil ne descend que de **13 mm sur 46 mm** (pente 11,5°, soit 2 px à 1,2 m) → **L 246 sur la face haute, L 23 dans le creux**. Une moulure de 70 mm doit montrer 4 ou 5 plans différents ; ici on voit **deux bandes plates**, et à 1,2 m on ne lit aucun profil.
- **papier des aquarelles** : le passe-partout est un blanc bleuté uniforme, sans biseau, sans ombre de feuillure, sans grain de papier. La feuille est un plan collé au passe-partout.
- **toile** : `roughness 0,88`, aucun vernis, aucune relief d'empâtement, aucune transparence de la trame à la minification (moiré visible en haut de `frame-close.png`). À 1 m, une huile a une brillance rasante : ici elle est parfaitement mate, alors que le cadre, lui, brille. **La hiérarchie des matières est inversée.**
- **laiton** : le tube est un noir mat (0x2e2a24) qui lit « plastique noir » ; aucune réflexion de la salle.

### 1.4 Mobilier & végétal — 1,5
- **banc** : un plateau + quatre pieds, arêtes vives, teinte miel uniforme, aucun assemblage, aucune ombre (`wide-marines.png`, `floor-sas.png`). Il lit « table de pique-nique », exactement ce que le commentaire du code voulait éviter.
- **console** : invisible. Dans `plants-sas.png`, le meuble est un bloc blanc brûlé par le voile de pied ; on ne voit ni arête, ni tiroir, ni plateau.
- **végétal** : `plants-sas.png` montre six lames vertes **plates**, à bord vif, presque noires (L 30-40), sans nervure, sans pétiole, sans translucidité, aux extrémités coupées net. `wide-marines.png` : un tronc nu et huit feuilles identiques en paddle. C'est du carton découpé, pas une plante. À 1 m, c'est le pire objet du rendu.
- **pots** : cylindres à lèvre en tore, deux tons (noir, terracotta saturé), aucun grain, aucune salissure, aucun gravier.
- **ombres de contact** : opacité 0,34 sur un noir chaud (0x2b2118) → des ellipses presque noires et **rectangulaires** sous le banc (`floor-sas.png`, x 0-1100, y 150-230). Elles sont plus sombres que n'importe quelle ombre portée du soleil : le meuble a l'air posé sur une flaque.

### 1.5 Accrochage & cadrage — 4,0
Le meilleur axe avec le plan, et pour de bonnes raisons : les **dimensions réelles** sont respectées (une aquarelle de 28 × 40 cm fait 0,28 m), les **cadres papier** ont une moulure de 22 mm et un passe-partout de 50 mm, la hauteur de centre est à 1,55 m, l'accrochage se fait en U sur trois murs. C'est du niveau conservateur.

Mais :

- **distance de vue unique** `VIEW_DIST = 2,9` : à `fov 52°`, une toile de 1 m occupe 35,4 % de la hauteur, et une aquarelle de 0,28 m **9,9 % de la hauteur et 7,6 % de la largeur**, soit **0,75 % de la surface de l'image**. Sept œuvres sur douze sont entre 8,8 % et 14,1 %. Pour remplir 45 % de la hauteur, il faudrait 0,57 à 0,91 m — on est 3 à 5 fois trop loin. Ce n'est plus « une petite aquarelle » : c'est un timbre. Est-ce qu'elle fait pitié ? Oui — mais pas parce qu'elle est petite : parce qu'on la regarde de trois fois trop loin. À 0,70 m, la même feuille remplirait 40 % de la hauteur et redeviendrait un objet de désir.
- **aucune variation de point de vue** : tous les arrêts sont à la même distance, à la même hauteur, pile dans l'axe. Dix arrêts d'affilée donnent une planche de timbres, pas une visite.
- **les murs sont sous-habillés** : dans `wide-marines.png`, le mur du fond fait 10,4 × 4,2 m = 43,7 m² et porte deux œuvres de 0,11 m² au total, soit **0,5 % de couverture**. Un accrochage de musée est à 8-15 %. La salle fait 14 m de profondeur et 4,2 m de haut : elle lit comme un hangar.
- **les cartels** font 78 × 36 px à 2,9 m, soit **0,30 × 0,14 m** : la taille est juste, mais le texte est une texture illisible, avec un filet noir de 1 px, sans ombre, à 6 cm sous le cadre. Ils lisent un sticker, pas un cartel.
- **les cadres n'ont pas d'ombre** : aucune ombre portée sur le mur, aucune ombre de feuillure, aucun écart visible. Ils sont *collés*.

### 1.6 Cohérence premium — 3,0
- Un **filet bleu** (`#33566e`) traverse la scène à y = 676 sur toutes les captures 3D : pleine largeur dans `ceil-sas.png`, 32 → 779 px dans `stop-village.png`, 32 → 1417 dans `wide-figures.png`. C'est le filet de progression du cartel, dessiné dans la zone où le dégradé du pied de page est encore transparent. Il passe devant l'œuvre.
- Le **voile de pied** monte à **0,94 d'opacité** sur 178 px (20 % de la hauteur) : mesuré **230-234** sur le sol, soit **plus clair que tous les murs** (143) et que les toiles (p95 227). Il mange la plinthe, le sol et le bas des cadres. `DESIGN.md` plafonne les voiles à 0,8 : la règle est déjà enfreinte.
- Les **pastilles de navigation** sont des surfaces pleines à L 202, plus lumineuses que les tableaux : cela contredit le principe n° 1 du design system (« l'œuvre est le seul objet lumineux ») et le principe n° 2 (« un seul rayon : le cercle » — ici des pilules).
- Le **libellé de salle** déborde : `plants-sas.png`, le titre « Architect… » est coupé par le bord droit.
- **Premier écran** (`fin-close.png`) : « Chargement de la galerie… » + un bouton *désactivé*. Et `?t=0.30` tombe sur cet écran (`r2.png`) au lieu de la salle 2 : au chargement, le parcours guidé n'est pas encore appliqué (course entre le scroll et le premier rendu).
- La **mini-carte** est un filaire de 1 px avec des chiffres de 9 px : elle lit un gizmo de debug.

### 1.7 Ce qui est déjà bon (à ne pas casser)
1. Le plan en croix et les hauteurs différenciées.
2. Les dimensions réelles des œuvres et les deux familles de cadres (gilt / paper).
3. La trame de meneaux au sol quand le soleil est bien orienté (`door.png`).
4. La typographie de l'écran d'entrée : le Didone, l'interlettrage, la hiérarchie sont au niveau.
5. La chaîne de post (GTAO + bloom + grain) est en place : il ne manque que des réglages, pas une architecture.

---

## 2. Verdict global

### **3,5 / 10**

**Non, ce rendu ne passerait pas un Site of the Day — ni maintenant, ni avec deux semaines de finition cosmétique.** Il ne passerait pas non plus la barre d'un « honorable mention » : les critères SOTD (design, originalité, contenu, *craft* d'exécution) sont tenus sur le design et le contenu, pas sur le craft. Le jury voit trois choses en dix secondes : une salle vide, un filet bleu en travers du tableau, et une plante en carton. Chacune suffit à clore le dossier.

Ce n'est pas un problème de "manque de polish". C'est un problème de **crédibilité physique** : à aucun moment le moteur ne se comporte comme de la lumière. Les objets ne reçoivent pas d'ombre portée, les spots éclairent à côté, le sol au soleil monte à 217 quand les toiles culminent à 227, les arêtes n'ont pas d'épaisseur, et les matériaux n'ont pas de variation à l'échelle du mètre. Un rendu de galerie vit à 1 m ; ici, tout est réglé pour être vu à 10 m et tombe en morceaux dès qu'on s'approche (`frame-close.png`, `plants-sas.png`).

### Ce qui manque pour y arriver

| Chantier | Effort | Effet SOTD |
|---|---|---|
| **1. Remplir la 4e salle** (id de salle) + ré-accrocher les murs vides | 0,5 j | sans ça, aucun jury ne va plus loin |
| **2. Refaire la charpente/trémie** : supprimer les 4 bandeaux, vraie costière verticale, congés d'arête | 1 j | supprime le seul « objet flottant » |
| **3. Re-régler la lumière** : spots dans l'axe des toiles, pénombres (VSM radius 24), rebond, ciel coloré | 2 j | c'est 50 % de la crédibilité |
| **4. Refaire le végétal et le banc** (matériaux translucides, feuilles variées, assemblages) | 2 j | tue le « fait avec des primitives » |
| **5. Cadrage adaptatif + angle 3/4** | 0,5 j | transforme la visite en mise en scène |
| **6. Dorure, parquet, chaux à 1 m** | 2 j | la seule preuve de « craft » |
| **7. UI : filet, voile, pastilles** | 0,5 j | enlève les trois défauts les plus visibles |

**Plancher réaliste : 8,5-9/10 en 8 à 10 jours de travail 3D.** En dessous de 7, on reste dans « joli projet d'étudiant ».

---

## 3. Défauts

> Convention : « L » = luminance 0-255 ; les coordonnées (x, y) sont en pixels de la capture nommée. P0 = bloquant (fait amateur), P1 = visible (à corriger), P2 = finition.

### P0 — bloquants

---

#### P0-1 — La 4e salle est vide et 3 œuvres sur 15 n'existent pas

**Vu.** `fin.png` : derrière la baie sud, un mur nu, aucune toile, une salle de 10,4 × 14 m entièrement vide. `layout.placed` ne contient que **12** œuvres quand `data/works` en contient **15**.

**Où.** `fin.png` : le mur du fond de la salle sud (x 400-1250, y 300-620) est nu, et aucune silhouette de cadre n'apparaît dans l'embrasure.

**Pourquoi c'est faux.** `scripts/build-data.mjs:49` fabrique l'`id` d'une salle **à partir du nom de fichier** : `data/rooms/abstractions.json` donne `id: "abstractions"`, alors que les trois œuvres (architecture-ocre, facades-ocres, maison-blanche) déclarent `"room": "architectures"`. `layout.ts` filtre `roomWorks = works.filter(w => w.room === room.id)` : les trois œuvres ne sont dans aucune salle, et `roomIndexOf` renvoie `rooms.length` (hors bornes). Résultat : la visite se termine dans une pièce vide, l'onglet « Architectures » ne montre rien, et **20 % du catalogue est invisible**.

**Correction.**
1. Renommer le fichier : `data/rooms/abstractions.json` → `data/rooms/architectures.json` (les œuvres n'ont pas à changer). Vérifier `data/index.json` régénéré : `rooms[].id === "architectures"`.
2. Garde-fou dans `computeLayout` : après la boucle, `const orphelins = works.filter(w => !placed.some(p => p.work === w)); if (orphelins.length) console.error(...)`, et replacer les orphelins dans la salle la moins chargée plutôt que de les perdre.
3. Test de non-régression : `placed.length === data.works.length` et `layout.rooms.filter(r => !r.lobby).every(r => placed.some(p => p.roomId === r.id))`.
4. Répartition attendue : `allocate(3) = [1,1,1]` — un mur latéral, le fond, l'autre mur. Rien à coder, c'est déjà prévu.

> **Note de course** : pendant la rédaction, l'arbre de travail a été modifié en parallèle (`git status` : `R data/rooms/abstractions.json → data/rooms/architectures.json`, plus `ceiling.ts`, `frames.ts`, `lights.ts`, `scene.ts`, `plants.ts`, `minimap.ts`, `style.css`). La correction du renommage est donc **déjà amorcée** ; le défaut reste décrit ici parce que les captures le montrent, et parce que le **garde-fou** (points 2 et 3) manque encore : sans lui, la même erreur se reproduira à la prochaine salle ajoutée.

---

#### P0-2 — Quatre bandeaux de trémie flottent au milieu du plafond

**Vu.** Dans `sas.png`, deux planches claires traversent le plafond en perspective et **s'arrêtent net en plein vide** (x 575-700 et 990-1090, y 195-245). Dans `wide-marines.png`, un bandeau part du mur de gauche et **finit à 4 m du mur** (x 0-440, y 68-105), avec une coupe droite, sans support, à 35 cm de la dalle... et il passe devant la trémie. Dans `door.png`, les mêmes bandeaux encadrent la verrière.

**Où.** `sas.png`, `wide-marines.png`, `door.png`, `ceil-sas.png`.

**Pourquoi c'est faux.** Ce sont les quatre `bar()` de `ceiling.ts` (lignes ~131-145) : 4 boîtes de **0,16 m de large, 0,07 m d'épaisseur**, longues de `2·(wellX + 0,05) + 0,32` = **3,02 m** dans le sas, **4,02 m** dans Marines, posées **à plat** à `y = H − 0,035`. Elles ne tombent sur aucun mur, ne portent rien, et ne sont raccordées à rien. Une costière de lanterneau est une **face verticale** à l'intérieur du puits, pas une planche horizontale sous la dalle. L'œil identifie immédiatement « objet posé dans le vide » = maquette.

**Correction.**
1. Supprimer le bloc `{ const mouthT…; bar(...) }` : les quatre côtés de la trémie sont déjà extrudés sur 0,32 m par `slabWithWell`, ce qui suffit.
2. Si l'on veut un bandeau, le construire **vertical** : 0,09 m d'épaisseur, de `y = H` à `y = H + 0,32`, au nu intérieur du puits, en retrait de 8 mm du vitrage, et **fusionné avec l'anneau de meneaux** (même matériau `bronze`) pour lire un cadre acier.
3. Interdire toute pièce dont une extrémité est à plus de 0,3 m d'un appui : test géométrique sur les `charpente-*` (bbox contre bbox des murs).

---

#### P0-3 — Le luminaire éclaire le mur au-dessus du cadre, et flotte 30 à 50 cm trop haut

**Vu.**
- `stop-village.png` : le tube noir est à y 120-160, le bord supérieur du cadre à y 263 → **123 px, soit 0,48 m au-dessus du cadre**. La tache jaune est centrée à y 230-300, **sur la moulure et le mur juste au-dessus**.
- `stop-marina.png` : tube à y 150-180, centre du spot à y 240-300 ; le maximum de la tache tombe **sur la moulure supérieure**, qui prend un reflet blanc (L 227). Écart code : `0.94 − (1,00/2 + 0,07)` = **0,37 m** au-dessus du cadre.
- `stop-baigneuse.png` : deux tubes à 25-30 cm au-dessus des cadres, deux halos jaunes, et un reflet brûlé sur la moulure supérieure (y 245).

**Où.** `stop-village.png` (x 780-830, y 120-310), `stop-marina.png` (x 770-810, y 150-300), `stop-baigneuse.png` (x 780-800 et 995-1015, y 130-260).

**Mesure.** Mur 143,1 → tache **201,5-227** (+57 à +84) ; R−B 20 → **57-78**. La tache est plus lumineuse que la toile, et plus saturée.

**Pourquoi c'est faux.** Deux erreurs qui se cumulent :
1. `FRAME_METRICS.luminaireY = 0.94` est une ordonnée **relative au centre de la toile**. Pour une toile de 1 m, le haut du cadre est à 0,57 : le tube est donc à **0,37 m au-dessus**. Pour une aquarelle de 0,28 m, le haut du cadre est à 0,21 : le tube est à **0,73 m au-dessus**. Un luminaire de tableau se pose à 8-15 cm du cadre, quelle que soit la taille.
2. Le spot est ancré à `spotY 0.9` avec la cible au centre de la toile, mais le cône (demi-angle 0,68 rad, 1,05 m de distance) déborde de 0,9 m de rayon : sa moitié supérieure frappe le mur **40 cm au-dessus** du cadre. C'est la tache jaune.

**Correction.**
1. `luminaireY = p.h / 2 + 0.16` (le tube à 16 cm du bord haut de la toile, soit ~3 cm au-dessus du cadre extérieur). Idem pour l'ancre du spot : `spotY = p.h / 2 + 0.12`.
2. Resserrer le cône : `angle 0.68 → 0.50`, `penumbra 1.0 → 0.75`, `intensity 4.0 → 3.0`, `distance 6 → 3`, `decay 2`.
3. Viser 10 cm **sous** le centre de la toile (`targetY = −0.10`) pour que le pied de la toile soit à 70 % du centre.
4. Critères d'acceptation mesurables : le mur **au-dessus** du cadre ne doit pas dépasser **+10 niveaux** par rapport au mur à 50 cm de côté ; la toile doit être **+20 à +35 %** au-dessus du mur ; le point le plus clair de l'image doit être la toile, pas la dorure.

---

#### P0-4 — Les ombres sont des découpes : rectangle noir sous le banc, bords de soleil en pointillés

**Vu.**
- `wide-figures.png` : sous et à droite du banc, une **surface noire à bords droits** (x 570-1050, y 780-800), L ≈ 40 contre 146 pour le parquet éclairé. Elle a la forme d'un rectangle, pas d'une silhouette de banc.
- `door.png` : le bord droit de la tache de soleil est une **ligne pointillée** (x 960-1590) ; `wide-marines.png` (x 1050-1590) idem ; `wide-figures.png` (x 660-1200) idem.
- `floor-sas.png` : sous le banc, une ombre **floue et noire** de 2 m, avec une double limite (une ligne claire + une ligne sombre).

**Où.** les quatre captures ci-dessus.

**Mesure.** Transition du bord de soleil : **3 à 9 px** (`door.png`, x 596-605 : 111 → 183) ; à 10 m, 1 px ≈ 1,2 cm → **4-11 cm de pénombre** pour une source de 3,6 m. Pénombre géométrique attendue : 30-50 cm. **4 à 10× trop net.** L'ombre du banc : 27 % de la luminance du sol.

**Pourquoi c'est faux.** `SUN.shadow.radius = 8` avec `mapSize 4096` sur ±15 × 16 m = 0,73 cm/texel → 6 cm de pénombre, et `PCFSoftShadowMap` avec 8 taps sur un bord quasi vertical produit un **pointillé** caractéristique. Côté ombre de contact, `contact.ts` applique `opacity 0.34`, `color 0x2b2118` : sur un parquet à 146, on tombe à 40. Aucune ombre réelle n'est aussi noire avec un hémisphérique à 0,2.

**Correction.**
1. Passer en `VSMShadowMap`, `radius = 6`, `blurSamples = 16`, `mapSize 4096`, fenêtre ±15 × 16. Le VSM floute sans grain ; on obtient 18-20 cm de pénombre sans pointillés.
2. Ajouter une **vraie source étendue** : le soleil d'une verrière est une source de 3,6 m. Le moins coûteux est de doubler le soleil : `DirectionalLight` principale (ombres nettes à 0,15 d'intensité) + une seconde sans ombre, décalée de 35 cm, à 0,5 × l'intensité, ce qui fabrique une pénombre douce sans coût GPU.
3. Remonter le rebond : `HEMI.intensity 0.20 → 0.34`, et ajouter un `DirectionalLight` bas (0, -1, 0) très faible (0.12, couleur 0xf3e6cf) pour que les ombres ne soient jamais noires. Cible : une zone d'ombre à **55-70 %** du sol éclairé, jamais 27 %.
4. Ombres de contact : `opacity 0.34 → 0.10`, `color 0x2b2118 → 0x6a5a48`, texture radiale floutée à 24 px, et **étirée de 1,4×** dans la direction de la lumière. Aucune tache ne doit descendre sous 0,80 × la luminance du sol.
5. Compenser la perte de contraste par le tone mapping : `NeutralToneMapping` à 1,02 est déjà plat ; passer à `AgXToneMapping` avec `exposure 1.15` redonnera des noirs et des hautes lumières sans brûler.

---

#### P0-5 — La dorure est du plastique jaune en deux tons

**Vu.** `frame-close.png` à 1,2 m : la moulure supérieure est un **ruban jaune uniforme**, avec une bande blanche spéculaire en son milieu ; le couvre-joint intérieur est **noir** (L 23) ; la séparation entre les deux est un segment parfaitement droit. Le profil de 70 mm ne montre **aucune face**. `stop-village.png` : l'or est un aplat moutarde (226,176,92), l'élément le plus saturé de la pièce.

**Où.** `frame-close.png` (bande haute y 40-110 ; couvre-joint x 350-430, y 140-210), `stop-village.png` (moulure gauche et droite x 657-700 / 880-925), `stop-baigneuse.png` (les deux cadres, moulure supérieure olive).

**Mesure.** L 246 en haut / L 23 dans le couvre-joint = **10:1 dans la même moulure** ; chroma R−B **118 à 134**.

**Pourquoi c'est faux.** Une dorure à la feuille est un métal mou : elle varie de 3:1 au maximum dans une même moulure (les angles renvoient l'environnement, les creux renvoient le mur), et sa chroma reste entre 60 et 90. Ici, trois causes se cumulent :
1. **le profil est presque plat**. Les anneaux de `moldingProfile` ne descendent que de 13 mm sur 46 mm (pente 11,5°) : à 1,2 m, la « doucine » fait 2 px. Une moulure réelle descend de 12-18 mm sur 25 mm de large, avec un retour à 90° sur les 15 derniers mm.
2. **le creux est une face quasi verticale de 7 mm tournée vers le mur** : elle ne reçoit ni lumière directe, ni ciel, et `metalness 0.55` lui retire toute composante diffuse. Avec un IBL à `environmentIntensity 0.34`, elle ne réfléchit qu'un environnement bas et sombre → **L 23**.
3. **la face haute reçoit le spot** et son spéculaire métallique monte à **L 246**. D'où le 10:1 dans la même moulure.
Le `roughnessMap` (tuile 8) est invisible à 1 m, et la dorure, à 226,176,92 (R−B 134), est **plus saturée et plus claire que la toile** : elle vole la vedette.

**Correction.**
1. `gilt` : `metalness 0.55 → 0.32` (un métal sans environnement de pièce ne peut pas tenir un creux : on garde 68 % de diffus, c'est le compromis usuel pour l'or), `roughness 0.52 → 0.38`, `color 0xd9ae62 → 0xc9a468`, `envMapIntensity 3.5 → 2.0`.
2. Remonter le ton de sommet du creux : `tone 0.86 → 0.95` sur le premier anneau (la variation restante doit venir de la géométrie, pas de la couleur).
3. Approfondir le profil : anneaux `w = 0 / 0.10 / 0.30 / 0.42 / 0.60 / 0.82 / 1.0` avec `z` de +0,018 à −0,030 sur les 42 % centraux, plus un **retour à 90°** de 15 mm sur le dernier anneau. Pente cible : 35-40°, soit 6-8 px de dégradé à 1,2 m.
4. Ajouter un **filet de vue** de 1,5 mm (noir mat, rugosité 0,06) entre la moulure et le passe-partout.
5. `roughnessMap` en UV mètres : `repeat [1,1]`, tuile 0,35 m, pour que le grain de feuille se lise à 1 m.
6. Monter `scene.environmentIntensity 0.34 → 0.55` : les métaux ont besoin de la pièce pour exister ; c'est aussi ce qui sauvera le laiton des luminaires.
7. Critères : à 1,2 m, **max L 205-220**, **min L 60-80**, chroma 70-90, **au moins 3 valeurs distinctes** sur la largeur de la moulure.

---

#### P0-6 — Le végétal est en carton découpé

**Vu.** `plants-sas.png` : six lames vertes **plates**, bords vifs, sommet coupé droit, L 30-40 sans dégradé, aucune nervure, aucun pétiole ; la plante est un éventail de rubans. `wide-marines.png` : un tronc noir nu et huit feuilles identiques en raquette. `wide-figures.png` : cinq lames noires. `r3.png` / `r4.png` : idem.

**Où.** `plants-sas.png` (x 740-840, y 550-860), `wide-marines.png` (x 395-460, y 430-610 ; x 1110-1210, y 540-620), `wide-figures.png` (x 1160-1210, y 540-620).

**Pourquoi c'est faux.** Ce sont des **quads pliés**, sans épaisseur, sans translucidité, sans variation par feuille. Un végétal crédible se joue sur trois choses : la translucidité (une feuille rétro-éclairée s'éclaire), la variation (aucune feuille n'a la même teinte) et la silhouette (pétiole, courbure, dentelure). Ici, les trois manquent. À 1 m, c'est l'objet le plus « low-poly » du rendu, plus encore que le banc.

**Correction.**
1. Matériau feuille : `MeshPhysicalMaterial` avec `transmission 0.18`, `thickness 0.25`, `sheen 0.5`, `sheenColor 0x7a8a44`, `side DoubleSide`, `roughness 0.55`, et un `emissive` chaud très faible (0x2c3a12, intensité 0,06) pour le rétro-éclairage.
2. Géométrie : 3 tailles de feuilles par espèce, un pétiole de 2-4 cm, un affaissement aléatoire de 5-15°, une dentelure par alpha-test (texture 512²), et une **nervure centrale** en relief (normal map 256²).
3. Variation : couleur de sommet par feuille (base 0,55 → pointe 1,0) + teinte HSL ±6° par feuille, semée sur l'index.
4. Terre : disque de terreau sombre (0x2a211a, rugosité 1) à 1,5 cm sous le collet + 8-12 graviers (sphères de 8-14 mm, gris clair) visibles.
5. Pots : terre cuite 24 cm, lèvre de 1,5 cm, `roughness` 0,82 avec une variation de ±0,08, un cerne sombre à la base, une trace de calcaire (dégradé vertical blanc à 6 %).
6. Ombres de contact : voir P0-4.4.
7. Critère : à 1 m, une feuille doit montrer **trois zones de valeur** (base 25 %, milieu 45 %, pointe 30 %) et le feuillage doit projeter une ombre sur le sol.

---

#### P0-7 — Le filet bleu et le voile de pied mangent la scène

**Vu.** Un filet bleu de 1 px court à **y = 676** sur toutes les captures 3D : pleine largeur dans `ceil-sas.png`, 32 → 779 px dans `stop-village.png`, 32 → 260 dans `stop-marina.png`, 32 → 1170 dans `plants-sas.png`, 32 → 1417 dans `wide-figures.png`. Dans `ceil-sas-south.png`, il passe **devant la trémie**. Et le bas de l'image est blanchi sur 178 px : `stop-marina.png` (800,820) = **234,230,224**.

**Où.** toutes les captures 3D, y 676 ; bas de l'image, y 671-849.

**Mesure.** Filet couleur accent `#33566e` ; voile linéaire de 0 à **0,94** d'opacité (`#cartel`), mesuré **230-234** sur le sol (`stop-marina`, 800,820), contre 143 pour le mur et 227 pour le p95 des toiles.

**Pourquoi c'est faux.** Le filet est, à toute vraisemblance, le rail de progression du cartel (sa longueur suit la progression : 228 px à `t = 0,10`, 1385 px à `t = 1`), dessiné **à l'intérieur** du pied de page, dans la zone où le dégradé est encore transparent : sur une scène sombre il lit comme un laser. Le voile, lui, est **l'élément le plus clair de l'écran** et il masque la plinthe, le sol et le bas des œuvres : il contredit le principe n° 1 du design system.

**Correction.**
1. Déplacer le rail de progression à `y = H − 6` (bord bas), largeur 120 px maximum, ou le remplacer par un point de 4 px dans la mini-carte. Jamais de filet plein cadre sur la scène.
2. Voile : `0.94 → 0.55`, hauteur `178 → 120 px`, et **jamais plus clair que le p95 de l'œuvre** (227). Concrètement, `linear-gradient(rgba(250,247,242,0) 0, rgba(250,247,242,0.55) 100%)` sur 120 px.
3. Pastilles de nav : remplacer les fonds pleins par des libellés + un filet de 1 px (comme le prescrit `DESIGN.md §5`). Si un fond est nécessaire : `rgba(250,247,242,0.72)` + `backdrop-filter: blur(6px)`, et **aucune pastille au-dessus de L 200**.

---

### P1 — visibles

| # | Ce qu'on voit | Où (capture, x/y) | Pourquoi c'est faux | Correction chiffrée |
|---|---|---|---|---|
| **P1-1** | Une plinthe à **tablette** : filet clair (L 145) puis bande sombre (L 87-94) sur 7 px, et **bandeau noir moucheté** de 13 px au sol (L 32-40) | `r4.png` (800, 674-710) ; `wide-figures.png` (x 430-1200, y 630-645) | la tablette de 3,6 cm est toute en ombre ; la face inférieure de la plinthe est **coplanaire avec le parquet** (y = 0) → z-fighting | profil `[[0,0.0015],[0.015,0.0015],[0.015,0.11],[0.006,0.115],[0,0.115]]` ; saillie 15 mm ; même teinte que le mur (0xf1ece1), rugosité 0,92 ; **relever de 1,5 mm** et supprimer la face du bas |
| **P1-2** | Plinthe **+25 niveaux** plus claire que le mur | `r4.png` (800, 684-686) = 139-143 vs mur 110-123 | le `trimBase` à `color 0xdfd8ca` n'est pas raccord avec le mur | `color 0xf1ece1`, `envMapIntensity 0.15 → 0.05`, `roughness 0.92` |
| **P1-3** | **Plafond brun** plus sombre que les murs (126 vs 143) | `ceil-sas.png` (500,250) ; `ceil-sas-south.png` (0-1584, y 0-135) ; la bande brune fait 135 px de haut | une sous-face sous verrière reçoit 3-4 rebonds ; ici elle ne reçoit qu'un IBL de boîte à 0,34 + 0,05 d'émission | `emissiveIntensity 0.05 → 0.13`, `envMapIntensity 1.7 → 1.1`, `color 0xfcf8f1 → 0xf6f2ea` ; et **désaturer** le rebond chaud de 30 % |
| **P1-4** | **Verrière = aplat bleu pâle** : L 243,5 ± 1,4, RGB 238,244,253, aucun dégradé, meneaux invisibles, halo de 100 px | `ceil-marines.png` (tout) ; `ceil-sas.png` (430-1150, y 600-700) | un vitrage doit montrer un ciel (dégradé, bleu) et une trame ; le bloom l'aplatit | `color (1.35,1.42,1.55) → (0.92,1.00,1.14)` ; texture 512² dégradé vertical (zénith 1,0 → horizon 0,72 + 3 % chaud) ; bloom `0.24 → 0.10`, seuil `1.02 → 1.35` ; meneaux `0xcfc9c0 → 0x8f8b84` |
| **P1-5** | **Reveal de trémie** blanc pur, sans dégradé, bords en escalier | `ceil-sas-south.png` (x 430-470, y 630-690) ; `door.png` (x 400-1140, y 60-120) | les faces verticales du puits reçoivent plein ciel : elles devraient être 30-40 % plus sombres que la dalle | matériau plâtre dédié, `color 0xe8e2d6`, vertex-colors 0,62 du haut vers 0,85 en bas ; congé de 4 mm sur l'arête |
| **P1-6** | **Parquet pâle, satiné, lilas** : 218,208,196 (R−B 22), écart-type 5,6 ; au soleil il monte à 171-210, à 20-30 niveaux du p95 des toiles (227) | `floor-sas.png` (500,450) et (1200,700) ; `wide-marines.png` (x 200-1400, y 640-800) | `color 0xc2b49f` sur une map claire + `roughness 0.5` + `clearcoat 0.28` = vinyle délavé ; les lames font toutes 0,20 m et le motif **redémarre à chaque pièce** | `color 0xa9927a`, `roughness 0.62`, `clearcoat 0.10` ; largeur de lame 0,16-0,24 m pseudo-aléatoire ; **UV monde** commun aux 4 pièces ; teinte par lame ±4 % en couleur de sommet |
| **P1-7** | **Aucune ombre de cadre** : les cadres sont collés au mur | `stop-*.png` (tous), `frame-close.png` | un cadre de 7 cm de profondeur, dans une salle à 3,2 de soleil, projette au minimum une ombre diffuse de 5-10 cm | `castShadow = true` sur le mesh de moulure (déjà fusionné → 1 draw) ; + une bande d'ombre de 3 mm sous la moulure (alpha 0,18, dégradé 4 px) |
| **P1-8** | **Cartels** : 78 × 36 px = **0,30 × 0,14 m** — la taille est juste, mais le texte est une texture illisible, avec un filet noir de 1 px et aucune ombre, à 6 cm du cadre | `stop-village.png` (x 745-825, y 605-645) ; `stop-marina.png` (x 760-820, y 648-682) | c'est la **résolution de la texture** et le filet noir qui font sticker, pas la taille ; un cartel réel porte 3 lignes lisibles, sans bordure, à 8-10 cm sous le cadre | texture `CanvasTexture` 768 × 384 (≈ 2,5 px/mm à l'échelle 0,30 m), 3 lignes à 26 px, sans bordure, papier 0xf7f4ee, **ombre de 2 mm**, à **8 cm** sous le cadre (au lieu de 6) ; un seul cartel pour une paire |
| **P1-9** | **Sous-habillage** : 2 œuvres sur 43,7 m² de mur (0,5 %) | `wide-marines.png` (mur du fond) ; `door.png` | un accrochage de musée couvre 8-15 % du mur ; ici, la salle lit comme un hangar de 14 m | avec les 3 œuvres d'Architectures rétablies : 4 toiles au fond de Marines, et les aquarelles regroupées en « salon » 2 × 2 (écart 12 cm, centres 1,45 / 1,67 m) |
| **P1-10** | **Distance de vue unique** : 7 œuvres sur 12 entre **8,8 % et 14,1 %** de la hauteur | `stop-village.png` (le cadre fait 17 % de la largeur, la toile 11,4 %) ; calcul sur `fov 52°` | une aquarelle de 28 cm doit se regarder à 0,6-0,9 m, pas à 2,9 m ; ici c'est un timbre de 0,75 % de l'image | `d = clamp(1.35 × max(w,h), 0.85, 2.6)` et `pitch = -2°` ; pour les petites pièces, `d` = 1,0 m et un décalage latéral de 0,30 m (angle 3/4) |
| **P1-11** | **Banc** = plateau + 4 pieds, teinte miel, aucune ombre | `wide-marines.png` (x 635-965, y 715-800) ; `floor-sas.png` (x 90-560, y 30-190) | aucun assemblage, aucun dépassement de plateau, aucun congé ; le bois est plus clair que le parquet | 1,90 × 0,42 × 0,44 m ; plateau 35 mm avec chanfrein 6 mm sur l'arête ; pieds fuselés à 8° ; feuillure de 15 mm sous le plateau (ombre) ; chêne huilé 0x8a6c4a, rugosité 0,55 |
| **P1-12** | **Libellé de salle coupé** : « Architect… » | `plants-sas.png` (x 1340-1584, y 440-530) | un titre qui sort du cadre est un défaut de mise en page, pas un effet | `max-width: 40vw`, `clamp` du `x` à `[16, W-16-width]`, affichage seulement si le centre de la salle est dans le champ |
| **P1-13** | **Premier écran** = « Chargement… » + bouton **désactivé** ; `?t=0.30` y retombe | `fin-close.png` (tout) ; `r2.png` (tout) | la première impression du site est une page d'attente | n'afficher le CTA qu'une fois prêt ; remplacer « Chargement de la galerie… » par un compteur 0-100 % ; rendre `?t` déterministe (attendre le premier `render` avant d'appliquer le scroll) |

---

### P2 — finitions

| # | Ce qu'on voit | Où | Correction |
|---|---|---|---|
| P2-1 | Grain de post invisible (0,014) sous le bruit de texture | `stop-village.png` | soit 0,030 (visible), soit 0 — un demi-grain ne se lit pas |
| P2-2 | Escalier d'1-2 px sur les diagonales de la trémie | `ceil-sas-south.png` (x 430-470) | MSAA 4 → 8, ou `SMAAPass` en dernier |
| P2-3 | Moiré de la trame de toile à la minification | `frame-close.png` (bande haute) | anisotropie des toiles 4 → 16 |
| P2-4 | Pénombre absente sur les arêtes de murs (aucun congé) | toutes | congé de 2 mm sur les arêtes visibles (mur/mur, mur/plafond), ou AO écran plus large (rayon 0,45 → 0,8) |
| P2-5 | Mini-carte filaire, chiffres de 9 px | toutes | plan rempli 1 couleur + libellés 10 px + point actif de 4 px |
| P2-6 | Carte de fin : bouton plein accent, cadre flottant au milieu du sol | `floor-sas.png` (x 710-885, y 650-880) | filet 1 px + fond papier 0,92, ancré au bord bas |
| P2-7 | La carte de fin s'affiche alors qu'on est encore dans le sas (`cam` libre) | `floor-sas.png`, `plants-sas.png` | lier la carte de fin à la **fin du parcours** (position curviligne ≥ 0,995), pas à un minuteur |
| P2-8 | Trois vignettes de 60 × 55 px perdues au milieu de l'écran d'entrée | `fin-close.png` | 3 vignettes de 120 × 150 px, ou aucune (le wordmark suffit) |

---

## 4. Références — ce que fait le haut du panier

1. **Kimbell Art Museum, Louis Kahn (1972).** La lumière naturelle entre par une fente de 0,9 m en tête de voûte, jamais par une surface vitrée visible. Conséquence : **on ne voit aucun luminaire**, la source est l'architecture, et la lumière est graduée (zénith → murs) sur 3 à 4 valeurs. *À reprendre* : la verrière doit être une **costière + diffuseur**, pas un panneau ; le spot doit être invisible depuis la salle.

2. **Menil Collection, Renzo Piano (1987).** Un « leaf » de 0,9 m sous la verrière diffuse le soleil et supprime la tache dure. Les murs font 60 cm d'épaisseur : chaque baie a une **embrasure de 60 cm**, donc une ombre propre. *À reprendre* : les baies doivent avoir une profondeur et un congé, et le soleil doit être **filtré** avant d'atteindre le sol.

3. **Musée Soulages, RCR (2014).** Murs de 60-80 cm, corten, **une seule source par salle**, des œuvres qui sont les seules surfaces claires. Le contraste est construit : p05 ≈ 20, p95 ≈ 240. *À reprendre* : une salle = une intention lumineuse (aujourd'hui les 4 salles ont exactement le même éclairage, seule la hauteur change).

4. **Chichu Art Museum, Tadao Ando (2004).** Un puits de lumière par salle, un seul objet, et l'obscurité est aussi dessinée que la lumière. *À reprendre* : le sas devrait être **plus sombre** que les salles (c'est le pivot), pas l'inverse ; et la trémie devrait descendre jusqu'à 1,2 m du mur pour encadrer une œuvre.

5. **Fondation Beyeler, Renzo Piano (1997).** Le plafond est un **plan diffusant** continu : on ne voit jamais le ciel, on voit sa lumière. Les murs sont à 88 % de blanc, les sols à 35 %. *À reprendre* : le rapport mur/sol doit être **2,5:1** (mesuré ici : 1,0:1 dans le sas, 1,2:1 dans Marines).

6. **Lusion (lusion.co, Awwwards SOTD).** Le niveau de référence en WebGL : ombres de contact douces, métaux qui reflètent la scène, aucun objet sans ombre, UI qui ne traverse jamais le canvas. *À reprendre* : c'est exactement la liste des P0-4, P0-5, P0-7.

7. **Bruno Simon (brunosimon.com, SOTD 2019).** L'interface **est** le monde : pas de pilules, pas de filets par-dessus la scène, une typographie qui suffit. *À reprendre* : supprimer les fonds pleins de la nav et le filet de progression.

8. **Igloo Inc. (igloo.inc) — 3D temps réel.** La preuve qu'un rendu WebGL peut tenir un métal, un velours et un verre à 1 m sans moteur offline : normale maps, rugosité variable, occlusion locale. *À reprendre* : la dorure, le parquet et la chaux doivent avoir une **variation à l'échelle du mètre** (P0-5, P1-6), pas seulement une texture de 2048 tuilée.

---

## 5. La liste des courses, dans l'ordre

1. Renommer `data/rooms/abstractions.json` → `architectures.json` ; vérifier 15/15 œuvres posées.
2. Supprimer les quatre `bar()` de `ceiling.ts` ; costière verticale si nécessaire.
3. `luminaireY = p.h/2 + 0.16` ; cône 0,50 / pénumbre 0,75 / intensité 3,0 ; cible −0,10.
4. `VSMShadowMap`, radius 6, blurSamples 16 ; hémisphérique 0,34 ; ombres de contact à 0,10.
5. Dorure : métal 0,32 / rugosité 0,38 / profil approfondi (pente 35-40°) / `environmentIntensity` 0,55.
6. Végétal : transmission 0,18 + 3 tailles de feuilles + terre + graviers.
7. Parquet : 0xa9927a / rugosité 0,62 / UV monde / lames variables.
8. Plinthe : profil sans tablette, relevée de 1,5 mm.
9. Cadrage : `d = clamp(1.35·max(w,h), 0.85, 2.6)` + pitch −2° + angle 3/4 une fois sur deux.
10. UI : filet de progression au bord bas, voile 0,55/120 px, pastilles sans fond plein.

**Trois défauts suffisent à disqualifier le rendu aujourd'hui** : la salle vide (P0-1), le filet bleu (P0-7) et la plante en carton (P0-6). Les trois se corrigent en une journée. C'est le meilleur rapport effort/crédibilité du projet — et il faut le faire avant de retoucher une seule texture.
