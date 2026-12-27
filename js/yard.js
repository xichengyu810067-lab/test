// 院子：前後左右留多寬、鋪什麼地、圍什麼牆、裝什麼門，一開始擺了哪些東西。純計算，單位是公尺。
// 座標跟房子同一套：房子的左前角是原點，前院的 z 是負的，左邊側院的 x 是負的，後院從房子的深度往後算
import { PING, SIZES, frameOf, hasCar, footprint } from './plan.js';
import { ITEMS } from './catalog.js';
import { boilerNow } from './gear.js';

const r2 = (n) => Math.round(n * 100) / 100;
export const YARDS = { s: { n: '小巧', front: 4, rear: 1.6, gap: 0.4 }, m: { n: '剛好', front: 5, rear: 3, gap: 2.4 }, l: { n: '很大', front: 8, rear: 6, gap: 5 } }; // 前院、後院、左邊各留幾公尺
export const REACH = { front: [2, 16, 0.5], rear: [1, 16, 0.2], side: [0.4, 12, 0.2] }; // 自己拉的話，最小、最大、一格多少
export const reach = (D) => { const y = YARDS[D.yard] || YARDS.m, o = D.lot || {}; return { front: o.front ?? y.front, rear: o.rear ?? y.rear, side: o.side ?? y.gap }; };
// 地有多大：房子加上前後院和左邊的側院。side：左邊夠寬，側面才有窗
export function lotFor(D) { const { w: W, d: H } = SIZES[D.size], { front, rear, side } = reach(D), w = r2(W + 0.2 + side), d = r2(front + H + rear); return { w, d, front, rear, gap: side, area: w * d, use: (w * d) / PING, side: side > 0.99 }; }

export const ZONES = { f: '前院', b: '後院', s: '側院' };
export function zonesIn({ w, d }, { front, rear, side }) { const x1 = r2(w + 0.2); return { f: [-side, -front, x1, 0], b: [-side, d, x1, r2(d + rear)], s: [-side, 0, 0, d] }; } // [x0, z0, x1, z1]
export const zonesOf = (D) => zonesIn(SIZES[D.size], reach(D));
export const zoneAt = (D, x, z) => (z < 0 ? 'f' : z > SIZES[D.size].d ? 'b' : x < 0 ? 's' : null);

// 地面：名字、花樣、顏色、多霧。soft：軟的，進門和進車庫的路會另外鋪石板。say：一句話
export const SOIL = {
  grass: { n: '真草皮', k: ['grass', '#7ba75c', 1], soft: 1, say: '每週要割草，羊來了會很開心。' }, turf: { n: '人工草皮', k: ['grass', '#58b45a', 1], soft: 1, say: '永遠綠油油，大太陽的時候會燙腳。' }, slate: { n: '石板', k: ['tile', '#d8d2c5', 0.85], say: '好走好掃，下雨不會踩一腳泥。' },
  pebble: { n: '鵝卵石', k: ['pebble', '#c9c1b2', 0.9], soft: 1, say: '赤腳走等於免費腳底按摩。' }, gravel: { n: '碎石', k: ['gravel', '#b7b3aa', 0.95], soft: 1, say: '踩起來沙沙響，小偷會很困擾。' }, brick: { n: '紅磚', k: ['brick', '#a9583f', 0.9], say: '像阿嬤家的院子。' },
  deck: { n: '木平台', k: ['deck', '#b98a5c', 0.8], say: '光腳走很舒服，記得擦護木油。' }, conc: { n: '水泥地', k: ['noise', '#b9bfbb', 0.9], say: '停車、打球、曬棉被都行。' }, sand: { n: '沙灘', k: ['sand', '#e6d2a4', 1], soft: 1, say: '台中也有自己的墾丁。' },
  soil: { n: '泥土', k: ['noise', '#8b6c4d', 1], soft: 1, say: '先留著，想種什麼再說。' }, grid: { n: '植草磚', k: ['grid', '#c6cac2', 0.95], say: '車可以停，草也長得出來。' }, zen: { n: '枯山水', k: ['zen', '#e7e2d5', 1], soft: 1, say: '貓踩過就要重新耙一次。' }, rubber: { n: '彩色軟墊', k: ['check', '#e08a4f,#5fa8c9', 0.95], say: '跌倒了也不痛，小孩最愛。' },
};
const FLOOR = { f: 'slate', s: 'slate', b: 'grass' }; // 沒挑過的時候
export const soilOf = (D) => ({ ...FLOOR, ...D.ground });

