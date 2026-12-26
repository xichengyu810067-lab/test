// 格局那一步：一層樓怎麼隔、每一間要做什麼、全棟要幾間。畫面在這裡，真正的計算在 replan.js。
import { USES, USE_GROUPS, WALLS, lay, usesFor, roomName, areaIn, classicPlan } from './rooms.js';
import { frame, frameOf, FLOORS, PING } from './plan.js';
import { find, planIn, shownPlans, serverOn, cutRange, withCut, canSplit, canAbsorb, depthOf, presetsFor, roomsIn, moveCut, setUse, setWall, split, absorb, shift, redo, rename, reset, preset, addRoom, dropRoom } from './replan.js';
import { ITEMS, gapTo } from './catalog.js';
import { USE_NOTE } from './words.js';
import { mapHTML, floorHTML, onMap } from './map.js';
import { cleanPaint, dyed } from './paint.js';
import { esc, n1, sec, top, seg, undoBtn, keyOf, titleOf, LEVEL, racksSec } from './panels.js';

const $ = (id) => document.getElementById(id), off = (D, f) => D.later.includes(f), mv = (id, act, v, sign, label, no = false) => `<button id="${id}" data-do="${act}" data-v="${v}" aria-label="${label}"${no ? ' disabled' : ''}>${sign}</button>`;
const look = (D, f) => { const fr = frame(D.size, shownPlans(D)), plan = planIn(D, f); return { f, fr, plan, own: !!fr.plans[f], lo: lay(f, fr, plan) }; };
const start = (plan, q, fr) => plan[q.side][q.i].z - depthOf(plan, q.side, q.i, fr);
// 這一間的深度靠哪一道牆調：先用靠後院的那道，最後一間就用靠馬路的那道
function depth(plan, q, fr) { if (q.side === 'N') return null; for (const [i, way] of [[q.i, 1], [q.i - 1, -1]]) { const g = cutRange(plan, q.side, i, fr); if (g) { const e = way > 0 ? start(plan, q, fr) : q.r.z; return { i, way, e, lo: way > 0 ? g[0] - e : e - g[1], hi: way > 0 ? g[1] - e : e - g[0], now: depthOf(plan, q.side, q.i, fr) }; } } return null; }

