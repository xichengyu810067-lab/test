// 七個步驟的面板。輸入設計 D、試算 C、畫面狀態 ui，輸出 HTML；會跟著滑桿跳的數字集中在 val()。
import { SIZES, FLOORS, FH, TANK, POOLS, floorName, floorTitle, roomsOf, hasCar } from './plan.js';
import { ITEMS, GROUPS } from './catalog.js';
import { STYLES } from './styles.js';
import { A, areaOf, landCost, poolFor } from './cost.js';
import { LIMITS } from './design.js';
import { SIZE, AREA, POOL, RACK, BUILD, BUILD_MONTHS } from './words.js';
import { USES, lay, roomName } from './rooms.js';
import { floorName as planName, roomsIn } from './replan.js';
import { floorPanel, countSec } from './editor.js';
import { dressPanel } from './dress.js';
import { PARTS, SETS, kitOf, nameOf as colorOf } from './paint.js';
const rack = (D, k) => (D.pool.kind === 'none' ? RACK[k].replace('幫泳池加熱', '燒洗澡水') : RACK[k]);
import { Day, hhmm } from './day.js';
import { DAYS, TITLE_COUNT, almost, vitals } from './script.js';
import { PALS } from './party.js';
import { skyAt } from './sky.js';

export const STAGES = [['dream', '全貌'], ['land', '買地'], ['plan', '格局'], ['build', '蓋房'], ['fit', '裝潢'], ['furnish', '家具'], ['live', '入住']].map(([id, name]) => ({ id, name }));
export const LEVEL = ['1F', '2F', '3F', '4F', '5F', '屋頂']; const ZH = ['一', '二', '三', '四', '五'];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n0 = (v) => Math.round(v).toLocaleString('en-US'); export const n1 = (v) => (Math.round(v * 10) / 10).toLocaleString('en-US');
export const tie = (s) => s.replace(/(\d) (?=[萬億坪年個台樓噸倍元筆層成月日戶度次條公平吋小天步趟杯秒分櫃])/g, '$1\u00a0').replace(/(年|約|共|要|存|剩) (?=\d)/g, '$1\u00a0'); // 數字和單位不拆到兩行
export const wan = (v) => { const a = Math.abs(v); if (a >= 9995) return `${(v / 10000).toFixed(2)} 億`; if (a >= 1000) return `${n0(Math.round(v / 10) * 10)} 萬`; return `${a >= 20 ? n0(v) : n1(v)} 萬`; };
export const keyOf = (D, i) => (i === 5 ? 'pool' : i === 0 ? 'garage' : D.order[i - 1]);
export const titleOf = (D, f, short) => planName(D, f, short) ?? floorName(f, D.pool, short), titleAt = (D, i) => (i === 5 ? floorTitle(5, 'pool', D.pool) : `${LEVEL[i]} ${titleOf(D, keyOf(D, i))}`); // 改過隔間的樓層，名字跟著房間走。名字可能是自己取的，放進 HTML 前要 esc
const off = (D, f) => D.later.includes(f), RISE = 5 * FH + TANK; // RISE：電梯從一樓到泳池甲板的行程

