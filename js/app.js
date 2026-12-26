// 頁面總管：目前的設計、每一步的操作、存檔與復原，並把變化交給面板和 3D。
import { frameOf, DEFAULT_ORDER } from './plan.js';
import { compute, areaOf } from './cost.js';
import { ITEMS, gapTo } from './catalog.js';
import { blocks, issues, snap, freeSpot } from './fit.js';
import { clean, defaults, resize, setPool, setArea } from './design.js';
import { starter } from './arrange.js';
import { lay, roomAt } from './rooms.js';
import { planIn, shownPlans } from './replan.js';
import { rooms } from './editor.js';
import { dresser, fillChips, trayHTML } from './dress.js';
import { dyed } from './paint.js';
import { STAGES, PANELS, val, wid, wan, tie, stepsHTML, liftHTML, whoHTML, EDIT, fitted, hint, summary } from './panels.js';
import { nightAt } from './sky.js';
import { Day, hhmm } from './day.js';
import { DAYS, POKE, isTitle, titleFor, vitals } from './script.js';
import { PALS } from './party.js';

const $ = (id) => document.getElementById(id), J = JSON.stringify, KEY = 'taichung-house-v1';
const app = $('app'), viewEl = $('view'), panel = $('panel'), side = panel.parentElement;
const ui = { stage: 'dream', focus: null, last: null, sel: null, bad: {}, cut: true, night: null, k: 0.5, hour: 7.5, now: null, today: null, vital: null, group: '客廳', playing: false, undo: false, redo: false };
ui.day = { kind: 'normal', n: 0, t: 0, playing: false, speed: 1, follow: true, over: null, had: [] }; // 過一天：哪一種日子、第幾天、播到第幾秒、鏡頭跟不跟、今天的結果、拿過的稱號
let D = defaults(), C, scene = null, past = [], future = [], held = null, pull = null; // held：拖家具前的樣子；pull：正在拉的滑桿

// ---------- 小工具 ----------
const keyOf = (i) => (i === 5 ? 'pool' : i === 0 ? 'garage' : D.order[i - 1]);
const here = () => D.items[keyOf(ui.focus)] || [];
const chosen = () => (ui.focus == null || !ui.sel ? null : here().find((i) => i.id === ui.sel) || null);
const poolNow = () => { const { temp, tub, ...p } = D.pool; return p; }; // 改水溫不用重蓋屋頂
const blocked = (f) => blocks(f, frameOf(D), D.racks, poolNow(), D.order[3] === f);
const darkTheme = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches; // 系統設定成少一點動畫
const nightNow = () => (ui.stage === 'live' ? nightAt(ui.hour) && !(DAYS[ui.day.kind].storm && ui.hour < 18) : ui.night ?? darkTheme());
const canCut = () => ui.focus == null && ui.stage !== 'land' && ui.stage !== 'build';

function sceneState() {
  const items = {}; for (const f of Object.keys(D.items)) items[f] = D.later.includes(f) ? [] : D.items[f];
  return { stage: ui.stage, focus: ui.focus, size: D.size, order: D.order, style: D.style, deco: { ...D.deco }, paint: JSON.parse(J(D.paint)), racks: D.racks, pool: poolNow(), lot: { w: C.lot.w, d: C.lot.d, front: C.lot.front }, side: C.lot.side, later: [...D.later], plans: shownPlans(D), items, room: ui.room || ui.fresh, warm: C.pool.area ? C.water : 0, tub: C.tub, cut: ui.stage === 'build' ? false : ui.stage === 'live' || ui.cut || ui.focus != null, night: nightNow() ? 1 : 0, k: ui.k, sel: ui.sel, ...(ui.stage === 'live' ? { hour: ui.hour, storm: !!DAYS[ui.day.kind].storm, follow: ui.day.follow, day: ui.today, now: ui.now, pals: ui.day.pals } : {}) };
}

