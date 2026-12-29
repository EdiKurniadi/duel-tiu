import type { DuelQuestion } from "../lib/duel-tiu-pool";

export type AuditSeverity = "error" | "warn";

export interface AuditIssue {
  code: string;
  severity: AuditSeverity;
  message: string;
}

export interface QuestionAuditResult {
  status: "ok" | "warn" | "error";
  issues: AuditIssue[];
}

interface ParsedQuantity {
  value: number;
  unit: string;
  isPercent: boolean;
}

const BAD_VALUE_REGEX = /\b(NaN|Infinity|undefined|null)\b|\.\d{5,}/;
const AWKWARD_REPEAT_REGEX = /\b(tidak\s+tidak|bukan\s+bukan|di\s+di|yang\s+yang)\b/i;

function normalizeIdNumber(raw: string): number {
  const trimmed = raw.trim();
  // Indonesian thousands separator e.g. 1.250.000
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(trimmed)) {
    return Number(trimmed.replace(/\./g, "").replace(",", "."));
  }
  return Number(trimmed.replace(",", "."));
}

/**
 * Mencoba mengurai opsi angka / pecahan / desimal / persen / satuan sederhana
 * untuk mendeteksi dua opsi yang berbeda tulisan tetapi bernilai sama.
 */
function parseOptionQuantity(label: string): ParsedQuantity | null {
  let clean = label.trim().replace(/−/g, "-").replace(/\s+/g, " ");

  // Unwrap inline LaTeX delimiters $...$ and convert common LaTeX fractions
  if (clean.startsWith("$") && clean.endsWith("$") && clean.length > 2) {
    clean = clean.slice(1, -1).trim();
  }
  // Mixed LaTeX fraction: -2\frac{1}{3} or 1\frac{7}{60}
  const latexMixed = clean.match(/^(-?)\s*(\d+)\s*\\frac\{(\d+)\}\{(\d+)\}$/);
  if (latexMixed) {
    const sign = latexMixed[1] === "-" ? -1 : 1;
    const whole = Number(latexMixed[2]);
    const num = Number(latexMixed[3]);
    const den = Number(latexMixed[4]);
    if (den !== 0) {
      return { value: sign * (whole + num / den), unit: "", isPercent: false };
    }
  }
  // Simple LaTeX fraction: -\frac{3}{4} or \frac{7}{55}
  const latexFrac = clean.match(/^(-?)\s*\\frac\{(\d+)\}\{(\d+)\}$/);
  if (latexFrac) {
    const sign = latexFrac[1] === "-" ? -1 : 1;
    const num = Number(latexFrac[2]);
    const den = Number(latexFrac[3]);
    if (den !== 0) {
      return { value: sign * (num / den), unit: "", isPercent: false };
    }
  }

  // Jangan parse perbandingan rasio / jam / pasangan perkalian / P vs Q / relasi
  if (
    clean.includes("×") ||
    clean.includes(":") ||
    clean.includes("=") ||
    clean.includes("<") ||
    clean.includes(">") ||
    /^Pukul\s/i.test(clean)
  ) {
    return null;
  }

  // Persen: "75%" atau "37,5%"
  const pctMatch = clean.match(/^(-?\d+(?:[.,]\d+)?)\s*%$/);
  if (pctMatch) {
    const num = normalizeIdNumber(pctMatch[1]);
    if (Number.isFinite(num)) {
      return { value: num / 100, unit: "", isPercent: true };
    }
  }

  // Pecahan campuran: "1 3/4"
  const mixedMatch = clean.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den !== 0) {
      const sign = whole < 0 ? -1 : 1;
      return {
        value: sign * (Math.abs(whole) + num / den),
        unit: "",
        isPercent: false,
      };
    }
  }

  // Pecahan biasa: "3/4"
  const fracMatch = clean.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den !== 0) {
      return { value: num / den, unit: "", isPercent: false };
    }
  }

  // Rupiah: "Rp150.000" atau "Rp 150.000"
  const rpMatch = clean.match(/^Rp\s*(-?[\d.,]+)$/i);
  if (rpMatch) {
    const val = normalizeIdNumber(rpMatch[1]);
    if (Number.isFinite(val)) {
      return { value: val, unit: "rp", isPercent: false };
    }
  }

  // Angka + satuan opsional: "12 tahun", "60 km/jam", "0,75"
  const numUnitMatch = clean.match(/^(-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:[.,]\d+)?)(?:\s+([a-zA-Z³/]+))?$/);
  if (numUnitMatch) {
    const val = normalizeIdNumber(numUnitMatch[1]);
    if (Number.isFinite(val)) {
      const unit = (numUnitMatch[2] ?? "").toLowerCase();
      return { value: val, unit, isPercent: false };
    }
  }

  return null;
}

