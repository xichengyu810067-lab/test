// 十二站：整棟、1F 到 5F、屋頂、院子、水電、地點、估價、入住。每一站叫什麼、有哪些分頁、對應到 3D 的哪個樣子。
import { kin, zh } from './catalog.js';
import { floorName as roofName } from './plan.js';
import { floorName, FLOOR_LIST } from './replan.js';
import { esc, seg, btn } from './ui.js';

export const LEVEL = ['1F', '2F', '3F', '4F', '5F', '屋頂', '院子'];
export const STATIONS = [{ id: 'all', n: '整棟' }, ...LEVEL.map((n, id) => ({ id, n })), { id: 'util', n: '水電' }, { id: 'land', n: '地點' }, { id: 'cost', n: '估價' }, { id: 'live', n: '入住' }];
export const toStation = (v) => STATIONS.find((s) => String(s.id) === String(v))?.id; // 按鈕上寫的是字，換回那一站的代號
export const keyOf = (D, i) => (i === 6 ? 'yard' : i === 5 ? 'pool' : i === 0 ? 'garage' : D.order[i - 1]), placeOf = (D, f) => (f === 'yard' ? 6 : f === 'pool' ? 5 : f === 'garage' ? 0 : D.order.indexOf(f) + 1);
export const titleOf = (D, f, short) => (f === 'yard' ? '院子' : floorName(D, f, short) ?? roofName(f, D.pool, short)), titleAt = (D, i) => (i === 6 ? '院子' : i === 5 ? (D.pool.kind === 'none' ? '屋頂庭院' : '屋頂泳池') : `${LEVEL[i]} ${titleOf(D, keyOf(D, i))}`); // 名字可能是自己取的，放進 HTML 前要 esc

export const hasRacks = (D, f) => FLOOR_LIST.includes(f) && ([...D.plans[f].L, ...D.plans[f].R].some((r) => r.u === 'server') || D.items[f].some((i) => kin(i.t) === 'rack'));
export const serverFloors = (D) => FLOOR_LIST.filter((f) => hasRacks(D, f)).sort((a, b) => placeOf(D, a) - placeOf(D, b));
// 每一站的分頁
const TABS = { all: [['size', '大小'], ['look', '外觀'], ['rooms', '房間'], ['gear', '設備']], floor: [['room', '隔間'], ['skin', '地板和牆'], ['items', '家具']], roof: [['pool', '泳池和水溫'], ['skin', '外觀'], ['items', '家具']], yard: [['lot', '大小和圍牆'], ['ground', '地面'], ['items', '擺東西']], util: [['use', '用電'], ['power', '供電'], ['water', '水'], ['gas', '瓦斯']] };
export const kindOf = (at) => (at === 6 ? 'yard' : at === 5 ? 'roof' : typeof at === 'number' ? 'floor' : at === 'all' || at === 'util' ? at : null);
export const tabsOf = (D, at) => { const k = kindOf(at), l = TABS[k] || []; return k === 'floor' && hasRacks(D, keyOf(D, at)) ? [...l, ['server', '機房']] : k === 'roof' && D.pool.kind === 'none' ? [['pool', '屋頂做法'], ...l.slice(1)] : l; };
export const tabNow = (D, ui) => { const l = tabsOf(D, ui.at), t = ui.tab[kindOf(ui.at)]; return l.some(([id]) => id === t) ? t : l[0]?.[0]; };
export const tabBar = (D, ui) => seg('tab', 'tab', tabsOf(D, ui.at), tabNow(D, ui), zh`${STATIONS.find((s) => s.id === ui.at).n}要改哪裡`, 'tabs');
// 3D 要擺成哪一種樣子
export const stageOf = (D, ui) => { const t = tabNow(D, ui); return ui.at === 'cost' ? (ui.show ? 'build' : 'cost') : ['land', 'live', 'util'].includes(ui.at) ? ui.at : ui.at === 'all' ? { size: 'dream', look: 'fit', rooms: 'plan', gear: 'dream' }[t] : { room: 'plan', pool: 'plan', lot: 'plan', skin: 'fit', ground: 'fit', items: 'furnish', server: 'furnish' }[t]; };

export const stepsHTML = (now) => { const k = STATIONS.findIndex((s) => s.id === now); return STATIONS.map((s, i) => `<button id="s-${s.id}" data-do="go" data-v="${s.id}"${i === k ? ' aria-current="step"' : i < k ? ' class="past"' : ''}>${s.n}</button>`).join(''); };
export const liftHTML = (D, ui) => (ui.at === 'live' ? [5, 4, 3, 2, 1, 0] : [5, 4, 3, 2, 1, 0, 6]).map((i) => { const f = keyOf(D, i), live = ui.at === 'live'; return `<button id="l-${i}" data-do="${live ? 'visit' : 'go'}" data-v="${i}" ${live ? `aria-current="${ui.now?.f === i ? 'location' : 'false'}"` : `aria-pressed="${ui.at === i}"`} aria-label="${LEVEL[i]} ${esc(titleOf(D, f))}${live ? '，看在這裡做什麼' : ''}"><i>${i === 6 ? '院' : i === 5 ? 'R' : i + 1}</i><span>${esc(titleOf(D, f, 1))}</span></button>`; }).join('') + (ui.at === 'live' ? '' : `<button id="l-all" data-do="go" data-v="all" aria-pressed="${ui.at === 'all'}" aria-label="看整棟"><i>全</i><span>整棟</span></button>`);

// 每一站最下面：回上一站、先去別的分頁、接著下一站
export function onward(D, ui) {
  const i = STATIONS.findIndex((s) => s.id === ui.at), a = STATIONS[i - 1], b = STATIONS[i + 1], l = tabsOf(D, ui.at), t = l[l.findIndex(([id]) => id === tabNow(D, ui)) + 1];
  return `<div class="next">${a ? btn(`to-${a.id}`, 'go', a.id, zh`回${a.n}`) : ''}${t ? btn(`tab-to-${t[0]}`, 'tab', t[0], { 擺東西: '去擺東西', 水: '看用水' }[t[1]] || `看${t[1]}`) : ''}${b ? btn(`to-${b.id}`, 'step', b.id, zh`接著${b.n}`, true) : ''}</div>`;
}
const SAY = { all: '拖曳旋轉，點一層樓進去設計', land: '點地圖換地點，旁邊會跟著變', util: '拖曳旋轉，看管子怎麼走' };
export function hint(D, ui) {
  if (ui.at === 'live') return ui.day.follow ? '點小人會說話' : '點一層樓，看在那裡做什麼'; if (ui.at === 'cost') return ui.show ? '拖曳可以繞著工地看' : ui.bill ? '算好了，可以轉一圈慢慢看' : '拖曳旋轉，再看它一眼'; if (SAY[ui.at]) return SAY[ui.at]; const t = tabNow(D, ui);
  return ui.at === 6 && t !== 'items' ? (t === 'ground' ? '點一塊地來換，點外面回到整棟' : '拖曳旋轉看看院子，點外面回到整棟') : t === 'items' ? `拖曳${ui.at === 6 ? '東西' : '家具'}移動，拖曳空白處旋轉` : t === 'server' ? '點機櫃可以換內容，拖曳就能移動' : ui.at === 5 ? '點外面回到整棟' : t === 'skin' ? '點房間換地板和牆，點外面回到整棟' : '點房間來改，點外面回到整棟';
}
export const rackCount = (D, f) => D.items[f].filter((i) => kin(i.t) === 'rack').length, itemsLeft = (D) => FLOOR_LIST.filter((f) => !D.items[f].length).length;
