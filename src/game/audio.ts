// Synthesized retro 8-bit/16-bit Web Audio API sound effects & long-form evolving zone music (zero external audio files).

export type MusicMode = 'none' | 'title' | 'nexus' | 'realm' | 'dungeon';

export type SoundChannel =
  | 'master'
  | 'music'
  | 'shoot'
  | 'ability'
  | 'combat'
  | 'damage'
  | 'loot'
  | 'gather'
  | 'potions'
  | 'teleport';

export type SoundSettings = Record<SoundChannel, number>;

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  master: 80,
  music: 55,
  shoot: 65,
  ability: 75,
  combat: 70,
  damage: 80,
  loot: 85,
  gather: 75,
  potions: 80,
  teleport: 75,
};

const STORAGE_KEY = 'rop_sound_settings';

function clampPct(n: unknown, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function loadSavedSettings(): SoundSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SOUND_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Record<SoundChannel, unknown>>;
    return {
      master: clampPct(parsed.master, DEFAULT_SOUND_SETTINGS.master),
      music: clampPct(parsed.music, DEFAULT_SOUND_SETTINGS.music),
      shoot: clampPct(parsed.shoot, DEFAULT_SOUND_SETTINGS.shoot),
      ability: clampPct(parsed.ability, DEFAULT_SOUND_SETTINGS.ability),
      combat: clampPct(parsed.combat, DEFAULT_SOUND_SETTINGS.combat),
      damage: clampPct(parsed.damage, DEFAULT_SOUND_SETTINGS.damage),
      loot: clampPct(parsed.loot, DEFAULT_SOUND_SETTINGS.loot),
      gather: clampPct(parsed.gather, DEFAULT_SOUND_SETTINGS.gather),
      potions: clampPct(parsed.potions, DEFAULT_SOUND_SETTINGS.potions),
      teleport: clampPct(parsed.teleport, DEFAULT_SOUND_SETTINGS.teleport),
    };
  } catch {
    return { ...DEFAULT_SOUND_SETTINGS };
  }
}

class RetroAudio {
  private ctx: AudioContext | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private muted = false;
  private musicMuted = false;
  private settings: SoundSettings = loadSavedSettings();
  private musicMode: MusicMode = 'none';
  private musicTimer: number | null = null;
  private musicStep = 0;
  private lastShootTime = 0;
  private lastHitTime = 0;

