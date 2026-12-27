// 地板和牆的花樣：全部用畫布畫，左右上下都接得起來。這裡不碰 3D，面板上的小色塊也用同一份。
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
// 調亮調暗：先換成線性光再乘，跟 3D 裡算的一樣
export function tint(hex, k) { const n = parseInt(hex.slice(1), 16); return `#${[16, 8, 0].map((b) => { const c = ((n >> b) & 255) / 255, v = Math.min(1, (c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4) * k); return Math.round((v < 0.0031308 ? v * 12.92 : 1.055 * v ** 0.41666 - 0.055) * 255).toString(16).padStart(2, '0'); }).join('')}`; }
const TAU = Math.PI * 2;
// 超出邊界的部分從另一邊接回來
const wrap = (n, x, y, r, f) => { for (const a of x < r ? [0, n] : x > n - r ? [0, -n] : [0]) for (const b of y < r ? [0, n] : y > n - r ? [0, -n] : [0]) f(x + a, y + b); };
const grain = (g, x, y, w, h, r, k, down) => { g.globalAlpha = 0.07; g.fillStyle = '#000'; for (let j = 0; j < k; j++) if (down) g.fillRect(x + r() * w, y, 1, h); else g.fillRect(x, y + r() * h, w, 1); g.globalAlpha = 1; };

