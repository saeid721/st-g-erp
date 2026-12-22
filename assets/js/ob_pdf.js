/* Operation bulletin from a line-balancing PDF (same reader as ERPNext FKCL OB). Text positions via pdf.js. */
function obLoad(src,cb){if(window.pdfjsLib)return cb();const s=document.createElement('script');s.src=src;s.onload=cb;s.onerror=cb;document.head.appendChild(s)}
function obPdfItems(buf){return new Promise((ok,bad)=>obLoad('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',()=>{
 const L=window.pdfjsLib;if(!L)return bad(new Error('PDF reader could not load (internet needed).'));L.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
 L.getDocument({data:new Uint8Array(buf)}).promise.then(async doc=>{const items=[];for(let p=1;p<=doc.numPages;p++){const pg=await doc.getPage(p);const vp=pg.getViewport({scale:1});const tc=await pg.getTextContent();
  tc.items.forEach(it=>{const s=String(it.str||'').trim();if(!s)return;items.push({p,x:it.transform[4],y:vp.height-it.transform[5]+(p-1)*1000,s,w:it.width||0,rot:Math.abs(it.transform[1])>0.01})})}ok(items)}).catch(bad)}))}
function obPdfParse(items){
 const T=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
 const hdr=items.filter(i=>/^operation name$/i.test(i.s));if(!hdr.length)throw new Error("'Operation Name' column was not found — use the Operation Breakdown & Line Balancing Sheet PDF.");
 const H=hdr[0],hy=H.y,pgOff=(H.p-1)*1000;
 const near=(re,dy)=>items.filter(i=>i.p===H.p&&Math.abs(i.y-hy)<=(dy||14)&&re.test(i.s)).sort((a,b)=>a.x-b.x)[0];
 const xOf=(re,def)=>{const i=near(re);return i?i.x:def};
 const mcX=xOf(/^m\/c type/i,240),manX=xOf(/^actual man/i,320);const pick=(re,a,b,def)=>{const i=items.filter(i=>i.p===H.p&&Math.abs(i.y-hy)<=14&&re.test(i.s)&&i.x>a&&i.x<b).sort((x,y)=>x.x-y.x)[0];return i?i.x:def};
 const C={mc:mcX-10,smv:pick(/^process$/i,mcX+20,manX,287)-4,man:xOf(/^actual man/i,320)-2,mcr:Math.min(xOf(/^required$/i,362),xOf(/^m\/c$/i,368))-7,tgt:pick(/^(process|target)$/i,manX+30,manX+110,400)-8,att:xOf(/^attachment$/i,435)-4,thr:xOf(/^thread$/i,484)-4,rem:xOf(/^remarks$/i,544)-14};
 const secX=xOf(/^section$/i,43),noX=xOf(/^no$/i,25);
 const C2=[['mc',C.mc],['smv',C.smv],['man',C.man],['mcr',C.mcr],['tgt',C.tgt],['att',C.att],['thr',C.thr],['rem',C.rem]];
 const colOf=x=>{if(x<C.mc)return 'op';let k='op';C2.forEach(c=>{if(x>=c[1])k=c[0]});return k};
 const stopY=Math.min(...items.filter(i=>/^balancing information$/i.test(i.s)).map(i=>i.y).concat([1e9]));
 const nums=items.filter(i=>!i.rot&&/^\d{1,3}$/.test(i.s)&&i.x<secX-2&&i.y>hy+4&&i.y<stopY).sort((a,b)=>a.y-b.y);
 const procs=[];
 nums.forEach((n,k)=>{const prevY=k?nums[k-1].y:hy,nextY=k<nums.length-1?nums[k+1].y:n.y+14;const lo=Math.max(n.y-6.5,(prevY+n.y)/2),hi=Math.min(n.y+6.5,(n.y+nextY)/2);
  const cells={};items.filter(i=>!i.rot&&i!==n&&i.y>=lo&&i.y<hi&&i.x>=secX+12).forEach(i=>{const c=colOf(i.x);(cells[c]=cells[c]||[]).push(i)});
  const g=c=>(cells[c]||[]).sort((a,b)=>a.x-b.x).map(i=>i.s).join(' ').trim();
  const num=v=>{const x=parseFloat(String(v).replace(/[^\d.\-]/g,''));return isNaN(x)?null:x};
  const smv=num(g('smv'));if(!g('op')||smv===null)return;
  procs.push({proc_no:n.s,y:n.y,section:'',operation:g('op'),machine:g('mc'),smv,man:num(g('man')),tg:num(g('tgt')),attachment:g('att').replace(/^-$/,''),thread_m:num(g('thr')),remarks:g('rem')})});
 if(!procs.length)throw new Error('No process table was found in the PDF.');
 const secs=items.filter(i=>i.rot&&i.x>=secX-6&&i.x<secX+30&&i.y>hy&&i.y<stopY+20).map(i=>({s:i.s,c:i.y-i.w/2})).sort((a,b)=>a.c-b.c);
 if(secs.length){let s=0;secs.forEach((sc,k)=>{if(s>=procs.length)return;let e=procs.length-1;if(k<secs.length-1){const tgt=2*sc.c-procs[s].y;e=s;let best=1e9;for(let j=s;j<procs.length;j++){const d=Math.abs(procs[j].y-tgt);if(d<best){best=d;e=j}}}
  for(let j=s;j<=e;j++)procs[j].section=sc.s;s=e+1});let cur='';procs.forEach(p=>{if(p.section)cur=p.section;else p.section=cur})}
 const header={};const LB=[['buyer',/^buyer\s*:?$/i],['style_no',/^style no\s*:?$/i],['po_no',/^po no\s*:?$/i],['item',/^item\s*:?$/i],['order_qty',/^order qty\s*:?$/i],['prepare_date',/^prepare date\s*:?$/i],['cm',/^cm \(\$\)\s*:?$/i],['size',/^size\s*:?$/i],['line_text',/^line\s*:?$/i]];
 LB.forEach(([f,re])=>{const l=items.find(i=>i.y<hy&&i.p===H.p&&re.test(i.s));if(!l)return;const v=items.filter(i=>i!==l&&i.p===l.p&&i.y>=l.y-3&&i.y<=l.y+4&&i.x>l.x+l.w-1&&i.x<230).sort((a,b)=>a.y-b.y||a.x-b.x)[0];if(v)header[f]=v.s});
 if(header.cm)header.cm=parseFloat(String(header.cm).replace(/[^\d.]/g,''))||0;
 if(header.order_qty)header.order_qty=parseInt(String(header.order_qty).replace(/[^\d]/g,''))||0;
 if(header.prepare_date){const M={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};const m=/(\d{1,2})[-\/ ]([A-Za-z]{3})[a-z]*[-\/ ](\d{2,4})/.exec(header.prepare_date),m2=/(\d{4})-(\d\d)-(\d\d)/.exec(header.prepare_date),m3=/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/.exec(header.prepare_date);
  header.prepare_date=m?((m[3].length===2?'20'+m[3]:m[3])+'-'+String(M[m[2].toLowerCase()]||1).padStart(2,'0')+'-'+m[1].padStart(2,'0')):m2?m2[0]:m3?(m3[3]+'-'+m3[2].padStart(2,'0')+'-'+m3[1].padStart(2,'0')):null}
 const tp=items.find(i=>/^target @\s*\d+/i.test(i.s)&&!/100/.test(i.s));if(tp)header.target_pct=parseFloat(/(\d+)/.exec(tp.s.replace(/target @/i,''))[1]);
 {const cnt={};procs.forEach(p=>{if(p.tg>0)cnt[p.tg]=(cnt[p.tg]||0)+1});const best=Object.keys(cnt).sort((x,y)=>cnt[y]-cnt[x])[0];if(best)header.plan_target=+best}
 procs.forEach(p=>{p.man_manual=p.man;delete p.y;delete p.tg});
 return{header,procs,sheet:'PDF'}}
window.obPdfRead=async(file)=>obPdfParse(await obPdfItems(await file.arrayBuffer()));
