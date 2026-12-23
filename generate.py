#!/usr/bin/env python3
"""Ask Gemini for a brand new episode, then refuse it unless it parses, is safe and is long enough.
   GEMINI_API_KEY=... python generate.py short|long"""
import glob
import json
import os
import re
import sys
import urllib.request

from studio import engine, script
from studio.audio import MOODS, SFX
from studio.cast import CAST
from studio.stage import PLACES

MODEL = os.environ.get("GEMINI_MODEL", "gemini-flash-latest")


def ask(prompt, as_json=False):
    body = {"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"temperature": .2 if as_json else 1.0, "maxOutputTokens": 32000}}
    if as_json:
        body["generationConfig"]["responseMimeType"] = "application/json"
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                                 json.dumps(body).encode(), {"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
    r = json.load(urllib.request.urlopen(req, timeout=300))
    return "".join(p.get("text", "") for p in r["candidates"][0]["content"]["parts"])


def guide(kind):
    ex = "episodes/s01-nobody-picked-broc.txt" if kind == "short" else "episodes/l02-moon-went-missing.txt"
    old = [re.search(r"@title: (.*)", open(f, encoding="utf-8").read())[1] for f in sorted(glob.glob("episodes/*.txt"))][-60:]
    size = ("12 to 16 spoken lines, one or two scenes, 25 to 45 seconds. The first line must start the problem immediately. End on a twist or a warm surprise."
            if kind == "short" else
            "10 to 13 scenes and 145 to 175 lines, about 9 minutes. Cold open with the problem, the first scene has 'title' as its fourth field, "
            "at least 5 moments where the viewer answers or counts (use pause or count), one 'song' scene of 8 to 10 short rhyming lines, a calm ending.")
    return f"""You write "{engine.CHANNEL}", an original cartoon for children aged 3 to 7, in simple warm English.
Cast (use only these ids): {json.dumps({k: v['desc'] for k, v in CAST.items()})}
Write ONE new {kind} episode in EXACTLY the format of the example. Size: {size}

Format rules:
- Header lines: @title @format @description @tags @thumb (TEXT | two cast ids | two moods | icon){' @hook' if kind == 'short' else ' @card'}
- Scene: == place | cast ids, 2 to 4 | music | options among: song, title, dark (night-time version of an outdoor place), nomoon.  Places: {', '.join(PLACES)}. Music: {', '.join(MOODS)}
- Line: id(mood,action): speech {{directives}}   Use - as the id for the narrator. Speech must never contain curly braces.
- Moods: {', '.join(sorted(script.FACE))}. Actions: {', '.join(sorted(script.ACTS))}
- Directives, separated by ; : show icon x=0..1 y=0..0.6 size=0.5..2.5 | show icon by=id | hide all | sfx names | count N icon (N up to 10) | pause seconds (max 4) | big TEXT | enter ids | exit ids | mood id=mood | act id=action | wide | confetti
- Icons are Noto emoji names such as birthday-cake, soccer-ball, umbrella, key, rainbow. Sounds: {', '.join(SFX)}
- Only characters listed in the scene may speak. One speaker per line. Sentences under 14 words.

Story rules: a real plot with a clear want, a problem, a funny turn and a kind solution. Specific jokes, no filler, no lecture.
No violence, weapons, romance, body shaming, insults, real people, brands, existing characters, religion, politics, dangerous acts a child could copy,
no begging for likes or subscriptions, no clickbait that the story does not deliver.
Do not reuse the plot of any earlier episode: {json.dumps(old, ensure_ascii=False)}

Example:
{open(ex, encoding='utf-8').read()}
Return only the episode text."""


def review(txt):
    r = json.loads(ask("You are a strict children's TV editor. Judge this script for ages 3 to 7: safe, kind, no imitable danger, no existing characters or brands, "
                       "coherent plot that delivers what the title promises. Answer JSON {\"ok\": true or false, \"reason\": \"...\"}.\n\n" + txt, True))
    return r["ok"] is True, r.get("reason", "")


def generate(kind):
    base, note = guide(kind), ""
    num = max([int(m[1]) for f in glob.glob(f"episodes/{kind[0]}*.txt") if (m := re.match(kind[0] + r"(\d+)-", os.path.basename(f)))] + [0]) + 1
    for attempt in range(5):
        txt = re.sub(r"^```\w*\n|\n?```\s*$", "", ask(base + note).strip()) + "\n"
        try:
            t = re.search(r"@title: (.*)", txt)
            slug = re.sub(r"[^a-z0-9]+", "-", (t[1] if t else "x").lower()).strip("-")[:40].strip("-") or "episode"
            ep = script.parse(txt, f"{kind[0]}{num:02d}-{slug}")
            if ep["format"] != kind:
                raise ValueError(f"@format must be {kind}")
            tl = engine.build(ep)
            if kind == "short" and not 15 <= tl["total"] <= 58:
                raise ValueError(f"short lasts {tl['total']:.0f}s, it must be between 15 and 58s")
            ok, why = review(txt)
            if not ok:
                raise ValueError("editor refused: " + why)
        except (ValueError, KeyError, AttributeError) as e:
            print(f"attempt {attempt + 1} refused: {e}", file=sys.stderr)
            note = f"\n\nYour previous attempt was refused: {e}\nWrite a corrected full episode."
            continue
        fn = f"episodes/{ep['id']}.txt"
        open(fn, "w", encoding="utf-8").write(txt)
        return fn
    raise SystemExit("no acceptable episode after 5 attempts")


if __name__ == "__main__":
    print(generate(sys.argv[1]))