// 圍牆：名字、多厚、一句話
export const FENCE = {
  none: { n: '不圍', t: 0, say: '開放式，跟鄰居打招呼很方便。' }, plaster: { n: '白牆', t: 0.12, say: '乾乾淨淨，很適合投影看電影。' }, brick: { n: '紅磚牆', t: 0.16, say: '老台中的味道。' }, stone: { n: '石頭牆', t: 0.2, say: '像城堡，差一條護城河。' }, iron: { n: '鐵欄杆', t: 0.06, say: '看得出去，狗也看得到外面的狗。' },
  alu: { n: '鋁格柵', t: 0.08, say: '通風又看不太進來。' }, wood: { n: '木柵欄', t: 0.08, say: '美國電影裡送報紙的那種。' }, hedge: { n: '綠籬', t: 0.4, say: '活的圍牆，會自己長高。' }, glass: { n: '玻璃', t: 0.05, say: '花了錢圍，看起來像沒圍。' }, bamboo: { n: '竹籬', t: 0.1, say: '後面好像住著一位高人。' },
};
export const SIDES = { f: '前面', b: '後面', l: '左邊', r: '右邊' }, TALL = [['0.9', '到腰'], ['1.3', '到胸口'], ['2.1', '比人高']];
const WALL = { f: 'none', b: 'plaster', l: 'none', r: 'plaster', h: 1.3 };
export const fenceOf = (D) => ({ ...WALL, ...D.wall });
export const GATES = { none: { n: '不裝門', say: '車和人直接開進來、走進來。' }, slide: { n: '電動橫拉門', say: '按一下遙控器，門自己往旁邊滑。' }, fold: { n: '摺疊門', say: '收起來像手風琴。' }, swing: { n: '雙開鐵門', say: '開門的時候，很像豪門要出場。' }, wood: { n: '日式木門', say: '進門前會想先脫鞋。' }, torii: { n: '鳥居', say: '每天出門都像去參拜。' } };
// 前面那道牆留的口：車庫有車就留車道，大門前面留一條路。[從哪, 到哪, 走車還是走人]
export const openings = (fr) => [...(hasCar(fr) ? [[0.1, r2(fr.f - 1.3), 'car']] : []), [r2(fr.f + 0.25), r2(fr.f + 1.5), 'door']];
// 車庫門到馬路那一條。jams：這件東西擋在中間，兩邊都過不了車
export const wheels = (t) => ITEMS[t].g === '車' || t === 'car' || t === 'carport'; // 車和車棚：可以停在車道上，沒選哪一塊就放前院
export const laneOf = (fr) => (hasCar(fr) ? [0.1, -99, r2(fr.f - 1.3), -0.2] : null), onLane = (fr, i) => { const q = laneOf(fr), g = ITEMS[i.t]; if (!q || g.flat || wheels(i.t)) return false; const a = footprint(i); return a[0] < q[2] && a[2] > q[0] && a[1] < q[3]; }, jams = (fr, i) => { if (!onLane(fr, i)) return false; const q = laneOf(fr), a = footprint(i); return Math.max(a[0] - q[0], q[2] - a[2]) < 2.2; };
// 每一面圍牆實際蓋在哪幾段：[沿 x 還是 z, 位置, 起, 迄, 朝外的方向]。前面不圍的話，左右只圍到房子這邊，前院是開放的
export function runs(fr, R, W) {
  const { w, d } = fr, { front, rear, side } = R, x0 = -side, x1 = r2(w + 0.2), z0 = -front, z1 = r2(d + rear), t = (k) => FENCE[W[k]].t / 2, za = W.f === 'none' ? 0 : z0, out = { f: [], b: [], l: [], r: [] };
  if (W.b !== 'none') out.b.push(['x', z1 - t('b'), x0, x1, 1]); if (W.l !== 'none') out.l.push(['z', x0 + t('l'), za, z1, -1]); if (W.r !== 'none') { if (za < 0) out.r.push(['z', x1 - t('r'), za, 0, 1]); out.r.push(['z', x1 - t('r'), d, z1, 1]); }
  if (W.f !== 'none') { let u = x0; for (const [a, b] of openings(fr)) { if (a - u > 0.05) out.f.push(['x', z0 + t('f'), u, a, -1]); u = b; } if (x1 - u > 0.05) out.f.push(['x', z0 + t('f'), u, x1, -1]); } return out;
}

