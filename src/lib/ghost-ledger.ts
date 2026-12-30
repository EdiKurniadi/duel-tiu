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
// 97 GHOST PLAYERS ACROSS ALL 23 ACTIVE SSCASN INSTANSI
// Distribution weighted by official BKN CPNS applicant popularity:
//  - Mega-popular (Kemenimipas 9, Kemenag 9, Kemenkum 8, Kemenkes 7, Kejagung 7)
//  - High-popular (Kemenkeu 6, Kemendiktisaintek 5, Kemendikdasmen 5, MA 4, BPK 4, BPS 4)
//  - Mid-popular  (BGN 3, Kemenhut 3, Kemendukbangga 3, BPKP 3, Kementan 3)
//  - Selective / low-applicant (KKP 2, Kemenlu 2, BSSN 2, BIN 2, Polri 2, KemenHAM 2, Kemenkop 2)
// Total = 97 accounts (ghost-01..ghost-47 preserved verbatim for Firestore compatibility)
// =========================================================================

export interface GhostProfileSeed {
  ghostId: string;
  nickname: string;
  instansiCode: string;
  /** Underlying accuracy/speed skill factor in [0.36, 0.87] for realistic tier spread */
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
  // === ORIGINAL 47 GHOSTS (PRESERVED VERBATIM FOR FIRESTORE IMMUTABILITY) ===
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

  // === 50 ADDITIONAL GHOSTS WEIGHTED BY OFFICIAL BKN CPNS APPLICANT VOLUME ===
  // Kemenimipas (+7 => total 9; pecahan Kemenkumham, pelamar terbanyak nasional)
  { ghostId: "ghost-48", nickname: "taruna_imigrasi", instansiCode: "kemenimipas", skill: 0.78 },
  { ghostId: "ghost-49", nickname: "PejuangSKD119", instansiCode: "kemenimipas", skill: 0.67 },
  { ghostId: "ghost-50", nickname: "Bayu Pratama", instansiCode: "kemenimipas", skill: 0.63 },
  { ghostId: "ghost-51", nickname: "dwi.pas26", instansiCode: "kemenimipas", skill: 0.59 },
  { ghostId: "ghost-52", nickname: "Rangga", instansiCode: "kemenimipas", skill: 0.53 },
  { ghostId: "ghost-53", nickname: "SiapSKD841", instansiCode: "kemenimipas", skill: 0.47 },
  { ghostId: "ghost-54", nickname: "candra_98", instansiCode: "kemenimipas", skill: 0.41 },

  // Kemenag (+7 => total 9; ±411k pelamar CPNS 2024)
  { ghostId: "ghost-55", nickname: "farhan_kmg", instansiCode: "kemenag", skill: 0.79 },
  { ghostId: "ghost-56", nickname: "Siti Rahmawati", instansiCode: "kemenag", skill: 0.71 },
  { ghostId: "ghost-57", nickname: "CalonASN544", instansiCode: "kemenag", skill: 0.65 },
  { ghostId: "ghost-58", nickname: "laila", instansiCode: "kemenag", skill: 0.61 },
  { ghostId: "ghost-59", nickname: "ahmad.tiu", instansiCode: "kemenag", skill: 0.54 },
  { ghostId: "ghost-60", nickname: "Nadia Putri", instansiCode: "kemenag", skill: 0.48 },
  { ghostId: "ghost-61", nickname: "TimCASN902", instansiCode: "kemenag", skill: 0.40 },

  // Kemenkum (+6 => total 8; pecahan Kemenkumham)
  { ghostId: "ghost-62", nickname: "hukum_gas26", instansiCode: "kemenkum", skill: 0.80 },
  { ghostId: "ghost-63", nickname: "Andi Kurniawan", instansiCode: "kemenkum", skill: 0.70 },
  { ghostId: "ghost-64", nickname: "FokusTIU214", instansiCode: "kemenkum", skill: 0.64 },
  { ghostId: "ghost-65", nickname: "citra", instansiCode: "kemenkum", skill: 0.56 },
  { ghostId: "ghost-66", nickname: "bagus.skd", instansiCode: "kemenkum", skill: 0.50 },
  { ghostId: "ghost-67", nickname: "SobatCASN778", instansiCode: "kemenkum", skill: 0.43 },

  // Kemenkes (+5 => total 7; ±103k pelamar CPNS 2024)
  { ghostId: "ghost-68", nickname: "nakes_skd", instansiCode: "kemenkes", skill: 0.81 },
  { ghostId: "ghost-69", nickname: "Dewi Anggraini", instansiCode: "kemenkes", skill: 0.72 },
  { ghostId: "ghost-70", nickname: "KsatriaTIU336", instansiCode: "kemenkes", skill: 0.65 },
  { ghostId: "ghost-71", nickname: "fika", instansiCode: "kemenkes", skill: 0.55 },
  { ghostId: "ghost-72", nickname: "dr_tiu25", instansiCode: "kemenkes", skill: 0.46 },

  // Kejaksaan RI (+5 => total 7; ±80k pelamar CPNS 2024)
  { ghostId: "ghost-73", nickname: "adhyaksa26", instansiCode: "kejagung", skill: 0.82 },
  { ghostId: "ghost-74", nickname: "Rizki Ramadhan", instansiCode: "kejagung", skill: 0.73 },
  { ghostId: "ghost-75", nickname: "GarudaASN490", instansiCode: "kejagung", skill: 0.64 },
  { ghostId: "ghost-76", nickname: "gilang", instansiCode: "kejagung", skill: 0.57 },
  { ghostId: "ghost-77", nickname: "vera.jaksa", instansiCode: "kejagung", skill: 0.49 },

