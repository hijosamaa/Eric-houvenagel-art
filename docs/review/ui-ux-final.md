# Rapport UI/UX définitif — galerie virtuelle Eric Houvenagel

**Statut : avant implémentation. Aucun fichier source n'a été modifié.**

Ce rapport consolide [`ui-ux.md`](ui-ux.md) (agent `uiux2`) et [`ui-ux-draft.md`](ui-ux-draft.md)
(agent `uiux`), **après re-mesure sur le code de la branche `feat/catalogue-visuel-2026`**.
Le rendu 3D seul est traité dans [`visuel-3d.md`](visuel-3d.md) et n'est pas renoté ici.

## Note de méthode (auditable)

| Source | Usage |
|---|---|
| `src/style.css` (1 471 l.), `src/ui.ts`, `src/gallery/minimap.ts`, `src/gallery/controls.ts`, `src/main.ts`, `index.html`, `DESIGN.md` | toutes les valeurs citées, avec `fichier:ligne` |
| Capture 1 — `?dev=1&t=0.10`, 1600×1000 | couleurs échantillonnées au pixel (PNG décodé, zlib) |
| Capture 2 — `?dev=1&t=0.45`, 1600×1000 | accrochage, hauteurs de cadres |
| Capture 3 — `?dev=1&t=0.995`, 1600×1000 | sas de fin, bandeau du nom |
| Capture 4 — `?dev=1&t=0.10`, 500×900 | palier ≤ 720 px réel |
| Captures 5 et 6 — intro, 1600×1000 et 500×900 | écran « Persuade » |
| `chrome --dump-dom` sur `?dev=1&t=0.10` | géométrie réelle du SVG du plan (`viewBox`, `mm-stop`, rects) ; vérification des 15 œuvres et des 4 salles dans `public/data/works.json` |

**Limite connue.** Chrome sous Windows impose une fenêtre ≥ ~500 px : la capture 4 est un layout
de 500 px, pas de 390 px. Les chiffres « 390 px » de ce rapport sont donc **calculés dans le CSS**
(largeur de colonne = 390 − 2×16 − 96 − 24 = 238 px), jamais déduits d'une capture.

Les ratios de contraste sont calculés selon WCAG 2.1 (luminance relative sRGB), **fond
échantillonné sur la capture, premier plan pris dans le token CSS** — c'est la seule méthode
honnête ici, le fond de la scène variant à chaque pose.

---

## 1. Note et verdict

### 1.1 Verdict

> ### **3,5 / 10 — pas SOTD, pas nominable.**
>
> **Le problème central, en une phrase :** la scène est un lieu, mais le chrome au-dessus est un
> **tableau de bord en papier clair** — 5 pilules, un plan presque invisible, quatre indicateurs
> de position et une plaque de 304 000 px² à 0,94 d'opacité — qui **prend la lumière que
> `DESIGN.md` réserve aux toiles** et transforme une galerie en application.

Trois chiffres qui résument tout le reste :

- **3,47×** : luminance du fond d'une pastille de salle (`#e2ddd7`, L 0,728) divisée par celle du
  mur (`#847e70`, L 0,210), mesuré capture 1. En bas du cartel : **4,0×** (`#f0ece5`, L 0,842).
- **1,33:1** : contraste de « HUILE & AQUARELLE » (`--muted` sur le mur), mesuré. Le plancher
  WCAG pour du texte est 4,5:1. C'est le premier texte du site, en haut à gauche, et il est
  illisible.
- **44** : nombre de cibles cliquables du chrome et du plan (5 pastilles + 2 flèches + 2 liens +
  5 zones de plan + 15 traits + 15 cibles de traits), auxquelles s'ajoutent 15 toiles 3D et
  4 plaques de salle. `DESIGN.md:166` n'admet qu'**un** indicateur de position, et §7 ne prévoit
aucun plan cliquable.

### 1.2 Notes par axe

| Axe | Note | Justification chiffrée |
|---|---|---|
| Hiérarchie / grille | **3,5 / 10** | **5 amas** visibles en permanence (marque, barre de salle, cartel, plan, nav) là où le principe 3 de §1 en autorise 3. Densité faible (~4 % de la surface) mais 5 foyers : le cartel seul fait **190 px de haut** à 1600 px, soit 19 % de la hauteur. Aucun alignement commun : marque `top:24` (`style.css:209`), cartel `bottom:0` + `padding-bottom:24` (`305`), nav `padding-bottom:1px` (`529`). |
| Typographie | **4,5 / 10** | §3 promet **5 marches** ; le CSS en contient **8 hors échelle** : 19 (`219`), 28 (`715`), `clamp(26,4vw,40)` (`824`), 20 (`858`), 16 (`910`), 15,5 (`1280`), 9 (`1325`), 11 (`1348`) — plus 2,6 en unités SVG (`461`). **10 interlettrages** distincts (0,005 / 0,02 / 0,14 / 0,16 / 0,2 / 0,22 / 0,3 / −0,004 / −0,005 / −0,01) là où §3 en autorise 3. Deux `h1` (`index.html:48` et `:158`). |
| Mini-plan | **2,5 / 10** | Boîte **232 × 140 px** (`style.css:389-395`) pour un dessin de **132 × 132 px** : **41 % de la largeur intérieure est vide** (224 − 132). Échelle **3,3 px/m** : une toile de 1 m = 3,3 px, or **les 15 arrêts sont forcés à 7 px** (`minimap.ts:189-191`) — mesuré sur le DOM : les 15 traits font exactement 2,121 m, soit 7,0 px. **5 paires se chevauchent de 29 à 54 %** (centres distants de 3,2 à 5,0 px). Numéros à **8,6 px** (2,6 unités × 3,3) sur un fond `rgba(32,36,42,.028)` : **1,7:1** mesuré. |
| Navigation / affordances | **4 / 10** | **4 indicateurs** de position : `#cap-room` « SALLE 1/4 · … », pastille active, plan actif, **et le nom peint sur le mur** (`scene.ts:799`). Cibles : `.nav-link` = **28 px** de haut (10 px × 1,5 + 2×6 + 1), pastilles desktop **30 px**, `#index-head .nav-btn` **34 px** (`style.css:837-840`) sous le plancher 36. Le toast d'entrée (`main.ts:334`, 8 s) chevauche la barre de salles de **18 px à 1600 px et ~178 px à 1280 px** (barre mesurée à 576 px de large, capture 1 ; toast `max-width:420px` centré, `style.css:1197`). |
| Motion | **3,5 / 10** | `t += (targetT − t) × min(1, dt×7,5)` (`controls.ts:325`) = constante de temps **133 ms**, dépendante du framerate. Cap : `min(1, dt×14)` (`334`) → vitesse angulaire de **14 × l'angle restant** = **1 260 °/s** sur un virage à 90°, sans plafond. **11 durées** en pratique (700 / 480 / 460 / 340 / 240 / 180 / 170 / 160 / 140 / 1 600 / 6 000 ms) contre 4 tokens (§6). Voile de salle à **opacité 1** (`style.css:1183-1189`) alors que §2 plafonne les voiles à 0,8. Index, lightbox et écran de fin s'ouvrent en `display:none` : **aucune transition** sur les trois plus grandes surfaces du site. |
| Mobile | **3,5 / 10** | Plan **96 × 84 px** (`style.css:1350-1355`) → **2,0 px/m** après padding : une toile de 1 m = 2 px, deux arrêts voisins se superposent entièrement. Numéros **masqués** (`1358-1360`). Le mode libre est **inatteignable** : `#btn-free { display:none }` (`1368`) *et* `main.ts:370` le masque dès que `pointer: fine` est faux — double suppression. `.nav-link` « INDEX » = **28 px** de haut, seule porte vers l'index. Pastilles **36 × 36** (`1294`), sous le plancher 44. |
| Accessibilité | **3 / 10** | `user-scalable=no` + `maximum-scale=1.0` (`index.html:5`) : zoom interdit, WCAG 1.4.4. Quatre textes réels sous 4,5:1 : `#brand-sub` **1,33:1**, libellé de pastille **3,98:1**, `#cap-meta` **4,20:1**, toast (encre sur mur) **3,86:1**. `#index-overlay` porte `aria-modal="true"` (`index.html:117`) mais `openIndex()` ne déplace ni ne piège le focus (`ui.ts:372-374`). **35 nœuds SVG cliquables, 0 focalisable** (5 zones + 15 traits + 15 cibles). |
| Cohérence `DESIGN.md` | **2,5 / 10** | Principe 1 inversé (voir 1.1). Principe 2 : 5 `.room-chip` en `border-radius:999px` sur 30 px de haut (`style.css:264-267`) = des **pilules**, exactement l'objet que le principe 2 de §1 supprime. Principe 3 : 5 amas. §6 : cascade 120/180/260 ms après **700 ms** de fondu (`style.css:589-601`) contre 60 ms et 240 ms. §5 : `--r` 999 appliqué à des rectangles, ombres `#index-card` conformes mais `#end-thumb` porte bordure + padding 4. §8 : fin sans titre `--t5`, aperçus d'intro 62 px au lieu de 56. |
| Crédibilité premium | **4 / 10** | Ce qui sonne juste : la scène, Fraunces/Inter, la légende à l'italique, la fiche documentaire. Ce qui sonne « template » : 5 pilules d'app, un « + » de plan quasi invisible, un curseur « VOIR » de 58 px, un compteur « Chargement… 45 % », trois vignettes de 62 px dans l'intro, un écran de fin sans titre. Aucun texte de médiation (durée, nombre d'œuvres, commissariat) : `DESIGN.md` §8 en promet pourtant un. |

