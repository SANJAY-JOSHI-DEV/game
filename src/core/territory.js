// Pure territory rules: no rendering, no DOM, so the same file can run on a server (stage 3).
// Grid cells: 0 = neutral, 1..4 = player id. Trails live in a separate layer.
export const NONE = 0;

export class Territory {
  /** @param {number} n cells per side  @param {Uint8Array} [playable] 1 = counts towards the map and can be owned */
  constructor(n, playable) {
    this.n = n;
    this.owner = new Uint8Array(n * n);
    this.trail = new Uint8Array(n * n);
    this.playable = playable || new Uint8Array(n * n).fill(1);
    this.total = this.playable.reduce((a, b) => a + b, 0);
    this.players = new Map();
    this._seen = new Uint32Array(n * n);
    this._stamp = 0;
    this._queue = new Int32Array(n * n);
  }

  /** Adds a runner and gives them a round starting patch. */
  spawn(id, cx, cy, r = 7) {
    const p = { id, x: cx, y: cy, cells: [], area: 0, home: true };
    this.players.set(id, p);
    this.claimDisc(id, cx, cy, r);
    return p;
  }

  claimDisc(id, cx, cy, r) {
    const changed = [];
    for (let y = Math.ceil(cy - r); y <= cy + r; y++) for (let x = Math.ceil(cx - r); x <= cx + r; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && this._own(id, y * this.n + x, x, y)) changed.push(y * this.n + x);
    return changed;
  }

  _own(id, i, x, y) {
    if (x < 0 || y < 0 || x >= this.n || y >= this.n || !this.playable[i]) return false;
    const o = this.owner[i];
    if (o === id) return false;
    if (o) this.players.get(o).area--;
    this.owner[i] = id;
    this.players.get(id).area++;
    return true;
  }

  percent(id) { return this.total ? (100 * this.players.get(id).area) / this.total : 0; }

  /**
   * Moves a runner to a new position and returns what happened:
   *  {type:'start',id} left own land · {type:'cut',id,by} someone's trail was crossed ·
   *  {type:'capture',id,cells} trail closed · {type:'homeless',id} the runner has no land left
   */
  move(id, nx, ny) {
    const p = this.players.get(id), ev = [], n = this.n;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(nx - p.x), Math.abs(ny - p.y)) * 2));
    const sx = p.x, sy = p.y;
    if (!p.area && p.home) this.cancelTrail(id); // all land lost: nothing to return to until a new patch is given
    for (let s = 1; s <= steps; s++) {
      const x = Math.floor(sx + ((nx - sx) * s) / steps), y = Math.floor(sy + ((ny - sy) * s) / steps);
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const i = y * n + x, t = this.trail[i];
      if (t && t !== id) { this.cancelTrail(t); ev.push({ type: 'cut', id: t, by: id }); }
      if (this.owner[i] === id) {
        if (p.cells.length) ev.push({ type: 'capture', id, cells: this._capture(p) });
        p.home = true;
      } else if (p.home) {
        // After a cut, `home` is false: a new trail only starts once the runner is back on their land.
        if (!p.cells.length) ev.push({ type: 'start', id });
        this._mark(p, x, y);
      }
    }
    p.x = nx; p.y = ny;
    if (!p.area) ev.push({ type: 'homeless', id });
    return ev;
  }

  /** Marks a trail cell and keeps the trail 4-connected so the flood fill cannot leak through diagonals. */
  _mark(p, x, y) {
    const n = this.n, last = p.cells[p.cells.length - 1];
    if (last !== undefined) {
      const lx = last % n, ly = (last / n) | 0;
      if (lx !== x && ly !== y && Math.abs(lx - x) < 2 && Math.abs(ly - y) < 2) this._put(p, ly * n + x);
    }
    this._put(p, y * n + x);
  }
  _put(p, i) { if (this.trail[i] !== p.id) { this.trail[i] = p.id; p.cells.push(i); } }

  /** Removes only the unfinished trail. Land that was already captured is never touched. */
  cancelTrail(id) {
    const p = this.players.get(id);
    for (const i of p.cells) if (this.trail[i] === id) this.trail[i] = 0;
    p.cells.length = 0; p.home = false;
  }

  /** Everything that cannot reach the outside without crossing own land or trail becomes own land. */
  _capture(p) {
    const { n, owner, trail, _seen: seen, _queue: q } = this, id = p.id, S = ++this._stamp;
    let x0 = n, y0 = n, x1 = 0, y1 = 0;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++)
      if (owner[i] === id || trail[i] === id) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    // one-cell margin; cells beyond the grid edge count as outside
    x0--; y0--; x1++; y1++;
    let h = 0, t = 0;
    const inG = (x, y) => x >= 0 && y >= 0 && x < n && y < n;
    const push = (x, y) => {
      if (x < x0 || y < y0 || x > x1 || y > y1 || !inG(x, y)) return;
      const i = y * n + x;
      if (seen[i] === S || owner[i] === id || trail[i] === id) return;
      seen[i] = S; q[t++] = i;
    };
    for (let x = x0; x <= x1; x++) { push(x, y0); push(x, y1); push(x, Math.max(0, y0)); push(x, Math.min(n - 1, y1)); }
    for (let y = y0; y <= y1; y++) { push(x0, y); push(x1, y); push(Math.max(0, x0), y); push(Math.min(n - 1, x1), y); }
    while (h < t) { const i = q[h++], x = i % n, y = (i / n) | 0; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
    const cells = [];
    for (let y = Math.max(0, y0); y <= Math.min(n - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(n - 1, x1); x++) {
      const i = y * n + x;
      if (seen[i] !== S && owner[i] !== id && this._own(id, i, x, y)) cells.push(i);
    }
    for (const i of p.cells) if (trail[i] === id) trail[i] = 0;
    p.cells.length = 0;
    return cells;
  }
}
