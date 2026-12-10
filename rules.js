/* BundleCheck rules: reads listing titles and sorts them by risk under Amazon's product bundling
   policy update effective January 11, 2027. Source for every rule: Amazon's Seller Forums announcement
   https://sellercentral.amazon.com/seller-forums/discussions/t/da850a57-839d-4e38-a96f-298dbc450b69
   Amazon has not published a machine-readable definition of a bundle, so this is a title screen, not a verdict. */
(function (root) {
  'use strict';
  var DEADLINE = '2027-01-11';

  var RX = {
    bundle: /\b(bundle[ds]?|bundling)\b/i,
    combo: /\b(combo|combination pack|value (?:pack|set|kit)|starter (?:kit|set|pack)|variety pack|sampler|assortment|assorted|care package|gift (?:set|basket|box|bag|tower|pack))\b/i,
    joiner: /\s\+\s|\bplus (?:a|an|free|bonus|\d)|\bbundled? with\b|\bcomes with\b|\bwith (?:free|bonus|extra)\b|\b(?:and|&) (?:free|bonus)\b/i,
    kit: /\b(kit|kits|set|sets|\d+\s?-?\s?(?:pcs|pc|pieces|piece))\b/i,
    multipack: /\b(?:pack of \d+|case of \d+|\d+\s?-?\s?(?:pack|pk|count|ct)|(?:twin|double|triple|two|three|four|six)[- ]pack)\b/i,
    hair: /\b(hair|weave|weft|wig|closure|frontal|body wave|deep wave|remy|virgin)\b/i,
    camera: /\b(camera|cameras|dslr|mirrorless|camcorder|lens|lenses|gopro|tripod|memory card|sd card|speedlight|photography)\b/i,
    gifting: /\b(gift (?:set|basket|box|bag|tower|pack)|care package)\b/i,
    media: /\b(book|books|paperback|hardcover|box set|dvd|blu-?ray|cd|vinyl|video game|playstation|ps[45]|xbox|nintendo)\b/i,
    giftcard: /\bgift card\b/i,
    plan: /\b(protection plan|service plan|extended warranty|asurion|squaretrade)\b/i,
    addon: /\b(?:with|plus|\+|includes?|and|&)\s+(?:a |an |free |bonus |extra )*(?:microfiber |cleaning |carrying |storage |travel )?(cloth|case|pouch|bag|stickers?|keychain|cable|batteries|screen protector|stylus|lanyard|brush|e-?book|guide)\b/i,
    consumable: /\b(snack|snacks|candy|chocolate|coffee|tea|vitamin|supplement|shampoo|conditioner|lotion|soap|chips|cookies|sauce|spice|grocery|skincare|serum)\b/i,
    mfr: /\b(official|oem|factory sealed|manufacturer (?:bundle|kit|packaged|sealed))\b/i
  };

  function classify(title, opts) {
    opts = opts || {};
    var t = String(title || '').replace(/\s+/g, ' ').trim();
    var reasons = [], exemptions = [], notes = [];
    if (!t) return { level: 'clear', reasons: reasons, exemptions: exemptions, notes: notes, actions: [] };

    var strong = false, joined = false, weak = false, multi = false, m;
    // "hair bundles" are a product type (wefts sold by the bundle), not a product bundle
    var hairBundle = RX.hair.test(t) && RX.bundle.test(t);
    if (!hairBundle && (m = t.match(RX.bundle))) { strong = true; reasons.push('Title says "' + m[0] + '"'); }
    if ((m = t.match(RX.combo))) { strong = true; reasons.push('Title says "' + m[0] + '"'); }
    if ((m = t.match(RX.joiner))) { joined = true; reasons.push('Title joins items ("' + m[0].trim() + '")'); }
    if (!strong && !joined && (m = t.match(RX.kit))) { weak = true; reasons.push('Title says "' + m[0] + '"'); }
    if ((m = t.match(RX.multipack))) { multi = true; if (!strong && !joined && !weak) reasons.push('Multipack wording ("' + m[0] + '")'); }
    if (hairBundle && !strong && !joined) notes.push('Hair sold "by the bundle" is a product type, not a product bundle.');

    if (strong || joined || weak) {
      if (RX.camera.test(t)) exemptions.push('Camera product types are exempt. Confirm this listing\'s product type is a camera type.');
      if (RX.gifting.test(t)) exemptions.push('Bundles in gifting browse nodes are exempt. Confirm this listing sits in a gifting browse node.');
      if (RX.media.test(t)) exemptions.push('Bundles are now allowed in Books, Music, Video, DVD and Video Games.');
      if (RX.giftcard.test(t)) exemptions.push('Bundles with gift cards are now allowed.');
      if (RX.plan.test(t)) exemptions.push('Bundles with service plans are now allowed.');
      if (RX.addon.test(t)) exemptions.push('Bundles with a secondary generic product are now allowed. Confirm the add-on is generic (unbranded).');
      if (RX.consumable.test(t)) notes.push('Consumables: multi-brand bundles are allowed only with letters of authorization.');
      if (RX.mfr.test(t)) notes.push('Title suggests brand packaging. If the brand or manufacturer packed it this way, it is compliant.');
    }

    var level = 'clear';
    if (strong) level = exemptions.length ? 'review' : 'high';
    else if (joined) level = 'review';
    else if (weak) level = 'check';
    else if (multi) level = 'multipack';

    var actions = [];
    var fba = /amazon|afn|fba/i.test(String(opts.channel || ''));
    if (level === 'check') {
      actions.push('Sets and kits are fine when the brand or manufacturer packs them. Act only if you assembled this one yourself.');
    }
    if (level === 'high' || level === 'review') {
      actions.push('If the brand or manufacturer packed this exact configuration: no action.');
      actions.push('If you assembled it: get a letter of authorization from the brand owner or manufacturer, and upload it in Account Health if the listing is flagged.');
      actions.push('Brand owner or authorized reseller: rebuild it with the Virtual Bundles tool.');
      actions.push(fba
        ? 'Otherwise sell through before January 11, then create a removal order for what is left in FBA.'
        : 'Otherwise sell through before January 11, then close the listing.');
    } else if (level === 'multipack') {
      actions.push('Amazon\'s announcement covers bundles and does not mention multipacks. Check that the brand sells this pack size.');
    }
    return { level: level, reasons: reasons, exemptions: exemptions, notes: notes, actions: actions };
  }

  /* ---------- report parsing ---------- */
  function splitLine(line, delim) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (q) {
        if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"' && cur === '') q = true;
      else if (c === delim) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out;
  }

  var ALIASES = {
    title: ['item-name', 'item name', 'product-name', 'product name', 'title', 'item_name', 'name', 'product title'],
    asin: ['asin1', 'asin', 'product-id', 'product id'],
    sku: ['seller-sku', 'seller sku', 'sku', 'merchant-sku', 'msku'],
    channel: ['fulfillment-channel', 'fulfillment channel', 'fulfilment-channel', 'fulfilled by'],
    status: ['status', 'listing status'],
    qty: ['quantity', 'afn-fulfillable-quantity', 'available', 'qty'],
    price: ['price', 'your-price', 'your price'],
    brand: ['brand', 'brand-name', 'brand name']
  };

  function parseReport(text) {
    text = String(text || '').replace(/^﻿/, '');
    var lines = text.split(/\r\n|\n|\r/).filter(function (l) { return l.trim() !== ''; });
    if (!lines.length) return { rows: [], mode: 'empty', columns: [] };
    var first = lines[0];
    var delim = first.indexOf('\t') >= 0 ? '\t' : (first.split(',').length > 2 ? ',' : null);
    var rows = [], map = {}, mode = 'titles', columns = [];
    if (delim) {
      var head = splitLine(first, delim).map(function (h) { return h.trim().toLowerCase(); });
      Object.keys(ALIASES).forEach(function (k) {
        for (var i = 0; i < ALIASES[k].length; i++) {
          var ix = head.indexOf(ALIASES[k][i]);
          if (ix >= 0) { map[k] = ix; break; }
        }
      });
      if (map.title !== undefined) { mode = 'report'; columns = Object.keys(map); }
    }
    if (mode === 'report') {
      for (var i = 1; i < lines.length; i++) {
        var c = splitLine(lines[i], delim);
        var title = (c[map.title] || '').trim();
        if (!title) continue;
        var asin = map.asin !== undefined ? (c[map.asin] || '').trim() : '';
        rows.push({
          title: title,
          asin: /^B0[A-Z0-9]{8}$|^\d{9}[\dX]$/i.test(asin) ? asin.toUpperCase() : '',
          sku: map.sku !== undefined ? (c[map.sku] || '').trim() : '',
          channel: map.channel !== undefined ? (c[map.channel] || '').trim() : '',
          status: map.status !== undefined ? (c[map.status] || '').trim() : '',
          qty: map.qty !== undefined ? (c[map.qty] || '').trim() : '',
          price: map.price !== undefined ? (c[map.price] || '').trim() : '',
          brand: map.brand !== undefined ? (c[map.brand] || '').trim() : ''
        });
      }
    } else {
      lines.forEach(function (l) {
        var m = l.match(/^\s*(B0[A-Z0-9]{8})[\s,;|\t]+(.+)$/i);
        var title = (m ? m[2] : l).trim().replace(/^"|"$/g, '');
        if (title.length < 4) return;
        rows.push({ title: title, asin: m ? m[1].toUpperCase() : '', sku: '', channel: '', status: '', qty: '', price: '', brand: '' });
      });
    }
    return { rows: rows, mode: mode, columns: columns };
  }

  var ORDER = { high: 0, review: 1, check: 2, multipack: 3, clear: 4 };
  function audit(text) {
    var p = parseReport(text);
    var counts = { high: 0, review: 0, check: 0, multipack: 0, clear: 0 };
    var out = p.rows.map(function (r) {
      var c = classify(r.title, { channel: r.channel });
      counts[c.level]++;
      return Object.assign({}, r, c);
    });
    out.sort(function (a, b) { return ORDER[a.level] - ORDER[b.level]; });
    return { rows: out, counts: counts, total: out.length, mode: p.mode, columns: p.columns };
  }

  function daysLeft(now) {
    var d = new Date(DEADLINE + 'T00:00:00');
    return Math.max(0, Math.ceil((d - (now || new Date())) / 86400000));
  }

  function toCsv(rows) {
    var esc = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var head = ['risk', 'asin', 'sku', 'title', 'fulfillment', 'quantity', 'why flagged', 'possible exemption', 'what to do', 'my decision'];
    var body = rows.map(function (r) {
      return [r.level, r.asin, r.sku, r.title, r.channel, r.qty, r.reasons.join('; '), r.exemptions.join('; '), r.actions.join(' | '), r.decision || ''].map(esc).join(',');
    });
    return [head.join(',')].concat(body).join('\r\n');
  }

  var api = { DEADLINE: DEADLINE, classify: classify, parseReport: parseReport, audit: audit, daysLeft: daysLeft, toCsv: toCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BundleRules = api;
})(typeof self !== 'undefined' ? self : this);
