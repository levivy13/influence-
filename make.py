#!/usr/bin/env python3
"""python make.py episodes/x.txt ...   render videos into out/
   python make.py --check episodes/*.txt   only validate and print durations"""
import argparse
import json
import os
import time

from studio import engine, prompts, script


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--out", default="out")
    ap.add_argument("--still", type=float, nargs="*", help="only save frames at these seconds")
    a = ap.parse_args()
    for f in a.files:
        ep = script.load(f)
        t0 = time.time()
        if a.check or a.still:
            tl = engine.build(ep)
            print(f"{ep['id']}: {tl['total']:.1f}s, {sum(len(s['beats']) for s in tl['scenes'])} beats")
            if a.still:
                engine.mixdown(tl, os.devnull)
                os.makedirs(a.out, exist_ok=True)
                for t in a.still:
                    engine.still(tl, t, os.path.join(a.out, f"{ep['id']}_{t:g}.png"))
            continue
        fn, d = engine.render(ep, a.out)
        json.dump({k: ep.get(k) for k in ("id", "title", "description", "tags", "format")}, open(fn[:-4] + ".json", "w"), indent=1)
        open(fn[:-4] + "_ai-prompts.txt", "w").write(prompts.pack(ep))
        print(f"{fn}: {d:.0f}s of video in {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    main()
