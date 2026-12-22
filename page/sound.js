/* The sound of the ATLAS science screensaver: everything is synthesised here, there are no sound files.
   flight(): a soft passing spaceship, as long as the flight itself; a faster flight is higher and brighter.
   star():   a hanging chord while we stand at a person, and a short melody made of the years of the person's works. */
"use strict";
class Space {
  constructor(ctx, volume = 1) { this.ctx = ctx; this.pads = []; this.ships = []; const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    this.out = g(volume); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.attack.value = .01; lim.release.value = .3; this.out.connect(lim); lim.connect(ctx.destination);
    const rv = ctx.createConvolver(), n = Math.round(ctx.sampleRate * 5), ir = ctx.createBuffer(2, n, ctx.sampleRate);      // the hall: five seconds of fading, ever darker noise
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, k = .5 * (1 - t) ** 2 + .03; y += k * ((Math.random() * 2 - 1) - y); d[i] = y * (1 - t) ** 3 * Math.min(1, i / 900); } }
    rv.buffer = ir; rv.connect(g(1.1, this.out)); this.hall = g(1, rv); this.dry = g(1, this.out);
    const dl = ctx.createDelay(2), fb = g(.38), dv = g(.5, this.hall); dl.delayTime.value = .46; dl.connect(fb); fb.connect(dl); dl.connect(dv); dv.connect(this.out); this.echo = dl;
    const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) { p = .97 * p + .03 * (Math.random() * 2 - 1); d[i] = p * 6; } this.noise = b; this.last = null; }
  static hz(m) { return 440 * 2 ** ((m - 69) / 12); }
  /* a passing ship: `sec` long, from the side we leave to the side we fly to; `size` 0..1, `speed` 0.5 slow .. 1.7 fast */
  flight(t, sec, side, size, speed) { const c = this.ctx, N = 64, bell = (lo, hi, w = 1) => Float32Array.from({ length: N }, (_, i) => lo + (hi - lo) * Math.sin(Math.PI * i / (N - 1)) ** w), T = sec * 1.12;
    const g = c.createGain(), pan = c.createStereoPanner(), q = speed ** .75; g.gain.setValueCurveAtTime(bell(0, .3 * (.5 + .5 * size), 1.6), t, T); pan.pan.setValueCurveAtTime(Float32Array.from({ length: N }, (_, i) => clampS(side * .75 * (1.6 * i / (N - 1) - .8))), t, T);
    g.connect(pan); pan.connect(this.dry); pan.connect(this.hall);
    const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = "bandpass"; f.Q.value = .9; f.frequency.setValueCurveAtTime(bell(130, (420 + 620 * size) * q, 1.3), t, T); s.connect(f); const ng = c.createGain(); ng.gain.value = .85; f.connect(ng); ng.connect(g); s.start(t, Math.random() * 3); s.stop(t + T);
    // the engine: low voices in tune with the chord we leave; the pitch climbs, then sinks as the ship goes by
    const root = Space.hz((this.last ?? 38) + 12), src = [s]; for (const [k, a, w] of [[.5, .5, "sine"], [1, .3, "triangle"], [1.503, .11, "sine"], [3.01, .035, "sine"]]) { const o = c.createOscillator(), og = c.createGain(); o.type = w; og.gain.value = a;
      o.frequency.setValueCurveAtTime(Float32Array.from({ length: N }, (_, i) => { const u = i / (N - 1); return root * k * (.94 + .1 * q * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 2 - .05 * u); }), t, T); o.connect(og); og.connect(g); o.start(t); o.stop(t + T); src.push(o); }
    this.ships = this.ships.filter(x => x.end > t); this.ships.push({ end: t + T, g }); }
  /* the hanging chord: the old one melts away, the new one grows */
  chord(t, key, topic, step, loud = 1) { const c = this.ctx, K = [0, 7, 2, 9, 4, 11, 5, 10, 3, 8, 1, 6], S = [0, 5, 7, 3, 10, 2], shapes = [[0, 7, 14, 16, 23], [0, 7, 10, 14, 15], [0, 7, 14, 18, 23], [0, 7, 14, 17, 21], [0, 7, 12, 14, 19], [0, 7, 10, 15, 17]];
    let root = 36 + (K[key % 12] + S[step % 6]) % 12; if (root > 45) root -= 12; const sh = shapes[topic % shapes.length], notes = [root, root + 7, ...sh.slice(2).map(x => { let m = root + x + 12; while (m > 71) m -= 12; while (m < 55) m += 12; return m; })];
    this.leave(t, 3.2); this.last = root; const g = c.createGain(), f = c.createBiquadFilter(), end = 180; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.17 * loud, t + 2.2); g.gain.linearRampToValueAtTime(.12 * loud, t + 8); f.type = "lowpass"; f.Q.value = .5; f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(1500, t + 3); f.frequency.linearRampToValueAtTime(800, t + 9); f.connect(g); g.connect(this.dry); g.connect(this.hall);
    const os = []; notes.forEach((m, n) => { for (const [w, dt, a] of [["sawtooth", -6, .2], ["sawtooth", 7, .2], ["sine", 0, .5]]) { const o = c.createOscillator(), og = c.createGain(), p = c.createStereoPanner(); o.type = w; o.frequency.value = Space.hz(m); o.detune.value = dt; og.gain.value = a * (n === 0 ? .9 : n === 1 ? .5 : .62); p.pan.value = n < 2 ? 0 : (n - 3) * .5 + dt * .02; o.connect(og); og.connect(p); p.connect(f); o.start(t); o.stop(t + end); os.push(o); } });
    this.pads.push({ g, os }); this.scale = { root, sh }; return notes; }
  leave(t, sec = 4) { for (const p of this.pads) { const v = p.g.gain; if (v.cancelAndHoldAtTime) v.cancelAndHoldAtTime(t); else v.cancelScheduledValues(t); v.setTargetAtTime(0, t, sec / 4); p.os.forEach(o => o.stop(t + sec * 1.8)); } this.pads = []; }
  /* one glassy note */
  bell(t, m, a = 1, pan = 0) { const c = this.ctx, f = Space.hz(m), o = c.createOscillator(), mo = c.createOscillator(), mg = c.createGain(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.value = f; mo.frequency.value = f * 2.003; mg.gain.setValueAtTime(f * .9 * a, t); mg.gain.exponentialRampToValueAtTime(f * .02, t + 1.1); mo.connect(mg); mg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.085 * a, t + .012); g.gain.exponentialRampToValueAtTime(.0004, t + 2.8); p.pan.value = pan; o.connect(g); g.connect(p); p.connect(this.dry); p.connect(this.hall); p.connect(this.echo); for (const x of [o, mo]) { x.start(t); x.stop(t + 2.9); } }
  /* the melody of a person: one note per year with works, long gaps between the years are long rests, many works make a louder double note */
  melody(t, notes, sec) { const { root, sh } = this.scale, tones = [...new Set(sh.map(x => x % 12))].sort((a, b) => a - b); let at = 0; const when = notes.map((n, i) => (at += i ? Math.min(3, Math.max(1, n.y - notes[i - 1].y || 1)) : 0)), beat = Math.min(.42, sec / Math.max(1, at));
    notes.forEach((n, i) => { const oct = Math.floor(n.tone / tones.length) % 2, m = (root % 12) + 72 + tones[n.tone % tones.length] + 12 * oct - (root % 12 > 7 ? 12 : 0), x = t + when[i] * beat; this.bell(x, m, .7 + .1 * Math.min(4, n.n), Math.sin(i * 1.7) * .5); if (n.n > 2) this.bell(x + .03, m - 12, .5, -.3); }); return when.length ? at * beat : 0; }
}
const clampS = x => Math.max(-1, Math.min(1, x));
/* what the show calls; without sound every call does nothing */
const Sound = { s: null, ctx: null, vol: 0, stayK: 1,
  start(v) { this.stop(); this.vol = v; this.off = false; if (!v) return; try { this.ctx = new AudioContext(); this.s = new Space(this.ctx, v); this.ctx.resume(); } catch (e) { this.s = null; } },
  stop() { const c = this.ctx; if (c) { this.s.out.gain.setTargetAtTime(0, c.currentTime, .12); setTimeout(() => c.close(), 700); } this.s = this.ctx = null; },
  go(f) { if (this.s && this.ctx.state === "running") f(this.s, this.ctx.currentTime + .03); },
  pause(p) { if (this.ctx) { if (p) this.ctx.suspend(); else this.ctx.resume(); } },
  mute() { if (this.s) { this.off = !this.off; this.s.out.gain.setTargetAtTime(this.off ? 0 : this.vol, this.ctx.currentTime, .15); } },
  hush() { this.go((s, t) => { for (const x of s.ships) { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, .15); } s.ships = []; }); },
  flight(sec, side, size, speed) { this.go((s, t) => s.flight(t, sec, side, size, speed)); },
  star(q) { this.go((s, t) => { s.chord(t, q.key, q.topic, q.step); s.melody(t + 1.1, q.notes, 3.2); }); },
  touch(q) { this.go((s, t) => s.chord(t, q.key, q.topic, q.step, .8)); },
  leave() { this.go((s, t) => s.leave(t, 4)); },
  rise(d) { this.go((s, t) => { if (!s.scale) return; s.melody(t, Array.from({ length: Math.min(8, d + 1) }, (_, i) => ({ y: i, n: 1, tone: d + i - 1 })), 1.6); }); },
  bells(n) { this.go((s, t) => { if (s.scale) s.melody(t, Array.from({ length: n }, (_, i) => ({ y: i, n: 1, tone: 2 + Math.floor(Math.random() * 6) })), .9); }); } };
