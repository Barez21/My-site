'use strict';
{
const COLORS=['#c3322a','#1f6b4f','#c98a12','#2f5fa7','#8a3f8f','#c2571a','#3d7f8c','#6b5b3e'];
const PRIO={1:'Moc chci',2:'Chci',3:'Bylo by fajn'};
const app=document.getElementById('app'), navEl=document.getElementById('nav'), toastEl=document.getElementById('toast');
const S={ready:false,loadErr:'',pub:{setupNeeded:false,members:[]},version:null,members:{},items:{},claims:{},notes:{},settings:{},me:null,
  view:'family',target:null,pinFor:null,pinErr:'',editing:null,openNotes:{},confirm:null,drafts:{},openForm:{},onlyFree:false,busy:false};

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kc=n=>n==null?'':Number(n).toLocaleString('cs-CZ')+' Kč';
const col=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'#888';
const pubMember=id=>S.pub.members.find(m=>m.id===id);
const nm=id=>S.members[id]?.name||pubMember(id)?.name||'někdo';
let bid=0;
const hslHex=(h,s,l)=>{s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return'#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')};
const hexHue=hex=>{const m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex||'');if(!m)return 0;const [r,g,b]=m.slice(1).map(x=>parseInt(x,16)/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(!d)return 0;let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return Math.round((h*60+360)%360)};
const okPhoto=u=>typeof u==='string'&&(/^\/photos\/[\w-]+\.(webp|jpg)$/.test(u)||/^data:image\/(webp|jpeg);base64,/.test(u));
const bauble=(id,size=40,photo)=>{const m=S.members[id]||pubMember(id),c=col(m?.color),L=esc(((m?.name||'?').trim()[0]||'?').toUpperCase());
  const ph=photo!==undefined?photo:m?.photo;
  const mid=okPhoto(ph)?(k=>`<clipPath id="${k}"><circle cx="50" cy="72" r="25"/></clipPath><circle cx="50" cy="72" r="28.5" fill="#fff" opacity=".95"/><circle cx="50" cy="72" r="27" fill="url(#cap)"/><image href="${esc(ph)}" x="25" y="47" width="50" height="50" preserveAspectRatio="xMidYMid slice" clip-path="url(#${k})"/><circle cx="50" cy="72" r="25" fill="none" stroke="#000" stroke-opacity=".15"/>`)('bp'+(++bid))
    :`<text x="50" y="86" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="42" fill="#fff" fill-opacity=".95">${L}</text>`;
  return`<svg class="bauble" width="${size}" height="${Math.round(size*1.18)}" viewBox="0 0 100 118" aria-hidden="true"><path d="M50 0v10" stroke="#b9842a" stroke-width="3"/><rect x="38" y="9" width="24" height="15" rx="4" fill="url(#cap)"/><circle cx="50" cy="70" r="46" fill="${c}"/><path d="M6 60q44 22 88 0M8 84q42 16 84 0" stroke="#fff" stroke-opacity=".28" stroke-width="4" fill="none" stroke-dasharray="2 7" stroke-linecap="round"/><circle cx="50" cy="70" r="46" fill="url(#shine)"/><ellipse cx="30" cy="44" rx="7" ry="11" fill="#fff" opacity=".45" transform="rotate(35 30 44)"/>${mid}</svg>`};
const photoOf=id=>{const p=(S.members[id]||pubMember(id))?.photo;return okPhoto(p)?p:''};
const face=(id,size)=>{const p=photoOf(id);if(!p||size>=60)return bauble(id,size);const m=S.members[id]||pubMember(id);return`<span class="face" style="--c:${col(m?.color)};--s:${size}px"><img src="${esc(p)}" alt="" width="${size}" height="${size}" loading="lazy"></span>`};
const av=(id,cls='')=>face(id,cls==='lg'?84:36);
const snowman=`<svg viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="112" rx="44" ry="6" fill="currentColor" opacity=".12"/><circle cx="60" cy="84" r="28" fill="#fff" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/><circle cx="60" cy="44" r="19" fill="#fff" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/><rect x="44" y="18" width="32" height="6" rx="2" fill="#1b211d"/><rect x="49" y="2" width="22" height="18" rx="3" fill="#1b211d"/><rect x="49" y="13" width="22" height="4" fill="#c0272d"/><circle cx="53" cy="41" r="2.4" fill="#1b211d"/><circle cx="67" cy="41" r="2.4" fill="#1b211d"/><path d="M60 46l12 3-12 2z" fill="#e8892c"/><path d="M42 58q18 8 36 0l-3 7q-15 6-30 0z" fill="#c0272d"/><path d="M68 62l6 14 6-3-7-12z" fill="#c0272d"/><circle cx="60" cy="78" r="2.4" fill="#1b211d"/><circle cx="60" cy="90" r="2.4" fill="#1b211d"/><path d="M33 76L14 62M87 76l19-14" stroke="#7a4b24" stroke-width="3" stroke-linecap="round"/></svg>`;
const empty=(title,text,ill='snowman')=>`<div class="empty">${(window.FX?.ILL||{})[ill]||snowman}<b>${title}</b><span>${text}</span></div>`;
const heart=`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3.2 4 7.2 4c2.1 0 3.6 1.1 4.8 2.7C13.2 5.1 14.7 4 16.8 4c4 0 6.3 4.2 4.8 7.7C19.5 16.4 12 21 12 21z"/></svg>`;
const bow=c=>`<svg class="bow" viewBox="0 0 80 40" aria-hidden="true"><path d="M40 30C30 6 6 2 6 16s22 14 34 14z" fill="#e2ae45"/><path d="M40 30C50 6 74 2 74 16S52 30 40 30z" fill="#d39a32"/><path d="M40 30c-6 4-12 9-16 10M40 30c6 4 12 9 16 10" stroke="#b9842a" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="40" cy="28" r="7" fill="#f6d27a"/></svg>`;
let lastStamp=null;
function sparks(x,y){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const K=['#e2ae45','#f6d27a','#c0272d','#ffffff','#2f8a5c'];for(let i=0;i<18;i++){const e=document.createElement('span');e.className='spark';const a=Math.random()*Math.PI*2,r=50+Math.random()*80;e.style.cssText=`left:${x-5}px;top:${y-5}px;--k:${K[i%K.length]};--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r-20}px;width:${8+Math.random()*8}px;height:${8+Math.random()*8}px`;document.body.appendChild(e);setTimeout(()=>e.remove(),950)}}
let lastXY=[innerWidth/2,innerHeight/2];
addEventListener('pointerdown',e=>{lastXY=[e.clientX,e.clientY]},true);
const dv=(id,def='')=>id in S.drafts?S.drafts[id]:def;
const g=id=>String(S.drafts[id]??'').trim();
const clr=p=>{for(const k of Object.keys(S.drafts))if(k.startsWith(p))delete S.drafts[k]};
let tt;const toast=m=>{toastEl.textContent=m;toastEl.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>toastEl.classList.remove('show'),3200)};

