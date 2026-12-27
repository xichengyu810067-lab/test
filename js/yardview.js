// 院子的 3D：地面、圍牆、大門、進門的石板。多寬、圍在哪幾段都從 yard.js 來，這裡只管長什麼樣子。
import * as THREE from 'three';
import { Pen, surface, floorPatch, clad } from './kit.js';
import { hasCar } from './plan.js';
import { SOIL, FENCE, zonesIn, runs, openings } from './yard.js';

export const LAWN = -0.08; // 院子的地面比屋裡低一點
const PAVE = { warm: '#d8d2c5', tech: '#aeb8b6', resort: '#d8d2c5', stone: '#d8d2c5' }; // 房子底下和右邊那一小條
export function groundView(fr, S, { R, G }) {
  const g = new THREE.Group(), { w, d, f } = fr, Z = zonesIn(fr, R), soil = (k) => { const [kind, color, rough] = SOIL[G[k]].k; return surface(kind, G[k] === 'slate' && S.id === 'tech' ? PAVE.tech : color, rough); }, plain = surface('tile', PAVE[S.id] || PAVE.warm, 0.85);
  for (const k of ['f', 'b', 's']) { const [a, b, c, e] = Z[k]; if (c - a > 0.02 && e - b > 0.02) g.add(floorPatch(Z[k], LAWN, soil(k), k === 's')); } g.add(floorPatch([0, 0, w + 0.2, d], LAWN + 0.001, plain));
  const p = new Pen(S), z0 = -R.front; for (let k = -0.5; k > z0 + 0.3; k -= 0.62) p.box(1.1, 0.05, 0.42, f + 0.9, LAWN + 0.01, k, S.stone); // 走到大門的石板
  if (SOIL[G.f].soft && hasCar(fr)) for (const s of [-0.8, 0.8]) for (let k = -0.38; k > z0 + 0.2; k -= 0.66) p.box(0.56, 0.05, 0.58, (f - 1.2) / 2 + s, LAWN + 0.01, k, S.stone); // 前院是軟的：車輪走的兩排石板
  g.add(p.done()); return g;
}

