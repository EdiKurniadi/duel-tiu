import type { PolaAngkaTableData } from "./pola-angka-engine";
import { generatePolaAngkaByTier } from "./pola-angka-engine";
import { generateQuestion as generateHitungQuestion } from "./game-engine";
import { generateAritmatikaQuestion } from "./aritmatika-engine";
import { generatePerbandinganQuestion } from "./perbandingan-engine";
import { generateSisaBagiQuestion } from "./sisa-bagi-engine";
import { generateFiguralQuestion } from "./figural-engine";
import type { FiguralOptionItem, FiguralOptionKey, FiguralStimulusSpec } from "./figural-types";
import { generateKecepatanQuestion } from "./kecepatan-engine";
import { generateUmurQuestion } from "./umur-engine";
import { generateCeritaExtraQuestion } from "./cerita-engine";
import { generateSilogismeQuestion } from "./silogisme-engine";
import {
  buildCleanNumericOptions,
  buildFourOptions,
  FOUR_OPTION_KEYS,
  pick,
  randInt,
  runWithSeededRandom,
  shuffle,
} from "./seeded-rng";

export type DuelDifficulty = "standard" | "hots";

export const DUEL_TIME_LIMIT_SEC: Record<DuelDifficulty, number> = {
  standard: 45,
  hots: 90,
};

export type DuelTopicFilter =
  | "campuran"
  | "hitung-cepat"
  | "deret"
  | "perbandingan"
  | "silogisme"
  | "figural"
  | "kecepatan"
  | "umur"
  | "cerita";

export interface DuelTopicOption {
  id: DuelTopicFilter;
  label: string;
  shortLabel: string;
}

export const DUEL_TOPICS: DuelTopicOption[] = [
  { id: "campuran", label: "Campuran TIU", shortLabel: "Campuran" },
  { id: "hitung-cepat", label: "Hitung Cepat", shortLabel: "Hitung" },
  { id: "deret", label: "Deret & Pola", shortLabel: "Deret" },
  { id: "perbandingan", label: "Perbandingan", shortLabel: "Rasio" },
  { id: "silogisme", label: "Silogisme", shortLabel: "Silogisme" },
  { id: "figural", label: "Figural", shortLabel: "Figural" },
  { id: "kecepatan", label: "Kecepatan, Jarak & Waktu", shortLabel: "Jarak & Waktu" },
  { id: "umur", label: "Masalah Umur", shortLabel: "Umur" },
  { id: "cerita", label: "Soal Cerita", shortLabel: "Cerita" },
];

export interface DuelOption {
  key: string;
  label: string;
}

export interface DuelQuestion {
  id: string;
  topic: Exclude<DuelTopicFilter, "campuran">;
  topicLabel: string;
  difficulty: DuelDifficulty;
  prompt: string;
  subPrompt?: string;
  table?: PolaAngkaTableData;
  sequence?: string[];
  figuralStimulus?: FiguralStimulusSpec;
  figuralOptions?: FiguralOptionItem[];
  options: DuelOption[];
  correctKey: string;
  explanation: string;
  templateId?: string;
  rawDifficulty?: number;
}

/**
 * Normalisasi opsi dari engine lama (yang kadang 4–5 opsi) menjadi tepat 4 opsi (A–D).
 */
function normalizeOptionsFromLegacy(
  rawOptions: string[],
  correctAnswer: string
): { options: DuelOption[]; correctKey: FiguralOptionKey } {
  const distractors = rawOptions.filter((opt) => opt !== correctAnswer);
  return buildFourOptions(correctAnswer, distractors);
}

/**
 * Generator persamaan linear cepat (Answer-First, selalu bulat bersih).
 * Contoh: "Jika 8x + 4 = 52, berapakah nilai x?"
 */
