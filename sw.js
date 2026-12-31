// Offline helper for every game on this site.
// Online: always fetches the newest files (and saves a copy).
// Offline: serves the saved copy, so games work without internet.
const CACHE = 'games-v28';
const PRECACHE = [
  "./",
  "chess/",
  "chess/css/app.css",
  "chess/data/puzzles.json",
  "chess/icons/icon-180.png",
  "chess/icons/icon-192.png",
  "chess/icons/icon-512.png",
  "chess/index.html",
  "chess/js/app.js",
  "chess/js/board.js",
  "chess/js/coach.js",
  "chess/js/core.js",
  "chess/js/engine.js",
  "chess/js/learn.js",
  "chess/js/lessons-a.js",
  "chess/js/lessons-b.js",
  "chess/js/openings.js",
  "chess/js/pieces.js",
  "chess/js/play.js",
  "chess/js/store.js",
  "chess/js/tags.js",
  "chess/js/text.js",
  "chess/js/train.js",
  "chess/js/ui.js",
  "chess/js/watch.js",
  "chess/manifest.webmanifest",
  "nfl-sim/",
  "nfl-sim/css/style.css",
  "nfl-sim/icons/icon-180.png",
  "nfl-sim/icons/icon-192.png",
  "nfl-sim/icons/icon-512.png",
  "nfl-sim/index.html",
  "nfl-sim/js/ai.js",
  "nfl-sim/js/data_rosters.js",
  "nfl-sim/js/data_teams.js",
  "nfl-sim/js/draft.js",
  "nfl-sim/js/gamesim.js",
  "nfl-sim/js/league.js",
  "nfl-sim/js/players.js",
  "nfl-sim/js/save.js",
  "nfl-sim/js/schedule.js",
  "nfl-sim/js/staff.js",
  "nfl-sim/js/story.js",
  "nfl-sim/js/ui.js",
  "nfl-sim/js/util.js",
  "nfl-sim/manifest.webmanifest",
  "nfl-sim/nba/",
  "nfl-sim/nba/index.html",
  "nfl-sim/core/util.js",
  "nfl-sim/core/league.js",
  "nfl-sim/core/season.js",
  "nfl-sim/core/offseason.js",
  "nfl-sim/core/staff.js",
  "nfl-sim/core/save.js",
  "nfl-sim/core/ux.js",
  "nfl-sim/core/story.js",
  "nfl-sim/core/ui.js",
  "nfl-sim/sports/nba_data.js",
  "nfl-sim/sports/nba.js",
  "nfl-sim/nhl/",
  "nfl-sim/nhl/index.html",
  "nfl-sim/sports/nhl_data.js",
  "nfl-sim/sports/nhl.js",
  "nfl-sim/mlb/",
  "nfl-sim/mlb/index.html",
  "nfl-sim/sports/mlb_data.js",
  "nfl-sim/sports/mlb.js",
  "nfl-sim/soccer/",
  "nfl-sim/soccer/index.html",
  "nfl-sim/sports/soccer_data.js",
  "nfl-sim/sports/soccer.js",
  "nfl-sim/sports/soccer_ui.js",
  "perfidy/",
  "perfidy/css/style.css",
  "perfidy/icons/icon-180.png",
  "perfidy/icons/icon-192.png",
  "perfidy/icons/icon-512.png",
  "perfidy/index.html",
  "perfidy/js/advice.js",
  "perfidy/js/ai.js",
  "perfidy/js/board.js",
  "perfidy/js/data.js",
  "perfidy/js/dip.js",
  "perfidy/js/engine.js",
  "perfidy/js/envoy.js",
  "perfidy/js/faces.js",
  "perfidy/js/game.js",
  "perfidy/js/guide.js",
  "perfidy/js/home.js",
  "perfidy/js/paper.js",
  "perfidy/js/reveal-play.js",
  "perfidy/js/reveal.js",
  "perfidy/js/shapes.js",
  "perfidy/js/sound.js",
  "perfidy/js/store.js",
  "perfidy/js/talk.js",
  "perfidy/js/ui-base.js",
  "perfidy/js/ui-home.js",
  "perfidy/js/ui-orders.js",
  "perfidy/js/ui-paper.js",
  "perfidy/js/ui-post.js",
  "perfidy/js/ui-turn.js",
  "perfidy/js/ui-watch.js",
  "perfidy/js/ui.js",
  "perfidy/manifest.webmanifest",
  "skyward/",
  "skyward/css/style.css",
  "skyward/css/moments.css",
  "skyward/icons/icon-180.png",
  "skyward/icons/icon-192.png",
  "skyward/icons/icon-512.png",
  "skyward/index.html",
  "skyward/js/sim.js",
  "skyward/js/life.js",
  "skyward/js/events.js",
  "skyward/js/family.js",
  "skyward/js/city.js",
  "skyward/js/goals.js",
  "skyward/js/guide.js",
  "skyward/js/scenarios.js",
  "skyward/js/cast.js",
  "skyward/js/insight.js",
  "skyward/js/pilot.js",
  "skyward/js/start.js",
  "skyward/js/practice.js",
  "skyward/js/models.js",
  "skyward/js/rooms.js",
  "skyward/js/shaders.js",
  "skyward/js/gl.js",
  "skyward/js/audio.js",
  "skyward/js/music.js",
  "skyward/js/ui.js",
  "skyward/js/vips.js",
  "skyward/js/lights.js",
  "skyward/js/input.js",
  "skyward/js/panel.js",
  "skyward/js/reports.js",
  "skyward/js/menu.js",
  "skyward/js/brain.js",
  "skyward/js/alerts.js",
  "skyward/js/aims.js",
  "skyward/js/rates.js",
  "skyward/js/lab.js",
  "skyward/js/offline.js",
  "skyward/js/moments.js",
  "skyward/js/tour.js",
  "skyward/js/main.js",
  "skyward/manifest.webmanifest",
  "index.html"
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

// Every file gets three tries. A file that is really gone (404) is skipped.
async function keep(cache, u) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(new Request(u, { cache: 'reload' }));
      if (res.ok) return await cache.put(u, res);
      if (res.status === 404) return;
      throw new Error(res.status);
    } catch (err) {
      if (i > 1) throw err;
      await new Promise(r => setTimeout(r, 600 * (i + 1)));
    }
  }
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const older = (await caches.keys()).some(k => k.startsWith('games-') && k !== CACHE), cache = await caches.open(CACHE);
  const all = await Promise.allSettled(PRECACHE.map(u => keep(cache, u)));
  // cut off halfway through an update: the complete older copy stays, and the next visit tries again
  if (older && all.some(r => r.status === 'rejected')) { await caches.delete(CACHE); throw new Error('update incomplete'); }
  await self.skipWaiting();
})()));

