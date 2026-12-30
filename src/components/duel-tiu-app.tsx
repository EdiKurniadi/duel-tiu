import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BadgePercent,
  BarChart3,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Flame,
  Gauge,
  GitBranch,
  Grid3X3,
  Hourglass,
  ListChecks,
  Loader2,
  LogIn,
  LogOut,
  Music,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Shapes,
  Share2,
  Shield,
  Shuffle,
  SlidersHorizontal,
  Swords,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { MathText } from "@/components/math-text";
import { FiguralStimulusView, FiguralTileSvg } from "@/components/figural-svg";
import { InstansiBadge } from "@/components/instansi-badge";
import {
  FriendWaitingPanel,
  LiveFriendModal,
  SearchingPanel,
} from "@/components/matchmaking-panels";
import {
  ACHIEVEMENTS,
  calculateDuelElo,
  calculateQuestionPoints,
  createDefaultDaily,
  createDefaultDuelState,
  createDefaultWeekly,
  determineDuelOutcome,
  formatSeconds,
  formatSecondsShort,
  generateRandomUsername,
  getInstansi,
  getRatingTier,
  getRivalKey,
  getTimeUntilMidnightText,
  getTodayKey,
  getWeekKey,
  INSTANSI_LIST,
  readDuelState,
  saveDuelState,
  type DuelState,
  type IndividualRankEntry,
  type Instansi,
  type InstansiGroup,
  type MatchHistoryItem,
  type PlannedOpponentAnswer,
} from "@/lib/duel-instansi";
import {
  formatRelativeTimeAgo,
  getActiveGhostIds,
  getGhostBaselineStats,
  getGhostSeedHistoryItems,
  getLiveGhostHistoryItems,
  getLiveGhostSimSnapshot,
  getMergedGhostStatsMap,
  isGhostPlayerId,
  LIVE_GHOST_DUEL_INTERVAL_MS,
  pickActiveGhostOpponent,
  planMatchmakingGhostFallback,
  type GhostStatsEntry,
} from "@/lib/ghost-ledger";
import {
  createGhostMatchProfile,
  pickGhostReplyReaction,
  pickGhostRevealReaction,
  resolveGhostRoundAnswer,
  rollGhostRematchAcceptDelayMs,
  rollGhostRematchInvitation,
  type GhostMatchProfile,
} from "@/lib/ghost-behavior";
import { generateDuelResultCardBlob } from "@/lib/share-result-card";
import {
  DUEL_TIME_LIMIT_SEC,
  DUEL_TOPICS,
  generateDuelQuestions,
  type DuelDifficulty,
  type DuelQuestion,
  type DuelTopicFilter,
} from "@/lib/duel-tiu-pool";
import {
  playCountdownTickSound,
  playLockAnswerSound,
  playMatchFoundSound,
  playMatchOutcomeSound,
  playOpponentDoneSound,
  playReactionSound,
  playRevealSound,
  playRoundStartSound,
  setSoundEnabled,
  setSoundVolume,
  startBackgroundMusic,
  stopBackgroundMusic,
  warmUpAudio,
} from "@/lib/game-sound";
import {
  formatGoogleAuthError,
  resolvePendingRedirectAuth,
  signInWithGoogle,
  signOutAccount,
  subscribeAuthState,
} from "@/lib/firebase";
import {
  advanceLiveRoomRound,
  cancelLiveFriendRoom,
  cancelQueueTicket,
  commitMatchCompletion,
  createLiveFriendRoom,
  fetchActiveRealPlayerCount,
  fetchGhostHistoryCloud,
  fetchGhostStatsAll,
  fetchIndividualLeaderboardPage,
  fetchInstansiLeaderboardPage,
  fetchLobbyTopInstansi,
  fetchPlayerHistoryPage,
  fetchPlayerProfileFromCloud,
  forfeitLiveRoom,
  joinLiveFriendRoom,
  normalizeFriendRoomCode,
  requestLiveRematch,
  rescanRankedQueueWide,
  sendLiveRoomReaction,
  startRankedQueueSearch,
  submitLiveRoomAnswer,
  subscribeDuelRoom,
  subscribeQueueTicket,
  syncPlayerProfileToCloud,
  updatePlayerIdentityFields,
  type DuelRoomDoc,
  type FirestoreCursor,
  type GhostMatchOutcomeUpdate,
  type InstansiMatchDelta,
  type RoomAnswerRecord,
  type RoomRole,
} from "@/lib/realtime-duel";

const PENDING_ROOM_SESSION_KEY = "duel_tiu_pending_room_v1";
const LAST_ACCOUNT_UID_KEY = "duel_tiu_last_uid_v1";

type NavTab = "main" | "peringkat" | "tantangan" | "statistik";
type ScreenPhase =
  | "lobby"
  | "searching"
  | "friend_waiting"
  | "matching"
  | "playing"
  | "summary";
type RoundStage = "active" | "revealing";
type RankPeriod = "musim" | "minggu" | "alltime";
type ChallengeSubTab = "tantangan" | "pencapaian";
type MatchMode = "online" | "bot" | "friend";
type RematchState = "idle" | "requested" | "opponent_requested" | "starting";

interface PlayerPickState {
  key: string | null;
  timeMs: number;
  timedOut?: boolean;
  tabLeft?: boolean;
}

interface OppPickState {
  chosenKey: string;
  isCorrect: boolean;
  timeMs: number;
}

interface ActiveAnswerRecord {
  question: DuelQuestion;
  chosenKey: string | null;
  isCorrect: boolean;
  timeMs: number;
  playerPoints: number;
  playerBase: number;
  playerSpeedBonus: number;
  playerFast: boolean;
  tabLeft?: boolean;
  timedOut?: boolean;
  oppChosenKey: string;
  oppCorrect: boolean;
  oppTimeMs: number;
  oppPoints: number;
}

const MATCH_LENGTH = 5;
const QUICK_REACTIONS = [
  "GG",
  "Mantap!",
  "Mudah nih",
  "Hoki!",
  "Wih!",
  "Cuma segitu?",
  "Waduh!",
];
const LOBBY_MAIN_TOPICS: DuelTopicFilter[] = [
  "campuran",
  "perbandingan",
  "deret",
  "figural",
];

const TOPIC_ICON_MAP: Record<DuelTopicFilter, typeof Shuffle> = {
  campuran: Shuffle,
  "hitung-cepat": Calculator,
  deret: TrendingUp,
  perbandingan: Scale,
  silogisme: GitBranch,
  figural: Shapes,
  kecepatan: Gauge,
  umur: Hourglass,
  "aritmatika-sosial": BadgePercent,
  cerita: BookOpen,
  "perbandingan-kuantitatif": ArrowLeftRight,
  "kecukupan-data": ListChecks,
};

function formatSigned(val: number): string {
  return val > 0 ? `+${val}` : String(val);
}

function formatRivalScore(rec: { wins: number; losses: number; draws: number }): string {
  return `${rec.wins}M – ${rec.losses}K${rec.draws > 0 ? ` – ${rec.draws}S` : ""}`;
}

function renderRankTrend(rankDelta: number, compact = false) {
  if (rankDelta > 0) {
    return (
      <span
        aria-label={`Naik ${rankDelta} peringkat`}
        className={`inline-flex shrink-0 items-center font-bold text-[#5fd38a] tabular-nums ${
          compact ? "text-[10px]" : "text-[11px]"
        }`}
      >
        ▲{rankDelta}
      </span>
    );
  }
  if (rankDelta < 0) {
    return (
      <span
        aria-label={`Turun ${Math.abs(rankDelta)} peringkat`}
        className={`inline-flex shrink-0 items-center font-bold text-[#ff8b80] tabular-nums ${
          compact ? "text-[10px]" : "text-[11px]"
        }`}
      >
        ▼{Math.abs(rankDelta)}
      </span>
    );
  }
  return null;
}

