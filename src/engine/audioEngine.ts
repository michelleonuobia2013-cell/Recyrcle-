/**
 * 100% Procedural Web Audio API Engine for RECYRCLE
 * Provides Banshee spatial audio, sudden silence drops, 1945 ambience,
 * Name Caller whispered vocal synthesis, and permission-gated microphone monitor.
 */
export class RecyrcleAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private muted = false;
  private masterVol = 0.8;
  private fxVol = 0.75;
  private voiceVol = 0.85;
  private safeMode = false;

  private micStream: MediaStream | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micData: Uint8Array<ArrayBuffer> | null = null;

  public init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.masterVol;
    this.masterGain.connect(this.ctx.destination);

    // Sub-bass living mansion drone
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.045 * this.fxVol;
    this.droneGain.connect(this.masterGain);

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sine';
    this.droneOsc1.frequency.value = 46;
    this.droneOsc1.connect(this.droneGain);
    this.droneOsc1.start();

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 69.3; // Eerie fifth interval
    this.droneOsc2.connect(this.droneGain);
    this.droneOsc2.start();
  }

  public setVolumes(master: number, fx: number, voice: number, muted: boolean, safeMode: boolean) {
    this.masterVol = master;
    this.fxVol = fx;
    this.voiceVol = voice;
    this.muted = muted;
    this.safeMode = safeMode;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : master, this.ctx.currentTime, 0.08);
    }
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(0.045 * fx, this.ctx.currentTime, 0.2);
    }
  }

  /**
   * Sudden Silence & Banshee Audio System: drops room tone completely or swells distant crying.
   */
  public triggerSilenceDrop(durationSec = 2.5) {
    if (!this.ctx || !this.droneGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.cancelScheduledValues(now);
    this.droneGain.gain.setValueAtTime(0.0001, now);
    this.droneGain.gain.linearRampToValueAtTime(0.045 * this.fxVol, now + durationSec);
  }

  public playFootstep(heavy = false) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = heavy ? 68 : 94;
    osc.frequency.setValueAtTime(baseFreq * (0.92 + Math.random() * 0.16), now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.09);

    g.gain.setValueAtTime((heavy ? 0.16 : 0.09) * this.fxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playDoorCreak(pan = 0) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const panner = this.ctx.createStereoPanner();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(215, now + 0.25);
    osc.frequency.linearRampToValueAtTime(118, now + 0.65);

    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 4;

    panner.pan.value = Math.max(-1, Math.min(1, pan));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08 * this.fxVol, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    osc.connect(filter);
    filter.connect(panner);
    panner.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  public playBansheeCry(pan = -0.6) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(410, now + 1.8);

    lfo.frequency.value = 5.5;
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    panner.pan.value = Math.max(-1, Math.min(1, pan));
    const peak = (this.safeMode ? 0.025 : 0.065) * this.fxVol;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 2.2);

    osc.connect(panner);
    panner.connect(g);
    g.connect(this.masterGain);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 2.25);
    osc.stop(now + 2.25);
  }

  public playChimeOrExplosion(type: 'chime' | 'explosion' | 'pickup') {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (type === 'chime') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(329.6, now);
      g.gain.setValueAtTime(0.12 * this.fxVol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.55);
    } else if (type === 'pickup') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.14);
      g.gain.setValueAtTime(0.09 * this.fxVol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(24, now + 0.9);
      g.gain.setValueAtTime((this.safeMode ? 0.08 : 0.22) * this.fxVol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.05);
    }
  }

  /**
   * The Name Caller: speaks the player's chosen character name in an eerie deep tone.
   */
  public callPlayerName(name: string) {
    if (this.muted || !name.trim()) return;
    this.init();
    if (this.ctx && this.masterGain) {
      // Eerie sub-harmonic whisper swell
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.linearRampToValueAtTime(74, now + 1.4);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.07 * this.voiceVol, now + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.65);
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(name);
        utter.pitch = 0.28;
        utter.rate = 0.62;
        utter.volume = Math.max(0.1, Math.min(1, this.voiceVol * (this.safeMode ? 0.4 : 0.75)));
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore if speech synthesis blocked by browser policy
      }
    }
  }

  /**
   * Permission-gated microphone activation (only called when user explicitly enables mic).
   */
  public async setMicrophoneEnabled(enable: boolean): Promise<boolean> {
    if (!enable) {
      if (this.micStream) {
        this.micStream.getTracks().forEach((t) => t.stop());
        this.micStream = null;
      }
      this.micAnalyser = null;
      return false;
    }
    try {
      this.init();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.micStream = stream;
      if (this.ctx) {
        const src = this.ctx.createMediaStreamSource(stream);
        this.micAnalyser = this.ctx.createAnalyser();
        this.micAnalyser.fftSize = 256;
        src.connect(this.micAnalyser);
        this.micData = new Uint8Array(new ArrayBuffer(this.micAnalyser.frequencyBinCount));
      }
      return true;
    } catch {
      return false;
    }
  }

  public getMicLevel(): number {
    if (!this.micAnalyser || !this.micData) return 0;
    this.micAnalyser.getByteTimeDomainData(this.micData);
    let sum = 0;
    for (let i = 0; i < this.micData.length; i++) {
      const v = (this.micData[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / this.micData.length);
  }

  public dispose() {
    void this.setMicrophoneEnabled(false);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
