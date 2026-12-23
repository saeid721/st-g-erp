/* Pending PO panel: logic only, data comes from #pb-data */
window.PendingPO=function(app){
'use strict';
const {root,DATA,esc}=app,n=v=>v.toLocaleString('en-US');
const fresh=()=>({from:DATA.poFrom,to:DATA.poTo,by:'ship',active:true,color:false,planned:false,q:'',col:{},sel:new Set(),open:null});
let f=fresh();
const saved=()=>app.state().po||(app.state().po={});
const rows=()=>DATA.po.map((r,id)=>{
  const [buyer,style,item,qty,smv,pcd='',ship='',done=0,season='',po='',color='',entry='']=r;
  const s=saved()[id]||{},plus=Math.round(qty*(1+DATA.extraPct/100)),planned=s.planned??done;
  return {id,buyer,key:buyer.split(' ')[0],style,item,season,po,color,material:'',qty,plus,planned,bal:plus-planned,smv,pcd,ship,entry,off:!!s.off};
});
const COLS=[['buyer','Buyer'],['style','Style'],['item','GMT Item'],['season','Season'],['po','PO No'],['color','Color'],['view','Details'],['material','Material'],['qty','Order Qty',1],['plus','Qty + %',1],['planned','Planned',1],['bal','Balance Plan',1],['smv','SMV',1],['pcd','PCD (1st cut)'],['ship','Ship Date']];
const cols=()=>COLS.filter(c=>c[0]!=='color'||f.color);
function visible(){
  const q=f.q.toLowerCase();
  return rows().filter(r=>{
    const d=r[f.by],text=cols().map(c=>r[c[0]]??'');
    return r.off!==f.active&&(f.planned||r.bal>0)&&(!d||((!f.from||d>=f.from)&&(!f.to||d<=f.to)))
      &&text.join(' ').toLowerCase().includes(q)
      &&Object.entries(f.col).every(([k,v])=>String(r[k]).replace(/,/g,'').toLowerCase().includes(v));
  });
}
const btn=(act,label,cls='',extra='')=>`<button type="button" data-p="${act}" class="${cls}" ${extra}>${label}</button>`;
function cell(r,[k,label,num]){
  let v;
  if(k==='buyer')v=`<span class="pb-tag" style="--c:${DATA.colors[r.key]||'#475467'}">${esc(r.key)}</span> <small>${esc(r.buyer)}</small>`;
  else if(k==='view')v=btn('open','👁','ico',`data-id="${r.id}" aria-label="Details"`)+btn('mat','📦','ico',`data-id="${r.id}" aria-label="Material"`);
  else v=num?(k==='smv'?r[k].toFixed(2):n(r[k])):esc(r[k]||'–');
  return `<td class="c-${k} ${num?'n':''}" data-label="${label}">${v}</td>`;
}
const body=list=>list.map(r=>`<tr class="${f.sel.has(r.id)?'sel':''}"><td class="c-chk"><input type="checkbox" data-id="${r.id}" ${f.sel.has(r.id)?'checked':''} aria-label="Select ${esc(r.style)}"></td>${cols().map(c=>cell(r,c)).join('')}</tr>`).join('')||`<tr class="more"><td colspan="${cols().length+1}">No orders match. Clear the filters or press Reload.</td></tr>`;
/* ---------- Order Sheet popup ---------- */
let back=null;
function shutSheet(){
  const ov=root.querySelector('.os-ov');if(!ov)return;
  ov.remove();if(back&&back.isConnected)back.focus();
}
function openSheet(id,order,extra){
  const r=order||rows().find(x=>x.id===id);if(!r)return;
  shutSheet();back=document.activeElement;
const x=extra||DATA.sheet[id]||{},pct=(a,b)=>b?Math.min(100,Math.round(a/b*100)):0;
  const planned=pct(r.planned,r.plus),bar=v=>`<span class="os-bar"><i style="width:${v}%"></i></span>`;
  const info=[['Buyer',`<span class="pb-tag" style="--c:${DATA.colors[r.key]||'#475467'}">${esc(r.buyer)}</span>`],['Style',`<b>${esc(r.style)}</b>`],['Color',esc(r.color||'—')],['Item',esc(r.item)],['Season',esc(r.season||'—')],['PO',esc(r.po||'—')],['Merchandiser',esc(x.merch||'—')],['SMV',r.smv?r.smv.toFixed(2):'—'],['CM / FOB',`${x.cm?'$'+x.cm.toFixed(3):'—'} / ${x.fob?'$'+x.fob.toFixed(2):'—'}`],['Ship date',r.late?`<b class="late">${esc(r.ship)}</b>`:esc(r.ship||'—')],['Status',esc(x.status||DATA.status)]];
  const stages=DATA.stages.map(([name,color,onOrder],i)=>{
    const base=onOrder?r.qty:i?(x.done||[])[i-1]||0:r.plus,done=(x.done||[])[i]||0,p=pct(done,base);
    return `<tr style="--c:${color}"><td>${esc(name)}</td><td class="n">${n(base)}</td><td class="n">${n(done)}</td><td class="n">${n(Math.max(0,base-done))}</td><td>${bar(p)} ${p}%</td></tr>`;
  }).join('');
  root.insertAdjacentHTML('beforeend',`<div class="os-ov"><div class="os" role="dialog" aria-modal="true" aria-labelledby="os-title">
  <header><span class="os-ic">📄</span><div><h2 id="os-title">Order Sheet</h2><small>${esc(r.buyer)} · ${esc(r.style)}</small></div>${btn('shut','✕','x','aria-label="Close"')}</header>
  <div class="os-body"><div class="os-top"><section class="os-card"><h3>Order details</h3><dl>${info.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
  <div class="os-side"><section class="os-card"><h3>Order qty + ${DATA.extraPct}%</h3><strong>${n(r.plus)}</strong><small>order ${n(r.qty)} pcs</small></section>
  <section class="os-card"><h3>Planned</h3><strong class="os-pct-done">>${planned}%</strong>${bar(planned)}<small>${n(r.bal)} still to plan</small></section></div></div>
  <h3>Production status (live ERP)</h3><table><thead><tr><th>Stage</th><th class="n">Base</th><th class="n">Done</th><th class="n">Balance</th><th>%</th></tr></thead><tbody>${stages}</tbody></table></div>
  <footer>${btn('shut','Close')}</footer></div></div>`);
  const ov=root.querySelector('.os-ov'),box=root.getBoundingClientRect();
  ov.style.top=Math.max(0,box.top)+'px';ov.style.left=Math.max(0,box.left)+'px';
  ov.querySelector('.x').focus();
}
root.addEventListener('click',e=>{if(e.target.classList.contains('os-ov'))shutSheet()});
addEventListener('keydown',e=>{                      // Esc closes only this popup
  if(e.key==='Escape'&&root.querySelector('.os-ov')){e.stopImmediatePropagation();root.querySelector('.it-ov')?shutItem():shutSheet()}
},true);
/* ---------- Material popup ---------- */
function openMaterial(id){
  const r=rows().find(x=>x.id===id);if(!r)return;
  shutSheet();back=document.activeElement;matId=id;
  const x=DATA.material[id]||{},num=v=>v==null?'':n(v);
  const list=DATA.materials.map(([type,item,unit],i)=>{
    const [supplier='',req=null,got=null]=x[i]||[];
    return {type,item,unit,supplier,req,got,p:req?Math.min(100,Math.round((got||0)/req*100)):null};
  });
  const filled=list.some(m=>m.supplier||m.req!=null||m.got!=null);
  const state=!filled?'Not filled yet':list.every(m=>m.p===100)?'All received':'Partly received';
  const td=(label,v,cls='')=>`<td class="${cls}" data-label="${label}">${v}</td>`;
  const body=list.map((m,i)=>`<tr class="m-row" data-p="item" data-id="${i}" aria-expanded="false">${td('Type',esc(m.type))}${td('Item',`<button type="button" class="os-link">${esc(m.item)}</button>`)}${td('Supplier',esc(m.supplier))}${td('Required',num(m.req),'n')}${td('Received',num(m.got),'n')}${td('Unit',esc(m.unit))}${td('%',m.p==null?'':m.p+'%')}<td class="go">›</td></tr>`).join('');
  root.insertAdjacentHTML('beforeend',`<div class="os-ov"><div class="os mat" role="dialog" aria-modal="true" aria-labelledby="os-title">
  <header><span class="os-ic">🧵</span><div><h2 id="os-title">Material</h2><small>${esc(r.buyer)} · ${esc(r.style)}</small></div>${btn('shut','✕','x','aria-label="Close"')}</header>
  <div class="os-body"><p class="os-note"><span>${state}</span> Read only · click an item to see its details.</p>
  <table><thead><tr><th>Type</th><th>Item</th><th>Supplier</th><th class="n">Required</th><th class="n">Received</th><th>Unit</th><th>%</th><th></th></tr></thead><tbody>${body}</tbody></table></div>
  <footer>${btn('shut','Close')}</footer></div></div>`);
  const ov=root.querySelector('.os-ov'),box=root.getBoundingClientRect();
  ov.style.top=Math.max(0,box.top)+'px';ov.style.left=Math.max(0,box.left)+'px';
  ov.querySelector('.x').focus();
}
/* ---------- Material item popup (on top of Material) ---------- */
let matId=null,itemBack=null;
function shutItem(){
  const ov=root.querySelector('.it-ov');if(!ov)return;
  ov.remove();if(itemBack&&itemBack.isConnected)itemBack.focus();
}
function openItem(i){
  const [type,item,unit]=DATA.materials[i];
  const [supplier,req=0,got=0,job,booking,pi,expected,status]=(DATA.material[matId]||{})[i]||[];
  const pct=req?Math.min(100,Math.round(got/req*100)):0;
  const info=[['Item',item],['Type',type],['Supplier',supplier],['Unit',unit],['Required',n(req)],['Received',n(got)],['Balance to receive',n(Math.max(0,req-got))],['Job No',job],['Booking',booking],['PI',pi],['Expected',expected],['Status',status]];
  shutItem();itemBack=root.querySelector(`.m-row[data-id="${i}"] .os-link`);
  root.insertAdjacentHTML('beforeend',`<div class="it-ov"><div class="it" role="dialog" aria-modal="true" aria-labelledby="it-title">
  <header><div><h2 id="it-title">${esc(item)}</h2><small>${esc(type)}</small></div>${btn('unitem','✕','x','aria-label="Close"')}</header>
  <div class="it-body"><dl>${info.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v||'—')}</dd></div>`).join('')}</dl>
  <p>Received ${pct}% of requirement</p><div class="it-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div></div></div>`);
  const ov=root.querySelector('.it-ov'),box=root.getBoundingClientRect();
  ov.style.top=Math.max(0,box.top)+'px';ov.style.left=Math.max(0,box.left)+'px';
  ov.querySelector('.x').focus();
}
root.addEventListener('click',e=>{if(e.target.classList.contains('it-ov'))shutItem()});
const stats=list=>`Total: <b>${n(list.length)}</b><i></i>Selected: <b class="pick">${f.sel.size}</b>`;
function paint(){
  const list=visible(),box=root.querySelector('.po');if(!box)return;
  box.querySelector('tbody').innerHTML=body(list);
  box.querySelector('.po-stats').innerHTML=stats(list);
  box.querySelectorAll('.need').forEach(b=>b.disabled=!f.sel.size);
  box.querySelector('[data-all]').checked=list.length>0&&list.every(r=>f.sel.has(r.id));
}
function place(){                                   // keep header and sidebar visible
  const ov=root.querySelector('.po-ov'),r=root.getBoundingClientRect();
  if(ov){ov.style.top=Math.max(0,r.top)+'px';ov.style.left=Math.max(0,r.left)+'px'}
}
function view(){
  requestAnimationFrame(()=>{place();paint()});
  const radio=(v,t)=>`<label><input type="radio" name="po-by" value="${v}" ${f.by===v?'checked':''}> ${t}</label>`;
  const check=(k,t)=>`<label><input type="checkbox" data-flag="${k}" ${f[k]?'checked':''}> ${t}</label>`;
  return `<div class="pb-ov po-ov"><div class="po" role="dialog" aria-modal="true" aria-label="Pending PO">
  <div class="po-h"><span class="po-ic">📋</span><div class="po-t"><h2>Pending PO</h2><small>Orders from the ERP Order Sheet — select and add to the planning queue</small></div>
  <div class="po-f"><label>From <input type="date" data-date="from" value="${f.from}"></label><label>To <input type="date" data-date="to" value="${f.to}"></label>${radio('pcd','PCD (first cut)')}${radio('ship','Ship Date')}${radio('entry','Entry Date')}${btn('refresh','↻ Refresh','go')}${check('active','Active')}${check('color','Color Wise')}${check('planned','Show planned too')}</div>
  <div class="po-a">${btn('off','⚠ Inactive','warn need')}${btn('on','✓ Active','ok need')}${btn('reload','↺ Reload')}<button type="button" data-a="close" aria-label="Close">✕</button></div></div>
  <div class="po-bar"><span class="po-stats"></span>${btn('add','＋ Add To Queue','add need')}${btn('clear','Clear')}${btn('all','Select all','m-only')}<input type="search" data-q value="${esc(f.q)}" placeholder="🔍 Search any column"></div>
  <div class="po-scroll"><table><thead><tr><th><input type="checkbox" data-all aria-label="Select all"></th>${cols().map(c=>`<th class="${c[2]?'n':''}">${c[1]}</th>`).join('')}</tr>
  <tr class="flt"><th></th>${cols().map(([k,l])=>`<th>${k==='view'?'':`<input data-col="${k}" value="${esc(f.col[k]||'')}" aria-label="Filter ${l}">`}</th>`).join('')}</tr></thead><tbody></tbody></table></div></div></div>`;
}
const selectAll=on=>visible().forEach(r=>on?f.sel.add(r.id):f.sel.delete(r.id));
function mark(change){
  app.snap();
  rows().filter(r=>f.sel.has(r.id)).forEach(r=>change(r,saved()[r.id]||(saved()[r.id]={})));
  f.sel.clear();app.save();
}
const acts={
  open:id=>openSheet(id),
  shut:()=>shutSheet(),
  mat:id=>openMaterial(id),
  item:i=>openItem(i),
  unitem:()=>shutItem(),
  refresh:()=>{f.sel.clear();paint()},
  reload:()=>{f=fresh();app.render()},
  clear:()=>{f.sel.clear();f.q='';f.col={};app.render()},
  all:()=>{selectAll(true);paint()},
  off:()=>{mark((r,s)=>s.off=true);paint()},
  on:()=>{mark((r,s)=>s.off=false);paint()},
  add:()=>{
    mark((r,s)=>{if(r.bal<=0||r.off)return;s.planned=r.plus;app.queue({style:r.style,buyer:r.key,item:r.item,qty:r.bal,ship:r.ship?Math.round((Date.parse(r.ship)-app.today)/864e5):60})});
    app.save();app.render();
  }
};
root.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)acts[b.dataset.p](+b.dataset.id)});
root.addEventListener('input',e=>{
  const t=e.target;
  if(t.matches('[data-q]'))f.q=t.value;
  else if(t.dataset.col){const v=t.value.trim().replace(/,/g,'').toLowerCase();if(v)f.col[t.dataset.col]=v;else delete f.col[t.dataset.col]}
  else return;
  paint();
});
root.addEventListener('change',e=>{
  const t=e.target;if(!t.closest('.po'))return;
  if(t.dataset.date){f[t.dataset.date]=t.value;paint()}
  else if(t.name==='po-by'){f.by=t.value;paint()}
  else if(t.dataset.flag){f[t.dataset.flag]=t.checked;f.sel.clear();app.render()}
  else if(t.hasAttribute('data-all')){selectAll(t.checked);paint()}
  else if(t.type==='checkbox'){const id=+t.dataset.id;t.checked?f.sel.add(id):f.sel.delete(id);paint()}
});
addEventListener('resize',place);
return {sheet:(order,extra)=>openSheet(null,order,extra),view};
};
