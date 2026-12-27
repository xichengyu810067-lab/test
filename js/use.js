// 用電量：每一樣東西幾瓦、一天開幾小時、夏天冬天差多少，加起來一個月幾度、哪個小時最忙、最多同時要幾千瓦、停電撐多久。純計算，不算錢。
import { ITEMS, RACKS, GENS } from './catalog.js';
import { STUFF } from './prices.js';
import { lay } from './rooms.js';
import { FLOOR_LIST } from './replan.js';
import { gearNow } from './gear.js';
import { cools, acsOf, drapesOf } from './measure.js';
import { hasCar } from './plan.js';
import { HEAT } from './sim.js';
import { WATTS, FIXED, SEASON, HOB, BATH, FILTER, LIFTUP, PUSH } from './watts.js';
import { FEED, utilNow, habitNow, boilerNow, lit, taps, waterOf } from './util.js';

export const KINDS = { rack: '機房', ac: '冷氣', home: '家電和燈', hot: '熱水和泳池', car: '電動車', rest: '電梯、馬達、院子' }; // 順序固定，圖上的顏色照這個排
export const SEASONS = ['夏天', '春秋', '冬天'], MONTHS = [4, 5, 3], DAYS = 30.42, AVG_HOME = 357; // AVG_HOME：台中一戶平均一個月幾度（2025 年）
const sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0), flat = Array(24).fill(1 / 24), year = (k) => k.reduce((n, v, i) => n + v * MONTHS[i], 0) / 12;
const spread = (when) => { const a = flat.map((_, h) => sum(when, ([s, e]) => Math.max(0, Math.min(e, h + 1) - Math.max(s, h)))), n = sum(a); return a.map((v) => v / n); };
const SKY = spread([[6, 18], [7.5, 16.5], [9, 15], [10, 14]]), SHINE = [120, 100, 80]; // 太陽能板幾點發電、一千瓦一個月發幾度
const YARDISH = new Set('koi fountain rockery minitrain robotmower greenhouse pathlight uplight stonelamp bulbs golfcart carport hoop catrun'.split(' ')), BATHS = ['hottub', 'sauna'], SHARED = ['washer', 'laundry', 'kitchen'], STEADY = ['rackd', 'rackn'], POOLS = [30, 24, 17], COP = [6, HEAT.cop, 4.2]; // SHARED：洗衣和煮飯看有幾個人，多放幾台不會多洗。STEADY：不管忙不忙都一樣吃電。POOLS：沒加熱的池水夏、春秋、冬幾度。COP：熱泵一度電搬幾度的熱