// ---------- 圍牆 ----------
const WHITE = '#e9ece8', CAP = '#cdd3ce', INK = '#2c3538', POST = { none: '#dfe3de', plaster: '#dfe3de', brick: '#8f4a35', stone: '#a79b87', iron: '#d5d9d3', alu: '#69757a', wood: '#f4f1e8', hedge: '#8a6a4c', glass: '#cfd6d3', bamboo: '#7d5c3d' };
function fence(p, skins, kind, [axis, at, a, b, out], h, S) {
  const L = b - a, m = (a + b) / 2, t = FENCE[kind].t, box = (u, len, y, hh, tt, c, o = {}) => (axis === 'x' ? p.box(len, hh, tt, u, LAWN + y, at, c, o) : p.box(tt, hh, len, at, LAWN + y, u, c, o)), each = (gap, f) => { const n = Math.max(1, Math.round(L / gap)); for (let i = 0; i <= n; i++) f(a + (L * i) / n, i, n); };
  const skin = (kindOf, ink, y0, y1, tt) => { for (const n of [-1, 1]) skins.push([axis, at + (n * tt) / 2 + n * 0.004, n, a, b, LAWN + y0, LAWN + y1, { kind: kindOf, ink }]); };
  if (kind === 'plaster') { box(m, L, 0, h - 0.05, t, WHITE); box(m, L + 0.02, h - 0.05, 0.05, t + 0.05, CAP); }
  else if (kind === 'brick') { box(m, L, 0, h - 0.06, t, '#a4553d'); skin('brick', '#a9583f', 0, h - 0.06, t); box(m, L + 0.02, h - 0.06, 0.06, t + 0.05, '#ddd6c8'); }
  else if (kind === 'stone') { box(m, L, 0, h - 0.07, t, '#a79b87'); skin('rock', '#b5a994', 0, h - 0.07, t); box(m, L + 0.02, h - 0.07, 0.07, t + 0.05, '#8f8573'); }
  else if (kind === 'iron') { box(m, L, 0, 0.3, 0.1, POST.iron); box(m, L, 0.36, 0.035, 0.03, INK); box(m, L, h - 0.14, 0.035, 0.03, INK); each(0.12, (u) => { box(u, 0.018, 0.3, h - 0.34, 0.018, INK); }); each(2.3, (u) => { box(u, 0.055, 0.3, h - 0.28, 0.055, INK); if (axis === 'x') p.ball(0.045, u, LAWN + h + 0.05, at, INK); else p.ball(0.045, at, LAWN + h + 0.05, u, INK); }); }
  else if (kind === 'alu') { each(1.8, (u) => box(u, 0.06, 0, h, 0.06, '#566268')); const n = Math.floor((h - 0.1) / 0.13); for (let i = 0; i < n; i++) box(m, L, 0.08 + i * ((h - 0.12) / n), 0.095, 0.024, '#8d999d'); }
  else if (kind === 'wood') { const c = '#f6f3ea', q = 0.128, y = h - 0.05; box(m, L, h * 0.24, 0.07, 0.03, '#e4dfd2'); box(m, L, h * 0.72, 0.07, 0.03, '#e4dfd2'); each(q, (u) => { box(u, 0.094, 0.05, y - 0.05, 0.02, c); if (axis === 'x') p.box(0.066, 0.066, 0.02, u, LAWN + y - 0.033, at, c, { rz: Math.PI / 4 }); else p.box(0.02, 0.066, 0.066, at, LAWN + y - 0.033, u, c, { rx: Math.PI / 4 }); }); each(2.2, (u) => box(u, 0.09, 0, h + 0.03, 0.075, c)); }
  else if (kind === 'hedge') { const T = t - 0.04, snug = axis === 'z' && Math.abs(at) < 0.3; box(m, L, 0, h - 0.06, T, S.leaf); skin('jungle', S.leaf, 0, h - 0.05, T); for (const [u, n] of [[a, -1], [b, 1]]) skins.push([axis === 'x' ? 'z' : 'x', u + n * 0.004, n, at - T / 2, at + T / 2, LAWN, LAWN + h - 0.05, { kind: 'jungle', ink: S.leaf }]); // 兩頭也貼葉子，轉角才不會禿
    const n = Math.max(1, Math.round((L - 0.38) / 0.27)); for (let i = 0; i <= n; i++) { const u = L < 0.6 ? m : a + 0.19 + ((L - 0.38) * i) / n, r = 0.15 + (i % 3) * 0.02, s = snug ? out * 0.07 : ((i % 2) - 0.5) * 0.14, c = (i + 1) % 3 ? S.leaf : S.leaf2, y = LAWN + h - 0.09; // snug：貼著房子的那一面，葉子往外長，不要長進屋裡
      if (axis === 'x') p.ball(r, u, y, at + s, c, { rough: 1 }); else p.ball(r, at + s, y, u, c, { rough: 1 }); } }
  else if (kind === 'glass') { box(m, L, 0, 0.1, 0.1, CAP); const n = Math.max(1, Math.round(L / 1.5)); for (let i = 0; i < n; i++) box(a + (L * (i + 0.5)) / n, L / n - 0.05, 0.1, h - 0.12, 0.014, '#fff', { layer: 'glass' }); each(L / n, (u) => box(u, 0.035, 0.1, h - 0.1, 0.035, '#9aa6a8', { layer: 'shiny' })); box(m, L, h - 0.03, 0.03, 0.035, '#9aa6a8', { layer: 'shiny' }); }
  else if (kind === 'bamboo') { const C = ['#cdb478', '#bfa364', '#d8c48c', '#c6ab6c']; each(0.062, (u, i) => { const hh = h - 0.02 - (i % 3) * 0.025, o = { seg: 6 }; if (axis === 'x') p.cyl(0.027, 0.029, hh, u, LAWN, at, C[(i * 7) % 4], o); else p.cyl(0.027, 0.029, hh, at, LAWN, u, C[(i * 7) % 4], o); }); for (const k of [0.16, 0.5, 0.86]) { box(m, L, h * k, 0.045, 0.075, '#a98a52'); each(0.62, (u) => box(u, 0.03, h * k - 0.01, 0.065, 0.085, '#3b3128')); } }
}

