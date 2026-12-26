// 會跟著滑桿、時間一直跳的數字。畫面上每個 data-out 對到這裡的一個名字，拉的時候只換字，不重畫面板。
import { SIZES } from './plan.js';
import { ITEMS } from './catalog.js';
import { STYLES } from './styles.js';
import { SETS, kitOf } from './paint.js';
import { hhmm } from './day.js';
import { HEAT, power } from './sim.js';
import { PLACES } from './places.js';
import { LEVEL, titleAt, keyOf, rackCount } from './stations.js';
import { n0, n1, wan } from './ui.js';

const taste = (D) => { const k = kitOf(D.deco); return `${STYLES[D.style].name}${k ? `，${SETS[k][0]}配色` : Object.keys(D.deco).length || Object.keys(D.paint).length ? '，加上自己配的' : ''}`; };
const heads = {
  all: (D, C) => [`五層樓，${n0(C.floors)} 坪`, taste(D)], land: (D, C) => [PLACES[D.area]?.n || '還沒選地點', `地 ${n1(C.lot.use)} 坪`],
  cost: (D, C, ui) => [ui.bill ? OUT.total(D, C, ui) : '還沒算', !ui.bill ? '' : ui.show ? OUT.step(D, C, ui) : ui.bill.none ? '還沒算土地' : `${PLACES[D.area].n}，地 ${n1(C.lot.use)} 坪`], live: (D, C, ui) => [OUT.clock(D, C, ui), OUT.doing(D, C, ui)],
  roof: (D, C, ui) => [titleAt(D, 5), C.pool.area ? `${D.pool.kind === 'jet' ? '池體' : '水面'} ${n1(C.pool.len)} × ${n1(C.pool.w)} 公尺，水溫 ${n1(C.water)} 度` : D.items.pool.some((i) => i.t === 'hottub') ? '木平台和按摩浴缸' : D.items.pool.length ? '木平台和花台' : '還空著'],
  floor: (D, C, ui) => { const n = rackCount(D, keyOf(D, ui.at)), kw = C.rooms.filter((q) => q.floor === keyOf(D, ui.at)).reduce((a, q) => a + q.kw, 0); return [titleAt(D, ui.at), n ? `${n} 櫃，${n1(kw)} 千瓦` : `${n1(C.floor)} 坪`]; },
};
const top = (D, C, ui) => heads[ui.at === 5 ? 'roof' : typeof ui.at === 'number' ? 'floor' : ui.at](D, C, ui);

export const OUT = {
  head: (...a) => top(...a)[0], headnote: (...a) => top(...a)[1],
  len: (D, C) => `${n1(C.pool.len)} 公尺`, wide: (D, C) => `${n1(C.pool.w)} 公尺`, depth: (D) => `${D.pool.depth.toFixed(2)} 公尺`, hold: (D, C) => `${n0(C.pool.m3)} 噸`, cars: (D, C) => `${n0(C.pool.m3 / 2)} 台`,
  want: (D, C) => `${n0(D.pool.temp ?? C.water)} 度`, water: (D, C) => `${n1(C.water)} 度`, tub: (D, C) => `${n1(C.tub)} 度`, warmline: (D, C) => warmLine(D, C),
  lot: (D, C) => `${n1(C.lot.use)} 坪`, kwh: (D, C) => `${n0(power(D, C).use)} 度`, homes: (D, C) => { const h = power(D, C).homes; return `${h < 10 ? n1(h) : n0(h)} 戶`; },
  total: (D, C, ui) => (ui.bill ? wan(ui.count ?? ui.bill.total) : ''), sum: (D, C, ui, id) => wan(ui.sums?.[id] ?? 0), step: (D, C, ui) => ui.now3?.name || '', stepnote: (D, C, ui) => ui.now3?.note || '',
  clock: (D, C, ui) => (ui.now ? hhmm(ui.now.hour) : ''), doing: (D, C, ui) => { const s = ui.now; return !s ? '' : s.riding ? `電梯往${s.riding[1] === 5 ? '屋頂' : ` ${LEVEL[s.riding[1]]}`}` : s.ev.name; }, when: (D, C, ui) => `${OUT.clock(D, C, ui)}，${OUT.doing(D, C, ui)}`, think: (D, C, ui) => (ui.now?.say ? `${ui.now.by < 0 ? '' : `${ui.day.pals[ui.now.by]}：`}${ui.now.say}` : '\u00a0'),
  cap: (D, C, ui) => `第 ${ui.day.n + 1} 天，左起：${(ui.today?.events.find((e) => e.id === 'photo')?.line || [-1]).map((k) => ui.day.pals[k] || '我').join('、')}`,
  warm: (D, C, ui) => `${ui.vital ? ui.vital.water.toFixed(1) : ''} 度`, load: (D, C, ui) => `${ui.vital?.load ?? ''}%`, juice: (D, C, ui) => `${ui.vital?.power ?? ''}%`, rode: (D, C, ui) => `${ui.vital?.floors ?? 0} 層`, go: (D, C, ui) => (ui.day.playing ? '先停一下' : ui.day.over || ui.day.t >= (ui.today?.total ?? 1e9) - 0.05 ? '再過一天' : ui.day.t > 0.5 ? '繼續過' : '開始這一天'), pace: (D, C, ui) => `${ui.day.speed} 倍速`,
};
export const val = (key, D, C, ui) => { const [k, id] = key.split(':'); return OUT[k] ? OUT[k](D, C, ui, id) : ''; };

