/* ATLAS science screensaver. Everything runs in the page. store.js brings the data: the whole atlas from the disk
   or, in the cloud version, only the conferences that the journey needs. */
"use strict";
(async () => {
const $ = s => document.querySelector(s), H_ = new URLSearchParams(location.hash.slice(1));
let store; try { store = await STORE.open(H_.has("budget") ? +H_.get("budget") : undefined); } catch (e) { $("#panel form").innerHTML = "<h1>ATLAS science</h1><p>The map did not load. Check the internet connection and open the page again.</p>"; return; }
let D = store.meta, NAMES = [], TITLES = [], NP = 0, NK = 0, NC = 0;           // the loaded part of the atlas, see setData()
const COL = ["#7ea2ff", "#c98cf0", "#4fd1a8", "#ff9a62", "#f2c14e", "#5cc8e0", "#f472b6", "#a3e635", "#e879f9", "#d6a77a", "#f87171", "#4ade5c"], GREY = "#8c98aa";
const GOLD = "#ffd166", STEP = ["#ffffff", "#ffd166", "#ff9a62", "#f472b6", "#c98cf0", "#7ea2ff", "#5cc8e0", "#4fd1a8", "#a3e635"];
const nf = n => n.toLocaleString("en-US");
/* pl(5, "work|works") -> "5 works" */
const word = (n, forms) => forms.split("|")[n === 1 ? 0 : 1], pl = (n, forms) => nf(n) + " " + word(n, forms);
const works = n => pl(n, "work|works");
const steps = n => pl(n, "handshake|handshakes");
const coau = n => pl(n, "co-author|co-authors");
const topicName = t => D.topics[t];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2;
const rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255);

/* ---- people <-> works ---- */
let aOff, aDat, pOff, pDat;
const authors = k => aDat.subarray(aOff[k], aOff[k + 1]), itemsOf = i => pDat.subarray(pOff[i], pOff[i + 1]);
/* "Preface", "Welcome message": real entries of the books, but dull on a screen, so shown only when there is nothing else */
const DULL = /^(preface|foreword|editorial|welcome|message|introduction$|committees?|.{0,40}(program|general) (co-?)?chairs?|.{0,12}reviewers)/i, dull = k => DULL.test(TITLES[k]);
const isWork = k => D.pk[k] <= 1;
let SC = -1;                                             // the chosen conference, -1 = the whole atlas
const inSc = k => SC < 0 || D.pc[k] === SC;
const worksOf = i => Array.from(itemsOf(i)).filter(k => isWork(k) && inSc(k));
/* co-authors: Map person -> list of joint works; `all` ignores the chosen conference */
function coauthors(i, all) {
  const m = new Map();
  for (const k of itemsOf(i)) if (isWork(k) && (all || inSc(k))) for (const j of authors(k)) if (j !== i) (m.get(j) || m.set(j, []).get(j)).push(k);
  return m;
}
/* breadth-first search: how many handshakes from `src` to everyone */
function bfs(src) {
  const d = new Int16Array(NP).fill(-1), par = new Int32Array(NP).fill(-1), seen = new Uint8Array(NK), order = [src];
  d[src] = 0;
  for (let q = 0; q < order.length; q++) { const a = order[q];
    for (const k of itemsOf(a)) { if (seen[k] || !isWork(k) || !inSc(k)) continue; seen[k] = 1;
      for (const b of authors(k)) if (d[b] < 0) { d[b] = d[a] + 1; par[b] = a; order.push(b); } } }
  return { d, par, order };
}
/* a shortest path to `to`, chosen at random among all the shortest ones, stronger ties more often */
function shortest(dist, to) {
  const path = [to];
  for (let a = to; dist.d[a] > 0;) { const c = [...coauthors(a)].filter(([b]) => dist.d[b] === dist.d[a] - 1); a = weighted(c, ([, ks]) => ks.some(k => !dull(k)) ? ks.length : .02)[0]; path.push(a); }
  return path.reverse();
}
function weighted(a, f) { const w = a.map(f); let r = Math.random() * w.reduce((s, x) => s + x, 0); for (let i = 0; i < a.length; i++) if ((r -= w[i]) <= 0) return a[i]; return a[a.length - 1]; }

/* ---- circles: a person has one in every conference where he or she took part ---- */
let cOff, cN, cTop, cFirst;
const spots = i => { const r = []; for (let v = cOff[i]; v < cOff[i + 1]; v++) r.push(v); return r; };
const spotIn = (i, c) => spots(i).find(v => D.cc[v] === c);
/* take a new set of conferences; all the numbers of people and works change */
function setData(d) {
  D = { ...store.meta, ...d }; NAMES = d.names; TITLES = d.titles; NP = NAMES.length; NK = TITLES.length; NC = d.ci.length; aOff = d.aOff; aDat = d.aDat;
  pOff = new Uint32Array(NP + 1); pDat = new Uint32Array(aDat.length); for (const a of aDat) pOff[a + 1]++; for (let i = 0; i < NP; i++) pOff[i + 1] += pOff[i];
  const to = pOff.slice(); for (let k = 0; k < NK; k++) for (let j = aOff[k]; j < aOff[k + 1]; j++) pDat[to[aDat[j]]++] = k;
  cOff = new Uint32Array(NP + 1); for (const i of D.ci) cOff[i + 1]++; for (let i = 0; i < NP; i++) cOff[i + 1] += cOff[i];
  cN = new Uint16Array(NC); cTop = new Int8Array(NC).fill(-1); cFirst = new Uint16Array(NC).fill(9999); const cnt = new Uint16Array(11);
  for (let i = 0; i < NP; i++) for (let v = cOff[i]; v < cOff[i + 1]; v++) { cnt.fill(0); let b = 0;
    for (const k of itemsOf(i)) if (D.pc[k] === D.cc[v]) { if (isWork(k)) cN[v]++; if (D.py[k] < cFirst[v]) cFirst[v] = D.py[k];
      const t = D.pp[k]; if (t >= 0 && ++cnt[t] > b) { b = cnt[t]; cTop[v] = t; } } }
}
/* only a part of the atlas is loaded: then the texts say so */
const some = () => SC < 0 && !D.all, around = () => `${D.loaded.size} conferences around here`;
const colV = v => cTop[v] >= 0 ? COL[cTop[v]] : GREY;
const GAL = new Map(D.gal.map(([c, x, y, r, n, host]) => [c, { c, x, y, r, n, host }]));
const galCol = c => { const t = D.conf[c].tp[0]; return t ? COL[t[0]] : GREY; };
const shared = (a, b) => (D.links.find(l => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a)) || [0, 0, 0])[2];
/* the main place of a person in the chosen scope: where most of the works are */
const mainSpot = i => { if (SC >= 0) return spotIn(i, SC) ?? spots(i)[0]; return spots(i).reduce((a, b) => cN[b] > cN[a] ? b : a); };
const radius = v => 5 + 2.4 * Math.sqrt(cN[v]);

/* ---- drawing: stars by WebGL, lines and names on a second canvas ---- */
const glc = $("#gl"), ovc = $("#ov"), gl = glc.getContext("webgl", { alpha: false, antialias: false }), ox = ovc.getContext("2d");
const VS = `attribute vec2 p; attribute float n; attribute vec3 c; attribute float a1; attribute float a2;
uniform vec2 cam, res; uniform float sc, dpr, T, dim, quiet; uniform int mode; uniform vec3 ramp[9]; varying vec3 col; varying float solid;
void main() {
  gl_Position = vec4((p - cam) * sc * 2. / res * vec2(1., -1.), 0., 1.);
  float r = (5. + 2.4 * sqrt(n)) * sc, m = .8 * dpr, b = dim, big = 1.; vec3 q = c;
  if (mode == 0) { q = mix(q, vec3(dot(q, vec3(.3, .59, .11))), .45 * quiet); b *= 1. - .7 * quiet; } solid = mode == 0 ? 1. - .4 * quiet : 1.;
  if (mode == 1) { if (a1 < 0. || a1 > T) b = .07; else { float f = exp(-3. * (T - a1)); int s = int(min(a1, 8.) + .5);
      for (int i = 0; i < 9; i++) if (i == s) q = ramp[i]; b = 1. + 1.4 * f; big = 1. + 1.2 * f; if (a1 < 1.5) big *= 1.6; } }
  if (mode == 2) { if (a1 > T) b = 0.; else { float f = exp(-1.7 * max(T - a2, 0.)); b = .6 + 1.3 * f; big = 1. + .8 * f; } }
  float a = mix(1.25, 1., smoothstep(.3, 3., r / dpr)); r = max(r, m) * big;
  gl_PointSize = b == 0. ? 0. : min(r * 6., 250.); if (b == 0.) gl_Position = vec4(3.); col = q * a * b;
}`, FS = `precision mediump float; varying vec3 col; varying float solid;
void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float h = 1. - d;
  float k = smoothstep(.37, .29, d); gl_FragColor = vec4(col * (k * (.95 - d * .9) + h * h * h * .16), k * .92 * solid); }`,
 VQ = `attribute vec2 q; uniform vec2 cam, res, o; uniform float sc, r; varying vec2 u; void main() { u = q; gl_Position = vec4((o + q * r - cam) * sc * 2. / res * vec2(1., -1.), 0., 1.); }`,
 FQ = `precision mediump float; varying vec2 u; uniform vec3 c; uniform float b; void main() { float d = length(u); float h = max(0., 1. - d); gl_FragColor = vec4(c * h * h * b, 1.); }`;
