import { getTodayKey, type PlannedOpponentAnswer } from "./duel-instansi";

// =========================================================================
// ADAPTIVE GHOST PERSONALITY, ELO-CALIBRATED SPEED/ACCURACY & TENSION ENGINE
// 100% client-side (0 extra Firestore reads/writes).
// =========================================================================

export type GhostArchetype = "sprinter" | "teliti" | "clutch" | "seimbang";

export const SPECIFIC_TIU_TOPICS = [
  "hitung-cepat",
  "deret",
  "perbandingan",
  "silogisme",
  "figural",
  "kecepatan",
  "umur",
  "aritmatika-sosial",
  "cerita",
  "perbandingan-kuantitatif",
  "kecukupan-data",
] as const;

export interface GhostMatchProfile {
  ghostId: string;
  elo: number;
  archetype: GhostArchetype;
  favoriteTopics: [string, string];
  weakTopic: string;
  /** Deterministic daily form in [-0.05, +0.05] */
  dailyMood: number;
  /** Fresh per-match focus variance in [-0.04, +0.04] */
  matchFocus: number;
  /** Subtle per-ghost chattiness multiplier in [0.78, 1.24] */
  chatRate: number;
}

export interface LiveRoundScoreSample {
  playerPoints: number;
  oppPoints: number;
  isCorrect: boolean;
  oppCorrect: boolean;
}

export interface GhostQuestionInput {
  topic?: string;
  prompt?: string;
  subPrompt?: string;
  hasTable?: boolean;
  hasFigural?: boolean;
  options: { key: string }[];
  correctKey: string;
}

function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createLocalMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

/**
 * Smooth Elo -> base accuracy curve:
 * 1000 -> ~40%, 1200 -> ~60%, 1400 -> ~76%, 1600+ -> ~87%
 */
export function computeEloBaseAccuracy(elo: number, difficulty: "standard" | "hots"): number {
  let acc: number;
  if (elo <= 1000) {
    acc = lerp(0.3, 0.4, (elo - 800) / 200);
  } else if (elo <= 1200) {
    acc = lerp(0.4, 0.6, (elo - 1000) / 200);
  } else if (elo <= 1400) {
    acc = lerp(0.6, 0.76, (elo - 1200) / 200);
  } else if (elo <= 1600) {
    acc = lerp(0.76, 0.87, (elo - 1400) / 200);
  } else {
    acc = lerp(0.87, 0.91, (elo - 1600) / 300);
  }
  const hotsPenalty = difficulty === "hots" ? 0.08 : 0;
  return Math.max(0.24, Math.min(0.9, acc - hotsPenalty));
}

/**
 * Smooth Elo -> mean thinking time (ms):
 * - Standard (45s): 1000 -> ~23s, 1200 -> ~17s, 1400 -> ~13s, 1600+ -> ~10s
 * - HOTS (90s)    : 1000 -> ~46s, 1200 -> ~35s, 1400 -> ~28s, 1600+ -> ~23s
 */
export function computeEloBaseResponseMs(elo: number, difficulty: "standard" | "hots"): number {
  if (difficulty === "hots") {
    if (elo <= 1000) return lerp(54_000, 46_000, (elo - 800) / 200);
    if (elo <= 1200) return lerp(46_000, 35_000, (elo - 1000) / 200);
    if (elo <= 1400) return lerp(35_000, 28_000, (elo - 1200) / 200);
    if (elo <= 1600) return lerp(28_000, 23_000, (elo - 1400) / 200);
    return lerp(23_000, 19_500, (elo - 1600) / 300);
  }

  if (elo <= 1000) return lerp(27_000, 23_000, (elo - 800) / 200);
  if (elo <= 1200) return lerp(23_000, 17_000, (elo - 1000) / 200);
  if (elo <= 1400) return lerp(17_000, 13_000, (elo - 1200) / 200);
  if (elo <= 1600) return lerp(13_000, 10_000, (elo - 1400) / 200);
  return lerp(10_000, 8_400, (elo - 1600) / 300);
}

