/* ============================================================
   Bezel — main application.
   Ties together storage, capabilities, themes, navigation.
   ============================================================ */

import { Store } from './storage.js';
import { Caps, DEVICE_CATALOG } from './capabilities.js';
import { iconSvg, appGlyph, pictureFor, backdropFor, catalogEntry } from './icons.js';
import { resolveTheme, applyTheme } from './themes.js';
import { Nav } from './nav.js';
import { Updater } from './update.js';
import { BEZEL_VERSION } from './version.js';

/* ---------- tiny DOM helper ---------- */
function el(tag, attrs={}, children=[]){
  const n = document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(v===null || v===undefined) continue;
    if(k==='class') n.className = v;
    else if(k==='html') n.innerHTML = v;
    else if(k==='fid') n.dataset.fid = v;            // stable id so focus survives re-renders
    else if(k.startsWith('on') && typeof v==='function') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  (Array.isArray(children)?children:[children]).forEach(c=>{
    if(c==null) return;
    n.appendChild(typeof c==='string' ? document.createTextNode(c) : c);
  });
  return n;
}
const $ = sel => document.querySelector(sel);
const pad = n => String(n).padStart(2,'0');

/* ---------- state ---------- */
let INPUTS = [];
let APPS = [];
let THEME = null;

/* ---------- theme + clock ---------- */
function refreshTheme(){
  THEME = resolveTheme(Store.all(), new Date());
  applyTheme(THEME);
  const chip = $('#themechip'); if(chip) chip.textContent = THEME.label.toUpperCase();
}

function tickClock(){
  const d = new Date(), cfg = Store.all();
  const h = d.getHours(), m = d.getMinutes();
  let t;
  if(cfg.show24h){ t = `${pad(h)}:${pad(m)}`; }
  else { const ap = h<12?'AM':'PM'; let hh=h%12; if(hh===0) hh=12; t = `${hh}:${pad(m)} ${ap}`; }
  $('#clk').textContent = t;
  const days=['SUN','MON','TUE','WED','THU','FRI','SAT'];
  const mon=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  $('#date').textContent = `${days[d.getDay()]} · ${d.getDate()} ${mon[d.getMonth()]} ${d.getFullYear()}`;
  let g;
  if(THEME && THEME.isBirthday){ g = THEME.isBirthdayDay ? 'HAPPY BIRTHDAY' : 'BIRTHDAY MONTH'; }
  else if(h<12) g='GOOD MORNING'; else if(h<18) g='GOOD AFTERNOON'; else g='GOOD EVENING';
  $('#greet').textContent = `${g} · ${(cfg.greetingName||'').toUpperCase()}`;
  const online = Caps.isOnline();
  $('#netchip').innerHTML = `<span class="dot${online?'':' off'}"></span>${online?'ONLINE':'OFFLINE · READY'}`;
}

/* ---------- inputs ---------- */
function seedInput(d, idx){
  const cat = (d.deviceKey && catalogEntry(d.deviceKey)) || DEVICE_CATALOG[idx] || catalogEntry('generic');
  return { port:d.port, number:d.number, _raw:d._raw, connected:d.connected!==false,
    deviceKey:cat.key, label:cat.label, iconKey:cat.icon, hue:cat.hue, hidden:false };
}
function inferKey(i){
  const c = DEVICE_CATALOG.find(c=>c.label===i.label) || DEVICE_CATALOG.find(c=>c.icon===i.iconKey);
  return c ? c.key : 'generic';
}
function saveInputs(){
  Store.set('inputs', INPUTS.map(({_raw,connected,image,...keep})=>keep));
}
async function resolveInputs(){
  const cfg = Store.all();
  const detected = await Caps.listInputs();
  const byPort = Object.fromEntries(detected.map(d=>[d.port, d]));
  if(Array.isArray(cfg.inputs) && cfg.inputs.length){
    INPUTS = cfg.inputs.map(i=>{
      const d = byPort[i.port];
      return { ...i, deviceKey: i.deviceKey || inferKey(i),
        number: d ? d.number : i.number, _raw: d ? d._raw : undefined,
        connected: d ? d.connected!==false : false };
    });
    detected.forEach(d=>{ if(!INPUTS.find(i=>i.port===d.port)) INPUTS.push(seedInput(d, INPUTS.length)); });
    INPUTS.sort((a,b)=>(a.number||0)-(b.number||0));
  } else {
    INPUTS = detected.map((d,idx)=>seedInput(d, idx));
  }
  saveInputs();
}
function hueFor(inp){
  if(typeof inp.hue === 'number') return inp.hue;
  const c = catalogEntry(inp.deviceKey); return c ? c.hue : 180;
}

