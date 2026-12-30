import {
  calculateDuelElo,
  calculateQuestionPoints,
  determineDuelOutcome,
  getInstansi,
  INSTANSI_LIST,
  INSTANSI_MAP,
  type IndividualRankEntry,
  type Instansi,
  type InstansiRatingEntry,
  type MatchHistoryItem,
  type SimulatedOpponent,
} from "./duel-instansi";

// =========================================================================
// 47 GHOST PLAYERS ACROSS ALL 23 ACTIVE SSCASN INSTANSI
// Naming strictly follows the 4 existing system styles:
//  1) RANDOM_USERNAME_PREFIXES + 3 digits (~30%)
//  2) RIVAL_UNIQUE_USERNAMES (~32%)
//  3) RIVAL_SHORT_NAMES (~19%)
//  4) RIVAL_NAMES (~19%)
// =========================================================================

export interface GhostProfileSeed {
  ghostId: string;
  nickname: string;
  instansiCode: string;
  /** Underlying accuracy/speed skill factor in [0.38, 0.86] for realistic tier spread */
  skill: number;
}

export interface GhostSeedMatch {
  id: string;
  offsetFromStartMs: number;
  difficulty: "standard" | "hots";
  topic: string;
  playerInstansi: string;
  opponentId: string;
  opponentName: string;
  opponentInstansi: string;
  opponentElo: number;
  playerScore: number;
  opponentScore: number;
  playerPoints: number;
  opponentPoints: number;
  playerTimeMs: number;
  opponentTimeMs: number;
  outcome: "win" | "draw" | "loss";
  eloDelta: number;
  instansiDelta: number;
}

export interface GhostStatsEntry extends IndividualRankEntry {
  ghostId: string;
  draws: number;
  losses: number;
  currentStreak: number;
  isGhost: true;
}

export interface GhostInstansiDerivedEntry extends InstansiRatingEntry {
  wins: number;
}

export interface GhostLedgerSnapshot {
  players: GhostStatsEntry[];
  playersById: Record<string, GhostStatsEntry>;
  historyByGhostId: Record<string, GhostSeedMatch[]>;
  instansiRatings: Record<string, GhostInstansiDerivedEntry>;
  totalSimulatedMatches: number;
}

