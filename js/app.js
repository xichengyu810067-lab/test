// 頁面總管：目前的設計、每一步的操作、存檔與復原，並把變化交給面板和 3D。
import { frame, DEFAULT_ORDER, defaultItems } from './plan.js';
import { compute, trims, areaOf } from './cost.js';
import { ITEMS } from './catalog.js';
import { blocks, issues, snap, freeSpot } from './fit.js';
import { clean, defaults, resize, setPool, setArea } from './design.js';
import { STAGES, PANELS, val, wid, wan, tie, PINCH, stepsHTML, liftHTML, whoHTML, EDIT, saved, fitted, hint, summary, recount } from './panels.js';
import { waterline } from './chart.js';

const $ = (id) => document.getElementById(id), J = JSON.stringify, KEY = 'taichung-house-v1', TOLD = 'taichung-house-told';
const app = $('app'), viewEl = $('view'), panel = $('panel'), side = panel.parentElement;
const ui = { stage: 'dream', focus: null, last: null, sel: null, bad: {}, cut: true, night: null, k: 0.5, group: '客廳', playing: false, undo: false, redo: false };
let D = defaults(), C, scene = null, past = [], future = [], held = null, pull = null; // held：拖家具前的樣子；pull：正在拉的滑桿

// ---------- 小工具 ----------
const keyOf = (i) => (i === 5 ? 'pool' : i === 0 ? 'garage' : D.order[i - 1]);
const here = () => D.items[keyOf(ui.focus)] || [];
const chosen = () => (ui.focus == null || !ui.sel ? null : here().find((i) => i.id === ui.sel) || null);
const poolNow = () => ({ ...D.pool });
const blocked = (f) => blocks(f, frame(D.size), D.racks, poolNow(), D.order[3] === f);
const darkTheme = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const nightNow = () => ui.night ?? (ui.stage === 'live' || darkTheme());
const canCut = () => ui.focus == null && ui.stage !== 'land' && ui.stage !== 'build';

function sceneState() {
  const items = {}; for (const f of Object.keys(D.items)) items[f] = D.later.includes(f) ? [] : D.items[f];
  return { stage: ui.stage, focus: ui.focus, size: D.size, order: D.order, style: D.style, racks: D.racks, pool: poolNow(), lot: { w: C.lot.w, d: C.lot.d, front: C.lot.front }, side: C.lot.side, later: [...D.later], items, cut: ui.stage === 'build' ? false : ui.cut || ui.focus != null, night: nightNow() ? 1 : 0, k: ui.k, sel: ui.sel };
}

