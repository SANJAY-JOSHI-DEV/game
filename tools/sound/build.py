#!/usr/bin/env python3
"""Cuts, cleans and packs the recordings into assets/sound and writes src/audio/manifest.js.

usage: python3 -I tools/sound/build.py <folder with the downloaded sources> [pack ...]   (see tools/sound/fetch.py)
With pack names only those are built and the others stay as they are.

Downloads are data only: nothing from them is run; ffmpeg decodes them. Needs ffmpeg, numpy, scipy.
"""
import fnmatch, json, math, os, re, subprocess, sys
import numpy as np
from scipy import signal

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.append(os.path.join(ROOT, 'tools', 'sound'))
import engine  # noqa: E402
from recipes import SPRITES  # noqa: E402
from sources import OGA, FREESOUND  # noqa: E402

# loudness aimed at per class (K-weighted, loudest 400 ms) and the highest sample allowed
TARGET = {'step': -27, 'cloth': -30, 'fight': -18, 'gun': -12, 'work': -19, 'item': -23, 'voice': -20,
          'animal': -20, 'ui': -22, 'car': -20, 'engine': -22, 'tyre': -24, 'bed': -27}
PEAK = 10 ** (-2 / 20)
CACHE = {}


def find(src, pattern):
    """The one source file that `slug/glob` names."""
    slug, _, pat = pattern.partition('/')
    base = os.path.join(src, slug)
    if slug == 'freesound':
        return os.path.join(base, pat + '.mp3')
    hits = []
    for root, _, files in os.walk(base):
        for f in files:
            rel = os.path.relpath(os.path.join(root, f), base)
            if '__MACOSX' not in rel and (fnmatch.fnmatch(f, pat) or fnmatch.fnmatch(rel, '*' + pat)):
                hits.append(os.path.join(root, f))
    if not hits:
        raise FileNotFoundError(pattern)
    return sorted(hits)[0]


def load(path):
    if path not in CACHE:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', path, '-t', '420', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                           capture_output=True)
        x = np.frombuffer(r.stdout, np.float32).astype(np.float64)
        if not len(x):
            raise ValueError('no sound in ' + path)
        CACHE[path] = x
    return CACHE[path]


def whole(src, name):
    """All of a long recording, for the engine loops."""
    path = find(src, name)
    if ('all', path) not in CACHE:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
        CACHE['all', path] = np.frombuffer(r.stdout, np.float32)
    return CACHE['all', path]


def envelope(x, ms=8):
    w = int(SR * ms / 1000)
    n = len(x) // w
    return np.sqrt(np.mean(x[:n * w].reshape(n, w) ** 2, axis=1) + 1e-20), w


def trim(x, floor=-38, lead=.003, onset=-28):
    """Starts where the sound starts and ends where its tail is gone."""
    if len(x) < SR * .001:
        raise ValueError('a take is shorter than 1 ms')
    if len(x) < SR * .02:  # interface ticks: keep whole
        return x
    peak = np.abs(x).max()
    on = np.nonzero(np.abs(x) > peak * 10 ** (onset / 20))[0]
    a = max(0, on[0] - int(SR * lead))
    e, w = envelope(x)
    live = np.nonzero(e > e.max() * 10 ** (floor / 20))[0]
    b = min(len(x), (live[-1] + 2) * w) if len(live) else len(x)
    return x[a:b]


def hits(x, k, longest, gap=.22, floor=-30):
    """The k clearest separate events of a longer recording (footsteps, shots, chirps), in their order."""
    e, w = envelope(x, 6)
    db = 20 * np.log10(e + 1e-12)
    # an onset rises well above what came just before
    before = np.array([db[max(0, i - 14):i].min() if i else -120 for i in range(len(db))])
    top = np.percentile(db, 99.5)
    cand = np.nonzero((db - before > 9) & (db > top + floor))[0]
    found = []
    for i in cand:
        if found and (i - found[-1][0]) * w < gap * SR:
            continue
        found.append((i, db[i:i + int(.12 * SR / w)].max()))
    if not found:
        return [trim(x[:int(longest * SR)])]
    mid = np.median([v for _, v in found])
    # the most typical ones: close to the middle loudness, neither a stumble nor a whisper
    best = sorted(found, key=lambda f: abs(f[1] - mid))[:k]
    out = []
    order = [f[0] for f in found]
    for i, _ in sorted(best):
        after = [j for j in order if j > i]
        a = max(0, i * w - int(.008 * SR))
        b = min(len(x), a + int(longest * SR), (after[0] * w - int(.01 * SR)) if after else len(x))
        out.append(trim(x[a:b], -34))
    return out


