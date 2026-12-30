import {
  buildFourOptions,
  gcd,
  pick,
  pickTemplate,
  randInt,
  type ProceduralQuestionBase,
} from "./seeded-rng";

// =========================================================================
// ARITMATIKA RASIONAL EKSAK (ZERO FLOATING-POINT ERROR)
// =========================================================================

interface Frac {
  n: number;
  d: number;
}

function normFrac(n: number, d = 1): Frac {
  if (d === 0) return { n: 0, d: 1 };
  if (n === 0) return { n: 0, d: 1 };
  const sign = d < 0 ? -1 : 1;
  const nn = n * sign;
  const dd = Math.abs(d);
  const g = gcd(nn, dd);
  return { n: nn / g, d: dd / g };
}

function fAdd(a: Frac, b: Frac): Frac {
  return normFrac(a.n * b.d + b.n * a.d, a.d * b.d);
}

function fSub(a: Frac, b: Frac): Frac {
  return normFrac(a.n * b.d - b.n * a.d, a.d * b.d);
}

function fMul(a: Frac, b: Frac): Frac {
  return normFrac(a.n * b.n, a.d * b.d);
}

function fDiv(a: Frac, b: Frac): Frac {
  return normFrac(a.n * b.d, a.d * b.n);
}

function fEq(a: Frac, b: Frac): boolean {
  return a.n === b.n && a.d === b.d;
}

function fVal(a: Frac): number {
  return a.n / a.d;
}

function fmtFracLatex(f: Frac, mixed = false): string {
  const x = normFrac(f.n, f.d);
  if (x.d === 1) return `$${x.n}$`;
  const neg = x.n < 0;
  const absN = Math.abs(x.n);
  if (mixed && absN > x.d) {
    const whole = Math.floor(absN / x.d);
    const rem = absN % x.d;
    return `$${neg ? "-" : ""}${whole}\\frac{${rem}}{${x.d}}$`;
  }
  return `$${neg ? "-" : ""}\\frac{${absN}}{${x.d}}$`;
}

function fmtDecLatex(num: number, maxDigits = 3): string {
  const rounded = Math.round(num * 10 ** maxDigits) / 10 ** maxDigits;
  const str = String(rounded).replace(".", ",");
  return `$${str}$`;
}

function fmtComma(num: number, maxDigits = 3): string {
  const rounded = Math.round(num * 10 ** maxDigits) / 10 ** maxDigits;
  return String(rounded).replace(".", ",");
}

function buildDistinctFracOptions(
  correct: Frac,
  candidates: Frac[],
  mixed = false
): ReturnType<typeof buildFourOptions> {
  const used: Frac[] = [normFrac(correct.n, correct.d)];
  const distractors: string[] = [];

  for (const raw of candidates) {
    const c = normFrac(raw.n, raw.d);
    if (used.some((u) => fEq(u, c))) continue;
    used.push(c);
    distractors.push(fmtFracLatex(c, mixed));
    if (distractors.length >= 6) break;
  }

  let step = 1;
  while (distractors.length < 3) {
    const alt1 = normFrac(correct.n + step, correct.d);
    const alt2 = normFrac(correct.n - step, correct.d);
    if (!used.some((u) => fEq(u, alt1))) {
      used.push(alt1);
      distractors.push(fmtFracLatex(alt1, mixed));
    }
    if (distractors.length < 3 && !used.some((u) => fEq(u, alt2))) {
      used.push(alt2);
      distractors.push(fmtFracLatex(alt2, mixed));
    }
    step++;
  }

  return buildFourOptions(fmtFracLatex(correct, mixed), distractors);
}

interface PdpTemplate {
  id: string;
  label: string;
  generate: () => ProceduralQuestionBase;
}

// =========================================================================
// 6 TEMPLATE STANDARD (45 detik) — TERINSPIRASI PDF PECAHAN & DESIMAL
// =========================================================================

