// 住起來會怎樣、每一層有什麼、整棟怎麼介紹。都是照現在的設計算出來的話，不碰畫面。
import { SIZES, POOLS, hasCar } from './plan.js';
import { ITEMS, gapTo, kin, zh } from './catalog.js';
import { USES, lay, roomName } from './rooms.js';
import { roomsIn, emptyFloor, FLOOR_LIST } from './replan.js';
import { STYLES } from './styles.js';
import { PARTS, SETS, kitOf, nameOf } from './paint.js';
import { Day } from './day.js';
import { DAYS } from './script.js';
import { PLACES } from './places.js';
import { LEVEL, titleOf, placeOf } from './stations.js';
import { ledger, feedOf, blackout } from './use.js';
import { FEED, GAS, utilNow, taps } from './util.js';
import { SOIL, FENCE, GATES, SIDES, reach, soilOf, fenceOf, yardSize } from './yard.js';
import { esc, n0, n1 } from './ui.js';

const DULL = ['pipe', 'hall', 'empty', 'power'];
export const tallyIn = (rooms) => { const n = {}; for (const r of rooms) { const k = roomName(r); n[k] = (n[k] || 0) + 1; } return Object.entries(n).map(([k, v]) => (v > 1 ? `${k} ${v} 間` : k)).join('、'); };
export function inside(D, f) { // 這一層有哪些房間
  if (f === 'yard') { const l = D.items.yard.length; return l ? `擺了 ${l} 樣東西` : '空空的，可以跑步'; } if (f === 'pool') { const l = D.items.pool.length; return D.pool.kind === 'none' ? (l ? '木平台和擺在上面的東西' : '空空的，什麼都還沒有') : POOLS[D.pool.kind].name; }
  if (emptyFloor(D, f)) return '還空著'; const p = D.plans[f]; return esc(tallyIn([...p.L, p.N, ...p.R].filter((r) => !DULL.includes(r.u) || r.n)) || '一整片空地');
}

