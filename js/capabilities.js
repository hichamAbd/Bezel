/* ============================================================
   Bezel — capabilities layer.

   This is the seam that makes Bezel "root-ready". Every privileged
   action goes through here, and each has up to three backends:

     1. ROOT      (future) — a rooted TV can do things the Web APIs
                   can't (truly kill telemetry, force Home, etc.).
                   Stubs live in RootBackend; wire them when you root.
     2. TIZEN     — the Samsung Tizen Web Device APIs. Works on-device
                   with the privileges declared in tizen/config.xml.
     3. MOCK      — a plain browser (GitHub Pages / your laptop) so the
                   UI is fully testable without the TV.

   Resolution order per call: ROOT (if available) -> TIZEN -> MOCK.
   Adding root later = fill in RootBackend. Nothing else changes.

   NOTE: the TIZEN branches are written to the published API but can
   only be verified on the actual TV. They fail soft to MOCK/no-op.
   ============================================================ */

import { DEVICE_CATALOG } from './icons.js';

const hasTizen = (typeof window !== 'undefined') && !!window.tizen;

/* ---- ROOT backend: intentionally empty until the TV is rooted ----
   Fill these in to unlock what Web APIs can't do. Example targets:
   - setVconf('db/appfw/home_appid', ...) to bind the Home button
   - stop ACR / Bixby / telemetry services on boot
   Keep each method returning a Promise. */
const RootBackend = null; // e.g. { async stopTelemetry(){...}, async setHome(id){...} }

/* ---- MOCK data for browser testing ---- */
const MOCK_INPUTS = [
  { port:'HDMI 1', number:1, type:'HDMI', connected:true,  deviceKey:'xbox' },
  { port:'HDMI 2', number:2, type:'HDMI', connected:true,  deviceKey:'switch2' },
  { port:'HDMI 3', number:3, type:'HDMI', connected:true,  deviceKey:'shield' },
  { port:'HDMI 4', number:4, type:'HDMI', connected:true,  deviceKey:'ps5' },
];
const MOCK_APPS = [
  'Player','Music','Browser','Gallery','Fitness','Kids','Cloud','Store','Radio','Photos'
].map((label,i)=>({ id:'mock.app.'+i, label, image:null }));

/* Candidate system app IDs. These differ by model/firmware, so Bezel
   tries each and lets you override the winners in Settings later. */
const SETTINGS_APP_IDS = ['com.samsung.tv.settings','org.tizen.settings','com.samsung.tv.settings-shortcuts'];
const SAMSUNG_HOME_IDS = ['com.samsung.tv.csfs','com.samsung.tv.homelauncher','com.samsung.tv.coachman'];

function tizenCall(fn){
  return new Promise((resolve,reject)=>{
    try{ fn(resolve,reject); }catch(e){ reject(e); }
  });
}

export const Caps = {
  env: hasTizen ? 'tizen' : 'browser',
  rootAvailable: !!RootBackend,

  isOnline(){ return (typeof navigator==='undefined') ? true : navigator.onLine !== false; },

  /* Register remote-control keys so Bezel receives them as keydown. */
  registerKeys(){
    if(!hasTizen || !window.tizen.tvinputdevice) return;
    const keys = ['ColorF0Red','ColorF1Green','ColorF2Yellow','ColorF3Blue',
      'MediaPlayPause','MediaPlay','MediaPause','Back','Exit','Info','Menu','Source'];
    keys.forEach(k=>{ try{ window.tizen.tvinputdevice.registerKey(k); }catch(e){} });
  },

  /* List every HDMI input, connected or not, so all ports always show. */
  async listInputs(){
    if(RootBackend && RootBackend.listInputs) return RootBackend.listInputs();
    if(hasTizen && window.tizen.systeminfo){
      try{
        const info = await tizenCall((res,rej)=>
          window.tizen.systeminfo.getPropertyValue('VIDEOSOURCE', res, rej));
        const on  = ((info && info.connected) || []).map(s=>({ s, on:true }));
        const off = ((info && info.disconnected) || []).map(s=>({ s, on:false }));
        return on.concat(off)
          .filter(x=>x.s.type==='HDMI')
          .sort((a,b)=>a.s.number-b.s.number)
          .map(({s,on})=>({ port:`HDMI ${s.number}`, number:s.number, type:s.type, connected:on, _raw:s }));
      }catch(e){ return MOCK_INPUTS.slice(); }
    }
    return MOCK_INPUTS.slice();
  },

  /* Switch the TV to an HDMI source (shown fullscreen; Home/Back returns to Bezel). */
  async switchInput(input){
    if(RootBackend && RootBackend.switchInput) return RootBackend.switchInput(input);
    if(hasTizen && window.tizen.tvwindow){
      const raw = input._raw;
      // Resolve a concrete source object if we only have a number.
      let source = raw;
      if(!source && window.tizen.systeminfo){
        const info = await tizenCall((res,rej)=>window.tizen.systeminfo.getPropertyValue('VIDEOSOURCE',res,rej));
        source = (info.connected||[]).concat(info.disconnected||[]).find(s=>s.type==='HDMI' && s.number===input.number);
      }
      if(!source) throw new Error('source-not-found');
      await tizenCall((res,rej)=>
        window.tizen.tvwindow.setSource(source, res, rej));
      await tizenCall((res,rej)=>
        window.tizen.tvwindow.show(res, rej, ['0px','0px','100%','100%'], 'MAIN'));
      return { shown:true };
    }
    return { shown:false, mock:true };
  },

  /* Hide the source window, returning to Bezel. */
  async hideSource(){
    if(hasTizen && window.tizen.tvwindow){
      try{ await tizenCall((res,rej)=>window.tizen.tvwindow.hide(res,rej,'MAIN')); }catch(e){}
    }
  },

  /* List installed, launchable apps. */
  async listApps(){
    if(RootBackend && RootBackend.listApps) return RootBackend.listApps();
    if(hasTizen && window.tizen.application){
      try{
        const list = await tizenCall((res,rej)=>window.tizen.application.getAppsInfo(res,rej));
        return (list||[])
          .filter(a=>a.show !== false)              // hide background/system-only where flagged
          .map(a=>({ id:a.id, label:a.name, image:a.iconPath || null }));
      }catch(e){ return MOCK_APPS.slice(); }
    }
    return MOCK_APPS.slice();
  },

  /* Launch an app by id. */
  async launchApp(id){
    if(RootBackend && RootBackend.launchApp) return RootBackend.launchApp(id);
    if(hasTizen && window.tizen.application){
      return tizenCall((res,rej)=>window.tizen.application.launch(id, res, rej));
    }
    return { mock:true, id };
  },

  async _launchFirst(ids){
    for(const id of ids){
      try{ await this.launchApp(id); return id; }catch(e){ /* try next */ }
    }
    throw new Error('none-launched');
  },

  /* Open the TV Settings app. */
  launchSettings(custom){ return this._launchFirst(custom ? [custom, ...SETTINGS_APP_IDS] : SETTINGS_APP_IDS); },

  /* Open Samsung's own Home / Smart Hub — the small deliberate escape hatch. */
  openSamsungHome(custom){ return this._launchFirst(custom ? [custom, ...SAMSUNG_HOME_IDS] : SAMSUNG_HOME_IDS); },

  /* Quit Bezel. */
  exit(){
    if(hasTizen && window.tizen.application){
      try{ window.tizen.application.getCurrentApplication().exit(); }catch(e){}
    }
  },
};

export { DEVICE_CATALOG };