/* ---------- apps ---------- */
async function resolveApps(){
  const ov = Store.get('appsOverride') || {};
  const raw = await Caps.listApps();
  APPS = raw.map((a,i)=>{
    const o = ov[a.id] || {};
    return { id:a.id, label:o.label||a.label, image:o.image||a.image||null,
      pinned:!!o.pinned, hidden:!!o.hidden, order:(o.order!=null?o.order:i) };
  }).filter(a=>!a.hidden)
    .sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0) || a.order-b.order);
}

/* ---------- home ---------- */
function renderHome(){
  const home = $('#home');
  home.innerHTML = '';
  const shown = INPUTS.filter(i=>!i.hidden);

  const inputsRow = el('div',{class:'row inputs'});
  inputsRow.style.gridTemplateColumns = `repeat(${Math.max(shown.length,1)}, 1fr) 0.42fr`;
  shown.forEach(inp=> inputsRow.appendChild(inputTile(inp)));
  inputsRow.appendChild(el('div',{class:'tile edit focusable', fid:'in-edit', 'data-hue':180, tabindex:'0',
    onclick:()=>openSettings('inputs')},[
    el('div',{class:'ico',html:iconSvg('gear')}), el('div',{class:'edit-lbl'},'EDIT')]));

  const appsRow = el('div',{class:'row apps'});
  APPS.slice(0,16).forEach(a=> appsRow.appendChild(appTile(a)));

  home.appendChild(el('div',{class:'seclabel'},[
    el('span',{},'INPUTS'), el('div',{class:'rule'}),
    el('div',{class:'idx'},`PORTS · ${pad(shown.length)}`)]));
  home.appendChild(inputsRow);
  home.appendChild(el('div',{class:'seclabel'},[
    el('span',{},'APPS'), el('div',{class:'rule'}),
    el('div',{class:'idx'},`INSTALLED · ${pad(APPS.length)}`)]));
  home.appendChild(appsRow);
}

function inputTile(inp){
  const tile = el('div',{ class:'tile pic focusable', fid:'in-'+inp.port, tabindex:'0',
    'data-hue':hueFor(inp), 'data-bg':backdropFor(inp.deviceKey) || '',
    onclick:()=>activateInput(inp) });
  const cover = el('div',{class:'cover'});
  const pic = pictureFor(inp.deviceKey);
  if(pic){
    const img = el('img',{ src:pic, alt:'', decoding:'async' });
    img.addEventListener('error', ()=>{ cover.innerHTML = `<div class="fallback">${iconSvg(inp.iconKey)}</div>`; }, {once:true});
    cover.appendChild(img);
  } else {
    cover.innerHTML = `<div class="fallback">${iconSvg(inp.iconKey)}</div>`;
  }
  tile.append(cover, el('div',{class:'scrim'}),
    el('div',{class:'caret',html:'▸ OPEN'}),
    el('div',{class:'port'}, inp.port),
    el('div',{class:'body'},[ el('div',{class:'name'}, inp.label),
      el('div',{class:'meta'}, inp.connected ? 'CONNECTED' : 'NO SIGNAL') ]));
  return tile;
}

function appTile(a){
  const glyph = el('div',{class:'glyph'});
  if(a.image) glyph.innerHTML = `<img src="${a.image}" alt="">`; else glyph.textContent = appGlyph(a);
  return el('div',{class:'app focusable', fid:'app-'+a.id, 'data-hue':210, tabindex:'0', onclick:()=>activateApp(a)},[
    glyph, el('div',{class:'lbl'}, a.label)]);
}

