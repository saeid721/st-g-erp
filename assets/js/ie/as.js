(function(){
const host=root_element.querySelector('#asHost');
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n0=v=>Math.round(+v||0).toLocaleString('en-IN');
const call=(method,args)=>frappe.call({method,args}).then(r=>r.message);
const list=(dt,fields,filters,order_by)=>call('frappe.client.get_list',{doctype:dt,fields,filters:filters||[],limit_page_length:0,order_by:order_by||'creation asc'});
const fd=d=>d?frappe.datetime.str_to_user(d):'—';
const pill=(t,k)=>'<span class="pl '+k+'">'+esc(t)+'</span>';
const card=(l,v,s,k)=>'<div class="kc"><span class="kl">'+esc(l)+'</span><span class="kv '+(k||'')+'">'+v+'</span><span class="ks">'+esc(s||'')+'</span></div>';
const canW=dt=>frappe.model.can_write?frappe.model.can_write(dt):true;
const STK={Running:'g',Idle:'x',Breakdown:'r',Repair:'a','Sold / Scrapped':'x'};
const LTK={Maintenance:'b','Breakdown repair':'r','Parts change':'a',Transfer:'x',Service:'g'};
let M=[],L=[],MCALL=[],sel=null,q='',st='',typ='';
const load=()=>Promise.all([list('FKCL Machine',['name','asset_no','machine_type','brand','model','serial_no','purchase_date','purchase_cost','supplier','location','status','remarks']),
  list('FKCL Machine Log',['name','machine','date','log_type','parts','qty','cost','done_by','downtime_min','from_location','to_location','note'],[],'date desc'),
  list('FKCL Mechanic Call',['name','date','line','machine','machine_no','problem','status','downtime_min','fixed_by'],[['machine_no','is','set']],'date desc').catch(()=>[])])
  .then(([m,l,c])=>{M=m||[];L=l||[];MCALL=c||[];draw()}).catch(()=>{host.innerHTML='<div class="em">Machine data pora jacche na (permission?).</div>'});
const yr=new Date().getFullYear()+'';
function stats(a){const ls=L.filter(x=>x.machine===a.name);return {ls,n:ls.filter(x=>x.log_type!=='Transfer').length,spent:ls.reduce((s,x)=>s+(+x.cost||0),0),last:ls[0],calls:MCALL.filter(c=>c.machine_no===a.asset_no)}}
function draw(){
  const W=canW('FKCL Machine'),WL=canW('FKCL Machine Log');const types=[...new Set(M.map(m=>m.machine_type).filter(Boolean))].sort();
  const show=M.filter(m=>(!st||m.status===st)&&(!typ||m.machine_type===typ)&&(!q||(m.asset_no+' '+(m.machine_type||'')+' '+(m.brand||'')+' '+(m.model||'')+' '+(m.serial_no||'')+' '+(m.location||'')).toLowerCase().includes(q)));
  const val=M.reduce((s,m)=>s+(+m.purchase_cost||0),0),spY=L.filter(x=>(x.date||'').startsWith(yr)).reduce((s,x)=>s+(+x.cost||0),0);
  let h='<div class="mr"><div class="hd2"><div><div class="h1">Fixed Asset · Machine Register</div><div class="sb">Prottek machine-er nijer asset number. Koto dame kena, kobe, kothay ache, koto bar maintenance, ki parts kena hoyeche — shob history ek jaygay.</div></div><span class="row">'+(W?'<button class="pb s" data-a="bulk">Bulk add (Excel paste)</button><button class="pb" data-a="new">+ New machine</button>':'')+'</span></div>';
  h+='<div class="kg">'+card('Machines',n0(M.length),types.length+' type','')+card('Running',n0(M.filter(m=>m.status==='Running').length),'','g')+card('Breakdown / repair',n0(M.filter(m=>m.status==='Breakdown'||m.status==='Repair').length),'',M.some(m=>m.status==='Breakdown')?'r':'')+card('Purchase value','৳'+n0(val),'total cost','')+card('Spent '+yr,'৳'+n0(spY),'maintenance + parts','a')+'</div>';
  h+='<div class="row" style="margin-bottom:10px"><input class="inp" data-q placeholder="Search asset no / type / brand / serial / line" value="'+esc(q)+'" style="width:300px"><select class="inp" data-typ><option value="">All types</option>'+types.map(t=>'<option'+(t===typ?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select><span class="seg">'+['','Running','Idle','Breakdown','Repair','Sold / Scrapped'].map(s=>'<button class="sg'+(st===s?' on':'')+'" data-st="'+esc(s)+'">'+(s||'All')+'</button>').join('')+'</span></div>';
  h+='<div class="two"><div class="pn">';
  if(!M.length)h+='<div class="em">Register khali. <b>+ New machine</b> ba <b>Bulk add</b> diye machine tulun (Excel theke copy-paste kora jay).</div>';
  else h+='<div class="tw"><table class="tt"><thead><tr><th>Asset no</th><th>Type</th><th>Brand / model</th><th>Location</th><th>Status</th><th>Bought</th><th class="r">Cost ৳</th><th class="r">Service</th><th class="r">Spent ৳</th></tr></thead><tbody>'+
    show.map(m=>{const s=stats(m);return '<tr data-m="'+esc(m.name)+'" style="cursor:pointer" class="'+(m.name===sel?'sel':'')+'"><td><b>'+esc(m.asset_no)+'</b></td><td>'+esc(m.machine_type||'')+'</td><td>'+esc([m.brand,m.model].filter(Boolean).join(' · '))+'</td><td>'+esc(m.location||'')+'</td><td>'+pill(m.status||'',STK[m.status]||'x')+'</td><td>'+fd(m.purchase_date)+'</td><td class="r">'+n0(m.purchase_cost)+'</td><td class="r">'+s.n+'</td><td class="r">'+n0(s.spent)+'</td></tr>'}).join('')+'</tbody></table></div><div class="mu" style="margin-top:6px">'+show.length+' / '+M.length+' machine</div>';
  h+='</div><div class="pn">';
  const a=M.find(m=>m.name===sel);
  if(!a)h+='<div class="em">Bam pash theke machine bechhe nin — tar puro history ekhane dekhabe.</div>';
  else{const s=stats(a);const age=a.purchase_date?((new Date()-new Date(a.purchase_date))/31557600000).toFixed(1)+' yr':'—';
    h+='<div class="pnh"><div><div class="h1" style="font-size:16px">'+esc(a.asset_no)+' '+pill(a.status||'',STK[a.status]||'x')+'</div><div class="mu">'+esc([a.machine_type,a.brand,a.model].filter(Boolean).join(' · '))+(a.serial_no?' · SN '+esc(a.serial_no):'')+'</div></div><span class="row">'+(W?'<button class="lb" data-a="edit">Edit</button>':'')+(WL?'<button class="lb b" data-a="log">+ Add history</button>':'')+'</span></div>';
    h+='<div class="kg" style="grid-template-columns:repeat(2,1fr)">'+card('Bought',fd(a.purchase_date),'age '+age+(a.supplier?' · '+a.supplier:''),'')+card('Purchase cost','৳'+n0(a.purchase_cost),'','')+card('Maintenance / repair',s.n+' bar',s.calls.length?s.calls.length+' mechanic call':'', '')+card('Spent on it','৳'+n0(s.spent),a.purchase_cost?Math.round(s.spent/a.purchase_cost*100)+'% of cost':'',s.spent>(+a.purchase_cost||1e12)*0.5?'r':'a')+'</div>';
    const ev=s.ls.map(x=>({d:x.date,k:x.log_type,t:(x.parts?x.parts+(x.qty?' × '+x.qty:''):'')+(x.log_type==='Transfer'?(x.from_location||'?')+' → '+(x.to_location||'?'):''),n:x.note,c:x.cost,by:x.done_by,dt:x.downtime_min}))
      .concat(s.calls.map(c=>({d:c.date,k:'Mechanic call',t:(c.problem||'')+(c.line?' · '+c.line:''),n:c.status,c:0,by:c.fixed_by,dt:c.downtime_min})))
      .concat(a.purchase_date?[{d:a.purchase_date,k:'Purchased',t:a.supplier||'',c:a.purchase_cost}]:[]).sort((x,y)=>(y.d||'').localeCompare(x.d||''));
    h+='<b>History</b><table class="tt"><tbody>'+(ev.length?ev.map(e=>'<tr><td style="white-space:nowrap">'+fd(e.d)+'</td><td>'+pill(e.k,LTK[e.k]||(e.k==='Purchased'?'g':'x'))+'</td><td>'+esc(e.t||'')+(e.n?'<div class="mu">'+esc(e.n)+'</div>':'')+(e.by?'<div class="mu">by '+esc(e.by)+'</div>':'')+'</td><td class="r">'+(e.c?'৳'+n0(e.c):'')+(e.dt?'<div class="mu">'+n0(e.dt)+' min down</div>':'')+'</td></tr>').join(''):'<tr><td class="mu">Kono history nei.</td></tr>')+'</tbody></table>';
  }
  el().innerHTML=h+'</div></div></div>';
}
const el=()=>host;
function form(a){
  const d=new frappe.ui.Dialog({title:a?'Edit '+a.asset_no:'New machine',fields:[
    {fieldname:'asset_no',label:'Asset no (unique)',fieldtype:'Data',reqd:1,default:a&&a.asset_no,read_only:a?1:0,description:'Jemon FKCL-SNL-0001 — machine-e sticker/QR lagan'},
    {fieldname:'machine_type',label:'Machine type',fieldtype:'Data',default:a&&a.machine_type,description:'SNL, OL 5T, FL, Bartack, Buttonhole…'},
    {fieldname:'brand',label:'Brand',fieldtype:'Data',default:a&&a.brand},{fieldname:'model',label:'Model',fieldtype:'Data',default:a&&a.model},{fieldname:'serial_no',label:'Serial no',fieldtype:'Data',default:a&&a.serial_no},
    {fieldtype:'Column Break'},
    {fieldname:'purchase_date',label:'Purchase date',fieldtype:'Date',default:a&&a.purchase_date},{fieldname:'purchase_cost',label:'Purchase cost (৳)',fieldtype:'Float',default:a&&a.purchase_cost},{fieldname:'supplier',label:'Supplier',fieldtype:'Data',default:a&&a.supplier},
    {fieldname:'location',label:'Location (floor / line)',fieldtype:'Data',default:a&&a.location},{fieldname:'status',label:'Status',fieldtype:'Select',options:'Running\nIdle\nBreakdown\nRepair\nSold / Scrapped',default:(a&&a.status)||'Running'},
    {fieldtype:'Section Break'},{fieldname:'remarks',label:'Remarks',fieldtype:'Small Text',default:a&&a.remarks}],
    primary_action_label:'Save',primary_action(v){
      if(a&&v.location!==a.location&&a.location){/* record a transfer automatically */}
      const p=a?call('frappe.client.set_value',{doctype:'FKCL Machine',name:a.name,fieldname:v}):call('frappe.client.insert',{doc:Object.assign({doctype:'FKCL Machine'},v)});
      p.then(r=>{const tr=a&&a.location&&v.location!==a.location?call('frappe.client.insert',{doc:{doctype:'FKCL Machine Log',machine:a.name,date:frappe.datetime.get_today(),log_type:'Transfer',from_location:a.location,to_location:v.location,done_by:frappe.session.user_fullname}}):null;
        return Promise.resolve(tr).then(()=>{d.hide();sel=a?a.name:r.name;load()})});
    }});
  d.show();
}
function logForm(a){
  const d=new frappe.ui.Dialog({title:'Add history · '+a.asset_no,fields:[
    {fieldname:'log_type',label:'Type',fieldtype:'Select',reqd:1,options:'Maintenance\nBreakdown repair\nParts change\nService\nTransfer',default:'Maintenance'},
    {fieldname:'date',label:'Date',fieldtype:'Date',reqd:1,default:frappe.datetime.get_today()},
    {fieldname:'parts',label:'Parts (ki kena / bodlano hoyeche)',fieldtype:'Data'},{fieldname:'qty',label:'Qty',fieldtype:'Float'},
    {fieldname:'cost',label:'Cost (৳)',fieldtype:'Float'},
    {fieldtype:'Column Break'},
    {fieldname:'done_by',label:'Done by (mechanic)',fieldtype:'Data'},{fieldname:'downtime_min',label:'Downtime (min)',fieldtype:'Float'},
    {fieldname:'to_location',label:'New location (Transfer hole)',fieldtype:'Data'},
    {fieldname:'set_status',label:'Machine status ekhon',fieldtype:'Select',options:'\nRunning\nIdle\nBreakdown\nRepair\nSold / Scrapped',default:''},
    {fieldtype:'Section Break'},{fieldname:'note',label:'Note',fieldtype:'Small Text'}],
    primary_action_label:'Save',primary_action(v){
      const doc={doctype:'FKCL Machine Log',machine:a.name,date:v.date,log_type:v.log_type,parts:v.parts,qty:v.qty,cost:v.cost,done_by:v.done_by,downtime_min:v.downtime_min,note:v.note};
      const upd={};if(v.log_type==='Transfer'&&v.to_location){doc.from_location=a.location;doc.to_location=v.to_location;upd.location=v.to_location}if(v.set_status)upd.status=v.set_status;
      call('frappe.client.insert',{doc}).then(()=>Object.keys(upd).length?call('frappe.client.set_value',{doctype:'FKCL Machine',name:a.name,fieldname:upd}):null).then(()=>{d.hide();frappe.show_alert({message:'History saved',indicator:'green'});load()});
    }});
  d.show();
}
function bulk(){
  const d=new frappe.ui.Dialog({title:'Bulk add machines',size:'large',fields:[
    {fieldtype:'HTML',options:'<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">Excel theke column ei order-e copy kore paste korun (header chhara):<br><b>Asset no · Type · Brand · Model · Serial no · Location · Purchase date (YYYY-MM-DD) · Cost ৳ · Supplier</b><br>Je asset no already ache seta skip hobe — kono machine overwrite hobe na.</div>'},
    {fieldname:'txt',label:'Paste here',fieldtype:'Long Text'}],
    primary_action_label:'Preview & add',primary_action(v){
      const have=new Set(M.map(m=>m.asset_no.toLowerCase()));const rows=(v.txt||'').split(/\r?\n/).map(l=>l.split('\t')).filter(r=>r[0]&&r[0].trim());
      const add=[],skip=[];rows.forEach(r=>{const a=r[0].trim();if(have.has(a.toLowerCase())){skip.push(a);return}have.add(a.toLowerCase());
        add.push({doctype:'FKCL Machine',asset_no:a,machine_type:(r[1]||'').trim(),brand:(r[2]||'').trim(),model:(r[3]||'').trim(),serial_no:(r[4]||'').trim(),location:(r[5]||'').trim(),purchase_date:/^\d{4}-\d{2}-\d{2}$/.test((r[6]||'').trim())?r[6].trim():null,purchase_cost:parseFloat((r[7]||'').replace(/,/g,''))||0,supplier:(r[8]||'').trim(),status:'Running'})});
      if(!add.length){frappe.msgprint('Notun machine nei'+(skip.length?' ('+skip.length+' already ache)':'')+'.');return}
      frappe.confirm(add.length+' notun machine jog hobe'+(skip.length?', '+skip.length+' skip (already ache)':'')+'. Thik?',async()=>{d.hide();let ok=0;for(const doc of add){try{await call('frappe.client.insert',{doc});ok++}catch(e){}}frappe.msgprint(ok+' machine jog hoyeche.');load()});
    }});
  d.show();
}
host.oninput=e=>{if(e.target.matches('[data-q]')){q=e.target.value.toLowerCase();const pos=e.target.selectionStart;draw();const i=host.querySelector('[data-q]');i.focus();i.setSelectionRange(pos,pos)}};
host.onchange=e=>{if(e.target.matches('[data-typ]')){typ=e.target.value;draw()}};
host.onclick=e=>{const r=e.target.closest('tr[data-m]');if(r){sel=r.dataset.m;draw();return}
  const s=e.target.closest('[data-st]');if(s){st=s.dataset.st;draw();return}
  const a=e.target.closest('[data-a]');if(!a)return;const m=M.find(x=>x.name===sel);
  if(a.dataset.a==='new')form(null);else if(a.dataset.a==='edit'&&m)form(m);else if(a.dataset.a==='log'&&m)logForm(m);else if(a.dataset.a==='bulk')bulk()};
load();
})();
