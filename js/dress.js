// 外觀和裝潢：整棟的風格和配色、每一間的地板和牆、屋頂的顏色，還有家具換色、機櫃換內容。能選什麼在 paint.js。
import { HUES, GROUND, COVER, LIGHTS, STRINGS, DECO, PARTS, SETS, choices, nameOf, inkOf, kitOf, pieces } from './paint.js';
import { STYLES } from './styles.js';
import { ITEMS, RACKS, GENS, TANKS, INSIDE, kin, gapTo, zh } from './catalog.js';
import { GRADE, GRADE_NAME, COLOR_NOTE } from './words.js';
import { SOIL } from './yard.js';
import { chip } from './patterns.js';
import { frameOf, hasCar } from './plan.js';
import { lay, roomName, spotsOf } from './rooms.js';
import { planIn, emptyFloor } from './replan.js';
import { mapHTML, onMap } from './map.js';
import { LEVEL, keyOf } from './stations.js';
import { esc, n0, sec, seg, few, row, btn } from './ui.js';

const AUTO = { string: '不掛', balcony: '一排綠籬' }, ROOF = ['tile', 'deck', 'rail', 'string'], roofParts = (D) => ROOF.filter((k) => k !== 'tile' || D.pool.kind !== 'none');
const dot = (act, id, on, name, hex) => `<button id="${act === 'tint' ? 'y' : 'h'}-${id}" data-do="${act}" data-v="${id}" aria-pressed="${on}" aria-label="${name}" title="${name}" style="--c:${hex}"></button>`;
export const tile = (act, id, on, name, mat = id) => `<button id="h-${id}" data-do="${act}" data-v="${id}" aria-pressed="${on}"><canvas data-mat="${mat}" width="104" height="104" aria-hidden="true"></canvas><span>${name}</span></button>`;
const glow = (act, id, on, name, ink) => { const c = ink.split(','); return `<button id="h-${id}" data-do="${act}" data-v="${id}" aria-pressed="${on}"><i style="background:${c.length > 1 ? `linear-gradient(90deg,${c.join(',')})` : c[0]}"></i><span>${name}</span></button>`; };
const auto = (act, on, text) => `<button class="auto" id="${act === 'tint' ? 'y' : 'h'}-auto" data-do="${act}" data-v="" aria-pressed="${on}">${text}</button>`;
// 一整組可以點的顏色或材質。now 是現在的，沒選就是跟著風格
function swatches(act, kind, now, label, text = '照風格') {
  let first = auto(act, !now, text); return choices(kind).map((l) => { if (!l.length) return ''; const [k] = l[0], tiles = !HUES[k], lit = !!(LIGHTS[k] || STRINGS[k]), say = !tiles || lit || GROUND[k] || COVER[k] ? 0 : 1, a = first; first = '';
    return `<div class="${!tiles ? 'hues' : say ? 'pick small' : 'mats'}" role="group" aria-label="${label}">${a}${l.map(([id, v]) => (!tiles ? dot(act, id, id === now, v[0], v[1]) : lit ? glow(act, id, id === now, v[0], v[1]) : say ? `<button id="h-${id}" data-do="${act}" data-v="${id}" aria-pressed="${id === now}">${v[0]}</button>` : tile(act, id, id === now, v[0]))).join('')}</div>`; }).join('');
}
const parts = (D, g) => DECO[g].map(([id]) => id).filter((id) => id !== 'tile' || D.pool.kind !== 'none'), called = (D, id) => (id === 'louver' && !hasCar(frameOf(D)) ? '格柵' : PARTS[id].name); // 沒有泳池就不用挑池底，沒有車庫就沒有車庫門
const said = (name, now, text = '照風格') => `<p class="now"><b>${name}</b>${now ? `<i style="background:${inkOf(now)}"></i>${nameOf(now)}` : text}</p>`;
const partChips = (D, list, now) => `<div class="chips" role="group" aria-label="要換哪裡">${list.map((id) => `<button id="pt-${id}" data-do="part" data-v="${id}" aria-pressed="${id === now}">${D.deco[id] ? `<i style="background:${inkOf(D.deco[id]) || 'var(--hot)'}"></i>` : ''}${called(D, id)}</button>`).join('')}</div>`;
const pickPart = (D, id) => { const p = PARTS[id], text = AUTO[id] || '照風格'; return `${said(called(D, id), D.deco[id], text)}${swatches('deco', p.kind, D.deco[id], `${called(D, id)}的選項`, text)}`; };

