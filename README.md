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
| **Planning & automatisation** | Planning des posts, plan de recyclage automatique (autres plateformes, puis reposts à J+14 et J+45 aux meilleurs horaires), rappels par notification et export vers ton agenda (.ics). |
| **Mes données** | Sauvegarde et restauration en JSON, import de vidéos en CSV. |

### Limites actuelles

- **Les statistiques se saisissent à la main** (ou par import CSV). Les plateformes ne laissent pas un site lire les stats d'un compte sans connexion à leurs API officielles.
- **Pas de publication automatique.** Il faut un serveur relié aux API officielles : YouTube Data API, Instagram Graph API, TikTok Content Posting API (à faire valider par TikTok). Snapchat n'a pas d'API publique de publication.
- Les repères (durées, taux d'engagement…) sont des ordres de grandeur indicatifs. Les meilleurs horaires deviennent personnels dès que tu as au moins 5 vidéos datées sur une plateforme.
