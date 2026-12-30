export type InstansiGroup = "Kementerian" | "Lembaga";

export interface Instansi {
  code: string;
  name: string;
  shortName: string;
  group: InstansiGroup;
  monogram: string;
  logo: string;
  color: string;
  baseElo: number;
  popular?: boolean;
}

/**
 * Daftar 23 Kementerian & Lembaga Pusat peserta Seleksi CASN Nasional 2026
 * beserta logo resmi dari portal SSCASN BKN (https://sscasn.bkn.go.id/).
 */
export const INSTANSI_LIST: Instansi[] = [
  // === 14 KEMENTERIAN ===
  { code: "kemenkeu", name: "Kementerian Keuangan", shortName: "Kemenkeu", group: "Kementerian", monogram: "KU", logo: "logos/kemenkeu.webp", color: "#2143d8", baseElo: 1538, popular: true },
  { code: "kemenlu", name: "Kementerian Luar Negeri", shortName: "Kemenlu", group: "Kementerian", monogram: "LN", logo: "logos/kemenlu.webp", color: "#0f766e", baseElo: 1526, popular: true },
  { code: "kemendiktisaintek", name: "Kementerian Pendidikan Tinggi, Sains, dan Teknologi", shortName: "Kemdiktisaintek", group: "Kementerian", monogram: "PT", logo: "logos/kemendiktisaintek.webp", color: "#0369a1", baseElo: 1524, popular: true },
  { code: "kemenkes", name: "Kementerian Kesehatan", shortName: "Kemenkes", group: "Kementerian", monogram: "KS", logo: "logos/kemenkes.webp", color: "#059669", baseElo: 1518, popular: true },
  { code: "kemenkum", name: "Kementerian Hukum", shortName: "Kemenkum", group: "Kementerian", monogram: "HK", logo: "logos/kemenkum.webp", color: "#1e40af", baseElo: 1512, popular: true },
  { code: "kemenimipas", name: "Kementerian Imigrasi dan Pemasyarakatan", shortName: "Kemenimipas", group: "Kementerian", monogram: "IM", logo: "logos/kemenimipas.webp", color: "#1d4ed8", baseElo: 1510, popular: true },
  { code: "kemenag", name: "Kementerian Agama", shortName: "Kemenag", group: "Kementerian", monogram: "AG", logo: "logos/kemenag.webp", color: "#047857", baseElo: 1509, popular: true },
  { code: "kemendikdasmen", name: "Kementerian Pendidikan Dasar dan Menengah", shortName: "Kemendikdasmen", group: "Kementerian", monogram: "PD", logo: "logos/kemendikdasmen.webp", color: "#0284c7", baseElo: 1506, popular: true },
  { code: "kkp", name: "Kementerian Kelautan dan Perikanan", shortName: "KKP", group: "Kementerian", monogram: "KK", logo: "logos/kkp.webp", color: "#0891b2", baseElo: 1501 },
  { code: "kementan", name: "Kementerian Pertanian", shortName: "Kementan", group: "Kementerian", monogram: "TN", logo: "logos/kementan.webp", color: "#15803d", baseElo: 1500 },
  { code: "kemenhut", name: "Kementerian Kehutanan", shortName: "Kemenhut", group: "Kementerian", monogram: "HT", logo: "logos/kemenhut.webp", color: "#166534", baseElo: 1494 },
  { code: "kemendukbangga", name: "Kementerian Kependudukan & Pembangunan Keluarga / BKKBN", shortName: "Kemendukbangga", group: "Kementerian", monogram: "BK", logo: "logos/kemendukbangga.webp", color: "#0891b2", baseElo: 1491 },
  { code: "kemenham", name: "Kementerian Hak Asasi Manusia", shortName: "KemenHAM", group: "Kementerian", monogram: "HM", logo: "logos/kemenham.webp", color: "#3b82f6", baseElo: 1489 },
  { code: "kemenkop", name: "Kementerian Koperasi", shortName: "Kemenkop", group: "Kementerian", monogram: "KO", logo: "logos/kemenkop.webp", color: "#0d9488", baseElo: 1485 },

  // === 9 LEMBAGA PUSAT ===
  { code: "bps", name: "Badan Pusat Statistik", shortName: "BPS", group: "Lembaga", monogram: "BP", logo: "logos/bps.webp", color: "#0284c7", baseElo: 1535, popular: true },
  { code: "bpk", name: "Badan Pemeriksa Keuangan RI", shortName: "BPK RI", group: "Lembaga", monogram: "PK", logo: "logos/bpk.webp", color: "#b45309", baseElo: 1534, popular: true },
  { code: "bpkp", name: "Badan Pengawasan Keuangan dan Pembangunan", shortName: "BPKP", group: "Lembaga", monogram: "KP", logo: "logos/bpkp.webp", color: "#1d4ed8", baseElo: 1529, popular: true },
  { code: "bssn", name: "Badan Siber dan Sandi Negara", shortName: "BSSN", group: "Lembaga", monogram: "BS", logo: "logos/bssn.webp", color: "#4338ca", baseElo: 1528, popular: true },
  { code: "bin", name: "Badan Intelijen Negara", shortName: "BIN", group: "Lembaga", monogram: "BI", logo: "logos/bin.webp", color: "#334155", baseElo: 1523, popular: true },
  { code: "ma", name: "Mahkamah Agung RI", shortName: "Mahkamah Agung", group: "Lembaga", monogram: "MA", logo: "logos/ma.webp", color: "#15803d", baseElo: 1516, popular: true },
  { code: "kejagung", name: "Kejaksaan Republik Indonesia", shortName: "Kejaksaan RI", group: "Lembaga", monogram: "KJ", logo: "logos/kejagung.webp", color: "#166534", baseElo: 1514, popular: true },
  { code: "polri", name: "Kepolisian Negara Republik Indonesia", shortName: "Polri", group: "Lembaga", monogram: "PL", logo: "logos/polri.webp", color: "#3f3f46", baseElo: 1506 },
  { code: "bgn", name: "Badan Gizi Nasional", shortName: "BGN", group: "Lembaga", monogram: "BG", logo: "logos/bgn.webp", color: "#059669", baseElo: 1496, popular: true },
];

