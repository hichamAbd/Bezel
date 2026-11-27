/* ============================================================
   Bezel — local storage. Everything stays on the device.
   All keys are namespaced "bezel." because every GitHub Pages app
   on <user>.github.io shares one browser storage area.
   Wrapped in try/catch: on a TV the storage can be cleared or
   unavailable, so Bezel must never crash when it is.
   ============================================================ */

const NS = 'bezel.';
const KEY = NS + 'config.v1';

export const DEFAULT_CONFIG = {
  // null accent => follow the theme engine; a hex string => user override
  accent: null,
  themeMode: 'auto',          // 'auto' (calendar) | 'instrument' | fixed theme id
  greetingName: 'Hicham',
  show24h: true,
  // inputs: { port, label, iconKey, image(dataURL|null), hidden }
  inputs: null,               // null => use detected defaults
  // apps: { id, label, image, pinned, hidden, order }
  appsOverride: {},           // id -> { label?, image?, pinned?, hidden?, order? }
  privacyDone: {},            // checklist id -> true
};

function read(){
  try{
    const raw = localStorage.getItem(KEY);
    if(!raw) return {...DEFAULT_CONFIG};
    return {...DEFAULT_CONFIG, ...JSON.parse(raw)};
  }catch(e){ return {...DEFAULT_CONFIG}; }
}

function write(cfg){
  try{ localStorage.setItem(KEY, JSON.stringify(cfg)); return true; }
  catch(e){ return false; }
}

let _cfg = read();

export const Store = {
  all(){ return _cfg; },
  get(k){ return _cfg[k]; },
  set(k, v){ _cfg[k] = v; return write(_cfg); },
  patch(obj){ Object.assign(_cfg, obj); return write(_cfg); },
  reset(){ _cfg = {...DEFAULT_CONFIG}; return write(_cfg); },

  // Export / import so a cleared TV cache is recoverable.
  export(){ return JSON.stringify(_cfg, null, 2); },
  import(json){
    try{
      const incoming = JSON.parse(json);
      _cfg = {...DEFAULT_CONFIG, ...incoming};
      return write(_cfg);
    }catch(e){ return false; }
  },
};
