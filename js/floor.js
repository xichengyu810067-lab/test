// 1F 到 5F 那幾站：隔間、地板和牆、家具、機房四頁。
import { planTab } from './editor.js';
import { skinTab } from './dress.js';
import { itemsTab } from './items.js';
import { serverTab } from './server.js';
import { emptyFloor } from './replan.js';
import { LEVEL, keyOf, titleOf, tabNow, tabBar, onward } from './stations.js';
import { esc, head } from './ui.js';

const LEAD = { skin: ['點一間，或直接整層一起換。', '挑好會馬上換上去。'], items: ['在圖上拖曳就能搬，靠近牆會自動貼齊。', '在圖上拖曳就能搬，靠近牆會自動貼齊。'], server: ['要幾櫃就放幾櫃，每一櫃裝什麼分開選。', '要幾櫃就放幾櫃，每一櫃裝什麼分開選。'] };
export function floorPanel(D, C, ui) {
  const tab = tabNow(D, ui), f = keyOf(D, ui.at), bare = emptyFloor(D, f), lead = tab === 'room' ? (bare ? '這層還空著。點一塊開始隔，或挑一種現成的。' : '點一間就能改，拉圓點可以移牆。') : LEAD[tab][ui.room ? 1 : 0];
  return `${head(ui, `${LEVEL[ui.at]} ${esc(titleOf(D, f))}`, lead)}${tabBar(D, ui)}${{ room: planTab, skin: skinTab, items: itemsTab, server: serverTab }[tab](D, C, ui, f)}${onward(D, ui)}`;
}