// 房子外面固定裝著的東西：水表、電表、瓦斯表、熱水器、瓦斯桶。3D 和管子都照這裡的位置，擺東西的時候也要讓開。[哪一種, x, 高, z, 哪一型]
export function outKit(D, fr = frameOf(D)) {
  const { w, d, f } = fr, b = boilerNow(D), heat = b === 'heat', from = D.util?.gas || 'pipe', out = [['water', r2(f + 1.72), -0.13, r2(0.9 - reach(D).front)], ['power', r2(f + 0.1), 1.2, -0.27], ['boiler', r2(w - 0.45), heat ? -0.08 : 0, r2(d + (heat ? 0.4 : 0.32)), b]];
  if (from === 'pipe') out.push(['gas', r2(w - 0.05), 1.1, -0.29]); if (from === 'tank' && ![...D.items.pool, ...D.items.yard].some((i) => i.t === 'gasrack')) out.push(['bottle', r2(w - (heat ? 2.02 : 0.75)), -0.08, r2(d + 0.45)]); return out;
}
const ROOM = { power: [-0.25, -0.12, 0.25, 0.07, '電表', 1.1], gas: [-0.15, -0.12, 0.15, 0.09, '瓦斯表', 1], bottle: [-0.4, -0.25, 0.4, 0.22, '瓦斯桶'], boiler: { gas: [-0.24, -0.12, 0.24, 0.16, '熱水器', 1.1], heat: [-1.12, -0.2, 0.31, 0.42, '熱水器'], elec: [-0.27, -0.12, 0.27, 0.38, '熱水器', 0.65] } }; // 各佔多大：[左, 前, 右, 後, 名字, 離地幾公尺]

// 擺東西的範圍：fit.js 看到 box 就用它，不用房子的四面牆
export function yardFrame(D) { const fr = frameOf(D), { front, rear, side } = reach(D), W = fenceOf(D), t = (k) => (FENCE[W[k]].t ? FENCE[W[k]].t + 0.02 : 0); let bl = null; return { ...fr, yard: 1, box: [r2(t('l') - side), r2(t('f') - front), r2(fr.w + 0.2 - t('r')), r2(fr.d + rear - t('b'))], get bl() { return (bl ??= yardBlocks(D, fr)); } }; } // bl：不能放東西的地方，用到才算
export const frameFor = (D, f) => (f === 'yard' ? yardFrame(D) : frameOf(D));
const cold = (D, f) => D.items[f].some((i) => ITEMS[i.t].cool); // 這一層後面掛了室外機
// 院子裡不能放東西的地方：[範圍, 說明, 不是實心的, 高過幾公尺才會碰到]
export function yardBlocks(D, fr = frameOf(D)) {
  const { w, d, f } = fr, { front } = reach(D), W = fenceOf(D), out = [[[-0.2, -0.2, w + 0.22, d + 0.2], '房子'], [[f + 0.35, -front, f + 1.4, -0.2], '擋到進門的路', 1]]; if (hasCar(fr)) out.push([[0.2, -0.7, f - 1.4, -0.2], '擋到車庫門', 1]);
  if (hasCar(fr) && (W.f !== 'none' || (D.gate && D.gate !== 'none'))) out.push([[0.1, -front, f - 1.3, 0.6 - front], '擋到車道的門', 1]); if (W.f !== 'none' || (D.gate && D.gate !== 'none')) for (const [a, b] of openings(fr)) for (const x of [a - 0.22, b]) out.push([[x, -front, x + 0.22, 0.24 - front], '門柱']);
  out.push([[0, -1.45, f, -0.2], '陽台', 0, 3.1], [[f + 0.2, -1.2, f + 1.7, -0.2], '雨遮', 0, 2.55]); if (cold(D, 'garage')) out.push([[0, d + 0.2, f, d + 1.3], '冷氣室外機']); if (cold(D, D.order[0])) out.push([[0, d + 0.2, f, d + 1.3], '二樓的室外機', 0, 3.1]);
  for (const [k, x, , z, b] of outKit(D, fr)) { const q = b ? ROOM[k][b] : ROOM[k]; if (q) out.push([[r2(x + q[0]), r2(z + q[1]), r2(x + q[2]), r2(z + q[3])], q[4], 0, q[5] || 0]); } return out;
}