  // Kemenkeu (+3 => total 6; ±39k pelamar, persaingan ketat)
  { ghostId: "ghost-78", nickname: "pajak_pro99", instansiCode: "kemenkeu", skill: 0.86 },
  { ghostId: "ghost-79", nickname: "BintangASN284", instansiCode: "kemenkeu", skill: 0.75 },
  { ghostId: "ghost-80", nickname: "Fadhil Nugroho", instansiCode: "kemenkeu", skill: 0.69 },

  // Kemendiktisaintek (+3 => total 5; pecahan Kemendikbudristek ±66k)
  { ghostId: "ghost-81", nickname: "dosen_muda26", instansiCode: "kemendiktisaintek", skill: 0.83 },
  { ghostId: "ghost-82", nickname: "JuaraCAT628", instansiCode: "kemendiktisaintek", skill: 0.64 },
  { ghostId: "ghost-83", nickname: "rima", instansiCode: "kemendiktisaintek", skill: 0.54 },

  // Kemendikdasmen (+3 => total 5; pecahan Kemendikbudristek)
  { ghostId: "ghost-84", nickname: "Maya Kusuma", instansiCode: "kemendikdasmen", skill: 0.75 },
  { ghostId: "ghost-85", nickname: "PejuangSKD557", instansiCode: "kemendikdasmen", skill: 0.62 },
  { ghostId: "ghost-86", nickname: "agung.id", instansiCode: "kemendikdasmen", skill: 0.48 },

  // Mahkamah Agung (+2 => total 4)
  { ghostId: "ghost-87", nickname: "panitera26", instansiCode: "ma", skill: 0.77 },
  { ghostId: "ghost-88", nickname: "Surya Wijaya", instansiCode: "ma", skill: 0.55 },

  // BPK RI (+2 => total 4; ±20k pelamar)
  { ghostId: "ghost-89", nickname: "auditor_tiu", instansiCode: "bpk", skill: 0.85 },
  { ghostId: "ghost-90", nickname: "CalonASN913", instansiCode: "bpk", skill: 0.63 },

  // BPS (+2 => total 4)
  { ghostId: "ghost-91", nickname: "stis_gas26", instansiCode: "bps", skill: 0.86 },
  { ghostId: "ghost-92", nickname: "Novianti", instansiCode: "bps", skill: 0.66 },

  // Mid-tier (+1 each => total 3 each)
  { ghostId: "ghost-93", nickname: "gizi_asn26", instansiCode: "bgn", skill: 0.72 },
  { ghostId: "ghost-94", nickname: "rimbawan_tiu", instansiCode: "kemenhut", skill: 0.67 },
  { ghostId: "ghost-95", nickname: "SiapSKD382", instansiCode: "kemendukbangga", skill: 0.64 },
  { ghostId: "ghost-96", nickname: "Teguh Santoso", instansiCode: "bpkp", skill: 0.62 },
  { ghostId: "ghost-97", nickname: "agro_skd", instansiCode: "kementan", skill: 0.69 },
];

export const GHOST_ID_SET = new Set<string>(GHOST_ROSTER.map((g) => g.ghostId));

export function isGhostPlayerId(playerId: string): boolean {
  return GHOST_ID_SET.has(playerId);
}

