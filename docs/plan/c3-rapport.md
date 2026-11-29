# C3 — contenu et voix de l'artiste : rapport

> Chantier C3 (arbitrage A3 : **structure seule**, emplacements `TODO` explicites).
> Branche `vibe/structure-artist-content`, port de contrôle `5204`.
> Aucun fait n'a été inventé : ni date, ni exposition, ni adresse, ni biographie.
> Les 15 fiches portaient « 2026 » par défaut ; elles portent désormais un emplacement.

## 1. Ce qui est en place

### 1.1 La page « L'artiste » (un document, pas une surface de plus)

Une page plein écran (`#artist-overlay`), dessinée comme l'index : fond `--bg`, un en-tête
sticky (kicker `--t1` accent, nom en `--t4` serif, lieu en `--t2` muted), puis **le contact
juste sous l'en-tête**, puis le corps (portrait 232 px + colonne de texte : démarche,
biographie, expositions, presse).

- `role="dialog"`, `aria-modal="true"`, `aria-labelledby="artist-title"` (le nom de
  l'artiste, rempli depuis les données ; `L'artiste` en repli si le document ne charge pas).
- Le focus entre à l'ouverture (`#artist-close`), `Échap` ferme, le focus revient au
  contrôle d'origine — ou à « L'artiste » du cartel si ce contrôle a disparu entre-temps
  (index refermé, fiche auto-refermée). Le fond (`#app > *`) est `inert` tant que la page
  est ouverte, et seulement tant qu'elle l'est.
- Aucun texte en dur : tout vient de `data/site.json` → `public/data/artist.json`, rendu
  par `src/ui.ts`.

### 1.2 Le contact

Ligne « ÉCRIRE À L'ARTISTE » + adresse, au-dessus de la ligne de flottaison aux deux
formats (mesuré : bas du contact à **161 px / 900** en desktop, **153 px / 844** en mobile).

- Une adresse réelle dans `data/site.json` → `<a href="mailto:…">` (vrai lien, vérifié
  avec une adresse stubbée à la volée : `mailto:atelier@example.invalid`).
- Tant que le champ vaut `TODO: …` → **aucun** `mailto:` n'est fabriqué ; une réserve
  « adresse e-mail à fournir » s'affiche.
- La mention « Œuvres disponibles » n'apparaît que si l'artiste la fournit (sinon rien).

### 1.3 Repères factuels

Par œuvre (`data/works/*.json`, **ajout de champs uniquement**) :

| Champ | Contenu posé | Affichage |
|---|---|---|
| `year` | `"TODO: année à fournir — année de réalisation de l'œuvre"` | fiche : « à fournir » (`.c3-todo`, souligné pointillé) ; plus aucune date dans la légende ni l'index |
| `availability` | `"TODO: disponibilité à fournir — « Œuvre disponible » ou « Collection particulière »…"` | fiche, ligne pleine largeur « Disponibilité » : « à fournir » |

Au niveau artiste (`data/site.json` → `artistPage`) : `place`, `statement`, `bio[]`,
`portrait{src,alt,caption}`, `exhibitions[]`, `press[]`, `contact{email,mention}`.
Détail des champs à fournir : **[`c3-a-remplir.md`](./c3-a-remplir.md)**.

### 1.4 Méta d'œuvre qui permet de décider

La fiche (`#panel`) présente désormais : **Année · Technique · Dimensions · Salle ·
Disponibilité** (les quatre premières en 2 × 2, la disponibilité en pleine largeur), puis
la description, puis un lien de document « L'artiste, la démarche et le contact ».
`metaLine()` (légende, index, lightbox) ignore l'année manquante au lieu d'inventer une
valeur : plus de « 2026 » par défaut nulle part.

### 1.5 Écran de fin qui sort de la boucle

- `<h2 id="end-title">Merci de votre visite</h2>` — **un seul h2** dans la bande.
- `role="status"` remplacé par `role="region" aria-labelledby="end-title"`. Écart assumé
  avec la rédaction de P1-12 (qui proposait `role="dialog"`) : la bande n'est pas modale
  (elle laisse la scène vivante, `pointer-events:none`, ne prend jamais le focus) —
  `dialog` aurait annoncé une fenêtre qui n'existe pas. `region` + titre nommé donne un
  repère utilisable dans la liste des régions du lecteur d'écran.
- **Trois issues** : « Écrire à l'artiste » (mailto réel dès qu'une adresse existe ; sinon
  bouton qui ouvre le contact de l'artiste — jamais un `mailto:` vide), « Voir l'index des
  œuvres », « Revoir depuis le début ».
- La vignette arbitraire (dernière œuvre du parcours) est **supprimée** et remplacée par
  **le plan des salles**, dit depuis les données : « 4 salles · 15 œuvres » puis
  « Marines & Bretagne (6) · Paysages (4) · Figures (2) · Architectures (3) ».
  (Mesure au 29/11 : les salles font 6/4/2/3 œuvres, et non 4/4/4/3 comme noté au registre.)

### 1.6 Accès en un clic

| Depuis | Contrôle | Résultat |
|---|---|---|
| La scène | « L'artiste, le contact » dans la plaque de légende | page de l'artiste (contact visible) |
| L'index | « L'artiste » dans l'en-tête sticky (visible aussi ≤ 720 px) | page de l'artiste, **index conservé dessous** |
| La fiche | « L'artiste, la démarche et le contact » sous la description | page de l'artiste, fiche conservée dessous |
| La fin de visite | « Écrire à l'artiste » | `mailto:` (hors du site) ou contact de l'artiste |

Aucune nouvelle surface flottante sur la scène : le seul ajout au chrome est **un lien
dans la plaque de légende** (sous la ligne de méta), pas une commande de plus dans la
rangée des flèches — celle-ci débordait dès qu'on y ajoutait un quatrième libellé.

## 2. Vérification (par le geste)

`C:\Users\Hijo\Documents\Antigravity\Mistral\Eric Houvenagel\.vibe\shotkit\c3-check.mjs`
(Playwright, serveur `5204`, sections `scene|fiche|fin|mobile`, chaque section dans son
propre navigateur car SwiftShader casse le processus de rendu au bout d'une longue
session). **49 contrôles, 49 passés.**

- Scène → 1 clic : page ouverte ; `dialog` + `aria-labelledby` résolu ; focus entré ;
  fond inerte (15 nœuds) ; contact à 161 px ; aucun `mailto:` fabriqué ; réserves
  présentes ; portrait = cadre vide.
- Échap : ferme, rend le focus à `#btn-artist`, fond ré-actif.
- Index → 1 clic : page ouverte, index toujours ouvert dessous, focus rendu à l'entrée.
- Clavier : `Tab` atteint « L'artiste » (2 à 6 tabulations), indicateur de focus
  2 px accent, `Entrée` ouvre, `Échap` ferme. Aucune `pageerror` sur le parcours.
- Fiche : ouverte sur l'œuvre courante, 5 lignes de méta, année et disponibilité en
  réserve (`data-todo="1"`), lien → page de l'artiste en 1 clic.
- Fin : `region/end-title`, 1 seul `h2` « Merci de votre visite », 3 issues visibles,
  plus de `#end-thumb`, plan des salles, bande de 381/900 px (desktop) et 267/844 (mobile).
- Avec une adresse stubbée : `mailto:` réel côté page **et** côté fin ; mention
  « Œuvres disponibles » ; expositions et presse listées ; 2 paragraphes de biographie.
- Mobile 390 × 844 : lien de scène 44 px et dans la plaque, contact à 153 px, aucun
  débordement horizontal, entrée de l'index visible, fiche sans débordement, 3 issues.
- `grep -rn "2026"` sur `src/ data/ index.html scripts/build-data.mjs` : **0 résultat**.
  Aucun `mailto:`, aucune adresse, aucune exposition, aucun prix dans les données.

Captures (gitignorées, `.vibe/shotkit/c3-shots/`) : `c3-scene-{1440,390}`,
`c3-artiste-{1440,390}`, `c3-artiste-rempli-1440`, `c3-index-{1440,390}`,
`c3-fiche-{1440,390}`, `c3-fin-{1440,390}`.
Note : la capture passe par CDP, `page.screenshot()` attend indéfiniment les polices
Google dans cet environnement hors ligne.

Build : `tsc --noEmit` et `vite build` passent.

## 3. Décisions et écarts

1. **`role="region"` sur `#end`** au lieu de `dialog` (voir §1.5).
2. **Le titre de fin passe à `--t4` sous 720 px** : `--t5` (38 px minimum) casserait
   « Merci de votre visite » sur trois lignes et la bande mangerait la scène qu'elle clôt.
   Au-dessus de 720 px, il reste en `--t5`, comme le demande `DESIGN.md` §8.
3. **Le lien de scène est dans la légende**, pas dans la rangée des commandes : mesuré,
   à quatre libellés la rangée faisait passer « Explorer librement » sur deux lignes.
4. **`artist.json` est un second document** produit par `scripts/build-data.mjs` : le
   chrome n'attend pas les 15 textures pour afficher une biographie, et `main.ts` n'est pas
   touché (C0/C1 y travaillent).
5. **Aucune règle CSS existante modifiée** : 335 lignes ajoutées sous
   `/* === C3 contenu (à ne pas réordonner) === */`. Aucune couleur, aucune taille de
   texte hors tokens (`--t1`…`--t5`, `--s1`…`--s8`, `--muted`, `--accent`, `--line`,
   `--d-fast`). Les seules largeurs en px sont celles du portrait (232 px desktop,
   160 px mobile), de l'ordre de la carte d'index (210–260 px) et de la fiche (420 px).

## 4. Fichiers touchés

| Fichier | Nature |
|---|---|
| `data/site.json` | + `artistPage` (lieu, démarche, bio, portrait, expositions, presse, contact) — tout en `TODO` |
| `data/works/*.json` (15) | `year` : 2026 → `"TODO: année à fournir…"` ; + `availability` (TODO) ; **rien d'autre n'est réécrit** |
| `scripts/build-data.mjs` | propage `year`/`yearTodo`/`availability`, émet `public/data/artist.json` |
| `src/types.ts` | + `Work.yearTodo`, `Work.availability`, `ArtistPage`, `ArtistContent` |
| `index.html` | page de l'artiste, ligne de disponibilité, lien de fiche, entrée d'index, lien de légende, écran de fin refait, commentaires `TODO` |
| `src/ui.ts` | chargement/rendu des blocs, contact, `openArtist`/`closeArtist`, `Échap` en capture, fin de visite, `#end-contact` |
| `src/style.css` | section C3 ajoutée en fin de fichier (335 lignes) |

Hors périmètre : `main.ts`, `layout.ts`, `controls.ts`, `scene.ts`, `src/gallery/*`,
`DESIGN.md`.

## 5. Ce qui reste ouvert

1. **Tous les champs de `c3-a-remplir.md`** attendent le peintre : biographie (150–250
   mots), démarche, lieu, portrait, expositions, presse, adresse e-mail, disponibilité des
   15 œuvres. Rien ne s'affichera « de travers » d'ici là : les réserves sont explicites.
2. **`DESIGN.md` §8 dit « Fin : … deux commandes »** ; C3 en pose trois. À mettre à jour
   par le propriétaire de `DESIGN.md` (C4/C5), pas par ce chantier.
3. **Prix** : non posé (l'arbitrage C3 parle de disponibilité). Si l'artiste veut un prix,
   ajouter `price` par œuvre — la ligne de méta est prête à l'accueillir.
4. **La fiche se referme seule** après un trajet caméra (mesure B1 : ~2 s dans cet
   environnement, 5 970 ms documentés depuis l'index). Conséquence pour C3 : le lien
   « L'artiste » de la fiche fonctionne, mais la fiche doit durer — c'est C0.
5. **`role="region"` sur `#end`** : si la session principale préfère suivre P1-12 à la
   lettre, c'est un attribut à changer (`role="dialog" aria-modal="false"`) ; à arbitrer
   avec la question de la modalité (la bande ne prend pas le focus).
6. **`Échap` et les surfaces superposées** : la page de l'artiste écoute `keydown` en
   phase de capture pour empêcher `controls.ts` de fermer l'index dessous. Si C0
   centralise la gestion d'`Échap`, cette écoute peut être remplacée par une pile de
   dialogues.
7. **`inert` et C0** : la page de l'artiste pose `inert` sur `#app > *` (sauf elle) et
   l'enlève à la fermeture. Si C0 centralise un gestionnaire de dialogues, cette bascule
   doit passer par lui — sinon fermer la page de l'artiste relâcherait aussi l'inert d'un
   index resté ouvert dessous.
8. **Le plan de l'écran de fin est typographique** (noms + comptes), pas un schéma : le
   mini-plan SVG de `minimap.ts` appartient à C1/C5. Un vrai plan dans la fin de visite
   supposerait de le réutiliser, donc d'attendre C1.
