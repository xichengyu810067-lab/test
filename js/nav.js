// 在一層樓裡找路：把牆和家具畫成 10 公分的格子，挑一條不會撞到東西的走法。純計算，不碰畫面。
import { ITEMS } from './catalog.js';
import { frameOf, partitions, fixedItems, poolBox, TOP } from './plan.js';

const CELL = 0.1, PASS = new Set(['rug', 'roundrug', 'mat', 'outshower', 'pendant', 'disco']), D2R = Math.PI / 180; // PASS：可以踩過去的
export const spin = (i, x, z) => { const a = i.r * D2R, c = Math.cos(a), s = Math.sin(a); return [i.x + x * c + z * s, i.z - x * s + z * c]; }; // 家具自己的方向換成房子的方向

export class Nav {
  constructor(floor, D) { // D：{size, plans, order, racks, pool, items, later}
    const fr = this.fr = frameOf(D), { w, d, f, nook, stair, lift } = fr; this.nx = Math.round(w / CELL); this.nz = Math.round(d / CELL); this.gap = new Float32Array(this.nx * this.nz); this.wall = new Uint8Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL; this.gap[j * this.nx + i] = Math.min(x, z, w - x, d - z) + (floor === 'pool' ? -0.05 : 0); }
    const wall = (x0, z0, x1, z1) => this.block((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, true); wall(f, nook, w, lift);
    if (floor === 'pool') { const q = poolBox(fr, D.pool); if (q) { wall(q.x0, q.z0, q.x1, q.z1); wall(f + 0.2, lift + 0.25, w - 0.2, lift + 1.25); } }
    else {
      if (D.order[3] === floor) wall(f, nook - TOP.front, f + 1, nook); // 往屋頂的樓梯
      for (const p of partitions(floor, fr)) { const t = (p.t || 0.14) / 2, put = (a, b) => b > a && (p.axis === 'x' ? wall(a, p.at - t, b, p.at + t) : wall(p.at - t, a, p.at + t, b)); let u = p.a; for (const o of [...p.open].sort((a, b) => a.a - b.a)) if (o.kind === 'door' || o.kind === 'gap') { put(u, o.a); u = o.b; } put(u, p.b); }
      for (const i of fixedItems(floor, fr, D.racks)) if (!D.later.includes(floor) || ITEMS[i.t].g === '機房') this.put(i);
    }
    if (!D.later.includes(floor)) for (const i of D.items[floor]) this.put(i);
  }
  put(i) { if (PASS.has(i.t)) return; const [a, b] = ITEMS[i.t].s; this.block(i.x, i.z, a / 2, b / 2, i.r * D2R, false); }
  block(cx, cz, hw, hd, a, wall) { // 每一格記住離最近的東西多遠，負的是在裡面
    const c = Math.cos(a), s = Math.sin(a), R = Math.hypot(hw, hd) + 0.5, { nx, nz } = this, lim = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v / CELL)));
    for (let j = lim(cz - R, nz); j <= lim(cz + R, nz); j++) for (let i = lim(cx - R, nx); i <= lim(cx + R, nx); i++) {
      const x = (i + 0.5) * CELL - cx, z = (j + 0.5) * CELL - cz, u = Math.abs(x * c - z * s) - hw, v = Math.abs(x * s + z * c) - hd, g = u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v), k = j * nx + i;
      if (g < this.gap[k]) this.gap[k] = g; if (wall && g <= 0.02) this.wall[k] = 1;
    }
  }
  at(x, z) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  toll(k) { if (k < 0) return 900; const g = this.gap[k]; return this.wall[k] ? 400 : g < 0.02 ? 45 : g < 0.13 ? 9 : g < 0.2 ? 3 : g < 0.32 ? 1.35 : 1; } // 走這一格要付多少代價：牆幾乎不能走，家具能不碰就不碰。永遠找得到路，只是有時候得擠一下
  cost(x, z) { return this.toll(this.at(x, z)); }
  best(list) { let b = null; for (const p of list) { const c = this.cost(p[0], p[1]); if (c <= 1.35) return p; if (!b || c < b.c) b = { p, c }; } return b.p; } // 站哪裡好：清單照喜好排，挑第一個有空的
  free(x, z) { let b = null; for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { if (this.toll(j * this.nx + i) >= 45) continue; const p = [(i + 0.5) * CELL, (j + 0.5) * CELL], L = Math.hypot(p[0] - x, p[1] - z); if (!b || L < b.L) b = { p, L }; } return b && b.p; } // 離這裡最近、站得下的地方
  along(a, b) { // 走這段直線要付多少，最擠的地方多擠
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.05)); let s = 0, m = 0; for (let i = 0; i <= n; i++) { const c = this.cost(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n); s += c; m = Math.max(m, c); } return [(s / (n + 1)) * L, m];
  }
  path(a, b) { const k = a + '|' + b; this.seen ||= new Map(); if (!this.seen.has(k)) this.seen.set(k, this.find(a, b)); return this.seen.get(k); } // 同一段路只找一次
  find(a, b) {
    const { nx, nz } = this, s = this.at(...a), e = this.at(...b); if (s < 0 || e < 0 || s === e || this.along(a, b)[1] <= 1) return [a, b];
    const G = new Float32Array(nx * nz).fill(1e9), from = new Int32Array(nx * nz).fill(-1), heap = [], ex = e % nx, ez = (e / nx) | 0, h = (k) => { const x = Math.abs((k % nx) - ex), z = Math.abs(((k / nx) | 0) - ez); return Math.max(x, z) + 0.414 * Math.min(x, z); };
    const push = (k, f) => { let i = heap.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    G[s] = 0; push(s, h(s));
    while (heap.length) { const [f, k] = pop(); if (k === e) break; if (f > G[k] + h(k) + 1e-3) continue; const x = k % nx, z = (k / nx) | 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; const q = Z * nx + X, g = G[k] + (dx && dz ? 1.414 : 1) * this.toll(q); if (g < G[q]) { G[q] = g; from[q] = k; push(q, g + h(q)); } } }
    const raw = [b]; for (let k = from[e]; k >= 0 && k !== s; k = from[k]) raw.push([((k % nx) + 0.5) * CELL, (((k / nx) | 0) + 0.5) * CELL]); raw.push(a); raw.reverse();
    const run = [0], peak = raw.map((q) => this.cost(...q)); for (let i = 1; i < raw.length; i++) run.push(run[i - 1] + this.along(raw[i - 1], raw[i])[0]);
    const out = [a]; for (let i = 0; i < raw.length - 1;) { let j = raw.length - 1; for (; j > i + 1; j--) { const [c, m] = this.along(raw[i], raw[j]); if (c <= (run[j] - run[i]) * 1.01 && m <= Math.max(1.35, ...peak.slice(i, j + 1))) break; } out.push(raw[j]); i = j; } // 能走直線就走直線
    const p = [a]; for (let i = 1; i < out.length - 1; i++) { // 轉角磨圓；磨了會碰到東西就不磨
      const [u, v, w] = [out[i - 1], out[i], out[i + 1]], A = Math.hypot(u[0] - v[0], u[1] - v[1]), B = Math.hypot(w[0] - v[0], w[1] - v[1]), at = (q, L, r) => [v[0] + ((q[0] - v[0]) * r) / L, v[1] + ((q[1] - v[1]) * r) / L]; let done = false;
      for (const r of [0.5, 0.3, 0.15]) { const c = Math.min(r, A / 2, B / 2), q0 = at(u, A, c), q2 = at(w, B, c), pts = [0, 0.25, 0.5, 0.75, 1].map((t) => [0, 1].map((n) => (1 - t) ** 2 * q0[n] + 2 * t * (1 - t) * v[n] + t * t * q2[n])); if (pts.every((q) => this.cost(...q) <= Math.max(1.35, this.cost(...v)))) { p.push(...pts); done = true; break; } } if (!done) p.push(v);
    } p.push(b);
    return p;
  }
}