export const keptBy = (D) => [['facade', '外牆'], ['main', '地板'], ['wall', '牆面']].filter(([k]) => D.deco[k]).map(([, n]) => n).join('、').replace(/、([^、]+)$/, '和$1');
// ---------- 整棟 ----------
export function lookTab(D, C, ui) {
  const want = PARTS[ui.part] ? ui.part : 'facade', g = PARTS[want].group, part = parts(D, g).includes(want) ? want : parts(D, g)[0], mine = Object.keys(D.deco).length, kit = kitOf(D.deco), own = Object.keys(D.grades).length;
  return `${sec('風格', `<div class="opts">${Object.values(STYLES).map((s) => `<label for="style-${s.id}"><input type="radio" name="style" id="style-${s.id}" data-set="style" value="${s.id}"${D.style === s.id ? ' checked' : ''}><b>${s.name}</b><small>${s.hint}</small><span class="sw">${[s.wall, s.wood, s.stone, s.fabric2, s.dark, s.accent].map((c) => `<i style="background:${c}"></i>`).join('')}</span></label>`).join('')}</div>`, keptBy(D) ? `${keptBy(D)}現在照你配的，換風格的時候不會跟著換。` : '點一下，地板、牆面、家具和外牆都會跟著換。')}
    ${sec('現成的配色', `<div class="pick small sets">${Object.entries(SETS).map(([id, [n, d]]) => `<button id="set-${id}" data-do="kit" data-v="${id}" aria-pressed="${id === kit}"><span class="sw" aria-hidden="true">${['facade', 'louver', 'main', 'door', 'tile'].map((k) => `<i style="background:${inkOf(d[k])}"></i>`).join('')}</span>${n}</button>`).join('')}</div>${row(btn('dice', 'dice', '', '閉眼亂配'), mine && btn('undeco', 'undeco', '', '全部照風格'))}`, '外牆、地板、樓梯、泳池一次配好，家具還是照上面的風格。')}
    ${sec('一樣一樣換', `${seg('gp', 'topic', Object.keys(DECO).map((k) => [k, k]), g, '哪個地方')}${partChips(D, parts(D, g), part)}${pickPart(D, part)}`)}
    ${sec('裝潢做到什麼程度', `${seg('grade', 'grade', Object.entries(GRADE_NAME), own ? '' : D.grade, '裝潢做到什麼程度')}<p class="soft">${own ? `每一層不一樣：${[1, 2, 3, 4, 5].map((n) => `${LEVEL[n - 1]} ${GRADE_NAME[D.grades[keyOf(D, n - 1)] || D.grade]}`).join('、')}。按上面任一個，整棟就一起換。` : `${GRADE[D.grade]}想讓某一層特別一點，到那一層的「地板和牆」換。`}</p>`)}`;
}
export function roofSkin(D, ui) { const list = roofParts(D), part = list.includes(ui.part) ? ui.part : list[0]; return `<section class="room">${partChips(D, list, part)}${pickPart(D, part)}</section>`; }

// ---------- 一層樓：地板和牆 ----------
const inside = (D, f) => { const fr = frameOf(D); return { fr, plan: planIn(D, f), lo: lay(f, fr) }; };
const faceOf = (ui, lo) => (ui.face === 'w' || (ui.room === 'hall' && !lo.hall.cells.length) ? 'w' : 'f'); // 樓上的走道有時候只剩樓梯口，沒有地板可以換
const same = (l) => (l.every((v) => v === l[0]) ? l[0] || '' : null); // 整層都一樣才算選到
export function skinTab(D, C, ui, f) {
  const { fr, plan, lo } = inside(D, f), spots = spotsOf(lo), r = spots.find((q) => q.id === ui.room), P = D.paint[f] || {}, key = faceOf(ui, lo), ids = r ? [r.id] : spots.map((q) => q.id), now = same(ids.map((id) => P[id]?.[key] || '')), some = ids.some((id) => P[id]), bare = emptyFloor(D, f) && !Object.keys(P).length, grade = D.grades[f] || D.grade;
  return `${mapHTML(f, fr, plan, onMap(D, f), r?.id, true)}
    <section class="room"><h3>${r ? esc(roomName(r)) : '整層一起換'}</h3>${bare ? '<p class="soft">現在是水泥地和水泥牆。挑一種鋪上去，或先去隔間。</p>' : ''}${r === lo.hall && !lo.hall.cells.length ? '<p class="soft">這一層的走道是開放的，跟著旁邊的房間鋪地板。這裡換的是樓梯和電梯旁邊的牆。</p>' : seg('fc', 'face', [['f', '地板'], ['w', '牆']], key, '換地板還是牆')}${now == null ? '<p class="now">每間不一樣</p>' : said(key === 'f' ? '地板' : '牆', now, '跟整棟一樣')}${swatches('coat', key === 'f' ? 'ground' : 'inner', now ?? ' ', key === 'f' ? '地板的選項' : '牆的選項', '跟整棟')}
    ${row(r && now && btn('every', 'every', '', key === 'f' ? '整層都鋪這個' : '整層的牆都用這個'), btn('dice', 'diceFloor', '', r ? '這間閉眼亂配' : '整層閉眼亂配'), some && btn('uncoat', 'uncoat', '', '地板和牆都跟整棟'))}</section>
    ${sec('這層做到什麼程度', `${seg('fg', 'gradeFloor', Object.entries(GRADE_NAME), grade, '這層做到什麼程度')}<p class="soft">${GRADE[grade]}</p>`)}`;
}

