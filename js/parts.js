// 好幾件家具共用的小零件：桌腳、盆栽、餐椅、螢幕。
export const LED = ['#29f0c0', '#29f0c0', '#6fe3ff', '#ffffff', '#ff8a5c'];

export const legs = (p, w, d, h, c, r = 0.02) => { for (const i of [-1, 1]) for (const j of [-1, 1]) p.rod(r, h, i * (w / 2 - 0.06), h / 2, j * (d / 2 - 0.06), c); };
export const plant = (p, x, z, k = 1, pot = '#e9e4da') => {
  p.cyl(0.17 * k, 0.13 * k, 0.32 * k, x, 0, z, pot); p.cyl(0.15 * k, 0.15 * k, 0.02, x, 0.31 * k, z, '#4a3626');
  p.rod(0.018, 0.75 * k, x, 0.6 * k, z, '#6b4a30');
  [[0, 1.15, 0, 0.27], [0.17, 0.95, 0.08, 0.2], [-0.16, 0.9, -0.08, 0.21], [0.03, 0.82, 0.19, 0.17]].forEach(([a, b, c, r], i) => p.ball(r * k, x + a * k, b * k, z + c * k, i % 2 ? p.S.leaf2 : p.S.leaf, { rough: 1, sy: 1.12 }));
};
export const chair = (p, x, z, r, S) => {
  const c = Math.cos(r), s = Math.sin(r), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  p.soft(0.44, 0.06, 0.44, x, 0.44, z, S.fabric2, 0.03, { ry: r });
  const [bx, bz] = at(0, -0.2); p.soft(0.44, 0.38, 0.05, bx, 0.52, bz, S.fabric2, 0.025, { ry: r });
  for (const i of [-1, 1]) for (const j of [-1, 1]) { const [lx, lz] = at(i * 0.18, j * 0.18); p.rod(0.014, 0.44, lx, 0.22, lz, S.wood); }
};
export const screen = (p, w, h, x, y, z, col = '#8fd8ea') => { p.box(w, h, 0.035, x, y, z, '#14191b'); p.box(w - 0.03, h - 0.03, 0.006, x, y + 0.015, z + 0.02, col, { layer: 'glow' }); };
