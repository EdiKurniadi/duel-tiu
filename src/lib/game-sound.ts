/**
 * Web Audio API Sound Synthesizer untuk Game Duel TIU / LesinAja
 * Berjalan offline tanpa memerlukan aset suara eksternal.
 * Warna suara modern (sine + filtered triangle, click-free envelope).
 */

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let soundVolume = 0.8;

const VOLUME_STORAGE_KEY = "duel_tiu_sound_vol";

export interface RevealSoundParams {
  isCorrect: boolean;
  timedOut?: boolean;
  isFast?: boolean;
  beatOpponent?: boolean;
  streakCount: number; // 1..5+ jawaban benar beruntun dalam match ini
  pointsEarned: number;
}

export interface MatchOutcomeSoundParams {
  outcome: "win" | "draw" | "loss";
  isPerfect?: boolean;
  tierUp?: boolean;
}

export function getSoundVolume(): number {
  if (typeof window === "undefined") return soundVolume;
  try {
    const saved = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (saved !== null) {
      const parsed = Number(saved);
      if (Number.isFinite(parsed)) return Math.max(0, Math.min(1, parsed));
    }
  } catch {
    // fallback
  }
  return soundVolume;
}

export function setSoundVolume(vol: number): void {
  soundVolume = Math.max(0, Math.min(1, vol));
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(soundVolume));
    } catch {
      // fallback
    }
  }
  if (bgmMasterGain && audioCtx) {
    try {
      const target = Math.max(0.0001, bgmBaseGainLevel * soundVolume);
      bgmMasterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.05);
    } catch {
      // safe ignore
    }
  }
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const saved = window.localStorage.getItem("lesinaja.game.sound");
    if (saved !== null) return saved === "true";
  } catch {
    // fallback
  }
  return soundEnabled;
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  if (!enabled) {
    stopBackgroundMusic();
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem("lesinaja.game.sound", String(enabled));
    } catch {
      // fallback
    }
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getReadyAudio(): { ctx: AudioContext; vol: number } | null {
  if (!isSoundEnabled()) return null;
  const vol = getSoundVolume();
  if (vol <= 0) return null;
  const ctx = getAudioContext();
  if (!ctx) return null;
  return { ctx, vol };
}

interface ToneOpts {
  freq: number;
  endFreq?: number;
  type?: OscillatorType;
  start: number;
  duration: number;
  peak: number;
  attack?: number;
  lowpassHz?: number;
}

/**
 * Helper nada modern bebas-klik (soft attack + exponential decay + optional lowpass).
 */
function playTone(ctx: AudioContext, dest: AudioNode, opts: ToneOpts): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const attack = Math.min(opts.attack ?? 0.008, opts.duration * 0.4);
  const stopAt = opts.start + opts.duration + 0.015;

  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(opts.freq, opts.start);
  if (typeof opts.endFreq === "number" && opts.endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, opts.start + opts.duration);
  }

  gain.gain.setValueAtTime(0.0001, opts.start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.peak), opts.start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  if (typeof opts.lowpassHz === "number" && opts.lowpassHz > 0) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(opts.lowpassHz, opts.start);
    filter.Q.setValueAtTime(0.7, opts.start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(dest);
  osc.start(opts.start);
  osc.stop(stopAt);
}

function semitoneFreq(baseHz: number, semitones: number): number {
  return baseHz * Math.pow(2, semitones / 12);
}

// =========================================================================
// EFEK SUARA INTERAKSI, MATCH, COUNTDOWN & REVEAL (MODERN UI AUDIO)
// =========================================================================

/**
 * Click/thock taktil ~32ms saat pemain mengunci jawaban (A–D)
 */
export function playLockAnswerSound(): void {
  const ready = getReadyAudio();
  if (!ready) return;
  const { ctx, vol } = ready;

  try {
    const now = ctx.currentTime;
    // Body thock pendek (seperti bidak catur / mechanical key)
    playTone(ctx, ctx.destination, {
      freq: 265,
      endFreq: 145,
      type: "triangle",
      start: now,
      duration: 0.036,
      peak: 0.14 * vol,
      attack: 0.003,
      lowpassHz: 950,
    });
    // Crisp tap halus
    playTone(ctx, ctx.destination, {
      freq: 980,
      endFreq: 760,
      type: "sine",
      start: now,
      duration: 0.022,
      peak: 0.045 * vol,
      attack: 0.002,
    });
  } catch {
    // Safe ignore
  }
}

