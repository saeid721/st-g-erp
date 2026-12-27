(function(){var b=document.body,$=function(s){return document.querySelector(s)},all=function(s){return [].slice.call(document.querySelectorAll(s))};
function get(k){try{return localStorage.getItem(k)}catch(e){return null}}function set(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function theme(t){b.setAttribute('data-st',t);all('.st-dots button').forEach(function(x){x.classList.toggle('on',x.dataset.t===t);x.setAttribute('aria-pressed',x.dataset.t===t)})}
/* small screens hide the header colour dots, so the drawer gets its own copy */
(function(){var src=$('.st-head .st-dots'),side=$('.st-side');if(!src||!side||side.querySelector('.st-side-dots'))return;
var d=src.cloneNode(true);d.classList.add('st-side-dots');d.setAttribute('role','group');d.setAttribute('aria-label','Theme colour');
[].forEach.call(d.children,function(x){x.setAttribute('aria-label',x.title+' theme')});side.appendChild(d)})();
theme(get('st-theme')||'indigo');all('.st-dots button').forEach(function(x){x.onclick=function(){theme(x.dataset.t);set('st-theme',x.dataset.t)}});
all('.st-g>button').forEach(function(x){x.onclick=function(){var g=x.parentNode,o=!g.classList.contains('open');all('.st-g').forEach(function(y){y.classList.remove('open')});if(o)g.classList.add('open')}});
var nav=$('.st-side nav'),on=$('.st-side a.on');if(on)nav.scrollTop=Math.max(0,on.offsetTop-nav.clientHeight/2);
(function(){var badge=$('.st-badge');if(!badge||!on)return;
var g=on.closest('.st-g'),icon=on.querySelector('em i')||(g&&g.querySelector('button em i'));
if(!icon)return;var c=icon.cloneNode(true);c.setAttribute('aria-hidden','true');
badge.replaceChildren(c);badge.title=on.textContent.trim()})();
/* main menu name above the page title */
(function(){var title=$('.st-title');if(!title||title.querySelector('.st-crumb'))return;
var dir=decodeURIComponent(location.pathname).split('/').slice(-2)[0]||'';
var link=all('.st-side a.on').filter(function(x){return x.closest('.st-g')})[0],g=link&&link.closest('.st-g'),best=0;
/* page not listed in the menu: use the group that holds most links of the same folder */
if(!g)all('.st-side .st-g').forEach(function(y){var n=y.querySelectorAll('a[href*="/'+dir+'/"]').length;if(n>best){best=n;g=y}});
var name=g?g.querySelector('button span').textContent.trim():dir.replace(/-/g,' '),c=document.createElement('button');
c.type='button';c.className='st-crumb';c.title='Open '+name+' menu';c.style.setProperty('--crumb',(g&&g.style.getPropertyValue('--d'))||'#fbbf24');
c.innerHTML='<span></span><i aria-hidden="true">\u203a</i>';c.firstChild.textContent=name;
c.onclick=function(){if(g)all('.st-g').forEach(function(y){y.classList.toggle('open',y===g)});
var m=$('#stMenu');if(m.getAttribute('aria-expanded')!=='true')m.click();if(g)g.scrollIntoView({block:'nearest'})};
title.insertBefore(c,title.firstChild)})();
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
/* phone-only bottom navigation */
(function(){if($('.st-tabbar'))return;var menu=$('#stMenu'),search=$('#stSearch');if(!menu||!search)return;
var nav=document.createElement('nav');nav.className='st-tabbar no-print';nav.setAttribute('aria-label','Quick navigation');
function item(el,icon,label){el.innerHTML='<i class="fa-solid fa-'+icon+'" aria-hidden="true"></i><span>'+label+'</span>';nav.appendChild(el);return el}
function link(file,icon,label){var src=all('.st-side nav a').filter(function(a){return a.getAttribute('href').split('/').pop()===file})[0];if(!src)return;var x=document.createElement('a');x.href=src.getAttribute('href');
if(src.classList.contains('on')){x.className='on';x.setAttribute('aria-current','page')}item(x,icon,label)}
function button(icon,label,cls,fn){var x=document.createElement('button');x.type='button';x.className=cls;x.onclick=fn;item(x,icon,label)}
link('dashboard.html','house','Home');link('hourly-page.html','clock','Hourly');
button('magnifying-glass','Search','st-tab-search',function(){search.click()});
link('approvals.html','circle-check','Approvals');
button('bars','Menu','st-tab-menu',function(){menu.click()});
b.appendChild(nav)})();
$('#stFull').onclick=function(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen()};
document.addEventListener('fullscreenchange',function(){b.classList.toggle('st-fullscreen',!!document.fullscreenElement)});
$('#stPrint').onclick=function(){print()};
$('#stExport').onclick=function(){var t=$('main table');if(!t)return alert('Export korar moto table nei');var c=[].map.call(t.rows,function(r){return [].map.call(r.cells,function(d){return '"'+(d.querySelector('input')?d.querySelector('input').value:d.innerText).trim().replace(/"/g,'""')+'"'}).join(',')}).join('\r\n');var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+c],{type:'text/csv'}));a.download='ShanguERP.csv';a.click()};
function find(){if($('.st-cmd'))return;
function key(h){return new URL(h,location.href).pathname.split('/').slice(-2).join('/')}
var items=all('.st-side nav a').map(function(a){var g=a.closest('.st-g'),s=g&&g.querySelector('button span'),i=a.querySelector('em i'),h=a.getAttribute('href');
return{t:a.textContent.trim(),g:s?s.textContent.trim():'Main',h:h,k:key(h),on:a.classList.contains('on'),i:i?i.className:'fa-solid fa-file'}});
var recent=[];try{recent=JSON.parse(get('st-recent'))||[]}catch(e){}
var prev=document.activeElement,d=document.createElement('div'),shown=[],sel=0,cat='';d.className='st-cmd no-print';
d.innerHTML='<div class="st-cmd-box" role="dialog" aria-modal="true" aria-label="Search screens"><div class="st-cmd-top"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" placeholder="Search screens and reports" aria-label="Search screens" autocomplete="off" spellcheck="false" enterkeyhint="go"><button type="button" aria-label="Close search">✕</button></div><div class="st-cmd-cats"></div><ul role="listbox"></ul><div class="st-cmd-ft"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div></div>';
b.appendChild(d);var inp=d.querySelector('input'),ul=d.querySelector('ul'),cats=d.querySelector('.st-cmd-cats'),x0=d.querySelector('button'),oldFlow=b.style.overflow;b.style.overflow='hidden';
function el(tag,cls,text){var n=document.createElement(tag);n.className=cls||'';if(text)n.textContent=text;return n}
[''].concat(items.map(function(x){return x.g}).filter(function(g,i,a){return a.indexOf(g)===i})).forEach(function(g){var c=el('button',g===''?'on':'',g||'All');c.type='button';c.onclick=function(){cat=g;[].forEach.call(cats.children,function(y){y.classList.toggle('on',y===c)});draw()};cats.appendChild(c)});
function mark(n,scroll){sel=n;[].forEach.call(ul.querySelectorAll('[role=option]'),function(li,k){li.classList.toggle('sel',k===sel);li.setAttribute('aria-selected',k===sel);if(scroll&&k===sel)li.scrollIntoView({block:'nearest'})})}
function title(text,words){var s=el('span'),low=text.toLowerCase(),w=words.filter(function(w){return low.indexOf(w)>=0})[0];if(!w){s.textContent=text;return s}var at=low.indexOf(w);s.appendChild(document.createTextNode(text.slice(0,at)));s.appendChild(el('mark','',text.substr(at,w.length)));s.appendChild(document.createTextNode(text.slice(at+w.length)));return s}
function draw(){var q=inp.value.toLowerCase().trim(),words=q?q.split(/\s+/):[];
function rank(x){var t=x.t.toLowerCase();return t.indexOf(q)===0?0:t.indexOf(q)>0?1:2}
var list=items.filter(function(x){var h=(x.t+' '+x.g).toLowerCase();return(!cat||x.g===cat)&&words.every(function(w){return h.indexOf(w)>=0})});
var top=[];if(q)list.sort(function(a,c){return rank(a)-rank(c)});else if(!cat){top=recent.map(function(k){return list.filter(function(x){return x.k===k&&!x.on})[0]}).filter(Boolean).slice(0,4);list=list.filter(function(x){return top.indexOf(x)<0})}
shown=[];ul.innerHTML='';
function add(head,arr){if(!arr.length)return;var h=el('li','st-cmd-h',head);h.setAttribute('role','presentation');ul.appendChild(h);
arr.forEach(function(x){var k=shown.push(x)-1,li=el('li'),sm=el('small','',x.on?'You are here':x.g);li.setAttribute('role','option');li.appendChild(el('i',x.i));li.appendChild(title(x.t,words));li.appendChild(sm);li.onmousemove=function(){if(sel!==k)mark(k)};li.onclick=function(){go(k)};ul.appendChild(li)})}
add('Recent',top);add(q?list.length+' result'+(list.length===1?'':'s'):cat||'All screens',list);
if(!shown.length)ul.appendChild(el('li','st-cmd-none','No screen found. Try another name or choose All.'));ul.scrollTop=0;mark(0)}
function go(k){var x=shown[k];if(!x)return;set('st-recent',JSON.stringify([x.k].concat(recent.filter(function(r){return r!==x.k})).slice(0,6)));if(/sample-(history|daily|monthly)\.html$/.test(x.h)&&!x.on){d.close();window.open(x.h,'_blank','noopener')}else location.href=x.h}
var vv=window.visualViewport;function fit(){d.style.height=vv.height+'px';d.style.bottom='auto'}
if(vv){vv.addEventListener('resize',fit);fit()}
function close(){if(vv)vv.removeEventListener('resize',fit);d.remove();b.style.overflow=oldFlow;if(prev&&prev.focus)prev.focus()}
d.close=close;inp.oninput=draw;x0.onclick=close;d.onclick=function(e){if(e.target===d)close()};
d.onkeydown=function(e){var n=shown.length;
if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(n)mark((sel+(e.key==='ArrowDown'?1:n-1))%n,true)}
else if(e.key==='Enter'&&e.target===inp){e.preventDefault();go(sel)}};
draw();if(matchMedia('(pointer:fine)').matches)inp.focus();else x0.focus()}
$('#stSearch').onclick=find;addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}if(e.key==='Escape'){var d=$('.st-cmd');if(d)d.close();b.classList.remove('st-open')}})})();
/* footer has no background of its own: the whole page takes the content colour */
(function(){var m=document.querySelector('main.content'),w=document.querySelector('.shell>.main');if(!m)return;
function paint(){var c=getComputedStyle(m).backgroundColor;if(c==='rgba(0, 0, 0, 0)'||c==='transparent')c=w?getComputedStyle(w).backgroundColor:c;
document.body.style.setProperty('background-color',c,'important');if(w)w.style.setProperty('background-color',c,'important');document.body.style.setProperty('--page-bg',c)}
paint();addEventListener('load',paint)})();

/* Sample History , Daily and Monthly Sample Report open in a new tab (menu link and Ctrl+K search) */
(function(){[].forEach.call(document.querySelectorAll('.st-side nav a[href$="merch-m-sample-history.html"]:not(.on),.st-side nav a[href$="merch-m-sample-daily.html"]:not(.on),.st-side nav a[href$="merch-m-sample-monthly.html"]:not(.on)'),function(a){a.target='_blank';a.rel='noopener'})})();
