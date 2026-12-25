(function () {
  const NS = (window.MochiGame = window.MochiGame || {});

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastTime = {};
      this.xpChain = 0;
      this.lastXpAt = 0;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    canPlay(key, minGapMs) {
      const now = performance.now();
      const prev = this.lastTime[key] || 0;
      if (now - prev < minGapMs) return false;
      this.lastTime[key] = now;
      return true;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playTone({ type = "sine", freq = 440, freqEnd = null, duration = 0.12, gain = 0.08, delay = 0 }) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
      }
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.014, duration * 0.25));
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    playShoot() {
      if (!this.canPlay("shoot", 70)) return;
      this.playTone({
        type: "triangle",
        freq: 520 + Math.random() * 90,
        freqEnd: 760,
        duration: 0.065,
        gain: 0.045,
      });
    }

    playPop(isCrit = false) {
      if (!this.canPlay(isCrit ? "crit" : "pop", isCrit ? 55 : 42)) return;
      if (isCrit) {
        this.playTone({ type: "sine", freq: 880, freqEnd: 1320, duration: 0.11, gain: 0.07 });
        this.playTone({ type: "triangle", freq: 1320, freqEnd: 1760, duration: 0.09, gain: 0.045, delay: 0.025 });
      } else {
        const base = 310 + Math.random() * 140;
        this.playTone({ type: "sine", freq: base, freqEnd: base * 1.65, duration: 0.08, gain: 0.055 });
      }
    }

    playXp() {
      if (!this.canPlay("xp", 36)) return;
      const now = performance.now();
      if (now - this.lastXpAt > 650) {
        this.xpChain = 0;
      } else {
        this.xpChain = Math.min(PENTATONIC.length - 1, this.xpChain + 1);
      }
      this.lastXpAt = now;
      const note = PENTATONIC[this.xpChain];
      this.playTone({ type: "sine", freq: note, freqEnd: note * 1.02, duration: 0.12, gain: 0.055 });
    }

    playZap() {
      if (!this.canPlay("zap", 110)) return;
      this.playTone({ type: "sawtooth", freq: 920, freqEnd: 460, duration: 0.09, gain: 0.032 });
      this.playTone({ type: "sine", freq: 1480, freqEnd: 1120, duration: 0.08, gain: 0.04, delay: 0.02 });
    }

    playNova() {
      if (!this.canPlay("nova", 200)) return;
      this.playTone({ type: "sine", freq: 340, freqEnd: 680, duration: 0.24, gain: 0.07 });
      this.playTone({ type: "triangle", freq: 510, freqEnd: 1020, duration: 0.2, gain: 0.045, delay: 0.03 });
    }

    playLaser() {
      if (!this.canPlay("laser", 240)) return;
      this.playTone({ type: "triangle", freq: 640, freqEnd: 880, duration: 0.26, gain: 0.055 });
    }

    playDash() {
      if (!this.canPlay("dash", 120)) return;
      this.playTone({ type: "sine", freq: 380, freqEnd: 820, duration: 0.13, gain: 0.075 });
      this.playTone({ type: "triangle", freq: 620, freqEnd: 960, duration: 0.1, gain: 0.04, delay: 0.03 });
    }

    playHurt() {
      if (!this.canPlay("hurt", 160)) return;
      this.playTone({ type: "triangle", freq: 240, freqEnd: 120, duration: 0.18, gain: 0.09 });
    }

    playLevelUp() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone({ type: "sine", freq: n, duration: 0.22, gain: 0.07, delay: idx * 0.065 });
      });
    }

    playEvolution() {
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
      notes.forEach((n, idx) => {
        this.playTone({ type: "triangle", freq: n, duration: 0.26, gain: 0.075, delay: idx * 0.06 });
      });
    }

    playFever() {
      const notes = [659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((n, idx) => {
        this.playTone({ type: "triangle", freq: n, duration: 0.18, gain: 0.065, delay: idx * 0.05 });
      });
    }

    playPickupSpecial() {
      this.playTone({ type: "sine", freq: 783.99, freqEnd: 1174.66, duration: 0.18, gain: 0.075 });
      this.playTone({ type: "sine", freq: 1046.5, freqEnd: 1567.98, duration: 0.22, gain: 0.06, delay: 0.06 });
    }

    playClick() {
      this.playTone({ type: "sine", freq: 660, freqEnd: 820, duration: 0.06, gain: 0.045 });
    }

    playGraze() {
      if (!this.canPlay("graze", 48)) return;
      this.playTone({ type: "sine", freq: 1180 + Math.random() * 240, freqEnd: 1760, duration: 0.055, gain: 0.045 });
    }

    playPerfectDodge() {
      if (!this.canPlay("pdodge", 140)) return;
      // Crisp crystalline harmonic chime + tactile soft sub-thump
      this.playTone({ type: "sine", freq: 180, freqEnd: 95, duration: 0.14, gain: 0.095 });
      this.playTone({ type: "triangle", freq: 880, freqEnd: 1318.5, duration: 0.16, gain: 0.07, delay: 0.01 });
      this.playTone({ type: "sine", freq: 1318.5, freqEnd: 1760, duration: 0.22, gain: 0.065, delay: 0.045 });
    }

    playRankUp(tierIdx) {
      if (!this.canPlay("rankup", 220)) return;
      const base = 523.25 * Math.pow(1.12, Math.min(5, tierIdx));
      this.playTone({ type: "triangle", freq: base, duration: 0.14, gain: 0.06 });
      this.playTone({ type: "sine", freq: base * 1.25, duration: 0.18, gain: 0.065, delay: 0.045 });
      this.playTone({ type: "sine", freq: base * 1.5, duration: 0.22, gain: 0.06, delay: 0.09 });
    }

    playBountyWin() {
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((n, idx) => {
        this.playTone({ type: "triangle", freq: n, duration: 0.18, gain: 0.065, delay: idx * 0.055 });
      });
    }
  }

  NS.sound = new SoundEngine();
})();
