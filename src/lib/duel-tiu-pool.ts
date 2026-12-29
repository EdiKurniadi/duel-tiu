import type { PolaAngkaTableData } from "./pola-angka-engine";
import {
  generatePolaAngkaByTemplateId,
  POLA_ANGKA_TEMPLATE_META,
} from "./pola-angka-engine";
import { generateQuestion as generateHitungQuestion } from "./game-engine";
import {
  ARITMATIKA_TEMPLATE_META,
  generateAritmatikaByTemplateId,
} from "./aritmatika-engine";
import {
  generatePerbandinganByTemplateId,
  PERBANDINGAN_TEMPLATE_META,
} from "./perbandingan-engine";
import { generateSisaBagiQuestion } from "./sisa-bagi-engine";
import { FIGURAL_TEMPLATES } from "./figural-engine";
import type { FiguralOptionItem, FiguralOptionKey, FiguralStimulusSpec } from "./figural-types";
import {
  generateKecepatanByTemplateId,
  KECEPATAN_TEMPLATE_META,
} from "./kecepatan-engine";
import {
  generateUmurByTemplateId,
  UMUR_TEMPLATE_META,
} from "./umur-engine";
import {
  CERITA_TEMPLATE_META,
  generateCeritaByTemplateId,
} from "./cerita-engine";
import {
  generateSilogismeByTemplateId,
  SILOGISME_TEMPLATE_META,
} from "./silogisme-engine";
import {
  generatePecahanDesimalByTemplateId,
  PECAHAN_DESIMAL_TEMPLATE_META,
} from "./pecahan-desimal-engine";
import {
  generatePerbandinganKuantitatifByTemplateId,
  PK_TEMPLATE_META,
} from "./perbandingan-kuantitatif-engine";
import {
  generateKecukupanDataByTemplateId,
  KD_TEMPLATE_META,
} from "./kecukupan-data-engine";
import { drawFromShuffleBag } from "./shuffle-bag";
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
  | "aritmatika-sosial"
  | "cerita"
  | "perbandingan-kuantitatif"
  | "kecukupan-data";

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
  { id: "aritmatika-sosial", label: "Aritmatika Sosial", shortLabel: "Aritmatika" },
  { id: "cerita", label: "Soal Cerita", shortLabel: "Cerita" },
  { id: "perbandingan-kuantitatif", label: "Perbandingan Kuantitatif", shortLabel: "P vs Q" },
  { id: "kecukupan-data", label: "Kecukupan Data", shortLabel: "Kecukupan Data" },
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
export function buildLinearEquationByVariant(
  variant: "std" | "hots-2side" | "hots-frac"
): DuelQuestion {
  const x = randInt(3, 14);
  const isPlus = Math.random() < 0.5;

  if (variant === "hots-2side") {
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
      difficulty: "hots",
      prompt,
      options,
      correctKey,
      explanation: `Pindahkan suku x ke kiri: (${a} − ${c})x = ${rhsVal} ${isPlus ? "−" : "+"} ${b} → ${diff}x = ${diff * x} → x = ${x}.`,
    };
  }

  if (variant === "hots-frac") {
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
      difficulty: "hots",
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
    difficulty: "standard",
    prompt,
    options,
    correctKey,
    explanation: `${a}x = ${c} ${isPlus ? "−" : "+"} ${b} = ${a * x} → x = ${a * x} / ${a} = ${x}.`,
  };
}

// =========================================================================
// KATALOG TEMPLATE TERSTRUKTUR & SHUFFLE BAG (100% PROSEDURAL, MERATA)
// =========================================================================

type SpecificDuelTopic = Exclude<DuelTopicFilter, "campuran">;

interface PoolTemplateEntry {
  id: string;
  generate: (uid: string) => DuelQuestion;
}

