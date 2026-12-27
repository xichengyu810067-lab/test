// 水電瓦斯的 3D：藍色是水、黃色是瓦斯、橘色是電，像照 X 光一樣畫在房子裡面。管子怎麼走由 util.js 算，這裡只管畫。
import * as THREE from 'three';
import { Pen } from './kit.js';
import { TINT } from './util.js';

const R = { water: 0.085, gas: 0.075, power: 0.065 }, DOT = { water: '#e8f7ff', gas: '#fff6cf', power: '#fff0d6' }, STEP = 1.7, MOST = 260, UP = new THREE.Vector3(0, 1, 0);
const V = (p) => new THREE.Vector3(p[0], p[1], p[2]);
// 埋在地板下、藏在管道間裡的東西：隔著地板也看得到，跟照 X 光一樣
const xray = (opacity) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false }), FRAME = xray(0.75), FILL = xray(0.42);

export class Pipes {
  constructor() { this.root = new THREE.Group(); this.root.visible = false; this.sys = {}; this.t = 0; this.tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); this.joint = new THREE.SphereGeometry(1, 12, 8); this.bead = new THREE.SphereGeometry(1, 10, 8); }
  clear() { for (const s of Object.values(this.sys)) { s.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); }); for (const m of s.mats) m.dispose(); } if (this.kit) this.kit.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); this.root.clear(); this.sys = {}; this.kit = null; }
  // routes：util.js 算好的。on：正在看哪一種；S：這棟的配色
  set(routes, on, S) {
    if (routes && routes !== this.routes) { this.clear(); this.routes = routes; for (const k of Object.keys(TINT)) this.sys[k] = this.lines(k, routes[k]); this.kit = gearView(routes.kit, S); this.root.add(this.kit); } this.on = on; this.root.visible = !!routes; if (!routes) { if (this.routes) { this.clear(); this.routes = null; } return; }
    for (const [k, s] of Object.entries(this.sys)) { const hot = k === on; s.solid.opacity = hot ? 1 : 0.28; s.ghost.opacity = hot ? 0.72 : 0; s.dots.visible = hot && s.dots.count > 0; s.g.renderOrder = hot ? 2 : 1; } for (const g of this.kit.children) g.visible = g.userData.sys.includes(on); this.flow(0);
  }
  lines(k, list) { // 同一種管子合成一批：直的、接頭、裡面在跑的光點。擋在牆後面的那一段用淡淡的再畫一次
    const g = new THREE.Group(), r = R[k], solid = new THREE.MeshStandardMaterial({ color: TINT[k], roughness: 0.45, transparent: true, emissive: TINT[k], emissiveIntensity: 0.25 }), ghost = new THREE.MeshBasicMaterial({ color: TINT[k], transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), bead = new THREE.MeshBasicMaterial({ color: DOT[k], transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), segs = [], pts = [], paths = [], m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const l of list) { const P = l.map(V), at = [0]; P.forEach((p, i) => { pts.push(p); if (!i) return; const d = p.clone().sub(P[i - 1]), L = d.length(); at.push(at[i - 1] + L); if (L > 0.01) segs.push([P[i - 1].clone().addScaledVector(d, 0.5), L, d.normalize()]); }); if (at.at(-1) > 0.4) paths.push({ P, at }); }
    for (const [mat, order] of [[ghost, 18], [solid, 4]]) { const a = new THREE.InstancedMesh(this.tube, mat, segs.length), b = new THREE.InstancedMesh(this.joint, mat, pts.length); segs.forEach(([c, L, d], i) => a.setMatrixAt(i, m.compose(c, q.setFromUnitVectors(UP, d), new THREE.Vector3(r, L, r)))); pts.forEach((p, i) => b.setMatrixAt(i, m.compose(p, q.identity(), new THREE.Vector3(r * 1.25, r * 1.25, r * 1.25)))); for (const o of [a, b]) { o.renderOrder = order; o.frustumCulled = false; g.add(o); } }
    const n = Math.min(MOST, paths.reduce((s, { at }) => s + Math.max(1, Math.round(at.at(-1) / STEP)), 0)), dots = new THREE.InstancedMesh(this.bead, bead, Math.max(1, n)); dots.count = n; dots.renderOrder = 20; dots.frustumCulled = false; g.add(dots); this.root.add(g); return { g, solid, ghost, dots, paths, r, mats: [solid, ghost, bead] };
  }
  flow(dt) { // 光點沿著管子跑；瓦斯慢一點，電快一點
    const s = this.sys[this.on]; if (!this.root.visible || !s?.dots.visible) return; this.t += dt; const m = (this.m ||= new THREE.Matrix4()), p = (this.p ||= new THREE.Vector3()), v = { water: 1.1, gas: 0.8, power: 2.4 }[this.on], k = s.r * 1.18; let i = 0;
    for (const { P, at } of s.paths) { const T = at.at(-1), n = Math.max(1, Math.round(T / STEP)); for (let j = 0; j < n && i < s.dots.count; j++) { const u = (this.t * v + (j * T) / n) % T; let a = 1; while (a < at.length - 1 && at[a] < u) a++; p.lerpVectors(P[a - 1], P[a], (u - at[a - 1]) / (at[a] - at[a - 1] || 1)); m.makeScale(k, k, k).setPosition(p); s.dots.setMatrixAt(i++, m); } } s.dots.instanceMatrix.needsUpdate = true;
  }
}

