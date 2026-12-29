import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "./firebase";
import {
  createDefaultInstansiRatings,
  getInstansi,
  INSTANSI_LIST,
  INSTANSI_MAP,
  type DuelState,
  type InstansiRatingEntry,
  type MatchHistoryItem,
} from "./duel-instansi";
import { DUEL_TOPICS, type DuelDifficulty, type DuelTopicFilter } from "./duel-tiu-pool";

// =========================================================================
// TYPES (1:1 WITH firebase-blueprint.json & firestore.rules)
// =========================================================================

export interface PlayerSnapshot {
  playerId: string;
  nickname: string;
  instansiCode: string;
  elo: number;
}

export interface RoomAnswerRecord {
  key: string | null;
  isCorrect: boolean;
  timeMs: number;
  points: number;
  base: number;
  speedBonus: number;
  isFast: boolean;
  tabLeft: boolean;
  timedOut: boolean;
}

export interface RoomReaction {
  text: string;
  seq: number;
}

export type RoomStatus =
  | "waiting"
  | "ready"
  | "playing"
  | "finished"
  | "cancelled"
  | "forfeited";

export interface DuelRoomDoc {
  id: string;
  roomCode: string;
  mode: "ranked" | "friend";
  isRanked: boolean;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  seed: number;
  questionCount: number;
  status: RoomStatus;
  hostId: string;
  hostName: string;
  hostInstansi: string;
  hostElo: number;
  guestId: string;
  guestName: string;
  guestInstansi: string;
  guestElo: number;
  currentRound: number;
  roundStartedAtMs: number;
  hostAnswers: Record<string, RoomAnswerRecord>;
  guestAnswers: Record<string, RoomAnswerRecord>;
  hostReaction: RoomReaction;
  guestReaction: RoomReaction;
  hostRematch: boolean;
  guestRematch: boolean;
  rematchRoomId: string;
  forfeitedBy: string;
}

export interface MatchmakingTicketDoc {
  id: string;
  playerId: string;
  nickname: string;
  instansiCode: string;
  elo: number;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  status: "waiting" | "matched" | "cancelled";
  roomId: string;
  matchedBy: string;
  expiresAtMs: number;
}

export type RoomRole = "host" | "guest";
export type FirestoreCursor = QueryDocumentSnapshot<DocumentData> | null;

// =========================================================================
// DEFENSIVE PAYLOAD SANITIZERS (SYNCHRONIZED WITH firestore.rules)
// =========================================================================

const VALID_TOPICS = new Set<string>(DUEL_TOPICS.map((t) => t.id));
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const QUEUE_TTL_MS = 30_000;

function isMissingIndexError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return msg.includes("requires an index") || msg.includes("failed-precondition");
}

function getAuthenticatedUid(): string | null {
  return auth.currentUser?.uid ?? null;
}