const memo = new WeakMap();
export function ledger(D, C) { if (!memo.has(C)) memo.set(C, build(D, C)); return memo.get(C); }
function build(D, C) {
  const g = gearNow(D), h = habitNow(D), rows = [], n = (t) => sum([...FLOOR_LIST, 'pool', 'yard'], (f) => D.items[f].filter((i) => i.t === t).length), put = (id, k, name, q, kwh, max, day = flat, run = {}) => { // run：開著的時候幾千瓦 w、一天開幾小時 h、待機佔幾成 idle。沒寫的話，當作一開就是最多
   
    if (!q || !(max || sum(kwh))) return; const most = Math.max(...kwh) / DAYS, high = Math.max(...day); if (most / 24 > max) max = most / 24; const over = most ? high - max / most : 0; // 那幾個小時用不完，就往旁邊的時間攤開，平均不會比最多還多
    if (over > 1e-6) { const m = over / (high - 1 / 24); day = day.map((v) => v * (1 - m) + m / 24); } const w = run.w || max; rows.push({ id, g: k, n: name, q, kwh, max, day, w, h: run.h ?? Math.min(24, year(kwh) / DAYS / w), idle: run.idle || 0, hot: !!run.hot });
  };
  const add = (id, k, name, q, [w, top, sb, hr, when], { s = [1, 1, 1], more = 1, max = top, hot = 0 } = {}) => { if (!q) return; const on = (w * hr * more) / 1000, idle = (sb * (24 - hr)) / 1000, W = spread(when), all = on + idle || 1, real = Math.min(w, max), a = on * year(s); put(id, k, name, q, s.map((v) => q * (on * v + idle) * DAYS), (q * max) / 1000, W.map((v) => (v * on + idle / 24) / all), { w: (q * real) / 1000, h: hot || Math.min(24, (a * 1000) / real), idle: idle / (a + idle || 1), hot }); };
  // 機房
  const busy = 0.35 + (0.65 * h.busy) / 100, avg = sum(RACKS, (t) => n(t) * ITEMS[t].kw * (STEADY.includes(t) ? 1 : busy)), duty = C.kw ? avg / C.kw : 0; for (const t of RACKS) { const kw = n(t) * ITEMS[t].kw; put(t, 'rack', ITEMS[t].n, n(t), [1, 1, 1].map(() => kw * (STEADY.includes(t) ? 1 : busy) * 24 * DAYS), kw, flat, { w: kw * (STEADY.includes(t) ? 1 : busy), h: 24 }); }
  const aid = sum(C.rooms, (q) => q.aid); put('cool', 'rack', [n('crac') && ITEMS.crac.n, n('cdu') && ITEMS.cdu.n].filter(Boolean).join('和'), sum(C.rooms, (q) => q.cracs), [1.12, 1, 0.82].map((v) => aid * duty * v * 24 * DAYS), aid * 1.12, flat, { w: aid * duty, h: 24 }); if (C.kw && n('ups')) put('loss', 'rack', 'UPS 自己的耗損', n('ups'), [1, 1, 1].map(() => avg * 0.04 * 24 * DAYS), C.kw * 0.04, flat, { w: avg * 0.04, h: 24 });
  const plain = C.rooms.filter((q) => q.mini > 0.05), warm = sum(plain, (q) => q.mini) / 3.5; put('roomac', 'rack', '機房裡的一般冷氣', plain.length, [1.12, 1, 0.82].map((v) => warm * duty * v * 24 * DAYS), warm * 1.12, flat, { w: warm * duty, h: 24 }); // 小機房沒裝機房空調，就靠一般冷氣一直吹
  // 冷氣：一個不隔開的空間裝一台
  const cool = FLOOR_LIST.flatMap((f) => cools(lay(f, C.fr))), N = acsOf(cool, g.ac), ac = (id, name, q) => { const [w, top, , , when] = FIXED[id], [a, b, hr] = SEASON[id], k = h.cool / hr, mean = (FIXED[id][0] * FIXED[id][3] + FIXED[id][2] * (24 - FIXED[id][3])) * DAYS / 1000, mid = (mean * 12 - a * 4 - b * 3) / 5; put(id, 'ac', name, q, [a * k, mid * k, b * k].map((v) => v * q), (q * top) / 1000, h.cool > 16 ? flat : spread(h.cool > 10 ? [...when, [9, 24]] : when), { w: (q * w) / 1000, h: h.cool, hot: true }); };
  if (g.ac === 'fan') { const hr = FIXED.ac_fan[3]; add('ac_fan', 'ac', '電風扇', N.fan, FIXED.ac_fan, { s: [1, 0.4, 0.1].map((v) => (v * h.cool) / hr), hot: h.cool }); } else if (g.ac === 'duct') ac('ac_duct', '藏在天花板的冷氣', N.duct); else { ac('ac_s', '房間的冷氣', N.s); ac('ac_l', '大空間的冷氣', N.l); }
  // 家電和燈
  const used = FLOOR_LIST.filter((f) => D.items[f].length).length, stove = lit(D, 'stove'), dry = lit(D, 'dry'), folks = Math.sqrt(h.people / 4); add('light', 'home', '電燈', Math.round((C.floor * used) || 0), FIXED.light_ping, { s: [0.92, 0.98, 1.14], more: 0.8 + h.people * 0.05 }); add('misc', 'home', '充電器和小東西', 1, FIXED.misc, { more: folks });
  for (const t of Object.keys(WATTS)) { const q = n(t); if (!q || t === 'car' || t === 'hottub') continue; const W = WATTS[t], k = YARDISH.has(t) ? 'rest' : BATHS.includes(t) ? 'hot' : 'home', o = t === 'kitchen' && stove ? { more: 1 - HOB / ((W[0] * W[3] * DAYS) / 1000), max: 4000 } : t === 'minikitchen' && stove ? { more: 0.6, max: 1500 } : t === 'washer' ? { more: folks * folks * (dry ? 0.35 : 1), max: dry ? 500 : W[1] } : t === 'laundry' && dry ? { more: 0.5, max: 1600 } : t === 'fireplace' ? { s: [0, 0.5, 3.1] } : t === 'fridge' ? { s: [1.15, 1, 0.8] } : {}; add(t, k, ITEMS[t].n, q, W, SHARED.includes(t) ? { ...o, more: (o.more ?? 1) / q } : o); }
  add('dehumid', 'home', '除濕機', g.dehumid, FIXED.dehumid, { s: [1.2, 1.1, 0.6] }); add('robot', 'home', '掃地機器人', g.robot, FIXED.robot); if (g.water) add('water', 'home', '全棟淨水', 1, FIXED.water, { more: folks });
  // 熱水和泳池
  const b = boilerNow(D), tubs = n('tub') + n('outtub'), soak = tubs ? h.soak * 4.35 * 5.8 : 0, T = [0.62, 0.95, 1.55]; if (b === 'gas') add('boiler', 'hot', '瓦斯熱水器', 1, FIXED.boiler_gas, { more: folks }); else { const m = BATH[b][0] + BATH[b][1] * h.people + soak / (b === 'heat' ? 3.6 : 0.95), W = FIXED[`boiler_${b}`]; put('boiler', 'hot', b === 'heat' ? '熱泵熱水器' : '電熱水器', 1, T.map((v) => m * v), (W[1] / 1000) * Math.max(1, Math.ceil(h.people / 6)), spread(b === 'heat' ? W[4] : [[7, 8], [19, 24]])); }
  if (n('hottub')) { const W = WATTS.hottub, m = (W[0] * W[3] + W[2] * (24 - W[3])) * DAYS / 1000 * Math.max(0.3, (C.tub - 24) / 16) * n('hottub'); put('hottub', 'hot', '按摩浴缸', n('hottub'), [0.62, 0.95, 1.6].map((v) => m * v), (W[1] / 1000) * n('hottub')); }
  const P = C.pool; if (P.m3) { put('filter', 'hot', '泳池過濾', 1, [1, 1, 1].map(() => P.m3 * FILTER), Math.max(0.6, P.m3 * 0.021), spread([[9, 17]])); if (P.kind === 'jet') put('jets', 'hot', '逆流幫浦', 1, [1, 1, 1].map(() => 3 * 0.5 * DAYS), 3, spread([[17, 19]])); }
  const thirst = (w, base) => (w < base ? (w - base) / 11 : Math.max(0, (Math.min(w, HEAT.nice) - base) / 11) + Math.max(0, w - Math.max(HEAT.nice, base)) / 5); // 水比那一季的 base 熱幾度，要的熱佔全力的幾成
  const heat = POOLS.map((base) => { const f = C.heat.full, want = f ? f * thirst(C.water, base) : 0, low = f && C.heat.auto ? f * thirst(Math.min(C.water, HEAT.nice), base) : want, run = want < 0 ? Math.min(C.push, -want) : Math.min(C.push, Math.max(0, want - C.give * duty)); return { want, run, burn: want > 0 ? Math.min(C.heat.fire, Math.max(0, low - C.give * duty - C.push)) : 0 }; }); // low：沒指定幾度的話，鍋爐只負責到 nice 度
  if (P.m3 && C.push) put('pumps', 'hot', '泳池熱泵', C.pumps.length, heat.map((q, k) => (q.run / COP[k]) * 24 * DAYS), C.push / 3.6);
  // 車、電梯、馬達、院子
  const cars = n('car'), plug = Math.min(cars, n('charger')); if (cars) add('car', 'car', '電動車', cars, WATTS.car, { more: h.km / 1000, max: ((plug * 11 + (cars - plug) * 2.8) / cars) * 1000 });
  const lift = g.lift === 'glass' ? 'l' : g.lift; add('lift', 'rest', '電梯', 1, FIXED[`lift_${lift}`], { more: 0.5 + h.people / 8 }); const W = waterOf(D, C); put('pump', 'rest', '抽水馬達', 1, [1, 1, 1].map(() => W.month * (LIFTUP + (W.roof ? 0 : PUSH))), 1.1, spread([[6, 8], [18, 21]])); if (W.boost) put('boost', 'rest', '加壓馬達', 1, [1, 1, 1].map(() => W.month * PUSH), 0.75, spread([[7, 8], [19, 23]]));
  if (['slide', 'fold', 'swing'].includes(D.gate)) add('gate', 'rest', '電動大門', 1, FIXED.gate); add('cam', 'rest', '監視器', g.cam, FIXED.cam); if (g.wifi) add('wifi', 'rest', '網路和 Wi-Fi', 1, FIXED.wifi); if (g.smart) add('smart', 'rest', '智慧燈光', 1, FIXED.smart); if (g.erv) add('erv', 'rest', '換氣系統', 1, FIXED.erv); if (g.shutter !== 'none' && hasCar(C.fr)) add('shutter', 'rest', '車庫鐵捲門', 1, FIXED.shutter); if (g.curtain === 'auto') add('curtain', 'rest', '電動窗簾', Math.round(sum(FLOOR_LIST, (f) => drapesOf(lay(f, C.fr), C.lot.side))), FIXED.curtain);

  for (const r of rows) r.avg = year(r.kwh); rows.sort((x, y) => y.avg - x.avg); const kinds = Object.keys(KINDS), kwh = [0, 1, 2].map((s) => sum(rows, (r) => r.kwh[s])), by = Object.fromEntries(kinds.map((k) => [k, [0, 1, 2].map((s) => sum(rows, (r) => (r.g === k ? r.kwh[s] : 0)))]));
  const day = [0, 1, 2].map((s) => Object.fromEntries(kinds.map((k) => [k, flat.map((_, i) => sum(rows, (r) => (r.g === k ? (r.kwh[s] / DAYS) * r.day[i] : 0)))]))), top = (k) => sum(rows, (r) => (r.g === k ? r.max : 0)), rest = top('home') + top('hot') + top('rest'), car = top('car'), home = top('ac') * 0.8 + Math.min(10, rest) + Math.max(0, rest - 10) * 0.4 + Math.min(11, car) + Math.max(0, car - 11) * 0.5; // home：不會每一樣同時開，照配電規則打折
  const sun = SHINE.map((v) => v * C.sun), shine = sun.map((v) => SKY.map((k) => (v / DAYS) * k)), total = year(kwh);
  return { rows, kwh, by, day, avg: total, homes: total / AVG_HOME, peak: { rack: top('rack'), home, all: top('rack') + home }, mean: { rack: year(by.rack) / DAYS / 24, home: (total - year(by.rack)) / DAYS / 24, all: total / DAYS / 24 }, sun, sunAvg: year(sun), shine, heat, soak, water: W, busy: Math.max(...day.flatMap((d) => flat.map((_, i) => sum(kinds, (k) => d[k][i])))) };
}

