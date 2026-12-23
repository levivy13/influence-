"""Voices (Kokoro, offline), procedural music and sound effects. Nothing here is sampled, so no copyright claims."""
import functools
import hashlib
import os
import re

import numpy as np

from .cast import CAST, NARRATOR
from .draw import CACHE

SR = 24000


@functools.lru_cache(1)
def _tts():
    from kokoro_onnx import Kokoro
    return Kokoro(os.path.join(CACHE, "kokoro-v1.0.onnx"), os.path.join(CACHE, "voices-v1.0.bin"))


def speak(who, line, pace=1.0):
    v = CAST.get(who, NARRATOR)
    line = re.sub(r"\s+", " ", line.replace("*", "")).strip()
    key = hashlib.sha1(f"{v['voice']}|{v['pitch']}|{v['speed'] * pace:.3f}|{line}".encode()).hexdigest()[:20]
    fn = os.path.join(CACHE, "tts", key + ".npy")
    if os.path.exists(fn):
        return np.load(fn)
    a, sr = _tts().create(line, voice=v["voice"], speed=v["speed"] * pace / v["pitch"], lang="en-gb" if v["voice"][0] == "b" else "en-us")
    assert sr == SR
    n = int(len(a) / v["pitch"])  # resample = higher, cuter voice at normal pace
    a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a)
    loud = np.where(np.abs(a) > .012)[0]
    if len(loud):
        a = a[max(0, loud[0] - 600):loud[-1] + 1800]
    rms = np.sqrt(np.mean(a[np.abs(a) > .02] ** 2)) if np.any(np.abs(a) > .02) else 1
    a = np.tanh(a * (.17 / rms) * 1.05).astype(np.float32)
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    np.save(fn, a)
    return a


def _t(d):
    return np.arange(int(d * SR)) / SR


def _hz(m):
    return 440 * 2 ** ((m - 69) / 12)


@functools.lru_cache(512)
def note(m, d, kind):
    t, f = _t(d), _hz(m)
    if kind == "marimba":
        a = (np.sin(2*np.pi*f*t) + .35 * np.sin(2*np.pi*4*f*t) * np.exp(-t*22)) * np.exp(-t * 6)
    elif kind == "bell":
        a = (np.sin(2*np.pi*f*t) + .4 * np.sin(2*np.pi*2.76*f*t) * np.exp(-t*5) + .2 * np.sin(2*np.pi*2*f*t)) * np.exp(-t * 2.6)
    elif kind == "uke":
        a = sum(np.sin(2*np.pi*f*k*t) / k ** 1.3 * np.exp(-t * (3.5 + 2*k)) for k in range(1, 7))
    elif kind == "bass":
        a = (np.sin(2*np.pi*f*t) + .3 * np.sin(4*np.pi*f*t)) * np.exp(-t * 2.6)
    else:  # pad
        a = sum(np.sin(2*np.pi*f*r*t) for r in (.997, 1, 1.003)) / 3 * np.minimum(1, t / .4) * np.minimum(1, (d - t) / .4)
    n = min(len(a), 120)
    a[:n] *= np.linspace(0, 1, n)
    a[-n:] *= np.linspace(1, 0, n)
    return a


@functools.lru_cache(16)
def drum(k):
    r = np.random.default_rng(3)
    if k == "kick":
        t = _t(.2)
        return np.sin(2*np.pi*(52*t + 9*(1 - np.exp(-t*30)))) * np.exp(-t * 18)
    t = _t(.09)
    n = np.diff(r.standard_normal(len(t) + 1))
    return n * np.exp(-t * (80 if k == "hat" else 38)) * (.22 if k == "hat" else .45)


#        bpm, chords (root midi, minor?), scale root, minor, instruments, drums
MOODS = {
    "happy": (120, [(60, 0), (67, 0), (69, 1), (65, 0)], "marimba", "uke", 1),
    "adventure": (132, [(62, 0), (69, 0), (71, 1), (67, 0)], "marimba", "uke", 1),
    "funny": (112, [(65, 0), (62, 1), (67, 1), (60, 0)], "marimba", "uke", 1),
    "mystery": (96, [(57, 1), (62, 1), (64, 1), (57, 1)], "marimba", "pad", .5),
    "sad": (72, [(57, 1), (65, 0), (60, 0), (67, 0)], "bell", "pad", 0),
    "calm": (76, [(60, 0), (65, 0), (57, 1), (67, 0)], "bell", "pad", 0),
    "party": (120, [(60, 0), (65, 0), (67, 0), (60, 0), (69, 1), (65, 0), (67, 0), (60, 0)], "bell", "uke", 1.4),
}


