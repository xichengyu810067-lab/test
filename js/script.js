// 每種日子的劇本：幾點做什麼、心裡在想什麼。家具不在就換一種做法，行程永遠排得出來。
import { FLOORS, poolBox } from './plan.js';
import { Day } from './day.js';
import { gapTo } from './catalog.js';
import { A } from './cost.js';
import { ZH, NUM, WARM, VIEW, pick, floor, ping, door, out, tables, boiler } from './bits.js';
import { before, party, after } from './party.js';

// ---------- 一件一件的事 ----------
const bag = (d) => d.spot({ f: 'bed', s: [[2.25, 2.9], [2.25, 3.4]], p: [1.4, 2.9], h: 0.03, r: 0, bag: 1 }); // 沒有床：在主臥那層打地鋪
const bedOf = (d) => d.first('bed:lie', 'sofabed:lie', 'sofa:lie') || bag(d);
const START = { bed: 100, sofabed: 88, sofa: 82 }; // 睡什麼地方，早上有幾格電
function wake(d, h, lines) { const at = bedOf(d); d.power = START[at.t] || 62; d.bed = at; const say = at.bag ? pick(d, `這層 ${ping(d)} 坪。家具：睡袋一個。`, '腰在問床什麼時候來。', '地板比昨天硬。') : at.f === 'pool' ? '天花板是天空。' : at.f === 'ai' ? `${NUM[d.all('rack').length]}櫃室友，整晚沒睡。` : lines; return { id: 'wake', h, m: 15, name: '起床', say, at, pose: 'sleep', wear: 'sleep', quilt: at.bag ? 'bag' : 1, secs: [].concat(say).length > 1 ? 5.5 : 3.4 }; }
function wash(d, h) { const at = d.near('vanity', 'basin'); if (!at) return null; const n = Math.abs(d.lv(at.f) - d.lv(d.me.f)); return { id: 'wash', h, m: 10, name: '刷牙洗臉', at, pose: 'brush', prop: 'brush', bring: 'brush', wear: 'sleep', secs: 3, say: n ? '刷個牙，要先坐電梯。' : pick(d, '鏡子裡那位，看起來沒睡飽。', '牙膏永遠擠得出來。', '頭髮今天有自己的想法。') }; }
function breakfast(d, h) {
  const at = d.first('kitchen', 'coffeebar', 'bbq'), base = { id: 'breakfast', h, m: 25, name: '早餐', wear: 'sleep', secs: 3.6, gain: 8 }; if (!at) return { ...base, at: door(d), via: [out(d)], pose: 'stand', prop: 'cup', say: '巷口蛋餅，永遠的備案。' };
  if (at.t === 'coffeebar') return { ...base, at, pose: 'use', prop: 'cup', say: pick(d, '早餐是咖啡。配咖啡。', '這個拉花，算是雲。') }; return { ...base, at, pose: 'toss', prop: 'pan', say: at.t === 'bbq' ? (d.storm ? '在颱風裡煎蛋，蛋自己翻面。' : '用烤肉爐煎蛋，有一種假日感。') : pick(d, '蛋翻得很漂亮。可惜沒錄影。', '焦的那面朝下就好。', '邊吃早餐，邊想午餐。') };
}
function rounds(d, h) { // 機房點名：一台一台點過去
  const at = d.spot('rack'); if (!at) return null; const n = d.all('rack').length, wet = poolBox(d.fr, d.D.pool) ? '泳池' : '浴缸', call = n === 1 ? ['1 號櫃，到。', '全員到齊。'] : Array.from({ length: n }, (_, i) => `${i + 1} 號櫃，${i < n - 1 ? '到' : '裝睡'}。`);
  const cat = d.cat === 1 ? ['1 號櫃上面那隻是誰？', '你沒有養貓。', '現在有了。'] : null; return { id: 'rounds', h, m: 25, name: '機房點名', at, pose: 'look', bring: 'pad', secs: cat ? 6.6 : 3 + n * 1.1, say: cat || [...pick(d, call, ['燈都是綠的，先不要動。', '乖乖還沒過期，安心。'], ['拍一下就好。', '這是專業。']), `熱的往上送，${wet}收。`], fx: 'pulse' };
}
function work(d, h, m, last) { const at = d.first('desk', 'meet', 'dining', 'outdining', 'island') || d.first('rack'); if (!at) return null; const n = d.rode.at(-1)[1] + Math.abs(d.lv(at.f) - d.lv(d.me.f)); d.job = at; return { id: 'work', h, m, name: '上班', at, pose: at.p ? 'type' : 'phone', prop: at.p ? null : 'phone', bring: 'cup', secs: 6.6, say: at.p ? [n ? `通勤：電梯 ${n} 層。沒塞車。` : '通勤時間：零。還是差點遲到。', pick(d, at.t === 'desk' ? '三個螢幕，在看第四個。' : '沒有書桌，到處都是辦公室。', '跟自己開會，無異議通過。', '昨天明明還會動。'), ...(last || (d.spot('kitchen') ? ['便當先吃，信晚點回。'] : ['存檔，再存一次。']))] : ['開視訊。對方問你是不是在工地。'] }; }
function* takeout(d, h, wear, lazy) { // 外送：下樓拿，再找最近的桌子
  yield { id: 'takeout', h, m: 6, name: '外送到了', at: door(d), via: [out(d)], pose: 'wave', wear, secs: 2.2, say: lazy ? pick(d, '今天唯一的運動：下樓拿外送。', '穿睡衣下樓，反正整棟只有我。') : '外送到了，在一樓。' };
  const at = d.near(...tables) || d.spot({ f: d.open('ai') ? 'ai' : 'garage', s: [[2.2, 3]], h: 0.02 }); yield { id: 'lunch', h: h + 0.2, m: 25, name: '午餐', at, pose: at.p ? 'eat' : 'use', prop: 'fork', bring: 'box', wear, secs: 3.4, gain: 6, say: `一樓拿，${floor(d, at.f)}吃。` };
}
const TOY = { arcade: ['打電動', 'arcade', null, '你是最高分。上一個最高分也是你。'], piano: ['彈琴', 'piano', null, '會彈的還是那一首。'], printer: ['印東西', 'use', null, '印了一棟更小的房子。'], bike: ['擦腳踏車', 'use', null, '騎三分鐘，擦車一小時。'], shelf: ['整理書櫃', 'tap', null, '書照顏色排好了。沒有要看。'], planter: ['澆花', 'use', 'cup', '澆水。它沒說謝謝。'] };
function hobby(d, h, lazy) { const list = Object.keys(TOY).filter((t) => d.all(t).length); if (!list.length) return { id: 'hobby', h, m: 40, name: '看牆', at: d.spot({ f: 'live', s: [[d.fr.f - 0.9, 2.4]], r: 90 }), pose: 'stand', secs: 4, say: '看牆。牆很白。' }; const t = lazy ? d.near(...list).t : list[d.n % list.length], [name, pose, prop, say] = TOY[t]; d.toy = t; return { id: 'hobby', h, m: 75, name, at: lazy ? d.near(t) : d.spot(t), pose, prop, secs: 4.6, say }; }
function gym(d, h) {
  const at = d.first(...pick(d, ['treadmill', 'powerrack', 'dumbbell', 'mat'], ['powerrack', 'dumbbell', 'mat', 'treadmill'], ['mat', 'dumbbell', 'treadmill', 'powerrack'])); if (!at) return null; const f = floor(d, at.f);
  const [pose, prop, say] = { treadmill: ['run', null, `跑了三公里，還在${f}。`], powerrack: ['press', 'bar', '今天練上半身。下半身交給電梯。'], dumbbell: ['curl', 'bell', '最後一下。騙人的。'], mat: ['yoga', null, '伸展。主要是站不穩。'] }[at.t]; return { id: 'gym', h, m: 45, name: '運動', at, pose, prop, wear: 'gym', towel: 1, secs: 4.4, say };
}
function swim(d, h) { // 傍晚游泳：機房的熱、夕陽、泳池都在這一幕
  const { D, C, fr } = d, q = poolBox(fr, D.pool), w = C.water, feel = w >= 39 ? '游到一半，人快熟了。' : w >= 32 ? '這是泳池還是溫泉？' : w >= WARM ? `剛剛好。${boiler(d)}辛苦了。` : w >= 20 ? '深呼吸，慢慢下。' : '靈魂先上岸了。', base = { id: 'swim', h, m: 50, gain: w < 20 ? 12 : w < 32 ? 6 : -4, bring: 'duck', on: 'robe', keep: { warm: w } };
  if (!q) { const at = d.first('hottub', 'lounger', 'outsofa'); return !at ? { ...base, name: '看夕陽', bring: null, at: d.spot({ f: 'pool', s: [[1.2, 5]], r: -90 }), pose: 'stand', on: 'day', secs: 6, say: ['沒有水，曬夕陽也算。', VIEW[D.area]] } : at.t === 'hottub' ? { ...base, name: '泡按摩浴缸', at, pose: 'soak', wear: 'bath', wet: 1, secs: 7, say: [`${Math.round(w)} 度，慢慢燉。`, VIEW[D.area], '說要起來，說三次了。'] } : { ...base, name: '看夕陽', bring: null, at, pose: at.t === 'lounger' ? 'sun' : 'lounge', on: 'day', secs: 7, say: ['沒有水，曬夕陽也算。', VIEW[D.area]] }; }
  const cx = (q.x0 + q.x1) / 2, side = [[q.x1 + 0.42, q.z1 - 0.9]]; if (D.pool.kind === 'jet') return { ...base, name: '頂樓游泳', at: d.spot({ f: 'pool', s: side, p: [cx, Math.max(q.z0 + 1.1, q.z1 - 1.9)], r: 0 }), pose: 'crawl', sink: -0.09, wear: 'swim', wet: 1, secs: 8.5, say: [feel, '游了 500 公尺，前進 0 公尺。', VIEW[D.area]] };
  const a = Math.min(0.4, (q.w - 1.2) / 2.6), laps = { x: cx, z0: q.z0 + 0.95 + a, z1: Math.max(q.z0 + 1.2 + a, q.z1 - 0.95 - a), a, v: 1.9 }, P = 2 * (laps.z1 - laps.z0) + 6.283 * a; laps.n = Math.max(1, Math.round((8.5 * laps.v) / P)); // 游整數圈，停下來剛好在梯子旁
  return { ...base, name: '頂樓游泳', at: d.spot({ f: 'pool', s: side, p: [cx + a, laps.z1], r: 180 }), pose: 'crawl', sink: -0.09, wear: 'swim', wet: 1, laps, say: [feel, `500 公尺，在這裡是 ${Math.ceil(500 / q.len)} 趟。`, VIEW[D.area]] };
}
const rinse = (d, h) => ({ id: 'rinse', h, m: 10, name: '沖水', at: d.spot('outshower'), pose: 'rinse', wear: 'swim', secs: 2.4, say: pick(d, '沖一下，算洗過了。', '洗髮精跟沐浴乳又拿錯。', '副歌再來一次。') });
function dinner(d, h, kind) {
  const at = kind === 'lazy' ? null : d.first('kitchen', 'bbq'), base = { id: 'dinner', h, m: 45, name: '晚餐', gain: 8 }; if (at && kind !== 'storm') { d.ate = at.f; const bbq = at.t === 'bbq'; return { ...base, name: bbq ? '烤肉' : '晚餐', at, pose: 'cook', prop: bbq ? 'tongs' : 'pot', secs: 4.4, say: bbq ? '整棟最好的餐廳，在烤肉爐旁邊。' : pick(d, ['「少許」到底是多少？', '主廚是我，客人也是我。'], ['煮一人份，吃兩天。'], ['看起來不像，聞起來像。', '菜名等一下再取。']) }; }
  const seat = d.near(...tables, 'recliner') || d.spot({ f: d.me.f, s: [[2.2, 3]] }); d.ate = seat.f; return { ...base, at: seat, pose: seat.p ? 'eat' : 'use', prop: 'fork', secs: 4, say: kind === 'storm' ? (seat.f === 'pool' ? '泡麵不用加水，天會加。' : '颱風天就是要吃泡麵。') : kind === 'lazy' ? pick(d, '中午那份外送，還有下半場。', '早知道中午就多點一份。') : `泡麵，配 ${ping(d)} 坪的回音。` };
}
function truck(d, h) { // 追垃圾車：晚餐在越高的樓層越來不及
  const lv = d.lv(d.ate ?? d.me.f), left = 30 - ({ s: 17, m: 18, l: 19 }[d.D.size] + (lv === 5 ? 18.5 : lv * 3.4)), ok = left >= 0, s = Math.abs(left).toFixed(1), z = -Math.max(1.6, d.C.lot.front - 0.9), at = d.spot({ f: 'garage', s: [[d.fr.f + 0.9, 0.5]], r: 180 }); d.left = left;
  return { id: 'truck', h, m: 8, name: '追垃圾車', at, via: [[d.fr.f + 0.9, z]], bring: 'sack', rush: 1, pose: ok ? 'throw' : 'wave', prop: null, secs: 4.6, fx: ok ? 'caught' : 'missed', keep: { left }, going: (k) => (k < 0.3 ? '♪ 那首歌響了' : `垃圾車還停 ${Math.max(0, Math.ceil(30 - (30 - left) * k))} 秒`), say: ok ? `追到了，剩 ${s} 秒。` : `差 ${s} 秒。垃圾，明天見。` };
}
function movie(d, h, m) { const big = d.first('cinema', 'tv'), f = big?.f, at = (f && d.first(...['recliner', 'sofa', 'sofabed', 'armchair'].map((t) => (d.all(t).some((o) => o.f === f) ? t : null)))) || d.first('desk', 'sofa', 'recliner', 'sofabed', 'meet', 'outsofa'); if (!at) return null; const same = at.f === f; return { id: 'movie', h, m, name: '電影時間', at, pose: same ? 'lounge' : at.t === 'desk' ? 'sit' : 'scroll', prop: same || at.t === 'desk' ? null : 'phone', bring: 'cup', secs: 5.4, fx: same ? 'film' : null, say: same ? pick(d, ['選片 40 分鐘。', '看片 20 分鐘。'], ['片頭還沒完，零食完了。'], ['沒睡著，只是閉眼聽。']) : at.t === 'desk' ? '三個螢幕，一部片。' : d.storm && at.f === 'pool' ? '6 吋電影院，附風雨特效。' : '6 吋電影院。' }; }
function bath(d, h) { const at = d.spot('tub'); return at && { id: 'bath', h, m: 35, name: '泡澡', at, pose: 'soak', wear: 'bath', on: 'robe', foam: 1, wet: 1, secs: 4, say: pick(d, '泡到忘記星期幾。', '手機放遠了，有點不安。', '煩的事先浮著。') }; }
function night(d, h) { const at = d.spot('rack'); return at && { id: 'night', h, m: 10, name: '夜班交接', at, pose: 'tap', wear: 'sleep', bring: 'cup', secs: 3.2, say: at.f === d.bed.f ? '小聲一點。' : '你們上夜班，我先睡。', fx: 'pulse' }; }
const sleep = (d, h) => ({ id: 'sleep', h, m: Math.round((24 - h) * 60), name: '關燈睡覺', at: d.bed, pose: 'sleep', wear: 'sleep', bring: 'pillow', quilt: d.bed.bag ? 'bag' : 1, last: 1, secs: 5, say: d.lv(d.bed.f) !== d.lv('ai') && Math.abs(d.lv(d.bed.f) - d.lv('ai')) === 1 && d.D.racks === 4 ? [`${d.lv(d.bed.f) > d.lv('ai') ? '樓下' : '樓上'}的風扇在打呼。`, '充電中。'] : ['充電中。'] });
function brolly(d, h) { const at = d.first('umbrella', 'planter', 'lounger'); return at ? { id: 'brolly', h, m: 15, name: { umbrella: '搶救陽傘', planter: '搶救花台', lounger: '搶救躺椅' }[at.t], at: at.p ? { ...at, p: null } : at, pose: 'cling', wear: 'day', secs: 4.6, say: at.t === 'umbrella' ? ['抓好，風很大。', '差一點就飛去南投。'] : at.t === 'planter' ? '花台太重，精神上支持它。' : '躺椅也想出國，先抓著。' } : null; }
function outage(d, h) { // 停電：機房靠 UPS 撐，機櫃越多撐越短
  const at = d.first('rack:fan'); if (!at) return null; const ups = Math.round(180 / A.ai[d.D.racks].kw), out = 20 + ((13 * (d.n + 1)) % 41), ok = ups >= out; d.ups = ups; d.out = out;
  return { id: 'outage', h, m: Math.min(90, out), name: '停電', at, pose: 'fan', prop: 'card', secs: 8.4, dark: (k) => (k < 0.06 ? k / 0.06 : k > 0.84 ? Math.max(0, 1 - (k - 0.84) / 0.12) : 1), keep: { ups, out }, say: ['停電了。訓練剛好跑到 97%。', '冷氣停了，你來。', `UPS 還能撐${ups > 90 ? '很久' : ` ${ups} 分鐘`}。`, ok ? '電來了。訓練沒斷。' : `電來了，晚了 ${out - ups} 分鐘。還好有存檔。`] };
}
function drift(d, h) { // 晚上漂在水面上
  const { D, C, fr } = d, q = poolBox(fr, D.pool); if (!q || C.water < 20) { const at = d.first('hottub', 'lounger', 'outsofa'); return at && { id: 'drift', h, m: 40, name: at.t === 'hottub' ? '泡在星星底下' : '看星星', at, pose: at.t === 'hottub' ? 'soak' : at.t === 'lounger' ? 'sun' : 'lounge', wear: at.t === 'hottub' ? 'bath' : 'sleep', wet: at.t === 'hottub', secs: 7, gain: 6, say: [at.t === 'hottub' ? `${Math.round(C.tub)} 度，慢慢燉。` : q ? '水太冷，看就好。' : '星星不多，剛好數得完。', '腦袋 0 件事。'] }; }
  return { id: 'drift', h, m: 40, name: '夜裡漂浮', at: d.spot({ f: 'pool', s: [[q.x1 + 0.42, q.z1 - 0.9]], p: [(q.x0 + q.x1) / 2, q.z0 + q.len * 0.55], r: 180 }), pose: 'float', sink: -0.13, on: 'robe', bring: 'duck', wear: 'swim', wet: 1, secs: 8.4, gain: 6, say: pick(d, ['冰箱還有什麼？', '明天要幹嘛？', '⋯⋯', '腦袋 0 件事。'], ['漂到哪算哪。', '星星也沒在動。', '⋯⋯', '腦袋 0 件事。']) };
}
function nap(d, h) { const at = d.near('lounger', 'recliner', 'outsofa', 'sofa', 'sofabed'); return at && { id: 'nap', h, m: 80, name: '午睡', at, pose: at.t === 'lounger' ? 'sun' : 'lounge', wear: 'sleep', secs: 5, gain: 15, say: pick(d, ['本來只想躺五分鐘。', '二十分鐘，頂多兩小時。'], ['夢到自己在上班。', '嚇醒，再睡。']) }; }