export const INSTANSI_MAP: Record<string, Instansi> = Object.fromEntries(
  INSTANSI_LIST.map((item) => [item.code, item])
);

export function getInstansi(code: string): Instansi {
  return INSTANSI_MAP[code] ?? INSTANSI_MAP["kemenkeu"] ?? INSTANSI_LIST[0];
}

// =========================================================================
// RATING TIERS (Smartest Country-style 8-tier progression)
// =========================================================================

export interface RatingTierInfo {
  name: string;
  minElo: number;
  nextTierName: string | null;
  nextTierElo: number | null;
  progressPct: number;
  pointsToNext: number;
}

const RATING_TIERS: { name: string; minElo: number }[] = [
  { name: "Pemula", minElo: 0 },
  { name: "Dasar", minElo: 1100 },
  { name: "Menengah", minElo: 1200 },
  { name: "Kompeten", minElo: 1300 },
  { name: "Andal", minElo: 1400 },
  { name: "Ahli", minElo: 1500 },
  { name: "Pakar", minElo: 1600 },
  { name: "Utama", minElo: 1700 },
];

export function getRatingTier(elo: number): RatingTierInfo {
  let currentIdx = 0;
  for (let i = 0; i < RATING_TIERS.length; i++) {
    if (elo >= RATING_TIERS[i].minElo) currentIdx = i;
  }
  const current = RATING_TIERS[currentIdx];
  const next = RATING_TIERS[currentIdx + 1] ?? null;
  if (!next) {
    return {
      name: current.name,
      minElo: current.minElo,
      nextTierName: null,
      nextTierElo: null,
      progressPct: 100,
      pointsToNext: 0,
    };
  }
  const base = current.minElo === 0 ? Math.min(elo, 1000) : current.minElo;
  const span = Math.max(1, next.minElo - base);
  const progressPct = Math.max(0, Math.min(100, Math.round(((elo - base) / span) * 100)));
  return {
    name: current.name,
    minElo: current.minElo,
    nextTierName: next.name,
    nextTierElo: next.minElo,
    progressPct,
    pointsToNext: Math.max(0, next.minElo - elo),
  };
}

// =========================================================================
// ACHIEVEMENTS (12 Pencapaian)
// =========================================================================

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_win", title: "Kemenangan Pertama", desc: "Menangkan duel pertamamu.", icon: "🏆" },
  { id: "ten_games", title: "10 Pertandingan", desc: "Selesaikan 10 duel TIU.", icon: "🎮" },
  { id: "ten_wins", title: "10 Kemenangan", desc: "Kumpulkan 10 kemenangan duel.", icon: "🥇" },
  { id: "streak_3", title: "3 Beruntun", desc: "Menang 3 duel berturut-turut.", icon: "🔥" },
  { id: "elo_1300", title: "Rating 1300", desc: "Tembus tier Kompeten (1300 Elo).", icon: "📈" },
  { id: "elo_1500", title: "Rating 1500", desc: "Tembus tier Ahli (1500 Elo).", icon: "👑" },
  { id: "five_instansi", title: "Penjelajah Instansi", desc: "Lawan 5 instansi berbeda.", icon: "🏛️" },
  { id: "perfect_5", title: "Skor Sempurna", desc: "Jawab benar 5/5 dalam satu duel.", icon: "💎" },
  { id: "fast_answer", title: "Kilat!", desc: "Jawab benar dalam waktu cepat.", icon: "⚡" },
  { id: "all_topics", title: "Serba Bisa", desc: "Coba semua topik TIU yang tersedia.", icon: "🧩" },
  { id: "daily_done", title: "Tantangan Harian", desc: "Selesaikan tantangan menang 2x beruntun.", icon: "🎯" },
  { id: "hots_win", title: "Penakluk HOTS", desc: "Menangkan 1 duel format HOTS (90 dtk).", icon: "🚀" },
];

