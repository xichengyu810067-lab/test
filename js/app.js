// 頁面總管：現在的設計、走到哪一站、每一顆按鈕做什麼，再把變化交給面板、3D 和存檔。
import { frameOf } from './plan.js';
import { compute } from './sim.js';
import { ITEMS, kin, gapTo, zh } from './catalog.js';
import { GEAR, gearNow, cleanGear } from './gear.js';
import { blocks, issues, snap, freeSpot, nearSpot, roofSpot, yardSpot } from './fit.js';
import { outs } from './nav.js';
import { clean, resize, setPool, trade, fresh, defaults, yardWas, moveYard, tidyYard, backIn, edges, yardAll } from './design.js';
import { frameFor, reach as reachOf, soilOf, fenceOf, zonesOf, zoneAt, cleanYard, outKit, ZONES, jams } from './yard.js';
import { lay, roomAt, roomName } from './rooms.js';
import { tidy, roomsIn, home, reorder } from './replan.js';
import { seat } from './arrange.js';
import { wholePanel } from './whole.js';
import { floorPanel } from './floor.js';
import { roofPanel } from './roof.js';
import { yardPanel, yarder } from './yardpanel.js';
import { utilPanel, utiler, chart24, eaters } from './utilpanel.js';
import { routes } from './util.js';
import { placePanel } from './place.js';
import { quotePanel, teller } from './quote.js';
import { dayPanel, lit } from './dayview.js';
import { asked, calls } from './garden.js';
import { rooms, kept, lost, say as listed } from './editor.js';
import { dresser, fillChips, trayHTML, keptBy, SWAPS } from './dress.js';
import { racker } from './server.js';
import { saver } from './cloud.js';
import { summary } from './advice.js';
import { dyed } from './paint.js';
import { STYLES } from './styles.js';
import { PLACES } from './places.js';
import { LEVEL, toStation, keyOf, placeOf, kindOf, tabsOf, tabNow, stageOf, stepsHTML, liftHTML, hint, hasRacks } from './stations.js';
import { val } from './numbers.js';
import { esc, tie } from './ui.js';
import { nightAt } from './sky.js';
import { Day, hhmm } from './day.js';
import { DAYS, POKE, isTitle, titleFor, vitals } from './script.js';
import { PALS } from './party.js';

const $ = (id) => document.getElementById(id), J = JSON.stringify, MANY = 140; // MANY：一層最多幾件
const app = $('app'), viewEl = $('view'), panel = $('panel'), side = panel.parentElement;
const PANEL = { all: wholePanel, floor: floorPanel, roof: roofPanel, yard: yardPanel, util: utilPanel, land: placePanel, cost: quotePanel, live: dayPanel };
// at：走到哪一站，1F 到屋頂是 0 到 5，院子是 6。tab：每種站打開哪一頁。room：選到哪一間。sel：選到哪件家具
const ui = { at: 'all', tab: { all: 'size', floor: 'room', roof: 'pool', yard: 'lot', util: 'use' }, stage: 'dream', focus: null, room: null, sel: null, bad: {}, cut: true, night: null, k: 1, hour: 7.5, now: null, today: null, vital: null, group: '', undo: false, redo: false };
ui.day = { kind: 'normal', n: 0, t: 0, playing: false, speed: 1, follow: true, over: null, had: [] }; // 過一天：哪一種日子、第幾天、播到第幾秒、鏡頭跟不跟、今天的結果、拿過的稱號
let D = defaults(), C, scene = null, past = [], future = [], held = null, pull = null; // held：拖家具前的樣子；pull：正在拉的滑桿

// ---------- 小工具 ----------
const floorNow = () => keyOf(D, ui.focus), here = () => (ui.focus == null ? [] : D.items[floorNow()]);
const chosen = () => (ui.focus == null || !ui.sel ? null : here().find((i) => i.id === ui.sel) || null);
const poolNow = () => { const { temp, tub, ...p } = D.pool; return p; }; // 改水溫不用重蓋屋頂
const frameAt = () => frameFor(D, floorNow()), blocked = (f) => blocks(f, frameFor(D, f), poolNow(), D.order[3] === f);
const darkTheme = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches; // 系統設定成少一點動畫
const nightNow = () => (ui.at === 'live' ? nightAt(ui.hour) && !(DAYS[ui.day.kind].storm && ui.hour < 18) : ui.night ?? darkTheme());
const canCut = () => kindOf(ui.at) === 'all';
const settledD = () => JSON.parse(held || pull?.before || J(D)); // 拖到一半、拉到一半的樣子不存

function sceneState() {
  const live = ui.at === 'live'; return { stage: ui.stage, focus: ui.focus, size: D.size, order: D.order, style: D.style, deco: { ...D.deco }, paint: JSON.parse(J(D.paint)), pool: poolNow(), area: D.area, lot: { w: C.lot.w, d: C.lot.d, front: C.lot.front }, yard: { R: reachOf(D), G: soilOf(D), W: fenceOf(D), gate: D.gate }, out: outKit(D), pull: !!pull, side: C.lot.side, plans: D.plans, items: { ...D.items }, room: ui.room || ui.fresh, warm: C.pool.area ? C.water : 0, tub: C.tub, cut: ui.at !== 'land' && ui.at !== 'cost' && (live || ui.at === 'util' || ui.cut || ui.focus != null), night: nightNow() ? 1 : 0, k: ui.k, got: ui.show ? ui.got : null, sel: ui.sel, ...(ui.at === 'util' ? { pipes: routes(D, C), sys: { use: 'power' }[tabNow(D, ui)] || tabNow(D, ui) } : {}), ...(live ? { hour: ui.hour, storm: !!DAYS[ui.day.kind].storm, follow: ui.day.follow, day: ui.today, now: ui.now, pals: ui.day.pals } : {}) };
}