/**
 * Ping halus saat lawan selesai menjawab (tidak mengganggu fokus pemain)
 */
export function playOpponentDoneSound(): void {
  const ready = getReadyAudio();
  if (!ready) return;
  const { ctx, vol } = ready;

  try {
    const now = ctx.currentTime;
    const freqs = [880, 1174.66]; // A5 -> D6 soft tap
    freqs.forEach((freq, idx) => {
      playTone(ctx, ctx.destination, {
        freq,
        type: "sine",
        start: now + idx * 0.055,
        duration: 0.11,
        peak: 0.055 * vol,
        attack: 0.006,
      });
    });
  } catch {
    // Safe ignore
  }
}

/**
 * Pop ringan saat mengirim / menerima quick reaction
 */
export function playReactionSound(): void {
  const ready = getReadyAudio();
  if (!ready) return;
  const { ctx, vol } = ready;

  try {
    const now = ctx.currentTime;
    playTone(ctx, ctx.destination, {
      freq: 520,
      endFreq: 760,
      type: "sine",
      start: now,
      duration: 0.085,
      peak: 0.07 * vol,
      attack: 0.005,
    });
  } catch {
    // Safe ignore
  }
}

/**
 * Chime dua nada tegas saat lawan ditemukan / teman bergabung ke ruang
 */
export function playMatchFoundSound(): void {
  const ready = getReadyAudio();
  if (!ready) return;
  const { ctx, vol } = ready;

  try {
    duckBackgroundMusic(0.6);
    const now = ctx.currentTime;
    // G5 + subtle D5 undertone -> D6 bright ring
    playTone(ctx, ctx.destination, {
      freq: 587.33, // D5
      type: "triangle",
      start: now,
      duration: 0.16,
      peak: 0.05 * vol,
      attack: 0.006,
      lowpassHz: 1800,
    });
    playTone(ctx, ctx.destination, {
      freq: 783.99, // G5
      type: "sine",
      start: now,
      duration: 0.18,
      peak: 0.12 * vol,
      attack: 0.006,
    });
    playTone(ctx, ctx.destination, {
      freq: 1174.66, // D6
      type: "sine",
      start: now + 0.095,
      duration: 0.34,
      peak: 0.13 * vol,
      attack: 0.007,
    });
    playTone(ctx, ctx.destination, {
      freq: 587.33, // D5 warm base
      type: "triangle",
      start: now + 0.095,
      duration: 0.3,
      peak: 0.045 * vol,
      attack: 0.008,
      lowpassHz: 1500,
    });
  } catch {
    // Safe ignore
  }
}

/**
 * Cue lembut saat soal baru dibuka
 */
export function playRoundStartSound(roundIdx: number): void {
  const ready = getReadyAudio();
  if (!ready) return;
  const { ctx, vol } = ready;

  try {
    const now = ctx.currentTime;
    if (roundIdx === 0) {
      // Ronde pertama: 2 nada lembut naik
      playTone(ctx, ctx.destination, {
        freq: 440,
        type: "triangle",
        start: now,
        duration: 0.09,
        peak: 0.05 * vol,
        attack: 0.005,
        lowpassHz: 1400,
      });
      playTone(ctx, ctx.destination, {
        freq: 554.37,
        type: "sine",
        start: now + 0.06,
        duration: 0.14,
        peak: 0.055 * vol,
        attack: 0.006,
      });
    } else {
      // Ronde 2..5: cue transisi super lembut
      playTone(ctx, ctx.destination, {
        freq: 493.88,
        endFreq: 587.33,
        type: "sine",
        start: now,
        duration: 0.09,
        peak: 0.04 * vol,
        attack: 0.006,
      });
    }
  } catch {
    // Safe ignore
  }
}

/**
 * Detak woodblock halus di 5 detik terakhir (pitch & presence naik tipis di detik 2 & 1)
 */
export function playCountdownTickSound(secondsLeft: number): void {
  const ready = getReadyAudio();
  if (!ready) return;
  const { ctx, vol } = ready;

  try {
    const now = ctx.currentTime;
    const isUrgent = secondsLeft <= 2;
    const freq = secondsLeft <= 1 ? 1020 : secondsLeft === 2 ? 900 : 760;
    const peak = (isUrgent ? 0.085 : 0.055) * vol;

    playTone(ctx, ctx.destination, {
      freq,
      endFreq: freq * 0.68,
      type: "triangle",
      start: now,
      duration: 0.034,
      peak,
      attack: 0.002,
      lowpassHz: isUrgent ? 2100 : 1500,
    });
  } catch {
    // Safe ignore
  }
}

