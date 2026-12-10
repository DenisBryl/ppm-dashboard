(function () {
  const PP = window.PP = window.PP || { dec: 'Р1', stream: 'Поток 4' };
  const LOW = 3.5;        // порог индекса
  const IPS = -0.3;       // провал критерия относительно своего среднего
  const NOTE = 10;        // тема заметна в потоке от 10% ответивших
  const short = (s) => (s ? String(s).replace('Поток ', 'П') : '');
  const nz = (v) => v !== null && v !== undefined && v !== '' && !isNaN(+v);
  const f2 = (x) => (nz(x) ? (+x).toFixed(2).replace('.', ',') : '—');
  const f1 = (x) => (nz(x) ? (+x).toFixed(1).replace('.', ',') : '—');
  const enc = (s) => String(s).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
  const get = (id) => dash.data(id);
  const median = (a) => { const s = a.filter(nz).map(Number).sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

  function ready(el, r) {
    if (r.status === 'loading') return false;
    el.classList.remove('dash-skeleton');
    if (r.status !== 'ok') { el.replaceChildren(document.createTextNode('—')); if (r.status === 'error') el.classList.add('pp-fail'); return false; }
    el.classList.remove('pp-fail');
    return true;
  }
  function tooltip(el) {
    const t = document.createElement('div'); t.className = 'pp-tt'; t.hidden = true; el.append(t);
    return {
      show(ev, lines) {
        t.replaceChildren(...lines.map((l) => { const d = document.createElement('div'); d.textContent = l; return d; }));
        t.hidden = false;
        const r = el.getBoundingClientRect();
        const x = Math.max(0, Math.min(ev.clientX - r.left + 12, el.clientWidth - t.offsetWidth - 2));
        t.style.left = x + 'px'; t.style.top = (ev.clientY - r.top + 14) + 'px';
      },
      hide() { t.hidden = true; },
    };
  }
  function textW(svg, texts, bold) {
    const g = svg.append('g'); let m = 0;
    texts.forEach((s) => { const n = g.append('text').attr('font-weight', bold ? 600 : null).text(s).node(); m = Math.max(m, n.getComputedTextLength()); });
    g.remove(); return Math.ceil(m);
  }
  function base(el, h) {
    el.replaceChildren();
    const W = Math.max(260, el.clientWidth || 0);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', h).attr('role', 'img').attr('aria-label', el.getAttribute('aria-label') || '');
    return { W, svg };
  }
  function xAxis(svg, x, y, vals, fmt) {
    svg.append('g').attr('class', 'grid').selectAll('line').data(vals).join('line')
      .attr('x1', (d) => x(d)).attr('x2', (d) => x(d)).attr('y1', 14).attr('y2', y);
    const g = svg.append('g').attr('class', 'tk').attr('transform', `translate(0,${y})`)
      .call(d3.axisBottom(x).tickValues(vals).tickFormat(fmt).tickSizeOuter(0));
    g.select('.domain').remove();
  }
  const isSel = (d) => d['Поток'] === PP.stream;

  // ---------- числа в тексте ----------
  dash.draw('num', (el) => {
    const r = get(el.dataset.source);
    if (!ready(el, r)) return;
    const row = r.data[+(el.dataset.row || 0)];
    const v = row ? row[el.dataset.field] : null;
    el.textContent = !nz(v) ? '—' : (Number.isInteger(+v) ? String(+v) : f2(v));
  });

  // ---------- выбор потока ----------
  dash.draw('sel', (sel) => {
    const r = get('potoki');
    if (r.status !== 'ok') { sel.replaceChildren(); return; }
    sel.replaceChildren(...r.data.map((d) => new Option(d['Подпись'], d['Поток'])));
    sel.value = PP.stream;
    sel.onchange = () => select(sel.value);
  });

  // ---------- шаг 0: индекс с интервалом ----------
  dash.draw('ch-index', (el) => {
    const r = get('potoki'); if (!ready(el, r)) return;
    const rows = r.data; const rowH = 30, top = 24, bot = 24;
    const { W, svg } = base(el, top + rows.length * rowH + bot);
    const ml = textW(svg, rows.map((d) => d['Подпись']), true) + 14, mr = 40;
    const x = d3.scaleLinear().domain([1, 5]).range([ml, W - mr]);
    const yb = top + rows.length * rowH;
    xAxis(svg, x, yb, [1, 2, 3, 4, 5], (d) => d);
    const med = +rows[0]['Медиана индекса'];
    svg.append('line').attr('class', 'ref').attr('x1', x(LOW)).attr('x2', x(LOW)).attr('y1', 14).attr('y2', yb);
    svg.append('text').attr('class', 'mut').attr('x', x(LOW) + 4).attr('y', 10).attr('text-anchor', 'start').text('порог 3,5');
    svg.append('line').attr('class', 'med').attr('x1', x(med)).attr('x2', x(med)).attr('y1', 14).attr('y2', yb);
    svg.append('text').attr('class', 'mut').attr('x', x(med) - 4).attr('y', 10).attr('text-anchor', 'end').text('медиана ' + f2(med));
    const tt = tooltip(el);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${top + i * rowH})`);
    g.filter(isSel).append('rect').attr('class', 'selbg').attr('x', 0).attr('y', 1).attr('width', W).attr('height', rowH - 2).attr('rx', 4);
    const cls = (d) => (+d['Индекс: до'] < LOW ? 'bad' : (+d['Индекс преподавания'] < LOW ? 'warn' : 'ok'));
    g.append('text').attr('x', ml - 10).attr('y', rowH / 2 + 4).attr('text-anchor', 'end').attr('class', (d) => (isSel(d) ? 'sel' : null)).text((d) => d['Подпись']);
    g.append('line').attr('class', (d) => 's-' + cls(d)).attr('stroke-width', 3).attr('stroke-linecap', 'round')
      .attr('x1', (d) => x(+d['Индекс: от'])).attr('x2', (d) => x(Math.min(5, +d['Индекс: до']))).attr('y1', rowH / 2).attr('y2', rowH / 2);
    g.append('circle').attr('class', (d) => 'c-' + cls(d)).attr('r', 6).attr('cx', (d) => x(+d['Индекс преподавания'])).attr('cy', rowH / 2);
    g.append('text').attr('x', W - mr + 6).attr('y', rowH / 2 + 4).text((d) => f2(d['Индекс преподавания']));
    g.append('rect').attr('fill', 'transparent').attr('width', W).attr('height', rowH)
      .on('mousemove', (ev, d) => tt.show(ev, [d['Подпись'] + ', ' + d['Поток'], 'индекс ' + f2(d['Индекс преподавания']), 'с учетом шума от ' + f2(d['Индекс: от']) + ' до ' + f2(d['Индекс: до'])]))
      .on('mouseleave', () => tt.hide()).on('click', (ev, d) => select(d['Поток']));
  });

  // ---------- горизонтальные полосы, 0..100% ----------
  dash.draw('hbar', (el) => {
    const r = get(el.dataset.source); if (!ready(el, r)) return;
    const col = el.dataset.col, ncol = el.dataset.n, good = el.dataset.good;
    const thr = (el.dataset.thr || '').split(',').filter(Boolean).map(Number);
    const rows = r.data; const rowH = 28, top = 22, bot = 24;
    const { W, svg } = base(el, top + rows.length * rowH + bot);
    const ml = textW(svg, rows.map((d) => d['Подпись']), true) + 14, mr = ncol ? 74 : 44;
    const x = d3.scaleLinear().domain([0, 100]).range([ml, W - mr]);
    const yb = top + rows.length * rowH;
    xAxis(svg, x, yb, [0, 25, 50, 75, 100], (d) => d + '%');
    thr.forEach((t) => {
      svg.append('line').attr('class', 'ref').attr('x1', x(t)).attr('x2', x(t)).attr('y1', 14).attr('y2', yb);
      svg.append('text').attr('class', 'mut').attr('x', x(t)).attr('y', 10).attr('text-anchor', 'middle').text(t + '%');
    });
    if (ncol) svg.append('text').attr('class', 'mut').attr('x', W - 4).attr('y', 10).attr('text-anchor', 'end').text('ответов');
    const cls = (v) => (good === 'high' ? (v < thr[0] ? 'c-bad' : (v < thr[1] ? 'c-warn' : 'c-ok')) : good === 'low' ? (v >= thr[0] ? 'c-bad' : 'c-ok') : 'c-c0');
    const tt = tooltip(el);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${top + i * rowH})`);
    g.filter(isSel).append('rect').attr('class', 'selbg').attr('x', 0).attr('y', 1).attr('width', W).attr('height', rowH - 2).attr('rx', 4);
    g.append('text').attr('x', ml - 10).attr('y', rowH / 2 + 4).attr('text-anchor', 'end').attr('class', (d) => (isSel(d) ? 'sel' : null)).text((d) => d['Подпись']);
    g.append('rect').attr('class', (d) => cls(+d[col])).attr('x', x(0)).attr('y', 6).attr('height', rowH - 12).attr('rx', 2)
      .attr('width', (d) => Math.max(1, x(+d[col]) - x(0)));
    g.append('text').attr('x', (d) => x(+d[col]) + 5).attr('y', rowH / 2 + 4).text((d) => d[col] + '%');
    if (ncol) g.append('text').attr('class', 'mut').attr('x', W - 4).attr('y', rowH / 2 + 4).attr('text-anchor', 'end').text((d) => d[ncol]);
    g.append('rect').attr('fill', 'transparent').attr('width', W).attr('height', rowH)
      .on('mousemove', (ev, d) => tt.show(ev, [d['Подпись'], col.replace(', %', '') + ': ' + d[col] + '%'].concat(ncol ? ['ответов: ' + d[ncol]] : [])))
      .on('mouseleave', () => tt.hide()).on('click', (ev, d) => select(d['Поток']));
  });

  // ---------- точки на шкале 1..5 ----------
  dash.draw('dots', (el) => {
    const r = get(el.dataset.source); if (!ready(el, r)) return;
    const col = el.dataset.col, ref = +el.dataset.ref, bad = +el.dataset.bad;
    const rows = r.data; const rowH = 28, top = 22, bot = 24;
    const { W, svg } = base(el, top + rows.length * rowH + bot);
    const ml = textW(svg, rows.map((d) => d['Подпись']), true) + 14, mr = 40;
    const x = d3.scaleLinear().domain([1, 5]).range([ml, W - mr]);
    const yb = top + rows.length * rowH;
    xAxis(svg, x, yb, [1, 2, 3, 4, 5], (d) => d);
    svg.append('line').attr('class', 'ref').attr('x1', x(ref)).attr('x2', x(ref)).attr('y1', 14).attr('y2', yb);
    svg.append('text').attr('class', 'mut').attr('x', x(ref)).attr('y', 10).attr('text-anchor', 'middle').text(f1(ref));
    const cls = (v) => (v < bad ? 'c-bad' : (v < ref ? 'c-warn' : 'c-ok'));
    const tt = tooltip(el);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${top + i * rowH})`);
    g.filter(isSel).append('rect').attr('class', 'selbg').attr('x', 0).attr('y', 1).attr('width', W).attr('height', rowH - 2).attr('rx', 4);
    g.append('text').attr('x', ml - 10).attr('y', rowH / 2 + 4).attr('text-anchor', 'end').attr('class', (d) => (isSel(d) ? 'sel' : null)).text((d) => d['Подпись']);
    g.append('line').attr('class', 'grid').attr('stroke', 'var(--cds-chart-grid)').attr('x1', x(1)).attr('x2', (d) => x(+d[col])).attr('y1', rowH / 2).attr('y2', rowH / 2);
    g.append('circle').attr('class', (d) => cls(+d[col])).attr('r', 6).attr('cx', (d) => x(+d[col])).attr('cy', rowH / 2);
    g.append('text').attr('x', W - mr + 6).attr('y', rowH / 2 + 4).text((d) => f2(d[col]));
    g.append('rect').attr('fill', 'transparent').attr('width', W).attr('height', rowH)
      .on('mousemove', (ev, d) => tt.show(ev, [d['Подпись'], col + ': ' + f2(d[col])]))
      .on('mouseleave', () => tt.hide()).on('click', (ev, d) => select(d['Поток']));
  });

  // ---------- полосы 100% по частям ----------
  dash.draw('stack', (el) => {
    const r = get(el.dataset.source); if (!ready(el, r)) return;
    const cols = el.dataset.cols.split('|'), cls = el.dataset.cls.split('|');
    const rows = r.data; const rowH = 30, top = 8, bot = 24;
    const { W, svg } = base(el, top + rows.length * rowH + bot);
    const ml = textW(svg, rows.map((d) => d['Подпись']), true) + 14, mr = 8;
    const x = d3.scaleLinear().domain([0, 100]).range([ml, W - mr]);
    const yb = top + rows.length * rowH;
    xAxis(svg, x, yb, [0, 25, 50, 75, 100], (d) => d + '%');
    const tt = tooltip(el);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${top + i * rowH})`);
    g.filter(isSel).append('rect').attr('class', 'selbg').attr('x', 0).attr('y', 1).attr('width', W).attr('height', rowH - 2).attr('rx', 4);
    g.append('text').attr('x', ml - 10).attr('y', rowH / 2 + 4).attr('text-anchor', 'end').attr('class', (d) => (isSel(d) ? 'sel' : null)).text((d) => d['Подпись']);
    g.each(function (d) {
      let acc = 0; const tot = cols.reduce((s, c) => s + (+d[c] || 0), 0) || 100; const k = 100 / tot;
      cols.forEach((c, i) => {
        const v = +d[c] || 0; const x0 = x(acc * k), x1 = x((acc + v) * k); acc += v;
        if (v <= 0) return;
        const name = c.replace(', %', '').replace('Роль ', '');
        d3.select(this).append('rect').attr('class', cls[i]).attr('x', x0).attr('y', 5).attr('width', Math.max(0, x1 - x0 - 1)).attr('height', rowH - 10)
          .on('mousemove', (ev) => tt.show(ev, [d['Подпись'], name.toLowerCase() + ': ' + v + '%'])).on('mouseleave', () => tt.hide());
        if (x1 - x0 > 28) d3.select(this).append('text').attr('x', (x0 + x1) / 2).attr('y', rowH / 2 + 4).attr('text-anchor', 'middle').attr('pointer-events', 'none').text(v + '%');
      });
    });
  });

  // ---------- шаг 2а: недовольные и довольные ----------
  dash.draw('ch-camps', (el) => {
    const r = get('lageri'); if (!ready(el, r)) return;
    const rows = r.data.filter(isSel);
    if (!rows.length) { el.replaceChildren(document.createTextNode('—')); return; }
    const rowH = 34, top = 26, bot = 24;
    const { W, svg } = base(el, top + rows.length * rowH + bot);
    const ml = Math.min(W * 0.45, textW(svg, rows.map((d) => d['Признак'])) + 14), mr = 40;
    const x = d3.scaleLinear().domain([0, 100]).range([ml, W - mr]);
    const yb = top + rows.length * rowH;
    xAxis(svg, x, yb, [0, 50, 100], (d) => d + '%');
    const nlo = rows[0]['Недовольных'], nhi = rows[0]['Довольных'];
    svg.append('text').attr('class', 'mut').attr('x', 0).attr('y', 12).text(short(PP.stream) + ': недовольных ' + nlo + ', довольных ' + nhi + (nhi ? '' : '. Довольных нет, сравнивать не с кем'));
    const tt = tooltip(el);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${top + i * rowH})`);
    g.append('text').attr('x', ml - 10).attr('y', rowH / 2 + 4).attr('text-anchor', 'end').text((d) => d['Признак']);
    [['Недовольные, %', 'c-bad', 4], ['Довольные, %', 'c-ok', 17]].forEach(([c, k, y]) => {
      g.filter((d) => nz(d[c])).append('rect').attr('class', k).attr('x', x(0)).attr('y', y).attr('height', 12).attr('rx', 2).attr('width', (d) => Math.max(1, x(+d[c]) - x(0)));
      g.filter((d) => nz(d[c])).append('text').attr('x', (d) => x(+d[c]) + 4).attr('y', y + 10).text((d) => d[c] + '%');
    });
    g.append('rect').attr('fill', 'transparent').attr('width', W).attr('height', rowH)
      .on('mousemove', (ev, d) => tt.show(ev, [d['Признак'], 'недовольные: ' + (nz(d['Недовольные, %']) ? d['Недовольные, %'] + '%' : 'нет'), 'довольные: ' + (nz(d['Довольные, %']) ? d['Довольные, %'] + '%' : 'нет')]))
      .on('mouseleave', () => tt.hide());
  });

  // ---------- шаг 5: критерии относительно своего среднего ----------
  dash.draw('ch-ips', (el) => {
    const r = get('kriterii'); if (!ready(el, r)) return;
    const row = r.data.find(isSel);
    if (!row) { el.replaceChildren(document.createTextNode('—')); return; }
    const cols = Object.keys(row).filter((k) => k.startsWith('Отклонение: '));
    const vals = cols.map((c) => ({ c, name: c.replace('Отклонение: ', ''), v: +row[c], raw: row[c.replace('Отклонение', 'Среднее')] }));
    const rowH = 26, top = 24, bot = 24;
    const { W, svg } = base(el, top + vals.length * rowH + bot);
    const ml = textW(svg, vals.map((d) => d.name)) + 14, mr = 44;
    const lo = Math.min(-1, d3.min(vals, (d) => d.v)), hi = Math.max(1, d3.max(vals, (d) => d.v));
    const x = d3.scaleLinear().domain([lo, hi]).nice().range([ml, W - mr]);
    const yb = top + vals.length * rowH;
    xAxis(svg, x, yb, x.ticks(5), (d) => (d > 0 ? '+' : '') + String(d).replace('.', ','));
    svg.append('line').attr('stroke', 'var(--cds-chart-axis)').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 14).attr('y2', yb);
    svg.append('line').attr('class', 'ref').attr('x1', x(IPS)).attr('x2', x(IPS)).attr('y1', 14).attr('y2', yb);
    svg.append('text').attr('class', 'mut').attr('x', 0).attr('y', 10).text(row['Подпись'] + ': отклонение от своего среднего');
    const tt = tooltip(el);
    const g = svg.append('g').selectAll('g').data(vals).join('g').attr('transform', (d, i) => `translate(0,${top + i * rowH})`);
    g.append('text').attr('x', ml - 10).attr('y', rowH / 2 + 4).attr('text-anchor', 'end').text((d) => d.name);
    g.append('rect').attr('class', (d) => (d.v <= IPS ? 'c-bad' : (d.v >= 0.3 ? 'c-ok' : 'c-mute'))).attr('y', 6).attr('height', rowH - 12).attr('rx', 2)
      .attr('x', (d) => Math.min(x(0), x(d.v))).attr('width', (d) => Math.max(1, Math.abs(x(d.v) - x(0))));
    g.append('text').attr('x', (d) => (d.v < 0 ? x(d.v) - 4 : x(d.v) + 4)).attr('text-anchor', (d) => (d.v < 0 ? 'end' : 'start')).attr('y', rowH / 2 + 4)
      .text((d) => (d.v > 0 ? '+' : '') + f2(d.v));
    g.append('rect').attr('fill', 'transparent').attr('width', W).attr('height', rowH)
      .on('mousemove', (ev, d) => tt.show(ev, [d.name, 'отклонение ' + f2(d.v), 'простое среднее ' + f2(d.raw)])).on('mouseleave', () => tt.hide());
  });

  // ---------- таблицы ----------
  function cell(td, v, rule, d, all, f, pot) {
    let t = v === null || v === undefined ? '' : String(v), c = null;
    const n = +v;
    switch (rule) {
      case 'n': break;
      case 'n10': if (n < 10) c = 'h-bad'; break;
      case 'cov': t = v + '%'; c = n < 30 ? 'h-bad' : (n < 50 ? 'h-warn' : null); break;
      case 'pct': t = v + '%'; break;
      case 'p30': t = v + '%'; if (n >= 30) c = 'h-bad'; break;
      case 'p20': t = v + '%'; if (n >= 20) c = 'h-bad'; break;
      case 's35': t = f2(v); if (nz(v) && n < LOW) c = 'h-bad'; break;
      case 'zone': { t = v + '%'; const ex = n - median(all.filter((o) => o !== d).map((o) => o[f])); c = ex >= 30 ? 'h-bad' : (ex >= 15 ? 'h-warn' : null); break; }
      case 'g': if (n <= 2) c = 'h-bad'; else if (n === 3) c = 'h-warn'; break;
      case 'g1': t = f1(v); if (n <= 2.5) c = 'h-bad'; else if (n < 3.5) c = 'h-warn'; break;
      case 'mis': if (/регулярно/.test(t)) c = 'h-bad'; else if (/единичные/.test(t)) c = 'h-warn'; break;
      case 'f1': t = f1(v); break;
      case 'gap': t = (n > 0 ? '+' : '') + f1(v); if (n >= 1) c = 'h-bad'; else if (n <= -1) c = 'h-warn'; break;
      case 'dgap': if (+d['Сложность, разрыв'] >= 1) c = 'h-bad'; break;
      case 'z': if (n > 0) c = 'h-bad'; break;
      case 'tech': if (t !== 'нет') c = /не решили/.test(String(d['Техника решена'])) ? 'h-bad' : 'h-warn'; break;
      case 'many': if (n >= 3) c = 'h-hi'; break;
      case 'pass': t = v + '%'; if (n < 85) c = 'h-bad'; break;
      case 'f2': t = f2(v); break;
      case 'p50': t = v + '%'; if (n >= 50) c = 'h-bad'; break;
      case 'neg': t = (n > 0 ? '+' : '') + f2(v); if (n <= -1) c = 'h-bad'; else if (n <= -0.5) c = 'h-warn'; break;
      case 'sig': if (t === 'надежное') c = 'h-hi'; break;
      case 'yes': if (t === 'да') c = 'h-hi'; break;
      case 'lvl': c = { ok: 'h-ok', warn: 'h-warn', bad: 'h-bad' }[d['Ветка']] || null; break;
      default:
        if (/^th\d$/.test(rule) && pot) { const p = pot.find((o) => o['Поток'] === f); if (p && n * 100 / +p['Ответов'] >= NOTE) c = 'h-hi'; }
    }
    td.textContent = t; if (c) td.classList.add(c);
  }
  dash.draw('tbl', (tb) => {
    const t = tb.closest('table'); if (!t) return;
    const r = get(t.dataset.source);
    if (r.status === 'loading') return;
    if (r.status !== 'ok') { tb.replaceChildren(); if (r.status === 'error') t.classList.add('pp-fail'); return; }
    t.classList.remove('pp-fail');
    const key = t.dataset.rowKey;
    const ths = [...t.querySelectorAll('thead th')].map((th) => ({ f: th.dataset.field, rule: th.dataset.rule || 'txt' }));
    let rows = r.data;
    if (t.dataset.filter) {
      const conds = t.dataset.filter.split('&').map((c) => c.split('='));
      rows = rows.filter((d) => conds.every(([k, v]) => (k.endsWith('!') ? String(d[k.slice(0, -1)]) !== v : String(d[k]) === v)));
    }
    const pot = ths.some((c) => /^th\d$/.test(c.rule)) ? (get('potoki').status === 'ok' ? get('potoki').data : null) : null;
    tb.replaceChildren(...rows.map((d) => {
      const tr = document.createElement('tr'); tr.dataset.key = d[key];
      if (d['Поток'] && isSel(d)) tr.classList.add('sel');
      ths.forEach((c) => { const td = document.createElement('td'); cell(td, d[c.f], c.rule, d, rows, c.f, pot); tr.append(td); });
      if (t.dataset.click && d['Поток']) { tr.classList.add('click'); tr.addEventListener('click', () => select(d['Поток'])); }
      return tr;
    }));
  });

  // ---------- отчет ----------
  dash.draw('otchet', (dl) => {
    const r = get('otchet');
    if (r.status !== 'ok') { dl.replaceChildren(); return; }
    const rows = r.data.filter((d) => d['Адресат'] === dl.dataset.aud);
    dl.replaceChildren(...rows.flatMap((d) => {
      const dt = document.createElement('dt'); dt.textContent = d['Раздел'];
      const dd = document.createElement('dd'); const s = document.createElement('span');
      s.dataset.source = 'otchet'; s.dataset.field = 'Содержание'; s.dataset.where = 'Ключ=' + enc(d['Ключ']); s.textContent = d['Содержание'];
      dd.append(s); return [dt, dd];
    }));
  });

  // ---------- ответы шагов ----------
  const keyOf = (dec, k) => dec.replace('Р', 'r') + '-' + (dec === 'Р1' ? short(PP.stream) : 'kurs') + '-' + k;
  dash.draw('ans', (el) => {
    const r = get('put');
    if (r.status !== 'ok') { el.replaceChildren(); return; }
    const ch = el.closest('.chain'); if (!ch) return;
    const key = keyOf(ch.dataset.dec, el.dataset.k);
    const row = r.data.find((d) => d['Ключ'] === key);
    el.replaceChildren();
    if (!row || row[el.dataset.f] === null || row[el.dataset.f] === undefined) return;
    const s = document.createElement('span');
    s.dataset.source = 'put'; s.dataset.field = el.dataset.f; s.dataset.where = 'Ключ=' + enc(key);
    s.textContent = row[el.dataset.f];
    el.append(s);
  });

  // ---------- путь по цепочке ----------
  function markPath() {
    const r = get('put');
    document.querySelectorAll('.pp .chain').forEach((ch) => {
      ch.hidden = ch.dataset.dec !== PP.dec;
      if (r.status !== 'ok') return;
      ch.querySelectorAll('.step').forEach((st) => {
        const row = r.data.find((d) => d['Ключ'] === keyOf(ch.dataset.dec, st.dataset.k));
        st.classList.toggle('off', !row); st.classList.toggle('on', !!row);
        const sk = st.querySelector('.skip'); if (sk) sk.hidden = !!row;
        const picks = row ? String(row['Ветка']).split(',') : [];
        st.querySelectorAll('.br li').forEach((li) => li.classList.toggle('pick', picks.includes(li.dataset.b)));
        ['lv-ok', 'lv-warn', 'lv-bad', 'lv-info'].forEach((c) => st.classList.remove(c));
        if (st.classList.contains('fin') && row) st.classList.add('lv-' + row['Ветка']);
      });
    });
    document.querySelectorAll('.pp .dec-b').forEach((b) => b.classList.toggle('on', b.dataset.dec === PP.dec));
  }
  const NAMES = ['sel', 'ch-index', 'hbar', 'dots', 'stack', 'ch-camps', 'ch-ips', 'tbl', 'ans'];
  function select(s) { PP.stream = s; markPath(); NAMES.forEach((n) => dash.draw(n)); }
  window.PP.select = select;

  dash.onData(() => {
    const root = document.querySelector('.pp');
    if (root && dash.colors && dash.colors[0]) root.style.setProperty('--pp-c0', dash.colors[0]);
    markPath();
  });

  // ---------- вкладки, кнопки i и a, решения ----------
  function showTab(id) {
    const secs = [...document.querySelectorAll('.pp-sec')];
    if (!secs.some((s) => s.id === id)) return;
    secs.forEach((s) => { s.hidden = s.id !== id; });
    document.querySelectorAll('.pp-tab').forEach((b) => { const on = b.dataset.tab === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    dash.setLink(id);
  }
  document.querySelectorAll('.pp-tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.querySelectorAll('.pp .ib').forEach((b) => b.addEventListener('click', () => {
    const blk = b.closest('.blk'); if (!blk) return;
    const tip = blk.querySelector(`.tip[data-tip="${b.dataset.t}"]`); if (!tip) return;
    const open = tip.hidden;
    blk.querySelectorAll('.tip').forEach((t) => { t.hidden = true; });
    blk.querySelectorAll('.ib').forEach((x) => x.classList.remove('on'));
    tip.hidden = !open; b.classList.toggle('on', open);
  }));
  document.querySelectorAll('.pp .dec-b').forEach((b) => b.addEventListener('click', () => { PP.dec = b.dataset.dec; markPath(); NAMES.forEach((n) => dash.draw(n)); }));
  const h = decodeURIComponent((location.hash || '').slice(1));
  if (h) showTab(h);

  // ---------- печать: все вкладки ----------
  let saved = null;
  window.addEventListener('beforeprint', () => {
    if (saved) return;
    saved = [...document.querySelectorAll('.pp-sec')].map((s) => [s, s.hidden]);
    saved.forEach(([s]) => { s.hidden = false; });
  });
  window.addEventListener('afterprint', () => { if (!saved) return; saved.forEach(([s, v]) => { s.hidden = v; }); saved = null; });
})();
