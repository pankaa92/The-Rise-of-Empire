// Continuous procedural Web Audio API soundscape for 3D motorcycle & city ambience

class CityAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenActive = false;
  private running = false;

  public setEnabled(val: boolean): void {
    this.enabled = val;
    if (!val) {
      this.stopContinuous();
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startContinuous(isRainy: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || this.running) return;
    this.running = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const gain = ctx.createGain();
    gain.gain.value = 0.035;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 52;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 104;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineFilter = filter;
    this.engineGain = gain;

    // Gentle city / rain ambience buffer
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const ambFilter = ctx.createBiquadFilter();
    ambFilter.type = 'bandpass';
    ambFilter.frequency.value = isRainy ? 1400 : 480;

    const ambGain = ctx.createGain();
    ambGain.gain.value = isRainy ? 0.045 : 0.014;

    noiseSrc.connect(ambFilter);
    ambFilter.connect(ambGain);
    ambGain.connect(ctx.destination);
    noiseSrc.start();

    this.rainGain = ambGain;
  }

  public updateEngineRpm(speedNorm: number, throttleOn: boolean): void {
    if (!this.running || !this.ctx || !this.engineOsc1 || !this.engineOsc2) {
      return;
    }
    const now = this.ctx.currentTime;
    const baseFreq = 46 + speedNorm * 95 + (throttleOn ? 14 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.06);
    if (this.engineFilter) {
      this.engineFilter.frequency.setTargetAtTime(
        220 + speedNorm * 620,
        now,
        0.08
      );
    }
    if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(
        this.enabled ? 0.028 + speedNorm * 0.04 : 0,
        now,
        0.08
      );
    }
  }

  public setPoliceSiren(active: boolean, elapsedSec = 0): void {
    if (!this.enabled || !active) {
      if (this.sirenGain && this.ctx) {
        this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      this.sirenActive = false;
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.sirenOsc || !this.sirenGain) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 660;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.sirenOsc = osc;
      this.sirenGain = gain;
    }
    const now = ctx.currentTime;
    const highTone = Math.floor(elapsedSec * 2.3) % 2 === 0;
    this.sirenOsc.frequency.setTargetAtTime(highTone ? 780 : 585, now, 0.04);
    if (!this.sirenActive) {
      this.sirenActive = true;
    }
    this.sirenGain.gain.setTargetAtTime(0.028, now, 0.06);
  }

  public stopContinuous(): void {
    this.running = false;
    this.sirenActive = false;
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.sirenOsc?.stop();
    } catch {
      // Ignore already stopped
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.rainGain = null;
    }
  }

  private playTone(
    freq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.12,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playHorn(): void {
    // Classic Indian scooter/bike double horn
    this.playTone(440, 0.09, 'sawtooth', 0.075, 0);
    this.playTone(465, 0.13, 'sawtooth', 0.075, 0.11);
  }

  public playPickup(): void {
    this.playTone(587, 0.11, 'triangle', 0.14, 0);
    this.playTone(784, 0.15, 'triangle', 0.14, 0.08);
  }

  public playDeliver(): void {
    this.playTone(523, 0.12, 'triangle', 0.15, 0);
    this.playTone(659, 0.12, 'triangle', 0.15, 0.08);
    this.playTone(784, 0.14, 'triangle', 0.15, 0.16);
    this.playTone(1046, 0.24, 'triangle', 0.16, 0.24);
  }

  public playRefuel(): void {
    this.playTone(440, 0.08, 'sine', 0.12, 0);
    this.playTone(660, 0.14, 'sine', 0.12, 0.07);
  }

  public playCollision(): void {
    this.playTone(110, 0.16, 'square', 0.09, 0);
    this.playTone(75, 0.2, 'sawtooth', 0.08, 0.05);
  }

  public playPunch(isHit = true): void {
    if (isHit) {
      this.playTone(145, 0.09, 'triangle', 0.16, 0);
      this.playTone(88, 0.11, 'sawtooth', 0.11, 0.02);
    } else {
      this.playTone(230, 0.05, 'sine', 0.05, 0);
    }
  }

  public playKickHit(): void {
    this.playTone(120, 0.12, 'sawtooth', 0.17, 0);
    this.playTone(68, 0.16, 'square', 0.1, 0.03);
  }

  public playLathiHit(): void {
    this.playTone(195, 0.08, 'square', 0.15, 0);
    this.playTone(115, 0.11, 'triangle', 0.12, 0.02);
  }

  public playGunshot(
    weaponId: 'pistol' | 'smg' | 'shotgun' | 'rifle' | string
  ): void {
    if (weaponId === 'shotgun') {
      this.playTone(120, 0.19, 'sawtooth', 0.22, 0);
      this.playTone(62, 0.24, 'square', 0.18, 0.015);
    } else if (weaponId === 'rifle') {
      this.playTone(210, 0.13, 'sawtooth', 0.18, 0);
      this.playTone(95, 0.15, 'square', 0.13, 0.01);
    } else if (weaponId === 'smg') {
      this.playTone(260, 0.08, 'sawtooth', 0.13, 0);
      this.playTone(130, 0.09, 'square', 0.09, 0.01);
    } else {
      this.playTone(220, 0.11, 'sawtooth', 0.16, 0);
      this.playTone(105, 0.12, 'triangle', 0.12, 0.012);
    }
  }

  public playReload(): void {
    this.playTone(340, 0.05, 'triangle', 0.09, 0);
    this.playTone(520, 0.07, 'triangle', 0.1, 0.14);
  }

  public playEmptyClick(): void {
    this.playTone(720, 0.03, 'square', 0.06, 0);
  }

  public playShopPurchase(): void {
    this.playTone(587, 0.08, 'triangle', 0.13, 0);
    this.playTone(880, 0.12, 'triangle', 0.14, 0.06);
  }

  public playCashPickup(): void {
    this.playTone(880, 0.08, 'triangle', 0.12, 0);
    this.playTone(1174, 0.12, 'triangle', 0.12, 0.06);
  }

  public playBusted(): void {
    this.playTone(392, 0.16, 'sawtooth', 0.11, 0);
    this.playTone(311, 0.18, 'sawtooth', 0.11, 0.14);
    this.playTone(233, 0.34, 'sawtooth', 0.12, 0.28);
  }

  public playUiClick(): void {
    this.playTone(620, 0.05, 'triangle', 0.08, 0);
  }
}

export const cityAudio = new CityAudioEngine();