// ---------- 畫面 ----------
function refresh() {
  C = compute(D);
  for (const e of document.querySelectorAll('[data-out]')) { const t = tie(val(e.dataset.out, D, C, ui)); if (e.textContent !== t) e.textContent = t; }
  for (const e of document.querySelectorAll('[data-w]')) e.style.width = wid(e.dataset.w, D, C, ui) + '%';
  for (const e of panel.querySelectorAll('input[type=range]')) { e.style.setProperty('--p', ((e.value - e.min) / (e.max - e.min)) * 100 + '%'); if (e.dataset.k) e.setAttribute('aria-valuetext', val(e.dataset.k, D, C, ui)); }
  const pb = $('play'); if (pb) pb.textContent = ui.playing ? '停在這裡' : ui.k >= 0.99 ? '再蓋一次' : ui.k > 0.01 ? '繼續蓋' : '開始蓋';
  tellTotal();
}
let spoken = null, speaking = 0; // 給讀螢幕軟體：停手以後只唸一句最重要的數字
function tellTotal() { const t = `模擬花費 ${wan(C.total)}`; clearTimeout(speaking); if (spoken == null) spoken = t; if (t !== spoken) speaking = setTimeout(() => { $('said').textContent = spoken = t; }, 700); }
function check() { ui.bad = ui.focus == null ? {} : issues(here(), blocked(keyOf(ui.focus)), frameOf(D)); }
let tray = '';
function paintSel() {
  const i = chosen(), bar = $('edit'), on = ui.stage === 'furnish' && !!i; bar.hidden = !on; if (on) { bar.querySelector('.who').innerHTML = whoHTML(i, ui.bad[i.id]); const t = $('tray'), h = trayHTML(i, ui.slot), open = !!ui.tray && !!h, d = $('e-dye'); d.disabled = !h; d.setAttribute('aria-expanded', open); t.hidden = !open; if (open && tray !== h) t.innerHTML = tray = h; } // 只換名字和色盤，按住的按鈕才不會被換掉
  for (const b of panel.querySelectorAll('[data-do=pick]')) b.setAttribute('aria-pressed', b.dataset.v === ui.sel);
  if (ui.stage === 'furnish') scene?.view.select(i, i && ui.bad[i.id]); // 其他步驟由 scene 自己決定要不要框
}
// 重畫以後把鍵盤焦點放回去；原本的按鈕不見了就找最接近的
function focusOn(id) {
  const ok = (e) => e && !e.disabled && e.getClientRects().length, twin = /^(up|down)-/.test(id) ? $(id.replace(/^(up|down)/, (m) => (m === 'up' ? 'down' : 'up'))) : null;
  ([$(id), twin].find(ok) || panel.querySelector('h2'))?.focus({ preventScroll: true });
}
let under = ''; // 正在按的那顆按鈕
function draw({ top = false, free = false } = {}) { // free：清單要往下展開，不用把按鈕留在原地
  const box = document.activeElement, keep = box?.id, caret = box?.dataset?.pal ? box.selectionEnd : null, pin = top || free ? '' : ui.stage === 'live' ? 'trip' : under || (panel.contains(box) ? keep : ''), y0 = pin ? $(pin)?.getBoundingClientRect().top : null;
  C = compute(D); if (ui.stage === 'live') schedule(); ui.undo = past.length > 0; ui.redo = future.length > 0; check(); if (ui.sel && !chosen()) ui.sel = null;
  app.dataset.stage = ui.stage; $('steps').innerHTML = stepsHTML(ui.stage); panel.innerHTML = tie(PANELS[ui.stage](D, C, ui)); fillChips(panel);
  const lift = $('lift'); lift.hidden = ui.stage === 'land' || ui.stage === 'build'; lift.innerHTML = liftHTML(D, ui); lift.classList.toggle('mini', ui.focus != null || ui.stage === 'live');
  viewEl.classList.toggle('dark', nightNow()); $('t-night').setAttribute('aria-pressed', nightNow()); $('t-night').hidden = ui.stage === 'live'; $('t-cut').setAttribute('aria-pressed', !ui.cut); $('t-cut').hidden = !canCut() || ui.stage === 'live'; $('t-follow').hidden = ui.stage !== 'live'; $('t-follow').textContent = ui.day.follow ? '看整棟' : '跟著走'; $('t-all').hidden = ui.focus == null;
  tell(hint(ui, D)); refresh(); if (top) { side.scrollTop = 0; $('steps').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  if (scene) { inset(); scene.update(sceneState()); } paintSel(); if (ui.stage === 'live') { painted = -1; mark24(); if (ui.day.playing) run(); }
  if (y0 != null && side.scrollTop > 0 && $(pin)) side.scrollTop += $(pin).getBoundingClientRect().top - y0; // 上面多出或少掉一張卡片時，手指下的東西不要跳走
  if (keep && document.activeElement?.id !== keep) focusOn(keep); if (caret != null) $(keep)?.setSelectionRange(caret, caret); spare(); // 名字打到一半遇到重畫，游標留在原來的地方
}
let fading = 0; // 操作提示：換步驟時出現，幾秒後或碰到畫面就收起來
function tell(t) { const h = $('hint'); if (h.textContent === t && fading) return; h.textContent = t; h.classList.remove('gone'); clearTimeout(fading); fading = setTimeout(() => h.classList.add('gone'), 8000); }
function inset() {
  if (!scene) return; const lift = $('lift'), tools = $('tools'), w = viewEl.clientWidth, h = viewEl.clientHeight, slim = w < 560;
  const hs = $('hint').style, room = tools.offsetLeft - lift.offsetLeft - lift.offsetWidth - 12, row = ui.stage === 'live' && ui.day.follow && slim && room > 80; // 工具按鈕排成兩行時，提示跟著往上；窄畫面跟著人走的時候，放在按鈕左邊才不會蓋到他
  hs.bottom = `${h - tools.offsetTop + (row ? 8 - tools.offsetHeight : 8)}px`; hs.right = row ? `${w - tools.offsetLeft + 6}px` : ''; hs.maxWidth = row ? `${room}px` : '';
  scene.view.inset = { l: lift.hidden ? 14 : lift.offsetWidth + (slim ? 14 : 28), r: slim ? 10 : 24, t: slim || h < 460 ? 62 : 48, b: ui.focus == null ? 14 : slim ? 60 : 40 }; // 單層時底下留給操作列
}

// 面板往下捲、播放鍵看不到的時候，畫面上補一顆
const spare = () => { const r = $('live-go')?.getBoundingClientRect(), off = ui.stage !== 'live' || !r || r.bottom > side.getBoundingClientRect().top + $('steps').offsetHeight; if ($('t-go').hidden !== off) { $('t-go').hidden = off; inset(); } };
side.addEventListener('scroll', spare, { passive: true });

// ---------- 一句話的訊息 ----------
let hush = 0; const told = new Set(); // 浮在底部，說剛才做了什麼；back 是復原按鈕的字，keep 的要自己關，stay 的碰到下一個修改也不收，once 整次只說一遍
function toast(text, { back = '', keep = false, stay = false, once = false } = {}) {
  if (once && told.has(text)) return; told.add(text); const box = $('toast'), inside = box.contains(document.activeElement); box.dataset.stay = stay ? 1 : '';
  box.innerHTML = `<div><p>${tie(text)}</p>${back ? `<button data-do="undo">${back}</button>` : ''}${keep ? `<button data-do="hush">知道了</button>` : ''}</div>`; clearTimeout(hush); if (!keep) hush = setTimeout(quiet, back ? 9000 : 6000); if (inside) focusOn('undo');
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
  if (news && (held || pull || walls.busy() || cloud.busy)) { cloud.wait = true; return; } // 正在拖家具、拉滑桿或存檔：等放手再看
  const first = !cloud.known, mine = dirty(); cloud.known = true; if (cloud.slow || (cloud.told && !mine)) { cloud.slow = cloud.told = false; quiet(true); }
  if (news) { // 別台裝置存了新的：以雲端為準，這台改過的放進復原；連續換掉兩次，復原也要回到這台自己的那一份
    cloud.told = false; const again = D.at === cloud.over, own = mine || (again && cloud.own), keep = mine || !first; if (keep && !again) past.push(J(D)); future = []; mark = null; D = clean(s.data().state); D.at = cloud.base = at; cloud.over = keep ? at : -1; cloud.own = own; clearTimeout(cloud.timer); cloud.timer = 0; stash(); draw();
    if (own && first && cloud.blank) toast('讀到你存的設計，已經換過來了。剛才的修改是在預設的樣子上改的。', { back: '換回剛才改的', keep: true }); else if (own) toast('別台裝置存過新的設計，已經換成那一份。', { back: '換回剛才這份', keep: true }); else if (!first) toast('已換成別台裝置剛存的設計。', { back: '換回剛才這份' });
    return say(own ? '已換成雲端存的設計，按復原可以換回來' : first ? '已載入上次的設計' : '已載入最新的設計');
  }
  if (old) { cloud.look = true; if (!cloud.busy) soon(600); return; } // 比已知的還舊：不是別台存的新設計
  if (same) { cloud.base = at; stash(); } else if (!at) cloud.base = 0;
  if (dirty()) { if (!cloud.busy) soon(600); } else if (first) say(at ? '已載入上次的設計' : ''); else if (trouble) calm(at ? '已存檔，換裝置打開也在' : '');
}
function settle() { if (!cloud.wait || !cloud.doc || held || pull || walls.busy() || cloud.busy) return; cloud.wait = false; within(cloud.doc.get(), 15000).then((s) => (s.metadata.fromCache ? Promise.reject() : s)).then(arrive, () => { cloud.wait = true; setTimeout(settle, backoff(2)); }); } // 放手以後，補看剛才先擱著的雲端版本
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
function go(stage, at = null) { // at：直接進到那一層
  if (stage !== 'fit') dress.unpeek();
  if (!PANELS[stage]) return; $('print')?.remove(); const was = ui.stage; ui.stage = stage; ui.playing = false; ui.sel = null; ui.tray = false; if (stage !== 'live') ui.day.playing = false; else if (was !== 'live') { ui.focus = null; if (ui.day.over || (ui.today && ui.day.t >= ui.today.total - 0.05)) nextDay(); ui.day.playing = !still(); if (still()) ui.day.follow = false; } // 走進「入住」就開始過；系統設定少一點動畫的話，等按了再開始
  if (stage === 'furnish') { ui.focus = ui.focus ?? ui.last ?? [4, 3, 2, 1].find((i) => !D.later.includes(keyOf(i))) ?? 0; ui.group = val('group', D, C, ui); } else if (at != null) ui.focus = ui.last = at; else if (stage !== 'fit' || was !== 'furnish') ui.focus = null; ui.room = ui.fresh = null;
  draw({ top: true }); if (stage === was) scene?.home(); if (stage === 'build' && was !== 'build' && scene && !still()) { ui.k = 0; play(); } // 走進工地就自己蓋起來。再按一次同一步，鏡頭擺回來
}
function setFloor(i) { const whole = (k) => k == null || k === 5, top = ui.focus !== i && (ui.stage === 'plan' || (ui.stage === 'fit' && (whole(ui.focus) || whole(i)))); if (ui.stage === 'fit') dress.unpeek(); ui.focus = ui.last = i; ui.sel = ui.room = ui.fresh = null; ui.kind = ''; ui.group = val('group', D, C, ui); draw({ top }); } // 再按一次同一層不會跳走，回整棟按「全」
function select(id) { ui.sel = id; paintSel(); }

// ---------- 住進去過一天 ----------
// 住過幾天、拿過哪些稱號只記在這台裝置，和你的設計分開存；過一天不會改到設計
const DAYS_KEY = 'taichung-house-days', days = { n: 0, had: [], cat: false, last: {}, kind: 'normal', pals: PALS.map((p) => p.name) }, fits = (v) => { let w = 0; return (Intl.Segmenter ? Array.from(new Intl.Segmenter().segment(v), (x) => x.segment) : [...v]).filter((c) => (w += c > '\u2e7f' ? 2 : 1) <= 12).join(''); }, nick = (v, i) => fits(String(v ?? '').replace(/\s+/g, ' ').trim()).trim() || PALS[i].name; // pals：朋友的名字，中文六個字，英文十二個字母
try { const d = JSON.parse(localStorage.getItem(DAYS_KEY)) || {}; Object.assign(days, { n: Math.min(9999, Math.max(0, Math.floor(+d.n) || 0)), had: [].concat(d.had || []).filter(isTitle), cat: !!d.cat, last: d.last && typeof d.last === 'object' ? d.last : {}, kind: Object.hasOwn(DAYS, d.kind) ? d.kind : 'normal', pals: PALS.map((p, i) => nick(Array.isArray(d.pals) ? d.pals[i] : '', i)) }); } catch { /* 沒有紀錄 */ }
Object.assign(ui.day, { n: days.n, had: days.had, kind: days.kind, pals: days.pals, invite: !days.last.party });
const keepDays = () => { days.kind = ui.day.kind; try { localStorage.setItem(DAYS_KEY, J(days)); } catch { /* 不能記也能玩 */ } };
let typed = -1e9, planned = '', beat = 0, beatAt = 0, settleUntil = 0, painted = -1, wrote = 0, pokes = 0;
function schedule() { // 設計或日子換了就重排行程，停在同一個時刻
  const { day } = ui, { kind, n } = day, cat = day.cat ?? newCat(), key = J([D.size, D.order, D.items, D.plans, D.later, D.racks, D.pool, D.area, D.zone, kind, n, cat]);
  if (key !== planned) { const same = ui.today && ui.today.kind === kind && ui.today.n === n, h = same ? ui.today.hour(day.t) : 0; ui.today = new Day(JSON.parse(J(D)), C, n, DAYS[kind].run, { kind, cat, storm: !!DAYS[kind].storm }); planned = key; if (same) day.t = day.t < 0.1 ? 0 : ui.today.when(h); else day.t = Math.min(day.t, ui.today.total); if (day.over) day.over = null; }
  look();
}
function look() { const s = ui.now = ui.today.at(ui.day.t); ui.hour = s.hour; ui.vital = vitals(ui.today, s); return s; }
function run() { if (!beat) { beatAt = performance.now(); beat = requestAnimationFrame(step); } }
function linger(ms) { if (ui.stage === 'live' && ui.today) { settleUntil = performance.now() + ms; run(); } } // 停著的時候轉了鏡頭：再算一下子，擋到人的家具才會蹲下去
function step(t) {
  beat = 0; if (ui.stage !== 'live' || !ui.today) return; const { day } = ui, dt = Math.min(0.1, Math.max(0, (t - beatAt) / 1000)); beatAt = t;
  if (day.playing && pull?.t.id !== 'hour' && /ready|flat/.test(viewEl.className)) day.t = Math.min(ui.today.total, day.t + dt * day.speed);
  const s = look(); scene?.act(s, Math.max(dt, 0.001)); if (day.playing && s.fx === 'photo' && s.k > 0.67 && s.k < 0.9 && !$('print') && !printed) print(); else if (printed && s.fx !== 'photo') printed = false; if (t - wrote > 90 || s.n !== painted) { wrote = t; mark24(); }
  const end = !day.over && day.t >= ui.today.total - 0.01 && pull?.t.id !== 'hour'; if (end && t - typed > 4000) return bedtime(); if (day.playing || end || t < settleUntil) beat = requestAnimationFrame(step); else { mark24(); scene?.pause(); }
}
// 大合照：閃光燈一亮就洗出來，從畫面下面滑上來，過一會兒收走；一天結束的卡片上再看大張的
let printed = false; function develop() { const key = planned + J([D.style, D.deco, D.paint]); if (ui.album && shotOf === key) return; film = (!viewEl.classList.contains('flat') && scene?.photo(ui.today)) || null; ui.album = film?.toDataURL('image/jpeg', 0.88) || null; shotOf = key; }
function print() { printed = true; develop(); if (!ui.album) return; const f = document.createElement('figure'), i = new Image(); f.id = 'print'; f.className = 'pola'; f.setAttribute('aria-hidden', 'true'); i.src = ui.album; i.alt = ''; f.append(i); viewEl.append(f); setTimeout(() => f.remove(), 3600); }
function mark24() { // 只換會變的字，播放的時候面板不重畫
  const { day, now: s } = ui, dark = nightNow(); viewEl.classList.toggle('dark', dark); for (const e of document.querySelectorAll('[data-out]')) { const t = tie(val(e.dataset.out, D, C, ui)); if (e.textContent !== t) e.textContent = t; }
  const bar = $('hour'); if (bar) { if (pull?.t !== bar) bar.value = ui.hour; $('trip').style.setProperty('--x', (ui.hour - ui.today.start) / (ui.today.end - ui.today.start)); if (!(day.playing && document.activeElement === bar && s.n === painted && performance.now() > settleUntil)) bar.setAttribute('aria-valuetext', val('when', D, C, ui)); } // 播放時焦點停在滑桿上，換一件事才唸，不然會唸個不停
  for (const b of document.querySelectorAll('#lift [data-do=visit]')) b.setAttribute('aria-current', +b.dataset.v === (s.riding ? Math.round(s.lift) : s.f) ? 'location' : 'false');
  if (s.n === painted) return; painted = s.n; $('plan')?.querySelectorAll('button').forEach((b, i) => { b.className = i < s.n ? 'past' : ''; b.setAttribute('aria-current', i === s.n ? 'step' : 'false'); });
  const t = `${hhmm(s.ev.h)} ${s.ev.name}。${day.playing && day.speed > 1 ? '' : s.ev.say.map((x, i) => (s.ev.by.every((k) => k < 0) ? x : `${day.pals[s.ev.by[i]] || '你'}說，${x}`)).join('')}`; if (!day.over && $('said').textContent !== t) $('said').textContent = t; // 給讀螢幕軟體：幾點、在做什麼、說了什麼
}
function seek(e) { if (!e) return; const { day } = ui; day.t = day.playing ? Math.max(e.go, e.t - 0.6) : e.t + Math.min(1.6, (e.t1 - e.t) * 0.4); settleUntil = performance.now() + 1500; if (day.over) { day.over = null; return draw(), run(); } run(); }
function visit(i) { const { today: T, day } = ui, list = T.events.filter((e) => e.level === i); if (!list.length) { const t = `今天不去${i === 5 ? '屋頂' : ` ${i + 1} 樓`}。`; if (!scene) return toast(t); $('said').textContent = t; return scene.poke(t); } if (!day.follow) { day.follow = true; draw(); } seek(list.find((e) => e.t > day.t + 0.7) || list[0]); } // 按樓層：跳到下一次在那一層的時候
function bedtime() { // 一天過完：發稱號
  const { day, today: T } = ui, v = T.tally(T.total), title = day.won?.key === planned ? day.won.title : titleFor(T, day.kind, days.had); day.won = { key: planned, title }; day.playing = false; // 同一天倒回去再看一次，稱號不會變
  day.over = { title, v, was: days.last[day.kind]?.floors, next: ['party', 'storm', 'lazy', 'normal'].find((k) => k !== day.kind && !days.last[k]) }; days.n = day.n + 1; if (!days.had.includes(title)) days.had = ui.day.had = [...days.had, title]; days.last[day.kind] = { floors: v.floors }; if (T.cat === 1) days.cat = true; day.invite = !days.last.party; develop(); keepDays(); $('said').textContent = `一天過完了，今天的稱號：${title}`; draw(); scene?.pause();
  const c = panel.querySelector('.card'), y = (e, k) => e.getBoundingClientRect()[k] - side.getBoundingClientRect().top + side.scrollTop; side.scrollTo({ top: Math.max(0, Math.min(y(c, 'top') - $('steps').offsetHeight - 8, y(c.querySelector('.row'), 'bottom') + 12 - side.clientHeight)), behavior: still() ? 'auto' : 'smooth' }); // 稱號和按鈕都要看得到
}
function newCat() { return (ui.day.cat = days.cat ? 2 : ui.day.n > 0 && ui.day.kind !== 'lazy' ? 1 : 0); } // 第二天起，機櫃上會多一隻貓。1：今天第一次見面
function nextDay() { $('print')?.remove(); Object.assign(ui.day, { n: days.n, t: 0, over: null, playing: false }); ui.album = null; newCat(); }

// ---------- 家具 ----------
function edit(fn, tag) { const i = chosen(); if (!i) return; change(() => { fn(i, D.items[keyOf(ui.focus)]); }, tag && `${tag}:${i.id}`); }
const put = (i, x, z, magnet) => Object.assign(i, snap(i, x, z, frameOf(D), magnet));
function add(t, near) {
  const f = keyOf(ui.focus), list = D.items[f], spot = freeSpot(t, f, frameOf(D), list, blocked(f), near), id = `${t}-${Date.now().toString(36)}`;
  change(() => { list.push({ id, t, x: spot.x, z: spot.z, r: spot.r, ...(near?.c && { c: near.c }), ...(near?.c2 && { c2: near.c2 }) }); ui.sel = id; });
}
function nudgeBy(sx, sy, step) { // 依照目前視角，把「往右、往上」換成房子裡的方向
  const c = scene?.view.cam.matrixWorld.elements, a = c ? Math.atan2(c[2], c[0]) : 0, q = Math.round(a / (Math.PI / 2)) * (Math.PI / 2), rx = Math.round(Math.cos(q)), rz = Math.round(Math.sin(q));
  edit((i) => put(i, i.x + (rx * sx + rz * sy) * step, i.z + (rz * sx - rx * sy) * step, false), 'nudge');
}

// ---------- 按鈕 ----------
const WAY = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };
const ACTS = {
  undo, redo, go: (v, b) => { const at = b?.dataset.at, i = at === 'pool' ? 4 : D.order.indexOf(at); if (i >= 0) ui.focus = i + 1; go(v); if (at && i < 0) { const e = $(at), one = e?.type === 'range'; e?.closest(one ? '.range' : 'section').scrollIntoView({ block: one ? 'center' : 'start' }); } }, // at：直接帶到那一層樓，或那一個選項
  floor: (v) => { if (ui.focus === (v === 'all' ? null : +v)) scene?.home(); if (v !== 'all') return setFloor(+v); const f = ui.focus; ui.focus = ui.sel = ui.room = ui.fresh = null; draw({ top: ui.stage === 'plan' }); if (ui.stage === 'fit') ($(`in-${f}`)?.closest('section') || panel).scrollIntoView({ block: 'start' }); }, rewall: () => go('plan', ui.focus),
  cut: () => { ui.was = null; ui.cut = !ui.cut; draw(); }, night: () => { ui.was = null; ui.night = !nightNow(); draw(); },
  live: () => { const d = ui.day; if (d.over || (!d.playing && ui.today && d.t >= ui.today.total - 0.05)) { nextDay(); d.playing = true; return draw(); } d.playing = !d.playing; mark24(); if (d.playing) run(); else scene?.pause(); }, kind: (v) => { if (v === ui.day.kind && !ui.day.over) return; ui.day.kind = v; nextDay(); ui.day.playing = true; keepDays(); draw(); },
  jump: (v) => { const { t } = ui.day, E = ui.today.events, i = ui.today.now(t); seek(v > 0 ? E[Math.min(E.length - 1, i + 1)] : t - E[i].t > 2.5 ? E[i] : E[Math.max(0, i - 1)]); }, event: (v) => seek(ui.today.events[+v]), visit: (v) => visit(+v),
  pace: () => { ui.day.speed = { 1: 2, 2: 4, 4: 1 }[ui.day.speed]; mark24(); }, follow: () => { ui.day.follow = !ui.day.follow; draw(); linger(1500); },
  spin: (v) => { scene?.view.spin(+v); linger(1200); }, zoom: (v) => { scene?.view.zoom(+v); linger(1000); },
  size: (v) => change(() => toSize(v)), grade: (v) => change(() => { D.grade = v; }),
  up: (v) => swap(+v, +v + 1), down: (v) => swap(+v, +v - 1),
  later: (v) => { const [f, on] = v.split(':'), was = C.total; if (change(() => { D.later = DEFAULT_ORDER.filter((k) => (k === f ? +on : D.later.includes(k))); }) && ui.stage === 'furnish') toast(fitted(D, f, was, C), { back: '復原' }); }, // 家具那一步看不到總價，所以說一聲
  fill: () => { const was = C.total; if (change(() => { D.later = []; })) toast(`每一層都裝好了，模擬花費從 ${wan(was)}變成 ${wan(C.total)}。`, { back: '復原' }); },
  hush: () => quiet(true), warmAuto: () => { if (change(() => { delete D.pool.temp; })) toast(`水溫交給機房了，${val('water', D, C, ui)}。`, { back: '復原' }); },
  pick: (v) => select(v === ui.sel ? null : v), none: () => { const id = ui.sel; select(null); if (id) focusOn(`it-${id}`); }, add: (t) => add(t), group: (v) => { ui.group = v; draw(); },
  nudge: (v) => nudgeBy(...WAY[v], 0.1), rot: () => edit((i) => { i.r = (i.r + 90) % 360; put(i, i.x, i.z); }),
  dup: () => { const i = chosen(); if (i) add(i.t, i); },
  del: () => { const list = here(), k = list.indexOf(chosen()); if (k < 0) return; const next = list[k + 1] || list[k - 1], name = ITEMS[list[k].t].n; edit((i, l) => { l.splice(l.indexOf(i), 1); }); focusOn(next ? `it-${next.id}` : 'undo'); toast(`已刪除${gapTo(name)}`, { back: '復原' }); },
  tidy: () => { ui.sel = null; const f = keyOf(ui.focus); if (change(() => { D.items[f] = dyed(starter(f, frameOf(D), D.pool.kind), D.items[f]); })) toast(D.plans[f] ? '整層重新擺好了。' : '這層已恢復原本的擺法', { back: '復原' }); else { draw(); toast(D.plans[f] ? '這樣已經是我擺得最好的了。' : '這層本來就是原本的擺法'); } },
  restart: (v, b) => { // 會清掉全部，所以要按兩次
    const now = performance.now(), first = +b.dataset.sure || 0; if (now - first < 400 && first) return;
    if (!first) { const text = b.textContent; b.dataset.sure = now; b.textContent = $('said').textContent = '再按一次就全部清掉'; b.classList.add('sure'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = text; b.classList.remove('sure'); } }, 6000); return; }
    if (change(() => { const at = D.at; D = defaults(); D.at = at; })) toast('已清掉修改，回到最初的設計', { back: '復原' }); else { draw(); toast('現在就是最初的設計'); }
  },
  play, shot, copy, album: () => save('大合照.jpg', () => new Promise((r) => film.toBlob(r, 'image/jpeg', 0.92))),
};
// 換大小再換回來，中間沒動過家具，就照原本的擺法放回去，不會愈換愈歪
let shelf = { after: '', by: {} }; const layout = () => J([D.items, D.plans, D.order, D.racks, D.pool.kind]);
function toSize(v) { if (v === D.size) return; if (layout() !== shelf.after) shelf.by = {}; shelf.by[D.size] = J([D.items, D.plans]); resize(D, v); if (shelf.by[v]) [D.items, D.plans] = JSON.parse(shelf.by[v]); shelf.after = layout(); }
function swap(a, b) { if (a < 0 || b < 0 || a > 3 || b > 3) return; ui.focus = null; change(() => { [D.order[a], D.order[b]] = [D.order[b], D.order[a]]; }); }
function play() {
  if (ui.playing) { ui.playing = false; return draw(); }
  ui.playing = true; const from = ui.k >= 0.99 ? 0 : ui.k; ui.k = from; draw(); let last = performance.now();
  const step = (t) => { if (!ui.playing || ui.stage !== 'build') return; ui.k = Math.min(1, ui.k + Math.min(200, Math.max(0, t - last)) / 11000); last = t; const s = $('k'); if (s) s.value = ui.k * 100; refresh(); scene?.update(sceneState()); if (ui.k < 1) requestAnimationFrame(step); else { ui.playing = false; draw(); } };
  requestAnimationFrame(step);
}
let files = null, film = null, shotOf = ''; // film：今天的大合照。shotOf：照片是哪一天拍的
function shot() { return save('我未來的房子.png', () => scene.view.shot()); }
async function save(filename, make) {
  try { await files.save({ filename, data: await make() }); }
  catch (e) { if (e?.code === 'declined') return; if (e?.code === 'rate_limited') return toast('等一下再按一次'); $('t-shot').hidden = ui.nosave = true; $('album')?.remove(); toast('這裡不能存圖，請改用截圖'); }
}
async function copy() {
  const text = summary(D, compute(D), ui.day.over?.title), box = $('plain');
  try { await navigator.clipboard.writeText(text); toast('房子介紹已複製'); } catch { if (box) { box.hidden = false; box.value = text; box.focus(); box.select(); } toast('這裡不能自動複製，文字已選好，可以自己複製'); }
}

