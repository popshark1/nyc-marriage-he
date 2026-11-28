// Street sounds of 1910, synthesised in the browser: the murmur of the crowd,
// horses' hooves and iron-rimmed wheels, water lapping at the quay, gulls,
// church bells, and a ship's horn. Nothing is downloaded.

export function makeAmbience(getCtx) {
  let A = null, out = null, murmurG, waterG, rumbleG, ready = false;
  const nextHoof = new Map();
  let nextGull = 0, nextBell = 0;

  function noise(secs, brown) {
    const n = A.sampleRate * secs, b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.2; } else d[i] = w;
    }
    // loop seamlessly: fade the seam
    for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] *= k; d[n - 1 - i] *= k; }
    return b;
  }
  function loopSource(buf, filterType, freq, q, gain) {
    const s = A.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = A.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = A.createGain(); g.gain.value = 0;
    s.connect(f).connect(g).connect(gain); s.start();
    return g;
  }
  function init() {
    A = getCtx(); if (!A) return false;
    out = A.createGain(); out.gain.value = 0; out.connect(A.destination);
    const pink = noise(4, false), brown = noise(5, true);
    murmurG = loopSource(pink, "bandpass", 650, .6, out);
    waterG = loopSource(brown, "lowpass", 420, .5, out);
    rumbleG = loopSource(brown, "lowpass", 160, .7, out);
    ready = true; return true;
  }
  const set = (g, v, tc = .4) => g.gain.setTargetAtTime(v, A.currentTime, tc);

  function hoof(vol, pan) {
    const t = A.currentTime, len = .05;
    const b = A.createBuffer(1, A.sampleRate * len, A.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (A.sampleRate * .008));
    const s = A.createBufferSource(); s.buffer = b;
    const f = A.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1400 + Math.random() * 700; f.Q.value = 2.5;
    const g = A.createGain(); g.gain.value = vol;
    const p = A.createStereoPanner ? A.createStereoPanner() : null;
    s.connect(f).connect(g); if (p) { p.pan.value = pan; g.connect(p).connect(out); } else g.connect(out);
    s.start(t);
    // a low knock under the click
    const o = A.createOscillator(), og = A.createGain(); o.frequency.value = 140 + Math.random() * 40;
    og.gain.setValueAtTime(vol * .7, t); og.gain.exponentialRampToValueAtTime(.0001, t + .07);
    o.connect(og).connect(out); o.start(t); o.stop(t + .08);
  }
  function gull(vol, pan) {
    const t0 = A.currentTime, calls = 2 + (Math.random() * 3 | 0);
    for (let k = 0; k < calls; k++) {
      const t = t0 + k * (.32 + Math.random() * .1), o = A.createOscillator(), g = A.createGain(), f = A.createBiquadFilter();
      o.type = "sawtooth"; f.type = "bandpass"; f.frequency.value = 1500; f.Q.value = 3;
      const top = 1500 + Math.random() * 400;
      o.frequency.setValueAtTime(top * .8, t); o.frequency.linearRampToValueAtTime(top, t + .05); o.frequency.exponentialRampToValueAtTime(top * .55, t + .26);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .28);
      const p = A.createStereoPanner ? A.createStereoPanner() : null;
      o.connect(f).connect(g); if (p) { p.pan.value = pan; g.connect(p).connect(out); } else g.connect(out);
      o.start(t); o.stop(t + .3);
    }
  }
  function bell(vol, n = 4) {
    const t0 = A.currentTime;
    for (let k = 0; k < n; k++) for (const [m, a] of [[1, 1], [2, .5], [2.4, .35], [3, .25], [4.2, .15]]) {
      const t = t0 + k * 1.7, o = A.createOscillator(), g = A.createGain();
      o.frequency.value = 196 * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 3.2 / m + .6);
      o.connect(g).connect(out); o.start(t); o.stop(t + 4);
    }
  }
  function horn(vol = .22) {
    if (!ready && !init()) return;
    const t = A.currentTime, f = A.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 700; f.connect(out);
    for (const fr of [98, 131, 196]) {
      const o = A.createOscillator(), g = A.createGain(); o.type = "sawtooth"; o.frequency.value = fr;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / 3, t + .15); g.gain.setValueAtTime(vol / 3, t + 1.8); g.gain.linearRampToValueAtTime(0, t + 2.3);
      o.connect(g).connect(f); o.start(t); o.stop(t + 2.4);
    }
    set(out, 1, .05);
  }

  // s: { on, x, z, yaw, inGarden, inSyn, harbour (0..1), vehicles: [{x,z,v}], church: [x,z] }
  function update(s) {
    if (!s.on) { if (ready) set(out, 0, .2); return; }
    if (!ready && !init()) return;
    if (A.state !== "running") return;
    set(out, 1, .5);
    const city = s.inGarden ? .22 : s.inSyn ? .12 : 1;
    set(murmurG, .05 * city * (1 - s.harbour * .5));
    set(waterG, .22 * s.harbour);
    // wheels rumble with the nearest moving cart
    let near = 1e9;
    const now = A.currentTime;
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);   // the listener's right
    for (const v of s.vehicles) {
      const d = Math.hypot(v.x - s.x, v.z - s.z);
      if (v.v > .3) near = Math.min(near, d);
      if (d > 30 || v.v < .3) continue;
      const due = nextHoof.get(v) || 0;
      if (now >= due) {
        const vol = .5 * Math.pow(1 - d / 30, 2) * (s.inSyn ? .2 : 1);
        const pan = Math.max(-1, Math.min(1, ((v.x - s.x) * rx + (v.z - s.z) * rz) / Math.max(4, d)));
        hoof(vol, pan);
        nextHoof.set(v, now + 1 / (v.v * 1.45) * (.85 + Math.random() * .3));
      }
    }
    set(rumbleG, near < 25 ? .09 * Math.pow(1 - near / 25, 1.5) * (s.inSyn ? .2 : 1) : 0, .2);
    // gulls over the harbour
    if (s.harbour > .15 && now > nextGull) { gull(.05 * s.harbour, Math.random() * 1.6 - .8); nextGull = now + 2.5 + Math.random() * 5; }
    // church bells, every so often, if you are within earshot
    const dc = Math.hypot(s.church[0] - s.x, s.church[1] - s.z);
    if (now > nextBell) { if (dc < 60 && !s.inGarden) bell(.1 * (1 - dc / 60) * (s.inSyn ? .3 : 1)); nextBell = now + 45; }
  }
  function mute() { if (ready) set(out, 0, .15); }
  return { update, horn, mute };
}
