/* ============================================================
   Bezel — calendar theme engine. Driven by the TV clock only
   (no location, no network) so it works offline.
   Themes shift the accent + ambient subtly. Classy, never cute.
   User can force a theme or a fixed accent in Settings.
   ============================================================ */

// Each theme: accent (hex) + base ambient hue + a short label.
export const THEMES = {
  instrument: { label:'Instrument', accent:'#33d9c6', hue:180, amb:0.40 },
  spring:     { label:'Spring',     accent:'#56cf93', hue:146, amb:0.38 },
  summer:     { label:'Summer',     accent:'#35c9d9', hue:190, amb:0.40 },
  autumn:     { label:'Autumn',     accent:'#cf9b5a', hue:34,  amb:0.38 },
  winter:     { label:'Winter',     accent:'#8fb6ff', hue:214, amb:0.36 },
  birthday:   { label:'Birthday',   accent:'#e3b24e', hue:42,  amb:0.34 },
  newyear:    { label:'New Year',   accent:'#d7dce3', hue:210, amb:0.30 },
};

// User's birthday month (August). Editable in Settings later.
const BIRTHDAY_MONTH = 8;

function seasonFor(month){
  if (month >= 3 && month <= 5)  return 'spring';
  if (month >= 6 && month <= 8)  return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

// Returns the theme id the calendar implies for a given Date.
export function autoThemeId(d = new Date()){
  const m = d.getMonth() + 1, day = d.getDate();
  // New Year window: Dec 29 .. Jan 2
  if ((m === 12 && day >= 29) || (m === 1 && day <= 2)) return 'newyear';
  // Birthday: all of August gets a quiet variant, with a special greeting on the day
  if (m === BIRTHDAY_MONTH) return 'birthday';
  return seasonFor(m);
}

// Resolve the active look from config + clock.
export function resolveTheme(cfg, d = new Date()){
  let id;
  if (cfg.themeMode === 'auto') id = autoThemeId(d);
  else id = THEMES[cfg.themeMode] ? cfg.themeMode : 'instrument';

  const t = THEMES[id] || THEMES.instrument;
  const accent = cfg.accent || t.accent;     // user override wins
  return {
    id,
    label: t.label,
    accent,
    hue: t.hue,
    amb: t.amb,
    isBirthday: id === 'birthday',
    isBirthdayDay: id === 'birthday' && (d.getDate() === 15), // tweakable exact day
  };
}

// hex -> "r,g,b"
function rgb(hex){
  const h = hex.replace('#','');
  const n = parseInt(h.length===3 ? h.split('').map(c=>c+c).join('') : h, 16);
  return [(n>>16)&255,(n>>8)&255,n&255];
}

// Push the active theme into CSS custom properties.
export function applyTheme(theme){
  const r = document.documentElement.style;
  const [R,G,B] = rgb(theme.accent);
  r.setProperty('--accent', theme.accent);
  r.setProperty('--accent-dim', `rgba(${R},${G},${B},.16)`);
  r.setProperty('--accent-glow', `rgba(${R},${G},${B},.45)`);
  // readable ink on an accent fill: dark for light accents, light for dark ones
  const lum = (0.2126*R + 0.7152*G + 0.0722*B);
  r.setProperty('--accent-ink', lum > 150 ? '#07140f' : '#06121a');
  r.setProperty('--amb', String(theme.amb));
}
