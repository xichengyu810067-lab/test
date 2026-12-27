// 一天的天色：幾點鐘，太陽在哪、多亮、天空什麼顏色。純計算，不碰畫面。
// sun 太陽或月光的強度、hemi 天空的散射光、env 環境反射、exp 曝光、k 夜晚的程度（0 白天、1 晚上，燈光跟著它亮）、a／b 天空上緣和下緣
const DAY = { sun: 3.1, sunC: '#fff3df', hemi: 0.95, hemiC: '#eafcff', gnd: '#d9c6a8', env: 0.42, exp: 0.98, k: 0, a: '#8fded6', b: '#8fded6' };
const NIGHT = { sun: 0.34, sunC: '#8fc7ff', hemi: 0.3, hemiC: '#4f93a8', gnd: '#123d44', env: 0.1, exp: 1.1, k: 1, a: '#06363e', b: '#06363e' };
const GREY = { sun: 0.45, sunC: '#c9d6da', hemi: 0.8, hemiC: '#bccbd0', gnd: '#7c7f7a', env: 0.22, exp: 0.95, k: 0.42, a: '#8da4a9', b: '#b3c0be' }, GLOOM = { ...NIGHT, sun: 0.2, a: '#12303a', b: '#2a434b' }; // 颱風天的白天和晚上
const KEYS = [ // [幾點, 和白天、晚上不一樣的地方]
  [0, { ...NIGHT, b: '#0a4750' }],
  [5.2, { ...NIGHT, b: '#0a4750' }],
  [6, { ...NIGHT, sun: 0.5, sunC: '#ffab86', hemi: 0.5, hemiC: '#a9b9cf', gnd: '#6d5f63', env: 0.2, exp: 1.06, k: 0.72, a: '#2c6478', b: '#f0a98c' }],
  [6.8, { ...DAY, sun: 2, sunC: '#ffcf9d', hemi: 0.8, hemiC: '#ffeede', env: 0.34, exp: 1, k: 0.18, a: '#86cfd6', b: '#fbdcb6' }],
  [8.2, { ...DAY, sunC: '#ffeccd', a: '#8fdcd9', b: '#d3f1e6' }],
  [10, DAY], [14.5, DAY],
  [16.4, { ...DAY, sun: 2.9, sunC: '#ffdca4', a: '#8dd3cf', b: '#f8e2b4' }],
  [17.4, { ...DAY, sun: 2.3, sunC: '#ffb06a', hemi: 0.8, hemiC: '#ffe3c8', env: 0.34, exp: 1, k: 0.22, a: '#79b6bd', b: '#ffbd85' }],
  [18.1, { ...NIGHT, sun: 0.9, sunC: '#ff8a5a', hemi: 0.5, hemiC: '#b39db4', gnd: '#6f5552', env: 0.22, exp: 1.06, k: 0.7, a: '#2f5f78', b: '#f08a72' }],
  [18.9, { ...NIGHT, k: 0.95, a: '#0d3f50', b: '#44506e' }],
  [20, { ...NIGHT, b: '#0a4750' }], [24, { ...NIGHT, b: '#0a4750' }],
];
export const day = (k) => mix(DAY, NIGHT, k); // 其他步驟用的：白天到晚上之間的一格

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), str = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
export function mix(p, q, t) { const o = {}; for (const n in p) o[n] = typeof p[n] === 'number' ? p[n] + (q[n] - p[n]) * t : p[n] === q[n] ? p[n] : str(hex(p[n]).map((v, i) => v + (hex(q[n])[i] - v) * t)); return o; }

export function skyAt(h, storm = false) {
  h = ((h % 24) + 24) % 24; let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] <= h) i++; const [h0, p] = KEYS[i - 1], [h1, q] = KEYS[i], t = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
  const v = mix(p, q, t * t * (3 - 2 * t)); v.sun *= Math.min(1, Math.min(Math.abs(h - 18.5), Math.abs(h - 5.6)) / 0.3); const g = storm && { ...mix(GREY, GLOOM, v.k), k: Math.max(v.k, GREY.k) }; return { ...(!storm ? v : storm < 1 ? mix(v, g, storm) : g), ...sunAt(h) }; // storm 也可以是零點幾：颱風眼，天會亮一點。 // 太陽換成月亮的那一刻先暗一下，影子才不會跳
}
// 太陽從臨街那側升起、往左後方落下，光一直照得進剖開的那一面。日落以後換成固定的月光
function sunAt(h) { if (h < 5.6 || h > 18.5) return { az: -128, el: 47 }; return { az: -128 + (h - 12) * 6.2, el: Math.max(5, 58 * Math.sin((Math.PI * (h - 5.6)) / 12.9)) }; }
export const nightAt = (h) => skyAt(h).k > 0.45;
