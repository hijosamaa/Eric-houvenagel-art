# Guide de mise en place — Page `/admin` gratuite sur Cloudflare Pages

Ce guide explique en **5 minutes** comment héberger le site **gratuitement (0 €/mois, sans carte bancaire)** sur **Cloudflare Pages** et activer la mise en ligne automatique depuis `/admin`.

---

## Étape 1 — Créer un jeton GitHub sécurisé (1 minute)

1. Connectez-vous sur [github.com](https://github.com) → photo de profil en haut à droite → **Settings**.
2. Tout en bas à gauche → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
3. Remplissez :
   - **Token name** : `eric-houvenagel-admin`
   - **Expiration** : `1 year` (ou `No expiration` si disponible)
   - **Repository access** → **Only select repositories** → choisissez `Eric-houvenagel-art`
   - **Permissions** → **Repository permissions** → **Contents** → **Read and write**
4. Cliquez sur **Generate token** et copiez la clé générée (elle commence par `github_pat_...`).

---

## Étape 2 — Déployer le site sur Cloudflare Pages gratuit (2 minutes)

1. Créez un compte gratuit sur [dash.cloudflare.com](https://dash.cloudflare.com) (aucune carte bancaire demandée).
2. Allez dans **Workers & Pages** → **Create** → onglet **Pages** → **Connect to Git**.
3. Sélectionnez le dépôt **`hijosamaa/Eric-houvenagel-art`**.
4. Réglages de build :
   - **Production branch** : `main` (ou `refonte-v2` tant que vous testez)
   - **Framework preset** : `Vite`
   - **Build command** : `npm run build`
   - **Build output directory** : `dist`
5. Cliquez sur **Save and Deploy**.

---

## Étape 3 — Ajouter les 4 réglages secrets dans Cloudflare Pages (1 minute)

Dans Cloudflare Pages → votre projet → **Settings** → **Environment variables** → **Add variable** (ajoutez-les dans **Production** et **Preview** si souhaité) :

| Nom de la variable | Valeur | Chiffrer (Encrypt) ? |
|---|---|---|
| `ADMIN_PASSWORD` | Le mot de passe simple choisi pour Eric | **Oui** |
| `GITHUB_TOKEN` | La clé `github_pat_...` copiée à l’étape 1 | **Oui** |
| `GITHUB_REPO` | `hijosamaa/Eric-houvenagel-art` | Non |
| `GITHUB_BRANCH` | `main` (ou `refonte-v2` en phase de test) | Non |

*(Optionnel)* : vous pouvez ajouter `SESSION_SECRET` (une phrase longue aléatoire) pour la signature des cookies de connexion.

Puis allez dans **Deployments** → menu `...` du dernier déploiement → **Retry deployment** pour que les nouvelles variables soient actives.

---

## Étape 4 — Utiliser `/admin`

1. Ouvrez `https://<votre-site>.pages.dev/admin` (ou cliquez sur le lien discret **« Gestion »** tout en bas du site).
2. Tapez le mot de passe choisi à l’étape 3.
3. Ajoutez une photo, ajustez les 4 ronds blancs pour recadrer ou redresser la toile, remplissez le titre et la série, puis cliquez sur **« Mettre en ligne maintenant »**.
4. Le tableau est envoyé automatiquement dans GitHub (`references/` + `data/works/`), Cloudflare reconstruit le site avec toutes les tailles d’images optimisées (WebP / AVIF) et met à jour **la page d’accueil ET la galerie 3D** en **~45 à 60 secondes**.

---

## Quotas gratuits Cloudflare Pages

- **Prix** : **0 €/mois**
- **Bande passante** : illimitée
- **Builds** : 500 par mois (largement suffisant ; les modifications, suppressions et réorganisations sont en plus regroupées en **1 seul envoi** grâce au bouton vert **« Enregistrer en ligne »**).
- **Sauvegarde** : 100 % des photos et fiches sont conservées en sécurité dans l’historique GitHub.
