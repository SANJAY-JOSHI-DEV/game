"""Steady engine loops out of recordings of engines that rev up and down.

A stretch of a recording is given with the range its firing frequency lies in. The firing frequency is followed through it,
the stretch is replayed so that the frequency stays put (every stroke, with its own small differences, is kept), pieces are
joined stroke on stroke, the tone is moved part of the way towards one curve per car, and the end is closed on the beginning
after a whole number of four-stroke cycles. All loops start at the same point of the stroke, so the player can cross-fade
them without the strokes working against each other.
"""
import numpy as np
from scipy import signal

SR = 44100
CYCLE = 8  # loops hold whole groups of this many firings: two rounds of a four-cylinder, one of an eight-cylinder


def follow(x, lo, hi, per=1, hop=.01):
    """Firing frequency every `hop` seconds: the smoothest path through the sums over the lines of the spectrum.
    `per`: lines per firing. 1 = only the firings and their harmonics; 4 or 8 = every cylinder sounds different and the lines
    of the whole four-stroke cycle are used, which is surer for an uneven engine."""
    win, orders = (.16, 10) if per == 1 else (.32, 6 * per)
    s = SR / 8
    y = signal.resample_poly(x, 1, 8)
    n, w, h = 4096, int(win * s), int(round(hop * s))
    fr = np.geomspace(lo, hi, max(12, int(np.log(hi / lo) / np.log(1.004))))
    N = max(1, (len(y) - w) // h)
    f = np.fft.rfftfreq(n, 1 / s)
    E = np.zeros((N, len(fr)))
    for i in range(N):
        S = np.abs(np.fft.rfft(y[i * h:i * h + w] * np.hanning(w), n)) + 1e-9
        L = np.log(S + S.mean() * .02)
        L = np.maximum(L - np.convolve(np.pad(L, 30, 'edge'), np.ones(61) / 61, 'valid'), -.5)
        for m in range(1, orders + 1):
            E[i] += np.interp(fr * m / per, f, L) / m ** .35 - (.35 * np.interp(fr * (m + .5) / per, f, L) / m ** .35 if per > 1 else 0)
    cost, back = E[0].copy(), np.zeros(E.shape, int)
    for i in range(1, N):
        best, arg = np.full(len(fr), -1e9), np.zeros(len(fr), int)
        for d in range(-5, 6):
            c = np.full(len(fr), -1e9)
            a, b = max(0, d), len(fr) + min(0, d)
            c[a:b] = cost[a - d:b - d] - .25 * abs(d)
            u = c > best
            best[u], arg[u] = c[u], np.nonzero(u)[0] - d
        cost, back[i] = best + E[i], arg
    p = np.zeros(N, int)
    p[-1] = cost.argmax()
    for i in range(N - 1, 0, -1):
        p[i - 1] = back[i][p[i]]
    return np.arange(N) * h / s + win / 2, signal.savgol_filter(fr[p], min(21, N - (N + 1) % 2), 2) if N > 25 else fr[p]


def replay(x, speed):
    """x played at a changing speed (one value per sample)."""
    at = np.cumsum(speed)
    at = np.concatenate([[0], at])[:-1]
    out = np.arange(0, at[-1])
    where = np.interp(out, at, np.arange(len(x)))
    up = signal.resample_poly(x, 4, 1)
    return np.interp(where * 4, np.arange(len(up)), up)


def drift(y, hz):
    """How far the strokes still run ahead or behind, in cycles, from the strongest of the first harmonics."""
    t = np.arange(len(y)) / SR
    lp = signal.butter(2, min(7, hz / 6), fs=SR, output='sos')
    z = [signal.sosfiltfilt(lp, y * np.exp(-2j * np.pi * hz * k * t)) for k in (1, 2, 3)]
    k = int(np.argmax([np.median(np.abs(q)) for q in z]))
    return np.unwrap(np.angle(z[k])) / (2 * np.pi * (k + 1))


def still(x, lo, hi, hz, per=1):
    """The stretch with its firing frequency held at `hz`."""
    t, p = follow(x, lo, hi, per)
    y = replay(x, np.interp(np.arange(len(x)) / SR, t, p) / hz)
    d = drift(y, hz)
    # speed up where the strokes lag; the phase of the harmonics is then straight
    y = replay(y, np.clip(1 + np.gradient(d) * SR / hz, .9, 1.1))
    e = np.sqrt(signal.sosfiltfilt(signal.butter(1, 1.6, fs=SR, output='sos'), y * y).clip(1e-9))
    return y / np.maximum(e, e.max() * .05), p


def join(parts, hz):
    """Pieces one after another, each moved to where its strokes fit the one before."""
    out = parts[0]
    for q in parts[1:]:
        X, room = int(.12 * SR), int(CYCLE / 2 * SR / hz)
        if len(q) < X + room + 100 or len(out) < X:
            continue
        c = signal.correlate(q[:X + room], out[-X:], 'valid')
        i = int(np.argmax(c))
        k = np.linspace(0, np.pi / 2, X)
        out = np.concatenate([out[:-X], out[-X:] * np.cos(k) + q[i:i + X] * np.sin(k), q[i + X:]])
    return out


def tone(x, curve, most):
    """Moves the average spectrum towards `curve` ({Hz: dB}) by at most `most` dB."""
    f, P = signal.welch(x, SR, nperseg=8192)
    c = np.geomspace(28, 15000, 44)
    band = np.array([10 * np.log10(P[(f >= a / 1.26) & (f < a * 1.26)].mean() + 1e-16) for a in c])
    want = np.interp(np.log(c), np.log(list(curve)), list(curve.values()))
    d = want - band
    mid = (c > 90) & (c < 1500)
    d = np.clip(d - np.median(d[mid]), -most, most)
    d = np.convolve(np.pad(d, 1, 'edge'), [.25, .5, .25], 'valid')
    grid = np.linspace(0, SR / 2, 2049)
    fir = signal.firwin2(4095, grid, 10 ** (np.interp(np.log(np.maximum(grid, 1)), np.log(c), d) / 20), fs=SR)
    return signal.fftconvolve(x, fir, 'same')


def close(y, hz, seconds):
    """A loop of whole cycles starting where a stroke starts. Returns the loop and its exact frequency."""
    cyc = CYCLE * SR / hz
    X = int(.2 * SR)
    most = int(min(seconds * SR, len(y) - X - cyc - 2) // cyc)
    if most < 2:
        raise ValueError(f'only {len(y) / SR:.2f} s of engine at {hz} Hz')
    best, at, m = -9, 0, most
    for n in range(max(2, int(most * .72)), most + 1):  # a little shorter if the ends then fit better
        L = int(round(n * cyc))
        for a in range(0, int(len(y) - L - X), max(1, int(cyc / 32))):
            u, v = y[a:a + X:2], y[a + L:a + L + X:2]
            c = float((u * v).sum() / np.sqrt((u * u).sum() * (v * v).sum() + 1e-12))
            if c - .3 * (1 - n / most) > best:
                best, at, m = c - .3 * (1 - n / most), a, n
    L = int(round(m * cyc))
    u, v = y[at:at + X], y[at + L:at + L + X]
    best = float((u * v).sum() / np.sqrt((u * u).sum() * (v * v).sum() + 1e-12))
    s = y[at:at + L + X]
    k = np.linspace(0, 1, X)
    # strokes that match add up as amplitudes, unrelated noise as power
    n = np.sqrt(k * k + (1 - k) ** 2 + 2 * k * (1 - k) * max(0, best))
    out = s[:L].copy()
    out[:X] = (s[L:L + X] * (1 - k) + s[:X] * k) / n
    hz = CYCLE * m * SR / L
    ph = np.angle((out * np.exp(-2j * np.pi * hz * np.arange(L) / SR)).sum())
    return np.roll(out, int(round(ph / (2 * np.pi) * SR / hz))), hz, best


def spike(x):
    """How much of the sound between 80 and 1500 Hz stands in lines (dB between the peaks and what lies between them)."""
    f, P = signal.welch(x, SR, nperseg=min(len(x), 32768))
    m = (f > 80) & (f < 1500)
    return float(10 * np.log10(np.percentile(P[m], 98) / np.percentile(P[m], 35)))


def layer(load, spec):
    """One loop from a recipe: hz, seconds, parts [(weight, [(file, from, to, lowest, highest[, lines per firing]), ...]), ...], curve, most."""
    hz, total = spec['hz'], None
    for weight, cuts in spec['parts']:
        got = []
        for f, a, b, lo, hi, *per in cuts:
            x = load(f)[int(a * SR):int(b * SR)]
            x = signal.sosfilt(signal.butter(2, 24, 'highpass', fs=SR, output='sos'), x)
            y, p = still(x, lo, hi, hz, *per)
            got.append(y[int(.06 * SR):-int(.06 * SR)])
            if spec.get('say'):
                print(f'    {f} {a}-{b}: {p.min():.0f}..{p.max():.0f} Hz, {len(y) / SR:.2f} s, lines {spike(y):.0f} dB')
        y = tone(join(got, hz), spec['curve'], spec.get('most', 10))
        if total is None:
            total = weight * y / y.std()
        else:
            n = min(len(total), len(y))
            t = np.arange(n) / SR
            a, b = (np.angle((q[:n] * np.exp(-2j * np.pi * hz * t)).sum()) for q in (total, y))
            y = np.roll(y / y.std(), int(round((b - a) / (2 * np.pi) * SR / hz)))
            total = total[:n] + weight * y[:n]
    out, hz, fit = close(total, hz, spec['seconds'])
    if spec.get('say'):
        print(f'  -> {len(out) / SR:.2f} s at {hz:.3f} Hz, ends fit {fit:.2f}, lines {spike(np.tile(out, 2)):.0f} dB')
    return out, hz