const DuelTimerBar = memo(function DuelTimerBar({
  roundKey,
  startedAtMs,
  limitMs,
  isActive,
  playerLocked,
  countdownTickEnabled,
}: {
  roundKey: string;
  startedAtMs: number;
  limitMs: number;
  isActive: boolean;
  playerLocked: boolean;
  countdownTickEnabled: boolean;
}) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const secRef = useRef<HTMLSpanElement | null>(null);
  const playerLockedRef = useRef(playerLocked);
  const tickEnabledRef = useRef(countdownTickEnabled);
  playerLockedRef.current = playerLocked;
  tickEnabledRef.current = countdownTickEnabled;

  useEffect(() => {
    let rafId = 0;
    let lastSec = -1;
    let lastDanger: boolean | null = null;

    const updateFrame = () => {
      const elapsed = Math.max(0, Date.now() - startedAtMs);
      const left = Math.max(0, limitMs - elapsed);
      const ratio = limitMs > 0 ? Math.max(0, Math.min(1, left / limitMs)) : 0;
      const sec = Math.ceil(left / 1000);
      const danger = isActive && left <= 5000;

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio})`;
        if (danger !== lastDanger) {
          barRef.current.classList.toggle("bg-[#e43d2f]", danger);
          barRef.current.classList.toggle("bg-[#fffdf8]", !danger);
        }
      }
      if (secRef.current) {
        if (sec !== lastSec) {
          if (
            lastSec !== -1 &&
            isActive &&
            !playerLockedRef.current &&
            tickEnabledRef.current &&
            sec >= 1 &&
            sec <= 5
          ) {
            playCountdownTickSound(sec);
          }
          secRef.current.textContent = String(sec);
          lastSec = sec;
        }
        if (danger !== lastDanger) {
          secRef.current.classList.toggle("text-[#ff7a6e]", danger);
          secRef.current.classList.toggle("text-[#fffdf8]", !danger);
        }
      }
      lastDanger = danger;

      if (isActive && left > 0) {
        rafId = window.requestAnimationFrame(updateFrame);
      }
    };

    updateFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [roundKey, startedAtMs, limitMs, isActive]);

  return (
    <div className="mb-2.5 flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#fffdf8]/18">
        <div
          ref={barRef}
          className="timer-bar-live h-full origin-left rounded-full bg-[#fffdf8]"
          style={{ transform: "scaleX(1)" }}
        />
      </div>
      <span
        ref={secRef}
        className="min-w-[26px] text-right font-mono text-sm font-black tabular-nums text-[#fffdf8]"
      >
        {Math.ceil(limitMs / 1000)}
      </span>
    </div>
  );
});

const QuestionStage = memo(function QuestionStage({
  question,
  darkCards,
}: {
  question: DuelQuestion;
  darkCards: boolean;
}) {
  return (
    <div
      className={`select-none arena-scroll flex-1 min-h-0 flex flex-col items-center overflow-y-auto px-2 py-1 ${
        darkCards
          ? "text-[#fffdf8]"
          : "my-1 rounded-2xl border border-[#dce5ff] bg-[#fffdf8] p-4 text-[#10100f] shadow-lg"
      }`}
    >
      <div className="my-auto flex w-full flex-col items-center">
        {question.topic !== "figural" && (
          <div className="mx-auto w-full max-w-2xl text-center text-lg font-bold leading-relaxed sm:text-xl">
            <MathText text={question.prompt} tone={darkCards ? "dark" : "light"} />
          </div>
        )}

        {/* Sequence (Pola Angka) */}
        {question.sequence && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {question.sequence.map((val, idx) => (
              <span
                key={idx}
                className={`min-w-[48px] rounded-xl border px-3 py-2 text-center font-mono text-base font-extrabold tabular-nums ${
                  val === "?"
                    ? "border-[#d6ff43] bg-[#d6ff43]/20 text-[#d6ff43]"
                    : darkCards
                    ? "border-[#dce5ff]/40 bg-[#0a1438]/75 text-[#fffdf8]"
                    : "border-slate-300 bg-slate-50 text-slate-950"
                }`}
              >
                {val}
              </span>
            ))}
          </div>
        )}

        {/* Table (Pola Angka Matriks) */}
        {question.table && (
          <div className="mt-3 flex w-full justify-center overflow-x-auto">
            <table className="mx-auto border-collapse border border-[#dce5ff]/45 text-center">
              {question.table.headers && (
                <thead>
                  <tr>
                    {question.table.headers.map((h, i) => (
                      <th
                        key={i}
                        className={`border px-3.5 py-1.5 text-xs font-bold ${
                          darkCards
                            ? "border-[#dce5ff]/45 bg-[#1b2f73] text-[#d6ff43]"
                            : "border-slate-400 bg-[#dce5ff] text-[#2143d8]"
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {question.table.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => {
                      const isAsk = cell.trim() === "?";
                      return (
                        <td
                          key={cIdx}
                          className={`min-w-[50px] border px-4 py-2 text-center font-mono text-base font-extrabold tabular-nums ${
                            isAsk
                              ? darkCards
                                ? "border-[#d6ff43]/70 bg-[#d6ff43]/20 text-[#d6ff43]"
                                : "border-slate-400 bg-[#d6ff43]/45 text-slate-950"
                              : darkCards
                              ? "border-[#dce5ff]/45 bg-[#0a1438]/75 text-[#fffdf8]"
                              : "border-slate-400 bg-slate-50 text-slate-950"
                          }`}
                        >
                          <MathText text={cell} tone={darkCards ? "dark" : "light"} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Figural Stimulus (compact, unclipped, light inner surface) */}
        {question.figuralStimulus && (
          <div
            className={`${
              question.topic === "figural" ? "" : "mt-2.5"
            } flex shrink-0 justify-center rounded-2xl border border-[#dce5ff] bg-[#fffdf8] p-2 sm:p-2.5 shadow-sm`}
          >
            <FiguralStimulusView stimulus={question.figuralStimulus} compact />
          </div>
        )}
      </div>
    </div>
  );
});

export function DuelTiuApp() {
  const [state, setState] = useState<DuelState>(createDefaultDuelState);
  const [hydrated, setHydrated] = useState(false);
  const [globalSynced, setGlobalSynced] = useState(false);
  const [isNetworkOnline, setIsNetworkOnline] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsNetworkOnline(navigator.onLine);
    const onOnline = () => setIsNetworkOnline(true);
    const onOffline = () => setIsNetworkOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const isOnline = isNetworkOnline && globalSynced;
  const [activeRealCount, setActiveRealCount] = useState(1);
  const [onlineTickMs, setOnlineTickMs] = useState(() => Date.now());
  const onlineFetchedAtRef = useRef<number>(0);

  const onlinePlayerCount = useMemo(
    () => getActiveGhostIds(onlineTickMs).size + Math.max(1, activeRealCount),
    [onlineTickMs, activeRealCount]
  );

  // Synchronized 2-minute ghost-vs-ghost duel epoch driving live individual & instansi rankings
  const liveGhostEpoch = Math.floor(onlineTickMs / LIVE_GHOST_DUEL_INTERVAL_MS);
  const liveGhostSimSnapshot = useMemo(
    () => getLiveGhostSimSnapshot(liveGhostEpoch * LIVE_GHOST_DUEL_INTERVAL_MS),
    [liveGhostEpoch]
  );

  // Mandatory Google Auth & Cloud Sync state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  // On-demand pagination state for Peringkat Instansi & Individu
  const [leaderboardHasMore, setLeaderboardHasMore] = useState(false);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardFetchedCount, setLeaderboardFetchedCount] = useState(0);

  const [rankMode, setRankMode] = useState<"instansi" | "individu">("instansi");
  const [sidebarRankMode, setSidebarRankMode] = useState<"instansi" | "individu">("instansi");
  const [indivCloudEntries, setIndivCloudEntries] = useState<Record<string, IndividualRankEntry>>({});
  const [ghostCloudStats, setGhostCloudStats] = useState<Record<string, GhostStatsEntry>>({});
  const [indivLoading, setIndivLoading] = useState(false);
  const [indivSynced, setIndivSynced] = useState(false);
  const [indivHasMore, setIndivHasMore] = useState(false);
  const [indivSearch, setIndivSearch] = useState("");
  const [indivScope, setIndivScope] = useState<"semua" | "instansiku">("semua");
  const [selectedPlayerProfileId, setSelectedPlayerProfileId] = useState<string | null>(null);
  const [ghostHistoryCache, setGhostHistoryCache] = useState<Record<string, MatchHistoryItem[]>>({});
  const [ghostHistoryLoading, setGhostHistoryLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>("main");
  const [phase, setPhase] = useState<ScreenPhase>("lobby");
  const [rankPeriod, setRankPeriod] = useState<RankPeriod>("musim");
  const [challengeSubTab, setChallengeSubTab] = useState<ChallengeSubTab>("tantangan");

  // Match setup
  const [difficulty, setDifficulty] = useState<DuelDifficulty>("standard");
  const [topic, setTopic] = useState<DuelTopicFilter>("campuran");
  const [challengeOwnInstansi, setChallengeOwnInstansi] = useState(false);
  const challengeOwnInstansiRef = useRef(false);
  useEffect(() => {
    challengeOwnInstansiRef.current = challengeOwnInstansi;
  }, [challengeOwnInstansi]);

  // Modals
  const [showDisplayModal, setShowDisplayModal] = useState(false);
  const [showInstansiModal, setShowInstansiModal] = useState(false);
  const [showFriendModal, setShowFriendModal] = useState(false);
  const [showAllTopicsModal, setShowAllTopicsModal] = useState(false);
  const [showHowToModal, setShowHowToModal] = useState(false);
  const [showQuitModal, setShowQuitModal] = useState(false);
  const [selectedInstansiDetail, setSelectedInstansiDetail] = useState<string | null>(null);

  const [instansiSearch, setInstansiSearch] = useState("");
  const [instansiGroupFilter, setInstansiGroupFilter] = useState<"Semua" | InstansiGroup>("Semua");
  const [rankSearch, setRankSearch] = useState("");
  const [rankGroupFilter, setRankGroupFilter] = useState<"Semua" | InstansiGroup>("Semua");
  const [editingNickname, setEditingNickname] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState("Pejuang SKD");

  // Live Friend Room modal state
  const [friendCodeInput, setFriendCodeInput] = useState("");
  const [friendError, setFriendError] = useState<string | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);
  const [pendingRoomCode, setPendingRoomCode] = useState<string | null>(null);

  // Cycling mystery opponent emblem in lobby & searching
  const [previewIdx, setPreviewIdx] = useState(1);

  // Staged matchmaking & live room state
  const [matchMode, setMatchMode] = useState<MatchMode>("online");
  const [searchStage, setSearchStage] = useState<1 | 2>(1);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [opponentForfeited, setOpponentForfeited] = useState(false);
  const [rematchState, setRematchState] = useState<RematchState>("idle");
  const [rematchPromptText, setRematchPromptText] = useState<string | null>(null);

  // Active match state
  const [isRankedMatch, setIsRankedMatch] = useState(true);
  const [matchDifficulty, setMatchDifficulty] = useState<DuelDifficulty>("standard");
  const [matchTopic, setMatchTopic] = useState<DuelTopicFilter>("campuran");
  const [opponent, setOpponent] = useState<{
    ghostId?: string;
    gamesPlayed?: number;
    nickname: string;
    instansi: Instansi;
    elo: number;
  } | null>(null);
  const [questions, setQuestions] = useState<DuelQuestion[]>([]);
  const [oppPlan, setOppPlan] = useState<PlannedOpponentAnswer[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [roundStage, setRoundStage] = useState<RoundStage>("active");
  const [playerPick, setPlayerPick] = useState<PlayerPickState | null>(null);
  const [oppPick, setOppPick] = useState<OppPickState | null>(null);
  const [roundStartedAtMs, setRoundStartedAtMs] = useState(() => Date.now());
  const [records, setRecords] = useState<ActiveAnswerRecord[]>([]);
  const [lastMatchSummary, setLastMatchSummary] = useState<MatchHistoryItem | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareCardUrl, setShareCardUrl] = useState<string | null>(null);
  const [shareCardBlob, setShareCardBlob] = useState<Blob | null>(null);
  const [shareCardLoading, setShareCardLoading] = useState(false);
  const [shareCardFeedback, setShareCardFeedback] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(true);
  const [expandedReviewIdx, setExpandedReviewIdx] = useState<number | null>(null);

  // First-time onboarding draft state
  const [onboardingName, setOnboardingName] = useState("PejuangSKD");
  const [onboardingInstansi, setOnboardingInstansi] = useState("kemenkeu");
  const [onboardingSearch, setOnboardingSearch] = useState("");
  const [onboardingGroup, setOnboardingGroup] = useState<"Semua" | InstansiGroup>("Semua");

  // Quick reaction bubbles
  const [playerBubble, setPlayerBubble] = useState<{ id: number; text: string } | null>(null);
  const [oppBubble, setOppBubble] = useState<{ id: number; text: string } | null>(null);

  // Timers & Realtime Refs
  const qStartRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const oppTimeoutRef = useRef<number | null>(null);
  const revealTimeoutRef = useRef<number | null>(null);
  const matchingTimeoutRef = useRef<number | null>(null);
  const pBubbleTimeoutRef = useRef<number | null>(null);
  const oBubbleTimeoutRef = useRef<number | null>(null);
  const searchStage2Ref = useRef<number | null>(null);
  const searchFallbackRef = useRef<number | null>(null);
  const ghostRematchTimeoutRef = useRef<number | null>(null);
  const ghostReplyTimeoutRef = useRef<number | null>(null);
  const ghostProfileRef = useRef<GhostMatchProfile | null>(null);
  const ghostReactionCountRef = useRef<number>(0);
  const ghostLastReactionRoundRef = useRef<number>(-1);
  const rematchStateRef = useRef<RematchState>("idle");

  const queueUnsubRef = useRef<(() => void) | null>(null);
  const roomUnsubRef = useRef<(() => void) | null>(null);
  const activeTicketIdRef = useRef<string | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const activeRoomRoleRef = useRef<RoomRole | null>(null);
  const roomBootstrappedRef = useRef<string | null>(null);
  const finalizedMatchRef = useRef<boolean>(false);
  const matchStreakRef = useRef<number>(0);
  const myReactionSeqRef = useRef<number>(0);
  const lastOppReactionSeqRef = useRef<number>(0);
  const liveOppAnswersRef = useRef<Record<string, RoomAnswerRecord>>({});

  const authUserRef = useRef<User | null>(null);
  const cleanupAllRealtimeRef = useRef<() => void>(() => {});
  const lobbyFetchedAtRef = useRef<number>(0);
  const lobbyInstansiRef = useRef<string>("");
  const leaderboardLoadedRef = useRef<boolean>(false);
  const leaderboardCursorRef = useRef<FirestoreCursor>(null);
  const indivLoadedRef = useRef<boolean>(false);
  const indivCursorRef = useRef<FirestoreCursor>(null);
  const ghostStatsLoadedRef = useRef<boolean>(false);
  const ghostCloudStatsRef = useRef<Record<string, GhostStatsEntry>>({});
  const historyLoadedUidRef = useRef<string | null>(null);
  const historyCursorRef = useRef<FirestoreCursor>(null);

  // State mirror refs (prevent stale closures inside timers, visibilitychange & snapshots)
  const stateRef = useRef<DuelState>(state);
  const playerPickRef = useRef<PlayerPickState | null>(null);
  const oppPickRef = useRef<OppPickState | null>(null);
  const roundStageRef = useRef<RoundStage>("active");
  const currentIdxRef = useRef<number>(0);
  const questionsRef = useRef<DuelQuestion[]>([]);
  const oppPlanRef = useRef<PlannedOpponentAnswer[]>([]);
  const recordsRef = useRef<ActiveAnswerRecord[]>([]);
  const matchDiffRef = useRef<DuelDifficulty>("standard");
  const matchTopicRef = useRef<DuelTopicFilter>("campuran");
  const matchModeRef = useRef<MatchMode>("online");
  const opponentRef = useRef<{
    ghostId?: string;
    gamesPlayed?: number;
    nickname: string;
    instansi: Instansi;
    elo: number;
  } | null>(null);
  const isRankedRef = useRef<boolean>(true);
  const phaseRef = useRef<ScreenPhase>("lobby");
  const prefsRef = useRef(state.prefs);

  // Sync refs
  useEffect(() => {
    stateRef.current = state;
    prefsRef.current = state.prefs;
  }, [state]);
  useEffect(() => {
    playerPickRef.current = playerPick;
  }, [playerPick]);
  useEffect(() => {
    oppPickRef.current = oppPick;
  }, [oppPick]);
  useEffect(() => {
    roundStageRef.current = roundStage;
  }, [roundStage]);
  useEffect(() => {
    currentIdxRef.current = currentIdx;
  }, [currentIdx]);
  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);
  useEffect(() => {
    oppPlanRef.current = oppPlan;
  }, [oppPlan]);
  useEffect(() => {
    recordsRef.current = records;
  }, [records]);
  useEffect(() => {
    matchDiffRef.current = matchDifficulty;
  }, [matchDifficulty]);
  useEffect(() => {
    matchTopicRef.current = matchTopic;
  }, [matchTopic]);
  useEffect(() => {
    matchModeRef.current = matchMode;
  }, [matchMode]);
  useEffect(() => {
    opponentRef.current = opponent;
  }, [opponent]);
  useEffect(() => {
    isRankedRef.current = isRankedMatch;
  }, [isRankedMatch]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    rematchStateRef.current = rematchState;
  }, [rematchState]);

  // Apply html.calm class for reduced motion
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("calm", state.prefs.fewerAnimations);
  }, [state.prefs.fewerAnimations]);

  // Hydrate from localStorage + preserve ?ruang= invite across redirect auth
  useEffect(() => {
    const loaded = readDuelState();
    setState(loaded);
    stateRef.current = loaded;
    setNicknameDraft(loaded.nickname);
    setOnboardingName(loaded.nickname);
    setOnboardingInstansi(loaded.instansiCode);
    setSoundEnabled(loaded.prefs.soundEnabled);
    setSoundVolume(loaded.prefs.soundVolume / 100);
    setHydrated(true);

    try {
      const params = new URLSearchParams(window.location.search);
      const rawRoom = params.get("ruang") || window.sessionStorage.getItem(PENDING_ROOM_SESSION_KEY);
      if (rawRoom) {
        const normalized = normalizeFriendRoomCode(rawRoom);
        if (normalized) {
          window.sessionStorage.setItem(PENDING_ROOM_SESSION_KEY, normalized);
          setPendingRoomCode(normalized);
          setFriendCodeInput(normalized);
        }
      }
    } catch {
      // Ignore URL or sessionStorage parse issues
    }
  }, []);

  // Mandatory Google Auth lifecycle (supports popup + redirect fallback for GitHub Pages)
  useEffect(() => {
    let active = true;
    let redirectSettled = false;
    let initialAuthSeen = false;
    let latestUser: User | null = null;

    const markReadyIfDone = () => {
      if (!active) return;
      if (redirectSettled && initialAuthSeen) {
        setAuthUser(latestUser);
        authUserRef.current = latestUser;
        setAuthReady(true);
      }
    };

    void resolvePendingRedirectAuth()
      .then(({ user: redirectUser, errorMessage }) => {
        if (!active) return;
        if (errorMessage) {
          setAuthError(errorMessage);
        }
        if (redirectUser) {
          latestUser = redirectUser;
          setAuthUser(redirectUser);
          authUserRef.current = redirectUser;
        }
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(formatGoogleAuthError(err));
      })
      .finally(() => {
        redirectSettled = true;
        markReadyIfDone();
      });

    const unsub = subscribeAuthState((user) => {
      if (!active) return;
      latestUser = user;
      initialAuthSeen = true;
      setAuthUser(user);
      authUserRef.current = user;
      if (!user) {
        cleanupAllRealtimeRef.current();
        lobbyFetchedAtRef.current = 0;
        leaderboardLoadedRef.current = false;
        leaderboardCursorRef.current = null;
        indivLoadedRef.current = false;
        indivCursorRef.current = null;
        ghostStatsLoadedRef.current = false;
        ghostCloudStatsRef.current = {};
        historyLoadedUidRef.current = null;
        historyCursorRef.current = null;
        setIndivCloudEntries({});
        setGhostCloudStats({});
        setGhostHistoryCache({});
        setSelectedPlayerProfileId(null);
        setIndivSynced(false);
        setGlobalSynced(false);
        setHistoryHasMore(false);
        setPhase("lobby");
        phaseRef.current = "lobby";
        setActiveTab("main");
      } else {
        setAuthError(null);
      }
      markReadyIfDone();
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Cloud profile hydration + automatic Guest progress migration on first Google Sign-In
  useEffect(() => {
    if (!hydrated || !authReady || !authUser) return;

    let cancelled = false;
    const uid = authUser.uid;
    setProfileLoading(true);
    historyLoadedUidRef.current = null;
    historyCursorRef.current = null;
    setHistoryHasMore(false);

    const readLastUid = () => {
      try {
        return window.localStorage.getItem(LAST_ACCOUNT_UID_KEY);
      } catch {
        return null;
      }
    };
    const writeLastUid = (nextUid: string) => {
      try {
        window.localStorage.setItem(LAST_ACCOUNT_UID_KEY, nextUid);
      } catch {
        // Ignore storage errors
      }
    };

    const hydrateProfile = async () => {
      try {
        const cloudProfile = await fetchPlayerProfileFromCloud(uid);
        if (cancelled) return;

        const lastUid = readLastUid();
        const cur = stateRef.current;

        if (cloudProfile) {
          const switchedAccount = Boolean(lastUid && lastUid !== uid);
          const merged: DuelState = {
            ...cur,
            ...cloudProfile,
            hasOnboarded: true,
            history: switchedAccount ? [] : cur.history,
          };
          setState(merged);
          stateRef.current = merged;
          setNicknameDraft(merged.nickname);
          setOnboardingName(merged.nickname);
          setOnboardingInstansi(merged.instansiCode);
          writeLastUid(uid);
          setGlobalSynced(true);

          try {
            const pending = window.sessionStorage.getItem(PENDING_ROOM_SESSION_KEY);
            if (pending) setShowFriendModal(true);
          } catch {
            // Ignore
          }
        } else {
          // Brand-new Google account in Firestore: migrate legacy local Guest progress automatically
          const canMigrateLegacyGuest =
            !lastUid && (cur.gamesPlayed > 0 || cur.hasOnboarded);

          if (canMigrateLegacyGuest) {
            const migrated: DuelState = {
              ...cur,
              hasOnboarded: true,
            };
            setState(migrated);
            stateRef.current = migrated;
            setNicknameDraft(migrated.nickname);
            setOnboardingName(migrated.nickname);
            setOnboardingInstansi(migrated.instansiCode);
            writeLastUid(uid);
            void syncPlayerProfileToCloud(migrated, migrated.history).then(() => {
              if (!cancelled) {
                indivLoadedRef.current = false;
                setGlobalSynced(true);
              }
            });

            try {
              const pending = window.sessionStorage.getItem(PENDING_ROOM_SESSION_KEY);
              if (pending) setShowFriendModal(true);
            } catch {
              // Ignore
            }
          } else {
            const freshBase = createDefaultDuelState();
            const suggestedName =
              authUser.displayName?.trim().replace(/\s+/g, " ").slice(0, 24) ||
              generateRandomUsername();
            const freshState: DuelState = {
              ...freshBase,
              nickname: suggestedName,
              hasOnboarded: false,
              prefs: cur.prefs,
              instansiRatings: cur.instansiRatings,
            };
            setState(freshState);
            stateRef.current = freshState;
            setNicknameDraft(suggestedName);
            setOnboardingName(suggestedName);
            setOnboardingInstansi(freshState.instansiCode);
            writeLastUid(uid);
            setGlobalSynced(true);
          }
        }
      } catch {
        if (!cancelled) {
          setGlobalSynced(false);
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    };

    void hydrateProfile();

    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, authUser]);

  // On-Demand Top-5 Lobby Leaderboard fetch (5-6 docs max, 60s cache)
  useEffect(() => {
    if (!hydrated || !authReady || !authUser || !state.hasOnboarded || phase !== "lobby" || activeTab !== "main") {
      return;
    }
    const now = Date.now();
    const isFresh =
      now - lobbyFetchedAtRef.current < 60_000 &&
      lobbyInstansiRef.current === state.instansiCode;
    if (isFresh) return;

    let cancelled = false;
    void fetchLobbyTopInstansi(state.instansiCode)
      .then((updates) => {
        if (cancelled) return;
        lobbyFetchedAtRef.current = Date.now();
        lobbyInstansiRef.current = state.instansiCode;
        setGlobalSynced(true);
        if (Object.keys(updates).length > 0) {
          setState((prev) => ({
            ...prev,
            instansiRatings: {
              ...prev.instansiRatings,
              ...updates,
            },
          }));
        }
      })
      .catch(() => {
        if (!cancelled) setGlobalSynced(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, authUser, state.hasOnboarded, phase, activeTab, state.instansiCode]);

  // Refresh combined active player count every 5s (Firestore real-player query remains 60s-cached for quota efficiency)
  useEffect(() => {
    if (!hydrated || !authReady || !authUser || !state.hasOnboarded || phase !== "lobby") {
      return;
    }

    let cancelled = false;
    const refreshOnlineCount = () => {
      const now = Date.now();
      setOnlineTickMs(now);
      if (now - onlineFetchedAtRef.current < 60_000) return;
      onlineFetchedAtRef.current = now;
      void fetchActiveRealPlayerCount().then((count) => {
        if (!cancelled) setActiveRealCount(count);
      });
    };

    refreshOnlineCount();
    const intervalId = window.setInterval(refreshOnlineCount, 5_000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [hydrated, authReady, authUser, state.hasOnboarded, phase]);

  // Paginated Peringkat Tab fetch (10 docs per page)
  useEffect(() => {
    if (
      !hydrated ||
      !authReady ||
      !authUser ||
      !state.hasOnboarded ||
      phase !== "lobby" ||
      activeTab !== "peringkat" ||
      rankMode !== "instansi"
    ) {
      return;
    }
    if (leaderboardLoadedRef.current) return;

    let cancelled = false;
    setLeaderboardLoading(true);
    void fetchInstansiLeaderboardPage({ cursor: null, pageSize: 10 })
      .then(({ entries, fetchedCount, nextCursor, hasMore }) => {
        if (cancelled) return;
        leaderboardLoadedRef.current = true;
        leaderboardCursorRef.current = nextCursor;
        setLeaderboardHasMore(hasMore);
        setLeaderboardFetchedCount(fetchedCount);
        setGlobalSynced(true);
        if (Object.keys(entries).length > 0) {
          setState((prev) => ({
            ...prev,
            instansiRatings: {
              ...prev.instansiRatings,
              ...entries,
            },
          }));
        }
      })
      .catch(() => {
        if (!cancelled) setGlobalSynced(false);
      })
      .finally(() => {
        if (!cancelled) setLeaderboardLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, authUser, state.hasOnboarded, phase, activeTab, rankMode]);

  // On-demand Peringkat Individu fetch (auth-bound cloud + seeded fallback)
  useEffect(() => {
    if (!hydrated || !authReady || !authUser || !state.hasOnboarded || phase !== "lobby") return;
    const needIndiv =
      (activeTab === "peringkat" && rankMode === "individu") ||
      (activeTab === "main" && sidebarRankMode === "individu");
    if (!needIndiv || indivLoadedRef.current) return;

    let cancelled = false;
    setIndivLoading(true);
    void fetchIndividualLeaderboardPage({ cursor: null, pageSize: 20 })
      .then(({ entries, nextCursor, hasMore, synced }) => {
        if (cancelled) return;
        indivLoadedRef.current = true;
        indivCursorRef.current = nextCursor;
        setIndivHasMore(hasMore);
        setIndivSynced(synced);
        if (entries.length > 0) {
          const map: Record<string, IndividualRankEntry> = {};
          for (const e of entries) map[e.playerId] = e;
          setIndivCloudEntries((prev) => ({ ...prev, ...map }));
        }
      })
      .finally(() => {
        if (!cancelled) setIndivLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, authUser, state.hasOnboarded, phase, activeTab, rankMode, sidebarRankMode]);

  // One-time auth-gated fetch of evolving Ghost Player cloud stats (1 bounded query, <= 47 docs)
  useEffect(() => {
    if (!hydrated || !authReady || !authUser || !state.hasOnboarded) return;
    if (ghostStatsLoadedRef.current) return;

    let cancelled = false;
    void fetchGhostStatsAll().then((stats) => {
      if (cancelled) return;
      ghostStatsLoadedRef.current = true;
      if (Object.keys(stats).length > 0) {
        ghostCloudStatsRef.current = { ...ghostCloudStatsRef.current, ...stats };
        setGhostCloudStats((prev) => ({ ...prev, ...stats }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, authUser, state.hasOnboarded]);

  // Lazy fetch of live cloud match history when inspecting a Ghost Player profile modal
  useEffect(() => {
    if (!selectedPlayerProfileId || !isGhostPlayerId(selectedPlayerProfileId) || !authUser) {
      setGhostHistoryLoading(false);
      return;
    }

    let cancelled = false;
    const ghostId = selectedPlayerProfileId;
    setGhostHistoryLoading(true);
    void fetchGhostHistoryCloud(ghostId)
      .then((items) => {
        if (cancelled) return;
        setGhostHistoryCache((prev) => ({ ...prev, [ghostId]: items }));
      })
      .finally(() => {
        if (!cancelled) setGhostHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPlayerProfileId, authUser]);

  // Lazy-loaded paginated match history fetch when opening Statistik tab (10 docs/page)
  useEffect(() => {
    if (
      !hydrated ||
      !authReady ||
      !authUser ||
      !state.hasOnboarded ||
      phase !== "lobby" ||
      activeTab !== "statistik"
    ) {
      return;
    }
    if (historyLoadedUidRef.current === authUser.uid) return;

    let cancelled = false;
    setHistoryLoading(true);
    void fetchPlayerHistoryPage({ uid: authUser.uid, cursor: null, pageSize: 10 })
      .then(({ items, nextCursor, hasMore }) => {
        if (cancelled) return;
        historyLoadedUidRef.current = authUser.uid;
        historyCursorRef.current = nextCursor;
        setHistoryHasMore(hasMore);
        if (items.length > 0) {
          setState((prev) => {
            const byId = new Map<string, MatchHistoryItem>();
            for (const m of prev.history) byId.set(m.id, m);
            for (const m of items) byId.set(m.id, m);
            const merged = Array.from(byId.values())
              .sort((a, b) => b.timestamp - a.timestamp)
              .slice(0, 60);
            return { ...prev, history: merged };
          });
        }
      })
      .catch(() => {
        // Keep local history visible if offline
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, authUser, state.hasOnboarded, phase, activeTab]);

  // Persist to localStorage
  useEffect(() => {
    if (!hydrated) return;
    saveDuelState(state);
    setSoundEnabled(state.prefs.soundEnabled);
    setSoundVolume(state.prefs.soundVolume / 100);
  }, [state, hydrated]);

  // Optional ambient focus BGM lifecycle (default OFF, active only during gameplay)
  useEffect(() => {
    if (
      hydrated &&
      phase === "playing" &&
      state.prefs.soundEnabled &&
      state.prefs.bgmEnabled
    ) {
      startBackgroundMusic("fokus");
    } else {
      stopBackgroundMusic();
    }
    return () => {
      stopBackgroundMusic();
    };
  }, [phase, state.prefs.soundEnabled, state.prefs.bgmEnabled, hydrated]);

  // Cycle opponent preview shield in lobby & searching
  useEffect(() => {
    if (
      (phase !== "lobby" && phase !== "searching") ||
      (phase === "lobby" && activeTab !== "main") ||
      state.prefs.fewerAnimations
    ) {
      return;
    }
    const intervalMs = phase === "searching" ? 450 : 1500;
    const id = window.setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % INSTANSI_LIST.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [phase, activeTab, state.prefs.fewerAnimations]);

  const clearRoundTimers = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (oppTimeoutRef.current) {
      window.clearTimeout(oppTimeoutRef.current);
      oppTimeoutRef.current = null;
    }
    if (revealTimeoutRef.current) {
      window.clearTimeout(revealTimeoutRef.current);
      revealTimeoutRef.current = null;
    }
    if (ghostReplyTimeoutRef.current) {
      window.clearTimeout(ghostReplyTimeoutRef.current);
      ghostReplyTimeoutRef.current = null;
    }
  }, []);

  const clearSearchTimers = useCallback(() => {
    if (searchStage2Ref.current) {
      window.clearTimeout(searchStage2Ref.current);
      searchStage2Ref.current = null;
    }
    if (searchFallbackRef.current) {
      window.clearTimeout(searchFallbackRef.current);
      searchFallbackRef.current = null;
    }
    if (matchingTimeoutRef.current) {
      window.clearTimeout(matchingTimeoutRef.current);
      matchingTimeoutRef.current = null;
    }
    if (ghostRematchTimeoutRef.current) {
      window.clearTimeout(ghostRematchTimeoutRef.current);
      ghostRematchTimeoutRef.current = null;
    }
  }, []);

  const cleanupQueueOnly = useCallback(() => {
    if (queueUnsubRef.current) {
      queueUnsubRef.current();
      queueUnsubRef.current = null;
    }
    if (activeTicketIdRef.current) {
      const tid = activeTicketIdRef.current;
      activeTicketIdRef.current = null;
      void cancelQueueTicket(tid);
    }
  }, []);

  const cleanupAllRealtime = useCallback(() => {
    clearRoundTimers();
    clearSearchTimers();
    cleanupQueueOnly();
    if (roomUnsubRef.current) {
      roomUnsubRef.current();
      roomUnsubRef.current = null;
    }
    activeRoomIdRef.current = null;
    activeRoomRoleRef.current = null;
    roomBootstrappedRef.current = null;
    liveOppAnswersRef.current = {};
    setActiveRoomCode(null);
  }, [clearRoundTimers, clearSearchTimers, cleanupQueueOnly]);

  useEffect(() => {
    cleanupAllRealtimeRef.current = cleanupAllRealtime;
  }, [cleanupAllRealtime]);

  const handleGoogleSignIn = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatGoogleAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy]);

  const handleSignOut = useCallback(async () => {
    setShowInstansiModal(false);
    setEditingNickname(false);
    cleanupAllRealtime();
    try {
      await signOutAccount();
    } catch (err) {
      setAuthError(formatGoogleAuthError(err));
    }
  }, [cleanupAllRealtime]);

  const handleLoadMoreHistory = useCallback(async () => {
    const uid = authUserRef.current?.uid;
    if (!uid || !historyCursorRef.current || historyLoading) return;
    setHistoryLoading(true);
    try {
      const { items, nextCursor, hasMore } = await fetchPlayerHistoryPage({
        uid,
        cursor: historyCursorRef.current,
        pageSize: 10,
      });
      historyCursorRef.current = nextCursor;
      setHistoryHasMore(hasMore);
      if (items.length > 0) {
        setState((prev) => {
          const byId = new Map<string, MatchHistoryItem>();
          for (const m of prev.history) byId.set(m.id, m);
          for (const m of items) byId.set(m.id, m);
          const merged = Array.from(byId.values())
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, 100);
          return { ...prev, history: merged };
        });
      }
    } catch {
      // Keep existing loaded history
    } finally {
      setHistoryLoading(false);
    }
  }, [historyLoading]);

  const handleRefreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const { entries, fetchedCount, nextCursor, hasMore } = await fetchInstansiLeaderboardPage({
        cursor: null,
        pageSize: 10,
      });
      leaderboardLoadedRef.current = true;
      leaderboardCursorRef.current = nextCursor;
      setLeaderboardHasMore(hasMore);
      setLeaderboardFetchedCount(fetchedCount);
      setGlobalSynced(true);
      lobbyFetchedAtRef.current = 0;
      if (Object.keys(entries).length > 0) {
        setState((prev) => ({
          ...prev,
          instansiRatings: {
            ...prev.instansiRatings,
            ...entries,
          },
        }));
      }
    } catch {
      setGlobalSynced(false);
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const handleLoadMoreLeaderboard = useCallback(async () => {
    if (!leaderboardCursorRef.current || leaderboardLoading) return;
    setLeaderboardLoading(true);
    try {
      const { entries, fetchedCount, nextCursor, hasMore } = await fetchInstansiLeaderboardPage({
        cursor: leaderboardCursorRef.current,
        pageSize: 10,
      });
      leaderboardCursorRef.current = nextCursor;
      setLeaderboardHasMore(hasMore);
      setLeaderboardFetchedCount((prev) => prev + fetchedCount);
      if (Object.keys(entries).length > 0) {
        setState((prev) => ({
          ...prev,
          instansiRatings: {
            ...prev.instansiRatings,
            ...entries,
          },
        }));
      }
    } catch {
      // Handled by handleFirestoreError
    } finally {
      setLeaderboardLoading(false);
    }
  }, [leaderboardLoading]);

  const handleRefreshIndividualLeaderboard = useCallback(async () => {
    setIndivLoading(true);
    try {
      const [{ entries, nextCursor, hasMore, synced }, ghostStats] = await Promise.all([
        fetchIndividualLeaderboardPage({
          cursor: null,
          pageSize: 20,
        }),
        fetchGhostStatsAll(),
      ]);
      indivLoadedRef.current = true;
      indivCursorRef.current = nextCursor;
      setIndivHasMore(hasMore);
      setIndivSynced(synced);
      if (entries.length > 0) {
        const map: Record<string, IndividualRankEntry> = {};
        for (const e of entries) map[e.playerId] = e;
        setIndivCloudEntries(map);
      }
      ghostStatsLoadedRef.current = true;
      if (Object.keys(ghostStats).length > 0) {
        ghostCloudStatsRef.current = ghostStats;
        setGhostCloudStats(ghostStats);
      }
    } finally {
      setIndivLoading(false);
    }
  }, []);

  const handleLoadMoreIndividualLeaderboard = useCallback(async () => {
    if (!indivCursorRef.current || indivLoading) return;
    setIndivLoading(true);
    try {
      const { entries, nextCursor, hasMore, synced } = await fetchIndividualLeaderboardPage({
        cursor: indivCursorRef.current,
        pageSize: 20,
      });
      indivCursorRef.current = nextCursor;
      setIndivHasMore(hasMore);
      setIndivSynced(synced);
      if (entries.length > 0) {
        const map: Record<string, IndividualRankEntry> = {};
        for (const e of entries) map[e.playerId] = e;
        setIndivCloudEntries((prev) => ({ ...prev, ...map }));
      }
    } finally {
      setIndivLoading(false);
    }
  }, [indivLoading]);

  useEffect(() => {
    return () => {
      cleanupAllRealtime();
      if (pBubbleTimeoutRef.current) window.clearTimeout(pBubbleTimeoutRef.current);
      if (oBubbleTimeoutRef.current) window.clearTimeout(oBubbleTimeoutRef.current);
    };
  }, [cleanupAllRealtime]);

  const triggerBubble = useCallback((who: "player" | "opp", text: string) => {
    if (prefsRef.current.muteReactions) return;
    const id = Date.now() + Math.floor(Math.random() * 100);
    if (who === "player") {
      if (pBubbleTimeoutRef.current) window.clearTimeout(pBubbleTimeoutRef.current);
      setPlayerBubble({ id, text });
      pBubbleTimeoutRef.current = window.setTimeout(() => setPlayerBubble(null), 2400);
    } else {
      if (oBubbleTimeoutRef.current) window.clearTimeout(oBubbleTimeoutRef.current);
      setOppBubble({ id, text });
      oBubbleTimeoutRef.current = window.setTimeout(() => setOppBubble(null), 2400);
    }
  }, []);

  const sendPlayerReaction = (text: string) => {
    if (state.prefs.muteReactions) return;
    triggerBubble("player", text);
    if (state.prefs.soundEnabled) playReactionSound();

    // Real-time reaction broadcast when playing against a live human opponent
    if (activeRoomIdRef.current && activeRoomRoleRef.current) {
      myReactionSeqRef.current += 1;
      void sendLiveRoomReaction({
        roomId: activeRoomIdRef.current,
        role: activeRoomRoleRef.current,
        text,
        seq: myReactionSeqRef.current,
      });
      return;
    }

    // Tone-matched contextual ghost reply when playing against a ghost rival
    if (opponent && matchModeRef.current === "bot") {
      const profile =
        ghostProfileRef.current ??
        createGhostMatchProfile({ ghostId: opponent.ghostId, elo: opponent.elo });
      ghostProfileRef.current = profile;
      const playerTotalPoints = recordsRef.current.reduce((s, r) => s + r.playerPoints, 0);
      const oppTotalPoints = recordsRef.current.reduce((s, r) => s + r.oppPoints, 0);
      const reply = pickGhostReplyReaction({
        playerText: text,
        profile,
        playerTotalPoints,
        oppTotalPoints,
        reactionsSentCount: ghostReactionCountRef.current,
      });
      if (reply) {
        if (ghostReplyTimeoutRef.current) window.clearTimeout(ghostReplyTimeoutRef.current);
        ghostReplyTimeoutRef.current = window.setTimeout(() => {
          ghostReplyTimeoutRef.current = null;
          if (phaseRef.current === "playing" && !prefsRef.current.muteReactions) {
            ghostReactionCountRef.current += 1;
            triggerBubble("opp", reply);
          }
        }, 850 + Math.random() * 1000);
      }
    }
  };

  // Finalize match & update Dual Elo + Topic Elo + Global Leaderboard + Cloud Profile
  const finalizeMatch = useCallback(
    (finalRecords: ActiveAnswerRecord[], forfeited = false, oppForfeited = false) => {
      if (finalizedMatchRef.current) return;
      finalizedMatchRef.current = true;
      clearRoundTimers();
      clearSearchTimers();

      const opp = opponentRef.current;
      if (!opp) return;

      const curState = stateRef.current;
      const playerScore = finalRecords.filter((r) => r.isCorrect).length;
      const oppScore = finalRecords.filter((r) => r.oppCorrect).length;
      const playerPoints = finalRecords.reduce((sum, r) => sum + r.playerPoints, 0);
      const oppPoints = finalRecords.reduce((sum, r) => sum + r.oppPoints, 0);
      const playerTimeMs = finalRecords.reduce((sum, r) => sum + r.timeMs, 0);
      const oppTimeMs = finalRecords.reduce((sum, r) => sum + r.oppTimeMs, 0);

      // Consistent win determination: Total Points first, then correct count, then fastest time
      const outcome = determineDuelOutcome({
        playerPoints,
        opponentPoints: oppPoints,
        playerScore,
        opponentScore: oppScore,
        playerTimeMs,
        opponentTimeMs: oppTimeMs,
        forfeited,
        opponentForfeited: oppForfeited,
      });

      const ranked = isRankedRef.current;
      const diff = matchDiffRef.current;
      const top = matchTopicRef.current;
      const mode = matchModeRef.current;
      const isSameInstansi = curState.instansiCode === opp.instansi.code;

      let eloDelta = 0;
      let instansiDelta = 0;

      if (ranked) {
        const myInstElo =
          curState.instansiRatings[curState.instansiCode]?.elo ??
          getInstansi(curState.instansiCode).baseElo;
        const oppInstElo =
          curState.instansiRatings[opp.instansi.code]?.elo ?? opp.instansi.baseElo;
        const calc = calculateDuelElo({
          playerElo: curState.elo,
          opponentElo: opp.elo,
          playerGamesPlayed: curState.gamesPlayed,
          playerInstansiElo: myInstElo,
          opponentInstansiElo: oppInstElo,
          outcome,
          difficulty: diff,
          earlyLeavePenalty: forfeited,
        });
        eloDelta = calc.playerDelta;
        // Duel internal sesama instansi tidak mengubah Elo instansi (anti-farming & zero-sum)
        instansiDelta = isSameInstansi ? 0 : calc.instansiDelta;
      }

      const historyItem: MatchHistoryItem = {
        id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        difficulty: diff,
        topic: top,
        isRanked: ranked,
        forfeited,
        matchMode: mode,
        playerInstansi: curState.instansiCode,
        opponentName: opp.nickname,
        opponentInstansi: opp.instansi.code,
        opponentElo: opp.elo,
        playerScore,
        opponentScore: oppScore,
        playerPoints,
        opponentPoints: oppPoints,
        playerTimeMs,
        opponentTimeMs: oppTimeMs,
        outcome,
        eloDelta,
        instansiDelta,
      };

      setOpponentForfeited(oppForfeited);
      setLastMatchSummary(historyItem);
      setPhase("summary");
      phaseRef.current = "summary";
      setShowReview(true);
      setExpandedReviewIdx(null);

      // Compute next state once so local + cloud stay 100% consistent
      const today = getTodayKey();
      const week = getWeekKey();
      const daily =
        curState.daily.dateKey === today
          ? { ...curState.daily }
          : createDefaultDaily(today);
      const weekly =
        curState.weekly.weekKey === week
          ? { ...curState.weekly }
          : createDefaultWeekly(week);

      if (outcome === "win") {
        daily.winStreakToday += 1;
        if (daily.winStreakToday >= 2) daily.winTwoStreakDone = true;
      } else if (outcome === "loss") {
        daily.winStreakToday = 0;
      }
      if (diff === "hots" && !forfeited) {
        daily.hotsPlayedToday += 1;
        daily.hotsDone = true;
      }
      if (playerScore >= 4) {
        daily.fourOfFiveDone = true;
      }
      weekly.rightAnswers += playerScore;
      if (weekly.rightAnswers >= 100) weekly.rightAnswersDone = true;

      const nextStreak =
        outcome === "win"
          ? curState.currentStreak + 1
          : outcome === "loss"
          ? 0
          : curState.currentStreak;
      const nextElo = ranked ? Math.max(100, curState.elo + eloDelta) : curState.elo;
      const tierUp =
        ranked &&
        eloDelta > 0 &&
        getRatingTier(curState.elo).name !== getRatingTier(nextElo).name;

      if (prefsRef.current.soundEnabled) {
        playMatchOutcomeSound({
          outcome,
          isPerfect: playerScore === MATCH_LENGTH && !forfeited,
          tierUp,
        });
      }
      const nextTopicElos = { ...curState.topicElos };
      if (ranked) {
        nextTopicElos[top] = Math.max(100, (nextTopicElos[top] ?? 1200) + eloDelta);
      }

      const nextPlayedTopics = curState.playedTopics.includes(top)
        ? curState.playedTopics
        : [...curState.playedTopics, top];

      // Compute symmetrical ghost player evolution if this duel was against one of the 47 ghost players
      let ghostUpdate: GhostMatchOutcomeUpdate | null = null;
      let ghostInstansiDelta = -Math.round(instansiDelta * 0.6);
      if (mode === "bot" && opp.ghostId && isGhostPlayerId(opp.ghostId)) {
        const curGhost =
          ghostCloudStatsRef.current[opp.ghostId] ?? getGhostBaselineStats(opp.ghostId);
        const ghostOutcome: "win" | "draw" | "loss" =
          outcome === "win" ? "loss" : outcome === "loss" ? "win" : "draw";
        let ghostEloDelta = 0;
        if (ranked) {
          const ghostInstElo =
            curState.instansiRatings[opp.instansi.code]?.elo ?? opp.instansi.baseElo;
          const myInstElo =
            curState.instansiRatings[curState.instansiCode]?.elo ??
            getInstansi(curState.instansiCode).baseElo;
          const ghostCalc = calculateDuelElo({
            playerElo: opp.elo,
            opponentElo: curState.elo,
            playerGamesPlayed: opp.gamesPlayed ?? curGhost?.gamesPlayed ?? 10,
            playerInstansiElo: ghostInstElo,
            opponentInstansiElo: myInstElo,
            outcome: ghostOutcome,
            difficulty: diff,
          });
          ghostEloDelta = ghostCalc.playerDelta;
          ghostInstansiDelta = isSameInstansi ? 0 : ghostCalc.instansiDelta;
        } else {
          ghostInstansiDelta = 0;
        }

        ghostUpdate = {
          ghostId: opp.ghostId,
          matchId: `${historyItem.id}_g`,
          timestamp: historyItem.timestamp,
          difficulty: diff,
          topic: top,
          isRanked: ranked,
          forfeited,
          opponentName: curState.nickname,
          opponentInstansi: curState.instansiCode,
          opponentElo: curState.elo,
          ghostScore: oppScore,
          opponentScore: playerScore,
          totalQuestions: finalRecords.length,
          ghostPoints: oppPoints,
          opponentPoints: playerPoints,
          ghostTimeMs: oppTimeMs,
          opponentTimeMs: playerTimeMs,
          outcome: ghostOutcome,
          eloDelta: ghostEloDelta,
          instansiDelta: ghostInstansiDelta,
        };

        if (curGhost) {
          const nextGhostStreak =
            ghostOutcome === "win"
              ? curGhost.currentStreak + 1
              : ghostOutcome === "loss"
              ? 0
              : curGhost.currentStreak;
          const updatedGhost: GhostStatsEntry = {
            ...curGhost,
            elo: ranked ? Math.max(100, Math.min(4000, curGhost.elo + ghostEloDelta)) : curGhost.elo,
            gamesPlayed: curGhost.gamesPlayed + 1,
            wins: curGhost.wins + (ghostOutcome === "win" ? 1 : 0),
            draws: curGhost.draws + (ghostOutcome === "draw" ? 1 : 0),
            losses: curGhost.losses + (ghostOutcome === "loss" ? 1 : 0),
            correctAnswers: curGhost.correctAnswers + oppScore,
            totalQuestions: curGhost.totalQuestions + finalRecords.length,
            currentStreak: nextGhostStreak,
            bestStreak: Math.max(curGhost.bestStreak, nextGhostStreak),
          };
          ghostCloudStatsRef.current = {
            ...ghostCloudStatsRef.current,
            [opp.ghostId]: updatedGhost,
          };
          setGhostCloudStats((prev) => ({
            ...prev,
            [opp.ghostId!]: updatedGhost,
          }));

          const ghostHistoryEntry: MatchHistoryItem = {
            id: ghostUpdate.matchId,
            timestamp: ghostUpdate.timestamp,
            difficulty: diff,
            topic: top,
            isRanked: ranked,
            forfeited,
            matchMode: "online",
            playerInstansi: curGhost.instansiCode,
            opponentName: curState.nickname,
            opponentInstansi: curState.instansiCode,
            opponentElo: curState.elo,
            playerScore: oppScore,
            opponentScore: playerScore,
            playerPoints: oppPoints,
            opponentPoints: playerPoints,
            playerTimeMs: oppTimeMs,
            opponentTimeMs: playerTimeMs,
            outcome: ghostOutcome,
            eloDelta: ghostEloDelta,
            instansiDelta: ghostInstansiDelta,
          };
          setGhostHistoryCache((prev) => {
            const existing = prev[opp.ghostId!] ?? [];
            return {
              ...prev,
              [opp.ghostId!]: [
                ghostHistoryEntry,
                ...existing.filter((h) => h.id !== ghostHistoryEntry.id),
              ].slice(0, 15),
            };
          });
        }
      }

      const nextRatings = { ...curState.instansiRatings };
      if (ranked && !isSameInstansi) {
        const myBase = getInstansi(curState.instansiCode);
        const cur = nextRatings[curState.instansiCode] ?? {
          elo: myBase.baseElo,
          matches: 0,
          correctAnswers: 0,
          totalQuestions: 0,
        };
        nextRatings[curState.instansiCode] = {
          elo: Math.max(1000, cur.elo + instansiDelta),
          matches: cur.matches + 1,
          correctAnswers: cur.correctAnswers + playerScore,
          totalQuestions: cur.totalQuestions + finalRecords.length,
        };

        if (mode === "bot") {
          const oppBase = opp.instansi;
          const oppCur = nextRatings[oppBase.code] ?? {
            elo: oppBase.baseElo,
            matches: 0,
            correctAnswers: 0,
            totalQuestions: 0,
          };
          nextRatings[oppBase.code] = {
            elo: Math.max(1000, oppCur.elo + ghostInstansiDelta),
            matches: oppCur.matches + 1,
            correctAnswers: oppCur.correctAnswers + oppScore,
            totalQuestions: oppCur.totalQuestions + finalRecords.length,
          };
        }
      }

      const nextH2H = { ...curState.headToHead };
      const h2hEntry = nextH2H[opp.instansi.code] ?? { wins: 0, losses: 0, draws: 0 };
      nextH2H[opp.instansi.code] = {
        wins: h2hEntry.wins + (outcome === "win" ? 1 : 0),
        losses: h2hEntry.losses + (outcome === "loss" ? 1 : 0),
        draws: h2hEntry.draws + (outcome === "draw" ? 1 : 0),
      };

      const rivalKey = getRivalKey({
        ghostId: opp.ghostId,
        nickname: opp.nickname,
        instansiCode: opp.instansi.code,
      });
      const nextRivalH2H = { ...(curState.rivalH2H ?? {}) };
      const rivalEntry = nextRivalH2H[rivalKey] ?? { wins: 0, losses: 0, draws: 0 };
      nextRivalH2H[rivalKey] = {
        wins: rivalEntry.wins + (outcome === "win" ? 1 : 0),
        losses: rivalEntry.losses + (outcome === "loss" ? 1 : 0),
        draws: rivalEntry.draws + (outcome === "draw" ? 1 : 0),
      };

      const nextGames = curState.gamesPlayed + 1;
      const nextWins = curState.wins + (outcome === "win" ? 1 : 0);
      const nextBestStreak = Math.max(curState.bestStreak, nextStreak);
      const nextAchievements = new Set(curState.achievements);

      if (nextWins >= 1) nextAchievements.add("first_win");
      if (nextGames >= 10) nextAchievements.add("ten_games");
      if (nextWins >= 10) nextAchievements.add("ten_wins");
      if (nextBestStreak >= 3) nextAchievements.add("streak_3");
      if (nextElo >= 1300) nextAchievements.add("elo_1300");
      if (nextElo >= 1500) nextAchievements.add("elo_1500");
      if (Object.keys(nextH2H).length >= 5) nextAchievements.add("five_instansi");
      if (playerScore >= MATCH_LENGTH) nextAchievements.add("perfect_5");
      if (finalRecords.some((r) => r.playerFast)) nextAchievements.add("fast_answer");
      if (nextPlayedTopics.length >= DUEL_TOPICS.length) nextAchievements.add("all_topics");
      if (daily.winTwoStreakDone) nextAchievements.add("daily_done");
      if (diff === "hots" && outcome === "win") nextAchievements.add("hots_win");

      const nextState: DuelState = {
        ...curState,
        elo: nextElo,
        topicElos: nextTopicElos,
        playedTopics: nextPlayedTopics,
        gamesPlayed: nextGames,
        wins: nextWins,
        draws: curState.draws + (outcome === "draw" ? 1 : 0),
        losses: curState.losses + (outcome === "loss" ? 1 : 0),
        totalCorrect: curState.totalCorrect + playerScore,
        totalQuestions: curState.totalQuestions + finalRecords.length,
        currentStreak: nextStreak,
        bestStreak: nextBestStreak,
        instansiRatings: nextRatings,
        headToHead: nextH2H,
        rivalH2H: nextRivalH2H,
        achievements: Array.from(nextAchievements),
        history: [historyItem, ...curState.history.filter((h) => h.id !== historyItem.id)].slice(0, 50),
        daily,
        weekly,
      };

      setState(nextState);
      stateRef.current = nextState;

      // Probabilistic organic rematch invitation from ghost rival after tight / narrow duels
      setRematchPromptText(null);
      if (mode === "bot" && !forfeited && !oppForfeited) {
        setRematchState("idle");
        rematchStateRef.current = "idle";
        const profile =
          ghostProfileRef.current ??
          createGhostMatchProfile({ ghostId: opp.ghostId, elo: opp.elo });
        ghostProfileRef.current = profile;
        const invite = rollGhostRematchInvitation({
          outcome,
          playerScore,
          oppScore,
          playerPoints,
          oppPoints,
          profile,
        });
        if (invite.willInvite) {
          ghostRematchTimeoutRef.current = window.setTimeout(() => {
            ghostRematchTimeoutRef.current = null;
            if (phaseRef.current !== "summary" || rematchStateRef.current !== "idle") return;
            setRematchPromptText(invite.promptText);
            setRematchState("opponent_requested");
            rematchStateRef.current = "opponent_requested";
            if (prefsRef.current.soundEnabled) playReactionSound();
          }, invite.delayMs);
        }
      }

      // Single atomic Firestore transaction: profile + history + player_leaderboard + ghost_stats/history + instansi_stats
      const instansiUpdates: InstansiMatchDelta[] = [];
      if (ranked && !isSameInstansi) {
        instansiUpdates.push({
          instansiCode: curState.instansiCode,
          eloDelta: instansiDelta,
          isWin: outcome === "win",
          correctAnswers: playerScore,
          totalQuestions: finalRecords.length,
        });
        if (mode === "bot") {
          instansiUpdates.push({
            instansiCode: opp.instansi.code,
            eloDelta: ghostInstansiDelta,
            isWin: outcome === "loss",
            correctAnswers: oppScore,
            totalQuestions: finalRecords.length,
          });
        }
      }
      void commitMatchCompletion({
        state: nextState,
        historyItem,
        instansiUpdates,
        ghostUpdate,
      }).then(() => {
        indivLoadedRef.current = false;
        if (instansiUpdates.length > 0) {
          lobbyFetchedAtRef.current = 0;
          leaderboardLoadedRef.current = false;
        }
      });
    },
    [clearRoundTimers, clearSearchTimers]
  );

  const beginQuestionRef = useRef<
    ((idx: number, diff: DuelDifficulty, plan: PlannedOpponentAnswer[]) => void) | null
  >(null);

  const advanceAfterReveal = useCallback(() => {
    if (revealTimeoutRef.current) {
      window.clearTimeout(revealTimeoutRef.current);
      revealTimeoutRef.current = null;
    }
    const nextIdx = currentIdxRef.current + 1;
    if (nextIdx >= questionsRef.current.length) {
      if (activeRoomIdRef.current && activeRoomRoleRef.current) {
        void advanceLiveRoomRound({
          roomId: activeRoomIdRef.current,
          role: activeRoomRoleRef.current,
          nextRound: nextIdx,
          finish: true,
        });
      }
      finalizeMatch(recordsRef.current, false, false);
    } else {
      if (activeRoomIdRef.current && activeRoomRoleRef.current) {
        void advanceLiveRoomRound({
          roomId: activeRoomIdRef.current,
          role: activeRoomRoleRef.current,
          nextRound: nextIdx,
          finish: false,
        });
      }
      beginQuestionRef.current?.(nextIdx, matchDiffRef.current, oppPlanRef.current);
    }
  }, [finalizeMatch]);

  // Reveal round ONLY when BOTH player and opponent have answered (or timer hits 0)
  const triggerRevealRound = useCallback(
    (finalPlayer: PlayerPickState, finalOpp: OppPickState) => {
      if (roundStageRef.current === "revealing") return;
      clearRoundTimers();

      const idx = currentIdxRef.current;
      const q = questionsRef.current[idx];
      if (!q) return;
      const maxSec = DUEL_TIME_LIMIT_SEC[matchDiffRef.current];

      const isCorrect = finalPlayer.key !== null && finalPlayer.key === q.correctKey;
      const pPts = calculateQuestionPoints(isCorrect, finalPlayer.timeMs, maxSec);
      const oPts = calculateQuestionPoints(finalOpp.isCorrect, finalOpp.timeMs, maxSec);

      const newRec: ActiveAnswerRecord = {
        question: q,
        chosenKey: finalPlayer.key,
        isCorrect,
        timeMs: finalPlayer.timeMs,
        playerPoints: pPts.total,
        playerBase: pPts.base,
        playerSpeedBonus: pPts.speedBonus,
        playerFast: pPts.isFast,
        tabLeft: finalPlayer.tabLeft,
        timedOut: finalPlayer.timedOut,
        oppChosenKey: finalOpp.chosenKey,
        oppCorrect: finalOpp.isCorrect,
        oppTimeMs: finalOpp.timeMs,
        oppPoints: oPts.total,
      };

      const updated = [...recordsRef.current, newRec];
      recordsRef.current = updated;
      setRecords(updated);
      setPlayerPick(finalPlayer);
      playerPickRef.current = finalPlayer;
      setOppPick(finalOpp);
      oppPickRef.current = finalOpp;
      setRoundStage("revealing");
      roundStageRef.current = "revealing";

      matchStreakRef.current = isCorrect ? matchStreakRef.current + 1 : 0;

      if (prefsRef.current.soundEnabled) {
        playRevealSound({
          isCorrect,
          timedOut: Boolean(finalPlayer.timedOut),
          isFast: pPts.isFast,
          beatOpponent: isCorrect && pPts.total > oPts.total,
          streakCount: matchStreakRef.current,
          pointsEarned: pPts.total,
        });
      }

      // Contextual ghost reaction on reveal (capped & cooldown-protected; live humans send real reactions)
      if (
        matchModeRef.current === "bot" &&
        opponentRef.current &&
        !prefsRef.current.muteReactions
      ) {
        const opp = opponentRef.current;
        const profile =
          ghostProfileRef.current ??
          createGhostMatchProfile({ ghostId: opp.ghostId, elo: opp.elo });
        ghostProfileRef.current = profile;
        const playerTotalPoints = updated.reduce((s, r) => s + r.playerPoints, 0);
        const oppTotalPoints = updated.reduce((s, r) => s + r.oppPoints, 0);
        const msg = pickGhostRevealReaction({
          profile,
          roundIdx: idx,
          difficulty: matchDiffRef.current,
          playerCorrect: isCorrect,
          oppCorrect: finalOpp.isCorrect,
          playerTimeMs: finalPlayer.timeMs,
          oppTimeMs: finalOpp.timeMs,
          playerTotalPoints,
          oppTotalPoints,
          reactionsSentCount: ghostReactionCountRef.current,
          lastReactionRoundIdx: ghostLastReactionRoundRef.current,
        });
        if (msg) {
          ghostReactionCountRef.current += 1;
          ghostLastReactionRoundRef.current = idx;
          const reactionDelay = prefsRef.current.fewerAnimations ? 150 : 350 + Math.random() * 380;
          ghostReplyTimeoutRef.current = window.setTimeout(() => {
            ghostReplyTimeoutRef.current = null;
            if (phaseRef.current === "playing" && !prefsRef.current.muteReactions) {
              triggerBubble("opp", msg);
            }
          }, reactionDelay);
        }
      }

      revealTimeoutRef.current = window.setTimeout(() => {
        advanceAfterReveal();
      }, 2200);
    },
    [advanceAfterReveal, clearRoundTimers, triggerBubble]
  );

  // Start independent countdown & either live opponent listener or live adaptive ghost timer
  const beginQuestion = useCallback(
    (idx: number, diff: DuelDifficulty, plan: PlannedOpponentAnswer[]) => {
      clearRoundTimers();
      const limitMs = DUEL_TIME_LIMIT_SEC[diff] * 1000;
      setCurrentIdx(idx);
      currentIdxRef.current = idx;
      setPlayerPick(null);
      playerPickRef.current = null;
      setOppPick(null);
      oppPickRef.current = null;
      setRoundStage("active");
      roundStageRef.current = "active";
      const nowMs = Date.now();
      setRoundStartedAtMs(nowMs);
      qStartRef.current = nowMs;

      if (prefsRef.current.soundEnabled) {
        playRoundStartSound(idx);
      }

      const isLiveHuman = Boolean(activeRoomIdRef.current);

      if (isLiveHuman) {
        // Check if fast live opponent already submitted an answer for this round
        const preArrived = liveOppAnswersRef.current[String(idx)];
        if (preArrived) {
          const resolvedOpp: OppPickState = {
            chosenKey: preArrived.key ?? "",
            isCorrect: preArrived.isCorrect,
            timeMs: preArrived.timeMs,
          };
          setOppPick(resolvedOpp);
          oppPickRef.current = resolvedOpp;
          if (prefsRef.current.soundEnabled) playOpponentDoneSound();
        }
      } else {
        let oppEntry: PlannedOpponentAnswer | undefined = plan[idx];
        const currentQuestion = questionsRef.current[idx];
        if (matchModeRef.current === "bot" && currentQuestion && opponentRef.current) {
          const opp = opponentRef.current;
          const profile =
            ghostProfileRef.current ??
            createGhostMatchProfile({ ghostId: opp.ghostId, elo: opp.elo });
          ghostProfileRef.current = profile;

          const liveResolved = resolveGhostRoundAnswer({
            profile,
            question: {
              topic: currentQuestion.topic,
              prompt: currentQuestion.prompt,
              subPrompt: currentQuestion.subPrompt,
              hasTable: Boolean(currentQuestion.table),
              hasFigural: Boolean(currentQuestion.figuralStimulus),
              options: currentQuestion.options,
              correctKey: currentQuestion.correctKey,
            },
            roundIdx: idx,
            difficulty: diff,
            liveRecords: recordsRef.current,
          });
          oppEntry = liveResolved;
          const syncedPlan = [...oppPlanRef.current];
          syncedPlan[idx] = liveResolved;
          oppPlanRef.current = syncedPlan;
          setOppPlan(syncedPlan);
        }

        if (oppEntry) {
          const resolvedEntry = oppEntry;
          const fireAt = Math.min(limitMs - 250, Math.max(1200, resolvedEntry.responseTimeMs));
          oppTimeoutRef.current = window.setTimeout(() => {
            if (roundStageRef.current !== "active") return;
            const resolvedOpp: OppPickState = {
              chosenKey: resolvedEntry.chosenKey,
              isCorrect: resolvedEntry.isCorrect,
              timeMs: fireAt,
            };
            setOppPick(resolvedOpp);
            oppPickRef.current = resolvedOpp;

            if (playerPickRef.current) {
              triggerRevealRound(playerPickRef.current, resolvedOpp);
            } else if (prefsRef.current.soundEnabled) {
              playOpponentDoneSound();
            }
          }, fireAt);
        }
      }

      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (roundStageRef.current !== "active") return;

        const pFinal: PlayerPickState = playerPickRef.current ?? {
          key: null,
          timeMs: limitMs,
          timedOut: true,
        };

        if (activeRoomIdRef.current && activeRoomRoleRef.current && !playerPickRef.current) {
          void submitLiveRoomAnswer({
            roomId: activeRoomIdRef.current,
            role: activeRoomRoleRef.current,
            roundIdx: currentIdxRef.current,
            answer: {
              key: null,
              isCorrect: false,
              timeMs: limitMs,
              points: 0,
              base: 0,
              speedBonus: 0,
              isFast: false,
              tabLeft: false,
              timedOut: true,
            },
          });
        }

        let oFinal: OppPickState;
        if (oppPickRef.current) {
          oFinal = oppPickRef.current;
        } else if (activeRoomIdRef.current) {
          const liveAns = liveOppAnswersRef.current[String(currentIdxRef.current)];
          oFinal = liveAns
            ? {
                chosenKey: liveAns.key ?? "",
                isCorrect: liveAns.isCorrect,
                timeMs: liveAns.timeMs,
              }
            : { chosenKey: "", isCorrect: false, timeMs: limitMs };
        } else {
          const oEntry = oppPlanRef.current[currentIdxRef.current];
          oFinal = {
            chosenKey: oEntry?.chosenKey ?? "",
            isCorrect: oEntry?.isCorrect ?? false,
            timeMs: limitMs,
          };
        }

        triggerRevealRound(pFinal, oFinal);
      }, limitMs);
    },
    [clearRoundTimers, triggerRevealRound]
  );

  useEffect(() => {
    beginQuestionRef.current = beginQuestion;
  }, [beginQuestion]);

  // Player locks in an answer (syncs to Firestore immediately in live mode)
  const handleSelectAnswer = useCallback(
    (chosenKey: string) => {
      if (
        phaseRef.current !== "playing" ||
        roundStageRef.current !== "active" ||
        playerPickRef.current
      ) {
        return;
      }
      warmUpAudio();

      const maxSec = DUEL_TIME_LIMIT_SEC[matchDiffRef.current];
      const limitMs = maxSec * 1000;
      const timeMs = Math.min(limitMs, Math.max(250, Date.now() - qStartRef.current));
      const locked: PlayerPickState = { key: chosenKey, timeMs };
      setPlayerPick(locked);
      playerPickRef.current = locked;

      const curQ = questionsRef.current[currentIdxRef.current];
      if (activeRoomIdRef.current && activeRoomRoleRef.current && curQ) {
        const isCorrect = chosenKey === curQ.correctKey;
        const pts = calculateQuestionPoints(isCorrect, timeMs, maxSec);
        void submitLiveRoomAnswer({
          roomId: activeRoomIdRef.current,
          role: activeRoomRoleRef.current,
          roundIdx: currentIdxRef.current,
          answer: {
            key: chosenKey,
            isCorrect,
            timeMs,
            points: pts.total,
            base: pts.base,
            speedBonus: pts.speedBonus,
            isFast: pts.isFast,
            tabLeft: false,
            timedOut: false,
          },
        });
      }

      if (oppPickRef.current) {
        triggerRevealRound(locked, oppPickRef.current);
      } else if (prefsRef.current.soundEnabled) {
        playLockAnswerSound();
      }
    },
    [triggerRevealRound]
  );

  // Strict Tab-Switch Fair-Play Rule (Ranked)
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) return;
      if (
        phaseRef.current !== "playing" ||
        !isRankedRef.current ||
        roundStageRef.current !== "active" ||
        playerPickRef.current
      ) {
        return;
      }
      const limitMs = DUEL_TIME_LIMIT_SEC[matchDiffRef.current] * 1000;
      const elapsed = Math.min(limitMs, Math.max(250, Date.now() - qStartRef.current));
      const penalized: PlayerPickState = { key: null, timeMs: elapsed, tabLeft: true };
      setPlayerPick(penalized);
      playerPickRef.current = penalized;

      if (activeRoomIdRef.current && activeRoomRoleRef.current) {
        void submitLiveRoomAnswer({
          roomId: activeRoomIdRef.current,
          role: activeRoomRoleRef.current,
          roundIdx: currentIdxRef.current,
          answer: {
            key: null,
            isCorrect: false,
            timeMs: elapsed,
            points: 0,
            base: 0,
            speedBonus: 0,
            isFast: false,
            tabLeft: true,
            timedOut: false,
          },
        });
      }

      if (oppPickRef.current) {
        triggerRevealRound(penalized, oppPickRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [triggerRevealRound]);

  // Keyboard shortcuts (A-D or 1-4)
  useEffect(() => {
    if (phase !== "playing" || roundStage !== "active" || playerPick) return;
    const currentQ = questions[currentIdx];
    if (!currentQ) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        showDisplayModal ||
        showInstansiModal ||
        showFriendModal ||
        showAllTopicsModal ||
        showHowToModal ||
        showQuitModal ||
        selectedPlayerProfileId !== null
      ) {
        return;
      }
      const key = e.key.toUpperCase();
      const map: Record<string, number> = {
        A: 0,
        B: 1,
        C: 2,
        D: 3,
        "1": 0,
        "2": 1,
        "3": 2,
        "4": 3,
      };
      const idx = map[key];
      if (idx !== undefined && currentQ.options[idx]) {
        e.preventDefault();
        handleSelectAnswer(currentQ.options[idx].key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    phase,
    roundStage,
    playerPick,
    questions,
    currentIdx,
    handleSelectAnswer,
    showDisplayModal,
    showInstansiModal,
    showFriendModal,
    showAllTopicsModal,
    showHowToModal,
    showQuitModal,
    selectedPlayerProfileId,
  ]);

  // Forward ref so rematch transitions can invoke enterLiveRoom cleanly
  const enterLiveRoomRef = useRef<((roomId: string, role: RoomRole) => void) | null>(null);

  // Handle real-time Firestore DuelRoom snapshots
  const handleRoomSnapshot = useCallback(
    (room: DuelRoomDoc) => {
      const role = activeRoomRoleRef.current;
      if (!role) return;

      // Room cancelled while host was waiting
      if (room.status === "cancelled" && phaseRef.current === "friend_waiting") {
        cleanupAllRealtime();
        setPhase("lobby");
        phaseRef.current = "lobby";
        return;
      }

      // Bootstrap match as soon as both players are present in the room
      if (
        room.guestId &&
        roomBootstrappedRef.current !== room.id &&
        (room.status === "ready" || room.status === "playing")
      ) {
        roomBootstrappedRef.current = room.id;
        finalizedMatchRef.current = false;
        clearSearchTimers();
        cleanupQueueOnly();

        const oppInfo =
          role === "host"
            ? {
                nickname: room.guestName || "Lawan",
                instansi: getInstansi(room.guestInstansi),
                elo: room.guestElo || 1200,
              }
            : {
                nickname: room.hostName || "Lawan",
                instansi: getInstansi(room.hostInstansi),
                elo: room.hostElo || 1200,
              };

        const qList = generateDuelQuestions(
          room.topic,
          room.difficulty,
          MATCH_LENGTH,
          room.seed
        );
        const mode: MatchMode = room.mode === "ranked" ? "online" : "friend";

        setIsRankedMatch(room.isRanked);
        isRankedRef.current = room.isRanked;
        setMatchMode(mode);
        matchModeRef.current = mode;
        setMatchDifficulty(room.difficulty);
        matchDiffRef.current = room.difficulty;
        setMatchTopic(room.topic);
        matchTopicRef.current = room.topic;
        setOpponent(oppInfo);
        opponentRef.current = oppInfo;
        setQuestions(qList);
        questionsRef.current = qList;
        setOppPlan([]);
        oppPlanRef.current = [];
        setRecords([]);
        recordsRef.current = [];
        setLastMatchSummary(null);
        setOpponentForfeited(false);
        setRematchState("idle");
        setPlayerBubble(null);
        setOppBubble(null);
        myReactionSeqRef.current = 0;
        lastOppReactionSeqRef.current = 0;
        liveOppAnswersRef.current = {};
        matchStreakRef.current = 0;
        setActiveTab("main");
        setPhase("matching");
        phaseRef.current = "matching";
        if (prefsRef.current.soundEnabled) playMatchFoundSound();

        const delay = prefsRef.current.fewerAnimations ? 450 : 1650;
        matchingTimeoutRef.current = window.setTimeout(() => {
          if (phaseRef.current !== "matching") return;
          setPhase("playing");
          phaseRef.current = "playing";
          beginQuestionRef.current?.(0, room.difficulty, []);
        }, delay);
      }

      // Sync opponent's submitted answers
      const oppAnswers = role === "host" ? room.guestAnswers : room.hostAnswers;
      liveOppAnswersRef.current = oppAnswers;

      if (phaseRef.current === "playing" && roundStageRef.current === "active") {
        const oppAns = oppAnswers[String(currentIdxRef.current)];
        if (oppAns && !oppPickRef.current) {
          const resolvedOpp: OppPickState = {
            chosenKey: oppAns.key ?? "",
            isCorrect: oppAns.isCorrect,
            timeMs: oppAns.timeMs,
          };
          setOppPick(resolvedOpp);
          oppPickRef.current = resolvedOpp;

          if (playerPickRef.current) {
            triggerRevealRound(playerPickRef.current, resolvedOpp);
          } else if (prefsRef.current.soundEnabled) {
            playOpponentDoneSound();
          }
        }
      }

      // Sync real-time opponent quick reactions
      const oppReaction = role === "host" ? room.guestReaction : room.hostReaction;
      if (
        oppReaction &&
        oppReaction.seq > lastOppReactionSeqRef.current &&
        oppReaction.text.trim().length > 0
      ) {
        lastOppReactionSeqRef.current = oppReaction.seq;
        if (phaseRef.current === "playing") {
          triggerBubble("opp", oppReaction.text);
          if (prefsRef.current.soundEnabled && !prefsRef.current.muteReactions) {
            playReactionSound();
          }
        }
      }

      // Detect opponent forfeit during active match
      if (
        room.status === "forfeited" &&
        !finalizedMatchRef.current &&
        (phaseRef.current === "playing" || phaseRef.current === "matching")
      ) {
        const myId = authUserRef.current?.uid ?? stateRef.current.guestId;
        if (room.forfeitedBy && room.forfeitedBy !== myId) {
          finalizeMatch(recordsRef.current, false, true);
        }
      }

      // Live rematch handshake on summary screen
      if (room.status === "finished" || room.status === "forfeited") {
        if (room.rematchRoomId && room.rematchRoomId !== room.id) {
          setRematchState("starting");
          enterLiveRoomRef.current?.(room.rematchRoomId, role);
          return;
        }
        const myReady = role === "host" ? room.hostRematch : room.guestRematch;
        const oppReady = role === "host" ? room.guestRematch : room.hostRematch;
        if (myReady && !oppReady) {
          setRematchState("requested");
        } else if (!myReady && oppReady) {
          setRematchPromptText(null);
          setRematchState("opponent_requested");
        } else {
          setRematchPromptText(null);
          setRematchState("idle");
        }
      }
    },
    [cleanupAllRealtime, cleanupQueueOnly, clearSearchTimers, finalizeMatch, triggerBubble, triggerRevealRound]
  );

  // Attach to a live Firestore DuelRoom
  const enterLiveRoom = useCallback(
    (roomId: string, role: RoomRole) => {
      clearRoundTimers();
      clearSearchTimers();
      cleanupQueueOnly();
      if (roomUnsubRef.current) {
        roomUnsubRef.current();
        roomUnsubRef.current = null;
      }

      activeRoomIdRef.current = roomId;
      activeRoomRoleRef.current = role;
      roomBootstrappedRef.current = null;
      finalizedMatchRef.current = false;
      liveOppAnswersRef.current = {};

      roomUnsubRef.current = subscribeDuelRoom(roomId, handleRoomSnapshot);
    },
    [cleanupQueueOnly, clearRoundTimers, clearSearchTimers, handleRoomSnapshot]
  );

  useEffect(() => {
    enterLiveRoomRef.current = enterLiveRoom;
  }, [enterLiveRoom]);

  // Launch Elo-matched opponent from active 16–97 Ghost Player pool (or wake an offline ghost at 6–8s)
  const launchBotFallbackMatch = useCallback(
    (
      diff: DuelDifficulty,
      top: DuelTopicFilter,
      overrideOwnInstansi?: boolean,
      maxEloDiff?: number
    ) => {
      cleanupAllRealtime();
      finalizedMatchRef.current = false;

      const cur = stateRef.current;
      const isOwn =
        overrideOwnInstansi !== undefined ? overrideOwnInstansi : challengeOwnInstansiRef.current;
      const targetCode = isOwn ? cur.instansiCode : null;
      const mergedGhostStats = getMergedGhostStatsMap(ghostCloudStatsRef.current);
      const rival = pickActiveGhostOpponent({
        playerInstansiCode: cur.instansiCode,
        playerElo: cur.elo,
        targetInstansiCode: targetCode,
        liveGhostStats: mergedGhostStats,
        maxEloDiff,
      });
      // Immediately reflect any woken offline ghost in the active online counter
      setOnlineTickMs(Date.now());
      const qList = generateDuelQuestions(top, diff, MATCH_LENGTH);
      const emptyPlan: PlannedOpponentAnswer[] = [];
      ghostProfileRef.current = createGhostMatchProfile({
        ghostId: rival.ghostId,
        elo: rival.elo,
      });
      ghostReactionCountRef.current = 0;
      ghostLastReactionRoundRef.current = -1;

      const oppSnapshot = {
        ghostId: rival.ghostId,
        gamesPlayed: rival.gamesPlayed,
        nickname: rival.nickname,
        instansi: rival.instansi,
        elo: rival.elo,
      };

      setIsRankedMatch(true);
      isRankedRef.current = true;
      setMatchMode("bot");
      matchModeRef.current = "bot";
      setMatchDifficulty(diff);
      matchDiffRef.current = diff;
      setMatchTopic(top);
      matchTopicRef.current = top;
      setOpponent(oppSnapshot);
      opponentRef.current = oppSnapshot;
      setQuestions(qList);
      questionsRef.current = qList;
      setOppPlan(emptyPlan);
      oppPlanRef.current = emptyPlan;
      setRecords([]);
      recordsRef.current = [];
      setLastMatchSummary(null);
      setOpponentForfeited(false);
      setRematchState("idle");
      rematchStateRef.current = "idle";
      setRematchPromptText(null);
      setPlayerBubble(null);
      setOppBubble(null);
      matchStreakRef.current = 0;
      setActiveTab("main");
      setPhase("matching");
      phaseRef.current = "matching";
      if (prefsRef.current.soundEnabled) playMatchFoundSound();

      const delay = prefsRef.current.fewerAnimations ? 400 : 1450;
      matchingTimeoutRef.current = window.setTimeout(() => {
        if (phaseRef.current !== "matching") return;
        setPhase("playing");
        phaseRef.current = "playing";
        beginQuestionRef.current?.(0, diff, emptyPlan);
      }, delay);
    },
    [cleanupAllRealtime]
  );

  // Start Staged Online Ranked Matchmaking (with progressive 3–8s probabilistic active-ghost fallback)
  const startRankedMatch = useCallback(
    (
      overrideDiff?: DuelDifficulty,
      overrideTopic?: DuelTopicFilter,
      overrideOwnInstansi?: boolean
    ) => {
      warmUpAudio();
      const diff = overrideDiff ?? difficulty;
      const top = overrideTopic ?? topic;
      const isOwn =
        overrideOwnInstansi !== undefined ? overrideOwnInstansi : challengeOwnInstansiRef.current;
      const cur = stateRef.current;
      const targetCode = isOwn ? cur.instansiCode : null;
      cleanupAllRealtime();
      finalizedMatchRef.current = false;

      setIsRankedMatch(true);
      isRankedRef.current = true;
      setMatchMode("online");
      matchModeRef.current = "online";
      setMatchDifficulty(diff);
      matchDiffRef.current = diff;
      setMatchTopic(top);
      matchTopicRef.current = top;
      setSearchStage(1);
      setOpponent(null);
      opponentRef.current = null;
      setLastMatchSummary(null);
      setOpponentForfeited(false);
      setRematchState("idle");
      setActiveTab("main");
      setPhase("searching");
      phaseRef.current = "searching";

      const me = {
        playerId: authUserRef.current?.uid ?? cur.guestId,
        nickname: cur.nickname,
        instansiCode: cur.instansiCode,
        elo: cur.elo,
      };

      const ghostPlan = planMatchmakingGhostFallback({
        playerInstansiCode: cur.instansiCode,
        playerElo: cur.elo,
        targetInstansiCode: targetCode,
        liveGhostStats: getMergedGhostStatsMap(ghostCloudStatsRef.current),
      });
      const { fallbackDelayMs, stage2DelayMs, maxEloDiff } = ghostPlan;

      void startRankedQueueSearch({
        player: me,
        difficulty: diff,
        topic: top,
        targetInstansiCode: targetCode,
      })
        .then((res) => {
          if (phaseRef.current !== "searching") {
            if (!res.matched && res.ticketId) void cancelQueueTicket(res.ticketId);
            return;
          }

          if (res.matched) {
            enterLiveRoom(res.roomId, res.role);
            return;
          }

          // Mode duel internal (instansi sendiri): scan ulang Elo melebar lalu fallback ghost aktif / wake offline 6–8s
          if (targetCode) {
            if (stage2DelayMs !== null) {
              searchStage2Ref.current = window.setTimeout(() => {
                if (phaseRef.current !== "searching") return;
                setSearchStage(2);
                void rescanRankedQueueWide({
                  player: me,
                  difficulty: diff,
                  topic: top,
                  targetInstansiCode: targetCode,
                }).then((found) => {
                  if (found && phaseRef.current === "searching") {
                    enterLiveRoom(found.roomId, found.role);
                  }
                });
              }, stage2DelayMs);
            }

            searchFallbackRef.current = window.setTimeout(() => {
              if (phaseRef.current !== "searching") return;
              launchBotFallbackMatch(diff, top, true, maxEloDiff);
            }, fallbackDelayMs);
            return;
          }

          // Wait in queue & listen for another player claiming our ticket
          activeTicketIdRef.current = res.ticketId;
          queueUnsubRef.current = subscribeQueueTicket(res.ticketId, (roomId) => {
            if (phaseRef.current !== "searching") return;
            activeTicketIdRef.current = null; // Already matched — do not cancel
            enterLiveRoom(roomId, "host");
          });

          // Stage 2: Widen Elo tolerance and re-scan human queue before ghost fallback / wake-up
          if (stage2DelayMs !== null) {
            searchStage2Ref.current = window.setTimeout(() => {
              if (phaseRef.current !== "searching") return;
              setSearchStage(2);
              const tid = activeTicketIdRef.current;
              if (!tid) return;
              void rescanRankedQueueWide({
                player: me,
                difficulty: diff,
                topic: top,
                myTicketId: tid,
              }).then((found) => {
                if (found && phaseRef.current === "searching") {
                  activeTicketIdRef.current = null;
                  enterLiveRoom(found.roomId, found.role);
                }
              });
            }, stage2DelayMs);
          }

          // Stage 3: Match Elo-fitting active ghost (3–8s) or wake an offline ghost at 6–8s
          searchFallbackRef.current = window.setTimeout(() => {
            if (phaseRef.current !== "searching") return;
            launchBotFallbackMatch(diff, top, false, maxEloDiff);
          }, fallbackDelayMs);
        })
        .catch(() => {
          // Graceful offline degradation to ghost match
          searchFallbackRef.current = window.setTimeout(() => {
            if (phaseRef.current !== "searching") return;
            launchBotFallbackMatch(diff, top, isOwn, maxEloDiff);
          }, 1500);
        });
    },
    [cleanupAllRealtime, difficulty, enterLiveRoom, launchBotFallbackMatch, topic]
  );

  // Cancel Ranked Search cleanly
  const handleCancelSearch = useCallback(() => {
    cleanupAllRealtime();
    setPhase("lobby");
    phaseRef.current = "lobby";
    setActiveTab("main");
  }, [cleanupAllRealtime]);

  // Create Live Friend Room (Host)
  const handleCreateFriendRoom = useCallback(async () => {
    warmUpAudio();
    setFriendBusy(true);
    setFriendError(null);
    cleanupAllRealtime();
    finalizedMatchRef.current = false;

    const cur = stateRef.current;
    try {
      const { roomId, roomCode } = await createLiveFriendRoom({
        host: {
          playerId: authUserRef.current?.uid ?? cur.guestId,
          nickname: cur.nickname,
          instansiCode: cur.instansiCode,
          elo: cur.elo,
        },
        difficulty,
        topic,
      });

      setShowFriendModal(false);
      setPendingRoomCode(null);
      try {
        window.sessionStorage.removeItem(PENDING_ROOM_SESSION_KEY);
      } catch {
        // Ignore
      }
      setIsRankedMatch(false);
      isRankedRef.current = false;
      setMatchMode("friend");
      matchModeRef.current = "friend";
      setMatchDifficulty(difficulty);
      matchDiffRef.current = difficulty;
      setMatchTopic(topic);
      matchTopicRef.current = topic;
      setActiveRoomCode(roomCode);
      setActiveTab("main");
      setPhase("friend_waiting");
      phaseRef.current = "friend_waiting";

      activeRoomIdRef.current = roomId;
      activeRoomRoleRef.current = "host";
      roomBootstrappedRef.current = null;
      roomUnsubRef.current = subscribeDuelRoom(roomId, handleRoomSnapshot);
    } catch {
      setFriendError("Gagal membuat ruang live. Periksa koneksi lalu coba lagi.");
    } finally {
      setFriendBusy(false);
    }
  }, [cleanupAllRealtime, difficulty, handleRoomSnapshot, topic]);

  // Join Live Friend Room (Guest)
  const handleJoinFriendRoom = useCallback(
    async (rawCodeOrUrl: string) => {
      setFriendBusy(true);
      setFriendError(null);

      const cur = stateRef.current;
      try {
        const res = await joinLiveFriendRoom({
          rawCodeOrUrl,
          guest: {
            playerId: authUserRef.current?.uid ?? cur.guestId,
            nickname: cur.nickname,
            instansiCode: cur.instansiCode,
            elo: cur.elo,
          },
        });

        if (!res.ok) {
          setFriendError(res.message);
          return;
        }

        // Clean ?ruang= from URL cleanly without page reload
        if (window.location.search.includes("ruang=")) {
          window.history.replaceState({}, "", window.location.pathname);
        }
        try {
          window.sessionStorage.removeItem(PENDING_ROOM_SESSION_KEY);
        } catch {
          // Ignore
        }

        setShowFriendModal(false);
        setPendingRoomCode(null);
        setFriendCodeInput("");
        setActiveRoomCode(res.roomCode);
        enterLiveRoom(res.roomId, "guest");
      } catch {
        setFriendError("Gagal terhubung ke ruang. Coba lagi beberapa saat.");
      } finally {
        setFriendBusy(false);
      }
    },
    [enterLiveRoom]
  );

  // Cancel Waiting Friend Room
  const handleCancelFriendRoom = useCallback(() => {
    const rid = activeRoomIdRef.current;
    cleanupAllRealtime();
    if (rid) {
      void cancelLiveFriendRoom(rid);
    }
    setPhase("lobby");
    phaseRef.current = "lobby";
    setActiveTab("main");
  }, [cleanupAllRealtime]);

  // Start Rematch (Live handshake for human opponent, instant for bot)
  const handleRematch = useCallback(() => {
    if (!opponent) return;

    if (activeRoomIdRef.current && activeRoomRoleRef.current) {
      if (rematchState === "requested" || rematchState === "starting") return;
      setRematchState("requested");
      void requestLiveRematch({
        roomId: activeRoomIdRef.current,
        role: activeRoomRoleRef.current,
      })
        .then(({ nextRoomId }) => {
          if (nextRoomId && activeRoomRoleRef.current) {
            setRematchState("starting");
            enterLiveRoom(nextRoomId, activeRoomRoleRef.current);
          }
        })
        .catch(() => {
          setRematchState("idle");
        });
      return;
    }

    // Organic unranked rematch against the same ghost rival
    if (rematchState === "requested" || rematchState === "starting") return;

    const launchGhostRematchNow = () => {
      clearRoundTimers();
      clearSearchTimers();
      finalizedMatchRef.current = false;

      const qList = generateDuelQuestions(matchTopic, matchDifficulty, MATCH_LENGTH);
      const emptyPlan: PlannedOpponentAnswer[] = [];
      ghostProfileRef.current = createGhostMatchProfile({
        ghostId: opponent.ghostId,
        elo: opponent.elo,
      });
      ghostReactionCountRef.current = 0;
      ghostLastReactionRoundRef.current = -1;

      setIsRankedMatch(false);
      isRankedRef.current = false;
      setMatchMode("bot");
      matchModeRef.current = "bot";
      setQuestions(qList);
      questionsRef.current = qList;
      setOppPlan(emptyPlan);
      oppPlanRef.current = emptyPlan;
      setRecords([]);
      recordsRef.current = [];
      setLastMatchSummary(null);
      setOpponentForfeited(false);
      setRematchState("idle");
      rematchStateRef.current = "idle";
      setRematchPromptText(null);
      setPlayerBubble(null);
      setOppBubble(null);
      matchStreakRef.current = 0;
      setPhase("matching");
      phaseRef.current = "matching";
      if (prefsRef.current.soundEnabled) playMatchFoundSound();

      const delay = state.prefs.fewerAnimations ? 350 : 950;
      matchingTimeoutRef.current = window.setTimeout(() => {
        if (phaseRef.current !== "matching") return;
        setPhase("playing");
        phaseRef.current = "playing";
        beginQuestionRef.current?.(0, matchDifficulty, emptyPlan);
      }, delay);
    };

    if (rematchState === "opponent_requested") {
      setRematchState("starting");
      rematchStateRef.current = "starting";
      launchGhostRematchNow();
      return;
    }

    // Player initiated rematch first -> natural human-like accept delay (0.9s–2.2s)
    if (ghostRematchTimeoutRef.current) {
      window.clearTimeout(ghostRematchTimeoutRef.current);
      ghostRematchTimeoutRef.current = null;
    }
    setRematchState("requested");
    rematchStateRef.current = "requested";
    const acceptDelayMs = state.prefs.fewerAnimations ? 500 : rollGhostRematchAcceptDelayMs();
    ghostRematchTimeoutRef.current = window.setTimeout(() => {
      ghostRematchTimeoutRef.current = null;
      if (phaseRef.current !== "summary") return;
      setRematchState("starting");
      rematchStateRef.current = "starting";
      launchGhostRematchNow();
    }, acceptDelayMs);
  }, [
    clearRoundTimers,
    clearSearchTimers,
    enterLiveRoom,
    matchDifficulty,
    matchTopic,
    opponent,
    rematchState,
    state.prefs.fewerAnimations,
  ]);

  const handleConfirmForfeit = () => {
    setShowQuitModal(false);
    if (phase === "searching") {
      handleCancelSearch();
      return;
    }
    if (phase === "friend_waiting") {
      handleCancelFriendRoom();
      return;
    }
    if (activeRoomIdRef.current) {
      void forfeitLiveRoom(
        activeRoomIdRef.current,
        authUserRef.current?.uid ?? stateRef.current.guestId
      );
    }
    if (phase === "playing" && isRankedMatch) {
      finalizeMatch(recordsRef.current, true, false);
    } else {
      cleanupAllRealtime();
      setPhase("lobby");
      phaseRef.current = "lobby";
      setActiveTab("main");
    }
  };

  const handleSaveNickname = () => {
    const clean = nicknameDraft.trim().slice(0, 24) || "Pejuang SKD";
    const nextState: DuelState = { ...stateRef.current, nickname: clean };
    setState(nextState);
    stateRef.current = nextState;
    setNicknameDraft(clean);
    setEditingNickname(false);
    void updatePlayerIdentityFields(nextState, { nickname: clean }).then(() => {
      indivLoadedRef.current = false;
    });
  };

  const playerInstansi = useMemo(() => getInstansi(state.instansiCode), [state.instansiCode]);

  const rankedInstansi = useMemo(() => {
    const periodOffset = rankPeriod === "minggu" ? -6 : rankPeriod === "alltime" ? 8 : 0;
    const periodMult = rankPeriod === "minggu" ? 0.28 : rankPeriod === "alltime" ? 3.2 : 1;

    // Compute prior checkpoint ranking (~6–8m ago) to derive genuine ▲/▼ rank movement
    const prevRanked = [...INSTANSI_LIST]
      .map((item, idx) => {
        const entry = state.instansiRatings[item.code];
        const prevDelta = liveGhostSimSnapshot.prevInstansiDeltas[item.code];
        const baseElo = Math.max(
          1000,
          Math.min(3000, (entry ? entry.elo : item.baseElo) + (prevDelta?.elo ?? 0))
        );
        const elo = baseElo + (rankPeriod === "musim" ? 0 : ((idx % 5) - 2) * 3 + periodOffset);
        return { code: item.code, name: item.name, elo };
      })
      .sort((a, b) => b.elo - a.elo || a.name.localeCompare(b.name));
    const prevRankByCode: Record<string, number> = {};
    prevRanked.forEach((p, idx) => {
      prevRankByCode[p.code] = idx + 1;
    });

    return [...INSTANSI_LIST]
      .map((item, idx) => {
        const entry = state.instansiRatings[item.code];
        const liveDelta = liveGhostSimSnapshot.instansiDeltas[item.code];
        const baseElo = Math.max(
          1000,
          Math.min(3000, (entry ? entry.elo : item.baseElo) + (liveDelta?.elo ?? 0))
        );
        const elo = baseElo + (rankPeriod === "musim" ? 0 : ((idx % 5) - 2) * 3 + periodOffset);
        const totalMatches = (entry?.matches ?? 300) + (liveDelta?.matches ?? 0);
        const matches = Math.max(1, Math.round(totalMatches * periodMult));
        const totalCorrect = (entry?.correctAnswers ?? 0) + (liveDelta?.correctAnswers ?? 0);
        const totalQuestions = (entry?.totalQuestions ?? 0) + (liveDelta?.totalQuestions ?? 0);
        const acc =
          totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 60;
        return { ...item, elo, matches, acc };
      })
      .sort((a, b) => b.elo - a.elo || a.name.localeCompare(b.name))
      .map((item, idx) => {
        const rank = idx + 1;
        const prevRank = prevRankByCode[item.code] ?? rank;
        return { ...item, rank, rankDelta: prevRank - rank };
      });
  }, [state.instansiRatings, rankPeriod, liveGhostSimSnapshot]);

  const playerInstansiRank = useMemo(
    () => rankedInstansi.find((r) => r.code === state.instansiCode) ?? rankedInstansi[0],
    [rankedInstansi, state.instansiCode]
  );

  const activePlayerId = authUser?.uid ?? state.guestId;

  const rankedIndividuals = useMemo(() => {
    const byId = new Map<string, IndividualRankEntry>();
    const mergedGhosts = getMergedGhostStatsMap(
      ghostCloudStats,
      liveGhostEpoch * LIVE_GHOST_DUEL_INTERVAL_MS
    );
    for (const g of Object.values(mergedGhosts)) {
      byId.set(g.playerId, g);
    }
    for (const c of Object.values(indivCloudEntries)) {
      byId.set(c.playerId, c);
    }
    // Always reflect the signed-in player's latest profile & stats
    byId.set(activePlayerId, {
      playerId: activePlayerId,
      nickname: state.nickname,
      instansiCode: state.instansiCode,
      elo: state.elo,
      gamesPlayed: state.gamesPlayed,
      wins: state.wins,
      correctAnswers: state.totalCorrect,
      totalQuestions: state.totalQuestions,
      bestStreak: state.bestStreak,
    });

    // Compute prior checkpoint ranking (~6–8m ago) to derive live ▲/▼ rank movement
    const prevScored = Array.from(byId.values())
      .map((entry) => {
        const curGhostDelta = liveGhostSimSnapshot.ghostDeltas[entry.playerId];
        const prevGhostDelta = liveGhostSimSnapshot.prevGhostDeltas[entry.playerId];
        const eloShift = curGhostDelta
          ? (prevGhostDelta?.elo ?? 0) - curGhostDelta.elo
          : 0;
        const winsShift = curGhostDelta
          ? (prevGhostDelta?.wins ?? 0) - curGhostDelta.wins
          : 0;
        const prevElo = Math.max(100, Math.min(4000, entry.elo + eloShift));
        const prevWins = Math.max(0, entry.wins + winsShift);
        const acc =
          entry.totalQuestions > 0
            ? Math.round((entry.correctAnswers / entry.totalQuestions) * 100)
            : 0;
        return {
          playerId: entry.playerId,
          nickname: entry.nickname,
          elo: prevElo,
          wins: prevWins,
          acc,
        };
      })
      .sort(
        (a, b) =>
          b.elo - a.elo ||
          b.wins - a.wins ||
          b.acc - a.acc ||
          a.nickname.localeCompare(b.nickname)
      );
    const prevRankById: Record<string, number> = {};
    prevScored.forEach((p, idx) => {
      prevRankById[p.playerId] = idx + 1;
    });

    return Array.from(byId.values())
      .map((entry) => {
        const instansi = getInstansi(entry.instansiCode);
        const acc =
          entry.totalQuestions > 0
            ? Math.round((entry.correctAnswers / entry.totalQuestions) * 100)
            : 0;
        const winRatePct =
          entry.gamesPlayed > 0
            ? Math.round((entry.wins / entry.gamesPlayed) * 100)
            : 0;
        const tier = getRatingTier(entry.elo);
        return {
          ...entry,
          instansi,
          acc,
          winRatePct,
          tier,
          isSelf: entry.playerId === activePlayerId,
        };
      })
      .sort((a, b) => b.elo - a.elo || b.wins - a.wins || b.acc - a.acc || a.nickname.localeCompare(b.nickname))
      .map((item, idx) => {
        const rank = idx + 1;
        const prevRank = prevRankById[item.playerId] ?? rank;
        return { ...item, rank, rankDelta: prevRank - rank };
      });
  }, [
    ghostCloudStats,
    liveGhostEpoch,
    liveGhostSimSnapshot,
    indivCloudEntries,
    activePlayerId,
    state.nickname,
    state.instansiCode,
    state.elo,
    state.gamesPlayed,
    state.wins,
    state.totalCorrect,
    state.totalQuestions,
    state.bestStreak,
  ]);

  const playerIndivRank = useMemo(
    () => rankedIndividuals.find((r) => r.isSelf) ?? rankedIndividuals[0],
    [rankedIndividuals]
  );

  const selectedPlayerProfile = useMemo(
    () =>
      selectedPlayerProfileId
        ? rankedIndividuals.find((r) => r.playerId === selectedPlayerProfileId) ?? null
        : null,
    [rankedIndividuals, selectedPlayerProfileId]
  );

  const currentRivalRecord = useMemo(() => {
    if (!opponent) return null;
    const key = getRivalKey({
      ghostId: opponent.ghostId,
      nickname: opponent.nickname,
      instansiCode: opponent.instansi.code,
    });
    const direct = state.rivalH2H?.[key];
    if (direct && direct.wins + direct.losses + direct.draws > 0) return direct;
    // Fallback check against nickname+instansi key
    const altKey = getRivalKey({
      nickname: opponent.nickname,
      instansiCode: opponent.instansi.code,
    });
    const alt = state.rivalH2H?.[altKey];
    if (alt && alt.wins + alt.losses + alt.draws > 0) return alt;
    return null;
  }, [opponent, state.rivalH2H]);

  const selectedProfileRivalRecord = useMemo(() => {
    if (!selectedPlayerProfile || selectedPlayerProfile.isSelf) return null;
    const ghostId = isGhostPlayerId(selectedPlayerProfile.playerId)
      ? selectedPlayerProfile.playerId
      : undefined;
    const key = getRivalKey({
      ghostId,
      nickname: selectedPlayerProfile.nickname,
      instansiCode: selectedPlayerProfile.instansiCode,
    });
    const direct = state.rivalH2H?.[key];
    if (direct && direct.wins + direct.losses + direct.draws > 0) return direct;
    return null;
  }, [selectedPlayerProfile, state.rivalH2H]);

  const selectedProfileHistory = useMemo<MatchHistoryItem[] | null>(() => {
    if (!selectedPlayerProfile) return null;
    if (selectedPlayerProfile.isSelf) {
      return state.history;
    }
    if (isGhostPlayerId(selectedPlayerProfile.playerId)) {
      const epochMs = liveGhostEpoch * LIVE_GHOST_DUEL_INTERVAL_MS;
      const seedItems = getGhostSeedHistoryItems(selectedPlayerProfile.playerId, epochMs);
      const liveSimItems = getLiveGhostHistoryItems(selectedPlayerProfile.playerId, epochMs);
      const cloudItems = ghostHistoryCache[selectedPlayerProfile.playerId] ?? [];
      const mergedMap = new Map<string, MatchHistoryItem>();
      for (const item of seedItems) mergedMap.set(item.id, item);
      for (const item of liveSimItems) mergedMap.set(item.id, item);
      for (const item of cloudItems) mergedMap.set(item.id, item);
      return Array.from(mergedMap.values()).sort((a, b) => b.timestamp - a.timestamp);
    }
    return null;
  }, [selectedPlayerProfile, state.history, ghostHistoryCache, liveGhostEpoch]);

  const filteredIndividuals = useMemo(() => {
    const q = indivSearch.trim().toLowerCase();
    return rankedIndividuals.filter((item) => {
      if (indivScope === "instansiku" && item.instansiCode !== state.instansiCode) return false;
      if (!q) return true;
      return (
        item.nickname.toLowerCase().includes(q) ||
        item.instansi.shortName.toLowerCase().includes(q) ||
        item.instansi.name.toLowerCase().includes(q)
      );
    });
  }, [rankedIndividuals, indivSearch, indivScope, state.instansiCode]);

  const previewInstansi = useMemo(() => {
    const pick = INSTANSI_LIST[previewIdx % INSTANSI_LIST.length];
    return pick.code === state.instansiCode
      ? INSTANSI_LIST[(previewIdx + 1) % INSTANSI_LIST.length]
      : pick;
  }, [previewIdx, state.instansiCode]);

  const filteredInstansiModal = useMemo(() => {
    const q = instansiSearch.trim().toLowerCase();
    return INSTANSI_LIST.filter((item) => {
      if (instansiGroupFilter !== "Semua" && item.group !== instansiGroupFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [instansiSearch, instansiGroupFilter]);

  const filteredLeaderboard = useMemo(() => {
    const q = rankSearch.trim().toLowerCase();
    return rankedInstansi.filter((item) => {
      if (rankGroupFilter !== "Semua" && item.group !== rankGroupFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [rankedInstansi, rankSearch, rankGroupFilter]);

  const currentQuestion = questions[currentIdx] ?? null;
  const maxTimeSec = DUEL_TIME_LIMIT_SEC[matchDifficulty];

  // Preload opponent logo immediately so badges never flicker
  useEffect(() => {
    if (!opponent?.instansi?.logo) return;
    const img = new Image();
    img.decoding = "async";
    img.src = `${import.meta.env.BASE_URL}${opponent.instansi.logo}`;
  }, [opponent?.instansi?.logo]);

  // Background idle preload for all 23 instansi logos
  useEffect(() => {
    const id = window.setTimeout(() => {
      INSTANSI_LIST.forEach((inst) => {
        const img = new Image();
        img.decoding = "async";
        img.src = `${import.meta.env.BASE_URL}${inst.logo}`;
      });
    }, 1500);
    return () => window.clearTimeout(id);
  }, []);
  const playerLiveScore = records.filter((r) => r.isCorrect).length;
  const oppLiveScore = records.filter((r) => r.oppCorrect).length;
  const playerLivePoints = records.reduce((sum, r) => sum + r.playerPoints, 0);
  const oppLivePoints = records.reduce((sum, r) => sum + r.oppPoints, 0);

  useEffect(() => {
    return () => {
      if (shareCardUrl) URL.revokeObjectURL(shareCardUrl);
    };
  }, [shareCardUrl]);

  const buildShareResultText = useCallback(() => {
    if (!lastMatchSummary || !opponent) return "";
    const verdict =
      lastMatchSummary.outcome === "win"
        ? "Menang"
        : lastMatchSummary.outcome === "loss"
        ? "Kalah"
        : "Seri";
    const row = records.map((r) => (r.isCorrect ? "🟩" : "🟥")).join("");
    return `Duel TIU (lesinaja.id) — ${verdict}! (${lastMatchSummary.playerPoints} - ${lastMatchSummary.opponentPoints} poin)\n${state.nickname} (${playerInstansi.shortName}) vs ${opponent.nickname} (${opponent.instansi.shortName})\n${row} (${lastMatchSummary.playerScore}/5 benar · ${formatSeconds(lastMatchSummary.playerTimeMs)})\nFormat: ${lastMatchSummary.difficulty === "hots" ? "HOTS 90 dtk" : "Standard 45 dtk"}`;
  }, [lastMatchSummary, opponent, playerInstansi.shortName, records, state.nickname]);

  const handleCloseShareModal = useCallback(() => {
    setShowShareModal(false);
    setShareCardFeedback(null);
  }, []);

  const handleShareResult = useCallback(async () => {
    if (!lastMatchSummary || !opponent) return;
    setShowShareModal(true);
    setShareCardLoading(true);
    setShareCardFeedback(null);
    setShareCardBlob(null);
    setShareCardUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    try {
      const topicLabel =
        DUEL_TOPICS.find((t) => t.id === lastMatchSummary.topic)?.label ??
        lastMatchSummary.topic;
      const blob = await generateDuelResultCardBlob({
        outcome: lastMatchSummary.outcome,
        forfeited: lastMatchSummary.forfeited,
        opponentForfeited,
        difficulty: lastMatchSummary.difficulty,
        topicLabel,
        isRanked: lastMatchSummary.isRanked,
        playerName: state.nickname,
        playerInstansi,
        playerScore: lastMatchSummary.playerScore,
        playerPoints: lastMatchSummary.playerPoints,
        playerTimeMs: lastMatchSummary.playerTimeMs,
        playerEloAfter: state.elo,
        playerTierName: getRatingTier(state.elo).name,
        eloDelta: lastMatchSummary.eloDelta,
        instansiDelta: lastMatchSummary.instansiDelta,
        opponentName: opponent.nickname,
        opponentInstansi: opponent.instansi,
        opponentScore: lastMatchSummary.opponentScore,
        opponentPoints: lastMatchSummary.opponentPoints,
        opponentTimeMs: lastMatchSummary.opponentTimeMs,
        opponentElo: opponent.elo,
        rounds: records.map((r) => ({
          playerCorrect: r.isCorrect,
          oppCorrect: r.oppCorrect,
        })),
        rivalRecord: currentRivalRecord,
      });
      const url = URL.createObjectURL(blob);
      setShareCardBlob(blob);
      setShareCardUrl(url);
    } catch {
      setShareCardFeedback("Gagal membuat kartu gambar. Kamu tetap bisa menyalin ringkasan teks.");
    } finally {
      setShareCardLoading(false);
    }
  }, [
    currentRivalRecord,
    lastMatchSummary,
    opponent,
    opponentForfeited,
    playerInstansi,
    records,
    state.elo,
    state.nickname,
  ]);

  const handleDownloadShareCard = useCallback(() => {
    if (!shareCardUrl) return;
    const a = document.createElement("a");
    a.href = shareCardUrl;
    a.download = `duel-tiu-lesinaja-${Date.now().toString(36)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setShareCardFeedback("Kartu hasil duel disimpan! Siap dibagikan ke WA atau IG Story.");
  }, [shareCardUrl]);

  const handleNativeShareCard = useCallback(async () => {
    if (!shareCardBlob) {
      handleDownloadShareCard();
      return;
    }
    const text = buildShareResultText();
    const file = new File([shareCardBlob], "duel-tiu-lesinaja.png", { type: "image/png" });
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          title: "Hasil Duel TIU · lesinaja.id",
          text,
          files: [file],
        });
        setShareCardFeedback("Berhasil dibagikan!");
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    handleDownloadShareCard();
  }, [buildShareResultText, handleDownloadShareCard, shareCardBlob]);

  const handleCopyShareText = useCallback(async () => {
    const text = buildShareResultText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setShareCardFeedback("Ringkasan teks berhasil disalin!");
      setCopiedMsg("Hasil duel berhasil disalin!");
      window.setTimeout(() => setCopiedMsg(null), 2600);
    } catch {
      setShareCardFeedback("Tidak dapat menyalin otomatis.");
    }
  }, [buildShareResultText]);
  const tierInfo = getRatingTier(state.elo);
  const winRate =
    state.gamesPlayed > 0 ? `${Math.round((state.wins / state.gamesPlayed) * 100)}%` : "—";
  const overallAcc =
    state.totalQuestions > 0
      ? `${Math.round((state.totalCorrect / state.totalQuestions) * 100)}%`
      : "—";
  const darkCards = state.prefs.darkQuestionCards;
  const inMatchFocus =
    phase === "searching" ||
    phase === "friend_waiting" ||
    phase === "matching" ||
    phase === "playing";
  const lastRoundRecord = roundStage === "revealing" ? records[records.length - 1] ?? null : null;
  const selectedTopicLabel = DUEL_TOPICS.find((t) => t.id === topic)?.label ?? topic;
  const isTopicInMain = LOBBY_MAIN_TOPICS.includes(topic);
  const lobbyTopicPills: DuelTopicFilter[] = isTopicInMain
    ? LOBBY_MAIN_TOPICS
    : [...LOBBY_MAIN_TOPICS.slice(0, 3), topic];

  const instansiDetailObj = selectedInstansiDetail
    ? rankedInstansi.find((i) => i.code === selectedInstansiDetail) ?? null
    : null;

  const filteredOnboardingInstansi = useMemo(() => {
    const q = onboardingSearch.trim().toLowerCase();
    return INSTANSI_LIST.filter((item) => {
      if (onboardingGroup !== "Semua" && item.group !== onboardingGroup) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [onboardingSearch, onboardingGroup]);

  const handleCompleteOnboarding = (e?: React.FormEvent) => {
    e?.preventDefault();
    const finalName = onboardingName.trim().slice(0, 24) || generateRandomUsername();
    const nextState: DuelState = {
      ...stateRef.current,
      hasOnboarded: true,
      nickname: finalName,
      instansiCode: onboardingInstansi,
    };
    setState(nextState);
    stateRef.current = nextState;
    setNicknameDraft(finalName);
    if (authUserRef.current?.uid) {
      try {
        window.localStorage.setItem(LAST_ACCOUNT_UID_KEY, authUserRef.current.uid);
      } catch {
        // Ignore storage errors
      }
    }
    void syncPlayerProfileToCloud(nextState, nextState.history).then(() => {
      indivLoadedRef.current = false;
    });
    if (pendingRoomCode) {
      setShowFriendModal(true);
    }
  };

  // Initial loading gate (auth state + cloud profile hydration)
  if (!hydrated || !authReady || (authUser && profileLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 text-[#fffdf8]">
        <div className="flex flex-col items-center text-center animate-fade-up">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#d6ff43] text-[#09112b] shadow-lg">
            <Swords className="h-7 w-7" />
          </span>
          <div className="mt-5 flex items-center gap-2.5 text-sm font-bold text-[#dce5ff]">
            <Loader2 className="h-4 w-4 animate-spin text-[#d6ff43]" />
            <span>
              {authUser && profileLoading
                ? "Menyinkronkan profil & rating..."
                : "Memuat Duel TIU..."}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Mandatory Google Login Gate before onboarding & lobby
  if (!authUser) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 text-[#fffdf8]">
        <div className="w-full max-w-sm rounded-3xl border border-[#243980] bg-[#101b42]/95 p-7 sm:p-8 shadow-[0_28px_70px_rgba(4,9,26,0.68)] animate-fade-up">
          <div className="flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#d6ff43] text-[#09112b] shadow-md">
              <Swords className="h-7 w-7" />
            </span>
            <h1 className="mt-4 text-2xl font-black tracking-tight text-[#fffdf8]">
              Duel TIU
            </h1>
            <p className="mt-1 text-xs font-light tracking-wide text-[#dce5ff]/70">
              dari lesinaja.id
            </p>
          </div>

          {pendingRoomCode && (
            <p className="mt-4 text-center text-xs font-semibold text-[#dce5ff]/85">
              Ruang <span className="text-[#d6ff43] font-bold">{pendingRoomCode}</span> siap bergabung
            </p>
          )}

          {authError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-xl border border-[#e43d2f]/60 bg-[#e43d2f]/15 px-3.5 py-2.5 text-xs leading-relaxed text-[#ffb4ad]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff8b80]" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={() => {
              void handleGoogleSignIn();
            }}
            className="btn-3d-lime mt-7 flex h-13 w-full items-center justify-center gap-3 rounded-2xl bg-[#d6ff43] px-5 text-base font-extrabold text-[#09112b] whitespace-nowrap transition-opacity disabled:opacity-65 cursor-pointer"
          >
            {authBusy ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Menghubungkan...</span>
              </>
            ) : (
              <>
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#09112b"
                    d="M21.8 12.23c0-.72-.06-1.41-.18-2.08H12v3.94h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.51Z"
                  />
                  <path
                    fill="#09112b"
                    d="M12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.91.61-2.08.98-3.47.98-2.67 0-4.93-1.8-5.74-4.22H2.85v2.64A10.22 10.22 0 0 0 12 22Z"
                  />
                  <path
                    fill="#09112b"
                    d="M6.26 13.73A6.14 6.14 0 0 1 5.94 12c0-.6.11-1.18.32-1.73V7.63H2.85A10.22 10.22 0 0 0 1.78 12c0 1.65.4 3.21 1.07 4.37l3.41-2.64Z"
                  />
                  <path
                    fill="#09112b"
                    d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.99 14.76 2 12 2a10.22 10.22 0 0 0-9.15 5.63l3.41 2.64c.81-2.42 3.07-4.22 5.74-4.22Z"
                  />
                </svg>
                <span>Masuk dengan Google</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  if (!state.hasOnboarded) {
    const chosenInst = getInstansi(onboardingInstansi);
    return (
      <div className="min-h-screen flex items-center justify-center p-4 text-[#fffdf8]">
        <form
          onSubmit={handleCompleteOnboarding}
          className="w-full max-w-xl rounded-3xl border border-[#243980] bg-[#101b42]/95 p-6 sm:p-8 shadow-[0_28px_70px_rgba(4,9,26,0.65)] animate-fade-up"
        >
          {/* Connected Google account row */}
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#243980]/60 text-xs">
            <div className="flex min-w-0 items-center gap-2 text-[#dce5ff]/80">
              <LogIn className="h-3.5 w-3.5 shrink-0 text-[#d6ff43]" />
              <span className="truncate">{authUser.email ?? authUser.displayName ?? "Akun Google"}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                void handleSignOut();
              }}
              className="shrink-0 font-bold text-[#dce5ff]/75 hover:text-[#ff8b80] transition-colors cursor-pointer"
            >
              Ganti akun
            </button>
          </div>

          {/* Brand Header */}
          <div className="mt-5 flex flex-col items-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d6ff43] text-[#09112b] shadow-md">
              <Swords className="h-6 w-6" />
            </span>
            <h1 className="mt-4 text-2xl font-black tracking-tight text-[#fffdf8] sm:text-3xl">
              Lengkapi Profil Duel
            </h1>
            <p className="mt-1.5 max-w-md text-xs text-[#dce5ff]/75 sm:text-sm">
              Atur username untuk papan peringkat individu dan pilih Kementerian/Lembaga yang ingin kamu bela.
            </p>
          </div>

          {/* Preview Selected Profile */}
          <div className="mt-6 flex items-center gap-3.5 rounded-2xl border border-[#243980] bg-[#0b1536] p-3.5">
            <InstansiBadge instansi={chosenInst} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-[#fffdf8]">
                {onboardingName.trim() || "Username acak"}
              </p>
              <p className="truncate text-xs text-[#d6ff43] font-semibold">
                {chosenInst.shortName}
              </p>
              <p className="truncate text-[11px] text-[#dce5ff]/60">{chosenInst.name}</p>
            </div>
          </div>

          {/* Username input + Randomize button */}
          <div className="mt-5">
            <label
              htmlFor="onboarding-username"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#dce5ff]/70"
            >
              Username
            </label>
            <div className="flex gap-2">
              <input
                id="onboarding-username"
                value={onboardingName}
                onChange={(e) => setOnboardingName(e.target.value)}
                maxLength={24}
                placeholder="Masukkan username..."
                className="flex-1 rounded-xl border border-[#243980] bg-[#0b1536] px-4 py-2.5 text-sm font-bold text-[#fffdf8] placeholder:text-[#dce5ff]/40 focus:border-[#d6ff43] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOnboardingName(generateRandomUsername())}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#243980] bg-[#162456] px-3.5 py-2.5 text-xs font-bold text-[#d6ff43] transition-colors hover:border-[#d6ff43] cursor-pointer"
                title="Buat username acak baru"
              >
                <Shuffle className="h-4 w-4" />
                <span>Acak</span>
              </button>
            </div>
          </div>

          {/* Instansi Selector */}
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#dce5ff]/70">
                Pilih Instansi
              </span>
              <span className="text-[11px] font-semibold text-[#dce5ff]/55">
                {INSTANSI_LIST.length} instansi SSCASN
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#dce5ff]/50" />
                <input
                  type="text"
                  value={onboardingSearch}
                  onChange={(e) => setOnboardingSearch(e.target.value)}
                  placeholder="Cari kementerian atau lembaga..."
                  className="w-full rounded-xl border border-[#243980] bg-[#0b1536] py-2 pl-9 pr-3 text-xs text-[#fffdf8] placeholder:text-[#dce5ff]/40 focus:border-[#d6ff43] focus:outline-none"
                />
              </div>
              <div className="flex gap-1 rounded-xl border border-[#243980] bg-[#0b1536] p-1">
                {(["Semua", "Kementerian", "Lembaga"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setOnboardingGroup(g)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      onboardingGroup === g
                        ? "bg-[#2143d8] text-[#fffdf8]"
                        : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2.5 max-h-56 overflow-y-auto pr-1 space-y-1.5">
              {filteredOnboardingInstansi.map((item) => {
                const active = item.code === onboardingInstansi;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setOnboardingInstansi(item.code)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[#d6ff43] bg-[#162456]"
                        : "border-[#243980]/60 bg-[#0b1536] hover:border-[#2143d8]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <InstansiBadge instansi={item} size="xs" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#fffdf8]">
                          {item.shortName}
                        </p>
                        <p className="truncate text-[11px] text-[#dce5ff]/60">
                          {item.name} · {item.group}
                        </p>
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[#d6ff43]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submit CTA */}
          <button
            type="submit"
            className="btn-3d-lime mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#d6ff43] px-6 text-base font-extrabold text-[#09112b] whitespace-nowrap cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            Lanjut &amp; Mulai Main
          </button>

          <p className="mt-3 text-center text-[11px] text-[#dce5ff]/55">
            Progres, Elo individu, dan riwayat duel otomatis tersinkron ke akun Google di semua perangkat.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div
      className={`text-[#fffdf8] flex flex-col ${
        phase === "playing"
          ? "h-dvh overflow-hidden"
          : inMatchFocus
          ? "min-h-screen"
          : "min-h-screen pb-16 md:pb-0"
      }`}
    >
      {/* === TOP NAVIGATION BAR === */}
      <header className="z-30 shrink-0 bg-transparent">
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 ${
            inMatchFocus ? "h-13" : "h-15"
          }`}
        >
          <div className="flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={() => {
                if (phase === "searching") {
                  handleCancelSearch();
                  return;
                }
                if (phase === "friend_waiting") {
                  handleCancelFriendRoom();
                  return;
                }
                if (phase === "playing") {
                  setShowQuitModal(true);
                  return;
                }
                cleanupAllRealtime();
                setPhase("lobby");
                phaseRef.current = "lobby";
                setActiveTab("main");
              }}
              className="flex items-center gap-2.5 group cursor-pointer"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d6ff43]/40 bg-[#d6ff43]/15 text-[#d6ff43] transition-transform group-hover:scale-105">
                <Swords className="h-4.5 w-4.5" />
              </span>
              <span className="text-sm font-extrabold tracking-tight text-[#fffdf8] sm:text-base">
                Duel TIU
              </span>
            </button>

            {!inMatchFocus && (
              <nav className="hidden items-center gap-1 md:flex" aria-label="Menu utama">
                {(
                  [
                    ["main", "Main", Play],
                    ["peringkat", "Peringkat", Trophy],
                    ["tantangan", "Tantangan", Target],
                    ["statistik", "Kamu", BarChart3],
                  ] as const
                ).map(([tab, label, Icon]) => {
                  const active = activeTab === tab && phase === "lobby";
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        cleanupAllRealtime();
                        setPhase("lobby");
                        phaseRef.current = "lobby";
                        setActiveTab(tab);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#dce5ff]/14 text-[#d6ff43] ring-1 ring-[#dce5ff]/20"
                          : "text-[#dce5ff]/80 hover:bg-[#dce5ff]/8 hover:text-[#fffdf8]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>

          {inMatchFocus ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d6ff43] px-3.5 py-1.5 text-xs font-extrabold text-[#09112b] shadow-sm">
                {matchDifficulty === "hots" ? <Flame className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
                {DUEL_TOPICS.find((t) => t.id === matchTopic)?.shortLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (phase === "searching") {
                    handleCancelSearch();
                  } else if (phase === "friend_waiting") {
                    handleCancelFriendRoom();
                  } else {
                    setShowQuitModal(true);
                  }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#dce5ff]/25 bg-[#0a1438]/60 text-[#dce5ff]/80 hover:border-[#e43d2f] hover:text-[#ff8b80] cursor-pointer"
                title={
                  phase === "searching"
                    ? "Batal cari lawan"
                    : phase === "friend_waiting"
                    ? "Batalkan ruang"
                    : "Keluar pertandingan"
                }
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDisplayModal(true)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#dce5ff]/22 bg-[#0a1438]/55 text-[#dce5ff] transition-colors hover:border-[#d6ff43]/60 hover:text-[#fffdf8] cursor-pointer"
                title="Display & suara"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowInstansiModal(true)}
                className="flex items-center gap-2 rounded-full border border-[#dce5ff]/25 bg-[#0a1438]/65 pl-1.5 pr-1.5 py-1 text-left transition-colors hover:border-[#d6ff43]/60 cursor-pointer"
                title="Ganti instansi, username, atau akun Google"
              >
                <InstansiBadge instansi={playerInstansi} size="xs" />
                <span className="hidden max-w-[110px] truncate text-xs font-bold text-[#fffdf8] sm:inline">
                  {state.nickname}
                </span>
                <span className="rounded-full bg-[#d6ff43] px-2 py-0.5 text-[11px] font-black text-[#09112b] tabular-nums">
                  {state.elo}
                </span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* === MAIN CONTENT === */}
      <main
        className={`mx-auto w-full flex-1 ${
          phase === "playing"
            ? "max-w-3xl flex flex-col justify-between px-4 py-2 sm:px-6 sm:py-3 min-h-0"
            : "max-w-6xl px-4 py-4 sm:px-6 sm:py-6"
        }`}
      >
        {/* ---------------- LOBBY: TAB MAIN (OPEN-CANVAS MATCHING PHOTO 3) ---------------- */}
        {phase === "lobby" && activeTab === "main" && (
          <div className="grid gap-6 lg:grid-cols-[1fr_320px] items-start animate-fade-up">
            {/* Open-Canvas Left Match Setup */}
            <section className="flex flex-col items-center pt-1 sm:pt-3">
              <h1 className="text-center text-xl font-extrabold tracking-tight leading-tight text-[#fffdf8] sm:text-[28px] lg:text-[32px]">
                Instansi mana yang paling siap SKD TIU?
              </h1>

              {/* Open Face-Off (tilted -5deg vs +5deg, dashed divider + vs) */}
              <div className="relative mt-6 grid w-full max-w-[620px] grid-cols-[1fr_auto_1fr] items-start gap-4 sm:gap-8">
                {/* Player */}
                <div className="flex flex-col items-center text-center">
                  <button
                    type="button"
                    onClick={() => setShowInstansiModal(true)}
                    className={`cursor-pointer ${
                      state.prefs.fewerAnimations ? "-rotate-5" : "animate-soft-float-left"
                    }`}
                    title="Ganti instansi"
                  >
                    <InstansiBadge instansi={playerInstansi} size="lg" />
                  </button>
                  <p className="mt-3 text-xs font-semibold text-[#dce5ff]/75">
                    {playerInstansi.shortName} · Kamu
                  </p>
                  <p className="mt-0.5 text-4xl font-black tracking-tight text-[#fffdf8] tabular-nums leading-none">
                    {state.elo}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#d6ff43]">
                    {tierInfo.name}
                    {tierInfo.nextTierName ? ` · ${tierInfo.pointsToNext} poin lagi ke ${tierInfo.nextTierName}` : ""}
                  </p>
                </div>

                {/* Dashed center line + vs circle */}
                <div className="relative flex flex-col items-center justify-center self-stretch py-2">
                  <div className="h-full border-l-2 border-dashed border-[#dce5ff]/25" />
                  <span className="absolute top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-[#dce5ff]/30 bg-[#112054] text-xs font-black text-[#dce5ff]">
                    vs
                  </span>
                </div>

                {/* Opponent mode toggle (Random vs Own Instansi) */}
                <div className="flex flex-col items-center text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setChallengeOwnInstansi((prev) => {
                        const next = !prev;
                        challengeOwnInstansiRef.current = next;
                        return next;
                      });
                    }}
                    className="tilt-right cursor-pointer"
                    title={challengeOwnInstansi ? "Kembali ke lawan acak" : "Lawan instansi sendiri"}
                  >
                    <InstansiBadge
                      instansi={challengeOwnInstansi ? playerInstansi : previewInstansi}
                      size="lg"
                      mystery={!challengeOwnInstansi}
                    />
                  </button>
                  <p className="mt-3 text-xs font-semibold text-[#dce5ff]/70">melawan</p>
                  <p className="mt-0.5 text-xl font-extrabold text-[#fffdf8] sm:text-2xl leading-tight">
                    {challengeOwnInstansi ? playerInstansi.shortName : "Lawan acak"}
                  </p>
                  {challengeOwnInstansi ? (
                    <>
                      <p className="mt-1 text-[11px] font-semibold text-[#d6ff43]/90">
                        Duel internal
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          challengeOwnInstansiRef.current = false;
                          setChallengeOwnInstansi(false);
                        }}
                        className="mt-1.5 inline-flex items-center rounded-full border border-[#dce5ff]/35 bg-[#0a1438]/60 px-3 py-1 text-[11px] font-bold text-[#dce5ff]/90 transition-colors hover:border-[#d6ff43] hover:text-[#d6ff43] cursor-pointer"
                      >
                        Kembali ke lawan acak
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="mt-1 text-xs text-[#dce5ff]/60">dari instansi lain</p>
                      <button
                        type="button"
                        onClick={() => {
                          challengeOwnInstansiRef.current = true;
                          setChallengeOwnInstansi(true);
                        }}
                        className="mt-1.5 inline-flex items-center rounded-full border border-[#d6ff43]/55 bg-[#0a1438]/60 px-3 py-1 text-[11px] font-bold text-[#d6ff43] transition-colors hover:bg-[#d6ff43] hover:text-[#09112b] cursor-pointer"
                      >
                        Lawan instansi sendiri
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Topic Picker (compact 2-row layout on mobile) */}
              <div className="mt-4 sm:mt-7 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {lobbyTopicPills.map((tId) => {
                  const info = DUEL_TOPICS.find((t) => t.id === tId)!;
                  const TopicIcon = TOPIC_ICON_MAP[tId];
                  const active = topic === tId;
                  return (
                    <button
                      key={tId}
                      type="button"
                      onClick={() => setTopic(tId)}
                      className={`inline-flex min-h-[32px] sm:min-h-[40px] items-center gap-1 sm:gap-1.5 rounded-full px-2.5 sm:px-4 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? "bg-[#fffdf8] text-[#09112b] shadow-sm"
                          : "border border-[#dce5ff]/28 bg-[#0a1438]/40 text-[#dce5ff]/90 hover:border-[#d6ff43]/60 hover:text-[#fffdf8]"
                      }`}
                    >
                      <TopicIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                      <span className="sm:hidden">{info.shortLabel}</span>
                      <span className="hidden sm:inline">{info.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowAllTopicsModal(true)}
                  className="inline-flex min-h-[32px] sm:min-h-[40px] items-center gap-1 sm:gap-1.5 rounded-full border-[1.5px] border-[#d6ff43] bg-[#0a1438]/40 px-2.5 sm:px-4 text-[11px] sm:text-xs font-bold text-[#d6ff43] transition-colors hover:bg-[#d6ff43] hover:text-[#09112b] cursor-pointer"
                >
                  <Grid3X3 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  Pilih topik
                </button>
              </div>

              {/* Difficulty Segmented Switch (Standard 40s vs HOTS 90s) */}
              <div className="mt-3.5 grid w-full max-w-[540px] grid-cols-2 overflow-hidden rounded-xl border border-[#dce5ff]/28 bg-[#0a1438]/45 p-0.5">
                <button
                  type="button"
                  onClick={() => setDifficulty("standard")}
                  className={`flex flex-col items-center justify-center rounded-[10px] py-2 px-3 transition-all cursor-pointer ${
                    difficulty === "standard"
                      ? "bg-[#fffdf8] text-[#09112b] shadow-sm"
                      : "text-[#dce5ff]/85 hover:text-[#fffdf8]"
                  }`}
                >
                  <span className="text-sm font-extrabold">Standard</span>
                  <span className="text-[10px] font-medium opacity-75">Reguler · Maks 45 dtk</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDifficulty("hots")}
                  className={`flex flex-col items-center justify-center rounded-[10px] py-2 px-3 transition-all cursor-pointer ${
                    difficulty === "hots"
                      ? "bg-[#fffdf8] text-[#09112b] shadow-sm"
                      : "text-[#dce5ff]/85 hover:text-[#fffdf8]"
                  }`}
                >
                  <span className="text-sm font-extrabold flex items-center gap-1.5">
                    HOTS
                    <span className="rounded-full bg-[#d6ff43] px-1.5 py-0.5 text-[10px] font-black text-[#09112b]">
                      +50%
                    </span>
                  </span>
                  <span className="text-[10px] font-medium opacity-75">Analitis · Maks 90 dtk</span>
                </button>
              </div>

              {/* Primary CTAs */}
              <div className="mt-4 flex w-full max-w-[540px] flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => startRankedMatch()}
                  className="btn-3d-lime flex h-15 flex-[1.65] items-center justify-center gap-2 rounded-2xl bg-[#d6ff43] px-6 text-lg font-extrabold text-[#09112b] cursor-pointer"
                >
                  {challengeOwnInstansi ? "Lawan Instansi Sendiri" : "Lawan Acak"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowFriendModal(true)}
                  className="flex h-15 flex-[1.1] items-center justify-center gap-2 rounded-2xl border-2 border-[#fffdf8]/85 bg-transparent px-5 text-base font-bold text-[#fffdf8] transition-colors hover:bg-[#fffdf8]/10 cursor-pointer"
                >
                  Lawan Teman
                </button>
              </div>

              {/* Compact live online player count (active real + ghost players) */}
              <div className="mt-4 flex items-center justify-center gap-1.5 text-xs font-bold tabular-nums">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isOnline ? "bg-[#5fd38a]" : "bg-[#ff7a6e]"
                  }`}
                />
                <span className={isOnline ? "text-[#5fd38a]" : "text-[#ff7a6e]"}>
                  {isOnline ? `${onlinePlayerCount} online` : "Offline"}
                </span>
              </div>
            </section>

            {/* Right Sidebar Rail (clean light translucent cards matching Photo 3) */}
            <aside className="space-y-3.5">
              {/* Top 5 Peringkat (Instansi / Individu) */}
              <div className="rounded-2xl border border-[#dce5ff]/18 bg-[#0a1438]/55 p-4 backdrop-blur-sm">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="inline-flex rounded-lg border border-[#dce5ff]/20 bg-[#0b1536]/80 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setSidebarRankMode("instansi")}
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                        sidebarRankMode === "instansi"
                          ? "bg-[#d6ff43] text-[#09112b]"
                          : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                      }`}
                    >
                      Instansi
                    </button>
                    <button
                      type="button"
                      onClick={() => setSidebarRankMode("individu")}
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                        sidebarRankMode === "individu"
                          ? "bg-[#d6ff43] text-[#09112b]"
                          : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                      }`}
                    >
                      Individu
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRankMode(sidebarRankMode);
                      setActiveTab("peringkat");
                    }}
                    className="text-xs font-semibold text-[#d6ff43] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Lihat semua
                  </button>
                </div>

                {sidebarRankMode === "instansi" ? (
                  <ul className="mt-2.5 space-y-0.5">
                    {rankedInstansi.slice(0, 5).map((item) => {
                      const isMine = item.code === state.instansiCode;
                      return (
                        <li key={item.code}>
                          <button
                            type="button"
                            onClick={() => setSelectedInstansiDetail(item.code)}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                              isMine ? "bg-[#dce5ff]/12" : "hover:bg-[#dce5ff]/8"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="w-4 text-center font-semibold text-[#dce5ff]/55 tabular-nums">
                                {item.rank}
                              </span>
                              <InstansiBadge instansi={item} size="xs" />
                              <span className="truncate font-semibold text-[#fffdf8]">
                                {item.shortName}
                              </span>
                            </div>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {renderRankTrend(item.rankDelta, true)}
                              <span className="font-bold text-[#d6ff43] tabular-nums">{item.elo}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}

                    {playerInstansiRank.rank > 5 && (
                      <>
                        <li className="border-t border-dashed border-[#dce5ff]/25 my-1.5" />
                        <li>
                          <button
                            type="button"
                            onClick={() => setSelectedInstansiDetail(playerInstansiRank.code)}
                            className="flex w-full items-center justify-between gap-2 rounded-xl bg-[#dce5ff]/12 px-2 py-1.5 text-xs cursor-pointer"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="w-4 text-center font-semibold text-[#d6ff43] tabular-nums">
                                {playerInstansiRank.rank}
                              </span>
                              <InstansiBadge instansi={playerInstansiRank} size="xs" />
                              <span className="truncate font-bold text-[#fffdf8]">
                                {playerInstansiRank.shortName}
                              </span>
                            </div>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {renderRankTrend(playerInstansiRank.rankDelta, true)}
                              <span className="font-bold text-[#d6ff43] tabular-nums">
                                {playerInstansiRank.elo}
                              </span>
                            </span>
                          </button>
                        </li>
                      </>
                    )}
                  </ul>
                ) : (
                  <ul className="mt-2.5 space-y-0.5">
                    {rankedIndividuals.slice(0, 5).map((item) => (
                      <li key={item.playerId}>
                        <button
                          type="button"
                          onClick={() => setSelectedPlayerProfileId(item.playerId)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                            item.isSelf ? "bg-[#dce5ff]/12 hover:bg-[#dce5ff]/18" : "hover:bg-[#dce5ff]/8"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="w-4 text-center font-semibold text-[#dce5ff]/55 tabular-nums">
                              {item.rank}
                            </span>
                            <InstansiBadge instansi={item.instansi} size="xs" />
                            <span className="truncate font-semibold text-[#fffdf8]">
                              {item.nickname}
                              {item.isSelf && (
                                <span className="ml-1 text-[10px] font-bold text-[#d6ff43]">(Kamu)</span>
                              )}
                            </span>
                          </div>
                          <span className="flex shrink-0 items-center gap-1.5">
                            {renderRankTrend(item.rankDelta, true)}
                            <span className="font-bold text-[#d6ff43] tabular-nums">{item.elo}</span>
                          </span>
                        </button>
                      </li>
                    ))}

                    {playerIndivRank && playerIndivRank.rank > 5 && (
                      <>
                        <li className="border-t border-dashed border-[#dce5ff]/25 my-1.5" />
                        <li>
                          <button
                            type="button"
                            onClick={() => setSelectedPlayerProfileId(playerIndivRank.playerId)}
                            className="flex w-full items-center justify-between gap-2 rounded-xl bg-[#dce5ff]/12 px-2 py-1.5 text-xs transition-colors hover:bg-[#dce5ff]/18 cursor-pointer"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="w-4 text-center font-semibold text-[#d6ff43] tabular-nums">
                                {playerIndivRank.rank}
                              </span>
                              <InstansiBadge instansi={playerIndivRank.instansi} size="xs" />
                              <span className="truncate font-bold text-[#fffdf8]">
                                {playerIndivRank.nickname}
                              </span>
                            </div>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {renderRankTrend(playerIndivRank.rankDelta, true)}
                              <span className="font-bold text-[#d6ff43] tabular-nums">
                                {playerIndivRank.elo}
                              </span>
                            </span>
                          </button>
                        </li>
                      </>
                    )}
                  </ul>
                )}
              </div>

              {/* Today's Challenge */}
              <div className="rounded-2xl border border-[#dce5ff]/18 bg-[#0a1438]/55 p-4 backdrop-blur-sm">
                <h2 className="text-sm font-bold text-[#fffdf8]">Tantangan Hari Ini</h2>
                <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 font-medium text-[#dce5ff]/90">
                    <Trophy className="h-4 w-4 text-[#d6ff43]" />
                    Menang 2x beruntun
                  </span>
                  <span className="font-bold text-[#d6ff43] tabular-nums">
                    {state.daily.winTwoStreakDone ? "2/2" : `${Math.min(2, state.daily.winStreakToday)}/2`}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dce5ff]/15">
                  <div
                    className="h-full rounded-full bg-[#d6ff43] transition-all"
                    style={{
                      width: `${state.daily.winTwoStreakDone ? 100 : Math.min(100, state.daily.winStreakToday * 50)}%`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("tantangan")}
                  className="mt-2.5 text-xs font-semibold text-[#d6ff43] hover:underline cursor-pointer"
                >
                  Lihat semua tantangan
                </button>
              </div>

              {/* Your Stats */}
              <div className="rounded-2xl border border-[#dce5ff]/18 bg-[#0a1438]/55 p-4 backdrop-blur-sm">
                <h2 className="text-sm font-bold text-[#fffdf8]">Statistik Kamu</h2>
                <div className="mt-2.5 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xl font-black text-[#fffdf8] tabular-nums leading-tight">{winRate}</p>
                    <p className="text-[11px] text-[#dce5ff]/60">Win rate</p>
                  </div>
                  <div>
                    <p className="text-xl font-black text-[#d6ff43] tabular-nums leading-tight">{state.currentStreak}</p>
                    <p className="text-[11px] text-[#dce5ff]/60">Win streak</p>
                  </div>
                  <div>
                    <p className="text-xl font-black text-[#fffdf8] tabular-nums leading-tight">{state.gamesPlayed}</p>
                    <p className="text-[11px] text-[#dce5ff]/60">Total duel</p>
                  </div>
                  <div>
                    <p className="text-sm font-black text-[#d6ff43] leading-tight pt-1">{tierInfo.name}</p>
                    <p className="text-[11px] text-[#dce5ff]/60">Tier Elo</p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* ---------------- LOBBY: TAB PERINGKAT ---------------- */}
        {phase === "lobby" && activeTab === "peringkat" && (
          <section className="space-y-5 animate-fade-up">
            <div className="rounded-3xl border border-[#243980] bg-[#101b42]/92 p-6 sm:p-8">
              {/* Primary Mode Switch: Instansi vs Individu */}
              <div className="mb-5 flex w-full sm:w-fit rounded-2xl border border-[#243980] bg-[#0b1536] p-1">
                <button
                  type="button"
                  onClick={() => setRankMode("instansi")}
                  className={`flex-1 sm:flex-none rounded-xl px-5 py-2 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                    rankMode === "instansi"
                      ? "bg-[#d6ff43] text-[#09112b] shadow-sm"
                      : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                  }`}
                >
                  Peringkat Instansi
                </button>
                <button
                  type="button"
                  onClick={() => setRankMode("individu")}
                  className={`flex-1 sm:flex-none rounded-xl px-5 py-2 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                    rankMode === "individu"
                      ? "bg-[#d6ff43] text-[#09112b] shadow-sm"
                      : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                  }`}
                >
                  Peringkat Individu
                </button>
              </div>

              {rankMode === "instansi" ? (
                <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-[#fffdf8] sm:text-3xl">
                    Peringkat Kementerian &amp; Lembaga
                  </h1>
                  <p className="mt-1 text-sm text-[#dce5ff]/75">
                    {INSTANSI_LIST.length} instansi pusat SSCASN ·{" "}
                    {globalSynced
                      ? `Tersinkron cloud (${leaderboardFetchedCount} dimuat) · Klik instansi untuk detail & Head-to-Head.`
                      : "Memuat peringkat global dari cloud..."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={leaderboardLoading}
                    onClick={() => {
                      void handleRefreshLeaderboard();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#243980] bg-[#0b1536] px-3 py-1.5 text-xs font-bold text-[#d6ff43] transition-colors hover:border-[#d6ff43] whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${leaderboardLoading ? "animate-spin" : ""}`} />
                    Segarkan
                  </button>
                  <div className="flex gap-1 rounded-xl border border-[#243980] bg-[#0b1536] p-1">
                    {(
                      [
                        ["musim", "Musim"],
                        ["minggu", "Minggu ini"],
                        ["alltime", "Sepanjang masa"],
                      ] as const
                    ).map(([p, label]) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setRankPeriod(p)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          rankPeriod === p
                            ? "bg-[#d6ff43] text-[#09112b]"
                            : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Top 3 Podium Cards */}
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {rankedInstansi.slice(0, 3).map((item, idx) => {
                  const accent =
                    idx === 0
                      ? "border-[#d6ff43] bg-[#162456]"
                      : "border-[#243980] bg-[#0b1536]";
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setSelectedInstansiDetail(item.code)}
                      className={`flex flex-col items-center rounded-2xl border p-5 text-center transition-transform hover:-translate-y-0.5 cursor-pointer ${accent}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                            idx === 0 ? "bg-[#d6ff43] text-[#09112b]" : "bg-[#243980] text-[#dce5ff]"
                          }`}
                        >
                          #{item.rank}
                        </span>
                        {renderRankTrend(item.rankDelta)}
                      </div>
                      <div className="mt-3">
                        <InstansiBadge instansi={item} size="md" />
                      </div>
                      <p className="mt-3 text-sm font-extrabold text-[#fffdf8]">{item.shortName}</p>
                      <p className="mt-1 text-2xl font-black text-[#d6ff43] tabular-nums">{item.elo}</p>
                      <p className="mt-0.5 text-[11px] text-[#dce5ff]/65 tabular-nums">
                        {item.matches} duel · {item.acc}% benar
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* User's instansi callout */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d6ff43]/40 bg-[#162456]/70 px-4 py-3 text-xs">
                <span className="flex items-center gap-2 font-semibold text-[#fffdf8]">
                  <InstansiBadge instansi={playerInstansiRank} size="xs" />
                  <span>
                    <strong className="text-[#d6ff43]">{playerInstansiRank.shortName}</strong> ada di
                    peringkat <strong>#{playerInstansiRank.rank}</strong> dari {INSTANSI_LIST.length} instansi.
                  </span>
                </span>
                <span className="font-black text-[#d6ff43] tabular-nums">
                  {playerInstansiRank.elo} Elo · {playerInstansiRank.acc}% benar
                </span>
              </div>

              {/* Filters */}
              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#dce5ff]/50" />
                  <input
                    value={rankSearch}
                    onChange={(e) => setRankSearch(e.target.value)}
                    placeholder="Cari kementerian atau lembaga..."
                    className="w-full rounded-xl border border-[#243980] bg-[#0b1536] py-2.5 pl-10 pr-4 text-sm text-[#fffdf8] placeholder:text-[#dce5ff]/45 focus:border-[#d6ff43] focus:outline-none"
                  />
                </div>
                <div className="flex gap-1.5 rounded-xl border border-[#243980] bg-[#0b1536] p-1">
                  {(["Semua", "Kementerian", "Lembaga"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setRankGroupFilter(g)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        rankGroupFilter === g
                          ? "bg-[#2143d8] text-[#fffdf8]"
                          : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Full List */}
              <div className="mt-4 overflow-hidden rounded-2xl border border-[#243980] divide-y divide-[#243980]/60">
                {filteredLeaderboard.map((item) => {
                  const isMine = item.code === state.instansiCode;
                  return (
                    <div
                      key={item.code}
                      onClick={() => setSelectedInstansiDetail(item.code)}
                      className={`flex items-center justify-between gap-3 px-4 py-3 cursor-pointer ${
                        isMine ? "bg-[#162456]" : "bg-[#0b1536]/60 hover:bg-[#101b42]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`w-7 text-center text-sm font-extrabold tabular-nums ${
                            item.rank <= 3 ? "text-[#d6ff43]" : "text-[#dce5ff]/60"
                          }`}
                        >
                          {item.rank}
                        </span>
                        <InstansiBadge instansi={item} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#fffdf8]">
                            {item.shortName}
                            {isMine && (
                              <span className="ml-2 rounded-full bg-[#d6ff43] px-2 py-0.5 text-[10px] font-black text-[#09112b]">
                                Tim Kamu
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-[#dce5ff]/65">
                            {item.matches} duel · {item.acc}% benar · {item.group}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {renderRankTrend(item.rankDelta)}
                        <span className="text-sm font-extrabold text-[#d6ff43] tabular-nums">
                          {item.elo}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {leaderboardHasMore && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    disabled={leaderboardLoading}
                    onClick={() => {
                      void handleLoadMoreLeaderboard();
                    }}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#243980] bg-[#162456] px-5 text-xs font-bold text-[#d6ff43] transition-colors hover:border-[#d6ff43] whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {leaderboardLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                    Muat lebih banyak dari cloud
                  </button>
                </div>
              )}
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h1 className="text-2xl font-extrabold text-[#fffdf8] sm:text-3xl">
                        Peringkat Individu Pejuang SKD
                      </h1>
                      <p className="mt-1 text-sm text-[#dce5ff]/75">
                        {indivSynced
                          ? `Tersinkron cloud · ${rankedIndividuals.length} pejuang aktif.`
                          : "Papan peringkat lokal & simulasi · Main Ranked untuk naik peringkat."}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={indivLoading}
                      onClick={() => {
                        void handleRefreshIndividualLeaderboard();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#243980] bg-[#0b1536] px-3 py-1.5 text-xs font-bold text-[#d6ff43] transition-colors hover:border-[#d6ff43] whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${indivLoading ? "animate-spin" : ""}`} />
                      Segarkan
                    </button>
                  </div>

                  {/* Top 3 Individual Podium Cards */}
                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {rankedIndividuals.slice(0, 3).map((item, idx) => {
                      const accent =
                        idx === 0
                          ? "border-[#d6ff43] bg-[#162456] hover:bg-[#1c2e6b]"
                          : "border-[#243980] bg-[#0b1536] hover:border-[#d6ff43]/60 hover:bg-[#11204f]";
                      return (
                        <button
                          key={item.playerId}
                          type="button"
                          onClick={() => setSelectedPlayerProfileId(item.playerId)}
                          className={`flex flex-col items-center rounded-2xl border p-5 text-center transition-colors cursor-pointer ${accent}`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                                idx === 0 ? "bg-[#d6ff43] text-[#09112b]" : "bg-[#243980] text-[#dce5ff]"
                              }`}
                            >
                              #{item.rank}
                            </span>
                            {renderRankTrend(item.rankDelta)}
                          </div>
                          <div className="mt-3">
                            <InstansiBadge instansi={item.instansi} size="md" />
                          </div>
                          <p className="mt-3 max-w-full truncate text-sm font-extrabold text-[#fffdf8]">
                            {item.nickname}
                            {item.isSelf && (
                              <span className="ml-1.5 rounded-full bg-[#d6ff43] px-1.5 py-0.5 text-[10px] font-black text-[#09112b]">
                                Kamu
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] font-semibold text-[#dce5ff]/70">
                            {item.instansi.shortName} · {item.tier.name}
                          </p>
                          <p className="mt-1 text-2xl font-black text-[#d6ff43] tabular-nums">
                            {item.elo}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#dce5ff]/65 tabular-nums">
                            {item.gamesPlayed} duel · {item.acc}% benar
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Player's own individual rank callout */}
                  {playerIndivRank && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d6ff43]/40 bg-[#162456]/70 px-4 py-3 text-xs">
                      <span className="flex items-center gap-2 font-semibold text-[#fffdf8]">
                        <InstansiBadge instansi={playerIndivRank.instansi} size="xs" />
                        <span>
                          <strong className="text-[#d6ff43]">{playerIndivRank.nickname}</strong> ada di
                          peringkat <strong>#{playerIndivRank.rank}</strong> dari{" "}
                          {rankedIndividuals.length} pejuang ({playerIndivRank.tier.name}).
                        </span>
                      </span>
                      <span className="font-black text-[#d6ff43] tabular-nums">
                        {playerIndivRank.elo} Elo · {playerIndivRank.acc}% benar
                      </span>
                    </div>
                  )}

                  {/* Search & Scope Filter */}
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#dce5ff]/50" />
                      <input
                        value={indivSearch}
                        onChange={(e) => setIndivSearch(e.target.value)}
                        placeholder="Cari username atau instansi..."
                        className="w-full rounded-xl border border-[#243980] bg-[#0b1536] py-2.5 pl-10 pr-4 text-sm text-[#fffdf8] placeholder:text-[#dce5ff]/45 focus:border-[#d6ff43] focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-1.5 rounded-xl border border-[#243980] bg-[#0b1536] p-1">
                      <button
                        type="button"
                        onClick={() => setIndivScope("semua")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          indivScope === "semua"
                            ? "bg-[#2143d8] text-[#fffdf8]"
                            : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                        }`}
                      >
                        Semua Instansi
                      </button>
                      <button
                        type="button"
                        onClick={() => setIndivScope("instansiku")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          indivScope === "instansiku"
                            ? "bg-[#2143d8] text-[#fffdf8]"
                            : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                        }`}
                      >
                        Instansimu ({playerInstansi.shortName})
                      </button>
                    </div>
                  </div>

                  {/* Full Individual List */}
                  <div className="mt-4 overflow-hidden rounded-2xl border border-[#243980] divide-y divide-[#243980]/60">
                    {filteredIndividuals.map((item) => (
                      <button
                        key={item.playerId}
                        type="button"
                        onClick={() => setSelectedPlayerProfileId(item.playerId)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                          item.isSelf
                            ? "bg-[#162456] hover:bg-[#1c2e6b]"
                            : "bg-[#0b1536]/60 hover:bg-[#162456]/75"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`w-7 text-center text-sm font-extrabold tabular-nums ${
                              item.rank <= 3 ? "text-[#d6ff43]" : "text-[#dce5ff]/60"
                            }`}
                          >
                            {item.rank}
                          </span>
                          <InstansiBadge instansi={item.instansi} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#fffdf8]">
                              {item.nickname}
                              {item.isSelf && (
                                <span className="ml-2 rounded-full bg-[#d6ff43] px-2 py-0.5 text-[10px] font-black text-[#09112b]">
                                  Kamu
                                </span>
                              )}
                              <span className="ml-2 rounded-full border border-[#dce5ff]/20 bg-[#101b42] px-2 py-0.5 text-[10px] font-semibold text-[#dce5ff]/80">
                                {item.tier.name}
                              </span>
                            </p>
                            <p className="truncate text-xs text-[#dce5ff]/65 tabular-nums">
                              {item.instansi.shortName} · {item.gamesPlayed} duel · {item.winRatePct}% menang · {item.acc}% benar
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {renderRankTrend(item.rankDelta)}
                          <span className="text-sm font-extrabold text-[#d6ff43] tabular-nums">
                            {item.elo}
                          </span>
                        </div>
                      </button>
                    ))}
                    {filteredIndividuals.length === 0 && (
                      <p className="py-8 text-center text-xs text-[#dce5ff]/60">
                        Tidak ada pejuang yang cocok dengan filter pencarian.
                      </p>
                    )}
                  </div>

                  {indivHasMore && (
                    <div className="mt-4 flex justify-center">
                      <button
                        type="button"
                        disabled={indivLoading}
                        onClick={() => {
                          void handleLoadMoreIndividualLeaderboard();
                        }}
                        className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#243980] bg-[#162456] px-5 text-xs font-bold text-[#d6ff43] transition-colors hover:border-[#d6ff43] whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        {indivLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                        Muat lebih banyak dari cloud
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {/* ---------------- LOBBY: TAB TANTANGAN & PENCAPAIAN ---------------- */}
        {phase === "lobby" && activeTab === "tantangan" && (
          <section className="rounded-3xl border border-[#243980] bg-[#101b42]/92 p-6 sm:p-8 animate-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#fffdf8] sm:text-3xl">
                  Tantangan &amp; Pencapaian
                </h1>
                <p className="mt-1 text-xs text-[#dce5ff]/70">
                  Reset tantangan harian dalam <strong>{getTimeUntilMidnightText()}</strong>.
                </p>
              </div>
              <div className="flex gap-1 rounded-xl border border-[#243980] bg-[#0b1536] p-1">
                {(
                  [
                    ["tantangan", "Tantangan"],
                    ["pencapaian", `Pencapaian (${state.achievements.length}/${ACHIEVEMENTS.length})`],
                  ] as const
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setChallengeSubTab(st)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                      challengeSubTab === st
                        ? "bg-[#d6ff43] text-[#09112b]"
                        : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {challengeSubTab === "tantangan" ? (
              <div className="mt-6 space-y-5">
                <div>
                  <h2 className="mb-3 text-sm font-bold text-[#d6ff43]">Hari Ini</h2>
                  <div className="grid gap-4 md:grid-cols-3">
                    {[
                      {
                        title: "Menang 2x Beruntun",
                        desc: "Raih 2 kemenangan berturut-turut hari ini.",
                        done: state.daily.winTwoStreakDone,
                        progress: `${Math.min(2, state.daily.winStreakToday)}/2`,
                        pct: state.daily.winTwoStreakDone
                          ? 100
                          : Math.min(100, state.daily.winStreakToday * 50),
                      },
                      {
                        title: "Uji Nyali HOTS",
                        desc: "Selesaikan minimal 1 duel format HOTS (90 dtk/soal).",
                        done: state.daily.hotsDone,
                        progress: state.daily.hotsDone ? "1/1" : "0/1",
                        pct: state.daily.hotsDone ? 100 : 0,
                      },
                      {
                        title: "Skor Tajam ≥ 4/5",
                        desc: "Jawab benar minimal 4 dari 5 soal dalam 1 duel.",
                        done: state.daily.fourOfFiveDone,
                        progress: state.daily.fourOfFiveDone ? "Selesai" : "Belum",
                        pct: state.daily.fourOfFiveDone ? 100 : 0,
                      },
                    ].map((ch) => (
                      <div
                        key={ch.title}
                        className={`rounded-2xl border p-5 ${
                          ch.done ? "border-[#d6ff43]/60 bg-[#162456]" : "border-[#243980] bg-[#0b1536]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-[#fffdf8]">{ch.title}</h3>
                          {ch.done ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#d6ff43]" />
                          ) : (
                            <Award className="h-5 w-5 shrink-0 text-[#dce5ff]/40" />
                          )}
                        </div>
                        <p className="mt-2 text-xs text-[#dce5ff]/75">{ch.desc}</p>
                        <div className="mt-4 flex items-center justify-between text-xs font-bold">
                          <span className={ch.done ? "text-[#d6ff43]" : "text-[#dce5ff]/70"}>
                            {ch.done ? "Tercapai" : "Berjalan"}
                          </span>
                          <span className="text-[#d6ff43] tabular-nums">{ch.progress}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#101b42]">
                          <div
                            className="h-full rounded-full bg-[#d6ff43] transition-all"
                            style={{ width: `${ch.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="mb-3 text-sm font-bold text-[#dce5ff]">Minggu Ini</h2>
                  <div className="rounded-2xl border border-[#243980] bg-[#0b1536] p-5">
                    <div className="flex items-center justify-between text-sm">
                      <div>
                        <p className="font-bold text-[#fffdf8]">Jawab 100 soal benar</p>
                        <p className="text-xs text-[#dce5ff]/65">Reset setiap hari Senin</p>
                      </div>
                      <span className="text-lg font-black text-[#d6ff43] tabular-nums">
                        {Math.min(100, state.weekly.rightAnswers)}/100
                      </span>
                    </div>
                    <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#162456]">
                      <div
                        className="h-full rounded-full bg-[#d6ff43] transition-all"
                        style={{ width: `${Math.min(100, state.weekly.rightAnswers)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = state.achievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`flex items-start gap-3 rounded-2xl border p-4 ${
                        unlocked
                          ? "border-[#d6ff43]/60 bg-[#162456]"
                          : "border-[#243980]/70 bg-[#0b1536]/60 opacity-65"
                      }`}
                    >
                      <span className="text-2xl">{ach.icon}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#fffdf8]">{ach.title}</p>
                        <p className="mt-0.5 text-xs text-[#dce5ff]/70">{ach.desc}</p>
                        <span
                          className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            unlocked
                              ? "bg-[#d6ff43] text-[#09112b]"
                              : "bg-[#243980]/70 text-[#dce5ff]/70"
                          }`}
                        >
                          {unlocked ? "Diraih" : "Belum"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ---------------- LOBBY: TAB STATISTIK / KAMU ---------------- */}
        {phase === "lobby" && activeTab === "statistik" && (
          <section className="space-y-5 animate-fade-up">
            <div className="rounded-3xl border border-[#243980] bg-[#101b42]/92 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <InstansiBadge instansi={playerInstansi} size="md" />
                  <div>
                    <h1 className="text-2xl font-extrabold text-[#fffdf8]">{state.nickname}</h1>
                    <p className="text-sm text-[#dce5ff]/75">
                      Membela <strong className="text-[#fffdf8]">{playerInstansi.name}</strong> · #{playerInstansiRank.rank}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowInstansiModal(true)}
                    className="rounded-xl border border-[#243980] bg-[#162456] px-4 py-2 text-xs font-bold text-[#fffdf8] hover:border-[#d6ff43] whitespace-nowrap cursor-pointer"
                  >
                    Ganti Instansi / Nama
                  </button>
                </div>
              </div>

              {/* Tier progress bar */}
              <div className="mt-5 rounded-2xl border border-[#243980] bg-[#0b1536] p-4">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#d6ff43]">
                    Tier {tierInfo.name} · {state.elo} Elo
                  </span>
                  <span className="text-[#dce5ff]/75">
                    {tierInfo.nextTierName
                      ? `${tierInfo.pointsToNext} poin lagi ke ${tierInfo.nextTierName}`
                      : "Tier Tertinggi!"}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#162456]">
                  <div
                    className="h-full rounded-full bg-[#d6ff43] transition-all"
                    style={{ width: `${tierInfo.progressPct}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Elo", String(state.elo), true],
                  ["Total Duel", String(state.gamesPlayed), false],
                  ["Win Rate", winRate, true],
                  ["Akurasi Benar", overallAcc, false],
                ].map(([label, val, accent]) => (
                  <div key={label as string} className="rounded-2xl border border-[#243980]/70 bg-[#0b1536] p-4 text-center">
                    <p className="text-xs text-[#dce5ff]/65">{label}</p>
                    <p className={`mt-1 text-2xl font-extrabold tabular-nums ${accent ? "text-[#d6ff43]" : "text-[#fffdf8]"}`}>
                      {val}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[#243980] bg-[#101b42]/92 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#fffdf8]">Riwayat Duel Terakhir</h2>
                {historyLoading && state.history.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#dce5ff]/65">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d6ff43]" />
                    Memuat...
                  </span>
                )}
              </div>
              {historyLoading && state.history.length === 0 ? (
                <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-[#243980]/70 bg-[#0b1536] p-6 text-sm text-[#dce5ff]/75">
                  <Loader2 className="h-4 w-4 animate-spin text-[#d6ff43]" />
                  <span>Memuat riwayat duel dari akun Google...</span>
                </div>
              ) : state.history.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-[#243980] bg-[#0b1536] p-6 text-center text-sm text-[#dce5ff]/65">
                  Belum ada riwayat pertandingan. Mulai duel pertamamu dari tab Main!
                </p>
              ) : (
                <div className="mt-4 space-y-2">
                  {state.history.map((m) => {
                    const oppInst = getInstansi(m.opponentInstansi);
                    return (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#243980]/70 bg-[#0b1536] px-4 py-3 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-16 rounded-lg py-1 text-center text-[11px] font-black uppercase ${
                              m.outcome === "win"
                                ? "bg-[#d6ff43] text-[#09112b]"
                                : m.outcome === "loss"
                                ? "bg-[#e43d2f]/20 text-[#ff8b80]"
                                : "bg-[#243980] text-[#dce5ff]"
                            }`}
                          >
                            {m.outcome === "win" ? "Menang" : m.outcome === "loss" ? "Kalah" : "Seri"}
                          </span>
                          <InstansiBadge instansi={oppInst} size="xs" />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#fffdf8]">
                              vs {m.opponentName} ({oppInst.shortName})
                            </p>
                            <p className="text-[11px] text-[#dce5ff]/65">
                              {m.difficulty === "hots" ? "HOTS 90s" : "Standard 45s"} ·{" "}
                              {m.matchMode === "friend"
                                ? "Teman Live"
                                : m.matchMode === "online"
                                ? "Online Ranked"
                                : m.matchMode === "bot"
                                ? "Rival AI"
                                : m.isRanked
                                ? "Ranked"
                                : "Unranked"}{" "}
                              · {formatSeconds(m.playerTimeMs)}
                              {m.forfeited ? " · Keluar awal" : ""}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 tabular-nums">
                          <div className="text-right">
                            <p className="font-extrabold text-[#fffdf8]">
                              {m.playerPoints} – {m.opponentPoints}
                            </p>
                            <p className="text-[10px] text-[#dce5ff]/60">
                              {m.playerScore}–{m.opponentScore} benar
                            </p>
                          </div>
                          {m.isRanked ? (
                            <span
                              className={`min-w-[46px] text-right font-extrabold ${
                                m.eloDelta > 0
                                  ? "text-[#d6ff43]"
                                  : m.eloDelta < 0
                                  ? "text-[#ff8b80]"
                                  : "text-[#dce5ff]"
                              }`}
                            >
                              {formatSigned(m.eloDelta)}
                            </span>
                          ) : (
                            <span className="text-xs text-[#dce5ff]/55">Teman</span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {historyHasMore && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        disabled={historyLoading}
                        onClick={() => {
                          void handleLoadMoreHistory();
                        }}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#243980] bg-[#0b1536] px-4 py-2 text-xs font-bold text-[#dce5ff] hover:border-[#d6ff43] hover:text-[#d6ff43] disabled:opacity-60 cursor-pointer"
                      >
                        {historyLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        Muat riwayat lebih lama
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ---------------- STAGED ONLINE SEARCHING SCREEN ---------------- */}
        {phase === "searching" && (
          <SearchingPanel
            playerInstansi={playerInstansi}
            previewInstansi={previewInstansi}
            nickname={state.nickname}
            elo={state.elo}
            difficulty={matchDifficulty}
            topic={matchTopic}
            searchStage={searchStage}
            isInternalDuel={challengeOwnInstansi}
            fewerAnimations={state.prefs.fewerAnimations}
            onCancel={handleCancelSearch}
          />
        )}

        {/* ---------------- LIVE FRIEND ROOM WAITING SCREEN ---------------- */}
        {phase === "friend_waiting" && activeRoomCode && (
          <FriendWaitingPanel
            roomCode={activeRoomCode}
            playerInstansi={playerInstansi}
            nickname={state.nickname}
            difficulty={matchDifficulty}
            topic={matchTopic}
            onCancel={handleCancelFriendRoom}
          />
        )}

        {/* ---------------- MATCHMAKING REVEAL ---------------- */}
        {phase === "matching" && opponent && (
          <section className="mx-auto max-w-2xl rounded-3xl border border-[#243980] bg-[#101b42]/95 p-8 text-center shadow-[0_24px_60px_rgba(4,9,26,0.6)] animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#162456] px-4 py-1.5 text-xs font-bold text-[#d6ff43]">
              <Swords className="h-3.5 w-3.5" />
              {matchMode === "online"
                ? "Lawan Online Ditemukan!"
                : matchMode === "friend"
                ? "Lawan Teman Live Siap!"
                : "Rival Setara Ditemukan!"}
            </span>
            <h2 className="mt-4 text-2xl font-extrabold text-[#fffdf8]">
              {matchDifficulty === "hots" ? "Mode HOTS · 90 detik/soal" : "Mode Standard · 45 detik/soal"}
            </h2>
            <p className="mt-1 text-sm text-[#dce5ff]/75">
              Topik: {DUEL_TOPICS.find((t) => t.id === matchTopic)?.label ?? matchTopic} · 5 Soal
            </p>

            <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
              <div className="flex flex-col items-center">
                <InstansiBadge instansi={playerInstansi} size="lg" />
                <p className="mt-3 text-sm font-extrabold text-[#fffdf8]">{playerInstansi.shortName}</p>
                <p className="text-xs text-[#dce5ff]/75">{state.nickname}</p>
                {isRankedMatch && (
                  <span className="mt-1 rounded-full bg-[#162456] px-2.5 py-0.5 text-[11px] font-bold text-[#d6ff43] tabular-nums">
                    {state.elo} Elo
                  </span>
                )}
              </div>

              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#e43d2f]/60 bg-[#e43d2f]/15 text-sm font-black text-[#ff7a6e]">
                vs
              </span>

              <div className="flex flex-col items-center">
                <InstansiBadge instansi={opponent.instansi} size="lg" />
                <p className="mt-3 text-sm font-extrabold text-[#fffdf8]">
                  {opponent.instansi.shortName}
                </p>
                <p className="text-xs text-[#dce5ff]/75">{opponent.nickname}</p>
                {isRankedMatch && (
                  <span className="mt-1 rounded-full bg-[#162456] px-2.5 py-0.5 text-[11px] font-bold text-[#d6ff43] tabular-nums">
                    {opponent.elo} Elo
                  </span>
                )}
              </div>
            </div>

            {currentRivalRecord && (
              <p className="mt-6 text-xs font-semibold text-[#d6ff43]">
                Pernah bertemu · Rekor lawan ini: {formatRivalScore(currentRivalRecord)}
                {currentRivalRecord.losses > currentRivalRecord.wins ? " · Waktunya balas!" : ""}
              </p>
            )}

            <p className={`${currentRivalRecord ? "mt-2" : "mt-8"} text-xs font-medium text-[#dce5ff]/60`}>
              {isRankedMatch
                ? "Fair play aktif: jangan pindah tab saat soal berlangsung."
                : "Pertandingan Unranked Live tidak mengubah Elo."}
            </p>
          </section>
        )}

        {/* ---------------- ARENA DUEL (NO-SCROLL 100dvh, PHOTO 1 LAYOUT) ---------------- */}
        {phase === "playing" && currentQuestion && opponent && (
          <div className="flex flex-1 flex-col justify-between min-h-0 gap-2 animate-fade-up">
            {/* TOP: Compact Score & Pips Header */}
            <div className="shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-5 pt-1">
              {/* Player Side */}
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <InstansiBadge instansi={playerInstansi} size="sm" />
                  {playerPick && roundStage === "active" && (
                    <span className="animate-pop-in absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#112054] bg-[#5fd38a] text-[8px] font-black text-[#09112b]">
                      ✓
                    </span>
                  )}
                  {playerBubble && (
                    <span
                      key={playerBubble.id}
                      className="animate-pop-in absolute left-0 top-11 z-20 whitespace-nowrap rounded-xl border border-[#d6ff43]/60 bg-[#0b1536] px-2.5 py-1 text-[11px] font-bold text-[#d6ff43] shadow-lg"
                    >
                      {playerBubble.text}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#fffdf8]">Kamu</p>
                  <div className="mt-1 flex items-center gap-1">
                    {Array.from({ length: questions.length }).map((_, i) => {
                      const rec = records[i];
                      const cls = !rec
                        ? i === currentIdx && playerPick
                          ? "bg-[#5fd38a]"
                          : "bg-transparent border-[1.5px] border-[#fffdf8]/50"
                        : rec.isCorrect
                        ? rec.playerFast
                          ? "bg-[#d6ff43] ring-2 ring-[#fffdf8]/75"
                          : "bg-[#d6ff43]"
                        : "bg-[#e43d2f]";
                      return <span key={i} className={`h-2.5 w-2.5 rounded-full ${cls}`} />;
                    })}
                  </div>
                </div>
              </div>

              {/* Center Live Total Points */}
              <div className="flex flex-col items-center text-center">
                <div className="text-2xl font-black tracking-tight text-[#fffdf8] tabular-nums sm:text-4xl leading-none">
                  <span>{playerLivePoints}</span>
                  <span className="mx-1.5 text-[#dce5ff]/45">–</span>
                  <span>{oppLivePoints}</span>
                </div>
                <span className="mt-0.5 text-[10px] font-semibold text-[#dce5ff]/65">poin</span>
                <span className="mt-0.5 text-[11px] font-bold text-[#dce5ff]/90">
                  Soal {currentIdx + 1} dari {questions.length}
                </span>
              </div>

              {/* Opponent Side */}
              <div className="flex items-center justify-end gap-2.5 min-w-0 text-right">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#fffdf8]">{opponent.nickname}</p>
                  <div className="mt-1 flex items-center justify-end gap-1">
                    {Array.from({ length: questions.length }).map((_, i) => {
                      const rec = records[i];
                      const cls = !rec
                        ? i === currentIdx && oppPick
                          ? "bg-[#5fd38a]"
                          : "bg-transparent border-[1.5px] border-[#fffdf8]/50"
                        : rec.oppCorrect
                        ? "bg-[#d6ff43]"
                        : "bg-[#e43d2f]";
                      return <span key={i} className={`h-2.5 w-2.5 rounded-full ${cls}`} />;
                    })}
                  </div>
                  <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-semibold">
                    {oppPick ? (
                      <span className="text-[#5fd38a]">✓ Sudah menjawab</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#dce5ff]/65">
                        Berpikir
                        <span className="inline-flex gap-0.5 ml-0.5">
                          <span className="thinking-dot" />
                          <span className="thinking-dot" />
                          <span className="thinking-dot" />
                        </span>
                      </span>
                    )}
                  </p>
                </div>
                <div className="relative shrink-0">
                  <InstansiBadge instansi={opponent.instansi} size="sm" />
                  {oppPick && (
                    <span className="animate-pop-in absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#112054] bg-[#5fd38a] text-[8px] font-black text-[#09112b]">
                      ✓
                    </span>
                  )}
                  {oppBubble && (
                    <span
                      key={oppBubble.id}
                      className="animate-pop-in absolute right-0 top-11 z-20 whitespace-nowrap rounded-xl border border-[#60a5fa]/60 bg-[#0b1536] px-2.5 py-1 text-[11px] font-bold text-[#dce5ff] shadow-lg"
                    >
                      {oppBubble.text}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* MIDDLE: Memoized Question, Table, Sequence, or Figural Stimulus */}
            <QuestionStage question={currentQuestion} darkCards={darkCards} />

            {/* BOTTOM: Timer Bar ABOVE Options + 2×2 Grid + Quick Reactions (matching Photo 1) */}
            <div className="relative mx-auto w-full max-w-[640px] shrink-0 pb-1">
              {/* Inline reserved status slot directly above timer (zero layout shift) */}
              <div className="mb-1.5 flex min-h-[24px] items-center justify-center gap-2 text-xs font-semibold text-[#dce5ff]">
                {roundStage === "active" && playerPick && !oppPick && (
                  playerPick.tabLeft ? (
                    <span className="text-[#ff8b80]">
                      Pindah tab terdeteksi (salah) · Menunggu <strong>{opponent.nickname}</strong>
                    </span>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#5fd38a]" />
                      <span>
                        Terkunci · Menunggu <strong>{opponent.nickname}</strong>
                      </span>
                      <span className="inline-flex gap-0.5 ml-0.5">
                        <span className="thinking-dot" />
                        <span className="thinking-dot" />
                        <span className="thinking-dot" />
                      </span>
                    </>
                  )
                )}

                {roundStage === "active" && !playerPick && oppPick && (
                  <span className="inline-flex items-center gap-1.5 text-[#5fd38a] animate-pop-in">
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      <strong>{opponent.nickname}</strong> sudah menjawab
                    </span>
                  </span>
                )}

                {roundStage === "revealing" && lastRoundRecord && (
                  <div className="flex items-center justify-center gap-3 text-[#dce5ff]/90">
                    <span className="font-bold tabular-nums">
                      {lastRoundRecord.tabLeft
                        ? "Pindah tab · +0 poin"
                        : lastRoundRecord.timedOut
                        ? "Waktu habis · +0 poin"
                        : lastRoundRecord.isCorrect
                        ? `+${lastRoundRecord.playerPoints} poin (${lastRoundRecord.playerBase} + ${lastRoundRecord.playerSpeedBonus} cepat)`
                        : "Kurang tepat · +0 poin"}
                    </span>
                    <button
                      type="button"
                      onClick={advanceAfterReveal}
                      className="rounded-full bg-[#d6ff43]/20 px-2.5 py-0.5 font-bold text-[#d6ff43] hover:bg-[#d6ff43]/30 cursor-pointer"
                    >
                      {currentIdx + 1 >= questions.length ? "Hasil →" : "Lanjut →"}
                    </button>
                  </div>
                )}
              </div>

              {/* Timer bar right above options (zero-rerender rAF component) */}
              <DuelTimerBar
                roundKey={`${currentQuestion.id}-${roundStartedAtMs}`}
                startedAtMs={roundStartedAtMs}
                limitMs={maxTimeSec * 1000}
                isActive={roundStage === "active"}
                playerLocked={Boolean(playerPick)}
                countdownTickEnabled={
                  state.prefs.soundEnabled && state.prefs.countdownTickEnabled
                }
              />

              {/* Options Grid (4 options A-D) */}
              {currentQuestion.figuralOptions ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {currentQuestion.figuralOptions.map((opt) => {
                    const isPlayerPicked = playerPick?.key === opt.key;
                    const isOppPicked = roundStage === "revealing" && oppPick?.chosenKey === opt.key;
                    const isCorrect = opt.key === currentQuestion.correctKey;

                    let cardStyle =
                      "border-2 border-[#cbd5e1] bg-[#fffdf8] hover:border-[#d6ff43] hover:bg-[#f7ffe0]";
                    let letterBadgeStyle = "bg-[#112054] text-[#d6ff43]";

                    if (roundStage === "active" && isPlayerPicked) {
                      cardStyle =
                        "border-[3px] border-[#d6ff43] bg-[#ecffb0] shadow-[0_0_0_3px_rgba(214,255,67,0.45),0_6px_18px_rgba(214,255,67,0.28)]";
                      letterBadgeStyle = "bg-[#d6ff43] text-[#09112b] ring-1 ring-[#09112b]/25";
                    } else if (roundStage === "active" && playerPick && !isPlayerPicked) {
                      cardStyle = "border-2 border-[#cbd5e1] bg-[#fffdf8] opacity-50";
                    } else if (roundStage === "revealing") {
                      if (isCorrect) {
                        cardStyle =
                          "border-[3px] border-[#d6ff43] bg-[#e6ff8a] shadow-[0_0_0_3px_rgba(214,255,67,0.55),0_8px_22px_rgba(214,255,67,0.35)]";
                        letterBadgeStyle = "bg-[#09112b] text-[#d6ff43] ring-1 ring-[#d6ff43]";
                      } else if (isPlayerPicked) {
                        cardStyle =
                          "border-[3px] border-[#e43d2f] bg-[#ffe4e2] shadow-[0_0_0_3px_rgba(228,61,47,0.35)]";
                        letterBadgeStyle = "bg-[#e43d2f] text-[#fffdf8]";
                      } else {
                        cardStyle = "border-2 border-[#cbd5e1] bg-[#fffdf8] opacity-45";
                      }
                    }

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={!!playerPick || roundStage === "revealing"}
                        onPointerDown={(e) => {
                          if (e.button === 0 && !playerPick && roundStage === "active") {
                            e.preventDefault();
                            handleSelectAnswer(opt.key);
                          }
                        }}
                        onClick={() => handleSelectAnswer(opt.key)}
                        className={`relative overflow-visible flex min-h-[82px] items-center justify-center rounded-xl px-2 py-2 text-[#10100f] transition-[transform,background-color,border-color,opacity,box-shadow] duration-100 active:scale-[0.985] cursor-pointer disabled:cursor-default ${cardStyle}`}
                      >
                        {roundStage === "revealing" && lastRoundRecord && (isPlayerPicked || isOppPicked) && (
                          <div
                            className={`animate-pop-in absolute -top-3 right-1.5 z-10 flex items-center gap-1 rounded-full border-2 bg-[#09112b] px-2 py-0.5 text-[10px] font-black shadow-lg ${
                              isCorrect ? "border-[#d6ff43] text-[#d6ff43]" : "border-[#e43d2f] text-[#ff8b80]"
                            }`}
                          >
                            {isPlayerPicked && (
                              <span className="inline-flex items-center gap-1">
                                <InstansiBadge instansi={playerInstansi} size="xs" className="!h-4 !w-4 !p-0" />
                                {isCorrect ? `+${lastRoundRecord.playerPoints}` : "0"}
                              </span>
                            )}
                            {isOppPicked && (
                              <span className="inline-flex items-center gap-1">
                                <InstansiBadge instansi={opponent.instansi} size="xs" className="!h-4 !w-4 !p-0" />
                                {isCorrect ? `+${lastRoundRecord.oppPoints}` : "0"}
                              </span>
                            )}
                            <span>{isCorrect ? "✓" : "✕"}</span>
                          </div>
                        )}
                        <span
                          className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-black leading-none transition-colors ${letterBadgeStyle}`}
                        >
                          {opt.key}
                        </span>
                        <div className="h-16 w-16 sm:h-[68px] sm:w-[68px]">
                          <FiguralTileSvg spec={opt.spec} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {currentQuestion.options.map((opt) => {
                    const isPlayerPicked = playerPick?.key === opt.key;
                    const isOppPicked = roundStage === "revealing" && oppPick?.chosenKey === opt.key;
                    const isCorrect = opt.key === currentQuestion.correctKey;

                    let style = darkCards
                      ? "border-[#fffdf8]/45 bg-[#081233]/40 text-[#fffdf8] hover:border-[#d6ff43] hover:bg-[#162866]/70"
                      : "border-[#dce5ff]/70 bg-[#fffdf8] text-[#10100f] hover:border-[#d6ff43] hover:bg-[#eef2ff]";

                    if (roundStage === "active" && isPlayerPicked) {
                      style =
                        "border-[#d6ff43] bg-[#162866] text-[#fffdf8] ring-2 ring-[#d6ff43]/40";
                    } else if (roundStage === "active" && playerPick && !isPlayerPicked) {
                      style = darkCards
                        ? "border-[#fffdf8]/20 bg-[#081233]/25 text-[#dce5ff]/45"
                        : "border-slate-300 bg-slate-100 text-slate-400";
                    } else if (roundStage === "revealing") {
                      if (isCorrect) {
                        style =
                          "border-[#d6ff43] bg-[#d6ff43] text-[#09112b] shadow-[0_6px_22px_rgba(214,255,67,0.3)]";
                      } else if (isPlayerPicked) {
                        style =
                          "border-[#e43d2f] bg-[#e43d2f]/20 text-[#ffd2cd] line-through";
                      } else {
                        style = darkCards
                          ? "border-[#fffdf8]/20 bg-[#081233]/25 text-[#dce5ff]/45"
                          : "border-slate-300 bg-slate-100 text-slate-400";
                      }
                    }

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={!!playerPick || roundStage === "revealing"}
                        onPointerDown={(e) => {
                          if (e.button === 0 && !playerPick && roundStage === "active") {
                            e.preventDefault();
                            handleSelectAnswer(opt.key);
                          }
                        }}
                        onClick={() => handleSelectAnswer(opt.key)}
                        className={`relative overflow-visible flex min-h-[52px] items-center rounded-xl border-[1.5px] px-4 py-2.5 text-left text-sm sm:text-base font-bold transition-[transform,background-color,border-color,opacity] duration-75 active:scale-[0.985] cursor-pointer disabled:cursor-default ${style}`}
                      >
                        {/* Floating capsule point pill on top-right edge (matching Photo 1) */}
                        {roundStage === "revealing" && lastRoundRecord && (isPlayerPicked || isOppPicked) && (
                          <div
                            className={`animate-pop-in absolute -top-3.5 right-3 z-10 flex items-center gap-2 rounded-full border-2 bg-[#09112b] px-2.5 py-0.5 text-xs font-black shadow-[0_6px_16px_rgba(0,0,0,0.45)] ${
                              isCorrect ? "border-[#d6ff43] text-[#d6ff43]" : "border-[#e43d2f] text-[#ff8b80]"
                            }`}
                          >
                            {isPlayerPicked && (
                              <span className="inline-flex items-center gap-1 text-[#fffdf8]">
                                <InstansiBadge instansi={playerInstansi} size="xs" className="!h-4.5 !w-4.5 !p-0" />
                                <span className={isCorrect ? "text-[#d6ff43]" : "text-[#ff8b80]"}>
                                  {isCorrect ? `+${lastRoundRecord.playerPoints}` : "0"}
                                </span>
                              </span>
                            )}
                            {isPlayerPicked && isOppPicked && (
                              <span className="h-3 w-px bg-[#dce5ff]/25" />
                            )}
                            {isOppPicked && (
                              <span className="inline-flex items-center gap-1 text-[#fffdf8]">
                                <InstansiBadge instansi={opponent.instansi} size="xs" className="!h-4.5 !w-4.5 !p-0" />
                                <span className={isCorrect ? "text-[#d6ff43]" : "text-[#ff8b80]"}>
                                  {isCorrect ? `+${lastRoundRecord.oppPoints}` : "0"}
                                </span>
                              </span>
                            )}
                            <span className="ml-0.5">{isCorrect ? "✓" : "✕"}</span>
                          </div>
                        )}

                        <span className="flex-1 leading-snug">
                          <MathText text={opt.label} tone={darkCards ? "dark" : "light"} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Quick Reactions row tucked cleanly underneath */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {QUICK_REACTIONS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    disabled={state.prefs.muteReactions}
                    onClick={() => sendPlayerReaction(label)}
                    className="rounded-full border border-[#fffdf8]/30 bg-transparent px-3 py-1 text-[11px] font-bold text-[#dce5ff]/90 transition-colors hover:border-[#d6ff43] hover:text-[#d6ff43] cursor-pointer disabled:opacity-35"
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      prefs: { ...prev.prefs, muteReactions: !prev.prefs.muteReactions },
                    }))
                  }
                  className="rounded-full border border-dashed border-[#fffdf8]/25 px-2.5 py-1 text-[11px] font-semibold text-[#dce5ff]/55 hover:text-[#fffdf8] cursor-pointer"
                >
                  {state.prefs.muteReactions ? "Aktifkan" : "Bisukan"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- POST-MATCH SUMMARY (MATCHING PHOTO 2) ---------------- */}
        {phase === "summary" && lastMatchSummary && opponent && (
          <div className="mx-auto max-w-3xl space-y-4 animate-fade-up">
            {/* 2-Side Result Header */}
            <div className="flex flex-col items-center gap-4 pt-2 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
              <div>
                <h1 className="text-3xl font-black tracking-tight text-[#fffdf8] sm:text-4xl">
                  {lastMatchSummary.forfeited
                    ? "Kamu keluar."
                    : opponentForfeited
                    ? "Lawan keluar — Kamu menang!"
                    : lastMatchSummary.outcome === "win"
                    ? "Kamu menang!"
                    : lastMatchSummary.outcome === "loss"
                    ? "Kamu kalah."
                    : "Hasil seri."}
                </h1>
                <p className="mt-1 text-sm font-medium text-[#dce5ff]/75">
                  {opponentForfeited
                    ? `${opponent.nickname} meninggalkan arena duel.`
                    : `Kamu menjawab benar ${lastMatchSummary.playerScore} dari ${records.length} · Total waktu ${formatSeconds(lastMatchSummary.playerTimeMs)}.`}
                </p>
                {currentRivalRecord &&
                  currentRivalRecord.wins + currentRivalRecord.losses + currentRivalRecord.draws >= 2 && (
                    <p className="mt-1 text-xs font-semibold text-[#d6ff43]/90 tabular-nums">
                      Rekor lawan {opponent.nickname}: {formatRivalScore(currentRivalRecord)}
                    </p>
                  )}
              </div>

              <div className="flex w-full items-center justify-center gap-4 sm:w-auto sm:justify-end">
                <InstansiBadge instansi={playerInstansi} size="md" />
                <div className="min-w-[112px] text-center">
                  <p className="text-3xl font-black tracking-tight text-[#fffdf8] tabular-nums sm:text-4xl leading-none">
                    {lastMatchSummary.playerPoints}
                    <span className="mx-1.5 text-[#dce5ff]/45">–</span>
                    {lastMatchSummary.opponentPoints}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-[#dce5ff]/60">poin</p>
                </div>
                <InstansiBadge instansi={opponent.instansi} size="md" />
              </div>
            </div>

            {/* Single-Row Full-Width Rating Strip (matching Photo 2) */}
            {lastMatchSummary.isRanked ? (
              <div className="rounded-2xl border border-[#243980] bg-[#101b42]/92 px-4 py-4 sm:px-5">
                <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
                  <div className="flex flex-1 items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex h-8 min-w-[46px] shrink-0 items-center justify-center rounded-full px-3 text-sm font-black tabular-nums ${
                        lastMatchSummary.eloDelta >= 0
                          ? "bg-[#d6ff43] text-[#09112b]"
                          : "bg-[#e43d2f] text-[#fffdf8]"
                      }`}
                    >
                      {formatSigned(lastMatchSummary.eloDelta)}
                    </span>
                    <span className="text-2xl font-black text-[#fffdf8] tabular-nums shrink-0">
                      {state.elo}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold">
                        <span className="text-[#d6ff43]">
                          {tierInfo.name}
                          {tierInfo.nextTierName
                            ? ` · ${tierInfo.pointsToNext} poin lagi ke ${tierInfo.nextTierName}`
                            : " · Tier Maks"}
                        </span>
                        {lastMatchSummary.difficulty === "hots" && lastMatchSummary.outcome === "win" && (
                          <span className="rounded-full bg-[#d6ff43]/20 px-2 py-0.5 text-[10px] font-black text-[#d6ff43]">
                            +50% HOTS
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#09112b]">
                        <div
                          className="h-full rounded-full bg-[#d6ff43] transition-all"
                          style={{ width: `${tierInfo.progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex w-full items-center justify-between gap-3 border-t border-[#dce5ff]/12 pt-3 text-xs tabular-nums sm:w-auto sm:shrink-0 sm:flex-col sm:items-end sm:justify-center sm:gap-1.5 sm:border-t-0 sm:border-l sm:border-[#dce5ff]/12 sm:pt-0 sm:pl-5">
                    <span className="text-[#dce5ff]/75">
                      Rating lawan <strong className="font-bold text-[#fffdf8]">{opponent.elo}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dce5ff]/15 bg-[#09112b]/70 px-2.5 py-0.5 font-semibold text-[#dce5ff]">
                      {lastMatchSummary.playerInstansi === lastMatchSummary.opponentInstansi ? (
                        <span className="text-[#dce5ff]/85">Duel internal</span>
                      ) : (
                        <>
                          <span>{playerInstansi.shortName}</span>
                          <span
                            className={
                              lastMatchSummary.instansiDelta >= 0
                                ? "font-black text-[#d6ff43]"
                                : "font-black text-[#ff8b80]"
                            }
                          >
                            {formatSigned(lastMatchSummary.instansiDelta)}
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#243980] bg-[#101b42]/92 px-4 py-3 text-xs font-semibold text-[#dce5ff]">
                <Shield className="h-4 w-4 text-[#d6ff43]" />
                Pertandingan Unranked — tidak mengubah Elo pribadi atau instansi.
              </div>
            )}

            {/* Rekap per Soal Card — 2×5 Points Matrix (matching Photo 2) */}
            <section className="rounded-2xl border border-[#243980] bg-[#101b42]/92 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowReview((v) => !v)}
                className="flex w-full items-center justify-between px-5 py-4 text-left font-bold text-[#fffdf8] hover:bg-[#162456]/60 cursor-pointer"
              >
                <span>Rekap per soal</span>
                {showReview ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
              </button>

              {showReview && (
                <div className="border-t border-[#243980]/70 px-5 pb-5 pt-4 space-y-4">
                  {/* Column header 1..5 */}
                  <div className="grid grid-cols-[36px_repeat(5,minmax(0,1fr))] items-center gap-2 sm:gap-2.5 text-center">
                    <span />
                    {records.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setExpandedReviewIdx(expandedReviewIdx === idx ? null : idx)}
                        className={`text-xs font-bold tabular-nums cursor-pointer ${
                          expandedReviewIdx === idx ? "text-[#d6ff43]" : "text-[#dce5ff]/65 hover:text-[#fffdf8]"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>

                  {/* Row 1: Player Points */}
                  <div className="grid grid-cols-[36px_repeat(5,minmax(0,1fr))] items-center gap-2 sm:gap-2.5">
                    <InstansiBadge instansi={playerInstansi} size="xs" />
                    {records.map((rec, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setExpandedReviewIdx(expandedReviewIdx === idx ? null : idx)}
                        className={`flex h-11 items-center justify-center rounded-xl text-sm font-black tabular-nums transition-transform hover:scale-[1.03] cursor-pointer ${
                          rec.isCorrect
                            ? "bg-[#d6ff43] text-[#09112b]"
                            : "border border-[#e43d2f] bg-[#e43d2f]/12 text-[#ff8b80]"
                        } ${expandedReviewIdx === idx ? "ring-2 ring-[#fffdf8]" : ""}`}
                        title={`Soal ${idx + 1}: ${rec.isCorrect ? `${rec.playerPoints} poin` : "Salah"}`}
                      >
                        {rec.isCorrect ? rec.playerPoints : "✕"}
                      </button>
                    ))}
                  </div>

                  {/* Row 2: Opponent Points */}
                  <div className="grid grid-cols-[36px_repeat(5,minmax(0,1fr))] items-center gap-2 sm:gap-2.5">
                    <InstansiBadge instansi={opponent.instansi} size="xs" />
                    {records.map((rec, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setExpandedReviewIdx(expandedReviewIdx === idx ? null : idx)}
                        className={`flex h-11 items-center justify-center rounded-xl text-sm font-black tabular-nums transition-transform hover:scale-[1.03] cursor-pointer ${
                          rec.oppCorrect
                            ? "bg-[#d6ff43] text-[#09112b]"
                            : "border border-[#e43d2f] bg-[#e43d2f]/12 text-[#ff8b80]"
                        } ${expandedReviewIdx === idx ? "ring-2 ring-[#fffdf8]" : ""}`}
                        title={`Soal ${idx + 1} (${opponent.instansi.shortName}): ${rec.oppCorrect ? `${rec.oppPoints} poin` : "Salah"}`}
                      >
                        {rec.oppCorrect ? rec.oppPoints : "✕"}
                      </button>
                    ))}
                  </div>

                  <div className="pt-1 text-xs text-[#dce5ff]/65">
                    <p>100 poin per jawaban benar, ditambah hingga 50 poin bonus kecepatan.</p>
                  </div>

                  {/* Selected Question Explanation Panel */}
                  {expandedReviewIdx !== null && records[expandedReviewIdx] && (() => {
                    const rec = records[expandedReviewIdx];
                    return (
                      <div className="rounded-2xl border border-[#243980] bg-[#0b1536] p-4 space-y-2.5 animate-fade-up">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-2 font-bold text-[#dce5ff]">
                            {rec.isCorrect ? (
                              <CheckCircle2 className="h-4 w-4 text-[#d6ff43]" />
                            ) : (
                              <XCircle className="h-4 w-4 text-[#e43d2f]" />
                            )}
                            Soal {expandedReviewIdx + 1} · {rec.question.topicLabel}
                          </span>
                          <span className="text-[#dce5ff]/65 tabular-nums">
                            Kamu {formatSecondsShort(rec.timeMs)} ({rec.playerPoints} pt) · Lawan{" "}
                            {formatSecondsShort(rec.oppTimeMs)} ({rec.oppPoints} pt)
                          </span>
                        </div>
                        {rec.question.topic !== "figural" && (
                          <div className="text-sm font-semibold text-[#fffdf8]">
                            <MathText text={rec.question.prompt} tone="dark" />
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2 text-xs">
                          <span className="rounded-lg bg-[#101b42] px-2.5 py-1 text-[#dce5ff]">
                            Kamu:{" "}
                            <strong className={rec.isCorrect ? "text-[#d6ff43]" : "text-[#ff8b80]"}>
                              {rec.tabLeft ? "Pindah tab" : rec.chosenKey ?? "Waktu habis"}
                            </strong>
                          </span>
                          <span className="rounded-lg bg-[#101b42] px-2.5 py-1 text-[#dce5ff]">
                            Lawan:{" "}
                            <strong className={rec.oppCorrect ? "text-[#d6ff43]" : "text-[#ff8b80]"}>
                              {rec.oppChosenKey || "–"}
                            </strong>
                          </span>
                          <span className="rounded-lg bg-[#101b42] px-2.5 py-1 text-[#dce5ff]">
                            Kunci: <strong className="text-[#d6ff43]">{rec.question.correctKey}</strong>
                          </span>
                        </div>
                        <div className="rounded-xl border border-[#243980]/80 bg-[#101b42] p-3 text-xs leading-relaxed text-[#dce5ff]/90">
                          <strong className="text-[#d6ff43]">Pembahasan: </strong>
                          <MathText text={rec.question.explanation} tone="dark" />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </section>

            {/* 2-Row Action Buttons (matching Photo 2) */}
            <div className="space-y-2.5">
              {rematchState === "opponent_requested" && opponent && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-[#d6ff43]/45 bg-[#d6ff43]/10 px-4 py-2 text-center text-xs font-semibold text-[#eaff9b] transition-opacity duration-200">
                  <Swords className="h-3.5 w-3.5 shrink-0 text-[#d6ff43]" />
                  <span>
                    <strong className="font-bold text-[#fffdf8]">{opponent.nickname}</strong>{" "}
                    {rematchPromptText ?? "mengajak tanding ulang!"}
                  </span>
                </div>
              )}
              <div className="grid gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => startRankedMatch(matchDifficulty, matchTopic)}
                  className="btn-3d-lime flex h-13 items-center justify-center gap-2 rounded-2xl bg-[#d6ff43] px-5 text-sm font-extrabold text-[#09112b] whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  {challengeOwnInstansi ? "Lawan instansi sendiri lagi" : "Lawan acak lagi"}
                </button>
                <button
                  type="button"
                  disabled={rematchState === "requested" || rematchState === "starting"}
                  onClick={handleRematch}
                  className={`flex h-13 items-center justify-center gap-2 rounded-2xl border-2 px-5 text-sm font-bold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-65 ${
                    rematchState === "opponent_requested"
                      ? "border-[#d6ff43] bg-[#d6ff43]/15 text-[#d6ff43]"
                      : "border-[#fffdf8]/65 bg-transparent text-[#fffdf8] hover:bg-[#fffdf8]/10"
                  }`}
                >
                  <Swords className="h-4 w-4 text-[#d6ff43]" />
                  {rematchState === "requested"
                    ? "Menunggu lawan..."
                    : rematchState === "opponent_requested"
                    ? "Terima Tanding Ulang!"
                    : rematchState === "starting"
                    ? "Memulai ulang..."
                    : "Tanding ulang"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cleanupAllRealtime();
                    setFriendError(null);
                    setShowFriendModal(true);
                  }}
                  className="flex h-13 items-center justify-center gap-2 rounded-2xl border-2 border-[#fffdf8]/65 bg-transparent px-5 text-sm font-bold text-[#fffdf8] hover:bg-[#fffdf8]/10 whitespace-nowrap cursor-pointer"
                >
                  <Users className="h-4 w-4 text-[#d6ff43]" />
                  Lawan teman live
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    cleanupAllRealtime();
                    setPhase("lobby");
                    phaseRef.current = "lobby";
                    setActiveTab("main");
                    setShowAllTopicsModal(true);
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#243980] bg-[#101b42]/80 px-3 text-xs font-semibold text-[#dce5ff] hover:border-[#d6ff43]/60 hover:text-[#fffdf8] whitespace-nowrap cursor-pointer"
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  Ganti mode
                </button>
                <button
                  type="button"
                  onClick={handleShareResult}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#243980] bg-[#101b42]/80 px-3 text-xs font-semibold text-[#dce5ff] hover:border-[#d6ff43]/60 hover:text-[#fffdf8] whitespace-nowrap cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Bagikan hasil
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cleanupAllRealtime();
                    setPhase("lobby");
                    phaseRef.current = "lobby";
                    setActiveTab("main");
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#243980] bg-[#101b42]/80 px-3 text-xs font-semibold text-[#dce5ff] hover:border-[#d6ff43]/60 hover:text-[#fffdf8] whitespace-nowrap cursor-pointer"
                >
                  Kembali ke Lobby
                </button>
              </div>
              {copiedMsg && (
                <p className="text-center text-xs font-semibold text-[#d6ff43]">{copiedMsg}</p>
              )}
            </div>
          </div>
        )}
      </main>

      {/* === FOOTER (hidden during active match focus mode) === */}
      {!inMatchFocus && (
        <footer className="hidden border-t border-dashed border-[#243980]/80 py-6 text-center text-xs text-[#dce5ff]/60 md:block">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => setShowHowToModal(true)}
              className="hover:text-[#d6ff43] cursor-pointer"
            >
              Cara main &amp; sistem Elo
            </button>
            <button
              type="button"
              onClick={() => setShowDisplayModal(true)}
              className="hover:text-[#d6ff43] cursor-pointer"
            >
              Display &amp; suara
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("peringkat")}
              className="hover:text-[#d6ff43] cursor-pointer"
            >
              Peringkat instansi
            </button>
            <span>·</span>
            <span>Duel TIU Instansi · Palet lesinaja.id · Logo resmi SSCASN BKN</span>
          </div>
        </footer>
      )}

      {/* === MOBILE BOTTOM TAB BAR (hidden during match focus) === */}
      {!inMatchFocus && (
        <nav
          aria-label="Navigasi mobile"
          className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-4 border-t border-[#243980] bg-[#0b1536]/96 backdrop-blur-md md:hidden"
        >
          {(
            [
              ["main", "Main", Swords],
              ["peringkat", "Peringkat", Trophy],
              ["tantangan", "Tantangan", Target],
              ["statistik", "Kamu", BarChart3],
            ] as const
          ).map(([tab, label, Icon]) => {
            const active = activeTab === tab && phase === "lobby";
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  cleanupAllRealtime();
                  setPhase("lobby");
                  phaseRef.current = "lobby";
                  setActiveTab(tab);
                }}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold cursor-pointer ${
                  active ? "text-[#d6ff43]" : "text-[#dce5ff]/65"
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* === MODAL: PILIH TOPIK (3-column SmartestCountry-style sheet) === */}
      {showAllTopicsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-4 backdrop-blur-sm"
          onClick={() => setShowAllTopicsModal(false)}
        >
          <div
            className="w-full max-w-md sm:max-w-lg rounded-t-3xl sm:rounded-3xl border-t sm:border border-[#243980] bg-[#101b42] px-4 pt-5 pb-7 sm:p-6 shadow-2xl max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#fffdf8]">Pilih topik</h2>
              <button
                type="button"
                onClick={() => setShowAllTopicsModal(false)}
                className="rounded-lg p-1 text-[#dce5ff]/70 hover:bg-[#162456] hover:text-[#fffdf8] cursor-pointer"
                aria-label="Tutup modal pilih topik"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3">
              {DUEL_TOPICS.map((item) => {
                const active = topic === item.id;
                const TopicIcon = TOPIC_ICON_MAP[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTopic(item.id);
                      setShowAllTopicsModal(false);
                    }}
                    className={`flex min-h-[96px] sm:min-h-[108px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3.5 sm:px-3 sm:py-4 text-center transition-all cursor-pointer ${
                      active
                        ? "border-[#fffdf8] bg-[#fffdf8] text-[#09112b] shadow-md"
                        : "border-[#dce5ff]/20 bg-[#162456]/60 text-[#fffdf8] hover:border-[#d6ff43]/60 hover:bg-[#162456]"
                    }`}
                  >
                    <TopicIcon className="h-6 w-6 shrink-0" strokeWidth={2} />
                    <span className="text-[11px] sm:text-[13px] font-bold leading-snug break-words">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === MODAL: DISPLAY & SOUND VOLUME === */}
      {showDisplayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#243980] bg-[#101b42] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#fffdf8]">Display &amp; Suara</h2>
              <button
                type="button"
                onClick={() => setShowDisplayModal(false)}
                className="rounded-lg p-1 text-[#dce5ff]/70 hover:bg-[#162456] hover:text-[#fffdf8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-3">
              {[
                {
                  key: "fewerAnimations" as const,
                  title: "Kurangi animasi",
                  desc: "Matikan animasi dekoratif (bar timer tetap mulus)",
                  val: state.prefs.fewerAnimations,
                  disabled: false,
                },
                {
                  key: "darkQuestionCards" as const,
                  title: "Kartu soal gelap",
                  desc: "Matikan untuk tampilan kartu soal putih hangat (#fffdf8)",
                  val: state.prefs.darkQuestionCards,
                  disabled: false,
                },
                {
                  key: "soundEnabled" as const,
                  title: "Efek suara",
                  desc: "Suara klik jawaban, reveal kontekstual, match found, dan hasil duel",
                  val: state.prefs.soundEnabled,
                  disabled: false,
                },
                {
                  key: "countdownTickEnabled" as const,
                  title: "Detak 5 detik terakhir",
                  desc: "Bunyi detak halus di 5 detik akhir sebelum mengunci jawaban",
                  val: state.prefs.countdownTickEnabled,
                  disabled: !state.prefs.soundEnabled,
                },
                {
                  key: "bgmEnabled" as const,
                  title: "Musik latar fokus",
                  desc: "Alunan ambient pelan saat duel, otomatis meredup saat reveal",
                  val: state.prefs.bgmEnabled,
                  disabled: !state.prefs.soundEnabled,
                },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => {
                    const nextVal = !item.val;
                    if (
                      nextVal &&
                      (item.key === "soundEnabled" || item.key === "bgmEnabled")
                    ) {
                      warmUpAudio();
                    }
                    setState((prev) => ({
                      ...prev,
                      prefs: { ...prev.prefs, [item.key]: nextVal },
                    }));
                  }}
                  className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[#243980] bg-[#0b1536] p-4 text-left hover:border-[#2143d8] cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <div>
                    <p className="flex items-center gap-2 text-sm font-bold text-[#fffdf8]">
                      {item.key === "soundEnabled" &&
                        (item.val ? (
                          <Volume2 className="h-4 w-4 text-[#d6ff43]" />
                        ) : (
                          <VolumeX className="h-4 w-4 text-[#dce5ff]/50" />
                        ))}
                      {item.key === "countdownTickEnabled" && (
                        <Timer
                          className={`h-4 w-4 ${
                            item.val && !item.disabled ? "text-[#d6ff43]" : "text-[#dce5ff]/50"
                          }`}
                        />
                      )}
                      {item.key === "bgmEnabled" && (
                        <Music
                          className={`h-4 w-4 ${
                            item.val && !item.disabled ? "text-[#d6ff43]" : "text-[#dce5ff]/50"
                          }`}
                        />
                      )}
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#dce5ff]/65">{item.desc}</p>
                  </div>
                  <span
                    className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
                      item.val ? "bg-[#d6ff43] justify-end" : "bg-[#243980] justify-start"
                    }`}
                  >
                    <span
                      className={`h-5 w-5 rounded-full ${
                        item.val ? "bg-[#09112b]" : "bg-[#fffdf8]"
                      }`}
                    />
                  </span>
                </button>
              ))}

              {/* Volume slider */}
              <div className="rounded-2xl border border-[#243980] bg-[#0b1536] p-4">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#fffdf8]">Volume suara</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[#d6ff43] tabular-nums">{state.prefs.soundVolume}%</span>
                    <button
                      type="button"
                      disabled={!state.prefs.soundEnabled || state.prefs.soundVolume <= 0}
                      onClick={() => {
                        warmUpAudio();
                        playRevealSound({
                          isCorrect: true,
                          isFast: true,
                          beatOpponent: true,
                          streakCount: 2,
                          pointsEarned: 138,
                        });
                      }}
                      className="rounded-full border border-[#243980] bg-[#162456] px-2.5 py-0.5 text-[11px] font-bold text-[#dce5ff] hover:border-[#d6ff43] hover:text-[#d6ff43] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Tes
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={state.prefs.soundVolume}
                  disabled={!state.prefs.soundEnabled}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setState((prev) => ({
                      ...prev,
                      prefs: { ...prev.prefs, soundVolume: v },
                    }));
                  }}
                  className="mt-2.5 w-full accent-[#d6ff43] cursor-pointer disabled:opacity-40"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === MODAL: INSTANSI DETAIL & HEAD-TO-HEAD === */}
      {instansiDetailObj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#243980] bg-[#101b42] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <InstansiBadge instansi={instansiDetailObj} size="md" />
                <div>
                  <h2 className="text-lg font-extrabold text-[#fffdf8]">{instansiDetailObj.shortName}</h2>
                  <p className="text-xs text-[#dce5ff]/70">{instansiDetailObj.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInstansiDetail(null)}
                className="rounded-lg p-1 text-[#dce5ff]/70 hover:bg-[#162456] hover:text-[#fffdf8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-[#0b1536] p-3">
                <p className="text-[11px] text-[#dce5ff]/60">Peringkat</p>
                <p className="text-xl font-black text-[#d6ff43] tabular-nums">#{instansiDetailObj.rank}</p>
              </div>
              <div className="rounded-xl bg-[#0b1536] p-3">
                <p className="text-[11px] text-[#dce5ff]/60">Elo</p>
                <p className="text-xl font-black text-[#fffdf8] tabular-nums">{instansiDetailObj.elo}</p>
              </div>
              <div className="rounded-xl bg-[#0b1536] p-3">
                <p className="text-[11px] text-[#dce5ff]/60">Akurasi</p>
                <p className="text-xl font-black text-[#d6ff43] tabular-nums">{instansiDetailObj.acc}%</p>
              </div>
            </div>
            {(() => {
              const h2h = state.headToHead[instansiDetailObj.code];
              return (
                <div className="rounded-2xl border border-[#243980] bg-[#0b1536] p-4 text-xs">
                  <p className="font-bold text-[#fffdf8]">Rekor Head-to-Head Kamu</p>
                  {h2h ? (
                    <p className="mt-1 text-[#dce5ff]/80 tabular-nums">
                      <strong className="text-[#d6ff43]">{h2h.wins} Menang</strong> ·{" "}
                      <strong className="text-[#ff8b80]">{h2h.losses} Kalah</strong> ·{" "}
                      <strong>{h2h.draws} Seri</strong>
                    </p>
                  ) : (
                    <p className="mt-1 text-[#dce5ff]/60">Belum pernah bertemu instansi ini.</p>
                  )}
                </div>
              );
            })()}
            <div className="flex flex-col gap-2">
              {instansiDetailObj.code === state.instansiCode ? (
                <button
                  type="button"
                  onClick={() => {
                    challengeOwnInstansiRef.current = true;
                    setChallengeOwnInstansi(true);
                    setSelectedInstansiDetail(null);
                    setActiveTab("main");
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#d6ff43] py-3 text-sm font-extrabold text-[#09112b] cursor-pointer"
                >
                  <Swords className="h-4 w-4" />
                  Lawan Instansi Sendiri
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const nextState: DuelState = {
                      ...stateRef.current,
                      instansiCode: instansiDetailObj.code,
                    };
                    setState(nextState);
                    stateRef.current = nextState;
                    setSelectedInstansiDetail(null);
                    void updatePlayerIdentityFields(nextState, {
                      instansiCode: instansiDetailObj.code,
                    }).then(() => {
                      indivLoadedRef.current = false;
                    });
                  }}
                  className="w-full rounded-2xl border border-[#243980] bg-[#0b1536] py-2.5 text-sm font-bold text-[#dce5ff] hover:border-[#d6ff43] cursor-pointer"
                >
                  Bela {instansiDetailObj.shortName}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* === MODAL: CARA MAIN & SISTEM ELO === */}
      {showHowToModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#243980] bg-[#101b42] p-6 shadow-2xl space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#fffdf8]">Cara Main &amp; Sistem Elo</h2>
              <button
                type="button"
                onClick={() => setShowHowToModal(false)}
                className="rounded-lg p-1 text-[#dce5ff]/70 hover:bg-[#162456] hover:text-[#fffdf8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-[#dce5ff]/85">
              <div className="rounded-2xl bg-[#0b1536] p-4">
                <p className="font-bold text-[#d6ff43]">1. Format Duel 1v1 &amp; Penentu Kemenangan</p>
                <p className="mt-1">
                  <strong>Standard:</strong> maks 45 detik/soal. <strong>HOTS:</strong> maks 90 detik/soal dengan{" "}
                  <strong>bonus +50% Elo</strong> saat menang. Setiap jawaban benar bernilai <strong>100 poin</strong> + hingga{" "}
                  <strong>50 poin bonus kecepatan</strong>. Pemenang ditentukan oleh <strong>total poin tertinggi</strong> (tie-breaker: jumlah benar terbanyak, lalu total waktu tercepat).
                </p>
              </div>
              <div className="rounded-2xl bg-[#0b1536] p-4">
                <p className="font-bold text-[#d6ff43]">2. Matchmaking Online &amp; Lawan Teman Live</p>
                <p className="mt-1">
                  <strong>Lawan Acak (Ranked)</strong> mencari pemain online setara secara bertahap (±150 hingga ±350 Elo), dan otomatis memasangkan rival setara jika antrean sedang sepi.{" "}
                  <strong>Lawan Teman (Unranked)</strong> menggunakan kode ruang atau link undangan untuk duel live 1v1.
                </p>
              </div>
              <div className="rounded-2xl bg-[#0b1536] p-4">
                <p className="font-bold text-[#d6ff43]">3. Sistem Elo &amp; Fair Play</p>
                <p className="mt-1">
                  Mulai dari <strong>1200 Elo</strong> (kalibrasi 20 duel pertama maks ±40, lalu stabil maks ±16). Saat duel Ranked berlangsung, <strong>pindah tab</strong> langsung menghitung soal salah dan keluar lebih awal terkena penalti <strong>2× Elo</strong>.
                </p>
              </div>
              <div className="rounded-2xl bg-[#0b1536] p-4">
                <p className="font-bold text-[#d6ff43]">4. 8 Tier Rating</p>
                <p className="mt-1">
                  Pemula (&lt;1100) · Dasar (1100) · Menengah (1200) · Kompeten (1300) · Andal (1400) · Ahli (1500) · Pakar (1600) · Utama (1700+)
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === MODAL: QUIT CONFIRMATION (Ranked 2x Penalty) === */}
      {showQuitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-[#e43d2f]/60 bg-[#101b42] p-6 text-center shadow-2xl space-y-4">
            <AlertTriangle className="mx-auto h-10 w-10 text-[#ff8b80]" />
            <h2 className="text-lg font-extrabold text-[#fffdf8]">Keluar dari duel?</h2>
            <p className="text-xs leading-relaxed text-[#dce5ff]/80">
              {isRankedMatch
                ? "Keluar di tengah duel Ranked dihitung kalah dan terkena penalti 2× penurunan Elo."
                : "Pertandingan Unranked ini akan berakhir tanpa mengubah Elo."}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowQuitModal(false)}
                className="rounded-xl bg-[#d6ff43] py-2.5 text-xs font-extrabold text-[#09112b] cursor-pointer"
              >
                Lanjut Main
              </button>
              <button
                type="button"
                onClick={handleConfirmForfeit}
                className="rounded-xl border border-[#e43d2f]/60 bg-[#e43d2f]/20 py-2.5 text-xs font-bold text-[#ff8b80] cursor-pointer"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === MODAL: INSTANSI PICKER & PROFIL === */}
      {showInstansiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-3xl border border-[#243980] bg-[#101b42] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#fffdf8]">Pilih Instansi &amp; Profil</h2>
              <button
                type="button"
                onClick={() => {
                  setShowInstansiModal(false);
                  setEditingNickname(false);
                }}
                className="rounded-lg p-1 text-[#dce5ff]/70 hover:bg-[#162456] hover:text-[#fffdf8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#243980] bg-[#0b1536] p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName ?? state.nickname}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 shrink-0 rounded-full border border-[#243980] object-cover"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#162456] text-xs font-black text-[#d6ff43]">
                    {(authUser.displayName ?? state.nickname).slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#d6ff43]">
                    Akun Google Tersinkron
                  </p>
                  <p className="truncate text-xs font-bold text-[#fffdf8]">
                    {authUser.email ?? authUser.displayName ?? "Pengguna Google"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void handleSignOut();
                }}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#e43d2f]/50 bg-[#e43d2f]/12 px-3 py-1.5 text-xs font-bold text-[#ff8b80] whitespace-nowrap hover:bg-[#e43d2f]/20 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar Akun
              </button>
            </div>

            <div className="mt-3 rounded-2xl border border-[#243980] bg-[#0b1536] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#dce5ff]/60">
                Nama panggilan
              </p>
              {editingNickname ? (
                <div className="mt-2 flex w-full items-center gap-2">
                  <input
                    value={nicknameDraft}
                    onChange={(e) => setNicknameDraft(e.target.value)}
                    maxLength={24}
                    className="min-w-0 flex-1 rounded-xl border border-[#243980] bg-[#101b42] px-3 py-2 text-sm text-[#fffdf8] focus:border-[#d6ff43] focus:outline-none"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveNickname();
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveNickname}
                    className="shrink-0 whitespace-nowrap rounded-xl bg-[#d6ff43] px-3.5 py-2 text-xs font-black text-[#09112b] cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              ) : (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-bold text-[#fffdf8]">
                    {state.nickname}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNicknameDraft(state.nickname);
                      setEditingNickname(true);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#162456] px-2.5 py-1 text-xs font-semibold text-[#d6ff43] cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    Ubah
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#dce5ff]/50" />
                <input
                  value={instansiSearch}
                  onChange={(e) => setInstansiSearch(e.target.value)}
                  placeholder="Cari kementerian / lembaga..."
                  className="w-full rounded-xl border border-[#243980] bg-[#0b1536] py-2 pl-9 pr-3 text-sm text-[#fffdf8] placeholder:text-[#dce5ff]/45 focus:border-[#d6ff43] focus:outline-none"
                />
              </div>
              <div className="flex gap-1 rounded-xl border border-[#243980] bg-[#0b1536] p-1">
                {(["Semua", "Kementerian", "Lembaga"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setInstansiGroupFilter(g)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      instansiGroupFilter === g
                        ? "bg-[#2143d8] text-[#fffdf8]"
                        : "text-[#dce5ff]/75 hover:text-[#fffdf8]"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto pr-1 space-y-1.5">
              {filteredInstansiModal.map((item) => {
                const active = item.code === state.instansiCode;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      const nextState: DuelState = {
                        ...stateRef.current,
                        instansiCode: item.code,
                      };
                      setState(nextState);
                      stateRef.current = nextState;
                      setShowInstansiModal(false);
                      void updatePlayerIdentityFields(nextState, {
                        instansiCode: item.code,
                      }).then(() => {
                        indivLoadedRef.current = false;
                      });
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[#d6ff43] bg-[#162456]"
                        : "border-[#243980]/60 bg-[#0b1536] hover:border-[#2143d8]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <InstansiBadge instansi={item} size="xs" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#fffdf8]">{item.shortName}</p>
                        <p className="truncate text-[11px] text-[#dce5ff]/60">
                          {item.name} · {item.group}
                        </p>
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[#d6ff43]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === MODAL: LAWAN TEMAN LIVE (UNRANKED) === */}
      {showFriendModal && (
        <LiveFriendModal
          difficulty={difficulty}
          selectedTopicLabel={selectedTopicLabel}
          pendingRoomCode={pendingRoomCode}
          codeInput={friendCodeInput}
          onCodeInputChange={(val) => {
            setFriendCodeInput(val);
            setFriendError(null);
          }}
          error={friendError}
          busy={friendBusy}
          onCreateRoom={() => {
            void handleCreateFriendRoom();
          }}
          onJoinRoom={(codeOrUrl) => {
            void handleJoinFriendRoom(codeOrUrl);
          }}
          onClose={() => {
            setShowFriendModal(false);
            setFriendError(null);
          }}
        />
      )}

      {/* === MODAL: PROFIL & RIWAYAT DUEL PEMAIN === */}
      {selectedPlayerProfile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPlayerProfileId(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#243980] bg-[#101b42] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#243980]/80 p-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <InstansiBadge instansi={selectedPlayerProfile.instansi} size="md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-extrabold text-[#fffdf8]">
                      {selectedPlayerProfile.nickname}
                    </h3>
                    {selectedPlayerProfile.isSelf && (
                      <span className="rounded-full bg-[#d6ff43] px-2 py-0.5 text-[10px] font-black text-[#09112b]">
                        Kamu
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-[#dce5ff]/70">
                    Peringkat #{selectedPlayerProfile.rank} · {selectedPlayerProfile.instansi.shortName} ·{" "}
                    <span className="text-[#d6ff43] font-semibold">
                      {selectedPlayerProfile.tier.name}
                    </span>
                  </p>
                  {selectedProfileRivalRecord && (
                    <p className="mt-0.5 truncate text-xs font-semibold text-[#d6ff43]/90 tabular-nums">
                      Rekormu lawan {selectedPlayerProfile.nickname}:{" "}
                      {formatRivalScore(selectedProfileRivalRecord)}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlayerProfileId(null)}
                aria-label="Tutup profil pemain"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#243980] bg-[#0b1536] text-[#dce5ff] transition-colors hover:border-[#d6ff43] hover:text-[#d6ff43] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Stats Summary */}
            <div className="border-b border-[#243980]/70 bg-[#0b1536]/60 px-5 py-4">
              <div className="grid grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-[#243980] bg-[#101b42] p-2.5 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#dce5ff]/55">
                    Elo
                  </p>
                  <p className="mt-0.5 text-lg font-black text-[#d6ff43] tabular-nums">
                    {selectedPlayerProfile.elo}
                  </p>
                </div>
                <div className="rounded-xl border border-[#243980] bg-[#101b42] p-2.5 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#dce5ff]/55">
                    Duel
                  </p>
                  <p className="mt-0.5 text-lg font-black text-[#fffdf8] tabular-nums">
                    {selectedPlayerProfile.gamesPlayed}
                  </p>
                </div>
                <div className="rounded-xl border border-[#243980] bg-[#101b42] p-2.5 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#dce5ff]/55">
                    Menang
                  </p>
                  <p className="mt-0.5 text-lg font-black text-[#fffdf8] tabular-nums">
                    {selectedPlayerProfile.winRatePct}%
                  </p>
                </div>
                <div className="rounded-xl border border-[#243980] bg-[#101b42] p-2.5 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#dce5ff]/55">
                    Akurasi
                  </p>
                  <p className="mt-0.5 text-lg font-black text-[#fffdf8] tabular-nums">
                    {selectedPlayerProfile.acc}%
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#dce5ff]/70">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Flame className="h-3.5 w-3.5 text-[#d6ff43]" />
                  Streak terbaik:{" "}
                  <strong className="text-[#fffdf8] tabular-nums">
                    {selectedPlayerProfile.bestStreak} menang beruntun
                  </strong>
                </span>
                <span className="tabular-nums">
                  {selectedPlayerProfile.wins}M · {selectedPlayerProfile.correctAnswers}/
                  {selectedPlayerProfile.totalQuestions} benar
                </span>
              </div>
            </div>

            {/* Match History Section */}
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#dce5ff]/75">
                <Swords className="h-3.5 w-3.5 text-[#d6ff43]" />
                Riwayat Duel
              </h4>
              {ghostHistoryLoading && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#dce5ff]/60">
                  <Loader2 className="h-3 w-3 animate-spin text-[#d6ff43]" />
                  Memuat terbaru...
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-5">
              {selectedProfileHistory === null ? (
                <div className="rounded-2xl border border-[#243980] bg-[#0b1536]/80 p-5 text-center">
                  <Shield className="mx-auto h-6 w-6 text-[#dce5ff]/45" />
                  <p className="mt-2 text-xs font-semibold text-[#fffdf8]">
                    Riwayat duel privat
                  </p>
                  <p className="mt-1 text-[11px] text-[#dce5ff]/65">
                    Detail riwayat pertandingan akun pemain lain dilindungi untuk menjaga privasi.
                  </p>
                </div>
              ) : selectedProfileHistory.length === 0 ? (
                <div className="rounded-2xl border border-[#243980] bg-[#0b1536]/80 p-5 text-center text-xs text-[#dce5ff]/65">
                  Belum ada riwayat duel yang tercatat.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedProfileHistory.map((m) => {
                    const oppInst = getInstansi(m.opponentInstansi);
                    const topicLabel =
                      m.topic === "campuran"
                        ? "Campuran"
                        : DUEL_TOPICS.find((t) => t.id === m.topic)?.label ?? m.topic;
                    const outcomeLabel =
                      m.outcome === "win" ? "MENANG" : m.outcome === "loss" ? "KALAH" : "SERI";
                    const outcomeBadgeClass =
                      m.outcome === "win"
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/35"
                        : m.outcome === "loss"
                        ? "bg-rose-500/20 text-rose-300 border-rose-400/35"
                        : "bg-amber-500/20 text-amber-200 border-amber-400/35";
                    return (
                      <div
                        key={m.id}
                        className="rounded-xl border border-[#243980]/80 bg-[#0b1536]/80 px-3.5 py-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-black tracking-wide ${outcomeBadgeClass}`}
                            >
                              {outcomeLabel}
                            </span>
                            <InstansiBadge instansi={oppInst} size="xs" />
                            <span className="truncate text-xs font-bold text-[#fffdf8]">
                              vs {m.opponentName}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] font-medium text-[#dce5ff]/55 tabular-nums">
                            {formatRelativeTimeAgo(m.timestamp)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#dce5ff]/70 tabular-nums">
                          <span>
                            {oppInst.shortName} · {m.difficulty === "hots" ? "HOTS" : "Standar"} ·{" "}
                            {topicLabel}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#fffdf8]">
                              {m.playerScore}-{m.opponentScore} ({m.playerPoints} vs {m.opponentPoints})
                            </span>
                            {m.isRanked && (
                              <span
                                className={`font-extrabold ${
                                  m.eloDelta > 0
                                    ? "text-emerald-300"
                                    : m.eloDelta < 0
                                    ? "text-rose-300"
                                    : "text-[#dce5ff]/70"
                                }`}
                              >
                                {m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta} Elo
                              </span>
                            )}
                            {m.isRanked && m.instansiDelta !== 0 && (
                              <span className="rounded bg-[#162456] px-1.5 py-0.5 text-[10px] font-bold text-[#d6ff43]">
                                Instansi {m.instansiDelta > 0 ? `+${m.instansiDelta}` : m.instansiDelta}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* === SHAREABLE DUEL RESULT CARD MODAL (WA / IG STORY) === */}
      {showShareModal && lastMatchSummary && opponent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={handleCloseShareModal}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#243980] bg-[#101b42] shadow-2xl animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#243980]/80 px-5 py-4">
              <div className="min-w-0">
                <h3 className="truncate text-base font-extrabold text-[#fffdf8]">
                  Kartu Hasil Duel
                </h3>
                <p className="text-xs text-[#dce5ff]/65">
                  Siap dibagikan ke WhatsApp Status atau IG Story
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseShareModal}
                aria-label="Tutup kartu hasil duel"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#243980] bg-[#0b1536] text-[#dce5ff] transition-colors hover:border-[#d6ff43] hover:text-[#d6ff43] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <div className="mx-auto flex aspect-[4/5] w-full max-w-[300px] items-center justify-center overflow-hidden rounded-2xl border border-[#243980] bg-[#08102a]">
                {shareCardLoading ? (
                  <div className="flex flex-col items-center gap-2 text-xs font-semibold text-[#dce5ff]/75">
                    <Loader2 className="h-6 w-6 animate-spin text-[#d6ff43]" />
                    <span>Menyiapkan kartu hasil...</span>
                  </div>
                ) : shareCardUrl ? (
                  <img
                    src={shareCardUrl}
                    alt={`Kartu hasil Duel TIU ${state.nickname} vs ${opponent.nickname}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <p className="px-4 text-center text-xs text-[#dce5ff]/65">
                    Pratinjau tidak tersedia. Gunakan salin teks di bawah.
                  </p>
                )}
              </div>

              {shareCardFeedback && (
                <p className="mt-3 text-center text-xs font-semibold text-[#d6ff43]">
                  {shareCardFeedback}
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-[#243980]/80 bg-[#0b1536]/60 px-5 py-4">
              <button
                type="button"
                disabled={shareCardLoading || !shareCardUrl}
                onClick={() => {
                  void handleNativeShareCard();
                }}
                className="btn-3d-lime flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#d6ff43] px-4 text-sm font-extrabold text-[#09112b] whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Share2 className="h-4 w-4" />
                Bagikan ke WA / IG
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={shareCardLoading || !shareCardUrl}
                  onClick={handleDownloadShareCard}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#243980] bg-[#101b42] px-3 text-xs font-bold text-[#fffdf8] transition-colors hover:border-[#d6ff43]/60 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5 text-[#d6ff43]" />
                  Unduh PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyShareText();
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#243980] bg-[#101b42] px-3 text-xs font-bold text-[#fffdf8] transition-colors hover:border-[#d6ff43]/60 whitespace-nowrap cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-[#d6ff43]" />
                  Salin Teks
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