const SLEEP = ['bedroom', 'kids', 'elder', 'guest'], LOUD = ['ktv', 'music', 'playground', 'pingpong', 'cinema'], WETS = ['bath', 'spa', 'sauna', 'laundry', 'kitchen'];
function rides(D, C) { const T = new Day(D, C, 0, DAYS.normal.run, { kind: 'normal' }); return T.tally(T.total).floors; } // 真的過一個平常日，看電梯坐幾層
export function advice(D, C) {
  const empty = FLOOR_LIST.filter((f) => emptyFloor(D, f)); if (empty.length === 5) return [[0, '現在是一棟空屋，講話會有回音。']];
  const R = roomsIn(D), at = (f) => placeOf(D, f), of = (l) => R.filter((q) => l.includes(q.r.u)), wet = D.pool.kind !== 'none', list = [], call = (q) => esc(q.r.n || USES[q.r.u].n), box = (q) => lay(q.floor, C.fr).all.find((r) => r.id === q.r.id).main, near = (a, b) => Math.abs(at(a.floor) - at(b.floor));
  const stack = (a, b) => { const [p, q] = [box(a), box(b)]; return Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.6 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.6; }; // 上下疊在一起
  const beds = of(SLEEP), kitchens = of(['kitchen']), loud = of(LOUD).map((q) => [q, beds.find((b) => near(q, b) === 1 && stack(q, b)) || beds.find((b) => b.floor === q.floor)]).find((x) => x[1]), washes = of(['bath', 'spa']).length, wash = `${washes} 間${!of(['spa']).length ? '衛浴' : of(['bath']).length ? '衛浴和湯屋' : '湯屋'}`;
  const rooms = of(['server']).filter((q) => C.rooms.some((x) => x.floor === q.floor && x.racks)), over = (q) => (at(q.floor) === 4 ? 2 : of(WETS).some((w) => at(w.floor) === at(q.floor) + 1 && stack(q, w)) ? 1 : 0), room = [...rooms].sort((a, b) => over(b) - over(a))[0], hot = C.rooms.filter((q) => q.more.length).sort((a, b) => b.temp - a.temp)[0];
  if (hot) list.push([0, `${LEVEL[at(hot.floor)]} 的機房現在 ${hot.temp} 度，冷氣再不裝，機器會先下班。`]);
  if (room) {
    const i = at(room.floor), above = of(WETS).find((q) => at(q.floor) === i + 1 && stack(room, q)), by = beds.find((b) => near(room, b) < 2), quiet = D.items[room.floor].every((x) => kin(x.t) !== 'rack' || ITEMS[x.t].kw < 1);
    list.push(i === 4 ? [0, wet ? '機房這層就在泳池下面。哪天漏水，AI 會先學會游泳。' : '機房就在屋頂正下方，全棟夏天最熱的就是它。'] : above ? [0, `機房樓上是${call(above)}。水和伺服器只隔一層樓板，很刺激。`] : [1, '機房正上方沒有用水的房間，伺服器很安心。']);
    if (by) list.push(quiet ? [1, `${call(by)}離機房很近，還好那幾櫃都很安靜。`] : [0, `${call(by)}離機房很近，每晚聽風扇聲入睡，就當白噪音。`]);
  }
  if (loud) list.push([0, `${call(loud[0])}${loud[0].floor === loud[1].floor ? `和${call(loud[1])}在同一層` : `就在${call(loud[1])}${at(loud[0].floor) > at(loud[1].floor) ? '樓上' : '樓下'}`}，想睡的人要先投票。`]);
  if (!beds.length) list.push([0, '全棟沒有臥室，今晚睡沙發或睡袋。']); else list.push(washes >= beds.length ? [1, `${beds.length} 間臥室配 ${wash}，早上不用排隊。`] : [0, `${beds.length} 間臥室${washes ? `只有 ${wash}` : '，一間衛浴都沒有'}，早上要抽號碼牌。`]);
  if (!kitchens.length) list.push([0, '沒有廚房，外送員會變成你最熟的朋友。']); else { const k = Math.max(...kitchens.map((q) => at(q.floor))); list.push(k === 4 ? [1, `廚房在最上面一層，${wet ? '游完泳' : '曬完太陽'}下樓就有冰箱。`] : [0, `從屋頂下來，要搭 ${5 - k} 層樓才找得到冰箱。`]); }
  if (!of(['laundry']).length) list.push([0, '沒有洗衣間，髒衣服會自己疊成一座山。']); if (!hasCar(C.fr)) list.push([1, '一樓沒有車庫，電動車先停在想像裡。']);
  const L = ledger(D, C), B = blackout(D, C, L), W = L.water; if (C.kw || B.kw) list.push(!B.kw ? [0, '沒有發電機，停電的時候機房只能靠電池，先存檔。'] : B.short > B.need * 0.05 ? [0, `停電的時候，發電機還差 ${n0(B.short)} 千瓦，${C.kw && B.k !== 'home' ? '機櫃要輪流睡' : '冷氣要輪流吹'}。`] : [1, `停電的時候，發電機${{ rack: '顧得住機房，家裡先點蠟燭', home: '顧得住家裡，機房先睡' }[B.k] || '撐得住整棟，鄰居會來借插座'}。`]);
  if (!W.have) list.push([0, '沒有水塔，停水那天要去鄰居家洗澡。']); else if (W.days >= 3) list.push([1, `停水可以撐 ${Math.floor(W.days)} 天，記得幫鄰居留一點。`]);
  if (empty.length) list.push([0, zh`${empty.map((f) => LEVEL[at(f)]).sort().join('、')}還空著，走過去會有回音。`]); else list.push([1, `照這樣排，平常過一天電梯大約坐 ${rides(D, C)} 層。`]); return list;
}

