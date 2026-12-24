"""Bande-son synthétisée (aucun échantillon tiers, donc aucun droit d'auteur) et jamais répétée."""
import numpy as np

SR = 48000
BLOC, FONDU = 30, 2  # secondes


def _bruit(rng, n, gabarit):
    """Bruit stéréo mis en forme dans le domaine fréquentiel, d'écart-type 1."""
    f = np.fft.rfftfreq(n, 1 / SR)
    g = gabarit(np.maximum(f, 1))
    s = np.fft.irfft(np.fft.rfft(rng.standard_normal((2, n)).astype(np.float32)) * g, n)
    return s / s.std()


def _bande(bas, haut, pente=0.5):
    return lambda f: f ** -pente / np.sqrt(1 + (bas / f) ** 6) / np.sqrt(1 + (f / haut) ** 6)


def _lent(t, periodes, phase=0.0):
    """Modulation lente entre 0 et 1, continue sur toute la durée de la vidéo."""
    return .5 + .5 * np.mean([np.sin(2 * np.pi * t / p + phase * k + k) for k, p in enumerate(periodes, 1)], 0)


def _crepitement(rng, n):
    s = np.zeros((2, n), np.float32)
    # beaucoup de petits craquements, quelques gros éclats de bûche
    for debit, amp, duree in ((9, .035, .004), (1.6, .13, .010), (.12, .42, .028)):
        for d in rng.integers(0, n - SR // 4, rng.poisson(debit * n / SR)):
            m = int(duree * SR * 7 * rng.uniform(.5, 1.5))
            tau = duree * SR * rng.uniform(.4, 1.3)
            b = rng.standard_normal(m) * np.exp(-np.arange(m) / tau)
            b = np.convolve(b, np.ones(k := int(rng.integers(1, 9))) / k ** .5, "same")
            pan = rng.uniform(.3, .7)
            a = amp * rng.lognormal(0, .55)
            s[0, d:d + m] += a * (1 - pan) * 2 * b
            s[1, d:d + m] += a * pan * 2 * b
    return s


def _bloc(k, n, ambiances, graine):
    rng = np.random.default_rng([graine, k])
    t = k * BLOC + np.arange(n) / SR
    s = _crepitement(rng, n)
    s += _bruit(rng, n, _bande(35, 260, 1)) * (.035 + .035 * _lent(t, (2.3, 3.7, 7.1)))
    s += _bruit(rng, n, _bande(400, 5000, .6)) * .010
    if "vent" in ambiances:
        s += _bruit(rng, n, _bande(120, 700, .8)) * .055 * _lent(t, (13, 23, 41)) ** 1.6
    if "vagues" in ambiances:
        s += _bruit(rng, n, _bande(90, 3500, .7)) * (.012 + .10 * _lent(t, (9.5, 9.5, 14)) ** 3)
    if "clapotis" in ambiances:
        s += _bruit(rng, n, _bande(300, 1500, .6)) * .030 * _lent(t, (2.9, 4.3, 5.3)) ** 2.5
    if "grillons" in ambiances:
        for f, cad, dec, g in ((4300, .83, .0, (1, .35)), (4720, 1.07, .4, (.3, 1))):
            p = (t / cad + dec) % 1
            env = (p < .35) * np.sin(np.pi * np.clip(p / .35, 0, 1)) * (.5 + .5 * np.sin(2 * np.pi * 27 * t)) ** 2
            s += .010 * env * np.sin(2 * np.pi * f * t) * np.array(g)[:, None] * _lent(t, (37, 61))
    return s


def ecrire(flux, duree, ambiances, graine):
    """Écrit `duree` secondes de PCM s16 stéréo dans `flux`, par blocs fondus entre eux."""
    n, r = BLOC * SR, FONDU * SR
    rampe = np.sin(np.linspace(0, np.pi / 2, r))
    queue = np.zeros((2, r))
    reste = int(duree * SR)
    k = 0
    while reste > 0:
        s = _bloc(k, n + r, ambiances, graine)
        s[:, :r] = s[:, :r] * rampe + queue
        queue = s[:, n:] * rampe[::-1]
        s = np.tanh(s[:, :min(n, reste)] * 2.2) * .85
        flux.write((s.T * 32767).astype("<i2").tobytes())
        reste -= n
        k += 1
