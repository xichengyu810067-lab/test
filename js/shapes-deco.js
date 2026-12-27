// 擺設與屋頂的 3D 造型：大樹、燈、玩具和戶外的家具。正面一律朝 +z；原點在底面中心。

const WARM = '#ffe2b0', TAU = Math.PI * 2;
const link = (p, ra, rb, a, b, c, o = {}) => { // 從 a 點到 b 點的一根桿子，兩頭的粗細是 ra、rb
  const d = [0, 1, 2].map((i) => b[i] - a[i]), L = Math.hypot(...d);
  p.cyl(rb, ra, L, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - L / 2, (a[2] + b[2]) / 2, c, { seg: 8, ...o, rx: Math.atan2(d[2], d[1]), rz: -Math.asin(d[0] / L) }); };
const line = (p, r, pts, c, o) => { for (let i = 1; i < pts.length; i++) link(p, r, r, pts[i - 1], pts[i], c, o); };
const round = (n, f) => { for (let i = 0; i < n; i++) f((i / n) * TAU, i); };
const flat = (p, pts, depth, z, c) => p.prism(pts, depth, c, { z, ry: Math.PI / 2, layer: 'glow' }); // 正面看過去的剪影，點是 [x, y]

export const SHAPES = {
  // ---- 擺設 ----
  tree(p, S) {
    p.cyl(0.36, 0.25, 0.42, 0, 0, 0, S.pot, { seg: 28 }); p.cyl(0.385, 0.385, 0.07, 0, 0.39, 0, S.pot, { seg: 28 }); p.cyl(0.34, 0.34, 0.02, 0, 0.446, 0, '#4a3626', { seg: 24 });
    round(11, (a, i) => p.ball(0.062 + (i % 3) * 0.008, Math.cos(a) * 0.27, 0.475, Math.sin(a) * 0.27, i % 2 ? '#f4f1e8' : '#ded8ca', { rough: 1, sy: 0.7 }));
    const t = '#8a6a4a', at = [[0, 0.44, 0], [0.05, 0.85, 0.02], [-0.01, 1.2, 0]]; link(p, 0.06, 0.05, at[0], at[1], t); link(p, 0.05, 0.045, at[1], at[2], t);
    link(p, 0.04, 0.025, at[2], [0.03, 2.0, -0.04], t); link(p, 0.036, 0.022, at[2], [-0.3, 1.66, 0.12], t); link(p, 0.036, 0.022, at[1], [0.32, 1.46, 0.05], t);
    [[0.02, 2.2, -0.04, 0.29], [-0.27, 1.78, 0.12, 0.26], [0.3, 1.56, 0.07, 0.235], [0.2, 1.92, 0.2, 0.22], [0.12, 1.86, -0.3, 0.24], [-0.22, 2.02, -0.2, 0.22]].forEach(([x, y, z, r], i) => p.ball(r, x, y, z, i % 2 ? S.leaf2 : S.leaf, { rough: 2, sy: 0.94 }));
    [[-0.3, 1.6, 0.31], [0.4, 1.5, 0.24], [0.25, 2.18, 0.14], [-0.22, 2.24, 0.06], [-0.4, 1.94, 0.02], [0.4, 1.76, -0.04], [0.04, 1.74, 0.32], [-0.1, 1.7, -0.36]].forEach(([x, y, z], i) => p.ball(0.135, x, y, z, i % 2 ? S.leaf : S.leaf2, { rough: 1, sy: 0.9 })); },
  roundrug(p, S) { [[1.1, 0.017, S.rug], [0.97, 0.021, S.rug2], [0.7, 0.025, S.accent], [0.66, 0.029, S.rug], [0.36, 0.033, S.rug2]].forEach(([r, h, c]) => p.cyl(r, r, h, 0, 0, 0, c, { seg: 48 })); },
  pendant(p, S) {
    p.cyl(0.13, 0.13, 0.04, 0, 3.11, 0, S.metal, { seg: 24 }); p.rod(0.01, 0.42, 0, 2.9, 0, S.metal); p.ball(0.035, 0, 2.7, 0, S.metal, { rough: 1 });
    const R = 0.33, at = (a, y, r = R) => [Math.cos(a) * r, y, Math.sin(a) * r]; round(20, (a) => link(p, 0.018, 0.018, at(a, 2.5), at(a + TAU / 20 + 0.02, 2.5), S.metal)); round(3, (a) => link(p, 0.007, 0.007, at(a, 2.5), [0, 2.7, 0], S.metal));
    round(6, (a, i) => { const [x, , z] = at(a), y = i % 2 ? 2.27 : 2.36; p.rod(0.008, 2.5 - y, x, (2.5 + y) / 2, z, S.metal); p.cyl(0.035, 0.05, 0.05, x, y + 0.085, z, S.metal, { seg: 10 }); p.ball(0.11, x, y, z, i % 2 ? '#ffd699' : WARM, { layer: 'glow', rough: 2 }); });
    p.rod(0.008, 0.32, 0, 2.54, 0, S.metal); p.cyl(0.04, 0.06, 0.05, 0, 2.35, 0, S.metal, { seg: 10 }); p.ball(0.14, 0, 2.23, 0, '#fff0cf', { layer: 'glow' }); },
  neon(p, S) {
    p.soft(1.18, 1.36, 0.07, 0, 0.44, -0.02, S.dark, 0.03); for (const i of [-1, 1]) { p.box(0.05, 1.5, 0.05, i * 0.42, 0.02, -0.075, S.metal); p.soft(0.09, 0.05, 0.34, i * 0.42, 0, 0, S.metal, 0.02); } for (const y of [0.62, 1.32]) p.box(0.84, 0.05, 0.03, 0, y, -0.07, S.metal); p.box(0.22, 0.16, 0.06, 0, 0.88, -0.08, S.metal); p.box(0.04, 0.03, 0.01, 0.06, 0.95, -0.112, '#1fc7bd', { layer: 'glow' });
    const z = 0.06, G = { layer: 'glow' }, T = '#1fc7bd', K = '#ff5b3a', Y = '#ffd23c', H = { [T]: '#1c5a5c', [K]: '#74301f', [Y]: '#6e5a1e' };
    const n = (c, r, d, ...q) => { line(p, r, q.map(([x, y]) => [x, y, z]), c, G); q.forEach(([x, y]) => p.cyl(r, r, r * 1.3, x, y - r * 0.65, z, c, { ...G, rx: Math.PI / 2, seg: 10 })); // 燈管轉角補圓；後面貼一圈暗色的光暈
      for (let i = 1; i < q.length; i++) { const [a, b] = [q[i - 1], q[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); p.box(L + 0.06, 0.1, 0.004, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.05, d, H[c], { ...G, rz: Math.atan2(b[1] - a[1], b[0] - a[0]) }); } };
    n(T, 0.027, 0.018, [-0.48, 1.6], [0.08, 1.6], [-0.2, 1.14], [-0.48, 1.6]); n(T, 0.027, 0.018, [-0.2, 1.14], [-0.2, 0.7]); n(T, 0.027, 0.018, [-0.4, 0.68], [0, 0.68]); n(K, 0.02, 0.023, [-0.2, 1.3], [0.04, 1.72]); line(p, 0.018, [[-0.37, 1.46, z], [-0.12, 1.46, z]], '#7fd9d2', G); p.ball(0.06, -0.27, 1.4, z, Y, { ...G, rough: 1, sz: 0.5 });
    const h = [[0, 0.055], [0.045, 0.115], [0.105, 0.125], [0.155, 0.09], [0.17, 0.025], [0.14, -0.045], [0, -0.2]], at = (k) => ([x, y]) => [0.34 + k * x, 1.45 + y]; n(K, 0.025, 0.018, ...h.map(at(1)), ...h.slice(0, -1).reverse().map(at(-1)));
    n(Y, 0.025, 0.018, [0.4, 1.12], [0.2, 0.84], [0.33, 0.84], [0.25, 0.58], [0.48, 0.92], [0.35, 0.92], [0.4, 1.12]); },
  disco(p, S) {
    p.cyl(0.1, 0.1, 0.035, 0, 3.115, 0, S.metal, { seg: 20 }); p.rod(0.01, 0.34, 0, 2.95, 0, S.metal); p.cyl(0.05, 0.07, 0.05, 0, 2.785, 0, S.metal, { seg: 12 }); p.ball(0.246, 0, 2.55, 0, '#8d9a9b', { layer: 'shiny' });
    const G = ['#ffd23c', '#ff8a6c', '#7fd9d2', '#ffffff', '#ffb3c8', '#a9e6ff'];
    for (let r = 0; r < 9; r++) { const f = ((r - 4) / 9) * Math.PI, m = Math.max(4, Math.round(20 * Math.cos(f))), w = (Math.cos(f) * 0.25 * TAU) / m - 0.012;
      round(m, (t, i) => { const x = Math.cos(f) * Math.sin(t), y = Math.sin(f), z = Math.cos(f) * Math.cos(t), a = Math.atan2(-y, z), b = Math.asin(x), k = (r * 7 + i * 5) % 11, lit = k < 4; // 每一片鏡子貼著球面，照經緯線排好
        p.box(w, 0.074, 0.018, x * 0.25, 2.55 + y * 0.25 - 0.037, z * 0.25, lit ? G[(r * 5 + i) % 6] : k % 2 ? '#eef4f4' : '#c3cfd1', { layer: lit ? 'glow' : 'shiny', rx: a, ry: b, rz: Math.atan2(-Math.sin(t) * Math.sin(a), Math.cos(t) * Math.cos(b) + Math.sin(t) * Math.cos(a) * Math.sin(b)) }); }); } },
  telescope(p, S) {
    for (const [x, z] of [[-0.38, -0.3], [0.38, -0.3], [0, 0.41]]) { link(p, 0.026, 0.032, [x, 0.01, z], [x * 0.12, 1.08, z * 0.12], S.wood); link(p, 0.012, 0.012, [0, 0.52, 0], [x * 0.56, 0.545, z * 0.56], S.metal); p.cyl(0.032, 0.037, 0.03, x, 0, z, S.dark, { seg: 10 }); }
    p.cyl(0.075, 0.075, 0.06, 0, 1.05, 0, S.metal, { seg: 16 }); p.cyl(0.045, 0.045, 0.12, 0, 1.1, 0, S.metal, { seg: 12 });
    const e = 0.62, s = Math.sin(e), c = Math.cos(e), P = (t, u = 0, x = 0) => [x, 1.23 + t * s + u * c, t * c - u * s], tube = (r, a, b, col, o) => link(p, r, r, P(a), P(b), col, { seg: 24, ...o });
    tube(0.105, -0.34, 0.34, S.white); tube(0.13, 0.25, 0.43, S.white); tube(0.137, 0.28, 0.32, S.accent); tube(0.113, -0.06, 0.05, S.metal); tube(0.113, -0.36, -0.32, S.accent); tube(0.115, 0.42, 0.436, '#22302f'); tube(0.097, 0.42, 0.442, '#7fd9d2', { layer: 'shiny' });
    tube(0.05, -0.42, -0.35, S.dark, { seg: 12 }); link(p, 0.036, 0.036, P(-0.39, 0), P(-0.39, 0.12), S.dark, { seg: 12 }); link(p, 0.05, 0.044, P(-0.39, 0.12), P(-0.39, 0.16), S.metal, { seg: 12 });
    link(p, 0.03, 0.036, P(-0.26, 0.165), P(0.06, 0.165), S.dark, { seg: 12 }); for (const t of [-0.18, -0.02]) link(p, 0.012, 0.012, P(t, 0.09), P(t, 0.15), S.metal); link(p, 0.012, 0.012, [0.06, 1.16, 0], [0.2, 1.08, -0.12], S.metal); p.ball(0.03, 0.2, 1.08, -0.12, S.accent, { rough: 1 }); },
  growshelf(p, S) {
    for (const i of [-1, 1]) for (const j of [-1, 1]) p.box(0.04, 1.88, 0.04, i * 0.63, 0, j * 0.2, S.metal); p.box(1.22, 1.6, 0.012, 0, 0.24, -0.2, '#f7dfe6'); p.box(1.22, 1.58, 0.006, 0, 0.25, -0.191, '#e6bccb', { layer: 'glow' });
    for (const y of [0.22, 0.78, 1.34]) p.box(1.3, 0.04, 0.43, 0, y, -0.01, S.metal); for (const j of [-1, 1]) p.box(1.3, 0.036, 0.036, 0, 1.862, j * 0.2, S.metal); for (const i of [-0.63, 0, 0.63]) p.box(0.036, 0.03, 0.4, i, 1.865, 0, S.metal); p.box(1.24, 0.03, 0.1, 0, 1.845, 0.03, S.white);
    for (const y of [0.78, 1.34, 1.86]) { p.box(1.31, 0.05, 0.03, 0, y - 0.015, 0.212, '#fff1f4', { layer: 'glow' }); p.box(1.2, 0.03, 0.08, 0, y - 0.034, 0.03, '#ffd3e2', { layer: 'glow' }); p.box(1.21, 0.16, 0.006, 0, y - 0.185, -0.185, '#ffdce8', { layer: 'glow' }); }
    const pots = [S.pot, S.accent, S.ceramic, S.fabric2]; [0.26, 0.82, 1.38].forEach((y, r) => { for (let i = 0; i < 3; i++) { const x = -0.4 + i * 0.4, z = 0.01, k = [0, 1, 2, 3, 2, 0, 1, 0, 3][r * 3 + i], l = [S.leaf, S.leaf2];
      p.cyl(0.098, 0.07, 0.15, x, y, z, pots[(i + r * 2 + 1) % 4], { seg: 16 }); p.cyl(0.108, 0.108, 0.03, x, y + 0.135, z, pots[(i + r * 2 + 1) % 4], { seg: 16 });
      if (k === 0) [[-0.06, 0.27, -0.01, 0.12], [0.075, 0.25, 0.04, 0.1], [0.02, 0.36, -0.03, 0.09]].forEach(([a, b, c, q], j) => p.ball(q, x + a, y + b, z + c, l[j % 2], { rough: 1 }));
      if (k === 1) for (let j = 0; j < 7; j++) link(p, 0.032, 0.004, [x + (j - 3) * 0.018, y + 0.14, z], [x + (j - 3) * 0.05, y + 0.46 - Math.abs(j - 3) * 0.055, z + (j % 2 ? 0.06 : -0.05)], l[j % 2], { seg: 6 });
      if (k === 2) { p.ball(0.095, x, y + 0.26, z, S.leaf, { rough: 1, sy: 1.4 }); p.ball(0.05, x + 0.11, y + 0.29, z, S.leaf, { rough: 1, sy: 1.4 }); p.ball(0.045, x, y + 0.41, z, '#ff8a6c', { rough: 1 }); }
      if (k === 3) { p.ball(0.1, x, y + 0.2, z, S.leaf, { rough: 1, sy: 0.7 }); [[-0.08, 0.31, 0.03], [0.08, 0.3, 0.05], [0, 0.39, -0.02]].forEach(([a, b, c]) => { link(p, 0.009, 0.009, [x, y + 0.2, z], [x + a, y + b, z + c], S.leaf2, { seg: 5 }); p.ball(0.055, x + a, y + b, z + c, '#ffd23c', { rough: 1, sy: 0.8 }); }); } } }); },
  giantduck(p, S) {
    const Y = '#ffd23c', O = '#ff8a2e'; p.ball(1, 0, 0.45, -0.05, Y, { sx: 0.64, sy: 0.45, sz: 0.72 });
    p.ball(0.37, 0, 1.13, 0.24, Y, { sy: 0.97 }); p.cyl(0.29, 0.34, 0.09, 0, 0.8, 0.2, S.accent, { seg: 28, rx: 0.1 }); link(p, 0.19, 0.035, [0, 0.6, -0.5], [0, 0.93, -0.73], Y, { seg: 18 }); p.ball(0.036, 0, 0.93, -0.73, Y, { rough: 1 });
    for (const i of [-1, 1]) { p.ball(1, i * 0.57, 0.52, -0.12, '#ffc125', { sx: 0.075, sy: 0.2, sz: 0.36, rx: 0.22, rz: i * 0.16 }); p.ball(0.056, i * 0.185, 1.22, 0.535, '#22302f', { layer: 'shiny', sy: 1.25 }); p.ball(0.018, i * 0.175, 1.255, 0.588, '#ffffff', { layer: 'glow', rough: 1 }); p.ball(0.06, i * 0.265, 1.06, 0.475, '#ff9a6c', { rough: 1, sz: 0.5, ry: i * 0.75 }); }
    p.ball(1, 0, 1.09, 0.62, O, { sx: 0.19, sy: 0.05, sz: 0.18, rx: -0.14 }); p.ball(1, 0, 1.03, 0.59, '#f0702a', { sx: 0.15, sy: 0.04, sz: 0.14, rx: 0.1 }); },

  // ---- 屋頂 ----
  gazebo(p, S) {
    p.box(2.1, 0.08, 1.9, 0, 0, 0, S.dark); p.box(2.2, 0.13, 2.0, 0, 0.08, 0, S.wood); p.soft(1.94, 0.2, 1.74, 0, 0.21, 0, S.white, 0.07);
    for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = i * 1.03, z = j * 0.93, u = i * 0.96, v = j * 0.86; p.box(0.09, 1.76, 0.09, x, 0.2, z, S.wood); p.cyl(0.13, 0.05, 0.78, u, 1.14, v, S.cushion, { seg: 10 }); p.cyl(0.05, 0.12, 0.72, u, 0.42, v, S.cushion, { seg: 10 }); p.cyl(0.062, 0.062, 0.06, u, 1.11, v, S.accent, { seg: 10 }); }
    for (const j of [-1, 1]) p.box(2.2, 0.08, 0.07, 0, 1.9, j * 0.93, S.wood); for (const i of [-1, 1]) p.box(0.07, 0.07, 1.8, i * 1.03, 1.906, 0, S.wood);
    for (let k = 0; k < 5; k++) { const a = 1.04 - k * 0.22, b = 0.94 - k * 0.2, y = 1.98 + k * 0.083; for (const j of [-1, 1]) { p.box(a * 2 + 0.1, 0.03, 0.11, 0, y, j * b, S.wood, { rx: j * 0.4 }); p.box(0.11, 0.03, b * 2 - 0.02, j * a, y + 0.005, 0, S.wood, { rz: -j * 0.37 }); } }
    for (const i of [-1, 1]) for (const j of [-1, 1]) link(p, 0.022, 0.022, [i * 1.02, 1.96, j * 0.92], [0, 2.33, 0], S.dark); p.ball(0.055, 0, 2.345, 0, S.accent, { rough: 1, sy: 0.9 });
    for (const [x, c] of [[-0.62, S.fabric2], [0, S.accent], [0.62, S.fabric2]]) p.soft(0.54, 0.4, 0.15, x, 0.43, -0.68, c, 0.06, { rx: -0.3 }); p.soft(1.96, 0.05, 0.5, 0, 0.375, 0.5, S.fabric2, 0.024); },
  swing(p, S) {
    for (const i of [-1, 1]) { for (const j of [-1, 1]) link(p, 0.03, 0.03, [i * 0.8, 0.012, j * 0.56], [i * 0.74, 1.82, 0], S.wood); p.box(0.04, 0.05, 0.62, i * 0.782, 0.62, 0, S.wood); } p.rod(0.032, 1.56, 0, 1.8, 0, S.wood, { rz: Math.PI / 2 });
    for (let i = 0; i < 9; i++) for (const j of [-1, 1]) { const c = i % 2 ? S.white : S.accent, x = -0.744 + i * 0.186; p.box(0.186, 0.028, 0.5, x, 1.88, j * 0.24, c, { rx: j * 0.26 }); p.box(0.186, 0.1 - (i % 2) * 0.03, 0.02, x, 1.735 + (i % 2) * 0.03, j * 0.478, c); }
    for (const i of [-1, 1]) { for (const j of [-1, 1]) link(p, 0.009, 0.009, [i * 0.62, 1.8, 0], [i * 0.62, j > 0 ? 0.62 : 0.86, j > 0 ? 0.2 : -0.24], S.metal); p.box(0.05, 0.05, 0.5, i * 0.62, 0.6, 0, S.wood); p.box(0.045, 0.3, 0.045, i * 0.62, 0.31, 0.2, S.wood); p.box(0.045, 0.56, 0.045, i * 0.62, 0.31, -0.24, S.wood); }
    p.box(1.29, 0.05, 0.52, 0, 0.29, 0, S.wood); p.box(1.2, 0.09, 0.03, 0, 0.8, -0.27, S.wood); for (const i of [-1, 1]) { p.soft(0.585, 0.13, 0.5, i * 0.295, 0.33, 0.01, S.fabric2, 0.05); p.soft(0.585, 0.42, 0.11, i * 0.295, 0.44, -0.21, S.fabric2, 0.05, { rx: -0.12 }); } p.soft(0.24, 0.26, 0.1, -0.47, 0.46, -0.09, S.cushion, 0.04, { rx: -0.28, rz: 0.1 }); },
  firepit(p, S) {
    round(14, (a, i) => { const r = 0.058 + (i % 3) * 0.006; p.ball(r, Math.cos(a) * 0.43, r * 0.76, Math.sin(a) * 0.43, ['#e6e1d6', '#b8b5ab', '#cfc8ba'][i % 3], { rough: 1, sy: 0.76 }); });
    p.cyl(0.2, 0.25, 0.07, 0, 0, 0, S.dark, { seg: 20 }); p.cyl(0.38, 0.2, 0.22, 0, 0.065, 0, S.stone, { seg: 28 }); p.cyl(0.41, 0.4, 0.05, 0, 0.27, 0, S.stone, { seg: 28 }); p.cyl(0.335, 0.335, 0.008, 0, 0.317, 0, '#3a2a24', { seg: 24 }); p.cyl(0.25, 0.25, 0.012, 0, 0.317, 0, '#ff5b3a', { layer: 'glow', seg: 18 });
    round(5, (a) => { const x = Math.cos(a + 0.4), z = Math.sin(a + 0.4); link(p, 0.036, 0.034, [x * 0.27, 0.35, z * 0.27], [x * -0.02, 0.45, z * -0.02], '#6b4630'); p.ball(0.03, x * 0.275, 0.349, z * 0.275, '#d9a873', { rough: 1 }); });
    const f = (x, z, r, h, c) => { p.ball(r, x, 0.35 + r * 0.5, z, c, { layer: 'glow', rough: 1 }); link(p, r * 0.95, 0.004, [x, 0.36 + r * 0.6, z], [x * 0.75, 0.35 + h, z * 0.75], c, { layer: 'glow', seg: 8 }); };
    f(0, 0, 0.1, 0.25, '#ffb02e'); round(5, (a, i) => f(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.07, 0.15 + (i % 2) * 0.045, i % 2 ? '#ff8a2e' : '#ff5b3a')); round(3, (a) => f(Math.cos(a + 1) * 0.17, Math.sin(a + 1) * 0.17, 0.04, 0.11, '#ffe08a')); },
  veggie(p, S) {
    const X = -0.13; p.box(1.26, 0.36, 0.7, X, 0.04, 0, '#4a3626'); for (const j of [-1, 1]) for (let k = 0; k < 3; k++) p.box(1.3, 0.128, 0.04, X, 0.03 + k * 0.136, j * 0.37, S.wood); for (const i of [-1, 1]) { for (let k = 0; k < 3; k++) p.box(0.04, 0.128, 0.7, X + i * 0.63, 0.03 + k * 0.136, 0, S.wood); for (const j of [-1, 1]) p.box(0.07, 0.48, 0.07, X + i * 0.625, 0, j * 0.36, S.dark); }
    for (let i = 0; i < 3; i++) { const x = X - 0.41 + i * 0.41, m = i % 2 ? -1 : 1, h = i % 2 ? 1.0 : 1.09; p.rod(0.014, h - 0.38, x, (h + 0.38) / 2, -0.17, S.wood); [[-0.05, 0.53, 0.02, 0.15], [0.07, 0.66, -0.02, 0.135], [-0.05, 0.79, 0.01, 0.115], [0.02, 0.9, 0, 0.075]].forEach(([a, y, z, r], k) => p.ball(r, x + a * m, y, z - 0.17, k % 2 ? S.leaf2 : S.leaf, { rough: 1, sy: 0.88 }));
      [[-0.09, 0.53, 0.15], [0.05, 0.64, 0.13], [0.17, 0.7, 0.05], [-0.09, 0.78, 0.11], [-0.18, 0.62, 0.02], [0.05, 0.62, -0.16], [-0.07, 0.8, -0.11]].forEach(([a, y, z]) => p.ball(0.053, x + a * m, y, z - 0.17, '#ff5b3a', { rough: 1 })); }
    for (let i = 0; i < 3; i++) { const x = X - 0.47 + i * 0.26; p.ball(0.085, x, 0.465, 0.17, '#c6df7c', { rough: 1, sy: 0.9 }); round(6, (a) => p.box(0.1, 0.02, 0.1, x + Math.cos(a) * 0.08, 0.425, 0.17 + Math.sin(a) * 0.08, '#8fbf4f', { ry: -a, rz: 0.6 })); }
    for (let i = 0; i < 6; i++) { const x = X + 0.24 + (i % 3) * 0.14, z = i > 2 ? 0.26 : 0.1; p.cyl(0.046, 0.034, 0.1, x, 0.38, z, '#ff8a2e', { seg: 10 }); for (const a of [-1, 0, 1]) link(p, 0.008, 0.024, [x, 0.475, z], [x + a * 0.055, 0.62 - Math.abs(a) * 0.03, z + (a ? 0.02 : -0.02)], a ? S.leaf : S.leaf2, { seg: 6 }); }
    p.cyl(0.085, 0.105, 0.21, 0.67, 0, 0.08, S.accent, { seg: 18 }); p.cyl(0.07, 0.07, 0.008, 0.67, 0.208, 0.08, '#2f7f86', { seg: 14 }); link(p, 0.022, 0.015, [0.67, 0.07, 0.16], [0.68, 0.27, 0.32], S.accent); link(p, 0.02, 0.045, [0.68, 0.262, 0.313], [0.682, 0.3, 0.345], S.accent, { seg: 12 }); line(p, 0.013, [[0.67, 0.19, 0.0], [0.67, 0.31, 0.02], [0.67, 0.33, 0.1], [0.67, 0.2, 0.15]], S.accent); },
  outscreen(p, S) {
    for (const i of [-1, 1]) { p.rod(0.028, 2.14, i * 1.16, 1.09, 0, S.metal); p.ball(0.04, i * 1.16, 2.16, 0, S.metal, { rough: 1 }); p.soft(0.08, 0.06, 0.6, i * 1.16, 0, 0, S.metal, 0.025); link(p, 0.014, 0.014, [i * 1.16, 0.05, 0.24], [i * 1.16, 0.5, 0], S.metal); }
    p.box(2.2, 1.3, 0.03, 0, 0.7, 0, S.dark); p.box(2.08, 1.18, 0.006, 0, 0.76, -0.017, S.fabric); for (const i of [-0.5, 0.5]) p.box(0.05, 1.26, 0.02, i, 0.72, -0.024, S.metal); for (const i of [-1, 1]) for (const y of [0.78, 1.9]) p.rod(0.01, 0.1, i * 1.12, y, 0, S.metal, { rz: Math.PI / 2 });
    const w = 1.04; p.box(w * 2, 1.18, 0.006, 0, 0.76, 0.018, '#2c5878', { layer: 'glow' }); p.box(w * 2, 0.52, 0.006, 0, 0.76, 0.023, '#3f8fa0', { layer: 'glow' }); p.cyl(0.24, 0.24, 0.006, 0.42, 1.36, 0.028, '#467a93', { layer: 'glow', rx: Math.PI / 2, seg: 28 }); p.cyl(0.17, 0.17, 0.006, 0.42, 1.36, 0.033, '#fff0cf', { layer: 'glow', rx: Math.PI / 2, seg: 28 });
    flat(p, [[-w, 1.02], [w, 1.02], [w, 1.3], [0.62, 1.12], [0.2, 1.24], [-0.24, 1.42], [-0.66, 1.68], [-w, 1.4]], 0.006, 0.041, '#1f6470'); flat(p, [[-0.76, 1.6], [-0.66, 1.68], [-0.48, 1.565], [-0.6, 1.54], [-0.68, 1.58]], 0.006, 0.047, '#f4f6f4'); flat(p, [[-w, 0.76], [w, 0.76], [w, 1.04], [0.7, 1.0], [0.3, 0.88], [-0.2, 0.86], [-0.7, 1.0], [-w, 1.02]], 0.006, 0.053, '#173f45');
    for (const [y, l] of [[0.98, 0.34], [0.92, 0.2]]) p.box(l, 0.025, 0.006, 0.42, y, 0.034, '#ffe2b0', { layer: 'glow' }); for (const [x, y] of [[-0.9, 1.84], [-0.36, 1.8], [-0.1, 1.62], [0.1, 1.86], [0.82, 1.74], [-0.62, 1.88]]) p.box(0.03, 0.03, 0.006, x, y, 0.026, '#ffffff', { layer: 'glow', rz: 0.78 });
    p.box(0.2, 0.13, 0.006, -0.52, 0.93, 0.06, '#ff8a5c', { layer: 'glow' }); flat(p, [[-0.65, 1.05], [-0.39, 1.05], [-0.52, 1.17]], 0.006, 0.06, '#ff5b3a'); p.box(0.05, 0.05, 0.006, -0.52, 0.97, 0.066, '#ffd23c', { layer: 'glow' });
    const s = (i) => [-1.16 + i * 0.232, 2.04 + ((i - 5) / 5) ** 2 * 0.12, 0.03]; for (let i = 0; i < 10; i++) link(p, 0.006, 0.006, s(i), s(i + 1), S.metal, { seg: 5 }); for (let i = 1; i < 10; i++) { const [x, y, z] = s(i); p.ball(0.036, x, y - 0.03, z + 0.02, i % 2 ? '#ffd23c' : WARM, { layer: 'glow', rough: 1 }); } },
};
