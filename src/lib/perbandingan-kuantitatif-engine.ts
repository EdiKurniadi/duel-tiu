import type { PolaAngkaTableData } from "./pola-angka-engine";
import {
  buildFourOptions,
  formatIdNumber,
  formatRupiah,
  pick,
  pickTemplate,
  randInt,
  shuffle,
  type CleanOption,
  type OptionKey4,
} from "./seeded-rng";

export interface PkQuestion {
  templateId: string;
  topicLabel: string;
  prompt: string;
  table: PolaAngkaTableData;
  options: CleanOption[];
  correctKey: OptionKey4;
  explanation: string;
}

const PQ_OPT_GT = "P > Q";
const PQ_OPT_LT = "P < Q";
const PQ_OPT_EQ = "P = Q";
const PQ_OPT_ND = "Informasi tidak cukup untuk menentukan hubungan P dan Q";

function buildPqOptions(relation: "gt" | "lt" | "eq" | "nd") {
  const map = {
    gt: PQ_OPT_GT,
    lt: PQ_OPT_LT,
    eq: PQ_OPT_EQ,
    nd: PQ_OPT_ND,
  };
  const all = [PQ_OPT_GT, PQ_OPT_LT, PQ_OPT_EQ, PQ_OPT_ND];
  const correct = map[relation];
  return buildFourOptions(
    correct,
    all.filter((o) => o !== correct)
  );
}

function relationOf(p: number, q: number): "gt" | "lt" | "eq" {
  if (Math.abs(p - q) < 1e-6) return "eq";
  return p > q ? "gt" : "lt";
}

function buildPqrOrderingOptions(p: number, q: number, r: number) {
  const entries = [
    { name: "P", val: p },
    { name: "Q", val: q },
    { name: "R", val: r },
  ].sort((a, b) => a.val - b.val);
  const correct = `${entries[0].name} < ${entries[1].name} < ${entries[2].name}`;
  const allPerms = [
    "P < Q < R",
    "P < R < Q",
    "Q < P < R",
    "Q < R < P",
    "R < P < Q",
    "R < Q < P",
  ].filter((x) => x !== correct);
  return buildFourOptions(correct, shuffle(allPerms).slice(0, 3));
}

interface PkTemplate {
  id: string;
  label: string;
  generate: () => PkQuestion;
}

// =========================================================================
// 7 TEMPLATE STANDARD (45 detik) — P vs Q + P vs Q vs R
// =========================================================================

