# influence-

Un outil pour progresser dans l'influence en analysant ce qui fonctionne sur les réseaux sociaux, afin de le reproduire et de l'automatiser.

## Influence Lab

Une appli web (en français) pour TikTok, Instagram Reels, Snapchat Spotlight et YouTube Shorts. Elle n'a pas besoin de serveur : ouvre `index.html` dans Chrome ou Edge, ou publie le dépôt avec GitHub Pages. Tes données restent dans ton navigateur.

| Module | Ce qu'il fait |
|---|---|
| **Tableau de bord** | Problèmes récurrents de tes vidéos, tendances à saisir, prochaines publications, meilleurs horaires. |
| **Ce qui marche par pays** | Formats, hashtags, sons, durées et horaires qui marchent dans chaque pays, un carnet de notes par pays, et les tendances qui montent ailleurs mais pas encore dans ce pays (à importer). |
| **Tendances** | Suivi des sons, hashtags, formats et défis : à partir de mesures régulières, l'appli calcule la vitesse de chaque tendance et la classe en émergente, en croissance, au pic ou en déclin. |
| **Analyse vidéos** | Diagnostic de tes vidéos et de celles des autres (accroche, rétention, engagement, partages, portée, durée, hashtags, horaire) avec des conseils concrets, plus une analyse technique du fichier vidéo dans le navigateur (format 9:16, résolution, rythme du montage, luminosité, silence au début, volume). L'onglet « Comparer » met tes vidéos face à celles des autres et propose une bibliothèque d'accroches. |
| **Optimiser un post** | Vérifie l'accroche, la légende, les hashtags et la durée avant publication, propose d'autres légendes, les meilleurs horaires et une checklist. |
| **Variantes & repost** | Crée des versions modifiées d'une vidéo pour la reposter : nouvelle accroche à l'écran, coupes, zoom, miroir, vitesse, couleurs, cadre, avec une légende différente. L'export se fait en MP4 ou WebM, sans rien envoyer en ligne. |
| **Planning** | Planning des posts, plan de recyclage (autres plateformes, puis reposts à J+14 et J+45 aux meilleurs horaires), rappels par notification et export vers ton agenda (.ics). |
| **Publication auto** | Tu envoies une vidéo une fois : le serveur (`server/`) crée une variante différente pour chaque publication (nouvelle accroche à l'écran, coupes, recadrage, vitesse, couleurs, nouvelle légende) et publie automatiquement sur TikTok, Instagram et YouTube aux dates prévues. Pour Snapchat, il prépare la publication, que tu fais à la main. Installation : voir [`server/README.md`](server/README.md). |
| **Analyse automatique** | Avec le serveur, tes vidéos publiées (même depuis ton téléphone) et leurs statistiques sont récupérées toutes les heures sur TikTok, Instagram et YouTube, puis analysées automatiquement. |
| **Mes données** | Sauvegarde et restauration en JSON, import de vidéos en CSV. |

### Limites actuelles

- **Les statistiques sont récupérées automatiquement** pour TikTok, Instagram et YouTube quand l'appli est ouverte depuis le serveur (`http://localhost:3000`). Sur GitHub Pages, la saisie reste manuelle, et les données ne sont pas partagées entre les deux adresses (utilise Exporter / Importer). TikTok ne fournit ni rétention ni temps de visionnage par API.
- **La publication automatique passe par les API officielles.** Il faut créer une appli développeur sur chaque plateforme. TikTok et YouTube publient en privé tant que ton appli n'a pas été validée par la plateforme. Snapchat n'a pas d'API de publication.
- **Les variantes réduisent le risque d'être pénalisé pour un repost, sans le supprimer.** Espace les reposts et change vraiment l'accroche.
- Les repères (durées, taux d'engagement…) sont des ordres de grandeur indicatifs. Les meilleurs horaires deviennent personnels dès que tu as au moins 5 vidéos datées sur une plateforme.