const ARCHETYPES: GhostArchetype[] = ["sprinter", "teliti", "clutch", "seimbang"];

/**
 * Builds a deterministic personality + topic affinity + daily mood profile
 * for a ghost player, combined with a fresh per-match focus roll.
 */
export function createGhostMatchProfile(params: {
  ghostId?: string;
  elo: number;
  todayKey?: string;
}): GhostMatchProfile {
  const ghostId = params.ghostId || "ghost-01";
  const todayKey = params.todayKey ?? getTodayKey();

  const identityRng = createLocalMulberry32(hashString(`ghost-persona:${ghostId}`));
  const archetype = ARCHETYPES[Math.floor(identityRng() * ARCHETYPES.length)] ?? "seimbang";

  // Deterministic Fisher-Yates shuffle to pick 2 favorite topics & 1 weak topic
  const topicPool: string[] = [...SPECIFIC_TIU_TOPICS];
  for (let i = topicPool.length - 1; i > 0; i--) {
    const j = Math.floor(identityRng() * (i + 1));
    const tmp = topicPool[i];
    topicPool[i] = topicPool[j];
    topicPool[j] = tmp;
  }

  const favoriteTopics: [string, string] = [topicPool[0], topicPool[1]];
  const weakTopic = topicPool[2];
  const chatRate = 0.78 + identityRng() * 0.46; // 0.78..1.24

  // Deterministic daily mood in [-0.05, +0.05] (triangular centered around 0)
  const moodRng = createLocalMulberry32(hashString(`ghost-mood:${ghostId}:${todayKey}`));
  const dailyMood = (moodRng() - moodRng()) * 0.05;

  // Fresh per-match focus variance in [-0.04, +0.04]
  const matchFocus = ((Math.random() + Math.random()) / 2 - 0.5) * 0.08;

  return {
    ghostId,
    elo: params.elo,
    archetype,
    favoriteTopics,
    weakTopic,
    dailyMood,
    matchFocus,
    chatRate,
  };
}

/**
 * Resolves a single ghost answer LIVE at the start of a round (0..4):
 * - Elo-calibrated accuracy & thinking time
 * - Archetype playstyle (Sprinter, Teliti, Clutch, Seimbang)
 * - Topic affinity + daily mood + per-match focus + per-question noise
 * - Moderate soft tension pacing (Rounds 3–5) + deciding-round rhythm shift (Rounds 4–5)
 * - Hard anti-rigging guardrails: accuracy strictly clamped to [20%, 92%]
 */