// =========================================================================
// TIPE DATA GUEST, RIWAYAT, TANTANGAN, HEAD-TO-HEAD & PREFERENSI
// =========================================================================

export interface DisplayPrefs {
  fewerAnimations: boolean;
  darkQuestionCards: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0..100
  countdownTickEnabled: boolean;
  bgmEnabled: boolean;
  muteReactions: boolean;
}

export interface InstansiRatingEntry {
  elo: number;
  matches: number;
  correctAnswers: number;
  totalQuestions: number;
}

export interface HeadToHeadRecord {
  wins: number;
  losses: number;
  draws: number;
}

export interface MatchHistoryItem {
  id: string;
  timestamp: number;
  difficulty: "standard" | "hots";
  topic: string;
  isRanked: boolean;
  forfeited?: boolean;
  matchMode?: "online" | "bot" | "friend";
  playerInstansi: string;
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

export interface DailyChallengeProgress {
  dateKey: string;
  winStreakToday: number;
  winTwoStreakDone: boolean;
  hotsPlayedToday: number;
  hotsDone: boolean;
  fourOfFiveDone: boolean;
}

export interface WeeklyChallengeProgress {
  weekKey: string;
  rightAnswers: number;
  rightAnswersDone: boolean;
}

export interface DuelState {
  guestId: string;
  hasOnboarded: boolean;
  nickname: string;
  instansiCode: string;
  elo: number;
  topicElos: Record<string, number>;
  playedTopics: string[];
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  totalCorrect: number;
  totalQuestions: number;
  currentStreak: number;
  bestStreak: number;
  instansiRatings: Record<string, InstansiRatingEntry>;
  headToHead: Record<string, HeadToHeadRecord>;
  achievements: string[];
  history: MatchHistoryItem[];
  daily: DailyChallengeProgress;
  weekly: WeeklyChallengeProgress;
  prefs: DisplayPrefs;
}

const STORAGE_KEY = "duel_tiu_instansi_v1";

const DEFAULT_TOPIC_IDS = [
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

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getWeekKey(): string {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diff);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, "0");
  const d = String(monday.getDate()).padStart(2, "0");
  return `${y}-W-${m}-${d}`;
}

export function getTimeUntilMidnightText(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, midnight.getTime() - now.getTime());
  const h = Math.floor(diffMs / 3600000);
  const m = Math.floor((diffMs % 3600000) / 60000);
  return `${h} jam ${m} mnt`;
}

export function createDefaultDaily(dateKey = getTodayKey()): DailyChallengeProgress {
  return {
    dateKey,
    winStreakToday: 0,
    winTwoStreakDone: false,
    hotsPlayedToday: 0,
    hotsDone: false,
    fourOfFiveDone: false,
  };
}

export function createDefaultWeekly(weekKey = getWeekKey()): WeeklyChallengeProgress {
  return {
    weekKey,
    rightAnswers: 0,
    rightAnswersDone: false,
  };
}

export function createDefaultTopicElos(): Record<string, number> {
  return Object.fromEntries(DEFAULT_TOPIC_IDS.map((id) => [id, 1200]));
}

export function createDefaultInstansiRatings(): Record<string, InstansiRatingEntry> {
  const map: Record<string, InstansiRatingEntry> = {};
  for (const item of INSTANSI_LIST) {
    // Seed base matches & accuracy so podium looks lively right away
    const seedMatches = 320 + Math.round((item.baseElo - 1480) * 14);
    const seedAcc = 0.56 + Math.max(0, (item.baseElo - 1480) / 220);
    const totalQuestions = seedMatches * 5;
    map[item.code] = {
      elo: item.baseElo,
      matches: seedMatches,
      correctAnswers: Math.round(totalQuestions * Math.min(0.84, seedAcc)),
      totalQuestions,
    };
  }
  return map;
}

