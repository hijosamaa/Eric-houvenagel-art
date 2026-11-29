# C4 + C5 — typographie et identité, chrome restant

Rapport de la sous-session `c4c5-typo-chrome` (branche `vibe/typography-identity-chrome`,
serveur `:5205`). Mesures faites au 29/11/2026, **après rebase sur `main`** (`c30e582`), par
Playwright sur l'état fusionné, en 1440 × 900 et 390 × 844, plus un contrôle 1600 × 1000 et
1024 × 768. Les scripts sont dans `.vibe/shotkit/` (`c4c5-audit.mjs`, `c4c5-labels.mjs`,
`c4c5-extra.mjs`), non versionnés.

---

## 1. Verdict en une ligne

Deux familles qui ne sont plus celles du gabarit (didone + mono de cartel), **cinq tailles
réellement tenues** (0 `font-size` en dur), deux rôles en capitales au lieu de huit, une entrée
qui montre une œuvre, **deux documents sur la même ligne de pied**, et un index dont les surfaces
sont dans le rapport exact des surfaces réelles (**0,1 % d'écart** contre 1 394 %).

---

## 2. C4.1–C4.2 — le choix typographique

### Le constat

Fraunces (serif « doux », italique comprise) + Inter, crème : c'est la signature exacte du
« tasteful minimal » que les deux rapports désignent (`overused-font: inter`,
`overused-font: fraunces`, `cream-palette`). Le problème n'était pas la palette — elle vient des
toiles, et il est interdit d'y toucher — mais **le couple de fontes** et son usage : capitales à
+0,22 em sur huit rôles, italique dans la légende *et* le nom de salle *et* l'œuvre en grand,
c'est-à-dire trois registres simultanés.

### La décision

| Famille | Rôle unique | Graisses | Fichiers latins |
|---|---|---|---|
| **Bodoni Moda** (didone à fort contraste) | les **noms propres** : artiste, titres d'œuvre, salles, titres d'écran | 400 et 500 (variable) | 1 |
| **IBM Plex Mono** | les **faits** : année, technique, dimensions, salle, compte, labels, commandes, corps | 400 et 500 | 2 |

Trois arguments, dans l'ordre où ils ont tranché.

1. **C'est la doctrine existante, avec les bonnes familles.** `DESIGN.md` §3 disait déjà « le serif
   porte les noms propres, l'inter porte les faits ». On garde la règle et on change les acteurs :
   un didone pour les noms (le contraste des pleins et des déliés est celui d'un cartel imprimé),
   une mono pour les faits (le registre des fiches de salle, des cimaises, des inventaires). Rien
   n'est réinventé, et le système n'a plus de rôle orphelin.
2. **Bodoni plutôt que Fraunces.** Fraunces est un serif à empattements adoucis, avec un axe
   optique qui *simule* l'impression ; Bodoni Moda est un didone franc, avec un axe optique réel
   (6–96) qui donne des déliés fins en display et un dessin plus solide en petit corps. Garder
   Fraunces « sur un seul usage » restait possible, mais laissait le marqueur `overused-font` en
   place pour un gain nul : le détecteur ne l'aurait pas levé.
3. **Aucun italique, nulle part.** C'est la partie « jamais l'italique + les capitales + le display
   ensemble ». L'italique coûtait un fichier de 65,7 Ko et faisait le troisième registre de la même
   vue. Il est supprimé de la légende, du nom de salle et de l'œuvre en grand : ces titres sont en
   romain 500.

### Ce que ça change à la charge

| | Avant | Après |
|---|---|---|
| Familles déclarées | 2 | 2 |
| `@font-face` latins utiles | 6 | 3 |
| **Poids woff2 latin réellement téléchargé** | **192,4 Ko** (79,6 + 65,7 + 47,1) | **74,1 Ko** (45,2 + 14,3 + 14,6) |
| `display=swap`, `preconnect` | oui | conservés |

La charge **baisse de 62 %** (mesure des `Content-Length` des `.woff2` latins des deux URL
Google Fonts, avec l'agent Chrome). Les autres sous-ensembles (cyrillique, grec…) restent déclarés
par Google mais ne sont jamais demandés par `unicode-range`.

### « 0 occurrence d'Inter »

```
$ grep -c '\bInter\b' src/style.css index.html
src/style.css:0
index.html:0
```

**Une réserve à connaître** : trois chaînes de fonte subsistent dans le rendu 3D, hors de mon
périmètre (`C2`) : `src/gallery/paintings.ts:89` et `:93` (cartels peints), `src/gallery/scene.ts:264`
(le nom peint sur le mur du sas). Elles demandent `Inter, system-ui, sans-serif` : Inter n'étant plus
chargée, elles retombent sur la sans du système. Le critère « CSS et HTML » est tenu ; **le
rendu 3D des cartels a perdu sa fonte** et doit passer en `IBM Plex Mono` par C2. À noter que le
nom peint du mur du sas est visible sur l'écran de fin (`ERIC HOUVENAGEL` en capitales espacées) :
c'est un troisième registre qui échappe encore au système, et c'est le seul.

---

## 3. C4.3 — les tailles : onze hors échelle → zéro

### Déclarations dans `src/style.css`

| | Avant | Après |
|---|---|---|
| `font-size` en dur | **13** déclarations / 11 valeurs distinctes (`2.6`, `8.5`, `10`, `11`, `15.5`, `16`, `19`, `20` ×2, `24` ×2, `28`, `clamp(26px,4vw,40px)`) | **0** |
| `font-size` par token | 23 | 27 |
| Valeurs distinctes mesurées à l'écran (desktop) | **12** (`2.6 / 8.5 / 10 / 12.5 / 15 / 16 / 19 / 20 / 24 / 28 / 40 / 88`) | **5** (`10 / 12.5 / 15 / 24 / 88`) |
| Valeurs distinctes mesurées (mobile) | **9** (`10 / 11 / 12.5 / 15 / 15.5 / 16 / 20 / 24 / 38`) | **5** (`10 / 12.5 / 15 / 20 / 38`) |

### Table de conversion appliquée (table §4.5 d'`ui-ux-final`, complétée)

| Rôle | Avant | Après | Token |
|---|---|---|---|
| `#brand-name` | 19 px (15,5 en mobile) | **15 px**, un seul token | `--t3` |
| `#panel-title` | 28 px (24 en mobile) | **24 px** (20 en mobile) | `--t4` |
| `#index-head h2` | `clamp(26px, 4vw, 40px)` | **24 px** | `--t4` |
| `.index-room h3` | 20 px italique | **24 px** romain accent | `--t4` |
| `.index-card-title` | 16 px | **15 px** | `--t3` |
| `#cap-title` | 24 px (20 en mobile) | **24 px** (20 en mobile) | `--t4` |
| `#cap-meta` | 12,5 px (11 en mobile) | **12,5 px**, un seul token | `--t2` |
| `#cap-room` | 10 px (9 en mobile) | **10 px** | `--t1` |
| `#cursor-hint span` | 8,5 px | **10 px** | `--t1` |
| `.mm-num` | `font-size: 2.6px` en CSS | **aucune déclaration** : `relayout()` pose `--t1` en unités de viewBox | `--t1` |
| `#intro-tagline` | 10 px, capitales 0,3 em | **12,5 px**, bas de casse | `--t2` |
| `#end-note` | 10 px, capitales 0,22 em | **12,5 px**, bas de casse | `--t2` |
| `#loader-text` / `#toast` / `.btn` / `.nav-link` | 12,5 px (dont caps) | **12,5 px** | `--t2` |

Deux points de méthode :

- **Le pas display n'est pas dédoublé.** Sous 720 px, `--t4` vaut 20 px : c'est la valeur du
  **même** token, pas une sixième marche. C'est ce qui remplace les `font-size: 20px` / `24px` en
  dur de la légende, de la fiche et de l'index.
- **Les deux marches demandées pour la suite existent et sont documentées** dans `DESIGN.md` §3 :
  **commandes = `--t2`** (12,5 px mono 500, cible 36/44 px) et **corps de texte = `--t3`**
  (15 px mono, interligne 1,62). Le bloc « L'artiste », le contact et le bouton « Réessayer »
  n'ont donc rien à inventer.
- Le `font-size: 2.6px` du plan **écrasait l'attribut posé par `relayout()`** (le CSS gagne sur un
  attribut de présentation SVG) : les numéros de salle faisaient 2,6 px à l'écran. Ils font
  maintenant 10 px réels, lus dans `--t1` (mesuré : 10,0 px à 1440).

### Capitales et interlettrages (C4.4)

| | Avant | Après |
|---|---|---|
| Règles `text-transform: uppercase` | **10** | **2** : label de salle (`#cap-room`), labels de méta (`#panel-meta dt`) |
| Interlettrages déclarés | **9** (`-0.01 / -0.005 / -0.004 / 0.005 / 0.02 / 0.14 / 0.2 / 0.22 / 0.3`) | **2** (`+0.22em` capitales, `-0.005em` didone) |
| Interlettrages distincts vus à l'écran (1440) | 5 | 2 (2,2 px et −0,12 px) |

Sont sortis des capitales : `.nav-link` (Index, Explorer librement), `#panel-back` (Galerie),
`#intro-name`, `#intro-tagline`, `#end-note`, `#btn-enter`, `#cursor-hint`, `.mm-num`, `.btn`.
Un lien de navigation est une **commande**, pas un label : mono 12,5 px en bas de casse.

### Contraste des labels à 10 px (mesuré, fond effectif composé)

| Label | Écran | Contraste |
|---|---|---|
| `#cap-room` (accent sur papier 0,94) | scène | **7,29 : 1** |
| `#panel-meta dt` ×4 (muted sur `--paper`) | fiche | **5,29 : 1** |
| `#cursor-hint span` (encre) | scène | 14,59 : 1 |
| `#cap-meta` — 12,5 px, n'est plus un label | scène | 5,03 : 1 |

Les cinq labels fonctionnels à 10 px relevés par `ui-ux-final` (B8) sont soit passés à 12,5 px,
soit supprimés. Les deux seuls rôles encore à 10 px passent AA avec de la marge.

---

## 4. C4.5 — l'entrée : une œuvre, pas un gabarit

**Décision : on garde une entrée, mais ce n'est plus une carte de visite centrée.** Le brief offrait
deux voies : « une œuvre pleine largeur, nom en une ligne » ou « supprimer l'intro ». J'ai pris la
première, et voici pourquoi.

- **Supprimer l'intro est un changement de comportement, pas de style.** `onEnter` de `main.ts`
  (hors périmètre) est ce qui arme le défilement (`controls.scrollEnabled = true`), remet le
  parcours à `t = 0` et déclenche le seul hint de navigation. Le porter sur le chargement
  reviendrait à entrer sans consentement et à casser le branchement de C0 sur l'erreur de
  chargement (« Réessayer » vit dans le même bloc). Le gain visuel aurait coûté une régression
  fonctionnelle : non.
- **Une œuvre pleine largeur est le seul contenu qui ne soit pas un gabarit.** L'entrée précédente
  empilait sept objets centrés (nom, sous-titre, trio, filet, texte, bouton, aide) dont deux
  disaient la même chose. La nouvelle en pose quatre, **tous sur la gouttière de gauche** : l'œuvre
  (bandeau pleine largeur, `object-fit: contain`, jamais rognée), le nom en didone `--t5` **sur une
  ligne** aux deux formats, le fait « Huile et aquarelle » en mono, le filet de chargement de
  240 px, une commande.

Ce qui a disparu : le trio de vignettes bordées de 62 px, le sous-titre en capitales à 0,3 em, le
paragraphe d'aide, le pourcentage du loader (« 45 % » n'a aucune valeur d'usage), l'aplat d'encre au
survol du bouton (seul bouton sombre du site, contre le principe n°1) et la casse du nom sur deux
lignes en mobile.

Mesure : **1 décision** sur l'écran d'entrée (le bouton), contre 1 avant (mais 7 objets).
L'œuvre affichée est la première du catalogue, en 1200 px de large (`sizes` corrigé : `main.ts`
annonçait 96 px, valeur de l'ancien trio, et le navigateur ne téléchargeait que la vignette de
480 px).

---

## 5. C5.6 — les deux documents : mesures d'axes

Les deux documents sont conservés (arbitrage A4). Le plan ne se bat plus avec la légende.

| Mesure | Avant | Après |
|---|---|---|
| Plaque — boîte | 420 × 153, fond `rgba(250,247,242,.94)`, sans filet | **420 × 156**, même fond |
| Plan — boîte | 156 × 156, fond **`--paper` opaque**, **filet 1 px** | **156 × 156**, fond `rgba(250,247,242,.94)`, **sans filet** |
| Bord bas | 876 / 876 | **876 / 876** (écart 0) |
| Gouttière | 32 / 32 | **32 / 32** |
| Hauteur | 153 / 156 (**écart 3 px**) | **156 / 156** (écart 0) |
| Boîte intérieure (`padding`) | 16 px / 6 px | **12 / 12**, soit 132 × 132 px des deux côtés |
| Ligne de pied | aucune | **864 / 864** : la dernière rangée de la plaque (commandes) et le mur sud du plan ferment sur la même ligne |
| Poids du trait | murs 1,25 px `#4a453d` + halo papier 3 px, toiles 2 px | murs **1 px `--muted`** + 1,5 px accent, toiles 1,5 px, **halo supprimé** |
| Cône de vision | 3,2 m, `fill-opacity .16` | **2,2 m, `.10`** |
| Numéros de salle | 2,6 px à l'écran | **10 px** (token `--t1`) |

La ligne de pied est obtenue par construction, pas par retouche : le plan porte
`preserveAspectRatio="xMidYMax"` (le bâti se pose sur le bas de sa boîte), la plaque est en
`flex-direction: column` avec `#nav { margin-top: auto }` (les commandes ferment la boîte), et les
deux documents ont le même `padding`. Le halo de papier a été supprimé des deux SVG : le plan a
désormais le papier de la plaque en fond, un halo de la même couleur ne dessinait rien.

**Résultat visuel** : le plan n'est plus l'objet le plus lumineux du coin bas-droit (il était
opaque et bordé, donc *plus lourd* que la plaque qu'il devait servir) ; il lit comme une feuille
posée à côté d'une autre feuille.

---

## 6. C5.7 — l'index à l'échelle réelle

### Le principe

La plaque est large de `--plate` % de sa colonne. Pour que la **surface** rendue soit
proportionnelle à la surface réelle quel que soit le format :

```
largeur² / format = k² × surface        =>        largeur = k × √(surface × format)
```

avec `surface = w × h` (cm², de la donnée) et `format = ratio` de l'image. Une huile de
100 × 100 cm pèse donc dix fois une aquarelle de 25 × 36 cm. La légende, elle, prend **toute la
colonne** : les méta d'une rangée partagent une seule ligne de base et ne se cassent plus en trois
lignes sous une aquarelle de 25 cm. Les planches sont posées sur une ligne de pied
(`justify-content: flex-end`), donc les images **et** les légendes s'alignent par le bas.

Grille : **3 colonnes à 1440** (432 px), 2 de 721 à 1099, **1 au pouce** (à 390 px, deux colonnes
ramèneraient l'aquarelle de 25 × 36 à 43 px de large — exactement le défaut qu'on corrige).
Zéro carte blanche (ni fond, ni filet, ni ombre, ni fenêtre 4:3), zéro cellule vide (15 œuvres,
5 rangées de 3).

### Les rapports de surface (1440 × 900)

| Œuvre | dimensions | plaque rendue | part rendue | part réelle | écart |
|---|---|---|---|---|---|
| Marina bleue | 100 × 100 cm | 432 × 433 px | 16,21 % | 16,21 % | −0,0 % |
| Ferme au toit de chaume | 36 × 25 cm | 155 × 108 px | 1,46 % | 1,46 % | +0,0 % |
| Trois études de voiliers | 32 × 40 cm | 138 × 173 px | 2,07 % | 2,08 % | −0,0 % |
| Voilier au mouillage | 30 × 38 cm | 131 × 163 px | 1,85 % | 1,85 % | +0,0 % |
| Voiliers au port | 32 × 40 cm | 138 × 173 px | 2,07 % | 2,08 % | −0,0 % |
| Littoral | 40 × 28 cm | 129 × 162 px | 1,82 % | 1,82 % | −0,0 % |
| Village sous la neige | 60 × 73 cm | 256 × 320 px | 7,10 % | 7,10 % | −0,0 % |
| Deux arbres, bord de mer | 52 × 65 cm | 225 × 281 px | 5,48 % | 5,48 % | +0,0 % |
| Chalet sous la neige | 28 × 35 cm | 121 × 151 px | 1,59 % | 1,59 % | −0,0 % |
| Maison au toit rouge | 30 × 38 cm | 131 × 163 px | 1,85 % | 1,85 % | +0,0 % |
| Baigneuse au bonnet | 80 × 100 cm | 346 × 432 px | 12,97 % | 12,97 % | +0,0 % |
| Baigneuse, eau claire | 80 × 100 cm | 346 × 432 px | 12,97 % | 12,97 % | +0,0 % |
| Maison blanche, ciel mauve | 74 × 92 cm | 319 × 399 px | 11,04 % | 11,04 % | +0,0 % |
| Façades ocres | 80 × 100 cm | 346 × 432 px | 12,97 % | 12,97 % | +0,0 % |
| Architecture ocre | 65 × 81 cm | 281 × 351 px | 8,54 % | 8,54 % | +0,0 % |

**Écart maximal sur les 105 paires : 0,1 %** (critère : ±15 %). Avant, l'écart maximal était de
**1 394 %** : 15 fenêtres identiques de 249,6 × 186 px, 5 colonnes, 10 cellules vides.

---

## 7. C5.8 — mobile : une navigation, ≤ 4 décisions

Comptage par **atteignabilité** (`document.elementFromPoint` au centre de chaque commande), pas par
présence dans le DOM : un bouton sous un voile n'est pas une décision.

| Écran | Avant | Après | Détail (après) |
|---|---|---|---|
| Entrée | 1 | **1** | Entrer |
| Scène 390 × 844 | **8** (5 cercles de salle + 2 flèches + Index) | **3** | Précédente, suivante, Index |
| Scène 1440 × 900 | 4 | **4** | + Explorer librement |
| Fiche 390 × 844 | 4 | **4** | Galerie, précédente, suivante, fermer (la feuille couvre la plaque) |
| Fiche 1440 × 900 | 10 | 10 | 6 de la fiche + 4 de la plaque restée visible : deux surfaces, hors critère mobile |
| Fin de visite | **5** (2 commandes de fin + 3 de la plaque, sous le voile) | **2** | Voir l'index, Revoir |

Ce qui a changé :

- **Les cinq cercles de salle sont supprimés à tous les paliers** (`#rooms-bar`), pas seulement en
  desktop : c'était deux navigations empilées et huit décisions pour un écran. La navigation mobile
  est la plaque, et le compte « salle 1 / 4 » de la légende dit où l'on est. Le balisage et
  `buildRooms()` survivent (main.ts les appelle) : seule la surface disparaît.
- **La plaque s'efface sous l'écran de fin** (`#app:has(#end:not(.hidden)) #cartel`) : elle passait
  au travers du voile et trois de ses commandes étaient inatteignables.
- Le plan reste masqué sous 720 px (2,5 px/m : ce n'est pas un plan), et le toast remonte à 64 px
  puisque la barre de salles ne l'occupe plus.

**Perte assumée** : sur mobile, on ne peut plus sauter directement à une salle. Le parcours guidé
traverse les quatre salles, et l'index donne l'accès direct à toute œuvre en une décision. Si l'on
veut retrouver le saut par salle sans repasser à cinq cercles, la place est dans la plaque (un
`salle 1 / 4` qui ouvre un choix), pas au-dessus d'elle — c'est un arbitrage à rendre, je ne l'ai
pas pris.

---

## 8. Recette — rejouer les mesures

```bash
# serveur de la sous-session (jamais :5199)
npx vite --port 5205 --strictPort

# audit complet (familles, tailles, interlettrages, contrastes, documents, index, décisions)
cd .vibe/shotkit
node c4c5-audit.mjs http://localhost:5205/ c4c5-final.json c4c5-final
# contrastes des labels à 10 px, écran par écran
node c4c5-labels.mjs http://localhost:5205/
# paliers 1600 × 1000 et 1024 × 768 (colonnes d'index, débordement, erreurs)
node c4c5-extra.mjs http://localhost:5205/
```

Captures (`c4c5-final-{desktop|mobile}-{intro|scene|index|panel|end}.png`, 1440 × 900 et
390 × 844) : entrée, scène à `t = 0.25`, index, fiche, écran de fin.

---

## 9. Fichiers touchés

| Fichier | Ce qui y a été fait |
|---|---|
| `src/style.css` | tokens (`--display`, `--mono`), 0 `font-size` en dur, 2 capitales, 2 interlettrages, plaque et plan alignés, grille d'index, entrée, mobile |
| `index.html` | les deux familles, l'entrée réduite (4 objets), le compte d'œuvres dans l'en-tête d'index, `class="btn"` sur la commande d'entrée |
| `src/ui.ts` | largeur de planche (`--plate`) calculée depuis surface + format, compte d'œuvres, `sizes` du bandeau d'entrée, suppression du pourcentage de chargement |
| `src/gallery/minimap.ts` | `PAD` 0,8 → 0,15 m, `xMidYMax`, halos supprimés, cône 2,2 m, numéros en `--t1` |
| `DESIGN.md` | §3 (familles, rôles, cinq marches, 2 capitales, 3 interlettrages, pas mobile de `--t4`), §7 (méta mobile 12,5), §8 (entrée, index, fin), §10 (tokens) |

Non touchés, comme demandé : `src/gallery/layout.ts`, `controls.ts`, `scene.ts`, `lights.ts`,
`data/`, `src/main.ts`, et la palette (`#faf7f2` / `#33566e` / `#ddd5c7`).

---

## 10. Ce qui reste ouvert

1. **Trois chaînes `Inter` dans le rendu 3D** (`src/gallery/paintings.ts:89`, `:93`,
   `src/gallery/scene.ts:264`) : les cartels peints et le nom du mur du sas retombent sur la sans
   du système depuis que la fonte n'est plus chargée. À passer en `'IBM Plex Mono'` par C2.
2. **La donnée de « Littoral » se contredit** (`data/works/littoral-minimal.json`, C3) :
   `dimensions` dit `28 × 40 cm`, `size` dit `{w: 40, h: 28}`, l'image est un portrait
   (1435 × 1794, ratio 0,80). Conséquence en 3D : le cadre est accroché **40 × 28 (paysage)** et
   reçoit une texture **portrait**, donc étirée. L'index, lui, est juste dans les trois cas
   (la surface 1 120 cm² est la même dans les deux sens, le format vient de l'image). À corriger
   dans `data/`, puis re-mesurer l'arrêt 6.
3. **Le plan n'est pas focalisable** (P1-7) et n'a pas encore ses quatre boutons clavier : c'est
   C0/C2 qui les posent. La place est prête (le document est un conteneur, rien n'est en
   `overflow: hidden`).
4. **L'écran de fin** garde sa vignette (la dernière œuvre, choix arbitraire) et ses deux libellés
   se cassent sur deux lignes en 390 px ; le titre `--t5` et le `role="dialog"` sont l'affaire du
   chantier « écran de fin ». La règle `#end-title` en `--t5` est déjà en place pour l'accueillir.
   La plaque effacée sous la fin reste **tabulable** (`opacity: 0`, mais sans `inert`) : c'est du
   ressort de C0, qui traite déjà `aria-modal` et le fond inerte.
5. **Le saut direct à une salle a disparu du mobile** (voir §7). À trancher si l'on veut le
   retrouver.
6. **Bodoni Moda en petit corps** : à 15 px (titre de carte d'index), le didone est fin sur un
   écran non-HiDPI ; il passe, mais c'est la première chose à regarder si une critique le juge
   fragile. Le repli propre serait de passer les titres de carte en mono 500.
7. **Le nom peint du mur du sas** en capitales espacées (3D) reste un troisième registre tant que
   C2 ne l'a pas repris — c'est visible sur la capture de fin.

---

## 11. Ce que je n'ai pas fait, et pourquoi

- **Pas de sixième marche typographique.** Les besoins de la suite (commandes, corps, titre de
  carte, titre d'écran) sont couverts par des rôles assignés dans `DESIGN.md` §3, pas par de
  nouveaux tokens.
- **Pas d'italique du tout**, y compris pour les titres de salle que `DESIGN.md` §8 annonçait en
  italique : c'est le prix de « jamais l'italique + les capitales + le display ensemble », et il
  économise 65,7 Ko.
- **Pas de `data-` modifié, pas de `main.ts` modifié.** Les trois endroits où j'aurais voulu
  intervenir (choix de l'œuvre d'entrée, `sizes` du bandeau, focalisation du plan) sont contournés
  en CSS ou dans `ui.ts`, et signalés ci-dessus.