// ---------- 畫面 ----------
const write = () => { for (const e of document.querySelectorAll('[data-out]')) { const t = tie(val(e.dataset.out, D, C, ui)); if (e.textContent !== t) e.textContent = t; } };
const fillBar = (e) => e.style.setProperty('--p', `${((e.value - e.min) / (e.max - e.min)) * 100}%`);
function refresh() { C = compute(D); write(); for (const e of panel.querySelectorAll('input[type=range]')) { fillBar(e); if (e.dataset.k) e.setAttribute('aria-valuetext', val(e.dataset.k, D, C, ui)); } const f = $('fixes'); if (f && pull) f.hidden = true; if (pull && $('live24')) { $('live24').innerHTML = tie(chart24(D, C, ui)); $('live-eat').innerHTML = tie(eaters(D, C, ui)); } }
function check() { ui.bad = ui.focus == null ? {} : issues(here(), blocked(floorNow()), frameAt()); }
let tray = '';
function paintSel() {
  const i = chosen(), bar = $('edit'), on = ui.stage === 'furnish' && !!i; bar.hidden = !on;
  if (on) { // 只換名字和色盤，按住的按鈕才不會被換掉
    const bad = ui.bad[i.id], h = trayHTML(i, ui.slot, Object.values(D.items).some((l) => l.some((j) => j.t === i.t && (j.c !== i.c || j.c2 !== i.c2)))), open = !!ui.tray && !!h, t = $('tray'), d = $('e-dye');
    bar.querySelector('.who').innerHTML = `<b>${ITEMS[i.t].n}</b>${bad ? `<span class="bad">${esc(bad)}</span>` : ''}`; d.textContent = SWAPS[kin(i.t)]?.b || '換色'; d.disabled = !h; d.setAttribute('aria-expanded', open); const job = ui.at === 6 && calls(kin(i.t), ui.day.kind)[0], ask = $('e-call'); ask.hidden = !job; if (job) ask.textContent = zh`叫${job.kind === 'party' ? '大家' : '小人'}來${job.n.replace('在院子', '')}`; t.setAttribute('aria-label', d.textContent); t.hidden = !open; if (open && tray !== h) t.innerHTML = tray = h;
  } else tray = '';
  for (const b of panel.querySelectorAll('[data-do=pick]')) b.setAttribute('aria-pressed', b.dataset.v === ui.sel); if (ui.stage === 'furnish') scene?.view.select(i, i && ui.bad[i.id]); // 其他頁由 scene 自己決定要不要框
}
// 重畫以後把鍵盤焦點放回去。原本的按鈕不見了，就放到原本順序裡離它最近、還在的那一顆
const reach = (e) => e && !e.disabled && e.getClientRects().length > 0, order = () => [...panel.querySelectorAll('button[id],input[id],textarea[id]')].map((e) => e.id);
function focusOn(id, list = []) {
  let e = $(id); const at = list.indexOf(id); if (!reach(e) && at >= 0) for (let k = 1; k < list.length; k++) { e = [list[at + k], list[at - k]].map((x) => x && $(x)).find(reach); if (e) break; }
  (reach(e) ? e : panel.querySelector('h2'))?.focus({ preventScroll: true });
}
let under = ''; // 正在按的那顆按鈕
function draw({ top = false, free = false } = {}) { // free：清單要往下展開，不用把按鈕留在原地
  stale = false; const box = document.activeElement, keep = box?.tagName === 'H2' && panel.contains(box) ? '-' : box?.id, list = panel.contains(box) ? order() : [], caret = box?.matches?.('[data-pal],[data-room]') ? box.selectionEnd : null, pin = top || free ? '' : ui.at === 'live' ? 'trip' : [under, keep].find((id) => id && panel.contains($(id))) || '', y0 = pin ? $(pin)?.getBoundingClientRect().top : null;
  ui.focus = typeof ui.at === 'number' ? ui.at : null; C = compute(D); ui.stage = stageOf(D, ui); if (ui.at === 'live') schedule(); if (ui.at === 'cost') quote.reckon(); ui.undo = past.length > 0; ui.redo = future.length > 0; check(); if (ui.sel && (!chosen() || ui.stage !== 'furnish')) ui.sel = null; if (ui.room && ui.focus === 6 && !'fbs'.includes(ui.room)) ui.room = null; if (ui.room && ui.focus < 5 && ui.focus != null && !(ui.room === 'hall' && ui.stage === 'fit') && !lay(floorNow(), C.fr).all.some((r) => r.id === ui.room)) ui.room = null;
  app.dataset.stage = ui.stage; app.dataset.at = kindOf(ui.at) || ui.at; $('steps').innerHTML = stepsHTML(ui.at); panel.innerHTML = tie(PANEL[kindOf(ui.at) || ui.at](D, C, ui)); fillChips(panel);
  const lift = $('lift'), live = ui.at === 'live'; lift.innerHTML = liftHTML(D, ui); lift.classList.toggle('mini', ui.focus != null || live);
  viewEl.classList.toggle('dark', nightNow()); $('t-night').setAttribute('aria-pressed', nightNow()); $('t-night').hidden = live; $('t-cut').setAttribute('aria-pressed', !ui.cut); $('t-cut').hidden = !canCut(); $('t-follow').hidden = !live; $('t-follow').textContent = ui.day.follow ? '看整棟' : '跟著走'; $('t-all').hidden = ui.focus == null;
  tell(hint(D, ui)); refresh(); if (top) { side.scrollTop = 0; const now = $('steps').querySelector('[aria-current]'), bar = $('steps'); if (now) bar.scrollTo({ left: now.offsetLeft - (bar.clientWidth - now.offsetWidth) / 2, behavior: still() ? 'auto' : 'smooth' }); }
  if (scene) { inset(); scene.update(sceneState()); } paintSel(); if (live) { painted = -1; mark24(); if (ui.day.playing) run(); }
  if (y0 != null && (side.scrollTop > 0 || pin.startsWith('tab-')) && $(pin)) side.scrollTop += $(pin).getBoundingClientRect().top - y0; // 上面多出或少掉一張卡片時，手指下的東西不要跳走
  if (keep && !(document.activeElement?.id === keep && reach(document.activeElement))) focusOn(keep, top ? [] : list); if (caret != null) $(keep)?.setSelectionRange(caret, caret); spare(); // 名字打到一半遇到重畫，游標留在原來的地方
}
let fading = 0; // 操作提示：換頁時出現，幾秒後或碰到畫面就收起來
function tell(t) { const h = $('hint'); if (h.textContent === t && fading) return; h.textContent = t; h.classList.remove('gone'); clearTimeout(fading); fading = setTimeout(() => h.classList.add('gone'), 8000); }
function inset() {
  const sign = viewEl.querySelector('header'), lift = $('lift'), tools = $('tools'), w = viewEl.clientWidth, h = viewEl.clientHeight, slim = w < 560; lift.hidden = ui.at === 'land' || ui.at === 'cost' || (slim && ui.at !== 'live'); if (!scene) return; // 手機上面那排就能換樓層，圖上不用再放一次
  const hs = $('hint').style, room = tools.offsetLeft - lift.offsetLeft - lift.offsetWidth - 12, row = ui.at === 'live' && ui.day.follow && slim && room > 80; // 工具按鈕排成兩行時，提示跟著往上；窄畫面跟著人走的時候，放在按鈕左邊才不會蓋到他
  hs.bottom = `${h - tools.offsetTop + (row ? 8 - tools.offsetHeight : 8)}px`; hs.right = row ? `${w - tools.offsetLeft + 6}px` : ''; hs.maxWidth = row ? `${room}px` : '';
  scene.view.inset = { l: lift.hidden ? 14 : lift.offsetWidth + (slim ? 14 : 28), r: slim ? 10 : 24, t: slim && ui.focus === 5 ? sign.offsetTop + sign.offsetHeight + 6 : slim || h < 460 ? 62 : 48, b: ui.focus == null ? 14 : slim ? 60 : 40, pad: lift.hidden ? 0 : lift.offsetTop }; // 單層時底下留給操作列
}
// 面板往下捲、播放鍵看不到的時候，畫面上補一顆
const spare = () => { const r = $('live-go')?.getBoundingClientRect(), off = ui.at !== 'live' || !r || r.bottom > side.getBoundingClientRect().top + $('steps').offsetHeight; if ($('t-go').hidden !== off) { $('t-go').hidden = off; inset(); } };
side.addEventListener('scroll', spare, { passive: true });
$('steps').addEventListener('wheel', (e) => { const b = e.currentTarget, was = b.scrollLeft; if (!e.shiftKey) b.scrollLeft += e.deltaY; if (b.scrollLeft !== was) e.preventDefault(); }, { passive: false }); // 站名排不下的時候，滑鼠滾輪也捲得動
const bringTo = (id) => { const e = $(id); if (!e) return; const one = e.type === 'range' || e.closest('li'); (one ? e.closest('.range,li') : e.closest('section') || e).scrollIntoView({ block: one ? 'center' : 'start' }); }; // 直接帶到那一個選項

