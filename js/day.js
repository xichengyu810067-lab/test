// 住進去過一天：照你的格局和家具排行程，算出每一刻小人在哪裡、在做什麼。純計算，同一個設計、同一天，結果永遠一樣，所以時間可以前後拉。
import { frameOf, doorsOf } from './plan.js';
import { lay, roomAt } from './rooms.js';
import { ITEMS, kin } from './catalog.js';
import { Nav, spin } from './nav.js';
import { yardFrame, reach, zoneAt } from './yard.js';
import { USE_YARD, SEATS_YARD } from './yarduse.js';

const D2R = Math.PI / 180, STEP = 0.86, TAU = Math.PI * 2, pace = (L) => Math.min(3.7, 2.5 + L * 0.13); // 一步多長、走路每秒幾公尺（時間是快轉的，路遠就走快一點）
export const hhmm = (h) => { const m = Math.floor(((((h % 24) + 24) % 24) * 60 + 0.01) / 5) * 5; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// 每種家具怎麼用。s 站的位置（照喜好排）、p 人在哪裡、r 面向哪邊、h 坐的高度。都是家具自己的座標，正面是 +z；沒有 p 就是站著用
const front = (z, xs = [0]) => ({ s: xs.map((x) => [x, z]), r: 180 }), seat = (p, h, s, r = 0) => ({ p, h, s, r });
const USE = {
  bed: seat([0.44, 0.03], 0.56, [[1.74, 0.45], [0.6, 1.42], [-1.74, 0.45], [-0.6, 1.42]]), sofabed: seat([0, 0.13], 0.38, [[0, 0.85], [0.8, 0.85], [-0.8, 0.85]]), sofa: seat([0, 0.17], 0.47, [[0.3, 0.86], [-0.3, 0.86], [1.65, 0.3], [-1.65, 0.3]]), armchair: seat([0, 0.12], 0.44, [[0, 0.8], [0.75, 0.3], [-0.75, 0.3]]), recliner: seat([0, 0.12], 0.4, [[-0.85, 0.35], [0.85, 0.35], [0, 0.95]]),
  dining: seat([0.42, 0.6], 0.46, [[0.42, 1.25], [1.25, 0.65]], 180), meet: seat([0, 0.6], 0.46, [[0, 1.2], [0.6, 1.05]], 180), outdining: seat([0.42, 0.6], 0.46, [[0.42, 1.25], [1.25, 0.65]], 180), island: seat([0, 0.5], 0.7, [[0, 1.05], [0.65, 1.05], [-0.65, 1.05]], 180), desk: seat([0, 0.34], 0.52, [[0, 1.08], [0.75, 1.05], [-0.75, 1.05], [1.45, 0.4], [-1.45, 0.4]], 180), piano: seat([0, 0.28], 0.51, [[0, 0.8], [0.95, 0.35], [-0.95, 0.35]], 180), outsofa: seat([0, 0.18], 0.45, [[0, 0.85], [0.6, 0.85], [-0.6, 0.85]]), lounger: seat([0, -0.12], 0.4, [[0.68, 0.3], [-0.68, 0.3], [0, 1.25]]), hottub: seat([0, 0.25], 0.42, [[1.4, 0], [0, 1.4], [-1.4, 0], [0, -1.4]], 180), tub: seat([-0.32, 0], 0.1, [[0, 0.75], [0, -0.75], [-1.15, 0]], 90),
  kitchen: front(0.62, [0.96, 0.6]), fridge: front(0.8), vanity: front(0.56, [0.4, -0.4]), basin: front(0.55), rack: front(0.95), ups: front(0.85), board: front(0.62, [0.1, 0.4]), coffeebar: front(0.64, [-0.3, 0]), printer: front(0.7), arcade: front(0.66), bbq: front(0.68, [-0.3, 0]), planter: front(0.6), dumbbell: front(0.7), powerrack: front(1.12), shelf: front(0.6), umbrella: front(0.42), bike: { s: [[0.55, 0], [-0.55, 0]], r: -90 },
  wardrobe: front(0.72, [0.2, -0.3]), toolcab: front(0.66), treadmill: { p: [0, -0.1], y: 0.2, s: [[0, -1.25], [0.8, -0.2], [-0.8, -0.2]], r: 0 }, mat: { p: [0, 0], s: [[0.55, 0], [-0.55, 0]], r: 90 }, outshower: { p: [0, 0.04], y: 0.04, s: [[0, 0.7], [-0.7, 0], [0.7, 0]], r: 0 },
  'bed:lie': seat([0.44, 0.03], 0.56, [[1.74, 0.45], [0.6, 1.42], [-1.74, 0.45], [-0.6, 1.42]]), 'sofabed:lie': seat([0.1, 0.06], 0.36, [[0, 0.85], [0.8, 0.85]], 90), 'rack:fan': { s: [[0, 1.35], [0, 1.2], [0, 0.95]], r: 180 }, 'sofa:lie': seat([0.1, 0.1], 0.49, [[0.3, 0.86], [-0.3, 0.86]], 90),
  // 坐著、躺著用的
  cornersofa: seat([0.03, -0.3], 0.48, [[0.03, 1.3], [-0.81, 1.3]]), massage: seat([0, 0.02], 0.47, [[0, 1.12], [-0.85, 0.6], [0.85, 0.6]]), hangchair: seat([0, 0.08], 0.5, [[0, 0.9], [-0.6, 0.85], [0.6, 0.85]]), beanbag: seat([0, 0.06], 0.36, [[0, 0.86], [-0.8, 0.3], [0.8, 0.3]]), swing: seat([0.32, 0.04], 0.46, [[0.32, 0.95], [0, 1]]),
  longtable: seat([0, 0.68], 0.47, [[0, 1.36], [0.37, 1.36]], 180), smalldesk: seat([0, 0.27], 0.49, [[-0.35, 0.95], [0.35, 0.95], [-1, 0.3]], 180), esports: seat([0, 0.33], 0.47, [[1.15, 0.35], [-1.15, 0.35], [0, 1.05]], 180), teatable: seat([0, -0.66], 0.47, [[0.5, -1.3], [-0.5, -1.3], [0, -1.35]]), mahjong: seat([0, 0.67], 0.46, [[0.5, 1.3], [-0.5, 1.3]], 180), grandpiano: seat([0, 0.95], 0.47, [[1.1, 0.95], [-1.1, 0.95], [0, 1.5]], 180), drums: seat([0, -0.52], 0.49, [[0, -1.1], [0.4, -1.1], [-0.4, -1.1]]), spinbike: seat([0, -0.22], 0.95, [[0.68, -0.2], [-0.68, -0.2]]), sauna: seat([0, -0.02], 0.465, [[0.46, 1.1], [0.3, 1.15]]),
  'singlebed:lie': seat([0, 0.05], 0.55, [[0.95, 0.4], [-0.95, 0.4], [0, 1.45]]), 'bunk:lie': seat([0, 0.05], 0.48, [[0.95, -0.1], [-0.95, 0.2], [0.95, -0.6]]), 'cornersofa:lie': seat([1.02, 0.14], 0.476, [[0.95, 1.3], [1.8, 0.5]]), gazebo: seat([0, 0.42], 0.425, [[0, 1.35], [0.6, 1.35], [-0.6, 1.35]], 90), 'gazebo:lie': seat([0, 0.42], 0.425, [[0, 1.35], [0.6, 1.35], [-0.6, 1.35]], 90),
  tatami: { p: [0, -0.64], y: 0.273, h: 0, s: [[0, -1.35], [0.6, -1.35], [-0.6, -1.35]], r: 0 }, tent: { p: [0, 0.3], y: 0.18, h: 0, s: [[0, 1], [0.35, 1], [-0.35, 1]], r: 0 }, slide: { p: [0, 0.92], y: 0.15, h: 0, s: [[0, 1.45], [0.4, 1.45], [-0.4, 1.45]], r: 0 }, climbwall: { p: [0, 0.06], y: 1.03, s: [[0, 0.88], [0.6, 0.88], [-0.6, 0.88]], r: 180 }, trampoline: { p: [0, -0.05], y: 0.28, s: [[0, -1], [-1, 0], [1, 0]], r: 0 },
  // 站著用的
  minikitchen: front(0.72, [0.5, 0]), vending: front(0.82, [0.1, -0.4]), easel: front(0.85, [-0.15]), popcorn: front(0.68), karaoke: front(0.74, [-0.28, 0.32]), mirror: front(0.65), toys: front(0.55), laundry: front(0.67, [-0.4, 0.4]), dryrack: front(0.65, [-0.2, 0.25]), altar: front(0.72), cattree: front(0.68), dogbed: front(0.75), aquarium: front(0.65), claw: front(0.85, [-0.05, 0.4]), billiard: front(1, [0.4, -0.4]), pingpong: { s: [[1.8, 0.2], [1.75, -0.4]], r: -90 }, darts: front(0.7), guitar: front(0.68, [-0.44, 0.43]), dj: { s: [[0, -0.75], [0.6, -0.7], [-0.6, -0.7]], r: 0 }, punchbag: front(0.8), telescope: { s: [[0, -0.85], [0.85, -0.4], [-0.85, -0.4]], r: 0 }, growshelf: front(0.65), giantduck: front(1.22), firepit: front(0.93), veggie: front(0.82, [-0.15, 0.4]), fireplace: front(0.65), outscreen: front(0.75), tree: front(1),
};
const SEATS = { // 坐得下好幾個人的家具：每個位子一個
  sofa: [0, -0.76, 0.76].map((x) => seat([x, 0.17], 0.47, [[x, 0.86], [x * 0.6 + 0.2, 0.86], [x < 0 ? -1.65 : 1.65, 0.3]])), sofabed: [-0.5, 0.5].map((x) => seat([x, 0.13], 0.38, [[x, 0.85], [x * 1.6, 0.85]])), outsofa: [-0.5, 0.5].map((x) => seat([x, 0.18], 0.45, [[x, 0.85], [x * 1.4, 0.85]])), island: [0, -0.65, 0.65].map((x) => seat([x, 0.5], 0.7, [[x, 1.05], [x * 1.4, 1.05]], 180)),
  meet: [[0, 0.6, 180], [-0.55, -0.32, 60], [0.55, -0.32, -60]].map(([x, z, r]) => seat([x, z], 0.46, [[x * 1.95, z * 1.95], [x * 1.95 + 0.3, z * 1.95], [x * 1.95 - 0.3, z * 1.95]], r)), hottub: [[0, 0.42, 180], [0.42, 0, -90], [0, -0.42, 0], [-0.42, 0, 90]].map(([x, z, r]) => seat([x, z], 0.42, [[x * 3.35, z * 3.35], [z * 3.35, x * 3.35], [-z * 3.35, -x * 3.35]], r)),
  cornersofa: [seat([0.03, -0.3], 0.48, [[0.03, 1.3], [-0.81, 1.3]]), seat([-0.81, -0.3], 0.48, [[-0.81, 1.3], [0.03, 1.3]]), seat([0.95, 0.62], 0.476, [[0.95, 1.3], [1.8, 0.6]])], longtable: [[0, 1], [0, -1], [-0.74, 1], [0.74, 1], [-0.74, -1], [0.74, -1]].map(([x, k]) => seat([x, 0.68 * k], 0.47, [[x, 1.36 * k], [x ? x * 2.1 : 0.37, (x ? 0.75 : 1.36) * k]], k > 0 ? 180 : 0)),
  mahjong: [[0, 0.67, 180], [0.67, 0, -90], [-0.67, 0, 90], [0, -0.67, 0]].map(([x, z, r]) => seat([x, z], 0.46, x ? [[x * 1.94, 0.5], [x * 1.94, -0.5]] : [[0.5, z * 1.94], [-0.5, z * 1.94]], r)), teatable: [seat([0, -0.66], 0.47, [[0.5, -1.3], [-0.5, -1.3], [0, -1.35]]), seat([-0.42, 0.72], 0.46, [[-0.42, 1.3], [-0.8, 1.3]], 180), seat([0.42, 0.72], 0.46, [[0.42, 1.3], [0.8, 1.3]], 180)],
  tatami: [[0, -0.64, 0], [0, 0.64, 180], [0.83, 0, -90], [-0.83, 0, 90]].map(([x, z, r]) => ({ p: [x, z], y: 0.273, h: 0, s: x ? [[x * 1.87, 0], [x * 1.87, 0.5], [x * 1.87, -0.5]] : [[0, z * 2.1], [0.6, z * 2.1], [-0.6, z * 2.1]], r })), swing: [seat([0.32, 0.04], 0.46, [[0.32, 0.95], [0, 1]]), seat([-0.2, 0.04], 0.46, [[-0.2, 0.95], [0, 1]])], gazebo: [seat([0.4, 0.78], 0.41, [[0.4, 1.35], [0, 1.4]]), seat([-0.4, 0.78], 0.41, [[-0.4, 1.35], [0, 1.4]])],
}; SEATS.dining = SEATS.outdining = [[0.42, 1], [-0.42, 1], [0.42, -1], [-0.42, -1]].map(([x, k]) => seat([x, 0.6 * k], 0.46, [[x, 1.25 * k], [x * 3, 0.65 * k]], k > 0 ? 180 : 0));
Object.assign(USE, USE_YARD); Object.assign(SEATS, SEATS_YARD);
const GAP = 0.34, SLOTS = [[], [[0, 0]], [[0.04, -0.27], [0.04, 0.27]], [[0.28, -0.29], [0.28, 0.29], [-0.26, 0]], [[0.28, -0.29], [0.28, 0.29], [-0.26, 0.29], [-0.26, -0.29]]]; // 一群人進電梯：前後差幾秒、各站哪裡（先進去的站裡面）
const wide = ([x, z]) => 0.992 * z - 0.124 * x; // 從跟著走的鏡頭看過去，這個點在畫面的左右哪裡
const HAUL = ['box', 'pillow', 'duck', 'sack'], voice = (x) => (/^[0-2]>/.test(x) ? [x.slice(2), +x[0]] : [x, -1]); // 台詞前面寫「0>」就是第一個朋友說的
const long = (p) => { let n = 0; for (let i = 1; i < p.length; i++) n += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return n; };
const along = (p, d) => { for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= L) return L && d > 0 ? [a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L] : a; d -= L; } return p[p.length - 1]; }; // 沿著這條路走了 d 公尺，人在哪
const bend = (p, r = 0.8) => p.flatMap((v, i) => { const u = p[i - 1], w = p[i + 1]; if (!u || !w) return [v]; const at = (q) => { const L = Math.hypot(q[0] - v[0], q[1] - v[1]), c = Math.min(r, L / 2) / (L || 1); return [v[0] + (q[0] - v[0]) * c, v[1] + (q[1] - v[1]) * c]; }, a = at(u), b = at(w); return [0, 0.25, 0.5, 0.75, 1].map((t) => [0, 1].map((n) => (1 - t) ** 2 * a[n] + 2 * t * (1 - t) * v[n] + t * t * b[n])); }); // 走在馬路上，轉彎走弧線
const turns = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => turns(a.filter((_, j) => j !== i)).map((r) => [x, ...r]))); // 所有的排法
const HOME = { bed: ['bedroom', 'elder'], singlebed: ['bedroom', 'elder', 'guest'], sofa: ['living'], kitchen: ['kitchen'], dining: ['dining', 'kitchen'], island: ['kitchen'], desk: ['studio', 'study'], rack: ['server'], board: ['studio'], cinema: ['cinema'], recliner: ['cinema'], arcade: ['game', 'cinema'], piano: ['music', 'living'], treadmill: ['gym'], tv: ['living'] }; // 同一種家具有好幾件時，先用放在這種房間裡的