function prog(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p);
  return { p, a: n => gl.getAttribLocation(p, n), u: n => gl.getUniformLocation(p, n) }; }
const PS = prog(VS, FS), PQ = prog(VQ, FQ), buf = {}; for (const b of ["p", "n", "c", "a1", "a2", "q", "gp", "gn", "gc"]) buf[b] = gl.createBuffer();
const U = {}; for (const n of ["cam", "res", "sc", "dpr", "T", "dim", "quiet", "mode", "ramp"]) U[n] = PS.u(n);
const UQ = {}; for (const n of ["cam", "res", "o", "sc", "r", "c", "b"]) UQ[n] = PQ.u(n);
const put = (b, arr, how) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[b]); gl.bufferData(gl.ARRAY_BUFFER, arr, how || gl.STATIC_DRAW); };
put("q", new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
let shown = [], act;                                     // circles of the scope; the last year each was active
const rampFlat = new Float32Array(STEP.flatMap(rgb));
function loadScope() {
  shown = []; for (let v = 0; v < NC; v++) if (SC < 0 || D.cc[v] === SC) shown.push(v);
  const p = new Float32Array(shown.length * 2), n = new Float32Array(shown.length), c = new Float32Array(shown.length * 3), pal = new Map([...COL, GREY].map(h => [h, rgb(h)]));
  shown.forEach((v, j) => { p[2 * j] = D.cx[v]; p[2 * j + 1] = D.cy[v]; n[j] = cN[v]; c.set(pal.get(colV(v)), 3 * j); });
  put("p", p); put("n", n); put("c", c); act = new Float32Array(shown.length); put("a1", act, gl.DYNAMIC_DRAW); put("a2", act, gl.DYNAMIC_DRAW);
}
let W = 1, H = 1, dpr = 1, rem = 16;
function resize() { W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); for (const c of [glc, ovc]) { c.width = W * dpr; c.height = H * dpr; }
  rem = parseFloat(getComputedStyle(document.documentElement).fontSize); }
addEventListener("resize", resize);

const cam = { x: 0, y: 0, w: 60000 };                    // centre and visible width, in units of the map
let V, used = new Set(), mode = 0, T = 0, dim = 1, clock = 0, quiet = 0;   // quiet 0..1: how far the other stars step back, see V.quiet
const clean = () => { V = { edges: [], marks: [], card: null, names: 1, comet: null, fan: null, quiet: 0 }; used = new Set(); mode = 0; dim = 1; };
const px = (x, y) => [(x - view.x) * view.s + W / 2, (y - view.y) * view.s + H / 2];
const view = { x: 0, y: 0, s: 1 };
function edgePt(e, u) { const mx = (e.a[0] + e.b[0]) / 2 - (e.b[1] - e.a[1]) * e.k, my = (e.a[1] + e.b[1]) / 2 + (e.b[0] - e.a[0]) * e.k, q = 1 - u;
  return [q * q * e.a[0] + 2 * q * u * mx + u * u * e.b[0], q * q * e.a[1] + 2 * q * u * my + u * u * e.b[1]]; }
function strokeEdge(e, col, w, alpha) {
  const [x0, y0] = px(...e.a), [x1, y1] = px(...edgePt(e, e.u / 2)), [x2, y2] = px(...edgePt(e, e.u));
  ox.beginPath(); ox.moveTo(x0, y0); ox.quadraticCurveTo(2 * x1 - (x0 + x2) / 2, 2 * y1 - (y0 + y2) / 2, x2, y2);
  ox.strokeStyle = col; ox.lineWidth = w; ox.globalAlpha = alpha; ox.stroke(); ox.globalAlpha = 1; }
