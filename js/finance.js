/* =====================================================================
   Active Surfaces · ФИНАНСОВЫЕ МОДЕЛИ (вторая половина презентации)
   Тот же стиль «цветные линии», та же палитра и камера, что и в
   технологической части. Каждая модель объясняет одну идею:
     A · finArch   — компания как экономическая система (4 блока);
     B · leTower   — баланс как архитектура равновесия (+ активы в world.js);
     C · conveyor  — конвейер формирования прибыли;
     D · channels  — денежные потоки как три канала;
     E · compare   — прибыль и денежный поток как две разные конструкции;
     reports       — три отчёта как три плоскости одной компании.
   Масштабы высот указаны в коде; точные суммы всегда подписаны.
   ===================================================================== */
(function () {
  'use strict';
  const { box, lineP, footShadow, panel, PAL, obj, clamp, ease, lerp } = ISO;
  const opv = op => (op == null ? 1 : op);
  const C = FIN.cf, P = FIN.pl, B = FIN.bal;
  const rectLine = (x0, y0, x1, y1, z, c, w, dash, op) => lineP([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], c, w, dash, { closed: true, op });
  const smooth = t => t * t * (3 - 2 * t);

  /* ---------- Плиты-слои (единый словарь «материалов» финансовых объектов) ---------- */
  obj.slab = function (kind, o) {
    const x = o.x, y = o.y, z = o.z || 0, w = o.w, d = o.d, op = o.op, H = Math.max(0.6, o.h);
    const base = { x: x - w / 2, y: y - d / 2, z, w, d, h: H, op };
    const front = y - d / 2 - 0.6;
    switch (kind) {
      case 'eq': {
        const g = [box(Object.assign({ fc: PAL.white, top: '#EEF1F7' }, base))];
        if (H > 30) g.push(lineP([[x - w / 2 + 14, front, z + H - 26], [x - w / 2 + 64, front, z + H - 26], [x - w / 2 + 64, front, z + H - 10], [x - w / 2 + 14, front, z + H - 10]], PAL.navy, 0.8, '', { closed: true, n: [0, -1, 0], op }));
        return { g, ord: 'seq', at: [x, y, z + H / 2] };
      }
      case 'inv': {
        const g = [box(Object.assign({ fc: PAL.white, top: PAL.blue }, base))];
        for (let zz = z + 8; zz < z + H - 3; zz += 8) {
          g.push(lineP([[x - w / 2, front, zz], [x + w / 2, front, zz]], PAL.navySoft, 0.5, '', { n: [0, -1, 0], op }));
          g.push(lineP([[x + w / 2 + 0.6, y - d / 2, zz], [x + w / 2 + 0.6, y + d / 2, zz]], PAL.navySoft, 0.5, '', { n: [1, 0, 0], op }));
        }
        return { g, ord: 'seq', at: [x, y, z + H / 2] };
      }
      case 'cash': return obj.money({ x0: x - w / 2, y0: y - d / 2, z, w, d, h: H, op });
      case 'thin': return box(Object.assign({ fc: PAL.blue, top: PAL.blue, w2: 0.8 }, base));
      case 'cap': return box(Object.assign({ fc: '#E6EFF4', top: PAL.blue }, base));
      case 're': return box(Object.assign({ fc: PAL.burgundy, top: '#D33A66', c: PAL.burgundy }, base));
      case 'adv': return box(Object.assign({ fc: '#FBEFF3', top: '#FBEFF3', c: PAL.burgundy, dash: '6 5' }, base));
      case 'neg': return box(Object.assign({ fc: '#FBEFF3', top: '#FBEFF3', c: PAL.burgundy, dash: '6 5' }, base));
      default: return box(Object.assign({ fc: PAL.white }, base));
    }
  };

  /* =====================================================================
     A · ФИНАНСОВАЯ АРХИТЕКТУРА КОМПАНИИ
     Капитал → Ресурсы ← Обязательства; Ресурсы → Результат → Капитал.
     ===================================================================== */
  obj.finArch = function (o) {
    const op = o.op, r = clamp(o.rise == null ? 1 : o.rise), out = [], an = {};
    out.push(obj.platform({ x: -560, y: -320, w: 1120, d: 640, op }));
    const secs = [
      { id: 'secCap', r: [-520, 20, -200, 290] },
      { id: 'secRes', r: [-160, 20, 520, 290] },
      { id: 'secLiab', r: [-520, -290, -200, -20], warn: true },
      { id: 'secPL', r: [-160, -290, 520, -20] }
    ];
    const centers = {};
    secs.forEach((s, i) => {
      const k = ease.out(clamp(r * 4.4 - i));
      const cx = (s.r[0] + s.r[2]) / 2, cy = (s.r[1] + s.r[3]) / 2;
      centers[s.id] = [cx, cy];
      an[s.id] = [s.r[0] + 12, s.r[3] - 12, 2];
      if (k < 0.01) return;
      const so = opv(op) * k;
      out.push(Object.assign(rectLine(s.r[0], s.r[1], s.r[2], s.r[3], 0.6, s.warn ? PAL.burgundy : PAL.navy, 1, s.warn ? '9 7' : '', so), { order: -0.5 }));
      if (i === 0) out.push(obj.slab('cap', { x: cx, y: cy, w: 150, d: 150, h: 110 * k, op: so }));
      if (i === 1) {
        out.push(...obj.equipment({ x: cx - 210, y: cy, s: 110, h: 84 * k, op: so }));
        out.push(...obj.sheets({ x: cx, y: cy, s: 110, h: 46 * k, n: 6, op: so }));
        out.push(...obj.cashBlock({ x: cx + 210, y: cy, s: 110, h: 46 * k, op: so }));
      }
      if (i === 2) out.push(...obj.orderBox({ x: cx, y: cy, s: 100, op: so }));
      if (i === 3) {
        // последовательность уменьшающихся блоков: выручка → … → чистая прибыль (в масштабе)
        let cum = P.revenue;
        const vals = [cum];
        FIN.wfProfit.slice(1, -1).forEach(it => { cum += it.v; vals.push(cum); });
        vals.forEach((v, j) => out.push(obj.slab(j === vals.length - 1 ? 're' : 'cap', { x: s.r[0] + 60 + j * 108, y: cy, w: 62, d: 62, h: Math.max(2, v / 1000 * 0.22 * k), op: so })));
      }
    });
    // связи между блоками: появляются, когда система собрана
    const lk = clamp((r - 0.8) / 0.2);
    if (lk > 0.01) {
      const L = (a, b, c) => out.push(Object.assign(lineP([[centers[a][0], centers[a][1], 1.5], [centers[b][0], centers[b][1], 1.5]], c, 1.1, '5 6', { op: opv(op) * lk }), { order: -0.4 }));
      L('secCap', 'secRes', PAL.navy); L('secLiab', 'secRes', PAL.burgundy); L('secRes', 'secPL', PAL.navy); L('secPL', 'secCap', PAL.navy);
    }
    return { nodes: out, anchors: an };
  };

  /* =====================================================================
     B · ПРАВАЯ ПЛАТФОРМА БАЛАНСА: обязательства и капитал
     Высоты: 0,25 px на $1 000 — та же шкала, что у башни активов.
     ===================================================================== */
  const KB = 0.25;
  obj.leTower = function (o) {
    const op = o.op, r = clamp(o.rise == null ? 1 : o.rise), out = [], an = {};
    const X = 330, Y = 0, W = 200;
    out.push(obj.platform({ x: 100, y: -200, w: 460, d: 400, op }));
    const items = [
      { id: 'tCap', kind: 'cap', v: B.shareCap },
      { id: 'tRe', kind: 're', v: FIN.totals.retained },
      { id: 'tAdv', kind: 'adv', v: B.custAdv }
    ];
    let z = 0;
    items.forEach((it, i) => {
      const k = ease.out(clamp(r * items.length - i)), h = it.v / 1000 * KB;
      if (k > 0.01) out.push(obj.slab(it.kind, { x: X, y: Y, z: z + (1 - k) * 160, w: W, d: W, h, op: opv(op) * k }));
      an[it.id] = [X + W / 2, Y - W / 2, z + h / 2];
      z += h;
    });
    out.push(footShadow(X - W / 2, Y - W / 2, W, W, 0, 0.1 * opv(op), 14));
    return { nodes: out, anchors: an };
  };
  obj.balanceLevel = function (o) {
    const H = FIN.totals.totalA / 1000 * KB, op = opv(o.op) * clamp(o.k);
    return {
      nodes: [
        { p: [[-470, -130, H], [470, -130, H], [470, 130, H], [-470, 130, H]], n: [0, 0, 1], two: true, c: PAL.burgundy, fc: '#FBEFF3', ns: true, op: op * 0.45, order: 2 },
        Object.assign(rectLine(-470, -130, 470, 130, H, PAL.burgundy, 1.2, '10 7', op), { order: 2 })
      ],
      anchors: { lvl: [470, 130, H] }
    };
  };

  /* =====================================================================
     C · КОНВЕЙЕР ФОРМИРОВАНИЯ ПРИБЫЛИ
     pos 0…6: блок выручки идёт через «ворота» расходов; на каждых
     воротах отделяется срез, равный расходу (0,6 px на $1 000).
     ===================================================================== */
  const KC = 0.6, STEP = 260, X0 = -700;
  const CV = (() => { const v = [P.revenue]; let c = P.revenue; FIN.wfProfit.slice(1, -1).forEach(it => { c += it.v; v.push(c); }); v.push(c); return v; })();
  obj.convX = i => X0 + i * STEP;
  obj.conveyor = function (o) {
    const op = o.op, pos = clamp(o.pos, 0, 6), out = [], an = {};
    const gx = i => X0 + i * STEP - STEP / 2;
    out.push(footShadow(-840, -150, 1840, 300, -30, 0.08 * opv(op), 22));
    out.push(Object.assign(box({ x: -840, y: -150, z: -30, w: 1840, d: 300, h: 30, fc: PAL.white, top: '#F6F7F9', op }), { order: -1 }));
    // лента: поперечные линии сдвигаются вместе с блоком — материал движется
    const shift = (pos * STEP) % 46;
    for (let xx = -830 + shift; xx < 990; xx += 46) out.push(Object.assign(lineP([[xx, -140, 0.5], [xx, 140, 0.5]], '#B7BFCC', 0.6, '', { op: opv(op) }), { order: -0.9 }));
    // ворота расходов (1…5) и финиш (6)
    for (let i = 1; i <= 6; i++) {
      const x = gx(i) + (i === 6 ? STEP / 2 : 0), fin = i === 6, c = fin ? PAL.burgundy : PAL.navy;
      out.push(box({ x: x - 6, y: 128, z: 0, w: 12, d: 12, h: 330, fc: PAL.white, c, op, w2: 0.8 }));
      out.push(box({ x: x - 6, y: -140, z: 0, w: 12, d: 12, h: 330, fc: PAL.white, c, op, w2: 0.8 }));
      out.push(box({ x: x - 6, y: -140, z: 330, w: 12, d: 280, h: 12, fc: fin ? '#FBEFF3' : PAL.white, c, op, w2: 0.8 }));
      an['cg' + i] = [x, -140, 345];
    }
    // отделённые срезы расходов
    for (let i = 1; i <= 5; i++) {
      const e = (CV[i - 1] - CV[i]) / 1000 * KC, rest = [gx(i), -300, 0];
      let p = null;
      if (pos >= i) p = rest;
      else if (pos > i - 1) {
        // срез отделяется от верха блока ровно под воротами, остаётся у ворот и плавно опускается в сторону
        const t = pos - (i - 1);
        if (t >= 0.5) { const f = ease.inOut(clamp((t - 0.5) / 0.5)); p = [gx(i), lerp(0, -300, f), lerp(CV[i] / 1000 * KC, 0, f)]; }
      }
      if (p) out.push(obj.slab('neg', { x: p[0], y: p[1], z: p[2], w: 150, d: 150, h: e, op }));
      an['cs' + i] = [rest[0], rest[1] - 75, e + 10];
    }
    // блок финансового результата
    const i = Math.min(6, Math.ceil(pos - 1e-6)), t = pos - (i - 1);
    // блок целый до ворот; под воротами верх отрезается (его дальше несёт срез), блок едет ниже
    let v = CV[Math.round(pos)];
    if (Math.abs(pos - Math.round(pos)) > 1e-3 && i >= 1) v = t < 0.5 ? CV[i - 1] : CV[i];
    const bx = X0 + pos * STEP, bh = v / 1000 * KC;
    out.push(obj.slab(pos > 5.5 ? 're' : 'cap', { x: bx, y: 0, w: 180, d: 180, h: bh, op }));
    out.push(footShadow(bx - 90, -90, 180, 180, 0, 0.1 * opv(op), 12));
    an.cBlock = [bx - 90, -90, bh]; // левое верхнее ребро: подпись слева не заходит на блок
    an.cBlockR = [bx + 90, -90, bh]; // правое верхнее ребро: подпись справа
    obj.convNow = { v, pos };
    return { nodes: out, anchors: an };
  };

  /* =====================================================================
     D · ДЕНЕЖНЫЕ ПОТОКИ: ТРИ КАНАЛА
     Синие частицы — поступления (текут к остатку денег справа),
     бордовые — выплаты (текут прочь). Одна частица ≈ $50 000.
     ===================================================================== */
  /* Каналы: пачка денег слева, три направления деятельности сходятся к ней
     веером от своих источников справа. Включаются по очереди — финансовая →
     инвестиционная → операционная; пачка растёт и убывает вместе с ними.
     Синие частицы — поступления (к пачке), бордовые — выплаты (от пачки).
     k: 0…3 — сколько каналов уже включено.                                */
  const KT = 0.22 / 1000, TX = -560, BW = 300, BD = 150, LY = 330, CW = 52, CA = 26, FY = 0.21;
  const LA = TX + BW / 2 + 40, LB = 640, SX = LB + 110;
  const sumRows = (rows, sgn) => rows.reduce((s, r) => s + (sgn > 0 ? Math.max(0, r.v) : Math.max(0, -r.v)), 0);
  const LANES = [
    { id: 'chFin', y: LY, inn: sumRows(C.rows.fin, 1), out: sumRows(C.rows.fin, -1), src: 'cap' },
    { id: 'chInv', y: 0, inn: sumRows(C.rows.inv, 1), out: sumRows(C.rows.inv, -1), src: 'eq' },
    { id: 'chOp', y: -LY, inn: sumRows(C.rows.op, 1), out: sumRows(C.rows.op, -1), src: 'raw' }
  ];
  const CASH = [C.open, C.open + C.fin, C.open + C.fin + C.inv, C.close];
  obj.cashSteps = CASH;
  obj.chRects = { chOp: [LA, -LY - CW, LB, -LY * FY + CA], chIF: [LA, -CW, LB, LY + CW] };
  /* Стопка документов: тонкие листы со строками; band — лента поперёк пачки, seal — печать на верхнем листе */
  function paperStack(o) {
    const { x, y, w, d, n } = o, op = o.op, g = [], t = 4.2;
    for (let i = 0; i < n; i++) {
      const sh = (i % 2 ? 2 : -2);
      g.push(box({ x: x - w / 2 + sh, y: y - d / 2, z: i * t, w, d, h: t - 1, fc: PAL.white, top: '#FFFFFF', op, w2: 0.7 }));
    }
    const zt = n * t - 0.6;
    for (let j = 0; j < 4; j++) g.push(lineP([[x - w / 2 + 12, y - d / 2 + 18 + j * 15, zt], [x + w / 2 - (j === 3 ? 34 : 12), y - d / 2 + 18 + j * 15, zt]], '#9AA3B5', 0.8, '', { op }));
    if (o.band) g.push(box({ x: x - w / 2 - 1, y: y - 5, z: -0.5, w: w + 2, d: 10, h: zt + 1.2, fc: '#C7DFE8', top: '#C7DFE8', c: o.band, op, w2: 0.8 }));
    if (o.seal) g.push(box({ x: x + w / 2 - 26, y: y + d / 2 - 28, z: zt, w: 16, d: 16, h: 3, fc: PAL.burgundy, top: PAL.burgundy, c: PAL.burgundy, op }));
    return { g, ord: 'seq', at: [x, y, zt / 2] };
  }
  obj.channels = function (o) {
    const op = opv(o.op), k = clamp(o.k == null ? 3 : o.k, 0, 3), t = o.t || 0, out = [], an = {};
    LANES.forEach((L, i) => {
      const a = clamp((k - i) / 0.35), so = op * (0.3 + 0.7 * a), yB = L.y, yA = L.y * FY;
      // точка канала: s = 0 у пачки, 1 у источника; q — поперёк (−1…1)
      const P = (s, q, z) => [lerp(LA, LB, s), lerp(yA, yB, s) + q * lerp(CA, CW, s), z];
      out.push(Object.assign({ p: [P(0, -1, 0), P(1, -1, 0), P(1, 1, 0), P(0, 1, 0)], n: [0, 0, 1], two: true, c: PAL.navy, fc: '#F8F9FB', op: so }, { order: -1 }));
      [-1, 1].forEach(q => out.push(Object.assign(lineP([P(0, q, 14), P(1, q, 14)], PAL.navy, 1, '', { op: so }), { order: -0.8 })));
      const sso = so * (o.src == null ? 1 : clamp(o.src)); // источники проявляются, когда к ним приезжают листы отчёта
      // финансовая: пачка акционерных сертификатов (синяя лента) и договор кредита (бордовая печать)
      if (L.src === 'cap' && sso > 0.004) out.push(paperStack({ x: SX - 44, y: yB + 12, w: 92, d: 118, n: 14, band: PAL.navy, op: sso }), paperStack({ x: SX + 62, y: yB - 20, w: 84, d: 108, n: 3, seal: true, op: sso }));
      if (L.src === 'eq' && sso > 0.004) out.push(...obj.equipment({ x: SX, y: yB, s: 120, h: 110, op: sso }));
      // операционная: коробка заказа клиента (деньги пришли) и сырьё (основная часть ушла)
      if (L.src === 'raw' && sso > 0.004) out.push(...obj.orderBox({ x: SX - 44, y: yB + 10, s: 92, op: sso }), ...obj.sheets({ x: SX + 62, y: yB - 16, s: 92, h: 46, n: 5, op: sso }));
      an[L.id] = [SX + 70, yB, L.src === 'raw' ? 30 : 60];
      if (a < 0.01) return;
      const flow = (n, q, toCash, col) => {
        for (let j = 0; j < n; j++) {
          const ph = ((j / n) + t * 0.09) % 1, s = toCash ? 1 - ph : ph, c = P(0.04 + s * 0.92, q, 1);
          const fade = Math.min(1, ph / 0.08, (1 - ph) / 0.08), sz = lerp(14, 20, s);
          out.push(box({ x: c[0] - sz / 2, y: c[1] - sz / 2, z: 1, w: sz, d: sz, h: 14, fc: col, top: col, c: col, op: op * a * fade, w2: 0.6 }));
        }
      };
      flow(Math.round(L.inn / 100000), -0.45, true, PAL.navy);
      flow(Math.round(L.out / 100000), 0.45, false, PAL.burgundy);
    });
    // пачка денег — тот же предмет, что «Денежные средства» на других слайдах
    out.push(Object.assign(rectLine(TX - BW / 2, -BD / 2, TX + BW / 2, BD / 2, 0, PAL.grey, 0.9, '8 6', op), { order: -1.5 }));
    const seg = Math.min(2, Math.floor(k)), f = k >= 3 ? 1 : clamp(k - seg); // плавно на всём шаге: hK уже сглажен дорожкой
    const v = k >= 3 ? CASH[3] : lerp(CASH[seg], CASH[seg + 1], f), h = v * KT;
    if (h > 0.6) {
      out.push(footShadow(TX - BW / 2, -BD / 2, BW, BD, 0, 0.12 * op, 20));
      out.push(obj.money({ x0: TX - BW / 2, y0: -BD / 2, w: BW, d: BD, h, op, t: 22 }));
    }
    an.hub = [TX + BW / 2, BD / 2, h]; // правый задний угол верха пачки — подпись справа от пачки, над началом каналов
    obj.cashNow = { v, k };
    return { nodes: out, anchors: an };
  };

  /* ---------- Переход «таблица ОДДС → каналы» (слайд 12) ----------
     Таблица ложится на пол (HTML), в тех же местах её разделы подменяются
     листами; листы разъезжаются к своим каналам и становятся источниками,
     итог уходит в контур пачки денег. m: 0…1.                               */
  const CF_SECS = [
    { r: 'chOp', f0: 0.02, f1: 0.61, n: 8, to: [SX, -LY], w: 140, d: 140 },
    { r: 'chIF', f0: 0.02, f1: 0.24, n: 3, to: [SX, 0], w: 140, d: 140 },
    { r: 'chIF', f0: 0.24, f1: 0.575, n: 5, to: [SX, LY], w: 140, d: 140 },
    { r: 'chIF', f0: 0.575, f1: 0.98, n: 4, to: [TX, 0], w: BW, d: BD }
  ];
  obj.cfSheets = function (o) {
    const m = clamp(o.m || 0), op = opv(o.op), out = [];
    if (m < 0.001) return { nodes: out, anchors: {} };
    const ap = clamp(m / 0.08);
    CF_SECS.forEach((S, i) => {
      const R = obj.chRects[S.r], ya = R[3] - S.f0 * (R[3] - R[1]), yb = R[3] - S.f1 * (R[3] - R[1]);
      const t = ease.inOut(clamp((m - 0.12 - i * 0.07) / 0.62)), so = op * ap * (1 - clamp((t - 0.85) / 0.15));
      if (so < 0.004) return;
      const cx = lerp((R[0] + R[2]) / 2, S.to[0], t), cy = lerp((ya + yb) / 2, S.to[1], t), z = 1 + Math.sin(Math.PI * t) * 70;
      const w = lerp(R[2] - R[0], S.w, t), d = lerp(ya - yb, S.d, t), x0 = cx - w / 2, y1 = cy + d / 2;
      const g = [box({ x: x0, y: cy - d / 2, z, w, d, h: 2, fc: PAL.white, top: '#FFFFFF', c: PAL.navy, op: so, w2: 0.9 })];
      // строки раздела: заголовок с синей чертой вверху (дальний край), под ним строки
      g.push(lineP([[x0 + w * 0.04, y1 - d * 0.14, z + 2.2], [x0 + w * 0.96, y1 - d * 0.14, z + 2.2]], PAL.navy, 2, '', { op: so }));
      for (let j = 1; j < S.n; j++) { const yy = y1 - d * (0.14 + 0.84 * j / S.n); g.push(lineP([[x0 + w * 0.04, yy, z + 2.2], [x0 + w * 0.96, yy, z + 2.2]], '#9AA3B5', 0.9, '', { op: so })); }
      out.push({ g, ord: 'seq', at: [cx, cy, z + 1] });
    });
    return { nodes: out, anchors: {} };
  };

  /* =====================================================================
     E · ПРИБЫЛЬ И ОПЕРАЦИОННЫЙ ДЕНЕЖНЫЙ ПОТОК
     Две колонки на общей нулевой плоскости: прибыль растёт вверх,
     поток уходит вниз. Между ними — три ключевых фактора.
     ===================================================================== */
  /* Мост от прибыли к операционному денежному потоку (косвенная сверка).
     Блок результата идёт через четыре «поправки»: выше нулевой плоскости —
     плюс, ниже — минус (0,6 px на $1 000). pos 0…4 — пройдено поправок.  */
  const KBR = 0.5 / 1000, BX0 = -620, BSTEP = 260;
  const BR = (() => {
    const w = FIN.wfBridge, d = [w[1].v, w[2].v, w[3].v, w[4].v + w[5].v], v = [w[0].v];
    d.forEach(x => v.push(v[v.length - 1] + x));
    return { d, v };
  })();
  obj.bridgeVals = BR;
  obj.compare = function (o) {
    const op = opv(o.op), pos = clamp(o.pos == null ? 4 : o.pos, 0, 4), out = [], an = {};
    const gx = i => BX0 + i * BSTEP - BSTEP / 2, XL = BX0 - 200, XF = BX0 + 4 * BSTEP + BSTEP / 2, XR = XF + 60;
    // нулевая плоскость: всё, что выше, — плюс, ниже — минус
    out.push({ p: [[XL, -260, 0], [XR, -260, 0], [XR, 260, 0], [XL, 260, 0]], n: [0, 0, 1], two: true, c: PAL.grey, fc: '#FFFFFF', ns: true, op: op * 0.6, order: -2 });
    out.push(Object.assign(rectLine(XL, -260, XR, 260, 0, PAL.grey, 0.9, '8 6', op), { order: -1.9 }));
    an.eZero = [XL, -260, 0];
    // ворота-поправки и финиш
    for (let i = 1; i <= 5; i++) {
      const x = i === 5 ? XF : gx(i), fin = i === 5, c = fin ? PAL.burgundy : PAL.navy;
      out.push(box({ x: x - 6, y: 104, z: 0, w: 12, d: 12, h: 190, fc: PAL.white, c, op, w2: 0.8 }));
      out.push(box({ x: x - 6, y: -116, z: 0, w: 12, d: 12, h: 190, fc: PAL.white, c, op, w2: 0.8 }));
      out.push(box({ x: x - 6, y: -116, z: 190, w: 12, d: 232, h: 12, fc: fin ? '#FBEFF3' : PAL.white, c, op, w2: 0.8 }));
      an['eg' + i] = [x, -116, 205];
    }
    // что стоит за поправкой — за воротами
    const sx = i => gx(i), sy = 330;
    out.push(...obj.equipment({ x: sx(1), y: sy, s: 90, h: 80, op: op * 0.85 }));
    out.push(...obj.sheets({ x: sx(2), y: sy, s: 90, h: 46, n: 5, op: op * 0.85 }));
    out.push(...obj.orderBox({ x: sx(3), y: sy, s: 80, op: op * 0.85 }));
    out.push(...obj.supplies({ x: sx(4), y: sy, s: 56, h: 34, op: op * 0.85 }));
    // срезы поправок: плюс — сплошной, минус — пунктир; остаются у ворот
    BR.d.forEach((dv, j) => {
      const i = j + 1, hh = Math.abs(dv) * KBR, t = pos - (i - 1);
      if (t <= 0.5) return;
      const f = smooth(clamp((t - 0.5) / 0.5));
      // плюс стоит на плоскости, минус свисает под неё — знак виден по положению
      const sl = obj.slab(dv > 0 ? 'cap' : 'neg', { x: gx(i), y: lerp(0, -190, f), z: dv > 0 ? 0 : -hh, w: 110, d: 110, h: hh, op: op * f });
      out.push(dv > 0 ? sl : Object.assign(sl, { order: -3 }));
    });
    // блок результата
    const i = Math.min(4, Math.ceil(pos - 1e-6)), t = pos - (i - 1);
    let v = BR.v[Math.round(pos)];
    if (Math.abs(pos - Math.round(pos)) > 1e-3 && i >= 1) v = lerp(BR.v[i - 1], BR.v[i], smooth(clamp((t - 0.35) / 0.3)));
    const bx = BX0 + pos * BSTEP, h = Math.abs(v) * KBR, fin = pos > 3.5;
    if (v >= 0) {
      out.push(footShadow(bx - 80, -80, 160, 160, 0, 0.1 * op, 12));
      out.push(obj.slab('cap', { x: bx, y: 0, w: 160, d: 160, h, op }));
    } else {
      out.push(Object.assign(box({ x: bx - 80, y: -80, z: -h, w: 160, d: 160, h, fc: fin ? '#F6D9E2' : '#FBEFF3', top: '#F3C7D5', c: PAL.burgundy, op }), { order: -3 }));
    }
    // цель: где окажется результат — контур на финише, пока блок в пути
    const gk = 1 - clamp(pos - 3);
    if (gk > 0.01) { const ht = Math.abs(BR.v[4]) * KBR; out.push(Object.assign(box({ x: BX0 + 4 * BSTEP - 80, y: -80, z: -ht, w: 160, d: 160, h: ht, fc: '#FFFFFF', top: '#FFFFFF', c: PAL.burgundy, dash: '4 4', op: op * 0.6 * gk, w2: 0.8 }), { order: -3.1 })); }
    an.eBlock = [bx, -80, v >= 0 ? h + 14 : 14];
    obj.bridgeNow = { v, pos };
    return { nodes: out, anchors: an };
  };

  /* =====================================================================
     АЙСБЕРГ: над водой — чистая прибыль; под водой — слои движений денег,
     которых нет в отчёте о прибыли (толщина слоя ∝ сумме; плюс — синий,
     минус — бордовый пунктир). k: 0…4 — сколько слоёв открыто,
     w: 0 — вид сверху (вода плотная), 1 — разрез (вода прозрачная).
     ===================================================================== */
  const KI = 0.75 / 1000;
  const ICE = (() => {
    const w = FIN.wfBridge, d = w.slice(1, -1).map(r => r.v), v = [w[0].v];
    d.forEach(x => v.push(v[v.length - 1] + x));
    return { d, v };
  })();
  obj.iceVals = ICE;
  // срезанная пирамида: верхний прямоугольник (wt×dt) на zt, нижний (wb×db) на zb
  function frustum(o) {
    const { cx, cy, zt, zb } = o, T = [o.wt / 2, o.dt / 2, o.xt || 0], Bm = [o.wb / 2, o.db / 2, o.xb || 0];
    const q = (h, z) => [[cx + h[2] - h[0], cy - h[1], z], [cx + h[2] + h[0], cy - h[1], z], [cx + h[2] + h[0], cy + h[1], z], [cx + h[2] - h[0], cy + h[1], z]];
    const t = q(T, zt), b = q(Bm, zb), mid = [cx, cy, (zt + zb) / 2];
    const nrm = p => {
      const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const L = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / L);
      const c = p.reduce((a, r) => [a[0] + r[0] / 4, a[1] + r[1] / 4, a[2] + r[2] / 4], [0, 0, 0]);
      return (n[0] * (c[0] - mid[0]) + n[1] * (c[1] - mid[1]) + n[2] * (c[2] - mid[2])) < 0 ? n.map(x => -x) : n;
    };
    const F = (p, f) => ({ p, n: nrm(p), c: o.c, fc: f, w: o.w2, dash: o.dash });
    const g = [
      F([b[0], b[1], b[2], b[3]], o.fc),
      F([b[3], b[2], t[2], t[3]], o.fc), F([b[0], b[3], t[3], t[0]], o.fc), F([b[1], b[2], t[2], t[1]], o.fc), F([b[0], b[1], t[1], t[0]], o.fc),
      F([t[0], t[1], t[2], t[3]], o.top || o.fc)
    ];
    return { g, ord: 'seq', op: o.op, order: o.order, at: mid };
  }
  // контур айсберга: ширины на границах слоёв (сверху вниз) и сдвиги для «неровности»
  const IW = [250, 330, 360, 450, 400, 230], IX = [0, 20, 30, -18, -10, 6]; // слои: амортизация, предоплаты, запасы, канцтовары, аванс
  obj.iceberg = function (o) {
    const op = opv(o.op), k = clamp(o.k == null ? 5 : o.k, 0, 5), wv = clamp(o.w == null ? 1 : o.w), out = [], an = {};
    const Z = [0]; ICE.d.forEach(dv => Z.push(Z[Z.length - 1] - Math.abs(dv) * KI));
    const zBot = Z[Z.length - 1];
    // вода: поверхность и разрез толщи за айсбергом
    const WX = 360, WY = 240;
    out.push({ p: [[-WX, WY, 0], [WX, WY, 0], [WX, WY, zBot - 50], [-WX, WY, zBot - 50]], n: [0, -1, 0], two: true, c: '#9FC3D3', fc: '#C7DFE8', ns: true, op: op * 0.45 * wv, order: -4 });
    out.push({ p: [[-WX, -WY, 0], [WX, -WY, 0], [WX, WY, 0], [-WX, WY, 0]], n: [0, 0, 1], two: true, c: '#9FC3D3', fc: '#C7DFE8', ns: true, op: op * lerp(0.85, 0.35, wv), order: -2 });
    out.push(Object.assign(lineP([[-WX, -WY, 0], [WX, -WY, 0]], PAL.navy, 1.2, '', { op: op * 0.7 }), { order: -1.9 }));
    // верхушка — чистая прибыль
    const ht = ICE.v[0] * KI * 1.6;
    out.push(frustum({ cx: 0, cy: 0, zt: ht, zb: 0, wt: 120, dt: 90, xt: -20, wb: IW[0], db: IW[0] * 0.75, c: PAL.navy, fc: '#F7FAFC', top: '#E6EFF4', op }));
    an.iTip = [IW[0] / 2, -IW[0] * 0.375, ht / 2];
    // слои под водой
    ICE.d.forEach((dv, j) => {
      const plus = dv > 0, a = ease.out(clamp(k - j));
      const base = { cx: 0, cy: 0, zt: Z[j], zb: Z[j + 1], wt: IW[j], dt: IW[j] * 0.75, xt: IX[j], wb: IW[j + 1], db: IW[j + 1] * 0.75, xb: IX[j + 1], order: -3 };
      const ghost = op * 0.4 * (1 - a) * (1 - 0.3 * wv);
      if (ghost > 0.01) out.push(frustum(Object.assign({}, base, { c: PAL.navy, fc: '#FFFFFF', dash: '4 6', w2: 0.8, op: ghost, order: -3.1 })));
      if (a > 0.01) out.push(frustum(Object.assign(base, { c: plus ? PAL.navy : PAL.burgundy, fc: plus ? '#EAF3F6' : '#FBEFF3', top: plus ? '#DCEAF2' : '#F6DCE5', dash: plus ? '' : '6 5', op: op * a })));
      const wm = (IW[j] + IW[j + 1]) / 2, xm = (IX[j] + IX[j + 1]) / 2;
      an['iC' + (j + 1)] = [xm + wm / 2, -wm * 0.375, (Z[j] + Z[j + 1]) / 2];
    });
    obj.iceNow = { k };
    return { nodes: out, anchors: an };
  };

  /* =====================================================================
     ТРИ ОТЧЁТА — ТРИ ПЛОСКОСТИ ОДНОЙ КОМПАНИИ
     Связи: чистая прибыль → нераспределённая прибыль; остаток денег
     по ОДДС → денежные средства в балансе.
     ===================================================================== */
  obj.reports = function (o) {
    const op = o.op, r = clamp(o.rise == null ? 1 : o.rise), out = [], an = {};
    // баланс в центре: к нему сходятся обе связи
    const W = 300, H = 380, X = 460, PL = [
      { id: 'rP', x: -X, rows: 9, hi: { 8: PAL.burgundy } },
      { id: 'rB', x: 0, rows: 12, hi: { 8: PAL.burgundy, 11: PAL.navy } },
      { id: 'rC', x: X, rows: 12, hi: { 11: PAL.navy } }
    ];
    const rowZ = (h, j) => h - 70 - j * 24;
    PL.forEach((pl, i) => {
      const k = ease.out(clamp(r * 3.6 - i)), h = H * k, so = opv(op) * Math.min(1, k * 1.5);
      if (k < 0.01) return;
      const g = [box({ x: pl.x - W / 2, y: 0, z: 0, w: W, d: 10, h, fc: PAL.white, top: '#F6F7F9', op: so })];
      const fy = -0.7;
      if (h > 120) {
        g.push(lineP([[pl.x - W / 2 + 24, fy, h - 36], [pl.x - W / 2 + 150, fy, h - 36]], PAL.navy, 3, '', { n: [0, -1, 0], op: so }));
        for (let j = 0; j < pl.rows; j++) {
          const zz = rowZ(h, j); if (zz < 18) break;
          const hc = pl.hi[j];
          g.push(lineP([[pl.x - W / 2 + 24, fy, zz], [pl.x + W / 2 - (hc ? 24 : 90), fy, zz]], hc || '#B7BFCC', hc ? 2.2 : 0.9, '', { n: [0, -1, 0], op: so }));
        }
      }
      out.push(footShadow(pl.x - W / 2, 0, W, 10, 0, 0.1 * so, 20));
      out.push({ g, ord: 'seq', at: [pl.x, 5, h / 2] });
      an[pl.id] = [pl.x, 0, -30];
    });
    const lk = clamp((r - 0.8) / 0.2);
    out.push(Object.assign(box({ x: -X - 200, y: -60, z: -14, w: 2 * X + 400, d: 220, h: 14, c: '#B7BFCC', fc: PAL.white, top: '#FAFBFC', op: opv(op) * clamp(r * 3), w2: 0.8 }), { order: -1 }));
    if (lk > 0.01) {
      const so = opv(op) * lk, zP = rowZ(H, 8), zC = rowZ(H, 11), e1 = X - W / 2 + 10, e0 = W / 2 + 10;
      // прибыль → нераспределённая прибыль; остаток денег → денежные средства (стрелки входят в баланс)
      const arrow = (xa, xb, z, c) => {
        const xm = lerp(xa, xb, ease.inOut(lk)), d = Math.sign(xb - xa);
        out.push(Object.assign(lineP([[xa, -1, z], [xm, -1, z]], c, 2.6, '', { op: so }), { order: 2 }));
        if (lk > 0.9) out.push(Object.assign(lineP([[xb - d * 14, -1, z + 9], [xb, -1, z], [xb - d * 14, -1, z - 9]], c, 2.6, '', { op: so }), { order: 2 }));
      };
      arrow(-e1, -e0, zP, PAL.burgundy);
      arrow(e1, e0, zC, PAL.navy);
      an.linkP = [-(e0 + e1) / 2, -1, zP + 14];
      an.linkC = [(e0 + e1) / 2, -1, zC + 14];
    }
    return { nodes: out, anchors: an };
  };

  /* =====================================================================
     ПУТЬ ЗАДАНИЯ (слайд 6): 15 операций → уравнение баланса → баланс →
     финансовый результат → движение денег. k: 0…4 — до какого этапа
     дошёл поток. Предметы этапов — уменьшенные модели следующих слайдов.
     ===================================================================== */
  const RX = [-760, -350, 30, 400, 760];
  obj.roadmap = function (o) {
    const op = opv(o.op), k = clamp(o.k == null ? 4 : o.k, 0, 4), out = [], an = {};
    const T = FIN.totals, KR = 0.13;
    // дорожка между этапами
    // полный пунктир сразу (переход со станка: лента становится дорожкой)
    const fp = clamp(o.path || 0);
    if (fp > 0.01) for (let i = 0; i < 4; i++) {
      const x0 = RX[i] + 140, x1 = RX[i + 1] - 120;
      out.push(Object.assign(lineP([[x0, 0, 1], [x1, 0, 1]], PAL.navy, 1.6, '7 6', { op: op * fp }), { order: -0.5 }));
      out.push(Object.assign(lineP([[x1 - 16, -10, 1], [x1, 0, 1], [x1 - 16, 10, 1]], PAL.navy, 1.6, '', { op: op * fp }), { order: -0.5 }));
    }
    for (let i = 0; i < 4; i++) {
      const a = clamp(k - i), x0 = RX[i] + 140, x1 = RX[i + 1] - 120;
      // весь путь виден заранее — бледно; пройденная часть — ярко
      if (a < 0.99) out.push(Object.assign(lineP([[x0, 0, 1], [x1, 0, 1]], '#B7BFCC', 1.2, '4 8', { op: op * 0.7 }), { order: -0.6 }));
      if (a < 0.01) continue;
      const xe = lerp(x0, x1, ease.inOut(a));
      out.push(Object.assign(lineP([[x0, 0, 1], [xe, 0, 1]], PAL.navy, 1.6, '7 6', { op }), { order: -0.5 }));
      if (a > 0.98) out.push(Object.assign(lineP([[x1 - 16, -10, 1], [x1, 0, 1], [x1 - 16, 10, 1]], PAL.navy, 1.6, '', { op }), { order: -0.5 }));
    }
    // этап 0: 15 карточек операций
    for (let n = 0; n < 15; n++) {
      const r = Math.floor(n / 5), c = n % 5, x = RX[0] - 110 + c * 50, y = 50 - r * 50;
      const key = FIN.TX[n].key;
      const cop = op * (o.cards == null ? 1 : clamp(o.cards)); // карточки проявляются, когда на место легли ячейки с ленты
      if (cop > 0.004) out.push(box({ x: x - 19, y: y - 19, z: 0, w: 38, d: 38, h: 6, fc: key ? '#E6EFF4' : PAL.white, top: key ? '#C7DFE8' : '#FFFFFF', c: PAL.navy, op: cop, w2: 0.8 }));
    }
    an.rd0 = [RX[0], -80, 0];
    const st = i => ease.out(clamp(k - i + 1)); // появление предмета i-го этапа
    // этап 1: уравнение — активы = обязательства + капитал
    let a = st(1);
    if (a > 0.01) {
      const so = op * a, hA = T.totalA / 1000 * KR, hL = T.totalL / 1000 * KR, hE = T.equity / 1000 * KR, x = RX[1];
      out.push(obj.slab('eq', { x: x - 95, y: 0, w: 60, d: 60, h: hA * a, op: so }));
      out.push(lineP([[x - 52, -10, 60], [x - 36, -10, 60]], PAL.burgundy, 2.2, '', { op: so }), lineP([[x - 52, -10, 70], [x - 36, -10, 70]], PAL.burgundy, 2.2, '', { op: so }));
      out.push(obj.slab('adv', { x: x - 5, y: 0, w: 50, d: 50, h: hL * a, op: so }));
      out.push(lineP([[x + 30, -10, 64], [x + 46, -10, 64]], PAL.burgundy, 2.2, '', { op: so }), lineP([[x + 38, -10, 56], [x + 38, -10, 72]], PAL.burgundy, 2.2, '', { op: so }));
      out.push(obj.slab('cap', { x: x + 85, y: 0, w: 60, d: 60, h: hE * a, op: so }));
    }
    an.rd1 = [RX[1], -80, 0];
    // этап 2: баланс — две башни одного уровня
    a = st(2);
    if (a > 0.01) {
      const so = op * a, x = RX[2], H = T.totalA / 1000 * KR * a, B = FIN.bal;
      let z = 0;
      [[FIN.totals.ppeNet, 'eq'], [B.inventory, 'inv'], [B.cash, 'cash']].forEach(([v, kind]) => { const h = v / T.totalA * H; out.push(obj.slab(kind, { x: x - 50, y: 0, z, w: 70, d: 70, h, op: so })); z += h; });
      const hc = B.shareCap / T.totalA * H;
      out.push(obj.slab('cap', { x: x + 50, y: 0, w: 70, d: 70, h: hc, op: so }));
      out.push(obj.slab('re', { x: x + 50, y: 0, z: hc, w: 70, d: 70, h: Math.max(2, FIN.totals.retained / T.totalA * H), op: so }));
      out.push(obj.slab('adv', { x: x + 50, y: 0, z: hc + FIN.totals.retained / T.totalA * H, w: 70, d: 70, h: B.custAdv / T.totalA * H, op: so }));
    }
    an.rd2 = [RX[2], -80, 0];
    // этап 3: финансовый результат — ступени от выручки к прибыли
    a = st(3);
    if (a > 0.01) {
      const so = op * a, x = RX[3], K3 = 0.3 * a, W = FIN.wfProfit;
      let cur = W[0].v;
      const steps = [cur];
      W.slice(1, -1).forEach(it => { cur += it.v; steps.push(cur); });
      [steps[0], steps[1], steps[steps.length - 1]].forEach((v, i) => {
        const kind = i === 2 ? 're' : i === 0 ? 'cap' : 'neg';
        out.push(obj.slab(kind, { x: x - 80 + i * 80, y: 0, w: 56, d: 56, h: Math.max(4, v / 1000 * K3), op: so }));
      });
    }
    an.rd3 = [RX[3], -80, 0];
    // этап 4: движение денег — пачка денег
    a = st(4);
    if (a > 0.01) {
      const so = op * a, x = RX[4];
      out.push(footShadow(x - 70, -45, 140, 90, 0, 0.1 * so, 10));
      out.push(obj.money({ x0: x - 70, y0: -45, w: 140, d: 90, h: FIN.cf.close / 1000 * KR * 1.6 * a, op: so, t: 14 }));
    }
    an.rd4 = [RX[4], -80, 0];
    return { nodes: out, anchors: an };
  };

  /* =====================================================================
     ЛЕНТА ОБМЕНОВ 2023 ГОДА (слайд 7)
     Над шкалой года — сцены «что на что поменяли»: предмет → предмет.
     Сплошная дуга — реальная передача денег или вещи; пунктир — запись
     без движения денег (в долг, расход, амортизация). Сцены стоят
     равномерно, месяцы подписаны по фактическим датам операций.
     b — сколько операций уже показано, a — первая операция текущего шага.
     ===================================================================== */
  const DOY = { '02.01': 2, '17.01': 17, '20.01': 20, '19.02': 50, '03.03': 62, '31.03': 90, '11.05': 131, '17.06': 168, '17.07': 198, '12.10': 285, '27.11': 331, 'к 31.12': 365, '31.12': 365 };
  const VIS = { 1: 2, 2: 8, 3: 17, 4: 22, 13: 349, 14: 357, 15: 365 };
  const EW = 270;
  // сцены: [номер, откуда, куда, пунктир]; у операции 8 — две сцены
  const EX = [
    [1, 'shares', 'cash'], [2, 'cash', 'doc'], [3, 'loan', 'cash'], [4, 'loan', 'box', 1], [5, 'cash', 'loan'],
    [6, 'cash', 'machine'], [7, 'cash', 'doc'], [8, 'order', 'doc', 1], [8, 'cash', 'gone'],
    [9, 'doc', 'cash'], [10, 'cash', 'loan'], [11, 'order', 'cash'], [12, 'cash', 'raw'],
    [13, 'doc', 'gone', 1], [14, 'doc', 'gone', 1], [15, 'machine', 'gone', 1]
  ];
  const EXX = EX.map((e, i) => i * EW);
  const doyOf = n => (VIS[n] != null ? VIS[n] : DOY[FIN.TX[n - 1].date]);
  // шкала: дата → x, кусочно-линейно по датам сцен (сцены одной операции — по центру)
  const KN = (() => {
    const k = [];
    for (let n = 1; n <= 15; n++) {
      const xs = EX.map((e, i) => (e[0] === n ? EXX[i] : null)).filter(v => v != null);
      k.push([doyOf(n), xs.reduce((a, b) => a + b, 0) / xs.length]);
    }
    k.unshift([0, k[0][1] - EW * 0.5]); k.push([366, k[k.length - 1][1] + EW * 0.7]);
    return k;
  })();
  const dayX = d => { for (let i = 1; i < KN.length; i++) if (d <= KN[i][0]) return lerp(KN[i - 1][1], KN[i][1], (d - KN[i - 1][0]) / (KN[i][0] - KN[i - 1][0])); return KN[KN.length - 1][1]; };
  { const M = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365]; obj.monthWide = M.slice(0, 12).map((m, i) => dayX(M[i + 1]) - dayX(m) > 110); }
  obj.exCenter = (a, b) => { const xs = EX.map((e, i) => (e[0] >= a && e[0] <= b ? EXX[i] : null)).filter(v => v != null); return (Math.min(...xs) + Math.max(...xs)) / 2; };
  obj.exSpan = () => [KN[0][1], KN[KN.length - 1][1]];
  obj.tlX = n => KN[n][1];
  // предметы сцены (компактные версии объектов презентации)
  function thing(kind, x, op) {
    const s = 74;
    switch (kind) {
      case 'cash': return [footShadow(x - 45, -30, 90, 60, 0, 0.1 * op, 8), obj.money({ x0: x - 45, y0: -30, w: 90, d: 60, h: 40, op, t: 13 })];
      case 'shares': return [paperStack({ x, y: 0, w: 60, d: 76, n: 7, band: PAL.navy, op })]; // пачка акций — как на слайде 12
      case 'loan': case 'doc': {
        const g = [box({ x: x - 30, y: -38, z: 0, w: 60, d: 76, h: 4, fc: PAL.white, top: '#FFFFFF', op, w2: 0.8 })];
        for (let j = 0; j < 4; j++) g.push(lineP([[x - 20, -26 + j * 12, 4.2], [x + (j === 3 ? 0 : 20), -26 + j * 12, 4.2]], '#9AA3B5', 0.8, '', { op }));
        if (kind === 'loan') g.push(box({ x: x + 6, y: 16, z: 4, w: 14, d: 14, h: 3, fc: PAL.burgundy, top: PAL.burgundy, c: PAL.burgundy, op }));
        return g;
      }
      case 'machine': return obj.equipment({ x, y: 0, s: 70, h: 62, op });
      case 'raw': return obj.sheets({ x, y: 0, s: 70, h: 34, n: 5, op });
      case 'order': return obj.orderBox({ x, y: 0, s: 60, op });
      case 'box': return obj.supplies({ x, y: 0, s: 40, h: 26, op });
      case 'gone': return [box({ x: x - 30, y: -30, z: 0, w: 60, d: 60, h: 34, fc: '#FBEFF3', top: '#FBEFF3', c: PAL.burgundy, dash: '5 4', op, w2: 0.8 })];
    }
    return [];
  }
  obj.timeline = function (o) {
    const op = opv(o.op), a = o.a || 1, b = o.b == null ? 15 : o.b, out = [], an = {};
    const X0 = KN[0][1], X1 = KN[KN.length - 1][1];
    // ось года и месяцы
    out.push(Object.assign(box({ x: X0, y: -60, z: -4, w: X1 - X0, d: 120, h: 4, fc: '#FFFFFF', top: '#F6F7F9', c: '#B7BFCC', op, w2: 0.7 }), { order: -1 }));
    const M = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
    for (let i = 0; i <= 12; i++) out.push(Object.assign(lineP([[dayX(M[i]), -60, 0.2], [dayX(M[i]), 60, 0.2]], '#C9CFD9', 0.8, '', { op }), { order: -0.9 }));
    for (let i = 0; i < 12; i++) an['m' + i] = [(dayX(M[i]) + dayX(M[i + 1])) / 2, -60, -4];
    // сцены
    EX.forEach((e, i) => {
      const n = e[0], xc = EXX[i], vis = ease.out(clamp(b - n + 1)), past = n < a;
      if (vis < 0.01) return;
      const so = op * vis * (past ? 0.32 : 1), dash = e[3] ? '6 5' : '';
      const xa = xc - 72, xb = xc + 72;
      out.push(...thing(e[1], xa, so), ...thing(e[2], xb, so));
      // дуга со стрелкой
      const pts = [];
      for (let j = 0; j <= 16; j++) { const t = j / 16; pts.push([lerp(xa + 10, xb - 10, t), 0, 58 + Math.sin(Math.PI * t) * 46]); }
      const c = PAL.navy;
      out.push(Object.assign(lineP(pts, c, 2, dash, { op: so }), { order: 3 }));
      const p1 = pts[16], p0 = pts[14];
      const dx = p1[0] - p0[0], dz = p1[2] - p0[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
      out.push(Object.assign(lineP([[p1[0] - ux * 14 - uz * 8, 0, p1[2] - uz * 14 + ux * 8], p1, [p1[0] - ux * 14 + uz * 8, 0, p1[2] - uz * 14 - ux * 8]], c, 2, '', { op: so }), { order: 3 }));
      const key = 'ex' + n + (EX.filter(q => q[0] === n).length > 1 ? (EX.findIndex(q => q[0] === n) === i ? 'a' : 'b') : '');
      an[key] = [xc, 0, 112];
      if (!an['op' + n]) an['op' + n] = [xa - 46, -30, 20];
    });
    return { nodes: out, anchors: an };
  };
  /* ---------- Переход «схема задания → лента года» (слайд 6 → 7) ----------
     15 карточек операций поднимаются из сетки 5 × 3 и по дуге ложатся
     каждая на свою дату на шкале 2023 года. m: 0…1 — ход перелёта.          */
  obj.mapToLine = function (o) {
    const m = clamp(o.m || 0), op = opv(o.op), out = [];
    if (m < 0.001) return { nodes: out, anchors: {} };
    for (let i = 0; i < 15; i++) {
      const r = Math.floor(i / 5), c = i % 5, key = FIN.TX[i].key;
      const sx = -760 - 110 + c * 50, sy = 50 - r * 50, tx = KN[i + 1][1];
      const t = ease.inOut(clamp((m - i * 0.03) / 0.55));
      const x = lerp(sx, tx, t), y = lerp(sy, 0, t), z = Math.sin(Math.PI * t) * (180 + i * 14), sz = lerp(38, 74, t), h = lerp(6, 10, t);
      out.push(footShadow(x - sz / 2, y - sz / 2, sz, sz, 0, 0.08 * op * (1 - Math.sin(Math.PI * t)), 8));
      out.push(box({ x: x - sz / 2, y: y - sz / 2, z, w: sz, d: sz, h, fc: key ? '#E6EFF4' : PAL.white, top: key ? '#C7DFE8' : '#FFFFFF', c: PAL.navy, op, w2: 0.8 }));
    }
    return { nodes: out, anchors: {} };
  };

  /* =====================================================================
     ВЕСЫ ЛИКВИДНОСТИ: слева оборотные активы, справа краткосрочные
     обязательства. Наклон коромысла растёт с коэффициентом ликвидности.
     q: 0 — все оборотные активы (текущая ликвидность),
        1 — запасы и предоплаты сняты, остались деньги (быстрая).
     ===================================================================== */
  const KS = 0.3 / 1000, RT = FIN.ratios;
  // наклонённый брус: центр (cx, cz), длина L вдоль x, толщина t, глубина d, угол a в плоскости xz
  function tiltBar(cx, cz, L, t, d, a, op) {
    const ca = Math.cos(a), sa = Math.sin(a);
    const P = (x, y, z) => [cx + x * ca - z * sa, y, cz + x * sa + z * ca];
    const N = (x, y, z) => [x * ca - z * sa, y, x * sa + z * ca];
    const hx = L / 2, hy = d / 2, hz = t / 2;
    const F = (p, n, fc) => ({ p, n, c: PAL.navy, fc });
    return { ord: 'seq', op, at: [cx, 0, cz], g: [
      F([P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz)], N(0, 0, -1), PAL.white),
      F([P(-hx, hy, -hz), P(hx, hy, -hz), P(hx, hy, hz), P(-hx, hy, hz)], N(0, 1, 0), PAL.white),
      F([P(-hx, -hy, -hz), P(-hx, hy, -hz), P(-hx, hy, hz), P(-hx, -hy, hz)], N(-1, 0, 0), PAL.white),
      F([P(hx, -hy, -hz), P(hx, hy, -hz), P(hx, hy, hz), P(hx, -hy, hz)], N(1, 0, 0), PAL.white),
      F([P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, -hy, hz), P(-hx, -hy, hz)], N(0, -1, 0), PAL.white),
      F([P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)], N(0, 0, 1), PAL.blue)
    ] };
  }
  obj.scales = function (o) {
    const op = opv(o.op), q = clamp(o.q || 0), out = [], an = {};
    const PZ = 360, ARM = 330, HANG = 170, PW = 270, PD = 170;
    const left = B.cash + B.ar + (1 - q) * (B.inventory + B.supplies + B.prepIns), right = RT.cl;
    const r = left / right, a = (r - 1) / (r + 1) * 0.38; // левая чаша тяжелее, опускается
    // основание и стойка
    out.push(footShadow(-70, -70, 140, 140, 0, 0.1 * op, 14));
    out.push(box({ x: -70, y: -70, z: 0, w: 140, d: 140, h: 16, fc: PAL.white, top: '#EEF1F7', op }));
    out.push(box({ x: -11, y: -11, z: 16, w: 22, d: 22, h: PZ - 22, fc: PAL.white, top: PAL.blue, op }));
    out.push(box({ x: -18, y: -18, z: PZ - 10, w: 36, d: 36, h: 18, fc: PAL.blue, top: PAL.blue, op }));
    out.push(tiltBar(0, PZ + 14, ARM * 2 + 30, 12, 18, a, op));
    const ends = [-1, 1].map(sd => [sd * ARM * Math.cos(a), PZ + 14 + sd * ARM * Math.sin(a)]);
    ends.forEach(([ex, ez], i) => {
      const pz = ez - HANG;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => out.push(lineP([[ex, 0, ez], [ex + u * (PW / 2 - 14), v * (PD / 2 - 14), pz + 8]], PAL.navySoft, 0.8, '', { op })));
      out.push(box({ x: ex - PW / 2, y: -PD / 2, z: pz, w: PW, d: PD, h: 8, fc: PAL.white, top: '#F3F6F9', op, order: -0.2 }));
      if (i === 0) {
        // деньги
        const hc = B.cash * KS * 1.0;
        out.push(obj.money({ x0: ex - PW / 2 + 16, y0: -48, z: pz + 8, w: 120, d: 96, h: hc, op, t: 18 }));
        an.scCash = [ex - PW / 2 + 76, 0, pz + 8 + hc];
        // запасы и предоплата — снимаются на шаге быстрой ликвидности
        const lift = ease.inOut(q) * 170, so = op * (1 - ease.inOut(clamp(q * 1.3)));
        const hi = (B.inventory + B.supplies) * KS, hp = Math.max(5, B.prepIns * KS);
        if (so > 0.01) {
          out.push(obj.slab('inv', { x: ex + 62, y: 0, z: pz + 8 + lift, w: 100, d: 100, h: hi, op: so }));
          out.push(obj.slab('thin', { x: ex + 62, y: 0, z: pz + 8 + hi + lift, w: 70, d: 70, h: hp, op: so }));
        }
        an.scInv = [ex + 62, 0, pz + 8 + hi + hp + lift];
        an.scL = [ex - PW / 2, 0, pz + 4];
      } else {
        const ha = RT.cl * KS;
        out.push(obj.slab('adv', { x: ex, y: 0, z: pz + 8, w: 130, d: 110, h: ha, op }));
        an.scR = [ex + 65, 0, pz + 8 + ha];
      }
    });
    return { nodes: out, anchors: an };
  };

  /* Разрез пассивов: капитал внизу, обязательства сверху (доли от итога) */
  obj.capStructure = function (o) {
    const op = opv(o.op), k = ease.out(clamp(o.rise == null ? 1 : o.rise)), out = [], an = {};
    const X = o.x || 0, W = 180, Kc = 0.3 / 1000;
    const hc = B.shareCap * Kc * k, hr = Math.max(3, FIN.totals.retained * Kc) * k, ha = RT.cl * Kc * k;
    out.push(footShadow(X - W / 2, -W / 2, W, W, 0, 0.1 * op, 14));
    out.push(obj.slab('cap', { x: X, y: 0, w: W, d: W, h: hc, op }));
    out.push(obj.slab('re', { x: X, y: 0, z: hc, w: W, d: W, h: hr, op }));
    out.push(obj.slab('adv', { x: X, y: 0, z: hc + hr, w: W, d: W, h: ha, op }));
    // дальнее правое ребро: правая грань столбца остаётся левее подписи
    an.stEq = [X + W / 2, W / 2, (hc + hr) / 2];
    an.stL = [X + W / 2, W / 2, hc + hr + ha / 2];
    return { nodes: out, anchors: an };
  };

  /* =====================================================================
     МОДЕЛЬ ДЮПОНА: рентабельность капитала как объём бруска.
     Длина — рентабельность продаж, глубина — оборачиваемость активов,
     высота — финансовый рычаг. k: 0 отрезок → 1 плита (ROA) → 2 брусок (ROE).
     Часть высоты над уровнем 1,0 — вклад обязательств (рычаг > 1).
     ===================================================================== */
  const DX = 6000, DY = 900, DZ = 220;
  obj.dupont = function (o) {
    const op = opv(o.op), k = clamp(o.k == null ? 2 : o.k, 0, 2), out = [], an = {};
    const a1 = ease.inOut(clamp(k)), a2 = ease.inOut(clamp(k - 1));
    const LX = RT.margin * DX, LY = lerp(10, RT.turnover * DY, a1), LZ = lerp(10, RT.lev * DZ, a2), Z1 = Math.min(LZ, lerp(10, DZ, a2));
    const x0 = -LX / 2, y0 = -RT.turnover * DY / 2;
    out.push(footShadow(x0, y0, LX, LY, 0, 0.1 * op, 16));
    out.push(box({ x: x0, y: y0, z: 0, w: LX, d: LY, h: Z1, fc: a1 < 0.05 ? '#F6DCE5' : '#E6EFF4', top: a1 < 0.05 ? '#F6DCE5' : PAL.blue, c: a1 < 0.05 ? PAL.burgundy : PAL.navy, op }));
    if (LZ - Z1 > 0.5) out.push(box({ x: x0, y: y0, z: Z1, w: LX, d: LY, h: LZ - Z1, fc: '#FBEFF3', top: '#F6DCE5', c: PAL.burgundy, dash: '6 5', op }));
    // размерные линии с засечками
    const dim = (p0, p1, tk, c) => {
      out.push(Object.assign(lineP([p0, p1], c || PAL.navy, 1, '', { op }), { order: 2 }));
      [p0, p1].forEach(p => out.push(Object.assign(lineP([[p[0] - tk[0], p[1] - tk[1], p[2] - tk[2]], [p[0] + tk[0], p[1] + tk[1], p[2] + tk[2]]], c || PAL.navy, 1, '', { op }), { order: 2 })));
    };
    const off = 34;
    dim([x0, y0 - off, 0], [x0 + LX, y0 - off, 0], [0, 9, 0], PAL.burgundy);
    an.dpX = [x0 + LX / 2, y0 - off, 0];
    if (a1 > 0.05) { dim([x0 + LX + off, y0, 0], [x0 + LX + off, y0 + LY, 0], [9, 0, 0]); an.dpY = [x0 + LX + off, y0 + LY / 2, 0]; }
    if (a2 > 0.05) {
      dim([x0 - off, y0, 0], [x0 - off, y0, LZ], [9, 0, 0]);
      an.dpZ = [x0 - off, y0, LZ / 2];
      // уровень рычага 1,0: дальше высоту дают обязательства
      out.push(Object.assign(lineP([[x0 - off - 14, y0, DZ * a2], [x0, y0, DZ * a2]], PAL.burgundy, 1, '4 4', { op }), { order: 2 }));
    }
    an.dpTop = [0, y0 + LY / 2, LZ];
    an.dpRoa = [0, y0 + LY / 2, Z1];
    return { nodes: out, anchors: an };
  };
  /* =====================================================================
     ГРАНИЦА ЛЕТ: вертикальная плоскость 31.12.2023. Слева ждут сырьё
     и аванс покупателя; в 2024 году они переходят границу и становятся
     себестоимостью и выручкой одного заказа. k: 0…3.
       1 — сырьё → себестоимость 325 000
       2 — аванс → часть выручки 200 000
       3 — оплата при поставке 800 000 достраивает выручку до 1 000 000
     ===================================================================== */
  const KY = 0.25 / 1000;
  obj.yearBorder = function (o) {
    const op = opv(o.op), k = clamp(o.k || 0, 0, 3), out = [], an = {};
    const PY = 250, PH = 330, XL = -320, XR = 300, XR2 = 500, YF = -105, YB = 115, S = 140;
    // граница: прозрачная вертикальная плоскость
    out.push({ p: [[0, -PY, 0], [0, PY, 0], [0, PY, PH], [0, -PY, PH]], n: [-1, 0, 0], two: true, c: '#9FC3D3', fc: '#C7DFE8', ns: true, op: op * 0.32, order: -3 });
    out.push(Object.assign(lineP([[0, -PY, 0], [0, -PY, PH], [0, PY, PH]], PAL.navy, 1, '6 6', { op: op * 0.7 }), { order: -2.9 }));
    out.push(Object.assign(lineP([[-520, -PY, 0], [720, -PY, 0]], PAL.navySoft, 0.8, '', { op: op * 0.5 }), { order: -3.2 }));
    an.yb23 = [-330, -PY, 0]; an.yb24 = [330, -PY, 0];
    const hI = B.inventory * KY, hA = B.custAdv * KY, hM = (RT.order - B.custAdv) * KY;
    // перемещение через границу: x(t) и доля «после» по положению
    const cross = (t, xr) => { const e = ease.inOut(clamp(t)), x = lerp(XL, xr, e); return { x, f: smooth(clamp((x + 50) / 100)) }; };
    // 1 · сырьё → себестоимость
    const c1 = cross(k, XR);
    if (c1.f < 0.99) out.push(...obj.sheets({ x: c1.x, y: YF, s: S, h: hI, n: 8, op: op * (1 - c1.f) }));
    if (c1.f > 0.01) out.push(box({ x: c1.x - S / 2, y: YF - S / 2, z: 0, w: S, d: S, h: hI, fc: '#F6DCE5', top: '#EFC3D2', c: PAL.burgundy, op: op * c1.f }));
    an.ybInv = [c1.x, YF, hI];
    // 2 · аванс → выручка
    const c2 = cross(k - 1, XR2);
    if (c2.f < 0.99) out.push(obj.slab('adv', { x: c2.x, y: YB, w: S, d: S, h: hA, op: op * (1 - c2.f) }));
    if (c2.f > 0.01) out.push(obj.slab('cap', { x: c2.x, y: YB, w: S, d: S, h: hA, op: op * c2.f }));
    an.ybAdv = [c2.x, YB, hA];
    // 3 · оплата при поставке приходит со стороны 2024 года и ложится сверху
    const a3 = ease.inOut(clamp(k - 2));
    if (a3 > 0.01) {
      const mx = lerp(XR2 + 260, XR2, a3), mz = hA + (1 - a3) * 40;
      out.push(obj.money({ x0: mx - S / 2, y0: YB - S / 2, z: mz, w: S, d: S, h: hM, op: op * clamp(a3 * 2), t: 25 }));
      an.ybCash = [mx, YB, mz + hM];
    }
    an.ybRev = [XR2 + S / 2, YB - S / 2, hA + hM * a3];
    return { nodes: out, anchors: an };
  };
})();
