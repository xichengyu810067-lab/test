// 量尺寸：每一間的地板、牆、隔間、門窗各有多少，從 3D 用的同一份格局算出來，估價時拿來乘單價。純計算。
import { PING, FH, hasCar, poolBox } from './plan.js';
import { lay, spotsOf, areaIn, USES } from './rooms.js';
import { FLOOR_LIST } from './replan.js';
import { GROUND, COVER, nameOf } from './paint.js';
import { STYLES } from './styles.js';

const HI = 3.1, near = (a, b) => Math.abs(a - b) < 0.03, sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0), holes = (list, t) => sum(list || [], (o) => (t > o.a && t < o.b ? (o.head ?? 2.1) - (o.sill ?? 0) : 0)); // HI：室內牆高
// 花樣換成材料：同一種花樣、不同顏色，價錢算一樣
const FLOOR = { wood: 'wood', herring: 'herring', tatami: 'tatami', terrazzo: 'terrazzo', flower: 'flower', marble: 'marble', hex: 'hex', check: 'check', tile: 'tile', mosaic: 'mosaic', noise: 'cement', pile: 'carpet', grass: 'grass', lava: 'epoxy' };
const WALL = { brick: 'brick', conc: 'conc', plank: 'plank', rock: 'rock', subway: 'subway', scale: 'scale', stripe: 'paper', dot: 'paper', star: 'mural', jungle: 'mural' }, OUT = { brick: 'brick', ding: 'ding', conc: 'conc', plank: 'plank', rock: 'rock', subway: 'tile', scale: 'tile', star: 'mural' };
export const WET = ['bath', 'spa', 'sauna'], LOUD = ['ktv', 'cinema', 'music'], ROUGH = ['empty', 'pipe', 'garage', 'power']; // WET：磁磚和防水另外算一筆。LOUD：要做隔音。ROUGH：不用裝潢

const WARM = [...ROUGH, 'server', 'storage', 'closet', 'bath'];
export function cools(lo) { if (lo.raw) return []; const open = {}; for (const r of spotsOf(lo)) { const a = areaIn(r) / PING; if (a > 0.05 && r.side === 'L' && !WARM.includes(r.id === 'hall' ? 'hall' : r.u)) open[r.sp] = (open[r.sp] || 0) + a; } return Object.values(open); } // 一個不隔開的空間裝一台冷氣，各幾坪

// 冷氣要幾台，用電和估價都看這裡：電風扇一個空間一台；藏在天花板的大約十坪一台；壁掛的，小房間一台小的，大空間照坪數多裝
export const acsOf = (cool, kind) => (kind === 'fan' ? { fan: cool.length } : kind === 'duct' ? { duct: sum(cool, (a) => Math.max(1, Math.round(a / 10))) } : { s: cool.filter((a) => a < 9).length, l: sum(cool.filter((a) => a >= 9), (a) => Math.max(1, Math.round(a / 15))) });
export const drapesOf = (lo, side) => (lo.raw ? 0 : sum([...lo.skin.front, ...lo.skin.back, ...(side ? lo.skin.left : [])].filter((o) => o.kind !== 'gap' && o.kind !== 'door' && o.b - o.a > 0.6), (o) => Math.max(0.5, (o.b - o.a) / 2.4))); // 一層要掛幾窗的窗簾，兩公尺四算一窗

const base = { rubber: ['rubber', '橡膠地墊'], epoxy: ['plain', '環氧地坪'], raised: ['plain', '環氧地坪'], carpet: ['carpet', '地毯'] }, plainName = { wood: '木地板', tile: '石紋磚', cement: '水泥地', mosaic: '馬賽克' };
function floorOf(D, f, r) { // 這一間鋪什麼：自己挑的、整棟統一的，都沒有就看風格
  const k = r.id === 'hall' ? (f === 'garage' ? 'stone' : 'main') : f === 'garage' && r.u === 'empty' ? 'stone' : USES[r.u].fl, own = D.paint[f]?.[r.id]?.f || (k === 'main' ? D.deco.main : k === 'wet' ? D.deco.wet : ''); if (own) return [FLOOR[GROUND[own][1]], nameOf(own)]; if (base[k]) return base[k];
  const S = STYLES[D.style], m = FLOOR[(k === 'main' ? S.main : k === 'wet' ? S.wet : S.stoneFloor)[0]]; return [m, plainName[m]];
}
const wallOf = (D, f, r) => { const v = D.paint[f]?.[r.id]?.w || D.deco.wall, c = COVER[v]; return c ? [WALL[c[1]], nameOf(v)] : ['paint', v ? `${nameOf(v)}油漆` : '油漆']; };