const RANDOM_USERNAME_PREFIXES = [
  "PejuangSKD",
  "CalonASN",
  "KsatriaTIU",
  "SobatCASN",
  "GarudaASN",
  "FokusTIU",
  "SiapSKD",
  "BintangASN",
  "JuaraCAT",
  "TimCASN",
];

export function generateRandomUsername(): string {
  const prefix =
    RANDOM_USERNAME_PREFIXES[Math.floor(Math.random() * RANDOM_USERNAME_PREFIXES.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `${prefix}${num}`;
}

export function createDefaultDuelState(): DuelState {
  return {
    guestId: "guest-init",
    hasOnboarded: false,
    nickname: "PejuangSKD",
    instansiCode: "kemenkeu",
    elo: 1200,
    topicElos: createDefaultTopicElos(),
    playedTopics: [],
    gamesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    totalCorrect: 0,
    totalQuestions: 0,
    currentStreak: 0,
    bestStreak: 0,
    instansiRatings: createDefaultInstansiRatings(),
    headToHead: {},
    achievements: [],
    history: [],
    daily: createDefaultDaily(),
    weekly: createDefaultWeekly(),
    prefs: {
      fewerAnimations: false,
      darkQuestionCards: true,
      soundEnabled: true,
      soundVolume: 80,
      countdownTickEnabled: true,
      bgmEnabled: false,
      muteReactions: false,
    },
  };
}

export function readDuelState(): DuelState {
  const fallback = createDefaultDuelState();
  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...fallback,
        guestId: `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        hasOnboarded: false,
        nickname: generateRandomUsername(),
      };
    }

    const parsed = JSON.parse(raw) as Partial<DuelState>;
    const today = getTodayKey();
    const week = getWeekKey();
    const ratings = createDefaultInstansiRatings();
    if (parsed.instansiRatings && typeof parsed.instansiRatings === "object") {
      for (const item of INSTANSI_LIST) {
        const entry = parsed.instansiRatings[item.code];
        if (entry && typeof entry.elo === "number") {
          const base = ratings[item.code];
          ratings[item.code] = {
            elo: Math.round(entry.elo),
            matches:
              typeof entry.matches === "number" && entry.matches >= 0
                ? entry.matches
                : base.matches,
            correctAnswers:
              typeof entry.correctAnswers === "number"
                ? entry.correctAnswers
                : base.correctAnswers,
            totalQuestions:
              typeof entry.totalQuestions === "number" && entry.totalQuestions > 0
                ? entry.totalQuestions
                : base.totalQuestions,
          };
        }
      }
    }

    const topicElos = createDefaultTopicElos();
    if (parsed.topicElos && typeof parsed.topicElos === "object") {
      for (const id of DEFAULT_TOPIC_IDS) {
        const val = parsed.topicElos[id];
        if (typeof val === "number") topicElos[id] = Math.round(val);
      }
    }

    return {
      guestId:
        typeof parsed.guestId === "string" && parsed.guestId.trim()
          ? parsed.guestId
          : `g-${Date.now().toString(36)}`,
      hasOnboarded:
        typeof parsed.hasOnboarded === "boolean"
          ? parsed.hasOnboarded
          : typeof parsed.gamesPlayed === "number" && parsed.gamesPlayed > 0,
      nickname:
        typeof parsed.nickname === "string" && parsed.nickname.trim()
          ? parsed.nickname.trim().slice(0, 24)
          : generateRandomUsername(),
      instansiCode:
        typeof parsed.instansiCode === "string" && INSTANSI_MAP[parsed.instansiCode]
          ? parsed.instansiCode
          : fallback.instansiCode,
      elo: typeof parsed.elo === "number" ? Math.max(100, Math.round(parsed.elo)) : 1200,
      topicElos,
      playedTopics: Array.isArray(parsed.playedTopics) ? parsed.playedTopics : [],
      gamesPlayed: typeof parsed.gamesPlayed === "number" ? parsed.gamesPlayed : 0,
      wins: typeof parsed.wins === "number" ? parsed.wins : 0,
      draws: typeof parsed.draws === "number" ? parsed.draws : 0,
      losses: typeof parsed.losses === "number" ? parsed.losses : 0,
      totalCorrect: typeof parsed.totalCorrect === "number" ? parsed.totalCorrect : 0,
      totalQuestions: typeof parsed.totalQuestions === "number" ? parsed.totalQuestions : 0,
      currentStreak: typeof parsed.currentStreak === "number" ? parsed.currentStreak : 0,
      bestStreak: typeof parsed.bestStreak === "number" ? parsed.bestStreak : 0,
      instansiRatings: ratings,
      headToHead:
        parsed.headToHead && typeof parsed.headToHead === "object" ? parsed.headToHead : {},
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 25) : [],
      daily:
        parsed.daily && parsed.daily.dateKey === today
          ? parsed.daily
          : createDefaultDaily(today),
      weekly:
        parsed.weekly && parsed.weekly.weekKey === week
          ? parsed.weekly
          : createDefaultWeekly(week),
      prefs: {
        fewerAnimations: Boolean(parsed.prefs?.fewerAnimations),
        darkQuestionCards: parsed.prefs?.darkQuestionCards ?? true,
        soundEnabled: parsed.prefs?.soundEnabled ?? true,
        soundVolume:
          typeof parsed.prefs?.soundVolume === "number"
            ? Math.max(0, Math.min(100, Math.round(parsed.prefs.soundVolume)))
            : 80,
        countdownTickEnabled: parsed.prefs?.countdownTickEnabled ?? true,
        bgmEnabled: Boolean(parsed.prefs?.bgmEnabled),
        muteReactions: Boolean(parsed.prefs?.muteReactions),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveDuelState(state: DuelState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

// =========================================================================
// SCORING PER SOAL (Akurasi + Bonus Kecepatan 0..150, ala Smartest Country)
// =========================================================================

export function calculateQuestionPoints(
  isCorrect: boolean,
  timeMs: number,
  maxTimeSec: number
): { total: number; base: number; speedBonus: number; isFast: boolean } {
  if (!isCorrect) {
    return { total: 0, base: 0, speedBonus: 0, isFast: false };
  }
  const maxMs = Math.max(1000, maxTimeSec * 1000);
  const clamped = Math.max(0, Math.min(maxMs, timeMs));
  const remainingRatio = Math.max(0, 1 - clamped / maxMs);
  const base = 100;
  // 100 poin dasar + hingga 50 poin bonus kecepatan (maks 150/soal, persis Smartest Country)
  const speedBonus = Math.round(remainingRatio * 50);
  const isFast = clamped <= maxMs * 0.28;
  return { total: base + speedBonus, base, speedBonus, isFast };
}

/**
 * Penentu pemenang yang konsisten dengan papan skor Total Poin:
 * 1. Status forfeit (keluar awal langsung kalah, lawan keluar langsung menang)
 * 2. Total Poin lebih tinggi (100 poin dasar + hingga 50 bonus kecepatan per soal)
 * 3. Tie-breaker: jumlah jawaban benar lebih banyak
 * 4. Tie-breaker: total waktu jawab lebih cepat
 */
export function determineDuelOutcome(params: {
  playerPoints: number;
  opponentPoints: number;
  playerScore: number;
  opponentScore: number;
  playerTimeMs: number;
  opponentTimeMs: number;
  forfeited?: boolean;
  opponentForfeited?: boolean;
}): "win" | "draw" | "loss" {
  if (params.forfeited) return "loss";
  if (params.opponentForfeited) return "win";
  if (params.playerPoints > params.opponentPoints) return "win";
  if (params.playerPoints < params.opponentPoints) return "loss";
  if (params.playerScore > params.opponentScore) return "win";
  if (params.playerScore < params.opponentScore) return "loss";
  if (params.playerTimeMs < params.opponentTimeMs) return "win";
  if (params.playerTimeMs > params.opponentTimeMs) return "loss";
  return "draw";
}

// =========================================================================
// DUAL ELO CALCULATOR (Placement 20 game K=40, lalu K=16, +50% HOTS, 2x leave)
// =========================================================================

export function calculateDuelElo(params: {
  playerElo: number;
  opponentElo: number;
  playerGamesPlayed?: number;
  playerInstansiElo: number;
  opponentInstansiElo: number;
  outcome: "win" | "draw" | "loss";
  difficulty: "standard" | "hots";
  earlyLeavePenalty?: boolean;
}): { playerDelta: number; instansiDelta: number; isPlacement: boolean } {
  const actual = params.outcome === "win" ? 1 : params.outcome === "draw" ? 0.5 : 0;
  const games = params.playerGamesPlayed ?? 0;
  const isPlacement = games < 20;
  const kPlayer = isPlacement ? 40 : 16;

  const expectedPlayer = 1 / (1 + Math.pow(10, (params.opponentElo - params.playerElo) / 400));
  let playerDelta = Math.round(kPlayer * (actual - expectedPlayer));

  const expectedInstansi =
    1 / (1 + Math.pow(10, (params.opponentInstansiElo - params.playerInstansiElo) / 400));
  let instansiDelta = Math.round(8 * (actual - expectedInstansi));

  if (params.earlyLeavePenalty && params.outcome === "loss") {
    playerDelta = Math.min(-2, playerDelta * 2);
    instansiDelta = Math.min(-1, instansiDelta * 2);
  } else if (params.outcome === "win" && params.difficulty === "hots") {
    // Bonus +50% Elo saat menang di format HOTS
    playerDelta = Math.round(Math.max(1, playerDelta) * 1.5);
    instansiDelta = Math.round(Math.max(1, instansiDelta) * 1.5);
  } else if (params.outcome === "win" && playerDelta < 1) {
    playerDelta = 1;
  } else if (params.outcome === "loss" && playerDelta > -1) {
    playerDelta = -1;
  }

  instansiDelta = Math.max(-25, Math.min(25, instansiDelta));
  return { playerDelta, instansiDelta, isPlacement };
}

// =========================================================================
// SIMULATOR LAWAN ORGANIK (Memilih opsi & kurva waktu berpikir realistis)
// =========================================================================

const RIVAL_NAMES = [
  "Raka Pratama",
  "Nadia Putri",
  "Dimas Saputra",
  "Salsa Aulia",
  "Bagas Wijaya",
  "Tia Maharani",
  "Fajar Nugroho",
  "Ayu Lestari",
  "Kevin Mahendra",
  "Rani Kartika",
  "Ilham Ramadhan",
  "Dinda Permata",
  "Arif Hidayat",
  "Nisa Azzahra",
  "Reza Kurniawan",
  "Mila Kusuma",
  "Bima Santoso",
  "Farah Diba",
  "Galih Wicaksono",
  "Siti Nurhaliza",
  "Yoga Prasetyo",
  "Anisa Rahma",
  "Hendra Gunawan",
  "Putri Amelia",
];

const RIVAL_UNIQUE_USERNAMES = [
  "kopisusu99",
  "raka_kmnk",
  "nadia.p",
  "anakstan24",
  "dika_07",
  "mba_tiu",
  "budi.santuy",
  "farah_x",
  "pejuangnip26",
  "galih_w",
  "revan98",
  "salsa_ay",
  "masbro_asn",
  "tiu_hunter",
  "rizky.id",
  "vina2001",
  "hendra_k",
  "ayuu.l",
  "dimas_pr",
  "bang_fajar",
  "nisa_z",
  "bagas77",
  "alif_dev",
  "caca_m",
  "koko.asn",
  "tania_99",
  "fahmi_skd",
  "rere.tiu",
  "wawan88",
  "lala_casn",
];

const RIVAL_SHORT_NAMES = [
  "Raka",
  "dinda",
  "Fajar",
  "ayu",
  "ilham",
  "Tia",
  "Bagas",
  "salsa",
  "Reza",
  "putri",
  "Bima",
  "nisa",
  "Yoga",
  "farah",
  "Arif",
  "mila",
  "Dani",
  "cinta",
  "Bayu",
  "tari",
];

function pickGhostNickname(): string {
  const roll = Math.random();
  if (roll < 0.3) {
    return generateRandomUsername();
  }
  if (roll < 0.6) {
    return RIVAL_UNIQUE_USERNAMES[
      Math.floor(Math.random() * RIVAL_UNIQUE_USERNAMES.length)
    ];
  }
  if (roll < 0.8) {
    return RIVAL_SHORT_NAMES[
      Math.floor(Math.random() * RIVAL_SHORT_NAMES.length)
    ];
  }
  return RIVAL_NAMES[Math.floor(Math.random() * RIVAL_NAMES.length)];
}

export interface SimulatedOpponent {
  nickname: string;
  instansi: Instansi;
  elo: number;
  isGhost: true;
}

export interface PlannedOpponentAnswer {
  chosenKey: string;
  isCorrect: boolean;
  responseTimeMs: number;
}

export function createSimulatedOpponent(
  playerInstansiCode: string,
  playerElo: number,
  targetInstansiCode?: string | null
): SimulatedOpponent {
  const instansi =
    targetInstansiCode && INSTANSI_MAP[targetInstansiCode]
      ? INSTANSI_MAP[targetInstansiCode]
      : (() => {
          const candidates = INSTANSI_LIST.filter((i) => i.code !== playerInstansiCode);
          return candidates[Math.floor(Math.random() * candidates.length)] ?? INSTANSI_LIST[0];
        })();
  const nickname = pickGhostNickname();
  const offset = Math.round((Math.random() - 0.48) * 240);
  const elo = Math.max(900, Math.round(playerElo + offset));
  return { nickname, instansi, elo, isGhost: true };
}

/**
 * Merencanakan jawaban & waktu berpikir bot secara organik:
 * - Memilih `chosenKey` spesifik (kunci benar atau distraktor acak)
 * - Distribusi waktu miring realistis (rata-rata 2 random agar mengelompok alami)
 */
export function planOpponentAnswers(params: {
  opponentElo: number;
  difficulty: "standard" | "hots";
  questions: { options: { key: string }[]; correctKey: string; prompt?: string }[];
}): PlannedOpponentAnswer[] {
  const { opponentElo, difficulty, questions } = params;
  const baseAcc = difficulty === "standard" ? 0.62 : 0.52;
  const eloShift = Math.max(-0.22, Math.min(0.28, (opponentElo - 1200) / 800));
  const accuracy = Math.max(0.28, Math.min(0.9, baseAcc + eloShift));

  const minMs = difficulty === "standard" ? 5000 : 10000;
  const maxMs = difficulty === "standard" ? 38000 : 58000;

  return questions.map((q) => {
    const isCorrect = Math.random() < accuracy;
    const distractors = q.options.map((o) => o.key).filter((k) => k !== q.correctKey);
    const chosenKey = isCorrect
      ? q.correctKey
      : distractors[Math.floor(Math.random() * distractors.length)] ?? q.correctKey;

    // Rata-rata dua angka acak agar waktu mengelompok alami di tengah
    const bell = (Math.random() + Math.random()) / 2;
    // Tambah sedikit pengaruh panjang teks soal
    const lenBoost = q.prompt ? Math.min(4500, Math.max(0, (q.prompt.length - 80) * 22)) : 0;
    const raw = minMs + bell * (maxMs - minMs) + lenBoost;
    const hardCap = difficulty === "standard" ? 41500 : 82000;

    return {
      chosenKey,
      isCorrect,
      responseTimeMs: Math.round(Math.min(hardCap, Math.max(minMs, raw))),
    };
  });
}

// =========================================================================
// CODEC TANTANGAN TEMAN (UNRANKED, SEEDED)
// =========================================================================

export interface FriendChallengePayload {
  seed: number;
  topic: string;
  difficulty: "standard" | "hots";
  challengerName: string;
  challengerInstansi: string;
  challengerScore: number;
  challengerTimeMs: number;
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeFriendChallenge(payload: FriendChallengePayload): string {
  const compact = JSON.stringify([
    payload.seed,
    payload.topic,
    payload.difficulty === "hots" ? 1 : 0,
    payload.challengerName.slice(0, 20),
    payload.challengerInstansi,
    payload.challengerScore,
    Math.round(payload.challengerTimeMs),
  ]);
  return toBase64Url(compact);
}

export function decodeFriendChallenge(code: string): FriendChallengePayload | null {
  try {
    let raw = code.trim();
    if (!raw) return null;
    if (raw.includes("tantangan=")) {
      const idx = raw.indexOf("tantangan=");
      raw = raw.slice(idx + "tantangan=".length).split("&")[0].split("#")[0];
    }
    const decoded = JSON.parse(fromBase64Url(raw));
    if (!Array.isArray(decoded) || decoded.length < 7) return null;
    const [seed, topic, diffNum, name, instansi, score, timeMs] = decoded;
    if (typeof seed !== "number" || typeof topic !== "string") return null;
    return {
      seed,
      topic,
      difficulty: diffNum === 1 ? "hots" : "standard",
      challengerName: typeof name === "string" && name.trim() ? name : "Teman",
      challengerInstansi:
        typeof instansi === "string" && INSTANSI_MAP[instansi] ? instansi : "kemenkeu",
      challengerScore: typeof score === "number" ? score : 0,
      challengerTimeMs: typeof timeMs === "number" ? timeMs : 0,
    };
  } catch {
    return null;
  }
}

export function formatSeconds(ms: number): string {
  const sec = Math.max(0, ms) / 1000;
  return `${sec.toFixed(sec < 10 ? 1 : 0)} dtk`;
}

export function formatSecondsShort(ms: number): string {
  const sec = Math.max(0, ms) / 1000;
  return `${sec.toFixed(1)}s`;
}

// =========================================================================
// PERINGKAT INDIVIDU (SEEDED FALLBACK & TIPE DATA)
// =========================================================================

export interface IndividualRankEntry {
  playerId: string;
  nickname: string;
  instansiCode: string;
  elo: number;
  gamesPlayed: number;
  wins: number;
  correctAnswers: number;
  totalQuestions: number;
  bestStreak: number;
  isSeed?: boolean;
}

export const SEEDED_INDIVIDUAL_LEADERBOARD: IndividualRankEntry[] = [
  { playerId: "seed-p01", nickname: "raka_kmnk", instansiCode: "kemenkeu", elo: 1465, gamesPlayed: 64, wins: 51, correctAnswers: 268, totalQuestions: 320, bestStreak: 9, isSeed: true },
  { playerId: "seed-p02", nickname: "nadia.p", instansiCode: "bps", elo: 1442, gamesPlayed: 58, wins: 45, correctAnswers: 241, totalQuestions: 290, bestStreak: 8, isSeed: true },
  { playerId: "seed-p03", nickname: "PejuangSKD418", instansiCode: "kemenkum", elo: 1418, gamesPlayed: 52, wins: 39, correctAnswers: 210, totalQuestions: 260, bestStreak: 7, isSeed: true },
  { playerId: "seed-p04", nickname: "Dimas Saputra", instansiCode: "bpkp", elo: 1395, gamesPlayed: 47, wins: 35, correctAnswers: 188, totalQuestions: 235, bestStreak: 6, isSeed: true },
  { playerId: "seed-p05", nickname: "anakstan24", instansiCode: "kemenkeu", elo: 1372, gamesPlayed: 45, wins: 32, correctAnswers: 178, totalQuestions: 225, bestStreak: 6, isSeed: true },
  { playerId: "seed-p06", nickname: "dinda", instansiCode: "kemendikdasmen", elo: 1354, gamesPlayed: 41, wins: 29, correctAnswers: 162, totalQuestions: 205, bestStreak: 5, isSeed: true },
  { playerId: "seed-p07", nickname: "tiu_hunter", instansiCode: "bpk", elo: 1336, gamesPlayed: 39, wins: 27, correctAnswers: 151, totalQuestions: 195, bestStreak: 6, isSeed: true },
  { playerId: "seed-p08", nickname: "CalonASN732", instansiCode: "polri", elo: 1318, gamesPlayed: 36, wins: 24, correctAnswers: 138, totalQuestions: 180, bestStreak: 5, isSeed: true },
  { playerId: "seed-p09", nickname: "mba_tiu", instansiCode: "kemenkes", elo: 1298, gamesPlayed: 34, wins: 22, correctAnswers: 129, totalQuestions: 170, bestStreak: 4, isSeed: true },
  { playerId: "seed-p10", nickname: "Fajar", instansiCode: "bkn", elo: 1281, gamesPlayed: 31, wins: 20, correctAnswers: 117, totalQuestions: 155, bestStreak: 4, isSeed: true },
  { playerId: "seed-p11", nickname: "kopisusu99", instansiCode: "kejaksaan", elo: 1264, gamesPlayed: 29, wins: 18, correctAnswers: 108, totalQuestions: 145, bestStreak: 4, isSeed: true },
  { playerId: "seed-p12", nickname: "salsa_ay", instansiCode: "kemenag", elo: 1246, gamesPlayed: 27, wins: 16, correctAnswers: 99, totalQuestions: 135, bestStreak: 3, isSeed: true },
  { playerId: "seed-p13", nickname: "bagas77", instansiCode: "kemkomdigi", elo: 1228, gamesPlayed: 24, wins: 14, correctAnswers: 87, totalQuestions: 120, bestStreak: 3, isSeed: true },
  { playerId: "seed-p14", nickname: "vina2001", instansiCode: "atr-bpn", elo: 1212, gamesPlayed: 22, wins: 12, correctAnswers: 78, totalQuestions: 110, bestStreak: 3, isSeed: true },
  { playerId: "seed-p15", nickname: "TimCASN295", instansiCode: "kemenhub", elo: 1194, gamesPlayed: 20, wins: 10, correctAnswers: 70, totalQuestions: 100, bestStreak: 3, isSeed: true },
  { playerId: "seed-p16", nickname: "rizky.id", instansiCode: "kemendagri", elo: 1178, gamesPlayed: 18, wins: 9, correctAnswers: 61, totalQuestions: 90, bestStreak: 2, isSeed: true },
  { playerId: "seed-p17", nickname: "ayu", instansiCode: "kemlu", elo: 1159, gamesPlayed: 16, wins: 7, correctAnswers: 53, totalQuestions: 80, bestStreak: 2, isSeed: true },
  { playerId: "seed-p18", nickname: "budi.santuy", instansiCode: "kemenpu", elo: 1138, gamesPlayed: 14, wins: 6, correctAnswers: 45, totalQuestions: 70, bestStreak: 2, isSeed: true },
  { playerId: "seed-p19", nickname: "koko.asn", instansiCode: "kemenpanrb", elo: 1112, gamesPlayed: 12, wins: 4, correctAnswers: 36, totalQuestions: 60, bestStreak: 2, isSeed: true },
  { playerId: "seed-p20", nickname: "rere.tiu", instansiCode: "brin", elo: 1084, gamesPlayed: 9, wins: 3, correctAnswers: 25, totalQuestions: 45, bestStreak: 1, isSeed: true },
];
