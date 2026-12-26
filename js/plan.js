// 平面配置：尺寸、樓層模組、固定設備與預設家具。單位：公尺。
// 座標：x 由左到右、z 由臨街（0）到後院（d）。右側 2.4 m 是「服務帶」（樓梯、電梯、衛浴、管道），
// 左側整片是「自由帶」，所以每一層都能互換。
import { ITEMS } from './catalog.js';
import { lay, planOf, roomName, garageEnd } from './rooms.js';

export const FH = 3.4, SLAB = 0.22, TANK = 1.5, STRIP = 2.4, PING = 3.305785;

export const SIZES = {
  s: { label: '精簡', w: 6.8, d: 11.2 },
  m: { label: '剛好', w: 7, d: 13 },
  l: { label: '寬敞', w: 8.4, d: 15 },
};

const r2 = (n) => Math.round(n * 100) / 100;
export function frame(key, plans = {}) { // plans：哪幾層改過隔間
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
export const serverOf = (fr) => ['garage', ...DEFAULT_ORDER].find((f) => planOf(f, fr).L.some((r) => r.u === 'server')) ?? null, hasCar = (fr) => planOf('garage', fr).L[0].u === 'garage'; // 機房在哪一層（沒有就是 null）、一樓是不是車庫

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
export function roomsOf(k, pool, fr) {
  if (k === 'pool') return pool.kind === 'none' ? ROOMS[k].map(([n, ...r]) => [n === '泳池' ? '庭院' : n, ...r]) : ROOMS[k];
  if (fr.plans[k]) return tagsOf(k, fr);
  return k === 'ai' && fr.key === 's' ? ROOMS[k].filter(([n]) => n !== '電力間') : ROOMS[k];
}

// 房間名稱標籤 [文字, 區域, x 比例, z 比例, 次要]。次要：1 只在大畫面標，也不列進樓層清單；2 只是窄畫面不標
export const ROOMS = {
  garage: [['車庫', 'F', 0.36, 0.5], ['玄關', 'N', 0.5, 0.5], ['健身房', 'B', 0.5, 0.55], ['衛浴', 'W', 0.5, 0.5, 1], ['電力間', 'U', 0.5, 0.5, 1]],
  ai: [['工作室', 'F', 0.5, 0.52], ['咖啡角', 'N', 0.5, 0.6], ['伺服器機房', 'B', 0.4, 0.36], ['電力間', 'B', 0.85, 0.85], ['衛浴', 'W', 0.5, 0.5, 1], ['管道間', 'U', 0.5, 0.5, 1]],
  play: [['書房客房', 'F', 0.5, 0.5], ['吧台', 'N', 0.5, 0.6], ['劇院', 'B', 0.42, 0.55], ['衛浴', 'W', 0.5, 0.5, 1], ['管道間', 'U', 0.5, 0.5, 1]],
  bed: [['臥室', 'F', 0.5, 0.34], ['梳妝角', 'N', 0.5, 0.6], ['更衣室', 'H', 0.5, 0.2], ['湯屋', 'B', 0.5, 0.5], ['衛浴', 'W', 0.5, 0.5, 1], ['洗衣間', 'U', 0.5, 0.5, 2]],
  live: [['客廳', 'F', 0.5, 0.6], ['吧台', 'N', 0.5, 0.6], ['餐廳', 'H', 0.4, 0.6], ['廚房', 'B', 0.5, 0.45], ['衛浴', 'W', 0.5, 0.5, 1], ['管道間', 'U', 0.5, 0.5, 1]],
  pool: [['泳池', 'A', 0.4, 0.35], ['日光甲板', 'A', 0.5, 0.86]],
};

// [款式, 區域, x比例, x偏移, z比例, z偏移, 角度, 最小尺寸]
const WET = [['toilet', 'W', 1, -0.38, 0, 0.6, 270], ['basin', 'W', 1, -0.27, 0, 1.6, 270], ['shower', 'W', 0, 0.65, 1, -0.58, 180]];
const FIX = {
  garage: [...WET, ['panel', 'U', 1, -0.16, 0.5, 0, 270]],
  ai: [['toilet', 'W', 1, -0.38, 0, 0.6, 270], ['basin', 'W', 1, -0.27, 0, 1.6, 270]],
  play: [...WET],
  bed: [['toilet', 'W', 1, -0.38, 0, 0.6, 270], ['basin', 'W', 1, -0.27, 0, 1.6, 270], ['washer', 'U', 1, -0.38, 0.5, 0, 270],
    ['tub', 'B', 0.5, 0, 1, -0.75, 180], ['vanity', 'B', 0, 1.02, 0, 0.37, 0], ['shower', 'B', 0, 0.55, 0, 2.15, 90]],
  live: [...WET, ['kitchen', 'B', 0, 1.42, 1, -0.36, 180]],
  pool: [],
};
const LOOSE = {
  garage: [['car', 'F', 0, 0, 0.5, 0.05, 180], ['charger', 'F', 0, 0.12, 0, 1.1, 90], ['toolcab', 'F', 0, 0, 1, -0.3, 180, 'm'],
    ['shoes', 'N', 1, -0.24, 0.5, -0.3, 270], ['stool', 'N', 0, 0.25, 0.5, 0.35, 90, 'm'], ['bike', 'H', 0, 0.92, 1, -0.3, 90],
    ['treadmill', 'B', 0, 2.45, 1, -1.1, 0], ['powerrack', 'B', 0, 0.95, 1, -0.98, 180], ['dumbbell', 'B', 0, 0.36, 0, 0.95, 90], ['mat', 'B', 0.5, 0.1, 0, 1.15, 0], ['plant', 'N', 1, -0.34, 0, 0.33, 0, 'm']],
  ai: [['desk', 'F', 0.5, -0.2, 0, 0.95, 0], ['shelf', 'F', 1, -0.24, 1, -0.95, 270], ['meet', 'F', 0.5, -0.75, 1, -1.5, 0], ['board', 'F', 1, -0.32, 1, -2.75, 270, 'm'],
    ['coffeebar', 'N', 1, -0.32, 0.5, -0.3, 270], ['printer', 'F', 0, 0.36, 0, 2.25, 90], ['plant', 'F', 0, 0.42, 1, -3.1, 0, 'm']],
  play: [['sofabed', 'F', 0, 0.55, 1, -2.2, 90], ['shelf', 'F', 1, -0.24, 1, -0.95, 270], ['piano', 'F', 0.5, 0.75, 0, 0.62, 0], ['armchair', 'F', 0.5, 0.75, 1, -2.75, 285], ['lamp', 'F', 0, 0.35, 1, -0.85, 0], ['rug', 'F', 0.5, -0.1, 1, -2.2, 90], ['arcade', 'F', 0, 0.62, 0, 0.62, 0],
    ['bar', 'N', 1, -0.3, 0.5, -0.3, 270], ['cinema', 'B', 0.5, -0.3, 1, -0.32, 180], ['recliner', 'B', 0.5, -0.86, 0, 1.62, 0], ['recliner', 'B', 0.5, 0.26, 0, 1.62, 0]],
  bed: [['bed', 'F', 0.5, -0.1, 0.72, -1.2, 180], ['plant', 'F', 0, 0.42, 0, 0.42, 0], ['dresser', 'N', 1, -0.5, 0.5, -0.3, 270], ['armchair', 'F', 1, -0.6, 0, 0.7, 315, 'm'],
    ['wardrobe', 'F', 0, 1.16, 0.72, 0.4, 0], ['wardrobe', 'F', 0, 2.77, 0.72, 0.4, 0, 'm'], ['islandCloset', 'F', 0, 1.5, 0.72, 2.0, 0], ['plant', 'B', 0, 0.42, 1, -0.42, 0]],
  live: [['sofa', 'F', 0, 0.58, 1, -1.65, 90], ['rug', 'F', 0.5, -0.1, 1, -1.65, 90], ['coffee', 'F', 0.5, -0.25, 1, -1.65, 90], ['tv', 'F', 1, -0.31, 1, -1.6, 270], ['armchair', 'F', 0.5, -0.5, 0, 0.75, 20, 'm'], ['lamp', 'F', 0, 0.35, 1, -3.3, 0], ['plant', 'F', 0, 0.42, 0, 0.42, 0],
    ['bar', 'N', 1, -0.3, 0.5, -0.3, 270], ['dining', 'H', 0.4, -0.15, 0.62, 0.1, 90], ['island', 'B', 0.5, -0.12, 0.42, 0.1, 180], ['fridge', 'B', 1, -0.53, 1, -0.4, 180]],
  pool: [['lounger', 'A', 0.5, -1.35, 1, -1.35, 180], ['umbrella', 'A', 0.5, -0.6, 1, -1.2, 0], ['lounger', 'A', 0.5, 0.15, 1, -1.35, 180], ['planter', 'A', 1, 0.6, 1, -0.3, 180], ['outsofa', 'N', 0.5, 0, 0, 0.75, 0], ['bbq', 'U', 1, -0.42, 1, -0.95, 270], ['planter', 'N', 1, -0.3, 1, -1, 270, 'm']],
  none: [['hottub', 'A', 0, 1.5, 0, 1.6, 0], ['planter', 'A', 0, 0.32, 0.42, 0, 90], ['planter', 'A', 0, 0.32, 0.58, 0, 90], ['outdining', 'A', 0.5, -0.1, 0.5, 0, 0], ['plant', 'A', 1, -0.5, 0, 0.5, 0]],
};

const LEVELS = { s: 0, m: 1, l: 2 };
function place(list, fr, floor) { // id 跟著清單順序走，房子換大小時同一件家具的 id 不變
  return list.map((i, k) => [i, k]).filter(([i]) => !i[7] || LEVELS[fr.key] >= LEVELS[i[7]]).map(([[t, z, fx, ox, fz, oz, r = 0], k]) => {
    const [x0, z0, x1, z1] = fr.zones[z];
    let x = x0 + (x1 - x0) * fx + ox;
    if (floor === 'garage' && z === 'F' && fx === 0 && ox === 0) x = (fr.f - 1.25) / 2; // 停車位置中
    return { id: floor + k, t, x: r2(x), z: r2(z0 + (z1 - z0) * fz + oz), r };
  });
}
export const defaultItems = (floor, fr, kind) => place(floor === 'pool' && kind === 'none' ? [...LOOSE.pool, ...LOOSE.none] : LOOSE[floor], fr, floor);

// 機房設備依等級增減
export function fixedItems(floor, fr, racks) {
  if (fr.plans[floor]) return gear(floor, fr, racks); const list = place(FIX[floor], fr, floor);
  if (floor === 'ai') {
    const [, z0] = fr.zones.B, room = fr.f, n = Math.min(racks, Math.floor((room - 1.96) / 0.66 + 1e-6)); // 機櫃旁要留 1.2 m 走道
    const x0 = 0.45, z = r2(z0 + 1.85);
    for (let i = 0; i < n; i++) list.push({ t: 'rack', x: r2(x0 + i * 0.66), z, r: 180 });
    list.push({ t: 'crac', x: r2(x0 + n * 0.66), z, r: 180 });
    list.push({ t: 'gas', x: r2(room - 0.28), z: r2(z0 + 1.75), r: 0 });
    list.push({ t: 'ups', x: 0.8, z: r2(fr.d - 0.48), r: 180 }, { t: 'panel', x: r2(room - 0.6), z: r2(fr.d - 0.16), r: 180 });
  }
  return list;
}

// 改過隔間的樓層：只有機房和電力間的設備是固定的，馬桶、廚具那些都能自己搬
function gear(floor, fr, racks) {
  const { L, R } = lay(floor, fr), list = [], S = L.find((r) => r.u === 'server'), P = [...L, ...R].find((r) => r.u === 'power'), add = (t, x, z, r) => list.push({ t, x: r2(x), z: r2(z), r });
  if (S && S.b - S.a > 3.2) { // 一排機櫃站在房間中段，前後和旁邊都走得到
    const { a, b, c } = S, z = c && c[1] < b - 0.3 ? Math.max(a + 1.85, Math.min(c[1] + 0.55, b - 1.45)) : a + 1.85, W = c && c[0] < z + 0.54 && c[1] > z - 0.54 ? S.main[2] : fr.f, n = Math.min(racks, Math.max(1, Math.floor((W - 1.96) / 0.66 + 1e-6)));
    for (let i = 0; i <= n; i++) add(i < n ? 'rack' : 'crac', 0.45 + i * 0.66, z, 180);
    if (c && c[1] < b - 0.6) add('gas', fr.f - 0.28, c[1] + 0.45, 0); else if (c && c[0] > a + 0.6) add('gas', fr.f - 0.28, c[0] - 0.35, 0); else add('gas', S.main[2] - 0.28, S.door?.axis === 'z' && S.door.a < a + 1.2 ? b - 0.3 : a + 0.3, 0);
    if (!P && b - z >= 2.25) { add('ups', 0.8, b - 0.48, 180); add('panel', 2, b - 0.16, 180); }
  }
  if (P) { const [x0, , x1, z1] = P.main, side = P.side === 'R', v = !!P.via; if (S) side ? add('ups', v ? x0 + 0.48 : x1 - 0.48, z1 - 0.73, v ? 90 : 270) : add('ups', x0 + 0.8, z1 - 0.48, 180); add('panel', side && !v ? x0 + 0.55 : x1 - 0.6, z1 - 0.16, 180); }
  return list;
}

// 旋轉後的佔地（四捨五入到 90 度；斜放的取外框）
export function footprint(i) {
  const [w, d] = ITEMS[i.t].s, a = (i.r * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const W = (w * c + d * s) / 2, D = (w * s + d * c) / 2;
  return [i.x - W, i.z - D, i.x + W, i.z + D];
}

// 每層的隔間牆（自由帶內）與服務帶開口
export function partitions(floor, fr) {
  if (fr.plans[floor]) return lay(floor, fr).walls; const { f, nook, stair, lift, bath, d, w, zones } = fr, bz = zones.B[1], small = fr.key === 's', out = [];
  const X = (at, a, b, open = [], o = {}) => out.push({ axis: 'x', at: r2(at), a: r2(a), b: r2(b), open, ...o });
  const Z = (at, a, b, open = [], o = {}) => out.push({ axis: 'z', at: r2(at), a: r2(a), b: r2(b), open, ...o });
  const lobby = floor === 'ai' || floor === 'play', iron = floor === 'ai' ? { color: '#3a4749' } : {}; // 這兩層後半間要關起來，所以留一小段走道通衛浴
  // 服務帶：衛浴與管道間
  const bd = lobby ? lift + 0.12 : lift + 0.35, ud = floor === 'ai' && !small ? bath + 0.5 : bath + 0.15;
  Z(f, lift, bath, [{ a: bd, b: bd + 0.8, kind: 'door', ...(floor === 'play' && { swing: { end: 'a', to: 1 } }) }]);
  const inside = floor === 'play' || floor === 'live'; // 這兩層的管道間從衛浴進出，外側留給螢幕和冰箱
  X(lift, f, w); X(bath, f, w, inside ? [{ a: f + 1.45, b: w - 0.15, kind: 'door' }] : []); Z(f, bath, d, inside ? [] : [{ a: ud, b: ud + 0.75, kind: 'door' }]);
  if (floor === 'garage') {
    const gx = f - 1.25, gz = garageZ(fr);
    Z(gx, 0, gz, [{ a: 0.3, b: gz - 1.1, sill: 0.1, head: 2.5, kind: 'glass' }, { a: gz - 1, b: gz - 0.15, kind: 'door' }]);
    X(gz, 0, gx); X(bz, 0, f, [{ a: 0.3, b: f - 1.3, sill: 0.1, head: 2.5, kind: 'glass' }, { a: f - 1.15, b: f - 0.25, sill: 0, head: 2.4, kind: 'gap' }]);
  } else Z(f, nook, stair, [], floor === 'live' ? {} : { low: 1.1, t: 0.1 }); // 樓梯口旁邊的矮牆；客餐廚做滿，掛電視
  if (lobby) {
    const o = floor === 'play' ? { t: 0.2 } : {}, gap = { a: f - 1.02, b: f - 0.1, sill: 0, head: 2.4, kind: 'gap' };
    X(bz, 0, f, floor === 'ai' ? [{ a: 0.12, b: f - 1.2, sill: 0.08, head: 2.7, kind: 'glass' }, gap] : [gap], o);
    Z(f - 1.1, bz, bz + 1.3, [{ a: bz + 0.2, b: bz + 1.1, kind: 'door', swing: { end: 'b', to: 1 }, ...iron }], o); X(bz + 1.3, f - 1.1, f, [], o);
  }
  if (floor === 'ai' && !small) X(bz + 3.3, 0, f, [{ a: f - 1.05, b: f - 0.15, kind: 'door', ...iron }]);
  if (floor === 'bed') { X(zones.F[3] * 0.72, 0.35, f - 1.25, [], { t: 0.16, low: 1.7 }); X(bz, 0, f, [{ a: 1.9, b: f - 1.22, sill: 0, head: 2.4, kind: 'gap' }]); }
  return out;
}

// 外牆開口。右側貼著地界，只能用看不透的固定玻璃磚；左側離地界滿 1 m（side）才能開窗
export function skin(floor, fr, side = true) {
  if (fr.plans[floor] && !fr.plans[floor].raw) { const k = lay(floor, fr).skin; return { ...k, left: k.left.map((o) => ({ ...o, kind: side ? 'window' : 'block' })) }; }
  const { w, d, f, nook, lift, zones } = fr, bz = zones.B[1];
  const stairWin = { a: nook + 0.5, b: nook + 2.7, sill: 0.9, head: 2.7, kind: 'block' }, bathWin = { a: lift + 1.1, b: lift + 2, sill: 1.6, head: 2.3, kind: 'block' }, left = (...l) => l.map(([a, b, sill = 1.1, head = 2.5]) => ({ a, b, sill, head, kind: side ? 'window' : 'block' }));
  const right = [stairWin, bathWin], nookWin = { a: f + 0.35, b: w - 0.35, sill: 0.45, head: 2.7, kind: 'window' };
  const big = { a: 0.3, b: f - 0.3, sill: 0.02, head: 2.8, kind: 'glass' };
  const base = { front: [big, nookWin], back: [], left: [], right };
  if (floor === 'garage') return { ...base, front: [{ a: 0.12, b: f - 1.32, sill: 0, head: 2.6, kind: 'gap' }, { a: f - 1.1, b: f - 0.15, sill: 0.4, head: 2.6, kind: 'window' }, { a: f + 0.35, b: f + 1.4, sill: 0, head: 2.5, kind: 'door', swing: { end: 'b', to: 1 } }, { a: f + 1.5, b: w - 0.3, sill: 0.2, head: 2.5, kind: 'window' }], back: [{ a: 0.4, b: f - 0.4, sill: 0.02, head: 2.6, kind: 'glass' }], left: left([bz + 1.8, d - 1, 1.2, 2.4]) };
  if (floor === 'ai') return { ...base, back: [{ a: f - 1.5, b: f - 0.6, sill: 2.1, head: 2.7, kind: 'window' }], left: left([1, 2.8]) };
  if (floor === 'play') return { ...base, left: left([0.8, 2.2]) };
  if (floor === 'bed') return { ...base, back: [{ a: 0.4, b: f - 0.4, sill: 0.35, head: 2.7, kind: 'glass' }], left: left([0.8, 1.9]) };
  return { ...base, back: [{ a: f - 0.9, b: f - 0.1, sill: 1.9, head: 2.6, kind: 'window' }], left: left([0.8, 1.9, 1.1, 2.6], [bz + 0.4, bz + 2.8]) };
}

// 地坪材質：[區域或矩形, 種類]
export function finishes(floor, fr) {
  if (fr.plans[floor]) return lay(floor, fr).floors;
  const { f, w, d, nook, stair, lift, zones } = fr, bz = zones.B[1], strip = [f, 0, w, nook], wet = [f, lift, w, d];
  const gz = garageZ(fr);
  if (floor === 'garage') return [[[0, 0, f - 1.25, gz], 'epoxy'], [[f - 1.25, 0, f, bz], 'stone'], [[0, gz, f - 1.25, bz], 'stone'], [[f, 0, w, lift], 'stone'], [[0, bz, f, d], 'rubber'], [wet, 'wet']];
  if (floor === 'ai') return [[[0, 0, f, bz], 'main'], [strip, 'main'], [[0, bz, f, d], 'raised'], [wet, 'wet']];
  if (floor === 'play') return [[[0, 0, f, bz], 'main'], [strip, 'main'], [[0, bz, f, d], 'carpet'], [wet, 'wet']];
  if (floor === 'bed') return [[[0, 0, f, bz], 'main'], [strip, 'main'], [[0, bz, f, d], 'wet'], [wet, 'wet']];
  if (floor === 'live') return [[[0, 0, f, bz], 'main'], [strip, 'main'], [[0, bz, f, d], 'stone'], [wet, 'wet']];
  return [];
}

// 小人會走過去的門。swing：{end 門軸在哪一端, to 往哪一側開}；經過的時候會自己打開
export const doorKey = (axis, at, o) => `${axis}${at}:${r2(o.a)}`;
export const doorsOf = (floor, fr) => (floor === 'pool' ? [] : [...partitions(floor, fr), ...(floor === 'garage' ? [{ axis: 'x', at: -0.09, open: skin(floor, fr).front }] : [])].flatMap((w) => w.open.filter((o) => o.swing).map((o) => ({ key: doorKey(w.axis, w.at, o), axis: w.axis, at: w.at, a: o.a, b: o.b }))));
