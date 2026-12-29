# RapSound 2D Studio

Éditeur de plateau 2D (React, TypeScript, Vite) : scènes, calques, animations, transitions, audio, vidéos, variables, et plateau public.

## Lancer en local

```bash
npm install
npm run dev
```

## Publier sur GitHub Pages

1. Envoyez le contenu de ce dossier à la racine d’un dépôt, sur la branche `main`, puis ajoutez le fichier fourni à part sous `.github/workflows/deploy.yml`.
2. Dans **Settings → Pages**, choisissez la source **GitHub Actions**.
3. Le workflow compile et publie le site.

## Projets

- **Exporter / Importer** (menu Projet) : un `.rapsound.zip` contient le projet et ses médias.
- **Vidéo** (menu Projet) : enregistre toutes les scènes, avec Chrome ou Edge sur ordinateur.
- **Variables** : remplacez textes, images, vidéos et pourcentages sans toucher aux animations.
- **Mes projets** : un projet par page, conservé dans le navigateur.
- **Page en ligne** : placez `duel.rapsound.zip` dans `public/projets/`, puis ouvrez `#plateau?projet=duel`.

Le stockage est local au navigateur : exportez vos projets pour les sauvegarder. Les fichiers placés dans `public/` sont publics.

## Structure

```
src/model    types et fabriques
src/engine   animation et audio
src/render   rendu du plateau
src/studio   interface de l’éditeur
src/state    stockage, export, publication
src/live     données du direct
src/public   plateau public
docs         intégration avec LIVE CONTROL
```
