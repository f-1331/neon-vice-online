// Zero-dependency procedural Web Audio 80s synth SFX + Vice FM Synthwave Radio

const BASS_NOTES = [55.0, 55.0, 65.41, 65.41, 73.42, 73.42, 65.41, 61.74]; // A1-C2-D2-C2-B1
const ARP_NOTES = [
  220.0, 261.63, 329.63, 440.0,
  261.63, 329.63, 392.0, 523.25,
  293.66, 349.23, 440.0, 587.33,
  246.94, 329.63, 392.0, 493.88,
];

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.radioOn = false;
    this.radioTimer = null;
    this.radioStep = 0;
    this.engineOsc = null;
    this.engineGain = null;
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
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
    } else if (this.radioOn) {
      this._startRadioLoop();
    }
  }

  setRadio(enabled) {
    this.radioOn = Boolean(enabled);
    if (this.radioOn && !this.muted) {
      this._startRadioLoop();
    } else {
      this._stopRadioLoop();
    }
  }

  _startRadioLoop() {
    if (this.radioTimer) return;
    // 116 BPM 16th-note 1980s Outrun Synthwave sequencer (~129ms per step)
    this.radioTimer = setInterval(() => {
      if (this.muted || !this.radioOn) return;
      const ctx = this._ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const now = ctx.currentTime;
      const step = this.radioStep++;

      // Pulsing 80s analog sawtooth bass on every 8th note
      if (step % 2 === 0) {
        const barIdx = Math.floor(step / 8) % BASS_NOTES.length;
        const bassFreq = BASS_NOTES[barIdx];
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bassFreq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + 0.22);
        gain.gain.setValueAtTime(0.052, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      // Shimmering retro synth arpeggio
      const arpFreq = ARP_NOTES[step % ARP_NOTES.length];
      const arp = ctx.createOscillator();
      const aGain = ctx.createGain();
      arp.type = 'triangle';
      arp.frequency.setValueAtTime(arpFreq, now);
      aGain.gain.setValueAtTime(0.026, now);
      aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      arp.connect(aGain).connect(ctx.destination);
      arp.start(now);
      arp.stop(now + 0.15);

      // Subtle 4-on-the-floor retro kick on beats 0, 4, 8, 12
      if (step % 4 === 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(115, now);
        kick.frequency.exponentialRampToValueAtTime(36, now + 0.12);
        kGain.gain.setValueAtTime(0.085, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kGain).connect(ctx.destination);
        kick.start(now);
        kick.stop(now + 0.14);
      }
    }, 129);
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
    // Classic dual-tone 1980s sports car horn (F4 + A4)
    for (const freq of [349.23, 440.0]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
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
    // Iconic 80s neon synth chord fanfare (C5 - E5 - G5 - C6)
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
    gain.gain.setValueAtTime(0.038, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.74);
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
      gain.gain.value = 0.05;
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = gain;
    }

    const now = ctx.currentTime;
    const targetFreq = 48 + Math.min(36, speedAbs) * 3.6 + (drifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.042 + Math.min(0.036, speedAbs * 0.0011), now, 0.08);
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
    this.stopEngine();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