function buildLinearEquationQuestion(difficulty: DuelDifficulty): DuelQuestion {
  const x = randInt(3, 14);
  const isPlus = Math.random() < 0.5;

  if (difficulty === "hots") {
    // 50% ax ± b = cx + d, 50% k(ax ± b) = cx + d atau (ax + b)/m = n
    if (Math.random() < 0.5) {
      const a = randInt(4, 11);
      const b = randInt(3, 28);
      const c = randInt(1, a - 2);
      const diff = a - c;
      const rhsVal = diff * x + (isPlus ? b : -b);
      const leftSign = isPlus ? "+" : "−";
      const rhsSign = rhsVal >= 0 ? "+" : "−";
      const prompt = `Jika ${a}x ${leftSign} ${b} = ${c}x ${rhsSign} ${Math.abs(rhsVal)}, berapakah nilai x?`;
      const { options, correctKey } = buildCleanNumericOptions(
        x, [-3, -2, -1, 1, 2, 3], (n) => `${n}`
      );
      return {
        id: `lin-h2-${Math.floor(Math.random() * 1e9)}`,
        templateId: "hc-hots-linear2",
        topic: "hitung-cepat",
        topicLabel: "Aljabar Linear",
        difficulty,
        prompt,
        options,
        correctKey,
        explanation: `Pindahkan suku x ke kiri: (${a} − ${c})x = ${rhsVal} ${isPlus ? "−" : "+"} ${b} → ${diff}x = ${diff * x} → x = ${x}.`,
      };
    }

    // Persamaan pecahan bertingkat / kurung: (ax + b) / m = n
    const m = pick([2, 3, 4, 5]);
    const a = randInt(2, 6);
    const n = randInt(4, 12);
    const b = m * n - a * x;
    const signB = b >= 0 ? "+" : "−";
    const prompt = `Jika (${a}x ${signB} ${Math.abs(b)}) / ${m} = ${n}, berapakah nilai x?`;
    const { options, correctKey } = buildCleanNumericOptions(
      x, [-3, -2, -1, 1, 2, 3], (v) => `${v}`
    );
    return {
      id: `lin-hf-${Math.floor(Math.random() * 1e9)}`,
      templateId: "hc-hots-linear-frac",
      topic: "hitung-cepat",
      topicLabel: "Aljabar Linear",
      difficulty,
      prompt,
      options,
      correctKey,
      explanation: `Kalikan kedua ruas dengan ${m}: ${a}x ${signB} ${Math.abs(b)} = ${m * n} → ${a}x = ${a * x} → x = ${x}.`,
    };
  }

  const a = randInt(2, 9);
  const b = randInt(2, 18);
  const c = isPlus ? a * x + b : a * x - b;
  const sign = isPlus ? "+" : "−";
  const prompt = `Jika ${a}x ${sign} ${b} = ${c}, berapakah nilai x?`;
  const { options, correctKey } = buildCleanNumericOptions(
    x, [-3, -2, -1, 1, 2, 3], (n) => `${n}`
  );
  return {
    id: `lin-s-${Math.floor(Math.random() * 1e9)}`,
    templateId: "hc-std-linear",
    topic: "hitung-cepat",
    topicLabel: "Aljabar Linear",
    difficulty,
    prompt,
    options,
    correctKey,
    explanation: `${a}x = ${c} ${isPlus ? "−" : "+"} ${b} = ${a * x} → x = ${a * x} / ${a} = ${x}.`,
  };
}