export const GHOST_ROSTER: GhostProfileSeed[] = [
  // === 14 KEMENTERIAN (2 per instansi, 3 for Kemenkeu = 29) ===
  { ghostId: "ghost-01", nickname: "raka_kmnk", instansiCode: "kemenkeu", skill: 0.84 },
  { ghostId: "ghost-02", nickname: "anakstan24", instansiCode: "kemenkeu", skill: 0.77 },
  { ghostId: "ghost-03", nickname: "PejuangSKD418", instansiCode: "kemenkeu", skill: 0.66 },

  { ghostId: "ghost-04", nickname: "Nisa Azzahra", instansiCode: "kemenlu", skill: 0.78 },
  { ghostId: "ghost-05", nickname: "ayu", instansiCode: "kemenlu", skill: 0.64 },

  { ghostId: "ghost-06", nickname: "FokusTIU391", instansiCode: "kemendiktisaintek", skill: 0.76 },
  { ghostId: "ghost-07", nickname: "Galih Wicaksono", instansiCode: "kemendiktisaintek", skill: 0.68 },

  { ghostId: "ghost-08", nickname: "mba_tiu", instansiCode: "kemenkes", skill: 0.74 },
  { ghostId: "ghost-09", nickname: "Tia", instansiCode: "kemenkes", skill: 0.60 },

  { ghostId: "ghost-10", nickname: "CalonASN732", instansiCode: "kemenkum", skill: 0.72 },
  { ghostId: "ghost-11", nickname: "Reza", instansiCode: "kemenkum", skill: 0.58 },

  { ghostId: "ghost-12", nickname: "pejuangnip26", instansiCode: "kemenimipas", skill: 0.69 },
  { ghostId: "ghost-13", nickname: "Hendra Gunawan", instansiCode: "kemenimipas", skill: 0.55 },

  { ghostId: "ghost-14", nickname: "salsa_ay", instansiCode: "kemenag", skill: 0.68 },
  { ghostId: "ghost-15", nickname: "SobatCASN614", instansiCode: "kemenag", skill: 0.57 },

  { ghostId: "ghost-16", nickname: "dinda", instansiCode: "kemendikdasmen", skill: 0.71 },
  { ghostId: "ghost-17", nickname: "Ayu Lestari", instansiCode: "kemendikdasmen", skill: 0.56 },

  { ghostId: "ghost-18", nickname: "bagas77", instansiCode: "kkp", skill: 0.63 },
  { ghostId: "ghost-19", nickname: "SiapSKD248", instansiCode: "kkp", skill: 0.51 },

  { ghostId: "ghost-20", nickname: "vina2001", instansiCode: "kementan", skill: 0.62 },
  { ghostId: "ghost-21", nickname: "Bima", instansiCode: "kementan", skill: 0.50 },

  { ghostId: "ghost-22", nickname: "TimCASN295", instansiCode: "kemenhut", skill: 0.59 },
  { ghostId: "ghost-23", nickname: "Putri Amelia", instansiCode: "kemenhut", skill: 0.48 },

  { ghostId: "ghost-24", nickname: "rizky.id", instansiCode: "kemendukbangga", skill: 0.57 },
  { ghostId: "ghost-25", nickname: "nisa", instansiCode: "kemendukbangga", skill: 0.46 },

  { ghostId: "ghost-26", nickname: "budi.santuy", instansiCode: "kemenham", skill: 0.54 },
  { ghostId: "ghost-27", nickname: "CalonASN165", instansiCode: "kemenham", skill: 0.44 },

  { ghostId: "ghost-28", nickname: "koko.asn", instansiCode: "kemenkop", skill: 0.52 },
  { ghostId: "ghost-29", nickname: "SobatCASN349", instansiCode: "kemenkop", skill: 0.42 },

  // === 9 LEMBAGA PUSAT (2 per instansi = 18; total = 47) ===
  { ghostId: "ghost-30", nickname: "nadia.p", instansiCode: "bps", skill: 0.83 },
  { ghostId: "ghost-31", nickname: "KsatriaTIU509", instansiCode: "bps", skill: 0.74 },

  { ghostId: "ghost-32", nickname: "tiu_hunter", instansiCode: "bpk", skill: 0.82 },
  { ghostId: "ghost-33", nickname: "Kevin Mahendra", instansiCode: "bpk", skill: 0.73 },

  { ghostId: "ghost-34", nickname: "Dimas Saputra", instansiCode: "bpkp", skill: 0.79 },
  { ghostId: "ghost-35", nickname: "JuaraCAT512", instansiCode: "bpkp", skill: 0.70 },

  { ghostId: "ghost-36", nickname: "GarudaASN827", instansiCode: "bssn", skill: 0.79 },
  { ghostId: "ghost-37", nickname: "fahmi_skd", instansiCode: "bssn", skill: 0.69 },

  { ghostId: "ghost-38", nickname: "BintangASN763", instansiCode: "bin", skill: 0.75 },
  { ghostId: "ghost-39", nickname: "ilham", instansiCode: "bin", skill: 0.67 },

  { ghostId: "ghost-40", nickname: "Rani Kartika", instansiCode: "ma", skill: 0.71 },
  { ghostId: "ghost-41", nickname: "FokusTIU672", instansiCode: "ma", skill: 0.61 },

  { ghostId: "ghost-42", nickname: "kopisusu99", instansiCode: "kejagung", skill: 0.70 },
  { ghostId: "ghost-43", nickname: "Fajar", instansiCode: "kejagung", skill: 0.60 },

  { ghostId: "ghost-44", nickname: "PejuangSKD804", instansiCode: "polri", skill: 0.66 },
  { ghostId: "ghost-45", nickname: "Arif Hidayat", instansiCode: "polri", skill: 0.56 },

  { ghostId: "ghost-46", nickname: "rere.tiu", instansiCode: "bgn", skill: 0.61 },
  { ghostId: "ghost-47", nickname: "Yoga", instansiCode: "bgn", skill: 0.49 },
];

export const GHOST_ID_SET = new Set<string>(GHOST_ROSTER.map((g) => g.ghostId));

export function isGhostPlayerId(playerId: string): boolean {
  return GHOST_ID_SET.has(playerId);
}

// =========================================================================
// DETERMINISTIC PRNG (Mulberry32) & 24-HOUR SIMULATED MATCH LEDGER
// =========================================================================