function render() {
  const s = W / cam.w, t = clock;
  view.s = s; view.x = cam.x + Math.sin(t * .23) * cam.w * .006; view.y = cam.y + Math.cos(t * .19) * cam.w * .005;
  gl.viewport(0, 0, glc.width, glc.height); gl.clearColor(.018, .026, .042, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  gl.useProgram(PQ.p); gl.bindBuffer(gl.ARRAY_BUFFER, buf.q); const qa = PQ.a("q"); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i);
  gl.enableVertexAttribArray(qa); gl.vertexAttribPointer(qa, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(UQ.cam, view.x, view.y); gl.uniform2f(UQ.res, glc.width, glc.height); gl.uniform1f(UQ.sc, s * dpr);
  for (const g of GAL.values()) { if ((SC >= 0 && g.c !== SC) || (mode === 2 && !(born.get(g.c) <= T))) continue;
    gl.uniform2f(UQ.o, g.x, g.y); gl.uniform1f(UQ.r, g.r * 1.25); gl.uniform3fv(UQ.c, rgb(galCol(g.c))); gl.uniform1f(UQ.b, .27 * dim * (mode === 1 ? .35 : 1 - .45 * quiet)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  gl.useProgram(PS.p); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const feed = m => { for (const [n, k] of [["p", 2], ["n", 1], ["c", 3], ["a1", 1], ["a2", 1]]) { const a = PS.a(n); if (m && n[0] === "a") { gl.disableVertexAttribArray(a); continue; } gl.bindBuffer(gl.ARRAY_BUFFER, buf[(m || "") + n]); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, gl.FLOAT, false, 0, 0); } }; feed();
  gl.uniform2f(U.cam, view.x, view.y); gl.uniform2f(U.res, glc.width, glc.height); gl.uniform1f(U.sc, s * dpr); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.T, T); gl.uniform1f(U.dim, dim); gl.uniform1f(U.quiet, quiet); gl.uniform1i(U.mode, mode); gl.uniform3fv(U.ramp, rampFlat);
  gl.drawArrays(gl.POINTS, 0, shown.length);
  /* the people of the scene once more, over the quiet ones: co-authors a little brighter, the star we fly to brightest and larger */
  if (mode === 0 && quiet > .01) { const g = []; if (V.fan) for (const q of V.fan.to) g.push([q.v, .62 * V.fan.k, 1]); for (const m of V.marks) if (m.v !== undefined) g.push([m.v, m.main ? 1.25 : .85, m.main ? 1.5 : 1]);
    if (g.length) { const p = [], n = [], c = []; for (const [v, k, big] of g) { p.push(D.cx[v], D.cy[v]); n.push(((radius(v) * big - 5) / 2.4) ** 2); c.push(...rgb(colV(v)).map(x => x * k * quiet)); }
      put("gp", new Float32Array(p), gl.DYNAMIC_DRAW); put("gn", new Float32Array(n), gl.DYNAMIC_DRAW); put("gc", new Float32Array(c), gl.DYNAMIC_DRAW); feed("g"); gl.uniform1f(U.quiet, 0); gl.uniform1f(U.dim, 1); gl.drawArrays(gl.POINTS, 0, g.length); } }
  ox.setTransform(dpr, 0, 0, dpr, 0, 0); ox.clearRect(0, 0, W, H); ox.lineCap = "round";
  drawOverlay(s);
}
const font = (z, b) => `${b ? 600 : 500} ${z}px "Instrument Sans","Segoe UI",Inter,system-ui,sans-serif`;
function drawOverlay(s) {
  const boxes = [], hit = b => boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  for (const id of ["#head", "#side", "#cap", "#qr", "#clock"]) { const e = $(id); if (e.hidden || (e.classList.contains("fade") && !e.classList.contains("on"))) continue; const r = e.getBoundingClientRect(); if (r.width) boxes.push([r.left, r.top, r.right, r.bottom]); }
  if (V.fan) { const f = V.fan, [x0, y0] = px(...f.at); ox.lineWidth = 1.2; ox.strokeStyle = "#a9b8d4"; ox.globalAlpha = .38 * f.k; ox.beginPath();
    for (const q of f.to) { const [x, y] = px(...q.at); ox.moveTo(x0, y0); ox.lineTo(x0 + (x - x0) * f.k, y0 + (y - y0) * f.k); } ox.stroke(); ox.globalAlpha = 1; }
  for (const e of V.edges) { if (e.u <= 0) continue; const col = e.col || GOLD; ox.setLineDash(e.same ? [3, 9] : []);
    if (!e.same) { strokeEdge(e, col, rem * .55, .14); strokeEdge(e, col, rem * .16, .95); } else strokeEdge(e, col, rem * .12, .7); ox.setLineDash([]); }
  if (V.comet) { const [x, y] = px(...V.comet), g = ox.createRadialGradient(x, y, 0, x, y, rem * 1.5); g.addColorStop(0, "#fff"); g.addColorStop(.25, "rgba(255,209,102,.85)"); g.addColorStop(1, "rgba(255,209,102,0)"); ox.fillStyle = g; ox.beginPath(); ox.arc(x, y, rem * 1.5, 0, 7); ox.fill(); }
  for (const m of V.marks) { const [x, y] = px(...m.at); m.sx = x; m.sy = y; m.sr = Math.max((m.r || 10) * s + 4, rem * (m.main ? .5 : .32));
    ox.strokeStyle = m.col || GOLD; ox.lineWidth = m.main ? 3 : 2; ox.beginPath(); ox.arc(x, y, m.sr, 0, 7); ox.stroke();
    if (m.main) { const p = (clock * .7) % 1; ox.globalAlpha = 1 - p; ox.beginPath(); ox.arc(x, y, m.sr + p * rem * 2.2, 0, 7); ox.stroke(); ox.globalAlpha = 1; } }
  placeCard(boxes);
  const label = (txt, x, y, z, col, r, b) => { if (x < -200 || x > W + 200 || y < -50 || y > H + 50) return; ox.font = font(z, b); const w = ox.measureText(txt).width;
    for (const [lx, ly] of [[x - w / 2, y + r + z], [x + r + 6, y + z * .35], [x - r - 6 - w, y + z * .35], [x - w / 2, y - r - 7]]) { const q = [lx - 3, ly - z, lx + w + 3, ly + z * .3];
      if (q[0] < 8 || q[2] > W - 8 || q[1] < 4 || q[3] > H - 4 || hit(q)) continue; boxes.push(q); ox.lineJoin = "round"; ox.lineWidth = z * .28; ox.strokeStyle = "rgba(5,7,11,.85)"; ox.strokeText(txt, lx, ly); ox.fillStyle = col; ox.fillText(txt, lx, ly); return; } };
  for (const m of [...V.marks].sort((a, b) => (b.main ? 1 : 0) - (a.main ? 1 : 0))) if (m.name) label(m.name, m.sx, m.sy, rem * (m.main ? 1.35 : 1.15), m.col || GOLD, m.sr, true);
  if (V.fan && V.fan.k > .6) { ox.globalAlpha = (V.fan.k - .6) * 2.5; for (const q of V.fan.to) if (q.name) { const [x, y] = px(...q.at); label(q.name, x, y, rem * .95, "#d5ddea", Math.max(3, q.r * s), false); } ox.globalAlpha = 1; }
  if (V.names) for (const g of GAL.values()) { if ((SC >= 0 && g.c !== SC) || (mode === 2 && !(born.get(g.c) <= T))) continue; const R = g.r * s; if (R < (g.host >= 0 ? 75 : 24) || R > W * .75) continue;
      const [x, y] = px(g.x, g.y - g.r * .93), z = clamp(R * .16, rem * .95, rem * 2.6), al = clamp((W * .75 - R) / (W * .2), 0, 1) * .8 * V.names;
      ox.font = font(z, true); const n = D.conf[g.c].s, w = ox.measureText(n).width, q = [x - w / 2 - 6, y - z - 4, x + w / 2 + 6, y + z * .35]; if (hit(q)) continue; boxes.push(q);
      ox.globalAlpha = al; ox.lineWidth = z * .16; ox.strokeStyle = "rgba(5,7,11,.8)"; ox.strokeText(n, x - w / 2, y); ox.fillStyle = "#eef3fb"; ox.fillText(n, x - w / 2, y); ox.globalAlpha = 1; }
}
/* The card stands beside the star, like the note under the mouse in the atlas. */
let cardW = 0, cardH = 0;
function placeCard(boxes) { if (!V.card) return; const [x, y] = px(...V.card.at), r = V.card.r * view.s, gap = r + rem * 1.6;
  let left = x + gap; if (left + cardW > W - rem) left = x - gap - cardW;
  const top = clamp(y - cardH * .4, rem * 6, Math.max(rem * 6, H - cardH - rem * 9)); left = clamp(left, rem, W - cardW - rem);
  $("#card").style.transform = `translate(${left}px,${top}px)`; if ($("#card").classList.contains("on")) boxes.push([left - 4, top - 4, left + cardW + 4, top + cardH + 4]); }

/* ---- time: every scene waits on this clock, so pause, speed and "next" work everywhere ---- */
const SKIP = { skip: 1 }; let jobs = [], paused = false, running = false;
const pace = { fly: 1, stay: 1 };                        // two speeds: of the flights and of the stops at the stars
function frame(dt, blind) { if (!paused) { clock += dt; quiet += (V.quiet - quiet) * Math.min(1, dt * 1.6); const now = jobs; jobs = [];
    for (const j of now) { j.t += dt; const u = Math.min(1, j.t / j.d); if (j.f) j.f(u); if (u < 1) jobs.push(j); else j.ok(); } }
  if (!blind) render(); }
const run = (d, f) => new Promise((ok, no) => jobs.push({ t: 0, d, f, ok, no }));
const move = (d, f) => run(d / pace.fly, f), stay = (d, f) => run(d / pace.stay, f), wait = d => stay(d);
const skip = () => { const j = jobs; jobs = []; Sound.hush(); j.forEach(q => q.no(SKIP)); };
/* smooth flight: zoom out, travel, zoom in (van Wijk and Nuij, 2003) */
function flight(x1, y1, w1) {
  const { x: x0, y: y0, w: w0 } = cam, R = 1.25, dx = x1 - x0, dy = y1 - y0, u1 = Math.hypot(dx, dy);
  if (u1 < w0 * 1e-4) { const S = Math.abs(Math.log(w1 / w0)) / R; return { S, at: k => [k, w0 * Math.pow(w1 / w0, k)], go(k) { cam.x = x0 + dx * k; cam.y = y0 + dy * k; cam.w = w0 * Math.pow(w1 / w0, k); return k; } }; }
  const f = (a, s, v) => (v + s * R ** 4 * u1 * u1) / (2 * a * R * R * u1), b0 = f(w0, 1, w1 * w1 - w0 * w0), b1 = f(w1, -1, w1 * w1 - w0 * w0),
    r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / R;
  return { S, go(k) { const s = k * S, c = Math.cosh(r0), u = w0 / (R * R * u1) * (c * Math.tanh(R * s + r0) - Math.sinh(r0)); cam.x = x0 + u * dx; cam.y = y0 + u * dy; cam.w = w0 * c / Math.cosh(R * s + r0); return clamp(u, 0, 1); } };
}
async function fly(x, y, w, f, min = 1.2) { const g = flight(x, y, w), d = clamp(.75 * g.S + .7, min, 6.5), side = clamp((x - cam.x) / cam.w, -1, 1);
  if (g.S > .8) Sound.flight(d / pace.fly, side, clamp(g.S / 5, .25, 1), pace.fly); await move(d, u => { const k = g.go(ease(u)); if (f) f(k); }); }
/* One flight from star to star. Far stars: rise, travel, come down. Near ones: a leap, so that the way is felt even when
   the two stars are side by side: the camera draws back, crosses to the other star and comes close again. */
async function leap(e, w1) {
  const [x0, y0] = e.a, [x1, y1] = e.b, d = Math.hypot(x1 - x0, y1 - y0), line = u => { e.u = u; V.comet = edgePt(e, u); };
  if (d < 400) w1 = clamp(d * 7, 380, w1);                  // side by side: come closer, so that the two do not look like one
  if (d > cam.w * 1.1) await fly(x1, y1, w1, line, 3.2);
  else { const w0 = cam.w, top = Math.max(d * 2.4, Math.max(w0, w1) * 2.2), up = Math.log(top / Math.sqrt(w0 * w1)), t = 3.4 + .8 * d / w0, sx = cam.x, sy = cam.y;
    Sound.flight(t / pace.fly, clamp((x1 - x0) / w0, -1, 1), clamp(.3 + .4 * d / w0, .3, .8), pace.fly);
    await move(t, u => { const k = ease(u); cam.x = sx + (x1 - sx) * k; cam.y = sy + (y1 - sy) * k; cam.w = Math.exp(Math.log(w0) * (1 - k) + Math.log(w1) * k + up * Math.sin(Math.PI * u) ** 2); line(ease(clamp((u - .12) / .7, 0, 1))); }); }
  V.comet = null; e.u = 1; }
function box(pts, room = {}) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const rt = room.right || 0, b = room.bottom ?? .16, t = room.top ?? .12, w = Math.max((x1 - x0) / (.86 - rt), (y1 - y0) / (1 - b - t) * W / H, room.min || 1500);
  return [(x0 + x1) / 2 + w * rt / 2, (y0 + y1) / 2 + w * H / W * (b - t) / 2, w]; }
