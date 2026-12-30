export type PolaAngkaCategory =
  | "mixed"
  | "matriks-horizontal"
  | "matriks-vertikal"
  | "suku-ke-n"
  | "deret";

export type PolaAngkaQuestionKind = Exclude<PolaAngkaCategory, "mixed">;

export type PolaAngkaGameMode = "fixed" | "survival";

export interface PolaAngkaTableData {
  headers?: string[];
  rows: string[][];
  direction?: "horizontal" | "vertical" | "suku";
}

export interface PolaAngkaQuestion {
  id: string;
  kind: PolaAngkaQuestionKind;
  patternName: string;
  prompt: string;
  table?: PolaAngkaTableData;
  sequence?: string[];
  options: string[];
  correctAnswer: string;
  formulaHint: string;
  steps: string[];
  tip: string;
  difficulty: 1 | 2 | 3;
}

const MATRIX_NEUTRAL_PROMPT = "Tentukan nilai yang tepat mengisi tanda tanya?";

const ALL_KINDS: PolaAngkaQuestionKind[] = [
  "matriks-horizontal",
  "matriks-vertikal",
  "suku-ke-n",
  "deret",
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

let idCounter = 0;
function makeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}-${randInt(100, 999)}`;
}

/**
 * Generates 4 strictly unique integer option strings containing String(correct).
 */
function buildNumericOptions(
  correct: number,
  candidateDistractors: number[],
  allowNegative = false
): string[] {
  const chosen = new Set<number>([correct]);
  const minAllowed = allowNegative || correct < 0 ? Number.NEGATIVE_INFINITY : 0;

  for (const val of shuffle(candidateDistractors)) {
    if (chosen.size >= 4) break;
    if (!Number.isInteger(val) || !Number.isFinite(val)) continue;
    if (val === correct || val < minAllowed) continue;
    chosen.add(val);
  }

  let step = 1;
  const fallbackOffsets = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 8, -8, 10, -10];
  while (chosen.size < 4) {
    for (const delta of fallbackOffsets) {
      if (chosen.size >= 4) break;
      const cand = correct + delta * step;
      if (cand >= minAllowed && cand !== correct) {
        chosen.add(cand);
      }
    }
    step += 1;
  }

  return shuffle(Array.from(chosen).map((n) => String(n)));
}

function pickDifficulty(questionNumber: number): 1 | 2 | 3 {
  if (questionNumber <= 3) return 1;
  if (questionNumber <= 8) return pick([1, 2, 2] as const);
  return pick([2, 3, 3] as const);
}

/**
 * Generates horizontal row-wise matrix / table questions (no header row).
 */
function generateMatriksHorizontal(
  questionNumber: number,
  forcedTemplate?: number,
  forcedAskMiddle?: boolean
): PolaAngkaQuestion {
  const template = forcedTemplate ?? randInt(1, 8);
  const difficulty = pickDifficulty(questionNumber);
  const askMiddle =
    forcedAskMiddle !== undefined
      ? forcedAskMiddle
      : questionNumber >= 5 && randInt(1, 3) === 1;

  // Template 1: c1 * c2 + c3 = c4 (3x4)
  if (template === 1) {
    const triples: [number, number, number][] = [];
    for (let r = 0; r < 3; r++) {
      const a = randInt(2, 8);
      const b = randInt(2, 9);
      const c = randInt(2, 12);
      triples.push([a, b, c]);
    }
    const vals = triples.map(([a, b, c]) => [a, b, c, a * b + c]);
    const targetRow = 2;
    const targetCol = askMiddle ? 2 : 3;
    const ans = vals[targetRow][targetCol];
    const rows = vals.map((row, ri) =>
      row.map((v, ci) => (ri === targetRow && ci === targetCol ? "?" : String(v)))
    );

    return {
      id: makeId("mh"),
      kind: "matriks-horizontal",
      patternName: "Operasi Baris: c1 × c2 + c3 = c4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "horizontal" },
      options: buildNumericOptions(ans, [
        ans + 2,
        ans - 2,
        ans + 4,
        ans - 4,
        ans + vals[targetRow][0],
        Math.abs(vals[targetRow][0] * vals[targetRow][1] - vals[targetRow][2]),
      ]),
      correctAnswer: String(ans),
      formulaHint: "Kolom 1 × Kolom 2 + Kolom 3 = Kolom 4",
      steps: vals.map(
        ([a, b, c, d], idx) => `Baris ${idx + 1}: ${a} × ${b} + ${c} = ${a * b} + ${c} = ${d}`
      ),
      tip: "Jika bilangan di kolom paling kanan jauh lebih besar, uji perkalian dua kolom kiri lalu tambah/kurang kolom ketiga.",
      difficulty,
    };
  }

  // Template 2: c1 * c2 - c3 = c4 (3x4, c4 >= 1)
  if (template === 2) {
    const triples: [number, number, number][] = [];
    for (let r = 0; r < 3; r++) {
      const a = randInt(3, 9);
      const b = randInt(3, 9);
      const c = randInt(1, Math.min(15, a * b - 1));
      triples.push([a, b, c]);
    }
    const vals = triples.map(([a, b, c]) => [a, b, c, a * b - c]);
    const targetCol = askMiddle ? 2 : 3;
    const ans = vals[2][targetCol];
    const rows = vals.map((row, ri) =>
      row.map((v, ci) => (ri === 2 && ci === targetCol ? "?" : String(v)))
    );

    return {
      id: makeId("mh"),
      kind: "matriks-horizontal",
      patternName: "Operasi Baris: c1 × c2 − c3 = c4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "horizontal" },
      options: buildNumericOptions(ans, [
        ans + 1,
        ans - 1,
        ans + 3,
        ans - 3,
        vals[2][0] * vals[2][1] + vals[2][2],
        ans + 5,
      ]),
      correctAnswer: String(ans),
      formulaHint: "Kolom 1 × Kolom 2 − Kolom 3 = Kolom 4",
      steps: vals.map(
        ([a, b, c, d], idx) => `Baris ${idx + 1}: ${a} × ${b} − ${c} = ${a * b} − ${c} = ${d}`
      ),
      tip: "Kalikan dua angka awal baris lalu lihat selisihnya dengan angka ketiga untuk menghasilkan kolom keempat.",
      difficulty,
    };
  }

  // Template 3: (c1 + c2) * c3 = c4 (3x4)
  if (template === 3) {
    const triples: [number, number, number][] = [];
    for (let r = 0; r < 3; r++) {
      const a = randInt(2, 9);
      const b = randInt(2, 9);
      const c = randInt(2, 6);
      triples.push([a, b, c]);
    }
    const vals = triples.map(([a, b, c]) => [a, b, c, (a + b) * c]);
    const targetCol = askMiddle ? 2 : 3;
    const ans = vals[2][targetCol];
    const rows = vals.map((row, ri) =>
      row.map((v, ci) => (ri === 2 && ci === targetCol ? "?" : String(v)))
    );

    return {
      id: makeId("mh"),
      kind: "matriks-horizontal",
      patternName: "Jumlah Lalu Kali: (c1 + c2) × c3 = c4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "horizontal" },
      options: buildNumericOptions(ans, [
        ans + 2,
        ans - 2,
        ans + vals[2][2],
        ans - vals[2][2],
        vals[2][0] + vals[2][1] * vals[2][2],
        ans + 6,
      ]),
      correctAnswer: String(ans),
      formulaHint: "(Kolom 1 + Kolom 2) × Kolom 3 = Kolom 4",
      steps: vals.map(
        ([a, b, c, d], idx) => `Baris ${idx + 1}: (${a} + ${b}) × ${c} = ${a + b} × ${c} = ${d}`
      ),
      tip: "Cek apakah kolom paling kanan habis dibagi oleh kolom ketiga; jika ya, bagi dulu untuk melihat hubungannya dengan dua kolom awal.",
      difficulty,
    };
  }

  // Template 4: (c1 + c2) / c3 = c4 (3x4 exact integer division)
  if (template === 4) {
    const vals: number[][] = [];
    for (let r = 0; r < 3; r++) {
      const c3 = randInt(2, 7);
      const c4 = randInt(3, 9);
      const sum = c3 * c4;
      const c1 = randInt(2, sum - 2);
      const c2 = sum - c1;
      vals.push([c1, c2, c3, c4]);
    }
    const ans = vals[2][3];
    const rows = vals.map((row, ri) =>
      row.map((v, ci) => (ri === 2 && ci === 3 ? "?" : String(v)))
    );

    return {
      id: makeId("mh"),
      kind: "matriks-horizontal",
      patternName: "Jumlah Lalu Bagi: (c1 + c2) ÷ c3 = c4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "horizontal" },
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + 2, ans - 2, ans + 3, ans * 2]),
      correctAnswer: String(ans),
      formulaHint: "(Kolom 1 + Kolom 2) ÷ Kolom 3 = Kolom 4",
      steps: vals.map(
        ([a, b, c, d], idx) => `Baris ${idx + 1}: (${a} + ${b}) ÷ ${c} = ${a + b} ÷ ${c} = ${d}`
      ),
      tip: "Jika dua angka kiri relatif besar namun angka kanan kecil, coba jumlahkan dua angka kiri lalu bagi dengan angka ketiga.",
      difficulty: Math.max(2, difficulty) as 2 | 3,
    };
  }

  // Template 5: c1 * c2 + c1 + c2 = c3 (3x3)
  if (template === 5) {
    const vals: number[][] = [];
    for (let r = 0; r < 3; r++) {
      const a = randInt(2, 8);
      const b = randInt(2, 8);
      vals.push([a, b, a * b + a + b]);
    }
    const ans = vals[2][2];
    const rows = vals.map((row, ri) =>
      row.map((v, ci) => (ri === 2 && ci === 2 ? "?" : String(v)))
    );

    return {
      id: makeId("mh"),
      kind: "matriks-horizontal",
      patternName: "Kali Tambah Jumlah: c1×c2 + c1 + c2 = c3",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "horizontal" },
      options: buildNumericOptions(ans, [
        vals[2][0] * vals[2][1],
        ans + 1,
        ans - 1,
        ans + 3,
        ans - 3,
        (vals[2][0] + 1) * (vals[2][1] + 1),
      ]),
      correctAnswer: String(ans),
      formulaHint: "c1 × c2 + (c1 + c2) = c3",
      steps: vals.map(
        ([a, b, c], idx) => `Baris ${idx + 1}: (${a} × ${b}) + ${a} + ${b} = ${a * b} + ${a + b} = ${c}`
      ),
      tip: "Nilai c3 selalu 1 kurang dari (c1 + 1) × (c2 + 1). Coba tambahkan +1 pada setiap angka kiri lalu kalikan!",
      difficulty: Math.max(2, difficulty) as 2 | 3,
    };
  }

  // Template 6: c1 * c2 = c3 * c4 (kesetaraan hasil kali, 3x4)
  if (template === 6) {
    const pairs: [number, number][] = [
      [2, 9],
      [3, 6],
      [3, 8],
      [4, 6],
      [4, 9],
      [6, 6],
      [3, 10],
      [5, 6],
      [4, 12],
      [6, 8],
    ];
    const factorOptions: Record<number, [number, number][]> = {
      18: [[2, 9], [3, 6]],
      24: [[3, 8], [4, 6], [2, 12]],
      36: [[4, 9], [6, 6], [3, 12]],
      30: [[3, 10], [5, 6], [2, 15]],
      48: [[4, 12], [6, 8]],
    };
    const products = shuffle([18, 24, 30, 36, 48]).slice(0, 3);
    void pairs;
    const vals = products.map((p) => {
      const opts = shuffle(factorOptions[p]);
      const [a, b] = opts[0];
      const [c, d] = opts[1] ?? [b, a];
      return [a, b, c, d];
    });
    const targetCol = askMiddle ? 1 : 3;
    const ans = vals[2][targetCol];
    const rows = vals.map((row, ri) =>
      row.map((v, ci) => (ri === 2 && ci === targetCol ? "?" : String(v)))
    );

    return {
      id: makeId("mh"),
      kind: "matriks-horizontal",
      patternName: "Kesetaraan Hasil Kali: c1 × c2 = c3 × c4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "horizontal" },
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + 2, ans - 2, ans + 3, ans + 4]),
      correctAnswer: String(ans),
      formulaHint: "Kolom 1 × Kolom 2 = Kolom 3 × Kolom 4",
      steps: vals.map(
        ([a, b, c, d], idx) => `Baris ${idx + 1}: ${a} × ${b} = ${a * b} dan ${c} × ${d} = ${c * d}`
      ),
      tip: "Saat angka tidak naik drastis ke kanan, uji keseimbangan pasangan: apakah hasil kali dua angka kiri sama dengan dua angka kanan.",
      difficulty,
    };
  }

  // Template 7: c1 + c4 = c2 + c3 (kesetaraan jumlah ujung = tengah, 3x4)
  if (template === 7) {
    const vals: number[][] = [];
    for (let r = 0; r < 3; r++) {
      const total = randInt(16, 36);
      const c1 = randInt(3, total - 5);
      const c4 = total - c1;
      let c2 = randInt(3, total - 4);
      if (c2 === c1) c2 = Math.max(2, c2 - 1);
      const c3 = total - c2;
      vals.push([c1, c2, c3, c4]);
    }
    const targetCol = askMiddle ? 2 : 3;
    const ans = vals[2][targetCol];
    const rows = vals.map((row, ri) =>
      row.map((v, ci) => (ri === 2 && ci === targetCol ? "?" : String(v)))
    );

    return {
      id: makeId("mh"),
      kind: "matriks-horizontal",
      patternName: "Kesetaraan Ujung & Tengah: c1 + c4 = c2 + c3",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "horizontal" },
      options: buildNumericOptions(ans, [
        ans + 1,
        ans - 1,
        ans + 2,
        ans - 2,
        ans + 4,
        vals[2][1] + vals[2][2],
      ]),
      correctAnswer: String(ans),
      formulaHint: "Kolom 1 + Kolom 4 = Kolom 2 + Kolom 3",
      steps: vals.map(
        ([a, b, c, d], idx) => `Baris ${idx + 1}: ${a} + ${d} = ${a + d} dan ${b} + ${c} = ${b + c}`
      ),
      tip: "Jumlah dua bilangan tepi (kiri + kanan) sama persis dengan jumlah dua bilangan di tengah.",
      difficulty,
    };
  }

  // Template 9 (HOTS): 4-column matrix D = A × B + C²
  if (template === 9) {
    const vals9: number[][] = [];
    for (let r = 0; r < 3; r++) {
      const a = randInt(2, 7);
      const b = randInt(2, 6);
      const c = randInt(2, 6);
      vals9.push([a, b, c, a * b + c * c]);
    }
    const tRow9 = 2;
    const tCol9 = askMiddle ? pick([1, 2] as const) : 3;
    const ans9 = vals9[tRow9][tCol9];
    const rows9 = vals9.map((row, ri) =>
      row.map((v, ci) => (ri === tRow9 && ci === tCol9 ? "?" : String(v)))
    );
    return {
      id: makeId("mh"),
      kind: "matriks-horizontal",
      patternName: "Operasi Baris: A × B + C² = D",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows: rows9, direction: "horizontal" },
      options: buildNumericOptions(ans9, [ans9 + 2, ans9 - 2, ans9 + 4, ans9 - 4, ans9 + 6]),
      correctAnswer: String(ans9),
      formulaHint: "A × B + C² = D",
      steps: [
        ...vals9.slice(0, 2).map(
          (row, ri) =>
            `Baris ${ri + 1}: (${row[0]} × ${row[1]}) + ${row[2]}² = ${row[0] * row[1]} + ${row[2] * row[2]} = ${row[3]}`
        ),
        `Baris 3: (${vals9[2][0]} × ${vals9[2][1]}) + ${vals9[2][2]}² = ${vals9[2][3]} → ? = ${ans9}`,
      ],
      tip: "Pada matriks 4 kolom, uji kombinasi perkalian dua kolom ditambah kuadrat kolom ketiga.",
      difficulty: 3,
    };
  }

  // Template 8: c1^2 - c2 = c3 or c1^2 + c2 = c3 (3x3)
  const isPlus = randInt(0, 1) === 1;
  const vals: number[][] = [];
  for (let r = 0; r < 3; r++) {
    const c1 = randInt(3, 9);
    const c2 = randInt(2, Math.min(12, c1 * c1 - 2));
    vals.push([c1, c2, isPlus ? c1 * c1 + c2 : c1 * c1 - c2]);
  }
  const ans = vals[2][2];
  const rows = vals.map((row, ri) =>
    row.map((v, ci) => (ri === 2 && ci === 2 ? "?" : String(v)))
  );

  return {
    id: makeId("mh"),
    kind: "matriks-horizontal",
    patternName: isPlus ? "Kuadrat Baris: c1² + c2 = c3" : "Kuadrat Baris: c1² − c2 = c3",
    prompt: MATRIX_NEUTRAL_PROMPT,
    table: { rows, direction: "horizontal" },
    options: buildNumericOptions(ans, [
      ans + 2,
      ans - 2,
      ans + 4,
      ans - 4,
      isPlus ? vals[2][0] * vals[2][0] - vals[2][1] : vals[2][0] * vals[2][0] + vals[2][1],
      vals[2][0] * vals[2][1],
    ]),
    correctAnswer: String(ans),
    formulaHint: isPlus ? "c1² + c2 = c3" : "c1² − c2 = c3",
    steps: vals.map(
      ([a, b, c], idx) =>
        `Baris ${idx + 1}: ${a}² ${isPlus ? "+" : "−"} ${b} = ${a * a} ${isPlus ? "+" : "−"} ${b} = ${c}`
    ),
    tip: "Jika angka kanan mendekati kuadrat angka pertama (9, 16, 25, 36, 49, 64, 81), langsung cek c1² ± c2.",
    difficulty: Math.max(2, difficulty) as 2 | 3,
  };
}

/**
 * Generates vertical column-wise matrix / table questions (no header row).
 */
function generateMatriksVertikal(
  questionNumber: number,
  forcedTemplate?: number,
  forcedAskUpper?: boolean
): PolaAngkaQuestion {
  const template = forcedTemplate ?? randInt(1, 8);
  const difficulty = pickDifficulty(questionNumber);
  const askUpper =
    forcedAskUpper !== undefined
      ? forcedAskUpper
      : questionNumber >= 6 && randInt(1, 4) === 1;

  // Template 1: r1 * r2 + r3 = r4 (4 rows x 3 cols)
  if (template === 1) {
    const cols: number[][] = [];
    for (let c = 0; c < 3; c++) {
      const r1 = randInt(2, 7);
      const r2 = randInt(2, 8);
      const r3 = randInt(2, 12);
      cols.push([r1, r2, r3, r1 * r2 + r3]);
    }
    const targetRow = askUpper ? 2 : 3;
    const ans = cols[2][targetRow];
    const rows = [0, 1, 2, 3].map((rIdx) =>
      [0, 1, 2].map((cIdx) =>
        cIdx === 2 && rIdx === targetRow ? "?" : String(cols[cIdx][rIdx])
      )
    );

    return {
      id: makeId("mv"),
      kind: "matriks-vertikal",
      patternName: "Operasi Kolom: r1 × r2 + r3 = r4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "vertical" },
      options: buildNumericOptions(ans, [
        ans + 2,
        ans - 2,
        ans + 4,
        ans - 4,
        cols[2][0] * cols[2][1] - cols[2][2],
        ans + 6,
      ]),
      correctAnswer: String(ans),
      formulaHint: "Baris 1 × Baris 2 + Baris 3 = Baris 4",
      steps: cols.map(
        ([r1, r2, r3, r4], idx) => `Kolom ${idx + 1}: ${r1} × ${r2} + ${r3} = ${r1 * r2} + ${r3} = ${r4}`
      ),
      tip: "Jika pola ke kanan tidak konsisten, baca secara vertikal dari baris atas ke baris bawah!",
      difficulty,
    };
  }

  // Template 2: r1 * r2 - r3 = r4 (4x3)
  if (template === 2) {
    const cols: number[][] = [];
    for (let c = 0; c < 3; c++) {
      const r1 = randInt(3, 9);
      const r2 = randInt(3, 8);
      const r3 = randInt(1, Math.min(14, r1 * r2 - 2));
      cols.push([r1, r2, r3, r1 * r2 - r3]);
    }
    const targetRow = askUpper ? 2 : 3;
    const ans = cols[2][targetRow];
    const rows = [0, 1, 2, 3].map((rIdx) =>
      [0, 1, 2].map((cIdx) =>
        cIdx === 2 && rIdx === targetRow ? "?" : String(cols[cIdx][rIdx])
      )
    );

    return {
      id: makeId("mv"),
      kind: "matriks-vertikal",
      patternName: "Operasi Kolom: r1 × r2 − r3 = r4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "vertical" },
      options: buildNumericOptions(ans, [
        ans + 1,
        ans - 1,
        ans + 3,
        ans - 3,
        cols[2][0] * cols[2][1] + cols[2][2],
        ans + 5,
      ]),
      correctAnswer: String(ans),
      formulaHint: "Baris 1 × Baris 2 − Baris 3 = Baris 4",
      steps: cols.map(
        ([r1, r2, r3, r4], idx) => `Kolom ${idx + 1}: ${r1} × ${r2} − ${r3} = ${r1 * r2} − ${r3} = ${r4}`
      ),
      tip: "Kalikan dua baris teratas di kolom 1 & 2, lalu lihat apakah selisihnya terhadap baris ke-3 sama dengan baris dasar.",
      difficulty,
    };
  }

  // Template 3: r2 * r3 + r1 = r4 (4x3)
  if (template === 3) {
    const cols: number[][] = [];
    for (let c = 0; c < 3; c++) {
      const r1 = randInt(2, 12);
      const r2 = randInt(2, 8);
      const r3 = randInt(2, 8);
      cols.push([r1, r2, r3, r2 * r3 + r1]);
    }
    const ans = cols[2][3];
    const rows = [0, 1, 2, 3].map((rIdx) =>
      [0, 1, 2].map((cIdx) =>
        cIdx === 2 && rIdx === 3 ? "?" : String(cols[cIdx][rIdx])
      )
    );

    return {
      id: makeId("mv"),
      kind: "matriks-vertikal",
      patternName: "Kolom Tengah-Bawah: r2 × r3 + r1 = r4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "vertical" },
      options: buildNumericOptions(ans, [
        ans + 2,
        ans - 2,
        cols[2][0] * cols[2][1] + cols[2][2],
        ans + 4,
        ans - 4,
        cols[2][1] * cols[2][2] - cols[2][0],
      ]),
      correctAnswer: String(ans),
      formulaHint: "Baris 2 × Baris 3 + Baris 1 = Baris 4",
      steps: cols.map(
        ([r1, r2, r3, r4], idx) =>
          `Kolom ${idx + 1}: (${r2} × ${r3}) + ${r1} = ${r2 * r3} + ${r1} = ${r4}`
      ),
      tip: "Jangan terpaku pada baris 1 × baris 2 saja; kadang perkalian terjadi antara baris 2 dan baris 3.",
      difficulty: Math.max(2, difficulty) as 2 | 3,
    };
  }

  // Template 4: Fibonacci Vertikal: r3 = r1 + r2, r4 = r2 + r3 (4x3)
  if (template === 4) {
    const cols: number[][] = [];
    for (let c = 0; c < 3; c++) {
      const r1 = randInt(2, 14);
      const r2 = randInt(3, 15);
      const r3 = r1 + r2;
      const r4 = r2 + r3;
      cols.push([r1, r2, r3, r4]);
    }
    const targetRow = askUpper ? 2 : 3;
    const ans = cols[2][targetRow];
    const rows = [0, 1, 2, 3].map((rIdx) =>
      [0, 1, 2].map((cIdx) =>
        cIdx === 2 && rIdx === targetRow ? "?" : String(cols[cIdx][rIdx])
      )
    );

    return {
      id: makeId("mv"),
      kind: "matriks-vertikal",
      patternName: "Fibonacci Vertikal Berantai",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "vertical" },
      options: buildNumericOptions(ans, [ans + 2, ans - 2, ans + 4, ans - 4, ans + 1, ans - 3]),
      correctAnswer: String(ans),
      formulaHint: "r3 = r1 + r2 dan r4 = r2 + r3",
      steps: cols.map(
        ([r1, r2, r3, r4], idx) =>
          `Kolom ${idx + 1}: ${r1} + ${r2} = ${r3}, lalu ${r2} + ${r3} = ${r4}`
      ),
      tip: "Cek apakah setiap angka di kolom merupakan hasil jumlah dua angka tepat di atasnya (pola Fibonacci vertikal).",
      difficulty,
    };
  }

  // Template 5: r1^2 +/- r2 = r3 (3 rows x 4 cols)
  if (template === 5) {
    const isAdd = randInt(0, 1) === 1;
    const cols: number[][] = [];
    for (let c = 0; c < 4; c++) {
      const r1 = randInt(2, 8);
      const r2 = randInt(1, Math.min(10, r1 * r1 - 1));
      cols.push([r1, r2, isAdd ? r1 * r1 + r2 : r1 * r1 - r2]);
    }
    const ans = cols[3][2];
    const rows = [0, 1, 2].map((rIdx) =>
      [0, 1, 2, 3].map((cIdx) =>
        cIdx === 3 && rIdx === 2 ? "?" : String(cols[cIdx][rIdx])
      )
    );

    return {
      id: makeId("mv"),
      kind: "matriks-vertikal",
      patternName: isAdd ? "Kuadrat Kolom: r1² + r2 = r3" : "Kuadrat Kolom: r1² − r2 = r3",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "vertical" },
      options: buildNumericOptions(ans, [
        ans + 2,
        ans - 2,
        ans + 4,
        ans - 4,
        isAdd ? cols[3][0] * cols[3][0] - cols[3][1] : cols[3][0] * cols[3][0] + cols[3][1],
      ]),
      correctAnswer: String(ans),
      formulaHint: isAdd ? "Baris 1² + Baris 2 = Baris 3" : "Baris 1² − Baris 2 = Baris 3",
      steps: cols.map(
        ([r1, r2, r3], idx) =>
          `Kolom ${idx + 1}: ${r1}² ${isAdd ? "+" : "−"} ${r2} = ${r1 * r1} ${isAdd ? "+" : "−"} ${r2} = ${r3}`
      ),
      tip: "Ketika baris dasar bernilai jauh lebih besar dari r1 × r2, kemungkinan besar melibatkan kuadrat r1²!",
      difficulty: Math.max(2, difficulty) as 2 | 3,
    };
  }

  // Template 6: (r1 + r2 + r3) / 3 = r4 (rata-rata vertikal 4x3)
  if (template === 6) {
    const cols: number[][] = [];
    for (let c = 0; c < 3; c++) {
      const avg = randInt(5, 16);
      const sum = avg * 3;
      const r1 = randInt(2, Math.max(3, Math.floor(sum / 2)));
      const r2 = randInt(2, sum - r1 - 2);
      const r3 = sum - r1 - r2;
      cols.push([r1, r2, r3, avg]);
    }
    const ans = cols[2][3];
    const rows = [0, 1, 2, 3].map((rIdx) =>
      [0, 1, 2].map((cIdx) =>
        cIdx === 2 && rIdx === 3 ? "?" : String(cols[cIdx][rIdx])
      )
    );

    return {
      id: makeId("mv"),
      kind: "matriks-vertikal",
      patternName: "Rata-Rata Kolom: (r1 + r2 + r3) ÷ 3 = r4",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "vertical" },
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + 2, ans - 2, ans + 3, ans * 3]),
      correctAnswer: String(ans),
      formulaHint: "(r1 + r2 + r3) ÷ 3 = r4",
      steps: cols.map(
        ([r1, r2, r3, r4], idx) =>
          `Kolom ${idx + 1}: (${r1} + ${r2} + ${r3}) ÷ 3 = ${r1 + r2 + r3} ÷ 3 = ${r4}`
      ),
      tip: "Jika jumlah 3 angka di atas selalu kelipatan 3 dari angka paling bawah, polanya adalah rata-rata!",
      difficulty: Math.max(2, difficulty) as 2 | 3,
    };
  }

  // Template 7: r1 * r4 = r2 * r3 (kesetaraan hasil kali vertikal 4x3)
  if (template === 7) {
    const buckets: Record<number, [number, number][]> = {
      24: [[2, 12], [3, 8], [4, 6]],
      36: [[3, 12], [4, 9], [6, 6]],
      48: [[4, 12], [6, 8], [3, 16]],
      60: [[4, 15], [5, 12], [6, 10]],
    };
    const chosenProds = shuffle([24, 36, 48, 60]).slice(0, 3);
    const cols = chosenProds.map((p) => {
      const pairs = shuffle(buckets[p]);
      const [r1, r4] = pairs[0];
      const [r2, r3] = pairs[1];
      return [r1, r2, r3, r4];
    });
    const ans = cols[2][3];
    const rows = [0, 1, 2, 3].map((rIdx) =>
      [0, 1, 2].map((cIdx) =>
        cIdx === 2 && rIdx === 3 ? "?" : String(cols[cIdx][rIdx])
      )
    );

    return {
      id: makeId("mv"),
      kind: "matriks-vertikal",
      patternName: "Kesetaraan Kali Kolom: r1 × r4 = r2 × r3",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { rows, direction: "vertical" },
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + 2, ans - 2, ans + 3, ans + 4]),
      correctAnswer: String(ans),
      formulaHint: "Baris 1 × Baris 4 = Baris 2 × Baris 3",
      steps: cols.map(
        ([r1, r2, r3, r4], idx) =>
          `Kolom ${idx + 1}: ${r1} × ${r4} = ${r1 * r4} dan ${r2} × ${r3} = ${r2 * r3}`
      ),
      tip: "Kalikan baris 2 dan baris 3 pada kolom target, lalu bagi dengan baris 1 untuk langsung menemukan baris 4!",
      difficulty,
    };
  }

  // Template 8: r1 + 2*r2 + r3 = r4 (kombinasi linear vertikal 4x3)
  const cols: number[][] = [];
  for (let c = 0; c < 3; c++) {
    const r1 = randInt(2, 10);
    const r2 = randInt(3, 12);
    const r3 = randInt(2, 10);
    cols.push([r1, r2, r3, r1 + 2 * r2 + r3]);
  }
  const ans = cols[2][3];
  const rows = [0, 1, 2, 3].map((rIdx) =>
    [0, 1, 2].map((cIdx) =>
      cIdx === 2 && rIdx === 3 ? "?" : String(cols[cIdx][rIdx])
    )
  );

  return {
    id: makeId("mv"),
    kind: "matriks-vertikal",
    patternName: "Kombinasi Linear Kolom: r1 + 2·r2 + r3 = r4",
    prompt: MATRIX_NEUTRAL_PROMPT,
    table: { rows, direction: "vertical" },
    options: buildNumericOptions(ans, [
      ans + cols[2][1],
      ans - cols[2][1],
      cols[2][0] + cols[2][1] + cols[2][2],
      ans + 2,
      ans - 2,
    ]),
    correctAnswer: String(ans),
    formulaHint: "Baris 1 + (2 × Baris 2) + Baris 3 = Baris 4",
    steps: cols.map(
      ([r1, r2, r3, r4], idx) =>
        `Kolom ${idx + 1}: ${r1} + 2(${r2}) + ${r3} = ${r1} + ${2 * r2} + ${r3} = ${r4}`
    ),
    tip: "Jika jumlah r1 + r2 + r3 selalu kurang sebesar nilai r2 dari r4, berarti r2 dikalikan 2.",
    difficulty: 3,
  };
}

/**
 * Generates 2-column "Suku ke-n | Nilai" questions modeled on Pola Angka PDF.
 */
function generateSukuKeN(
  questionNumber: number,
  forcedTemplate?: number
): PolaAngkaQuestion {
  const template = forcedTemplate ?? randInt(1, 8);
  const difficulty = pickDifficulty(questionNumber);

  // Template 1: Linear ascending U(n) = a*n + b
  if (template === 1) {
    const a = randInt(2, 6);
    const b = randInt(-4, 9);
    const ns = [2, 4, 6, randInt(9, 15)];
    const ans = a * ns[3] + b;
    const rows = ns.map((n, idx) => [String(n), idx === 3 ? "?" : String(a * n + b)]);
    const bStr = b === 0 ? "" : b > 0 ? ` + ${b}` : ` − ${Math.abs(b)}`;

    return {
      id: makeId("sn"),
      kind: "suku-ke-n",
      patternName: "Fungsi Linear Naik",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
      options: buildNumericOptions(ans, [ans + a, ans - a, ans + 2, ans - 2, ans + 4], true),
      correctAnswer: String(ans),
      formulaHint: `U(n) = ${a}n${bStr}`,
      steps: ns.map(
        (n) => `n = ${n} → ${a}(${n})${bStr} = ${a * n}${bStr} = ${a * n + b}`
      ),
      tip: "Cari selisih Nilai dibagi selisih Suku ke-n: (U2 − U1) ÷ (n2 − n1) langsung memberi koefisien a!",
      difficulty: 1,
    };
  }

  // Template 2: Linear descending U(n) = c - a*n (including negative targets!)
  if (template === 2) {
    const a = randInt(3, 6);
    const c = randInt(14, 28);
    const ns = [1, 3, 5, randInt(8, 12)];
    const ans = c - a * ns[3];
    const rows = ns.map((n, idx) => [String(n), idx === 3 ? "?" : String(c - a * n)]);

    return {
      id: makeId("sn"),
      kind: "suku-ke-n",
      patternName: "Fungsi Linear Turun (Hingga Negatif)",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
      options: buildNumericOptions(ans, [ans + a, ans - a, -ans, ans + 3, ans - 3], true),
      correctAnswer: String(ans),
      formulaHint: `U(n) = ${c} − ${a}n`,
      steps: ns.map(
        (n) => `n = ${n} → ${c} − ${a}(${n}) = ${c} − ${a * n} = ${c - a * n}`
      ),
      tip: "Jika nilai turun konstan saat n naik, jangan kaget jika hasil suku besar bernilai negatif — cek tanda minus!",
      difficulty,
    };
  }

  // Template 3: Reverse lookup (find Suku ke-n given Nilai)
  if (template === 3) {
    const a = randInt(3, 7);
    const b = randInt(1, 8);
    const ns = [2, 4, 7, randInt(10, 16)];
    const ans = ns[3];
    const targetVal = a * ans + b;
    const rows = ns.map((n, idx) => [
      idx === 3 ? "?" : String(n),
      String(idx === 3 ? targetVal : a * n + b),
    ]);

    return {
      id: makeId("sn"),
      kind: "suku-ke-n",
      patternName: "Cari Balik Suku ke-n",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + 2, ans - 2, ans + 3]),
      correctAnswer: String(ans),
      formulaHint: `U(n) = ${a}n + ${b}`,
      steps: [
        `Dari 3 baris awal, setiap n naik 1 nilai naik ${a}, sehingga U(n) = ${a}n + ${b}.`,
        `Substitusi Nilai = ${targetVal}: ${a}n + ${b} = ${targetVal}`,
        `${a}n = ${targetVal - b} → n = ${ans}`,
      ],
      tip: "Setelah menemukan rumus U(n) = an + b, kurangi Nilai dengan b lalu bagi dengan a.",
      difficulty: Math.max(2, difficulty) as 2 | 3,
    };
  }

  // Template 4: Kuadrat geser U(n) = n^2 +/- k
  if (template === 4) {
    const k = pick([-5, -3, -2, -1, 1, 2, 3, 4, 5]);
    const ns = [2, 3, 5, randInt(7, 11)];
    const ans = ns[3] * ns[3] + k;
    const rows = ns.map((n, idx) => [String(n), idx === 3 ? "?" : String(n * n + k)]);
    const kStr = k > 0 ? `+ ${k}` : `− ${Math.abs(k)}`;

    return {
      id: makeId("sn"),
      kind: "suku-ke-n",
      patternName: "Pola Kuadrat Geser",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
      options: buildNumericOptions(ans, [
        ns[3] * ns[3],
        ans + 2,
        ans - 2,
        ns[3] * ns[3] - k,
        ans + 5,
      ]),
      correctAnswer: String(ans),
      formulaHint: `U(n) = n² ${kStr}`,
      steps: ns.map(
        (n) => `n = ${n} → ${n}² ${kStr} = ${n * n} ${kStr} = ${n * n + k}`
      ),
      tip: "Bandingkan kolom Nilai dengan bilangan kuadrat n² (4, 9, 16, 25, 36...). Jika selisihnya konstan, itulah konstanta penggesernya!",
      difficulty,
    };
  }

  // Template 5: Kuadrat Faktor U(n) = n * (n + k)
  if (template === 5) {
    const k = randInt(1, 4);
    const ns = [2, 4, 5, randInt(7, 10)];
    const ans = ns[3] * (ns[3] + k);
    const rows = ns.map((n, idx) => [String(n), idx === 3 ? "?" : String(n * (n + k))]);

    return {
      id: makeId("sn"),
      kind: "suku-ke-n",
      patternName: "Perkalian Berfaktor n(n + k)",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
      options: buildNumericOptions(ans, [
        ans + ns[3],
        ans - ns[3],
        ns[3] * ns[3],
        ans + 4,
        ans - 4,
      ]),
      correctAnswer: String(ans),
      formulaHint: `U(n) = n × (n + ${k})`,
      steps: ns.map(
        (n) => `n = ${n} → ${n} × (${n} + ${k}) = ${n} × ${n + k} = ${n * (n + k)}`
      ),
      tip: "Bagi kolom Nilai dengan n! Kamu akan langsung melihat hasil baginya selalu membentuk pola n + k.",
      difficulty: Math.max(2, difficulty) as 2 | 3,
    };
  }

  // Template 6: Kubik geser U(n) = n^3 +/- k atau Segitiga n(n+1)/2
  if (template === 6) {
    const useCubic = randInt(0, 1) === 1;
    if (useCubic) {
      const k = pick([-3, -2, -1, 1, 2, 3, 4]);
      const ns = [2, 3, 4, randInt(5, 7)];
      const ans = ns[3] ** 3 + k;
      const rows = ns.map((n, idx) => [String(n), idx === 3 ? "?" : String(n ** 3 + k)]);
      const kStr = k > 0 ? `+ ${k}` : `− ${Math.abs(k)}`;
      return {
        id: makeId("sn"),
        kind: "suku-ke-n",
        patternName: "Pola Kubik Geser",
        prompt: MATRIX_NEUTRAL_PROMPT,
        table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
        options: buildNumericOptions(ans, [
          ns[3] ** 3,
          ans + 3,
          ans - 3,
          ns[3] ** 3 - k,
          ans + 6,
        ]),
        correctAnswer: String(ans),
        formulaHint: `U(n) = n³ ${kStr}`,
        steps: ns.map(
          (n) => `n = ${n} → ${n}³ ${kStr} = ${n ** 3} ${kStr} = ${n ** 3 + k}`
        ),
        tip: "Hafalkan pangkat tiga dasar (1, 8, 27, 64, 125, 216, 343) agar langsung mengenali lonjakan kubik.",
        difficulty: Math.max(2, difficulty) as 2 | 3,
      };
    }

    const ns = [3, 5, 7, randInt(9, 13)];
    const ans = (ns[3] * (ns[3] + 1)) / 2;
    const rows = ns.map((n, idx) => [String(n), idx === 3 ? "?" : String((n * (n + 1)) / 2)]);
    return {
      id: makeId("sn"),
      kind: "suku-ke-n",
      patternName: "Pola Bilangan Segitiga",
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
      options: buildNumericOptions(ans, [ans + 3, ans - 3, ans + ns[3], ans - ns[3], ans + 1]),
      correctAnswer: String(ans),
      formulaHint: "U(n) = n × (n + 1) ÷ 2",
      steps: ns.map(
        (n) => `n = ${n} → ${n} × ${n + 1} ÷ 2 = ${(n * (n + 1)) / 2}`
      ),
      tip: "Setiap nilai adalah setengah dari perkalian dua bilangan berurutan n × (n + 1).",
      difficulty: 2,
    };
  }

  // Template 7: Pola 3-Digit abc (a*b+c, a*c+b, (a+b)*c, a^2+b+c)
  if (template === 7) {
    const sub = randInt(1, 4);
    const nums: [number, number, number][] = [];
    for (let i = 0; i < 4; i++) {
      nums.push([randInt(1, 7), randInt(1, 8), randInt(1, 8)]);
    }

    const evalDigit = ([a, b, c]: [number, number, number]): number => {
      if (sub === 1) return a * b + c;
      if (sub === 2) return a * c + b;
      if (sub === 3) return (a + b) * c;
      return a * a + b + c;
    };

    const ans = evalDigit(nums[3]);
    const rows = nums.map(([a, b, c], idx) => [
      `${a}${b}${c}`,
      idx === 3 ? "?" : String(evalDigit([a, b, c])),
    ]);

    const hintMap: Record<number, { name: string; formula: string; explain: (t: [number, number, number]) => string }> = {
      1: {
        name: "Pola 3-Digit: a × b + c",
        formula: "Digit 1 × Digit 2 + Digit 3",
        explain: ([a, b, c]) => `${a}${b}${c} → ${a} × ${b} + ${c} = ${a * b + c}`,
      },
      2: {
        name: "Pola 3-Digit: a × c + b",
        formula: "Digit 1 × Digit 3 + Digit 2",
        explain: ([a, b, c]) => `${a}${b}${c} → ${a} × ${c} + ${b} = ${a * c + b}`,
      },
      3: {
        name: "Pola 3-Digit: (a + b) × c",
        formula: "(Digit 1 + Digit 2) × Digit 3",
        explain: ([a, b, c]) => `${a}${b}${c} → (${a} + ${b}) × ${c} = ${(a + b) * c}`,
      },
      4: {
        name: "Pola 3-Digit: a² + b + c",
        formula: "Digit 1² + Digit 2 + Digit 3",
        explain: ([a, b, c]) => `${a}${b}${c} → ${a}² + ${b} + ${c} = ${a * a + b + c}`,
      },
    };

    const meta = hintMap[sub];
    return {
      id: makeId("sn"),
      kind: "suku-ke-n",
      patternName: meta.name,
      prompt: MATRIX_NEUTRAL_PROMPT,
      table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
      options: buildNumericOptions(ans, [ans + 2, ans - 2, ans + 4, ans - 4, ans + 6, ans - 6]),
      correctAnswer: String(ans),
      formulaHint: meta.formula,
      steps: nums.map(meta.explain),
      tip: "Saat 'Suku ke-n' acak dan terdiri dari 3 digit (misal 245, 314), anggap setiap digit sebagai variabel a, b, c — bukan satu bilangan utuh!",
      difficulty: 3,
    };
  }

  // Template 8: Eksponensial ringan U(n) = 2^n + k or 2^n + n
  const addN = randInt(0, 1) === 1;
  const k = addN ? 0 : randInt(1, 5);
  const ns = [2, 3, 4, randInt(5, 7)];
  const evalExp = (n: number) => 2 ** n + (addN ? n : k);
  const ans = evalExp(ns[3]);
  const rows = ns.map((n, idx) => [String(n), idx === 3 ? "?" : String(evalExp(n))]);

  return {
    id: makeId("sn"),
    kind: "suku-ke-n",
    patternName: addN ? "Eksponensial 2ⁿ + n" : `Eksponensial 2ⁿ + ${k}`,
    prompt: MATRIX_NEUTRAL_PROMPT,
    table: { headers: ["Suku ke-n", "Nilai"], rows, direction: "suku" },
    options: buildNumericOptions(ans, [2 ** ns[3], ans + 2, ans - 2, ans + 4, ans - 4]),
    correctAnswer: String(ans),
    formulaHint: addN ? "U(n) = 2ⁿ + n" : `U(n) = 2ⁿ + ${k}`,
    steps: ns.map(
      (n) => `n = ${n} → 2^${n} + ${addN ? n : k} = ${2 ** n} + ${addN ? n : k} = ${evalExp(n)}`
    ),
    tip: "Nilai yang hampir berlipat 2 setiap n bertambah 1 menandakan basis pangkat 2ⁿ.",
    difficulty: Math.max(2, difficulty) as 2 | 3,
  };
}

/**
 * Generates classic TIU number sequences ("deret").
 */
function generateDeret(
  questionNumber: number,
  forcedTemplate?: number
): PolaAngkaQuestion {
  const template = forcedTemplate ?? randInt(1, 6);
  const difficulty = pickDifficulty(questionNumber);

  // Template 1: Aritmatika bertingkat (+d, +(d+k), +(d+2k)...)
  if (template === 1) {
    const start = randInt(2, 15);
    const d0 = randInt(2, 6);
    const inc = randInt(2, 5);
    const seq: number[] = [start];
    const diffs: number[] = [];
    for (let i = 0; i < 5; i++) {
      const diff = d0 + i * inc;
      diffs.push(diff);
      seq.push(seq[seq.length - 1] + diff);
    }
    const ans = seq[5];
    const displaySeq = seq.map((v, idx) => (idx === 5 ? "?" : String(v)));

    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret Aritmatika Bertingkat",
      prompt: "Tentukan angka berikutnya pada barisan bertingkat ini!",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + inc, ans - inc, ans + 2]),
      correctAnswer: String(ans),
      formulaHint: `Selisih awal +${d0}, bertambah +${inc} tiap langkah`,
      steps: [
        `Selisih antarsuku: ${diffs.map((d) => `+${d}`).join(", ")}`,
        `Karena beda tingkat dua selalu +${inc}, selisih terakhir adalah +${diffs[diffs.length - 1]}.`,
        `Hasil: ${seq[4]} + ${diffs[4]} = ${ans}`,
      ],
      tip: "Tulis selisih antarsuku bersebelahan di bawah barisan; pola tingkat kedua akan langsung kelihatan.",
      difficulty: 1,
    };
  }

  // Template 2: Selisih Geometri (+d, +2d, +4d, +8d...)
  if (template === 2) {
    const start = randInt(2, 12);
    const d0 = randInt(2, 5);
    const seq: number[] = [start];
    const diffs: number[] = [];
    for (let i = 0; i < 5; i++) {
      const diff = d0 * 2 ** i;
      diffs.push(diff);
      seq.push(seq[seq.length - 1] + diff);
    }
    const ans = seq[5];
    const displaySeq = seq.map((v, idx) => (idx === 5 ? "?" : String(v)));

    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret Selisih Kelipatan Dua",
      prompt: "Carilah nilai pengganti tanda ? pada deret berikut!",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [
        ans + 4,
        ans - 4,
        seq[4] + diffs[3] + d0,
        ans + 8,
        ans - 8,
      ]),
      correctAnswer: String(ans),
      formulaHint: `Selisih selalu ×2 (+${d0}, +${2 * d0}, +${4 * d0}, ...)`,
      steps: [
        `Pola beda antarsuku: ${diffs.map((d) => `+${d}`).join(", ")} (selalu dikali 2)`,
        `Langkah ke-5: ${seq[4]} + ${diffs[4]} = ${ans}`,
      ],
      tip: "Periksa perbandingan selisih! Jika 2, 4, 8, 16, 32 berarti selisih membentuk deret geometri ×2.",
      difficulty,
    };
  }

  // Template 3: Fibonacci / Fibonacci geser
  if (template === 3) {
    const shift = pick([0, 0, 1, 2, -1]);
    const a = randInt(2, 7);
    const b = randInt(3, 9);
    const seq: number[] = [a, b];
    for (let i = 2; i < 6; i++) {
      seq.push(seq[i - 1] + seq[i - 2] + shift);
    }
    const ans = seq[5];
    const displaySeq = seq.map((v, idx) => (idx === 5 ? "?" : String(v)));
    const shiftStr = shift === 0 ? "" : shift > 0 ? ` + ${shift}` : ` − ${Math.abs(shift)}`;

    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: shift === 0 ? "Deret Fibonacci Murni" : "Deret Fibonacci Geser",
      prompt: "Tentukan bilangan berikutnya yang melengkapi pola penjumlahan suku sebelumnya.",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + 2, ans - 2, seq[3] + seq[4]]),
      correctAnswer: String(ans),
      formulaHint: `U(k) = U(k−2) + U(k−1)${shiftStr}`,
      steps: [
        `U3 = ${seq[0]} + ${seq[1]}${shiftStr} = ${seq[2]}`,
        `U4 = ${seq[1]} + ${seq[2]}${shiftStr} = ${seq[3]}`,
        `U6 = ${seq[3]} + ${seq[4]}${shiftStr} = ${ans}`,
      ],
      tip: "Jika jumlah dua suku awal menghasilkan (atau mendekati) suku ke-3, cek pola Fibonacci!",
      difficulty,
    };
  }

  // Template 4: Deret 2 Larik Loncat (7 suku, ganjil & genap terpisah)
  if (template === 4) {
    const o1 = randInt(4, 20);
    const d1 = randInt(3, 8);
    const e1 = randInt(5, 25);
    const d2 = pick([-4, -3, -2, 4, 5, 7]);
    const seq = [o1, e1, o1 + d1, e1 + d2, o1 + 2 * d1, e1 + 2 * d2, o1 + 3 * d1];
    const askSixth = randInt(0, 1) === 1;
    const targetIdx = askSixth ? 5 : 6;
    const ans = seq[targetIdx];
    const displaySeq = seq.map((v, idx) => (idx === targetIdx ? "?" : String(v)));

    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret 2 Larik Loncat",
      prompt: "Perhatikan suku ganjil dan suku genap yang meloncat terpisah. Isi tanda ?!",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [ans + 2, ans - 2, ans + 4, ans - 4, ans + 1], true),
      correctAnswer: String(ans),
      formulaHint: `Larik ganjil +${d1}; Larik genap ${d2 >= 0 ? `+${d2}` : d2}`,
      steps: [
        `Posisi 1, 3, 5, 7 (lompat 1): ${seq[0]}, ${seq[2]}, ${seq[4]}, ${seq[6]} (selalu +${d1})`,
        `Posisi 2, 4, 6 (lompat 1): ${seq[1]}, ${seq[3]}, ${seq[5]} (selalu ${d2 >= 0 ? `+${d2}` : d2})`,
        `Nilai ? = ${ans}`,
      ],
      tip: "Deret yang angkanya naik-turun atau jaraknya terasa melompat-lompat biasanya memakai pola 2 larik selang-seling!",
      difficulty: 2,
    };
  }

  // Template 5: Operasi bergantian (*2, +k, *2, +k...)
  if (template === 5) {
    const start = randInt(2, 6);
    const addK = randInt(2, 7);
    const seq: number[] = [start];
    seq.push(seq[0] * 2);
    seq.push(seq[1] + addK);
    seq.push(seq[2] * 2);
    seq.push(seq[3] + addK);
    seq.push(seq[4] * 2);
    const ans = seq[5];
    const displaySeq = seq.map((v, idx) => (idx === 5 ? "?" : String(v)));

    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: `Operasi Bergantian (×2 lalu +${addK})`,
      prompt: "Lanjutkan pola operasi selang-seling pada barisan angka berikut!",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [
        seq[4] + addK,
        ans + 2,
        ans - 2,
        ans + addK,
        ans - addK,
      ]),
      correctAnswer: String(ans),
      formulaHint: `×2, +${addK}, ×2, +${addK}, ×2`,
      steps: [
        `${seq[0]} --(×2)--> ${seq[1]} --(+${addK})--> ${seq[2]}`,
        `${seq[2]} --(×2)--> ${seq[3]} --(+${addK})--> ${seq[4]}`,
        `Berikutnya ×2: ${seq[4]} × 2 = ${ans}`,
      ],
      tip: "Cek rasio berurutan: jika satu langkah persis 2× lipat lalu langkah selanjutnya selisih kecil, itu pola bergantian ×2 dan +k.",
      difficulty: Math.max(2, difficulty) as 2 | 3,
    };
  }

  // Template 6: Pola kuadrat berurutan geser (n^2 + c)
  const offset = pick([-3, -2, -1, 1, 2, 3, 5]);
  const startN = randInt(2, 5);
  const seq: number[] = [];
  for (let i = 0; i < 6; i++) {
    const n = startN + i;
    seq.push(n * n + offset);
  }
  const ans = seq[5];
  const displaySeq = seq.map((v, idx) => (idx === 5 ? "?" : String(v)));
  const offStr = offset > 0 ? `+ ${offset}` : `− ${Math.abs(offset)}`;

  return {
    id: makeId("dr"),
    kind: "deret",
    patternName: "Deret Bilangan Kuadrat Berurutan",
    prompt: "Temukan angka berikutnya dari deret kuadrat berikut!",
    sequence: displaySeq,
    options: buildNumericOptions(ans, [
      (startN + 5) ** 2,
      ans + 2,
      ans - 2,
      ans + 4,
      ans - 4,
    ]),
    correctAnswer: String(ans),
    formulaHint: `U(i) = (${startN} + i)² ${offStr}`,
    steps: [
      ...seq.slice(0, 5).map((v, i) => `Suku ${i + 1}: ${startN + i}² ${offStr} = ${v}`),
      `Suku 6: ${startN + 5}² ${offStr} = ${(startN + 5) ** 2} ${offStr} = ${ans}`,
    ],
    tip: "Selisihnya membentuk deret bilangan ganjil berurutan (+7, +9, +11, +13...), ciri khas deret kuadrat!",
    difficulty: 2,
  };
}

// Helper lokal untuk opsi huruf & pecahan unik
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function buildLetterOptions(correctIdx: number, candidateOffsets: number[]): string[] {
  const correct = ALPHABET[correctIdx];
  const used = new Set<string>([correct]);
  const pool: string[] = [correct];
  for (const off of candidateOffsets) {
    const idx = correctIdx + off;
    if (idx < 0 || idx >= 26) continue;
    const ch = ALPHABET[idx];
    if (!used.has(ch)) {
      used.add(ch);
      pool.push(ch);
    }
    if (pool.length === 4) break;
  }
  for (let i = 0; i < 26 && pool.length < 4; i++) {
    const ch = ALPHABET[i];
    if (!used.has(ch)) {
      used.add(ch);
      pool.push(ch);
    }
  }
  return pool.sort(() => Math.random() - 0.5);
}

function buildFractionOptions(correct: string, distractors: string[]): string[] {
  const used = new Set<string>([correct]);
  const pool: string[] = [correct];
  for (const d of distractors) {
    if (!used.has(d)) {
      used.add(d);
      pool.push(d);
    }
    if (pool.length === 4) break;
  }
  return pool.sort(() => Math.random() - 0.5);
}

function generateDeretExtra(
  tplNum: number
): PolaAngkaQuestion | null {
  // Standard #7: Aritmatika 1 tingkat (naik / turun konstan)
  if (tplNum === 7) {
    const isUp = Math.random() < 0.65;
    const step = isUp ? randInt(3, 12) : -randInt(3, 9);
    const start = isUp ? randInt(4, 24) : randInt(60, 95);
    const seq = Array.from({ length: 6 }, (_, i) => start + i * step);
    const ans = seq[5];
    const displaySeq = seq.map((v, i) => (i === 5 ? "?" : String(v)));
    const signStep = step > 0 ? `+${step}` : `${step}`;
    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret Aritmatika 1 Tingkat",
      prompt: "Tentukan angka berikutnya pada barisan bilangan berikut!",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + Math.abs(step), ans - Math.abs(step), ans + 2]),
      correctAnswer: String(ans),
      formulaHint: `Beda tetap ${signStep} di setiap langkah`,
      steps: [
        `Selisih antarsuku selalu ${signStep}.`,
        `Suku berikutnya: ${seq[4]} + (${step}) = ${ans}.`,
      ],
      tip: "Cek selisih dua suku berurutan pertama untuk menemukan pola tetap.",
      difficulty: 1,
    };
  }

  // Standard #8: Geometri bersih (×2, ×3, ÷2, ÷3)
  if (tplNum === 8) {
    const c = pick([
      { seq: [3, 6, 12, 24, 48], rule: "×2" },
      { seq: [5, 10, 20, 40, 80], rule: "×2" },
      { seq: [4, 8, 16, 32, 64], rule: "×2" },
      { seq: [2, 6, 18, 54, 162], rule: "×3" },
      { seq: [3, 9, 27, 81, 243], rule: "×3" },
      { seq: [4, 12, 36, 108, 324], rule: "×3" },
      { seq: [160, 80, 40, 20, 10], rule: "÷2" },
      { seq: [240, 120, 60, 30, 15], rule: "÷2" },
      { seq: [192, 96, 48, 24, 12], rule: "÷2" },
      { seq: [243, 81, 27, 9, 3], rule: "÷3" },
      { seq: [324, 108, 36, 12, 4], rule: "÷3" },
    ]);
    const ans = c.seq[4];
    const displaySeq = c.seq.map((v, i) => (i === 4 ? "?" : String(v)));
    const delta = Math.max(1, Math.round(ans * 0.25));
    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret Geometri Bersih",
      prompt: "Temukan suku selanjutnya pada deret geometri berikut!",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [ans + delta, Math.max(1, ans - delta), ans + delta * 2, ans + 1, ans - 1]),
      correctAnswer: String(ans),
      formulaHint: `Rasio tetap (${c.rule}) tiap langkah`,
      steps: [
        `Tiap suku berubah dengan operasi ${c.rule}.`,
        `Hasil: ${c.seq[3]} (${c.rule}) = ${ans}.`,
      ],
      tip: "Jika lonjakan angka terasa berlipat ganda atau terbagi rata, segera uji rasio perkalian/pembagian.",
      difficulty: 1,
    };
  }

  // Standard #9: 2 larik sederhana (selang-seling konstan)
  if (tplNum === 9) {
    const a0 = randInt(3, 12);
    const b0 = randInt(15, 28);
    const d1 = randInt(2, 6);
    const d2 = pick([-2, -3, 3, 4, 5]);
    const seq = [a0, b0, a0 + d1, b0 + d2, a0 + 2 * d1, b0 + 2 * d2, a0 + 3 * d1];
    const ans = seq[6];
    const displaySeq = seq.map((v, i) => (i === 6 ? "?" : String(v)));
    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret 2 Larik Sederhana",
      prompt: "Perhatikan barisan berselang-seling berikut. Angka pengganti tanda tanya adalah ...",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [ans + 1, ans - 1, ans + d1, ans - d1, seq[5] + d2]),
      correctAnswer: String(ans),
      formulaHint: `Larik ganjil (+${d1}), larik genap (${d2 > 0 ? `+${d2}` : d2})`,
      steps: [
        `Posisi ganjil: ${seq[0]}, ${seq[2]}, ${seq[4]}, ? (bertambah +${d1}).`,
        `Hasil: ${seq[4]} + ${d1} = ${ans}.`,
      ],
      tip: "Saat angka tampak naik-turun, pisahkan posisi ganjil dan posisi genap.",
      difficulty: 1,
    };
  }

  // Standard #10: Deret huruf alfabet 1 tingkat
  if (tplNum === 10) {
    const isUp = Math.random() < 0.7;
    const step = isUp ? pick([2, 3, 4]) : -pick([2, 3]);
    const startIdx = isUp ? randInt(0, 25 - 5 * step) : randInt(5 * Math.abs(step), 25);
    const idxs = Array.from({ length: 6 }, (_, i) => startIdx + i * step);
    const ansIdx = idxs[5];
    const displaySeq = idxs.map((v, i) => (i === 5 ? "?" : ALPHABET[v]));
    const signStep = step > 0 ? `+${step}` : `${step}`;
    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret Huruf 1 Tingkat",
      prompt: "Tentukan huruf berikutnya pada barisan alfabet berikut!",
      sequence: displaySeq,
      options: buildLetterOptions(ansIdx, [-2, -1, 1, 2, 3]),
      correctAnswer: ALPHABET[ansIdx],
      formulaHint: `Pergeseran posisi huruf tetap ${signStep}`,
      steps: [
        `Konversi ke nomor urut A=1..Z=26: ${idxs.slice(0, 5).map((v) => v + 1).join(", ")}.`,
        `Tiap langkah bergeser ${signStep} → nomor ${ansIdx + 1} = huruf ${ALPHABET[ansIdx]}.`,
      ],
      tip: "Hafal patokan EJOTY (5, 10, 15, 20, 25) agar ubah huruf ↔ angka jadi kilat!",
      difficulty: 1,
    };
  }

  // HOTS #11: Deret 3 larik loncat
  if (tplNum === 11) {
    const a0 = randInt(2, 8);
    const b0 = randInt(10, 18);
    const c0 = randInt(30, 48);
    const d1 = randInt(3, 6);
    const d2 = pick([-2, -3, 2, 4]);
    const d3 = randInt(5, 9);
    const seq = [
      a0, b0, c0,
      a0 + d1, b0 + d2, c0 - d3,
      a0 + 2 * d1, b0 + 2 * d2, c0 - 2 * d3,
    ];
    const ans = seq[8];
    const displaySeq = seq.map((v, i) => (i === 8 ? "?" : String(v)));
    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret 3 Larik Loncat",
      prompt: "Identifikasi tiga pola yang berjalan paralel untuk mengisi tanda tanya!",
      sequence: displaySeq,
      options: buildNumericOptions(ans, [ans + 2, ans - 2, ans + d3, ans - d3, ans + 4]),
      correctAnswer: String(ans),
      formulaHint: `3 larik: (+${d1}), (${d2 > 0 ? `+${d2}` : d2}), (−${d3})`,
      steps: [
        `Larik ke-3 (posisi 3, 6, 9): ${seq[2]}, ${seq[5]}, ? (selisih −${d3}).`,
        `Hasil: ${seq[5]} − ${d3} = ${ans}.`,
      ],
      tip: "Jika deret panjang (≥8 suku) melompat acak, langsung uji pembagian 3 larik (indeks 1-4-7, 2-5-8, 3-6-9).",
      difficulty: 3,
    };
  }

  // HOTS #12: Deret huruf bertingkat / 2 larik
  if (tplNum === 12) {
    if (Math.random() < 0.5) {
      // Huruf loncat bertingkat (+1, +2, +3, +4, +5) -> total +15
      const startIdx = randInt(0, 10);
      const idxs = [startIdx];
      const jumps: number[] = [];
      for (let j = 1; j <= 5; j++) {
        jumps.push(j);
        idxs.push(idxs[idxs.length - 1] + j);
      }
      const ansIdx = idxs[5];
      return {
        id: makeId("dr"),
        kind: "deret",
        patternName: "Deret Huruf Bertingkat",
        prompt: "Tentukan huruf selanjutnya pada deret huruf bertingkat berikut!",
        sequence: idxs.map((v, i) => (i === 5 ? "?" : ALPHABET[v])),
        options: buildLetterOptions(ansIdx, [-2, -1, 1, 2, -3]),
        correctAnswer: ALPHABET[ansIdx],
        formulaHint: "Selisih huruf bertambah: +1, +2, +3, +4, +5",
        steps: [
          `Posisi huruf: ${idxs.slice(0, 5).map((v) => v + 1).join(", ")}.`,
          `Lonjakan berikutnya +5 → ${idxs[4] + 1} + 5 = ${ansIdx + 1} (${ALPHABET[ansIdx]}).`,
        ],
        tip: "Tulis selisih antarhuruf di bawah barisan agar pola bertingkat (+1, +2, +3...) langsung tampak.",
        difficulty: 3,
      };
    }
    // Huruf 2 larik (maju +2/+3, mundur -2/-3)
    const d1 = pick([2, 3]);
    const d2 = -pick([2, 3]);
    const a0 = randInt(0, 25 - 3 * d1);
    const b0 = randInt(3 * Math.abs(d2), 25);
    const idxs = [a0, b0, a0 + d1, b0 + d2, a0 + 2 * d1, b0 + 2 * d2, a0 + 3 * d1];
    const ansIdx = idxs[6];
    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret Huruf 2 Larik",
      prompt: "Uraikan dua larik huruf yang saling berselang untuk menentukan huruf berikutnya!",
      sequence: idxs.map((v, i) => (i === 6 ? "?" : ALPHABET[v])),
      options: buildLetterOptions(ansIdx, [-2, -1, 1, 2, 3]),
      correctAnswer: ALPHABET[ansIdx],
      formulaHint: `Larik ganjil (+${d1}), larik genap (${d2})`,
      steps: [
        `Posisi ganjil: ${ALPHABET[idxs[0]]}, ${ALPHABET[idxs[2]]}, ${ALPHABET[idxs[4]]}, ? (+${d1}).`,
        `Hasil: ${ALPHABET[idxs[4]]} + ${d1} = ${ALPHABET[ansIdx]}.`,
      ],
      tip: "Untuk deret huruf yang maju-mundur, pisahkan huruf urutan ganjil dan genap.",
      difficulty: 3,
    };
  }

  // HOTS #13: Deret pecahan (pola pembilang & penyebut terpisah)
  if (tplNum === 13) {
    const numStart = randInt(1, 5);
    const numStep = pick([2, 3, 4]);
    const denMode = Math.random() < 0.5 ? "pow2" : "arith";
    const nums = Array.from({ length: 5 }, (_, i) => numStart + i * numStep);
    const dens =
      denMode === "pow2"
        ? Array.from({ length: 5 }, (_, i) => 2 * Math.pow(2, i)) // 2, 4, 8, 16, 32
        : (() => {
            const ds = pick([3, 4, 5]);
            const d0 = pick([3, 5, 7]);
            return Array.from({ length: 5 }, (_, i) => d0 + i * ds);
          })();
    const correct = `${nums[4]}/${dens[4]}`;
    const distractors = [
      `${nums[4] + 1}/${dens[4]}`,
      `${nums[4]}/${dens[4] + (denMode === "pow2" ? -8 : 2)}`,
      `${nums[4] + numStep}/${dens[4]}`,
      `${nums[4] - 1}/${dens[4]}`,
    ].filter((s) => s !== correct);
    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret Pola Pecahan",
      prompt: "Amati pola pembilang dan penyebut secara terpisah. Pecahan berikutnya adalah ...",
      sequence: nums.map((n, i) => (i === 4 ? "?" : `${n}/${dens[i]}`)),
      options: buildFractionOptions(correct, distractors),
      correctAnswer: correct,
      formulaHint:
        denMode === "pow2"
          ? `Pembilang +${numStep}, penyebut ×2`
          : `Pembilang +${numStep}, penyebut +${dens[1] - dens[0]}`,
      steps: [
        `Pembilang: ${nums.slice(0, 4).join(", ")} → ${nums[4]} (+${numStep}).`,
        `Penyebut: ${dens.slice(0, 4).join(", ")} → ${dens[4]}.`,
        `Gabungan pecahan berikutnya: ${correct}.`,
      ],
      tip: "Jangan menyederhanakan paksa di awal; pisahkan pola pembilang dan penyebut terlebih dahulu.",
      difficulty: 3,
    };
  }

  // Standard #14: Deret selisih berkurang separuh (÷2) tiap langkah
  if (tplNum === 14) {
    const isDown = Math.random() < 0.65;
    const baseDiff = pick([32, 48, 64] as const);
    const diffs = [baseDiff, baseDiff / 2, baseDiff / 4, baseDiff / 8, baseDiff / 16].map((d) =>
      isDown ? -d : d
    );
    const start = isDown ? baseDiff * 2 + randInt(8, 28) : randInt(4, 24);
    const seq: number[] = [start];
    for (const d of diffs) seq.push(seq[seq.length - 1] + d);
    const ans = seq[seq.length - 1];
    const stepText = diffs.map((d) => (d > 0 ? `+${d}` : String(d))).join(", ");
    return {
      id: makeId("dr"),
      kind: "deret",
      patternName: "Deret Selisih Separuh",
      prompt: "Tentukan angka berikutnya pada barisan bilangan berikut!",
      sequence: [...seq.slice(0, 5).map(String), "?"],
      options: buildNumericOptions(ans, [ans + 2, ans - 2, ans + 4, ans - 4, ans + 1, ans - 1]),
      correctAnswer: String(ans),
      formulaHint: "Selisih tiap langkah dibagi 2",
      steps: [
        `Pola selisih antar suku: ${stepText}.`,
        `Setiap langkah, besar selisih selalu berkurang separuhnya (÷2).`,
        `Suku berikutnya: ${seq[4]} ${diffs[4] > 0 ? `+ ${diffs[4]}` : `− ${Math.abs(diffs[4])}`} = ${ans}.`,
      ],
      tip: "Jika loncatan angka cepat mengecil lalu melambat, cek apakah selisihnya selalu dibagi 2.",
      difficulty: 1,
    };
  }

  return null;
}

/**
 * Dynamic survival time limit in seconds (starts at 45s, scales down to 14s).
 */
export function getPolaAngkaSurvivalTimeLimit(questionNumber: number): number {
  if (questionNumber <= 3) return 45;
  if (questionNumber <= 6) return 38;
  if (questionNumber <= 9) return 32;
  if (questionNumber <= 12) return 27;
  if (questionNumber <= 15) return 23;
  if (questionNumber <= 19) return 19;
  if (questionNumber <= 24) return 16;
  return 14;
}

export function generatePolaAngkaQuestion(
  category: PolaAngkaCategory,
  questionNumber = 1
): PolaAngkaQuestion {
  const chosenKind: PolaAngkaQuestionKind =
    category === "mixed" ? pick(ALL_KINDS) : category;

  switch (chosenKind) {
    case "matriks-horizontal":
      return generateMatriksHorizontal(questionNumber);
    case "matriks-vertikal":
      return generateMatriksVertikal(questionNumber);
    case "suku-ke-n":
      return generateSukuKeN(questionNumber);
    case "deret":
      return generateDeret(questionNumber);
  }
}

/**
 * Generator ketat berdasarkan tier Duel TIU (Standard vs HOTS) dengan 0% overlap template.
 * - standard: template 1 langkah, `?` di posisi akhir, difficulty paksa = 1
 * - hots    : template multi-langkah / kuadratik / 2 larik / posisi `?` di tengah, difficulty paksa = 3
 */
export function generatePolaAngkaByTier(
  tier: "standard" | "hots",
  category: PolaAngkaCategory = "mixed"
): PolaAngkaQuestion {
  const chosenKind: PolaAngkaQuestionKind =
    category === "mixed" ? pick(ALL_KINDS) : category;

  let q: PolaAngkaQuestion;

  if (tier === "standard") {
    switch (chosenKind) {
      case "matriks-horizontal": {
        const tpl = pick([1, 2, 3, 5, 7] as const);
        q = generateMatriksHorizontal(1, tpl, false);
        break;
      }
      case "matriks-vertikal": {
        const tpl = pick([1, 2, 4, 6] as const);
        q = generateMatriksVertikal(1, tpl, false);
        break;
      }
      case "suku-ke-n":
        q = generateSukuKeN(1, 1);
        break;
      case "deret": {
        const tpl = pick([1, 7, 8, 9, 10, 14] as const);
        q = tpl === 1 ? generateDeret(1, 1) : generateDeretExtra(tpl)!;
        break;
      }
    }
    return {
      ...q,
      id: `pa-std-${q.id}`,
      difficulty: 1,
    };
  }

  // tier === "hots"
  switch (chosenKind) {
    case "matriks-horizontal": {
      const tpl = pick([4, 6, 8, 9] as const);
      q = generateMatriksHorizontal(15, tpl, true);
      break;
    }
    case "matriks-vertikal": {
      const tpl = pick([3, 5, 7, 8] as const);
      q = generateMatriksVertikal(15, tpl, true);
      break;
    }
    case "suku-ke-n": {
      const tpl = pick([2, 3, 4, 5, 6, 7, 8] as const);
      q = generateSukuKeN(15, tpl);
      break;
    }
    case "deret": {
      const tpl = pick([2, 3, 4, 5, 6, 11, 12, 13] as const);
      q = tpl >= 11 ? generateDeretExtra(tpl)! : generateDeret(15, tpl);
      break;
    }
  }
  return {
    ...q,
    id: `pa-hots-${q.id}`,
    difficulty: 3,
  };
}

export interface PolaAngkaTemplateMeta {
  id: string;
  kind: PolaAngkaQuestionKind;
  tplNum: number;
  tier: "standard" | "hots";
  label: string;
}

export const POLA_ANGKA_TEMPLATE_META: PolaAngkaTemplateMeta[] = [
  // Standard (11)
  { id: "pa-std-mh-1", kind: "matriks-horizontal", tplNum: 1, tier: "standard", label: "Matriks Horizontal: c1×c2 + c3 = c4" },
  { id: "pa-std-mh-2", kind: "matriks-horizontal", tplNum: 2, tier: "standard", label: "Matriks Horizontal: c1×c2 − c3 = c4" },
  { id: "pa-std-mh-3", kind: "matriks-horizontal", tplNum: 3, tier: "standard", label: "Matriks Horizontal: (c1+c2)×c3 = c4" },
  { id: "pa-std-mh-5", kind: "matriks-horizontal", tplNum: 5, tier: "standard", label: "Matriks Horizontal: c1×c2 + c1 + c2 = c3" },
  { id: "pa-std-mh-7", kind: "matriks-horizontal", tplNum: 7, tier: "standard", label: "Matriks Horizontal: c1+c4 = c2+c3" },
  { id: "pa-std-mv-1", kind: "matriks-vertikal", tplNum: 1, tier: "standard", label: "Matriks Vertikal: r1×r2 + r3 = r4" },
  { id: "pa-std-mv-2", kind: "matriks-vertikal", tplNum: 2, tier: "standard", label: "Matriks Vertikal: r1×r2 − r3 = r4" },
  { id: "pa-std-mv-4", kind: "matriks-vertikal", tplNum: 4, tier: "standard", label: "Matriks Vertikal: Fibonacci" },
  { id: "pa-std-mv-6", kind: "matriks-vertikal", tplNum: 6, tier: "standard", label: "Matriks Vertikal: Rata-rata" },
  { id: "pa-std-sn-1", kind: "suku-ke-n", tplNum: 1, tier: "standard", label: "Suku ke-n: Fungsi Linear Naik" },
  { id: "pa-std-dr-1", kind: "deret", tplNum: 1, tier: "standard", label: "Deret: Aritmatika Bertingkat" },
  { id: "pa-std-dr-7", kind: "deret", tplNum: 7, tier: "standard", label: "Deret: Aritmatika 1 Tingkat" },
  { id: "pa-std-dr-8", kind: "deret", tplNum: 8, tier: "standard", label: "Deret: Geometri Bersih" },
  { id: "pa-std-dr-9", kind: "deret", tplNum: 9, tier: "standard", label: "Deret: 2 Larik Sederhana" },
  { id: "pa-std-dr-10", kind: "deret", tplNum: 10, tier: "standard", label: "Deret: Huruf Alfabet 1 Tingkat" },
  { id: "pa-std-dr-14", kind: "deret", tplNum: 14, tier: "standard", label: "Deret: Selisih Separuh (÷2)" },
  // HOTS (23)
  { id: "pa-hots-mh-4", kind: "matriks-horizontal", tplNum: 4, tier: "hots", label: "Matriks Horizontal: (c1+c2)/c3 = c4" },
  { id: "pa-hots-mh-6", kind: "matriks-horizontal", tplNum: 6, tier: "hots", label: "Matriks Horizontal: c1×c2 = c3×c4" },
  { id: "pa-hots-mh-8", kind: "matriks-horizontal", tplNum: 8, tier: "hots", label: "Matriks Horizontal: c1² ± c2 = c3" },
  { id: "pa-hots-mh-9", kind: "matriks-horizontal", tplNum: 9, tier: "hots", label: "Matriks Horizontal: A×B + C² = D" },
  { id: "pa-hots-mv-3", kind: "matriks-vertikal", tplNum: 3, tier: "hots", label: "Matriks Vertikal: r2×r3 + r1 = r4" },
  { id: "pa-hots-mv-5", kind: "matriks-vertikal", tplNum: 5, tier: "hots", label: "Matriks Vertikal: r1² ± r2 = r3" },
  { id: "pa-hots-mv-7", kind: "matriks-vertikal", tplNum: 7, tier: "hots", label: "Matriks Vertikal: r1×r4 = r2×r3" },
  { id: "pa-hots-mv-8", kind: "matriks-vertikal", tplNum: 8, tier: "hots", label: "Matriks Vertikal: r1+2r2+r3 = r4" },
  { id: "pa-hots-sn-2", kind: "suku-ke-n", tplNum: 2, tier: "hots", label: "Suku ke-n: Linear Turun / Negatif" },
  { id: "pa-hots-sn-3", kind: "suku-ke-n", tplNum: 3, tier: "hots", label: "Suku ke-n: Reverse Lookup" },
  { id: "pa-hots-sn-4", kind: "suku-ke-n", tplNum: 4, tier: "hots", label: "Suku ke-n: Kuadrat Geser n²±k" },
  { id: "pa-hots-sn-5", kind: "suku-ke-n", tplNum: 5, tier: "hots", label: "Suku ke-n: Kuadrat Faktor n(n+k)" },
  { id: "pa-hots-sn-6", kind: "suku-ke-n", tplNum: 6, tier: "hots", label: "Suku ke-n: Kubik / Segitiga" },
  { id: "pa-hots-sn-7", kind: "suku-ke-n", tplNum: 7, tier: "hots", label: "Suku ke-n: Pola Kode 3-Digit" },
  { id: "pa-hots-sn-8", kind: "suku-ke-n", tplNum: 8, tier: "hots", label: "Suku ke-n: Eksponensial 2ⁿ+k" },
  { id: "pa-hots-dr-2", kind: "deret", tplNum: 2, tier: "hots", label: "Deret: Selisih Geometri" },
  { id: "pa-hots-dr-3", kind: "deret", tplNum: 3, tier: "hots", label: "Deret: Fibonacci / Geser" },
  { id: "pa-hots-dr-4", kind: "deret", tplNum: 4, tier: "hots", label: "Deret: 2 Larik Loncat" },
  { id: "pa-hots-dr-5", kind: "deret", tplNum: 5, tier: "hots", label: "Deret: Bergantian ×2 & +k" },
  { id: "pa-hots-dr-6", kind: "deret", tplNum: 6, tier: "hots", label: "Deret: Kuadrat Berurutan Geser" },
  { id: "pa-hots-dr-11", kind: "deret", tplNum: 11, tier: "hots", label: "Deret: 3 Larik Loncat" },
  { id: "pa-hots-dr-12", kind: "deret", tplNum: 12, tier: "hots", label: "Deret: Huruf Bertingkat / 2 Larik" },
  { id: "pa-hots-dr-13", kind: "deret", tplNum: 13, tier: "hots", label: "Deret: Pola Pecahan" },
];

export function generatePolaAngkaByTemplateId(
  kind: PolaAngkaQuestionKind,
  tplNum: number,
  tier: "standard" | "hots"
): PolaAngkaQuestion {
  const qNum = tier === "standard" ? 1 : 15;
  const askInner = tier === "hots";
  let q: PolaAngkaQuestion;
  switch (kind) {
    case "matriks-horizontal":
      q = generateMatriksHorizontal(qNum, tplNum, askInner);
      break;
    case "matriks-vertikal":
      q = generateMatriksVertikal(qNum, tplNum, askInner);
      break;
    case "suku-ke-n":
      q = generateSukuKeN(qNum, tplNum);
      break;
    case "deret":
      q = tplNum >= 7 ? generateDeretExtra(tplNum)! : generateDeret(qNum, tplNum);
      break;
  }
  return {
    ...q,
    id: `pa-${tier === "standard" ? "std" : "hots"}-${q.id}`,
    difficulty: tier === "standard" ? 1 : 3,
  };
}

/**
 * Generates a balanced set of questions. In "mixed" mode, rotates through a
 * shuffled bag of all 4 question kinds so players experience every pattern type.
 */
export function generatePolaAngkaSet(
  category: PolaAngkaCategory,
  count: number
): PolaAngkaQuestion[] {
  const result: PolaAngkaQuestion[] = [];
  const seenSignatures = new Set<string>();
  let kindBag = shuffle(ALL_KINDS);

  for (let i = 0; i < count; i++) {
    let targetCategory: PolaAngkaCategory = category;
    if (category === "mixed") {
      if (kindBag.length === 0) {
        kindBag = shuffle(ALL_KINDS);
      }
      targetCategory = kindBag.pop()!;
    }

    let q = generatePolaAngkaQuestion(targetCategory, i + 1);
    let attempts = 0;
    while (attempts < 8) {
      const sig = JSON.stringify(q.table?.rows ?? q.sequence);
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        break;
      }
      q = generatePolaAngkaQuestion(targetCategory, i + 1);
      attempts += 1;
    }

    result.push(q);
  }

  return result;
}