Moyenne des neuf axes : **3,5 / 10**.

---

## 2. Ce qui est déjà bon (à ne pas casser)

1. **La scène tient le niveau.** Voûte, verrière, parquet, cimaises, cartels de toile, bancs :
   c'est ce qui donne au site sa seule vraie promesse de musée. Aucun des correctifs ci-dessous
   ne touche à la scène.
2. **Le couple Fraunces italique / Inter capitales de la légende** (`style.css:362-380`) : trois
   lignes, trois rôles, un rythme juste (`--s1` entre label et titre). C'est déjà du cartel de
   musée — il manque le fond, pas la typographie.
3. **La fiche d'œuvre** : focus déplacé sur `#panel-close` à l'ouverture, restitué à la fermeture
   (`ui.ts:392-407`), `visibility:hidden` qui empêche de tabuler dans un panneau fermé
   (`style.css:621-627`). C'est du travail sérieux, rare.
4. **`prefers-reduced-motion` traité des deux côtés** : CSS (`style.css:1462-1471`) *et* JS
   (`controls.reduced` téléporte au lieu d'animer, `controls.ts:243-249`).
5. **Les raccourcis clavier existent** : 1–9 pour les salles (`main.ts:416`), flèches/PageUp/Espace
   pour les œuvres, `Échap` en cascade (`main.ts:389-407`), `Entrée` sur l'intro.
6. **Le `viewBox` du plan en mètres** (`minimap.ts:60`) et les murs coupés aux baies
   (`edgeRuns`, `minimap.ts:86-87`) : la bonne technique, aucun décalage au redimensionnement.
   Le halo de papier sous les murs est la bonne idée aussi — c'est son dosage qui est faux.
7. **La réservation de place des images** : `aspect-ratio` posé depuis `works.json` + LQIP
   (`ui.ts:54-77`) → CLS 0. Invisible, professionnel.
8. **Le grain à 5 %** (`style.css:1216-1223`) et la palette papier : c'est ce qui empêche le site
   de virer au blanc clinique. À garder tel quel.

---

## 3. Constats consolidés P0 / P1 / P2

### 3.0 Constats **périmés** des deux rapports précédents (à ne pas reprendre)

| Constat périmé | Pourquoi il ne tient plus | Ce qui est vrai aujourd'hui |
|---|---|---|
| « mur `#89816d` (L 0,22), pastille `#faf7f2` (L 0,93), cartel `#ebe8e1` » (`ui-ux.md` §2) | les hex ont changé avec la refonte lumière/textures | mur **`#8e8472`** ailleurs, **`#847e70`** sous la marque (L 0,210) ; pastille **`#e2ddd7`** (L 0,728) ; cartel **`#e1dcd4` → `#f0ece5`** (L 0,71 → 0,84). Le *rapport* 3,5–4,0× tient, les valeurs non. |
| « `#brand-sub` à **1,39:1** » | nouvelle valeur de mur | **1,33:1** — toujours P0 |
| « `#cap-meta` à **3,50:1** » | le dégradé du cartel a changé (0,42/0,78/0,94) | **4,20:1** au ras de la ligne de méta — toujours sous 4,5, mais de 7 % |
| « `#cap-room` (accent) à **4,07:1** » | idem | **4,82:1** → **ce constat est faux aujourd'hui.** Ne pas « corriger » une couleur qui passe. |
| « libellé de pastille à **3,53:1** » | fond de pastille plus clair | **3,98:1** — toujours sous 4,5 |
| « le 2ᵉ tableau flotte à une hauteur différente » (`ui-ux.md` P1-11) | **vérifié faux** : capture 2, centres de cadres à y = 513 et y = 516 px | la ligne de cimaise est bonne. Ne rien changer. |
| « mini-plan : 127 × 127 px de dessin, 3,1 px/m, numéros 11 px à 1,07–2,64:1 » | le plan a été réécrit (halo, baies, cône) | dessin **132 × 132**, **3,3 px/m**, numéros **8,6 px à 1,7:1** |
| « `.mm-hit` 12 px sur des traits espacés de 7 px » | les traits sont longs de 7 px mais leurs **centres** sont à 3,2–5,0 px | c'est **pire** : les cibles de 12 px se recouvrent de 7 à 9 px, et 5 paires de traits se recouvrent visuellement |
| « 3 indicateurs de position » (`ui-ux.md` §1) | le nom de salle est peint sur le mur depuis la refonte `scene.ts` | **4** (légende, pastille, plan, mur) |
| « 6 tailles hors échelle » (`ui-ux.md` P1-2) | recompté sur le CSS actuel | **8** |
| « `.nav-link` ≈ 78 × 27 px » | recalcul | **28 px** de haut (78 px de large pour `INDEX` seul) |
| « `#panel` : `aria-modal` sans focus initial » (`draft`) | corrigé | le focus **entre** et **sort** (`ui.ts:392-407`). Reste : pas de piège de focus. |
| « le logo fait déjà retour à l'entrée » (`ui-ux.md` §5.2) | **faux** : `#brand { pointer-events:none }` (`style.css:212`) | la pastille maison est le **seul** retour à l'entrée. Elle ne peut donc pas être supprimée telle quelle (voir §4.2). |
| « 32 % de chrome sur mobile » (`draft` §Axe 6) | le cartel a été allégé | cartel mobile ≈ **152 px** sur 844 = **18 %** |
| « 14 tailles + 2 clamps » (`draft`) | recompté | **8 hors échelle** + 2,6 en unités SVG |

### 3.1 P0 — à corriger avant toute démonstration

---

**P0-1 · Le chrome est 3,5 à 4× plus lumineux que le mur et que les toiles**
`src/style.css:268` (`.room-chip`), `:310-316` (`#cartel`), `:540` (`.nav-btn`), `:171-172`
(`#cursor-hint`)

*Ce qu'on voit.* Capture 1 et 2 : cinq pilules opaques en haut à droite, un dégradé de papier qui
monte à 0,94 sur 190 px en bas, des disques de papier à 0,72 derrière les flèches. Mesuré :
mur `#847e70` (L 0,210), pastille `#e2ddd7` (L 0,728 = **3,47×**), bas de cartel `#f0ece5`
(L 0,842 = **4,0×**). Le ciel du tableau `#0d47a1` est à L **0,072** : la toile la plus saturée
de la salle est **10× plus sombre** que le cartel qui la commente.

*Pourquoi c'est un défaut.* `DESIGN.md:21` fait de « l'œuvre est le seul objet lumineux » un
principe **mesurable**, pas une intention. Tant que le papier est le pixel le plus clair de
l'écran, le premier regard va au coin haut-droit puis au bas de la fenêtre, jamais au tableau.
Ce n'est pas un problème de goût : c'est une inversion de la hiérarchie d'attention que §7
déclare non négociable.

*Correctif — un seul mouvement, trois règles.*
1. **Le papier est réservé aux documents** (fiche, index, plan, plaque de légende), **jamais aux
   commandes**. Supprimer `background` de `.room-chip` (`268`, `293`), de `.nav-btn` (`540`, `552`)
   et de `#cursor-hint` (`179`).
2. **Le cartel devient une plaque de légende**, pas une bande pleine largeur : `width: 420px`
   (mobile : `calc(100vw - 32px)`), `padding: 16px`, `background: rgba(250,247,242,.94)`,
   `border-radius: 0`, et **plus aucun dégradé**. Surface lumineuse : de 1 600 × 190 = **304 000 px²**
   à 420 × 158 = **66 000 px²** (−78 %), pour un contraste de texte *meilleur* (voir §4.3).
3. **Le filet de progression sort du cartel** (voir P0-5) : la plaque ne porte plus rien qui ne
   soit du texte.

*Résultat attendu* : surface de chrome ≥ 0,7 d'opacité : 304 000 (cartel) + 17 000 (5 pilules)
+ 2 000 (2 disques) = **~323 000 px²** aujourd'hui → **~66 000 px²** après (la plaque seule : les
flèches n'ont plus de fond), soit **−80 %**. Le mur redevient le fond.

---

**P0-2 · Le mini-plan n'est pas un plan : 41 % de vide, 3,3 px/m, 1,7:1**
`src/style.css:389-395` (`.mm-*` : 415-503), `src/gallery/minimap.ts:181-198` (`relayout`)

*Ce qu'on voit.* Captures 1 et 2 : un « + » de traits fins posé sur le parquet, sans plaque, sans
cadre, avec quatre chiffres à peine perceptibles. Mesures sur le DOM servi : boîte **232 × 140 px**,
`viewBox` 40 × 40 unités, dessin **132 × 132 px** centré → **92 px de vide horizontal** (41 % de la
largeur intérieure). Échelle **3,3 px/m**. Les 15 arrêts sont **tous** à la longueur minimale
imposée par `relayout` (`7 / scale` = 2,121 m = 7,0 px) : le commentaire de `minimap.ts:15`
(« un trait à sa largeur réelle ») est faux à cette échelle. Cinq paires se recouvrent
(centres à 3,2 / 3,4 / 3,5 / 4,5 / 5,0 px pour des traits de 7 px). Numéros : `font-size:2.6px` en
unités de mètre (`style.css:461`) = **8,6 px** réels, couleur `--muted` sur un remplissage à
2,8 % d'encre → **1,7:1** mesuré sur le fond réel `#999084`.

*Pourquoi c'est un défaut.* Trois mécanismes de lecture (surface, contour, numéro) sont au même
poids faible : rien ne gagne. Et le seul élément qui dit « vous êtes ici » — la caméra — est une
flèche de 5 px. Un plan qu'on ne lit pas n'est pas neutre : il occupe 140 px de hauteur, attire
l'œil par son mouvement (il se met à jour à chaque image, `main.ts:616`) et **vole la place du
seul indicateur de position qui pourrait fonctionner**.

*Correctif.* Voir la spécification complète en **§4.1**. Résumé : plaque `--paper` **156 × 156 px**
(3,6 px/m), arrêts **non cliquables** de 2 px, numéros à **10 px réels** calculés en JS,
5 boutons HTML superposés pour le clavier.

---

**P0-3 · Cinq pilules de salle : trois interdits et trois redondances**
`src/style.css:245-294`, `src/ui.ts:276-310`

*Ce qu'on voit.* Captures 1 et 2 : `ENTRÉE · MARINES & BRETAGNE · PAYSAGES · FIGURES ·
ARCHITECTURES`, 30 px de haut, `border-radius:999px`, fond `rgba(250,247,242,.78)`, filet
`--line`, interlettrage 0,16em, actif teinté `rgba(51,86,110,.08)`. Barre mesurée : **576 px de
large** à 1600 px, soit 36 % de la largeur utile.

*Pourquoi c'est un défaut.* (a) `border-radius:999px` sur un rectangle de 30 px = une **pilule**,
l'objet que `DESIGN.md:26` supprime nommément ; (b) surface pleine + fond teinté = deux autres
interdits (principe 1, §2) ; (c) elles **redisent** ce que disent déjà `#cap-room`, le plan et le nom
peint sur le mur ; (d) 30 px de haut, sous le plancher de 36 px de §7.

*Correctif.* **Supprimer `#rooms-bar` en desktop et en tablette** (voir §4.2). La position se lit
dans `#cap-room`, la navigation se prend dans le plan (4 zones de 36 × 48 px) et au clavier
(`1`–`4`, déjà câblé `main.ts:416`). En mobile, garder **5 pastilles de 44 × 44** (maison
comprise — c'est le seul retour à l'entrée, `#brand` étant en `pointer-events:none`).

---

**P0-4 · Quatre textes réels sous le plancher de contraste**
`src/style.css:224-230` (`#brand-sub`) ; `:269` (libellé de pastille) ; `:373-380` (`#cap-meta`) ;
`:1192-1208` (`#toast`)

*Ce qu'on voit et ce qu'on mesure.*

| Texte | Taille | Couleur | Fond mesuré | Ratio | Verdict |
|---|---|---|---|---|---|
| `#brand-sub` « HUILE & AQUARELLE » | 10 px | `--muted` `#6f6a60` | mur `#847e70` | **1,33:1** | illisible |
| libellé de pastille (desktop) | 10 px | `--muted` | pastille `#e2ddd7` | **3,98:1** | échoue |
| `#cap-meta` | 12,5 px | `--muted` | cartel `#e7e3dc` | **4,20:1** | échoue |
| toast « Faites défiler… » | 12,5 px | `--ink` | mur `#847e70` | **3,86:1** | échoue |

*Pourquoi c'est un défaut.* Ce ne sont pas des décors : ce sont le sous-titre de l'identité, les
libellés de la navigation, la méta de l'œuvre et le mode d'emploi de la visite. `DESIGN.md:208`
promet 4,5:1 « pour tout texte » et un `text-shadow` de papier pour ce qui passe sur la scène ;
ce `text-shadow` n'existe **nulle part** dans le CSS.

*Correctif.* `#brand-sub` : **supprimer** (le sous-titre est déjà dans l'intro, sur le mur du sas
et dans l'écran de fin — trois fois). Variante si on y tient : `color: var(--ink)` + plaque locale
`background: rgba(250,247,242,.86); padding: 4px 8px`. Pastilles desktop : supprimées (P0-3). Sur
mobile, le chiffre passe en `--ink` sur disque à 0,88 sur le mur (composite `#ece8e2` → **12,8:1**). `#cap-meta` :
plaque de légende à 0,94 (voir §4.3) → **4,7:1**. Toast : `background: rgba(250,247,242,.94)`,
`padding: 8px 12px` → **14:1**, et durée ramenée à 4 000 ms.

---

**P0-5 · Le filet de progression est un segment de 2 px, sans piste, au mauvais endroit**
`src/style.css:325-335`, `index.html:43`

*Ce qu'on voit.* Un trait accent de 2 px de haut, large de `t × 100 %`, placé **dans** le cartel
(`index.html:43`) donc à ~160 px du bas de l'écran, sans piste pour donner l'échelle. À t = 0,10
(capture 1) il est invisible : 160 px de long sur un fond qui vient de commencer à blanchir.

*Pourquoi c'est un défaut.* `DESIGN.md:167` et le tableau de §7 (`DESIGN.md:181`) demandent **1 px, en haut de
l'écran, largeur = progression**. Un filet décoratif collé au papier ne dit pas l'avancement ;
il ajoute un élément accent (donc un 3ᵉ signal de position, alors que l'accent doit rester unique).

*Correctif.* Sortir `#cartel-progress` du `<footer>` et le poser en enfant direct de `#app`
(`index.html:31-33`, juste avant `#brand`) :

```css
#cartel-progress {           /* renommer #progress */
  position: fixed; inset: 0 0 auto 0; height: 1px;
  background: rgba(32, 36, 42, 0.12);   /* la piste : 1 px, jamais plus */
  z-index: 12; pointer-events: none;
}
#progress-fill { height: 1px; width: 0; background: var(--accent); transition: none; }
#cartel { /* plus de #cartel-progress dans le cartel */ }
```

`transition:none` est volontaire : la largeur est déjà écrite à chaque image (`main.ts:593`) ;
les 160 ms de `style.css:334` ajoutent un retard permanent au lieu de lisser quoi que ce soit.

---

**P0-6 · `user-scalable=no` : le zoom est interdit sur un site de peinture**
`index.html:5`

*Ce qu'on voit.* `<meta name="viewport" content="width=device-width, initial-scale=1.0,
maximum-scale=1.0, user-scalable=no">`.

*Pourquoi c'est un défaut.* WCAG 1.4.4 (niveau AA) : le texte doit pouvoir être agrandi à 200 %.
Sur un site dont le sujet est le détail d'une aquarelle, bloquer le pincement est une faute
d'autant plus visible que la fiche d'œuvre n'offre pas de zoom d'image (le pincement y est
simplement ignoré).

*Correctif.* `<meta name="viewport" content="width=device-width, initial-scale=1.0">`. Retirer
`maximum-scale` et `user-scalable`. Le canvas de scène a `touch-action: pan-y`
(`style.css:150`) : le pincement sur la scène ne cassera rien, et `#lightbox` a déjà son zoom
molette/boutons.

---

### 3.2 P1 — une semaine de travail

| # | Ce qu'on voit | Pourquoi c'est un défaut | Correctif concret | Réf. |
|---|---|---|---|---|
| P1-1 | `t += (targetT − t) × min(1, dt×7,5)` et `viewYaw += angDiff × min(1, dt×14)` | EMA dépendant du framerate ; sur un virage à 90°, vitesse angulaire initiale **1 260 °/s**, sans plafond : c'est le tournis. Et le *dwell* (arrêt devant chaque œuvre) est avalé par l'EMA : on ne sent pas la pose, on sent un ralenti. | `1 − Math.exp(−dt/0,22)` pour `t` + plafond 0,55·t/s ; `1 − Math.exp(−dt/0,30)` pour le cap + plafond **160 °/s**. Code complet §4.4. | `controls.ts:325`, `:334` |
| P1-2 | Voile de changement de salle `opacity:1` (`--bg` plein écran) | Flash de papier sur 340 ms : on ne comprend pas qu'on a changé de salle, on voit un blanc. Viole §2 (voiles ≤ 0,8). | `#veil.on { opacity: .8 }`, `240ms var(--e-inout)` dans les deux sens ; JS : snap à 240 ms, retour à 480 ms. | `style.css:1178-1189`, `ui.ts:450-456` |
| P1-3 | `#index-overlay`, `#lightbox`, `#end` : `display:none` ↔ visible | Les trois plus grandes surfaces du site coupent sec, alors que la fiche glisse en 480 ms. Incohérence de langage. | Fondu 240 ms sur l'overlay + `translateY(8px)` sur le contenu ; `.closing` puis `.hidden` après 240 ms (`setTimeout`). §4.4. | `style.css:801-809` (index), `:928-937` (lightbox), `:1014-1032` (fin) ; `ui.ts:372-376` |
| P1-4 | `#cursor-hint` : pastille de **58 px**, `background: rgba(250,247,242,.92)`, `scale(.55→1)` sur du texte | Un bouton plus gros que les flèches (36 px), opaque à 92 %, qui **masque l'œuvre qu'il désigne** ; §6 interdit explicitement `scale` sur du texte. | Supprimer. Garder `cursor: pointer` sur la toile (déjà piloté `main.ts:560-562`) et, si un signal est jugé nécessaire, un trait de 24 px. | `style.css:166-196`, `main.ts:560-572` |
| P1-5 | Huit tailles et dix interlettrages hors système | C'est la première cause du « bricolage » (§3 le dit lui-même). Chaque écart est petit, leur somme est visible. | Tableau de conversion complet §4.5 : 19→15, 28→24, clamp→24, 20(salle d'index)→24, 16→15, 15,5→15, 9→10, 11→12,5 ; interlettrages → 0,22 / −0,005 / 0 / 0,14 (wordmark seul). | `style.css:219, 715, 824, 858, 910, 1280, 1325, 1348` |
| P1-6 | `#index-overlay` : `aria-modal="true"`, `openIndex()` ne fait que retirer `.hidden` | Le focus reste sur le bouton « Index » derrière l'overlay : au clavier, on navigue dans une page invisible. Annonce un piège de focus qui n'existe pas. | `openIndex()` : `lastFocus = document.activeElement`, `indexClose.focus()`, `inert` sur `#app > :not(#index-overlay)` ; `Échap` restaure. | `ui.ts:372-374`, `index.html:117` |
| P1-7 | Le plan : 35 nœuds SVG cliquables, aucun focalisable, `<svg role="img">` | Pour l'AT, le plan est **une image** contenant 35 zones cliquables invisibles. C'est pourtant le seul endroit où l'on peut désigner une toile directement. | `aria-hidden="true"` sur le `<svg>`, 5 `<button>` HTML superposés (voir §4.1). | `minimap.ts:53-54`, `:129-148` |
| P1-8 | `.nav-link` = **28 px** de haut ; `#index-head .nav-btn` = **34 px** | Sous le plancher 36 (desktop) / 44 (mobile). « INDEX » est la seule porte vers l'index sur mobile. | `min-height: 44px; padding: 0 12px; display:inline-flex; align-items:center` ; close d'index 44×44 sur mobile, 36×36 desktop. | `style.css:555-569`, `:837-840` |
| P1-9 | Mode libre : `#btn-free{display:none}` **et** `main.ts:370` le masque si `pointer:fine` est faux | Double suppression : sur **toute** tablette et tout téléphone, le mode libre est inatteignable, alors que c'est le cœur du lieu (4 salles). | Desktop : garder `.nav-link` (c'est déjà un lien texte, pas une pilule) et **ne pas** le masquer par JS sur les tablettes. Mobile : un hint unique `--t2` « Glissez pour regarder autour », qui disparaît au premier geste — la forme que §7 demande. | `style.css:1368-1370`, `main.ts:368-372` |
| P1-10 | Cartel mobile : dégradé `0,9 → 0,985 → 1` sur 152 px | La plaque devient **opaque** : le parquet disparaît, le bas de l'écran est un bloc de papier. Et `#cap-room` y passe à **9 px / 0,16em** (deux planchers cassés). | Même plaque que desktop (0,94, 420 → pleine largeur moins 32), `#cap-room` à `--t1` 10 px / 0,22em. | `style.css:1329-1348` |
| P1-11 | Toast d'entrée : `max-width:420px` centré en `top:24` | Chevauche la barre de salles sous **1 636 px** de large (18 px à 1600, ~178 px à 1280) et reste 8 s. Sur un portable 13″, il masque la navigation au moment précis où on la découvre. | `#toast { top: 64px; left: var(--gutter); transform: translateY(-6px); text-align: left; max-width: min(46ch, 360px); background: rgba(250,247,242,.94); padding: 8px 12px }`. | `style.css:1192-1213`, `main.ts:334` |
| P1-12 | Écran de fin : `role="status"`, pas de titre, une vignette de la **dernière** œuvre | `DESIGN.md:202` promet « miniature 168 px, kicker `--t1`, **titre `--t5`**, deux commandes ». Il n'y a pas de titre, et la vignette est un choix arbitraire (la dernière du parcours). `role="status"` sur un conteneur à deux boutons est un rôle inadapté. | Ajouter `<h2 id="end-title">` en `--t5` (« Merci de votre visite »), remplacer `role="status"` par `role="dialog" aria-labelledby="end-title"`, et supprimer la vignette (ou la remplacer par le plan des 4 salles). | `index.html:145-157`, `ui.ts:430-441` |
| P1-13 | `#cartel` : `grid-template-columns: minmax(0,1fr) 232px auto`, `align-items:end` | Le plan n'est sur aucun axe : ni celui de la légende (colonne 1), ni celui de la nav (colonne 3). Il flotte au centre bas, à 41 % de vide interne. | Une seule plaque de légende + plan en `position:absolute; right:32; bottom:24` (voir §4.2), donc hors grille. | `style.css:337-345` |
| P1-14 | `#cap-title` / `#cap-meta` en `white-space:nowrap` + ellipsis | À 390 px la colonne du titre fait **238 px** : le plus long titre du catalogue (« Trois études de voiliers », 24 caractères) y occupe ~230 px à 20 px — **6 px de marge**, et aucun recours si ça dépasse (pas de tooltip, pas de retour à la ligne). Un titre légèrement plus long ou une police de repli est tronqué en silence. | `white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;` + `line-height: 1.1`. | `style.css:362-380` |
| P1-15 | Deux `h1` (`#intro-name`, `#cap-title`) et `#cap-title` change à chaque pas | La navigation par titres est inutilisable (le titre de niveau 1 change 15 fois), et la légende n'est pas annoncée (aucun `aria-live`). | `#cap-title` → `<p>` visuellement identique, `#panel-title` reste `h2` ; ajouter `aria-live="polite"` sur `#caption`. | `index.html:48`, `style.css:362` |
| P1-16 | `#panel-back` desktop : `padding:6px 2px` + 10 px → **27 px** de haut | Sous le plancher 36. C'est le bouton de sortie de la fiche. | `min-height: 36px; padding: 0 8px` (desktop), 44 px mobile (déjà fait `style.css:1382-1393`). | `style.css:650-656`, mobile `:1382-1393` |
| P1-17 | Cône de vision du plan : 28° sur 3,2 m = **10 px** de long à 3,3 px/m | La seule information « où je regarde » est illisible ; et le cône est rempli d'accent à 0,16, donc il ajoute une tache colorée au lieu d'une direction. | Cône sur **2,2 m** mais à `fill-opacity:.10`, et surtout **flèche de 8 × 11 px** (contre 5 aujourd'hui) : c'est la flèche qui porte l'information, pas le cône. | `minimap.ts:155-161` |

### 3.3 P2 — dette et finition

| # | Constat | Correctif | Réf. |
|---|---|---|---|
| P2-1 | **Bloc `#veil` + `#toast` dupliqué dans la media query `≤ 720`** : 12 lignes mortes, copier-coller. | Supprimer `style.css:1299-1312` ; ne garder que les deux déclarations utiles de `#toast` (`1314-1317`). | `style.css:1299-1317` |
| P2-2 | `.btn-primary` = aplat accent + `#fff` (7,79:1, donc lisible) mais §2 interdit « l'accent en fond de bouton large » et l'accent doit rester **unique par vue**. | `background: transparent; border: 1px solid var(--accent); color: var(--ink)` ; garder l'aplat pour une seule action du site (aucune aujourd'hui ne le mérite). | `style.css:783-790` |
| P2-3 | `#end-thumb` : 168 px + `padding:4px` + `border:1px` = un cadre dans un cadre ; §8 dit « sans rayon », il a un fond papier et une bordure. | `border: 0; padding: 0; background: none`. | `style.css:1049-1058` |
| P2-4 | Aperçus d'intro : **62 px** de haut, bordés, `padding:3px` → lisent comme des vignettes de navigateur. §8 dit 56 px, sans bordure. | `height: 56px; border: 0; padding: 0` — ou les supprimer (voir §5). | `style.css:1106-1112` |
| P2-5 | Filet de chargement : **200 px** au lieu des 240 px de §8, et `transition: width 240ms linear` sur une valeur écrite à chaque image (le filet « ment »). | `width: 240px` ; `#loader-fill { transition: width 160ms linear }` ou pas de transition. | `style.css:1114-1120` |
| P2-6 | `#index-head h2` en `clamp(26px,4vw,40px)` = une 4ᵉ échelle display. | `--t4` (24 px), et faire porter le compte d'œuvres par un label `--t1` (« 15 ŒUVRES · 4 SALLES »). | `style.css:822-828` |
| P2-7 | `.index-room h3` à 20 px alors que §8 dit `--t4` italique accent. | `font-size: var(--t4)`. | `style.css:854-861` |
| P2-8 | `.index-card-title` à 16 px : valeur hors échelle. | `font-size: var(--t3)` (15 px) + `font-weight:600` — et **inscrire cette marche dans `DESIGN.md`** (le système n'a pas de taille de titre de carte). | `style.css:908-914` |
| P2-9 | `#lightbox` : fond `rgba(22,24,28,.97)` au lieu de `#181a1e` (§8) ; pas d'entrée animée. | `background:#181a1e` + fondu 240 ms + `translateY(8px)` sur `figure`. | `style.css:928-939` |
| P2-10 | `#app::before` : vignettage radial à 5 % sur toute la scène. | Supprimer : la 3D a déjà son vignettage de post-traitement, celui-ci double la charge et assombrit les coins où se trouvent la marque et la nav. | `style.css:135-143` |
| P2-11 | `:focus-visible` à `outline-offset:3px` alors que §9 dit 2 px. | `2px`. | `style.css:90-93` |
| P2-12 | Le loader affiche « Chargement de la galerie… **45 %** ». | Un filet de 1 px suffit ; le pourcentage n'a aucune valeur d'usage (le visiteur ne peut rien en faire). | `ui.ts:443-449` |
| P2-13 | `#loader-text` / `#intro .hint` / `#nogl` : trois textes `--muted` sur `--bg`, conformes (5,03:1). Mention pour mémoire : c'est le seul endroit du site où `--muted` est correct. | — | `style.css:1126-1129`, `:1153-1158`, `:1161-1172` |
| P2-14 | `#intro-name` : 88 px à 1600 mais **casse en deux lignes** sous 720 px (mesuré capture 6 : « ERIC » / « HOUVENAGEL ») et `margin-left:0.14em` compense l'interlettrage à la main. | Soit assumer deux lignes en les composant (`<span>` par mot + `text-align:center`), soit `--t5` avec un minimum plus bas sur mobile (`clamp(30px, 6.4vw, 88px)`). | `style.css:1082-1089` |
| P2-15 | `.mm-halo` (2,6 px de papier) et `.mm-stop-halo` (3,6 px) restent dessinés sur mobile alors que le plan y est illisible. | Disparaît avec le retrait du plan mobile (§4.1). | `style.css:435-448`, `:474-479` |
| P2-16 | Toast par défaut **6 000 ms**, 9 000 ms pour l'aide du mode libre. | 4 000 ms maximum ; l'aide du mode libre doit être un bloc persistant refermable, pas un toast de 9 s. | `ui.ts:316`, `main.ts:321` |
| P2-17 | `#nav` porte `padding-bottom: 1px` : les flèches sont 1 px plus haut que la ligne de base du titre. | `align-items: center` sur la plaque (voir §4.2) et `padding-bottom:0`. | `style.css:529` |
| P2-18 | `navTarget` avec un timeout de **1 600 ms** (`main.ts:231`) : deux appuis rapides sur « suivante » peuvent annuler le second. | Remplacer par un compteur monotone (ou un `AbortController`) au lieu d'une égalité de valeur. | `main.ts:229-234` |

---

## 4. Spécifications de refonte (prêtes à implémenter)

### 4.1 Mini-plan

**Principe.** Le plan est un **document**, pas une commande : il a donc droit au papier (comme la
fiche et l'index), mais il perd tout ce qui n'est pas de l'information : pas de cible de 12 px,
pas de `min-width` mensonger, pas de numéros à 8,6 px. Les **arrêts ne sont pas cliquables** —
mesure à l'appui : à 3,6 px/m, deux arrêts voisins sont à 3,5 px l'un de l'autre ; aucune cible
tactile ou souris ne peut y tenir sans recouvrir sa voisine (c'est déjà le défaut des `.mm-hit`
de 12 px). Les 15 arrêts deviennent **la carte des œuvres** ; l'accès à une œuvre passe par la
scène, l'index, et les flèches.

**Géométrie.**

| Élément | Valeur | Calcul |
|---|---|---|
| Bâti | 38,4 × 38,4 m (`x,z ∈ [−19,2 ; 19,2]`) | sas 10,4² + 4 salles 10,4 × 14 |
| `viewBox` | 40 × 40 unités (bornes + 0,8 m de marge) | conservé, `minimap.ts:40,60` |
| Plaque ≥ 721 px | **156 × 156 px**, `padding: 6px` | intérieur 144 → **3,6 px/m** (une salle = 37 × 50 px) |
| Mobile ≤ 720 | **aucun plan** ; 5 pastilles de 44 px + ligne de salle | libère 96 × 84 px en zone pouce |
| Feuille « Plan » (P2, optionnel) | 320 × 320 px en plein écran | 7,8 px/m : seul palier où une toile fait 8 px |

```css
#minimap {
  width: 156px; height: 156px; padding: 6px;
  background: var(--paper);            /* document, pas commande */
  border: 1px solid var(--line);
  border-radius: 0;
  box-shadow: none;
}
@media (max-width: 720px) { #minimap { display: none; } }
```

**Épaisseurs et couleurs (avec ratios mesurés sur `--paper` `#fffdf9`).**

| Couche | Valeur | Ratio | Rôle |
|---|---|---|---|
| Halo des murs | `stroke: var(--paper)`, **3 px**, `non-scaling-stroke` | — | lisibilité sur le parquet, conservé |
| Murs (salles inactives) | `#4a453d`, **1,25 px** | **9,35:1** | le plan se lit |
| Murs (salle active) | `var(--accent)`, **1,75 px** | **7,7:1** | un seul mur accentué |
| Remplissage salle active | `rgba(51,86,110,.10)` | — | surface, pas bord |
| Remplissage au survol | `rgba(32,36,42,.045)` | — | prévisualisation |
| Remplissage au repos | `none` | — | **plus de `2,8 %`** : c'étaient des taches |
| Numéros inactifs | `--muted`, Inter **500**, **10 px réels** | **5,3:1** | tabular-nums |
| Numéro actif | `--accent`, **600** | 7,7:1 | une seule marche de graisse |
| Arrêts (15) | `rgba(32,36,42,.55)`, **2 px**, largeur réelle | **3,7:1** (objet graphique ≥ 3:1) | carte des œuvres |
| Arrêt courant | `var(--accent)`, **3 px** + halo papier 3 px | 7,7:1 | un seul mis en avant |
| Caméra | flèche accent **8 × 11 px** + cône 28° / 2,2 m à `.10` | 7,7:1 | la direction |

**Traitement des 15 arrêts — décision explicite.**

- **Non cliquables.** Aucune `<line class="mm-hit">`, aucun `<title>`, `pointer-events: none`,
  `aria-hidden="true"`. Raison mesurée : les centres des arrêts sont à 3,2–5,0 px ; une cible
  utilisable (≥ 24 px) recouvrirait 4 à 7 arrêts. Le clic direct sur une œuvre reste disponible
  dans la scène (raycast), dans l'index et dans les flèches.
- **Largeur réelle, sans minimum.** `relayout()` perd sa boucle de `minLen` (`minimap.ts:189-191`) :
  une aquarelle de 25 cm fait 0,9 px → trait de 1 px (`stroke-linecap: butt`). C'est *juste* :
  le plan ne ment plus sur les largeurs, et la lecture « densité de toiles par mur » apparaît.
- **Plus aucun recouvrement** : à 3,6 px/m les centres sont à 3,5–5,4 px pour des traits de 2 px,
  soit un blanc de 1,5 à 3,4 px entre deux toiles voisines. C'est ce qui rend les 15 arrêts lisibles
  là où les traits de 7 px les faisaient fusionner.

**Numéros à taille réelle.** Le `font-size` d'un `<text>` SVG est en unités du `viewBox` (des
mètres) : `2.6` donne 8,6 px à 3,3 px/m et 5,2 px en tablette. Dans `relayout()`, après le calcul
de `scale`, poser la taille en fonction de l'échelle :

```ts
// minimap.ts — 1) déclarer `private readonly nums: SVGTextElement[] = [];` et y pousser
//    chaque <text> à sa création (boucle layout.rooms, avant `g.appendChild(n)`).
// 2) dans relayout(), après `const scale = ...` :
const numPx = 10;                       // --t1
const numSize = (numPx / scale).toFixed(3);   // en unités du viewBox
for (const n of this.nums) n.setAttribute('font-size', numSize);
```

**Hiérarchie attendue (du plus fort au plus faible).** 1) le mur accentué de la salle courante ;
2) la flèche caméra (seule forme pleine) ; 3) les 15 arrêts ; 4) les numéros. Aujourd'hui les
quatre niveaux sont au même contraste — c'est le défaut central du composant.