export function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function sanitizeId(raw: string, fallbackPrefix = "id"): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  if (cleaned.length >= 3) return cleaned;
  return `${fallbackPrefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeNickname(raw: string): string {
  const trimmed = raw.trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : "PejuangSKD";
}

export function sanitizeInstansiCode(raw: string): string {
  return INSTANSI_MAP[raw] ? raw : "kemenkeu";
}

export function sanitizeTopic(raw: string): DuelTopicFilter {
  return VALID_TOPICS.has(raw) ? (raw as DuelTopicFilter) : "campuran";
}

export function sanitizeDifficulty(raw: string): DuelDifficulty {
  return raw === "hots" ? "hots" : "standard";
}

export function generateSeed(): number {
  return clampInt(Math.floor(Math.random() * 2_147_483_000) + 1, 1, 2_147_483_647);
}

export function generateFriendRoomCode(): string {
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return `TIU-${suffix}`;
}

export function normalizeFriendRoomCode(rawInput: string): string | null {
  let text = rawInput.trim();
  if (!text) return null;
  if (text.includes("ruang=")) {
    const idx = text.indexOf("ruang=");
    text = text.slice(idx + "ruang=".length).split("&")[0].split("#")[0];
  }
  const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length === 4) {
    return `TIU-${clean}`;
  }
  if (clean.length === 7 && clean.startsWith("TIU")) {
    return `TIU-${clean.slice(3)}`;
  }
  if (clean.length >= 4 && clean.length <= 12) {
    return clean;
  }
  return null;
}

export function roomCodeToDocId(normalizedCode: string): string {
  const compact = normalizedCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return `room_${compact}`;
}

function makeInitialRoomData(params: {
  roomCode: string;
  mode: "ranked" | "friend";
  isRanked: boolean;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  seed: number;
  status: "waiting" | "ready";
  host: PlayerSnapshot;
  guest: PlayerSnapshot | null;
}) {
  return {
    roomCode: params.roomCode.slice(0, 16),
    mode: params.mode,
    isRanked: params.isRanked,
    difficulty: sanitizeDifficulty(params.difficulty),
    topic: sanitizeTopic(params.topic),
    seed: clampInt(params.seed, 1, 2_147_483_647),
    questionCount: 5,
    status: params.status,
    hostId: sanitizeId(params.host.playerId, "g"),
    hostName: sanitizeNickname(params.host.nickname),
    hostInstansi: sanitizeInstansiCode(params.host.instansiCode),
    hostElo: clampInt(params.host.elo, 100, 4000),
    guestId: params.guest ? sanitizeId(params.guest.playerId, "g") : "",
    guestName: params.guest ? sanitizeNickname(params.guest.nickname) : "",
    guestInstansi: params.guest ? sanitizeInstansiCode(params.guest.instansiCode) : "",
    guestElo: params.guest ? clampInt(params.guest.elo, 100, 4000) : 0,
    currentRound: 0,
    roundStartedAtMs: Math.round(Date.now()),
    hostAnswers: {},
    guestAnswers: {},
    hostReaction: { text: "", seq: 0 },
    guestReaction: { text: "", seq: 0 },
    hostRematch: false,
    guestRematch: false,
    rematchRoomId: "",
    forfeitedBy: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildMutableProfileFields(state: DuelState) {
  const topicElos: Record<string, number> = {};
  for (const t of DUEL_TOPICS) {
    topicElos[t.id] = clampInt(state.topicElos[t.id] ?? 1200, 100, 4000);
  }
  const playedTopics = Array.from(
    new Set(state.playedTopics.filter((t) => VALID_TOPICS.has(t)))
  ).slice(0, 20);
  const achievements = Array.from(
    new Set(state.achievements.map((a) => String(a).slice(0, 32)))
  ).slice(0, 20);
  const headToHead: Record<string, { wins: number; losses: number; draws: number }> = {};
  for (const item of INSTANSI_LIST) {
    const h = state.headToHead[item.code];
    if (h) {
      headToHead[item.code] = {
        wins: clampInt(h.wins, 0, 100_000),
        losses: clampInt(h.losses, 0, 100_000),
        draws: clampInt(h.draws, 0, 100_000),
      };
    }
  }

  return {
    nickname: sanitizeNickname(state.nickname),
    instansiCode: sanitizeInstansiCode(state.instansiCode),
    elo: clampInt(state.elo, 100, 4000),
    gamesPlayed: clampInt(state.gamesPlayed, 0, 100_000),
    wins: clampInt(state.wins, 0, 100_000),
    draws: clampInt(state.draws, 0, 100_000),
    losses: clampInt(state.losses, 0, 100_000),
    totalCorrect: clampInt(state.totalCorrect, 0, 500_000),
    totalQuestions: clampInt(state.totalQuestions, 0, 500_000),
    currentStreak: clampInt(state.currentStreak, 0, 10_000),
    bestStreak: clampInt(state.bestStreak, 0, 10_000),
    topicElos,
    playedTopics,
    achievements,
    headToHead,
    daily: {
      dateKey: String(state.daily.dateKey).slice(0, 16),
      winStreakToday: clampInt(state.daily.winStreakToday, 0, 1000),
      winTwoStreakDone: Boolean(state.daily.winTwoStreakDone),
      hotsPlayedToday: clampInt(state.daily.hotsPlayedToday, 0, 1000),
      hotsDone: Boolean(state.daily.hotsDone),
      fourOfFiveDone: Boolean(state.daily.fourOfFiveDone),
    },
    weekly: {
      weekKey: String(state.weekly.weekKey).slice(0, 16),
      rightAnswers: clampInt(state.weekly.rightAnswers, 0, 100_000),
      rightAnswersDone: Boolean(state.weekly.rightAnswersDone),
    },
    updatedAt: serverTimestamp(),
  };
}

function buildHistoryDocPayload(uid: string, item: MatchHistoryItem) {
  const matchId = sanitizeId(item.id, "m");
  return {
    matchId,
    payload: {
      playerId: uid,
      matchId,
      timestamp: clampInt(item.timestamp, 1, Number.MAX_SAFE_INTEGER),
      difficulty: sanitizeDifficulty(item.difficulty),
      topic: sanitizeTopic(item.topic),
      isRanked: Boolean(item.isRanked),
      forfeited: Boolean(item.forfeited),
      matchMode: item.matchMode ?? (item.isRanked ? "online" : "friend"),
      playerInstansi: sanitizeInstansiCode(item.playerInstansi),
      opponentName: sanitizeNickname(item.opponentName),
      opponentInstansi: sanitizeInstansiCode(item.opponentInstansi),
      opponentElo: clampInt(item.opponentElo, 100, 4000),
      playerScore: clampInt(item.playerScore, 0, 5),
      opponentScore: clampInt(item.opponentScore, 0, 5),
      playerPoints: clampInt(item.playerPoints, 0, 750),
      opponentPoints: clampInt(item.opponentPoints, 0, 750),
      playerTimeMs: clampInt(item.playerTimeMs, 0, 600_000),
      opponentTimeMs: clampInt(item.opponentTimeMs, 0, 600_000),
      outcome: item.outcome,
      eloDelta: clampInt(item.eloDelta, -150, 150),
      instansiDelta: clampInt(item.instansiDelta, -30, 30),
      createdAt: serverTimestamp(),
    },
  };
}

// =========================================================================
// 1. RANKED ONLINE MATCHMAKING (SERVER-SIDE FILTERED QUERY + ATOMIC CLAIM)
// =========================================================================

async function tryClaimWaitingOpponent(params: {
  player: PlayerSnapshot;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  maxEloDiff: number;
  preferDifferentInstansi: boolean;
  myTicketId?: string;
}): Promise<{ roomId: string; role: RoomRole } | null> {
  const uid = getAuthenticatedUid();
  if (!uid) return null;

  const queuePath = "matchmaking_queue";
  const candidates: MatchmakingTicketDoc[] = [];
  const now = Date.now();
  const cleanDiff = sanitizeDifficulty(params.difficulty);
  const cleanTopic = sanitizeTopic(params.topic);

  const collectCandidates = (docs: QueryDocumentSnapshot<DocumentData>[]) => {
    for (const d of docs) {
      const data = d.data();
      if (
        data.status === "waiting" &&
        data.playerId !== uid &&
        data.difficulty === cleanDiff &&
        data.topic === cleanTopic &&
        typeof data.expiresAtMs === "number" &&
        data.expiresAtMs > now
      ) {
        const eloDiff = Math.abs((data.elo ?? 1200) - params.player.elo);
        if (eloDiff <= params.maxEloDiff) {
          candidates.push({
            id: d.id,
            playerId: String(data.playerId),
            nickname: String(data.nickname),
            instansiCode: String(data.instansiCode),
            elo: Number(data.elo ?? 1200),
            difficulty: cleanDiff,
            topic: cleanTopic,
            status: "waiting",
            roomId: String(data.roomId ?? ""),
            matchedBy: String(data.matchedBy ?? ""),
            expiresAtMs: Number(data.expiresAtMs),
          });
        }
      }
    }
  };

  try {
    // Composite-indexed server-side query (reads only matching live tickets, max 8)
    const indexedQuery = query(
      collection(db, queuePath),
      where("status", "==", "waiting"),
      where("difficulty", "==", cleanDiff),
      where("topic", "==", cleanTopic),
      where("expiresAtMs", ">", now),
      orderBy("expiresAtMs", "asc"),
      limit(8)
    );
    const snap = await getDocs(indexedQuery);
    collectCandidates(snap.docs);
  } catch (error) {
    if (isMissingIndexError(error)) {
      console.warn(
        "Matchmaking composite index not deployed yet; using bounded fallback query.",
        error
      );
      try {
        const fallbackQuery = query(
          collection(db, queuePath),
          where("status", "==", "waiting"),
          limit(10)
        );
        const snap = await getDocs(fallbackQuery);
        collectCandidates(snap.docs);
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, queuePath);
      }
    } else {
      handleFirestoreError(error, OperationType.LIST, queuePath);
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (params.preferDifferentInstansi) {
      const aDiffInst = a.instansiCode !== params.player.instansiCode ? 0 : 1;
      const bDiffInst = b.instansiCode !== params.player.instansiCode ? 0 : 1;
      if (aDiffInst !== bDiffInst) return aDiffInst - bDiffInst;
    }
    const aEloGap = Math.abs(a.elo - params.player.elo);
    const bEloGap = Math.abs(b.elo - params.player.elo);
    if (aEloGap !== bEloGap) return aEloGap - bEloGap;
    return a.expiresAtMs - b.expiresAtMs;
  });

  const cleanMe: PlayerSnapshot = {
    ...params.player,
    playerId: uid,
  };

  for (const target of candidates.slice(0, 3)) {
    const newRoomId = sanitizeId(
      `rk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      "rk"
    );
    const targetRef = doc(db, queuePath, target.id);
    const roomRef = doc(db, "duel_rooms", newRoomId);
    const myTicketRef = params.myTicketId ? doc(db, queuePath, params.myTicketId) : null;

    try {
      const claimed = await runTransaction(db, async (tx) => {
        const targetSnap = await tx.get(targetRef);
        if (!targetSnap.exists()) return false;
        const tData = targetSnap.data();
        if (
          tData.status !== "waiting" ||
          typeof tData.expiresAtMs !== "number" ||
          tData.expiresAtMs <= Date.now()
        ) {
          return false;
        }

        let deleteMyTicket = false;
        if (myTicketRef) {
          const mySnap = await tx.get(myTicketRef);
          if (mySnap.exists() && mySnap.data().status === "matched") {
            return false;
          }
          if (mySnap.exists() && mySnap.data().status === "waiting") {
            deleteMyTicket = true;
          }
        }

        const hostSnap: PlayerSnapshot = {
          playerId: String(tData.playerId),
          nickname: String(tData.nickname),
          instansiCode: String(tData.instansiCode),
          elo: clampInt(Number(tData.elo ?? 1200), 100, 4000),
        };

        tx.set(
          roomRef,
          makeInitialRoomData({
            roomCode: "",
            mode: "ranked",
            isRanked: true,
            difficulty: cleanDiff,
            topic: cleanTopic,
            seed: generateSeed(),
            status: "ready",
            host: hostSnap,
            guest: cleanMe,
          })
        );

        tx.update(targetRef, {
          status: "matched",
          roomId: newRoomId,
          matchedBy: uid,
          updatedAt: serverTimestamp(),
        });

        // Clean up our own waiting ticket atomically in the same transaction
        if (myTicketRef && deleteMyTicket) {
          tx.delete(myTicketRef);
        }

        return true;
      });

      if (claimed) {
        return { roomId: newRoomId, role: "guest" };
      }
    } catch {
      continue;
    }
  }

  return null;
}

