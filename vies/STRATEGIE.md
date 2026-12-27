# Destin Volé : analyse et stratégie

Chiffres lus sur YouTube le 27 décembre 2026. Les dates de publication affichées par YouTube sont approximatives.

## IFNation (@ifnation-f4z) : 106 vidéos
| Levier | Ce que montrent les chiffres |
|---|---|
| Un seul moule de titre | « What If You… », 7 à 12 mots, compréhensible en une seconde |
| Fantasme de pouvoir | QI infini en bunker 3,4 M ; toutes les langues 3,3 M ; cuisine 2,1 M ; argent infini 1,9 M |
| Règle simple et chiffrée | « 1 $ à chaque mensonge » 1,5 M ; « 500 de charisme » 1,9 M |
| Ce qui marche moins | Savoir passif : « voir qui t'envie » 78 k, « voir la chance » 60 k, « voir qui a un crush » 21 k |
| Durée | Passage de 7-13 min à 18-22 min |
| Recyclage | Compilations de 3 h (496 k) et 6 h (494 k) « pour s'endormir » |
| Miniature | Même héros noir à sweat jaune, néon rose, une citation de 2 à 4 mots |

## Born in Lore (@Borninlore) : 17 vidéos
| Levier | Ce que montrent les chiffres |
|---|---|
| Communauté déjà passionnée | Ghost 8,7 M ; CJ 3,5 M ; Kratos 2,0 M ; Master Chief 1,7 M |
| Miniature avant / après | « AGE 0 » contre « BURIED ALIVE ». Geralt, seule des miniatures comparées sans avant / après : 85 k |
| Personnage à visage connu | Lucia (GTA 6), histoire inconnue : 32 k (mais publiée depuis peu) |
| Animation par code | Pas de générateur vidéo, donc coût presque nul |

### Le script de « Ghost » (8,7 M), décortiqué
- 2 097 mots en 13 min 18, soit environ 158 mots par minute.
- 0 à 15 s : les 4 pires moments de sa vie, puis « But right now, you're a baby. No mask, no gun ».
- Rappels : « Remember that laugh », « Remember the snake? ». Un détail planté revient plus tard.
- 10 chapitres. Passages les plus revus après le début : 10 min 06 (nouvelle vie) et 7 min 59 (vengeance).
- Fin sur une question sans réponse. 2 500 commentaires.
- Limite : personnages sous droits d'auteur. Une réclamation peut tout arrêter.

## La France
- « Et si tu avais un QI infini » est déjà pris par Lexo, Moi_h, Nako, Kiro, Un matin tu…, Le Labo des Et Si (87 k à 206 k).
- Born in Lore est déjà proposée en français : la copier, c'est l'affronter directement.
- TOI, chaîne au même format : 40,7 M, 7,5 M et 7,3 M sur trois vidéos.
- « Ta vie à chaque rang » marche aussi : Trace Écrite 315 k, Galon Zéro 304 k.

## Le créneau : la vie entière d'un vrai personnage
- « Your Life as Miyamoto Musashi » (Serious History) : 4,2 M.
- « Votre vie en tant qu'Élisabeth Ire » (In Their Shoes, chaîne anglophone) : 540 k.
- À l'inverse, « Your Life as a Roman Gladiator » ou « Born as a Samurai » : presque tous sous 1 k. **Il faut un nom, pas un métier.**
- En Chine, 歷史入夢 : « Si tu étais né sous les Song » 203 k, au format long pour s'endormir.
- Dans mes recherches, aucune chaîne française d'origine ne fait ce format en animation.
- Personnages historiques : pas de licence à payer, sujets sans fin, et public scolaire.

## La formule
1. Titre : « Et si tu naissais dans la peau de X ? | promesse ».
2. Miniature : page déchirée, deux moments opposés de la même vie, deux étiquettes.
3. Compteur d'âge toujours à l'écran : c'est la signature.
4. 8 à 12 min, 9 à 12 chapitres, une image par phrase.
5. 2 épisodes par semaine, vérifiés. Au bout de 10 épisodes, une compilation « pour s'endormir ».
6. Règle d'arrêt : après 10 épisodes, garder les 3 sujets les plus cliqués et faire leurs voisins.

## 20 premiers sujets
Vidocq (fait), Napoléon, le chevalier de Saint-George, Surcouf, Jeanne d'Arc, le général Dumas, Musashi, Yasuke, Cartouche, le chevalier d'Éon,
Spartacus, Barbe Noire, Marie-Antoinette, Raspoutine, Toussaint Louverture, Gengis Khan, Mandrin, Vercingétorix, Anne Bonny, Houdini.

## Commandes
```
python -m vies.film vies/episodes/v01-vidocq.txt     # vidéo, miniature, description avec chapitres
python -m vies.ecrire "Robert Surcouf"               # brouillon + liste des faits à vérifier (GEMINI_API_KEY)
```
