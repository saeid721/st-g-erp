/* =====================================================================
   ST G-ERP - Merchandising order flow (one page, step by step)
   1 Order Info (order + style + commercial + PO x colour x size)   2 TNA (Gantt)
   3 BOM   4 Costing   5 Budget   6 Review & Save
   Woven and knit: the fabric fields, units and the TNA template follow the Fabric Type.
   Save as Draft  -> kept with the order only
   Save Order     -> every PO x colour becomes / updates its own Order Sheet row (server checks everything)
   ===================================================================== */
(function () {
  'use strict';
  var root = document.getElementById('mx');
  if (!root) return;
  var B = JSON.parse(document.getElementById('mx-boot').textContent || '{}');
  var API = '/order-sheet/merch/api';

  /* ------------------------------------------------------------ suppliers (the whole old master)
     mr_supplier holds 3,497 suppliers; the list is fetched once and kept, so the supplier cell of the
     BOM filters as you type. + next to the cell adds a new one without leaving the order. */
  var SUP = null;                       // null = not loaded yet
  function loadSuppliers() {
    if (SUP) return;
    SUP = [];
    fetch(API + '/suppliers', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
      SUP = (d && d.rows) || [];
      var dl = document.getElementById('mxSupList');
      if (dl) {
        dl.innerHTML = SUP.map(function (x) {
          return '<option value="' + esc(x.name) + '">' + esc(x.no + (x.origin ? ' · ' + x.origin : '')) + '</option>';
        }).join('');
      }
    }).catch(function () { SUP = []; });
  }

  /* ------------------------------------------------------------ helpers */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(x) ? 0 : x; };
  var fmt = function (v, d) { var x = num(v); if (Math.abs(x) < 0.5 * Math.pow(10, -d)) x = 0; return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var f0 = function (v) { return fmt(v, 0); }, f2 = function (v) { return fmt(v, 2); }, f3 = function (v) { return fmt(v, 3); };
  var pct = function (a, b) { return b ? a * 100 / b : 0; };
  var toast = function (m, k, t, ms) { if (window.ShToast) ShToast(m, k || 'ok', t || '', ms || 4200); else alert(m); };
  var ask = function (m, o) { return window.ShConfirm ? ShConfirm(m, o || {}) : Promise.resolve(confirm(m)); };
  var TODAY = B.today || new Date().toISOString().slice(0, 10);
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var dmy = function (s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : ''; };
  var pd = function (s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
  var iso = function (d) { return d.toISOString().slice(0, 10); };
  var addDays = function (s, n) { var d = pd(s); if (!d) return ''; d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  var diff = function (a, b) { var x = pd(a), y = pd(b); return x && y ? Math.round((y - x) / 864e5) : 0; };
  var uid = function () { return 'k' + Math.random().toString(36).slice(2, 9); };
  var nameOf = function (list, id) { var x = (list || []).filter(function (r) { return String(r.id) === String(id); })[0]; return x ? (x.name || x.code) : ''; };

  var I = {
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 00-2-2H5a2 2 0 00-2 2v9a2 2 0 002 2h3"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5"/></svg>',
    shirt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 01-8 0z"/></svg>',
    dollar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15 9a3 3 0 00-3-2c-2 0-3 1-3 2.5S10 12 12 12s3 1 3 2.5S14 17 12 17a3 3 0 01-3-2M12 5v2M12 17v2"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    tna: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7 13h3M7 17h3M13 13h4M13 17h4"/></svg>',
    bom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="9" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 7v4M5 16v-2h14v2M12 11v5"/></svg>',
    calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h2M16 15v3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
    hour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2h12M6 22h12M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M12 9v5M12 17v.5"/></svg>',
    lead: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 15l2 2 4-4"/></svg>',
    xl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6M9 13l4 5M13 13l-4 5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5"/></svg>',
    sum: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 5H6l6 7-6 7h12"/></svg>',
    pctg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20h18M5 16l4-5 4 3 6-8"/><path d="M15 6h4v4"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M8 13l4 4 4-4"/></svg>',
    scis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    pack: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10M7.5 5l9 4"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2h9l5 5v15H6z"/><path d="M15 2v6h6M9 13h7M9 17h7"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>'
  };

  /* ------------------------------------------------------------ fixed lists */
  var SECS = [['fabric', 'Main Fabric'], ['accessories', 'Accessories'], ['trims', 'Trims'], ['packaging', 'Packaging'], ['print', 'Print & Embroidery'], ['wash', 'Wash / Special Process']];
  var SEC_NAME = {}; SECS.forEach(function (s) { SEC_NAME[s[0]] = s[1]; });
  var UNITS_FAB = { woven: ['Yds', 'Mtr', 'Kg'], knit: ['Kg', 'Yds', 'Mtr', 'Lbs'] };
  var UNITS = ['Pcs', 'Set', 'Pair', 'Yds', 'Mtr', 'Cone', 'Gross', 'Dzn', 'Kg', 'Roll'];
  var COLORS = { 'navy': '#1f2a5a', 'black': '#111111', 'white': '#ffffff', 'off white': '#f4f1e8', 'ecru': '#efe6d2', 'grey melange': '#9ca3af', 'grey': '#8a8f98', 'gray': '#8a8f98',
    'charcoal': '#36454f', 'olive': '#556b2f', 'khaki': '#c3b091', 'beige': '#d8c3a5', 'stone': '#c8bfae', 'sand': '#c2b280', 'camel': '#c19a6b', 'brown': '#7b4a26',
    'burgundy': '#6d1a36', 'maroon': '#800000', 'red': '#c81e1e', 'pink': '#f472b6', 'orange': '#f97316', 'yellow': '#facc15', 'mustard': '#d4a017', 'green': '#15803d',
    'teal': '#0f766e', 'blue': '#2563eb', 'light blue': '#9ec5e8', 'sky blue': '#87ceeb', 'royal blue': '#1d4ed8', 'indigo': '#2e3a6e', 'dark indigo': '#1f2747',
    'rinse': '#26355e', 'dark wash': '#2f4166', 'mid wash': '#5b7fb0', 'medium wash': '#5b7fb0', 'light wash': '#9db7d6', 'stone wash': '#7d98bd', 'black wash': '#2b2b2b',
    'cream': '#f3ead3', 'purple': '#6b21a8', 'lilac': '#c8a2c8', 'mint': '#98e2c6', 'coral': '#ff7f6e', 'rust': '#b7410e', 'tan': '#d2b48c' };
  var COLOR_NAMES = Object.keys(COLORS).map(function (k) { return k.replace(/\b\w/g, function (c) { return c.toUpperCase(); }); });
  // TNA templates: [group, [[activity, start fraction, end fraction, milestone]]] over the lead time (order date -> ship date)
  var TNA_T = {
    woven: [
      ['Sampling & Development', [['Tech Pack & Order Confirmation', 0, 0.03, 1], ['Lab Dip / Colour Approval', 0.02, 0.10], ['Fit Sample Submission', 0.05, 0.13], ['Fit Sample Approval', 0.13, 0.17, 1]]],
      ['Material', [['Fabric Booking', 0.04, 0.10, 1], ['Trims & Accessories Booking', 0.08, 0.14], ['Fabric In-house', 0.30, 0.44, 1], ['Fabric Test (Shrinkage / Wash / Fastness)', 0.44, 0.48], ['Accessories In-house', 0.36, 0.50]]],
      ['Pre-Production', [['PP Sample Submission', 0.40, 0.46], ['PP Sample Approval', 0.46, 0.50, 1], ['Size Set & Wash Approval', 0.48, 0.53], ['PP Meeting', 0.52, 0.54]]],
      ['Production', [['Cutting', 0.54, 0.70, 1], ['Sewing', 0.57, 0.82, 1], ['Washing', 0.66, 0.86], ['Finishing & Packing', 0.70, 0.92]]],
      ['Shipment', [['Final Inspection', 0.92, 0.95, 1], ['Ex-Factory / Shipment', 0.96, 1, 1]]]],
    knit: [
      ['Sampling & Development', [['Tech Pack & Order Confirmation', 0, 0.03, 1], ['Lab Dip Approval', 0.02, 0.10], ['Fit Sample Submission', 0.05, 0.13], ['Fit Sample Approval', 0.13, 0.17, 1]]],
      ['Material', [['Yarn Booking', 0.04, 0.10, 1], ['Knitting', 0.10, 0.24], ['Dyeing & Finishing', 0.20, 0.34], ['Fabric In-house', 0.30, 0.40, 1], ['Accessories In-house', 0.32, 0.48]]],
      ['Pre-Production', [['PP Sample Submission', 0.38, 0.44], ['PP Sample Approval', 0.44, 0.48, 1], ['Size Set Approval', 0.47, 0.51], ['PP Meeting', 0.50, 0.52]]],
      ['Production', [['Cutting', 0.52, 0.66, 1], ['Print / Embroidery', 0.56, 0.72], ['Sewing', 0.56, 0.84, 1], ['Finishing & Packing', 0.68, 0.92]]],
      ['Shipment', [['Final Inspection', 0.92, 0.95, 1], ['Ex-Factory / Shipment', 0.96, 1, 1]]]]
  };
  // BOM starter lists (names only - consumption, supplier and rate are entered by the merchandiser)
  var BOM_T = {
    woven: [['fabric', 'Shell Fabric', 'Yds'], ['fabric', 'Pocketing Fabric', 'Yds'], ['fabric', 'Interlining / Fusing', 'Yds'],
      ['accessories', 'Main Label', 'Pcs'], ['accessories', 'Size Label', 'Pcs'], ['accessories', 'Care Label', 'Pcs'], ['accessories', 'Button', 'Pcs'],
      ['accessories', 'Zipper', 'Pcs'], ['accessories', 'Sewing Thread', 'Cone'], ['trims', 'Rivet', 'Pcs'], ['trims', 'Waist Patch / Leather Badge', 'Pcs'],
      ['trims', 'Hang Tag', 'Pcs'], ['trims', 'Price Ticket', 'Pcs'], ['packaging', 'Poly Bag', 'Pcs'], ['packaging', 'Carton', 'Pcs'], ['packaging', 'Barcode Sticker', 'Pcs'],
      ['wash', 'Garment Wash', 'Pcs']],
    knit: [['fabric', 'Body Fabric', 'Kg'], ['fabric', 'Rib / Collar', 'Kg'], ['accessories', 'Main Label', 'Pcs'], ['accessories', 'Size Label', 'Pcs'],
      ['accessories', 'Care Label', 'Pcs'], ['accessories', 'Sewing Thread', 'Cone'], ['trims', 'Hang Tag', 'Pcs'], ['trims', 'Neck Tape', 'Mtr'],
      ['packaging', 'Poly Bag', 'Pcs'], ['packaging', 'Carton', 'Pcs'], ['packaging', 'Barcode Sticker', 'Pcs'], ['print', 'Print / Embroidery', 'Pcs']]
  };
  var OTHER = [['print', 'Printing & Embroidery'], ['wash', 'Wash / Special Process'], ['test', 'Testing & Lab Dip'], ['freight', 'Freight (Local)'], ['lc', 'LC / Bank Charge'], ['others', 'Others']];
  var GROUPS = [['fabric', 'Fabric Cost'], ['acc', 'Accessories & Trims Cost'], ['pack', 'Packaging Cost'], ['cm', 'CM (Cut-Make) Cost'], ['other', 'Other Cost']];
  var GCOL = { fabric: '#2563eb', acc: '#14b8a6', pack: '#f59e0b', cm: '#8b5cf6', other: '#94a3b8' };

  /* ------------------------------------------------------------ state */
  function blank() {
    return {
      id: null, state: 'new', linked: 0,
      header: { buyer_id: '', order_no: '', order_date: TODAY, season: '', ship_start: '', ship_end: '', currency: 'USD', incoterm: 'FOB',
        order_status: 'Confirmed', style_no: '', style_name: '', item_id: '', item_category: '', garment_type: '', fabric_type: 'woven',
        merchandiser_id: '', size_set: 'S,M,L,XL,2XL', image_path: '', fob: '', cm_per_pcs: '', sewing_smv: '', finishing_smv: '',
        extra_pct: B.default_extra != null ? B.default_extra : 3, remarks: '',
        company_no: (B.oe || {}).default_company || '', our_ref: '', our_ref_no: '', year: '', ordersourcetype_no: '',
        buyerdept_no: '', acc_holder_no: '', qty_unit: 'Pcs', close_date: '', hourly_prod: '', prod_efficiency: '',
        budgeted_mp: '', lc_basis: '', paymentterm_no: '', pack_no: '', cm_uom: 'Per Pcs', local_agent_no: '' },
      pos: [newPO()], tna: [], proc: defProc(), docs: [], legacy: false,
      bom: { head: { bom_no: '', bom_date: TODAY, version: '1.0', status: 'Draft', basis: 'Per Pcs', allow: 3, remarks: '' }, lines: [] },
      costing: { head: { date: TODAY, exch: '', markup: 5, target_fob: '', smv: '', eff: 60, overhead: 0, profit: 8, version: 'V1', cpm: B.cpm || '' }, lines: [], other: {} },
      budget: { lines: [], notes: '', factory_id: '' },
      notes: ''
    };
  }
  function newPO() { return { po_no: '', ship_date: '', fob: '', country: '', remarks: '', colors: [newColor()] }; }
  function newColor() { return { color: '', color_code: '', swatch: '#cbd5e1', sizes: {} }; }

  var S = blank(), step = 'order', dirty = false, pendingImage = null, pendDocs = {}, ui = { bomTab: 'all', budTab: 'details', gScale: 'week', costTab: 'fabric' };
  var STEPS = [['order', 'Order Info'], ['tna', 'TNA'], ['bom', 'BOM'], ['costing', 'Costing'], ['budget', 'Budget'], ['save', 'Review & Save']];

  function sizes() { return String(S.header.size_set || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function fab() { return S.header.fabric_type === 'knit' ? 'knit' : 'woven'; }
  function setPath(path, val) {
    var ks = path.split('.'), o = S;
    for (var i = 0; i < ks.length - 1; i++) { var k = ks[i]; if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; }
    o[ks[ks.length - 1]] = val;
  }
  function getPath(path) { return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, S); }
  function markDirty() { dirty = true; }
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ------------------------------------------------------------ order totals */
  function colorHasSizes(c) { return sizes().some(function (s) { return num((c.sizes || {})[s]) > 0; }); }
  function colorQty(c) {
    // a colour typed with sizes adds up across sizes; one imported from the old system has no size
    // breakdown, so it keeps the quantity the PO itself carried.
    if (colorHasSizes(c)) return sizes().reduce(function (a, s) { return a + num((c.sizes || {})[s]); }, 0);
    return num(c.qty);
  }
  function poQty(po) { return (po.colors || []).reduce(function (a, c) { return a + colorQty(c); }, 0); }
  function orderQty() { return S.pos.reduce(function (a, p) { return a + poQty(p); }, 0); }
  function orderValue() { return S.pos.reduce(function (a, p) { return a + poQty(p) * num(p.fob || S.header.fob); }, 0); }
  function allColors() { var seen = {}, out = []; S.pos.forEach(function (p) { (p.colors || []).forEach(function (c) { var k = (c.color || '').trim(); if (k && !seen[k.toUpperCase()]) { seen[k.toUpperCase()] = 1; out.push(c); } }); }); return out; }

  /* ------------------------------------------------------------ BOM / costing / budget maths */
  function bomPer(l) { return num(l.cons) / (S.bom.head.basis === 'Per Dozen' ? 12 : 1); }
  function bomReq(l) { return bomPer(l) * (1 + num(l.allow) / 100); }
  function bomAmt(l) { return bomReq(l) * num(l.rate); }
  function bomSec(sec) { return S.bom.lines.filter(function (l) { return l.sec === sec; }).reduce(function (a, l) { return a + bomAmt(l); }, 0); }
  function costReq(l) { return num(l.cons) * (1 + num(l.wastage) / 100); }
  function costAmt(l) { return costReq(l) * num(l.rate); }
  function costSec(secs) { return S.costing.lines.filter(function (l) { return secs.indexOf(l.sec) >= 0; }).reduce(function (a, l) { return a + costAmt(l); }, 0); }
  function cmCost() { var h = S.costing.head, e = num(h.eff); return e ? num(h.smv) * num(h.cpm) / (e / 100) : 0; }
  function otherCost() { return OTHER.reduce(function (a, o) { return a + num(S.costing.other[o[0]]); }, 0); }
  function costing() {
    var h = S.costing.head, fabric = costSec(['fabric']), acc = costSec(['accessories', 'trims']), pack = costSec(['packaging']), cm = cmCost(), other = otherCost();
    var sub = fabric + acc + pack + cm + other, over = sub * num(h.overhead) / 100, total = sub + over;
    var markup = total * num(h.markup) / 100, profit = total * num(h.profit) / 100, quoted = total + markup + profit;
    var target = num(h.target_fob || S.header.fob);
    return { fabric: fabric, acc: acc, pack: pack, cm: cm, other: other, over: over, total: total, markup: markup, profit: profit, quoted: quoted,
      target: target, earned: target ? target - (fabric + acc + pack + other) : 0 };
  }
  function budCost(l) { return num(l.rate) && l.cons !== '' && l.cons != null && !isNaN(parseFloat(l.cons)) ? num(l.cons) * (1 + num(l.wastage) / 100) * num(l.rate) : num(l.cost); }
  function budActual(l) {
    if (!l.key) return null;
    if (l.key === 'cm') return cmCost();
    if (l.key.indexOf('o:') === 0) return num(S.costing.other[l.key.slice(2)]);
    var c = S.costing.lines.filter(function (x) { return x.id === l.key; })[0];
    return c ? costAmt(c) : null;
  }
  function budget() {
    var g = {}; GROUPS.forEach(function (x) { g[x[0]] = { b: 0, a: 0 }; });
    S.budget.lines.forEach(function (l) { var t = g[l.grp] || g.other; t.b += budCost(l); var a = budActual(l); t.a += a == null ? 0 : a; });
    var total = 0, act = 0; GROUPS.forEach(function (x) { total += g[x[0]].b; act += g[x[0]].a; });
    return { g: g, total: total, actual: act };
  }

  /* ------------------------------------------------------------ chrome (steps / side / footer) */
  function stepHtml() {
    var idx = STEPS.map(function (s) { return s[0]; }).indexOf(step);
    return STEPS.map(function (s, i) {
      return '<button type="button" class="mx-step' + (i === 0 ? ' first' : '') + (s[0] === step ? ' on' : '') + (i < idx ? ' done' : '') + '" data-step="' + s[0] + '"><i>' + (i + 1) + '</i>' + s[1] + '</button>';
    }).join('');
  }
  function stateBadge() {
    if (!S.id) return '<span class="mx-state">New order — not saved</span>';
    if (S.state === 'confirmed') return '<span class="mx-state confirmed">● Saved · ' + S.linked + ' row(s) in Order Sheet</span>';
    return '<span class="mx-state draft">● Draft #' + S.id + ' — not in Order Sheet yet</span>';
  }
  function build() {
    root.removeAttribute('data-loading');
    root.innerHTML =
      '<div class="mx-top"><div class="mx-steps" id="mxSteps"></div>' +
        '<div class="mx-side"><span id="mxState"></span><input class="mx-open" id="mxOpen" placeholder="Open a saved order: style / order no / buyer…" autocomplete="off">' +
        '<button type="button" class="mx-b" data-act="orders" title="Every order - pick one and the form fills with its POs, colours and sizes">' + I.box + ' All Orders</button>' +
        '<button type="button" class="mx-b" data-act="all" title="Order, TNA, BOM, Costing and Budget on one page">' + I.layers + ' All Sections</button>' +
        '<button type="button" class="mx-b" data-act="new">' + I.plus + ' New</button></div></div>' +
      '<div class="mx-quick" id="mxQuick"></div>' +
      '<div id="mxPane"></div>' +
      '<div class="mx-foot" id="mxFoot"></div>' +
      '<datalist id="mxColorList">' + COLOR_NAMES.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
      '<datalist id="mxGarments">' + (B.garments || []).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
      '<datalist id="mxSupList"></datalist>' +
      '<datalist id="mxSeasons">' + ['SS26', 'AW26', 'SS27', 'AW27', 'SS28', 'Spring 27', 'Summer 27', 'Fall 27', 'Holiday 27'].map(function (c) { return '<option value="' + c + '">'; }).join('') + '</datalist>' +
      '<input type="file" id="mxXlIn" accept=".xlsx,.xlsm" hidden>';
    var place = function () { var c = document.querySelector('.content') || root; var r = c.getBoundingClientRect(); var f = $('#mxFoot'); if (f) { f.style.left = Math.max(0, r.left) + 'px'; } };
    place(); window.addEventListener('resize', place); setTimeout(place, 400);
    wireGlobal();
    loadSuppliers();
  }
  function chrome() {
    $('#mxSteps').innerHTML = stepHtml();
    $('#mxState').innerHTML = stateBadge();
    $('#mxQuick').innerHTML = step === 'order'
      ? '<button type="button" class="mx-qb tna" data-step="tna">' + I.tna + ' TNA</button><button type="button" class="mx-qb bom" data-step="bom">' + I.bom + ' BOM</button><button type="button" class="mx-qb cost" data-step="costing">' + I.calc + ' Costing</button>'
      : '';
    foot();
  }
  function pill(icon, label, val) { return '<span class="mx-pill">' + icon + label + ': <b>' + val + '</b></span>'; }
  function foot() {
    var p = '', c, idx = STEPS.map(function (s) { return s[0]; }).indexOf(step);
    if (step === 'all') {
      var ncA = 0; S.pos.forEach(function (x) { ncA += (x.colors || []).length; });
      p = pill(I.box, 'PO', S.pos.length) + pill(I.layers, 'Colour', ncA) + pill(I.shirt, 'Qty', f0(orderQty()) + ' Pcs') +
        pill(I.dollar, 'Order Value', f2(orderValue()) + ' ' + esc(S.header.currency || 'USD')) +
        pill(I.sum, 'BOM Cost / Pcs', f3(S.bom.lines.reduce(function (a, l) { return a + bomAmt(l); }, 0)));
    } else if (step === 'order' || step === 'save') {
      var nc = 0; S.pos.forEach(function (x) { nc += (x.colors || []).length; });
      p = pill(I.box, 'Total PO', S.pos.length) + pill(I.layers, 'Total Color', nc) + pill(I.shirt, 'Total Qty', f0(orderQty()) + ' Pcs') +
        pill(I.dollar, 'Order Value', f2(orderValue()) + ' ' + esc(S.header.currency || 'USD'));
    } else if (step === 'tna') {
      var st = tnaStats(); p = pill(I.lead, 'Activities', st.n) + pill(I.check, 'Completed', st.done) + pill(I.alert, 'Delayed', st.late) + pill(I.cal, 'Lead time', st.lead + ' days');
    } else if (step === 'bom') {
      p = pill(I.box, 'Fabric Cost', f3(bomSec('fabric'))) + pill(I.tag, 'Accessories Cost', f3(bomSec('accessories') + bomSec('trims'))) +
        pill(I.pack, 'Packaging Cost', f3(bomSec('packaging'))) + pill(I.sum, 'Total BOM Cost', f3(S.bom.lines.reduce(function (a, l) { return a + bomAmt(l); }, 0)) + ' USD');
    } else if (step === 'costing') {
      c = costing(); p = pill(I.sum, 'Total Cost', f3(c.total)) + pill(I.target, 'Quoted FOB', f3(c.quoted)) + pill(I.dollar, 'Target FOB', c.target ? f3(c.target) : '—') + pill(I.chart, 'Earned CM', c.target ? f3(c.earned) : '—');
    } else if (step === 'budget') {
      var b = budget(), q = orderQty(); p = pill(I.sum, 'Budget / Pcs', f3(b.total)) + pill(I.dollar, 'Order Budget', f2(b.total * q) + ' USD') + pill(I.target, 'Target FOB', f3(num(S.header.fob)));
    }
    var saveLbl = { order: 'Save Order', tna: 'Save TNA', bom: 'Save BOM', costing: 'Save Costing', budget: 'Save Budget', save: 'Save Order', all: 'Save Order' }[step];
    var reports = S.id ? '<button type="button" class="mx-b" data-act="bom-report" data-v="1" title="BOM report with rate and value">' + I.doc + ' BOM (price)</button>' +
      '<button type="button" class="mx-b" data-act="bom-report" data-v="0" title="BOM report without any rate">' + I.doc + ' BOM (no price)</button>' +
      '<a class="mx-b" target="_blank" rel="noopener" href="/order-sheet/merch/' + S.id + '/bom-report?prices=1&pdf=1" title="The same report as a PDF file">' + I.down + ' PDF</a>' +
      '<a class="mx-b" target="_blank" rel="noopener" href="/order-sheet/merch/' + S.id + '/sheet" title="PO-wise / size-wise order sheet with sign-off">' + I.doc + ' Order Sheet</a>' : '';
    $('#mxFoot').innerHTML = (step === 'all' ? '' : '<button type="button" class="mx-b" data-act="back"' + (idx === 0 ? ' disabled' : '') + '>' + I.back + ' Back</button>' +
      (idx < STEPS.length - 1 ? '<button type="button" class="mx-b" data-act="next">Next ' + I.next + '</button>' : '')) +
      '<span class="sp"></span>' + p + '<span class="sp"></span>' + reports +
      (B.can_edit ? '<button type="button" class="mx-b soft big" data-act="draft">' + I.save + ' Save as Draft</button>' +
        (step === 'order' || step === 'all' ? '<button type="button" class="mx-b grn big" data-act="savenew">' + I.plus + ' Save &amp; New</button>' : '') +
        '<button type="button" class="mx-b pri big" data-act="saveStep">' + I.save + ' ' + saveLbl + '</button>' : '<span class="mx-mute">Read-only for your role</span>');
  }
  // this page has its own date handling: no extra Today / ‹ › buttons from the global helpers
  function noDateExtras(el) { $$('input[type=date]', el).forEach(function (d) { d.setAttribute('data-dn-ready', '1'); d.setAttribute('data-today-btn', '1'); }); }
  function go(s) { if (!s || s === step) return; step = s; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); autoLink(); }
  /* 16-Dec-2026 (owner): what is entered once comes by itself on the later steps. Only an EMPTY step of an order made
     here is filled; nothing typed is replaced and nothing is saved until Save is pressed. */
  function autoLink() {
    if (!B.can_edit || S.costRule === false) return;
    var on = function (s) { return step === s || step === 'all'; }, h = S.header, end = h.ship_end || h.ship_start;
    if (on('tna') && S.ordSt && S.ordSt.approved && !S.ordSt.legacy && !S.tna.length && end) tplAuto();
    if (on('bom') && bomOpen() && !S.bom.lines.length && S.costing.lines.length) bomFromCosting();
    if (on('costing') && !S.costing.lines.length && S.bom.lines.length) copyFromBom();
    if (on('budget') && !S.budget.lines.length && S.costing.lines.length && budOpen()) budFromCosting();
  }
  function bomFromCosting() {
    var dz = S.bom.head.basis === 'Per Dozen' ? 12 : 1;
    S.bom.lines = S.costing.lines.map(function (l) {
      return { sec: l.sec, code: l.code || '', desc: l.desc || '', constr: '', supplier: l.supplier || '', color: l.color || '', width: l.width || '', weight: l.weight || '', spec: l.spec || '',
        cons: l.cons === '' || l.cons == null ? '' : String(Math.round(num(l.cons) * dz * 10000) / 10000), allow: l.wastage === '' || l.wastage == null ? 0 : l.wastage, unit: l.unit, rate: l.rate, remarks: '' };
    });
    markDirty(); render(); toast(S.bom.lines.length + ' line(s) came from the Costing. Put the actual consumption and save.', 'ok', 'BOM filled from the Costing', 5000);
  }
  function allPane() {
    var nav = [['1', 'Order Info', 'mxAS1'], ['2', 'TNA', 'mxAS2'], ['3', 'BOM', 'mxAS3'], ['4', 'Costing', 'mxAS4'],
               ['5', 'Budget', 'mxAS5'], ['6', 'Review', 'mxAS6']];
    var block = function (id, no, name, html) {
      return '<div class="mx-allsec" id="' + id + '"><div class="mx-allh"><i>' + no + '</i>' + name + '</div>' + html + '</div>';
    };
    return '<div class="mx-allnav"><b style="font-size:12.5px;color:#475569">Jump to:</b>' +
      nav.map(function (n) { return '<a href="#' + n[2] + '">' + n[0] + '. ' + n[1] + '</a>'; }).join('') +
      '<span style="flex:1"></span><button type="button" class="mx-b sm" data-act="steps">' + I.back + ' Step by step</button></div>' +
      block('mxAS1', '1', 'Order Info', orderPane()) + block('mxAS2', '2', 'TNA', tnaPane()) +
      block('mxAS3', '3', 'BOM', bomPane()) + block('mxAS4', '4', 'Costing', costPane()) +
      block('mxAS5', '5', 'Budget', budPane()) + block('mxAS6', '6', 'Review &amp; Save', reviewPane());
  }
  function render() {
    if (step !== 'tna' && step !== 'all') tnaPreOff();
    chrome();
    var P = $('#mxPane');
    var html = step === 'all' ? allPane() : { order: orderPane, tna: tnaPane, bom: bomPane, costing: costPane, budget: budPane, save: reviewPane }[step]();
    // label text (with its * and hint) stays on one line above the box
    P.innerHTML = html.replace(/<label( class="[^"]*")?>([^<]+)(<em>\*<\/em>)?(\s*<small>[^<]*<\/small>)?/g, '<label$1><span class="lt">$2$3$4</span>');
    noDateExtras(P);
    if (step === 'order' || step === 'all') orderCalc();
    if (step === 'tna' || step === 'all') tnaDraw();
    if (step === 'bom' || step === 'all') bomCalc();
    if (step === 'costing' || step === 'all') costCalc();
    if (step === 'budget' || step === 'all') budCalc();
  }

  /* ------------------------------------------------------------ shared bits */
  function opt(list, val, empty, key, lab) {
    key = key || 'id'; lab = lab || 'name';
    return (empty != null ? '<option value="">' + esc(empty) + '</option>' : '') + (list || []).map(function (r) {
      var v = typeof r === 'object' ? r[key] : r, t = typeof r === 'object' ? r[lab] : r;
      return '<option value="' + esc(v) + '"' + (String(v) === String(val == null ? '' : val) ? ' selected' : '') + '>' + esc(t) + '</option>';
    }).join('');
  }
  function inp(path, attrs) { var v = getPath(path); return '<input data-b="' + path + '" value="' + esc(v == null ? '' : v) + '"' + (attrs || '') + '>'; }
  function ro(label, val) { return '<label>' + label + '<div class="mx-ro" title="' + esc(val) + '">' + (esc(val) || '<span class="mx-mute">—</span>') + '</div></label>'; }
  function picHtml() {
    var sw = allColors().slice(0, 4).map(function (c) { return '<i style="background:' + esc(c.swatch || '#ccc') + '" title="' + esc(c.color) + '"></i>'; }).join('');
    var img = pendingImage ? pendingImage.url : (S.header.image_path ? '/static/' + S.header.image_path : '');
    return '<div class="mx-pic"><label class="im" title="Click to choose the style picture">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<span>' + I.shirt + '<br>Style picture<br><small>click to add · PNG / JPG / WEBP · 5 MB</small></span>') +
      '<input type="file" accept="image/png,image/jpeg,image/webp" data-act="pic"></label>' + (sw ? '<div class="sw">' + sw + '</div>' : '') + '</div>';
  }
  function infoPanel(title, extra) {
    var h = S.header;
    return '<div class="mx-p"><div class="mx-ph">' + title + '</div><div class="mx-f g4">' +
      ro('Buyer', nameOf(B.buyers, h.buyer_id)) + ro('Order No. (Non-PO)', h.order_no) + ro('Style No.', h.style_no) + ro('Season', h.season) +
      ro('Item Category', h.item_category) + ro('Style Name', h.style_name) + ro('Garment Type', h.garment_type) + ro('Fabric Type', fab() === 'knit' ? 'Knit' : 'Woven') +
      (extra || '') + '</div></div>';
  }

  /* ============================================================ STEP 1: ORDER INFO */
  function orderPane() {
    var h = S.header, presets = B.size_sets || {}, cur = Object.keys(presets).filter(function (k) { return presets[k] === h.size_set; })[0] || '';
    /* 13-Dec-2026: compact layout - garment photo top right, three columns (Order Information | Style + Commercial | Order Entry) */
    return orderLadder() + '<div class="mx-headpic">' + picHtml() + '</div>' +
      '<div class="mx-row nc3' + (S.legacy ? '' : ' op4') + '">' +
      '<div class="mx-p"><div class="mx-ph">Order Information</div><div class="mx-f g2">' +
        '<label>Buyer <em>*</em><span class="mx-pick"><select data-b="header.buyer_id" data-re="1">' + opt(B.buyers, h.buyer_id, 'Select buyer') + '</select><button type="button" class="mx-ic plus" data-act="buyer-add" title="Add a new buyer">' + I.plus + '</button></span></label>' +
        '<label>Order No. (Non-PO)' + inp('header.order_no', ' placeholder="e.g. PRK-2026-0456"') + '</label>' +
        '<label>Order Date <em>*</em>' + inp('header.order_date', ' type="date"') + '</label>' +
        '<label>Ship Window From' + inp('header.ship_start', ' type="date"') + '</label>' +
        '<label>Season' + inp('header.season', ' list="mxSeasons" placeholder="SS27"') + '</label>' +
        '<label>Currency<select data-b="header.currency">' + opt(['USD', 'EUR', 'GBP', 'BDT'], h.currency) + '</select></label>' +
        '<label>Incoterm<select data-b="header.incoterm">' + opt(['FOB', 'FCA', 'CFR', 'CIF', 'EXW', 'DDP'], h.incoterm, '—') + '</select></label>' +
        '<label>Ship Window To' + inp('header.ship_end', ' type="date"') + '</label>' +
        '<label>Status<select data-b="header.order_status" class="st-' + esc((h.order_status || '').replace(/\s/g, '')) + '">' + opt(B.statuses, h.order_status) + '</select></label>' +
        '<label>Merchandiser<select data-b="header.merchandiser_id">' + opt(B.merch, h.merchandiser_id, 'Not set') + '</select></label>' +
        '<label class="span2">Remarks' + inp('header.remarks', ' placeholder="Any note for this order"') + '</label>' +
      '</div></div>' +
      '<div class="mx-stack"><div class="mx-p"><div class="mx-ph">Style &amp; Item Details</div><div class="mx-f g2">' +
        '<label>Style No. <em>*</em>' + inp('header.style_no', ' placeholder="Style number"') + '</label>' +
        '<label>Style Name' + inp('header.style_name', ' placeholder="e.g. 5 Pocket Denim Pant"') + '</label>' +
        '<label>Item (Order Sheet) <em>*</em><select data-b="header.item_id">' + opt(B.items, h.item_id, 'Select item') + '</select></label>' +
        '<label>Item Category<select data-b="header.item_category">' + opt(B.categories, h.item_category, 'Select') + '</select></label>' +
        '<label>Garment Type' + inp('header.garment_type', ' list="mxGarments" placeholder="Pant / Shirt / T-Shirt"') + '</label>' +
        '<label>Fabric Type<span class="mx-seg"><button type="button" data-act="fab" data-v="woven" class="' + (fab() === 'woven' ? 'on' : '') + '">Woven</button><button type="button" data-act="fab" data-v="knit" class="' + (fab() === 'knit' ? 'on' : '') + '">Knit</button></span></label>' +
      '</div></div>' +
      '<div class="mx-p"><div class="mx-ph">Commercial <small>— goes to every Order Sheet row of this order</small></div><div class="mx-f g2">' +
        '<label>FOB / Pcs (' + esc(h.currency || 'USD') + ')' + inp('header.fob', ' inputmode="decimal" placeholder="0.00"') + '</label>' +
        '<label>CM / Pcs (USD) <em>*</em>' + inp('header.cm_per_pcs', ' inputmode="decimal" placeholder="0.00"') + '</label>' +
        '<label>Sewing SMV <em>*</em>' + inp('header.sewing_smv', ' inputmode="decimal" placeholder="0.00"') + '</label>' +
        '<label>Finishing SMV' + inp('header.finishing_smv', ' inputmode="decimal" placeholder="optional"') + '</label>' +
        '<label>Cut Allowance %' + inp('header.extra_pct', ' inputmode="decimal"') + '</label>' +
      '</div></div></div>' + orderEntryPanel('g2') + procPanel() + '</div>' +
      '<div class="mx-pobar"><h3 style="white-space:nowrap">PO – Color &amp; Size</h3>' +
        '<label>Size Set <select id="mxPreset" class="mx-sizes">' + opt(Object.keys(presets), cur, 'Custom') + '</select></label>' +
        '<input id="mxSizeTxt" value="' + esc(h.size_set) + '" style="width:200px" title="Sizes separated by commas"><button type="button" class="mx-b sm" data-act="sizes">Apply</button>' +
        '<button type="button" class="mx-b pri" data-act="po-add">' + I.plus + ' Add PO</button>' +
        '<button type="button" class="mx-b pur" data-act="po-import" title="Excel with PO No, Color and sizes">' + I.up + ' Import PO sheet</button><button type="button" class="mx-b sm" data-act="po-blank">Blank PO sheet</button>' +
        '<button type="button" class="mx-b sm" data-act="po-collapse">' + I.chev + ' Collapse All</button><button type="button" class="mx-b sm" data-act="po-expand">' + I.chev + ' Expand All</button></div>' +
      '<div id="mxPOs">' + S.pos.map(poHtml).join('') + '</div>';
  }
  /* ------------------------------------------------------------ Order Process + Documents (16-Dec-2026)
     The steps this order goes through and, for outside work, the one company that does it. erp/orderproc.py checks the same. */
  function steps() { return B.steps || []; }
  function stepOf(c) { return steps().filter(function (p) { return p.code === c; })[0] || { code: c, name: c, sort: 75 }; }
  function defProc() { return (B.steps_default || []).map(function (c) { return { code: c, supplier_no: null, supplier_name: null }; }); }
  function procRows() {
    var ed = B.can_edit;
    return S.proc.map(function (r, i) {
      var p = r.code ? stepOf(r.code) : null;
      return '<tr data-op="' + i + '"><td class="h"' + (ed ? ' draggable="true" title="Drag to move"' : '') + '>⠿</td><td class="n">' + (i + 1) + '</td>' +
        '<td class="s" tabindex="0" data-act="op-pick"><b>▾</b>' + (p ? esc(p.name) : '<i>Select process *</i>') + '</td>' +
        '<td class="x">' + (ed ? '<button type="button" data-act="op-del" title="Remove">×</button>' : '') + '</td></tr>' +
        (p && p.outside ? '<tr class="cr" data-op="' + i + '"><td></td><td></td><td class="s c" tabindex="0" colspan="2" data-act="op-co" title="' + esc(r.supplier_name || '') + '">' +
          '<b>▾</b>' + (r.supplier_name ? esc(r.supplier_name) : '<i>Select company *</i>') + '</td></tr>' : '');
    }).join('');
  }
  function docRows() {
    return (B.doc_kinds || []).map(function (k) {
      var d = S.docs.filter(function (x) { return x.kind === k.kind; })[0] || {}, n = d.now, q = pendDocs[k.kind];
      var sub = q ? '<small title="' + esc(q.name) + '">' + esc(q.name) + '</small><small class="w">saved with the order</small>'
        : n ? '<small title="' + esc(n.file_name + ' · ' + (n.uploaded_by || '') + ' ' + (n.uploaded_at || '').slice(0, 16)) + '">' + esc(n.file_name) + '</small><small>v' + n.version +
            (d.old || []).map(function (o) { return ' · <a href="/order-docs/file/' + o.id + '" target="_blank" title="' + esc(o.file_name) + '">v' + o.version + '</a>'; }).join('') + '</small>' : '';
      return '<tr><td>' + esc(k.name) + sub + '</td><td class="bt">' + (n ? '<a class="bk" href="/order-docs/file/' + n.id + '" target="_blank">View</a>' : '') +
        (B.can_edit ? '<button type="button" data-act="doc-up" data-k="' + k.kind + '">' + (n || q ? 'Update' : 'Upload') + '</button>' : (n ? '' : '—')) + '</td></tr>';
    }).join('');
  }
  function procPanel() {
    if (S.legacy) return '';
    return '<div class="mx-p mx-op4" id="mxOP"><div class="mx-ph">Order Process <em>*</em></div><table><colgroup><col style="width:18px"><col style="width:24px"><col><col style="width:24px"></colgroup><tbody id="mxOPb">' + procRows() + '</tbody></table>' +
      (B.can_edit ? '<div class="ab"><button type="button" class="add" data-act="op-all">Select Process</button><button type="button" class="add p" data-act="op-add" title="Add row">+</button></div>' : '') +
      '<div class="mx-ph" style="margin-top:14px">Documents</div><table class="dc"><tbody id="mxDC">' + docRows() + '</tbody></table></div>';
  }
  function procDraw() { var b = $('#mxOPb'); if (b) b.innerHTML = procRows(); }
  function docDraw() { var b = $('#mxDC'); if (b) b.innerHTML = docRows(); }
  /* any step may be left out; only the factory steps cannot be the wrong way round (erp/flow.misplaced) */
  var SEQ = ['cutting', 'input', 'sewing', 'finin', 'poly', 'pack'];
  function procBad(list) {
    var last = -1;
    for (var i = 0; i < list.length; i++) {
      var k = SEQ.indexOf(list[i].code); if (k < 0) continue;
      if (k < last) return stepOf(list[i].code).name + ' comes before ' + stepOf(SEQ[last]).name + '.';
      last = k;
    }
    return '';
  }
  /* where a clicked step goes: last, or before the first factory step that can only come after it */
  function procSlot(codes, code) {
    var k = SEQ.indexOf(code);
    if (k >= 0) for (var i = 0; i < codes.length; i++) if (SEQ.indexOf(codes[i]) > k) return i;
    return codes.length;
  }
  function procSet(i, code) {
    var r = { code: code, supplier_no: null, supplier_name: null }, so = stepOf(code).sort, was = S.proc[i].code, l = S.proc.slice();
    l[i] = r;
    var at = i;
    if (!was || procBad(l)) {                                       // a new row, or it cannot stand there: its usual place
      S.proc.splice(i, 1); at = S.proc.length;
      for (var j = 0; j < S.proc.length; j++) if (S.proc[j].code && stepOf(S.proc[j].code).sort > so) { at = j; break; }
      S.proc.splice(at, 0, r);
    } else S.proc = l;                                              // changed in its own place; drag to move it
    markDirty(); procDraw();
    if (stepOf(code).outside) { var co = $('#mxOPb tr.cr[data-op="' + at + '"] .c'); if (co) companyPick(co, at); }
  }
  var ddl = null;
  function ddClose() {
    if (!ddl) return;
    ddl.remove(); ddl = null; document.removeEventListener('mousedown', ddOut, true);
    $$('#mxOP .on, #mxTplSel.on').forEach(function (x) { x.classList.remove('on'); });
  }
  function ddOut(e) { if (ddl && !ddl.contains(e.target)) ddClose(); }
  function ddOpen(cell, find, pick, plus) {
    ddClose(); cell.classList.add('on');
    var rc = cell.getBoundingClientRect();
    ddl = document.createElement('div'); ddl.className = 'mx-opdd';
    ddl.innerHTML = '<div class="f"><input placeholder="Search" autocomplete="off">' + (plus ? '<button type="button" title="New process">+</button>' : '') + '</div><div class="l"></div>';
    if (rc.width > 228) ddl.style.width = rc.width + 'px';
    ddl.style.left = Math.max(8, Math.min(rc.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - 236)) + 'px';
    ddl.style.top = (rc.bottom + window.scrollY + 3) + 'px';
    document.body.appendChild(ddl);
    var q = ddl.querySelector('input'), box = ddl.querySelector('.l'), rows = [], at = 0;
    var paint = function () {
      var r = find(q.value.trim().toLowerCase()); rows = r.slice(0, 60); at = 0;
      box.innerHTML = rows.length ? rows.map(function (x, i) { return '<p data-i="' + i + '"' + (i ? '' : ' class="a"') + '>' + esc(x.name) + '</p>'; }).join('') +
        (r.length > 60 ? '<p class="m">' + (r.length - 60) + ' more, type to search</p>' : '') : '<p class="m">Nothing found</p>';
    };
    var mark = function () { $$('p[data-i]', box).forEach(function (p, i) { p.classList.toggle('a', i === at); if (i === at) p.scrollIntoView({ block: 'nearest' }); }); };
    var take = function (i) { var x = rows[i]; if (!x) return; ddClose(); pick(x); };
    q.addEventListener('input', paint);
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') ddClose();
      else if (e.key === 'Enter') { e.preventDefault(); take(at); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); mark(); }
    });
    box.addEventListener('click', function (e) { var p = e.target.closest('p[data-i]'); if (p) take(+p.dataset.i); });
    if (plus) ddl.querySelector('.f button').addEventListener('click', function () { ddClose(); plus(); });
    paint(); q.focus();
    document.addEventListener('mousedown', ddOut, true);
  }
  function processPick(cell, i) {
    var r = S.proc[i]; if (!r || !B.can_edit) return;
    ddOpen(cell, function (t) {
      return steps().filter(function (p) { return (p.code === r.code || !S.proc.some(function (x) { return x.code === p.code; })) && (!t || p.name.toLowerCase().indexOf(t) >= 0); });
    }, function (p) { if (p.code !== r.code) procSet(i, p.code); }, function () { newProcess(i); });
  }
  function companyPick(cell, i) {
    var r = S.proc[i]; if (!r || !B.can_edit) return;
    ddOpen(cell, function (t) { return (SUP || []).filter(function (x) { return !t || x.name.toLowerCase().indexOf(t) >= 0; }); },
      function (x) { r.supplier_no = String(x.no); r.supplier_name = x.name; markDirty(); procDraw(); });
  }
  /* every process in one pop-up: each click gives the next number, a second click takes it out */
  function processAll() {
    if (!B.can_edit) return;
    var sel = S.proc.filter(function (r) { return r.code; }).map(function (r) { return r.code; });
    var ov = document.createElement('div'); ov.className = 'mx-pm mx-pall';
    ov.innerHTML = '<div class="mx-pm-b" style="width:620px"><div class="mx-pm-h"><b>Order Process</b></div>' +
      '<div class="pf"><input placeholder="Search" autocomplete="off"><button type="button" data-x="new" title="New process">+</button></div>' +
      '<div class="pl"></div><div class="pr"></div>' +
      '<div class="mx-pm-a"><button type="button" class="mx-b" data-x="clear" style="margin-right:auto">Clear</button><button type="button" class="mx-b" data-x="no">Cancel</button><button type="button" class="mx-b pri" data-x="ok">Done</button></div></div>';
    document.body.appendChild(ov);
    var q = ov.querySelector('input'), box = ov.querySelector('.pl'), line = ov.querySelector('.pr');
    var paint = function () {
      var t = q.value.trim().toLowerCase(), l = steps().filter(function (p) { return !t || p.name.toLowerCase().indexOf(t) >= 0; });
      box.innerHTML = l.length ? l.map(function (p) {
        var n = sel.indexOf(p.code) + 1;
        return '<button type="button" data-c="' + esc(p.code) + '" class="' + (n ? 'y' : '') + '"><i>' + (n || '') + '</i>' + esc(p.name) + (p.outside ? '<small>Outside</small>' : '') + '</button>';
      }).join('') : '<p>Nothing found</p>';
      line.innerHTML = sel.length ? sel.map(function (c, i) { return '<span><b>' + (i + 1) + '</b> ' + esc(stepOf(c).name) + '</span>'; }).join(' → ') : 'Click the processes in the order the work goes.';
    };
    var tap = function (c) { var at = sel.indexOf(c); if (at >= 0) sel.splice(at, 1); else sel.splice(procSlot(sel, c), 0, c); paint(); };
    var key = function (e) { if (e.key === 'Escape' && $$('.mx-pm').length === 1) close(); };
    var close = function () { ov.remove(); document.removeEventListener('keydown', key); };
    document.addEventListener('keydown', key);
    q.addEventListener('input', paint);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = box.querySelector('button'); if (b && q.value.trim()) { tap(b.dataset.c); q.value = ''; paint(); } } });
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-c]'); if (b) { tap(b.dataset.c); return; }
      var x = (e.target.closest('[data-x]') || {}).dataset; x = x && x.x;
      if (e.target === ov || x === 'no') close();
      else if (x === 'clear') { sel = []; paint(); }
      else if (x === 'new') newProcess(-1, function (code) { q.value = ''; tap(code); });
      else if (x === 'ok') {
        S.proc = sel.map(function (c) { return S.proc.filter(function (r) { return r.code === c; })[0] || { code: c, supplier_no: null, supplier_name: null }; });
        close(); markDirty(); procDraw();
        var m = S.proc.map(function (r) { return !!(stepOf(r.code).outside && !r.supplier_no); }).indexOf(true);       // its company comes next
        if (m >= 0) companyPick($('#mxOPb tr.cr[data-op="' + m + '"] .c'), m);
      }
    });
    paint(); setTimeout(function () { q.focus(); }, 40);
  }
  function newProcess(i, then) {
    var ov = document.createElement('div'); ov.className = 'mx-pm';
    ov.innerHTML = '<div class="mx-pm-b" style="width:400px"><div class="mx-pm-h"><b>New process</b></div><div class="mx-pm-f">' +
      '<label>Process name *<input id="npN" maxlength="40" autocomplete="off"></label>' +
      '<label>Work type *<select id="npT"><option value="1">Outside (send and receive)</option><option value="">In-house</option></select></label>' +
      '<label>Usual place in the flow<select id="npA">' + steps().filter(function (p) { return p.code !== 'input'; }).map(function (p) { return '<option value="' + esc(p.code) + '">After ' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
      '</div><div class="mx-pm-a"><button type="button" class="mx-b" data-x="no">Cancel</button><button type="button" class="mx-b pri" data-x="ok">Save</button></div></div>';
    document.body.appendChild(ov);
    var key = function (e) { if (e.key === 'Escape') close(); };
    var close = function () { ov.remove(); document.removeEventListener('keydown', key); };
    document.addEventListener('keydown', key);
    setTimeout(function () { ov.querySelector('#npN').focus(); }, 40);
    var send = function () {
      var b = ov.querySelector('[data-x=ok]'); if (b.disabled) return; b.disabled = true;
      fetch(API + '/process', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: ov.querySelector('#npN').value, outside: !!ov.querySelector('#npT').value, after: ov.querySelector('#npA').value }) })
        .then(function (r) { return r.json(); }).then(function (d) {
          b.disabled = false;
          if (!d.ok) { toast(d.msg || 'Not saved.', 'error', 'New process', 6000); return; }
          B.steps = d.steps; close(); toast(d.msg, 'ok', 'New process'); if (then) then(d.code); else procSet(i, d.code);
        }).catch(function () { b.disabled = false; toast('Could not reach the server.', 'error', 'New process'); });
    };
    ov.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'npN') { e.preventDefault(); send(); } });
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.dataset.x === 'no') close(); else if (e.target.dataset.x === 'ok') send(); });
  }
  function procDrag() {
    var from = -1, clear = function () { $$('#mxOP .ov').forEach(function (x) { x.classList.remove('ov'); }); };
    root.addEventListener('dragstart', function (e) {
      var h = e.target.closest && e.target.closest('#mxOP .h'); if (!h) return;
      from = +h.closest('tr').dataset.op; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(from));
    });
    root.addEventListener('dragover', function (e) { var tr = from >= 0 && e.target.closest('#mxOP tr[data-op]'); if (!tr) return; e.preventDefault(); clear(); tr.classList.add('ov'); });
    root.addEventListener('dragend', function () { from = -1; clear(); });
    root.addEventListener('drop', function (e) {
      var tr = from >= 0 && e.target.closest('#mxOP tr[data-op]'); if (!tr) return; e.preventDefault();
      var to = +tr.dataset.op, l = S.proc.slice(), x = l.splice(from, 1)[0]; l.splice(to, 0, x); from = -1; clear();
      var bad = procBad(l); if (bad) { toast(bad, 'warn', 'Order Process'); return; }
      S.proc = l; markDirty(); procDraw();
    });
  }
  function docPick(kind) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = '.pdf,.jpg,.jpeg,.png,.webp,.xlsx,.xls,.csv,.docx,.doc,.zip';
    i.addEventListener('change', function () {
      var f = i.files && i.files[0]; if (!f) return;
      if (f.size > 20 * 1024 * 1024) { toast('The file must be 20 MB or smaller.', 'error', 'Documents'); return; }
      pendDocs[kind] = f; docDraw();
      if (S.id) uploadDocs();
    });
    i.click();
  }
  /* files chosen before the first save wait here and go up right after it */
  function uploadDocs() {
    var ks = Object.keys(pendDocs); if (!ks.length || !S.id) return Promise.resolve();
    var k = ks[0], fd = new FormData(), id = S.id; fd.append('kind', k); fd.append('file', pendDocs[k]); delete pendDocs[k];
    return fetch('/order-docs/' + id + '/upload', { method: 'POST', credentials: 'same-origin', body: fd })
      .then(function (r) { return r.json().catch(function () { return { ok: false, msg: 'Server error (' + r.status + ')' }; }); })
      .then(function (d) {
        if (d.ok) { if (S.id === id) S.docs = d.docs; toast(d.msg, 'ok', 'Documents'); } else toast(d.msg || 'The file was not saved.', 'error', 'Documents', 8000);
        docDraw();
      }, function () { toast('Could not reach the server - the file was not saved.', 'error', 'Documents', 8000); docDraw(); })
      .then(uploadDocs);
  }
  /* Order Entry (Order Information): Job No, company, LC / payment and IE fields */
  function orderEntryPanel(cols) {
    var h = S.header, P = B.oe || {}, L = P.lists || {}, bno = (P.buyer_no || {})[h.buyer_id];
    var depts = (L.buyerdept_no || []).filter(function (d) { return !bno || d.buyer_no === bno || String(d.id) === String(h.buyerdept_no); });
    var dept = (L.buyerdept_no || []).filter(function (d) { return String(d.id) === String(h.buyerdept_no); })[0];
    var ref = h.our_ref || '';
    return '<div class="mx-p" style="margin-bottom:12px"><div class="mx-ph">Order Entry <small>— Job No is given when the order is first saved with its company</small></div><div class="mx-f ' + (cols || 'g5') + '">' +
      ro('Job No', ref || 'New') +
      '<label>Beneficiary Company <em>*</em><select data-b="header.company_no">' + opt(P.companies, h.company_no, 'Select') + '</select></label>' +
      '<label>Order Type<select data-b="header.ordersourcetype_no">' + opt(L.ordersourcetype_no, h.ordersourcetype_no, 'Select') + '</select></label>' +
      '<label>Buyer Dept.<select data-b="header.buyerdept_no" data-re="1">' + opt(depts, h.buyerdept_no, depts.length ? 'Select' : 'No dept for this buyer') + '</select></label>' +
      ro('Dept. Code', dept ? dept.code : '') +
      '<label>A/C Holder<select data-b="header.acc_holder_no">' + opt(L.acc_holder_no, h.acc_holder_no, 'Select') + '</select></label>' +
      '<label>LC Basis<select data-b="header.lc_basis">' + opt(P.lc_basis, h.lc_basis, 'Select') + '</select></label>' +
      '<label>Pay Term<select data-b="header.paymentterm_no">' + opt(L.paymentterm_no, h.paymentterm_no, 'Select') + '</select></label>' +
      '<label>Pack Type<select data-b="header.pack_no">' + opt(L.pack_no, h.pack_no, 'Select') + '</select></label>' +
      '<label>Local Agent<select data-b="header.local_agent_no">' + opt(L.local_agent_no, h.local_agent_no, 'None') + '</select></label>' +
      '<label>CM Uom<select data-b="header.cm_uom">' + opt(P.cm_uom, h.cm_uom) + '</select></label>' +
      '<label>Unit<select data-b="header.qty_unit">' + opt(P.qty_unit, h.qty_unit) + '</select></label>' +
      '<label>Productivity / Hr' + inp('header.hourly_prod', ' inputmode="decimal" placeholder="pcs"') + '</label>' +
      '<label>Efficiency %' + inp('header.prod_efficiency', ' inputmode="decimal" placeholder="0 - 100"') + '</label>' +
      '<label>Man Power' + inp('header.budgeted_mp', ' inputmode="numeric"') + '</label>' +
      '<label>Close Date' + inp('header.close_date', ' type="date"') + '</label>' +
    '</div></div>';
  }
  function poHtml(po, pi) {
    var sz = sizes(), locked = (po.colors || []).some(function (c) { return c.in_production; });
    return '<div class="mx-po' + (po._closed ? ' closed' : '') + '" data-pi="' + pi + '">' +
      '<div class="mx-poh"><button type="button" class="mx-chev" data-act="po-toggle" title="Show / hide">' + I.chev + '</button><b class="lbl">PO:</b>' +
        '<input class="pono" data-b="pos.' + pi + '.po_no" value="' + esc(po.po_no) + '" placeholder="PO No.">' +
        '<span class="kv">PO Qty: <span class="qpill" data-c="poq-' + pi + '">0 Pcs</span></span>' +
        '<span class="kv">Ship Date: <input type="date" data-b="pos.' + pi + '.ship_date" value="' + esc(po.ship_date) + '"></span>' +
        '<span class="kv">Country: <input class="fob" data-b="pos.' + pi + '.country" value="' + esc(po.country) + '" maxlength="60" style="width:100px;text-align:left"></span>' +
        '<span class="kv">FOB: <input class="fob" data-b="pos.' + pi + '.fob" value="' + esc(po.fob) + '" inputmode="decimal" placeholder="' + esc(S.header.fob || '0.00') + '"> <small>' + esc(S.header.currency || 'USD') + '</small></span>' +
        '<span class="kv">Remarks: <input class="rem" style="width:130px" data-b="pos.' + pi + '.remarks" value="' + esc(po.remarks) + '" placeholder="e.g. 1st Shipment"></span>' +
        '<span class="sp"></span><button type="button" class="mx-ic" data-act="po-copy" title="Duplicate this PO (colours &amp; quantities)">' + I.copy + '</button>' +
        '<button type="button" class="mx-ic" data-act="po-edit" title="Edit">' + I.edit + '</button>' +
        '<button type="button" class="mx-ic del" data-act="po-del" title="' + (locked ? 'Production is already entered for this PO' : 'Delete this PO') + '"' + (locked ? ' disabled style="opacity:.35"' : '') + '>' + I.del + '</button></div>' +
      '<div class="mx-pob"><div class="mx-tw"><table class="mx-t"><thead><tr><th rowspan="2">SL</th><th rowspan="2" class="l" style="min-width:300px">Color</th>' +
        '<th colspan="' + Math.max(1, sz.length) + '">Size-wise Quantity (Pcs)</th><th rowspan="2">Total (Pcs)</th><th rowspan="2">Ratio %</th><th rowspan="2">Action</th></tr>' +
        '<tr>' + (sz.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') || '<th>—</th>') + '</tr></thead><tbody>' +
        (po.colors || []).map(function (c, ci) {
          return '<tr data-ci="' + ci + '"><td class="sl">' + (ci + 1) + '</td><td class="l"><div class="colcell">' +
            '<input type="color" class="sw" data-b="pos.' + pi + '.colors.' + ci + '.swatch" value="' + esc(c.swatch || '#cbd5e1') + '" title="Colour swatch">' +
            '<input class="ci" data-b="pos.' + pi + '.colors.' + ci + '.color" value="' + esc(c.color) + '" list="mxColorList" placeholder="Colour name">' +
            '<input class="ci cc" data-b="pos.' + pi + '.colors.' + ci + '.color_code" value="' + esc(c.color_code) + '" placeholder="Code">' +
            (c.in_production ? '<span class="lock" title="Production is entered for this colour - it cannot be removed">in production</span>' : '') + '</div></td>' +
            ((sz.length && (colorHasSizes(c) || !num(c.qty)))
              ? sz.map(function (s) { return '<td><input class="ci n size-in" inputmode="numeric" data-b="pos.' + pi + '.colors.' + ci + '.sizes.' + s + '" value="' + esc((c.sizes || {})[s] || '') + '"></td>'; }).join('')
              : '<td colspan="' + Math.max(1, sz.length) + '" class="l"><input class="ci n size-in" inputmode="numeric" data-b="pos.' + pi + '.colors.' + ci + '.qty" value="' + esc(c.qty || '') + '" style="width:110px" title="Quantity of this colour (the old system kept no size breakdown)">' +
                ' <span class="mx-mute">colour total — size breakdown not in the old system</span></td>') +
            '<td class="tpcs" data-c="ct-' + pi + '-' + ci + '">0</td><td data-c="cr-' + pi + '-' + ci + '">0.00%</td>' +
            '<td style="white-space:nowrap"><button type="button" class="mx-ic" data-act="color-edit" title="Edit">' + I.edit + '</button>' +
            '<button type="button" class="mx-ic del" data-act="color-del" title="' + (c.in_production ? 'Production is entered - cannot remove' : 'Remove colour') + '"' + (c.in_production ? ' disabled style="opacity:.35"' : '') + '>' + I.del + '</button></td></tr>';
        }).join('') + '</tbody><tfoot><tr><td></td><td class="l" data-c="pot-' + pi + '">Total (PO)</td>' +
        (sz.map(function (s, si) { return '<td data-c="ps-' + pi + '-' + si + '">0</td>'; }).join('') || '<td></td>') +
        '<td data-c="pt-' + pi + '">0</td><td>100.00%</td><td></td></tr></tfoot></table></div>' +
        '<button type="button" class="mx-b add" data-act="color-add" style="margin-top:6px">' + I.plus + ' Add Color</button></div></div>';
  }
  function orderCalc() {
    var sz = sizes();
    S.pos.forEach(function (po, pi) {
      var pt = poQty(po), card = $('.mx-po[data-pi="' + pi + '"]'); if (!card) return;
      var set = function (k, v) { var el = $('[data-c="' + k + '"]', card); if (el) el.textContent = v; };
      set('poq-' + pi, f0(pt) + ' Pcs'); set('pt-' + pi, f0(pt)); set('pot-' + pi, 'Total (' + (po.po_no || 'PO ' + (pi + 1)) + ')');
      sz.forEach(function (s, si) { set('ps-' + pi + '-' + si, f0((po.colors || []).reduce(function (a, c) { return a + num((c.sizes || {})[s]); }, 0))); });
      (po.colors || []).forEach(function (c, ci) { var t = colorQty(c); set('ct-' + pi + '-' + ci, f0(t)); set('cr-' + pi + '-' + ci, f2(pct(t, pt)) + '%'); });
    });
    foot();
  }
  function applySizes(txt) {
    var list = String(txt || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!list.length) { toast('Enter the sizes separated by commas, e.g. S,M,L,XL', 'warn', 'Size set'); return; }
    var up = {}, dup = list.filter(function (s) { var k = s.toUpperCase(); if (up[k]) return true; up[k] = 1; return false; });
    if (dup.length) { toast('Size ' + dup[0] + ' is entered twice.', 'warn', 'Size set'); return; }
    var lost = 0; S.pos.forEach(function (p) { (p.colors || []).forEach(function (c) { Object.keys(c.sizes || {}).forEach(function (s) { if (list.indexOf(s) < 0 && num(c.sizes[s])) lost += num(c.sizes[s]); }); }); });
    var go2 = function () {
      S.header.size_set = list.join(','); S.pos.forEach(function (p) { (p.colors || []).forEach(function (c) { var n = {}; list.forEach(function (s) { if (c.sizes && c.sizes[s] != null) n[s] = c.sizes[s]; }); c.sizes = n; }); });
      markDirty(); render();
    };
    if (lost) ask(f0(lost) + ' pcs are entered in sizes that are not in the new size set. Remove them?', { title: 'Change size set', yes: 'Change', kind: 'warn' }).then(function (ok) { if (ok) go2(); });
    else go2();
  }
  function autoCode(name) {
    var w = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!w.length) return '';
    return (w.length > 1 ? w.map(function (x) { return x[0]; }).join('').slice(0, 4) : w[0].slice(0, 3)).toUpperCase();
  }
  function autoSwatch(name) {
    var n = String(name || '').trim().toLowerCase(); if (!n) return null;
    if (COLORS[n]) return COLORS[n];
    var keys = Object.keys(COLORS).sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < keys.length; i++) if (n.indexOf(keys[i]) >= 0) return COLORS[keys[i]];
    return null;
  }

  /* ============================================================ STEP 2: TNA */
  function tnaStatus(a) {
    if (a.aend) return 'Completed';
    if (a.astart) return a.pend && TODAY > a.pend ? 'Delayed' : 'InProgress';
    if (a.pend && TODAY > a.pend) return 'Delayed';
    return 'Pending';
  }
  var ST_LABEL = { Completed: 'Completed', InProgress: 'In Progress', Pending: 'Pending', Delayed: 'Delayed' };
  function tnaActs() { return S.tna.filter(function (a) { return a.kind !== 'group'; }); }
  function tnaStats() {
    var acts = tnaActs(), n = acts.length, c = { Completed: 0, InProgress: 0, Pending: 0, Delayed: 0 }, lo = '', hi = '';
    acts.forEach(function (a) { c[tnaStatus(a)]++; var p = a.pstart || a.pend, e = a.pend || a.pstart; if (p && (!lo || p < lo)) lo = p; if (e && (!hi || e > hi)) hi = e; });
    return { n: n, c: c, done: c.Completed, late: c.Delayed, lo: lo, hi: hi, lead: lo && hi ? diff(lo, hi) + 1 : 0 };
  }
  function tnaGenerate() {
    var h = S.header, start = h.order_date || TODAY, end = h.ship_end || h.ship_start;
    if (!end) { toast('Set the Ship Window (Order Info) first - the TNA is planned back from the shipment date.', 'warn', 'Ship window needed', 6000); return; }
    var lead = diff(start, end);
    if (lead < 14) { toast('The lead time from the order date to shipment is only ' + lead + ' days. Check the Order Date and Ship Window.', 'warn', 'Lead time', 6000); return; }
    var make = function () {
      var out = [];
      TNA_T[fab()].forEach(function (g) {
        out.push({ kind: 'group', name: g[0] });
        g[1].forEach(function (a) {
          var s = Math.round(a[1] * lead), e = Math.max(s, Math.round(a[2] * lead));
          out.push({ kind: 'act', name: a[0], pstart: addDays(start, s), pend: addDays(start, e), astart: '', aend: '', remark: '', resp: '', ms: !!a[3] });
        });
      });
      S.tna = out; markDirty(); render();
      toast('TNA planned for ' + lead + ' days (' + dmy(start) + ' → ' + dmy(end) + '), ' + (fab() === 'knit' ? 'knit' : 'woven') + ' template. Adjust any date.', 'ok', 'TNA loaded', 5000);
    };
    if (tnaActs().some(function (a) { return a.astart || a.aend; })) ask('Replace the current TNA? Actual dates already entered will be lost.', { title: 'Load TNA', yes: 'Replace', kind: 'warn' }).then(function (ok) { if (ok) make(); });
    else make();
  }
  /* ------------------------------------------------------------ dates from a template (16-Dec-2026, erp/tnatpl.py)
     The TNA list stays as it is. A template only gives its dates to the activities that are in both; nothing is added from it
     and what does not match is left alone. Plan date = ship date - days before ship. [activity no, our name, 'start' / 'end'
     when the template knows only that side] */
  var TPL_MAP = [[82, /^fabric booking/], [22, /^(trims|accessories).*booking/], [66, /^fabric in-?\s?house/], [23, /^(accessories|trims).*in-?\s?house/],
    [62, /^fit sample submission/], [29, /^fit sample approval/], [30, /^pp.*sample submission/], [31, /^pp.*sample approval/], [91, /^pp meeting/],
    [25, /^cutting/, 'start'], [93, /^sewing/, 'start'], [97, /^finishing/, 'start'], [118, /^washing/, 'end'], [17, /^final inspection/], [18, /^ex-?\s?factory/]];
  function tplShip() { return S.header.ship_start || S.header.ship_end || ''; }
  function tplName() { var a = S.tna.filter(function (x) { return x.tpl; })[0]; return a ? a.tpl : ''; }
  function tplLocked() { return !!(S.tnaSt && S.tnaSt.status_no > 1); }
  function tplCan() {
    if (!orderOk() || !S.id) { toast('Get the order approved by a Merch Manager first.', 'error', 'TNA is locked', 6000); return false; }
    if (tplLocked()) { toast('This TNA is approved. Send it back from the TNA Register to change the plan.', 'warn', 'TNA is approved', 6000); return false; }
    return B.can_edit;
  }
  function tplDates(a) {                                            // plan dates of one matched activity
    var ship = tplShip(), d = ship && a.lead !== '' && a.lead != null ? addDays(ship, -a.lead) : '';
    if (a.part === 'start') a.pstart = d; else if (a.part === 'end') a.pend = d; else { a.pend = d; a.pstart = d ? addDays(d, -(a.span || 0)) : ''; }
  }
  function tplPlan() {                                              // the ship date was changed in Order Info
    var ch = false;
    S.tna.forEach(function (a) { if (!a.tpl) return; var o = a.pstart + a.pend; tplDates(a); if (a.pstart + a.pend !== o) ch = true; });
    return ch;
  }
  function tplTyped(a, f) {                                         // a plan date typed over a template date is kept
    var ship = tplShip(), k = a.part === 'start' ? 'pstart' : 'pend';
    if (a.part && f !== k) return;
    a.lead = a[k] && ship ? diff(a[k], ship) : '';
    if (!a.part) a.span = a.pstart && a.pend ? Math.max(0, diff(a.pstart, a.pend)) : 0;
  }
  function tnaBlank() {                                             // our own activity list, no dates
    var out = [];
    TNA_T[fab()].forEach(function (g) {
      out.push({ kind: 'group', name: g[0] });
      g[1].forEach(function (a) { out.push({ kind: 'act', name: a[0], pstart: '', pend: '', astart: '', aend: '', remark: '', resp: '', ms: !!a[3] }); });
    });
    return out;
  }
  function tplFill(rows, t) {                                       // -> how many activities got a date
    var n = 0, low = function (x) { return String(x || '').trim().toLowerCase(); };
    rows.forEach(function (a) {
      if (a.kind === 'group') return;
      var m = TPL_MAP.filter(function (x) { return x[1].test(low(a.name)); })[0];
      var l = t.lines.filter(function (x) { return low(x.name) === low(a.name); })[0] || (m && t.lines.filter(function (x) { return x.act === m[0]; })[0]);
      if (a.tpl) { if (a.part !== 'end') a.pstart = ''; if (a.part !== 'start') a.pend = ''; if (a.auto) { a.astart = ''; if (a.part !== 'start') a.aend = ''; } ['tpl', 'lead', 'act', 'auto', 'part', 'span'].forEach(function (k) { delete a[k]; }); }
      if (!l) return;
      a.tpl = t.name; a.lead = l.lead; a.act = l.act; a.auto = l.auto || ''; a.part = m && m[0] === l.act && m[2] || ''; a.span = 0; n++;
      tplDates(a);
    });
    return n;
  }
  function tplPre() { return B.can_edit && !S.legacy && (!S.tna.length || S.tnaPre) && !(S.id && orderOk()); }
  function tplView() {                                              // before the approval: the list with the dates of the chosen template, not saved
    var t = (B.tna_tpl || []).filter(function (x) { return x.name === S.tplWant; })[0];
    S.tna = tnaBlank(); S.tnaPre = true; if (t) tplFill(S.tna, t);
  }
  function tnaPreOff() { if (S.tnaPre) { S.tna = []; S.tnaPre = false; } }
  function tplOpen(cell) {
    if (!(tplPre() || tplCan())) return;
    ddOpen(cell, function (q) { return (B.tna_tpl || []).filter(function (t) { return !q || t.name.toLowerCase().indexOf(q) >= 0; }); }, function (t) { tplPick(t.id); });
  }
  function tplPick(id) {
    var t = (B.tna_tpl || []).filter(function (x) { return x.id === id; })[0];
    if (!t) { render(); return; }
    if (tplPre()) {                                                 // before the approval: a choice and its plan, no TNA yet
      S.tplWant = t.name; markDirty(); render();
      if (!tplShip()) toast('Give the Ship Window in Order Info to see the plan dates.', 'warn', 'TNA Template', 5000);
      return;
    }
    if (!tplCan()) { render(); return; }
    if (!tplShip()) { toast('Set the Ship Window (Order Info) first.', 'warn', 'Ship date needed', 6000); render(); return; }
    tplLoad(t);
  }
  function tplLoad(t) {
    if (!S.tna.length) S.tna = tnaBlank();
    var n = tplFill(S.tna, t), all = tnaActs().length, have = diff(S.header.order_date || TODAY, tplShip());
    markDirty(); render();
    toast(n + ' of ' + all + ' activities got their date from the template. The others are left as they were.', 'ok', 'TNA', 6000);
    if (t.days > have) toast('This template needs ' + t.days + ' days, the order has ' + have + '. Some plan dates are before the order date.', 'warn', 'TNA', 7000);
  }
  function tplAuto() {                                              // the template chosen before the approval
    var own = (B.tna_tpl || []).filter(function (t) { return t.name === S.tplWant; })[0];
    if (own) tplLoad(own);
  }
  function tplSave() {
    var ship = tplShip(), g = '', lines = [];
    S.tna.forEach(function (a) {
      if (a.kind === 'group') { g = a.name; return; }
      var d = a.part === 'start' ? a.pstart : a.pend || a.pstart;
      if (d && ship) lines.push({ name: a.name, grp: g, lead: diff(d, ship), act: a.act, auto: a.auto || '' });
    });
    if (!lines.length) { toast('No activity has a plan date to save.', 'warn', 'TNA Template'); return; }
    promptBox('Save as Template', 'Activities and days before ship are kept under this name', [{ k: 'name', label: 'Template name *', value: tplName() }], 'Save').then(function (v) {
      if (!v) return;
      var send = function (rep) {
        fetch(API + '/tna-template', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: v.name, lines: lines, replace: rep }) })
          .then(function (r) { return r.json(); }).then(function (d) {
            if (d.exists) {
              ask('"' + v.name + '" is already there. Replace it? Orders already planned do not change.', { title: 'TNA Template', yes: 'Replace', kind: 'warn' }).then(function (ok) { if (ok) send(true); });
              return;
            }
            if (!d.ok) { toast(d.msg || 'Not saved.', 'error', 'TNA Template', 6000); return; }
            B.tna_tpl = d.templates; toast(d.msg, 'ok', 'TNA Template'); render();
          }).catch(function () { toast('Could not reach the server.', 'error', 'TNA Template'); });
      };
      send(false);
    });
  }
  function tnaPane() {
    var pre = tplPre(); if (pre) tplView();
    var h = S.header, tp = !S.legacy, edP = !pre && !(tplName() && tplLocked());
    if (edP && B.can_edit && orderOk() && tplPlan()) markDirty();     // the ship date was changed in Order Info
    var st = tnaStats(), nm = pre ? S.tplWant || '' : tplName(), can = pre || (B.can_edit && orderOk() && !!S.id && !tplLocked());
    var off = function (a, f) { return pre || (f[0] === 'p' ? !edP : !!a.auto && !(a.part === 'start' && f === 'aend')); };
    var k = function (cls, icon, label, big, small) { return '<div class="mx-k ' + cls + '"><div class="ki">' + icon + '</div><div><span>' + label + '</span><b>' + big + '</b><small>' + small + '</small></div></div>'; };
    var pc = function (n) { return st.n ? f2(pct(n, st.n)) + ' %' : '—'; };
    var body = S.tna.length ? '' : '<tr><td colspan="9" class="mx-mute" style="padding:26px">No TNA yet — press <b>Load TNA</b> to plan it from the order date to the ship date (' + (fab() === 'knit' ? 'knit' : 'woven') + ' template), or add activities.</td></tr>';
    var gno = 0, ano = 0, closed = false;
    S.tna.forEach(function (a, i) {
      if (a.kind === 'group') {
        gno++; ano = 0; closed = !!a._closed;
        body += '<tr class="grp' + (closed ? ' closed' : '') + '" data-ti="' + i + '"><td class="l"><button type="button" class="tg" data-act="tg-toggle">' + I.chev + '</button>' + gno + '</td>' +
          '<td class="l" colspan="6"><input class="ci" style="font-weight:800" data-b="tna.' + i + '.name" value="' + esc(a.name) + '"' + (pre ? ' readonly' : '') + '></td><td></td>' +
          '<td style="white-space:nowrap">' + (pre ? '' : '<button type="button" class="mx-ic" data-act="tna-addin" title="Add an activity to this group">' + I.plus + '</button><button type="button" class="mx-ic del" data-act="tna-delgrp" title="Delete the group and its activities">' + I.del + '</button>') + '</td></tr>';
        return;
      }
      ano++;
      var s = tnaStatus(a);
      body += '<tr data-ti="' + i + '"' + (closed ? ' class="mx-hide"' : '') + '><td class="sl">' + (gno || '') + '.' + ano + '</td>' +
        '<td class="l"><input class="ci" data-b="tna.' + i + '.name" value="' + esc(a.name) + '" title="' + esc(a.name) + '"' + (pre ? ' readonly' : '') + '></td>' +
        ['pstart', 'pend', 'astart', 'aend'].map(function (f) { var au = f[0] === 'a' && a.auto && !(a.part === 'start' && f === 'aend'); return off(a, f) ? '<td class="c mx-ad"' + (au ? ' title="Comes by itself: ' + esc((B.tna_auto || {})[a.auto] || '') + '"' : '') + '>' + (a[f] ? dmy(a[f]) : au ? 'Auto' : '—') + '</td>' : '<td><input type="date" class="ci c" data-b="tna.' + i + '.' + f + '" value="' + esc(a[f]) + '"></td>'; }).join('') +
        '<td data-st="' + i + '"><span class="mx-badge ' + s + '">' + ST_LABEL[s] + '</span></td>' +
        '<td><input class="ci" data-b="tna.' + i + '.remark" value="' + esc(a.remark) + '" placeholder="-"' + (pre ? ' readonly' : '') + '></td>' +
        '<td style="white-space:nowrap">' + (pre ? '' : '<button type="button" class="mx-ic" data-act="tna-edit" title="Edit">' + I.edit + '</button><button type="button" class="mx-ic del" data-act="tna-del" title="Delete">' + I.del + '</button>') + '</td></tr>';
    });
    return (pre ? '' : tnaLock()) +
      (tp ? '<div class="mx-p mx-tpl"><div class="f" style="margin:0 0 16px"><label>TNA Template<span id="mxTplSel" class="tp' + (can ? '' : ' off') + '" tabindex="0"' + (can ? ' data-act="tpl-open"' : '') + '><b>▾</b>' + (nm ? esc(nm) : 'Select template') + '</span></label>' +
        (!pre && can && S.tna.length ? '<button type="button" class="mx-b pri" data-act="tpl-save">Save as Template</button>' : '') +
        (pre ? '<span class="st">' + (nm ? 'Save keeps this choice. The TNA can be changed after the order is approved.' : 'Choose now, or after the order is approved.') + '</span>' : '') + '</div></div>' : '') +
      '<div class="mx-p" style="margin-bottom:12px"><div class="mx-f g8" style="align-items:end">' +
        ro('Buyer', nameOf(B.buyers, h.buyer_id)) + ro('Order No.', h.order_no) + ro('Style No.', h.style_no) + ro('Item', h.style_name || nameOf(B.items, h.item_id)) +
        ro('Season', h.season) + ro('Order Qty', f0(orderQty())) + ro('Ship Window', (dmy(h.ship_start) || '?') + ' - ' + (dmy(h.ship_end) || '?')) +
        (pre ? '' : '<label>&nbsp;<button type="button" class="mx-b pri" data-act="tna-load" style="height:38px;justify-content:center">' + I.tna + ' Load TNA</button></label>') + '</div></div>' +
      '<div class="mx-kpis" style="grid-template-columns:repeat(5,minmax(0,1fr))" id="mxTnaK">' +
        k('blue', I.lead, 'Total Lead Time', st.lead + ' Days', st.lo ? dmy(st.lo) + ' - ' + dmy(st.hi) : 'not planned') +
        k('green', I.check, 'Completed', st.c.Completed + ' / ' + st.n, pc(st.c.Completed)) + k('amber', I.clock, 'In Progress', st.c.InProgress + ' / ' + st.n, pc(st.c.InProgress)) +
        k('', I.hour, 'Pending', st.c.Pending + ' / ' + st.n, pc(st.c.Pending)) + k('red', I.alert, 'Delayed', st.c.Delayed + ' / ' + st.n, pc(st.c.Delayed)) + '</div>' +
      '<div class="mx-tnab mx-tna"><div class="mx-p" style="padding:8px 10px"><div class="mx-ph">TNA Activity List<span class="sp"></span>' +
        '<button type="button" class="mx-b pri sm" data-act="tna-add">' + I.plus + ' Add Activity</button><button type="button" class="mx-b sm" data-act="tna-addgrp">' + I.plus + ' Group</button>' +
        '<button type="button" class="mx-b sm" data-act="tna-expand">' + I.chev + ' Expand All</button><button type="button" class="mx-b sm" data-act="tna-collapse">' + I.chev + ' Collapse All</button>' +
        '<button type="button" class="mx-b sm" data-act="tna-xl">' + I.xl + ' Export Excel</button></div>' +
        '<div class="mx-tw" id="mxTnaList"><table class="mx-t"><thead><tr><th>SL</th><th class="l" style="min-width:190px">Activity</th><th>Plan Start</th><th>Plan End</th><th>Actual Start</th><th>Actual End</th><th>Status</th><th>Remark</th><th>Action</th></tr></thead>' +
        '<tbody>' + body + '</tbody></table></div></div>' +
        '<div class="mx-p mx-gantt" style="padding:8px 10px"><div class="mx-ph">TNA Gantt Chart<span class="sp"></span><span class="mx-gseg">' + ['day', 'week', 'month'].map(function (s) { return '<button type="button" data-act="g-scale" data-v="' + s + '" class="' + (ui.gScale === s ? 'on' : '') + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '</button>'; }).join('') + '</span>' +
        '<button type="button" class="mx-ic" data-act="g-left" title="Earlier">‹</button><button type="button" class="mx-ic" data-act="g-right" title="Later">›</button></div><div class="mx-tw mx-gs" id="mxGantt"></div></div></div>' +
      '<div class="mx-p" style="margin-top:12px"><div class="mx-ph">Milestones</div><div class="mx-ms" id="mxMs"></div></div>';
  }
  function tnaDraw() {
    var st = tnaStats(), g = $('#mxGantt'); if (!g) return;
    S.tna.forEach(function (a, i) { if (a.kind === 'group') return; var c = $('[data-st="' + i + '"]'); if (c) { var s = tnaStatus(a); c.innerHTML = '<span class="mx-badge ' + s + '">' + ST_LABEL[s] + '</span>'; } });
    var k = $('#mxTnaK');
    if (k) { var pc = function (n) { return st.n ? f2(pct(n, st.n)) + ' %' : '—'; }; var vals = $$('.mx-k', k);
      var setK = function (i, big, small) { if (vals[i]) { vals[i].querySelector('b').textContent = big; vals[i].querySelector('small').textContent = small; } };
      setK(0, st.lead + ' Days', st.lo ? dmy(st.lo) + ' - ' + dmy(st.hi) : 'not planned'); setK(1, st.c.Completed + ' / ' + st.n, pc(st.c.Completed));
      setK(2, st.c.InProgress + ' / ' + st.n, pc(st.c.InProgress)); setK(3, st.c.Pending + ' / ' + st.n, pc(st.c.Pending)); setK(4, st.c.Delayed + ' / ' + st.n, pc(st.c.Delayed)); }
    if (!st.lo) { g.innerHTML = '<div class="mx-mute" style="padding:30px;text-align:center">The chart appears when the activities have plan dates.</div>'; msDraw(); foot(); return; }
    var lo = addDays(st.lo < TODAY && diff(st.lo, TODAY) < 400 ? st.lo : st.lo, -3), hi = addDays(st.hi > TODAY ? st.hi : TODAY, 5);
    var px = { day: 26, week: 9, month: 3.4 }[ui.gScale], days = diff(lo, hi) + 1, W = Math.max(days * px, g.clientWidth || 400);
    var X = function (d) { return diff(lo, d) * px; };
    // month header
    var mh = '', d = lo;
    while (d <= hi) {
      var m = pd(d), end = iso(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0))); if (end > hi) end = hi;
      mh += '<div style="width:' + ((diff(d, end) + 1) * px) + 'px">' + MON[m.getUTCMonth()] + ' ' + m.getUTCFullYear() + '</div>';
      d = addDays(end, 1);
    }
    var dh = '';
    if (ui.gScale === 'day') { for (var i = 0; i < days; i++) dh += '<div style="width:' + px + 'px">' + pd(addDays(lo, i)).getUTCDate() + '</div>'; }
    else { var stp = ui.gScale === 'week' ? 7 : 14; for (var j = 0; j < days; j += stp) dh += '<div style="width:' + (Math.min(stp, days - j) * px) + 'px">' + ('0' + pd(addDays(lo, j)).getUTCDate()).slice(-2) + '</div>'; }
    var rows = '', grp = null, closed = false;
    var span = function (from) { var lo2 = '', hi2 = ''; for (var x = from + 1; x < S.tna.length && S.tna[x].kind !== 'group'; x++) { var a = S.tna[x]; if (a.pstart && (!lo2 || a.pstart < lo2)) lo2 = a.pstart; if (a.pend && (!hi2 || a.pend > hi2)) hi2 = a.pend; } return [lo2, hi2]; };
    S.tna.forEach(function (a, i) {
      if (a.kind === 'group') {
        closed = !!a._closed; var sp = span(i);
        rows += '<div class="grow grp">' + (sp[0] ? '<div class="gbar" style="left:' + X(sp[0]) + 'px;width:' + ((diff(sp[0], sp[1]) + 1) * px) + 'px" title="' + esc(a.name) + '"></div>' : '') + '</div>';
        return;
      }
      if (closed) return;
      var s = tnaStatus(a);
      rows += '<div class="grow">' + (a.pstart || a.pend ? '<div class="gbar ' + s + '" style="left:' + X(a.pstart || a.pend) + 'px;width:' + Math.max(4, (diff(a.pstart || a.pend, a.pend || a.pstart) + 1) * px) + 'px" title="' + esc(a.name + ': ' + dmy(a.pstart) + ' - ' + dmy(a.pend) + ' (' + ST_LABEL[s] + ')') + '"></div>' : '') +
        (a.ms && a.pend ? '<div class="gms" style="left:' + (X(a.pend) + px - 7) + 'px" title="Milestone: ' + esc(a.name) + '"></div>' : '') + '</div>';
    });
    var today = TODAY >= lo && TODAY <= hi ? '<div class="gtoday" style="left:' + X(TODAY) + 'px"><b>Today</b></div>' : '';
    g.innerHTML = '<div class="gwrap" style="width:' + W + 'px"><div class="gm">' + mh + '</div><div class="gd">' + dh + '</div>' + rows + today + '</div>';
    if (!g._scrolled) { g._scrolled = true; g.scrollLeft = Math.max(0, X(TODAY) - g.clientWidth / 3); }
    msDraw(); foot();
  }
  function msDraw() {
    var el = $('#mxMs'); if (!el) return;
    var ms = tnaActs().filter(function (a) { return a.ms; });
    var ic = { Completed: '✓', InProgress: '…', Pending: '•', Delayed: '!' };
    el.innerHTML = ms.length ? ms.map(function (a) { var s = tnaStatus(a); return '<div class="m ' + s + '"><i>' + ic[s] + '</i><b>' + esc(a.name) + '</b><small>' + (dmy(a.pend) || '—') + '</small><em>' + ST_LABEL[s] + '</em></div>'; }).join('')
      : '<span class="mx-mute" style="padding:6px">Milestones of the TNA show here (Load TNA).</span>';
  }

  /* ============================================================ STEP 3: BOM */
  function bomNo() { return S.bom.head.bom_no || ('BOM-' + (S.header.order_date || TODAY).slice(0, 4) + '-' + (S.id ? ('000' + S.id).slice(-4) : 'NEW')); }
  /* 13-Dec-2026: the BOM waits for the TNA - filled and approved by the Merch Manager (checked again on the server) */
  /* 14-Dec-2026: the order is approved by a Merch Manager (not the one who made it) before its TNA; once approved, what the
     buyer bought is frozen until it is sent back (erp/orderappr.py - the server checks the same on save) */
  function orderOk() { return !S.ordSt || S.ordSt.approved || S.ordSt.legacy; }
  function orderLadder() {
    var o = S.ordSt; if (!S.id || !o || o.legacy) return '';
    var btns = '';
    if (o.next && o.can_press) btns += '<button type="button" class="mx-b sm" data-act="ord-adv" data-s="' + (o.status_no || 1) + '">' + esc(o.next.label) + '</button>';
    if (o.can_back) btns += '<button type="button" class="mx-b sm" data-act="ord-back">Send back</button>';
    var why = !o.approved && o.next && !o.can_press && o.why_not ? '<span style="color:#b45309">· ' + esc(o.why_not) + '</span>' : '';
    var sheet = o.sheet_held ? '<span style="color:#7a4a0c">· Not in the Order Sheet yet - it goes there when the order is approved.</span>' : '';
    var flag = o.flag ? '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px;padding:9px 14px;border:1px solid #E7A2A2;border-radius:8px;font-size:13px;background:#FFF4F4;color:#8a1f1f">' +
      '<b>Value changed after send back.</b><span>' + esc(o.flag.text || '') + '</span><span style="flex:1"></span>' +
      (o.can_check ? '<button type="button" class="mx-b sm" data-act="ord-check">Mark checked</button>' : '<span style="color:#6b6b6b">Management marks this checked.</span>') + '</div>' : '';
    return flag + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px;padding:9px 14px;border:1px solid ' + (o.approved ? '#e8e8e8' : '#F2C48D') + ';border-radius:8px;font-size:13px;background:' + (o.approved ? '#fff' : '#FFF8EF') + '">' +
      'Order approval: <b>' + esc(o.label) + '</b>' + (o.approve_by ? '<span style="color:#6b6b6b">· ' + esc(o.approve_by) + ' ' + esc((o.approve_date || '').slice(0, 16)) + '</span>' : '') +
      (o.value ? '<span style="color:#6b6b6b">· Order value ' + f2(o.value) + '</span>' : '') + why + sheet +
      '<span style="color:#6b6b6b">' + (o.approved ? '· Buyer, style, FOB, CM and the POs are frozen - Send back to change them.' : '· The TNA starts after a Merch Manager approves the order.') + '</span><span style="flex:1"></span>' + btns + '</div>';
  }
  function tnaLock() {
    if (orderOk()) return '';
    return '<div class="mx-lock" style="margin:0 0 12px;padding:10px 14px;border:1px solid #F2C48D;background:#FFF8EF;border-radius:8px;color:#7a4a0c;font-size:13px">' +
      '<b>TNA is locked.</b> The order is <b>' + esc((S.ordSt && S.ordSt.label) || 'not saved yet') + '</b>; the TNA can be filled after a Merch Manager approves the order. ' +
      '<button type="button" class="mx-b sm" data-step="order" style="margin-left:8px">Go to Order Info</button></div>';
  }
  function bomOpen() { return !!(S.tnaSt && S.tnaSt.bom_open) && !(S.bomSt && S.bomSt.locked); }
  function bomLadder() {
    var b = S.bomSt || {}, nx = b.next, btns = '';
    if (S.id && nx && b.can_press) btns += '<button type="button" class="mx-b sm" data-act="bom-adv" data-s="' + (b.status_no || 1) + '">' + esc(nx.label) + '</button>';
    if (S.id && b.status_no > 1) btns += '<button type="button" class="mx-b sm" data-act="bom-back">Send back</button>';
    return '<div style="display:flex;align-items:center;gap:10px;margin:0 0 12px;padding:9px 14px;border:1px solid #e8e8e8;border-radius:8px;font-size:13px">' +
      'BOM approval: <b>' + esc(b.label || 'BOM Draft') + '</b><span style="color:#6b6b6b">· Merchant submits, Management approves. ' +
      'The Budget starts only after Management approves the BOM.</span><span style="flex:1"></span>' + btns + '</div>';
  }
  function bomLock() {
    if (bomOpen()) return '';
    if (S.tnaSt && S.tnaSt.bom_open && S.bomSt && S.bomSt.locked)
      return '<div class="mx-lock" style="margin:0 0 12px;padding:10px 14px;border:1px solid #e8e8e8;background:#f6f6f6;border-radius:8px;font-size:13px">' +
        '<b>BOM is ' + esc(S.bomSt.label) + '.</b> Its lines cannot change. Send it back to Draft to change them.</div>';
    var t = S.tnaSt || {};
    return '<div class="mx-lock" style="margin:0 0 12px;padding:10px 14px;border:1px solid #F2C48D;background:#FFF8EF;border-radius:8px;color:#7a4a0c;font-size:13px">' +
      '<b>BOM is locked.</b> ' + (t.filled ? 'The TNA is <b>' + esc(t.label || '') + '</b>; ' : 'The TNA is not filled yet; ') +
      'the BOM can be made only after the TNA is filled and approved by the Merch Manager (TNA Register). ' +
      '<button type="button" class="mx-b sm" data-step="tna" style="margin-left:8px">Go to TNA</button></div>';
  }
  function bomPane() {
    var hd = S.bom.head;
    var tabs = [['all', 'All Sections']].concat(SECS).concat([['summary', 'Costing Summary']]);
    return bomLadder() + bomLock() + '<div class="mx-row c3">' + infoPanel('Order &amp; Style Information', ro('Unit', 'Pcs') + ro('Currency', S.header.currency) + ro('Order Qty', f0(orderQty())) + ro('Colours', allColors().map(function (c) { return c.color; }).join(', '))) +
      '<div class="mx-p"><div class="mx-ph">BOM Details</div><div class="mx-f g3">' +
        '<label>BOM No.<input data-b="bom.head.bom_no" value="' + esc(hd.bom_no) + '" placeholder="' + esc(bomNo()) + '"></label>' +
        '<label>BOM Date' + inp('bom.head.bom_date', ' type="date"') + '</label>' +
        '<label>Version' + inp('bom.head.version') + '</label>' +
        '<label>Status<input readonly value="' + esc((S.bomSt && S.bomSt.label) || 'BOM Draft') + '" title="Set by the BOM approval"></label>' +
        '<label>Consumption<select data-b="bom.head.basis" data-re="1">' + opt(['Per Pcs', 'Per Dozen'], hd.basis) + '</select></label>' +
        '<label>Allowance %' + inp('bom.head.allow', ' inputmode="decimal" title="Default allowance for new lines"') + '</label>' +
        '<label class="span3">Remarks' + inp('bom.head.remarks', ' placeholder="e.g. Main production BOM"') + '</label>' +
      '</div></div>' + picHtml() + '</div>' +
      '<div class="mx-tabs">' + tabs.map(function (t) { return '<button type="button" class="mx-tab' + (ui.bomTab === t[0] ? ' on' : '') + '" data-act="bom-tab" data-v="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join('') +
        '<span class="sp"></span><button type="button" class="mx-b" data-act="bom-template" title="Add the usual ' + fab() + ' items (names only)">' + I.layers + ' Load Template</button>' +
        '<button type="button" class="mx-b pur" data-act="bom-import">' + I.up + ' Import BOM</button><button type="button" class="mx-b grn" data-act="bom-xl">' + I.xl + ' Export Excel</button>' +
        '<button type="button" class="mx-b pri" data-act="bom-add">' + I.plus + ' Add Item</button>' +
         '<button type="button" class="mx-b" data-act="bom-report" data-v="1" title="Printable A4 report with rate and value">' + I.doc + ' Report (price)</button>' +
         '<button type="button" class="mx-b" data-act="bom-report" data-v="0" title="Printable A4 report without any rate or amount">' + I.doc + ' Report (no price)</button></div>' +
      (ui.bomTab === 'summary' ? bomSummary() : SECS.map(function (s) { return bomSection(s[0]); }).join('')) +
      '<div class="mx-note">Total Req. (Per Pcs) = Consumption' + (hd.basis === 'Per Dozen' ? ' ÷ 12' : '') + ' × (1 + Allowance %). Lines with a colour are only for that colour; blank / "All" = every colour. ' +
        'When the order is saved, every Order Sheet row gets its own material requirement (shown in Planning).</div>';
  }
  function bomSection(sec) {
    var lines = S.bom.lines.map(function (l, i) { return [l, i]; }).filter(function (x) { return x[0].sec === sec; });
    var hide = ui.bomTab !== 'all' && ui.bomTab !== sec;
    if (ui.bomTab === 'all' && !lines.length && ['print', 'wash'].indexOf(sec) >= 0) hide = true;
    var isF = sec === 'fabric', k = fab() === 'knit', basis = S.bom.head.basis === 'Per Dozen' ? 'Per Dzn' : 'Per Pcs';
    var head = '<tr><th>SL</th><th>' + (isF ? 'Material Code' : 'Item Code') + '</th><th class="l">' + (isF ? 'Material Description' : 'Item Description') + '</th>' +
      (isF ? '<th class="l">' + (k ? 'Composition' : 'Construction / Composition') + '</th>' : '') + '<th>Color</th>' +
      (isF ? '<th>' + (k ? 'Dia (Inch)' : 'Width (Inch)') + '</th><th>' + (k ? 'GSM' : 'Weight (Oz)') + '</th>' : '<th>Size/Spec</th>') +
      '<th>Consumption<br><small>(' + basis + ')</small></th><th>Allowance<br>(%)</th><th>Total Req.<br>(Per Pcs)</th><th>Unit</th><th>Rate<br>(USD)</th><th>Amount<br>(USD/Pcs)</th><th>Remarks</th><th>Action</th></tr>';
    var body = lines.map(function (x, n) {
      var l = x[0], i = x[1], p = 'bom.lines.' + i + '.';
      var sw = autoSwatchOf(l.color);
      return '<tr data-li="' + i + '"><td class="sl">' + (n + 1) + '</td><td><input class="ci" data-b="' + p + 'code" value="' + esc(l.code) + '" style="width:90px"></td>' +
        '<td class="l"><input class="ci" data-b="' + p + 'desc" value="' + esc(l.desc) + '" style="min-width:150px"></td>' +
        (isF ? '<td class="l"><input class="ci" data-b="' + p + 'constr" value="' + esc(l.constr) + '" placeholder="' + (k ? '100% Cotton S/J' : '98% Cotton 2% Spandex, 3/1 Twill') + '" style="min-width:170px"></td>' : '') +
        /* 13-Dec-2026 (user): no supplier on the BOM - the supplier is chosen in the estimation, from its price list */
        '<td style="white-space:nowrap">' + (sw ? '<span class="mx-swatch" style="background:' + sw + '"></span>' : '') + '<input class="ci" data-b="' + p + 'color" value="' + esc(l.color) + '" list="mxBomColors" placeholder="All" style="width:110px;display:inline-block"></td>' +
        (isF ? '<td><input class="ci n" data-b="' + p + 'width" value="' + esc(l.width) + '" style="width:62px"></td><td><input class="ci n" data-b="' + p + 'weight" value="' + esc(l.weight) + '" style="width:62px"></td>'
          : '<td><input class="ci c" data-b="' + p + 'spec" value="' + esc(l.spec) + '" style="width:90px"></td>') +
        '<td><input class="ci n" data-b="' + p + 'cons" value="' + esc(l.cons) + '" inputmode="decimal" style="width:76px"></td>' +
        '<td><input class="ci n" data-b="' + p + 'allow" value="' + esc(l.allow) + '" inputmode="decimal" style="width:56px"></td>' +
        '<td class="req" data-c="br-' + i + '">0</td>' +
        '<td><select class="ci" data-b="' + p + 'unit">' + opt(isF ? UNITS_FAB[fab()] : UNITS, l.unit) + '</select></td>' +
        '<td><input class="ci n" data-b="' + p + 'rate" value="' + esc(l.rate) + '" inputmode="decimal" style="width:70px"></td>' +
        '<td class="b r" data-c="ba-' + i + '">0</td>' +
        '<td><input class="ci" data-b="' + p + 'remarks" value="' + esc(l.remarks) + '" style="min-width:110px"></td>' +
        '<td style="white-space:nowrap"><button type="button" class="mx-ic" data-act="bom-edit" title="Edit">' + I.edit + '</button><button type="button" class="mx-ic del" data-act="bom-del" title="Delete">' + I.del + '</button></td></tr>';
    }).join('') || '<tr><td colspan="16" class="mx-mute" style="padding:14px">No ' + esc(SEC_NAME[sec].toLowerCase()) + ' yet — <a href="#" data-act="bom-add" data-sec="' + sec + '">add an item</a>.</td></tr>';
    return '<div class="mx-sec' + (hide ? ' hide' : '') + '"><div class="mx-sh">' + esc(SEC_NAME[sec]) + '<span class="sp"></span><span style="font-size:13px;color:#334155">Cost / Pcs: <b data-c="bs-' + sec + '">0.000</b> USD</span>' +
      '<button type="button" class="mx-b sm" data-act="bom-add" data-sec="' + sec + '">' + I.plus + ' Add</button></div>' +
      '<div class="mx-tw"><table class="mx-t"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<datalist id="mxBomColors"><option value="All">' + allColors().map(function (c) { return '<option value="' + esc(c.color) + '">'; }).join('') + '</datalist></div>';
  }
  function autoSwatchOf(name) {
    var c = allColors().filter(function (x) { return (x.color || '').toUpperCase() === String(name || '').toUpperCase(); })[0];
    return c ? c.swatch : null;
  }
  function bomQtyFor(l) {
    var lc = String(l.color || '').trim().toUpperCase(), q = 0;
    S.pos.forEach(function (p) { (p.colors || []).forEach(function (c) { if (!lc || lc === 'ALL' || lc === (c.color || '').trim().toUpperCase()) q += colorQty(c); }); });
    return q;
  }
  function bomSummary() {
    var rows = S.bom.lines.map(function (l) {
      var q = bomQtyFor(l), need = bomReq(l) * q;
      return '<tr><td class="l">' + esc(SEC_NAME[l.sec] || l.sec) + '</td><td class="l"><b>' + esc(l.desc) + '</b> <span class="mx-mute">' + esc(l.code) + '</span></td><td class="l">' + esc(l.color || 'All') + '</td>' +
        '<td class="r">' + f0(q) + '</td><td class="r">' + fmt(bomReq(l), 4) + '</td><td class="r b">' + f2(need) + ' ' + esc(l.unit) + '</td><td class="r">' + f3(l.rate) + '</td><td class="r b">' + f2(need * num(l.rate)) + '</td></tr>';
    }).join('');
    var tot = S.bom.lines.reduce(function (a, l) { return a + bomReq(l) * bomQtyFor(l) * num(l.rate); }, 0);
    return '<div class="mx-sec"><div class="mx-sh">Order Requirement &amp; Costing Summary<span class="sp"></span><span style="font-size:13px">Order Qty: <b>' + f0(orderQty()) + '</b> pcs</span></div>' +
      '<div class="mx-tw"><table class="mx-t"><thead><tr><th class="l">Section</th><th class="l">Item</th><th class="l">Color</th><th class="r">Garment Qty</th><th class="r">Req. / Pcs</th><th class="r">Total Requirement</th><th class="r">Rate (USD)</th><th class="r">Value (USD)</th></tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="8" class="mx-mute" style="padding:14px">No BOM lines.</td></tr>') + '</tbody>' +
      '<tfoot><tr><td colspan="7" class="r">Total material value for the order (USD)</td><td class="r">' + f2(tot) + '</td></tr></tfoot></table></div></div>';
  }
  function bomCalc() {
    S.bom.lines.forEach(function (l, i) { var a = $('[data-c="br-' + i + '"]'), b = $('[data-c="ba-' + i + '"]'); if (a) a.textContent = fmt(bomReq(l), 4); if (b) b.textContent = f3(bomAmt(l)); });
    SECS.forEach(function (s) { var el = $('[data-c="bs-' + s[0] + '"]'); if (el) el.textContent = f3(bomSec(s[0])); });
    foot();
  }
  function bomLine(sec, name, unit) {
    var isF = sec === 'fabric';
    return { sec: sec, code: '', desc: name || '', constr: '', supplier: '', color: '', width: '', weight: '', spec: '', cons: (sec === 'print' || sec === 'wash') ? 1 : '',
      allow: (sec === 'print' || sec === 'wash') ? 0 : S.bom.head.allow, unit: unit || (isF ? UNITS_FAB[fab()][0] : 'Pcs'), rate: '', remarks: '' };
  }

  /* ============================================================ STEP 4: COSTING */
  function costPane() {
    var h = S.costing.head;
    if (h.smv === '' && S.header.sewing_smv) h.smv = S.header.sewing_smv;
    if (h.target_fob === '' && S.header.fob) h.target_fob = S.header.fob;
    var tabs = [['fabric', 'Fabric Cost'], ['acc', 'Accessories Cost'], ['trims', 'Trims Cost'], ['pack', 'Packaging Cost'], ['cm', 'CM (Cut-Make) Cost'], ['other', 'Other Cost'], ['sum', 'Costing Summary']];
    return '<div class="mx-row c3">' + infoPanel('Order &amp; Style Information', ro('Currency', S.header.currency) + ro('Order Qty (Pcs)', f0(orderQty())) + ro('FOB Target', S.header.fob ? f3(S.header.fob) : '') + ro('Item', nameOf(B.items, S.header.item_id))) +
      '<div class="mx-p"><div class="mx-ph">Costing Parameters</div><div class="mx-f g3">' +
        '<label>Costing Date' + inp('costing.head.date', ' type="date"') + '</label>' +
        '<label>Exchange Rate (BDT / USD)' + inp('costing.head.exch', ' inputmode="decimal" placeholder="e.g. 122.00"') + '</label>' +
        '<label>Markup %' + inp('costing.head.markup', ' inputmode="decimal"') + '</label>' +
        '<label>Buyer Target FOB' + inp('costing.head.target_fob', ' inputmode="decimal"') + '</label>' +
        '<label>SMV (Min)' + inp('costing.head.smv', ' inputmode="decimal"') + '</label>' +
        '<label>Target Efficiency %' + inp('costing.head.eff', ' inputmode="decimal"') + '</label>' +
        '<label>Overhead %' + inp('costing.head.overhead', ' inputmode="decimal"') + '</label>' +
        '<label>Profit %' + inp('costing.head.profit', ' inputmode="decimal"') + '</label>' +
        '<label>Costing Version' + inp('costing.head.version') + '</label>' +
      '</div></div>' + picHtml() + '</div>' +
      '<div class="mx-tabs">' + tabs.map(function (t) { return '<button type="button" class="mx-tab' + (ui.costTab === t[0] ? ' on' : '') + '" data-act="cost-tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') +
        '<span class="sp"></span><button type="button" class="mx-b pur" data-act="cost-frombom">' + I.layers + ' Copy from BOM</button><button type="button" class="mx-b grn" data-act="cost-import">' + I.up + ' Import Excel</button>' +
        '<button type="button" class="mx-b" data-act="cost-xl">' + I.xl + ' Export Excel</button></div>' +
      costTable('fabric', '1. Fabric Cost', ['fabric']) + costTable('acc', '2. Accessories &amp; Trims Cost', ['accessories', 'trims']) +
      '<div class="mx-row" style="grid-template-columns:minmax(0,1.45fr) minmax(0,.8fr) minmax(0,.9fr)">' + costTable('pack', '3. Packaging Cost', ['packaging']) +
        '<div class="mx-sec" id="mxCostCm"><div class="mx-sh">4. CM (Cut-Make) Cost</div><div class="mx-tw"><table class="mx-t"><thead><tr><th class="l">Particulars</th><th class="r">Value</th></tr></thead><tbody>' +
          '<tr><td class="l">SMV (Min / Pcs)</td><td><input class="ci n" data-b="costing.head.smv" value="' + esc(h.smv) + '"></td></tr>' +
          '<tr><td class="l">CPM (USD / Min)</td><td><input class="ci n" data-b="costing.head.cpm" value="' + esc(h.cpm) + '" title="Cost per minute (factory: ' + esc(B.cpm) + ')"></td></tr>' +
          '<tr><td class="l">Efficiency %</td><td><input class="ci n" data-b="costing.head.eff" value="' + esc(h.eff) + '"></td></tr>' +
          '</tbody><tfoot><tr><td class="l">CM Cost (USD / Pcs)</td><td class="r" data-c="cm">0</td></tr></tfoot></table></div></div>' +
        '<div class="mx-sec" id="mxCostOther"><div class="mx-sh">5. Other Cost</div><div class="mx-tw"><table class="mx-t"><thead><tr><th class="l">Particulars</th><th class="r">Value (USD / Pcs)</th></tr></thead><tbody>' +
          OTHER.map(function (o) { return '<tr><td class="l">' + o[1] + '</td><td><input class="ci n" data-b="costing.other.' + o[0] + '" value="' + esc(S.costing.other[o[0]] == null ? '' : S.costing.other[o[0]]) + '" inputmode="decimal" placeholder="0.000"></td></tr>'; }).join('') +
          '</tbody><tfoot><tr><td class="l">Total Other Cost (USD)</td><td class="r" data-c="oth">0</td></tr></tfoot></table></div></div></div>' +
      '<div class="mx-sec" id="mxCostSum"><div class="mx-sh">6. Costing Summary (Per Pcs)</div><div class="mx-kpis" style="grid-template-columns:repeat(5,minmax(0,1fr));border:1px solid var(--ln);border-top:0;border-radius:0 0 10px 10px;padding:10px;background:#fff" id="mxCostK"></div></div>' +
      '<div class="mx-note" id="mxCostNote"></div>';
  }
  function costTable(id, title, secs) {
    var lines = S.costing.lines.map(function (l, i) { return [l, i]; }).filter(function (x) { return secs.indexOf(x[0].sec) >= 0; });
    var isF = id === 'fabric', k = fab() === 'knit';
    var head = '<tr><th>SL</th><th>' + (isF ? 'Fabric Code' : 'Item Code') + '</th><th class="l">' + (isF ? 'Fabric Description' : 'Item Description') + '</th><th>Supplier</th><th>Color</th>' +
      (isF ? '<th>' + (k ? 'Dia (Inch)' : 'Width (Inch)') + '</th><th>' + (k ? 'GSM' : 'Weight (Oz)') + '</th>' : '<th>Size/Spec</th>') +
      '<th>Consumption<br>(Per Pcs)</th><th>Wastage %</th><th>Total Consumption<br>(' + (isF ? esc(lines[0] ? lines[0][0].unit : UNITS_FAB[fab()][0]) : 'Pcs') + ')</th><th>Rate<br>(USD/' + (isF ? 'Unit' : 'Pcs') + ')</th><th>Amount (USD)</th><th>Action</th></tr>';
    var body = lines.map(function (x, n) {
      var l = x[0], i = x[1], p = 'costing.lines.' + i + '.';
      return '<tr><td class="sl">' + (n + 1) + '</td><td><input class="ci" data-b="' + p + 'code" value="' + esc(l.code) + '" style="width:86px"></td>' +
        '<td class="l"><input class="ci" data-b="' + p + 'desc" value="' + esc(l.desc) + '" style="min-width:140px"></td><td style="white-space:nowrap"><input class="ci" data-b="' + p + 'supplier" value="' + esc(l.supplier) + '" list="mxSupList" style="width:110px"><button type="button" class="mx-ic plus" data-act="sup-add" data-b="' + p + 'supplier" title="Add a new supplier">' + I.plus + '</button></td>' +
        '<td><input class="ci" data-b="' + p + 'color" value="' + esc(l.color) + '" style="width:96px" placeholder="All"></td>' +
        (isF ? '<td><input class="ci n" data-b="' + p + 'width" value="' + esc(l.width) + '" style="width:56px"></td><td><input class="ci n" data-b="' + p + 'weight" value="' + esc(l.weight) + '" style="width:56px"></td>'
          : '<td><input class="ci c" data-b="' + p + 'spec" value="' + esc(l.spec) + '" style="width:80px"></td>') +
        '<td><input class="ci n" data-b="' + p + 'cons" value="' + esc(l.cons) + '" inputmode="decimal" style="width:70px"></td>' +
        '<td><input class="ci n" data-b="' + p + 'wastage" value="' + esc(l.wastage) + '" inputmode="decimal" style="width:56px"></td>' +
        '<td class="req" data-c="cr-' + i + '">0</td><td><input class="ci n" data-b="' + p + 'rate" value="' + esc(l.rate) + '" inputmode="decimal" style="width:70px"></td>' +
        '<td class="b r" data-c="ca-' + i + '">0</td>' +
        '<td style="white-space:nowrap"><button type="button" class="mx-ic" data-act="cost-edit" title="Edit">' + I.edit + '</button><button type="button" class="mx-ic del" data-act="cost-del" data-i="' + i + '" title="Delete">' + I.del + '</button></td></tr>';
    }).join('') || '<tr><td colspan="13" class="mx-mute" style="padding:12px">No lines — use <b>Copy from BOM</b> or <a href="#" data-act="cost-add" data-sec="' + secs[0] + '">add a line</a>.</td></tr>';
    return '<div class="mx-sec" id="mxCost-' + id + '"><div class="mx-sh">' + title + '<span class="sp"></span><button type="button" class="mx-b sm" data-act="cost-add" data-sec="' + secs[0] + '">' + I.plus + ' Add</button></div>' +
      '<div class="mx-tw"><table class="mx-t"><thead>' + head + '</thead><tbody>' + body + '</tbody><tfoot><tr><td colspan="' + (isF ? 11 : 10) + '" class="r">Total ' + title.replace(/^\d\.\s*/, '') + ' (USD)</td><td class="r" data-c="cs-' + id + '">0</td><td></td></tr></tfoot></table></div></div>';
  }
  function costCalc() {
    S.costing.lines.forEach(function (l, i) { var a = $('[data-c="cr-' + i + '"]'), b = $('[data-c="ca-' + i + '"]'); if (a) a.textContent = fmt(costReq(l), 3); if (b) b.textContent = f3(costAmt(l)); });
    var c = costing(), set = function (k, v) { var el = $('[data-c="' + k + '"]'); if (el) el.textContent = v; };
    set('cs-fabric', f3(c.fabric)); set('cs-acc', f3(c.acc)); set('cs-pack', f3(c.pack)); set('cm', f3(c.cm)); set('oth', f3(c.other));
    var h = S.costing.head, k = function (cls, icon, label, v) { return '<div class="mx-k mini ' + cls + '"><div class="ki">' + icon + '</div><div><span>' + label + '</span><b>' + v + '</b></div></div>'; };
    var el = $('#mxCostK');
    if (el) el.innerHTML = k('blue', I.box, 'Fabric Cost', f3(c.fabric)) + k('teal', I.tag, 'Accessories &amp; Trims', f3(c.acc)) + k('purple', I.pack, 'Packaging', f3(c.pack)) +
      k('cyan', I.gear, 'CM (Cut-Make)', f3(c.cm)) + k('', I.layers, 'Other Cost', f3(c.other)) + (num(h.overhead) ? k('amber', I.pctg, 'Overhead ' + f2(h.overhead) + '%', f3(c.over)) : '') +
      k('blue sel', I.sum, 'Total Cost (USD/Pcs)', f3(c.total)) + k('pink', I.pctg, 'Markup ' + f2(h.markup) + '%', f3(c.markup)) + k('green', I.chart, 'Profit ' + f2(h.profit) + '%', f3(c.profit)) +
      k('green sel', I.target, 'Quoted FOB (USD/Pcs)', f3(c.quoted));
    var n = $('#mxCostNote');
    if (n) {
      var gap = c.target ? c.target - c.quoted : 0;
      n.className = 'mx-note' + (c.target && gap < 0 ? ' warn' : '');
      n.innerHTML = c.target
        ? 'Buyer target FOB <b>' + f3(c.target) + '</b> vs quoted <b>' + f3(c.quoted) + '</b> → ' + (gap >= 0 ? 'within target by <b>' + f3(gap) + '</b>' : '<b>' + f3(-gap) + ' over</b> the target') +
          ' · Earned CM at target FOB (FOB − materials − other) = <b>' + f3(c.earned) + '</b> USD/pcs' + (num(h.exch) ? ' (৳ ' + f2(c.earned * num(h.exch)) + ')' : '') +
          ' <button type="button" class="mx-b sm" data-act="cost-usecm" style="margin-left:8px">Use as Order CM &amp; SMV</button>'
        : 'Enter the buyer target FOB to compare it with this costing.';
    }
    foot();
  }
  function costLine(sec) { return { id: uid(), sec: sec, code: '', desc: '', supplier: '', color: '', width: '', weight: '', spec: '', cons: '', wastage: sec === 'fabric' ? 3 : 0, unit: sec === 'fabric' ? UNITS_FAB[fab()][0] : 'Pcs', rate: '' }; }

  /* ============================================================ STEP 5: BUDGET */
  /* 13-Dec-2026 (user): an order made here gets Budget lines only when the Costing meets the buyer target FOB
     (Quoted FOB <= target). Same rule as erp/costgate.py; the server checks it again on save. */
  function costOk() {
    var c = costing(), costed = S.costing.lines.some(function (l) { return num(l.rate); }) || cmCost() > 0 || otherCost() > 0;
    return costed && c.target > 0 && c.quoted <= c.target + 0.0005;
  }
  function budOpen() { return S.costRule === false || costOk(); }
  function budLock() {
    if (budOpen()) return '';
    var c = costing(), costed = S.costing.lines.some(function (l) { return num(l.rate); }) || cmCost() > 0 || otherCost() > 0;
    var why = !costed ? 'the Costing is not filled yet'
      : !c.target ? 'there is no Buyer target FOB to check the Costing against'
      : 'Quoted FOB <b>' + f3(c.quoted) + '</b> is <b>' + f3(c.quoted - c.target) + '</b> over the Buyer target FOB <b>' + f3(c.target) + '</b>';
    return '<div class="mx-lock" style="margin:0 0 12px;padding:10px 14px;border:1px solid #F2C48D;background:#FFF8EF;border-radius:8px;color:#7a4a0c;font-size:13px">' +
      '<b>Budget is locked.</b> ' + why + '. The budget starts only when the Costing meets the target. ' +
      '<button type="button" class="mx-b sm" data-step="costing" style="margin-left:8px">Go to Costing</button></div>';
  }
  function budPane() {
    var h = S.header, b = budget();
    var tabs = [['details', 'Budget Details'], ['cvb', 'Costing vs Budget'], ['order', 'Order Budget'], ['monthly', 'Monthly Budget'], ['notes', 'Notes']];
    return budLock() + '<div class="mx-row cinfo"><div class="mx-p"><div class="mx-ph">Order &amp; Style Information</div><div class="mx-f g8">' +
        ro('Buyer', nameOf(B.buyers, h.buyer_id)) + ro('Order No. (Non-PO)', h.order_no) + ro('Style No.', h.style_no) + ro('Style Name', h.style_name) + ro('Season', h.season) +
        ro('Order Qty (Pcs)', f0(orderQty())) + ro('Currency', h.currency) +
        '<label>Region / Factory<select data-b="budget.factory_id">' + opt(B.factories, S.budget.factory_id, 'Select', 'id', 'code') + '</select></label></div></div>' + picHtml() + '</div>' +
      '<div class="mx-ph" style="margin:0 0 8px">Budget Summary (Per Pcs)</div><div class="mx-kpis" style="grid-template-columns:repeat(6,minmax(0,1fr))" id="mxBudK"></div>' +
      '<div class="mx-tabs">' + tabs.map(function (t) { return '<button type="button" class="mx-tab' + (ui.budTab === t[0] ? ' on' : '') + '" data-act="bud-tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') +
        '<span class="sp"></span><button type="button" class="mx-b pur" data-act="bud-fromcost">' + I.copy + ' Copy from Costing</button><button type="button" class="mx-b grn" data-act="bud-import">' + I.up + ' Import Excel</button>' +
        '<button type="button" class="mx-b pri" data-act="bud-xl">' + I.xl + ' Export Excel</button></div>' +
      '<div class="mx-bud"><div id="mxBudMain">' + budMain() + '</div><div><div class="mx-chart"><h4>Cost Breakdown (Budget %)</h4><div class="mx-donut" id="mxDonut"></div></div>' +
        '<div class="mx-chart"><h4>Cost Comparison (USD/Pcs)</h4><div id="mxBars"></div></div>' +
        '<div class="mx-chart" style="background:#f3fbf6"><h4>Budget vs Target FOB</h4><div id="mxRing"></div></div></div></div>';
  }
  function budMain() {
    if (ui.budTab === 'notes') return '<div class="mx-p"><div class="mx-ph">Notes</div><div class="mx-f"><textarea data-b="budget.notes" style="height:220px" placeholder="Budget notes, approvals, assumptions…">' + esc(S.budget.notes) + '</textarea></div></div>';
    if (ui.budTab === 'cvb') return '<div class="mx-tw"><table class="mx-t" id="mxCvb"></table></div>';
    if (ui.budTab === 'order') return '<div class="mx-tw"><table class="mx-t" id="mxOrdB"></table></div>';
    if (ui.budTab === 'monthly') return '<div class="mx-tw"><table class="mx-t" id="mxMonB"></table></div>';
    var rows = '';
    GROUPS.forEach(function (g, gi) {
      rows += '<tr class="grp"><td>' + (gi + 1) + '</td><td colspan="4">' + g[1] + ' <button type="button" class="mx-ic" data-act="bud-add" data-g="' + g[0] + '" title="Add a line">' + I.plus + '</button></td>' +
        '<td class="r" data-c="gb-' + g[0] + '">0</td><td class="r" data-c="ga-' + g[0] + '">0</td><td class="r" data-c="gv-' + g[0] + '">0</td><td class="r" data-c="gp-' + g[0] + '">0%</td><td colspan="2"></td></tr>';
      var n = 0;
      S.budget.lines.forEach(function (l, i) {
        if (l.grp !== g[0]) return; n++;
        var p = 'budget.lines.' + i + '.';
        rows += '<tr><td class="sl">' + (gi + 1) + '.' + n + '</td><td class="l"><input class="ci" data-b="' + p + 'name" value="' + esc(l.name) + '" style="min-width:140px"></td>' +
          '<td><span style="display:flex;gap:2px"><input class="ci n" data-b="' + p + 'cons" value="' + esc(l.cons) + '" style="width:62px" title="Consumption per pcs"><input class="ci" data-b="' + p + 'unit" value="' + esc(l.unit) + '" style="width:46px"></span></td>' +
          '<td><input class="ci n" data-b="' + p + 'wastage" value="' + esc(l.wastage) + '" style="width:54px"></td><td><input class="ci n" data-b="' + p + 'rate" value="' + esc(l.rate) + '" style="width:64px"></td>' +
          '<td class="req r" data-c="bb-' + i + '">' + (num(l.rate) ? '' : '<input class="ci n" data-b="' + p + 'cost" value="' + esc(l.cost) + '" style="width:64px" title="Budget cost per pcs">') + '</td>' +
          '<td class="r" data-c="ba-' + i + '">—</td><td class="r" data-c="bv-' + i + '">—</td><td class="r" data-c="bp-' + i + '">—</td>' +
          '<td><input class="ci" data-b="' + p + 'remarks" value="' + esc(l.remarks) + '" style="min-width:100px"></td>' +
          '<td><button type="button" class="mx-ic del" data-act="bud-del" data-i="' + i + '" title="Delete">' + I.del + '</button></td></tr>';
      });
    });
    return '<div class="mx-tw"><table class="mx-t"><thead><tr><th>SL</th><th class="l">Cost Component</th><th>Consumption /<br>Basis</th><th>Wastage %</th><th>Rate (USD)</th><th>Budget Cost<br>(USD/Pcs)</th><th>Actual/Costing<br>(USD/Pcs)</th><th>Variance<br>(USD)</th><th>Variance %</th><th>Remarks</th><th></th></tr></thead>' +
      '<tbody>' + rows + '</tbody><tfoot><tr><td colspan="5" class="r">Total Budget Cost (USD/Pcs)</td><td class="r" data-c="bt">0</td><td class="r" data-c="bat">0</td><td class="r" data-c="bvt">0</td><td class="r" data-c="bpt">0%</td><td colspan="2"></td></tr></tfoot></table></div>' +
      (S.budget.lines.length ? '' : '<div class="mx-note" style="margin-top:8px">No budget yet — press <b>Copy from Costing</b> to start from the costing, then adjust the budget figures.</div>');
  }
  function budCalc() {
    var b = budget(), fob = num(S.header.fob), set = function (k, v, cls) { var el = $('[data-c="' + k + '"]'); if (el) { el.textContent = v; if (cls != null) el.style.color = cls; } };
    var vcol = function (v) { return v > 0.00049 ? '#15803d' : v < -0.00049 ? '#b91c1c' : ''; };
    S.budget.lines.forEach(function (l, i) {
      var bc = budCost(l), a = budActual(l), el = $('[data-c="bb-' + i + '"]');
      if (el && num(l.rate)) el.textContent = f3(bc);
      set('ba-' + i, a == null ? '—' : f3(a));
      if (a == null) { set('bv-' + i, '—'); set('bp-' + i, '—'); } else { var v = bc - a; set('bv-' + i, f3(v), vcol(v)); set('bp-' + i, (bc ? f2(pct(v, bc)) : '0.00') + '%', vcol(v)); }
    });
    GROUPS.forEach(function (g) { var t = b.g[g[0]], v = t.b - t.a; set('gb-' + g[0], f3(t.b)); set('ga-' + g[0], f3(t.a)); set('gv-' + g[0], f3(v), vcol(v)); set('gp-' + g[0], (t.b ? f2(pct(v, t.b)) : '0.00') + '%', vcol(v)); });
    var vt = b.total - b.actual; set('bt', f3(b.total)); set('bat', f3(b.actual)); set('bvt', f3(vt), vcol(vt)); set('bpt', (b.total ? f2(pct(vt, b.total)) : '0.00') + '%', vcol(vt));
    var h = S.costing.head, profit = b.total * num(h.profit) / 100, markup = b.total * num(h.markup) / 100, cm = b.g.cm.b, gap = fob - b.total;
    var k = function (cls, icon, label, v, small) { return '<div class="mx-k ' + cls + '"><div class="ki">' + icon + '</div><div><span>' + label + '</span><b>' + v + '</b>' + (small ? '<small>' + small + '</small>' : '') + '</div></div>'; };
    var K = $('#mxBudK');
    if (K) K.innerHTML = k('blue', I.dollar, 'Total Budget Cost', f3(b.total) + ' USD') + k('green', I.calc, 'Target FOB', fob ? f3(fob) + ' USD' : '—') +
      k('green', I.chart, 'Target Profit', f3(profit) + ' USD', fob ? f2(pct(profit, fob)) + ' % of FOB' : num(h.profit) + ' %') + k('red', I.pctg, 'Markup', f3(markup) + ' USD', num(h.markup) + ' %') +
      k('cyan', I.target, 'Target CM', f3(cm) + ' USD', fob ? f2(pct(cm, fob)) + ' % of FOB' : '') +
      k(gap >= 0 ? 'green' : 'red', I.down, 'Variance (Target FOB - Budget)', fob ? f3(gap) + ' USD' : '—', fob ? (gap >= 0 ? 'Favorable' : 'Adverse') : 'set FOB in Order Info');
    // donut
    var D = $('#mxDonut');
    if (D) {
      var tot = b.total || 1, a0 = -Math.PI / 2, R = 62, r = 40, arcs = '';
      GROUPS.forEach(function (g) {
        var v = b.g[g[0]].b; if (v <= 0) return;
        var a1 = a0 + 2 * Math.PI * v / tot, large = a1 - a0 > Math.PI ? 1 : 0;
        var p = function (ang, rad) { return (80 + rad * Math.cos(ang)).toFixed(2) + ' ' + (80 + rad * Math.sin(ang)).toFixed(2); };
        if (v >= tot - 1e-9) arcs += '<circle cx="80" cy="80" r="51" fill="none" stroke="' + GCOL[g[0]] + '" stroke-width="22"/>';
        else arcs += '<path d="M' + p(a0, R) + ' A' + R + ' ' + R + ' 0 ' + large + ' 1 ' + p(a1, R) + ' L' + p(a1, r) + ' A' + r + ' ' + r + ' 0 ' + large + ' 0 ' + p(a0, r) + 'Z" fill="' + GCOL[g[0]] + '"/>';
        a0 = a1;
      });
      D.innerHTML = '<svg width="160" height="160" viewBox="0 0 160 160">' + (arcs || '<circle cx="80" cy="80" r="51" fill="none" stroke="#e2e8f0" stroke-width="22"/>') +
        '<text x="80" y="78" text-anchor="middle" font-size="20" font-weight="800" fill="#0f1f3d">' + f2(b.total) + '</text><text x="80" y="96" text-anchor="middle" font-size="11" fill="#475569">USD/Pcs</text></svg>' +
        '<div class="mx-legend">' + GROUPS.map(function (g) { return '<div><i style="background:' + GCOL[g[0]] + '"></i>' + g[1].replace(' Cost', '') + '<b>' + f2(pct(b.g[g[0]].b, b.total)) + '%</b></div>'; }).join('') + '</div>';
    }
    var BR = $('#mxBars');
    if (BR) {
      var mx = 0; GROUPS.forEach(function (g) { mx = Math.max(mx, b.g[g[0]].b, b.g[g[0]].a); }); mx = mx || 1;
      var w = 360, hgt = 170, bw = 22, gw = (w - 40) / GROUPS.length, svg = '';
      for (var t = 0; t <= 4; t++) { var y = 10 + (hgt - 30) * t / 4; svg += '<line x1="34" x2="' + w + '" y1="' + y + '" y2="' + y + '" stroke="#eef1f6"/><text x="30" y="' + (y + 4) + '" font-size="9" text-anchor="end" fill="#64748b">' + f2(mx * (4 - t) / 4) + '</text>'; }
      GROUPS.forEach(function (g, i) {
        var x = 40 + gw * i + gw / 2 - bw, bh = (hgt - 30) * b.g[g[0]].b / mx, ah = (hgt - 30) * b.g[g[0]].a / mx;
        svg += '<rect x="' + x + '" y="' + (hgt - 20 - bh) + '" width="' + bw + '" height="' + bh + '" fill="#2563eb" rx="2"/><rect x="' + (x + bw + 2) + '" y="' + (hgt - 20 - ah) + '" width="' + bw + '" height="' + ah + '" fill="#14b8a6" rx="2"/>' +
          '<text x="' + (x + bw / 2) + '" y="' + (hgt - 23 - bh) + '" font-size="9" text-anchor="middle">' + f2(b.g[g[0]].b) + '</text><text x="' + (x + bw * 1.5 + 2) + '" y="' + (hgt - 23 - ah) + '" font-size="9" text-anchor="middle">' + f2(b.g[g[0]].a) + '</text>' +
          '<text x="' + (x + bw) + '" y="' + (hgt - 6) + '" font-size="10" text-anchor="middle" fill="#334155">' + g[1].split(' ')[0].replace('Accessories', 'Acc.') + '</text>';
      });
      BR.innerHTML = '<div class="mx-legend" style="grid-template-columns:auto auto;justify-content:end;font-size:12px"><div><i style="background:#2563eb"></i>Budget</div><div><i style="background:#14b8a6"></i>Actual/Costing</div></div><svg width="100%" viewBox="0 0 ' + w + ' ' + hgt + '">' + svg + '</svg>';
    }
    var RG = $('#mxRing');
    if (RG) {
      var ach = fob ? pct(b.total, fob) : 0, circ = 2 * Math.PI * 30, dash = Math.min(100, ach) / 100 * circ;
      RG.innerHTML = '<div class="mx-ring" style="background:none;border:0;padding:0"><div class="vv"><span>Budget Cost<b>' + f2(b.total) + ' USD</b></span><span>Target FOB<b>' + (fob ? f2(fob) + ' USD' : '—') + '</b></span>' +
        '<span>Margin<b style="color:' + (gap >= 0 ? '#15803d' : '#b91c1c') + '">' + (fob ? f2(gap) + ' USD' : '—') + '</b>' + (fob ? '(' + f2(pct(gap, fob)) + '%)' : '') + '</span></div>' +
        '<svg width="84" height="84" viewBox="0 0 84 84"><circle cx="42" cy="42" r="30" fill="none" stroke="#dcefe3" stroke-width="9"/><circle cx="42" cy="42" r="30" fill="none" stroke="' + (ach <= 100 ? '#16a34a' : '#dc2626') + '" stroke-width="9" stroke-dasharray="' + dash.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 42 42)" stroke-linecap="round"/>' +
        '<text x="42" y="44" text-anchor="middle" font-size="14" font-weight="800">' + (fob ? f2(ach).replace(/\.?0+$/, '') + '%' : '—') + '</text><text x="42" y="58" text-anchor="middle" font-size="9" fill="#475569">of FOB</text></svg></div>';
    }
    budTabs(b);
    foot();
  }
  function budTabs(b) {
    var q = orderQty(), ex = num(S.costing.head.exch), fob = num(S.header.fob);
    var cv = $('#mxCvb');
    if (cv) cv.innerHTML = '<thead><tr><th class="l">Cost Group</th><th class="r">Costing (USD/Pcs)</th><th class="r">Budget (USD/Pcs)</th><th class="r">Variance (USD)</th><th class="r">Variance %</th><th class="r">Share of Budget</th></tr></thead><tbody>' +
      GROUPS.map(function (g) { var t = b.g[g[0]], v = t.b - t.a; return '<tr><td class="l"><span class="mx-swatch" style="background:' + GCOL[g[0]] + '"></span>' + g[1] + '</td><td class="r">' + f3(t.a) + '</td><td class="r b">' + f3(t.b) + '</td><td class="r" style="color:' + (v < 0 ? '#b91c1c' : '#15803d') + '">' + f3(v) + '</td><td class="r">' + (t.b ? f2(pct(v, t.b)) : '0.00') + '%</td><td class="r">' + f2(pct(t.b, b.total)) + '%</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td class="l">Total</td><td class="r">' + f3(b.actual) + '</td><td class="r">' + f3(b.total) + '</td><td class="r">' + f3(b.total - b.actual) + '</td><td class="r">' + (b.total ? f2(pct(b.total - b.actual, b.total)) : '0.00') + '%</td><td class="r">100%</td></tr></tfoot>';
    var ob = $('#mxOrdB');
    if (ob) ob.innerHTML = '<thead><tr><th class="l">Cost Group</th><th class="r">Budget / Pcs (USD)</th><th class="r">Order Qty</th><th class="r">Order Budget (USD)</th>' + (ex ? '<th class="r">Order Budget (BDT)</th>' : '') + '</tr></thead><tbody>' +
      GROUPS.map(function (g) { var t = b.g[g[0]].b; return '<tr><td class="l">' + g[1] + '</td><td class="r">' + f3(t) + '</td><td class="r">' + f0(q) + '</td><td class="r b">' + f2(t * q) + '</td>' + (ex ? '<td class="r">' + f2(t * q * ex) + '</td>' : '') + '</tr>'; }).join('') +
      '</tbody><tfoot><tr><td class="l">Total</td><td class="r">' + f3(b.total) + '</td><td class="r">' + f0(q) + '</td><td class="r">' + f2(b.total * q) + '</td>' + (ex ? '<td class="r">' + f2(b.total * q * ex) + '</td>' : '') + '</tr>' +
      (fob ? '<tr><td class="l">Order Value at FOB</td><td class="r">' + f3(fob) + '</td><td class="r">' + f0(q) + '</td><td class="r">' + f2(orderValue()) + '</td>' + (ex ? '<td class="r">' + f2(orderValue() * ex) + '</td>' : '') + '</tr>' +
        '<tr><td class="l">Margin</td><td></td><td></td><td class="r">' + f2(orderValue() - b.total * q) + '</td>' + (ex ? '<td class="r">' + f2((orderValue() - b.total * q) * ex) + '</td>' : '') + '</tr>' : '') + '</tfoot>';
    var mb = $('#mxMonB');
    if (mb) {
      var m = {};
      S.pos.forEach(function (p) { var d = p.ship_date || S.header.ship_end || ''; var k = d ? d.slice(0, 7) : 'No date'; m[k] = m[k] || { pos: [], q: 0, v: 0 }; var pq = poQty(p); m[k].pos.push(p.po_no || '?'); m[k].q += pq; m[k].v += pq * num(p.fob || S.header.fob); });
      var keys = Object.keys(m).sort();
      mb.innerHTML = '<thead><tr><th class="l">Ship Month</th><th class="l">POs</th><th class="r">Qty (Pcs)</th><th class="r">Budget (USD)</th><th class="r">FOB Value (USD)</th><th class="r">Margin (USD)</th></tr></thead><tbody>' +
        keys.map(function (k2) { var r = m[k2], bud = r.q * b.total; var mm = /^(\d{4})-(\d\d)$/.exec(k2); return '<tr><td class="l">' + (mm ? MON[+mm[2] - 1] + ' ' + mm[1] : k2) + '</td><td class="l">' + esc(r.pos.join(', ')) + '</td><td class="r">' + f0(r.q) + '</td><td class="r b">' + f2(bud) + '</td><td class="r">' + f2(r.v) + '</td><td class="r">' + f2(r.v - bud) + '</td></tr>'; }).join('') + '</tbody>';
    }
  }
  function budFromCosting() {
    var lines = [];
    var grpOf = { fabric: 'fabric', accessories: 'acc', trims: 'acc', packaging: 'pack' };
    S.costing.lines.forEach(function (l) {
      lines.push({ grp: grpOf[l.sec] || 'other', name: l.desc || l.code || 'Item', cons: l.cons, unit: l.unit, wastage: l.wastage, rate: l.rate, cost: '', key: l.id, remarks: l.supplier || '' });
    });
    var h = S.costing.head;
    var cmRate = num(h.eff) ? num(h.cpm) / (num(h.eff) / 100) : 0;
    lines.push({ grp: 'cm', name: 'CM: SMV × CPM ÷ Efficiency', cons: String(num(h.smv)), unit: 'min', wastage: 0, rate: String(Math.round(cmRate * 1e8) / 1e8), cost: '', key: 'cm',
      remarks: 'CPM ' + (h.cpm || 0) + ' · ' + (h.eff || 0) + '% eff.' });
    OTHER.forEach(function (o) { if (num(S.costing.other[o[0]])) lines.push({ grp: 'other', name: o[1], cons: '', unit: '', wastage: '', rate: '', cost: S.costing.other[o[0]], key: 'o:' + o[0], remarks: '' }); });
    S.budget.lines = lines; markDirty(); render();
    toast(lines.length + ' budget line(s) copied from the costing. Change any budget figure; the Actual/Costing column keeps the costing value.', 'ok', 'Budget', 5000);
  }

  /* ============================================================ STEP 6: REVIEW */
  function reviewPane() {
    var h = S.header, c = costing(), b = budget(), st = tnaStats(), q = orderQty(), nc = 0;
    S.pos.forEach(function (p) { nc += (p.colors || []).length; });
    var chk = function (ok, txt, small) { return '<div class="' + (ok ? 'ok' : 'no') + '"><i>' + (ok ? '✓' : '!') + '</i>' + txt + '<small>' + (small || '') + '</small></div>'; };
    var miss = [];
    if (!h.buyer_id) miss.push('buyer'); if (!h.style_no) miss.push('style no'); if (!h.item_id) miss.push('item'); if (!num(h.sewing_smv)) miss.push('sewing SMV'); if (!num(h.cm_per_pcs)) miss.push('CM / pcs');
    return '<div class="mx-row c2"><div class="mx-p"><div class="mx-ph">Checklist before saving</div><div class="mx-check">' +
        chk(!miss.length, 'Order &amp; style information', miss.length ? 'missing: ' + miss.join(', ') : nameOf(B.buyers, h.buyer_id) + ' · ' + esc(h.style_no)) +
        chk(q > 0 && S.pos.every(function (p) { return p.po_no; }), 'POs, colours &amp; sizes', S.pos.length + ' PO · ' + nc + ' colour · ' + f0(q) + ' pcs') +
        chk(st.n > 0, 'TNA', st.n ? st.n + ' activities · ' + st.lead + ' days · ' + st.late + ' delayed' : 'not planned (optional)') +
        chk(S.bom.lines.length > 0, 'BOM', S.bom.lines.length ? S.bom.lines.length + ' lines · ' + f3(S.bom.lines.reduce(function (a, l) { return a + bomAmt(l); }, 0)) + ' USD/pcs' : 'empty (optional)') +
        chk(c.total > 0, 'Costing', c.total ? 'total ' + f3(c.total) + ' · quoted FOB ' + f3(c.quoted) : 'empty (optional)') +
        chk(b.total > 0, 'Budget', b.total ? f3(b.total) + ' USD/pcs · order ' + f2(b.total * q) + ' USD' : 'empty (optional)') +
      '</div></div>' +
      '<div class="mx-p"><div class="mx-ph">What happens on Save Order</div><div class="mx-note">Every PO × colour becomes its own row in the <b>Order Sheet</b> (with order qty, cut allowance, SMV, CM, FOB, ship date and the size breakdown), so Cutting, Input, Sewing and Finishing can use it right away. ' +
        'Saving again updates those rows. A PO / colour that already has production cannot be removed. <b>Save as Draft</b> keeps everything here without touching the Order Sheet.</div>' +
        '<div class="mx-tw"><table class="mx-t"><thead><tr><th class="l">PO</th><th class="l">Colour</th><th class="r">Qty</th><th>Ship Date</th><th class="r">FOB</th><th>Order Sheet</th></tr></thead><tbody>' +
        S.pos.map(function (p) { return (p.colors || []).map(function (cc) { return '<tr><td class="l b">' + esc(p.po_no || '—') + '</td><td class="l"><span class="mx-swatch" style="background:' + esc(cc.swatch) + '"></span>' + esc(cc.color || '—') + '</td><td class="r">' + f0(colorQty(cc)) + '</td><td>' + (dmy(p.ship_date || h.ship_end) || '—') + '</td><td class="r">' + f3(p.fob || h.fob) + '</td><td>' + (cc.order_id ? '<span class="mx-badge Completed">row #' + cc.order_id + '</span>' : '<span class="mx-badge Pending">new</span>') + '</td></tr>'; }).join(''); }).join('') +
        '</tbody></table></div></div></div>';
  }

  /* ============================================================ events */
  function wireGlobal() {
    root.addEventListener('input', function (e) {
      var t = e.target, path = t.getAttribute('data-b'); if (!path) return;
      setPath(path, t.type === 'checkbox' ? t.checked : t.value); markDirty();
      if (step === 'order') {
        if (/\.color$/.test(path)) {               // colour name -> swatch + code
          var pc = path.replace(/\.color$/, ''), c = getPath(pc), sw = autoSwatch(t.value);
          if (sw && (!c._swTouched)) { c.swatch = sw; var si = t.parentNode.querySelector('input[type=color]'); if (si) si.value = sw; }
        }
        if (/\.swatch$/.test(path)) getPath(path.replace(/\.swatch$/, ''))._swTouched = true;
        orderCalc();
      } else if (step === 'tna') { if (t.type !== 'date') foot(); }
      else if (step === 'bom') bomCalc(); else if (step === 'costing') costCalc(); else if (step === 'budget') budCalc();
    });
    root.addEventListener('change', function (e) {
      var t = e.target, path = t.getAttribute('data-b');
      if (path) {
        setPath(path, t.value); markDirty();
        var tm = /^tna\.(\d+)\.(pstart|pend|aend)$/.exec(path), ta = tm && S.tna[+tm[1]];
        if (ta && ta.tpl) {
          if (tm[2] !== 'aend') tplTyped(ta, tm[2]);
          else if (ta.aend > TODAY) { ta.aend = ''; toast('The Actual Date cannot be after today.', 'warn', 'TNA'); render(); return; }
        }
        if (step === 'order' && /\.color$/.test(path)) { var c = getPath(path.replace(/\.color$/, '')); if (!c.color_code && c.color) { c.color_code = autoCode(c.color); var ci = t.parentNode.querySelector('.cc'); if (ci) ci.value = c.color_code; } }
        if (path === 'header.order_status') t.className = 'st-' + t.value.replace(/\s/g, '');
        if (step === 'tna' && t.type === 'date') {
          var ti = path.split('.')[1], a = S.tna[+ti];
          if (a && a.pstart && a.pend && a.pend < a.pstart) toast('Plan End is before Plan Start for "' + a.name + '".', 'warn', 'Check the dates');
          if (a && a.astart && a.aend && a.aend < a.astart) toast('Actual End is before Actual Start for "' + a.name + '".', 'warn', 'Check the dates');
          if (a && a.aend && !a.astart) { a.astart = a.aend; render(); return; }
          tnaDraw();
        }
        if (t.dataset.re || (step === 'budget' && /\.rate$/.test(path))) { render(); return; }
        if (step === 'bom' && /\.color$/.test(path)) { render(); return; }
      }
      if (t.matches('[data-act=pic]')) pickImage(t);
      if (t.id === 'mxPreset' && t.value) { $('#mxSizeTxt').value = (B.size_sets || {})[t.value]; applySizes(t.value ? B.size_sets[t.value] : $('#mxSizeTxt').value); }
      if (t.id === 'mxXlIn' && t.files && t.files[0]) readXl(t.files[0]);
    });
    root.addEventListener('keydown', function (e) {
      if (e.target.id === 'mxSizeTxt' && e.key === 'Enter') { e.preventDefault(); applySizes(e.target.value); }
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); saveStep(); }
      // Enter in a size cell moves down (like a sheet)
      if (e.key === 'Enter' && e.target.classList.contains('size-in')) {
        e.preventDefault(); var td = e.target.closest('td'), tr = td.closest('tr'), idx = Array.prototype.indexOf.call(tr.cells, td), nx = tr.nextElementSibling;
        if (nx && nx.cells[idx]) { var i2 = nx.cells[idx].querySelector('input'); if (i2) { i2.focus(); i2.select(); } }
      }
    });
    root.addEventListener('click', function (e) {
      var s = e.target.closest('[data-step]'); if (s) { go(s.dataset.step); return; }
      var a = e.target.closest('[data-act]'); if (!a) return;
      if (a.tagName === 'A') e.preventDefault();
      var act = a.dataset.act, card = a.closest('.mx-po'), pi = card ? +card.dataset.pi : -1, tr = a.closest('tr');
      var idx = STEPS.map(function (x) { return x[0]; }).indexOf(step);
      switch (act) {
        case 'back': if (idx > 0) go(STEPS[idx - 1][0]); break;
        case 'next': if (idx < STEPS.length - 1) go(STEPS[idx + 1][0]); break;
        case 'new': (dirty ? ask('Discard the changes that are not saved?', { title: 'New order', yes: 'Discard', kind: 'warn' }) : Promise.resolve(true)).then(function (ok) { if (ok) newOrder(); }); break;
        case 'draft': save('draft'); break;
        case 'saveStep': saveStep(); break;
        case 'savenew': save('confirm', 'new'); break;
        case 'fab':
          if (S.header.fabric_type !== a.dataset.v) { S.header.fabric_type = a.dataset.v; markDirty(); render(); toast((a.dataset.v === 'knit' ? 'Knit' : 'Woven') + ': fabric units, width/weight fields and the TNA template follow this.', 'ok', 'Fabric type', 3500); }
          break;
        case 'sizes': applySizes($('#mxSizeTxt').value); break;
        case 'po-import': xlTarget = 'po'; $('#mxXlIn').value = ''; $('#mxXlIn').click(); break;
        case 'po-blank': download('PO_sheet.xlsx', [{ name: 'PO', headers: ['PO No', 'Ship Date', 'FOB', 'Country', 'Color', 'Color Code'].concat(sizes().length ? sizes() : ['S', 'M', 'L', 'XL']), rows: [] }]); break;
        case 'po-add': S.pos.push(newPO()); markDirty(); render(); setTimeout(function () { var x = $$('.mx-po .pono').pop(); if (x) { x.focus(); x.scrollIntoView({ block: 'center' }); } }, 30); break;
        case 'po-copy': { var src = S.pos[pi], cp = JSON.parse(JSON.stringify(src)); cp.po_no = ''; cp._closed = false; cp.colors.forEach(function (c) { delete c.order_id; delete c.in_production; }); S.pos.splice(pi + 1, 0, cp); markDirty(); render(); toast('PO copied - enter the new PO number.', 'ok', 'Duplicate'); break; }
        case 'po-edit': { var pn = card.querySelector('.pono'); if (card.classList.contains('closed')) { S.pos[pi]._closed = false; card.classList.remove('closed'); } pn.focus(); pn.select(); break; }
        case 'po-del':
          ask('Delete PO ' + (S.pos[pi].po_no || (pi + 1)) + ' with ' + f0(poQty(S.pos[pi])) + ' pcs?' + (S.pos[pi].colors.some(function (c) { return c.order_id; }) ? ' Its Order Sheet rows are removed when you save the order.' : ''), { title: 'Delete PO', yes: 'Delete', kind: 'danger' })
            .then(function (ok) { if (ok) { S.pos.splice(pi, 1); if (!S.pos.length) S.pos.push(newPO()); markDirty(); render(); } });
          break;
        case 'po-toggle': S.pos[pi]._closed = !S.pos[pi]._closed; card.classList.toggle('closed'); break;
        case 'po-collapse': S.pos.forEach(function (p) { p._closed = true; }); $$('.mx-po').forEach(function (c) { c.classList.add('closed'); }); break;
        case 'po-expand': S.pos.forEach(function (p) { p._closed = false; }); $$('.mx-po').forEach(function (c) { c.classList.remove('closed'); }); break;
        case 'color-add': S.pos[pi].colors.push(newColor()); markDirty(); render(); setTimeout(function () { var rows = $$('.mx-po[data-pi="' + pi + '"] tbody tr'); var x = rows[rows.length - 1]; if (x) x.querySelector('.ci').focus(); }, 30); break;
        case 'color-edit': { var c0 = tr.querySelector('.ci'); c0.focus(); c0.select(); break; }
        case 'color-del': {
          var ci = +tr.dataset.ci, col = S.pos[pi].colors[ci];
          ask('Remove colour ' + (col.color || (ci + 1)) + ' (' + f0(colorQty(col)) + ' pcs)?', { title: 'Remove colour', yes: 'Remove', kind: 'danger' }).then(function (ok) { if (ok) { S.pos[pi].colors.splice(ci, 1); markDirty(); render(); } });
          break;
        }
        /* Order Process, Documents */
        case 'op-pick': processPick(a, +tr.dataset.op); break;
        case 'op-co': companyPick(a, +tr.dataset.op); break;
        case 'tpl-open': tplOpen(a); break;
        case 'op-all': processAll(); break;
        case 'op-add': {
          var e0 = S.proc.map(function (r) { return r.code; }).indexOf('');
          if (e0 < 0) { S.proc.push({ code: '', supplier_no: null, supplier_name: null }); e0 = S.proc.length - 1; }
          markDirty(); procDraw(); processPick($('#mxOPb tr[data-op="' + e0 + '"] .s'), e0); break; }
        case 'op-del': {
          var oi = +tr.dataset.op;
          S.proc.splice(oi, 1); markDirty(); procDraw(); break; }
        case 'doc-up': docPick(a.dataset.k); break;
        /* TNA */
        case 'tpl-save': tplSave(); break;
        case 'tna-load': if (!orderOk()) { toast('Get the order approved by a Merch Manager first.', 'error', 'TNA is locked', 6000); break; } tnaGenerate(); break;
        case 'tna-add': if (!orderOk()) { toast('Get the order approved by a Merch Manager first.', 'error', 'TNA is locked', 6000); break; } { if (!S.tna.some(function (x) { return x.kind === 'group'; })) S.tna.push({ kind: 'group', name: 'General' }); var last = S.tna.filter(function (x) { return x.kind === 'act'; }).pop(); S.tna.push({ kind: 'act', name: 'New activity', pstart: last ? last.pend : (S.header.order_date || TODAY), pend: last ? addDays(last.pend, 3) : addDays(S.header.order_date || TODAY, 3), astart: '', aend: '', remark: '', ms: false }); markDirty(); render(); focusLastTna(); break; }
        case 'tna-addgrp': if (!orderOk()) { toast('Get the order approved by a Merch Manager first.', 'error', 'TNA is locked', 6000); break; } S.tna.push({ kind: 'group', name: 'New group' }); markDirty(); render(); break;
        case 'tna-addin': if (!orderOk()) { toast('Get the order approved by a Merch Manager first.', 'error', 'TNA is locked', 6000); break; } { var gi = +tr.dataset.ti, j = gi + 1; while (j < S.tna.length && S.tna[j].kind !== 'group') j++; var prevA = S.tna[j - 1] && S.tna[j - 1].kind === 'act' ? S.tna[j - 1] : null;
          S.tna.splice(j, 0, { kind: 'act', name: 'New activity', pstart: prevA ? prevA.pend : (S.header.order_date || TODAY), pend: prevA ? addDays(prevA.pend, 3) : addDays(S.header.order_date || TODAY, 3), astart: '', aend: '', remark: '', ms: false });
          S.tna[gi]._closed = false; markDirty(); render(); var row = $('tr[data-ti="' + j + '"] .ci'); if (row) { row.focus(); row.select(); } break; }
        case 'tna-del': { var ti = +tr.dataset.ti; ask('Delete the activity "' + S.tna[ti].name + '"?', { title: 'Delete activity', yes: 'Delete', kind: 'danger' }).then(function (ok) { if (ok) { S.tna.splice(ti, 1); markDirty(); render(); } }); break; }
        case 'tna-delgrp': { var g0 = +tr.dataset.ti, k2 = g0 + 1; while (k2 < S.tna.length && S.tna[k2].kind !== 'group') k2++;
          ask('Delete the group "' + S.tna[g0].name + '" and its ' + (k2 - g0 - 1) + ' activities?', { title: 'Delete group', yes: 'Delete', kind: 'danger' }).then(function (ok) { if (ok) { S.tna.splice(g0, k2 - g0); markDirty(); render(); } }); break; }
        case 'tna-edit': { var nm = tr.querySelector('.ci'); nm.focus(); nm.select(); break; }
        case 'tg-toggle': { var gg = S.tna[+tr.dataset.ti]; gg._closed = !gg._closed; render(); break; }
        case 'tna-expand': S.tna.forEach(function (x) { x._closed = false; }); render(); break;
        case 'tna-collapse': S.tna.forEach(function (x) { if (x.kind === 'group') x._closed = true; }); render(); break;
        case 'g-scale': ui.gScale = a.dataset.v; $$('.mx-gseg button').forEach(function (b2) { b2.classList.toggle('on', b2.dataset.v === ui.gScale); }); $('#mxGantt')._scrolled = false; tnaDraw(); break;
        case 'g-left': $('#mxGantt').scrollLeft -= $('#mxGantt').clientWidth / 2; break;
        case 'g-right': $('#mxGantt').scrollLeft += $('#mxGantt').clientWidth / 2; break;
        case 'tna-xl': exportTna(); break;
        case 'orders': openOrders(); break;
        /* all sections on one page */
        case 'all': step = 'all'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); autoLink(); break;
        case 'steps': step = 'order'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
        /* supplier / buyer quick add */
        case 'sup-add': addSupplier(a.dataset.b); break;
        case 'buyer-add': addBuyer(); break;
        case 'bom-report':
          if (!S.id) { toast('Save the order first - the report reads the saved BOM.', 'warn', 'BOM report'); break; }
          window.open('/order-sheet/merch/' + S.id + '/bom-report?prices=' + a.dataset.v, '_blank');
          break;
        /* BOM */
        case 'bom-tab': ui.bomTab = a.dataset.v; render(); break;
        case 'ord-check': {
          var cNote = window.prompt('What was checked? (e.g. budget re-approved, bookings kept)') || ''; if (!cNote.trim()) break;
          fetch('/order-sheet/merch/' + S.id + '/order/flag-check', { method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: cNote }) })
            .then(function (r) { return r.json().catch(function () { return { ok: false, msg: 'Server error (' + r.status + ')' }; }); })
            .then(function (d) { if (!d.ok) { toast(d.msg || 'Not done.', 'error', 'Order', 7000); return; } apply(d.data); render(); toast(d.msg, 'ok', 'Order', 5000); });
          break; }
        case 'ord-adv': case 'ord-back': {
          if (dirty) { toast('Save the order first, then press this.', 'error', 'Unsaved changes', 5000); break; }
          var oBack = act === 'ord-back', oNote = '';
          if (oBack) { oNote = window.prompt('Why does the order go back? (it must be approved again)') || ''; if (!oNote.trim()) break; }
          fetch('/order-sheet/merch/' + S.id + '/order/' + (oBack ? 'send-back' : 'approve'), { method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(oBack ? { note: oNote } : { seen_status: +a.dataset.s }) })
            .then(function (r) { return r.json().catch(function () { return { ok: false, msg: 'Server error (' + r.status + ')' }; }); })
            .then(function (d) { if (!d.ok) { toast(d.msg || 'Not done.', 'error', 'Order', 7000); return; } apply(d.data); render(); toast(d.msg, 'ok', 'Order', 5000); });
          break; }
        case 'bom-adv': case 'bom-back': {
          if (dirty) { toast('Save the order first, then press this.', 'error', 'Unsaved changes', 5000); break; }
          var isBack = act === 'bom-back', note = '';
          if (isBack) { note = window.prompt('Why does the BOM go back to Draft?') || ''; if (!note.trim()) break; }
          fetch('/order-sheet/merch/' + S.id + '/bom/' + (isBack ? 'send-back' : 'advance'), { method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isBack ? { note: note } : { seen_status: +a.dataset.s }) })
            .then(function (r) { return r.json().catch(function () { return { ok: false, msg: 'Server error (' + r.status + ')' }; }); })
            .then(function (d) { if (!d.ok) { toast(d.msg || 'Not done.', 'error', 'BOM', 7000); return; } apply(d.data); render(); toast(d.msg, 'ok', 'BOM', 5000); });
          break; }
        case 'bom-add': if (!bomOpen()) { toast((S.bomSt && S.bomSt.locked) ? 'The BOM is ' + S.bomSt.label + ' - send it back to Draft to change it.' : 'Fill the TNA and get it approved by the Merch Manager first.', 'error', 'BOM is locked', 6000); break; }
        {  var sec = a.dataset.sec || (ui.bomTab !== 'all' && ui.bomTab !== 'summary' ? ui.bomTab : 'fabric'); S.bom.lines.push(bomLine(sec)); markDirty(); if (ui.bomTab !== 'all' && ui.bomTab !== sec) ui.bomTab = sec; render();
          setTimeout(function () { var r = $('tr[data-li="' + (S.bom.lines.length - 1) + '"]'); if (r) { r.scrollIntoView({ block: 'center' }); r.querySelectorAll('.ci')[1].focus(); } }, 30); break; }
        case 'bom-edit': { var x0 = tr.querySelectorAll('.ci')[1]; if (x0) { x0.focus(); x0.select(); } break; }
        case 'bom-del': { var li = +tr.dataset.li; ask('Delete "' + (S.bom.lines[li].desc || 'this line') + '" from the BOM?', { title: 'Delete BOM line', yes: 'Delete', kind: 'danger' }).then(function (ok) { if (ok) { S.bom.lines.splice(li, 1); markDirty(); render(); } }); break; }
        case 'bom-template': if (!bomOpen()) { toast((S.bomSt && S.bomSt.locked) ? 'The BOM is ' + S.bomSt.label + ' - send it back to Draft to change it.' : 'Fill the TNA and get it approved by the Merch Manager first.', 'error', 'BOM is locked', 6000); break; } { var have = {}; S.bom.lines.forEach(function (l) { have[l.sec + '|' + String(l.desc).toUpperCase()] = 1; }); var addN = 0;
          BOM_T[fab()].forEach(function (t2) { if (!have[t2[0] + '|' + t2[1].toUpperCase()]) { S.bom.lines.push(bomLine(t2[0], t2[1], t2[2])); addN++; } }); markDirty(); ui.bomTab = 'all'; render();
          toast(addN + ' usual ' + fab() + ' item(s) added (names only). Enter supplier, consumption and rate - delete what this style does not use.', 'ok', 'BOM template', 6000); break; }
        case 'bom-import': if (!bomOpen()) { toast((S.bomSt && S.bomSt.locked) ? 'The BOM is ' + S.bomSt.label + ' - send it back to Draft to change it.' : 'Fill the TNA and get it approved by the Merch Manager first.', 'error', 'BOM is locked', 6000); break; } xlTarget = 'bom'; $('#mxXlIn').value = ''; $('#mxXlIn').click(); break;
        case 'bom-xl': exportBom(); break;
        /* Costing */
        case 'cost-tab': { ui.costTab = a.dataset.v; $$('[data-act=cost-tab]').forEach(function (b2) { b2.classList.toggle('on', b2.dataset.v === ui.costTab); });
          var tgt = { fabric: '#mxCost-fabric', acc: '#mxCost-acc', trims: '#mxCost-acc', pack: '#mxCost-pack', cm: '#mxCostCm', other: '#mxCostOther', sum: '#mxCostSum' }[ui.costTab]; var el = $(tgt); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
        case 'cost-add': S.costing.lines.push(costLine(a.dataset.sec || 'fabric')); markDirty(); render(); break;
        case 'cost-edit': { var x1 = tr.querySelectorAll('.ci')[1]; if (x1) { x1.focus(); x1.select(); } break; }
        case 'cost-del': { var ix = +a.dataset.i; S.costing.lines.splice(ix, 1); markDirty(); render(); break; }
        case 'cost-frombom': copyFromBom(); break;
        case 'cost-import': xlTarget = 'costing'; $('#mxXlIn').value = ''; $('#mxXlIn').click(); break;
        case 'cost-xl': exportCosting(); break;
        case 'cost-usecm': { var cc = costing(); S.header.cm_per_pcs = (Math.round(cc.earned * 1000) / 1000).toString(); if (num(S.costing.head.smv)) S.header.sewing_smv = S.costing.head.smv; markDirty();
          toast('Order CM / Pcs = ' + f3(cc.earned) + (num(S.costing.head.smv) ? ', Sewing SMV = ' + S.costing.head.smv : '') + '. Save the order to update the Order Sheet.', 'ok', 'Commercial updated', 5000); foot(); break; }
        /* Budget */
        case 'bud-tab': ui.budTab = a.dataset.v; $$('[data-act=bud-tab]').forEach(function (b2) { b2.classList.toggle('on', b2.dataset.v === ui.budTab); }); $('#mxBudMain').innerHTML = budMain(); budCalc(); break;
        case 'bud-fromcost': if (!budOpen()) { toast('The Costing does not meet the buyer target FOB yet - fix the Costing first.', 'error', 'Budget is locked', 6000); break; } 
          if (!S.costing.lines.length && !cmCost() && !otherCost()) { toast('The costing is empty - fill the Costing step first (or Copy from BOM there).', 'warn', 'Nothing to copy'); break; }
          (S.budget.lines.length ? ask('Replace the current budget lines with the costing?', { title: 'Copy from Costing', yes: 'Replace', kind: 'warn' }) : Promise.resolve(true)).then(function (ok) { if (ok) budFromCosting(); });
          break;
        case 'bud-add': if (!budOpen()) { toast('The Costing does not meet the buyer target FOB yet - fix the Costing first.', 'error', 'Budget is locked', 6000); break; } S.budget.lines.push({ grp: a.dataset.g, name: '', cons: '', unit: '', wastage: '', rate: '', cost: '', key: '', remarks: '' }); markDirty(); ui.budTab = 'details'; render(); break;
        case 'bud-del': S.budget.lines.splice(+a.dataset.i, 1); markDirty(); render(); break;
        case 'bud-import': if (!budOpen()) { toast('The Costing does not meet the buyer target FOB yet - fix the Costing first.', 'error', 'Budget is locked', 6000); break; } xlTarget = 'budget'; $('#mxXlIn').value = ''; $('#mxXlIn').click(); break;
        case 'bud-xl': exportBudget(); break;
      }
    });
    procDrag();
    // open a saved order
    var box = $('#mxOpen'), list = null, t0;
    var close = function () { if (list) { list.remove(); list = null; } };
    var show = function () {
      clearTimeout(t0); t0 = setTimeout(function () {
        fetch(API + '/list?q=' + encodeURIComponent(box.value), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
          close(); var rows = (d && d.rows) || [];
          list = document.createElement('div'); list.className = 'mx-list';
          list.innerHTML = rows.length ? rows.map(function (r) { return '<div data-id="' + r.id + '">' + (r.our_ref ? '<span class="mx-badge">Ref ' + esc(r.our_ref) + '</span> ' : '') + '<b>' + esc(r.style_no || '—') + '</b> ' + esc(r.buyer || '') + ' <span class="mx-badge ' + (r.state === 'confirmed' ? 'Completed' : 'InProgress') + '">' + (r.state === 'confirmed' ? 'Saved' : 'Draft') + '</span><small>' + esc(r.order_no || '') + ' · ' + f0(r.qty) + ' pcs · ' + r.pos + ' PO</small></div>'; }).join('') : '<div class="mx-mute">No saved orders found.</div>';
          var rc = box.getBoundingClientRect(); list.style.top = (rc.bottom + window.scrollY + 4) + 'px'; list.style.left = Math.max(8, rc.right + window.scrollX - 420) + 'px';
          document.body.appendChild(list);
          list.addEventListener('mousedown', function (ev) { var it = ev.target.closest('[data-id]'); if (!it) return; ev.preventDefault(); close(); box.value = '';
            (dirty ? ask('Open another order? Changes that are not saved will be lost.', { title: 'Open order', yes: 'Open', kind: 'warn' }) : Promise.resolve(true)).then(function (ok) { if (ok) load(+it.dataset.id); }); });
        });
      }, 180);
    };
    box.addEventListener('focus', show); box.addEventListener('input', show); box.addEventListener('blur', function () { setTimeout(close, 150); });
  }
  function focusLastTna() { setTimeout(function () { var r = $$('#mxTnaList tbody tr:not(.grp)').pop(); if (r) { var x = r.querySelector('.ci'); r.scrollIntoView({ block: 'center' }); x.focus(); x.select(); } }, 30); }

  /* ------------------------------------------------------------ costing helpers */
  function copyFromBom() {
    if (!S.bom.lines.length) { toast('The BOM is empty - fill the BOM step first.', 'warn', 'Nothing to copy'); return; }
    var doIt = function () {
      var dz = S.bom.head.basis === 'Per Dozen' ? 12 : 1, other = {};
      S.costing.lines = S.bom.lines.filter(function (l) { return l.sec !== 'print' && l.sec !== 'wash'; }).map(function (l) {
        return { id: uid(), sec: l.sec, code: l.code, desc: l.desc, supplier: l.supplier, color: l.color, width: l.width, weight: l.weight, spec: l.spec,
          cons: l.cons === '' ? '' : String(Math.round(num(l.cons) / dz * 10000) / 10000), wastage: l.allow, unit: l.unit, rate: l.rate };
      });
      var pr = 0, wa = 0; S.bom.lines.forEach(function (l) { if (l.sec === 'print') pr += bomAmt(l); if (l.sec === 'wash') wa += bomAmt(l); });
      if (pr) other.print = (Math.round(pr * 1000) / 1000).toString(); if (wa) other.wash = (Math.round(wa * 1000) / 1000).toString();
      Object.keys(other).forEach(function (k) { S.costing.other[k] = other[k]; });
      markDirty(); render(); toast(S.costing.lines.length + ' line(s) copied from the BOM (per pcs, allowance → wastage).', 'ok', 'Copy from BOM');
    };
    if (S.costing.lines.length) ask('Replace the costing lines with the BOM lines?', { title: 'Copy from BOM', yes: 'Replace', kind: 'warn' }).then(function (ok) { if (ok) doIt(); });
    else doIt();
  }

  /* ------------------------------------------------------------ All Orders pop-up */
  function openOrders() {
    var ov = document.createElement('div');
    ov.className = 'mx-pm';
    ov.innerHTML = '<div class="mx-pm-b wide"><div class="mx-pm-h"><b>All orders</b>' +
      '<span>Buyer বা Style বেছে নিন — ফর্মটা সেই অর্ডারের নিজের PO, colour ও size দিয়ে ভরে যাবে</span></div>' +
      '<div class="mx-of"><input id="mxOq" placeholder="Job No / Style / Order No / Buyer" autocomplete="off">' +
      '<select id="mxOb"><option value="">All buyers</option></select>' +
      '<input id="mxOs" placeholder="Style" autocomplete="off"></div>' +
      '<div class="mx-ow" id="mxOlist"></div>' +
      '<div class="mx-pm-a"><span id="mxOcount" class="mx-mute"></span><span style="flex:1"></span>' +
      '<button type="button" class="mx-b" data-x="no">Close</button></div></div>';
    document.body.appendChild(ov);
    var q1 = ov.querySelector('#mxOq'), q2 = ov.querySelector('#mxOb'), q3 = ov.querySelector('#mxOs');
    var box = ov.querySelector('#mxOlist'), cnt = ov.querySelector('#mxOcount');
    var t = null, buyersDone = false;
    function paint(rows) {
      box.innerHTML = '<table class="mx-otbl"><thead><tr><th>Job No</th><th>Buyer</th><th>Style</th>' +
        '<th>Season</th><th class="n">PO</th><th class="n">Qty</th><th class="n">Order No</th><th></th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (r) {
          return '<tr data-id="' + r.id + '"><td><b>' + esc(r.our_ref || '—') + '</b></td>' +
            '<td>' + esc(r.buyer || '—') + '</td>' +
            '<td>' + esc(r.style_no || '—') + (r.style_name ? '<small> ' + esc(r.style_name) + '</small>' : '') + '</td>' +
            '<td>' + esc(r.season || '') + '</td><td class="n">' + r.pos + '</td>' +
            '<td class="n">' + f0(r.qty) + '</td><td class="n">' + esc(r.order_no || '') + '</td>' +
            '<td class="n"><span class="mx-op">Open →</span></td></tr>';
        }).join('') : '<tr><td colspan="8" class="mx-mute">No order matches.</td></tr>') +
        '</tbody></table>';
      cnt.textContent = rows.length + ' order(s)';
    }
    function pull() {
      clearTimeout(t);
      t = setTimeout(function () {
        fetch(API + '/orders?q=' + encodeURIComponent(q1.value) + '&buyer=' + encodeURIComponent(q2.value) +
              '&style=' + encodeURIComponent(q3.value), { credentials: 'same-origin' })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (!buyersDone && d && d.buyers) {
              buyersDone = true;
              q2.insertAdjacentHTML('beforeend', d.buyers.map(function (b) { return '<option>' + esc(b) + '</option>'; }).join(''));
            }
            paint((d && d.rows) || []);
          }).catch(function () { box.innerHTML = '<div class="mx-mute">Could not read the order list.</div>'; });
      }, 220);
    }
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.dataset.x === 'no') { ov.remove(); document.removeEventListener('keydown', key); return; }
      var tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      var id = +tr.dataset.id;
      ov.remove(); document.removeEventListener('keydown', key);
      (dirty ? ask('Open another order? Changes that are not saved will be lost.', { title: 'Open order', yes: 'Open', kind: 'warn' })
             : Promise.resolve(true)).then(function (ok) { if (ok) load(id); });
    });
    var key = function (e) { if (e.key === 'Escape') { ov.remove(); document.removeEventListener('keydown', key); } };
    document.addEventListener('keydown', key);
    q1.addEventListener('input', pull); q3.addEventListener('input', pull); q2.addEventListener('change', pull);
    pull();
    setTimeout(function () { q1.focus(); }, 60);
  }

  /* ------------------------------------------------------------ small form pop-up (new supplier / buyer) */
  function promptBox(title, sub, fields, okLabel) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'mx-pm';
      ov.innerHTML = '<div class="mx-pm-b"><div class="mx-pm-h"><b>' + esc(title) + '</b>' +
        (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div><div class="mx-pm-f">' +
        fields.map(function (f) {
          return '<label>' + esc(f.label) + '<input data-f="' + f.k + '" value="' + esc(f.value || '') +
            '" placeholder="' + esc(f.ph || '') + '"' + (f.list ? ' list="' + f.list + '"' : '') + '></label>';
        }).join('') + '</div><div class="mx-pm-a"><button type="button" class="mx-b" data-x="no">Cancel</button>' +
        '<button type="button" class="mx-b pri" data-x="ok">' + esc(okLabel || 'Save') + '</button></div></div>';
      document.body.appendChild(ov);
      var first = ov.querySelector('input');
      if (first) setTimeout(function () { first.focus(); }, 40);
      var key = function (e) { if (e.key === 'Escape') done(null); };
      var done = function (v) { ov.remove(); document.removeEventListener('keydown', key); resolve(v); };
      document.addEventListener('keydown', key);
      ov.addEventListener('click', function (e) {
        if (e.target === ov) return done(null);
        var b = e.target.closest('[data-x]');
        if (!b) return;
        if (b.dataset.x === 'no') return done(null);
        var out = {};
        Array.prototype.forEach.call(ov.querySelectorAll('[data-f]'), function (i) { out[i.dataset.f] = i.value.trim(); });
        done(out);
      });
      ov.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); ov.querySelector('[data-x="ok"]').click(); }
      });
    });
  }

  function addSupplier(path) {
    promptBox('New supplier', 'Saved in the supplier master, so Booking, PI and Purchase find it too.',
      [{ k: 'name', label: 'Supplier name *', ph: 'e.g. STAR LABELS LTD.' },
       { k: 'origin', label: 'Country / origin', ph: 'Bangladesh' },
       { k: 'person', label: 'Contact person', ph: 'optional' }], 'Add supplier')
      .then(function (v) {
        if (!v) return;
        if (!v.name) { toast('The supplier name is required.', 'warn', 'New supplier'); return; }
        fetch(API + '/supplier', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (!d || !d.ok) { toast((d && d.msg) || 'Could not save the supplier.', 'error', 'New supplier'); return; }
            if (SUP && !SUP.some(function (x) { return x.name === d.name; })) SUP.unshift({ no: d.no, name: d.name, origin: v.origin || '', person: v.person || '' });
            var dl = document.getElementById('mxSupList');
            if (dl && !Array.prototype.some.call(dl.options, function (o) { return o.value === d.name; })) {
              dl.insertAdjacentHTML('afterbegin', '<option value="' + esc(d.name) + '">' + esc(d.no) + '</option>');
            }
            if (path) setPath(path, d.name);
            markDirty(); render(); toast(d.msg, 'ok', 'Supplier');
          })
          .catch(function () { toast('Could not reach the server.', 'error', 'New supplier'); });
      });
  }

  function addBuyer() {
    promptBox('New buyer', 'The buyer number is given by the system; the order can use it at once.',
      [{ k: 'name', label: 'Buyer name *', ph: 'e.g. H&M' },
       { k: 'short_name', label: 'Short name', ph: 'optional' },
       { k: 'country', label: 'Country', ph: 'optional' }], 'Add buyer')
      .then(function (v) {
        if (!v) return;
        if (!v.name) { toast('The buyer name is required.', 'warn', 'New buyer'); return; }
        fetch(API + '/buyer', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (!d || !d.ok) { toast((d && d.msg) || 'Could not save the buyer.', 'error', 'New buyer'); return; }
            if (!(B.buyers || []).some(function (x) { return String(x.id) === String(d.id); })) B.buyers.push({ id: d.id, name: d.name });
            B.buyers.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
            if (B.oe && B.oe.buyer_no && d.buyer_no) B.oe.buyer_no[d.id] = d.buyer_no;
            S.header.buyer_id = d.id;
            markDirty(); render(); toast(d.msg, 'ok', 'Buyer');
          })
          .catch(function () { toast('Could not reach the server.', 'error', 'New buyer'); });
      });
  }

  /* ------------------------------------------------------------ Excel */
  var xlTarget = null;
  function download(filename, sheets) {
    fetch(API + '/xlsx', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filename: filename, sheets: sheets }) })
      .then(function (r) { if (!r.ok) throw new Error(); return r.blob(); })
      .then(function (b) { var u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 3000); })
      .catch(function () { toast('Could not make the Excel file.', 'error', 'Export'); });
  }
  var fileBase = function () { return (S.header.style_no || 'order').replace(/[^\w.-]+/g, '_'); };
  function exportBom() {
    var H = ['Section', 'Code', 'Description', 'Construction', 'Supplier', 'Color', 'Width', 'Weight', 'Spec', 'Consumption', 'Allowance %', 'Total Req per Pcs', 'Unit', 'Rate USD', 'Amount USD per Pcs', 'Remarks'];
    download('BOM_' + fileBase() + '.xlsx', [{ name: 'BOM', headers: H, rows: S.bom.lines.map(function (l) { return [SEC_NAME[l.sec], l.code, l.desc, l.constr, l.supplier, l.color, l.width, l.weight, l.spec, num(l.cons), num(l.allow), +bomReq(l).toFixed(4), l.unit, num(l.rate), +bomAmt(l).toFixed(4), l.remarks]; }) }]);
  }
  function exportTna() {
    var H = ['Group', 'Activity', 'Plan Start', 'Plan End', 'Actual Start', 'Actual End', 'Status', 'Milestone', 'Remark'], rows = [], g = '';
    S.tna.forEach(function (a) { if (a.kind === 'group') { g = a.name; return; } rows.push([a.grp || g, a.name, a.pstart, a.pend, a.astart, a.aend, ST_LABEL[tnaStatus(a)], a.ms ? 'Yes' : '', a.remark]); });
    download('TNA_' + fileBase() + '.xlsx', [{ name: 'TNA', headers: H, rows: rows }]);
  }
  function exportCosting() {
    var c = costing(), H = ['Section', 'Code', 'Description', 'Supplier', 'Color', 'Width', 'Weight', 'Spec', 'Consumption per Pcs', 'Wastage %', 'Total Consumption', 'Unit', 'Rate USD', 'Amount USD'];
    var sum = [['Fabric', c.fabric], ['Accessories & Trims', c.acc], ['Packaging', c.pack], ['CM', c.cm], ['Other', c.other], ['Overhead', c.over], ['Total Cost', c.total], ['Markup', c.markup], ['Profit', c.profit], ['Quoted FOB', c.quoted], ['Buyer Target FOB', c.target]].map(function (r) { return [r[0], +r[1].toFixed(4)]; });
    download('Costing_' + fileBase() + '.xlsx', [{ name: 'Costing lines', headers: H, rows: S.costing.lines.map(function (l) { return [SEC_NAME[l.sec], l.code, l.desc, l.supplier, l.color, l.width, l.weight, l.spec, num(l.cons), num(l.wastage), +costReq(l).toFixed(4), l.unit, num(l.rate), +costAmt(l).toFixed(4)]; }) },
      { name: 'Summary', headers: ['Item', 'USD per Pcs'], rows: sum }]);
  }
  function exportBudget() {
    var b = budget(), H = ['Group', 'Cost Component', 'Consumption', 'Unit', 'Wastage %', 'Rate USD', 'Budget Cost USD per Pcs', 'Actual Costing USD per Pcs', 'Variance USD', 'Remarks'];
    var gname = {}; GROUPS.forEach(function (g) { gname[g[0]] = g[1]; });
    download('Budget_' + fileBase() + '.xlsx', [{ name: 'Budget', headers: H, rows: S.budget.lines.map(function (l) { var bc = budCost(l), a = budActual(l); return [gname[l.grp], l.name, l.cons, l.unit, l.wastage, l.rate, +bc.toFixed(4), a == null ? '' : +a.toFixed(4), a == null ? '' : +(bc - a).toFixed(4), l.remarks]; }) },
      { name: 'Summary', headers: ['Group', 'Budget USD per Pcs', 'Costing USD per Pcs', 'Order Qty', 'Order Budget USD'], rows: GROUPS.map(function (g) { return [g[1], +b.g[g[0]].b.toFixed(4), +b.g[g[0]].a.toFixed(4), orderQty(), +(b.g[g[0]].b * orderQty()).toFixed(2)]; }) }]);
  }
  function secOf(v) { var s = String(v || '').toLowerCase(); if (/fab/.test(s)) return 'fabric'; if (/trim/.test(s)) return 'trims'; if (/pack|poly|carton/.test(s)) return 'packaging'; if (/print|emb/.test(s)) return 'print'; if (/wash|special/.test(s)) return 'wash'; return 'accessories'; }
  function pick(r, keys) { for (var i = 0; i < keys.length; i++) { if (r[keys[i]] != null && String(r[keys[i]]).trim() !== '') return r[keys[i]]; } return ''; }
  function readPo(file) {
    var fd = new FormData(); fd.append('file', file);
    fetch(API + '/po-sheet', { method: 'POST', credentials: 'same-origin', body: fd }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { toast((d && d.msg) || 'Could not read the file.', 'error', 'PO sheet', 9000); return; }
      if (d.errors.length) { ask('Nothing was added. Correct these in the sheet and import it again:\n\n' + d.errors.slice(0, 12).join('\n') + (d.errors.length + d.more > 12 ? '\n… and ' + (d.errors.length + d.more - 12) + ' more' : ''), { title: 'PO sheet', yes: 'OK', kind: 'warn' }); return; }
      var have = {}; S.pos.forEach(function (p) { if ((p.po_no || '').trim()) have[p.po_no.trim().toUpperCase()] = 1; });
      var add = d.pos.filter(function (p) { return !have[p.po_no.toUpperCase()]; }), dup = d.pos.length - add.length;
      if (!add.length) { toast('Every PO of this sheet is already on the order.', 'warn', 'PO sheet', 6000); return; }
      var q = 0, nc = 0; add.forEach(function (p) { p.colors.forEach(function (c) { q += c.qty; nc++; }); });
      var cur = sizes(), up = cur.map(function (s) { return s.toUpperCase(); }), used = {};
      S.pos.forEach(function (p) { (p.colors || []).forEach(function (c) { Object.keys(c.sizes || {}).forEach(function (s) { if (num(c.sizes[s])) used[s.toUpperCase()] = 1; }); }); });
      var list = cur.filter(function (s) { return used[s.toUpperCase()] || d.sizes.indexOf(s.toUpperCase()) >= 0; });
      d.sizes.forEach(function (s) { var i = up.indexOf(s); if (i < 0) list.push(s); });
      ask(add.length + ' PO, ' + nc + ' colour(s), ' + f0(q) + ' pcs' + (d.sizes.length ? '\nSizes: ' + d.sizes.join(', ') : '\nNo sizes in the sheet: the colour quantity is taken.') + (dup ? '\n' + dup + ' PO already on the order is left out.' : '') + (d.notes.length ? '\n' + d.notes.join('\n') : ''),
        { title: 'Add these PO lines?', yes: 'Add' }).then(function (ok) {
          if (!ok) return;
          S.pos = S.pos.filter(function (p) { return (p.po_no || '').trim() || poQty(p); });
          if (d.sizes.length) S.header.size_set = list.join(',');
          add.forEach(function (p) { p.colors.forEach(function (c) { var n = {}; Object.keys(c.sizes).forEach(function (s) { n[list.filter(function (x) { return x.toUpperCase() === s; })[0] || s] = c.sizes[s]; }); c.sizes = n; }); S.pos.push(p); });
          markDirty(); render(); toast(f0(q) + ' pcs added. Check them, then save.', 'ok', 'PO sheet', 6000);
        });
    }).catch(function () { toast('Could not read the file.', 'error', 'PO sheet'); });
  }
  function readXl(file) {
    if (xlTarget === 'po') { readPo(file); return; }
    var fd = new FormData(); fd.append('file', file);
    fetch(API + '/xlsx-read', { method: 'POST', credentials: 'same-origin', body: fd }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { toast((d && d.msg) || 'Could not read the file.', 'error', 'Import'); return; }
      var rows = d.rows || [], n = 0;
      if (xlTarget === 'bom' || xlTarget === 'costing') {
        rows.forEach(function (r) {
          var desc = pick(r, ['description', 'material_description', 'item_description', 'item', 'material']); if (!desc) return;
          var base = { sec: secOf(pick(r, ['section', 'type', 'category'])), code: String(pick(r, ['code', 'material_code', 'item_code'])), desc: String(desc), constr: String(pick(r, ['construction', 'composition', 'construction___composition'])),
            supplier: String(pick(r, ['supplier'])), color: String(pick(r, ['color', 'colour'])), width: String(pick(r, ['width', 'width_inch', 'dia'])), weight: String(pick(r, ['weight', 'gsm', 'weight_oz'])),
            spec: String(pick(r, ['spec', 'size_spec', 'size'])), unit: String(pick(r, ['unit', 'uom']) || (secOf(pick(r, ['section'])) === 'fabric' ? UNITS_FAB[fab()][0] : 'Pcs')), rate: String(pick(r, ['rate_usd', 'rate', 'price'])) };
          var cons = String(pick(r, ['consumption', 'consumption_per_pcs', 'cons'])), al = String(pick(r, ['allowance_%', 'allowance', 'wastage_%', 'wastage']));
          if (xlTarget === 'bom') { base.cons = cons; base.allow = al; base.remarks = String(pick(r, ['remarks'])); S.bom.lines.push(base); }
          else { base.id = uid(); base.cons = cons; base.wastage = al; S.costing.lines.push(base); }
          n++;
        });
      } else if (xlTarget === 'budget') {
        var gmap = function (v) { var s = String(v || '').toLowerCase(); if (/fab/.test(s)) return 'fabric'; if (/acc|trim/.test(s)) return 'acc'; if (/pack/.test(s)) return 'pack'; if (/cm|cut/.test(s)) return 'cm'; return 'other'; };
        rows.forEach(function (r) {
          var name = pick(r, ['cost_component', 'component', 'name', 'item']); if (!name) return;
          S.budget.lines.push({ grp: gmap(pick(r, ['group', 'section'])), name: String(name), cons: String(pick(r, ['consumption', 'cons'])), unit: String(pick(r, ['unit'])), wastage: String(pick(r, ['wastage_%', 'wastage'])),
            rate: String(pick(r, ['rate_usd', 'rate'])), cost: String(pick(r, ['budget_cost_usd_per_pcs', 'budget_cost', 'cost'])), key: '', remarks: String(pick(r, ['remarks'])) });
          n++;
        });
      }
      markDirty(); render();
      toast(n ? n + ' line(s) imported. Check them before saving.' : 'No usable rows found - the first row must hold the column names (e.g. Section, Description, Consumption, Unit, Rate).', n ? 'ok' : 'warn', 'Import', 6000);
    }).catch(function () { toast('Could not read the file.', 'error', 'Import'); });
  }

  /* ------------------------------------------------------------ picture */
  function pickImage(input) {
    var f = input.files && input.files[0]; if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) { toast('The picture must be PNG, JPG or WEBP.', 'warn', 'Style picture'); return; }
    if (f.size > 5 * 1024 * 1024) { toast('The picture must be 5 MB or smaller.', 'warn', 'Style picture'); return; }
    if (pendingImage) URL.revokeObjectURL(pendingImage.url);
    pendingImage = { file: f, url: URL.createObjectURL(f) };
    if (S.id) uploadImage(); else { markDirty(); render(); toast('The picture is saved together with the order.', 'ok', 'Style picture'); }
  }
  function uploadImage() {
    if (!pendingImage || !S.id) return Promise.resolve();
    var fd = new FormData(); fd.append('image', pendingImage.file);
    return fetch(API + '/' + S.id + '/image', { method: 'POST', credentials: 'same-origin', body: fd }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) { S.header.image_path = d.path; URL.revokeObjectURL(pendingImage.url); pendingImage = null; render(); toast('Style picture saved.', 'ok', 'Style picture'); }
      else toast((d && d.msg) || 'Could not save the picture.', 'error', 'Style picture');
    });
  }

  /* ------------------------------------------------------------ load / save */
  function clean(o) { return JSON.parse(JSON.stringify(o, function (k, v) { return k.charAt(0) === '_' && k !== '_closed' ? undefined : v; })); }
  function saveStep() { save(step === 'order' || step === 'save' || step === 'all' || S.state === 'confirmed' ? 'confirm' : 'draft'); }
  var busy = false;
  function save(mode, then) {
    if (busy || !B.can_edit) return;
    var h = S.header;
    if (!h.buyer_id) { go('order'); toast('Choose the buyer first.', 'warn', 'Missing information'); return; }
    if (!String(h.style_no || '').trim()) { go('order'); toast('Enter the Style No first.', 'warn', 'Missing information'); return; }
    if (mode === 'confirm' && !S.legacy) {
      var np = S.proc.filter(function (r) { return !r.code || (stepOf(r.code).outside && !r.supplier_no); })[0];
      if (np) {
        if (step !== 'order' && step !== 'all') go('order');
        toast(np.code ? 'Choose the company for ' + stepOf(np.code).name + '.' : 'Choose the process of the empty row, or remove the row.', 'warn', 'Order Process', 6000);
        return;
      }
    }
    busy = true; $$('#mxFoot .mx-b').forEach(function (b) { b.disabled = true; });
    var body = { id: S.id, mode: mode, header: h, pos: clean(S.pos).map(function (p) { delete p._closed; return p; }), tna: S.tnaPre ? [] : clean(S.tna), tna_want: S.tplWant || '', process: S.proc.filter(function (r) { return r.code; }), bom: S.bom, costing: S.costing, budget: S.budget, notes: S.notes };
    fetch(API + '/save', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, msg: 'Server error (' + r.status + ')' }; }); })
      .then(function (d) {
        busy = false;
        if (!d || !d.ok) { foot(); if (d && d.step === 1 && step !== 'order') go('order'); if (d && d.step === 2 && step !== 'tna') go('tna'); if (d && d.step === 3 && step !== 'bom') go('bom'); if (d && d.step === 4 && step !== 'costing') go('costing'); toast((d && d.msg) || 'Could not save.', 'error', 'Not saved', 8000); return; }
        var closedMap = S.pos.map(function (p) { return !!p._closed; });
        S.id = d.id; apply(d.data); S.pos.forEach(function (p, i) { p._closed = closedMap[i]; });
        dirty = false;
        try { history.replaceState(null, '', '/order-sheet/merch/entry/' + S.id); } catch (e) { /* ignore */ }
        var after = pendingImage ? uploadImage() : Promise.resolve();
        after.then(uploadDocs).then(function () {
          toast(d.msg, 'ok', mode === 'confirm' ? 'Order saved' : 'Draft saved', 6000);
          if (then === 'new') newOrder(); else render();
        });
      })
      .catch(function () { busy = false; foot(); toast('Could not reach the server - nothing was saved.', 'error', 'Not saved'); });
  }
  function apply(p) {
    var b0 = blank();
    S.id = p.id; S.state = p.state; S.linked = p.linked || 0;
    S.tnaSt = p.tna_status || { filled: false, status_no: 0, label: 'not saved yet', bom_open: false };   /* 13-Dec-2026 */
    S.bomSt = p.bom_status || { status_no: 1, label: 'BOM Draft', approved: false, locked: false };
    S.ordSt = p.order_status || null;            /* 14-Dec-2026 */
    S.costRule = p.cost_rule !== false;          /* 13-Dec-2026: old-system orders are not held by the costing */
    S.header = Object.assign(b0.header, p.header || {});
    Object.keys(S.header).forEach(function (k) { if (S.header[k] == null) S.header[k] = ''; });
    S.pos = (p.pos && p.pos.length ? p.pos : [newPO()]).map(function (x) { x.colors = (x.colors && x.colors.length ? x.colors : [newColor()]).map(function (c) { c.sizes = c.sizes || {}; c.swatch = c.swatch || autoSwatch(c.color) || '#cbd5e1'; return c; }); return x; });
    Object.keys(S.pos).forEach(function (i) { var po = S.pos[i]; ['po_no', 'ship_date', 'fob', 'remarks'].forEach(function (k) { if (po[k] == null) po[k] = ''; }); });
    S.tna = p.tna || []; S.tnaPre = false;
    S.legacy = !!p.legacy; S.docs = p.docs || []; S.tplWant = p.tna_want || '';
    S.proc = p.process && p.process.length ? p.process : (p.legacy ? [] : defProc());     /* 16-Dec-2026 */
    S.bom = { head: Object.assign(b0.bom.head, (p.bom || {}).head || {}), lines: (p.bom || {}).lines || [] };
    S.costing = { head: Object.assign(b0.costing.head, (p.costing || {}).head || {}), lines: ((p.costing || {}).lines || []).map(function (l) { l.id = l.id || uid(); return l; }), other: (p.costing || {}).other || {} };
    S.budget = Object.assign(b0.budget, p.budget || {}); S.budget.lines = S.budget.lines || [];
    S.notes = p.notes || '';
  }
  function load(id) {
    $('#mxPane').innerHTML = '<div class="mx-boot">Loading…</div>';
    fetch(API + '/' + id, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { toast((d && d.msg) || 'Could not open the order.', 'error', 'Open'); newOrder(); return; }
      apply(d.data); dirty = false; pendDocs = {}; step = 'order';
      try { history.replaceState(null, '', '/order-sheet/merch/entry/' + id); } catch (e) { /* ignore */ }
      render();
    }).catch(function () { toast('Could not reach the server.', 'error', 'Open'); });
  }
  function newOrder() {
    S = blank(); dirty = false; pendingImage = null; pendDocs = {}; step = 'order';
    try { history.replaceState(null, '', '/order-sheet/merch/entry'); } catch (e) { /* ignore */ }
    render();
  }

  build();
  if (B.id) load(B.id); else render();
})();