// ---------- 畫面 ----------
function refresh() {
  C = compute(D);
  for (const e of document.querySelectorAll('[data-out]')) { const t = tie(val(e.dataset.out, D, C, ui)); if (e.textContent !== t) e.textContent = t; }
  for (const e of document.querySelectorAll('[data-w]')) e.style.width = wid(e.dataset.w, D, C, ui) + '%';
  for (const e of panel.querySelectorAll('input[type=range]')) { e.style.setProperty('--p', ((e.value - e.min) / (e.max - e.min)) * 100 + '%'); if (e.dataset.k) e.setAttribute('aria-valuetext', val(e.dataset.k, D, C, ui)); }
  const pb = $('play'); if (pb) pb.textContent = ui.playing ? '停在這裡' : ui.k >= 0.99 ? '從頭播放' : '播放施工過程';
  paintWater(); tellTotal();
}
let spoken = null, speaking = 0; // 給讀螢幕軟體：停手以後只唸一句最重要的數字
function tellTotal() { const t = `總花費 ${wan(C.total)}，${C.save.month ? `每月要存 ${wan(C.save.month)}` : '現在的存款就夠'}`; clearTimeout(speaking); if (spoken == null) spoken = t; if (t !== spoken) speaking = setTimeout(() => { $('said').textContent = spoken = t; }, 700); }
function paintWater() { // 存款水位圖
  const box = $('water'); if (!box?.clientWidth) return; const S = C.save, when = (t) => (t < 1 ? '現在' : `${Math.floor(t / 12) ? `${Math.floor(t / 12)} 年` : ''}${t % 12 ? `${Math.floor(t / 12) ? '又 ' : ''}${t % 12} 個月` : ''}後`), marks = [{ t: S.t0, name: '買地' }, { t: S.end, name: '入住' }], p = S.pinch && marks.find((m) => Math.abs(m.t - S.pinch.t) <= 2);
  if (p) { const d = S.pinch.t - p.t; p.name += d < 0 ? '前，最緊' : d ? '後，最緊' : '，最緊'; p.t = S.pinch.t; p.hot = true; } else if (S.pinch) marks.push({ t: S.pinch.t, name: '最緊', hot: true }); marks.sort((a, b) => a.t - b.t);
  const before = S.line.filter((x) => x.t < S.t0).reduce((a, b) => (b.v > a.v ? b : a), S.line[0]), text = `買地前會存到 ${wan(before.v)}，${S.pinch ? `${PINCH[S.pinch.id]}用完` : `入住後還剩 ${wan(S.line.at(-1).v)}`}`;
  waterline(box, { line: S.line, marks, axis: (v) => (!v ? '0' : v >= 10000 ? `${v / 10000} 億` : `${v.toLocaleString('en-US')} 萬`), tip: { label: `存款水位圖。${text}`, idle: `${text}。在圖上移動可以看每個月`, at: (x) => `${when(x.t)}，存款剩 ${wan(Math.max(0, x.v))}` } });
}
function check() { ui.bad = ui.focus == null ? {} : issues(here(), blocked(keyOf(ui.focus)), frame(D.size)); }
function paintSel() {
  const i = chosen(), bar = $('edit'), on = ui.stage === 'furnish' && !!i; bar.hidden = !on; if (on) bar.querySelector('.who').innerHTML = whoHTML(i, ui.bad[i.id]); // 只換名字，按住的按鈕才不會被換掉
  for (const b of panel.querySelectorAll('[data-do=pick]')) b.setAttribute('aria-pressed', b.dataset.v === ui.sel);
  scene?.view.select(i, i && ui.bad[i.id]);
}
// 重畫以後把鍵盤焦點放回去；原本的按鈕不見了就找最接近的
function focusOn(id) {
  const ok = (e) => e && !e.disabled && e.getClientRects().length, twin = /^(up|down)-/.test(id) ? $(id.replace(/^(up|down)/, (m) => (m === 'up' ? 'down' : 'up'))) : null;
  ([$(id), twin, id.startsWith('trim-') && $('undo')].find(ok) || panel.querySelector('h2'))?.focus({ preventScroll: true });
}
function draw({ top = false } = {}) {
  const keep = document.activeElement?.id, open = [...panel.querySelectorAll('details[open]')].map((e) => e.id);
  C = compute(D); ui.undo = past.length > 0; ui.redo = future.length > 0; check(); if (ui.sel && !chosen()) ui.sel = null;
  app.dataset.stage = ui.stage; $('steps').innerHTML = stepsHTML(ui.stage); panel.innerHTML = tie(PANELS[ui.stage](D, C, ui));
  const lift = $('lift'); lift.hidden = ui.stage === 'land' || ui.stage === 'build'; lift.innerHTML = liftHTML(D, ui); lift.classList.toggle('mini', ui.focus != null);
  for (const id of open) if (id && $(id)) $(id).open = true;
  viewEl.classList.toggle('dark', nightNow()); $('t-night').setAttribute('aria-pressed', nightNow()); $('t-cut').setAttribute('aria-pressed', !ui.cut); $('t-cut').hidden = !canCut(); $('t-all').hidden = ui.focus == null;
  tell(hint(ui, D)); refresh(); if (top) { side.scrollTop = 0; $('steps').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  if (scene) { inset(); scene.update(sceneState()); } paintSel();
  if (keep && document.activeElement?.id !== keep) focusOn(keep);
}
let fading = 0; // 操作提示：換步驟時出現，幾秒後或碰到畫面就收起來
function tell(t) { const h = $('hint'); if (h.textContent === t && fading) return; h.textContent = t; h.classList.remove('gone'); clearTimeout(fading); fading = setTimeout(() => h.classList.add('gone'), 8000); }
function inset() {
  if (!scene) return; const lift = $('lift'), tools = $('tools'), w = viewEl.clientWidth, h = viewEl.clientHeight, slim = w < 560;
  $('hint').style.bottom = `${h - tools.offsetTop + 8}px`; // 工具按鈕排成兩行時，提示跟著往上
  scene.view.inset = { l: lift.hidden ? 14 : lift.offsetWidth + (slim ? 14 : 28), r: slim ? 10 : 24, t: slim || h < 460 ? 62 : 48, b: ui.focus == null ? 14 : slim ? 60 : 40 }; // 單層時底下留給操作列
}

// ---------- 一句話的訊息 ----------
let hush = 0; const told = new Set(); // 浮在底部，說剛才做了什麼；back 是復原按鈕的字，keep 的要自己關，stay 的碰到下一個修改也不收，once 整次只說一遍
function toast(text, { back = '', keep = false, stay = false, once = false, seen = '' } = {}) {
  if (once && told.has(text)) return; told.add(text); const box = $('toast'), inside = box.contains(document.activeElement); box.dataset.stay = stay ? 1 : '';
  box.innerHTML = `<div><p>${tie(text)}</p>${back ? `<button data-do="undo">${back}</button>` : ''}${keep ? `<button data-do="hush" data-v="${seen}">知道了</button>` : ''}</div>`; clearTimeout(hush); if (!keep) hush = setTimeout(quiet, back ? 9000 : 6000); if (inside) focusOn('undo');
}
function quiet(now) { const box = $('toast'); clearTimeout(hush); if (now !== true && box.matches(':hover,:focus-within')) { hush = setTimeout(quiet, 2000); return; } if (box.contains(document.activeElement)) focusOn('undo'); box.replaceChildren(); box.dataset.stay = ''; }

// ---------- 修改、復原、存檔 ----------
let mark = null; // 同一個滑桿或同一件家具連續微調，算一次修改
function commit(before, tag) {
  const now = performance.now(), same = tag && mark?.tag === tag && now - mark.t < 1200; mark = tag ? { tag, t: now } : null;
  if (!same) { past.push(before); if (past.length > 80) past.shift(); } future = []; D.at = Math.max(Date.now(), D.at + 1); if (!$('toast').dataset.stay) quiet(true); store();
}
function change(fn, tag) { const before = J(D); fn(D); if (J(D) === before) return false; commit(before, tag); draw(); return true; }
function restore(s) { const at = Math.max(Date.now(), D.at + 1); D = clean(JSON.parse(s)); D.at = at; mark = null; store(); draw(); }
const undo = () => { if (!past.length) return; future.push(J(D)); restore(past.pop()); say('已復原上一步'); if ($('toast').firstChild && !$('toast').dataset.stay) toast('已復原'); };
const redo = () => { if (future.length) { past.push(J(D)); restore(future.pop()); say('已重做'); } };

// 雲端存檔。base 是這份設計從雲端哪一版改來的；D.at 比 base 新，就是這台有還沒存上去的修改
const cloud = { doc: null, known: false, busy: false, again: false, look: false, timer: 0, base: 0, sent: [], miss: 0, unsure: false, wait: false, over: -1, own: false, slow: false, told: false, blank: false }; // sent：這台送出去過的幾個版本，逾時的可能晚一點才寫進去；look：雲端好像變回舊的，去看一眼；over：上一次被別台換掉以後的版本；own：換掉的裡面有這台改的；told：已經浮出來說過存不到；blank：這台原本沒有存檔，畫面是預設的樣子
const GONE = ['revoked', 'not_granted', 'capability_disabled', 'capability_removed'], REFUSED = ['invalid_argument', 'quota_exceeded', 'transform_error'];
let trouble = false; const say = (t, bad = false) => { trouble = bad; $('save').textContent = t; }; // bad：連線恢復以後要自己換掉的話
const alarm = (t) => { say(t); toast(t, { keep: true, once: true }); }, kept = () => (stash() ? '修改先記在這台裝置' : '這個瀏覽器也不讓網頁存檔，關掉後修改會不見');
const worry = (t) => { say(t, true); if (!cloud.told) { cloud.told = true; toast(t, { keep: true, stay: true }); } }, meanwhile = () => `${stash() ? '修改先記在這台裝置' : '先別關掉這一頁'}，連上以後會自動存。`; // 一直存不到：浮出來說一次，存到了再說一聲
const calm = (t) => { say(t); if (cloud.told) { cloud.told = false; toast('連上雲端了，修改都存好了。'); } };
const backoff = (n) => Math.min(60000, 2000 * 2 ** n) * (1 + Math.random() / 2);
const within = (p, ms) => Promise.race([p, new Promise((_, no) => { setTimeout(no, ms, { code: 'slow' }); })]); // 雲端一直不回話，就當作這次沒存到，等一下再試
const settledD = () => JSON.parse(held || pull?.before || J(D)); // 拖到一半、拉到一半的樣子不存
const stash = () => { try { localStorage.setItem(KEY, J({ ...settledD(), base: cloud.base, sent: cloud.sent })); return true; } catch { return false; } };
const dirty = () => D.at > cloud.base;
function store() {
  const ok = stash(); if (!cloud.doc) return ok ? say('修改已記在這台裝置') : alarm('這個瀏覽器不讓網頁存檔，關掉後修改會不見');
  if (cloud.known) say('存檔中'); else if (ok) say('修改已記在這台裝置'); else worry(`還沒連上雲端，${meanwhile()}`); cloud.miss = 0; soon(1200);
}
function soon(ms) { clearTimeout(cloud.timer); cloud.timer = setTimeout(push, ms); }
async function push() {
  clearTimeout(cloud.timer); cloud.timer = 0; if (!cloud.doc || !cloud.known || !(dirty() || cloud.look)) return; if (cloud.busy) { cloud.again = true; return; }
  cloud.busy = true; cloud.again = false; let fresh = null; const at = D.at;
  try {
    const s = await within(cloud.doc.get(), 15000); if (s.metadata.fromCache) throw { code: 'unavailable' }; // 離線時讀到的可能是舊的，不能當作別台沒改過
    cloud.unsure = cloud.look = false; const r = atOf(s); if (r <= cloud.base || cloud.sent.includes(r)) cloud.base = r; else fresh = s; // 每次寫之前先看一眼：別台裝置存過新的，就不能蓋掉；變回比較舊的，是晚到的舊存檔，要再寫一次
    if (!fresh && dirty()) { const d = settledD(); cloud.sent = [...new Set([at, ...cloud.sent])].slice(0, 9); stash(); await within(cloud.doc.set({ v: 1, at, summary: summary(d, compute(d)), state: d }), 20000); cloud.base = at; cloud.miss = 0; stash(); }
    if (!fresh && !dirty()) calm('已存檔，換裝置打開也在');
  } catch (e) {
    if (GONE.includes(e?.code)) { cloud.doc = null; alarm(`雲端存檔關掉了，${kept()}`); } else if (REFUSED.includes(e?.code)) alarm(`雲端存不進去，${kept()}`);
    else { cloud.unsure = true; soon(e?.code === 'resource_exhausted' ? 30000 : backoff(Math.min(5, cloud.miss))); if (++cloud.miss < 3) say('連線不穩，等一下再存', true); else worry(`雲端暫時存不進去，${meanwhile()}`); }
  }
  cloud.busy = false; if (fresh) return arrive(fresh); if (cloud.wait) return settle(); if (cloud.again || (cloud.doc && !cloud.timer && !cloud.unsure && (cloud.look || D.at > at))) push();
}
const atOf = (s) => (s.exists && s.data()?.state ? Math.max(1, Number(s.data().at) || 1) : 0); // 有設計但時間壞掉的也算數，才不會被蓋掉
function arrive(s) { // 雲端的版本到了
  if (s.metadata.fromCache || s.metadata.hasPendingWrites) return; const at = atOf(s), old = at && at < cloud.base, same = at && !old && (cloud.sent.includes(at) || at === D.at), news = at && !old && !same && at !== cloud.base;
  if (news && (held || pull || cloud.busy)) { cloud.wait = true; return; } // 正在拖家具、拉滑桿或存檔：等放手再看
  const first = !cloud.known, mine = dirty(); cloud.known = true; if (cloud.slow || (cloud.told && !mine)) { cloud.slow = cloud.told = false; quiet(true); }
  if (news) { // 別台裝置存了新的：以雲端為準，這台改過的放進復原；連續換掉兩次，復原也要回到這台自己的那一份
    cloud.told = false; const again = D.at === cloud.over, own = mine || (again && cloud.own), keep = mine || !first; if (keep && !again) past.push(J(D)); future = []; mark = null; D = clean(s.data().state); D.at = cloud.base = at; cloud.over = keep ? at : -1; cloud.own = own; clearTimeout(cloud.timer); cloud.timer = 0; stash(); draw();
    if (own && first && cloud.blank) toast('讀到你存的設計，已經換過來了。剛才的修改是在預設的樣子上改的。', { back: '換回剛才改的', keep: true }); else if (own) toast('別台裝置存過新的設計，已經換成那一份。', { back: '換回剛才這份', keep: true }); else if (!first) toast('已換成別台裝置剛存的設計。', { back: '換回剛才這份' });
    if (first && !own) retell(s); return say(own ? '已換成雲端存的設計，按復原可以換回來' : first ? '已載入上次的設計' : '已載入最新的設計');
  }
  if (old) { cloud.look = true; if (!cloud.busy) soon(600); return; } // 比已知的還舊：不是別台存的新設計
  if (same) { cloud.base = at; stash(); } else if (!at) cloud.base = 0;
  if (dirty()) { if (!cloud.busy) soon(600); } else if (first) { say(at ? '已載入上次的設計' : ''); if (at) retell(s); } else if (trouble) calm(at ? '已存檔，換裝置打開也在' : '');
}
function retell(s) { const t = recount(s.data().summary, C), id = `${atOf(s)}-${wan(C.total)}`; let last = ''; try { last = localStorage.getItem(TOLD); } catch { /* 沒關係 */ } if (t && last !== id) toast(t, { keep: true, seen: id }); } // 頁面更新後，舊存檔的數字變了：說一次為什麼
function settle() { if (!cloud.wait || !cloud.doc || held || pull || cloud.busy) return; cloud.wait = false; within(cloud.doc.get(), 15000).then((s) => (s.metadata.fromCache ? Promise.reject() : s)).then(arrive, () => { cloud.wait = true; setTimeout(settle, backoff(2)); }); } // 放手以後，補看剛才先擱著的雲端版本
function listen(n = 0) {
  const late = setTimeout(() => { if (!D.at) worry('還沒讀到你存的設計，現在看到的是預設的樣子。連上以後會自動換過來。'); else if (dirty()) worry(`雲端還沒回應，${meanwhile()}`); else say('雲端還沒回應，先用這台裝置記住的設計', true); }, 10000);
  cloud.doc.onSnapshot((s) => { if (s.metadata.fromCache) return; clearTimeout(late); n = 0; arrive(s); }, (e) => { clearTimeout(late); if (GONE.includes(e?.code)) { cloud.doc = null; return alarm(`雲端存檔關掉了，${kept()}`); } say('雲端存檔斷線，正在重新連線', true); setTimeout(() => cloud.doc && listen(n + 1), backoff(n)); });
}
async function connect() {
  if (!window.claude?.use) return; const fresh = cloud.blank = !D.at, late = fresh && setTimeout(() => { if (!cloud.known) { cloud.slow = true; toast('正在讀取你存的設計，現在看到的是預設的樣子。', { keep: true, stay: true }); } }, 1500); // 新裝置第一次打開又遇到網路慢
  let db = null; try { db = await window.claude.use('db'); } catch { /* 沒有雲端存檔也能用 */ }
  if (!db) { clearTimeout(late); cloud.slow = false; if (fresh) toast('讀不到雲端存檔，現在看到的是預設的樣子。重新整理可以再試一次。', { keep: true, stay: true }); return; }
  cloud.doc = db.doc('design/current'); say('正在讀取你存的設計'); listen();
}

// ---------- 移動到某一步、某一層 ----------
function go(stage) {
  if (!PANELS[stage]) return; const was = ui.stage; ui.stage = stage; ui.playing = false; ui.sel = null;
  if (stage === 'furnish') { ui.focus = ui.focus ?? ui.last ?? [4, 3, 2, 1].find((i) => !D.later.includes(keyOf(i))) ?? 0; ui.group = val('group', D, C, ui); } else if (stage !== 'fit' || was !== 'furnish') ui.focus = null;
  draw({ top: true });
}
function setFloor(i) { ui.focus = ui.last = i; ui.sel = null; ui.group = val('group', D, C, ui); draw(); } // 再按一次同一層不會跳走，回整棟按「全」
function select(id) { ui.sel = id; paintSel(); }

// ---------- 家具 ----------
function edit(fn, tag) { const i = chosen(); if (!i) return; change(() => { fn(i, D.items[keyOf(ui.focus)]); }, tag && `${tag}:${i.id}`); }
const put = (i, x, z, magnet) => Object.assign(i, snap(i, x, z, frame(D.size), magnet));
function add(t, near) {
  const f = keyOf(ui.focus), list = D.items[f], spot = freeSpot(t, f, frame(D.size), list, blocked(f), near), id = `${t}-${Date.now().toString(36)}`;
  change(() => { list.push({ id, t, x: spot.x, z: spot.z, r: spot.r }); ui.sel = id; });
}
function nudgeBy(sx, sy, step) { // 依照目前視角，把「往右、往上」換成房子裡的方向
  const c = scene?.view.cam.matrixWorld.elements, a = c ? Math.atan2(c[2], c[0]) : 0, q = Math.round(a / (Math.PI / 2)) * (Math.PI / 2), rx = Math.round(Math.cos(q)), rz = Math.round(Math.sin(q));
  edit((i) => put(i, i.x + (rx * sx + rz * sy) * step, i.z + (rz * sx - rx * sy) * step, false), 'nudge');
}

// ---------- 按鈕 ----------
const WAY = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };
const ACTS = {
  go, undo, redo,
  floor: (v) => (v === 'all' ? ((ui.focus = null), (ui.sel = null), draw()) : setFloor(+v)),
  see: (v) => { const [stage, id] = v.split(':'); go(stage); const e = $(id), one = e?.closest('.range,.todo li'); (one || e?.closest('section'))?.scrollIntoView({ block: one ? 'center' : 'start' }); e?.focus({ preventScroll: true }); }, // 直接帶到面板裡的某一段
  look: (v) => { ui.stage = 'furnish'; setFloor(+v); side.scrollTop = 0; },
  cut: () => { ui.cut = !ui.cut; draw(); }, night: () => { ui.night = !nightNow(); draw(); },
  spin: (v) => scene?.view.spin(+v), zoom: (v) => scene?.view.zoom(+v),
  size: (v) => change(() => toSize(v)), grade: (v) => change(() => { D.grade = v; }),
  up: (v) => swap(+v, +v + 1), down: (v) => swap(+v, +v - 1),
  later: (v) => { const [f, on] = v.split(':'), was = C.total; if (change(() => { D.later = DEFAULT_ORDER.filter((k) => (k === f ? +on : D.later.includes(k))); }) && ui.stage === 'furnish') toast(fitted(f, was, C), { back: '復原' }); }, // 家具那一步看不到總價，所以說一聲
  trim: (v) => { const t = trims(D).find((x) => x.id === v), gain = t && saved(D, C, t); if (t && change(() => t.apply(D))) toast(`已套用，${gain.says}`, { back: '復原' }); },
  hush: (v) => { if (v) try { localStorage.setItem(TOLD, v); } catch { /* 下次再說一遍 */ } quiet(true); },
  pick: (v) => select(v === ui.sel ? null : v), none: () => { const id = ui.sel; select(null); if (id) focusOn(`it-${id}`); }, add: (t) => add(t), group: (v) => { ui.group = v; draw(); },
  nudge: (v) => nudgeBy(...WAY[v], 0.1), rot: () => edit((i) => { i.r = (i.r + 90) % 360; put(i, i.x, i.z); }),
  dup: () => { const i = chosen(); if (i) add(i.t, i); },
  del: () => { const list = here(), k = list.indexOf(chosen()); if (k < 0) return; const next = list[k + 1] || list[k - 1], name = ITEMS[list[k].t].n; edit((i, l) => { l.splice(l.indexOf(i), 1); }); focusOn(next ? `it-${next.id}` : 'undo'); toast(`已刪除${name}`, { back: '復原' }); },
  tidy: () => { ui.sel = null; const f = keyOf(ui.focus); if (change(() => { D.items[f] = defaultItems(f, frame(D.size), D.pool.kind); })) toast('這層已恢復原本的擺法', { back: '復原' }); else { draw(); toast('這層本來就是原本的擺法'); } },
  restart: (v, b) => { // 會清掉全部，所以要按兩次
    const now = performance.now(), first = +b.dataset.sure || 0; if (now - first < 400 && first) return;
    if (!first) { const text = b.textContent; b.dataset.sure = now; b.textContent = $('said').textContent = '再按一次就全部清掉'; b.classList.add('sure'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = text; b.classList.remove('sure'); } }, 6000); return; }
    if (change(() => { const at = D.at; D = defaults(); D.at = at; })) toast('已清掉修改，回到最初的設計', { back: '復原' }); else { draw(); toast('現在就是最初的設計'); }
  },
  fitpool: (v) => change(() => { D.pool.len = +v; }), play, shot, copy,
};
// 換大小再換回來，中間沒動過家具，就照原本的擺法放回去，不會愈換愈歪
let shelf = { after: '', by: {} }; const layout = () => J([D.items, D.order, D.racks, D.pool.kind]);
function toSize(v) { if (v === D.size) return; if (layout() !== shelf.after) shelf.by = {}; shelf.by[D.size] = J(D.items); resize(D, v); if (shelf.by[v]) D.items = JSON.parse(shelf.by[v]); shelf.after = layout(); }
function swap(a, b) { if (a < 0 || b < 0 || a > 3 || b > 3) return; ui.focus = null; change(() => { [D.order[a], D.order[b]] = [D.order[b], D.order[a]]; }); }
function play() {
  if (ui.playing) { ui.playing = false; return draw(); }
  ui.playing = true; const from = ui.k >= 0.99 ? 0 : ui.k; ui.k = from; draw(); const t0 = performance.now();
  const step = (t) => { if (!ui.playing || ui.stage !== 'build') return; ui.k = Math.min(1, from + Math.max(0, t - t0) / 11000); const s = $('k'); if (s) s.value = ui.k * 100; refresh(); scene?.update(sceneState()); if (ui.k < 1) requestAnimationFrame(step); else { ui.playing = false; draw(); } };
  requestAnimationFrame(step);
}
let files = null;
async function shot() {
  try { const blob = await scene.view.shot(nightNow() ? '#06363e' : '#8fded6'); await files.save({ filename: '我未來的房子.png', data: blob }); }
  catch (e) { if (['unavailable', 'host_unavailable', 'not_granted', 'capability_disabled'].includes(e?.code)) { $('t-shot').hidden = true; toast('這裡不能存圖，請改用截圖'); } }
}
async function copy() {
  const text = summary(D, compute(D)), box = $('plain');
  try { await navigator.clipboard.writeText(text); toast('設計摘要已複製'); } catch { if (box) { box.hidden = false; box.value = text; box.focus(); box.select(); } toast('這裡不能自動複製，文字已選好，可以自己複製'); }
}