export function auditQuestion(q: DuelQuestion): QuestionAuditResult {
  const issues: AuditIssue[] = [];

  // 1. Struktur opsi
  if (!Array.isArray(q.options) || q.options.length !== 4) {
    issues.push({
      code: "option_count",
      severity: "error",
      message: `Jumlah opsi ${q.options?.length ?? 0} (harus tepat 4).`,
    });
  } else {
    const keys = q.options.map((o) => o.key).join(",");
    if (keys !== "A,B,C,D") {
      issues.push({
        code: "option_keys",
        severity: "error",
        message: `Urutan key opsi tidak standar: "${keys}".`,
      });
    }
    const labels = new Set(q.options.map((o) => o.label.trim().toLowerCase()));
    if (labels.size !== q.options.length) {
      issues.push({
        code: "duplicate_option",
        severity: "error",
        message: "Terdapat opsi jawaban yang identik/duplikat.",
      });
    }
  }

  if (!["A", "B", "C", "D"].includes(q.correctKey)) {
    issues.push({
      code: "invalid_key",
      severity: "error",
      message: `correctKey tidak valid: "${q.correctKey}".`,
    });
  }

  // 2. Nilai rusak (NaN, Infinity, undefined, null, desimal panjang aneh)
  const combined = `${q.prompt} ${q.options.map((o) => o.label).join(" ")} ${q.explanation}`;
  if (BAD_VALUE_REGEX.test(combined)) {
    const hit = combined.match(BAD_VALUE_REGEX)?.[0] ?? "invalid";
    issues.push({
      code: "bad_value",
      severity: "error",
      message: `Ditemukan nilai rusak/desimal panjang: "${hit}".`,
    });
  }

  // 3. Ekuivalensi numerik antaropsi (kecuali soal figural)
  if (!q.figuralOptions && q.options.length === 4) {
    const parsed = q.options.map((o) => ({
      key: o.key,
      label: o.label,
      qty: parseOptionQuantity(o.label),
    }));

    for (let i = 0; i < parsed.length; i++) {
      for (let j = i + 1; j < parsed.length; j++) {
        const a = parsed[i];
        const b = parsed[j];
        if (!a.qty || !b.qty) continue;
        if (a.qty.unit !== b.qty.unit) continue;
        // Untuk unit kosong, bandingkan jika sama-sama bukan persen ATAU salah satu persen vs pecahan/desimal (< 10)
        if (a.qty.unit === "" && a.qty.isPercent !== b.qty.isPercent) {
          const nonPct = a.qty.isPercent ? b.qty.value : a.qty.value;
          const pct = a.qty.isPercent ? a.qty.value : b.qty.value;
          if (Math.abs(nonPct - pct) < 1e-4) {
            issues.push({
              code: "equivalent_options",
              severity: "error",
              message: `Opsi ${a.key} ("${a.label}") dan ${b.key} ("${b.label}") bernilai ekuivalen.`,
            });
          }
          continue;
        }
        if (Math.abs(a.qty.value - b.qty.value) < 1e-4 && a.label.trim() !== b.label.trim()) {
          issues.push({
            code: "equivalent_options",
            severity: "error",
            message: `Opsi ${a.key} ("${a.label}") dan ${b.key} ("${b.label}") bernilai ekuivalen.`,
          });
        }
      }
    }
  }

  // 4. Cek kualitas teks & pembahasan
  if (!q.prompt || q.prompt.trim().length < 6) {
    issues.push({
      code: "empty_prompt",
      severity: "error",
      message: "Teks soal kosong atau terlalu pendek.",
    });
  }
  if (!q.explanation || q.explanation.trim().length < 12) {
    issues.push({
      code: "short_explanation",
      severity: "warn",
      message: "Pembahasan kosong atau terlalu singkat.",
    });
  }
  if (/ {2,}/.test(q.prompt)) {
    issues.push({
      code: "double_space",
      severity: "warn",
      message: "Terdapat spasi ganda di teks soal.",
    });
  }
  if (AWKWARD_REPEAT_REGEX.test(q.prompt) || AWKWARD_REPEAT_REGEX.test(q.explanation)) {
    const match = (q.prompt + " " + q.explanation).match(AWKWARD_REPEAT_REGEX)?.[0] ?? "";
    issues.push({
      code: "awkward_repeat",
      severity: "warn",
      message: `Pengulangan kata janggal terdeteksi: "${match}".`,
    });
  }

  // 5. Sanity bounds per topik
  if (q.topic === "umur") {
    for (const o of q.options) {
      const qty = parseOptionQuantity(o.label);
      if (qty && qty.unit === "tahun" && (qty.value < 1 || qty.value > 120)) {
        issues.push({
          code: "umur_out_of_bounds",
          severity: "warn",
          message: `Opsi ${o.key} ("${o.label}") di luar rentang umur wajar (1–120).`,
        });
      }
    }
  }

  if (q.topic === "kecepatan") {
    for (const o of q.options) {
      const qty = parseOptionQuantity(o.label);
      if (qty && qty.unit === "km/jam" && (qty.value <= 0 || qty.value > 350)) {
        issues.push({
          code: "kecepatan_out_of_bounds",
          severity: "warn",
          message: `Opsi ${o.key} ("${o.label}") di luar rentang kecepatan wajar (1–350 km/jam).`,
        });
      }
    }
  }

  if (q.topic === "cerita" && /\bpeluang\b/i.test(q.prompt)) {
    for (const o of q.options) {
      const qty = parseOptionQuantity(o.label);
      if (qty && qty.unit === "" && (qty.value <= 0 || qty.value >= 1)) {
        issues.push({
          code: "peluang_out_of_bounds",
          severity: "warn",
          message: `Opsi peluang ${o.key} ("${o.label}") berada di luar rentang (0, 1).`,
        });
      }
    }
  }

  // 6. Disiplin difficulty pada Deret & Pola
  if (q.topic === "deret") {
    if (q.difficulty === "standard" && q.rawDifficulty !== 1) {
      issues.push({
        code: "deret_diff_mismatch",
        severity: "error",
        message: `Deret Standard memiliki rawDifficulty=${q.rawDifficulty} (seharusnya 1).`,
      });
    }
    if (q.difficulty === "hots" && q.rawDifficulty !== 3) {
      issues.push({
        code: "deret_diff_mismatch",
        severity: "error",
        message: `Deret HOTS memiliki rawDifficulty=${q.rawDifficulty} (seharusnya 3).`,
      });
    }
  }

  const hasError = issues.some((i) => i.severity === "error");
  const hasWarn = issues.some((i) => i.severity === "warn");

  return {
    status: hasError ? "error" : hasWarn ? "warn" : "ok",
    issues,
  };
}
