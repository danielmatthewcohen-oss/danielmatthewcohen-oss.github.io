'use strict';
/* Playing without internet: checks that every part of the game is saved on this device, fetches what is missing,
   and offers to install it as an app. The saving itself is done by /sw.js. */
const OFF = { s: 'check', left: 0, install: null, tries: 0 };
const asApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const onPad = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function gameParts() { // everything the game needs, taken from the page itself so the list can't go stale
  const own = [...document.querySelectorAll('script[src], link[rel=stylesheet], link[rel=manifest], link[rel=apple-touch-icon]')].map(e => e.src || e.href), v = (own[0].match(/\?.*$/) || [''])[0];
  return [...new Set([new URL('./', location.href).href, ...own, new URL('js/practice.js' + v, location.href).href])];
}
async function savedCopy() { // where the helper keeps the newest copy
  const k = (await caches.keys()).filter(n => /^games-v\d+$/.test(n)).sort((a, b) => a.slice(7) - b.slice(7)).pop(); return k ? caches.open(k) : null;
}
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
async function checkOffline(fix) { // fix: fetch whatever is missing
  if (!('serviceWorker' in navigator) || !window.caches) return setOffline('none'); if (fix) setOffline('busy');
  try {
    if (fix || !await navigator.serviceWorker.getRegistration('/')) await navigator.serviceWorker.register('/sw.js');
    await within(navigator.serviceWorker.ready, 20000); const box = await savedCopy(); if (!box) return setOffline('missing'); const miss = [];
    for (const u of gameParts()) if (!await box.match(u, { ignoreSearch: true })) miss.push(u);
    if (miss.length && (fix || navigator.onLine)) await Promise.all(miss.map(async u => { try { const r = await fetch(u, { cache: 'reload' }); if (r.ok) { await box.put(u, r); miss[miss.indexOf(u)] = ''; } } catch (e) {} }));
    OFF.left = miss.filter(Boolean).length; setOffline(OFF.left ? 'missing' : 'ready');
  } catch (e) { setOffline(e.message === 'slow' ? 'missing' : 'none'); }
  if (OFF.s === 'missing' && navigator.onLine && OFF.tries++ < 8) setTimeout(() => checkOffline(), 15000); // keep trying by itself
}
function setOffline(s) {
  const first = s === 'ready' && !prefs.offOk; OFF.s = s; if (first) { prefs.offOk = true; savePrefs(); showToast('Saved on this device. You can play without internet now', 'auto'); }
  const el = $('offBox'); if (el) el.innerHTML = offlineRows();
}
function offlineRows() {
  const s = OFF.s, say = { check: ['Checking', 'Looking at what is saved on this device'], busy: ['Saving the game', 'This takes a few seconds'], ready: [navigator.onLine ? 'Ready to play without internet' : 'You are offline', navigator.onLine ? 'The whole game is saved on this device' : 'Everything still works, and your tower is saved as usual'], missing: ['Not saved yet', navigator.onLine ? 'Part of the game still has to be saved on this device' : 'Connect to the internet once to finish saving it'], none: ['Not available here', 'This browser can\'t keep a copy. Use Safari, Chrome or Edge, and not a private window'] }[s];
  let h = `<div class="set${s === 'ready' ? ' fine' : ''}"><span>${say[0]}<small>${say[1]}</small></span>${s === 'missing' && navigator.onLine ? '<button class="btn pri" data-m="offline">Save it now</button>' : icon(s === 'ready' ? 'check' : s === 'none' ? 'x' : 'clock')}</div>`;
  if (asApp()) return h;
  if (OFF.install) h += '<div class="set"><span>Install Skyward<small>Its own window and icon, like any other app</small></span><button class="btn" data-m="install">Install</button></div>';
  else if (onPad()) h += '<div class="set"><span>Put it on your Home Screen<small>In Safari, tap Share, then Add to Home Screen. Open it once from the new icon while you have internet, so it can save its own copy. The icon starts with an empty lot: bring your tower along with Save a copy and Open a copy.</small></span></div>';
  return h;
}
const offlineHTML = () => `<h4>Play offline</h4><div id="offBox">${offlineRows()}</div>`;
async function installApp() { const p = OFF.install; if (!p) return; OFF.install = null; p.prompt(); try { await p.userChoice; } catch (e) {} setOffline(OFF.s); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); OFF.install = e; setOffline(OFF.s); });
addEventListener('appinstalled', () => { OFF.install = null; showToast('Skyward is installed', 'auto'); setOffline(OFF.s); });
addEventListener('online', () => checkOffline()); addEventListener('offline', () => setOffline(OFF.s));
setTimeout(() => checkOffline(), 5000); // after the first pictures are up