// ---------- 帶走這棟的文字介紹 ----------
const MAIN = ['facade', 'main', 'inner', 'door', 'louver', 'tile'], racks = (D) => { const n = {}; for (const f of FLOOR_LIST) for (const i of D.items[f]) if (kin(i.t) === 'rack') n[ITEMS[i.t].n] = (n[ITEMS[i.t].n] || 0) + 1; return Object.entries(n).map(([k, v]) => `${k} ${v} 櫃`).join('、'); };
const colours = (D) => { const kit = kitOf(D.deco), own = [...MAIN, ...Object.keys(D.deco)].filter((k, i, l) => D.deco[k] && l.indexOf(k) === i && (k !== 'tile' || D.pool.kind !== 'none')), rooms = Object.keys(D.paint).length; return [kit ? `${SETS[kit][0]}那一套` : own.length ? `${own.slice(0, 3).map((k) => `${PARTS[k].name}用${gapTo(nameOf(D.deco[k]))}`).join('、')}${own.length > 3 ? '，其他地方也自己配' : ''}` : '', rooms ? '有幾間的地板和牆另外挑過' : ''].filter(Boolean).join('，'); }; // 自己配了哪些顏色，挑最顯眼的說
const once = (l) => [...new Set(l)], brief = (l, k = 4) => { const n = once(l.map((i) => ITEMS[i.t].n)); return `${n.slice(0, k).join('、')}${n.length > k ? `等 ${l.length} 樣` : ''}`; };
function ground(D) { // 院子：多大、鋪什麼、圍什麼、放了什麼
  const R = reach(D), W = fenceOf(D), S = soilOf(D), size = yardSize(D), soils = once(Object.keys(size.area).filter((k) => size.area[k] > 0.3).map((k) => SOIL[S[k]].n)), walls = once(Object.keys(SIDES).map((k) => W[k]).filter((k) => k !== 'none').map((k) => FENCE[k].n)), door = W.f !== 'none' && D.gate !== 'none' && GATES[D.gate]?.n, l = D.items.yard.filter((i) => !ITEMS[i.t].ton && !ITEMS[i.t].gen);
  return `院子：前院 ${n1(R.front)} 公尺、後院 ${n1(R.rear)} 公尺${R.side > 1 ? `、左邊 ${n1(R.side)} 公尺` : ''}，鋪${gapTo(soils.join('、'))}，${walls.length ? `圍${gapTo(walls.join('、'))}` : '不圍牆'}${door ? `、${door}` : ''}${l.length ? `，擺了${gapTo(brief(l))}` : ''}`;
}
function wires(D, C) { // 電、水、瓦斯
  const L = ledger(D, C), B = blackout(D, C, L), W = L.water, u = utilNow(D), on = taps(D).filter((t) => t.on).map((t) => t.n); return [
    `用電：一個月大約 ${n0(L.avg)} 度，全部打開最多 ${n0(L.peak.all)} 千瓦，接${gapTo(FEED[feedOf(D, L).id].n)}${B.kw ? `，發電機 ${B.gens.length} 台共 ${n0(B.kw)} 千瓦` : ''}${C.sun ? `，太陽能 ${n1(C.sun)} 千瓦` : ''}`,
    `水和瓦斯：${W.roof + W.yard ? `水塔 ${n0(W.roof + W.yard)} 噸` : '沒有水塔'}${W.cist ? `、蓄水池 ${W.cist} 噸` : ''}，${u.gas === 'none' ? '不裝瓦斯' : `${GAS[u.gas].n}${on.length ? `接到${on.join('、')}` : '還沒接到哪裡'}`}`,
  ];
}
export const heating = (D) => { const n = {}; for (const i of D.items.pool) if (ITEMS[i.t].heat) n[ITEMS[i.t].n] = (n[ITEMS[i.t].n] || 0) + 1; return Object.entries(n).map(([k, v]) => `${k} ${v} 台`).join('、'); };
export function summary(D, C, extra = []) {
  const wet = C.pool.area > 0, rooms = tallyIn(roomsIn(D).filter(({ r }) => !DULL.includes(r.u) && r.u !== 'entry').map(({ r }) => ({ u: r.u }))), hp = heating(D), tub = D.items.pool.some((i) => i.t === 'hottub'), r = racks(D); return [
    `我未來的房子（模擬）：五層樓有電梯，${wet ? '屋頂泳池' : '屋頂庭院'}${C.racks ? '，AI 機房' : ''}`,
    `房子：寬 ${SIZES[D.size].w} × 深 ${SIZES[D.size].d} 公尺，五層共 ${n0(C.floors)} 坪，${STYLES[D.style].name}`,
    `樓層：1F ${titleOf(D, 'garage')}，${D.order.map((f, i) => `${i + 2}F ${titleOf(D, f)}`).join('，')}，屋頂${wet ? '泳池' : '庭院'}`, ...(rooms ? [`房間：${rooms}`] : []), ...(colours(D) ? [`配色：${colours(D)}`] : []),
    ...(r ? [`機房：${r}，一共 ${n1(C.kw)} 千瓦`] : []), wet ? `泳池：${POOLS[D.pool.kind].name}，${n1(C.pool.len)} × ${n1(C.pool.w)} 公尺，${n0(C.pool.m3)} 噸，水溫 ${n1(C.water)} 度${hp ? `，${hp}` : ''}` : `屋頂：庭院${tub ? '和按摩浴缸' : ''}`,
    ground(D), ...wires(D, C), `地點：${D.area ? `台中${PLACES[D.area].n}` : '還沒選'}，地 ${n1(C.lot.use)} 坪`, ...extra,
  ].join('\n');
}