// ---------- 四種日子 ----------
export const DAYS = {
  normal: { name: '平常日', note: '白天上班，晚上追垃圾車。', *run(d) { yield wake(d, 6.5, pick(d, '醒了，但只有眼睛。', '再五分鐘，這次是真的。', '被窩不放人。')); yield wash(d, 6.85); yield breakfast(d, 7.15); yield rounds(d, 8); if (d.spot('kitchen')) yield work(d, 9, 330); else { yield work(d, 9, 180); yield* takeout(d, 12.2, 'day'); const w = work(d, 13, 95); if (w) yield { ...w, name: '繼續上班', secs: 3.6, say: '下午的第一件事：發呆。' }; } yield hobby(d, 14.8); yield gym(d, 16.2); yield swim(d, 17.2); if (poolBox(d.fr, d.D.pool)) yield rinse(d, 18.15); yield dinner(d, 18.7); yield truck(d, 19.75); yield movie(d, 20.4, 75); yield bath(d, 21.9); yield night(d, 22.7); yield sleep(d, 23.2); } },
  lazy: { name: '耍廢日', note: '能少走一步是一步。', *run(d) { yield wake(d, 10.3, pick(d, ['鬧鐘沒放假。', '你有。', '再躺一下。'], ['十點多了。', '算早起。'])); yield* takeout(d, 12.1, 'sleep', true); yield nap(d, 13.2); yield hobby(d, 15.2, true); yield dinner(d, 18.4, 'lazy'); yield movie(d, 19.5, 110); yield drift(d, 21.7); yield sleep(d, 22.9); } },
  storm: { name: '颱風天', note: '風很大，電可能會停。', storm: true, *run(d) { yield wake(d, 7.5, '放颱風假。你本來就在家上班。'); yield breakfast(d, 8); yield brolly(d, 8.7); yield rounds(d, 9.3); yield work(d, 10, 240, ['外面的雨比風扇大聲。']); yield outage(d, 14.3); yield dinner(d, 18, 'storm'); yield movie(d, 19.3, 100); yield bath(d, 21.3); yield night(d, 22.2); yield sleep(d, 22.8); } },
  party: { name: '開趴日', note: '三個朋友要來，電梯剛好坐滿。', *run(d) { yield wake(d, 11, pick(d, ['今天朋友要來。', '昨天說要打掃。'], ['十一點了。', '家裡還是昨天的樣子。'], ['說好兩點到。', '意思是三點。'])); yield* before(d); yield* party(d); yield* after(d); yield { ...night(d, 23.25), say: '吵了一整天，最安靜的是你們。' }; yield { ...sleep(d, 23.5), say: ['耳朵還在唱副歌。', '充電中。'] }; } },
};