/* ---------- komunikace se serverem ---------- */
async function api(method,url,body){
  let r;
  try{r=await fetch(url,{method,credentials:'same-origin',headers:{'Content-Type':'application/json','X-Vanoce':'1'},body:body?JSON.stringify(body):undefined})}
  catch(e){const err=new Error('Nejde se spojit se serverem. Jsi online?');err.net=true;throw err}
  let j={};try{j=await r.json()}catch(e){}
  if(!r.ok){const err=new Error(j.error||'Něco se nepovedlo.');err.status=r.status;err.auth=!!j.auth;throw err}
  return j;
}
const toMap=a=>Object.fromEntries((a||[]).map(x=>[x.id,x]));
async function loadPublic(){S.pub=await api('GET','/api/public')}
async function refresh(force){
  try{
    const j=await api('GET','/api/state'+(!force&&S.version!=null?'?v='+encodeURIComponent(S.version):''));
    if(!j.unchanged){S.version=j.version;S.me=j.me;S.members=toMap(j.members);S.items=toMap(j.items);S.claims=toMap(j.claims);S.notes=toMap(j.notes);S.settings=j.settings||{}}
    S.ready=true;S.loadErr='';
  }catch(e){
    if(e.auth||e.status===401){S.me=null;S.version=null;try{await loadPublic();S.ready=true;S.loadErr=''}catch(x){S.loadErr=x.message}}
    else if(!S.ready)S.loadErr=e.message;
  }
  later();
}
// zápis + obnovení stavu; chyby (třeba "mezitím to zabral někdo jiný") ukáže jako hlášku
async function w(method,url,body){
  if(S.busy)return false;S.busy=true;
  try{await api(method,url,body);return true}
  catch(e){if(e.auth){S.me=null;await loadPublic().catch(()=>{})}toast(e.message);return false}
  finally{S.busy=false;await refresh(true)}
}

const list=o=>Object.values(o);
const memberList=()=>list(S.members);
const manages=id=>!!id&&S.members[id]?.managedBy===S.me;
const canEditList=id=>id===S.me||manages(id);
const itemsOf=id=>list(S.items).filter(i=>i.owner===id).sort((a,b)=>(a.prio||2)-(b.prio||2)||(a.at||0)-(b.at||0));
const claimsOf=itemId=>list(S.claims).filter(c=>c.item===itemId).sort((a,b)=>(a.at||0)-(b.at||0));
const notesOf=itemId=>list(S.notes).filter(n=>n.item===itemId).sort((a,b)=>(a.at||0)-(b.at||0));
const plural=(n,a,b,c)=>n===1?a:n>=2&&n<=4?b:c;

/* ---------- zobrazení ---------- */
function nav(){
  const me=S.members[S.me];
  if(!S.ready||!me){navEl.innerHTML='';return}
  const t=[['family','Rodina'],['mine','Můj seznam'],['buys','Moje nákupy'],['profile','Můj profil']];
  if(me.admin)t.push(['admin','Správa rodiny']);
  const cur=S.view==='person'?'family':S.view==='profile'&&S.target&&S.target!==S.me?'admin':S.view;
  const snd=window.FX?.soundOn();
  navEl.innerHTML=t.map(([v,l])=>`<button data-act="nav" data-v="${v}"${cur===v?' aria-current="page"':''}>${l}</button>`).join('')
    +`<button class="snd" data-act="sound" aria-pressed="${!!snd}" aria-label="${snd?'Vypnout zvuky':'Zapnout zvuky'}" title="${snd?'Zvuky zapnuté':'Zvuky vypnuté'}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 2a1.5 1.5 0 0 1 1.5 1.5v.6A6 6 0 0 1 18 10v4.2l1.6 2.4a1 1 0 0 1-.8 1.6H5.2a1 1 0 0 1-.8-1.6L6 14.2V10a6 6 0 0 1 4.5-5.9v-.6A1.5 1.5 0 0 1 12 2zm-2.2 18h4.4a2.2 2.2 0 0 1-4.4 0z"/>${snd?'':'<path d="M3 3l18 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'}</svg></button>`
    +`<button class="out" data-act="logout">Odhlásit (${esc(me.name)})</button>`;
}
function heroStats(){
  const el=document.getElementById('hero-stats');if(!el||!window.FX)return;
  const cd=FX.countdown();
  let prog='';
  if(S.me&&S.members[S.me]){
    const its=list(S.items).filter(i=>i.owner!==S.me&&!i.removed);
    const taken=its.filter(i=>claimsOf(i.id).length).length, bought=its.filter(i=>claimsOf(i.id).some(c=>c.status==='bought')).length;
    if(its.length){const p=Math.round(taken/its.length*100),r=15,c=2*Math.PI*r;
      prog=`<span class="pill"><svg class="ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r}" stroke="#ffffff2a" stroke-width="5" fill="none"/><circle cx="20" cy="20" r="${r}" stroke="#f6d27a" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${(c*p/100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 20 20)"/></svg><span>Zabráno <b>${p} %</b> přání · koupeno ${bought} z ${its.length}</span></span>`}
  }
  el.innerHTML=`<span class="pill${cd.festive?' festive':''}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#f6d27a" d="M12 2l2.6 6.3L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.7z"/></svg><span>${esc(cd.text)}</span></span>${prog}`;
}

function login(){
  if(S.pinFor&&pubMember(S.pinFor)){
    return`<form class="pinpad" data-act="login">${av(S.pinFor,'lg')}<h2>Ahoj, ${esc(nm(S.pinFor))}</h2>
    <label for="pin">Zadej svůj PIN</label>
    <input class="in" id="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" value="${esc(dv('pin'))}">
    ${S.pinErr?`<p class="err">${esc(S.pinErr)}</p>`:''}
    <div class="row"><button class="btn ghost" type="button" data-act="unpick">Zpět</button><button class="btn pri" type="submit">Přihlásit</button></div></form>`;
  }
  const hs=[22,52,34,64,28,46,58,38];
  return`<h2>Kdo jsi?</h2><p class="lead">Klepni na svou ozdobu a zadej PIN. Na tomhle zařízení pak zůstaneš přihlášený.</p>
  <div class="hang">${S.pub.members.map((m,i)=>{const p=photoOf(m.id);return`<button class="orn" style="--h:${hs[i%hs.length]}px;--c:${col(m.color)}" data-act="pick" data-id="${esc(m.id)}"><span class="bulbs" aria-hidden="true"><i class="b${i%4}"></i><i class="b${(i+1)%4}"></i><i class="b${(i+2)%4}"></i><i class="b${(i+3)%4}"></i></span><span class="dangle"><span class="str"></span>${bauble(m.id,92)}</span><span class="nm">${esc(m.name)}</span></button>`}).join('')}</div>`;
}

