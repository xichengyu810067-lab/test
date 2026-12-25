// 鏡頭、光線、點選與拖曳。只在有變化時重畫，省電也順。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FH, TANK, footprint } from './plan.js';
import { ITEMS } from './catalog.js';
import { DECK_Y } from './house.js';

const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const D2R = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), REST = 30000; // REST：多久沒人碰就停下水面動畫

export class View {
  constructor(el, house, hooks) {
    this.el = el; this.house = house; this.hooks = hooks; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.ACESFilmicToneMapping;
    el.prepend(r.domElement); r.domElement.setAttribute('role', 'img'); r.domElement.setAttribute('aria-label', '可旋轉的房子 3D 模型');
    this.scene = new THREE.Scene(); this.ambient();
    this.cam = new THREE.PerspectiveCamera(24, 1, 1, 400);
    this.sun = new THREE.DirectionalLight('#fff4e2', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04; this.sun.shadow.radius = 3;
    Object.assign(this.sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 90 });
    this.hemi = new THREE.HemisphereLight('#eafcff', '#cdb89a', 1); this.scene.add(this.sun, this.sun.target, this.hemi, house.root);
    this.ctl = new OrbitControls(this.cam, r.domElement); Object.assign(this.ctl, { enableDamping: !this.calm, dampingFactor: 0.09, minPolarAngle: 0.04, maxPolarAngle: 1.52, minDistance: 8, maxDistance: 130, zoomSpeed: 0.8, rotateSpeed: 0.75 });
    this.ctl.addEventListener('change', () => this.moved()); this.ctl.addEventListener('start', () => { this.take(); this.hooks.touched?.(); });
    this.mark = this.makeMark(); this.scene.add(this.mark); this.tweens = new Set(); this.labels = []; this.t0 = performance.now(); this.k = 0; this.setNight(0, 0);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.wake(); }); this.io.observe(el);
    document.addEventListener('visibilitychange', () => this.stir()); for (const n of ['pointerdown', 'pointermove', 'wheel', 'keydown']) window.addEventListener(n, () => this.stir(), { passive: true });
    // 手機切到別的 app 再回來，顯示卡可能已經把畫面丟掉：等它恢復，重建環境光再畫一次
    r.domElement.addEventListener('webglcontextlost', () => this.hooks.lost?.(true)); r.domElement.addEventListener('webglcontextrestored', () => setTimeout(() => { this.ambient(); this.hooks.lost?.(false); this.dirty(true); }));
    this.bind(); this.seen = true; this.stir(); this.resize();
  }
  ambient() { const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  stir() { this.last = performance.now(); this.wake(); }
  alive() { const h = this.house; return !!h.levels && !this.calm && !this.lazy && performance.now() - this.last < REST && h.stage !== 'land' && h.stage !== 'build' && (h.focus == null || h.focus === 5 || h.order[h.focus] === 'ai'); } // 看得到水或機房燈號時才需要一直動
  // ---- 畫面更新 ----
  wake() { if (!this.raf && this.seen && !document.hidden) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  dirty(shadow) { this.need = true; if (shadow) this.renderer.shadowMap.needsUpdate = true; this.wake(); }
  moved() { const d = new THREE.Vector3().subVectors(this.cam.position, this.ctl.target).normalize(); if (this.house.levels && this.house.walls(d)) this.renderer.shadowMap.needsUpdate = true; this.dirty(); }
  frame(t) {
    this.raf = 0; const busy = this.tweens.size > 0; for (const w of [...this.tweens]) { const k = Math.min(1, (t - w.t) / w.d); w.f(ease(k)); if (k >= 1) { this.tweens.delete(w); w.done?.(); } this.need = true; }
    if (this.ctl.enableDamping && (!this.fly || this.fly.free)) this.ctl.update();
    const amb = this.alive(); if (amb && t - (this.ta || 0) > 40) { this.ta = t; this.house.tick((t - this.t0) / 1000); this.need = true; }
    if (this.need) { this.need = false; const a = performance.now(); this.renderer.render(this.scene, this.cam); this.place(); const ms = performance.now() - a; this.cost = (this.cost || 8) * 0.9 + ms * 0.1; if (this.cost > 45 && !busy) this.lazy = true; }
    if (amb || this.tweens.size || this.need) this.wake();
  }
  tween(d, f, done) { if (this.calm || !d) { f(1); done?.(); this.dirty(true); return null; } const w = { t: performance.now(), d, f, done }; this.tweens.add(w); this.wake(); return w; }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h || (w === this.w && h === this.h && this.renderer.getPixelRatio() === Math.min(devicePixelRatio || 1, 2))) return;
    const big = Math.abs(w / (this.w || 1) - 1) > 0.2 || Math.abs(h / (this.h || 1) - 1) > 0.2; this.w = w; this.h = h; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.hooks.resized?.();
    if (this.pose && (big || !this.user)) this.aim(this.pose, this.fly && !this.fly.free ? Math.max(0, this.fly.until - performance.now()) : 0); this.dirty(); // 自己轉好的角度，視窗差一點點時不要動它
  }
  // ---- 鏡頭 ----
  box() { const h = this.house, e = h.explode; h.explode = h.goal; const b = this.span(); h.explode = e; return b; } // 樓層還在拉開或收回時，照最後的高度取景
  span() { // 目前要看的範圍
    const h = this.house, fr = h.fr, i = h.focus; if (i != null) { const y = h.floorY(i); return [[-0.4, y, i === 5 ? -0.4 : -1.5], [fr.w + 0.4, y + (i === 5 ? 3 : 1.6), fr.d + (h.order[i] === 'ai' ? 1.4 : 0.4)]]; } // AI 那層後面有室外機陽台
    if (h.stage === 'land') { const b = h.site.bounds; return [[b.x0 - 0.4, 0, b.z0 - 0.4], [b.x1 + 0.4, DECK_Y, b.z1 + 0.4]]; }
    const top = (h.stage === 'build' ? 5 * FH : h.baseY(5)) + TANK + 4.3; return [[-0.8, 0, -1.4], [fr.w + 0.8, top, fr.d + 0.8]];
  }
  aim(p, ms = 900) { // p: {az, el, pad}
    this.pose = p; const [a, b] = this.box(), c = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), az = p.az * D2R, el = p.el * D2R;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), rt = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = new THREE.Vector3().crossVectors(dir, rt);
    const ty = Math.tan((this.cam.fov * D2R) / 2), inset = this.inset || { l: 0, r: 0, t: 0, b: 0 }, W = this.w || 1, H = this.h || 1, uw = Math.max(80, W - inset.l - inset.r), uh = Math.max(80, H - inset.t - inset.b), pad = p.pad ?? 0.94; let D = 8;
    for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) { const v = new THREE.Vector3(x, y, z).sub(c), X = Math.abs(v.dot(rt)), Y = Math.abs(v.dot(up)), Z = v.dot(dir); D = Math.max(D, (Y * H) / (uh * ty * pad) + Z, (X * H) / (uw * ty * pad) + Z); }
    const k = (2 * ty * D) / H; c.addScaledVector(rt, (-(inset.l - inset.r) / 2) * k).addScaledVector(up, ((inset.t - inset.b) / 2) * k);
    const from = { p: this.cam.position.clone().sub(this.ctl.target), t: this.ctl.target.clone() }, s0 = new THREE.Spherical().setFromVector3(from.p.lengthSq() ? from.p : dir.clone().multiplyScalar(D)), s1 = new THREE.Spherical().setFromVector3(dir.clone().multiplyScalar(D));
    let dt = s1.theta - s0.theta; dt = ((dt + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; const s = new THREE.Spherical();
    if (this.flyTween) this.tweens.delete(this.flyTween); this.user = false; let r0 = s0.radius; const mine = this.fly = { until: performance.now() + ms };
    this.flyTween = this.tween(ms, (q) => {
      if (this.fly !== mine) return; const r = s0.radius + (s1.radius - s0.radius) * q, cam = this.cam.position;
      if (mine.free) { cam.sub(this.ctl.target).multiplyScalar(r / r0); this.ctl.target.lerpVectors(from.t, c, q); cam.add(this.ctl.target); } // 使用者接手了：只把中心點和遠近走完，角度交給他
      else { s.set(r, Math.max(0.03, s0.phi + (s1.phi - s0.phi) * q), s0.theta + dt * q); this.ctl.target.lerpVectors(from.t, c, q); cam.setFromSpherical(s).add(this.ctl.target); }
      r0 = r; this.cam.lookAt(this.ctl.target); this.moved();
    }, () => { if (this.fly === mine) this.fly = null; });
  }
  take() { this.user = true; if (this.fly) this.fly.free = true; }
  // 按鈕旋轉、縮放：連按會累加，也不和正在移動的鏡頭打架
  spin(deg) { const left = (this.turn?.left || 0) + deg * D2R, me = { left }; if (this.turn) this.tweens.delete(this.turn.w); this.take(); this.turn = me; me.w = this.tween(420, (k) => { const to = left * (1 - k); this.orbit(me.left - to, 1); me.left = to; }, () => { if (this.turn === me) this.turn = null; }); }
  zoom(f) { const left = (this.pull?.left || 0) + Math.log(f), me = { left }; if (this.pull) this.tweens.delete(this.pull.w); this.take(); this.pull = me; me.w = this.tween(260, (k) => { const to = left * (1 - k); this.orbit(0, Math.exp(me.left - to)); me.left = to; }, () => { if (this.pull === me) this.pull = null; }); }
  orbit(a, k) { const t = this.ctl.target, p = this.cam.position.sub(t).applyAxisAngle(UP, a); p.setLength(Math.min(130, Math.max(8, p.length() * k))).add(t); this.cam.lookAt(t); this.moved(); }
  // ---- 白天／夜晚 ----
  setNight(to, ms = 900) {
    const from = this.k; this.tween(ms, (q) => { const k = this.k = from + (to - from) * q; this.sun.intensity = 3.1 * (1 - k) + 0.34 * k; this.sun.color.set('#fff3df').lerp(new THREE.Color('#8fc7ff'), k); this.hemi.intensity = 0.95 * (1 - k) + 0.3 * k; this.hemi.color.set('#eafcff').lerp(new THREE.Color('#4f93a8'), k); this.hemi.groundColor.set('#d9c6a8').lerp(new THREE.Color('#123d44'), k); this.scene.environmentIntensity = 0.42 * (1 - k) + 0.1 * k; this.renderer.toneMappingExposure = 0.98 + 0.12 * k; if (this.house.levels) this.house.lights(k); this.need = true; });
    this.sunAt();
  }
  sunAt() { const fr = this.house.fr || { w: 7, d: 13 }, c = new THREE.Vector3(fr.w / 2, 9, fr.d / 2); this.sun.target.position.copy(c); this.sun.position.copy(c).add(new THREE.Vector3(-22, 30, -17)); this.sun.target.updateMatrixWorld(); this.renderer.shadowMap.needsUpdate = true; }
  // ---- 文字標籤 ----
  setLabels(list) { for (const l of this.labels) l.el.remove(); this.labels = list.map((l) => { const el = document.createElement('span'); el.className = 'tag' + (l.cls ? ' ' + l.cls : ''); el.textContent = l.text; this.el.append(el); return { el, p: new THREE.Vector3(...l.at), when: l.when }; }); this.dirty(); }
  place() { const v = new THREE.Vector3(); for (const l of this.labels) { v.copy(l.p).project(this.cam); const x = (v.x * 0.5 + 0.5) * this.w, y = (-v.y * 0.5 + 0.5) * this.h; l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; l.el.style.opacity = v.z < 1 && x > 8 && x < this.w - 8 && (!l.when || l.when()) ? 1 : 0; } }
  // ---- 選取框 ----
  makeMark() { const g = new THREE.Group(), m = this.markMat = new THREE.MeshBasicMaterial({ color: '#ff5b3a', toneMapped: false, depthTest: false, transparent: true }), u = new THREE.BoxGeometry(1, 0.03, 1); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(u, m); b.renderOrder = 9; g.add(b); } g.visible = false; return g; }
  select(item, bad) {
    this.sel = item; if (!item) { this.mark.visible = false; return this.dirty(); }
    const [a, b, c, d] = footprint(item), y = this.house.floorY(this.house.focus ?? 0) + 0.05, w = c - a + 0.12, l = d - b + 0.12, x = (a + c) / 2, z = (b + d) / 2, t = 0.045, k = this.mark.children;
    k[0].scale.set(w, 1, t); k[0].position.set(x, y, z - l / 2); k[1].scale.set(w, 1, t); k[1].position.set(x, y, z + l / 2); k[2].scale.set(t, 1, l); k[2].position.set(x - w / 2, y, z); k[3].scale.set(t, 1, l); k[3].position.set(x + w / 2, y, z); this.markMat.color.set(bad ? '#e01b2f' : '#ff5b3a'); this.mark.visible = true; this.dirty();
  }
  // ---- 指標操作 ----
  bind() {
    const el = this.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3(), fingers = new Set(); el.style.touchAction = 'none'; let down = null, drag = null, echo = false;
    const cast = (e) => { const r = el.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, this.cam); };
    const itemAt = () => { const h = this.house; if (h.focus == null || !this.edit) return null; const L = h.level(h.focus), hits = ray.intersectObjects(L.loose.children, true); let o = hits[0]?.object; for (const x of hits) { let q = x.object; while (q && !q.userData.item) q = q.parent; if (q && !ITEMS[q.userData.item.t].flat) { o = q; break; } } while (o && !o.userData.item) o = o.parent; return o || null; };
    // 選好的家具，手指按在它中心附近就算抓到，小燈小椅子才拖得動
    const near = (e) => { const i = this.edit && this.sel, o = i && this.house.itemNode(i.id); if (!o) return null; const r = el.getBoundingClientRect(), v = o.getWorldPosition(new THREE.Vector3()); v.y += ITEMS[i.t].s[2] / 2; v.project(this.cam); return Math.hypot((v.x * 0.5 + 0.5) * r.width + r.left - e.clientX, (-v.y * 0.5 + 0.5) * r.height + r.top - e.clientY) < (e.pointerType === 'mouse' ? 12 : 32) ? o : null; };
    const gap = (o, e) => { const i = o.userData.item, r = el.getBoundingClientRect(), v = o.getWorldPosition(new THREE.Vector3()); v.y += ITEMS[i.t].s[2] / 2; v.project(this.cam); return Math.hypot((v.x * 0.5 + 0.5) * r.width + r.left - e.clientX, (-v.y * 0.5 + 0.5) * r.height + r.top - e.clientY); };
    const grab = (e, under) => { const o = near(e); if (!o || !under || o === under) return o || under; const flat = (q) => !!ITEMS[q.userData.item.t].flat; if (flat(o) !== flat(under)) return flat(o) ? under : o; return gap(o, e) <= gap(under, e) ? o : under; };
    const floorHit = () => { const y = this.house.floorY(this.house.focus); return ray.ray.intersectPlane(new THREE.Plane(UP, -y), hit); };
    const drop = () => { const was = drag; drag = null; el.style.cursor = ''; if (was?.on) this.hooks.dragEnd?.(); return was; };
    el.addEventListener('pointerdown', (e) => {
      if (echo || (e.pointerType === 'mouse' && e.button)) return; this.lazy = false; if (e.isPrimary) fingers.clear(); fingers.add(e.pointerId);
      if (fingers.size > 1) { // 第二根手指：已經在拖就先放下家具；還沒拖動就把第一指也交給鏡頭，兩指照樣能縮放
        down = null; const was = drop(); if (was && !was.on) { const f = was.e; this.ctl.enabled = true; echo = true; el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: f.pointerId, pointerType: f.pointerType, isPrimary: true, clientX: f.clientX, clientY: f.clientY, button: 0, buttons: 1 })); echo = false; } return;
      }
      down = { x: e.clientX, y: e.clientY, t: performance.now() }; cast(e); const under = itemAt(), o = grab(e, under); if (!o) return;
      this.ctl.enabled = false; const f = floorHit(); drag = { o, i: o.userData.item, tap: under?.userData.item.id, e, id: e.pointerId, dx: f ? o.position.x - f.x : 0, dz: f ? o.position.z - f.z : 0 }; el.setPointerCapture?.(e.pointerId); if (this.sel?.id !== drag.i.id) this.hooks.select?.(drag.i.id);
    }, true);
    el.addEventListener('pointermove', (e) => { if (!drag) { if (e.pointerType === 'mouse' && !e.buttons && this.edit) { cast(e); el.style.cursor = itemAt() ? 'grab' : ''; } return; } if (e.pointerId !== drag.id) return; if (!drag.on && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return; if (!drag.on) { drag.on = true; this.hooks.dragStart?.(); } el.style.cursor = 'grabbing'; cast(e); if (floorHit()) this.hooks.drag?.(drag.i.id, hit.x + drag.dx, hit.z + drag.dz); }, true);
    const up = (e) => {
      fingers.delete(e.pointerId); if (drag?.id === e.pointerId) { const was = drop(); if (!fingers.size) this.ctl.enabled = true; if (!was.on && was.tap && was.tap !== was.i.id && e.type === 'pointerup') this.hooks.select?.(was.tap); return; }
      if (!fingers.size) this.ctl.enabled = true; if (!down || e.type !== 'pointerup' || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 600) return; cast(e); this.click(ray);
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up, true);
  }
  click(ray) {
    const h = this.house, b = new THREE.Box3(), v = new THREE.Vector3(), fr = h.fr;
    if (h.focus != null) { if (this.edit) return this.hooks.select?.(null); const y = h.floorY(h.focus); b.min.set(-0.3, y - 0.3, -1.5); b.max.set(fr.w + 0.3, y + 1.3, fr.d + 0.5); if (!ray.ray.intersectBox(b, v)) this.hooks.leave?.(); return; } // 點到房子外面就回整棟
    if (h.stage === 'land' || h.stage === 'build') return; let best = null, dist = 1e9;
    for (let i = 0; i < 6; i++) { const y = h.baseY(i); b.min.set(-0.2, y, -0.2); b.max.set(fr.w + 0.2, i === 5 ? y + TANK + 2.8 : y + FH - 0.2, fr.d + 0.2); if (ray.ray.intersectBox(b, v)) { const q = v.distanceTo(ray.ray.origin); if (q < dist) { dist = q; best = i; } } } if (best != null) this.hooks.floor?.(best);
  }
  ride(i, ms = 1100) { const h = this.house, a = h.carF || 0; if (this.rideTween) this.tweens.delete(this.rideTween); this.rideTween = this.tween(this.calm ? 0 : Math.max(500, Math.min(2200, ms * Math.abs(i - a) * 0.5)), (k) => h.carTo(a + (i - a) * k), () => { this.renderer.shadowMap.needsUpdate = true; this.dirty(); }); }
  shot(bg) { this.renderer.render(this.scene, this.cam); const src = this.renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0); return new Promise((r) => c.toBlob(r, 'image/png')); }
}
