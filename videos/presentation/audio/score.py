# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""Musique originale : cordes pincées, claviers doux, pulsation légère. 100 bpm, 11 mesures, 26,4 s."""
import json, os, sys
from pathlib import Path
import numpy as np, soundfile as sf
sys.path.insert(0, os.environ["MOTION_REEL_SKILL"] + "/scripts")
import dsp
from dsp import *
dsp.seed(2027)
F = Path(__file__).resolve().parent.parent
BPM, DUR, N = 100, 26.4, 44
drums, bass, music, cordes = (Bus(DUR, BPM) for _ in range(4))
D = ["D4", "F#4", "A4", "C#5"]; G = ["G3", "B3", "D4", "F#4"]; B = ["B3", "D4", "F#4", "A4"]; A = ["A3", "C#4", "E4", "B4"]
acc = [B, G, D, A, D, G, B, A, G, D]
bas = ["B1", "G1", "D2", "A1", "D2", "G1", "B1", "A1", "G1", "D2"]
beat = 60 / BPM
for m in range(10):  # la 11e mesure laisse résonner l'accord final
    n = acc[m]; b0 = 4 * m
    music.add(pad_chord(n, (8 if m == 9 else 4) * beat + .2, (700, 1500) if m < 3 else 1900, attack=.12, release=.4), b0, .16 if m < 3 else .2)
    if m >= 1: music.add(keys(n, (8 if m == 9 else 4) * beat), b0, .26)
    if 3 <= m < 9: music.add(keys(n, 1.4 * beat), b0 + 2.5, .14)
    motif = [0, 2, 1, 3, 2, 1, 3, 2] if m % 2 else [0, 1, 2, 3, 1, 2, 3, 1]
    if m < 9:
        for k, i in enumerate(motif):
            if m == 0 and k % 2: continue
            cordes.add(ks_pluck(hz(n[i]) * 2, .9, .55, .0), b0 + k * .5, (.3 if k % 4 == 0 else .2) * (.7 if m == 0 else 1), pan=.3 if k % 2 else -.25)
    else:
        for k, i in enumerate([0, 1, 2, 3]): cordes.add(ks_pluck(hz(n[i]) * 2, 1.8, .55, .0), b0 + k * .5, .28, pan=(-.3 + .2 * k))
for b in range(N):
    m = b // 4
    if m >= 9: break
    if m == 0:
        drums.add(hat(), b + .5, .05); continue
    if m < 3:
        drums.add(kick(soft=True), b, .45 if b % 2 == 0 else .0); drums.add(hat(), b + .5, .09, pan=.2)
    else:
        if b % 2 == 0 or b % 4 == 3: drums.add(kick(), b, .75 if b % 2 == 0 else .35)
        if b % 2 == 1: drums.add(clap(), b, .2, pan=.05)
        for s in (.25, .5, .75): drums.add(hat(), b + s, .13 if s == .5 else .05, pan=.25 if s == .5 else -.3)
    if m >= 2: bass.add(bass_note(bas[m], beat * (1.6 if b % 2 == 0 else .8), 700), b if b % 2 == 0 else b + .5, .5)
drums.add(kick(), 36, .8); drums.add(sub_drop(1.2, 70, 34), 12, .4); drums.add(sub_drop(1.4, 66, 30), 36, .35); bass.add(bass_note("D2", 2.0, 600), 36, .4)
duck = sidechain([b * beat for b in range(12, 36, 2)], drums.x.shape[1], .3, .12)
mix = drums.x + (bass.x + reverb(music.x, .35) + reverb(cordes.x, .4)) * duck
mix = mix[:, :int(DUR * SR)]
f = int(1.6 * SR); mix[:, -f:] *= np.linspace(1, 0, f) ** 2
mix *= 10 ** (-3 / 20) / np.abs(mix).max()
sf.write(F / "audio/music.wav", mix.T, SR, subtype="PCM_24")
g = {"bpm": BPM, "offset": 0.0, "period": beat, "beats": [round(i * beat, 5) for i in range(N + 1)], "downbeats": [round(i * 4 * beat, 5) for i in range(12)], "duration": DUR,
     "sections": [{"name": "question", "beat": 0}, {"name": "carte", "beat": 4}, {"name": "or", "beat": 12}, {"name": "ecrans", "beat": 17}, {"name": "publics", "beat": 29}, {"name": "logo", "beat": 34}]}
(F / "beats.json").write_text(json.dumps(g, indent=1)); print("ok", mix.shape)
