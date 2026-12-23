/* Planning Reports popup + print-ready report tab */
window.PlanningReports=function(app){
'use strict';
const {root,DATA,esc,iso,lines}=app,DAY=864e5,T=Date.parse(DATA.today);
const GROUPS=[['PLAN',[['plan','Production Plan'],['day','Day Wise Planning Target'],['fc','Style Wise Forecast']]],
['FOLLOW-UP',[['adh','Plan vs Actual (Plan Adherence)'],['late','Days in Hand / Late Orders'],['un','Unplanned Orders'],['load','Free Line / Line Loading'],['mat','Material & TNA Hit List'],['cut','Cutting Requirement from Plan'],['chg','Style Changeover'],['cm','CM / Earned Minutes Forecast'],['eff','Planned vs Actual Efficiency'],['log','Plan Change Log']]],
['CAPACITY',[['cap','Capacity vs Load - Month by Month'],['grp','Capacity by Item Group'],['mer','Merchant Wise Confirm & Projection']]]];
const ALL=GROUPS.flatMap(g=>g[1]),CAP=['cap','grp','mer'];
const ITEMS=['Mens Shirt / Ladies Shirt','Ladies Dress','Basic Pant','Jacket / Sherpa','Pant','Denim Pant','Payjama','Sewing Short','Other items'];
const MERCH=['Mr. Emran','Mr. Fazlu','Mr. Mahbub','Mr. Ratan','Mr. Rupan','Arif Sir'];
const off=v=>Math.round((Date.parse(v)-T)/DAY),utc=i=>new Date(T+i*DAY);
const d=i=>utc(i).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'2-digit',timeZone:'UTC'}).replace(/ /g,'-');
const n=v=>Math.round(v).toLocaleString('en-US'),uniq=a=>[...new Set(a)].sort();
const s={pick:new Set(),preset:'month',from:'',to:'',floor:'',buyer:'',q:'',style:'',bq:'',by:'Production month',eff:'Target',view:'Group wise',type:'Orders + projections',items:new Set(),merch:new Set(),buyers:new Set()};
let back=null;
function period(p){
  const t=utc(0),y=t.getUTCFullYear(),m=t.getUTCMonth(),x=(a,b,c)=>new Date(Date.UTC(a,b,c)).toISOString().slice(0,10),mon=-((t.getUTCDay()+6)%7);
  s.preset=p;[s.from,s.to]={week:[iso(mon),iso(mon+6)],month:[x(y,m,1),x(y,m+1,0)],next:[x(y,m+1,1),x(y,m+2,0)],sixty:[iso(0),iso(59)]}[p];
}
period('month');
const orders=()=>app.state().pending;
const buyers=()=>uniq([...orders(),...app.state().plans].map(o=>o.buyer));
const styles=()=>uniq([...orders(),...app.state().plans].filter(o=>o.buyer===s.buyer&&o.style.toLowerCase().includes(s.q.toLowerCase())).map(o=>o.style));
/* ---------- popup ---------- */
const b=(act,val,label,on,cls='')=>`<button type="button" data-r="${act}" data-v="${esc(val)}" class="${cls} ${on?'on':''}" aria-pressed="${!!on}">${label}</button>`;
const sel=(k,label,opts,dis)=>`<label>${label}<select data-f="${k}" ${dis?'disabled':''}>${opts.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${s[k]===v?'selected':''}>${esc(t)}</option>`}).join('')}</select></label>`;
const chips=(k,list)=>`<div class="rp-chips">${list.map(x=>b('chip',k+'|'+x,esc(x),s[k].has(x))).join('')}</div>`;
const sec=(i,title,tag,body,off)=>`<fieldset class="rp-sec ${off?'off':''}" ${off?'disabled':''}><span class="rp-num">${i}</span><div><h3>${title}${tag?`<em>${tag}</em>`:''}</h3>${body}</div></fieldset>`;
const days=()=>s.from&&s.to?off(s.to)-off(s.from)+1:0;
function problem(){
  if(!s.pick.size)return'Choose at least one report on the left';
  if(days()<1)return'"To" must be on or after "From"';
  if(days()>366)return'Choose a period of one year or less';
  if(s.pick.has('fc')&&!(s.buyer&&s.style))return'Pick a buyer and style';
  return'';
}
function view(){
  const cap=CAP.some(k=>s.pick.has(k)),fc=s.pick.has('fc'),err=problem();
  return `<div class="rp" role="dialog" aria-modal="true" aria-labelledby="rp-title">
  <aside class="rp-side"><div class="rp-brand"><span>📊</span><div><h2 id="rp-title">Planning Reports</h2><small>Print-ready · opens in a new tab</small></div></div>
  ${GROUPS.map(([g,l])=>`<h4>${g}</h4><div class="rp-list">${l.map(([k,t])=>b('pick',k,`<i></i><span>${t}</span><u></u>`,s.pick.has(k),'rp-item')).join('')}</div>`).join('')}
  ${b('all','','<i></i>Generate all reports together',s.pick.size===ALL.length,'rp-all')}</aside>
  <section class="rp-main">${b('close','','✕',0,'rp-x')}
  <div class="rp-scroll"><h2>Build your report</h2><p>Pick the period and the part of the factory. Everything comes from the plan and order data on this board.</p>
  ${sec(1,'Period','Required',`<span class="rp-days">${Math.max(0,days())} days</span><div class="rp-seg">${[['week','This week'],['month','This month'],['next','Next month'],['sixty','Next 60 days']].map(([k,t])=>b('preset',k,t,s.preset===k)).join('')}</div>
    <div class="rp-grid two"><label>From<input type="date" data-f="from" value="${s.from}"></label><label>To<input type="date" data-f="to" value="${s.to}"></label></div>`)}
  ${sec(2,'Factory & floor','',`<div class="rp-grid two"><label>Factory<select><option>All factories</option></select></label>${sel('floor','Floor',[['','All floors'],...Object.keys(DATA.floors).map(f=>[f,f])])}</div>`)}
  ${sec(3,'Buyer & style','For Style Wise Forecast',`<div class="rp-grid two">${sel('buyer','Buyer',[['','— Select buyer —'],...buyers().map(x=>[x,x])])}<label>Find style<input data-f="q" value="${esc(s.q)}" placeholder="Type to filter..."></label></div>
    ${s.buyer?`<div class="rp-chips">${styles().map(x=>b('style',x,esc(x),s.style===x)).join('')||'<span class="rp-hint">No style matches.</span>'}</div>`:'<p class="rp-hint">Select a buyer first.</p>'}`,!fc)}
  ${sec(4,'Capacity criteria','For the capacity reports · empty = all',`<div class="rp-grid four">${sel('by','Count by',['Production month','Shipment month'])}${sel('eff','Efficiency',['Target','Actual'])}${sel('view','View',['Group wise','Item wise'])}${sel('type','Type',['Orders + projections','Orders only','Projections only'])}</div>
    <h5>Item group</h5>${chips('items',ITEMS)}<h5>Merchant <small>booking only</small></h5>${chips('merch',MERCH)}<h5>Buyer <small>booking only</small></h5><input data-f="bq" value="${esc(s.bq)}" placeholder="Find buyer..." aria-label="Find buyer">${chips('buyers',buyers())}`,!cap)}</div>
  <footer><div class="rp-sum">${s.pick.size?`<b>${s.pick.size} report${s.pick.size>1?'s':''}</b><span>${d(off(s.from))} → ${d(off(s.to))}</span><span>${s.floor?'Floor '+s.floor:'Whole factory'}</span>`:''}${err?`<em role="status">${err}</em>`:''}</div>
  ${b('close','','Cancel',0,'rp-cancel')}<button type="button" data-r="go" class="rp-go" ${err?'disabled':''}>Generate report ↗</button></footer></section></div>`;
}
function paint(){
  const ov=root.querySelector('.rp-ov');if(!ov)return;
  const q=['.rp','.rp-side','.rp-scroll'],pos=q.map(x=>ov.querySelector(x)?.scrollTop||0),a=document.activeElement;
  const key=ov.contains(a)?(a.dataset.f?`[data-f="${a.dataset.f}"]`:a.dataset.r?`[data-r="${a.dataset.r}"][data-v="${CSS.escape(a.dataset.v||'')}"]`:''):'';
  const caret=a.tagName==='INPUT'&&a.type!=='date'?a.selectionStart:null;
  ov.innerHTML=view();
  q.forEach((x,i)=>ov.querySelector(x).scrollTop=pos[i]);
  const el=key&&ov.querySelector(key);if(el){el.focus({preventScroll:true});if(caret!=null)el.setSelectionRange(caret,caret)}
  ov.querySelectorAll('.rp-chips button').forEach(x=>{if(x.dataset.v.startsWith('buyers|'))x.hidden=!x.textContent.toLowerCase().includes(s.bq.toLowerCase())});
}
function close(){root.querySelector('.rp-ov')?.remove();if(back&&back.isConnected)back.focus()}
function open(){
  back=document.activeElement;
  root.insertAdjacentHTML('beforeend','<div class="rp-ov"></div>');
  const ov=root.querySelector('.rp-ov'),r=root.getBoundingClientRect();
  ov.style.top=Math.max(0,r.top)+'px';ov.style.left=Math.max(0,r.left)+'px';
  paint();ov.querySelector('.rp-x').focus();
}
/* ---------- report data ---------- */
function build(k){
  const st=app.state(),a=off(s.from),z=off(s.to),on=l=>l.startsWith(s.floor);
  const plans=st.plans.filter(p=>on(p.line)&&p.s<=z&&p.s+p.d>a).sort((x,y)=>lines.indexOf(x.line)-lines.indexOf(y.line)||x.s-y.s);
  const pend=orders().filter(o=>(!s.buyers.size||!CAP.includes(k)||s.buyers.has(o.buyer)));
  const work=i=>{const c=st.cal[iso(i)];return c?c.h>0:utc(i).getUTCDay()!==DATA.weekend};
  const range=Array.from({length:z-a+1},(_,i)=>a+i),wd=range.filter(work);
  const t=(head,rows,note)=>({head,rows,note});
  switch(k){
  case'plan':return t(['Line','Style','Buyer','Start','End','Days','Done %','Ship'],plans.map(p=>[p.line,p.style,p.buyer,d(p.s),d(p.s+p.d-1),p.d,p.pct+'%',d(p.ship)]));
  case'day':return t(['Date','Lines loaded','Line · Style'],wd.map(i=>{const r=plans.filter(p=>p.s<=i&&p.s+p.d>i);return [d(i),r.length,r.map(p=>p.line+' · '+p.style).join(', ')]}),'Piece targets need a quantity per plan, which this data does not have.');
  case'fc':{const m=o=>o.buyer===s.buyer&&o.style===s.style;return t(['Stage','Line','Qty','Start','End','Ship'],[...st.plans.filter(m).map(p=>['Planned',p.line,'',d(p.s),d(p.s+p.d-1),d(p.ship)]),...orders().filter(m).map(o=>['To plan','',n(o.qty),'','',d(o.ship)])],s.buyer+' · '+s.style)}
  case'adh':return t(['Line','Style','Expected %','Actual %','Gap'],plans.map(p=>{const e=Math.round(Math.max(0,Math.min(1,-p.s/p.d))*100);return [p.line,p.style,e+'%',p.pct+'%',(p.pct-e)+'%']}));
  case'late':return t(['Line','Style','Buyer','Finish','Ship','Days late'],[...plans.filter(p=>p.s+p.d-1>p.ship).map(p=>[p.line,p.style,p.buyer,d(p.s+p.d-1),d(p.ship),p.s+p.d-1-p.ship]),...pend.filter(o=>o.ship<0).map(o=>['Not planned',o.style,o.buyer,'',d(o.ship),-o.ship])]);
  case'un':return t(['Buyer','Style','Item','To plan','Ship'],pend.map(o=>[o.buyer,o.style,o.item,n(o.qty),d(o.ship)]));
  case'load':return t(['Line','Loaded days','Working days','Free days','Load %'],lines.filter(on).map(l=>{const u=wd.filter(i=>plans.some(p=>p.line===l&&p.s<=i&&p.s+p.d>i)).length;return [l,u,wd.length,wd.length-u,(wd.length?Math.round(u/wd.length*100):0)+'%']}));
  case'mat':return t(['Buyer','Style','TNA','Ship','Material'],pend.map(o=>[o.buyer,o.style,o.tna?d(off(o.tna)):'',d(o.ship),'Pending']));
  case'cut':return t(['Buyer','Style','Order qty','Cut','To cut'],plans.map(p=>{const w=DATA.wip.find(r=>r[1]===p.style);return w?[p.buyer,p.style,n(w[2]),n(w[3]),n(Math.max(0,w[2]-w[3]))]:[p.buyer,p.style,'','','']}));
  case'chg':return t(['Date','Line','From style','To style'],plans.flatMap((p,i)=>{const q=plans[i-1];return q&&q.line===p.line&&q.style!==p.style?[[d(p.s),p.line,q.style,p.style]]:[]}));
  case'cm':return t(['Buyer','Style','Qty','SMV','Minutes','CM rate'],pend.map(o=>[o.buyer,o.style,n(o.qty),o.smv||'',o.smv?n(o.qty*o.smv):'',o.cm!=null?'$'+o.cm.toFixed(2):'']));
  case'eff':return t(['Line','Style','Efficiency'],[],'Needs hourly output and manpower data, which this board does not have yet.');
  case'log':{const was=JSON.parse(document.getElementById('pb-data').textContent).plans,id=p=>p.line+'|'+p.style,old=new Map(was.map(p=>[id(p),p])),now=new Set(st.plans.map(id));
    return t(['Change','Line','Style','Start','Days'],[...st.plans.flatMap(p=>{const o=old.get(id(p));return !o?[['Added',p.line,p.style,d(p.s),p.d]]:o.s!==p.s||o.d!==p.d?[['Moved',p.line,p.style,d(o.s)+' → '+d(p.s),o.d+' → '+p.d]]:[]}),...was.filter(p=>!now.has(id(p))).map(p=>['Removed',p.line,p.style,d(p.s),p.d])])}
  case'cap':{const m={};range.forEach(i=>{const key=utc(i).toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'}),x=m[key]||(m[key]={c:0,u:0});if(work(i)){const ls=lines.filter(on);x.c+=ls.length;x.u+=ls.filter(l=>plans.some(p=>p.line===l&&p.s<=i&&p.s+p.d>i)).length}});
    return t(['Month','Capacity (line-days)','Planned load','Load %'],Object.entries(m).map(([k2,x])=>[k2,x.c,x.u,(x.c?Math.round(x.u/x.c*100):0)+'%']))}
  default:{const key=k==='grp'?'item':'buyer',m={};pend.forEach(o=>{const x=m[o[key]]||(m[o[key]]={c:0,q:0,m:0});x.c++;x.q+=o.qty;x.m+=o.qty*(o.smv||0)});
    return t([k==='grp'?'Item':'Buyer','Orders','Qty','Minutes'],Object.entries(m).map(([k2,x])=>[k2,x.c,n(x.q),n(x.m)]),k==='mer'?'Order data has no merchant name yet, so this is grouped by buyer.':'Pending orders only.')}
  }
}
function generate(){
  if(problem())return;
  const w=window.open('','_blank');
  if(!w){root.querySelector('.rp-sum').innerHTML='<em role="alert">Allow pop-ups for this site, then try again</em>';return}
  const body=ALL.filter(([k])=>s.pick.has(k)).map(([k,title])=>{const r=build(k);return `<section><h2>${esc(title)}</h2><p>${d(off(s.from))} to ${d(off(s.to))} · ${s.floor?'Floor '+esc(s.floor):'Whole factory'}${r.note?' · '+esc(r.note):''}</p><div><table><thead><tr>${r.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${r.rows.map(x=>`<tr>${x.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${r.head.length}">No data for this selection.</td></tr>`}</tbody></table></div></section>`}).join('');
  w.document.write(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Planning Reports</title><style>body{font:12px Inter,Segoe UI,sans-serif;color:#101828;margin:20px}h1{font-size:20px;margin:0}header{display:flex;justify-content:space-between;gap:10px;align-items:center;border-bottom:3px solid #122647;padding-bottom:10px}button{padding:9px 18px;border:0;border-radius:8px;background:#122647;color:#fff;cursor:pointer}h2{font-size:15px;margin:22px 0 2px}p{color:#667085;margin:0 0 8px}section div{overflow-x:auto}table{width:100%;border-collapse:collapse}th,td{border:1px solid #d0d5dd;padding:5px 8px;text-align:left}th{background:#122647;color:#fff}tr{break-inside:avoid}@media print{@page{size:A4 landscape;margin:10mm}button{display:none}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}section+section{break-before:page}}</style><header><h1>Planning Reports</h1><button onclick="print()">Print / Save PDF</button></header>${body}`);
  w.document.close();
}
/* ---------- events ---------- */
root.addEventListener('click',e=>{
  if(e.target.classList.contains('rp-ov'))return close();
  const t=e.target.closest('[data-r]');if(!t)return;
  const a=t.dataset.r,v=t.dataset.v;
  if(a==='close')return close();
  if(a==='go')return generate();
  if(a==='pick')s.pick.has(v)?s.pick.delete(v):s.pick.add(v);
  else if(a==='all')s.pick=new Set(s.pick.size===ALL.length?[]:ALL.map(x=>x[0]));
  else if(a==='preset')period(v);
  else if(a==='style')s.style=v;
  else if(a==='chip'){const [k,...x]=v.split('|'),val=x.join('|');s[k].has(val)?s[k].delete(val):s[k].add(val)}
  paint();
});
const field=e=>{
  const t=e.target,f=t.dataset.f;if(!f||!t.closest('.rp'))return;
  if((f==='q'||f==='bq')!==(e.type==='input'))return;
  s[f]=t.value;
  if(f==='buyer'){s.style='';s.q=''}
  if(f==='from'||f==='to')s.preset='';
  paint();
};
root.addEventListener('input',field);root.addEventListener('change',field);
addEventListener('keydown',e=>{if(e.key==='Escape'&&root.querySelector('.rp-ov')&&!e.target.matches('input[type=date]')){e.stopImmediatePropagation();close()}},true);
return {open};
};