const STANDARD_TEMPLATES: PdpTemplate[] = [
  {
    id: "pdp-std-campur-3suku",
    label: "Campuran 3 Suku (Pecahan & Desimal)",
    generate: () => {
      // Bentuk: a/3 + d - c/4  (d dalam {0.25, 0.75} sehingga d - c/4 = ±0.5 atau ±1)
      const [a, dVal, c] = pick([
        [1, 0.75, 5],  // 1/3 - 1/2 = -1/6
        [2, 0.25, 5],  // 2/3 - 1 = -1/3
        [2, 0.75, 7],  // 2/3 - 1 = -1/3
        [4, 0.25, 3],  // 4/3 - 1/2 = 5/6
        [1, 0.25, 3],  // 1/3 - 1/2 = -1/6
        [5, 0.75, 7],  // 5/3 - 1 = 2/3
        [1, 0.75, 3],  // 1/3 + 0 = 1/3 -> skip below
        [5, 0.25, 5],  // 5/3 - 1 = 2/3
        [4, 0.75, 5],  // 4/3 - 1/2 = 5/6
        [2, 0.75, 5],  // 2/3 - 1/2 = 1/6
        [1, 0.25, 5],  // 1/3 - 1 = -2/3
        [4, 0.25, 7],  // 4/3 - 3/2 = -1/6
      ].filter(([aa, dd, cc]) => Math.abs(dd - cc / 4) > 0 && aa > 0));

      const f1 = normFrac(a, 3);
      const f2 = normFrac(Math.round(dVal * 100), 100);
      const f3 = normFrac(c, 4);
      const ans = fSub(fAdd(f1, f2), f3);

      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          normFrac(-ans.n, ans.d),
          fAdd(f1, fSub(f3, f2)),
          normFrac(ans.n + 1, ans.d),
          normFrac(ans.n - 1, ans.d),
          normFrac(ans.n, 3),
        ],
        false
      );

      return {
        templateId: "pdp-std-campur-3suku",
        topicLabel: "Hitung Cepat · Pecahan & Desimal",
        prompt: `Hasil dari $\\frac{${a}}{3} + ${fmtComma(dVal)} - \\frac{${c}}{4} = \\dots$`,
        options,
        correctKey,
        explanation: `Ubah ${fmtComma(dVal)} = ${fmtFracLatex(f2)}. Hitung dulu ${fmtFracLatex(f2)} − $\\frac{${c}}{4}$ = ${fmtFracLatex(fSub(f2, f3))}, lalu jumlahkan dengan $\\frac{${a}}{3}$ → ${fmtFracLatex(ans)}.`,
      };
    },
  },
  {
    id: "pdp-std-kurang-bagi-campuran",
    label: "Pengurangan & Pembagian Pecahan Campuran",
    generate: () => {
      // Bentuk: a/b - w c/d ÷ e/d  (penyebut d langsung saling coret!)
      const [a, b, w, c, d, e] = pick([
        [2, 5, 1, 1, 2, 11], // 2/5 - 3/11 = 7/55
        [3, 5, 1, 1, 4, 7],  // 3/5 - 5/7 = -4/35
        [1, 3, 1, 1, 2, 5],  // 1/3 - 3/5 = -4/15
        [2, 3, 1, 1, 4, 7],  // 2/3 - 5/7 = -1/21
        [3, 4, 1, 2, 3, 7],  // 3/4 - 5/7 = 1/28
        [2, 7, 1, 1, 3, 5],  // 2/7 - 4/5 = -18/35
        [1, 4, 1, 1, 3, 5],  // 1/4 - 4/5 = -11/20
        [3, 7, 1, 1, 2, 5],  // 3/7 - 3/5 = -6/35
      ]);
      const fA = normFrac(a, b);
      const fMix = normFrac(w * d + c, d);
      const fE = normFrac(e, d);
      const divRes = fDiv(fMix, fE);
      const ans = fSub(fA, divRes);

      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          normFrac(-ans.n, ans.d),
          normFrac(ans.d, ans.n || 1),
          normFrac(-divRes.n, divRes.d),
          normFrac(divRes.n, divRes.d),
          fSub(fA, fMul(fMix, fE)),
        ],
        false
      );

      return {
        templateId: "pdp-std-kurang-bagi-campuran",
        topicLabel: "Hitung Cepat · Pecahan",
        prompt: `Hasil dari $\\frac{${a}}{${b}} - ${w}\\frac{${c}}{${d}} \\div \\frac{${e}}{${d}} = \\dots$`,
        options,
        correctKey,
        explanation: `Kerjakan pembagian dahulu: $${w}\\frac{${c}}{${d}} \\div \\frac{${e}}{${d}} = \\frac{${w * d + c}}{${d}} \\times \\frac{${d}}{${e}} = \\frac{${w * d + c}}{${e}}$. Lalu $\\frac{${a}}{${b}} - \\frac{${w * d + c}}{${e}} = ${fmtFracLatex(ans).slice(1, -1)}$.`,
      };
    },
  },
  {
    id: "pdp-std-prioritas-4suku",
    label: "Prioritas Operasi 4 Suku Pecahan",
    generate: () => {
      // Bentuk: 1 - 1/a ÷ b/c + 1/d
      const [a, b, c, d] = pick([
        [5, 3, 2, 4], // 1 - 2/15 + 1/4 = 67/60 = 1 7/60
        [4, 5, 2, 3], // 1 - 1/10 + 1/3 = 37/30 = 1 7/30
        [5, 4, 2, 3], // 1 - 1/10 + 1/3 = 37/30 = 1 7/30
        [6, 5, 3, 4], // 1 - 1/10 + 1/4 = 23/20 = 1 3/20
        [4, 3, 2, 5], // 1 - 1/6 + 1/5 = 31/30 = 1 1/30
        [8, 5, 4, 3], // 1 - 1/10 + 1/3 = 37/30
        [6, 7, 3, 5], // 1 - 1/14 + 1/5 = 79/70 = 1 9/70
        [3, 5, 2, 4], // 1 - 2/15 + 1/4 = 67/60
      ]);
      const divTerm = fDiv(normFrac(1, a), normFrac(b, c));
      const ans = fAdd(fSub(normFrac(1, 1), divTerm), normFrac(1, d));

      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          fSub(ans, normFrac(1, 1)),
          fSub(ans, normFrac(2, ans.d)),
          fAdd(ans, normFrac(2, ans.d)),
          fSub(normFrac(1, 1), fAdd(divTerm, normFrac(1, d))),
          fAdd(normFrac(1, 1), fSub(divTerm, normFrac(1, d))),
        ],
        true
      );

      return {
        templateId: "pdp-std-prioritas-4suku",
        topicLabel: "Hitung Cepat · Prioritas Operasi",
        prompt: `Hasil dari $1 - \\frac{1}{${a}} \\div \\frac{${b}}{${c}} + \\frac{1}{${d}} = \\dots$`,
        options,
        correctKey,
        explanation: `Pembagian dikerjakan dahulu: $\\frac{1}{${a}} \\div \\frac{${b}}{${c}} = \\frac{${c}}{${a * b}} = ${fmtFracLatex(divTerm).slice(1, -1)}$. Lalu $1 - ${fmtFracLatex(divTerm).slice(1, -1)} + \\frac{1}{${d}} = ${fmtFracLatex(ans, true).slice(1, -1)}$.`,
      };
    },
  },
  {
    id: "pdp-std-grouping-bulat",
    label: "Trik Kelompok Penyebut Sama (Hasil Bulat)",
    generate: () => {
      // Bentuk: -a/2 + p * q ÷ r - b/2 (hasil selalu bilangan bulat bersih!)
      const [a, b, p, q, r] = pick([
        [7, 5, 3, 4, 12], // -6 + 1 = -5
        [9, 5, 2, 6, 4],  // -7 + 3 = -4
        [5, 3, 4, 6, 8],  // -4 + 3 = -1
        [11, 5, 3, 8, 6], // -8 + 4 = -4
        [7, 3, 5, 4, 10], // -5 + 2 = -3
        [9, 3, 4, 9, 12], // -6 + 3 = -3
        [13, 5, 2, 10, 4],// -9 + 5 = -4
        [11, 7, 3, 12, 6],// -9 + 6 = -3
      ]);
      const mid = (p * q) / r;
      const sumNeg = -(a + b) / 2;
      const ans = normFrac(sumNeg + mid, 1);

      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          normFrac(-ans.n, 1),
          normFrac(ans.n + 2, 1),
          normFrac(ans.n - 2, 1),
          normFrac(ans.n + 3, 1),
          normFrac(mid - (a - b) / 2, 1),
        ],
        false
      );

      return {
        templateId: "pdp-std-grouping-bulat",
        topicLabel: "Hitung Cepat · Grouping",
        prompt: `Hasil dari $-\\frac{${a}}{2} + ${p} \\times ${q} \\div ${r} - \\frac{${b}}{2} = \\dots$`,
        options,
        correctKey,
        explanation: `Kelompokkan penyebut 2: $-\\frac{${a}}{2} - \\frac{${b}}{2} = -\\frac{${a + b}}{2} = ${sumNeg}$. Hitung tengah: $(${p} \\times ${q}) \\div ${r} = ${mid}$. Total: $${sumNeg} + ${mid} = ${ans.n}$.`,
      };
    },
  },
  {
    id: "pdp-std-geser-koma",
    label: "Jebakan Geser Koma (Pecahan × Bulat)",
    generate: () => {
      // Bentuk: (a/b) * m - (1/c) ÷ d + 1/10  dengan c*d = 20 sehingga -0.05 + 0.1 = +0.05
      const [a, b, m, c, d] = pick([
        [2, 6, 12, 5, 4], // 4 + 0,05 = 4,05
        [2, 5, 15, 4, 5], // 6 + 0,05 = 6,05
        [3, 4, 12, 5, 4], // 9 + 0,05 = 9,05
        [2, 4, 14, 4, 5], // 7 + 0,05 = 7,05
        [3, 5, 15, 5, 4], // 9 + 0,05 = 9,05
        [4, 8, 16, 4, 5], // 8 + 0,05 = 8,05
        [2, 3, 15, 5, 4], // 10 + 0,05 = 10,05
        [3, 6, 10, 4, 5], // 5 + 0,05 = 5,05
      ]);
      const base = (a * m) / b;
      const ansVal = Math.round((base - 1 / (c * d) + 0.1) * 100) / 100; // base + 0.05
      const correctStr = fmtDecLatex(ansVal, 2);

      const traps = [
        fmtDecLatex(Math.round(ansVal * 100), 0),
        fmtDecLatex(Math.round(ansVal * 100) / 10, 1),
        fmtDecLatex(Math.round(ansVal * 10) / 100, 3),
        fmtDecLatex(Math.round(ansVal * 100) / 10000, 4),
      ];
      const { options, correctKey } = buildFourOptions(correctStr, traps);

      return {
        templateId: "pdp-std-geser-koma",
        topicLabel: "Hitung Cepat · Desimal",
        prompt: `Hasil dari $\\frac{${a}}{${b}} \\times ${m} - \\frac{1}{${c}} \\div ${d} + \\frac{1}{10} = \\dots$`,
        options,
        correctKey,
        explanation: `Hitung tiap bagian: $\\frac{${a}}{${b}} \\times ${m} = ${base}$, $-\\frac{1}{${c}} \\div ${d} = -\\frac{1}{${c * d}} = -0,05$, dan $\\frac{1}{10} = 0,10$. Jumlahkan: $${base} - 0,05 + 0,10 = ${fmtComma(ansVal, 2)}$.`,
      };
    },
  },
  {
    id: "pdp-std-persen-campuran-desimal",
    label: "Persen, Pecahan Campuran & Desimal",
    generate: () => {
      if (Math.random() < 0.65) {
        // P% + w 1/4 - 1,25  (bagian pecahan saling menghilangkan!)
        const p = pick([125, 135, 145, 155, 165, 175, 185, 195, 215, 225]);
        const w = randInt(2, 5);
        const fSubPart = pick([
          { num: 1, den: 4, sub: 1.25 },
          { num: 3, den: 4, sub: 1.75 },
          { num: 1, den: 2, sub: 1.5 },
        ]);
        const ans = Math.round((p / 100 + w + fSubPart.num / fSubPart.den - fSubPart.sub) * 100) / 100;
        const { options, correctKey } = buildFourOptions(fmtDecLatex(ans, 2), [
          fmtDecLatex(ans - 0.6, 2),
          fmtDecLatex(ans - 1, 2),
          fmtDecLatex(ans + 0.5, 2),
          fmtDecLatex(Math.round((w + fSubPart.num / fSubPart.den) * 100) / 100, 2),
          fmtDecLatex(Math.round((p / 100) * 100) / 100, 2),
        ]);
        return {
          templateId: "pdp-std-persen-campuran-desimal",
          topicLabel: "Hitung Cepat · Persen & Desimal",
          prompt: `Hasil dari $${p}\\% + ${w}\\frac{${fSubPart.num}}{${fSubPart.den}} - ${fmtComma(fSubPart.sub, 2)} = \\dots$`,
          options,
          correctKey,
          explanation: `Ubah $${p}\\% = ${fmtComma(p / 100, 2)}$. Bagian pecahan saling menyederhanakan: $${w}\\frac{${fSubPart.num}}{${fSubPart.den}} - ${fmtComma(fSubPart.sub, 2)} = ${w - 1}$. Total = $${fmtComma(p / 100, 2)} + ${w - 1} = ${fmtComma(ans, 2)}$.`,
        };
      }

      // Variasi improvisasi: p% × M + (a/b) × N - d
      const [p, M, a, b, N] = pick([
        [20, 45, 3, 4, 20], // 9 + 15 = 24
        [25, 64, 2, 5, 30], // 16 + 12 = 28
        [40, 35, 3, 8, 24], // 14 + 9 = 23
        [15, 60, 5, 6, 18], // 9 + 15 = 24
        [30, 50, 3, 5, 25], // 15 + 15 = 30
      ]);
      const d = pick([1.5, 2.5, 3.5, 4.5]);
      const ans = Math.round(((p * M) / 100 + (a * N) / b - d) * 10) / 10;
      const { options, correctKey } = buildFourOptions(fmtDecLatex(ans, 1), [
        fmtDecLatex(ans + 1, 1),
        fmtDecLatex(ans - 1, 1),
        fmtDecLatex(ans + 2, 1),
        fmtDecLatex(ans + d, 1),
      ]);
      return {
        templateId: "pdp-std-persen-campuran-desimal",
        topicLabel: "Hitung Cepat · Persen & Pecahan",
        prompt: `Hasil dari $${p}\\% \\times ${M} + \\frac{${a}}{${b}} \\times ${N} - ${fmtComma(d, 1)} = \\dots$`,
        options,
        correctKey,
        explanation: `$${p}\\% \\times ${M} = ${(p * M) / 100}$, $\\frac{${a}}{${b}} \\times ${N} = ${(a * N) / b}$. Hasil akhir = $${(p * M) / 100} + ${(a * N) / b} - ${fmtComma(d, 1)} = ${fmtComma(ans, 1)}$.`,
      };
    },
  },
  {
    id: "pdp-std-kali-bagi-persen",
    label: "Trik Distributif Persen (a%×b ± c%×d)",
    generate: () => {
      const base = pick([40, 60, 80, 120, 150, 200]);
      const isPlus = Math.random() < 0.5;
      const [p1, p2] = isPlus
        ? pick([[35, 15], [42, 8], [28, 22], [17, 33], [45, 30], [23, 27]])
        : pick([[65, 15], [72, 22], [85, 35], [60, 35], [78, 28], [90, 40]]);
      const netPct = isPlus ? p1 + p2 : p1 - p2;
      const ans = Math.round((base * netPct) / 100);
      const op = isPlus ? "+" : "-";
      const { options, correctKey } = buildFourOptions(`$${ans}$`, [
        `$${ans + 5}$`,
        `$${Math.max(1, ans - 5)}$`,
        `$${ans + 10}$`,
        `$${Math.max(1, ans - 10)}$`,
      ]);
      return {
        templateId: "pdp-std-kali-bagi-persen",
        topicLabel: "Hitung Cepat · Distributif Persen",
        prompt: `Hasil dari $${p1}\\% \\times ${base} ${op} ${p2}\\% \\times ${base} = \\dots$`,
        options,
        correctKey,
        explanation: `Gunakan sifat distributif: $(${p1}\\% ${op} ${p2}\\%) \\times ${base} = ${netPct}\\% \\times ${base} = ${ans}$.`,
      };
    },
  },
  {
    id: "pdp-std-pecahan-senilai-x",
    label: "Proporsi Pecahan & Persen Cepat",
    generate: () => {
      const [a, b] = pick([[2, 3], [3, 4], [3, 5], [4, 5], [5, 6], [5, 8], [3, 8]]);
      const k = randInt(4, 12);
      const d = b * k;
      const x = a * k;
      const { options, correctKey } = buildFourOptions(`$${x}$`, [
        `$${x + a}$`,
        `$${Math.max(1, x - a)}$`,
        `$${x + k}$`,
        `$${x + 2 * a}$`,
      ]);
      return {
        templateId: "pdp-std-pecahan-senilai-x",
        topicLabel: "Hitung Cepat · Proporsi Pecahan",
        prompt: `Jika $\\frac{${a}}{${b}} = \\frac{x}{${d}}$, maka nilai $x = \\dots$`,
        options,
        correctKey,
        explanation: `Karena penyebut dikali ${k} (${b} × ${k} = ${d}), maka pembilang juga dikali ${k}: $x = ${a} \\times ${k} = ${x}$.`,
      };
    },
  },
  {
    id: "pdp-std-akar-kuadrat",
    label: "Akar & Kuadrat Cepat (Trik Satuan 5)",
    generate: () => {
      const c = pick([
        { prompt: "$\\sqrt{1225} + \\sqrt{625} = \\dots$", ans: 60, exp: "$\\sqrt{1225} = 35$ dan $\\sqrt{625} = 25$ → $35 + 25 = 60$." },
        { prompt: "$\\sqrt{2025} - \\sqrt{225} = \\dots$", ans: 30, exp: "$\\sqrt{2025} = 45$ dan $\\sqrt{225} = 15$ → $45 - 15 = 30$." },
        { prompt: "$35^2 - 25^2 = \\dots$", ans: 600, exp: "Gunakan $a^2 - b^2 = (35+25)(35-25) = 60 \\times 10 = 600$." },
        { prompt: "$45^2 - 35^2 = \\dots$", ans: 800, exp: "Gunakan $a^2 - b^2 = (45+35)(45-35) = 80 \\times 10 = 800$." },
        { prompt: "$\\sqrt{3025} - \\sqrt{1225} = \\dots$", ans: 20, exp: "$\\sqrt{3025} = 55$ dan $\\sqrt{1225} = 35$ → $55 - 35 = 20$." },
        { prompt: "$\\sqrt{4225} + \\sqrt{225} = \\dots$", ans: 80, exp: "$\\sqrt{4225} = 65$ dan $\\sqrt{225} = 15$ → $65 + 15 = 80$." },
        { prompt: "$25^2 - 15^2 = \\dots$", ans: 400, exp: "Gunakan $a^2 - b^2 = (25+15)(25-15) = 40 \\times 10 = 400$." },
      ]);
      const step = c.ans >= 100 ? 100 : 10;
      const { options, correctKey } = buildFourOptions(`$${c.ans}$`, [
        `$${c.ans + step}$`,
        `$${Math.max(step, c.ans - step)}$`,
        `$${c.ans + step * 2}$`,
        `$${Math.max(step, c.ans - step * 2)}$`,
      ]);
      return {
        templateId: "pdp-std-akar-kuadrat",
        topicLabel: "Hitung Cepat · Akar & Kuadrat",
        prompt: `Hasil dari ${c.prompt}`,
        options,
        correctKey,
        explanation: c.exp,
      };
    },
  },
  {
    id: "pd-std-campuran-kurung",
    label: "Pecahan Campuran − Perkalian Kurung",
    generate: () => {
      const c = pick([
        { w: 4, p: 1, q: 6, r: 5, s: 3, u: 3, v: 2 },
        { w: 3, p: 1, q: 2, r: 2, s: 3, u: 2, v: 4 },
        { w: 5, p: 1, q: 3, r: 4, s: 5, u: 3, v: 6 },
        { w: 2, p: 3, q: 4, r: 3, s: 5, u: 4, v: 12 },
        { w: 4, p: 2, q: 5, r: 3, s: 4, u: 3, v: 15 },
        { w: 3, p: 2, q: 3, r: 4, s: 9, u: 2, v: 4 },
        { w: 5, p: 1, q: 4, r: 3, s: 2, u: 2, v: 3 },
        { w: 4, p: 1, q: 2, r: 6, s: 5, u: 4, v: 12 },
      ]);
      const left = normFrac(c.w * c.q + c.p, c.q);
      const inside = fAdd(normFrac(1, c.u), normFrac(1, c.v));
      const prod = fMul(normFrac(c.r, c.s), inside);
      const ans = fSub(left, prod);
      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          fAdd(ans, normFrac(1, c.q)),
          fSub(ans, normFrac(1, c.q)),
          fAdd(ans, normFrac(1, 2)),
          fSub(ans, normFrac(1, 2)),
          fAdd(ans, normFrac(1, 1)),
        ],
        true
      );
      return {
        templateId: "pd-std-campuran-kurung",
        topicLabel: "Hitung Cepat · Pecahan & Kurung",
        prompt: `Hasil dari $${c.w}\\frac{${c.p}}{${c.q}} - \\frac{${c.r}}{${c.s}} \\times \\left(\\frac{1}{${c.u}} + \\frac{1}{${c.v}}\\right) = \\dots$`,
        options,
        correctKey,
        explanation: `Hitung dalam kurung dulu: $\\frac{1}{${c.u}} + \\frac{1}{${c.v}} = ${fmtFracLatex(inside).replace(/\$/g, "")}$. Lalu kalikan dengan $\\frac{${c.r}}{${c.s}}$ menjadi ${fmtFracLatex(prod)}. Terakhir kurangkan dari $${c.w}\\frac{${c.p}}{${c.q}} = ${fmtFracLatex(left).replace(/\$/g, "")}$ → ${fmtFracLatex(ans, true)}.`,
      };
    },
  },
  {
    id: "pdp-std-urutan-pecahan",
    label: "Urutan Pecahan, Desimal & Persen",
    generate: () => {
      const bank = [
        [
          { label: "$\\frac{5}{8}$", val: 0.625 },
          { label: "$60\\%$", val: 0.6 },
          { label: "$0,65$", val: 0.65 },
          { label: "$\\frac{11}{20}$", val: 0.55 },
        ],
        [
          { label: "$\\frac{3}{8}$", val: 0.375 },
          { label: "$35\\%$", val: 0.35 },
          { label: "$0,42$", val: 0.42 },
          { label: "$\\frac{2}{5}$", val: 0.4 },
        ],
        [
          { label: "$\\frac{7}{10}$", val: 0.7 },
          { label: "$74\\%$", val: 0.74 },
          { label: "$0,68$", val: 0.68 },
          { label: "$\\frac{3}{4}$", val: 0.75 },
        ],
        [
          { label: "$0,84$", val: 0.84 },
          { label: "$\\frac{4}{5}$", val: 0.8 },
          { label: "$86\\%$", val: 0.86 },
          { label: "$\\frac{7}{8}$", val: 0.875 },
        ],
      ];
      const group = pick(bank);
      const askMax = Math.random() < 0.5;
      const sorted = [...group].sort((a, b) => (askMax ? b.val - a.val : a.val - b.val));
      const target = sorted[0];
      const { options, correctKey } = buildFourOptions(
        target.label,
        sorted.slice(1).map((x) => x.label)
      );
      return {
        templateId: "pdp-std-urutan-pecahan",
        topicLabel: "Hitung Cepat · Banding Pecahan",
        prompt: `Di antara bilangan berikut, manakah yang nilainya paling ${askMax ? "besar" : "kecil"}?`,
        options,
        correctKey,
        explanation: `Ubah ke desimal: ${group.map((g) => `${g.label} = ${String(g.val).replace(".", ",")}`).join(", ")}. Yang paling ${askMax ? "besar" : "kecil"} adalah ${target.label}.`,
      };
    },
  },
];