// ---------- 即時的數字 ----------
const LOAD = [[0, 98], [6, 95], [8, 95], [8.2, 24], [8.9, 24], [9.1, 72], [12.3, 72], [12.6, 38], [13.4, 38], [13.6, 82], [18, 82], [18.3, 34], [22.4, 34], [22.7, 98], [30, 98]]; // 機櫃整天在忙什麼
export function vitals(d, s) {
  const h = s.hour, c = (v) => Math.min(1, Math.max(0, v)), i = Math.max(1, LOAD.findIndex(([a]) => a > h)), [h0, a] = LOAD[i - 1], [h1, b] = LOAD[i], load = Math.round(Math.min(100, a + (b - a) * c((h - h0) / (h1 - h0)) + 2 * Math.sin(h * 9))), gain = d.events.reduce((n, e) => n + e.gain * c((s.t - e.t) / (e.t1 - e.t)), 0);
  return { water: poolBox(d.fr, d.D.pool) && d.C.heat.auto ? d.C.water - 1.2 * (1 - c((h - 6) / 11.33)) : d.C.water, load, power: Math.round(Math.min(100, Math.max(1, d.power - (d.power / 17) * (h - d.start) * 0.98 + gain))), ...d.tally(s.t) };
}

// ---------- 今天的稱號：從上面往下，挑第一個還沒拿過的 ----------
const sleepsOn = (d) => d.events[0].f, count = (d, ...t) => t.reduce((n, x) => n + d.all(x).length, 0);
const TITLES = [
  ['派對主揪', (d, k) => k === 'party'], ['把最高分讓出去的人', (d, k) => k === 'party' && d.beaten], ['一片都沒吃到的烤肉師傅', (d, k) => k === 'party' && d.grill], ['民宿老闆', (d, k) => k === 'party' && d.stay >= 0], ['火鍋店店長', (d, k) => k === 'party' && d.soup], ['甜甜圈救生員', (d, k) => k === 'party' && d.dip === 'pool'], ['沒有人敢下水的泳池主人', (d, k) => k === 'party' && d.dip === 'cold'], ['四人份的泡湯老闆', (d, k) => k === 'party' && d.dip === 'tub'], ['隔音測試員', (d, k) => k === 'party'],
  ['颱風夜守門員', (d, k) => k === 'storm' && d.ups >= d.out], ['還好有存檔的人', (d, k) => k === 'storm' && d.ups < d.out], ['耍廢示範戶', (d, k) => k === 'lazy'], ['星空套房唯一住客', (d) => sleepsOn(d) === 'pool'], ['機櫃的室友', (d) => sleepsOn(d) === 'ai'], ['跟車一起充電的人', (d) => sleepsOn(d) === 'garage'], ['在自己家露營的人', (d) => d.bed.bag],
  ['電玩店老闆', (d) => count(d, 'arcade') > 1], ['室內森林園長', (d) => count(d, 'plant', 'planter') >= 14], ['28 度水溫控', (d) => d.C.pool.area > 0 && Math.abs(d.C.water - 28) < 0.5], ['人體溫泉蛋', (d) => d.C.pool.area > 0 && d.C.water >= 39], ['私人湯屋老闆', (d) => d.C.pool.area > 0 && d.C.water >= 32], ['冰桶挑戰終身會員', (d) => d.C.pool.area > 0 && d.C.water <= 13], ['冬泳隊隊長', (d, k) => d.C.pool.area > 0 && d.C.water < 20 && k === 'normal'],
  ['動線大師', (d, k, v) => k === 'normal' && v.floors <= 20], ['電梯公司 VIP', (d, k, v) => k === 'normal' && v.floors >= 28], ['原地前進冠軍', (d, k) => k === 'normal' && d.D.pool.kind === 'jet'], ['泡湯派掌門', (d) => d.D.pool.kind === 'none' && count(d, 'hottub') > 0], ['垃圾車金牌跑者', (d, k) => k === 'normal' && d.left >= 0], ['只看過垃圾車背影的人', (d, k) => k === 'normal' && d.left < 0],
  ['電玩高分保持人', (d) => d.toy === 'arcade'], ['只會彈一首的人', (d) => d.toy === 'piano'], ['列印機監工', (d) => d.toy === 'printer'], ['擦車比騎車久的人', (d) => d.toy === 'bike'], ['書照顏色排的人', (d) => d.toy === 'shelf'], ['跟植物聊天的人', (d) => d.toy === 'planter'], ['準時關燈的人', () => true],
];
export const TITLE_COUNT = TITLES.length, isTitle = (t) => TITLES.some(([x]) => x === t);
export function titleFor(d, kind, had = []) { const v = d.tally(d.total), ok = TITLES.filter(([, f]) => f(d, kind, v)).map(([t]) => t); return ok.find((t) => !had.includes(t)) || ok[0]; }