const STANDARD_TEMPLATES: PkTemplate[] = [
  {
    id: "pk-std-aljabar",
    label: "P vs Q: Persamaan Linear Sederhana",
    generate: () => {
      const x = randInt(4, 14);
      const a = randInt(2, 7);
      const b = randInt(3, 18);
      const c = a * x + b;
      const offset = pick([-2, -1, 0, 1, 2]);
      const qVal = x + offset;
      const rel = relationOf(x, qVal);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-aljabar",
        topicLabel: "Perbandingan Kuantitatif · Aljabar",
        prompt: `Jika $${a}x + ${b} = ${c}$, manakah hubungan yang benar antara kuantitas P dan Q berikut?`,
        table: {
          headers: ["P", "Q"],
          rows: [["$x$", `$${qVal}$`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Dari $${a}x + ${b} = ${c}$ diperoleh $x = ${x}$. Bandingkan $P = ${x}$ dan $Q = ${qVal}$ → ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-pecahan-persen",
    label: "P vs Q: Persen vs Pecahan",
    generate: () => {
      const [pct, m, num, den, n] = pick([
        [25, 80, 1, 3, 60],  // 20 vs 20
        [20, 150, 2, 5, 70], // 30 vs 28
        [15, 80, 1, 4, 56],  // 12 vs 14
        [40, 75, 3, 5, 50],  // 30 vs 30
        [30, 90, 2, 3, 42],  // 27 vs 28
        [25, 120, 3, 4, 36], // 30 vs 27
      ]);
      const pVal = (pct * m) / 100;
      const qVal = (num * n) / den;
      const rel = relationOf(pVal, qVal);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-pecahan-persen",
        topicLabel: "Perbandingan Kuantitatif · Numerik",
        prompt: `Berdasarkan informasi pada tabel berikut, manakah hubungan yang benar antara P dan Q?`,
        table: {
          headers: ["P", "Q"],
          rows: [[`$${pct}\\% \\times ${m}$`, `$\\frac{${num}}{${den}} \\times ${n}$`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = ${pVal}$ dan $Q = ${qVal}$. Jadi hubungan yang tepat adalah ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-kecepatan",
    label: "P vs Q: Jarak & Kecepatan",
    generate: () => {
      const [v1, m1] = pick([[40, 90], [60, 45], [50, 60], [80, 45], [60, 60]]);
      const [v2, m2] = pick([[45, 60], [60, 60], [50, 90], [72, 50], [40, 75]]);
      const d1 = (v1 * m1) / 60;
      const d2 = (v2 * m2) / 60;
      const rel = relationOf(d1, d2);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-kecepatan",
        topicLabel: "Perbandingan Kuantitatif · Jarak",
        prompt: `Bandingkan jarak tempuh kedua perjalanan berikut!`,
        table: {
          headers: ["P", "Q"],
          rows: [
            [`${v1} km/jam selama ${m1} menit`, `${v2} km/jam selama ${m2} menit`],
          ],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = ${v1} \\times \\frac{${m1}}{60} = ${d1}$ km dan $Q = ${v2} \\times \\frac{${m2}}{60} = ${d2}$ km → ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-aritmatika",
    label: "P vs Q: Harga Setelah Diskon",
    generate: () => {
      const priceA = pick([100000, 120000, 150000, 200000, 250000]);
      const discA = pick([10, 20, 25, 30]);
      const priceB = pick([100000, 120000, 160000, 180000, 240000]);
      const discB = pick([10, 15, 20, 25]);
      const finalA = (priceA * (100 - discA)) / 100;
      const finalB = (priceB * (100 - discB)) / 100;
      const rel = relationOf(finalA, finalB);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-aritmatika",
        topicLabel: "Perbandingan Kuantitatif · Diskon",
        prompt: `Manakah hubungan harga akhir kedua barang berikut setelah diskon?`,
        table: {
          headers: ["P", "Q"],
          rows: [
            [`${formatRupiah(priceA)} diskon ${discA}%`, `${formatRupiah(priceB)} diskon ${discB}%`],
          ],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = ${formatRupiah(finalA)}$ dan $Q = ${formatRupiah(finalB)}$ → ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-umur-rasio",
    label: "P vs Q: Rasio & Umur",
    generate: () => {
      const [r1, r2] = pick([[2, 3], [3, 4], [2, 5], [3, 5], [4, 5]]);
      const k = randInt(4, 8);
      const a = r1 * k;
      const b = r2 * k;
      const sum = a + b;
      const diff = b - a;
      const qVal = diff + pick([-4, 0, 4]);
      const rel = relationOf(a, qVal);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-umur-rasio",
        topicLabel: "Perbandingan Kuantitatif · Rasio",
        prompt: `Perbandingan umur Andi dan Budi adalah ${r1} : ${r2} dengan jumlah umur mereka ${sum} tahun.`,
        table: {
          headers: ["P", "Q"],
          rows: [["Umur Andi sekarang", `$${qVal}$ tahun`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `1 bagian = ${sum} / ${r1 + r2} = ${k}. Umur Andi ($P$) = ${a} tahun, $Q = ${qVal}$ tahun → ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-geometri-stat",
    label: "P vs Q: Geometri (Termasuk Kasus D)",
    generate: () => {
      if (Math.random() < 0.45) {
        // Genuine underdetermined case (D): keliling persegi panjang sama tidak menentukan luas!
        const perim = pick([24, 28, 32, 36, 40]);
        const target = Math.floor((perim / 4) ** 2) - pick([4, 7, 9]);
        const { options, correctKey } = buildPqOptions("nd");
        return {
          templateId: "pk-std-geometri-stat",
          topicLabel: "Perbandingan Kuantitatif · Geometri",
          prompt: `Diketahui sebuah persegi panjang memiliki keliling ${perim} cm.`,
          table: {
            headers: ["P", "Q"],
            rows: [["Luas persegi panjang tersebut", `$${target}\\text{ cm}^2$`]],
            direction: "horizontal",
          },
          options,
          correctKey,
          explanation: `Keliling ${perim} cm berarti $p + l = ${perim / 2}$, tetapi banyak pasangan $(p, l)$ yang mungkin menghasilkan luas berbeda (bisa lebih kecil maupun lebih besar dari ${target} cm²). Jadi informasi tidak cukup.`,
        };
      }
      const s = randInt(5, 10);
      const areaSq = s * s;
      const pRect = s + randInt(1, 4);
      const lRect = s - randInt(1, 3);
      const areaRect = pRect * lRect;
      const rel = relationOf(areaSq, areaRect);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-geometri-stat",
        topicLabel: "Perbandingan Kuantitatif · Geometri",
        prompt: `Manakah hubungan luas dua bangun datar berikut?`,
        table: {
          headers: ["P", "Q"],
          rows: [
            [`Luas persegi sisi ${s} cm`, `Luas persegi panjang ${pRect}×${lRect} cm`],
          ],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = ${s}^2 = ${areaSq}$ cm² dan $Q = ${pRect} \\times ${lRect} = ${areaRect}$ cm² → ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-pqr-urut",
    label: "P vs Q vs R: Mengurutkan 3 Nilai",
    generate: () => {
      const sets = [
        { pExpr: "$25\\% \\times 80$", p: 20, qExpr: "$\\frac{3}{5} \\times 40$", q: 24, rExpr: "$\\sqrt{289}$", r: 17 },
        { pExpr: "$\\frac{2}{3} \\times 45$", p: 30, qExpr: "$40\\% \\times 65$", q: 26, rExpr: "$\\sqrt{784}$", r: 28 },
        { pExpr: "$15\\% \\times 120$", p: 18, qExpr: "$\\frac{5}{6} \\times 24$", q: 20, rExpr: "$4^2 - 1$", r: 15 },
        { pExpr: "$\\frac{3}{4} \\times 32$", p: 24, qExpr: "$35\\% \\times 60$", q: 21, rExpr: "$5^2 + 1$", r: 26 },
        { pExpr: "$0,6 \\times 50$", p: 30, qExpr: "$\\frac{4}{5} \\times 40$", q: 32, rExpr: "$75\\% \\times 36$", r: 27 },
        { pExpr: "$20\\% \\times 135$", p: 27, qExpr: "$\\frac{7}{8} \\times 32$", q: 28, rExpr: "$\\sqrt{625}$", r: 25 },
      ];
      const s = pick(sets);
      const { options, correctKey } = buildPqrOrderingOptions(s.p, s.q, s.r);
      return {
        templateId: "pk-std-pqr-urut",
        topicLabel: "Perbandingan Kuantitatif · P, Q, R",
        prompt: `Perhatikan tiga kuantitas berikut. Urutan yang benar dari yang terkecil ke terbesar adalah ...`,
        table: {
          headers: ["P", "Q", "R"],
          rows: [[s.pExpr, s.qExpr, s.rExpr]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Hitung tiap nilai: $P = ${s.p}$, $Q = ${s.q}$, $R = ${s.r}$. Urutan dari terkecil adalah ${options.find((o) => o.key === correctKey)?.label}.`,
      };
    },
  },
  {
    id: "pk-std-akar-pangkat",
    label: "P vs Q: Akar & Pangkat Sederhana",
    generate: () => {
      const pair = pick([
        { pExpr: "$\\sqrt{144} + \\sqrt{81}$", p: 21, qExpr: "$5^2 - 2^2$", q: 21 },
        { pExpr: "$\\sqrt{225} - \\sqrt{36}$", p: 9, qExpr: "$2^3 + 2$", q: 10 },
        { pExpr: "$\\sqrt{169} + \\sqrt{49}$", p: 20, qExpr: "$4^2 + 3$", q: 19 },
        { pExpr: "$3^3 - 2^2$", p: 23, qExpr: "$\\sqrt{625}$", q: 25 },
        { pExpr: "$\\sqrt{196} + 6$", p: 20, qExpr: "$\\sqrt{400}$", q: 20 },
        { pExpr: "$6^2 - \\sqrt{121}$", p: 25, qExpr: "$3^3 - 1$", q: 26 },
        { pExpr: "$\\sqrt{256} + \\sqrt{64}$", p: 24, qExpr: "$5^2 - 3$", q: 22 },
      ]);
      const rel = relationOf(pair.p, pair.q);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-akar-pangkat",
        topicLabel: "Perbandingan Kuantitatif · Akar & Pangkat",
        prompt: `Bandingkan nilai kuantitas P dan Q berikut:`,
        table: { headers: ["P", "Q"], rows: [[pair.pExpr, pair.qExpr]], direction: "horizontal" },
        options,
        correctKey,
        explanation: `$P = ${pair.p}$ dan $Q = ${pair.q}$. Maka ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-deret-jumlah",
    label: "P vs Q: Suku & Jumlah Deret Aritmatika",
    generate: () => {
      const a = randInt(2, 9);
      const b = randInt(2, 5);
      const n = pick([5, 6, 7]);
      const un = a + (n - 1) * b;
      const offset = pick([-4, -2, 0, 2, 4]);
      const qVal = un + offset;
      const rel = relationOf(un, qVal);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-deret-jumlah",
        topicLabel: "Perbandingan Kuantitatif · Deret",
        prompt: `Suatu barisan aritmatika memiliki suku pertama $a = ${a}$ dan beda $b = ${b}$.`,
        table: {
          headers: ["P", "Q"],
          rows: [[`Suku ke-${n} ($U_{${n}}$)`, `$${qVal}$`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = U_{${n}} = ${a} + (${n - 1})(${b}) = ${un}$, sedangkan $Q = ${qVal}$. Jadi ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-berbalik-nilai",
    label: "P vs Q: Perbandingan Berbalik Nilai",
    generate: () => {
      const c = pick([
        { w1: 6, d1: 12, w2: 9, d2: 8 },
        { w1: 8, d1: 15, w2: 12, d2: 10 },
        { w1: 10, d1: 18, w2: 15, d2: 12 },
        { w1: 12, d1: 10, w2: 15, d2: 8 },
        { w1: 9, d1: 16, w2: 12, d2: 12 },
      ]);
      const target = c.d2 + pick([-2, 0, 2, 3]);
      const rel = relationOf(c.d2, target);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-berbalik-nilai",
        topicLabel: "Perbandingan Kuantitatif · Berbalik Nilai",
        prompt: `Suatu pekerjaan selesai dalam ${c.d1} hari oleh ${c.w1} pekerja.`,
        table: {
          headers: ["P", "Q"],
          rows: [[`Lama selesai oleh ${c.w2} pekerja (hari)`, `${target} hari`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Berbalik nilai: $P = \\frac{${c.w1} \\times ${c.d1}}{${c.w2}} = ${c.d2}$ hari, dibandingkan $Q = ${target}$ hari. Jadi ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-std-pqr-hitung",
    label: "P vs Q vs R: Pecahan, Desimal & Persen",
    generate: () => {
      const sets = [
        { pExpr: "$0,35$", p: 0.35, qExpr: "$\\frac{3}{8}$", q: 0.375, rExpr: "$32\\%$", r: 0.32 },
        { pExpr: "$\\frac{5}{8}$", p: 0.625, qExpr: "$60\\%$", q: 0.6, rExpr: "$0,65$", r: 0.65 },
        { pExpr: "$45\\%$", p: 0.45, qExpr: "$\\frac{1}{2}$", q: 0.5, rExpr: "$0,42$", r: 0.42 },
        { pExpr: "$\\frac{7}{20}$", p: 0.35, qExpr: "$0,38$", q: 0.38, rExpr: "$30\\%$", r: 0.3 },
        { pExpr: "$0,72$", p: 0.72, qExpr: "$\\frac{3}{4}$", q: 0.75, rExpr: "$70\\%$", r: 0.7 },
        { pExpr: "$85\\%$", p: 0.85, qExpr: "$\\frac{4}{5}$", q: 0.8, rExpr: "$0,88$", r: 0.88 },
      ];
      const s = pick(sets);
      const { options, correctKey } = buildPqrOrderingOptions(s.p, s.q, s.r);
      return {
        templateId: "pk-std-pqr-hitung",
        topicLabel: "Perbandingan Kuantitatif · P, Q, R",
        prompt: `Urutkan ketiga bilangan berikut dari yang terkecil ke yang terbesar:`,
        table: {
          headers: ["P", "Q", "R"],
          rows: [[s.pExpr, s.qExpr, s.rExpr]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Ubah ke desimal: $P = ${String(s.p).replace(".", ",")}$, $Q = ${String(s.q).replace(".", ",")}$, $R = ${String(s.r).replace(".", ",")}$. Urutan terkecil ke terbesar: ${options.find((o) => o.key === correctKey)?.label}.`,
      };
    },
  },
  {
    id: "pk-std-operasi-pecahan-xy",
    label: "P vs Q: Jumlah vs Kali Pecahan",
    generate: () => {
      const c = pick([
        { pExpr: "$\\frac{7}{4} + \\frac{5}{6}$", qExpr: "$\\frac{3}{2} \\times \\frac{7}{3}$", p: 31 / 12, q: 7 / 2, pStr: "31/12 (≈2,58)", qStr: "7/2 (3,5)" },
        { pExpr: "$\\frac{2}{3} \\times \\frac{9}{4}$", qExpr: "$\\frac{3}{2} + \\frac{1}{6}$", p: 1.5, q: 5 / 3, pStr: "3/2 (1,5)", qStr: "5/3 (≈1,67)" },
        { pExpr: "$\\frac{5}{8} + \\frac{1}{4}$", qExpr: "$\\frac{3}{4} \\times 2$", p: 0.875, q: 1.5, pStr: "7/8 (0,875)", qStr: "3/2 (1,5)" },
        { pExpr: "$\\frac{5}{6} + \\frac{2}{3}$", qExpr: "$\\frac{3}{4} \\times 2$", p: 1.5, q: 1.5, pStr: "3/2 (1,5)", qStr: "3/2 (1,5)" },
        { pExpr: "$\\frac{3}{2} + \\frac{3}{4}$", qExpr: "$\\frac{5}{3} \\times \\frac{6}{5}$", p: 2.25, q: 2, pStr: "9/4 (2,25)", qStr: "2" },
        { pExpr: "$\\frac{4}{5} + \\frac{7}{10}$", qExpr: "$\\frac{3}{2} \\times 1$", p: 1.5, q: 1.5, pStr: "3/2 (1,5)", qStr: "3/2 (1,5)" },
        { pExpr: "$\\frac{7}{3} + \\frac{1}{6}$", qExpr: "$\\frac{5}{4} \\times \\frac{8}{5}$", p: 2.5, q: 2, pStr: "5/2 (2,5)", qStr: "2" },
      ]);
      const rel = relationOf(c.p, c.q);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-std-operasi-pecahan-xy",
        topicLabel: "Perbandingan Kuantitatif · Pecahan",
        prompt: "Bandingkan nilai P dan Q dari hasil operasi pecahan berikut.",
        table: {
          headers: ["P", "Q"],
          rows: [[c.pExpr, c.qExpr]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = ${c.pStr}$ dan $Q = ${c.qStr}$, sehingga ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
];

// =========================================================================
// 7 TEMPLATE HOTS (90 detik) — P vs Q + P vs Q vs R KONSEPTUAL & MULTI-TAHAP
// =========================================================================

const HOTS_TEMPLATES: PkTemplate[] = [
  {
    id: "pk-hots-aljabar-tanda",
    label: "P vs Q: Jebakan Pangkat & Tanda Negatif",
    generate: () => {
      if (Math.random() < 0.5) {
        const k = randInt(3, 12);
        const { options, correctKey } = buildPqOptions("nd");
        return {
          templateId: "pk-hots-aljabar-tanda",
          topicLabel: "Perbandingan Kuantitatif · Aljabar",
          prompt: `Diketahui $x$ adalah bilangan real yang memenuhi $x^2 = ${k * k}$. Manakah hubungan yang benar antara P dan Q?`,
          table: {
            headers: ["P", "Q"],
            rows: [["$x$", `$${k}$`]],
            direction: "horizontal",
          },
          options,
          correctKey,
          explanation: `Persamaan $x^2 = ${k * k}$ memiliki dua solusi: $x = ${k}$ (berarti $P = Q$) atau $x = -${k}$ (berarti $P < Q$). Tanpa syarat tanda $x$, hubungan tidak dapat ditentukan.`,
        };
      }
      const x = -randInt(5, 9);
      const y = -randInt(1, 4);
      const rel = relationOf(x * x, y * y);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-hots-aljabar-tanda",
        topicLabel: "Perbandingan Kuantitatif · Aljabar",
        prompt: `Jika diketahui $x < y < 0$, dengan $x = ${x}$ dan $y = ${y}$, manakah hubungan yang benar?`,
        table: {
          headers: ["P", "Q"],
          rows: [["$x^2 - y$", "$y^2 - x$"]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = ${x * x} - (${y}) = ${x * x - y}$ dan $Q = ${y * y} - (${x}) = ${y * y - x}$. Jadi $P > Q$.`,
      };
    },
  },
  {
    id: "pk-hots-proyek-rasio",
    label: "P vs Q: Proyek Terhenti vs Target",
    generate: () => {
      const c = pick([
        { w1: 12, done: 8, stop: 4, remTarget: 12 }, // added = 4
        { w1: 15, done: 10, stop: 4, remTarget: 12 }, // added = 5
        { w1: 18, done: 9, stop: 4, remTarget: 12 }, // added = 6
        { w1: 24, done: 6, stop: 4, remTarget: 12 }, // added = 8
      ]);
      const totalDays = c.done + c.remTarget + c.stop;
      const added = (c.w1 * (c.remTarget + c.stop)) / c.remTarget - c.w1;
      const qVal = added + pick([-2, 0, 2]);
      const rel = relationOf(added, qVal);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-hots-proyek-rasio",
        topicLabel: "Perbandingan Kuantitatif · Proyek",
        prompt: `Proyek direncanakan selesai dalam ${totalDays} hari oleh ${c.w1} pekerja. Setelah bekerja ${c.done} hari, proyek terhenti ${c.stop} hari.`,
        table: {
          headers: ["P", "Q"],
          rows: [["Tambahan pekerja agar tepat waktu", `$${qVal}$ pekerja`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Sisa hari awal ${c.remTarget + c.stop}, efektif ${c.remTarget}. Total pekerja = ${c.w1 + added}, sehingga tambahan $P = ${added}$ pekerja. Bandingkan dengan $Q = ${qVal}$.`,
      };
    },
  },
  {
    id: "pk-hots-kecepatan-harmonis",
    label: "P vs Q: Rata-rata Harmonis vs Aritmatika",
    generate: () => {
      const [v1, v2, harm] = pick([
        [30, 60, 40],
        [40, 60, 48],
        [60, 90, 72],
        [40, 120, 60],
        [50, 75, 60],
      ]);
      const arith = (v1 + v2) / 2;
      const swap = Math.random() < 0.5;
      const rel = swap ? "gt" : "lt";
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-hots-kecepatan-harmonis",
        topicLabel: "Perbandingan Kuantitatif · Kecepatan",
        prompt: `Raka pergi dari Kota A ke B dengan kecepatan ${v1} km/jam dan pulang melalui rute sama dengan kecepatan ${v2} km/jam.`,
        table: {
          headers: ["P", "Q"],
          rows: [
            swap
              ? [`$${arith}$ km/jam`, "Kecepatan rata-rata pulang-pergi"]
              : ["Kecepatan rata-rata pulang-pergi", `$${arith}$ km/jam`],
          ],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Kecepatan rata-rata pulang-pergi memakai rata-rata harmonis: $\\frac{2(${v1})(${v2})}{${v1}+${v2}} = ${harm}$ km/jam, selalu lebih kecil daripada rata-rata biasa ${arith} km/jam.`,
      };
    },
  },
  {
    id: "pk-hots-aritmatika-bertingkat",
    label: "P vs Q: Diskon Bertingkat vs Diskon Tunggal",
    generate: () => {
      const price = pick([200000, 400000, 500000]);
      const [d1, d2] = pick([[20, 10], [30, 20], [25, 20], [40, 10]]);
      const singlePct = d1 + d2;
      const payChain = (price * (100 - d1) * (100 - d2)) / 10000;
      const paySingle = (price * (100 - singlePct)) / 100;
      const rel = relationOf(payChain, paySingle);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-hots-aritmatika-bertingkat",
        topicLabel: "Perbandingan Kuantitatif · Diskon",
        prompt: `Sebuah barang seharga ${formatRupiah(price)} ditawarkan dengan dua skema potongan harga berikut:`,
        table: {
          headers: ["P", "Q"],
          rows: [[`Harga akhir diskon ${d1}% + ${d2}%`, `Harga akhir diskon tunggal ${singlePct}%`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Diskon bertingkat memberi harga akhir ${formatRupiah(payChain)} (setara diskon ${100 - ((100 - d1) * (100 - d2)) / 100}%), lebih mahal daripada diskon tunggal ${singlePct}% yaitu ${formatRupiah(paySingle)}. Jadi $P > Q$.`,
      };
    },
  },
  {
    id: "pk-hots-kombinatorika-peluang",
    label: "P vs Q: Kombinasi & Peluang Tanpa Kembali",
    generate: () => {
      const n = pick([5, 6, 7]);
      const c2 = (n * (n - 1)) / 2;
      const p2 = (n - 2) * (n - 3);
      const rel = relationOf(c2, p2);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-hots-kombinatorika-peluang",
        topicLabel: "Perbandingan Kuantitatif · Kombinatorika",
        prompt: `Bandingkan nilai dua ekspresi kombinatorika berikut:`,
        table: {
          headers: ["P", "Q"],
          rows: [[`$C(${n}, 2)$`, `$P(${n - 2}, 2)$`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = C(${n}, 2) = \\frac{${n}\\times${n - 1}}{2} = ${c2}$, sedangkan $Q = P(${n - 2}, 2) = ${n - 2}\\times${n - 3} = ${p2}$. Jadi ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-hots-geometri-stat-ambig",
    label: "P vs Q: Kendala Tak Tunggal (Kasus D)",
    generate: () => {
      const sum = randInt(8, 16);
      const target = Math.floor((sum / 2) ** 2) - randInt(2, 6);
      const { options, correctKey } = buildPqOptions("nd");
      return {
        templateId: "pk-hots-geometri-stat-ambig",
        topicLabel: "Perbandingan Kuantitatif · Aljabar",
        prompt: `Diketahui $a$ dan $b$ adalah bilangan real yang memenuhi $a + b = ${sum}$.`,
        table: {
          headers: ["P", "Q"],
          rows: [["$a \\times b$", `$${target}$`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Hasil kali $ab$ bisa bernilai lebih besar dari $${target}$ (mis. saat $a = b = ${sum / 2}$) maupun lebih kecil (mis. saat $a = 0, b = ${sum}$). Informasi tidak cukup.`,
      };
    },
  },
  {
    id: "pk-hots-pqr-urut",
    label: "P vs Q vs R: Interval Aljabar & Aplikasi 3 Skenario",
    generate: () => {
      const variants = [
        () => {
          // Interval 0 < x < 1: x^2 < x < sqrt(x)
          const pExpr = "$x$";
          const qExpr = "$x^2$";
          const rExpr = "$\\sqrt{x}$";
          const { options, correctKey } = buildPqrOrderingOptions(0.25, 0.0625, 0.5);
          return {
            templateId: "pk-hots-pqr-urut",
            topicLabel: "Perbandingan Kuantitatif · P, Q, R",
            prompt: `Jika diketahui $0 < x < 1$, urutan hubungan ketiga kuantitas berikut dari yang terkecil ke terbesar adalah ...`,
            table: { headers: ["P", "Q", "R"], rows: [[pExpr, qExpr, rExpr]], direction: "horizontal" as const },
            options,
            correctKey,
            explanation: `Uji dengan $x = \\frac{1}{4}$: $P = 0,25$, $Q = 0,0625$, $R = 0,5$. Sehingga $Q < P < R$.`,
          };
        },
        () => {
          // Interval -1 < x < 0: x < x^3 < x^2
          const { options, correctKey } = buildPqrOrderingOptions(-0.5, 0.25, -0.125);
          return {
            templateId: "pk-hots-pqr-urut",
            topicLabel: "Perbandingan Kuantitatif · P, Q, R",
            prompt: `Jika diketahui $-1 < x < 0$, urutan ketiga kuantitas berikut dari yang terkecil ke terbesar adalah ...`,
            table: { headers: ["P", "Q", "R"], rows: [["$x$", "$x^2$", "$x^3$"]], direction: "horizontal" as const },
            options,
            correctKey,
            explanation: `Uji dengan $x = -\\frac{1}{2}$: $P = -0,5$, $Q = 0,25$, $R = -0,125$. Sehingga $P < R < Q$.`,
          };
        },
        () => {
          // 3 skenario diskon: harga akhir dari Rp100.000
          const { options, correctKey } = buildPqrOrderingOptions(60000, 64000, 63000);
          return {
            templateId: "pk-hots-pqr-urut",
            topicLabel: "Perbandingan Kuantitatif · P, Q, R",
            prompt: `Barang seharga Rp100.000 mendapat 3 tawaran diskon berikut. Urutan harga akhir dari termurah ke termahal adalah ...`,
            table: {
              headers: ["P", "Q", "R"],
              rows: [["Diskon tunggal 40%", "Diskon 20% + 20%", "Diskon 30% + 10%"]],
              direction: "horizontal" as const,
            },
            options,
            correctKey,
            explanation: `$P = \\text{Rp60.000}$, $Q = 100.000 \\times 0,8 \\times 0,8 = \\text{Rp64.000}$, $R = 100.000 \\times 0,7 \\times 0,9 = \\text{Rp63.000}$. Urutan termurah: $P < R < Q$.`,
          };
        },
        () => {
          // 3 kombinasi/permutasi
          const { options, correctKey } = buildPqrOrderingOptions(15, 20, 24);
          return {
            templateId: "pk-hots-pqr-urut",
            topicLabel: "Perbandingan Kuantitatif · P, Q, R",
            prompt: `Urutan ketiga nilai kombinatorika berikut dari yang terkecil ke terbesar adalah ...`,
            table: {
              headers: ["P", "Q", "R"],
              rows: [["$C(6, 2)$", "$P(5, 2)$", "$4!$"]],
              direction: "horizontal" as const,
            },
            options,
            correctKey,
            explanation: `$P = 15$, $Q = 20$, $R = 24$. Sehingga $P < Q < R$.`,
          };
        },
        () => {
          // 3 kecepatan: konversi m/s, km/jam, harmonis
          const { options, correctKey } = buildPqrOrderingOptions(54, 48, 50);
          return {
            templateId: "pk-hots-pqr-urut",
            topicLabel: "Perbandingan Kuantitatif · P, Q, R",
            prompt: `Urutan ketiga kecepatan berikut dari yang terlambat ke tercepat adalah ...`,
            table: {
              headers: ["P", "Q", "R"],
              rows: [["15 m/detik", "PP 40 & 60 km/jam", "50 km/jam"]],
              direction: "horizontal" as const,
            },
            options,
            correctKey,
            explanation: `$P = 15 \\times \\frac{18}{5} = 54$ km/jam, $Q = \\frac{2(40)(60)}{100} = 48$ km/jam, $R = 50$ km/jam. Sehingga $Q < R < P$.`,
          };
        },
      ];
      return pick(variants)();
    },
  },
  {
    id: "pk-hots-persamaan-kuadrat",
    label: "P vs Q: Akar Persamaan Kuadrat (Termasuk Kasus D)",
    generate: () => {
      const pair = pick([[2, 6], [3, 7], [1, 5], [2, 8], [4, 8]]);
      const [r1, r2] = pair;
      const sum = r1 + r2;
      const prod = r1 * r2;
      if (Math.random() < 0.5) {
        const mid = (r1 + r2) / 2;
        const { options, correctKey } = buildPqOptions("nd");
        return {
          templateId: "pk-hots-persamaan-kuadrat",
          topicLabel: "Perbandingan Kuantitatif · Kuadrat",
          prompt: `Diketahui $x$ memenuhi persamaan $x^2 - ${sum}x + ${prod} = 0$.`,
          table: { headers: ["P", "Q"], rows: [["$x$", `$${mid}$`]], direction: "horizontal" },
          options,
          correctKey,
          explanation: `Persamaan terfaktor menjadi $(x - ${r1})(x - ${r2}) = 0$, sehingga $x = ${r1}$ (< ${mid}) atau $x = ${r2}$ (> ${mid}). Informasi tidak cukup untuk menentukan hubungan P dan Q.`,
        };
      }
      const rel = relationOf(sum, prod);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-hots-persamaan-kuadrat",
        topicLabel: "Perbandingan Kuantitatif · Kuadrat",
        prompt: `Diketahui $x_1$ dan $x_2$ adalah akar-akar dari $x^2 - ${sum}x + ${prod} = 0$.`,
        table: { headers: ["P", "Q"], rows: [["$x_1 + x_2$", "$x_1 \\cdot x_2$"]], direction: "horizontal" },
        options,
        correctKey,
        explanation: `Menurut Vieta: $P = x_1 + x_2 = ${sum}$ dan $Q = x_1 x_2 = ${prod}$. Maka ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-hots-ketaksamaan-pecahan",
    label: "P vs Q: Ketaksamaan Aljabar pada Domain",
    generate: () => {
      const mode = pick(["pos_frac", "neg_pos_sq", "nd_sign"] as const);
      if (mode === "pos_frac") {
        const { options, correctKey } = buildPqOptions("lt");
        return {
          templateId: "pk-hots-ketaksamaan-pecahan",
          topicLabel: "Perbandingan Kuantitatif · Ketaksamaan",
          prompt: `Diketahui $0 < a < b$.`,
          table: { headers: ["P", "Q"], rows: [["$\\frac{a}{b}$", "$\\frac{b}{a}$"]], direction: "horizontal" },
          options,
          correctKey,
          explanation: `Karena $0 < a < b$, maka $\\frac{a}{b} < 1$ sedangkan $\\frac{b}{a} > 1$. Jadi $P < Q$.`,
        };
      }
      if (mode === "neg_pos_sq") {
        const { options, correctKey } = buildPqOptions("gt");
        return {
          templateId: "pk-hots-ketaksamaan-pecahan",
          topicLabel: "Perbandingan Kuantitatif · Ketaksamaan",
          prompt: `Diketahui $a < 0 < b$.`,
          table: { headers: ["P", "Q"], rows: [["$a^2$", "$ab$"]], direction: "horizontal" },
          options,
          correctKey,
          explanation: `Karena $a < 0$, maka $a^2 > 0$. Sementara $a < 0$ dan $b > 0$ menyebabkan $ab < 0$. Jadi $P > Q$.`,
        };
      }
      const { options, correctKey } = buildPqOptions("nd");
      return {
        templateId: "pk-hots-ketaksamaan-pecahan",
        topicLabel: "Perbandingan Kuantitatif · Ketaksamaan",
        prompt: `Diketahui $a < b$ dan $a, b \\neq 0$.`,
        table: { headers: ["P", "Q"], rows: [["$\\frac{1}{a}$", "$\\frac{1}{b}$"]], direction: "horizontal" },
        options,
        correctKey,
        explanation: `Jika $a=1, b=2$ maka $P > Q$, tetapi jika $a=-1, b=2$ maka $P = -1 < Q = \\frac{1}{2}$. Informasi tidak cukup.`,
      };
    },
  },
  {
    id: "pk-hots-kerja-bersama",
    label: "P vs Q: Waktu Kerja Gabungan vs Target",
    generate: () => {
      const pair = pick([
        { t1: 12, t2: 6, comb: 4 },
        { t1: 15, t2: 10, comb: 6 },
        { t1: 20, t2: 5, comb: 4 },
        { t1: 30, t2: 15, comb: 10 },
        { t1: 30, t2: 20, comb: 12 },
        { t1: 24, t2: 8, comb: 6 },
      ]);
      const target = pair.comb + pick([-2, 0, 1, 2]);
      const rel = relationOf(pair.comb, target);
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-hots-kerja-bersama",
        topicLabel: "Perbandingan Kuantitatif · Kerja Bersama",
        prompt: `Mesin A menyelesaikan satu batch dalam ${pair.t1} jam, sedangkan mesin B dalam ${pair.t2} jam.`,
        table: {
          headers: ["P", "Q"],
          rows: [["Waktu jika bekerja bersama (jam)", `${target} jam`]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `$P = \\frac{${pair.t1} \\times ${pair.t2}}{${pair.t1} + ${pair.t2}} = ${pair.comb}$ jam, sedangkan $Q = ${target}$ jam. Maka ${rel === "gt" ? "P > Q" : rel === "lt" ? "P < Q" : "P = Q"}.`,
      };
    },
  },
  {
    id: "pk-hots-pqr-geometri-stat",
    label: "P vs Q vs R: Geometri, Statistika & Bunga",
    generate: () => {
      const variants = [
        () => {
          // Bunga tunggal 3 rekening (dalam ribu rupiah)
          const { options, correctKey } = buildPqrOrderingOptions(240, 270, 200);
          return {
            templateId: "pk-hots-pqr-geometri-stat",
            topicLabel: "Perbandingan Kuantitatif · P, Q, R",
            prompt: `Urutan nominal bunga tunggal tahunan berikut dari yang terkecil ke terbesar adalah ...`,
            table: {
              headers: ["P", "Q", "R"],
              rows: [["Rp4 jt × 6%", "Rp3 jt × 9%", "Rp2,5 jt × 8%"]],
              direction: "horizontal" as const,
            },
            options,
            correctKey,
            explanation: `$P = \\text{Rp240.000}$, $Q = \\text{Rp270.000}$, $R = \\text{Rp200.000}$. Urutan terkecil ke terbesar: $R < P < Q$.`,
          };
        },
        () => {
          // Luas 3 bangun datar
          const { options, correctKey } = buildPqrOrderingOptions(64, 70, 60);
          return {
            templateId: "pk-hots-pqr-geometri-stat",
            topicLabel: "Perbandingan Kuantitatif · P, Q, R",
            prompt: `Urutan luas tiga bangun datar berikut dari yang terkecil ke terbesar adalah ...`,
            table: {
              headers: ["P", "Q", "R"],
              rows: [["Persegi s = 8 cm", "Persegi pjg 10×7 cm", "Segitiga a=12, t=10 cm"]],
              direction: "horizontal" as const,
            },
            options,
            correctKey,
            explanation: `$P = 64$ cm², $Q = 70$ cm², $R = \\frac{1}{2}(12)(10) = 60$ cm². Urutan: $R < P < Q$.`,
          };
        },
        () => {
          // Rata-rata berbobot 3 skenario
          const { options, correctKey } = buildPqrOrderingOptions(76, 78, 75);
          return {
            templateId: "pk-hots-pqr-geometri-stat",
            topicLabel: "Perbandingan Kuantitatif · P, Q, R",
            prompt: `Urutan nilai rata-rata gabungan tiga kelas berikut dari yang terendah ke tertinggi adalah ...`,
            table: {
              headers: ["P", "Q", "R"],
              rows: [["2×70 & 3×80", "1×90 & 2×72", "1×60 & 3×80"]],
              direction: "horizontal" as const,
            },
            options,
            correctKey,
            explanation: `$P = \\frac{140+240}{5} = 76$, $Q = \\frac{90+144}{3} = 78$, $R = \\frac{60+240}{4} = 75$. Urutan: $R < P < Q$.`,
          };
        },
      ];
      return pick(variants)();
    },
  },
  {
    id: "pk-hots-selisih-resiprokal",
    label: "P vs Q: Selisih Pecahan Resiprokal",
    generate: () => {
      const a = pick([24, 30, 36, 42, 48, 54, 60]);
      const b = a + pick([12, 16, 18, 24]);
      const flip = Math.random() < 0.5;
      const pExpr = flip
        ? `$\\frac{1}{${b}} - \\frac{1}{${a}}$`
        : `$\\frac{1}{${a}} - \\frac{1}{${b}}$`;
      const qExpr = flip
        ? `$\\frac{1}{${a}} - \\frac{1}{${b}}$`
        : `$\\frac{1}{${b}} - \\frac{1}{${a}}$`;
      const rel = flip ? "lt" : "gt";
      const { options, correctKey } = buildPqOptions(rel);
      return {
        templateId: "pk-hots-selisih-resiprokal",
        topicLabel: "Perbandingan Kuantitatif · Resiprokal",
        prompt: "Manakah hubungan yang benar antara P dan Q tanpa perlu menghitung penyebut besar?",
        table: {
          headers: ["P", "Q"],
          rows: [[pExpr, qExpr]],
          direction: "horizontal",
        },
        options,
        correctKey,
        explanation: `Karena $${a} < ${b}$, maka $\\frac{1}{${a}} > \\frac{1}{${b}}$. Akibatnya $\\frac{1}{${a}} - \\frac{1}{${b}} > 0$ (positif) sedangkan $\\frac{1}{${b}} - \\frac{1}{${a}} < 0$ (negatif). Jadi ${rel === "gt" ? "P > Q" : "P < Q"}.`,
      };
    },
  },
];

export function generatePerbandinganKuantitatifQuestion(
  difficulty: "standard" | "hots",
  recentIds: string[] = []
): PkQuestion {
  const pool = difficulty === "standard" ? STANDARD_TEMPLATES : HOTS_TEMPLATES;
  return pickTemplate(pool, recentIds).generate();
}

export const PK_TEMPLATE_META: {
  id: string;
  difficulty: "standard" | "hots";
  label: string;
}[] = [
  ...STANDARD_TEMPLATES.map((t) => ({ id: t.id, difficulty: "standard" as const, label: t.label })),
  ...HOTS_TEMPLATES.map((t) => ({ id: t.id, difficulty: "hots" as const, label: t.label })),
];

export function generatePerbandinganKuantitatifByTemplateId(
  templateId: string
): PkQuestion | null {
  const tpl = [...STANDARD_TEMPLATES, ...HOTS_TEMPLATES].find((t) => t.id === templateId);
  return tpl ? tpl.generate() : null;
}
