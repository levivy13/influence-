#!/usr/bin/env python3
"""One day of the channel: pick (or write) an episode, render it, upload it, remember it.
   python daily.py short|long"""
import datetime as dt
import glob
import json
import os
import sys

from studio import engine, prompts, script

STATE = "state.json"


def main(kind):
    done = json.load(open(STATE)) if os.path.exists(STATE) else {}
    todo = [f for f in sorted(glob.glob(f"episodes/{kind[0]}*.txt")) if os.path.basename(f)[:-4] not in done]
    if todo:
        src = todo[0]
    elif os.environ.get("GEMINI_API_KEY"):
        from generate import generate
        src = generate(kind)
    else:
        raise SystemExit("No episode left and no GEMINI_API_KEY secret, so nothing new can be written.")
    ep = script.load(src)
    fn, d = engine.render(ep, "out")
    json.dump({k: ep.get(k) for k in ("id", "title", "description", "tags", "format")}, open(fn[:-4] + ".json", "w"), indent=1)
    open(fn[:-4] + "_ai-prompts.txt", "w").write(prompts.pack(ep))
    print(f"rendered {fn} ({d:.0f}s)")
    if not os.environ.get("YT_REFRESH_TOKEN"):
        print("YouTube is not connected: the video is only saved as a workflow artifact.")
        vid = None
    else:
        from upload import upload
        now = dt.datetime.now(dt.timezone.utc)
        at = now.replace(hour=15 if kind == "short" else 14, minute=0, second=0, microsecond=0)
        if at - now < dt.timedelta(hours=2):
            at += dt.timedelta(days=1)
        vid = upload(fn, at.strftime("%Y-%m-%dT%H:%M:%SZ"))
        print("scheduled https://studio.youtube.com/video/" + vid)
    done[ep["id"]] = {"date": dt.date.today().isoformat(), "youtube": vid}
    json.dump(done, open(STATE, "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
