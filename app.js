/* BundleCheck page logic. Everything runs in the browser: the report is read with FileReader and never sent anywhere. */
(function () {
  'use strict';
  var R = window.BundleRules, FULL = !!window.BC_FULL, FREE_ROWS = 10;
  var BUY = 'https://grich1.gumroad.com/l/bundlecheck';
  var $ = function (id) { return document.getElementById(id); };
  var state = { audit: null, filter: 'flagged', decisions: {} };
  var LABEL = { high: 'Likely bundle', review: 'Bundle, check exemption', check: 'Set or kit', multipack: 'Multipack', clear: 'No bundle wording' };
  var DECISIONS = ['', 'Brand packed it', 'Requesting letter', 'Have letter', 'Moving to Virtual Bundle', 'Selling through', 'Removing'];

  try { state.decisions = JSON.parse(localStorage.getItem('bc-decisions') || '{}'); } catch (e) { state.decisions = {}; }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function toast(msg) {
    var t = el('div', { class: 'toast', role: 'status', text: msg });
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }
  function keyOf(r) { return r.asin || r.sku || r.title; }

  /* ---------- countdown ---------- */
  var d = R.daysLeft();
  $('days').textContent = d;
  $('daysWord').textContent = d === 1 ? 'day' : 'days';
  if (d === 0) $('chip').textContent = 'The rule is in effect';

  /* ---------- input ---------- */
  function run(text, name) {
    var a = R.audit(text);
    if (!a.total) { toast('No listings found in that file. Use the All Listings Report (.txt).'); return; }
    a.rows.forEach(function (r) { r.decision = state.decisions[keyOf(r)] || ''; });
    state.audit = a; state.name = name || 'pasted list';
    state.filter = (a.counts.high + a.counts.review) ? 'flagged' : 'all';
    render();
    $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function readFile(f) {
    if (!f) return;
    if (/\.(xlsx|xlsm|xls)$/i.test(f.name)) { toast('Excel files are not read. Download the report as .txt or save as .csv.'); return; }
    var fr = new FileReader();
    fr.onload = function () { run(String(fr.result), f.name); };
    fr.onerror = function () { toast('Could not read that file.'); };
    fr.readAsText(f);
  }
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (ev) { readFile(ev.dataTransfer.files[0]); });
  $('file').addEventListener('change', function (ev) { readFile(ev.target.files[0]); ev.target.value = ''; });
  $('pick').addEventListener('click', function () { $('file').click(); });
  $('pasteToggle').addEventListener('click', function () { $('pasteBox').classList.toggle('hide'); $('paste').focus(); });
  $('pasteRun').addEventListener('click', function () { run($('paste').value, 'pasted list'); });
  $('sample').addEventListener('click', function () {
    fetch((window.BC_BASE || '') + 'sample-report.txt').then(function (r) { return r.text(); }).then(function (t) { run(t, 'sample report'); })
      .catch(function () { toast('Could not load the sample.'); });
  });

  /* ---------- results ---------- */
  function visibleRows() {
    var rows = state.audit.rows, f = state.filter;
    if (f === 'all') return rows;
    if (f === 'flagged') return rows.filter(function (r) { return r.level === 'high' || r.level === 'review'; });
    return rows.filter(function (r) { return r.level === f; });
  }
  function item(r, locked) {
    var meta = [r.asin, r.sku, r.channel && (/amazon|afn/i.test(r.channel) ? 'FBA' : 'FBM'), r.qty !== '' && r.qty != null ? 'qty ' + r.qty : ''].filter(Boolean).join(' · ');
    var body = el('div', { class: 'body' });
    function block(title, list) {
      if (!list.length) return;
      body.appendChild(el('div', {}, [el('h4', { text: title }), el('ul', {}, list.map(function (x) { return el('li', { text: x }); }))]));
    }
    block('Why it is flagged', r.reasons);
    block('Possible exemption', r.exemptions);
    block('Notes', r.notes);
    block('What to do', r.actions);
    if (r.asin) body.appendChild(el('div', {}, [el('a', { href: 'https://www.amazon.com/dp/' + r.asin, target: '_blank', rel: 'noopener', text: 'Open listing on Amazon' })]));
    if (FULL && r.level !== 'clear') {
      var sel = el('select', { 'aria-label': 'My decision', onchange: function () {
        r.decision = sel.value; state.decisions[keyOf(r)] = sel.value;
        try { localStorage.setItem('bc-decisions', JSON.stringify(state.decisions)); } catch (e) {}
      } }, DECISIONS.map(function (dv) { var o = el('option', { value: dv, text: dv || 'Not decided' }); if (dv === r.decision) o.selected = true; return o; }));
      body.appendChild(el('div', { class: 'decide' }, [el('strong', { text: 'My decision:' }), sel]));
    }
    var det = el('details', { class: 'item' + (locked ? ' ghost' : '') }, [
      el('summary', {}, [el('span', { class: 'tag ' + r.level, text: LABEL[r.level] }), el('span', { class: 'ttl', text: locked ? 'Listing title hidden in the free scan' : r.title }), el('span', { class: 'meta', text: locked ? '' : meta })]),
      locked ? null : body
    ]);
    if (locked) det.setAttribute('aria-hidden', 'true');
    return det;
  }
  function render() {
    var a = state.audit, c = a.counts, flagged = c.high + c.review;
    $('results').classList.remove('hide');
    $('headline').textContent = flagged
      ? flagged + ' of ' + a.total + ' listings look like bundles. ' + c.high + ' with no exemption in sight.'
      : 'No bundle wording found in ' + a.total + ' listings.';
    var stats = $('stats'); stats.textContent = '';
    [['high', c.high], ['review', c.review], ['check', c.check], ['multipack', c.multipack], ['clear', c.clear]].forEach(function (p) {
      stats.appendChild(el('button', { class: 'stat ' + p[0], 'aria-pressed': String(state.filter === p[0]), onclick: function () { state.filter = state.filter === p[0] ? 'flagged' : p[0]; render(); } },
        [el('div', { class: 'n', text: String(p[1]) }), el('div', { class: 'l', text: LABEL[p[0]] })]));
    });
    var bar = $('bar'); bar.textContent = '';
    ['high', 'review', 'check', 'multipack', 'clear'].forEach(function (k) { if (c[k]) { var s = el('span', { class: k }); s.style.width = (100 * c[k] / a.total) + '%'; bar.appendChild(s); } });

    var rows = visibleRows(), list = $('list'); list.textContent = '';
    var limit = FULL ? rows.length : Math.min(FREE_ROWS, rows.length);
    for (var i = 0; i < limit; i++) list.appendChild(item(rows[i], false));
    var hidden = rows.length - limit;
    $('showing').textContent = 'Showing ' + limit + ' of ' + rows.length + (state.filter === 'flagged' ? ' flagged listings' : state.filter === 'all' ? ' listings' : ' "' + LABEL[state.filter] + '" listings') + ' from ' + state.name + '.';
    if (!FULL && hidden > 0) { for (var j = 0; j < Math.min(3, hidden); j++) list.appendChild(item(rows[limit + j], true)); }
    $('lock').classList.toggle('hide', FULL || hidden <= 0);
    $('lockCount').textContent = String(hidden);
    $('export').classList.toggle('hide', !FULL);
    $('kit').classList.toggle('hide', !FULL);
    $('all').textContent = state.filter === 'all' ? 'Show flagged only' : 'Show every listing';
  }
  $('all').addEventListener('click', function () { state.filter = state.filter === 'all' ? 'flagged' : 'all'; render(); });
  $('export').addEventListener('click', function () {
    var blob = new Blob([R.toCsv(state.audit.rows.filter(function (r) { return r.level !== 'clear'; }))], { type: 'text/csv' });
    var a = el('a', { href: URL.createObjectURL(blob), download: 'bundle-audit.csv' }); document.body.appendChild(a); a.click(); a.remove();
  });
  // Gumroad's daily product cap delayed checkout to Dec 11, 2026 3 PM Eastern; before that, say so instead of linking to a 404
  var OPEN = Date.UTC(2026, 11, 11, 20, 0);
  Array.prototype.forEach.call(document.querySelectorAll('.buy'), function (b) {
    if (Date.now() < OPEN) { b.removeAttribute('href'); b.setAttribute('aria-disabled', 'true'); b.textContent = 'Full report: $29. Checkout opens December 11, 3 PM Eastern'; }
    else b.href = BUY;
  });

  /* ---------- letter request (full version) ---------- */
  function letter() {
    var brand = $('kBrand').value.trim() || '[Brand name]', store = $('kStore').value.trim() || '[Your store name]', me = $('kName').value.trim() || '[Your name]';
    var mine = state.audit ? state.audit.rows.filter(function (r) { return (r.level === 'high' || r.level === 'review') && r.decision === 'Requesting letter'; }) : [];
    var lines = mine.length ? mine.map(function (r) { return '- ' + (r.asin ? r.asin + ': ' : '') + r.title; }).join('\n') : '- [ASIN: listing title]';
    return 'Subject: Letter of authorization request for Amazon bundles (' + store + ')\n\n' +
      'Hello ' + brand + ' team,\n\n' +
      'I sell ' + brand + ' products on Amazon as ' + store + '. Amazon is updating its product bundling policy on January 11, 2027. ' +
      'After that date, a bundle listed as a single ASIN has to be packaged by the original manufacturer or brand, unless the seller holds a letter of authorization from the brand owner or manufacturer granting permission to repackage.\n\n' +
      'These listings of mine include your products:\n' + lines + '\n\n' +
      'Could you send me a signed letter on your letterhead that:\n' +
      '1. names my business (' + store + ') and my Amazon store,\n' +
      '2. gives permission to repackage and bundle the products above for sale in Amazon\'s stores, including alongside the other brands in each bundle,\n' +
      '3. lists the products or ASINs it covers,\n' +
      '4. carries a date, a contact name, title, email and phone for the person signing.\n\n' +
      'Amazon has not published a required format, so I am asking for the points above to be safe. I will upload the letter in Account Health only if a listing is flagged.\n\n' +
      'Thank you,\n' + me + '\n' + store;
  }
  function renderLetter() { $('letter').textContent = letter(); }
  if ($('kit')) {
    ['kBrand', 'kStore', 'kName'].forEach(function (id) { $(id).addEventListener('input', renderLetter); });
    $('list').addEventListener('change', renderLetter);
    $('copyLetter').addEventListener('click', function () {
      navigator.clipboard.writeText(letter()).then(function () { toast('Copied.'); }, function () { toast('Select the text and copy it.'); });
    });
    renderLetter();
  }
})();