// ---------- 瓦斯：一個月幾度（一度大約 10.5 度電的熱，燒的時候會漏掉一點） ----------
const SIP = { stove: 9, dry: 7, bbq: 2, fire: 3 }, M3 = 9.5; // SIP：一個月大概燒幾度瓦斯，一個地方算一份
export const boilGas = (L) => (year(L.heat.map((q) => q.burn)) * 24 * DAYS) / M3; // 泳池鍋爐一年平均，一個月燒幾度瓦斯
export const gasUse = (D, C, L = ledger(D, C)) => Math.round(sum(taps(D).filter((t) => t.on), (t) => (t.id === 'heat' ? habitNow(D).people * 6 + L.soak / M3 : t.id === 'pool' ? boilGas(L) : SIP[t.id] * t.at.length)));

// ---------- 台電怎麼接、停電怎麼辦 ----------
export function feedOf(D, L) { const u = utilNow(D).feed, need = L.peak.all, best = need <= FEED.single.max ? 'single' : need <= FEED.three.max ? 'three' : 'high', id = u === 'auto' ? best : u; return { id, best, auto: u === 'auto', need, ok: need <= FEED[id].max, spare: FEED[id].max - need, spot: id === 'three' && need >= 100, box: id === 'high' }; } // spot：台電要放一座變壓器。box：自己要有受電箱
export function blackout(D, C, L) {
  const k = C.kw ? utilNow(D).back : 'all', need = L.peak[k], mean = L.mean[k], all = [...D.items.pool, ...D.items.yard], gens = all.filter((i) => ITEMS[i.t].gen), kw = sum(gens, (i) => ITEMS[i.t].gen), oil = sum(all, (i) => ITEMS[i.t].oil || 0), sip = kw ? sum(gens, (i) => ITEMS[i.t].lph) * (0.2 + (0.8 * Math.min(1, mean / kw)) / 0.75) : 0;
  return { k, need, mean, gens, kw, oil, sip, hours: sip ? oil / sip : 0, short: Math.max(0, need - kw), batt: C.power.kwh, min: mean ? (C.power.kwh / mean) * 60 : 0 };
}
// 還差幾千瓦，要加哪幾台：最大台的先放滿，剩下的試試看一台或一大一小，挑剛好夠又便宜的
export function genFor(kw) {
  const big = GENS.at(-1), out = [], able = (l) => sum(l, (t) => ITEMS[t].gen) >= kw, cost = (l) => sum(l, (t) => STUFF[t][1]) + 5 * l.length; while (kw > ITEMS[big].gen) { out.push(big); kw -= ITEMS[big].gen; }
  return kw > 0.5 ? out.concat([...GENS.map((t) => [t]), ...GENS.flatMap((a, i) => GENS.slice(0, i + 1).map((b) => [a, b]))].filter(able).sort((p, q) => cost(p) - cost(q))[0]) : out;
}