// ---------- 家具換色：編輯列上面那一盤 ----------
// 有幾種東西換的不是顏色：機櫃換裡面裝的，發電機換幾千瓦，水塔換幾噸。b：編輯列那顆按鈕的字
export const SWAPS = {
  rack: { b: '換內容', n: '這一櫃裝什麼', l: RACKS, say: (t) => INSIDE[t] },
  genset: { b: '換瓦數', n: '這一台幾千瓦', l: GENS, as: (t) => zh`${ITEMS[t].gen} 千瓦`, say: (t) => zh`油箱 ${ITEMS[t].oil} 公升，開七成五可以跑 ${Math.round(ITEMS[t].oil / ITEMS[t].lph)} 小時` },
  tank: { b: '換噸數', n: '這一座幾噸', l: TANKS, as: (t) => zh`${ITEMS[t].ton} 噸`, say: (t) => zh`裝滿有 ${n0(ITEMS[t].hold)} 公升，${LIKE[ITEMS[t].ton]}` },
};
const LIKE = { 1: '大約泡 3 次澡', 2: '大約泡 6 次澡', 3: '大約泡 10 次澡', 5: '大約泡 20 次澡' };
export function trayHTML(i, slot, same1 = false) { // same1：整棟還有同一種、顏色不一樣的
  const own = SWAPS[kin(i.t)]; if (own) return `<p class="now"><b>${own.n}</b>${own.say(i.t)}</p>${few('sw', 'swap', own.l.map((t) => [t, own.as ? own.as(t) : ITEMS[t].n]), i.t, own.n)}`; const p = pieces(i.t); if (!p.length) return ''; const k = Math.min(slot || 0, p.length - 1), now = i[k ? 'c2' : 'c'];
  return `${p.length > 1 ? `<div class="seg" role="group" aria-label="換哪裡的顏色">${p.map((q, n) => `<button id="sl-${n}" data-do="slot" data-v="${n}" aria-pressed="${n === k}">${q.name}</button>`).join('')}</div>` : ''}<p class="now"><b>${zh`${ITEMS[i.t].n}的${p[k].name}`}</b>${now ? `<i style="background:${HUES[now][1]}"></i>${HUES[now][0]}` : '原本的顏色'}</p><div class="hues" role="group" aria-label="${ITEMS[i.t].n}${p[k].name}的顏色">${auto('tint', !now, '原本的')}${Object.entries(HUES).map(([id, [n, c]]) => dot('tint', id, id === now, n, c)).join('')}</div>${same1 ? row(btn('alike', 'alike', '', `整棟的${gapTo(ITEMS[i.t].n)}都換成這樣`)) : ''}`;
}

// 小色塊的花紋：畫一次就留著，還沒畫好的一格一格補
const drawn = new Map(), todo = new Set(); let busy = 0;
const show = (c) => { const src = drawn.get(c.dataset.mat); if (src) c.getContext('2d').drawImage(src, 0, 0); return !!src; };
export function fillChips(root) { for (const c of root.querySelectorAll('canvas[data-mat]')) if (!show(c)) todo.add(c.dataset.mat); if (todo.size && !busy) busy = requestAnimationFrame(more); }
function more() { const t = performance.now(); for (const id of todo) { todo.delete(id); const v = id.startsWith('yd-') ? SOIL[id.slice(3)].k : (GROUND[id] || COVER[id]).slice(1); drawn.set(id, chip(v[0], v[1])); for (const c of document.querySelectorAll(`canvas[data-mat="${id}"]`)) show(c); if (performance.now() - t > 9) break; } busy = todo.size ? requestAnimationFrame(more) : 0; }

