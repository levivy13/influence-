"""Optional: turns an episode into copy-paste prompts for AI video tools (Veo, Kling, Runway...)."""
from .cast import CAST

STYLE = ("Cute glossy 3D animated cartoon for young children, original characters, soft rounded shapes, big expressive eyes, "
         "bright saturated colours, soft daylight, gentle camera, no text, no logos, nothing scary")


def pack(ep):
    size = "vertical 9:16" if ep["format"] == "short" else "horizontal 16:9"
    used = [k for k in CAST if any(k in s["chars"] for s in ep["scenes"])]
    out = [f"# {ep['title']}", "", "## 1. Character reference images (make these first, reuse them in every shot)"]
    out += [f"- {CAST[k]['name']}: {STYLE}. Full body character sheet of {CAST[k]['desc']}, small arms and legs, white gloves, plain background." for k in used]
    out += ["", "## 2. Shots"]
    n = 0
    for s in ep["scenes"]:
        who = ", ".join(CAST[k]["desc"] for k in s["chars"])
        for b in s["beats"]:
            if not b.get("say"):
                continue
            n += 1
            nm = CAST.get(b["who"], {}).get("name")
            props = ", ".join(p["icon"].replace("-", " ") for p in b.get("show", []))
            act = f"{nm} looks {b.get('mood', 'happy')}" + (f", {b['act']}ing" if b.get("act") else "") if nm else "wide shot of everyone"
            out.append(f"{n}. {STYLE}, {size}. Setting: {s['place']}. Characters: {who}. {act}." + (f" Visible: {props}." if props else "")
                       + (f" {nm} says: \"{b['say']}\"" if nm else f" Narrator (voice over): \"{b['say']}\""))
    return "\n".join(out) + "\n"
