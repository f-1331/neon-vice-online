import { gearRevs } from './handling.js';

// Zero-dependency Web Audio 80s Synth SFX + 7-Station 1986 Solmar Radio Sequencer + Rain Ambience

export const RADIO_STATIONS = [
  { id: 'off', name: 'Radio Off', genre: 'City Ambience', color: '#94a3b8' },
  {
    id: 'flash-fm',
    name: 'Nightjar FM',
    trackTitle: 'Neon Midnight Drive',
    genre: '80s Pop & Synthwave',
    color: '#ff5fa2',
    bpm: 118,
    stepMs: Math.round(60000 / 118 / 4),
    // Upbeat 80s synthwave I - VI - III - VII in A minor / C major
    bass: [55.0, 55.0, 65.41, 65.41, 87.31, 87.31, 73.42, 82.41],
    arp: [
      220.0, 261.63, 329.63, 440.0, 261.63, 329.63, 392.0, 523.25,
      349.23, 440.0, 523.25, 659.25, 293.66, 392.0, 493.88, 587.33,
    ],
    chords: [
      [220.0, 261.63, 329.63],
      [261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66],
    ],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [2, 6, 10, 14],
    wave: 'triangle',
    bassWave: 'sawtooth',
  },
  {
    id: 'fever-105',
    name: 'Goldline 104',
    trackTitle: 'Orchid Disco Groove',
    genre: 'Solmar Disco Funk',
    color: '#ffd84d',
    bpm: 114,
    stepMs: Math.round(60000 / 114 / 4),
    // Bouncy disco-funk octave bassline & jazzy 7th stabs in G minor
    bass: [49.0, 98.0, 58.27, 116.54, 65.41, 130.81, 73.42, 65.41],
    arp: [
      392.0, 0, 466.16, 587.33, 0, 523.25, 466.16, 0,
      349.23, 0, 440.0, 523.25, 0, 466.16, 392.0, 349.23,
    ],
    chords: [
      [196.0, 233.08, 293.66, 349.23],
      [261.63, 311.13, 392.0, 466.16],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 233.08, 293.66, 349.23],
    ],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    wave: 'sawtooth',
    bassWave: 'triangle',
  },
  {
    id: 'wave-103',
    name: 'Tidal 101',
    trackTitle: 'Solmar Synth Pulse',
    genre: 'New Wave & Synthpop',
    color: '#00f0ff',
    bpm: 124,
    stepMs: Math.round(60000 / 124 / 4),
    // Crisp driving 16th-note new-wave bass + sparkling square synthpop arps
    bass: [61.74, 61.74, 49.0, 49.0, 73.42, 73.42, 55.0, 55.0],
    arp: [
      246.94, 293.66, 369.99, 493.88, 369.99, 293.66, 246.94, 369.99,
      293.66, 369.99, 440.0, 587.33, 440.0, 369.99, 329.63, 440.0,
    ],
    chords: [
      [246.94, 293.66, 369.99],
      [196.0, 246.94, 293.66],
      [293.66, 369.99, 440.0],
      [220.0, 277.18, 329.63],
    ],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [1, 2, 5, 6, 9, 10, 13, 14],
    wave: 'square',
    bassWave: 'sawtooth',
  },
  {
    id: 'v-rock',
    name: 'Riptide Rock',
    trackTitle: 'Sunset Overdrive',
    genre: '1986 Heavy Rock',
    color: '#ef4444',
    bpm: 132,
    stepMs: Math.round(60000 / 132 / 4),
    // Aggressive E-minor hair-metal power-chord riff + double-kick gallop
    bass: [41.2, 41.2, 49.0, 55.0, 41.2, 41.2, 65.41, 58.27],
    arp: [
      164.81, 164.81, 246.94, 164.81, 196.0, 164.81, 220.0, 196.0,
      164.81, 164.81, 246.94, 293.66, 261.63, 246.94, 220.0, 196.0,
    ],
    chords: [
      [164.81, 246.94],
      [196.0, 293.66],
      [220.0, 329.63],
      [146.83, 220.0],
    ],
    kickSteps: [0, 2, 6, 8, 10, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    wave: 'sawtooth',
    bassWave: 'sawtooth',
  },
  {
    id: 'emotion-983',
    name: 'Afterglow 97',
    trackTitle: "Ocean Breeze '86",
    genre: 'Sunset Power Ballads',
    color: '#c084fc',
    bpm: 92,
    stepMs: Math.round(60000 / 92 / 4),
    // Lush slow-jam 80s sunset ballad I - vi - IV - V in C major
    bass: [65.41, 65.41, 55.0, 55.0, 43.65, 43.65, 49.0, 49.0],
    arp: [
      261.63, 329.63, 392.0, 523.25, 220.0, 261.63, 329.63, 440.0,
      174.61, 220.0, 261.63, 349.23, 196.0, 246.94, 293.66, 392.0,
    ],
    chords: [
      [261.63, 329.63, 392.0],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66],
    ],
    kickSteps: [0, 6, 10],
    snareSteps: [8],
    hatSteps: [0, 4, 8, 12],
    wave: 'sine',
    bassWave: 'triangle',
  },
  {
    id: 'wildstyle',
    name: 'Circuit Breaks',
    trackTitle: 'Port Solmar Breakbeat',
    genre: '80s Electro Breakbeat',
    color: '#52e685',
    bpm: 120,
    stepMs: Math.round(60000 / 120 / 4),
    // Classic 1986 TR-808 electro breakbeat & vocoder-style stabs
    bass: [55.0, 0, 55.0, 65.41, 0, 73.42, 65.41, 49.0],
    arp: [
      440.0, 0, 0, 523.25, 0, 440.0, 392.0, 0,
      587.33, 0, 523.25, 0, 440.0, 392.0, 329.63, 0,
    ],
    chords: [
      [220.0, 329.63],
      [261.63, 392.0],
      [293.66, 440.0],
      [196.0, 293.66],
    ],
    kickSteps: [0, 3, 6, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 15],
    wave: 'square',
    bassWave: 'sawtooth',
  },
];

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 1;
    this._master = null;
    this.stationIndex = 0; // 0 = Off
    this.radioTimer = null;
    this.radioStep = 0;
    this.engineOsc = null;
    this.engineGain = null;
    this._engineNodes = null;
    this._engineProfile = null;
    this._heliNodes = null;
    this.rainEnabled = false;
    this.rainNode = null;
    this.rainGain = null;
    this._radioNoiseBuf = null;
  }

  _getRadioNoiseBuffer(ctx) {
    if (this._radioNoiseBuf && this._radioNoiseBuf.sampleRate === ctx.sampleRate) {
      return this._radioNoiseBuf;
    }
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._radioNoiseBuf = buf;
    return buf;
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        // Every sound here connects to ctx.destination, so one gain standing in for it covers them all
        this._master = this.ctx.createGain();
        this._master.gain.value = this.volume;
        this._master.connect(this.ctx.destination);
        Object.defineProperty(this.ctx, 'destination', { value: this._master });
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _ctx() {
    return this._ensureContext();
  }

  setVolume(volume) {
    this.volume = Math.max(0, Math.min(1, Number(volume) || 0));
    if (this._master) this._master.gain.value = this.volume;
  }

  // Runs one synchronous play call through a quieter bus (sounds that come from far away)
  playScaled(gain, play) {
    const ctx = gain > 0 ? this._ensureContext() : null;
    if (!ctx) return;
    const bus = ctx.createGain();
    bus.gain.value = Math.min(1, gain);
    bus.connect(ctx.destination);
    this._out = bus;
    try {
      play();
    } finally {
      this._out = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopEngine();
      this.stopHelicopterAudio();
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
    const stepMs = station.stepMs || (station.bpm ? Math.round(60000 / station.bpm / 4) : 128);

    this.radioTimer = setInterval(() => {
      if (this.muted || this.stationIndex === 0) return;
      const ctx = this._ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const now = ctx.currentTime;
      const step = this.radioStep++;
      const stepInBar = step % 16;
      const chordIdx = Math.floor(step / 16) % (station.chords?.length || 1);
      const id = station.id;

      // 1. Station-specific Bassline
      const playBass =
        id === 'wave-103' || id === 'v-rock'
          ? step % 2 === 0
          : id === 'fever-105'
            ? step % 2 === 0 || stepInBar === 11
            : id === 'emotion-983'
              ? stepInBar === 0 || stepInBar === 8
              : id === 'wildstyle'
                ? stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14
                : step % 2 === 0;

      if (playBass && station.bass?.length) {
        const bassIdx =
          id === 'fever-105' || id === 'wildstyle'
            ? Math.floor(step / 2) % station.bass.length
            : Math.floor(step / 8) % station.bass.length;
        const bassFreq = station.bass[bassIdx];
        if (bassFreq > 0) {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = station.bassWave || 'sawtooth';
          const octaveBoost = id === 'flash-fm' && step % 4 === 2 ? 2 : 1;
          osc.frequency.setValueAtTime(bassFreq * octaveBoost, now);
          if (id === 'wildstyle' && stepInBar === 10) {
            osc.frequency.exponentialRampToValueAtTime(bassFreq * 1.45, now + 0.12);
          }

          filter.type = 'lowpass';
          const cutoffStart = id === 'v-rock' ? 920 : id === 'fever-105' ? 680 : id === 'emotion-983' ? 280 : 420;
          const cutoffEnd = id === 'v-rock' ? 260 : 140;
          const bassDur = id === 'emotion-983' ? 0.52 : id === 'v-rock' ? 0.17 : 0.22;
          filter.frequency.setValueAtTime(cutoffStart, now);
          filter.frequency.exponentialRampToValueAtTime(cutoffEnd, now + bassDur);
          if (id === 'fever-105' || id === 'wildstyle') filter.Q.value = 3.2;

          gain.gain.setValueAtTime(id === 'v-rock' ? 0.056 : 0.046, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + bassDur + 0.01);
          osc.connect(filter).connect(gain).connect(ctx.destination);
          osc.start(now);
          osc.stop(now + bassDur + 0.02);
        }
      }

      // 2. Station-specific Chords / Power Chords / Sunset Pad
      if (station.chords?.length) {
        const chord = station.chords[chordIdx];
        const triggerChord =
          id === 'emotion-983'
            ? stepInBar === 0
            : id === 'fever-105'
              ? stepInBar === 2 || stepInBar === 6 || stepInBar === 11 || stepInBar === 14
              : id === 'v-rock'
                ? stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 12
                : id === 'flash-fm'
                  ? stepInBar === 0 || stepInBar === 8
                  : id === 'wildstyle'
                    ? stepInBar === 4 || stepInBar === 14
                    : stepInBar === 0;

        if (triggerChord && chord) {
          const chordDur =
            id === 'emotion-983'
              ? (stepMs * 14) / 1000
              : id === 'flash-fm'
                ? (stepMs * 6) / 1000
                : id === 'v-rock'
                  ? 0.24
                  : 0.14;
          const chordPeak = id === 'emotion-983' ? 0.017 : id === 'v-rock' ? 0.022 : 0.014;
          for (let cIdx = 0; cIdx < chord.length; cIdx++) {
            const osc = ctx.createOscillator();
            const flt = ctx.createBiquadFilter();
            const cGain = ctx.createGain();
            osc.type = id === 'emotion-983' ? 'triangle' : id === 'v-rock' ? 'sawtooth' : 'sawtooth';
            osc.frequency.setValueAtTime(chord[cIdx] * (cIdx === 1 && id === 'v-rock' ? 1.004 : 1), now);
            flt.type = id === 'fever-105' ? 'bandpass' : 'lowpass';
            flt.frequency.setValueAtTime(id === 'v-rock' ? 1700 : id === 'fever-105' ? 1450 : 980, now);
            flt.frequency.exponentialRampToValueAtTime(id === 'v-rock' ? 680 : 420, now + chordDur);
            if (id === 'emotion-983') {
              cGain.gain.setValueAtTime(0.001, now);
              cGain.gain.linearRampToValueAtTime(chordPeak, now + 0.18);
              cGain.gain.exponentialRampToValueAtTime(0.001, now + chordDur);
            } else {
              cGain.gain.setValueAtTime(chordPeak, now);
              cGain.gain.exponentialRampToValueAtTime(0.001, now + chordDur);
            }
            osc.connect(flt).connect(cGain).connect(ctx.destination);
            osc.start(now);
            osc.stop(now + chordDur + 0.02);
          }
        }
      }

      // 3. Station-specific Lead / Arpeggio Melody
      const arpFreq = station.arp?.[step % station.arp.length] || 0;
      if (arpFreq > 0 && (id !== 'emotion-983' || step % 2 === 0)) {
        const arp = ctx.createOscillator();
        const aFilter = ctx.createBiquadFilter();
        const aGain = ctx.createGain();
        arp.type = station.wave || 'triangle';
        arp.frequency.setValueAtTime(arpFreq, now);
        aFilter.type = 'lowpass';
        aFilter.frequency.setValueAtTime(
          id === 'wave-103' ? 2400 : id === 'v-rock' ? 1900 : id === 'emotion-983' ? 1300 : 1850,
          now
        );
        const arpDur = id === 'emotion-983' ? 0.28 : id === 'wildstyle' ? 0.1 : 0.13;
        const arpVol =
          station.wave === 'triangle' || station.wave === 'sine'
            ? 0.022
            : id === 'v-rock'
              ? 0.017
              : 0.014;
        aGain.gain.setValueAtTime(arpVol, now);
        aGain.gain.exponentialRampToValueAtTime(0.001, now + arpDur);
        arp.connect(aFilter).connect(aGain).connect(ctx.destination);
        arp.start(now);
        arp.stop(now + arpDur + 0.015);
      }

      // 4. Station-specific Rhythm Section (Kick, Snare/Clap, Hi-Hat / Electro Cowbell)
      if (station.kickSteps?.includes(stepInBar)) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        const is808 = id === 'wildstyle';
        kick.frequency.setValueAtTime(is808 ? 135 : id === 'v-rock' ? 128 : 115, now);
        kick.frequency.exponentialRampToValueAtTime(is808 ? 34 : 38, now + (is808 ? 0.18 : 0.11));
        kGain.gain.setValueAtTime(is808 ? 0.095 : 0.075, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + (is808 ? 0.2 : 0.12));
        kick.connect(kGain).connect(ctx.destination);
        kick.start(now);
        kick.stop(now + (is808 ? 0.21 : 0.13));
      }

      if (station.snareSteps?.includes(stepInBar)) {
        const sn = ctx.createBufferSource();
        sn.buffer = this._getRadioNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(id === 'wave-103' ? 1950 : id === 'v-rock' ? 1450 : 1650, now);
        bp.Q.value = 0.9;
        const sGain = ctx.createGain();
        const sDur = id === 'emotion-983' ? 0.11 : 0.085;
        sGain.gain.setValueAtTime(id === 'emotion-983' ? 0.032 : 0.046, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + sDur);
        sn.connect(bp).connect(sGain).connect(ctx.destination);
        sn.start(now);
        sn.stop(now + sDur + 0.01);
      }

      if (station.hatSteps?.includes(stepInBar)) {
        const hat = ctx.createBufferSource();
        hat.buffer = this._getRadioNoiseBuffer(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(6800, now);
        const hGain = ctx.createGain();
        const openHat = id === 'fever-105' && stepInBar % 4 === 2;
        const hDur = openHat ? 0.065 : 0.026;
        hGain.gain.setValueAtTime(openHat ? 0.022 : 0.014, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + hDur);
        hat.connect(hp).connect(hGain).connect(ctx.destination);
        hat.start(now);
        hat.stop(now + hDur + 0.01);
      }

      // Classic Circuit Breaks 808 electro cowbell accent
      if (id === 'wildstyle' && (stepInBar === 2 || stepInBar === 7 || stepInBar === 11)) {
        const cb = ctx.createOscillator();
        const cbGain = ctx.createGain();
        cb.type = 'square';
        cb.frequency.setValueAtTime(stepInBar === 7 ? 800 : 540, now);
        cbGain.gain.setValueAtTime(0.015, now);
        cbGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        cb.connect(cbGain).connect(ctx.destination);
        cb.start(now);
        cb.stop(now + 0.075);
      }
    }, stepMs);
  }

  _stopRadioLoop() {
    if (this.radioTimer) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
  }

  // Lorries and buses boom, bikes and scooters beep
  playHorn(profile = 'sedan') {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitch = profile === 'heavy' ? 0.55 : profile === 'bike' ? 1.6 : profile === 'boat' ? 0.45 : 1;
    for (const freq of [349.23 * pitch, 440.0 * pitch]) {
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
    if (weaponId === 'sniper') {
      this.playSniperShot();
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
      osc.connect(gain).connect(this._out || ctx.destination);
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
    noise.connect(filter).connect(nGain).connect(this._out || ctx.destination);
    noise.start(now);

    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(isSmg ? 220 : 165, now);
    punch.frequency.exponentialRampToValueAtTime(42, now + 0.07);
    pGain.gain.setValueAtTime(isSmg ? 0.14 : 0.22, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    punch.connect(pGain).connect(this._out || ctx.destination);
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
    noise.connect(lp).connect(nGain).connect(this._out || ctx.destination);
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
    crack.connect(hp).connect(cGain).connect(this._out || ctx.destination);
    crack.start(now);

    // Layer 3: Deep chest-thumping low-end punch
    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(155, now);
    punch.frequency.exponentialRampToValueAtTime(32, now + 0.16);
    pGain.gain.setValueAtTime(0.38, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    punch.connect(pGain).connect(this._out || ctx.destination);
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
      rackNoise.connect(bp).connect(rGain).connect(this._out || ctx.destination);
      rackNoise.start(t);

      const click = ctx.createOscillator();
      const clGain = ctx.createGain();
      click.type = 'square';
      click.frequency.setValueAtTime(idx === 0 ? 640 : 880, t);
      click.frequency.exponentialRampToValueAtTime(idx === 0 ? 280 : 410, t + 0.032);
      clGain.gain.setValueAtTime(0.07, t);
      clGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      click.connect(clGain).connect(this._out || ctx.destination);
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
    thump.connect(tGain).connect(this._out || ctx.destination);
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
    noise.connect(bp).connect(nGain).connect(this._out || ctx.destination);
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
    motor.connect(mFilter).connect(mGain).connect(this._out || ctx.destination);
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
    osc.connect(gain).connect(this._out || ctx.destination);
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
    noise.connect(lp).connect(nGain).connect(this._out || ctx.destination);
    noise.start(now);

    // Deep sub-bass rumbling boom
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.72);
    sGain.gain.setValueAtTime(0.42, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    sub.connect(sGain).connect(this._out || ctx.destination);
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
    rumble.connect(rFilter).connect(rGain).connect(this._out || ctx.destination);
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
    // Iconic 1986 Solmar synth 4-note celebratory arpeggio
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

  playReload() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [[0, 420], [0.14, 620]].forEach(([at, freq]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + at);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + at + 0.035);
      gain.gain.setValueAtTime(0.07, now + at);
      gain.gain.exponentialRampToValueAtTime(0.001, now + at + 0.04);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + at);
      osc.stop(now + at + 0.045);
    });
  }

  playPackagePickup() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659.25, 987.77].forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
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

  playBailoutRoll() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Layer 1: High-speed dive-out air whoosh
    const whooshDur = 0.28;
    const wBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * whooshDur), ctx.sampleRate);
    const wData = wBuf.getChannelData(0);
    for (let i = 0; i < wData.length; i++) {
      const tNorm = i / wData.length;
      wData[i] = (Math.random() * 2 - 1) * Math.sin(tNorm * Math.PI);
    }
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = wBuf;
    const wBp = ctx.createBiquadFilter();
    wBp.type = 'bandpass';
    wBp.frequency.setValueAtTime(1480, now);
    wBp.frequency.exponentialRampToValueAtTime(340, now + whooshDur);
    wBp.Q.value = 1.4;
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.24, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + whooshDur);
    whoosh.connect(wBp).connect(wGain).connect(ctx.destination);
    whoosh.start(now);

    // Layer 2: Crisp tumbling asphalt slide & gravel scrape
    const slideDur = 0.62;
    const sBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * slideDur), ctx.sampleRate);
    const sData = sBuf.getChannelData(0);
    for (let i = 0; i < sData.length; i++) {
      const tNorm = i / sData.length;
      const rollPulse = 0.55 + 0.45 * Math.abs(Math.sin(tNorm * Math.PI * 3.2));
      const env = Math.min(1, tNorm * 10) * Math.exp(-tNorm * 2.1) * rollPulse;
      sData[i] = (Math.random() * 2 - 1) * env;
    }
    const slide = ctx.createBufferSource();
    slide.buffer = sBuf;
    const sBp = ctx.createBiquadFilter();
    sBp.type = 'bandpass';
    sBp.frequency.setValueAtTime(1950, now + 0.05);
    sBp.frequency.exponentialRampToValueAtTime(620, now + 0.05 + slideDur);
    sBp.Q.value = 0.9;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.22, now + 0.05);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05 + slideDur);
    slide.connect(sBp).connect(sGain).connect(ctx.destination);
    slide.start(now + 0.05);

    // Layer 3: Three staggered shoulder/asphalt tumble thuds
    [
      { offset: 0.06, startFreq: 175, endFreq: 48, gain: 0.24 },
      { offset: 0.23, startFreq: 145, endFreq: 44, gain: 0.17 },
      { offset: 0.41, startFreq: 118, endFreq: 40, gain: 0.11 },
    ].forEach((hit) => {
      const t = now + hit.offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hit.startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(hit.endFreq, t + 0.11);
      g.gain.setValueAtTime(hit.gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  playWasted() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Layer 1: Iconic arcade slow-mo deep sub-bass drop (110Hz -> 32Hz over 1.1s)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 1.1);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.36, now + 0.04);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 1.28);

    // Subtle slow-mo impact thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(84, now);
    thump.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    thumpGain.gain.setValueAtTime(0.22, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    thump.connect(thumpGain).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.34);

    // Layer 2: Moody minor sawtooth chord swell with sweeping lowpass (1.6s)
    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(1450, now);
    chordFilter.frequency.exponentialRampToValueAtTime(210, now + 1.6);
    chordFilter.Q.value = 1.8;

    const chordMaster = ctx.createGain();
    chordMaster.gain.setValueAtTime(0.001, now);
    chordMaster.gain.linearRampToValueAtTime(0.16, now + 0.28);
    chordMaster.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
    chordFilter.connect(chordMaster).connect(ctx.destination);

    // Dark 1986 noir Am7 voicing (A2, C3, E3, G3) with gentle analog detune
    const notes = [110.0, 130.81, 164.81, 196.0];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const detuneRatio = idx % 2 === 0 ? 0.996 : 1.005;
      osc.frequency.setValueAtTime(freq * detuneRatio, now);
      osc.frequency.linearRampToValueAtTime(freq * detuneRatio * 0.985, now + 1.6);
      osc.connect(chordFilter);
      osc.start(now);
      osc.stop(now + 1.64);
    });

    // Layer 3: Filtered slow-mo time-warp air sweep
    const sweepDur = 0.78;
    const bufSize = Math.floor(ctx.sampleRate * sweepDur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const tNorm = i / bufSize;
      data[i] = (Math.random() * 2 - 1) * Math.sin(tNorm * Math.PI) * 0.85;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + sweepDur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + sweepDur);
    noise.connect(lp).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  playBusted() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Layer 1: Classic SPD twin-tone siren blip (920Hz / 640Hz)
    [
      { offset: 0, freq: 920, dur: 0.145 },
      { offset: 0.155, freq: 640, dur: 0.165 },
    ].forEach((blip) => {
      const t = now + blip.offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(blip.freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + blip.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + blip.dur + 0.015);
    });

    // Layer 2: Short filtered SPD police radio static squelch burst
    const staticStart = now + 0.09;
    const staticDur = 0.18;
    const bufSize = Math.floor(ctx.sampleRate * staticDur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.min(1, i / (bufSize * 0.12)) * Math.exp(-i / (bufSize * 0.52));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const radioNoise = ctx.createBufferSource();
    radioNoise.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, staticStart);
    bp.Q.value = 2.4;
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.12, staticStart);
    rGain.gain.exponentialRampToValueAtTime(0.001, staticStart + staticDur);
    radioNoise.connect(bp).connect(rGain).connect(ctx.destination);
    radioNoise.start(staticStart);

    // Layer 3: Low dramatic brass/saw sting (0.9s)
    const stingStart = now + 0.22;
    const stingDur = 0.9;
    const brassFilter = ctx.createBiquadFilter();
    brassFilter.type = 'lowpass';
    brassFilter.frequency.setValueAtTime(1850, stingStart);
    brassFilter.frequency.exponentialRampToValueAtTime(250, stingStart + stingDur);
    brassFilter.Q.value = 2.1;

    const brassMaster = ctx.createGain();
    brassMaster.gain.setValueAtTime(0.001, stingStart);
    brassMaster.gain.linearRampToValueAtTime(0.19, stingStart + 0.03);
    brassMaster.gain.exponentialRampToValueAtTime(0.001, stingStart + stingDur);
    brassFilter.connect(brassMaster).connect(ctx.destination);

    // Tense D minor brass hit (D2, F2, A2, D3)
    [73.42, 87.31, 110.0, 146.83].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * (idx % 2 === 0 ? 0.997 : 1.004), stingStart);
      osc.connect(brassFilter);
      osc.start(stingStart);
      osc.stop(stingStart + stingDur + 0.03);
    });
  }

  playMissionPassed() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Layer 1: Iconic triumphant 1986 Solmar synthwave 6-note arpeggio fanfare (C4-E4-G4-B4-C5-E5)
    const arpNotes = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25];
    arpNotes.forEach((freq, idx) => {
      const t = now + idx * 0.105;
      const isFinal = idx === arpNotes.length - 1;
      const dur = isFinal ? 0.95 : 0.34;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.004, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isFinal ? 3800 : 3200, t);
      filter.frequency.exponentialRampToValueAtTime(1050, t + dur);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(isFinal ? 0.12 : 0.095, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(ctx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.025);
      osc2.stop(t + dur + 0.025);
    });

    // Layer 2: Warm 1986 Solmar Cmaj7 synthwave pad chord over 1.5s
    const padStart = now + 0.05;
    const padDur = 1.5;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(1350, padStart);
    padFilter.frequency.exponentialRampToValueAtTime(520, padStart + padDur);
    padFilter.Q.value = 0.9;

    const padMaster = ctx.createGain();
    padMaster.gain.setValueAtTime(0.001, padStart);
    padMaster.gain.linearRampToValueAtTime(0.11, padStart + 0.24);
    padMaster.gain.exponentialRampToValueAtTime(0.001, padStart + padDur);
    padFilter.connect(padMaster).connect(ctx.destination);

    [130.81, 261.63, 329.63, 392.0, 493.88].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * (idx % 2 === 0 ? 0.998 : 1.003), padStart);
      osc.connect(padFilter);
      osc.start(padStart);
      osc.stop(padStart + padDur + 0.03);
    });
  }

  updateEngine(active, speedNorm = 0, nitro = false, soundProfile = 'sedan', load = 1) {
    if (!active || this.muted) {
      this.stopEngine();
      return;
    }
    const ctx = this._ensureContext();
    if (!ctx) return;

    if (!this._engineNodes) {
      const mainOsc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const mainGain = ctx.createGain();
      const subGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const chopGain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      const masterGain = ctx.createGain();

      mainOsc.type = 'triangle';
      subOsc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.1;

      mainGain.gain.value = 0.75;
      subGain.gain.value = 0.35;
      chopGain.gain.value = 0.85;
      lfo.type = 'sine';
      lfo.frequency.value = 8;
      lfoDepth.gain.value = 0.0;
      masterGain.gain.value = 0.042;

      mainOsc.connect(mainGain).connect(filter);
      subOsc.connect(subGain).connect(filter);
      filter.connect(chopGain).connect(masterGain).connect(ctx.destination);
      lfo.connect(lfoDepth).connect(chopGain.gain);

      mainOsc.start();
      subOsc.start();
      lfo.start();

      this._engineNodes = { mainOsc, subOsc, mainGain, subGain, filter, chopGain, lfo, lfoDepth, masterGain };
      this._engineProfile = null;
      this.engineOsc = mainOsc;
      this.engineGain = masterGain;
    }

    const rawSpd = Number(speedNorm) || 0;
    // Accept both normalized 0..1 and raw m/s speeds cleanly for full backward compatibility
    const road = rawSpd > 1.2 ? Math.min(1, Math.max(0, rawSpd / 45)) : Math.min(1, Math.max(0, rawSpd));
    const boost = Boolean(nitro);
    const profile = String(soundProfile || 'sedan').toLowerCase();
    // Land engines rev through gears; boats, rotors and propellers simply wind up with speed
    const s = ['boat', 'heli', 'prop'].includes(profile) ? road : gearRevs(road);
    const nodes = this._engineNodes;
    const now = ctx.currentTime;

    let mainType = 'triangle';
    let subType = 'sawtooth';
    let freq = 55 + s * 110;
    let subFreq = freq * 1.005;
    let subLvl = 0.35;
    let cutoff = 320 + s * 780;
    let q = 1.0;
    let lfoHz = 8;
    let lfoAmt = 0.0;
    let chopBase = 0.92;
    let vol = 0.04 + s * 0.032;

    switch (profile) {
      case 'supercar':
        // High-revving exotic flat-12 scream (78Hz -> 290Hz, sharp harmonic filter)
        mainType = 'sawtooth';
        subType = 'sawtooth';
        freq = 78 + s * (290 - 78) + (boost ? 34 : 0);
        subFreq = freq * 1.5;
        subLvl = 0.38;
        cutoff = 740 + s * 2250 + (boost ? 650 : 0);
        q = 2.2;
        vol = 0.042 + s * 0.036 + (boost ? 0.012 : 0);
        break;
      case 'muscle':
        // Deep throaty V8 rumble (44Hz -> 145Hz with sub-bass warmth & cam lope)
        mainType = 'sawtooth';
        subType = 'square';
        freq = 44 + s * (145 - 44) + (boost ? 18 : 0);
        subFreq = freq * 0.5;
        subLvl = 0.48;
        cutoff = 260 + s * 640 + (boost ? 220 : 0);
        q = 1.6;
        lfoHz = 14 + s * 18;
        lfoAmt = 0.1 * (1 - s * 0.45);
        chopBase = 0.88;
        vol = 0.048 + s * 0.038 + (boost ? 0.012 : 0);
        break;
      case 'bike':
        // Crisp zippy high-RPM streetbike whine (110Hz -> 380Hz)
        mainType = 'sawtooth';
        subType = 'triangle';
        freq = 110 + s * (380 - 110) + (boost ? 42 : 0);
        subFreq = freq * 2.0;
        subLvl = 0.32;
        cutoff = 660 + s * 1980 + (boost ? 500 : 0);
        q = 1.8;
        vol = 0.036 + s * 0.032 + (boost ? 0.01 : 0);
        break;
      case 'heavy':
        // Deep rumbling diesel / armored tank engine (36Hz -> 98Hz lowpass rumble)
        mainType = 'sawtooth';
        subType = 'square';
        freq = 36 + s * (98 - 36) + (boost ? 12 : 0);
        subFreq = freq * 0.5;
        subLvl = 0.56;
        cutoff = 170 + s * 280 + (boost ? 100 : 0);
        q = 1.4;
        lfoHz = 9 + s * 14;
        lfoAmt = 0.14;
        chopBase = 0.86;
        vol = 0.052 + s * 0.036 + (boost ? 0.012 : 0);
        break;
      case 'boat':
        // Burbling wet outboard marine motor (62Hz -> 195Hz with gentle chop modulation)
        mainType = 'sawtooth';
        subType = 'triangle';
        freq = 62 + s * (195 - 62) + (boost ? 22 : 0);
        subFreq = freq * 0.75;
        subLvl = 0.42;
        cutoff = 310 + s * 680 + (boost ? 220 : 0);
        q = 2.0;
        lfoHz = 6.5 + s * 9.5;
        lfoAmt = 0.24;
        chopBase = 0.76;
        vol = 0.044 + s * 0.034 + (boost ? 0.012 : 0);
        break;
      case 'heli':
        // Rhythmic low-frequency turbine + pulsing rotor whump-whump scaling with throttle
        mainType = 'triangle';
        subType = 'sawtooth';
        freq = 95 + s * (185 - 95) + (boost ? 24 : 0);
        subFreq = 46 + s * 36;
        subLvl = 0.62;
        cutoff = 260 + s * 460 + (boost ? 160 : 0);
        q = 2.4;
        lfoHz = 7.5 + s * 10.5 + (boost ? 2.5 : 0);
        lfoAmt = 0.36;
        chopBase = 0.64;
        vol = 0.048 + s * 0.038 + (boost ? 0.012 : 0);
        break;
      case 'prop':
        // Buzzing twin-blade prop aircraft drone (68Hz -> 185Hz with prop beat pulse)
        mainType = 'sawtooth';
        subType = 'triangle';
        freq = 68 + s * (185 - 68) + (boost ? 22 : 0);
        subFreq = freq * 1.5;
        subLvl = 0.36;
        cutoff = 360 + s * 840 + (boost ? 250 : 0);
        q = 1.5;
        lfoHz = 11 + s * 15 + (boost ? 3.5 : 0);
        lfoAmt = 0.26;
        chopBase = 0.74;
        vol = 0.042 + s * 0.034 + (boost ? 0.012 : 0);
        break;
      case 'sedan':
      default:
        // Smooth classic 80s V6 purr (55Hz -> 165Hz)
        mainType = 'triangle';
        subType = 'sawtooth';
        freq = 55 + s * (165 - 55) + (boost ? 20 : 0);
        subFreq = freq * 1.005;
        subLvl = 0.35;
        cutoff = 320 + s * 780 + (boost ? 240 : 0);
        q = 1.0;
        vol = 0.04 + s * 0.032 + (boost ? 0.01 : 0);
        break;
    }

    if (this._engineProfile !== profile) {
      nodes.mainOsc.type = mainType;
      nodes.subOsc.type = subType;
      this._engineProfile = profile;
    }

    nodes.mainOsc.frequency.setTargetAtTime(freq, now, 0.055);
    nodes.subOsc.frequency.setTargetAtTime(subFreq, now, 0.055);
    nodes.subGain.gain.setTargetAtTime(subLvl, now, 0.07);
    // Off the throttle the same revs sound duller and quieter, so the foot on the pedal can be heard
    nodes.filter.frequency.setTargetAtTime(cutoff * (0.65 + 0.35 * load), now, 0.06);
    nodes.filter.Q.setTargetAtTime(q, now, 0.08);
    nodes.lfo.frequency.setTargetAtTime(lfoHz, now, 0.06);
    nodes.lfoDepth.gain.setTargetAtTime(lfoAmt, now, 0.07);
    nodes.chopGain.gain.setTargetAtTime(chopBase, now, 0.07);
    nodes.masterGain.gain.setTargetAtTime(vol * (0.75 + 0.25 * load), now, 0.075);
  }

  stopEngine() {
    if (this._engineNodes) {
      try {
        this._engineNodes.mainOsc.stop();
        this._engineNodes.subOsc.stop();
        this._engineNodes.lfo.stop();
        this._engineNodes.masterGain.disconnect();
      } catch {
        // ignore
      }
      this._engineNodes = null;
      this._engineProfile = null;
    }
    this.engineOsc = null;
    this.engineGain = null;
  }

  playThunder() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 2.1;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, 1.45) * (0.65 + 0.35 * Math.sin(t * 28));
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(165, now);
    filter.frequency.exponentialRampToValueAtTime(34, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playComboChime(combo = 2) {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const step = Math.min(10, Math.max(2, Number(combo) || 2));
    const base = 440 * Math.pow(1.06, step - 2);
    [base, base * 1.25, base * 1.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.085, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  playTireScreech() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Pieces overlap and cross-fade, so a long slide is one screech and not a stutter
    if (this._lastScreechAt && now - this._lastScreechAt < 0.24) return;
    this._lastScreechAt = now;
    const dur = 0.34;
    if (!this._screechNoise || this._screechNoise.sampleRate !== ctx.sampleRate) {
      this._screechNoise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const ch = this._screechNoise.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this._screechNoise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650 + Math.random() * 260, now);
    bp.Q.value = 6.5;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.09);
    gain.gain.setValueAtTime(0.04, now + 0.23);
    gain.gain.linearRampToValueAtTime(0.001, now + dur);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playPayphoneRing() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.24].forEach((offset) => {
      [440, 480].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.055, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.2);
      });
    });
  }

  playSplash() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.34;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.3);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(lp).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playHeadshot() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1380, 2080].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.045 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.16);
    });
  }

  playHeal() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  updateHelicopterAudio(active, rotorSpin = 0, liftLoad = 0, speed = 0) {
    if (!active || this.muted || rotorSpin < 0.05) {
      this.stopHelicopterAudio();
      return;
    }
    const ctx = this._ensureContext();
    if (!ctx) return;

    if (!this._heliNodes) {
      // Synthesized 1986 Heron Chopper: filtered noise chopped by an LFO ("THWOP-THWOP") + subtle turbine hum
      const dur = 1.5;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      lp.Q.value = 2.4;

      const chopGain = ctx.createGain();
      chopGain.gain.value = 0.06;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 11;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.05;
      lfo.connect(lfoDepth).connect(chopGain.gain);

      const turbine = ctx.createOscillator();
      turbine.type = 'triangle';
      turbine.frequency.value = 290;
      const turbGain = ctx.createGain();
      turbGain.gain.value = 0.014;

      const master = ctx.createGain();
      master.gain.value = 0.001;

      noise.connect(lp).connect(chopGain).connect(master);
      turbine.connect(turbGain).connect(master);
      master.connect(ctx.destination);

      noise.start();
      lfo.start();
      turbine.start();
      this._heliNodes = { noise, lp, chopGain, lfo, lfoDepth, turbine, turbGain, master };
    }

    const now = ctx.currentTime;
    const spin = Math.max(0.1, Math.min(1, rotorSpin));
    const load = Math.max(0, Math.min(1, liftLoad));
    const spdNorm = Math.min(1, Math.abs(speed) / 46);
    const bladeHz = 5.5 + spin * 10.5 + load * 2.8 + spdNorm * 2.2;
    this._heliNodes.lfo.frequency.setTargetAtTime(bladeHz, now, 0.08);
    this._heliNodes.lp.frequency.setTargetAtTime(140 + spin * 160 + load * 120, now, 0.08);
    this._heliNodes.turbine.frequency.setTargetAtTime(220 + spin * 165 + load * 55, now, 0.09);
    this._heliNodes.master.gain.setTargetAtTime(0.35 + spin * 0.55 + load * 0.25, now, 0.08);
  }

  stopHelicopterAudio() {
    if (!this._heliNodes) return;
    try {
      this._heliNodes.noise.stop();
      this._heliNodes.lfo.stop();
      this._heliNodes.turbine.stop();
      this._heliNodes.master.disconnect();
    } catch {
      // ignore already-stopped audio nodes
    }
    this._heliNodes = null;
  }

  playParachuteDeploy() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.45;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(160, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playSniperShot() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // High-powered PSG-1 crack + deep supersonic bass boom
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    oGain.gain.setValueAtTime(0.22, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(oGain).connect(this._out || ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);

    const dur = 0.22;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1650, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(hp).connect(nGain).connect(this._out || ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playPoliceDispatch() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Retro 1986 SPD VHF radio squelch burst + dispatch roger beep
    const dur = 0.14;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * 0.45;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2100;
    bp.Q.value = 3.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.06, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp).connect(ng).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.01);

    const beep = ctx.createOscillator();
    const bg = ctx.createGain();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(1180, now + 0.09);
    beep.frequency.setValueAtTime(880, now + 0.15);
    bg.gain.setValueAtTime(0.055, now + 0.09);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    beep.connect(bg).connect(ctx.destination);
    beep.start(now + 0.09);
    beep.stop(now + 0.26);
  }

  getCurrentStation() {
    return RADIO_STATIONS[this.stationIndex] || RADIO_STATIONS[0];
  }

  playTireBlowout() {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Punchy rubber tire blowout pop + metallic rim hiss
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(165, now);
    pop.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    popGain.gain.setValueAtTime(0.28, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    pop.connect(popGain).connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.19);

    const dur = 0.34;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.42));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.2, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(hp).connect(ng).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playCasinoSpin() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Subtle mechanical reel whir bed
    const whirDur = 0.42;
    const len = Math.floor(ctx.sampleRate * whirDur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const tNorm = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(Math.min(1, tNorm * 5) * (Math.PI / 2)) * Math.exp(-tNorm * 1.4);
    }
    const whir = ctx.createBufferSource();
    whir.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    bp.frequency.exponentialRampToValueAtTime(480, now + whirDur);
    bp.Q.value = 1.8;
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.06, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + whirDur);
    whir.connect(bp).connect(wGain).connect(ctx.destination);
    whir.start(now);
    whir.stop(now + whirDur + 0.01);

    // Crisp decelerating retro mechanical reel clicking ticks
    const tickOffsets = [0, 0.045, 0.095, 0.15, 0.21, 0.28, 0.36];
    tickOffsets.forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = idx % 2 === 0 ? 960 : 1140;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.022);
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.026);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.03);
    });
  }

  playCasinoWin(big = false) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const isBig = Boolean(big);

    // Joyous 1986 Solmar synth arpeggio (extra fanfare notes + chord swell when big === true)
    const notes = isBig
      ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.068;
      const isLast = idx === notes.length - 1;
      const dur = isLast ? (isBig ? 0.62 : 0.38) : 0.2;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.004, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isBig ? 3800 : 3100, t);
      filter.frequency.exponentialRampToValueAtTime(1100, t + dur);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(isBig ? 0.11 : 0.09, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(ctx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.02);
      osc2.stop(t + dur + 0.02);
    });

    if (isBig) {
      const chordStart = now + 0.34;
      [523.25, 659.25, 783.99].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, chordStart);
        gain.gain.setValueAtTime(0.001, chordStart);
        gain.gain.linearRampToValueAtTime(0.065, chordStart + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, chordStart + 0.65);
        osc.connect(gain).connect(ctx.destination);
        osc.start(chordStart);
        osc.stop(chordStart + 0.68);
      });
    }

    // Metallic casino coin cascade
    const coinCount = isBig ? 12 : 6;
    for (let i = 0; i < coinCount; i++) {
      const t = now + 0.16 + i * 0.055;
      const baseCoin = 2250 + (i % 4) * 280;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseCoin, t);
      osc.frequency.setValueAtTime(baseCoin * 1.25, t + 0.022);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(isBig ? 0.07 : 0.055, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  playCardDeal() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp short filtered noise card-flick swoosh
    const dur = 0.068;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const tNorm = i / len;
      const env = Math.min(1, tNorm * 6) * Math.exp(-tNorm * 3.8);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, now);
    bp.frequency.exponentialRampToValueAtTime(1050, now + dur);
    bp.Q.value = 2.0;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp).connect(nGain).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.01);

    // Subtle crisp paper snap
    const snap = ctx.createOscillator();
    const sGain = ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(1750, now);
    snap.frequency.exponentialRampToValueAtTime(580, now + 0.018);
    sGain.gain.setValueAtTime(0.055, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    snap.connect(sGain).connect(ctx.destination);
    snap.start(now);
    snap.stop(now + 0.024);
  }

  playStallAlarm() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Urgent twin-tone cockpit stall / overheat warning beep (880Hz -> 660Hz)
    [
      { offset: 0, freq: 880, dur: 0.11 },
      { offset: 0.125, freq: 660, dur: 0.13 },
    ].forEach((tone) => {
      const t = now + tone.offset;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(tone.freq, t);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.008);
      gain.gain.setValueAtTime(0.09, t + tone.dur - 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + tone.dur);

      osc.connect(lp).connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + tone.dur + 0.015);
    });
  }

  playExhaustPop() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy low-mid turbo backfire thump
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sawtooth';
    pop.frequency.setValueAtTime(195, now);
    pop.frequency.exponentialRampToValueAtTime(44, now + 0.095);
    popGain.gain.setValueAtTime(0.2, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
    pop.connect(popGain).connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.115);

    // Double turbo overrun crackle noise bursts
    [
      { offset: 0, dur: 0.075, freqStart: 1380, gain: 0.24 },
      { offset: 0.055, dur: 0.055, freqStart: 1120, gain: 0.15 },
    ].forEach((burst) => {
      const t = now + burst.offset;
      const len = Math.floor(ctx.sampleRate * burst.dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.26));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(burst.freqStart, t);
      bp.frequency.exponentialRampToValueAtTime(320, t + burst.dur);
      bp.Q.value = 1.3;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(burst.gain, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + burst.dur);
      src.connect(bp).connect(ng).connect(ctx.destination);
      src.start(t);
      src.stop(t + burst.dur + 0.01);
    });
  }

  playTowWinch() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Layer 1: Rhythmic mechanical cable winch ratchet clicks
    [0, 0.105, 0.21, 0.315].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx % 2 === 0 ? 580 : 640, t);
      osc.frequency.exponentialRampToValueAtTime(210, t + 0.03);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.034);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.038);
    });

    // Layer 2: Electric winch motor cable tension whine
    const motor = ctx.createOscillator();
    const mFilter = ctx.createBiquadFilter();
    const mGain = ctx.createGain();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(210, now);
    motor.frequency.linearRampToValueAtTime(295, now + 0.42);
    mFilter.type = 'lowpass';
    mFilter.frequency.setValueAtTime(720, now);
    mGain.gain.setValueAtTime(0.001, now);
    mGain.gain.linearRampToValueAtTime(0.04, now + 0.04);
    mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    motor.connect(mFilter).connect(mGain).connect(ctx.destination);
    motor.start(now);
    motor.stop(now + 0.44);

    // Layer 3: Water splash pull swoosh
    const splashDur = 0.42;
    const len = Math.floor(ctx.sampleRate * splashDur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const tNorm = i / len;
      const env = Math.sin(tNorm * Math.PI) * (0.65 + 0.35 * Math.sin(tNorm * Math.PI * 4));
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const splash = ctx.createBufferSource();
    splash.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(860, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + splashDur);
    bp.Q.value = 1.1;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.11, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + splashDur);
    splash.connect(bp).connect(sGain).connect(ctx.destination);
    splash.start(now);
    splash.stop(now + splashDur + 0.01);
  }

  playPoleSnap() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Crisp metallic bolt/pole shear snap
    const snapDur = 0.11;
    const snapLen = Math.floor(ctx.sampleRate * snapDur);
    const snapBuf = ctx.createBuffer(1, snapLen, ctx.sampleRate);
    const snapData = snapBuf.getChannelData(0);
    for (let i = 0; i < snapLen; i++) {
      snapData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (snapLen * 0.22));
    }
    const snap = ctx.createBufferSource();
    snap.buffer = snapBuf;
    const snapBp = ctx.createBiquadFilter();
    snapBp.type = 'bandpass';
    snapBp.frequency.setValueAtTime(2400, now);
    snapBp.frequency.exponentialRampToValueAtTime(860, now + snapDur);
    snapBp.Q.value = 2.6;
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.28, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + snapDur);
    snap.connect(snapBp).connect(snapGain).connect(ctx.destination);
    snap.start(now);

    // 2. Hollow aluminum street-lamp pipe clang (inharmonic metallic ring)
    [
      { freqStart: 690, freqEnd: 590, type: 'triangle', gain: 0.14, dur: 0.34 },
      { freqStart: 1180, freqEnd: 1090, type: 'sine', gain: 0.085, dur: 0.28 },
    ].forEach((partial) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = partial.type;
      osc.frequency.setValueAtTime(partial.freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(partial.freqEnd, now + partial.dur);
      g.gain.setValueAtTime(partial.gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + partial.dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + partial.dur + 0.015);
    });

    // 3. Electric lamp wire spark crackle bursts
    [0.028, 0.088].forEach((offset, idx) => {
      const t = now + offset;
      const spDur = 0.055;
      const spLen = Math.floor(ctx.sampleRate * spDur);
      const spBuf = ctx.createBuffer(1, spLen, ctx.sampleRate);
      const spCh = spBuf.getChannelData(0);
      for (let i = 0; i < spLen; i++) {
        spCh[i] = (Math.random() * 2 - 1) * Math.exp(-i / (spLen * 0.28));
      }
      const sp = ctx.createBufferSource();
      sp.buffer = spBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3600, t);
      const spGain = ctx.createGain();
      spGain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.11, t);
      spGain.gain.exponentialRampToValueAtTime(0.001, t + spDur);
      sp.connect(hp).connect(spGain).connect(ctx.destination);
      sp.start(t);
    });
  }

  playHeavyCrash(intensity = 0.7) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const lvl = Math.max(0.2, Math.min(1.0, Number(intensity) || 0.7));

    // 1. Punchy low-end chassis thump
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(118, now);
    thud.frequency.exponentialRampToValueAtTime(26, now + 0.26);
    tGain.gain.setValueAtTime(0.32 * lvl, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thud.connect(tGain).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.3);

    // 2. Heavy sheet-metal crunch noise burst
    const dur = 0.28 + lvl * 0.12;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.34));
    }
    const crunch = ctx.createBufferSource();
    crunch.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    bp.frequency.exponentialRampToValueAtTime(185, now + dur);
    bp.Q.value = 1.25;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.3 * lvl, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    crunch.connect(bp).connect(nGain).connect(ctx.destination);
    crunch.start(now);

    // 3. Crumpling frame clang
    const groan = ctx.createOscillator();
    const gGain = ctx.createGain();
    groan.type = 'sawtooth';
    groan.frequency.setValueAtTime(340, now);
    groan.frequency.exponentialRampToValueAtTime(84, now + 0.18);
    gGain.gain.setValueAtTime(0.11 * lvl, now);
    gGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    groan.connect(gGain).connect(ctx.destination);
    groan.start(now);
    groan.stop(now + 0.21);

    // 4. Crisp shattered glass tinkle accent
    const gDur = 0.16;
    const gLen = Math.floor(ctx.sampleRate * gDur);
    const gBuf = ctx.createBuffer(1, gLen, ctx.sampleRate);
    const gCh = gBuf.getChannelData(0);
    for (let i = 0; i < gLen; i++) {
      gCh[i] = (Math.random() * 2 - 1) * Math.exp(-i / (gLen * 0.26));
    }
    const glass = ctx.createBufferSource();
    glass.buffer = gBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3400, now + 0.02);
    const glGain = ctx.createGain();
    glGain.gain.setValueAtTime(0.14 * lvl, now + 0.02);
    glGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02 + gDur);
    glass.connect(hp).connect(glGain).connect(ctx.destination);
    glass.start(now + 0.02);

    [2850, 3720].forEach((freq, idx) => {
      const t = now + 0.025 + idx * 0.038;
      const osc = ctx.createOscillator();
      const chGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      chGain.gain.setValueAtTime(0.045 * lvl, t);
      chGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(chGain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.095);
    });
  }

  playFuelPump() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Mechanical nozzle latch click
    const click = ctx.createOscillator();
    const cGain = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1320, now);
    click.frequency.exponentialRampToValueAtTime(420, now + 0.028);
    cGain.gain.setValueAtTime(0.11, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    click.connect(cGain).connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.036);

    // 2. Brief pressurized fuel flow hiss
    const fillDur = 0.22;
    const len = Math.floor(ctx.sampleRate * fillDur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const tNorm = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(tNorm * Math.PI);
    }
    const flow = ctx.createBufferSource();
    flow.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(640, now + 0.025);
    bp.frequency.exponentialRampToValueAtTime(1520, now + 0.025 + fillDur);
    bp.Q.value = 1.6;
    const fGain = ctx.createGain();
    fGain.gain.setValueAtTime(0.085, now + 0.025);
    fGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025 + fillDur);
    flow.connect(bp).connect(fGain).connect(ctx.destination);
    flow.start(now + 0.025);

    // 3. Pleasant 2-note gas station chime
    [659.25, 987.77].forEach((freq, idx) => {
      const t = now + 0.08 + idx * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  playBodyThud() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Subtle grounded body-to-pavement thump
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(96, now);
    thud.frequency.exponentialRampToValueAtTime(30, now + 0.13);
    tGain.gain.setValueAtTime(0.14, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
    thud.connect(tGain).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.16);

    // Muted cloth/pavement scuff
    const dur = 0.085;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const scuff = ctx.createBufferSource();
    scuff.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(380, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + dur);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.07, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    scuff.connect(lp).connect(sGain).connect(ctx.destination);
    scuff.start(now);
  }

  playPanting(heavy = true) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Breath Puff 1: Sharp yet soft airy exhale (bandpass 520Hz -> 320Hz)
    const exhaleDur = heavy ? 0.24 : 0.2;
    const exhaleLen = Math.floor(ctx.sampleRate * exhaleDur);
    const exhaleBuf = ctx.createBuffer(1, exhaleLen, ctx.sampleRate);
    const exhaleData = exhaleBuf.getChannelData(0);
    for (let i = 0; i < exhaleLen; i++) {
      const tNorm = i / exhaleLen;
      exhaleData[i] = (Math.random() * 2 - 1) * Math.sin(tNorm * Math.PI);
    }
    const exhaleSrc = ctx.createBufferSource();
    exhaleSrc.buffer = exhaleBuf;
    const exhaleBp = ctx.createBiquadFilter();
    exhaleBp.type = 'bandpass';
    exhaleBp.frequency.setValueAtTime(520, now);
    exhaleBp.frequency.exponentialRampToValueAtTime(320, now + exhaleDur);
    exhaleBp.Q.value = 1.4;
    const exhaleGain = ctx.createGain();
    exhaleGain.gain.setValueAtTime(0.0005, now);
    exhaleGain.gain.linearRampToValueAtTime(heavy ? 0.068 : 0.044, now + 0.045);
    exhaleGain.gain.exponentialRampToValueAtTime(0.0005, now + exhaleDur);
    exhaleSrc.connect(exhaleBp).connect(exhaleGain).connect(ctx.destination);
    exhaleSrc.start(now);
    exhaleSrc.stop(now + exhaleDur + 0.01);

    // Breath Puff 2: Brief subtle inhale catch
    const inhaleStart = now + exhaleDur + 0.025;
    const inhaleDur = heavy ? 0.17 : 0.14;
    const inhaleLen = Math.floor(ctx.sampleRate * inhaleDur);
    const inhaleBuf = ctx.createBuffer(1, inhaleLen, ctx.sampleRate);
    const inhaleData = inhaleBuf.getChannelData(0);
    for (let i = 0; i < inhaleLen; i++) {
      const tNorm = i / inhaleLen;
      inhaleData[i] = (Math.random() * 2 - 1) * Math.sin(tNorm * Math.PI);
    }
    const inhaleSrc = ctx.createBufferSource();
    inhaleSrc.buffer = inhaleBuf;
    const inhaleBp = ctx.createBiquadFilter();
    inhaleBp.type = 'bandpass';
    inhaleBp.frequency.setValueAtTime(640, inhaleStart);
    inhaleBp.frequency.exponentialRampToValueAtTime(860, inhaleStart + inhaleDur);
    inhaleBp.Q.value = 1.8;
    const inhaleGain = ctx.createGain();
    inhaleGain.gain.setValueAtTime(0.0005, inhaleStart);
    inhaleGain.gain.linearRampToValueAtTime(heavy ? 0.036 : 0.022, inhaleStart + 0.045);
    inhaleGain.gain.exponentialRampToValueAtTime(0.0005, inhaleStart + inhaleDur);
    inhaleSrc.connect(inhaleBp).connect(inhaleGain).connect(ctx.destination);
    inhaleSrc.start(inhaleStart);
    inhaleSrc.stop(inhaleStart + inhaleDur + 0.01);
  }

  playSprintStep(superSprint = false) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Lightweight heel thump
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(superSprint ? 132 : 110, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.048);
    tGain.gain.setValueAtTime(superSprint ? 0.052 : 0.038, now);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.052);
    thump.connect(tGain).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.058);

    // Crisp short shoe sole scuff
    const dur = 0.042;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const scuff = ctx.createBufferSource();
    scuff.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(superSprint ? 1120 : 860, now);
    bp.Q.value = 1.2;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(superSprint ? 0.032 : 0.022, now);
    sGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    scuff.connect(bp).connect(sGain).connect(ctx.destination);
    scuff.start(now);
    scuff.stop(now + dur + 0.008);
  }

  dispose() {
    this._stopRadioLoop();
    this._stopRainAudio();
    this.stopEngine();
    this.stopHelicopterAudio();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