**Interactions.**
- **Survol d'une salle** : remplissage `rgba(32,36,42,.045)`, `cursor: pointer`, et **la ligne de
  salle du cartel se met à jour en prévisualisation** : `PAYSAGES · 4 ŒUVRES` en accent. On sait
  où l'on va avant de cliquer. (Retour à l'état courant au `mouseleave`.)
- **Clic** : `goToZone(zi)` — déjà câblé (`main.ts:365`), garde le voile + `snapToT`.
- **Clavier** : le `<svg>` passe en `aria-hidden="true"` ; **5 `<button>` HTML** sont superposés
  en absolu (un par salle, `left/top/width/height` en % calculés depuis `layout.rooms[].rect`,
  2 lignes de TS), avec `aria-label="Salle 2 — Paysages (4 œuvres)"` et
  `aria-current="true"` sur la salle courante. `:focus-visible` hérite de l'outline global
  (`2px accent`). Pourquoi des boutons plutôt que des `<rect tabindex="0">` : Entrée/Espace,
  nom accessible et anneau de focus sont gratuits et fiables sur tous les moteurs.
- **Aucune animation** sur le plan : il se met à jour, il ne bouge pas (§6 : rien en boucle).

**Mobile.** Pas de plan. La position se lit dans `#cap-room` (`SALLE 2/4 · PAYSAGES`, 10 px /
0,22em / accent) et se change avec les 5 pastilles de 44 px. Si un plan est jugé indispensable,
c'est un **bouton** de 44 × 44 dans la plaque de légende qui ouvre la feuille 320 × 320 — jamais
un plan de 96 px posé dans la zone du pouce.