const LEDGER_TOPICS = [
  "campuran",
  "campuran",
  "campuran",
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
];

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulateFiveQuestions(
  rng: () => number,
  skill: number,
  difficulty: "standard" | "hots"
): { correct: number; points: number; totalTimeMs: number } {
  const maxTimeSec = difficulty === "hots" ? 90 : 45;
  const minMs = difficulty === "hots" ? 11_000 : 5_500;
  const maxMs = difficulty === "hots" ? 66_000 : 37_500;
  const diffPenalty = difficulty === "hots" ? 0.08 : 0;
  const accuracy = Math.max(0.28, Math.min(0.92, skill - diffPenalty));

  let correct = 0;
  let points = 0;
  let totalTimeMs = 0;

  for (let q = 0; q < 5; q++) {
    const isCorrect = rng() < accuracy;
    // Higher skill players answer slightly faster on average
    const speedBias = (0.88 - skill) * 0.32;
    const bell = Math.max(0.05, Math.min(0.98, (rng() + rng()) / 2 + speedBias));
    const timeMs = Math.round(minMs + bell * (maxMs - minMs));
    totalTimeMs += timeMs;
    if (isCorrect) {
      correct += 1;
      points += calculateQuestionPoints(true, timeMs, maxTimeSec).total;
    }
  }

  return { correct, points, totalTimeMs };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_BUCKET_MS = 15 * 60 * 1000;
const LEDGER_MATCH_COUNT = 260;

let cachedLedger: GhostLedgerSnapshot | null = null;

function buildGhostLedger(): GhostLedgerSnapshot {
  const rng = createMulberry32(0x2026047d);

  // Initialize all 47 ghosts at official starting 1200 Elo
  const ghostMap: Record<string, GhostStatsEntry> = {};
  const skillById: Record<string, number> = {};
  const historyByGhostId: Record<string, GhostSeedMatch[]> = {};

  for (const seed of GHOST_ROSTER) {
    ghostMap[seed.ghostId] = {
      playerId: seed.ghostId,
      ghostId: seed.ghostId,
      nickname: seed.nickname,
      instansiCode: seed.instansiCode,
      elo: 1200,
      gamesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      correctAnswers: 0,
      totalQuestions: 0,
      currentStreak: 0,
      bestStreak: 0,
      isSeed: true,
      isGhost: true,
    };
    skillById[seed.ghostId] = seed.skill;
    historyByGhostId[seed.ghostId] = [];
  }

  // Initialize all 23 active instansi equally at 1500 Elo so rankings come strictly from ghost duels
  const instansiRatings: Record<string, GhostInstansiDerivedEntry> = {};
  for (const inst of INSTANSI_LIST) {
    instansiRatings[inst.code] = {
      elo: 1500,
      matches: 0,
      wins: 0,
      correctAnswers: 0,
      totalQuestions: 0,
    };
  }

  const allGhostIds = GHOST_ROSTER.map((g) => g.ghostId);

  // Spread 260 cross-instansi 1v1 matches monotonically across [6 min .. 23h 48m] from 1 day ago
  const spanMs = DAY_MS - 18 * 60 * 1000;
  const stepMs = spanMs / LEDGER_MATCH_COUNT;

  for (let m = 0; m < LEDGER_MATCH_COUNT; m++) {
    const jitter = Math.round((rng() - 0.5) * stepMs * 0.65);
    const offsetFromStartMs = Math.max(
      4 * 60 * 1000,
      Math.min(DAY_MS - 10 * 60 * 1000, Math.round(6 * 60 * 1000 + m * stepMs + jitter))
    );

    // Pick player A prioritizing ghosts with fewer matches so everyone has ~9–13 matches
    const minGames = Math.min(...allGhostIds.map((id) => ghostMap[id].gamesPlayed));
    const lowGamePool = allGhostIds.filter((id) => ghostMap[id].gamesPlayed <= minGames + 1);
    const idA = lowGamePool[Math.floor(rng() * lowGamePool.length)];
    const ghostA = ghostMap[idA];

    // Pick cross-instansi opponent B with close Elo & balanced match count
    const candidatesB = allGhostIds.filter(
      (id) => id !== idA && ghostMap[id].instansiCode !== ghostA.instansiCode
    );
    candidatesB.sort((x, y) => {
      const gx = ghostMap[x];
      const gy = ghostMap[y];
      const scoreX = Math.abs(gx.elo - ghostA.elo) + (gx.gamesPlayed - minGames) * 35;
      const scoreY = Math.abs(gy.elo - ghostA.elo) + (gy.gamesPlayed - minGames) * 35;
      return scoreX - scoreY;
    });
    const topPoolSize = Math.min(8, candidatesB.length);
    const idB = candidatesB[Math.floor(rng() * topPoolSize)];
    const ghostB = ghostMap[idB];

    const difficulty: "standard" | "hots" = rng() < 0.26 ? "hots" : "standard";
    const topic = LEDGER_TOPICS[Math.floor(rng() * LEDGER_TOPICS.length)];

    const perfA = simulateFiveQuestions(rng, skillById[idA], difficulty);
    const perfB = simulateFiveQuestions(rng, skillById[idB], difficulty);

    const outcomeA = determineDuelOutcome({
      playerPoints: perfA.points,
      opponentPoints: perfB.points,
      playerScore: perfA.correct,
      opponentScore: perfB.correct,
      playerTimeMs: perfA.totalTimeMs,
      opponentTimeMs: perfB.totalTimeMs,
    });
    const outcomeB: "win" | "draw" | "loss" =
      outcomeA === "win" ? "loss" : outcomeA === "loss" ? "win" : "draw";

    const instA = instansiRatings[ghostA.instansiCode];
    const instB = instansiRatings[ghostB.instansiCode];
    const preEloA = ghostA.elo;
    const preEloB = ghostB.elo;
    const preInstEloA = instA.elo;
    const preInstEloB = instB.elo;

    const calcA = calculateDuelElo({
      playerElo: preEloA,
      opponentElo: preEloB,
      playerGamesPlayed: ghostA.gamesPlayed,
      playerInstansiElo: preInstEloA,
      opponentInstansiElo: preInstEloB,
      outcome: outcomeA,
      difficulty,
    });
    const calcB = calculateDuelElo({
      playerElo: preEloB,
      opponentElo: preEloA,
      playerGamesPlayed: ghostB.gamesPlayed,
      playerInstansiElo: preInstEloB,
      opponentInstansiElo: preInstEloA,
      outcome: outcomeB,
      difficulty,
    });

    // Update Ghost A
    ghostA.elo = Math.max(100, preEloA + calcA.playerDelta);
    ghostA.gamesPlayed += 1;
    if (outcomeA === "win") {
      ghostA.wins += 1;
      ghostA.currentStreak += 1;
      ghostA.bestStreak = Math.max(ghostA.bestStreak, ghostA.currentStreak);
    } else if (outcomeA === "loss") {
      ghostA.losses += 1;
      ghostA.currentStreak = 0;
    } else {
      ghostA.draws += 1;
    }
    ghostA.correctAnswers += perfA.correct;
    ghostA.totalQuestions += 5;

    // Update Ghost B
    ghostB.elo = Math.max(100, preEloB + calcB.playerDelta);
    ghostB.gamesPlayed += 1;
    if (outcomeB === "win") {
      ghostB.wins += 1;
      ghostB.currentStreak += 1;
      ghostB.bestStreak = Math.max(ghostB.bestStreak, ghostB.currentStreak);
    } else if (outcomeB === "loss") {
      ghostB.losses += 1;
      ghostB.currentStreak = 0;
    } else {
      ghostB.draws += 1;
    }
    ghostB.correctAnswers += perfB.correct;
    ghostB.totalQuestions += 5;

    // Update Instansi A & Instansi B directly from this individual match
    instA.elo = Math.max(1000, Math.min(3000, preInstEloA + calcA.instansiDelta));
    instA.matches += 1;
    if (outcomeA === "win") instA.wins += 1;
    instA.correctAnswers += perfA.correct;
    instA.totalQuestions += 5;

    instB.elo = Math.max(1000, Math.min(3000, preInstEloB + calcB.instansiDelta));
    instB.matches += 1;
    if (outcomeB === "win") instB.wins += 1;
    instB.correctAnswers += perfB.correct;
    instB.totalQuestions += 5;

    const matchKey = `ghm_${String(m + 1).padStart(3, "0")}`;

    historyByGhostId[idA].push({
      id: `${matchKey}_a`,
      offsetFromStartMs,
      difficulty,
      topic,
      playerInstansi: ghostA.instansiCode,
      opponentId: idB,
      opponentName: ghostB.nickname,
      opponentInstansi: ghostB.instansiCode,
      opponentElo: preEloB,
      playerScore: perfA.correct,
      opponentScore: perfB.correct,
      playerPoints: perfA.points,
      opponentPoints: perfB.points,
      playerTimeMs: perfA.totalTimeMs,
      opponentTimeMs: perfB.totalTimeMs,
      outcome: outcomeA,
      eloDelta: calcA.playerDelta,
      instansiDelta: calcA.instansiDelta,
    });

    historyByGhostId[idB].push({
      id: `${matchKey}_b`,
      offsetFromStartMs,
      difficulty,
      topic,
      playerInstansi: ghostB.instansiCode,
      opponentId: idA,
      opponentName: ghostA.nickname,
      opponentInstansi: ghostA.instansiCode,
      opponentElo: preEloA,
      playerScore: perfB.correct,
      opponentScore: perfA.correct,
      playerPoints: perfB.points,
      opponentPoints: perfA.points,
      playerTimeMs: perfB.totalTimeMs,
      opponentTimeMs: perfA.totalTimeMs,
      outcome: outcomeB,
      eloDelta: calcB.playerDelta,
      instansiDelta: calcB.instansiDelta,
    });
  }

  // Reverse histories so newest match appears first
  for (const id of allGhostIds) {
    historyByGhostId[id].reverse();
  }

  const players = allGhostIds
    .map((id) => ghostMap[id])
    .sort((a, b) => b.elo - a.elo || b.wins - a.wins || a.nickname.localeCompare(b.nickname));

  return {
    players,
    playersById: ghostMap,
    historyByGhostId,
    instansiRatings,
    totalSimulatedMatches: LEDGER_MATCH_COUNT,
  };
}

export function getGhostLedger(): GhostLedgerSnapshot {
  if (!cachedLedger) {
    cachedLedger = buildGhostLedger();
  }
  return cachedLedger;
}

export function getGhostBaselineStats(ghostId: string): GhostStatsEntry | null {
  return getGhostLedger().playersById[ghostId] ?? null;
}

export function getGhostLeaderboardBaseline(): GhostStatsEntry[] {
  return getGhostLedger().players;
}

export function getGhostDerivedInstansiRatings(): Record<string, GhostInstansiDerivedEntry> {
  const src = getGhostLedger().instansiRatings;
  const copy: Record<string, GhostInstansiDerivedEntry> = {};
  for (const [code, val] of Object.entries(src)) {
    copy[code] = { ...val };
  }
  return copy;
}

/**
 * Returns the ghost player's 24-hour simulated match history anchored to
 * `[now - 24h .. now - 10m]` (snapped to 15-minute buckets for stable display).
 */
export function getGhostSeedHistoryItems(
  ghostId: string,
  nowMs = Date.now()
): MatchHistoryItem[] {
  const rawList = getGhostLedger().historyByGhostId[ghostId];
  if (!rawList || rawList.length === 0) return [];
  const anchorEnd = Math.floor(nowMs / WINDOW_BUCKET_MS) * WINDOW_BUCKET_MS;
  const windowStart = anchorEnd - DAY_MS;

  return rawList.map((m) => ({
    id: m.id,
    timestamp: windowStart + m.offsetFromStartMs,
    difficulty: m.difficulty,
    topic: m.topic,
    isRanked: true,
    forfeited: false,
    matchMode: "online",
    playerInstansi: m.playerInstansi,
    opponentName: m.opponentName,
    opponentInstansi: m.opponentInstansi,
    opponentElo: m.opponentElo,
    playerScore: m.playerScore,
    opponentScore: m.opponentScore,
    playerPoints: m.playerPoints,
    opponentPoints: m.opponentPoints,
    playerTimeMs: m.playerTimeMs,
    opponentTimeMs: m.opponentTimeMs,
    outcome: m.outcome,
    eloDelta: m.eloDelta,
    instansiDelta: m.instansiDelta,
  }));
}

// =========================================================================
// DYNAMIC ACTIVE GHOST POOL (20–45 ACTIVE GHOSTS, 5-SECOND LIVE DRIFT)
// =========================================================================

export function getActiveGhostIds(nowMs = Date.now()): Set<string> {
  const bucket = Math.floor(nowMs / WINDOW_BUCKET_MS);
  const rng = createMulberry32((bucket ^ 0x5f3759df) >>> 0);

  // Diurnal curve (higher during Indonesian daytime/evening, quieter late night), always in [20, 45]
  const hour = new Date(nowMs).getHours();
  const peakWave = Math.sin(((hour - 6) / 24) * Math.PI * 2); // [-1..1], peaks around 12:00-18:00
  const center = 32 + Math.round(peakWave * 7); // ~25..39
  const spread = Math.round((rng() - 0.5) * 10); // -5..+5
  const baseCount = Math.max(22, Math.min(43, center + spread));

  // Smooth deterministic 5-second micro-fluctuation (-2..+2) so active count shifts naturally
  const tick5s = Math.floor(nowMs / 5_000);
  const tickRng = createMulberry32((tick5s ^ 0x9e3779b9) >>> 0);
  const drift = Math.floor(tickRng() * 5) - 2; // -2, -1, 0, +1, +2
  const activeCount = Math.max(20, Math.min(45, baseCount + drift));

  // Fisher-Yates shuffle over the 47 ghost IDs for this 15-minute window
  const ids = GHOST_ROSTER.map((g) => g.ghostId);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = ids[i];
    ids[i] = ids[j];
    ids[j] = tmp;
  }

  return new Set(ids.slice(0, activeCount));
}

