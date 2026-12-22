/* Where the show takes its data from. The same page works in two ways:
   full:  data.js is on the disk next to the page and holds the whole atlas (the programs for Windows and Mac, no internet needed);
   cloud: there is no data.js; a small index comes first, then one file for every conference that the journey needs.
   When the whole atlas is larger than the budget, only a region is loaded: the conferences of the start author and those
   which share the most people with them. */
"use strict";
const STORE = (() => {
const fold = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const slug = s => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const wordsOf = q => fold(q).split(/[\s,.]+/).filter(Boolean);
const fitsName = (key, w) => w.every(x => key.startsWith(x) || key.includes(" " + x) || key.includes("-" + x));
const keyOf = (name, alias) => fold(name + " " + (alias || []).join(" "));

/* ---- full: everything is in window.SS_DATA ---- */
function full(R) {
  const names = R.names.split("\n"), titles = R.pt.split("\n"), aOff = new Uint32Array(titles.length + 1), buf = [];
  R.pa.split(";").forEach((s, k) => { if (s) for (const x of new Set(s.split(","))) buf.push(+x); aOff[k + 1] = buf.length; });
  const data = { id: names.map((n, i) => String(i)), names, titles, aOff, aDat: Uint32Array.from(buf), ed: R.ed, apart: new Map(), total: null, loaded: new Set(R.conf.map((c, i) => i)), all: true };
  for (const k of ["ci", "cc", "cx", "cy", "pc", "py", "pk", "pp"]) data[k] = R[k];
  const confs = names.map(() => []), n = new Uint16Array(names.length); R.ci.forEach((i, v) => confs[i].push(R.cc[v]));
  for (let k = 0; k < titles.length; k++) if (R.pk[k] <= 1) for (let j = aOff[k]; j < aOff[k + 1]; j++) n[data.aDat[j]]++;
  let keys = null;
  return { cloud: false, meta: { conf: R.conf, topics: R.topics, gal: R.gal, links: R.links, site: R.site, qr: R.qr },
    async find(q, c) { keys = keys || names.map((s, i) => keyOf(s, R.alias[i])); const w = wordsOf(q), r = []; if (!w.length) return r;
      for (let i = 0; i < names.length && r.length < 7; i++) if (fitsName(keys[i], w) && (c < 0 || confs[i].includes(c))) r.push({ id: String(i), name: names[i], n: n[i], conf: confs[i] });
      return r; },
    async load() { return data; } };
}

/* ---- cloud: files made by build_data.py --cloud ---- */
async function cloud(base, budget) {
  const get = async (path, how) => { const r = await fetch(base + path, how); if (!r.ok) throw Error(`${path}: ${r.status}`); return r.json(); };
  /* files that were seen once stay in the browser, so that they come at once and also without internet; a changed file has a new ?v= */
  const box = window.caches ? await caches.open("atlas-data").catch(() => null) : null;
  const keep = async path => { const url = new URL(base + path, location.href).href, old = box && await box.match(url).catch(() => null); if (old) return old.json();
    const r = await fetch(url); if (!r.ok) throw Error(`${path}: ${r.status}`); if (box) { const copy = r.clone(); (async () => { await box.delete(url, { ignoreSearch: true }); await box.put(url, copy); const all = await box.keys(); for (const q of all.slice(0, Math.max(0, all.length - 1500))) await box.delete(q); })().catch(() => {}); } return r.json(); };
  if (navigator.serviceWorker && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
  const meta = await get("index.json", { cache: "no-cache" }), num = new Map(meta.conf.map((c, i) => [c.id, i])), parts = new Map(), found = new Map();
  const part = c => { if (!parts.has(c)) { const p = keep(`c/${meta.conf[c].id}.json?v=${meta.conf[c].v}`); parts.set(c, p); p.then(d => { meta.conf[c].qr = d.qr; }, () => parts.delete(c)); } return parts.get(c); };
  const bucket = b => { if (!found.has(b)) { const p = keep(`f/${[...b].map(x => x.codePointAt(0).toString(16)).join("-")}.json?v=${meta.find[b]}`); found.set(b, p); p.catch(() => found.delete(b)); } return found.get(b); };
  const share = new Map(); for (const [a, b, n] of meta.links) for (const [x, y] of [[a, b], [b, a]]) (share.get(x) || share.set(x, new Map()).get(x)).set(y, n);

  /* the conferences around the seeds: again and again the one that shares the most people with those already chosen */
  function region(seeds) {
    const got = new Set(), gain = new Map(); let room = budget;
    const add = c => { got.add(c); gain.delete(c); room -= meta.conf[c].kb; for (const [d, n] of share.get(c) || []) if (!got.has(d)) gain.set(d, (gain.get(d) || 0) + n); };
    for (const c of seeds) if (!got.has(c) && (!got.size || room - meta.conf[c].kb > -budget)) add(c);
    for (;;) { let best = -1, most = 0; for (const [c, n] of gain) if (n > most && meta.conf[c].kb <= room) { most = n; best = c; } if (best < 0) return got; add(best); }
  }
  /* one table out of the files of several conferences: a person gets one number, however many conferences he or she is in */
  function join(list) {
    const at = new Map(), d = { id: [], names: [], titles: [], pc: [], py: [], pk: [], pp: [], ed: [], apart: new Map(), total: new Map() }, off = [0], who = [], circles = [];
    for (const [c, f] of list) {
      const names = f.n.split("\n"), here = names.map((n, j) => { const id = f.id[j] || slug(n); let i = at.get(id); if (i === undefined) { i = d.id.length; at.set(id, i); d.id.push(id); d.names.push(n); } circles.push([i, c, f.x[j], f.y[j]]); return i; });
      for (const j in f.m) d.total.set(here[j], f.m[j].map(([id, n]) => [num.get(id), n]).filter(q => q[0] !== undefined));
      f.t.split("\n").forEach((t, k) => { d.titles.push(t); d.pc.push(c); d.py.push(f.py[k]); d.pk.push(f.pk[k]); d.pp.push(f.pp[k]); for (const j of new Set(f.a[k])) who.push(here[j]); off.push(who.length); });
      for (const [y, place] of f.ed) d.ed.push([c, y, place]);
      for (let j = 0; j < f.w.length; j += 2) for (const [a, b] of [[f.w[j], f.w[j + 1]], [f.w[j + 1], f.w[j]]]) (d.apart.get(here[a]) || d.apart.set(here[a], new Set()).get(here[a])).add(here[b]);
    }
    circles.sort((a, b) => a[0] - b[0]); [d.ci, d.cc, d.cx, d.cy] = [0, 1, 2, 3].map(k => circles.map(q => q[k]));
    d.aOff = Uint32Array.from(off); d.aDat = Uint32Array.from(who); d.loaded = new Set(list.map(q => q[0])); return d;
  }
  return { cloud: true, meta,
    async find(q, c) { const w = wordsOf(q), long = w.filter(x => x.length > 1).sort((a, b) => b.length - a.length); if (!long.length) return [];
      const b = [...long[0]].slice(0, 2).join(""); if (!meta.find[b]) return []; const r = [];
      for (const [name, id, n, conf, alias] of await bucket(b)) { const cs = conf.map(x => num.get(x)); if (fitsName(keyOf(name, alias), w) && (c < 0 || cs.includes(c))) r.push({ id: id || slug(name), name, n, conf: cs }); if (r.length === 7) break; }
      return r; },
    /* c: one conference or -1; people: whose conferences must be there; step(share) tells how much has come */
    async load(c, people = [], step = () => {}) {
      const every = meta.conf.reduce((a, q) => a + q.kb, 0) <= budget; let want;
      if (c >= 0) want = [c]; else if (every) want = meta.conf.map((q, i) => i);
      else { const seeds = people.flatMap(p => p.conf); if (!seeds.length) { let r = Math.random() * meta.conf.reduce((a, q) => a + Math.sqrt(q.kb), 0); seeds.push(Math.max(0, meta.conf.findIndex(q => (r -= Math.sqrt(q.kb)) <= 0))); } want = [...region(seeds)]; }
      const sum = want.reduce((a, i) => a + meta.conf[i].kb, 0), got = []; let done = 0, next = 0, failed = null;
      await Promise.all(Array.from({ length: 8 }, async () => { while (next < want.length) { const i = want[next++]; try { got.push([i, await part(i)]); } catch (e) { failed = e; } done += meta.conf[i].kb; step(done / sum); } }));
      if (!got.length) throw failed; got.sort((a, b) => a[0] - b[0]); const keep = new Set(want); for (const i of [...parts.keys()]) if (!every && !keep.has(i)) parts.delete(i);
      return { ...join(got), all: c < 0 && got.length === meta.conf.length }; } };
}
return { open: (budget = 12000) => window.SS_DATA ? Promise.resolve(full(window.SS_DATA)) : cloud("data/", budget), fold };
})();
