/* The Art of Creating — Affirmation Edition. Vanilla JS, без залежностей. */
'use strict';
(() => { /* усе всередині функції: файл можна безпечно завантажити повторно */
if (window.KAVIA_LOG && window.KAVIA_LOG.ready) return;

/* ═══════════ 1. ФАРБА: процедурні мазки ═══════════ */
const Paint = (() => {
  const TAU = Math.PI * 2;
  const rng = seed => { let a = (seed * 2654435761) >>> 0; return () => {
    a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
  const toHex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const lerp = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
  const shade = (c, k) => k >= 0 ? lerp(c, [255, 252, 246], k) : lerp(c, [30, 4, 14], -k);
  const lum = h => { const c = hex(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

  /* шлях за кривиною: [[довжина, кривина], …] */
  function path(x, y, h, segs, step = 9) {
    const p = [[x, y, h]];
    for (const [len, k] of segs) { const n = Math.max(2, Math.ceil(len / step)), d = len / n;
      for (let i = 0; i < n; i++) { h += k * d; x += Math.cos(h) * d; y += Math.sin(h) * d; p.push([x, y, h]); } }
    return p;
  }
  /* шлях за точками користувача */
  function track(pts) { return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return [p[0], p[1], Math.atan2(b[1] - a[1], b[0] - a[0])]; }); }

  /* один мазок: підкладка + щетинки + рельєфний край */
  function stroke(ctx, pts, w, cols, seed, o = {}) {
    const r = rng(seed), t = o.t === undefined ? 1 : o.t, rgb = cols.map(c => typeof c === 'string' ? hex(c) : c);
    const end = Math.max(2, Math.round(pts.length * t)); pts = pts.slice(0, end);
    const n = Math.max(7, Math.round(w / (o.fine || 4.4))), dry = o.dry || 0, rag = o.rag || 0;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = o.cap || 'butt';
    if (!dry) { ctx.strokeStyle = css(rgb[Math.floor(rgb.length / 2)]); ctx.lineWidth = w * .95; ctx.beginPath();
      (rag ? pts.slice(rag, -rag) : pts).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n - .5, q = Math.min(.999, Math.max(0, u + .5 + (r() - .5) * .34)) * (rgb.length - 1), k = Math.floor(q);
      const c = shade(lerp(rgb[k], rgb[Math.min(k + 1, rgb.length - 1)], q - k), (r() - .5) * .3);
      const arch = rag * (u * u * 2.6), a = Math.floor(rag ? arch + r() * rag * .8 : r() * 3), b = Math.max(a + 2, pts.length - Math.floor(rag ? arch + r() * rag * 1.1 : r() * 4 * (t < 1 ? .4 : 1)));
      const lw = w / n * (.9 + r() * 1.5), al = dry && r() < dry ? .12 : .5 + r() * .5;
      ctx.strokeStyle = css(c); ctx.globalAlpha = al; ctx.lineWidth = lw; ctx.beginPath();
      for (let j = a; j < b && j < pts.length; j++) { const p = pts[j], d = u * w, x = p[0] - Math.sin(p[2]) * d, y = p[1] + Math.cos(p[2]) * d; j === a ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    if (!dry && o.edge !== false) for (const [s, c, al, lw] of [[.5, [40, 4, 16], .28, w * .022], [.468, [255, 250, 244], .38, w * .014], [-.5, [40, 4, 16], .2, w * .018]]) {
      ctx.strokeStyle = css(c); ctx.globalAlpha = al; ctx.lineWidth = Math.max(.8, lw); ctx.beginPath();
      const sd = (o.flip ? -1 : 1) * s * w; pts.forEach((p, j) => { const x = p[0] - Math.sin(p[2]) * sd, y = p[1] + Math.cos(p[2]) * sd; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
    ctx.restore();
  }

  const swirl = (x, y, h, w, dir, s2) => { const k = dir / (w * .56), L = Math.PI * w * .56;
    const p = path(x, y, h, s2 ? [[L * 1.25, k], [L * 1.1, -k]] : [[L * 1.5, k]], Math.max(6, w / 13)); return p; };

  /* заливка фігури з текстурою пензля */
  function fill(ctx, shape, box, col, angle, seed, o = {}) {
    const r = rng(seed), c = typeof col === 'string' ? hex(col) : col, [x, y, w, h] = box, R = Math.hypot(w, h) / 2 + 4, g = o.gap || 5;
    ctx.save(); if (shape) ctx.clip(shape); ctx.fillStyle = css(c); ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.translate(x + w / 2, y + h / 2); ctx.rotate(angle); ctx.lineCap = 'round';
    for (let d = -R; d < R; d += g) { let s = -R - r() * R * .4; const j = r;
      while (s < R) { const L = R * (.3 + r() * 1.2); ctx.globalAlpha = .18 + j() * .42; ctx.strokeStyle = css(shade(c, (j() - .5) * (o.amp || .22)));
        ctx.lineWidth = g * (.5 + j() * .9); const y0 = d + (j() - .5) * g; ctx.beginPath(); ctx.moveTo(s, y0); ctx.quadraticCurveTo(s + L / 2, y0 + (j() - .5) * g * 1.4, s + L, y0 + (j() - .5) * g); ctx.stroke(); s += L * .9; } }
    ctx.restore();
  }
  /* серце двома вигнутими мазками; t — скільки вже намальовано */
  function brushHeart(ctx, x, y, z, cols, seed, t = 1, rot = 0) {
    const r = rng(seed), rgb = cols.map(hex), n = Math.max(7, Math.round(z / 6.5)), M = 48, N = 24;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const side of [0, 1]) { const k = Math.min(1, Math.max(0, t * 2 - side)); if (!k) continue;
      for (let i = 0; i < n; i++) { const q = 1 - i / n * .97, h = heart(x, y, z * q, rot, M), half = side ? h.slice(0, N + 1).reverse() : h.slice(N).concat([h[0]]);
        const c = shade(lerp(rgb[0], rgb[Math.min(rgb.length - 1, 1)], r() < .35 ? r() * .8 : r() * .2), (r() - .5) * .26), m = Math.max(2, Math.ceil(half.length * k));
        ctx.strokeStyle = css(c); ctx.lineWidth = z / n * 1.9; ctx.beginPath(); for (let j = 0; j < m; j++) j ? ctx.lineTo(half[j][0], half[j][1]) : ctx.moveTo(half[0][0], half[0][1]); ctx.stroke(); } }
    if (t >= 1) { ctx.globalAlpha = .28; ctx.strokeStyle = '#28040F'; ctx.lineWidth = Math.max(1, z * .02); ctx.stroke(poly(heart(x, y, z * 1.01, rot))); }
    ctx.restore();
  }
  const poly = pts => { const p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); return p; };
  function heart(x, y, s, rot = 0, n = 44) { const a = []; const c = Math.cos(rot), d = Math.sin(rot);
    for (let i = 0; i < n; i++) { const t = i / n * TAU, px = 16 * Math.sin(t) ** 3 / 17 * s, py = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 * s; a.push([x + px * c - py * d, y + px * d + py * c]); } return a; }
  function blob(x, y, rx, ry, seed, wob = .12, n = 48) { const r = rng(seed), p1 = r() * TAU, p2 = r() * TAU, a = [];
    for (let i = 0; i < n; i++) { const t = i / n * TAU, k = 1 + wob * Math.sin(2 * t + p1) + wob * .6 * Math.sin(3 * t + p2); a.push([x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k]); } return a; }
  const bbox = a => { const X = a.map(p => p[0]), Y = a.map(p => p[1]), x = Math.min(...X), y = Math.min(...Y); return [x, y, Math.max(...X) - x, Math.max(...Y) - y]; };
  const shape = (ctx, pts, col, ang, seed, o) => fill(ctx, poly(pts), bbox(pts), col, ang, seed, o);
  function flower(ctx, x, y, s, petal, core, seed, n = 5) { const r = rng(seed), a0 = r() * TAU;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; shape(ctx, blob(x + Math.cos(a) * s * .55, y + Math.sin(a) * s * .55, s * .42, s * .4, seed + i, .05, 24), petal, a, seed + i, { gap: Math.max(2, s / 9) }); }
    shape(ctx, blob(x, y, s * .24, s * .24, seed + 9, .06, 20), core, 0, seed, { gap: 3 }); }

  /* фактура полотна */
  let weaveTile;
  function weave(ctx, W, H, a = .1) {
    if (!weaveTile) { weaveTile = document.createElement('canvas'); weaveTile.width = weaveTile.height = 12; const c = weaveTile.getContext('2d');
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.9)' : 'rgba(60,20,30,.75)'; c.fillRect(x * 6, y * 6, 5, 5); } }
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = ctx.createPattern(weaveTile, 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  /* ── шаблони тла (система координат 1200×1800) ── */
  /* Шаблони — генератори: після кожного мазка можна віддати керування сторінці */
  const gen = {
    /* Перелік мазків для завитків; використовується і галереєю, і вітальним екраном */
    swirlPlan(W, H, cols, seed, scale = 1, pick) {
      const r = rng(seed), w = 190 * scale, g = w * .68, a = []; const p = [r() * 9, r() * 9, r() * 9];
      for (let y = -g; y < H + g; y += g) for (let x = -g; x < W + g; x += g) {
        const X = x + (r() - .5) * g * .9, Y = y + (r() - .5) * g * .9;
        const z = .5 + .32 * Math.sin(X / W * 5 + p[0] + Math.sin(Y / H * 4 + p[1])) + .24 * Math.sin(Y / H * 7 + p[2]);
        let k = pick ? pick(X, Y, r) : z * cols.length + (r() - .5) * 1.5;
        k = Math.max(0, Math.min(cols.length - 1, Math.floor(k)));
        const c = cols[k], n = cols[Math.max(0, Math.min(cols.length - 1, k + (r() < .5 ? -1 : 1)))], lite = cols[cols.length - 1];
        const set = r() < .3 && !pick ? [c, c, lite, c] : [c, n, c]; if (r() < .5) set.reverse();
        const s2 = r() < .34, ww = w * (.75 + r() * .5);
        a.push({ o: Y + (r() - .5) * g * 1.6, pts: swirl(X, Y, r() * TAU, ww, r() < .5 ? 1 : -1, s2), w: ww, cols: set, seed: (r() * 1e9) | 0 });
      }
      return a.sort((m, n) => m.o - n.o);
    },
    *swirls(ctx, W, H, c, s, k, det) {
      fill(ctx, null, [0, 0, W, H], c[0], .6, s);
      yield; for (const q of gen.swirlPlan(W, H, c, s, k)) { stroke(ctx, q.pts, q.w, q.cols, q.seed); yield; }
      if (det) { const r = rng(s + 5); for (let i = 0; i < 130; i++) { const z = 2 + r() ** 3 * 11; shape(ctx, blob(r() * W, r() * H, z, z, i, .1, 14), c[3], 0, i, { gap: 4 }); } }
    },
    *waves(ctx, W, H, c, s, k, det) {
      const r = rng(s), D = Math.hypot(W, H), base = 118 * k, ph = Array.from({ length: 6 }, () => r() * TAU), f = 1 / (235 * Math.sqrt(k));
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-.5 - r() * .35); ctx.translate(-D / 2, -D / 2);
      const N = 70, xs = Array.from({ length: N + 1 }, (_, i) => i / N * D); const A = 150 * Math.sqrt(k);
      let y = xs.map(x => -A * 2 + A * Math.sin(x * f + ph[0]) + A * .45 * Math.sin(x * f * 2.1 + ph[1])), i = 0; const pal = c.slice(0, det ? 3 : 4), fl = [];
      while (Math.min(...y) < D) { const q = i * .55, y2 = y.map((v, j) => v + base * (1 + .55 * Math.sin(xs[j] * f * 1.3 + ph[2] + q) + .3 * Math.sin(xs[j] * f * .6 + ph[3] - q * 1.7)));
        const col = hex(pal[i % pal.length]); const b = new Path2D(); xs.forEach((x, j) => j ? b.lineTo(x, y[j]) : b.moveTo(x, y[j])); for (let j = N; j >= 0; j--) b.lineTo(xs[j], y2[j] + 1.5); b.closePath();
        ctx.fillStyle = css(col); ctx.fill(b); const m = Math.round(base / 5); ctx.lineCap = 'round';
        for (let l = 1; l < m; l++) { const u = l / m; ctx.strokeStyle = css(shade(col, (r() - .5) * .2)); ctx.globalAlpha = .25 + r() * .45; ctx.lineWidth = 2 + r() * 4.5; ctx.beginPath(); const j0 = Math.floor(r() * 20), j1 = N - Math.floor(r() * 20);
          for (let j = j0; j <= j1; j++) { const Y = y[j] + (y2[j] - y[j]) * u; j === j0 ? ctx.moveTo(xs[j], Y) : ctx.lineTo(xs[j], Y); } ctx.stroke(); }
        ctx.globalAlpha = 1; if (i % 2) for (let j = 4 + Math.floor(r() * 12); j < N; j += 13 + Math.floor(r() * 12)) fl.push([xs[j], (y[j] + y2[j]) / 2]);
        y = y2; i++; yield; }
      if (det) fl.forEach((p, n) => flower(ctx, p[0], p[1], 34 * Math.sqrt(k), '#FFFBF3', c[3], s + n * 20, 6));
      ctx.restore();
    },
    *hearts(ctx, W, H, c, s, k, det) {
      const r = rng(s); fill(ctx, null, [0, 0, W, H], c[0], -.3, s); const g = 205 * k, nx = Math.max(2, Math.round(W / g)), dx = W / nx, ny = Math.round(H / (dx * .92)), dy = H / ny;
      for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) { const x = (i + .5 + (j & 1 ? .5 : 0)) * dx + (r() - .5) * dx * .12, y = (j + .5) * dy + (r() - .5) * dy * .1;
        const col = c[1 + Math.floor(r() * 2.35) % 3], z = dx * (.36 + r() * .07);
        brushHeart(ctx, x, y, z, [col, toHex(lerp(hex(col), hex(c[(c.indexOf(col) + 1) % 4]), .45))], (r() * 1e6) | 0, 1, (r() - .5) * .4);
        if (det) for (const [a, b] of [[.5, 0], [0, .5]]) shape(ctx, blob(x + dx * a, y + dy * b, 6 * k + 3, 6 * k + 3, i * 9 + j, .1, 14), c[3], 0, 1, { gap: 3 }); yield; }
    },
    *stripes(ctx, W, H, c, s, k, det) {
      const r = rng(s), w = 150 * k, n = Math.max(3, Math.round(W / w)), d = W / n; let L = Array(31).fill(0);
      fill(ctx, null, [0, 0, W, H], c[0], 1.57, s); const lines = [];
      for (let i = 0; i <= n; i++) { const a = Math.min(11, d * .09), q1 = r() * TAU, q2 = r() * TAU, R = L.map((_, j) => (i + 1) * d + a * Math.sin(j * .42 + q1) + a * .6 * Math.sin(j * .95 + q2)); if (i === n - 1) R.fill(W + 4);
        const pts = []; for (let j = 0; j < 31; j++) pts.push([L[j], j / 30 * H]); for (let j = 30; j >= 0; j--) pts.push([R[j] + 1, j / 30 * H]);
        shape(ctx, pts, c[k < .55 ? Math.floor(r() * 4) : i % (c[2] === c[3] || det ? 3 : 4)], 1.57, (r() * 1e6) | 0, { gap: 5, amp: .34 }); lines.push(L); L = R; yield; if (i === n - 1) break; }
      if (det) { ctx.save(); ctx.strokeStyle = c[3]; ctx.lineWidth = 7; ctx.lineCap = 'round'; lines.slice(1).forEach(l => { ctx.beginPath(); l.forEach((x, j) => j ? ctx.lineTo(x, j / 30 * H) : ctx.moveTo(x, 0)); ctx.stroke(); }); ctx.restore(); }
    },
    *checker(ctx, W, H, c, s, k, det) {
      const r = rng(s), nx = Math.max(2, Math.round(6 / k)), ny = Math.round(nx * H / W), dx = W / nx, dy = H / ny, P = [];
      for (let j = 0; j <= ny; j++) { P.push([]); for (let i = 0; i <= nx; i++) P[j].push([i * dx + (i % nx ? (r() - .5) * dx * .09 : 0), j * dy + (j % ny ? (r() - .5) * dy * .09 : 0)]); }
      const three = c[2] !== c[0] && c[2] !== c[1] && !det;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const odd = (i + j) & 1; const col = odd ? c[1] : three && (i + j * 3) % 4 === 0 ? c[2] : c[0];
        shape(ctx, [P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]], col, r() < .5 ? 0 : 1.57, (r() * 1e6) | 0, { gap: 5 });
        if (det && !odd) shape(ctx, heart(i * dx + dx / 2, j * dy + dy / 2, dx * .2, (r() - .5) * .4), c[3], .8, (r() * 1e6) | 0, { gap: 4 }); yield; }
    },
    *solid(ctx, W, H, c, s, k, det) {
      const r = rng(s); fill(ctx, null, [0, 0, W, H], c[0], 0, s); const w = 210 * k, base = hex(c[0]);
      for (let y = -w; y < H + w; y += w * .5) for (let x = -300; x < W + 100; x += 380) { const p = path(x + (r() - .5) * 220, y + (r() - .5) * 60, (r() - .5) * .5, [[420 + r() * 300, (r() - .5) * .002]], 24);
        stroke(ctx, p, w * (.7 + r() * .5), [shade(base, -.05 * r()), base, shade(base, .1 * r())], (r() * 1e9) | 0, { edge: false, dry: .25 }); yield; }
      if (det) for (let i = 0; i < 90; i++) { const z = 3 + r() ** 2 * 12; shape(ctx, blob(r() * W, r() * H, z, z, i, .1, 16), c[3], 0, i, { gap: 4 }); }
    }
  };

  /* листя: дві-три гілки на спокійному тлі */
  function leaf(ctx, x, y, a, L, col, seed) { const c = Math.cos(a), q = Math.sin(a), R = [], N = 12; for (let i = 0; i <= N; i++) { const t = i / N; R.push([t * L, -Math.sin(Math.PI * t ** .8) * L * .2]); } for (let i = N; i >= 0; i--) { const t = i / N; R.push([t * L, Math.sin(Math.PI * t ** .8) * L * .2]); }
    const p = R.map(([u, v]) => [x + u * c - v * q, y + u * q + v * c]), b = hex(col); shape(ctx, p, b, a, seed, { gap: Math.max(3, L / 34), amp: .34 }); ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = css(shade(b, -.3)); ctx.globalAlpha = .5; ctx.lineWidth = Math.max(1.5, L * .012); ctx.stroke(poly(p)); ctx.strokeStyle = css(shade(b, .45)); ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + c * L * .88, y + q * L * .88); ctx.stroke(); ctx.restore(); }
  gen.leaves = function* (ctx, W, H, c, s, k, det) {
    const r = rng(s), b = hex(c[0]), M = Math.min(W, H); fill(ctx, null, [0, 0, W, H], b, .4, s); yield;
    for (let i = 0; i < 26; i++) { stroke(ctx, path(r() * W * 1.1 - 150, r() * H, (r() - .5) * 1.4, [[300 + r() * 420, (r() - .5) * .003]], 26), 110 + r() * 90, [shade(b, -.06), b, shade(b, .2)], (r() * 1e9) | 0, { edge: false, dry: .5 }); yield; }
    const n = 2, e = Math.min(1, W / H) ** 1.6, cols = [c[1], c[2], c[3]];
    for (let g = 0; g < n; g++) { const side = g % 2 ? 1 : -1, x0 = W * (.5 + side * .045), len = H * .9, h0 = -Math.PI / 2 + side * .2 * e + (r() - .5) * .06, st = path(x0, H + 30, h0, [[len * .5, side * .00055 * e], [len * .5, -side * .0003 * e]], 12), col = cols[g % 3];
      stroke(ctx, st, M * .012 * Math.sqrt(k) + 4, [col, shade(hex(col), .2)], s + g, { edge: false, fine: 2 }); yield; const gap = Math.max(5, Math.round((M + H) / 2 * .0098 * Math.sqrt(k)));
      for (let j = Math.round(gap * 1.3), q = 0; j < st.length; j += gap, q++) { const t = j / st.length, L = M * (.25 + (H > W ? .05 : 0)) * Math.sqrt(k) * (1 - t * .45) * (.85 + r() * .25), sd = q % 2 ? 1 : -1; leaf(ctx, st[j][0], st[j][1], st[j][2] + sd * (.72 + r() * .2), L, r() < .16 ? cols[(g + 2) % 3] : col, (r() * 1e6) | 0); yield; }
      leaf(ctx, st[st.length - 1][0], st[st.length - 1][1], st[st.length - 1][2], M * .15 * Math.sqrt(k), col, 7); yield; }
    if (det) for (let i = 0; i < 70; i++) { const z = 2.5 + r() ** 2 * 8, t = r(); shape(ctx, blob(W * (.55 + t * .45), H * (.95 - t * .35) + (r() - .5) * H * .12, z, z, i, .1, 14), c[3], 0, i, { gap: 3 }); }
  };
  /* велике серце шарами */
  gen.bigheart = function* (ctx, W, H, c, s, k, det) {
    const r = rng(s), M = Math.min(W, H), X = W / 2, Y = H * .5 - M * .01, z = M * .44 * Math.min(1.12, .86 + k * .14); fill(ctx, null, [0, 0, W, H], c[3], .6, s); yield;
    for (let i = 13; i >= 0; i--) { const q = 1.08 + i * .13, e = heart(X, Y, z * q, 0, 90), seg = track(e.slice(i % 2 ? 0 : 45).concat(i % 2 ? [] : e.slice(0, 1))), g = i % 4 === 3 ? c[2] : i % 4 === 1 ? shade(hex(c[3]), .28) : c[3]; stroke(ctx, track(e.concat(e.slice(0, 2))), z * .16, [g, shade(typeof g === 'string' ? hex(g) : g, .16), g], (r() * 1e9) | 0, { edge: false }); void seg; yield; }
    const L = [c[0], c[0], c[1], c[1], mix([[c[1], 1], [c[2], 3]]), c[2], shade(hex(c[2]), .3)], n = Math.max(4, Math.round(7 / Math.sqrt(k)));
    for (let i = 0; i < n; i++) { const q = 1 - i / n, col = L[Math.min(L.length - 1, Math.floor(i / n * L.length))], h = typeof col === 'string' ? col : toHex(col); brushHeart(ctx, X, Y, z * q, [h, toHex(shade(hex(h), i % 2 ? .12 : -.08))], s + i, 1); yield; }
    if (det) for (let i = 0; i < 60; i++) { const q = 2.5 + r() ** 2 * 8, a = r() * TAU, d = z * (.9 + r() * .9); shape(ctx, blob(X + Math.cos(a) * d, Y + Math.sin(a) * d, q, q, i, .1, 14), c[2], 0, i, { gap: 3 }); }
  };
  /* хвиляста шахівниця */
  gen.wavy = function* (ctx, W, H, c, s, k, det) {
    const r = rng(s), n = Math.max(3, Math.round(5 / k)), d = W / n, m = Math.round(H / d), e = H / m, p1 = r() * TAU, p2 = r() * TAU, A = e * .2, at = (u, v) => [u * d + Math.sin(v * .9 + p2) * d * .06 * (u > 0 && u < n ? 1 : 0), v * e + A * Math.sin(u * 1.45 + p1 + v * .25)];
    fill(ctx, null, [0, 0, W, H], c[0], 1.5, s); yield;
    for (let j = -1; j <= m; j++) for (let i = 0; i < n; i++) { const odd = (i + j) & 1, z = r(), col = odd ? (z < .3 ? c[2] : z < .42 && c[3] !== c[0] ? c[3] : c[1]) : c[0], q = []; const S = 6; for (let t = 0; t <= S; t++) q.push(at(i + t / S, j)); for (let t = 0; t <= S; t++) q.push(at(i + 1, j + t / S)); for (let t = S; t >= 0; t--) q.push(at(i + t / S, j + 1)); for (let t = S; t >= 0; t--) q.push(at(i, j + t / S));
      shape(ctx, q, col, r() < .5 ? .1 : 1.5, (r() * 1e6) | 0, { gap: 5 }); if (det && (odd ? z > .42 && r() < .55 : r() < .12)) { const o = at(i + .5, j + .5); shape(ctx, heart(o[0], o[1], d * .17, (r() - .5) * .3), odd ? c[0] : c[1], .8, i + j * 7 + 99, { gap: 3 }); } yield; }
  };
  const tpl = { swirlPlan: gen.swirlPlan }; Object.keys(gen).forEach(k => { if (k !== 'swirlPlan') tpl[k] = (...a) => { for (const _ of gen[k](...a)); }; }); /* eslint-disable-line */
  /* Малювання порціями. Браузер відкладає справжню роботу, тому після кожної порції
     торкаємося полотна пробним пікселем і міряємо реальний час: швидкий пристрій
     бере більше мазків за раз, повільний менше, сторінка відповідає завжди. */
  const pr = document.createElement('canvas'); pr.width = pr.height = 1; const px = pr.getContext('2d', { willReadFrequently: true });
  const probe = c => { if (px) { px.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1); px.getImageData(0, 0, 1, 1); } };
  function pace(g, canvas, goal = 14) { let k = goal > 100 ? 24 : 3; return ms => { const end = performance.now() + ms; for (;;) { const t = performance.now(); let done = false; for (let i = 0; i < k && !done; i++) done = g.next().done; probe(typeof canvas === 'function' ? canvas() : canvas);
    const e = performance.now(); k = Math.max(1, Math.min(80, Math.round(k * Math.min(3, goal / Math.max(.6, e - t))))); if (done) return true; if (e >= end) return false; } }; }
  async function calmly(g, canvas) { const go = pace(g, canvas, 260); while (!go(200)) await new Promise(r => setTimeout(r, 0)); }

  /* ── змішування фарб (Кубелка — Мунк, спрощено) ── */
  const lin = v => { v /= 255; return Math.min(.985, Math.max(.004, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); };
  const del = v => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
  /* частка = краплі × покривність: світлі фарби містять більше білил і освітлюють сильніше */
  function mix(raw) { const parts = raw.map(p => [p[0], p[1] * (p[3] || 1)]), T = parts.reduce((a, p) => a + p[1], 0); if (!T) return null;
    return toHex([0, 1, 2].map(i => { const ks = parts.reduce((a, [h, n]) => { const R = lin(hex(h)[i]); return a + n / T * (1 - R) ** 2 / (2 * R); }, 0); return del(1 + ks - Math.sqrt(ks * ks + 2 * ks)); })); }
  function lab(h) { const [r, g, b] = hex(h).map(lin); const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    const X = f((.4124 * r + .3576 * g + .1805 * b) / .9505), Y = f(.2126 * r + .7152 * g + .0722 * b), Z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; }
  /* найближчий рецепт із наявних фарб, до 8 крапель */
  function recipe(target, paints) { const T = lab(target); let best = null; const n = paints.length; if (!n) return null;
    const test = parts => { const h = mix(parts), L = lab(h), drops = parts.reduce((a, p) => a + p[1], 0), d = Math.hypot(L[0] - T[0], L[1] - T[1], L[2] - T[2]), s = d + drops * .25 + parts.length * .9; if (!best || s < best.s) best = { s, d, hex: h, parts }; };
    for (let i = 0; i < n; i++) { test([[paints[i].paint, 1, paints[i].name, paints[i].k]]);
      for (let j = i + 1; j < n; j++) for (let a = 1; a < 8; a++) for (let b = 1; a + b <= 8; b++) { test([[paints[i].paint, a, paints[i].name, paints[i].k], [paints[j].paint, b, paints[j].name, paints[j].k]]);
        if (a + b <= 5) for (let k = j + 1; k < n; k++) for (let c = 1; a + b + c <= 6; c++) test([[paints[i].paint, a, paints[i].name, paints[i].k], [paints[j].paint, b, paints[j].name, paints[j].k], [paints[k].paint, c, paints[k].name, paints[k].k]]); } }
    return best; }

  return { rng, hex, toHex, css, lerp, shade, lum, contrast, path, track, stroke, swirl, fill, poly, heart, blob, bbox, shape, brushHeart, flower, weave, tpl, gen, pace, probe, calmly, mix, recipe, TAU };
})();
window.KaviaPaint = Paint;

/* ═══════════ 2. САЙТ ═══════════ */
if (document.body && document.body.hasAttribute('data-app') && window.KAVIA_CONFIG) (() => {
  const CFG = window.KAVIA_CONFIG, P = Paint, $ = id => document.getElementById(id), clone = o => JSON.parse(JSON.stringify(o));
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) { const v = props[k]; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else if (v !== null && v !== undefined) e.setAttribute(k, v); } e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /* дрібні запасні варіанти для старіших браузерів */
  if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function (...k) { this.textContent = ''; this.append(...k); };
  document.querySelectorAll('dialog').forEach(d => { if (typeof d.showModal === 'function') return; let back = null; d.classList.add('dlg-fb');
    d.showModal = () => { back = document.activeElement; d.setAttribute('open', ''); const f = d.querySelector('button,input,a'); if (f) f.focus(); }; d.close = () => { if (!d.hasAttribute('open')) return; d.removeAttribute('open'); d.dispatchEvent(new Event('close')); if (back) back.focus(); };
    if (!('open' in d)) Object.defineProperty(d, 'open', { get: () => d.hasAttribute('open') }); d.addEventListener('keydown', e => { if (e.key === 'Escape') d.close(); }); d.querySelectorAll('form').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); setTimeout(() => d.close(), 0); })); });
  /* 'p09+p18' → екранний колір чистої фарби або суміші порівну */
  const PAINT = {}; CFG.paints.forEach(p => { PAINT[p.id] = p; });
  const hue = r => /^#/.test(r) ? r : r.includes('+') ? P.mix(r.split('+').map(i => [PAINT[i].hex, 1, '', PAINT[i].k])) : PAINT[r].hex;
  const hueName = r => /^#/.test(r) ? r : r.split('+').map(i => '№' + PAINT[i].no).join(' + ');
  const LOG = window.KAVIA_LOG || { add() {}, who: () => ({}), facts: () => [], js: [], res: [] }, ME = LOG.who(), touchy = matchMedia('(pointer: coarse)').matches || !!ME.ios;
  const guard = (name, f) => { try { return f(); } catch (e) { LOG.add(`${name}: ${e.name} ${e.message}`); return undefined; } };
  const HEX = /^#[0-9a-f]{6}$/i, str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  const mem = {}; let noStore = false; const storeFail = () => { if (!noStore) { noStore = true; setTimeout(() => toast('Браузер не дає зберігати на цьому пристрої. Малюй спокійно, а готову картину завантаж у PNG.', 5500), 300); } };
  const store = { get(k, d) { let v = null; try { v = localStorage.getItem('aoc.' + k); } catch { v = null; } if (v === null && k in mem) v = mem[k]; try { return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { const j = JSON.stringify(v); try { localStorage.setItem('aoc.' + k, j); delete mem[k]; return true; } catch { mem[k] = j; storeFail(); return false; } },
    del(k) { delete mem[k]; try { localStorage.removeItem('aoc.' + k); } catch { /* сховище недоступне */ } } };
  let toastT; const toast = (m, ms = 2800) => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); };
  /* виконати, коли елемент наближається до екрана */
  const whenSeen = (e, f, m = '500px') => { let done = false; const run = () => { if (!done) { done = true; guard(e.id || 'блок', f); } }; if (!('IntersectionObserver' in window)) { setTimeout(run, 300); return; } const o = new IntersectionObserver(q => { if (q.some(i => i.isIntersecting)) { o.disconnect(); run(); } }, { rootMargin: m }); o.observe(e); };
  const go = id => $(id).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
  const press = (box, v, key = 'v') => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset[key] === v)));
  const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

  /* Приватні медіа показуємо лише на локальній адресі */
  const isLocalHost = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/.test(location.hostname);
  const LOCAL = CFG.mode === 'local' && isLocalHost;
  const mayShow = m => !!(m && m.src && (m.allowed === true || LOCAL));
  const safeUrl = m => m && m.urlVerified === true && /^https:\/\//.test(m.url || '') ? m.url : null;
  $('modeNote').hidden = !LOCAL;

  /* ── персоналізація ── */
  const FONTS = [
    { id: 'shantell', name: 'Дружній', css: '"Shantell Sans"', w: 700, lh: 1.32 }, { id: 'caveat', name: 'Щоденник', css: 'Caveat', w: 700, lh: 1.05 },
    { id: 'marck', name: 'Перо', css: '"Marck Script"', w: 400, lh: 1.15 }, { id: 'amatic', name: 'Афіша', css: '"Amatic SC"', w: 700, lh: 1.15 },
    { id: 'yeseva', name: 'Журнал', css: '"Yeseva One"', w: 400, lh: 1.16 }, { id: 'ysabeau', name: 'Тихий', css: 'Ysabeau', w: 700, lh: 1.2 }];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  /* шрифт чекаємо не довше чотирьох секунд: далі малюємо запасним */
  const loadFont = f => document.fonts ? Promise.race([Promise.all(['Aa', 'Яїґ'].map(t => document.fonts.load(`${f.w} 40px ${f.css}`, t))), wait(4000)]).catch(() => LOG.add(`Шрифт ${f.css} не завантажився`)) : Promise.resolve();

  let person = { ...CFG.person }; guard('person', () => { const p = store.get('person', {}) || {}; ['name', 'vocative', 'english'].forEach(k => { const v = str(p[k], 30).trim(); if (v) person[k] = v; }); });
  function applyPerson() {
    document.querySelectorAll('[data-person]').forEach(e => { e.textContent = person[e.dataset.person]; });
    $('letterHi').textContent = CFG.letter.greeting.replace('{vocative}', person.vocative);
  }
  document.querySelectorAll('[data-brand]').forEach(e => { e.textContent = CFG.brand[e.dataset.brand]; });
  $('letterBody').append(...CFG.letter.paragraphs.map(t => el('p', {}, t))); $('letterBye').textContent = CFG.letter.closing; $('letterSign').textContent = CFG.letter.signature;
  applyPerson();
  const fillPerson = () => { $('peName').value = person.name; $('peVoc').value = person.vocative; $('peEn').value = person.english; };
  $('personBtn').onclick = () => { fillPerson(); $('personDlg').showModal(); };
  const personChanged = () => { applyPerson(); if (!cert.touched) { cert.name = certName(); $('ceName').value = cert.name; } drawCert(); };
  $('personForm').addEventListener('submit', () => { person = { name: $('peName').value.trim() || CFG.person.name, vocative: $('peVoc').value.trim() || CFG.person.vocative, english: $('peEn').value.trim() || CFG.person.english }; store.set('person', person); personChanged(); toast('Ім’я змінено'); });
  $('peReset').onclick = () => { store.del('person'); person = { ...CFG.person }; fillPerson(); personChanged(); };

  /* ── діалоги та навігація ── */
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
  /* поки відкрите вікно, сторінка під ним не прокручується */
  document.querySelectorAll('dialog').forEach(d => { const open = d.showModal.bind(d); d.showModal = () => { document.documentElement.classList.add('lock'); open(); }; d.addEventListener('close', () => { if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('lock'); }); });
  $('menuBtn').onclick = () => $('menuDlg').showModal();
  $('menuDlg').querySelectorAll('a').forEach(a => a.addEventListener('click', () => { document.documentElement.classList.remove('lock'); $('menuDlg').close(); }));
  const bar = () => $('top').classList.toggle('on', scrollY > innerHeight * .75); addEventListener('scroll', bar, { passive: true }); bar();
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) document.querySelectorAll('.top-nav a').forEach(a => a.getAttribute('href') === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }), { rootMargin: '-45% 0px -50%' }); document.querySelectorAll('main > section').forEach(s => io.observe(s)); }

  /* ── вітальний екран: полотно, що малює себе, і жива фарба ── */
  guard('hero', () => {
    const cv = $('heroCanvas'), ctx = cv.getContext('2d'); if (!ctx) { LOG.add('hero: немає 2d-контексту'); return; } const mine = []; let W, H, raf = 0, lastW = 0, lastH = 0;
    const cols = ['#4A0D21', '#6E1730', '#8E2746', '#B04A68', '#DE97A6', '#F7DEDC'];
    function paint(animate) {
      cancelAnimationFrame(raf); W = cv.clientWidth; H = cv.clientHeight; lastW = W; lastH = H; const d = Math.min(1.5, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      const wide = W > 900, k = wide ? 1.15 : .8; P.fill(ctx, null, [0, 0, W, H], cols[1], .5, 3);
      /* темні відтінки під текстом, світлі — по краях */
      const plan = P.tpl.swirlPlan(W, H, cols, 26, k, (x, y, r) => { const v = wide ? Math.max(0, (x / W - .58) / .42) * 5.6 * Math.min(1, Math.max(0, (.97 - y / H) / .25)) : Math.max(0, (y - H - 6) / 40) * 4 + Math.min(1.1, Math.max(0, (x - W - 10) / 50)); return v + r() * (wide ? 1.5 : 2.7) - .1; });
      if (!animate) { plan.forEach(q => P.stroke(ctx, q.pts, q.w, q.cols, q.seed)); mine.forEach(m => P.stroke(ctx, P.track(m.p.map(q => [q[0] * W, q[1] * H])), m.w, m.c, m.s, { edge: false })); return; }
      plan.sort((a, b) => a.pts[0][0] - b.pts[0][0] + (a.o - b.o) * .6); let i = 0, cap = 8; const t0 = performance.now(), T = 2400;
      const step = t => { const to = Math.min(plan.length, Math.ceil((t - t0) / T * plan.length)); const b = performance.now(), n = Math.min(to, i + cap); if (i < n) { for (; i < n; i++) P.stroke(ctx, plan[i].pts, plan[i].w, plan[i].cols, plan[i].seed); P.probe(cv); cap = Math.max(2, Math.min(40, Math.round(cap * Math.min(2, 22 / Math.max(1, performance.now() - b))))); } if (i < plan.length) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }
    paint(!calm.matches);
    addEventListener('resize', debounce(() => { if (cv.clientWidth !== lastW || Math.abs(cv.clientHeight - lastH) > 140) paint(false); }, 200));
    let tr = null; const brush = [['#F3C6CC', '#FFF6EE', '#D98298'], ['#C0536F', '#EDB0BA', '#A0324F'], ['#FFF3E8', '#F3C6CC', '#FFFDF8']]; let n = 0;
    const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', e => { tr = [at(e)]; n++; });
    cv.addEventListener('pointermove', e => { if (!tr) return; const p = at(e), q = tr[tr.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 7) return; tr.push(p); if (tr.length > 2) { const m = { p: tr.slice(-4).map(q => [q[0] / W, q[1] / H]), w: W > 900 ? 84 : 56, c: brush[n % 3], s: n * 13 }; if (mine.length < 500) mine.push(m); P.stroke(ctx, P.track(tr.slice(-4)), m.w, m.c, m.s, { edge: false }); } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(v => cv.addEventListener(v, () => { tr = null; }));
  });

  /* ── матеріали та змішувач ── */
  const okKit = a => Array.isArray(a) ? a.filter(k => k && str(k.name, 40).trim()).slice(0, 40).map((k, i) => ({ id: str(k.id, 30) || 'k' + i, name: str(k.name, 40), have: !!k.have, ...(HEX.test(k.paint) ? { paint: k.paint } : {}), ...(k.note ? { note: str(k.note, 60) } : {}) })) : clone(CFG.kit);
  let kit = okKit(store.get('kit12', null)), kitEditing = false, mix = {}; guard('mix', () => { const m = store.get('mix12', { p18: 4, p22: 1 }) || {}; Object.keys(m).forEach(k => { mix[k] = Math.round(num(m[k], 0, 9, 0)); }); });
  const paints = () => kit.filter(k => k.have && k.paint).map(p => ({ ...p, k: PAINT[p.id] ? PAINT[p.id].k : 1 }));
  const saveKit = () => { store.set('kit12', kit); drawMix(); drawPlan(); };
  function renderKit() {
    const L = $('kitList'); L.textContent = '';
    kit.forEach((k, i) => {
      const dot = k.paint ? el('span', { class: 'dot', style: `background:${k.paint}`, 'aria-hidden': 'true' }) : null;
      if (kitEditing) L.append(el('li', {}, dot, el('input', { type: 'text', value: k.name, maxlength: '40', 'aria-label': 'Назва матеріалу', onchange: e => { k.name = e.target.value.trim() || k.name; saveKit(); } }), el('button', { type: 'button', class: 'link', 'aria-label': `Прибрати: ${k.name}`, onclick: () => { kit.splice(i, 1); saveKit(); renderKit(); } }, 'Прибрати')));
      else L.append(el('li', {}, el('label', { class: k.have ? '' : 'off' }, el('input', { type: 'checkbox', checked: !!k.have, onchange: e => { k.have = e.target.checked; e.target.parentNode.className = k.have ? '' : 'off'; saveKit(); } }), dot, el('span', {}, k.name, k.note ? el('small', {}, k.note) : null))));
    });
    $('kitAdd').hidden = $('kitReset').hidden = !kitEditing; $('kitEdit').textContent = kitEditing ? 'Готово' : 'Змінити склад'; $('kitEdit').setAttribute('aria-pressed', String(kitEditing));
  }
  $('kitEdit').onclick = () => { kitEditing = !kitEditing; renderKit(); };
  $('kitReset').onclick = () => { kit = clone(CFG.kit); saveKit(); renderKit(); toast('Початковий список повернуто'); };
  $('kitIsPaint').onchange = e => { $('kitColorWrap').hidden = !e.target.checked; };
  $('kitAdd').addEventListener('submit', e => { e.preventDefault(); const name = $('kitName').value.trim(); if (!name) return; const it = { id: 'u' + Date.now(), name, have: true }; if ($('kitIsPaint').checked) it.paint = $('kitColor').value; kit.push(it); saveKit(); renderKit(); e.target.reset(); $('kitColorWrap').hidden = true; toast('Додано до списку'); });
  const drops = n => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'крапля' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'краплі' : 'крапель'; };
  store.del('kit'); store.del('mix'); /* склад набору 1.1.0 більше не чинний */
  let mixed = null;
  function drawMix() {
    const ps = paints(), L = $('mixList'); const had = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null; L.textContent = '';
    if (!ps.length) L.append(el('li', { style: 'display:block' }, 'Познач у списку хоча б одну фарбу, і її можна буде змішувати.'));
    ps.forEach(p => { const n = mix[p.id] || 0, set = d => { mix[p.id] = Math.max(0, Math.min(9, (mix[p.id] || 0) + d)); store.set('mix12', mix); drawMix(); };
      L.append(el('li', {}, el('span', { class: 'dot', style: `background:${p.paint}` }), el('span', {}, p.name), el('span', { class: 'step' }, el('button', { type: 'button', 'data-k': p.id + '-', 'aria-label': `Менше: ${p.name}`, onclick: () => set(-1) }, '−'), el('output', {}, String(n)), el('button', { type: 'button', 'data-k': p.id + '+', 'aria-label': `Більше: ${p.name}`, onclick: () => set(1) }, '+')))); });
    if (had) { const b = L.querySelector(`[data-k="${had}"]`); if (b) b.focus(); }
    const parts = ps.filter(p => mix[p.id] > 0).map(p => [p.paint, mix[p.id], p.name, p.k]); mixed = parts.length ? P.mix(parts) : null;
    const c = $('mixCanvas'), x = c.getContext('2d'); x.clearRect(0, 0, 900, 420); 
    if (mixed) { const m = P.hex(mixed), pts = P.path(25, 190, -.16, [[280, .0013], [330, -.0011], [240, .0012]], 12); P.stroke(x, pts, 215, [P.shade(m, -.06), m, P.shade(m, .07), m], 12); let X = 70; parts.forEach(([h, n], i) => { for (let k = 0; k < Math.min(n, 5); k++) { const z = 15 + ((k * 7 + i * 3) % 5) * 2; const q = P.blob(X, 378 + (k % 2) * 10, z, z * .9, k + i * 9, .08, 24); P.shape(x, q, h, .5, k, { gap: 4 }); x.strokeStyle = 'rgba(60,10,25,.3)'; x.lineWidth = 1.5; x.stroke(P.poly(q)); X += 44; } }); }
    $('mixOut').textContent = mixed ? parts.map(p => `${p[2].toLowerCase()}: ${p[1]} ${drops(p[1])}`).join(', ') : 'Додай першу краплю, і тут з’явиться мазок.'; $('mixUse').disabled = !mixed;
  }
  $('mixClear').onclick = () => { mix = {}; store.set('mix12', mix); drawMix(); };
  $('mixUse').onclick = () => { if (!mixed) return; S.colors[0] = mixed; commit(true); openTab('tabCol'); go('studio'); toast('Колір став основою твого тла'); };
  renderKit();

  /* ── галерея ── */
  const TAGS = [['all', 'Усі'], ['affirmation', 'Афірмації'], ['abstract', 'Абстракції'], ['pattern', 'Візерунки'], ['palette', 'Палітри']], LEVELS = ['', 'Легко', 'Середньо', 'Складніше'];
  let gTag = 'all', gLev = 0, shown = [], cur = 0;
  const gImg = g => mayShow(g.photo) ? g.photo.src : `assets/art/${g.id}.jpg`, gAlt = g => `${g.title}. ${g.technique}`;
  TAGS.forEach(([k, n]) => $('galFilters').append(el('button', { type: 'button', 'data-v': k, onclick: () => { gTag = k; wall(); } }, n)));
  LEVELS.forEach((n, i) => $('galLevels').append(el('button', { type: 'button', 'data-v': String(i), onclick: () => { gLev = i; wall(); } }, n || 'Будь-яка складність')));
  /* Зображення з повторною спробою: двічі саме, далі запасна ілюстрація, далі напис */
  const broken = new Set();
  function pic(g, kind) {
    const art = `assets/art/${g.id}.jpg`, m = kind === 'g' ? g.photo : g.media, first = kind === 'g' ? gImg(g) : art; let n = 0;
    const im = el('img', { alt: kind === 'g' ? gAlt(g) : `Ілюстрація: ${g.title}`, loading: 'lazy', decoding: 'async', width: '900', height: '1200', onload: () => { broken.delete(im); im.classList.remove('bad'); }, onerror: () => { n++; if (n === 1) setTimeout(() => { im.src = first + '?r=1'; }, 1500); else if (n === 2 && first !== art) im.src = art; else { broken.add(im); im.classList.add('bad'); } } });
    im.again = () => { n = 0; im.src = first + '?r=' + Date.now(); }; im.src = first; void m; return im;
  }
  const retryPics = () => [...broken].forEach(im => document.contains(im) ? im.again() : broken.delete(im));
  addEventListener('offline', () => toast('Зв’язок зник. Студія працює далі, нові фото й відео зачекають на інтернет.', 4500));
  addEventListener('online', () => { toast('Зв’язок повернувся'); retryPics(); });
  function wall() {
    press($('galFilters'), gTag); press($('galLevels'), String(gLev)); shown = CFG.gallery.filter(g => (gTag === 'all' || g.tags.includes(gTag)) && (!gLev || g.level === gLev)); const w = $('wall'); w.textContent = '';
    if (!shown.length) w.append(el('li', { style: 'grid-column:1/-1' }, 'Тут поки порожньо. Обери іншу тему або складність.'));
    shown.forEach((g, i) => w.append(el('li', {}, el('button', { type: 'button', onclick: () => openWork(i) }, el('span', { class: 'pic' }, pic(g, 'g')), el('span', { class: 'cap' }, g.title), el('span', { class: 'lvl' }, LEVELS[g.level])))));
    $('galCount').textContent = `Показано робіт: ${shown.length}`;
  }
  function openWork(i) {
    cur = (i + shown.length) % shown.length; const g = shown[cur], real = mayShow(g.photo), url = safeUrl(g.photo);
    zoom(false); $('wkErr').hidden = true; $('wkImg').src = gImg(g); $('wkImg').alt = gAlt(g); $('wkT').textContent = g.title; $('wkLevel').textContent = LEVELS[g.level]; $('wkTech').textContent = g.technique; $('wkTip').textContent = g.tip;
    const kc = (g.kit || []).filter((c, i, a) => a.indexOf(c) === i); $('wkKit').replaceChildren(...kc.map(c => el('span', { class: 'dot', style: `background:${hue(c)}`, title: hueName(c) }))); $('wkKitT').textContent = g.kitNote || ''; $('wkUseKit').hidden = !kc.length;
    $('wkCols').replaceChildren(...[...new Set(g.colors)].map(c => el('span', { class: 'dot', style: `background:${c}`, title: c })));
    const s = $('wkSrc'); s.textContent = real ? (g.photo.credit ? `Автор: ${g.photo.credit}. ` : 'Фото з приватної добірки.') : 'Ілюстрацію намальовано спеціально для цієї студії.'; if (url) s.append(' ', el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Відкрити в автора'));
    if (!$('workDlg').open) $('workDlg').showModal(); $('workDlg').scrollTop = 0;
  }
  $('wkPrev').onclick = () => openWork(cur - 1); $('wkNext').onclick = () => openWork(cur + 1); 
  /* збільшення: спільне для галереї та картин */
  function zoomer(box, img, btn, err, retry, again) { const b = $(box), im = $(img), z = $(btn);
    const zoom = (on, fx = .5, fy = .5) => { b.classList.toggle('zoom', on); z.textContent = on ? 'Зменшити' : 'Збільшити'; z.setAttribute('aria-pressed', String(on)); if (on) { b.scrollLeft = b.scrollWidth * fx - b.clientWidth / 2; b.scrollTop = b.scrollHeight * fy - b.clientHeight / 2; } else { b.scrollLeft = b.scrollTop = 0; } };
    const on = () => b.classList.contains('zoom'); z.onclick = () => zoom(!on()); im.onclick = e => { const r = im.getBoundingClientRect(); zoom(!on(), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
    im.onerror = () => { $(err).hidden = false; }; im.onload = () => { $(err).hidden = true; }; $(retry).onclick = () => { $(err).hidden = true; im.src = again() + '?r=' + Date.now(); }; return { zoom, on }; }
  const wkZ = zoomer('wkPic', 'wkImg', 'wkZoom', 'wkErr', 'wkRetry', () => gImg(shown[cur])), zoom = wkZ.zoom, zoomed = wkZ.on;
  $('workDlg').addEventListener('keydown', e => { if (zoomed() && document.activeElement === $('wkPic')) return; if (e.key === 'ArrowLeft') openWork(cur - 1); if (e.key === 'ArrowRight') openWork(cur + 1); });
  /* перенести стиль у студію; нинішню роботу завжди можна повернути */
  const styleTo = (o, msg) => { const before = JSON.stringify(S); if (o.fmt) applyFmt(o.fmt); Object.assign(S, { tpl: o.tpl, colors: o.colors.map(hue), scale: o.scale || 1, detail: !!o.detail, seed: S.seed % 9973 + 1 }); if (o.ink) S.ink = hue(o.ink); if (o.mode) setMode(o.mode); if (lowContrast()) S.fx = 'dab'; commit(true); openTab('tabBg'); go('studio'); if (before !== JSON.stringify(S)) offerUndo(msg); };
  $('wkUse').onclick = () => { const g = shown[cur]; $('workDlg').close(); styleTo({ ...g, colors: g.colors.slice(0, 4) }, 'Стиль уже на твоєму полотні'); };
  $('wkUseKit').onclick = () => { const g = shown[cur]; $('workDlg').close(); styleTo({ ...g, colors: g.kit }, 'Стиль у кольорах твого набору'); };

  /* ── живі демонстрації технік ── */
  const DW = 1000, DH = 1250, pencil = (x, pts, t = 1, w = 4) => { x.save(); x.strokeStyle = 'rgba(95,75,82,.75)'; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); const n = Math.max(2, Math.ceil(pts.length * t)); pts.slice(0, n).forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.restore(); return pts[n - 1]; };
  const base = (col, seed = 2) => Array.from({ length: 6 }, (_, i) => [(x, t) => { const l = i % 2, p = P.path(l ? DW + 60 : -60, 105 + i * 210, l ? Math.PI : 0, [[DW + 120, 0]], 26); P.stroke(x, p, 235, [P.shade(P.hex(col), -.05), P.hex(col), P.shade(P.hex(col), .06)], seed + i, { t, edge: false }); return p[Math.min(p.length - 1, Math.floor(t * p.length))]; }, 420]);
  const tip = (p, t) => p[Math.max(0, Math.min(p.length - 1, Math.ceil(p.length * t) - 1))];
  const curveY = (i, x) => 60 + i * 190 + 85 * Math.sin(x / 190 + i * .45) + 28 * Math.sin(x / 90 + i), line = i => Array.from({ length: 41 }, (_, j) => [j * 25, curveY(i, j * 25)]);
  const bandAct = (i, cols) => [(x, t) => { const a = line(i), b = line(i + 1), mid = a.map((p, j) => [p[0], (p[1] + b[j][1]) / 2]); mid.unshift([-30, mid[0][1]]); mid.push([1030, mid[mid.length - 1][1]]); x.save(); x.clip(P.poly(a.concat(b.slice().reverse()))); P.stroke(x, P.track(mid), 250, cols, i + 3, { t, edge: false }); x.restore(); return tip(mid, t); }, 900];
  const swA = (x0, y0, h, w, d, s2, cols, seed) => { const p = P.swirl(x0, y0, h, w, d, s2); return [(x, t) => { P.stroke(x, p, w, cols, seed, { t }); return tip(p, t); }, 620]; };
  const hA = (X, Y, z, cols, seed, ms = 700, rot = 0) => [(x, t) => { P.brushHeart(x, X, Y, z, cols, seed, t, rot); const h = P.heart(X, Y, z * .5, rot, 48), k = t * 2 % 1; return t >= 1 ? h[0] : t < .5 ? h[24 + Math.floor(k * 23)] : h[24 - Math.floor(k * 24)]; }, ms];
  const cell = (i, j) => [i * 200, j * 208.4, 200, 208.4], cA = (i, j, col) => [(x, t) => { const [a, b, w, h] = cell(i, j); P.shape(x, [[a + 3, b - 2], [a + w - 2, b + 3], [a + w + 2, b + h - 3], [a - 2, b + h + 2]].map(p => [a + (p[0] - a) * (t < 1 ? t : 1), p[1]]), col, 0, i * 7 + j, { gap: 5 }); return [a + w * t, b + h / 2]; }, 190];
  const letter = (t0, o) => [(x, t) => { x.save(); x.beginPath(); x.rect(0, 0, DW, 400); const ls = ['Dream.', 'Believe.', 'Become.'], n = 3, l = Math.min(2, Math.floor(t * n)), f = t * n - l; let end = [0, 0]; x.font = '700 170px "Shantell Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.restore(); x.save(); x.font = '700 170px "Shantell Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    ls.forEach((s, i) => { if (i > l && t < 1) return; const Y = 385 + i * 240, w = x.measureText(s).width, L = 500 - w / 2, k = t >= 1 || i < l ? 1 : f; x.save(); x.beginPath(); x.rect(L - 20, Y - 130, (w + 40) * k, 260); x.clip(); if (o === 'sketch') { x.strokeStyle = 'rgba(255,240,238,.6)'; x.lineWidth = 3; x.strokeText(s, 500, Y); } else if (o === 'ink') { x.fillStyle = 'rgba(238,191,197,.82)'; x.fillText(s, 500, Y); } else { x.fillStyle = '#F2C9CE'; x.strokeStyle = '#F2C9CE'; x.lineWidth = 5; x.strokeText(s, 500, Y); x.fillText(s, 500, Y); } x.restore(); end = [L + (w + 20) * k, Y + 20]; }); x.restore(); return end; }, 2600];
  const c4 = [PAINT.p22.hex, PAINT.p09.hex, hue('p09+p18'), PAINT.p18.hex], kc = { b: [PAINT.p22.hex, '#86283C'], r: PAINT.p09.hex, m: hue('p09+p18'), l: PAINT.p18.hex, g: PAINT.p47.hex };
  const DEMOS = [
    { id: 'swirls', name: 'Завитки', intro: 'Найвдячніша техніка: що менше стараєшся, то живіше виходить. Потрібен плаский пензлик і два-три близькі відтінки.', steps: [
      ['Вкрий полотно одним кольором', 'Широкі мазки, будь-який напрямок. Це підкладка, щоб крізь завитки не просвічувало полотно.', base(kc.b[0])],
      ['Набери два кольори на один пензлик', 'Половину щетини вмочи в темний, половину у світлий. Постав пензлик і веди дугою, ніби малюєш літеру «С».', [swA(250, 420, -1.2, 270, 1, 0, [c4[0], c4[2], c4[3]], 4)]],
      ['Перекривай попередній мазок наступним', 'Рухайся рядами згори вниз. Кожна нова дуга трохи ховає хвостик попередньої.', [swA(620, 170, .3, 250, 1, 0, [c4[1], c4[2], c4[1]], 5), swA(880, 430, 2, 260, -1, 0, [c4[0], c4[1], c4[0]], 6), swA(520, 640, -.4, 280, 1, 0, [c4[2], c4[3], c4[2]], 7), swA(130, 800, 1, 250, -1, 0, [c4[0], c4[1], c4[2]], 8), swA(860, 820, -2, 270, 1, 0, [c4[1], c4[0], c4[1]], 9)]],
      ['Додай кілька S-подібних ліній', 'Почни дугу в один бік, а посередині поверни в інший. Такі мазки з’єднують картину.', [swA(150, 1010, -.9, 220, 1, 1, [c4[2], c4[3], c4[1]], 10), swA(640, 1080, -.5, 220, -1, 1, [c4[0], c4[1], c4[3]], 11), swA(80, 150, .4, 220, 1, 0, [c4[3], c4[2], c4[1]], 12)]],
      ['Зупинись трохи раніше', 'Кілька пудрово-рожевих мазків там, де хочеться світла. Не виправляй вологу фарбу: сліди щетинок і є краса.', [swA(430, 330, .9, 170, 1, 0, [c4[3], '#F6D5D8', c4[2]], 13), swA(720, 960, 2.4, 160, -1, 0, [c4[3], '#F6D5D8', c4[2]], 14)]]] },
    { id: 'waves', name: 'Хвилі', intro: 'Плавні смуги, що перетікають одна в одну. Спокійна робота для того дня, коли хочеться тиші.', steps: [
      ['Накресли хвилясті лінії олівцем', 'Веди руку від плеча, а не від пальців. Нехай відстань між лініями буде різною.', [0, 1, 2, 3, 4, 5, 6].map(i => [(x, t) => pencil(x, line(i), t, 5), 420])],
      ['Замалюй кожну другу смугу', 'Плаский пензлик іде вздовж хвилі. Краї можна підрівняти тонким.', [bandAct(0, ['#6C1A2B', kc.b[0], '#86283C']), bandAct(2, ['#E6B0B8', kc.l, '#F3CDD1']), bandAct(4, ['#6C1A2B', kc.b[0], '#86283C'])]],
      ['Дай висохнути', 'Торкнися краю: якщо не липне, можна далі. Тоді сусідні кольори не змішаються на межі.', [[() => null, 900]]],
      ['Заповни решту', 'Між темною і світлою постав рожеву, а одну хвилю зроби авокадо. По сухому краю кольори не посіріють.', [bandAct(1, ['#CB4160', kc.r, '#E05F7A']), bandAct(3, ['#8B9652', kc.g, '#A5AF6C']), bandAct(5, ['#CB4160', kc.r, '#E05F7A']), bandAct(-1, ['#E6B0B8', kc.l, '#F3CDD1'])]],
      ['Уточни межі тонким пензликом', 'Проведи там, де край вийшов надто рваним. Але один-два нерівні місця залиш.', [1, 2, 3, 4, 5].map(i => [(x, t) => { const p = line(i); P.stroke(x, P.track(p), 9, ['#F6D9DB', kc.l], i, { t, edge: false, fine: 2 }); return tip(p, t); }, 520])]] },
    { id: 'hearts', name: 'Сердечка', intro: 'Кожне серце — це лише два мазки назустріч один одному.', steps: [
      ['Підготуй тло', 'Один спокійний колір. Дочекайся, поки він повністю висохне.', base(kc.l, 8)],
      ['Познач місця крапками', 'Олівцем, ледь помітно, у шаховому порядку. Так сердечка не збіжаться в один кут.', [[(x, t) => { x.fillStyle = 'rgba(95,75,82,.8)'; let i = 0; const A = [[500, 330], [230, 700], [760, 700], [230, 1060], [500, 890], [770, 1060], [130, 180], [870, 180]], n = t * A.length; let e = A[0]; for (const a of A) { if (i++ >= n) break; x.beginPath(); x.arc(a[0], a[1], 8, 0, 7); x.fill(); e = a; } return e; }, 1100]]],
      ['Зроби два мазки', 'Перший: від нижнього кінчика вгору й півколом до середини. Другий: те саме з іншого боку.', [hA(500, 330, 215, [kc.r, kc.m], 3, 2000)]],
      ['Повтори в інших відтінках', 'Не мий пензлик щоразу. Залишки попереднього кольору дають м’які переходи.', [hA(230, 700, 145, [kc.b[0], '#A13048'], 4, 800, -.1), hA(760, 700, 145, [kc.m, kc.r], 5, 800, .1), hA(230, 1060, 135, [kc.g, '#A5AF6C'], 6, 800), hA(770, 1060, 135, [kc.b[0], '#8E2C40'], 7, 800)]],
      ['Додай дрібні сердечка', 'Найтоншим пензликом: дві крапки поруч, зведені в одну точку.', [hA(500, 890, 62, [kc.r, '#E26A82'], 8, 420), hA(130, 180, 70, [kc.r, '#E26A82'], 9, 420, -.2), hA(870, 180, 70, [kc.b[0], '#8E2C40'], 10, 420, .2)]]] },
    { id: 'checker', name: 'Клітинка', intro: 'Чіткий ритм, який рятує, коли важко вигадати малюнок. Легкі нерівності роблять його ручним.', steps: [
      ['Почни зі світлого тла', 'Пудрово-рожевий. Темніші клітинки ляжуть зверху, тож світлі вже готові.', base(kc.l, 12)],
      ['Розкресли клітинки', 'На полотні 20 × 30 см зручна клітинка 4 або 5 см, на 15 × 15 см приблизно 3 см. Натискай на олівець легенько.', [1, 2, 3, 4].map(i => [(x, t) => pencil(x, Array.from({ length: 20 }, (_, j) => [i * 200, j / 19 * DH]), t), 260]).concat([1, 2, 3, 4, 5].map(j => [(x, t) => pencil(x, Array.from({ length: 20 }, (_, i) => [i / 19 * DW, j * 208.4]), t), 260]))],
      ['Зафарбуй через одну', 'Плаский пензлик сам тримає прямий край. Спершу межі клітинки, потім середина.', Array.from({ length: 30 }, (_, n) => [n % 5, Math.floor(n / 5)]).filter(([i, j]) => (i + j) % 2).map(([i, j]) => cA(i, j, kc.r))],
      ['Постав сердечка у світлих', 'Коли фарба висохне. Можна замінити їх зірочками, крапками чи першими літерами.', Array.from({ length: 30 }, (_, n) => [n % 5, Math.floor(n / 5)]).filter(([i, j]) => !((i + j) % 2)).map(([i, j]) => hA(i * 200 + 100, j * 208.4 + 106, 42, [kc.b[0], '#8E2C40'], i + j * 5, 170))]] },
    { id: 'lettering', name: 'Написи', intro: 'Слова роблять картину твоєю. Головне правило одне: пиши лише по сухій фарбі. Докладний гід є в розділі «Мистецтво напису».', steps: [
      ['Переконайся, що тло сухе', 'Торкнися краю пальцем: холодне й липке — ще рано. Густі мазки сохнуть довше за тонкі.', [[(x, t) => { if (t < 1) return null; P.tpl.swirls(x, DW, DH, ['#661828', kc.b[0], '#8E2C40', '#A13048'], 12, 1.35); return null; }, 300]]],
      ['Наміть рядки', 'Легка лінія олівцем під кожним рядком. Порахуй літери та знайди середину рядка.', [0, 1, 2].map(i => [(x, t) => { x.save(); x.strokeStyle = 'rgba(255,240,238,.65)'; x.lineWidth = 3; x.setLineDash([16, 12]); x.beginPath(); x.moveTo(130, 455 + i * 240); x.lineTo(130 + 740 * t, 455 + i * 240); x.stroke(); x.restore(); return [130 + 740 * t, 455 + i * 240]; }, 380])],
      ['Напиши начерк', 'Спочатку олівцем і легко. Слово можна пересунути, поки це лише олівець.', [letter(0, 'sketch')]],
      ['Обведи тонким пензликом', 'На темному тлі пудрово-рожевою, на світлому бургунді. Фарби зовсім трохи. Веди повільно, без натиску.', [letter(0, 'ink')]],
      ['Другий шар', 'Коли перший висохне, пройди ще раз. Колір стане щільним, а літери виразними.', [letter(0, 'bold')]]] }];
  function makeDemo(o) {
    const cv = $(o.cv), x = cv.getContext('2d'), buf = document.createElement('canvas'); buf.width = 800; buf.height = 1000; const b = buf.getContext('2d'); let D = o.list[0], step = 0, act = 0, t = 0, playing = false, raf = 0, last = 0;
    const clear = () => { b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = '#FDF9F2'; b.fillRect(0, 0, 800, 1000); b.setTransform(.8, 0, 0, .8, 0, 0); };
    const brush = (p, kind) => { if (!p || !kind) return; if (kind === 'pencil') { x.save(); x.translate(p[0], p[1]); x.rotate(.62); x.shadowColor = 'rgba(50,5,20,.3)'; x.shadowBlur = 14; x.shadowOffsetX = 12; x.shadowOffsetY = 10; x.fillStyle = '#E9D3B4'; x.beginPath(); x.moveTo(0, 0); x.lineTo(17, -56); x.lineTo(-17, -56); x.fill(); x.fillStyle = '#A98545'; x.fillRect(-17, -320, 34, 265); x.shadowColor = 'transparent'; x.fillStyle = '#BE9A58'; x.fillRect(-6, -320, 12, 265); x.fillStyle = '#4A2A30'; x.beginPath(); x.moveTo(0, 0); x.lineTo(5, -17); x.lineTo(-5, -17); x.fill(); x.restore(); return; } const k = kind === 'thin' ? .42 : 1; x.save(); x.translate(p[0], p[1]); x.rotate(.62); x.scale(k, kind === 'thin' ? .8 : 1); x.shadowColor = 'rgba(50,5,20,.35)'; x.shadowBlur = 18; x.shadowOffsetX = 16; x.shadowOffsetY = 12; { x.fillStyle = '#7A5638'; x.beginPath(); x.moveTo(-36, 6); x.quadraticCurveTo(0, 18, 36, 6); x.lineTo(30, -74); x.lineTo(-30, -74); x.fill(); x.shadowColor = 'transparent'; x.fillStyle = '#C9AE78'; x.fillRect(-31, -134, 62, 62); x.fillStyle = '#A98545'; x.fillRect(-31, -112, 62, 6); x.fillRect(-31, -94, 62, 6); x.fillStyle = '#5A1228'; x.beginPath(); x.moveTo(-28, -134); x.lineTo(28, -134); x.quadraticCurveTo(22, -260, 13, -430); x.lineTo(-13, -430); x.quadraticCurveTo(-22, -260, -28, -134); x.fill(); } x.restore(); };
    function show(withTool) { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(buf, 0, 0); x.setTransform(.8, 0, 0, .8, 0, 0); const a = D.steps[step][2][act]; if (a && t > 0) { const p = a[0](x, t); if (withTool) brush(p, o.tool(D.id, step)); } x.setTransform(1, 0, 0, 1, 0, 0); P.weave(x, 800, 1000, .05); }
    function build(to) { clear(); for (let s = 0; s < to; s++) D.steps[s][2].forEach(a => a[0](b, 1, true)); }
    const mark = () => { [...$(o.steps).children].forEach((li, i) => { const q = li.firstChild; i === step ? q.setAttribute('aria-current', 'step') : q.removeAttribute('aria-current'); }); $(o.play).textContent = playing ? 'Зупинити' : o.label; cv.setAttribute('aria-label', `${D.name}, крок ${step + 1}: ${D.steps[step][0]}`); };
    const stop = () => { playing = false; cancelAnimationFrame(raf); mark(); };
    function tick(now) { if (!playing) return; const a = D.steps[step][2][act]; t += Math.min(60, now - last) / a[1]; last = now;
      if (t >= 1) { a[0](b, 1, true); t = 0; act++; if (act >= D.steps[step][2].length) { if (step < D.steps.length - 1) { step++; act = 0; mark(); } else { act--; D.done = true; show(false); stop(); return; } } }
      show(true); raf = requestAnimationFrame(tick); }
    function goStep(s, whole) { stop(); step = s; act = 0; t = 0; build(whole ? s + 1 : s); D.done = whole && s === D.steps.length - 1; D.ready = whole; show(false); mark(); }
    function play(from) { if (calm.matches) { const s = from !== undefined ? from : (D.done ? 0 : Math.min(D.steps.length - 1, step + (D.ready ? 1 : 0))); goStep(s, true); return; }
      if (from !== undefined) goStep(from, false); else if (D.done) goStep(0, false); else if (D.ready) goStep(Math.min(step + 1, D.steps.length - 1), false); D.done = D.ready = false; playing = true; last = performance.now(); mark(); raf = requestAnimationFrame(tick); }
    function select(id) { stop(); D = o.list.find(d => d.id === id);
      $(o.steps).replaceChildren(...D.steps.map((s, i) => el('li', {}, el('button', { type: 'button', onclick: () => { play(i); if (innerWidth < 860) $(o.panel).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); } }, el('span', {}, s[3] ? el('i', { lang: 'en' }, s[3]) : null, el('b', {}, s[0]), s[1])))));
      if (o.onSelect) o.onSelect(D); goStep(D.steps.length - 1, true); }
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { if (playing && !e[0].isIntersecting) stop(); }).observe(cv); /* за межами екрана не малюємо */
    $(o.play).onclick = () => playing ? stop() : play(); $(o.again).onclick = () => play(0);
    return { select, play, buffer: buf, get state() { return { id: D.id, step, act, t, playing, done: !!D.done }; } };
  }
  const demo = makeDemo({ cv: 'demoCanvas', steps: 'demoSteps', play: 'demoPlay', again: 'demoAgain', panel: 'demoPanel', label: 'Показати рух пензлика', list: DEMOS, tool: (id, st) => id === 'lettering' ? ['brush', 'pencil', 'pencil', 'thin', 'thin'][st] : id === 'waves' && st === 0 || id === 'checker' && st === 1 || id === 'hearts' && st === 1 ? 'pencil' : id === 'waves' && st === 4 ? 'thin' : 'brush',
    onSelect: D => { $('demoTitle').textContent = D.name; $('demoIntro').textContent = D.intro; $('demoTabs').querySelectorAll('button').forEach(q => { const on = q.id === 'dt-' + D.id; q.setAttribute('aria-selected', String(on)); q.tabIndex = on ? 0 : -1; }); $('demoPanel').setAttribute('aria-labelledby', 'dt-' + D.id); } });
  const tabKeys = box => box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const b = [...box.querySelectorAll('[role=tab]')], n = b[(b.indexOf(document.activeElement) + d + b.length) % b.length]; e.preventDefault(); n.focus(); n.click(); });
  DEMOS.forEach(d => $('demoTabs').append(el('button', { type: 'button', role: 'tab', id: 'dt-' + d.id, 'aria-controls': 'demoPanel', onclick: () => demo.select(d.id) }, d.name))); tabKeys($('demoTabs'));
  const demoName = { swirls: 'завитки', waves: 'хвилі', hearts: 'сердечка', checker: 'клітинку', lettering: 'написи' };
  $('vidNote').textContent = LOCAL ? 'Твоя приватна добірка записів і те, на що варто звернути увагу. Звук і відтворення вмикаєш ти.' : 'Короткі нотатки з ілюстраціями цієї студії. До кожної є схожий рух пензлика вгорі. Кольори там різні, а ти бери свої: замість білого підійде пудрово-рожева №18.';
  /* Відео: вантажиться лише після натискання, одночасно грає одне, є повторна спроба */
  function player(v) {
    const msg = el('p', { class: 'vid-msg', role: 'status', hidden: true }), note = el('span'), again = el('button', { type: 'button', class: 'link', onclick: () => { msg.hidden = true; vd.load(); const p = vd.play(); if (p) p.catch(() => {}); } }, 'Спробувати ще раз'); msg.append(note, ' ', again);
    const say = (t, btn) => { note.textContent = t; again.hidden = !btn; msg.hidden = false; }; let slow;
    const vd = el('video', { controls: true, playsinline: '', 'webkit-playsinline': '', preload: 'none', poster: v.media.poster || `assets/art/${v.id}.jpg`, src: v.media.src, 'aria-label': v.title,
      onplay: () => document.querySelectorAll('video').forEach(o => { if (o !== vd) o.pause(); }), onwaiting: () => { clearTimeout(slow); slow = setTimeout(() => say('Інтернет повільний, відео ще завантажується…', false), 5000); }, onplaying: () => { clearTimeout(slow); msg.hidden = true; }, onpause: () => clearTimeout(slow),
      onerror: () => { clearTimeout(slow); say('Відео не відтворилося. Перевір інтернет або подивися рух пензлика нижче.', true); } });
    return el('div', {}, vd, msg);
  }
  const REFS = (CFG.references || []).filter(safeUrl); $('refsBox').hidden = !REFS.length;
  REFS.forEach(r => $('refs').append(el('li', {}, el('a', { class: 'link', href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.title), el('p', {}, [r.credit ? 'Автор: ' + r.credit : '', r.note || ''].filter(Boolean).join('. ')))));
  CFG.videos.forEach(v => { const real = mayShow(v.media), url = safeUrl(v.media);
    $('vids').append(el('li', { class: real ? 'has-video' : '' }, real ? player(v) : pic(v, 'v'),
      el('div', {}, el('h4', {}, v.title), el('p', {}, v.notes), real && v.media.credit ? el('p', { class: 'hint' }, 'Автор: ' + v.media.credit) : null, url ? el('a', { class: 'link link-src', href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Подивитися в автора') : null,
        el('button', { class: 'link', type: 'button', onclick: () => { demo.select(v.demo); $('techniques').querySelector('.tabs').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); demo.play(0); } }, `Показати ${demoName[v.demo]}`)))); });

  /* ── афірмації ── */
  const AFF = CFG.affirmations.flatMap(g => g.items.map((p, i) => ({ id: g.key + i, g: g.key, en: p[0], uk: p[1], mode: 'phrase' }))).concat(CFG.mottos.map((p, i) => ({ id: 'motto' + i, g: 'motto', en: p[0], uk: p[1], mode: 'motto' })), CFG.words.map((p, i) => ({ id: 'word' + i, g: 'word', en: p[0], uk: p[1], mode: 'words' })));
  CFG.inspirations.forEach(n => n.words.forEach(w => { if (Array.isArray(w)) AFF.push({ id: w[2], g: 'insp', en: w[0], uk: w[1], mode: 'phrase' }); }));
  const okList = v => Array.isArray(v) ? v : []; let favs = new Set(okList(store.get('favs', [])).filter(f => typeof f === 'string')), own = okList(store.get('own', [])).filter(o => o && typeof o.id === 'string' && str(o.en, 120).trim()).map(o => ({ id: o.id, en: str(o.en, 120), uk: str(o.uk, 120) })), aTag = 'all', pick = null; const allAff = () => AFF.concat(own.map(o => ({ ...o, g: 'own', mode: 'phrase' })));
  const heartSvg = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M12 20.5C5.5 15.8 2.8 12.3 2.8 8.7 2.8 5.9 4.9 4 7.3 4c2 0 3.7 1.1 4.7 3 1-1.900 2.700-3 4.700-3 2.400 0 4.500 1.900 4.500 4.700 0 3.600-2.700 7.100-9.200 11.800z'); s.append(p); return s; };
  function renderAff(keep) {
    const F = [['all', 'Усі 30'], ...CFG.affirmations.map(g => [g.key, g.uk]), ['motto', 'Девізи'], ['word', 'Слова'], ['fav', `Обране${favs.size ? ' ' + favs.size : ''}`], ['own', `Мої${own.length ? ' ' + own.length : ''}`]];
    $('affFilters').replaceChildren(...F.map(([k, n]) => el('button', { type: 'button', 'data-v': k, 'aria-pressed': String(aTag === k), onclick: () => { aTag = k; pick = null; renderAff(); $('affFilters').querySelector(`[data-v="${k}"]`).focus(); } }, n)));
    if (keep) return; const L = $('affList'), list = allAff().filter(a => aTag === 'all' ? !['motto', 'word', 'own', 'insp'].includes(a.g) : aTag === 'fav' ? favs.has(a.id) : a.g === aTag); L.textContent = '';
    if (!list.length) L.append(el('li', { class: 'empty' }, aTag === 'fav' ? 'Торкнися сердечка біля фрази, і вона чекатиме тебе тут.' : 'Тут житимуть твої власні фрази. Напиши першу нижче.'));
    list.forEach(a => { const isUk = /[а-яіїєґ]/i.test(a.en); L.append(el('li', { class: a.id === pick ? 'pick' : '', 'data-id': a.id }, el('div', {}, el('p', { class: 'en', lang: isUk ? 'uk' : 'en' }, a.en), a.uk ? el('p', { class: 'uk' }, a.uk) : null),
      el('button', { class: 'fav', type: 'button', 'aria-pressed': String(favs.has(a.id)), 'aria-label': `В обране: ${a.en}`, onclick: e => { favs.has(a.id) ? favs.delete(a.id) : favs.add(a.id); store.set('favs', [...favs]); e.currentTarget.setAttribute('aria-pressed', String(favs.has(a.id))); if (aTag === 'fav') renderAff(); else renderAff(true); renderPick(); } }, heartSvg()),
      el('div', { class: 'row' }, el('button', { class: 'link', type: 'button', onclick: () => toCanvas(a) }, 'На полотно'), a.g === 'own' ? el('button', { class: 'link', type: 'button', onclick: () => { own = own.filter(o => o.id !== a.id); favs.delete(a.id); store.set('own', own); store.set('favs', [...favs]); renderAff(); renderPick(); } }, 'Видалити') : null))); });
  }
  $('affRandom').onclick = () => { const l = AFF.filter(a => a.mode === 'phrase' && a.g !== 'insp'); let a; do a = l[Math.floor(Math.random() * l.length)]; while (a.id === pick); pick = a.id; aTag = a.g; renderAff(); $('affList').querySelector('.pick').scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); };
  $('ownForm').addEventListener('submit', e => { e.preventDefault(); const t = $('ownText').value.trim(); if (!t) return; own.push({ id: 'own' + Date.now(), en: t, uk: $('ownTr').value.trim() }); store.set('own', own); e.target.reset(); aTag = 'own'; renderAff(); renderPick(); toast('Фразу збережено'); });
  function toCanvas(a) { setMode(a.mode); if (a.mode === 'words') { const i = CFG.words.findIndex(w => w[0] === a.en); if (!hasWord(i)) toggleWord(i, true); } else putText(a); commit(); renderPick(); openTab('tabTxt'); go('studio'); toast('Слова вже на полотні'); }

  /* ── студія ── */
  const CW = 1200, FMT = { classic: { h: 1800, cm: '20 × 30 см', px: [[1200, 1800], [800, 1200], [600, 900]], file: '20x30' }, mini: { h: 1200, cm: '15 × 15 см', px: [[1200, 1200], [800, 800], [600, 600]], file: '15x15' } }, HH = s => FMT[s.fmt].h, TPL = [['swirls', 'Завитки'], ['waves', 'Хвилі'], ['hearts', 'Сердечка'], ['stripes', 'Смуги'], ['checker', 'Клітинка'], ['wavy', 'Хвиляста шахівниця'], ['leaves', 'Листя'], ['bigheart', 'Велике серце'], ['solid', 'Один колір']];
  const PALS = [['Винна троянда', ['#6E1730', '#8F2C4A', '#C4607D', '#E9B1BC']], ['Пудровий ранок', ['#E8B4BC', '#F3D3D4', '#FBEEEA', '#C77C8E']], ['Вишня з молоком', ['#B3122B', '#EE8FA6', '#FBF1EC', '#7A0F22']], ['Зимова ніч', ['#13294F', '#2F5C94', '#86ABD2', '#F1F5F8']], ['Лаванда', ['#6F66AE', '#A79FDA', '#DCD7F0', '#F5F0E6']], ['Олива й персик', ['#4E0F1F', '#C98080', '#E9C6A0', '#6A6428']], ['Малиновий захід', ['#A31550', '#E0578A', '#F2945E', '#FBD9C2']], ['Кремовий аркуш', ['#F6EDE0', '#EBD9C8', '#E3B7B5', '#A98545']]];
  const INKS = [['p18', 'Пудрово-рожевий №18'], ['p22', 'Бургунді №22'], ['p09', 'Рожевий №09'], ['p47', 'Авокадо №47'], ['#FFFBF5', 'Білий, лише цифровий'], ['#E2C48A', 'Золотавий, лише цифровий'], ['#2A0911', 'Темний, лише цифровий'], ['#13294F', 'Синій, лише цифровий']].map(([c, n]) => [hue(c).toLowerCase(), n]);
  let uid = 1; const item = (text, x = .5, y = .5, size = 150, extra = {}) => ({ id: 'i' + Date.now().toString(36) + uid++, text, x, y, size, rot: 0, ...extra });
  const fresh = () => ({ v: 1, fmt: 'classic', tpl: 'swirls', colors: ['p22', 'p09+p22', 'p09', 'p09+p18'].map(hue), scale: 1.1, seed: 11, detail: false, font: 'shantell', ink: INKS[0][0], fx: 'dab', mode: 'phrase', lang: 'en',
    sets: { phrase: [item('Dream big,\nstart small.', .5, .48, 160, { ref: 'dream1', role: 'main' })], motto: [item('Dream.\nBelieve.\nBecome.', .5, .48, 200, { ref: 'motto0', role: 'main' })], words: [item('Dream', .34, .2, 150, { w: 0 }), item('Create', .64, .5, 150, { w: 2 }), item('Shine', .38, .8, 150, { w: 5 })] } });
  /* збережене могло пошкодитися: беремо лише те, що має сенс */
  const one = (v, list, d) => list.includes(v) ? v : d;
  function mend(s) { try {
    if (!s || s.v !== 1 || !s.sets) return null; const f = fresh(), fixItem = i => ({ ...item(str(i.text, 200), num(i.x, .04, .96, .5), num(i.y, .03, .97, .5), num(i.size, 40, 420, 150)), rot: num(i.rot, -30, 30, 0), ...(str(i.id, 40) ? { id: str(i.id, 40) } : {}), ...(i.ref ? { ref: str(i.ref, 40) } : {}), ...(i.role ? { role: str(i.role, 8) } : {}), ...(Number.isInteger(i.w) && CFG.words[i.w] ? { w: i.w } : {}) });
    const sets = {}; ['phrase', 'motto', 'words'].forEach(m => { sets[m] = Array.isArray(s.sets[m]) ? s.sets[m].filter(i => i && typeof i.text === 'string').slice(0, 30).map(fixItem) : f.sets[m]; });
    return { v: 1, fmt: one(s.fmt, Object.keys(FMT), 'classic'), tpl: one(s.tpl, TPL.map(t => t[0]), f.tpl), colors: f.colors.map((c, i) => HEX.test((s.colors || [])[i]) ? s.colors[i] : c), scale: num(s.scale, .5, 2, 1), seed: Math.round(num(s.seed, 0, 99999, 11)), detail: !!s.detail, font: one(s.font, FONTS.map(q => q.id), f.font), ink: HEX.test(s.ink) ? s.ink : f.ink, fx: one(s.fx, ['none', 'shadow', 'dab'], f.fx), mode: one(s.mode, ['phrase', 'motto', 'words'], f.mode), lang: one(s.lang, ['en', 'uk', 'both'], f.lang), sets };
  } catch { return null; } }
  let S = mend(store.get('studio', null)) || fresh();
  let sel = null, hist = [JSON.stringify(S)], hp = 0; const items = () => S.sets[S.mode], cur$ = () => items().find(i => i.id === sel) || null; sel = items()[0] ? items()[0].id : null;
  const fontOf = s => FONTS.find(f => f.id === s.font);

  const cv = $('stCanvas'), cx = cv.getContext('2d') || document.createElement('canvas').getContext('2d'), bg = document.createElement('canvas'); bg.width = 800; bg.height = HH(S) * 2 / 3; let bgKey = '';
  function* paintBg(ctx, s) { yield* P.gen[s.tpl](ctx, CW, HH(s), s.colors.slice(), s.seed, s.scale, s.detail); P.weave(ctx, CW, HH(s), .07); }
  /* тло ескізу: швидке з’являється одразу, складне домальовується на очах і не блокує сторінку */
  let job = null, jobRaf = 0; const jobStep = () => { jobRaf = 0; if (!job) return; try { if (job(12)) job = null; else jobRaf = requestAnimationFrame(jobStep); compose(); } catch (e) { paintFail(e); } };
  const finishBg = () => { if (job) { job(Infinity); job = null; cancelAnimationFrame(jobRaf); jobRaf = 0; compose(); } };
  function layout(ctx, it, s) {
    const f = fontOf(s), CH = HH(s); let size = it.size; const max = CW - 110; let lines; const set = () => { ctx.font = `${f.w} ${size}px ${f.css}, cursive`; };
    for (let k = 0; k < 14; k++) { set(); lines = []; for (const raw of it.text.split('\n')) { let l = ''; for (const w of raw.split(/\s+/).filter(Boolean)) { const n = l ? l + ' ' + w : w; if (l && ctx.measureText(n).width > max) { lines.push(l); l = w; } else l = n; } lines.push(l); }
      const wide = Math.max(...lines.map(l => ctx.measureText(l).width)), tall = lines.length * size * f.lh; if (wide <= max && tall <= CH - 100) break; size *= Math.max(.6, Math.min(.96, max / wide, (CH - 100) / tall)); }
    const w = Math.max(60, ...lines.map(l => ctx.measureText(l).width)), lh = size * f.lh; return { lines, size, lh, w, h: lines.length * lh };
  }
  function drawItem(ctx, it, s) {
    if (!it.text.trim()) return { w: 200, h: 120 }; const L = layout(ctx, it, s), dark = P.lum(s.ink) < .3; ctx.save(); ctx.translate(it.x * CW, it.y * HH(s)); ctx.rotate(it.rot * Math.PI / 180); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const y0 = -L.h / 2 + L.lh / 2;
    if (s.fx === 'dab') { const c = s.colors.slice().sort((a, b) => P.lum(a) - P.lum(b)), k = dark ? P.hex(P.lum(c[3]) > .5 ? c[3] : PAINT.p18.hex) : P.hex(P.lum(c[0]) < .06 ? c[0] : '#4A0F22');
      L.lines.forEach((l, i) => { if (!l) return; const w = ctx.measureText(l).width + L.size * 1.5; P.stroke(ctx, P.path(-w / 2, y0 + i * L.lh + L.size * .05, -.012, [[w, .024 / w]], L.size * .09), L.lh * 1.08, [P.shade(k, -.07), k, P.shade(k, .06)], 31 + i, { edge: false, rag: 5 }); }); ctx.globalAlpha = 1; }
    L.lines.forEach((l, i) => { const y = y0 + i * L.lh; if (s.fx === 'shadow') { const d = L.size * .035; ctx.fillStyle = dark ? 'rgba(255,248,240,.75)' : 'rgba(45,4,18,.72)'; for (let q = 1; q <= 4; q++) ctx.fillText(l, d * q / 2, y + d * q / 2); } ctx.fillStyle = s.ink; ctx.fillText(l, 0, y); }); ctx.restore(); return L;
  }
  async function renderTo(canvas, s) { const c = canvas.getContext('2d'); if (!c) throw new Error('canvas-memory'); c.save(); c.setTransform(canvas.width / CW, 0, 0, canvas.height / HH(s), 0, 0); await P.calmly(paintBg(c, s), canvas); s.sets[s.mode].forEach(i => drawItem(c, i, s)); c.restore(); }
  /* iOS може звільнити пам’ять полотна у фоні: тоді воно прозоре */
  const blank = c => { try { return c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] === 0; } catch { return false; } };
  const dims = {};
  const paintFail = e => { LOG.add(`полотно: ${e.name} ${e.message}`); bgKey = ''; job = null; $('stFail').hidden = false; };
  function draw() { try { drawNow(); $('stFail').hidden = true; } catch (e) { paintFail(e); } }
  $('stFailBtn').onclick = () => { bgKey = ''; draw(); };
  function drawNow() {
    const key = JSON.stringify([S.fmt, S.tpl, S.colors, S.scale, S.seed, S.detail]); if (key !== bgKey) { bgKey = key; cancelAnimationFrame(jobRaf); jobRaf = 0; bg.width = 800; bg.height = HH(S) * 2 / 3; if (cv.height !== bg.height) cv.height = bg.height; $('stage').classList.toggle('mini', S.fmt === 'mini'); const b = bg.getContext('2d'); b.setTransform(2 / 3, 0, 0, 2 / 3, 0, 0); job = P.pace(paintBg(b, clone(S)), bg); if (job(40)) job = null; else jobRaf = requestAnimationFrame(jobStep); }
    compose();
  }
  function compose() {
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(bg, 0, 0); cx.setTransform(2 / 3, 0, 0, 2 / 3, 0, 0);
    const box = $('stItems'), live = new Set(); items().forEach((it, n) => { const L = dims[it.id] = drawItem(cx, it, S); live.add(it.id); let b = box.querySelector(`[data-id="${it.id}"]`); if (!b) { b = handle(it.id); } if (box.children[n] !== b) box.insertBefore(b, box.children[n] || null);
      b.style.cssText = `left:${it.x * 100}%;top:${it.y * 100}%;width:${L.w / CW * 100}%;height:${L.h / HH(S) * 100}%;--r:${it.rot}deg`; b.className = 'it' + (it.id === sel ? ' sel' : ''); b.setAttribute('aria-label', `Напис «${it.text.replace(/\n/g, ' ')}». Стрілки рухають його`); });
    [...box.children].forEach(b => { if (!live.has(b.dataset.id)) b.remove(); });
  }
  let certBg = null, textT = 0; const textCommit = () => { clearTimeout(textT); textT = setTimeout(() => commit(), 700); }; /* на iPhone поле не втрачає фокус від дотику до кнопки, тому зберігаємо й під час набору */
  let rq = 0; const later = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; draw(); }); }, laterBg = debounce(() => draw(), 90);
  function commit(full) { clearTimeout(textT); const j = JSON.stringify(S); if (j !== hist[hp]) { hist = hist.slice(0, hp + 1); hist.push(j); if (hist.length > 60) hist.shift(); hp = hist.length - 1; store.set('studio', S); if (!$('undoBar').hidden) hideUndo(); } sync(); if (full) renderPick(); }
  const load = j => { S = JSON.parse(j); if (!$('undoBar').hidden) hideUndo(); if (!cur$()) sel = items()[0] ? items()[0].id : null; store.set('studio', S); sync(); renderPick(); };
  const flush = () => { if (JSON.stringify(S) !== hist[hp]) commit(); };
  const undo = () => { flush(); if (hp > 0) load(hist[--hp]); }, redo = () => { flush(); if (hp < hist.length - 1) load(hist[++hp]); };
  $('undo').onclick = undo; $('redo').onclick = redo; $('reset').onclick = () => { S = fresh(); sel = items()[0].id; commit(true); toast('Полотно знову чисте. Повернути все можна кнопкою «Назад»'); };
  /* ── формат полотна ──
     Написи зберігають частку висоти й розмір, тому не розтягуються; що не вміщується, підсувається.
     Розташування для кожного формату пам’ятаємо, тож повернення назад точне. */
  const posMemo = { classic: {}, mini: {} };
  function applyFmt(f) { if (!FMT[f] || f === S.fmt) return false; const all = () => [].concat(S.sets.phrase, S.sets.motto, S.sets.words); all().forEach(i => { posMemo[S.fmt][i.id] = [i.text, i.x, i.y, i.size, i.rot]; }); S.fmt = f;
    all().forEach(i => { const m = posMemo[f][i.id]; if (m && m[0] === i.text) { i.x = m[1]; i.y = m[2]; i.size = m[3]; i.rot = m[4]; return; } if (i.w !== undefined) i.size = Math.max(40, Math.round(i.size * (f === 'mini' ? .85 : 1 / .85))); const L = layout(cx, i, S); dims[i.id] = L; clampP(i); });
    const main = S.sets[S.mode].find(i => i.role === 'main'), sub = S.sets[S.mode].find(i => i.role === 'sub'); if (main && sub && !posMemo[f][sub.id]) { const CH = HH(S), a = layout(cx, main, S).h / CH, b = layout(cx, sub, S).h / CH; if (main.y + a / 2 + b > .97) main.y = Math.max(a / 2 + .03, .95 - b - a / 2); sub.y = Math.min(.97 - b / 2, main.y + a / 2 + b / 2 + .015); } return true; }
  $('stFmt').querySelectorAll('button').forEach(b => { b.onclick = () => { flush(); if (applyFmt(b.dataset.v)) { commit(); offerUndo(`Полотно тепер ${FMT[S.fmt].cm}`); } }; });
  /* смужка «Повернути»: один дотик скасовує щойно зроблену велику зміну */
  let ubT = 0, ubAt = -1; function offerUndo(msg) { $('toast').classList.remove('on'); ubAt = hp; $('undoMsg').textContent = msg; $('undoBar').hidden = false; clearTimeout(ubT); ubT = setTimeout(hideUndo, 8000); }
  function hideUndo() { clearTimeout(ubT); $('undoBar').hidden = true; } $('undoBtn').onclick = () => { if (hp === ubAt) undo(); hideUndo(); };
  $('grid').onclick = e => { const g = $('stGrid'); g.hidden = !g.hidden; e.currentTarget.setAttribute('aria-pressed', String(!g.hidden)); };
  $('studio').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.target.matches('textarea,input:not([type=range])')) { e.preventDefault(); e.shiftKey ? redo() : undo(); } });
  /* напис, що вміщується на полотні, не виходить за край і не обрізається у PNG */
  const clampP = it => { const CH = HH(S), L = dims[it.id] || { w: 0, h: 0 }, a = it.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), q = Math.abs(Math.sin(a)), hx = Math.min(.5, Math.max(.04, ((L.w * c + L.h * q) / 2 + 14) / CW)), hy = Math.min(.5, Math.max(.03, ((L.w * q + L.h * c) / 2 + 4) / CH)); it.x = Math.min(1 - hx, Math.max(hx, it.x)); it.y = Math.min(1 - hy, Math.max(hy, it.y)); };
  const select = id => { sel = id; syncText(); later(); };
  const keyCommit = debounce(() => commit(), 350);
  const move = (it, dx, dy) => { it.x += dx; it.y += dy; clampP(it); later(); };
  function handle(id) {
    const b = el('button', { type: 'button', 'data-id': id }); let d = null;
    b.addEventListener('pointerdown', e => { if (e.button) return; const it = items().find(i => i.id === id), r = $('stage').getBoundingClientRect(); d = { it, r, x: e.clientX, y: e.clientY, ix: it.x, iy: it.y, moved: false }; try { b.setPointerCapture(e.pointerId); } catch { /* ok */ } select(id); });
    b.addEventListener('pointermove', e => { if (!d) return; const dx = (e.clientX - d.x) / d.r.width, dy = (e.clientY - d.y) / d.r.height; if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return; d.moved = true; d.it.x = d.ix + dx; d.it.y = d.iy + dy; const mid = Math.abs(d.it.x - .5) < .014; if (mid) d.it.x = .5; $('stMid').hidden = !mid; clampP(d.it); later(); });
    const up = () => { if (d && d.moved) commit(); d = null; $('stMid').hidden = true; }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('focus', () => { if (sel !== id) select(id); }); b.addEventListener('dblclick', () => { openTab('tabTxt'); $('stText').focus(); });
    b.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], it = items().find(i => i.id === id); if (k) { e.preventDefault(); const q = e.shiftKey ? .05 : .01; move(it, k[0] * q, k[1] * q * CW / HH(S)); keyCommit(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeItem(id); } });
    return b;
  }
  let wiped = false; const keep = () => { if (!wiped && JSON.stringify(S) !== hist[hp]) store.set('studio', S); };
  addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); else if (blank(cv) || blank(bg)) { bgKey = ''; draw(); certBg = null; drawCert(); } });
  function removeItem(id) { S.sets[S.mode] = items().filter(i => i.id !== id); sel = items()[0] ? items()[0].id : null; commit(true); }

  /* панелі */
  const ctlTabs = document.querySelector('.tabs-st'); const openTab = id => ctlTabs.querySelectorAll('[role=tab]').forEach(t => { const on = t.id === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; $(t.getAttribute('aria-controls')).hidden = !on; }); ctlTabs.querySelectorAll('[role=tab]').forEach(t => { t.onclick = () => openTab(t.id); }); tabKeys(ctlTabs);
  TPL.forEach(([k, n]) => { const c = el('canvas', { width: 180, height: 180, 'aria-hidden': 'true' }); $('stTpl').append(el('button', { type: 'button', 'data-v': k, onclick: () => { S.tpl = k; commit(); } }, c, n)); });
  let thRaf = 0, thumbKey = ''; const thumbs = debounce(() => { const k = S.colors.join(); if (k === thumbKey) return; thumbKey = k; cancelAnimationFrame(thRaf); let now = null; const g = P.pace((function* (c) { for (const b of $('stTpl').querySelectorAll('button')) { now = b.firstChild; const x = now.getContext('2d'); x.setTransform(.3, 0, 0, .3, 0, 0); yield* P.gen[b.dataset.v](x, 600, 600, c, 5, .85, false); } })(S.colors.slice()), () => now); const go = () => guard('мініатюри', () => { if (!job && g(16)) return; thRaf = requestAnimationFrame(go); }); go(); }, 120);
  $('stScale').oninput = e => { S.scale = +e.target.value; laterBg(); }; $('stScale').onchange = () => commit(); $('stDetail').onchange = e => { S.detail = e.target.checked; commit(); }; $('stSeed').onclick = () => { S.seed = S.seed % 9973 + 7; commit(); };
  const palBtn = (n, c, lang) => el('button', { type: 'button', 'data-v': c.join(), onclick: () => { S.colors = c.slice(); commit(); } }, el('span', {}, ...c.map(h => el('i', { style: `background:${h}` }))), lang ? el('b', { lang }, n) : n);
  CFG.palettes.forEach(p => $('stPalsKit').append(palBtn(p.name, p.colors.map(hue), 'en'))); PALS.forEach(([n, c]) => $('stPals').append(palBtn(n, c)));
  ['Основа', 'Другий', 'Третій', 'Акцент'].forEach((n, i) => $('stCols').append(el('label', {}, el('input', { type: 'color', 'data-i': String(i), oninput: e => { S.colors[i] = e.target.value; laterBg(); }, onchange: () => commit() }), n)));
  $('stShuffle').onclick = () => { S.colors.push(S.colors.shift()); commit(); };
  FONTS.forEach(f => $('stFonts').append(el('button', { type: 'button', 'data-v': f.id, style: `font-family:${f.css};font-weight:${f.w}`, onclick: async () => { S.font = f.id; commit(); await loadFont(f); draw(); } }, f.name)));
  INKS.forEach(([c, n]) => $('stInks').append(el('button', { type: 'button', 'data-v': c, style: `background:${c}`, 'aria-label': n, title: n, onclick: () => { S.ink = c; commit(); } })));
  $('stInks').append(el('input', { type: 'color', id: 'stInk', 'aria-label': 'Свій колір напису', oninput: e => { S.ink = e.target.value; later(); }, onchange: () => commit() }));
  $('stFx').querySelectorAll('button').forEach(b => { b.onclick = () => { S.fx = b.dataset.v; commit(); }; });

  /* напис */
  const langText = (a, l) => l === 'uk' ? (a.uk || a.en) : a.en, stack = t => t.replace(/\.\s+/g, '.\n');
  function putText(a) { const L = S.lang, motto = S.mode === 'motto', f = t => motto ? stack(t) : t; const keep = items().filter(i => !i.role), old = items().find(i => i.role === 'main'), t = f(langText(a, L === 'both' ? 'en' : L)), big = motto ? 200 : t.length < 24 ? 170 : t.length < 34 ? 145 : 125;
    const m = item(t, old ? old.x : .5, old ? old.y : .48, old && old.ref === a.id ? old.size : big, { ref: a.id, role: 'main', rot: old ? old.rot : 0 }); const out = [m];
    if (L === 'both' && a.uk) { cx.save(); const CH = HH(S), h = layout(cx, m, S).h / CH; m.y = Math.min(m.y, (S.fmt === 'mini' ? .88 : .84) - h / 2 - .08); m.y = Math.max(m.y, h / 2 + .04); out.push(item(motto ? a.uk : a.uk, m.x, Math.min(.92, m.y + h / 2 + .075), motto ? 78 : 72, { ref: a.id, role: 'sub' })); cx.restore(); }
    S.sets[S.mode] = out.concat(keep); sel = m.id; }
  const hasWord = i => S.sets.words.some(w => w.w === i), SPOTS = [[.34, .16], [.66, .28], [.3, .4], [.68, .52], [.34, .64], [.66, .76], [.32, .88], [.7, .08]];
  function toggleWord(i, on) { if (!on) { S.sets.words = S.sets.words.filter(w => w.w !== i); if (!cur$()) sel = items()[0] ? items()[0].id : null; return; } const free = SPOTS.slice().sort((a, b) => { const d = q => Math.min(9, ...S.sets.words.map(w => Math.hypot(w.x - q[0], (w.y - q[1]) * 1.5))); return d(b) - d(a); })[0]; const it = item(wordText(i), free[0], free[1], S.lang === 'both' ? 110 : 150, { w: i }); S.sets.words.push(it); sel = it.id; }
  const wordText = i => S.lang === 'both' ? CFG.words[i].join('\n') : CFG.words[i][S.lang === 'uk' ? 1 : 0];
  function setMode(m) { S.mode = m; sel = items()[0] ? items()[0].id : null; }
  $('stMode').querySelectorAll('button').forEach(b => { b.onclick = () => { setMode(b.dataset.v); commit(true); }; });
  $('stLang').querySelectorAll('button').forEach(b => { b.onclick = () => { S.lang = b.dataset.v; S.sets.words.forEach(w => { if (w.w !== undefined) w.text = wordText(w.w); }); if (S.mode !== 'words') { const m = items().find(i => i.role === 'main'), a = m && allAff().find(q => q.id === m.ref); if (a) putText(a); } commit(true); }; });
  function renderPick() {
    const B = $('stPick'); B.textContent = ''; const main = items().find(i => i.role === 'main');
    if (S.mode === 'phrase') { const s = el('select', { 'aria-label': 'Вибрати афірмацію', onchange: e => { const a = allAff().find(q => q.id === e.target.value); if (a) { putText(a); commit(true); } } }, el('option', { value: '' }, 'Обери афірмацію')); const add = (n, l) => { if (l.length) s.append(el('optgroup', { label: n }, ...l.map(a => el('option', { value: a.id }, S.lang === 'uk' ? langText(a, 'uk') : a.en)))); }; const ph = allAff().filter(a => a.mode === 'phrase'); add('Обране', ph.filter(a => favs.has(a.id))); add('Мої фрази', ph.filter(a => a.g === 'own' && !favs.has(a.id))); add('З картин', ph.filter(a => a.g === 'insp' && !favs.has(a.id))); CFG.affirmations.forEach(g => add(g.uk, ph.filter(a => a.g === g.key && !favs.has(a.id)))); s.value = main && allAff().some(a => a.id === main.ref) ? main.ref : ''; B.append(s); }
    else { const box = el('div', { class: 'chips' }); if (S.mode === 'motto') AFF.filter(a => a.g === 'motto').forEach(a => box.append(el('button', { type: 'button', 'aria-pressed': String(!!main && main.ref === a.id), onclick: () => { putText(a); commit(true); } }, langText(a, S.lang === 'uk' ? 'uk' : 'en')))); else CFG.words.forEach((w, i) => box.append(el('button', { type: 'button', 'data-w': String(i), 'aria-pressed': String(hasWord(i)), onclick: () => { toggleWord(i, !hasWord(i)); commit(true); $('stPick').querySelector(`[data-w="${i}"]`).focus(); } }, w[S.lang === 'uk' ? 1 : 0]))); B.append(box); }
  }
  function syncText() { const it = cur$(); $('stEdit').hidden = !it; if (it) { if ($('stText').value !== it.text) $('stText').value = it.text; $('stSize').value = it.size; $('stRot').value = it.rot; }
    $('stChips').replaceChildren(...(items().length > 1 ? items().map(i => el('button', { type: 'button', 'aria-pressed': String(i.id === sel), onclick: () => select(i.id) }, (i.text.replace(/\n/g, ' ') || 'порожній').slice(0, 22))) : [])); }
  $('stText').oninput = e => { const i = cur$(); if (i) { i.text = e.target.value; later(); textCommit(); } }; $('stText').onchange = () => commit(); $('stSize').oninput = e => { const i = cur$(); if (i) { i.size = +e.target.value; later(); } }; $('stSize').onchange = () => commit(); $('stRot').oninput = e => { const i = cur$(); if (i) { i.rot = +e.target.value; later(); } }; $('stRot').onchange = () => commit();
  document.querySelectorAll('.nudge button').forEach(b => { b.onclick = () => { const i = cur$(); if (!i) return; if (b.dataset.n === 'c') { i.x = .5; i.y = .5; later(); } else { const k = { l: [-.03, 0], r: [.03, 0], u: [0, -.02], d: [0, .02] }[b.dataset.n]; move(i, ...k); } commit(); }; });
  $('stDel').onclick = () => { if (sel) removeItem(sel); }; $('stAdd').onclick = () => { const i = item('Мої слова', .5, items().some(q => Math.abs(q.y - .8) < .08) ? .2 : .8, 110); items().push(i); sel = i.id; commit(true); $('stText').focus(); $('stText').select(); };

  /* чи губиться напис на головних кольорах тла */
  function lowContrast() { const m = { solid: 1, hearts: 1, leaves: 1, checker: 2, wavy: 2 }[S.tpl] || 4, u = S.colors.slice(0, m); return u.filter(c => P.contrast(c, S.ink) < 2.2).length / u.length >= (m === 4 ? .5 : .3); }
  /* чим написати це справжньою фарбою */
  const inkWord = () => { const ps = paints(), r = ps.length ? P.recipe(S.ink, ps) : null; if (!r) return 'На справжньому полотні напиши слова найтоншим пензликом'; const n = r.parts.map(p => short(p[2])).join(' + '); return r.d > 17 ? `Такого кольору в наборі немає. Найближчий для напису: ${n}, найтоншим пензликом` : `На справжньому полотні напиши це так: ${n}, найтоншим пензликом`; };
  function sync() {
    draw(); thumbs(); press($('stTpl'), S.tpl); press($('stPals'), S.colors.join()); press($('stPalsKit'), S.colors.join()); press($('stFmt'), S.fmt); $('stPx').textContent = `Файл ${FMT[S.fmt].px[0].join(' × ')} пікселів, пропорції полотна ${FMT[S.fmt].cm}.`; press($('stFonts'), S.font); press($('stInks'), S.ink.toLowerCase()); press($('stFx'), S.fx); press($('stMode'), S.mode); press($('stLang'), S.lang);
    $('stScale').value = S.scale; $('stDetail').checked = S.detail; $('stInk').value = S.ink; $('stCols').querySelectorAll('input').forEach((c, i) => { c.value = S.colors[i]; }); $('undo').disabled = hp === 0; $('redo').disabled = hp >= hist.length - 1; syncText();
    $('stHint').textContent = S.fx !== 'dab' && lowContrast() ? 'Напис може загубитися на цьому тлі. Спробуй інший колір або «На мазку».' : inkWord() + '.';
    cv.setAttribute('aria-label', `Ескіз ${FMT[S.fmt].cm}: ${TPL.find(t => t[0] === S.tpl)[1].toLowerCase()}, напис: ${items().map(i => i.text.replace(/\n/g, ' ')).join('; ') || 'без напису'}`); drawPlan(); drawCert();
  }

  /* план: рецепти кольорів із наявних фарб + кроки */
  const TSTEPS = { swirls: ['Зафарбуй полотно основним кольором і дай підсохнути.', 'Набирай два відтінки на один пензлик і клади завитки рядами згори вниз.'], waves: ['Легко накресли хвилі олівцем.', 'Зафарбуй смуги через одну, дай їм висохнути, потім заповни решту.'], hearts: ['Зафарбуй тло основним кольором і повністю висуши.', 'Постав сердечка двома мазками кожне: від кінчика вгору й до середини.'], stripes: ['Зафарбуй тло основним кольором.', 'Веди смуги згори вниз одним довгим рухом. Легка хвилястість лише прикрасить.'], checker: ['Зафарбуй усе світлішим кольором і розкресли клітинки.', 'Зафарбуй клітинки через одну пласким пензликом.'], wavy: ['Вкрий полотно світлішим кольором, висуши й накресли хвилясті лінії впоперек і майже рівні вздовж.', 'Зафарбуй клітинки через одну середнім пласким пензликом.'], leaves: ['Вкрий полотно спокійним тлом і повністю висуши.', 'Проведи стебла тонким пензликом, а листки став одним натиском: кінчик, притиск, плавно відпусти.'], bigheart: ['Накресли велике серце, а всередині ще кілька, одне в одному.', 'Заповнюй смуги від світлої середини до темного краю, потім додай тло навколо.'], solid: ['Нанеси фарбу широкими мазками в різних напрямках.', 'Поки фарба волога, не розгладжуй її: фактура стане частиною картини.'] };
  const short = n => n.replace(/\s*(акрил|фарба)\s*/i, ' ').trim().toLowerCase();
  const drawPlan = debounce(() => {
    const ps = paints(), used = [...new Set(S.tpl === 'solid' ? (S.detail ? [S.colors[0], S.colors[3]] : [S.colors[0]]) : S.colors)], miss = [];
    $('planCols').replaceChildren(...used.map(c => { const r = P.recipe(c, ps), far = !r || r.d > 17; if (far) miss.push(c); return el('li', {}, el('span', { class: 'dot', style: `background:${c}` }), r ? el('span', { class: 'dot', style: `background:${r.hex}`, title: 'Що вийде з твоїх фарб' }) : null, el('span', {}, r ? r.parts.map(p => r.parts.length > 1 ? `${short(p[2])} × ${p[1]}` : short(p[2])).join(' + ') : 'Познач фарби у списку матеріалів', el('small', {}, !r ? '' : far ? 'цифровий колір; ліворуч він, праворуч найближче з твоїх фарб' : r.parts.length > 1 ? 'частини; друга пляма — приблизна суміш' : 'просто з баночки'))); }));
    const t = TSTEPS[S.tpl].slice(); t.unshift(miss.length ? `Візьми полотно ${FMT[S.fmt].cm}. Деяких цифрових відтінків у наборі немає, тож змішай найближчі, по краплі на палітрі.` : `Візьми полотно ${FMT[S.fmt].cm} і змішай кольори за рецептами поруч, по краплі на палітрі.`); if (S.detail) t.push('Дрібні деталі додай тонким пензликом, коли шар під ними висохне.'); t.push('Зафарбуй торці полотна й залиш, доки все повністю не висохне. Густі мазки сохнуть довше.');
    if (items().some(i => i.text.trim())) t.push((S.fx === 'dab' ? 'Зроби широкий мазок під напис і знову дай висохнути. ' : '') + `Увімкни тут «Сітку 5 см» і перенеси розташування слів олівцем, обведи найтоншим пензликом. ${inkWord()}.`); t.push('Промий пензлики водою з милом. І постав підпис у кутку: це твоя робота.');
    $('planSteps').replaceChildren(...t.map(s => el('li', {}, s)));
  }, 60);

  /* ── експорт ──
     Файл готується заздалегідь, а «Поділитися» викликає системне меню прямо з натискання:
     інакше Safari відмовляє, бо жест користувача вже «згорів». */
  function toBlob(c) { return new Promise((ok, no) => { const t = setTimeout(() => no(new Error('png-timeout')), 20000), done = b => { clearTimeout(t); b && b.size > 1000 ? ok(b) : no(new Error('png-empty')); };
    if (c.toBlob) c.toBlob(done, 'image/png'); else { const u = atob(c.toDataURL('image/png').split(',')[1]), a = new Uint8Array(u.length); for (let i = 0; i < u.length; i++) a[i] = u.charCodeAt(i); done(new Blob([a], { type: 'image/png' })); } }); }
  async function makePng(sizes, paint) { let err; for (const [w, h] of sizes) { const c = document.createElement('canvas'); try { c.width = w; c.height = h; if (!c.getContext('2d')) throw new Error('canvas-memory'); await paint(c); if (blank(c)) throw new Error('canvas-blank'); const b = await toBlob(c); return { blob: b, w, h, small: w !== sizes[0][0] }; } catch (e) { err = e; LOG.add(`PNG ${w}×${h}: ${e.name} ${e.message}`); await wait(60); } finally { c.width = c.height = 0; } } throw err; }
  async function artFile(s = clone(S)) { await loadFont(fontOf(s)); return makePng(FMT[s.fmt].px, c => renderTo(c, s)); }
  async function certFile() { await certFonts; await loadFont(fontOf(S)); draw(); finishBg(); return makePng([[2000, 1414], [1400, 990], [1000, 707]], c => certTo(c)); }
  const KINDS = { art: { f: artFile, name: 'the-art-of-creating.png', done: 'Картину збережено у PNG', h: 'Картина готова' }, cert: { f: certFile, name: 'certificate-of-creativity.png', done: 'Сертифікат збережено', h: 'Сертифікат готовий' } };
  const shareable = f => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [f] })); } catch { return false; } };
  const newFile = (b, n) => { try { return new File([b], n, { type: 'image/png' }); } catch { return null; } };
  let ready = null; const drop = r => { if (r) setTimeout(() => URL.revokeObjectURL(r.url), 60000); };
  async function exportPng(kind, btn, dialog) {
    if (btn.disabled) return; const K = KINDS[kind], label = btn.textContent; btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Готую зображення…'; await wait(30);
    try { const name = kind === 'art' ? `the-art-of-creating-${FMT[S.fmt].file}.png` : K.name, r = await K.f(); drop(ready); ready = { ...r, kind, name, url: URL.createObjectURL(r.blob), file: newFile(r.blob, name) };
      if (dialog) openSave(); else { const a = el('a', { href: ready.url, download: name }); document.body.append(a); a.click(); a.remove(); toast(r.small ? `${K.done}, трохи меншого розміру: пристрою бракує пам’яті` : K.done, r.small ? 5000 : 2800); } }
    catch (e) { ready = null; openSave(kind); } finally { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = label; } }
  function openSave(failed) { const r = ready, d = $('saveDlg'), ok = !!r; $('svH').textContent = ok ? KINDS[r.kind].h : 'Не вдалося створити зображення';
    $('svImg').hidden = $('svDown').hidden = !ok; $('svShare').hidden = ok && !shareable(r.file); $('svOpen').hidden = !ok || ME.inApp; $('svCopy').hidden = !ME.inApp;
    $('svShare').textContent = ok ? 'Поділитися або зберегти у Фото' : 'Спробувати ще раз'; $('svShare').dataset.again = ok ? '' : failed;
    if (ok) { $('svImg').src = r.url; $('svDown').href = r.url; $('svDown').setAttribute('download', r.name); $('svOpen').href = r.url; $('svDown').className = $('svShare').hidden ? 'btn' : 'btn btn-line'; } else $('svImg').removeAttribute('src');
    $('svTip').textContent = !ok ? 'Пристрою забракло пам’яті. Закрий зайві вкладки та спробуй ще раз. Твій ескіз нікуди не зник.' : ME.ios ? 'Відкрий меню кнопкою нижче та вибери збереження зображення. Або натисни на картинку й утримуй, доки з’явиться меню.' : touchy ? 'Завантаж файл або натисни на картинку й утримуй, доки з’явиться меню.' : 'Вибери, як зберегти зображення. Можна й клацнути по ньому правою кнопкою.';
    $('svNote').textContent = (ok && r.small ? `Розмір ${r.w} × ${r.h}: для повного пристрою забракло пам’яті. ` : '') + (ok && ME.inApp ? `Якщо збереження не спрацює, скопіюй адресу й відкрий сайт у ${BR}.` : ''); if (!d.open) d.showModal(); d.scrollTop = 0; }
  const BR = ME.ios ? 'Safari' : 'Chrome'; document.querySelectorAll('.inapp-b').forEach(e => { e.textContent = BR; }); $('inApp').hidden = !ME.inApp;
  $('svShare').onclick = () => { const again = $('svShare').dataset.again; if (again) { $('saveDlg').close(); exportPng(again, again === 'cert' ? $('ceMore') : $('stShare'), true); return; }
    let p; try { p = navigator.share({ files: [ready.file] }); } catch (e) { p = Promise.reject(e); } /* без await до цього рядка */
    p.then(() => { $('svNote').textContent = 'Готово.'; }).catch(e => { if (e && e.name === 'AbortError') return; LOG.add(`share: ${e && e.name} ${e && e.message}`); $('svNote').textContent = 'Системне меню не відкрилося. Завантаж файл або натисни на картинку й утримуй.'; }); };
  $('saveDlg').addEventListener('close', () => { $('svImg').removeAttribute('src'); drop(ready); ready = null; });
  const viaDialog = touchy || ME.inApp;
  $('stPng').onclick = e => exportPng('art', e.currentTarget, viaDialog); $('stShare').onclick = e => exportPng('art', e.currentTarget, true); $('ceMore').onclick = e => exportPng('cert', e.currentTarget, true);

  async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { /* запасний спосіб нижче */ } const host = document.querySelector('dialog[open]') || document.body, a = el('textarea', { readonly: '', class: 'vh' }); a.value = t; host.append(a); a.select(); a.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove(); return ok; }
  document.querySelectorAll('[data-copylink]').forEach(b => { b.onclick = async () => { const u = location.href.split(/[?#]/)[0]; toastIn(await copyText(u) ? 'Адресу скопійовано' : u); }; });
  const toastIn = m => { if ($('saveDlg').open) $('svNote').textContent = m; toast(m, 4500); };

  /* ескізи */
  let sk = okList(store.get('sketches', [])).map(s => s && typeof s.img === 'string' && /^data:image\//.test(s.img) ? { img: s.img, state: mend(s.state) } : null).filter(s => s && s.state);
  const renderSk = () => $('skList').replaceChildren(...sk.map((s, i) => el('li', {}, el('button', { type: 'button', 'aria-label': `Відкрити ескіз ${i + 1}`, onclick: () => { flush(); S = clone(s.state); sel = items()[0] ? items()[0].id : null; commit(true); ensureFont(); toast('Ескіз відкрито'); } }, el('img', { src: s.img, alt: '' }), el('span', {}, FMT[s.state.fmt].cm)), el('button', { type: 'button', class: 'link', 'aria-label': `Видалити ескіз ${i + 1}`, onclick: () => { sk.splice(i, 1); store.set('sketches', sk); renderSk(); } }, 'Видалити'))));
  $('skSave').onclick = () => { if (sk.length >= 9) { toast('Тут уміщується дев’ять ескізів. Видали один, щоб додати новий.'); return; } const c = document.createElement('canvas'); finishBg(); c.width = 200; c.height = Math.round(200 * cv.height / cv.width); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); sk.push({ state: clone(S), img: c.toDataURL('image/jpeg', .8) }); if (!store.set('sketches', sk)) { sk.pop(); store.set('sketches', sk); toast('На пристрої бракує місця для ескізів. Видали старий або завантаж PNG.', 5000); return; } renderSk(); toast('Ескіз збережено'); };

  /* ── сертифікат ── */
  const dateIn = l => new Date().toLocaleDateString(l === 'en' ? 'en-GB' : 'uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }), today = dateIn('uk');
  const cs = store.get('cert', {}) || {}, cert = { name: str(cs.name, 40) || person.name, art: str(cs.art, 60), date: str(cs.date, 40) || today, touched: !!cs.touched, lang: cs.lang === 'en' ? 'en' : 'uk' }; const certName = () => cert.lang === 'en' ? person.english : person.name;
  $('ceName').value = cert.name; $('ceArt').value = cert.art; $('ceDate').value = cert.date;
  async function certTo(c) { /* тло сертифіката малюємо один раз */
    const x = c.getContext('2d'), W = 2000, H = 1414; if (!x) throw new Error('canvas-memory'); const back = function* (x) { x.setTransform(c.width / W, 0, 0, c.width / W, 0, 0); P.fill(x, null, [0, 0, W, H], '#FBF4EA', .1, 5, { amp: .05, gap: 9 }); yield;
      const clip = () => { x.save(); x.beginPath(); x.rect(0, 0, 760, H); x.clip(); }; clip(); P.fill(x, null, [0, 0, 760, H], '#6E1730', .5, 4); x.restore(); for (const q of P.tpl.swirlPlan(760, H, ['#4A0D21', '#6E1730', '#8E2746', '#C4607D', '#EFC3CA'], 8, 1.1)) { clip(); P.stroke(x, q.pts, q.w, q.cols, q.seed); x.restore(); yield; } };
    if (c === $('ceCanvas')) { if (!certBg) { const b = document.createElement('canvas'); b.width = c.width; b.height = c.height; await P.calmly(back(b.getContext('2d')), b); certBg = b; } x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(certBg, 0, 0); x.setTransform(c.width / W, 0, 0, c.width / W, 0, 0); } else await P.calmly(back(x), c);
    finishBg();
    const aw = 520, ah = aw * cv.height / cv.width, ax = 120, ay = (H - ah) / 2; x.save(); x.shadowColor = 'rgba(40,2,14,.6)'; x.shadowBlur = 50; x.shadowOffsetY = 24; x.fillStyle = '#FFFBF5'; x.fillRect(ax - 22, ay - 22, aw + 44, ah + 44); x.restore(); x.drawImage(cv, ax, ay, aw, ah);
    const en = cert.lang === 'en', L = 860, fit = (t, f, max, size) => { do { x.font = f.replace('$', size); size -= 3; } while (x.measureText(t).width > max && size > 20); }; x.textBaseline = 'alphabetic'; x.fillStyle = '#6E1730'; x.font = '400 120px "Yeseva One"'; x.fillText('Certificate', L, 270); x.fillText('of Creativity', L, 396);
    x.fillStyle = '#3B0D1A'; x.font = '500 40px Ysabeau'; x.fillText(en ? 'This certificate belongs to' : 'Цей сертифікат належить', L, 540); x.fillStyle = '#9E3553'; fit(cert.name || ' ', '400 $px "Marck Script"', 1010, 170); x.fillText(cert.name, L - 4, 690);
    x.strokeStyle = '#A98545'; x.lineWidth = 4; x.beginPath(); x.moveTo(L, 735); x.lineTo(1880, 735); x.stroke(); x.fillStyle = '#3B0D1A'; x.font = '500 42px Ysabeau';
    const b = en ? ['who mixed her own colours, chose her own words', cert.art.trim() ? 'and created a painting called' : 'and created a painting the world has never seen.'] : ['яка змішала власні кольори, обрала власні слова', cert.art.trim() ? 'і створила картину' : 'і створила картину, якої досі не існувало.']; b.forEach((t, i) => x.fillText(t, L, 815 + i * 60)); if (cert.art.trim()) { x.fillStyle = '#6E1730'; const t = en ? `“${cert.art.trim()}”` : `«${cert.art.trim()}»`; fit(t, '400 $px "Yeseva One"', 1010, 62); x.fillText(t, L, 965); }
    /* місце для справжнього підпису: лінія, під нею надруковане ім’я */
    const q = en ? 1 : 0, sx = L, sw = 560, sy = 1190; if (signImg) { const k = Math.min(sw * .8 / signImg.naturalWidth, 130 / signImg.naturalHeight); x.drawImage(signImg, sx + 20, sy + 12 - signImg.naturalHeight * k, signImg.naturalWidth * k, signImg.naturalHeight * k); }
    x.strokeStyle = '#A98545'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + sw, sy); x.stroke();
    x.fillStyle = '#6E1730'; x.font = '400 44px "Yeseva One"'; x.fillText(CFG.brand.certificateSign[q], sx, 1246); x.font = '500 32px Ysabeau'; x.fillStyle = '#3B0D1A'; x.fillText(CFG.brand.certificateRole[q], sx, 1290);
    x.textAlign = 'right'; x.font = '500 36px Ysabeau'; x.fillText(cert.date, 1880, 1246); x.textAlign = 'left'; x.font = '600 26px Ysabeau'; x.fillText(CFG.brand.collection, L, 1350);
  }
  let signImg = null; if (CFG.brand.signatureImage) { const i = new Image(); i.onload = () => { signImg = i; drawCert(); }; i.src = CFG.brand.signatureImage; }
  press($('ceLang'), cert.lang); $('ceLang').querySelectorAll('button').forEach(b => { b.onclick = () => { const oldD = dateIn(cert.lang); cert.lang = b.dataset.v; press($('ceLang'), cert.lang); if (!cert.touched) { cert.name = certName(); $('ceName').value = cert.name; } if (cert.date === oldD) { cert.date = dateIn(cert.lang); $('ceDate').value = cert.date; } store.set('cert', cert); drawCert(); }; });
  const certFonts = Promise.all([FONTS[2], FONTS[4], { css: 'Ysabeau', w: 500 }, { css: 'Ysabeau', w: 600 }].map(loadFont)); let certSeen = false;
  const drawCert = debounce(() => { if (certSeen) certTo($('ceCanvas')).catch(e => LOG.add(`сертифікат: ${e.name} ${e.message}`)); }, 220); certFonts.then(drawCert);
  if ('IntersectionObserver' in window) { const o = new IntersectionObserver(e => { if (e.some(i => i.isIntersecting)) { certSeen = true; drawCert(); o.disconnect(); } }, { rootMargin: '700px' }); o.observe($('certificate')); } else certSeen = true;
  [['ceName', 'name'], ['ceArt', 'art'], ['ceDate', 'date']].forEach(([id, k]) => { $(id).oninput = e => { cert[k] = e.target.value; if (k === 'name') cert.touched = true; store.set('cert', cert); drawCert(); }; });
  $('ceForm').addEventListener('submit', e => { e.preventDefault(); exportPng('cert', e.target.querySelector('button'), viaDialog); });

  /* ── колекція кольорів ── */
  const swatch = (c, hexv, o = {}) => { const x = c.getContext('2d'), W = 900, H = 300, m = P.hex(hexv); x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); x.clearRect(0, 0, W, H); P.stroke(x, P.path(28, 165, -.14, [[300, .0011], [320, -.001], [225, .0011]], 12), 205, [P.shade(m, -.07), m, P.shade(m, .07), m], o.seed || 12); if (o.gloss) { x.save(); x.globalCompositeOperation = 'source-atop'; for (const [y, a, w] of [[95, .5, 16], [118, .28, 8], [225, .16, 12]]) { x.strokeStyle = `rgba(255,250,246,${a})`; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); P.path(90, y + 8, -.14, [[300, .0011], [320, -.001], [120, .0011]], 20).forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); } x.restore(); } };
  const finish = p => p.gloss ? ['Glossy', 'глянцева'] : ['Matt', 'матова'];
  const lazyPic = (src, alt, w, h, set) => { let n = 0; const im = el('img', { alt, loading: 'lazy', decoding: 'async', width: String(w), height: String(h), onload: () => { broken.delete(im); im.classList.remove('bad'); }, onerror: () => { if (n++ < 1) setTimeout(() => { im.removeAttribute('srcset'); im.src = src + '?r=1'; }, 1500); else { broken.add(im); im.classList.add('bad'); } } }); im.again = () => { n = 0; im.src = src + '?r=' + Date.now(); }; if (set) { im.sizes = set[1]; im.srcset = set[0]; } im.src = src; return im; };
  function showJar(id) { const p = PAINT[id], f = finish(p); $('jars').querySelectorAll('button').forEach(b => { const on = b.id === 'jar-' + id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }); $('jarInfo').setAttribute('aria-labelledby', 'jar-' + id);
    $('jarT').replaceChildren(`№${p.no} `, el('span', { lang: 'en' }, p.en)); $('jarF').textContent = `${p.uk}, ${f[1]} (${f[0]})`; $('jarA').textContent = p.about; $('jarCanvas').setAttribute('aria-label', `Мазок фарби №${p.no}, ${p.uk.toLowerCase()}`); swatch($('jarCanvas'), p.hex, { gloss: p.gloss, seed: 20 + +p.no });
    $('jarP').replaceChildren(...p.pairs.map(([q, t]) => el('li', {}, el('button', { type: 'button', 'aria-label': `Змішати №${p.no} і №${PAINT[q].no}`, onclick: () => { setPair(id, q, 50); $('mixH').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); } }, el('span', { class: 'dot', style: `background:${p.hex}` }), el('span', { class: 'dot', style: `background:${PAINT[q].hex}` }), el('span', {}, el('b', {}, `№${PAINT[q].no} ${PAINT[q].uk}`), t))))); }
  guard('колекція', () => { CFG.paints.forEach(p => $('jars').append(el('button', { type: 'button', role: 'tab', id: 'jar-' + p.id, 'aria-controls': 'jarInfo', onclick: () => showJar(p.id) }, lazyPic(p.jar, `Баночка фарби №${p.no} ${p.en}, ілюстрація`, 367, 420), el('span', { class: 'jar-c', style: `background:${p.hex}` }), el('b', {}, `№${p.no} `, el('span', { lang: 'en' }, p.en)), el('span', {}, p.uk), el('small', {}, finish(p)[1])))); tabKeys($('jars')); showJar('p09'); });

  /* ── пара фарб і повзунок ── */
  let pr = { a: 'p18', b: 'p09', r: 50 }; guard('пара', () => { const v = store.get('pair', null); if (v && PAINT[v.a] && PAINT[v.b]) pr = { a: v.a, b: v.b, r: Math.round(num(v.r, 0, 100, 50)) }; });
  const pairHex = (a, b, r) => r <= 0 ? PAINT[a].hex : r >= 100 ? PAINT[b].hex : P.mix([[PAINT[a].hex, 100 - r, '', PAINT[a].k], [PAINT[b].hex, r, '', PAINT[b].k]]); let pairRq = 0;
  function drawPair() { pairRq = 0; const c = pairHex(pr.a, pr.b, pr.r), A = PAINT[pr.a], B = PAINT[pr.b], k = Math.round(pr.r / 10); swatch($('pairCanvas'), c, { seed: 31 }); $('pairOut').textContent = pr.r <= 0 ? `Чиста №${A.no}` : pr.r >= 100 ? `Чиста №${B.no}` : k === 5 ? `№${A.no} і №${B.no} порівну` : `№${A.no} і №${B.no}, приблизно ${Math.min(9.5, Math.max(.5, 10 - k))} : ${Math.max(.5, k)}`.replace(/\.5/g, ',5');
    $('pairL').textContent = `більше №${A.no}`; $('pairQ').textContent = `більше №${B.no}`; $('pairR').setAttribute('aria-valuetext', $('pairOut').textContent); $('pairR').style.background = `linear-gradient(90deg,${A.hex},${pairHex(pr.a, pr.b, 25)},${pairHex(pr.a, pr.b, 50)},${pairHex(pr.a, pr.b, 75)},${B.hex}) center/100% 10px no-repeat`; }
  function setPair(a, b, r) { if (a === b) b = CFG.paints.find(p => p.id !== a).id; pr = { a, b, r }; $('pairA').value = a; $('pairB').value = b; $('pairR').value = r; $('combos').querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', String(q.dataset.v === a + b || q.dataset.v === b + a))); store.set('pair', pr); drawPair(); }
  guard('змішування', () => { ['pairA', 'pairB'].forEach(i => CFG.paints.forEach(p => $(i).append(el('option', { value: p.id }, `№${p.no} ${p.uk}`)))); $('pairA').onchange = e => setPair(e.target.value, pr.b === e.target.value ? pr.a : pr.b, pr.r); $('pairB').onchange = e => setPair(pr.a === e.target.value ? pr.b : pr.a, e.target.value, pr.r);
    $('pairR').oninput = e => { pr.r = +e.target.value; if (!pairRq) pairRq = requestAnimationFrame(drawPair); }; $('pairR').onchange = () => store.set('pair', pr);
    CFG.combos.forEach(([a, b, n]) => $('combos').append(el('li', {}, el('button', { type: 'button', 'data-v': a + b, 'aria-label': `№${PAINT[a].no} плюс №${PAINT[b].no} дорівнює ${n}`, onclick: () => setPair(a, b, 50) }, el('span', { class: 'dot', style: `background:${PAINT[a].hex}` }), el('i', {}, '+'), el('span', { class: 'dot', style: `background:${PAINT[b].hex}` }), el('i', {}, '='), el('canvas', { width: 270, height: 90, 'aria-hidden': 'true' }), el('span', { class: 'co-t' }, el('b', {}, `№${PAINT[a].no} + №${PAINT[b].no}`), n)))));
    whenSeen($('combos'), () => $('combos').querySelectorAll('canvas').forEach((c, i) => swatch(c, pairHex(CFG.combos[i][0], CFG.combos[i][1], 50), { seed: 40 + i }))); setPair(pr.a, pr.b, pr.r);
    const take = f => () => { const b = JSON.stringify(S); f(pairHex(pr.a, pr.b, pr.r).toLowerCase()); commit(true); if (b !== JSON.stringify(S)) offerUndo('Колір уже в студії'); }; $('pairBg').onclick = () => { take(c => { S.colors[0] = c; })(); openTab('tabCol'); go('studio'); }; $('pairInk').onclick = () => { take(c => { S.ink = c; })(); openTab('tabTxt'); go('studio'); }; });

  /* ── готові палітри ── */
  guard('палітри', () => CFG.palettes.forEach((p, n) => { const c = el('canvas', { width: 360, height: 240, 'aria-hidden': 'true' }); $('palCards').append(el('li', {}, c, el('h4', { lang: 'en' }, p.name), el('p', {}, p.mood), el('ul', { class: 'is-cols' }, ...p.show.map(i => el('li', {}, el('span', { class: 'dot', style: `background:${PAINT[i].hex}` }), `№${PAINT[i].no}`))), el('button', { type: 'button', class: 'link', 'aria-label': `Застосувати палітру ${p.name} у студії`, onclick: () => styleTo({ tpl: p.tpl, colors: p.colors, scale: 1, detail: p.id === 'mood' }, `Палітра ${p.name} у студії`) }, 'Застосувати в студії')));
    whenSeen(c, () => { const x = c.getContext('2d'); x.setTransform(.3, 0, 0, .3, 0, 0); P.calmly(P.gen[p.tpl](x, 1200, 800, p.colors.map(hue), 5 + n, .9, p.id === 'mood'), c); }, '250px'); }));

  /* ── чотири картини ── */
  const INS = CFG.inspirations, insSrc = g => `assets/inspiration/${g.id}.jpg`; let ins = 0; const insZ = zoomer('isPic', 'isImg', 'isZoom', 'isErr', 'isRetry', () => insSrc(INS[ins]));
  const wordOf = w => AFF.find(a => a.id === (Array.isArray(w) ? w[2] : w));
  function openIns(i) { ins = (i + INS.length) % INS.length; const g = INS[ins]; insZ.zoom(false); $('isErr').hidden = true; $('isImg').src = insSrc(g); $('isImg').alt = g.alt; $('isT').textContent = g.title; $('isMood').textContent = g.mood; $('isSize').textContent = `Найкраще на полотні ${g.size}`;
    $('isCols').replaceChildren(...g.palette.map(p => el('li', {}, el('span', { class: 'dot', style: `background:${PAINT[p].hex}` }), `№${PAINT[p].no}`))); $('isSteps').replaceChildren(...g.steps.map(t => el('li', {}, t))); $('isBr').textContent = g.brushes; $('isLet').textContent = g.lettering;
    $('isWords').replaceChildren(...g.words.map(wordOf).filter(Boolean).map(a => el('li', {}, el('div', {}, el('b', { lang: 'en' }, a.en), a.uk), el('button', { type: 'button', class: 'link', 'aria-label': `На полотно: ${a.en}`, onclick: () => { $('inspDlg').close(); useIns(g, a); } }, 'На полотно')))); if (!$('inspDlg').open) $('inspDlg').showModal(); $('inspDlg').scrollTop = 0; }
  const useIns = (g, a) => { const o = { ...g }, m = S.sets.phrase.find(i => i.role === 'main'); if (!a && S.mode === 'phrase' && m && m.ref === 'dream1') { const w = wordOf(g.words[0]); if (w && w.mode === 'phrase') { putText(w); } }  if (a) { if (a.mode !== S.mode) setMode(a.mode); putText(a); S.ink = hue(g.ink); } styleTo(o, a ? 'Картина й слова вже в студії' : 'Схожа картина вже в студії'); if (a) openTab('tabTxt'); };
  guard('картини', () => INS.forEach((g, i) => $('hang').append(el('li', {}, el('button', { type: 'button', onclick: () => openIns(i) }, lazyPic(insSrc(g), g.alt, g.w, g.h, [`assets/inspiration/${g.id}-s.jpg ${Math.round(g.w / 2)}w, ${insSrc(g)} ${g.w}w`, '(min-width:1000px) 22vw, (min-width:560px) 44vw, 90vw']), el('b', { lang: 'en' }, g.title), el('span', {}, g.mood.split('. ')[0] + '.'), el('small', {}, `Полотно ${g.size}`))))));
  $('isPrev').onclick = () => openIns(ins - 1); $('isNext').onclick = () => openIns(ins + 1); $('isUse').onclick = () => { $('inspDlg').close(); useIns(INS[ins]); };
  $('inspDlg').addEventListener('keydown', e => { if (insZ.on() && document.activeElement === $('isPic')) return; if (e.key === 'ArrowLeft') openIns(ins - 1); if (e.key === 'ArrowRight') openIns(ins + 1); });

  /* ── мистецтво напису ── */
  const LF = FONTS[1], TW = [['Trust', 440, 555], ['yourself', 470, 745]], LS = 235; let lett = null;
  const ribbon = (y0, A, f, ph, w, cols, seed, ms) => { const p = P.track(Array.from({ length: 80 }, (_, i) => { const x = -60 + i * 14.4; return [x, y0 + A * Math.sin(x / f + ph)]; })); return [(x, t) => { P.stroke(x, p, w, cols, seed, { t, edge: false }); return tip(p, t); }, ms]; };
  const words2 = mode => [(x, t) => { x.save(); x.font = `700 ${LS}px Caveat, cursive`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; let end = null; const ws = TW.map(w => x.measureText(w[0]).width), tot = ws[0] + ws[1]; let pass = 0;
    TW.forEach(([s, X, Y], i) => { const a = pass / tot, k = Math.max(0, Math.min(1, (t - a) / (ws[i] / tot))); pass += ws[i]; if (!k) return; const L = X - ws[i] / 2 - 16, w = ws[i] + 32; x.save(); x.translate(X, Y); x.rotate(-.07); x.translate(-X, -Y); x.beginPath(); x.rect(L, Y - 180, w * k, 360); x.clip();
      if (mode === 'sketch') { x.strokeStyle = 'rgba(247,222,220,.62)'; x.lineWidth = 3; x.strokeText(s, X, Y); } else { x.globalAlpha = mode === 'first' ? .8 : 1; x.fillStyle = mode === 'first' ? '#E2AEB6' : kc.l; x.fillText(s, X, Y); if (mode === 'second') { x.strokeStyle = kc.l; x.lineWidth = 5; x.strokeText(s, X, Y); x.globalAlpha = .55; x.fillStyle = '#F8DADD'; x.fillText(s, X - 2, Y - 3); } } x.restore();
      if (k < 1 || i === 1) end = [L + w * k - 14, Y + 34 - Math.sin(k * 21) * 46 - (X - 500) * 0]; }); x.restore(); return t < 1 ? end : null; }, mode === 'sketch' ? 3400 : 5200];
  const gloss = ms => [(x, t) => { if (t < 1) { x.save(); x.globalAlpha = (1 - t) * .42; const g = x.createLinearGradient(0, 0, DW, DH); [0, .18, .24, .4, .5, .56, .74, .8, 1].forEach((s, i) => g.addColorStop(s, i % 2 ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,0)')); x.fillStyle = g; x.fillRect(0, 0, DW, DH); x.restore(); } return null; }, ms];
  const artActs = () => [...base(kc.b[0], 30), ribbon(70, 70, 210, .4, 210, ['#8B9652', kc.g, '#B3BB82'], 3, 1000), ribbon(215, 78, 215, .7, 120, [kc.r, '#E2607C', '#C93E5C'], 4, 900), ribbon(306, 80, 218, .9, 62, [kc.l, '#F5D4D7', kc.l], 5, 800),
    ribbon(985, 62, 200, 2.6, 66, [kc.l, '#F5D4D7', '#E8AEB6'], 6, 800), ribbon(1078, 66, 205, 2.8, 130, [kc.r, '#E2607C', '#C93E5C'], 7, 900), ribbon(1212, 70, 210, 3, 170, ['#8B9652', kc.g, '#B3BB82'], 8, 900)];
  const hangUp = [(x, t, commit) => { let src = x.canvas, tmp = null; if (commit) { tmp = document.createElement('canvas'); tmp.width = 800; tmp.height = 1000; tmp.getContext('2d').drawImage(src, 0, 0); src = tmp; } else src = lett.buffer; const e = 1 - (1 - t) ** 3, k = 1 - .26 * e, w = DW * k, h = DH * k, X = (DW - w) / 2, Y = (DH - h) / 2 - 20 * e; x.save(); x.fillStyle = '#F3E4DC'; x.fillRect(0, 0, DW, DH); x.shadowColor = `rgba(70,10,30,${.5 * e})`; x.shadowBlur = 44; x.shadowOffsetX = 12; x.shadowOffsetY = 26; x.drawImage(src, X, Y, w, h); x.restore(); if (tmp) tmp.width = tmp.height = 0; return null; }, 1500];
  const heartAct = [(x, t) => { P.brushHeart(x, 830, 560, 40, [kc.l, '#F8DADD'], 4, t, .15); return P.heart(830, 560, 30, .15, 48)[Math.min(47, Math.floor(t * 47))]; }, 900];
  guard('напис', () => { const acts = [artActs(), [gloss(2600)], [words2('sketch')], [words2('first'), heartAct], [words2('second'), gloss(1800)], [hangUp]];
    whenSeen($('letPanel'), () => { lett = makeDemo({ cv: 'letCanvas', steps: 'letSteps', play: 'letPlay', again: 'letAgain', panel: 'letPanel', label: 'Подивитися, як з’являється напис', tool: (id, s) => ['brush', null, 'pencil', 'thin', 'thin', null][s], list: [{ id: 'art', name: 'Мистецтво напису', steps: CFG.lettering.map(([en, uk, t], i) => [uk, t, acts[i], en]) }] });
      loadFont(LF).then(() => { if (!lett.state.playing) lett.select('art'); }); }, '900px');
    if (!lett) CFG.lettering.forEach(([en, uk, t]) => $('letSteps').append(el('li', {}, el('button', { type: 'button', disabled: true }, el('span', {}, el('i', { lang: 'en' }, en), el('b', {}, uk), t))))); });

  /* ── контраст напису ── */
  const con = { bg: 'p22', ink: 'p18', t: CFG.contrast[0][2], tip: CFG.contrast[0][3] };
  const board = (c, bgc, inkc, text) => { const x = c.getContext('2d'), k = c.width / 600; x.setTransform(k, 0, 0, k, 0, 0); P.fill(x, null, [0, 0, 600, 600], bgc, .35, 4, { gap: 8, amp: .16 }); x.font = '700 124px Caveat, cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = inkc; const w = text.split(' '), L = []; let l = ''; w.forEach(q => { const n = l ? l + ' ' + q : q; if (l && x.measureText(n).width > 520) { L.push(l); l = q; } else l = n; }); L.push(l); L.forEach((t, i) => x.fillText(t, 300, 300 + (i - (L.length - 1) / 2) * 122)); x.setTransform(1, 0, 0, 1, 0, 0); P.weave(x, c.width, c.height, .05); };
  const verdict = r => r >= 4.5 ? ['Читається чудово', 'навіть тонкі літери'] : r >= 3 ? ['Читається добре', 'для середніх і великих літер'] : r >= 2 ? ['Видно, якщо літери великі', 'обери товстіший пензлик або освітли тло пудрово-рожевою'] : ['Слова загубляться', 'спробуй світліший або темніший колір'];
  function drawCon() { const a = hue(con.bg), b = hue(con.ink), r = P.contrast(a, b), v = verdict(r); board($('conCanvas'), a, b, con.t); $('conV').replaceChildren(el('b', {}, v[0]), `: ${v[1]}.`); $('conTip').textContent = con.tip || ''; $('conCanvas').setAttribute('aria-label', `Напис «${con.t}»: ${v[0].toLowerCase()}`); $('conBg').querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', String(q.dataset.v === con.bg))); $('conInk').querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', String(q.dataset.v === con.ink))); $('conEx').querySelectorAll('button').forEach((q, i) => q.setAttribute('aria-pressed', String(CFG.contrast[i][0] === con.bg && CFG.contrast[i][1] === con.ink))); const ci = $('conBg').querySelector('input'), ck = $('conInk').querySelector('input'); ci.value = a; ck.value = b; }
  guard('контраст', () => { [['conBg', 'bg', 'тла'], ['conInk', 'ink', 'напису']].forEach(([id, k, n]) => { CFG.paints.forEach(p => $(id).append(el('button', { type: 'button', 'data-v': p.id, style: `background:${p.hex}`, title: `№${p.no} ${p.uk}`, 'aria-label': `Колір ${n}: №${p.no} ${p.uk}`, onclick: () => { con[k] = p.id; con.tip = (CFG.contrast.find(q => q[0] === con.bg && q[1] === con.ink) || [])[3] || ''; drawCon(); } }))); $(id).append(el('input', { type: 'color', 'aria-label': `Інший колір ${n}`, oninput: e => { con[k] = e.target.value; con.tip = ''; drawCon(); } })); });
    CFG.contrast.forEach(([a, b, t, q]) => $('conEx').append(el('li', {}, el('button', { type: 'button', onclick: () => { con.bg = a; con.ink = b; con.t = t; con.tip = q; drawCon(); } }, el('canvas', { width: 240, height: 240, 'aria-hidden': 'true' }), el('span', {}, `${PAINT[a].uk} і ${PAINT[b].uk.toLowerCase()}`)))));
    whenSeen($('conEx'), () => loadFont(LF).then(() => { $('conEx').querySelectorAll('canvas').forEach((c, i) => board(c, hue(CFG.contrast[i][0]), hue(CFG.contrast[i][1]), CFG.contrast[i][2])); drawCon(); }), '700px');
    $('conUse').onclick = () => { const b = JSON.stringify(S); S.tpl = 'solid'; S.colors[0] = hue(con.bg).toLowerCase(); S.ink = hue(con.ink).toLowerCase(); S.fx = 'none'; setMode('phrase'); const a = AFF.find(q => q.en.replace(/\.$/, '') === con.t); if (a) putText(a); else { S.sets.phrase = [item(con.t, .5, .5, 190, { role: 'main', ref: 'con' })]; sel = S.sets.phrase[0].id; } commit(true); openTab('tabTxt'); go('studio'); if (b !== JSON.stringify(S)) offerUndo('Поєднання вже в студії'); }; });

  /* ── старт ── */
  const ensureFont = () => loadFont(fontOf(S)).then(draw);
  guard('галерея', wall); guard('афірмації', renderAff); guard('вибір', renderPick); guard('ескізи', renderSk); guard('змішувач', drawMix); guard('студія', sync); ensureFont();
  guard('техніки', () => demo.select('swirls')); loadFont(FONTS[0]).then(() => { if (!demo.state.playing && demo.state.id === 'swirls') return; guard('техніки', () => { if (!demo.state.playing) demo.select(demo.state.id); }); });

  /* клавіатура на телефоні: полотно стискається, щоб поле було видно */
  const st = document.querySelector('.st'), typed = e => e.matches('textarea,input:not([type=range],[type=color],[type=checkbox]),select');
  const vv = () => document.documentElement.style.setProperty('--vvh', Math.round(window.visualViewport ? visualViewport.height : innerHeight) + 'px');
  if (touchy) { vv(); const ctl = document.querySelector('.st-ctl'); let on = false; ctl.addEventListener('focusin', e => { if (e.target.matches('textarea')) { on = true; st.classList.add('kbd'); vv(); } else if (!typed(e.target)) { /* інші елементи клавіатури не викликають */ } }); ctl.addEventListener('focusout', () => { on = false; setTimeout(() => { if (!on) st.classList.remove('kbd'); }, 120); });
    if (window.visualViewport) visualViewport.addEventListener('resize', () => { vv(); if (on) $('stText').scrollIntoView({ block: 'nearest' }); }); }

  /* ── технічна допомога ── */
  function help() { $('hpFacts').replaceChildren(...LOG.facts().flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])); [['hpJs', LOG.js, 'Помилок немає'], ['hpRes', LOG.res, 'Усе завантажено']].forEach(([id, l, none]) => $(id).replaceChildren(...(l.length ? l : [none]).map(t => el('li', {}, t)))); }
  const openHelp = () => { help(); $('hpText').hidden = true; if (!$('helpDlg').open) $('helpDlg').showModal(); $('helpDlg').scrollTop = 0; };
  window.onKaviaLog = () => { if ($('helpDlg').open) help(); }; $('helpBtn').onclick = openHelp; $('hpReload').onclick = () => location.reload();
  $('hpCopy').onclick = async e => { const b = e.currentTarget, t = window.kaviaReport(), ok = await copyText(t); if (ok) { b.textContent = 'Звіт скопійовано'; setTimeout(() => { b.textContent = 'Скопіювати технічний звіт'; }, 2500); } else { const a = $('hpText'); a.hidden = false; a.value = t; a.focus(); a.select(); b.textContent = 'Скопіюй текст нижче'; } };
  let sure = 0; $('hpClean').onclick = e => { const b = e.currentTarget; if (!sure) { b.textContent = 'Точно стерти ескізи, обране та фрази? Натисни ще раз'; sure = setTimeout(() => { sure = 0; b.textContent = 'Стерти все збережене на цьому пристрої'; }, 5000); return; } wiped = true; ['person', 'kit', 'mix', 'kit12', 'mix12', 'favs', 'own', 'studio', 'sketches', 'cert'].forEach(store.del); location.reload(); };
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingerror', e => (e.fontfaces || []).forEach(f => LOG.add(`Шрифт не завантажився: ${f.family}`)));

  window.KaviaStudio = { get state() { return S; }, png: async () => (await artFile()).blob, demo, get lettering() { return lett; }, local: LOCAL }; LOG.ready = true; $('bootFail').hidden = true;
  if (/[?&]debug=1\b/.test(location.search)) openHelp();
})();
})();