// ---------- 差一點點：改哪裡會不一樣 ----------
function swapped(d) { // 真的把兩層樓對調，各過一天看看，挑電梯坐最少的
  const { D, C, n, kind, cat } = d, F = D.order; let best = null; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++) { const order = [...F]; [order[i], order[j]] = [F[j], F[i]]; const e = new Day({ ...D, order }, C, n, DAYS[kind].run, { kind, cat }), v = e.tally(e.total).floors; if (!best || v < best.v) best = { v, a: F[i], b: F[j] }; } return best;
}
export function almost(d, kind) {
  const { D, C } = d, list = [], wet = C.pool.area > 0, v = d.tally(d.total), low = Math.floor((30 - { s: 17, m: 18, l: 19 }[D.size]) / 3.4);
  if (kind === 'storm' && d.ups < d.out) return ['機櫃少一點，停電可以撐更久。', '去換機櫃', 'plan', 'racks-1']; if (kind === 'normal' && d.left < 0) list.push(d.ate === 'pool' ? ['屋頂的晚餐很香，就是離垃圾車最遠。客餐廚裝好會近一點。', '去裝客餐廚', 'fit', 'now-live'] : [`晚餐在${ZH[low]}以下吃，就追得到垃圾車。`, '去換樓層', 'plan']);
  if (d.bed.bag) list.push(['睡袋很有氣氛。床比較有彈性。', '去擺一張床', 'furnish', 'bed']); if (kind !== 'storm' && wet && C.water < WARM) list.push(['池水想幾度，自己調就好。', '去調水溫', 'plan', 'poolTemp']); if (kind !== 'storm' && kind !== 'party' && !d.toy) list.push(['看了一下午的牆。', '去擺點好玩的', 'furnish', 'play']);
  if (kind === 'party') { if (!d.all('arcade').length && !d.all('piano').length) list.push(['擺一台電玩機台，朋友就會來破你的紀錄。', '去擺機台', 'furnish', 'play']); if (!d.all('sofabed').length) list.push(['有一張沙發床，就會有人剛好錯過末班車。', '去擺沙發床', 'furnish', 'play']); if (!d.all('bbq').length) list.push(['屋頂擺一個戶外廚房，就能烤肉。', '去擺戶外廚房', 'furnish', 'pool']); }
  const own = list.length, k = d.n % (own + 1); if (own && k < own) return list[k]; // 換樓層會不會更省力，要把好幾天重算一遍，輪到這一句才算
  const s = kind === 'normal' && (d.swap ??= swapped(d)); if (s && v.floors - s.v > 2) return [`今天電梯坐了 ${v.floors} 層。${FLOORS[s.a].name}和${gapTo(FLOORS[s.b].name)}對調，只要坐 ${s.v} 層。`, '去換樓層', 'plan']; return (kind === 'normal' && list[d.n % (own || 1)]) || null;
}
export const POKE = ['幹嘛？', '我在忙。', '你也住這裡嗎？', '會癢。', '再戳要收門票。', '欸，被發現了。'];
