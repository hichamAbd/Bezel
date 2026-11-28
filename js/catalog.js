/* ============================================================
   Bezel — what Bezel knows about devices and apps.
   Device pictures are original renders of generic device shapes
   (tools/render), one per key: img/devices/<key>.webp plus a soft
   <key>-bg.webp for the background. No product photos, no logos.
   ============================================================ */
(function (Bezel) {
  'use strict';

  // match: how a name the TV reports for an HDMI port maps to a picture.
  var DEVICES = [
    { key: 'xbox',       label: 'Xbox',              hue: 122, match: /\bxbox\b/i },
    { key: 'ps5',        label: 'PlayStation 5',     hue: 220, match: /playstation\s*5|\bps\s?5\b/i },
    { key: 'ps4',        label: 'PlayStation 4',     hue: 220, match: /playstation(\s*4)?\b|\bps\s?4\b/i },
    { key: 'switch2',    label: 'Nintendo Switch 2', hue: 2,   match: /switch\s*2|nintendo|\bswitch\b/i },
    { key: 'shield',     label: 'NVIDIA Shield',     hue: 142, match: /shield|nvidia/i },
    { key: 'appletv',    label: 'Apple TV',          hue: 206, match: /apple\s*tv/i },
    { key: 'firetv',     label: 'Fire TV',           hue: 28,  match: /fire\s*tv|amazon/i },
    { key: 'chromecast', label: 'Google TV',         hue: 265, match: /chromecast|google\s*tv/i },
    { key: 'bluray',     label: 'Blu-ray player',    hue: 190, match: /blu-?ray|\bbd\b|uhd\s*player|\bdvd\b|disc/i },
    { key: 'pc',         label: 'PC',                hue: 180, match: /\bpc\b|computer|laptop|desktop|\bnuc\b|\bmac\b|steam\s*deck/i },
    { key: 'receiver',   label: 'AV receiver',       hue: 40,  match: /receiver|\bavr\b|denon|marantz|yamaha|onkyo|sonos|sound\s*bar|soundbar|home\s*theat|\bht-/i },
    { key: 'retro',      label: 'Retro console',     hue: 300, match: /retro|\bsnes\b|\bnes\b|mega\s*drive|genesis|analogue|mister/i },
    { key: 'cable',      label: 'TV box',            hue: 52,  match: /cable|\bsat\b|set-?top|\bstb\b|decoder|descodificador|movistar|\bsky\b|freeview/i },
    { key: 'generic',    label: 'HDMI device',       hue: 200, match: null }
  ];

  // Names a TV gives a port when it has not recognised the device.
  var GENERIC_NAME = /^(hdmi|input|source|entrada|fuente|ingresso|sorgente|eingang|quelle|unknown|unrecognised|unrecognized|desconocido|dispositivo desconocido|sin dispositivo|no device|not connected|no conectado|disconnected|pc\/dvi)(\s*(hdmi|\d+))*$/i;

  function device(key) {
    for (var i = 0; i < DEVICES.length; i++) if (DEVICES[i].key === key) return DEVICES[i];
    return null;
  }

  // The device name the TV detected on a port, or '' when it is just "HDMI 1".
  function cleanDetected(name) {
    if (typeof name !== 'string') return '';
    var n = name.replace(/[\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim();
    if (!n || GENERIC_NAME.test(n.replace(/[_.-]+/g, ' '))) return '';
    return n.slice(0, 28);
  }
  function recognise(detected) {
    if (!detected) return null;
    for (var i = 0; i < DEVICES.length; i++) {
      if (DEVICES[i].match && DEVICES[i].match.test(detected)) return DEVICES[i];
    }
    return null;
  }

  // Merges what the TV reports for a port with what the user chose.
  // Returns everything the screen needs to draw that input.
  function describeInput(port, choice) {
    var chosen = choice && choice.device && choice.device !== 'auto' ? device(choice.device) : null;
    var auto = recognise(port.detected);
    var d = chosen || auto || device('generic');
    var label = chosen ? chosen.label : (port.detected || (auto ? auto.label : port.label));
    return {
      key: port.key, number: port.number, port: port.label,
      label: label, deviceKey: d.key, hue: d.hue,
      picture: d.key === 'generic' && !chosen && !port.detected ? null : 'img/devices/' + d.key + '.webp',
      backdrop: 'img/devices/' + d.key + '-bg.webp',
      known: !!(chosen || port.detected),
      connected: port.connected, active: port.active,
      hidden: !!(choice && choice.hidden),
      raw: port.raw
    };
  }

  /* Ambient colour for well-known apps (hue only: no logos, no artwork). */
  var APP_HUES = [
    [/netflix/i, 357], [/youtube/i, 0], [/prime\s*video|amazon/i, 196], [/disney/i, 226],
    [/apple\s*tv/i, 210], [/^max$|hbo/i, 232], [/plex/i, 40], [/spotify/i, 141],
    [/twitch/i, 265], [/jellyfin/i, 285], [/movistar/i, 196], [/rtve/i, 6],
    [/atresplayer/i, 22], [/mitele/i, 340], [/filmin/i, 350], [/dazn/i, 56],
    [/skyshowtime/i, 250], [/crunchyroll/i, 24], [/steam/i, 210], [/xbox/i, 122],
    [/geforce|nvidia/i, 85], [/samsung\s*tv\s*plus/i, 228], [/smartthings/i, 200],
    [/browser|internet/i, 205], [/gallery|galer/i, 30], [/music|m[uú]sica/i, 160]
  ];
  function appHue(name) {
    for (var i = 0; i < APP_HUES.length; i++) if (APP_HUES[i][0].test(name)) return APP_HUES[i][1];
    var h = 0;
    for (var j = 0; j < name.length; j++) h = (h * 31 + name.charCodeAt(j)) % 360;
    return h;
  }
  // "Prime Video" -> PV, "YouTube" -> YT, "Netflix" -> N, "Disney+" -> D+
  function monogram(name) {
    var n = String(name || '?');
    var plus = /\+$/.test(n) ? '+' : '';
    var words = n.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/);
    var m = words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?')[0] + plus;
    return m.toUpperCase();
  }

  /* Demo content for the web preview (no TV attached). */
  var MOCK_PORTS = [
    { type: 'HDMI', number: 1, editName: 'Xbox Series X', connected: true },
    { type: 'HDMI', number: 2, editName: 'Nintendo Switch 2', connected: true },
    { type: 'HDMI', number: 3, editName: 'SHIELD', connected: true },
    { type: 'HDMI', number: 4, editName: 'HDMI 4', connected: false }
  ];
  var MOCK_APPS = ['Netflix', 'YouTube', 'Prime Video', 'Disney+', 'Apple TV', 'Max', 'Plex',
    'Spotify', 'Twitch', 'Movistar Plus+', 'RTVE Play', 'DAZN', 'Steam Link', 'Internet',
    'Gallery', 'SmartThings', 'Samsung TV Plus', 'Filmin'].map(function (name) {
    return { id: 'demo.' + name.toLowerCase().replace(/[^a-z0-9]+/g, ''), name: name, icons: [] };
  });
  var MOCK_PINS = ['demo.netflix', 'demo.youtube', 'demo.primevideo', 'demo.disney', 'demo.plex', 'demo.spotify'];

  Bezel.catalog = {
    DEVICES: DEVICES, device: device, cleanDetected: cleanDetected, recognise: recognise,
    describeInput: describeInput, appHue: appHue, monogram: monogram,
    MOCK_PORTS: MOCK_PORTS, MOCK_APPS: MOCK_APPS, MOCK_PINS: MOCK_PINS
  };
})(window.Bezel);
