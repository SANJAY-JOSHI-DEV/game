#!/usr/bin/env python3
"""Numbers for a rendered drive beside a real one. usage: python3 tools/sound/compare.py name=file@from-to ...
lufs: loudness (loudest 400 ms and the average); share of the energy below 80 Hz, 80-1500 Hz (what a phone speaker carries) and above;
lines: how far the harmonics between 80 and 1500 Hz stand above what lies between them; rough: how much the loudness flutters 12-80 times a second;
repeat: how alike the loudness pattern is to itself 1 to 4 s later (1 = the same loop heard again)."""
import os, subprocess, sys
import numpy as np
from scipy import signal
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import SR, kweight, loudness  # noqa: E402

print(f'{"":26s} lufs max  mean  <80  80-1500  >1500  lines dB  rough  repeat')
for a in sys.argv[1:]:
    name, f = a.split('=')
    f, _, r = f.partition('@')
    t0, t1 = map(float, r.split('-')) if r else (0, 999)
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t0), '-t', str(t1 - t0), '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(float)
    q, P = signal.welch(x, SR, nperseg=8192)
    band = [P[(q >= u) & (q < v)].sum() / P[q > 20].sum() for u, v in ((20, 80), (80, 1500), (1500, 20000))]
    # short windows, because the revs move
    g, T, S = signal.spectrogram(x, SR, nperseg=8192, noverlap=4096)
    m = (g > 80) & (g < 1500)
    D = 10 * np.log10(S[m] + 1e-20)
    base = np.array([np.convolve(np.pad(d, 12, 'edge'), np.ones(25) / 25, 'valid') for d in D.T]).T
    lines = np.median(np.percentile(D - base, 97, axis=0))
    y = signal.sosfiltfilt(signal.butter(3, (80, 1500), 'band', fs=SR, output='sos'), x)
    e = signal.decimate(signal.decimate(np.abs(signal.hilbert(y)), 10), 8)
    s = SR / 80
    slow = signal.sosfiltfilt(signal.butter(2, 6, fs=s, output='sos'), e)
    rough = np.std(signal.sosfiltfilt(signal.butter(2, (12, 80), 'band', fs=s, output='sos'), e) / np.maximum(slow, slow.max() * .02))
    z = signal.sosfiltfilt(signal.butter(2, (1, 80), 'band', fs=s, output='sos'), e)
    c = [np.corrcoef(z[:-k], z[k:])[0, 1] for k in range(int(s), int(min(4 * s, len(z) * .6)))]
    mean = -.691 + 10 * np.log10((kweight(x) ** 2).mean() + 1e-20)
    print(f'{name:26s} {loudness(x):8.1f} {mean:5.1f} {band[0]:5.0%} {band[1]:7.0%} {band[2]:6.0%} {lines:8.1f} {rough:7.2f} {max(c) if c else 0:6.2f}')