def fade(x, head=.001, tail=.025):
    x = x.copy()
    a, b = min(len(x), int(SR * head)), min(len(x), int(SR * tail))
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b) ** 2
    return x


def band(x, hp=None, lp=None, shelf=None):
    if hp:
        x = signal.sosfilt(signal.butter(2, hp, 'highpass', fs=SR, output='sos'), x)
    if lp:
        x = signal.sosfilt(signal.butter(2, lp, 'lowpass', fs=SR, output='sos'), x)
    if shelf:  # lift everything above `f` by `db`, so a phone speaker can be heard
        f, db = shelf
        x = x + (10 ** (db / 20) - 1) * signal.sosfilt(signal.butter(1, f, 'highpass', fs=SR, output='sos'), x)
    return x


def repitch(x, rate):
    return signal.resample(x, int(len(x) / rate)) if rate != 1 else x


def kweight(x):
    """The two filters of ITU-R BS.1770, for the sample rate used here."""
    def biquad(f0, q, db, kind):
        K = math.tan(math.pi * f0 / SR)
        if kind == 'shelf':
            vh, vb = 10 ** (db / 20), 10 ** (db / 20 * .4996667741545416)
            a0 = 1 + K / q + K * K
            return ([(vh + vb * K / q + K * K) / a0, 2 * (K * K - vh) / a0, (vh - vb * K / q + K * K) / a0],
                    [1, 2 * (K * K - 1) / a0, (1 - K / q + K * K) / a0])
        a0 = 1 + K / q + K * K
        return [1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / q + K * K) / a0]
    b, a = biquad(1681.974450955533, .7071752369554196, 3.999843853973347, 'shelf')
    y = signal.lfilter(b, a, x)
    b, a = biquad(38.13547087602444, .5003270373238773, 0, 'high')
    return signal.lfilter(b, a, y)


def loudness(x):
    """Loudest 400 ms (the whole sound if shorter), in LUFS."""
    y = kweight(np.concatenate([x, np.zeros(2000)]))
    w = min(len(y), int(.4 * SR))
    c = np.concatenate([[0], np.cumsum(y * y)])
    p = (c[w:] - c[:-w]).max() / w if len(y) > w else (y * y).mean()
    return -.691 + 10 * math.log10(p + 1e-20)


def limit(x, ceiling=PEAK):
    """A look-ahead peak limiter: turns down only around the peaks, without clipping the wave."""
    need = np.minimum(1, ceiling / (np.abs(x) + 1e-12))
    if need.min() >= 1:
        return x
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    n = int(.003 * SR)
    g = uniform_filter1d(minimum_filter1d(need, 2 * n + 1, mode='nearest'), n, mode='nearest')
    return x * np.minimum(g, need)


def drive(x, k):
    """Soft saturation: brings the body of a shot up to its crack, and gives a deep engine overtones a phone can play."""
    p = np.abs(x).max() + 1e-12
    return np.tanh(k * x / p) / np.tanh(k) * p


def level(x, cls, ceiling=PEAK):
    for _ in range(3):
        g = 10 ** ((TARGET[cls] - loudness(x)) / 20)
        x = limit(x * g, ceiling)
    return x


def steady(x, length, skip=2.0):
    """Where in a long recording it is most even: that stretch loops without anyone noticing."""
    e, w = envelope(x, 250)
    n = int(length * SR / w)
    a0 = int(skip * SR / w)
    if len(e) <= n + a0:
        return 0
    db = 20 * np.log10(e + 1e-12)
    spread = [np.percentile(db[i:i + n], 97) - np.percentile(db[i:i + n], 20) + abs(db[i:i + n].mean() - np.median(db)) * .5
              for i in range(a0, len(db) - n)]
    return (a0 + int(np.argmin(spread))) * w