  private persistSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicFilter = null;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.musicFilter) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1850;
      filter.Q.value = 0.6;
      filter.connect(this.ctx.destination);
      this.musicFilter = filter;
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
    this.ensureMusicLoop();
  }

  public getSoundSettings(): SoundSettings {
    return { ...this.settings };
  }

  public updateSoundSettings(partial: Partial<SoundSettings>): SoundSettings {
    const next: SoundSettings = { ...this.settings };
    (Object.keys(DEFAULT_SOUND_SETTINGS) as SoundChannel[]).forEach((key) => {
      if (partial[key] !== undefined) {
        next[key] = clampPct(partial[key], this.settings[key]);
      }
    });
    this.settings = next;
    this.persistSettings();
    if (next.master === 0 || next.music === 0) {
      this.stopMusicTimer();
    } else {
      this.ensureMusicLoop();
    }
    return { ...this.settings };
  }

  public resetSoundSettings(): SoundSettings {
    this.settings = { ...DEFAULT_SOUND_SETTINGS };
    this.persistSettings();
    this.ensureMusicLoop();
    return { ...this.settings };
  }

  public testSoundChannel(channel: SoundChannel) {
    this.unlock();
    switch (channel) {
      case 'master':
        this.playPotion();
        break;
      case 'music':
        this.playMusicNote('triangle', 392, 0.35, 0.035);
        this.playMusicNote('sine', 523.25, 0.45, 0.03);
        break;
      case 'shoot':
        this.lastShootTime = 0;
        this.playShoot();
        break;
      case 'ability':
        this.playSpellNova();
        break;
      case 'combat':
        this.lastHitTime = 0;
        this.playEnemyDie();
        break;
      case 'damage':
        this.playPlayerHurt();
        break;
      case 'loot':
        this.playGoldChaChing();
        break;
      case 'gather':
        this.playGather();
        break;
      case 'potions':
        this.playLevelUp();
        break;
      case 'teleport':
        this.playTeleport();
        break;
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopMusicTimer();
    } else {
      this.ensureMusicLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopMusicTimer();
    } else {
      this.ensureMusicLoop();
    }
    return this.muted;
  }

  public setMusicMuted(m: boolean) {
    this.musicMuted = m;
    if (m) {
      this.stopMusicTimer();
    } else {
      this.ensureMusicLoop();
    }
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMusicVolume(percent: number) {
    this.updateSoundSettings({ music: percent });
  }

  public setMusicMode(mode: MusicMode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.musicStep = 0;
    this.stopMusicTimer();
    this.ensureMusicLoop();
  }

  private stopMusicTimer() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private ensureMusicLoop() {
    if (
      this.muted ||
      this.musicMuted ||
      this.musicMode === 'none' ||
      this.settings.master <= 0 ||
      this.settings.music <= 0
    ) {
      this.stopMusicTimer();
      return;
    }
    if (this.musicTimer !== null) return;
    // Long-form pacing: ~2.3 to 2.9 minutes per cycle across 640-768 steps
    const stepMs =
      this.musicMode === 'nexus'
        ? 260
        : this.musicMode === 'title'
        ? 220
        : this.musicMode === 'realm'
        ? 195
        : 225;
    this.musicTimer = window.setInterval(() => this.tickMusic(), stepMs);
  }

  private getMusicGain(): number {
    return (this.settings.master / 100) * (this.settings.music / 100);
  }

  private getSfxGain(channel: Exclude<SoundChannel, 'master' | 'music'>): number {
    return (this.settings.master / 100) * (this.settings[channel] / 100);
  }

  private playMusicNote(
    type: OscillatorType,
    freq: number,
    duration: number,
    gainPeak: number,
    detune = 0
  ) {
    const musicVol = this.getMusicGain();
    if (this.muted || this.musicMuted || musicVol <= 0.005) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const filterCutoff =
      this.musicMode === 'nexus'
        ? 1950
        : this.musicMode === 'dungeon'
        ? 1450
        : 1750;
    if (this.musicFilter) {
      this.musicFilter.frequency.setTargetAtTime(filterCutoff, ctx.currentTime, 0.25);
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freq), now);
    if (detune !== 0) osc.detune.setValueAtTime(detune, now);
    const vol = Math.max(0.0005, gainPeak * musicVol * 1.15);
    const attack = Math.min(0.045, duration * 0.22);
    gain.gain.setValueAtTime(0.0004, now);
    gain.gain.linearRampToValueAtTime(vol, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + duration);
    osc.connect(gain);
    gain.connect(this.musicFilter ?? ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private tickMusic() {
    if (this.muted || this.musicMuted || this.musicMode === 'none') return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const step = this.musicStep++;

    if (this.musicMode === 'nexus') {
      // 640-step (~2m 46s) multi-movement Nexus sanctuary suite:
      // 10 distinct 64-step movements with gentle breathing phrases, harmonic shifts (C Maj -> A Min -> F Lyd -> G Mix -> C Maj), & ambient chimes.
      const cycle = step % 640;
      const section = Math.floor(cycle / 64); // 0..9
      const barStep = cycle % 64; // 0..63 (four 16-step bars)
      const inBar = cycle % 16;

      // Chord roots & fifths per 64-step movement
      const progRoots = [
        [130.81, 164.81, 174.61, 196.0], // 0: Dawn C - Em - F - G
        [130.81, 146.83, 164.81, 130.81], // 1: Courtyard C - Dm - Em - C
        [110.0, 130.81, 146.83, 164.81], // 2: Reflection Am - C - Dm - Em
        [174.61, 196.0, 164.81, 110.0], // 3: Fountain Garden F - G - Em - Am
        [146.83, 196.0, 130.81, 130.81], // 4: Quiet Rest Interlude Dm - G - C
        [164.81, 196.0, 220.0, 196.0], // 5: Guild Hall Promenade Em - G - Am - G
        [174.61, 146.83, 196.0, 130.81], // 6: Market Square F - Dm - G - C
        [130.81, 174.61, 220.0, 196.0], // 7: Triumph Rise C - F - Am - G
        [110.0, 174.61, 130.81, 146.83], // 8: Twilight Embers Am - F - C - Dm
        [130.81, 164.81, 174.61, 130.81], // 9: Peaceful Return C - Em - F - C
      ];
      const barIdx = Math.floor(barStep / 16);
      const root = progRoots[section][barIdx];

      // Section 4 and tail of section 9 are soft spacious interludes (less dense notes)
      const isSpacious = section === 4 || (section === 9 && barIdx >= 2);

      // Warm sustained pad root on bar changes
      if (inBar === 0) {
        this.playMusicNote('triangle', root, 2.2, 0.022);
        this.playMusicNote('sine', root * 1.5, 2.0, 0.014, 3);
      } else if (inBar === 8 && !isSpacious) {
        this.playMusicNote('triangle', root * 1.25, 1.3, 0.016);
      }

      // Evolving pentatonic/lydian melodies per section (with natural rests on '0')
      const melodies = [
        [523.25, 0, 587.33, 659.25, 0, 587.33, 523.25, 0, 392.0, 0, 440.0, 523.25, 0, 0, 493.88, 0],
        [659.25, 0, 587.33, 0, 523.25, 493.88, 440.0, 0, 392.0, 440.0, 523.25, 0, 587.33, 0, 0, 0],
        [440.0, 0, 523.25, 0, 587.33, 659.25, 0, 587.33, 523.25, 0, 440.0, 0, 392.0, 0, 0, 0],
        [349.23, 440.0, 523.25, 0, 587.33, 0, 523.25, 440.0, 392.0, 0, 493.88, 587.33, 659.25, 0, 0, 0],
        [0, 523.25, 0, 0, 659.25, 0, 0, 0, 587.33, 0, 0, 0, 392.0, 0, 0, 0],
        [587.33, 0, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 440.0, 0, 523.25, 587.33, 0, 523.25, 0, 0],
        [523.25, 587.33, 659.25, 0, 783.99, 0, 659.25, 0, 587.33, 523.25, 493.88, 0, 392.0, 0, 0, 0],
        [659.25, 0, 783.99, 880.0, 0, 783.99, 659.25, 0, 587.33, 659.25, 523.25, 0, 392.0, 0, 523.25, 0],
        [440.0, 0, 0, 523.25, 493.88, 0, 440.0, 392.0, 349.23, 0, 440.0, 0, 392.0, 0, 0, 0],
        [523.25, 0, 493.88, 0, 440.0, 0, 392.0, 0, 523.25, 0, 0, 0, 0, 0, 0, 0],
      ];
      const melNote = melodies[section][(inBar + barIdx * 3) % 16];
      if (melNote > 0 && !(isSpacious && inBar % 2 === 1)) {
        this.playMusicNote('sine', melNote, isSpacious ? 0.95 : 0.48, isSpacious ? 0.017 : 0.02);
      }

      // Subtle harp chime every few bars
      if (!isSpacious && inBar === 12 && section % 2 === 1) {
        this.playMusicNote('triangle', root * 3, 0.55, 0.011);
      }
      return;
    }

    if (this.musicMode === 'title' || this.musicMode === 'realm') {
      // 768-step (~2m 30s) sweeping 12-movement adventure & battle suite in D minor / F major / A minor
      // Alternates quiet exploration movements, rising marches, dramatic clashes, and solemn vistas.
      const cycle = step % 768;
      const section = Math.floor(cycle / 64); // 0..11
      const inSection = cycle % 64;
      const barIdx = Math.floor(inSection / 16);
      const inBar = cycle % 16;

      // Energy profile per movement: 0=quiet horizon, 1=steady march, 2=skirmish, 3=boss climax, 1=cool down
      const energyLevels = [0, 1, 1, 2, 1, 2, 3, 2, 0, 1, 2, 3];
      const energy = energyLevels[section];

      const bassTable = [
        [73.42, 73.42, 87.31, 65.41], // 0: Horizon (D - D - F - C)
        [73.42, 82.41, 87.31, 65.41], // 1: Stride (D - E - F - C)
        [65.41, 73.42, 87.31, 82.41], // 2: Lowlands Trail (C - D - F - E)
        [73.42, 77.78, 65.41, 69.3], // 3: First Clash (D - Eb - C - C#)
        [55.0, 65.41, 73.42, 82.41], // 4: Highland Mist (A - C - D - E)
        [73.42, 65.41, 87.31, 98.0], // 5: Mountain Ascent (D - C - F - G)
        [73.42, 77.78, 82.41, 98.0], // 6: Siege Peak (D - Eb - E - G)
        [87.31, 65.41, 73.42, 55.0], // 7: Aftermath Resolve (F - C - D - A)
        [73.42, 0, 65.41, 0], // 8: Quiet Sanctuary Rest
        [55.0, 73.42, 65.41, 87.31], // 9: Shadow Patrol (A - D - C - F)
        [73.42, 87.31, 98.0, 82.41], // 10: Charge to Citadel (D - F - G - E)
        [73.42, 77.78, 65.41, 73.42], // 11: Sovereign Finale (D - Eb - C - D)
      ];
      const bassRoot = bassTable[section][barIdx];

      // Deep foundational bass / drone
      if (bassRoot > 0) {
        if (inBar === 0 || (energy >= 2 && inBar === 8) || (energy === 3 && inBar % 4 === 0)) {
          this.playMusicNote(
            energy >= 2 ? 'sawtooth' : 'triangle',
            bassRoot,
            energy === 0 ? 1.4 : 0.45,
            0.018 + energy * 0.004,
            -4
          );
        }
      }

      // Soft atmospheric percussion instead of harsh ticking
      if (energy >= 1 && inBar % 4 === 0) {
        this.playMusicNote('sine', 56, 0.14, 0.022 + energy * 0.005);
      }
      if (energy >= 2 && inBar % 4 === 2) {
        this.playMusicNote('triangle', 98, 0.075, 0.016);
      }

      // Arpeggio / counter-motion during march & battle sections
      if (energy >= 1 && inBar % 2 === 0) {
        const arpOffset = [1, 1.5, 2, 1.5, 1.2, 1.5, 2, 1.2][(inBar / 2) % 8];
        const refBase = bassRoot > 0 ? bassRoot * 2 : 146.83;
        this.playMusicNote('triangle', refBase * arpOffset, 0.24, 0.013 + energy * 0.002, 3);
      }

      // Long melodic phrases that shift across the 12 sections
      const phrases = [
        [293.66, 0, 0, 349.23, 0, 329.63, 0, 0, 261.63, 0, 0, 293.66, 0, 0, 0, 0],
        [293.66, 0, 329.63, 349.23, 0, 440.0, 0, 392.0, 349.23, 0, 329.63, 0, 293.66, 0, 0, 0],
        [261.63, 0, 293.66, 0, 349.23, 392.0, 440.0, 0, 392.0, 0, 349.23, 329.63, 293.66, 0, 0, 0],
        [293.66, 311.13, 349.23, 0, 440.0, 0, 415.3, 349.23, 329.63, 0, 349.23, 293.66, 261.63, 0, 293.66, 0],
        [440.0, 0, 0, 392.0, 349.23, 0, 0, 329.63, 293.66, 0, 0, 261.63, 293.66, 0, 0, 0],
        [293.66, 0, 392.0, 440.0, 523.25, 0, 440.0, 392.0, 349.23, 0, 440.0, 0, 392.0, 329.63, 0, 0],
        [587.33, 0, 523.25, 440.0, 415.3, 0, 440.0, 523.25, 587.33, 0, 659.25, 587.33, 523.25, 0, 440.0, 0],
        [349.23, 0, 440.0, 0, 523.25, 0, 440.0, 392.0, 349.23, 0, 329.63, 0, 293.66, 0, 0, 0],
        [0, 293.66, 0, 0, 0, 349.23, 0, 0, 0, 329.63, 0, 0, 293.66, 0, 0, 0],
        [440.0, 0, 523.25, 0, 493.88, 440.0, 392.0, 0, 349.23, 0, 392.0, 440.0, 329.63, 0, 0, 0],
        [293.66, 349.23, 440.0, 0, 523.25, 587.33, 523.25, 0, 440.0, 392.0, 349.23, 0, 392.0, 440.0, 0, 0],
        [587.33, 0, 622.25, 587.33, 523.25, 440.0, 415.3, 0, 349.23, 440.0, 587.33, 0, 523.25, 440.0, 293.66, 0],
      ];
      const lead = phrases[section][(inBar + barIdx * 2) % 16];
      if (lead > 0) {
        this.playMusicNote(
          energy >= 2 ? 'sawtooth' : 'sine',
          lead,
          energy === 0 ? 0.72 : 0.34,
          this.musicMode === 'realm' ? 0.017 + energy * 0.003 : 0.015 + energy * 0.003,
          -3
        );
      }
      return;
    }

    if (this.musicMode === 'dungeon') {
      // 640-step (~2m 24s) 10-movement atmospheric dungeon exploration & dread theme
      const cycle = step % 640;
      const section = Math.floor(cycle / 64); // 0..9
      const inSection = cycle % 64;
      const barIdx = Math.floor(inSection / 16);
      const inBar = cycle % 16;

      const tensionLevels = [0, 1, 1, 2, 0, 2, 3, 1, 2, 3];
      const tension = tensionLevels[section];

      const drones = [
        [98.0, 98.0, 103.83, 92.5], // G - G - Ab - F#
        [87.31, 92.5, 98.0, 82.41],
        [103.83, 98.0, 87.31, 77.78],
        [98.0, 110.0, 103.83, 92.5],
        [73.42, 0, 77.78, 0], // Quiet dark corridor pause
        [98.0, 92.5, 87.31, 103.83],
        [92.5, 103.83, 116.54, 98.0],
        [87.31, 82.41, 77.78, 73.42],
        [98.0, 103.83, 110.0, 92.5],
        [98.0, 92.5, 103.83, 73.42],
      ];
      const drone = drones[section][barIdx];

      if (drone > 0 && (inBar === 0 || (tension >= 2 && inBar === 8))) {
        this.playMusicNote('sawtooth', drone * 0.75, 1.35, 0.017 + tension * 0.003, -7);
      }

      // Eerie pulsing heartbeat only during tense sections
      if (inBar === 0 || (tension >= 2 && inBar === 6) || (tension === 3 && inBar % 4 === 2)) {
        this.playMusicNote('sine', 52 + tension * 3, 0.14, 0.022 + tension * 0.004);
      }

      const motifs = [
        [196.0, 0, 0, 207.65, 0, 0, 185.0, 0, 0, 0, 196.0, 0, 0, 0, 0, 0],
        [196.0, 0, 233.08, 0, 277.18, 0, 261.63, 0, 207.65, 0, 196.0, 0, 185.0, 0, 0, 0],
        [293.66, 0, 277.18, 0, 246.94, 0, 207.65, 0, 196.0, 0, 0, 233.08, 207.65, 0, 0, 0],
        [196.0, 207.65, 277.18, 0, 293.66, 0, 277.18, 207.65, 185.0, 0, 196.0, 0, 246.94, 0, 0, 0],
        [0, 392.0, 0, 0, 0, 0, 415.3, 0, 0, 0, 369.99, 0, 0, 0, 0, 0],
        [233.08, 0, 261.63, 277.18, 0, 261.63, 233.08, 0, 207.65, 0, 185.0, 196.0, 0, 277.18, 0, 0],
        [392.0, 0, 415.3, 392.0, 369.99, 0, 392.0, 466.16, 415.3, 0, 369.99, 311.13, 293.66, 0, 0, 0],
        [261.63, 0, 246.94, 0, 207.65, 0, 196.0, 0, 174.61, 0, 185.0, 0, 146.83, 0, 0, 0],
        [196.0, 0, 277.18, 261.63, 0, 233.08, 207.65, 0, 196.0, 246.94, 277.18, 0, 293.66, 0, 0, 0],
        [392.0, 0, 466.16, 415.3, 392.0, 0, 369.99, 311.13, 293.66, 0, 277.18, 207.65, 196.0, 0, 0, 0],
      ];
      const m = motifs[section][(inBar + barIdx * 3) % 16];
      if (m > 0) {
        this.playMusicNote('triangle', m, 0.42, 0.017 + tension * 0.003, step % 2 === 0 ? 7 : -7);
      }

      if (tension >= 2 && inBar === 10 && barIdx % 2 === 1) {
        this.playMusicNote('sine', 554.37, 0.48, 0.009 + tension * 0.002, 10);
      }
    }
  }

  private playTone(
    channel: Exclude<SoundChannel, 'master' | 'music'>,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number,
    delay = 0
  ) {
    const chGain = this.getSfxGain(channel);
    if (this.muted || chGain <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    const peak = Math.max(0.001, gainPeak * chGain);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  public playShoot() {
    const nowMs = performance.now();
    if (nowMs - this.lastShootTime < 55) return;
    this.lastShootTime = nowMs;
    this.playTone('shoot', 'square', 680, 260, 0.07, 0.055);
  }

  public playSpellNova() {
    this.playTone('ability', 'sawtooth', 260, 880, 0.14, 0.09, 0);
    this.playTone('ability', 'square', 720, 180, 0.24, 0.08, 0.05);
    this.playTone('ability', 'triangle', 1040, 320, 0.26, 0.08, 0.08);
  }

  public playEnemyHit() {
    const nowMs = performance.now();
    if (nowMs - this.lastHitTime < 35) return;
    this.lastHitTime = nowMs;
    this.playTone('combat', 'triangle', 220, 95, 0.055, 0.065);
  }

  public playPlayerHurt() {
    this.playTone('damage', 'sawtooth', 165, 58, 0.14, 0.13);
    this.playTone('damage', 'square', 110, 48, 0.14, 0.08);
  }

  public playEnemyDie() {
    this.playTone('combat', 'square', 300, 90, 0.12, 0.085);
    this.playTone('combat', 'triangle', 480, 140, 0.15, 0.065, 0.04);
  }

  public playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone('potions', 'square', f, f * 1.01, 0.14, 0.085, idx * 0.08);
      this.playTone('potions', 'triangle', f * 0.5, f * 0.5, 0.16, 0.065, idx * 0.08);
    });
  }

  public playLootDrop(rare: boolean) {
    if (rare) {
      this.playTone('loot', 'sine', 784, 784, 0.1, 0.1, 0);
      this.playTone('loot', 'sine', 1046.5, 1046.5, 0.12, 0.1, 0.08);
      this.playTone('loot', 'sine', 1318.5, 1318.5, 0.22, 0.11, 0.16);
    } else {
      this.playTone('loot', 'triangle', 520, 740, 0.09, 0.065);
    }
  }

  public playGoldChaChing() {
    this.playTone('loot', 'triangle', 1174.66, 1318.51, 0.065, 0.105, 0);
    this.playTone('loot', 'sine', 1760.0, 2093.0, 0.18, 0.115, 0.065);
    this.playTone('loot', 'triangle', 2637.02, 2637.02, 0.2, 0.065, 0.08);
  }

  public playGather() {
    this.playTone('gather', 'triangle', 340, 520, 0.08, 0.075, 0);
    this.playTone('gather', 'sine', 660, 880, 0.1, 0.065, 0.05);
  }

  public playPotion() {
    this.playTone('potions', 'sine', 420, 860, 0.12, 0.085);
    this.playTone('potions', 'triangle', 620, 1040, 0.12, 0.065, 0.05);
  }

  public playTeleport() {
    this.playTone('teleport', 'sine', 300, 1200, 0.2, 0.095);
    this.playTone('teleport', 'triangle', 600, 1600, 0.2, 0.065, 0.05);
  }

  public playDeath() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      this.playTone('damage', 'sawtooth', f, f * 0.94, 0.22, 0.095, idx * 0.15);
    });
  }

  public playWallBreak() {
    this.playTone('combat', 'sawtooth', 140, 48, 0.18, 0.11, 0);
    this.playTone('combat', 'square', 95, 36, 0.22, 0.09, 0.04);
    this.playTone('combat', 'triangle', 190, 72, 0.15, 0.07, 0.08);
  }

  public playCrateTick() {
    this.playTone('loot', 'triangle', 880, 540, 0.035, 0.055, 0);
  }

  public playCrateJackpot(grand: boolean) {
    // Celebratory multi-voice musical jackpot fanfare!
    const melody = grand
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((freq, idx) => {
      const delay = idx * 0.075;
      this.playTone('loot', 'triangle', freq, freq * 1.01, 0.22, 0.1, delay);
      this.playTone('loot', 'sine', freq * 0.5, freq * 0.5, 0.24, 0.07, delay);
    });
    const finaleDelay = melody.length * 0.075;
    this.playTone('loot', 'sine', 1046.5, 1046.5, 0.55, 0.11, finaleDelay);
    this.playTone('loot', 'triangle', 1318.51, 1318.51, 0.55, 0.09, finaleDelay);
    this.playTone('loot', 'sine', 1567.98, 1567.98, 0.6, 0.09, finaleDelay);
  }
}

export const retroAudio = new RetroAudio();
