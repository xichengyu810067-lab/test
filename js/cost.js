// 花費、時程、貸款、存款。假設值全部集中在 A，查證到新行情時只改這裡。金額沒特別寫就是「萬元」。
import { SIZES, PING, DEFAULT_ORDER, frame, fixedItems, poolBox, garageZ } from './plan.js';
import { ITEMS } from './catalog.js';
import { resize, setPool, setArea } from './design.js';

export const A = {
  start: { area: 'z14', rc: 20 },
  areas: [ // 每坪單價：大部分成交落在 lo 到 hi，mid 是中位數。zones 是這一帶小塊地會遇到的分區，第一個最常見
    { id: 'z14', name: '北屯十四期', lo: 54, mid: 60, hi: 68, zones: ['r11', 'r1', 'r2'], note: '小塊住宅地成交最多，兩年 54 筆' },
    { id: 'z13', name: '南屯十三期', lo: 53, mid: 61, hi: 68, zones: ['r11', 'r1', 'r2'], note: '離大慶車站近，兩年 33 筆' },
    { id: 'nt', name: '南屯單元二到五', lo: 55, mid: 66, hi: 75, zones: ['r11', 'r1', 'r2'], note: '兩年 36 筆。單元二有些地的容積率只有 120%，地要再大一點' },
    { id: 'sn', name: '水湳經貿園區', lo: 53, mid: 65, hi: 84, zones: ['eco', 'r11'], note: '兩年只有 9 筆' },
    { id: 'z7', name: '七期周邊', lo: 70, mid: 80, hi: 85, zones: ['r2', 'r11', 'r1'], note: '兩年只有 4 筆，很少有小塊地' },
    { id: 'bz', name: '廍子、十期、十一期', lo: 45, mid: 56, hi: 63, zones: ['r2', 'r3', 'r1'], note: '兩年 10 筆，東側靠近車籠埔斷層' },
    { id: 'old', name: '南區、東區', lo: 30, mid: 48, hi: 60, zones: ['r2', 'r3', 'r1'], note: '兩年 19 筆，要先看有沒有舊屋' },
    { id: 'tp', name: '太平、大里', lo: 18, mid: 30, hi: 41, zones: ['tp', 'tpw'], note: '兩年 19 筆，東側要查斷層' },
    { id: 'sl', name: '沙鹿、梧棲', lo: 15, mid: 27, hi: 40, zones: ['h4', 'h2'], note: '兩年 76 筆，梧棲約四成面積是高液化潛勢' },
  ],
  zones: [ // cover 建蔽率、far 容積率、front／rear／side 前後側要退幾公尺、min 最小基地（平方公尺）、minW 最小面寬
    { id: 'r11', name: '第一之一種住宅區', cover: 0.5, far: 1.4, front: 6, rear: 3, side: 0, min: 140, minW: 7, note: '重劃區的透天多半是這種' },
    { id: 'r1', name: '第一種住宅區', cover: 0.5, far: 1.4, front: 6, rear: 3, side: 1.5, min: 140, minW: 7, note: '單側要留 1.5 公尺' },
    { id: 'eco', name: '第一種生態住宅專用區', cover: 0.5, far: 1.4, front: 6, rear: 3, side: 0, min: 150, minW: 7, note: '水湳的小塊地多半是這種' },
    { id: 'r2', name: '第二種住宅區', cover: 0.6, far: 2.2, front: 4, rear: 3, side: 0, note: '有些重劃區的這種地至少要 151 坪才能蓋，買小塊前先確認' },
    { id: 'r3', name: '第三種住宅區', cover: 0.55, far: 2.8, front: 4, rear: 3, side: 0, note: '多在舊市區' },
    { id: 'tp', name: '住宅區', cover: 0.6, far: 1.8, front: 4, rear: 2, side: 0, note: '太平、大里大部分是這種' },
    { id: 'tpw', name: '住宅區，靠大馬路', cover: 0.6, far: 2.4, front: 4, rear: 2, side: 0, note: '離路邊 30 公尺內，太平要臨 20 公尺、大里要臨 15 公尺以上的路' },
    { id: 'h4', name: '第四種住宅區', cover: 0.55, far: 2, front: 4, rear: 2, side: 0, note: '海線平地多半是這種，重劃區可以到 240%' },
    { id: 'h2', name: '第二種住宅區（海線）', cover: 0.5, far: 1.5, front: 4, rear: 2, side: 0, note: '在大肚山坡上' },
  ],
  mech: 0.1, stallArea: 40, // 機電空間不計容積，最多到容積的一成；室內停車位每輛最多 40 平方公尺不計（建築技術規則第 162、60 條）
  areaNote: '2025 到 2026 年的實價登錄，只算整塊出售、30 到 120 坪的住宅地。右邊是照中間單價，買到蓋得下這棟的地大約要多少。',
  timeNote: '找地和審照最難估。地質調查、缺工、變更設計都會再往後拖。',
  rcNote: '台中業者整理的行情是 15 到 18 萬，也有業者報 19 到 22 萬，大片玻璃和格柵還會再加。填報價前先問兩件事：含不含稅，沒含的再加 5%；用的是不是滴水坪，坪的算法不同，單價會差一兩成。',
  growNote: '2026 年 11 月，全國營造物價一年漲了 7%，台中漲 10%。前三年每年只漲 1% 到 2%，所以先抓 4%，地價也一起算漲。',
  applianceNote: '另外算進冷氣、全熱交換器、三台掃拖機、電子鎖、監視器和窗簾，合計約 74 萬。不含車子。',
  method: '坪數用室內尺寸算。營造廠報價用滴水坪，會把外牆、陽台和屋頂樓梯間算進去，所以造價的坪數再加 20%。單價都取中間行情，預備金是造價加裝潢的 15%。泳池只找到一家業者 2015 年的庭院泳池報價，這裡照物價換算到現在，再加上熱泵、吊裝和梁柱補強的預估，誤差會比其他項目大。',
  missing: '車子、停車代金、拆舊屋、地質改良、圍牆和造景、太陽能板，以及蓋房子期間的房租。',
  stall: 150, // 住宅每 150 平方公尺要一個停車位，餘數超過 75 再加一個
  drip: 1.2, // 營造廠用「滴水坪」計價：外牆、陽台、屋頂樓梯間都算，比室內多約 20%
  architect: 0.08, manage: 0.035, survey: 7, neighbor: 6, // 建築師含監造、另請專案管理、鑑界鑽探、鄰房鑑定
  lift: 200, spare: 0.15,
  pool: {
    minLot: 1500, minHomes: 10, // 內政部函釋的設池條件
    roofShare: 0.3, roofLoad: 150, // 屋頂突出物占建築面積的上限、一般屋頂活載重（公斤）
    lane: { base: 130, perM2: 9, pump: 20, keep: [6.5, 0.28], wall: 0.4 }, // 池體含磁磚防水過濾、熱泵、每年保養、兩側池壁合計（公尺）
    jet: { base: 270, perM2: 0, pump: 0, keep: [7, 0], wall: 0, m3: 6.8, tons: 8.5, load: 952 }, // 一體成型逆流池含吊裝和專用電路；水量、滿水重量、每平方公尺重量照原廠規格
    none: { base: 40, perM2: 0, pump: 0, keep: [2, 0], wall: 0.4 }, // 木平台、花台、防水隔熱
    beam: 2, // 結構加強：滿水總重每公噸約 2 萬
    kwCover: 0.167, kwOpen: 0.62, recover: 0.7, // 一月維持 28 度，每平方公尺水面要多少千瓦；機房熱能回收比例
  },
  ai: { // gear 機器、room 機房工程、kw 平均用電（不含冷氣）、bill 每月電費（元，簡易型二段式時間電價）、net 每月網路（元）
    1: { name: '桌上型', what: '兩台桌上型 AI 主機，能跑大型語言模型', gear: 50, room: 25, kw: 0.3, bill: 1100, net: 2500 },
    2: { name: '四卡工作站', what: '一台四張專業顯示卡的工作站，加網路和儲存', gear: 330, room: 100, kw: 1.5, bill: 6200, net: 4600 },
    4: { name: '八卡伺服器', what: '一台八張專業顯示卡的伺服器，冷氣兩套互備', gear: 850, room: 300, kw: 6, bill: 27800, net: 6400 },
  },
  stairs: 4.75, carBay: 9, aiRoom: 3, // 每層樓梯加電梯、車位、機房的坪數，不照整坪裝潢單價算
  grades: {
    basic: { name: '簡單', fit: 6.5, design: 0, manage: 0, what: '每坪 6.5 萬。地板、油漆、衛浴、燈具和基本收納，自己找統包，不請設計師。' },
    mid: { name: '完整', fit: 10, design: 0.7, manage: 0.08, what: '每坪 10 萬，加設計費每坪 7,000 元和 8% 監工。含木作、系統櫃和間接照明。' },
    high: { name: '講究', fit: 18, design: 1.2, manage: 0.08, what: '每坪 18 萬，加設計費每坪 1.2 萬元和 8% 監工。用石材、訂製木作和進口設備。' },
  },
  gearYears: 4, // AI 機器大約幾年換一輪
  ready: { mid: 5508, unit: 49.3 }, // 原市區 2023 年後完工、地 40 到 60 坪的五層電梯透天 19 筆；unit 是登記面積 120 坪以上那三筆（6,200、6,300、6,980 萬）換算每坪的中間值
  appliances: 74, moving: 20, // 圖上沒畫的家電；接水電瓦斯、清潔、搬家
  agent: 0.02, closing: 0.0039, // 仲介費、代書與登記印花（占土地加造價）
  landLoan: 0.5, landLoanBefore: 0.4, buildLoan: 0.5, landRate: 0.034, buildRate: 0.035, rate: 0.03, loanYears: 30, luxury: 5000, luxuryLoan: 0.4, incomeShare: 0.5,
  safeRet: 1.8, safeMonths: 24, growHigh: 7, // 買地前兩年起存款換回定存的利率；保守估法用的漲幅
  phases: [['find', '找地、簽約', 6], ['design', '測量、設計', 8], ['permit', '建照、找營造廠', 6], ['build', '蓋房子', 18], ['use', '使用執照、水電', 3], ['fit', '裝潢', 7], ['move', '通風、搬進去', 2]],
  yearly: { utilities: 4.1, lift: 3, clean: 7.2, guard: 2.4, insure: 1.5, repair: 0.006, houseTax: 3.8, landTax: 0.5 }, // 不含機房的水電瓦斯、電梯、打掃、保全、保險、修繕（占造價）、房屋稅、地價稅
};

const sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0);
export const areaOf = (D) => A.areas.find((a) => a.id === D.area) || A.areas[0];
export const zoneOf = (D) => A.zones.find((z) => z.id === D.zone) || A.zones[0];

// 地要多大：建蔽率、退縮、最小基地和容積都要過。車庫不計容積，機電空間最多再加一成
export const typicalZone = (area) => (A.areas.find((a) => a.id === area) || A.areas[0]).zones[0];
export function lotFor(D, zone = zoneOf(D)) {
  const fr = frame(D.size), d = zone.front + fr.d + zone.rear, all = 5 * fr.area, garage = garageZ(fr) * (fr.f - 1.25), by = (out) => (all - out) / (zone.far * (1 + A.mech));
  const fit = Math.max(fr.w + Math.max(zone.side, 0.4), zone.minW || 0, fr.area / zone.cover / d, (zone.min || 0) / d), edge = fr.w + 0.38; // 左邊離地界差一點就滿 1 公尺時直接補滿，側面才能開窗
  const widen = (w) => (w - edge >= 0.6 && w - edge < 1 ? edge + 1 : w), w = widen(Math.max(fit, by(garage) / d)), area = w * d, gap = w - edge, park = Math.min(fr.f * fr.d, 2 * A.stallArea); // park：一樓左邊整片都當停車位
  return { w, d, front: zone.front, area, use: area / PING, fit: (fit * d) / PING, allow: (area * zone.far) / PING, mech: (area * zone.far * A.mech) / PING, garage: garage / PING, tight: by(garage) / d > fit, small: (widen(Math.max(fit, by(park) / d)) * d) / PING, gap, side: gap > 0.995 }; // side：左邊能不能開窗
}
export const landCost = (D, area) => { const zone = area.id === D.area ? zoneOf(D) : A.zones.find((z) => z.id === (D.kept?.[area.id]?.zone || area.zones[0])), use = lotFor(D, zone).use; return { zone, use, v: use * area.mid }; }; // 這棟蓋在某一區要多少地、多少錢
const stallsFor = (m2) => Math.max(1, Math.floor(m2 / A.stall) + (m2 % A.stall > A.stall / 2 ? 1 : 0));