const walls = rooms({ D: () => D, ui, change, toast, draw, settle, still }); Object.assign(ACTS, walls.acts); // 格局那一步的隔間編輯
const dress = dresser({ D: () => D, ui, change, toast, draw, edit, paintSel }); Object.assign(ACTS, dress.acts); // 裝潢和換色
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-do]'); if (!b || b.disabled) return; if (b.dataset.do === 'nudge' && hold.ran) { hold.ran = false; return; } under = b.id; try { ACTS[b.dataset.do]?.(b.dataset.v, b); } finally { under = ''; } });
// 移動家具的方向鍵：按住就一直走，放開才停
const hold = { timer: 0, ran: false }, letGo = () => { clearTimeout(hold.timer); hold.timer = 0; };
document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('[data-do=nudge]'); letGo(); hold.ran = false; if (!b || e.button) return; const step = () => { if (!chosen()) return letGo(); hold.ran = true; ACTS.nudge(b.dataset.v); hold.timer = setTimeout(step, 90); }; hold.timer = setTimeout(step, 380); });
for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, letGo, true); window.addEventListener('blur', letGo); // blur 不用捕捉階段，不然重畫時的失焦也會被當成放手

// 滑桿：拉的時候只更新數字，放開才算一次修改；捲動頁面時不小心碰到就還原
const setPath = (path, v) => { const p = path.split('.'), last = p.pop(); let o = D; for (const k of p) o = o[k]; o[last] = v; };
const isRange = (t) => t?.type === 'range' && !!t.dataset?.set;
document.addEventListener('pointerdown', (e) => { if (isRange(e.target)) pull = { t: e.target, v0: e.target.value, k: ui.k, at: ui.day.t, before: J(D) }; }, true);
document.addEventListener('input', (e) => {
  const t = e.target, who = t.dataset?.pal; if (who) { typed = performance.now(); if (!e.isComposing && fits(t.value) !== t.value) t.value = fits(t.value); days.pals[who] = nick(t.value, who); keepDays(); scene?.call(days.pals); return mark24(); } if (!isRange(t)) return; const path = t.dataset.set;
  if (path === 'ui.k') { ui.playing = false; ui.k = t.value / 100; refresh(); scene?.update(sceneState()); return; }
  if (path === 'ui.hour') { ui.day.t = ui.today.when(+t.value); if (ui.day.over && !pull) { ui.day.over = null; draw(); } settleUntil = performance.now() + 1300; run(); return; }
  pull ??= { t, before: J(D) }; setPath(path, +t.value); refresh(); if (path.startsWith('pool')) scene?.update(sceneState());
});
document.addEventListener('pointercancel', (e) => {
  const p = pull; if (!p || p.t !== e.target) return; pull = null; if (p.v0 != null) p.t.value = p.v0;
  if (p.t.dataset.set === 'ui.k') ui.k = p.k; else if (p.t.dataset.set === 'ui.hour') { ui.day.t = p.at; draw(); } else D = JSON.parse(p.before); refresh(); scene?.update(sceneState()); settle();
}, true);
function release() { const p = pull; if (!p) return; pull = null; if (p.t.id === 'hour') run(); if (p.t.id === 'hour' && ui.day.over && ui.day.t < ui.today.total - 0.05) { ui.day.over = null; draw(); } if (p.before !== J(D)) { commit(p.before, p.t.dataset.set); draw(); } settle(); }
for (const n of ['pointerup', 'keyup']) document.addEventListener(n, () => { if (pull) setTimeout(release); }, true); // 拉出去又拉回原位時，瀏覽器不會送 change
document.addEventListener('change', (e) => {
  const t = e.target, path = t.dataset?.set; if (t.dataset?.pal) t.value = days.pals[t.dataset.pal]; if (!path || path.startsWith('ui.')) return; if (isRange(t)) { pull ??= { t, before: J(D) }; setPath(path, +t.value); return release(); }
  const was = areaOf(D), own = D.landPrice; change(() => { if (path === 'pool.kind') setPool(D, t.value); else if (path === 'area') setArea(D, t.value); else setPath(path, 'num' in t.dataset ? +t.value : t.value); });
  if (path === 'area' && own != null) toast(`一坪換成${D.landPrice == null ? '這裡的行情' : '你之前在這裡喊的'} ${wan(C.price)}。${was.name}那裡你喊的 ${wan(own)}會留著。`, { back: '復原' });
});
document.addEventListener('keydown', (e) => {
  if (held) { e.preventDefault(); return; } const typing = e.target.closest?.('input,textarea,select'); if (e.key === 'Enter' && (e.target.dataset?.pal || 'room' in (e.target.dataset || {})) && !e.isComposing && e.keyCode !== 229) return e.target.blur(); // 名字打完按「完成」，手機鍵盤就收起來
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !(typing && typing.type !== 'range' && typing.type !== 'checkbox' && typing.type !== 'radio')) { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (e.key === 'Escape' && ui.focus != null && !chosen() && !held && (e.target === document.body || e.target.closest?.('#view'))) return ACTS.floor('all');
  if (e.key === ' ' && ui.stage === 'live' && (e.target === document.body || e.target.closest?.('#view') && !e.target.closest('button'))) { e.preventDefault(); return ACTS.live(); } // 空白鍵：播放、暫停
  if (typing || ui.stage !== 'furnish' || !chosen() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!(e.target === document.body || e.target.closest('#view,#edit,[data-do=pick],[data-do=add]'))) return;
  if (e.target.closest?.('#tray')) { if (e.key === 'Escape') { ACTS.tray(); $('e-dye').focus(); } return; }
  const step = e.shiftKey ? 0.5 : 0.05, k = e.key.startsWith('Arrow') && WAY[e.key.slice(5).toLowerCase()];
  if (k) { e.preventDefault(); nudgeBy(k[0], k[1], step); } else if (e.key === 'r' || e.key === 'R') ACTS.rot(); else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); ACTS.del(); } else if (e.key === 'Escape') ACTS.none();
});