function buildOneQuestion(
  topic: Exclude<DuelTopicFilter, "campuran">,
  difficulty: DuelDifficulty,
  recentTemplates: string[]
): DuelQuestion {
  const uid = Math.floor(Math.random() * 1e9).toString(36);

  if (topic === "kecepatan") {
    const q = generateKecepatanQuestion(difficulty, recentTemplates);
    recentTemplates.push(q.templateId);
    return {
      id: `kjw-${uid}`,
      templateId: q.templateId,
      topic,
      topicLabel: q.topicLabel,
      difficulty,
      prompt: q.prompt,
      options: q.options,
      correctKey: q.correctKey,
      explanation: q.explanation,
    };
  }

  if (topic === "umur") {
    const q = generateUmurQuestion(difficulty, recentTemplates);
    recentTemplates.push(q.templateId);
    return {
      id: `umr-${uid}`,
      templateId: q.templateId,
      topic,
      topicLabel: q.topicLabel,
      difficulty,
      prompt: q.prompt,
      options: q.options,
      correctKey: q.correctKey,
      explanation: q.explanation,
    };
  }

  if (topic === "silogisme") {
    const q = generateSilogismeQuestion(difficulty, recentTemplates);
    recentTemplates.push(q.templateId);
    return {
      id: `sil-${uid}`,
      templateId: q.templateId,
      topic,
      topicLabel: q.topicLabel,
      difficulty,
      prompt: q.prompt,
      options: q.options,
      correctKey: q.correctKey,
      explanation: q.explanation,
    };
  }

  if (topic === "hitung-cepat") {
    const roll = Math.random();
    if (difficulty === "standard") {
      // Standard: 35% konversi dasar, 40% operasi 1-2 langkah, 25% persamaan linear 1 sisi
      if (roll < 0.25) {
        return buildLinearEquationQuestion("standard");
      }
      const cat = roll < 0.6 ? "conversion" : "operation";
      const q = generateHitungQuestion(cat, 1);
      const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
      return {
        id: `hc-std-${cat}-${uid}`,
        templateId: `hc-std-${cat}`,
        topic,
        topicLabel: "Hitung Cepat",
        difficulty,
        prompt: q.prompt,
        options,
        correctKey,
        explanation: q.tip,
      };
    }

    // HOTS: 0% konversi dasar & 0% operasi dasar!
    if (roll < 0.16) {
      return buildLinearEquationQuestion("hots");
    }
    if (roll < 0.34) {
      const q = generateSisaBagiQuestion("pasangan-setara", "mixed", "ratusan", 6);
      const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
      return {
        id: `sb-${q.id}-${uid}`,
        templateId: "hc-hots-sisabagi",
        topic,
        topicLabel: "Hitung Cepat · Mod",
        difficulty,
        prompt: q.prompt,
        subPrompt: q.subPrompt,
        options,
        correctKey,
        explanation: `${q.steps.join(" ")} — ${q.tip}`,
      };
    }
    const hotsCat = roll < 0.56 ? "algebra" : roll < 0.78 ? "power" : "comparison";
    const q = generateHitungQuestion(hotsCat, 10);
    const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
    return {
      id: `hc-hots-${hotsCat}-${uid}`,
      templateId: `hc-hots-${hotsCat}`,
      topic,
      topicLabel: "Hitung Cepat · HOTS",
      difficulty,
      prompt: q.prompt,
      options,
      correctKey,
      explanation: q.tip,
    };
  }

  if (topic === "deret") {
    const q = generatePolaAngkaByTier(difficulty, "mixed");
    const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
    return {
      id: `dr-${q.id}-${uid}`,
      templateId: `dr-${difficulty === "hots" ? "hots" : "std"}-${q.kind}-${q.patternName}`,
      rawDifficulty: q.difficulty,
      topic,
      topicLabel: `Deret · ${q.patternName}`,
      difficulty,
      prompt: q.prompt,
      table: q.table,
      sequence: q.sequence,
      options,
      correctKey,
      explanation: `${q.formulaHint}. ${q.steps.join(" ")} ${q.tip}`,
    };
  }

  if (topic === "perbandingan") {
    const q = generatePerbandinganQuestion("all", difficulty === "hots" ? "lanjutan" : "dasar");
    const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
    // Extract stable template key from q.id prefix (pb-std-<kind> / pb-hots-<kind>)
    const idParts = q.id.split("-");
    const tplKey =
      difficulty === "hots" ? idParts.slice(0, 3).join("-") : `pb-std-${q.kind}`;
    return {
      id: `pb-${q.id}-${uid}`,
      templateId: tplKey,
      topic,
      topicLabel: "Perbandingan",
      difficulty,
      prompt: q.prompt,
      options,
      correctKey,
      explanation: q.tip,
    };
  }

  if (topic === "cerita") {
    // 45% Aritmatika Sosial (Level 1-2 Std, Level 3 HOTS) + 55% Statistika/Geometri/Kombinatorika/Peluang
    if (Math.random() < 0.45) {
      const level = difficulty === "hots" ? 3 : pick([1, 2] as const);
      const q = generateAritmatikaQuestion(level);
      const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
      return {
        id: `ar-${q.id}-${uid}`,
        templateId: `ar-${difficulty === "hots" ? "hots" : "std"}-lvl${level}-${q.kind}`,
        topic,
        topicLabel: "Aritmatika Sosial",
        difficulty,
        prompt: q.prompt,
        options,
        correctKey,
        explanation: q.tip,
      };
    }
    const q = generateCeritaExtraQuestion(difficulty, recentTemplates);
    recentTemplates.push(q.templateId);
    return {
      id: `crt-${uid}`,
      templateId: q.templateId,
      topic,
      topicLabel: q.topicLabel,
      difficulty,
      prompt: q.prompt,
      options: q.options,
      correctKey: q.correctKey,
      explanation: q.explanation,
    };
  }

  // topic === "figural"
  const level = difficulty === "hots" ? "hots" : Math.random() < 0.65 ? "mudah" : "sedang";
  const q = generateFiguralQuestion("mixed", level, 1, recentTemplates);
  recentTemplates.push(q.templateId);

  const correctItem = q.options.find((o) => o.key === q.answer) ?? q.options[0];
  const distractors = shuffle(q.options.filter((o) => o.key !== correctItem.key)).slice(0, 3);
  const combined = shuffle([correctItem, ...distractors]);
  const figuralOptions: FiguralOptionItem[] = combined.map((item, idx) => ({
    key: FOUR_OPTION_KEYS[idx],
    spec: item.spec,
  }));
  const newCorrectIdx = combined.indexOf(correctItem);
  const correctKey = FOUR_OPTION_KEYS[Math.max(0, newCorrectIdx)];

  return {
    id: `fg-${q.id}-${uid}`,
    templateId: `fg-${level}-${q.templateId}`,
    topic: "figural",
    topicLabel: `Figural · ${q.category}`,
    difficulty,
    prompt: q.prompt,
    figuralStimulus: q.stimulus,
    figuralOptions,
    options: figuralOptions.map((o) => ({ key: o.key, label: `Gambar ${o.key}` })),
    correctKey,
    explanation: q.explanation,
  };
}