// 水表、蓄水池、馬達、瓦斯表、鋼瓶、熱水器、電表。露在外面的一直都在（house.js 畫），埋起來的只有水電那一站才看得到
export function gearView(kit, S) {
  const out = new THREE.Group(), add = (sys, draw, mat, order) => { const p = new Pen(S); draw(p); const g = p.done(); g.userData.sys = sys; if (mat) g.traverse((m) => { if (m.isMesh) { m.material = mat; m.renderOrder = order; m.castShadow = m.receiveShadow = false; } }); out.add(g); };
  for (const [kind, x, y, z, more] of kit) {
    if (kind === 'water') add('water', (p) => { p.box(0.42, 0.1, 0.3, x, y, z, '#5b6a70'); p.cyl(0.1, 0.1, 0.09, x, y + 0.08, z, '#2f8fd6', { layer: 'shiny' }); });
    else if (kind === 'pump') for (const mat of [null, FRAME]) add('water', (p) => { p.box(0.5, 0.05, 0.34, x, y + 0.02, z, '#5b6a70'); p.cyl(0.13, 0.13, 0.36, x, y + 0.24, z - 0.18, '#d4432d', { rx: Math.PI / 2 }); p.cyl(0.09, 0.11, 0.2, x + 0.2, y + 0.06, z, '#2f8fd6'); }, mat, 17);
    else if (kind === 'cist') { const [w, d, h] = more, e = 0.07; add('water', (p) => p.box(w - e, h * 0.82, d - e, x, y + 0.04, z, '#3fa4ea'), FILL, 15); add('water', (p) => { for (const s of [-1, 1]) for (const r of [-1, 1]) { p.box(e, h, e, x + (s * w) / 2, y, z + (r * d) / 2, '#eaf6ff'); p.box(w + e, e, e, x, y + (s > 0 ? h : 0), z + (r * d) / 2, '#eaf6ff'); p.box(e, e, d + e, x + (s * w) / 2, y + (r > 0 ? h : 0), z, '#eaf6ff'); } p.cyl(0.34, 0.34, 0.06, x, y + h + 0.02, z, '#eaf6ff'); }, FRAME, 16); }
    else if (kind === 'gas') add('gas', (p) => { p.box(0.3, 0.38, 0.2, x, y, z, '#e4e6e1'); p.box(0.18, 0.1, 0.02, x, y + 0.2, z - 0.11, '#2f393c'); p.cyl(0.035, 0.035, 0.2, x - 0.08, y + 0.36, z, '#e8b51e'); p.cyl(0.035, 0.035, 0.2, x + 0.08, y + 0.36, z, '#e8b51e'); });
    else if (kind === 'bottle') add('gas', (p) => { for (const s of [-0.21, 0.21]) { p.cyl(0.18, 0.18, 0.92, x + s, y, z, '#b9c1c3', { layer: 'shiny' }); p.ball(0.18, x + s, y + 0.92, z, '#b9c1c3', { sy: 0.5 }); p.cyl(0.05, 0.05, 0.14, x + s, y + 0.98, z, '#d4432d'); } });
    else if (kind === 'boiler') add('water gas power', (p) => { if (more === 'gas') { p.box(0.46, 0.66, 0.24, x, y + 1.15, z, '#f1f3ef'); p.box(0.16, 0.08, 0.02, x, y + 1.3, z + 0.13, '#2f393c'); p.cyl(0.06, 0.06, 0.3, x, y + 1.8, z, '#c5cbcb'); } else if (more === 'heat') { p.cyl(0.3, 0.3, 1.7, x, y, z + 0.1, '#eef1ee'); p.ball(0.3, x, y + 1.7, z + 0.1, '#eef1ee', { sy: 0.35 }); p.box(0.7, 0.6, 0.3, x - 0.75, y, z + 0.1, '#dfe4e1'); p.cyl(0.21, 0.21, 0.02, x - 0.75, y + 0.3, z + 0.26, '#39464b', { rx: Math.PI / 2 }); } else { p.cyl(0.26, 0.26, 1.2, x, y + 0.7, z + 0.1, '#eef1ee'); p.ball(0.26, x, y + 1.9, z + 0.1, '#eef1ee', { sy: 0.35 }); } });
    else if (kind === 'power') add('power', (p) => { p.box(0.5, 0.62, 0.16, x, y, z, '#dfe4e1'); p.cyl(0.13, 0.13, 0.05, x, y + 0.4, z - 0.09, '#fdfdfb', { rx: Math.PI / 2 }); p.box(0.3, 0.06, 0.02, x, y + 0.14, z - 0.09, '#f0762b'); });
  } return out;
}
