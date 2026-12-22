(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const form = $('#poe-form');
  if (!form) return;
  const initial = JSON.parse($('#poe-initial').textContent || '{}');
  const pos = $('#poe-pos');
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const sizesNow = () => (($('[data-field="size_set"]').value || '').split(',').map(x => x.trim()).filter(Boolean));
  let poCounter = 0;
  const tnaRows = $('#poe-tna-rows'), bomRows = $('#poe-bom-rows');
  const today = new Date().toISOString().slice(0, 10);
  const TNA_DEFAULTS = [
    ['Order confirmation','Merchandiser',today,'done'], ['Fabric booking','Merchandiser','', 'pending'],
    ['Sample approval','QC / Buyer','','pending'], ['Fabric in-house','Store','','pending'],
    ['Trims in-house','Store','','pending'], ['Cutting start','Cutting','','pending'],
    ['Line input','Input','','pending'], ['Sewing start','Sewing line','','pending'],
    ['Inline QC checkpoint','QC','','pending'], ['Sewing complete','Sewing line','','pending'],
    ['Final QC inspection','QC','','pending'], ['Packing complete','Finishing','','pending'], ['Shipment','Logistics','','pending']
  ];
  let tna = TNA_DEFAULTS.map(x => ({task:x[0],resp:x[1],date:x[2],status:x[3]}));
  let bom = [
    {type:'Fabric',name:'Main fabric',supplier:'',req:'',rcv:'',unit:'kg'},
    {type:'Trims',name:'Sewing thread',supplier:'',req:'',rcv:'',unit:'cone'},
    {type:'Trims',name:'Labels / tags',supplier:'',req:'',rcv:'',unit:'pcs'},
    {type:'Packing',name:'Poly bag / carton',supplier:'',req:'',rcv:'',unit:'pcs'}
  ];

  function makeColorRow(data) {
    data = data || {};
    const tr = document.createElement('tr');
    tr.className = 'poe-color-row';
    tr.innerHTML = '<td><input class="poe-color" data-color placeholder="Color name" value="' + esc(data.color) + '"></td>' +
      '<td><input class="poe-colorcode" data-color-code placeholder="Code" value="' + esc(data.color_code) + '"></td>' +
      sizesNow().map((s) => '<td><input type="number" min="0" step="1" data-size="' + esc(s) + '" value="' + esc((data.sizes || {})[s] || 0) + '"></td>').join('') +
      '<td class="poe-row-total" data-row-total>0</td><td class="poe-ratio" data-row-ratio>0.00%</td>' +
      '<td><button class="poe-icon-btn del" type="button" data-remove-color title="Remove color">×</button></td>';
    return tr;
  }

  function tableMarkup() {
    const sizes = sizesNow();
    return '<div class="poe-table-wrap"><table class="poe-table"><thead><tr><th rowspan="2">Color</th><th rowspan="2">Code</th>' +
      '<th colspan="' + sizes.length + '">Size-wise Quantity (Pcs)</th><th rowspan="2">Total (Pcs)</th><th rowspan="2">Ratio %</th><th rowspan="2">Action</th></tr>' +
      '<tr>' + sizes.map(s => '<th>' + esc(s) + '</th>').join('') + '</tr></thead><tbody data-colors></tbody>' +
      '<tfoot><tr><td colspan="2">Total</td>' + sizes.map(s => '<td data-size-total="' + esc(s) + '">0</td>').join('') +
      '<td data-colors-total>0</td><td>100.00%</td><td></td></tr></tfoot></table></div>';
  }

  function addColor(card, data) {
    const body = $('[data-colors]', card);
    if (!body) return;
    body.appendChild(makeColorRow(data));
    updateCard(card);
  }

  function addPO(data) {
    data = data || {};
    poCounter += 1;
    const card = document.createElement('section');
    card.className = 'poe-card';
    card.dataset.poCard = '1';
    card.innerHTML = '<div class="poe-card-head"><span class="poe-chevron">⌄</span><span class="poe-lbl">Purchase Order</span>' +
      '<div class="poe-card-fields"><label>PO No. *<input data-po-field="po_no" required placeholder="e.g. PO-001" value="' + esc(data.po_no || ('PO-' + String(poCounter).padStart(3, '0'))) + '"></label>' +
      '<label>PO Qty (auto)<input readonly data-po-qty value="0"></label>' +
      '<label>Ship Date<input type="date" data-po-field="ship_date" value="' + esc(data.ship_date) + '"></label>' +
      '<label>FOB / Pcs<input inputmode="decimal" data-po-field="fob" placeholder="Global FOB" value="' + esc(data.fob) + '"></label>' +
      '<label>Remarks<input data-po-field="remarks" placeholder="Optional" value="' + esc(data.remarks) + '"></label></div>' +
      '<span class="poe-po-sum">PO Qty: <strong data-po-sum>0</strong></span>' +
      '<div class="poe-card-actions"><button type="button" class="poe-icon-btn del" data-remove-po title="Remove PO">×</button></div></div>' +
      tableMarkup() + '<button type="button" class="btn btn-sm poe-add-color" data-add-color>＋ Add Color</button>';
    pos.appendChild(card);
    (Array.isArray(data.colors) && data.colors.length ? data.colors : [{}]).forEach(color => addColor(card, color));
    updateAll();
    return card;
  }

  function updateCard(card) {
    const body = $('[data-colors]', card);
    if (!body) return;
    const rows = $$('.poe-color-row', body);
    const sums = Object.fromEntries(sizesNow().map(s => [s, 0]));
    let total = 0;
    rows.forEach(row => {
      let rowTotal = 0;
      $$('[data-size]', row).forEach(input => {
        const qty = Math.max(0, parseInt(input.value || '0', 10) || 0);
        input.value = qty;
        rowTotal += qty;
        sums[input.dataset.size] = (sums[input.dataset.size] || 0) + qty;
      });
      total += rowTotal;
      $('[data-row-total]', row).textContent = rowTotal.toLocaleString('en-US');
    });
    rows.forEach(row => {
      const rowQty = parseInt(($('[data-row-total]', row).textContent || '0').replace(/,/g, ''), 10) || 0;
      $('[data-row-ratio]', row).textContent = total ? (rowQty * 100 / total).toFixed(2) + '%' : '0.00%';
    });
    sizesNow().forEach(s => { const cell = $('[data-size-total="' + CSS.escape(s) + '"]', card); if (cell) cell.textContent = (sums[s] || 0).toLocaleString('en-US'); });
    $('[data-colors-total]', card).textContent = total.toLocaleString('en-US');
    $('[data-po-qty]', card).value = total.toLocaleString('en-US');
    $('[data-po-sum]', card).textContent = total.toLocaleString('en-US');
  }

  function updateAll() {
    let total = 0;
    const cards = $$('[data-po-card]', pos);
    cards.forEach(card => { updateCard(card); total += parseInt(($('[data-colors-total]', card).textContent || '0').replace(/,/g, ''), 10) || 0; });
    $('#poe-po-count').textContent = cards.length;
    $('#poe-all-total').textContent = total.toLocaleString('en-US');
    $('#poe-bottom-total').textContent = total.toLocaleString('en-US');
  }

  function renderTna() {
    tnaRows.innerHTML = tna.map((r,i) => '<tr><td><input data-tna="task" data-i="'+i+'" value="'+esc(r.task)+'"></td><td><input data-tna="resp" data-i="'+i+'" value="'+esc(r.resp)+'"></td><td><input type="date" data-tna="date" data-i="'+i+'" value="'+esc(r.date)+'"></td><td><select data-tna="status" data-i="'+i+'">'+['pending','upcoming','done'].map(s=>'<option value="'+s+'"'+(r.status===s?' selected':'')+'>'+({pending:'Pending',upcoming:'In progress',done:'Done'}[s])+'</option>').join('')+'</select></td></tr>').join('');
  }
  function renderBom() {
    bomRows.innerHTML = bom.map((r,i) => '<tr><td><select data-bom="type" data-i="'+i+'">'+['Fabric','Trims','Accessories','Packing'].map(s=>'<option'+(r.type===s?' selected':'')+'>'+s+'</option>').join('')+'</select></td><td><input data-bom="name" data-i="'+i+'" value="'+esc(r.name)+'"></td><td><input data-bom="supplier" data-i="'+i+'" value="'+esc(r.supplier)+'"></td><td><input type="number" min="0" step="any" data-bom="req" data-i="'+i+'" value="'+esc(r.req)+'"></td><td><input type="number" min="0" step="any" data-bom="rcv" data-i="'+i+'" value="'+esc(r.rcv)+'"></td><td><input data-bom="unit" data-i="'+i+'" value="'+esc(r.unit)+'"></td><td><button type="button" class="poe-icon-btn del" data-bom-delete="'+i+'">×</button></td></tr>').join('');
  }
  function syncRows(e, key, list) {
    const el = e.target.closest('[data-'+key+']'); if (!el) return;
    const i = Number(el.dataset.i), field = el.dataset[key]; if (list[i]) list[i][field] = el.value;
  }
  renderTna(); renderBom();
  $('#poe-open-tna').addEventListener('click', () => $('#poe-tna-dialog').showModal());
  $('#poe-open-bom').addEventListener('click', () => $('#poe-bom-dialog').showModal());
  $$('.poe-dialog [data-close-dialog]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  tnaRows.addEventListener('input', e => syncRows(e,'tna',tna));
  tnaRows.addEventListener('change', e => syncRows(e,'tna',tna));
  bomRows.addEventListener('input', e => syncRows(e,'bom',bom));
  bomRows.addEventListener('change', e => syncRows(e,'bom',bom));
  $('#poe-add-tna').addEventListener('click', () => { tna.push({task:'',resp:'',date:'',status:'pending'}); renderTna(); });
  $('#poe-add-bom').addEventListener('click', () => { bom.push({type:'Trims',name:'',supplier:'',req:'',rcv:'',unit:'pcs'}); renderBom(); });
  bomRows.addEventListener('click', e => { const b=e.target.closest('[data-bom-delete]'); if(b){bom.splice(Number(b.dataset.bomDelete),1);renderBom();} });
  $('#poe-style-image').addEventListener('change', e => {
    const file=e.target.files[0], preview=$('#poe-photo-preview');
    if (!file) { preview.innerHTML='<span>Style photo preview</span>'; return; }
    if (file.size > 5*1024*1024) { alert('Image must be 5 MB or smaller.'); e.target.value=''; preview.innerHTML='<span>Style photo preview</span>'; return; }
    const reader=new FileReader(); reader.onload=()=>{preview.innerHTML='<img alt="Style preview" src="'+reader.result+'">';}; reader.readAsDataURL(file);
  });

  function applySizes() {
    const sizes = sizesNow();
    if (!sizes.length) { alert('Enter at least one size, separated by commas.'); return; }
    $$('.poe-card', pos).forEach(card => {
      $$('.poe-color-row', card).forEach(row => {
        const old = {};
        $$('[data-size]', row).forEach(i => { old[i.dataset.size] = i.value; });
        const data = {color: $('[data-color]', row).value, color_code: $('[data-color-code]', row).value, sizes: old};
        row.replaceWith(makeColorRow(data));
      });
      const body = $('[data-colors]', card);
      if (!body.children.length) addColor(card);
      else updateCard(card);
    });
    updateAll();
  }

  function gather() {
    const data = {};
    $$('[data-field]').forEach(el => { data[el.dataset.field] = el.value; });
    data.pos = $$('.poe-card', pos).map(card => ({
      po_no: $('[data-po-field="po_no"]', card).value.trim(),
      ship_date: $('[data-po-field="ship_date"]', card).value,
      fob: $('[data-po-field="fob"]', card).value,
      remarks: $('[data-po-field="remarks"]', card).value,
      colors: $$('.poe-color-row', card).map(row => {
        const quantities = {};
        $$('[data-size]', row).forEach(input => { quantities[input.dataset.size] = parseInt(input.value || '0', 10) || 0; });
        return {color: $('[data-color]', row).value.trim(), color_code: $('[data-color-code]', row).value.trim(), sizes: quantities};
      })
    }));
    const shipBy = $('[data-field="ship_window_end"]').value || new Date().toISOString().slice(0,10);
    const shipDate = new Date(shipBy + 'T12:00:00');
    const daysBeforeShip = [60,50,40,30,25,20,18,15,10,7,5,3,0];
    data.tna = tna.filter(r => r.task.trim()).map((r,i) => {
      const item = Object.assign({},r);
      if (!item.date) { const d=new Date(shipDate); d.setDate(d.getDate()-daysBeforeShip[Math.min(i,daysBeforeShip.length-1)]); item.date=d.toISOString().slice(0,10); }
      return item;
    });
    data.bom = bom.filter(r => r.name.trim()).map(r => Object.assign({},r));
    return data;
  }

  $('#poe-add-po').addEventListener('click', () => addPO());
  $('#poe-apply-sizes').addEventListener('click', applySizes);
  pos.addEventListener('click', e => {
    const colorBtn = e.target.closest('[data-add-color]');
    const removeColor = e.target.closest('[data-remove-color]');
    const removePO = e.target.closest('[data-remove-po]');
    const card = e.target.closest('[data-po-card]');
    if (colorBtn) addColor(card);
    if (removeColor) { removeColor.closest('tr').remove(); updateAll(); }
    if (removePO) { card.remove(); if (!$$('[data-po-card]', pos).length) addPO(); updateAll(); }
  });
  pos.addEventListener('input', e => { if (e.target.matches('[data-size]')) updateAll(); });
  form.addEventListener('submit', e => {
    const data = gather();
    const sizeList = sizesNow();
    if (!data.pos.length) { e.preventDefault(); alert('Add at least one PO.'); return; }
    for (const po of data.pos) {
      if (!po.po_no) { e.preventDefault(); alert('Enter a PO No.'); return; }
      if (!po.colors.length) { e.preventDefault(); alert('Add at least one color under every PO.'); return; }
      for (const color of po.colors) {
        if (!color.color) { e.preventDefault(); alert('Enter a color name in every color row.'); return; }
        if (!sizeList.some(s => (color.sizes[s] || 0) > 0)) { e.preventDefault(); alert('Enter at least one size quantity for ' + color.color + '.'); return; }
      }
    }
    $('#poe-payload').value = JSON.stringify(data);
  });

  // Restore values after validation or duplicate-row messages.
  if (initial && Object.keys(initial).length) {
    $$('[data-field]').forEach(el => { const v = initial[el.dataset.field]; if (v != null) el.value = v; });
    if (Array.isArray(initial.pos) && initial.pos.length) initial.pos.forEach(po => addPO(po));
    if (Array.isArray(initial.tna)) tna = initial.tna;
    if (Array.isArray(initial.bom)) bom = initial.bom;
  }
  renderTna(); renderBom();
  if (!$$('[data-po-card]', pos).length) addPO();
  updateAll();
})();
