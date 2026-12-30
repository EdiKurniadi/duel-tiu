import { formatSeconds, type HeadToHeadRecord, type Instansi } from "./duel-instansi";

export interface ShareCardRoundResult {
  playerCorrect: boolean;
  oppCorrect: boolean;
}

export interface ShareResultCardInput {
  outcome: "win" | "draw" | "loss";
  forfeited?: boolean;
  opponentForfeited?: boolean;
  difficulty: "standard" | "hots";
  topicLabel: string;
  isRanked: boolean;
  playerName: string;
  playerInstansi: Instansi;
  playerScore: number;
  playerPoints: number;
  playerTimeMs: number;
  playerEloAfter: number;
  playerTierName: string;
  eloDelta: number;
  instansiDelta: number;
  opponentName: string;
  opponentInstansi: Instansi;
  opponentScore: number;
  opponentPoints: number;
  opponentTimeMs: number;
  opponentElo: number;
  rounds: ShareCardRoundResult[];
  rivalRecord?: HeadToHeadRecord | null;
}

const FONT_STACK = `"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 1800);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  instansi: Instansi,
  img: HTMLImageElement | null,
  ringColor: string
) {
  // Outer ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(9, 17, 43, 0.9)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = ringColor;
  ctx.stroke();

  // Inner circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = img ? "#fffdf8" : instansi.color;
  ctx.fill();
  ctx.clip();

  if (img) {
    const pad = radius * 0.24;
    const size = (radius - pad) * 2;
    ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
  } else {
    ctx.fillStyle = "#fffdf8";
    ctx.font = `900 ${Math.round(radius * 0.72)}px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(instansi.monogram, cx, cy + 2);
  }
  ctx.restore();
}

function drawCrossedSwordsMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, 18);
  ctx.fillStyle = "#d6ff43";
  ctx.fill();

  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size * 0.28;

  ctx.strokeStyle = "#09112b";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Sword 1 (top-left to bottom-right)
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r);
  ctx.lineTo(cx + r, cy + r);
  ctx.moveTo(cx + r * 0.35, cy + r * 0.85);
  ctx.lineTo(cx + r * 0.85, cy + r * 0.35);
  ctx.stroke();

  // Sword 2 (top-right to bottom-left)
  ctx.beginPath();
  ctx.moveTo(cx + r, cy - r);
  ctx.lineTo(cx - r, cy + r);
  ctx.moveTo(cx - r * 0.35, cy + r * 0.85);
  ctx.lineTo(cx - r * 0.85, cy + r * 0.35);
  ctx.stroke();
  ctx.restore();
}

function drawCheckOrCross(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  isCorrect: boolean
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = isCorrect ? "rgba(95, 211, 138, 0.18)" : "rgba(228, 61, 47, 0.18)";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isCorrect ? "#5fd38a" : "#ff7a70";
  ctx.stroke();

  ctx.strokeStyle = isCorrect ? "#5fd38a" : "#ff7a70";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (isCorrect) {
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.36, cy + radius * 0.02);
    ctx.lineTo(cx - radius * 0.08, cy + radius * 0.3);
    ctx.lineTo(cx + radius * 0.4, cy - radius * 0.28);
    ctx.stroke();
  } else {
    const s = radius * 0.3;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s);
    ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy - s);
    ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Generates a crisp 1080×1350 (4:5) PNG duel result card branded for Duel TIU · lesinaja.id,
 * ready for WhatsApp Status, WhatsApp Groups, and Instagram Story.
 */
