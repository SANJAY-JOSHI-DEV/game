#!/usr/bin/env python3
"""Downloads the recordings listed in sources.py into a folder for build.py.

usage: python3 -I tools/sound/fetch.py <new empty folder outside the repository>
Downloads are untrusted data: they are only unpacked (paths that leave their folder are refused), never run.
.7z archives need the py7zr package. A host that refuses is not argued with; the run reports it and stops.
"""
import os, sys, urllib.parse, urllib.request, zipfile

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from sources import OGA, FREESOUND  # noqa: E402


def get(url, path):
    req = urllib.request.Request(url, headers={'User-Agent': 'generic-asset-fetcher'})
    with urllib.request.urlopen(req, timeout=600) as r, open(path + '.part', 'wb') as f:
        while chunk := r.read(1 << 16):
            f.write(chunk)
    os.rename(path + '.part', path)


def safe(names):
    return [n for n in names if not n.startswith(('/', '\\')) and '..' not in n.replace('\\', '/').split('/')]


def main(out):
    for slug, s in OGA.items():
        folder, arch = os.path.join(out, slug), os.path.join(out, '_archives', slug)
        os.makedirs(folder, exist_ok=True)
        os.makedirs(arch, exist_ok=True)
        for url in s['files']:
            name = os.path.basename(urllib.parse.unquote(urllib.parse.urlparse(url).path))
            low = name.lower()
            path = os.path.join(arch if low.endswith(('.zip', '.7z')) else folder, name)
            if not os.path.exists(path):
                print('get', url)
                get(url, path)
            if low.endswith('.zip'):
                with zipfile.ZipFile(path) as z:
                    z.extractall(folder, safe(z.namelist()))
            elif low.endswith('.7z'):
                import py7zr
                with py7zr.SevenZipFile(path) as z:
                    z.extract(path=folder, targets=safe(z.getnames()))
    os.makedirs(os.path.join(out, 'freesound'), exist_ok=True)
    for i, s in FREESOUND.items():
        path = os.path.join(out, 'freesound', i + '.mp3')
        if not os.path.exists(path):
            get(s['file'], path)


if __name__ == '__main__':
    main(sys.argv[1])
