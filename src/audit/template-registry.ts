import {
  buildLinearEquationByVariant,
  type DuelDifficulty,
  type DuelQuestion,
  type DuelTopicFilter,
} from "@/lib/duel-tiu-pool";
import { generateQuestion as generateHitungQuestion } from "@/lib/game-engine";
import { generateSisaBagiQuestion } from "@/lib/sisa-bagi-engine";
import {
  generatePolaAngkaByTemplateId,
  POLA_ANGKA_TEMPLATE_META,
} from "@/lib/pola-angka-engine";
import {
  generatePerbandinganByTemplateId,
  PERBANDINGAN_TEMPLATE_META,
} from "@/lib/perbandingan-engine";
import {
  generateSilogismeByTemplateId,
  SILOGISME_TEMPLATE_META,
} from "@/lib/silogisme-engine";
import {
  generateKecepatanByTemplateId,
  KECEPATAN_TEMPLATE_META,
} from "@/lib/kecepatan-engine";
import {
  generateUmurByTemplateId,
  UMUR_TEMPLATE_META,
} from "@/lib/umur-engine";
import {
  CERITA_TEMPLATE_META,
  generateCeritaByTemplateId,
} from "@/lib/cerita-engine";
import { generateAritmatikaQuestion } from "@/lib/aritmatika-engine";
import {
  generatePecahanDesimalByTemplateId,
  PECAHAN_DESIMAL_TEMPLATE_META,
} from "@/lib/pecahan-desimal-engine";
import {
  generatePerbandinganKuantitatifByTemplateId,
  PK_TEMPLATE_META,
} from "@/lib/perbandingan-kuantitatif-engine";
import {
  generateKecukupanDataByTemplateId,
  KD_TEMPLATE_META,
} from "@/lib/kecukupan-data-engine";
import { FIGURAL_TEMPLATES } from "@/lib/figural-engine";
import type { FiguralOptionItem } from "@/lib/figural-types";
import {
  buildFourOptions,
  FOUR_OPTION_KEYS,
  runWithSeededRandom,
  shuffle,
} from "@/lib/seeded-rng";

export interface AuditTemplateEntry {
  id: string;
  topic: Exclude<DuelTopicFilter, "campuran">;
  topicLabel: string;
  difficulty: DuelDifficulty;
  label: string;
  generate: (seed: number) => DuelQuestion;
}

function norm4(rawOptions: string[], correctAnswer: string) {
  return buildFourOptions(
    correctAnswer,
    rawOptions.filter((o) => o !== correctAnswer)
  );
}