/**
 * Audio reveal jawaban berlapis & kontekstual:
 * 1) Soft reveal snap (~35ms)
 * 2) Nada hasil kontekstual (escalating streak pentatonik / speed sparkle / warm thud / timeout double-drop)
 * 3) Micro score ticks saat poin bertambah
 */
export function playRevealSound(params: RevealSoundParams): void {
  const ready = getReadyAudio();
  if (!ready) return;
  const { ctx, vol } = ready;

  try {
    duckBackgroundMusic(0.75);
    const now = ctx.currentTime;

    // 1. Aksen pembuka (reveal snap ~35ms)
    playTone(ctx, ctx.destination, {
      freq: 380,
      endFreq: 560,
      type: "triangle",
      start: now,
      duration: 0.035,
      peak: 0.06 * vol,
      attack: 0.003,
      lowpassHz: 1400,
    });

    const t = now + 0.045;

    if (params.isCorrect) {
      // Escalating pitch per streak (pentatonik C mayor: C5, D5, E5, G5, A5)
      const pentatonicOffsets = [0, 2, 4, 7, 9];
      const idx = Math.max(0, Math.min(pentatonicOffsets.length - 1, Math.max(1, params.streakCount) - 1));
      const rootHz = semitoneFreq(523.25, pentatonicOffsets[idx]);

      if (params.isFast || params.beatOpponent) {
        // Benar + cepat / unggul dari lawan: triad mayor cerah + sparkle oktaf atas
        const thirdHz = semitoneFreq(rootHz, 4);
        const fifthHz = semitoneFreq(rootHz, 7);
        const octaveHz = semitoneFreq(rootHz, 12);

        playTone(ctx, ctx.destination, {
          freq: rootHz,
          type: "triangle",
          start: t,
          duration: 0.19,
          peak: 0.11 * vol,
          attack: 0.006,
          lowpassHz: 2400,
        });
        playTone(ctx, ctx.destination, {
          freq: thirdHz,
          type: "sine",
          start: t + 0.05,
          duration: 0.22,
          peak: 0.115 * vol,
          attack: 0.006,
        });
        playTone(ctx, ctx.destination, {
          freq: fifthHz,
          type: "sine",
          start: t + 0.1,
          duration: 0.3,
          peak: 0.125 * vol,
          attack: 0.007,
        });
        // Sparkle halus
        playTone(ctx, ctx.destination, {
          freq: octaveHz,
          type: "sine",
          start: t + 0.135,
          duration: 0.26,
          peak: 0.05 * vol,
          attack: 0.008,
        });
      } else {
        // Benar tapi kalah cepat dari lawan: 2 nada fifth hangat & kalem
        const fifthHz = semitoneFreq(rootHz, 7);
        playTone(ctx, ctx.destination, {
          freq: rootHz,
          type: "sine",
          start: t,
          duration: 0.16,
          peak: 0.095 * vol,
          attack: 0.008,
        });
        playTone(ctx, ctx.destination, {
          freq: fifthHz,
          type: "sine",
          start: t + 0.065,
          duration: 0.24,
          peak: 0.09 * vol,
          attack: 0.008,
        });
      }

      // 3. Mikro-efek tambah poin (score counter ticks)
      if (params.pointsEarned > 0) {
        const tickStart = now + 0.175;
        [1046.5, 1174.66, 1318.51].forEach((freq, i) => {
          playTone(ctx, ctx.destination, {
            freq,
            type: "sine",
            start: tickStart + i * 0.045,
            duration: 0.045,
            peak: 0.028 * vol,
            attack: 0.003,
          });
        });
      }
    } else if (params.timedOut) {
      // Waktu habis: gentle double-drop wood tone (E4 -> B3)
      playTone(ctx, ctx.destination, {
        freq: 329.63,
        type: "triangle",
        start: t,
        duration: 0.13,
        peak: 0.11 * vol,
        attack: 0.006,
        lowpassHz: 700,
      });
      playTone(ctx, ctx.destination, {
        freq: 246.94,
        endFreq: 215,
        type: "triangle",
        start: t + 0.11,
        duration: 0.22,
        peak: 0.115 * vol,
        attack: 0.006,
        lowpassHz: 620,
      });
    } else {
      // Salah jawab: warm muted double-thud (G3 -> E3), tenang & tidak menyiksa
      playTone(ctx, ctx.destination, {
        freq: 196.0,
        endFreq: 174.61,
        type: "triangle",
        start: t,
        duration: 0.11,
        peak: 0.135 * vol,
        attack: 0.006,
        lowpassHz: 480,
      });
      playTone(ctx, ctx.destination, {
        freq: 164.81,
        endFreq: 138,
        type: "triangle",
        start: t + 0.085,
        duration: 0.2,
        peak: 0.145 * vol,
        attack: 0.006,
        lowpassHz: 430,
      });
    }
  } catch {
    // Safe ignore
  }
}

