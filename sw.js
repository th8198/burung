// Offline play (PWA). The game's own files are kept as one set per version (node tools/swlist.mjs writes the
// list and the version below whenever files change), so a phone never mixes old and new files. three.js is one
// of them (lib/, so the game starts with no network at all once it has been opened); the fonts are kept the
// first time they load, and without them the device's own fonts are used. On localhost (development) the network comes first, so edits
// show at once and the cache is only the offline copy. Not used inside the Claude viewer (it allows no service
// workers) nor from a file:// page.
const VERSION = 'e3e74493d9cc';
const FILES = [
  'index.html',
  'hub.css',
  'manifest.json',
  'manifest.ko.json',
  'lib/BufferGeometryUtils.js',
  'lib/three.min.js',
  'js/bikes.js',
  'js/car.js',
  'js/career.js',
  'js/cars.js',
  'js/coachwork.js',
  'js/core.js',
  'js/course.js',
  'js/demo.js',
  'js/drive.js',
  'js/driver-save.js',
  'js/driver.js',
  'js/env.js',
  'js/exam.js',
  'js/guide.js',
  'js/hub.js',
  'js/i18n.js',
  'js/league.js',
  'js/lobby.js',
  'js/lot.js',
  'js/main.js',
  'js/modes.js',
  'js/peds.js',
  'js/props.js',
  'js/quiz.js',
  'js/rally-model.js',
  'js/rally-view.js',
  'js/rally.js',
  'js/replay.js',
  'js/roadnet.js',
  'js/scenes.js',
  'js/settings.js',
  'js/shop.js',
  'js/signals.js',
  'js/team.js',
  'js/tour.js',
  'js/traffic.js',
  'js/trains.js',
  'js/world.js',
  'js/zukan.js',
  'maps/fuchu.js',
  'textures/apartment.jpg',
  'textures/arcade.webp',
  'textures/asphalt.jpg',
  'textures/bay-studio.webp',
  'textures/block_wall.jpg',
  'textures/course-panels.jpg',
  'textures/district.webp',
  'textures/facade-balcony.webp',
  'textures/facade-cafe.webp',
  'textures/facade-graphite.webp',
  'textures/facade-ivory.webp',
  'textures/facade-market.webp',
  'textures/facade-porch.webp',
  'textures/facade-ribbon.webp',
  'textures/facade-shutter.webp',
  'textures/far_city_1.webp',
  'textures/far_city_2.webp',
  'textures/fuchu-spring.jpg',
  'textures/grass.jpg',
  'textures/ground_concrete.jpg',
  'textures/ground_gravel.jpg',
  'textures/ground_vacant.jpg',
  'textures/gutter.jpg',
  'textures/home_real.jpg',
  'textures/horizons.webp',
  'textures/house_wall.jpg',
  'textures/house_wall_2.jpg',
  'textures/int_dash.jpg',
  'textures/int_headliner.jpg',
  'textures/int_trim.jpg',
  'textures/leaves.jpg',
  'textures/mode.webp',
  'textures/office.jpg',
  'textures/office_2.jpg',
  'textures/paddy.jpg',
  'textures/parts.webp',
  'textures/pilot.webp',
  'textures/pole_concrete.jpg',
  'textures/redline.webp',
  'textures/roof.jpg',
  'textures/sidewalk.jpg',
  'textures/sky.jpg',
  'textures/sky_dusk.jpg',
  'textures/sky_night.jpg',
  'textures/sky_overcast.jpg',
  'textures/storefront.jpg',
  'textures/storefront_2.jpg',
  'textures/street-probe.webp',
  'textures/title.jpg',
  'textures/trees.webp',
  'textures/vending.jpg',
  'textures/yard.jpg',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];
const SHELL = 'pd-shell-' + VERSION, FONT = 'pd-fonts-1';
const DEV = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(SHELL);
  // 'no-cache' asks the server whether each file changed (GitHub Pages lets browsers keep files for 10 minutes):
  // files that came with the page a moment ago, or did not change since the last version, are not downloaded again
  await c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // (and the copies of three.js taken from the CDN before it came with the game)
  for (const k of await caches.keys()) if ((k.startsWith('pd-shell-') && k !== SHELL) || k.startsWith('pd-libs-')) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/sw.js')) return;
    // the page itself, however it was asked for ('/', '/index.html#...')
    const key = req.mode === 'navigate' && !/\.[a-z0-9]+$/i.test(url.pathname) ? new URL('index.html', self.registration.scope).href : url.href.split('#')[0];
    e.respondWith((async () => {
      const c = await caches.open(SHELL);
      if (DEV) {
        try { const r = await fetch(req); if (r.ok) c.put(key, r.clone()); return r; }
        catch (er) { return (await c.match(key, { ignoreSearch: true })) || Response.error(); }
      }
      return (await c.match(key, { ignoreSearch: true })) || fetch(req);
    })());
    return;
  }
  if (url.hostname !== 'fonts.googleapis.com' && url.hostname !== 'fonts.gstatic.com') return;
  e.respondWith((async () => {
    const c = await caches.open(FONT), hit = await c.match(req.url);
    if (hit) return hit;
    try { const r = await fetch(req.url, { mode: 'cors', credentials: 'omit' }); if (r.ok) c.put(req.url, r.clone()); return r; }
    catch (er) { return Response.error(); }
  })());
});