/**
 * Progressive probabilistic fallback timing for Ranked matchmaking:
 * - 0..2.9s: Reserved for live human queue matching
 * - 3s, 4s, 5s, 6s, 7s: Escalating hazard probability scaled by active ghost density (20..45)
 * - 8s: 100% guaranteed fallback
 */
export function rollProgressiveGhostFallbackDelayMs(activeGhostCount: number): number {
  const clampedCount = Math.max(20, Math.min(45, activeGhostCount));
  // 0.85x at 20 active ghosts -> 1.15x at 45 active ghosts
  const densityScale = 0.85 + ((clampedCount - 20) / 25) * 0.3;

  const schedule: Array<{ sec: number; baseProb: number }> = [
    { sec: 3, baseProb: 0.1 },
    { sec: 4, baseProb: 0.18 },
    { sec: 5, baseProb: 0.28 },
    { sec: 6, baseProb: 0.42 },
    { sec: 7, baseProb: 0.6 },
  ];

  for (const step of schedule) {
    const prob = Math.min(0.85, step.baseProb * densityScale);
    if (Math.random() < prob) {
      // Natural ±160ms jitter so arrival feels organic
      const jitter = Math.round((Math.random() - 0.5) * 320);
      return Math.max(2950, Math.min(7850, step.sec * 1000 + jitter));
    }
  }

  // Hard 8-second guarantee
  return 8000;
}

