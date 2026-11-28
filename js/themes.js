/* ============================================================
   Bezel — calendar themes. Driven by the TV clock only (no
   location, no network), so they work offline. Each moment shifts
   the accent colour and adds a short note to the date line.
   Classy, never cute: no confetti, no emoji.
   Priority: a special day > a period (holidays, birthday month) > the season.
   ============================================================ */
(function (Bezel) {
  'use strict';

  var ACCENTS = {
    cyan:     { label: 'Cyan',     color: '#33d9c6' },
    ice:      { label: 'Ice',      color: '#9cc3ff' },
    sage:     { label: 'Sage',     color: '#7fd6a0' },
    amber:    { label: 'Amber',    color: '#e0a96d' },
    gold:     { label: 'Gold',     color: '#e3b24e' },
    platinum: { label: 'Platinum', color: '#e6e9ee' }
  };

  var SEASONS = {
    spring: { label: 'Spring', accent: '#7fd6a0' },
    summer: { label: 'Summer', accent: '#5fd0e0' },
    autumn: { label: 'Autumn', accent: '#e0a96d' },
    winter: { label: 'Winter', accent: '#9cc3ff' }
  };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

  /* Equinoxes and solstices (Meeus, "Astronomical Algorithms", ch. 27,
     mean values: within a few hours, which is all a date line needs). */
  function solarEvents(year) {
    var Y = (year - 2000) / 1000;
    var jde = [
      2451623.80984 + 365242.37404 * Y + 0.05169 * Y * Y - 0.00411 * Y * Y * Y - 0.00057 * Y * Y * Y * Y,
      2451716.56767 + 365241.62603 * Y + 0.00325 * Y * Y + 0.00888 * Y * Y * Y - 0.00030 * Y * Y * Y * Y,
      2451810.21715 + 365242.01767 * Y - 0.11575 * Y * Y + 0.00337 * Y * Y * Y + 0.00078 * Y * Y * Y * Y,
      2451900.05952 + 365242.74049 * Y - 0.06223 * Y * Y - 0.00823 * Y * Y * Y + 0.00032 * Y * Y * Y * Y
    ];
    return jde.map(function (j) { return new Date((j - 2440587.5) * 86400000); });
  }
  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function dayOfYear(d) {
    return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 86400000) + 1;
  }
  function nthWeekday(year, month, weekday, n) {   // e.g. 2nd Tuesday of October
    var first = new Date(year, month, 1);
    var offset = (weekday - first.getDay() + 7) % 7;
    return new Date(year, month, 1 + offset + (n - 1) * 7);
  }

  function seasonFor(d) {
    var ev = solarEvents(d.getFullYear());
    if (d < ev[0]) return 'winter';
    if (d < ev[1]) return 'spring';
    if (d < ev[2]) return 'summer';
    if (d < ev[3]) return 'autumn';
    return 'winter';
  }

  function specialDay(d, moments) {
    var m = d.getMonth(), day = d.getDate();
    if (moments.holidays) {
      if (m === 11 && day === 24) return { id: 'xmas-eve', label: 'Christmas Eve', accent: '#e8d3a2' };
      if (m === 11 && day === 25) return { id: 'xmas', label: 'Christmas', accent: '#e8d3a2' };
      if (m === 11 && day === 31) return { id: 'nye', label: "New Year's Eve", accent: '#e6e9ee' };
      if (m === 0 && day === 1) return { id: 'newyear', label: 'New Year', accent: '#e6e9ee' };
      if (m === 0 && day === 6) return { id: 'reyes', label: 'Reyes', accent: '#e3c17a' };
    }
    if (moments.engineer) {
      if (m === 2 && day === 14) return { id: 'pi', label: 'Pi Day · 3.14159', accent: '#33d9c6' };
      if (dayOfYear(d) === 256) return { id: 'programmers', label: "Programmers' Day · 0x100", accent: '#33d9c6' };
      if (sameDay(d, nthWeekday(d.getFullYear(), 9, 2, 2))) return { id: 'ada', label: 'Ada Lovelace Day', accent: '#33d9c6' };
    }
    if (moments.seasons) {
      var names = ['March equinox', 'June solstice', 'September equinox', 'December solstice'];
      var starts = ['spring', 'summer', 'autumn', 'winter'];   // the season each event begins
      var ev = solarEvents(d.getFullYear());
      for (var i = 0; i < 4; i++) {
        if (sameDay(d, ev[i])) return { id: 'solar-' + i, label: names[i], accent: SEASONS[starts[i]].accent };
      }
    }
    return null;
  }

  function period(d, moments, birthMonth) {
    var m = d.getMonth(), day = d.getDate();
    if (moments.holidays && ((m === 11 && day >= 20) || (m === 0 && day <= 6))) {
      return { id: 'holidays', label: 'Holidays', accent: '#e8d3a2' };
    }
    if (moments.birthday && birthMonth && m === birthMonth - 1) {
      return { id: 'birthday', label: 'Birthday month', accent: '#e3b24e', birthday: true };
    }
    return null;
  }

  // The look for a moment in time, given the user's settings.
  function resolve(cfg, d) {
    d = d || new Date();
    var moments = cfg.moments || {};
    var season = SEASONS[seasonFor(d)];
    var t = specialDay(d, moments) || period(d, moments, cfg.birthMonth) ||
      (moments.seasons ? { id: seasonFor(d), label: season.label, accent: season.accent } :
        { id: 'plain', label: '', accent: ACCENTS.cyan.color });
    var p = period(d, moments, cfg.birthMonth);
    return {
      id: t.id,
      label: t.label,
      accent: cfg.accent !== 'calendar' && ACCENTS[cfg.accent] ? ACCENTS[cfg.accent].color : t.accent,
      birthdayMonth: !!(p && p.birthday)
    };
  }

  function apply(theme) {
    var root = document.documentElement.style;
    var hex = theme.accent.replace('#', '');
    var n = parseInt(hex, 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    root.setProperty('--accent', theme.accent);
    root.setProperty('--accent-soft', 'rgba(' + r + ',' + g + ',' + b + ',.18)');
  }

  Bezel.themes = { ACCENTS: ACCENTS, MONTHS: MONTHS, resolve: resolve, apply: apply, solarEvents: solarEvents };
})(window.Bezel);
