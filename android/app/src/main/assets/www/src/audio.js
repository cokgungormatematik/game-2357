(function (root, factory) {
  const exported = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.NumCrushAudio = exported;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Warm Lydian / Major-9 marimba scale (C5 -> E6)
  const MARIMBA_SCALE = [
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.0,  // A5
    987.77, // B5
    1046.5, // C6
    1174.66,// D6
    1318.51,// E6
  ];

  // 6 distinct lightweight ambient melodies rotating per level
  const MUSIC_TRACKS = [
    {
      // 0: Güneşli Kalimba (C Major)
      tempoMs: 740,
      padWave: 'sine',
      leadWave: 'triangle',
      chords: [
        [261.63, 329.63, 392.0],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
      ],
      melody: [
        523.25, 659.25, 783.99, 659.25,
        587.33, 659.25, 880.0, 783.99,
        659.25, 523.25, 587.33, 659.25,
        783.99, 659.25, 587.33, 523.25,
      ],
      pattern: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
    },
    {
      // 1: Orman Esintisi (G Major Pentatonic)
      tempoMs: 680,
      padWave: 'sine',
      leadWave: 'sine',
      chords: [
        [196.0, 246.94, 293.66],
        [164.81, 196.0, 246.94],
        [261.63, 329.63, 392.0],
        [293.66, 369.99, 440.0],
      ],
      melody: [
        783.99, 659.25, 587.33, 659.25,
        783.99, 880.0, 783.99, 587.33,
        659.25, 783.99, 659.25, 587.33,
        587.33, 659.25, 783.99, 880.0,
      ],
      pattern: [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0],
    },
    {
      // 2: Gece Yıldızları (D Dorian / Dreamy)
      tempoMs: 760,
      padWave: 'triangle',
      leadWave: 'sine',
      chords: [
        [293.66, 349.23, 440.0],
        [233.08, 293.66, 349.23],
        [174.61, 220.0, 261.63],
        [261.63, 329.63, 392.0],
      ],
      melody: [
        587.33, 659.25, 698.46, 587.33,
        523.25, 587.33, 698.46, 659.25,
        523.25, 440.0, 523.25, 587.33,
        659.25, 587.33, 523.25, 440.0,
      ],
      pattern: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
    },
    {
      // 3: Deniz Dalgaları (F Lydian)
      tempoMs: 710,
      padWave: 'sine',
      leadWave: 'triangle',
      chords: [
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
        [164.81, 196.0, 246.94],
        [220.0, 261.63, 329.63],
      ],
      melody: [
        698.46, 783.99, 880.0, 783.99,
        659.25, 783.99, 987.77, 880.0,
        783.99, 659.25, 587.33, 659.25,
        523.25, 659.25, 783.99, 659.25,
      ],
      pattern: [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    },
    {
      // 4: Bahar Neşesi (A Major)
      tempoMs: 650,
      padWave: 'sine',
      leadWave: 'triangle',
      chords: [
        [220.0, 277.18, 329.63],
        [185.0, 220.0, 277.18],
        [293.66, 369.99, 440.0],
        [329.63, 415.3, 493.88],
      ],
      melody: [
        880.0, 739.99, 659.25, 739.99,
        880.0, 987.77, 880.0, 739.99,
        587.33, 659.25, 739.99, 880.0,
        659.25, 739.99, 830.61, 659.25,
      ],
      pattern: [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1],
    },
    {
      // 5: Kristal Rüzgar (E Minor Pentatonic)
      tempoMs: 720,
      padWave: 'triangle',
      leadWave: 'sine',
      chords: [
        [164.81, 196.0, 246.94],
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [293.66, 369.99, 440.0],
      ],
      melody: [
        659.25, 783.99, 987.77, 783.99,
        659.25, 587.33, 659.25, 783.99,
        987.77, 880.0, 783.99, 659.25,
        587.33, 659.25, 783.99, 587.33,
      ],
      pattern: [1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0],
    },
  ];

  class SoundEngine {
    constructor(muted = false) {
      this.muted = Boolean(muted);
      this.ctx = null;
      this.masterBus = null;
      this.reverbSend = null;
      this.noiseBuffer = null;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicPlaying = false;
      this.currentTrack = 0;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted) {
        this.stopMusic();
      } else {
        this.startMusic(this.currentTrack);
      }
    }

    startMusic(trackIndex = null) {
      const nextTrack =
        trackIndex !== null && trackIndex !== undefined
          ? Math.abs(Math.floor(trackIndex)) % MUSIC_TRACKS.length
          : this.currentTrack;

      if (this.muted) {
        this.currentTrack = nextTrack;
        return;
      }

      if (this.musicPlaying && this.currentTrack === nextTrack) return;
      if (this.musicPlaying) {
        this.stopMusic();
      }

      const ctx = this._ensureContext();
      if (!ctx) return;

      this.currentTrack = nextTrack;
      this.musicStep = 0;
      this.musicPlaying = true;
      const track = MUSIC_TRACKS[this.currentTrack];

      const playSoftTone = (freq, dur, peak, type, delaySec) => {
        if (!this.ctx || !this.masterBus) return;
        const now = this.ctx.currentTime + (delaySec || 0);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.18, dur * 0.2));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(this.masterBus);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      };

      const playBeat = () => {
        if (!this.musicPlaying || this.muted) return;
        if (typeof document !== 'undefined' && document.hidden) return;
        const step = this.musicStep % 16;
        const bar = Math.floor(step / 4);
        const beatInBar = step % 4;

        if (beatInBar === 0) {
          const chord = track.chords[bar];
          chord.forEach((f, idx) => {
            playSoftTone(f, 2.55, idx === 0 ? 0.022 : 0.014, track.padWave, idx * 0.04);
          });
        }

        if (track.pattern[step]) {
          playSoftTone(track.melody[step], 0.54, 0.017, track.leadWave, 0);
        }

        this.musicStep += 1;
      };

      playBeat();
      this.musicTimer = setInterval(playBeat, track.tempoMs);
    }

    stopMusic() {
      this.musicPlaying = false;
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    _ensureContext() {
      if (this.muted) return null;
      if (typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      if (!this.ctx) {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        // Warm master chain: compressor -> lowpass -> masterGain -> destination
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4;

        const warmthFilter = ctx.createBiquadFilter();
        warmthFilter.type = 'lowpass';
        warmthFilter.frequency.value = 5200;
        warmthFilter.Q.value = 0.7;

        const masterGain = ctx.createGain();
        masterGain.gain.value = 0.85;

        comp.connect(warmthFilter);
        warmthFilter.connect(masterGain);
        masterGain.connect(ctx.destination);
        this.masterBus = comp;

        // Subtle algorithmic stereo convolution reverb (0.32s soft exponential decay)
        const rate = ctx.sampleRate || 44100;
        const irLen = Math.floor(rate * 0.32);
        const ir = ctx.createBuffer(2, irLen, rate);
        for (let ch = 0; ch < 2; ch++) {
          const data = ir.getChannelData(ch);
          for (let i = 0; i < irLen; i++) {
            const env = Math.pow(1 - i / irLen, 2.8);
            data[i] = (Math.random() * 2 - 1) * env * 0.35;
          }
        }
        const convolver = ctx.createConvolver();
        convolver.buffer = ir;
        const reverbGain = ctx.createGain();
        reverbGain.gain.value = 0.16;
        convolver.connect(reverbGain);
        reverbGain.connect(this.masterBus);
        this.reverbSend = convolver;

        // Shared soft noise buffer for wooden/air transients (0.12s)
        const nLen = Math.floor(rate * 0.12);
        const nBuf = ctx.createBuffer(1, nLen, rate);
        const nData = nBuf.getChannelData(0);
        for (let i = 0; i < nLen; i++) {
          nData[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = nBuf;
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _connectOutput(node, wetAmount = 0.25) {
      if (!this.masterBus) return;
      node.connect(this.masterBus);
      if (this.reverbSend && wetAmount > 0) {
        const send = this.ctx.createGain();
        send.gain.value = wetAmount;
        node.connect(send);
        send.connect(this.reverbSend);
      }
    }

    _warmVoice({
      freq,
      endFreq = null,
      glideTime = 0.03,
      duration = 0.14,
      type = 'sine',
      gainPeak = 0.08,
      delay = 0,
      cutoff = 4000,
      wet = 0.25,
    }) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          start + glideTime
        );
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(filter);
      filter.connect(gain);
      this._connectOutput(gain, wet);

      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    _noiseBurst({
      freq = 1200,
      endFreq = null,
      q = 1.6,
      duration = 0.04,
      gainPeak = 0.035,
      delay = 0,
      wet = 0.1,
    }) {
      const ctx = this._ensureContext();
      if (!ctx || !this.noiseBuffer) return;

      const start = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, start);
      if (endFreq !== null) {
        bp.frequency.exponentialRampToValueAtTime(
          Math.max(80, endFreq),
          start + duration
        );
      }
      bp.Q.value = q;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainPeak, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      src.connect(bp);
      bp.connect(gain);
      this._connectOutput(gain, wet);

      src.start(start);
      src.stop(start + duration + 0.01);
    }

    /** Soft wooden/ceramic tactile tap */
    playSelect() {
      this._noiseBurst({ freq: 1600, q: 2.2, duration: 0.018, gainPeak: 0.028, wet: 0.08 });
      this._warmVoice({
        freq: 640,
        endFreq: 420,
        glideTime: 0.032,
        duration: 0.055,
        type: 'sine',
        gainPeak: 0.055,
        cutoff: 2200,
        wet: 0.15,
      });
    }

    /** Silky air-slide */
    playSwap() {
      this._noiseBurst({
        freq: 520,
        endFreq: 1450,
        q: 1.4,
        duration: 0.075,
        gainPeak: 0.035,
        wet: 0.12,
      });
      this._warmVoice({
        freq: 290,
        endFreq: 390,
        glideTime: 0.06,
        duration: 0.08,
        type: 'triangle',
        gainPeak: 0.04,
        cutoff: 1200,
        wet: 0.18,
      });
    }

    /** Muted double wood knock (no harsh sawtooth) */
    playInvalid() {
      this._warmVoice({
        freq: 190,
        endFreq: 138,
        glideTime: 0.05,
        duration: 0.075,
        type: 'triangle',
        gainPeak: 0.06,
        cutoff: 520,
        wet: 0.12,
      });
      this._warmVoice({
        freq: 158,
        endFreq: 118,
        glideTime: 0.05,
        duration: 0.085,
        type: 'sine',
        gainPeak: 0.055,
        delay: 0.075,
        cutoff: 480,
        wet: 0.12,
      });
    }

    /** Warm kalimba / glass marimba pop */
    playMatch(comboStep = 1) {
      const idx = Math.min(MARIMBA_SCALE.length - 1, Math.max(0, comboStep - 1));
      const base = MARIMBA_SCALE[idx];

      // Subtle mallet transient
      this._noiseBurst({ freq: 2100, q: 2.0, duration: 0.015, gainPeak: 0.02, wet: 0.1 });

      // Bubble-pop attack scoop into warm sine body
      this._warmVoice({
        freq: base * 0.72,
        endFreq: base,
        glideTime: 0.024,
        duration: 0.23,
        type: 'sine',
        gainPeak: 0.09,
        cutoff: 4200,
        wet: 0.3,
      });

      // Soft octave shimmer
      this._warmVoice({
        freq: base * 2,
        duration: 0.095,
        type: 'sine',
        gainPeak: 0.028,
        cutoff: 4800,
        wet: 0.35,
      });

      // Harmonious fifth/third bloom on combos
      if (comboStep >= 2) {
        const harmonyRatio = comboStep >= 3 ? 1.5 : 1.25;
        this._warmVoice({
          freq: base * harmonyRatio,
          duration: 0.22,
          type: 'sine',
          gainPeak: 0.048,
          delay: 0.035,
          cutoff: 4200,
          wet: 0.35,
        });
      }
    }

    /** Delicate ascending crystal chime when an upgraded cube is forged */
    playUpgrade(newValue = 2) {
      const stepOffset = Math.min(4, Math.max(0, newValue - 2));
      const rootFreq = MARIMBA_SCALE[Math.min(MARIMBA_SCALE.length - 3, stepOffset)];
      this._warmVoice({
        freq: rootFreq * 1.25,
        duration: 0.18,
        type: 'sine',
        gainPeak: 0.05,
        delay: 0.02,
        cutoff: 4800,
        wet: 0.4,
      });
      this._warmVoice({
        freq: rootFreq * 1.5,
        duration: 0.24,
        type: 'sine',
        gainPeak: 0.055,
        delay: 0.065,
        cutoff: 5000,
        wet: 0.45,
      });
    }

    /** Ultra-soft cushioned thud when cubes land after gravity */
    playLand() {
      this._warmVoice({
        freq: 140,
        endFreq: 92,
        glideTime: 0.032,
        duration: 0.042,
        type: 'sine',
        gainPeak: 0.024,
        cutoff: 380,
        wet: 0.05,
      });
    }

    /** Deep warm sub-boom + shimmering harp sweep */
    playSpecial() {
      this._warmVoice({
        freq: 120,
        endFreq: 48,
        glideTime: 0.16,
        duration: 0.2,
        type: 'sine',
        gainPeak: 0.11,
        cutoff: 400,
        wet: 0.2,
      });
      this._noiseBurst({
        freq: 1100,
        endFreq: 2800,
        q: 1.2,
        duration: 0.14,
        gainPeak: 0.03,
        wet: 0.35,
      });
      const sweep = [523.25, 659.25, 783.99, 987.77, 1174.66];
      sweep.forEach((f, i) => {
        this._warmVoice({
          freq: f,
          duration: 0.2,
          type: 'sine',
          gainPeak: 0.048,
          delay: i * 0.028,
          cutoff: 4800,
          wet: 0.45,
        });
      });
    }

    /** Warm acoustic harp arpeggio */
    playWin() {
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      notes.forEach((n, i) => {
        this._warmVoice({
          freq: n,
          duration: i === notes.length - 1 ? 0.55 : 0.28,
          type: 'sine',
          gainPeak: 0.065,
          delay: i * 0.075,
          cutoff: 4800,
          wet: 0.45,
        });
      });
    }

    /** Mellow Rhodes-style descending chords */
    playLose() {
      const notes = [329.63, 293.66, 261.63];
      notes.forEach((n, i) => {
        this._warmVoice({
          freq: n,
          duration: 0.32,
          type: 'triangle',
          gainPeak: 0.055,
          delay: i * 0.13,
          cutoff: 900,
          wet: 0.3,
        });
      });
    }

    /** Bright rising marimba sparkle for remaining-move victory bonus */
    playBonusTick(step = 0) {
      const idx = Math.min(MARIMBA_SCALE.length - 1, Math.max(0, step % MARIMBA_SCALE.length));
      const freq = MARIMBA_SCALE[idx] * 1.25;
      this._warmVoice({
        freq,
        duration: 0.14,
        type: 'sine',
        gainPeak: 0.055,
        cutoff: 5000,
        wet: 0.38,
      });
    }

    /** Soft gentle descending pulse when a heart is lost */
    playHeartLost() {
      this._warmVoice({
        freq: 293.66,
        endFreq: 220.0,
        glideTime: 0.11,
        duration: 0.16,
        type: 'sine',
        gainPeak: 0.06,
        cutoff: 750,
        wet: 0.2,
      });
      this._warmVoice({
        freq: 220.0,
        endFreq: 164.81,
        glideTime: 0.13,
        duration: 0.22,
        type: 'sine',
        gainPeak: 0.055,
        delay: 0.11,
        cutoff: 650,
        wet: 0.22,
      });
    }

    /** Cheerful rising crystal chime when hearts are refilled */
    playRefill() {
      const notes = [523.25, 659.25, 1046.5];
      notes.forEach((n, i) => {
        this._warmVoice({
          freq: n,
          duration: 0.24,
          type: 'sine',
          gainPeak: 0.06,
          delay: i * 0.075,
          cutoff: 4800,
          wet: 0.4,
        });
      });
    }

    /** Crisp glassy crystal shatter when an ice layer breaks */
    playIceBreak() {
      this._noiseBurst({
        freq: 3400,
        endFreq: 1800,
        q: 2.6,
        duration: 0.055,
        gainPeak: 0.032,
        wet: 0.3,
      });
      this._warmVoice({
        freq: 1396.91,
        endFreq: 1046.5,
        glideTime: 0.05,
        duration: 0.14,
        type: 'sine',
        gainPeak: 0.048,
        cutoff: 5200,
        wet: 0.4,
      });
    }

    /** Energetic tactile chime when activating a booster */
    playBooster() {
      const notes = [587.33, 880.0, 1174.66];
      notes.forEach((n, i) => {
        this._warmVoice({
          freq: n,
          duration: 0.18,
          type: 'triangle',
          gainPeak: 0.055,
          delay: i * 0.045,
          cutoff: 4800,
          wet: 0.35,
        });
      });
    }
  }

  return { SoundEngine };
});