/**
 * Audio hasil akhir pertandingan (Menang / Perfect / Tier Up / Seri / Kalah)
 */
export function playMatchOutcomeSound(params: MatchOutcomeSoundParams): void {
  const ready = getReadyAudio();
  if (!ready) return;
  const { ctx, vol } = ready;

  try {
    duckBackgroundMusic(0.95);
    const now = ctx.currentTime;

    if (params.outcome === "win") {
      if (params.isPerfect || params.tierUp) {
        // Fanfare mayor-9 sparkling (5 nada + puncak C6)
        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1046.5];
        notes.forEach((freq, idx) => {
          const isLast = idx === notes.length - 1;
          playTone(ctx, ctx.destination, {
            freq,
            type: idx < 2 ? "triangle" : "sine",
            start: now + idx * 0.075,
            duration: isLast ? 0.5 : 0.22,
            peak: (isLast ? 0.14 : 0.115) * vol,
            attack: 0.007,
            lowpassHz: 2600,
          });
        });
        // Warm base pad C5
        playTone(ctx, ctx.destination, {
          freq: 261.63,
          type: "triangle",
          start: now + 0.375,
          duration: 0.55,
          peak: 0.07 * vol,
          attack: 0.02,
          lowpassHz: 900,
        });
      } else {
        // Menang standar: 4 nada mayor modern
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const isLast = idx === notes.length - 1;
          playTone(ctx, ctx.destination, {
            freq,
            type: idx === 0 ? "triangle" : "sine",
            start: now + idx * 0.075,
            duration: isLast ? 0.42 : 0.2,
            peak: (isLast ? 0.13 : 0.11) * vol,
            attack: 0.007,
            lowpassHz: 2400,
          });
        });
      }
      return;
    }

    if (params.outcome === "draw") {
      // Seri: 2 nada bell netral & seimbang (D5 -> A4)
      playTone(ctx, ctx.destination, {
        freq: 587.33,
        type: "sine",
        start: now,
        duration: 0.22,
        peak: 0.1 * vol,
        attack: 0.008,
      });
      playTone(ctx, ctx.destination, {
        freq: 440.0,
        type: "triangle",
        start: now + 0.13,
        duration: 0.32,
        peak: 0.095 * vol,
        attack: 0.008,
        lowpassHz: 1500,
      });
      return;
    }

    // Kalah: warm minor cadence halus (A4 -> F4 -> E4), tanpa sawtooth kasar
    const lossNotes = [440.0, 349.23, 329.63];
    lossNotes.forEach((freq, idx) => {
      const isLast = idx === lossNotes.length - 1;
      playTone(ctx, ctx.destination, {
        freq,
        type: "triangle",
        start: now + idx * 0.135,
        duration: isLast ? 0.44 : 0.24,
        peak: (isLast ? 0.105 : 0.095) * vol,
        attack: 0.012,
        lowpassHz: 880,
      });
    });
  } catch {
    // Safe ignore
  }
}

/**
 * Nada ceria "Ting!" saat jawaban benar (kompatibilitas balik)
 */
export function playCorrectSound(): void {
  playRevealSound({
    isCorrect: true,
    isFast: true,
    beatOpponent: true,
    streakCount: 1,
    pointsEarned: 100,
  });
}

/**
 * Nada lembut saat jawaban salah (kompatibilitas balik)
 */
export function playWrongSound(): void {
  playRevealSound({
    isCorrect: false,
    streakCount: 0,
    pointsEarned: 0,
  });
}

/**
 * Nada Combo / Streak (kompatibilitas balik)
 */
export function playStreakSound(): void {
  playMatchOutcomeSound({ outcome: "win" });
}

/**
 * Nada Game Over lembut (kompatibilitas balik)
 */
