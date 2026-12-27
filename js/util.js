// 水、電、瓦斯：從哪裡接進來、存多少、接到哪幾個地方、管子怎麼走。純計算，不算錢，單位是公尺、噸、公升。
import { ITEMS } from './catalog.js';
import { FH, TANK, frameOf, aloft } from './plan.js';
import { FLOOR_LIST } from './replan.js';
import { lay } from './rooms.js';
import { gearNow, boilerNow } from './gear.js';
import { reach, soilOf, yardSize, outKit } from './yard.js';

export const TINT = { water: '#2b93e6', gas: '#f0bb1f', power: '#ff7a30' }; // 管子的顏色
export const GAS = { pipe: { n: '天然氣', say: '從馬路底下接進來，洗澡洗到一半也不會斷。' }, tank: { n: '桶裝瓦斯', say: '瓦斯行會送來，記得先備一桶。' }, none: { n: '不裝瓦斯', say: '煮飯、洗澡都用電，少一種管子。' } };
export const FEED = { single: { n: '單相 220 伏特', max: 33, say: '一般人家用的就是這種。' }, three: { n: '三相 380 伏特', max: 499, say: '小工廠的等級，機器開一整排也沒問題。' }, high: { n: '高壓電', max: 5000, say: '跟電影院、工廠一樣，要有自己的受電箱。' } }; // max：最多撐得住幾千瓦
export const CIST = [0, 3, 5, 10, 20], BACK = { all: '整棟照常', rack: '只顧機房', home: '只顧家裡' };
// 每天的習慣：[最少, 最多, 一格, 一開始]
export const HABIT = { people: [1, 12, 1, 4], busy: [10, 100, 5, 70], cool: [0, 24, 1, 8], km: [0, 5000, 100, 1200], soak: [0, 14, 1, 3] };
const BASE = { gas: 'pipe', feed: 'auto', cist: 0, boost: 0, back: 'all' }, TAP = { stove: 1, dry: 0, bbq: 0, fire: 0, pool: 0 };
export const utilNow = (D) => ({ ...BASE, ...D.util, tap: { ...TAP, ...D.util?.tap } }), habitNow = (D) => ({ ...Object.fromEntries(Object.entries(HABIT).map(([k, v]) => [k, v[3]])), ...D.habit });
export { boilerNow };
const own = (t, v) => typeof v === 'string' && Object.hasOwn(t, v), obj = (x) => (x && typeof x === 'object' ? x : {});
// 存檔：只記跟一開始不一樣的
export function cleanUtil(x) {
  const u = obj(x), out = {}, tap = {}; if (own(GAS, u.gas) && u.gas !== BASE.gas) out.gas = u.gas; if (own(FEED, u.feed)) out.feed = u.feed; if (CIST.includes(u.cist) && u.cist) out.cist = u.cist; if (u.boost === 1) out.boost = 1; if (own(BACK, u.back) && u.back !== BASE.back) out.back = u.back;
  for (const k of Object.keys(TAP)) { const v = obj(u.tap)[k]; if ((v === 0 || v === 1) && v !== TAP[k]) tap[k] = v; } if (Object.keys(tap).length) out.tap = tap; return out;
}
export function cleanHabit(x) { const out = {}; for (const [k, [lo, hi, , d]] of Object.entries(HABIT)) { const v = obj(x)[k]; if (typeof v === 'number' && Number.isFinite(v)) { const n = Math.min(hi, Math.max(lo, Math.round(v))); if (n !== d) out[k] = n; } } return out; }

const LV = (D) => ['garage', ...D.order], OUT = ['pool', 'yard'];
const find = (D, types) => [...LV(D), ...OUT].flatMap((f, i) => D.items[f].filter((q) => types.includes(q.t)).map((q) => ({ f, i, x: q.x, z: q.z, q }))); // i：第幾層，5 是屋頂，6 是院子
// ---------- 瓦斯 ----------
const PLUG = { stove: ['kitchen', 'minikitchen'], dry: ['laundry', 'washer'], bbq: ['bbq'], fire: ['firepit'] };
export const TAPS = { stove: ['廚房爐台', '開火的，不是插電的。'], heat: ['熱水器', '一開水就熱，很多人一起洗也夠。'], dry: ['乾衣機', '曬衣服的時間拿來睡覺。'], bbq: ['戶外廚房', '烤肉不用再搬瓦斯罐。'], fire: ['火盆', '一轉就點著，不用撿柴。'], pool: ['泳池鍋爐', '水冷的時候，一個下午就燒熱。'] };
export const BURN = 60; // 泳池鍋爐燒得出幾千瓦的熱
export function taps(D) { // 哪些地方可以接瓦斯、現在有沒有接。at：東西在哪裡
  const u = utilNow(D), wet = D.pool.kind !== 'none'; return Object.keys(TAPS).map((id) => { const at = PLUG[id] ? find(D, PLUG[id]) : id === 'heat' ? [{ i: 0 }] : wet ? [{ i: 5 }] : []; return { id, n: TAPS[id][0], say: TAPS[id][1], at, on: u.gas !== 'none' && at.length > 0 && (id === 'heat' ? boilerNow(D) === 'gas' : !!u.tap[id]) }; });
}
export const lit = (D, id) => taps(D).find((t) => t.id === id).on, burner = (D) => (D.pool.kind !== 'none' && utilNow(D).gas !== 'none' && utilNow(D).tap.pool ? BURN : 0);

