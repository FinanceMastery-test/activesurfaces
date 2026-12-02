/* =====================================================================
   Active Surfaces · ISO — векторный движок «цветные линии»
   ---------------------------------------------------------------------
   Объекты — простые 3D-примитивы, нарисованные тонкими цветными
   линиями с матовой светлой заливкой и короткими мягкими тенями.
   Цвет объекта один и тот же в 2D и 3D: «2D» — это просто фронтальный
   или верхний ракурс той же модели. Поэтому переход 2D → 3D — это
   движение камеры, а не смена картинки. Без библиотек, офлайн.
   ===================================================================== */
(function (global) {
  'use strict';

  const DEG = Math.PI / 180;
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- Палитра (РАНХиГС) ---------- */
  const PAL = {
    bg: '#F3F4F5', white: '#FFFFFF', ink: '#25282D',
    navy: '#001B71', burgundy: '#BE003E', blue: '#C7DFE8', green: '#9BBEAA',
    grey: '#8A93A3', line: '#D9DDE3', navySoft: '#5C6B9C'
  };

  /* ---------- Математика и цвет ---------- */
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = {
    inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    in: t => t * t * t,
    out: t => 1 - Math.pow(1 - t, 3),
    outQuint: t => 1 - Math.pow(1 - t, 5),
    sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    lin: t => t
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function newell(p) {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return norm([x, y, z]);
  }
  function rot3(v, rx, ry, rz) {
    let x = v[0], y = v[1], z = v[2], c, s, t;
    if (rx) { c = Math.cos(rx); s = Math.sin(rx); t = y * c - z * s; z = y * s + z * c; y = t; }
    if (ry) { c = Math.cos(ry); s = Math.sin(ry); t = x * c + z * s; z = -x * s + z * c; x = t; }
    if (rz) { c = Math.cos(rz); s = Math.sin(rz); t = x * c - y * s; y = x * s + y * c; x = t; }
    return [x, y, z];
  }
  const _rgb = {};
  function rgb(h) {
    if (Array.isArray(h)) return h;
    let c = _rgb[h]; if (c) return c;
    const s = h.replace('#', '');
    c = [parseInt(s.substr(0, 2), 16), parseInt(s.substr(2, 2), 16), parseInt(s.substr(4, 2), 16)];
    return (_rgb[h] = c);
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = c => 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';

  /* ---------- Камера ----------
     Мир: x — вправо, y — вглубь, z — вверх. Камера смотрит на точку
     (tx,ty,tz), которая выводится в экранную точку (cx,cy).
     yaw 0 / pitch 0  → фронтальная 2D-схема; pitch 90 → план (вид сверху);
     yaw ≈ −35 / pitch ≈ 30 → изометрия.                                   */
  /* persp 0…1 — плавный переход ортогональная проекция → перспектива;
     dist — расстояние до камеры (меньше = сильнее перспектива). Точка
     цели (tx,ty,tz) в обоих режимах остаётся на месте — поэтому смена
     проекции не даёт скачка масштаба (эффект «dolly zoom»).             */
  const CAMKEYS = ['yaw', 'pitch', 'scale', 'cx', 'cy', 'tx', 'ty', 'tz', 'persp', 'dist'];
  function camera(o) { return Object.assign({ yaw: 0, pitch: 0, scale: 1, cx: 960, cy: 540, tx: 0, ty: 0, tz: 0, persp: 0, dist: 2200 }, o); }
  function lerpCam(a, b, t) { const r = {}; CAMKEYS.forEach(k => (r[k] = lerp(a[k], b[k], t))); return r; }
  const LIGHT = norm([-0.45, -0.3, 1]);
  function basis(c) {
    const y = c.yaw * DEG, p = c.pitch * DEG;
    const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p);
    const V = [-sy * cp, -cy * cp, sp], D = Math.max(300, c.dist || 2200), P = clamp(c.persp || 0);
    return { cy, sy, cp, sp, s: c.scale, ox: c.cx, oy: c.cy, tx: c.tx, ty: c.ty, tz: c.tz, V, D, P,
      cam: [c.tx + V[0] * D, c.ty + V[1] * D, c.tz + V[2] * D] };
  }
  function proj(B, p) {
    const x = p[0] - B.tx, y = p[1] - B.ty, z = p[2] - B.tz;
    const xv = x * B.cy - y * B.sy, yv = x * B.sy + y * B.cy;
    const d = -yv * B.cp + z * B.sp;
    const f = B.P > 0.001 ? 1 + B.P * (B.D / Math.max(B.D * 0.18, B.D - d) - 1) : 1;
    return [B.ox + xv * B.s * f, B.oy + (-z * B.cp - yv * B.sp) * B.s * f, d];
  }

  function el(tag, parent, attrs) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* ---------- Рендерер ----------
     Грань:  { p, n?, c (цвет линии), fc (заливка), fcb (заливка изнанки),
               two?, ns? (без контура), w? (толщина), op? }
     Линия:  { line:true, p, c, w?, dash?, op?, n? }
     Силуэт цилиндра: { sil:{x,z,r,y0,y1,a0,a1}, c, w }
     Тень:   { shadow:true, layer:'shadow', p, op }
     Группа: { g:[...], ord:'seq'|'sort', at?, op?, order? }             */
  let _uid = 0;
  function Renderer(parent, opt) {
    opt = opt || {};
    const svg = parent.ownerSVGElement || parent;
    const id = 'iso' + (++_uid);
    let defs = svg.querySelector('defs');
    if (!defs) defs = el('defs', svg);
    const f = el('filter', defs, { id: id + 'b', x: '-50%', y: '-50%', width: '200%', height: '200%' });
    el('feGaussianBlur', f, { stdDeviation: opt.blur == null ? 10 : opt.blur });
    this.root = el('g', parent, { class: 'iso-root' });
    this.gGround = el('g', this.root);
    this.gShadow = el('g', this.root, { filter: 'url(#' + id + 'b)' });
    this.gMain = el('g', this.root);
    this.pools = { ground: [], shadow: [], main: [] };
    this.B = null;
  }
  Renderer.prototype.project = function (p) { const q = proj(this.B, p); return [q[0], q[1]]; };

  Renderer.prototype.draw = function (nodes, cam, style) {
    const S = Object.assign({ sw: 1.7, wire: 0 }, style);
    S.zk = clamp(Math.pow(cam.scale, 0.3), 0.75, 1.85);
    const B = this.B = basis(cam);
    const out = { ground: [], shadow: [], main: [] };
    const top = [];
    for (const n of nodes) {
      if (!n) continue;
      const r = this._node(n, B, S, 1);
      if (!r) continue;
      const layer = n.layer || 'main';
      if (layer === 'main') { r.key = (n.order || 0) * 1e6 + r.depth; top.push(r); }
      else for (const c of r.cmds) out[layer].push(c);
    }
    top.sort((a, b) => a.key - b.key);
    for (const r of top) for (const c of r.cmds) out.main.push(c);
    this._flush('ground', out.ground);
    this._flush('shadow', out.shadow);
    this._flush('main', out.main);
  };

  Renderer.prototype._node = function (n, B, S, mul) {
    const op = mul * (n.op == null ? 1 : n.op);
    if (op <= 0.004) return null;
    if (n.g) {
      const parts = [];
      for (const c of n.g) { if (!c) continue; const r = this._node(c, B, S, op); if (r) parts.push(r); }
      if (!parts.length) return null;
      if (n.ord === 'sort') parts.sort((a, b) => a.depth - b.depth);
      let depth = 0; const cmds = [];
      for (const r of parts) { depth += r.depth; for (const c of r.cmds) cmds.push(c); }
      depth = n.at ? proj(B, n.at)[2] : depth / parts.length;
      return { depth, cmds };
    }
    if (n.sil) return this._sil(n, B, S, op);
    return this._face(n, B, S, op);
  };

  Renderer.prototype._sil = function (f, B, S, op) {
    const s = f.sil;
    let a = Math.atan2(-B.V[0], B.V[2]);
    const cmds = [];
    for (let k = 0; k < 2; k++, a += Math.PI) {
      let aa = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      if (s.a1 != null && !(aa >= s.a0 - 1e-3 && aa <= s.a1 + 1e-3)) continue;
      const x = s.x + s.r * Math.cos(aa), z = s.z + s.r * Math.sin(aa);
      const p = proj(B, [x, s.y0, z]), q = proj(B, [x, s.y1, z]);
      cmds.push({ d: 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'L' + q[0].toFixed(1) + ' ' + q[1].toFixed(1), fill: 'none', stroke: f.c || PAL.navy, sw: (f.w || 1) * S.sw * S.zk, op, dash: '' });
    }
    return cmds.length ? { depth: proj(B, [s.x, (s.y0 + s.y1) / 2, s.z])[2], cmds } : null;
  };

  Renderer.prototype._face = function (f, B, S, op) {
    let n = f.n, nv = 0;
    if (n || !f.line) {
      if (!n) n = newell(f.p);
      // в перспективе видимость грани зависит от её положения относительно камеры
      if (B.P > 0.01) { const q0 = f.p[0]; nv = dot(n, norm([B.cam[0] - q0[0], B.cam[1] - q0[1], B.cam[2] - q0[2]])); }
      else nv = dot(n, B.V);
      if (!f.two && nv < -0.0005) return null;
    }
    const pts = f.p;
    let d = '', depth = 0;
    for (let i = 0; i < pts.length; i++) {
      const q = proj(B, pts[i]);
      d += (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1);
      depth += q[2];
    }
    depth /= pts.length;
    if (f.line) return { depth, cmds: [{ d: d + (f.closed ? 'Z' : ''), fill: 'none', stroke: f.c || PAL.navy, sw: (f.w || 1) * S.sw * S.zk, op, dash: f.dash || '' }] };
    d += 'Z';
    if (f.shadow) return { depth, cmds: [{ d, fill: f.c || PAL.ink, stroke: 'none', sw: 0, op: op * (1 - S.wire), dash: '' }] };

    let nn = n, back = false;
    if (nv < 0) { nn = [-n[0], -n[1], -n[2]]; back = true; }
    const lam = Math.max(0, dot(nn, LIGHT));
    const base = rgb(back && f.fcb ? f.fcb : (f.fc || PAL.white));
    const lineC = rgb(f.c || PAL.navy);
    const dark = mix(base, lineC, 0.09);
    const fill = mix(dark, base, 0.2 + 0.8 * lam);
    const fc = css(fill);
    // грани без контура «зашиваются» своим цветом, чтобы не было швов сглаживания
    // каркасный режим (wire → 1): заливки исчезают, остаются контуры — модель становится чертежом
    const fo = f.keep ? 1 : 1 - 0.94 * S.wire; // keep: заливка остаётся и на чертеже (напечатанные ячейки)
    return { depth, cmds: [{ d, fill: fc, stroke: f.ns ? fc : (f.c || PAL.navy), sw: f.ns ? 0.8 : (f.w || 1) * S.sw * S.zk, op, dash: f.ns ? '' : (f.dash || ''), fo, so: f.ns ? fo : 1 }] };
  };

  function setA(P, k, v) { if (P[k] !== v) { P[k] = v; if (v === '' && k === 'stroke-dasharray') P.el.removeAttribute(k); else P.el.setAttribute(k, v); } }
  Renderer.prototype._flush = function (k, cmds) {
    const pool = this.pools[k];
    const g = k === 'main' ? this.gMain : k === 'shadow' ? this.gShadow : this.gGround;
    while (pool.length < cmds.length) pool.push({ el: el('path', g, { 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }) });
    for (let i = 0; i < pool.length; i++) {
      const P = pool[i], c = cmds[i];
      if (!c) { if (!P.hidden) { P.el.setAttribute('display', 'none'); P.hidden = true; } continue; }
      if (P.hidden) { P.el.removeAttribute('display'); P.hidden = false; }
      setA(P, 'd', c.d);
      setA(P, 'fill', c.fill);
      setA(P, 'stroke', c.stroke);
      setA(P, 'stroke-width', c.sw.toFixed(2));
      setA(P, 'opacity', c.op >= 0.999 ? '1' : c.op.toFixed(3));
      setA(P, 'stroke-dasharray', c.dash);
      setA(P, 'fill-opacity', c.fo == null || c.fo >= 0.999 ? '1' : c.fo.toFixed(3));
      setA(P, 'stroke-opacity', c.so == null || c.so >= 0.999 ? '1' : c.so.toFixed(3));
    }
  };

  /* ---------- Твин ---------- */
  function Tween(v) { this.from = v; this.to = v; this.t0 = 0; this.dur = 0; this.delay = 0; this.fn = ease.inOut; }
  Tween.prototype.set = function (v) { this.from = this.to = v; this.dur = 0; return this; };
  Tween.prototype.go = function (v, dur, opt) {
    opt = opt || {};
    const now = opt.now == null ? performance.now() : opt.now;
    this.from = opt.from == null ? this.get(now) : opt.from;
    this.to = v; this.t0 = now + (opt.delay || 0); this.dur = Math.max(1, dur); this.fn = opt.ease || ease.inOut;
    return this;
  };
  Tween.prototype.get = function (now) {
    if (!this.dur) return this.to;
    const p = clamp((now - this.t0) / this.dur);
    return this.from + (this.to - this.from) * this.fn(p);
  };

  /* =====================================================================
     ПРИМИТИВЫ
     ===================================================================== */
  function box(o) {
    const x = o.x, y = o.y, z = o.z, w = o.w, d = o.d, h = o.h;
    const c = o.c || PAL.navy, fc = o.fc || PAL.white, top = o.top || fc;
    const F = (p, n, f2) => ({ p, n, c, fc: f2, w: o.w2, dash: o.dash, ns: o.ns, keep: o.keep });
    return {
      layer: o.layer, order: o.order, op: o.op, at: [x + w / 2, y + d / 2, z + h / 2], ord: 'seq',
      g: [
        F([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]], [0, 0, -1], fc),
        F([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], [0, 1, 0], fc),
        F([[x, y, z], [x, y + d, z], [x, y + d, z + h], [x, y, z + h]], [-1, 0, 0], fc),
        F([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], [1, 0, 0], fc),
        F([[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]], [0, -1, 0], fc),
        F([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], [0, 0, 1], top)
      ]
    };
  }
  /* мягкая короткая тень под прямоугольным основанием */
  function footShadow(x, y, w, d, z, op, grow) {
    const g = grow == null ? 10 : grow;
    return { layer: 'shadow', shadow: true, p: [[x - g * 0.2, y - g * 0.2, z], [x + w + g, y - g * 0.2, z], [x + w + g, y + d + g, z], [x - g * 0.2, y + d + g, z]], op: op == null ? 0.12 : op };
  }

  function arcY(x, y, z, r, a0, a1, N) {
    const a = [];
    for (let i = 0; i <= N; i++) { const t = a0 + (a1 - a0) * i / N; a.push([x + r * Math.cos(t), y, z + r * Math.sin(t)]); }
    return a;
  }
  /* Цилиндр (ось вдоль y): во фронтальном виде — круг, в изометрии — вал. */
  function cylY(o) {
    const x = o.x, z = o.z, r = o.r, y0 = o.y0, y1 = o.y1, N = o.seg || 36;
    const a0 = o.a0 == null ? 0 : o.a0, a1 = o.a1 == null ? Math.PI * 2 : o.a1, full = o.a0 == null;
    const c = o.c || PAL.navy, fc = o.fc || PAL.white;
    const g = [];
    for (let i = 0; i < N; i++) {
      const t0 = a0 + (a1 - a0) * i / N, t1 = a0 + (a1 - a0) * (i + 1) / N, tm = (t0 + t1) / 2;
      g.push({ p: [[x + r * Math.cos(t0), y0, z + r * Math.sin(t0)], [x + r * Math.cos(t1), y0, z + r * Math.sin(t1)], [x + r * Math.cos(t1), y1, z + r * Math.sin(t1)], [x + r * Math.cos(t0), y1, z + r * Math.sin(t0)]], n: [Math.cos(tm), 0, Math.sin(tm)], c, fc, ns: true });
    }
    g.push({ sil: { x, z, r, y0, y1, a0: full ? null : a0, a1: full ? null : a1 }, c, w: o.w2 });
    const capB = arcY(x, y1, z, r, a0, a1, N), capF = arcY(x, y0, z, r, a0, a1, N);
    if (full) { capB.pop(); capF.pop(); }
    g.push({ p: capB.reverse(), n: [0, 1, 0], c, fc: o.cap || fc, w: o.w2 });
    g.push({ p: capF, n: [0, -1, 0], c, fc: o.cap || fc, w: o.w2 });
    if (o.deco) for (const dd of o.deco(x, y0 - 0.6, z, r)) g.push(dd);
    return { g, ord: 'seq', at: [x, (y0 + y1) / 2, z], layer: o.layer, order: o.order, op: o.op };
  }
  function ringY(x, y, z, r, c, w) { const p = arcY(x, y, z, r, 0, Math.PI * 2, 40); return { line: true, p, n: [0, -1, 0], c: c || PAL.navy, w: w || 0.7 }; }
  function lineP(p, c, w, dash, extra) { return Object.assign({ line: true, p, c: c || PAL.navy, w: w || 1, dash }, extra || {}); }

  /* =====================================================================
     ГИБКАЯ СОЛНЕЧНАЯ ПАНЕЛЬ — главный объект
     Форма задаётся кривизной вдоль длины kappa(u) (численное
     интегрирование) → плоская, изогнутая, волна, рулон (спираль).
     explode — разнесение на два условных слоя (подложка / ячейки).
     ===================================================================== */
  function panel(o) {
    const w = o.w, d = o.d, nx = o.nx || 6, ny = o.ny || 4;
    const m = o.margin == null ? 16 : o.margin, gp = o.gap == null ? 9 : o.gap, sub = o.sub || 3;
    const P0 = o.pos || [0, 0, 0];
    const fr = o.frame || {}, rx = (fr.rx || 0) * DEG, ry = (fr.ry || 0) * DEG, rz = (fr.rz || 0) * DEG;
    const R = v => rot3(v, rx, ry, rz);
    const kap = o.kappa || (() => 0);
    const NS_ = Math.max(48, Math.ceil(w / 3)), du = w / NS_;
    const TH = new Float64Array(NS_ + 1), X = new Float64Array(NS_ + 1), Z = new Float64Array(NS_ + 1);
    TH[0] = o.theta0 || 0;
    for (let i = 1; i <= NS_; i++) {
      const um = (i - 0.5) * du, k = kap(um);
      const tm = TH[i - 1] + k * du / 2;
      TH[i] = TH[i - 1] + k * du;
      X[i] = X[i - 1] + Math.cos(tm) * du;
      Z[i] = Z[i - 1] + Math.sin(tm) * du;
    }
    let cx0 = 0, cz0 = 0;
    if (o.anchor != null) { const f = o.anchor * NS_, i = Math.min(NS_ - 1, Math.floor(f)), r = f - i; cx0 = X[i] + (X[i + 1] - X[i]) * r; cz0 = Z[i] + (Z[i + 1] - Z[i]) * r; }
    else { let sx = 0, sz = 0; for (let i = 0; i <= NS_; i++) { sx += X[i]; sz += Z[i]; } cx0 = sx / (NS_ + 1); cz0 = sz / (NS_ + 1); }
    const at = u => { const f = clamp(u / w) * NS_, i = Math.min(NS_ - 1, Math.floor(f)), r = f - i; return [X[i] + (X[i + 1] - X[i]) * r, Z[i] + (Z[i + 1] - Z[i]) * r, TH[i] + (TH[i + 1] - TH[i]) * r]; };
    const S = (u, v, lift) => { const q = at(u); const nl = [-Math.sin(q[2]), 0, Math.cos(q[2])]; const L = lift || 0; const p = R([q[0] - cx0 + nl[0] * L, v - d / 2, q[1] - cz0 + nl[2] * L]); return [P0[0] + p[0], P0[1] + p[1], P0[2] + p[2]]; };
    const N = u => { const t = at(u)[2]; return R([-Math.sin(t), 0, Math.cos(t)]); };

    const C = o.c || PAL.navy, cellF = o.cf || PAL.blue, subF = o.sf || PAL.white, backF = o.bf || '#E4E8EF';
    const ex = o.explode || 0, lift = 1 + ex * (o.explodeH || 150);
    const cw = (w - 2 * m) / nx, ch = (d - 2 * m) / ny;
    const pieces = [[0, m, -1, 0]];
    for (let i = 0; i < nx; i++) {
      const s = m + i * cw, a = s + gp / 2, b = s + cw - gp / 2;
      pieces.push([s, a, -1, 0]);
      for (let j = 0; j < sub; j++) pieces.push([a + (b - a) * j / sub, a + (b - a) * (j + 1) / sub, i, (j === 0 ? 1 : 0) | (j === sub - 1 ? 2 : 0)]);
      pieces.push([b, s + cw, -1, 0]);
    }
    pieces.push([w - m, w, -1, 0]);

    const nodes = [], cellNodes = [];
    pieces.forEach((pc, idx) => {
      // uMax — панель обрезана по длине (часть уже намотана на рулон)
      const u0 = pc[0], u1 = o.uMax == null ? pc[1] : Math.min(pc[1], o.uMax);
      if (u1 - u0 < 0.01) return;
      const n = N((u0 + u1) / 2);
      const a0 = S(u0, 0), b0 = S(u1, 0), b1 = S(u1, d), a1 = S(u0, d);
      const g = [];
      g.push({ p: [a0, b0, b1, a1], n, two: true, c: C, fc: subF, fcb: backF, ns: true });
      g.push(lineP([a0, b0], C, 1.05, '', { two: true }), lineP([a1, b1], C, 1.05, '', { two: true }));
      if (idx === 0) g.push(lineP([a0, a1], C, 1.05));
      if (idx === pieces.length - 1) g.push(lineP([b0, b1], C, 1.05));
      const cg = [];
      if (pc[2] >= 0) {
        for (let j = 0; j < ny; j++) {
          const v0 = m + j * ch + gp / 2, v1 = m + (j + 1) * ch - gp / 2;
          const p = [S(u0, v0, lift), S(u1, v0, lift), S(u1, v1, lift), S(u0, v1, lift)];
          cg.push({ p, n, c: C, fc: cellF, fcb: '#DCE3EA', two: ex > 0.01, ns: true });
          const Ln = q => lineP(q, C, 0.6, '', { n, two: ex > 0.01 });
          cg.push(Ln([p[0], p[1]]), Ln([p[3], p[2]]));
          if (pc[3] & 1) cg.push(Ln([p[0], p[3]]));
          if (pc[3] & 2) cg.push(Ln([p[1], p[2]]));
        }
      }
      if (ex > 0.01) {
        nodes.push({ g, ord: 'seq', at: S((u0 + u1) / 2, d / 2) });
        if (cg.length) cellNodes.push({ g: cg, ord: 'seq', at: S((u0 + u1) / 2, d / 2, lift) });
      } else {
        nodes.push({ g: g.concat(cg), ord: 'seq', at: S((u0 + u1) / 2, d / 2) });
      }
    });
    if (ex > 0.01) {
      // направляющие «разнесённого вида»
      const corners = [[0, 0], [w, 0], [w, d], [0, d]];
      corners.forEach(cv => nodes.push(lineP([S(cv[0], cv[1]), S(cv[0], cv[1], lift)], PAL.burgundy, 0.8, '4 6', { op: clamp(ex * 2), order: 1 })));
      // контур слоя ячеек
      const ring = [S(m, m, lift), S(w - m, m, lift), S(w - m, d - m, lift), S(m, d - m, lift)];
      cellNodes.push(lineP(ring, C, 0.9, '', { closed: true, op: clamp(ex * 2), order: 1 }));
    }
    const all = nodes.concat(cellNodes);
    if (o.op != null) all.forEach(nd => (nd.op = (nd.op == null ? 1 : nd.op) * o.op));
    if (o.shadow && !(o.uMax != null && o.uMax <= 0.5)) {
      const gz = o.shadow.z || 0, poly = [], wS = o.uMax == null ? w : clamp(o.uMax, 0, w); // тень только у ненамотанной части
      for (let i = 0; i <= 24; i++) { const q = S(wS * i / 24, 0); poly.push([q[0] + 12, q[1] + 12, gz]); }
      for (let i = 24; i >= 0; i--) { const q = S(wS * i / 24, d); poly.push([q[0] + 12, q[1] + 12, gz]); }
      all.push({ layer: 'shadow', shadow: true, p: poly, op: (o.shadow.op == null ? 0.12 : o.shadow.op) * (o.op == null ? 1 : o.op) });
    }
    return {
      nodes: all,
      anchors: {
        center: S(w / 2, d / 2), margin: S(m * 0.45, d * 0.5), cells: S(w * 0.12, d * 0.9, lift), substrate: S(w * 0.92, d * 0.08),
        cell: (i, j) => S(m + (i + 0.5) * cw, m + (j + 0.5) * ch, lift)
      }
    };
  }

  /* Кривизна для типовых состояний */
  const KAPPA = {
    flat: () => 0,
    arch: (w, k) => () => -k,                                  // равномерный изгиб
    wave: (w, a) => u => a * Math.sin(2 * Math.PI * u / w + 0.6), // волна
    roll: (w, r0, r1) => u => 1 / (r0 - (r0 - r1) * u / w)     // спираль рулона
  };

  /* Изометрическая сетка «пола» */
  function grid(o) {
    const s = o.size || 1000, st = o.step || 100, z = o.z || 0, c = o.c || '#D9DDE3', out = [];
    const ox = o.x || 0, oy = o.y || 0;
    for (let v = -s; v <= s + 0.1; v += st) {
      out.push({ layer: 'ground', line: true, p: [[ox + v, oy - s, z], [ox + v, oy + s, z]], c, w: 0.55, op: o.op });
      out.push({ layer: 'ground', line: true, p: [[ox - s, oy + v, z], [ox + s, oy + v, z]], c, w: 0.55, op: o.op });
    }
    return out;
  }

  /* =====================================================================
     БИБЛИОТЕКА ОБЪЕКТОВ (одинаковые форма, пропорции и цвет везде)
     ===================================================================== */
  const obj = {};
  obj.panel = panel;

  /* Промышленный модуль (оборудование). h — высота корпуса (∝ стоимости) */
  obj.equipment = function (o) {
    const x = o.x, y = o.y, s = o.s || 170, h = Math.max(2, o.h), z = o.z || 0, op = o.op;
    const out = [footShadow(x - s / 2, y - s / 2, s, s, z, 0.12 * (op == null ? 1 : op)), box({ x: x - s / 2, y: y - s / 2, z, w: s, d: s, h, fc: PAL.white, top: '#EEF1F7', op })];
    if (h > 40) {
      // панель управления и вал подачи — узнаваемость «станка»
      if (o.roller) out.push(cylY({ x: x + s * 0.12, z: z + h + 18, r: 18, y0: y - s * 0.38, y1: y + s * 0.38, fc: PAL.blue, op }));
      out.push(cylY({ x: x + s / 2 + 16, z: z + h * 0.45, r: 16, y0: y - s * 0.36, y1: y + s * 0.36, fc: PAL.blue, op }));
      out.push(box({ x: x - s / 2 + 14, y: y - s / 2 - 0.5, z: z + h - 46, w: 56, d: 1, h: 30, fc: PAL.white, op, ns: false }));
    }
    return out;
  };
  /* Сырьё: стопка листов материала */
  obj.sheets = function (o) {
    const x = o.x, y = o.y, s = o.s || 170, h = Math.max(2, o.h), n = o.n || 8, op = o.op, out = [footShadow(x - s / 2, y - s / 2, s, s, 0, 0.12 * (op == null ? 1 : op))];
    const t = h / n, g = [];
    for (let i = 0; i < n; i++) {
      const sh = (i % 2 ? 5 : -4);
      g.push(box({ x: x - s / 2 + sh, y: y - s / 2 - sh * 0.6, z: i * t, w: s, d: s, h: t * 0.82, fc: i === n - 1 ? PAL.blue : PAL.white, op, w2: 0.8 }));
    }
    // листы рисуются строго снизу вверх: из-за сдвига листа нижний иначе мог перекрыть верхний
    out.push({ g, ord: 'seq', at: [x, y, h / 2] });
    return out;
  };
  /* Денежные средства: компактный блок с бандеролью */
  /* Деньги: объём, заполненный пачками купюр. Каждая пачка — зелёный блок
     с узкой бумажной бандеролью поперёк; верхний слой может быть неполным.
     x0, y0 — ближний левый угол основания; w × d — площадка; h — высота.   */
  obj.money = function (o) {
    const x0 = o.x0, y0 = o.y0, z0 = o.z || 0, w = o.w, d = o.d, h = o.h, op = o.op, g = [];
    if (!(h > 0.8)) return { g, ord: 'sort', op, order: o.order, at: [x0 + w / 2, y0 + d / 2, z0] };
    const nx = Math.max(1, Math.round(w / 150)), ny = Math.max(1, Math.round(d / 70)), gap = 4, T = o.t || 20;
    const bw = w / nx - gap, bd = d / ny - gap, layers = Math.ceil(h / T - 0.01);
    for (let L = 0; L < layers; L++) {
      const th = Math.min(T, h - L * T) - 1.2, z = z0 + L * T;
      if (th < 0.6) continue;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const bx = x0 + i * (bw + gap) + gap / 2, by = y0 + j * (bd + gap) + gap / 2;
        g.push({ g: [
          box({ x: bx, y: by, z, w: bw, d: bd, h: th, fc: '#E4EFE8', top: '#CFE2D6', c: PAL.navy, w2: 0.8 }),
          box({ x: bx + bw / 2 - 7, y: by - 0.6, z: z - 0.3, w: 14, d: bd + 1.2, h: th + 0.6, fc: '#FFFFFF', top: '#FFFFFF', c: PAL.navy, w2: 0.7 })
        ], ord: 'seq', at: [bx + bw / 2, by + bd / 2, z + th / 2] });
      }
    }
    return { g, ord: 'sort', op, order: o.order, at: [x0 + w / 2, y0 + d / 2, z0 + h / 2] };
  };
  obj.cashBlock = function (o) {
    const x = o.x, y = o.y, s = o.s || 170, h = Math.max(2, o.h), op = o.op;
    return [
      footShadow(x - s / 2, y - s * 0.32, s, s * 0.64, 0, 0.12 * (op == null ? 1 : op)),
      obj.money({ x0: x - s / 2, y0: y - s * 0.32, w: s, d: s * 0.64, h, op })
    ];
  };
  /* Предоплаченное страхование: временная шкала 24 мес. (12 — израсходованы) */
  obj.insurance = function (o) {
    const x = o.x, y = o.y, seg = o.seg || 26, h = o.h || 10, op = o.op, out = [];
    for (let i = 0; i < 24; i++) {
      const used = i < 12;
      out.push(box({ x: x + i * seg, y, z: 0, w: seg - 5, d: 46, h: used ? 2 : h, fc: used ? '#F7F8FA' : PAL.blue, c: used ? '#AEB6C4' : PAL.navy, dash: used ? '3 3' : '', op, w2: 0.8 }));
    }
    out.push(footShadow(x + 12 * seg, y, 12 * seg, 46, 0, 0.08 * (op == null ? 1 : op), 6));
    return out;
  };
  /* Офисные принадлежности: маленькая коробка */
  obj.supplies = function (o) {
    const s = o.s || 40, op = o.op;
    return [footShadow(o.x - s / 2, o.y - s / 2, s, s, 0, 0.1 * (op == null ? 1 : op), 5), box({ x: o.x - s / 2, y: o.y - s / 2, z: 0, w: s, d: s, h: Math.max(2, o.h), fc: PAL.white, op, w2: 0.8 })];
  };
  /* Призрачный срез (например, начисленная амортизация) */
  obj.ghost = function (o) {
    return box({ x: o.x, y: o.y, z: o.z, w: o.w, d: o.d, h: o.h, c: PAL.burgundy, fc: '#FBEFF3', top: '#FBEFF3', dash: '6 5', op: o.op });
  };
  /* Платформа-подиум */
  obj.platform = function (o) {
    return Object.assign(box({ x: o.x, y: o.y, z: -14, w: o.w, d: o.d, h: 14, c: '#B7BFCC', fc: PAL.white, top: '#FAFBFC', op: o.op, w2: 0.8 }), { order: -1 });
  };

  /* Статичная иконка из библиотеки */
  function icon(nodes, opt) {
    opt = opt || {};
    const sz = opt.size || 120;
    const svg = el('svg', null, { viewBox: '0 0 ' + sz + ' ' + sz, class: 'iso-icon', 'aria-hidden': 'true' });
    const R = new Renderer(svg, { blur: 3 });
    R.draw(nodes, camera({ yaw: opt.yaw == null ? -35 : opt.yaw, pitch: opt.pitch == null ? 30 : opt.pitch, scale: opt.scale || 0.5, cx: sz / 2, cy: sz * 0.62, tx: opt.tx || 0, ty: 0, tz: opt.tz || 0 }), { sw: 1.4 });
    return svg;
  }

  /* экранная точка мира для произвольного ракурса (без рендерера) */
  function projCam(cam, p) { const q = proj(basis(camera(cam)), p); return [q[0], q[1]]; }

  global.ISO = { projCam, PAL, DEG, clamp, lerp, ease, mix, rgb, css, camera, lerpCam, CAMKEYS, Renderer, Tween, box, cylY, ringY, lineP, panel, KAPPA, grid, footShadow, obj, icon, el };
})(window);