export async function generateDuelResultCardBlob(
  input: ShareResultCardInput
): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  // Wait briefly for web fonts if available
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness failure
    }
  }

  const [playerLogo, oppLogo] = await Promise.all([
    loadLogoImage(input.playerInstansi.logo),
    loadLogoImage(input.opponentInstansi.logo),
  ]);

  const outcomeAccent =
    input.outcome === "win"
      ? "#d6ff43"
      : input.outcome === "draw"
      ? "#fbbf24"
      : "#ff7a70";

  // 1. Deep navy editorial background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#08102a");
  bg.addColorStop(0.5, "#0e1a42");
  bg.addColorStop(1, "#070e24");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient top radial wash matching verdict
  const glow = ctx.createRadialGradient(W / 2, 220, 40, W / 2, 220, 620);
  if (input.outcome === "win") {
    glow.addColorStop(0, "rgba(214, 255, 67, 0.16)");
  } else if (input.outcome === "draw") {
    glow.addColorStop(0, "rgba(251, 191, 36, 0.14)");
  } else {
    glow.addColorStop(0, "rgba(228, 61, 47, 0.16)");
  }
  glow.addColorStop(1, "rgba(8, 16, 42, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 860);

  // Subtle geometric dot matrix texture
  ctx.fillStyle = "rgba(220, 229, 255, 0.045)";
  for (let gx = 48; gx < W; gx += 48) {
    for (let gy = 48; gy < H; gy += 48) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Outer editorial hairline frame
  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 40);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(220, 229, 255, 0.14)";
  ctx.stroke();

  // 2. Top Header (Brand Left + Match Format Right)
  drawCrossedSwordsMark(ctx, 84, 84, 72);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fffdf8";
  ctx.font = `900 38px ${FONT_STACK}`;
  ctx.fillText("Duel TIU", 176, 118);

  ctx.fillStyle = "rgba(220, 229, 255, 0.72)";
  ctx.font = `300 22px ${FONT_STACK}`;
  ctx.fillText("dari lesinaja.id", 178, 148);

  // Right metadata (clean unboxed text)
  ctx.textAlign = "right";
  ctx.fillStyle = "#d6ff43";
  ctx.font = `700 22px ${FONT_STACK}`;
  const modeLabel =
    input.difficulty === "hots" ? "HOTS · 90 dtk" : "Standard · 45 dtk";
  ctx.fillText(modeLabel, W - 84, 114);

  ctx.fillStyle = "rgba(220, 229, 255, 0.72)";
  ctx.font = `600 21px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, input.topicLabel, 340), W - 84, 146);

  // Subtle top divider
  ctx.strokeStyle = "rgba(220, 229, 255, 0.12)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(84, 186);
  ctx.lineTo(W - 84, 186);
  ctx.stroke();

  // 3. Hero Verdict Headline
  const scoreDiff = Math.abs(input.playerScore - input.opponentScore);
  const ptsDiff = Math.abs(input.playerPoints - input.opponentPoints);
  const isNarrow = scoreDiff <= 1 || ptsDiff <= 45;

  let verdictTitle = "HASIL SERI!";
  if (input.forfeited) {
    verdictTitle = "DUEL BERAKHIR";
  } else if (input.opponentForfeited) {
    verdictTitle = "MENANG WALKOVER!";
  } else if (input.outcome === "win") {
    verdictTitle = input.playerScore === 5 ? "SEMPURNA 5/5!" : isNarrow ? "MENANG TIPIS!" : "MENANG!";
  } else if (input.outcome === "loss") {
    verdictTitle = isNarrow ? "KALAH TIPIS!" : "KALAH";
  }

  ctx.textAlign = "center";
  ctx.fillStyle = outcomeAccent;
  ctx.font = `900 76px ${FONT_STACK}`;
  ctx.fillText(verdictTitle, W / 2, 294);

  ctx.fillStyle = "rgba(220, 229, 255, 0.85)";
  ctx.font = `600 26px ${FONT_STACK}`;
  ctx.fillText(
    `${input.playerScore}/5 benar  ·  ${formatSeconds(input.playerTimeMs)}  ·  ${input.isRanked ? "Ranked Duel" : "Unranked Duel"}`,
    W / 2,
    344
  );

  // 4. Main VS Scoreboard Card
  const cardX = 84;
  const cardY = 396;
  const cardW = W - 168;
  const cardH = 384;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = "rgba(16, 27, 66, 0.92)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(36, 57, 128, 0.95)";
  ctx.stroke();

  const leftCx = cardX + cardW * 0.26;
  const rightCx = cardX + cardW * 0.74;
  const emblemY = cardY + 108;

  // Player emblem & info
  drawEmblem(
    ctx,
    leftCx,
    emblemY,
    58,
    input.playerInstansi,
    playerLogo,
    input.outcome === "win" ? "#d6ff43" : "rgba(220,229,255,0.45)"
  );
  ctx.textAlign = "center";
  ctx.fillStyle = "#fffdf8";
  ctx.font = `800 30px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, input.playerName, 310), leftCx, cardY + 216);

  ctx.fillStyle = "rgba(220, 229, 255, 0.72)";
  ctx.font = `600 22px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, input.playerInstansi.shortName, 300), leftCx, cardY + 248);

  ctx.fillStyle = input.outcome === "win" ? "#d6ff43" : "#fffdf8";
  ctx.font = `900 66px ${FONT_STACK}`;
  ctx.fillText(String(input.playerPoints), leftCx, cardY + 324);

  ctx.fillStyle = "rgba(220, 229, 255, 0.65)";
  ctx.font = `600 20px ${FONT_STACK}`;
  ctx.fillText(`${input.playerScore}/5 benar · ${formatSeconds(input.playerTimeMs)}`, leftCx, cardY + 356);

  // Center VS Divider
  ctx.strokeStyle = "rgba(220, 229, 255, 0.14)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2, cardY + 46);
  ctx.lineTo(W / 2, cardY + 140);
  ctx.moveTo(W / 2, cardY + 236);
  ctx.lineTo(W / 2, cardY + cardH - 46);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, cardY + 188, 36, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(228, 61, 47, 0.18)";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(255, 122, 112, 0.65)";
  ctx.stroke();

  ctx.fillStyle = "#ff8b80";
  ctx.font = `900 24px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  ctx.fillText("VS", W / 2, cardY + 189);
  ctx.textBaseline = "alphabetic";

  // Opponent emblem & info
  drawEmblem(
    ctx,
    rightCx,
    emblemY,
    58,
    input.opponentInstansi,
    oppLogo,
    input.outcome === "loss" ? "#ff7a70" : "rgba(220,229,255,0.35)"
  );
  ctx.fillStyle = "#fffdf8";
  ctx.font = `800 30px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, input.opponentName, 310), rightCx, cardY + 216);

  ctx.fillStyle = "rgba(220, 229, 255, 0.72)";
  ctx.font = `600 22px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, input.opponentInstansi.shortName, 300), rightCx, cardY + 248);

  ctx.fillStyle = input.outcome === "loss" ? "#ff8b80" : "rgba(255, 253, 248, 0.82)";
  ctx.font = `900 66px ${FONT_STACK}`;
  ctx.fillText(String(input.opponentPoints), rightCx, cardY + 324);

  ctx.fillStyle = "rgba(220, 229, 255, 0.65)";
  ctx.font = `600 20px ${FONT_STACK}`;
  ctx.fillText(
    `${input.opponentScore}/5 benar · ${formatSeconds(input.opponentTimeMs)}`,
    rightCx,
    cardY + 356
  );

  // 5. 5-Round Visual Breakdown Strip
  const stripY = 816;
  const stripH = 178;
  drawRoundedRect(ctx, cardX, stripY, cardW, stripH, 28);
  ctx.fillStyle = "rgba(11, 21, 54, 0.85)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(36, 57, 128, 0.8)";
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(220, 229, 255, 0.72)";
  ctx.font = `700 21px ${FONT_STACK}`;
  ctx.fillText("Kamu", cardX + 34, stripY + 86);
  ctx.fillStyle = "rgba(220, 229, 255, 0.55)";
  ctx.font = `600 21px ${FONT_STACK}`;
  ctx.fillText("Lawan", cardX + 34, stripY + 144);

  const roundsCount = Math.max(5, input.rounds.length);
  const startColX = cardX + 188;
  const colStep = (cardW - 230) / Math.max(1, roundsCount - 1);

  for (let i = 0; i < Math.min(5, roundsCount); i++) {
    const cx = startColX + i * colStep;
    const round = input.rounds[i];

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(220, 229, 255, 0.55)";
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.fillText(`R${i + 1}`, cx, stripY + 38);

    if (round) {
      drawCheckOrCross(ctx, cx, stripY + 78, 22, round.playerCorrect);
      drawCheckOrCross(ctx, cx, stripY + 136, 22, round.oppCorrect);
    }
  }

  // 6. Elo & Rivalry Impact Strip
  const eloY = 1030;
  const eloH = 148;
  drawRoundedRect(ctx, cardX, eloY, cardW, eloH, 28);
  ctx.fillStyle = "rgba(16, 27, 66, 0.88)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(36, 57, 128, 0.85)";
  ctx.stroke();

  if (input.isRanked) {
    const deltaSign = input.eloDelta >= 0 ? `+${input.eloDelta}` : String(input.eloDelta);
    ctx.textAlign = "left";
    ctx.fillStyle = input.eloDelta >= 0 ? "#d6ff43" : "#ff8b80";
    ctx.font = `900 44px ${FONT_STACK}`;
    ctx.fillText(`${deltaSign} Elo`, cardX + 40, eloY + 72);

    ctx.fillStyle = "rgba(220, 229, 255, 0.78)";
    ctx.font = `600 23px ${FONT_STACK}`;
    ctx.fillText(
      `Rating sekarang: ${input.playerEloAfter}  ·  Tier ${input.playerTierName}`,
      cardX + 40,
      eloY + 114
    );

    // Right side: Instansi impact or Rivalry H2H
    ctx.textAlign = "right";
    if (input.playerInstansi.code !== input.opponentInstansi.code) {
      const instSign =
        input.instansiDelta >= 0 ? `+${input.instansiDelta}` : String(input.instansiDelta);
      ctx.fillStyle = input.instansiDelta >= 0 ? "#5fd38a" : "#ff8b80";
      ctx.font = `800 28px ${FONT_STACK}`;
      ctx.fillText(`${input.playerInstansi.shortName} ${instSign}`, cardX + cardW - 40, eloY + 68);
    } else {
      ctx.fillStyle = "rgba(220, 229, 255, 0.75)";
      ctx.font = `700 24px ${FONT_STACK}`;
      ctx.fillText("Duel Internal", cardX + cardW - 40, eloY + 68);
    }

    const totalH2H =
      (input.rivalRecord?.wins ?? 0) +
      (input.rivalRecord?.losses ?? 0) +
      (input.rivalRecord?.draws ?? 0);
    ctx.fillStyle = "rgba(220, 229, 255, 0.68)";
    ctx.font = `600 21px ${FONT_STACK}`;
    if (totalH2H >= 2 && input.rivalRecord) {
      const drawPart = input.rivalRecord.draws > 0 ? `–${input.rivalRecord.draws}S` : "";
      ctx.fillText(
        `Rekor lawan ini: ${input.rivalRecord.wins}M–${input.rivalRecord.losses}K${drawPart}`,
        cardX + cardW - 40,
        eloY + 114
      );
    } else {
      ctx.fillText(`Rating lawan: ${input.opponentElo} Elo`, cardX + cardW - 40, eloY + 114);
    }
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = "#fffdf8";
    ctx.font = `800 30px ${FONT_STACK}`;
    ctx.fillText("Pertandingan Tanding Ulang / Teman Live", W / 2, eloY + 68);

    const totalH2H =
      (input.rivalRecord?.wins ?? 0) +
      (input.rivalRecord?.losses ?? 0) +
      (input.rivalRecord?.draws ?? 0);
    ctx.fillStyle = "#d6ff43";
    ctx.font = `700 23px ${FONT_STACK}`;
    if (totalH2H >= 2 && input.rivalRecord) {
      const drawPart = input.rivalRecord.draws > 0 ? ` – ${input.rivalRecord.draws}S` : "";
      ctx.fillText(
        `Rekor pertemuan: ${input.rivalRecord.wins}M – ${input.rivalRecord.losses}K${drawPart}`,
        W / 2,
        eloY + 112
      );
    } else {
      ctx.fillText(`Rating kamu: ${input.playerEloAfter} Elo · Tier ${input.playerTierName}`, W / 2, eloY + 112);
    }
  }

  // 7. Bottom Brand Footer (lesinaja.id)
  ctx.textAlign = "center";
  ctx.fillStyle = "#d6ff43";
  ctx.font = `800 28px ${FONT_STACK}`;
  ctx.fillText("lesinaja.id", W / 2, 1244);

  ctx.fillStyle = "rgba(220, 229, 255, 0.62)";
  ctx.font = `400 20px ${FONT_STACK}`;
  ctx.fillText("Adu kecepatan & logika TIU CPNS · Main gratis di Duel TIU", W / 2, 1280);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Gagal merender gambar hasil duel."));
    }, "image/png");
  });
}