// ---------- 大門 ----------
const slats = (p, x0, x1, z, h, c, dark) => { const L = x1 - x0, m = (x0 + x1) / 2, n = Math.max(4, Math.round((h - 0.14) / 0.12)); for (const x of [x0 + 0.03, x1 - 0.03]) p.box(0.06, h - 0.05, 0.05, x, LAWN + 0.05, z, dark); for (const y of [0.05, h - 0.06]) p.box(L, 0.06, 0.05, m, LAWN + y, z, dark); for (let i = 0; i < n; i++) p.box(L - 0.1, ((h - 0.14) / n) * 0.72, 0.022, m, LAWN + 0.13 + i * ((h - 0.16) / n), z, c); };
const bars = (p, x0, x1, z, h, tall = 0) => { const L = x1 - x0, m = (x0 + x1) / 2, n = Math.max(3, Math.round(L / 0.115)), top = (k) => h + Math.abs(tall) * Math.sin((k * Math.PI) / 2); for (const x of [x0 + 0.02, x1 - 0.02]) p.box(0.045, h, 0.045, x, LAWN + 0.05, z, INK); for (const y of [0.08, 0.5, h - 0.04]) p.box(L, 0.035, 0.035, m, LAWN + y, z, INK); for (let i = 1; i < n; i++) { const y = top(tall > 0 ? i / n : 1 - i / n); p.box(0.018, (tall ? y : h) - 0.02, 0.018, x0 + (L * i) / n, LAWN + 0.06, z, INK); p.ball(0.024, x0 + (L * i) / n, LAWN + 0.06 + (tall ? y : h), z, '#c9a24b'); } p.cyl(0.13, 0.13, 0.02, m, LAWN + h * 0.68, z, '#c9a24b', { rx: Math.PI / 2, layer: 'shiny' }); };
function gates(g, fr, S, { R, W, gate }, h) {
  const z = -R.front + 0.11, H = Math.max(1.3, h), p = new Pen(S), leaf = (x0, x1, open, draw) => { const q = new Pen(S); draw(q, 0, x1 - x0, 0); const o = q.done(); o.position.set(x0, 0, z); o.rotation.y = -open; g.add(o); }; // leaf：小門開著，人才走得進來
  for (const [a, b, who] of openings(fr)) {
    if (gate === 'torii' && who === 'door') { const RED = '#d4432d', m = (a + b) / 2, L = b - a; for (const x of [a + 0.02, b - 0.02]) { p.cyl(0.085, 0.1, 2.5, x, LAWN, z, RED); p.cyl(0.13, 0.14, 0.22, x, LAWN, z, INK); } p.box(L + 0.42, 0.13, 0.1, m, LAWN + 1.98, z, RED); p.box(L + 0.8, 0.1, 0.2, m, LAWN + 2.44, z, RED); p.box(L + 0.98, 0.11, 0.26, m, LAWN + 2.54, z, INK); for (const s of [-1, 1]) p.box(0.26, 0.1, 0.26, m + s * (L / 2 + 0.55), LAWN + 2.57, z, INK, { rz: s * 0.22 }); p.box(0.2, 0.34, 0.05, m, LAWN + 2.1, z, '#caa24a'); for (const k of [-0.36, -0.12, 0.12, 0.36]) { p.box(0.05, 0.12, 0.01, m + k, LAWN + 1.82, z + 0.06, '#fbfaf5'); p.box(0.05, 0.1, 0.01, m + k + 0.03, LAWN + 1.74, z + 0.065, '#fbfaf5'); } p.rod(0.022, L, m, LAWN + 1.93, z + 0.06, '#d9c08a', { rz: Math.PI / 2 }); continue; }
    if (gate === 'torii' || gate === 'none') continue;
    if (gate === 'wood' && who === 'door') { const c = '#7a5638', m = (a + b) / 2, L = b - a; for (const x of [a - 0.02, b + 0.02]) p.box(0.15, 2.2, 0.15, x, LAWN, z, c); p.box(L + 0.6, 0.16, 0.14, m, LAWN + 2.12, z, c); for (const s of [-1, 1]) { p.box(L + 0.9, 0.06, 0.72, m, LAWN + 2.4, z + s * 0.31, '#454f52', { rx: s * 0.42 }); for (let i = 0; i <= 9; i++) p.box(0.05, 0.05, 0.72, m - (L + 0.86) / 2 + ((L + 0.86) * i) / 9, LAWN + 2.44, z + s * 0.31, '#333c3f', { rx: s * 0.42 }); } p.box(L + 0.96, 0.1, 0.12, m, LAWN + 2.53, z, '#333c3f'); leaf(a + 0.06, b - 0.06, 1.25, (q, x0, x1) => { q.box(x1 - x0, 1.9, 0.03, (x0 + x1) / 2, LAWN + 0.06, 0, '#a57a50'); for (let i = 0; i <= 8; i++) q.box(0.03, 1.9, 0.05, x0 + ((x1 - x0) * i) / 8, LAWN + 0.06, 0, c); for (const y of [0.06, 0.9, 1.9]) q.box(x1 - x0, 0.07, 0.055, (x0 + x1) / 2, LAWN + y, 0, c); }); continue; }
    if (who === 'door') { leaf(a + 0.02, b - 0.02, 1.15, (q, x0, x1) => (gate === 'swing' ? bars(q, x0, x1, 0, H) : slats(q, x0, x1, 0, H, gate === 'fold' ? '#aeb8ba' : '#4a575b', gate === 'fold' ? '#7e8a8d' : '#2f393c'))); continue; }
    if (gate === 'slide') { slats(p, a, b, z, H, '#4a575b', '#2f393c'); p.box(0.3, 0.42, 0.22, a + 0.05, LAWN, z + 0.25, '#e6eae6'); p.box(b - a, 0.02, 0.09, (a + b) / 2, LAWN, z, '#6f7a7c'); }
    else if (gate === 'wood') { const m = (a + b) / 2, L = b - a; for (const y of [0.1, H * 0.5, H - 0.1]) p.box(L, 0.08, 0.05, m, LAWN + y, z, '#6b4a30'); const n = Math.round(L / 0.13); for (let i = 0; i < n; i++) p.box(0.1, H - 0.05, 0.025, a + (L * (i + 0.5)) / n, LAWN + 0.05, z + 0.03, i % 2 ? '#a57a50' : '#9b7049'); }
    else if (gate === 'swing') { const m = (a + b) / 2; bars(p, a, m - 0.01, z, H, 0.32); bars(p, m + 0.01, b, z, H, -0.32); }
    else if (gate === 'fold') { const n = Math.max(4, 2 * Math.round((b - a) / 0.62)), s = (b - a) / n; for (let i = 0; i < n; i++) { const x = a + s * (i + 0.5), ry = i % 2 ? 0.62 : -0.62, L = s / Math.cos(0.62); for (let k = 0; k < 7; k++) p.box(L, ((H - 0.12) / 7) * 0.76, 0.016, x, LAWN + 0.08 + (k * (H - 0.12)) / 7, z, '#b3bdbf', { ry }); p.box(0.035, H - 0.02, 0.035, a + s * i, LAWN + 0.03, z + (i % 2 ? 1 : -1) * 0.5 * L * Math.sin(0.62), '#7e8a8d'); } }
  }
  g.add(p.done());
}