export function resolveGhostRoundAnswer(params: {
  profile: GhostMatchProfile;
  question: GhostQuestionInput;
  roundIdx: number;
  difficulty: "standard" | "hots";
  liveRecords: LiveRoundScoreSample[];
}): PlannedOpponentAnswer {
  const { profile, question, roundIdx, difficulty, liveRecords } = params;

  let acc = computeEloBaseAccuracy(profile.elo, difficulty);
  let meanMs = computeEloBaseResponseMs(profile.elo, difficulty);
  let timeMult = 1.0;

  // 1. Archetype playstyle modifiers
  if (profile.archetype === "sprinter") {
    acc -= 0.04;
    timeMult *= 0.8;
  } else if (profile.archetype === "teliti") {
    acc += 0.05;
    timeMult *= 1.18;
  } else if (profile.archetype === "clutch") {
    if (roundIdx <= 1) {
      acc -= 0.02;
      timeMult *= 1.03;
    } else if (roundIdx === 2) {
      acc += 0.01;
      timeMult *= 0.98;
    } else if (Math.random() < 0.62) {
      // Probabilistic clutch focus surge in deciding rounds 4–5 (~62% chance)
      acc += 0.07;
      timeMult *= 0.88;
    }
  } else {
    // Seimbang: wider organic tempo variance round-to-round
    timeMult *= 0.88 + Math.random() * 0.24;
  }

  // 2. Topic affinity
  const qTopic = question.topic;
  if (qTopic) {
    if (profile.favoriteTopics[0] === qTopic || profile.favoriteTopics[1] === qTopic) {
      acc += 0.07;
      timeMult *= 0.88;
    } else if (profile.weakTopic === qTopic) {
      acc -= 0.07;
      timeMult *= 1.12;
    }
  }

  // 3. Daily mood + match focus + organic per-question fluctuation
  acc += profile.dailyMood + profile.matchFocus + (Math.random() - 0.5) * 0.06;

  // 4. Moderate Soft Tension Pacing (Rounds 3–5) & Probabilistic Rhythm Shift (Rounds 4–5)
  if (roundIdx >= 2 && liveRecords.length > 0) {
    const playerPoints = liveRecords.reduce((sum, r) => sum + r.playerPoints, 0);
    const oppPoints = liveRecords.reduce((sum, r) => sum + r.oppPoints, 0);
    const gap = (playerPoints - oppPoints) / 100; // ~1.0 ≈ 1 question lead

    if (gap >= 1.2) {
      // Player clearly ahead -> ghost locks in slightly harder (+7%..+14% acc, -10% time)
      const comebackNudge = Math.min(0.14, 0.07 + (gap - 1.2) * 0.05);
      acc += comebackNudge;
      timeMult *= 0.9;
    } else if (gap <= -1.2) {
      // Ghost clearly ahead -> realistic pressure/relaxation slip (-7%..-14% acc, +10% time)
      const slipNudge = Math.min(0.14, 0.07 + (Math.abs(gap) - 1.2) * 0.05);
      acc -= slipNudge;
      timeMult *= 1.1;
    } else if (roundIdx >= 3 && Math.abs(gap) < 0.85) {
      // Tight match in deciding Rounds 4–5 -> probabilistic rhythm shift (~48% chance; ~52% stays steady)
      const shiftRoll = Math.random();
      if (shiftRoll < 0.26) {
        // Sudden acceleration to pressure player's nerves (~26%)
        timeMult *= 0.82;
      } else if (shiftRoll < 0.48) {
        // Extra-careful verification pause (~22%)
        timeMult *= 1.16;
        acc += 0.04;
      }
    }
  }

  // 5. Hard anti-rigging fairness guardrail
  const finalAcc = Math.max(0.2, Math.min(0.92, acc));
  const isCorrect = Math.random() < finalAcc;

  // 6. Pick answer key (correct or distractor)
  const distractors = question.options
    .map((o) => o.key)
    .filter((k) => k !== question.correctKey);
  const chosenKey = isCorrect
    ? question.correctKey
    : distractors[Math.floor(Math.random() * distractors.length)] ?? question.correctKey;

  // 7. Organic skewed response time with prompt length & heavy tail
  const promptLen = (question.prompt?.length ?? 0) + (question.subPrompt?.length ?? 0);
  const lenBoost = Math.min(4500, Math.max(0, (promptLen - 80) * 20));
  const visualBoost = question.hasTable || question.hasFigural ? 1100 + Math.random() * 1300 : 0;

  // Centered bell distribution (0.64x .. 1.38x)
  const bell = (Math.random() + Math.random()) / 2;
  let spread = 0.64 + bell * 0.74;

  // 12% chance of an authentic long-think tail (re-reading / checking calculations)
  if (Math.random() < 0.12) {
    spread *= 1.24 + Math.random() * 0.3;
  }

  // Wrong answers either hesitate slightly longer or occasionally slip fast
  if (!isCorrect) {
    const fastSlipChance = profile.archetype === "sprinter" ? 0.38 : 0.22;
    spread *= Math.random() < fastSlipChance ? 0.8 : 1.08;
  }

  const minMs = difficulty === "hots" ? 9_000 : 4_200;
  const maxMs = difficulty === "hots" ? 82_000 : 41_500;
  const rawMs = meanMs * timeMult * spread + lenBoost + visualBoost;
  const responseTimeMs = Math.round(Math.min(maxMs, Math.max(minMs, rawMs)));

  return {
    chosenKey,
    isCorrect,
    responseTimeMs,
  };
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)] ?? items[0];
}

