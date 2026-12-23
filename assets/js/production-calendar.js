/* Production Calendar + Add Holiday: logic only */
window.ProductionCalendar=function(app){
'use strict';
const {root,DATA,esc,iso,idx}=app,DAY=864e5,TYPES=['Working Day','Weekend','Holiday'];
let from=0,to=90,line='',draft={},adding=false,sure=false;
const saved=()=>app.state().cal;
const key=(l,d)=>l?l+'|'+d:d;
const utc=d=>new Date(Date.parse(d));
const fmt=(d,o)=>utc(d).toLocaleDateString('en-GB',Object.assign({timeZone:'UTC'},o));
const base=d=>utc(d).getUTCDay()===DATA.weekend?{s:'Weekend',h:0,r:fmt(d,{weekday:'long'})+' weekend'}:{s:'Working Day',h:DATA.hours,r:''};
const get=(l,d)=>saved()[key(l,d)]||saved()[d]||base(d);
const shown=d=>draft[key(line,d)]||get(line,d);
const count=()=>Object.keys(draft).length;
const clamp=v=>Math.min(24,Math.max(0,+v||0));
const options=sel=>'<option value="">All Lines</option>'+app.lines.map(l=>`<option ${l===sel?'selected':''}>${l}</option>`).join('');
const btn=(a,t,c='',x='')=>`<button type="button" data-c="${a}" class="${c}" ${x}>${t}</button>`;

function row(d){
  const v=shown(d),work=v.s==='Working Day',changed=!!draft[key(line,d)];
  return `<tr class="${v.s==='Weekend'?'wk':v.s==='Holiday'?'hd':''}" data-d="${d}">
  <td class="c-date">${fmt(d,{day:'numeric',month:'short',year:'2-digit'}).replace(/ /g,'-')}</td><td class="c-day">${fmt(d,{weekday:'short'})}</td>
  <td class="c-st"><select data-k="s" aria-label="Day status">${TYPES.map(t=>`<option ${t===v.s?'selected':''}>${t}</option>`).join('')}</select></td>
  <td class="c-hr">${work?`<input data-k="h" type="number" min="0" max="24" step="0.5" value="${v.h}" aria-label="Working hour">`:'<span>—</span>'}</td>
  <td class="c-note"><input data-k="r" value="${esc(v.r)}" placeholder="Optional note" aria-label="Reason or holiday name"></td>
  <td class="c-ch">${changed?'<b>● Changed</b>':''}</td></tr>`;
}
function days(){
  const n=Math.min(Math.max(to-from+1,0),366);
  return Array.from({length:n},(_,i)=>iso(from+i));
}
function view(){
  requestAnimationFrame(place);
  return `<div class="pc-ov"><div class="pc" role="dialog" aria-modal="true" aria-labelledby="pc-title">
  <div class="pc-h"><span class="pc-ic">🗓️</span><div class="pc-t"><h2 id="pc-title">Production Calendar</h2><p>Working days, Friday weekend, holidays and working hours. Saving re-plans the bars in this period.</p>
  <div class="pc-f"><label>From <input type="date" data-f="from" value="${iso(from)}"></label><label>To <input type="date" data-f="to" value="${iso(to)}"></label>
  <select data-f="line" aria-label="Line">${options(line)}</select>${btn('gen','↻ Generate')}
  <span class="pc-bulk">Bulk Set Hours: <input type="number" id="pc-bulk" min="0" max="24" step="0.5" value="${DATA.hours}">${btn('bulk','Set','go')}</span></div></div>${btn('close','✕','x','aria-label="Close"')}</div>
  <div class="pc-body"><table><thead><tr><th>Cal date</th><th>Day</th><th>Day status</th><th>Working hour</th><th>Reason / holiday name</th><th>Changed</th></tr></thead><tbody>${days().map(row).join('')||'<tr><td colspan="6">"To" must be on or after "From".</td></tr>'}</tbody></table></div>
  <div class="pc-ft">${btn('add','+ Add Holiday','hol')}<span class="pc-key wk">Weekend (${fmt('2026-12-25',{weekday:'long'})})</span><span class="pc-key hd">Holiday</span><span class="pc-sp"></span>${btn('close',sure?`Discard ${count()} change(s)?`:'Close','cl')}${btn('save','💾 Save & Apply','save')}</div></div>
  ${adding?`<div class="pc-add" role="dialog" aria-label="Add Holiday"><header><b>+ Add Holiday</b>${btn('cancel','✕','x','aria-label="Cancel"')}</header>
  <label>Date<input type="date" id="pc-hd" value="${iso(1)}"></label><label>Holiday name<input id="pc-hn" maxlength="60" placeholder="e.g. Eid-ul-Adha"></label><label>Applies to<select id="pc-hl">${options(line)}</select></label>
  <div>${btn('cancel','Cancel')}${btn('addok','Add Holiday','save')}</div></div>`:''}</div>`;
}
function place(){                                   // keep header and sidebar visible
  const ov=root.querySelector('.pc-ov'),r=root.getBoundingClientRect();
  if(ov){ov.style.top=Math.max(0,r.top)+'px';ov.style.left=Math.max(0,r.left)+'px'}
}
function redraw(){
  const box=root.querySelector('.pc-body'),y=box?box.scrollTop:0;
  app.render();
  const now=root.querySelector('.pc-body');if(now)now.scrollTop=y;
}
function set(d,patch){
  const next={...shown(d),...patch},old=get(line,d);
  if(next.s===old.s&&next.h===old.h&&next.r===old.r)delete draft[key(line,d)];
  else draft[key(line,d)]=next;
  sure=false;
}
/* Keep every bar's work (hours) the same under the new calendar, then remove overlaps */
function apply(changes){
  app.snap();
  const plans=app.state().plans;
  const hours=(l,i)=>get(l,iso(i)).h;
  const work=plans.map(p=>{let w=0;for(let i=p.s;i<p.s+p.d;i++)w+=hours(p.line,i);return w});
  Object.assign(saved(),changes);
  plans.forEach((p,n)=>{if(!work[n])return;let w=0,d=0;while(w<work[n]&&d<1000)w+=hours(p.line,p.s+d++);p.d=d});
  const end={};
  [...plans].sort((a,b)=>a.s-b.s).forEach(p=>{if(p.s<(end[p.line]??p.s))p.s=end[p.line];end[p.line]=p.s+p.d});
  app.save();
}
function close(){
  if(adding){adding=false;return redraw()}
  if(count()&&!sure){sure=true;return redraw()}
  draft={};sure=false;app.close();
}
const acts={
  close,cancel:()=>{adding=false;redraw()},
  gen:()=>redraw(),
  bulk:()=>{const h=clamp(root.querySelector('#pc-bulk').value);days().forEach(d=>{if(shown(d).s==='Working Day')set(d,{h})});redraw()},
  add:()=>{adding=true;redraw();root.querySelector('#pc-hn').focus()},
  addok:()=>{
    const d=root.querySelector('#pc-hd').value,l=root.querySelector('#pc-hl').value,name=root.querySelector('#pc-hn');
    if(!d||!name.value.trim()){name.setAttribute('aria-invalid','true');name.focus();return}
    delete draft[key(l,d)];apply({[key(l,d)]:{s:'Holiday',h:0,r:name.value.trim()}});adding=false;redraw();
  },
  save:()=>{if(count())apply(draft);draft={};sure=false;app.close()}
};
root.addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b)acts[b.dataset.c]()});
root.addEventListener('change',e=>{
  const t=e.target;if(!t.closest('.pc'))return;
  if(t.dataset.f){
    if(t.dataset.f==='line'){line=t.value;draft={}}
    else if(t.value){t.dataset.f==='from'?from=idx(t.value):to=idx(t.value)}
    return redraw();
  }
  const tr=t.closest('tr[data-d]');if(!tr)return;
  const d=tr.dataset.d,k=t.dataset.k,v=shown(d);
  if(k==='s')set(d,{s:t.value,h:t.value==='Working Day'?DATA.hours:0,r:t.value===v.s?v.r:t.value===base(d).s?base(d).r:''});
  else set(d,{[k]:k==='h'?clamp(t.value):t.value.trim()});
  tr.outerHTML=row(d);
  root.querySelector('.pc-ft .cl').textContent='Close';
});
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&root.querySelector('.pc-ov')&&!e.target.matches('input[type=date]')){e.stopImmediatePropagation();close()}
},true);
addEventListener('resize',place);
return {
  view,
  lineOff:(l,D,W)=>D.map((d,i)=>saved()[key(l,iso(d))]&&!saved()[key(l,iso(d))].h?`<i class="pb-off" style="left:${i*W}px"></i>`:'').join('')
};
};
