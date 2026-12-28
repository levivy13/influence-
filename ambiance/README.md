# Chaîne d'ambiance « feu de bois »

`publier.yml` tourne le mercredi, le vendredi et le dimanche : il monte la prochaine vidéo de 2 h, l'envoie sur YouTube
en privé, puis la passe en public à 18 h (heure de Paris). Une scène déjà en ligne n'est jamais republiée.

## Mise en route (une seule fois, environ 20 min, faisable sur téléphone)

1. **Chaîne** : sur youtube.com, créez la chaîne, puis vérifiez votre numéro sur youtube.com/verify
   (obligatoire au-delà de 15 min et pour les miniatures).
2. **Projet Google** : sur console.cloud.google.com, créez un projet et activez « YouTube Data API v3 ».
3. **Écran de consentement OAuth** : type « Externe », puis **publiez l'application** (« En production »).
   En mode « Test », l'accès expire au bout de 7 jours.
4. **Identifiant OAuth** : type « Application Web », avec l'URI de redirection
   `https://developers.google.com/oauthplayground`. Notez l'ID client et le code secret.
5. **Jeton** : sur developers.google.com/oauthplayground, roue dentée → « Use your own OAuth credentials » → collez les deux
   valeurs. Portée à saisir : `https://www.googleapis.com/auth/youtube`. Autorisez avec le compte de la chaîne (l'écran
   « application non validée » est normal, c'est la vôtre), puis « Exchange authorization code for tokens ».
   Copiez le **refresh token**.
6. **Secrets GitHub** : Settings → Secrets and variables → Actions → `YT_CLIENT_ID`, `YT_CLIENT_SECRET`,
   `YT_REFRESH_TOKEN`. Ne les mettez jamais dans un fichier : ce dépôt est public.
7. Fusionnez la branche dans `main` : GitHub ne lance les tâches planifiées que depuis la branche par défaut.

Pour publier tout de suite : onglet Actions → « Publier une vidéo d'ambiance » → Run workflow.

## Ajouter des scènes

Les images sont calculées hors de GitHub (modèles lourds), puis la boucle est versionnée dans `boucles/`.

    python decors.py <sdxl.safetensors> <travail> <graine> <scene>
    python animer.py textes <modeles> <travail>
    python animer.py clips <modeles> <travail> decors <nb_clips> <scene>...
    python boucle.py <travail> <scene> boucles/<scene>.mp4

En 4K (la cheminée est faite ainsi), le décor passe d'abord par un croquis puis par un ajout de matière :

    python croquis.py <sdxl.safetensors> <decor.png> 2
    python detail4k.py <sdxl.safetensors> <decor.png> <decor_4k.png>
    python boucle.py <travail> <scene> boucles/<scene>.mp4 60 <decor_4k.png>

Ajoutez ensuite la scène dans `scenes.py` et `videos.json`, et sa miniature dans `miniatures/`.

Modèles : RealVisXL V5 Lightning (openrail++) et LTX-Video 2B 0.9.8 (usage commercial gratuit sous 10 M$ de revenus
annuels, avec obligation d'indiquer que le contenu est généré par IA : la description et l'étiquette YouTube le font).
