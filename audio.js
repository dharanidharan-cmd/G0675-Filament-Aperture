/**
 * Self-contained Web Audio API procedural sound synthesizer for FILAMENT APERTURE.
 * Zero external dependencies; works offline in any modern desktop browser.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastHeatBeep = 0;
    this.lastFocusTick = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.12, gain = 0.08, delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playShutter(opening) {
    if (opening) {
      this.playTone({ freq: 210, endFreq: 420, type: 'triangle', duration: 0.11, gain: 0.07 });
    } else {
      this.playTone({ freq: 380, endFreq: 140, type: 'triangle', duration: 0.1, gain: 0.07 });
    }
  }

  playCapture() {
    this.playTone({ freq: 523.25, type: 'sine', duration: 0.18, gain: 0.1, delay: 0 });
    this.playTone({ freq: 659.25, type: 'sine', duration: 0.2, gain: 0.1, delay: 0.07 });
    this.playTone({ freq: 783.99, type: 'triangle', duration: 0.28, gain: 0.11, delay: 0.14 });
    this.playTone({ freq: 1046.5, type: 'sine', duration: 0.36, gain: 0.09, delay: 0.21 });
  }

  playVictory() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, idx) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.32, gain: 0.09, delay: idx * 0.08 });
    });
  }

  playGameOver(overheated) {
    if (overheated) {
      this.playTone({ freq: 320, endFreq: 75, type: 'sawtooth', duration: 0.55, gain: 0.11 });
      this.playTone({ freq: 190, endFreq: 55, type: 'square', duration: 0.6, gain: 0.06, delay: 0.08 });
    } else {
      this.playTone({ freq: 260, endFreq: 65, type: 'sine', duration: 0.65, gain: 0.1 });
      this.playTone({ freq: 196, endFreq: 50, type: 'triangle', duration: 0.7, gain: 0.08, delay: 0.1 });
    }
  }

  playFocusCharge(progress) {
    const now = performance.now();
    if (now - this.lastFocusTick < 130) return;
    this.lastFocusTick = now;
    const freq = 340 + progress * 440;
    this.playTone({ freq, type: 'sine', duration: 0.07, gain: 0.035 });
  }

  playHeatWarning(maxTemp) {
    const now = performance.now();
    const interval = maxTemp > 0.85 ? 210 : 420;
    if (now - this.lastHeatBeep < interval) return;
    this.lastHeatBeep = now;
    const freq = 520 + maxTemp * 360;
    this.playTone({ freq, type: 'square', duration: 0.055, gain: 0.035 });
  }

  playClick() {
    this.playTone({ freq: 620, endFreq: 480, type: 'sine', duration: 0.05, gain: 0.045 });
  }
}

window.SoundEngine = SoundEngine;