function buildHitungEntries(): AuditTemplateEntry[] {
  return [
    {
      id: "hc-std-conversion",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat",
      difficulty: "standard",
      label: "Konversi Pecahan ↔ Desimal ↔ Persen",
      generate: (seed) =>
        runWithSeededRandom(seed, () => {
          const q = generateHitungQuestion("conversion", 1);
          const { options, correctKey } = norm4(q.options, q.correctAnswer);
          return {
            id: `hc-std-conv-${seed}`,
            templateId: "hc-std-conversion",
            topic: "hitung-cepat",
            topicLabel: "Hitung Cepat",
            difficulty: "standard",
            prompt: q.prompt,
            options,
            correctKey,
            explanation: q.tip,
          };
        }),
    },
    {
      id: "hc-std-operation",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat",
      difficulty: "standard",
      label: "Operasi Pecahan / Desimal / Persen",
      generate: (seed) =>
        runWithSeededRandom(seed, () => {
          const q = generateHitungQuestion("operation", 1);
          const { options, correctKey } = norm4(q.options, q.correctAnswer);
          return {
            id: `hc-std-op-${seed}`,
            templateId: "hc-std-operation",
            topic: "hitung-cepat",
            topicLabel: "Hitung Cepat",
            difficulty: "standard",
            prompt: q.prompt,
            options,
            correctKey,
            explanation: q.tip,
          };
        }),
    },
    {
      id: "hc-std-linear",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat",
      difficulty: "standard",
      label: "Persamaan Linear 1 Sisi (ax ± b = c)",
      generate: (seed) =>
        runWithSeededRandom(seed, () => buildLinearEquationByVariant("std")),
    },
    {
      id: "hc-hots-algebra",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat · HOTS",
      difficulty: "hots",
      label: "Trik Aljabar & Kali Cepat",
      generate: (seed) =>
        runWithSeededRandom(seed, () => {
          const q = generateHitungQuestion("algebra", 10);
          const { options, correctKey } = norm4(q.options, q.correctAnswer);
          return {
            id: `hc-hots-alg-${seed}`,
            templateId: "hc-hots-algebra",
            topic: "hitung-cepat",
            topicLabel: "Hitung Cepat · HOTS",
            difficulty: "hots",
            prompt: q.prompt,
            options,
            correctKey,
            explanation: q.tip,
          };
        }),
    },
    {
      id: "hc-hots-power",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat · HOTS",
      difficulty: "hots",
      label: "Pangkat, Akar & Eksponen",
      generate: (seed) =>
        runWithSeededRandom(seed, () => {
          const q = generateHitungQuestion("power", 10);
          const { options, correctKey } = norm4(q.options, q.correctAnswer);
          return {
            id: `hc-hots-pow-${seed}`,
            templateId: "hc-hots-power",
            topic: "hitung-cepat",
            topicLabel: "Hitung Cepat · HOTS",
            difficulty: "hots",
            prompt: q.prompt,
            options,
            correctKey,
            explanation: q.tip,
          };
        }),
    },
    {
      id: "hc-hots-comparison",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat · HOTS",
      difficulty: "hots",
      label: "Taksiran, Urutan & P vs Q",
      generate: (seed) =>
        runWithSeededRandom(seed, () => {
          const q = generateHitungQuestion("comparison", 10);
          const { options, correctKey } = norm4(q.options, q.correctAnswer);
          return {
            id: `hc-hots-cmp-${seed}`,
            templateId: "hc-hots-comparison",
            topic: "hitung-cepat",
            topicLabel: "Hitung Cepat · HOTS",
            difficulty: "hots",
            prompt: q.prompt,
            options,
            correctKey,
            explanation: q.tip,
          };
        }),
    },
    {
      id: "hc-hots-sisabagi",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat · Mod",
      difficulty: "hots",
      label: "Uji Sisa Bagi 9 & 11 (Pasangan Setara)",
      generate: (seed) =>
        runWithSeededRandom(seed, () => {
          const q = generateSisaBagiQuestion("pasangan-setara", "mixed", "ratusan", 6);
          const { options, correctKey } = norm4(q.options, q.correctAnswer);
          return {
            id: `hc-hots-sb-${seed}`,
            templateId: "hc-hots-sisabagi",
            topic: "hitung-cepat",
            topicLabel: "Hitung Cepat · Mod",
            difficulty: "hots",
            prompt: q.prompt,
            subPrompt: q.subPrompt,
            options,
            correctKey,
            explanation: `${q.steps.join(" ")} — ${q.tip}`,
          };
        }),
    },
    {
      id: "hc-hots-linear2",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat · HOTS",
      difficulty: "hots",
      label: "Persamaan Linear 2 Sisi (ax ± b = cx ± d)",
      generate: (seed) =>
        runWithSeededRandom(seed, () => buildLinearEquationByVariant("hots-2side")),
    },
    {
      id: "hc-hots-linear-frac",
      topic: "hitung-cepat",
      topicLabel: "Hitung Cepat · HOTS",
      difficulty: "hots",
      label: "Persamaan Linear Pecahan ((ax ± b)/m = n)",
      generate: (seed) =>
        runWithSeededRandom(seed, () => buildLinearEquationByVariant("hots-frac")),
    },
    ...PECAHAN_DESIMAL_TEMPLATE_META.map((m) => ({
      id: m.id,
      topic: "hitung-cepat" as const,
      topicLabel: m.difficulty === "hots" ? "Hitung Cepat · Pecahan HOTS" : "Hitung Cepat · Pecahan & Desimal",
      difficulty: m.difficulty,
      label: m.label,
      generate: (seed: number) =>
        runWithSeededRandom(seed, () => {
          const q = generatePecahanDesimalByTemplateId(m.id)!;
          return {
            id: `${m.id}-${seed}`,
            templateId: q.templateId,
            topic: "hitung-cepat" as const,
            topicLabel: q.topicLabel,
            difficulty: m.difficulty,
            prompt: q.prompt,
            options: q.options,
            correctKey: q.correctKey,
            explanation: q.explanation,
          };
        }),
    })),
  ];
}

