/* The cloud version without internet: the page itself is kept here, the files of the conferences are kept by store.js.
   With internet the newest version always wins. */
const NAME = "atlas-page", SHELL = ["./", "app.js", "sound.js", "store.js", "data/index.json"];
addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(clients.claim()));
addEventListener("fetch", e => { const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || u.searchParams.has("v")) return;
  e.respondWith((async () => { const c = await caches.open(NAME); try { const r = await fetch(e.request); if (r.ok) await c.put(u.origin + u.pathname, r.clone()); return r; } catch (x) { return (await c.match(e.request, { ignoreSearch: true })) || Response.error(); } })()); });