### 4.2 Barre de salles et indicateur de position

**État actuel : 4 indicateurs** — `#cap-room` (`main.ts:625-631`), la pastille active
(`ui.ts:307-313`), le plan (`minimap.ts:207-215`), et le nom peint sur le mur (`scene.ts:799`).
`DESIGN.md:166` en autorise **un**.

**Décision : un seul indicateur permanent, le texte ; le plan *agit*, il n'annonce pas.**

| Palier | Ce qu'on garde | Ce qu'on supprime | Cible |
|---|---|---|---|
| Desktop et tablette ≥ 721 | Ligne `SALLE 2/4 · PAYSAGES` dans la plaque de légende (10 px / 0,22em / accent) + plan 156² | `#rooms-bar` entière (5 pilules), l'état `.active` de la pastille | plan : 37 × 50 px par salle (sas 37 × 37), au-dessus du plancher 36 ; texte : non cliquable |
| Mobile ≤ 720 | **5 pastilles de 44 × 44** (maison + 1–4) + ligne de salle | le plan (96 × 84), les noms de salle dans les pastilles | 44 × 44, gap 6, `right:16; top:44` |

**Desktop — la barre disparaît, remplacée par la ligne de légende** (déjà présente, il suffit de
ne plus la doubler) :

```css
#rooms-bar { display: none; }              /* défaut ; réactivée sous 720 px */
#cap-room  {                              /* inchangé, mais seul porteur de la position */
  font-size: var(--t1); font-weight: 500; letter-spacing: .22em;
  text-transform: uppercase; color: var(--accent);
}
```

