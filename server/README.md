# Serveur de publication automatique

Tu envoies une vidéo une seule fois. Le serveur crée **une variante différente pour chaque publication**, puis la publie à l'heure prévue sur TikTok, Instagram Reels et YouTube Shorts. Pour Snapchat, il prépare la vidéo et la légende, mais tu publies à la main (voir plus bas).

## Ce que le serveur modifie automatiquement

Pour chaque publication :

- **une nouvelle accroche écrite sur la vidéo** pendant les 3 premières secondes (tu en donnes une liste, elles tournent) ;
- **le début et la fin coupés** de quelques dixièmes de seconde ;
- **un recadrage** (zoom de 3 à 12 %, décalé), une **vitesse** légèrement différente (±1 à 5 %), des **couleurs** retouchées (luminosité, contraste, saturation), le volume, et un **miroir** si tu l'autorises ;
- **une nouvelle légende** (autre première ligne, autre appel à l'action, hashtags mélangés) ;
- la vidéo est réencodée en 1080×1920 (9:16), avec un fond flou si l'original n'est pas vertical.

Plus le numéro du repost est élevé, plus les modifications sont fortes. La première publication peut partir sans modification.

> **Attention :** aucune modification ne garantit qu'une plateforme ne détectera jamais un repost. Leurs systèmes évoluent, et les reposts trop rapprochés comptent aussi comme du spam. Ce qui réduit le plus le risque :
> - une vraie nouvelle accroche (texte ou début différent) ;
> - au moins une semaine entre deux reposts sur la même plateforme ;
> - pas plus de 2 ou 3 reposts par vidéo.

## Analyse automatique de tes vidéos

Dès qu'un compte est connecté, le serveur récupère toutes les heures **toutes tes vidéos publiées**, même celles postées depuis ton téléphone, avec leurs statistiques. Elles apparaissent dans « Analyse vidéos » avec leur diagnostic, sans rien remplir. Les vidéos publiées par le serveur sont analysées dès leur mise en ligne (format, rythme du montage, luminosité, son), et leurs statistiques suivent à la synchro suivante.

| | Vues, j'aime, commentaires | Partages | Enregistrements | Temps de visionnage | Rétention à 3 s | Analyse du fichier |
|---|---|---|---|---|---|---|
| YouTube | ✔ | ✔ | — | ✔ | ✔ | si publiée par le serveur |
| Instagram | ✔ | ✔ | ✔ | ✔ | — | ✔ (téléchargée automatiquement) |
| TikTok | ✔ | ✔ | — | — (pas dans l'API) | — (pas dans l'API) | si publiée par le serveur |
| Snapchat | pas d'API : à ajouter à la main | | | | | |

Les statistiques détaillées de YouTube arrivent avec 1 à 2 jours de décalage. Le diagnostic se complète tout seul au fil des synchros, et l'appli garde l'historique des vues.

Pour profiter de la synchro, ouvre l'appli depuis le serveur (**http://localhost:3000**) et non depuis GitHub Pages. Les données de l'appli sont enregistrées dans le navigateur, séparément pour chaque adresse. Pour récupérer ce que tu as saisi sur GitHub Pages : « Mes données », puis Exporter là-bas et Importer ici.

## Installation

1. Installe [Node.js](https://nodejs.org) (version 18 ou plus) et **ffmpeg** :
   - Mac : `brew install ffmpeg`
   - Windows : `winget install ffmpeg`
   - Linux : `sudo apt install ffmpeg`
2. Dans un terminal :
   ```bash
   cd server
   npm install
   cp .env.example .env      # sous Windows : copy .env.example .env
   npm run dry-run           # mode test : variantes et planning, sans rien publier
   ```
3. Ouvre **http://localhost:3000/#/auto**.

Une fois les clés ajoutées (voir ci-dessous), lance `npm start` pour publier pour de vrai. **Le serveur doit rester allumé** pour publier à l'heure. S'il était éteint, les publications en retard partent dès qu'il redémarre.

## Clés développeur, plateforme par plateforme

Chaque plateforme impose de créer une « appli développeur » (gratuite) pour avoir le droit de publier par programme. Pour chacune, déclare l'adresse de retour affichée dans la page « Publication auto » (par exemple `http://localhost:3000/auth/youtube/callback`), puis copie les clés dans `server/.env` et redémarre le serveur.

Si une plateforme refuse une adresse en `http://localhost`, crée un tunnel https (par exemple `cloudflared tunnel --url http://localhost:3000`), mets son adresse dans `BASE_URL` et déclare-la.

### YouTube Shorts — possible
1. Sur [console.cloud.google.com](https://console.cloud.google.com), crée un projet et active **YouTube Data API v3** et **YouTube Analytics API**.
2. Dans « Écran de consentement OAuth », ajoute ton adresse Google comme utilisateur test.
3. Dans « Identifiants », crée un **ID client OAuth** de type « Application Web » avec l'adresse de retour.
4. Remplis `YOUTUBE_CLIENT_ID` et `YOUTUBE_CLIENT_SECRET`.

⚠ Tant que Google n'a pas validé ton projet (audit de l'API YouTube), **les vidéos envoyées restent privées**. Demande l'audit depuis la console pour publier en public.

### Instagram Reels — possible
1. Ton compte Instagram doit être **professionnel ou créateur** (Paramètres → Type de compte).
2. Sur [developers.facebook.com](https://developers.facebook.com), crée une appli, ajoute le produit **Instagram** et choisis « API avec connexion Instagram ».
3. Ajoute l'adresse de retour et les autorisations `instagram_business_basic`, `instagram_business_content_publish` et `instagram_business_manage_insights`, puis ton compte Instagram comme testeur (et accepte l'invitation dans l'appli Instagram).
4. Remplis `INSTAGRAM_APP_ID` et `INSTAGRAM_APP_SECRET`.

Limites : Instagram plafonne le nombre de publications par API par 24 h. Pour l'utiliser au-delà de tes propres comptes testeurs, l'appli doit passer la vérification de Meta.

### TikTok — sous conditions
1. Sur [developers.tiktok.com](https://developers.tiktok.com), crée une appli et ajoute **Login Kit** et **Content Posting API**, avec la publication directe activée.
2. Ajoute l'adresse de retour et les autorisations `user.info.basic`, `user.info.stats`, `video.publish` et `video.list`.
3. Remplis `TIKTOK_CLIENT_KEY` et `TIKTOK_CLIENT_SECRET`.

⚠ Tant que TikTok n'a pas validé ton appli (audit), **les vidéos sont publiées en privé (« moi uniquement »)**. Demande l'audit dans le portail développeur pour publier en public.

### Snapchat Spotlight — manuel
Snapchat ne propose pas d'API publique pour publier sur Spotlight. Le serveur crée quand même la variante et la légende. À l'heure prévue, la publication passe en « à poster à la main » : tu télécharges la vidéo, tu copies la légende, tu postes depuis l'appli Snapchat, puis tu cliques « C'est posté ».

## Où sont stockées les données ?

Tout est dans `server/data/` : les vidéos, les variantes et `db.json` (planning et jetons de connexion). Ce dossier et `.env` ne sont jamais envoyés sur GitHub (voir `.gitignore`).

Le serveur n'écoute que ton ordinateur (`127.0.0.1`). Ne l'expose pas sur Internet : il n'a pas de mot de passe.
