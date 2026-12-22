(function(){
const host=root_element.querySelector('#ieHost');
const TABS=[['mc','Motion Codes'],['smv','SMV Builder'],['bul','Bulletin Builder']];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n2=v=>(+v||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const n3=v=>(+v||0).toFixed(3);
const n0=v=>Math.round(+v||0).toLocaleString('en-IN');
const call=(method,args)=>frappe.call({method,args}).then(r=>r.message);
const list=(dt,fields,filters,order_by)=>call('frappe.client.get_list',{doctype:dt,fields,filters:filters||[],limit_page_length:0,order_by:order_by||'creation asc'});
const pj=s=>{try{return JSON.parse(s||'{}')||{}}catch(e){return{}}};
const canW=dt=>frappe.model.can_write?frappe.model.can_write(dt):true;
const TMU=0.0006,SEWF={SST:0.85,SCV:0.6,SSH:0.45};
let MC=[],MCM={},OPS=[];
let tab=(()=>{let t=null;try{t=new URLSearchParams(location.search).get('tab')||localStorage.getItem('fkie2')}catch(e){}return TABS.some(x=>x[0]===t)?t:'mc'})();
const tmuOf=(code,spi,rpm)=>{if(SEWF[code])return ((+spi||12)/2.54)/((+rpm||3500)*SEWF[code])/TMU;const m=MCM[code];return m?+m.tmu||0:0};
const isMach=code=>{const m=MCM[code];return m&&/^Machine/.test(m.unit||'')};
function calcOp(o){
  const j=pj(o.motions_json);const ms=j.m||[];const pf=j.pf!=null?+j.pf:0.15,ma=j.ma!=null?+j.ma:0.12,bd=j.bd!=null?+j.bd:0.05;
  let basic=0,allowed=0;const rows=ms.map(r=>{const t=tmuOf(r.c,o.spi,o.rpm);const tot=t*(+r.f||0);const al=isMach(r.c)?ma:pf;basic+=tot;allowed+=tot*(1+al);return {c:r.c,f:r.f,t,tot,al,ta:tot*(1+al)}});
  return {rows,pf,ma,bd,basicMin:basic*TMU,smv:allowed*TMU*(1+bd)};
}
const loadAll=()=>Promise.all([list('FKCL Motion Code',['name','code','category','description','bangla','unit','tmu','note','is_active']),list('FKCL SMV Op',['name','op_name','garment_part','item','machine','spi','rpm','motions_json','basic_min','allowance_pct','smv'])])
  .then(([m,o])=>{MC=m||[];MCM={};MC.forEach(x=>MCM[x.code]=x);OPS=o||[];
    OPS.forEach(o=>{const c=calcOp(o);if(!o.smv||Math.abs(o.smv-c.smv)>0.0005){o.smv=c.smv;o.basic_min=c.basicMin;if(canW('FKCL SMV Op'))call('frappe.client.set_value',{doctype:'FKCL SMV Op',name:o.name,fieldname:{smv:Math.round(c.smv*10000)/10000,basic_min:Math.round(c.basicMin*10000)/10000}}).catch(()=>0)}})});
function shell(){
  host.innerHTML='<div class="mr"><div class="tb">'+TABS.map(t=>'<button class="tbb'+(t[0]===tab?' on':'')+'" data-tab="'+t[0]+'">'+t[1]+'</button>').join('')+'<span class="mu" style="margin-left:auto;align-self:center">1 TMU = 0.0006 min</span></div><div id="ieBody"><div class="ld">Loading…</div></div></div>';
  const b=host.querySelector('#ieBody');R[tab](b);
}
function go(t){tab=t;try{localStorage.setItem('fkie2',t);history.replaceState(history.state,'',location.pathname+'?tab='+t)}catch(e){}shell()}
host.addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)go(b.dataset.tab)});
window.addEventListener('fkevt_fkie2',()=>{if(!host.isConnected||host.offsetParent===null)return;let t=null;try{t=localStorage.getItem('fkie2')}catch(e){}if(t&&t!==tab&&TABS.some(x=>x[0]===t))go(t)});
if(!window.fkIe2Nav){window.fkIe2Nav=1;document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href*="/fkcl-ie-tools"]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey)return;const u=new URL(a.href,location.origin);const t=u.searchParams.get('tab');if(!t)return;e.preventDefault();e.stopPropagation();try{localStorage.setItem('fkie2',t)}catch(x){}if(location.pathname===u.pathname)window.dispatchEvent(new Event('fkevt_fkie2'));else frappe.set_route(u.pathname.replace(/^\/desk\//,''))},true)}
const R={};
/* ---------- Motion codes ---------- */
R.mc=function(el){
  let q='',grp='';
  function draw(){
    const W=canW('FKCL Motion Code');const groups=[...new Set(MC.map(m=>m.category))];
    const show=MC.filter(m=>(!grp||m.category===grp)&&(!q||(m.code+' '+m.description+' '+(m.bangla||'')).toLowerCase().includes(q)));
    let h='<div class="hd2"><div><div class="h1">Motion Code Library</div><div class="sb">Factory-r nijer motion code. Prottek code-er ekta fixed TMU. Sewing code (SST, SCV, SSH) prati cm — TMU SPI ar machine rpm theke SMV Builder-e nije hisab hoy. Code ba TMU bodlano IE Manager-er kaj.</div></div>'+(W?'<button class="pb" data-a="new">+ New code</button>':'')+'</div>';
    h+='<div class="row" style="margin-bottom:10px"><input class="inp" data-q placeholder="Search code / motion / বাংলা" value="'+esc(q)+'" style="width:260px"><span class="seg"><button class="sg'+(!grp?' on':'')+'" data-g="">All</button>'+groups.map(g=>'<button class="sg'+(grp===g?' on':'')+'" data-g="'+esc(g)+'">'+esc(g)+'</button>').join('')+'</span></div>';
    h+='<div class="pn"><div class="tw"><table class="tt"><thead><tr><th>Code</th><th>Group</th><th>Motion</th><th>কাজ (বাংলা)</th><th>Type</th><th class="r">TMU</th><th class="r">Minutes</th><th>Note</th><th></th></tr></thead><tbody>'+
      show.map(m=>'<tr><td><b>'+esc(m.code)+'</b></td><td>'+esc(m.category)+'</td><td>'+esc(m.description)+'</td><td>'+esc(m.bangla||'')+'</td><td>'+pill(m.unit||'',m.unit==='Machine'?'b':/Machine/.test(m.unit||'')?'g':m.unit==='Body'?'x':'a')+'</td><td class="r">'+(SEWF[m.code]?'per cm':n2(m.tmu))+'</td><td class="r">'+(SEWF[m.code]?'—':(m.tmu*TMU).toFixed(4))+'</td><td class="mu">'+esc(m.note||'')+'</td><td class="ac">'+(W?'<button class="lb" data-a="edit" data-n="'+esc(m.name)+'">Edit</button>':'')+'</td></tr>').join('')+
      '</tbody></table></div><div class="mu" style="margin-top:6px">'+show.length+' code · First letter = group: G tola, P rakha, A melano, F bhaj, M machine control, S selai, T kata/dag, D sorie rakha, H ultano, K check, W shorir.</div></div>';
    el.innerHTML=h;
  }
  function form(m){
    const d=new frappe.ui.Dialog({title:m?'Edit '+m.code:'New motion code',fields:[
      {fieldname:'code',label:'Code',fieldtype:'Data',reqd:1,default:m&&m.code,read_only:m?1:0},
      {fieldname:'category',label:'Group',fieldtype:'Select',options:'Get\nPut\nAlign\nFold\nMachine\nSew\nTrim\nDispose\nHandle\nCheck\nBody',default:(m&&m.category)||'Get'},
      {fieldname:'unit',label:'Type',fieldtype:'Select',options:'Handling\nMachine control\nMachine\nBody',default:(m&&m.unit)||'Handling'},
      {fieldname:'tmu',label:'TMU',fieldtype:'Float',reqd:1,default:m&&m.tmu},
      {fieldtype:'Column Break'},
      {fieldname:'description',label:'Motion (English)',fieldtype:'Data',reqd:1,default:m&&m.description},
      {fieldname:'bangla',label:'কাজ (বাংলা)',fieldtype:'Data',default:m&&m.bangla},
      {fieldname:'note',label:'When to use / note',fieldtype:'Small Text',default:m&&m.note}],
      primary_action_label:'Save',primary_action(v){
        if(!m&&MCM[v.code]){frappe.msgprint('Ei code already ache.');return}
        if(m&&+v.tmu!==+m.tmu&&!confirm('TMU '+m.tmu+' → '+v.tmu+'. Ei code use kora shob operation-er SMV bodlabe. Thik?'))return;
        const p=m?call('frappe.client.set_value',{doctype:'FKCL Motion Code',name:m.name,fieldname:{category:v.category,unit:v.unit,tmu:v.tmu,description:v.description,bangla:v.bangla,note:v.note}}):call('frappe.client.insert',{doc:Object.assign({doctype:'FKCL Motion Code',is_active:1},v)});
        p.then(()=>{d.hide();loadAll().then(draw)});
      }});
    d.show();
  }
  el.oninput=e=>{if(e.target.matches('[data-q]')){q=e.target.value.toLowerCase();const pos=e.target.selectionStart;draw();const i=el.querySelector('[data-q]');i.focus();i.setSelectionRange(pos,pos)}};
  el.onclick=e=>{const g=e.target.closest('[data-g]');if(g){grp=g.dataset.g;draw();return}const a=e.target.closest('[data-a]');if(!a)return;if(a.dataset.a==='new')form(null);else form(MC.find(x=>x.name===a.dataset.n))};
  draw();
};
/* ---------- SMV builder ---------- */
R.smv=function(el){
  let sel=null,ed=null,q='',item='';
  const blank=()=>({name:null,op_name:'',garment_part:'',item:item||'',machine:'SNL',spi:12,rpm:3500,motions_json:JSON.stringify({m:[{c:'G1E',f:1},{c:'P1A',f:1},{c:'MPD',f:1},{c:'SST',f:30},{c:'MAT',f:1},{c:'DAS',f:1}],pf:0.15,ma:0.12,bd:0.05})});
  const pick=o=>{sel=o?o.name:null;ed=JSON.parse(JSON.stringify(o||blank()));ed.j=pj(ed.motions_json);ed.j.m=ed.j.m||[];};
  function cur(){return Object.assign({},ed,{motions_json:JSON.stringify(ed.j)})}
  function draw(){
    const W=canW('FKCL SMV Op');const items=[...new Set(OPS.map(o=>o.item).filter(Boolean))];
    const show=OPS.filter(o=>(!item||o.item===item)&&(!q||(o.op_name+' '+o.garment_part+' '+o.machine).toLowerCase().includes(q)));
    if(!ed)pick(show[0]||null);
    const c=calcOp(cur());
    let h='<div class="hd2"><div><div class="h1">SMV Builder</div><div class="sb">Video dekhe operation-ke motion-e bhag korun: code + koto bar (Freq). Selai-te Freq = seam length cm. SMV = Σ TMU × (1 + allowance) × 0.0006 × (1 + bundle).</div></div>'+(W?'<button class="pb s" data-a="new">+ New operation</button>':'')+'</div>';
    h+='<div class="two" style="grid-template-columns:minmax(260px,0.8fr) minmax(0,2fr)"><div class="pn"><div class="row" style="margin-bottom:8px"><select class="inp" data-item><option value="">All items</option>'+items.map(i=>'<option'+(i===item?' selected':'')+'>'+esc(i)+'</option>').join('')+'</select><input class="inp" data-q placeholder="Search" value="'+esc(q)+'" style="width:120px"></div>'+
      '<table class="tt"><tbody>'+show.map(o=>'<tr data-op="'+esc(o.name)+'" style="cursor:pointer" class="'+(o.name===sel?'sel':'')+'"><td><b>'+esc(o.op_name)+'</b><div class="mu">'+esc(o.garment_part||'')+' · '+esc(o.machine||'')+'</div></td><td class="r">'+n3(o.smv)+'</td></tr>').join('')+'</tbody></table><div class="mu" style="margin-top:6px">'+show.length+' operation</div></div>';
    const inp=(f,v,w,t)=>'<input class="inp" data-e="'+f+'" value="'+esc(v==null?'':v)+'" style="width:'+(w||120)+'px"'+(t?' type="'+t+'"':'')+(W?'':' disabled')+'>';
    h+='<div class="pn"><div class="pnh"><b>'+(ed.name?esc(ed.op_name):'New operation')+'</b><span class="row">'+(W?(ed.name?'<button class="pb s" data-a="copy">Save as new</button>':'')+'<button class="pb" data-a="save">Save</button>':'')+'</span></div>'+
      '<div class="row" style="margin-bottom:8px">Operation '+inp('op_name',ed.op_name,240)+' Part '+inp('garment_part',ed.garment_part,100)+' Item '+inp('item',ed.item,130)+' Machine '+inp('machine',ed.machine,90)+'</div>'+
      '<div class="row mu" style="margin-bottom:10px">SPI '+inp('spi',ed.spi,50)+' rpm '+inp('rpm',ed.rpm,70)+' · P&amp;F % '+inp('pf',Math.round(c.pf*100),45)+' Machine allow % '+inp('ma',Math.round(c.ma*100),45)+' Bundle % '+inp('bd',Math.round(c.bd*100),45)+'</div>'+
      '<datalist id="mcl">'+MC.map(m=>'<option value="'+esc(m.code)+'">'+esc(m.description)+'</option>').join('')+'</datalist>'+
      '<div class="tw"><table class="tt"><thead><tr><th>#</th><th>Code</th><th>Freq / cm</th><th>Motion</th><th>Type</th><th class="r">TMU each</th><th class="r">TMU total</th><th class="r">Allow.</th><th class="r">TMU + allow.</th><th></th></tr></thead><tbody>'+
      c.rows.map((r,i)=>{const m=MCM[r.c];return '<tr><td class="mu">'+(i+1)+'</td><td><input class="inp" list="mcl" data-mc="'+i+'" value="'+esc(r.c)+'" style="width:70px"'+(W?'':' disabled')+'></td><td><input class="inp n" data-mf="'+i+'" value="'+esc(r.f)+'" style="width:60px"'+(W?'':' disabled')+'></td><td>'+(m?esc(m.description)+'<div class="mu">'+esc(m.bangla||'')+'</div>':'<span style="color:#b42318">code nei</span>')+'</td><td class="mu">'+esc(m?m.unit:'')+'</td><td class="r">'+n2(r.t)+'</td><td class="r">'+n2(r.tot)+'</td><td class="r">'+Math.round(r.al*100)+'%</td><td class="r"><b>'+n2(r.ta)+'</b></td><td class="ac">'+(W?'<button class="lb x" data-del="'+i+'">✕</button>':'')+'</td></tr>'}).join('')+
      '</tbody></table></div>'+(W?'<button class="lb b" data-a="add" style="margin:8px 0 0">+ Add motion</button>':'')+
      '<div class="kg" style="margin-top:12px">'+card('Basic time',n3(c.basicMin)+' min','no allowance','')+card('SMV',n3(c.smv)+' min','with P&F, machine, bundle','b')+card('Target / hr at 100%',n0(60/(c.smv||1)),'60 ÷ SMV','')+card('Target / hr at 65%',n0(60/(c.smv||1)*0.65),'planned efficiency','')+'</div></div></div>';
    el.innerHTML=h;
  }
  function readHead(){el.querySelectorAll('[data-e]').forEach(i=>{const f=i.dataset.e,v=i.value;if(['pf','ma','bd'].includes(f))ed.j[f]=(+v||0)/100;else if(['spi','rpm'].includes(f))ed[f]=+v||0;else ed[f]=v})}
  function save(asNew){
    readHead();if(!ed.op_name){frappe.msgprint('Operation-er nam din.');return}
    const bad=ed.j.m.filter(r=>!MCM[r.c]);if(bad.length){frappe.msgprint('Ei code library-te nei: '+bad.map(r=>esc(r.c)).join(', '));return}
    const c=calcOp(cur());const v={op_name:ed.op_name,garment_part:ed.garment_part,item:ed.item,machine:ed.machine,spi:ed.spi,rpm:ed.rpm,motions_json:JSON.stringify(ed.j),basic_min:Math.round(c.basicMin*10000)/10000,allowance_pct:Math.round(c.pf*100),smv:Math.round(c.smv*10000)/10000};
    const p=ed.name&&!asNew?call('frappe.client.set_value',{doctype:'FKCL SMV Op',name:ed.name,fieldname:v}):call('frappe.client.insert',{doc:Object.assign({doctype:'FKCL SMV Op'},v)});
    p.then(r=>{frappe.show_alert({message:'Saved · SMV '+n3(c.smv),indicator:'green'});return loadAll().then(()=>{pick(OPS.find(o=>o.name===(r&&r.name)||o.name===ed.name));draw()})});
  }
  el.onchange=e=>{const t=e.target;
    if(t.matches('[data-item]')){item=t.value;ed=null;draw();return}
    if(t.dataset.mc!=null){readHead();ed.j.m[+t.dataset.mc].c=t.value.trim().toUpperCase();draw();return}
    if(t.dataset.mf!=null){readHead();ed.j.m[+t.dataset.mf].f=+t.value||0;draw();return}
    if(t.dataset.e){readHead();draw()}};
  el.oninput=e=>{if(e.target.matches('[data-q]')){q=e.target.value.toLowerCase();const pos=e.target.selectionStart;draw();const i=el.querySelector('[data-q]');i.focus();i.setSelectionRange(pos,pos)}};
  el.onclick=e=>{
    const r=e.target.closest('tr[data-op]');if(r){pick(OPS.find(o=>o.name===r.dataset.op));draw();return}
    const dl=e.target.closest('[data-del]');if(dl){readHead();ed.j.m.splice(+dl.dataset.del,1);draw();return}
    const a=e.target.closest('[data-a]');if(!a)return;
    if(a.dataset.a==='add'){readHead();ed.j.m.push({c:'G1E',f:1});draw()}
    else if(a.dataset.a==='new'){pick(null);draw()}
    else if(a.dataset.a==='save')save(false);
    else if(a.dataset.a==='copy')save(true);
  };
  draw();
};
/* ---------- Bulletin ---------- */
R.bul=function(el){
  const KEY='fkie2_bul';
  let B=(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}})()||{buyer:'',style:'',item:'',qty:0,line:'',hrs:10,eff:65,tday:1200,ops:[]};
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(B))}catch(e){}};
  function rows(){
    const hrs=+B.hrs||10,eff=(+B.eff||65)/100,th=(+B.tday||0)/hrs;
    return B.ops.map((id,i)=>{const o=OPS.find(x=>x.name===id);if(!o)return null;const s=+o.smv||calcOp(o).smv;const need=s*th/(60*eff);const give=Math.max(0.5,Math.ceil(need*2)/2);const cap=give*60/s*eff;
      return {i,o,s,t100:60/s,need,give,cap,diff:cap-th}}).filter(Boolean);
  }
  function draw(){
    const items=[...new Set(OPS.map(o=>o.item).filter(Boolean))];const rs=rows();const hrs=+B.hrs||10,eff=(+B.eff||65)/100,th=(+B.tday||0)/hrs;
    const smv=rs.reduce((a,r)=>a+r.s,0),mp=rs.reduce((a,r)=>a+r.give,0),need=rs.reduce((a,r)=>a+r.need,0);
    const bott=rs.length?rs.reduce((a,r)=>r.cap<a.cap?r:a):null;const lineEff=mp&&smv?th*smv/(mp*60)*100:0;
    const inp=(f,v,w)=>'<input class="inp" data-b="'+f+'" value="'+esc(v==null?'':v)+'" style="width:'+(w||110)+'px">';
    let h='<div class="hd2"><div><div class="h1">Bulletin Builder</div><div class="sb">SMV library theke operation bechhe bulletin banan. SMV, manpower, capacity ar bottleneck nije hisab hoy. "Save to Operation Bulletin" dile production-er Operation Bulletin page-e chole jabe.</div></div><span class="row"><button class="pb s" data-a="print">Print</button><button class="pb s" data-a="clear">Clear</button>'+(canW('FKCL OB')?'<button class="pb" data-a="saveob">Save to Operation Bulletin</button>':'')+'</span></div>';
    h+='<div class="pn"><div class="row">Buyer '+inp('buyer',B.buyer,150)+' Style '+inp('style',B.style,120)+' Item '+inp('item',B.item,130)+' Order qty '+inp('qty',B.qty,80)+' Line '+inp('line',B.line,90)+'</div><div class="row" style="margin-top:8px">Working hrs/day '+inp('hrs',B.hrs,50)+' Planned eff % '+inp('eff',B.eff,50)+' Target/day '+inp('tday',B.tday,70)+' <span class="mu">→ target/hr '+n0(th)+'</span></div></div>';
    h+='<div class="kg">'+card('Garment SMV',n3(smv),rs.length+' operation','b')+card('Total manpower',mp.toFixed(1),'needed '+need.toFixed(2)+' (steps of 0.5)','')+card('Capacity / hr at 100%',n0(mp&&smv?Math.floor(mp*60/smv):0),'MP × 60 ÷ SMV','')+card('Line eff at target',n2(lineEff)+'%','target × SMV ÷ (MP × 60)',lineEff<eff*100-5?'a':'g')+card('Bottleneck',bott?esc(bott.o.op_name):'—',bott?'capacity '+n0(bott.cap)+'/hr':'', bott&&bott.diff<0?'r':'')+card('Days to finish',B.qty&&B.tday?Math.ceil(B.qty/B.tday):'—','order ÷ target/day','')+'</div>';
    h+='<div class="two" style="grid-template-columns:minmax(0,2.2fr) minmax(260px,1fr)"><div class="pn"><div class="tw"><table class="tt"><thead><tr><th>Op</th><th>Section</th><th>Operation</th><th>Machine</th><th class="r">SMV</th><th class="r">Tgt/hr 100%</th><th class="r">MP need</th><th class="r">MP given</th><th class="r">Cap/hr</th><th class="r">+/- tgt</th><th></th></tr></thead><tbody>'+
      (rs.length?rs.map((r,k)=>'<tr class="'+(bott&&r===bott?'sel':'')+'"><td>'+(k+1)+'</td><td>'+esc(r.o.garment_part||'')+'</td><td><b>'+esc(r.o.op_name)+'</b></td><td>'+esc(r.o.machine||'')+'</td><td class="r">'+n3(r.s)+'</td><td class="r">'+n0(r.t100)+'</td><td class="r">'+r.need.toFixed(2)+'</td><td class="r"><b>'+r.give.toFixed(1)+'</b></td><td class="r">'+n0(r.cap)+'</td><td class="r" style="color:'+(r.diff<0?'#b42318':'#147a3d')+'">'+(r.diff>=0?'+':'')+n0(r.diff)+'</td><td class="ac"><button class="lb" data-up="'+r.i+'">↑</button><button class="lb" data-dn="'+r.i+'">↓</button><button class="lb x" data-rm="'+r.i+'">✕</button></td></tr>').join(''):'<tr><td colspan="11"><div class="em">Dan pash theke operation jog korun.</div></td></tr>')+
      '</tbody><tfoot><tr><td colspan="4"><b>Total</b></td><td class="r"><b>'+n3(smv)+'</b></td><td></td><td class="r">'+need.toFixed(2)+'</td><td class="r"><b>'+mp.toFixed(1)+'</b></td><td colspan="3"></td></tr></tfoot></table></div>';
    const msum={};rs.forEach(r=>{const k=r.o.machine||'—';msum[k]=(msum[k]||0)+r.give});
    h+='<div style="margin-top:10px"><b>Machine summary</b><table class="tt" style="max-width:420px"><thead><tr><th>Machine</th><th class="r">Operators</th><th class="r">Machines</th></tr></thead><tbody>'+Object.entries(msum).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td class="r">'+v.toFixed(1)+'</td><td class="r">'+(/helper/i.test(k)?'no machine':Math.ceil(v))+'</td></tr>').join('')+'</tbody></table></div></div>';
    const lib=OPS.filter(o=>!B.item||o.item===B.item||!items.includes(B.item));
    h+='<div class="pn"><div class="pnh"><b>SMV library</b><select class="inp" data-lib><option value="">All items</option>'+items.map(i=>'<option'+(i===B.item?' selected':'')+'>'+esc(i)+'</option>').join('')+'</select></div>'+(B.item&&items.includes(B.item)?'<button class="lb b" data-a="addall" style="margin:0 0 8px">+ Add all '+esc(B.item)+' ops</button>':'')+
      '<table class="tt"><tbody>'+lib.map(o=>'<tr><td>'+esc(o.op_name)+'<div class="mu">'+esc(o.garment_part||'')+' · '+esc(o.machine||'')+' · '+n3(o.smv)+'</div></td><td class="ac"><button class="lb b" data-add="'+esc(o.name)+'">+ Add</button></td></tr>').join('')+'</tbody></table></div></div>';
    el.innerHTML=h;
  }
  el.onchange=e=>{const t=e.target;if(t.dataset.b){const f=t.dataset.b;B[f]=['qty','hrs','eff','tday'].includes(f)?(+t.value||0):t.value;keep();draw()}
    if(t.matches('[data-lib]')){B.item=t.value;keep();draw()}};
  el.onclick=e=>{const t=e.target;let x;
    if((x=t.closest('[data-add]'))){B.ops.push(x.dataset.add);keep();draw();return}
    if((x=t.closest('[data-rm]'))){B.ops.splice(+x.dataset.rm,1);keep();draw();return}
    if((x=t.closest('[data-up]'))){const i=+x.dataset.up;if(i>0){[B.ops[i-1],B.ops[i]]=[B.ops[i],B.ops[i-1]];keep();draw()}return}
    if((x=t.closest('[data-dn]'))){const i=+x.dataset.dn;if(i<B.ops.length-1){[B.ops[i+1],B.ops[i]]=[B.ops[i],B.ops[i+1]];keep();draw()}return}
    const a=t.closest('[data-a]');if(!a)return;
    if(a.dataset.a==='addall'){OPS.filter(o=>o.item===B.item).forEach(o=>B.ops.push(o.name));keep();draw()}
    else if(a.dataset.a==='clear'){frappe.confirm('Bulletin khali korben? (Library-r operation thakbe)',()=>{B.ops=[];keep();draw()})}
    else if(a.dataset.a==='print'){const w=window.open('','_blank');if(!w)return;const tbl=el.querySelector('.tt').outerHTML;
      w.document.write('<html><head><title>Operation Bulletin '+esc(B.style)+'</title><style>body{font-family:Arial,sans-serif;font-size:11px;margin:16px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:3px 5px}.r{text-align:right}.ac,.ac *{display:none}.mu{color:#666}h2{margin:0 0 4px}@page{size:A4 portrait;margin:8mm}</style></head><body><h2>Operation Bulletin — '+esc(B.style)+' · '+esc(B.item)+'</h2><div>Buyer '+esc(B.buyer)+' · Order '+n0(B.qty)+' · Line '+esc(B.line)+' · Target/day '+n0(B.tday)+' · '+B.hrs+' hrs · Eff '+B.eff+'%</div><br>'+tbl+'</body></html>');w.document.close();setTimeout(()=>w.print(),300)}
    else if(a.dataset.a==='saveob'){const rs=rows();if(!rs.length){frappe.msgprint('Bulletin-e operation nei.');return}if(!B.style){frappe.msgprint('Style din.');return}
      const doc={doctype:'FKCL OB',buyer:B.buyer,style_no:B.style,item:B.item,order_qty:+B.qty||0,line_text:B.line,prepare_date:frappe.datetime.get_today(),target_pct:+B.eff||65,plan_target:Math.round((+B.tday||0)/(+B.hrs||10)),notes:'From Bulletin Builder (motion-code SMV)',
        processes:rs.map((r,k)=>({proc_no:String(k+1),section:(r.o.garment_part||'').toUpperCase(),operation:r.o.op_name,machine:r.o.machine,smv:Math.round(r.s*1000)/1000,man_manual:r.give,seam_cm:pj(r.o.motions_json).m?pj(r.o.motions_json).m.filter(m=>SEWF[m.c]).reduce((a,m)=>a+(+m.f||0),0):0}))};
      frappe.confirm('Operation Bulletin-e notun bulletin toiri hobe: '+esc(B.style)+', '+rs.length+' operation. Thik?',()=>call('frappe.client.insert',{doc}).then(r=>frappe.msgprint({title:'Saved',indicator:'green',message:'Operation Bulletin toiri hoyeche. <a href="'+esc(r.url)+'"><b>Open it →</b></a>'})))}
  };
  draw();
};
const pill=(t,k)=>'<span class="pl '+k+'">'+esc(t)+'</span>';
const card=(l,v,s,k)=>'<div class="kc"><span class="kl">'+esc(l)+'</span><span class="kv '+(k||'')+'">'+v+'</span><span class="ks">'+esc(s||'')+'</span></div>';
loadAll().then(shell).catch(()=>{host.innerHTML='<div class="em">IE data pora jacche na (permission?).</div>'});
})();