**Mobile — 5 pastilles rondes** (hauteur = largeur, donc §5 autorise le cercle ; c'est le même
objet que les flèches) :

```css
@media (max-width: 720px) {
  #rooms-bar { display: flex; top: 44px; right: 16px; gap: 6px; }
  .room-chip {
    width: 44px; height: 44px; min-width: 44px; padding: 0;
    border: 1px solid rgba(32,36,42,.28); border-radius: var(--r-round);
    background: rgba(250,247,242,.88);      /* disque #ece8e2 → encre 12,8:1 */
    color: var(--ink); font-size: var(--t2); letter-spacing: .02em;
  }
  .room-chip .room-name { display: none; }
  .room-chip .room-num  { display: inline; font-variant-numeric: tabular-nums; }
  .room-chip.active { border-color: var(--accent); color: var(--accent); background: rgba(250,247,242,.96); }
}
```

Pourquoi garder la pastille « maison » : `#brand` est en `pointer-events:none` (`style.css:212`)
et n'est pas un lien — c'est le **seul** retour à l'entrée. Pourquoi 5 × 44 + 4 × 6 = 244 px tient
à 390 px : 390 − 32 = 358 px disponibles, la rangée en occupe 244 sur sa propre ligne (`top:44`,
sous le nom qui est seul à `top:16`).