/**
 * Picks a matchmaking rival directly from the 20–45 currently active ghost players,
 * using live Firestore ghost overrides when available so Elo matches the leaderboard.
 */
export function pickActiveGhostOpponent(params: {
  playerInstansiCode: string;
  playerElo: number;
  targetInstansiCode?: string | null;
  liveGhostStats?: Record<string, GhostStatsEntry>;
  nowMs?: number;
}): SimulatedOpponent {
  const now = params.nowMs ?? Date.now();
  const ledger = getGhostLedger();
  const activeIds = getActiveGhostIds(now);

  const resolveGhost = (ghostId: string): GhostStatsEntry =>
    params.liveGhostStats?.[ghostId] ?? ledger.playersById[ghostId];

  const allResolved = GHOST_ROSTER.map((g) => resolveGhost(g.ghostId));
  const activeResolved = allResolved.filter((g) => activeIds.has(g.ghostId));

  let candidates: GhostStatsEntry[];
  if (params.targetInstansiCode && INSTANSI_MAP[params.targetInstansiCode]) {
    const activeSame = activeResolved.filter(
      (g) => g.instansiCode === params.targetInstansiCode
    );
    candidates =
      activeSame.length > 0
        ? activeSame
        : allResolved.filter((g) => g.instansiCode === params.targetInstansiCode);
  } else {
    const activeOther = activeResolved.filter(
      (g) => g.instansiCode !== params.playerInstansiCode
    );
    candidates =
      activeOther.length > 0
        ? activeOther
        : allResolved.filter((g) => g.instansiCode !== params.playerInstansiCode);
  }

  if (candidates.length === 0) {
    candidates = allResolved;
  }

  // Sort by Elo proximity and choose randomly from the closest 6 active candidates
  const sorted = [...candidates].sort(
    (a, b) => Math.abs(a.elo - params.playerElo) - Math.abs(b.elo - params.playerElo)
  );
  const topWindow = sorted.slice(0, Math.min(6, sorted.length));
  const chosen = topWindow[Math.floor(Math.random() * topWindow.length)] ?? sorted[0];
  const instansi: Instansi = getInstansi(chosen.instansiCode);

  return {
    ghostId: chosen.ghostId,
    nickname: chosen.nickname,
    instansi,
    elo: chosen.elo,
    gamesPlayed: chosen.gamesPlayed,
    isGhost: true,
  };
}

export function formatRelativeTimeAgo(timestampMs: number, nowMs = Date.now()): string {
  const diffMs = Math.max(0, nowMs - timestampMs);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} mnt lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 hari lalu";
  return `${days} hari lalu`;
}
