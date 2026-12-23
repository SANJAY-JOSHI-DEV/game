// Writes the file list with fingerprints into sw.js. Run before every release: node tools/files.mjs   (--check only compares)
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto';
const root = new URL('..', import.meta.url).pathname, out = {}; let bytes = 0;
const add = p => { const f = path.join(root, p); if (fs.statSync(f).isDirectory()) { for (const n of fs.readdirSync(f).sort()) if (!n.startsWith('.') && !n.endsWith('.md')) add(`${p}/${n}`); return; } const b = fs.readFileSync(f); bytes += b.length; out[p] = createHash('sha256').update(b).digest('hex').slice(0, 16); };
for (const p of ['index.html', 'manifest.webmanifest', 'css', 'src', 'vendor', 'assets']) add(p);
const body = `/*list*/\nconst FILES = ${JSON.stringify(out).replaceAll(',', ',\n')}, BYTES = ${bytes};\n/*end*/`, f = path.join(root, 'sw.js'), old = fs.readFileSync(f, 'utf8'), now = old.replace(/\/\*list\*\/[\s\S]*?\/\*end\*\//, () => body);
if (!/\/\*list\*\/[\s\S]*?\/\*end\*\//.test(old) || !old.includes("addEventListener('fetch'")) { console.log('sw.js is empty or damaged: take it from git'); process.exit(1); }
if (process.argv[2] === '--check') { if (old !== now) { console.log('sw.js is out of date: run node tools/files.mjs'); process.exit(1); } console.log('sw.js is up to date'); } else { if (old !== now) { /* in one step: several checks may run at the same time */ fs.writeFileSync(`${f}.${process.pid}`, now); fs.renameSync(`${f}.${process.pid}`, f); } console.log(`${Object.keys(out).length} files, ${(bytes / 1048576).toFixed(1)} MB`); }
