/* ============================================================
   Bezel — original device illustrations (monoline silhouettes).
   These evoke the industrial FORM of each device. They are original
   line art, not brand logos or product photos, so they are safe to ship.
   A user-supplied picture (input.image) always overrides the icon.
   stroke:currentColor -> inherits accent on focus.
   ============================================================ */

const S = (inner, vb='0 0 64 64') =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

export const DEVICE_ICONS = {
  // tall console tower with top vent + status slot
  'console-tower': S('<rect x="22" y="4" width="20" height="56" rx="4"/><circle cx="32" cy="15" r="5.5"/><circle cx="32" cy="15" r="1.4" fill="currentColor"/><path d="M26 30h12M26 36h12"/>'),
  // tall console with a side curve (ps-style)
  'console-curve': S('<rect x="24" y="5" width="7" height="54" rx="3"/><path d="M31 20c6 1 10 5 10 12s-4 11-10 12"/><path d="M24 5h6M24 59h6"/>'),
  // older wide console (ps4-ish slab)
  'console-slab': S('<rect x="10" y="22" width="44" height="20" rx="3"/><path d="M10 32h44"/><circle cx="46" cy="32" r="1.6" fill="currentColor"/>'),
  // handheld with two side rails (switch)
  'handheld': S('<rect x="18" y="16" width="28" height="32" rx="4"/><rect x="8" y="14" width="10" height="36" rx="4"/><rect x="46" y="14" width="10" height="36" rx="4"/><circle cx="13" cy="21" r="1.6" fill="currentColor"/>', '0 0 64 64'),
  // streaming box (shield / set-top)
  'box': S('<rect x="12" y="24" width="40" height="18" rx="4"/><circle cx="44" cy="33" r="1.8" fill="currentColor"/><path d="M20 33h12"/>'),
  // streaming stick (fire / chromecast)
  'stick': S('<rect x="14" y="27" width="28" height="12" rx="6"/><path d="M42 33h8"/><circle cx="50" cy="33" r="3"/>'),
  // apple-tv-style puck
  'puck': S('<rect x="16" y="26" width="32" height="16" rx="5"/><circle cx="32" cy="34" r="2" fill="currentColor"/>'),
  // disc / blu-ray player
  'disc-player': S('<rect x="8" y="24" width="48" height="18" rx="3"/><circle cx="24" cy="33" r="5"/><circle cx="24" cy="33" r="1.4" fill="currentColor"/><path d="M38 30h12M38 36h8"/>'),
  // mini PC
  'pc': S('<rect x="20" y="10" width="24" height="44" rx="4"/><path d="M26 18h12M26 24h12"/><circle cx="32" cy="46" r="2.2"/>'),
  // AV receiver / soundbar
  'receiver': S('<rect x="6" y="26" width="52" height="14" rx="3"/><circle cx="18" cy="33" r="3.4"/><circle cx="30" cy="33" r="3.4"/><path d="M42 30h10M42 36h10"/>'),
  // retro cartridge console
  'retro': S('<rect x="12" y="20" width="40" height="26" rx="3"/><rect x="26" y="12" width="12" height="10" rx="2"/><path d="M20 38h8M36 38h8"/>'),
  // generic hdmi plug
  'hdmi': S('<path d="M18 26h28l-4 8H22z"/><path d="M26 34v6h12v-6"/><path d="M30 26v-6M34 26v-6"/>'),
  // plus (add)
  'add': S('<path d="M32 18v28M18 32h28"/>'),
  // gear
  'gear': S('<circle cx="32" cy="32" r="8"/><path d="M32 10v6M32 48v6M10 32h6M48 32h6M16 16l4 4M44 44l4 4M48 16l-4 4M20 44l-4 4"/>'),
  // home
  'home': S('<path d="M12 30l20-16 20 16"/><path d="M18 28v22h28V28"/>'),
};

/* Catalogue the user can pick from when assigning an icon to a detected input.
   hue = ambient background hue when that input is focused. */
export const DEVICE_CATALOG = [
  { key:'xbox',        label:'Xbox',            icon:'console-tower', hue:122 },
  { key:'switch2',     label:'Nintendo Switch 2', icon:'handheld',    hue:0   },
  { key:'shield',      label:'NVIDIA Shield',   icon:'box',           hue:142 },
  { key:'ps5',         label:'PlayStation 5',   icon:'console-curve', hue:214 },
  { key:'ps4',         label:'PlayStation 4',   icon:'console-slab',  hue:214 },
  { key:'appletv',     label:'Apple TV',        icon:'puck',          hue:206 },
  { key:'firetv',      label:'Fire TV',         icon:'stick',         hue:28  },
  { key:'chromecast',  label:'Google TV',       icon:'stick',         hue:265 },
  { key:'bluray',      label:'Blu-ray / UHD',   icon:'disc-player',   hue:190 },
  { key:'pc',          label:'PC / Mini PC',    icon:'pc',            hue:180 },
  { key:'receiver',    label:'AV Receiver',     icon:'receiver',      hue:40  },
  { key:'retro',       label:'Retro console',   icon:'retro',         hue:300 },
  { key:'cable',       label:'Cable / Sat box', icon:'box',           hue:52  },
  { key:'generic',     label:'HDMI device',     icon:'hdmi',          hue:180 },
];

export function iconSvg(key){ return DEVICE_ICONS[key] || DEVICE_ICONS['hdmi']; }

/* Studio pictures rendered by tools/render (one per catalogue key). */
export function catalogEntry(key){ return DEVICE_CATALOG.find(c => c.key === key) || null; }
export function pictureFor(key){ return catalogEntry(key) ? `./img/devices/${key}.webp` : null; }
export function backdropFor(key){ return catalogEntry(key) ? `./img/devices/${key}-bg.webp` : null; }

/* App tile mark: first letter, or a user image if present. */
export function appGlyph(app){
  if (app.image) return `<img src="${app.image}" alt="">`;
  const ch = (app.label || '?').trim()[0] || '?';
  return ch.toUpperCase();
}