// Y：{ R 留多寬, G 鋪什麼, W 圍什麼, gate 什麼門 }
export function fenceView(fr, S, Y) {
  const g = new THREE.Group(), { R, W, gate } = Y, p = new Pen(S), skins = [], h = W.h, sides = (g.userData.sides = {}); for (const [k, l] of Object.entries(runs(fr, R, W))) if (l.length) { const q = new Pen(S), s = []; for (const r of l) fence(q, s, W[k], r, h, S); const o = (sides[k] = q.done()); if (s.length) o.add(clad(s)); g.add(o); } // 四面分開：過一天的時候，擋在鏡頭前面的那一面會自己蹲下去
  if (W.f !== 'none' || gate !== 'none') { // 門柱，上面一盞小燈
    const z = -R.front + 0.11, H = Math.max(1.3, h) + 0.16, c = POST[W.f]; for (const [a, b, who] of openings(fr)) { if (who === 'door' && (gate === 'wood' || gate === 'torii')) continue; for (const x of [a - 0.11, b + 0.11]) { p.box(0.22, H, 0.22, x, LAWN, z, c); if (W.f === 'brick' || W.f === 'stone') { const [kind, ink] = W.f === 'brick' ? ['brick', '#a9583f'] : ['rock', '#b5a994']; for (const n of [-1, 1]) skins.push(['x', z + n * 0.114, n, x - 0.11, x + 0.11, LAWN, LAWN + H, { kind, ink }], ['z', x + n * 0.114, n, z - 0.11, z + 0.11, LAWN, LAWN + H, { kind, ink }]); } p.box(0.28, 0.05, 0.28, x, LAWN + H, z, CAP); p.box(0.13, 0.16, 0.13, x, LAWN + H + 0.05, z, '#ffe6bd', { layer: 'glow' }); p.box(0.18, 0.03, 0.18, x, LAWN + H + 0.21, z, INK); } }
  }
  g.add(p.done()); if (skins.length) g.add(clad(skins)); gates(g, fr, S, Y, h); return g;
}