### 4.3 Contraste du chrome sur la scène

**Méthode retenue : la plaque de légende, pas le voile.** Un dégradé qui monte à 0,94 sur 190 px
est une surface de 304 000 px² à L 0,71–0,84 : c'est lui qui inverse le principe 1, pas les
quelques pixels de texte. Une plaque de **420 × 158 px** à 0,94 rend le texte *plus* lisible
(fond quasi uniforme) tout en supprimant 78 % de la lumière du cartel, 80 % avec la barre.

```css
#cartel {
  position: absolute; left: var(--gutter); bottom: var(--s5);
  right: auto; width: 420px; padding: var(--s4);
  background: rgba(250, 247, 242, 0.94);   /* plus de dégradé, plus de plein largeur */
  border-radius: 0; box-shadow: none;
}
@media (max-width: 720px) { #cartel { width: calc(100vw - 32px); left: 16px; bottom: 12px; } }
```

**Table des couples texte/fond — mesuré aujourd'hui, cible après refonte.**

| Élément | Aujourd'hui (mesuré) | Cible | Méthode |
|---|---|---|---|
| Marque `#brand-name` (19 px/600) | encre `#20242a` sur mur `#847e70` = **3,86:1** | **3,86:1** (conforme en grand texte ≥ 3:1) | ne rien changer, sinon `text-shadow: 0 1px 0 rgba(250,247,242,.7)` pour la netteté |
| `#brand-sub` (10 px) | `--muted` sur mur = **1,33:1** | **supprimé** | doublon de l'intro, du mur du sas et de l'écran de fin |
| Pastille de salle (10 px) | `--muted` sur `#e2ddd7` = **3,98:1** | desktop : supprimée ; mobile : encre sur disque `.88` = **12,8:1** | suppression + disque papier |
| `SALLE k/N` `#cap-room` (10 px) | accent sur `#d0cbc2` = **4,82:1** | accent sur plaque `.94` = **6,9:1** | plaque |
| Titre `#cap-title` (24 px) | encre sur `#e1ddd5` = **11,5:1** | **13,7:1** | plaque |
| Méta `#cap-meta` (12,5 px) | `--muted` sur `#e7e3dc` = **4,20:1** | **4,7:1** (juste au-dessus) | plaque |
| Liens `INDEX` (10 px) | encre sur mur = **3,86:1** | encre sur plaque = **13,7:1** | les liens entrent **dans** la plaque |
| Flèches (glyphe 1,25 px) | encre sur disque `.72` = **11,0:1** | encre sur plaque = **13,7:1** | plus de disque : `background:none` |
| Toast (12,5 px) | encre sur mur = **3,86:1** | encre sur `.94` = **14:1** | plaque + `top:64; left:32` |
| Fiche : titre 24 / méta 12,5 / corps 15 | encre **15,3:1** / muted **5,3:1** / encre **15,3:1** sur `--paper` | inchangé | `--paper` est un document : c'est conforme |
| Lightbox : légende | `#e8e4da` sur `#171a1e` = **13,8:1** ; méta **6,9:1** | inchangé | — |

