/* =====================================================================
   Active Surfaces · построение HTML-частей слайдов из данных FIN
   Ни одна итоговая сумма не вписана вручную.
   ===================================================================== */
(function () {
  'use strict';
  const fmt = FIN.fmt, B = FIN.bal, P = FIN.pl, C = FIN.cf, T = FIN.totals, V = FIN.assetsView;

  /* ---------- общий словарь подстановок data-fill ---------- */
  const FILL = {
    equip: fmt(V.equip), dep: fmt(-V.accDep), net: fmt(V.ppeNet), inv: fmt(V.inventory), cash: fmt(V.cash),
    ins: fmt(V.prepIns), sup: fmt(V.supplies), noncash: FIN.pct(V.nonCashShare, 0), total: fmt(T.totalA),
    rev: fmt(P.revenue), cogs: fmt(-P.cogs), cogsS: fmt(P.cogs), intS: fmt(P.interest), legalS: fmt(P.legal), insS: fmt(P.insurance), depS: fmt(P.dep),
    cogsShare: FIN.pct(-P.cogs / P.revenue, 0), otherExp: fmt(-(P.interest + P.legal + P.insurance + P.dep)),
    profit: fmt(P.net), profitS: fmt(P.net, { plus: true }), margin: FIN.pct(P.margin, 1),
    cfop: fmt(C.op), cfinv: fmt(C.inv), cffin: fmt(C.fin, { plus: true }), adv: fmt(B.custAdv),
    depP: fmt(-B.dep, { plus: true }), advP: fmt(B.custAdv, { plus: true }), invM: fmt(-B.inventory), insM: fmt(-B.prepIns), supM: fmt(-B.supplies),
    sharesM: '$' + (B.shareCap / 1e6).toLocaleString('ru-RU') + ' млн',
    equity: fmt(T.equity), gross: fmt(P.gross), opProfit: fmt(P.operating), insSup: fmt(V.prepIns + V.supplies), cap: fmt(B.shareCap), depM: fmt(-B.dep), afterCogs: fmt(P.revenue + P.cogs),
    gap: fmt(P.net - C.op), insSupM: fmt(-(B.prepIns + B.supplies)),
    cash1: fmt(C.open + C.fin), cash2: fmt(C.open + C.fin + C.inv), invAbs: fmt(-C.inv),
    opIn: fmt(C.rows.op.reduce((a, r) => a + Math.max(0, r.v), 0), { plus: true }), opOut: fmt(C.rows.op.reduce((a, r) => a + Math.min(0, r.v), 0)),
    sharesP: fmt(Math.max(...C.rows.fin.map(r => r.v)), { plus: true }), loan: fmt(Math.min(...C.rows.fin.filter(r => r.v > 0).map(r => r.v))),
    pEq: FIN.pct(V.ppeNet / T.totalA), pInv: FIN.pct(V.inventory / T.totalA), pCash: FIN.pct(V.cash / T.totalA), pIns: FIN.pct(V.prepIns / T.totalA), pSup: FIN.pct(V.supplies / T.totalA),
    rCur: FIN.ratios.txt.current, rQuick: FIN.ratios.txt.quick, rAbs: FIN.ratios.txt.abs, rWc: fmt(FIN.ratios.wc), rCa: fmt(FIN.ratios.ca), rCl: fmt(FIN.ratios.cl),
    rAr: fmt(FIN.ratios.ar), rInvPrep: fmt(B.inventory + B.supplies + B.prepIns), eqTot: fmt(T.equity), orderT: fmt(FIN.ratios.order), orderRest: fmt(FIN.ratios.order - B.custAdv), rAut: FIN.ratios.txt.autonomy, rAutP: FIN.ratios.txt.autonomyP, rDe: FIN.ratios.txt.de, rDebtP: FIN.ratios.txt.debtP, rCover: FIN.ratios.txt.cover,
    rMargin: FIN.ratios.txt.margin, rTurn: FIN.ratios.txt.turnover, rLev: FIN.ratios.txt.lev, rRoa: FIN.ratios.txt.roa, rRoe: FIN.ratios.txt.roe, intAbs: fmt(-P.interest),
    // полная косвенная сверка прибыли и операционного потока (из FIN.wfBridge)
    recon: FIN.wfBridge.slice(0, -1).map((r, i) => (i === 0 ? fmt(r.v) : (r.v < 0 ? '\u2212\u00A0' : '+\u00A0') + fmt(Math.abs(r.v)))).join(' ') + ' = ' + fmt(FIN.wfBridge[FIN.wfBridge.length - 1].v)
  };
  function fillAll(root) { root.querySelectorAll('[data-fill]').forEach(e => { if (FILL[e.dataset.fill] != null) e.textContent = FILL[e.dataset.fill]; }); }

  function mk(host, cls, html, i) {
    const d = document.createElement('div');
    d.className = cls; d.innerHTML = html;
    if (i != null) d.style.setProperty('--i', i);
    host.appendChild(d); return d;
  }
  const rowHtml = r => '<span class="l">' + r.l + (r.note ? '<small>' + r.note + '</small>' : '') + '</span><span class="v">' + fmt(r.v, { dash: true }) + '</span>';

  /* живой ярлык на модели: подпись и сумма следуют за состоянием модели */
  function liveTag(el, read) {
    const lb = el.querySelector('small'), lv = el.querySelector('b');
    let last = '';
    (function upd() {
      const st = read();
      if (st) {
        const key = st.label + '|' + st.text + '|' + st.key;
        if (key !== last) { last = key; lb.textContent = st.label; lv.textContent = st.text; el.classList.toggle('key', !!st.key); }
      }
      requestAnimationFrame(upd);
    })();
  }
  const r500 = v => Math.round(v / 500) * 500;

  /* ---------- 07 · операции в уравнении баланса ---------- */
  Deck.build('ops', s => {
    const from = +s.dataset.from, to = +s.dataset.to, host = s.querySelector('.ops');
    // группы по смыслу (по шагам)
    const groups = { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1, 6: 1, 7: 1, 8: 2, 9: 0, 10: 0, 11: 0, 12: 1, 13: 1, 14: 1, 15: 1 };
    const head = mk(host, 'op-row op-th', '<span>№</span><span>Дата</span><span>Операция</span><span>Активы</span><span class="eqs">=</span><span>Обязательства</span><span class="eqs">+</span><span>Капитал</span>');
    head.style.setProperty('--i', 0);
    const cell = (arr, key) => arr.map(x => '<span class="ch' + (key ? ' key' : '') + '"><i>' + x.l + '</i><b>' + fmt(x.v, { plus: true }) + '</b></span>').join('') || '<span class="ch none">-</span>';
    FIN.opsRows.filter(r => r.n >= from && r.n <= to).forEach((r, i) => {
      const d = mk(host, 'op-row' + (r.key ? ' is-key' : ''),
        '<span class="n">' + r.n + '</span><span class="dt">' + r.date + '</span><span class="tx">' + r.text + (r.note ? '<small>' + r.note + '</small>' : '') + '</span>' +
        '<span class="cl">' + cell(r.A, r.key) + '</span><span class="eqs"></span><span class="cl">' + cell(r.L, r.key) + '</span><span class="eqs"></span><span class="cl">' + cell(r.E, r.key) + '</span>', i + 1);
      d.dataset.step = groups[r.n];
    });
    // подписи пространственной шкалы: месяцы и номера операций над маркерами
    const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    const wide = ISO.obj.monthWide || [];
    MON.forEach((m, i) => { const l = document.createElement('div'); l.className = 'lbl mon' + (wide[i] === false ? ' thin' : ''); l.dataset.a = 'm' + i; l.innerHTML = '<div>' + m + '</div>'; s.appendChild(l); });
    const last = to >= 15 ? 1 : 2;
    FIN.opsRows.filter(r => r.n >= from && r.n <= to).forEach(r => {
      const l = document.createElement('div');
      l.className = 'lbl opn' + (r.key ? ' key' : '');
      l.dataset.a = 'op' + r.n;
      const g = groups[r.n], steps = [];
      for (let k = g; k <= last; k++) steps.push(k);
      l.dataset.only = steps.join(' ');
      l.innerHTML = '<div>' + r.n + '</div>';
      s.appendChild(l);
    });
    // подписи сцен обмена: что произошло и на какую сумму
    const T = n => FIN.TX[n - 1].e;
    const EXL = [
      ['ex1', 1, 'Выпуск акций', T(1).cash, 1], ['ex2', 2, 'Страховка на 2 года', T(2).prepIns, 0], ['ex3', 3, 'Кредит', T(3).cash, 1],
      ['ex4', 4, 'Принадлежности в долг', T(4).supplies, 1], ['ex5', 5, 'Оплата поставщику', T(5).cash, 1], ['ex6', 6, 'Оборудование', T(6).equip, 0],
      ['ex7', 7, 'Аванс юристам', T(7).prepIns, 0], ['ex8a', 8, 'Выручка пилота', T(8).ar, 1], ['ex8b', 8, 'Затраты пилота', T(8).cash, 1],
      ['ex9', 9, 'Оплата от клиента', T(9).cash, 0], ['ex10', 10, 'Погашение кредита', T(10).cash, 1], ['ex11', 11, 'Аванс покупателя', T(11).cash, 1],
      ['ex12', 12, 'Сырьё под заказ', T(12).inventory, 0], ['ex13', 13, 'Юруслуги', T(13).legal, 1], ['ex14', 14, 'Страхование за год', T(14).insurance, 1], ['ex15', 15, 'Амортизация', T(15).dep, 1]
    ];
    EXL.filter(e => e[1] >= from && e[1] <= to).forEach(e => {
      const l = document.createElement('div'), g = groups[e[1]], steps = [];
      for (let k = g; k <= 1 + (to >= 15 ? 0 : 1); k++) steps.push(k);
      l.className = 'lbl tag ex ' + (!e[4] ? '' : e[3] > 0 ? 'pos' : 'neg');
      l.dataset.a = e[0]; l.dataset.g = g; l.dataset.only = steps.join(' ');
      l.innerHTML = '<div><small>' + e[2] + '</small><b>' + fmt(e[4] ? e[3] : Math.abs(e[3]), { plus: !!e[4] }) + '</b></div>';
      s.appendChild(l);
    });
    // счётчик уравнения после каждого шага
    const eqc = s.querySelector('.eqc');
    if (eqc) {
      const ends = to >= 15 ? [11, 15] : [3, 7, 8];
      ends.forEach((N, k) => {
        let A = 0, L = 0, E = 0; FIN.TX.slice(0, N).forEach(t => { A += t.dA; L += t.dL; E += t.dE; });
        const d = document.createElement('div');
        d.className = 'eq-row'; d.dataset.only = String(k);
        d.innerHTML = '<span><small>Активы</small><b>' + fmt(A) + '</b></span><i>=</i><span><small>Обязательства</small><b>' + fmt(L) + '</b></span><i>+</i><span><small>Капитал</small><b>' + fmt(E) + '</b></span>';
        eqc.appendChild(d);
      });
    }
    const col = s.querySelector('.collapse');
    if (col) {
      host.classList.add('has-collapse');
      const O = FIN.opsTotals;
      col.innerHTML =
        '<div class="cb"><span>Активы</span><b>' + fmt(O.A) + '</b></div><i>=</i>' +
        '<div class="cb"><span>Обязательства</span><b>' + fmt(O.L) + '</b></div><i>+</i>' +
        '<div class="cb"><span>Капитал</span><b>' + fmt(O.E) + '</b></div>' +
        '<p>Итог 15 операций даёт баланс на&nbsp;31&nbsp;декабря 2023&nbsp;года.</p>';
    }
  });

  /* ---------- 08 · баланс ---------- */
  Deck.build('balance', s => {
    const Bal = FIN.balance;
    const col = (host, groups, total) => {
      let i = 0;
      groups.forEach(g => {
        mk(host, 'fs-sec', '<span>' + g.h + '</span><span class="cur">USD</span>', i++);
        g.rows.forEach(r => mk(host, 'fs-row', rowHtml(r), i++));
        if (g.sub) mk(host, 'fs-row sub', rowHtml(g.sub), i++);
      });
      mk(host, 'fs-row total', rowHtml(total), i++);
    };
    col(s.querySelector('.fs-a'), Bal.assets, Bal.assetsTotal);
    col(s.querySelector('.fs-p'), Bal.right, Bal.rightTotal);
    // подписи слоёв столбиками по сторонам башен, к слоям — выноски
    const host = s.querySelector('.lcols'), svg = host.querySelector('svg');
    const COLS = [
      ['teq', -1, 'Основные средства', 'net'], ['tinv', -1, 'Запасы: сырьё', 'inv'], ['tcash', -1, 'Денежные средства', 'cash'], ['tins', -1, 'Предоплаченные расходы', 'ins'], ['tsup', -1, 'Запасы: канцтовары', 'sup'],
      ['tCap', 1, 'Уставный капитал', 'cap'], ['tRe', 1, 'Нераспределённая прибыль', 'profit'], ['tAdv', 1, 'Договорное обязательство', 'adv']
    ].map(c => {
      const d = document.createElement('div');
      d.className = 'lc ' + (c[1] < 0 ? 'l' : 'r') + (c[0] === 'tAdv' || c[0] === 'tRe' ? ' neg' : '');
      d.innerHTML = '<small>' + c[2] + '</small><b>' + FILL[c[3]] + '</b>';
      host.appendChild(d);
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'path'); svg.appendChild(ln);
      return { a: c[0], side: c[1], el: d, ln };
    });
    (function place() {
      if (s.classList.contains('is-active')) [-1, 1].forEach(side => {
        const g = COLS.filter(c => c.side === side).map(c => ({ c, q: World.anchor(c.a) })).filter(o => o.q);
        if (!g.length) return;
        g.sort((u, v) => v.q[1] - u.q[1]); // снизу вверх
        const GAP = 62; let y = 1e9;
        g.forEach(o => { y = Math.min(o.q[1], y - GAP); o.y = y; });
        const x = side < 0 ? Math.min(...g.map(o => o.q[0])) - 90 : Math.max(...g.map(o => o.q[0])) + 90;
        g.forEach(o => {
          o.c.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + o.y.toFixed(1) + 'px)';
          const x1 = x - side * 10;
          o.c.ln.setAttribute('d', 'M' + x1.toFixed(1) + ' ' + o.y.toFixed(1) + ' L' + (x1 - side * 18).toFixed(1) + ' ' + o.y.toFixed(1) + ' L' + o.q[0].toFixed(1) + ' ' + o.q[1].toFixed(1));
        });
      });
      requestAnimationFrame(place);
    })();
    s.querySelector('.eq').innerHTML =
      '<span><em>Активы</em>' + fmt(T.totalA) + '</span><i>=</i><span><em>Обязательства</em>' + fmt(T.totalL) + '</span><i>+</i><span><em>Капитал</em>' + fmt(T.equity) + '</span>';
  });

  /* ---------- 09 · состав активов ---------- */
  Deck.build('assets', s => {
    const host = s.querySelector('.al');
    if (!host) return; // на полке подписи стоят у предметов
    const focus = { eq: '1', inv: '2', cash: '2', ins: '3', sup: '3' };
    V.rows.forEach((r, i) => {
      const d = mk(host, 'al-row', '<span class="l">' + r.l + '</span><span class="v">' + fmt(r.v) + '</span><span class="p">' + FIN.pct(r.share) + '</span><span class="bar"><b></b></span>', i);
      d.style.setProperty('--w', (r.share * 100).toFixed(2) + '%');
      if (focus[r.key]) d.dataset.focus = focus[r.key];
    });
    mk(host, 'al-row total', '<span class="l">Итого активы</span><span class="v">' + fmt(T.totalA) + '</span><span class="p">100%</span>', V.rows.length);
  });

  /* ---------- 10 · отчёт о прибыли или убытке ---------- */
  Deck.build('pl', s => {
    const host = s.querySelector('.pl-card');
    mk(host, 'fs-sec', '<span>Показатель</span><span class="cur">USD</span>', 0);
    FIN.plRows.forEach((r, i) => mk(host, 'fs-row' + (r.cls ? ' ' + r.cls : ''), rowHtml(r), i + 1));
  });

  /* ---------- 12 · ОДДС (прямой метод) ---------- */
  Deck.build('cf', s => {
    const CI = FIN.cfIndirect;
    const sec = (host, title, rows, total, i0) => {
      let i = i0;
      mk(host, 'fs-sec', '<span>' + title + '</span><span class="cur">USD</span>', i++);
      rows.forEach(r => mk(host, 'fs-row', '<span class="l">' + r.label + '</span><span class="v">' + fmt(r.v, { plus: true }) + '</span>', i++));
      mk(host, 'fs-row sub', '<span class="l">' + total[0] + '</span><span class="v">' + fmt(total[1], { plus: true }) + '</span>', i++);
      return i;
    };
    const a = s.querySelector('.fs-a'), p = s.querySelector('.fs-p');
    sec(a, 'Операционная деятельность (косвенный метод)', CI.op, ['Чистые денежные потоки от операционной деятельности', C.op], 0);
    let i = sec(p, 'Инвестиционная деятельность', CI.inv, ['Чистые денежные потоки от инвестиционной деятельности', C.inv], 0);
    i = sec(p, 'Финансовая деятельность', CI.fin, ['Чистые денежные потоки от финансовой деятельности', C.fin], i);
    mk(p, 'fs-sec', '<span>Итог</span><span class="cur">USD</span>', i++);
    mk(p, 'fs-row', '<span class="l">Чистое увеличение денежных средств и их эквивалентов</span><span class="v">' + fmt(C.net, { plus: true }) + '</span>', i++);
    mk(p, 'fs-row', '<span class="l">Денежные средства на 1 января 2023 года</span><span class="v">' + fmt(C.open, { dash: true }) + '</span>', i++);
    mk(p, 'fs-row total', '<span class="l">Денежные средства на 31 декабря 2023 года</span><span class="v">' + fmt(C.close) + '</span>', i++);
    const hub = s.querySelector('.lbl.live');
    if (hub) liveTag(hub, () => { const c = ISO.obj.cashNow; return c && { label: c.k >= 2.999 ? 'Остаток на 31.12' : 'Остаток денег', text: fmt(r500(c.v)), key: c.k >= 2.999 }; });
  });

  /* ---------- 11 · точный водопад рядом с конвейером ---------- */
  /* ---------- Приложение: проводки по операциям и полные формы отчётности ---------- */
  const JE_NAME = {
    cash: 'Денежные средства', ar: 'Дебиторская задолженность', supplies: 'Канцтовары', prepIns: 'Предоплаченные расходы',
    prepLegal: 'Аванс юристам', equip: 'Основные средства (оборудование)', accDep: 'Накопленная амортизация', inventory: 'Запасы (сырьё)',
    loan: 'Кредитная линия', ap: 'Кредиторская задолженность', custAdv: 'Договорное обязательство (аванс покупателя)', shareCap: 'Уставный капитал',
    revenue: 'Выручка', cogs: 'Себестоимость продаж', interest: 'Финансовые расходы (проценты)', legal: 'Расходы на юридические услуги',
    insurance: 'Расходы на страхование', dep: 'Амортизация'
  };
  // дебет: рост активов или расходов, уменьшение обязательств, капитала и доходов
  const journal = FIN.TX.map(t => {
    const dr = [], cr = [];
    for (const k in t.e) {
      const v = t.e[k], isA = FIN.ACC[k][0] === 'A';
      ((isA ? v > 0 : v < 0) ? dr : cr).push({ a: JE_NAME[k], v: Math.abs(v) });
    }
    return { n: t.n, date: t.date, text: t.text, dr, cr };
  });
  journal.forEach(j => FIN.checks.push({ name: 'Проводка ' + j.n + ': дебет = кредит', ok: j.dr.reduce((a, x) => a + x.v, 0) === j.cr.reduce((a, x) => a + x.v, 0) }));
  FIN.ok = FIN.checks.every(c => c.ok);
  Deck.build('appx', s => {
    const kind = s.dataset.kind;
    if (kind === 'je') {
      const [a, b] = s.dataset.range.split('-').map(Number), host = s.querySelector('.je');
      host.innerHTML = '<div class="je-row je-h"><span>№</span><span>Дата</span><span>Операция</span><span>Дебет</span><span>Кредит</span></div>' +
        journal.filter(j => j.n >= a && j.n <= b).map(j => {
          const side = L => L.map(x => '<span class="je-l"><i>' + x.a + '</i><b>' + fmt(x.v) + '</b></span>').join('');
          return '<div class="je-row"><span class="n">' + j.n + '</span><span class="dt">' + j.date + '</span><span class="tx">' + j.text + '</span><span class="dr">' + side(j.dr) + '</span><span class="cr">' + side(j.cr) + '</span></div>';
        }).join('');
      return;
    }
    const src = { bal: ['.s-balance .fs-a', '.s-balance .fs-p'], pl: ['.s-pl .pl-card'], cf: ['.s-cf .fs-a', '.s-cf .fs-p'] }[kind];
    if (!src) return;
    const cols = s.querySelectorAll('.fs-col');
    src.forEach((q, i) => { const from = document.querySelector(q); if (from && cols[i]) cols[i].innerHTML = from.innerHTML; });
  });

  Deck.build('wf2d', s => {
    const host = s.querySelector('.wf2d'), items = FIN.wfProfit, max = P.revenue;
    const W = 560, H = 210, bw = 58, gap = (W - bw * items.length) / (items.length - 1);
    const y = v => H - v / max * H;
    let cum = 0, svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 34) + '" aria-hidden="true">';
    items.forEach((it, i) => {
      const x = i * (bw + gap);
      let a, b;
      if (it.k === 'start') { a = 0; b = it.v; cum = it.v; } else if (it.k === 'end') { a = 0; b = cum; } else { a = cum + it.v; b = cum; cum += it.v; }
      const cls = it.k === 'end' ? 'e' : it.k === 'start' ? 's' : 'n';
      const step = it.k === 'start' ? 0 : it.k === 'end' ? 3 : i === 1 ? 1 : 2;
      svg += '<rect class="' + cls + '" data-s="' + step + '" x="' + x.toFixed(1) + '" y="' + y(b).toFixed(1) + '" width="' + bw + '" height="' + Math.max(1.5, y(a) - y(b)).toFixed(1) + '"/>';
      svg += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H + 22) + '">' + ['Выр.', 'Себест.', 'Юр.', 'Страх.', 'Аморт.', 'Проц.', 'Приб.'][i] + '</text>';
    });
    host.innerHTML = svg + '<line x1="0" y1="' + H + '" x2="' + W + '" y2="' + H + '"/></svg><p>От выручки к чистой прибыли, $: ' + fmt(P.revenue) + ' → ' + fmt(P.net) + '</p>';
    // живой ярлык блока: сумма убывает на каждых воротах, «чистая прибыль» — только на выходе
    const live = s.querySelector('.lbl.live'), lb = live.querySelector('small'), lv = live.querySelector('b');
    let last = '';
    (function upd() {
      const c = ISO.obj.convNow;
      if (c) {
        const st = c.pos < 0.5 ? 0 : c.pos >= 5.5 ? 2 : 1;
        const key = st + '|' + Math.round(c.v);
        if (key !== last) {
          last = key;
          lb.textContent = ['Выручка', 'Осталось', 'Чистая прибыль'][st];
          lv.textContent = fmt(Math.round(c.v / 500) * 500);
          live.classList.toggle('side-l', st === 0);
          live.dataset.a = st === 0 ? 'cBlock' : 'cBlockR';
          live.classList.toggle('key', st === 2);
        }
      }
      requestAnimationFrame(upd);
    })();
  });

  /* ---------- 13 · точный мост от прибыли к операционному потоку ---------- */
  Deck.build('wfb', s => {
    const host = s.querySelector('.wfb'), BR = ISO.obj.bridgeVals;
    const items = [{ k: 's', a: 0, b: BR.v[0] }].concat(BR.d.map((d, i) => ({ k: d > 0 ? 'p' : 'n', a: BR.v[i], b: BR.v[i + 1] }))).concat([{ k: 'e', a: 0, b: BR.v[4] }]);
    const all = items.flatMap(it => [it.a, it.b]), mx = Math.max(...all), mn = Math.min(...all);
    const W = 560, H = 200, bw = 58, gap = (W - bw * items.length) / (items.length - 1), y = v => (mx - v) / (mx - mn) * H;
    let svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 34) + '" aria-hidden="true">';
    items.forEach((it, i) => {
      const x = i * (bw + gap), top = y(Math.max(it.a, it.b)), bot = y(Math.min(it.a, it.b));
      const cls = it.k === 's' ? '' : it.k;
      svg += '<rect class="' + cls + '" data-s="' + Math.min(i, 4) + '" x="' + x.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw + '" height="' + Math.max(1.5, bot - top).toFixed(1) + '"/>';
      svg += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H + 22) + '">' + ['ЧП', 'Аморт.', 'Сырьё', 'Аванс', 'Страх.', 'Поток'][i] + '</text>';
    });
    host.innerHTML = svg + '<line x1="0" y1="' + y(0).toFixed(1) + '" x2="' + W + '" y2="' + y(0).toFixed(1) + '"/></svg><p>Точная сверка, $: ' + fmt(P.net, { plus: true }) + ' → ' + fmt(C.op) + '</p>';
    const tag = s.querySelector('.lbl.live');
    liveTag(tag, () => { const c = ISO.obj.bridgeNow; return c && { label: c.pos < 0.5 ? 'Чистая прибыль' : c.pos > 3.999 ? 'Операционный поток' : 'После поправок', text: fmt(r500(c.v), { plus: true }), key: c.pos > 3.999 }; });
  });

  document.addEventListener('DOMContentLoaded', () => { fillAll(document); Deck.start(); });
})();