export function stuffOf(D, floor) { // 家具家電（含廚具、浴缸等固定設備）
  const fr = frame(D.size); if (D.later.includes(floor)) return 0;
  return sum([...D.items[floor], ...fixedItems(floor, fr, D.racks)], (i) => ITEMS[i.t].p);
}

export function compute(D) {
  const fr = frame(D.size), lot = lotFor(D), price = D.landPrice ?? areaOf(D).mid, grade = A.grades[D.grade], ai = A.ai[D.racks];
  const floor = fr.area / PING, floors = floor * 5, billed = floors * A.drip;
  const pool = poolFor(fr, D.pool);
  // 蓋
  const land = lot.use * price, shell = billed * D.rc, lift = A.lift, build = shell + lift + pool.cost;
  const design = build * (A.architect + A.manage) + A.survey + A.neighbor;
  // 裝
  const rooms = ['garage', ...DEFAULT_ORDER].map((k) => { const off = D.later.includes(k), ping = floor - A.stairs - (k === 'garage' ? A.carBay : k === 'ai' ? A.aiRoom : 0); const full = ping * (grade.fit * (1 + grade.manage) + grade.design), stuff = stuffOf(D, k); return { k, off, ping, fit: off ? 0 : full, stuff, rest: off ? full * (1 + A.spare) + stuffOf({ ...D, later: [] }, k) - stuff : 0 }; }); // rest：以後補裝這層要多少，裝潢、預備金加家具
  const fit = sum(rooms, (r) => r.fit), stuff = sum(rooms, (r) => r.stuff) + stuffOf(D, 'pool') + A.appliances;
  // 時程
  let at = 0; const phases = A.phases.map(([id, name, m]) => { const p = { id, name, m, from: at }; at += m; return p; }), months = at, span = (id) => phases.find((p) => p.id === id);
  // 貸款
  const loanLand = land * A.landLoan, loanBuild = shell * A.buildLoan, loan = loanLand + loanBuild, wait = months - span('design').from;
  const interest = (land * A.landRate * (A.landLoanBefore * wait + (A.landLoan - A.landLoanBefore) * (months - span('build').from))) / 12 // 土地：動工前 4 成、動工後 5 成
    + (loanBuild * A.buildRate * (0.5 * span('build').m + months - span('use').from)) / 12; // 造價：施工期間平均動用一半，完工到入住是全額
  const fees = land * A.agent + (land + build) * A.closing + interest + A.moving, spare = (build + fit) * A.spare;
  const rows = [
    { id: 'land', name: '土地', v: land }, { id: 'design', name: '設計監造', v: design }, { id: 'shell', name: '結構外殼', v: shell }, { id: 'lift', name: '電梯', v: lift }, { id: 'pool', name: pool.kind === 'none' ? '屋頂庭院' : '泳池', v: pool.cost },
    { id: 'ai', name: 'AI 機房', v: ai.room + ai.gear }, { id: 'fit', name: '裝潢', v: fit }, { id: 'stuff', name: '家具家電', v: stuff }, { id: 'fees', name: '稅費利息', v: fees }, { id: 'spare', name: '預備金', v: spare },
  ];
  const total = sum(rows, (r) => r.v), own = total - loan, pay = (v, r = A.rate, y = A.loanYears) => (v * (r / 12)) / (1 - (1 + r / 12) ** (-y * 12));
  const C = { fr, lot, stalls: [stallsFor(fr.area * 4), stallsFor(fr.area * 5)], roof: roofUse(fr, pool), price, land, floor, floors, billed, pool, ai, grade, shell, build, design, fit, stuff, rooms, fees, interest, spare, rest: sum(rooms, (r) => r.rest), rows, total, phases, months, loan, loanLand, loanBuild, own, pay: pay(loan) };
  C.span = span; C.year = yearly(D, C); C.heat = heat(C); C.save = saving(D, C, span);
  // 完工轉長期房貸時，土地加造價（那時的價格）超過 5,000 萬，銀行可能照豪宅只貸 4 成
  const S = C.save; C.gap = S.deal > A.luxury ? Math.max(0, S.loan - S.deal * A.luxuryLoan) : 0; C.gapLater = false; C.gapMonth = 0;
  if (C.gap) { const g = saving(D, C, span, C.gap); C.gapMonth = g.month - S.month; if (C.gapMonth < 0.05) { C.gapLater = true; C.gapMonth = (g.after ?? g.month) - (S.after ?? S.month); } } // 最緊的是買地那天時，補貸款只影響買地以後
  C.when = [5, 10, 15, 25].filter((y) => y !== D.money.years).map((years) => { const { month, after, pinch } = saving({ ...D, money: { ...D.money, years } }, C, span); return { years, month, after, pinch }; }); // 換個時間買地，每月要存多少
  C.readyBuy = A.ready.unit * billed; C.ready = C.readyBuy * (1 + A.agent + A.closing) + fit * (1 + A.spare) + stuff - stuffOf(D, 'pool') + ai.room + ai.gear + A.moving; // 買一樣大的現成透天，再裝潢、放機房；屋頂家具不算
  return C;
}