// ---------- 一句話的訊息 ----------
let hush = 0, aside = ''; const told = new Set(); // 浮在底部，說剛才做了什麼；back 是復原按鈕的字，keep 的要自己關，stay 的碰到下一個修改也不收，once 整次只說一遍
function toast(text, { back = '', keep = false, stay = false, once = false, act = null } = {}) { // act：[動作, 按鈕上的字, 帶什麼]
  if (once && told.has(text)) return; told.add(text); if (aside) { text += aside; aside = ''; } const box = $('toast'), inside = box.contains(document.activeElement); box.dataset.stay = stay ? 1 : '';
  box.innerHTML = `<div><p>${tie(text)}</p>${act ? `<button id="toast-act" data-do="${act[0]}" data-v="${act[2] ?? ''}">${act[1]}</button>` : ''}${back ? `<button id="toast-undo" data-do="undo">${back}</button>` : ''}${keep ? '<button id="toast-ok" data-do="hush">知道了</button>' : ''}</div>`; clearTimeout(hush); if (!keep) hush = setTimeout(quiet, back || act ? 9000 : 6000); if (inside) focusOn('undo');
}
function quiet(now) { const box = $('toast'); clearTimeout(hush); if (now !== true && box.matches(':hover,:focus-within')) { hush = setTimeout(quiet, 2000); return; } if (box.contains(document.activeElement)) focusOn('undo'); box.replaceChildren(); box.dataset.stay = ''; }
$('toast').addEventListener('click', (e) => { if (!e.target.closest('button')) quiet(true); }); // 點訊息本身就收起來

// ---------- 修改、復原 ----------
let mark = null, keyed = false; // mark：同一個滑桿或同一件家具連續微調，算一次修改。keyed：正在用鍵盤，焦點沒離開以前都算同一次
function commit(before, tag) {
  const now = performance.now(), same = tag && mark?.tag === tag && (now - mark.t < 1200 || (keyed && mark.keyed)); mark = tag ? { tag, t: now, keyed } : null;
  if (!same) { past.push(before); if (past.length > 80) past.shift(); } future = []; D.at = Math.max(Date.now(), D.at + 1); if (!$('toast').dataset.stay) quiet(true); cloud.touch();
}
function change(fn, tag, soft) { const before = J(D), was = edges(D), had = D.away; fn(D); if (J(D) === before) return false; if (edges(D) !== was) tidyYard(D); commit(before, tag); shed(had); if (soft) { stale = true; setTimeout(() => { if (stale && !press) draw(); }); } else draw(); return true; }
function shed(had) { // 院子放不下、收起來了什麼：接在下一句訊息後面；沒有下一句，就自己說
  const a = had?.yard || [], b = D.away.yard || [], gone = b.filter((i) => !a.some((j) => j.id === i.id)).map((i) => i.t), back = a.filter((i) => D.items.yard.some((j) => j.id === i.id) && !b.some((j) => j.id === i.id)).length;
  aside = gone.length ? `院子放不下${gapTo(listed(gone))}，先收起來了。` : back ? zh`院子收起來的 ${back} 件擺回來了。` : ''; if (aside) queueMicrotask(() => { if (aside) toast('', { back: '復原' }); });
}
let press = false, stale = false; // 名字打完直接去按別的按鈕：等那一下按完再重畫，不然按鈕先被換掉，就白按了。按 Tab 也一樣，等焦點移過去再重畫
document.addEventListener('mousedown', () => { press = true; }, true); for (const [n, at] of [['mouseup', document], ['blur', window]]) at.addEventListener(n, () => setTimeout(() => { press = false; if (stale) draw(); }), at === document);
document.addEventListener('pointerdown', () => { keyed = false; }, true); document.addEventListener('keydown', (e) => { keyed = true; if (e.key === 'Tab') mark = null; }, true);
function restore(s) { const at = Math.max(Date.now(), D.at + 1); D = clean(JSON.parse(s)); D.at = at; mark = null; cloud.touch(); draw(); }
const undo = () => { if (!past.length) return; future.push(J(D)); restore(past.pop()); $('said').textContent = '已復原上一步'; if ($('toast').firstChild && !$('toast').dataset.stay) toast('已復原'); };
const redo = () => { if (future.length) { past.push(J(D)); restore(future.pop()); $('said').textContent = '已重做'; } };
const cloud = saver({ at: () => D.at, settled: settledD, idle: () => !held && !pull && !walls.busy(), toast, quiet, summary: (d) => summary(d, compute(d)), adopt: (x, at, keep) => { if (keep) past.push(J(D)); future = []; mark = null; D = clean(x); D.at = at; draw(); } });

// ---------- 走到某一站 ----------
function go(v, tab = '', to = '') { // to：直接帶到那一個選項
  const at = toStation(v), was = ui.at, left = was === 'live' && at === 6 && !tab ? D.items.yard.find((i) => i.id === ui.left) : null; if (at == null) return; dress.unpeek(); $('print')?.remove(); if (tab) ui.tab[kindOf(at)] = tab; ui.at = at; ui.sel = ui.room = ui.fresh = ui.kin = null; ui.tray = false; ui.kind = ui.group = ''; if (left) { ui.tab.yard = 'items'; ui.sel = left.id; ui.group = ITEMS[left.t].g; } if (at !== was) ui.left = null; // left：剛才在院子叫他來用的那一件，回來的時候還選著
  if (at !== 'live') ui.day.playing = false; else if (was !== 'live') { if (ui.day.over || (ui.today && ui.day.t >= ui.today.total - 0.05)) nextDay(); else eager(); ui.day.playing = !still(); if (still()) ui.day.follow = false; } // 走進「入住」就開始過；系統設定少一點動畫的話，等按了再開始
  if (at !== was && !$('toast-ok')) quiet(true); if (at !== was) quote[at === 'cost' ? 'enter' : 'leave'](); draw({ top: true }); if (at === was && !to) scene?.home(); if (to) bringTo(to); // 再按一次同一站，鏡頭擺回來
}
function select(id) { ui.sel = id; paintSel(); }