document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-do]'); if (!b || b.disabled) return; if (b.dataset.do === 'nudge' && hold.ran) { hold.ran = false; return; } ACTS[b.dataset.do]?.(b.dataset.v, b); });
// 移動家具的方向鍵：按住就一直走，放開才停
const hold = { timer: 0, ran: false }, letGo = () => { clearTimeout(hold.timer); hold.timer = 0; };
document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('[data-do=nudge]'); letGo(); hold.ran = false; if (!b || e.button) return; const step = () => { if (!chosen()) return letGo(); hold.ran = true; ACTS.nudge(b.dataset.v); hold.timer = setTimeout(step, 90); }; hold.timer = setTimeout(step, 380); });
for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, letGo, true); window.addEventListener('blur', letGo); // blur 不用捕捉階段，不然重畫時的失焦也會被當成放手

// 滑桿：拉的時候只更新數字，放開才算一次修改；捲動頁面時不小心碰到就還原
const setPath = (path, v) => { const p = path.split('.'), last = p.pop(); let o = D; for (const k of p) o = o[k]; o[last] = v; };
const isRange = (t) => t?.type === 'range' && !!t.dataset?.set;
document.addEventListener('pointerdown', (e) => { if (isRange(e.target)) pull = { t: e.target, v0: e.target.value, k: ui.k, before: J(D) }; }, true);
document.addEventListener('input', (e) => {
  const t = e.target; if (!isRange(t)) return; const path = t.dataset.set;
  if (path === 'ui.k') { ui.playing = false; ui.k = t.value / 100; refresh(); scene?.update(sceneState()); return; }
  pull ??= { t, before: J(D) }; setPath(path, +t.value); refresh(); if (path.startsWith('pool')) scene?.update(sceneState());
});
document.addEventListener('pointercancel', (e) => {
  const p = pull; if (!p || p.t !== e.target) return; pull = null; if (p.v0 != null) p.t.value = p.v0;
  if (p.t.dataset.set === 'ui.k') ui.k = p.k; else D = JSON.parse(p.before); refresh(); scene?.update(sceneState()); settle();
}, true);
function release() { const p = pull; if (!p) return; pull = null; if (p.before !== J(D)) { commit(p.before, p.t.dataset.set); draw(); } settle(); }
for (const n of ['pointerup', 'keyup']) document.addEventListener(n, () => { if (pull) setTimeout(release); }, true); // 拉出去又拉回原位時，瀏覽器不會送 change
document.addEventListener('change', (e) => {
  const t = e.target, path = t.dataset?.set; if (t.dataset?.done) return void change(() => { if (t.checked) D.done[t.dataset.done] = true; else delete D.done[t.dataset.done]; });
  if (!path || path === 'ui.k') return; if (isRange(t)) { pull ??= { t, before: J(D) }; setPath(path, +t.value); return release(); }
  const was = areaOf(D), own = D.landPrice; change(() => { if (path === 'pool.kind') setPool(D, t.value); else if (path === 'area') setArea(D, t.value); else setPath(path, 'num' in t.dataset ? +t.value : t.value); });
  if (path === 'area' && own != null) toast(`每坪換成${D.landPrice == null ? '這裡的中間行情' : '你之前在這裡填的'} ${wan(C.price)}。${was.name}的 ${wan(own)}會留著，換回去還在。`, { back: '復原' });
});
document.addEventListener('keydown', (e) => {
  if (held) { e.preventDefault(); return; } const typing = e.target.closest?.('input,textarea,select');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !(typing && typing.type !== 'range' && typing.type !== 'checkbox' && typing.type !== 'radio')) { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (e.key === 'Escape' && ui.focus != null && !chosen() && !held && (e.target === document.body || e.target.closest?.('#view'))) return ACTS.floor('all');
  if (typing || ui.stage !== 'furnish' || !chosen() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!(e.target === document.body || e.target.closest('#view,#edit,[data-do=pick],[data-do=add]'))) return;
  const step = e.shiftKey ? 0.5 : 0.05, k = e.key.startsWith('Arrow') && WAY[e.key.slice(5).toLowerCase()];
  if (k) { e.preventDefault(); nudgeBy(k[0], k[1], step); } else if (e.key === 'r' || e.key === 'R') ACTS.rot(); else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); ACTS.del(); } else if (e.key === 'Escape') ACTS.none();
});