export function playGameOverSound(): void {
  playMatchOutcomeSound({ outcome: "loss" });
}

// ============================================================================
// BACKGROUND MUSIC SYNTHESIZER (BGM)
// - "hitung"       : Kahoot Frenzy (128 BPM)
// - "aritmatika"   : Kahoot Lobby Lounge (120 BPM)
// - "perbandingan" : Kahoot Trivia Marimba (124 BPM)
// - "fokus"        : Ambient Focus Rhodes/Marimba lembut (96 BPM, tanpa tick)
// ============================================================================

export type BGMTrack = "hitung" | "aritmatika" | "perbandingan" | "fokus";

let activeBgmTrack: BGMTrack | null = null;
let bgmTimer: ReturnType<typeof setInterval> | null = null;
let bgmMasterGain: GainNode | null = null;
let bgmFilter: BiquadFilterNode | null = null;
let bgmBaseGainLevel = 0.22;
let bgmDuckTimeout: ReturnType<typeof setTimeout> | null = null;
let currentBgmStep = 0;
let nextBgmTime = 0;

/**
 * Redupkan BGM sejenak saat efek reveal atau hasil akhir berbunyi (audio ducking)
 */
export function duckBackgroundMusic(durationSec = 0.65): void {
  if (!bgmMasterGain || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const full = Math.max(0.0001, bgmBaseGainLevel * getSoundVolume());
    const ducked = Math.max(0.0001, full * 0.3);

    bgmMasterGain.gain.cancelScheduledValues(now);
    bgmMasterGain.gain.setTargetAtTime(ducked, now, 0.03);

    if (bgmDuckTimeout) clearTimeout(bgmDuckTimeout);
    bgmDuckTimeout = setTimeout(() => {
      bgmDuckTimeout = null;
      if (!bgmMasterGain || !audioCtx) return;
      try {
        const restore = Math.max(0.0001, bgmBaseGainLevel * getSoundVolume());
        bgmMasterGain.gain.setTargetAtTime(restore, audioCtx.currentTime, 0.16);
      } catch {
        // safe ignore
      }
    }, Math.max(120, Math.round(durationSec * 1000)));
  } catch {
    // safe ignore
  }
}

function playKahootTick(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  isHigh: boolean
): void {
  try {
    playTone(ctx, dest, {
      freq: isHigh ? 1320 : 880,
      type: "sine",
      start: time,
      duration: 0.022,
      peak: 0.045,
      attack: 0.003,
    });
  } catch {
    // Safe ignore
  }
}

function playKahootBass(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  time: number,
  duration: number
): void {
  try {
    playTone(ctx, dest, {
      freq,
      type: "triangle",
      start: time,
      duration,
      peak: 0.24,
      attack: 0.012,
    });
  } catch {
    // Safe ignore
  }
}

function playKahootLead(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  time: number,
  duration: number,
  type: OscillatorType = "sine",
  vol: number = 0.12
): void {
  try {
    playTone(ctx, dest, {
      freq,
      type,
      start: time,
      duration,
      peak: vol,
      attack: 0.008,
    });
  } catch {
    // Safe ignore
  }
}

// TRACK 1: Hitung Cepat (Kahoot Frenzy)
const HITUNG_BASS = [
  65.41, 130.81, 0, 65.41, 77.78, 87.31, 98.0, 0,
  65.41, 130.81, 116.54, 0, 98.0, 87.31, 77.78, 73.42,
  87.31, 174.61, 0, 87.31, 98.0, 196.0, 0, 98.0,
  116.54, 233.08, 0, 116.54, 130.81, 116.54, 98.0, 87.31,
];
const HITUNG_LEAD = [
  523.25, 0, 622.25, 0, 783.99, 698.46, 622.25, 523.25,
  466.16, 523.25, 622.25, 0, 783.99, 932.33, 783.99, 0,
  698.46, 783.99, 932.33, 1046.5, 932.33, 783.99, 698.46, 622.25,
  783.99, 932.33, 1046.5, 1174.66, 1046.5, 932.33, 783.99, 622.25,
];

