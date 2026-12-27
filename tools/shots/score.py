"""What the site's drawings play: src/content/song.json, from the audio example and its notes. macOS (afconvert).

bands: loudness of bass, middle and treble, 16 values a second, 0 to 100, each against its own peak.
tracks: the eight written parts with [start, length, pitch, velocity], in seconds.
"""
import array, json, math, os, subprocess, sys, tempfile, wave
import smf
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
RATE, BEAT, BARS = 16, 60 / 160, 23
with tempfile.TemporaryDirectory() as d:
    subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@24000', '-c', '1', f'{ROOT}/src/audio/wet.m4a', f'{d}/w.wav'], check=True)
    w = wave.open(f'{d}/w.wav'); sr = w.getframerate(); pcm = array.array('h', w.readframes(w.getnframes()))
k = lambda f: 1 - math.exp(-2 * math.pi * f / sr)
kl, kh, step = k(260), k(1500), sr // RATE
l = l2 = m = m2 = 0.; e = [0., 0., 0.]; bands = [[], [], []]
for i, x in enumerate(pcm):
    l += kl * (x - l); l2 += kl * (l - l2); m += kh * (x - m); m2 += kh * (m - m2)
    for b, v in enumerate((l2, m2 - l2, x - m2)): e[b] += v * v
    if (i + 1) % step == 0:
        for b in range(3): bands[b].append(math.sqrt(e[b] / step))
        e = [0., 0., 0.]
bands = [[round((v / max(b)) ** .75 * 100) for v in b] for b in bands]
div, _, _, score = smf.read(f'{ROOT}/demo/anitrasdance.mid')
tracks = [[[round(s / div * BEAT, 3), round(n / div * BEAT, 3), p, v] for s, n, p, v in t['notes'] if s / div < BARS * 3] for t in score[1:9]]
json.dump(dict(bands=bands, tracks=tracks), open(f'{ROOT}/src/content/song.json', 'w'), separators=(',', ':'))
print(len(bands[0]), 'values a band,', [len(t) for t in tracks], 'notes')
