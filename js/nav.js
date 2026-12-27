// 在一層樓裡找路：把牆和家具畫成 10 公分的格子，挑一條不會撞到東西的走法。純計算，不碰畫面。
import { ITEMS, kin } from './catalog.js';
import { frameOf, partitions, poolBox, aloft, doorsOf, TOP } from './plan.js';
import { yardFrame, fenceOf } from './yard.js';
import { USE_YARD as U } from './yarduse.js';

const CELL = 0.1, PASS = new Set(['rug', 'roundrug', 'mat', 'outshower', 'pendant', 'disco']), D2R = Math.PI / 180, EDGE = 0.4; // PASS：可以踩過去的。EDGE：沒圍牆的那一邊，可以多踩出去幾公尺
export const UNDER = { pergola: [[-1.25, -1.25, 0.1, 0.1], [1.25, -1.25, 0.1, 0.1], [-1.25, 1.25, 0.1, 0.1], [1.25, 1.25, 0.1, 0.1], [0, 0, 0.92, 0.42]], carport: [[-1.4, -2.2, 0.1, 0.1], [1.4, -2.2, 0.1, 0.1], [-1.4, 2.2, 0.1, 0.1], [1.4, 2.2, 0.1, 0.1]], putting: [[0.74, -0.05, 0.24, 0.44]], shade: [[0, 0, 0.26, 0.26]], cherry: [[0, 0, 0.24, 0.24]], maple: [[0, 0, 0.32, 0.32], [0.12, 0.62, 0.36, 0.3]], bigtree: [[0, 0, 0.62, 0.62], [1.27, 0.5, 0.42, 0.18]], palm: [[-0.32, 0.04, 0.22, 0.22]], frangi: [[0, 0, 0.6, 0.6]] }; // 走得進去、踩得上去的：只有柱子和桌椅會擋路，樹只有樹幹。[中心, 半寬, 半深]
export const spin = (i, x, z) => { const a = i.r * D2R, c = Math.cos(a), s = Math.sin(a); return [i.x + x * c + z * s, i.z - x * s + z * c]; }; // 家具自己的方向換成房子的方向
// 院子裡玩這一件要站的地方：每一組至少要有一個空著，小人才走得過去。溜滑梯要爬得上去、也要溜得下來，球門前面要有地方助跑。PUSH：開趴時站在鞦韆後面推的人
const NEEDS = { playset: [U.playset.s, [[1.98, 0], [1.9, 0.7], [1.9, -0.7]]], hoop: [U.hoop.s, [[0, 1.2]]], goal: [U.goal.s, [[0, 1.55]], [[0, 0.95]]], ...Object.fromEntries(['bigtramp', 'treehouse', 'greenhouse', 'container'].map((t) => [t, [U[t].s]])), kidswing: [U.kidswing.s.slice(0, 2)] }, PUSH = { kidswing: [[-0.6, -1.22]] }, SIT = new Set('hangchair lounger outsofa hottub planter gazebo swing veggie'.split(' ')), TREES = new Set(['shade', 'cherry', 'maple', 'bigtree', 'palm', 'frangi']), MAN = 0.24;
const bulk = (i) => (ITEMS[i.t].flat ? [] : (UNDER[i.t] || [[0, 0, ITEMS[i.t].s[0] / 2, ITEMS[i.t].s[1] / 2]]).map(([x, z, a, b]) => { const [X, Z] = spin(i, x, z), [p, q] = i.r % 180 ? [b, a] : [a, b]; return [X - p, Z - q, X + p, Z + q]; })); // 真的會擋路的部分：樹下走得過去，只有樹幹擋
const posts = (i) => { const t = kin(i.t), [w, d] = TREES.has(t) ? [0.8, 0.8] : ITEMS[i.t].s, a = w / 2 + 0.4, b = d / 2 + 0.4; return (NEEDS[t] || [[...(U[t]?.s || []), [0, b], [a, 0], [-a, 0], [0, -b]]]).map((g) => g.map((p) => spin(i, ...p))); };
export function roomy(fr, list, keep = []) { // 新的一件放這裡好不好：自己玩得到，也不擋到先擺好的。keep：一定要留著的空地
  const B = fr.box, thick = [fr.bl[0][0], ...list.flatMap(bulk)], on = ([x, z], q) => x > q[0] - MAN && x < q[2] + MAN && z > q[1] - MAN && z < q[3] + MAN, free = (p) => p[0] > B[0] + MAN && p[0] < B[2] - MAN && p[1] > B[1] + MAN && p[1] < B[3] - MAN && !thick.some((q) => on(p, q)), open = [...keep, ...list.filter((i) => U[kin(i.t)] || SIT.has(kin(i.t))).flatMap(posts)].map((g) => g.filter(free)).filter((g) => g.length);
  return { fits: (i) => { const own = bulk(i); return posts(i).every((g) => g.some(free)) && !open.some((g) => g.every((q) => own.some((o) => on(q, o)))); }, push: (i) => (PUSH[kin(i.t)] || []).every((p) => free(spin(i, ...p))) };
}