// ---------- 會即時跳動的數字 ----------
const OUT = {
  head: (D, C, ui) => (ui.focus != null ? titleAt(D, ui.focus) : ui.stage === 'live' ? OUT.clock(D, C, ui) : `模擬花費 ${wan(C.total)}`),
  headnote: (D, C, ui) => (ui.focus != null ? (ui.focus !== 5 ? `${n1(C.floor)} 坪` : C.pool.area ? `${D.pool.kind === 'jet' ? '池體' : '水面'} ${n1(C.pool.len)} × ${n1(C.pool.w)} 公尺，水溫 ${n1(C.water)} 度` : '木平台和按摩浴缸')
    : ({ dream: '不用真的付', land: `${areaOf(D).name}，${n1(C.lot.use)} 坪`, plan: `五層樓，${n0(C.floors)} 坪`, build: stepAt(ui.k, D.pool.kind).name, fit: `${STYLES[D.style].name}${kitOf(D.deco) ? `，${SETS[kitOf(D.deco)][0]}配色` : Object.keys(D.deco).length || Object.keys(D.paint).length ? '，加上自己配的' : ''}`, furnish: `家具家電 ${wan(C.stuff)}`, live: OUT.doing(D, C, ui) })[ui.stage]),
  total: (D, C) => wan(C.total), tea: (D, C) => `${wan(C.tea / 10000)}杯`, land: (D, C) => wan(C.land), price: (D, C) => `每坪 ${n0(C.price)} 萬`, lot: (D, C) => `${n1(C.lot.use)} 坪`,
  len: (D, C) => `${n1(C.pool.len)} 公尺`, wide: (D, C) => `${n1(C.pool.w)} 公尺`, depth: (D) => `${D.pool.depth.toFixed(2)} 公尺`, hold: (D, C) => `${n0(C.pool.hold)} 噸`, cars: (D, C) => `${n0(C.pool.hold / 2)} 台`, water: (D, C) => `${n1(C.water)} 度`,
  heat: (D, C) => heatLine(C), warmline: (D, C) => warmLine(C), tub: (D, C) => `${n1(C.tub)} 度`, step: (D, C, ui) => stepAt(ui.k, D.pool.kind).name, stepnote: (D, C, ui) => stepAt(ui.k, D.pool.kind).note, progress: (D, C, ui) => `${OUT.month(D, C, ui)}，${OUT.step(D, C, ui)}`, month: (D, C, ui) => `第 ${Math.max(1, Math.ceil(ui.k * BUILD_MONTHS))} 個月`,
  fit: (D, C) => wan(C.fit), stuff: (D, C) => wan(C.stuff), clock: (D, C, ui) => (ui.now ? hhmm(ui.now.hour) : ''), doing: (D, C, ui) => { const s = ui.now; return !s ? '' : s.riding ? `電梯往${s.riding[1] === 5 ? '屋頂' : ` ${LEVEL[s.riding[1]]}`}` : s.ev.name; }, when: (D, C, ui) => `${OUT.clock(D, C, ui)}，${OUT.doing(D, C, ui)}`, think: (D, C, ui) => (ui.now?.say ? `${ui.now.by < 0 ? '' : `${ui.day.pals[ui.now.by]}：`}${ui.now.say}` : '\u00a0'),
  cap: (D, C, ui) => `第 ${ui.day.n + 1} 天，左起：${(ui.today?.events.find((e) => e.id === 'photo')?.line || [-1]).map((k) => ui.day.pals[k] || '我').join('、')}`,
  warm: (D, C, ui) => `${ui.vital ? ui.vital.water.toFixed(1) : ''} 度`, load: (D, C, ui) => `${ui.vital?.load ?? ''}%`, juice: (D, C, ui) => `${ui.vital?.power ?? ''}%`, rode: (D, C, ui) => `${ui.vital?.floors ?? 0} 層`, go: (D, C, ui) => (ui.day.playing ? '先停一下' : ui.day.over || ui.day.t >= (ui.today?.total ?? 1e9) - 0.05 ? '再過一天' : ui.day.t > 0.5 ? '繼續過' : '開始這一天'), pace: (D, C, ui) => `${ui.day.speed} 倍速`,
  group: (D, C, ui) => { const f = keyOf(D, ui.focus ?? 4), r = D.plans[f] && (lay(f, C.fr).all.find((q) => q.id === ui.room) || lay(f, C.fr).all.reduce((a, b) => (USES[b.u].v > USES[a.u].v ? b : a))); return r ? SORT[r.u] || '客廳' : ({ garage: '車庫', ai: '工作', play: '影音', bed: '臥室', live: '客廳', pool: '屋頂' })[f]; },
};
const SORT = Object.fromEntries(Object.entries({ 臥室: 'bedroom elder guest closet vanity', 小孩: 'kids playground', 衛浴: 'bath spa sauna laundry', 餐廚: 'dining kitchen bar', 和室: 'tea shrine', 影音: 'cinema ktv', 遊戲: 'game mahjong billiards pingpong arcade', 音樂: 'music', 健身: 'gym yoga', 工作: 'studio study den workshop server coffee', 收納: 'storage', 擺設: 'green', 寵物: 'pet', 車庫: 'garage entry' }).flatMap(([g, l]) => l.split(' ').map((u) => [u, g]))); // 進到一層擺家具時，先打開哪一類
export function val(key, D, C, ui) { const [k, id] = key.split(':'); return k === 'row' ? wan(C.rows.find((r) => r.id === id).v) : OUT[k] ? OUT[k](D, C, ui) : ''; }
export const wid = (key, D, C) => (100 * C.rows.find((r) => r.id === key.split(':')[1]).v) / Math.max(...C.rows.map((r) => r.v));
const heatLine = (C) => { const w = C.heat.free, t = n1(w); return !C.server ? '現在沒有機房。到「全棟要幾間」按加號，就會長一間出來。' : !C.pool.area ? `機房的熱拿去燒按摩浴缸，隨時都是 ${n1(C.tub)} 度。` : w >= 32 ? `光靠機房的熱，冬天的池水就有 ${t} 度，這已經是溫泉了。` : w >= 26 ? `光靠機房的熱，冬天的池水就有 ${t} 度，不用抖。` : `光靠機房的熱，冬天的池水是 ${t} 度。想暖一點，上面的水溫自己拉高就好。`; };
const feel = (w) => (w >= 40 ? '泡三分鐘，人就熟了。' : w >= 36 ? '這是溫泉，記得帶毛巾。' : w >= 30 ? '冬天也游到不想上來。' : w >= 26 ? '剛剛好。' : w >= 20 ? '下水前先深呼吸。' : w >= 14 ? '跳下去馬上清醒。' : '冰桶挑戰，不用另外買冰。');
function warmLine({ heat: h, server }) { if (!server) return `${feel(h.water)}${h.pump < 0.05 ? '不加熱就是這個溫度，想幾度就拉到幾度。' : h.water < A.warm.cold ? `要請冰水機來吹，一個月電費約 ${n0(h.cups)} 杯珍奶。` : `熱都是熱泵出的，一個月電費約 ${n0(h.cups)} 杯珍奶。`}`; const n = Math.round(h.share * 10), bill = `一個月電費約 ${n0(h.cups)} 杯珍奶。`; return `${feel(h.water)}${h.auto ? `現在是機房的熱決定的，想幾度就拉到幾度。` : h.pump < 0.05 ? '機房的熱就夠了，熱泵在旁邊休息。' : h.water < A.warm.cold ? `要請冰水機來吹，${bill}` : `${n < 1 ? '熱幾乎都是熱泵出的，' : `機房出${n > 9 ? '九成多' : `${'零一兩三四五六七八九'[n]}成`}的熱，剩下交給熱泵，`}${bill}`}`; } // 誰在燒水、一個月幾杯珍奶
const stepAt = (k, kind) => { const s = BUILD.reduce((a, x) => (k >= x.k ? x : a), BUILD[0]), of = (v) => (typeof v === 'string' ? v : v[kind]); return { name: of(s.name), note: of(s.note) }; }; // 屋頂三種做法，工序不一樣