export const PAINT = {
  wood(g, n, col, r) {
    const rows = 8, h = n / rows;
    for (let i = 0; i < rows; i++) {
      let x = -r() * n * 0.6;
      while (x < n) {
        const len = n * (0.55 + r() * 0.5), k = 0.86 + r() * 0.24;
        g.fillStyle = tint(col, k); g.fillRect(x, i * h, len, h);
        g.globalAlpha = 0.07; g.fillStyle = '#000';
        for (let j = 0; j < 7; j++) g.fillRect(x, i * h + r() * h, len, 1);
        g.globalAlpha = 0.28; g.fillRect(x, i * h, 1.5, h); g.fillRect(x, i * h, len, 1.5); g.globalAlpha = 1;
        x += len;
      }
    }
  },
  tile(g, n, col, r) {
    const k = 4, s = n / k;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { g.fillStyle = tint(col, 0.95 + r() * 0.09); g.fillRect(i * s, j * s, s, s); }
    g.globalAlpha = 0.22; g.fillStyle = '#000';
    for (let i = 0; i < k; i++) { g.fillRect(i * s, 0, 2, n); g.fillRect(0, i * s, n, 2); }
    g.globalAlpha = 1;
  },
  mosaic(g, n, col, r) {
    const k = 16, s = n / k;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { g.fillStyle = tint(col, 0.78 + r() * 0.4); g.fillRect(i * s, j * s, s, s); }
    g.globalAlpha = 0.5; g.fillStyle = '#e9fbf8';
    for (let i = 0; i < k; i++) { g.fillRect(i * s, 0, 1.6, n); g.fillRect(0, i * s, n, 1.6); }
    g.globalAlpha = 1;
  },
  noise(g, n, col, r) {
    g.fillStyle = tint(col, 1); g.fillRect(0, 0, n, n);
    for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.05 + r() * 0.06; g.fillStyle = r() > 0.5 ? '#fff' : '#000'; const s = 1 + r() * 3; g.fillRect(r() * n, r() * n, s, s); }
    g.globalAlpha = 1;
  },
  deck(g, n, col, r) {
    const rows = 12, h = n / rows;
    for (let i = 0; i < rows; i++) { g.fillStyle = tint(col, 0.88 + r() * 0.2); g.fillRect(0, i * h, n, h); g.globalAlpha = 0.5; g.fillStyle = '#1c130c'; g.fillRect(0, i * h, n, 2.5); g.globalAlpha = 1; }
  },
  // 人字拼：長寬 4 比 1 的木片，橫的直的互相咬住，每 8 片寬重複一次
  herring(g, n, col, r) {
    const w = n / 8, L = w * 4, shade = Array.from({ length: 16 }, () => 0.82 + r() * 0.34), seed = Array.from({ length: 16 }, () => r() * 1e6);
    for (let b = -2; b <= 3; b++) for (let a = -10; a <= 18; a++) for (const up of [0, 1]) {
      const x = a * w + b * L, y = a * w - b * L + up * w, W = up ? w : L, H = up ? L : w; if (x > n || y > n || x + W < 0 || y + H < 0) continue;
      const i = (((a - 4 * b) % 8) + 8) % 8 + up * 8, q = rng(seed[i]); g.fillStyle = tint(col, shade[i]); g.fillRect(x, y, W, H); grain(g, x, y, W, H, q, 7, up); g.globalAlpha = 0.34; g.fillStyle = '#000'; g.fillRect(x, y, W, 1.6); g.fillRect(x, y, 1.6, H); g.globalAlpha = 1;
    }
  },
  tatami(g, n, col, r) {
    const w = n / 2; for (const i of [0, 1]) { g.fillStyle = tint(col, i ? 1.03 : 0.94); g.fillRect(i * w, 0, w, n); }
    for (let y = 0; y < n; y += 3) { g.globalAlpha = 0.05 + r() * 0.08; g.fillStyle = '#4c4a20'; g.fillRect(0, y, n, 1); } g.globalAlpha = 0.1; for (let x = 0; x < n; x += 26) g.fillRect(x, 0, 1, n); g.globalAlpha = 1;
    g.fillStyle = '#33463c'; for (const i of [0, 1]) { g.fillRect(i * w, 0, 10, n); g.fillRect((i + 1) * w - 10, 0, 10, n); } g.fillStyle = '#1e2a24'; g.fillRect(0, 0, n, 2); for (const i of [0, 1]) g.fillRect(i * w - 1, 0, 2, n);
  },
  marble(g, n, col, r) {
    const k = 2, s = n / k, dark = parseInt(col.slice(1, 3), 16) < 110;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
      g.save(); g.beginPath(); g.rect(i * s, j * s, s, s); g.clip(); g.fillStyle = tint(col, 0.97 + r() * 0.06); g.fillRect(i * s, j * s, s, s); g.translate((i + 0.5) * s, (j + 0.5) * s); g.rotate((Math.floor(r() * 4) * Math.PI) / 2 + 0.5); g.strokeStyle = dark ? '#d8d2c4' : '#8c9296';
      for (let v = 0; v < 7; v++) { const y = (r() - 0.5) * s * 1.5; g.globalAlpha = 0.1 + r() * (dark ? 0.35 : 0.3); g.lineWidth = 0.6 + r() * r() * 5; g.beginPath(); g.moveTo(-s, y); let q = y; for (let x = -s; x < s; x += s / 5) { q += (r() - 0.5) * s * 0.22; g.quadraticCurveTo(x + s / 10, q + (r() - 0.5) * 26, x + s / 5, q); } g.stroke(); }
      g.restore();
    }
    g.globalAlpha = 0.3; g.fillStyle = dark ? '#000' : '#6d7274'; for (let i = 0; i < k; i++) { g.fillRect(i * s, 0, 1.6, n); g.fillRect(0, i * s, n, 1.6); } g.globalAlpha = 1;
  },
  // 磨石子：小石頭撒滿，中間嵌一條銅線
  terrazzo(g, n, col, r) {
    g.fillStyle = col; g.fillRect(0, 0, n, n); const chips = parseInt(col.slice(1, 3), 16) < 110 ? ['#dfe6dc', '#a9bdae', '#e8d9b4', '#1f2f29', '#c98f6a', '#7d9a8c'] : ['#8f8a82', '#c4866a', '#5f6f6c', '#f8f6f0', '#d9b877', '#a7aea9', '#46504f'];
    for (let i = 0; i < 1150; i++) { const x = r() * n, y = r() * n, s = 1.5 + r() * r() * 11, a = r() * TAU, c = chips[Math.floor(r() * chips.length)], k = 4 + Math.floor(r() * 3), e = Array.from({ length: k }, () => 0.6 + r() * 0.6); g.fillStyle = c; g.globalAlpha = 0.55 + r() * 0.45; wrap(n, x, y, 14, (u, v) => { g.beginPath(); e.forEach((m, j) => { const t = a + (j / k) * TAU; g.lineTo(u + Math.cos(t) * s * m, v + Math.sin(t) * s * m * 0.75); }); g.fill(); }); }
    g.globalAlpha = 1; g.fillStyle = '#b48a45'; g.fillRect(0, 0, n, 3); g.fillRect(0, 0, 3, n);
  },
  check(g, n, col, r) {
    const [a, b = '#f4f1ea'] = col.split(','), k = 4, s = n / k; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { g.fillStyle = tint((i + j) % 2 ? a : b, 0.94 + r() * 0.1); g.fillRect(i * s, j * s, s, s); }
    g.globalAlpha = 0.25; g.fillStyle = '#000'; for (let i = 0; i < k; i++) { g.fillRect(i * s, 0, 1.6, n); g.fillRect(0, i * s, n, 1.6); } g.globalAlpha = 1;
  },
  hex(g, n, col, r) {
    const [a, b = '#6f8f8a'] = col.split(','), cols = 7, w = n / cols, h = n / 8, s = (h / 1.5) * 0.965, hexa = (x, y) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + (Math.sin((i * TAU) / 6) * w * 0.965) / Math.sqrt(3), y + Math.cos((i * TAU) / 6) * s); g.fill(); };
    g.fillStyle = '#a9b0ac'; g.fillRect(0, 0, n, n); for (let j = 0; j < 8; j++) for (let i = 0; i < cols; i++) { const x = (i + (j % 2) * 0.5) * w, y = j * h; g.fillStyle = tint(r() < 0.13 ? b : a, 0.93 + r() * 0.12); for (const u of [0, n]) for (const v of [0, n]) hexa(x + u - (u && x < w ? 0 : 0), y + v); g.globalAlpha = 1; }
  },
  // 復古花磚：四塊拼成一朵
  flower(g, n, col, r) {
    const [a, b = '#efe4cd', c = '#c8683f'] = col.split(','), k = 4, s = n / k;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
      g.save(); g.translate((i + 0.5) * s, (j + 0.5) * s); g.beginPath(); g.rect(-s / 2, -s / 2, s, s); g.clip(); g.fillStyle = tint(b, 0.95 + r() * 0.08); g.fillRect(-s / 2, -s / 2, s, s);
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.fillStyle = a; g.beginPath(); g.arc((x * s) / 2, (y * s) / 2, s * 0.36, 0, TAU); g.fill(); g.fillStyle = b; g.beginPath(); g.arc((x * s) / 2, (y * s) / 2, s * 0.25, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc((x * s) / 2, (y * s) / 2, s * 0.14, 0, TAU); g.fill(); }
      for (let p = 0; p < 8; p++) { g.save(); g.rotate((p * TAU) / 8); g.fillStyle = p % 2 ? c : a; g.beginPath(); g.ellipse(0, -s * 0.17, s * 0.055, s * (p % 2 ? 0.11 : 0.15), 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = b; g.beginPath(); g.arc(0, 0, s * 0.05, 0, TAU); g.fill();
      g.globalAlpha = 0.28; g.fillStyle = '#000'; g.fillRect(-s / 2, -s / 2, s, 1.4); g.fillRect(-s / 2, -s / 2, 1.4, s); g.restore();
    }
  },
  pile(g, n, col, r) { g.fillStyle = col; g.fillRect(0, 0, n, n); for (let i = 0; i < 15000; i++) { g.globalAlpha = 0.1 + r() * 0.14; g.fillStyle = r() > 0.5 ? '#fff' : '#000'; g.fillRect(r() * n, r() * n, 1.5, 3 + r() * 3); } g.globalAlpha = 1; },
  grass(g, n, col, r) { g.fillStyle = tint(col, 0.62); g.fillRect(0, 0, n, n); g.lineWidth = 1.7; for (let i = 0; i < 6500; i++) { const x = r() * n, y = r() * n, a = (r() - 0.5) * 1.3, l = 7 + r() * 10; g.strokeStyle = tint(col, 0.7 + r() * 0.75); wrap(n, x, y, 18, (u, v) => { g.beginPath(); g.moveTo(u, v); g.lineTo(u + Math.sin(a) * l, v - Math.cos(a) * l); g.stroke(); }); } },
  // 地板是岩漿：一塊一塊的黑殼，縫裡發光
  lava(g, n, col, r) {
    const pts = Array.from({ length: 34 }, () => [r() * n, r() * n, 0.75 + r() * 0.5]), S = 4, m = n / S, im = g.createImageData(m, m), q = [16, 8, 0].map((b) => (parseInt(col.slice(1), 16) >> b) & 255), far = (a, b) => { const d = Math.abs(a - b); return Math.min(d, n - d); };
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let a = 1e9, b = 1e9; const X = x * S + Math.sin((y * S * TAU * 3) / n) * 7, Y = y * S + Math.sin((x * S * TAU * 4) / n) * 6; for (const p of pts) { const d = Math.hypot(far(X, p[0]), far(Y, p[1])) / p[2]; if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = Math.min(1, (b - a) / 15), k = 1 - e, i = (y * m + x) * 4; im.data[i] = 38 + (q[0] - 38) * k + 60 * k ** 6; im.data[i + 1] = 28 + (q[1] - 28) * k + 130 * k ** 5; im.data[i + 2] = 26 + (q[2] - 26) * k * 0.8 + 60 * k ** 8; im.data[i + 3] = 255; }
    const c = document.createElement('canvas'); c.width = c.height = m; c.getContext('2d').putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, n, n);
  },
  // ---- 院子的地 ----
  // 圓圓的石頭一顆一顆鋪滿：先畫影子，再畫石頭，左上角亮一點
  pebble(g, n, col, r) {
    g.fillStyle = tint(col, 0.42); g.fillRect(0, 0, n, n); const k = 17, w = n / k;
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) { const X = (x + 0.5 + (y % 2) * 0.5 + (r() - 0.5) * 0.34) * w, Y = (y + 0.5 + (r() - 0.5) * 0.34) * w, a = w * (0.42 + r() * 0.16), b = a * (0.68 + r() * 0.3), t = r() * TAU, c = tint(col, 0.66 + r() * 0.62); wrap(n, X, Y, w, (u, v) => { g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.ellipse(u + 2, v + 3, a, b, t, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.ellipse(u, v, a, b, t, 0, TAU); g.fill(); g.globalAlpha = 0.22; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(u - a * 0.22, v - b * 0.28, a * 0.5, b * 0.4, t, 0, TAU); g.fill(); g.globalAlpha = 1; }); }
  },
  gravel(g, n, col, r) { g.fillStyle = tint(col, 0.6); g.fillRect(0, 0, n, n); for (let i = 0; i < 5200; i++) { const x = r() * n, y = r() * n, s = 3 + r() * 5.5, a = r() * TAU, c = tint(col, 0.62 + r() * 0.75); wrap(n, x, y, 10, (u, v) => { g.fillStyle = c; g.beginPath(); for (let j = 0; j < 5; j++) { const t = a + (j / 5) * TAU, q = s * (j % 2 ? 0.72 : 1); g.lineTo(u + Math.cos(t) * q, v + Math.sin(t) * q); } g.fill(); }); } },
  // 沙灘：細細的顆粒，加上風吹出來的波紋
  sand(g, n, col, r) {
    g.fillStyle = col; g.fillRect(0, 0, n, n); g.lineWidth = 5; for (let i = 0; i < 14; i++) { const y = ((i + 0.5) / 14) * n, p = r() * TAU; for (const [o, c, k] of [[0, '#000', 0.05], [6, '#fff', 0.14]]) { g.globalAlpha = k; g.strokeStyle = c; wrap(n, n / 2, y, 30, (u, v) => { if (u !== n / 2) return; g.beginPath(); for (let x = -8; x <= n + 8; x += 8) g.lineTo(x, v + o + Math.sin((x / n) * TAU * 2 + p) * 9 + Math.sin((x / n) * TAU * 3 + p * 2) * 4); g.stroke(); }); } }
    for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.06 + r() * 0.12; g.fillStyle = r() > 0.5 ? '#fff' : '#7a5a2c'; g.fillRect(r() * n, r() * n, 1.6, 1.6); } g.globalAlpha = 1;
  },
  // 植草磚：一格一格的水泥，洞裡長草
  grid(g, n, col, r) {
    const k = 4, w = n / k; g.fillStyle = '#6f9c50'; g.fillRect(0, 0, n, n); g.lineWidth = 1.7; for (let i = 0; i < 3000; i++) { const x = r() * n, y = r() * n, a = (r() - 0.5) * 1.3, l = 6 + r() * 8; g.strokeStyle = tint('#7ba75c', 0.7 + r() * 0.7); wrap(n, x, y, 16, (u, v) => { g.beginPath(); g.moveTo(u, v); g.lineTo(u + Math.sin(a) * l, v - Math.cos(a) * l); g.stroke(); }); }
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) { g.fillStyle = tint(col, 0.92 + r() * 0.12); g.beginPath(); g.rect(x * w, y * w, w, w); for (const [a, b] of [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]]) { g.moveTo((x + a) * w + w * 0.16, (y + b) * w); g.arc((x + a) * w, (y + b) * w, w * 0.16, 0, TAU, true); } g.fill(); g.globalAlpha = 0.3; g.fillStyle = '#000'; g.fillRect(x * w, y * w, w, 2); g.fillRect(x * w, y * w, 2, w); g.globalAlpha = 1; }
  },
  // 枯山水：耙子拉出來的一條一條，中間繞著石頭轉一圈
  zen(g, n, col, r) {
    g.fillStyle = col; g.fillRect(0, 0, n, n); const k = 26, w = n / k; for (let i = 0; i < k; i++) { g.globalAlpha = 0.2; g.fillStyle = '#5d5748'; g.fillRect(0, i * w, n, w * 0.3); g.globalAlpha = 0.5; g.fillStyle = '#fff'; g.fillRect(0, i * w + w * 0.3, n, w * 0.22); } const c = n * 0.5;
    g.globalAlpha = 1; g.fillStyle = col; g.beginPath(); g.arc(c, c, n * 0.27, 0, TAU); g.fill(); for (let i = 1; i <= 7; i++) { const q = i * w; g.lineWidth = w * 0.3; g.globalAlpha = 0.2; g.strokeStyle = '#5d5748'; g.beginPath(); g.arc(c, c, q, 0, TAU); g.stroke(); g.lineWidth = w * 0.22; g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.beginPath(); g.arc(c, c, q + w * 0.27, 0, TAU); g.stroke(); }
    for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.05 + r() * 0.07; g.fillStyle = r() > 0.5 ? '#fff' : '#6b6250'; g.fillRect(r() * n, r() * n, 2, 2); } g.globalAlpha = 1;
  },
  // ---- 牆 ----
  brick(g, n, col, r) {
    const cols = 4, rows = 12, w = n / cols, h = n / rows, j = 4; g.fillStyle = parseInt(col.slice(1, 3), 16) > 200 ? '#cfc8bb' : parseInt(col.slice(1, 3), 16) < 90 ? '#24292b' : '#cbbfae'; g.fillRect(0, 0, n, n);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const X = (x + (y % 2) * 0.5) * w, k = 0.78 + r() * 0.42; for (const u of [0, -n]) { g.fillStyle = tint(col, k); g.fillRect(X + u + j / 2, y * h + j / 2, w - j, h - j); g.globalAlpha = 0.12; g.fillStyle = '#000'; g.fillRect(X + u + j / 2, (y + 1) * h - j / 2 - 4, w - j, 4); g.globalAlpha = 1; } }
    for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.05 + r() * 0.07; g.fillStyle = r() > 0.5 ? '#fff' : '#000'; g.fillRect(r() * n, r() * n, 2, 2); } g.globalAlpha = 1;
  },
  // 二丁掛：台灣透天最常見的長條磚
  ding(g, n, col, r) { const cols = 4, rows = 15, w = n / cols, h = n / rows; g.fillStyle = tint(col, 0.6); g.fillRect(0, 0, n, n); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { g.fillStyle = tint(col, 0.84 + r() * 0.34); g.fillRect(x * w + 2, y * h + 2, w - 4, h - 4); g.globalAlpha = 0.16; g.fillStyle = '#fff'; g.fillRect(x * w + 2, y * h + 2, w - 4, 3); g.globalAlpha = 1; } },
  conc(g, n, col, r) {
    g.fillStyle = col; g.fillRect(0, 0, n, n); for (let i = 0; i < 30; i++) { const x = r() * n, y = r() * n, s = 70 + r() * 110; wrap(n, x, y, s, (u, v) => { const q = g.createRadialGradient(u, v, 0, u, v, s); q.addColorStop(0, i % 2 ? '#ffffff12' : '#0000000d'); q.addColorStop(1, i % 2 ? '#ffffff00' : '#00000000'); g.fillStyle = q; g.fillRect(u - s, v - s, s * 2, s * 2); }); }
    for (let i = 0; i < 3500; i++) { g.globalAlpha = 0.04 + r() * 0.05; g.fillStyle = r() > 0.5 ? '#fff' : '#000'; g.fillRect(r() * n, r() * n, 2, 2); } g.globalAlpha = 0.34; g.fillStyle = '#1d2425'; g.fillRect(0, 0, n, 2); g.fillRect(0, n / 2, n, 2); g.fillRect(0, 0, 2, n);
    for (const x of [1 / 6, 0.5, 5 / 6]) for (const y of [1 / 8, 3 / 8, 5 / 8, 7 / 8]) { g.globalAlpha = 0.5; g.fillStyle = '#2d3536'; g.beginPath(); g.arc(x * n, y * n, 5, 0, TAU); g.fill(); g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.beginPath(); g.arc(x * n, y * n + 1.6, 5, 0.3, Math.PI - 0.3); g.fill(); } g.globalAlpha = 1;
  },
  plank(g, n, col, r) { const k = 8, w = n / k; for (let i = 0; i < k; i++) { g.fillStyle = tint(col, 0.84 + r() * 0.3); g.fillRect(i * w, 0, w, n); grain(g, i * w, 0, w, n, r, 9, 1); g.globalAlpha = 0.45; g.fillStyle = '#000'; g.fillRect(i * w, 0, 3, n); g.globalAlpha = 0.14; g.fillStyle = '#fff'; g.fillRect(i * w + 3, 0, 2, n); g.globalAlpha = 1; } },
  rock(g, n, col, r) { const k = 6, h = n / k; for (let y = 0; y < k; y++) { let x = -r() * n * 0.3; const x0 = x; while (x < n + x0) { let w = n * (0.16 + r() * 0.24); if (x + w > n + x0 - n * 0.1) w = n + x0 - x; const c = tint(col, 0.78 + r() * 0.4); for (const u of [0, n]) { g.fillStyle = c; g.fillRect(x + u, y * h, w, h); g.globalAlpha = 0.4; g.fillStyle = '#221c14'; g.fillRect(x + u, y * h, 2, h); g.fillRect(x + u, y * h, w, 2); g.globalAlpha = 1; } x += w; } } for (let i = 0; i < 4200; i++) { g.globalAlpha = 0.05 + r() * 0.08; g.fillStyle = r() > 0.5 ? '#fff' : '#000'; g.fillRect(r() * n, r() * n, 1 + r() * 4, 2); } g.globalAlpha = 1; },
  subway(g, n, col, r) { const cols = 3, rows = 6, w = n / cols, h = n / rows; g.fillStyle = parseInt(col.slice(1, 3), 16) > 160 ? '#a3ada8' : '#e6ebe4'; g.fillRect(0, 0, n, n); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const c = tint(col, 0.9 + r() * 0.18); for (const u of [0, -n]) { const X = (x + (y % 2) * 0.5) * w + u; g.fillStyle = c; g.fillRect(X + 3, y * h + 3, w - 6, h - 6); g.globalAlpha = 0.24; g.fillStyle = '#fff'; g.fillRect(X + 9, y * h + 8, w - 18, 5); g.globalAlpha = 1; } } },
  // 魚鱗磚：一排蓋一排
  scale(g, n, col, r) { const k = 6, w = n / k, h = n / 12; for (let y = 13; y >= -1; y--) for (let x = -1; x <= k; x++) { const row = ((y % 12) + 12) % 12, q = rng(row * 131 + ((x + k) % k) * 17 + 7), X = (x + (row % 2) * 0.5 + 0.5) * w, Y = y * h; g.fillStyle = '#f1ece0'; g.beginPath(); g.arc(X, Y, w * 0.5, 0, TAU); g.fill(); g.fillStyle = tint(col, 0.76 + q() * 0.42); g.beginPath(); g.arc(X, Y, w * 0.47, 0, TAU); g.fill(); } },
  stripe(g, n, col) { const [a, b = '#f6f1e6'] = col.split(','), k = 4, w = n / k; for (let i = 0; i < k; i++) { g.fillStyle = b; g.fillRect(i * w, 0, w, n); g.fillStyle = a; g.fillRect(i * w, 0, w * 0.5, n); g.globalAlpha = 0.5; g.fillRect(i * w + w * 0.72, 0, 4, n); g.globalAlpha = 1; } },
  dot(g, n, col) { const [a, b = '#fbf3ea'] = col.split(','), k = 4, w = n / k; g.fillStyle = b; g.fillRect(0, 0, n, n); g.fillStyle = a; for (let y = 0; y <= k * 2; y++) for (let x = 0; x <= k; x++) { g.beginPath(); g.arc((x + (y % 2) * 0.5) * w, (y * w) / 2, w * 0.15, 0, TAU); g.fill(); } },
  star(g, n, col, r) {
    g.fillStyle = col; g.fillRect(0, 0, n, n); for (let i = 0; i < 26; i++) { const x = r() * n, y = r() * n, s = 50 + r() * 90; wrap(n, x, y, s, (u, v) => { const q = g.createRadialGradient(u, v, 0, u, v, s); q.addColorStop(0, i % 3 ? '#5b6fc026' : '#b083d626'); q.addColorStop(1, '#00000000'); g.fillStyle = q; g.fillRect(u - s, v - s, s * 2, s * 2); }); }
    for (let i = 0; i < 260; i++) { g.globalAlpha = 0.35 + r() * 0.6; g.fillStyle = r() > 0.7 ? '#ffe9b0' : '#ffffff'; const s = 0.8 + r() * r() * 3, x = r() * n, y = r() * n; wrap(n, x, y, 4, (u, v) => { g.beginPath(); g.arc(u, v, s, 0, TAU); g.fill(); }); }
    g.globalAlpha = 1; g.fillStyle = '#ffe28a'; for (let i = 0; i < 7; i++) { const x = r() * n, y = r() * n, s = 7 + r() * 9; wrap(n, x, y, 18, (u, v) => { g.beginPath(); for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU - Math.PI / 2, q = j % 2 ? s * 0.42 : s; g.lineTo(u + Math.cos(a) * q, v + Math.sin(a) * q); } g.fill(); }); }
  },
  jungle(g, n, col, r) { g.fillStyle = tint(col, 0.55); g.fillRect(0, 0, n, n); for (let i = 0; i < 190; i++) { const x = r() * n, y = r() * n, L = 34 + r() * 46, a = r() * TAU, c = tint(col, 0.7 + (i / 190) * 1.5 + r() * 0.3), pink = r() < 0.04; wrap(n, x, y, 82, (u, v) => { g.save(); g.translate(u, v); g.rotate(a); if (pink) { g.fillStyle = '#ef9a8d'; for (let k = 0; k < 5; k++) { g.rotate(TAU / 5); g.beginPath(); g.ellipse(0, -11, 6, 11, 0, 0, TAU); g.fill(); } } else { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.34, -L * 0.45, 0, -L); g.quadraticCurveTo(-L * 0.34, -L * 0.45, 0, 0); g.fill(); g.globalAlpha = 0.35; g.strokeStyle = tint(col, 0.5); g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L * 0.92); g.stroke(); } g.restore(); }); } },
};
// 一張圖是幾公尺
export const METRES = { wood: 1.6, tile: 2.4, mosaic: 0.8, noise: 2.5, deck: 1.7, herring: 1.0, tatami: 1.8, marble: 1.8, terrazzo: 1.25, check: 1.6, hex: 1.5, flower: 1.0, pile: 1.2, grass: 1.6, lava: 3, brick: 1.0, ding: 1.0, conc: 1.8, plank: 1.2, rock: 1.5, subway: 0.9, scale: 0.9, stripe: 0.96, dot: 1.1, star: 2.6, jungle: 2.1, pebble: 1.5, gravel: 1.6, sand: 2.6, grid: 1.6, zen: 3.2 };
export function drawOn(kind, color, n = 512) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); PAINT[kind](g, n, color, rng(kind.length * 977 + parseInt(String(color).replace('#', ''), 16))); return g; }
// 面板上的小色塊：取大約 80 公分見方的一角
export function chip(kind, color, size = 104) { const src = drawOn(kind, color).canvas, c = document.createElement('canvas'), k = Math.min(1, 0.85 / METRES[kind]) * 512; c.width = c.height = size; c.getContext('2d').drawImage(src, 0, 0, k, k, 0, 0, size, size); return c; }
