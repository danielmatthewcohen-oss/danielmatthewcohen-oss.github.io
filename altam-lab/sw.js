/* Offline support for the study lab (GitHub Pages copy only; index.html registers it there).
   Online: every file is checked with the server on each visit, so the newest version always opens.
   Offline, or on a connection too slow to answer in 4 seconds: the copy saved on this device opens instead.
   The list of files is read from index.html itself, so nothing here needs editing when a file is added. */
const CACHE = 'altam-lab-v1';
const BASE = self.registration.scope;                       // https://…/altam-lab/
const CDN = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const mine = url => url.href.startsWith(BASE);

// CDN files are fetched with CORS so the browser can use the saved copy for scripts, styles and fonts.
async function get(url) {
  const res = await fetch(url, mine(new URL(url)) ? { cache: 'no-cache', credentials: 'same-origin' } : { mode: 'cors', credentials: 'omit' });
  if (!res.ok) throw new Error(res.status + ' ' + url);
  return res;
}
const urlsIn = (css, base) => Array.from(css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g), m => new URL(m[1], base).href);

// Everything the app needs: the page, its scripts and styles, the icons, and the fonts those styles use.
// The site's own files are all downloaded first and only then saved, so a dropped connection can't leave half of a new version.
async function saveAll() {
  const cache = await caches.open(CACHE), page = await get(BASE), html = await page.clone().text();
  const tags = (html.match(/<(?:script|link|img)\b[^>]*>/g) || []).filter(t => !/rel="(?:preconnect|dns-prefetch)"/.test(t));
  const links = tags.map(t => (/\b(?:src|href)="([^"#]+)"/.exec(t) || [])[1]).filter(Boolean).map(x => new URL(x.replace(/&amp;/g, '&'), BASE)).filter(u => mine(u) || CDN.includes(u.hostname));
  const all = Array.from(new Set(links.map(u => u.href).concat(new URL('icons/icon-192.png', BASE).href)));
  const own = all.filter(u => mine(new URL(u))), files = await Promise.all(own.map(async u => [u, await get(u)]));
  await Promise.all([[BASE, page]].concat(files).map(([u, r]) => cache.put(u, r)));
  // outside files are versioned and never change: fetch only what is missing
  let missing = 0;
  const keep = async url => { let r = await cache.match(url); if (!r) { r = await get(url); await cache.put(url, r.clone()); } return r; };
  await Promise.all(all.filter(u => !own.includes(u)).map(async url => {
    try {
      const r = await keep(url); if (!/\.css(\?|$)/.test(url) && !url.includes('fonts.googleapis.com')) return;
      const fonts = urlsIn(await r.text(), url).filter(f => /\.woff2(\?|$)/.test(f)); // every current browser takes woff2
      await Promise.all(fonts.map(f => keep(f).catch(() => { missing++; })));
    } catch (e) { missing++; }
  }));
  // the videos' pictures, listed in js/videos-data.js; their address changes when the picture does
  try {
    const data = await (await cache.match(new URL('js/videos-data.js', BASE).href)).text();
    const pics = Array.from(data.matchAll(/"id":"([\w-]+)"[^\n]*?"v":"(\w+)"/g), m => new URL(`videos/${m[1]}.jpg?v=${m[2]}`, BASE).href);
    await Promise.all(pics.map(u => keep(u).catch(() => { missing++; })));
    for (const r of await cache.keys()) if (r.url.startsWith(BASE + 'videos/') && !pics.includes(r.url)) await cache.delete(r);
  } catch (e) { /* no video list */ }
  return missing;
}

self.addEventListener('install', e => e.waitUntil(saveAll().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('altam-lab-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
// Each time the app starts it asks for this: save the newest version, and say whether everything is there.
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'offline-check') return;
  const tell = m => e.source && e.source.postMessage(Object.assign({ type: 'offline-ready' }, m));
  e.waitUntil(saveAll().then(missing => tell({ ok: !missing, missing }), async () => { const c = await caches.open(CACHE); tell({ ok: !!(await c.match(BASE)), unreachable: true }); }));
});

const slow = ms => new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms));
const offlineClients = new Set(); // pages opened from the saved copy keep using it, so old and new files never mix
async function fromCache(req, key) { const c = await caches.open(CACHE); return (await c.match(key || req, { ignoreVary: true })) || (await c.match(key || req, { ignoreVary: true, ignoreSearch: true })); }

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    const p = url.href.split(/[?#]/)[0]; if (p !== BASE && p !== BASE + 'index.html') return;
    e.respondWith((async () => {
      const net = fetch(BASE, { cache: 'no-cache', credentials: 'same-origin' });
      try { const res = await Promise.race([net, slow(4000)]); if (res.ok) return res; throw new Error('bad'); } catch (err) {
        const hit = await fromCache(req, BASE); if (!hit) return net;
        if (e.resultingClientId) offlineClients.add(e.resultingClientId); net.catch(() => {}); return hit;
      }
    })());
    return;
  }
  if (CDN.includes(url.hostname)) { // versioned files that never change: the saved copy first
    e.respondWith((async () => { const hit = await fromCache(req, req.url); if (hit) return hit; const res = await fetch(req); if (res.ok) (await caches.open(CACHE)).put(req.url, res.clone()); return res; })());
    return;
  }
  if (!mine(url) || url.pathname.endsWith('.mp4')) return; // videos go straight to the server, which can send them in pieces; js/videos.js keeps the saved ones
  if (url.href.startsWith(BASE + 'videos/')) { e.respondWith((async () => (await fromCache(req)) || fetch(req))()); return; }
  e.respondWith((async () => {
    if (offlineClients.has(e.clientId)) { const hit = await fromCache(req); if (hit) return hit; }
    const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
    try { return await Promise.race([net, slow(8000)]); } catch (err) { const hit = await fromCache(req); if (hit) { net.catch(() => {}); return hit; } return net; }
  })());
});