/* ---------- actions ---------- */
async function activateInput(inp){
  try{
    const r = await Caps.switchInput(inp);
    if(r && r.mock) showSourceView(inp);
  }catch(e){ toast('Could not switch to '+inp.port); }
}
function activateApp(a){
  Caps.launchApp(a.id).then(r=>{ if(r&&r.mock) toast('Launch · '+a.label); })
    .catch(()=>toast('Could not open '+a.label));
}
function activateSamsungHome(){
  Caps.openSamsungHome(Store.get('samsungHomeId'))
    .catch(()=>toast('Could not open Samsung Home on this TV'));
}
function showSourceView(inp){
  const v = $('#sourceview');
  v.querySelector('.big').textContent = inp.label + ' · ' + inp.port;
  v.classList.add('open');
  Nav.onBack = ()=>{ v.classList.remove('open'); Nav.onBack = backToHome; Nav.setRoot($('#main')); };
}

/* ---------- background follows focus ---------- */
let bdFront = 'a', bdUrl = '';
function updateBackdrop(node){
  const url = (node && node.dataset && node.dataset.bg) || '';
  if(url === bdUrl) return;
  bdUrl = url;
  $('#bd-'+bdFront).classList.remove('on');
  if(!url) return;
  bdFront = bdFront === 'a' ? 'b' : 'a';
  const nxt = $('#bd-'+bdFront);
  nxt.style.backgroundImage = `url("${url}")`;
  nxt.classList.add('on');
}
function onFocus(node){
  const h = node && node.getAttribute && node.getAttribute('data-hue');
  if(h!=null) document.documentElement.style.setProperty('--hue', h);
  if(Nav.root === $('#main')) updateBackdrop(node);
}

/* ---------- navigation plumbing ---------- */
function focusFid(root, fid){
  if(!fid) return false;
  const t = root.querySelector(`[data-fid="${CSS.escape(fid)}"]`);
  if(t && t.offsetParent !== null){ Nav.focus(t); return true; }
  return false;
}
function backToHome(){
  if($('#update-dialog').classList.contains('open')) return closeDialog('#update-dialog');
  if($('#settings').classList.contains('open')) return closeSettings();
}

/* ============================================================
   SETTINGS SHEET
   ============================================================ */
let homeFid = null;
function openSettings(section){
  homeFid = Nav.current && Nav.current.dataset.fid;
  const sheet = $('#settings');
  buildSettings();
  sheet.classList.add('open');
  Nav.setRoot(sheet);
  if(section) focusFid(sheet, section==='inputs' ? 'in-0-next' : section);
  Nav.onBack = backToHome;
}
function closeSettings(){
  $('#settings').classList.remove('open');
  refreshTheme();
  resolveInputs().then(resolveApps).then(()=>{
    renderHome();
    Nav.setRoot($('#main'));
    focusFid($('#main'), homeFid);
    Nav.onBack = backToHome;
  });
}
// Rebuild the sheet but keep the remote's focus where it was.
function rebuild(){
  const fid = Nav.current && Nav.current.dataset.fid;
  buildSettings();
  Nav.setRoot($('#settings'));
  focusFid($('#settings'), fid);
}

function groupEl(title, rows){
  return el('div',{class:'group'},[ el('div',{class:'gl'},[el('span',{},title), el('div',{class:'rule'})]), ...rows ]);
}
function optRow(fid, title, desc, control, onclick){
  return el('div',{class:'opt focusable', fid, tabindex:'0', onclick},[
    el('div',{class:'lead'},[el('div',{class:'title'},title), desc?el('div',{class:'desc'},desc):null]),
    el('div',{class:'ctl'}, control)]);
}
function segBtn(fid, label, on, onclick){
  return el('button',{class:'s focusable'+(on?' on':''), fid, tabindex:'0', onclick}, label);
}