// ---------- 住進去過一天 ----------
// 住過幾天、拿過哪些稱號只記在這台裝置，和你的設計分開存；過一天不會改到設計
const DAYS_KEY = 'taichung-house-days', days = { n: 0, had: [], cat: false, last: {}, kind: 'normal', pals: PALS.map((p) => p.name) }, fits = (v) => { let w = 0; return (Intl.Segmenter ? Array.from(new Intl.Segmenter().segment(v), (x) => x.segment) : [...v]).filter((c) => (w += c > '\u2e7f' ? 2 : 1) <= 12).join(''); }, nick = (v, i) => fits(String(v ?? '').replace(/\s+/g, ' ').trim()).trim() || PALS[i].name; // pals：朋友的名字，中文六個字，英文十二個字母
try { const d = JSON.parse(localStorage.getItem(DAYS_KEY)) || {}; Object.assign(days, { n: Math.min(9999, Math.max(0, Math.floor(+d.n) || 0)), had: [].concat(d.had || []).filter(isTitle), cat: !!d.cat, last: d.last && typeof d.last === 'object' ? d.last : {}, bill: d.bill > 0 && d.bill < 1e6 ? +d.bill : null, how: typeof d.how === 'string' ? d.how.slice(0, 40) : '', kind: Object.hasOwn(DAYS, d.kind) ? d.kind : 'normal', pals: PALS.map((p, i) => nick(Array.isArray(d.pals) ? d.pals[i] : '', i)) }); } catch { /* 沒有紀錄 */ }
Object.assign(ui.day, { n: days.n, had: days.had, kind: days.kind, pals: days.pals, invite: !days.last.party });
const keepDays = () => { days.kind = ui.day.kind; try { localStorage.setItem(DAYS_KEY, J(days)); } catch { /* 不能記也能玩 */ } };
let typed = -1e9, planned = '', beat = 0, beatAt = 0, settleUntil = 0, painted = -1, wrote = 0, pokes = 0;
let plot = {}; const atlas = () => { const key = J([D.size, D.order, D.items, D.plans, D.pool, D.area, D.yard, D.lot, D.ground, D.wall, D.gate, D.gear, D.util, D.habit]); if (plot.key !== key) plot = { key, D: JSON.parse(J(D)), navs: {} }; return plot; }; // 房子和院子沒改過，找路的地圖就沿用，點一個活動才不用全部重算
function schedule() { // 設計或日子換了就重排行程，停在同一個時刻
  const { day } = ui, { kind, n } = day, cat = day.cat ?? newCat(), { key: home, D: H, navs } = atlas(), base = J([home, kind]), key = J([base, n, cat, day.wish]);
  if (key !== planned) { const same = ui.today && ui.today.kind === kind && ui.today.n === n, h = same ? ui.today.hour(day.t) : 0; ui.today = new Day(H, C, n, DAYS[kind].run, { kind, cat, navs, storm: !!DAYS[kind].storm, wish: day.wish, base, menu: ui.today?.base === base ? ui.today.menu : null }); planned = key; if (same) day.t = day.t < 0.1 ? 0 : ui.today.when(h); else day.t = Math.min(day.t, ui.today.total); if (day.over) day.over = null; }
  look();
}
function look() { const s = ui.now = ui.today.at(ui.day.t); ui.hour = s.hour; ui.vital = vitals(ui.today, s); return s; }
function run() { if (!beat) { beatAt = performance.now(); beat = requestAnimationFrame(step); } }
function linger(ms) { if (ui.at === 'live' && ui.today) { settleUntil = performance.now() + ms; run(); } } // 停著的時候轉了鏡頭：再算一下子，擋到人的家具才會蹲下去
function step(t) {
  beat = 0; if (ui.at !== 'live' || !ui.today) return; const { day } = ui, dt = Math.min(0.1, Math.max(0, (t - beatAt) / 1000)); beatAt = t;
  if (day.playing && pull?.t.id !== 'hour' && /ready|flat/.test(viewEl.className)) day.t = Math.min(ui.today.total, day.t + dt * day.speed);
  const s = look(); scene?.act(s, Math.max(dt, 0.001)); if (day.playing && s.fx === 'photo' && s.k > 0.67 && s.k < 0.9 && !$('print') && !printed) print(); else if (printed && s.fx !== 'photo') printed = false; if (t - wrote > 90 || s.n !== painted) { wrote = t; mark24(); }
  const end = !day.over && day.t >= ui.today.total - 0.01 && pull?.t.id !== 'hour'; if (end && t - typed > 4000) return bedtime(); if (day.playing || end || t < settleUntil || scene?.view.astray) beat = requestAnimationFrame(step); else { mark24(); scene?.pause(); }
}
// 大合照：閃光燈一亮就洗出來，從畫面下面滑上來，過一會兒收走；一天結束的卡片上再看大張的
let printed = false; function develop() { const key = planned + J([D.style, D.deco, D.paint]); if (ui.album && shotOf === key) return; film = (!viewEl.classList.contains('flat') && scene?.photo(ui.today)) || null; ui.album = film?.toDataURL('image/jpeg', 0.88) || null; shotOf = key; }
function print() { printed = true; develop(); if (!ui.album) return; const f = document.createElement('figure'), i = new Image(); f.id = 'print'; f.className = 'pola'; f.setAttribute('aria-hidden', 'true'); i.src = ui.album; i.alt = ''; f.append(i); viewEl.append(f); setTimeout(() => f.remove(), 3600); }
function mark24() { // 只換會變的字，播放的時候面板不重畫
  const { day, now: s } = ui; viewEl.classList.toggle('dark', nightNow()); write();
  const bar = $('hour'); if (bar) { if (pull?.t !== bar) bar.value = ui.hour; $('trip').style.setProperty('--x', (ui.hour - ui.today.start) / (ui.today.end - ui.today.start)); if (!(day.playing && document.activeElement === bar && s.n === painted && performance.now() > settleUntil)) bar.setAttribute('aria-valuetext', val('when', D, C, ui)); } // 播放時焦點停在滑桿上，換一件事才唸，不然會唸個不停
  for (const b of document.querySelectorAll('#lift [data-do=visit]')) b.setAttribute('aria-current', +b.dataset.v === (s.riding ? Math.round(s.lift) : s.f) ? 'location' : 'false');
  if (s.n === painted) return; painted = s.n; const on = lit(ui); for (const b of panel.querySelectorAll('[data-do=wish]')) b.setAttribute('aria-pressed', b.dataset.v === on); $('plan')?.querySelectorAll('button').forEach((b, i) => { b.className = i < s.n ? 'past' : ''; b.setAttribute('aria-current', i === s.n ? 'step' : 'false'); });
  const t = `${hhmm(s.ev.h)} ${s.ev.name}。${day.playing && day.speed > 1 ? '' : s.ev.say.map((x, i) => (s.ev.by.every((k) => k < 0) ? x : `${day.pals[s.ev.by[i]] || '你'}說，${x}`)).join('')}`; if (!day.over && $('said').textContent !== t) $('said').textContent = t; // 給讀螢幕軟體：幾點、在做什麼、說了什麼
}
function seek(e, lead = 0.6) { if (!e) return; const { day } = ui; day.t = day.playing ? Math.max(e.go, e.t - lead) : e.t + Math.min(1.6, (e.t1 - e.t) * 0.4); settleUntil = performance.now() + 1500; if (day.over) { day.over = null; return draw(), run(); } run(); }
function visit(i) { const { today: T, day } = ui, list = T.events.filter((e) => e.level === i); if (!list.length) { const t = `今天不去${i > 4 ? LEVEL[i] : ` ${i + 1} 樓`}。`; if (!scene) return toast(t); $('said').textContent = t; return scene.poke(t); } if (!day.follow) { day.follow = true; draw(); } seek(list.find((e) => e.t > day.t + 0.7) || list[0]); } // 按樓層：跳到下一次在那一層的時候
function wish(v) { const { day } = ui; if (day.over || day.t >= ui.today.total - 0.05) nextDay(); Object.assign(day, { wish: v, playing: true, follow: true }); draw(); seek(ui.today.events.find((e) => e.id === asked(day)[0]), 2.4); } // 去院子做這一樣：今天的行程換成它，從走出門那裡開始看
let turn = 0; const soon = (b, fn) => { const n = ++turn, at = ui.at; for (const o of b?.parentElement?.querySelectorAll('[aria-pressed]') || []) o.setAttribute('aria-pressed', o === b); requestAnimationFrame(() => setTimeout(() => { if (n === turn && ui.at === at) fn(); })); }; // 排一天的行程要算一下：先讓按到的那顆亮起來
function eager() { const { newest: id, day } = ui, i = id && D.items.yard.find((q) => q.id === id), c = i && calls(kin(i.t)).find((q) => q.kind === day.kind), e = c && day.t > 0 && ui.today?.events.find((x) => x.id === c.v.split('_')[0]); if (c && !(e && day.t > e.go)) { day.wish = `${c.v}_${id}`; ui.newest = null; } } // 院子剛擺了新東西：下一次出門就先用它，不用等輪到
function call() { // 在院子選了一件東西，叫小人來用它。這種日子做不成，就換一種日子
  const i = chosen(), was = ui.day.kind, list = calls(kin(i?.t), was); if (!i || ui.at !== 6) return; for (const { kind, v, n } of list) { if (kind === 'storm' && list[0].kind !== 'storm') continue; const w = `${v}_${i.id}`, T = new Day(atlas().D, C, days.n, DAYS[kind].run, { kind, cat: 0, navs: atlas().navs, storm: !!DAYS[kind].storm, wish: w }), e = T.events.find((q) => q.id === asked(T)[0]); if (e?.name !== n || (e.item && e.item.id !== i.id)) continue; ui.day.kind = kind; if (kind !== was) nextDay(); go('live'); ui.left = i.id; keepDays(); wish(w); if (kind !== was) toast(list[0].kind === 'party' && kind !== 'party' ? '旁邊站不下四個人，先讓小人自己玩。' : `${n}要等${DAYS[kind].name}，日子幫你換過去了。`); return; }
  toast(kin(i.t) === 'goal' ? `${ITEMS[i.t].n}前面太擠，沒地方助跑。空出來再叫。` : `${ITEMS[i.t].n}旁邊太擠，小人走不過去。留一點空位再叫。`);
}
function bedtime() { // 一天過完：發稱號
  const { day, today: T } = ui, v = T.tally(T.total), title = day.won?.key === planned ? day.won.title : titleFor(T, day.kind, days.had); day.won = { key: planned, title }; day.playing = false; // 同一天倒回去再看一次，稱號不會變
  day.over = { title, v, was: days.last[day.kind]?.floors, next: ['party', 'storm', 'lazy', 'normal'].find((k) => k !== day.kind && !days.last[k]) }; days.n = day.n + 1; if (!days.had.includes(title)) days.had = ui.day.had = [...days.had, title]; days.last[day.kind] = { floors: v.floors }; if (T.cat === 1) days.cat = true; day.invite = !days.last.party; develop(); keepDays(); $('said').textContent = `一天過完了，今天的稱號：${title}`; draw(); scene?.pause();
  const c = panel.querySelector('.card'), y = (e, k) => e.getBoundingClientRect()[k] - side.getBoundingClientRect().top + side.scrollTop; side.scrollTo({ top: Math.max(0, Math.min(y(c, 'top') - $('steps').offsetHeight - 8, y(c.querySelector('.row'), 'bottom') + 12 - side.clientHeight)), behavior: still() ? 'auto' : 'smooth' }); // 稱號和按鈕都要看得到
}
function newCat() { return (ui.day.cat = days.cat ? 2 : ui.day.n > 0 && ui.day.kind !== 'lazy' ? 1 : 0); } // 第二天起，機櫃上會多一隻貓。1：今天第一次見面
function nextDay() { $('print')?.remove(); Object.assign(ui.day, { n: days.n, t: 0, over: null, playing: false, wish: null }); eager(); ui.album = null; newCat(); }

