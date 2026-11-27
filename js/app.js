/* ============================================================
   Bezel — main application.
   Ties together storage, capabilities, themes, navigation.
   ============================================================ */

import { Store } from './storage.js';
import { Caps, DEVICE_CATALOG } from './capabilities.js';
import { iconSvg, appGlyph } from './icons.js';
import { resolveTheme, applyTheme, THEMES } from './themes.js';
import { Nav } from './nav.js';
import { Updater } from './update.js';
import { BEZEL_VERSION } from './version.js';

/* ---------- tiny DOM helper ---------- */
function el(tag, attrs={}, children=[]){
  const n = document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(k==='class') n.className = v;
    else if(k==='html') n.innerHTML = v;
    else if(k.startsWith('on') && typeof v==='function') n.addEventListener(k.slice(2), v);
    else if(v!==null && v!==undefined) n.setAttribute(k, v);
  }
  (Array.isArray(children)?children:[children]).forEach(c=>{
    if(c==null) return;
    n.appendChild(typeof c==='string' ? document.createTextNode(c) : c);
  });
  return n;
}
const $ = sel => document.querySelector(sel);

/* ---------- state ---------- */
let INPUTS = [];     // resolved input list
let APPS = [];       // resolved app list
let THEME = null;

/* ---------- theme + clock ---------- */
function refreshTheme(){
  THEME = resolveTheme(Store.all(), new Date());
  applyTheme(THEME);
  const chip = $('#themechip'); if(chip) chip.textContent = THEME.label.toUpperCase();
}

function pad(n){ return String(n).padStart(2,'0'); }
function tickClock(){
  const d = new Date();
  const cfg = Store.all();
  let h = d.getHours(), m = d.getMinutes();
  let t;
  if(cfg.show24h){ t = `${pad(h)}:${pad(m)}`; }
  else { const ap = h<12?'AM':'PM'; let hh=h%12; if(hh===0) hh=12; t = `${hh}:${pad(m)} ${ap}`; }
  $('#clk').textContent = t;
  const days=['SUN','MON','TUE','WED','THU','FRI','SAT'];
  const mon=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  $('#date').textContent = `${days[d.getDay()]} · ${d.getDate()} ${mon[d.getMonth()]} ${d.getFullYear()}`;
  // greeting
  let g;
  if(THEME && THEME.isBirthday){ g = THEME.isBirthdayDay ? 'HAPPY BIRTHDAY' : 'BIRTHDAY MONTH'; }
  else if(h<12) g='GOOD MORNING'; else if(h<18) g='GOOD AFTERNOON'; else g='GOOD EVENING';
  $('#greet').textContent = `${g} · ${(cfg.greetingName||'').toUpperCase()}`;
  // connectivity chip
  const nc = $('#netchip'); const online = Caps.isOnline();
  nc.innerHTML = `<span class="dot${online?'':' off'}"></span>${online?'ONLINE':'OFFLINE · READY'}`;
}

/* ---------- resolve inputs / apps ---------- */
async function resolveInputs(){
  const cfg = Store.all();
  const detected = await Caps.listInputs();
  if(Array.isArray(cfg.inputs) && cfg.inputs.length){
    // keep user config, but reconcile connected state by port
    const byPort = Object.fromEntries(detected.map(d=>[d.port, d]));
    INPUTS = cfg.inputs.map(i=>({ ...i, number:(byPort[i.port]?byPort[i.port].number:i.number),
      _raw:(byPort[i.port]?byPort[i.port]._raw:undefined),
      connected: !!byPort[i.port] }));
  } else {
    // first run: seed from detected + catalog defaults by index
    INPUTS = detected.map((d,idx)=>{
      const cat = DEVICE_CATALOG[idx] || DEVICE_CATALOG[DEVICE_CATALOG.length-1];
      return { port:d.port, number:d.number, _raw:d._raw, connected:true,
        label:cat.label, iconKey:cat.icon, hue:cat.hue, image:null, hidden:false };
    });
    Store.set('inputs', INPUTS.map(({_raw,connected,...keep})=>keep));
  }
}