function card(D, ui, { f, fr, plan, lo }) {
  const q = find(plan, ui.room), r = q && lo.all.find((x) => x.id === ui.room); if (!r) return ''; const u = USES[r.u], list = q.side === 'N' && f === 'garage' ? [] : usesFor(q.side, f).filter((k) => k !== 'shrine' || q.side !== 'N' || fr.key !== 's'), // 小房子的樓梯前放不下神明桌
    groups = USE_GROUPS.filter((g) => list.some((k) => USES[k].g === g)), g = groups.includes(ui.kind) ? ui.kind : groups.includes(u.g) && r.u !== 'empty' ? u.g : groups[0], at = serverOn(D), d = depth(plan, q, fr), near = (k) => canAbsorb(plan, r.id, k), hard = q.r.w === 'glass' || q.r.w === 'wall', walls = q.side === 'L' && r.u !== 'garage';
  const row = (...l) => (l.some(Boolean) ? `<div class="row">${l.filter(Boolean).map(([a, t, v]) => `<button class="btn" id="r-${a}${v}" data-do="${a}" data-v="${v}">${t}</button>`).join('')}</div>` : '');
  return `<section class="room"><h3>${esc(roomName(r))}　${n1(areaIn(r) / PING)} 坪</h3><p class="soft">${USE_NOTE[r.u] || ''}</p>
    ${row(canSplit(plan, r.id, fr) && ['split', '切成兩間', ''], near(-1) && ['absorb', `併掉${esc(roomName(near(-1)))}`, -1], near(1) && ['absorb', `併掉${esc(roomName(near(1)))}`, 1])}
    ${list.length ? `<div class="chips" role="group" aria-label="房間種類">${groups.map((k) => `<button id="k-${USE_GROUPS.indexOf(k)}" data-do="kindof" data-v="${k}" aria-pressed="${k === g}">${k}</button>`).join('')}</div><div class="pick small" role="group" aria-label="這間要做什麼">${list.filter((k) => USES[k].g === g).map((k) => `<button id="u-${k}" data-do="use" data-v="${k}" aria-pressed="${k === r.u}">${USES[k].n}${k === 'server' && at && at !== f ? `<small>從 ${LEVEL[D.order.indexOf(at) + 1]} 搬過來</small>` : ''}</button>`).join('')}</div>` : ''}
    ${d ? `<div class="range"><label for="deep">深度</label><output id="deep-out">${n1(d.now)} 公尺</output><input type="range" id="deep" data-cut="${q.side}:${d.i}:${d.way}:${d.e}" min="${d.lo.toFixed(2)}" max="${d.hi.toFixed(2)}" step="0.05" value="${d.now.toFixed(2)}" aria-valuetext="${n1(d.now)} 公尺"></div>` : ''}
    ${walls ? `<div class="wallset" role="group" aria-labelledby="walls"><p id="walls">跟隔壁怎麼隔</p>${seg('w', 'walls', Object.entries(WALLS), q.r.w)}${hard ? seg('gap', 'gap', [[0, '裝一扇門'], [1, '留門洞就好']], q.r.gap ? 1 : 0) : ''}</div>` : ''}
    ${row(near(-1) && ['shift', '往馬路換位子', -1], near(1) && ['shift', '往後院換位子', 1], r.u !== 'empty' && ['refit', '重新擺家具', ''])}
    <div class="named"><label for="r-name">幫它取名字</label><input id="r-name" data-room value="${esc(q.r.n || '')}" placeholder="${u.n}" maxlength="8" autocomplete="off" spellcheck="false" enterkeyhint="done"></div></section>`;
}
const inside = (p) => { const n = {}; for (const r of [...p.L, p.N, ...p.R]) if (!['pipe', 'hall', 'empty', 'power', 'bath'].includes(r.u)) n[USES[r.u].n] = (n[USES[r.u].n] || 0) + 1; return Object.entries(n).map(([k, v]) => (v > 1 ? `${k} ${v} 間` : k)).join('、') || '一整片空地'; }; // 這種格局裡有什麼
export function floorPanel(D, C, ui) {
  const f = keyOf(D, ui.focus), at = look(D, f), { fr, plan, own } = at, bare = off(D, f) && !D.plans[f], n = LEVEL[ui.focus], first = own ? [`<button id="p-was" data-do="classic">${bare ? `照原本的${gapTo(FLOORS[f].name)}` : '原本的格局'}<small>${inside(classicPlan(f, fr))}</small></button>`] : [];
  return `${top(`${n} ${esc(titleOf(D, f))}`, bare ? '這層還空著。點一塊開始隔，或挑一種現成的。' : '點一間就能改，拉圓點可以移牆。')}
    ${mapHTML(f, fr, plan, onMap(D, f, fr), ui.room || ui.fresh)}
    ${card(D, ui, at)}${at.plan.L.some((r) => r.u === 'server' && r.id === ui.room) ? racksSec(D, C, ui) : ''}
    ${countSec(D, ui, f)}
    ${sec('整層換一種', `<div class="pick">${first.concat(presetsFor(f).map((p) => `<button id="p-${p.id}" data-do="preset" data-v="${p.id}">${p.n}<small>${inside(p.f(fr))}</small></button>`)).join('')}</div>`)}
    <div class="next"><button class="btn" id="to-all" data-do="floor" data-v="all">回整棟</button>${undoBtn(ui)}<button class="btn go" id="to-furnish" data-do="go" data-v="furnish">去擺家具</button></div>`;
}

// ---------- 要幾間：整棟的，或只看一層 ----------
const BASE = ['bedroom', 'bath', 'kitchen', 'laundry', 'living', 'study', 'gym', 'closet', 'storage'], HERE = ['bedroom', 'bath', 'kitchen', 'laundry'], SKIP = ['garage', 'hall', 'pipe', 'empty', 'entry', 'power', 'coffee', 'vanity', 'read', 'arcade'];
export function countSec(D, ui, f) {
  const by = {}; for (const q of roomsIn(D, f)) (by[q.r.u] ||= []).push(LEVEL[q.floor === 'garage' ? 0 : D.order.indexOf(q.floor) + 1]);
  const row = (u) => { const l = by[u] || []; return `<li><span><b>${USES[u].n}</b>${f ? '' : `<small>${l.length ? [...new Set(l)].join('、') : '還沒有'}</small>`}</span><span class="mv">${mv(`drop-${u}`, 'less', u, '−', `少一間${USES[u].n}`, !l.length)}<output aria-label="${USES[u].n} ${l.length} 間">${l.length}</output>${mv(`add-${u}`, 'more', u, '＋', `多一間${USES[u].n}`, u === 'server' && l.length > 0)}</span></li>`; };
  const all = Object.keys(USES).filter((u) => !SKIP.includes(u)), shown = all.filter((u) => (f ? HERE : BASE).includes(u) || by[u]), rest = all.filter((u) => !shown.includes(u));
  return sec(f ? '這層要幾間' : '全棟要幾間', `<ul class="count">${[...shown, ...(ui.more ? rest : [])].map(row).join('')}</ul>${rest.length ? `<div class="row"><button class="btn" id="more" data-do="rest" aria-expanded="${!!ui.more}">${ui.more ? '收起來' : `還有 ${rest.length} 種房間`}</button></div>` : ''}`, f ? '按加號會自己找空位。沒空位，就從最大的那間切一塊。' : '按加號，會自己找最適合的地方放。');
}

