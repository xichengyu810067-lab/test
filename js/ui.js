// 面板共用的小零件：數字怎麼寫、按鈕怎麼排。這裡不碰設計資料。
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const n0 = (v) => Math.round(v).toLocaleString('en-US'), n1 = (v) => (Math.round(v * 10) / 10).toLocaleString('en-US');
export const tie = (s) => s.replace(/(\d) (?=[萬億坪年個台樓噸倍元筆層成月日戶度次條公平吋小天步趟杯秒分櫃件間片張組套扇支千瓦])/g, '$1\u00a0').replace(/(年|約|共|要|存|剩|差|第|到|加|有) (?=\d)/g, '$1\u00a0').replace(/還差/g, '還\u2060差'); // 數字和單位不拆到兩行，「還差」也不拆
export const wan = (v) => { const a = Math.abs(v); if (a >= 9995) return `${(v / 10000).toFixed(2)} 億`; if (a >= 1000) return `${n0(Math.round(v / 10) * 10)} 萬`; return `${a >= 20 ? n0(v) : n1(v)} 萬`; };
export const grand = (v) => { if (Math.abs(v) < 9995) return wan(v); const r = Math.round(v / 10) * 10, a = Math.floor(r / 10000), b = r % 10000; return `${a} 億${b ? ` ${n0(b)} 萬` : ''}`; }; // 上億的時候寫全：1 億 2,860 萬
const off = (no) => (no ? ' disabled' : ''), tag = (label) => (label ? ` aria-label="${label}"` : '');

export const btn = (id, act, v, text, go = false, more = '') => `<button class="btn${go ? ' go' : ''}" id="${id}" data-do="${act}" data-v="${v}"${more}>${text}</button>`;
export const row = (...l) => { const s = l.flat().filter(Boolean).join(''); return s ? `<div class="row">${s}</div>` : ''; };
export const sec = (h, body, note = '', cls = '') => `<section${cls ? ` class="${cls}"` : ''}><h3>${h}</h3>${note ? `<p class="soft">${note}</p>` : ''}${body}</section>`;
export const seg = (id, act, list, now, label = '', cls = '') => `<div class="seg${cls ? ` ${cls}` : ''}" role="group"${tag(label)}>${list.map(([v, n]) => `<button id="${id}-${v}" data-do="${act}" data-v="${v}" aria-pressed="${String(v) === String(now)}">${n}</button>`).join('')}</div>`;
export const few = (id, act, list, now, label = '', cls = '') => `<div class="pick small${cls ? ` ${cls}` : ''}" role="group"${tag(label)}>${list.map(([v, n, s]) => `<button id="${id}-${v}" data-do="${act}" data-v="${v}" aria-pressed="${String(v) === String(now)}">${n}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`; // 選項字比較長的時候用
export const opt = (group, path, v, on, name, text, em = '', extra = '') => `<label for="${group}-${v}"><input type="radio" name="${group}" id="${group}-${v}" data-set="${path}" value="${v}"${on ? ' checked' : ''}><b>${name}</b>${em ? `<em>${em}</em>` : ''}<small>${text}</small>${extra}</label>`;
export const notes = (list) => `<ul class="notes">${list.map(([ok, t]) => `<li class="${ok ? 'ok' : 'tip'}">${t}</li>`).join('')}</ul>`;
const mv = (id, act, v, sign, label, no) => `<button id="${id}" data-do="${act}" data-v="${v}" aria-label="${label}"${off(no)}>${sign}</button>`;
// 一列加減：名字、說明、−、現在幾個、＋。減到零也留著，連按的時候才不會按到別列
export const stepper = (key, [less, more], v, n, name, { note = '', unit = '個', min = 0, full = false } = {}) => `<li role="group" aria-label="${name}"><span><b>${name}</b>${note ? `<small>${note}</small>` : ''}</span><span class="mv">${mv(`drop-${key}`, less, v, '−', `少一${unit}${name}`, n <= min)}<output aria-label="${name} ${n} ${unit}">${n}</output>${mv(`add-${key}`, more, v, '＋', `多一${unit}${name}`, full)}</span></li>`;
export const counts = (rows, label = '') => `<ul class="count"${tag(label)}>${rows.join('')}</ul>`;

const ARROW = { undo: 'M7 5 3 9l4 4M3 9h9a5 5 0 0 1 0 10H8', redo: 'M15 5l4 4-4 4M19 9h-9a5 5 0 0 0 0 10h4' };
const turn = (id, name, on) => `<button id="${id}" data-do="${id}" aria-label="${name}" title="${name}"${off(!on)}><svg viewBox="0 0 22 22" aria-hidden="true"><path d="${ARROW[id]}"/></svg></button>`;
// 每一站最上面：標題，右邊固定放復原和重做
export const head = (ui, h, lead = '') => `<header class="head"><h2 tabindex="-1">${h}</h2><span class="turns" role="group" aria-label="改錯了">${turn('undo', '復原', ui.undo)}${turn('redo', '重做', ui.redo)}</span>${lead ? `<p class="lead">${lead}</p>` : ''}</header>`;