// ---------- 3D ----------
const hooks = {
  touched: () => $('hint').classList.add('gone'), resized: inset,
  floor: (i) => { if (ui.stage !== 'land' && ui.stage !== 'build') setFloor(i); }, leave: () => ACTS.floor('all'),
  lost: (on) => { viewEl.classList.toggle('ready', !on); $('waitmsg').textContent = on ? '3D 暫停了，正在恢復' : ''; },
  select: (id) => { if (id !== ui.sel) select(id); },
  dragStart: () => { held = J(D); },
  drag: (id, x, z) => { const i = here().find((o) => o.id === id); if (!i) return; put(i, x, z); scene.nudge(id, i.x, i.z, i.r); check(); paintSel(); },
  dragEnd: () => { const before = held; held = null; if (before && before !== J(D)) { scene.settled(here(), keyOf(ui.focus)); commit(before); } draw(); settle(); },
};
async function load3D() {
  try { const { createScene } = await import('./scene.js'); scene = createScene(viewEl, hooks); viewEl.classList.add('ready'); draw(); }
  catch (e) { scene = null; console.warn('3D 沒有載入', e); viewEl.classList.add('flat'); $('waitmsg').textContent = '這台裝置現在畫不出 3D，步驟和試算照常能用'; }
}

function start(data) {
  let local = null; try { local = JSON.parse(localStorage.getItem(KEY)); } catch { /* 沒有存檔 */ } const from = data?.D ? { ...data.D, base: data.base, sent: data.sent } : local;
  if (from) { D = clean(from); cloud.base = Number(from.base) || 0; cloud.sent = [].concat(from.sent || []).map(Number).filter(Boolean); }
  if (data?.ui && STAGES.some((s) => s.id === data.ui.stage)) Object.assign(ui, data.ui, { playing: false, sel: null });
  $('edit').innerHTML = EDIT; draw(); load3D(); connect(); let wide = 0; new ResizeObserver(() => { if (panel.clientWidth !== wide) { wide = panel.clientWidth; paintWater(); } }).observe(panel);
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => draw());
  window.addEventListener('online', () => { if (cloud.known && dirty()) soon(500); }); document.addEventListener('visibilitychange', () => { if (document.hidden && cloud.known && dirty()) push(); });
  Promise.resolve(window.claude?.use?.('downloads')).then((d) => { files = d || null; $('t-shot').hidden = !files; }, () => {});
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ D: settledD(), ui, base: cloud.base, sent: cloud.sent })); if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});

// 字型晚一點載入：字型網站連不上時，頁面照樣先出來
const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@500..900&display=swap'; document.head.append(font);