/**
 * Picks an optional short contextual reaction bubble after a round reveal.
 * Strictly capped (max 2 auto reactions per duel, minimum 2-round gap) so it never feels spammy.
 */
export function pickGhostRevealReaction(params: {
  profile: GhostMatchProfile;
  roundIdx: number;
  difficulty: "standard" | "hots";
  playerCorrect: boolean;
  oppCorrect: boolean;
  playerTimeMs: number;
  oppTimeMs: number;
  playerTotalPoints: number;
  oppTotalPoints: number;
  reactionsSentCount: number;
  lastReactionRoundIdx: number;
}): string | null {
  const {
    profile,
    roundIdx,
    difficulty,
    playerCorrect,
    oppCorrect,
    playerTimeMs,
    oppTimeMs,
    playerTotalPoints,
    oppTotalPoints,
    reactionsSentCount,
    lastReactionRoundIdx,
  } = params;

  if (reactionsSentCount >= 2) return null;
  if (lastReactionRoundIdx >= 0 && roundIdx - lastReactionRoundIdx < 2) return null;

  const fastThresholdMs = difficulty === "hots" ? 13_500 : 6_800;
  const ptsGap = Math.abs(playerTotalPoints - oppTotalPoints);

  // 1. Player locked in super fast and beat ghost
  if (
    playerCorrect &&
    playerTimeMs <= fastThresholdMs &&
    (!oppCorrect || playerTimeMs + 2200 < oppTimeMs)
  ) {
    if (Math.random() < 0.45 * profile.chatRate) {
      return pickRandom(["Cepat amat! ⚡", "Wih kilat!", "Kenceng banget!"]);
    }
    return null;
  }

  // 2. Deciding rounds 4–5 with tight score
  if (roundIdx >= 3 && ptsGap <= 85) {
    if (Math.random() < 0.5 * profile.chatRate) {
      return pickRandom(["Tipis banget!", "Deg-degan!", "Sengit nih!", "Hampir aja!"]);
    }
    return null;
  }

  // 3. Both players missed (especially on HOTS or tricky prompts)
  if (!playerCorrect && !oppCorrect) {
    const baseChance = difficulty === "hots" ? 0.46 : 0.36;
    if (Math.random() < baseChance * profile.chatRate) {
      return pickRandom(["Susah 😅", "Kejebak opsi...", "Bikin mikir 😅"]);
    }
    return null;
  }

  // 4. Ghost edged a very tight speed duel
  if (
    oppCorrect &&
    playerCorrect &&
    oppTimeMs < playerTimeMs &&
    playerTimeMs - oppTimeMs <= 2200
  ) {
    if (Math.random() < 0.34 * profile.chatRate) {
      return pickRandom(["Tipis banget!", "Hampir aja!", "Gas terus!"]);
    }
    return null;
  }

  // 5. Ghost missed while player nailed it
  if (!oppCorrect && playerCorrect) {
    if (Math.random() < 0.26 * profile.chatRate) {
      return pickRandom(["Kejebak opsi...", "Waduh meleset 😅", "Mantap!"]);
    }
    return null;
  }

  // 6. Occasional organic flavor on normal rounds
  if (roundIdx >= 1 && roundIdx <= 3 && Math.random() < 0.14 * profile.chatRate) {
    return oppCorrect
      ? pickRandom(["Gas terus!", "Mantap!", "Fokus!"])
      : pickRandom(["Susah 😅", "Waduh..."]);
  }

  return null;
}

/**
 * Generates a tone-matched reply when the real player sends a quick reaction.
 */