// ---------- 共用零件 ----------
const out = (k, D, C, ui) => `<output data-out="${k}" aria-live="off">${val(k, D, C, ui)}</output>`;
export const stat = (label, k, D, C, ui) => `<p><b data-out="${k}">${val(k, D, C, ui)}</b><span>${label}</span></p>`;
export const sec = (h, body, note = '') => `<section><h3>${h}</h3>${note ? `<p class="soft">${note}</p>` : ''}${body}</section>`;
export const top = (h, lead) => `<div><h2 tabindex="-1">${h}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}</div>`;
const range = (id, label, path, v, [lo, hi, st], k, D, C, ui, note = '') => `<div class="range"><label for="${id}">${label}</label>${out(k, D, C, ui)}<input type="range" id="${id}" data-set="${path}" data-k="${k}" min="${lo}" max="${hi}" step="${st}" value="${v}"${note ? ` aria-describedby="${id}-note"` : ''}>${note ? `<small id="${id}-note">${note}</small>` : ''}</div>`;
export const seg = (id, act, list, now) => `<div class="seg" role="group">${list.map(([v, n]) => `<button id="${id}-${v}" data-do="${act}" data-v="${v}" aria-pressed="${String(v) === String(now)}">${n}</button>`).join('')}</div>`;
const opt = (group, path, v, on, name, em, text, extra = '', num = false) => `<label for="${group}-${v}"><input type="radio" name="${group}" id="${group}-${v}" data-set="${path}"${num ? ' data-num' : ''} value="${v}"${on ? ' checked' : ''}><b>${name}</b>${em ? `<em>${em}</em>` : ''}<small>${text}</small>${extra}</label>`;
const notes = (list) => `<ul class="notes">${list.map(([ok, t]) => `<li class="${ok ? 'ok' : 'tip'}">${t}</li>`).join('')}</ul>`;
export const undoBtn = (ui, text = '復原') => `<button class="btn" id="undo" data-do="undo"${ui.undo ? '' : ' disabled'}>${text}</button>`;
export const next = (id, ui) => { const i = STAGES.findIndex((s) => s.id === id), a = STAGES[i - 1], b = STAGES[i + 1]; return `<div class="next">${a ? `<button class="btn" id="to-${a.id}" data-do="go" data-v="${a.id}">回${a.name}</button>` : '<span></span>'}${id === 'furnish' && ui.focus != null ? '' : undoBtn(ui)}${b ? `<button class="btn go" id="to-${b.id}" data-do="go" data-v="${b.id}">接著${b.name}</button>` : '<span></span>'}</div>`; };
const temps = (D, C, ui) => `${C.pool.area ? `${range('poolTemp', '泳池水溫', 'pool.temp', C.water, LIMITS.temp, 'water', D, C, ui, `<span data-out="warmline">${warmLine(C)}</span>`)}${C.heat.auto ? '' : `<div class="row"><button class="btn" id="warm-auto" data-do="warmAuto">${C.server ? '交給機房決定' : '不加熱'}</button></div>`}` : ''}${Object.keys(D.items).some((f) => !off(D, f) && D.items[f].some((i) => i.t === 'hottub')) ? range('tubTemp', '按摩浴缸水溫', 'pool.tub', C.tub, LIMITS.tub, 'tub', D, C, ui) : ''}`; // 想幾度就幾度
const empties = (D) => ['live', 'bed', 'play', 'ai'].filter((f) => off(D, f)), nameOf = (D, f) => (f === 'ai' && !D.plans.ai ? '工作室' : titleOf(D, f));
const hollow = (D) => (D.later.length ? `<section class="empty"><p>${empties(D).map((f) => esc(nameOf(D, f))).join('、')}還空著，住起來會有回音。</p><div class="row"><button class="btn" id="fill" data-do="fill">全部裝好</button></div></section>` : '');