// ---------- 按鈕 ----------
const any = (l) => l[Math.floor(Math.random() * l.length)], roll = (kind) => { const l = choices(kind), t = l.length > 1 && Math.random() < 0.5 ? l[1] : l[0]; return any(t)[0]; };
const BRAVE = ['這配色，很有勇氣。', '設計師看了會沉默。', '意外地還不錯？', '鄰居一定會來問。', '再骰一次也可以。', '這很難解釋，但我喜歡。'];
export function dresser(app) { // app：{ D(), ui, change, toast, draw, edit, dark }
  const { ui, change, toast, draw } = app, here = () => keyOf(app.D(), ui.focus), all = () => spotsOf(inside(app.D(), here()).lo).map((r) => r.id), side = () => faceOf(ui, inside(app.D(), here()).lo);
  // 看外牆就把牆合起來，看燈光就天黑，看完再變回來
  const peek = (g) => { const was = (ui.was ??= { cut: ui.cut, night: ui.night }); ui.cut = g === '外觀' ? false : g === '屋頂' ? was.cut : true; ui.night = g === '燈光' ? true : was.night; if (ui.cut === was.cut && ui.night === was.night) ui.was = null; };
  const unpeek = () => { if (ui.was) { Object.assign(ui, ui.was); ui.was = null; } };
  const lay1 = (ids, key, v) => change((D) => { const f = here(), P = (D.paint[f] ??= {}); for (const id of ids) { const q = (P[id] ??= {}); if (v) q[key] = v; else delete q[key]; if (!Object.keys(q).length) delete P[id]; } if (!Object.keys(P).length) delete D.paint[f]; });
  const chosen = () => (ui.room ? [ui.room] : all()), wink = (v, id) => { const t = COLOR_NOTE[id === 'tile' ? `pool-${v}` : v]; if (t) toast(t, { once: true }); };
  const own = () => Object.keys(app.D().paint).length > 0, mine = () => (own() ? '自己挑過的房間還留著。' : ''), also = () => (own() ? ['unpaint', '房間也一起換'] : null);
  return { unpeek, acts: {
    topic: (g) => { ui.part = parts(app.D(), g)[0]; if (ui.focus == null) peek(g); draw(); }, part: (id) => { ui.part = id; if (ui.focus == null || PARTS[id].group === '燈光') peek(PARTS[id].group); draw(); },
    deco: (v) => { const D0 = app.D(), l = ui.focus === 5 ? roofParts(D0) : parts(D0, PARTS[ui.part]?.group || '外觀'), id = l.includes(ui.part) ? ui.part : l[0]; if (ui.focus == null) peek(PARTS[id].group); if (!change((D) => { if (v) D.deco[id] = v; else delete D.deco[id]; })) draw(); wink(v, id); },
    grade: (v) => change((D) => { D.grade = v; D.grades = {}; }), gradeFloor: (v) => change((D) => { const f = here(); D.grades = { ...D.grades }; if (v === D.grade) delete D.grades[f]; else D.grades[f] = v; }),
    kit: (id) => { if (change((D) => { D.deco = { ...SETS[id][1] }; })) toast(`整棟換成${SETS[id][0]}了。${mine()}`, { back: '復原', act: also() }); },
    dice: () => { if (change((D) => { D.deco = Object.fromEntries(Object.values(PARTS).filter((p) => !['balcony', 'string'].includes(p.id) || Math.random() < 0.6).map((p) => [p.id, roll(p.kind)])); })) toast(any(BRAVE), { back: '復原', act: also() }); }, undeco: () => { if (change((D) => { D.deco = {}; })) toast(`整棟都照風格了。${mine()}`, { back: '復原', act: also() }); },
    unpaint: () => { if (change((D) => { D.paint = {}; })) toast('每一間都跟整棟一樣了。', { back: '復原' }); },
    face: (v) => { ui.face = v; draw(); }, coat: (v) => { lay1(chosen(), side(), v); wink(v); },
    every: () => { const D = app.D(), key = side(), v = D.paint[here()]?.[ui.room]?.[key]; if (v && lay1(all(), key, v)) toast(key === 'f' ? '整層都鋪好了。' : '整層的牆都換好了。', { back: '復原' }); }, uncoat: () => { const ids = chosen(); change((D) => { const f = here(), P = D.paint[f]; for (const id of ids) delete P?.[id]; if (P && !Object.keys(P).length) delete D.paint[f]; }); },
    diceFloor: () => { const ids = chosen(); if (change((D) => { const P = (D.paint[here()] ??= {}); for (const id of ids) P[id] = { f: roll('ground'), w: roll('inner') }; })) toast(any(BRAVE), { back: '復原' }); },
    tray: () => { ui.tray = !ui.tray; app.paintSel(); if (ui.tray && app.keyed()) document.querySelector('#tray [aria-pressed=true]')?.focus(); }, slot: (v) => { ui.slot = +v; app.paintSel(); document.getElementById(`sl-${v}`)?.focus(); }, tint: (v) => app.edit((i) => { const k = (ui.slot || 0) && pieces(i.t).length > 1 ? 'c2' : 'c'; if (v) i[k] = v; else delete i[k]; }),
    alike: () => { const { t, c, c2 } = app.item() || {}; if (!t) return; let n = 0; if (change((D) => { for (const f of Object.keys(D.items)) D.items[f] = D.items[f].map((i) => { if (i.t !== t || (i.c === c && i.c2 === c2)) return i; const { c: a, c2: b, ...o } = i; n++; return { ...o, ...(c && { c }), ...(c2 && { c2 }) }; }); })) toast(`另外 ${n} 件也換好了。`, { back: '復原' }); },
  } };
}
