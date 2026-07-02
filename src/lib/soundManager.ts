/**
 * SoundManager — Subtle audio feedback for key moments
 *
 * Uses Web Audio API for zero-dependency, instant sounds.
 * No external audio files — everything is synthesized.
 *
 * Sounds:
 *   - buttonClick: Subtle click on button press
 *   - success: Gentle chime for success states
 *   - error: Soft buzz for errors
 *   - wattMessage: Delicate bell when Watt responds
 *   - milestone: Celebratory ascending chime
 *   - notification: Soft ping for notifications
 *   - toggle: Tiny click for toggles
 *   - hover: Subtle whoosh for hover (optional)
 *
 * All sounds respect prefers-reduced-motion and have a master mute toggle.
 */

export type SoundName =
  | "buttonClick"
  | "success"
  | "error"
  | "wattMessage"
  | "milestone"
  | "notification"
  | "toggle"
  | "hover";

interface SoundConfig {
  frequency: number;
  duration: number;
  type: "sine" | "square" | "sawtooth" | "triangle";
  volume: number;
  decay: number;
  harmonics?: number[];
}

const SOUND_CONFIGS: Record<SoundName, SoundConfig> = {
  buttonClick: { frequency: 800, duration: 0.03, type: "sine", volume: 0.04, decay: 0.01 },
  success: { frequency: 523, duration: 0.15, type: "sine", volume: 0.06, decay: 0.08, harmonics: [784, 1047] },
  error: { frequency: 200, duration: 0.2, type: "sawtooth", volume: 0.03, decay: 0.1 },
  wattMessage: { frequency: 880, duration: 0.12, type: "sine", volume: 0.05, decay: 0.06, harmonics: [1100] },
  milestone: { frequency: 440, duration: 0.4, type: "sine", volume: 0.07, decay: 0.15, harmonics: [554, 659, 880] },
  notification: { frequency: 660, duration: 0.1, type: "sine", volume: 0.04, decay: 0.05 },
  toggle: { frequency: 600, duration: 0.02, type: "sine", volume: 0.03, decay: 0.01 },
  hover: { frequency: 300, duration: 0.04, type: "sine", volume: 0.015, decay: 0.02 },
};

class SoundManager {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private reducedMotion = false;
  private initPromise: Promise<void> | null = null;

  constructor() {
    // Check reduced motion preference
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
      this.reducedMotion = e.matches;
    });

    // Load saved preference
    try {
      const saved = localStorage.getItem("offgrid_sound_enabled");
      if (saved !== null) this.enabled = saved === "true";
    } catch { /* ignore */ }
  }

  private async init(): Promise<void> {
    if (this.ctx && this.ctx.state !== "closed") return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        this.ctx = new AudioContext();
        if (this.ctx.state === "suspended") {
          await this.ctx.resume();
        }
      } catch {
        this.ctx = null;
      }
    })();

    return this.initPromise;
  }

  isEnabled(): boolean {
    return this.enabled && !this.reducedMotion;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    try {
      localStorage.setItem("offgrid_sound_enabled", String(enabled));
    } catch { /* ignore */ }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) this.play("toggle");
  }

  async play(name: SoundName) {
    if (!this.enabled || this.reducedMotion) return;
    await this.init();
    if (!this.ctx) return;

    const config = SOUND_CONFIGS[name];
    if (!config) return;

    const now = this.ctx.currentTime;
    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(config.volume, now);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + config.duration + config.decay);
    masterGain.connect(this.ctx.destination);

    // Main oscillator
    const osc = this.ctx.createOscillator();
    osc.type = config.type;
    osc.frequency.setValueAtTime(config.frequency, now);
    osc.connect(masterGain);
    osc.start(now);
    osc.stop(now + config.duration + config.decay);

    // Harmonics for richer sound
    if (config.harmonics) {
      config.harmonics.forEach((freq, i) => {
        const harmOsc = this.ctx!.createOscillator();
        harmOsc.type = "sine";
        harmOsc.frequency.setValueAtTime(freq, now);
        const harmGain = this.ctx!.createGain();
        harmGain.gain.setValueAtTime(config.volume * 0.3 * (1 - i * 0.2), now);
        harmGain.gain.exponentialRampToValueAtTime(0.001, now + config.duration * 0.8 + config.decay);
        harmOsc.connect(harmGain);
        harmGain.connect(this.ctx!.destination);
        harmOsc.start(now);
        harmOsc.stop(now + config.duration * 0.8 + config.decay);
      });
    }
  }

  // Play a sequence of sounds (for milestones)
  async playSequence(names: SoundName[], delayMs = 150) {
    for (const name of names) {
      await this.play(name);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

export const soundManager = new SoundManager();

// Convenience hook for components
export function useSound() {
  return {
    play: (name: SoundName) => soundManager.play(name),
    playSequence: (names: SoundName[], delayMs?: number) => soundManager.playSequence(names, delayMs),
    isEnabled: () => soundManager.isEnabled(),
    toggle: () => soundManager.toggle(),
  };
}