function buildSettings(){
  const body = $('#settings-body');
  body.innerHTML = '';
  const cfg = Store.all();

  /* Appearance */
  const accents = [
    {k:null,label:'Theme',color:'linear-gradient(135deg,#33d9c6,#e3b24e)'},
    {k:'#33d9c6',label:'Cyan',color:'#33d9c6'},
    {k:'#e3b24e',label:'Amber',color:'#e3b24e'},
    {k:'#56cf93',label:'Green',color:'#56cf93'},
    {k:'#8fb6ff',label:'Blue',color:'#8fb6ff'},
    {k:'#d7dce3',label:'Platinum',color:'#d7dce3'},
  ];
  const swatches = el('div',{class:'swatches'});
  accents.forEach(a=>{
    swatches.appendChild(el('div',{class:'sw focusable'+(((cfg.accent||null)===a.k)?' on':''), fid:'acc-'+(a.k||'theme'),
      tabindex:'0', title:a.label, style:`background:${a.color}`,
      onclick:()=>{ Store.set('accent', a.k); refreshTheme(); rebuild(); }}));
  });
  const themeSeg = el('div',{class:'seg'},[
    segBtn('theme-auto','AUTO', cfg.themeMode==='auto', ()=>{ Store.set('themeMode','auto'); refreshTheme(); rebuild(); }),
    segBtn('theme-fixed','FIXED', cfg.themeMode!=='auto', ()=>{ Store.set('themeMode','instrument'); refreshTheme(); rebuild(); }),
  ]);

  /* Inputs */
  const inputRows = INPUTS.map((inp,idx)=>{
    const thumb = el('img',{class:'thumb', src:pictureFor(inp.deviceKey)||'', alt:''});
    const picker = el('div',{class:'seg'},[
      segBtn(`in-${idx}-prev`,'‹', false, ()=>cycleDevice(idx,-1)),
      el('span',{class:'s on'}, inp.label),
      segBtn(`in-${idx}-next`,'›', false, ()=>cycleDevice(idx,1)),
    ]);
    const vis = el('div',{class:'seg'},[ segBtn(`in-${idx}-vis`, inp.hidden?'HIDDEN':'SHOWN', !inp.hidden,
      ()=>{ inp.hidden=!inp.hidden; saveInputs(); rebuild(); }) ]);
    return el('div',{class:'opt inrow'},[
      el('div',{class:'lead row-lead'},[ thumb, el('div',{},[ el('div',{class:'title'},inp.port),
        el('div',{class:'desc'}, inp.connected?'Connected':'No signal right now') ]) ]),
      el('div',{class:'ctl'},[picker, vis]) ]);
  });

  /* Clock */
  const h24 = el('button',{class:'tg focusable'+(cfg.show24h?' on':''), fid:'clock-24', tabindex:'0',
    onclick:()=>{ Store.set('show24h', !Store.get('show24h')); tickClock(); rebuild(); }});

  /* Data */
  const dataRows = [
    optRow('data-export','Export settings','Save a backup file (a cleared TV cache can be restored).', el('span',{class:'ver'},'EXPORT ›'), exportData),
    optRow('data-import','Import settings','Load a backup file.', el('span',{class:'ver'},'IMPORT ›'), importData),
    optRow('data-reset','Reset Bezel','Back to defaults. Your TV and apps are untouched.', el('span',{class:'ver'},'RESET ›'),
      ()=>{ Store.reset(); closeSettings(); toast('Bezel reset'); }),
  ];

  /* About */
  const envLine = `${Caps.env.toUpperCase()}${Caps.rootAvailable?' · ROOT':''} · ${Caps.isOnline()?'ONLINE':'OFFLINE'}`;
  const aboutRows = [
    optRow('about-ver','Version', envLine, el('span',{class:'ver'},'v'+BEZEL_VERSION)),
    optRow('about-update','Check for updates','Pulls the newest build from your GitHub.', el('span',{class:'ver'},'CHECK ›'), runUpdateCheck),
  ];

  body.appendChild(groupEl('APPEARANCE', [
    optRow(null,'Accent colour','Follow the calendar theme, or pin one.', swatches),
    optRow(null,'Theme','Auto shifts with the seasons, New Year and your birthday.', themeSeg),
  ]));
  body.appendChild(groupEl('INPUTS · ‹ › CHANGES THE DEVICE', inputRows));
  body.appendChild(groupEl('PRIVACY (NO ROOT)', buildPrivacy(cfg)));
  body.appendChild(groupEl('CLOCK', [ optRow(null,'24-hour clock', null, h24) ]));
  body.appendChild(groupEl('DATA', dataRows));
  body.appendChild(groupEl('ABOUT', aboutRows));

  // container rows that only hold controls should not take focus themselves
  body.querySelectorAll('.opt').forEach(o=>{ if(!o.dataset.fid) o.classList.remove('focusable'); });
}

