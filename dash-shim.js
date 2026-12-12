(function () {
  var IDS = ["baza", "faktory", "istochniki", "istoriya", "kriterii", "kurs", "lageri", "obnovleniya", "orgresh", "otchet", "ozhidaniya", "pary", "piloty", "potoki", "put", "razbory", "roli", "signaly", "temy"];
  var DATA = {}, draws = {}, od = null;
  window.dash = {
    get colors() { return document.documentElement.dataset.theme === 'light' ? ['#2a44c0', '#a8742b'] : ['#8b9df0', '#d2a45e']; },
    data: function (id) { return DATA[id] ? { status: 'ok', data: DATA[id] } : { status: 'loading', data: [] }; },
    draw: function (n, fn) {
      if (fn) { draws[n] = fn; return; }
      document.querySelectorAll('[data-draw="' + n + '"]').forEach(function (el) {
        if (el.closest('[hidden]') || !draws[n]) return;
        try { draws[n](el); } catch (e) { console.error(n, e); }
      });
    },
    onData: function (fn) { od = fn; },
    setLink: function (id) { history.replaceState(null, '', '#' + id); }
  };
  function all() { if (od) od(); Object.keys(draws).forEach(function (n) { dash.draw(n); }); }
  window.ppRedraw = all;
  window.ppStart = function () {
    Promise.all(IDS.map(function (id) { return fetch('data/' + id + '.json').then(function (r) { return r.json(); }).then(function (d) { DATA[id] = d; }); }))
      .then(all).then(function () { if (document.fonts && document.fonts.ready) document.fonts.ready.then(all); });
    document.addEventListener('click', function (e) {
      if (e.target.closest('.pp-tab, .dec-b')) setTimeout(all, 0);
    });
    document.addEventListener('toggle', function (e) { if (e.target && e.target.tagName === 'DETAILS') setTimeout(all, 0); }, true);
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(all, 150); });
  };
})();