function hueFor(input){
  if(typeof input.hue === 'number') return input.hue;
  const cat = DEVICE_CATALOG.find(c=>c.icon===input.iconKey);
  return cat ? cat.hue : 180;
}

async function resolveApps(){
  const cfg = Store.all();
  const raw = await Caps.listApps();
  const ov = cfg.appsOverride || {};
  APPS = raw.map((a,i)=>{
    const o = ov[a.id] || {};
    return { id:a.id, label:o.label||a.label, image:o.image||a.image||null,
      pinned:!!o.pinned, hidden:!!o.hidden, order: (o.order!=null?o.order:i) };
  }).filter(a=>!a.hidden)
    .sort((a,b)=> (b.pinned?1:0)-(a.pinned?1:0) || a.order-b.order);
}

/* ---------- home render ---------- */
function renderHome(){
  const home = $('#home');
  home.innerHTML = '';

  // inputs row
  const inputsRow = el('div',{class:'row inputs'});
  INPUTS.filter(i=>!i.hidden).forEach(inp=>{
    inputsRow.appendChild(inputTile(inp));
  });
  // add-input tile
  inputsRow.appendChild(el('div',{class:'tile ghost focusable', 'data-hue':180, 'tabindex':'0',
    onclick:()=>openSettings('inputs')},[
    el('div',{class:'caret',html:'▸ EDIT'}),
    el('div',{class:'port'},'—'),
    el('div',{class:'ico',html:iconSvg('add')}),
    el('div',{},[el('div',{class:'name'},'Add input'), el('div',{class:'meta'},'ASSIGN ICON / PICTURE')]),
  ]));

  // apps row
  const appsRow = el('div',{class:'row apps'});
  APPS.slice(0,16).forEach(a=> appsRow.appendChild(appTile(a)));

  home.appendChild(el('div',{class:'seclabel'},[
    el('span',{},'INPUTS'), el('div',{class:'rule'}),
    el('div',{class:'idx'},`DETECTED · ${pad(INPUTS.filter(i=>!i.hidden).length)}`)]));
  home.appendChild(inputsRow);
  home.appendChild(el('div',{class:'seclabel'},[
    el('span',{},'APPS'), el('div',{class:'rule'}),
    el('div',{class:'idx'},`PINNED · ${pad(APPS.length)}`)]));
  home.appendChild(appsRow);
}

function inputTile(inp){
  const hue = hueFor(inp);
  const common = { class:'tile focusable'+(inp.image?' pic':''), 'data-hue':hue, 'tabindex':'0',
    onclick:()=>activateInput(inp) };
  if(inp.image){
    return el('div', common, [
      el('div',{class:'cover'},[el('img',{src:inp.image, alt:''})]),
      el('div',{class:'scrim'}),
      el('div',{class:'caret',html:'▸ OPEN'}),
      el('div',{class:'port'}, inp.port),
      el('div',{class:'body'},[el('div',{class:'name'},inp.label), el('div',{class:'meta'}, inp.connected?'CONNECTED':'NO SIGNAL')]),
    ]);
  }
  return el('div', common, [
    el('div',{class:'caret',html:'▸ OPEN'}),
    el('div',{class:'port'}, inp.port),
    el('div',{class:'ico',html:iconSvg(inp.iconKey)}),
    el('div',{},[el('div',{class:'name'},inp.label), el('div',{class:'meta'}, inp.connected?'CONNECTED':'NO SIGNAL')]),
  ]);
}

function appTile(a){
  const g = appGlyph(a);
  const glyph = el('div',{class:'glyph'});
  if(a.image) glyph.innerHTML = `<img src="${a.image}" alt="">`; else glyph.textContent = g;
  return el('div',{class:'app focusable','data-hue':210,'tabindex':'0', onclick:()=>activateApp(a)},[
    glyph, el('div',{class:'lbl'}, a.label)]);
}