// ---------- 家具 ----------
function edit(fn, tag) { const i = chosen(); if (!i) return; change(() => { fn(i, D.items[floorNow()]); }, tag && `${tag}:${i.id}`); }
const put = (i, x, z, magnet) => Object.assign(i, snap(i, x, z, frameAt(), magnet));
function spotFor(t, near) { // 新的一件放哪裡：複製的放旁邊，熱泵和電有固定的角落，其他的找適合的房間
  const f = floorNow(), fr = frameAt(), list = D.items[f]; if (f === 'yard') return near ? nearSpot(t, fr, list, fr.bl, near) : yardSpot(t, fr, list, ui.room, zonesOf(D), outs(D)); if (near) return f !== 'pool' && ITEMS[t].g === '機房' ? seat(f, fr, list, t, home(lay(f, fr), near).id) : freeSpot(t, f, fr, list, blocked(f), near, true); if (f !== 'pool') return seat(f, fr, list, t, ui.room || undefined); return ITEMS[t].g === '水電設備' ? roofSpot(t, fr, list, D.pool) : freeSpot(t, f, fr, list, blocked(f), { x: fr.f / 2, z: fr.d - 1.5 }, true);
}
function add(t, near) {
  const list = here(), name = gapTo(ITEMS[t].n), r = ui.room && ui.focus < 5 ? lay(floorNow(), frameOf(D)).all.find((q) => q.id === ui.room) : null; if (list.length >= MANY) return toast(ui.focus === 6 ? '院子擺太滿，連貓都走不過去了。先收掉幾件吧。' : '這層東西太多，門都快打不開了。先拿掉幾件吧。');
  const s = spotFor(t, near), z = ui.focus === 6 && ZONES[ui.room]; if (!s) return toast(near ? `旁邊沒有位子再放一件${name}了。` : r || z ? `${z || esc(roomName(r))}放不下${name}了。換一${z ? '塊' : '間'}，或讓它自動挑。` : `${ui.focus === 6 ? '院子' : ui.focus === 5 ? '屋頂' : '這層'}放不下${name}了。${ui.focus === 6 ? '把院子留大一點，或先收掉一兩件。' : '先收掉一兩件。'}`, (r || z) && !near ? { act: ['into', '自動挑', 'auto'] } : {});
  const i = { id: fresh(t, ui.focus === 6 ? yardAll(D) : list), t, x: s.x, z: s.z, r: s.r, ...(near?.c && { c: near.c }), ...(near?.c2 && { c2: near.c2 }) }; change(() => { D.items[floorNow()] = [...list, i]; ui.sel = i.id; }); if (ui.focus === 6 && calls(kin(t)).length) ui.newest = i.id; if (ui.focus === 6 && jams(frameAt(), i)) toast('只剩車道放得下，車子會開不出去喔。', { back: '復原' });
}
function nudgeBy(sx, sy, step) { // 依照目前視角，把「往右、往上」換成房子裡的方向
  const c = scene?.view.cam.matrixWorld.elements, a = c ? Math.atan2(c[2], c[0]) : 0, q = Math.round(a / (Math.PI / 2)) * (Math.PI / 2), rx = Math.round(Math.cos(q)), rz = Math.round(Math.sin(q));
  edit((i) => put(i, i.x + (rx * sx + rz * sy) * step, i.z + (rz * sx - rx * sy) * step, false), 'nudge');
}