@functools.lru_cache(64)
def music(mood, dur, seed=0):
    bpm, ch, lead, comp, dr = MOODS.get(mood, MOODS["happy"])
    beat = 60 / bpm
    out = np.zeros(int((dur + 3) * SR))
    r = np.random.default_rng(seed + 11)

    def put(a, t, g):
        i = int(t * SR)
        if i < len(out):
            a = a[:len(out) - i]
            out[i:i + len(a)] += a * g
    motifs = [[(int(r.integers(0, 5)), b) for b in np.arange(0, 4, .5) if r.random() < .55] for _ in range(3)]
    bar = 0
    while bar * 4 * beat < dur:
        root, mi = ch[bar % len(ch)]
        tri = [root, root + (3 if mi else 4), root + 7]
        t0 = bar * 4 * beat
        put(note(root - 24, beat * 1.8, "bass"), t0, .5)
        put(note(root - 17, beat * 1.8, "bass"), t0 + 2 * beat, .38)
        if comp == "pad":
            for m in tri:
                put(note(m - 12, beat * 4, "pad"), t0, .13)
        else:
            for b in (1, 1.5, 3, 3.5):
                for j, m in enumerate(tri):
                    put(note(m, .5, "uke"), t0 + b * beat + j * .008, .10)
        if (bar // 4) % 4 != 3:
            pent = [tri[0], tri[1], tri[2], tri[0] + 12, tri[1] + 12]
            for deg, b in motifs[(bar // 2) % 3]:
                put(note(pent[deg] + 12, 1.0, lead), t0 + b * beat, .17)
        if dr:
            for b in (0, 2):
                put(drum("kick"), t0 + b * beat, .5 * dr)
            for b in (1, 3):
                put(drum("clap"), t0 + b * beat, .22 * dr)
            for b in np.arange(0, 4, .5):
                put(drum("hat"), t0 + b * beat, .12 * dr)
        bar += 1
    out = out[:int(dur * SR)]
    n = min(len(out) // 2, int(.5 * SR))
    out[:n] *= np.linspace(0, 1, n)
    out[-n:] *= np.linspace(1, 0, n)
    return out / (np.max(np.abs(out)) + 1e-6)


SFX = ["pop", "boing", "whoosh", "sparkle", "tada", "thud", "splash", "oops", "ding", "magic", "drumroll", "giggle"]


@functools.lru_cache(32)
def sfx(name):
    r = np.random.default_rng(5)

    def sweep(f0, f1, d, k=0.0, vib=0):
        t = _t(d)
        f = f0 * (f1 / f0) ** (t / d) * (1 + vib * np.sin(2*np.pi*13*t))
        return np.sin(2*np.pi*np.cumsum(f) / SR) * np.exp(-t * k) * np.minimum(1, (d - t) / .02)

    def seq(ms, gap, kind="bell", d=.9):
        o = np.zeros(int((gap * len(ms) + d + .1) * SR))
        for i, m in enumerate(ms):
            a = note(m, d, kind)
            j = int(i * gap * SR)
            o[j:j + len(a)] += a
        return o
    if name == "pop":
        a = sweep(320, 1100, .1, 14)
    elif name == "boing":
        a = sweep(150, 420, .55, 4, .16)
    elif name == "whoosh":
        t = _t(.5)
        a = np.convolve(r.standard_normal(len(t)), np.ones(14) / 14, "same") * np.sin(np.pi * t / .5) ** 2 * 2
    elif name == "sparkle":
        a = seq([84, 88, 91, 96, 100], .06)
    elif name == "magic":
        a = seq([72, 76, 79, 83, 84, 88, 91, 95, 96], .05)
    elif name == "tada":
        a = np.concatenate([sum(note(m, .2, "uke") for m in (67, 71, 74)), sum(note(m, 1.1, "uke") + .5 * note(m, 1.1, "bell") for m in (72, 76, 79, 84))])
    elif name == "thud":
        a = sweep(130, 42, .35, 9)
    elif name == "splash":
        t = _t(.7)
        a = np.convolve(r.standard_normal(len(t)), np.ones(5) / 5, "same") * np.exp(-t * 6) * np.minimum(1, t / .02)
    elif name == "oops":
        a = np.concatenate([sweep(392, 370, .2, 2), sweep(330, 311, .2, 2), sweep(262, 165, .55, 2, .03)])
    elif name == "ding":
        a = seq([88], .1, d=1.2)
    elif name == "drumroll":
        t = _t(1.3)
        a = r.standard_normal(len(t)) * (.4 + .6 * (np.sin(2*np.pi*22*t) > 0)) * (t / 1.3) * .5
    else:  # giggle
        a = np.concatenate([np.concatenate([sweep(620 + 60 * (i % 2), 480, .09, 6), np.zeros(900)]) for i in range(6)])
    return (a / (np.max(np.abs(a)) + 1e-6)).astype(np.float32)
