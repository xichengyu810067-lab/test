// 平面配置：尺寸、樓層模組、固定設備與預設家具。單位：公尺。
// 座標：x 由左到右、z 由臨街（0）到後院（d）。右側 2.4 m 是「服務帶」（樓梯、電梯、衛浴、管道），
// 左側整片是「自由帶」，所以每一層都能互換。
import { ITEMS, kin } from './catalog.js';
import { lay, planOf, roomName, garageEnd } from './rooms.js';

export const FH = 3.4, SLAB = 0.22, TANK = 1.5, STRIP = 2.4, PING = 3.305785;

export const SIZES = {
  s: { label: '精簡', w: 6.8, d: 11.2 },
  m: { label: '剛好', w: 7, d: 13 },
  l: { label: '寬敞', w: 8.4, d: 15 },
};

const r2 = (n) => Math.round(n * 100) / 100;
export function frame(key, plans = {}) { // plans：每一層怎麼隔
  const { w, d } = SIZES[key], f = r2(w - STRIP), util = r2(0.4 * (d - 7.8)), nook = r2(d - 7.8 - util);
  // 電梯井 1.9 m 見方（淨空 1.6）；衛浴 2.7 m；後半間從 H1 開始，要留得出走到電梯和衛浴的通道
  const stair = r2(nook + 3.2), lift = r2(stair + 1.9), bath = r2(lift + 2.7), F1 = r2(stair - 0.15), H1 = r2(stair + 1.65);
  return {
    key, w, d, f, nook, stair, lift, bath, area: w * d, plans,
    pool: { w: key === 'l' ? 2.4 : 2, maxW: r2(Math.floor((f - 1.6) * 10) / 10), maxL: Math.floor((d - 3.6) * 2) / 2 }, // 右邊留 1.1 m，走得到電梯
    zones: { F: [0, 0, f, F1], H: [0, F1, f, H1], B: [0, H1, f, d], N: [f, 0, w, nook], W: [f, lift, w, bath], U: [f, bath, w, d], A: [0, 0, f, d] },
  };
}
export const frameOf = (D) => frame(D.size, D.plans);
export const hasCar = (fr) => planOf('garage', fr).L[0].u === 'garage'; // 一樓是不是車庫

// 五樓往屋頂的樓梯比別層高 1.5 m：25 階、每階 19.6 × 21 cm，第一段從樓梯間前面 1.06 m 就開始走
export const TOP = { n: 25, go: 0.21, first: 17, front: 1.06, w: 0.82, arrive: 0.83 };
// 車庫後牆：停車位要 5.5 m 深。戶外淋浴：讓開過濾設備
export const garageZ = garageEnd;
export const showerZ = (fr) => r2(Math.max(fr.lift + 1.75, Math.min(fr.d - 2.4, fr.lift + 2.1)));

// 屋頂三種做法。lane 可以調長、寬和水深，jet 是一體成型的逆流池，none 鋪成庭院
export const POOLS = {
  lane: { name: '長泳池' },
  jet: { name: '原地逆流池', w: 2.26, len: 4.57, depth: 1.15 }, // Endless Pools R500 的外殼尺寸
  none: { name: '不要泳池，鋪成庭院' },
};
export const LIMITS = { len: [4, 12, 0.5], w: [2, 4.4, 0.1], depth: [1, 1.2, 0.05], temp: [10, 42, 1], tub: [34, 43, 1] };
export function cleanPool(x) { // 存檔裡的泳池：不認得的就用預設，數字收進做得到的範圍
  const p = x && typeof x === 'object' ? x : {}, num = (k, d) => (typeof p[k] === 'number' && Number.isFinite(p[k]) ? Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], p[k])) : d);
  return { kind: typeof p.kind === 'string' && Object.hasOwn(POOLS, p.kind) ? p.kind : 'lane', len: num('len', 6), depth: num('depth', 1.2), ...(typeof p.w === 'number' && p.w > 0 && { w: num('w', 2) }), ...Object.fromEntries(['temp', 'tub'].filter((k) => Number.isFinite(p[k])).map((k) => [k, Math.round(num(k))])) };
}
export function poolBox(fr, p) {
  if (p.kind === 'none') return null;
  const k = POOLS[p.kind], w = k.w || Math.min(p.w || fr.pool.w, fr.pool.maxW), len = k.len || Math.min(p.len, fr.pool.maxL), x0 = 0.5, z0 = 0.12;
  return { w, len, depth: k.depth || p.depth, x0, x1: r2(x0 + w), z0, z1: r2(z0 + len) };
}

// 樓層模組。order 只管 2F 到 5F；車庫固定在 1F、泳池固定在屋頂。
export const FLOORS = {
  garage: { name: '車庫玄關', short: '車庫', verb: '到家', fixed: true },
  ai: { name: 'AI 機房', short: 'AI 機房', verb: '工作' },
  play: { name: '影音客房', short: '影音', verb: '玩' },
  bed: { name: '主臥', short: '主臥', verb: '睡' },
  live: { name: '客餐廚', short: '客餐廚', verb: '生活' },
  pool: { name: '泳池', short: '泳池', verb: '游泳', fixed: true },
};
export const DEFAULT_ORDER = ['ai', 'play', 'bed', 'live'];

