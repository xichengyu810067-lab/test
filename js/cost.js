// 模擬花費：抓個大概，讓每個選擇看得出差別就好。單位都是萬元。
import { PING, DEFAULT_ORDER, frame, frameOf, serverOf, hasCar, fixedItems, poolBox, garageZ } from './plan.js';
import { ITEMS } from './catalog.js';

export const A = {
  start: { area: 'z14', rc: 20 },
  areas: [ // 每坪單價大概落在 lo 到 hi，mid 是中間值。zones 決定那裡的地長什麼樣子，第一個最常見
    { id: 'z14', name: '北屯十四期', lo: 54, mid: 60, hi: 68, zones: ['r11', 'r1', 'r2'] },
    { id: 'z13', name: '南屯十三期', lo: 53, mid: 61, hi: 68, zones: ['r11', 'r1', 'r2'] },
    { id: 'nt', name: '南屯單元二到五', lo: 55, mid: 66, hi: 75, zones: ['r11', 'r1', 'r2'] },
    { id: 'sn', name: '水湳經貿園區', lo: 53, mid: 65, hi: 84, zones: ['eco', 'r11'] },
    { id: 'z7', name: '七期周邊', lo: 70, mid: 80, hi: 85, zones: ['r2', 'r11', 'r1'] },
    { id: 'bz', name: '廍子、十期、十一期', lo: 45, mid: 56, hi: 63, zones: ['r2', 'r3', 'r1'] },
    { id: 'old', name: '南區、東區', lo: 30, mid: 48, hi: 60, zones: ['r2', 'r3', 'r1'] },
    { id: 'tp', name: '太平、大里', lo: 18, mid: 30, hi: 41, zones: ['tp', 'tpw'] },
    { id: 'sl', name: '沙鹿、梧棲', lo: 15, mid: 27, hi: 40, zones: ['h4', 'h2'] },
  ],
  zones: [ // 決定院子大小：cover 房子占地幾成、far 總樓地板是地的幾倍、front／rear／side 前後側留幾公尺、min 最小面積（平方公尺）、minW 最小面寬
    { id: 'r11', cover: 0.5, far: 1.4, front: 6, rear: 3, side: 0, min: 140, minW: 7 },
    { id: 'r1', cover: 0.5, far: 1.4, front: 6, rear: 3, side: 1.5, min: 140, minW: 7 },
    { id: 'eco', cover: 0.5, far: 1.4, front: 6, rear: 3, side: 0, min: 150, minW: 7 },
    { id: 'r2', cover: 0.6, far: 2.2, front: 4, rear: 3, side: 0 },
    { id: 'r3', cover: 0.55, far: 2.8, front: 4, rear: 3, side: 0 },
    { id: 'tp', cover: 0.6, far: 1.8, front: 4, rear: 2, side: 0 },
    { id: 'tpw', cover: 0.6, far: 2.4, front: 4, rear: 2, side: 0 },
    { id: 'h4', cover: 0.55, far: 2, front: 4, rear: 2, side: 0 },
    { id: 'h2', cover: 0.5, far: 1.5, front: 4, rear: 2, side: 0 },
  ],
  drip: 1.2, design: 0.115, survey: 13, lift: 200, appliances: 74, // drip：外牆和陽台也要錢，坪數多算兩成；appliances：圖上沒畫的冷氣、窗簾、掃地機器人
  pool: { // base 固定費用、perM2 每平方公尺水面、beam 每噸重量的梁柱補強；tons 滿水總重（一體成型的那種照原廠）
    lane: { base: 150, perM2: 9 }, jet: { base: 270, perM2: 0, m3: 6.8, tons: 8.5 }, none: { base: 40, perM2: 0 }, beam: 2,
  },
  warm: { cold: 17, nice: 28, hot: 41, perM2: 0.167, recover: 0.7, cop: 5, kwh: 5 }, // 冬天沒加熱的池水幾度、機房的熱剛好夠時幾度、最熱幾度；每平方公尺水面要幾千瓦、機房的熱收得回幾成、熱泵用一度電搬幾度的熱、一度電幾元
  ai: { // gear 機器、room 機房、kw 平常用多少電
    1: { name: '桌上型', gear: 50, room: 25, kw: 0.3 },
    2: { name: '四卡工作站', gear: 330, room: 100, kw: 1.5 },
    4: { name: '八卡伺服器', gear: 850, room: 300, kw: 6 },
  },
  stairs: 4.75, carBay: 9, aiRoom: 3, // 每層樓梯加電梯、車位、機房的坪數，不算進裝潢
  grades: { basic: { name: '簡單', fit: 6.5 }, mid: { name: '完整', fit: 11.5 }, high: { name: '講究', fit: 20.6 } }, // 裝潢每坪
  tea: 60, // 一杯珍奶幾元
};

const sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0);
export const areaOf = (D) => A.areas.find((a) => a.id === D.area) || A.areas[0];
const zoneOf = (D) => A.zones.find((z) => z.id === D.zone) || A.zones[0];
export const typicalZone = (area) => (A.areas.find((a) => a.id === area) || A.areas[0]).zones[0];

// 地有多大：房子加上前後院，五層樓越滿的地方院子越大
export function lotFor(D, zone = zoneOf(D)) {
  const fr = frame(D.size), d = zone.front + fr.d + zone.rear, garage = garageZ(fr) * (fr.f - 1.25), edge = fr.w + 0.38; // 左邊離鄰居差一點就滿 1 公尺時直接補滿，側面才有窗
  const need = Math.max(fr.w + Math.max(zone.side, 0.4), zone.minW || 0, fr.area / zone.cover / d, (zone.min || 0) / d, (5 * fr.area - garage) / (zone.far * 1.1) / d);
  const w = need - edge >= 0.6 && need - edge < 1 ? edge + 1 : need, area = w * d;
  return { w, d, front: zone.front, area, use: area / PING, side: w - edge > 0.995 }; // side：左邊能不能開窗
}
export const landCost = (D, area) => { const own = area.id === D.area, use = lotFor(D, own ? zoneOf(D) : A.zones.find((z) => z.id === (D.kept?.[area.id]?.zone || area.zones[0]))).use; return { use, v: use * ((own ? D.landPrice : D.kept?.[area.id]?.price) ?? area.mid) }; };