/* ---------- actions ---------- */
async function activateInput(inp){
  if(!inp.connected){ toast('No signal on '+inp.port); }
  try{
    const r = await Caps.switchInput(inp);
    if(r && r.mock){ showSourceView(inp); }
  }catch(e){ toast('Could not switch to '+inp.port); }
}
function activateApp(a){
  Caps.launchApp(a.id).then(r=>{ if(r&&r.mock) toast('Launch · '+a.label); })
    .catch(()=>toast('Could not open '+a.label));
}
function activateSamsungHome(){
  Caps.openSamsungHome(Store.get('samsungHomeId')).then(id=>{ /* left Bezel */ })
    .catch(()=>toast('Samsung Home: set the app id in Settings › About'));
}

/* mock fullscreen source view for browser testing */
function showSourceView(inp){
  const v = $('#sourceview');
  v.querySelector('.big').textContent = inp.label + ' · ' + inp.port;
  v.classList.add('open');
  Nav.onBack = ()=>{ v.classList.remove('open'); Nav.onBack = backToHome; Nav.setRoot($('#home')); };
}

/* ---------- navigation plumbing ---------- */
function backToHome(){
  if($('#update-dialog').classList.contains('open')) return closeDialog('#update-dialog');
  if($('#settings').classList.contains('open')) return closeSettings();
  // on home: Back does nothing destructive
}
function updateAmbient(el){
  if(!el) return;
  const h = el.getAttribute && el.getAttribute('data-hue');
  if(h!=null) document.documentElement.style.setProperty('--hue', h);
}

/* ============================================================
   SETTINGS SHEET
   ============================================================ */
function openSettings(section){
  const sheet = $('#settings');
  buildSettings(section);
  sheet.classList.add('open');
  Nav.setRoot(sheet);
  Nav.onBack = backToHome;
}
function closeSettings(){
  $('#settings').classList.remove('open');
  // re-resolve in case inputs/apps/theme changed
  refreshTheme();
  resolveInputs().then(()=>resolveApps()).then(()=>{ renderHome(); Nav.setRoot($('#home')); Nav.onBack = backToHome; });
}

function groupEl(title, rows){
  return el('div',{class:'group'},[
    el('div',{class:'gl'},[el('span',{},title), el('div',{class:'rule'})]),
    ...rows]);
}
function optRow(title, desc, control){
  return el('div',{class:'opt focusable','tabindex':'0'},[
    el('div',{class:'lead'},[el('div',{class:'title'},title), desc?el('div',{class:'desc'},desc):null]),
    el('div',{class:'ctl'}, control)]);
}

