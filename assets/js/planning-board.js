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
const ui={days:60,off:0,floor:'',q:'',list:false,sel:null,modal:null,tab:1,auto:false,undo:[],from:0,to:30};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n=v=>v.toLocaleString('en-US'),sum=f=>WIP.reduce((a,r)=>a+f(r),0);
const date=i=>new Date(TODAY+i*DAY),iso=i=>date(i).toISOString().slice(0,10),idx=v=>Math.round((Date.parse(v)-TODAY)/DAY);
const txt=(i,o)=>date(i).toLocaleDateString('en-GB',Object.assign({timeZone:'UTC'},o));
const day=i=>st.cal[iso(i)]||(date(i).getUTCDay()===DATA.weekend?{s:'Weekend',h:0,r:txt(i,{weekday:'long'})+' weekend'}:{s:'Working Day',h:DATA.hours,r:''});
const B=(act,label,cls,extra)=>`<button type="button" data-a="${act}" class="${cls||''}" ${extra||''}>${label}</button>`;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({raw,st}))}catch(e){}};
const snap=()=>ui.undo.push(JSON.stringify(st));
const state=p=>p.run?'run':p.s+p.d>p.ship?'miss':'ok';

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
  lines.filter(l=>l.startsWith(ui.floor)).map(l=>{
    const ps=st.plans.filter(p=>p.line===l),load=Math.min(100,Math.round(ps.reduce((a,p)=>a+Math.max(0,Math.min(p.s+p.d,30)-p.s),0)/30*100));
    return `<div class="pb-row"><b>${l}<em class="${load>80?'hot':''}">${load}%</em></b><div class="pb-track" data-line="${l}">${offs}${now}${ps.filter(p=>p.s+p.d>ui.off&&p.s<ui.off+ui.days&&(p.style+p.buyer).toLowerCase().includes(q)).map(p=>{const a=Math.max(p.s,ui.off);return `<div class="pb-plan ${state(p)}" style="left:${(a-ui.off)*W}px;width:${(Math.min(p.s+p.d,ui.off+ui.days)-a)*W-2}px" title="${esc(p.style)} · ${esc(p.buyer)} · ${p.d} days · ${p.pct}%">${esc(p.style)} · ${esc(p.buyer)}</div>`}).join('')}</div></div>`}).join('')+'</div>';
}
function pending(){
  const c=o=>`style="--c:${COL[o.buyer]||'#475467'}"`,ship=o=>txt(o.ship,{day:'numeric',month:'short'});
  if(ui.list)return `<div class="pb-scroll"><table><thead><tr><th></th><th>Buyer</th><th>Style</th><th class="n">To plan</th><th>Ship</th></tr></thead><tbody>${st.pending.map((o,i)=>`<tr data-o="${i}" draggable="true"><td><input type="checkbox" ${ui.sel===i?'checked':''} aria-label="Select ${esc(o.style)}"></td><td>${o.buyer}</td><td><b>${esc(o.style)}</b></td><td class="n">${n(o.qty)}</td><td>${ship(o)}</td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="pb-cards">${st.pending.map((o,i)=>`<div class="pb-card ${ui.sel===i?'sel':''}" ${c(o)} data-o="${i}" draggable="true" tabindex="0">${o.item}<br><b>${esc(o.style)}</b><br><span class="pb-tag">${o.buyer}</span> ${n(o.qty)} · ${ship(o)}</div>`).join('')}</div>`;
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
  }else{
    small='sm';
    h=head('Production Calendar','Working days, Friday weekend, holidays and hours',`<input type="date" id="pb-cf" value="${iso(ui.from)}"><input type="date" id="pb-ct" value="${iso(ui.to)}">${B('gen','↻ Generate')}<input type="number" id="pb-bulk" value="${DATA.hours}" min="0" max="24" style="width:70px!important">${B('bulk','Set hours','g')}`,'#065f46')+
    `<div class="pb-scroll"><table><thead><tr><th>Cal date</th><th>Day</th><th>Day status</th><th>Working hour</th><th>Reason / holiday name</th></tr></thead><tbody>${[...Array(Math.max(0,Math.min(ui.to-ui.from+1,120)))].map((_,k)=>{const i=k+ui.from,d=day(i);return `<tr class="cal" data-d="${iso(i)}"><td>${txt(i,{day:'numeric',month:'short',year:'2-digit'})}</td><td>${txt(i,{weekday:'short'})}</td><td><select>${['Working Day','Weekend','Holiday'].map(s=>`<option ${s===d.s?'selected':''}>${s}</option>`).join('')}</select></td><td><input type="number" min="0" max="24" value="${d.h}" style="width:70px!important"></td><td><input value="${esc(d.r)}" placeholder="Optional note"></td></tr>`}).join('')}</tbody></table></div><div class="pb-bar"><input type="date" id="pb-hd" value="${iso(1)}" aria-label="Holiday date"><input id="pb-hn" placeholder="e.g. Eid-ul-Adha">${B('hol','＋ Add Holiday')}<span class="pb-sp"></span>${B('close','Close')}${B('savecal','Save & Apply','p')}</div>`;
  }
  return `<div class="pb-ov"><div class="pb-modal ${small}" role="dialog" aria-modal="true">${h}</div></div>`;
}
function render(){
  const g=root.querySelector('.pb-gantt'),x=g?g.scrollLeft:0,y=g?g.scrollTop:0;
  const miss=st.plans.filter(p=>state(p)==='miss').length,run=st.plans.filter(p=>p.run).length;
  root.innerHTML=`<div class="pb-bar"><select id="pb-floor" aria-label="Floor"><option value="">All floors</option>${Object.keys(DATA.floors).map(f=>`<option ${ui.floor===f?'selected':''}>${f}</option>`).join('')}</select>${[[7,'Week'],[30,'Month'],[60,'60 Days']].map(v=>B('range',v[1],ui.days===v[0]?'on':'',`data-i="${v[0]}"`)).join('')}${B('move','‹','','data-i="-7"')}${B('today','Today')}${B('move','›','','data-i="7"')}<input type="date" id="pb-start" value="${iso(ui.off)}" aria-label="Start date"><input type="search" id="pb-q" placeholder="Search style / buyer" value="${esc(ui.q)}"><span class="pb-sp"></span>${B('auto','🔒 Auto adjust'+(ui.auto?' ON':''),ui.auto?'on':'')}${B('wip','📊 Reports','p')}${B('cal','📅 Calendar')}${B('undo','↩ Undo','',ui.undo.length?'':'disabled')}</div>
  <div class="pb-bar pb-leg"><span><i style="background:#dc2626"></i>Misses shipment ${miss}</span><span><i style="background:#2563eb"></i>Sewing running ${run}</span><span><i style="background:#059669"></i>Meets shipment ${st.plans.length-miss-run}</span></div>${gantt()}
  <div class="pb-bar pb-wip">${TABS.map((t,i)=>B('wipat',`<span style="color:${t[2]}">${t[0]}</span> ${n(sum(t[1]))}`,'',`data-i="${i}"`)).join('')}<span class="pb-sp">Lines: <b>${lines.length}</b> · Plans: <b>${st.plans.length}</b></span></div>
  <div class="pb-bar"><b>PENDING ORDERS (${st.pending.length})</b>${B('cards','▦ Cards',ui.list?'':'on')}${B('list','☰ List',ui.list?'on':'')}${B('po','＋ Pending PO','p')}<small>Drag onto a line, or select one and tap a day</small></div>${pending()}${modal()}`;
  const ng=root.querySelector('.pb-gantt');ng.scrollLeft=x;ng.scrollTop=y;
}
const acts={
  range:i=>ui.days=i,move:i=>ui.off+=i,today:()=>ui.off=0,auto:()=>ui.auto=!ui.auto,cards:()=>ui.list=false,list:()=>ui.list=true,
  wip:()=>ui.modal='wip',wipat:i=>{ui.tab=i;ui.modal='wip'},tab:i=>ui.tab=i,cal:()=>ui.modal='cal',po:()=>ui.modal='po',close:()=>ui.modal=null,
  undo:()=>{st=JSON.parse(ui.undo.pop());save()},
  gen:()=>{ui.from=idx(root.querySelector('#pb-cf').value)||0;ui.to=idx(root.querySelector('#pb-ct').value)||0},

  hol:()=>{const d=root.querySelector('#pb-hd').value;if(!d)return;snap();st.cal[d]={s:'Holiday',h:0,r:root.querySelector('#pb-hn').value||'Holiday'};save()},
  savecal:()=>{snap();root.querySelectorAll('tr.cal').forEach(r=>{const s=r.querySelector('select').value,h=s==='Working Day'?Math.min(24,Math.max(0,+r.querySelector('input[type=number]').value||DATA.hours)):0;st.cal[r.dataset.d]={s,h,r:r.querySelectorAll('input')[1].value}});save();ui.modal=null}
};
root.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');
  if(b){const a=b.dataset.a;if(a==='bulk'){const v=root.querySelector('#pb-bulk').value;root.querySelectorAll('tr.cal input[type=number]').forEach(i=>{if(i.closest('tr').querySelector('select').value==='Working Day')i.value=v});return}acts[a](+b.dataset.i);return render()}
  if(e.target.classList.contains('pb-ov')){ui.modal=null;return render()}
  const o=e.target.closest('[data-o]');if(o){const i=+o.dataset.o;ui.sel=ui.sel===i?null:i;return render()}
  const t=e.target.closest('[data-line]');if(t&&ui.sel!==null)place(t.dataset.line,ui.off+Math.floor((e.clientX-t.getBoundingClientRect().left)/W));
});
root.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='pb-floor')ui.floor=t.value;else if(t.id==='pb-start')ui.off=idx(t.value)||0;else if(t.id==='pb-q')ui.q=t.value;else return;
  render();
});

root.addEventListener('dragstart',e=>{const o=e.target.closest('[data-o]');if(o){ui.sel=+o.dataset.o;e.dataTransfer.setData('text',o.dataset.o)}});
root.addEventListener('dragover',e=>{if(e.target.closest('[data-line]'))e.preventDefault()});
root.addEventListener('drop',e=>{const t=e.target.closest('[data-line]');if(t){e.preventDefault();place(t.dataset.line,ui.off+Math.floor((e.clientX-t.getBoundingClientRect().left)/W))}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ui.modal){ui.modal=null;render()}});
render();
})();
