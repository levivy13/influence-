# Juicy Town Tales 🍓🍌🥦

Une chaîne YouTube pour enfants (3 à 7 ans, en anglais) fabriquée automatiquement : histoire, voix, animation, musique, miniature, sous-titres, envoi.
Personnages originaux, musique calculée par le code, voix Kokoro (Apache 2.0), icônes Noto (Apache 2.0), police Baloo 2 (OFL).

## Mise en route (environ 30 minutes, une seule fois)

1. **Créer la chaîne** « Juicy Town Tales » sur YouTube, vérifier le numéro de téléphone, mettre `assets/avatar.png` et `assets/banner.jpg`.
2. **Première semaine à la main** : YouTube Studio > Créer > importer les vidéos, « Conçue pour les enfants : oui », programmer une date par jour. Titres et descriptions : fichiers `.json`.
3. **Activer l'automatisation** : fusionner cette branche dans `main` (GitHub ne lance les tâches planifiées que depuis la branche principale).
4. **Clé Gemini** (écrit les nouvelles histoires) : la créer sur aistudio.google.com, puis GitHub > Settings > Secrets and variables > Actions > `GEMINI_API_KEY`.
5. **Connexion YouTube** : sur console.cloud.google.com, créer un projet, activer « YouTube Data API v3 », écran de consentement **publié en production** (en mode test, l'accès expire au bout de 7 jours), identifiant OAuth « Application de bureau », télécharger le JSON. Puis sur ton ordinateur :
   ```
   pip install google-auth-oauthlib
   python connect_youtube.py client_secret.json
   ```
   Copier les trois lignes affichées dans les secrets GitHub.
6. **Audit YouTube** : tant que Google n'a pas validé le projet, une vidéo envoyée par l'API peut rester bloquée en privé. Formulaire : https://support.google.com/youtube/contact/yt_api_form. En attendant, ne pas remplir `YT_REFRESH_TOKEN` : les vidéos sont dans l'onglet Actions (« Artifacts »), à importer à la main.

## Ensuite, tout seul

| Quand (UTC) | Quoi |
|---|---|
| Tous les jours, 3 h 17 | 1 Short, publié à 15 h |
| Mercredi et samedi, 3 h 41 | 1 épisode de plus de 8 minutes, publié à 14 h |

La vidéo reste privée jusqu'à l'heure de publication : regarde-la avant. Les épisodes du dossier `episodes/` passent d'abord, puis Gemini en écrit de nouveaux. Un script est refusé s'il contient un mot interdit, s'il est trop court ou si la relecture le juge inadapté.

## Commandes

```
./setup.sh                               # installe tout (Linux)
python make.py episodes/s01*.txt         # fabrique une vidéo dans out/
python make.py --check episodes/*.txt    # vérifie et donne les durées
python generate.py short                 # écrit un nouvel épisode (GEMINI_API_KEY)
python daily.py long                     # la journée complète
```

Chaque rendu crée aussi `*_ai-prompts.txt` : des prompts plan par plan, à coller dans Veo, Kling ou Runway pour une version 3D.

## Argent : ce qu'il faut savoir

- Les vidéos pour enfants n'ont ni pub personnalisée ni commentaires. Elles rapportent donc moins par vue.
- YouTube refuse la monétisation des contenus répétitifs produits en masse. Des histoires vraiment différentes et une relecture humaine comptent plus que le volume.
- Déclarer « conçu pour les enfants » est obligatoire (COPPA). Le script le fait toujours.