// 屋頂沒有泳池時，名字跟著換成庭院
export const floorName = (k, pool, short) => (k === 'pool' && pool.kind === 'none' ? (short ? '庭院' : '屋頂庭院') : FLOORS[k][short ? 'short' : 'name']);
export const floorTitle = (i, k, pool) => (i === 5 ? (pool.kind === 'none' ? '屋頂庭院' : '屋頂泳池') : `${i + 1}F ${FLOORS[k].name}`);
export const tagsOf = (k, fr) => lay(k, fr).all.filter((r) => r.side !== 'N' || r.u !== 'empty').map((r) => [roomName(r), r.main, 0.5, r.side === 'N' ? 0.4 : 0.5, r.side === 'R' ? 1 : r.b - r.a < 1.5 ? 2 : 0, r.id]); // 照隔間列房間，最後一格是那一間的代號
export const roomsOf = (k, pool, fr) => (k === 'pool' ? [[pool.kind === 'none' ? '庭院' : '泳池', 'A', 0.4, 0.35], ['日光甲板', 'A', 0.5, 0.86]] : tagsOf(k, fr)); // 房間名稱標籤 [文字, 區域, x 比例, z 比例, 次要]。次要：1 只在大畫面標，也不列進樓層清單；2 只是窄畫面不標

export const solarOn = (fr, n = 4) => Array.from({ length: Math.min(n, 4) }, (_, k) => ({ id: `pool-solar${k || ''}`, t: 'solar', x: r2(fr.f + 0.63 + (k % 2) * 1.14), z: r2(fr.nook + 0.79 + (k >> 1) * 1.54), r: 0 })); // 樓梯間屋頂上的四片太陽能板
export const tankOn = (fr) => ({ id: 'pool-tank2', t: 'tank2', x: r2(fr.f + 0.95), z: r2((fr.stair + fr.lift) / 2), r: 0 }); // 水塔放在電梯塔的屋頂上
export function roofItems(fr, kind) { // 屋頂一開始有什麼。id 固定，換大小或換做法的時候認得出是同一件
  const { f, w, d, nook } = fr, m = f / 2, list = [['lounger', m - 1.35, d - 1.35, 180], ['umbrella', m - 0.6, d - 1.2, 0], ['lounger', m + 0.15, d - 1.35, 180], ['planter', f + 0.6, d - 0.3, 180], ['outsofa', (f + w) / 2, 0.75, 0], ['bbq', w - 0.42, d - 0.95, 270], ...(fr.key !== 's' ? [['planter', w - 0.3, nook - 1, 270]] : []), ['outshower', w - 0.6, showerZ(fr), 270]];
  if (kind === 'none') list.push(['hottub', 1.5, 1.6, 0], ['planter', 0.32, d * 0.42, 90], ['planter', 0.32, d * 0.58, 90], ['outdining', m - 0.1, d / 2, 0], ['plant', f - 0.5, 0.5, 0]);
  const n = {}; return list.map(([t, x, z, r]) => ({ id: `pool-${t}${(n[t] = (n[t] || 0) + 1) > 1 ? n[t] : ''}`, t, x: r2(x), z: r2(z), r })).concat(solarOn(fr), tankOn(fr));
}

// 旋轉後的佔地（四捨五入到 90 度；斜放的取外框）
export function footprint(i) {
  const [w, d] = ITEMS[i.t].s, a = (i.r * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const W = (w * c + d * s) / 2, D = (w * s + d * c) / 2;
  return [i.x - W, i.z - D, i.x + W, i.z + D];
}

// 屋頂上面還有兩層：1 是樓梯間的屋頂（太陽能板、水塔），2 是電梯塔的屋頂（水塔），0 就是甲板
export const aloft = (i, fr) => { const tank = kin(i.t) === 'tank'; if (i.t !== 'solar' && !tank) return 0; const [a, b, c, e] = footprint(i); return a > fr.f - 0.12 && b > fr.nook - 0.22 && c < fr.w + 0.12 && e < fr.stair + 0.12 ? 1 : tank && a > fr.f - 0.2 && b > fr.stair - 0.2 && c < fr.f + 2.1 && e < fr.lift + 0.2 ? 2 : 0; };

// 每層的牆、窗、地板，都從隔間算出來（rooms.js）。左側離地界滿 1 公尺（side）才能開窗，不然只能用看不透的玻璃磚
export const partitions = (floor, fr) => lay(floor, fr).walls, finishes = (floor, fr) => lay(floor, fr).floors;
export function skin(floor, fr, side = true) { const k = lay(floor, fr).skin; return { ...k, left: k.left.map((o) => ({ ...o, kind: side ? 'window' : 'block' })) }; }

// 小人會走過去的門。swing：{end 門軸在哪一端, to 往哪一側開}；經過的時候會自己打開。slide：1F 後面的落地窗，拉開就是後院
export const doorKey = (axis, at, o) => `${axis}${at}:${r2(o.a)}`;
export const sashes = (o) => { const n = Math.max(1, Math.round((o.b - o.a) / 1.3)), w = (o.b - o.a) / n; return Array.from({ length: n }, (_, i) => ({ a: o.a + i * w, b: o.a + (i + 1) * w, to: i < n - 1 ? w : -w })); }; // 落地窗分成幾片，每一片往隔壁那片後面推
export const doorsOf = (floor, fr) => { if (floor === 'pool' || floor === 'yard') return []; const sk = skin(floor, fr), first = floor === 'garage', L = [...partitions(floor, fr).map((w) => [w, w.open.filter((o) => o.swing)]), ...(first ? [[{ axis: 'x', at: -0.09 }, sk.front.filter((o) => o.swing)], [{ axis: 'x', at: fr.d + 0.09 }, sk.back.filter((o) => o.slide).flatMap(sashes)]] : [])]; return L.flatMap(([w, l]) => l.map((o) => ({ key: doorKey(w.axis, w.at, o), axis: w.axis, at: w.at, a: o.a, b: o.b }))); };