**Règle de méthode à inscrire dans `DESIGN.md` §9.** « Le chrome de scène n'a pas de fond ; s'il
doit en avoir un, il est **compact** (≤ 70 000 px²), **opaque à ≥ 0,94** et **posé sur le sol**.
Le dégradé plein largeur est interdit : à 0,94 il est une surface, à 0,42 il ne protège rien. »

**Si le budget ne permet pas la plaque** (variante minimale, à éviter) : garder le dégradé mais
`rgba(250,247,242,.96) 0 55%, transparent 100%`, et changer `--muted` en `#625d54` (mesuré :
**5,1:1** sur le cartel actuel). Moins bon marché en cohérence : `--muted` sert aussi sur
`--paper` (5,3 → 6,4:1), donc tout le site change de gris.

### 4.4 Motion

**Un seul jeu de durées et de courbes** (déjà dans `:root`, `style.css:41-46`), et l'on s'y tient :

| Token | Valeur | Usage fermé |
|---|---|---|
| `--d-fast` | 160 ms | survol, couleur de filet, focus |
| `--d-ui` | 240 ms | apparition d'un amas, fondu d'overlay (index, lightbox), voile de salle |
| `--d-panel` | 480 ms | fiche, écran de fin, ouverture d'index |
| `--d-cam` | 700 ms | trajet caméra « focus » (déjà `controls.ts:11`) |
| `--e-out` | `cubic-bezier(.22,1,.36,1)` | toutes les entrées |
| `--e-inout` | `cubic-bezier(.65,0,.35,1)` | toutes les sorties |

À supprimer : 700 ms de fondu d'amas, délais 120/180/260, 460 ms d'intro, 340/170 ms de voile,
1 600 ms de `navTarget`, 6 000/8 000/9 000 ms de toast.

**Cascade d'entrée** — 240 ms + 60 ms de décalage (§6), au lieu de 700 + 120/180/260 :

```css
#brand, #cartel, #minimap { opacity: 0; transition: opacity var(--d-ui) var(--e-out); }
#app.ready #brand   { opacity: 1; }
#app.ready #cartel  { opacity: 1; transition-delay: 60ms; }
#app.ready #minimap { opacity: 1; transition-delay: 120ms; }
```

**Correction de l'EMA de la caméra guidée** (`controls.ts:320-336`). Trois défauts à traiter :
dépendance au framerate, absence de plafond de vitesse, et le *dwell* avalé.

```ts
// controls.update(), branche 'guided'
if (this.reduced) {
  this.t = this.targetT;
} else {
  // 1) lissage exponentiel indépendant du framerate (constante de temps 220 ms)
  const kT = 1 - Math.exp(-dt / 0.22);
  let dT = (this.targetT - this.t) * kT;
  // 2) plafond : 55 % du parcours par seconde — un scroll brutal ne devient plus un saut
  const capT = 0.55 * dt;
  this.t = clamp(this.t + clamp(dT, -capT, capT), 0, 1);
}

const u = this.reduced ? this.t : this.dwell(this.t);
const pose = this.layout.at(u);
this.pos.set(pose.x, EYE_Y, pose.z);          // la position suit le tracé, jamais d'EMA
this.camera.position.copy(this.pos);

// 3) cap : lissage 300 ms + plafond 160 °/s (un virage de 90° prend 0,56 s)
const kYaw = 1 - Math.exp(-dt / 0.30);
let dYaw = angDiff(this.viewYaw, pose.yaw) * kYaw;
const capYaw = 2.79 * dt;                     // 2.79 rad/s = 160 °/s
this.viewYaw += clamp(dYaw, -capYaw, capYaw);
```

Pourquoi **160 °/s** et pas 110 : un virage de porte fait 90°, soit 0,56 s — juste sous le
`--d-cam` de 700 ms. À 110 °/s il prendrait 0,82 s et la caméra arriverait en retard sur le
tracé, ce qui se voit plus que la vitesse. Pourquoi **0,22 s** pour `t` : le *dwell* occupe 8 %
de l'écart entre deux œuvres (`layout.ts:914`, `DWELL_HALF`), soit ~0,015 en `t` ; une constante
de 220 ms laisse la pose se sentir (≈ 0,9 s pour se stabiliser) sans transformer le scroll en
retard.

**Le dwell est conservé** : c'est la meilleure idée du parcours. Il faut juste que l'EMA ne le
mange plus, et que les paliers soient **sensibles** : ajouter un `hold` là où `dwell(t)` est
constant (dérivée nulle) n'est pas nécessaire — la courbe le fait déjà (`smooth()` sur les
intervalles, `layout.ts:930-941`).

**Voile de changement de salle** (`style.css:1178-1189`, `ui.ts:450-456`) :

```css
#veil { background: var(--bg); opacity: 0; transition: opacity var(--d-ui) var(--e-inout); }
#veil.on { opacity: .8; }        /* §2 : jamais plus */
```

```ts
veil(during) {
  const v = $('veil');
  v.classList.add('on');
  setTimeout(() => { during(); setTimeout(() => v.classList.remove('on'), 240); }, 240);
}
```

Total 480 ms, deux fois 240 ms, opacité 0,8. On voit encore le lieu derrière le voile (c'est le
but : un fondu, pas un écran blanc), et le saut se produit au maximum du voile.

**Transitions manquantes** (index, lightbox, fin) — un seul helper suffit :

```css
#index-overlay, #lightbox {
  opacity: 1; transition: opacity var(--d-ui) var(--e-out);
}
#index-overlay.closing, #lightbox.closing { opacity: 0; }
#lightbox figure { transition: transform var(--d-ui) var(--e-out); }
#lightbox.closing figure { transform: translateY(8px); }

#end-inner {
  opacity: 0; transform: translateY(8px);
  transition: opacity var(--d-panel) var(--e-out), transform var(--d-panel) var(--e-out);
}
#end:not(.hidden) #end-inner { opacity: 1; transform: none; }
```

```ts
// ui.ts — fermeture animée, une seule fois par overlay
function fadeOut(el: HTMLElement): void {
  el.classList.add('closing');
  setTimeout(() => { el.classList.add('hidden'); el.classList.remove('closing'); }, 240);
}
// closeIndex() → fadeOut(indexOverlay) ; closeLightbox() → fadeOut(lightbox)
```

L'ouverture n'a besoin d'aucun JS : `display` revient, `opacity` part de 1 dans le nouveau
contexte de rendu, et le `translateY` de `#end-inner` s'anime de lui-même. Pour l'index et la
lightbox, ajouter `opacity:0 → 1` à l'ouverture demande soit `@starting-style` (Chrome 117+,
Safari 17.4+), soit la même mécanique `.showing` / `requestAnimationFrame` — `@starting-style`
est la voie courte et suffisante pour ce site.

**Une seule durée pour le survol** : les `.mm-room-fill` et `.mm-stop` utilisent `160ms ease`
(`style.css:419, 488`) → `var(--d-fast) var(--e-out)`. Aucun survol ne déplace quoi que ce soit
(§6) : le `scale(1.015)` des cartes d'index (`style.css:905-907`) est à supprimer, il déplace une
image.

### 4.5 Typographie — table de conversion