const allBox = room => { const p = []; for (const g of GAL.values()) if (SC < 0 ? !D.loaded || D.loaded.has(g.c) : g.c === SC) p.push([g.x - g.r, g.y - g.r], [g.x + g.r, g.y + g.r]); return box(p, { bottom: .06, top: .07, ...room }); };

/* ---- texts on the screen ---- */
const on = (id, html) => { const e = $(id); if (html !== undefined) e.innerHTML = html; e.classList.add("on"); }, off = (...ids) => ids.forEach(id => $(id).classList.remove("on"));
const head = (a, b) => on("#head", `<b>${esc(a)}</b><span>${esc(b || "")}${some() ? ` · ${around()}` : ""}</span>`);
const team = k => { const a = [...authors(k)].map(i => NAMES[i]); return a.length > 6 ? a.slice(0, 5).join(", ") + ` and ${a.length - 5} more` : a.join(", "); };
const paperCap = k => on("#cap", `<div class="t">${esc(TITLES[k])}</div><div class="s">${esc(team(k))} · ${esc(D.conf[D.pc[k]].s)} ${D.py[k]}</div>`);
const at = v => [D.cx[v], D.cy[v]];
function stats(i) { const ks = worksOf(i), ys = Array.from(itemsOf(i)).filter(inSc).map(k => D.py[k]), co = coauthors(i), by = new Map(), tp = new Map();
  for (const k of ks) { by.set(D.pc[k], (by.get(D.pc[k]) || 0) + 1); if (D.pp[k] >= 0) tp.set(D.pp[k], (tp.get(D.pp[k]) || 0) + 1); }
  const srt = m => [...m].sort((a, b) => b[1] - a[1]); let best = null; for (const [j, l] of co) if (!best || l.length > best[1]) best = [j, l.length];
  if (some() && D.total.has(i)) { const t = D.total.get(i).filter(q => q[1]).sort((a, b) => b[1] - a[1]); return { n: t.reduce((a, q) => a + q[1], 0), y0: Math.min(...ys), y1: Math.max(...ys), co, conf: t, tp: srt(tp), best, first: -1, more: t.some(q => !D.loaded.has(q[0])) }; }
  return { n: ks.length, y0: Math.min(...ys), y1: Math.max(...ys), co, conf: srt(by), tp: srt(tp), best, first: ks.reduce((a, k) => a < 0 || D.py[k] < D.py[a] ? k : a, -1) }; }
const years = (a, b) => a === b ? String(a) : `${a}–${b}`;
function showCard(i, v, over) { const s = stats(i), tot = s.tp.reduce((a, q) => a + q[1], 0);
  on("#card", (over ? `<div class="k">${esc(over)}</div>` : "") + `<h2>${esc(NAMES[i])}</h2><div class="n">${works(s.n)}${SC < 0 ? "" : " at " + esc(D.conf[SC].s)} · ${years(s.y0, s.y1)} · ${s.more ? "at least " : ""}${coau(s.co.size)}</div>` +
    (SC < 0 ? `<div class="m">${s.conf.slice(0, 5).map(([c, n]) => `<i>${esc(D.conf[c].s)}</i> ${n}`).join(" · ")}${s.conf.length > 5 ? " · +" + (s.conf.length - 5) : ""}</div>` : "") +
    (tot ? `<div class="tp">${s.tp.slice(0, 3).map(([t, n]) => `<span>${esc(topicName(t))}</span><u style="background:${COL[t]};width:${Math.max(4, 100 * n / tot)}%"></u>`).join("")}</div>` : "") +
    (s.best && s.best[1] > 1 ? `<div class="m">Most often with <i>${esc(NAMES[s.best[0]])}</i> (${s.best[1]})</div>` : "") +
    (s.first >= 0 && s.n > 1 ? `<div class="m">First work here, ${D.py[s.first]}: <i>${esc(TITLES[s.first])}</i></div>` : ""));
  cardW = $("#card").offsetWidth; cardH = $("#card").offsetHeight; V.card = { at: at(v), r: radius(v) }; Sound.star(tune(i, v, true)); }
const hideCard = () => off("#card");
async function fan(i, v, seen) { const to = [...coauthors(i)].map(([j, l]) => [j, l.length, spotIn(j, D.cc[v])]).filter(q => q[2] !== undefined).sort((a, b) => b[1] - a[1]).slice(0, 60)
    .map(([j, , w], n) => ({ v: w, at: at(w), r: radius(w), name: n < 14 && !(seen && seen.has(j)) ? NAMES[j] : "" }));
  V.fan = { at: at(v), to, k: 0 }; await stay(1.1, u => { V.fan.k = ease(u); }); }

/* ---- one handshake: draw the line from star to star and fly along it ---- */
/* how close to come: a few dozen neighbours on the screen, whether the place is crowded or empty */
const near = v => { const x = D.cx[v], y = D.cy[v], c = D.cc[v], d = []; for (const w of shown) if (D.cc[w] === c) { const q = (D.cx[w] - x) ** 2 + (D.cy[w] - y) ** 2; if (q < 4e6) d.push(q); }
  d.sort((a, b) => a - b); return clamp(Math.sqrt(d[Math.min(30, d.length - 1)] || 4e6) * 6, 850, 2100); };

function jointPaper(a, b, here) { let ks = coauthors(a).get(b); const fresh = ks.filter(k => !used.has(k)); if (fresh.length) ks = fresh; const good = ks.filter(k => !dull(k)); if (good.length) ks = good; const h = ks.filter(k => D.pc[k] === here), k = pick(h.length && Math.random() < .6 ? h : ks); used.add(k); return k; }
async function hop(from, a, b) {
  const k = jointPaper(a, b, D.cc[from]), c = D.pc[k], v0 = spotIn(a, c), v1 = spotIn(b, c); hideCard(); V.fan = null; Sound.leave();
  if (v0 !== from) { on("#cap", `<div class="s">${esc(NAMES[a])} also takes part in ${esc(D.conf[c].s)}: we fly there</div>`);
    const e = { a: at(from), b: at(v0), k: .1, u: 0, same: true }; V.edges.push(e); mark(v0, a); await leap(e, near(v0)); Sound.touch(tune(a, v0)); await wait(.8); }
  paperCap(k); const e = { a: at(v0), b: at(v1), k: .1, u: 0 }; V.edges.push(e); mark(v1, b); await leap(e, near(v1)); return v1;
}
/* What a star sounds like: the conference gives the key, the main topic the kind of chord, the person the step in the key,
   and the works, year after year, the melody. The same person always sounds the same. */
function tune(i, v, song) { const ks = worksOf(i).sort((x, y) => D.py[x] - D.py[y]), ys = [...new Set(ks.map(k => D.py[k]))], few = ys.length > 9 ? ys.filter((y, j) => j % Math.ceil(ys.length / 9) === 0) : ys;
  return { key: D.cc[v], topic: Math.max(0, cTop[v]), step: i % 6, notes: song ? few.map(y => { const q = ks.filter(k => D.py[k] === y); return { y, n: q.length, tone: Math.max(0, D.pp[q[0]]) + (q[0] % 3) }; }) : [] }; }
function mark(v, i) { V.marks.forEach(m => { m.main = false; if (m.i === i && m.v !== v) m.name = ""; }); const old = V.marks.find(m => m.v === v); if (old) { old.main = true; old.name = NAMES[i]; } else V.marks.push({ at: at(v), r: radius(v), name: NAMES[i], main: true, i, v }); }
const relation = n => n === 1 ? "Co-author" : n === 2 ? "Co-author of a co-author" : n === 0 ? "" : `${steps(n)} from the start`;
async function route() { V.marks.forEach(m => { m.main = false; }); hideCard(); V.fan = null; dim = .8; await fly(...box(V.marks.map(m => m.at), { bottom: .2 })); }

