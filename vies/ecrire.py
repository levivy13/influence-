#!/usr/bin/env python3
"""GEMINI_API_KEY=... python -m vies.ecrire "Joseph Bologne, chevalier de Saint-George"
Writes a draft episode. Dates and facts must be checked by a human before publishing."""
import glob
import os
import re
import sys

from generate import ask
from studio import audio, draw
from . import film
from .sets import PAL, PLACES

EX = os.path.join(draw.ROOT, "vies", "episodes", "v01-vidocq.txt")


def prompt(who):
    return f"""Tu écris la chaîne YouTube « Destin Volé » : la vie entière d'un VRAI personnage historique, racontée au spectateur à « tu ».
Écris l'épisode sur : {who}. Même format EXACT que l'exemple.

Méthode :
- Prologue sans titre : première phrase « Si tu naissais dans la peau de X, tu ... », puis 3 à 4 images fortes de sa vie, puis « Mais pour l'instant, tu es un bébé ».
- 9 à 12 chapitres datés. 130 à 160 phrases, 1450 à 1700 mots, une image par phrase. Phrases de 5 à 20 mots, orales, au présent.
- Plante au moins 3 détails (« retiens ce nom ») et fais-les revenir plus tard.
- Chaque chapitre finit sur un retournement ou une menace. Alterne phrase longue et phrase choc.
- Dernier chapitre : la mort, puis une phrase qui résume la vie, puis une question ouverte qui divise.
- FAITS : seulement des faits établis. Si une anecdote est douteuse, dis-le dans le texte (« on raconte que »). N'invente ni date, ni dialogue, ni chiffre.
- Pas de détail sanglant ni sexuel, pas d'insulte. Rien sur une personne vivante ou morte depuis moins de 70 ans.

Décors : {', '.join(PLACES)}. Lumières : {', '.join(PAL)}. Musiques : tension, drame, cavale, gloire.
Humeurs : {', '.join(sorted(film.MOOD))}. Poses : {', '.join(sorted(film.POSE))}. Sons : {', '.join(audio.SFX)}. Icônes : noms Noto emoji en anglais.
Personnages (@p) : age bebe|enfant|ado|adulte|vieux, hair brun|noir|blond|roux|gris|blanc, cut court|long|femme|fou|rase|chauve, hat bicorne|haut|bonnet|casquette|voile|chef, beard barbe|moustache|favoris|sale, extra boutons|robe|raye|tablier|medaille, skin/coat/under/pants/hatc en #hex, foulard=1, chaines=1. Donne une couleur de peau fidèle.

Exemple :
{open(EX, encoding='utf-8').read()}
Réponds uniquement avec le texte de l'épisode."""


def main(who):
    base, note = prompt(who), ""
    num = len(glob.glob(os.path.join(draw.ROOT, "vies", "episodes", "v*.txt"))) + 1
    slug = re.sub(r"[^a-z0-9]+", "-", who.lower()).strip("-")[:30]
    fn = os.path.join(draw.ROOT, "vies", "episodes", f"v{num:02d}-{slug}.txt")
    for i in range(5):
        open(fn, "w", encoding="utf-8").write(re.sub(r"^```\w*\n|\n?```\s*$", "", ask(base + note).strip()) + "\n")
        try:
            ep = film.parse(fn)
            for k in ("title", "description", "tags", "thumb", "thumbsets"):
                assert ep.get(k), f"@{k} manque"
            d = film.build(ep)["total"]
            assert 485 <= d <= 900, f"durée {d:.0f} s, il faut entre 485 et 900 s"
            film.thumbnail(ep, os.devnull)
            break
        except (AssertionError, SystemExit, ValueError, KeyError, IndexError, TypeError, StopIteration) as e:
            print(f"essai {i + 1} refusé : {e}", file=sys.stderr)
            note = f"\n\nTa version précédente a été refusée : {e}. Réécris l'épisode complet corrigé."
    else:
        os.remove(fn)
        raise SystemExit("aucun épisode valable après 5 essais")
    print("\nÀ VÉRIFIER AVANT PUBLICATION\n" + ask("Liste chaque date, chiffre et fait de ce script, avec : sûr, douteux ou faux, et pourquoi en une ligne.\n\n" + open(fn, encoding="utf-8").read()), file=sys.stderr)
    print(fn)


if __name__ == "__main__":
    main(sys.argv[1])