| Aujourd'hui | Ligne | Remplacer par | Effet |
|---|---|---|---|
| `#brand-name` 19 px | `219` | `--t3` 15 px, Fraunces 600, `-0.005em` | −1 valeur |
| `#panel-title` 28 px | `715` | `--t4` 24 px | −1 |
| `#index-head h2` `clamp(26,4vw,40)` | `824` | `--t4` 24 px | −2 (−1 clamp) |
| `.index-room h3` 20 px | `858` | `--t4` 24 px italique accent (§8) | −1 |
| `.index-card-title` 16 px | `910` | `--t3` 15 px / 600 (à inscrire dans `DESIGN.md`) | −1 |
| `#brand-name` mobile 15,5 px | `1280` | `--t3` 15 px | −1 |
| `#cap-room` mobile 9 px | `1325` | `--t1` 10 px + `letter-spacing:.22em` | −1, +1 plancher respecté |
| `#cap-meta` mobile 11 px | `1348` | `--t2` 12,5 px (tient dans 238 px) | −1 |
| `#cap-title` mobile 20 px | `1345` | **garder**, mais en faire un token `--t4-m` documenté (§7 du DESIGN l'exige déjà) | 0, fin de l'ambiguïté |

Interlettrages : `0.005 / 0.02 / 0.14 / 0.16 / 0.2 / 0.22 / 0.3 / −0.004 / −0.005 / −0.01` →
**`0.22em`** (capitales), **`−0.005em`** (serif display), **`0`** (corps), plus **`0.14em`**
réservé au wordmark `--t5` et **écrit comme exception** dans `DESIGN.md:85` (le document se
contredit aujourd'hui : il impose +0,22em aux capitales et +0,14em au wordmark).

Deux corrections de système, à faire dans `DESIGN.md` en même temps que le code :
1. §7 annonce une méta mobile de **10,5 px** — taille qui n'existe dans aucune des cinq marches.
   La remplacer par `--t2` 12,5.
2. §3 interdit plus de 3 interlettrages puis en autorise un 4ᵉ pour le wordmark. Trancher et
   l'écrire.

---

## 5. Ce qu'il faut supprimer

| # | Objet | Raison (5 mots) |
|---|---|---|
| 1 | `#rooms-bar` en desktop et tablette (`style.css:245-294`, `index.html:39`) | redondante avec légende et plan |
| 2 | Les 15 `.mm-hit` du plan (`minimap.ts:141-148`) | cibles de 12 px qui se chevauchent |
| 3 | Le plan sous 720 px (`style.css:1350-1360`) | 2 px/m : une tache |
| 4 | `#brand-sub` et son `::before` (`index.html:35`, `style.css:224-239`) | 1,33:1, trois fois redondant |
| 5 | `#cursor-hint` (`index.html:30`, `style.css:166-196`) | masque l'œuvre qu'elle annonce |
| 6 | Les fonds papier de `.nav-btn` et `.room-chip` | surface pleine, principe 1 |
| 7 | L'aplat accent de `.btn-primary` (`style.css:783-788`) | accent = position, pas action |
| 8 | `#cartel-progress` dans le cartel (`index.html:43`) | filet déguisé en décoration |
| 9 | Le bloc `#veil` dupliqué (`style.css:1299-1312`) | copier-coller mort, 12 lignes |
| 10 | `#app::before`, le vignettage 5 % (`style.css:135-143`) | double le vignettage de la 3D |
| 11 | Le pourcentage du loader (`ui.ts:443-449`) | compteur sans valeur d'usage |
| 12 | Les 3 aperçus **bordés** de 62 px de l'intro (`style.css:1106-1112`) | vignettes de navigateur, pas d'œuvres |
| 13 | La vignette de la dernière œuvre sur `#end` | choisie arbitrairement, hors sujet |
| 14 | `role="status"` sur `#end` (`index.html:145`) | rôle inadapté à deux boutons |
| 15 | Le second `h1` (`#cap-title`, `index.html:48`) | deux h1, titres illisibles |
| 16 | `user-scalable=no` (`index.html:5`) | zoom interdit sur des toiles |
| 17 | `.btn-primary` : `flex:1` dans la rangée d'actions | deux actions de poids égal, visuellement |

---

## 6. Ordre d'implémentation

Du plus rentable au moins rentable. « Gain » = effet estimé sur la **note UI/UX** (3,5 → ~7,6 en
cumulé). Attention : un site complet restera plafonné par le rendu 3D, noté séparément dans
`visuel-3d.md` (1,5 à 4/10 par axe au moment de ses captures).

| # | Chantier | Fichiers | Gain | Pourquoi en premier |
|---|---|---|---|---|
| **1** | **Plaque de légende + chrome sans papier.** `#cartel` en plaque 420 × 158 à 0,94 ; `background:none` sur `.nav-btn`, `.room-chip`, `#cursor-hint` ; les liens et les flèches entrent dans la plaque ; `#brand-sub` supprimé. | `style.css` (`299-320`, `532-543`, `555-569`, `224-239`), `index.html` (`33-66`) | **+1,0** | Un seul chantier règle P0-1 et P0-4, fait passer 3 contrastes de « échoue » à « passe », et supprime 80 % de la lumière du chrome. C'est 60 % de la sensation « pro ». |
| **2** | **Plan : plaque 156², arrêts non cliquables, numéros à 10 px réels, 5 boutons clavier.** | `minimap.ts` (`141-148`, `181-198`, `207-215`), `style.css` (`389-503`, `1350-1360`) | **+0,6** | Le composant le plus cassé du site (41 % de vide, 1,7:1, 5 recouvrements) et le seul qui puisse porter la navigation sans barre. |
| **3** | **Barre de salles : desktop 0, mobile 5 × 44.** Suppression de `#rooms-bar` ≥ 721, pastilles 44 px rondes en mobile, `#cap-room` seul indicateur. | `style.css` (`245-294`, `1288-1298`), `ui.ts` (`276-310`) | **+0,5** | Enlève 3 interdits de `DESIGN.md` (rayon, surface, amas) et 30 % de la largeur du haut. Dépend du 2 pour la navigation desktop. |
| **4** | **Motion : EMA → exponentielle plafonnée, voile 0,8 / 240 ms, transitions index + lightbox + fin.** | `controls.ts` (`320-336`), `style.css` (`1178-1189`, `801-809`, `928-937`, `1014-1032`, `589-601`), `ui.ts` (`372-376`, `450-456`) | **+0,5** | Le « tournis » et les trois coupes sèches sont les deux défauts qu'un jury remarque en 10 secondes. |
| **5** | **Accessibilité de base : viewport, focus de l'index, `aria-live`, h1 unique, cibles 28 → 44.** | `index.html` (`5`, `48`, `117`), `ui.ts` (`372-374`), `style.css` (`555-569`, `650-656`, `837-840`) | **+0,4** | Sort le site du niveau « non conforme AA » ; aucune décision de design requise. |
| **6** | **Typographie : 8 hors-échelle → 0, 10 interlettrages → 4, méta mobile à 12,5.** | `style.css` (`219`, `715`, `824`, `858`, `910`, `1280`, `1325`, `1348`), `DESIGN.md` (§3, §7) | **+0,3** | C'est la « sensation de bricolage » nommée par le premier rapport ; mécanique, sans risque. |
| **7** | **Mobile : plan retiré, mode libre annoncé, cartel pleine largeur, titre sur 2 lignes.** | `style.css` (`1329-1376`, `362-380`), `main.ts` (`368-372`), `ui.ts` (`471-475`) | **+0,3** | 18 % du chrome en moins, la seule fonction « explorer » redevient découvrable. |
| **8** | **Écran de fin : titre `--t5`, `role="dialog"`, plus de vignette ; et fin du `display:none` sec.** | `index.html` (`145-157`), `style.css` (`1014-1060`), `ui.ts` (`430-441`) | **+0,2** | Dernière impression : aujourd'hui c'est un bandeau de boutons sans titre. |
| **9** | **Nettoyage : bloc `#veil` dupliqué, `#cartel-progress` en haut de fenêtre, `.btn-primary` en filet, toast déplacé, `navTarget`.** | `style.css` (`325-335`, `783-790`, `1192-1213`, `1299-1317`), `main.ts` (`229-234`, `334`) | **+0,2** | Zéro risque, mais zéro effet seul : à faire après les 8 autres. |
| **10** | **Plan « feuille » 320² en mobile (optionnel) + fiche de visite (durée, 15 œuvres, 4 salles).** | nouveau composant, `index.html`, `works.json` | **+0,2** | Ce qui manque pour être *crédible* et pas seulement propre : une notice, un commissariat, une échelle. À ne pas commencer avant le 1. |

**Definition of done d'un chantier** : capture 1600×1000 à `t=0.10`, `t=0.45`, `t=0.995` et une
capture 500×900 ; les cinq contrastes du §4.3 re-mesurés sur ces captures ; le plan relu à 156 px
en desktop et en tablette ; `Tab` qui traverse les 5 salles du plan puis les flèches, dans cet ordre.

---

## 7. Résumé en cinq lignes

1. **Note UI/UX : 3,5/10**, pas SOTD. Le rendu 3D est noté à part (`visuel-3d.md`, 1,5–4/10 par
   axe) : les deux rapports convergent, le problème n'est pas « la 3D ou l'UI » mais l'ensemble.
2. **Problème central** : le chrome en papier est 3,5 à 4× plus lumineux que le mur, ce qui inverse
   le principe n°1 de `DESIGN.md` et donne le premier regard à des pilules.
3. **Chantier n°1** : remplacer le cartel-dégradé par une **plaque de légende de 420 × 158 px**
   et retirer tout fond papier des commandes → +1,0 point à lui seul.
4. Ensuite : le **plan** (156 px, arrêts non cliquables, 10 px réels) puis la **barre de salles**
   supprimée en desktop, 5 pastilles de 44 px en mobile.
5. **Ce qui ne doit pas bouger** : la scène, Fraunces italique / Inter capitales, le focus de la
   fiche, `prefers-reduced-motion`, le `viewBox` en mètres, le LQIP.
