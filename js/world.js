/* =====================================================================
   Active Surfaces · ЕДИНЫЙ МИР
   Одно пространство и одна камера. Каждый слайд и шаг — «ракурс»
   (shot): положение камеры + состояние объектов. Наборы объектов
   (здание, панель, линия, активы, мосты…) живут в общих координатах и
   плавно появляются / исчезают. Типы переходов:
     move    — dolly / pan / orbit (перелёт камеры, наборы перетекают);
     through — наезд до крупного плана поверхности, подмена сцены под
               крупным планом, отъезд (match cut по фактуре);
     enter   — сцена «вырастает» из плана или крупного плана.
   ===================================================================== */
(function (global) {
  'use strict';
  const { clamp, lerp, ease, camera, CAMKEYS, Renderer, panel, KAPPA, obj, el } = ISO;

  /* ---------- Дорожка ключевых кадров ---------- */
  const STEP = () => 1; // мгновенный переход в начале сегмента
  function Track(v) { this.v = v; this.segs = []; }
  Track.prototype.set = function (v) { this.v = v; this.segs = []; };
  Track.prototype.seq = function (list, now) {
    let t = now, cur = this.get(now);
    const segs = [];
    for (const s of list) {
      t += s.delay || 0;
      segs.push({ t0: t, dur: Math.max(1, s.dur), from: s.from != null ? s.from : cur, to: s.to, fn: s.ease || ease.inOut });
      t += s.dur; cur = s.to;
    }
    this.segs = segs; this.v = cur;
  };
  Track.prototype.get = function (now) {
    if (!this.segs.length) return this.v;
    let val = this.segs[0].from;
    for (const s of this.segs) {
      if (now < s.t0) return val;
      if (now < s.t0 + s.dur) return s.from + (s.to - s.from) * s.fn((now - s.t0) / s.dur);
      val = s.to;
    }
    return val;
  };

  /* ---------- Активы: башня баланса (spread 0) ↔ разложенные объекты (spread 1) ----------
     В башне высоты 0,25 px на $1 000 (общая шкала с правой платформой —
     поэтому уровни сходятся); в разборе — 0,42 px на $1 000.            */
  const K = 0.42, KB = 0.25, A = FIN.assetsView;
  const AITEMS = [
    { key: 'eq', kind: 'eq', v: A.ppeNet, sx: -560, sy: 0, g: 1 },
    { key: 'inv', kind: 'inv', v: A.inventory, sx: -250, sy: 0, g: 2 },
    { key: 'cash', kind: 'cash', v: A.cash, sx: 620, sy: 0, g: 4 },
    { key: 'ins', kind: 'thin', v: A.prepIns, sx: 114, sy: 0, g: 3 },
    { key: 'sup', kind: 'thin', v: A.supplies, sx: 380, sy: 0, g: 3 }
  ];
  AITEMS.forEach(it => (it.sh = it.key === 'ins' ? Math.max(5, it.v / 1000 * K) : it.key === 'sup' ? Math.max(4, it.v / 1000 * K) : it.v / 1000 * K));
  function buildAssets(s) {
    const sp = clamp(s.spread), mv = ease.inOut(clamp(sp / 0.65)), d = ease.inOut(clamp((sp - 0.6) / 0.4));
    const r = clamp(s.aRise), flat = 1 - ease.inOut(clamp(s.aFlat)), op = s.aOp, out = [], an = {};
    out.push(obj.platform({ x: lerp(-560, -760, mv), y: lerp(-200, -170, mv), w: lerp(460, 1560, mv), d: lerp(400, 340, mv), op }));
    // фокус шага идёт по полке слева направо: 1 — оборудование, 2 — сырьё, 3 — страховка и принадлежности, 4 — деньги и итог
    const fo = s.aFocus || 0, all = clamp(1 - fo) + clamp(fo - 3);
    const emph = g => 0.28 + 0.72 * Math.max(all, Math.max(0, 1 - Math.abs(fo - g)));
    // итог: граница между деньгами и неденежными активами
    const sk = clamp(s.aSplit || 0) * op;
    if (sk > 0.01) {
      out.push(Object.assign({ p: [[-740, -150, 0.5], [500, -150, 0.5], [500, 150, 0.5], [-740, 150, 0.5]], n: [0, 0, 1], two: true, c: ISO.PAL.navy, fc: '#E6EFF4', ns: true, op: sk * 0.55 }, { order: -0.9 }));
      out.push({ p: [[500, -170, 0], [500, 170, 0], [500, 170, 280], [500, -170, 280]], n: [1, 0, 0], two: true, c: ISO.PAL.burgundy, fc: '#FBEFF3', dash: '8 6', ns: true, op: sk * 0.5, order: 1 });
      out.push(Object.assign(ISO.lineP([[500, -170, 0], [500, -170, 280], [500, 170, 280], [500, 170, 0]], ISO.PAL.burgundy, 1.8, '8 6', { op: sk }), { order: 1.1 }));
    }
    if (mv < 0.99) out.push(ISO.footShadow(-430, -100, 200, 200, 0, 0.1 * op * (1 - mv), 14));
    let z = 0;
    AITEMS.forEach((it, i) => {
      const th = it.v / 1000 * KB, ki = ease.out(clamp(r * AITEMS.length - i)), tz = z;
      z += th;
      an['t' + it.key] = [-430, -100, tz + th / 2];
      const x = lerp(-330, it.sx, mv), y = lerp(0, it.sy, mv), zz = lerp(tz + (1 - ki) * 160, 0, mv);
      const h = lerp(th, it.sh, mv) * flat, so = op * Math.max(ki, mv) * lerp(1, emph(it.g), mv);
      if (so < 0.004) return;
      if (d < 0.99) out.push(obj.slab(it.kind, { x, y, z: zz, w: lerp(200, it.key === 'sup' ? 40 : 170, mv), d: lerp(200, it.key === 'ins' ? 46 : it.key === 'sup' ? 40 : 170, mv), h, op: so * (1 - d) }));
      if (d > 0.01) {
        const dh = it.sh * flat, dop = so * d;
        if (it.key === 'eq') {
          out.push(...obj.equipment({ x: it.sx, y: it.sy, h: dh, op: dop }));
          if (flat > 0.5) out.push(obj.ghost({ x: it.sx - 85, y: it.sy - 85, z: dh, w: 170, d: 170, h: -A.accDep / 1000 * K * flat, op: dop }));
        }
        if (it.key === 'inv') out.push(...obj.sheets({ x: it.sx, y: it.sy, h: dh, n: 9, op: dop }));
        if (it.key === 'cash') out.push(...obj.cashBlock({ x: it.sx, y: it.sy, h: dh, op: dop }));
        if (it.key === 'ins') out.push(...obj.insurance({ x: it.sx - 144, y: -23, seg: 12, h: dh, op: dop }));
        if (it.key === 'sup') out.push(...obj.supplies({ x: it.sx, y: it.sy, h: dh, op: dop }));
      }
      // точка выноски — на верхней грани предмета (у станка — на срезе амортизации)
      an[it.key] = [it.sx, it.sy, it.sh * flat + (it.key === 'eq' ? -A.accDep / 1000 * K * flat : 2)];
      an['c' + it.key] = [it.sx, -170, -14]; // под передней кромкой полки
    });
    an.ins = [114, -23, 8];
    return { nodes: out, anchors: an };
  }

  /* Гибкая панель слайда «Новое применение»: ячейка и зазор как у панели «План» (110,7 × 109, зазор 11),
     чтобы переход с крыши здания склеивался ячейка в ячейку */
  const DW = 6 * (obj.planCellU + 11) + 36, DD = 4 * (obj.planCellV + 11) + 36;
  /* Переход к станку: рулон катится справа налево и наматывает на себя ленту из двух панелей,
     потом встаёт на подающий вал. wind 0…1: 0–0,25 подъезд (изогнутая панель распрямляется),
     0,25–0,8 намотка, 0,8–1 перенос рулона на вал (s.px, s.pz — положение вала). */
  const WR = 96, WX0 = 760, WL = -900 - DW / 2, WJ = -900 + DW / 2;
  function windPath(s) {
    const w = clamp(s.wind), a = ease.inOut(clamp(w / 0.25)), b = ease.inOut(clamp((w - 0.25) / 0.55)), c = ease.inOut(clamp((w - 0.8) / 0.2));
    let x, cut = null;
    if (w < 0.25) x = lerp(WX0, WJ + DW + WR, a);
    else { cut = lerp(WJ + DW, WL, b); x = cut + WR; }
    const xr = x;
    if (w >= 0.8) x = lerp(WL + WR, s.px, c);
    const z = lerp(0, s.pz, c);
    // рулон сужается до ширины вала станка и в конце пути растворяется, а рулон станка проявляется
    const fade = ease.inOut(clamp((w - 0.88) / 0.12));
    return { x, z, a, c, fade, cut: w >= 0.25 ? cut : null, spin: -(xr - WX0) / WR }; // качение без проскальзывания
  }
  /* ---------- Наборы объектов: ключ прозрачности → построитель ---------- */
  const SETS = [
    ['pT', s => panel({ w: 1500, d: 520, nx: 12, ny: 4, sub: 3, margin: 20, gap: 11, frame: { rz: -24 }, kappa: KAPPA.wave(1500, 0.00135 * s.wave), op: s.pT, shadow: { z: -140, op: 0.05 } })],
    ['bOp', s => obj.building({ op: s.bOp, unused: s.unused, flex: s.flex, tint: s.roofTint, navy: s.navy })],
    ['pD', s => {
      const w = DW, bk = 0.0029 * s.bend, r = s.roll, kr = KAPPA.roll(w, 96, 44);
      let px = s.px, pz = s.pz, spin = 0;
      let dd = DD, op = s.pD;
      if (s.wOn > 0.5) { const q = windPath(s); px = q.x; pz = q.z; spin = q.spin; dd = lerp(DD, 270, q.c); op *= 1 - q.fade; }
      return panel({ w, d: dd, nx: 6, ny: 4, sub: r > 0.02 ? 7 : 3, margin: 18, gap: 11, kappa: u => -((1 - r) * bk + r * kr(u)), theta0: (1 - r) * bk * w / 2 + spin, explode: s.explode, explodeH: 170, op, pos: [px, 0, pz], shadow: { z: -110 - 40 * s.explode + pz, op: 0.07 } });
    }],
    ['lOp', s => obj.rollLine({ s: s.travel, op: s.lOp, reel: s.wOn > 0.5 ? windPath(s).fade : 1 })],
    ['fOp', s => {
      const r = ease.out(clamp(s.fRise)), op = s.fOp, out = [];
      out.push(...obj.orderBox({ x: 620, y: 40, s: 130, op }));
      out.push(...obj.portrait({ x: 420, y: -40, h: 300 * r, op }));
      out.push(...obj.portrait({ x: 820, y: -40, h: 300 * r, op, accent: '#9BBEAA' }));
      return { nodes: out, anchors: { fA: [420, -40, 300 * r + 10], fB: [820, -40, 300 * r + 10], fA0: [420, -40, -10], fB0: [820, -40, -10] } };
    }],
    ['pS', s => {
      // сводка: плоская и изогнутая копии рядом со свёрнутой основной панелью
      const w = DW, out = [], an = {};
      // намотка: изогнутая копия распрямляется и ложится вплотную к плоской, рулон сматывает ленту справа налево
      const q = s.wOn > 0.5 ? windPath(s) : null, ea = q ? q.a : 0, cut = q ? q.cut : null;
      const flat = panel({ w, d: DD, nx: 6, ny: 4, sub: 3, margin: 18, gap: 11, op: s.pS, pos: [-900, 0, 0], shadow: { z: -1, op: 0.06 }, uMax: cut == null ? null : cut - WL });
      const bk = 0.0029 * (1 - ea);
      const bent = panel({ w, d: DD, nx: 6, ny: 4, sub: 3, margin: 18, gap: 11, kappa: () => -bk, theta0: bk * w / 2, op: s.pS, pos: [lerp(0, WJ + w / 2, ea), 0, lerp(60, 0, ea)], shadow: { z: -1, op: 0.06 }, uMax: cut == null ? null : cut - WJ });
      out.push(...flat.nodes, ...bent.nodes);
      an.sFlat = [-900, -220, 0]; an.sBent = [0, -220, 0]; an.sRoll = [s.px, -220, 0];
      return { nodes: out, anchors: an };
    }],
    ['tlOp', s => obj.timeline({ op: s.tlOp, a: Math.round(s.tlA), b: s.tlB })],
    ['mOp', s => obj.finArch({ op: s.mOp, rise: s.mRise })],
    ['dOp', s => obj.roadmap({ op: s.dOp, k: s.dK, path: s.dPath, cards: s.dCards })],
    ['lmOp', s => obj.lineToMap({ m: s.lm, op: s.lmOp, s: s.travel })],
    ['mtOp', s => obj.mapToLine({ m: s.mt, op: s.mtOp })],
    ['aOp', s => buildAssets(s)],
    ['lqOp', s => obj.leTower({ op: s.lqOp, rise: s.lqRise })],
    ['lvl', s => obj.balanceLevel({ op: 1, k: s.lvl })],
    ['cOp', s => obj.conveyor({ op: s.cOp, pos: s.cPos })],
    ['hOp', s => obj.channels({ op: s.hOp, k: s.hK, t: s.time, src: s.chSrc })],
    ['cfmOp', s => obj.cfSheets({ m: s.cfm, op: s.cfmOp })],
    ['eOp', s => obj.compare({ op: s.eOp, pos: s.ePos })],
    ['iOp', s => obj.iceberg({ op: s.iOp, k: s.iK, w: s.iW })],
    ['rOp', s => obj.reports({ op: s.rOp, rise: s.rRise })],
    ['scOp', s => obj.scales({ op: s.scOp, q: s.scQ })],
    ['stOp', s => obj.capStructure({ op: s.stOp, rise: s.stRise, x: 760 })],
    ['dpOp', s => obj.dupont({ op: s.dpOp, k: s.dpK })],
    ['ybOp', s => obj.yearBorder({ op: s.ybOp, k: s.ybK })]
  ];
  const DEF = {
    pT: 0, bOp: 0, pD: 0, lOp: 0, fOp: 0, mOp: 0, aOp: 0, lqOp: 0, lvl: 0, cOp: 0, hOp: 0, eOp: 0, rOp: 0, tOp: 0, t2Op: 0,
    wave: 1, bend: 0, roll: 0, explode: 0, px: 0, pz: 0, unused: 0, flex: 0, speed: 0,
    dOp: 0, dK: 0, aFocus: 0, aSplit: 0, fRise: 1, mRise: 1, aRise: 1, lqRise: 1, hRise: 1, eRise: 1, rRise: 1, spread: 1, aFlat: 0, cPos: 0, wire: 0, pS: 0, tlOp: 0, tlA: 1, tlB: 15, hK: 0, ePos: 0, iOp: 0, iK: 0, iW: 0, scOp: 0, scQ: 0, stOp: 0, stRise: 1, dpOp: 0, dpK: 0, ybOp: 0, ybK: 0, roofTint: 0, wind: 0, wOn: 0, lm: 0, lmOp: 0, dPath: 0, dCards: 1, mt: 0, mtOp: 0, chSrc: 1, cfm: 0, cfmOp: 0, navy: 0
  };
  const PARAMS = Object.keys(DEF);
  const ALL = CAMKEYS.concat(PARAMS);

  /* Прямоугольники пола, на которые «ложатся» HTML-формы (x0, y0, x1, y1, z) */
  const RECTS = {
    platA: [-560, -200, -100, 200, 0], platL: [100, -200, 560, 200, 0],
    convStart: [-840, -150, -300, 150, 0],
    chOp: obj.chRects.chOp.concat([0]), chIF: obj.chRects.chIF.concat([0])
  };

  /* ---------- Ракурсы ---------- */
  const BLD = { tx: 30, ty: 0, tz: 190 };
  const BAL = { yaw: -30, pitch: 26, scale: 0.74, cx: 960, cy: 760, tx: 0, ty: 0, tz: 140 };
  const RISE = { f: ['fRise'], m: ['mRise'], bal: ['aRise', 'lqRise'], h: ['hRise'], e: ['eRise'], r: ['rRise'] };
  /* Карта композиций. Камера строит кадр под смысл и под текстовые зоны:
     модель в центре, сверху, на всю ширину или во весь экран.          */
  // ступенчатое движение по конвейеру: блок останавливается между воротами,
  // чтобы каждое уменьшение было видно отдельно (4 перегона: ворота 2…5)
  const STAIR = u => { const n = 4, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)); return (i + ease.inOut(clamp((x - i - 0.1) / 0.8))) / n; };
  /* Склейка «План» → «Ограничения»: обе камеры смотрят на ячейку по нормали, ячейки
     одинаковых пропорций занимают одинаковый размер кадра (ось ячейки идёт по горизонтали) */
  const CLOSE_S = 8;
  const SHOTS = {
    /* 01 · большая фоновая модель, текст на переднем плане */
    title: { scene: 'title', drift: 0.06, cam: { yaw: -46, pitch: 22, scale: 0.95, cx: 1250, cy: 620, persp: 1, dist: 1700 }, k: { pT: 1, tOp: 1 }, close: { set: 'pT', cell: [9, 1], yaw: 24, pitch: 90, scale: CLOSE_S } },
    /* 02 · здание в центре, тезисы слева и справа */
    bld: { scene: 'bld', cam: Object.assign({ yaw: 0, pitch: 0, scale: 0.82, cx: 960, cy: 720 }, BLD), k: { bOp: 1, t2Op: 1 }, close: { set: 'bOp', pt: 'bCell', yaw: 0, pitch: 66, scale: CLOSE_S * obj.planCellU / obj.roofCellU, tint: true } },
    bldOrbit: { scene: 'bld', cam: Object.assign({ yaw: -58, pitch: 16, scale: 0.8, cx: 960, cy: 740, persp: 1, dist: 1900 }, BLD), k: { bOp: 1, t2Op: 1, unused: 1 }, dur: 2200, close: { set: 'bOp', pt: 'bCell', yaw: 0, pitch: 66, scale: CLOSE_S * obj.planCellU / obj.roofCellU, tint: true } },
    /* 03 · панель в центре с пояснениями вокруг → три состояния в одном ряду */
    demoFlat: { scene: 'demo', cam: { yaw: 0, pitch: 90, scale: 0.86, cx: 1000, cy: 640 }, k: { pD: 1 }, close: { set: 'pD', cell: [2, 1], yaw: 0, pitch: 90, scale: CLOSE_S } },
    demoBend: { scene: 'demo', cam: { yaw: -26, pitch: 12, scale: 1.0, cx: 1000, cy: 640, persp: 1, dist: 1300 }, k: { pD: 1, bend: 1 }, dur: 1900 },
    demoRoll: { scene: 'demo', cam: { yaw: 0, pitch: 0, scale: 2.7, cx: 1000, cy: 620 }, k: { pD: 1, roll: 1 }, dur: 2300 },
    demoLayers: { scene: 'demo', cam: { yaw: -42, pitch: 30, scale: 0.8, cx: 1000, cy: 700, persp: 0.4, dist: 2400 }, k: { pD: 1, explode: 1 }, dur: 2300 },
    demoTrio: { scene: 'demo', cam: { yaw: -16, pitch: 24, scale: 0.58, cx: 960, cy: 640, tx: -70, ty: 0, tz: 0 }, k: { pD: 1, roll: 1, px: 760, pS: 1 }, dur: 2400, kt: { pS: { delay: 700, dur: 900 }, px: { dur: 2000 } } },
    /* 04 · широкая линия на всю ширину: заголовок сверху, узлы подписаны на линии */
    line: { scene: 'line', cam: { yaw: -4, pitch: 20, scale: 0.96, cx: 960, cy: 640, tx: 0, ty: 0, tz: 150, persp: 0.5, dist: 2600 }, k: { lmOp: 1, dCards: 0, lOp: 1, speed: 1, pD: 0, roll: 1, px: -620, pz: 178, wind: 1, wOn: 1 }, dur: 1700, camDelay: 2300,
      kt: { wOn: { dur: 1, ease: STEP }, wind: { dur: 3000, ease: t => t }, pS: { delay: 2350, dur: 1, ease: STEP }, pD: { delay: 3050, dur: 1, ease: STEP }, lOp: { delay: 2100, dur: 1100 }, roll: { dur: 1300 }, px: { dur: 1, ease: STEP }, pz: { dur: 1, ease: STEP } } },
    lineUnwind: { scene: 'line', cam: { yaw: 24, pitch: 10, scale: 1.1, cx: 900, cy: 660, tx: -560, ty: 0, tz: 200, persp: 1, dist: 1700 }, k: { lmOp: 1, dCards: 0, wind: 1, wOn: 1, lOp: 1, speed: 1 }, dur: 1800 },
    linePrint: { scene: 'line', cam: { yaw: -18, pitch: 8, scale: 1.3, cx: 960, cy: 680, tx: 0, ty: 0, tz: 240, persp: 1, dist: 1900 }, k: { lmOp: 1, dCards: 0, wind: 1, wOn: 1, lOp: 1, speed: 1 }, dur: 1800 },
    lineRewind: { scene: 'line', cam: { yaw: -62, pitch: 16, scale: 1.1, cx: 1020, cy: 720, tx: 560, ty: 0, tz: 190, persp: 1, dist: 1700 }, k: { lmOp: 1, dCards: 0, wind: 1, wOn: 1, lOp: 1, speed: 1 }, dur: 1800 },
    lineTop: { scene: 'line', cam: { yaw: 0, pitch: 90, scale: 0.98, cx: 960, cy: 640, tx: 0, ty: 0, tz: 0 }, k: { lmOp: 1, dCards: 0, wind: 1, wOn: 1, lOp: 1, speed: 1, wire: 1 }, dur: 2400, kt: { wire: { delay: 900, dur: 1200 } } },
    /* 05 · два портрета симметрично в центре */
    founders: { scene: 'founders', rise: RISE.f, cam: { yaw: 0, pitch: 4, scale: 0.95, cx: 960, cy: 560, tx: 620, ty: 0, tz: 140 }, k: { fOp: 1, lOp: 0 }, dur: 2000, kt: { lOp: { dur: 900 }, fOp: { delay: 500, dur: 900 } } },
    /* 06 · текстовый слайд с небольшой схемой */
    data: { scene: 'road', cam: { yaw: -8, pitch: 22, scale: 0.96, cx: 960, cy: 590, tx: 0, ty: 0, tz: 40, persp: 0.3, dist: 2600 }, k: { dOp: 1, dK: 4, lm: 1, lmOp: 0, dPath: 1, dCards: 1, mtOp: 1, tlB: 0 }, dur: 2000, kt: { fOp: { dur: 700 }, lOp: { dur: 700 }, speed: { dur: 500 }, wire: { dur: 900 }, lm: { dur: 2400, ease: t => t }, lmOp: { delay: 2450, dur: 1, ease: STEP }, dPath: { delay: 1000, dur: 450 }, dCards: { delay: 2250, dur: 200 }, dOp: { delay: 400, dur: 700 }, dK: { delay: 800, dur: 3600, ease: t => t } } },
    /* 07 · пространственная шкала 2023 года над полной таблицей; камера идёт по году */
    tl0: { scene: 'tl', cam: { yaw: -4, pitch: 16, scale: 1.2, cx: 960, cy: 350, tx: obj.exCenter(1, 3), ty: 0, tz: 40, persp: 0.25, dist: 2600 }, k: { tlOp: 1, tlA: 1, tlB: 3, mt: 1, mtOp: 0, dCards: 0 }, dur: 1800, via: { cam: { yaw: 0, pitch: 20, scale: 0.33, cx: 960, cy: 330, tx: (obj.exSpan()[1] - 900) / 2, ty: 0, tz: 40 }, dur: 1500, hold: 900 },
      kt: { mOp: { dur: 700 }, tlOp: { delay: 300, dur: 700 }, dCards: { dur: 1, ease: STEP }, dK: { dur: 1100 }, dPath: { dur: 600 }, dOp: { delay: 900, dur: 500 }, mt: { delay: 200, dur: 2500, ease: t => t }, mtOp: { delay: 3400, dur: 600 }, tlB: { delay: 3500, dur: 900 } } },
    tl1: { scene: 'tl', cam: { yaw: -4, pitch: 16, scale: 1.05, cx: 960, cy: 350, tx: obj.exCenter(4, 7), ty: 0, tz: 40, persp: 0.25, dist: 2600 }, k: { tlOp: 1, tlA: 4, tlB: 7 }, dur: 2200 },
    tl2: { scene: 'tl', cam: { yaw: -4, pitch: 16, scale: 1.3, cx: 960, cy: 350, tx: obj.exCenter(8, 8), ty: 0, tz: 40, persp: 0.25, dist: 2600 }, k: { tlOp: 1, tlA: 8, tlB: 8 }, dur: 2000 },
    tl3: { scene: 'tl', cam: { yaw: -4, pitch: 16, scale: 1.2, cx: 960, cy: 350, tx: obj.exCenter(9, 11), ty: 0, tz: 40, persp: 0.25, dist: 2600 }, k: { tlOp: 1, tlA: 9, tlB: 11 }, dur: 2000 },
    tl4: { scene: 'tl', cam: { yaw: -4, pitch: 16, scale: 1.05, cx: 960, cy: 350, tx: obj.exCenter(12, 15), ty: 0, tz: 40, persp: 0.25, dist: 2600 }, k: { tlOp: 1, tlA: 12, tlB: 15 }, dur: 2200 },
    tl5: { scene: 'tl', cam: { yaw: 0, pitch: 20, scale: 0.38, cx: 960, cy: 330, tx: (obj.exSpan()[0] + obj.exSpan()[1]) / 2, ty: 0, tz: 40 }, k: { tlOp: 1, tlA: 1, tlB: 15 }, dur: 2200 },
    /* 08 · таблица → центральная модель, подписи по обе стороны */
    bal0: { scene: 'bal', cam: BAL, k: { spread: 0 }, dur: 900, kt: { tlOp: { dur: 700 } } },
    bal1: { scene: 'bal', cam: BAL, k: { spread: 0 }, dur: 900 },
    bal2: { scene: 'bal', rise: RISE.bal, cam: BAL, k: { aOp: 1, lqOp: 1, spread: 0 }, dur: 1000,
      kt: { aOp: { delay: 900, dur: 500 }, lqOp: { delay: 900, dur: 500 }, aRise: { delay: 1100, dur: 1900 }, lqRise: { delay: 2400, dur: 1300 } } },
    bal3: { scene: 'bal', rise: RISE.bal, cam: Object.assign({}, BAL, { yaw: 0, pitch: 3, scale: 0.92, cx: 960, cy: 820 }), k: { aOp: 1, lqOp: 1, spread: 0, lvl: 1 }, dur: 2000, kt: { lvl: { delay: 900, dur: 900 } } },
    /* 09 · активы в центре: список слева, пояснения справа */
    assets: { scene: 'assets', cam: { yaw: -12, pitch: 16, scale: 0.9, cx: 960, cy: 600, tx: -60, ty: 0, tz: 70, persp: 0.35, dist: 2600 }, k: { aOp: 1, spread: 1, aFocus: 0, aSplit: 0 }, dur: 2300, kt: { spread: { dur: 2300 }, lqOp: { dur: 700 }, lvl: { dur: 400 } } },
    assetsEq: { scene: 'assets', cam: { yaw: -12, pitch: 16, scale: 0.9, cx: 960, cy: 600, tx: -90, ty: 0, tz: 70, persp: 0.35, dist: 2600 }, k: { aOp: 1, spread: 1, aFocus: 1, aSplit: 0 }, dur: 1000 },
    assetsInv: { scene: 'assets', cam: { yaw: -12, pitch: 16, scale: 0.9, cx: 960, cy: 600, tx: -40, ty: 0, tz: 70, persp: 0.35, dist: 2600 }, k: { aOp: 1, spread: 1, aFocus: 2, aSplit: 0 }, dur: 1000 },
    assetsIns: { scene: 'assets', cam: { yaw: -12, pitch: 16, scale: 0.9, cx: 960, cy: 600, tx: -30, ty: 0, tz: 70, persp: 0.35, dist: 2600 }, k: { aOp: 1, spread: 1, aFocus: 3, aSplit: 0 }, dur: 1000 },
    assetsAll: { scene: 'assets', cam: { yaw: -12, pitch: 16, scale: 0.9, cx: 960, cy: 600, tx: -60, ty: 0, tz: 70, persp: 0.35, dist: 2600 }, k: { aOp: 1, spread: 1, aFocus: 4, aSplit: 1 }, dur: 1200 },
    /* 10 · аналитическая пауза: таблица и заметки */
    pl: { scene: 'paper2', cam: { yaw: 0, pitch: 90, scale: 0.62, cx: 1250, cy: 420, tx: -120, ty: -100, tz: 0 }, k: { aOp: 0, aFlat: 1 }, dur: 1300, kt: { aFlat: { dur: 900 }, aOp: { delay: 700, dur: 600 } } },
    plConv: { scene: 'conv', cam: { yaw: -30, pitch: 30, scale: 0.85, cx: 1300, cy: 700, tx: -560, ty: 0, tz: 40 }, k: { cOp: 1, cPos: 0 }, dur: 1300, kt: { cOp: { delay: 1100, dur: 600 } } },
    /* 11 · конвейер на всю ширину сверху, тезис / водопад / итог снизу */
    c0: { scene: 'conv', cam: { yaw: 0, pitch: 14, scale: 0.8, cx: 960, cy: 470, tx: -60, ty: 0, tz: 150, persp: 0.3, dist: 3000 }, k: { cOp: 1, cPos: 0 }, dur: 2200 },
    c1: { scene: 'conv', cam: { yaw: 0, pitch: 14, scale: 0.8, cx: 960, cy: 470, tx: -20, ty: 0, tz: 150, persp: 0.3, dist: 3000 }, k: { cOp: 1, cPos: 1 }, dur: 2400 },
    c2: { scene: 'conv', cam: { yaw: 0, pitch: 14, scale: 0.8, cx: 960, cy: 470, tx: 40, ty: 0, tz: 150, persp: 0.3, dist: 3000 }, k: { cOp: 1, cPos: 5 }, dur: 6000, kt: { cPos: { dur: 6000, ease: STAIR } } },
    c3: { scene: 'conv', cam: { yaw: 0, pitch: 16, scale: 0.8, cx: 960, cy: 470, tx: 60, ty: 0, tz: 150 }, k: { cOp: 1, cPos: 6 }, dur: 2600 },
    /* 12 · узел денег в центре, три канала сходятся к нему */
    cf: { scene: 'paper3', cam: { yaw: 0, pitch: 16, scale: 0.8, cx: -900, cy: 470, tx: 60, ty: 0, tz: 150 }, k: { cPos: 6, chSrc: 0, cfmOp: 1 }, dur: 1400, kt: { cOp: { dur: 900 } } },
    ch1: { scene: 'ch', cam: { yaw: -14, pitch: 40, scale: 0.66, cx: 800, cy: 590, tx: 95, ty: 0, tz: 40 }, k: { hOp: 1, hK: 1, chSrc: 1, cfm: 1, cfmOp: 0 }, dur: 1400,
      kt: { hOp: { delay: 900, dur: 500 }, hK: { delay: 3100, dur: 3000 }, cfm: { delay: 1150, dur: 2000, ease: t => t }, cfmOp: { delay: 3200, dur: 1, ease: STEP }, chSrc: { delay: 2750, dur: 450 } } },
    ch2: { scene: 'ch', cam: { yaw: -14, pitch: 40, scale: 0.66, cx: 800, cy: 590, tx: 85, ty: 0, tz: 40 }, k: { hOp: 1, hK: 2 }, dur: 1600, kt: { hK: { delay: 300, dur: 3000 } } },
    ch3: { scene: 'ch', cam: { yaw: -14, pitch: 40, scale: 0.66, cx: 800, cy: 590, tx: 75, ty: 0, tz: 40 }, k: { hOp: 1, hK: 3 }, dur: 1600, kt: { hK: { delay: 300, dur: 3000 } } },
    /* 13 · две конструкции по краям, причины — между ними */
    i0: { scene: 'ice', cam: { yaw: -24, pitch: 20, scale: 1.15, cx: 980, cy: 390, tx: 0, ty: 0, tz: 0, persp: 1, dist: 1600 }, k: { iOp: 1, iK: 0, iW: 0 }, dur: 2000, kt: { hOp: { dur: 900 }, iOp: { delay: 500, dur: 700 } } },
    i1: { scene: 'ice', cam: { yaw: -20, pitch: 8, scale: 0.85, cx: 960, cy: 520, tx: 0, ty: 0, tz: -215, persp: 0.4, dist: 2600 }, k: { iOp: 1, iK: 1, iW: 1 }, dur: 2600, kt: { iW: { dur: 1600 }, iK: { delay: 1400, dur: 1400 } } },
    i2: { scene: 'ice', cam: { yaw: -18, pitch: 8, scale: 0.85, cx: 960, cy: 520, tx: 0, ty: 0, tz: -215, persp: 0.4, dist: 2600 }, k: { iOp: 1, iK: 2, iW: 1 }, dur: 1600, kt: { iK: { delay: 200, dur: 1500 } } },
    i3: { scene: 'ice', cam: { yaw: -16, pitch: 8, scale: 0.85, cx: 960, cy: 520, tx: 0, ty: 0, tz: -215, persp: 0.4, dist: 2600 }, k: { iOp: 1, iK: 3, iW: 1 }, dur: 1600, kt: { iK: { delay: 200, dur: 1500 } } },
    i4: { scene: 'ice', cam: { yaw: -14, pitch: 8, scale: 0.85, cx: 960, cy: 520, tx: 0, ty: 0, tz: -215, persp: 0.4, dist: 2600 }, k: { iOp: 1, iK: 4, iW: 1 }, dur: 1600, kt: { iK: { delay: 200, dur: 1500 } } },
    i5: { scene: 'ice', cam: { yaw: -12, pitch: 8, scale: 0.85, cx: 960, cy: 520, tx: 0, ty: 0, tz: -215, persp: 0.4, dist: 2600 }, k: { iOp: 1, iK: 5, iW: 1 }, dur: 1600, kt: { iK: { delay: 200, dur: 1500 } } },
    e0: { scene: 'cmp', cam: { yaw: 0, pitch: 14, scale: 1.0, cx: 960, cy: 440, tx: -125, ty: 0, tz: 40, persp: 0.3, dist: 3000 }, k: { eOp: 1, ePos: 0 }, dur: 2000, kt: { hOp: { dur: 900 }, eOp: { delay: 500, dur: 700 } } },
    e1: { scene: 'cmp', cam: { yaw: 0, pitch: 14, scale: 1.0, cx: 960, cy: 440, tx: -115, ty: 0, tz: 40, persp: 0.3, dist: 3000 }, k: { eOp: 1, ePos: 1 }, dur: 2600, kt: { ePos: { dur: 2600 } } },
    e2: { scene: 'cmp', cam: { yaw: 0, pitch: 14, scale: 1.0, cx: 960, cy: 440, tx: -105, ty: 0, tz: 40, persp: 0.3, dist: 3000 }, k: { eOp: 1, ePos: 2 }, dur: 2600, kt: { ePos: { dur: 2600 } } },
    e3: { scene: 'cmp', cam: { yaw: 0, pitch: 14, scale: 1.0, cx: 960, cy: 440, tx: -95, ty: 0, tz: 40, persp: 0.3, dist: 3000 }, k: { eOp: 1, ePos: 3 }, dur: 2600, kt: { ePos: { dur: 2600 } } },
    e4: { scene: 'cmp', cam: { yaw: 0, pitch: 14, scale: 1.0, cx: 960, cy: 440, tx: -85, ty: 0, tz: 40, persp: 0.3, dist: 3000 }, k: { eOp: 1, ePos: 4 }, dur: 2600, kt: { ePos: { dur: 2600 } } },
    /* 15 · весы ликвидности справа, расчёты слева → разрез пассивов */
    lq0: { scene: 'lq', cam: { yaw: -22, pitch: 14, scale: 0.92, cx: 1240, cy: 760, tx: 0, ty: 0, tz: 200, persp: 0.4, dist: 2600 }, k: { scOp: 1, scQ: 0 }, dur: 2000, kt: { iOp: { dur: 800 }, scOp: { delay: 500, dur: 800 } } },
    lq1: { scene: 'lq', cam: { yaw: -18, pitch: 14, scale: 0.92, cx: 1240, cy: 760, tx: 0, ty: 0, tz: 200, persp: 0.4, dist: 2600 }, k: { scOp: 1, scQ: 1 }, dur: 1800, kt: { scQ: { delay: 200, dur: 1800 } } },
    lq2: { scene: 'lq', rise: ['stRise'], cam: { yaw: -22, pitch: 16, scale: 0.9, cx: 1180, cy: 690, tx: 760, ty: 0, tz: 190, persp: 0.4, dist: 2600 }, k: { scOp: 0, scQ: 1, stOp: 1 }, dur: 2000, kt: { scOp: { dur: 900 }, stOp: { delay: 600, dur: 600 }, stRise: { delay: 700, dur: 1500 } } },
    /* 16 · модель Дюпона: брусок слева, расчёты справа */
    dp0: { scene: 'dp', cam: { yaw: -34, pitch: 26, scale: 1.25, cx: 720, cy: 680, tx: 0, ty: 0, tz: 0, persp: 0.4, dist: 2600 }, k: { dpOp: 1, dpK: 0 }, dur: 2000, kt: { scOp: { dur: 800 }, stOp: { dur: 800 }, dpOp: { delay: 500, dur: 700 } } },
    dp1: { scene: 'dp', cam: { yaw: -30, pitch: 30, scale: 1.05, cx: 720, cy: 680, tx: 0, ty: 0, tz: 40, persp: 0.4, dist: 2600 }, k: { dpOp: 1, dpK: 1 }, dur: 1800, kt: { dpK: { delay: 200, dur: 1600 } } },
    dp2: { scene: 'dp', cam: { yaw: -28, pitch: 24, scale: 0.95, cx: 720, cy: 660, tx: 0, ty: 0, tz: 130, persp: 0.4, dist: 2600 }, k: { dpOp: 1, dpK: 2 }, dur: 1800, kt: { dpK: { delay: 200, dur: 1600 } } },
    dp3: { scene: 'dp', cam: { yaw: -22, pitch: 22, scale: 0.95, cx: 720, cy: 660, tx: 0, ty: 0, tz: 130, persp: 0.4, dist: 2600 }, k: { dpOp: 1, dpK: 2 }, dur: 1600 },
    /* 16 · граница лет: модель слева, проводки справа */
    yb0: { scene: 'yb', cam: { yaw: -20, pitch: 18, scale: 0.86, cx: 760, cy: 690, tx: 120, ty: 0, tz: 120, persp: 0.4, dist: 2600 }, k: { ybOp: 1, ybK: 0 }, dur: 2000, kt: { dpOp: { dur: 800 }, ybOp: { delay: 500, dur: 700 } } },
    yb1: { scene: 'yb', cam: { yaw: -20, pitch: 18, scale: 0.86, cx: 760, cy: 690, tx: 120, ty: 0, tz: 120, persp: 0.4, dist: 2600 }, k: { ybOp: 1, ybK: 1 }, dur: 2200, kt: { ybK: { delay: 200, dur: 2000 } } },
    yb2: { scene: 'yb', cam: { yaw: -20, pitch: 18, scale: 0.86, cx: 760, cy: 690, tx: 120, ty: 0, tz: 120, persp: 0.4, dist: 2600 }, k: { ybOp: 1, ybK: 2 }, dur: 2200, kt: { ybK: { delay: 200, dur: 2000 } } },
    yb3: { scene: 'yb', cam: { yaw: -20, pitch: 18, scale: 0.86, cx: 760, cy: 690, tx: 120, ty: 0, tz: 120, persp: 0.4, dist: 2600 }, k: { ybOp: 1, ybK: 3 }, dur: 2200, kt: { ybK: { delay: 200, dur: 2000 } } },
    yb4: { scene: 'yb', cam: { yaw: -14, pitch: 18, scale: 0.86, cx: 760, cy: 690, tx: 120, ty: 0, tz: 120, persp: 0.4, dist: 2600 }, k: { ybOp: 1, ybK: 3 }, dur: 1600 },
    /* 14 · три документа в центре → полноэкранное здание с нижней панелью → общий план */
    rep: { scene: 'rep', rise: RISE.r, cam: { yaw: 0, pitch: 6, scale: 1.0, cx: 960, cy: 680, tx: 0, ty: 0, tz: 180 }, k: { rOp: 1 }, dur: 2000, kt: { eOp: { dur: 800 }, dpOp: { dur: 800 }, ybOp: { dur: 800 }, rOp: { delay: 300, dur: 600 }, rRise: { delay: 400, dur: 2600 } } },
    end0: { scene: 'end', drift: -0.06, cam: Object.assign({ yaw: -40, pitch: 20, scale: 0.86, cx: 960, cy: 470, persp: 0.6, dist: 2400 }, BLD), k: { bOp: 1, flex: 1 }, dur: 2400, kt: { rOp: { dur: 900 }, bOp: { delay: 600, dur: 900 }, flex: { delay: 1300, dur: 1800 } } },
    end1: { scene: 'end', cam: Object.assign({ yaw: -30, pitch: 42, scale: 0.5, cx: 1420, cy: 640, persp: 1, dist: 2600 }, BLD), k: { bOp: 1, flex: 1 }, dur: 3200 },
    /* 18 · наезд в ячейку гибкой панели на фасаде: ячейка во весь экран темнеет до синего шаблона */
    endIn: { scene: 'end', cam: (() => { const c = obj.building({ op: 1, flex: 1 }).anchors.fCell; return { yaw: -90, pitch: 0, scale: 40, cx: 960, cy: 540, tx: c[0], ty: c[1], tz: c[2] }; })(), k: { bOp: 1, flex: 1, navy: 1 }, dur: 2400, dive: true, kt: { navy: { delay: 1650, dur: 650 } } },
  };
  Object.keys(SHOTS).forEach(n => { const s = SHOTS[n]; s.name = n; s.k = Object.assign({}, DEF, s.k || {}); s.kt = s.kt || {}; });

  /* ---------- Состояние ---------- */
  const T = {};
  ALL.forEach(k => (T[k] = new Track(DEF[k] == null ? 0 : DEF[k])));
  let R, backs = [], cur = null, arrived = 0, anchors = {}, travel = 0, lastNow = 0, reduce = false, focus = null, zoomIn = null, dive = null;

  function snapshot(now) { const s = {}; ALL.forEach(k => (s[k] = T[k].get(now))); return s; }

  function closeCam(shot, at) {
    const c = shot.close, cam = camera(Object.assign({}, c, { cx: 960, cy: 540 }));
    let p = c.pt;
    if (c.set || typeof p === 'string') {
      // уходящий ракурс: состояние модели в момент склейки; приходящий — его целевое состояние
      const s = at ? snapshot(at) : Object.assign(snapshot(performance.now()), shot.k);
      const builder = SETS.find(x => x[0] === c.set)[1];
      const res = builder(s);
      p = c.cell ? res.anchors.cell(c.cell[0], c.cell[1]) : res.anchors[p] || res.anchors.center;
    }
    cam.tx = p[0]; cam.ty = p[1]; cam.tz = p[2];
    return cam;
  }

  function init(svg, opt) {
    reduce = !!(opt && opt.reduce);
    const g = el('g', svg, { class: 'world-back' });
    backs = [
      { key: 'tOp', el: el('text', g, { x: 120, y: 470, class: 'world-word' }), txt: 'ПЛАН' },
      { key: 't2Op', el: el('text', g, { x: 60, y: 1010, class: 'world-word ghost' }), txt: 'ОГРАНИЧЕНИЯ' }
    ];
    backs.forEach(b => (b.el.textContent = b.txt));
    R = new Renderer(svg, { blur: 9 });
  }

  function jump(name) {
    focus = null; zoomIn = null; dive = null;
    const s = SHOTS[name], c = camera(s.cam);
    CAMKEYS.forEach(k => T[k].set(c[k]));
    PARAMS.forEach(k => T[k].set(s.k[k]));
    cur = s; arrived = performance.now();
  }

  function intro(name) {
    jump(name);
    if (reduce) return;
    const now = performance.now(), s = SHOTS[name];
    T.scale.seq([{ from: s.cam.scale * 0.82, to: s.cam.scale, dur: 2600, ease: ease.outQuint, delay: 200 }], now);
    T.yaw.seq([{ from: s.cam.yaw + 14, to: s.cam.yaw, dur: 2600, ease: ease.outQuint, delay: 200 }], now);
    T.pT.seq([{ from: 0, to: 1, dur: 1400, delay: 200 }], now);
    T.wave.seq([{ from: 0.15, to: 1, dur: 7000, ease: ease.sine, delay: 600 }], now);
    arrived = now + 2800;
  }

  // медленный дрейф и облёт камеры после остановки (добавка поверх дорожек)
  function applyLive(s, now) {
    if (cur && cur.orbit && now > arrived && !reduce) s.yaw += cur.orbit * ease.sine(clamp((now - arrived) / 12000));
    if (cur && cur.drift && now > arrived && !reduce) s.scale *= 1 + cur.drift * ease.sine(clamp((now - arrived) / 14000));
  }

  function go(name, dir) {
    const to = SHOTS[name], from = cur;
    if (!to || to === from) return;
    focus = null; zoomIn = null; dive = null; // новый переход отменяет особые траектории предыдущего
    const now = performance.now();
    { const live = snapshot(now); applyLive(live, now); CAMKEYS.forEach(k => T[k].set(live[k])); } // старт ровно с кадра на экране (с учётом дрейфа)
    if (reduce) { jump(name); return; }
    const sceneChange = !from || from.scene !== to.scene;
    let camDur = to.dur || 1500;
    const kDur = to.dur || 1500;
    const riseFrom0 = dir > 0 && to.rise && (!from || from.rise !== to.rise);

    if (sceneChange && from && from.close && to.close) {
      /* THROUGH — наезд на фактуру, подмена, отъезд */
      const D1 = 1600, D2 = 2400, cA = closeCam(from, now + D1), cB = closeCam(to), cT = camera(to.cam);
      CAMKEYS.forEach(k => T[k].seq([{ to: cA[k], dur: D1, ease: ease.inOut }, { from: cB[k], to: cT[k], dur: D2, ease: ease.inOut }], now));
      // наезд и отъезд меняют масштаб равномерно (в логарифме); к моменту склейки камера
      // замедляется почти до остановки, поэтому подмена сцены не ощущается рывком
      zoomIn = { t0: now, dur: D1, sA: T.scale.get(now), sB: cA.scale };
      PARAMS.forEach(k => {
        if (k === 'tOp' || k === 't2Op') T[k].seq([{ to: to.k[k], dur: to.k[k] ? 900 : 500, delay: to.k[k] ? D1 + 500 : 0 }], now);
        // подмена сцены — строго мгновенная и ровно в момент смены камеры (иначе один кадр с обеими полупрозрачными сценами)
        else if (k === 'unused') T[k].seq([{ to: 0, dur: D1 * 0.7 }, { to: to.k[k], dur: 1, delay: D1 * 0.3, ease: STEP }], now); // крупный план — чистая белая стена
        // ячейка крыши в момент склейки окрашена как гибкая панель и плавно сереет на отъезде (и обратно при возврате)
        else if (k === 'roofTint' && to.close.tint) T[k].seq([{ to: 1, dur: 1, delay: D1, ease: STEP }, { to: 0, dur: 1500, delay: 250 }], now);
        else if (k === 'roofTint' && from.close.tint) T[k].seq([{ to: 1, dur: D1 * 0.8, delay: D1 * 0.1 }, { to: 0, dur: 1, delay: D1 * 0.1, ease: STEP }], now);
        else T[k].seq([{ to: to.k[k], dur: 1, delay: D1, ease: STEP }], now);
      });
      camDur = D1 + D2;
      // отъезд после склейки: точка склейки плавно идёт из центра кадра на своё место,
      // масштаб меняется равномерно (в логарифме) — без рывка камеры к центру модели
      focus = (cT.persp || 0) < 0.001 ? { P: [cB.tx, cB.ty, cB.tz], t0: now + D1, dur: D2, q1: ISO.projCam(cT, [cB.tx, cB.ty, cB.tz]), sA: cB.scale, sB: cT.scale } : null;
    } else {
      /* MOVE / ENTER */
      const enter = to.enterFrom && dir > 0 && sceneChange;
      const target = camera(to.cam);
      const e = enter ? camera(to.enterFrom) : null;
      const via = dir > 0 && to.via && from && from.scene === 'road' ? to.via : null;
      if (via) {
        // общий план по пути: камера сначала отъезжает (виден весь год), потом наезжает на цель
        const vc = camera(via.cam || SHOTS[via.shot].cam);
        CAMKEYS.forEach(k => T[k].seq([{ to: vc[k], dur: via.dur, ease: ease.inOut }, { to: target[k], dur: camDur, ease: ease.inOut, delay: via.hold }], now));
        camDur += via.dur + via.hold;
      } else
      CAMKEYS.forEach(k => T[k].seq([{ from: e ? e[k] : undefined, to: target[k], dur: camDur, ease: ease.inOut, delay: (e ? 150 : 0) + (dir > 0 ? to.camDelay || 0 : 0) }], now));
      PARAMS.forEach(k => {
        const kt = to.kt[k] || {};
        if (riseFrom0 && to.rise.includes(k)) T[k].seq([{ from: 0, to: 1, dur: kt.dur || kDur, delay: kt.delay == null ? 350 : kt.delay }], now);
        else T[k].seq([{ to: to.k[k], dur: kt.dur || (dir < 0 ? Math.min(kDur, 900) : kDur), delay: dir > 0 ? (kt.delay || 0) : 0, ease: dir > 0 ? kt.ease : undefined }], now);
      });
    }
    if (dir > 0 && to.dive && !reduce) {
      // наезд: масштаб растёт равномерно (в логарифме), точка цели плавно сходится к центру кадра
      const st = snapshot(now), cam0 = {}; CAMKEYS.forEach(k => (cam0[k] = st[k]));
      const tc = camera(to.cam), P = [tc.tx, tc.ty, tc.tz];
      dive = { P, t0: now, dur: camDur, q0: ISO.projCam(cam0, P), q1: [tc.cx, tc.cy], sA: st.scale, sB: tc.scale };
    }
    cur = to;
    arrived = now + camDur + (dir > 0 ? to.camDelay || 0 : 0);
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - (lastNow || now)) / 1000); lastNow = now;
    const s = snapshot(now);
    if (zoomIn) {
      const u = (now - zoomIn.t0) / zoomIn.dur;
      if (u >= 1 || u < 0) { if (u >= 1) zoomIn = null; }
      else s.scale = Math.exp(lerp(Math.log(zoomIn.sA), Math.log(zoomIn.sB), ease.inOut(u)));
    }
    if (dive) {
      const u = (now - dive.t0) / dive.dur;
      if (u >= 1) dive = null;
      else if (u > 0) {
        const e = ease.inOut(u), D = dive;
        s.scale = Math.exp(lerp(Math.log(D.sA), Math.log(D.sB), e));
        const q = [lerp(D.q0[0], D.q1[0], e), lerp(D.q0[1], D.q1[1], e)];
        const yw = s.yaw * Math.PI / 180, pt = s.pitch * Math.PI / 180, cy = Math.cos(yw), sy = Math.sin(yw), cp = Math.cos(pt), sp = Math.sin(pt);
        for (let it = 0; it < 6; it++) { // решаем, где должна быть цель камеры, чтобы точка легла в q (с учётом перспективы)
          const c = {}; CAMKEYS.forEach(k => (c[k] = s[k]));
          const cur2 = ISO.projCam(c, D.P), a = (q[0] - cur2[0]) / s.scale, b = (q[1] - cur2[1]) / s.scale;
          s.tx -= a * cy - b * sy * sp; s.ty -= -a * sy - b * cy * sp; s.tz -= -b * cp;
        }
      }
    }
    if (focus && now >= focus.t0) {
      const u = (now - focus.t0) / focus.dur;
      if (u >= 1) focus = null;
      else {
        const e = ease.inOut(clamp(u)), F = focus;
        s.scale = Math.exp(lerp(Math.log(F.sA), Math.log(F.sB), e));
        const qx = lerp(960, F.q1[0], e) - s.cx, qy = lerp(540, F.q1[1], e) - s.cy;
        const yw = s.yaw * Math.PI / 180, pt = s.pitch * Math.PI / 180, cy = Math.cos(yw), sy = Math.sin(yw), cp = Math.cos(pt), sp = Math.sin(pt);
        const a = qx / s.scale, b = qy / s.scale; // вправо: (cy, −sy, 0); вниз: −(sy·sp, cy·sp, cp)
        s.tx = F.P[0] - (a * cy - b * sy * sp); s.ty = F.P[1] - (-a * sy - b * cy * sp); s.tz = F.P[2] - (-b * cp);
      }
    }
    travel += dt * 70 * s.speed;
    s.travel = travel;
    s.time = now / 1000;
    applyLive(s, now);
    const nodes = [];
    anchors = {};
    for (const [key, build] of SETS) {
      if (s[key] <= 0.004) continue;
      const res = build(s);
      nodes.push(...res.nodes);
      Object.assign(anchors, res.anchors);
    }
    R.draw(nodes, s, { sw: 1.7, wire: clamp(s.wire) });
    const k = s.scale / 0.98;
    backs.forEach(b => {
      const px = (s.cx - 1120) * 0.3, py = (s.cy - 630) * 0.3, kk = b.key === 'tOp' ? 1 + (k - 1) * 0.28 : 1 + (s.scale / 0.74 - 1) * 0.15;
      const shiftX = b.key === 't2Op' ? (s.yaw + 30) * 6 : 0;
      b.el.setAttribute('transform', 'translate(' + (960 + px + shiftX).toFixed(1) + ' ' + (540 + py).toFixed(1) + ') scale(' + kk.toFixed(4) + ') translate(-960 -540)');
      b.el.setAttribute('opacity', clamp(s[b.key]).toFixed(3));
    });
  }

  // сцена «успокоилась»: камера доехала и все анимации параметров модели закончились
  function settled() {
    const now = performance.now();
    let end = arrived;
    for (const k in T) { const sg = T[k].segs; if (sg && sg.length) { const l = sg[sg.length - 1]; end = Math.max(end, l.t0 + l.dur); } }
    return now > end + 150;
  }

  function anchor(name) {
    const p = anchors[name];
    if (!p || typeof p === 'function') return null;
    return R.project(p);
  }

  /* Матрица CSS, которая кладёт HTML-элемент (left, top, W, H в координатах
     слайда) на прямоугольник пола мира в кадре заданного ракурса.        */
  function morphMatrix(rect, shotName, left, top, W, H) {
    const R0 = RECTS[rect], cam = camera(SHOTS[shotName].cam);
    const P = (x, y) => ISO.projCam(cam, [x, y, R0[4]]);
    const s00 = P(R0[0], R0[3]), s10 = P(R0[2], R0[3]), s01 = P(R0[0], R0[1]);
    return 'matrix(' + [(s10[0] - s00[0]) / W, (s10[1] - s00[1]) / W, (s01[0] - s00[0]) / H, (s01[1] - s00[1]) / H, s00[0] - left, s00[1] - top].map(v => v.toFixed(4)).join(',') + ')';
  }

  global.World = { init, intro, jump, go, tick, anchor, morphMatrix, SHOTS, get shot() { return cur; }, settled };
})(window);