function cycleDevice(idx, dir){
  const inp = INPUTS[idx];
  const curr = Math.max(0, DEVICE_CATALOG.findIndex(c=>c.key===inp.deviceKey));
  const next = DEVICE_CATALOG[(curr+dir+DEVICE_CATALOG.length)%DEVICE_CATALOG.length];
  Object.assign(inp, { deviceKey:next.key, label:next.label, iconKey:next.icon, hue:next.hue });
  saveInputs(); rebuild();
}

/* ---------- privacy checklist ---------- */
const PRIVACY_ITEMS = [
  { id:'acr', title:'Viewing Information Services (ACR) — turn OFF',
    path:'Settings › General & Privacy › Terms & Privacy › Privacy Choices › Viewing Information Services' },
  { id:'ads', title:'Interest-Based Advertising — turn OFF', path:'Same menu › Interest-Based Advertising' },
  { id:'voice', title:'Voice Recognition Services — turn OFF', path:'Same menu › Voice Recognition Services / Voice Information' },
  { id:'sell', title:'Do Not Sell / Share My Personal Information — turn ON', path:'Same menu (region-dependent) › Do Not Sell or Share' },
  { id:'promo', title:'Smart Hub promotions & recommendations — turn OFF', path:'Settings › General & Privacy › (Home) Recommendations / Promotions' },
];
const PRIVACY_LOCKED = [
  { title:'Block ACR data that still leaves after opt-out', why:'Studies show traffic continues; needs network blocking or root.' },
  { title:'Fully disable the Bixby wake-word microphone', why:'Only a rooted service stop guarantees it.' },
  { title:'Stop HDMI content monitoring', why:'Runs below the apps; root only.' },
];
function buildPrivacy(cfg){
  const done = cfg.privacyDone || {};
  const rows = [ optRow('priv-open','Open the TV privacy menu','Jumps to the TV Settings app, then follow the steps below.',
    el('span',{class:'ver'},'›'),
    ()=>Caps.launchSettings(Store.get('settingsAppId')).catch(()=>toast('Open Settings on your TV manually'))) ];
  PRIVACY_ITEMS.forEach(it=>{
    const isDone = !!done[it.id];
    rows.push(el('div',{class:'check focusable'+(isDone?' done':''), fid:'priv-'+it.id, tabindex:'0',
      onclick:()=>{ const d={...(Store.get('privacyDone')||{})}; d[it.id]=!d[it.id]; Store.set('privacyDone',d); rebuild(); }},[
      el('div',{class:'box',html:isDone?'✓':''}),
      el('div',{class:'c-body'},[el('div',{class:'c-title'},it.title), el('div',{class:'c-path'},it.path)]),
    ]));
  });
  PRIVACY_LOCKED.forEach(it=>{
    rows.push(el('div',{class:'check'},[
      el('div',{class:'box',html:'🔒'}),
      el('div',{class:'c-body'},[ el('div',{class:'c-title'},[document.createTextNode(it.title), el('span',{class:'lock'},'ROOT')]),
        el('div',{class:'c-path'},it.why) ]),
    ]));
  });
  return rows;
}

/* ---------- data import/export ---------- */
function exportData(){
  const blob = new Blob([Store.export()], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = el('a',{href:url, download:'bezel-settings.json'}); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1000); toast('Exported');
}
function importData(){
  const picker = el('input',{type:'file',accept:'application/json',style:'display:none'});
  document.body.appendChild(picker);
  picker.addEventListener('change',()=>{ const f=picker.files[0];
    if(f){ const r=new FileReader(); r.onload=()=>{ if(Store.import(r.result)){ closeSettings(); toast('Imported'); } else toast('Could not read that file'); }; r.readAsText(f); }
    picker.remove(); });
  picker.click();
}