// TRACK 2: Aritmatika Sosial (Kahoot Lobby Lounge)
const ARITM_BASS = [
  73.42, 0, 146.83, 73.42, 87.31, 0, 98.0, 110.0,
  73.42, 0, 130.81, 0, 98.0, 0, 110.0, 130.81,
  110.0, 0, 98.0, 0, 87.31, 0, 73.42, 0,
  65.41, 130.81, 0, 73.42, 87.31, 98.0, 110.0, 130.81,
];
const ARITM_CHORD: (number[] | null)[] = [
  [349.23, 440.0], null, [349.23, 523.25], null,
  [392.0, 587.33], null, [440.0, 659.25], null,
  [349.23, 523.25], null, [329.63, 493.88], null,
  [293.66, 440.0], null, [349.23, 587.33], null,
  [440.0], [523.25], null, [587.33],
  null, [659.25], [587.33], [523.25],
  [440.0], null, [392.0], [440.0],
  [523.25], null, [440.0], null,
];

// TRACK 3: Perbandingan (Kahoot Trivia Marimba)
const PERBAND_BASS = [
  98.0, 196.0, 0, 98.0, 123.47, 0, 130.81, 146.83,
  82.41, 164.81, 0, 82.41, 146.83, 0, 130.81, 123.47,
  130.81, 0, 196.0, 130.81, 146.83, 0, 220.0, 146.83,
  98.0, 146.83, 196.0, 0, 146.83, 130.81, 123.47, 98.0,
];
const PERBAND_PLINK = [
  392.0, 493.88, 587.33, 0, 783.99, 587.33, 493.88, 0,
  659.25, 783.99, 987.77, 880.0, 783.99, 659.25, 587.33, 0,
  587.33, 659.25, 783.99, 880.0, 987.77, 0, 880.0, 783.99,
  659.25, 0, 587.33, 493.88, 392.0, 493.88, 587.33, 0,
];

// TRACK 4: Fokus (Ambient Rhodes/Marimba pentatonik D mayor / B minor, 96 BPM, tanpa tick)
const FOKUS_BASS = [
  146.83, 0, 0, 0, 0, 0, 0, 0,
  123.47, 0, 0, 0, 0, 0, 0, 0,
  98.0, 0, 0, 0, 0, 0, 0, 0,
  110.0, 0, 0, 0, 0, 0, 0, 0,
];
const FOKUS_PAD: (number[] | null)[] = [
  [293.66, 369.99, 440.0], null, null, null, [587.33], null, null, null,
  [246.94, 369.99, 493.88], null, null, null, [440.0], null, null, null,
  [196.0, 293.66, 369.99], null, null, null, [493.88], null, null, null,
  [220.0, 329.63, 440.0], null, null, null, [587.33], null, [440.0], null,
];
const FOKUS_PLUCK = [
  0, 0, 587.33, 0, 0, 0, 659.25, 0,
  0, 0, 493.88, 0, 0, 0, 587.33, 0,
  0, 0, 440.0, 0, 0, 0, 493.88, 0,
  0, 0, 587.33, 0, 0, 0, 659.25, 0,
];

function scheduleStep(
  ctx: AudioContext,
  track: BGMTrack,
  step: number,
  time: number,
  stepDur: number,
  filter: BiquadFilterNode
): void {
  if (track === "fokus") {
    // Tanpa metronom tick agar tenang untuk berpikir hitung & logika
    const bFreq = FOKUS_BASS[step];
    if (bFreq && bFreq > 0) {
      playTone(ctx, filter, {
        freq: bFreq,
        type: "sine",
        start: time,
        duration: stepDur * 6.5,
        peak: 0.12,
        attack: 0.08,
      });
    }
    const pad = FOKUS_PAD[step];
    if (pad) {
      pad.forEach((freq) => {
        playTone(ctx, filter, {
          freq,
          type: "sine",
          start: time,
          duration: pad.length > 1 ? stepDur * 5.8 : stepDur * 2.4,
          peak: pad.length > 1 ? 0.048 : 0.04,
          attack: 0.09,
        });
      });
    }
    const pluck = FOKUS_PLUCK[step];
    if (pluck && pluck > 0) {
      playTone(ctx, filter, {
        freq: pluck,
        type: "triangle",
        start: time,
        duration: stepDur * 1.4,
        peak: 0.04,
        attack: 0.02,
      });
    }
    return;
  }

  // 1. Tick metronom countdown untuk track klasik
  const isCountdownRush = step >= 28;
  if (isCountdownRush || step % 2 === 0) {
    playKahootTick(ctx, filter, time, step % 4 === 0 || isCountdownRush);
  }

  // 2. Instrumen nada sesuai track (32 steps loop)
  if (track === "hitung") {
    const bFreq = HITUNG_BASS[step];
    if (bFreq && bFreq > 0) playKahootBass(ctx, filter, bFreq, time, stepDur * 0.65);
    const lFreq = HITUNG_LEAD[step];
    if (lFreq && lFreq > 0) playKahootLead(ctx, filter, lFreq, time, stepDur * 0.5, "triangle", 0.13);
  } else if (track === "aritmatika") {
    const bFreq = ARITM_BASS[step];
    if (bFreq && bFreq > 0) playKahootBass(ctx, filter, bFreq, time, stepDur * 0.7);
    const notes = ARITM_CHORD[step];
    if (notes) {
      notes.forEach((freq) => playKahootLead(ctx, filter, freq, time, stepDur * 0.5, "sine", 0.1));
    }
  } else if (track === "perbandingan") {
    const bFreq = PERBAND_BASS[step];
    if (bFreq && bFreq > 0) playKahootBass(ctx, filter, bFreq, time, stepDur * 0.6);
    const pFreq = PERBAND_PLINK[step];
    if (pFreq && pFreq > 0) playKahootLead(ctx, filter, pFreq, time, stepDur * 0.45, "triangle", 0.14);
  }
}