// ---------- 水 ----------
const SUM = (l, f) => l.reduce((n, x) => n + f(x), 0), THIRST = { grass: 4, turf: 0.3, soil: 2 }; // 一平方公尺的地一天要澆幾公升
export function waterOf(D, C) {
  const u = utilNow(D), h = habitNow(D), g = gearNow(D), tons = (f, k = 'ton') => SUM(D.items[f], (i) => ITEMS[i.t][k] || 0), fr = frameOf(D), size = yardSize(D, fr), soil = soilOf(D), green = SUM([...D.items.yard, ...D.items.pool], (i) => (ITEMS[i.t].g === '花和樹' ? 6 : 0)) + SUM(Object.entries(size.area), ([k, a]) => a * 3.306 * (THIRST[soil[k]] || 0));
  const man = h.people * 250, soak = find(D, ['tub', 'outtub']).length ? (h.soak * 200) / 7 : 0, pool = C.pool.area * 6 + (find(D, ['hottub']).length ? 25 : 0) + find(D, ['koi', 'fountain', 'rockery']).length * 12, flush = h.people * 60, sky = g.rain ? ((fr.area * 1.75 * 0.8) / 365) * 1000 : 0, free = Math.min(sky, green + flush), use = man + soak + green + pool, save = Math.max(1, man * 0.7 + green * 0.2) / 0.95; // soak：泡澡，一缸兩百公升。sky：屋頂一天平均接得到幾公升雨
  const roof = tons('pool'), yard = tons('yard'), have = (tons('pool', 'hold') + tons('yard', 'hold')) / 1000 + u.cist, tanks = D.items.pool.filter((i) => ITEMS[i.t].ton), high = Math.max(-1, ...tanks.map((i) => aloft(i, fr))), wash = ['garage', ...D.order].reduce((n, f, k) => (D.items[f].some((i) => i.t === 'shower' || i.t === 'tub') ? k : n), -1), head = high < 0 || wash < 0 ? 0 : [2.9, 5.8, 7.7][high] + 0.5 + (4 - wash) * FH; // wash：最高的浴室在第幾層。head：水塔的水面比那支蓮蓬頭高幾公尺
  return { people: h.people, man, soak, green, pool, free, use, city: Math.max(0, use - free), roof, yard, cist: u.cist, have, days: use ? (have * 1000) / save : Infinity, head, wash, boost: !!u.boost, month: (Math.max(0, use - free) * 30) / 1000, save }; // have：真的裝得下幾噸，水塔寫的噸數是叫法，裝到的會少一點。save：停水的時候大家省著用，一天幾公升
}