// 泳池的水量和重量。RC 池含底板、池壁、磁磚；none 是照原本選的泳道預留結構，最長到屋頂三成的上限
export function poolFor(fr, p) {
  const b = poolBox(fr, p), q = b || poolBox(fr, { kind: 'lane', len: Math.min(p.len, roofUse(fr, { kind: 'lane' }).best), depth: p.depth }), wet = q.w * q.len, out = q.w + 0.4, long = q.len + 0.4;
  const hold = A.pool[p.kind].tons ?? wet * q.depth + 2.4 * (out * long * 0.25 + 2 * (long + q.w) * 0.2 * (q.depth + 0.2)) + 0.11 * (wet + 2 * (q.w + q.len) * q.depth);
  const K = A.pool[p.kind], area = b ? wet : 0; // K 是這種做法的單價
  return { cost: K.base + K.perM2 * area + K.pump + A.pool.beam * hold, kind: p.kind, len: b?.len || 0, w: b?.w || 0, depth: b?.depth || 0, area, m3: b ? K.m3 ?? wet * q.depth : 0, lane: q.len, hold, load: A.pool[p.kind].load ?? q.depth * 1000 + 820 };
}
// 泳池、樓梯間、電梯間合計不能超過建築面積三成
export function roofUse(fr, pool) {
  const cap = fr.area * A.pool.roofShare, wall = A.pool[pool.kind].wall, house = (fr.w - fr.f) * (fr.stair - fr.nook) + (fr.lift - fr.stair) ** 2, tub = pool.area ? (pool.w + wall) * (pool.len + wall) : 0, best = Math.floor(((cap - house) / (fr.pool.w + A.pool.lane.wall) - A.pool.lane.wall) * 2) / 2;
  return { cap, house, tub, used: house + tub, over: house + tub > cap + 0.01, best };
}