// ---------- 樓層怎麼排 ----------
function rides(D, C) { const T = new Day(D, C, 0, DAYS.normal.run, { kind: 'normal' }); return T.tally(T.total).floors; } // 真的過一個平常日，看電梯坐幾層
// 改過隔間以後，住起來會怎樣
const SLEEP = ['bedroom', 'kids', 'elder', 'guest'], LOUD = ['ktv', 'music', 'playground', 'pingpong', 'cinema'], WETS = ['bath', 'spa', 'sauna', 'laundry', 'kitchen'];
function around(D, C) {
  const R = roomsIn(D), at = (f) => (f === 'garage' ? 0 : D.order.indexOf(f) + 1), of = (l) => R.filter((q) => l.includes(q.r.u)), wet = D.pool.kind !== 'none', list = [], S = C.server, near = (a, b) => Math.abs(at(a.floor) - at(b.floor)), call = (q) => esc(q.r.n || USES[q.r.u].n), box = (q) => lay(q.floor, C.fr).all.find((r) => r.id === q.r.id).main, stack = (a, b) => { const [p, q] = [box(a), box(b)]; return Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.6 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.6; }; // stack：上下疊在一起
  const beds = of(SLEEP), kitchens = of(['kitchen']), loud = of(LOUD).map((q) => [q, beds.find((b) => near(q, b) === 1 && stack(q, b)) || beds.find((b) => b.floor === q.floor)]).find((x) => x[1]), washes = of(['bath', 'spa']).length;
  if (S) {
    const room = { floor: S, r: lay(S, C.fr).L.find((r) => r.u === 'server') }, i = at(S), above = of(WETS).find((q) => at(q.floor) === i + 1 && stack(room, q)), by = beds.find((b) => near(room, b) < 2);
    list.push(i === 4 ? [0, wet ? '機房這層就在泳池下面。哪天漏水，AI 會先學會游泳。' : '機房就在屋頂正下方，全棟夏天最熱的就是它。'] : above ? [0, `機房樓上是${call(above)}。水和伺服器只隔一層樓板，很刺激。`] : [1, '機房正上方沒有用水的房間，伺服器很安心。']);
    if (by) list.push(D.racks === 1 ? [1, `${call(by)}離機房很近，還好桌上型很安靜。`] : [0, `${call(by)}離機房很近，每晚聽風扇聲入睡，就當白噪音。`]);
  } else list.push([1, '全棟沒有機房，晚上安靜到聽得見冰箱。']);
  if (loud) list.push([0, `${call(loud[0])}${loud[0].floor === loud[1].floor ? `和${call(loud[1])}在同一層` : `就在${call(loud[1])}${at(loud[0].floor) > at(loud[1].floor) ? '樓上' : '樓下'}`}，想睡的人要先投票。`]);
  if (!beds.length) list.push([0, '全棟沒有臥室，今晚睡沙發或睡袋。']); else list.push(washes >= beds.length ? [1, `${beds.length} 間臥室配 ${washes} 間衛浴，早上不用排隊。`] : [0, `${beds.length} 間臥室只有 ${washes} 間衛浴，早上要抽號碼牌。`]);
  if (!kitchens.length) list.push([0, '沒有廚房，外送員會變成你最熟的朋友。']); else { const k = Math.max(...kitchens.map((q) => at(q.floor))); list.push(k === 4 ? [1, `廚房在最上面一層，${wet ? '游完泳' : '曬完太陽'}下樓就有冰箱。`] : [0, `從屋頂下來，要搭 ${5 - k} 層樓才找得到冰箱。`]); }
  if (!of(['laundry']).length) list.push([0, '沒有洗衣間，髒衣服會自己疊成一座山。']); if (!hasCar(C.fr)) list.push([1, '一樓沒有車庫，電動車先停在想像裡。']);
  list.push([1, `照這樣排，平常過一天電梯大約坐 ${rides(D, C)} 層。`]); return list;
}
export function advice(D, C) {
  if (Object.keys(D.plans).length) return around(D, C);
  const at = (f) => D.order.indexOf(f), ai = at('ai'), above = D.order[ai + 1], list = [], name = (i) => `${ZH[i + 1]}樓`, wet = D.pool.kind !== 'none';
  list.push(ai === 3 ? [0, wet ? '機房這層就在泳池下面。哪天漏水，AI 會先學會游泳。' : '機房就在屋頂正下方，全棟夏天最熱的就是它。'] : above === 'bed' ? [0, '機房樓上是主臥的湯屋。泡澡水和伺服器只隔一層樓板，很刺激。'] : above === 'live' ? [0, '機房樓上是廚房，端湯的時候手要穩。'] : [1, '機房樓上是劇院，沒有水管經過，伺服器很安心。']);
  if (ai === 0) list.push([1, '機房在二樓，新機器搬一層就到。']); else if (ai < 3) list.push([1, `機房在${name(ai)}，新機器搭電梯上去就好。`]);
  list.push(Math.abs(at('bed') - ai) === 1 ? D.racks === 1 ? [1, '主臥緊鄰機房，還好桌上型很安靜，不會吵。'] : [0, '主臥緊鄰機房，每晚聽風扇聲入睡，就當白噪音。'] : [1, '主臥和機房隔開了，晚上很安靜。']);
  if (at('play') === 3 && wet) list.push([1, '影音客房就在泳池下面，看海洋紀錄片特別有臨場感。']);
  if (at('bed') === 3) list.push([1, `主臥在最上面一層，起床搭一層樓就能${wet ? '跳水' : '曬太陽'}。`]);
  list.push(at('live') === 3 ? [1, `客餐廚在最上面一層，${wet ? '游完泳' : '曬完太陽'}下樓就有冰箱。`] : [0, `客餐廚在${name(at('live'))}，從屋頂下來要搭 ${4 - at('live')} 層樓才找得到吃的。`]);
  list.push([1, `照這樣排，平常過一天電梯大約坐 ${rides(D, C)} 層。`]); return list;
}

// ---------- 屋頂、水溫、機房 ----------
const roofSec = (D, C, ui) => { const lane = D.pool.kind === 'lane'; return sec('屋頂要哪一種', `<div class="opts">${Object.entries(POOLS).map(([k, p]) => opt('pool', 'pool.kind', k, D.pool.kind === k, p.name, `約 ${wan(poolFor(C.fr, { ...D.pool, kind: k }).cost)}`, POOL[k])).join('')}</div>${lane ? `${range('poolLen', '長度', 'pool.len', C.pool.len, [LIMITS.len[0], C.fr.pool.maxL, LIMITS.len[2]], 'len', D, C, ui)}${range('poolWide', '寬度', 'pool.w', C.pool.w, [LIMITS.w[0], C.fr.pool.maxW, LIMITS.w[2]], 'wide', D, C, ui)}${range('poolDepth', '水深', 'pool.depth', D.pool.depth, LIMITS.depth, 'depth', D, C, ui)}` : ''}${C.pool.area ? `<div class="sum">${stat('裝滿水的總重', 'hold', D, C, ui)}${stat('大約等於幾台休旅車', 'cars', D, C, ui)}</div>` : ''}`); };
const heatSec = (D, C, ui) => { const t = temps(D, C, ui); return t && sec('水要多熱', t); };
export const racksSec = (D, C, ui) => sec('機房多大', C.server ? `<div class="opts">${Object.entries(A.ai).map(([k, a]) => opt('racks', 'racks', k, D.racks === +k, a.name, `約 ${wan(a.gear + a.room)}`, rack(D, k), '', true)).join('')}</div><p data-out="heat">${val('heat', D, C, ui)}</p>${C.pool.area ? '<p class="soft">圖上的珊瑚色管子，就是把熱送上屋頂的水管。</p>' : ''}` : `<p>${heatLine(C)}</p>`);
function inside(D, C, f) { // 這一層有哪些房間
  if (off(D, f) && !D.plans[f]) return C.server === f ? '還空著，機房照常' : '還空著'; if (!D.plans[f]) return [...new Set(roomsOf(f, D.pool, C.fr).filter((r) => r[4] !== 1).map((r) => r[0]))].join('、');
  const n = {}; for (const r of lay(f, C.fr).all) if (!['pipe', 'hall', 'empty', 'power'].includes(r.u) || r.n) n[roomName(r)] = (n[roomName(r)] || 0) + 1; return `${esc(Object.entries(n).map(([k, v]) => (v > 1 ? `${k} ${v} 間` : k)).join('、') || '一整片空地')}${off(D, f) ? '（還沒擺家具）' : ''}`;
}

