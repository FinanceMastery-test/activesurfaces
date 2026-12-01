/* =====================================================================
   Active Surfaces · движок презентации
   →/↓/PageDown/пробел/клик — дальше · ←/↑/PageUp — назад (кликер)
   F — полный экран · T — шрифтовая пара · Home/End
   Каждый слайд и шаг привязан к ракурсу единого мира (data-shots).
   Переход текста согласован с движением камеры (data-trans).
   ===================================================================== */
(function (global) {
  'use strict';
  const builders = {};
  const FONTS = [
    { name: 'Unbounded + Inter', head: "'Unbounded'", body: "'Inter'", track: '-0.025em', scale: 0.84 },
    { name: 'Manrope + Inter', head: "'Manrope'", body: "'Inter'", track: '-0.035em', scale: 1 },
    { name: 'Geologica + Inter', head: "'Geologica'", body: "'Inter'", track: '-0.03em', scale: 1 },
    { name: 'Onest + Onest', head: "'Onest'", body: "'Onest'", track: '-0.035em', scale: 1 }
  ];
  /* Переходы текста: in — откуда входит новый слайд, out — куда уходит старый */
  const TRANS = {
    fade:  { in: () => 'none', out: () => 'none', delay: 0.35 },
    pan:   { in: d => 'translateX(' + 160 * d + 'px)', out: d => 'translateX(' + -160 * d + 'px)', delay: 0.4 },
    dive:  { in: d => (d > 0 ? 'scale(0.9)' : 'scale(1.25)'), out: d => (d > 0 ? 'scale(1.3)' : 'scale(0.9)'), delay: 1.3 },
    lift:  { in: d => 'translateY(' + 120 * d + 'px)', out: d => 'translateY(' + -120 * d + 'px)', delay: 0.5 },
    match: { in: () => 'none', out: () => 'none', delay: 0 }
  };

  const Deck = { build(name, fn) { builders[name] = fn; }, start };

  function start() {
    const deck = document.getElementById('deck');
    const slides = Array.from(deck.querySelectorAll('.slide'));
    const total = +deck.dataset.total || slides.length;
    const reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cur = -1, step = 0;

    World.init(deck.querySelector('svg.world'), { reduce });

    const prog = deck.querySelector('.prog');
    for (let i = 1; i <= total; i++) prog.appendChild(document.createElement('i'));
    const numEl = deck.querySelector('.num'), secEl = deck.querySelector('.sec'), noteEl = deck.querySelector('.foot-note');

    slides.forEach(s => {
      let m = +(s.dataset.steps || 0);
      s.querySelectorAll('[data-step],[data-only]').forEach(e => String(e.dataset.step || e.dataset.only).split(' ').forEach(v => { if (!isNaN(+v)) m = Math.max(m, +v); }));
      s._shots = (s.dataset.shots || '').split(',').map(x => x.trim()).filter(Boolean);
      m = Math.max(m, s._shots.length - 1);
      s._max = m;
      if (s.dataset.build && builders[s.dataset.build]) builders[s.dataset.build](s);
      s._labels = Array.from(s.querySelectorAll('[data-a]')); // после построителей: они тоже добавляют подписи
    });

    /* ---------- Выноски: автоматический выбор места ----------
       Когда камера остановилась, для каждой выноски перебираются положения
       полки (вправо/влево, короче/длиннее). Берётся первое, где текст не
       лежит на линиях и гранях модели, на другом тексте и не выходит за край.
       Линия-выноска вытягивается до выбранного места.                      */
    const AUTO_SKIP = ['yr', 'side-l', 'side-r', 'side', 'below', 'cap', 'rdcap', 'mon', 'opn', 'badge', 'fcard', 'zero', 'live']; // живые счётчики едут вместе с моделью и видны всегда
    const CANDS = [[24, -24, 0], [56, -56, 0], [-24, -24, 1], [-56, -56, 1], [140, -30, 0], [-140, -30, 1], [30, -120, 0], [-30, -120, 1], [96, -96, 0], [-96, -96, 1], [200, -60, 0], [-200, -60, 1], [60, -170, 0], [-60, -170, 1], [56, 56, 0], [-56, 56, 1]];
    const effOp = e => { let o = 1; for (let n = e; n && n.nodeType === 1 && n !== deck; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return 0; o *= +cs.opacity; } return o; };
    function autoPlace(s) {
      if (!s || !s.classList.contains('is-active')) return;
      const svg = deck.querySelector('svg.world'), dr = deck.getBoundingClientRect(), kz = dr.width / 1920;
      const toDeck = r => ({ x0: (r.left - dr.left) / kz, y0: (r.top - dr.top) / kz, x1: (r.right - dr.left) / kz, y1: (r.bottom - dr.top) / kz });
      // геометрия модели (в координатах слайда 1920×1080)
      const geo = [];
      svg.querySelectorAll('path,polygon,polyline').forEach(p => {
        const op = +(p.getAttribute('opacity') || p.getAttribute('fill-opacity') || 1) * +(getComputedStyle(p).opacity || 1);
        if (op < 0.05) return; // приглушённые объекты тоже видны — текст на них не кладём
        if ((getComputedStyle(p).filter || '').includes('blur')) return;
        let b; try { b = p.getBBox(); } catch (e) { return; }
        if (b.width < 0.5 && b.height < 0.5) return;
        geo.push({ p, x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height });
      });
      // неподвижный текст слайда
      const fixed = [];
      s.querySelectorAll('h1,h2,h3,p,li,.kicker,.lc small,.lc b,.calc .cr,.dp-eq,.eq-row,.da-line,.op-row,.fs-row,.result,.wcap,.cfm,.wf2d,.collapse .cb,.thesis,.eq').forEach(e => {
        if (e.closest('.lbl')) return;
        if (effOp(e) < 0.3) return;
        const r = e.getBoundingClientRect(); if (r.width < 2) return;
        fixed.push(toDeck(r));
      });
      const inter = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
      const pt = new DOMPoint();
      const modelHit = r => {
        const near = geo.filter(g => g.x0 <= r.x1 && g.x1 >= r.x0 && g.y0 <= r.y1 && g.y1 >= r.y0);
        if (!near.length) return 0;
        let hit = 0, n = 0;
        for (let a = 0; a < 12; a++) for (let b = 0; b < 4; b++) {
          n++; pt.x = r.x0 + (a + 0.5) / 12 * (r.x1 - r.x0); pt.y = r.y0 + (b + 0.5) / 4 * (r.y1 - r.y0);
          if (near.some(g => { try { return g.p.isPointInFill(pt) || g.p.isPointInStroke(pt); } catch (e) { return false; } })) hit++;
        }
        return hit / n;
      };
      // подписи, которые ещё видны (например, гаснут с прошлого шага), тоже считаются занятым местом
      s._labels.forEach(l => {
        const cur = (l.dataset.only == null || l.classList.contains('is-cur')) && (l.dataset.step == null || l.classList.contains('is-on'));
        if (cur || effOp(l) < 0.05) return;
        const d = l.firstElementChild; if (!d) return;
        const r = d.getBoundingClientRect(); if (r.width > 2) fixed.push(toDeck(r));
      });
      const placed = [];
      s._labels.forEach(l => {
        if (AUTO_SKIP.some(c => l.classList.contains(c))) return;
        if ((l.dataset.only != null && !l.classList.contains('is-cur')) || (l.dataset.step != null && !l.classList.contains('is-on'))) return;
        const q = World.anchor(l.dataset.a), div = l.firstElementChild;
        if (!q || !div) return;
        const w = div.offsetWidth, h = div.offsetHeight;
        let best = null;
        const prev = l.dataset.cand != null ? +l.dataset.cand : -1;
        // подпись, чей объект уходит за край кадра, остаётся на прежнем месте — уезжает вместе с объектом
        if (prev >= 0 && (q[0] < 140 || q[0] > 1780)) { placed.push(null); return; }
        CANDS.forEach((c, i) => {
          const x = q[0] + c[0], y = q[1] + c[1];
          const r = c[2] ? { x0: x - w, y0: y - h, x1: x, y1: y } : { x0: x, y0: y - h, x1: x + w, y1: y };
          let sc = modelHit(r) * 25 + i * 0.02 + Math.hypot(c[0], c[1]) * 0.002;
          if (prev >= 0 && i !== prev) sc += 1.2; // не прыгать: прежнее место держится, пока оно не стало плохим
          if (r.x0 < 40 || r.x1 > 1880 || r.y0 < 60 || r.y1 > 990) sc += 20;
          const rp = { x0: r.x0 - 10, y0: r.y0 - 10, x1: r.x1 + 10, y1: r.y1 + 10 }; // небольшой зазор до соседнего текста
          fixed.concat(placed.filter(Boolean)).forEach(f => { const a = inter(rp, f); if (a > 20) sc += 5 + a / (w * h) * 10; });
          // линия-выноска не должна пересекать чужой текст
          const others = fixed.concat(placed.filter(Boolean));
          for (let j = 2; j <= 8; j++) {
            const px = q[0] + c[0] * j / 8, py = q[1] + c[1] * j / 8;
            if (others.some(f => px > f.x0 - 4 && px < f.x1 + 4 && py > f.y0 - 4 && py < f.y1 + 4)) { sc += 4; break; }
          }
          if (!best || sc < best.sc) best = { sc, c, r };
        });
        if (!best) return;
        placed.push(best.r);
        const [dx, dy, lft] = best.c;
        l.dataset.cand = CANDS.indexOf(best.c);
        l.classList.add('auto');
        l.classList.toggle('lft', !!lft);
        l.style.setProperty('--dx', dx); l.style.setProperty('--dy', dy);
        l.style.setProperty('--len', Math.hypot(dx, dy).toFixed(1));
        l.style.setProperty('--ang', (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1));
      });
    }
    let placeTimers = [];
    // место выбирается один раз — когда камера остановилась (во время движения подписи не трогаем),
    // и ещё раз чуть позже для подписей, которые проявляются с задержкой
    function schedulePlace(s) {
      placeTimers.forEach(clearTimeout); placeTimers = [];
      // подписи, у которых ещё нет места, не показываем, пока место не выбрано, — чтобы они не «переезжали» на глазах
      s._labels.forEach(l => { if (l.dataset.cand == null && (l.dataset.only != null || l.dataset.step != null) && !AUTO_SKIP.some(c => l.classList.contains(c))) l.classList.add('unplaced'); });
      const t0 = performance.now();
      const wait = () => {
        if (World.settled() || performance.now() - t0 > 7000) {
          autoPlace(s);
          s._labels.forEach(l => { if (l.dataset.cand != null) l.classList.remove('unplaced'); });
          placeTimers.push(setTimeout(() => { autoPlace(s); s._labels.forEach(l => l.classList.remove('unplaced')); }, 900));
        } else placeTimers.push(setTimeout(wait, 150));
      };
      placeTimers.push(setTimeout(wait, 150));
    }

    function applyStep(s, st, dir) {
      s.querySelectorAll('[data-step]').forEach(e => e.classList.toggle('is-on', +e.dataset.step <= st));
      s.querySelectorAll('[data-only]').forEach(e => e.classList.toggle('is-cur', e.dataset.only.split(' ').includes(String(st))));
      s.dataset.cur = st;
      morph(s, st);
      const shot = s._shots[Math.min(st, s._shots.length - 1)];
      if (shot) World.go(shot, dir);
      schedulePlace(s);
    }

    /* «Форма ложится в мир»: HTML-таблица уходит на прямоугольник пола
       3D-пространства (data-morph — имя прямоугольника, data-morph-step —
       шаг, data-morph-shot — ракурс, в котором он окажется). Матрица точная:
       проекция ортогональная, поэтому плоскость пола — аффинное отображение. */
    function morph(s, st) {
      s.querySelectorAll('[data-morph]').forEach(el => {
        const on = st >= +el.dataset.morphStep;
        if (on && !el._morphed) {
          el._morphed = true;
          el.style.animation = 'none'; el.style.transition = 'none'; el.style.transform = ''; el.style.opacity = '1';
          let left = 0, top = 0, n = el;
          while (n && n !== s) { left += n.offsetLeft; top += n.offsetTop; n = n.offsetParent; }
          const m = World.morphMatrix(el.dataset.morph, el.dataset.morphShot, left, top, el.offsetWidth, el.offsetHeight);
          void el.offsetWidth;
          el.style.transformOrigin = '0 0';
          el.style.transition = reduce ? 'none' : 'transform 1.3s cubic-bezier(.65,0,.35,1), opacity .5s linear .95s';
          el.style.transform = m; el.style.opacity = '0';
        } else if (!on && el._morphed) {
          el._morphed = false;
          el.style.transition = 'transform .9s cubic-bezier(.65,0,.35,1), opacity .35s linear';
          el.style.transform = ''; el.style.opacity = '1';
        }
      });
    }
    function unmorph(s) {
      s.querySelectorAll('[data-morph]').forEach(el => { el._morphed = false; ['animation', 'transition', 'transform', 'opacity', 'transformOrigin'].forEach(p => (el.style[p] = '')); });
    }

    function go(i, st, initial) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      const s = slides[i];
      st = Math.max(0, Math.min(s._max, st || 0));
      const dir = i > cur || (i === cur && st >= step) ? 1 : -1;
      const entered = i !== cur;
      if (i !== cur) {
        const old = slides[cur];
        const type = (dir > 0 ? s.dataset.trans : old && old.dataset.trans) || 'fade';
        const T = TRANS[type] || TRANS.fade;
        s.style.setProperty('--from', T.in(dir));
        s.style.setProperty('--in-delay', (initial ? 0 : T.delay) + 's');
        if (old) { old.style.setProperty('--from', T.out(dir)); old.classList.remove('is-active'); old.classList.add('was-active'); setTimeout(() => { old.classList.remove('was-active'); if (!old.classList.contains('is-active')) unmorph(old); }, 1400); }
        if (initial) { s.style.transition = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => { s.style.transition = ''; })); }
        void s.offsetWidth;
        s.classList.add('is-active');
        deck.dataset.slide = s.dataset.num;
        cur = i;
        const raw = s.dataset.num, n = isNaN(+raw) ? total + 1 : +raw || i + 1;
        numEl.textContent = isNaN(+raw) ? 'Приложение ' + raw : String(n).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
        Array.from(prog.children).forEach((b, k) => { b.className = k + 1 < n ? 'on' : k + 1 === n ? 'cur' : ''; });
        if (secEl) secEl.textContent = s.dataset.section || '';
        noteEl.textContent = s.dataset.note || '';
        deck.classList.toggle('no-chrome', s.dataset.chrome === 'off');
        try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) { /* file:// */ }
      }
      step = st;
      if (initial && s._shots[0]) World[s.dataset.intro ? 'intro' : 'jump'](s._shots[Math.min(st, s._shots.length - 1)]);
      else if (entered && dir > 0 && st === 0 && s.dataset.intro && s._shots[0]) World.intro(s._shots[0]);
      applyStep(s, st, dir);
    }
    // приложение открывается только через содержание: из основной части «дальше» туда не ведёт
    const isAppx = s => s && s.dataset.appx != null;
    const lastMain = () => { let k = slides.length - 1; while (k > 0 && isAppx(slides[k])) k--; return k; };
    function next() { const s = slides[cur]; if (step < s._max) go(cur, step + 1); else if (cur < slides.length - 1 && (isAppx(s) || !isAppx(slides[cur + 1]))) go(cur + 1, 0); }
    function prev() { if (step > 0) go(cur, step - 1); else if (cur > 0) go(cur - 1, slides[cur - 1]._max); }

    function fit() {
      const k = Math.min(global.innerWidth / 1920, global.innerHeight / 1080);
      deck.style.transform = 'translate(-50%,-50%) scale(' + k + ')';
    }
    global.addEventListener('resize', () => { fit(); const a = slides[cur]; if (a) schedulePlace(a); }); fit();

    function toast(msg) { const t = deck.querySelector('.toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1600); }
    let fontIdx = 0;
    function setFont(i) {
      const f = FONTS[i], r = document.documentElement.style;
      r.setProperty('--f-head', f.head); r.setProperty('--f-body', f.body);
      r.setProperty('--head-track', f.track); r.setProperty('--head-scale', f.scale);
      try { localStorage.setItem('as-font3', i); } catch (e) { /* ignore */ }
    }
    try { const sv = +localStorage.getItem('as-font3'); if (sv > 0 && sv < FONTS.length) { fontIdx = sv; setFont(sv); } } catch (e) { /* ignore */ }
    function fullscreen() {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      else document.exitFullscreen && document.exitFullscreen();
    }

    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
      else if (k === 'Home') go(0, 0);
      else if (k === 'End') go(lastMain(), 0);
      else if ('fFаА'.includes(k)) fullscreen();
      else if ('tTеЕ'.includes(k)) { fontIdx = (fontIdx + 1) % FONTS.length; setFont(fontIdx); toast('Шрифты: ' + FONTS[fontIdx].name); }
    });
    /* Содержание: незаметная кнопка в углу или клавиша C — переход к любому слайду */
    const toc = deck.querySelector('.toc'), tocBtn = deck.querySelector('.toc-btn');
    if (toc) {
      const ol = toc.querySelector('ol');
      slides.forEach((s, i) => {
        const h = s.querySelector('.h-giant, h1, h2');
        let t = s.dataset.toc || (i === 0 ? 'Титульный слайд' : (h ? h.textContent.replace(/\s+/g, ' ').trim() : ''));
        const twin = slides.filter(x => x.dataset.num === s.dataset.num);
        if (twin.length > 1) t += ' · часть ' + (twin.indexOf(s) + 1);
        const li = document.createElement('li');
        li.innerHTML = '<button type="button"><span>' + String(s.dataset.num).padStart(2, '0') + '</span>' + t + '</button>';
        li.querySelector('button').addEventListener('click', ev => { ev.stopPropagation(); closeToc(); go(i, 0); });
        ol.appendChild(li);
      });
      toc.addEventListener('click', e => { e.stopPropagation(); if (e.target === toc) closeToc(); });
      tocBtn.addEventListener('click', e => { e.stopPropagation(); toggleToc(); });
    }
    function markToc() { if (toc) Array.from(toc.querySelectorAll('li')).forEach((li, k) => li.classList.toggle('cur', k === cur)); }
    function toggleToc() { if (!toc) return; markToc(); toc.classList.toggle('open'); }
    function closeToc() { if (toc) toc.classList.remove('open'); }
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ('cCсС'.includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); toggleToc(); }
      else if (e.key === 'Escape') closeToc();
      else if (toc && toc.classList.contains('open')) { e.preventDefault(); e.stopImmediatePropagation(); closeToc(); }
    }, true);

    deck.addEventListener('click', e => { if (e.target.closest('a,button')) return; if (e.clientX < global.innerWidth * 0.25) prev(); else next(); });

    let idle;
    document.addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2200); });

    function loop(now) {
      World.tick(now);
      const s = slides[cur];
      if (s) s._labels.forEach(l => {
        const q = World.anchor(l.dataset.a);
        if (q) l.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)';
      });
      requestAnimationFrame(loop);
    }

    if (global.FIN && !global.FIN.ok) {
      const w = document.createElement('div');
      w.className = 'fin-warn';
      w.textContent = 'Проверка не пройдена: ' + global.FIN.checks.filter(c => !c.ok).map(c => c.name).join('; ');
      deck.appendChild(w);
    }

    const h = parseInt((location.hash || '').slice(1), 10);
    go(isNaN(h) ? 0 : h - 1, 0, true);
    requestAnimationFrame(loop);
    setTimeout(() => deck.querySelector('.hint').classList.add('hide'), 5200);
  }

  global.Deck = Deck;
})(window);