const BASIC = new Set(['toilet', 'basin', 'vanity', 'shower']), worth = (l) => sum(l, (i) => ITEMS[i.t].p); // BASIC：每層原本就有的那套衛浴，算在裝潢單價裡；改了隔間以後多出來的才另外算
function stuffOf(D, fr, floor, late = D.later) { // 家具家電，含廚具和浴缸
  if (late.includes(floor)) return 0; const list = [...D.items[floor], ...fixedItems(floor, fr, D.racks)], basic = (l) => worth(l.filter((i) => BASIC.has(i.t))); return worth(list) - Math.min(basic(fixedItems(floor, frame(D.size), D.racks)), basic(list));
}
const NOAI = { name: '沒有機房', gear: 0, room: 0, kw: 0 };

export function compute(D) {
  const fr = frameOf(D), lot = lotFor(D), price = D.landPrice ?? areaOf(D).mid, grade = A.grades[D.grade], server = serverOf(fr), ai = server ? A.ai[D.racks] : NOAI, floor = fr.area / PING, floors = floor * 5, pool = poolFor(fr, D.pool), heat = heatOf(D, pool, ai); if (heat.pump > 0.3) pool.cost += 10 + 3 * heat.pump; // 熱泵也要錢
  const land = lot.use * price, shell = floors * A.drip * D.rc, house = shell + (shell + A.lift + pool.cost) * A.design + A.survey;
  const rooms = ['garage', ...DEFAULT_ORDER].map((k) => { const off = D.later.includes(k), full = (floor - A.stairs - (k === 'garage' && hasCar(fr) ? A.carBay : 0) - (k === server ? A.aiRoom : 0)) * grade.fit, now = stuffOf(D, fr, k); return { k, off, fit: off ? 0 : full, stuff: now, rest: off ? full + stuffOf(D, fr, k, []) - now : 0 }; }); // rest：把空著的這層裝好要多少
  const fit = sum(rooms, (r) => r.fit), stuff = sum(rooms, (r) => r.stuff) + stuffOf(D, fr, 'pool') + A.appliances;
  const rows = [
    { id: 'land', name: '土地', v: land }, { id: 'house', name: '蓋房子', v: house }, { id: 'lift', name: '電梯', v: A.lift }, { id: 'pool', name: pool.kind === 'none' ? '屋頂庭院' : '泳池', v: pool.cost },
    ...(server ? [{ id: 'ai', name: 'AI 機房', v: ai.room + ai.gear }] : []), { id: 'fit', name: '裝潢', v: fit }, { id: 'stuff', name: '家具家電', v: stuff },
  ];
  const total = sum(rows, (r) => r.v); return { fr, lot, price, land, floor, floors, pool, ai, server, grade, fit, stuff, rooms, rows, total, rest: sum(rooms, (r) => r.rest), water: heat.water, tub: heat.tub, heat, tea: (total * 10000) / A.tea };
}

// 泳池多大、多重、多少錢。重量含池底、池壁和磁磚
export function poolFor(fr, p) {
  const b = poolBox(fr, p), K = A.pool[p.kind]; if (!b) return { cost: K.base, kind: p.kind, len: 0, w: 0, depth: 0, area: 0, m3: 0, hold: 0 };
  const area = b.w * b.len, long = b.len + 0.4, hold = K.tons ?? area * b.depth + 2.4 * ((b.w + 0.4) * long * 0.25 + 2 * (long + b.w) * 0.2 * (b.depth + 0.2)) + 0.11 * (area + 2 * (b.w + b.len) * b.depth);
  return { cost: K.base + K.perM2 * area + A.pool.beam * hold, kind: p.kind, len: b.len, w: b.w, depth: b.depth, area, m3: K.m3 ?? area * b.depth, hold };
}
// 機房的熱送上屋頂，冬天的池水大概幾度
export function warmth(pool, ai) {
  const W = A.warm, share = (ai.kw * W.recover) / (W.perM2 * pool.area);
  return Math.min(W.hot, share < 1 ? W.cold + (W.nice - W.cold) * share : W.nice + (share - 1) * 5);
}
// 水溫自己決定：機房的熱先用，不夠的由熱泵補。沒有指定就看機房給多少。pump：熱泵要出幾千瓦的熱；share：機房負責幾成；cups：熱泵一個月的電費等於幾杯珍奶
export function heatOf(D, pool, ai) {
  const W = A.warm, tub = D.pool.tub ?? W.hot, wet = pool.area > 0, auto = D.pool.temp == null, free = wet ? warmth(pool, ai) : tub, water = !wet ? tub : auto ? free : D.pool.temp;
  const full = W.perM2 * pool.area, give = ai.kw * W.recover, want = full * (water <= W.nice ? (water - W.cold) / (W.nice - W.cold) : 1 + (water - W.nice) / 5), pump = !wet || auto ? 0 : want < 0 ? -want : Math.max(0, want - give);
  return { water, tub, free, auto, pump, share: !give ? 0 : want > 0 ? Math.min(1, give / want) : 1, cups: Math.round(((pump / W.cop) * 720 * W.kwh) / A.tea) };
}