// ---------- 七個面板 ----------
export const PANELS = {
  dream: (D, C, ui) => `${top(`台中五層透天，有${C.server ? ' AI 機房和' : ''}屋頂${D.pool.kind === 'none' ? '庭院' : '泳池'}`, '這是模擬，不用真的蓋。想怎麼改就怎麼改，改壞了按復原就好。')}
    <div class="row"><button class="btn go" id="begin" data-do="go" data-v="land">從買地開始</button><button class="btn" id="movein" data-do="go" data-v="live">直接住進去過一天</button></div>
    ${hollow(D)}
    <div class="sum">${stat('模擬花費，不用真的付', 'total', D, C, ui)}${stat('換成珍奶，一杯 60 元', 'tea', D, C, ui)}<p><b>${n1(RISE)} 公尺</b><span>電梯從車庫到屋頂</span></p></div>
    ${sec('錢花在哪', `<ul class="bars">${C.rows.map((r) => `<li${r.v === Math.max(...C.rows.map((x) => x.v)) ? ' class="hot"' : ''}><span>${r.name}</span><i data-w="row:${r.id}"></i><output data-out="row:${r.id}" aria-live="off"></output></li>`).join('')}</ul>`)}${next('dream', ui)}`,
  land: (D, C, ui) => { const here = areaOf(D);
    return `${top('想住在台中哪裡', '選一區，地就圈好了。紅線是你的地，白線是之後的房子。')}
    ${sec('房子多大', `${seg('size', 'size', Object.entries(SIZES).map(([k, s]) => [k, s.label]), D.size)}<p class="soft">寬 ${SIZES[D.size].w} 公尺、深 ${SIZES[D.size].d} 公尺，五層共 ${n0(C.floors)} 坪。${SIZE[D.size]}</p>`)}
    ${sec('哪一區', `<div class="opts">${A.areas.map((a) => opt('area', 'area', a.id, D.area === a.id, a.name, `約 ${D.area === a.id ? out('land', D, C, ui) : wan(landCost(D, a).v)}`, AREA[a.id])).join('')}</div>`)}
    <section>${range('landPrice', '一坪喊多少', 'landPrice', C.price, LIMITS.landPrice, 'price', D, C, ui, `${here.name}大概是 ${n0(here.lo)} 到 ${n0(here.hi)} 萬，開價隨你。`)}<div class="sum">${stat('地有多大', 'lot', D, C, ui)}${stat('這塊地的模擬花費', 'land', D, C, ui)}</div></section>${next('land', ui)}`; },
  plan: (D, C, ui) => { if (ui.focus === 5) return `${top(titleAt(D, 5), '屋頂要泡水還是要乘涼，在這裡決定。')}${roofSec(D, C, ui)}${heatSec(D, C, ui)}<div class="next"><button class="btn" id="to-all" data-do="floor" data-v="all">回整棟</button>${undoBtn(ui)}<button class="btn go" id="to-furnish" data-do="go" data-v="furnish">去擺家具</button></div>`; if (ui.focus != null) return floorPanel(D, C, ui);
    const rows = [[5, 'pool'], ...[3, 2, 1, 0].map((i) => [i + 1, D.order[i]]), [0, 'garage']];
    return `${top('每一層都自己隔', '點一層進去，要隔幾間、每間做什麼都隨你。按箭頭可以上下換樓層。')}
    <section><h3>選一層來改</h3><ul class="stack">${rows.map(([l, f]) => { const fixed = FLOORS[f].fixed, i = l - 1, name = esc(titleOf(D, f)); return `<li${fixed ? ' class="lock"' : ''}><i>${l === 5 ? 'R' : l + 1}</i><button class="go-in" id="in-${l}" data-do="floor" data-v="${l}"><b>${name}</b><small>${inside(D, C, f)}</small><em>${l === 5 ? '換屋頂' : '改隔間'}</em></button>${fixed ? '' : `<span class="mv"><button id="up-${f}" data-do="up" data-v="${i}" aria-label="${name}往上移"${i === 3 ? ' disabled' : ''}>↑</button><button id="down-${f}" data-do="down" data-v="${i}" aria-label="${name}往下移"${i === 0 ? ' disabled' : ''}>↓</button></span>`}</li>`; }).join('')}</ul>${notes(advice(D, C))}</section>
    ${countSec(D, ui)}${roofSec(D, C, ui)}${heatSec(D, C, ui)}${racksSec(D, C, ui)}${next('plan', ui)}`; },
  build: (D, C, ui) => `${top(C.pool.area ? '從空地蓋到泳池放水' : '從空地蓋到屋頂庭院', '真的蓋要一年半，這裡只要十一秒。')}
    <section><div class="range"><label for="k" data-out="step"></label><output data-out="month" aria-live="off"></output><input type="range" id="k" data-set="ui.k" data-k="progress" min="0" max="100" step="1" value="${Math.round(ui.k * 100)}"><small data-out="stepnote"></small></div><div class="row"><button class="btn go" id="play" data-do="play">${ui.playing ? '停在這裡' : ui.k >= 0.99 ? '再蓋一次' : ui.k > 0.01 ? '繼續蓋' : '開始蓋'}</button></div></section>${next('build', ui)}`,
  fit: (D, C, ui) => dressPanel(D, C, ui),
  furnish: (D, C, ui) => {
    const chips = `<div class="chips" role="group" aria-label="選樓層">${[5, 4, 3, 2, 1, 0].map((i) => `<button id="fl-${i}" data-do="floor" data-v="${i}" aria-pressed="${ui.focus === i}">${i === 5 ? 'R' : i + 1} ${esc(titleOf(D, keyOf(D, i), 1))}</button>`).join('')}</div>`, sum = `<div class="sum">${stat('家具家電合計', 'stuff', D, C, ui)}</div>`;
    if (ui.focus == null) return `${top('家具自己擺', '選一層進去，拖曳家具就能移動。')}${chips}${sum}${next('furnish', ui)}`;
    const f = keyOf(D, ui.focus), list = D.items[f], bad = Object.keys(ui.bad).length;
    if (off(D, f)) return `${top('家具自己擺', '選一層進去，拖曳家具就能移動。')}${chips}<p>${esc(nameOf(D, f))}還空著，${f === C.server ? '伺服器機房照常。' : '現在只有回音。'}</p><div class="row"><button class="btn go" id="now-here" data-do="later" data-v="${f}:0">把這層裝好，連家具約 ${wan(C.rooms.find((x) => x.k === f).rest)}</button><button class="btn" id="rewall" data-do="rewall">自己隔這一層</button></div>${sum}${next('furnish', ui)}`;
    const kinds = GROUPS.map((g) => [g, Object.entries(ITEMS).filter(([, i]) => i.g === g && !i.fix)]);
    return `${top('家具自己擺', '在圖上拖曳，靠近牆會自動貼齊。選到之後可以轉向、複製或刪除，也能按箭頭一點一點移。')}${chips}
    ${sec(esc(titleAt(D, ui.focus)), `${bad ? `<p class="flag">有 ${bad} 件卡住了，清單裡標成橘色。</p>` : ''}<ul class="list">${list.map((i) => `<li><button id="it-${i.id}" data-do="pick" data-v="${i.id}" aria-pressed="${i.id === ui.sel}">${ITEMS[i.t].n}${ui.bad[i.id] ? `<small class="bad">${ui.bad[i.id]}</small>` : ''}</button><span>${size(i.t)}　${ITEMS[i.t].p ? wan(ITEMS[i.t].p) : '不計價'}</span></li>`).join('') || '<li>這層還沒有家具</li>'}</ul><div class="row">${undoBtn(ui)}<button class="btn" id="redo" data-do="redo"${ui.redo ? '' : ' disabled'}>重做</button><button class="btn" id="tidy" data-do="tidy">${D.plans[f] ? '整層幫我重擺' : '恢復這層原本的擺法'}</button>${ui.focus < 5 ? '<button class="btn" id="rewall" data-do="rewall">改這層的隔間</button>' : ''}</div>`)}
    ${sec('加一件', `<div class="chips" role="group" aria-label="家具分類">${kinds.map(([g]) => `<button id="g-${GROUPS.indexOf(g)}" data-do="group" data-v="${g}" aria-pressed="${g === ui.group}">${g}</button>`).join('')}</div><div class="pick">${(kinds.find(([g]) => g === ui.group) || kinds[0])[1].map(([t, i]) => `<button id="add-${t}" data-do="add" data-v="${t}">${i.n}<span>${i.p ? wan(i.p) : ''}</span><small>${size(t)}</small></button>`).join('')}</div>`)}
    ${sum}${next('furnish', ui)}`;
  },
  live: (D, C, ui) => { const { day, today: T } = ui, kind = DAYS[day.kind], E = T.events, lv = (e) => LEVEL[e.level], hours = [8, 12, 16, 20, 24].filter((h) => h - T.start > 1);
    return `${top('住進去過一天', day.over ? '' : `${T.crew.length ? '家裡有什麼，就玩什麼' : '你擺成怎樣，就怎樣住'}，${T.total % 60 > 44 ? `快${'一兩三四'[Math.floor(T.total / 60)]}分鐘` : `${'一兩三四'[Math.max(0, Math.floor(T.total / 60) - 1)]}分多鐘`}過完。`)}
    <section class="live">${day.over ? ending(D, C, ui) : `<div class="keys"><button class="btn" id="prev" data-do="jump" data-v="-1">上一件</button><button class="btn go" id="live-go" data-do="live" data-out="go">${val('go', D, C, ui)}</button><button class="btn" id="next" data-do="jump" data-v="1">下一件</button><button class="btn" id="pace" data-do="pace" data-out="pace">${val('pace', D, C, ui)}</button></div>${day.invite && day.kind !== 'party' ? '<div class="row"><button class="btn" id="invite" data-do="kind" data-v="party">叫朋友來開趴</button></div>' : ''}`}
      <div class="trip" id="trip" style="--sky:linear-gradient(90deg,${sky(T)})">${track(T)}<input type="range" id="hour" data-set="ui.hour" data-k="when" aria-label="今天幾點" min="${T.start}" max="${T.end}" step="0.05" value="${ui.hour}"><div class="hours" aria-hidden="true">${hours.map((h) => `<i style="left:${(100 * (h - T.start)) / (T.end - T.start)}%">${h}</i>`).join('')}</div></div>
      <p class="think" data-out="think"></p>
      <div class="sum four${C.server ? '' : ' three'}">${stat(C.pool.area ? '池水' : '熱水', 'warm', D, C, ui)}${C.server ? stat('機櫃在忙', 'load', D, C, ui) : ''}${stat(T.crew.length ? '社交電量' : '你的電量', 'juice', D, C, ui)}${stat('電梯坐了', 'rode', D, C, ui)}</div>${temps(D, C, ui)}</section>
    ${sec('換一種日子', `${seg('kind', 'kind', Object.entries(DAYS).map(([k, v]) => [k, v.name]), day.kind)}<p class="soft">${kind.note}</p>`)}
    ${T.crew.length ? sec('今天的客人', `<div class="pals">${PALS.map((p, i) => `<label for="pal-${i}"><span><i style="background:${p.shirt}"></i>${p.job}</span><input id="pal-${i}" data-pal="${i}" value="${esc(day.pals[i])}" maxlength="12" autocomplete="off" spellcheck="false" enterkeyhint="done"></label>`).join('')}</div>`, '改成你朋友的名字，他們就會來。名字只記在這台裝置。') : ''}
    ${hollow(D)}
    ${sec('今天的行程', `<ol class="list plan" id="plan">${E.map((e, i) => `<li><button id="ev-${i}" data-do="event" data-v="${i}"><time>${hhmm(e.h)}</time>${e.name}</button><span>${lv(e)}</span></li>`).join('')}</ol>`, '點一件，直接跳到那時候。')}
    ${day.had.length ? sec('拿過的稱號', `<ul class="medals">${day.had.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`, `住了 ${day.n + (day.over ? 1 : 0)} 天，拿到 ${day.had.length} 個，一共有 ${TITLE_COUNT} 個。換換家具、樓層或日子，會出現別的。`) : ''}
    ${sec('帶走這棟', '<div class="row"><button class="btn" id="copy" data-do="copy">複製房子介紹</button></div><textarea id="plain" rows="8" readonly hidden aria-label="房子介紹"></textarea>', '可以貼給朋友看。')}
    ${sec('從頭來過', '<div class="row"><button class="btn" id="restart" data-do="restart">清掉修改，回到最初的設計</button></div>')}${next('live', ui)}`; },
};
const sky = (T) => Array.from({ length: 19 }, (_, k) => { const v = skyAt(T.start + ((T.end - T.start) * k) / 18, T.storm); return k > 10 || k < 2 ? v.b : v.a; }).join(','); // 時間軸的底色就是那個時刻的天空
// 今天在哪幾層樓跑：橫軸是時間，縱軸是樓層
function track(T) {
  const X = (h) => ((100 * (h - T.start)) / (T.end - T.start)).toFixed(2), Y = (i) => 57 - i * 10.4; let d = `M0 ${Y(T.events[0].level)}`; for (const e of T.events) d += `H${X(e.h)}V${Y(e.level)}`; d += 'H100';
  const line = `<svg viewBox="0 0 100 62" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
  return `<div class="track"><span>R</span><span>1</span><div>${line}${line}</div></div>`;
}
// 一天結束：稱號、今天的數字、差一點點就怎樣
function ending(D, C, ui) {
  const T = ui.today, { title, v, was } = ui.day.over, tip = almost(T, ui.day.kind), bits = [`電梯坐了 ${v.floors} 層`, C.pool.area && T.events.some((e) => e.id === 'swim') ? `池水 ${n1(C.water)} 度` : '', T.left == null ? '' : T.left >= 0 ? `垃圾車剩 ${T.left.toFixed(1)} 秒` : `垃圾車差 ${(-T.left).toFixed(1)} 秒`, T.ups ? `停電 ${T.out} 分鐘` : '', T.cups ? `收了 ${T.cups} 個杯子` : ''].filter(Boolean);
  const photo = ui.album ? `<figure class="pola"><img src="${ui.album}" width="960" height="720" alt="你和三個朋友在屋頂的合照"><figcaption data-out="cap">${esc(val('cap', D, C, ui))}</figcaption></figure>${ui.nosave ? '' : '<button class="btn" id="album" data-do="album">存下這張</button>'}` : '';
  return `<div class="card">${photo}<p>今天的稱號</p><h3>${esc(title)}</h3><p>${bits.join('，')}。${was != null && was !== v.floors ? `上次電梯坐了 ${was} 層。` : ''}</p><div class="row"><button class="btn go" id="live-go" data-do="live">再過一天</button>${ui.day.over.next ? `<button class="btn" id="other" data-do="kind" data-v="${ui.day.over.next}">換${DAYS[ui.day.over.next].name}</button>` : ''}${tip ? `<button class="btn" id="tip" data-do="go" data-v="${tip[2]}" data-at="${tip[3] || ''}">${tip[1]}</button>` : ''}</div>${tip ? `<p>${tip[0]}</p>` : ''}</div>`;
}
export const fitted = (D, f, was, C) => `${esc(nameOf(D, f))}裝好了，模擬花費從 ${wan(was)}變成 ${wan(C.total)}。`;
const size = (t) => ITEMS[t].s.slice(0, 2).map((v) => n0(v * 100)).join(' × ');

// ---------- 外框 ----------
export const stepsHTML = (now) => { const k = STAGES.findIndex((s) => s.id === now); return STAGES.map((s, i) => `<button id="s-${s.id}" data-do="go" data-v="${s.id}"${i === k ? ' aria-current="step"' : i < k ? ' class="past"' : ''}>${s.name}</button>`).join(''); };
export const liftHTML = (D, ui) => [5, 4, 3, 2, 1, 0].map((i) => { const f = keyOf(D, i), live = ui.stage === 'live'; return `<button id="l-${i}" data-do="${live ? 'visit' : 'floor'}" data-v="${i}" ${live ? `aria-current="${ui.now?.f === i ? 'location' : 'false'}"` : `aria-pressed="${ui.focus === i}"`} aria-label="${LEVEL[i]} ${esc(titleOf(D, f))}${live ? '，看在這裡做什麼' : ''}"><i>${i === 5 ? 'R' : i + 1}</i><span>${esc(titleOf(D, f, 1))}</span></button>`; }).join('') + (ui.stage === 'live' ? '' : `<button id="l-all" data-do="floor" data-v="all" aria-pressed="${ui.focus == null}" aria-label="看整棟"><i>全</i><span>整棟</span></button>`);
export const whoHTML = (i, bad) => `<b>${ITEMS[i.t].n}</b>${bad ? `<span class="bad">${esc(bad)}</span>` : ''}`;
export const EDIT = `<div class="tray" id="tray" role="group" aria-label="換色" hidden></div><div class="bar"><span class="who"></span><button id="e-dye" data-do="tray" aria-expanded="false" aria-controls="tray">換色</button><span class="mv" role="group" aria-label="一次移 10 公分">${[['left', '←', '左'], ['up', '↑', '上'], ['down', '↓', '下'], ['right', '→', '右']].map(([v, t, n]) => `<button id="e-${v}" data-do="nudge" data-v="${v}" aria-label="往${n}移">${t}</button>`).join('')}</span><button id="e-rot" data-do="rot">轉向</button><button id="e-dup" data-do="dup">複製</button><button id="e-del" data-do="del">刪除</button><button id="e-ok" data-do="none">完成</button></div>`;
export const hint = (ui, D) => (ui.stage === 'live' ? (ui.day.follow ? '點小人會說話' : '點一層樓，看在那裡做什麼') : ui.stage === 'furnish' && ui.focus != null ? (!off(D, keyOf(D, ui.focus)) ? '拖曳家具移動，拖曳空白處旋轉' : keyOf(D, ui.focus) === 'ai' && !D.plans.ai ? '工作室還空著，機房照常' : '這層還空著') : ui.stage === 'plan' && ui.focus != null && ui.focus < 5 ? '點房間來改，點外面回到整棟' : ui.stage === 'fit' && ui.focus != null && ui.focus < 5 && !off(D, keyOf(D, ui.focus)) ? '點房間換地板和牆，點外面回到整棟' : ui.focus != null ? '點空白處回到整棟' : ui.stage === 'land' ? '白線是房子，紅線是你的地' : ui.stage === 'build' ? '拖曳可以繞著工地看' : '拖曳旋轉，點一層樓進去看');

const colours = (D) => { const kit = kitOf(D.deco), own = Object.entries(D.deco).map(([k, v]) => `${PARTS[k].name}${colorOf(v)}`), rooms = Object.values(D.paint).reduce((n, p) => n + Object.keys(p).length, 0), things = Object.values(D.items).flat().filter((i) => i.c || i.c2).length; return [kit ? `${SETS[kit][0]}那一套` : own.length > 6 ? `${own.slice(0, 6).join('、')}等 ${own.length} 樣` : own.join('、'), rooms ? `${rooms} 間自己挑地板或牆` : '', things ? `${things} 件家具換過顏色` : ''].filter(Boolean).join('，'); }; // 自己配了哪些顏色
const tally = (D) => { const n = {}; for (const { r } of roomsIn(D)) if (!['pipe', 'hall', 'empty', 'power', 'entry'].includes(r.u)) { const k = USES[r.u].n; n[k] = (n[k] || 0) + 1; } return Object.entries(n).map(([k, v]) => `${k} ${v}`).join('、'); }; // 全棟有哪些房間，各幾間
export function summary(D, C, title = '') {
  const S = STYLES[D.style], wet = C.pool.area > 0; return [
    `我未來的房子（模擬）：台中五層電梯透天，${wet ? '屋頂泳池' : '屋頂庭院'}${C.server ? '，AI 機房' : ''}`,
    `地點：${areaOf(D).name}，${n1(C.lot.use)} 坪`,
    `房子：寬 ${SIZES[D.size].w} × 深 ${SIZES[D.size].d} 公尺，五層共 ${n0(C.floors)} 坪，${S.name}`,
    `樓層：1F ${titleOf(D, 'garage')}，${D.order.map((f, i) => `${i + 2}F ${titleOf(D, f)}${off(D, f) ? '（還空著）' : ''}`).join('，')}，屋頂${wet ? '泳池' : '庭院'}`, ...(Object.keys(D.plans).length ? [`房間：${tally(D)}`] : []), ...(colours(D) ? [`配色：${colours(D)}`] : []),
    wet ? `泳池：${POOLS[D.pool.kind].name}，${n1(C.pool.len)} × ${n1(C.pool.w)} 公尺，${n0(C.pool.hold)} 噸，水溫 ${n1(C.water)} 度` : `屋頂：庭院${D.items.pool.some((i) => i.t === 'hottub') ? `和按摩浴缸，水溫 ${n1(C.water)} 度` : ''}`,
    ...(C.server ? [`機房：${rack(D, D.racks)}`] : []), `模擬花費：${wan(C.total)}，等於 ${wan(C.tea / 10000)}杯珍奶`, ...(title ? [`住進去過了一天，稱號：${title}`] : []),
  ].join('\n');
}