// ---------- 按鈕和拉牆 ----------
const say = (l) => { const n = [...new Set(l)].map((t) => ITEMS[t].n); return n.length > 3 ? `${n.slice(0, 3).join('、')}等 ${l.length} 件` : n.join('、'); };
const lost = ({ gone = [], short = [] } = {}) => (gone.length ? `${say(gone)}放不下，先收起來了。` : short.length ? `這裡有點小，${say(short)}擺不進去。` : '');
export function rooms(app) { // app：{ D(), ui, change, toast, draw, settle, still }
  const { ui, change, toast, draw } = app, here = () => keyOf(app.D(), ui.focus), only = () => (ui.focus != null && ui.focus < 5 ? here() : undefined), label = (f) => LEVEL[f === 'garage' ? 0 : app.D().order.indexOf(f) + 1];
  const did = (fn, text = '', no = '這裡放不下。先把牆拉開，或把旁邊那間併掉。') => { let got; const had = serverOn(app.D()); if (!change((D) => { const was = Object.entries(D.items).map(([k, l]) => [k, [...l]]); got = fn(D, here()); if (got) { for (const [k, l] of was) D.items[k] = dyed(D.items[k], l); D.paint = cleanPaint(D.paint, (k) => lay(k, frameOf(D)).all.map((r) => r.id)); } })) { if (got === null) toast(no); return null; } const t = [typeof text === 'function' ? text(got) : text, had && !serverOn(app.D()) ? '機房沒有了，池水改由熱泵顧。' : '', lost(got)].filter(Boolean).join(''); if (t) toast(t, { back: '復原' }); return got; };
  const room = (fn) => (v) => ui.room && did((D, f) => fn(D, f, ui.room, v));
  const bring = () => { const c = document.querySelector('.room'), s = c?.closest('.side'); if (!c) return; const a = c.getBoundingClientRect().top, b = s.getBoundingClientRect(), y = b.top + $('steps').offsetHeight; if (a < y || a > b.bottom - 230) s.scrollTo({ top: s.scrollTop + a - y - 10, behavior: app.still() ? 'auto' : 'smooth' }); }; // 選到一間：把那間的選項捲到看得到的地方
  const acts = {
    room: (v) => { ui.fresh = null; ui.room = ui.room === v ? null : v; ui.kind = ''; draw(); bring(); }, kindof: (v) => { ui.kind = v; draw(); }, rest: () => { ui.more = !ui.more; draw({ free: ui.more }); },
    use: room((D, f, id, v) => setUse(D, f, id, v)), walls: room((D, f, id, v) => setWall(D, f, id, v, find(planIn(D, f), id)?.r.gap)), gap: room((D, f, id, v) => setWall(D, f, id, find(planIn(D, f), id).r.w, +v)),
    split: room((D, f, id) => { const got = split(D, f, id), P = D.paint[f]; if (got) { if (P?.[id]) P[got.id] = { ...P[id] }; ui.room = got.id; ui.kind = ''; requestAnimationFrame(bring); } return got; }), absorb: room((D, f, id, v) => absorb(D, f, id, +v)), shift: room((D, f, id, v) => shift(D, f, id, +v)), refit: room((D, f, id) => redo(D, f, id)),
    preset: (v) => { ui.room = null; const p = presetsFor(here()).find((q) => q.id === v); did((D, f) => { delete D.paint[f]; return preset(D, f, v); }, () => `${LEVEL[ui.focus]} 換成${p.n}了。`); },
    classic: () => { ui.room = null; did((D, f) => { if (off(D, f) && !D.plans[f]) D.later = D.later.filter((k) => k !== f); else { delete D.paint[f]; reset(D, f); } return {}; }, () => `${LEVEL[ui.focus]} 變回${FLOORS[here()].name}了。`); },
    more: (u) => { const f = only(), was = f && serverOn(app.D()); did((D) => { const g = addRoom(D, u, f); ui.fresh = g && f ? g.id : null; return g; }, (g) => `${label(g.floor)} 多了一間${USES[u].n}${u === 'server' && was ? `，從 ${label(was)} 搬過來的` : ''}。`, f ? '這層塞不下了。先把用不到的那間換掉，或把兩間併成一間。' : '每一層都滿了。先把一間用不到的換掉，或挑一層清空。'); },
    less: (u) => did((D) => { const g = dropRoom(D, u, only()); ui.fresh = g && only() ? g.id : null; return g; }, (g) => `${label(g.floor)} 的${USES[u].n}拆掉了，現在是空房間。`),
  };
  // 拉牆：先在圖上看，放開才算數
  const fill = (t) => t.style.setProperty('--p', `${((t.value - t.min) / (t.max - t.min)) * 100}%`);
  let pull = null; const T = (side, i, z) => { const D = app.D(), t = { ...D, items: { ...D.items } }; return moveCut(t, here(), side, i, z) ? t : null; };
  const show = (side, i, z) => {
    const t = T(side, i, z); if (!t) return; const f = here(), fr = frameOf(t), plan = t.plans[f], put = plan[side][i].z; if (pull) { pull.z = z; if (pull.put === put) return; pull.put = put; }
    $('floor').innerHTML = floorHTML(f, fr, plan, onMap(t, f, fr), ui.room || ui.fresh); for (const k of document.querySelectorAll(`#map [data-rail=${side}] .knob`)) k.style.left = `${(100 * plan[side][+k.dataset.i].z) / fr.d}%`;
    const q = find(plan, ui.room), o = $('deep-out'); if (o && q) { const v = `${n1(depthOf(plan, q.side, q.i, fr))} 公尺`; o.textContent = v; $('deep').setAttribute('aria-valuetext', v); if (!pull?.slide) { $('deep').value = depthOf(plan, q.side, q.i, fr); fill($('deep')); } }
  };
  const drop = (keep) => { const p = pull; pull = null; if (!p) return; if (keep && p.z != null && p.put !== p.from) did((D, f) => moveCut(D, f, p.side, p.i, p.z)); else draw(); app.settle(); };
  document.addEventListener('pointerdown', (e) => {
    const rail = e.target.closest?.('.knob')?.parentElement; if (!rail || e.button || pull) return; const w = rail.getBoundingClientRect(), near = [...rail.querySelectorAll('.knob')].map((k) => [Math.abs(k.getBoundingClientRect().left + k.offsetWidth / 2 - e.clientX), k]).sort((a, b) => a[0] - b[0])[0]; if (!near || near[0] > 30) return;
    const D = app.D(), fr = frameOf(D), side = rail.dataset.rail, i = +near[1].dataset.i, from = planIn(D, here())[side][i].z; pull = { id: e.pointerId, side, i, from, put: from, x: e.clientX, k: fr.d / w.width, knob: near[1] }; near[1].classList.add('hot'); near[1].setPointerCapture(e.pointerId); e.preventDefault();
  });
  document.addEventListener('pointermove', (e) => { if (pull && pull.id === e.pointerId) show(pull.side, pull.i, pull.from + (e.clientX - pull.x) * pull.k); });
  document.addEventListener('pointerup', (e) => { if (pull?.id === e.pointerId) drop(true); }, true); document.addEventListener('pointercancel', (e) => { if (pull && (pull.id === e.pointerId || (pull.slide && e.target.dataset?.cut))) drop(false); }, true);
  const deep = (t) => { const [side, i, way, end] = t.dataset.cut.split(':'); return [side, +i, +end + +way * t.value]; };
  let keyed = false; document.addEventListener('keydown', () => { keyed = true; }, true); document.addEventListener('pointerdown', () => { keyed = false; }, true);
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.dataset?.cut) return; const D = app.D(), plan = planIn(D, here()), [side, i, to] = deep(t), from = plan[side][i].z, dir = Math.sign(to - from) * 0.05; let z = to;
    if (keyed && dir) for (let k = 0; k < 60 && Math.abs(withCut(plan, side, i, z, frameOf(D))[side][i].z - from) < 0.02; k++) z += dir; // 用方向鍵時，一按就跳到下一個放得了牆的位置
    pull ??= { slide: true, side, i, from, put: null }; show(side, i, z); fill(t);
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t.dataset?.cut) return drop(true); if ('room' in (t.dataset || {}) && ui.room) did((D, f) => rename(D, f, ui.room, t.value)); });
  return { acts, busy: () => !!pull };
}
