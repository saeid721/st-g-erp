/* Admin Panel — Users (front-end demo: saved in this browser; passwords are never stored) */
(function(){
'use strict';
const root=document.getElementById('ux');if(!root)return;
// all data comes from <script id="ux-data"> in the HTML page
const raw=document.getElementById('ux-data').textContent,DATA=JSON.parse(raw);
const KEY='st-admin-users',ME=DATA.me,FACTORIES=DATA.factories,FLOORS=DATA.floors,ROLES=DATA.roles;
let users=DATA.users,edit=null,q='';
// saved changes are used only while the data in the HTML is unchanged
try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&v.raw===raw)users=v.users}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({raw,users}))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const $=s=>root.querySelector(s);
const opts=a=>a.map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
const floorName=f=>(FLOORS.find(x=>x[0]===f)||[,'All'])[1];

root.innerHTML=`<div class="ux-note"><b>How access works:</b> every user has one <b>role</b>. The role decides which screens the user can <b>view</b> and where they can <b>edit</b> (Admin Panel → <a href="settings-roles-page.html">Roles &amp; Access</a>). A <b>factory</b> is mandatory: the user only sees and enters that factory’s data. A <b>floor</b> limits Line-entry users to the lines of that floor. <b>Lines:</b> tick lines to limit a user to them — a <b>Line QC</b> user only sees and enters the ticked line(s), on the mobile app and in Hourly Entry. Inactive users cannot sign in, but their history stays.</div>
<div class="ux-grid">
<section class="ux-card ux-form" aria-labelledby="ux-ft"><h2 id="ux-ft">Add a new user</h2><div class="ux-body">
  <label for="ux-name">Full name *</label><input id="ux-name" placeholder="e.g. Rahim Uddin" autocomplete="off">
  <label for="ux-user">Username *</label><input id="ux-user" placeholder="e.g. rahim" autocomplete="off" autocapitalize="none">
  <label for="ux-role">Role *</label><select id="ux-role">${opts(Object.keys(ROLES).map(r=>[r,r]))}</select><small id="ux-rhint"></small>
  <label for="ux-factory">Factory *</label><select id="ux-factory">${opts(FACTORIES.map(f=>[f,f]))}</select><small class="l">A user only sees and enters this factory’s data — every screen is locked to it.</small>
  <label for="ux-floor">Floor scope</label><select id="ux-floor">${opts([['','All floors'],...FLOORS.map(f=>[f[0],f[1]])])}</select><small>Used for Line-entry users: they only see their floor’s lines.</small>
  <label id="ux-lt">Lines <em id="ux-count"></em></label>
  <div class="ux-lines" role="group" aria-labelledby="ux-lt">${FLOORS.map(([f,t,n])=>`<fieldset data-f="${f}"><legend>${t}</legend>${Array.from({length:n},(_,i)=>`<label><input type="checkbox" value="${f}-${i+1}">${f}-${i+1}</label>`).join('')}</fieldset>`).join('')}</div>
  <small class="l">Leave empty = all lines (as before). <b>Line QC:</b> tick the QC’s own line — they see only it.</small>
  <label for="ux-pass">Password</label><input id="ux-pass" type="password" placeholder="empty = changeme" autocomplete="new-password">
  <p class="ux-err" role="alert"></p>
  <div class="ux-actions"><button type="button" class="ux-btn" data-a="submit">Create user</button><button type="button" class="ux-btn ghost" data-a="cancel" hidden>Cancel</button></div>
</div></section>
<section class="ux-card" aria-labelledby="ux-lh"><header><h2 id="ux-lh">All users</h2><span>click Edit to change role, floor or password</span><input type="search" id="ux-q" placeholder="Search name, username, role" aria-label="Search users"></header>
  <div class="ux-scroll"><table><thead><tr>${['Name','Username','Role','Factory','Floor','Lines','Status','<span class="ux-sr">Actions</span>'].map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody></tbody></table></div></section>
</div><div class="ux-toast" role="status"></div>`;

