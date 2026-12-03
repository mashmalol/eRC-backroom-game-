/**
 * Synthesised audio. No sample files are required; the OGG slots in ASSETS.md
 * can replace these cues later without changing call sites.
 */
export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.volume = 0.7;
    this.started = false;
    this.nodes = [];
    this.noiseBuffer = null;
    this.ambience = null;
    this.chaseGain = null;
    this.ready = false;
    this.lastScream = -Infinity;
    this.chaseScream = null;
    this.distCurve = null;
    this.distAmount = 0;
  }

  async start() {
    if (this.started) {
      await this.ctx?.resume?.();
      return;
    }
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.noiseBuffer = this.makeNoise(2);
    this.started = true;
    this.ready = true;
    this.startAmbience();
    await this.ctx.resume?.();
  }

  makeNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  startAmbience() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const hum = this.ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 50;
    const hum2 = this.ctx.createOscillator();
    hum2.type = 'sine';
    hum2.frequency.value = 100.3;
    const humGain = this.ctx.createGain();
    humGain.gain.value = 0.035;
    hum.connect(humGain);
    hum2.connect(humGain);
    humGain.connect(this.master);
    hum.start(now);
    hum2.start(now);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const ng = this.ctx.createGain();
    ng.gain.value = 0.05;
    noise.connect(lp).connect(ng).connect(this.master);
    noise.start(now);

    // Slow movement in the room tone.
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain).connect(ng.gain);
    lfo.start(now);

    this.ambience = { hum, hum2, noise, ng };
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && !this.muted) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  tone({ freq = 440, type = 'sine', dur = 0.15, gain = 0.12, slideTo = null, pan = 0, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (p) {
      p.pan.value = Math.max(-1, Math.min(1, pan));
      osc.connect(g).connect(p).connect(this.master);
    } else {
      osc.connect(g).connect(this.master);
    }
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noiseBurst({ dur = 0.18, gain = 0.12, freq = 700, q = 0.9, type = 'bandpass', pan = 0, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (p) {
      p.pan.value = Math.max(-1, Math.min(1, pan));
      src.connect(f).connect(g).connect(p).connect(this.master);
    } else {
      src.connect(f).connect(g).connect(this.master);
    }
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  step(sprint) {
    this.noiseBurst({ dur: 0.12, gain: sprint ? 0.14 : 0.08, freq: 260 + Math.random() * 90, q: 0.7, type: 'lowpass' });
    this.tone({ freq: 70, type: 'sine', dur: 0.08, gain: 0.05 });
  }

  pickup(combo = 1) {
    const base = 520 + Math.min(12, combo) * 36;
    this.tone({ freq: base, type: 'triangle', dur: 0.12, gain: 0.09 });
    this.tone({ freq: base * 1.5, type: 'sine', dur: 0.16, gain: 0.05, delay: 0.04 });
  }

  alert() {
    this.noiseBurst({ dur: 0.35, gain: 0.1, freq: 900, q: 0.5 });
    this.tone({ freq: 220, type: 'sawtooth', dur: 0.5, gain: 0.05, slideTo: 460 });
  }

  /**
   * Purple scream: a detuned, descending shriek with a noise rasp. Throttled so
   * a pack of entities cannot stack the same cue into clipping.
   */
  scream(pan = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastScream < 1.4) return;
    this.lastScream = now;

    const dur = 1.25;
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(0.34, now + 0.035);
    out.gain.setValueAtTime(0.34, now + 0.5);
    out.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.distortionCurve(120);
    shaper.oversample = '2x';

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(5200, now);
    lp.frequency.exponentialRampToValueAtTime(750, now + dur);
    lp.Q.value = 0.8;

    const vibrato = this.ctx.createOscillator();
    vibrato.type = 'sine';
    vibrato.frequency.value = 24;
    const vibGain = this.ctx.createGain();
    vibGain.gain.value = 26;
    vibrato.connect(vibGain);

    for (const [type, from, to, gain] of [
      ['sawtooth', 640, 175, 0.5],
      ['square', 960, 288, 0.18],
      ['sawtooth', 510, 145, 0.32],
    ]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, now);
      osc.frequency.exponentialRampToValueAtTime(to, now + dur);
      vibGain.connect(osc.frequency);
      const g = this.ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(lp);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }

    const rasp = this.ctx.createBufferSource();
    rasp.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, now);
    bp.frequency.exponentialRampToValueAtTime(650, now + dur);
    bp.Q.value = 1.4;
    const rg = this.ctx.createGain();
    rg.gain.value = 0.3;
    rasp.connect(bp).connect(rg).connect(lp);
    rasp.start(now);
    rasp.stop(now + dur + 0.02);

    const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (p) {
      p.pan.value = Math.max(-1, Math.min(1, pan));
      lp.connect(shaper).connect(out).connect(p).connect(this.master);
    } else {
      lp.connect(shaper).connect(out).connect(this.master);
    }
    vibrato.start(now);
    vibrato.stop(now + dur + 0.05);
  }

  /** Heavy tanh-style curve for the scream voices. */
  distortionCurve(amount = 120) {
    if (this.distCurve && this.distAmount === amount) return this.distCurve;
    const n = 2048;
    const curve = new Float32Array(n);
    const k = amount;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    this.distCurve = curve;
    this.distAmount = amount;
    return curve;
  }

  /**
   * Continuous chase scream. Layered detuned saws, a sub growl, a shifting
   * noise rasp and hard distortion, amplitude-modulated into a guttural wail.
   * Starts on aggro and runs until no entity is chasing.
   */
  startChaseScream() {
    if (!this.ctx || this.muted || this.chaseScream) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const stopped = [];

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(0.42, t0 + 0.22);

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.distortionCurve(140);
    shaper.oversample = '4x';

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 140;
    const peak = ctx.createBiquadFilter();
    peak.type = 'peaking';
    peak.frequency.value = 1100;
    peak.Q.value = 1.4;
    peak.gain.value = 7;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3600;
    lp.Q.value = 1.1;

    shaper.connect(hp).connect(peak).connect(lp).connect(out).connect(this.master);

    // Slow pitch drift and fast wobble keep the voice unstable.
    const drift = ctx.createOscillator();
    drift.type = 'sine';
    drift.frequency.value = 0.37;
    const driftGain = ctx.createGain();
    driftGain.gain.value = 28;
    drift.connect(driftGain);
    const wobble = ctx.createOscillator();
    wobble.type = 'sine';
    wobble.frequency.value = 6.3;
    const wobbleGain = ctx.createGain();
    wobbleGain.gain.value = 6;
    wobble.connect(wobbleGain);
    drift.start(t0);
    wobble.start(t0);
    stopped.push(drift, wobble);

    for (const [type, freq, gain] of [
      ['sawtooth', 158, 0.36],
      ['sawtooth', 237, 0.26], // tritone above the root
      ['square', 79, 0.2], // sub growl
      ['sawtooth', 1120, 0.08], // distant screech
    ]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.value = (Math.random() - 0.5) * 18;
      driftGain.connect(osc.frequency);
      wobbleGain.connect(osc.frequency);
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(shaper);
      osc.start(t0);
      stopped.push(osc);
    }

    const rasp = ctx.createBufferSource();
    rasp.buffer = this.noiseBuffer;
    rasp.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 0.9;
    const nLfo = ctx.createOscillator();
    nLfo.frequency.value = 0.41;
    const nLfoGain = ctx.createGain();
    nLfoGain.gain.value = 900;
    nLfo.connect(nLfoGain).connect(bp.frequency);
    nLfo.start(t0);
    const ng = ctx.createGain();
    ng.gain.value = 0.16;
    rasp.connect(bp).connect(ng).connect(shaper);
    rasp.start(t0);
    stopped.push(nLfo, rasp);

    // Guttural tremolo on the whole layer.
    const trem = ctx.createOscillator();
    trem.type = 'sine';
    trem.frequency.value = 7.1;
    const tremGain = ctx.createGain();
    tremGain.gain.value = 0.1;
    trem.connect(tremGain).connect(out.gain);
    trem.start(t0);
    stopped.push(trem);

    this.chaseScream = { out, stopped };
  }

  stopChaseScream() {
    const s = this.chaseScream;
    if (!s || !this.ctx) return;
    this.chaseScream = null;
    const now = this.ctx.currentTime;
    s.out.gain.cancelScheduledValues(now);
    s.out.gain.setTargetAtTime(0.0001, now, 0.12);
    for (const node of s.stopped) {
      try {
        node.stop(now + 0.8);
      } catch {
        // Already stopped.
      }
    }
    globalThis.setTimeout?.(() => s.out.disconnect(), 1200);
  }

  death() {
    this.tone({ freq: 180, type: 'sawtooth', dur: 1.4, gain: 0.16, slideTo: 40 });
    this.noiseBurst({ dur: 1.1, gain: 0.18, freq: 240, q: 0.4, type: 'lowpass' });
  }

  extract() {
    this.tone({ freq: 330, type: 'sine', dur: 0.8, gain: 0.1 });
    this.tone({ freq: 440, type: 'sine', dur: 1.1, gain: 0.08, delay: 0.12 });
    this.tone({ freq: 554, type: 'sine', dur: 1.4, gain: 0.06, delay: 0.26 });
    this.noiseBurst({ dur: 0.25, gain: 0.08, freq: 300, q: 0.6, type: 'lowpass', delay: 0.2 });
  }

  click() {
    this.noiseBurst({ dur: 0.04, gain: 0.05, freq: 1800, q: 0.8 });
  }

  confirm() {
    this.tone({ freq: 520, type: 'sine', dur: 0.1, gain: 0.07 });
    this.tone({ freq: 780, type: 'sine', dur: 0.14, gain: 0.06, delay: 0.09 });
  }

  error() {
    this.tone({ freq: 160, type: 'square', dur: 0.18, gain: 0.05 });
    this.tone({ freq: 120, type: 'square', dur: 0.22, gain: 0.04, delay: 0.12 });
  }

  settled() {
    this.tone({ freq: 300, type: 'triangle', dur: 0.12, gain: 0.06 });
    this.tone({ freq: 600, type: 'triangle', dur: 0.2, gain: 0.05, delay: 0.08 });
  }

  claimed() {
    this.tone({ freq: 440, type: 'sine', dur: 0.1, gain: 0.06 });
    this.tone({ freq: 660, type: 'sine', dur: 0.18, gain: 0.06, delay: 0.07 });
    this.tone({ freq: 880, type: 'sine', dur: 0.24, gain: 0.05, delay: 0.15 });
  }
}