let G = new Float32Array(0), FROM, HF = new Float64Array(4096), HK = new Int32Array(4096), HN = 0; // 找路用的草稿紙，每次重複用。H：還沒看的格子，最便宜的排最上面
function push(k, f) {
  if (HN === HF.length) { const a = new Float64Array(HN * 2), b = new Int32Array(HN * 2); a.set(HF); b.set(HK); HF = a; HK = b; }
  let i = HN++; while (i) { const p = (i - 1) >> 1; if (HF[p] <= f) break; HF[i] = HF[p]; HK[i] = HK[p]; i = p; } HF[i] = f; HK[i] = k;
}
function pop() { // 拿走最上面那一格，剩下的重新排好
  const f = HF[--HN], k = HK[HN]; if (!HN) return; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= HN) break; if (c + 1 < HN && HF[c + 1] < HF[c]) c++; if (f <= HF[c]) break; HF[i] = HF[c]; HK[i] = HK[c]; i = c; } HF[i] = f; HK[i] = k;
}
// 1F 後面的落地窗，哪幾扇從屋裡真的走得出去：院子那一邊要站的地方
export const outs = (D) => { const n = new Nav('garage', D), d = n.fr.d; return doorsOf('garage', n.fr).filter((o) => o.key.startsWith('x' + (d + 0.09))).map((o) => (o.a + o.b) / 2).filter((x) => n.open([x, d - 0.55]) && n.along([x, d - 0.55], [x, d - 0.15])[1] < 45).map((x) => [x, d + 0.6]); };
export class Nav {
  constructor(floor, D) { // D：{size, plans, order, pool, items}
    const fr = this.fr = frameOf(D), { w, d, f, nook, stair, lift } = fr, wall = (x0, z0, x1, z1, solid = true) => this.block((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, solid); this.floor = floor;
    if (floor === 'yard') { this.lawn(D, wall); return; } this.size([0, 0, w, d], [0, 0, 0, 0].map(() => (floor === 'pool' ? -0.05 : 0))); this.from = [[f - 0.48, (stair + lift) / 2]]; wall(f, nook, w, lift);
    if (floor === 'pool') { const q = poolBox(fr, D.pool); if (q) { wall(q.x0, q.z0, q.x1, q.z1); wall(f + 0.2, lift + 0.25, w - 0.2, lift + 1.25); } }
    else {
      if (D.order[3] === floor) wall(f, nook - TOP.front, f + 1, nook); // 往屋頂的樓梯
      for (const p of partitions(floor, fr)) { const t = (p.t || 0.14) / 2, put = (a, b) => b > a && (p.axis === 'x' ? wall(a, p.at - t, b, p.at + t) : wall(p.at - t, a, p.at + t, b)); let u = p.a; for (const o of [...p.open].sort((a, b) => a.a - b.a)) if (o.kind === 'door' || o.kind === 'gap') { put(u, o.a); u = o.b; } put(u, p.b); }
    }
    for (const i of D.items[floor]) if (floor !== 'pool' || !aloft(i, fr)) this.put(i);
  }
  size([x0, z0, x1, z1], more) { // 鋪格子。more：左、前、右、後可以再多踩出去多少
    this.ox = x0 - Math.max(0, more[0]); this.oz = z0 - Math.max(0, more[1]); this.nx = Math.round((x1 + Math.max(0, more[2]) - this.ox) / CELL); this.nz = Math.round((z1 + Math.max(0, more[3]) - this.oz) / CELL); this.box = [x0, z0, x1, z1]; this.rim = [x0 - more[0], z0 - more[1], x1 + more[2], z1 + more[3]]; this.list = []; this.gap = new Float32Array(this.nx * this.nz); this.wall = new Uint8Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { const [x, z] = this.mid(i, j); this.gap[j * this.nx + i] = Math.min(x - x0 + more[0], z - z0 + more[1], x1 - x + more[2], z1 - z + more[3]); }
  }
  lawn(D, wall) { // 院子：房子是一整塊牆，外牆上掛的東西、門柱、室外機要繞開
    const fr = yardFrame(D), W = fenceOf(D), [x0, z0, x1, z1] = fr.box; this.size([x0, z0, x1, z1], ['l', 'f', 'r', 'b'].map((k) => (W[k] === 'none' && k !== 'r' ? EDGE : 0))); this.from = []; const [house, ...rest] = fr.bl; wall(...house[0]); wall(fr.w, -0.2, x1 + 0.2, fr.d + 0.2);
    for (const [q, , soft, up = 0] of rest) if (!soft && up < 1.9) wall(...q, false); for (const i of D.items.yard) this.put(i);
  }
  mid(i, j) { return [this.ox + (i + 0.5) * CELL, this.oz + (j + 0.5) * CELL]; }
  put(i) { if (PASS.has(i.t)) return; const [a, b] = ITEMS[i.t].s; for (const [x, z, hw, hd] of UNDER[i.t] || [[0, 0, a / 2, b / 2]]) this.block(...spin(i, x, z), hw, hd, i.r * D2R, false, i); }
  block(cx, cz, hw, hd, a, wall, i = null) { // 每一格記住離最近的東西多遠，負的是在裡面
    const c = Math.cos(a), s = Math.sin(a); this.list.push({ i, cx, cz, hw, hd, c, s }); const R = Math.hypot(hw, hd) + 0.5, { nx, nz, ox, oz } = this, lim = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v / CELL)));
    for (let j = lim(cz - R - oz, nz); j <= lim(cz + R - oz, nz); j++) for (let i = lim(cx - R - ox, nx); i <= lim(cx + R - ox, nx); i++) {
      const x = ox + (i + 0.5) * CELL - cx, z = oz + (j + 0.5) * CELL - cz, u = Math.abs(x * c - z * s) - hw, v = Math.abs(x * s + z * c) - hd, g = u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v), k = j * nx + i;
      if (g < this.gap[k]) this.gap[k] = g; if (wall && g <= 0.02) this.wall[k] = 1;
    }
  }
  at(x, z) { const i = Math.floor((x - this.ox) / CELL), j = Math.floor((z - this.oz) / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  near([px, pz], skip) { // 這一點離別的東西多遠。skip 那一件不算：要貼著它做事的時候用
    const [x0, z0, x1, z1] = this.rim; let m = Math.min(px - x0, pz - z0, x1 - px, z1 - pz); for (const { i, cx, cz, hw, hd, c, s } of this.list) if (!i || i !== skip) { const x = px - cx, z = pz - cz, u = Math.abs(x * c - z * s) - hw, v = Math.abs(x * s + z * c) - hd; m = Math.min(m, u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v)); } return m;
  }
  get tolls() { return (this.fee ||= Float64Array.from(this.gap, (g, k) => (this.wall[k] ? 4000 : g < 0.02 ? 45 : g < 0.13 ? 9 : g < 0.2 ? 3 : g < 0.32 ? 1.35 : 1))); }
  toll(k) { return k < 0 ? 9000 : this.tolls[k]; } // 走這一格要付多少代價：牆幾乎不能走（寧可擠過一整排家具），家具能不碰就不碰。永遠找得到路，只是有時候得擠一下
  cost(x, z) { return this.toll(this.at(x, z)); }
  sees(a, b) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.04)); let out = false; for (let i = 0; i <= n; i++) { const w = this.wall[this.at(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)]; if (!w) out = true; else if (out) return false; } return true; } // 這兩點中間有沒有隔著牆。a 自己貼在牆上的話，那一段不算
  best(list, cost = (p) => this.cost(...p)) { let b = null; for (const p of list) { const c = cost(p); if (c <= 1.35) return p; if (!b || c < b.c) b = { p, c }; } return b.p; } // 站哪裡好：清單照喜好排，挑第一個有空的
  open(p) { // 從電梯口走得到這裡嗎？不用擠過家具的那種走得到。院子就是從大門口、落地窗外面算
    this.sea ||= this.from.map((q) => this.flood(q)); const k = this.at(...p); return this.sea.some((s) => s[k] === 1);
  }
  link(a, b) { this.open(a); const p = this.at(...a), q = this.at(...b); return this.sea.some((s) => s[p] === 1 && s[q] === 1); } // 這兩個地方之間走得通嗎
  flood(p) {
    const { nx, nz } = this, S = new Uint8Array(nx * nz), from = this.toll(this.at(...p)) < 45 ? p : this.free(...p), todo = from ? [this.at(...from)] : []; { for (const k of todo) S[k] = 1; while (todo.length) { const k = todo.pop(), x = k % nx, z = (k / nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Z = z + b, q = Z * nx + X; if (X < 0 || Z < 0 || X >= nx || Z >= nz || S[q] || this.toll(q) >= 45) continue; S[q] = 1; todo.push(q); } } }
    return S;
  }
  free(x, z) { const all = []; for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { if (this.toll(j * this.nx + i) >= 45) continue; const p = this.mid(i, j); all.push({ p, L: Math.hypot(p[0] - x, p[1] - z) }); } all.sort((a, b) => a.L - b.L); return (all.find((o) => this.sees([x, z], o.p)) || all[0])?.p; } // 離這裡最近、站得下的地方。同一間的先
  along(a, b) { // 走這段直線要付多少，最擠的地方多擠
    const { ox, oz, nx, nz, tolls } = this, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.05)); let s = 0, m = 0;
    for (let i = 0; i <= n; i++) { const x = Math.floor((a[0] + ((b[0] - a[0]) * i) / n - ox) / CELL), z = Math.floor((a[1] + ((b[1] - a[1]) * i) / n - oz) / CELL), c = x < 0 || z < 0 || x >= nx || z >= nz ? 9000 : tolls[z * nx + x]; s += c; if (c > m) m = c; } return [(s / (n + 1)) * L, m];
  }
  path(a, b) { const k = a + '|' + b; this.seen ||= new Map(); if (!this.seen.has(k)) this.seen.set(k, this.find(a, b)); return this.seen.get(k); } // 同一段路只找一次
  find(a, b) {
    if (this.floor === 'yard') { const A = this.at(...a) < 0 && this.free(...a), B = this.at(...b) < 0 && this.free(...b); if (A || B) return [...(A ? [a] : []), ...this.find(A || a, B || b), ...(B ? [b] : [])]; } // 人在院子外面（馬路邊）：先走進最近的空地再找路，不要一條直線穿過房子
    const { nx, nz } = this, s = this.at(...a), e = this.at(...b); if (s < 0 || e < 0 || s === e || this.along(a, b)[1] <= 1) return [a, b];
    const yard = this.floor === 'yard', pay = (this.pays ||= yard ? this.tolls.map((t) => (t >= 45 && t < 400 ? 900 : t === 9 ? 30 : t)) : this.tolls); // 院子大，寧可繞一大圈，也不要踩過花台、擠過細縫
    if (G.length < nx * nz) { G = new Float32Array(nx * nz); FROM = new Int32Array(nx * nz); } G.fill(1e9, 0, nx * nz); FROM.fill(-1, 0, nx * nz); HN = 0; const ex = e % nx, ez = (e / nx) | 0, h = (x, z) => { const u = Math.abs(x - ex), v = Math.abs(z - ez); return Math.max(u, v) + 0.414 * Math.min(u, v); };
    G[s] = 0; push(s, h(s % nx, (s / nx) | 0));
    while (HN) {
      const f = HF[0], k = HK[0], x = k % nx, z = (k / nx) | 0; pop(); if (k === e) break; if (f > G[k] + h(x, z) + 1e-3) continue;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; if (yard && dx && dz && (pay[z * nx + X] >= 45 || pay[Z * nx + x] >= 45)) continue; const q = Z * nx + X, g = G[k] + (dx && dz ? 1.414 : 1) * pay[q]; if (g < G[q]) { G[q] = g; FROM[q] = k; push(q, g + h(X, Z)); } }
    }
    const raw = [b]; for (let k = FROM[e]; k >= 0 && k !== s; k = FROM[k]) raw.push(this.mid(k % nx, (k / nx) | 0)); raw.push(a); raw.reverse();
    const run = [0], peak = raw.map((q) => this.cost(...q)); for (let i = 1; i < raw.length; i++) run.push(run[i - 1] + this.along(raw[i - 1], raw[i])[0]);
    const out = [a]; for (let i = 0; i < raw.length - 1;) { let j = raw.length - 1; for (; j > i + 1; j--) { const [c, m] = this.along(raw[i], raw[j]); if (c <= (run[j] - run[i]) * 1.01 && m <= Math.max(1.35, ...peak.slice(i, j + 1))) break; } out.push(raw[j]); i = j; } // 能走直線就走直線
    const p = [a]; for (let i = 1; i < out.length - 1; i++) { // 轉角磨圓；磨了會碰到東西就不磨
      const [u, v, w] = [out[i - 1], out[i], out[i + 1]], A = Math.hypot(u[0] - v[0], u[1] - v[1]), B = Math.hypot(w[0] - v[0], w[1] - v[1]), at = (q, L, r) => [v[0] + ((q[0] - v[0]) * r) / L, v[1] + ((q[1] - v[1]) * r) / L]; let done = false;
      for (const r of [0.5, 0.3, 0.15]) { const c = Math.min(r, A / 2, B / 2), q0 = at(u, A, c), q2 = at(w, B, c), pts = [0, 0.25, 0.5, 0.75, 1].map((t) => [0, 1].map((n) => (1 - t) ** 2 * q0[n] + 2 * t * (1 - t) * v[n] + t * t * q2[n])); if (pts.every((q) => this.cost(...q) <= Math.max(1.35, this.cost(...v)))) { p.push(...pts); done = true; break; } } if (!done) p.push(v);
    } p.push(b);
    return p;
  }
}
