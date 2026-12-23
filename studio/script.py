"""Parser and safety checks for the plain-text episode format (see episodes/*.txt)."""
import re

from .audio import MOODS, SFX
from .cast import CAST
from .draw import icon_name
from .stage import PLACES

FACE = {"normal", "happy", "joy", "sad", "angry", "scared", "surprised", "love", "sleepy"}
ACTS = {"jump", "dance", "spin", "shake", "nod", "faint", "grow", "shrink", "wave", "fly", "stand"}
BLOCK = re.compile(r"\b(kill\w*|die[sd]?|dead|death|blood\w*|gun\w*|knife|knives|murder\w*|sex\w*|naked|drunk|beer|wine|drugs?|suicid\w*|hate you|"
                   r"stupid|idiot|dumb|shut up|damn|hell|god|devil|weapon\w*|fat|ugly|cheat(ed|ing) on|pregnan\w*|"
                   r"peppa|paw patrol|cocomelon|bluey|elsa|pikachu|pokemon|disney|mickey|spider-?man|minecraft|roblox)\b", re.I)


class ScriptError(ValueError):
    pass


def _num(v):
    try:
        return float(v)
    except ValueError:
        return v


def _directives(b, src, err):
    for d in filter(None, (x.strip() for x in src.split(";"))):
        op, _, arg = d.partition(" ")
        arg = arg.strip()
        w = arg.split()
        if op == "show" and w:
            p = {"icon": icon_name(w[0])}
            for kv in w[1:]:
                k, _, v = kv.partition("=")
                p[k] = _num(v) if v else True
            b.setdefault("show", []).append(p)
        elif op == "hide":
            b.setdefault("hide", []).extend("all" if x == "all" else icon_name(x) for x in w or ["all"])
        elif op == "sfx":
            b.setdefault("sfx", []).extend(x for x in w if x in SFX)
        elif op in ("enter", "exit"):
            b.setdefault(op, []).extend(w)
        elif op == "count" and w:
            b["count"] = {"n": max(1, min(10, int(w[0]))), "icon": icon_name(w[1] if len(w) > 1 else "glowing-star")}
        elif op == "pause":
            b["pause"] = min(4.0, float(arg))
        elif op == "big":
            b["big"] = arg
        elif op in ("wide", "confetti"):
            b[op] = True
        elif op in ("mood", "act"):
            ok = FACE if op == "mood" else ACTS
            for kv in w:
                k, _, v = kv.partition("=")
                if v in ok and (k == "all" or k in CAST):
                    b.setdefault(op + "s", {})[k] = v
                else:
                    err.append(f"bad {op}: {kv}")
        else:
            err.append(f"unknown directive: {d}")


def parse(txt, eid):
    ep = {"id": eid, "scenes": [], "thumb": {}}
    err = []
    for n, raw in enumerate(txt.splitlines(), 1):
        ln = raw.strip()
        if not ln or ln.startswith("//"):
            continue
        if ln.startswith("@"):
            k, _, v = ln[1:].partition(":")
            k, v = k.strip(), v.strip()
            if k == "tags":
                ep[k] = [x.strip() for x in v.split(",") if x.strip()]
            elif k == "thumb":  # TEXT | chars | moods | icon
                q = [x.strip() for x in v.split("|")] + [""] * 4
                ep["thumb"] = {a: b for a, b in dict(text=q[0], chars=q[1].split(), moods=q[2].split(), icon=q[3] and icon_name(q[3])).items() if b}
            else:
                ep[k] = v
        elif ln.startswith("=="):
            q = [x.strip() for x in ln.strip("= ").split("|")] + [""] * 4
            bad = [k for k in q[1].split() if k not in CAST]
            if q[0] not in PLACES or bad:
                err.append(f"line {n}: unknown place or character {q[0]} {bad}")
            ep["scenes"].append({"place": q[0], "chars": q[1].split(), "music": q[2] if q[2] in MOODS else "happy",
                                 "song": "song" in q[3], "title_after": "title" in q[3],
                                 "dark": "dark" in q[3], "nomoon": "nomoon" in q[3], "beats": []})
        else:
            m = re.match(r"^(\w+|-)\s*(?:\(([^)]*)\))?\s*:\s*([^{]*)(?:\{(.*)\})?\s*$", ln)
            if not m or not ep["scenes"]:
                err.append(f"line {n}: cannot read: {ln[:60]}")
                continue
            who = "narrator" if m[1] == "-" else m[1]
            if who != "narrator" and who not in ep["scenes"][-1]["chars"]:
                err.append(f"line {n}: {who} is not in this scene")
            b = {"who": who}
            for x in (m[2] or "").replace(",", " ").split():
                b["mood" if x in FACE else "act"] = x
                if x not in FACE | ACTS:
                    err.append(f"line {n}: unknown mood/act {x}")
            if m[3].strip():
                b["say"] = m[3].strip()
            _directives(b, m[4] or "", err)
            ep["scenes"][-1]["beats"].append(b)
    for k in ("title", "format", "description"):
        if not ep.get(k):
            err.append(f"missing @{k}")
    if ep.get("format") not in ("short", "long"):
        err.append("@format must be short or long")
    if any(not s["beats"] for s in ep["scenes"]) or not ep["scenes"]:
        err.append("empty scene")
    hit = BLOCK.search(txt)
    if hit:
        err.append(f"blocked word for a kids channel: {hit[0]}")
    if err:
        raise ScriptError("; ".join(err[:12]))
    return ep


def load(fn):
    import os
    return parse(open(fn, encoding="utf-8").read(), os.path.splitext(os.path.basename(fn))[0])
