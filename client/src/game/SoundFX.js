// Zero-dependency Web Audio 80s Synth SFX + 5-Station Vice City Radio Sequencer + Rain Ambience

export const RADIO_STATIONS = [
  { id: 'off', name: 'Radio Off', genre: 'Ambient City', color: '#94a3b8' },
  {
    id: 'vice-fm',
    name: 'VICE FM 98.6',
    genre: '1986 Neon Outrun',
    color: '#ff2a85',
    stepMs: 129,
    bass: [55.0, 55.0, 65.41, 65.41, 73.42, 73.42, 65.41, 61.74],
    arp: [220, 261.63, 329.63, 440, 261.63, 329.63, 392, 523.25, 293.66, 349.23, 440, 587.33, 246.94, 329.63, 392, 493.88],
    wave: 'triangle',
  },
  {
    id: 'flashwave',
    name: 'FLASHWAVE 86',
    genre: 'Upbeat Synth-Pop',
    color: '#00f0ff',
    stepMs: 120,
    bass: [65.41, 65.41, 73.42, 73.42, 82.41, 82.41, 98.0, 73.42],
    arp: [261.63, 329.63, 392, 523.25, 293.66, 369.99, 440, 587.33, 329.63, 392, 493.88, 659.25, 392, 493.88, 587.33, 440],
    wave: 'square',
  },
  {
    id: 'ocean-funk',
    name: 'OCEAN FUNK 105',
    genre: 'Miami Beach Groove',
    color: '#ffb347',
    stepMs: 138,
    bass: [49.0, 55.0, 61.74, 65.41, 73.42, 65.41, 55.0, 49.0],
    arp: [196, 246.94, 293.66, 392, 220, 261.63, 329.63, 440, 246.94, 293.66, 369.99, 493.88, 220, 293.66, 329.63, 392],
    wave: 'sawtooth',
  },
  {
    id: 'wave-103',
    name: 'WAVE 103',
    genre: 'Midnight Dark Synth',
    color: '#c84bff',
    stepMs: 124,
    bass: [46.25, 46.25, 55.0, 55.0, 61.74, 61.74, 51.91, 49.0],
    arp: [185.0, 220.0, 277.18, 369.99, 220.0, 277.18, 329.63, 440.0, 246.94, 293.66, 369.99, 493.88, 207.65, 246.94, 311.13, 415.3],
    wave: 'sawtooth',
  },
  {
    id: 'emotion-98',
    name: 'EMOTION 98.3',
    genre: 'Sunset Power Ballad',
    color: '#ff70b8',
    stepMs: 162,
    bass: [65.41, 55.0, 43.65, 49.0, 65.41, 55.0, 43.65, 55.0],
    arp: [261.63, 329.63, 392.0, 523.25, 220.0, 261.63, 329.63, 440.0, 174.61, 220.0, 261.63, 349.23, 196.0, 246.94, 293.66, 392.0],
    wave: 'sine',
  },
];

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.stationIndex = 0; // 0 = Off
    this.radioTimer = null;
    this.radioStep = 0;
    this.engineOsc = null;
    this.engineGain = null;
    this.rainEnabled = false;
    this.rainNode = null;
    this.rainGain = null;
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopEngine();
      this._stopRadioLoop();
      this._stopRainAudio();
    } else {
      if (this.stationIndex > 0) this._startRadioLoop();
      if (this.rainEnabled) this._startRainAudio();
    }
  }

  setRainAudio(enabled) {
    this.rainEnabled = Boolean(enabled);
    if (this.rainEnabled && !this.muted) this._startRainAudio();
    else this._stopRainAudio();
  }

  _startRainAudio() {
    if (this.rainNode) return;
    const ctx = this._ensureContext();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 2.0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8 + white * 0.14;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.65;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.032, ctx.currentTime + 0.45);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    this.rainNode = src;
    this.rainGain = gain;
  }

  _stopRainAudio() {
    if (this.rainNode) {
      try {
        this.rainNode.stop();
        this.rainNode.disconnect();
      } catch {
        // ignore
      }
      this.rainNode = null;
      this.rainGain = null;
    }
  }

  setStationIndex(idx) {
    this.stationIndex = ((idx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    this._stopRadioLoop();
    if (this.stationIndex > 0 && !this.muted) {
      this._startRadioLoop();
    }
    return RADIO_STATIONS[this.stationIndex];
  }

  _startRadioLoop() {
    if (this.radioTimer) return;
    const station = RADIO_STATIONS[this.stationIndex];
    if (!station || station.id === 'off') return;

    this.radioTimer = setInterval(() => {
      if (this.muted || this.stationIndex === 0) return;
      const ctx = this._ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const now = ctx.currentTime;
      const step = this.radioStep++;

      if (step % 2 === 0) {
        const barIdx = Math.floor(step / 8) % station.bass.length;
        const bassFreq = station.bass[barIdx];
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bassFreq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(360, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + 0.22);
        gain.gain.setValueAtTime(0.048, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      const arpFreq = station.arp[step % station.arp.length];
      const arp = ctx.createOscillator();
      const aGain = ctx.createGain();
      arp.type = station.wave;
      arp.frequency.setValueAtTime(arpFreq, now);
      aGain.gain.setValueAtTime(station.wave === 'triangle' ? 0.024 : 0.014, now);
      aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      arp.connect(aGain).connect(ctx.destination);
      arp.start(now);
      arp.stop(now + 0.14);

      if (step % 4 === 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(115, now);
        kick.frequency.exponentialRampToValueAtTime(36, now + 0.11);
        kGain.gain.setValueAtTime(0.08, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        kick.connect(kGain).connect(ctx.destination);
        kick.start(now);
        kick.stop(now + 0.13);
      }
    }, station.stepMs);
  }

  _stopRadioLoop() {
    if (this.radioTimer) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
  }

  playHorn() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const freq of [349.23, 440.0]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.34);
    }
  }

  playShot(weaponId) {
    if (weaponId === 'shotgun') {
      this.playShotgun();
      return;
    }
    if (weaponId === 'rpg') {
      this.playRpgLaunch();
      return;
    }
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (weaponId === 'fists') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    const isSmg = weaponId === 'smg';
    const dur = isSmg ? 0.08 : 0.14;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isSmg ? 1650 : 1200, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isSmg ? 0.2 : 0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);

    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(isSmg ? 220 : 165, now);
    punch.frequency.exponentialRampToValueAtTime(42, now + 0.07);
    pGain.gain.setValueAtTime(isSmg ? 0.14 : 0.22, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    punch.connect(pGain).connect(ctx.destination);
    punch.start(now);
    punch.stop(now + 0.08);
  }

  playShotgun() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Layer 1: Wide thunderous 12-gauge blast noise
    const dur = 0.28;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.22));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.42, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Layer 2: Crisp muzzle crack transient
    const crackDur = 0.07;
    const crackBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * crackDur), ctx.sampleRate);
    const cData = crackBuf.getChannelData(0);
    for (let i = 0; i < cData.length; i++) {
      cData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (cData.length * 0.3));
    }
    const crack = ctx.createBufferSource();
    crack.buffer = crackBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1600, now);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.24, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + crackDur);
    crack.connect(hp).connect(cGain).connect(ctx.destination);
    crack.start(now);

    // Layer 3: Deep chest-thumping low-end punch
    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(155, now);
    punch.frequency.exponentialRampToValueAtTime(32, now + 0.16);
    pGain.gain.setValueAtTime(0.38, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    punch.connect(pGain).connect(ctx.destination);
    punch.start(now);
    punch.stop(now + 0.19);

    // Layer 4: Classic mechanical pump-action rack ("chk-chk" at +220ms & +335ms)
    [0.22, 0.335].forEach((offset, idx) => {
      const t = now + offset;
      const rDur = 0.055;
      const rBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * rDur), ctx.sampleRate);
      const rData = rBuf.getChannelData(0);
      for (let i = 0; i < rData.length; i++) {
        rData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (rData.length * 0.35));
      }
      const rackNoise = ctx.createBufferSource();
      rackNoise.buffer = rBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 1950 : 2550, t);
      bp.Q.value = 3.2;
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.16, t);
      rGain.gain.exponentialRampToValueAtTime(0.001, t + rDur);
      rackNoise.connect(bp).connect(rGain).connect(ctx.destination);
      rackNoise.start(t);

      const click = ctx.createOscillator();
      const clGain = ctx.createGain();
      click.type = 'square';
      click.frequency.setValueAtTime(idx === 0 ? 640 : 880, t);
      click.frequency.exponentialRampToValueAtTime(idx === 0 ? 280 : 410, t + 0.032);
      clGain.gain.setValueAtTime(0.07, t);
      clGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      click.connect(clGain).connect(ctx.destination);
      click.start(t);
      click.stop(t + 0.04);
    });
  }

  playRpgLaunch() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Layer 1: Low pressurized launcher tube ignition thump
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(145, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    tGain.gain.setValueAtTime(0.36, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    thump.connect(tGain).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.28);

    // Layer 2: Whooshing pressurized rocket exhaust hiss
    const dur = 0.72;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.min(1, i / (bufSize * 0.08)) * Math.exp(-i / (bufSize * 0.45));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.16);
    bp.frequency.exponentialRampToValueAtTime(480, now + dur);
    bp.Q.value = 1.1;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.34, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Layer 3: Gritty rocket motor growl
    const motor = ctx.createOscillator();
    const mFilter = ctx.createBiquadFilter();
    const mGain = ctx.createGain();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(92, now);
    motor.frequency.exponentialRampToValueAtTime(52, now + 0.45);
    mFilter.type = 'lowpass';
    mFilter.frequency.setValueAtTime(420, now);
    mFilter.frequency.exponentialRampToValueAtTime(140, now + 0.45);
    mGain.gain.setValueAtTime(0.14, now);
    mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    motor.connect(mFilter).connect(mGain).connect(ctx.destination);
    motor.start(now);
    motor.stop(now + 0.5);
  }

  playHitmarker() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.055);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playHurt() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playCarDoor() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playMissionChime() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  playSirenPulse() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.35);
    osc.frequency.linearRampToValueAtTime(620, now + 0.7);
    gain.gain.setValueAtTime(0.036, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.74);
  }

  playCrash(intensity = 0.7) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const lvl = Math.max(0.2, Math.min(1.4, Number(intensity) || 0.7));

    // Metallic crunch noise burst
    const dur = 0.24 + lvl * 0.1;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.32));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + dur);
    filter.Q.value = 1.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24 * lvl, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Metallic chassis clank overtone
    const clank = ctx.createOscillator();
    const cGain = ctx.createGain();
    clank.type = 'square';
    clank.frequency.setValueAtTime(520, now);
    clank.frequency.exponentialRampToValueAtTime(145, now + 0.14);
    cGain.gain.setValueAtTime(0.08 * lvl, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    clank.connect(cGain).connect(ctx.destination);
    clank.start(now);
    clank.stop(now + 0.16);

    // Low bass impact thud
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(130, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    tGain.gain.setValueAtTime(0.26 * lvl, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thud.connect(tGain).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.21);
  }

  playExplosion() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // White-noise blast wave with sweeping lowpass roar
    const dur = 0.88;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.38));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1650, now);
    lp.frequency.exponentialRampToValueAtTime(130, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.36, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Deep sub-bass rumbling boom
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.72);
    sGain.gain.setValueAtTime(0.42, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    sub.connect(sGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.78);

    // Gritty low sawtooth rumble
    const rumble = ctx.createOscillator();
    const rFilter = ctx.createBiquadFilter();
    const rGain = ctx.createGain();
    rumble.type = 'sawtooth';
    rumble.frequency.setValueAtTime(64, now);
    rumble.frequency.exponentialRampToValueAtTime(28, now + 0.62);
    rFilter.type = 'lowpass';
    rFilter.frequency.setValueAtTime(240, now);
    rFilter.frequency.exponentialRampToValueAtTime(65, now + 0.62);
    rGain.gain.setValueAtTime(0.18, now);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    rumble.connect(rFilter).connect(rGain).connect(ctx.destination);
    rumble.start(now);
    rumble.stop(now + 0.68);
  }

  playPedHit() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Snappy arcade thud
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(215, now);
    thud.frequency.exponentialRampToValueAtTime(56, now + 0.11);
    tGain.gain.setValueAtTime(0.22, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thud.connect(tGain).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.13);

    // Quick swoosh
    const dur = 0.13;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + dur);
    bp.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  playHydrantSplash() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Bright pressurized water spray hiss
    const dur = 0.85;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.min(1, i / (bufSize * 0.06)) * Math.exp(-i / (bufSize * 0.55));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1250, now);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + dur);
    bp.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(hp).connect(bp).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  playCheatChime() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Iconic 1986 Vice City synth 4-note celebratory arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      const dur = i === notes.length - 1 ? 0.52 : 0.24;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.005, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, t);
      filter.frequency.exponentialRampToValueAtTime(950, t + dur);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(ctx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.02);
      osc2.stop(t + dur + 0.02);
    });
  }

  playTankCannon() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Massive cannon muzzle blast noise
    const dur = 0.62;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.26));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(140, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.4, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Heavy booming barrel punch
    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(125, now);
    boom.frequency.exponentialRampToValueAtTime(26, now + 0.56);
    bGain.gain.setValueAtTime(0.44, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    boom.connect(bGain).connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.62);

    // Steel breech recoil ring
    const breech = ctx.createOscillator();
    const brGain = ctx.createGain();
    breech.type = 'sawtooth';
    breech.frequency.setValueAtTime(290, now);
    breech.frequency.exponentialRampToValueAtTime(72, now + 0.16);
    brGain.gain.setValueAtTime(0.16, now);
    brGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    breech.connect(brGain).connect(ctx.destination);
    breech.start(now);
    breech.stop(now + 0.2);
  }

  playWaterSplash() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Soft filtered water stroke splash
    const dur = 0.26;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const tNorm = i / bufSize;
      const env = Math.sin(Math.min(1, tNorm * 3.5) * (Math.PI / 2)) * Math.exp(-tNorm * 3.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + dur);
    bp.Q.value = 1.2;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.085, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(bp).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Gentle low bubble / water displacement tone
    const bubble = ctx.createOscillator();
    const bGain = ctx.createGain();
    bubble.type = 'sine';
    bubble.frequency.setValueAtTime(175, now);
    bubble.frequency.exponentialRampToValueAtTime(88, now + 0.16);
    bGain.gain.setValueAtTime(0.036, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    bubble.connect(bGain).connect(ctx.destination);
    bubble.start(now);
    bubble.stop(now + 0.18);
  }

  playSwitchClick() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp 1986 dash rocker toggle snap
    const dur = 0.028;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(hp).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Two-stage mechanical switch detent click
    [
      { offset: 0, startFreq: 1480, endFreq: 440, gain: 0.11 },
      { offset: 0.018, startFreq: 960, endFreq: 310, gain: 0.065 },
    ].forEach((part) => {
      const t = now + part.offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(part.startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(part.endFreq, t + 0.022);
      g.gain.setValueAtTime(part.gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.028);
    });
  }

  updateEngine(active, speedAbs, drifting) {
    if (!active || this.muted) {
      this.stopEngine();
      return;
    }
    const ctx = this._ensureContext();
    if (!ctx) return;

    if (!this.engineOsc) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      gain.gain.value = 0.048;
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = gain;
    }

    const now = ctx.currentTime;
    const targetFreq = 48 + Math.min(36, speedAbs) * 3.6 + (drifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.04 + Math.min(0.035, speedAbs * 0.0011), now, 0.08);
  }

  stopEngine() {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // ignore
      }
      this.engineOsc = null;
      this.engineGain = null;
    }
  }

  dispose() {
    this._stopRadioLoop();
    this._stopRainAudio();
    this.stopEngine();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
