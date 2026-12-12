// Оболочка интерфейса: строка управления во вкладках, тема, цифры моноширинным, командная строка Cmd+K.
(function () {
  var root = document.querySelector('.pp');
  var nav = document.querySelector('.pp-tabs');
  var ctl = document.querySelector('.pp .ctl');
  var html = document.documentElement;
  if (!root || !nav) return;

  // ---------- управление переезжает в липкую строку вкладок ----------
  var kbtn = document.createElement('button');
  kbtn.type = 'button'; kbtn.className = 'kbd'; kbtn.setAttribute('aria-label', 'Поиск по дашборду');
  kbtn.textContent = (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl ') + 'K';
  var tbtn = document.createElement('button');
  tbtn.type = 'button'; tbtn.className = 'kbd';
  if (ctl) { ctl.appendChild(kbtn); ctl.appendChild(tbtn); nav.appendChild(ctl); }

  // ---------- тема ----------
  function theme() { return html.dataset.theme === 'light' ? 'light' : 'dark'; }
  function paintThemeBtn() {
    tbtn.textContent = theme() === 'light' ? 'Темная' : 'Светлая';
    tbtn.setAttribute('aria-label', 'Переключить на ' + (theme() === 'light' ? 'темную' : 'светлую') + ' тему');
  }
  function setTheme(t) {
    html.dataset.theme = t;
    try { localStorage.setItem('pp-theme', t); } catch (e) {}
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'light' ? '#f7f5f0' : '#131311');
    paintThemeBtn();
    if (window.ppRedraw) window.ppRedraw();
  }
  tbtn.addEventListener('click', function () { setTheme(theme() === 'light' ? 'dark' : 'light'); });
  paintThemeBtn();

  // ---------- цифры в таблицах моноширинным ----------
  var NUM = /^[\s\d.,%+\-−]+$/;
  function tagNums(scope) {
    (scope || root).querySelectorAll('table.pt td').forEach(function (td) {
      var t = td.textContent.trim();
      td.classList.toggle('pp-num', t !== '' && NUM.test(t) && /\d/.test(t));
    });
  }
  var pend = false;
  new MutationObserver(function () {
    if (pend) return; pend = true;
    requestAnimationFrame(function () { pend = false; tagNums(); });
  }).observe(root, { childList: true, subtree: true });

  // ---------- переходы ----------
  function tabBtn(id) { return document.querySelector('.pp-tab[data-tab="' + id + '"]'); }
  function goTab(id) { var b = tabBtn(id); if (b && !b.classList.contains('on')) b.click(); }
  function goDec(d) {
    goTab('razbor');
    var b = document.querySelector('.dec-b[data-dec="' + d + '"]');
    if (b) b.click();
    var s = document.getElementById('razbor'); if (s) s.scrollIntoView({ block: 'start' });
  }
  function goStream(v) {
    var sel = document.getElementById('pp-sel'); if (!sel) return;
    sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function goBlock(el) {
    var sec = el.closest('.pp-sec'); if (sec) goTab(sec.id);
    setTimeout(function () {
      var y = el.getBoundingClientRect().top + window.scrollY - nav.offsetHeight - 16;
      window.scrollTo({ top: y, behavior: 'smooth' });
      el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    }, 30);
  }

  // ---------- командная строка ----------
  var box = document.createElement('div');
  box.className = 'cmdk'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Поиск по дашборду');
  box.innerHTML = '<div class="cmdk-box"><input class="cmdk-in" type="text" placeholder="Вкладка, решение, поток или график" aria-label="Что найти" autocomplete="off" spellcheck="false">' +
    '<div class="cmdk-list" role="listbox"></div><div class="cmdk-foot"><span>Стрелки: выбор</span><span>Enter: открыть</span><span>Esc: закрыть</span></div></div>';
  document.body.appendChild(box);
  var input = box.querySelector('.cmdk-in'), list = box.querySelector('.cmdk-list');
  var items = [], shown = [], cur = 0, last = null;

  function collect() {
    items = [];
    document.querySelectorAll('.pp-tab').forEach(function (b, i) {
      items.push({ g: 'Вкладки', t: b.textContent.trim(), k: String(i + 1), run: function () { goTab(b.dataset.tab); } });
    });
    document.querySelectorAll('.dec-b').forEach(function (b) {
      items.push({ g: 'Решения', t: b.textContent.trim(), run: function () { goDec(b.dataset.dec); } });
    });
    var sel = document.getElementById('pp-sel');
    if (sel) Array.prototype.forEach.call(sel.options, function (o) {
      items.push({ g: 'Потоки', t: o.textContent.trim(), k: sel.value === o.value ? 'выбран' : '', run: function () { goStream(o.value); } });
    });
    document.querySelectorAll('.pp-sec .blk').forEach(function (b) {
      var h = b.querySelector('.blk-h h3'); if (!h) return;
      var sec = b.closest('.pp-sec'), tb = sec && tabBtn(sec.id);
      var kw = Array.prototype.map.call(b.querySelectorAll('[aria-label], th'), function (x) { return x.getAttribute('aria-label') || x.textContent; }).join(' ');
      items.push({ g: 'Графики и таблицы', t: h.textContent.trim(), k: tb ? tb.textContent.trim() : '', kw: kw, run: function () { goBlock(b); } });
    });
    items.push({ g: 'Вид', t: theme() === 'light' ? 'Темная тема' : 'Светлая тема', run: function () { setTheme(theme() === 'light' ? 'dark' : 'light'); } });
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hl(t, q) {
    if (!q) return esc(t);
    var i = t.toLowerCase().indexOf(q); if (i < 0) return esc(t);
    return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length));
  }
  function render() {
    var q = input.value.trim().toLowerCase().replace(/\u0451/g, 'е');
    var words = q.split(/\s+/).filter(Boolean);
    shown = items.filter(function (it) {
      var s = (it.t + ' ' + it.g + ' ' + (it.k || '') + ' ' + (it.kw || '')).toLowerCase().replace(/\u0451/g, 'е');
      return words.every(function (w) { return s.indexOf(w) >= 0; });
    });
    if (cur >= shown.length) cur = 0;
    if (!shown.length) { list.innerHTML = '<div class="cmdk-empty">Ничего не нашлось</div>'; return; }
    var out = '', g = null;
    shown.forEach(function (it, i) {
      if (it.g !== g) { g = it.g; out += '<div class="cmdk-g">' + esc(g) + '</div>'; }
      out += '<div class="cmdk-it' + (i === cur ? ' on' : '') + '" role="option" data-i="' + i + '"' + (i === cur ? ' aria-selected="true"' : '') + '>' +
        '<span>' + hl(it.t, words[0] || '') + '</span>' + (it.k ? '<small>' + esc(it.k) + '</small>' : '') + '</div>';
    });
    list.innerHTML = out;
    var on = list.querySelector('.cmdk-it.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function open() {
    last = document.activeElement; collect(); cur = 0; input.value = ''; render();
    box.classList.add('open'); setTimeout(function () { input.focus(); }, 0);
  }
  function close() { box.classList.remove('open'); if (last && last.focus) last.focus(); }
  function run(i) { var it = shown[i]; if (!it) return; box.classList.remove('open'); it.run(); }
  input.addEventListener('input', function () { cur = 0; render(); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); cur = Math.min(cur + 1, shown.length - 1); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(cur - 1, 0); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(cur); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  list.addEventListener('mousemove', function (e) {
    var it = e.target.closest('.cmdk-it'); if (!it) return;
    var i = +it.dataset.i; if (i !== cur) { cur = i; list.querySelectorAll('.cmdk-it').forEach(function (x) { x.classList.toggle('on', +x.dataset.i === cur); }); }
  });
  list.addEventListener('click', function (e) { var it = e.target.closest('.cmdk-it'); if (it) run(+it.dataset.i); });
  box.addEventListener('mousedown', function (e) { if (e.target === box) close(); });
  kbtn.addEventListener('click', open);

  // ---------- клавиши ----------
  document.addEventListener('keydown', function (e) {
    var typing = /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K' || e.key === 'л' || e.key === 'Л')) { e.preventDefault(); box.classList.contains('open') ? close() : open(); return; }
    if (box.classList.contains('open') || typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); open(); return; }
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= 9) { var b = document.querySelectorAll('.pp-tab')[n - 1]; if (b) b.click(); }
  });
})();
