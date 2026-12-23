#!/usr/bin/env python3
"""Measures the finished sprite files as a player would hear them. usage: python3 tools/sound/check.py [spectrogram.png]
Fails (exit 1) on clipping, a late attack, a step at a loop seam or classes that drifted apart."""
import json, os, re, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import SR, TARGET, loudness  # noqa: E402
from recipes import SPRITES  # noqa: E402

text = open(os.path.join(ROOT, 'src', 'audio', 'manifest.js')).read()
MARK = float(re.search(r'MARK = ([\d.]+)', text).group(1))
SOUNDS = {m[1]: json.loads(m[2]) for m in re.finditer(r'^  "(\w+)": (\{.*\}),$', text, re.M)}
decoded, bad, rows, strips = {}, [], {}, []


def sprite(name):
    if name not in decoded:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'assets', 'sound', name + '.mp3'), '-ac', '1', '-ar', str(SR),
                            '-f', 'f32le', '-'], capture_output=True, check=True)
        x = np.frombuffer(r.stdout, np.float32).astype(float)
        shift = np.argmax(np.abs(x[:int(SR * .2)])) / SR - MARK
        decoded[name] = x, shift
    return decoded[name]


for group, (_, specs) in SPRITES.items():
    for name, spec in specs.items():
        e = SOUNDS[name]
        x, shift = sprite(e['f'])
        cls = spec['class']
        takes = [x[int(round((a + shift) * SR)):int(round((a + shift + d) * SR))] for a, d in e['v']]
        lu = [loudness(t) for t in takes]
        peak = max(20 * np.log10(np.abs(t).max() + 1e-9) for t in takes)
        attack = 0
        seam = 0
        for t in takes:
            if e.get('loop'):
                # the jump across the seam, against the ordinary steps between neighbouring samples
                step = abs(t[0] - t[-1])
                seam = max(seam, step / (np.percentile(np.abs(np.diff(t)), 99.9) + 1e-9))
            elif name not in ('reload', 'treeFall', 'door', 'chest', 'cow', 'horse', 'drink', 'crack'):
                first = np.argmax(np.abs(t) > np.abs(t).max() * 10 ** (-26 / 20))
                attack = max(attack, 1000 * first / SR)
        S = np.abs(np.fft.rfft(np.concatenate(takes))) ** 2
        f = np.fft.rfftfreq(sum(map(len, takes)), 1 / SR)
        centroid = (S * f).sum() / S.sum()
        rows[name] = (cls, len(takes), sum(map(len, takes)) / SR, min(lu), max(lu), peak, attack, seam, centroid)
        if peak > -.3:
            bad.append(f'{name}: peak {peak:.1f} dB')
        if attack > 30:
            bad.append(f'{name}: attack after {attack:.0f} ms')
        if seam > 1.5:
            bad.append(f'{name}: loop seam step {seam:.1f}x')
        if abs(np.median(lu) - TARGET[cls]) > 4:
            bad.append(f'{name}: {np.median(lu):.1f} LUFS, class {cls} aims at {TARGET[cls]}')

print(f'{"sound":12s} {"class":7s} takes seconds  LUFS min/max  peak dB attack ms seam  centre Hz')
for n, r in rows.items():
    print(f'{n:12s} {r[0]:7s} {r[1]:5d} {r[2]:7.2f} {r[3]:6.1f} {r[4]:6.1f} {r[5]:8.1f} {r[6]:9.1f} {r[7]:4.1f} {r[8]:10.0f}')
size = sum(os.path.getsize(os.path.join(ROOT, 'assets', 'sound', f)) for f in os.listdir(os.path.join(ROOT, 'assets', 'sound')))
print(f'{len(rows)} sounds, {sum(r[1] for r in rows.values())} takes, {size / 1048576:.2f} MB')
print('\n'.join(['PROBLEMS:'] + bad) if bad else 'all checks passed')
sys.exit(1 if bad else 0)