export const out = (k, D, C, ui) => `<output data-out="${k}" aria-live="off">${val(k, D, C, ui)}</output>`;
export const stat = (label, k, D, C, ui) => `<p><b data-out="${k}">${val(k, D, C, ui)}</b><span>${label}</span></p>`, fact = (label, v) => `<p><b>${v}</b><span>${label}</span></p>`;
export const range = (id, label, path, v, [lo, hi, st], k, D, C, ui, note = '') => `<div class="range"><label for="${id}">${label}</label>${out(k, D, C, ui)}<input type="range" id="${id}" data-set="${path}" data-k="${k}" min="${lo}" max="${hi}" step="${st}" value="${v}"${note ? ` aria-describedby="${id}-note"` : ''}>${note ? `<small id="${id}-note">${note}</small>` : ''}</div>`;

const feel = (w) => (w >= 40 ? '泡三分鐘，人就熟了。' : w >= 36 ? '這是溫泉，記得帶毛巾。' : w >= 30 ? '冬天也游到不想上來。' : w >= 26 ? '剛剛好。' : w >= 20 ? '下水前先深呼吸。' : w >= 14 ? '跳下去馬上清醒。' : '冰桶挑戰，不用另外買冰。');
const TEN = '零一兩三四五六七八九';
// 水是誰燒的、夠不夠熱
export function warmLine(D, C) {
  const { heat: h, water: w, give, push, top: hot, short } = C, want = D.pool.temp, n = Math.round(h.share * 10), bill = h.run > 0.05 ? `熱泵一個月大約用 ${n0((h.run / HEAT.cop) * 720)} 度電。` : '';
  if (!give && !push) return want > 17.5 ? `現在沒有熱泵，也沒有機房的熱，冬天的水只有 ${n1(w)} 度。加一台熱泵，想幾度就幾度。` : `${feel(w)}沒有人幫忙燒水，冬天就是這個溫度。`;
  if (short > 0.05) return `想要 ${n0(want)} 度，現在的設備最多燒到 ${n1(w)} 度，還差 ${n1(short)} 千瓦。`;
  if (want != null && want < w - 0.5) return `${feel(w)}想再冰一點，要多一台熱泵反過來吹冷。`;
  const who = !push ? '全靠機房的熱，沒有另外燒。' : !give ? '熱都是熱泵出的。' : h.run < 0.05 ? '機房的熱就夠了，熱泵在旁邊休息。' : h.share < 0.05 ? '熱幾乎都是熱泵出的。' : `機房出${n > 9 ? '九成多' : `${TEN[Math.max(1, n)]}成`}的熱，剩下交給熱泵。`;
  return `${feel(w)}${want == null ? `現在開到最大，${who}` : w < HEAT.cold - 0.5 ? '熱泵反過來吹冷，水就冰了。' : who}${bill}${want == null && hot >= HEAT.hot ? '再熱就要變成火鍋了。' : ''}`;
}
export const sizeOf = (t) => ITEMS[t].s.slice(0, 2).map((v) => n0(v * 100)).join(' × ') + ' 公分', dims = (k) => `寬 ${SIZES[k].w} 公尺，深 ${SIZES[k].d} 公尺`;