export async function startRankedQueueSearch(params: {
  player: PlayerSnapshot;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
}): Promise<
  | { matched: true; roomId: string; role: RoomRole }
  | { matched: false; ticketId: string }
> {
  const uid = getAuthenticatedUid();
  if (!uid) {
    throw new Error("Autentikasi Google diperlukan untuk matchmaking online.");
  }

  const cleanPlayer: PlayerSnapshot = {
    playerId: uid,
    nickname: sanitizeNickname(params.player.nickname),
    instansiCode: sanitizeInstansiCode(params.player.instansiCode),
    elo: clampInt(params.player.elo, 100, 4000),
  };

  const instant = await tryClaimWaitingOpponent({
    player: cleanPlayer,
    difficulty: params.difficulty,
    topic: params.topic,
    maxEloDiff: 150,
    preferDifferentInstansi: true,
  });
  if (instant) {
    return { matched: true, roomId: instant.roomId, role: instant.role };
  }

  const ticketId = sanitizeId(
    `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    "q"
  );
  const ticketPath = `matchmaking_queue/${ticketId}`;
  try {
    await setDoc(doc(db, "matchmaking_queue", ticketId), {
      playerId: uid,
      nickname: cleanPlayer.nickname,
      instansiCode: cleanPlayer.instansiCode,
      elo: cleanPlayer.elo,
      difficulty: sanitizeDifficulty(params.difficulty),
      topic: sanitizeTopic(params.topic),
      status: "waiting",
      roomId: "",
      matchedBy: "",
      expiresAtMs: Math.round(Date.now() + QUEUE_TTL_MS),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ticketPath);
  }

  return { matched: false, ticketId };
}

export async function rescanRankedQueueWide(params: {
  player: PlayerSnapshot;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  myTicketId: string;
}): Promise<{ roomId: string; role: RoomRole } | null> {
  const uid = getAuthenticatedUid();
  if (!uid) return null;

  const cleanPlayer: PlayerSnapshot = {
    playerId: uid,
    nickname: sanitizeNickname(params.player.nickname),
    instansiCode: sanitizeInstansiCode(params.player.instansiCode),
    elo: clampInt(params.player.elo, 100, 4000),
  };

  return tryClaimWaitingOpponent({
    player: cleanPlayer,
    difficulty: params.difficulty,
    topic: params.topic,
    maxEloDiff: 350,
    preferDifferentInstansi: false,
    myTicketId: params.myTicketId,
  });
}

export function subscribeQueueTicket(
  ticketId: string,
  onMatched: (roomId: string) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const ticketPath = `matchmaking_queue/${ticketId}`;
  return onSnapshot(
    doc(db, "matchmaking_queue", ticketId),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.status === "matched" && typeof data.roomId === "string" && data.roomId.length >= 4) {
        onMatched(data.roomId);
      }
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.GET, ticketPath);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

// Single atomic delete when ticket is still waiting (eliminates redundant update + delete)
export async function cancelQueueTicket(ticketId: string): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid) return;
  const ref = doc(db, "matchmaking_queue", ticketId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.playerId === uid && data.status !== "matched") {
        tx.delete(ref);
      }
    });
  } catch {
    // Ignore benign cancellation races
  }
}

// =========================================================================
// 2. LIVE FRIEND ROOMS (DIRECT DOC ADDRESSING — ZERO COLLECTION LIST READS)
// =========================================================================

export async function createLiveFriendRoom(params: {
  host: PlayerSnapshot;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
}): Promise<{ roomId: string; roomCode: string }> {
  const uid = getAuthenticatedUid();
  if (!uid) {
    throw new Error("Masuk dengan Google terlebih dahulu untuk membuat ruang duel live.");
  }

  const cleanHost: PlayerSnapshot = {
    playerId: uid,
    nickname: sanitizeNickname(params.host.nickname),
    instansiCode: sanitizeInstansiCode(params.host.instansiCode),
    elo: clampInt(params.host.elo, 100, 4000),
  };

  for (let attempt = 0; attempt < 4; attempt++) {
    const roomCode = generateFriendRoomCode();
    const roomId = roomCodeToDocId(roomCode);
    const roomRef = doc(db, "duel_rooms", roomId);

    try {
      const created = await runTransaction(db, async (tx) => {
        const existingSnap = await tx.get(roomRef);
        if (existingSnap.exists()) return false;
        tx.set(
          roomRef,
          makeInitialRoomData({
            roomCode,
            mode: "friend",
            isRanked: false,
            difficulty: params.difficulty,
            topic: params.topic,
            seed: generateSeed(),
            status: "waiting",
            host: cleanHost,
            guest: null,
          })
        );
        return true;
      });

      if (created) {
        return { roomId, roomCode };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `duel_rooms/${roomId}`);
    }
  }

  throw new Error("Gagal membuat kode ruang unik. Silakan coba lagi.");
}

export async function joinLiveFriendRoom(params: {
  rawCodeOrUrl: string;
  guest: PlayerSnapshot;
}): Promise<{ ok: true; roomId: string; roomCode: string } | { ok: false; message: string }> {
  const uid = getAuthenticatedUid();
  if (!uid) {
    return { ok: false, message: "Masuk dengan Google terlebih dahulu untuk bergabung ke ruang live." };
  }

  const normalizedCode = normalizeFriendRoomCode(params.rawCodeOrUrl);
  if (!normalizedCode) {
    return { ok: false, message: "Format kode ruang tidak valid. Contoh: TIU-7K4M." };
  }

  const roomId = roomCodeToDocId(normalizedCode);
  const roomRef = doc(db, "duel_rooms", roomId);
  const cleanGuest: PlayerSnapshot = {
    playerId: uid,
    nickname: sanitizeNickname(params.guest.nickname),
    instansiCode: sanitizeInstansiCode(params.guest.instansiCode),
    elo: clampInt(params.guest.elo, 100, 4000),
  };

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        return { ok: false as const, message: `Ruang ${normalizedCode} tidak ditemukan.` };
      }
      const data = snap.data();
      if (data.status === "cancelled") {
        return { ok: false as const, message: "Ruang ini sudah dibatalkan oleh pembuatnya." };
      }
      if (data.hostId === uid) {
        return {
          ok: false as const,
          message: "Kamu tidak bisa bergabung ke ruang buatanmu sendiri dengan akun yang sama.",
        };
      }
      if (data.status !== "waiting" || (typeof data.guestId === "string" && data.guestId.length > 0)) {
        return { ok: false as const, message: "Ruang sudah penuh atau pertandingan sudah dimulai." };
      }

      tx.update(roomRef, {
        guestId: uid,
        guestName: cleanGuest.nickname,
        guestInstansi: cleanGuest.instansiCode,
        guestElo: cleanGuest.elo,
        status: "ready",
        roundStartedAtMs: Math.round(Date.now()),
        updatedAt: serverTimestamp(),
      });

      return {
        ok: true as const,
        roomId,
        roomCode: String(data.roomCode || normalizedCode),
      };
    });

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `duel_rooms/${roomId}`);
  }
}

export async function cancelLiveFriendRoom(roomId: string): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid) return;
  const roomRef = doc(db, "duel_rooms", roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.hostId === uid && data.status === "waiting") {
        tx.update(roomRef, {
          status: "cancelled",
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch {
    // Ignore benign cancel races
  }
}

// =========================================================================
// 3. ACTIVE LIVE DUEL ROOM SYNC (ANSWERS, ROUNDS, REACTIONS, FORFEIT, REMATCH)
// =========================================================================

function parseDuelRoomSnap(id: string, data: Record<string, unknown>): DuelRoomDoc {
  return {
    id,
    roomCode: String(data.roomCode ?? ""),
    mode: data.mode === "friend" ? "friend" : "ranked",
    isRanked: Boolean(data.isRanked),
    difficulty: sanitizeDifficulty(String(data.difficulty ?? "standard")),
    topic: sanitizeTopic(String(data.topic ?? "campuran")),
    seed: Number(data.seed ?? 1),
    questionCount: Number(data.questionCount ?? 5),
    status: (data.status as RoomStatus) ?? "waiting",
    hostId: String(data.hostId ?? ""),
    hostName: String(data.hostName ?? "Pemain 1"),
    hostInstansi: sanitizeInstansiCode(String(data.hostInstansi ?? "kemenkeu")),
    hostElo: Number(data.hostElo ?? 1200),
    guestId: String(data.guestId ?? ""),
    guestName: String(data.guestName ?? ""),
    guestInstansi: String(data.guestInstansi ?? ""),
    guestElo: Number(data.guestElo ?? 1200),
    currentRound: Number(data.currentRound ?? 0),
    roundStartedAtMs: Number(data.roundStartedAtMs ?? Date.now()),
    hostAnswers: (data.hostAnswers as Record<string, RoomAnswerRecord>) ?? {},
    guestAnswers: (data.guestAnswers as Record<string, RoomAnswerRecord>) ?? {},
    hostReaction: (data.hostReaction as RoomReaction) ?? { text: "", seq: 0 },
    guestReaction: (data.guestReaction as RoomReaction) ?? { text: "", seq: 0 },
    hostRematch: Boolean(data.hostRematch),
    guestRematch: Boolean(data.guestRematch),
    rematchRoomId: String(data.rematchRoomId ?? ""),
    forfeitedBy: String(data.forfeitedBy ?? ""),
  };
}

export function subscribeDuelRoom(
  roomId: string,
  onRoom: (room: DuelRoomDoc) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `duel_rooms/${roomId}`;
  return onSnapshot(
    doc(db, "duel_rooms", roomId),
    (snap) => {
      if (!snap.exists()) return;
      onRoom(parseDuelRoomSnap(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function submitLiveRoomAnswer(params: {
  roomId: string;
  role: RoomRole;
  roundIdx: number;
  answer: RoomAnswerRecord;
}): Promise<void> {
  if (!getAuthenticatedUid()) return;
  const fieldKey = params.role === "host" ? "hostAnswers" : "guestAnswers";
  const idxKey = String(clampInt(params.roundIdx, 0, 4));
  const path = `duel_rooms/${params.roomId}`;
  try {
    await updateDoc(doc(db, "duel_rooms", params.roomId), {
      [`${fieldKey}.${idxKey}`]: {
        key: params.answer.key,
        isCorrect: Boolean(params.answer.isCorrect),
        timeMs: clampInt(params.answer.timeMs, 0, 120_000),
        points: clampInt(params.answer.points, 0, 150),
        base: clampInt(params.answer.base, 0, 100),
        speedBonus: clampInt(params.answer.speedBonus, 0, 50),
        isFast: Boolean(params.answer.isFast),
        tabLeft: Boolean(params.answer.tabLeft),
        timedOut: Boolean(params.answer.timedOut),
      },
      status: "playing",
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn("submitLiveRoomAnswer skipped:", path, error);
  }
}

// Host-only intermediate round writes cut live room round writes by 50%
export async function advanceLiveRoomRound(params: {
  roomId: string;
  role: RoomRole;
  nextRound: number;
  finish?: boolean;
}): Promise<void> {
  if (!getAuthenticatedUid()) return;
  if (!params.finish && params.role !== "host") return;
  try {
    await updateDoc(doc(db, "duel_rooms", params.roomId), {
      status: params.finish ? "finished" : "playing",
      currentRound: clampInt(params.nextRound, 0, 5),
      roundStartedAtMs: Math.round(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Benign race if opponent already finalized the room
  }
}

export async function sendLiveRoomReaction(params: {
  roomId: string;
  role: RoomRole;
  text: string;
  seq: number;
}): Promise<void> {
  if (!getAuthenticatedUid()) return;
  const field = params.role === "host" ? "hostReaction" : "guestReaction";
  try {
    await updateDoc(doc(db, "duel_rooms", params.roomId), {
      [field]: {
        text: params.text.trim().slice(0, 32),
        seq: clampInt(params.seq, 1, 1_000_000),
      },
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if match just ended
  }
}

export async function forfeitLiveRoom(roomId: string): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid) return;
  try {
    await updateDoc(doc(db, "duel_rooms", roomId), {
      status: "forfeited",
      forfeitedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if already finished
  }
}

export async function requestLiveRematch(params: {
  roomId: string;
  role: RoomRole;
}): Promise<{ nextRoomId: string | null }> {
  const uid = getAuthenticatedUid();
  if (!uid) return { nextRoomId: null };

  const roomRef = doc(db, "duel_rooms", params.roomId);
  const newRoomId = sanitizeId(
    `rm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    "rm"
  );
  const newRoomRef = doc(db, "duel_rooms", newRoomId);

  try {
    const resultRoomId = await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return null;
      const data = snap.data();
      if (data.status !== "finished" && data.status !== "forfeited") return null;
      if (typeof data.rematchRoomId === "string" && data.rematchRoomId.length >= 4) {
        return data.rematchRoomId;
      }

      const nextHostReady = params.role === "host" ? true : Boolean(data.hostRematch);
      const nextGuestReady = params.role === "guest" ? true : Boolean(data.guestRematch);

      if (nextHostReady && nextGuestReady) {
        const hostSnap: PlayerSnapshot = {
          playerId: String(data.hostId),
          nickname: String(data.hostName),
          instansiCode: String(data.hostInstansi),
          elo: clampInt(Number(data.hostElo ?? 1200), 100, 4000),
        };
        const guestSnap: PlayerSnapshot = {
          playerId: String(data.guestId),
          nickname: String(data.guestName),
          instansiCode: String(data.guestInstansi),
          elo: clampInt(Number(data.guestElo ?? 1200), 100, 4000),
        };

        tx.set(
          newRoomRef,
          makeInitialRoomData({
            roomCode: "",
            mode: "friend",
            isRanked: false,
            difficulty: sanitizeDifficulty(String(data.difficulty)),
            topic: sanitizeTopic(String(data.topic)),
            seed: generateSeed(),
            status: "ready",
            host: hostSnap,
            guest: guestSnap,
          })
        );

        tx.update(roomRef, {
          hostRematch: true,
          guestRematch: true,
          rematchRoomId: newRoomId,
          updatedAt: serverTimestamp(),
        });

        return newRoomId;
      }

      tx.update(roomRef, {
        [params.role === "host" ? "hostRematch" : "guestRematch"]: true,
        updatedAt: serverTimestamp(),
      });

      return null;
    });

    return { nextRoomId: resultRoomId };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `duel_rooms/${params.roomId}`);
  }
}