// 機房排出來的熱，冬天能補多少泳池加熱
function heat(C) { const P = A.pool, need = P.kwCover * C.pool.area, open = P.kwOpen * C.pool.area, got = C.ai.kw * P.recover; return { need, open, got, share: need ? got / need : 0 }; }

function yearly(D, C) {
  const y = A.yearly, rows = [
    { id: 'aipower', name: '機房電費', v: (C.ai.bill * 12) / 10000 }, { id: 'home', name: '其他水電網路', v: y.utilities + (C.ai.net * 12) / 10000 }, { id: 'poolup', name: C.pool.kind === 'none' ? '屋頂養護' : '泳池保養', v: A.pool[C.pool.kind].keep[0] + A.pool[C.pool.kind].keep[1] * C.pool.area },
    { id: 'repair', name: '修繕準備', v: C.build * y.repair }, { id: 'clean', name: '打掃和保全', v: y.clean + y.guard }, { id: 'tax', name: '稅和保險', v: (y.houseTax * C.floors) / 137.6 + (y.landTax * C.land) / 3000 + y.insure }, { id: 'liftup', name: '電梯保養', v: y.lift },
  ];
  return { rows, total: sum(rows, (r) => r.v) };
}

// 一個月一個月往前推：每個月存多少，才能撐過買地、蓋房、裝潢每一筆現金
function saving(D, C, span, gap = 0) {
  const { have, years, ret, grow } = D.money, t0 = years * 12, start = span('design').from, up = (t) => (1 + grow / 100) ** (t / 12), flows = [];
  const rate = (t) => 1 + (t > t0 - A.safeMonths ? Math.min(ret, A.safeRet) : ret) / 1200; // 買地前兩年起，錢換回定存
  const put = (id, from, m, v) => { for (let k = 0; k < m; k++) flows.push({ id, t: from + k, v: (v / m) * up(from + k) }); }, at = (id) => t0 + span(id).from - start, contract = C.build * 0.1;
  put('land', t0, 1, C.land * (1 - A.landLoanBefore) + C.fees - C.interest - A.moving); put('design', at('design') + 1, span('design').m + span('permit').m - 1, C.design);
  put('build', at('build'), 1, contract); put('build', at('build') + 1, span('build').m, C.build - contract + C.spare * 0.7);
  const lend = (t, v) => flows.push({ id: 'loan', t, v: -v }), m = span('build').m; lend(at('build'), C.land * (A.landLoan - A.landLoanBefore) * up(t0)); for (let k = 1; k <= m; k++) lend(at('build') + k, (C.loanBuild / m) * up(at('build'))); // 土地補撥照買地時的價格，造價照開工時的合約價核定、分批撥
  put('interest', t0 + 1, C.months - start, C.interest);
  put('fit', at('fit'), span('fit').m, C.fit + C.spare * 0.3); put('stuff', at('move'), 1, C.stuff + C.ai.room + C.ai.gear + A.moving); if (gap) flows.push({ id: 'gap', t: at('fit'), v: gap });
  flows.sort((a, b) => a.t - b.t); const end = at('move') + span('move').m;
  const solve = (from, b0) => { // 從第 from 個月底、手上有 b0 開始，之後每月要存多少，最緊的是哪個月
    let g = 1, ann = 0, out = 0, need = 0, tight = null, k = flows.filter((f) => f.t <= from).length;
    for (let t = from + 1; t <= end; t++) { const q = rate(t); g *= q; ann = ann * q + 1; out *= q; let hit = false; while (k < flows.length && flows[k].t <= t) { out += flows[k++].v; hit = true; } if (hit && (out - b0 * g) / ann > need) { need = (out - b0 * g) / ann; tight = t; } } return { need, tight };
  };
  let { need, tight } = solve(0, have); if (need < 0.05) { need = 0; tight = null; }
  let after = null; if (tight != null && end - tight >= 6) { const s = solve(tight, 0); if (s.need < need - 0.5) after = s.need < 0.05 ? 0 : s.need; } // 過了最緊的那天，之後可以少存
  const line = [{ t: 0, v: have }]; let b = have, k = 0; for (let t = 1; t <= end; t++) { b = b * rate(t) + (after != null && t > tight ? after : need); while (k < flows.length && flows[k].t <= t) b -= flows[k++].v; line.push({ t, v: b }); }
  const phase = tight == null ? null : tight <= t0 ? 'land' : [...C.phases].reverse().find((p) => t0 + p.from - start <= tight).id;
  const first = flows.find((f) => f.id === 'land').v, loan = C.loanLand * up(t0) + C.loanBuild * up(at('build')), pay = (loan * (A.rate / 12)) / (1 - (1 + A.rate / 12) ** (-A.loanYears * 12));
  return { month: need, after, pinch: tight == null ? null : { id: phase, t: tight }, line, t0, end, first, cash: sum(flows, (f) => f.v), loan, pay, up: up(end), deal: C.land * up(t0) + C.build * up(at('build')) };
}
export const saveIf = (D, C, money) => saving({ ...D, money: { ...D.money, ...money } }, C, C.span); // 換一個假設，每月要存多少