/* ---- the scenes ---- */
let S = 0, DEST = -1, born = new Map(), lastYear = 2026;
const S_ = { };
/* 1. a walk over the co-authors */
S_.walk = async () => {
  if (alone(S)) return lonely();
  head("A walk over the co-authors", "Every line is a joint work. The path behind us stays golden.");
  const dist = bfs(S).d, seen = new Set([S]), stack = [S]; let v = mainSpot(S), n = 0;
  V.quiet = 1; mark(v, S); await fly(...at(v), near(v));
  for (let i = S; ;) { showCard(i, v, n ? relation(dist[i]) : "We start here"); await fan(i, v, seen); await wait(5);
    if (n++ >= 6) break;
    const ways = q => { const a = [...coauthors(q)].filter(([j]) => !seen.has(j)), f = a.filter(([, l]) => l.some(k => !used.has(k) && !dull(k))); return f.length ? f : a; };
    let next = ways(i);
    while (!next.length && stack.length > 1) { stack.pop(); i = stack[stack.length - 1]; const m = V.marks.filter(q => q.i === i).pop(); v = m.v; hideCard(); V.fan = null; on("#cap", `<div class="s">No way further, we go back</div>`); mark(v, i); await fly(...at(v), near(v)); next = ways(i); }
    if (!next.length) break;
    const far = q => { const w = spotIn(q, D.cc[v]); return w === undefined ? 1 : clamp(Math.hypot(D.cx[w] - D.cx[v], D.cy[w] - D.cy[v]) / 1200, .08, 1); };
    const j = weighted(next, ([q, l]) => Math.sqrt(l.length) * far(q) * ([...coauthors(q).keys()].some(x => !seen.has(x)) ? 1 : .02))[0];
    v = await hop(v, i, j); i = j; seen.add(j); stack.push(j); }
  await route(); on("#cap", `<div class="t">We met ${seen.size - 1} people</div><div class="s">${esc([...seen].map(i => NAMES[i]).join(" → "))}</div>`); await wait(7);
};
/* the start author has no co-authors here: then we fly to others of the conference, first of all of the same topic, along a dashed line, because it is not a joint work */
const alone = i => !coauthors(i).size;
async function lonely() {
  let v = mainSpot(S); const c = D.cc[v], t = cTop[v], seen = new Set([S]);
  head("An author without co-authors", "No joint works here yet, so we visit other people of this conference"); V.quiet = 1; mark(v, S); await fly(...at(v), near(v)); showCard(S, v, "We start here"); await wait(5);
  for (let n = 0; n < 5; n++) { let a = shown.filter(w => D.cc[w] === c && !seen.has(D.ci[w]) && cN[w]); const like = t < 0 ? [] : a.filter(w => cTop[w] === t), same = like.length > 0; if (same) a = like; if (!a.length) break;
    const w = weighted(a, x => Math.sqrt(cN[x])), i = D.ci[w], e = { a: at(v), b: at(w), k: .1, u: 0, same: true }; seen.add(i); hideCard(); V.fan = null; Sound.leave();
    on("#cap", `<div class="t">${esc(NAMES[i])}</div><div class="s">${same ? "The same topic at" : "Another author of"} ${esc(D.conf[c].s)}${same ? ": " + esc(topicName(t)) : ""}</div>`);
    V.edges.push(e); mark(w, i); await leap(e, near(w)); showCard(i, w, same ? "Same topic" : ""); await fan(i, w); await wait(5); v = w; }
  await route(); on("#cap", `<div class="s">${esc([...seen].map(i => NAMES[i]).join(" · "))}</div>`); await wait(6);
}
/* 2. the shortest way to a goal */
S_.path = async () => {
  const b = bfs(S); let to = DEST;
  if (to < 0 || to === S || b.d[to] < 1) { const far = b.order.filter(i => b.d[i] >= (SC < 0 ? 3 : 2)).map(i => [i, worksOf(i).length]).sort((x, y) => y[1] - x[1]); if (!far.length) return; to = pick(far.slice(0, SC < 0 ? 250 : 40))[0]; }
  const p = shortest(b, to), a0 = NAMES[S], a1 = NAMES[to];
  head(`${a0} → ${a1}`, "How many handshakes are between them?");
  V.quiet = 1; let v = mainSpot(S); const w = mainSpot(to); mark(v, S); mark(w, to); V.marks.forEach(m => { m.main = true; }); await fly(...box([at(v), at(w)], { bottom: .25, min: 5000 }));
  on("#cap", `<div class="t">The shortest way through joint works${some() ? " in these conferences" : ""}</div><div class="s">The goal: ${esc(a1)}, ${works(worksOf(to).length)}</div>`); await wait(4.5);
  await fly(...at(v), near(v)); mark(v, S); showCard(S, v, "We start here"); await fan(S, v); await wait(4);
  for (let n = 1; n < p.length; n++) { v = await hop(v, p[n - 1], p[n]); showCard(p[n], v, n === p.length - 1 ? `The goal! ${steps(n)}` : relation(n)); await fan(p[n], v); await wait(5); }
  await route(); on("#cap", `<div class="t">${steps(p.length - 1)}</div><div class="s">${esc(p.map(i => NAMES[i]).join(" → "))}</div>`); await wait(8);
};
/* 3. the wave of handshakes */
S_.wave = async () => {
  const b = bfs(S), cnt = []; for (const i of b.order) cnt[b.d[i]] = (cnt[b.d[i]] || 0) + 1; if (cnt.length < 2) return;
  const total = new Set(shown.map(v => D.ci[v])).size; let sum = 0, last = 1; for (let d = 1, s = 1; d < cnt.length && d <= 8; d++) { s += cnt[d]; last = d; if (s > b.order.length * .94) break; }
  put("a1", Float32Array.from(shown, v => b.d[D.ci[v]]), gl.DYNAMIC_DRAW); head("The wave of handshakes", `One step is one joint work. The centre of the wave: ${NAMES[S]}`);
  const v = mainSpot(S), rows = d => `<h3>Who is within reach</h3>` + cnt.slice(1, last + 1).map((n, j) => `<div class="r${j + 1 > d ? " off" : ""}"><span style="color:${STEP[Math.min(8, j + 1)]}">${steps(j + 1)}</span><b>${j + 1 > d ? "" : nf(n)}</b></div>`).join("") + `<div class="p">${d ? `In all ${nf(sum)} of ${nf(total)}: ${Math.round(100 * sum / total)}%` : "&nbsp;"}</div>`;
  T = 0; mark(v, S); V.names = .55; await fly(...at(v), 3200); mode = 1; on("#side", rows(0)); Sound.star(tune(S, v)); await wait(1.5);
  const full = allBox({ right: .27 }), views = [null, box([...coauthors(S).keys()].map(j => at(mainSpot(j))).concat([at(v)]), { right: .27, min: 4500 })];
  for (let d = 1; d <= last; d++) { const to = views[d] || full; const f = fly(...to, null, 2.2); f.catch(() => {}); Sound.rise(d); await move(2.4, u => { T = d - 1 + ease(u); }); sum += cnt[d]; on("#side", rows(d)); if (d === 1) { for (const j of [...coauthors(S).keys()].slice(0, 12)) V.marks.push({ at: at(mainSpot(j)), r: 10, col: STEP[1], name: NAMES[j] }); } await f; await wait(d === 1 ? 3.5 : 1.6); if (d === 1) V.marks.splice(1); }
  sum = b.order.length - 1; on("#cap", `<div class="t">${steps(last)}: ${Math.round(100 * cnt.slice(1, last + 1).reduce((a, x) => a + x, 0) / total)}% of ${some() ? "the authors of the " + around() : SC < 0 ? "the whole atlas" : "the authors of " + esc(D.conf[SC].s)}</div>`); await wait(7);
};
/* 4. the time machine */
S_.time = async () => {
  const ks = []; for (let k = 0; k < NK; k++) if (inSc(k)) (ks[D.py[k]] = ks[D.py[k]] || []).push(k);
  const Y = Object.keys(ks).map(Number), y0 = Y[0], y1 = Y[Y.length - 1], per = clamp(80 / (y1 - y0 + 1), 1, 2.4), index = new Map(shown.map((v, j) => [v, j])), nw = y => (ks[y] || []).filter(isWork).length, mx = Math.max(...Y.map(nw));
  put("a1", Float32Array.from(shown, v => cFirst[v]), gl.DYNAMIC_DRAW); act.fill(0); put("a2", act, gl.DYNAMIC_DRAW); T = y0 - 1; mode = 2;
  head("The time machine", "Every flash is a person with a work in that year"); await fly(...allBox({ right: .27, bottom: .2 }));
  const mine = new Map(); for (const k of itemsOf(S)) if (inSc(k)) mine.set(D.py[k], [...(mine.get(D.py[k]) || []), k]); let seen = 0, shownAt = -99, note = "";
  for (let y = y0; y <= y1; y++) { for (const k of ks[y] || []) for (const i of authors(k)) { const j = index.get(spotIn(i, D.pc[k])); if (j !== undefined) act[j] = y; } put("a2", act, gl.DYNAMIC_DRAW); seen += nw(y);
    if ((y - y0) % 6 === 0) Sound.star({ key: (y - y0) / 6, topic: (y - y0) / 6 % 4, step: 0, notes: [] });
    const nb = SC < 0 ? [...born].filter(q => q[1] === y).map(q => D.conf[q[0]].s) : [], ed = SC >= 0 ? D.ed.find(e => e[0] === SC && e[1] === y) : null;
    if (nb.length) Sound.bells(Math.min(4, nb.length)); if (nb.length) note = `New in the atlas: ${esc(nb.slice(0, 4).join(", "))}${nb.length > 4 ? ` and ${nb.length - 4} more` : ""} (${y})`;
    on("#side", `<div class="big">${y}</div><div class="p" style="min-height:2.8em">${ed && ed[2] ? esc(ed[2]) : ks[y] ? works(nw(y)) + " this year" : "no meeting"}</div><div class="r"><span>Works so far</span><b>${nf(seen)}</b></div>` +
      `<svg viewBox="0 0 ${y1 - y0 + 1} 24" preserveAspectRatio="none" style="height:4.5rem">${Array.from({ length: y1 - y0 + 1 }, (_, j) => { const h = Math.max(.4, 24 * nw(y0 + j) / mx); return `<rect x="${j + .12}" y="${24 - h}" width=".76" height="${h}" fill="${y0 + j === y ? GOLD : y0 + j < y ? "#7ea2ff" : "#2a3441"}"/>`; }).join("")}</svg><div class="p" style="min-height:4.2em">${note}</div>`);
    const my = (mine.get(y) || []).filter(isWork); if (my.length && !V.marks.length) { mark(mainSpot(S), S); }
    if (my.length && clock - shownAt > 2.5 || clock - shownAt > 5.5) { const c = my.length ? my : (ks[y] || []).filter(k => isWork(k) && !dull(k) && TITLES[k].length < 110); if (c.length) { paperCap(pick(c)); shownAt = clock; } }
    await move(SC >= 0 && !ks[y] ? per * .3 : per, u => { T = y + u * .999; }); }
  await move(3, u => { T = y1 + 1 + u * 2; }); off("#cap"); await wait(2.5);
};
/* 5. from conference to conference */
S_.tour = async () => {
  head("From conference to conference", "The bridges between the galaxies are the people they share");
  const own = [...new Set(Array.from(itemsOf(S)).sort((a, b) => D.py[a] - D.py[b]).map(k => D.pc[k]))].slice(0, 5), stops = own.length ? own : [pick(D.gal.filter(g => D.loaded.has(g[0]) && g[4] > 1000))[0]];
  while (stops.length < 7) { const c = stops[stops.length - 1], n = D.links.filter(l => (l[0] === c || l[1] === c)).map(l => [l[0] === c ? l[1] : l[0], l[2]]).filter(q => !stops.includes(q[0]) && D.loaded.has(q[0]) && GAL.get(q[0]).n > 150); if (!n.length) break; stops.push(weighted(n, q => q[1])[0]); }
  let prev = null; for (const c of stops) { const g = GAL.get(c), rect = [[g.x - g.r, g.y - g.r], [g.x + g.r, g.y + g.r]], to = box(rect, { right: .27, bottom: .08, top: .14 }); off("#side"); V.marks = [];
    if (prev) { const n = shared(prev.c, c), e = { a: [prev.x, prev.y], b: [g.x, g.y], k: .1, u: 0 }; V.edges = [e]; on("#cap", `<div class="t">${esc(D.conf[prev.c].s)} → ${esc(D.conf[c].s)}</div><div class="s">${pl(n, "shared participant|shared participants")}</div>`);
      const both = box([[prev.x - prev.r, prev.y - prev.r], [prev.x + prev.r, prev.y + prev.r], ...rect]); await fly(...both, null, 1.4); await move(1.8, u => { e.u = ease(u); V.comet = edgePt(e, e.u); }); await wait(.8); V.comet = null; V.edges = []; }
    off("#cap"); await fly(...to); const ed = D.ed.filter(e => e[0] === c), nb = new Map(); let nW = 0;
    for (let k = 0; k < NK; k++) if (D.pc[k] === c && isWork(k)) { nW++; for (const i of authors(k)) nb.set(i, (nb.get(i) || 0) + 1); }
    const top = [...nb].sort((a, b) => b[1] - a[1]).slice(0, 5), meet = pl(ed.length, "meeting|meetings"); 
    for (const [i] of top) { const v = spotIn(i, c); V.marks.push({ at: at(v), r: radius(v), col: "#e9eef6", name: NAMES[i] }); }
    if (own.includes(c)) { const v = spotIn(S, c); V.marks = V.marks.filter(m => m.name !== NAMES[S]); V.marks.unshift({ at: at(v), r: radius(v), name: NAMES[S], main: true }); }
    on("#side", `<h3>${esc(D.conf[c].s)}</h3><div>${esc(D.conf[c].n)}</div><div class="p">${meet} · ${years(ed[0][1], ed[ed.length - 1][1])}</div><div class="p" style="margin-bottom:.5rem">${works(nW)} · ${pl(nb.size, "author|authors")}</div>` +
      top.map(([i, n]) => `<div class="r"><span>${esc(NAMES[i])}</span><b>${n}</b></div>`).join("") + (D.conf[c].tp.length ? `<div class="p">Main topic: <span style="color:${galCol(c)}">${esc(topicName(D.conf[c].tp[0][0]))}</span></div>` : ""));
    Sound.star({ key: c, topic: (D.conf[c].tp[0] || [0])[0], step: 0, notes: top.map(([i, n]) => ({ n: 1, y: 0, tone: n % 9 })) }); await wait(8.5); prev = g; }
  off("#side"); V.marks = []; await fly(...allBox());  await wait(2);
};
/* 6. two people who could meet: common co-authors, one topic, no joint work anywhere in the atlas */
const mainTopic = i => { const t = stats(i).tp; return t.length && t[0][1] > 1 ? t[0][0] : -1; }, active = i => worksOf(i).some(k => D.py[k] >= lastYear - 3);
function findPair() { const people = SC < 0 && CHOSEN ? [S] : []; const fresh = []; const seen = new Set();
  for (let k = 0; k < NK; k++) if (inSc(k) && isWork(k) && D.py[k] >= lastYear - 1) for (const i of authors(k)) if (!seen.has(i)) { seen.add(i); fresh.push(i); } if (CHOSEN && SC >= 0 && active(S)) people.push(S);
  for (const a of [...people, ...shuffle(fresh).slice(0, 400)]) { if (worksOf(a).length < 3) continue; const ta = mainTopic(a); if (ta < 0) continue; const mine = new Set([...coauthors(a, true).keys(), ...(D.apart.get(a) || [])]), cand = new Map();
    for (const c of coauthors(a).keys()) for (const b of coauthors(c).keys()) if (b !== a && !mine.has(b)) (cand.get(b) || cand.set(b, []).get(b)).push(c);
    const ok = [...cand].filter(([b]) => worksOf(b).length >= 3 && active(b) && mainTopic(b) === ta).sort((x, y) => y[1].length - x[1].length); if (ok.length) { const [b, via] = pick(ok.slice(0, 6)); return { a, b, via: [...new Set(via)], t: ta }; } }
  return null; }
S_.meet = async () => {
  const q = findPair(); if (!q) return; const { a, b, via, t } = q, va = mainSpot(a), vb = spotIn(b, D.cc[va]) ?? mainSpot(b), mid = via.slice(0, 4).map(c => [c, spotIn(c, D.cc[va]) ?? mainSpot(c)]);
  head("You two should meet", "One topic, common co-authors, but no joint work " + (some() ? "yet" : "in the atlas"));
  V.quiet = 1; mark(va, a); mark(vb, b); V.marks.forEach(m => { m.main = true; }); const pts = [at(va), at(vb), ...mid.map(m => at(m[1]))]; await fly(...box(pts, { right: .27, min: 2600, bottom: .12 }));
  for (const [c, v] of mid) { V.marks.push({ v, at: at(v), r: radius(v), col: "#e9eef6", name: NAMES[c] }); const e = [{ a: at(va), b: at(v), k: .08, u: 0 }, { a: at(vb), b: at(v), k: -.08, u: 0 }]; V.edges.push(...e); Sound.bells(1); await move(1.1, u => e.forEach(x => { x.u = ease(u); })); }
  const one = i => { const s = stats(i); return `<div class="r" style="display:block"><b style="color:${GOLD}">${esc(NAMES[i])}</b><br>${works(s.n)}, ${years(s.y0, s.y1)}</div>`; };
  on("#side", `<h3>Possible co-authors</h3>${one(a)}${one(b)}<div class="p">Topic: <span style="color:${COL[t]}">${esc(topicName(t))}</span></div><div class="p">Common co-authors: ${via.length}<br>${esc(via.slice(0, 4).map(c => NAMES[c]).join(", "))}</div>`); Sound.star(tune(a, va, true)); await wait(5.5); Sound.star(tune(b, vb, true)); await wait(6);
};
/* 7. the hall of fame of one conference */
S_.fame = async () => {
  if (SC < 0) return; const n = new Map(); for (const v of shown) n.set(D.ci[v], cN[v]); const top = [...n].sort((a, b) => b[1] - a[1]).slice(0, 5).reverse();
  head("Hall of fame", `Most works at ${D.conf[SC].s}`); V.quiet = 1; let prev = null;
  for (const [j, [i]] of top.entries()) { const v = spotIn(i, SC); hideCard(); V.fan = null; mark(v, i); if (prev !== null) { const e = { a: at(prev), b: at(v), k: .1, u: 0, same: true }; V.edges.push(e); await leap(e, near(v)); } else await fly(...at(v), near(v)); showCard(i, v, `No. ${5 - j}`); await fan(i, v); await wait(5); prev = v; }
  await route(); Sound.star(tune(top[4 < top.length ? 4 : top.length - 1][0], spotIn(top[top.length - 1][0], SC))); on("#cap", `<div class="s">${esc([...top].reverse().map(([i, q], j) => `${j + 1}. ${NAMES[i]} (${q})`).join("  ·  "))}</div>`); await wait(7);
};
const SCENES = [["walk", "A walk over the co-authors"], ["path", "The way to a goal"], ["wave", "The wave of handshakes"], ["time", "The time machine"],
  ["tour", "From conference to conference", "all"], ["meet", "You two should meet"], ["fame", "Hall of fame", "conf"]];

/* ---- the show ---- */
let CHOSEN = false, opt = {}, token = 0;
function setScope(c) { SC = c; if (NC || shown.length) loadScope(); born = new Map(); lastYear = 0; for (let k = 0; k < NK; k++) { const q = D.pc[k], y = D.py[k]; if (!(born.get(q) <= y)) born.set(q, y); if (inSc(k) && y > lastYear) lastYear = y; } }
/* a random author from the large connected part, so that there is somewhere to travel */
function randomStart() { const all = [...new Set(shown.map(v => D.ci[v]))], busy = new Set(shown.filter(v => cN[v] >= 3).map(v => D.ci[v]));
  let c = [...busy].filter(i => !alone(i)); if (!c.length) c = all.filter(i => !alone(i)); if (!c.length) return pick(all); let best = c[0], most = 0;      // nobody without co-authors, if there is anybody else
  for (let n = 0; n < 12; n++) { const i = pick(c), k = bfs(i).order.length; if (k > most) { most = k; best = i; } if (most > shown.length * .15) break; } return best; }
const fits = (s, c) => !s[2] || (s[2] === "all") === (c < 0);
async function show() { const me = ++token; running = true; paused = false; const list = SCENES.filter(s => opt.scenes.includes(s[0]) && fits(s, SC)).map(s => s[0]);
  const start = async f => { clean(); off("#card", "#cap", "#side", "#head"); try { await f(); } catch (e) { if (e !== SKIP) throw e; } };
  let next = null;
  for (let n = 0; me === token; n = (n + 1) % list.length) { if (!n && some() && !CHOSEN) { if (next) { const d = await next; if (me !== token) return; if (d) { setData(d); setScope(SC); [cam.x, cam.y, cam.w] = allBox(); } } next = store.load(-1).catch(() => null); }   // after every round another region
    S = CHOSEN ? opt.who : randomStart();
    let scene = list[n]; if ((scene === "path" || scene === "wave") && alone(S)) { if (list.includes("walk")) continue; scene = "walk"; }     // these two need co-authors
    await start(S_[scene]); if (me !== token) return; Sound.leave(); await start(() => fly(...allBox(), null, 1)); } }
function stop() { token++; running = false; clean(); jobs = []; Sound.stop(); off("#card", "#cap", "#side", "#head", "#hint"); $("#qr").hidden = $("#clock").hidden = true; document.body.style.cursor = ""; $("#panel").hidden = false; [cam.x, cam.y, cam.w] = allBox(); if (document.fullscreenElement) document.exitFullscreen(); }
function qrSvg(s) { const r = s.split("/"); return `<svg viewBox="0 0 ${r.length} ${r.length}" shape-rendering="crispEdges"><path d="${r.map((q, y) => [...q].map((b, x) => b === "1" ? `M${x} ${y}h1v1h-1z` : "").join("")).join("")}" fill="#000"/></svg>`; }
function tickClock() { if (!running || !opt.until) return; const [h, m] = opt.until.split(":").map(Number), d = new Date(), e = new Date(); e.setHours(h, m, 0, 0); const s = Math.round((e - d) / 1000), c = $("#clock"), two = n => String(n).padStart(2, "0");
  c.innerHTML = s > 0 ? `<b>${s >= 3600 ? Math.floor(s / 3600) + ":" + two(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${two(s % 60)}</b><span>until the session</span>` : s > -900 ? `<b>${opt.until}</b><span>The session has started</span>` : ""; c.hidden = false; }
function begin(o) { opt = o; pace.fly = o.fly; pace.stay = o.stay; CHOSEN = o.who >= 0; DEST = o.to; setScope(o.c); clean(); [cam.x, cam.y, cam.w] = allBox(); $("#panel").hidden = true; if (!Sound.s) Sound.start(o.sound);
  const q = SC < 0 ? D.qr : D.conf[SC].qr; $("#qr").hidden = !(o.qr && q); if (o.qr && q) $("#qr").innerHTML = qrSvg(q) + "Find yourself on the map"; tickClock(); document.body.style.cursor = "none";
  try { navigator.wakeLock.request("screen").catch(() => {}); } catch (e) { /* not every browser has it */ } show(); }

/* ---- settings. The page runs in three ways: opened in a browser (a start panel), as the system screensaver
   (#mode=saver: starts at once, any key or a movement of the mouse ends it) and as its settings window (#mode=settings).
   The two system programs give the saved settings in window.SAVER_SETTINGS and listen to the messages of tell(). ---- */
const MODE = window.SAVER_MODE || H_.get("mode") || "page";
const tell = m => { try { if (window.chrome && chrome.webview) chrome.webview.postMessage(JSON.stringify(m)); else window.webkit.messageHandlers.saver.postMessage(JSON.stringify(m)); } catch (e) { /* a plain browser */ } };
const fold = STORE.fold;
const ORDER = D.conf.map((c, i) => i).sort((a, b) => D.conf[a].s.localeCompare(D.conf[b].s)), confOf = n => n ? D.conf.findIndex(c => fold(c.s) === fold(n)) : -1;
/* the person with this name: a record {id, name, n, conf}, null for an empty field, undefined when there is none */
async function personOf(n) { if (!n) return null; const e = await store.find(n, -1); return e.find(p => fold(p.name) === fold(n)) || e[0]; }
const form = $("#panel form"), st = { who: store.cloud ? "" : "Danila Gorodecky", to: "", conf: "", scenes: SCENES.map(s => s[0]), fly: 1, stay: 1, sound: 1, until: "", qr: false };
try { Object.assign(st, window.SAVER_SETTINGS || JSON.parse(localStorage.getItem("atlas-saver-2") || "{}")); } catch (e) { /* a private window */ }
for (const k of ["who", "to", "conf", "until"]) if (H_.has(k)) st[k] = H_.get(k);
for (const k of ["fly", "stay", "sound"]) if (H_.has(k)) st[k] = +H_.get(k);
if (H_.has("qr")) st.qr = H_.get("qr") === "1"; if (H_.get("scenes")) st.scenes = H_.get("scenes").split(",");
const options = (a, v) => a.map(([k, n]) => `<option value="${k}"${k === v ? " selected" : ""}>${n}</option>`).join("");
function panel() { const set = MODE === "settings"; form.innerHTML = `<h1>ATLAS science</h1><p>A journey over the people and the conferences of science</p>
  <label class="f"><span>Where we travel</span><select name="conf"><option value="">The whole atlas</option>${ORDER.map(i => `<option value="${esc(D.conf[i].s)}">${esc(D.conf[i].s)}: ${esc(D.conf[i].n)}</option>`).join("")}</select></label>
  <div class="two">${[["who", "Author at the start", "empty: a random one every time"], ["to", "The goal", "empty: random"]].map(([k, n, p]) => `<label class="f sug"><span>${n}</span><input type="text" name="${k}" placeholder="${p}"><ul hidden></ul></label>`).join("")}</div>
  <fieldset><legend>What to show</legend>${SCENES.map(([k, n, w]) => `<label class="c" data-w="${w || ""}"><input type="checkbox" name="s" value="${k}">${n}</label>`).join("")}</fieldset>
  <div class="three"><label class="f"><span>Flight speed</span><select name="fly">${options([[.5, "Slow"], [1, "Normal"], [1.7, "Fast"]], st.fly)}</select></label>
  <label class="f"><span>Stop at a star</span><select name="stay">${options([[.6, "Long"], [1, "Normal"], [1.7, "Short"]], st.stay)}</select></label>
  <label class="f"><span>Sound</span><select name="sound">${options([[0, "Off"], [.45, "Quiet"], [1, "Normal"]], st.sound)}</select></label></div>
  ${set ? "" : `<label class="f"><span>Break until (shows a countdown)</span><input type="time" name="until"></label>`}
  <label class="c" style="margin-bottom:14px"><input type="checkbox" name="qr">Show the QR code of the map</label><button class="go">${set ? "Save" : "Start"}</button>${set ? `<button type="button" class="no">Cancel</button>` : ""}<div id="msg" role="alert"></div>`;
  const f = form.elements; for (const k of ["who", "to", "conf"]) f[k].value = st[k]; if (f.until) f.until.value = st.until; f.qr.checked = st.qr; for (const b of f.s) b.checked = st.scenes.includes(b.value);
  if (set) form.querySelector(".no").onclick = () => tell({ cancel: 1 });
  const sync = () => form.querySelectorAll("[data-w]").forEach(l => { l.hidden = l.dataset.w && (l.dataset.w === "all") !== !f.conf.value; }); sync(); f.conf.onchange = sync;
  for (const k of ["who", "to"]) { const inp = f[k], ul = inp.nextElementSibling; let hi = -1, r = [];
    const put = p => { inp.value = p.name; ul.hidden = true; }, draw = () => { ul.hidden = !r.length; ul.innerHTML = r.map((p, j) => `<li class="${j === hi ? "on" : ""}">${esc(p.name)}<span>${works(p.n)}</span></li>`).join(""); [...ul.children].forEach((li, j) => { li.onmousedown = e => { e.preventDefault(); put(r[j]); }; }); };
    inp.oninput = async () => { const q = inp.value; let a = []; try { a = await store.find(q, confOf(f.conf.value)); } catch (e) { /* no connection: no suggestions */ } if (q !== inp.value) return; hi = -1; r = a; draw(); }; inp.onblur = () => { ul.hidden = true; };
    inp.onkeydown = e => { if (ul.hidden) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { hi = (hi + (e.key === "ArrowDown" ? 1 : -1) + r.length) % r.length; draw(); e.preventDefault(); } else if (e.key === "Enter" && hi >= 0) { put(r[hi]); e.preventDefault(); } else if (e.key === "Escape") ul.hidden = true; }; } }
function read() { const f = form.elements; Object.assign(st, { who: f.who.value.trim(), to: f.to.value.trim(), conf: f.conf.value, fly: +f.fly.value, stay: +f.stay.value, sound: +f.sound.value, until: f.until ? f.until.value : "", qr: f.qr.checked, scenes: [...f.s].filter(b => b.checked).map(b => b.value) }); }
/* what is wrong with the settings, or ""; finds the two people on the way */
let WHO = null, TO = null;
async function wrong() { const c = confOf(st.conf); WHO = await personOf(st.who); TO = await personOf(st.to);
  for (const [p, n] of [[WHO, st.who], [TO, st.to]]) { if (p === undefined) return `Not found in the atlas: ${n}`; if (p && c >= 0 && !p.conf.includes(c)) return `${p.name} has no works at ${D.conf[c].s}. Choose another author or leave the field empty.`; }
  return SCENES.some(s => st.scenes.includes(s[0]) && fits(s, c)) ? "" : "Tick at least one scene"; }
async function launch() { const c = confOf(st.conf), bar = $("#msg"); if (bar && store.cloud) bar.textContent = "Loading the map…";
  const d = await store.load(c, [WHO, TO].filter(Boolean), u => { if (bar && store.cloud) bar.textContent = `Loading the map… ${Math.round(100 * u)}%`; });
  if (d.names !== NAMES) setData(d); const num = p => p ? D.id.indexOf(p.id) : -1; if (bar) bar.textContent = ""; begin({ ...st, c, who: num(WHO), to: num(TO) }); }
let busy = false;
form.onsubmit = async e => { e.preventDefault(); if (busy) return; busy = true; read();
  if (MODE !== "settings") { Sound.start(st.sound); if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); }   // both need the press of the button itself
  let m; try { m = await wrong(); if (!m) { if (MODE === "settings") tell({ save: st }); else { try { localStorage.setItem("atlas-saver-2", JSON.stringify(st)); } catch (e) { /* a private window */ } await launch(); } } } catch (e) { m = "The map did not load. Check the internet connection and try again."; console.error(e); }
  $("#msg").textContent = m; if (m) { Sound.stop(); if (document.fullscreenElement) document.exitFullscreen(); } busy = false; };