function buildDeretEntries(): AuditTemplateEntry[] {
  return POLA_ANGKA_TEMPLATE_META.map((m) => ({
    id: m.id,
    topic: "deret",
    topicLabel: "Deret & Pola",
    difficulty: m.tier,
    label: m.label,
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generatePolaAngkaByTemplateId(m.kind, m.tplNum, m.tier);
        const { options, correctKey } = norm4(q.options, q.correctAnswer);
        return {
          id: `${m.id}-${seed}`,
          templateId: m.id,
          rawDifficulty: q.difficulty,
          topic: "deret",
          topicLabel: `Deret · ${q.patternName}`,
          difficulty: m.tier,
          prompt: q.prompt,
          table: q.table,
          sequence: q.sequence,
          options,
          correctKey,
          explanation: `${q.formulaHint}. ${q.steps.join(" ")} ${q.tip}`,
        };
      }),
  }));
}

function buildPerbandinganEntries(): AuditTemplateEntry[] {
  return PERBANDINGAN_TEMPLATE_META.map((m) => ({
    id: m.id,
    topic: "perbandingan",
    topicLabel: "Perbandingan",
    difficulty: m.difficulty,
    label: m.label,
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generatePerbandinganByTemplateId(m.id)!;
        const { options, correctKey } = norm4(q.options, q.correctAnswer);
        return {
          id: `${m.id}-${seed}`,
          templateId: m.id,
          topic: "perbandingan",
          topicLabel: "Perbandingan",
          difficulty: m.difficulty,
          prompt: q.prompt,
          options,
          correctKey,
          explanation: q.tip,
        };
      }),
  }));
}

function buildSilogismeEntries(): AuditTemplateEntry[] {
  return SILOGISME_TEMPLATE_META.map((m) => ({
    id: m.id,
    topic: "silogisme",
    topicLabel: "Silogisme",
    difficulty: m.difficulty,
    label: m.id.replace(/^sil-(std|hots)-/, "").replace(/-/g, " "),
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generateSilogismeByTemplateId(m.id)!;
        return {
          id: `${m.id}-${seed}`,
          templateId: q.templateId,
          topic: "silogisme",
          topicLabel: q.topicLabel,
          difficulty: m.difficulty,
          prompt: q.prompt,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      }),
  }));
}

function buildKecepatanEntries(): AuditTemplateEntry[] {
  return KECEPATAN_TEMPLATE_META.map((m) => ({
    id: m.id,
    topic: "kecepatan",
    topicLabel: "Kecepatan, Jarak & Waktu",
    difficulty: m.difficulty,
    label: m.id.replace(/^kjw-(std|hots)-/, "").replace(/-/g, " "),
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generateKecepatanByTemplateId(m.id)!;
        return {
          id: `${m.id}-${seed}`,
          templateId: q.templateId,
          topic: "kecepatan",
          topicLabel: q.topicLabel,
          difficulty: m.difficulty,
          prompt: q.prompt,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      }),
  }));
}

function buildUmurEntries(): AuditTemplateEntry[] {
  return UMUR_TEMPLATE_META.map((m) => ({
    id: m.id,
    topic: "umur",
    topicLabel: "Masalah Umur",
    difficulty: m.difficulty,
    label: m.id.replace(/^umr-(std|hots)-/, "").replace(/-/g, " "),
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generateUmurByTemplateId(m.id)!;
        return {
          id: `${m.id}-${seed}`,
          templateId: q.templateId,
          topic: "umur",
          topicLabel: q.topicLabel,
          difficulty: m.difficulty,
          prompt: q.prompt,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      }),
  }));
}