// 讓數字變小的辦法：每一項都用同一套公式重算。順序固定，套用過的留在原位，才不會按到下一個
export function trims(D) {
  const tight = D.pool.kind === 'lane' && roofUse(frame('s'), poolFor(frame('s'), D.pool)).over, move = (id, but) => { const a = A.areas.find((x) => x.id === id); return { id: `area-${id}`, name: `地改買在${a.name}`, but, done: D.area === id, apply: (d) => setArea(d, id) }; };
  return [
    move('sl', '離市中心遠，要先查土壤液化'), move('old', '原市區裡最便宜，要先看有沒有舊屋'),
    { id: 'size', name: `房子縮成「${SIZES.s.label}」`, but: tight ? '屋頂放不下泳道，會一起換成原地逆流池' : '', done: D.size === 's', apply: (d) => { resize(d, 's'); if (tight) setPool(d, 'jet'); } },
    { id: 'grade', name: '裝潢先做簡單版', done: D.grade === 'basic', apply: (d) => { d.grade = 'basic'; } },
    { id: 'racks', name: '機房先用桌上型主機', but: '以後要加機櫃，電和冷氣得重做', done: D.racks === 1, apply: (d) => { d.racks = 1; } },
    { id: 'later', name: '影音客房先留毛胚', done: D.later.includes('play'), apply: (d) => { d.later = [...d.later, 'play']; } },
    { id: 'pool', name: '泳池先不蓋，結構留好', done: D.pool.kind === 'none', apply: (d) => setPool(d, 'none') },
  ];
}
export function trimmed(D, t) { const d = structuredClone(D); t.apply(d); return { ...compute(d), D: d }; }
