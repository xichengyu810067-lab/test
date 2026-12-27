// 水電設備：各種大小的發電機、儲油槽、白鐵水塔、桶裝瓦斯櫃、高壓受電箱。正面朝 +z。
const BOX = '#e2a53a', DEEP = '#8a6a2a', FOOT = '#3c4948', INK = '#2a3436', STEEL = '#c9d1cf', STEEL2 = '#9ba7a5';

const vents = (p, w, x, y, z, n, step = 0.075) => { for (let i = 0; i < n; i++) p.box(w, 0.026, 0.014, x, y + i * step, z, DEEP); };
const panel = (p, x, y, z, k = 1) => { p.box(0.46 * k, 0.34 * k, 0.014, x, y, z, INK); p.box(0.18 * k, 0.08 * k, 0.01, x - 0.09 * k, y + 0.18 * k, z + 0.01, '#29f0c0', { layer: 'glow' }); p.box(0.05 * k, 0.05 * k, 0.01, x + 0.13 * k, y + 0.19 * k, z + 0.01, '#ff5b3a', { layer: 'glow' }); for (let i = 0; i < 3; i++) p.box(0.05 * k, 0.04 * k, 0.01, x - 0.14 * k + i * 0.09 * k, y + 0.07 * k, z + 0.01, '#76868a'); };
const stack = (p, r, x, y, h, z) => { p.cyl(r, r, h, x, y, z, '#4b585c', { seg: 12 }); p.cyl(r * 1.35, r * 1.35, 0.03, x, y + h - 0.015, z, '#2f3a3c', { seg: 12 }); };
// 鐵箱型的發電機：底座、箱體、百葉、兩扇門、控制面板、排氣管。n 是正面有幾扇門
const canopy = (p, w, d, h, { n = 2, body = h - 0.32, pipe = 1 } = {}) => {
  const z = d / 2 - 0.02, y = 0.16, side = w * 0.27, left = -w / 2 + 0.03 + side / 2; p.box(w - 0.02, 0.16, d - 0.04, 0, 0, 0, FOOT); for (const x of [-w * 0.3, w * 0.3]) p.box(0.2, 0.08, d - 0.036, x, 0.04, 0, '#1f2829');
  p.soft(w - 0.03, body, d - 0.05, 0, y, 0, BOX, 0.05); const k = Math.max(4, Math.round((body - 0.3) / 0.085)); vents(p, side, left, y + 0.13, z - 0.002, k, (body - 0.26) / k); vents(p, side, left, y + 0.13, -z + 0.002, k, (body - 0.26) / k);
  const room = w - side - 0.16, one = room / n; for (let i = 0; i < n; i++) { const x = -w / 2 + side + 0.1 + one * (i + 0.5); for (const s of [-1, 1]) { p.box(one - 0.05, body - 0.18, 0.012, x, y + 0.09, s * (z - 0.003), '#ecb44c'); p.box(0.03, 0.14, 0.02, x + one / 2 - 0.09, y + body * 0.45, s * (z + 0.004), INK); } } panel(p, w / 2 - 0.08 - one / 2, y + body * 0.52, z + 0.008, Math.min(1, one / 0.62));
  for (let i = 0; i < 7; i++) p.box(0.012, body - 0.34, 0.05, -w / 2 + 0.012, y + 0.17, -d * 0.34 + (i * d * 0.68) / 6, DEEP);
  if (pipe) stack(p, 0.045 + w * 0.008, -w * 0.2, y + body - 0.02, h - y - body + 0.02, -d * 0.2); p.box(w * 0.2, 0.02, d * 0.5, w * 0.18, y + body - 0.006, 0, '#c98f2f');
};
// 白鐵水塔：三支腳的鐵架、一節一節的桶身、尖頂和蓋子、進出水管
const tank = (p, D, h) => {
  const r = D / 2 - 0.05, legs = 0.34, top = 0.2, y = legs + 0.05, body = h - y - top - 0.07, n = Math.max(3, Math.round(body / 0.34)), one = body / n; for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; p.box(0.055, legs + 0.02, 0.055, Math.cos(a) * (r - 0.05), 0, Math.sin(a) * (r - 0.05), STEEL2, { ry: -a }); p.box(0.14, 0.02, 0.14, Math.cos(a) * (r - 0.05), 0, Math.sin(a) * (r - 0.05), '#7d8986', { ry: -a }); }
  p.cyl(r - 0.01, r - 0.01, 0.05, 0, legs, 0, STEEL2, { seg: 28 }); for (let i = 0; i < n; i++) { p.cyl(r, r, one - 0.035, 0, y + i * one, 0, STEEL, { layer: 'shiny', seg: 32 }); p.cyl(r + 0.018, r + 0.018, 0.035, 0, y + (i + 1) * one - 0.035, 0, '#dfe5e3', { layer: 'shiny', seg: 32 }); }
  p.cyl(0.24, r, top, 0, y + body, 0, STEEL, { layer: 'shiny', seg: 32 }); p.cyl(0.25, 0.25, 0.05, 0, y + body + top, 0, '#dfe5e3', { layer: 'shiny', seg: 20 }); p.cyl(0.04, 0.04, 0.03, 0, y + body + top + 0.05, 0, STEEL2, { seg: 10 });
  p.rod(0.022, h - 0.36, r + 0.018, (h - 0.36) / 2 + 0.02, r * 0.18, '#3f8fd0'); p.rod(0.022, 0.2, r - 0.06, h - 0.33, r * 0.18, '#3f8fd0', { rz: Math.PI / 2 }); p.rod(0.022, legs, -r * 0.3, legs / 2, r * 0.5, '#3f8fd0'); p.ball(0.045, -r * 0.3, legs * 0.55, r * 0.5 + 0.03, '#ff5b3a', { rough: 1 });
  for (const s of [-1, 1]) p.rod(0.013, body, s * 0.15, y + body / 2, r + 0.03, '#7d8986'); for (let i = 0; i * 0.26 < body - 0.1; i++) p.rod(0.011, 0.3, 0, y + 0.1 + i * 0.26, r + 0.03, '#7d8986', { rz: Math.PI / 2 });
};
const flask = (p, x, z, col = '#aab5b3') => { p.cyl(0.15, 0.15, 0.78, x, 0.1, z, col, { seg: 18 }); p.ball(0.15, x, 0.88, z, col, { sy: 0.6 }); p.cyl(0.15, 0.15, 0.05, x, 0.05, z, '#5f6b69', { seg: 18 }); p.cyl(0.095, 0.095, 0.12, x, 0.97, z, '#8f9b99', { seg: 14, open: true }); p.cyl(0.035, 0.035, 0.1, x, 0.95, z, '#c9a24a', { seg: 8 }); p.box(0.2, 0.09, 0.012, x, 0.52, z + 0.147, '#ff5b3a'); };