// ---------- 3D ----------
let gone = 0; // 3D 斷掉太久，就先用文字過
const hooks = {
  touched: (on) => { if (on) $('hint').classList.add('gone'); linger(on ? 15000 : 900); }, resized: inset,
  floor: (i) => { if (ui.stage === 'live') visit(i); else if (ui.stage !== 'land' && ui.stage !== 'build') setFloor(i); }, poke: (k = -1) => { const L = PALS[k]?.poke || POKE; scene.poke(L[pokes++ % L.length], k); }, room: (x, z) => { if (!['plan', 'fit'].includes(ui.stage) || ui.focus == null || ui.focus > 4 || (ui.stage === 'fit' && D.later.includes(keyOf(ui.focus)))) return; const f = keyOf(ui.focus), fr = frameOf(D), lo = lay(f, fr, planIn(D, f)), r = roomAt(lo, x, z) || (x < fr.f && lo.L.find((q) => z <= q.b)); if (r) ACTS.room(r.id); }, you: () => (ui.day.follow ? hooks.poke(scene.talker()) : ACTS.follow()), leave: () => ACTS.floor('all'),
  lost: (on) => { clearTimeout(gone); viewEl.classList.remove('flat'); viewEl.classList.toggle('ready', !on); $('waitmsg').textContent = on ? '3D 暫停了，正在恢復' : ''; if (on) gone = setTimeout(() => { viewEl.classList.add('flat'); $('waitmsg').textContent = '3D 還沒回來，先看文字。重新整理可以再試一次'; }, 8000); },
  select: (id) => { if (id !== ui.sel) select(id); },
  dragStart: () => { held = J(D); },
  drag: (id, x, z) => { const i = here().find((o) => o.id === id); if (!i) return; put(i, x, z); scene.nudge(id, i.x, i.z, i.r); check(); paintSel(); },
  dragEnd: () => { const before = held; held = null; if (before && before !== J(D)) { scene.settled(here(), keyOf(ui.focus)); commit(before); } draw(); settle(); },
};
async function load3D() {
  try { const { createScene } = await import('./scene.js'); scene = createScene(viewEl, hooks); viewEl.classList.add('ready'); draw(); }
  catch (e) { scene = null; console.warn('3D 沒有載入', e); viewEl.classList.add('flat'); $('waitmsg').textContent = '這台裝置現在畫不出 3D，其他步驟照常能玩'; }
}

