(function(){
'use strict';
const root=document.getElementById('pb');if(!root)return;
const raw=document.getElementById('pb-data').textContent,DATA=JSON.parse(raw);
const TODAY=Date.parse(DATA.today),DAY=864e5,W=44,KEY='st-planning-board';
const COL=DATA.colors,PO=DATA.po,WIP=DATA.wip;
const TABS=DATA.tabs.map(([name,from,less,color])=>[name,r=>r[from]-r[less],color]);
const lines=Object.entries(DATA.floors).flatMap(([f,n])=>Array.from({length:n},(_,i)=>f+'-'+(i+1)));
const O=(style,buyer,item,qty,ship)=>({style,buyer,item,qty,ship});
const PPO=window.PendingPO({root,DATA,esc:v=>esc(v),today:TODAY,state:()=>st,snap:()=>snap(),save:()=>save(),render:()=>render(),queue:o=>st.pending.push(o)});
let st={plans:DATA.plans,pending:DATA.pending,cal:{}};
// saved changes are used only while the data in the HTML is unchanged
try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&v.raw===raw)st=v.st}catch(e){}
const ui={days:60,off:0,floor:'',factory:'',q:'',list:false,sel:null,modal:null,tab:1,auto:false,fold:false,sort:'ship',undo:[],from:0,to:30};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n=v=>v.toLocaleString('en-US'),sum=f=>WIP.reduce((a,r)=>a+f(r),0);
const date=i=>new Date(TODAY+i*DAY),iso=i=>date(i).toISOString().slice(0,10),idx=v=>Math.round((Date.parse(v)-TODAY)/DAY);
const txt=(i,o)=>date(i).toLocaleDateString('en-GB',Object.assign({timeZone:'UTC'},o));
const day=i=>st.cal[iso(i)]||(date(i).getUTCDay()===DATA.weekend?{s:'Weekend',h:0,r:txt(i,{weekday:'long'})+' weekend'}:{s:'Working Day',h:DATA.hours,r:''});
const B=(act,label,cls,extra)=>`<button type="button" data-a="${act}" class="${cls||''}" ${extra||''}>${label}</button>`;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({raw,st}))}catch(e){}};
const snap=()=>ui.undo.push(JSON.stringify(st));
const state=p=>p.shipped?'shipped':p.run?'run':p.ship==null?'noship':p.s+p.d>p.ship?'miss':p.ship-(p.s+p.d)>=14?'ahead':'ok';
const MW=window.PlanningWIP({root,DATA,esc,iso,tabs:TABS,state:()=>st});
const PR=window.PlanningReports({root,DATA,esc,iso,lines,state:()=>st});
const PC=window.ProductionCalendar({root,DATA,esc,iso,idx,lines,state:()=>st,snap,save,render:()=>render(),close:()=>{ui.modal=null;render()}});

