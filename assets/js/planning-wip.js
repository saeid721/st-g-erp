/* Master WIP popup */
window.PlanningWIP=function(app){
'use strict';
const {root,DATA,esc,tabs}=app;
const n=v=>v.toLocaleString('en-US'),pos=v=>Math.max(0,v);
const COLS=[['buyer','Buyer'],['style','Style'],['po','PO'],['color','Color'],['item','Item'],['order','Order Qty',1],['extra','Extra %',1],['plus','Qty + %',1],['plan','Plan Qty',1],['planbal','Plan Bal',1],
['cut','Cut',1],['cutbal','Cut Bal',1],['input','Input',1],['inbal','Input Bal',1],['sewn','Sewn',1],['sewbal','Sew Bal',1],['poly','Poly',1],['polybal','Poly Bal',1],['ship','Shipped',1],['shipbal','Ship Bal',1],['smv','SMV',1],['cm','CM',1],['date','Ship Date'],['wip','WIP',1]];
// columns of each tab, in screen order (null = every column: Master WIP)
const tail=['po','color','order','cut','input','sewn','poly','ship','wip'];
const VIEW=[null,['buyer','style',...tail,'lastcut','date'],['buyer','style','po','color','floor','line','order','input','sewn','wip','lastin','lastsew','date'],
  ['buyer','style',...tail,'lastfin','date'],['buyer','style',...tail,'lastfin','date']];
const NOTE=['Every running order through its whole process flow — done and balance of each step','Cut but not yet given to the sewing lines (cutting − input)',
  'Given to a line but not yet sewn on that line (line input − line output)','Sewn but not yet poly packed (sewing output − poly)','Poly packed but not yet shipped (poly − shipment)'];
const EXTRA={floor:'Floor',line:'Line',lastcut:'Last cut',lastin:'Last input',lastsew:'Last sewing',lastfin:'Last finishing'};
const DATES=['lastcut','lastin','lastsew','lastfin','date'],FLOOR={'1F':'1st Floor','2F':'2nd Floor','3F':'3rd Floor'};
const hidden=[new Set(['item']),new Set(),new Set(),new Set(),new Set()];
let ui,rows,back=null,timer=0;
const all=()=>{
  if(!VIEW[ui.tab])return COLS;
  return VIEW[ui.tab].map(k=>{
    if(k==='wip')return['wip',tabs[ui.tab][0],1];
    if(k==='input'&&ui.tab===2)return['input','Line Input',1];
    if(k==='sewn'&&ui.tab===2)return['sewn','Line Output',1];
    return COLS.find(c=>c[0]===k)||[k,EXTRA[k]];
  });
};
function data(){
  const st=app.state();
  return DATA.wip.map(([buyer,style,order,cut,input,sewn,poly,ship],id)=>{
    const plus=Math.round(order*(1+DATA.extraPct/100)),p=st.pending.find(o=>o.style===style),m=DATA.po.find(o=>o[1]===style);
    const plan=p?pos(plus-p.qty):st.plans.some(o=>o.style===style)?plus:0;
    const x=(DATA.wipInfo||{})[style]||{},line=x.line||st.plans.find(o=>o.style===style)?.line||'';
    const r={id,buyer,style,line,floor:FLOOR[line.split('-')[0]]||'',lastcut:x.cut||'',lastin:x.input||'',lastsew:x.sewing||'',lastfin:x.finishing||'',po:p?.po||'',color:p?.color||'',item:p?.item||m?.[2]||'',order,extra:DATA.extraPct,plus,plan,planbal:pos(plus-plan),cut,cutbal:pos(plus-cut),input,inbal:pos(cut-input),
      sewn,sewbal:pos(input-sewn),poly,polybal:pos(sewn-poly),ship,shipbal:pos(order-ship),smv:p?.smv??m?.[4]??'',cm:p?.cm??'',date:x.ship||(p?app.iso(p.ship):'')};
    const t=DATA.tabs[ui.tab];r.wip=([0,0,order,cut,input,sewn,poly,ship][t[1]]-[0,0,order,cut,input,sewn,poly,ship][t[2]]);
    return r;
  });
}
const cols=()=>all().filter(c=>!hidden[ui.tab].has(c[0]));
const day=v=>new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const show=(k,v)=>DATES.includes(k)?(v?day(v):'—'):v===''?'':k==='extra'?v+'%':k==='smv'?v:k==='cm'?v.toFixed(2):typeof v==='number'?n(v):v;
function match(v,q,num){
  q=q.trim().toLowerCase();if(!q)return true;
  if(num){const m=q.replace(/[,%]/g,'').match(/^(>=|<=|>|<|=)\s*(-?[\d.]+)$/);if(m){if(v==='')return false;const x=+m[2];return{'>':v>x,'<':v<x,'>=':v>=x,'<=':v<=x,'=':v===x}[m[1]]}return String(v).includes(q.replace(/,/g,''))}
  return String(v).toLowerCase().includes(q);
}
function visible(){
  const [k,dir]=ui.sort;
  return rows.filter(r=>(!ui.only||r.wip!==0)&&cols().every(([c,,num])=>match(num?r[c]:show(c,r[c]),ui.f[c]||'',num)))
    .sort((a,b)=>(typeof a[k]==='number'&&typeof b[k]==='number'?a[k]-b[k]:String(a[k]).localeCompare(String(b[k])))*dir);
}
const sum=(list,k)=>list.reduce((a,r)=>a+r[k],0);
const B=(a,label,cls,extra)=>`<button type="button" data-w="${a}" class="${cls||''}" ${extra||''}>${label}</button>`;
function kpis(list){
  const card=(t,v,extra,warn)=>`<div class="${warn?'warn':''}"><span>${esc(t)}</span><b>${n(v)}</b>${extra?`<small>${extra}</small>`:''}</div>`;
  if(!ui.tab){
    const total=sum(list,'plus'),pc=v=>`${total?Math.round(v/total*100):0}%`;
    return card('Orders',list.length)+card('Order Qty + %',total)+[['Planned','plan'],['Cut','cut'],['Sewn','sewn'],['Poly','poly'],['Shipped','ship']].map(([t,k])=>card(t,sum(list,k),pc(sum(list,k)))).join('');
  }
  const pair=[['cut','Cut','input','Input'],['input','Input','sewn','Sewn'],['sewn','Sewn','poly','Poly'],['poly','Poly','ship','Shipped']][ui.tab-1];
  const neg=rows.filter(r=>r.wip<0).length,lineCount=new Set(list.map(r=>r.line).filter(Boolean)).size;
  return card(tabs[ui.tab][0],sum(list,'wip'))+(ui.tab===2?card('Styles · Lines',list.length,`· ${lineCount} line(s)`):card('Styles',list.length))
    +card(pair[1],sum(list,pair[0]))+card(pair[3],sum(list,pair[2]))+card('Negative rows (check entries)',neg,'',neg>0);
}
const body=list=>list.map(r=>`<tr>${cols().map(([k,,num])=>`<td class="${num?'n ':''}${DATES.includes(k)?'dt ':''}${num&&r[k]<0?'neg ':''}k-${k}" data-k="${k}" data-id="${r.id}" title="${esc(show(k,r[k]))}" ${num?'tabindex="0"':''}>${esc(show(k,r[k]))}</td>`).join('')}</tr>`).join('')+(list.length?`<tr class="mw-fill" aria-hidden="true"><td colspan="${cols().length}"></td></tr>`:'')||`<tr><td class="mw-none" colspan="${cols().length}">No rows match. Clear a filter or untick “Only rows with WIP”.</td></tr>`;
const foot=list=>`<tr>${cols().map(([k,,num],i)=>`<td class="${num?'n':''} k-${k}">${i===0?'Total':num&&!['extra','smv','cm'].includes(k)?n(sum(list,k)):''}</td>`).join('')}</tr>`;
function refresh(){
  const list=visible(),q=s=>root.querySelector('.mw '+s);
  q('.mw-kpi').innerHTML=kpis(list);q('tbody').innerHTML=body(list);q('tfoot').innerHTML=foot(list);q('.mw-count').textContent=list.length+' row(s)';
}
function draw(){
  const ov=root.querySelector('.mw-ov'),old=ov.querySelector('.mw-scroll'),x=old?.scrollLeft||0,y=old?.scrollTop||0,list=visible(),[sk,dir]=ui.sort;
  ov.innerHTML=`<div class="mw mw-t${ui.tab}" style="--c:${tabs[ui.tab][2]}" role="dialog" aria-modal="true" aria-labelledby="mw-title">
  <header><span class="mw-ic">〰</span><div class="mw-t"><h2 id="mw-title">${esc(tabs[ui.tab][0])}</h2><p>${NOTE[ui.tab]} · running orders · sample data</p></div>
  <nav>${tabs.map((t,i)=>B('tab',esc(t[0]),i===ui.tab?'on':'',`data-i="${i}" aria-pressed="${i===ui.tab}"`)).join('')}</nav>${B('close','✕','mw-x','aria-label="Close"')}</header>
  <div class="mw-kpi">${kpis(list)}</div>
  <div class="mw-tools"><span class="mw-help"><b>Click a number</b> = order detail · <b>double-click</b> = filter by it · click a heading to sort</span><label><input type="checkbox" class="mw-only" ${ui.only?'checked':''}> Only rows with WIP</label><span class="mw-count">${list.length} row(s)</span>${B('csv','⬇ Excel (CSV)','mw-csv')}</div>
  <div class="mw-wrap"><div class="mw-scroll"><table><thead><tr>${cols().map(([k,t,num])=>`<th class="${num?'n':''} k-${k}" aria-sort="${k===sk?(dir>0?'ascending':'descending'):'none'}">${B('sort',t+(k===sk?(dir>0?' ▲':' ▼'):''),'',`data-k="${k}"`)}</th>`).join('')}</tr>
  <tr>${cols().map(([k,t])=>`<th><input class="mw-f" data-k="${k}" value="${esc(ui.f[k]||'')}" placeholder="filter" aria-label="Filter ${t}"></th>`).join('')}</tr></thead><tbody>${body(list)}</tbody><tfoot>${foot(list)}</tfoot></table></div>
  ${B('cols',`☰ Columns <em>${cols().length}/${all().length}</em>`,'mw-side',`aria-expanded="${ui.panel}"`)}
  ${ui.panel?`<div class="mw-panel">${all().map(([k,t])=>`<label><input type="checkbox" class="mw-col" data-k="${k}" ${hidden[ui.tab].has(k)?'':'checked'}> ${t}</label>`).join('')}</div>`:''}</div></div>`;
  const s=ov.querySelector('.mw-scroll');s.scrollLeft=x;s.scrollTop=y;
}
function detail(id){
  const r=rows[id];root.querySelector('.mw-detail')?.remove();
  root.querySelector('.mw-wrap').insertAdjacentHTML('beforeend',`<div class="mw-detail" role="region" aria-label="Order detail"><h3>${esc(r.buyer)} · ${esc(r.style)}</h3>${B('shut','✕','mw-shut','aria-label="Close detail"')}
  <div>${[['Cut',r.cut,r.plus],['Input',r.input,r.cut],['Sew',r.sewn,r.input],['Poly',r.poly,r.sewn],['Ship',r.ship,r.order]].map(([t,d,b])=>{const p=b?Math.min(100,Math.round(d/b*100)):0;return `<p><b>${t}</b><span><i style="width:${p}%"></i></span><em>${n(d)} / ${n(b)} · ${p}%</em></p>`}).join('')}</div></div>`);
}
function csv(){
  const cell=v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return `"${v.replace(/"/g,'""')}"`};
  const text=[cols().map(c=>cell(c[1])),...visible().map(r=>cols().map(([k])=>cell(r[k])))].map(x=>x.join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv'}));a.download=tabs[ui.tab][0].replace(/\s+/g,'-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
const close=()=>{clearTimeout(timer);root.querySelector('.mw-ov')?.remove();if(back&&back.isConnected)back.focus()};
function setTab(i){ui={tab:i,only:true,f:{},sort:[i?'wip':'order',-1],panel:false};rows=data()}
function open(i){
  back=document.activeElement;setTab(i||0);
  root.insertAdjacentHTML('beforeend','<div class="mw-ov"></div>');
  const ov=root.querySelector('.mw-ov'),r=root.getBoundingClientRect();
  ov.style.top=Math.max(0,r.top)+'px';ov.style.left=Math.max(0,r.left)+'px';
  draw();ov.querySelector('.mw-x').focus();
}
root.addEventListener('click',e=>{
  if(!e.target.closest('.mw-ov'))return;
  if(e.target.classList.contains('mw-ov'))return close();
  const b=e.target.closest('[data-w]'),td=e.target.closest('td.n[data-id]');
  if(td){clearTimeout(timer);if(e.detail<2)timer=setTimeout(()=>detail(+td.dataset.id),260);return}
  if(!b)return;const a=b.dataset.w;
  if(a==='close')return close();
  if(a==='shut')return root.querySelector('.mw-detail').remove();
  if(a==='csv')return csv();
  if(a==='tab'){setTab(+b.dataset.i);draw();return root.querySelector('.mw nav .on').focus()}
  if(a==='sort'){const k=b.dataset.k;ui.sort=[k,ui.sort[0]===k?-ui.sort[1]:1]}
  if(a==='cols')ui.panel=!ui.panel;
  draw();root.querySelector(a==='cols'?'.mw-side':`.mw [data-w=sort][data-k="${b.dataset.k}"]`)?.focus();
});
root.addEventListener('dblclick',e=>{
  const td=e.target.closest('.mw td[data-id]');if(!td)return;clearTimeout(timer);
  const k=td.dataset.k,v=rows[+td.dataset.id][k];if(v==='')return;
  ui.f[k]=typeof v==='number'?'='+v:show(k,v);draw();
});
root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.mw td.n[data-id]'))detail(+e.target.dataset.id)});
root.addEventListener('input',e=>{if(e.target.matches('.mw-f')){ui.f[e.target.dataset.k]=e.target.value;refresh()}});
root.addEventListener('change',e=>{
  if(e.target.matches('.mw-only')){ui.only=e.target.checked;refresh()}
  if(e.target.matches('.mw-col')){const k=e.target.dataset.k;e.target.checked?hidden[ui.tab].delete(k):cols().length>1&&hidden[ui.tab].add(k);delete ui.f[k];draw();root.querySelector(`.mw-col[data-k="${k}"]`).focus()}
});
addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!root.querySelector('.mw-ov'))return;e.stopImmediatePropagation();
  if(root.querySelector('.mw-detail'))return root.querySelector('.mw-detail').remove();
  if(ui.panel){ui.panel=false;return draw()}
  close();
},true);
return {open};
};