function buildAritmatikaEntries(): AuditTemplateEntry[] {
  return (
    [
      { id: "ar-std-lvl1", level: 1 as const, diff: "standard" as const, label: "Aritmatika Sosial Level 1 (Konsep)" },
      { id: "ar-std-lvl2", level: 2 as const, diff: "standard" as const, label: "Aritmatika Sosial Level 2 (Nominal)" },
      { id: "ar-hots-lvl3", level: 3 as const, diff: "hots" as const, label: "Aritmatika Sosial Level 3 (Kompleks)" },
    ]
  ).map((item) => ({
    id: item.id,
    topic: "aritmatika-sosial",
    topicLabel: "Aritmatika Sosial",
    difficulty: item.diff,
    label: item.label,
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generateAritmatikaQuestion(item.level);
        const { options, correctKey } = norm4(q.options, q.correctAnswer);
        return {
          id: `${item.id}-${seed}`,
          templateId: item.id,
          topic: "aritmatika-sosial",
          topicLabel: "Aritmatika Sosial",
          difficulty: item.diff,
          prompt: q.prompt,
          options,
          correctKey,
          explanation: q.tip,
        };
      }),
  }));
}

function buildCeritaEntries(): AuditTemplateEntry[] {
  return CERITA_TEMPLATE_META.map((m) => ({
    id: m.id,
    topic: "cerita",
    topicLabel: "Soal Cerita",
    difficulty: m.difficulty,
    label: m.id.replace(/^crt-(std|hots)-/, "").replace(/-/g, " "),
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generateCeritaByTemplateId(m.id)!;
        return {
          id: `${m.id}-${seed}`,
          templateId: q.templateId,
          topic: "cerita",
          topicLabel: q.topicLabel,
          difficulty: m.difficulty,
          prompt: q.prompt,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      }),
  }));
}

function buildPkEntries(): AuditTemplateEntry[] {
  return PK_TEMPLATE_META.map((m) => ({
    id: m.id,
    topic: "perbandingan-kuantitatif",
    topicLabel: "Perbandingan Kuantitatif",
    difficulty: m.difficulty,
    label: m.label,
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generatePerbandinganKuantitatifByTemplateId(m.id)!;
        return {
          id: `${m.id}-${seed}`,
          templateId: q.templateId,
          topic: "perbandingan-kuantitatif",
          topicLabel: q.topicLabel,
          difficulty: m.difficulty,
          prompt: q.prompt,
          table: q.table,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      }),
  }));
}

function buildKdEntries(): AuditTemplateEntry[] {
  return KD_TEMPLATE_META.map((m) => ({
    id: m.id,
    topic: "kecukupan-data",
    topicLabel: "Kecukupan Data",
    difficulty: m.difficulty,
    label: m.label,
    generate: (seed) =>
      runWithSeededRandom(seed, () => {
        const q = generateKecukupanDataByTemplateId(m.id)!;
        return {
          id: `${m.id}-${seed}`,
          templateId: q.templateId,
          topic: "kecukupan-data",
          topicLabel: q.topicLabel,
          difficulty: m.difficulty,
          prompt: q.prompt,
          options: q.options,
          correctKey: q.correctKey,
          explanation: q.explanation,
        };
      }),
  }));
}

function buildFiguralEntries(): AuditTemplateEntry[] {
  return FIGURAL_TEMPLATES.map((tpl) => {
    const difficulty: DuelDifficulty = tpl.level === "hots" ? "hots" : "standard";
    return {
      id: `fg-${tpl.level}-${tpl.id}`,
      topic: "figural",
      topicLabel: `Figural · ${tpl.category}`,
      difficulty,
      label: `[${tpl.level.toUpperCase()}] ${tpl.id}`,
      generate: (seed) =>
        runWithSeededRandom(seed, () => {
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
            id: `fg-${tpl.id}-${seed}`,
            templateId: `fg-${tpl.level}-${tpl.id}`,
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
        }),
    };
  });
}

export const ALL_AUDIT_TEMPLATES: AuditTemplateEntry[] = [
  ...buildHitungEntries(),
  ...buildDeretEntries(),
  ...buildPerbandinganEntries(),
  ...buildSilogismeEntries(),
  ...buildKecepatanEntries(),
  ...buildUmurEntries(),
  ...buildAritmatikaEntries(),
  ...buildCeritaEntries(),
  ...buildPkEntries(),
  ...buildKdEntries(),
  ...buildFiguralEntries(),
];