export const SHAPES = {
  gen5(p) { // 手提靜音型：有把手、有輪子
    p.soft(0.8, 0.48, 0.5, 0, 0.1, 0, BOX, 0.09); p.soft(0.56, 0.05, 0.36, 0, 0.565, 0, '#c98f2f', 0.02); vents(p, 0.26, -0.22, 0.2, 0.251, 5, 0.06); panel(p, 0.18, 0.19, 0.252, 0.72); for (const z of [-0.2, 0.2]) { p.rod(0.02, 0.12, -0.34, 0.6, z, INK); p.rod(0.02, 0.12, 0.34, 0.6, z, INK); p.rod(0.022, 0.7, 0, 0.665, z, INK, { rz: Math.PI / 2 }); }
    for (const z of [-0.25, 0.25]) { p.cyl(0.12, 0.12, 0.07, -0.3, 0.085, z, '#20282a', { rx: Math.PI / 2, seg: 18 }); p.cyl(0.055, 0.055, 0.076, -0.3, 0.082, z, '#c9d1cf', { rx: Math.PI / 2, seg: 12 }); } for (const z of [-0.18, 0.18]) p.box(0.09, 0.11, 0.07, 0.32, 0, z, INK); p.box(0.05, 0.1, 0.12, -0.425, 0.34, 0, '#4b585c'); p.rod(0.016, 0.3, 0.42, 0.42, 0, INK, { rx: Math.PI / 2 });
  },
  gen10(p) { canopy(p, 1.5, 0.75, 1.1, { n: 1 }); },
  gen20(p) { canopy(p, 1.8, 0.85, 1.2, { n: 2, body: 0.9 }); },
  gen50(p) { canopy(p, 2.3, 1.0, 1.4, { n: 2, body: 1.08 }); },
  gen100(p) { canopy(p, 3.0, 1.1, 1.65, { n: 3, body: 1.3 }); },
  gen200(p) { canopy(p, 3.8, 1.35, 2.0, { n: 4, body: 1.6 }); stack(p, 0.075, -1.1, 1.74, 0.26, 0.28); },
  gen500(p) { // 貨櫃大小：兩支煙囪、一整面散熱風扇、上屋頂的梯子
    canopy(p, 5.4, 2.0, 2.5, { n: 5, body: 1.98, pipe: 0 }); for (const x of [-0.4, 0.5]) { p.cyl(0.17, 0.17, 0.8, x, 1.9, -0.35, '#7d8986', { rz: Math.PI / 2, seg: 18 }); stack(p, 0.085, x, 2.12, 0.38, 0.4); } for (const z of [-0.46, 0.46]) { p.cyl(0.38, 0.38, 0.05, -2.68, 1.05, z, INK, { rz: Math.PI / 2, seg: 24 }); p.cyl(0.1, 0.1, 0.06, -2.685, 1.045, z, '#c5cecb', { rz: Math.PI / 2, seg: 12 }); for (let i = 0; i < 5; i++) p.box(0.012, 0.3, 0.07, -2.705, 0.925 + Math.cos((i * Math.PI * 2) / 5) * 0.2, z + Math.sin((i * Math.PI * 2) / 5) * 0.2, '#76868a', { rx: (i * Math.PI * 2) / 5 }); }
    for (const z of [0.6, 0.86]) p.rod(0.016, 2.1, 2.7, 1.1, z, '#7d8986'); for (let i = 0; i < 7; i++) p.rod(0.013, 0.26, 2.7, 0.3 + i * 0.29, 0.73, '#7d8986', { rx: Math.PI / 2 });
  },
  oiltank(p) { p.cyl(0.46, 0.46, 1.5, 0, 0.02, 0, '#5f8f86', { rz: Math.PI / 2, seg: 30 }); for (const s of [-1, 1]) { p.ball(0.46, s * 0.75, 0.77, 0, '#5f8f86', { sx: 0.18 }); p.cyl(0.475, 0.475, 0.05, s * 0.45, 0.745, 0, '#446e66', { rz: Math.PI / 2, seg: 30 }); p.box(0.12, 0.42, 0.72, s * 0.45, 0, 0, FOOT); p.box(0.2, 0.03, 0.92, s * 0.45, 0, 0, '#1f2829'); } p.cyl(0.11, 0.11, 0.09, 0.3, 1.2, 0, '#c9d1cf', { seg: 16 }); p.rod(0.03, 0.16, -0.35, 1.28, 0, '#c9d1cf'); p.ball(0.05, -0.35, 1.35, 0, '#c9d1cf', { rough: 1 }); p.cyl(0.09, 0.09, 0.03, 0, 0.85, 0.47, '#f4f6f4', { rx: Math.PI / 2, seg: 16 }); p.box(0.012, 0.07, 0.01, 0.015, 0.87, 0.489, '#ff5b3a', { rz: -0.6 }); p.rod(0.022, 0.5, 0.7, 0.3, 0.3, '#ffb02e'); p.ball(0.045, 0.7, 0.42, 0.33, '#ff5b3a', { rough: 1 }); },
  tank1(p) { tank(p, 1.0, 1.75); },
  tank2(p) { tank(p, 1.2, 2.15); },
  tank3(p) { tank(p, 1.4, 2.4); },
  tank5(p) { tank(p, 1.75, 2.75); },
  gasrack(p, S) { p.box(1.18, 0.05, 0.46, 0, 0, 0, FOOT); p.box(1.18, 0.05, 0.48, 0, 1.43, 0, S.metal); p.box(1.16, 1.38, 0.02, 0, 0.05, -0.225, '#7d8986'); for (const s of [-1, 1]) { p.box(0.02, 1.38, 0.44, s * 0.58, 0.05, 0, '#8d9896'); p.box(0.05, 1.38, 0.05, s * 0.565, 0.05, 0.205, S.metal); } for (const x of [-0.375, 0, 0.375]) { flask(p, x, 0.02); p.rod(0.014, 0.2, x, 1.15, 0.0, '#ffb02e'); } p.rod(0.024, 1.06, 0, 1.25, 0, '#ffb02e', { rz: Math.PI / 2 }); p.cyl(0.07, 0.07, 0.03, 0.44, 1.235, 0.03, '#f4f6f4', { rx: Math.PI / 2, seg: 14 }); p.box(1.08, 0.035, 0.03, 0, 0.62, 0.215, S.metal); },
  hvbox(p) { p.box(2.36, 0.14, 1.36, 0, 0, 0, '#8f9b99'); p.soft(1.36, 1.7, 1.1, -0.44, 0.14, -0.06, '#4f7f6c', 0.05); p.soft(0.84, 1.96, 1.16, 0.72, 0.14, -0.03, '#5b8f7a', 0.05); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p.box(0.03, 1.1, 0.12, -0.98 + i * 0.135, 0.36, -0.06 + s * 0.6, '#3f6858'); for (let i = 0; i < 8; i++) p.box(0.12, 1.1, 0.03, -1.12, 0.36, -0.5 + i * 0.125, '#3f6858'); p.box(0.38, 1.6, 0.014, 0.52, 0.28, 0.554, '#699f89'); p.box(0.38, 1.6, 0.014, 0.92, 0.28, 0.554, '#699f89'); p.box(0.03, 0.2, 0.03, 0.68, 0.98, 0.565, INK); p.box(0.3, 0.16, 0.012, 0.92, 1.5, 0.565, INK); p.box(0.1, 0.05, 0.01, 0.86, 1.555, 0.574, '#ffd23c', { layer: 'glow' }); p.cyl(0.13, 0.13, 0.016, 0.52, 1.44, 0.56, '#ffd23c', { rx: Math.PI / 2, seg: 3 }); for (const x of [-0.78, -0.44, -0.1]) { p.cyl(0.05, 0.075, 0.26, x, 1.83, -0.06, '#d9b48a', { seg: 12 }); for (let i = 0; i < 3; i++) p.cyl(0.085, 0.085, 0.02, x, 1.88 + i * 0.07, -0.06, '#c79a68', { seg: 12 }); } },
};
