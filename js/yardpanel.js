// 院子那一站：留多大、圍什麼牆、裝什麼門、鋪什麼地、擺什麼東西。這裡不談錢。
import { YARDS, REACH, SOIL, FENCE, GATES, SIDES, TALL, ZONES, reach, soilOf, fenceOf, yardSize, cleanYard } from './yard.js';
import { KITS, kitNow, dressYard } from './yardkit.js';
import { yardWas, moveYard } from './design.js';
import { itemsTab } from './items.js';
import { tile } from './dress.js';
import { tabNow, tabBar, onward } from './stations.js';
import { stat, range } from './numbers.js';
import { n1, head, sec, seg, few } from './ui.js';

const same = (l) => (l.every((v) => v === l[0]) ? l[0] : ''); // 全部一樣才算選到
const PULL = { front: ['前院留多深', '門口到馬路這一段'], rear: ['後院留多深', '最後面這一塊'], side: ['左邊留多寬', '留到 1 公尺，左邊就有窗'] };
function lotTab(D, C, ui) {
  const R = reach(D), W = fenceOf(D), k = SIDES[ui.side] ? ui.side : 'all', ks = k === 'all' ? Object.keys(SIDES) : [k], now = same(ks.map((s) => W[s])), any = Object.keys(SIDES).some((s) => W[s] !== 'none');
  return `${sec('現成的院子', few('kit', 'yardKit', Object.entries(KITS).map(([id, q]) => [id, q.n]), kitNow(D) || '', '現成的院子'), '地面、圍牆、大門和擺設一次換好。發電機、水塔和車，放得下就會留著。')}
    ${sec('院子留多大', `${seg('yard', 'yard', Object.entries(YARDS).map(([v, y]) => [v, y.n]), Object.keys(D.lot).length ? '' : D.yard, '院子留多大')}${Object.entries(PULL).map(([q, [n, note]]) => range(`lot-${q}`, n, `lot.${q}`, R[q], REACH[q], q, D, C, ui, note)).join('')}<div class="sum">${stat('整塊地', 'lot', D, C, ui)}${stat('扣掉房子，院子有', 'open', D, C, ui)}</div>`, '留越大，地就越大。東西會照比例搬，放不下的先收起來。')}
    ${sec('圍牆', `${seg('ws', 'wallSide', [['all', '四面一起'], ...Object.entries(SIDES)], k, '要換哪一面')}${few('wl', 'fence', Object.entries(FENCE).map(([v, f]) => [v, f.n]), now, '圍牆的做法')}<p class="soft">${now ? FENCE[now].say : '每一面不一樣。'}</p>${any ? `<div class="field"><p>圍多高</p>${seg('wh', 'tall', TALL.map(([v, n]) => [v, n]), W.h, '圍牆多高')}</div>` : ''}`)}
    ${sec('大門', `${few('gt', 'gate', Object.entries(GATES).map(([v, g]) => [v, g.n]), D.gate, '大門的樣子')}<p class="soft">${GATES[D.gate].say}</p>`)}`;
}
function groundTab(D, C, ui) {
  const G = soilOf(D), Z = yardSize(D, C.fr).area, k = ZONES[ui.room] ? ui.room : 'all', ks = k === 'all' ? Object.keys(ZONES) : [k], now = same(ks.map((z) => G[z]));
  return `<section class="room"><h3>${k === 'all' ? '整個院子一起換' : `${ZONES[k]}　${n1(Z[k])} 坪`}</h3>${seg('zn', 'zone', [['all', '一起換'], ...Object.entries(ZONES)], k, '哪一塊地')}<p class="now">${now ? `<b>${SOIL[now].n}</b>${SOIL[now].say}` : '每一塊不一樣'}</p>
    <div class="mats" role="group" aria-label="地面的選項">${Object.entries(SOIL).map(([id, s]) => tile('soil', id, id === now, s.n, `yd-${id}`)).join('')}</div></section>`;
}
export function yardPanel(D, C, ui) {
  const tab = tabNow(D, ui); return `${head(ui, '院子', { lot: '留多大、圍起來還是開放，都看你。', ground: '點圖上的一塊地，或在這裡挑。', items: '在圖上拖曳就能搬，靠近牆會自動貼齊。' }[tab])}
    ${tabBar(D, ui)}${{ lot: lotTab, ground: groundTab, items: (d, c, u) => itemsTab(d, c, u, 'yard') }[tab](D, C, ui)}${onward(D, ui)}`;
}

// ---------- 按鈕 ----------
export function yarder(app) { // app：{ D(), ui, change, toast, draw, reshape }
  const { ui, change, toast, draw } = app, save = (D, part) => Object.assign(D, cleanYard({ ...D, ...part })), sides = () => (SIDES[ui.side] ? [ui.side] : Object.keys(SIDES));
  return {
    yard: (v) => { change((D) => app.reshape(() => { const was = yardWas(D); D.yard = v; D.lot = {}; moveYard(D, was); })); }, wallSide: (v) => { ui.side = v; draw(); },
    fence: (v) => { if (!change((D) => { save(D, { wall: { ...D.wall, ...Object.fromEntries(sides().map((s) => [s, v])) } }); })) draw(); }, tall: (v) => change((D) => { save(D, { wall: { ...D.wall, h: +v } }); }), gate: (v) => change((D) => { D.gate = v; }), // 被擠到的東西，app.js 的 change 會順手整理
    zone: (v) => { ui.room = ZONES[v] ? v : null; draw(); }, soil: (v) => { const l = ZONES[ui.room] ? [ui.room] : Object.keys(ZONES); if (!change((D) => { save(D, { ground: { ...D.ground, ...Object.fromEntries(l.map((k) => [k, v])) } }); })) draw(); },
    yardKit: (v) => { let got; ui.sel = null; if (change((D) => { got = dressYard(D, v); })) toast(`院子變成${KITS[v].n}了。${got.left > 3 ? '地不夠大，有幾樣沒放進去。' : KITS[v].say}`, { back: '復原' }); },
  };
}