// ---------- 按鈕 ----------
const WAY = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] }, setGear = (id, v) => change(() => { D.gear = cleanGear({ ...D.gear, [id]: v }); });
const ACTS = {
  undo, redo, go: (v) => go(v), step: (v) => { const k = kindOf(toStation(v)); go(v, k ? tabsOf(D, toStation(v))[0][0] : ''); }, // step：接著下一站，從第一頁開始看
  tab: (v, b) => { dress.unpeek(); ui.tab[kindOf(ui.at)] = v; ui.sel = null; if (ui.at === 6) ui.room = null; ui.tray = false; ui.kind = ui.group = ''; draw({ top: b?.id !== `tab-${v}` }); },
  begin: (v) => { if (!change(() => { D = trade(D, v); })) return; ui.room = ui.fresh = null; days.bill = null; keepDays(); toast({ hollow: '現在是一棟空屋，從 1F 開始蓋你的夢。', sample: '換成示範屋了，喜歡哪裡就留哪裡。', spare: '換回上一棟了。' }[v], { back: '復原', act: v === 'hollow' ? ['step', '去 1F', 0] : null }); },
  cut: () => { ui.was = null; ui.cut = !ui.cut; draw(); }, night: () => { ui.was = null; ui.night = !nightNow(); draw(); }, spin: (v) => { scene?.view.spin(+v); linger(1200); }, zoom: (v) => { scene?.view.zoom(+v); linger(1000); },
  live: () => { const d = ui.day; if (d.over || (!d.playing && ui.today && d.t >= ui.today.total - 0.05)) { nextDay(); d.playing = true; return draw(); } d.playing = !d.playing; mark24(); if (d.playing) run(); else scene?.pause(); }, kind: (v, b) => { if (v === ui.day.kind && !ui.day.over) return; soon(b, () => { ui.day.kind = v; nextDay(); ui.day.playing = true; keepDays(); draw(); }); },
  jump: (v) => { const { t } = ui.day, E = ui.today.events, i = ui.today.now(t); seek(v > 0 ? E[Math.min(E.length - 1, i + 1)] : t - E[i].t > 2.5 ? E[i] : E[Math.max(0, i - 1)]); }, event: (v) => seek(ui.today.events[+v]), wish: (v, b) => soon(b, () => wish(v)), wishes: () => { const n = panel.querySelectorAll('[data-do=wish]').length; ui.wishes = true; draw({ free: true }); panel.querySelectorAll('[data-do=wish]')[n]?.focus({ preventScroll: true }); }, call: () => call(), visit: (v) => visit(+v),
  pace: () => { ui.day.speed = { 1: 2, 2: 4, 4: 1 }[ui.day.speed]; mark24(); }, follow: () => { ui.day.follow = !ui.day.follow; draw(); linger(1500); },
  tip: (v, b) => { const [tab, to] = (b.dataset.at || '').split(':'), f = v === 'rack' ? D.order.concat('garage').find((k) => hasRacks(D, k)) : v === 'sleep' ? roomsIn(D).find((q) => ['bedroom', 'kids', 'elder', 'guest'].includes(q.r.u))?.floor || 'bed' : v === 'fun' ? roomsIn(D).find((q) => ['game', 'cinema', 'ktv', 'living', 'bar'].includes(q.r.u))?.floor || 'play' : v; go(D.items[f] ? placeOf(D, f) : f, tab, to); if (v === 'rack' && !to) return; if (tab === 'items' && to) { ui.group = to; draw(); } }, // 一天過完的那句建議：帶到改得了的地方
  size: (v) => { let got; if (change(() => { got = toSize(v); })) toast(zh`房子換成${{ s: '小棟', m: '剛好', l: '大棟' }[v]}的了，家具照比例搬過去。` + lost(got || {}), { back: '復原' }); }, up: (v) => swap(+v, +v + 1), down: (v) => swap(+v, +v - 1),
  gear: (v) => { const [id, x] = v.split(':'), g = GEAR.find((q) => q.id === id); setGear(id, g.o ? x : +x); }, gearMore: (id) => setGear(id, gearNow(D)[id] + 1), gearLess: (id) => setGear(id, gearNow(D)[id] - 1),
  area: (v) => { if (change(() => { D.area = v || null; })) $('said').textContent = v ? `搬到${PLACES[v].n}了` : '先不選地點'; },
  hush: () => quiet(true), warmAuto: () => { if (change(() => { const { temp, ...p } = D.pool; D.pool = p; })) toast(zh`${C.push || C.give || C.heat.burn > 0.05 ? '開到最大了，水溫' : '現在沒有東西在燒水，'}${val('water', D, C, ui)}。`, { back: '復原' }); },
  pick: (v) => select(v === ui.sel ? null : v), none: () => { const id = ui.sel; select(null); if (id) focusOn(`it-${id}`); }, add: (t) => add(t), group: (v) => { ui.group = v; draw(); }, indoor: () => { ui.indoor = true; draw(); }, into: (v) => { ui.room = v === 'auto' ? null : v; quiet(true); draw(); },
  swap: (t) => { const i = chosen(); if (i && i.t !== t) edit((x, l) => { x.t = t; put(x, x.x, x.z); if (!issues(l, blocked(floorNow()), frameAt())[x.id]) return; const o = l.filter((q) => q !== x), s = floorNow() === 'pool' && kin(t) !== 'rack' ? roofSpot(t, frameAt(), o, D.pool) : floorNow() === 'yard' ? nearSpot(t, frameAt(), o, frameAt().bl, x) : freeSpot(t, floorNow(), frameAt(), o, blocked(floorNow()), x, true); if (s) Object.assign(x, s); }); }, // 換瓦數、換噸數會變大：原地放不下就挪到附近
  nudge: (v) => nudgeBy(...WAY[v], 0.1), rot: () => edit((i) => { i.r = (i.r + 90) % 360; put(i, i.x, i.z); }), dup: () => { const i = chosen(); if (i) add(i.t, i); },
  del: () => { const list = here(), k = list.indexOf(chosen()); if (k < 0) return; const next = list[k + 1] || list[k - 1], name = ITEMS[list[k].t].n; edit((i, l) => { l.splice(l.indexOf(i), 1); }); focusOn(next ? `it-${next.id}` : 'undo'); const room = floorNow() === 'yard' && D.away.yard && backIn(D); toast(`已刪除${gapTo(name)}${room ? '。先收起來的現在放得下了' : ''}`, { back: '復原', act: room ? ['unshelve', '擺回來'] : null }); },
  unshelve: () => { if (!change(() => tidyYard(D))) toast('現在還是放不下。院子留大一點，或先收掉一兩件。'); }, toss: () => { const f = floorNow(), n = D.away[f]?.length || 0; if (change(() => { const { [f]: _, ...rest } = D.away; D.away = rest; })) toast(`收起來的 ${n} 件都不要了。`, { back: '復原' }); },
  tidy: () => { ui.sel = null; const f = floorNow(); let got; if (change(() => { const was = D.items[f]; got = tidy(D, f); D.items[f] = dyed(D.items[f], was); })) toast(`整層重新擺好了${kept(got)}。${lost(got || {})}`, { back: '復原' }); else { draw(); toast('這樣已經是我擺得最好的了。'); } },
  bare: () => { ui.sel = null; const n = here().length; if (change(() => { const f = floorNow(), { [f]: _, ...rest } = D.away; D.items[f] = []; D.away = rest; })) toast(`${n} 件都收走了，${ui.focus === 6 ? '可以在院子跑步了' : ui.focus === 5 ? '屋頂只剩天空' : '講話會有回音'}。`, { back: '復原' }); },
  shot: () => save('我未來的房子.png', () => scene.view.shot()), copy, album: () => save('大合照.jpg', () => new Promise((r) => film.toBlob(r, 'image/jpeg', 0.92))),
};
// 房子或院子換大小再換回來，中間沒動過東西，就照原本的擺法放回去，不會愈換愈歪。by：每一種大小原本的擺法
let shelf = { after: '', by: {} }; const layout = (d) => J([d.items, d.plans, d.away, d.order, d.pool.kind, d.lot, d.yard, d.wall, d.gate, outKit(d)]), dims = (d) => J([d.size, reachOf(d)]), shelve = (d) => ({ ...(layout(d) === shelf.after && shelf.by), [dims(d)]: J([d.items, d.plans, d.away]) });
function reshape(fn, by) { const own = by || shelve(D); let got = fn(); const old = own[dims(D)]; if (old) { [D.items, D.plans, D.away] = JSON.parse(old); got = null; } if (!by) shelf = { after: layout(D), by: own }; return got; }
const toSize = (v) => (v === D.size ? undefined : reshape(() => resize(D, v)));
function swap(a, b) { if (a < 0 || b < 0 || a > 3 || b > 3) return; let got; if (change(() => { const o = [...D.order]; [o[a], o[b]] = [o[b], o[a]]; got = reorder(D, o); }) && (got.moved || got.gone.length || got.again)) toast(`${got.moved ? zh`5F 有 ${got.moved} 件擋到往屋頂的樓梯，挪開了。` : ''}${got.gone.length ? '5F 多一座往屋頂的樓梯，' : ''}${lost(got)}`, { back: '復原' }); }
let files = null, film = null, shotOf = ''; // film：今天的大合照。shotOf：照片是哪一天拍的
async function save(filename, make) {
  try { await files.save({ filename, data: await make() }); }
  catch (e) { if (e?.code === 'declined') return; if (e?.code === 'rate_limited') return toast('等一下再按一次'); $('t-shot').hidden = ui.nosave = true; $('album')?.remove(); toast('這裡不能存圖，請改用截圖'); }
}
async function copy() {
  const text = summary(D, compute(D), [...(ui.bill || quote.known() ? [quote.line()] : []), ...(ui.day.over ? [`今天的稱號：${ui.day.over.title}`] : [])]), box = $('plain');
  try { await navigator.clipboard.writeText(text); toast('房子介紹已複製'); } catch { if (box) { box.hidden = false; box.value = text; box.focus(); box.select(); } toast('這裡不能自動複製，文字已選好，可以自己複製'); }
}