function buildSettings(section){
  const body = $('#settings-body');
  body.innerHTML='';
  const cfg = Store.all();

  /* --- Appearance --- */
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
    const on = (cfg.accent||null)===a.k;
    const s = el('div',{class:'sw focusable'+(on?' on':''),'tabindex':'0','title':a.label,
      style:`background:${a.color}`, onclick:()=>{ Store.set('accent', a.k); refreshTheme(); buildSettings('appearance'); Nav.setRoot($('#settings')); }});
    swatches.appendChild(s);
  });
  const themeSeg = el('div',{class:'seg'});
  [['auto','AUTO'],['instrument','FIXED']].forEach(([val,lab])=>{
    const on = (cfg.themeMode==='auto') ? val==='auto' : val==='instrument';
    themeSeg.appendChild(el('button',{class:'s focusable'+(on?' on':''),'tabindex':'0',
      onclick:()=>{ Store.set('themeMode', val==='auto'?'auto':'instrument'); refreshTheme(); buildSettings('appearance'); Nav.setRoot($('#settings')); }}, lab));
  });

  /* --- Inputs --- */
  const inputRows = INPUTS.map((inp,idx)=>{
    const picker = el('div',{class:'seg'});
    picker.appendChild(el('button',{class:'s focusable','tabindex':'0',title:'Change device',
      onclick:()=>cycleDevice(idx,-1)},'‹'));
    picker.appendChild(el('button',{class:'s on','tabindex':'-1'}, inp.label));
    picker.appendChild(el('button',{class:'s focusable','tabindex':'0',title:'Change device',
      onclick:()=>cycleDevice(idx,1)},'›'));
    const pic = el('button',{class:'s focusable','tabindex':'0',title:'Add picture',
      onclick:()=>pickImageFor(idx)}, inp.image?'PICTURE ✓':'+ PICTURE');
    const hide = el('button',{class:'s focusable','tabindex':'0',
      onclick:()=>{ inp.hidden=!inp.hidden; saveInputs(); buildSettings('inputs'); Nav.setRoot($('#settings')); }}, inp.hidden?'HIDDEN':'SHOWN');
    const ctl = el('div',{class:'ctl'},[picker, el('div',{class:'seg'},[pic]), el('div',{class:'seg'},[hide])]);
    return optRow(inp.port, null, ctl);
  });

  /* --- Privacy --- */
  const privacy = buildPrivacy(cfg);

  /* --- Clock --- */
  const h24 = toggle(cfg.show24h, ()=>{ Store.set('show24h', !Store.get('show24h')); tickClock(); buildSettings('clock'); Nav.setRoot($('#settings')); });

  /* --- Data --- */
  const dataRows = [
    optRow('Export settings','Save a backup file (a cleared TV cache can be restored).',
      el('button',{class:'s focusable seg','tabindex':'0', onclick:exportData},'EXPORT')),
    optRow('Import settings','Load a backup file.',
      el('button',{class:'s focusable seg','tabindex':'0', onclick:importData},'IMPORT')),
    optRow('Reset Bezel','Back to defaults. Your TV and apps are untouched.',
      el('button',{class:'s focusable seg','tabindex':'0', onclick:()=>{ if(confirmMock()){ Store.reset(); closeSettings(); }}},'RESET')),
  ];

  /* --- About --- */
  const envLine = `${Caps.env.toUpperCase()}${Caps.rootAvailable?' · ROOT':''}`;
  const aboutRows = [
    optRow('Version', envLine + (Caps.isOnline()?' · ONLINE':' · OFFLINE'),
      el('div',{class:'ver'}, 'v'+BEZEL_VERSION)),
    optRow('Check for updates','Pulls the newest build from your GitHub.',
      el('button',{class:'s focusable seg','tabindex':'0', onclick:runUpdateCheck},'CHECK')),
  ];

  body.appendChild(groupEl('APPEARANCE', [
    optRow('Accent colour','Follow the calendar theme, or pin one.', swatches),
    optRow('Theme','Auto shifts with the seasons, New Year and your birthday.', themeSeg),
  ]));
  body.appendChild(groupEl('INPUTS', inputRows));
  body.appendChild(groupEl('PRIVACY (NO ROOT)', privacy));
  body.appendChild(groupEl('CLOCK', [ optRow('24-hour clock', null, h24) ]));
  body.appendChild(groupEl('DATA', dataRows));
  body.appendChild(groupEl('ABOUT', aboutRows));
}

function toggle(on, onclick){
  return el('button',{class:'tg focusable'+(on?' on':''),'tabindex':'0', onclick});
}

