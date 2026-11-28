/* Bezel test double for window.tizen, used only by tools/tv-test.html.
   It mimics what a Samsung TV reports (HDMI ports with detected names, store
   apps with icon paths, the TV viewer and Samsung Home apps) so the real
   Tizen code paths in js/caps.js run in a normal browser. Every call is
   recorded in window.fakeTizen.calls for inspection. */
(function () {
  'use strict';
  var calls = [];
  function log(name, args) { calls.push({ name: name, args: Array.prototype.slice.call(args) }); }
  function later(fn) { setTimeout(fn, 10); }

  var ports = {
    connected: [
      { type: 'HDMI', number: 1, editName: 'Xbox Series X', signal: true },
      { type: 'HDMI', number: 3, editName: 'SHIELD', signal: true }
    ],
    disconnected: [
      { type: 'HDMI', number: 2, editName: 'Nintendo Switch' },
      { type: 'HDMI', number: 4, editName: 'HT-RT3' },
      { type: 'TV', number: 1 }
    ]
  };
  var apps = [
    { id: '3201907018807', name: 'Netflix', show: true, iconPath: '/opt/share/webappservice/apps_icon/FirstScreen/3201907018807/250x250.png' },
    { id: '111299001912', name: 'YouTube', show: true, iconPath: '' },
    { id: 'AbCdEfGhIj.Plex', name: 'Plex', show: true, iconPath: '/opt/usr/apps/AbCdEfGhIj/shared/res/icon.png' },
    { id: 'org.tizen.browser', name: 'Internet', show: true },
    { id: 'com.samsung.tv.csfs', name: 'Smart Hub', show: true },
    { id: 'org.tizen.tv-viewer', name: 'TV', show: true },
    { id: 'org.tizen.settings', name: 'Settings', show: false },
    { id: 'com.samsung.tv.store', name: 'Apps', show: true },
    { id: 'Abc1234567.SomeService', name: 'Update service', show: false },
    { id: 'BezelHome1.Bezel', name: 'Bezel', show: true },
    // what a real S92D also reports (Samsung's own apps and plumbing)
    { id: 'com.samsung.tv.coba.setting', name: 'Settings', show: true },
    { id: 'com.samsung.tv.quicksetting', name: 'QuickSetting', show: true },
    { id: 'com.samsung.tv.cobalt-app-9224', name: 'App', show: true },
    { id: 'org.tizen.AgingApp', name: 'AgingApp', show: true },
    { id: 'com.samsung.tv.ambient-support', name: 'AmbientSupport', show: true },
    { id: 'org.tizen.rm-network-status', name: ' Network status widget ', show: true },
    { id: 'com.samsung.tv.acr', name: 'ACRServiceApp', show: false },
    { id: 'org.volt.apps', name: 'Apps', show: true },
    { id: 'Lng0123456.Longname', name: 'A Very Long Application Name That Keeps Going On And On', show: true },
    { id: 'Lng0123457.Other', name: 'Another Rather Long Streaming Service Name', show: true },
    { id: 'org.tizen.homesetting', name: 'HomeSetting', show: true },
    { id: 'com.samsung.tv.coba.setting.networksettings', name: 'NetworkSettings', show: true },
    { id: 'com.samsung.tv.coba.setting.screenratio', name: 'ScreenRatio Setting', show: true }
  ];
  var listeners = {}, nextId = 1, launchFails = {};

  window.tizen = {
    ApplicationControl: function (operation, uri, mime, category, data) {
      this.operation = operation; this.uri = uri; this.mime = mime; this.category = category; this.data = data || [];
    },
    systeminfo: {
      getPropertyValue: function (prop, ok, fail) { log('getPropertyValue', arguments); later(function () { prop === 'VIDEOSOURCE' ? ok(JSON.parse(JSON.stringify(ports))) : fail(new Error('unsupported')); }); },
      addPropertyValueChangeListener: function (prop, fn) { log('addPropertyValueChangeListener', arguments); listeners[nextId] = fn; return nextId++; },
      removePropertyValueChangeListener: function (id) { delete listeners[id]; },
      getCapability: function (key) { return { 'http://tizen.org/feature/platform.version': '9.0', 'http://tizen.org/system/model_name': 'QE55S92D (fake)' }[key] || ''; }
    },
    tvwindow: {
      setSource: function (src, ok) { log('setSource', arguments); later(function () { ok(src, 'MAIN'); }); },
      show: function (ok) { log('show', arguments); later(function () { ok(['0px', '0px', '1920px', '1080px'], 'MAIN'); }); },
      hide: function (ok) { log('hide', arguments); later(ok); },
      getSource: function () { return { type: 'HDMI', number: 3 }; }
    },
    application: {
      getAppsInfo: function (ok) { log('getAppsInfo', arguments); later(function () { ok(JSON.parse(JSON.stringify(apps))); }); },
      getAppInfo: function (id) { var a = apps.filter(function (x) { return x.id === id; })[0]; if (!a) throw new Error('NotFoundError'); return a; },
      launch: function (id, ok, fail) { log('launch', arguments); later(function () { launchFails[id] ? fail(new Error('launch denied')) : ok(); }); },
      launchAppControl: function (control, id, ok, fail) {
        log('launchAppControl', [control.operation, id]);
        later(function () { launchFails[control.operation] ? fail(new Error('no app for ' + control.operation)) : ok(); });
      },
      getCurrentApplication: function () { return { appInfo: { id: 'BezelHome1.Bezel' }, exit: function () {}, hide: function () {} }; }
    },
    tvinputdevice: { registerKey: function (k) { log('registerKey', arguments); } }
  };

  window.fakeTizen = {
    calls: calls,
    // Simulate a device switching on: HDMI 2 gets a signal.
    plugIn: function (n) {
      ports.disconnected = ports.disconnected.filter(function (p) { if (p.number === n && p.type === 'HDMI') { ports.connected.push(p); return false; } return true; });
      Object.keys(listeners).forEach(function (id) { listeners[id](); });
    },
    failLaunch: function (id) { launchFails[id] = true; }
  };
})();