export function pickGhostReplyReaction(params: {
  playerText: string;
  profile: GhostMatchProfile;
  playerTotalPoints: number;
  oppTotalPoints: number;
  reactionsSentCount: number;
}): string | null {
  const { playerText, profile, playerTotalPoints, oppTotalPoints, reactionsSentCount } = params;
  if (reactionsSentCount >= 3) return null;

  const isTight = Math.abs(playerTotalPoints - oppTotalPoints) <= 95;
  const replyChance = (isTight ? 0.54 : 0.4) * profile.chatRate;
  if (Math.random() > Math.min(0.75, replyChance)) return null;

  const lower = playerText.toLowerCase();
  if (lower.includes("susah") || lower.includes("waduh") || lower.includes("😅")) {
    return pickRandom(["Iya susah 😅", "Bikin mikir!", "Kejebak juga nih 😅"]);
  }
  if (lower.includes("gg") || lower.includes("mantap") || lower.includes("keren")) {
    return isTight
      ? pickRandom(["Sengit nih!", "Tipis banget!", "Mantap!"])
      : pickRandom(["Mantap!", "Gas terus!", "Sama-sama!"]);
  }
  if (lower.includes("gas") || lower.includes("ayo") || lower.includes("semangat")) {
    return pickRandom(["Gas!", "Siap!", "Ayo lanjut!", "Semangat!"]);
  }
  if (isTight) {
    return pickRandom(["Deg-degan!", "Tipis banget!", "Gas terus!"]);
  }
  return pickRandom(["Mantap!", "Gas!", "Semangat!", "Siap!"]);
}

export interface GhostRematchInvitation {
  willInvite: boolean;
  delayMs: number;
  promptText: string;
}

/**
 * Probabilistically decides whether the ghost invites a rematch on the summary screen
 * after an organic reading pause (1.8–4.2s).
 */
export function rollGhostRematchInvitation(params: {
  outcome: "win" | "draw" | "loss"; // Player's outcome ("win" means ghost lost)
  playerScore: number;
  oppScore: number;
  playerPoints: number;
  oppPoints: number;
  profile: GhostMatchProfile;
}): GhostRematchInvitation {
  const { outcome, playerScore, oppScore, playerPoints, oppPoints, profile } = params;
  const scoreDiff = Math.abs(playerScore - oppScore);
  const ptsDiff = Math.abs(playerPoints - oppPoints);
  const isNarrow = scoreDiff <= 1 || ptsDiff <= 45;

  let chance: number;
  let promptText: string;

  if (outcome === "draw") {
    chance = 0.58;
    promptText = "mengajak tanding ulang penentuan!";
  } else if (outcome === "win" && isNarrow) {
    // Ghost lost narrowly -> eager for a rematch!
    chance = 0.55;
    promptText = "penasaran dengan skor tipis — mengajak tanding ulang!";
  } else if (outcome === "loss" && isNarrow) {
    // Ghost won narrowly -> sporty rematch offer
    chance = 0.3;
    promptText = "mengajak tanding ulang lagi!";
  } else if (scoreDiff >= 3) {
    chance = 0.1;
    promptText = "mengajak tanding ulang!";
  } else {
    chance = outcome === "win" ? 0.24 : 0.16;
    promptText = "mengajak tanding ulang!";
  }

  // Competitive archetypes slightly more inclined to ask for rematch
  if (profile.archetype === "clutch" || profile.archetype === "sprinter") {
    chance = Math.min(0.66, chance + 0.04);
  }

  const willInvite = Math.random() < chance;
  const delayMs = Math.round(1800 + Math.random() * 2400); // 1.8s..4.2s

  return { willInvite, delayMs, promptText };
}

/**
 * Natural human-like accept delay when the player clicks "Tanding ulang" first against a ghost.
 */
export function rollGhostRematchAcceptDelayMs(): number {
  return Math.round(900 + Math.random() * 1300); // 0.9s..2.2s
}
