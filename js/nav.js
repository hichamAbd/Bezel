/* ============================================================
   Bezel — remote-control spatial navigation.
   Works with a TV remote (arrows + Enter + Back) and with a mouse
   or a keyboard for testing. Geometry-based so it handles the home
   grid and the settings sheet without hard-coded indices.
   ============================================================ */

const BACK_KEYS = new Set([8, 27, 10009]);     // Backspace, Esc, Tizen RETURN
const ENTER_KEYS = new Set([13, 32, 29443]);   // Enter, Space, Tizen OK
const DIRS = { 37:'left', 38:'up', 39:'right', 40:'down' };

export const Nav = {
  root: document.body,
  current: null,
  onBack: null,
  onFocus: null,

  setRoot(el){ this.root = el || document.body; this.refresh(); },

  _items(){
    return Array.from(this.root.querySelectorAll('.focusable'))
      .filter(el => el.offsetParent !== null && !el.hasAttribute('data-disabled'));
  },

  refresh(preferred){
    const items = this._items();
    if(!items.length){ this.current = null; return; }
    let next = preferred && items.includes(preferred) ? preferred
            : (this.current && items.includes(this.current) ? this.current : items[0]);
    this.focus(next);
  },

  focus(el){
    if(!el) return;
    if(this.current && this.current !== el) this.current.classList.remove('focus');
    this.current = el;
    el.classList.add('focus');
    if(this.onFocus) try{ this.onFocus(el); }catch(e){}
    try{ el.scrollIntoView({block:'nearest', inline:'nearest', behavior:'smooth'}); }catch(e){}
  },

  _rect(el){ const r = el.getBoundingClientRect(); return {cx:r.left+r.width/2, cy:r.top+r.height/2, r}; },

  move(dir){
    if(!this.current){ this.refresh(); return; }
    const from = this._rect(this.current);
    const horizontal = (dir==='left' || dir==='right');
    let best=null, bestScore=Infinity;
    for(const el of this._items()){
      if(el===this.current) continue;
      const t = this._rect(el);
      // left/right stay on the same row: the target must overlap vertically
      if(horizontal && (t.r.bottom <= from.r.top + 2 || t.r.top >= from.r.bottom - 2)) continue;
      const dx = t.cx-from.cx, dy = t.cy-from.cy;
      let primary, cross;
      if(dir==='left'){ if(dx > -8) continue; primary=-dx; cross=Math.abs(dy); }
      else if(dir==='right'){ if(dx < 8) continue; primary=dx; cross=Math.abs(dy); }
      else if(dir==='up'){ if(dy > -8) continue; primary=-dy; cross=Math.abs(dx); }
      else { if(dy < 8) continue; primary=dy; cross=Math.abs(dx); }
      // prefer aligned, then near. cross weighted heavily to keep columns/rows.
      const score = primary + cross*2.2;
      if(score < bestScore){ bestScore=score; best=el; }
    }
    if(best) this.focus(best);
  },

  activate(){
    if(this.current){ this.current.click(); }
  },

  init(){
    window.addEventListener('keydown', (e)=>{
      const code = e.keyCode;
      if(DIRS[code]){ e.preventDefault(); this.move(DIRS[code]); return; }
      if(ENTER_KEYS.has(code)){ e.preventDefault(); this.activate(); return; }
      if(BACK_KEYS.has(code)){ e.preventDefault(); if(this.onBack) this.onBack(); return; }
    });
    // pointer focus (mouse testing / pointer remotes): only when the pointer really moves,
    // so a resting cursor can't steal focus after the screen re-renders.
    let lx = -1, ly = -1;
    document.addEventListener('pointermove', (e)=>{
      if(e.clientX === lx && e.clientY === ly) return;
      lx = e.clientX; ly = e.clientY;
      const f = e.target.closest && e.target.closest('.focusable');
      if(f && this.root.contains(f) && f !== this.current) this.focus(f);
    });
  },
};