def loop(x, length, cross=1.0, at=None):
    """A seamless loop: the end is blended into the beginning with equal power."""
    X = int(cross * SR)
    L = min(int(length * SR), len(x) - X)
    if L <= X:
        X = max(64, len(x) // 5)
        L = len(x) - X
    a = steady(x, (L + X) / SR, min(2.0, len(x) / SR / 8)) if at is None else int(at * SR)
    a = min(a, len(x) - L - X)
    s = x[a:a + L + X]
    out = s[:L].copy()
    t = np.linspace(0, math.pi / 2, X)
    out[:X] = s[L:L + X] * np.cos(t) + s[:X] * np.sin(t)
    return out


def grains(src, takes, seconds, rate, seed):
    """A rolling-tyre bed: many short pieces of recorded footsteps on the ground, scattered and overlapped."""
    rng = np.random.default_rng(seed)
    pieces = []
    for t in takes:
        pieces += hits(load(find(src, t)), 8, .3, .2)
    n = int(seconds * SR)
    out = np.zeros(n)
    for _ in range(int(seconds * rate)):
        p = repitch(pieces[rng.integers(len(pieces))], float(rng.uniform(.75, 1.3)))
        p = fade(p / (np.abs(p).max() + 1e-9), .004, .05) * rng.uniform(.25, 1)
        i = int(rng.integers(n))
        idx = (i + np.arange(len(p))) % n  # wraps round, so the bed is a loop by itself
        np.add.at(out, idx, p)
    return out


def pitch_of(x, lo=25, hi=400):
    s = x[:SR * 3] - x[:SR * 3].mean()
    n = 1 << int(np.ceil(np.log2(len(s) * 2)))
    r = np.fft.irfft(np.abs(np.fft.rfft(s, n)) ** 2)[:len(s)]
    a, b = int(SR / hi), int(SR / lo)
    return SR / (a + int(np.argmax(r[a:b])))


def make(src, spec):
    """All takes of one sound as finished float arrays, plus what the manifest says about them."""
    cls, meta = spec['class'], {}
    out = []
    if 'engine' in spec:
        x, hz = engine.layer(lambda f: whole(src, f), spec['engine'])
        return [level(x, cls)], {'loop': 1, 'hz': round(hz, 4)}
    if 'grains' in spec:
        x = grains(src, spec['grains'], spec['seconds'], spec['rate'], 7)
        x = band(x, spec.get('hp', 60), spec.get('lp'))
        meta['loop'] = 1
        return [level(x, cls)], meta
    for t in spec['takes']:
        t = t if isinstance(t, dict) else {'f': t}
        x = load(find(src, t['f']))
        if 'cut' in t:
            x = x[int(t['cut'][0] * SR):int(t['cut'][1] * SR)]
        x = band(x, t.get('hp', spec.get('hp', 35)), t.get('lp', spec.get('lp')), spec.get('shelf'))
        if spec.get('loop'):
            x = loop(x, spec['loop'], spec.get('cross', 1.0), t.get('at'))
            x = repitch(x, t.get('rate', 1))
            if spec.get('drive'):
                x = band(np.tile(drive(x, spec['drive']), 3), 45)[len(x):2 * len(x)]  # filtered as a loop, so the seam stays whole
            if spec.get('hz'):
                meta['hz'] = round(pitch_of(load(find(src, t['f']))), 1)
            meta['loop'] = 1
            out.append(level(x, cls))
            continue
        k = t.get('hits', spec.get('hits'))
        parts = hits(x, k, t.get('max', spec.get('max', 1.0)), t.get('gap', spec.get('gap', .22))) if k else [trim(x, spec.get('floor', -40))]
        for p in parts:
            p = p[:int(t.get('max', spec.get('max', 4)) * SR)]
            for r in t.get('rates', [t.get('rate', 1)]):
                q = repitch(p, r)
                if spec.get('drive'):
                    q = drive(q, spec['drive'])
                if len(q) < 90:
                    continue
                out.append(level(fade(trim(q, -46, onset=spec.get('onset', -28)), .001, spec.get('tail', .03)), cls,
                                 10 ** (-4 / 20) if spec.get('drive') else PEAK))
    return out, meta


def encode(x, path, kbps):
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', path], input=x.astype(np.float32).tobytes(), check=True)


def licence(out, used):
    lines = ['The game sounds in this folder are cut, filtered and packed (tools/sound) from these recordings.',
             'Every one is published under Creative Commons Zero 1.0: https://creativecommons.org/publicdomain/zero/1.0/',
             'No attribution is required; the authors are named with thanks.', '']
    for slug in sorted({u.split('/')[0] for u in used} - {'freesound'}):
        s = OGA[slug]
        lines += [f'{s["title"]} - {s["author"]} - CC0', f'  https://opengameart.org/content/{slug}']
    for i in sorted({u.split('/')[1] for u in used if u.startswith('freesound/')}):
        s = FREESOUND[i]
        lines += [f'{s["title"]} - {s["author"]} - CC0 (freesound.org sound {i})', f'  {s.get("page", s["file"])}']
    with open(os.path.join(out, 'LICENSE.txt'), 'w') as f:
        f.write('\n'.join(lines) + '\n')


def parts_of(spec):
    """Every recording a recipe names."""
    if 'engine' in spec:
        return [c[0] for _, cuts in spec['engine']['parts'] for c in cuts]
    return [t['f'] if isinstance(t, dict) else t for t in spec.get('takes', []) + spec.get('grains', [])]


def main(src, only=()):
    out = os.path.join(ROOT, 'assets', 'sound')
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith('.mp3') and (f[:-4] in only or not only or f[:-4] not in SPRITES):
            os.remove(os.path.join(out, f))
    mark = .05
    sounds, sprites, report, used, total = {}, {}, {}, set(), 0
    if only:
        old = open(os.path.join(ROOT, 'src', 'audio', 'manifest.js')).read()
        kept = {m[1]: json.loads(m[2]) for m in re.finditer(r'^  "(\w+)": (\{.*\}),$', old, re.M)}
        said = json.load(open(os.path.join(ROOT, 'tools', 'sound', 'report.json')))['sounds']
    for sprite, (kbps, group) in SPRITES.items():
        used.update(p for spec in group.values() for p in parts_of(spec))
        if only and sprite not in only:
            sounds.update({n: kept[n] for n in group})
            report.update({n: said[n] for n in group})
            sprites[sprite] = sprite + '.mp3'
            total += os.path.getsize(os.path.join(out, sprite + '.mp3'))
            continue
        track = [np.zeros(int(.25 * SR))]
        track[0][int(mark * SR):int(mark * SR) + 2] = .95  # the click the player measures the decoder's delay by
        at = .25
        for name, spec in group.items():
            try:
                takes, meta = make(src, spec)
            except Exception as e:
                raise RuntimeError(f'{name}: {e}') from e
            if not takes:
                raise ValueError('nothing for ' + name)
            where = []
            for x in takes:
                dur = len(x) / SR
                if meta.get('loop'):
                    pad = int(.12 * SR)  # the loop carries on past both ends, so a shifted start still loops cleanly
                    piece = np.concatenate([x[-pad:], x, x[:pad]])
                    where.append([round(at + pad / SR, 7), round(dur, 7)])
                else:
                    piece = x
                    where.append([round(at, 4), round(dur, 4)])
                gap = np.zeros(int(.08 * SR))
                track += [piece, gap]
                at += (len(piece) + len(gap)) / SR
            sounds[name] = {'f': sprite, 'v': where, **meta}
            report[name] = {'class': spec['class'], 'takes': len(takes), 'seconds': round(sum(len(x) for x in takes) / SR, 2),
                            'lufs': [round(float(min(map(loudness, takes))), 1), round(float(max(map(loudness, takes))), 1)],
                            'peak_db': round(float(20 * math.log10(max(np.abs(x).max() for x in takes))), 1)}
        data = np.concatenate(track)
        path = os.path.join(out, sprite + '.mp3')
        encode(data, path, kbps)
        sprites[sprite] = sprite + '.mp3'
        total += os.path.getsize(path)
        print(f'{sprite:10s} {len(data) / SR:7.1f} s {os.path.getsize(path) / 1024:7.0f} KB')
    with open(os.path.join(ROOT, 'src', 'audio', 'manifest.js'), 'w') as f:
        f.write('// Written by tools/sound/build.py: where each take sits in the sprite files (start, length in seconds).\n')
        f.write(f'export const MARK = {mark};\n')
        f.write(f'export const SPRITES = {json.dumps(sprites)};\n')
        f.write('export const SOUNDS = {\n' + ''.join(f'  {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))},\n' for k, v in sounds.items()) + '};\n')
    with open(os.path.join(ROOT, 'tools', 'sound', 'report.json'), 'w') as f:
        json.dump({'bytes': total, 'sounds': report}, f, indent=1)
    licence(out, used)
    print(f'total {total / 1048576:.2f} MB, {len(sounds)} sounds, {sum(r["takes"] for r in report.values())} takes')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