const shared = { D: () => D, C: () => C, ui, change, toast, draw, still, keyed: () => keyed, item: chosen, edit, paintSel, settle: () => cloud.settle(), scene: () => scene, refresh, sync: () => scene?.update(sceneState()), days, keepDays, reshape };
const walls = rooms(shared), dress = dresser(shared), quote = teller(shared); Object.assign(ACTS, walls.acts, dress.acts, racker(shared), yarder(shared), utiler(shared), quote.acts); // 隔間、裝潢和換色、機房和熱泵、估價
// 按下去和放開要是同一顆才算。剛換上來的按鈕，手指還在原地連點的那一下也不算
const ONCE = new Set(['split', 'absorb', 'shift', 'refit', 'preset', 'unstow', 'wipe', 'begin', 'tidy', 'bare', 'every', 'cool', 'enough', 'genFill', 'unshelve', 'toss']); // 按完以後，同一顆按鈕會換成下一個對象的，連點兩下只算一次
let pressed = '', tap = { t: -1e9, x: 0, y: 0, id: '' };
document.addEventListener('pointerdown', (e) => { pressed = e.target.closest?.('[data-do]')?.id || ''; }, true);
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-do]'); if (!b || b.disabled) return; if (b.dataset.do === 'nudge' && hold.ran) { hold.ran = false; return; }
  if (e.detail) { const now = e.timeStamp, more = b.closest('#edit') && tap.id.startsWith('add-') && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 14 && now - tap.t < 1500 && $(tap.id); if (more) { tap.t = now; return ACTS[more.dataset.do](more.dataset.v); } const ghost = pressed !== b.id || (now - tap.t < 450 && (b.id !== tap.id || ONCE.has(b.dataset.do)) && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 14); if (ghost) return; tap = { t: now, x: e.clientX, y: e.clientY, id: b.id }; }
  under = b.id; try { ACTS[b.dataset.do]?.(b.dataset.v, b); } finally { under = ''; }
});
// 移動家具的方向鍵：按住就一直走，放開才停
const hold = { timer: 0, ran: false }, letGo = () => { clearTimeout(hold.timer); hold.timer = 0; };
document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('[data-do=nudge]'); letGo(); hold.ran = false; if (!b || e.button) return; const step = () => { if (!chosen()) return letGo(); hold.ran = true; ACTS.nudge(b.dataset.v); hold.timer = setTimeout(step, 90); }; hold.timer = setTimeout(step, 380); });
for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, letGo, true); window.addEventListener('blur', letGo); // blur 不用捕捉階段，不然重畫時的失焦也會被當成放手

// 滑桿：拉的時候只更新數字，放開才算一次修改；捲動頁面時不小心碰到就還原
const setPath = (path, v) => { if (path.startsWith('lot.')) { const was = JSON.parse(pull.before); pull.by ||= shelve(was); D.items = { ...D.items, yard: was.items.yard }; D.away = was.away; D.lot = { ...reachOf(D), [path.slice(4)]: v }; D.lot = cleanYard(D).lot; return reshape(() => moveYard(D, yardWas(was)), pull.by); } const p = path.split('.'), last = p.pop(); let o = D; for (const k of p) o = o[k] = { ...o[k] }; o[last] = v; };
const isRange = (t) => t?.type === 'range' && !!t.dataset?.set;
document.addEventListener('pointerdown', (e) => { if (isRange(e.target)) pull = { t: e.target, v0: e.target.value, at: ui.day.t, before: J(D), ghost: e.timeStamp - tap.t < 450 && tap.id !== e.target.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 14 }; }, true); // ghost：剛換頁，手指還在原地連點的那一下
document.addEventListener('input', (e) => {
  const t = e.target, who = t.dataset?.pal; if (who) { typed = performance.now(); if (!e.isComposing && fits(t.value) !== t.value) t.value = fits(t.value); days.pals[who] = nick(t.value, who); keepDays(); scene?.call(days.pals); return mark24(); } if (!isRange(t)) return; if (pull?.ghost && pull.t === t) { t.value = pull.v0; return; } const path = t.dataset.set;
  if (path === 'ui.hour') { ui.day.t = ui.today.when(+t.value); if (ui.day.over && !pull) { ui.day.over = null; draw(); } settleUntil = performance.now() + 1300; run(); return; }
  pull ??= { t, before: J(D) }; setPath(path, +t.value); refresh(); scene?.update(sceneState());
});
document.addEventListener('pointercancel', (e) => {
  const p = pull; if (!p || p.t !== e.target) return; pull = null; if (p.v0 != null) p.t.value = p.v0;
  if (p.t.dataset.set === 'ui.hour') { ui.day.t = p.at; draw(); } else { D = JSON.parse(p.before); draw(); } cloud.settle();
}, true);
function release() { const p = pull; if (!p) return; pull = null; if (p.t.id === 'hour') { run(); if (ui.day.over && ui.day.t < ui.today.total - 0.05) { ui.day.over = null; draw(); } } else if (p.before !== J(D)) { if (p.by) shelf = { after: layout(D), by: p.by }; commit(p.before, p.t.dataset.set); shed(JSON.parse(p.before).away); draw(); } else if ($('fixes')?.hidden) draw(); cloud.settle(); }
for (const n of ['pointerup', 'keyup']) document.addEventListener(n, () => { if (pull) setTimeout(release); }, true); // 拉出去又拉回原位時，瀏覽器不會送 change
document.addEventListener('change', (e) => {
  const t = e.target, path = t.dataset?.set; if (t.dataset?.pal) t.value = days.pals[t.dataset.pal]; if (!path || path.startsWith('ui.')) return; if (isRange(t)) { pull ??= { t, before: J(D) }; setPath(path, +t.value); return release(); }
  change(() => { if (path === 'pool.kind') setPool(D, t.value); else setPath(path, t.value); });
  if (path === 'style' && keptBy(D)) toast(`換成${STYLES[D.style].name}了。${keptBy(D)}還是你配的顏色。`, { back: '復原', act: ['undeco', '也照這個風格'] });
});
document.addEventListener('keydown', (e) => {
  if (held) { e.preventDefault(); return; } const typing = e.target.closest?.('input,textarea,select'); if (e.key === 'Enter' && (e.target.dataset?.pal || 'room' in (e.target.dataset || {})) && !e.isComposing && e.keyCode !== 229) return e.target.blur(); // 名字打完按「完成」，手機鍵盤就收起來
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !(typing && !['range', 'checkbox', 'radio'].includes(typing.type))) { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (e.key === 'Escape' && ui.focus != null && !chosen() && (e.target === document.body || e.target.closest?.('#view'))) return go('all');
  if (e.key === ' ' && ui.at === 'live' && (e.target === document.body || (e.target.closest?.('#view') && !e.target.closest('button')))) { e.preventDefault(); return ACTS.live(); } // 空白鍵：播放、暫停
  if (typing || ui.stage !== 'furnish' || !chosen() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!(e.target === document.body || e.target.closest('#view,#edit,[data-do=pick],[data-do=add]'))) return;
  if (e.target.closest?.('#tray')) { if (e.key === 'Escape') { ACTS.tray(); $('e-dye').focus(); } return; }
  const step = e.shiftKey ? 0.5 : 0.05, k = e.key.startsWith('Arrow') && WAY[e.key.slice(5).toLowerCase()];
  if (k) { e.preventDefault(); nudgeBy(k[0], k[1], step); } else if (e.key === 'r' || e.key === 'R') ACTS.rot(); else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); ACTS.del(); } else if (e.key === 'Escape') ACTS.none();
});

