(function(){var b=document.body,$=function(s){return document.querySelector(s)},all=function(s){return [].slice.call(document.querySelectorAll(s))};
function get(k){try{return localStorage.getItem(k)}catch(e){return null}}function set(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function theme(t){b.setAttribute('data-st',t);all('.st-dots button').forEach(function(x){x.classList.toggle('on',x.dataset.t===t)})}
theme(get('st-theme')||'indigo');all('.st-dots button').forEach(function(x){x.onclick=function(){theme(x.dataset.t);set('st-theme',x.dataset.t)}});
all('.st-g>button').forEach(function(x){x.onclick=function(){var g=x.parentNode,o=!g.classList.contains('open');all('.st-g').forEach(function(y){y.classList.remove('open')});if(o)g.classList.add('open')}});
var nav=$('.st-side nav'),on=$('.st-side a.on');if(on)nav.scrollTop=Math.max(0,on.offsetTop-nav.clientHeight/2);
$('#stMenu').onclick=function(){b.classList.toggle(innerWidth<992?'st-open':'st-hide')};
$('#stFull').onclick=function(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen()};
document.addEventListener('fullscreenchange',function(){b.classList.toggle('st-fullscreen',!!document.fullscreenElement)});
$('#stPrint').onclick=function(){print()};
$('#stExport').onclick=function(){var t=$('main table');if(!t)return alert('Export korar moto table nei');var c=[].map.call(t.rows,function(r){return [].map.call(r.cells,function(d){return '"'+d.innerText.trim().replace(/"/g,'""')+'"'}).join(',')}).join('\r\n');var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+c],{type:'text/csv'}));a.download='ShanguERP.csv';a.click()};
function find(){if($('.st-find'))return;var d=document.createElement('div');d.className='st-find';d.innerHTML='<div><input placeholder="Jump to… (screen name)"><ul></ul></div>';b.appendChild(d);var i=d.querySelector('input'),u=d.querySelector('ul');
function draw(){u.innerHTML='';all('.st-side nav a').forEach(function(a){var t=a.textContent.trim();if(t.toLowerCase().indexOf(i.value.toLowerCase())<0)return;var l=document.createElement('li'),n=document.createElement('a');n.href=a.getAttribute('href');n.textContent=t;l.appendChild(n);u.appendChild(l)})}
i.oninput=draw;i.onkeydown=function(e){var f=u.querySelector('a');if(e.key==='Enter'&&f)location.href=f.href};d.onclick=function(e){if(e.target===d)d.remove()};draw();i.focus()}
$('#stSearch').onclick=find;addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}if(e.key==='Escape'){var d=$('.st-find');if(d)d.remove();b.classList.remove('st-open')}})})();