// =========================================================================
// 6 TEMPLATE HOTS (90 detik) — MULTI-LANGKAH, NEGATIF, KURUNG & KOMPLEKS
// =========================================================================

const HOTS_TEMPLATES: PdpTemplate[] = [
  {
    id: "pdp-hots-rantai-negatif",
    label: "Rantai Negatif & Pecahan Campuran (PDF #6/#16)",
    generate: () => {
      // Bentuk: a/7 - (-k) ÷ (w r/s) × (-n) + (1/u ÷ v/w2)
      const cases = [
        { a: 5, p: 7, k: 5, w: 5, r: 5, s: 6, n: 20, u: 21, v: 3, w2: 27 }, // 5/7 - 120/7 + 3/7 = -112/7 = -16
        { a: 4, p: 7, k: 3, w: 3, r: 1, s: 2, n: 15, u: 35, v: 2, w2: 20 }, // 4/7 - 90/7 + 2/7 = -84/7 = -12
        { a: 3, p: 5, k: 4, w: 2, r: 2, s: 3, n: 12, u: 15, v: 2, w2: 12 }, // 3/5 - 18 + 2/5 = -17
        { a: 6, p: 7, k: 2, w: 2, r: 1, s: 3, n: 21, u: 28, v: 1, w2: 4 },  // 6/7 - 18 + 1/7 = -17
      ];
      const cs = pick(cases);
      const t1 = normFrac(cs.a, cs.p);
      const mix = normFrac(cs.w * cs.s + cs.r, cs.s);
      // -(-k) ÷ mix × (-n) = -(k * n) / mix
      const t2 = fMul(fDiv(normFrac(-cs.k, 1), mix), normFrac(-cs.n, 1));
      const t3 = fDiv(normFrac(1, cs.u), normFrac(cs.v, cs.w2));
      const ans = fAdd(fSub(t1, t2), t3);

      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          fSub(ans, normFrac(1, cs.p)),
          fSub(ans, normFrac(2, cs.p)),
          fSub(ans, normFrac(3, cs.p)),
          fAdd(ans, normFrac(1, cs.p)),
          fAdd(ans, normFrac(2, cs.p)),
        ],
        true
      );

      return {
        templateId: "pdp-hots-rantai-negatif",
        topicLabel: "Hitung Cepat · Pecahan HOTS",
        prompt: `Hasil dari $\\frac{${cs.a}}{${cs.p}} - (-${cs.k}) \\div ${cs.w}\\frac{${cs.r}}{${cs.s}} \\times (-${cs.n}) + \\left(\\frac{1}{${cs.u}} \\div \\frac{${cs.v}}{${cs.w2}}\\right) = \\dots$`,
        options,
        correctKey,
        explanation: `Ubah pecahan campuran dan hitung pembagian/perkalian berurutan: suku tengah = ${fmtFracLatex(fMul(normFrac(-1, 1), t2))}, suku kurung = ${fmtFracLatex(t3)}. Jumlahkan seluruhnya → ${fmtFracLatex(ans, true)}.`,
      };
    },
  },
  {
    id: "pdp-hots-bertingkat-negatif",
    label: "Desimal & Pecahan Bertingkat Negatif (PDF #7/#17)",
    generate: () => {
      // Bentuk: d,5 - (a ÷ b)/c + (-p/q) ÷ (2/(2q))  -> (-p/q) ÷ (1/q) = -p
      const [dInt, a, b, c, p, q] = pick([
        [5, 3, 2, 5, 6, 17],  // 5,5 - 0,3 - 6 = -0,8
        [6, 4, 5, 2, 7, 19],  // 6,5 - 0,4 - 7 = -0,9
        [4, 3, 5, 2, 5, 13],  // 4,5 - 0,3 - 5 = -0,8
        [7, 6, 5, 2, 8, 23],  // 7,5 - 0,6 - 8 = -1,1
        [5, 4, 2, 5, 4, 11],  // 5,5 - 0,4 - 4 = 1,1
        [8, 6, 4, 5, 9, 17],  // 8,5 - 0,3 - 9 = -0,8
        [7, 2, 5, 2, 6, 13],  // 7,5 - 0,2 - 6 = 1,3
      ]);
      const t1 = dInt + 0.5;
      const t2 = a / (b * c);
      const ans = Math.round((t1 - t2 - p) * 10) / 10;

      const { options, correctKey } = buildFourOptions(fmtDecLatex(ans, 1), [
        fmtDecLatex(-ans, 1),
        fmtDecLatex(Math.round((t1 - t2 + p) * 10) / 10, 1),
        fmtDecLatex(Math.round(-(t1 - t2 + p) * 10) / 10, 1),
        fmtDecLatex(Math.round((t1 + t2 - p) * 10) / 10, 1),
        fmtDecLatex(Math.round((ans - 5) * 10) / 10, 1),
      ]);

      return {
        templateId: "pdp-hots-bertingkat-negatif",
        topicLabel: "Hitung Cepat · Pecahan HOTS",
        prompt: `Hasil dari $${fmtComma(t1, 1)} - \\frac{${a} \\div ${b}}{${c}} + \\left(-\\frac{${p}}{${q}}\\right) \\div \\frac{2}{${2 * q}} = \\dots$`,
        options,
        correctKey,
        explanation: `$\\frac{${a} \\div ${b}}{${c}} = ${fmtComma(t2, 1)}$, dan $\\left(-\\frac{${p}}{${q}}\\right) \\div \\frac{2}{${2 * q}} = -\\frac{${p}}{${q}} \\times ${q} = -${p}$. Hasil = $${fmtComma(t1, 1)} - ${fmtComma(t2, 1)} - ${p} = ${fmtComma(ans, 1)}$.`,
      };
    },
  },
  {
    id: "pdp-hots-tiga-kurung-pecahan",
    label: "Tiga Kurung Saling Coret (PDF #9/#19)",
    generate: () => {
      // Bentuk: (1 + a/b) ÷ (2 - c/d) × (e/f - 2)
      const [a, b, c, d, e, f] = pick([
        [7, 8, 1, 4, 3, 5],  // 15/8 ÷ 7/4 × (-7/5) = -3/2
        [2, 3, 1, 2, 4, 5],  // 5/3 ÷ 3/2 × (-6/5) = -4/3
        [1, 3, 1, 3, 3, 4],  // 4/3 ÷ 5/3 × (-5/4) = -1 -> skip below
        [3, 4, 1, 2, 5, 7],  // 7/4 ÷ 3/2 × (-9/7) = -3/2
        [5, 6, 1, 3, 5, 11], // 11/6 ÷ 5/3 × (-17/11) = -17/10 -> clean ones below
        [1, 2, 1, 4, 4, 7],  // 3/2 ÷ 7/4 × (-10/7)
        [3, 5, 2, 5, 4, 9],
        [4, 5, 1, 5, 3, 4],  // 9/5 ÷ 9/5 × (-5/4) = -5/4
        [1, 4, 3, 4, 2, 5],  // 5/4 ÷ 5/4 × (-8/5) = -8/5
        [5, 4, 1, 2, 2, 3],  // 9/4 ÷ 3/2 × (-4/3) = -2
      ].filter((_, idx) => idx !== 2 && idx !== 4 && idx !== 5 && idx !== 6));

      const k1 = fAdd(normFrac(1, 1), normFrac(a, b));
      const k2 = fSub(normFrac(2, 1), normFrac(c, d));
      const k3 = fSub(normFrac(e, f), normFrac(2, 1));
      const ans = fMul(fDiv(k1, k2), k3);

      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          normFrac(-ans.n, ans.d),
          normFrac(ans.d, ans.n || 1),
          normFrac(-ans.d, ans.n || 1),
          normFrac(2, 1),
          normFrac(-2, 1),
        ],
        false
      );

      return {
        templateId: "pdp-hots-tiga-kurung-pecahan",
        topicLabel: "Hitung Cepat · Pecahan HOTS",
        prompt: `Hasil dari $\\left(1 + \\frac{${a}}{${b}}\\right) \\div \\left(2 - \\frac{${c}}{${d}}\\right) \\times \\left(\\frac{${e}}{${f}} - 2\\right) = \\dots$`,
        options,
        correctKey,
        explanation: `Sederhanakan tiap kurung: ${fmtFracLatex(k1)} $\\div$ ${fmtFracLatex(k2)} $\\times$ ${fmtFracLatex(k3)}. Balik pembagi dan lakukan trik coret → ${fmtFracLatex(ans)}.`,
      };
    },
  },
  {
    id: "pdp-hots-tiga-kurung-desimal",
    label: "Tiga Kurung Desimal & Pecahan Campuran (PDF #10/#20)",
    generate: () => {
      // Bentuk: (-d1 + n1/8) ÷ (n2/4 - d2) × (-k + a/3)
      const [d1, n1, n2, d2, k, a] = pick([
        [0.375, 5, 3, 0.25, 6, 2], // 1/4 ÷ 1/2 × (-16/3) = -8/3 = -2 2/3
        [0.625, 7, 5, 0.75, 5, 1], // 1/4 ÷ 1/2 × (-14/3) = -7/3 = -2 1/3
        [0.125, 3, 5, 0.75, 7, 1], // 1/4 ÷ 1/2 × (-20/3) = -10/3 = -3 1/3
        [0.375, 7, 3, 0.25, 4, 2], // 3/8 -> use 0.25 below for exact 1/2
        [0.125, 5, 3, 0.5, 5, 2],  // 1/2 ÷ 1/4 × (-13/3) = -26/3 = -8 2/3
        [0.375, 7, 5, 0.5, 4, 1],  // skip
      ].filter((_, idx) => idx !== 3 && idx !== 5));

      const k1 = fAdd(normFrac(-Math.round(d1 * 1000), 1000), normFrac(n1, 8));
      const k2 = fSub(normFrac(n2, 4), normFrac(Math.round(d2 * 100), 100));
      const k3 = fAdd(normFrac(-k, 1), normFrac(a, 3));
      const ans = fMul(fDiv(k1, k2), k3);

      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          normFrac(-ans.n, ans.d),
          fAdd(ans, normFrac(1, 3)),
          fSub(ans, normFrac(1, 3)),
          normFrac(-2, 1),
          normFrac(2, 1),
        ],
        true
      );

      return {
        templateId: "pdp-hots-tiga-kurung-desimal",
        topicLabel: "Hitung Cepat · Pecahan HOTS",
        prompt: `Hasil dari $\\left(-${fmtComma(d1, 3)} + \\frac{${n1}}{8}\\right) \\div \\left(\\frac{${n2}}{4} - ${fmtComma(d2, 2)}\\right) \\times \\left(-${k} + \\frac{${a}}{3}\\right) = \\dots$`,
        options,
        correctKey,
        explanation: `Kurung 1 = ${fmtFracLatex(k1)}, Kurung 2 = ${fmtFracLatex(k2)}, Kurung 3 = ${fmtFracLatex(k3)}. Hasil = ${fmtFracLatex(fDiv(k1, k2))} $\\times$ ${fmtFracLatex(k3)} = ${fmtFracLatex(ans, true)}.`,
      };
    },
  },
  {
    id: "pdp-hots-pecahan-kompleks",
    label: "Pecahan Bertingkat (Kompleks)",
    generate: () => {
      // Bentuk: (a/b + c/d) / (e/f - g/h)
      const [a, b, c, d, e, f, g, h] = pick([
        [1, 2, 1, 3, 5, 6, 1, 2], // (5/6) / (1/3) = 5/2
        [3, 4, 1, 2, 5, 4, 3, 4], // (5/4) / (1/2) = 5/2 -> alter
        [2, 3, 1, 6, 3, 4, 1, 2], // (5/6) / (1/4) = 10/3
        [1, 4, 1, 2, 5, 8, 1, 4], // (3/4) / (3/8) = 2
        [2, 5, 1, 2, 4, 5, 1, 2], // (9/10) / (3/10) = 3
        [3, 5, 3, 10, 7, 10, 2, 5],// (9/10) / (3/10) = 3
        [1, 3, 1, 2, 7, 6, 1, 3], // (5/6) / (5/6) = 1
        [5, 6, 2, 3, 3, 4, 1, 4], // (3/2) / (1/2) = 3
        [1, 2, 2, 3, 5, 6, 1, 6], // (7/6) / (2/3) = 7/4
        [3, 4, 1, 8, 5, 8, 1, 4], // (7/8) / (3/8) = 7/3
      ]);
      const num = fAdd(normFrac(a, b), normFrac(c, d));
      const den = fSub(normFrac(e, f), normFrac(g, h));
      const ans = fDiv(num, den);

      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          fMul(num, den),
          normFrac(ans.d, ans.n || 1),
          fAdd(ans, normFrac(1, 2)),
          fSub(ans, normFrac(1, 2)),
          fAdd(ans, normFrac(1, 1)),
        ],
        true
      );

      return {
        templateId: "pdp-hots-pecahan-kompleks",
        topicLabel: "Hitung Cepat · Pecahan Kompleks",
        prompt: `Hasil dari $\\frac{\\frac{${a}}{${b}} + \\frac{${c}}{${d}}}{\\frac{${e}}{${f}} - \\frac{${g}}{${h}}} = \\dots$`,
        options,
        correctKey,
        explanation: `Pembilang = ${fmtFracLatex(num)}, penyebut = ${fmtFracLatex(den)}. Maka hasil = ${fmtFracLatex(num)} $\\div$ ${fmtFracLatex(den)} = ${fmtFracLatex(ans, true)}.`,
      };
    },
  },
  {
    id: "pdp-hots-persen-berantai",
    label: "Persen Istimewa, Campuran & Desimal Berantai",
    generate: () => {
      const variants = [
        () => {
          const k = pick([2, 3, 4, 5]);
          const a = pick([1, 2, 3]);
          // 37,5% × 1 3/5 + 125% ÷ 2,5 - a/5 = 3/5 + 1/2 - a/5
          const ans = fSub(fAdd(normFrac(3, 5), normFrac(1, 2)), normFrac(a, 5));
          void k;
          const { options, correctKey } = buildDistinctFracOptions(
            ans,
            [
              fAdd(ans, normFrac(1, 5)),
              fSub(ans, normFrac(1, 5)),
              fAdd(ans, normFrac(1, 2)),
              normFrac(-ans.n, ans.d),
            ],
            false
          );
          return {
            templateId: "pdp-hots-persen-berantai",
            topicLabel: "Hitung Cepat · Persen HOTS",
            prompt: `Hasil dari $37,5\\% \\times 1\\frac{3}{5} + 125\\% \\div 2,5 - \\frac{${a}}{5} = \\dots$`,
            options,
            correctKey,
            explanation: `$37,5\\% = \\frac{3}{8}$, sehingga $\\frac{3}{8} \\times \\frac{8}{5} = \\frac{3}{5}$. Lalu $125\\% \\div 2,5 = 1,25 \\div 2,5 = \\frac{1}{2}$. Total = $\\frac{3}{5} + \\frac{1}{2} - \\frac{${a}}{5} = ${fmtFracLatex(ans).slice(1, -1)}$.`,
          };
        },
        () => {
          const mult = pick([48, 64, 72, 80, 96]);
          const k = pick([6, 8, 10, 12]);
          // 12,5% × mult ÷ 0,4 - 150% × k
          const p1 = (mult / 8) / 0.4;
          const p2 = 1.5 * k;
          const ans = Math.round(p1 - p2);
          const { options, correctKey } = buildFourOptions(`$${ans}$`, [
            `$${ans + 4}$`,
            `$${ans - 4}$`,
            `$${ans + 8}$`,
            `$${Math.round(p1 + p2)}$`,
          ]);
          return {
            templateId: "pdp-hots-persen-berantai",
            topicLabel: "Hitung Cepat · Persen HOTS",
            prompt: `Hasil dari $12,5\\% \\times ${mult} \\div 0,4 - 150\\% \\times ${k} = \\dots$`,
            options,
            correctKey,
            explanation: `$12,5\\% = \\frac{1}{8}$, maka $\\frac{1}{8} \\times ${mult} = ${mult / 8}$. Dibagi $0,4 = \\frac{2}{5}$ menjadi ${p1}. Kurangi $150\\% \\times ${k} = ${p2}$ → $${ans}$.`,
          };
        },
      ];
      return pick(variants)();
    },
  },
  {
    id: "pdp-hots-teleskopik",
    label: "Deret Pecahan Teleskopik Saling Coret",
    generate: () => {
      const n = pick([8, 10, 12, 15, 20, 25]);
      if (Math.random() < 0.5) {
        const ans = normFrac(1, n);
        const { options, correctKey } = buildDistinctFracOptions(
          ans,
          [normFrac(1, n - 1), normFrac(1, n + 1), normFrac(2, n), normFrac(n - 1, n)],
          false
        );
        return {
          templateId: "pdp-hots-teleskopik",
          topicLabel: "Hitung Cepat · Teleskopik HOTS",
          prompt: `Hasil dari $\\left(1 - \\frac{1}{2}\\right)\\left(1 - \\frac{1}{3}\\right)\\left(1 - \\frac{1}{4}\\right)\\cdots\\left(1 - \\frac{1}{${n}}\\right) = \\dots$`,
          options,
          correctKey,
          explanation: `Ubah menjadi perkalian berantai: $\\frac{1}{2} \\times \\frac{2}{3} \\times \\frac{3}{4} \\times \\cdots \\times \\frac{${n - 1}}{${n}}$. Pembilang dan penyebut saling mencoret sehingga tersisa $\\frac{1}{${n}}$.`,
        };
      }
      const ans = normFrac(n - 1, n);
      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [normFrac(1, n), normFrac(n - 2, n), normFrac(n, n + 1), normFrac(n - 1, n + 1)],
        false
      );
      return {
        templateId: "pdp-hots-teleskopik",
        topicLabel: "Hitung Cepat · Teleskopik HOTS",
        prompt: `Hasil dari $\\frac{1}{1 \\times 2} + \\frac{1}{2 \\times 3} + \\frac{1}{3 \\times 4} + \\cdots + \\frac{1}{${n - 1} \\times ${n}} = \\dots$`,
        options,
        correctKey,
        explanation: `Gunakan identitas $\\frac{1}{k(k+1)} = \\frac{1}{k} - \\frac{1}{k+1}$. Seluruh suku tengah saling menghilangkan sehingga tersisa $1 - \\frac{1}{${n}} = \\frac{${n - 1}}{${n}}$.`,
      };
    },
  },
  {
    id: "pdp-hots-akar-nested",
    label: "Selisih Kuadrat & Akar Desimal",
    generate: () => {
      const c = pick([
        { a: "12,5", b: "7,5", op: "-", ans: 20, exp: "Gunakan $\\frac{a^2 - b^2}{a - b} = a + b = 12,5 + 7,5 = 20$." },
        { a: "16,4", b: "3,6", op: "-", ans: 20, exp: "Gunakan $\\frac{a^2 - b^2}{a - b} = a + b = 16,4 + 3,6 = 20$." },
        { a: "18,5", b: "6,5", op: "+", ans: 12, exp: "Gunakan $\\frac{a^2 - b^2}{a + b} = a - b = 18,5 - 6,5 = 12$." },
        { a: "23,7", b: "11,7", op: "+", ans: 12, exp: "Gunakan $\\frac{a^2 - b^2}{a + b} = a - b = 23,7 - 11,7 = 12$." },
        { a: "14,2", b: "5,8", op: "-", ans: 20, exp: "Gunakan $\\frac{a^2 - b^2}{a - b} = a + b = 14,2 + 5,8 = 20$." },
        { a: "27,3", b: "12,3", op: "+", ans: 15, exp: "Gunakan $\\frac{a^2 - b^2}{a + b} = a - b = 27,3 - 12,3 = 15$." },
        { a: "15,5", b: "9,5", op: "-", ans: 25, exp: "Gunakan $\\frac{a^2 - b^2}{a - b} = a + b = 15,5 + 9,5 = 25$." },
      ]);
      const { options, correctKey } = buildFourOptions(`$${c.ans}$`, [
        `$${c.ans + 2}$`,
        `$${c.ans - 2}$`,
        `$${c.ans + 5}$`,
        `$${c.ans - 5}$`,
      ]);
      return {
        templateId: "pdp-hots-akar-nested",
        topicLabel: "Hitung Cepat · Aljabar Desimal HOTS",
        prompt: `Hasil dari $\\frac{(${c.a})^2 - (${c.b})^2}{${c.a} ${c.op} ${c.b}} = \\dots$`,
        options,
        correctKey,
        explanation: c.exp,
      };
    },
  },
  {
    id: "pdp-hots-spldv-cepat",
    label: "SPLDV Simetris Cepat (ax+by=m, bx+ay=n)",
    generate: () => {
      const [a, b] = pick([[3, 2], [4, 3], [5, 2], [5, 3], [6, 5]]);
      const x = randInt(4, 12);
      const y = randInt(2, x - 1);
      const m = a * x + b * y;
      const n = b * x + a * y;
      const askSum = Math.random() < 0.5;
      const ans = askSum ? x + y : x - y;
      const expr = askSum ? "x + y" : "x - y";
      const { options, correctKey } = buildFourOptions(`$${ans}$`, [
        `$${ans + 1}$`,
        `$${Math.max(1, ans - 1)}$`,
        `$${ans + 2}$`,
        `$${ans + 3}$`,
      ]);
      return {
        templateId: "pdp-hots-spldv-cepat",
        topicLabel: "Hitung Cepat · SPLDV Simetris",
        prompt: `Jika $${a}x + ${b}y = ${m}$ dan $${b}x + ${a}y = ${n}$, berapakah nilai $${expr}$?`,
        options,
        correctKey,
        explanation: askSum
          ? `Jumlahkan kedua persamaan: $${a + b}(x + y) = ${m + n} \\implies x + y = ${ans}$.`
          : `Kurangkan kedua persamaan: $${a - b}(x - y) = ${m - n} \\implies x - y = ${ans}$.`,
      };
    },
  },
  {
    id: "pd-hots-pecahan-persen-empat-suku",
    label: "4 Suku Campuran Pecahan & Persen",
    generate: () => {
      const c = pick([
        { a: 13, b: 6, pct: 60, c: 14, d: 12, e: 4, f: 5 },
        { a: 11, b: 4, pct: 25, c: 7, d: 8, e: 3, f: 8 },
        { a: 17, b: 10, pct: 40, c: 9, d: 10, e: 4, f: 5 },
        { a: 7, b: 5, pct: 50, c: 9, d: 10, e: 3, f: 5 },
        { a: 15, b: 8, pct: 75, c: 5, d: 4, e: 5, f: 8 },
        { a: 9, b: 4, pct: 80, c: 6, d: 5, e: 3, f: 4 },
        { a: 13, b: 5, pct: 20, c: 7, d: 10, e: 9, f: 10 },
      ]);
      const t1 = normFrac(c.a, c.b);
      const t2 = normFrac(c.pct, 100);
      const t3 = normFrac(c.c, c.d);
      const t4 = normFrac(c.e, c.f);
      const ans = fAdd(fSub(fAdd(t1, t2), t3), t4);
      const { options, correctKey } = buildDistinctFracOptions(
        ans,
        [
          fAdd(ans, normFrac(1, 5)),
          fSub(ans, normFrac(1, 5)),
          fAdd(ans, normFrac(1, 4)),
          fSub(ans, normFrac(1, 4)),
          fAdd(ans, normFrac(1, 2)),
          fSub(ans, normFrac(1, 2)),
        ],
        true
      );
      return {
        templateId: "pd-hots-pecahan-persen-empat-suku",
        topicLabel: "Hitung Cepat · Pecahan & Persen",
        prompt: `Hasil dari $\\frac{${c.a}}{${c.b}} + ${c.pct}\\% - \\frac{${c.c}}{${c.d}} + \\frac{${c.e}}{${c.f}} = \\dots$`,
        options,
        correctKey,
        explanation: `Ubah $${c.pct}\\% = ${fmtFracLatex(t2).replace(/\$/g, "")}$ lalu sederhanakan $\\frac{${c.c}}{${c.d}} = ${fmtFracLatex(t3).replace(/\$/g, "")}$. Gabungkan suku berpenyebut sama / KPK: hasil akhir = ${fmtFracLatex(ans, true)}.`,
      };
    },
  },
];

export function generatePecahanDesimalQuestion(
  difficulty: "standard" | "hots",
  recentIds: string[] = []
): ProceduralQuestionBase {
  const pool = difficulty === "standard" ? STANDARD_TEMPLATES : HOTS_TEMPLATES;
  return pickTemplate(pool, recentIds).generate();
}

export const PECAHAN_DESIMAL_TEMPLATE_META: {
  id: string;
  difficulty: "standard" | "hots";
  label: string;
}[] = [
  ...STANDARD_TEMPLATES.map((t) => ({ id: t.id, difficulty: "standard" as const, label: t.label })),
  ...HOTS_TEMPLATES.map((t) => ({ id: t.id, difficulty: "hots" as const, label: t.label })),
];

export function generatePecahanDesimalByTemplateId(
  templateId: string
): ProceduralQuestionBase | null {
  const tpl = [...STANDARD_TEMPLATES, ...HOTS_TEMPLATES].find((t) => t.id === templateId);
  return tpl ? tpl.generate() : null;
}
