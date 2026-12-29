import { useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Link2,
  Loader2,
  Radio,
  Swords,
  Users,
  X,
} from "lucide-react";
import { InstansiBadge } from "@/components/instansi-badge";
import type { Instansi } from "@/lib/duel-instansi";
import { DUEL_TOPICS, type DuelDifficulty, type DuelTopicFilter } from "@/lib/duel-tiu-pool";

interface SearchingPanelProps {
  playerInstansi: Instansi;
  previewInstansi: Instansi;
  nickname: string;
  elo: number;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  searchStage: 1 | 2;
  elapsedSec: number;
  fewerAnimations: boolean;
  onCancel: () => void;
}

export function SearchingPanel({
  playerInstansi,
  previewInstansi,
  nickname,
  elo,
  difficulty,
  topic,
  searchStage,
  elapsedSec,
  fewerAnimations,
  onCancel,
}: SearchingPanelProps) {
  const topicLabel = DUEL_TOPICS.find((t) => t.id === topic)?.label ?? topic;
  const stageText =
    searchStage === 1
      ? "Mencari lawan online setara (±150 Elo)..."
      : "Memperluas pencarian rating & instansi (±350 Elo)...";

  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-[#243980] bg-[#101b42]/95 p-6 sm:p-8 text-center shadow-[0_24px_60px_rgba(4,9,26,0.6)] animate-fade-up">
      <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#d6ff43]">
        <Loader2 className={`h-4 w-4 ${fewerAnimations ? "" : "animate-spin"}`} />
        <span>Mencari Lawan Ranked</span>
        <span className="text-[#dce5ff]/50">·</span>
        <span className="font-mono tabular-nums text-[#dce5ff]/85">{elapsedSec} dtk</span>
      </div>

      <h2 className="mt-3 text-xl sm:text-2xl font-extrabold text-[#fffdf8]">
        {stageText}
      </h2>
      <p className="mt-1 text-xs sm:text-sm text-[#dce5ff]/75">
        {topicLabel} · {difficulty === "hots" ? "HOTS 90 dtk/soal" : "Standard 45 dtk/soal"} · 5 Soal
      </p>

      {/* Progress steps indicator */}
      <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2 text-[11px] font-semibold">
        <div className="rounded-xl border border-[#d6ff43]/50 bg-[#162456] px-2.5 py-2 text-[#d6ff43]">
          1. Rating Setara
        </div>
        <div
          className={`rounded-xl border px-2.5 py-2 transition-colors ${
            searchStage >= 2
              ? "border-[#d6ff43]/50 bg-[#162456] text-[#d6ff43]"
              : "border-[#243980] bg-[#0b1536] text-[#dce5ff]/50"
          }`}
        >
          2. Rentang Luas
        </div>
        <div className="rounded-xl border border-[#243980] bg-[#0b1536] px-2.5 py-2 text-[#dce5ff]/50">
          3. Siap Tanding
        </div>
      </div>

      {/* Face-off preview */}
      <div className="mt-7 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <div className="flex flex-col items-center">
          <InstansiBadge instansi={playerInstansi} size="lg" />
          <p className="mt-3 text-sm font-extrabold text-[#fffdf8]">{playerInstansi.shortName}</p>
          <p className="text-xs text-[#dce5ff]/75">{nickname}</p>
          <p className="mt-0.5 text-xs font-bold text-[#d6ff43] tabular-nums">{elo} Elo</p>
        </div>

        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#dce5ff]/30 bg-[#0b1536] text-xs font-black text-[#dce5ff]">
          vs
        </span>

        <div className="flex flex-col items-center">
          <InstansiBadge instansi={previewInstansi} size="lg" mystery />
          <p className="mt-3 text-sm font-extrabold text-[#dce5ff]/85">Memindai lawan</p>
          <p className="text-xs text-[#dce5ff]/60">Instansi SSCASN</p>
          <p className="mt-0.5 text-xs font-medium text-[#dce5ff]/50 tabular-nums">
            {searchStage === 1 ? "±150 Elo" : "±350 Elo"}
          </p>
        </div>
      </div>

      <p className="mt-6 text-xs text-[#dce5ff]/65">
        Jika belum ada pemain online dalam beberapa detik, sistem otomatis memasangkan rival setara agar kamu bisa langsung bertanding.
      </p>

      <div className="mt-5 flex justify-center">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-[#dce5ff]/35 bg-[#0b1536] px-6 text-sm font-bold text-[#fffdf8] transition-colors hover:border-[#e43d2f] hover:text-[#ff8b80] whitespace-nowrap cursor-pointer"
        >
          <X className="h-4 w-4" />
          Batal Cari Lawan
        </button>
      </div>
    </section>
  );
}

interface FriendWaitingPanelProps {
  roomCode: string;
  playerInstansi: Instansi;
  nickname: string;
  difficulty: DuelDifficulty;
  topic: DuelTopicFilter;
  onCancel: () => void;
}

export function FriendWaitingPanel({
  roomCode,
  playerInstansi,
  nickname,
  difficulty,
  topic,
  onCancel,
}: FriendWaitingPanelProps) {
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);
  const topicLabel = DUEL_TOPICS.find((t) => t.id === topic)?.label ?? topic;
  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}?ruang=${encodeURIComponent(roomCode)}`
      : `?ruang=${roomCode}`;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedType("code");
      window.setTimeout(() => setCopiedType(null), 2200);
    } catch {
      // Fallback ignored
    }
  };

  const copyLink = async () => {
    const shareText = `Ayo duel TIU SKD live lawan aku (${playerInstansi.shortName})!\nKode ruang: ${roomCode}\nTopik: ${topicLabel} · ${difficulty === "hots" ? "HOTS 90 dtk" : "Standard 45 dtk"}\n${inviteUrl}`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedType("link");
      window.setTimeout(() => setCopiedType(null), 2400);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-[#243980] bg-[#101b42]/95 p-6 sm:p-8 text-center shadow-[0_24px_60px_rgba(4,9,26,0.6)] animate-fade-up">
      <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#5fd38a]">
        <Radio className="h-4 w-4" />
        <span>Ruang Duel Live Aktif</span>
        <span className="text-[#dce5ff]/50">·</span>
        <span className="text-[#dce5ff]/80">Unranked</span>
      </div>

      <h2 className="mt-3 text-xl sm:text-2xl font-extrabold text-[#fffdf8]">
        Menunggu teman bergabung...
      </h2>
      <p className="mt-1 text-xs sm:text-sm text-[#dce5ff]/75">
        {topicLabel} · {difficulty === "hots" ? "HOTS 90 dtk/soal" : "Standard 45 dtk/soal"} · 5 Soal Sama
      </p>

      {/* Large Copyable Room Code */}
      <div className="mx-auto mt-6 max-w-md rounded-2xl border border-[#d6ff43]/45 bg-[#0b1536] p-5">
        <p className="text-xs font-semibold text-[#dce5ff]/65">Kode Ruang Undangan</p>
        <p className="mt-1.5 font-mono text-3xl sm:text-4xl font-black tracking-[0.16em] text-[#d6ff43] tabular-nums">
          {roomCode}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#243980] bg-[#162456] px-4 text-xs font-bold text-[#fffdf8] transition-colors hover:border-[#d6ff43] whitespace-nowrap cursor-pointer"
          >
            {copiedType === "code" ? (
              <>
                <Check className="h-4 w-4 text-[#5fd38a]" />
                Kode Disalin
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#d6ff43]" />
                Salin Kode
              </>
            )}
          </button>

          <button
            type="button"
            onClick={copyLink}
            className="btn-3d-lime inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#d6ff43] px-4 text-xs font-extrabold text-[#09112b] whitespace-nowrap cursor-pointer"
          >
            {copiedType === "link" ? (
              <>
                <Check className="h-4 w-4" />
                Link Disalin!
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" />
                Salin Link Undangan
              </>
            )}
          </button>
        </div>
      </div>

      {/* Host vs Empty Guest slot */}
      <div className="mt-7 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <div className="flex flex-col items-center">
          <InstansiBadge instansi={playerInstansi} size="md" />
          <p className="mt-2.5 text-sm font-extrabold text-[#fffdf8]">{nickname}</p>
          <p className="text-xs text-[#d6ff43] font-semibold">{playerInstansi.shortName} · Host</p>
        </div>

        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#dce5ff]/30 bg-[#0b1536] text-xs font-black text-[#dce5ff]">
          vs
        </span>

        <div className="flex flex-col items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-dashed border-[#dce5ff]/30 bg-[#0b1536] text-[#dce5ff]/55">
            <Users className="h-7 w-7" />
          </div>
          <p className="mt-2.5 text-sm font-bold text-[#dce5ff]/75">Menunggu lawan</p>
          <p className="inline-flex items-center gap-1 text-xs text-[#dce5ff]/55">
            Otomatis mulai saat masuk
            <span className="inline-flex gap-0.5 ml-0.5">
              <span className="thinking-dot" />
              <span className="thinking-dot" />
              <span className="thinking-dot" />
            </span>
          </p>
        </div>
      </div>

      <div className="mt-7 flex justify-center">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-[#dce5ff]/35 bg-[#0b1536] px-6 text-sm font-bold text-[#fffdf8] transition-colors hover:border-[#e43d2f] hover:text-[#ff8b80] whitespace-nowrap cursor-pointer"
        >
          <X className="h-4 w-4" />
          Batalkan Ruang
        </button>
      </div>
    </section>
  );
}

interface LiveFriendModalProps {
  difficulty: DuelDifficulty;
  selectedTopicLabel: string;
  pendingRoomCode: string | null;
  codeInput: string;
  onCodeInputChange: (val: string) => void;
  error: string | null;
  busy: boolean;
  isSignedIn: boolean;
  authBusy: boolean;
  onSignInGoogle: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (codeOrUrl: string) => void;
  onClose: () => void;
}

export function LiveFriendModal({
  difficulty,
  selectedTopicLabel,
  pendingRoomCode,
  codeInput,
  onCodeInputChange,
  error,
  busy,
  isSignedIn,
  authBusy,
  onSignInGoogle,
  onCreateRoom,
  onJoinRoom,
  onClose,
}: LiveFriendModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-[#243980] bg-[#101b42] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-[#fffdf8]">Lawan Teman Live</h2>
            <p className="text-xs text-[#dce5ff]/65">Unranked · Duel langsung 1v1 secara real-time</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#dce5ff]/70 hover:bg-[#162456] hover:text-[#fffdf8] cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!isSignedIn && (
          <div className="rounded-2xl border border-[#d6ff43]/50 bg-[#162456] p-4 space-y-3">
            <div>
              <p className="text-sm font-bold text-[#fffdf8]">Masuk Google untuk Duel Live</p>
              <p className="mt-1 text-xs text-[#dce5ff]/75">
                Demi keamanan ruang duel dan sinkronisasi data akunmu, masuk dengan Google terlebih dahulu sebelum membuat atau bergabung ke ruang teman.
              </p>
            </div>
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignInGoogle}
              className="btn-3d-lime flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#d6ff43] px-4 text-sm font-extrabold text-[#09112b] whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
              Masuk dengan Google
            </button>
          </div>
        )}

        {pendingRoomCode && (
          <div className="rounded-2xl border border-[#d6ff43]/60 bg-[#162456] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#d6ff43]">Undangan Ruang Ditemukan</p>
                <p className="mt-0.5 font-mono text-lg font-black tracking-wider text-[#fffdf8]">
                  {pendingRoomCode}
                </p>
              </div>
              <Swords className="h-6 w-6 text-[#d6ff43]" />
            </div>
            <button
              type="button"
              disabled={busy || !isSignedIn}
              onClick={() => onJoinRoom(pendingRoomCode)}
              className="btn-3d-lime flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#d6ff43] px-4 text-sm font-extrabold text-[#09112b] whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Swords className="h-4 w-4" />
              )}
              Gabung Ruang Sekarang
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-[#243980] bg-[#0b1536] p-4 space-y-3">
          <div>
            <p className="text-sm font-bold text-[#fffdf8]">Buat ruang duel baru</p>
            <p className="mt-1 text-xs text-[#dce5ff]/70">
              Format aktif: <strong className="text-[#fffdf8]">{selectedTopicLabel}</strong> ·{" "}
              {difficulty === "hots" ? "HOTS 90 dtk/soal" : "Standard 45 dtk/soal"}. Bagikan kode ruang atau link ke temanmu untuk langsung tanding bareng.
            </p>
          </div>
          <button
            type="button"
            disabled={busy || !isSignedIn}
            onClick={onCreateRoom}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2143d8] px-4 text-sm font-bold text-[#fffdf8] transition-colors hover:bg-[#1731ac] whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            Buat Ruang Live
          </button>
        </div>

        <div className="rounded-2xl border border-[#243980] bg-[#0b1536] p-4 space-y-2.5">
          <p className="text-sm font-bold text-[#fffdf8]">Gabung pakai kode atau link</p>
          <input
            value={codeInput}
            onChange={(e) => onCodeInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && codeInput.trim() && !busy && isSignedIn) {
                onJoinRoom(codeInput);
              }
            }}
            disabled={!isSignedIn}
            placeholder="TIU-7K4M atau tempel link undangan..."
            className="w-full rounded-xl border border-[#243980] bg-[#101b42] px-3.5 py-2.5 text-xs font-semibold text-[#fffdf8] placeholder:text-[#dce5ff]/40 focus:border-[#d6ff43] focus:outline-none disabled:opacity-60"
          />
          {error && <p className="text-xs font-medium text-[#ff8b80]">{error}</p>}
          <button
            type="button"
            disabled={busy || !isSignedIn || !codeInput.trim()}
            onClick={() => onJoinRoom(codeInput)}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#243980] bg-[#162456] px-4 text-xs font-bold text-[#d6ff43] transition-colors hover:border-[#d6ff43] whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Users className="h-3.5 w-3.5" />}
            Gabung ke Ruang
          </button>
        </div>
      </div>
    </div>
  );
}
