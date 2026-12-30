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
  createDefaultDaily,
  createDefaultWeekly,
  INSTANSI_MAP,
  type DuelState,
  type HeadToHeadRecord,
  type IndividualRankEntry,
  type InstansiRatingEntry,
  type MatchHistoryItem,
} from "./duel-instansi";
import {
  getGhostBaselineStats,
  getGhostDerivedInstansiRatings,
  isGhostPlayerId,
  type GhostStatsEntry,
} from "./ghost-ledger";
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

function resolveArenaPlayerId(fallbackPlayerId?: string): string {
  const uid = getAuthenticatedUid();
  if (uid) return uid;
  return sanitizeId(fallbackPlayerId ?? "", "g");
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

// =========================================================================
// 1. RANKED ONLINE MATCHMAKING (SERVER-SIDE FILTERED QUERY + ATOMIC CLAIM)
// =========================================================================

async function tryClaimWaitingOpponent(params: {
  player: PlayerSnapshot;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  maxEloDiff: number;
  preferDifferentInstansi: boolean;
  targetInstansiCode?: string | null;
  myTicketId?: string;
}): Promise<{ roomId: string; role: RoomRole } | null> {
  const playerId = resolveArenaPlayerId(params.player.playerId);

  const queuePath = "matchmaking_queue";
  const candidates: MatchmakingTicketDoc[] = [];
  const now = Date.now();
  const cleanDiff = sanitizeDifficulty(params.difficulty);
  const cleanTopic = sanitizeTopic(params.topic);
  const targetCode =
    params.targetInstansiCode && INSTANSI_MAP[params.targetInstansiCode]
      ? params.targetInstansiCode
      : null;

  const collectCandidates = (docs: QueryDocumentSnapshot<DocumentData>[]) => {
    for (const d of docs) {
      const data = d.data();
      if (
        data.status === "waiting" &&
        data.playerId !== playerId &&
        data.difficulty === cleanDiff &&
        data.topic === cleanTopic &&
        (!targetCode || String(data.instansiCode) === targetCode) &&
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
    playerId,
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
          matchedBy: playerId,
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
  targetInstansiCode?: string | null;
}): Promise<
  | { matched: true; roomId: string; role: RoomRole }
  | { matched: false; ticketId: string }
> {
  const playerId = resolveArenaPlayerId(params.player.playerId);

  const cleanPlayer: PlayerSnapshot = {
    playerId,
    nickname: sanitizeNickname(params.player.nickname),
    instansiCode: sanitizeInstansiCode(params.player.instansiCode),
    elo: clampInt(params.player.elo, 100, 4000),
  };

  const targetCode =
    params.targetInstansiCode && INSTANSI_MAP[params.targetInstansiCode]
      ? params.targetInstansiCode
      : null;

  const instant = await tryClaimWaitingOpponent({
    player: cleanPlayer,
    difficulty: params.difficulty,
    topic: params.topic,
    maxEloDiff: targetCode ? 350 : 150,
    preferDifferentInstansi: !targetCode,
    targetInstansiCode: targetCode,
  });
  if (instant) {
    return { matched: true, roomId: instant.roomId, role: instant.role };
  }

  // Jika memilih instansi lawan spesifik, jangan buka tiket publik agar tidak
  // ter-claim oleh pemain dari instansi berbeda.
  if (targetCode) {
    return { matched: false, ticketId: "" };
  }

  const ticketId = sanitizeId(
    `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    "q"
  );
  const ticketPath = `matchmaking_queue/${ticketId}`;
  try {
    await setDoc(doc(db, "matchmaking_queue", ticketId), {
      playerId,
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
  myTicketId?: string;
  targetInstansiCode?: string | null;
}): Promise<{ roomId: string; role: RoomRole } | null> {
  const playerId = resolveArenaPlayerId(params.player.playerId);

  const cleanPlayer: PlayerSnapshot = {
    playerId,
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
    targetInstansiCode: params.targetInstansiCode,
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
  const ref = doc(db, "matchmaking_queue", ticketId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.status !== "matched") {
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
  const hostId = resolveArenaPlayerId(params.host.playerId);

  const cleanHost: PlayerSnapshot = {
    playerId: hostId,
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
  const guestId = resolveArenaPlayerId(params.guest.playerId);

  const normalizedCode = normalizeFriendRoomCode(params.rawCodeOrUrl);
  if (!normalizedCode) {
    return { ok: false, message: "Format kode ruang tidak valid. Contoh: TIU-7K4M." };
  }

  const roomId = roomCodeToDocId(normalizedCode);
  const roomRef = doc(db, "duel_rooms", roomId);
  const cleanGuest: PlayerSnapshot = {
    playerId: guestId,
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
      if (data.hostId === guestId) {
        return {
          ok: false as const,
          message: "Kamu tidak bisa bergabung ke ruang buatanmu sendiri di perangkat yang sama.",
        };
      }
      if (data.status !== "waiting" || (typeof data.guestId === "string" && data.guestId.length > 0)) {
        return { ok: false as const, message: "Ruang sudah penuh atau pertandingan sudah dimulai." };
      }

      tx.update(roomRef, {
        guestId,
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
  const roomRef = doc(db, "duel_rooms", roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.status === "waiting") {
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

export async function forfeitLiveRoom(roomId: string, playerId?: string): Promise<void> {
  const activeId = resolveArenaPlayerId(playerId);
  try {
    await updateDoc(doc(db, "duel_rooms", roomId), {
      status: "forfeited",
      forfeitedBy: activeId,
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
      elo: clampInt(
        Number(data.elo ?? getGhostDerivedInstansiRatings()[code]?.elo ?? 1500),
        1000,
        3000
      ),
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
// 5. OWNER-ONLY CLOUD PROFILE, HISTORY & ATOMIC MATCH COMMIT
// =========================================================================

function sanitizeTopicElos(raw: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw || {})) {
    if (count >= 20) break;
    if (!VALID_TOPICS.has(k)) continue;
    out[k] = clampInt(Number(v ?? 1200), 100, 4000);
    count++;
  }
  return out;
}

function sanitizeHeadToHead(raw: Record<string, HeadToHeadRecord>): Record<string, HeadToHeadRecord> {
  const out: Record<string, HeadToHeadRecord> = {};
  let count = 0;
  for (const [code, rec] of Object.entries(raw || {})) {
    if (count >= 30) break;
    if (!INSTANSI_MAP[code] || !rec || typeof rec !== "object") continue;
    out[code] = {
      wins: clampInt(Number(rec.wins ?? 0), 0, 1_000_000),
      losses: clampInt(Number(rec.losses ?? 0), 0, 1_000_000),
      draws: clampInt(Number(rec.draws ?? 0), 0, 1_000_000),
    };
    count++;
  }
  return out;
}

function buildMutableProfileFields(state: DuelState) {
  const playedTopics = Array.from(
    new Set((state.playedTopics || []).filter((t) => typeof t === "string" && VALID_TOPICS.has(t)))
  ).slice(0, 20);
  const achievements = Array.from(
    new Set((state.achievements || []).filter((a) => typeof a === "string" && a.length > 0 && a.length <= 40))
  ).slice(0, 30);

  const daily = state.daily ?? createDefaultDaily();
  const weekly = state.weekly ?? createDefaultWeekly();

  return {
    nickname: sanitizeNickname(state.nickname),
    instansiCode: sanitizeInstansiCode(state.instansiCode),
    elo: clampInt(state.elo, 100, 4000),
    gamesPlayed: clampInt(state.gamesPlayed, 0, 1_000_000),
    wins: clampInt(state.wins, 0, 1_000_000),
    draws: clampInt(state.draws, 0, 1_000_000),
    losses: clampInt(state.losses, 0, 1_000_000),
    totalCorrect: clampInt(state.totalCorrect, 0, 5_000_000),
    totalQuestions: clampInt(state.totalQuestions, 0, 5_000_000),
    currentStreak: clampInt(state.currentStreak, 0, 1_000_000),
    bestStreak: clampInt(state.bestStreak, 0, 1_000_000),
    topicElos: sanitizeTopicElos(state.topicElos),
    playedTopics,
    achievements,
    headToHead: sanitizeHeadToHead(state.headToHead),
    daily: {
      dateKey: String(daily.dateKey || "").slice(0, 16),
      winStreakToday: clampInt(daily.winStreakToday, 0, 1000),
      winTwoStreakDone: Boolean(daily.winTwoStreakDone),
      hotsPlayedToday: clampInt(daily.hotsPlayedToday, 0, 1000),
      hotsDone: Boolean(daily.hotsDone),
      fourOfFiveDone: Boolean(daily.fourOfFiveDone),
    },
    weekly: {
      weekKey: String(weekly.weekKey || "").slice(0, 16),
      rightAnswers: clampInt(weekly.rightAnswers, 0, 100_000),
      rightAnswersDone: Boolean(weekly.rightAnswersDone),
    },
  };
}

function buildHistoryDocPayload(uid: string, item: MatchHistoryItem) {
  const matchId = sanitizeId(item.id, "m");
  const mode =
    item.matchMode === "online" || item.matchMode === "friend" || item.matchMode === "bot"
      ? item.matchMode
      : item.isRanked
      ? "online"
      : "friend";
  const outcome =
    item.outcome === "win" || item.outcome === "loss" || item.outcome === "draw"
      ? item.outcome
      : "draw";
  return {
    matchId,
    payload: {
      playerId: uid,
      matchId,
      timestamp: clampInt(Number(item.timestamp || Date.now()), 1, 9_999_999_999_999),
      difficulty: sanitizeDifficulty(item.difficulty),
      topic: sanitizeTopic(item.topic),
      isRanked: Boolean(item.isRanked),
      forfeited: Boolean(item.forfeited),
      matchMode: mode,
      playerInstansi: sanitizeInstansiCode(item.playerInstansi),
      opponentName: sanitizeNickname(item.opponentName),
      opponentInstansi: sanitizeInstansiCode(item.opponentInstansi),
      opponentElo: clampInt(item.opponentElo, 100, 4000),
      playerScore: clampInt(item.playerScore, 0, 5),
      opponentScore: clampInt(item.opponentScore, 0, 5),
      playerPoints: clampInt(item.playerPoints, 0, 1000),
      opponentPoints: clampInt(item.opponentPoints, 0, 1000),
      playerTimeMs: clampInt(item.playerTimeMs, 0, 600_000),
      opponentTimeMs: clampInt(item.opponentTimeMs, 0, 600_000),
      outcome,
      eloDelta: clampInt(item.eloDelta, -200, 200),
      instansiDelta: clampInt(item.instansiDelta, -50, 50),
      createdAt: serverTimestamp(),
    },
  };
}

function parseHistoryDoc(
  docSnap: QueryDocumentSnapshot<DocumentData>
): MatchHistoryItem | null {
  const d = docSnap.data();
  if (!d) return null;
  const outcome =
    d.outcome === "win" || d.outcome === "loss" || d.outcome === "draw" ? d.outcome : "draw";
  const matchMode =
    d.matchMode === "online" || d.matchMode === "friend" || d.matchMode === "bot"
      ? d.matchMode
      : undefined;
  return {
    id: String(d.matchId ?? docSnap.id),
    timestamp: Number(d.timestamp ?? Date.now()),
    difficulty: sanitizeDifficulty(String(d.difficulty ?? "standard")),
    topic: sanitizeTopic(String(d.topic ?? "campuran")),
    isRanked: Boolean(d.isRanked),
    forfeited: Boolean(d.forfeited),
    matchMode,
    playerInstansi: sanitizeInstansiCode(String(d.playerInstansi ?? "kemenkeu")),
    opponentName: sanitizeNickname(String(d.opponentName ?? "Lawan")),
    opponentInstansi: sanitizeInstansiCode(String(d.opponentInstansi ?? "kemenkeu")),
    opponentElo: clampInt(Number(d.opponentElo ?? 1200), 100, 4000),
    playerScore: clampInt(Number(d.playerScore ?? 0), 0, 5),
    opponentScore: clampInt(Number(d.opponentScore ?? 0), 0, 5),
    playerPoints: clampInt(Number(d.playerPoints ?? 0), 0, 1000),
    opponentPoints: clampInt(Number(d.opponentPoints ?? 0), 0, 1000),
    playerTimeMs: clampInt(Number(d.playerTimeMs ?? 0), 0, 600_000),
    opponentTimeMs: clampInt(Number(d.opponentTimeMs ?? 0), 0, 600_000),
    outcome,
    eloDelta: clampInt(Number(d.eloDelta ?? 0), -200, 200),
    instansiDelta: clampInt(Number(d.instansiDelta ?? 0), -50, 50),
  };
}

// 1-doc profile fetch on Google Sign-In (does NOT eagerly read history subcollection)
export async function fetchPlayerProfileFromCloud(
  uid: string
): Promise<Partial<DuelState> | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, "players", uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      nickname: sanitizeNickname(String(d.nickname ?? "Pejuang SKD")),
      instansiCode: sanitizeInstansiCode(String(d.instansiCode ?? "kemenkeu")),
      elo: clampInt(Number(d.elo ?? 1200), 100, 4000),
      gamesPlayed: clampInt(Number(d.gamesPlayed ?? 0), 0, 1_000_000),
      wins: clampInt(Number(d.wins ?? 0), 0, 1_000_000),
      draws: clampInt(Number(d.draws ?? 0), 0, 1_000_000),
      losses: clampInt(Number(d.losses ?? 0), 0, 1_000_000),
      totalCorrect: clampInt(Number(d.totalCorrect ?? 0), 0, 5_000_000),
      totalQuestions: clampInt(Number(d.totalQuestions ?? 0), 0, 5_000_000),
      currentStreak: clampInt(Number(d.currentStreak ?? 0), 0, 1_000_000),
      bestStreak: clampInt(Number(d.bestStreak ?? 0), 0, 1_000_000),
      topicElos: sanitizeTopicElos((d.topicElos as Record<string, number>) ?? {}),
      playedTopics: Array.isArray(d.playedTopics)
        ? d.playedTopics.filter((t): t is string => typeof t === "string").slice(0, 20)
        : [],
      achievements: Array.isArray(d.achievements)
        ? d.achievements.filter((a): a is string => typeof a === "string").slice(0, 30)
        : [],
      headToHead: sanitizeHeadToHead((d.headToHead as Record<string, HeadToHeadRecord>) ?? {}),
      daily:
        d.daily && typeof d.daily === "object"
          ? {
              ...createDefaultDaily(),
              ...(d.daily as Partial<DuelState["daily"]>),
            }
          : createDefaultDaily(),
      weekly:
        d.weekly && typeof d.weekly === "object"
          ? {
              ...createDefaultWeekly(),
              ...(d.weekly as Partial<DuelState["weekly"]>),
            }
          : createDefaultWeekly(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// Create or sync cloud profile (plus optional automatic Guest progress & recent history migration)
export async function syncPlayerProfileToCloud(
  state: DuelState,
  initialHistoryToMigrate: MatchHistoryItem[] = []
): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid) return;

  const profileRef = doc(db, "players", uid);
  const leaderboardRef = doc(db, "player_leaderboard", uid);
  const fields = buildMutableProfileFields(state);

  try {
    await runTransaction(db, async (tx) => {
      const [profileSnap, lbSnap] = await Promise.all([
        tx.get(profileRef),
        tx.get(leaderboardRef),
      ]);

      if (!profileSnap.exists()) {
        tx.set(profileRef, {
          playerId: uid,
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Migrate up to 10 most recent local Guest matches on initial account creation
        const seenMatchIds = new Set<string>();
        for (const item of initialHistoryToMigrate.slice(0, 10)) {
          const { matchId, payload } = buildHistoryDocPayload(uid, item);
          if (seenMatchIds.has(matchId)) continue;
          seenMatchIds.add(matchId);
          tx.set(doc(db, "players", uid, "history", matchId), payload);
        }
      } else {
        tx.update(profileRef, {
          ...fields,
          updatedAt: serverTimestamp(),
        });
      }

      const cappedGames = clampInt(fields.gamesPlayed, 0, 5000);
      const cappedWins = clampInt(fields.wins, 0, cappedGames);
      const cappedTotalQ = clampInt(fields.totalQuestions, 0, 5_000_000);
      const cappedCorrect = clampInt(fields.totalCorrect, 0, cappedTotalQ);

      if (!lbSnap.exists()) {
        tx.set(leaderboardRef, {
          playerId: uid,
          nickname: fields.nickname,
          instansiCode: fields.instansiCode,
          elo: clampInt(fields.elo, 100, 2500),
          gamesPlayed: cappedGames,
          wins: cappedWins,
          correctAnswers: cappedCorrect,
          totalQuestions: cappedTotalQ,
          bestStreak: fields.bestStreak,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(leaderboardRef, {
          nickname: fields.nickname,
          instansiCode: fields.instansiCode,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `players/${uid}`);
  }
}

// Targeted identity-only update (nickname / instansiCode) on both players & player_leaderboard
export async function updatePlayerIdentityFields(
  state: DuelState,
  patch: { nickname?: string; instansiCode?: string }
): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid) return;

  const nickname = sanitizeNickname(patch.nickname ?? state.nickname);
  const instansiCode = sanitizeInstansiCode(patch.instansiCode ?? state.instansiCode);
  const profileRef = doc(db, "players", uid);
  const leaderboardRef = doc(db, "player_leaderboard", uid);

  try {
    await runTransaction(db, async (tx) => {
      const [profileSnap, lbSnap] = await Promise.all([
        tx.get(profileRef),
        tx.get(leaderboardRef),
      ]);

      if (!profileSnap.exists()) {
        const fields = buildMutableProfileFields({ ...state, nickname, instansiCode });
        tx.set(profileRef, {
          playerId: uid,
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(profileRef, {
          nickname,
          instansiCode,
          updatedAt: serverTimestamp(),
        });
      }

      if (!lbSnap.exists()) {
        const games = clampInt(state.gamesPlayed, 0, 5000);
        const totalQ = clampInt(state.totalQuestions, 0, 5_000_000);
        tx.set(leaderboardRef, {
          playerId: uid,
          nickname,
          instansiCode,
          elo: clampInt(state.elo, 100, 2500),
          gamesPlayed: games,
          wins: clampInt(state.wins, 0, games),
          correctAnswers: clampInt(state.totalCorrect, 0, totalQ),
          totalQuestions: totalQ,
          bestStreak: clampInt(state.bestStreak, 0, 1_000_000),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(leaderboardRef, {
          nickname,
          instansiCode,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${uid}`);
  }
}

// Lazy-loaded paginated match history fetch (10 docs/page when opening Statistik tab)
export async function fetchPlayerHistoryPage(params: {
  uid: string;
  cursor: FirestoreCursor;
  pageSize?: number;
}): Promise<{
  items: MatchHistoryItem[];
  nextCursor: FirestoreCursor;
  hasMore: boolean;
}> {
  const path = `players/${params.uid}/history`;
  const pageLimit = clampInt(params.pageSize ?? 10, 1, 20);

  try {
    const constraints = [
      where("playerId", "==", params.uid),
      orderBy("timestamp", "desc"),
      orderBy(documentId(), "desc"),
      ...(params.cursor ? [startAfter(params.cursor)] : []),
      limit(pageLimit),
    ];
    const snap = await getDocs(query(collection(db, "players", params.uid, "history"), ...constraints));
    const items: MatchHistoryItem[] = [];
    snap.forEach((docSnap) => {
      const parsed = parseHistoryDoc(docSnap);
      if (parsed) items.push(parsed);
    });
    const lastDoc = snap.docs[snap.docs.length - 1] ?? null;
    return {
      items,
      nextCursor: lastDoc,
      hasMore: snap.docs.length === pageLimit,
    };
  } catch (error) {
    if (isMissingIndexError(error) && !params.cursor) {
      console.warn(
        "history composite index not deployed yet; using bounded fallback query.",
        error
      );
      try {
        const snap = await getDocs(
          query(
            collection(db, "players", params.uid, "history"),
            where("playerId", "==", params.uid),
            limit(pageLimit)
          )
        );
        const items: MatchHistoryItem[] = [];
        snap.forEach((docSnap) => {
          const parsed = parseHistoryDoc(docSnap);
          if (parsed) items.push(parsed);
        });
        items.sort((a, b) => b.timestamp - a.timestamp);
        return {
          items,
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

export interface InstansiMatchDelta {
  instansiCode: string;
  eloDelta: number;
  isWin: boolean;
  correctAnswers: number;
  totalQuestions: number;
}

export interface GhostMatchOutcomeUpdate {
  ghostId: string;
  matchId: string;
  timestamp: number;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  isRanked: boolean;
  forfeited: boolean;
  opponentName: string;
  opponentInstansi: string;
  opponentElo: number;
  ghostScore: number;
  opponentScore: number;
  totalQuestions: number;
  ghostPoints: number;
  opponentPoints: number;
  ghostTimeMs: number;
  opponentTimeMs: number;
  outcome: "win" | "draw" | "loss";
  eloDelta: number;
  instansiDelta: number;
}

// Single atomic transaction: profile + history + player_leaderboard + ghost_stats/history + deduplicated instansi_stats
export async function commitMatchCompletion(params: {
  state: DuelState;
  historyItem: MatchHistoryItem;
  instansiUpdates: InstansiMatchDelta[];
  ghostUpdate?: GhostMatchOutcomeUpdate | null;
}): Promise<void> {
  const uid = getAuthenticatedUid();
  if (!uid) return;

  const dedupedInstansi: InstansiMatchDelta[] = [];
  const seenCodes = new Set<string>();
  for (const upd of params.instansiUpdates) {
    const code = sanitizeInstansiCode(upd.instansiCode);
    if (seenCodes.has(code)) continue;
    seenCodes.add(code);
    dedupedInstansi.push({ ...upd, instansiCode: code });
  }

  const validGhostUpdate =
    params.ghostUpdate && isGhostPlayerId(params.ghostUpdate.ghostId)
      ? params.ghostUpdate
      : null;
  const ghostBaseline = validGhostUpdate
    ? getGhostBaselineStats(validGhostUpdate.ghostId)
    : null;

  const profileRef = doc(db, "players", uid);
  const leaderboardRef = doc(db, "player_leaderboard", uid);
  const { matchId, payload: historyPayload } = buildHistoryDocPayload(uid, params.historyItem);
  const historyRef = doc(db, "players", uid, "history", matchId);
  const ghostRef =
    validGhostUpdate && ghostBaseline
      ? doc(db, "ghost_stats", validGhostUpdate.ghostId)
      : null;
  const ghostMatchId = validGhostUpdate
    ? sanitizeId(validGhostUpdate.matchId, "gm")
    : "";
  const ghostHistoryRef =
    validGhostUpdate && ghostBaseline
      ? doc(db, "ghost_stats", validGhostUpdate.ghostId, "history", ghostMatchId)
      : null;
  const profileFields = buildMutableProfileFields(params.state);

  try {
    await runTransaction(db, async (tx) => {
      const [profileSnap, lbSnap, ghostSnap, ...instansiSnaps] = await Promise.all([
        tx.get(profileRef),
        tx.get(leaderboardRef),
        ghostRef ? tx.get(ghostRef) : Promise.resolve(null),
        ...dedupedInstansi.map(async (upd) => ({
          upd,
          ref: doc(db, "instansi_stats", upd.instansiCode),
          snap: await tx.get(doc(db, "instansi_stats", upd.instansiCode)),
        })),
      ]);

      // 1. Update or create owner profile
      if (!profileSnap.exists()) {
        tx.set(profileRef, {
          playerId: uid,
          ...profileFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(profileRef, {
          ...profileFields,
          updatedAt: serverTimestamp(),
        });
      }

      // 2. Append immutable match history document
      tx.set(historyRef, historyPayload);

      // 3. Upsert individual player leaderboard (strictly respecting single-match delta caps)
      if (!lbSnap.exists()) {
        const cappedGames = clampInt(profileFields.gamesPlayed, 0, 5000);
        const cappedTotalQ = clampInt(profileFields.totalQuestions, 0, 5_000_000);
        tx.set(leaderboardRef, {
          playerId: uid,
          nickname: profileFields.nickname,
          instansiCode: profileFields.instansiCode,
          elo: clampInt(profileFields.elo, 100, 2500),
          gamesPlayed: cappedGames,
          wins: clampInt(profileFields.wins, 0, cappedGames),
          correctAnswers: clampInt(profileFields.totalCorrect, 0, cappedTotalQ),
          totalQuestions: cappedTotalQ,
          bestStreak: profileFields.bestStreak,
          updatedAt: serverTimestamp(),
        });
      } else {
        const cur = lbSnap.data();
        const curElo = clampInt(Number(cur.elo ?? 1200), 100, 4000);
        const curGames = clampInt(Number(cur.gamesPlayed ?? 0), 0, 1_000_000);
        const curWins = clampInt(Number(cur.wins ?? 0), 0, curGames);
        const curTotalQ = clampInt(Number(cur.totalQuestions ?? 0), 0, 5_000_000);
        const curCorrect = clampInt(Number(cur.correctAnswers ?? 0), 0, curTotalQ);
        const curStreak = clampInt(Number(cur.bestStreak ?? 0), 0, 1_000_000);

        const nextElo = clampInt(
          profileFields.elo,
          Math.max(100, curElo - 60),
          Math.min(4000, curElo + 60)
        );
        const nextGames = clampInt(profileFields.gamesPlayed, curGames, curGames + 1);
        const nextWins = clampInt(profileFields.wins, curWins, Math.min(nextGames, curWins + 1));
        const nextTotalQ = clampInt(profileFields.totalQuestions, curTotalQ, curTotalQ + 5);
        const nextCorrect = clampInt(
          profileFields.totalCorrect,
          curCorrect,
          Math.min(nextTotalQ, curCorrect + 5)
        );
        const nextStreak = clampInt(profileFields.bestStreak, curStreak, curStreak + 1);

        tx.update(leaderboardRef, {
          nickname: profileFields.nickname,
          instansiCode: profileFields.instansiCode,
          elo: nextElo,
          gamesPlayed: nextGames,
          wins: nextWins,
          correctAnswers: nextCorrect,
          totalQuestions: nextTotalQ,
          bestStreak: nextStreak,
          updatedAt: serverTimestamp(),
        });
      }

      // 4. Record symmetrical outcome for the ghost player globally (ghost_stats + history)
      if (validGhostUpdate && ghostBaseline && ghostRef && ghostHistoryRef) {
        const gDelta = clampInt(validGhostUpdate.eloDelta, -60, 60);
        const gScore = clampInt(validGhostUpdate.ghostScore, 0, 5);
        const gTotalQ = clampInt(validGhostUpdate.totalQuestions, gScore, 5);
        const gOutcome =
          validGhostUpdate.outcome === "win" ||
          validGhostUpdate.outcome === "loss" ||
          validGhostUpdate.outcome === "draw"
            ? validGhostUpdate.outcome
            : "draw";

        if (!ghostSnap || !ghostSnap.exists()) {
          const initGames = clampInt(ghostBaseline.gamesPlayed + 1, 1, 50);
          const initWins = clampInt(
            ghostBaseline.wins + (gOutcome === "win" ? 1 : 0),
            0,
            initGames
          );
          const initDraws = clampInt(
            ghostBaseline.draws + (gOutcome === "draw" ? 1 : 0),
            0,
            initGames
          );
          const initLosses = clampInt(
            ghostBaseline.losses + (gOutcome === "loss" ? 1 : 0),
            0,
            initGames
          );
          const initTotalQ = clampInt(ghostBaseline.totalQuestions + gTotalQ, 0, 5_000_000);
          const initCorrect = clampInt(ghostBaseline.correctAnswers + gScore, 0, initTotalQ);
          const initStreak =
            gOutcome === "win"
              ? ghostBaseline.currentStreak + 1
              : gOutcome === "loss"
              ? 0
              : ghostBaseline.currentStreak;
          const initBest = Math.max(ghostBaseline.bestStreak, initStreak);

          tx.set(ghostRef, {
            ghostId: validGhostUpdate.ghostId,
            nickname: sanitizeNickname(ghostBaseline.nickname),
            instansiCode: sanitizeInstansiCode(ghostBaseline.instansiCode),
            elo: clampInt(ghostBaseline.elo + gDelta, 800, 2200),
            gamesPlayed: initGames,
            wins: initWins,
            draws: initDraws,
            losses: initLosses,
            correctAnswers: initCorrect,
            totalQuestions: initTotalQ,
            currentStreak: clampInt(initStreak, 0, 1_000_000),
            bestStreak: clampInt(initBest, 0, 1_000_000),
            updatedAt: serverTimestamp(),
          });
        } else {
          const cur = ghostSnap.data();
          const curElo = clampInt(Number(cur.elo ?? ghostBaseline.elo), 100, 4000);
          const curGames = clampInt(Number(cur.gamesPlayed ?? ghostBaseline.gamesPlayed), 0, 1_000_000);
          const curWins = clampInt(Number(cur.wins ?? 0), 0, curGames);
          const curDraws = clampInt(Number(cur.draws ?? 0), 0, curGames);
          const curLosses = clampInt(Number(cur.losses ?? 0), 0, curGames);
          const curTotalQ = clampInt(Number(cur.totalQuestions ?? 0), 0, 5_000_000);
          const curCorrect = clampInt(Number(cur.correctAnswers ?? 0), 0, curTotalQ);
          const curStreak = clampInt(Number(cur.currentStreak ?? 0), 0, 1_000_000);
          const curBest = clampInt(Number(cur.bestStreak ?? 0), 0, 1_000_000);

          const nextGames = clampInt(curGames + 1, curGames, curGames + 1);
          const nextWins = clampInt(curWins + (gOutcome === "win" ? 1 : 0), curWins, Math.min(nextGames, curWins + 1));
          const nextDraws = clampInt(curDraws + (gOutcome === "draw" ? 1 : 0), curDraws, Math.min(nextGames, curDraws + 1));
          const nextLosses = clampInt(curLosses + (gOutcome === "loss" ? 1 : 0), curLosses, Math.min(nextGames, curLosses + 1));
          const nextTotalQ = clampInt(curTotalQ + gTotalQ, curTotalQ, curTotalQ + 5);
          const nextCorrect = clampInt(curCorrect + gScore, curCorrect, Math.min(nextTotalQ, curCorrect + 5));
          const nextStreak =
            gOutcome === "win"
              ? clampInt(curStreak + 1, 0, curStreak + 1)
              : gOutcome === "loss"
              ? 0
              : curStreak;
          const nextBest = clampInt(Math.max(curBest, nextStreak), curBest, curBest + 1);

          tx.update(ghostRef, {
            elo: clampInt(curElo + gDelta, Math.max(100, curElo - 60), Math.min(4000, curElo + 60)),
            gamesPlayed: nextGames,
            wins: nextWins,
            draws: nextDraws,
            losses: nextLosses,
            correctAnswers: nextCorrect,
            totalQuestions: nextTotalQ,
            currentStreak: nextStreak,
            bestStreak: nextBest,
            updatedAt: serverTimestamp(),
          });
        }

        tx.set(ghostHistoryRef, {
          ghostId: validGhostUpdate.ghostId,
          matchId: ghostMatchId,
          timestamp: clampInt(Number(validGhostUpdate.timestamp || Date.now()), 1, 9_999_999_999_999),
          difficulty: sanitizeDifficulty(validGhostUpdate.difficulty),
          topic: sanitizeTopic(validGhostUpdate.topic),
          isRanked: Boolean(validGhostUpdate.isRanked),
          forfeited: Boolean(validGhostUpdate.forfeited),
          ghostInstansi: sanitizeInstansiCode(ghostBaseline.instansiCode),
          opponentId: uid,
          opponentName: sanitizeNickname(validGhostUpdate.opponentName),
          opponentInstansi: sanitizeInstansiCode(validGhostUpdate.opponentInstansi),
          opponentElo: clampInt(validGhostUpdate.opponentElo, 100, 4000),
          ghostScore: gScore,
          opponentScore: clampInt(validGhostUpdate.opponentScore, 0, 5),
          ghostPoints: clampInt(validGhostUpdate.ghostPoints, 0, 1000),
          opponentPoints: clampInt(validGhostUpdate.opponentPoints, 0, 1000),
          ghostTimeMs: clampInt(validGhostUpdate.ghostTimeMs, 0, 600_000),
          opponentTimeMs: clampInt(validGhostUpdate.opponentTimeMs, 0, 600_000),
          outcome: gOutcome,
          eloDelta: clampInt(validGhostUpdate.eloDelta, -200, 200),
          instansiDelta: clampInt(validGhostUpdate.instansiDelta, -50, 50),
          createdAt: serverTimestamp(),
        });
      }

      // 5. Update deduplicated instansi_stats (Ranked cross-instansi matches)
      const ghostDerivedInstansi = getGhostDerivedInstansiRatings();
      for (const { upd, ref, snap } of instansiSnaps) {
        const code = upd.instansiCode;
        const clampedDelta = clampInt(upd.eloDelta, -25, 25);
        const correct = clampInt(upd.correctAnswers, 0, 5);
        const totalQ = clampInt(upd.totalQuestions, 0, 5);

        if (!snap.exists()) {
          const defaults = ghostDerivedInstansi[code];
          const baseElo = defaults?.elo ?? 1500;
          const baseMatches = defaults?.matches ?? 0;
          const baseWins = defaults?.wins ?? 0;
          const baseCorrect = defaults?.correctAnswers ?? 0;
          const baseTotalQ = defaults?.totalQuestions ?? 0;
          tx.set(ref, {
            code,
            elo: clampInt(baseElo + clampedDelta, 1000, 3000),
            matches: clampInt(baseMatches + 1, 0, 10_000_000),
            wins: clampInt(baseWins + (upd.isWin ? 1 : 0), 0, 10_000_000),
            correctAnswers: clampInt(baseCorrect + correct, 0, 50_000_000),
            totalQuestions: clampInt(baseTotalQ + totalQ, 0, 50_000_000),
            updatedAt: serverTimestamp(),
          });
        } else {
          const cur = snap.data();
          const curElo = clampInt(Number(cur.elo ?? ghostDerivedInstansi[code]?.elo ?? 1500), 1000, 3000);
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

// =========================================================================
// 6. GLOBAL INDIVIDUAL PLAYER LEADERBOARD (AUTH-BOUND)
// =========================================================================

function parsePlayerLeaderboardDoc(
  docSnap: QueryDocumentSnapshot<DocumentData> | { id: string; data: () => DocumentData | undefined }
): IndividualRankEntry | null {
  const data = docSnap.data();
  if (!data) return null;
  const playerId = sanitizeId(String(data.playerId ?? docSnap.id), "g");
  const nickname = sanitizeNickname(String(data.nickname ?? "Pejuang SKD"));
  const instansiCode = sanitizeInstansiCode(String(data.instansiCode ?? "kemenkeu"));
  const elo = clampInt(Number(data.elo ?? 1200), 100, 4000);
  const gamesPlayed = clampInt(Number(data.gamesPlayed ?? 0), 0, 1_000_000);
  const wins = clampInt(Number(data.wins ?? 0), 0, gamesPlayed);
  const totalQuestions = clampInt(Number(data.totalQuestions ?? 0), 0, 5_000_000);
  const correctAnswers = clampInt(Number(data.correctAnswers ?? 0), 0, totalQuestions);
  const bestStreak = clampInt(Number(data.bestStreak ?? 0), 0, 1_000_000);
  return {
    playerId,
    nickname,
    instansiCode,
    elo,
    gamesPlayed,
    wins,
    correctAnswers,
    totalQuestions,
    bestStreak,
  };
}

export async function syncPlayerLeaderboardProfile(params: {
  playerId?: string;
  nickname: string;
  instansiCode: string;
  elo: number;
  gamesPlayed: number;
  wins: number;
  correctAnswers: number;
  totalQuestions: number;
  bestStreak: number;
}): Promise<boolean> {
  const uid = getAuthenticatedUid();
  if (!uid) return false;
  const cleanName = sanitizeNickname(params.nickname);
  const cleanInstansi = sanitizeInstansiCode(params.instansiCode);
  const desiredElo = clampInt(params.elo, 100, 4000);
  const desiredGames = clampInt(params.gamesPlayed, 0, 1_000_000);
  const desiredWins = clampInt(params.wins, 0, desiredGames);
  const desiredTotalQ = clampInt(params.totalQuestions, 0, 5_000_000);
  const desiredCorrect = clampInt(params.correctAnswers, 0, desiredTotalQ);
  const desiredStreak = clampInt(params.bestStreak, 0, 1_000_000);

  const ref = doc(db, "player_leaderboard", uid);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        const cappedGames = clampInt(desiredGames, 0, 5000);
        tx.set(ref, {
          playerId: uid,
          nickname: cleanName,
          instansiCode: cleanInstansi,
          elo: clampInt(desiredElo, 100, 2500),
          gamesPlayed: cappedGames,
          wins: clampInt(desiredWins, 0, cappedGames),
          correctAnswers: desiredCorrect,
          totalQuestions: desiredTotalQ,
          bestStreak: desiredStreak,
          updatedAt: serverTimestamp(),
        });
      } else {
        const cur = snap.data();
        const curElo = clampInt(Number(cur.elo ?? 1200), 100, 4000);
        const curGames = clampInt(Number(cur.gamesPlayed ?? 0), 0, 1_000_000);
        const curWins = clampInt(Number(cur.wins ?? 0), 0, curGames);
        const curTotalQ = clampInt(Number(cur.totalQuestions ?? 0), 0, 5_000_000);
        const curCorrect = clampInt(Number(cur.correctAnswers ?? 0), 0, curTotalQ);
        const curStreak = clampInt(Number(cur.bestStreak ?? 0), 0, 1_000_000);

        const nextElo = clampInt(desiredElo, Math.max(100, curElo - 60), Math.min(4000, curElo + 60));
        const nextGames = clampInt(desiredGames, curGames, curGames + 1);
        const nextWins = clampInt(desiredWins, curWins, Math.min(nextGames, curWins + 1));
        const nextTotalQ = clampInt(desiredTotalQ, curTotalQ, curTotalQ + 5);
        const nextCorrect = clampInt(desiredCorrect, curCorrect, Math.min(nextTotalQ, curCorrect + 5));
        const nextStreak = clampInt(desiredStreak, curStreak, curStreak + 1);

        tx.update(ref, {
          nickname: cleanName,
          instansiCode: cleanInstansi,
          elo: nextElo,
          gamesPlayed: nextGames,
          wins: nextWins,
          correctAnswers: nextCorrect,
          totalQuestions: nextTotalQ,
          bestStreak: nextStreak,
          updatedAt: serverTimestamp(),
        });
      }
    });
    return true;
  } catch {
    return false;
  }
}

export async function fetchIndividualLeaderboardPage(params: {
  cursor: FirestoreCursor;
  pageSize?: number;
}): Promise<{
  entries: IndividualRankEntry[];
  nextCursor: FirestoreCursor;
  hasMore: boolean;
  synced: boolean;
}> {
  const path = "player_leaderboard";
  const pageLimit = clampInt(params.pageSize ?? 20, 1, 25);

  try {
    const constraints = [
      where("elo", ">=", 100),
      orderBy("elo", "desc"),
      orderBy(documentId(), "asc"),
      ...(params.cursor ? [startAfter(params.cursor)] : []),
      limit(pageLimit),
    ];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const entries: IndividualRankEntry[] = [];
    snap.forEach((docSnap) => {
      const parsed = parsePlayerLeaderboardDoc(docSnap);
      if (parsed) entries.push(parsed);
    });
    const lastDoc = snap.docs[snap.docs.length - 1] ?? null;
    return {
      entries,
      nextCursor: lastDoc,
      hasMore: snap.docs.length === pageLimit,
      synced: true,
    };
  } catch (error) {
    if (isMissingIndexError(error) && !params.cursor) {
      try {
        const snap = await getDocs(
          query(collection(db, path), where("elo", ">=", 100), limit(pageLimit))
        );
        const entries: IndividualRankEntry[] = [];
        snap.forEach((docSnap) => {
          const parsed = parsePlayerLeaderboardDoc(docSnap);
          if (parsed) entries.push(parsed);
        });
        return {
          entries,
          nextCursor: null,
          hasMore: false,
          synced: true,
        };
      } catch {
        return { entries: [], nextCursor: null, hasMore: false, synced: false };
      }
    }
    return { entries: [], nextCursor: null, hasMore: false, synced: false };
  }
}

// =========================================================================
// 7. GLOBAL EVOLVING GHOST PLAYER STATS & LAZY CLOUD HISTORY
// =========================================================================

function parseGhostStatDoc(
  docSnap: QueryDocumentSnapshot<DocumentData>
): GhostStatsEntry | null {
  const data = docSnap.data();
  if (!data) return null;
  const ghostId = String(data.ghostId ?? docSnap.id);
  if (!isGhostPlayerId(ghostId)) return null;
  const baseline = getGhostBaselineStats(ghostId);
  const gamesPlayed = clampInt(Number(data.gamesPlayed ?? baseline?.gamesPlayed ?? 0), 0, 1_000_000);
  const wins = clampInt(Number(data.wins ?? baseline?.wins ?? 0), 0, gamesPlayed);
  const draws = clampInt(Number(data.draws ?? baseline?.draws ?? 0), 0, gamesPlayed);
  const losses = clampInt(Number(data.losses ?? baseline?.losses ?? 0), 0, gamesPlayed);
  const totalQuestions = clampInt(Number(data.totalQuestions ?? baseline?.totalQuestions ?? 0), 0, 5_000_000);
  const correctAnswers = clampInt(Number(data.correctAnswers ?? baseline?.correctAnswers ?? 0), 0, totalQuestions);
  const currentStreak = clampInt(Number(data.currentStreak ?? baseline?.currentStreak ?? 0), 0, 1_000_000);
  const bestStreak = clampInt(Number(data.bestStreak ?? baseline?.bestStreak ?? 0), 0, 1_000_000);
  return {
    playerId: ghostId,
    ghostId,
    nickname: sanitizeNickname(String(data.nickname ?? baseline?.nickname ?? "PejuangSKD")),
    instansiCode: sanitizeInstansiCode(String(data.instansiCode ?? baseline?.instansiCode ?? "kemenkeu")),
    elo: clampInt(Number(data.elo ?? baseline?.elo ?? 1200), 100, 4000),
    gamesPlayed,
    wins,
    draws,
    losses,
    correctAnswers,
    totalQuestions,
    currentStreak,
    bestStreak,
    isSeed: true,
    isGhost: true,
  };
}

function parseGhostHistoryDoc(
  docSnap: QueryDocumentSnapshot<DocumentData>
): MatchHistoryItem | null {
  const d = docSnap.data();
  if (!d) return null;
  const outcome =
    d.outcome === "win" || d.outcome === "loss" || d.outcome === "draw" ? d.outcome : "draw";
  return {
    id: String(d.matchId ?? docSnap.id),
    timestamp: Number(d.timestamp ?? Date.now()),
    difficulty: sanitizeDifficulty(String(d.difficulty ?? "standard")),
    topic: sanitizeTopic(String(d.topic ?? "campuran")),
    isRanked: Boolean(d.isRanked),
    forfeited: Boolean(d.forfeited),
    matchMode: "online",
    playerInstansi: sanitizeInstansiCode(String(d.ghostInstansi ?? "kemenkeu")),
    opponentName: sanitizeNickname(String(d.opponentName ?? "Pejuang SKD")),
    opponentInstansi: sanitizeInstansiCode(String(d.opponentInstansi ?? "kemenkeu")),
    opponentElo: clampInt(Number(d.opponentElo ?? 1200), 100, 4000),
    playerScore: clampInt(Number(d.ghostScore ?? 0), 0, 5),
    opponentScore: clampInt(Number(d.opponentScore ?? 0), 0, 5),
    playerPoints: clampInt(Number(d.ghostPoints ?? 0), 0, 1000),
    opponentPoints: clampInt(Number(d.opponentPoints ?? 0), 0, 1000),
    playerTimeMs: clampInt(Number(d.ghostTimeMs ?? 0), 0, 600_000),
    opponentTimeMs: clampInt(Number(d.opponentTimeMs ?? 0), 0, 600_000),
    outcome,
    eloDelta: clampInt(Number(d.eloDelta ?? 0), -200, 200),
    instansiDelta: clampInt(Number(d.instansiDelta ?? 0), -50, 50),
  };
}

export async function fetchGhostStatsAll(): Promise<Record<string, GhostStatsEntry>> {
  const path = "ghost_stats";
  const result: Record<string, GhostStatsEntry> = {};

  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where("elo", ">=", 100),
        orderBy("elo", "desc"),
        orderBy(documentId(), "asc"),
        limit(100)
      )
    );
    snap.forEach((docSnap) => {
      const parsed = parseGhostStatDoc(docSnap);
      if (parsed) result[parsed.ghostId] = parsed;
    });
    return result;
  } catch (error) {
    if (isMissingIndexError(error)) {
      try {
        const snap = await getDocs(
          query(collection(db, path), where("elo", ">=", 100), limit(100))
        );
        snap.forEach((docSnap) => {
          const parsed = parseGhostStatDoc(docSnap);
          if (parsed) result[parsed.ghostId] = parsed;
        });
        return result;
      } catch {
        return result;
      }
    }
    return result;
  }
}

export async function fetchGhostHistoryCloud(ghostId: string): Promise<MatchHistoryItem[]> {
  if (!isGhostPlayerId(ghostId)) return [];
  const items: MatchHistoryItem[] = [];

  try {
    const snap = await getDocs(
      query(
        collection(db, "ghost_stats", ghostId, "history"),
        where("ghostId", "==", ghostId),
        orderBy("timestamp", "desc"),
        orderBy(documentId(), "desc"),
        limit(15)
      )
    );
    snap.forEach((docSnap) => {
      const parsed = parseGhostHistoryDoc(docSnap);
      if (parsed) items.push(parsed);
    });
    return items;
  } catch (error) {
    if (isMissingIndexError(error)) {
      try {
        const snap = await getDocs(
          query(
            collection(db, "ghost_stats", ghostId, "history"),
            where("ghostId", "==", ghostId),
            limit(15)
          )
        );
        snap.forEach((docSnap) => {
          const parsed = parseGhostHistoryDoc(docSnap);
          if (parsed) items.push(parsed);
        });
        items.sort((a, b) => b.timestamp - a.timestamp);
        return items;
      } catch {
        return items;
      }
    }
    return items;
  }
}

// =========================================================================
// 8. ACTIVE REAL PLAYER COUNT (ZERO EXTRA WRITES, BOUNDED READS)
// =========================================================================

export async function fetchActiveRealPlayerCount(): Promise<number> {
  const activeUids = new Set<string>();
  const myUid = getAuthenticatedUid();
  if (myUid) activeUids.add(myUid);

  const now = Date.now();
  const recentCutoffMs = now - 10 * 60 * 1000;

  const [queueSnap, lbSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, "matchmaking_queue"),
        where("status", "==", "waiting"),
        limit(10)
      )
    ).catch(() => null),
    getDocs(
      query(
        collection(db, "player_leaderboard"),
        where("elo", ">=", 100),
        limit(25)
      )
    ).catch(() => null),
  ]);

  if (queueSnap) {
    queueSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const pid = typeof d.playerId === "string" ? d.playerId : "";
      const exp = Number(d.expiresAtMs ?? 0);
      if (pid && exp > now) {
        activeUids.add(pid);
      }
    });
  }

  if (lbSnap) {
    lbSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const pid = typeof d.playerId === "string" ? d.playerId : docSnap.id;
      const updatedAt = d.updatedAt as { toMillis?: () => number } | undefined;
      const updatedMs = typeof updatedAt?.toMillis === "function" ? updatedAt.toMillis() : 0;
      if (pid && updatedMs >= recentCutoffMs) {
        activeUids.add(pid);
      }
    });
  }

  return Math.max(1, activeUids.size);
}