const ALL_SPECIFIC_TOPICS: SpecificDuelTopic[] = [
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

function buildTopicCatalog(
  topic: SpecificDuelTopic,
  difficulty: DuelDifficulty
): PoolTemplateEntry[] {
  if (topic === "kecepatan") {
    return KECEPATAN_TEMPLATE_META.filter((m) => m.difficulty === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generateKecepatanByTemplateId(m.id)!;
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
      },
    }));
  }

  if (topic === "umur") {
    return UMUR_TEMPLATE_META.filter((m) => m.difficulty === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generateUmurByTemplateId(m.id)!;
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
      },
    }));
  }

  if (topic === "silogisme") {
    return SILOGISME_TEMPLATE_META.filter((m) => m.difficulty === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generateSilogismeByTemplateId(m.id)!;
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
      },
    }));
  }

  if (topic === "perbandingan-kuantitatif") {
    return PK_TEMPLATE_META.filter((m) => m.difficulty === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generatePerbandinganKuantitatifByTemplateId(m.id)!;
        return {
          id: `pk-${uid}`,
          templateId: q.templateId,
          topic,
          topicLabel: q.topicLabel,
          difficulty,
          prompt: q.prompt,
          table: q.table,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      },
    }));
  }

  if (topic === "kecukupan-data") {
    return KD_TEMPLATE_META.filter((m) => m.difficulty === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generateKecukupanDataByTemplateId(m.id)!;
        return {
          id: `kd-${uid}`,
          templateId: q.templateId,
          topic,
          topicLabel: q.topicLabel,
          difficulty,
          prompt: q.prompt,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      },
    }));
  }

  if (topic === "aritmatika-sosial") {
    return ARITMATIKA_TEMPLATE_META.filter((m) => m.difficulty === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generateAritmatikaByTemplateId(m.id)!;
        const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
        return {
          id: `ar-${q.id}-${uid}`,
          templateId: m.id,
          topic,
          topicLabel: "Aritmatika Sosial",
          difficulty,
          prompt: q.prompt,
          options,
          correctKey,
          explanation: q.tip,
        };
      },
    }));
  }

  if (topic === "hitung-cepat") {
    const pdEntries: PoolTemplateEntry[] = PECAHAN_DESIMAL_TEMPLATE_META.filter(
      (m) => m.difficulty === difficulty
    ).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generatePecahanDesimalByTemplateId(m.id)!;
        return {
          id: `pdp-${uid}`,
          templateId: q.templateId,
          topic,
          topicLabel: q.topicLabel,
          difficulty,
          prompt: q.prompt,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      },
    }));

    if (difficulty === "standard") {
      return [
        {
          id: "hc-std-conversion",
          generate: (uid) => {
            const q = generateHitungQuestion("conversion", 1);
            const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
            return {
              id: `hc-std-conversion-${uid}`,
              templateId: "hc-std-conversion",
              topic,
              topicLabel: "Hitung Cepat",
              difficulty,
              prompt: q.prompt,
              options,
              correctKey,
              explanation: q.tip,
            };
          },
        },
        {
          id: "hc-std-operation",
          generate: (uid) => {
            const q = generateHitungQuestion("operation", 1);
            const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
            return {
              id: `hc-std-operation-${uid}`,
              templateId: "hc-std-operation",
              topic,
              topicLabel: "Hitung Cepat",
              difficulty,
              prompt: q.prompt,
              options,
              correctKey,
              explanation: q.tip,
            };
          },
        },
        {
          id: "hc-std-linear",
          generate: (uid) => {
            const q = buildLinearEquationByVariant("std");
            return { ...q, id: `lin-s-${uid}` };
          },
        },
        ...pdEntries,
      ];
    }

    return [
      {
        id: "hc-hots-algebra",
        generate: (uid) => {
          const q = generateHitungQuestion("algebra", 10);
          const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
          return {
            id: `hc-hots-algebra-${uid}`,
            templateId: "hc-hots-algebra",
            topic,
            topicLabel: "Hitung Cepat · HOTS",
            difficulty,
            prompt: q.prompt,
            options,
            correctKey,
            explanation: q.tip,
          };
        },
      },
      {
        id: "hc-hots-power",
        generate: (uid) => {
          const q = generateHitungQuestion("power", 10);
          const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
          return {
            id: `hc-hots-power-${uid}`,
            templateId: "hc-hots-power",
            topic,
            topicLabel: "Hitung Cepat · HOTS",
            difficulty,
            prompt: q.prompt,
            options,
            correctKey,
            explanation: q.tip,
          };
        },
      },
      {
        id: "hc-hots-comparison",
        generate: (uid) => {
          const q = generateHitungQuestion("comparison", 10);
          const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
          return {
            id: `hc-hots-comparison-${uid}`,
            templateId: "hc-hots-comparison",
            topic,
            topicLabel: "Hitung Cepat · HOTS",
            difficulty,
            prompt: q.prompt,
            options,
            correctKey,
            explanation: q.tip,
          };
        },
      },
      {
        id: "hc-hots-sisabagi",
        generate: (uid) => {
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
        },
      },
      {
        id: "hc-hots-linear2",
        generate: (uid) => {
          const q = buildLinearEquationByVariant("hots-2side");
          return { ...q, id: `lin-h2-${uid}` };
        },
      },
      {
        id: "hc-hots-linear-frac",
        generate: (uid) => {
          const q = buildLinearEquationByVariant("hots-frac");
          return { ...q, id: `lin-hf-${uid}` };
        },
      },
      ...pdEntries,
    ];
  }

  if (topic === "deret") {
    return POLA_ANGKA_TEMPLATE_META.filter((m) => m.tier === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generatePolaAngkaByTemplateId(m.kind, m.tplNum, m.tier);
        const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
        return {
          id: `dr-${q.id}-${uid}`,
          templateId: m.id,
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
      },
    }));
  }

  if (topic === "perbandingan") {
    return PERBANDINGAN_TEMPLATE_META.filter((m) => m.difficulty === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generatePerbandinganByTemplateId(m.id)!;
        const { options, correctKey } = normalizeOptionsFromLegacy(q.options, q.correctAnswer);
        return {
          id: `pb-${q.id}-${uid}`,
          templateId: m.id,
          topic,
          topicLabel: "Perbandingan",
          difficulty,
          prompt: q.prompt,
          options,
          correctKey,
          explanation: q.tip,
        };
      },
    }));
  }

  if (topic === "cerita") {
    // Murni Statistika, Geometri, Kombinatorika & Peluang (Aritmatika Sosial kini topik sendiri!)
    return CERITA_TEMPLATE_META.filter((m) => m.difficulty === difficulty).map((m) => ({
      id: m.id,
      generate: (uid) => {
        const q = generateCeritaByTemplateId(m.id)!;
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
      },
    }));
  }

  // topic === "figural"
  return FIGURAL_TEMPLATES.filter(
    (tpl) => (tpl.level === "hots" ? "hots" : "standard") === difficulty
  ).map((tpl) => {
    const id = `fg-${tpl.level}-${tpl.id}`;
    return {
      id,
      generate: (uid) => {
        const q = tpl.generate();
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
          id: `fg-${tpl.id}-${uid}`,
          templateId: id,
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
      },
    };
  });
}

