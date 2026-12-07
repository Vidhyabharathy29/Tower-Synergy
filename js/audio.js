/* ==========================================================================
   TOWER SYNERGY - Web Audio Synthesizer (js/audio.js)
   Pure procedural Web Audio API sound effects, zero external files required.
   ========================================================================== */

(function (global) {
  'use strict';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.lastShotAt = {};
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
    }

    _canPlay(throttleKey, minGapMs) {
      if (!this.enabled) return false;
      this.init();
      if (!this.ctx) return false;
      if (throttleKey && minGapMs) {
        const now = performance.now();
        const prev = this.lastShotAt[throttleKey] || 0;
        if (now - prev < minGapMs) return false;
        this.lastShotAt[throttleKey] = now;
      }
      return true;
    }

    _tone(type, freqStart, freqEnd, duration, gainPeak = 0.12, delay = 0) {
      const ctx = this.ctx;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(gainPeak, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }

    playClick() {
      if (!this._canPlay('click', 40)) return;
      this._tone('sine', 520, 740, 0.06, 0.07);
    }

    playPlace() {
      if (!this._canPlay('place', 50)) return;
      this._tone('triangle', 220, 440, 0.12, 0.14);
      this._tone('sine', 440, 660, 0.1, 0.09, 0.05);
    }

    playSynergy() {
      if (!this._canPlay('synergy', 120)) return;
      this._tone('sine', 523.25, 783.99, 0.18, 0.11);
      this._tone('triangle', 659.25, 1046.5, 0.24, 0.09, 0.07);
    }

    playUpgrade() {
      if (!this._canPlay('upgrade', 80)) return;
      this._tone('triangle', 392, 523.25, 0.11, 0.12, 0);
      this._tone('triangle', 523.25, 783.99, 0.16, 0.12, 0.08);
    }

    playSell() {
      if (!this._canPlay('sell', 80)) return;
      this._tone('sine', 780, 1180, 0.09, 0.1, 0);
      this._tone('sine', 980, 1320, 0.11, 0.08, 0.06);
    }

    playArcher() {
      if (!this._canPlay('archer', 70)) return;
      this._tone('triangle', 640, 260, 0.07, 0.06);
    }

    playCannon() {
      if (!this._canPlay('cannon', 110)) return;
      this._tone('sawtooth', 150, 42, 0.2, 0.12);
      this._tone('sine', 95, 32, 0.22, 0.14);
    }

    playIce() {
      if (!this._canPlay('ice', 120)) return;
      this._tone('sine', 960, 1420, 0.12, 0.06);
    }

    playEnergy() {
      if (!this._canPlay('energy', 110)) return;
      this._tone('square', 480, 880, 0.08, 0.05);
    }

    playKill() {
      if (!this._canPlay('kill', 65)) return;
      this._tone('sine', 440, 880, 0.09, 0.06);
    }

    playWaveStart() {
      if (!this._canPlay('wave', 200)) return;
      this._tone('sawtooth', 220, 330, 0.18, 0.08, 0);
      this._tone('triangle', 330, 440, 0.24, 0.09, 0.12);
    }

    playBaseHit() {
      if (!this._canPlay('basehit', 140)) return;
      this._tone('sawtooth', 180, 75, 0.22, 0.14);
    }

    playVictory() {
      if (!this._canPlay('victory', 300)) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => this._tone('triangle', n, n, 0.22, 0.12, i * 0.1));
    }

    playGameOver() {
      if (!this._canPlay('gameover', 300)) return;
      const notes = [349.23, 311.13, 277.18, 220];
      notes.forEach((n, i) => this._tone('sawtooth', n, n * 0.94, 0.26, 0.1, i * 0.13));
    }

    playMeteor() {
      if (!this._canPlay('meteor', 150)) return;
      this._tone('sawtooth', 320, 48, 0.42, 0.16, 0);
      this._tone('sine', 120, 32, 0.45, 0.18, 0.04);
    }

    playFrostNova() {
      if (!this._canPlay('frostnova', 150)) return;
      this._tone('sine', 1046.5, 523.25, 0.28, 0.12, 0);
      this._tone('triangle', 1567.98, 783.99, 0.34, 0.09, 0.05);
    }

    playOverdrive() {
      if (!this._canPlay('overdrive', 150)) return;
      this._tone('triangle', 440, 880, 0.2, 0.12, 0);
      this._tone('sine', 659.25, 1318.5, 0.26, 0.11, 0.06);
    }
  }

  global.GameAudio = new SoundManager();
})(window);
