(function(){var b=document.body,$=function(s){return document.querySelector(s)},all=function(s){return [].slice.call(document.querySelectorAll(s))};
function get(k){try{return localStorage.getItem(k)}catch(e){return null}}function set(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function theme(t){b.setAttribute('data-st',t);all('.st-dots button').forEach(function(x){x.classList.toggle('on',x.dataset.t===t)})}
theme(get('st-theme')||'indigo');all('.st-dots button').forEach(function(x){x.onclick=function(){theme(x.dataset.t);set('st-theme',x.dataset.t)}});
all('.st-g>button').forEach(function(x){x.onclick=function(){var g=x.parentNode,o=!g.classList.contains('open');all('.st-g').forEach(function(y){y.classList.remove('open')});if(o)g.classList.add('open')}});
var nav=$('.st-side nav'),on=$('.st-side a.on');if(on)nav.scrollTop=Math.max(0,on.offsetTop-nav.clientHeight/2);
(function(){var badge=$('.st-badge');if(!badge||!on)return;
var g=on.closest('.st-g'),icon=on.querySelector('em i')||(g&&g.querySelector('button em i'));
if(!icon)return;var c=icon.cloneNode(true);c.setAttribute('aria-hidden','true');
badge.replaceChildren(c);badge.title=on.textContent.trim()})();
(function(){var btn=$('#stMenu'),side=$('.st-side'),mq=matchMedia('(max-width:991px)'),scrim=document.createElement('div');
scrim.className='st-scrim';b.appendChild(scrim);side.id=side.id||'stSide';
btn.setAttribute('aria-controls',side.id);btn.title='Toggle menu (Ctrl+B)';
function isOpen(){return !b.classList.contains('st-fullscreen')&&(mq.matches?b.classList.contains('st-open'):!b.classList.contains('st-hide'))}
function sync(){var o=isOpen();btn.setAttribute('aria-expanded',o);btn.setAttribute('aria-label',o?'Close menu':'Open menu');if(!o&&side.contains(document.activeElement))btn.focus();side.inert=!o}
function toggle(){var o=!isOpen();b.classList.remove('st-fullscreen');
if(mq.matches)b.classList.toggle('st-open',o);else{b.classList.toggle('st-hide',!o);set('st-menu',o?'1':'0')}}
btn.onclick=toggle;scrim.onclick=function(){b.classList.remove('st-open')};
addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='b'&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();toggle()}});
mq.addEventListener('change',function(){b.classList.remove('st-open');sync()});
addEventListener('pageshow',function(){b.classList.remove('st-open')});
if(get('st-menu')==='0'){b.classList.add('st-noanim','st-hide');setTimeout(function(){b.classList.remove('st-noanim')},60)}
new MutationObserver(sync).observe(b,{attributes:true,attributeFilter:['class']});sync()})();
$('#stFull').onclick=function(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen()};
document.addEventListener('fullscreenchange',function(){b.classList.toggle('st-fullscreen',!!document.fullscreenElement)});
$('#stPrint').onclick=function(){print()};
$('#stExport').onclick=function(){var t=$('main table');if(!t)return alert('Export korar moto table nei');var c=[].map.call(t.rows,function(r){return [].map.call(r.cells,function(d){return '"'+(d.querySelector('input')?d.querySelector('input').value:d.innerText).trim().replace(/"/g,'""')+'"'}).join(',')}).join('\r\n');var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+c],{type:'text/csv'}));a.download='ShanguERP.csv';a.click()};
function find(){if($('.st-find'))return;var d=document.createElement('div');d.className='st-find';d.innerHTML='<div><input placeholder="Jump to… (screen name)"><ul></ul></div>';b.appendChild(d);var i=d.querySelector('input'),u=d.querySelector('ul');
function draw(){u.innerHTML='';all('.st-side nav a').forEach(function(a){var t=a.textContent.trim();if(t.toLowerCase().indexOf(i.value.toLowerCase())<0)return;var l=document.createElement('li'),n=document.createElement('a');n.href=a.getAttribute('href');n.textContent=t;l.appendChild(n);u.appendChild(l)})}
i.oninput=draw;i.onkeydown=function(e){var f=u.querySelector('a');if(e.key==='Enter'&&f)location.href=f.href};d.onclick=function(e){if(e.target===d)d.remove()};draw();i.focus()}
$('#stSearch').onclick=find;addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}if(e.key==='Escape'){var d=$('.st-find');if(d)d.remove();b.classList.remove('st-open')}})})();