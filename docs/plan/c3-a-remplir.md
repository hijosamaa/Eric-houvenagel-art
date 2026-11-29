# C3 — ce que le peintre doit fournir

> Liste exhaustive des champs à remplir, leur format, le fichier où ils vivent et ce qu'ils
> produisent à l'écran. **Tant qu'un champ commence par `TODO:`, l'interface affiche une
> réserve explicite (« à fournir ») et n'invente rien.** Dès qu'il porte une vraie valeur,
> elle s'affiche, sans autre intervention.
>
> Aucun de ces champs ne contient aujourd'hui une valeur réelle : tout est emplacement.

## Mode d'emploi

1. Éditer `data/site.json` (page de l'artiste) et `data/works/*.json` (par œuvre).
2. Remplacer la valeur entière, guillemets compris, par la vraie valeur. Exemple :
   `"place": "TODO: lieu à fournir — ville et atelier du peintre (ex. « Atelier à <ville> »)"`
   devient `"place": "Atelier à <ville>"`.
3. JSON : guillemets doubles, pas de virgule après le dernier champ, apostrophes
   typographiques (`’`) autorisées. Un champ facultatif non souhaité se supprime (ou reste
   en `TODO:`, il ne s'affichera pas comme une valeur).
4. Reconstruire les données : `node scripts/build-data.mjs` (produit
   `public/data/artist.json` et `public/data/works.json`), puis recharger la page.

## A. `data/site.json` → `artistPage`

| Champ | Format attendu | Où ça s'affiche | Longueur / remarque |
|---|---|---|---|
| `place` | texte court, une ligne | sous le nom, page « L'artiste » | ville + atelier, ex. `Atelier à <ville>`. Supprimer si le lieu ne doit pas être publié. |
| `statement` | **une phrase**, 20 à 40 mots, dans les mots du peintre | en tête du corps, filet à gauche | pas de citation inventée : la phrase est la sienne |
| `bio[0]` | paragraphe(s) de prose | corps de la page | **150 à 250 mots au total** |
| `bio[1]` | deuxième paragraphe | à la suite | facultatif : supprimer la ligne s'il n'y en a qu'un |
| `portrait.src` | chemin d'image servi par le site | cadre du portrait (232 px desktop) | ex. `/data/images/portrait.jpg`. Déposer le fichier dans `public/data/images/` (ou `references/` + build). Tant que c'est un `TODO`, un cadre vide est affiché. |
| `portrait.alt` | description pour lecteurs d'écran | attribut `alt` | décrire la scène, pas « portrait de l'artiste » |
| `portrait.caption` | une ligne | légende sous le portrait | lieu, année, crédit photo |
| `exhibitions[]` | **une ligne par exposition** | section « Expositions », liste | format : `année · intitulé · lieu, ville` — ex. `2019 · « Nom de l'exposition » · Galerie X, Ville`. Ordre : du plus récent au plus ancien. Autant de lignes que nécessaire ; supprimer la ligne `TODO` quand la première vraie est ajoutée. |
| `press[]` | **une ligne par article** | section « Presse », liste | format : `média · « titre » · date (URL facultative)`. Si aucune presse : supprimer la ligne `TODO:` et laisser `[]` — la section affichera une réserve. |
| `contact.email` | une adresse e-mail valide | ligne de contact (haut de page) **et** bouton « Écrire à l'artiste » de la fin de visite | **seule source du lien `mailto:`**. Tant que c'est un `TODO`, aucun lien n'est fabriqué. |
| `contact.mention` | une ligne courte | à droite de l'adresse | ex. `Œuvres disponibles`. N'apparaît **que** si elle est remplie. Laisser en `TODO` pour ne rien afficher. |

## B. `data/works/*.json` (15 fiches)

| Champ | Format attendu | Où ça s'affiche | Remarque |
|---|---|---|---|
| `year` | **nombre** (année sur 4 chiffres) | fiche : ligne « Année » ; légende de la scène ; index ; lightbox | Aujourd'hui : `"TODO: année à fournir — année de réalisation de l'œuvre"`. Remplacer par `1998` (sans guillemets). Une année inconnue peut rester en `TODO` : la fiche dira « à fournir ». |
| `availability` | texte court, une ligne | fiche : ligne « Disponibilité » (pleine largeur) | ex. `Œuvre disponible`, `Collection particulière`, `Non à la vente`. Facultatif : si l'artiste ne souhaite pas l'indiquer, laisser le `TODO` (affichera « à fournir ») ou supprimer le champ. |

Fichiers concernés :

```
data/works/architecture-ocre.json      data/works/maison-blanche.json
data/works/baigneuse-eau-claire.json   data/works/maison-toit-rouge.json
data/works/baigneuse-piscine.json      data/works/marina-bleue.json
data/works/chalet-montagne.json        data/works/village-neige.json
data/works/deux-arbres.json            data/works/voilier-ancrage.json
data/works/etudes-voiliers.json        data/works/voiliers-port.json
data/works/facades-ocres.json
data/works/ferme-chaume.json
data/works/littoral-minimal.json
```

Les autres champs (`title`, `medium`, `dimensions`, `size`, `description`, `room`,
`order`, `image`) ne sont pas touchés par C3.

## C. Facultatif — ce qui n'est pas encore posé

| Sujet | État | Ce qu'il faudrait |
|---|---|---|
| Prix | **non posé** (l'arbitrage C3 parle de disponibilité) | un champ `price` par œuvre, à ajouter si l'artiste le souhaite |
| Permalien d'œuvre | chantier C0 (`?w=<slug>`) | rien à fournir |
| Photo de l'atelier, vues d'accueil | non prévu | une ou deux images, même mécanisme que `portrait.src` |

## D. Contrôle après remplissage

```bash
node scripts/build-data.mjs          # reconstruit public/data/{artist,works}.json
grep -rn "TODO" data/                # doit ne plus rien renvoyer (sauf champs volontairement vides)
grep -rn "2026" data/ src/ index.html # doit ne rien renvoyer
```

Puis, dans le navigateur : la page « L'artiste » (lien « L'artiste, le contact » de la
plaque), la fiche d'une œuvre (Année + Disponibilité), et la fin de visite
(« Écrire à l'artiste » doit être un vrai lien).
