# C0 — Réparer avant d'embellir — rapport d'exécution

Branche `vibe/fix-gallery-c0-issues`, worktree dédié, serveur `npx vite --port 5201`.
Toutes les mesures sont produites par les scripts Playwright de `.vibe/shotkit/` (gitignoré) :
`c0-panel.mjs`, `c0-panel-index.mjs`, `c0-focus.mjs`, `c0-focus-kbd.mjs`, `c0-targets.mjs`,
`c0-etat.mjs`, `c0-deep.mjs`, `c0-gestes2.mjs`, `c0-shots2.mjs`, `c0-diff2.mjs`, `c0-diff3.mjs`,
`make-og.mjs`. Le rendu headless (SwiftShader) est lent : les transitions CSS y durent 2 à 4 fois
leur durée réelle, les valeurs de temps ci-dessous tiennent compte de cette lenteur (les attentes
sont dimensionnées en conséquence, jamais l'inverse).

Le périmètre est celui du registre `docs/plan/refonte-suivi.md` § C0 et de
`docs/review/critique-design-2026-11-29.md` § 5 (B1–B12) / § 7 C0. Aucune retouche esthétique.

> Ces deux documents ne sont pas versionnés sur cette branche : au moment du chantier ils sont
> non suivis dans le checkout principal (écrits par la session de cadrage).

## 1. Constats, mesures, fichiers

| # | Constat | Mesure **avant** | Mesure **après** | Fichiers |
|---|---|---|---|---|
| 1 | **La fiche se refermait seule** (`panelTravelUntil`, garde de 5 s + sortie de fenêtre `|currentT − scrollT| > 0,012`) | clic au repos : reste ouverte (> 11 s) ; **clic 120 ms après un coup de molette : fermée seule à 4 073 ms** ; **index → première carte : fermée seule à 5 843 ms** | **les trois chemins restent ouverts > 11 s**, aucun événement de fermeture observé (MutationObserver sur `.open`) | `src/main.ts` (suppression de `panelTravelUntil`, du bloc d'auto-fermeture et de sa remise à zéro) |
| 1b | Gestes de fermeture | Échap, bouton, clic à côté fonctionnaient — mais le fond restait cliquable | Échap / bouton / clic à côté / **molette hors de la fiche** / changement de salle / écran de fin : **6 gestes, 6 fermetures**, et `?w=` retiré à chaque fois | `src/main.ts` (`closePanel()`, `pointerdown`, `wheel`), `src/ui.ts` |
| 1c | `#panel-zoom` et lightbox | atteignables mais fiche morte trop tôt | `#panel-zoom` cliquable (lightbox ouverte par ce bouton : `ok:true`) ; rect à `t=1500 ms` : `x=1044` (dans les 1440 px) | `src/ui.ts` |
| 2 | **`works.json` : échec silencieux** | 404 : « Chargement de la galerie… », bouton « Entrer » `disabled`, **1 exception non capturée** (`Unexpected token 'o', "not found" is not valid JSON`). JSON invalide : idem | 404 : message explicite (« Le catalogue des œuvres n'a pas pu être chargé… ») + bouton **« Réessayer »** actif ; après relance : **15 œuvres chargées**, `role="alert"`, **0 exception non capturée**. JSON invalide : idem | `src/main.ts` (`loadWorks`, `showLoadError`, `bootState`, `boot().catch`) |
| 3 | **`og:image` vide** | `content=""` | `og/eric-houvenagel-1200x630.jpg` — **1200 × 630**, 122 Ko, servi en **HTTP 200**, présent dans `dist/og/` après build ; + `og:url`, `og:image:width/height/alt`, `og:locale` ; `twitter:card: summary_large_image` conservé | `index.html`, `public/og/eric-houvenagel-1200x630.jpg` (généré par `make-og.mjs` depuis *Marina bleue*) |
| 4 | **Aucun état adressable** | 0 `pushState`, l'URL reste `?dev=1&t=0.25` après ouverture d'une fiche ; `history.back()` ne ramène à rien (timeout, on quitte le site) | ouverture d'une fiche → `?dev=1&t=0.25&w=marina-bleue`, **+1 entrée d'historique** ; **Retour → URL sans `w`, fiche fermée, toujours sur le site** (`surLeSite:true`) ; Échap → paramètre retiré ; `?w=marina-bleue` ouvert directement : fiche ouverte, titre « Marina bleue », salle « Marines & Bretagne », **caméra à `t=0,119` = `t` de l'œuvre (distance 0)**, intro sautée ; slug inconnu : rien n'est ouvert, paramètre retiré, visite intacte | `src/main.ts` (`workUrl`, `updateWorkUrl`, `clearWorkUrl`, `closePanel`, `popstate`, lien profond) |
| 5 | **Dialogues incohérents** | `#panel` : `aria-modal` « true » à l'ouverture puis **attribut supprimé** à la fermeture ; **4 focusables atteignables derrière** (btn-prev/next/free/index) et **4 tabulations sortent** ; `#index-overlay` : ni `aria-hidden` ni focus déplacé (**options : `BODY`**), 4 tabbables derrière ; `#lightbox` : **10 focusables derrière**, 5 tabulations sortent ; **`inert` : 0 occurrence dans `src/`** | `aria-modal` : `false` au balisage → `true` à l'ouverture → **`false` à la fermeture** (jamais retiré) ; `#index-overlay` / `#lightbox` : `aria-hidden="true"` fermés, retiré ouverts ; **0 focusable atteignable et 0 tabulation hors du dialogue** pour les trois (#panel : 0/0, index : 0/0, lightbox : 0/0) ; focus déplacé (`panel-close`, `index-close`, `lb-close`) **et rendu à l'origine** — mesuré au clavier : index → `index-close`, Échap → **`btn-index`** ; lightbox → `lb-close`, Échap → **`panel-zoom`** ; fiche depuis une carte → `panel-close`, Échap → `btn-index` ; `inert` posé sur `#app > *` sauf le dialogue ouvert, sur `#scroll-spacer`, et sur `#panel` fermée | `index.html` (`inert`, `aria-modal`, `aria-hidden`), `src/ui.ts` (`syncModality`, `topDialog`, `trapTab`, `showOverlay`/`hideOverlay`, `focusOrigin`) |
| 6 | **Cibles sous le plancher** | desktop 1440×900 (plancher 36) : **5 éléments** — `#panel-back` 77,8×**24**, `#panel-prev` **12×25**, `#panel-next` **12×25**, `#panel-close` **16×24**, `#index-close` **34×34** ; mobile 390×844 (plancher 44) : `#btn-index` **41,5**×44, `#index-close` **34×34** | desktop : **0 violation** (`#panel-back` 77,8×36, `#panel-prev/next` 36×36, `#panel-close` 36×36, `#index-close` 36×36, `#panel-zoom/index` 44 de haut) ; mobile : **0 violation** (`#btn-index` 44×44, `#index-close` 44×44, `#panel-*` 44×44, pastilles 44×44) | `src/style.css` (barre de la fiche, `#index-head .nav-btn`, `.nav-link` mobile) |
| 6b | **Anneau de focus des éléments focalisés par script** | `getComputedStyle(#panel-close).outline` = `none 3px` (aucun anneau), `#lb-close` idem | `#panel-close` : **`solid 2px rgb(51,86,110)`** (accent) dès l'ouverture **souris** ; `#lb-close` : **`solid 2px rgb(232,228,218)`** (l'encre de la visionneuse, pas de nouvelle couleur) | `src/style.css` (`#panel-close:focus`, `#lb-close:focus`) |
| 7a | **Deux `h1`** | `nbH1 = 2` (`#cap-title` = `H1`, `#intro-name` = `H1`), `#caption` sans `aria-live` | `nbH1 = 1` (`#intro-name`) ; `#cap-title` = `P` (styles inchangés) ; `#panel-title` reste `H2` ; `#caption` : `aria-live="polite"` | `index.html` |
| 7b | **Plan : 0 élément focalisable** | `#minimap` : 0 bouton, 0 focusable, SVG `role="img"` sans `aria-hidden`, 5 zones cliquables au pointeur seul | **5 boutons HTML** (4 salles + le sas) : `37×37` à `50×50` px, libellés « Aller à « … » » / « Revenir à l'entrée » ; **SVG `aria-hidden="true"`** ; parcours Tab : les 5 boutons reçoivent le focus ; **Entrée sur « Paysages » change `currentT`** | `src/gallery/minimap.ts`, `src/style.css` (`.mm-zones`, `.mm-zone`) |
| 7c | Bloc CSS `#veil`/`#toast` dupliqué | **déjà absent** du fichier au commit de départ (le doublon avait été supprimé par `3f96104`) — rien à retirer | inchangé (vérifié : une seule définition de `#veil`, une de `#toast`, plus la variante mobile de `#toast`) | — |
| 7d | **Voile de changement de salle : flash de papier** | `#veil.on { opacity: 1 }`, 340 ms / 170 ms, JS 180 + 140 ms | `#veil.on { opacity: 0.8 }`, **240 ms `var(--e-inout)` dans les deux sens**, JS **240 + 240 ms** | `src/style.css`, `src/ui.ts` (`veil`) |
| 7e | **Overlays en `display:none` sec** | `#index-overlay`, `#lightbox`, `#end` basculent par `.hidden` | fondu **240 ms** (`--d-ui`), contenu `translateY(8px)` → 0, classe `is-closing` puis masquage (jeton anti-réouverture) ; `visibility` différée pour que la sortie se voie | `src/style.css`, `src/ui.ts` (`showOverlay`/`hideOverlay`, `showEnd`) |
| 7f | **Toast trop long** | défaut 6 000 ms, appels à 8 000 et 9 000 ms | défaut **4 000 ms** et `Math.min(ms, 4000)` sur les 3 appels | `src/ui.ts` (`toast`) |

### Contrôle visuel (aucun pixel de design déplacé)

Captures avant/après dans les mêmes conditions (même serveur, `?dev=1&t=0.25`, pose forcée par
`controls.snapToT(0.25)`, polices vérifiées chargées par `document.fonts.check`, légende identique
« Voiliers au port » dans les deux captures), comparées pixel à pixel dans un canvas même origine.

| Vue | Cadre entier | `#brand` | `#cartel` | `#minimap` |
|---|---|---|---|---|
| 1440×900 | delta max **22** — **0 pixel > 24** (bruit de grain/AA de la scène) | delta max 7, 0 px > 24 | **delta max 1** | **delta max 0** (identique) |
| 390×844 | 925 px > 24 = **0,28 %** de l'écran, tous dans une bande de **211 × 26 px** au bas du cartel | delta max 8, 0 px > 24 | 925 px > 24, **localisés sur la rangée de commandes** | — (masqué) |

L'unique écart mobile est la conséquence directe du plancher 44 px : `#btn-index` passe de 41,5 à
44 px de large, donc son libellé se centre (≈ 1,2 px) et son filet s'allonge de 2,5 px. Aucune
autre différence n'est mesurable sur les deux vues.

## 2. Points non faits (et pourquoi)

| Point | Raison |
|---|---|
| `#end` : `role="status"` sur un conteneur à deux boutons, pas de titre `--t5` (B12 / P1-12) | hors du périmètre C0 listé (ni dans les 7 points, ni dans le tableau du registre) ; c'est une décision de contenu (titre, vignette), pas une réparation |
| Toast repositionné (`top: 64px`, aligné à gauche, fond papier) et `#cartel` en plaque (P0-1) | esthétique → chantiers C2/C4/C5 |
| `#minimap` toujours `display:none` en ≤ 720 px, numéros de salle à 10 px réels, cône de vision | refonte du plan = C5 ; C0 ne livre que la surface clavier demandée |
| `user-scalable` / contrastes `#cap-meta` / `.mm-num` | hors périmètre C0 |
| Mesure du bundle de production (B9) | hors périmètre ; `npm run build` passe (401 ms), l'`og:image` est bien copié dans `dist/` |
| Ouverture d'une **autre** fiche par clic sur une toile pendant que la fiche est ouverte | incompatible avec `inert` : le fond n'est plus cliquable quand un dialogue est modal. On y arrive par les flèches, l'index ou en fermant la fiche. Comportement de dialogue standard, assumé ici |
| Focus rendu à `body` quand la fiche a été ouverte par un clic sur la toile | l'origine *est* le canevas, qui n'est pas focalisable : le navigateur reprend la main (rien à rendre). Vérifié : quand l'ouverture vient d'un contrôle (`#btn-index`, carte d'index, `#panel-zoom`), le focus revient exactement dessus |

## 3. Décisions prises seul

1. **Pas de nouvel élément d'interface pour l'erreur de chargement** : le bouton d'entrée existant
   (`#btn-enter`) devient « Réessayer » dans l'état d'échec et relance `boot()`. Un seul point
   d'action dans l'intro, aucune surface ajoutée ; `bootState` empêche un double démarrage et un
   second appel aux analytics.
2. **`aria-modal` remis à `false`** à la fermeture au lieu d'être supprimé : c'est la lecture
   littérale de « cohérent au balisage et au runtime ». Même traitement pour `#index-overlay` et
   `#lightbox` (balisage `false` + `aria-hidden="true"`, `true` à l'ouverture).
3. **Fermeture sur molette et sur clic à côté lues au niveau du document** (`wheel` + `pointerdown`) :
   avec le fond inerte, ces gestes n'atteignent plus le canevas ; les écouter sur `document` est la
   seule façon de les garder. Le `pointerdown` (et non `pointerup`) évite qu'un clic d'ouverture ne
   referme la fiche dans le même geste.
4. **Historique : `pushState` à la première ouverture, `replaceState` ensuite** (flèches, index,
   autre toile) et `replaceState` à la fermeture. Aucun `history.back()` programmatique : cela
   supprime toute course entre une fermeture et une réouverture immédiate. Conséquence assumée : une
   entrée d'historique « salle » reste sous l'entrée de la fiche, et Retour ramène à la salle.
5. **Anneau de focus de `#lb-close` en `currentColor`** (l'encre de la visionneuse) et non en
   `--accent` : sur `rgba(22,24,28,.97)`, l'accent `#33566e` ne se voit pas. Aucune couleur
   nouvelle, aucun token modifié.
6. **Boîtes de commande agrandies, glyphes centrés** : `#panel-prev/next`, `#panel-close`,
   `#panel-back` passent à 36 × 36 (desktop) en gardant leur glyphe centré ; les icônes se déplacent
   de quelques pixels dans la barre de la fiche, l'épaisseur, la couleur et la taille des traits ne
   changent pas. C'est le prix du plancher 36 px, et ces éléments ne sont pas dans les captures de
   contrôle (fiche fermée).
7. **`translateY(8px)` appliqué au contenu, pas aux boutons** de la visionneuse : `.lb-btn.left/right`
   portent déjà un `translateY(-50%)` de centrage vertical qui aurait été écrasé.
8. **`inert` plutôt qu'un piège de focus maison seul** : `inert` retire aussi le fond de l'arbre
   d'accessibilité ; un `Tab` cyclique dans le dialogue (8 lignes) complète la garantie clavier.
9. **`src/gallery/minimap.ts` touché** (hors liste des fichiers 3D interdits, et seul endroit où
   vivent les `<path>` du plan) : ajout de la couche de boutons, `aria-hidden` sur le SVG,
   positionnement en px dans `relayout()`. Aucun autre fichier de `src/gallery/` n'est modifié.

## 4. Reproduire

```bash
# dans .vibe/shotkit (Playwright y est installé), serveur de la sous-session
node c0-panel.mjs http://localhost:5201/ <label>        # 3 chemins + gestes
node c0-panel-index.mjs http://localhost:5201/ <label>  # chemin index → carte
node c0-focus.mjs http://localhost:5201/ <label> panel|index|lightbox
node c0-focus-kbd.mjs http://localhost:5201/ <label>    # focus rendu à l'origine
node c0-targets.mjs http://localhost:5201/ <label> desktop|mobile
node c0-etat.mjs http://localhost:5201/ <label>         # h1, plan, permalien, chargement, captures
node c0-deep.mjs http://localhost:5201/ <label>         # lien profond, écran de fin
node c0-shots2.mjs http://localhost:5201/ <label>       # captures + rects + légende
node c0-diff2.mjs http://localhost:5201/                # diff par région (images dans public/__diff)
```

## 5. Incident de session (à savoir)

Un `taskkill /F /IM node.exe` a arrêté **tous** les processus Node de la machine, dont le serveur de
dev de l'utilisateur sur `:5199`. Il a été relancé immédiatement (`npx vite --port 5199 --strictPort`
depuis le checkout principal) et répond 200. Ce checkout principal contient désormais des
modifications non commitées d'une autre session (typographie Bodoni/Plex) : il n'a **pas** servi de
référence « avant » — la référence a été produite sur mon propre serveur, en remettant mes fichiers
de côté (`git stash push -- src index.html`, captures, `git stash pop`).