function setup(){
  return`<h2>Založte rodinu</h2><p class="lead">Zatím tu nikdo není. Začni sebou: budeš správce a v sekci Správa rodiny pak přidáš ostatní.</p>
  <form class="form" data-act="setup">
    <label>Tvoje jméno<input class="in" id="su-name" value="${esc(dv('su-name'))}" autocomplete="off"></label>
    <label>PIN (4–6 číslic)<input class="in" id="su-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></label>
    <div class="wide"><button class="btn pri" type="submit">Založit rodinu</button></div>
  </form>`;
}

function tree(){
  const ml=memberList().sort((x,y)=>(y.id===S.me)-(x.id===S.me));   // přihlášený vždy na nejvyšší kouli
  const claimed=list(S.items).filter(i=>i.owner!==S.me&&!i.removed&&claimsOf(i.id).length);
  const hs=[30,18,40,26,22,36,16,32,24,20,38,28];
  const pos=FX.slots(Math.min(ml.length,21));
  const size=ml.length<=4?13.5:ml.length<=6?12:ml.length<=9?10.5:ml.length<=13?9.5:8.5;
  const orns=ml.slice(0,pos.length).map((m,i)=>{const [x,y]=pos[i],me=m.id===S.me;
    return`<button class="torn" style="left:${(x/6).toFixed(2)}%;top:${((y-34)/7).toFixed(2)}%;width:${size}%;--d:${(i*0.37%2).toFixed(2)}s;--c:${col(m.color)}" data-act="nav" data-v="${me?'mine':'person'}" data-id="${esc(m.id)}" aria-label="${me?'Můj seznam':'Přání pro '+esc(m.name)}"><span class="str"></span><span class="halo"></span>${bauble(m.id,64)}<span class="ttag" title="${esc(m.name)}">${me?'ty':esc(m.name.trim().split(/\s+/)[0])}</span></button>`}).join('');
  const n=claimed.length;
  return`<div class="tree"><div class="tree-stage">${FX.treeSvg()}${orns}<div class="under">${FX.giftsSvg(claimed.map(i=>col(S.members[i.owner]?.color)))}</div></div>
    <p class="tree-cap hand">${n?`Pod stromečkem ${n===1?'je':n<5?'jsou':'je'} už ${n} ${plural(n,'dárek','dárky','dárků')}`:'Pod stromečkem je zatím prázdno'}</p></div>`;
}

function family(){
  const others=memberList().filter(m=>m.id!==S.me);
  if(!others.length)return`<h2>Rodina</h2>${empty('Zatím jsi tu sám',S.members[S.me]?.admin?'Přidej ostatní v sekci Správa rodiny.':'Požádej správce, ať přidá ostatní.')}`;
  return`<div class="fam"><div class="fam-tree"><h2>Pro koho vybíráš?</h2><p class="lead">Klepni na ozdobu nebo na dárek a podívej se, co si kdo přeje.</p>${tree()}</div>
  <div class="fam-list"><h3>Seznamy</h3><div class="gifts">${others.map(m=>{
    const its=itemsOf(m.id).filter(i=>!i.removed);
    const taken=its.filter(i=>claimsOf(i.id).length).length, free=its.length-taken;
    const pct=its.length?Math.round(taken/its.length*100):0;
    return`<button class="gift" style="--c:${col(m.color)}" data-act="nav" data-v="person" data-id="${esc(m.id)}"><span class="lid">${bow()}</span><span class="box"><span class="name">${face(m.id,34)}${esc(m.name)}${manages(m.id)?'<span class="tag">spravuješ</span>':''}</span><span class="bar"><i style="width:${pct}%"></i></span><small>${its.length?`${taken} z ${its.length} zabráno · ${free} ${plural(free,'volné','volná','volných')}`:'Zatím bez přání'}</small></span></button>`}).join('')}</div></div></div>`;
}

function addForm(p,owner,secret){
  if(p!=='add'&&!S.openForm[p])return`<button class="btn ${secret?'':'gold'}" style="margin:12px 0 18px" data-act="open-form" data-p="${p}">+ ${secret?'Přidat tajný nápad':'Přidat přání na seznam'}</button>`;
  return`<form class="form" data-act="add" data-p="${p}" data-owner="${esc(owner)}" data-secret="${secret?1:0}">
  <div class="form-title">${secret?'Nový tajný nápad':owner===S.me?'Nové přání':'Nové přání na tento seznam'}</div>
  <p class="hint wide">Stačí vložit odkaz z e-shopu: název, obrázek a cenu se pokusíme doplnit sami.</p>
  <label class="wide">${secret?'Nápad na dárek':'Co si přeješ'} (nebo jen odkaz)<input class="in" id="${p}-title" value="${esc(dv(p+'-title'))}" autocomplete="off" maxlength="200"></label>
  <label>Odkaz (nepovinné)<input class="in" id="${p}-link" inputmode="url" placeholder="https://…" value="${esc(dv(p+'-link'))}" autocomplete="off"></label>
  <label>Cena v Kč (nepovinné)<input class="in" id="${p}-price" inputmode="numeric" value="${esc(dv(p+'-price'))}" autocomplete="off"></label>
  ${secret?'':`<label>Jak moc<select class="in" id="${p}-prio">${[1,2,3].map(n=>`<option value="${n}"${+dv(p+'-prio',2)===n?' selected':''}>${PRIO[n]}</option>`).join('')}</select></label>`}
  <label class="wide">Poznámka (velikost, barva, varianta…)<input class="in" id="${p}-note" value="${esc(dv(p+'-note'))}" autocomplete="off" maxlength="500"></label>
  <div class="wide row"><button class="btn pri" type="submit">${secret?'Přidat tajný nápad':'Přidat přání'}</button>${p!=='add'?`<button class="btn ghost" type="button" data-act="close-form" data-p="${p}">Zavřít</button>`:''}</div></form>`;
}

