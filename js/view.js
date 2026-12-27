// 鏡頭、光線、點選與拖曳。只在有變化時重畫，省電也順。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FH, TANK, footprint } from './plan.js';
import { ITEMS } from './catalog.js';
import { DECK_Y } from './house.js';
import { day, mix, skyAt } from './sky.js';

const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const D2R = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), REST = 30000, LEFT = 0.35, RIGHT = 0.6, LOW = 1.13, MOST = 130; // MOST：平常最遠退到哪裡，院子很大的時候會再多退一點。REST：多久沒人碰就停下水面動畫。LEFT、RIGHT、LOW：跟著人走時，鏡頭最多往兩邊轉多少、最多抬多高

export class View {
  constructor(el, house, hooks) {
    this.el = el; this.house = house; this.hooks = hooks; const less = matchMedia('(prefers-reduced-motion: reduce)'); this.calm = less.matches; less.addEventListener('change', () => { this.calm = less.matches; this.ctl.enableDamping = !less.matches; this.stir(); });
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.ACESFilmicToneMapping;
    el.prepend(r.domElement); r.domElement.setAttribute('role', 'img'); r.domElement.setAttribute('aria-label', '可旋轉的房子 3D 模型');
    this.scene = new THREE.Scene(); this.ambient();
    this.cam = new THREE.PerspectiveCamera(24, 1, 1, 400);
    this.sun = new THREE.DirectionalLight('#fff4e2', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04; this.sun.shadow.radius = 3;
    Object.assign(this.sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 90 });
    this.hemi = new THREE.HemisphereLight('#eafcff', '#cdb89a', 1); this.scene.add(this.sun, this.sun.target, this.hemi, house.root);
    this.ctl = new OrbitControls(this.cam, r.domElement); Object.assign(this.ctl, { enableDamping: !this.calm, dampingFactor: 0.09, minPolarAngle: 0.04, maxPolarAngle: 1.52, minDistance: 8, maxDistance: MOST, zoomSpeed: 0.8, rotateSpeed: 0.75 });
    this.ctl.addEventListener('change', () => this.moved()); this.ctl.addEventListener('start', () => { this.take(); this.hooks.touched?.(true); }); this.ctl.addEventListener('end', () => this.hooks.touched?.(false));
    this.mark = this.makeMark(); this.scene.add(this.mark); this.tweens = new Set(); this.labels = []; this.t0 = performance.now(); this.k = 0; this.setNight(0, 0);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.wake(); }); this.io.observe(el);
    document.addEventListener('visibilitychange', () => this.stir()); for (const n of ['pointerdown', 'pointermove', 'wheel', 'keydown']) window.addEventListener(n, () => this.stir(), { passive: true });
    // 手機切到別的 app 再回來，顯示卡可能已經把畫面丟掉：等它恢復，重建環境光再畫一次
    r.domElement.addEventListener('webglcontextlost', () => this.hooks.lost?.(true)); r.domElement.addEventListener('webglcontextrestored', () => setTimeout(() => { this.ambient(); this.hooks.lost?.(false); this.dirty(true); }));
    this.bind(); this.seen = true; this.stir(); this.resize();
  }
  ambient() { const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  stir() { this.last = performance.now(); this.wake(); }
  fine = 1; // 畫面太慢的時候，解析度先降一點
  sharp() { const r = Math.min(devicePixelRatio || 1, 2); return Math.max(r * this.fine, Math.min(r, 0.85)); }
  sharpen(k) { if (this.fine === k) return; this.fine = k; this.renderer.setPixelRatio(this.sharp()); this.renderer.render(this.scene, this.cam); } // 改解析度會清空畫面，要馬上補畫，才不會閃一下
  alive() { const h = this.house; return !!h.levels && !this.calm && !this.lazy && performance.now() - this.last < REST && h.stage !== 'build' && (h.focus == null || h.focus === 5 || (h.focus < 5 && h.levels[h.focus].hot)); } // 看得到水或機房燈號時才需要一直動
  // ---- 畫面更新 ----
  wake() { if (!this.raf && this.seen && !document.hidden) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  dirty(shadow) { this.need = true; if (shadow) this.renderer.shadowMap.needsUpdate = true; this.wake(); }
  moved() { if (this.mark?.visible && Math.abs(this.thick() / this.wideNow - 1) > 0.12) this.outline(...this.framed); const d = new THREE.Vector3().subVectors(this.cam.position, this.ctl.target).normalize(); if (this.house.levels && this.house.walls(d)) this.renderer.shadowMap.needsUpdate = true; this.dirty(); }
  frame(t) {
    this.raf = 0; if (this.renderer.getPixelRatio() !== this.sharp()) this.resize(); const busy = this.tweens.size > 0; if (this.rein) this.bound(); for (const w of [...this.tweens]) { w.t ||= t; const k = Math.min(1, (t - w.t) / w.d); w.f(ease(k)); if (k >= 1) { this.tweens.delete(w); w.done?.(); } this.need = true; }
    if (this.ctl.enableDamping && (!this.fly || this.fly.free)) this.ctl.update();
    const amb = this.alive(); if (amb && t - (this.ta || 0) > 40) { this.ta = t; this.house.tick((t - this.t0) / 1000); this.need = true; }
    if (this.need) { this.need = false; const a = performance.now(); this.renderer.render(this.scene, this.cam); this.place(); const ms = performance.now() - a; this.cost = (this.cost || 8) * 0.9 + ms * 0.1; if (this.cost > 45 && !busy) this.lazy = true; }
    if (amb || this.tweens.size || this.need) this.wake();
  }
  tween(d, f, done) { if (this.calm || !d) { f(1); done?.(); this.dirty(true); return null; } const w = { t: 0, d, f, done }; this.tweens.add(w); this.wake(); return w; }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h || (w === this.w && h === this.h && this.renderer.getPixelRatio() === this.sharp())) return;
    const big = Math.abs(w / (this.w || 1) - 1) > 0.2 || Math.abs(h / (this.h || 1) - 1) > 0.2; this.w = w; this.h = h; this.renderer.setPixelRatio(this.sharp()); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.hooks.resized?.();
    if (this.pose && (big || !this.user)) this.aim(this.pose, this.fly && !this.fly.free ? Math.max(0, this.fly.until - performance.now()) : 0); this.dirty(); if (this.house.levels) this.renderer.render(this.scene, this.cam); // 自己轉好的角度，視窗差一點點時不要動它
  }
  // ---- 鏡頭 ----
  box() { const h = this.house, e = h.explode; h.explode = h.goal; const b = this.span(); h.explode = e; return b; } // 樓層還在拉開或收回時，照最後的高度取景
  span() { // 目前要看的範圍
    const h = this.house, fr = h.fr, i = h.focus; if (i === 6) { const b = h.site.bounds; return [[b.x0 - 0.2, -0.1, b.z0 - 0.2], [b.x1 + 0.2, 2.2, b.z1 + 0.2]]; } if (i === 5) { const y = h.floorY(5), up = h.roof.loose.children.filter((g) => g.position.y > TANK + 1).flatMap((g) => { const [w, , t] = ITEMS[g.userData.item.t].s, p = g.position; return [-w / 2, w / 2].map((k) => [p.x + k, h.baseY(5) + p.y + t + 0.15, p.z]); }); return [[-0.3, y - 1, -0.3], [fr.w + 0.3, y + 1.7, fr.d + 0.3], [[fr.f, y + 5, fr.stair], [fr.w, y + 5, fr.lift], ...up]]; } // 塔頂的水塔、太陽能板也要看得到
    if (i != null) { const y = h.floorY(i); return [[-0.4, y, -1.5], [fr.w + 0.4, y + 1.6, fr.d + (h.levels[i]?.cracs ? 1.4 : 0.4)]]; } // 機房那層後面有室外機陽台
    if (h.stage === 'land') { const b = h.site.bounds; return [[b.x0 - 0.4, 0, b.z0 - 0.4], [b.x1 + (h.site.far ? 11 : 0.4), DECK_Y + 3.2, b.z1 + (h.site.far ? 9 : 0.4)]]; } // 選了地點，旁邊那一帶也拍進去一點
    if (h.stage === 'util') { const b = h.site.bounds; return [[Math.min(-0.4, b.x0), -0.5, Math.max(b.z0 - 0.6, -4.6)], [fr.w + 0.5, h.baseY(5) + TANK + 5.2, Math.min(b.z1, fr.d + 3.2)]]; } // 水電：馬路接進來的那一段也要看得到
    const top = (h.stage === 'build' ? 5 * FH : h.baseY(5)) + TANK + 4.3; const b = h.site?.bounds, y = h.street; return [[y === 's' ? b.x0 - 0.4 : -0.8, 0, y === 'road' ? -11 : y === 'f' ? Math.min(-1.4, b.z0 - 0.4) : -1.4], [fr.w + 0.8, top, y === 'b' ? b.z1 + 0.4 : fr.d + 0.8]]; // street：垃圾車來了，或是人在院子裡，那一塊也要拍進去
  }
  aim(p, ms = 900) { // p: {az, el, pad}
    this.pose = p; const [a, b, more] = this.box(), c = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), near = p.near && this.goal, bend = this.bent = this.leaned = this.easing = (near && this.leanTo) || 0, az = p.az * D2R + bend, el = p.el * D2R;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), rt = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = new THREE.Vector3().crossVectors(dir, rt);
    const ty = Math.tan((this.cam.fov * D2R) / 2), inset = this.inset || { l: 0, r: 0, t: 0, b: 0 }, W = this.w || 1, H = this.h || 1, uw = Math.max(80, W - inset.l - inset.r), uh = Math.max(80, H - inset.t - inset.b), pad = p.pad ?? 0.94; let D = 8; this.rein = near ? [az - bend - LEFT, az - bend + RIGHT, LOW] : null;
    if (near) { this.wide = this.wideTo || 1; D = Math.max(9, Math.max((p.near * H) / uh, (p.near * 0.86 * H) / uw) / (2 * ty)); this.seeing = (D * 2 * ty * uw) / H; D *= this.wide; this.dest = [dir.clone().multiplyScalar(D), rt, up]; c.copy(this.centre(...this.dest)); this.eyes = c; } else { this.eyes = null; this.bound(); } // 跟著人走：中心點是活的，chase() 會一直推它
    if (!near) for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) { const v = new THREE.Vector3(x, y, z).sub(c), X = Math.abs(v.dot(rt)), Y = Math.abs(v.dot(up)), Z = v.dot(dir); D = Math.max(D, (Y * H) / (uh * ty * pad) + Z, (X * H) / (uw * ty * pad) + Z); }
    if (!near && more) { // 有特別高的東西：照每一個點算，讓整個剛好放滿、放在正中間
      const pts = [...more]; for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) pts.push([x, y, z]);
      for (let n = 0; n < 8; n++) { let l = 9, r = -9, u = -9, o = 9; for (const q of pts) { const v = new THREE.Vector3(...q).sub(c), Z = Math.max(1, D - v.dot(dir)), X = v.dot(rt) / Z, Y = v.dot(up) / Z; l = Math.min(l, X); r = Math.max(r, X); o = Math.min(o, Y); u = Math.max(u, Y); } c.addScaledVector(rt, ((l + r) / 2) * D).addScaledVector(up, ((o + u) / 2) * D); D *= Math.max(((u - o) * H) / (2 * uh * ty * pad), ((r - l) * H) / (2 * uw * ty * pad)); }
    }
    this.most = this.ctl.maxDistance = near ? MOST : Math.max(MOST, D * 1.2); const deep = this.most + 270; if (this.cam.far !== deep) { this.cam.far = deep; this.cam.updateProjectionMatrix(); }
    if (!near) { const k = (2 * ty * D) / H; c.addScaledVector(rt, (-(inset.l - inset.r) / 2) * k).addScaledVector(up, ((inset.t - inset.b) / 2) * k); }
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
  centre(arm, rt, up) { // 人要出現在沒被按鈕擋住的那一塊中間。arm：從中心點看向鏡頭的向量
    const i = this.inset || { l: 0, r: 0, t: 0, b: 0 }, k = (2 * Math.tan((this.cam.fov * D2R) / 2) * arm.length()) / (this.h || 1); rt ??= new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0); up ??= new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1);
    return this.goal.clone().addScaledVector(rt, (-(i.l - i.r) / 2) * k).addScaledVector(up, ((i.t - i.b) / 2) * k);
  }
  chase(dt, snap = false) { // 每一格推一點點，角度和遠近留給使用者；搭電梯時自動退遠一點
    this.astray = !!(this.eyes && this.goal && this.fly); if (!this.eyes || !this.goal) return; const q = snap ? 1 : 1 - Math.exp(-dt * 3.2), t = this.ctl.target, arm = this.cam.position.clone().sub(t), w0 = this.wide || 1, to = this.fly ? this.centre(...this.dest) : this.centre(arm); this.eyes.lerp(to, q); // 還在飛的時候，用飛到以後的距離來算
    if (this.fly) return; const w = this.wide = w0 + ((this.wideTo || 1) - w0) * (snap ? 1 : 1 - Math.exp(-dt * 2.4)); arm.multiplyScalar(w / w0);
    const g = snap ? 1 : 1 - Math.exp(-dt * 4.5), [lo, hi] = this.rein, h = Math.atan2(arm.x, arm.z); if (Math.abs(h - lo - LEFT - this.leaned) > 0.1) this.leanTo = this.leaned = this.easing = 0; this.easing += ((this.leanTo || 0) - this.easing) * g; const a = (this.easing - this.leaned) * g; // leanTo：這件事要從旁邊一點看才看得到臉。使用者自己轉過六度以上，就停在他放的地方，不再幫忙轉；點一下、縮放不算
    if (a) { this.leaned += a; arm.applyAxisAngle(UP, Math.min(Math.max(hi, h), Math.max(Math.min(lo, h), h + a)) - h); } t.copy(this.eyes);
     this.cam.position.copy(t).add(arm); this.cam.lookAt(t); this.cam.updateMatrixWorld(); this.moved(); this.astray = t.distanceTo(to) > 0.02 || Math.abs((this.wideTo || 1) - w) > 0.01 || Math.abs((this.leanTo || 0) - this.easing) > 0.01; // astray：還沒走到定位。停著看的時候，也要走到了才休息
  }
  from(a) { const [arm, rt, up] = this.dest.map((v) => v.clone().applyAxisAngle(UP, a - this.bent)); return this.centre(arm, rt, up).add(arm); } // 跟著人走、再往旁邊轉 a 的話，鏡頭會在哪裡
  angle() { const v = this.cam.position.clone().sub(this.ctl.target); return { az: Math.atan2(v.x, v.z) / D2R, el: Math.asin(v.y / v.length()) / D2R }; } // 現在從哪個角度看
  take() { this.user = true; if (this.fly) this.fly.free = true; }
  // 跟著人走的時候，只能在看得到人的角度裡轉。本來就在外面的不硬拉回來，轉進來以後才出不去
  bound() { const c = this.ctl, r = this.rein, v = r && this.cam.position.clone().sub(c.target), a = r && Math.atan2(v.x, v.z); Object.assign(c, r ? { minAzimuthAngle: Math.min(r[0], a), maxAzimuthAngle: Math.max(r[1], a), minPolarAngle: Math.min(r[2], Math.acos(v.y / v.length())) } : { minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity, minPolarAngle: 0.04 }); }
  // 按鈕旋轉、縮放：連按會累加，也不和正在移動的鏡頭打架
  spin(deg) { const left = (this.turn?.left || 0) + deg * D2R, me = { left }; if (this.turn) this.tweens.delete(this.turn.w); this.take(); this.turn = me; me.w = this.tween(420, (k) => { const to = left * (1 - k); this.orbit(me.left - to, 1); me.left = to; }, () => { if (this.turn === me) this.turn = null; }); }
  zoom(f) { const left = (this.pull?.left || 0) + Math.log(f), me = { left }; if (this.pull) this.tweens.delete(this.pull.w); this.take(); this.pull = me; me.w = this.tween(260, (k) => { const to = left * (1 - k); this.orbit(0, Math.exp(me.left - to)); me.left = to; }, () => { if (this.pull === me) this.pull = null; }); }
  orbit(a, k) { const t = this.ctl.target, p = this.cam.position.sub(t); if (this.rein) { const h = Math.atan2(p.x, p.z); a = Math.min(this.ctl.maxAzimuthAngle, Math.max(this.ctl.minAzimuthAngle, h + a)) - h; } p.applyAxisAngle(UP, a); p.setLength(Math.min(this.most || MOST, Math.max(8, p.length() * k))).add(t); this.cam.lookAt(t); this.moved(); }
  // ---- 天色 ----
  paint(v) { // v：sky.js 算出來的一組數字
    this.look = v; this.k = v.k; this.sun.intensity = v.sun; this.sun.color.set(v.sunC); this.hemi.intensity = v.hemi; this.hemi.color.set(v.hemiC); this.hemi.groundColor.set(v.gnd); this.scene.environmentIntensity = v.env; this.renderer.toneMappingExposure = v.exp * (1 - 0.5 * (this.dim || 0)); // dim：停電
    this.el.style.backgroundImage = v.a === v.b ? '' : `linear-gradient(${v.a},${v.b})`; if (this.house.levels) this.house.lights(v.k); this.need = true;
  }
  fade(to, ms, done) { const from = this.look; if (this.skyTween) this.tweens.delete(this.skyTween); this.skyTween = this.tween(from ? ms : 0, (q) => this.paint(from && q < 1 ? mix(from, to, q) : to), () => { this.skyTween = null; done?.(); }); }
  setNight(to, ms = 900) { this.hour = null; this.sunAt(); this.fade(day(to), ms); }
  setHour(h, ms = 0, storm = false) { // 一天裡的幾點鐘。太陽動了一點點才重算影子
    const v = skyAt(h, storm), s = this.sunNow; this.hour = h; if (!s || Math.abs(s.az - v.az) + Math.abs(s.el - v.el) > 1.2) this.sunAt(v); if (ms) this.fade(v, ms); else { if (this.skyTween) { this.tweens.delete(this.skyTween); this.skyTween = null; } this.paint(v); } this.wake();
  }
  sunAt(v = { az: -128, el: 47 }) { this.sunNow = v; const b = this.house.site?.bounds || { x0: 0, x1: 7, z0: -5, z1: 16 }, c = new THREE.Vector3((b.x0 + b.x1) / 2, 9, (b.z0 + b.z1) / 2), half = Math.max(17, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2 + 1.5), sc = this.sun.shadow.camera; if (sc.right !== half) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half }); sc.updateProjectionMatrix(); } // 院子拉大的時候，影子的範圍跟著變大
    this.sun.target.position.copy(c); this.sun.position.setFromSphericalCoords(41, (90 - v.el) * D2R, v.az * D2R).add(c); this.sun.target.updateMatrixWorld(); this.renderer.shadowMap.needsUpdate = true; }
  // ---- 文字標籤 ----
  setLabels(list) { for (const l of this.labels) l.el.remove(); this.labels = list.map((l) => { const el = document.createElement('span'); el.className = 'tag' + (l.cls ? ' ' + l.cls : ''); el.textContent = l.text; this.el.append(el); return { el, p: new THREE.Vector3(...l.at), when: l.when, rank: l.rank || 0 }; }).sort((a, b) => a.rank - b.rank); this.dirty(); }
  // 標籤疊在一起時，重要的留著，其他的先藏起來
  place() { const v = new THREE.Vector3(), put = []; for (const l of this.labels) { v.copy(l.p).project(this.cam); const x = (v.x * 0.5 + 0.5) * this.w, y = (-v.y * 0.5 + 0.5) * this.h, w = (l.w ||= l.el.offsetWidth) / 2, h = (l.h ||= l.el.offsetHeight) / 2, on = v.z < 1 && x > 8 && x < this.w - 8 && !(this.inset?.pad && x - w < this.inset.l - 12 && y + h > this.inset.pad) && (!l.when || l.when()) && !put.some((q) => Math.abs(q.x - x) < q.w + w - 3 && Math.abs(q.y - y) < q.h + h - 3); l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; l.el.style.opacity = on ? 1 : 0; if (on) put.push({ x, y, w, h }); } if (put.length) this.hooks.placed?.(put); if (this.bubble && this.head) this.float(v); }
  float(v) { // 對話泡泡：放在頭上，太靠邊就往裡面挪，尾巴還是指著頭
    const b = this.bubble, now = b.textContent + (b.dataset.who || ''); if (now !== this.said) { this.said = now; this.bw = b.offsetWidth / 2; this.bh = b.offsetHeight; this.aside = null; } v.copy(this.head).project(this.cam); const x = (v.x * 0.5 + 0.5) * this.w, y = (-v.y * 0.5 + 0.5) * this.h, m = this.bw + 8, i = this.inset, lo = (i ? i.l - 8 : 0) + m, hi = this.w - m, top = (i?.t || 0) + this.bh + 4; let px = Math.min(hi, Math.max(lo, x)), py = Math.min(this.h - 8, Math.max(top, y));
    if (this.aside) { px = Math.min(hi, Math.max(lo, px + this.aside[0])); py = Math.max(top, py + this.aside[1]); } else if (this.faces) { // 每句話等大家站好了看一次：會蓋住別人的臉，就往旁邊挪，挪不開就抬高
      const u = px, w = py; for (const p of this.faces) { p.head.getWorldPosition(v); v.y += 0.14; const r = (0.19 * this.h) / (2 * Math.tan((this.cam.fov * D2R) / 2) * v.distanceTo(this.cam.position)) + 6; v.project(this.cam); const a = (v.x * 0.5 + 0.5) * this.w, c = (-v.y * 0.5 + 0.5) * this.h; if (Math.abs(a - px) >= this.bw + r || c - r > py + 7 || c + r < py - this.bh) continue; const q = a + (a > x ? -1 : 1) * (this.bw + r); if (q >= lo && q <= hi && Math.abs(x - q) <= this.bw - 16) px = q; else py = Math.max(top, c - r - 8); } this.aside = [px - u, py - w];
    }
    b.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-100%)`; b.style.setProperty('--tail', `${Math.min(this.bw - 16, Math.max(16 - this.bw, x - px)).toFixed(1)}px`); b.classList.toggle('far', Math.abs(x - px) > this.bw + 6 || y < py - 4);
  }
  // ---- 選取框 ----
  makeMark() { const g = new THREE.Group(), m = this.markMat = new THREE.MeshBasicMaterial({ color: '#ff5b3a', toneMapped: false, depthTest: false, transparent: true }), u = new THREE.BoxGeometry(1, 0.03, 1); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(u, m); b.renderOrder = 9; g.add(b); } g.visible = false; return g; }
  select(item, bad) {
    this.sel = item; const f = item && footprint(item), n = item && this.house.itemNode(item.id); this.outline(f && [[f[0] - 0.06, f[1] - 0.06, f[2] + 0.06, f[3] + 0.06]], bad, n?.getWorldPosition(new THREE.Vector3()).y); // 水塔、太陽能板裝在樓梯間上面，框要跟著上去
  }
  thick() { return Math.max(0.045, (2.4 * 2 * Math.tan((this.cam.fov * D2R) / 2) * this.cam.position.distanceTo(this.ctl.target)) / (this.h || 1)); } // 框線多粗：離得再遠，畫面上也至少兩個像素
  outline(cells, bad, at) { // at：框在多高，沒說就是這一層的地板。 在地上框出一塊：選到的家具，或是選到的房間。房間可能是 L 形，所以只畫沒有跟自己相鄰的邊
    if (!cells) { this.mark.visible = false; return this.dirty(); }
    this.framed = [cells, bad, at]; const y = (at ?? this.house.floorY(this.house.focus ?? 0)) + 0.05, t = this.wideNow = this.thick(), near = (a, b) => Math.abs(a - b) < 0.02, k = this.mark.children, list = [];
    const cut = (lo, hi, holes) => { let l = [[lo, hi]]; for (const [p, q] of holes) l = l.flatMap(([a, b]) => (q <= a || p >= b ? [[a, b]] : [[a, p], [q, b]].filter(([m, n]) => n - m > 0.02))); return l; };
    for (const c of cells) { const [a, b, e, d] = c, other = cells.filter((o) => o !== c); for (const [x, side] of [[a, 2], [e, 0]]) for (const [p, q] of cut(b, d, other.filter((o) => near(o[side], x)).map((o) => [o[1], o[3]]))) list.push([x, (p + q) / 2, t, q - p + t]); for (const [z, side] of [[b, 3], [d, 1]]) for (const [p, q] of cut(a, e, other.filter((o) => near(o[side], z)).map((o) => [o[0], o[2]]))) list.push([(p + q) / 2, z, q - p + t, t]); }
    while (k.length < list.length) { const b = new THREE.Mesh(k[0].geometry, this.markMat); b.renderOrder = 9; this.mark.add(b); }
    k.forEach((m, i) => { const l = list[i]; m.visible = !!l; if (l) { m.position.set(l[0], y, l[1]); m.scale.set(l[2], 1, l[3]); } }); this.markMat.color.set(bad ? '#e01b2f' : '#ff5b3a'); this.mark.visible = true; this.dirty();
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
        down = null; const was = drop(); if (was && !was.on) { if (this.sel?.id !== was.prev) this.hooks.select?.(was.prev); const f = was.e; this.ctl.enabled = true; echo = true; el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: f.pointerId, pointerType: f.pointerType, isPrimary: true, clientX: f.clientX, clientY: f.clientY, button: 0, buttons: 1 })); echo = false; } return;
      }
      down = { x: e.clientX, y: e.clientY, t: performance.now(), user: this.user }; cast(e); const under = itemAt(), o = grab(e, under); if (!o) return;
      this.ctl.enabled = false; const f = floorHit(); drag = { o, prev: this.sel?.id ?? null, i: o.userData.item, tap: under?.userData.item.id, e, id: e.pointerId, dx: f ? o.position.x - f.x : 0, dz: f ? o.position.z - f.z : 0 }; el.setPointerCapture?.(e.pointerId); if (this.sel?.id !== drag.i.id) this.hooks.select?.(drag.i.id);
    }, true);
    el.addEventListener('pointermove', (e) => { if (!drag) { if (e.pointerType === 'mouse' && !e.buttons && this.edit) { cast(e); el.style.cursor = itemAt() ? 'grab' : ''; } return; } if (e.pointerId !== drag.id) return; if (!drag.on && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return; if (!drag.on) { drag.on = true; this.hooks.dragStart?.(); } el.style.cursor = 'grabbing'; cast(e); if (floorHit()) this.hooks.drag?.(drag.i.id, hit.x + drag.dx, hit.z + drag.dz); }, true);
    const up = (e) => {
      fingers.delete(e.pointerId); if (drag?.id === e.pointerId) { const was = drop(); if (!fingers.size) this.ctl.enabled = true; if (!was.on && was.tap && was.tap !== was.i.id && e.type === 'pointerup') this.hooks.select?.(was.tap); return; }
      if (!fingers.size) this.ctl.enabled = true; if (!down || e.type !== 'pointerup' || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 600) return; this.user = down.user; if (this.fly) this.fly.free = down.user; const b = this.bubble, q = b && !/gone|far/.test(b.className) && b.getBoundingClientRect(); if (q && e.clientX > q.left - 6 && e.clientX < q.right + 6 && e.clientY > q.top - 6 && e.clientY < q.bottom + 12) return this.hooks.you?.(); cast(e); this.click(ray, e); // 點到對話泡泡，就是點到他
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up, true);
  }
  // 沒有直接點到東西的時候：足球門、鞦韆中間是空的，點在它裡面也算；手指比較粗，離它的中心夠近也算
  inside(ray, e) {
    const L = this.house.level(this.house.focus), r = new THREE.Ray(), m = new THREE.Matrix4(), b = new THREE.Box3(), v = new THREE.Vector3(), q = this.renderer.domElement.getBoundingClientRect(); let best = null, near = 1e9, close = e && e.pointerType !== 'mouse' ? 22 : 0, by = null;
    for (const o of L.loose.children) { const g = ITEMS[o.userData.item.t], [w, d, h] = g.s; if (g.flat || g.hang) continue; b.min.set(-w / 2, 0, -d / 2); b.max.set(w / 2, h, d / 2); if (r.copy(ray.ray).applyMatrix4(m.copy(o.matrixWorld).invert()).intersectBox(b, v)) { const far = v.applyMatrix4(o.matrixWorld).distanceTo(ray.ray.origin); if (far < near) { near = far; best = o; } } else if (close) { v.set(0, h / 2, 0).applyMatrix4(o.matrixWorld).project(this.cam); const px = Math.hypot((v.x * 0.5 + 0.5) * q.width + q.left - e.clientX, (-v.y * 0.5 + 0.5) * q.height + q.top - e.clientY); if (px < close) { close = px; by = o; } } }
    return (best || by)?.userData.item.id ?? null;
  }
  click(ray, e) {
    const h = this.house, b = new THREE.Box3(), v = new THREE.Vector3(), fr = h.fr; if (this.who?.(ray)) return; if (this.eyes) return; // 點到小人；跟著人走的時候，點別的地方沒有作用
    if (h.focus != null) { if (this.edit) return this.hooks.select?.(this.inside(ray, e)); const y = h.floorY(h.focus); if (h.focus === 6) { const s = h.site.bounds, p = ray.ray.intersectPlane(new THREE.Plane(UP, -y), v); return p && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1 ? this.hooks.room?.(p.x, p.z) : this.hooks.leave?.(); } b.min.set(-0.3, y - 0.3, -1.5); b.max.set(fr.w + 0.3, y + 1.3, fr.d + 0.5); if (!ray.ray.intersectBox(b, v)) this.hooks.leave?.(); else if (ray.ray.intersectPlane(new THREE.Plane(UP, -y), v)) this.hooks.room?.(v.x, v.z); return; } // 點到房子外面就回整棟，點到裡面就選那一間
    if (['land', 'build', 'cost'].includes(h.stage)) return; let best = null, dist = 1e9;
    for (let i = 0; i < 6; i++) { const y = h.baseY(i); b.min.set(-0.2, y, -0.2); b.max.set(fr.w + 0.2, i === 5 ? y + TANK + 2.8 : y + FH - 0.2, fr.d + 0.2); if (ray.ray.intersectBox(b, v)) { const q = v.distanceTo(ray.ray.origin); if (q < dist) { dist = q; best = i; } } } if (best != null) return this.hooks.floor?.(best); const s = h.site.bounds; if (h.stage !== 'live' && ray.ray.intersectPlane(new THREE.Plane(UP, -h.floorY(6)), v) && v.x > s.x0 && v.x < s.x1 && v.z > s.z0 && v.z < s.z1) this.hooks.floor?.(6); // 沒點到房子，點到院子
  }
  ride(i, ms = 1100) { if (i === 6) i = 0; const h = this.house, a = h.carF || 0; if (this.rideTween) this.tweens.delete(this.rideTween); this.rideTween = this.tween(this.calm ? 0 : Math.max(500, Math.min(2200, ms * Math.abs(i - a) * 0.5)), (k) => h.carTo(a + (i - a) * k), () => { this.renderer.shadowMap.needsUpdate = true; this.dirty(); }); }
  shot() { this.renderer.render(this.scene, this.cam); const src = this.renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, c.height); sky.addColorStop(0, this.look.a); sky.addColorStop(1, this.look.b); g.fillStyle = sky; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0); return new Promise((r) => c.toBlob(r, 'image/png')); }
}