function header(){
  const t=document.querySelector('.st-title'),badge=document.querySelector('.st-badge');if(!t)return;
  t.querySelector('h1').textContent='Admin Panel — Users';
  const s=t.querySelector('small');if(s)s.textContent=`${users.length} user(s) · who can sign in, with which role and floor`;
  if(!t.querySelector('.ux-crumb'))t.insertAdjacentHTML('afterbegin','<span class="ux-crumb">ADMIN PANEL ›</span>');
  if(badge){badge.classList.add('ux-badge');badge.innerHTML='<i class="fa-solid fa-user"></i>'}
}
function list(){
  const s=q.trim().toLowerCase(),rows=users.filter(u=>!s||[u.name,u.user,u.role,floorName(u.floor),u.lines.join(' ')].join(' ').toLowerCase().includes(s));
  $('tbody').innerHTML=rows.map(u=>`<tr class="${edit===u.user?'editing':''}">
    <td class="nm"><i aria-hidden="true">${esc(u.name.slice(0,2).toUpperCase())}</i><b>${esc(u.name)}</b></td><td class="mut" data-l="Username">${esc(u.user)}</td>
    <td data-l="Role"><span class="ux-pill ${DATA.tones[u.role]||''}">${esc(u.role)}</span></td>
    <td data-l="Factory"><span class="ux-pill">${esc(u.factory)}</span></td><td data-l="Floor">${floorName(u.floor)}</td>
    <td class="mut wrap" data-l="Lines">${u.lines.length?esc(u.lines.join(', ')):'All'}</td>
    <td data-l="Status"><span class="ux-pill ${u.active?'on':'off'}">${u.active?'Active':'Inactive'}</span></td>
    <td class="act">${[['edit','Edit'],['toggle',u.active?'Deactivate':'Activate'],['del','Delete']].map(([a,t])=>`<button type="button" class="ux-btn sm ${a==='del'?'del':''}" data-a="${a}" data-u="${esc(u.user)}" ${a!=='edit'&&u.user===ME?'disabled title="You cannot do this to your own account"':''}>${t}</button>`).join('')}</td></tr>`).join('')
    ||'<tr><td class="none" colspan="8">No user matches your search.</td></tr>';
  header();
}
const boxes=()=>[...root.querySelectorAll('.ux-lines input')];
function sync(){
  const role=$('#ux-role').value,floor=$('#ux-floor').value;
  $('#ux-rhint').textContent=ROLES[role];
  root.querySelectorAll('.ux-lines fieldset').forEach(f=>{const hide=floor&&f.dataset.f!==floor;f.hidden=hide;if(hide)f.querySelectorAll('input').forEach(i=>i.checked=false)});
  const n=boxes().filter(i=>i.checked).length;$('#ux-count').textContent=n?`· ${n} selected`:'· all lines';
}
function fill(u){
  edit=u?u.user:null;
  $('#ux-name').value=u?u.name:'';$('#ux-user').value=u?u.user:'';$('#ux-user').disabled=!!u;
  $('#ux-role').value=u?u.role:DATA.defaultRole;$('#ux-role').disabled=!!u&&u.user===ME;
  $('#ux-factory').value=u?u.factory:FACTORIES[0];$('#ux-floor').value=u?u.floor:'';
  boxes().forEach(i=>i.checked=!!u&&u.lines.includes(i.value));
  $('#ux-pass').value='';$('#ux-pass').placeholder=u?'empty = keep current':'empty = changeme';
  $('#ux-ft').textContent=u?'Edit user — '+u.name:'Add a new user';$('[data-a=submit]').textContent=u?'Save changes':'Create user';
  $('[data-a=cancel]').hidden=!u;$('.ux-err').textContent='';sync();list();
}
let timer;
function toast(m){const t=$('.ux-toast');t.textContent=m;t.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('show'),2600)}
function submit(){
  const name=$('#ux-name').value.trim(),user=$('#ux-user').value.trim().toLowerCase(),role=$('#ux-role').value,lines=boxes().filter(i=>i.checked).map(i=>i.value);
  const fail=(m,id)=>{$('.ux-err').textContent=m;$(id).focus()};
  if(!name)return fail('Full name is required.','#ux-name');
  if(!/^[a-z0-9._-]{2,30}$/.test(user))return fail('Username: 2–30 letters, numbers, dot, dash or underscore.','#ux-user');
  if(!edit&&users.some(u=>u.user===user))return fail('This username is already taken.','#ux-user');
  if(role===DATA.lineRole&&!lines.length)return fail(`Tick at least one line for a ${role} user.`,'.ux-lines input');
  const data={name,role,factory:$('#ux-factory').value,floor:$('#ux-floor').value,lines};
  if(edit)Object.assign(users.find(u=>u.user===edit),data);else users.push({user,active:true,...data});
  const msg=edit?'Changes saved':'User created';save();fill(null);toast(msg);
}
root.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a,u=users.find(x=>x.user===b.dataset.u);
  if(a==='submit')return submit();
  if(a==='cancel')return fill(null);
  if(a==='edit'){fill(u);$('.ux-form').scrollIntoView({behavior:'smooth',block:'start'});return $('#ux-name').focus({preventScroll:true})}
  if(a==='toggle'){u.active=!u.active;save();list();return toast(`${u.name} is now ${u.active?'active':'inactive'}`)}
  if(a==='del'&&confirm(`Delete user “${u.name}”? This cannot be undone.`)){users=users.filter(x=>x!==u);save();edit===u.user?fill(null):list();toast('User deleted')}
});
root.addEventListener('change',e=>{if(e.target.closest('.ux-form'))sync()});
root.addEventListener('input',e=>{if(e.target.id==='ux-q'){q=e.target.value;list()}});
root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.ux-form input:not([type=checkbox])')){e.preventDefault();submit()}});
fill(null);
})();
