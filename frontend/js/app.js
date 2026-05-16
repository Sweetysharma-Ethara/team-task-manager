/* Shared JS for all pages */
const API='/api';
const getToken=()=>localStorage.getItem('tf_tok');
const setToken=t=>localStorage.setItem('tf_tok',t);
const getUser=()=>{try{return JSON.parse(localStorage.getItem('tf_usr')||'null');}catch{return null;}};
const setUser=u=>localStorage.setItem('tf_usr',JSON.stringify(u));
const clearAuth=()=>{localStorage.removeItem('tf_tok');localStorage.removeItem('tf_usr');};
function requireAuth(){if(!getToken())location.href='login.html';}

async function apiFetch(path,opts={}){
  const tok=getToken();
  const headers={'Content-Type':'application/json',...(opts.headers||{})};
  if(tok)headers['Authorization']=`Bearer ${tok}`;
  const res=await fetch(API+path,{...opts,headers});
  if(res.status===401){clearAuth();location.href='login.html';return;}
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||`HTTP ${res.status}`);
  return data;
}
const api={
  get:p=>apiFetch(p),
  post:(p,b)=>apiFetch(p,{method:'POST',body:JSON.stringify(b)}),
  put:(p,b)=>apiFetch(p,{method:'PUT',body:JSON.stringify(b)}),
  delete:p=>apiFetch(p,{method:'DELETE'})
};

function showToast(msg,type='error'){
  let t=document.getElementById('tf-toast');
  if(!t){t=document.createElement('div');t.id='tf-toast';document.body.appendChild(t);}
  t.textContent=msg;
  t.style.background=type==='success'?'#10b981':type==='info'?'#6366f1':'#ef4444';
  t.style.color='#fff';t.style.opacity='1';t.style.transform='translateY(0)';
  clearTimeout(t._t);
  t._t=setTimeout(()=>{t.style.opacity='0';t.style.transform='translateY(12px)';},3200);
}

function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

function sBadge(s){
  const m={todo:['b-todo','Todo'],in_progress:['b-prog','In Progress'],done:['b-done','Done']};
  const[c,l]=m[s]||['b-todo',s];return `<span class="badge ${c}">${l}</span>`;
}
function pBadge(p){
  const m={low:'b-low',medium:'b-med',high:'b-high'};
  const l=p?p[0].toUpperCase()+p.slice(1):'Medium';
  return `<span class="badge ${m[p]||'b-med'}">${l}</span>`;
}

function initShell(){
  // sidebar toggle
  const sb=document.getElementById('sidebar'),ov=document.getElementById('overlay'),hb=document.getElementById('hamburger');
  if(hb){hb.addEventListener('click',()=>{sb.classList.toggle('open');ov.classList.toggle('open');});}
  if(ov){ov.addEventListener('click',()=>{sb.classList.remove('open');ov.classList.remove('open');});}

  // theme
  const tt=document.getElementById('themeToggle'),ti=document.getElementById('themeIcon');
  if(localStorage.getItem('tf_theme')==='light'){document.body.classList.add('light');if(ti)ti.className='bi bi-sun-fill';}
  if(tt)tt.addEventListener('click',()=>{
    document.body.classList.toggle('light');
    const l=document.body.classList.contains('light');
    if(ti)ti.className=l?'bi bi-sun-fill':'bi bi-moon-stars-fill';
    localStorage.setItem('tf_theme',l?'light':'dark');
  });

  // logout
  document.querySelectorAll('.logout-btn').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();clearAuth();location.href='login.html';}));

  // active nav
  const cur=location.pathname.split('/').pop();
  document.querySelectorAll('.s-link').forEach(a=>{if((a.getAttribute('href')||'').split('?')[0]===cur)a.classList.add('active');});

  // sidebar user
  const u=getUser();
  if(u){
    const av=document.querySelector('.u-av'),nm=document.querySelector('.u-name');
    if(av)av.textContent=(u.name||'U')[0].toUpperCase();
    if(nm)nm.textContent=u.name;
  }
}

/* Shared sidebar HTML */
function sidebarHTML(activePage=''){
  return `
  <aside class="sidebar" id="sidebar">
    <div class="s-logo"><div class="s-icon">📋</div><div><div class="s-title">TaskFlow</div><div class="s-sub">Team Task Manager</div></div></div>
    <nav class="s-nav">
      <a href="index.html"        class="s-link ${activePage==='dashboard'?'active':''}"><i class="bi bi-grid-1x2-fill"></i>Dashboard</a>
      <a href="projects.html"     class="s-link ${activePage==='projects'?'active':''}"><i class="bi bi-briefcase-fill"></i>Projects</a>
      <a href="tasks.html"        class="s-link ${activePage==='tasks'?'active':''}"><i class="bi bi-check2-square"></i>My Tasks</a>
      <div class="s-section">Manage</div>
      <a href="project-form.html" class="s-link ${activePage==='project-form'?'active':''}"><i class="bi bi-folder-plus"></i>New Project</a>
      <a href="team.html"         class="s-link ${activePage==='team'?'active':''}"><i class="bi bi-people-fill"></i>Team</a>
    </nav>
    <div class="s-foot"><div class="u-card"><div class="u-av">U</div><div><div class="u-name">Loading…</div><div class="u-role">Member</div></div></div></div>
  </aside>
  <div class="overlay" id="overlay"></div>`;
}

function topbarHTML(title=''){
  return `
  <header class="topbar">
    <div class="t-left"><button class="hamburger" id="hamburger"><i class="bi bi-list"></i></button><span class="page-title">${esc(title)}</span></div>
    <div class="t-right">
      <button class="ic-btn" id="themeToggle" title="Toggle theme"><i class="bi bi-moon-stars-fill" id="themeIcon"></i></button>
      <button class="logout-btn"><i class="bi bi-box-arrow-right"></i>Logout</button>
    </div>
  </header>`;
}
