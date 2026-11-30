/**
 * Synthesized layered Web Audio API sound engine & pentatonic 16-bit BGM sequencer.
 * Zero external audio assets; unlocks automatically on first keyboard or mouse gesture.
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmEnabled = true;
    this.bgmStep = 0;
    this.bgmTimer = 0;
    this.activeVoices = 0;
    this.maxVoices = 12;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _playTone({ type = 'square', freq = 440, endFreq = freq, duration = 0.08, gain = 0.12, delay = 0 }) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (this.activeVoices >= this.maxVoices) return;

    this.activeVoices++;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
  }

  _playNoise(duration = 0.06, gain = 0.09, cutoff = 1600) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (this.activeVoices >= this.maxVoices) return;

    this.activeVoices++;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = gain;

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start();
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
  }

  playSwing() {
    const jitter = 0.94 + Math.random() * 0.12;
    this._playNoise(0.06, 0.06, 2200 * jitter);
    this._playTone({ type: 'triangle', freq: 310 * jitter, endFreq: 130, duration: 0.06, gain: 0.06 });
  }

  playHit(heavy = false) {
    const jitter = 0.94 + Math.random() * 0.12;
    this._playNoise(heavy ? 0.12 : 0.07, heavy ? 0.16 : 0.1, heavy ? 1400 : 2100);
    this._playTone({ type: 'sawtooth', freq: (heavy ? 180 : 250) * jitter, endFreq: 55, duration: heavy ? 0.13 : 0.08, gain: heavy ? 0.16 : 0.11 });
  }

  playBlock() {
    this._playTone({ type: 'square', freq: 720, endFreq: 420, duration: 0.06, gain: 0.09 });
    this._playNoise(0.04, 0.05, 3200);
  }

  playParry() {
    this._playTone({ type: 'triangle', freq: 988, endFreq: 1480, duration: 0.12, gain: 0.14 });
    this._playTone({ type: 'square', freq: 1318, endFreq: 1975, duration: 0.14, gain: 0.08, delay: 0.02 });
  }

  playClash() {
    this._playTone({ type: 'square', freq: 1560, endFreq: 880, duration: 0.14, gain: 0.14 });
    this._playTone({ type: 'triangle', freq: 2093, endFreq: 1174, duration: 0.16, gain: 0.1, delay: 0.02 });
    this._playNoise(0.09, 0.11, 3600);
  }

  playSuper() {
    this._playTone({ type: 'sawtooth', freq: 220, endFreq: 880, duration: 0.24, gain: 0.14 });
    this._playTone({ type: 'square', freq: 440, endFreq: 1320, duration: 0.22, gain: 0.09, delay: 0.04 });
  }

  playKo() {
    this._playNoise(0.28, 0.22, 1100);
    this._playTone({ type: 'sawtooth', freq: 160, endFreq: 38, duration: 0.34, gain: 0.18 });
  }

  playUiConfirm() {
    this._playTone({ type: 'square', freq: 523, endFreq: 784, duration: 0.07, gain: 0.08 });
  }

  consumeEvents(events) {
    for (const ev of events) {
      if (ev.type === 'swing') this.playSwing();
      else if (ev.type === 'hit') this.playHit(ev.heavy);
      else if (ev.type === 'block') this.playBlock();
      else if (ev.type === 'parry' || ev.type === 'guardCrush') this.playParry();
      else if (ev.type === 'clash') this.playClash();
      else if (ev.type === 'ex') this.playParry();
      else if (ev.type === 'dash') this.playSwing();
      else if (ev.type === 'super') this.playSuper();
      else if (ev.type === 'ko') this.playKo();
    }
  }

  tickBgm(isFighting) {
    if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
    if (!isFighting) return;
    this.bgmTimer++;
    if (this.bgmTimer < 9) return;
    this.bgmTimer = 0;

    // Original D-minor pentatonic chiptune pulse
    const lead = [293.66, 0, 349.23, 392.0, 440.0, 0, 523.25, 440.0, 392.0, 349.23, 293.66, 0, 261.63, 293.66, 349.23, 392.0];
    const bass = [73.42, 73.42, 110.0, 73.42, 87.31, 87.31, 98.0, 87.31];
    const lNote = lead[this.bgmStep % lead.length];
    const bNote = bass[this.bgmStep % bass.length];
    if (lNote > 0) {
      this._playTone({ type: 'square', freq: lNote, endFreq: lNote, duration: 0.09, gain: 0.028 });
    }
    this._playTone({ type: 'triangle', freq: bNote, endFreq: bNote, duration: 0.11, gain: 0.04 });
    this.bgmStep++;
  }
}