// ---------- 管子怎麼走 ----------
// 每一種管子是一串折線 [[x, y, z], …]，水從頭流到尾。3D 照著畫，估價照著量
const CBOX = { 3: [1.6, 1.4, 1.4], 5: [2, 1.8, 1.5], 10: [2.8, 2.4, 1.6], 20: [4, 3.2, 1.7] }, WET = ['bath', 'spa', 'sauna', 'laundry', 'kitchen', 'bar'];
export const RISE = [TANK, TANK + 2.91, TANK + 4.81]; // 甲板、樓梯間屋頂、電梯塔屋頂，離屋頂樓板多高
export function routes(D, C) {
  const fr = frameOf(D), { f, w, d, stair, lift, nook } = fr, R = reach(D), u = utilNow(D), z0 = -R.front, low = -0.45, base = 5 * FH, top = base + TANK, sx = f + 2.15, sz = (stair + lift) / 2, ceil = (i) => i * FH + 2.9, gx = w + 0.1, gz = lift + 0.4, water = [], gas = [], power = [], kit = [], tags = [], names = LV(D), out = Object.fromEntries(outKit(D, fr).map((k) => [k[0], k])); // kit：藏在地底下、牆裡面，平常看不到的
  // 水：馬路 → 水表 → 蓄水池 → 抽上水塔 → 再往下流到每一間
  const [, mx, , mz] = out.water, up = sz - 0.6, down = sz - 0.25, box = CBOX[u.cist], cz = Math.min(2.6, nook - 0.2), roofT = D.items.pool.filter((i) => ITEMS[i.t].ton), yardT = D.items.yard.filter((i) => ITEMS[i.t].ton); tags.push(['水表', mx, 0.5, mz, 'water']);
  if (box) { water.push([[mx, low, z0 - 1.6], [mx, low, cz], [f / 2 + box[0] / 2, low, cz]], [[f / 2, low, cz + box[1] / 2], [f / 2, low, up], [sx, low, up]]); kit.push(['cist', f / 2, -0.3 - box[2], cz, box]); tags.push([`${u.cist} 噸蓄水池`, f / 2, -0.6, cz, 'water']); } else water.push([[mx, low, z0 - 1.6], [mx, low, up], [sx, low, up]]); kit.push(['pump', sx, 0, up]);
  for (const i of yardT) water.push([[mx, low, mz], [i.x, low, mz], [i.x, low, i.z], [i.x, 0.3, i.z]]);
  const rise = (i) => base + RISE[aloft(i, fr)]; if (roofT.length) { const h = Math.max(...roofT.map((i) => rise(i) + ITEMS[i.t].s[2] * 0.9)); water.push([[sx, low, up], [sx, h, up]]); for (const i of roofT) { const y = rise(i) + ITEMS[i.t].s[2] * 0.9; water.push([[sx, y, up], [i.x, y, up], [i.x, y, i.z]], [[i.x, rise(i) + 0.15, i.z], [i.x, rise(i) + 0.15, down], [sx, rise(i) + 0.15, down], [sx, ceil(0), down]]); } tags.push(['水塔', roofT[0].x, rise(roofT[0]) + ITEMS[roofT[0].t].s[2] + 0.3, roofT[0].z, 'water']); } else water.push([[sx, low, up], [sx, ceil(4), up]]);
  names.forEach((k, i) => { for (const r of lay(k, fr).all) if (WET.includes(r.u) || (r.side === 'R' && r.u === 'bath')) { const [a, b, c, e] = r.main || r.cells[0], x = (a + c) / 2, z = (b + e) / 2; water.push([[sx, ceil(i), down], [sx, ceil(i), z], ...(Math.abs(x - sx) > 0.3 ? [[x, ceil(i), z]] : []), [x, i * FH + 1, z]].filter((p, n, l) => !n || p.some((v, m) => Math.abs(v - l[n - 1][m]) > 0.01))); } });
  // 瓦斯：馬路或鋼瓶櫃 → 沿著右邊的外牆往上 → 每一層從牆外接進去
  const on = taps(D).filter((t) => t.on), rack = [...D.items.yard.map((i) => [i, 0]), ...D.items.pool.map((i) => [i, top])].find(([i]) => i.t === 'gasrack');
  if (on.length) {
    const far = Math.max(...on.flatMap((t) => t.at.map((p) => (p.i === 5 ? top + 0.15 : p.i === 6 ? 1.6 : ceil(p.i) - 0.15)))); let y0 = 1.3;
    if (u.gas === 'pipe') { const [, x, , z] = out.gas; gas.push([[x, low, z0 - 1.6], [x, low, z], [x, 1.3, z], [gx, 1.3, z], [gx, 1.3, gz]]); tags.push(['瓦斯表', x, 1.75, z, 'gas']); } else { const [x, y, z] = rack ? [rack[0].x, rack[1] + 1.2, rack[0].z] : [out.bottle[1], 1.05, out.bottle[3]]; gas.push([[x, y, z], [gx, y, z], [gx, y, gz], [gx, 1.3, gz]]); tags.push(['桶裝瓦斯', x, y + 0.6, z, 'gas']); y0 = 1.3; }
    if (far > y0) gas.push([[gx, y0, gz], [gx, far, gz]]);
    for (const t of on) for (const p of t.at) { if (t.id === 'heat') gas.push([[gx, 1.3, gz], [gx, 1.3, d + 0.3], [w - 0.45, 1.3, d + 0.3]]); else if (t.id === 'pool') gas.push([[gx, top + 0.15, gz], [(f + w) / 2, top + 0.15, gz], [(f + w) / 2, top + 0.15, lift + 0.75]]); else { const y = p.i === 5 ? top + 0.15 : p.i === 6 ? low : ceil(p.i) - 0.15, end = p.i === 5 ? top + 0.8 : p.i === 6 ? 0.4 : p.i * FH + 0.95; gas.push(p.i === 6 ? [[gx, 1.3, gz], [gx, low, gz], [p.x, low, gz], [p.x, low, p.z], [p.x, end, p.z]] : [[gx, y, gz], [p.x, y, gz], [p.x, y, p.z], [p.x, end, p.z]]); } }
  }
  // 電：馬路 → 電表 → 管道間 → 每一層；發電機和太陽能板也接進同一個管道間
  const ez = sz + 0.4, hv = D.items.yard.find((i) => i.t === 'hvbox'), ex = out.power[1]; tags.push(['電表', ex, 1.9, -0.2, 'power']); power.push(...(hv ? [[[hv.x, low, z0 - 1.6], [hv.x, low, hv.z]], [[hv.x, low, hv.z], [ex, low, hv.z], [ex, low, -0.2], [ex, 1.5, -0.2]]] : [[[ex, low, z0 - 1.6], [ex, low, -0.2], [ex, 1.5, -0.2]]]), [[ex, 1.5, -0.2], [ex, ceil(0) + 0.1, -0.2], [ex, ceil(0) + 0.1, nook - 0.3], [sx, ceil(0) + 0.1, nook - 0.3], [sx, ceil(0) + 0.1, ez]], [[sx, ceil(0) + 0.1, ez], [sx, top + 0.3, ez]]);
  names.forEach((k, i) => { const l = D.items[k].filter((q) => ITEMS[q.t].kw != null), y = ceil(i) + 0.1; if (!l.length) return power.push([[sx, y, ez], [f - 0.6, y, ez]]); const x = SUM(l, (q) => q.x) / l.length, z = SUM(l, (q) => q.z) / l.length; power.push([[sx, y, ez], [x, y, ez], [x, y, z], [x, i * FH + 2.15, z]]); });
  for (const q of D.items.garage) if (q.t === 'charger') power.push([[sx, ceil(0) + 0.1, ez], [q.x, ceil(0) + 0.1, ez], [q.x, ceil(0) + 0.1, q.z], [q.x, 1.3, q.z]]);
  for (const i of D.items.pool) if (ITEMS[i.t].gen) power.push([[i.x, top + 0.3, i.z], [i.x, top + 0.3, ez], [sx, top + 0.3, ez]]); for (const i of D.items.yard) if (ITEMS[i.t].gen) power.push([[i.x, low, i.z], [i.x, low, -0.2], [ex, low, -0.2]]);
  const sun = D.items.pool.filter((i) => ITEMS[i.t].pv); if (sun.length) { const x = SUM(sun, (i) => i.x) / sun.length, z = SUM(sun, (i) => i.z) / sun.length, y = base + RISE[aloft(sun[0], fr)] + 0.3; power.push([[x, y, z], [x, y, ez], [sx, y, ez], [sx, top + 0.3, ez]]); }
  const lawn = D.items.yard.filter((i) => ITEMS[i.t].pv).sort((a, b) => b.z - a.z || a.x - b.x); lawn.forEach((i, n) => { const o = lawn[n + 1]; power.push([[i.x, 0.35, i.z], [i.x, low, i.z], ...(o ? [[i.x, low, o.z], [o.x, low, o.z]] : [[i.x, low, -0.2], [ex, low, -0.2]])]); }); // 院子的太陽能板一片接一片，最後走地底下接回電表
  tags.push(['管道間', sx, base * 0.45, sz, 'water power']); const g1 = [...D.items.pool.map((i) => [i, top]), ...D.items.yard.map((i) => [i, 0])].find(([i]) => ITEMS[i.t].gen); if (g1) tags.push(['發電機', g1[0].x, g1[1] + ITEMS[g1[0].t].s[2] + 0.4, g1[0].z, 'power']); if (hv) tags.push(['受電箱', hv.x, 2.7, hv.z, 'power']); const long = (l) => SUM(l, (p) => p.slice(1).reduce((n, q, k) => n + Math.abs(q[0] - p[k][0]) + Math.abs(q[1] - p[k][1]) + Math.abs(q[2] - p[k][2]), 0));
  return { water, gas, power, kit, tags, m: { water: long(water), gas: long(gas), power: long(power) }, floors: names.length };
}
export const roomsWet = (D, fr = frameOf(D)) => FLOOR_LIST.flatMap((k) => lay(k, fr).all.filter((r) => WET.includes(r.u))).length;