const catalogCache = new Map<string, PoolTemplateEntry[]>();

function getTopicTemplates(
  topic: SpecificDuelTopic,
  difficulty: DuelDifficulty
): PoolTemplateEntry[] {
  const key = `${topic}:${difficulty}`;
  const cached = catalogCache.get(key);
  if (cached) return cached;
  const built = buildTopicCatalog(topic, difficulty);
  catalogCache.set(key, built);
  return built;
}

export function generateDuelQuestions(
  topic: DuelTopicFilter,
  difficulty: DuelDifficulty,
  count = 5,
  seed?: number
): DuelQuestion[] {
  return runWithSeededRandom(seed, () => {
    const usePersistentBag = typeof seed !== "number" || !Number.isFinite(seed);
    const results: DuelQuestion[] = [];
    const seenPrompts = new Set<string>();

    const topicOrder: SpecificDuelTopic[] =
      topic === "campuran"
        ? (drawFromShuffleBag(
            `topic:campuran:${difficulty}`,
            ALL_SPECIFIC_TOPICS,
            count,
            { persist: usePersistentBag }
          ) as SpecificDuelTopic[])
        : Array.from({ length: count }, () => topic);

    // Hitung kebutuhan jumlah soal per topik dalam batch ini,
    // lalu ambil daftar templateId dari Shuffle Bag masing-masing topik.
    const neededByTopic = new Map<SpecificDuelTopic, number>();
    for (const t of topicOrder) {
      neededByTopic.set(t, (neededByTopic.get(t) ?? 0) + 1);
    }

    const assignedTemplates = new Map<SpecificDuelTopic, PoolTemplateEntry[]>();
    for (const [t, needed] of neededByTopic.entries()) {
      const entries = getTopicTemplates(t, difficulty);
      const entryMap = new Map(entries.map((e) => [e.id, e]));
      const drawnIds = drawFromShuffleBag(
        `tpl:${t}:${difficulty}`,
        entries.map((e) => e.id),
        needed,
        { persist: usePersistentBag }
      );
      assignedTemplates.set(
        t,
        drawnIds
          .map((id) => entryMap.get(id))
          .filter((e): e is PoolTemplateEntry => Boolean(e))
      );
    }

    const topicCursor = new Map<SpecificDuelTopic, number>();

    for (let i = 0; i < count; i++) {
      const targetTopic = topicOrder[i % topicOrder.length];
      const cursor = topicCursor.get(targetTopic) ?? 0;
      topicCursor.set(targetTopic, cursor + 1);
      const entry = assignedTemplates.get(targetTopic)?.[cursor];
      if (!entry) continue;

      let chosen: DuelQuestion | null = null;
      for (let attempt = 0; attempt < 6; attempt++) {
        const uid = Math.floor(Math.random() * 1e9).toString(36);
        const candidate = entry.generate(uid);
        chosen = candidate;
        if (!seenPrompts.has(candidate.prompt)) {
          break;
        }
      }

      if (chosen) {
        seenPrompts.add(chosen.prompt);
        results.push({ ...chosen, id: `${chosen.id}-${i}` });
      }
    }

    return results;
  });
}