if (MODE === "saver") { let far = 0; const end = () => tell({ exit: 1 }); for (const e of ["keydown", "mousedown", "wheel", "touchstart"]) addEventListener(e, end);
  addEventListener("mousemove", e => { far += Math.abs(e.movementX) + Math.abs(e.movementY); if (far > 25) end(); }); setInterval(() => { far = 0; }, 2000); }
else { addEventListener("keydown", e => { if (!running) return; if (e.key === "Escape") stop(); else if (e.key === " ") { paused = !paused; Sound.pause(paused); e.preventDefault(); hint(); } else if (e.key === "ArrowRight") { paused = false; Sound.pause(false); skip(); } else if (e.key === "m" || e.key === "M") Sound.mute(); });
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && running) stop(); }); addEventListener("mousemove", e => { if ((e.movementX || e.movementY) && !matchMedia("(hover: none)").matches) hint(); }); }
let tap = -9; addEventListener("pointerup", e => { if (!running || MODE === "saver" || e.pointerType !== "touch") return; const t = performance.now(); if (t - tap < 2500) stop(); else { on("#hint", "Tap once more to stop"); clearTimeout(ht); ht = setTimeout(() => off("#hint"), 2500); } tap = t; });
let ht; function hint() { if (!running) return; document.body.style.cursor = ""; on("#hint", (paused ? "Paused. " : "") + "Space: pause  ·  →: next scene  ·  M: sound  ·  Esc: exit"); clearTimeout(ht); ht = setTimeout(() => { if (!paused) off("#hint"); if (running) document.body.style.cursor = "none"; }, 2500); }
setInterval(tickClock, 1000);