/**
 * Memulai Background Music sesuai track arena
 */
export function startBackgroundMusic(track: BGMTrack): void {
  if (!isSoundEnabled()) return;
  const vol = getSoundVolume();
  if (vol <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (activeBgmTrack === track && bgmTimer !== null) {
    return;
  }

  stopBackgroundMusic();

  activeBgmTrack = track;
  currentBgmStep = 0;

  try {
    bgmBaseGainLevel = track === "fokus" ? 0.2 : 0.24;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(
      Math.max(0.0001, bgmBaseGainLevel * vol),
      ctx.currentTime + (track === "fokus" ? 0.45 : 0.25)
    );

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(
      track === "fokus"
        ? 760
        : track === "aritmatika"
        ? 1100
        : track === "perbandingan"
        ? 1250
        : 1400,
      ctx.currentTime
    );
    filter.Q.setValueAtTime(track === "fokus" ? 0.7 : 1.2, ctx.currentTime);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    bgmMasterGain = masterGain;
    bgmFilter = filter;

    let stepDuration = 0.234; // 128 BPM (Hitung)
    if (track === "fokus") {
      stepDuration = 0.3125; // 96 BPM (Fokus santai)
    } else if (track === "aritmatika") {
      stepDuration = 0.25; // 120 BPM (Aritmatika)
    } else if (track === "perbandingan") {
      stepDuration = 0.242; // 124 BPM (Perbandingan)
    }

    nextBgmTime = ctx.currentTime + 0.05;

    bgmTimer = setInterval(() => {
      if (!isSoundEnabled() || !audioCtx || !bgmFilter) {
        stopBackgroundMusic();
        return;
      }
      const lookahead = 0.15;
      while (nextBgmTime < ctx.currentTime + lookahead) {
        scheduleStep(ctx, track, currentBgmStep, nextBgmTime, stepDuration, bgmFilter);
        nextBgmTime += stepDuration;
        currentBgmStep = (currentBgmStep + 1) % 32;
      }
    }, 45);
  } catch {
    // Safe ignore
  }
}

/**
 * Menghentikan Background Music seketika dengan ramp down lembut
 */
export function stopBackgroundMusic(): void {
  if (bgmDuckTimeout) {
    clearTimeout(bgmDuckTimeout);
    bgmDuckTimeout = null;
  }
  if (bgmTimer !== null) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (bgmMasterGain && audioCtx) {
    try {
      const g = bgmMasterGain;
      const now = audioCtx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.12);
      setTimeout(() => {
        try {
          g.disconnect();
        } catch {
          // ignore
        }
      }, 150);
    } catch {
      // ignore
    }
    bgmMasterGain = null;
  }
  bgmFilter = null;
  activeBgmTrack = null;
  currentBgmStep = 0;
}

export function getActiveBGMTrack(): BGMTrack | null {
  return activeBgmTrack;
}

/**
 * Bangunkan AudioContext lebih awal pada interaksi pertama (klik tombol mulai/jawab)
 * agar efek suara terasa instan tanpa jeda pada ronde pertama.
 */
export function warmUpAudio(): void {
  if (!isSoundEnabled() || getSoundVolume() <= 0) return;
  try {
    getAudioContext();
  } catch {
    // Safe ignore
  }
}