function sheet(i){
  const o=st.pending[i],plus=o.order||o.qty,pcs=o.pcs||Math.round(plus/(1+DATA.extraPct/100)),w=WIP.find(r=>r[1]===o.style);
  PPO.sheet({key:o.buyer,buyer:o.full||o.buyer,style:o.style,color:o.color,item:o.item.toUpperCase(),season:o.season,po:o.po,smv:o.smv,qty:pcs,plus,planned:plus-o.qty,bal:o.qty,
    ship:txt(o.ship,{day:'2-digit',month:'short',year:'2-digit'}).replace(/ /g,'-'),late:o.ship<0},
    {merch:o.merch,cm:o.cm,fob:o.fob,status:o.status,done:o.done||(w?w.slice(3):[])});
}
function place(line,at){
  const o=st.pending[ui.sel];if(!o)return;
  snap();
  const d=Math.max(1,Math.ceil(o.qty/2000));
  let s=Math.max(0,at);
  st.plans.filter(p=>p.line===line).sort((a,b)=>a.s-b.s).forEach(p=>{if(ui.auto||(s<p.s+p.d&&s+d>p.s))s=p.s+p.d});
  st.plans.push({line,style:o.style,buyer:o.buyer,s,d,pct:0,ship:o.ship});
  st.pending.splice(ui.sel,1);ui.sel=null;save();render();
}
function gantt(){
  const D=[...Array(ui.days)].map((_,i)=>i+ui.off),q=ui.q.toLowerCase();
  const offs=D.map((d,i)=>day(d).h?'':`<i class="pb-off" style="left:${i*W}px"></i>`).join('');
  const now=ui.off<=0&&ui.off+ui.days>0?`<i class="pb-now" style="margin-left:${-ui.off*W}px"></i>`:'';
  return `<div class="pb-gantt" style="--w:${ui.days*W}px"><div class="pb-row pb-head"><b>Sewing lines (${lines.length})</b><div class="pb-track">${D.map((d,i)=>`<span class="pb-day ${day(d).h?'':'off'}" style="left:${i*W}px">${date(d).getUTCDate()}<small>${txt(d,{month:'short',weekday:undefined})} ${txt(d,{weekday:'short'})}</small></span>`).join('')}</div></div>`+
  lines.filter(l=>l.startsWith(ui.floor)&&inFactory(l)).map(l=>{
    const ps=st.plans.filter(p=>p.line===l),load=Math.min(100,Math.round(ps.reduce((a,p)=>a+Math.max(0,Math.min(p.s+p.d,30)-p.s),0)/30*100));
    return `<div class="pb-row"><b>${l}<em class="${load>80?'hot':''}">${load}%</em></b><div class="pb-track" data-line="${l}">${offs}${PC.lineOff(l,D,W)}${now}${ps.filter(p=>p.s+p.d>ui.off&&p.s<ui.off+ui.days&&[p.style,p.buyer,p.po||''].join(' ').toLowerCase().includes(q)).map(p=>{const a=Math.max(p.s,ui.off);return `<div class="pb-plan ${state(p)}" style="left:${(a-ui.off)*W}px;width:${(Math.min(p.s+p.d,ui.off+ui.days)-a)*W-2}px" data-pi="${st.plans.indexOf(p)}" tabindex="0">${esc(p.style)} · ${esc(p.buyer)}</div>`}).join('')}</div></div>`}).join('')+'</div>';
}
function pending(){
  if(ui.fold)return'';
  const val={ship:o=>o.ship,cm:o=>-(o.cm||0),qty:o=>-(o.order||o.qty)}[ui.sort];
  const rows=st.pending.map((o,i)=>[o,i]).sort((a,b)=>val(a[0])-val(b[0]));
  if(!rows.length)return'<p class="pb-none">No pending orders. Use “Pending PO” to add one.</p>';
  const v=x=>x?esc(x):'–',c=o=>`style="--c:${COL[o.buyer]||'#475467'}"`,ship=o=>txt(o.ship,{day:'numeric',month:'short'});
  const soon=o=>o.ship<=14?'late':'',cm=o=>o.cm==null?'–':'$'+o.cm.toFixed(2),piece=o=>o.card==='piece'?'<span class="pb-piece">✂ piece</span>':'';
  const tick=(o,i)=>`<input type="checkbox" ${ui.sel===i?'checked':''} aria-label="Select ${esc(o.style)}">`;
  const done=o=>o.order?Math.round((o.order-o.qty)/o.order*100):0;
  if(ui.list)return `<div class="pb-scroll pb-list"><table><thead><tr>${['','Buyer','Style','PO','Color','Card','Order + %','To plan','Planned','SMV','Ship','Material','CM / FOB'].map((x,k)=>`<th class="${[6,7,9,12].includes(k)?'n':''}">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(([o,i])=>`<tr data-o="${i}" draggable="true" class="${ui.sel===i?'sel':''}" ${c(o)}>
    <td class="t">${tick(o,i)}</td><td class="by"><i class="pb-dot"></i>${esc(o.full||o.buyer)}</td><td class="st"><b>${esc(o.style)}</b></td><td data-l="PO">${v(o.po)}</td><td data-l="Color">${v(o.color)}</td><td data-l="Card">${piece(o)||'order'}</td><td class="n" data-l="Order + %">${n(o.order||o.qty)}</td><td class="n" data-l="To plan"><b>${n(o.qty)}</b></td><td data-l="Planned"><span class="pb-prog"><i style="width:${done(o)}%"></i></span> ${done(o)}%</td><td class="n" data-l="SMV">${v(o.smv)}</td><td data-l="Ship"><b class="${soon(o)}">${ship(o)}</b></td><td data-l="Material"><span class="pb-mat">⏳ Pending</span></td><td class="n" data-l="CM / FOB">CM ${o.cm==null?'–':o.cm.toFixed(2)}</td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="pb-cards">${rows.map(([o,i])=>`<article class="pb-card ${ui.sel===i?'sel':''}" ${c(o)} data-o="${i}" draggable="true" tabindex="0">
    <header>${tick(o,i)}<span>${esc(o.item)}</span>${piece(o)}<i class="pb-dot"></i></header>
    <h3 title="${esc(o.style)}">${esc(o.style)}</h3>
    <p><span class="pb-tag">${esc(o.buyer)}</span>${n(o.order||o.qty)}<span class="${soon(o)}">📅 ${ship(o)}</span></p>
    <footer><span class="smv">SMV<b>${v(o.smv)}</b></span><span class="mat">⏳<b>Material</b></span><span class="tna">⚑ TNA<b>${o.tna?txt(idx(o.tna),{day:'numeric',month:'short'}):'–'}</b></span><span class="cm">CM<b>${cm(o)}</b></span>${B('urg','🔺<b>Urgent</b>','urg'+(o.urgent?' on':''),`data-i="${i}" aria-pressed="${!!o.urgent}"`)}</footer></article>`).join('')}</div>`;
}
const head=(title,sub,extra,color)=>`<div class="pb-mh" style="--c:${color}"><div><h2>${title}</h2>${sub}</div><span class="pb-sp"></span>${extra||''}${B('close','✕')}</div>`;
function modal(){
  if(!ui.modal)return'';
  let h='',small='';
  if(ui.modal==='wip'){
    const [name,f,c]=TABS[ui.tab],cols=[2,3,4,5,6,7],rows=[...WIP].sort((a,b)=>f(b)-f(a));
    h=head(name,'Running orders · sample data',TABS.map((t,i)=>B('tab',t[0],i===ui.tab?'on':'',`data-i="${i}"`)).join(''),c)+
    `<div class="pb-scroll" style="--c:${c}"><div class="pb-kpi"><div>${name}<b>${n(sum(f))}</b></div><div>Styles<b>${WIP.length}</b></div><div>Cut<b>${n(sum(r=>r[3]))}</b></div><div>Input<b>${n(sum(r=>r[4]))}</b></div></div><table><thead><tr>${['Buyer','Style','Order Qty','Cut','Input','Sewn','Poly','Shipped',name].map((x,i)=>`<th class="${i>1?'n':''}">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td><b>${r[1]}</b></td>${cols.map(i=>`<td class="n">${n(r[i])}</td>`).join('')}<td class="n" style="color:${c}">${n(f(r))}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="2">Total</td>${cols.map(i=>`<td class="n">${n(sum(r=>r[i]))}</td>`).join('')}<td class="n">${n(sum(f))}</td></tr></tfoot></table></div>`;
  }else if(ui.modal==='po'){
    return PPO.view();
  }else if(ui.modal==='cal'){
    return PC.view();
  }else{
    small='sm';
    h=head('Production Calendar','Working days, Friday weekend, holidays and hours',`<input type="date" id="pb-cf" value="${iso(ui.from)}"><input type="date" id="pb-ct" value="${iso(ui.to)}">${B('gen','↻ Generate')}<input type="number" id="pb-bulk" value="${DATA.hours}" min="0" max="24" style="width:70px!important">${B('bulk','Set hours','g')}`,'#065f46')+
    `<div class="pb-scroll"><table><thead><tr><th>Cal date</th><th>Day</th><th>Day status</th><th>Working hour</th><th>Reason / holiday name</th></tr></thead><tbody>${[...Array(Math.max(0,Math.min(ui.to-ui.from+1,120)))].map((_,k)=>{const i=k+ui.from,d=day(i);return `<tr class="cal" data-d="${iso(i)}"><td>${txt(i,{day:'numeric',month:'short',year:'2-digit'})}</td><td>${txt(i,{weekday:'short'})}</td><td><select>${['Working Day','Weekend','Holiday'].map(s=>`<option ${s===d.s?'selected':''}>${s}</option>`).join('')}</select></td><td><input type="number" min="0" max="24" value="${d.h}" style="width:70px!important"></td><td><input value="${esc(d.r)}" placeholder="Optional note"></td></tr>`}).join('')}</tbody></table></div><div class="pb-bar"><input type="date" id="pb-hd" value="${iso(1)}" aria-label="Holiday date"><input id="pb-hn" placeholder="e.g. Eid-ul-Adha">${B('hol','＋ Add Holiday')}<span class="pb-sp"></span>${B('close','Close')}${B('savecal','Save & Apply','p')}</div>`;
  }
  return `<div class="pb-ov"><div class="pb-modal ${small}" role="dialog" aria-modal="true">${h}</div></div>`;
}

/* ---------- toolbar + holiday strip ---------- */
const inFactory=l=>!ui.factory||((DATA.factories||{})[ui.factory]||[]).includes(l.split('-')[0]);

function toolbar(){
  const opts=(all,list,cur)=>`<option value="">${all}</option>`+list.map(v=>`<option ${cur===v?'selected':''}>${esc(v)}</option>`).join('');
  return `<div class="pb-bar pb-tool">
  <select id="pb-factory" aria-label="Factory">${opts('All factories',Object.keys(DATA.factories||{}),ui.factory)}</select>
  <select id="pb-floor" aria-label="Floor">${opts('All floors',Object.keys(DATA.floors),ui.floor)}</select>
  <span class="pb-range">${[[7,'Week'],[30,'Month'],[60,'60 Days']].map(([d,t])=>B('range',t,ui.days===d?'on':'',`data-i="${d}" aria-pressed="${ui.days===d}"`)).join('')}</span>
  <span class="pb-nav">${B('move','‹','','data-i="-7" aria-label="Previous week"')}${B('today','Today')}${B('move','›','','data-i="7" aria-label="Next week"')}</span>
  <span class="pb-dates"><input type="date" id="pb-start" value="${iso(ui.off)}" aria-label="Start date"><i>→</i><input type="date" id="pb-end" value="${iso(ui.off+ui.days-1)}" aria-label="End date"></span>
  <input type="search" id="pb-q" placeholder="Search PO / Style / Buyer" aria-label="Search PO, style or buyer" value="${esc(ui.q)}">
  <span class="pb-acts">${B('auto','🔒 Auto adjust'+(ui.auto?' ON':''),ui.auto?'on':'',`aria-pressed="${ui.auto}"`)}${B('rep','📊 Reports','rep')}${B('cal','📅 Calendar')}${B('undo','↩ Undo','',ui.undo.length?'':'disabled')}${B('reload','↻','ico','aria-label="Refresh" title="Refresh"')}<span class="pb-live ${navigator.onLine?'':'down'}">${navigator.onLine?'LIVE':'OFFLINE'}</span></span></div>`;
}

function holidays(){
  const hol=[...Array(ui.days)].map((_,i)=>i+ui.off).filter(d=>day(d).s==='Holiday');
  const count=k=>st.plans.filter(p=>state(p)===k).length;
  const legend=[['shipped','Shipped'],['miss','Misses shipment'],['run','Sewing running'],['ahead','Well ahead (≥14 days before ship)'],['ok','Meets shipment'],['noship','No ship date']];
  const info=hol.length?hol.map(d=>`<span class="pb-chip">${txt(d,{day:'numeric',month:'short'})} · ${esc(day(d).r)}</span>`).join(''):`<span>No holiday in this period · add holidays from ${B('cal','📅 Calendar','link')}</span>`;
  return `<div class="pb-bar pb-hol"><b>🗓 HOLIDAYS</b><div class="pb-hol-list">${info}</div><div class="pb-legend">${legend.map(([k,t])=>{const c=count(k);return `<span class="${k} ${c?'':'none'}"><i></i>${t}${c?` <strong>${c}</strong>`:''}</span>`}).join('')}</div></div>`;
}
function render(){
  hideTip();
  const g=root.querySelector('.pb-gantt'),x=g?g.scrollLeft:0,y=g?g.scrollTop:0;
  const miss=st.plans.filter(p=>state(p)==='miss').length,run=st.plans.filter(p=>p.run).length;
   root.innerHTML=`${toolbar()}${holidays()}${gantt()}
  <div class="pb-bar pb-wip">${TABS.map((t,i)=>B('wipat',`<span style="color:${t[2]}">${t[0]}</span> ${n(sum(t[1]))}`,'',`data-i="${i}"`)).join('')}<span class="pb-sp">Lines: <b>${lines.length}</b> · Plans: <b>${st.plans.length}</b></span></div>
  <div class="pb-bar pb-po">${B('fold',(ui.fold?'▸':'▾')+' PENDING ORDERS <em>'+st.pending.length+'</em>','fold',`aria-expanded="${!ui.fold}"`)}<span class="pb-seg">${B('cards','▦ Cards',ui.list?'':'on')}${B('list','☰ List',ui.list?'on':'')}</span>${[['ship','Ship Date ↓'],['cm','CM'],['qty','Qty']].map(([k,t])=>B('by'+k,t,ui.sort===k?'p':'')).join('')}<a class="pb-status" href="planning-order-status.html">📈 Order Status</a>${B('po','＋ Pending PO','p')}<small>✥ Drag a card onto a line, or tick a card and click a day</small></div>${pending()}${modal()}`;
  const ng=root.querySelector('.pb-gantt');ng.scrollLeft=x;ng.scrollTop=y;
}
const acts={
  range:i=>ui.days=i,move:i=>ui.off+=i,today:()=>ui.off=0,reload:()=>location.reload(),auto:()=>ui.auto=!ui.auto,cards:()=>ui.list=false,list:()=>ui.list=true,
    fold:()=>ui.fold=!ui.fold,byship:()=>ui.sort='ship',bycm:()=>ui.sort='cm',byqty:()=>ui.sort='qty',urg:i=>{const o=st.pending[i];o.urgent=!o.urgent;save()},
  wip:()=>ui.modal='wip',wipat:i=>{ui.tab=i;ui.modal='wip'},tab:i=>ui.tab=i,cal:()=>ui.modal='cal',po:()=>ui.modal='po',close:()=>ui.modal=null,
  undo:()=>{st=JSON.parse(ui.undo.pop());save()},
  gen:()=>{ui.from=idx(root.querySelector('#pb-cf').value)||0;ui.to=idx(root.querySelector('#pb-ct').value)||0},

  hol:()=>{const d=root.querySelector('#pb-hd').value;if(!d)return;snap();st.cal[d]={s:'Holiday',h:0,r:root.querySelector('#pb-hn').value||'Holiday'};save()},
  savecal:()=>{snap();root.querySelectorAll('tr.cal').forEach(r=>{const s=r.querySelector('select').value,h=s==='Working Day'?Math.min(24,Math.max(0,+r.querySelector('input[type=number]').value||DATA.hours)):0;st.cal[r.dataset.d]={s,h,r:r.querySelectorAll('input')[1].value}});save();ui.modal=null}
};
root.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');
  if(b){const a=b.dataset.a;if(a==='rep')return PR.open();if(a==='wipat')return MW.open(+b.dataset.i);if(a==='bulk'){const v=root.querySelector('#pb-bulk').value;root.querySelectorAll('tr.cal input[type=number]').forEach(i=>{if(i.closest('tr').querySelector('select').value==='Working Day')i.value=v});return}acts[a](+b.dataset.i);return render()}
  if(e.target.classList.contains('pb-ov')){ui.modal=null;return render()}
  const o=e.target.closest('[data-o]');if(o){const i=+o.dataset.o;if(!e.target.matches('input[type=checkbox]'))return sheet(i);ui.sel=ui.sel===i?null:i;return render()}
  const t=e.target.closest('[data-line]');if(t&&ui.sel!==null)place(t.dataset.line,ui.off+Math.floor((e.clientX-t.getBoundingClientRect().left)/W));
});
root.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='pb-factory')ui.factory=t.value;
  else if(t.id==='pb-floor')ui.floor=t.value;
  else if(t.id==='pb-start')ui.off=idx(t.value)||0;
  else if(t.id==='pb-end'){const d=idx(t.value)-ui.off+1;if(d)ui.days=Math.min(366,Math.max(7,d))}
  else return;
  render();
});

let qTimer;
root.addEventListener('input',e=>{
  if(e.target.id!=='pb-q')return;
  ui.q=e.target.value;clearTimeout(qTimer);
  qTimer=setTimeout(()=>{render();const i=root.querySelector('#pb-q');i.focus();i.setSelectionRange(ui.q.length,ui.q.length)},250);
});

['online','offline'].forEach(ev=>addEventListener(ev,()=>render()));
root.addEventListener('keydown',e=>{if(e.target.matches('.pb-card')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();sheet(+e.target.dataset.o)}});
root.addEventListener('dragstart',e=>{const o=e.target.closest('[data-o]');if(o){ui.sel=+o.dataset.o;e.dataTransfer.setData('text',o.dataset.o)}});
root.addEventListener('dragover',e=>{if(e.target.closest('[data-line]'))e.preventDefault()});
root.addEventListener('drop',e=>{const t=e.target.closest('[data-line]');if(t){e.preventDefault();place(t.dataset.line,ui.off+Math.floor((e.clientX-t.getBoundingClientRect().left)/W))}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ui.modal){ui.modal=null;render()}});
/* ---------- plan hover card ---------- */
const tip=document.body.appendChild(Object.assign(document.createElement('div'),{className:'pb-tip',id:'pb-tip',hidden:true}));
tip.setAttribute('role','tooltip');
const STATUS={shipped:'Shipped',miss:'Misses shipment',run:'Sewing running',ahead:'Well ahead',ok:'Meets shipment',noship:'No ship date'};
let tipBar=null,touch=false;
const short=i=>txt(i,{day:'numeric',month:'short'});

function tipHTML(p){
  const po=PO.find(r=>r[1]===p.style),pend=st.pending.find(o=>o.style===p.style),key=state(p);
  const full=p.full||(po&&po[0])||(pend&&pend.full)||p.buyer;
  const order=(pend&&pend.order)||(po&&po[3]),end=p.s+p.d-1,late=p.ship!=null&&end>=p.ship;
  const tna=p.tna||(pend&&pend.tna&&'Ready by '+short(idx(pend.tna)));
  const row=(k,v,c='')=>v==null||v===''?'':`<div><dt>${k}</dt><dd class="${c}">${esc(v)}</dd></div>`;
  const warns=[...(p.warns||[]),...(late?['Ends after the ship date']:[])];
  return `<small>${esc(full)}</small><b>${esc(p.style)}</b>
  <p class="pb-tip-st ${key}"><i></i>${STATUS[key]}</p>
  <dl>${row('Line',p.line)}
  ${p.qty?row('Plan qty',n(p.qty)):row('Order qty',order?n(order):'—')}
  ${row('Per day',p.qty?n(p.perDay||Math.ceil(p.qty/p.d))+' pcs':null)}
  ${row('Sewn on this line',p.qty?`${n(Math.round(p.qty*p.pct/100))} (${p.pct}%)`:p.pct+'%')}
  ${row('Plan',`${short(p.s)} → ${short(end)} (${p.d} days)`)}
  ${row('Ship date',p.ship==null?'—':short(p.ship),late?'bad':'')}
  ${row('Frozen plan',p.frozen||'not frozen yet')}
  ${row('TNA',tna,p.tna?'bad':'')}
  ${row('Ready for sewing',p.ready)}
  ${row('Fabric',p.fabric,'warn')}
  ${row('Accessories',p.accessories,'bad')}
  ${row('Needed by',short(p.s))}</dl>
  ${warns.map(w=>`<p class="pb-tip-warn">${esc(w)}</p>`).join('')}`;
}
function hideTip(){
  tip.hidden=true;
  if(tipBar)tipBar.classList.remove('hot');
  tipBar=null;
}
function showTip(bar,x,y){
  const p=st.plans[+bar.dataset.pi];if(!p)return;
  if(bar!==tipBar){
    hideTip();tipBar=bar;bar.classList.add('hot');
    tip.innerHTML=(touch?'<button type="button" aria-label="Close">✕</button>':'')+tipHTML(p);
    tip.classList.toggle('sheet',touch);tip.hidden=false;
  }
  if(touch){tip.style.left=tip.style.top='';return}
  const w=tip.offsetWidth,h=tip.offsetHeight,gap=16;
  const left=x+gap+w>innerWidth-8?x-gap-w:x+gap;
  tip.style.left=Math.max(8,left)+'px';
  tip.style.top=Math.max(8,Math.min(y-h/3,innerHeight-h-8))+'px';
}
/* bar under the pointer, else the nearest bar in that row */
function barAt(target,x){
  const row=target.closest('.pb-gantt .pb-row:not(.pb-head)');if(!row)return null;
  const gapTo=b=>{const r=b.getBoundingClientRect();return Math.max(r.left-x,x-r.right,0)};
  return target.closest('.pb-plan')||[...row.querySelectorAll('.pb-plan')].sort((a,b)=>gapTo(a)-gapTo(b))[0]||null;
}
root.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||e.buttons)return;
  touch=false;
  const bar=barAt(e.target,e.clientX);
  bar?showTip(bar,e.clientX,e.clientY):hideTip();
});
root.addEventListener('pointerleave',()=>{if(!touch)hideTip()});
root.addEventListener('pointerdown',e=>{touch=e.pointerType!=='mouse';if(!touch)hideTip()});
document.addEventListener('click',e=>{
  if(tip.contains(e.target)){if(e.target.closest('button'))hideTip();return}
  if(!touch)return;
  const bar=ui.sel===null&&e.target.isConnected&&barAt(e.target,e.clientX);
  bar?showTip(bar,0,0):hideTip();
});
root.addEventListener('focusin',e=>{
  if(!e.target.matches('.pb-plan')||!e.target.matches(':focus-visible'))return;
  touch=false;const r=e.target.getBoundingClientRect();showTip(e.target,r.left,r.bottom);
});
root.addEventListener('focusout',()=>{if(!touch)hideTip()});
root.addEventListener('dragstart',hideTip);
addEventListener('scroll',e=>{if(!touch&&e.target!==tip)hideTip()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
render();
})();
