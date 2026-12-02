/* =====================================================================
   Active Surfaces · библиотека объектов (часть 2)
   Здание, производственная линия, портретные плоскости, сеть
   исходных данных, водопад-мост. Все объекты — тот же стиль
   «цветные линии» и та же палитра, что и в iso.js.
   ===================================================================== */
(function () {
  'use strict';
  const { box, cylY, ringY, lineP, footShadow, panel, PAL, obj, clamp, ease } = ISO;
  const opv = op => (op == null ? 1 : op);

  function arcXZ(x, y, z, r, a0, a1, N) {
    const a = [];
    for (let i = 0; i <= N; i++) { const t = a0 + (a1 - a0) * i / N; a.push([x + r * Math.cos(t), y, z + r * Math.sin(t)]); }
    return a;
  }
  const rect = (pts, c, w, dash, n, op) => lineP(pts, c, w, dash, { closed: true, n, op });

  /* ---------- Коробка заказа (готовая продукция / заказ покупателя) ---------- */
  obj.orderBox = function (o) {
    const s = o.s || 110, h = s * 0.8, z = o.z || 0, op = o.op;
    return [
      footShadow(o.x - s / 2, o.y - s / 2, s, s, z, 0.1 * opv(op)),
      box({ x: o.x - s / 2, y: o.y - s / 2, z, w: s, d: s, h, fc: PAL.white, top: '#F4F6F9', op }),
      box({ x: o.x - 9, y: o.y - s / 2 - 0.8, z, w: 18, d: s + 1.6, h: h + 0.8, fc: PAL.blue, top: PAL.blue, op })
    ];
  };

  /* ---------- ЗДАНИЕ ----------
     unused — подсветка свободных поверхностей (0..1)
     flex   — гибкие панели на фасаде и изогнутой кровле (0..1)            */
  // пропорции ячейки панели «План»: ширина 1500, поля 20, 12 × 4 ячейки, зазор 11
  const T_CW = (1500 - 40) / 12, T_U = T_CW - 11, T_V = (520 - 40) / 4 - 11;
  const ROOF_CW = (112 - 10) / 3, ROOF_G = ROOF_CW * 11 / (T_U + 11); // зазор / ячейка как у панели «План»
  const ROOF_U = ROOF_CW - ROOF_G, ROOF_D = 3 * (ROOF_U * T_V / T_U + ROOF_G) + 10;
  obj.roofCellU = ROOF_U; obj.planCellU = T_U; obj.planCellV = T_V;
  function hexMix(a, b, t) {
    const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
    return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  obj.building = function (o) {
    const op = o.op, out = [];
    out.push(footShadow(0, -170, 420, 340, 0, 0.1 * opv(op), 26));
    // главный корпус + окна фасада (одна группа — окна всегда поверх стены)
    const main = [box({ x: 0, y: -170, z: 0, w: 420, d: 340, h: 400, fc: PAL.white, top: '#F6F7F9', op })];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
      const x0 = 42 + i * 92, z0 = 46 + j * 68, y = -170.8;
      main.push(rect([[x0, y, z0], [x0 + 58, y, z0], [x0 + 58, y, z0 + 42], [x0, y, z0 + 42]], PAL.navySoft, 0.75, '', [0, -1, 0], op));
    }
    out.push({ g: main, ord: 'seq', at: [210, 0, 200] });
    out.push(box({ x: -6, y: -176, z: 400, w: 432, d: 352, h: 10, fc: '#EEF1F5', op }));
    // пристройка с изогнутой кровлей
    out.push(footShadow(-360, -150, 340, 300, 0, 0.1 * opv(op), 20));
    out.push({ g: [box({ x: -360, y: -150, z: 0, w: 340, d: 300, h: 140, fc: PAL.white, top: '#F6F7F9', op }), rect([[-240, -150.8, 0], [-140, -150.8, 0], [-140, -150.8, 96], [-240, -150.8, 96]], PAL.navySoft, 0.75, '', [0, -1, 0], op)], ord: 'seq', at: [-190, 0, 70] });
    out.push(cylY({ x: -190, z: 140, r: 170, y0: -150, y1: 150, a0: 0, a1: Math.PI, seg: 40, fc: PAL.white, op }));
    // традиционные жёсткие панели на крыше. Ячейка повторяет пропорции ячейки панели
    // со слайда «План» (зазор / ширина / высота), чтобы крупные планы совпали при склейке.
    // tint 1 → цвета гибкой панели (момент склейки), 0 → серые жёсткие панели
    const tn = clamp(o.tint || 0), roofC = hexMix(PAL.navySoft, PAL.navy, tn), roofF = hexMix('#DCE2EC', PAL.blue, tn);
    let bCell = null;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const rp = panel({ w: 112, d: ROOF_D, nx: 3, ny: 3, sub: 3, margin: 5, gap: ROOF_G, frame: { rx: 24 }, pos: [72 + i * 138, -78 + j * 128, 446], c: roofC, cf: roofF, op });
      // панели и стойки стоят на крыше: рисуются после плиты крыши, иначе она срезает их нижний край
      rp.nodes.forEach(nd => (nd.order = 0.5));
      out.push(...rp.nodes);
      if (i === 1 && j === 0) bCell = rp.anchors.cell(1, 1);
      out.push(Object.assign(box({ x: 68 + i * 138, y: -70 + j * 128, z: 410, w: 8, d: 8, h: 26, fc: PAL.white, op, w2: 0.7 }), { order: 0.4 }));
    }
    // свободные поверхности
    const u = clamp(o.unused || 0);
    if (u > 0.01) {
      const uo = opv(op) * u;
      out.push({ p: [[421.5, -150, 30], [421.5, 150, 30], [421.5, 150, 380], [421.5, -150, 380]], n: [1, 0, 0], c: PAL.burgundy, fc: '#FBE9EF', dash: '10 8', op: uo });
      [-140, -60, 20, 100].forEach(y => out.push(lineP(arcXZ(-190, y, 140, 172, 0.25, Math.PI - 0.25, 30), PAL.burgundy, 1.1, '10 8', { op: uo, order: 1 })));
      out.push(lineP(arcXZ(-190, -151, 140, 172, 0.25, Math.PI - 0.25, 30), PAL.burgundy, 1.1, '10 8', { op: uo, n: [0, -1, 0] }));
    }
    // гибкие панели Active Surfaces
    const f = clamp(o.flex || 0);
    let fCell = null;
    if (f > 0.01) {
      const fo = opv(op) * ease.out(f);
      // панель на фасаде; navy 1 → ячейки цвета шаблона РАНХиГС (наезд на слайд «Спасибо»)
      const fp = panel({ w: 330, d: 280, nx: 5, ny: 4, sub: 1, margin: 10, gap: 7, frame: { ry: 90 }, pos: [423 + (1 - f) * 260, 0, 205], op: fo, cf: hexMix(PAL.blue, '#002A5C', clamp(o.navy || 0)) });
      out.push(...fp.nodes);
      fCell = fp.anchors.cell(2, 1);
      out.push(...panel({ w: 430, d: 260, nx: 7, ny: 4, sub: 2, margin: 10, gap: 7, kappa: () => -1 / 173 * f, theta0: 215 / 173 * f, anchor: 0.5, pos: [-190, 0, 313 + (1 - f) * 200], op: fo }).nodes);
    }
    return { nodes: out, anchors: { bRoof: [210, 0, 480], bFacade: [421, -60, 380], bVault: [-190, -150, 312], bCell, fCell } };
  };

  /* ---------- ПРОИЗВОДСТВЕННАЯ ЛИНИЯ ROLL-TO-ROLL ----------
     s — пройденный лентой путь (движение материала)                      */
  obj.rollLine = function (o) {
    const s = o.s || 0, op = o.op;
    const L = 270, y0 = -L / 2, y1 = L / 2, wy0 = -100, wy1 = 100;
    const nodes = [];
    nodes.push(footShadow(-800, -175, 1600, 350, -46, 0.08 * opv(op), 26));
    nodes.push(Object.assign(box({ x: -800, y: -175, z: -46, w: 1600, d: 350, h: 46, fc: PAL.white, top: '#F6F7F9', op }), { order: -1 }));
    const rolls = [
      { x: -620, z: 178, r: 102, fc: PAL.white, rings: true, dir: -1 },
      { x: -330, z: 198, r: 32, fc: PAL.white, dir: -1 },
      { x: 0, z: 190, r: 40, fc: PAL.white, dir: -1 },
      { x: 0, z: 282, r: 52, fc: '#FBEFF3', c: PAL.burgundy, dir: 1 },
      { x: 330, z: 198, r: 32, fc: PAL.white, dir: -1 },
      { x: 620, z: 170, r: 90, fc: PAL.blue, rings: true, dir: -1 }
    ];
    [[-620, 178], [-330, 198], [0, 282], [330, 198], [620, 170]].forEach(q => nodes.push(box({ x: q[0] - 12, y: y1 + 8, z: 0, w: 24, d: 18, h: q[1], fc: '#EEF1F5', op, w2: 0.8 })));
    rolls.forEach((R, ri) => {
      const c = R.c || PAL.navy, ang = -Math.PI / 4 + R.dir * s / R.r;
      // подающий рулон проявляется, когда на его место приезжает рулон с намотанной лентой
      const rop = ri === 0 && o.reel != null ? opv(op) * o.reel : op;
      if (rop != null && rop <= 0.004) return;
      nodes.push(cylY({
        x: R.x, z: R.z, r: R.r, y0, y1, c, fc: R.fc, op: rop,
        deco: (x, y, z, r) => {
          const d = [];
          if (R.rings) [0.5, 0.7, 0.88].forEach(k => d.push(ringY(x, y, z, r * k, c, 0.5)));
          d.push({ p: arcXZ(x, y - 0.2, z, r * 0.22, 0, Math.PI * 2, 20).slice(0, -1), n: [0, -1, 0], c, fc: PAL.white });
          d.push(lineP([[x + r * 0.26 * Math.cos(ang), y - 0.4, z + r * 0.26 * Math.sin(ang)], [x + r * 0.86 * Math.cos(ang), y - 0.4, z + r * 0.86 * Math.sin(ang)]], c, 1.6, '', { n: [0, -1, 0] }));
          return d;
        }
      }));
    });
    // лента
    const ctrl = [[-620, 280], [-330, 230], [330, 230], [620, 260]];
    const path = [{ x: ctrl[0][0], z: ctrl[0][1], s: 0 }];
    for (let i = 1; i < ctrl.length; i++) {
      const a = ctrl[i - 1], b = ctrl[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 24));
      for (let j = 1; j <= n; j++) { const t = j / n; const p = { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t }; const q = path[path.length - 1]; p.s = q.s + Math.hypot(p.x - q.x, p.z - q.z); path.push(p); }
    }
    let nipS = 0;
    for (let i = 1; i < path.length; i++) if (path[i - 1].x <= 0 && path[i].x >= 0) { nipS = path[i - 1].s + (0 - path[i - 1].x) / (path[i].x - path[i - 1].x) * (path[i].s - path[i - 1].s); break; }
    const endS = path[path.length - 1].s - 4, pitch = 46, cl = 36, rows = 4, rm = 12, rh = (wy1 - wy0 - 2 * rm) / rows;
    const off = ((s % pitch) + pitch) % pitch, cells = [];
    for (let k = -1; nipS + k * pitch < endS; k++) {
      const c0 = Math.max(nipS, nipS + k * pitch + off), c1 = Math.min(endS, nipS + k * pitch + off + cl);
      if (c1 - c0 > 0.5) cells.push([c0, c1]);
    }
    for (let i = 1; i < path.length; i++) {
      const A = path[i - 1], B = path[i], dx = B.x - A.x, dz = B.z - A.z, ln = Math.hypot(dx, dz), n = [-dz / ln, 0, dx / ln];
      const g = [{ p: [[A.x, wy0, A.z], [B.x, wy0, B.z], [B.x, wy1, B.z], [A.x, wy1, A.z]], n, two: true, fc: PAL.white, fcb: '#E4E8EF', ns: true }];
      for (const c of cells) {
        const p0 = Math.max(c[0], A.s), p1 = Math.min(c[1], B.s);
        if (p1 - p0 < 0.4) continue;
        const t0 = (p0 - A.s) / (B.s - A.s), t1 = (p1 - A.s) / (B.s - A.s);
        const xa = A.x + dx * t0, za = A.z + dz * t0 + 0.8, xb = A.x + dx * t1, zb = A.z + dz * t1 + 0.8;
        for (let r = 0; r < rows; r++) {
          const v0 = wy0 + rm + r * rh + 4, v1 = wy0 + rm + (r + 1) * rh - 4;
          g.push({ p: [[xa, v0, za], [xb, v0, zb], [xb, v1, zb], [xa, v1, za]], n, fc: PAL.blue, ns: true, keep: true });
        }
      }
      g.push(lineP([[A.x, wy0, A.z], [B.x, wy0, B.z]], PAL.navy, 0.9), lineP([[A.x, wy1, A.z], [B.x, wy1, B.z]], PAL.navy, 0.9));
      nodes.push({ g, ord: 'seq', at: [(A.x + B.x) / 2, 0, (A.z + B.z) / 2 + 2], op });
    }
    return { nodes, anchors: { lUnwind: [-620, 0, 300], lPrint: [0, 0, 345], lRewind: [620, 0, 270] } };
  };

  /* ---------- Переход «линия → путь задания» (слайд 5 → 6) ----------
     Станок растворяется, лента опускается на пол, выпрямляется и сужается
     в дорожку схемы задания; 15 напечатанных ячеек по очереди перелетают
     в сетку 5 × 3 и становятся карточками хозяйственных операций.
     m: 0…1 — ход перехода; s — пройденный лентой путь (как у станка).          */
  const LINE_CTRL = [[-620, 280], [-330, 230], [330, 230], [620, 260]], RD_X0 = -760;
  obj.lineToMap = function (o) {
    const m = clamp(o.m || 0), op = opv(o.op), out = [];
    if (m < 0.001) return { nodes: out, anchors: {} };
    const lerp = (a, b, t) => a + (b - a) * t;
    const path = [{ x: LINE_CTRL[0][0], z: LINE_CTRL[0][1], s: 0 }];
    for (let i = 1; i < LINE_CTRL.length; i++) {
      const a = LINE_CTRL[i - 1], b = LINE_CTRL[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 24));
      for (let j = 1; j <= n; j++) { const t = j / n, p = { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t }, q = path[path.length - 1]; p.s = q.s + Math.hypot(p.x - q.x, p.z - q.z); path.push(p); }
    }
    const at = sv => { for (let i = 1; i < path.length; i++) if (path[i].s >= sv) { const A = path[i - 1], B = path[i], t = (sv - A.s) / (B.s - A.s); return { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t }; } const L = path[path.length - 1]; return { x: L.x, z: L.z }; };
    // лента → дорожка: вниз на пол, прямо, узко; затем растворяется в пунктир схемы
    const a = ease.inOut(clamp(m / 0.45)), so = op * (1 - clamp((m - 0.45) / 0.15));
    const X = x => lerp(x, -620 + (x + 620) * 1260 / 1240, a), Z = z => lerp(z, 1, a), hw = lerp(100, 2.5, a);
    if (so > 0.01) for (let i = 1; i < path.length; i++) {
      const A = path[i - 1], B = path[i], xa = X(A.x), xb = X(B.x), za = Z(A.z), zb = Z(B.z), dx = xb - xa, dz = zb - za, ln = Math.hypot(dx, dz) || 1, n = [-dz / ln, 0, dx / ln];
      out.push({ g: [{ p: [[xa, -hw, za], [xb, -hw, zb], [xb, hw, zb], [xa, hw, za]], n, two: true, fc: PAL.white, fcb: '#E4E8EF', ns: true },
        lineP([[xa, -hw, za], [xb, -hw, zb]], PAL.navy, 0.9), lineP([[xa, hw, za], [xb, hw, zb]], PAL.navy, 0.9)], ord: 'seq', at: [(xa + xb) / 2, 0, (za + zb) / 2 + 1], op: so });
    }
    // напечатанные ячейки (тот же шаг, что у станка)
    let nipS = 0;
    for (let i = 1; i < path.length; i++) if (path[i - 1].x <= 0 && path[i].x >= 0) { nipS = path[i - 1].s + (0 - path[i - 1].x) / (path[i].x - path[i - 1].x) * (path[i].s - path[i - 1].s); break; }
    const endS = path[path.length - 1].s - 4, pitch = 46, cl = 36, rows = 4, rm = 12, rh = (200 - 2 * rm) / rows, wy0 = -100;
    const off = (((o.s || 0) % pitch) + pitch) % pitch, cols = [];
    for (let k = -1; nipS + k * pitch < endS; k++) {
      const c0 = Math.max(nipS, nipS + k * pitch + off), c1 = Math.min(endS, nipS + k * pitch + off + cl);
      if (c1 - c0 > 30) cols.push((c0 + c1) / 2);
    }
    const cells = [];
    cols.forEach(sm => { for (let r = 0; r < rows; r++) cells.push({ sm, y: wy0 + rm + (r + 0.5) * rh }); });
    cells.forEach((c, i) => {
      const p = at(c.sm), x0 = X(p.x), z0 = Z(p.z) + 0.8, y0 = c.y * lerp(1, 0.025, a);
      if (i >= 15) { // остальные ячейки уходят вместе с лентой
        const co = op * (1 - a);
        if (co > 0.01) out.push(box({ x: x0 - 18, y: y0 - 18, z: z0, w: 36, d: 36, h: 0.8, fc: PAL.blue, top: PAL.blue, op: co, w2: 0.6, keep: true }));
        return;
      }
      const t = ease.inOut(clamp((m - 0.12 - i * 0.022) / 0.5)), r = Math.floor(i / 5), cc = i % 5;
      const tx = RD_X0 - 110 + cc * 50, ty = 50 - r * 50, key = FIN.TX[i].key;
      const x = lerp(x0, tx, t), y = lerp(y0, ty, t), z = lerp(z0, 0, t) + Math.sin(Math.PI * t) * 110, sz = lerp(36, 38, t), h = lerp(0.8, 6, t);
      const fc = hexMix(PAL.blue, key ? '#E6EFF4' : PAL.white, t), top = hexMix(PAL.blue, key ? '#C7DFE8' : '#FFFFFF', t);
      out.push(box({ x: x - sz / 2, y: y - sz / 2, z, w: sz, d: sz, h, fc, top, c: PAL.navy, op: op * (1 - clamp((m - 0.96) / 0.04)), w2: 0.8, keep: true }));
    });
    return { nodes: out, anchors: {} };
  };

  /* ---------- Портретная плоскость (абстрактный силуэт, без лица) ---------- */
  obj.portrait = function (o) {
    const x = o.x, y = o.y, w = o.w || 190, h = Math.max(1, o.h), z = o.z || 0, op = o.op, out = [];
    out.push(footShadow(x - w / 2, y, w, 10, z, 0.1 * opv(op), 18));
    const g = [box({ x: x - w / 2, y, z, w, d: 10, h, fc: PAL.white, top: '#F6F7F9', op })];
    if (h > w * 0.9) {
      const yy = y - 0.7, k = clamp((h - w * 0.9) / (w * 0.4));
      const head = arcXZ(x, yy, z + h * 0.6, w * 0.17, 0, Math.PI * 2, 32);
      g.push(lineP(head, o.c || PAL.navy, 1.2, '', { n: [0, -1, 0], op: opv(op) * k }));
      g.push(lineP(arcXZ(x, yy, z + h * 0.06, w * 0.36, 0.15, Math.PI - 0.15, 24), o.c || PAL.navy, 1.2, '', { n: [0, -1, 0], op: opv(op) * k }));
      g.push(lineP([[x - w / 2 + 16, yy, z + 16], [x - w / 2 + 70, yy, z + 16]], o.accent || PAL.burgundy, 2.2, '', { n: [0, -1, 0], op: opv(op) * k }));
    }
    out.push({ g, ord: 'seq', at: [x, y + 5, z + h / 2] });
    return out;
  };

  /* ---------- ВОДОПАД / МОСТ ----------
     items: [{k:'start'|'neg'|'pos'|'end', v}] — блоки вдоль оси x.
     rise 0..1 — блоки появляются по очереди.                          */
  obj.bridge = function (o) {
    const items = o.items, K = o.K, step = o.step || 160, bw = o.bw || 110, x0 = o.x0 || 0, op = o.op, rise = o.rise == null ? 1 : o.rise;
    const out = [], anchors = {};
    let cum = 0;
    const n = items.length;
    const zl = [];
    items.forEach((it, i) => {
      const r = ease.out(clamp(rise * n - i));
      let a, b;
      if (it.k === 'start' || it.k === 'end') { a = 0; b = (it.k === 'end' ? cum : it.v); if (it.k === 'start') cum = it.v; }
      else { a = cum; b = cum + it.v; cum = b; }
      const lo = Math.min(a, b) * K, hi = Math.max(a, b) * K, x = x0 + i * step;
      const hgt = Math.max(1.5, (hi - lo) * r);
      const z = it.k === 'neg' ? hi - hgt : lo;
      const st = it.k === 'end' ? { fc: PAL.burgundy, top: '#D33A66', c: PAL.burgundy }
        : it.k === 'start' ? { fc: PAL.white, top: '#EEF1F7', c: PAL.navy }
        : it.k === 'neg' ? { fc: '#FBEFF3', top: '#FBEFF3', c: PAL.burgundy, dash: '6 5' }
        : { fc: PAL.blue, top: '#DCEBF1', c: PAL.navy };
      if (r > 0.01) {
        out.push(Object.assign(box({ x: x - bw / 2, y: -bw / 2, z, w: bw, d: bw, h: hgt, fc: st.fc, top: st.top, c: st.c, dash: st.dash, op: opv(op) * Math.min(1, r * 2) }), {}));
        if (z >= -0.5) out.push(footShadow(x - bw / 2, -bw / 2, bw, bw, Math.min(0, lo), 0.08 * opv(op) * r, 10));
      }
      anchors[(o.prefix || 'w') + i] = [x, -bw / 2, (it.k === 'neg' ? hi : Math.max(hi, lo)) * 1 + 8];
      if (it.k === 'end' && b < 0) anchors[(o.prefix || 'w') + i] = [x, -bw / 2, 8];
      zl.push({ x, level: (it.k === 'start') ? it.v * K : cum * K, r });
    });
    // соединительные уровни
    for (let i = 0; i < zl.length - 1; i++) {
      if (zl[i + 1].r < 0.2) continue;
      out.push(lineP([[zl[i].x + bw / 2, -bw / 2, zl[i].level], [zl[i + 1].x - bw / 2, -bw / 2, zl[i].level]], PAL.grey, 0.8, '3 5', { op: opv(op) * zl[i + 1].r }));
    }
    // линия нуля
    out.push(lineP([[x0 - bw, -bw / 2, 0], [x0 + (n - 1) * step + bw, -bw / 2, 0]], PAL.ink, 0.9, '', { op: opv(op), order: 1 }));
    return { nodes: out, anchors };
  };

  /* ---------- Сеть исходных данных (слайд 6) ---------- */
  obj.network = function (o) {
    const op = o.op, r = clamp(o.rise == null ? 1 : o.rise), out = [], anchors = {};
    const hub = [0, 0, 40];
    out.push(box({ x: -22, y: -22, z: 18, w: 44, d: 44, h: 44, fc: PAL.burgundy, top: '#D33A66', c: PAL.burgundy, op }));
    const items = [
      { id: 'dShares', at: [-360, -60], mk: (x, y) => obj.cashBlock({ x, y, s: 110, h: 46, op }) },
      { id: 'dLoan', at: [-180, -300], mk: (x, y) => [obj.ghost({ x: x - 50, y: y - 35, z: 0, w: 100, d: 70, h: 40, op })] },
      { id: 'dEq', at: [200, -320], mk: (x, y) => obj.equipment({ x, y, s: 100, h: 74, op }) },
      { id: 'dPilot', at: [380, -40], mk: (x, y) => panel({ w: 150, d: 100, nx: 3, ny: 2, sub: 1, margin: 8, gap: 6, pos: [x, y, 6], op }).nodes },
      { id: 'dOrder', at: [140, 260], mk: (x, y) => obj.orderBox({ x, y, s: 96, op }) },
      { id: 'dRaw', at: [-260, 230], mk: (x, y) => obj.sheets({ x, y, s: 100, h: 44, n: 5, op }) }
    ];
    items.forEach((it, i) => {
      const k = ease.out(clamp(r * items.length * 1.1 - i));
      if (k < 0.01) return;
      out.push(...it.mk(it.at[0], it.at[1]).map(nd => Object.assign(nd, { op: (nd.op == null ? 1 : nd.op) * k })));
      const p0 = [it.at[0], it.at[1], 20], p1 = [p0[0] + (hub[0] - p0[0]) * k, p0[1] + (hub[1] - p0[1]) * k, p0[2] + (hub[2] - p0[2]) * k];
      out.push(lineP([p0, p1], PAL.burgundy, 1.1, '', { op: opv(op) * k, order: -1 }));
      anchors[it.id] = [it.at[0], it.at[1], 90];
    });
    return { nodes: out, anchors };
  };
})();