resize(); if (!store.cloud) setData(await store.load()); setScope(confOf(st.conf)); clean(); [cam.x, cam.y, cam.w] = allBox();
window.SAVER = { frame, randomStart, setScope, coauthors, launch, bfs, cam, find: store.find, skip, tune, get D() { return D; }, info: () => ({ S, SC, V, T, jobs: jobs.length, running, scene: ($("#head b") || {}).textContent }) };
let count = 0, t0 = performance.now(); const draw = () => { const t = performance.now(); count++; frame(clamp((t - t0) / 1000, 0, .1)); t0 = t; };
SAVER.frames = () => count; SAVER.beat = () => { if (performance.now() - t0 > 90) draw(); };       // beat(): the Mac program calls it when the page is not drawn by itself
if (!H_.has("test")) { const loop = () => { draw(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
if (MODE === "saver") { st.until = "";                    // nobody is there to correct the settings: drop what does not fit
  if (await wrong()) { const c = confOf(st.conf); st.to = ""; if (!WHO || (c >= 0 && !WHO.conf.includes(c))) st.who = ""; if (await wrong()) st.scenes = SCENES.map(s => s[0]); await wrong(); } await launch(); }
else { panel(); if (H_.get("auto") === "1") { await wrong(); await launch(); } }
})();