function cycleDevice(idx, dir){
  const inp = INPUTS[idx];
  const curr = DEVICE_CATALOG.findIndex(c=>c.label===inp.label);
  const next = DEVICE_CATALOG[(curr+dir+DEVICE_CATALOG.length)%DEVICE_CATALOG.length];
  inp.label = next.label; inp.iconKey = next.icon; inp.hue = next.hue;
  saveInputs(); buildSettings('inputs'); Nav.setRoot($('#settings'));
}
function saveInputs(){
  Store.set('inputs', INPUTS.map(({_raw,connected,...keep})=>keep));
}
function pickImageFor(idx){
  const picker = el('input',{type:'file',accept:'image/*',style:'display:none'});
  document.body.appendChild(picker);
  picker.addEventListener('change', ()=>{
    const f = picker.files && picker.files[0];
    if(f){ const r=new FileReader(); r.onload=()=>{ INPUTS[idx].image=r.result; saveInputs(); buildSettings('inputs'); Nav.setRoot($('#settings')); toast('Picture set'); }; r.readAsDataURL(f); }
    picker.remove();
  });
  picker.click();
}

/* ---------- privacy checklist ---------- */
const PRIVACY_ITEMS = [
  { id:'acr', title:'Viewing Information Services (ACR) — turn OFF',
    path:'Settings › General & Privacy › Terms & Privacy › Privacy Choices › Viewing Information Services' },
  { id:'ads', title:'Interest-Based Advertising — turn OFF',
    path:'Same menu › Interest-Based Advertising' },
  { id:'voice', title:'Voice Recognition Services — turn OFF',
    path:'Same menu › Voice Recognition Services / Voice Information' },
  { id:'sell', title:'Do Not Sell / Share My Personal Information — turn ON',
    path:'Same menu (region-dependent) › Do Not Sell or Share' },
  { id:'promo', title:'Smart Hub promotions & recommendations — turn OFF',
    path:'Settings › General & Privacy › (Home) Recommendations / Promotions' },
];
const PRIVACY_LOCKED = [
  { title:'Block ACR data that still leaves after opt-out', why:'Studies show traffic continues; needs network blocking or root.' },
  { title:'Fully disable the Bixby wake-word microphone', why:'Only a rooted service stop guarantees it.' },
  { title:'Stop HDMI content monitoring', why:'Runs below the apps; root only.' },
];
function buildPrivacy(cfg){
  const done = cfg.privacyDone||{};
  const rows = [];
  rows.push(el('div',{class:'opt focusable','tabindex':'0', onclick:()=>{ Caps.launchSettings(Store.get('settingsAppId')).catch(()=>toast('Open Settings on your TV manually')); }},[
    el('div',{class:'lead'},[el('div',{class:'title'},'Open the TV privacy menu'),
      el('div',{class:'desc'},'Jumps to the TV Settings app, then follow the steps below.')]),
    el('div',{class:'ctl'},[el('div',{class:'ver'},'›')])]));
  PRIVACY_ITEMS.forEach(it=>{
    const isDone = !!done[it.id];
    rows.push(el('div',{class:'check focusable'+(isDone?' done':''),'tabindex':'0',
      onclick:()=>{ const d=Store.get('privacyDone')||{}; d[it.id]=!d[it.id]; Store.set('privacyDone',d); buildSettings('privacy'); Nav.setRoot($('#settings')); }},[
      el('div',{class:'box',html:isDone?'✓':''}),
      el('div',{class:'c-body'},[el('div',{class:'c-title'},it.title), el('div',{class:'c-path'},it.path)]),
    ]));
  });
  PRIVACY_LOCKED.forEach(it=>{
    rows.push(el('div',{class:'check'},[
      el('div',{class:'box',html:'🔒'}),
      el('div',{class:'c-body'},[
        el('div',{class:'c-title'},[document.createTextNode(it.title), el('span',{class:'lock'},'ROOT')]),
        el('div',{class:'c-path'},it.why)]),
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
  picker.addEventListener('change',()=>{ const f=picker.files[0]; if(f){ const r=new FileReader(); r.onload=()=>{ if(Store.import(r.result)){ closeSettings(); toast('Imported'); } else toast('Could not read that file'); }; r.readAsText(f);} picker.remove(); });
  picker.click();
}
function confirmMock(){ return true; }

/* ============================================================
   UPDATE DIALOG
   ============================================================ */
function runUpdateCheck(){
  toast('Checking…');
  Updater.check().then(r=> showUpdateDialog(r));
}
function showUpdateDialog(r){
  const d = $('#update-dialog');
  const body = $('#update-dialog .dbox');
  body.innerHTML='';
  if(r.status==='available'){
    body.appendChild(el('h3',{},[el('span',{class:'dot'}),'UPDATE AVAILABLE']));
    body.appendChild(el('p',{},`v${r.local} → v${r.remote}${r.date?' · '+r.date:''}`));
    if(r.notes.length) body.appendChild(el('div',{class:'changelog'}, r.notes.map(n=>el('div',{},'• '+n))));
    body.appendChild(el('div',{class:'actions'},[
      el('button',{class:'dbtn focusable','tabindex':'0', onclick:()=>closeDialog('#update-dialog')},'LATER'),
      el('button',{class:'dbtn primary focusable','tabindex':'0', onclick:()=>{ toast('Updating…'); Updater.apply(); }},'UPDATE NOW'),
    ]));
  } else if(r.status==='current'){
    body.appendChild(el('h3',{},'UP TO DATE'));
    body.appendChild(el('p',{},`You're on the latest build (v${r.local}).`));
    body.appendChild(el('div',{class:'actions'},[el('button',{class:'dbtn primary focusable','tabindex':'0', onclick:()=>closeDialog('#update-dialog')},'OK')]));
  } else if(r.status==='offline'){
    body.appendChild(el('h3',{},'OFFLINE'));
    body.appendChild(el('p',{},'Bezel works offline, but checking for updates needs a connection. Try again when online.'));
    body.appendChild(el('div',{class:'actions'},[el('button',{class:'dbtn primary focusable','tabindex':'0', onclick:()=>closeDialog('#update-dialog')},'OK')]));
  } else {
    body.appendChild(el('h3',{},'CHECK FAILED'));
    body.appendChild(el('p',{},'Could not reach your GitHub just now.'));
    body.appendChild(el('div',{class:'actions'},[el('button',{class:'dbtn primary focusable','tabindex':'0', onclick:()=>closeDialog('#update-dialog')},'OK')]));
  }
  d.classList.add('open'); Nav.setRoot(d);
  const prevBack = Nav.onBack; Nav.onBack = ()=>{ closeDialog('#update-dialog'); };
  d._prevBack = prevBack;
}
function closeDialog(sel){
  const d=$(sel); d.classList.remove('open');
  const onHome = !$('#settings').classList.contains('open');
  Nav.setRoot(onHome ? $('#home') : $('#settings'));
  Nav.onBack = backToHome;
}

/* ---------- toast ---------- */
let toastTimer=null;
function toast(msg){
  const t=$('#toast'); t.innerHTML = `<span class="dot"></span>${msg}`;
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove('show'), 2200);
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

  // footer actions
  $('#btn-home').addEventListener('click', activateSamsungHome);
  $('#btn-settings').addEventListener('click', ()=>openSettings());
  $('#pill-update').addEventListener('click', runUpdateCheck);
  $('#settings-close').addEventListener('click', closeSettings);

  // nav
  Nav.onFocus = updateAmbient;
  Nav.init();
  Nav.setRoot($('#home'));
  Nav.onBack = backToHome;

  // clock
  tickClock(); setInterval(tickClock, 1000*15);
  setInterval(refreshTheme, 1000*60*30); // re-evaluate calendar theme periodically

  // service worker for offline
  if('serviceWorker' in navigator){
    try{ await navigator.serviceWorker.register('./sw.js'); }catch(e){}
  }

  // silent update check -> reflect on the pill
  Updater.check().then(r=>{
    const pill=$('#pill-update');
    if(r.status==='available'){ pill.innerHTML='⟳ UPDATE READY'; pill.style.animation='none'; }
  });
}

document.addEventListener('DOMContentLoaded', boot);