function editCard(it){
  const p='ed-'+it.id;
  return`<form class="item form" data-act="save" data-id="${esc(it.id)}">
  <label class="wide">Název<input class="in" id="${p}-title" value="${esc(dv(p+'-title',it.title))}" maxlength="200"></label>
  <label>Odkaz<input class="in" id="${p}-link" inputmode="url" value="${esc(dv(p+'-link',it.link||''))}"></label>
  <label>Cena v Kč<input class="in" id="${p}-price" inputmode="numeric" value="${esc(dv(p+'-price',it.price??''))}"></label>
  ${it.secret?'':`<label>Jak moc<select class="in" id="${p}-prio">${[1,2,3].map(n=>`<option value="${n}"${+dv(p+'-prio',it.prio||2)===n?' selected':''}>${PRIO[n]}</option>`).join('')}</select></label>`}
  <label class="wide">Poznámka<input class="in" id="${p}-note" value="${esc(dv(p+'-note',it.note||''))}" maxlength="500"></label>
  <div class="wide row"><button class="btn pri" type="submit">Uložit změny</button><button class="btn ghost" type="button" data-act="cancel-edit" data-id="${esc(it.id)}">Zrušit</button></div></form>`;
}

function itemCard(it){
  const isOwner=it.owner===S.me, revealed=!!S.settings.revealed;
  const cl=claimsOf(it.id);   // server majiteli rezervace vůbec nepošle (dokud se neodhalí)
  const mine=cl.find(c=>c.member===S.me);
  const taken=!isOwner&&cl.length>0;
  const canEdit=it.secret?it.addedBy===S.me:canEditList(it.owner);
  if(S.editing===it.id&&canEdit&&!it.removed)return editCard(it);
  const id=esc(it.id);
  const st=taken?(cl.some(c=>c.status==='bought')?'bought':'plan'):'';
  const pop=taken&&lastStamp===it.id;if(pop)lastStamp=null;
  const img=it.image&&/^\/previews\/[\w-]+\.(webp|jpg|png|gif)$/.test(it.image)?it.image:'';
  let h=`<article class="item${taken?' taken':''}${img?' has-img':''}">${img?`<span class="thumb"><img src="${esc(img)}" alt="" loading="lazy"></span>`:''}<span class="string" aria-hidden="true"></span>${st?`<span class="stamp ${st}${pop?' pop':''}">${st==='bought'?'Koupeno':'Zabráno'}</span>`:''}<div class="top"><span class="t hand">${esc(it.title)}</span><span class="row">${it.secret?'':`<span class="prio p${it.prio||2}">${(it.prio||2)===1?heart:''}${PRIO[it.prio||2]}</span>`}${it.price!=null?`<span class="price">${kc(it.price)}</span>`:''}</span></div>`;
  if(it.note)h+=`<p class="note">${esc(it.note)}</p>`;
  const tags=[];
  if(it.secret)tags.push(`<span class="chip secret"><span class="dot"></span>Tajný nápad</span><span class="from">přidal(a) ${esc(nm(it.addedBy))}</span>`);
  if(it.link&&/^https?:\/\//i.test(it.link))tags.push(`<a href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">Otevřít odkaz ↗</a>`);
  if(isOwner&&revealed&&cl.length)tags.push(`<span class="from">daruje ${cl.map(c=>esc(nm(c.member))).join(' a ')}</span>`);
  if(!isOwner)cl.forEach((c,i)=>tags.push(`<span class="chip ${c.status==='bought'?'bought':'plan'}"><span class="dot"></span>${esc(nm(c.member))}: ${c.status==='bought'?'koupeno':'plánuje koupit'}${i?' · přidal(a) se':''}</span>`));
  if(tags.length)h+=`<div class="row">${tags.join('')}</div>`;
  if(it.removed)h+=`<div class="warn">${esc(nm(it.owner))} tohle ze seznamu stáhl(a). Ty to máš zabrané, tak se rozhodni, co s tím.</div>`;
  else if(mine&&(it.editedAt||0)>(mine.seen||0))h+=`<div class="warn row" style="justify-content:space-between">Přání se změnilo po tom, co sis ho zabral(a). Zkontroluj detaily.<button class="btn sm" data-act="seen" data-id="${esc(mine.id)}">Rozumím</button></div>`;
  const b=[];
  if(!isOwner){
    if(it.removed){if(mine)b.push(`<button class="btn sm" data-act="unclaim" data-id="${esc(mine.id)}">Odebrat z mých nákupů</button>`)}
    else if(!mine){
      if(!cl.length)b.push(`<button class="btn sm gold" data-act="claim" data-id="${id}" data-s="plan">Plánuju koupit</button>`,`<button class="btn sm pri" data-act="claim" data-id="${id}" data-s="bought">Mám koupeno</button>`);
      else b.push(`<button class="btn sm" data-act="claim" data-id="${id}" data-s="plan" data-join="1">Přidat se ke společnému dárku</button>`);
    }else{
      b.push(mine.status==='plan'?`<button class="btn sm pri" data-act="status" data-id="${esc(mine.id)}" data-s="bought">Mám koupeno</button>`:`<button class="btn sm" data-act="status" data-id="${esc(mine.id)}" data-s="plan">Vrátit na „plánuju“</button>`);
      b.push(`<button class="btn sm ghost" data-act="unclaim" data-id="${esc(mine.id)}">Zrušit zabrání</button>`);
    }
  }
  if(canEdit&&!it.removed)b.push(`<button class="btn sm ghost" data-act="edit" data-id="${id}">Upravit</button>`,`<button class="btn sm ghost danger" data-act="remove" data-id="${id}">Odebrat</button>`);
  if(!isOwner){const n=notesOf(it.id).length;b.push(`<button class="btn sm ghost" data-act="toggle-notes" data-id="${id}" aria-expanded="${!!S.openNotes[it.id]}">Poznámky pro ostatní${n?` (${n})`:''}</button>`)}
  if(b.length)h+=`<div class="actions">${b.join('')}</div>`;
  if(!isOwner&&S.openNotes[it.id]){
    h+=`<div class="notes"><div class="stickies">${notesOf(it.id).map((n,i)=>`<div class="sticky" style="--rot:${[-2.5,1.8,-1,2.6][i%4]}deg"><span class="hand">${esc(n.text)}</span><small>${esc(nm(n.by))}</small>${n.by===S.me?`<button class="x" data-act="del-note" data-id="${esc(n.id)}" aria-label="Smazat poznámku">×</button>`:''}</div>`).join('')||`<p class="hint">Zatím žádný lísteček. ${esc(nm(it.owner))} poznámky neuvidí.</p>`}</div>
    <form data-act="note" data-id="${id}"><input class="in" id="note-${id}" value="${esc(dv('note-'+it.id))}" aria-label="Nová poznámka" autocomplete="off" maxlength="500"><button class="btn sm" type="submit">Přilepit lísteček</button></form></div>`;
  }
  return h+'</article>';
}

function person(id){
  const m=S.members[id];
  if(!m||id===S.me){S.view=id===S.me?'mine':'family';return id===S.me?mine():family()}
  const free=i=>!claimsOf(i.id).length||claimsOf(i.id).some(c=>c.member===S.me);
  const its=itemsOf(id).filter(i=>!S.onlyFree||free(i));
  const wishes=its.filter(i=>!i.secret), secrets=its.filter(i=>i.secret);
  let h=`<button class="btn ghost" data-act="nav" data-v="family">← Celá rodina</button>
  <div class="who">${av(id,'lg')}<div><span class="for">přání pro</span><h2>${esc(m.name)}</h2></div><div class="seg" role="group" aria-label="Filtr"><button data-act="free" data-v="0" aria-pressed="${!S.onlyFree}">Všechno</button><button data-act="free" data-v="1" aria-pressed="${S.onlyFree}">Jen volné</button></div></div>
  <p class="lead">Zabrané věci jsou přeškrtnuté. ${esc(m.name)} u sebe neuvidí, co je zabrané, ani poznámky a tajné nápady.</p>`;
  if(manages(id))h+=`<div class="msg">Tenhle seznam spravuješ ty, takže sem můžeš přidávat a upravovat přání.</div>${addForm('a'+id,id,false)}`;
  h+=wishes.length?`<div class="list${S.rise?' rise':''}">${wishes.map((it,i)=>itemCard(it).replace('<article ',`<article style="--i:${i}" `)).join('')}</div>`:(S.onlyFree?empty('Všechno je zabrané','Tady už nikdo nic nepotřebuje. Zkus tajné nápady níž.','cat'):empty('Zatím prázdno',esc(m.name)+' si zatím nic nenapsal(a). Zkus tajný nápad.'));
  h+=`<h3>Tajné nápady</h3><p class="lead">Dárky, které si nenapsal(a), ale mohly by udělat radost. Vidí je jen ostatní.</p>`;
  if(secrets.length)h+=`<div class="list">${secrets.map(itemCard).join('')}</div>`;
  return h+addForm('s'+id,id,true);
}

function mine(){
  const revealed=!!S.settings.revealed;
  const its=itemsOf(S.me).filter(i=>!i.removed);
  return`<div class="who">${av(S.me,'lg')}<div><span class="for">moje přání</span><h2>${esc(nm(S.me))}</h2></div></div><p class="lead">${revealed?'Dárky jsou odhalené: vidíš, kdo ti co dal, i tajné nápady.':'Ostatní tu uvidí, co si přeješ. Co ti kdo kupuje, se nedozvíš.'}</p>
  ${addForm('add',S.me,false)}
  ${its.length?`<div class="list">${its.map(itemCard).join('')}</div>`:empty('Tvůj seznam je prázdný','Sob už čeká na dopis. Napiš první přání do formuláře nahoře.','reindeer')}`;
}

function buys(){
  const my=list(S.claims).filter(c=>c.member===S.me&&S.items[c.item]);
  if(!my.length)return`<h2>Moje nákupy</h2>${empty('Pytel je zatím prázdný','Otevři seznam někoho z rodiny a zaber si dárek.','elf')}`;
  const by={};my.forEach(c=>{const o=S.items[c.item].owner;(by[o]=by[o]||[]).push(c)});
  let total=0,bought=0;
  const groups=Object.entries(by).map(([o,cs])=>{
    let sub=0;
    const rows=cs.map(c=>{const it=S.items[c.item];sub+=it.price||0;if(c.status==='bought')bought++;
      const others=claimsOf(c.item).filter(x=>x.member!==S.me).map(x=>nm(x.member));
      return`<div class="item"><div class="top"><span class="t">${esc(it.title)}</span><span class="row"><span class="chip ${c.status==='bought'?'bought':'plan'}">${c.status==='bought'?'koupeno':'plánuju'}</span>${it.price!=null?`<span class="price">${kc(it.price)}</span>`:''}</span></div>${others.length?`<p class="note">Společně s: ${others.map(esc).join(', ')}</p>`:''}${it.removed?'<div class="warn">Staženo ze seznamu.</div>':''}</div>`}).join('');
    total+=sub;
    return`<h3 class="grp">${av(o)} ${esc(nm(o))}</h3><div class="list">${rows}</div><div class="sum"><span>Celkem</span><span>${kc(sub)}</span></div>`}).join('');
  return`<h2>Moje nákupy</h2><p class="lead">Vidíš jen ty. U společných dárků je uvedená plná cena.</p>
  <div class="stats"><div class="stat"><div class="big">${kc(total)}</div><small>orientačně celkem</small></div><div class="stat"><div class="big" style="color:var(--pine2)">${bought} z ${my.length}</div><small>už koupeno</small></div></div>${groups}`;
}

function admin(){
  const me=S.members[S.me];if(!me?.admin){S.view='family';return family()}
  const ml=memberList();
  const mgrOpts=(sel,except)=>`<option value="">Nikdo, píše si sám</option>`+ml.filter(m=>m.id!==except).map(m=>`<option value="${esc(m.id)}"${sel===m.id?' selected':''}>${esc(m.name)}</option>`).join('');
  return`<h2>Správa rodiny</h2><p class="lead">Přidávej členy, měň PINy a nastav, kdo komu spravuje seznam (třeba rodič malému dítěti). Změna PINu dotyčného odhlásí ze všech zařízení.</p>
  <div class="list">${ml.map(m=>`<div class="mrow">${av(m.id)}<div><b>${esc(m.name)}</b>${m.id===S.me?' <span class="tag">ty</span>':''}${m.admin?' <span class="tag">správce</span>':''}
    <div class="row" style="margin-top:6px">${COLORS.map(c=>`<button class="sw" style="background:${c}" data-act="color" data-id="${esc(m.id)}" data-c="${c}" aria-pressed="${m.color===c}" aria-label="Barva ${c}"></button>`).join('')}</div></div>
    <div class="ctl">
      <label>Seznam spravuje<select class="in" id="mgr-${esc(m.id)}" data-chg="mgr" data-id="${esc(m.id)}">${mgrOpts(m.managedBy||'',m.id)}</select></label>
      <form class="pinrow" data-act="reset-pin" data-id="${esc(m.id)}"><input class="in" id="rp-${esc(m.id)}" type="password" inputmode="numeric" maxlength="6" placeholder="nový PIN" aria-label="Nový PIN pro ${esc(m.name)}" autocomplete="new-password"><button class="btn" type="submit">Změnit PIN</button></form>
      <div class="row"><button class="btn sm" data-act="nav" data-v="profile" data-id="${esc(m.id)}">Profil, barva a fotka</button><label class="chk"><input type="checkbox" id="adm-${esc(m.id)}" data-chg="admin" data-id="${esc(m.id)}"${m.admin?' checked':''}> Správce</label>${m.id!==S.me?`<button class="btn ghost danger" data-act="del-member" data-id="${esc(m.id)}">Odebrat člena</button>`:''}</div>
    </div></div>`).join('')}</div>
  <h3>Přidat člena</h3>
  <form class="form" data-act="add-member">
    <label>Jméno<input class="in" id="nm-name" value="${esc(dv('nm-name'))}" autocomplete="off" maxlength="60"></label>
    <label>PIN (4–6 číslic)<input class="in" id="nm-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></label>
    <label>Seznam spravuje<select class="in" id="nm-mgr">${mgrOpts(dv('nm-mgr',''),null)}</select></label>
    <label class="chk" style="align-self:center"><input type="checkbox" id="nm-admin"${dv('nm-admin',false)?' checked':''}> Správce</label>
    <div class="wide"><button class="btn pri" type="submit">Přidat do rodiny</button></div>
  </form>
  <h3>Po Vánocích</h3>
  <div class="reveal"><label class="chk"><input type="checkbox" id="reveal" data-chg="reveal"${S.settings.revealed?' checked':''}> Odhalit dárky: každý u sebe uvidí, kdo mu co dal, i tajné nápady. Zapni až po rozbalení.</label></div>`;
}

function profile(){
  const me=S.members[S.me];
  const id=S.target&&S.members[S.target]?S.target:S.me, m=S.members[id], self=id===S.me;
  if(!self&&!me?.admin){S.view='family';return family()}
  const iid=esc(id);
  let photo;
  if(S.crop&&S.crop.for===id){
    photo=`<div class="cropbox"><canvas id="crop" width="560" height="560" aria-label="Náhled fotky, táhni pro posunutí"></canvas></div>
    <label>Přiblížení<input type="range" id="crop-zoom" min="1" max="4" step="0.01" value="${S.crop.zoom}"></label>
    <p class="hint">Táhni fotku prstem nebo myší, aby obličej seděl do kolečka.</p>
    <div class="row"><button class="btn pri" data-act="photo-save" data-id="${iid}">Uložit fotku</button><button class="btn ghost" data-act="photo-cancel">Zrušit</button></div>`;
  }else{
    photo=`<div class="pf-big">${face(id,150)}</div>
    <div class="row" style="justify-content:center"><label class="btn gold file">${m.photo?'Vyměnit fotku':'Nahrát fotku'}<input type="file" id="photo-file" accept="image/*" data-id="${iid}"></label>${m.photo?`<button class="btn ghost danger" data-act="photo-del" data-id="${iid}">Odebrat fotku</button>`:''}</div>
    <p class="hint" style="text-align:center">Fotka se ořízne do kolečka a ukáže se v ozdobě při přihlášení i u dárků.</p>`;
  }
  return`${self?'':`<button class="btn ghost" data-act="nav" data-v="admin">← Správa rodiny</button>`}
  <div class="who">${av(id,'lg')}<div><span class="for">${self?'můj profil':'profil'}</span><h2>${esc(m.name)}</h2></div></div>
  <div class="pf">
    <section class="card pf-photo"><h3>Fotka</h3>${photo}</section>
    <div class="pf-side">
      <section class="card"><h3>Barva ozdoby</h3>
        <div class="colorpick">
          <div class="cp-prev" id="cp-prev">${bauble(id,96)}</div>
          <div class="cp-ctl">
            <label>Odstín<input type="range" class="hue" id="cp-hue" min="0" max="359" step="1" value="${S.pick?.id===id?S.pick.h:hexHue(m.color)}" data-id="${iid}"></label>
            <div class="row">
              ${[0,25,45,140,175,210,265,320].map(h=>`<button class="sw" type="button" style="background:${hslHex(h,62,42)}" data-act="cp-preset" data-id="${iid}" data-h="${h}" aria-label="Odstín ${h}°"></button>`).join('')}
              <label class="cp-any" title="Úplně libovolná barva">Vlastní<input type="color" id="cp-any" data-id="${iid}" value="${esc(S.pick?.id===id?S.pick.hex:m.color)}"></label>
            </div>
            <div class="row"><button class="btn pri" type="button" data-act="cp-save" data-id="${iid}">Uložit barvu</button><button class="btn ghost" type="button" data-act="cp-reset"${S.pick?.id===id?'':' hidden'}>Vrátit</button></div>
          </div>
        </div>
      </section>
      <form class="card" data-act="pf-name" data-id="${iid}"><h3>Jméno</h3>
        <label>Jak se má zobrazovat<input class="in" id="pf-name-${iid}" value="${esc(dv('pf-name-'+id,m.name))}" maxlength="60" autocomplete="off"></label>
        <div><button class="btn pri" type="submit">Uložit jméno</button></div></form>
      <form class="card" data-act="pf-pin" data-id="${iid}"><h3>PIN</h3>
        ${self?`<label>Současný PIN<input class="in" id="pf-cur" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password"></label>`:`<p class="hint">Jako správce nastavuješ nový PIN bez znalosti starého. ${esc(m.name)} se tím odhlásí ze všech zařízení.</p>`}
        <label>Nový PIN (4–6 číslic)<input class="in" id="pf-new" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></label>
        <label>Nový PIN znovu<input class="in" id="pf-new2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></label>
        <div><button class="btn pri" type="submit">Změnit PIN</button></div></form>
    </div>
  </div>`;
}

/* ---------- ořez fotky ---------- */
function cropGeo(size){
  const c=S.crop,iw=c.img.naturalWidth,ih=c.img.naturalHeight;
  const sc=Math.max(size/iw,size/ih)*c.zoom,w=iw*sc,h=ih*sc,k=size/280;
  const mx=(w-size)/2/k,my=(h-size)/2/k;
  c.ox=Math.max(-mx,Math.min(mx,c.ox));c.oy=Math.max(-my,Math.min(my,c.oy));
  return{w,h,x:(size-w)/2+c.ox*k,y:(size-h)/2+c.oy*k};
}
function paintCrop(ctx,size){const g=cropGeo(size);ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.imageSmoothingQuality='high';ctx.drawImage(S.crop.img,g.x,g.y,g.w,g.h)}
function drawCrop(){const cv=document.getElementById('crop');if(cv&&S.crop)paintCrop(cv.getContext('2d'),cv.width)}
function loadPhoto(file,forId){
  if(!file)return;
  if(!/^image\//.test(file.type))return toast('Tohle není obrázek.');
  if(file.size>30e6)return toast('Fotka je moc velká (max. 30 MB).');
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{if(S.crop?.url)URL.revokeObjectURL(S.crop.url);S.crop={img,url,zoom:1,ox:0,oy:0,for:forId};render()};
  img.onerror=()=>{URL.revokeObjectURL(url);toast('Tenhle formát fotky neumím přečíst. Zkus JPG nebo PNG.')};
  img.src=url;
}
let drag=null;
document.addEventListener('pointerdown',e=>{if(e.target.id==='crop'&&S.crop){drag={x:e.clientX,y:e.clientY};e.target.setPointerCapture?.(e.pointerId)}});
document.addEventListener('pointermove',e=>{if(!drag)return;const cv=document.getElementById('crop');if(!cv)return;const f=280/cv.clientWidth;S.crop.ox+=(e.clientX-drag.x)*f;S.crop.oy+=(e.clientY-drag.y)*f;drag={x:e.clientX,y:e.clientY};drawCrop()});
for(const ev of['pointerup','pointercancel'])document.addEventListener(ev,()=>{drag=null});
document.addEventListener('input',e=>{if(e.target.id==='crop-zoom'&&S.crop){S.crop.zoom=+e.target.value;drawCrop()}
  if(e.target.id==='cp-hue'){const h=+e.target.value;setPick(e.target.dataset.id,h,hslHex(h,62,42))}
  if(e.target.id==='cp-any'){setPick(e.target.dataset.id,hexHue(e.target.value),e.target.value)}});
function setPick(id,h,hex){
  S.pick={id,h,hex};const m=S.members[id];if(!m)return;
  const prev=document.getElementById('cp-prev');if(prev){const keep=m.color;m.color=hex;prev.innerHTML=bauble(id,96);m.color=keep}
  const any=document.getElementById('cp-any');if(any&&any!==document.activeElement)any.value=hex;
  const rs=document.querySelector('[data-act=cp-reset]');if(rs)rs.hidden=false;
  const hu=document.getElementById('cp-hue');if(hu&&hu!==document.activeElement)hu.value=h;
}

function render(){
  const f=document.activeElement, fid=f&&f.id&&app.contains(f)?f.id:null;
  let sel=null;try{if(fid&&f.selectionStart!=null)sel=[f.selectionStart,f.selectionEnd]}catch(e){}
  nav();
  let h;
  if(!S.ready)h=S.loadErr?`<div class="msg">${esc(S.loadErr)} <button class="btn sm" data-act="retry">Zkusit znovu</button></div>`:'<p class="lead">Načítám rodinu…</p>';
  else if(!S.me)h=S.pub.setupNeeded?setup():login();
  else h=({family,mine,buys,admin,profile,person:()=>person(S.target)}[S.view]||family)();
  if(S.confirm)h+=`<div class="ov" role="dialog" aria-modal="true"><div class="dlg"><p style="margin:0;font-weight:700">${esc(S.confirm.text)}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="confirm-no">Zpět</button><button class="btn pri" data-act="confirm-yes">Ano, odebrat</button></div></div></div>`;
  app.innerHTML=h;
  if(fid){const e=document.getElementById(fid);if(e){e.focus();try{sel&&e.setSelectionRange(...sel)}catch(x){}}}
  if(S.confirm)app.querySelector('[data-act=confirm-yes]')?.focus();
  drawCrop();heroStats();
  if(S.rise){S.rise=false}
}
let raf=0;const later=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;render()})};
const ask=(text,fn)=>{S.confirm={text,fn};render()};

/* ---------- akce ---------- */
async function act(a,d){
  switch(a){
  case 'retry':S.loadErr='';render();boot();break;
  case 'sound':{const on=FX.toggleSound();nav();toast(on?'Zvuky zapnuté.':'Zvuky vypnuté.');break}
  case 'nav':if(S.crop){URL.revokeObjectURL(S.crop.url);S.crop=null}S.pick=null;
    if(d.v==='person'&&S.view==='family'&&S.members[d.id]){FX.unwrap(col(S.members[d.id].color));S.rise=true}
    S.view=d.v;S.target=d.id||null;S.editing=null;render();scrollTo(0,0);break;
  case 'pick':{
    const orn=document.querySelector(`.orn[data-id="${CSS.escape(d.id)}"]`),hang=orn?.closest('.hang');
    if(orn&&!FX.reduced()){orn.classList.add('chosen');hang.classList.add('party');await new Promise(r=>setTimeout(r,650))}
    S.pinFor=d.id;S.pinErr='';delete S.drafts.pin;render();document.getElementById('pin')?.focus();break}
  case 'unpick':S.pinFor=null;render();break;
  case 'login':{
    try{await api('POST','/api/login',{id:S.pinFor,pin:String(S.drafts.pin||'')});S.pinFor=null;S.view='family';delete S.drafts.pin;await refresh(true)}
    catch(e){S.pinErr=e.message;S.drafts.pin='';render();document.getElementById('pin')?.focus()}break}
  case 'logout':await api('POST','/api/logout').catch(()=>{});S.me=null;S.version=null;S.pinFor=null;S.view='family';await loadPublic().catch(()=>{});render();break;
  case 'setup':{const n=g('su-name'),p=g('su-pin');if(!n)return toast('Napiš své jméno.');if(!/^\d{4,6}$/.test(p))return toast('PIN má mít 4 až 6 číslic.');
    try{await api('POST','/api/setup',{name:n,pin:p});clr('su-');S.view='admin';await refresh(true);toast('Rodina založena. Teď přidej ostatní.')}catch(e){toast(e.message);await loadPublic().catch(()=>{});render()}break}
  case 'add':{const p=d.p,secret=d.secret==='1',t=g(p+'-title');if(!t&&!g(p+'-link'))return toast(secret?'Napiš nápad nebo vlož odkaz.':'Napiš, co si přeješ, nebo vlož odkaz.');
    if(g(p+'-link'))[3000,7000,12000].forEach(ms=>setTimeout(()=>refresh(),ms));
    if(await w('POST','/api/items',{owner:d.owner,secret,title:t,link:g(p+'-link'),price:g(p+'-price'),prio:+(S.drafts[p+'-prio']||2),note:g(p+'-note')})){clr(p+'-');S.openForm[p]=false;render();toast(secret?'Tajný nápad přidán.':'Přání přidáno.')}break}
  case 'free':S.onlyFree=d.v==='1';render();break;
  case 'close-form':S.openForm[d.p]=false;render();break;
  case 'open-form':S.openForm[d.p]=true;render();document.getElementById(d.p+'-title')?.focus();break;
  case 'edit':S.editing=d.id;render();document.getElementById('ed-'+d.id+'-title')?.focus();break;
  case 'cancel-edit':clr('ed-'+d.id);S.editing=null;render();break;
  case 'save':{const it=S.items[d.id];if(!it)return;const p='ed-'+d.id+'-';const v=(k,def)=>(p+k) in S.drafts?String(S.drafts[p+k]).trim():def;
    const t=v('title',it.title);if(!t)return toast('Název nesmí být prázdný.');
    if(await w('PATCH','/api/items/'+encodeURIComponent(d.id),{title:t,link:v('link',it.link||''),price:v('price',it.price??''),prio:+v('prio',it.prio||2),note:v('note',it.note||'')})){clr(p);S.editing=null;render();toast('Uloženo.')}break}
  case 'remove':{const it=S.items[d.id];if(!it)return;ask(`Odebrat „${it.title}“?`,()=>w('DELETE','/api/items/'+encodeURIComponent(d.id)));break}
  case 'claim':{const xy=lastXY;lastStamp=d.id;if(await w('POST','/api/claims',{item:d.id,status:d.s,join:d.join==='1'})){FX.bell();setTimeout(FX.thud,380);if(d.s==='bought')sparks(...xy);toast(d.join==='1'?'Přidal(a) ses ke společnému dárku.':d.s==='bought'?'Hotovo, máš koupeno!':'Zabráno, nikdo jiný to už nekoupí.')}else lastStamp=null;break}
  case 'status':{const xy=lastXY;const c=S.claims[d.id];if(c)lastStamp=c.item;if(await w('PATCH','/api/claims/'+encodeURIComponent(d.id),{status:d.s})){FX.thud();if(d.s==='bought')sparks(...xy)}break}
  case 'seen':await w('PATCH','/api/claims/'+encodeURIComponent(d.id),{seen:true});break;
  case 'unclaim':await w('DELETE','/api/claims/'+encodeURIComponent(d.id));break;
  case 'toggle-notes':S.openNotes[d.id]=!S.openNotes[d.id];render();break;
  case 'note':{const t=g('note-'+d.id);if(!t)return;if(await w('POST','/api/notes',{item:d.id,text:t})){clr('note-'+d.id);render()}break}
  case 'del-note':await w('DELETE','/api/notes/'+encodeURIComponent(d.id));break;
  case 'color':await w('PATCH','/api/members/'+encodeURIComponent(d.id),{color:d.c});break;
  case 'reset-pin':{const p=g('rp-'+d.id);if(!/^\d{4,6}$/.test(p))return toast('PIN má mít 4 až 6 číslic.');if(await w('PATCH','/api/members/'+encodeURIComponent(d.id),{pin:p})){clr('rp-'+d.id);render();toast('PIN změněn.')}break}
  case 'add-member':{const n=g('nm-name'),p=g('nm-pin');if(!n)return toast('Napiš jméno.');if(!/^\d{4,6}$/.test(p))return toast('PIN má mít 4 až 6 číslic.');
    if(await w('POST','/api/members',{name:n,pin:p,managedBy:S.drafts['nm-mgr']||'',admin:!!S.drafts['nm-admin']})){clr('nm-');render();toast(n+' je v rodině.')}break}
  case 'del-member':{const m=S.members[d.id];if(!m)return;ask(`Odebrat ${m.name} z rodiny? Smaže se i jeho/její seznam a zabrané dárky.`,()=>w('DELETE','/api/members/'+encodeURIComponent(d.id)));break}
  case 'photo-cancel':URL.revokeObjectURL(S.crop.url);S.crop=null;render();break;
  case 'photo-save':{
    const cv=document.createElement('canvas');cv.width=cv.height=320;paintCrop(cv.getContext('2d'),320);
    let data=cv.toDataURL('image/webp',.86);if(!data.startsWith('data:image/webp'))data=cv.toDataURL('image/jpeg',.88);
    if(await w('PATCH','/api/profile/'+encodeURIComponent(d.id),{photo:data})){URL.revokeObjectURL(S.crop.url);S.crop=null;render();toast('Fotka uložena.')}break}
  case 'photo-del':ask('Odebrat fotku z profilu?',async()=>{if(await w('PATCH','/api/profile/'+encodeURIComponent(d.id),{photo:null}))toast('Fotka odebrána.')});break;
  case 'pf-name':{const n=g('pf-name-'+d.id);if(!n)return toast('Jméno nesmí být prázdné.');if(await w('PATCH','/api/profile/'+encodeURIComponent(d.id),{name:n})){clr('pf-name-');render();toast('Jméno uloženo.')}break}
  case 'pf-pin':{const self=d.id===S.me,nw=g('pf-new'),nw2=g('pf-new2');
    if(!/^\d{4,6}$/.test(nw))return toast('Nový PIN má mít 4 až 6 číslic.');if(nw!==nw2)return toast('Nové PINy se neshodují.');
    const body={pin:nw};if(self)body.currentPin=g('pf-cur');
    const ok=await w('PATCH','/api/profile/'+encodeURIComponent(d.id),body);clr('pf-cur');clr('pf-new');render();if(ok)toast('PIN změněn.');break}
  case 'cp-preset':setPick(d.id,+d.h,hslHex(+d.h,62,42));break;
  case 'cp-reset':S.pick=null;render();break;
  case 'cp-save':{if(!S.pick||S.pick.id!==d.id)return toast('Nejdřív vyber barvu.');if(await w('PATCH','/api/profile/'+encodeURIComponent(d.id),{color:S.pick.hex})){S.pick=null;render();toast('Barva uložena.')}break}
  case 'confirm-no':S.confirm=null;render();break;
  case 'confirm-yes':{const fn=S.confirm?.fn;S.confirm=null;render();if(fn)await fn();break}
  }
}

async function chg(k,el){
  const id=el.dataset.id;
  if(k==='free'){S.onlyFree=el.checked;render();return}
  if(k==='mgr')await w('PATCH','/api/members/'+encodeURIComponent(id),{managedBy:el.value});
  if(k==='admin')await w('PATCH','/api/members/'+encodeURIComponent(id),{admin:el.checked});
  if(k==='reveal')await w('PATCH','/api/settings',{revealed:el.checked});
}

document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.tagName==='FORM')return;e.preventDefault();act(b.dataset.act,b.dataset)});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;if(f.dataset.act)act(f.dataset.act,f.dataset)});
const keep=e=>{const t=e.target;if(t.id&&app.contains(t))S.drafts[t.id]=t.type==='checkbox'?t.checked:t.value};
document.addEventListener('input',keep);
document.addEventListener('change',e=>{if(e.target.id==='photo-file'){loadPhoto(e.target.files?.[0],e.target.dataset.id);e.target.value='';return}keep(e);if(e.target.dataset?.chg)chg(e.target.dataset.chg,e.target)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.confirm){S.confirm=null;render()}});

/* ---------- start + průběžné obnovování ---------- */
async function boot(){
  await refresh(true);
  if(!S.me&&!S.ready){try{await loadPublic();S.ready=true;S.loadErr=''}catch(e){S.loadErr=e.message}render()}
}
setInterval(()=>{if(!document.hidden&&S.me)refresh()},20000);
FX.setSky();setInterval(()=>{FX.setSky();heroStats()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.me)refresh()});
boot();
}
