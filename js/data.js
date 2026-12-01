/* =====================================================================
   Active Surfaces · финансовые данные
   Все таблицы презентации строятся из ОДНОГО источника — 15 операций.
   Итоги не вводятся вручную, а вычисляются; ниже — автоматические
   проверки равенств. Если хоть одна не сходится, на экране появится
   красное предупреждение.
   ===================================================================== */
(function (global) {
  'use strict';

  /* Счета: A — активы, L — обязательства, E — капитал (вкл. доходы/расходы) */
  const ACC = {
    cash:      ['A', 'Денежные средства'],
    ar:        ['A', 'Дебиторская задолженность'],
    supplies:  ['A', 'Канцтовары'],
    prepIns:   ['A', 'Предоплаченные расходы'],
    prepLegal: ['A', 'Аванс юристам'],
    equip:     ['A', 'Оборудование'],
    accDep:    ['A', 'Накопленная амортизация'],
    inventory: ['A', 'Запасы сырья'],
    loan:      ['L', 'Кредитная линия'],
    ap:        ['L', 'Кредиторская задолженность'],
    custAdv:   ['L', 'Авансы покупателей'],
    shareCap:  ['E', 'Уставный капитал'],
    revenue:   ['E', 'Выручка'],
    cogs:      ['E', 'Производственные затраты'],
    interest:  ['E', 'Процентные расходы'],
    legal:     ['E', 'Юридические услуги'],
    insurance: ['E', 'Страхование'],
    dep:       ['E', 'Амортизация']
  };

  /* cf: [вид деятельности, статья ОДДС (прямой метод), сумма] */
  const TX = [
    { n: 1,  date: '02.01', text: 'Выпуск 500 000 обыкновенных акций по $2',                         e: { cash: 1000000, shareCap: 1000000 },                 cf: [['fin', 'Поступления от выпуска обыкновенных акций', 1000000]], key: 1 },
    { n: 2,  date: '02.01', text: 'Оплата страховки за 2 года',                       e: { cash: -24000, prepIns: 24000 },                     cf: [['op', 'Оплата страхования', -24000]] },
    { n: 3,  date: '17.01', text: 'Получение $400 000 по возобновляемой кредитной линии',         e: { cash: 400000, loan: 400000 },                       cf: [['fin', 'Поступления по кредитной линии', 400000]], key: 1 },
    { n: 4,  date: '20.01', text: 'Покупка канцелярских принадлежностей в кредит', note: 'остаются в активах: данных об использовании нет',         e: { supplies: 2000, ap: 2000 },                         cf: [] },
    { n: 5,  date: '19.02', text: 'Оплата канцелярских принадлежностей',                     e: { cash: -2000, ap: -2000 },                           cf: [['op', 'Покупка офисных принадлежностей', -2000]] },
    { n: 6,  date: '03.03', text: 'Приобретение производственного оборудования за наличные',             e: { cash: -650000, equip: 650000 },                     cf: [['inv', 'Приобретение производственного оборудования', -650000]], key: 1 },
    { n: 7,  date: '31.03', text: 'Аванс за юридические услуги',                                       e: { cash: -25000, prepIns: 25000 },                   cf: [['op', 'Аванс юристам', -25000]] },
    { n: 8,  date: '11.05', text: 'Пилотный проект: признана выручка $500 000; производственные затраты оплачены наличными $350 000', note: 'прибыль: 500 000 − 350 000 = 150 000',   e: { ar: 500000, revenue: 500000, cash: -350000, cogs: -350000 }, cf: [['op', 'Производственные затраты', -350000]], key: 1 },
    { n: 9,  date: '17.06', text: 'Получена оплата за пилотный проект (через 37 дней)',                  e: { cash: 500000, ar: -500000 },                        cf: [['op', 'Получение оплаты от клиента', 500000]] },
    { n: 10, date: '17.07', text: 'Погашение кредита $400 000 и процентов $20 000', note: 'проценты за 6 месяцев: 400 000 × 10% × 6/12 = 20 000',      e: { cash: -420000, loan: -400000, interest: -20000 },   cf: [['fin', 'Погашение основной суммы кредита', -400000], ['op', 'Уплата процентов', -20000]], key: 1 },
    { n: 11, date: '12.10', text: 'Получен аванс 20% по заказу на $1 000 000', note: 'обязательство до поставки в 2024 году',                   e: { cash: 200000, custAdv: 200000 },                    cf: [['op', 'Получение аванса клиента', 200000]], key: 1 },
    { n: 12, date: '27.11', text: 'Покупка сырья для заказа за наличные',                            e: { cash: -325000, inventory: 325000 },                 cf: [['op', 'Покупка сырья', -325000]], key: 1 },
    { n: 13, date: '31.12', text: 'Юридические услуги завершены; возвращён остаток аванса $1 500', note: 'юридические расходы: 25 000 − 1 500 возврата = 23 500',    e: { cash: 1500, prepIns: -25000, legal: -23500 },     cf: [['op', 'Возврат остатка аванса юристами', 1500]] },
    { n: 14, date: '31.12', text: 'Признаны расходы по страховке за один год', note: 'страховой расход за год: 24 000 / 2 = 12 000',                        e: { prepIns: -12000, insurance: -12000 },               cf: [] },
    { n: 15, date: '31.12', text: 'Начислена амортизация оборудования за год',                     e: { accDep: -65000, dep: -65000 },                      cf: [], key: 1 }
  ];

  /* ---------- Расчёт ---------- */
  const bal = {};
  Object.keys(ACC).forEach(k => (bal[k] = 0));
  const checks = [];
  const chk = (name, ok, info) => checks.push({ name, ok: !!ok, info: info || '' });

  TX.forEach(t => {
    let a = 0, l = 0, e = 0;
    for (const k in t.e) {
      if (!ACC[k]) throw new Error('Неизвестный счёт ' + k);
      bal[k] += t.e[k];
      const type = ACC[k][0];
      if (type === 'A') a += t.e[k]; else if (type === 'L') l += t.e[k]; else e += t.e[k];
    }
    t.dA = a; t.dL = l; t.dE = e;
    chk('Операция ' + t.n + ': ΔА = ΔО + ΔК', a === l + e, a + ' vs ' + (l + e));
    const cfSum = t.cf.reduce((s, c) => s + c[2], 0);
    chk('Операция ' + t.n + ': денежные потоки = Δ денежных средств', cfSum === (t.e.cash || 0));
  });

  const sumType = ty => Object.keys(ACC).filter(k => ACC[k][0] === ty).reduce((s, k) => s + bal[k], 0);

  const pl = {
    revenue: bal.revenue, cogs: bal.cogs, legal: bal.legal, insurance: bal.insurance, dep: bal.dep, interest: bal.interest
  };
  pl.gross = pl.revenue + pl.cogs;
  pl.operating = pl.gross + pl.legal + pl.insurance + pl.dep;
  pl.pbt = pl.operating + pl.interest;
  pl.tax = 0;
  pl.net = pl.pbt - pl.tax;
  pl.margin = pl.net / pl.revenue;

  const retained = bal.revenue + bal.cogs + bal.interest + bal.legal + bal.insurance + bal.dep;
  const ppeNet = bal.equip + bal.accDep;
  const nonCurrent = ppeNet;
  const current = bal.inventory + bal.prepIns + bal.supplies + bal.ar + bal.cash;
  const totalA = sumType('A');
  const totalL = sumType('L');
  const equity = bal.shareCap + retained;

  /* ОДДС, прямой метод — порядок строк как в форме */
  const cfGroups = { op: [], inv: [], fin: [] };
  TX.forEach(t => t.cf.forEach(c => cfGroups[c[0]].push({ n: t.n, label: c[1], v: c[2] })));
  const opOrder = ['Получение оплаты от клиента', 'Получение аванса клиента', 'Возврат остатка аванса юристами', 'Оплата страхования', 'Покупка офисных принадлежностей', 'Аванс юристам', 'Производственные затраты', 'Покупка сырья', 'Уплата процентов'];
  cfGroups.op.sort((a, b) => opOrder.indexOf(a.label) - opOrder.indexOf(b.label));
  const cfSum = g => cfGroups[g].reduce((s, r) => s + r.v, 0);
  const cf = { op: cfSum('op'), inv: cfSum('inv'), fin: cfSum('fin'), rows: cfGroups, open: 0 };
  cf.net = cf.op + cf.inv + cf.fin;
  cf.close = cf.open + cf.net;

  /* Остаток денежных средств по датам (для анализа ликвидности) */
  let run = 0;
  const cashPath = TX.filter(t => t.e.cash).map(t => ({ n: t.n, date: t.date, delta: t.e.cash, cash: (run += t.e.cash) }));

  /* ---------- Проверки ---------- */
  chk('Активы = Обязательства + Капитал', totalA === totalL + equity, totalA + ' / ' + (totalL + equity));
  chk('Нераспределённая прибыль = Чистая прибыль', retained === pl.net);
  chk('ОДДС: остаток на конец = денежные средства в балансе', cf.close === bal.cash);
  chk('Внеоборотные + оборотные = итого активы', nonCurrent + current === totalA);
  chk('Дебиторская задолженность погашена', bal.ar === 0);
  chk('Кредит погашен', bal.loan === 0 && bal.ap === 0);
  chk('Предоплаченные расходы на конец года = 12 000 (страховка)', bal.prepIns === 12000);
  // контрольные значения (ТЗ и Excel «Задание 1–3»)
  const expect = { cash: 305500, totalA: 1229500, totalL: 200000, equity: 1029500, net: 29500, cfop: -44500, cfinv: -650000, cffin: 1000000 };
  chk('Контроль: денежные средства 305 500', bal.cash === expect.cash);
  chk('Контроль: итого активы 1 229 500', totalA === expect.totalA);
  chk('Контроль: обязательства 200 000', totalL === expect.totalL);
  chk('Контроль: капитал 1 029 500', equity === expect.equity);
  chk('Контроль: чистая прибыль 29 500', pl.net === expect.net);
  chk('Контроль: ОДДС операционный −44 500', cf.op === expect.cfop);
  chk('Контроль: ОДДС инвестиционный −650 000', cf.inv === expect.cfinv);
  chk('Контроль: ОДДС финансовый +1 000 000', cf.fin === expect.cffin);

  /* ---------- Формы для слайдов ---------- */
  /* Баланс — структура строк по мастер-промпту (активы слева, О+К справа) */
  const balance = {
    assets: [
      { h: 'Внеоборотные активы', rows: [
        { l: 'Основные средства', note: 'оборудование 650 000 − амортизация 65 000', v: ppeNet }
      ], sub: { l: 'Итого внеоборотные активы', v: nonCurrent } },
      { h: 'Оборотные активы', rows: [
        { l: 'Запасы', note: 'сырьё 325 000 + канцтовары 2 000', v: bal.inventory + bal.supplies },
        { l: 'Торговая и прочая дебиторская задолженность', note: 'задолженность за пилотный проект погашена', v: bal.ar },
        { l: 'Предоплаченные расходы', note: 'остаток предоплаченной страховки', v: bal.prepIns },
        { l: 'Денежные средства и их эквиваленты', v: bal.cash }
      ], sub: { l: 'Итого оборотные активы', v: current } }
    ],
    assetsTotal: { l: 'Итого активы', v: totalA },
    right: [
      { h: 'Капитал', rows: [
        { l: 'Уставный капитал', note: '500 000 акций × $2', v: bal.shareCap },
        { l: 'Нераспределённая прибыль', note: 'прибыль за 2023 год', v: retained }
      ], sub: { l: 'Итого капитал', v: equity } },
      { h: 'Обязательства', rows: [
        { l: 'Долгосрочные обязательства', note: 'на отчётную дату отсутствуют', v: 0 },
        { l: 'Договорное обязательство', note: 'аванс покупателя 20%, поставка в следующем году', v: bal.custAdv },
        { l: 'Торговая и прочая кредиторская задолженность', note: 'задолженность за канцтовары погашена', v: bal.ap },
        { l: 'Заёмные средства', note: 'кредитная линия погашена в июле', v: bal.loan }
      ], sub: { l: 'Итого обязательства', v: totalL } }
    ],
    rightTotal: { l: 'Итого капитал и обязательства', v: totalL + equity }
  };

  /* Состав активов для слайда-анализа (остаточная стоимость оборудования) */
  const assetsView = {
    ppeNet, accDep: bal.accDep, equip: bal.equip, inventory: bal.inventory, cash: bal.cash, prepIns: bal.prepIns, supplies: bal.supplies,
    rows: [
      { key: 'eq', l: 'Основные средства', v: ppeNet },
      { key: 'inv', l: 'Сырьё', v: bal.inventory },
      { key: 'cash', l: 'Денежные средства', v: bal.cash },
      { key: 'ins', l: 'Предоплаченные расходы', v: bal.prepIns },
      { key: 'sup', l: 'Канцтовары', v: bal.supplies }
    ]
  };
  assetsView.rows.forEach(r => (r.share = r.v / totalA));
  assetsView.nonCashShare = (totalA - bal.cash) / totalA;
  chk('Состав активов = итого активы', assetsView.rows.reduce((s, r) => s + r.v, 0) === totalA);

  /* Форматирование: «1 229 500», «−65 000», «+305 500» */
  function fmt(v, opt) {
    opt = opt || {};
    if (v === 0 && opt.dash) return '-';
    const s = Math.abs(Math.round(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const sign = v < 0 ? '−' : (opt.plus && v > 0 ? '+' : '');
    return (opt.usd ? sign + '$' + s : sign + s);
  }

  /* ---------- Операции в уравнении баланса (для таблицы) ---------- */
  const SHORT = {
    cash: 'Денежные средства', ar: 'Дебиторская задолженность', supplies: 'Канцтовары', prepIns: 'Предоплаченные расходы',
    prepLegal: 'Аванс юристам', equip: 'Оборудование', accDep: 'Накопленная амортизация', inventory: 'Сырьё',
    loan: 'Кредит', ap: 'Кредиторская задолженность', custAdv: 'Авансы покупателей', shareCap: 'Уставный капитал',
    revenue: 'Выручка', cogs: 'Расходы: производство', interest: 'Расходы: проценты', legal: 'Расходы: юруслуги',
    insurance: 'Расходы: страхование', dep: 'Расходы: амортизация'
  };
  const opsRows = TX.map(t => {
    const r = { n: t.n, date: t.date, text: t.text, note: t.note, key: !!t.key, A: [], L: [], E: [] };
    let re = 0, hasRe = false;
    for (const k in t.e) {
      if (ACC[k][0] === 'E' && k !== 'shareCap') { re += t.e[k]; hasRe = true; continue; }
      r[ACC[k][0]].push({ l: SHORT[k], v: t.e[k], acc: k });
    }
    if (hasRe) r.E.push({ l: 'Нераспределённая прибыль', v: re, acc: 'retained' });
    return r;
  });
  const opsTotals = { A: TX.reduce((s, t) => s + t.dA, 0), L: TX.reduce((s, t) => s + t.dL, 0), E: TX.reduce((s, t) => s + t.dE, 0) };
  chk('Сумма ΔА по операциям = итого активы', opsTotals.A === totalA);
  chk('Сумма ΔО + ΔК = итого обязательства и капитал', opsTotals.L + opsTotals.E === totalL + equity);

  /* ---------- Отчёт о прибыли или убытке (строки по мастер-промпту) ---------- */
  const plRows = [
    { l: 'Выручка', v: pl.revenue, note: 'операция 8: проект выполнен, покупателю выставлен счёт' },
    { l: 'Себестоимость продаж', v: pl.cogs, note: 'операция 8: производственные затраты' },
    { l: 'Валовая прибыль', v: pl.gross, cls: 'sub' },
    { l: 'Расходы на юридические услуги', v: pl.legal, note: 'операции 7 и 13: 25 000 − 1 500 возврата' },
    { l: 'Расходы на страхование', v: pl.insurance, note: 'операция 14: половина двухлетнего полиса' },
    { l: 'Амортизация', v: pl.dep, note: 'операция 15' },
    { l: 'Операционная прибыль', v: pl.operating, cls: 'sub' },
    { l: 'Финансовые расходы (проценты)', v: pl.interest, note: 'операция 10: 400 000 × 10% × 6/12' },
    { l: 'Прибыль до налогообложения', v: pl.pbt, cls: 'sub' },
    { l: 'Налог на прибыль', v: pl.tax, note: 'по условию задания не учитывается' },
    { l: 'Прибыль за период', v: pl.net, cls: 'total' }
  ];
  chk('Отчёт о прибыли: строки без итогов = прибыль за период', plRows.filter(r => !r.cls).reduce((s, r) => s + r.v, 0) === pl.net);
  chk('Контроль: валовая 150 000, операционная 49 500', pl.gross === 150000 && pl.operating === 49500);

  /* ---------- Мосты (водопады) ---------- */
  const wfProfit = [
    { k: 'start', l: 'Выручка', v: pl.revenue },
    { k: 'neg', l: 'Себестоимость продаж', v: pl.cogs },
    { k: 'neg', l: 'Юридические услуги', v: pl.legal },
    { k: 'neg', l: 'Страхование', v: pl.insurance },
    { k: 'neg', l: 'Амортизация', v: pl.dep },
    { k: 'neg', l: 'Проценты', v: pl.interest },
    { k: 'end', l: 'Прибыль за период', v: pl.net }
  ];
  /* от чистой прибыли к операционному денежному потоку (косвенный метод, порядок как в файле) */
  const wfBridge = [
    { k: 'start', l: 'Чистая прибыль за период', v: pl.net },
    { k: 'pos', l: 'Амортизация основных средств', v: -bal.dep },
    { k: 'neg', l: 'Увеличение предоплаченных расходов (страхование)', v: -bal.prepIns },
    { k: 'neg', l: 'Увеличение запасов (сырьё)', v: -bal.inventory },
    { k: 'neg', l: 'Увеличение прочих оборотных активов (канцтовары)', v: -bal.supplies },
    { k: 'pos', l: 'Увеличение договорных обязательств (аванс покупателя)', v: bal.custAdv },
    { k: 'end', l: 'Чистые денежные потоки от операционной деятельности', v: 0 }
  ];
  wfBridge[wfBridge.length - 1].v = wfBridge.slice(0, -1).reduce((s, r) => s + r.v, 0);
  chk('Сверка: прибыль → операционный денежный поток', wfBridge[wfBridge.length - 1].v === cf.op);

  const cfIndirect = {
    op: wfBridge.slice(0, -1).map(r => ({ label: r.l, v: r.v })),
    inv: cfGroups.inv.map(r => ({ label: r.label, v: r.v })),
    fin: cfGroups.fin.map(r => ({ label: r.label, v: r.v }))
  };
  chk('ОДДС косвенный: операционный поток = прямому', cfIndirect.op.reduce((a, r) => a + r.v, 0) === cf.op);

  /* ---------- Финансовые коэффициенты (по остаткам на 31.12.2023: компания начала год с нуля) ---------- */
  const rnd = (x, d) => Math.round(x * Math.pow(10, d) + 1e-9) / Math.pow(10, d);
  const dec = (x, d) => rnd(x, d).toFixed(d).replace('.', ',');
  const pc = (x, d) => dec(x * 100, d) + '%';
  const curL = totalL; // все обязательства на конец года краткосрочные (аванс покупателя)
  const R = {
    ca: current, cl: curL, quickNum: bal.cash + bal.ar, cash: bal.cash, ar: bal.ar,
    current: current / curL, quick: (bal.cash + bal.ar) / curL, abs: bal.cash / curL, wc: current - curL,
    autonomy: equity / totalA, de: totalL / equity, debtShare: totalL / totalA, cover: pl.operating / -pl.interest,
    margin: pl.net / pl.revenue, turnover: pl.revenue / totalA, lev: totalA / equity, roa: pl.net / totalA, roe: pl.net / equity
  };
  R.order = 1000000; // заказ из операции 11: аванс 20% = 200 000
  chk('Заказ 1 000 000: аванс покупателя составляет 20%', bal.custAdv === R.order * 0.2 && /1 000 000/.test(TX[10].text));
  R.txt = {
    current: dec(R.current, 2), quick: dec(R.quick, 2), abs: dec(R.abs, 2), autonomy: dec(R.autonomy, 2), autonomyP: pc(R.autonomy, 1),
    de: dec(R.de, 2), debtP: pc(R.debtShare, 1), cover: dec(R.cover, 2),
    margin: pc(R.margin, 1), turnover: dec(R.turnover, 2), lev: dec(R.lev, 2), roa: pc(R.roa, 1), roe: pc(R.roe, 1)
  };
  chk('Коэффициенты: текущая ликвидность 3,22, быстрая 1,53', R.txt.current === '3,22' && R.txt.quick === '1,53');
  chk('DuPont: маржа × оборачиваемость × рычаг = ROE', Math.abs(R.margin * R.turnover * R.lev - R.roe) < 1e-12);
  chk('DuPont: маржа × оборачиваемость = ROA', Math.abs(R.margin * R.turnover - R.roa) < 1e-12);

  function pct(x, digits) { return (x * 100).toFixed(digits == null ? 1 : digits).replace('.', ',') + '%'; }

  global.FIN = { ratios: R, ACC, TX, bal, pl, cf, cfIndirect, cashPath, balance, assetsView, pct, opsRows, opsTotals, plRows, wfProfit, wfBridge, totals: { totalA, totalL, equity, retained, nonCurrent, current, ppeNet }, checks, fmt, ok: checks.every(c => c.ok) };
})(window);
