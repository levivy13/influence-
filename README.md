# Club des Clippeurs — étape 1

Application web (Next.js + Tailwind CSS) pour un club de clippeurs.
Cette première version tourne sur ton ordinateur avec de **fausses données**.

## Lancer le site

```bash
npm install      # une seule fois : télécharge les outils
npm run dev      # démarre le site
```

Puis ouvre http://localhost:3000 dans ton navigateur.
Pour arrêter : `Ctrl + C` dans le terminal.

## Voir le site sur ton téléphone

1. Ton téléphone et ton ordinateur doivent être sur le **même Wi-Fi**.
2. Lance `npm run dev:phone`.
3. Dans le terminal, repère la ligne `Network: http://192.168.x.x:3000`.
4. Tape cette adresse dans le navigateur de ton téléphone.

## Où sont les fichiers ?

| Fichier | Rôle |
| --- | --- |
| `src/data/fakeData.ts` | Toutes les fausses données (pseudo, classement, coffres, nom du créateur) |
| `src/app/profil/page.tsx` | Page Profil |
| `src/app/clips/page.tsx` | Page Mes clips (formulaire) |
| `src/app/classement/page.tsx` | Page Classement |
| `src/app/boutique/page.tsx` | Page Boutique |
| `src/components/BottomNav.tsx` | Barre de navigation du bas |
| `src/components/ui.tsx` | Cartes, badges de ligue, avatars |
| `src/lib/validateLink.ts` | Vérifie qu'un lien vient de TikTok, Instagram ou YouTube |