function start(data) {
  let local = null; try { local = JSON.parse(localStorage.getItem(KEY)); } catch { /* 沒有存檔 */ } const from = data?.D ? { ...data.D, base: data.base, sent: data.sent } : local;
  if (from) { D = clean(from); cloud.base = Number(from.base) || 0; cloud.sent = [].concat(from.sent || []).map(Number).filter(Boolean); }
  if (data?.ui && STAGES.some((s) => s.id === data.ui.stage)) Object.assign(ui, data.ui, { playing: false, sel: null, day: { ...ui.day, ...data.ui.day } }); if (still()) ui.day.follow = false; Object.assign(ui.day, { had: days.had, pals: days.pals }); if (!DAYS[ui.day.kind]) ui.day.kind = 'normal';
  $('edit').innerHTML = EDIT; draw(); load3D(); connect();
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => draw());
  window.addEventListener('online', () => { if (cloud.known && dirty()) soon(500); }); document.addEventListener('visibilitychange', () => { if (document.hidden && cloud.known && dirty()) push(); });
  Promise.resolve(window.claude?.use?.('downloads')).then((d) => { files = d || null; $('t-shot').hidden = ui.nosave = !files; }, () => {});
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ D: settledD(), ui: { ...ui, now: null, today: null, vital: null, album: null, day: { ...ui.day, pals: null } }, base: cloud.base, sent: cloud.sent })); if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});

// 字型晚一點載入：字型網站連不上時，頁面照樣先出來
const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@500..900&display=swap'; document.head.append(font);