// Files are saved without their ?v= number. This finds one, but only if it was saved together with a page that asks for that number.
async function sameVersion(cache, req, url) {
  const page = url.search && await cache.match('/' + url.pathname.split('/')[1] + '/index.html');
  return page && (await page.text()).includes(url.search + '"') ? cache.match(req, { ignoreSearch: true }) : null;
}

let slowUntil = 0; // connected, but nothing comes through: for a minute, use the saved copy without waiting

// Take over open pages and drop copies saved by older versions.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('games-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const mine = url.origin === location.origin;
  if (!mine && !FONT_HOSTS.includes(url.hostname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (Date.now() < slowUntil) { const now = await cache.match(req) || await sameVersion(cache, req, url); if (now) return now; }
    // 'no-cache' asks the server whether each file changed, so a page never mixes old and new scripts
    const net = fetch(req, mine ? { cache: 'no-cache' } : undefined).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    });
    try {
      // wait up to 5 seconds for the network before falling back to the saved copy
      return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 5000))]);
    } catch (err) {
      if (err.message === 'slow') slowUntil = Date.now() + 60000;
      const hit = await cache.match(req) || await cache.match(req, { ignoreSearch: true }); // this exact version first
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const page = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname + '/index.html';
        const saved = (await cache.match(page)) || (await cache.match('/index.html'));
        if (saved) return saved;
      }
      return net.catch(() => Response.error());
    }
  })());
});