// =========================================================================
// GENERATOR UTAMA DUEL (100% PROSEDURAL, TAK TERHINGGA, SEEDABLE)
// =========================================================================

const ALL_SPECIFIC_TOPICS: Exclude<DuelTopicFilter, "campuran">[] = [
  "hitung-cepat",
  "deret",
  "perbandingan",
  "silogisme",
  "figural",
  "kecepatan",
  "umur",
  "cerita",
];

export function generateDuelQuestions(
  topic: DuelTopicFilter,
  difficulty: DuelDifficulty,
  count = 5,
  seed?: number
): DuelQuestion[] {
  return runWithSeededRandom(seed, () => {
    const results: DuelQuestion[] = [];
    const recentTemplates: string[] = [];
    const seenPrompts = new Set<string>();

    const topicOrder =
      topic === "campuran"
        ? shuffle(ALL_SPECIFIC_TOPICS)
        : Array.from({ length: count }, () => topic);

    for (let i = 0; i < count; i++) {
      const targetTopic = topicOrder[i % topicOrder.length];
      let chosen: DuelQuestion | null = null;

      for (let attempt = 0; attempt < 6; attempt++) {
        const candidate = buildOneQuestion(targetTopic, difficulty, recentTemplates);
        if (!seenPrompts.has(candidate.prompt)) {
          chosen = candidate;
          break;
        }
        chosen = candidate;
      }

      if (chosen) {
        seenPrompts.add(chosen.prompt);
        results.push({ ...chosen, id: `${chosen.id}-${i}` });
      }
    }

    return results;
  });
}