export class Day {
  constructor(D, C, n, run, extra = {}) { // n：第幾天。run：劇本，一件一件事吐出來。extra：貓來了沒之類的，還有同一棟房子已經畫好的找路地圖（navs）
    Object.assign(this, extra); this.D = D; this.C = C; this.n = n; this.fr = frameOf(D); this.order = ['garage', ...D.order, 'pool', 'yard']; this.navs ||= {}; this.lot = yardFrame(D).box; this.street = -reach(D).front; this.segs = []; this.events = []; const { fr } = this, mid = (fr.stair + fr.lift) / 2;
    this.gate = [fr.f - 0.48, mid]; this.cab = [fr.f + 0.93, mid]; this.me = null; this.crew = []; this.T = 0; this.walked = [[0, 0]]; this.rode = [[0, 0]]; this.swum = [[0, 0]]; this.rides = [];
    for (const e of run(this)) if (e?.at) this.live(e); this.total = this.T; this.start = this.events[0].h; this.end = this.events[this.events.length - 1].h1;
  }
  // ---- 找東西 ----
  nav(f) { if (!this.navs[f]) { this.navs[f] = new Nav(f, this.D); if (f === 'yard') this.navs[f].from = this.exits().map((e) => e.out); } return this.navs[f]; }
  lv(f) { return f === 'yard' ? 0 : this.order.indexOf(f); } // 搭電梯的時候停哪一層：院子在 1F 外面
  tier(f) { return this.order.indexOf(f); } // 畫面上是第幾層：院子是 6
  dock(f) { return f === 'yard' ? 'garage' : f; }
  exits() { // 從屋裡走到院子的口：大門，還有 1F 後面的落地窗（裡外都沒東西擋著的那一片）。[屋裡站哪, 屋外站哪]
    if (this.outs) return this.outs; const { fr } = this, x = fr.f + 0.875, out = [{ in: [x, 0.6], out: [x, -0.95] }], home = this.nav('garage'), lawn = this.nav('yard'), z = fr.d;
    const back = doorsOf('garage', fr).filter((w) => w.key.startsWith('x' + (fr.d + 0.09))).map((w) => { const u = (w.a + w.b) / 2, A = [u, z - 0.55], B = [u, z + 0.75], toll = home.along(A, [u, z - 0.15])[1] + lawn.along([u, z + 0.35], B)[1]; return { in: A, out: B, toll: home.open(A) ? toll : 99, far: Math.abs(u - fr.f * 0.62) }; }).filter((e) => e.toll < 45).sort((a, b) => Math.round(a.toll) - Math.round(b.toll) || a.far - b.far)[0];
    if (back) out.push(back); return (this.outs = out);
  }
  hub() { const F = this.order.slice(0, 5), has = (u) => F.find((f) => lay(f, this.fr).all.some((r) => r.u === u)); for (const u of ['living', 'ktv', 'dining', 'den', 'game', 'studio', 'bar']) { const f = has(u); if (f) return f; } return [...F].sort((a, b) => this.D.items[b].length - this.D.items[a].length)[0]; } // 大家聚在一起的時候去哪一層
  things(f) { return f === 'yard' ? (this.lawn ||= this.D.items.yard.filter((i) => this.handy(i))) : this.D.items[f]; } // 院子只算走得到的
  handy(i) { const [w, l] = ITEMS[i.t].s, nav = this.nav('yard'); return [[0, l / 2 + 0.4], [0, -l / 2 - 0.4], [w / 2 + 0.4, 0], [-w / 2 - 0.4, 0]].some((p) => nav.open(spin(i, ...p))); }
  bounds(f) { return f === 'yard' ? this.lot : [0, 0, this.fr.w, this.fr.d]; }
  all(t) { return (this.storm ? this.order.slice(0, 6) : this.order).flatMap((f) => this.things(f).filter((i) => kin(i.t) === t).map((i) => ({ f, i }))); }
  yard(...list) { return this.things('yard').filter((i) => list.includes(kin(i.t))).map((i) => ({ f: 'yard', i })); } // 院子裡走得到的這幾種
  put({ f, i }, how = kin(i.t), u = USE[how]) { if (!u) return { f, i, t: i.t }; let w = this.stand(f, i, u); if (w.c >= 45 && u === USE[kin(i.t)]) for (const q of SEATS[i.t] || []) { const v = this.stand(f, i, q); if (v.c < w.c) { w = v; u = q; } } return { f, s: w.s, p: u.p ? spin(i, ...u.p) : null, y: u.y || 0, h: u.h || 0, r: (i.r + w.r) * D2R, t: kin(i.t), i }; }
  stand(f, i, u) { // 站在哪一邊用：正面最好。正中間被擋住就往兩頭站，整個正面都擋死了就改站側面，再不行站後面
    const nav = this.nav(f), toll = (s) => { const c = nav.cost(...s); return !nav.sees([i.x, i.z], s) ? 400 : c >= 45 ? c + 1 : nav.open(s) ? c : 45; }, [w, l] = ITEMS[i.t]?.s || [0, 0], g = u.s[0][1] - l / 2, ways = [[u.s, u.r]]; if (!u.p && u.r === 180) ways.push([[[w * 0.3, u.s[0][1]], [-w * 0.3, u.s[0][1]]], 180], [[[w / 2 + g, 0]], 270], [[[-w / 2 - g, 0]], 90], [[[0, -l / 2 - g]], 0]);
    let b = null; for (const [q, r] of ways) { const s = nav.best(q.map((v) => spin(i, ...v)), toll), c = toll(s); if (!b || c < b.c) b = { s, r, c }; if (c < 45) break; } // 隔著牆的那一邊不算
    if (b.c >= 45) { const [x, z] = u.p || [0, 0], e = 0.32; const L = (v) => Math.hypot(v[0] - x, v[1] - z); for (const [v, r] of [[[w / 2 + e, z], 270], [[-w / 2 - e, z], 90], [[x, l / 2 + e], 180], [[x, -l / 2 - e], 0]].sort((p, q) => (u.p ? L(p[0]) - L(q[0]) : 0))) { const s = spin(i, ...v), c = toll(s); if (c < Math.min(b.c >= 400 ? 400 : 45, b.c)) b = { s, r: u.p ? u.r : r, c }; if (u.p && b.c < 45) break; } } // 還是不行，就從四邊找一邊擠進去。有座位的先挑離座位近的，不要從桌子對面滑過來
    if (b.c >= 400) { const s = nav.free(i.x, i.z); if (s) b = { s, r: ((Math.atan2(i.x - s[0], i.z - s[1]) / D2R - i.r) % 360 + 360) % 360, c: 45 }; } return b; // 四邊都是牆：站在最近的空地上，不要跑到牆裡或房子外面
  }
  spot(w) { if (typeof w !== 'string') return { y: 0, h: 0, ...w, s: this.nav(w.f).best(w.s), r: (w.r || 0) * D2R }; const [t] = w.split(':'), got = this.all(t); if (!got.length) return null; const best = (HOME[t] || []).map((u) => got.find((o) => o.f !== 'yard' && roomAt(lay(o.f, this.fr), o.i.x, o.i.z)?.u === u)).find(Boolean); return this.put((t === 'rack' && this.busiest(got)) || best || got[0], w); }
  busiest(got) { return this.C.server && got.find((o) => o.f === this.C.server && this.C.rooms[0] && ITEMS[o.i.t].kw > 0); } // 機櫃先找最忙的那一層
  first(...list) { for (const w of list) { const s = w && this.spot(w); if (s) return s; } return null; } // 最好的那一件
  near(...list) { let best = null, far = 1e9; const lv = this.me ? this.lv(this.me.f) : 0; list.forEach((w, k) => { const [t] = w.split(':'); for (const o of this.all(t)) { const c = Math.abs(this.lv(o.f) - lv) * 99 + k; if (c < far) { far = c; best = [o, w]; } } }); return best && this.put(...best); } // 最近的那一件：耍廢的時候用
  room({ f, i }) { if (f === 'pool') return f; if (f === 'yard') return zoneAt(this.D, i.x, i.z); const r = roomAt(lay(f, this.fr), i.x, i.z); return r ? r.sp : -1; } // 在哪個空間
  beside(o, ...list) { const r = this.room(o); for (const t of list) { const i = this.things(o.f).find((i) => kin(i.t) === t && this.room({ f: o.f, i }) === r); if (i) return this.put({ f: o.f, i }, t); } return null; } // 跟這件家具同一間的
  off(s, i) { const v = this.face(s.p || s.s, [i.x, i.z]) - s.r; return Math.abs(Math.atan2(Math.sin(v), Math.cos(v))); } // 坐在這裡，臉要轉多少才看得到那件東西
  watch(o, ...list) { // 跟這塊螢幕同一間、又坐得正的位子。要轉七十度以上才看得到的不算
    const r = this.room(o); return list.flatMap((t, k) => this.things(o.f).filter((i) => kin(i.t) === t && this.room({ f: o.f, i }) === r).flatMap((i) => (SEATS[t] || [USE[t]]).map((u) => { const s = this.put({ f: o.f, i }, t, u), a = this.off(s, o.i); return { s, a, c: a * 2 + k * 0.12 }; }))).filter((x) => x.a < 1.22).sort((a, b) => a.c - b.c)[0]?.s || null;
  }
  wide(f, want) { // 沒說在哪一塊的話，整層都可以找。院子太大了，只找附近三公尺
    if (f !== 'yard') return [0.8, 0.9, this.fr.f - 0.5, this.fr.d - 0.9]; const [x0, z0, x1, z1] = this.lot, [x, z] = want || this.exits()[this.exits().length - 1].out, c = (v, a, b) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), v)); return [c(x - 3, x0 + 0.7, x1 - 0.7), c(z - 3, z0 + 0.7, z1 - 0.7), c(x + 3, x0 + 0.7, x1 - 0.7), c(z + 3, z0 + 0.7, z1 - 0.7)];
  }
  here(w) { return this.spot({ ...w, s: [this.clear(w.f, w.f === 'yard' ? null : [0.6, 0.6, this.fr.f - 0.5, this.fr.d - 0.6], w.s[0])] }); } // 站在附近最空的地方
  // ---- 一群人站哪裡、坐哪裡 ----
  seats(f, ...list) { return list.flatMap((t) => this.things(f).filter((i) => kin(i.t) === t).flatMap((i) => (SEATS[t] || [USE[t]]).map((u) => this.put({ f, i }, t, u)))); } // 這一層的每一個位子
  face([x, z], [a, b]) { return Math.atan2(a - x, b - z); }
  ring(f, c, n, { look = c, near = 0.8, far = 1.9, taken = [c] } = {}) { // 圍著一個點站 n 個人：不卡家具、看得到中間、隔開一個手臂。鏡頭從側面拍，所以盡量前後錯開，不要疊在一起
    const nav = this.nav(f), [x0, z0, x1, z1] = this.bounds(f), out = [], all = [], own = c; if (nav.cost(...c) >= 400) c = nav.free(...c) || c; for (let r = near; r <= far; r += 0.15) for (let i = 0; i < 24; i++) { const a = (i * TAU) / 24, p = [c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r], w = nav.cost(...p), g = w < 45 ? nav.along(c, p)[1] : 400; if (g < 400) all.push([p, (w - 1) * 0.7 + Math.abs(r - near - 0.3) * 0.6 + (g < 45 ? 0 : 14) + (w < 45 ? 0 : 40) + (f === 'yard' && w < 45 && !nav.open(p) ? 40 : 0) + (Math.min(p[0] - x0, p[1] - z0, x1 - p[0], z1 - p[1]) < 0.26 ? 20 : 0)]); } // 要擠過去才到得了的地方，真的沒位子才站
    for (let k = 0; k < n; k++) { let b = null; for (const [p, v] of all) { let s = v; for (const q of [...taken, ...out.map((o) => o.s)]) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); s += (d < 0.58 ? 30 : Math.max(0, 0.95 - d) * 1.5) + Math.max(0, 0.55 - Math.abs(wide(p) - wide(q))) * 5; } if (!b || s < b.s) b = { p, s }; } const p = b ? b.p : nav.free(own[0] + (k - 1) * 0.6, own[1] + 0.6) || own; out.push({ f, s: p, y: 0, h: 0, r: this.face(p, look) }); } return out;
  }
  row(f, n, gap = 0.64, gate = -9, [x0, z0, x1, z1] = [0.7, 0.8, this.fr.f - 0.2, this.fr.d - 0.6]) { // 找一塊空地排成一排，面向鏡頭。gate：泳池爬梯在哪，不要站在它後面
    const nav = this.nav(f); let b = null; for (let x = x0; x < x1; x += 0.2) for (let z = z0; z + gap * (n - 1) < z1; z += 0.2) { let s = Math.abs(x - (x0 + (x1 - x0) * (f === 'yard' ? 0.5 : (this.fr.f * 0.62 - 0.7) / (this.fr.f - 0.9)))) * 0.3 + Math.abs(z + (gap * (n - 1)) / 2 - (f === 'yard' ? (z0 + z1) / 2 : this.fr.d * 0.45)) * 0.12; for (let k = 0; k < n; k++) s += (nav.cost(x, z + k * gap) - 1) * 1.5 + 1.2 * Math.max(0, 1 - Math.abs(z + k * gap - gate) / 0.5); if (!b || s < b.s) b = { x, z, s }; } return Array.from({ length: n }, (_, k) => ({ f, s: [b.x, b.z + k * gap], y: 0, h: 0, r: -Math.PI / 2 }));
  }
  clear(f, box, want = null, shun = null) { // 這一塊裡面最空的地方。want：靠近這裡；shun：離這裡一公尺以上，也不要跟他前後疊在一起
    const nav = this.nav(f), [x0, z0, x1, z1] = box || this.wide(f, want); let b = null; for (let x = x0; x <= x1 + 1e-6; x += 0.2) for (let z = z0; z <= z1 + 1e-6; z += 0.2) { let s = (want ? Math.hypot(x - want[0], z - want[1]) * 0.9 + (nav.along(want, [x, z])[1] >= 400 ? 500 : 0) : 0) + (shun ? Math.max(0, 1.05 - Math.hypot(x - shun[0], z - shun[1])) * 60 + Math.max(0, 0.6 - Math.abs(wide([x, z]) - wide(shun))) * 25 : 0); for (let i = 0; i < 24; i++) { const r = i % 2 ? 1.15 : 0.6, a = (i * TAU) / 24; s += Math.min(6, nav.cost(x + Math.sin(a) * r, z + Math.cos(a) * r) - 1); } s += (nav.cost(x, z) - 1) * 4; if (!b || s < b.s) b = { p: [x, z], s }; } return b.p;
  }
  // ---- 排時間 ----
  add(d, o) { const t0 = this.T; this.T += d; this.segs.push({ t0, t1: this.T, f: this.me.f, wear: this.wear, prop: this.prop, hat: this.hat, ...o }); }
  speed(L) { return this.rush ? 5 : this.tempo || pace(L); } // tempo：一群人一起走的時候，大家一樣快，才不會後面的穿過前面的
  straight(to, from = this.me.at) { this.trail([from, to]); this.me.at = to; }
  way(f0, a, f1, b) { // 一段一段的路 [{ f, path }]：同一層，或是 1F 和院子之間。進出走最近的那個口；院子這一頭走不到那一頭，就從屋裡穿過去
    const one = (f, p, q) => ({ f, path: this.nav(f).path(p, q) }); if (f0 === f1 && f0 !== 'yard') return [one(f0, a, b)]; const lawn = this.nav('yard'), E = this.exits(), all = [], out = (p, q) => ({ f: 'garage', path: [...this.nav('garage').path(p, q.in), q.out] }), into = (q, p) => ({ f: 'garage', path: [q.out, ...this.nav('garage').path(q.in, p)] });
    if (f0 === f1) { if (lawn.link(a, b) || E.length < 2) return [one(f0, a, b)]; for (const e of E) for (const q of E) if (e !== q && lawn.link(a, e.out) && lawn.link(q.out, b)) all.push([one(f0, a, e.out), { f: 'garage', path: [e.out, ...this.nav('garage').path(e.in, q.in), q.out] }, one(f0, q.out, b)]); }
    else for (const e of E) { const p = f0 === 'yard' ? a : b, ok = lawn.link(p, e.out); all.push(Object.assign(f0 === 'yard' ? [one(f0, a, e.out), into(e, b)] : [out(a, e), one(f1, e.out, b)], { bad: ok ? 0 : 500 })); }
    const L = (w) => (w.bad || 0) + w.reduce((n, o) => n + long(o.path), 0); return all.sort((p, q) => L(p) - L(q))[0] || [one(f0, a, b)];
  }
  hike(way, V) { V ||= this.speed(way.reduce((n, o) => n + long(o.path), 0)); for (const o of way) { this.me.f = o.f; this.trail(o.path, V); } } // 進門出門速度不變，一路走到底
  trail(path, V) { const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const L = cum[cum.length - 1], w0 = this.walked[this.walked.length - 1][1]; if (L < 0.05) return; this.add(L / (V || this.speed(L)), { k: 'walk', path, cum, L, w0, rush: this.rush }); this.walked.push([this.T, w0 + L]); }
  walk(to, f = this.me.f) { this.hike(this.way(this.me.f, this.me.at, f, to)); this.me.f = f; this.me.at = to; }
  go(f, to) { // 走到某一層的某個點，隔層就搭電梯
    const { me } = this; for (const p of me.back || []) this.straight(p); me.back = null;
    if (this.dock(me.f) !== this.dock(f)) { this.walk(this.gate, this.dock(me.f)); this.straight(this.cab); const a = this.lv(me.f), b = this.lv(f), n = Math.abs(b - a), r0 = this.rode[this.rode.length - 1][1]; this.add(0.6 + 0.5 * n, { k: 'ride', a, b, r: -Math.PI / 2 }); this.rode.push([this.T, r0 + n]); this.rides.push(this.T); me.f = this.dock(f); this.straight(this.gate, this.cab); }
    this.walk(to, f);
  }
  live(e) { // 一件事：走過去、坐下或躺下、做、站起來。e.pals：三個朋友這時候各自在哪、做什麼
    const s = e.at, go = this.T, n = this.events.length, G = e.pals || [], old = this.crew.filter((p) => p?.me && G[p.k] && !G[p.k].enter);
    if (!this.me) { this.me = { f: s.f, at: s.s }; this.car0 = this.lv(s.f); } else { this.dress(e); if (old.length) this.gather(e, G, old); else this.go(s.f, s.s); this.step(e); }
    e.clock = { a: 0, b: 1 }; for (const g of G) if (g) g.clock = e.clock; const { base, mv } = this.settle(e, !n); for (const p of old) { p.step(G[p.k]); p.pos = p.settle(G[p.k]); } if (e.sync) { const all = [[this, base], ...old.filter((p) => G[p.k].sync).map((p) => [p, p.pos.base])], T = Math.max(...all.map(([p]) => p.T)); for (const [p, o] of all) p.wait(T, o); } // 一起玩的，等大家都到了才開始
    const a = (e.clock.a = this.T), want = e.laps ? e.laps.n * loop(e.laps).P / e.laps.v : e.secs || 4; G.forEach((g, k) => { if (g?.enter) this.enter(k, g, a + g.late); });
    const here = this.crew.filter((p) => p?.me && G[p.k]), clock = e.clock, secs = Math.max(want, ...here.map((p) => p.T - a + want * 0.6)); this.beat(base, secs, e); const b = (clock.b = this.T); for (const p of here) p.finish(G[p.k], a, b); if (mv && !e.last) this.add(mv * 0.8, { k: 'out', ...base, dark: 0 }); if (e.laps) { const v = this.swum[this.swum.length - 1][1]; this.swum.push([a, v], [b, v + (b - a) * e.laps.v]); }
    const say = [].concat(e.say || []).map(voice); this.events.push({ id: e.id, name: e.name, going: e.going, say: say.map((x) => x[0]), by: say.map((x) => x[1]), h: e.h, h1: e.h + (e.m || 20) / 60, go, t: a, t1: b, f: s.f, level: this.tier(s.f), gain: e.gain || 0, item: s.i, ...e.keep }); this.me.at = e.end || base.from; if (e.yard) { this.me.f = 'yard'; this.me.back = null; }
  }
  dress(e) { this.wear = e.on || e.wear || 'day'; this.prop = e.bring || null; this.hat = e.hat || null; this.rush = e.rush; }
  step(e) { for (const p of e.via || []) this.straight(p); if (e.via) this.me.back = [...e.via].reverse().slice(1).concat([e.at.s]); }
  settle(e, first) { // 到了：坐下、躺下或下水
    const s = e.at, P = s.p || this.me.at, from = this.me.at, mv = s.p ? Math.max(0.5, Math.hypot(P[0] - from[0], P[1] - from[1]) / 2.1) : 0; this.rush = 0; this.wear = e.wear || 'day'; this.prop = null;
    const base = { x: P[0], z: P[1], y: s.y, r: s.r, h: e.sink ?? s.h, pose: e.pose, prop: e.prop, towel: e.towel, quilt: e.quilt, foam: e.foam, wet: e.wet, ring: e.ring, dive: e.dive, dark: e.dark, fx: e.fx, item: s.i, from, hat: e.hat, sync: e.sync, roam: e.roam, grip: e.grip, clock: e.clock }; if (mv && !first) this.add(mv, { k: 'in', ...base }); return { base, mv };
  }
  wait(T, base) { if (T - this.T > 0.01) this.add(T - this.T, { k: 'act', ...base, roam: null, grip: null, sync: 0, prop: null, pose: base.h || base.y ? base.pose : 'stand' }); }
  beat(base, d, e) { const cut = [[0], ...(e.beats || [])]; cut.forEach(([k, o], i) => this.add(d * ((cut[i + 1]?.[0] ?? 1) - k), { k: 'act', ...base, laps: e.laps, ...o })); } // beats：做到一半換個姿勢，[做到幾成, 換成什麼]
  // ---- 一群人：每個朋友有自己的時間軸，找路和電梯跟主人用同一套 ----
  idle(d, r) { if (d < 0.01) return; const { me } = this, p = this.segs[this.segs.length - 1]; this.add(d, { k: 'act', x: me.at[0], z: me.at[1], y: 0, h: 0, r: r ?? (p ? this.place(p, p.t1 - 1e-4).r : 0), pose: HAUL.includes(this.prop) ? 'carry' : 'stand' }); }
  span(way) { return way.reduce((n, o) => { const L = long(o.path); return n + (L < 0.05 ? 0 : L / this.speed(L)); }, 0); }
  gather(e, G, old) { // 大家一起去下一個地方。誰先走每一種排法都先試走一遍，挑最不會從別人身上穿過去的
    const who = [this, ...old], Q = ['segs', 'walked', 'rode', 'rides'], kept = who.map((p) => [{ T: p.T, me: p.me, wear: p.wear, prop: p.prop }, Q.map((q) => p[q].length)]), back = () => who.forEach((p, i) => { Object.assign(p, kept[i][0], { me: { ...kept[i][0].me } }); Q.forEach((q, j) => { p[q].length = kept[i][1][j]; }); }), go = this.T;
    let best = null; for (const o of turns([[this, e], ...old.map((p) => [p, G[p.k]])])) {
      back(); this.move(e, G, old, o); const end = Math.max(...who.map((p) => p.T)); let n = (end - go) * 0.5; for (let t = go; t < end && !(best && n >= best.n); t += 0.1) { const at = who.map((p) => p.segs[p.seg(t)]).map((s, i) => (s.k === 'ride' ? null : who[i].place(s, t))); at.forEach((a, i) => { for (let j = 0; j < i; j++) if (a && at[j]) n += Math.max(0, 0.4 - Math.hypot(a.x - at[j].x, a.z - at[j].z)) * 10; }); }
      if (!best || n < best.n - 1e-6) { best = { n, o }; if (n < (end - go) * 0.5 + 0.05) break; }
    } back(); this.move(e, G, old, best.o);
  }
  move(e, G, old, all) { // 隔層的話，電梯等人到齊才開；最後進去的先出來
    const f = e.at.f, go = this.T; let seq = all; for (const p of old) { p.dress(G[p.k]); p.idle(go - 0.5 - p.T); } this.tempo = 3;
    if (this.dock(this.me.f) !== this.dock(f)) {
      const { cab, gate } = this, a = this.lv(this.me.f), b = this.lv(f), n = Math.abs(b - a), r0 = this.rode[this.rode.length - 1][1], slot = SLOTS[all.length], list = all.map(([p]) => { const way = []; let at = p.me.at; for (const q of p.me.back || []) { way.push({ f: p.me.f, path: [at, q] }); at = q; } way.push(...this.way(p.me.f, at, this.dock(p.me.f), gate)); return { p, way, t: p.T + p.span(way) }; }); let t = -1; seq = [...all].reverse();
      list.forEach((x, i) => { const late = Math.max(0, t + GAP - x.t); t = x.t + late; x.p.idle(late); x.p.stretch(x.way); x.p.me.back = null; x.at = [cab[0] + slot[i][0], cab[1] + slot[i][1]]; x.p.straight(x.at, gate); }); const up = Math.max(...list.map((x) => x.p.T)) + 0.15;
      for (const { p, at } of list) { p.idle(up - p.T, -Math.PI / 2); p.add(0.6 + 0.5 * n, { k: 'ride', a, b, r: -Math.PI / 2, at }); p.me.f = this.dock(f); } this.rode.push([this.T, r0 + n]); this.rides.push(this.T); list.reverse().forEach(({ p, at }, i) => { p.idle(i * GAP, -Math.PI / 2); p.straight(gate, at); });
    } else old.forEach((p, i) => p.idle(i * 0.2 + 0.1));
    const V = this.tempo, gone = []; for (const [p, g] of seq) { // 晚幾步出發，才不會從別人身上穿過去
      const way = []; let at = p.me.at, best = null; for (const q of p.me.back || []) { way.push({ f: p.me.f, path: [at, q] }); at = q; } way.push(...this.way(p.me.f, at, g.at.f, g.at.s)); p.me.back = null; const line = way.flatMap((o) => o.path), T = p.T, L = long(line) / V;
      for (const late of [0, 0.3, 0.6, 0.9, 1.3, 1.7]) { if (best && late * 1.5 >= best.hit - 1e-9) break; const go = (t) => along(line, (t - T - late) * V); let hit = late * 1.5; for (let t = T; t < T + late + L && !(best && hit >= best.hit); t += 0.1) { const a = go(t); for (const o of gone) { const b = o(t); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.36) hit++; } } if (!best || hit < best.hit - 1e-9) best = { hit, late, go }; }
      p.idle(best.late); p.stretch(way); p.me.f = g.at.f; p.me.at = g.at.s; gone.push(best.go);
    } this.tempo = 0;
  }
  stretch(way) { for (const o of way) { this.me.f = o.f; this.trail(o.path); } } // 一群人走路：每一段都用 tempo 的速度
  enter(k, g, t) { // 朋友 k 從馬路上走過來，t 秒的時候走到
    const p = (this.crew[k] = Object.assign(Object.create(this), { k, me: { f: 'garage', at: g.enter[0] }, T: 0, segs: [], walked: [[0, 0]], rode: [[0, 0]], swum: [[0, 0]], rides: [], till: Infinity })), way = bend([...g.enter, g.at.s]); p.dress(g); p.T = p.since = Math.max(0, t - p.span([{ path: way }])); p.trail(way); p.me.at = g.at.s; p.me.back = g.back; p.pos = p.settle(g);
  }
  finish(g, a, b) { // 做到大家都要走了為止。last：留在這裡不走了；leave：做到一半就先回家
    const { base, mv } = this.pos; if (g.last) { this.add(1e5, { k: 'act', ...base }); this.me = null; return; }
    this.beat(base, Math.max(0.3, (g.leave ? a + (b - a) * g.off : b + 0.1 + this.k * 0.14) - this.T), g); if (mv) this.add(mv * 0.8, { k: 'out', ...base, dark: 0 }); this.me.at = g.end || base.from; if (g.yard) { this.me.f = 'yard'; this.me.back = null; } // yard：人已經在外面了，下一件事直接從院子走
    if (g.leave) { this.trail(bend([this.me.at, ...g.leave])); this.till = this.T; this.me = null; }
  }
  seen(t) { return t < this.since || t >= this.till ? null : this.body(t); }
  // ---- 某一刻 ----
  seg(t) { const S = this.segs; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (S[m].t0 <= t) a = m; else b = m - 1; } return a; }
  now(t) { const E = this.events; let i = 0; while (i < E.length - 1 && E[i + 1].go <= t) i++; return i; } // 正在做（或正要去做）第幾件事
  hour(t) { const E = this.events, i = this.now(t), e = E[i], p = E[i - 1], k = (a, b) => Math.min(1, Math.max(0, (t - a) / (b - a || 1))); return t < e.t ? (p ? p.h1 + (e.h - p.h1) * k(e.go, e.t) : e.h) : e.h + (e.h1 - e.h) * k(e.t, i < E.length - 1 ? E[i + 1].go : e.t1); }
  when(h) { let a = 0, b = this.total; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (this.hour(m) < h) a = m; else b = m; } return b; } // 幾點鐘是第幾秒
  sum(list, t) { let i = 1; while (i < list.length && list[i][0] < t) i++; if (i >= list.length) return list[list.length - 1][1]; const [a, u] = list[i - 1], [b, v] = list[i]; return u + (v - u) * Math.min(1, Math.max(0, (t - a) / (b - a || 1))); }
  tally(t) { return { steps: Math.round(this.sum(this.walked, t) / STEP), floors: this.rode.reduce((n, [a, v]) => (a <= t + 1e-6 ? v : n), 0), rides: this.rides.filter((x) => x <= t + 1e-6).length, swim: this.sum(this.swum, t) }; }
  doors() { // 會開的門，什麼時候開：[{f 哪一層, key 哪一扇, open: [[開始開, 關好], …]}]。大門會等出去的人回來再關
    return this.order.slice(0, 5).flatMap((f) => doorsOf(f, this.fr).map((w) => {
      const T = [], open = [], [u, v] = w.axis === 'x' ? [0, 1] : [1, 0], hold = f === 'garage' ? 9 : 1.2;
      for (const p of [this, ...this.crew]) for (const g of p?.segs || []) if (g.k === 'walk' && g.f === f) for (let j = 1; j < g.path.length; j++) {
        const a = g.path[j - 1], b = g.path[j], A = a[v] - w.at, B = b[v] - w.at; if (A * B > 0 || A === B) continue; const q = A / (A - B), x = a[u] + (b[u] - a[u]) * q; if (x > w.a - 0.1 && x < w.b + 0.1) T.push(g.t0 + ((g.t1 - g.t0) * (g.cum[j - 1] + (g.cum[j] - g.cum[j - 1]) * q)) / g.L);
      }
      for (const t of T.sort((a, b) => a - b)) { const z = open[open.length - 1]; if (z && t - z[1] < hold) z[1] = t + 0.85; else open.push([t - 0.75, t + 0.85]); } return { f, key: w.key, open };
    }));
  }
  place(s, t) { // 這一段在 t 的時候，人的位置和姿勢
    const u = t - s.t0, q = Math.min(1, Math.max(0, u / (s.t1 - s.t0))), e = q * q * (3 - 2 * q), haul = HAUL.includes(s.prop);
    if (s.k === 'walk') { const d = s.L * q; let i = 1; while (i < s.cum.length - 1 && s.cum[i] < d) i++; const a = s.path[i - 1], b = s.path[i], k = (d - s.cum[i - 1]) / (s.cum[i] - s.cum[i - 1] || 1); return { x: a[0] + (b[0] - a[0]) * k, y: 0, z: a[1] + (b[1] - a[1]) * k, r: Math.atan2(b[0] - a[0], b[1] - a[1]), pose: { name: s.rush ? 'dash' : haul ? 'haul' : 'walk', t: ((s.w0 + d) * Math.PI) / STEP } }; }
    if (s.k === 'ride') return { x: (s.at || this.cab)[0], y: 0, z: (s.at || this.cab)[1], r: s.r, pose: { name: haul ? 'carry' : 'stand', t }, lift: s.a + (s.b - s.a) * e };
    const pose = { name: s.pose, t: s.sync ? t - s.clock.a : u + s.t0 * 0.37, h: s.h }; if (s.grip && s.k === 'act') pose.grip = typeof s.grip === 'function' ? s.grip(t - s.clock.a) : s.grip; if (s.k === 'act' && s.roam) { const c = s.clock, v = s.roam(Math.min(1, Math.max(0, (t - c.a) / (c.b - c.a))), t - c.a); return { x: s.x, y: s.y, z: s.z, r: s.r, ...v, air: Math.max(0, (v?.y ?? s.y) - s.y), pose: { ...pose, ...v?.pose }, ...(v?.was && { was: { ...pose, ...v.was } }) }; } // grip：兩隻手要抓在哪裡。air：跳離地面多高。roam：做這件事的時候自己會走動。做到幾成 → 人在哪、什麼姿勢（was、mix：正在從哪個姿勢換過來，換到幾成）
    if (s.k === 'act') return s.laps ? { ...lap(s.laps, u), y: s.y, pose } : { x: s.x, y: s.y, z: s.z, r: s.r, pose };
    const k = s.k === 'in' ? e : 1 - e, hop = s.wet ? Math.sin(Math.PI * Math.min(1, q * (s.dive ? 1.35 : 2.2))) * (s.dive ? 0.75 : 0.4) * (s.k === 'in') : 0; return { x: s.from[0] + (s.x - s.from[0]) * k, y: s.y * k + hop, z: s.from[1] + (s.z - s.from[1]) * k, r: s.r, pose: s.k === 'in' ? (s.dive && q < 0.75 ? { name: 'tuck', t } : pose) : { name: 'stand', t } };
  }
  low(f, z) { // 出了大門或落地窗，地面比屋裡低一點；走到馬路上再低一點
    if (f !== 'garage' && f !== 'yard') return 0; const o = f === 'yard' ? 0 : Math.max(-0.05 - z, z - this.fr.d - 0.05), ease = (v) => { const q = Math.min(1, Math.max(0, v)); return q * q * (3 - 2 * q); }; return (o <= 0 ? 0 : -0.08 * ease(o / 0.7)) - 0.14 * ease((this.street - z) / 0.7);
  }
  body(t) { // 這個人在 t 的時候：在哪、什麼姿勢、穿什麼、拿什麼
    const i = this.seg(t), s = this.segs[i], p = this.segs[i - 1], me = this.place(s, t), dur = s.k === 'in' || s.k === 'out' ? s.t1 - s.t0 : 0.3, q = Math.min(1, (t - s.t0) / dur), doing = s.k === 'act' || s.k === 'in';
    let was = null, r = me.r; if (p && q < 1) { const b = this.place(p, p.t1 - 1e-4); was = b.pose; let d = (this.place(s, s.t0 + dur).r - b.r) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; r = b.r + d * (q * q * (3 - 2 * q)); }
    return { ...me, y: me.y + (s.k === 'ride' ? 0 : this.low(s.f, me.z)), r, was: was || me.was || null, q: was ? q : me.was ? me.mix : q, s, f: this.tier(s.f), hat: s.hat, riding: s.k === 'ride' ? [s.a, s.b] : null, wear: s.wear, prop: s.k === 'out' ? null : s.prop, towel: !!s.towel && doing, quilt: s.k === 'act' && s.quilt, foam: !!s.foam && doing, wet: !!s.wet && doing };
  }
  at(t) {
    t = Math.min(this.total - 1e-4, Math.max(0, t)); const me = this.body(t), { s } = me, n = this.now(t), ev = this.events[n], act = t >= ev.t && t < ev.t1, k = act ? (t - ev.t) / (ev.t1 - ev.t) : 0; let ride = null; for (let j = this.seg(t); j >= 0 && !ride; j--) if (this.segs[j].k === 'ride') ride = this.segs[j];
    const i = Math.min(ev.say.length - 1, Math.floor(k * ev.say.length)), [say, by] = act ? [ev.say[i] || '', ev.by[i] ?? -1] : voice((ev.going && t < ev.t && (typeof ev.going === 'function' ? ev.going((t - ev.go) / (ev.t - ev.go || 1)) : ev.going)) || '');
    return { ...me, t, n, ev, k, busy: act, lift: me.lift ?? (ride ? ride.b : this.car0), dark: s.k === 'act' && s.dark ? s.dark(k) : 0, fx: s.k === 'act' ? s.fx : null, hour: this.hour(t), say, by, pals: this.crew.map((p) => p.seen(t)) };
  }
}
// 沿著泳道來回游，兩頭轉一個小半圓。a：半圓半徑
function loop({ z0, z1, a }) { const L = Math.max(0.2, z1 - z0); return { L, P: 2 * L + TAU * a }; }
function lap(o, u) { const { x, z0, z1, a, v } = o, { L, P } = loop(o), d = (u * v) % P, h = Math.PI * a; if (d < L) return { x: x + a, z: z1 - d, r: Math.PI }; if (d < L + h) { const q = (d - L) / a; return { x: x + a * Math.cos(q), z: z0 - a * Math.sin(q), r: Math.PI + q }; } if (d < 2 * L + h) return { x: x - a, z: z0 + (d - L - h), r: TAU }; const q = (d - 2 * L - h) / a; return { x: x - a * Math.cos(q), z: z1 + a * Math.sin(q), r: TAU + q }; }