// 一開始的院子：後牆前一排花台、右邊一排花台、信箱、兩棵樹。id 是固定的位子（後牆第幾座、第幾棵樹），換大小的時候認得出是同一件
export function yardItems(fr, R) {
  const { w, d, f } = fr, { front, rear } = R, z1 = d + rear, list = [], put = (at, t, x, z, r) => list.push({ id: `yard-${at}`, t, x: r2(x), z: r2(z), r }), row = Math.floor((w - 0.3) / 1.6), col = Math.max(0, Math.floor((front - 1.3) / 1.6)); for (let i = 0; i < row; i++) put(`back${i + 1}`, 'planter', w / 2 + (i - (row - 1) / 2) * 1.6, z1 - 0.37, 180);
  for (let i = 0; i < col; i++) put(`side${i + 1}`, 'planter', w - 0.17, -front + 1.35 + i * 1.6, 270); put('mail', 'mailbox', f + 1.72, -front + 0.45, 180);
  const trees = rear >= 4.6 ? [['shade', 1.2, d + 2.9], ['shade', w - 1.06, d + 2.8]] : rear >= 2.9 ? [['frangi', 1.2, d + 1.25], ['frangi', w - 1.75, d + 1.25]] : []; trees.forEach(([t, x, z], i) => put(`tree${i + 1}`, t, x, z, 0)); return list;
}
// 院子或房子換大小：前院的照前院縮放，側院照側院，後院照後院。a、b：{ w, d, f, front, rear, side }
export const shiftYard = (a, b) => (i) => ({ x: i.x < 0 ? (i.x / a.side) * b.side : i.x <= a.f ? (i.x / a.f) * b.f : b.f + i.x - a.f, z: i.z < 0 ? (i.z / a.front) * b.front : i.z <= a.d ? (i.z / a.d) * b.d : b.d + ((i.z - a.d) / a.rear) * b.rear });

// 量院子：每一塊幾坪、每一面圍牆幾公尺
export function yardSize(D, fr = frameOf(D)) {
  const Z = zonesOf(D), W = fenceOf(D), G = soilOf(D), area = Object.fromEntries(Object.entries(Z).map(([k, [a, b, c, e]]) => [k, ((c - a) * (e - b)) / PING])), long = Object.fromEntries(Object.entries(runs(fr, reach(D), W)).map(([k, l]) => [k, l.reduce((n, [, , a, b]) => n + b - a, 0)])); return { area, long, W, G };
}

// 存檔：只留認得的，跟一開始一樣的就不記
const near = (a, b) => Math.abs(a - b) < 0.001, obj = (x) => (x && typeof x === 'object' ? x : {}), own = (t, v) => typeof v === 'string' && Object.hasOwn(t, v);
export function cleanYard(x) {
  const y = YARDS[own(YARDS, x.yard) ? x.yard : 'm'], base = { front: y.front, rear: y.rear, side: y.gap }, lot = {}, ground = {}, wall = {}; for (const [k, [lo, hi]] of Object.entries(REACH)) { const v = obj(x.lot)[k]; if (typeof v === 'number' && Number.isFinite(v)) { const q = r2(Math.min(hi, Math.max(lo, v))); if (!near(q, base[k])) lot[k] = q; } }
  for (const k of Object.keys(ZONES)) if (own(SOIL, obj(x.ground)[k]) && x.ground[k] !== FLOOR[k]) ground[k] = x.ground[k]; for (const k of Object.keys(SIDES)) if (own(FENCE, obj(x.wall)[k]) && x.wall[k] !== WALL[k]) wall[k] = x.wall[k];
  const high = obj(x.wall).h, h = typeof high === 'number' && TALL.map(([v]) => +v).find((v) => near(v, high)); if (h && h !== WALL.h) wall.h = h; return { lot, ground, wall, gate: own(GATES, x.gate) ? x.gate : 'none' };
}