// ---------- 3D ----------
let gone = 0; // 3D 斷掉太久，就先用文字過
const hooks = {
  touched: (on) => { if (on) $('hint').classList.add('gone'); linger(on ? 15000 : 900); }, resized: inset, placed: (put) => { const h = $('hint'); if (h.classList.contains('gone')) return; const x = h.offsetLeft, y = h.offsetTop, w = h.offsetWidth, k = h.offsetHeight; if (put.some((p) => p.x + p.w > x + 2 && p.x - p.w < x + w - 2 && p.y + p.h > y + 2 && p.y - p.h < y + k - 2)) h.classList.add('gone'); }, // 標籤和操作提示疊到了，提示先收起來
  floor: (i) => { if (ui.at === 'live') visit(i); else if (kindOf(ui.at) && ui.at !== 'util') go(i); }, leave: () => { if (kindOf(ui.at)) go('all'); }, // 水電、地點和估價那幾站，點樓層不會跳走
  room: (x, z) => { if (ui.focus === 6) { const k = zoneAt(D, x, z); if (k && ui.stage === 'fit') ACTS.zone(k); return; } if (!['plan', 'fit'].includes(ui.stage) || ui.focus == null || ui.focus > 4) return; const f = floorNow(), fr = frameOf(D), lo = lay(f, fr), r = roomAt(lo, x, z) || (ui.stage === 'fit' && x > 0 && x < fr.w && z > 0 && z < fr.d ? lo.hall : x < fr.f && lo.L.find((q) => z <= q.b)); if (r) ACTS.room(r.id); },
  poke: (k = -1) => { const L = PALS[k]?.poke || POKE; scene.poke(L[pokes++ % L.length], k); }, you: () => (ui.day.follow ? hooks.poke(scene.talker()) : ACTS.follow()),
  lost: (on) => { clearTimeout(gone); viewEl.classList.remove('flat'); viewEl.classList.toggle('ready', !on); $('waitmsg').textContent = on ? '3D 暫停了，正在恢復' : ''; if (on) gone = setTimeout(() => { viewEl.classList.add('flat'); $('waitmsg').textContent = '3D 還沒回來，先看文字。重新整理可以再試一次'; }, 8000); },
  select: (id) => { if (id !== ui.sel) select(id); },
  dragStart: () => { held = J(D); },
  drag: (id, x, z) => { const i = here().find((o) => o.id === id); if (!i) return; put(i, x, z); scene.nudge(id, i.x, i.z, i.r); check(); paintSel(); },
  dragEnd: () => { const before = held; held = null; if (before && before !== J(D)) { scene.settled(here(), floorNow()); commit(before); } draw(); cloud.settle(); const i = chosen(), was = before && i && ui.focus < 5 && kin(i.t) === 'rack' && JSON.parse(before).items[floorNow()].find((o) => o.id === i.id); if (was) { const lo = lay(floorNow(), frameOf(D)), to = home(lo, i); if (home(lo, was).sp !== to.sp) toast(zh`有 1 櫃搬到${roomName(to)}了。`, { back: '復原' }); } },
};
async function load3D() {
  try { const { createScene } = await import('./scene.js'); scene = createScene(viewEl, hooks); viewEl.classList.add('ready'); draw(); }
  catch (e) { scene = null; console.warn('3D 沒有載入', e); viewEl.classList.add('flat'); $('waitmsg').textContent = '這台裝置現在畫不出 3D，其他地方照常能玩'; }
}

$('edit').innerHTML = `<div class="tray" id="tray" role="group" aria-label="換色" hidden></div><div class="bar"><span class="who"></span><button id="e-dye" data-do="tray" aria-expanded="false" aria-controls="tray">換色</button><span class="mv" role="group" aria-label="一次移 10 公分">${[['left', '←', '左'], ['up', '↑', '上'], ['down', '↓', '下'], ['right', '→', '右']].map(([v, t, n]) => `<button id="e-${v}" data-do="nudge" data-v="${v}" aria-label="往${n}移">${t}</button>`).join('')}</span><button id="e-rot" data-do="rot">轉向</button><button id="e-dup" data-do="dup">複製</button><button id="e-del" data-do="del">刪除</button><button id="e-ok" data-do="none">完成</button><button id="e-call" data-do="call" hidden></button></div>`;
function start(data) {
  D = cloud.open(data); const was = data?.D?.v === 2 ? data.ui : null; // 頁面更新的時候，停在原本那一站。舊版頁面的站名不一樣，就從頭看
  if (was && toStation(was.at) != null) { ui.at = toStation(was.at); for (const k of Object.keys(ui.tab)) if (typeof was.tab?.[k] === 'string') ui.tab[k] = was.tab[k]; Object.assign(ui, { cut: was.cut !== false, night: was.night ?? null, hour: was.hour || 7.5 }); if (was.day) Object.assign(ui.day, { t: +was.day.t || 0, speed: [1, 2, 4].includes(was.day.speed) ? was.day.speed : 1, follow: was.day.follow !== false, playing: !!was.day.playing, wish: typeof was.day.wish === 'string' ? was.day.wish : null }); }
  if (still()) { ui.day.follow = false; ui.day.playing = false; } if (ui.at === 'cost') quote.enter(); draw(); load3D(); cloud.connect();
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => draw());
  Promise.resolve(window.claude?.use?.('downloads')).then((d) => { files = d || null; $('t-shot').hidden = ui.nosave = !files; }, () => {});
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ D: settledD(), ui: { at: ui.at, tab: ui.tab, cut: ui.cut, night: ui.night, hour: ui.hour, day: { t: ui.day.t, speed: ui.day.speed, follow: ui.day.follow, playing: ui.day.playing, wish: ui.day.wish } }, ...cloud.keep() })); if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});

// 字型晚一點載入：字型網站連不上時，頁面照樣先出來
const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@500..900&display=swap'; document.head.append(font);
