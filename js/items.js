// 家具那一頁：照房間列出現在有什麼，再一類一類往裡面加。樓層和屋頂共用。
import { ITEMS, GROUPS, kin } from './catalog.js';
import { USES, lay, roomName } from './rooms.js';
import { home } from './replan.js';
import { allowed, placeCode } from './design.js';
import { sizeOf } from './numbers.js';
import { ZONES } from './yard.js';
import { say } from './editor.js';
import { esc, sec, seg, few, row, btn } from './ui.js';

const SORT = Object.fromEntries(Object.entries({ 臥室: 'bedroom elder guest closet vanity', 小孩: 'kids playground', 衛浴: 'bath spa sauna laundry', 餐廚: 'dining kitchen bar', 和室: 'tea shrine', 影音: 'cinema ktv', 遊戲: 'game mahjong billiards pingpong arcade', 音樂: 'music', 健身: 'gym yoga', 工作: 'studio study den workshop coffee', 機房: 'server power', 收納: 'storage', 擺設: 'green', 寵物: 'pet', 車庫: 'garage entry' }).flatMap(([g, l]) => l.split(' ').map((u) => [u, g])));
export function groupFor(D, C, f, room) { // 先打開哪一類：看選到的那一間，沒選就看這層最主要的
  if (f === 'pool') return '戶外'; if (f === 'yard') return '花和樹'; const all = lay(f, C.fr).all, r = all.find((q) => q.id === room) || all.reduce((a, b) => (USES[b.u].v > USES[a.u].v ? b : a)); return SORT[r.u] || '客廳';
}
const OUTDOOR = ['花和樹', '戶外', '院子玩具', '玩水', '小屋', '院子擺飾', '庭園燈', '車', '水電設備']; // 屋頂和院子先列這幾類，室內的家具想搬出來也可以
const chip = (i, ui) => `<button id="it-${i.id}" data-do="pick" data-v="${i.id}" aria-pressed="${i.id === ui.sel}">${ITEMS[i.t].n}${ui.bad[i.id] ? `<small class="bad">${ui.bad[i.id]}</small>` : ''}</button>`;
export function itemsTab(D, C, ui, f) {
  const yard = f === 'yard', roof = f === 'pool' || yard, lo = roof ? null : lay(f, C.fr), list = D.items[f], bad = list.filter((i) => ui.bad[i.id]).length, away = (D.away[f] || []).map((w) => (w.i || w).t), rooms = roof ? [] : lo.all.filter((r) => r.u !== 'pipe'), groups = roof ? [['', list]] : lo.all.map((r) => [roomName(r), list.filter((i) => home(lo, i).id === r.id)]).filter(([, l]) => l.length);
  const all = (roof ? [...OUTDOOR, ...GROUPS.filter((q) => !OUTDOOR.includes(q))] : GROUPS).map((g) => [g, Object.entries(ITEMS).filter(([t, i]) => i.g === g && !i.fix && allowed(t, placeCode(f)))]).filter(([, l]) => l.length), kinds = roof && !ui.indoor && !all.some(([k]) => k === ui.group && !OUTDOOR.includes(k)) ? all.filter(([k]) => OUTDOOR.includes(k)) : all, g = kinds.some(([k]) => k === ui.group) ? ui.group : groupFor(D, C, f, ui.room), into = yard ? Object.entries(ZONES) : rooms.length > 1 ? rooms.map((r) => [r.id, esc(roomName(r))]) : [], to = into.some(([k]) => k === ui.room) ? ui.room : 'auto', ask = yard ? '放在哪一塊' : '放進哪一間';
  return `${bad ? `<p class="flag">有 ${bad} 件卡住了，用紅字標出來了。拖開一點就好。</p>` : ''}
    ${sec('加一件', `<div class="chips" role="group" aria-label="家具分類">${kinds.map(([k]) => `<button id="g-${GROUPS.indexOf(k)}" data-do="group" data-v="${k}" aria-pressed="${k === g}">${k}</button>`).join('')}${kinds.length < all.length ? '<button id="g-in" data-do="indoor">室內的也可以</button>' : ''}</div>${into.length ? `<div class="field"><p>${ask}</p>${(yard ? seg : few)('to', 'into', [['auto', '自動挑'], ...into], to, ask)}</div>` : ''}<div class="pick">${kinds.find(([k]) => k === g)[1].map(([t, i]) => `<button id="add-${t}" data-do="add" data-v="${t}">${i.n}<small>${sizeOf(t)}</small></button>`).join('')}</div>`)}
    ${sec('現在擺了什麼', `${list.length ? groups.map(([n, l]) => `${n ? `<h4>${esc(n)}</h4>` : ''}<div class="chips" role="group" aria-label="${esc(n || (yard ? '院子裡的東西' : '屋頂的東西'))}">${l.map((i) => chip(i, ui)).join('')}</div>`).join('') : `<p class="soft">${yard ? '院子空空的，可以跑步。' : roof ? '屋頂空空的。' : '這層還沒有家具。'}</p>`}${away.length ? `<p class="soft" id="away">先收起來的：${say(away)}。${yard ? '院子' : '房間'}大一點，就會自己擺回來。</p>${row(yard && btn('unshelve', 'unshelve', '', '現在就擺回來'), btn('toss', 'toss', '', away.length > 1 ? '這些都不要了' : '不要了'))}` : ''}${row(!roof && btn('tidy', 'tidy', '', '整層幫我擺好'), list.length && btn('bare', 'bare', '', roof ? '全部收走' : '整層家具收走'))}`, list.length ? `一共 ${list.length} 件。點一件，可以移動、轉向、換色或刪掉。` : '')}`;
}
export const kinds = (list) => new Set(list.map((i) => kin(i.t))).size;