// 沿著房間走一圈，有牆的地方才算，扣掉門窗。單位平方公尺
function faces(lo, fr, r, side) {
  const st = 0.1, by = { x: lo.walls.filter((w) => w.axis === 'x'), z: lo.walls.filter((w) => w.axis === 'z') }, outer = (axis, at) => (axis === 'z' ? (near(at, 0) ? (side ? lo.skin.left : []) : near(at, fr.w) ? lo.skin.right : null) : near(at, 0) ? lo.skin.front : near(at, fr.d) ? lo.skin.back : null); let m2 = 0;
  const walk = (axis, at, a, b) => { const o = outer(axis, at), l = by[axis].filter((w) => near(w.at, at)); if (!o && !l.length) return; for (let t = a + st / 2; t < b; t += st) { const w = o ? null : l.find((q) => t > q.a && t < q.b); if (o || w) m2 += st * Math.max(0, (w?.low || HI) - holes(o || w.open, t)); } };
  for (const [x0, z0, x1, z1] of r.cells) { walk('z', x0, z0, z1); walk('z', x1, z0, z1); walk('x', z0, x0, x1); walk('x', z1, x0, x1); } return m2;
}

export function measure(D, C) {
  const { fr } = C, side = C.lot.side, floors = FLOOR_LIST.map((f) => {
    const lo = lay(f, fr), bare = lo.raw, rooms = spotsOf(lo).map((r) => ({ id: r.id, u: r.id === 'hall' ? 'hall' : r.u, n: r.n, a: areaIn(r) / PING, m2: faces(lo, fr, r, side), floor: floorOf(D, f, r), wall: wallOf(D, f, r), sp: r.sp, L: r.side === 'L', door: !!r.door, own: D.paint[f]?.[r.id] })).filter((r) => r.a > 0.05), part = { glass: 0, light: 0, low: 0 };
    for (const w of lo.walls) if (w.axis === 'z' ? !near(w.at, fr.f) : w.a < fr.f - 0.03) part[w.low ? 'low' : (w.open || []).some((o) => o.kind === 'glass') ? 'glass' : 'light'] += w.b - w.a; // 樓梯和電梯旁邊的牆是結構，算在蓋房子裡
    const S = lo.skin, all = [...S.front, ...S.back, ...(side ? S.left : []), ...S.right].filter((o) => o.kind !== 'gap' && o.kind !== 'door'), glass = sum(all, (o) => (o.b - o.a) * (o.head - o.sill));
    return { f, bare, rooms, part, glass, gap: sum([...S.front].filter((o) => o.kind === 'gap'), (o) => (o.b - o.a) * (o.head - o.sill)), drapes: drapesOf(lo, side), cool: cools(lo), panes: sum(all.filter((o) => o.kind !== 'block'), (o) => (o.b - o.a) * (o.head - o.sill)), doors: rooms.filter((r) => r.door && r.u !== 'pipe').length };
  });
  const head = 2.4 * (fr.lift - fr.nook), built = (fr.area * 5 + 4 * fr.f * 1.43 + head) / PING, tall = 5 * FH + 1.1, glass = sum(floors, (q) => q.glass + q.gap), out = (2 * (fr.w + fr.d) * tall + 2 * (2.4 + fr.lift - fr.nook) * 2.6 - glass) / PING, clad = COVER[D.deco.facade], pool = poolBox(fr, D.pool); // built：五層加陽台和屋頂的樓梯間
  return {
    floors, built, glass, panes: sum(floors, (q) => q.panes), out, face: clad ? [OUT[clad[1]], nameOf(D.deco.facade)] : ['paint', D.deco.facade ? `${nameOf(D.deco.facade)}塗料` : '塗料'], yard: Math.max(0, (C.lot.w * C.lot.d - fr.area) / PING), roof: (fr.area - head - (pool ? pool.w * pool.len : 0)) / PING, gate: hasCar(fr) ? (fr.f - 1.44) / 3 : 0, // gate：車庫門是三公尺寬的幾倍
    beam: !pool ? 0 : D.pool.kind === 'jet' ? 8.5 : C.pool.m3 + 1.05 * pool.w * pool.len + 0.65 * 2 * (pool.w + pool.len), flights: floors.reduce((n, q, i) => n + (!q.bare || !(floors[i + 1]?.bare ?? true) ? 1 : 0), 0), // beam：滿水的泳池幾噸。flights：幾段樓梯要裝修
  };
}
