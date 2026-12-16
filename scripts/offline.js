// Cache only static files in this export. Never store auth, API or user requests.
const { readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { createHash } = require('node:crypto');

const files = readdirSync('dist', { recursive: true })
  .map(path => path.replaceAll('\\', '/'))
  .filter(path => /\.(js|ttf|svg|webp|png|mp3|m4a)$/.test(path) || path === 'index.html')
  .sort();
const hash = createHash('sha256');
for (const file of files) hash.update(file).update(readFileSync('dist/' + file));
const version = hash.digest('hex').slice(0, 16);
writeFileSync('dist/offline.js', `
const prefix = 'buryat-learning-shell-';
const version = prefix + '${version}';
const base = self.registration.scope;
const files = ${JSON.stringify(files)}.map(path => new URL(path, base).href);
self.addEventListener('install', event => event.waitUntil(
  caches.open(version).then(cache => cache.addAll(files))
));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== version) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(base)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(base + 'index.html', { cacheName: version })));
  } else if (files.includes(request.url)) {
    event.respondWith(caches.match(request, { cacheName: version }).then(hit => hit || fetch(request)));
  }
});
`);