// =========================================================================
// 4. GLOBAL INSTANSI LEADERBOARD (ON-DEMAND TOP-5 & CURSOR-PAGINATED READS)
// =========================================================================

function parseInstansiStatDoc(
  docSnap: QueryDocumentSnapshot<DocumentData> | { id: string; data: () => DocumentData | undefined }
): { code: string; entry: InstansiRatingEntry } | null {
  const data = docSnap.data();
  if (!data) return null;
  const code = String(data.code ?? docSnap.id);
  if (!INSTANSI_MAP[code]) return null;
  return {
    code,
    entry: {
      elo: clampInt(Number(data.elo ?? getInstansi(code).baseElo), 1000, 3000),
      matches: clampInt(Number(data.matches ?? 0), 0, 10_000_000),
      correctAnswers: clampInt(Number(data.correctAnswers ?? 0), 0, 50_000_000),
      totalQuestions: clampInt(Number(data.totalQuestions ?? 0), 0, 50_000_000),
    },
  };
}

// Reads ONLY Top 5 for Lobby sidebar (+ 1 single-doc get if user's instansi is outside Top 5)
export async function fetchLobbyTopInstansi(
  userInstansiCode: string
): Promise<Record<string, InstansiRatingEntry>> {
  if (!getAuthenticatedUid()) return {};
  const path = "instansi_stats";
  const updates: Record<string, InstansiRatingEntry> = {};

  try {
    const topQuery = query(
      collection(db, path),
      where("elo", ">=", 1000),
      orderBy("elo", "desc"),
      orderBy(documentId(), "asc"),
      limit(5)
    );
    const snap = await getDocs(topQuery);
    snap.forEach((docSnap) => {
      const parsed = parseInstansiStatDoc(docSnap);
      if (parsed) updates[parsed.code] = parsed.entry;
    });
  } catch (error) {
    if (isMissingIndexError(error)) {
      console.warn(
        "instansi_stats composite index not deployed yet; using bounded fallback query.",
        error
      );
      try {
        const fallbackQ = query(collection(db, path), where("elo", ">=", 1000), limit(5));
        const snap = await getDocs(fallbackQ);
        snap.forEach((docSnap) => {
          const parsed = parseInstansiStatDoc(docSnap);
          if (parsed) updates[parsed.code] = parsed.entry;
        });
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    } else {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  const cleanCode = sanitizeInstansiCode(userInstansiCode);
  if (!updates[cleanCode]) {
    try {
      const ownSnap = await getDoc(doc(db, path, cleanCode));
      if (ownSnap.exists()) {
        const parsed = parseInstansiStatDoc(ownSnap);
        if (parsed) updates[parsed.code] = parsed.entry;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `${path}/${cleanCode}`);
    }
  }

  return updates;
}

// Deterministic cursor-paginated leaderboard reads for the Peringkat tab (10 docs/page)
export async function fetchInstansiLeaderboardPage(params: {
  cursor: FirestoreCursor;
  pageSize?: number;
}): Promise<{
  entries: Record<string, InstansiRatingEntry>;
  fetchedCount: number;
  nextCursor: FirestoreCursor;
  hasMore: boolean;
}> {
  if (!getAuthenticatedUid()) {
    return { entries: {}, fetchedCount: 0, nextCursor: null, hasMore: false };
  }

  const path = "instansi_stats";
  const pageLimit = clampInt(params.pageSize ?? 10, 1, 15);
  const entries: Record<string, InstansiRatingEntry> = {};

  try {
    const constraints = [
      where("elo", ">=", 1000),
      orderBy("elo", "desc"),
      orderBy(documentId(), "asc"),
      ...(params.cursor ? [startAfter(params.cursor)] : []),
      limit(pageLimit),
    ];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    snap.forEach((docSnap) => {
      const parsed = parseInstansiStatDoc(docSnap);
      if (parsed) entries[parsed.code] = parsed.entry;
    });
    const lastDoc = snap.docs[snap.docs.length - 1] ?? null;
    return {
      entries,
      fetchedCount: snap.docs.length,
      nextCursor: lastDoc,
      hasMore: snap.docs.length === pageLimit,
    };
  } catch (error) {
    if (isMissingIndexError(error) && !params.cursor) {
      console.warn(
        "instansi_stats pagination index not deployed yet; using bounded fallback query.",
        error
      );
      try {
        const snap = await getDocs(
          query(collection(db, path), where("elo", ">=", 1000), limit(pageLimit))
        );
        snap.forEach((docSnap) => {
          const parsed = parseInstansiStatDoc(docSnap);
          if (parsed) entries[parsed.code] = parsed.entry;
        });
        return {
          entries,
          fetchedCount: snap.docs.length,
          nextCursor: null,
          hasMore: false,
        };
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// =========================================================================
// 5. OWNER-ONLY PLAYER PROFILE, LAZY PAGINATED HISTORY & ATOMIC MATCH COMMIT
// =========================================================================

// Single-doc read on sign-in (does NOT eagerly read match history subcollection)
export async function fetchPlayerProfileFromCloud(
  uid: string
): Promise<Partial<DuelState> | null> {
  const authedUid = getAuthenticatedUid();
  if (!authedUid || authedUid !== uid) return null;

  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, "players", uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      nickname: sanitizeNickname(String(d.nickname ?? "PejuangSKD")),
      instansiCode: sanitizeInstansiCode(String(d.instansiCode ?? "kemenkeu")),
      elo: clampInt(Number(d.elo ?? 1200), 100, 4000),
      gamesPlayed: clampInt(Number(d.gamesPlayed ?? 0), 0, 100_000),
      wins: clampInt(Number(d.wins ?? 0), 0, 100_000),
      draws: clampInt(Number(d.draws ?? 0), 0, 100_000),
      losses: clampInt(Number(d.losses ?? 0), 0, 100_000),
      totalCorrect: clampInt(Number(d.totalCorrect ?? 0), 0, 500_000),
      totalQuestions: clampInt(Number(d.totalQuestions ?? 0), 0, 500_000),
      currentStreak: clampInt(Number(d.currentStreak ?? 0), 0, 10_000),
      bestStreak: clampInt(Number(d.bestStreak ?? 0), 0, 10_000),
      topicElos: (d.topicElos as Record<string, number>) ?? undefined,
      playedTopics: Array.isArray(d.playedTopics) ? (d.playedTopics as string[]) : undefined,
      achievements: Array.isArray(d.achievements) ? (d.achievements as string[]) : undefined,
      headToHead:
        d.headToHead && typeof d.headToHead === "object"
          ? (d.headToHead as DuelState["headToHead"])
          : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function parseHistoryDoc(docSnap: QueryDocumentSnapshot<DocumentData>): MatchHistoryItem {
  const h = docSnap.data();
  return {
    id: String(h.matchId ?? docSnap.id),
    timestamp: Number(h.timestamp ?? 0),
    difficulty: sanitizeDifficulty(String(h.difficulty)),
    topic: sanitizeTopic(String(h.topic)),
    isRanked: Boolean(h.isRanked),
    forfeited: Boolean(h.forfeited),
    matchMode:
      h.matchMode === "online" || h.matchMode === "bot" || h.matchMode === "friend"
        ? h.matchMode
        : undefined,
    playerInstansi: sanitizeInstansiCode(String(h.playerInstansi)),
    opponentName: sanitizeNickname(String(h.opponentName)),
    opponentInstansi: sanitizeInstansiCode(String(h.opponentInstansi)),
    opponentElo: Number(h.opponentElo ?? 1200),
    playerScore: Number(h.playerScore ?? 0),
    opponentScore: Number(h.opponentScore ?? 0),
    playerPoints: Number(h.playerPoints ?? 0),
    opponentPoints: Number(h.opponentPoints ?? 0),
    playerTimeMs: Number(h.playerTimeMs ?? 0),
    opponentTimeMs: Number(h.opponentTimeMs ?? 0),
    outcome: h.outcome === "win" || h.outcome === "loss" ? h.outcome : "draw",
    eloDelta: Number(h.eloDelta ?? 0),
    instansiDelta: Number(h.instansiDelta ?? 0),
  };
}

// Lazy-loaded, server-ordered, cursor-paginated match history (10 items/page)
export async function fetchPlayerHistoryPage(params: {
  uid: string;
  cursor: FirestoreCursor;
  pageSize?: number;
}): Promise<{
  items: MatchHistoryItem[];
  nextCursor: FirestoreCursor;
  hasMore: boolean;
}> {
  const authedUid = getAuthenticatedUid();
  if (!authedUid || authedUid !== params.uid) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const pageLimit = clampInt(params.pageSize ?? 10, 1, 20);
  const path = `players/${params.uid}/history`;

  try {
    const constraints = [
      where("playerId", "==", params.uid),
      orderBy("timestamp", "desc"),
      orderBy(documentId(), "desc"),
      ...(params.cursor ? [startAfter(params.cursor)] : []),
      limit(pageLimit),
    ];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const items = snap.docs.map(parseHistoryDoc);
    const lastDoc = snap.docs[snap.docs.length - 1] ?? null;
    return {
      items,
      nextCursor: lastDoc,
      hasMore: snap.docs.length === pageLimit,
    };
  } catch (error) {
    if (isMissingIndexError(error) && !params.cursor) {
      console.warn(
        "Player history composite index not deployed yet; using bounded fallback query.",
        error
      );
      try {
        const snap = await getDocs(
          query(collection(db, path), where("playerId", "==", params.uid), limit(pageLimit))
        );
        const items = snap.docs.map(parseHistoryDoc).sort((a, b) => b.timestamp - a.timestamp);
        return { items, nextCursor: null, hasMore: false };
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Initial profile creation or full sync (used on sign-in / onboarding)
export async function syncPlayerProfileToCloud(state: DuelState): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid || !state.hasOnboarded) return;

  const ref = doc(db, "players", uid);
  const mutableFields = buildMutableProfileFields(state);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          playerId: uid,
          ...mutableFields,
          createdAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, mutableFields);
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `players/${uid}`);
  }
}

// Targeted partial update for nickname/instansi edits (avoids rewriting all 20 fields)
export async function updatePlayerIdentityFields(
  state: DuelState,
  patch: { nickname?: string; instansiCode?: string }
): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid || !state.hasOnboarded) return;

  const ref = doc(db, "players", uid);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.nickname !== undefined) {
    payload.nickname = sanitizeNickname(patch.nickname);
  }
  if (patch.instansiCode !== undefined) {
    payload.instansiCode = sanitizeInstansiCode(patch.instansiCode);
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    // If profile doc doesn't exist yet (e.g. brand-new Google account), create it cleanly
    const msg = error instanceof Error ? error.message.toLowerCase() : "";
    if (msg.includes("no document to update") || msg.includes("not-found")) {
      await syncPlayerProfileToCloud(state);
      return;
    }
    handleFirestoreError(error, OperationType.UPDATE, `players/${uid}`);
  }
}

export interface InstansiMatchDelta {
  instansiCode: string;
  eloDelta: number;
  isWin: boolean;
  correctAnswers: number;
  totalQuestions: number;
}

// Single atomic transaction batching profile update + history create + instansi_stats update(s)
export async function commitMatchCompletion(params: {
  state: DuelState;
  historyItem: MatchHistoryItem;
  instansiUpdates: InstansiMatchDelta[];
}): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid || !params.state.hasOnboarded) return;

  const playerRef = doc(db, "players", uid);
  const { matchId, payload: historyPayload } = buildHistoryDocPayload(uid, params.historyItem);
  const historyRef = doc(db, "players", uid, "history", matchId);
  const mutableFields = buildMutableProfileFields(params.state);

  // Deduplicate instansi updates by code (prevents double-writing same doc in one transaction)
  const dedupedInstansi: InstansiMatchDelta[] = [];
  const seenCodes = new Set<string>();
  for (const upd of params.instansiUpdates) {
    const code = sanitizeInstansiCode(upd.instansiCode);
    if (seenCodes.has(code)) continue;
    seenCodes.add(code);
    dedupedInstansi.push({ ...upd, instansiCode: code });
  }

  try {
    await runTransaction(db, async (tx) => {
      // 1. ALL reads first (Firestore transaction requirement)
      const playerSnap = await tx.get(playerRef);
      const instansiSnaps = await Promise.all(
        dedupedInstansi.map(async (upd) => ({
          upd,
          ref: doc(db, "instansi_stats", upd.instansiCode),
          snap: await tx.get(doc(db, "instansi_stats", upd.instansiCode)),
        }))
      );

      // 2. ALL writes atomically in one commit
      if (!playerSnap.exists()) {
        tx.set(playerRef, {
          playerId: uid,
          ...mutableFields,
          createdAt: serverTimestamp(),
        });
      } else {
        tx.update(playerRef, mutableFields);
      }

      tx.set(historyRef, historyPayload);

      for (const { upd, ref, snap } of instansiSnaps) {
        const code = upd.instansiCode;
        const clampedDelta = clampInt(upd.eloDelta, -25, 25);
        const correct = clampInt(upd.correctAnswers, 0, 5);
        const totalQ = clampInt(upd.totalQuestions, 0, 5);

        if (!snap.exists()) {
          const defaults = createDefaultInstansiRatings()[code];
          const baseMatches = defaults?.matches ?? 320;
          const baseCorrect = defaults?.correctAnswers ?? Math.round(baseMatches * 5 * 0.6);
          const baseTotalQ = defaults?.totalQuestions ?? baseMatches * 5;
          const baseElo = getInstansi(code).baseElo;
          tx.set(ref, {
            code,
            elo: clampInt(baseElo + clampedDelta, 1000, 3000),
            matches: clampInt(baseMatches + 1, 0, 10_000_000),
            wins: clampInt(Math.round(baseMatches * 0.5) + (upd.isWin ? 1 : 0), 0, 10_000_000),
            correctAnswers: clampInt(baseCorrect + correct, 0, 50_000_000),
            totalQuestions: clampInt(baseTotalQ + totalQ, 0, 50_000_000),
            updatedAt: serverTimestamp(),
          });
        } else {
          const cur = snap.data();
          const curElo = clampInt(Number(cur.elo ?? getInstansi(code).baseElo), 1000, 3000);
          const curMatches = clampInt(Number(cur.matches ?? 0), 0, 10_000_000);
          const curWins = clampInt(Number(cur.wins ?? 0), 0, 10_000_000);
          const curCorrect = clampInt(Number(cur.correctAnswers ?? 0), 0, 50_000_000);
          const curTotalQ = clampInt(Number(cur.totalQuestions ?? 0), 0, 50_000_000);
          tx.update(ref, {
            elo: clampInt(curElo + clampedDelta, 1000, 3000),
            matches: clampInt(curMatches + 1, 0, 10_000_000),
            wins: clampInt(curWins + (upd.isWin ? 1 : 0), 0, 10_000_000),
            correctAnswers: clampInt(curCorrect + correct, 0, 50_000_000),
            totalQuestions: clampInt(curTotalQ + totalQ, 0, 50_000_000),
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `players/${uid}`);
  }
}
