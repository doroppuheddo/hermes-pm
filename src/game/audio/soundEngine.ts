export type SfxType =
  | 'blip'
  | 'confirm'
  | 'bump'
  | 'jump'
  | 'alert'
  | 'hit'
  | 'super_hit'
  | 'orb_throw'
  | 'orb_shake'
  | 'catch'
  | 'heal'
  | 'level_up'
  | 'faint'
  | 'badge'
  | 'grass_step'
  | 'shrink'
  | 'grow'
  | 'unlock'
  | 'switch'
  | 'horn'
  | 'ring'
  | 'snip';

export type MusicTheme = 'NONE' | 'TITLE' | 'OVERWORLD' | 'BATTLE' | 'GYM' | 'MANOR';

const NOTE: Record<string, number> = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5,
};

const THEMES: Record<Exclude<MusicTheme, 'NONE'>, { tempoMs: number; lead: string[]; bass: string[] }> = {
  TITLE: {
    tempoMs: 220,
    lead: ['G4', 'C5', 'E5', 'G5', 'A5', 'G5', 'E5', 'C5', 'D5', 'F5', 'A5', 'G5', 'E5', 'D5', 'C5', '-'],
    bass: ['C3', 'G3', 'E3', 'G3', 'F3', 'C4', 'G3', 'D4', 'G3', 'B3', 'F3', 'D4', 'C3', 'G3', 'C4', '-'],
  },
  OVERWORLD: {
    tempoMs: 210,
    lead: ['E5', 'G5', 'A5', 'E5', 'G5', '-', 'D5', 'F5', 'E5', 'C5', 'D5', 'G5', 'E5', '-', 'C5', '-'],
    bass: ['C3', 'G3', 'A3', 'E3', 'F3', 'C4', 'G3', 'D4', 'C3', 'G3', 'F3', 'D4', 'C3', 'G3', 'C4', 'G3'],
  },
  BATTLE: {
    tempoMs: 155,
    lead: ['E5', 'G5', 'B5', 'A5', 'G5', 'E5', 'D5', 'E5', 'F5', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5', 'G5'],
    bass: ['C3', 'G3', 'C3', 'G3', 'F3', 'C4', 'G3', 'D4', 'F3', 'C4', 'G3', 'D4', 'C3', 'G3', 'C3', 'G3'],
  },
  GYM: {
    tempoMs: 185,
    lead: ['D5', 'F5', 'A5', 'G5', 'F5', 'E5', 'D5', '-', 'E5', 'G5', 'B5', 'A5', 'G5', 'F5', 'E5', '-'],
    bass: ['D3', 'A3', 'D3', 'A3', 'G3', 'D4', 'A3', 'E4', 'C3', 'G3', 'G3', 'D4', 'A3', 'E4', 'D3', 'A3'],
  },
  MANOR: {
    tempoMs: 260,
    lead: ['A4', 'C5', 'E5', '-', 'F5', 'E5', 'D5', 'C5', 'B4', 'D5', 'G5', '-', 'E5', '-', 'A4', '-'],
    bass: ['A3', '-', 'E3', '-', 'D3', '-', 'A3', '-', 'G3', '-', 'B3', '-', 'E3', '-', 'A3', '-'],
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicMuted = false;
  private currentTheme: MusicTheme = 'NONE';
  private step = 0;
  private timer: number | null = null;

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopMusicLoop();
    } else if (this.currentTheme !== 'NONE' && !this.musicMuted) {
      this.startMusicLoop();
    }
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    if (this.musicMuted) {
      this.stopMusicLoop();
    } else if (!this.muted && this.currentTheme !== 'NONE') {
      this.startMusicLoop();
    }
    return this.musicMuted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.055,
    delay = 0,
    slideTo?: number
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playSfx(sfx: SfxType): void {
    this.unlock();
    if (this.muted) return;

    switch (sfx) {
      case 'blip':
        this.playTone(760, 0.045, 'triangle', 0.055);
        break;
      case 'confirm':
        this.playTone(660, 0.05, 'triangle', 0.06, 0);
        this.playTone(990, 0.08, 'triangle', 0.06, 0.05);
        break;
      case 'bump':
        this.playTone(150, 0.08, 'triangle', 0.07, 0, 95);
        break;
      case 'jump':
        this.playTone(320, 0.14, 'triangle', 0.055, 0, 640);
        break;
      case 'alert':
        this.playTone(880, 0.07, 'triangle', 0.075, 0);
        this.playTone(1174, 0.14, 'triangle', 0.075, 0.07);
        break;
      case 'hit':
        this.playTone(240, 0.11, 'square', 0.05, 0, 95);
        break;
      case 'super_hit':
        this.playTone(340, 0.07, 'square', 0.055, 0, 140);
        this.playTone(580, 0.14, 'triangle', 0.07, 0.05, 130);
        break;
      case 'orb_throw':
        this.playTone(360, 0.18, 'triangle', 0.065, 0, 920);
        break;
      case 'orb_shake':
        this.playTone(280, 0.07, 'triangle', 0.055, 0, 360);
        break;
      case 'catch':
        this.playTone(523, 0.09, 'triangle', 0.07, 0);
        this.playTone(659, 0.09, 'triangle', 0.07, 0.1);
        this.playTone(784, 0.09, 'triangle', 0.07, 0.2);
        this.playTone(1046, 0.25, 'triangle', 0.08, 0.3);
        break;
      case 'heal':
        this.playTone(523, 0.11, 'triangle', 0.075, 0);
        this.playTone(587, 0.11, 'triangle', 0.075, 0.12);
        this.playTone(659, 0.11, 'triangle', 0.075, 0.24);
        this.playTone(784, 0.28, 'triangle', 0.085, 0.36);
        break;
      case 'level_up':
        this.playTone(523, 0.08, 'triangle', 0.07, 0);
        this.playTone(659, 0.08, 'triangle', 0.07, 0.09);
        this.playTone(784, 0.08, 'triangle', 0.07, 0.18);
        this.playTone(1046, 0.26, 'triangle', 0.08, 0.27);
        break;
      case 'faint':
        this.playTone(360, 0.25, 'triangle', 0.06, 0, 110);
        break;
      case 'badge':
        [523, 659, 784, 1046, 987, 1046].forEach((n, idx) => {
          this.playTone(n, idx === 5 ? 0.45 : 0.11, 'triangle', 0.08, idx * 0.12);
        });
        break;
      case 'grass_step':
        this.playTone(220, 0.045, 'triangle', 0.03, 0, 140);
        break;
      case 'shrink':
        this.playTone(980, 0.09, 'triangle', 0.075, 0, 520);
        this.playTone(680, 0.1, 'triangle', 0.07, 0.08, 330);
        this.playTone(460, 0.12, 'sine', 0.07, 0.16, 240);
        break;
      case 'grow':
        this.playTone(260, 0.09, 'triangle', 0.07, 0, 520);
        this.playTone(440, 0.1, 'triangle', 0.075, 0.08, 820);
        this.playTone(660, 0.14, 'triangle', 0.08, 0.16, 1046);
        break;
      case 'unlock':
        this.playTone(587, 0.06, 'square', 0.045, 0);
        this.playTone(880, 0.08, 'triangle', 0.07, 0.06);
        this.playTone(1174, 0.16, 'triangle', 0.08, 0.13);
        break;
      case 'switch':
        this.playTone(440, 0.05, 'triangle', 0.06, 0);
        this.playTone(659, 0.08, 'triangle', 0.07, 0.05);
        break;
      case 'horn':
        this.playTone(349, 0.08, 'square', 0.045, 0);
        this.playTone(440, 0.16, 'square', 0.045, 0.1);
        break;
      case 'ring':
        this.playTone(988, 0.06, 'triangle', 0.065, 0);
        this.playTone(784, 0.06, 'triangle', 0.065, 0.07);
        this.playTone(988, 0.06, 'triangle', 0.065, 0.16);
        this.playTone(784, 0.09, 'triangle', 0.065, 0.23);
        break;
      case 'snip':
        this.playTone(1120, 0.045, 'square', 0.04, 0, 520);
        this.playTone(1240, 0.05, 'square', 0.04, 0.07, 480);
        break;
    }
  }

  public setMusicTheme(theme: MusicTheme): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.step = 0;
    this.stopMusicLoop();
    if (theme !== 'NONE' && !this.muted && !this.musicMuted) {
      this.startMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.timer !== null || this.currentTheme === 'NONE' || typeof window === 'undefined') return;
    const cfg = THEMES[this.currentTheme];
    this.timer = window.setInterval(() => {
      if (this.muted || this.musicMuted || !this.ctx || this.ctx.state !== 'running') return;
      const leadNote = cfg.lead[this.step % cfg.lead.length];
      const bassNote = cfg.bass[this.step % cfg.bass.length];
      if (leadNote !== '-' && NOTE[leadNote]) {
        this.playTone(NOTE[leadNote], (cfg.tempoMs / 1000) * 0.85, 'triangle', 0.032);
      }
      if (bassNote !== '-' && NOTE[bassNote]) {
        this.playTone(NOTE[bassNote], (cfg.tempoMs / 1000) * 0.9, 'sine', 0.028);
      }
      this.step++;
    }, cfg.tempoMs);
  }

  private stopMusicLoop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