/* ============================================================
   UPDATE DIALOG
   ============================================================ */
function runUpdateCheck(){
  toast('Checking…');
  Updater.check().then(showUpdateDialog);
}
function showUpdateDialog(r){
  const d = $('#update-dialog'), box = $('#update-dialog .dbox');
  box.innerHTML = '';
  const ok = (label='OK')=>el('button',{class:'dbtn primary focusable', fid:'dlg-ok', tabindex:'0', onclick:()=>closeDialog('#update-dialog')}, label);
  if(r.status==='available'){
    box.appendChild(el('h3',{},[el('span',{class:'dot'}),'UPDATE AVAILABLE']));
    box.appendChild(el('p',{},`v${r.local} → v${r.remote}${r.date?' · '+r.date:''}`));
    if(r.notes.length) box.appendChild(el('div',{class:'changelog'}, r.notes.map(n=>el('div',{},'• '+n))));
    box.appendChild(el('div',{class:'actions'},[
      el('button',{class:'dbtn focusable', fid:'dlg-later', tabindex:'0', onclick:()=>closeDialog('#update-dialog')},'LATER'),
      el('button',{class:'dbtn primary focusable', fid:'dlg-update', tabindex:'0', onclick:()=>{ toast('Updating…'); Updater.apply(); }},'UPDATE NOW'),
    ]));
  } else if(r.status==='current'){
    box.appendChild(el('h3',{},'UP TO DATE'));
    box.appendChild(el('p',{},`You're on the latest build (v${r.local}).`));
    box.appendChild(el('div',{class:'actions'},[ok()]));
  } else if(r.status==='offline'){
    box.appendChild(el('h3',{},'OFFLINE'));
    box.appendChild(el('p',{},'Bezel works offline, but checking for updates needs a connection. Try again when online.'));
    box.appendChild(el('div',{class:'actions'},[ok()]));
  } else {
    box.appendChild(el('h3',{},'CHECK FAILED'));
    box.appendChild(el('p',{},'Could not reach your GitHub just now.'));
    box.appendChild(el('div',{class:'actions'},[ok()]));
  }
  d.classList.add('open'); Nav.setRoot(d);
  focusFid(d, r.status==='available' ? 'dlg-update' : 'dlg-ok');
  Nav.onBack = ()=>closeDialog('#update-dialog');
}
function closeDialog(sel){
  $(sel).classList.remove('open');
  const inSettings = $('#settings').classList.contains('open');
  const root = inSettings ? $('#settings') : $('#main');
  const fid = inSettings ? 'about-update' : 'pill-update';
  Nav.setRoot(root); focusFid(root, fid);
  Nav.onBack = backToHome;
}

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg){
  const t = $('#toast'); t.innerHTML = `<span class="dot"></span>${msg}`;
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove('show'), 2200);
}

/* ============================================================
   BOOT
   ============================================================ */
async function boot(){
  Caps.registerKeys();
  refreshTheme();
  await resolveInputs();
  await resolveApps();
  renderHome();
  $('#ver').textContent = 'v'+BEZEL_VERSION;

  $('#btn-home').addEventListener('click', activateSamsungHome);
  $('#btn-settings').addEventListener('click', ()=>openSettings());
  $('#pill-update').addEventListener('click', runUpdateCheck);
  $('#settings-close').addEventListener('click', closeSettings);

  Nav.onFocus = onFocus;
  Nav.init();
  Nav.setRoot($('#main'));
  Nav.onBack = backToHome;

  tickClock(); setInterval(tickClock, 15000);
  setInterval(refreshTheme, 30*60*1000);

  if('serviceWorker' in navigator){ try{ await navigator.serviceWorker.register('./sw.js'); }catch(e){} }

  Updater.check().then(r=>{ if(r.status==='available') $('#pill-update').textContent = '⟳ UPDATE READY'; });
}

document.addEventListener('DOMContentLoaded', boot);