// =========================================================================
// DETERMINISTIC PRNG (Mulberry32) & 24-HOUR SIMULATED MATCH LEDGER (97 GHOSTS)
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
  const accuracy = Math.max(0.26, Math.min(0.93, skill - diffPenalty));

  let correct = 0;
  let points = 0;
  let totalTimeMs = 0;

  for (let q = 0; q < 5; q++) {
    const isCorrect = rng() < accuracy;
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
const LEDGER_MATCH_COUNT = 540; // ~11.1 duels per ghost across 97 accounts over 24 hours

let cachedLedger: GhostLedgerSnapshot | null = null;

function buildGhostLedger(): GhostLedgerSnapshot {
  const rng = createMulberry32(0x2026097d);

  // Initialize all 97 ghosts at official starting 1200 Elo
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

  // Spread 540 cross-instansi 1v1 matches monotonically across [5 min .. 23h 50m] from 1 day ago
  const spanMs = DAY_MS - 15 * 60 * 1000;
  const stepMs = spanMs / LEDGER_MATCH_COUNT;

  for (let m = 0; m < LEDGER_MATCH_COUNT; m++) {
    const jitter = Math.round((rng() - 0.5) * stepMs * 0.65);
    const offsetFromStartMs = Math.max(
      4 * 60 * 1000,
      Math.min(DAY_MS - 8 * 60 * 1000, Math.round(5 * 60 * 1000 + m * stepMs + jitter))
    );

    // Prioritize ghosts with fewer games so every ghost plays ~9–14 duels over 24h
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
    const topPoolSize = Math.min(10, candidatesB.length);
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
 * `[now - 24h .. now - 8m]` (snapped to 15-minute buckets for stable display).
 */
export function getGhostSeedHistoryItems(
  ghostId: string,
  nowMs = Date.now()
): MatchHistoryItem[] {
  const rawList = getGhostLedger().historyByGhostId[ghostId];
  if (!rawList || rawList.length === 0) return [];
  // End static 24h baseline 45 minutes ago so live 2-minute ghost duels sit cleanly at the top
  const anchorEnd = Math.floor(nowMs / WINDOW_BUCKET_MS) * WINDOW_BUCKET_MS - 45 * 60 * 1000;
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
// PROBABILISTIC DURATION-DEPENDENT PRESENCE ENGINE (16–97 ACTIVE, 5s TICKS)
// - Increasing hazard Active -> Off (average session 5–20 minutes)
// - Increasing hazard Off -> Active (modulated by Indonesian diurnal activity)
// - Strictly bounded in [16, 97] active ghosts
// - Supports explicit wakeGhostPlayer() when matchmaking wakes an offline ghost
// =========================================================================

export const MIN_ACTIVE_GHOSTS = 16;
export const MAX_ACTIVE_GHOSTS = GHOST_ROSTER.length; // 97
const PRESENCE_TICK_MS = 5_000;
const PRESENCE_WARMUP_TICKS = 480; // 40 minutes of virtual 5s steps for natural equilibrium

interface GhostPresenceRecord {
  isActive: boolean;
  stateElapsedSec: number;
}

interface GhostPresenceEngineState {
  lastTickIndex: number;
  ghosts: Record<string, GhostPresenceRecord>;
}

let presenceState: GhostPresenceEngineState | null = null;

/**
 * Per-5s-tick probability of transitioning Active -> Offline.
 * Monotonically increasing with continuous time active (mean session ~5–20 min).
 */
function computeTurnOffHazard(elapsedSec: number): number {
  const mins = elapsedSec / 60;
  if (mins < 2) return 0.0015 + mins * 0.001; // 0.15%..0.35%
  if (mins < 10) return 0.0035 + (mins - 2) * 0.0022; // 0.35%..2.11%
  if (mins < 20) return 0.0211 + (mins - 10) * 0.0065; // 2.11%..8.61%
  return Math.min(0.24, 0.0861 + (mins - 20) * 0.012); // 8.61%..24%
}

/**
 * Per-5s-tick probability of transitioning Offline -> Active.
 * Monotonically increasing with continuous time offline, modulated by time of day.
 */
function computeTurnOnHazard(elapsedSec: number, hour: number): number {
  const mins = elapsedSec / 60;
  let base: number;
  if (mins < 2) base = 0.0012 + mins * 0.0008;
  else if (mins < 12) base = 0.0028 + (mins - 2) * 0.0018;
  else if (mins < 24) base = 0.0208 + (mins - 12) * 0.0045;
  else base = Math.min(0.2, 0.0748 + (mins - 24) * 0.01);

  // Diurnal activity wave: quieter late night (01:00–05:00), busier midday/evening (11:00–22:00)
  const peakWave = Math.sin(((hour - 7) / 24) * Math.PI * 2); // [-1..1]
  const diurnalScale = 0.68 + (peakWave + 1) * 0.36; // 0.68x .. 1.40x
  return Math.min(0.26, base * diurnalScale);
}

function advancePresenceOneTick(state: GhostPresenceEngineState, tickIndex: number): void {
  const tickMs = tickIndex * PRESENCE_TICK_MS;
  const hour = new Date(tickMs).getHours();
  const rng = createMulberry32((tickIndex * 2654435761) >>> 0);

  let activeCount = 0;
  for (const g of GHOST_ROSTER) {
    if (state.ghosts[g.ghostId]?.isActive) activeCount += 1;
  }

  for (const g of GHOST_ROSTER) {
    const rec = state.ghosts[g.ghostId];
    rec.stateElapsedSec += 5;

    if (rec.isActive) {
      if (activeCount > MIN_ACTIVE_GHOSTS) {
        const pOff = computeTurnOffHazard(rec.stateElapsedSec);
        if (rng() < pOff) {
          rec.isActive = false;
          rec.stateElapsedSec = 0;
          activeCount -= 1;
        }
      }
    } else {
      if (activeCount < MAX_ACTIVE_GHOSTS) {
        const pOn = computeTurnOnHazard(rec.stateElapsedSec, hour);
        if (rng() < pOn) {
          rec.isActive = true;
          rec.stateElapsedSec = 0;
          activeCount += 1;
        }
      }
    }
  }

  // Hard floor guarantee: never drop below 16 active ghosts
  if (activeCount < MIN_ACTIVE_GHOSTS) {
    const offlineSorted = GHOST_ROSTER.map((g) => g.ghostId)
      .filter((id) => !state.ghosts[id].isActive)
      .sort((a, b) => state.ghosts[b].stateElapsedSec - state.ghosts[a].stateElapsedSec);
    for (const id of offlineSorted) {
      if (activeCount >= MIN_ACTIVE_GHOSTS) break;
      state.ghosts[id].isActive = true;
      state.ghosts[id].stateElapsedSec = 0;
      activeCount += 1;
    }
  }

  state.lastTickIndex = tickIndex;
}

function initializePresenceState(targetTick: number): GhostPresenceEngineState {
  const startTick = targetTick - PRESENCE_WARMUP_TICKS;
  const initRng = createMulberry32((startTick ^ 0x5f3759df) >>> 0);
  const ghosts: Record<string, GhostPresenceRecord> = {};

  for (const g of GHOST_ROSTER) {
    const isActive = initRng() < 0.45;
    ghosts[g.ghostId] = {
      isActive,
      stateElapsedSec: Math.floor(initRng() * 900), // 0..15 min initial age
    };
  }

  const state: GhostPresenceEngineState = {
    lastTickIndex: startTick,
    ghosts,
  };

  for (let t = startTick + 1; t <= targetTick; t++) {
    advancePresenceOneTick(state, t);
  }

  return state;
}

function syncPresenceToNow(nowMs = Date.now()): GhostPresenceEngineState {
  const targetTick = Math.floor(nowMs / PRESENCE_TICK_MS);
  if (
    !presenceState ||
    targetTick < presenceState.lastTickIndex ||
    targetTick - presenceState.lastTickIndex > PRESENCE_WARMUP_TICKS
  ) {
    presenceState = initializePresenceState(targetTick);
    return presenceState;
  }

  for (let t = presenceState.lastTickIndex + 1; t <= targetTick; t++) {
    advancePresenceOneTick(presenceState, t);
  }
  return presenceState;
}

/**
 * Returns the live Set of currently active ghost player IDs (always bounded in [16, 97]).
 */
export function getActiveGhostIds(nowMs = Date.now()): Set<string> {
  const state = syncPresenceToNow(nowMs);
  const active = new Set<string>();
  for (const g of GHOST_ROSTER) {
    if (state.ghosts[g.ghostId]?.isActive) {
      active.add(g.ghostId);
    }
  }
  return active;
}

/**
 * Explicitly flips an offline ghost player to ACTIVE (online) with a fresh session timer,
 * e.g. when matchmaking wakes a suitable offline ghost at seconds 6, 7, or 8.
 */
export function wakeGhostPlayer(ghostId: string, nowMs = Date.now()): void {
  if (!isGhostPlayerId(ghostId)) return;
  const state = syncPresenceToNow(nowMs);
  state.ghosts[ghostId] = {
    isActive: true,
    stateElapsedSec: 0,
  };
}

// =========================================================================
// ELO-MATCHED ACTIVE GHOST MATCHMAKING + 6–8s OFFLINE WAKE-UP FALLBACK
// =========================================================================

export const GHOST_ELO_STAGE1_RANGE = 150;
export const GHOST_ELO_STAGE2_RANGE = 250;

function resolveAllGhosts(
  liveGhostStats?: Record<string, GhostStatsEntry>
): GhostStatsEntry[] {
  const ledger = getGhostLedger();
  return GHOST_ROSTER.map((g) => liveGhostStats?.[g.ghostId] ?? ledger.playersById[g.ghostId]);
}

function matchesInstansiRule(
  ghost: GhostStatsEntry,
  playerInstansiCode: string,
  targetInstansiCode?: string | null
): boolean {
  if (targetInstansiCode && INSTANSI_MAP[targetInstansiCode]) {
    return ghost.instansiCode === targetInstansiCode;
  }
  return ghost.instansiCode !== playerInstansiCode;
}

/**
 * Progressive probabilistic fallback timing when a suitable ACTIVE ghost is available:
 * - Stage 1 (±150 Elo): 3s, 4s, 5s, 6s, 7s, guaranteed 8s
 * - Stage 2 (±250 Elo): 4s, 5s, 6s, 7s, guaranteed 8s
 */
export function rollProgressiveGhostFallbackDelayMs(
  activeGhostCount: number,
  minSecond: 3 | 4 = 3
): number {
  const clampedCount = Math.max(MIN_ACTIVE_GHOSTS, Math.min(MAX_ACTIVE_GHOSTS, activeGhostCount));
  // 0.82x at 16 active ghosts -> 1.18x at 97 active ghosts
  const densityScale =
    0.82 +
    ((clampedCount - MIN_ACTIVE_GHOSTS) / (MAX_ACTIVE_GHOSTS - MIN_ACTIVE_GHOSTS)) * 0.36;

  const schedule: Array<{ sec: number; baseProb: number }> = [
    { sec: 3, baseProb: 0.1 },
    { sec: 4, baseProb: 0.18 },
    { sec: 5, baseProb: 0.28 },
    { sec: 6, baseProb: 0.42 },
    { sec: 7, baseProb: 0.6 },
  ].filter((step) => step.sec >= minSecond);

  for (const step of schedule) {
    const prob = Math.min(0.85, step.baseProb * densityScale);
    if (Math.random() < prob) {
      const jitter = Math.round((Math.random() - 0.5) * 320);
      return Math.max(minSecond * 1000 - 100, Math.min(7850, step.sec * 1000 + jitter));
    }
  }

  return 8000;
}

/**
 * Probabilistic wake-up timing when NO active ghost fits the ±150..±250 Elo window:
 * triggers strictly at second 6, 7, or 8 (100% guaranteed at 8s).
 */
export function rollOfflineWakeFallbackDelayMs(): number {
  const r = Math.random();
  if (r < 0.32) {
    return 6000 + Math.round((Math.random() - 0.5) * 300); // ~5.85s..6.15s
  }
  if (r < 0.68) {
    return 7000 + Math.round((Math.random() - 0.5) * 300); // ~6.85s..7.15s
  }
  return 8000; // guaranteed by second 8
}

export interface MatchmakingGhostPlan {
  fallbackDelayMs: number;
  stage2DelayMs: number | null;
  requiresWakeOffline: boolean;
  maxEloDiff: number;
}

/**
 * Plans Ranked fallback timing based on whether any currently active ghost matches
 * the player's Elo window (±150 Stage 1, widening to ±250 Stage 2) and instansi rule.
 * If no active ghost fits, delays fallback to second 6, 7, or 8 to wake an offline ghost.
 */
export function planMatchmakingGhostFallback(params: {
  playerInstansiCode: string;
  playerElo: number;
  targetInstansiCode?: string | null;
  liveGhostStats?: Record<string, GhostStatsEntry>;
  nowMs?: number;
}): MatchmakingGhostPlan {
  const now = params.nowMs ?? Date.now();
  const activeIds = getActiveGhostIds(now);
  const allGhosts = resolveAllGhosts(params.liveGhostStats);
  const eligibleActive = allGhosts.filter(
    (g) =>
      activeIds.has(g.ghostId) &&
      matchesInstansiRule(g, params.playerInstansiCode, params.targetInstansiCode)
  );

  const stage1Active = eligibleActive.filter(
    (g) => Math.abs(g.elo - params.playerElo) <= GHOST_ELO_STAGE1_RANGE
  );
  if (stage1Active.length > 0) {
    const fallbackDelayMs = rollProgressiveGhostFallbackDelayMs(activeIds.size, 3);
    const stage2DelayMs =
      fallbackDelayMs > 3600 ? Math.min(4000, fallbackDelayMs - 1200) : null;
    return {
      fallbackDelayMs,
      stage2DelayMs,
      requiresWakeOffline: false,
      maxEloDiff: fallbackDelayMs >= 4000 ? GHOST_ELO_STAGE2_RANGE : GHOST_ELO_STAGE1_RANGE,
    };
  }

  const stage2Active = eligibleActive.filter(
    (g) => Math.abs(g.elo - params.playerElo) <= GHOST_ELO_STAGE2_RANGE
  );
  if (stage2Active.length > 0) {
    const fallbackDelayMs = rollProgressiveGhostFallbackDelayMs(activeIds.size, 4);
    const stage2DelayMs = Math.min(3500, Math.max(2500, fallbackDelayMs - 1000));
    return {
      fallbackDelayMs,
      stage2DelayMs,
      requiresWakeOffline: false,
      maxEloDiff: GHOST_ELO_STAGE2_RANGE,
    };
  }

  // No active ghost fits ±150..±250 Elo -> wait until second 6, 7, or 8 and wake a fitting offline ghost
  const fallbackDelayMs = rollOfflineWakeFallbackDelayMs();
  return {
    fallbackDelayMs,
    stage2DelayMs: 3800,
    requiresWakeOffline: true,
    maxEloDiff: GHOST_ELO_STAGE2_RANGE,
  };
}

/**
 * Picks a matchmaking rival from currently active ghosts within the Elo window (±150 -> ±250).
 * If no active ghost fits, selects the best-matching OFFLINE ghost, explicitly wakes it
 * into the active pool via wakeGhostPlayer(), and returns it for the duel.
 */
export function pickActiveGhostOpponent(params: {
  playerInstansiCode: string;
  playerElo: number;
  targetInstansiCode?: string | null;
  liveGhostStats?: Record<string, GhostStatsEntry>;
  maxEloDiff?: number;
  nowMs?: number;
}): SimulatedOpponent {
  const now = params.nowMs ?? Date.now();
  const activeIds = getActiveGhostIds(now);
  const allGhosts = resolveAllGhosts(params.liveGhostStats);
  const eloCap = params.maxEloDiff ?? GHOST_ELO_STAGE2_RANGE;

  const eligibleAll = allGhosts.filter((g) =>
    matchesInstansiRule(g, params.playerInstansiCode, params.targetInstansiCode)
  );
  const pool = eligibleAll.length > 0 ? eligibleAll : allGhosts;

  // 1. Prefer currently ACTIVE ghosts within the Elo matching window (Stage 1 ±150, then ±eloCap)
  const activePool = pool.filter((g) => activeIds.has(g.ghostId));
  const activeStage1 = activePool.filter(
    (g) => Math.abs(g.elo - params.playerElo) <= GHOST_ELO_STAGE1_RANGE
  );
  const activeStage2 =
    activeStage1.length > 0
      ? activeStage1
      : activePool.filter((g) => Math.abs(g.elo - params.playerElo) <= eloCap);

  let chosen: GhostStatsEntry;

  if (activeStage2.length > 0) {
    const sorted = [...activeStage2].sort(
      (a, b) => Math.abs(a.elo - params.playerElo) - Math.abs(b.elo - params.playerElo)
    );
    const topWindow = sorted.slice(0, Math.min(5, sorted.length));
    chosen = topWindow[Math.floor(Math.random() * topWindow.length)] ?? sorted[0];
  } else {
    // 2. No active ghost fits -> wake the best-matching OFFLINE ghost and bring it online!
    const offlinePool = pool.filter((g) => !activeIds.has(g.ghostId));
    if (offlinePool.length > 0) {
      const sortedOffline = [...offlinePool].sort(
        (a, b) => Math.abs(a.elo - params.playerElo) - Math.abs(b.elo - params.playerElo)
      );
      const offlineInRange = sortedOffline.filter(
        (g) => Math.abs(g.elo - params.playerElo) <= eloCap
      );
      const wakeCandidates =
        offlineInRange.length > 0
          ? offlineInRange.slice(0, Math.min(4, offlineInRange.length))
          : sortedOffline.slice(0, Math.min(3, sortedOffline.length));
      chosen =
        wakeCandidates[Math.floor(Math.random() * wakeCandidates.length)] ?? sortedOffline[0];
      wakeGhostPlayer(chosen.ghostId, now);
    } else {
      // Edge case: all 97 ghosts are already active -> pick closest Elo active ghost
      const sortedActive = [...pool].sort(
        (a, b) => Math.abs(a.elo - params.playerElo) - Math.abs(b.elo - params.playerElo)
      );
      chosen = sortedActive[0];
    }
  }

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

// =========================================================================
// LIVE 2-MINUTE GHOST-VS-GHOST DUEL SIMULATOR
// - Runs 2–5 cross-instansi duels among currently active ghosts every 2 minutes
// - Updates both Individual Ghost Elo/stats AND Instansi Elo/stats
// - Time-epoch synchronized across clients with zero Firestore quota burn
// - Composes cleanly with real Firestore human-vs-ghost & human-vs-human deltas
// =========================================================================

export const LIVE_GHOST_DUEL_INTERVAL_MS = 2 * 60 * 1000;
const LIVE_SIM_WARMUP_EPOCHS = 20; // Last 40 minutes of 2-minute ticks on initial load
const LIVE_SIM_MAX_CATCHUP_EPOCHS = 180; // Re-anchor cleanly after 6h+ sleep

export interface LiveGhostDelta {
  elo: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  correctAnswers: number;
  totalQuestions: number;
}

export interface LiveInstansiDelta {
  elo: number;
  matches: number;
  wins: number;
  correctAnswers: number;
  totalQuestions: number;
}

export interface LiveGhostSimSnapshot {
  epochIndex: number;
  players: GhostStatsEntry[];
  playersById: Record<string, GhostStatsEntry>;
  ghostDeltas: Record<string, LiveGhostDelta>;
  prevGhostDeltas: Record<string, LiveGhostDelta>;
  instansiRatings: Record<string, GhostInstansiDerivedEntry>;
  instansiDeltas: Record<string, LiveInstansiDelta>;
  prevInstansiDeltas: Record<string, LiveInstansiDelta>;
  liveHistoryByGhostId: Record<string, MatchHistoryItem[]>;
  totalLiveMatches: number;
}

interface EpochDeltaCheckpoint {
  epochIndex: number;
  ghostDeltas: Record<string, LiveGhostDelta>;
  instansiDeltas: Record<string, LiveInstansiDelta>;
}

interface LiveGhostSimInternalState {
  lastEpoch: number;
  playersById: Record<string, GhostStatsEntry>;
  ghostDeltas: Record<string, LiveGhostDelta>;
  instansiRatings: Record<string, GhostInstansiDerivedEntry>;
  instansiDeltas: Record<string, LiveInstansiDelta>;
  liveHistoryByGhostId: Record<string, MatchHistoryItem[]>;
  recentCheckpoints: EpochDeltaCheckpoint[];
  totalLiveMatches: number;
  cachedSnapshot: LiveGhostSimSnapshot | null;
}

const GHOST_SKILL_BY_ID: Record<string, number> = Object.fromEntries(
  GHOST_ROSTER.map((g) => [g.ghostId, g.skill])
);

let liveSimState: LiveGhostSimInternalState | null = null;

function cloneGhostDeltas(src: Record<string, LiveGhostDelta>): Record<string, LiveGhostDelta> {
  const out: Record<string, LiveGhostDelta> = {};
  for (const [k, v] of Object.entries(src)) {
    out[k] = { ...v };
  }
  return out;
}

function cloneInstansiDeltas(
  src: Record<string, LiveInstansiDelta>
): Record<string, LiveInstansiDelta> {
  const out: Record<string, LiveInstansiDelta> = {};
  for (const [k, v] of Object.entries(src)) {
    out[k] = { ...v };
  }
  return out;
}

function createInitialLiveSimState(startEpoch: number): LiveGhostSimInternalState {
  const base = getGhostLedger();
  const playersById: Record<string, GhostStatsEntry> = {};
  const ghostDeltas: Record<string, LiveGhostDelta> = {};
  const liveHistoryByGhostId: Record<string, MatchHistoryItem[]> = {};

  for (const g of GHOST_ROSTER) {
    playersById[g.ghostId] = { ...base.playersById[g.ghostId] };
    ghostDeltas[g.ghostId] = {
      elo: 0,
      gamesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      correctAnswers: 0,
      totalQuestions: 0,
    };
    liveHistoryByGhostId[g.ghostId] = [];
  }

  const instansiRatings: Record<string, GhostInstansiDerivedEntry> = {};
  const instansiDeltas: Record<string, LiveInstansiDelta> = {};
  for (const inst of INSTANSI_LIST) {
    instansiRatings[inst.code] = { ...base.instansiRatings[inst.code] };
    instansiDeltas[inst.code] = {
      elo: 0,
      matches: 0,
      wins: 0,
      correctAnswers: 0,
      totalQuestions: 0,
    };
  }

  return {
    lastEpoch: startEpoch,
    playersById,
    ghostDeltas,
    instansiRatings,
    instansiDeltas,
    liveHistoryByGhostId,
    recentCheckpoints: [
      {
        epochIndex: startEpoch,
        ghostDeltas: cloneGhostDeltas(ghostDeltas),
        instansiDeltas: cloneInstansiDeltas(instansiDeltas),
      },
    ],
    totalLiveMatches: 0,
    cachedSnapshot: null,
  };
}

function advanceLiveGhostEpoch(state: LiveGhostSimInternalState, epochIndex: number): void {
  const epochMs = epochIndex * LIVE_GHOST_DUEL_INTERVAL_MS;
  const rng = createMulberry32(((epochIndex * 2246822519) ^ 0x9e3779b9) >>> 0);

  const activeIds = Array.from(getActiveGhostIds(epochMs));
  if (activeIds.length < 2) {
    state.lastEpoch = epochIndex;
    state.recentCheckpoints.push({
      epochIndex,
      ghostDeltas: cloneGhostDeltas(state.ghostDeltas),
      instansiDeltas: cloneInstansiDeltas(state.instansiDeltas),
    });
    if (state.recentCheckpoints.length > 5) {
      state.recentCheckpoints.shift();
    }
    state.cachedSnapshot = null;
    return;
  }

  // Simulate 2–5 cross-instansi duels among active ghosts every 2 minutes
  const baseDuels = activeIds.length >= 52 ? 3 : 2;
  const duelCount = Math.min(
    Math.floor(activeIds.length / 2),
    baseDuels + Math.floor(rng() * 3)
  );
  const usedInEpoch = new Set<string>();

  for (let d = 0; d < duelCount; d++) {
    const availA = activeIds.filter((id) => !usedInEpoch.has(id));
    if (availA.length < 2) break;

    const idA = availA[Math.floor(rng() * availA.length)];
    const ghostA = state.playersById[idA];
    if (!ghostA) continue;

    const availB = availA.filter(
      (id) => id !== idA && state.playersById[id]?.instansiCode !== ghostA.instansiCode
    );
    if (availB.length === 0) continue;

    availB.sort(
      (x, y) =>
        Math.abs(state.playersById[x].elo - ghostA.elo) -
        Math.abs(state.playersById[y].elo - ghostA.elo)
    );
    const candidateWindow = Math.min(6, availB.length);
    const idB = availB[Math.floor(rng() * candidateWindow)];
    const ghostB = state.playersById[idB];
    if (!ghostB) continue;

    usedInEpoch.add(idA);
    usedInEpoch.add(idB);

    const difficulty: "standard" | "hots" = rng() < 0.25 ? "hots" : "standard";
    const topic = LEDGER_TOPICS[Math.floor(rng() * LEDGER_TOPICS.length)];

    // Add subtle per-match form variance so upsets and leaderboard climbs feel organic
    const skillA = Math.max(
      0.3,
      Math.min(0.92, (GHOST_SKILL_BY_ID[idA] ?? 0.62) + (rng() - 0.5) * 0.09)
    );
    const skillB = Math.max(
      0.3,
      Math.min(0.92, (GHOST_SKILL_BY_ID[idB] ?? 0.62) + (rng() - 0.5) * 0.09)
    );

    const perfA = simulateFiveQuestions(rng, skillA, difficulty);
    const perfB = simulateFiveQuestions(rng, skillB, difficulty);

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

    const instA = state.instansiRatings[ghostA.instansiCode];
    const instB = state.instansiRatings[ghostB.instansiCode];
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

    // Update Ghost A + delta
    const nextEloA = Math.max(100, Math.min(4000, preEloA + calcA.playerDelta));
    const appliedEloDeltaA = nextEloA - preEloA;
    ghostA.elo = nextEloA;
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

    const deltaA = state.ghostDeltas[idA];
    deltaA.elo += appliedEloDeltaA;
    deltaA.gamesPlayed += 1;
    if (outcomeA === "win") deltaA.wins += 1;
    else if (outcomeA === "loss") deltaA.losses += 1;
    else deltaA.draws += 1;
    deltaA.correctAnswers += perfA.correct;
    deltaA.totalQuestions += 5;

    // Update Ghost B + delta
    const nextEloB = Math.max(100, Math.min(4000, preEloB + calcB.playerDelta));
    const appliedEloDeltaB = nextEloB - preEloB;
    ghostB.elo = nextEloB;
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

    const deltaB = state.ghostDeltas[idB];
    deltaB.elo += appliedEloDeltaB;
    deltaB.gamesPlayed += 1;
    if (outcomeB === "win") deltaB.wins += 1;
    else if (outcomeB === "loss") deltaB.losses += 1;
    else deltaB.draws += 1;
    deltaB.correctAnswers += perfB.correct;
    deltaB.totalQuestions += 5;

    // Update Instansi A + delta
    const nextInstEloA = Math.max(1000, Math.min(3000, preInstEloA + calcA.instansiDelta));
    const appliedInstDeltaA = nextInstEloA - preInstEloA;
    instA.elo = nextInstEloA;
    instA.matches += 1;
    if (outcomeA === "win") instA.wins += 1;
    instA.correctAnswers += perfA.correct;
    instA.totalQuestions += 5;

    const iDeltaA = state.instansiDeltas[ghostA.instansiCode];
    iDeltaA.elo += appliedInstDeltaA;
    iDeltaA.matches += 1;
    if (outcomeA === "win") iDeltaA.wins += 1;
    iDeltaA.correctAnswers += perfA.correct;
    iDeltaA.totalQuestions += 5;

    // Update Instansi B + delta
    const nextInstEloB = Math.max(1000, Math.min(3000, preInstEloB + calcB.instansiDelta));
    const appliedInstDeltaB = nextInstEloB - preInstEloB;
    instB.elo = nextInstEloB;
    instB.matches += 1;
    if (outcomeB === "win") instB.wins += 1;
    instB.correctAnswers += perfB.correct;
    instB.totalQuestions += 5;

    const iDeltaB = state.instansiDeltas[ghostB.instansiCode];
    iDeltaB.elo += appliedInstDeltaB;
    iDeltaB.matches += 1;
    if (outcomeB === "win") iDeltaB.wins += 1;
    iDeltaB.correctAnswers += perfB.correct;
    iDeltaB.totalQuestions += 5;

    // Timestamp strictly inside the just-completed 2-minute window ([epochMs - 110s .. epochMs - 5s])
    const timestamp = epochMs - 5_000 - Math.floor(rng() * 105_000);
    const matchIdBase = `ghlive_${epochIndex}_${d}`;

    const itemA: MatchHistoryItem = {
      id: `${matchIdBase}_a`,
      timestamp,
      difficulty,
      topic,
      isRanked: true,
      forfeited: false,
      matchMode: "online",
      playerInstansi: ghostA.instansiCode,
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
    };

    const itemB: MatchHistoryItem = {
      id: `${matchIdBase}_b`,
      timestamp,
      difficulty,
      topic,
      isRanked: true,
      forfeited: false,
      matchMode: "online",
      playerInstansi: ghostB.instansiCode,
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
    };

    state.liveHistoryByGhostId[idA] = [itemA, ...state.liveHistoryByGhostId[idA]].slice(0, 20);
    state.liveHistoryByGhostId[idB] = [itemB, ...state.liveHistoryByGhostId[idB]].slice(0, 20);
    state.totalLiveMatches += 1;
  }

  state.lastEpoch = epochIndex;
  state.recentCheckpoints.push({
    epochIndex,
    ghostDeltas: cloneGhostDeltas(state.ghostDeltas),
    instansiDeltas: cloneInstansiDeltas(state.instansiDeltas),
  });
  if (state.recentCheckpoints.length > 5) {
    state.recentCheckpoints.shift();
  }
  state.cachedSnapshot = null;
}

/**
 * Advances and returns the live 2-minute ghost-vs-ghost duel snapshot up to `nowMs`.
 * Both individual ghost stats and instansi stats reflect all simulated 2-minute duels,
 * alongside a rolling ~6–8 minute prior checkpoint for live rank ▲/▼ indicators.
 */
export function getLiveGhostSimSnapshot(nowMs = Date.now()): LiveGhostSimSnapshot {
  const targetEpoch = Math.floor(nowMs / LIVE_GHOST_DUEL_INTERVAL_MS);

  if (
    !liveSimState ||
    targetEpoch < liveSimState.lastEpoch ||
    targetEpoch - liveSimState.lastEpoch > LIVE_SIM_MAX_CATCHUP_EPOCHS
  ) {
    const startEpoch = targetEpoch - LIVE_SIM_WARMUP_EPOCHS;
    liveSimState = createInitialLiveSimState(startEpoch);
    for (let e = startEpoch + 1; e <= targetEpoch; e++) {
      advanceLiveGhostEpoch(liveSimState, e);
    }
  } else {
    while (liveSimState.lastEpoch < targetEpoch) {
      advanceLiveGhostEpoch(liveSimState, liveSimState.lastEpoch + 1);
    }
  }

  if (!liveSimState.cachedSnapshot) {
    const players = GHOST_ROSTER.map((g) => ({ ...liveSimState!.playersById[g.ghostId] })).sort(
      (a, b) => b.elo - a.elo || b.wins - a.wins || a.nickname.localeCompare(b.nickname)
    );
    const prevCheckpoint = liveSimState.recentCheckpoints[0];
    liveSimState.cachedSnapshot = {
      epochIndex: liveSimState.lastEpoch,
      players,
      playersById: liveSimState.playersById,
      ghostDeltas: liveSimState.ghostDeltas,
      prevGhostDeltas: prevCheckpoint?.ghostDeltas ?? liveSimState.ghostDeltas,
      instansiRatings: liveSimState.instansiRatings,
      instansiDeltas: liveSimState.instansiDeltas,
      prevInstansiDeltas: prevCheckpoint?.instansiDeltas ?? liveSimState.instansiDeltas,
      liveHistoryByGhostId: liveSimState.liveHistoryByGhostId,
      totalLiveMatches: liveSimState.totalLiveMatches,
    };
  }

  return liveSimState.cachedSnapshot;
}

/**
 * Returns recent live 2-minute simulated duels for a specific ghost player.
 */
export function getLiveGhostHistoryItems(
  ghostId: string,
  nowMs = Date.now()
): MatchHistoryItem[] {
  const snap = getLiveGhostSimSnapshot(nowMs);
  return snap.liveHistoryByGhostId[ghostId] ?? [];
}

/**
 * Merges live 2-minute ghost-vs-ghost duel deltas with Firestore cloud human-vs-ghost stats
 * so neither human duels nor simulated 2-minute ghost duels overwrite each other.
 */
export function getMergedGhostStatsMap(
  cloudGhostStats?: Record<string, GhostStatsEntry>,
  nowMs = Date.now()
): Record<string, GhostStatsEntry> {
  const snap = getLiveGhostSimSnapshot(nowMs);
  const merged: Record<string, GhostStatsEntry> = {};

  for (const g of GHOST_ROSTER) {
    const live = snap.playersById[g.ghostId];
    const cloud = cloudGhostStats?.[g.ghostId];
    if (!cloud) {
      merged[g.ghostId] = { ...live };
      continue;
    }
    const delta = snap.ghostDeltas[g.ghostId];
    merged[g.ghostId] = {
      ...cloud,
      elo: Math.max(100, Math.min(4000, cloud.elo + (delta?.elo ?? 0))),
      gamesPlayed: cloud.gamesPlayed + (delta?.gamesPlayed ?? 0),
      wins: cloud.wins + (delta?.wins ?? 0),
      draws: cloud.draws + (delta?.draws ?? 0),
      losses: cloud.losses + (delta?.losses ?? 0),
      correctAnswers: cloud.correctAnswers + (delta?.correctAnswers ?? 0),
      totalQuestions: cloud.totalQuestions + (delta?.totalQuestions ?? 0),
      bestStreak: Math.max(cloud.bestStreak, live.bestStreak),
      isGhost: true,
    };
  }

  return merged;
}

