/**
 * Engine Game Arena Perbandingan
 * Mencakup 3 Pilar:
 * 1. Konsep Perbandingan (Rasio 2 Objek & 3 Objek dengan variasi info jumlah total, jumlah 2 objek, atau selisih 2 objek)
 * 2. Perbandingan Senilai (Direct Proportion)
 * 3. Perbandingan Berbalik Nilai (Inverse Proportion)
 * 
 * Clean Numbers Guarantee: Seluruh angka perhitungan, rasio bagian, dan hasil akhir selalu bernilai bulat rapi.
 */

import type { GameQuestion } from "./game-engine";

export type PerbandinganTopic = "konsep" | "senilai" | "berbalik" | "all";
export type PerbandinganLevel = "dasar" | "lanjutan";

// =========================================================================
// UTILITY MATEMATIKA & FORMATTING
// =========================================================================

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(a * b) / gcd(a, b);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("id-ID").format(Math.round(num));
}

export function formatRupiah(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(amount))}`;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function sample<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function shuffle<T>(array: T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeFourOptions(correct: string, distractors: string[]): string[] {
  const unique = new Set<string>();
  unique.add(correct);

  for (const d of distractors) {
    if (d && d.trim() !== "" && !unique.has(d)) {
      unique.add(d);
      if (unique.size === 4) break;
    }
  }

  let counter = 1;
  while (unique.size < 4) {
    unique.add(`${correct} (${counter++})`);
  }

  return shuffle(Array.from(unique));
}

// =========================================================================
// KAMUS VARIABEL CERITA (STORY SLOTS)
// =========================================================================

const PEOPLE_DUO = [
  ["Andi", "Budi"],
  ["Riko", "Sinta"],
  ["Deni", "Fajar"],
  ["Citra", "Dewi"],
  ["Dimas", "Gilang"],
  ["Hendra", "Irfan"],
  ["Rian", "Yusuf"],
  ["Nina", "Tari"],
];

const PEOPLE_TRIO = [
  ["Andi", "Budi", "Caca"],
  ["Riko", "Sinta", "Tomi"],
  ["Ali", "Bagas", "Candra"],
  ["Dina", "Erna", "Fitri"],
  ["Rian", "Surya", "Taufik"],
  ["Gilang", "Hendra", "Indra"],
];

const OBJECT_ITEMS = [
  { item: "kelereng", unit: "butir" },
  { item: "buku tulis", unit: "buah" },
  { item: "kartu koleksi", unit: "lembar" },
  { item: "uang saku", unit: "rupiah" },
  { item: "stiker", unit: "lembar" },
  { item: "bibit tanaman", unit: "batang" },
  { item: "pensil warna", unit: "batang" },
];

const LIVESTOCK = [
  { animal: "sapi", pakan: "konsentrat pakan" },
  { animal: "kambing", pakan: "rumput segar" },
  { animal: "ayam petelur", pakan: "jagung giling" },
  { animal: "domba", pakan: "pakan silase" },
  { animal: "bebek", pakan: "dedak bekatul" },
];

// =========================================================================
// 1. GENERATOR KONSEP PERBANDINGAN (2 OBJEK & 3 OBJEK)
// =========================================================================

export function generateKonsepRasioQuestion(): GameQuestion {
  // Pilih apakah 2 Objek (50%) atau 3 Objek (50%)
  const isTrio = Math.random() < 0.5;

  if (!isTrio) {
    // --- 2 OBJEK (A : B) ---
    const duo = sample(PEOPLE_DUO);
    const p1 = duo[0];
    const p2 = duo[1];
    const obj = sample(OBJECT_ITEMS);

    // Rasio a : b sederhana (fpb 1)
    const ratioPairs = [
      [2, 3], [3, 4], [3, 5], [4, 5], [2, 5],
      [4, 7], [3, 7], [5, 6], [5, 7], [5, 8],
    ];
    const [a, b] = sample(ratioPairs);

    // Pengali integer agar nilai asli bulat rapi
    const multiplier = obj.unit === "rupiah" ? sample([15000, 20000, 25000, 30000, 50000]) : randInt(3, 12);
    const valA = a * multiplier;
    const valB = b * multiplier;
    const sumVal = valA + valB;
    const diffVal = Math.abs(valB - valA);
    const diffRatio = Math.abs(b - a);
    const sumRatio = a + b;

    // Varian informasi yang diberikan di soal:
    // 0: Diketahui Jumlah (sumVal) -> Tanya salah satu objek atau selisih
    // 1: Diketahui Selisih (diffVal) -> Tanya salah satu objek atau jumlah
    // 2: Diketahui Salah Satu Objek -> Tanya objek lain atau jumlah/selisih
    const infoType = randInt(0, 2);

    let prompt = "";
    let correctAnswer = "";
    let distractors: string[] = [];
    let tip = "";

    const formatVal = (v: number) => (obj.unit === "rupiah" ? formatRupiah(v) : `${formatNumber(v)} ${obj.unit}`);

    if (infoType === 0) {
      // Diberikan JUMLAH
      const askTarget = sample(["A", "B", "diff"] as const);

      if (askTarget === "A") {
        prompt = `Perbandingan banyak ${obj.item} milik ${p1} dan ${p2} adalah ${a} : ${b}. Jika jumlah total ${obj.item} milik mereka berdua adalah ${formatVal(sumVal)}, berapakah banyak ${obj.item} milik ${p1}?`;
        correctAnswer = formatVal(valA);
        distractors = [
          formatVal(valB),
          formatVal(valA + multiplier),
          formatVal(valA - multiplier > 0 ? valA - multiplier : valA + multiplier * 2),
          formatVal(sumVal / 2),
        ];
        tip = `Jumlah perbandingan = ${a} + ${b} = ${sumRatio} bagian.\nNilai 1 bagian = ${formatVal(sumVal)} / ${sumRatio} = ${formatVal(multiplier)}.\nBanyak ${obj.item} ${p1} = ${a} × ${formatVal(multiplier)} = ${formatVal(valA)}.`;
      } else if (askTarget === "B") {
        prompt = `Perbandingan ${obj.item} ${p1} dan ${p2} adalah ${a} : ${b}. Jika jumlah ${obj.item} mereka berdua adalah ${formatVal(sumVal)}, berapakah banyak ${obj.item} milik ${p2}?`;
        correctAnswer = formatVal(valB);
        distractors = [
          formatVal(valA),
          formatVal(valB - multiplier),
          formatVal(valB + multiplier),
          formatVal(diffVal),
        ];
        tip = `Jumlah perbandingan = ${a} + ${b} = ${sumRatio} bagian.\nNilai 1 bagian = ${formatVal(sumVal)} / ${sumRatio} = ${formatVal(multiplier)}.\nBanyak ${obj.item} ${p2} = ${b} × ${formatVal(multiplier)} = ${formatVal(valB)}.`;
      } else {
        prompt = `Perbandingan banyak ${obj.item} ${p1} dan ${p2} adalah ${a} : ${b}. Jika jumlah seluruh ${obj.item} keduanya adalah ${formatVal(sumVal)}, berapakah selisih banyak ${obj.item} mereka berdua?`;
        correctAnswer = formatVal(diffVal);
        distractors = [
          formatVal(valA),
          formatVal(valB),
          formatVal(diffVal + multiplier),
          formatVal(diffVal - multiplier > 0 ? diffVal - multiplier : diffVal + multiplier * 2),
        ];
        tip = `Selisih perbandingan = |${b} - ${a}| = ${diffRatio} bagian.\nJumlah rasio = ${sumRatio} bagian = ${formatVal(sumVal)} => 1 bagian = ${formatVal(multiplier)}.\nSelisih = ${diffRatio} × ${formatVal(multiplier)} = ${formatVal(diffVal)}.`;
      }
    } else if (infoType === 1) {
      // Diberikan SELISIH
      const askTarget = sample(["A", "B", "sum"] as const);

      if (askTarget === "sum") {
        prompt = `Perbandingan banyak ${obj.item} ${p1} dan ${p2} adalah ${a} : ${b}. Jika selisih ${obj.item} mereka berdua adalah ${formatVal(diffVal)}, berapakah jumlah total seluruh ${obj.item} keduanya?`;
        correctAnswer = formatVal(sumVal);
        distractors = [
          formatVal(sumVal - multiplier * diffRatio),
          formatVal(sumVal + multiplier * diffRatio),
          formatVal(valB),
          formatVal(valA),
        ];
        tip = `Selisih perbandingan = |${b} - ${a}| = ${diffRatio} bagian.\nNilai 1 bagian = ${formatVal(diffVal)} / ${diffRatio} = ${formatVal(multiplier)}.\nJumlah perbandingan = ${a} + ${b} = ${sumRatio} bagian.\nJumlah total = ${sumRatio} × ${formatVal(multiplier)} = ${formatVal(sumVal)}.`;
      } else {
        const who = askTarget === "A" ? p1 : p2;
        const targetRatio = askTarget === "A" ? a : b;
        const targetVal = askTarget === "A" ? valA : valB;

        prompt = `Perbandingan ${obj.item} ${p1} dan ${p2} adalah ${a} : ${b}. Jika selisih ${obj.item} mereka berdua adalah ${formatVal(diffVal)}, berapakah banyak ${obj.item} milik ${who}?`;
        correctAnswer = formatVal(targetVal);
        distractors = [
          formatVal(askTarget === "A" ? valB : valA),
          formatVal(sumVal),
          formatVal(targetVal + multiplier),
          formatVal(targetVal - multiplier > 0 ? targetVal - multiplier : targetVal + multiplier * 2),
        ];
        tip = `Selisih perbandingan = ${diffRatio} bagian = ${formatVal(diffVal)} => 1 bagian = ${formatVal(multiplier)}.\nBanyak ${obj.item} ${who} = ${targetRatio} × ${formatVal(multiplier)} = ${formatVal(targetVal)}.`;
      }
    } else {
      // Diberikan NILAI SALAH SATU OBJEK
      prompt = `Perbandingan banyak ${obj.item} ${p1} dan ${p2} adalah ${a} : ${b}. Jika ${p1} memiliki ${formatVal(valA)}, berapakah banyak ${obj.item} milik ${p2}?`;
      correctAnswer = formatVal(valB);
      distractors = [
        formatVal(sumVal),
        formatVal(diffVal),
        formatVal(valB + multiplier),
        formatVal(valB - multiplier > 0 ? valB - multiplier : valB + multiplier * 2),
      ];
      tip = `Rasio ${p1} = ${a} bagian = ${formatVal(valA)} => 1 bagian = ${formatVal(multiplier)}.\nRasio ${p2} = ${b} bagian => ${b} × ${formatVal(multiplier)} = ${formatVal(valB)}.`;
    }

    const options = makeFourOptions(correctAnswer, distractors);
    return {
      id: `prop-k2-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: "concept",
      prompt,
      subtext: "Konsep Perbandingan (2 Objek)",
      options,
      correctAnswer,
      tip,
    };
  }

  // --- 3 OBJEK (A : B : C) ---
  const trio = sample(PEOPLE_TRIO);
  const [p1, p2, p3] = trio;
  const obj = sample(OBJECT_ITEMS);

  // Rasio 3 objek a : b : c
  const trioRatios = [
    [2, 3, 5],
    [3, 4, 5],
    [2, 4, 5],
    [3, 5, 7],
    [1, 2, 4],
    [2, 3, 4],
    [3, 4, 7],
  ];
  const [a, b, c] = sample(trioRatios);
  const sumRatio = a + b + c;

  const multiplier = obj.unit === "rupiah" ? sample([10000, 15000, 20000, 25000, 50000]) : randInt(3, 10);
  const valA = a * multiplier;
  const valB = b * multiplier;
  const valC = c * multiplier;
  const totalVal = valA + valB + valC;

  const formatVal = (v: number) => (obj.unit === "rupiah" ? formatRupiah(v) : `${formatNumber(v)} ${obj.unit}`);

  // Tiga ragam informasi sesuai revisi pengguna:
  // 0: Jumlah ketiganya (A + B + C)
  // 1: Jumlah dari dua di antaranya (misal A + B, atau A + C, atau B + C)
  // 2: Selisih dari dua di antaranya (misal C - A, atau B - A, atau C - B)
  const trioInfoType = randInt(0, 2);

  let prompt = "";
  let correctAnswer = "";
  let distractors: string[] = [];
  let tip = "";

  if (trioInfoType === 0) {
    // 1. INFO: JUMLAH KETIGANYA (A + B + C)
    const askWho = sample([p1, p2, p3]);
    let targetVal = valB;
    let targetRatio = b;
    if (askWho === p1) {
      targetVal = valA;
      targetRatio = a;
    } else if (askWho === p3) {
      targetVal = valC;
      targetRatio = c;
    }

    prompt = `Perbandingan ${obj.item} ${p1}, ${p2}, dan ${p3} adalah ${a} : ${b} : ${c}. Jika jumlah total ${obj.item} mereka bertiga adalah ${formatVal(totalVal)}, berapakah banyak ${obj.item} milik ${askWho}?`;
    correctAnswer = formatVal(targetVal);

    distractors = [
      formatVal(askWho === p1 ? valB : valA),
      formatVal(askWho === p3 ? valB : valC),
      formatVal(targetVal + multiplier),
      formatVal(targetVal - multiplier > 0 ? targetVal - multiplier : targetVal + multiplier * 2),
    ];

    tip = `Jumlah rasio = ${a} + ${b} + ${c} = ${sumRatio} bagian.\nNilai 1 bagian = ${formatVal(totalVal)} / ${sumRatio} = ${formatVal(multiplier)}.\nBanyak ${obj.item} ${askWho} (${targetRatio} bagian) = ${targetRatio} × ${formatVal(multiplier)} = ${formatVal(targetVal)}.`;
  } else if (trioInfoType === 1) {
    // 2. INFO: JUMLAH DARI DUA DI ANTARANYA (misal p1 + p2, atau p2 + p3, atau p1 + p3)
    const pairChoice = sample([
      { names: `${p1} dan ${p2}`, sumR: a + b, sumV: valA + valB },
      { names: `${p2} dan ${p3}`, sumR: b + c, sumV: valB + valC },
      { names: `${p1} dan ${p3}`, sumR: a + c, sumV: valA + valC },
    ]);

    // Tanya objek yang ketiga atau salah satunya
    const target = sample(["third", "total"] as const);

    if (target === "third") {
      // Tentukan siapa yang bukan di pairChoice
      let askWho = p3;
      let askVal = valC;
      let askRatio = c;
      if (pairChoice.names.includes(p1) && pairChoice.names.includes(p3)) {
        askWho = p2;
        askVal = valB;
        askRatio = b;
      } else if (pairChoice.names.includes(p2) && pairChoice.names.includes(p3)) {
        askWho = p1;
        askVal = valA;
        askRatio = a;
      }

      prompt = `Perbandingan ${obj.item} milik ${p1}, ${p2}, dan ${p3} berturut-turut adalah ${a} : ${b} : ${c}. Jika jumlah ${obj.item} milik ${pairChoice.names} adalah ${formatVal(pairChoice.sumV)}, berapakah banyak ${obj.item} yang dimiliki oleh ${askWho}?`;
      correctAnswer = formatVal(askVal);

      distractors = [
        formatVal(pairChoice.sumV - askVal > 0 ? pairChoice.sumV - askVal : askVal + multiplier),
        formatVal(askVal + multiplier),
        formatVal(askVal - multiplier > 0 ? askVal - multiplier : askVal + multiplier * 2),
        formatVal(totalVal),
      ];

      tip = `Rasio ${pairChoice.names} = ${pairChoice.sumR} bagian = ${formatVal(pairChoice.sumV)}.\nNilai 1 bagian = ${formatVal(pairChoice.sumV)} / ${pairChoice.sumR} = ${formatVal(multiplier)}.\nBanyak ${obj.item} ${askWho} (${askRatio} bagian) = ${askRatio} × ${formatVal(multiplier)} = ${formatVal(askVal)}.`;
    } else {
      // Tanya jumlah total ketiganya
      prompt = `Perbandingan banyak ${obj.item} ${p1}, ${p2}, dan ${p3} adalah ${a} : ${b} : ${c}. Jika jumlah ${obj.item} milik ${pairChoice.names} adalah ${formatVal(pairChoice.sumV)}, berapakah jumlah total ${obj.item} mereka bertiga?`;
      correctAnswer = formatVal(totalVal);

      distractors = [
        formatVal(totalVal - multiplier * 2),
        formatVal(totalVal + multiplier * 2),
        formatVal(pairChoice.sumV),
        formatVal(valC * 2),
      ];

      tip = `Rasio ${pairChoice.names} = ${pairChoice.sumR} bagian = ${formatVal(pairChoice.sumV)} => 1 bagian = ${formatVal(multiplier)}.\nTotal ketiga rasio = ${a} + ${b} + ${c} = ${sumRatio} bagian.\nJumlah total = ${sumRatio} × ${formatVal(multiplier)} = ${formatVal(totalVal)}.`;
    }
  } else {
    // 3. INFO: SELISIH DUA DI ANTARANYA (misal p3 - p1 atau p3 - p2 atau p2 - p1)
    const diffChoice = sample([
      { diffName: `${p3} dan ${p1}`, diffR: c - a, diffV: valC - valA },
      { diffName: `${p3} dan ${p2}`, diffR: c - b, diffV: valC - valB },
      { diffName: `${p2} dan ${p1}`, diffR: b - a, diffV: valB - valA },
    ]);

    const askWho = sample([p1, p2, p3]);
    let targetVal = valB;
    let targetRatio = b;
    if (askWho === p1) {
      targetVal = valA;
      targetRatio = a;
    } else if (askWho === p3) {
      targetVal = valC;
      targetRatio = c;
    }

    prompt = `Perbandingan ${obj.item} ${p1}, ${p2}, dan ${p3} adalah ${a} : ${b} : ${c}. Jika selisih ${obj.item} milik ${diffChoice.diffName} adalah ${formatVal(diffChoice.diffV)}, berapakah banyak ${obj.item} milik ${askWho}?`;
    correctAnswer = formatVal(targetVal);

    distractors = [
      formatVal(askWho === p1 ? valB : valA),
      formatVal(askWho === p3 ? valB : valC),
      formatVal(targetVal + multiplier),
      formatVal(totalVal),
    ];

    tip = `Selisih rasio ${diffChoice.diffName} = ${diffChoice.diffR} bagian = ${formatVal(diffChoice.diffV)}.\nNilai 1 bagian = ${formatVal(diffChoice.diffV)} / ${diffChoice.diffR} = ${formatVal(multiplier)}.\nBanyak ${obj.item} ${askWho} (${targetRatio} bagian) = ${targetRatio} × ${formatVal(multiplier)} = ${formatVal(targetVal)}.`;
  }

  const options = makeFourOptions(correctAnswer, distractors);
  return {
    id: `prop-k3-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "concept",
    prompt,
    subtext: "Konsep Perbandingan (3 Objek)",
    options,
    correctAnswer,
    tip,
  };
}

// =========================================================================
// 2. GENERATOR PERBANDINGAN SENILAI
// =========================================================================

export function generatePerbandinganSenilaiQuestion(): GameQuestion {
  const scenarioType = randInt(1, 6);

  let prompt = "";
  let correctAnswer = "";
  let distractors: string[] = [];
  let tip = "";

  switch (scenarioType) {
    case 1: {
      // 1. Waktu Pembuatan vs Minuman / Makanan (Barista, Kafe & Dapur)
      // Termasuk variasi non-kelipatan seperti 4 menit -> 18 kopi, 10 menit -> ?
      const cafeData = [
        { subject: "Seorang barista kafe", verb: "meracik", t1: 4, o1: 18, t2: 10, unitT: "menit", unitO: "cangkir kopi" },
        { subject: "Seorang barista", verb: "membuat", t1: 6, o1: 21, t2: 10, unitT: "menit", unitO: "cangkir kopi susu" },
        { subject: "Karyawan kedai teh", verb: "menyajikan", t1: 6, o1: 15, t2: 14, unitT: "menit", unitO: "cangkir teh tarik" },
        { subject: "Koki restoran", verb: "memasak", t1: 8, o1: 20, t2: 18, unitT: "menit", unitO: "porsi mi goreng" },
        { subject: "Pelayan kedai roti", verb: "memanggang", t1: 4, o1: 14, t2: 6, unitT: "menit", unitO: "porsi roti bakar" },
        { subject: "Barista kedai jus", verb: "membuat", t1: 5, o1: 12, t2: 15, unitT: "menit", unitO: "gelas jus buah segar" },
        { subject: "Chef pastry", verb: "membuat", t1: 8, o1: 30, t2: 12, unitT: "menit", unitO: "potong kue waffle" },
      ];
      const c = sample(cafeData);
      const o2 = Math.round((c.t2 / c.t1) * c.o1);
      const askOutput = Math.random() < 0.75; // 75% tanya output (B2), 25% tanya waktu (A2)

      if (askOutput) {
        prompt = `${c.subject} mampu ${c.verb} ${c.o1} ${c.unitO} dalam waktu ${c.t1} ${c.unitT}. Jika ia bekerja konstan selama ${c.t2} ${c.unitT}, berapa banyak ${c.unitO} yang dapat dihasilkan?`;
        correctAnswer = `${formatNumber(o2)} ${c.unitO}`;
        distractors = [
          `${formatNumber(o2 - Math.round(c.o1 / 2))} ${c.unitO}`,
          `${formatNumber(o2 + Math.round(c.o1 / 2))} ${c.unitO}`,
          `${formatNumber(Math.round(c.o1 * (c.t2 / c.t1) * 0.8))} ${c.unitO}`,
          `${formatNumber(c.t2 * 3)} ${c.unitO}`,
        ];
        tip = `Perbandingan Senilai (hasil bagi konstan: A1/B1 = A2/B2):\nA1 = ${c.t1} ${c.unitT}, B1 = ${c.o1} ${c.unitO}\nA2 = ${c.t2} ${c.unitT}, B2 = ?\nRumus: A1/B1 = A2/B2  =>  B2 = (A2 / A1) × B1\nB2 = (${c.t2} / ${c.t1}) × ${c.o1} = ${correctAnswer}.`;
      } else {
        prompt = `${c.subject} mampu ${c.verb} ${c.o1} ${c.unitO} dalam waktu ${c.t1} ${c.unitT}. Berapa ${c.unitT} waktu yang dibutuhkan jika ia harus ${c.verb} ${o2} ${c.unitO} dengan kecepatan yang sama?`;
        correctAnswer = `${c.t2} ${c.unitT}`;
        distractors = [
          `${c.t2 - 2} ${c.unitT}`,
          `${c.t2 + 2} ${c.unitT}`,
          `${c.t2 + 4} ${c.unitT}`,
          `${Math.round(c.t1 * 2)} ${c.unitT}`,
        ];
        tip = `Perbandingan Senilai (hasil bagi konstan: A1/B1 = A2/B2):\nA1 = ${c.t1} ${c.unitT}, B1 = ${c.o1} ${c.unitO}\nB2 = ${o2} ${c.unitO}, A2 = ?\nRumus: A1/B1 = A2/B2  =>  A2 = (B2 / B1) × A1\nA2 = (${o2} / ${c.o1}) × ${c.t1} = ${correctAnswer}.`;
      }
      break;
    }

    case 2: {
      // 2. Pekerja / Hari vs Hasil Produksi (Kerajinan, Tekstil & Proyek)
      const crafts = [
        { role: "pembatik", verb: "menghasilkan", w1: 8, o1: 14, w2: 20, unitW: "hari kerja", unitO: "helai kain batik" },
        { role: "penjahit", verb: "menjahit", w1: 6, o1: 15, w2: 8, unitW: "orang penjahit", unitO: "potong kemeja dinas" },
        { role: "pengrajin kulit", verb: "membuat", w1: 4, o1: 18, w2: 10, unitW: "orang pengrajin", unitO: "buah tas kulit" },
        { role: "pengrajin kayu", verb: "memproduksi", w1: 6, o1: 21, w2: 8, unitW: "orang tukang kayu", unitO: "unit meja belajar" },
        { role: "karyawan suvenir", verb: "merakit", w1: 9, o1: 24, w2: 15, unitW: "orang karyawan", unitO: "kotak parsel hadiah" },
        { role: "penenun tradisional", verb: "menenun", w1: 6, o1: 21, w2: 8, unitW: "orang penenun", unitO: "sarung tenun ikat" },
        { role: "pengrajin rotan", verb: "menganyam", w1: 4, o1: 14, w2: 10, unitW: "orang pengrajin", unitO: "keranjang rotan" },
        { role: "pembatik tulis", verb: "membuat", w1: 3, o1: 5, w2: 18, unitW: "orang pembatik", unitO: "helai kain batik" },
      ];
      const item = sample(crafts);
      const o2 = Math.round((item.w2 / item.w1) * item.o1);

      prompt = `Sebanyak ${item.w1} ${item.unitW} mampu ${item.verb} ${item.o1} ${item.unitO}. Jika dialokasikan ${item.w2} ${item.unitW} dengan ritme kerja yang sama, berapa banyak ${item.unitO} yang dapat diselesaikan?`;
      correctAnswer = `${formatNumber(o2)} ${item.unitO}`;

      distractors = [
        `${formatNumber(o2 - Math.round(item.o1 / 2))} ${item.unitO}`,
        `${formatNumber(o2 + Math.round(item.o1 / 2))} ${item.unitO}`,
        `${formatNumber(o2 + 6)} ${item.unitO}`,
        `${formatNumber(item.w2 * 2)} ${item.unitO}`,
      ];

      tip = `Perbandingan Senilai (hasil bagi konstan: A1/B1 = A2/B2):\nA1 = ${item.w1} ${item.unitW}, B1 = ${item.o1} ${item.unitO}\nA2 = ${item.w2} ${item.unitW}, B2 = ?\nRumus: A1/B1 = A2/B2  =>  B2 = (A2 / A1) × B1\nB2 = (${item.w2} / ${item.w1}) × ${item.o1} = ${correctAnswer}.`;
      break;
    }

    case 3: {
      // 3. Konsumsi Bahan Bakar (Bensin) vs Jarak Tempuh
      const fuelData = [
        { f1: 4, d1: 54, f2: 10, ask: "dist" }, // 54 * (10/4) = 135 km
        { f1: 6, d1: 75, f2: 10, ask: "fuel" }, // d2 = 125 km -> butuh 10 liter
        { f1: 8, d1: 140, f2: 12, ask: "fuel" }, // d2 = 210 km -> butuh 12 liter
        { f1: 6, d1: 84, f2: 9, ask: "dist" },  // 84 * (9/6) = 126 km
        { f1: 8, d1: 100, f2: 14, ask: "dist" }, // 100 * (14/8) = 175 km
        { f1: 5, d1: 65, f2: 8, ask: "dist" },  // 65 * (8/5) = 104 km
        { f1: 4, d1: 48, f2: 7, ask: "fuel" },  // d2 = 84 km -> butuh 7 liter
        { f1: 6, d1: 72, f2: 18, ask: "dist" }, // 72 * 3 = 216 km
      ];
      const item = sample(fuelData);
      const d2 = Math.round((item.f2 / item.f1) * item.d1);

      if (item.ask === "dist") {
        prompt = `Sebuah mobil operasional memerlukan ${item.f1} liter bensin untuk menempuh perjalanan sejauh ${item.d1} km. Berapa km jarak yang dapat ditempuh mobil tersebut jika menghabiskan ${item.f2} liter bensin dengan laju rata-rata yang sama?`;
        correctAnswer = `${d2} km`;
        distractors = [
          `${d2 - 15} km`,
          `${d2 + 15} km`,
          `${d2 + 25} km`,
          `${Math.round(item.d1 * 2)} km`,
        ];
        tip = `Perbandingan Senilai (hasil bagi konstan: A1/B1 = A2/B2):\nA1 = ${item.f1} liter, B1 = ${item.d1} km\nA2 = ${item.f2} liter, B2 = ?\nRumus: A1/B1 = A2/B2  =>  B2 = (A2 / A1) × B1\nB2 = (${item.f2} / ${item.f1}) × ${item.d1} = ${correctAnswer}.`;
      } else {
        prompt = `Sebuah mobil dinas memerlukan ${item.f1} liter bensin untuk menempuh jarak ${item.d1} km. Berapa liter bensin yang dibutuhkan mobil tersebut untuk menempuh jarak ${d2} km dengan kondisi jalan yang sama?`;
        correctAnswer = `${item.f2} liter`;
        distractors = [
          `${item.f2 - 2} liter`,
          `${item.f2 + 2} liter`,
          `${item.f2 + 4} liter`,
          `${Math.round(item.f1 * 2)} liter`,
        ];
        tip = `Perbandingan Senilai (hasil bagi konstan: A1/B1 = A2/B2):\nA1 = ${item.f1} liter, B1 = ${item.d1} km\nB2 = ${d2} km, A2 = ?\nRumus: A1/B1 = A2/B2  =>  A2 = (B2 / B1) × A1\nA2 = (${d2} / ${item.d1}) × ${item.f1} = ${correctAnswer}.`;
      }
      break;
    }

    case 4: {
      // 4. Mesin Otomatis vs Output Cetak / Scan / Kemas
      const machineData = [
        { task: "mencetak dokumen arsip dinas", t1: 8, o1: 60, t2: 14, unit: "lembar arsip" },
        { task: "mencetak sablon kaos seragam", t1: 6, o1: 21, t2: 10, unit: "kaos sablon" },
        { task: "mencetak lembar soal ujian", t1: 4, o1: 26, t2: 10, unit: "halaman cetak" },
        { task: "memasang label botol kemasan", t1: 9, o1: 24, t2: 15, unit: "botol kemasan" },
        { task: "mengemas paket kardus logistik", t1: 4, o1: 14, t2: 6, unit: "kardus paket" },
        { task: "memindai berkas digitalisasi", t1: 5, o1: 60, t2: 15, unit: "lembar berkas" },
      ];
      const m = sample(machineData);
      const out2 = Math.round((m.t2 / m.t1) * m.o1);

      prompt = `Sebuah mesin otomatis mampu ${m.task} sebanyak ${m.o1} ${m.unit} dalam waktu ${m.t1} menit. Jika mesin tersebut terus bekerja konstan selama ${m.t2} menit, berapa banyak ${m.unit} yang selesai diproses?`;
      correctAnswer = `${formatNumber(out2)} ${m.unit}`;

      distractors = [
        `${formatNumber(out2 - Math.round(m.o1 / 2))} ${m.unit}`,
        `${formatNumber(out2 + Math.round(m.o1 / 2))} ${m.unit}`,
        `${formatNumber(out2 + 20)} ${m.unit}`,
        `${formatNumber(m.o1 * 2)} ${m.unit}`,
      ];

      tip = `Perbandingan Senilai (hasil bagi konstan: A1/B1 = A2/B2):\nA1 = ${m.t1} menit, B1 = ${m.o1} ${m.unit}\nA2 = ${m.t2} menit, B2 = ?\nRumus: A1/B1 = A2/B2  =>  B2 = (A2 / A1) × B1\nB2 = (${m.t2} / ${m.t1}) × ${m.o1} = ${correctAnswer}.`;
      break;
    }

    case 5: {
      // 5. Porsi Resep Masakan vs Kebutuhan Bahan Baku
      const recipeData = [
        { p1: 4, b1: 180, p2: 10, name: "porsi kue bolu kukus", bahan: "tepung terigu", unit: "gram" },
        { p1: 6, b1: 450, p2: 8, name: "porsi rendang daging sapi", bahan: "santan kelapa", unit: "gram" },
        { p1: 6, b1: 210, p2: 8, name: "gelas jus buah segar", bahan: "sirup murni", unit: "ml" },
        { p1: 4, b1: 14, p2: 6, name: "loyang martabak manis", bahan: "butir telur bebek", unit: "butir" },
        { p1: 8, b1: 140, p2: 12, name: "toples kue kering mentega", bahan: "margarin berkualitas", unit: "gram" },
        { p1: 4, b1: 250, p2: 12, name: "porsi sup jamur tiram", bahan: "jamur tiram segar", unit: "gram" },
      ];
      const r = sample(recipeData);
      const b2 = Math.round((r.p2 / r.p1) * r.b1);

      prompt = `Untuk membuat ${r.p1} ${r.name} diperlukan bahan baku ${r.bahan} sebanyak ${formatNumber(r.b1)} ${r.unit}. Jika koki ingin membuat ${r.p2} ${r.name} dengan takaran rasa yang sama persis, berapa ${r.unit} ${r.bahan} yang harus disediakan?`;
      correctAnswer = `${formatNumber(b2)} ${r.unit}`;

      distractors = [
        `${formatNumber(b2 - Math.round(r.b1 / 2))} ${r.unit}`,
        `${formatNumber(b2 + Math.round(r.b1 / 2))} ${r.unit}`,
        `${formatNumber(b2 + 80)} ${r.unit}`,
        `${formatNumber(Math.round(r.b1 * 2))} ${r.unit}`,
      ];

      tip = `Perbandingan Senilai (hasil bagi konstan: A1/B1 = A2/B2):\nA1 = ${r.p1} porsi, B1 = ${formatNumber(r.b1)} ${r.unit}\nA2 = ${r.p2} porsi, B2 = ?\nRumus: A1/B1 = A2/B2  =>  B2 = (A2 / A1) × B1\nB2 = (${r.p2} / ${r.p1}) × ${formatNumber(r.b1)} = ${correctAnswer}.`;
      break;
    }

    default: {
      // 6. Kuantitas Barang vs Total Biaya Pembelian
      const priceData = [
        { q1: 4, c1: 18000, q2: 10, item: "buah spidol whiteboard" },
        { q1: 6, c1: 75000, q2: 10, item: "meter kain seragam dinas" },
        { q1: 8, c1: 36000, q2: 14, item: "buah pulpen gel kantor" },
        { q1: 6, c1: 90000, q2: 9, item: "buah buku agenda kerja" },
        { q1: 8, c1: 380000, q2: 12, item: "rim kertas HVS A4" },
        { q1: 6, c1: 27000, q2: 8, item: "buah buku catatan bergaris" },
        { q1: 3, c1: 45000, q2: 12, item: "buah map arsip kulit" },
      ];
      const p = sample(priceData);
      const c2 = Math.round((p.q2 / p.q1) * p.c1);

      prompt = `Harga pembelian ${p.q1} ${p.item} adalah ${formatRupiah(p.c1)}. Berapakah biaya yang harus dibayarkan jika instansi membeli ${p.q2} ${p.item} yang serupa?`;
      correctAnswer = formatRupiah(c2);

      const step = Math.round((p.c1 / p.q1) * 2);
      distractors = [
        formatRupiah(c2 - step),
        formatRupiah(c2 + step),
        formatRupiah(c2 + step * 2),
        formatRupiah(p.c1 * 2),
      ];

      tip = `Perbandingan Senilai (hasil bagi konstan: A1/B1 = A2/B2):\nA1 = ${p.q1} barang, B1 = ${formatRupiah(p.c1)}\nA2 = ${p.q2} barang, B2 = ?\nRumus: A1/B1 = A2/B2  =>  B2 = (A2 / A1) × B1\nB2 = (${p.q2} / ${p.q1}) × ${formatRupiah(p.c1)} = ${correctAnswer}.`;
      break;
    }
  }

  const options = makeFourOptions(correctAnswer, distractors);
  return {
    id: `prop-sen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "senilai",
    prompt,
    subtext: "Perbandingan Senilai",
    options,
    correctAnswer,
    tip,
  };
}

// =========================================================================
// 3. GENERATOR PERBANDINGAN BERBALIK NILAI (INVERSE PROPORTION)
// =========================================================================

export function generatePerbandinganBerbalikQuestion(): GameQuestion {
  const scenarioType = randInt(1, 4);

  let prompt = "";
  let correctAnswer = "";
  let distractors: string[] = [];
  let tip = "";

  switch (scenarioType) {
    case 1: {
      // 1. Pakan Ternak vs Jumlah Hewan (seperti Soal 11 di PDF)
      const stock = sample(LIVESTOCK);
      // a1 * h1 = a2 * h2
      // Misal: 45 sapi 24 hari = 1080 ekor-hari. Beli 15 lagi -> a2 = 60, h2 = 1080 / 60 = 18 hari.
      const combinations = [
        { a1: 45, add: 15, h1: 24 }, // a2 = 60 -> h2 = 18
        { a1: 30, add: 10, h1: 20 }, // a2 = 40 -> h2 = 15
        { a1: 24, add: 12, h1: 30 }, // a2 = 36 -> h2 = 20
        { a1: 50, add: 25, h1: 18 }, // a2 = 75 -> h2 = 12
        { a1: 40, add: 10, h1: 25 }, // a2 = 50 -> h2 = 20
        { a1: 36, add: 18, h1: 24 }, // a2 = 54 -> h2 = 16
      ];
      const c = sample(combinations);
      const a2 = c.a1 + c.add;
      const h2 = (c.a1 * c.h1) / a2;

      prompt = `Seorang peternak memiliki persediaan ${stock.pakan} yang cukup untuk ${c.a1} ekor ${stock.animal} selama ${c.h1} hari. Jika peternak tersebut membeli lagi ${c.add} ekor ${stock.animal}, dalam berapa hari persediaan pakan tersebut akan habis?`;
      correctAnswer = `${h2} hari`;

      distractors = [
        `${h2 - 2} hari`,
        `${h2 + 2} hari`,
        `${h2 + 4} hari`,
        `${c.h1} hari`,
      ];

      tip = `Perbandingan Berbalik Nilai: Semakin banyak hewan, pakan habis LEBIH CEPAT.\nRumus: Hewan₁ × Hari₁ = Hewan₂ × Hari₂\nTotal porsi = ${c.a1} × ${c.h1} = ${c.a1 * c.h1} porsi.\nTotal hewan sekarang = ${c.a1} + ${c.add} = ${a2} ekor.\nHari = ${c.a1 * c.h1} / ${a2} = ${h2} hari.`;
      break;
    }

    case 2: {
      // 2. Kecepatan vs Waktu Tempuh
      const speedCombos = [
        { v1: 60, t1: 4, v2: 80 }, // v1*t1 = 240 -> t2 = 3 jam
        { v1: 50, t1: 6, v2: 75 }, // v1*t1 = 300 -> t2 = 4 jam
        { v1: 40, t1: 6, v2: 60 }, // v1*t1 = 240 -> t2 = 4 jam
        { v1: 70, t1: 4, v2: 80 }, // v1*t1 = 280 -> t2 = 3.5 jam
        { v1: 80, t1: 3, v2: 60 }, // v1*t1 = 240 -> t2 = 4 jam
      ];
      const s = sample(speedCombos.filter((x) => Number.isInteger((x.v1 * x.t1) / x.v2)));
      const t2 = (s.v1 * s.t1) / s.v2;

      prompt = `Sebuah kendaraan melaju dengan kecepatan rata-rata ${s.v1} km/jam dan membutuhkan waktu ${s.t1} jam untuk sampai di kota tujuan. Jika pengemudi menaikkan kecepatannya menjadi ${s.v2} km/jam pada rute yang sama, berapa jam waktu tempuh yang dibutuhkan?`;
      correctAnswer = `${t2} jam`;

      distractors = [
        `${t2 + 1} jam`,
        `${t2 - 1 > 0 ? t2 - 1 : t2 + 2} jam`,
        `${t2 + 2} jam`,
        `${s.t1} jam`,
      ];

      tip = `Perbandingan Berbalik Nilai: Kecepatan makin tinggi, waktu tempuh makin singkat.\nJarak konstan = ${s.v1} km/jam × ${s.t1} jam = ${s.v1 * s.t1} km.\nWaktu baru = ${s.v1 * s.t1} / ${s.v2} = ${t2} jam.`;
      break;
    }

    case 3: {
      // 3. Pekerja vs Waktu Selesai (Dipercepat, tanya tambahan pekerja) (seperti Soal 12 di PDF)
      const projectCombos = [
        { w1: 24, d1: 45, fast: 9 }, // d2 = 36 -> w2 = (24*45)/36 = 30 -> add = 6
        { w1: 20, d1: 30, fast: 5 }, // d2 = 25 -> w2 = (20*30)/25 = 24 -> add = 4
        { w1: 16, d1: 40, fast: 8 }, // d2 = 32 -> w2 = (16*40)/32 = 20 -> add = 4
        { w1: 15, d1: 28, fast: 7 }, // d2 = 21 -> w2 = (15*28)/21 = 20 -> add = 5
      ];
      const p = sample(projectCombos);
      const d2 = p.d1 - p.fast;
      const w2 = (p.w1 * p.d1) / d2;
      const addWorker = w2 - p.w1;

      prompt = `Sebuah pekerjaan pembangunan gedung semula dijadwalkan selesai dalam waktu ${p.d1} hari oleh ${p.w1} orang pekerja. Karena instruksi pimpinan, proyek tersebut harus diselesaikan ${p.fast} hari lebih cepat dari jadwal semula. Berapa jumlah pekerja tambahan yang harus direkrut?`;
      correctAnswer = `${addWorker} orang`;

      distractors = [
        `${w2} orang`, // Jebakan total pekerja
        `${addWorker + 2} orang`,
        `${addWorker - 2 > 0 ? addWorker - 2 : addWorker + 3} orang`,
        `${p.fast} orang`,
      ];

      tip = `Perbandingan Berbalik Nilai:\nTarget hari baru = ${p.d1} - ${p.fast} = ${d2} hari.\nTotal beban kerja = ${p.w1} pekerja × ${p.d1} hari = ${p.w1 * p.d1} orang-hari.\nTotal pekerja dibutuhkan = ${p.w1 * p.d1} / ${d2} = ${w2} orang.\nPekerja tambahan = ${w2} - ${p.w1} = ${addWorker} orang.`;
      break;
    }

    default: {
      // 4. Jumlah Keran Air vs Waktu Pengisian Kolam / Bak
      const tapCombos = [
        { t1: 3, m1: 40, t2: 5 }, // 3*40 = 120 -> 120/5 = 24 menit
        { t1: 2, m1: 60, t2: 4 }, // 2*60 = 120 -> 120/4 = 30 menit
        { t1: 4, m1: 45, t2: 6 }, // 4*45 = 180 -> 180/6 = 30 menit
        { t1: 3, m1: 50, t2: 5 }, // 3*50 = 150 -> 150/5 = 30 menit
      ];
      const tap = sample(tapCombos);
      const m2 = (tap.t1 * tap.m1) / tap.t2;

      prompt = `Sebanyak ${tap.t1} buah keran air dengan debit yang sama mampu mengisi penuh sebuah bak penampungan air dalam waktu ${tap.m1} menit. Jika bak tersebut diisi menggunakan ${tap.t2} buah keran air sekaligus, berapa menit waktu yang diperlukan hingga bak penuh?`;
      correctAnswer = `${m2} menit`;

      distractors = [
        `${m2 - 5} menit`,
        `${m2 + 5} menit`,
        `${m2 + 10} menit`,
        `${tap.m1} menit`,
      ];

      tip = `Perbandingan Berbalik Nilai: Semakin banyak keran yang dibuka, waktu pengisian semakin cepat.\nBeban kerja = ${tap.t1} keran × ${tap.m1} menit = ${tap.t1 * tap.m1} menit-keran.\nWaktu (${tap.t2} keran) = ${tap.t1 * tap.m1} / ${tap.t2} = ${m2} menit.`;
      break;
    }
  }

  const options = makeFourOptions(correctAnswer, distractors);
  return {
    id: `prop-ber-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "berbalik",
    prompt,
    subtext: "Perbandingan Berbalik Nilai",
    options,
    correctAnswer,
    tip,
  };
}

// =========================================================================
// GENERATOR HOTS (LEVEL "lanjutan" — 90 DETIK, MULTI-LANGKAH)
// =========================================================================

type PerbandinganHotsKind =
  | "proyek"
  | "campuran3"
  | "berantai3"
  | "ubah-rasio"
  | "kerja-bersama"
  | "pipa-bocor"
  | "pakan-bertahap"
  | "rasio-uang-transfer"
  | "proyek-ganti-jam"
  | "kerja-bergantian"
  | "pekerja-tambah-kurang";

function generatePerbandinganStdExtra(templateId: string): GameQuestion | null {
  if (templateId === "pb-std-skala-peta") {
    const scale = sample([200000, 250000, 400000, 500000, 600000, 800000, 1000000]);
    const mapCm = randInt(4, 15);
    const actualKm = (mapCm * scale) / 100000;
    const askActual = Math.random() < 0.5;
    if (askActual) {
      const correct = `${formatNumber(actualKm)} km`;
      return {
        id: `pb-std-skala-peta-${Math.random().toString(36).slice(2, 8)}`,
        kind: "senilai",
        prompt: `Pada sebuah peta berskala 1 : ${formatNumber(scale)}, jarak dua kota adalah ${mapCm} cm. Berapakah jarak sebenarnya kedua kota tersebut?`,
        subtext: "Skala Peta",
        options: makeFourOptions(correct, [
          `${formatNumber(actualKm + mapCm)} km`,
          `${formatNumber(Math.max(1, actualKm - 5))} km`,
          `${formatNumber(actualKm + 10)} km`,
          `${formatNumber(actualKm * 2)} km`,
        ]),
        correctAnswer: correct,
        tip: `Jarak sebenarnya = ${mapCm} cm × ${formatNumber(scale)} = ${formatNumber(mapCm * scale)} cm = ${formatNumber(actualKm)} km.`,
      };
    }
    const correct = `${mapCm} cm`;
    return {
      id: `pb-std-skala-peta-${Math.random().toString(36).slice(2, 8)}`,
      kind: "senilai",
      prompt: `Jarak sebenarnya dua kota adalah ${formatNumber(actualKm)} km. Jika digambar pada peta berskala 1 : ${formatNumber(scale)}, berapakah jarak kedua kota pada peta?`,
      subtext: "Skala Peta",
      options: makeFourOptions(correct, [
        `${mapCm + 2} cm`,
        `${Math.max(1, mapCm - 2)} cm`,
        `${mapCm + 4} cm`,
        `${mapCm + 5} cm`,
      ]),
      correctAnswer: correct,
      tip: `Jarak pada peta = ${formatNumber(actualKm * 100000)} cm ÷ ${formatNumber(scale)} = ${mapCm} cm.`,
    };
  }

  if (templateId === "pb-std-denah-luas") {
    const scale = sample([100, 200, 250, 500]);
    const pCm = sample([4, 6, 8, 10]);
    const lCm = sample([3, 4, 5, 6]);
    const pM = (pCm * scale) / 100;
    const lM = (lCm * scale) / 100;
    const area = pM * lM;
    const correct = `${formatNumber(area)} m²`;
    return {
      id: `pb-std-denah-luas-${Math.random().toString(36).slice(2, 8)}`,
      kind: "senilai",
      prompt: `Sebuah ruang aula pada denah berskala 1 : ${scale} berukuran panjang ${pCm} cm dan lebar ${lCm} cm. Berapakah luas sebenarnya ruang aula tersebut?`,
      subtext: "Skala Denah & Luas",
      options: makeFourOptions(correct, [
        `${formatNumber(pCm * lCm * (scale / 100))} m²`,
        `${formatNumber(area + pM)} m²`,
        `${formatNumber(Math.max(1, area - lM))} m²`,
        `${formatNumber(area * 2)} m²`,
      ]),
      correctAnswer: correct,
      tip: `Panjang asli = ${pM} m, lebar asli = ${lM} m. Luas sebenarnya = ${pM} × ${lM} = ${formatNumber(area)} m².`,
    };
  }

  if (templateId === "pb-std-bbm-jarak") {
    const rate = sample([10, 12, 14, 15, 16]);
    const b1 = sample([4, 5, 6, 8]);
    const d1 = b1 * rate;
    const b2 = b1 + sample([3, 4, 5, 6]);
    const d2 = b2 * rate;
    const correct = `${b2} liter`;
    return {
      id: `pb-std-bbm-jarak-${Math.random().toString(36).slice(2, 8)}`,
      kind: "senilai",
      prompt: `Sebuah mobil membutuhkan ${b1} liter bensin untuk menempuh jarak ${d1} km. Jika jarak yang akan ditempuh adalah ${d2} km, berapa liter bensin yang dibutuhkan?`,
      subtext: "Perbandingan Senilai · BBM",
      options: makeFourOptions(correct, [
        `${b2 + 2} liter`,
        `${Math.max(1, b2 - 2)} liter`,
        `${b2 + 4} liter`,
        `${b1 + 1} liter`,
      ]),
      correctAnswer: correct,
      tip: `Konsumsi = ${rate} km/liter. Untuk ${d2} km dibutuhkan ${d2} ÷ ${rate} = ${b2} liter.`,
    };
  }

  if (templateId === "pb-std-produksi-mesin") {
    const rate = sample([12, 15, 18, 20, 24]);
    const t1 = sample([2, 3, 4, 5]);
    const u1 = rate * t1;
    const t2 = t1 + sample([3, 4, 5]);
    const u2 = rate * t2;
    const unit = sample(["botol minuman", "kotak kemasan", "buku cetak", "lembar cetak"]);
    const correct = `${formatNumber(u2)} ${unit}`;
    return {
      id: `pb-std-produksi-mesin-${Math.random().toString(36).slice(2, 8)}`,
      kind: "senilai",
      prompt: `Sebuah mesin memproduksi ${formatNumber(u1)} ${unit} dalam waktu ${t1} jam. Dengan kecepatan yang sama, berapa banyak ${unit} yang dihasilkan dalam ${t2} jam?`,
      subtext: "Perbandingan Senilai · Produksi",
      options: makeFourOptions(correct, [
        `${formatNumber(u2 + rate)} ${unit}`,
        `${formatNumber(Math.max(1, u2 - rate))} ${unit}`,
        `${formatNumber(u2 + rate * 2)} ${unit}`,
        `${formatNumber(u1 + rate)} ${unit}`,
      ]),
      correctAnswer: correct,
      tip: `Laju produksi = ${rate} ${unit}/jam. Dalam ${t2} jam = ${rate} × ${t2} = ${formatNumber(u2)} ${unit}.`,
    };
  }

  if (templateId === "pb-std-pakan-ternak") {
    const stock = sample(LIVESTOCK);
    const c = sample([
      { n1: 30, d1: 24, n2: 40, d2: 18 },
      { n1: 45, d1: 20, n2: 60, d2: 15 },
      { n1: 36, d1: 15, n2: 45, d2: 12 },
      { n1: 24, d1: 25, n2: 30, d2: 20 },
      { n1: 50, d1: 18, n2: 45, d2: 20 },
      { n1: 40, d1: 21, n2: 35, d2: 24 },
    ]);
    const action = c.n2 > c.n1 ? `ditambah ${c.n2 - c.n1} ekor` : `dijual ${c.n1 - c.n2} ekor`;
    const correct = `${c.d2} hari`;
    return {
      id: `pb-std-pakan-ternak-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `Seorang peternak memiliki persediaan ${stock.pakan} untuk ${c.n1} ekor ${stock.animal} selama ${c.d1} hari. Jika ${stock.animal} tersebut ${action}, berapa hari persediaan pakan itu akan habis?`,
      subtext: "Berbalik Nilai · Stok Pakan",
      options: makeFourOptions(correct, [
        `${c.d2 + 3} hari`,
        `${Math.max(1, c.d2 - 3)} hari`,
        `${c.d2 + 6} hari`,
        `${c.d1 + Math.abs(c.d1 - c.d2)} hari`,
      ]),
      correctAnswer: correct,
      tip: `Berbalik nilai: (${c.n1} × ${c.d1}) ÷ ${c.n2} = ${c.d2} hari.`,
    };
  }

  if (templateId === "pb-std-pekerja-hari") {
    const c = sample([
      { w1: 12, d1: 20, d2: 15, w2: 16 },
      { w1: 15, d1: 24, d2: 18, w2: 20 },
      { w1: 18, d1: 20, d2: 12, w2: 30 },
      { w1: 20, d1: 21, d2: 14, w2: 30 },
      { w1: 16, d1: 25, d2: 20, w2: 20 },
      { w1: 10, d1: 28, d2: 20, w2: 14 },
    ]);
    const extra = c.w2 - c.w1;
    const correct = `${extra} orang`;
    return {
      id: `pb-std-pekerja-hari-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `Suatu proyek dapat diselesaikan oleh ${c.w1} pekerja dalam ${c.d1} hari. Jika proyek ingin dipercepat menjadi ${c.d2} hari, berapa banyak tambahan pekerja yang diperlukan?`,
      subtext: "Berbalik Nilai · Tambahan Pekerja",
      options: makeFourOptions(correct, [
        `${c.w2} orang`,
        `${extra + 2} orang`,
        `${Math.max(1, extra - 2)} orang`,
        `${extra + 4} orang`,
      ]),
      correctAnswer: correct,
      tip: `Total pekerja dibutuhkan = (${c.w1} × ${c.d1}) ÷ ${c.d2} = ${c.w2} orang. Tambahan = ${c.w2} − ${c.w1} = ${extra} orang.`,
    };
  }

  if (templateId === "pb-std-bagi-uang-3") {
    const ratios = [
      [2, 3, 5], [1, 2, 3], [2, 3, 4], [1, 3, 4], [2, 5, 3],
    ];
    const [a, b, c] = sample(ratios);
    const sumR = a + b + c;
    const unit = sample([50000, 100000, 150000, 200000]);
    const total = sumR * unit;
    const posNames = ["operasional", "perlengkapan", "cadangan"];
    const askDiff = Math.random() < 0.5;
    if (askDiff) {
      const diff = (Math.max(a, b, c) - Math.min(a, b, c)) * unit;
      const correct = formatRupiah(diff);
      return {
        id: `pb-std-bagi-uang-3-${Math.random().toString(36).slice(2, 8)}`,
        kind: "concept",
        prompt: `Anggaran sebesar ${formatRupiah(total)} dibagi untuk pos ${posNames[0]}, ${posNames[1]}, dan ${posNames[2]} dengan perbandingan ${a} : ${b} : ${c}. Berapakah selisih antara pos terbesar dan terkecil?`,
        subtext: "Rasio Anggaran 3 Pos",
        options: makeFourOptions(correct, [
          formatRupiah(diff + unit),
          formatRupiah(Math.max(unit, diff - unit)),
          formatRupiah(diff + unit * 2),
          formatRupiah(Math.max(a, b, c) * unit),
        ]),
        correctAnswer: correct,
        tip: `1 bagian = ${formatRupiah(total)} ÷ ${sumR} = ${formatRupiah(unit)}. Selisih = (${Math.max(a, b, c)} − ${Math.min(a, b, c)}) × ${formatRupiah(unit)} = ${correct}.`,
      };
    }
    const valB = b * unit;
    const correct = formatRupiah(valB);
    return {
      id: `pb-std-bagi-uang-3-${Math.random().toString(36).slice(2, 8)}`,
      kind: "concept",
      prompt: `Anggaran sebesar ${formatRupiah(total)} dibagi untuk pos ${posNames[0]}, ${posNames[1]}, dan ${posNames[2]} dengan perbandingan ${a} : ${b} : ${c}. Berapakah besar anggaran untuk pos ${posNames[1]}?`,
      subtext: "Rasio Anggaran 3 Pos",
      options: makeFourOptions(correct, [
        formatRupiah(a * unit),
        formatRupiah(c * unit),
        formatRupiah(valB + unit),
        formatRupiah(Math.max(unit, valB - unit)),
      ]),
      correctAnswer: correct,
      tip: `1 bagian = ${formatRupiah(total)} ÷ ${sumR} = ${formatRupiah(unit)}. Pos ${posNames[1]} = ${b} × ${formatRupiah(unit)} = ${correct}.`,
    };
  }

  if (templateId === "prb-std-mesin-cetak-waktu") {
    const c = sample([
      { m1: 2, m2: 4, t1: 20, sheets: 600 },
      { m1: 3, m2: 6, t1: 24, sheets: 1200 },
      { m1: 2, m2: 5, t1: 30, sheets: 1000 },
      { m1: 4, m2: 6, t1: 18, sheets: 800 },
      { m1: 3, m2: 5, t1: 25, sheets: 750 },
      { m1: 2, m2: 6, t1: 36, sheets: 900 },
      { m1: 4, m2: 8, t1: 16, sheets: 1500 },
    ]);
    const t2 = (c.m1 * c.t1) / c.m2;
    const correct = `${t2} menit`;
    return {
      id: `prb-std-mesin-cetak-waktu-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `Sebanyak ${c.m1} mesin cetak identik dapat mencetak ${formatNumber(c.sheets)} lembar dokumen dalam waktu ${c.t1} menit. Berapa menit waktu yang dibutuhkan jika digunakan ${c.m2} mesin yang sama untuk mencetak jumlah lembar tersebut?`,
      subtext: "Berbalik Nilai · Mesin Cetak",
      options: makeFourOptions(correct, [
        `${t2 + 3} menit`,
        `${Math.max(2, t2 - 3)} menit`,
        `${t2 + 5} menit`,
        `${Math.round((c.m2 * c.t1) / c.m1)} menit`,
      ]),
      correctAnswer: correct,
      tip: `Perbandingan berbalik nilai: ${c.m1} × ${c.t1} = ${c.m2} × t → t = (${c.m1} × ${c.t1}) ÷ ${c.m2} = ${t2} menit.`,
    };
  }

  return null;
}

function generatePerbandinganHotsQuestion(
  topic: PerbandinganTopic = "all",
  forcedKind?: PerbandinganHotsKind
): GameQuestion {
  let kind: PerbandinganHotsKind;
  if (forcedKind) {
    kind = forcedKind;
  } else if (topic === "konsep") {
    kind = sample(["berantai3", "ubah-rasio", "rasio-uang-transfer"] as PerbandinganHotsKind[]);
  } else if (topic === "senilai") {
    kind = sample(["campuran3", "ubah-rasio", "kerja-bersama"] as PerbandinganHotsKind[]);
  } else if (topic === "berbalik") {
    kind = sample(["proyek", "pakan-bertahap", "proyek-ganti-jam", "pipa-bocor"] as PerbandinganHotsKind[]);
  } else {
    kind = sample([
      "proyek",
      "campuran3",
      "berantai3",
      "ubah-rasio",
      "kerja-bersama",
      "pipa-bocor",
      "pakan-bertahap",
      "rasio-uang-transfer",
      "proyek-ganti-jam",
      "kerja-bergantian",
      "pekerja-tambah-kurang",
    ] as PerbandinganHotsKind[]);
  }

  if (kind === "kerja-bersama") {
    const p = sample([
      { t1: 6, t2: 3, comb: 2 },
      { t1: 12, t2: 4, comb: 3 },
      { t1: 12, t2: 6, comb: 4 },
      { t1: 15, t2: 10, comb: 6 },
      { t1: 20, t2: 5, comb: 4 },
      { t1: 24, t2: 8, comb: 6 },
      { t1: 30, t2: 15, comb: 10 },
      { t1: 30, t2: 20, comb: 12 },
      { t1: 36, t2: 12, comb: 9 },
      { t1: 60, t2: 20, comb: 15 },
    ]);
    const duo = sample(PEOPLE_DUO);
    const correct = `${p.comb} hari`;
    return {
      id: `pb-hots-kerja-bersama-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `${duo[0]} dapat menyelesaikan suatu pekerjaan sendirian dalam ${p.t1} hari, sedangkan ${duo[1]} dapat menyelesaikannya dalam ${p.t2} hari. Jika keduanya bekerja bersama-sama, berapa hari pekerjaan itu selesai?`,
      subtext: "Kerja Bersama · HOTS",
      options: makeFourOptions(correct, [
        `${p.comb + 1} hari`,
        `${p.comb + 2} hari`,
        `${Math.max(1, p.comb - 1)} hari`,
        `${Math.round((p.t1 + p.t2) / 2)} hari`,
      ]),
      correctAnswer: correct,
      tip: `Laju gabungan = 1/${p.t1} + 1/${p.t2} = ${p.t1 + p.t2}/${p.t1 * p.t2}. Waktu bersama = (${p.t1} × ${p.t2}) ÷ (${p.t1} + ${p.t2}) = ${p.comb} hari.`,
    };
  }

  if (kind === "pekerja-tambah-kurang") {
    const c = sample([
      { w1: 6, d1: 36, delta: 3, isAdd: true },
      { w1: 8, d1: 24, delta: 4, isAdd: true },
      { w1: 10, d1: 24, delta: 2, isAdd: false },
      { w1: 12, d1: 18, delta: 3, isAdd: false },
      { w1: 9, d1: 20, delta: 3, isAdd: true },
      { w1: 15, d1: 16, delta: 5, isAdd: true },
      { w1: 12, d1: 25, delta: 2, isAdd: false },
    ]);
    const w2 = c.isAdd ? c.w1 + c.delta : c.w1 - c.delta;
    const d2 = (c.w1 * c.d1) / w2;
    const diffDays = Math.abs(c.d1 - d2);
    const askDiff = Math.random() < 0.55;
    const actionText = c.isAdd
      ? `ditambah ${c.delta} pekerja lagi`
      : `dikurangi ${c.delta} pekerja`;
    const ans = askDiff ? diffDays : d2;
    const correct = `${ans} hari`;
    const qText = askDiff
      ? `berapa hari ${c.isAdd ? "lebih cepat" : "lebih lama"} pekerjaan tersebut selesai dibanding rencana semula?`
      : `dalam berapa hari pekerjaan tersebut dapat diselesaikan?`;
    return {
      id: `prb-hots-pekerja-tambah-kurang-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `Suatu proyek dapat diselesaikan oleh ${c.w1} pekerja dalam waktu ${c.d1} hari. Jika jumlah pekerja ${actionText}, ${qText}`,
      subtext: "Berbalik Nilai · Perubahan Pekerja",
      options: makeFourOptions(correct, [
        `${ans + 2} hari`,
        `${Math.max(1, ans - 2)} hari`,
        `${ans + 4} hari`,
        `${askDiff ? d2 : diffDays} hari`,
      ]),
      correctAnswer: correct,
      tip: `Total beban kerja = ${c.w1} × ${c.d1} = ${c.w1 * c.d1} pekerja-hari. Pekerja baru = ${w2} orang → waktu baru = ${c.w1 * c.d1} ÷ ${w2} = ${d2} hari (selisih ${diffDays} hari).`,
    };
  }

  if (kind === "pipa-bocor") {
    const p = sample([
      { fill: 4, drain: 12, net: 6 },
      { fill: 6, drain: 12, net: 12 },
      { fill: 6, drain: 18, net: 9 },
      { fill: 8, drain: 24, net: 12 },
      { fill: 10, drain: 15, net: 30 },
      { fill: 12, drain: 20, net: 30 },
      { fill: 12, drain: 36, net: 18 },
      { fill: 15, drain: 60, net: 20 },
    ]);
    const correct = `${p.net} jam`;
    return {
      id: `pb-hots-pipa-bocor-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `Keran pengisian dapat memenuhi sebuah tangki kosong dalam ${p.fill} jam. Namun, pipa pembuangan di dasar tangki dapat mengosongkan tangki penuh dalam ${p.drain} jam. Jika keduanya terbuka bersamaan dari keadaan kosong, berapa jam tangki akan penuh?`,
      subtext: "Keran vs Kebocoran · HOTS",
      options: makeFourOptions(correct, [
        `${p.net + 3} jam`,
        `${Math.max(1, p.net - 2)} jam`,
        `${p.fill + p.drain} jam`,
        `${p.drain - p.fill} jam`,
      ]),
      correctAnswer: correct,
      tip: `Laju bersih = 1/${p.fill} − 1/${p.drain} = (${p.drain} − ${p.fill})/(${p.fill * p.drain}). Waktu penuh = (${p.fill} × ${p.drain}) ÷ (${p.drain} − ${p.fill}) = ${p.net} jam.`,
    };
  }

  if (kind === "pakan-bertahap") {
    const stock = sample(LIVESTOCK);
    const c = sample([
      { n1: 40, dTotal: 30, dPass: 6, delta: 8, n2: 48, dRem: 20 },
      { n1: 30, dTotal: 25, dPass: 5, delta: -6, n2: 24, dRem: 25 },
      { n1: 50, dTotal: 28, dPass: 4, delta: 10, n2: 60, dRem: 20 },
      { n1: 36, dTotal: 24, dPass: 6, delta: 18, n2: 54, dRem: 12 },
      { n1: 45, dTotal: 26, dPass: 6, delta: -9, n2: 36, dRem: 25 },
    ]);
    const changeText = c.delta > 0 ? `peternak membeli lagi ${c.delta} ekor` : `peternak menjual ${Math.abs(c.delta)} ekor`;
    const remInit = c.dTotal - c.dPass;
    const correct = `${c.dRem} hari`;
    return {
      id: `pb-hots-pakan-bertahap-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `Persediaan ${stock.pakan} cukup untuk ${c.n1} ekor ${stock.animal} selama ${c.dTotal} hari. Setelah berjalan ${c.dPass} hari, ${changeText}. Berapa hari lagi sisa pakan tersebut akan habis?`,
      subtext: "Stok Pakan Bertahap · HOTS",
      options: makeFourOptions(correct, [
        `${remInit} hari`,
        `${c.dRem + 4} hari`,
        `${Math.max(1, c.dRem - 3)} hari`,
        `${c.dRem + c.dPass} hari`,
      ]),
      correctAnswer: correct,
      tip: `Sisa pakan awal = ${c.n1} × (${c.dTotal} − ${c.dPass}) = ${c.n1 * remInit} ekor-hari. Jumlah ternak kini = ${c.n2} ekor → sisa waktu = ${c.n1 * remInit} ÷ ${c.n2} = ${c.dRem} hari.`,
    };
  }

  if (kind === "rasio-uang-transfer") {
    const duo = sample(PEOPLE_DUO);
    const sc = sample([
      { a1: 3, b1: 2, a2: 1, b2: 1, k: 2 }, // s1=5, s2=2, lcm=10 -> 6:4 to 5:5 (delta=1 part)
      { a1: 5, b1: 3, a2: 1, b2: 1, k: 2 }, // s1=8, s2=2, lcm=8  -> 5:3 to 4:4 (delta=1 part)
      { a1: 7, b1: 3, a2: 3, b2: 2, k: 2 }, // s1=10,s2=5, lcm=10 -> 7:3 to 6:4 (delta=1 part)
      { a1: 3, b1: 1, a2: 5, b2: 3, k: 2 }, // s1=4, s2=8, lcm=8  -> 6:2 to 5:3 (delta=1 part)
      { a1: 2, b1: 1, a2: 1, b2: 1, k: 3 }, // s1=3, s2=2, lcm=6  -> 4:2 to 3:3 (delta=1 part)
    ]);
    const s1 = sc.a1 + sc.b1;
    const s2 = sc.a2 + sc.b2;
    const totalParts = lcm(s1, s2);
    const unit = sample([50000, 100000, 150000, 200000]);
    const total = totalParts * unit;
    const aInit = (sc.a1 * total) / s1;
    const aFinal = (sc.a2 * total) / s2;
    const transfer = aInit - aFinal;
    const correct = formatRupiah(total);
    return {
      id: `pb-hots-rasio-uang-transfer-${Math.random().toString(36).slice(2, 8)}`,
      kind: "concept",
      prompt: `Perbandingan uang ${duo[0]} dan ${duo[1]} mula-mula ${sc.a1} : ${sc.b1}. Setelah ${duo[0]} memberikan ${formatRupiah(transfer)} kepada ${duo[1]}, perbandingan uang mereka menjadi ${sc.a2} : ${sc.b2}. Berapakah jumlah seluruh uang mereka berdua?`,
      subtext: "Transfer Mengubah Rasio · HOTS",
      options: makeFourOptions(correct, [
        formatRupiah(aInit),
        formatRupiah(total + unit * 2),
        formatRupiah(Math.max(unit, total - unit * 2)),
        formatRupiah(aFinal + transfer * 2),
      ]),
      correctAnswer: correct,
      tip: `Jumlah uang tetap sama (${totalParts} bagian dari KPK(${s1},${s2})).\nRasio ${duo[0]} berubah dari ${sc.a1 * (totalParts / s1)} bagian menjadi ${sc.a2 * (totalParts / s2)} bagian (turun ${(aInit - aFinal) / unit} bagian = ${formatRupiah(transfer)}).\n1 bagian = ${formatRupiah(unit)} → Total = ${totalParts} × ${formatRupiah(unit)} = ${correct}.`,
    };
  }

  if (kind === "proyek-ganti-jam") {
    const c = sample([
      { w1: 12, h1: 8, d1: 15, h2: 6, d2: 20, w2: 12 },
      { w1: 15, h1: 6, d1: 16, h2: 8, d2: 15, w2: 12 },
      { w1: 10, h1: 9, d1: 12, h2: 6, d2: 15, w2: 12 },
      { w1: 18, h1: 6, d1: 20, h2: 9, d2: 16, w2: 15 },
      { w1: 12, h1: 10, d1: 14, h2: 7, d2: 15, w2: 16 },
    ]);
    const extra = c.w2 - c.w1;
    if (extra > 0) {
      const correct = `${extra} orang`;
      return {
        id: `pb-hots-proyek-ganti-jam-${Math.random().toString(36).slice(2, 8)}`,
        kind: "berbalik",
        prompt: `Suatu proyek dapat selesai oleh ${c.w1} pekerja selama ${c.d1} hari dengan jam kerja ${c.h1} jam/hari. Jika proyek harus selesai dalam ${c.d2} hari dengan jam kerja ${c.h2} jam/hari, berapa tambahan pekerja yang dibutuhkan?`,
        subtext: "Proyek 3 Variabel · HOTS",
        options: makeFourOptions(correct, [
          `${c.w2} orang`,
          `${extra + 2} orang`,
          `${Math.max(1, extra - 1)} orang`,
          `${extra + 4} orang`,
        ]),
        correctAnswer: correct,
        tip: `Total beban kerja = ${c.w1} × ${c.h1} × ${c.d1} = ${c.w1 * c.h1 * c.d1} orang-jam.\nPekerja dibutuhkan = ${c.w1 * c.h1 * c.d1} ÷ (${c.h2} × ${c.d2}) = ${c.w2} orang → tambahan = ${extra} orang.`,
      };
    }
    const correct = `${c.d2} hari`;
    return {
      id: `pb-hots-proyek-ganti-jam-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `Suatu proyek dapat selesai oleh ${c.w1} pekerja selama ${c.d1} hari dengan jam kerja ${c.h1} jam/hari. Jika pekerja diubah menjadi ${c.w2} orang dan bekerja ${c.h2} jam/hari, berapa hari proyek akan selesai?`,
      subtext: "Proyek 3 Variabel · HOTS",
      options: makeFourOptions(correct, [
        `${c.d2 + 2} hari`,
        `${Math.max(1, c.d2 - 2)} hari`,
        `${c.d2 + 5} hari`,
        `${c.d1} hari`,
      ]),
      correctAnswer: correct,
      tip: `Total beban kerja = ${c.w1 * c.h1 * c.d1} orang-jam.\nLama pengerjaan = ${c.w1 * c.h1 * c.d1} ÷ (${c.w2} × ${c.h2}) = ${c.d2} hari.`,
    };
  }

  if (kind === "kerja-bergantian") {
    // Terverifikasi bulat eksak: (tA - d1)/tA ÷ (1/tA + 1/tB) = dRem
    const c = sample([
      { tA: 12, tB: 6, d1: 6, dRem: 2, total: 8 },  // 6/12 ÷ 3/12 = 2
      { tA: 12, tB: 4, d1: 4, dRem: 2, total: 6 },  // 8/12 ÷ 4/12 = 2
      { tA: 15, tB: 10, d1: 5, dRem: 4, total: 9 }, // 10/15 ÷ 5/30 = 4
      { tA: 20, tB: 5, d1: 5, dRem: 3, total: 8 },  // 15/20 ÷ 5/20 = 3
      { tA: 24, tB: 8, d1: 8, dRem: 4, total: 12 }, // 16/24 ÷ 4/24 = 4
      { tA: 30, tB: 15, d1: 9, dRem: 7, total: 16 },// 21/30 ÷ 3/30 = 7
      { tA: 30, tB: 20, d1: 10, dRem: 8, total: 18 },// 20/30 ÷ 5/60 = 8
    ]);
    const duo = sample(PEOPLE_DUO);
    const correct = `${c.total} hari`;
    return {
      id: `pb-hots-kerja-bergantian-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `${duo[0]} dapat menyelesaikan suatu proyek dalam ${c.tA} hari, sedangkan ${duo[1]} dalam ${c.tB} hari. ${duo[0]} bekerja sendirian terlebih dahulu selama ${c.d1} hari, lalu ${duo[1]} bergabung membantunya hingga selesai. Berapa hari total waktu pengerjaan proyek tersebut?`,
      subtext: "Kerja Bergantian · HOTS",
      options: makeFourOptions(correct, [
        `${c.dRem} hari`,
        `${c.total + 2} hari`,
        `${Math.max(1, c.total - 2)} hari`,
        `${c.total + 4} hari`,
      ]),
      correctAnswer: correct,
      tip: `Bagian selesai oleh ${duo[0]} = ${c.d1}/${c.tA}. Sisa = ${c.tA - c.d1}/${c.tA}.\nLaju bersama = 1/${c.tA} + 1/${c.tB} → sisa waktu = ${c.dRem} hari.\nTotal waktu = ${c.d1} + ${c.dRem} = ${c.total} hari.`,
    };
  }

  if (kind === "proyek") {
    // Answer-First: w1 * (remTarget + stop) habis dibagi remTarget
    const combos = [
      { w1: 12, done: 8, stop: 4, remTarget: 12 },   // 12*16/12 = 16 -> +4
      { w1: 15, done: 10, stop: 4, remTarget: 12 },  // 15*16/12 = 20 -> +5
      { w1: 16, done: 6, stop: 3, remTarget: 12 },   // 16*15/12 = 20 -> +4
      { w1: 18, done: 9, stop: 4, remTarget: 12 },   // 18*16/12 = 24 -> +6
      { w1: 20, done: 10, stop: 5, remTarget: 15 },  // 20*20/15 -> skip, use valid below
      { w1: 20, done: 8, stop: 4, remTarget: 16 },   // 20*20/16 = 25 -> +5
      { w1: 24, done: 6, stop: 4, remTarget: 12 },   // 24*16/12 = 32 -> +8
      { w1: 24, done: 12, stop: 3, remTarget: 9 },   // 24*12/9 = 32 -> +8
      { w1: 18, done: 10, stop: 5, remTarget: 10 },  // 18*15/10 = 27 -> +9
      { w1: 14, done: 8, stop: 3, remTarget: 7 },    // 14*10/7 = 20 -> +6
      { w1: 21, done: 7, stop: 4, remTarget: 12 },   // 21*16/12 = 28 -> +7
      { w1: 28, done: 10, stop: 6, remTarget: 14 },  // 28*20/14 = 40 -> +12
      { w1: 16, done: 10, stop: 5, remTarget: 10 },  // 16*15/10 = 24 -> +8
      { w1: 25, done: 8, stop: 3, remTarget: 15 },   // 25*18/15 = 30 -> +5
    ].filter((c) => (c.w1 * (c.remTarget + c.stop)) % c.remTarget === 0);

    const c = sample(combos);
    const totalDays = c.done + c.remTarget + c.stop;
    const remOrig = c.remTarget + c.stop;
    const wNeeded = (c.w1 * remOrig) / c.remTarget;
    const added = wNeeded - c.w1;

    const correctAnswer = `${added} pekerja`;
    const distractors = [
      `${wNeeded} pekerja`,
      `${Math.max(1, added - 2)} pekerja`,
      `${added + 2} pekerja`,
      `${added + 4} pekerja`,
      `${Math.max(1, added - 1)} pekerja`,
    ];

    return {
      id: `pb-hots-proyek-${Math.random().toString(36).slice(2, 8)}`,
      kind: "berbalik",
      prompt: `Suatu proyek direncanakan selesai dalam ${totalDays} hari oleh ${c.w1} pekerja. Setelah dikerjakan selama ${c.done} hari, pekerjaan terhenti selama ${c.stop} hari. Agar proyek selesai tepat waktu, berapa banyak pekerja tambahan yang diperlukan?`,
      subtext: "Proyek Terhenti · HOTS",
      options: makeFourOptions(correctAnswer, distractors),
      correctAnswer,
      tip: `Sisa hari awal = ${totalDays} − ${c.done} = ${remOrig} hari.\nSisa hari efektif = ${remOrig} − ${c.stop} = ${c.remTarget} hari.\nTotal pekerja = (${c.w1} × ${remOrig}) / ${c.remTarget} = ${wNeeded} pekerja.\nTambahan pekerja = ${wNeeded} − ${c.w1} = ${added} pekerja.`,
    };
  }

  if (kind === "campuran3") {
    // 3 variabel: pekerja x hari x unit hasil (Answer-First, selalu bulat bersih)
    const contexts = [
      { worker: "penjahit", item: "seragam" },
      { worker: "perajin", item: "meja kayu" },
      { worker: "operator mesin", item: "paket cetak" },
      { worker: "pekerja konveksi", item: "jaket" },
      { worker: "staf arsip", item: "map dokumen" },
    ];
    const ctx = sample(contexts);
    const rate = sample([2, 3, 4, 5]);
    const p1 = sample([4, 5, 6, 8]);
    const d1 = sample([3, 4, 5, 6]);
    const u1 = p1 * d1 * rate;

    const p2 = sample([5, 6, 8, 9, 10].filter((x) => x !== p1));
    const d2 = sample([4, 5, 6, 7, 8].filter((x) => x !== d1));
    const u2 = p2 * d2 * rate;

    const askDays = Math.random() < 0.5;
    if (askDays) {
      const correctAnswer = `${d2} hari`;
      const distractors = [
        `${Math.max(1, d2 - 2)} hari`,
        `${d2 + 2} hari`,
        `${d2 + 3} hari`,
        `${Math.max(1, d2 - 1)} hari`,
        `${d1 + 1} hari`,
      ];
      return {
        id: `pb-hots-campuran3-${Math.random().toString(36).slice(2, 8)}`,
        kind: "senilai",
        prompt: `Sebanyak ${p1} ${ctx.worker} dapat menghasilkan ${formatNumber(u1)} ${ctx.item} dalam ${d1} hari. Jika tersedia ${p2} ${ctx.worker} dengan kecepatan kerja sama, berapa hari yang dibutuhkan untuk menghasilkan ${formatNumber(u2)} ${ctx.item}?`,
        subtext: "Perbandingan Gabungan · HOTS",
        options: makeFourOptions(correctAnswer, distractors),
        correctAnswer,
        tip: `Kapasitas per orang per hari = ${u1} / (${p1} × ${d1}) = ${rate} ${ctx.item}.\nDengan ${p2} ${ctx.worker}, produksi per hari = ${p2 * rate} ${ctx.item}.\nWaktu = ${u2} / ${p2 * rate} = ${d2} hari.`,
      };
    }

    const correctAnswer = `${formatNumber(u2)} ${ctx.item}`;
    const distractors = [
      `${formatNumber(u2 - p2 * rate)} ${ctx.item}`,
      `${formatNumber(u2 + p2 * rate)} ${ctx.item}`,
      `${formatNumber(u2 + rate * 10)} ${ctx.item}`,
      `${formatNumber(Math.max(rate, u2 - rate * 10))} ${ctx.item}`,
    ];
    return {
      id: `pb-hots-campuran3-${Math.random().toString(36).slice(2, 8)}`,
      kind: "senilai",
      prompt: `Sebanyak ${p1} ${ctx.worker} mampu menyelesaikan ${formatNumber(u1)} ${ctx.item} dalam ${d1} hari. Berapa banyak ${ctx.item} yang dapat diselesaikan oleh ${p2} ${ctx.worker} dalam waktu ${d2} hari?`,
      subtext: "Perbandingan Gabungan · HOTS",
      options: makeFourOptions(correctAnswer, distractors),
      correctAnswer,
      tip: `Laju kerja = ${u1} / (${p1} × ${d1}) = ${rate} ${ctx.item}/orang/hari.\nHasil baru = ${p2} × ${d2} × ${rate} = ${formatNumber(u2)} ${ctx.item}.`,
    };
  }

  if (kind === "berantai3") {
    // Rasio berantai A:B dan B:C dengan B berbeda sehingga wajib disamakan
    const chains = [
      { a1: 2, b1: 3, b2: 4, c2: 5 }, // 8 : 12 : 15 (sum 35)
      { a1: 3, b1: 4, b2: 6, c2: 5 }, // 9 : 12 : 10 (sum 31)
      { a1: 2, b1: 5, b2: 3, c2: 4 }, // 6 : 15 : 20 (sum 41)
      { a1: 3, b1: 2, b2: 5, c2: 4 }, // 15 : 10 : 8 (sum 33)
      { a1: 4, b1: 3, b2: 2, c2: 5 }, // 8 : 6 : 15 (sum 29)
      { a1: 1, b1: 2, b2: 3, c2: 5 }, // 3 : 6 : 10 (sum 19)
      { a1: 3, b1: 5, b2: 2, c2: 3 }, // 6 : 10 : 15 (sum 31)
    ];
    const ch = sample(chains);
    const bLcm = lcm(ch.b1, ch.b2);
    const rA = ch.a1 * (bLcm / ch.b1);
    const rB = bLcm;
    const rC = ch.c2 * (bLcm / ch.b2);
    const k = randInt(3, 8);
    const valA = rA * k;
    const valB = rB * k;
    const valC = rC * k;
    const total = valA + valB + valC;
    const [n1, n2, n3] = sample(PEOPLE_TRIO);
    const obj = sample(OBJECT_ITEMS.filter((o) => o.item !== "uang saku"));

    const askDiff = Math.random() < 0.5;
    const targetVal = askDiff ? Math.abs(valC - valA) : valB;
    const questionText = askDiff
      ? `berapakah selisih ${obj.item} milik ${n1} dan ${n3}?`
      : `berapakah banyak ${obj.item} milik ${n2}?`;
    const correctAnswer = `${formatNumber(targetVal)} ${obj.unit}`;
    const distractors = [
      `${formatNumber(targetVal + k * 2)} ${obj.unit}`,
      `${formatNumber(Math.max(1, targetVal - k * 2))} ${obj.unit}`,
      `${formatNumber(targetVal + k * 3)} ${obj.unit}`,
      `${formatNumber(Math.max(1, targetVal - k))} ${obj.unit}`,
      `${formatNumber(askDiff ? valB : Math.abs(valC - valA))} ${obj.unit}`,
    ];

    return {
      id: `pb-hots-berantai3-${Math.random().toString(36).slice(2, 8)}`,
      kind: "concept",
      prompt: `Perbandingan ${obj.item} milik ${n1} : ${n2} adalah ${ch.a1} : ${ch.b1}, sedangkan ${n2} : ${n3} adalah ${ch.b2} : ${ch.c2}. Jika jumlah seluruh ${obj.item} mereka ${formatNumber(total)} ${obj.unit}, ${questionText}`,
      subtext: "Rasio Berantai 3 Objek · HOTS",
      options: makeFourOptions(correctAnswer, distractors),
      correctAnswer,
      tip: `Samakan bagian ${n2} ke KPK(${ch.b1}, ${ch.b2}) = ${bLcm}:\n${n1} : ${n2} : ${n3} = ${rA} : ${rB} : ${rC} (total ${rA + rB + rC} bagian).\nNilai 1 bagian = ${total} / ${rA + rB + rC} = ${k}.\nHasil = ${targetVal} ${obj.unit}.`,
    };
  }

  // kind === "ubah-rasio" (Perubahan rasio setelah penambahan anggota)
  const ratioPairs = [
    { a: 2, b: 3, p: 4, q: 3 }, // delta = 2k
    { a: 3, b: 5, p: 1, q: 1 }, // delta = 2k
    { a: 2, b: 5, p: 3, q: 5 }, // delta = k
    { a: 3, b: 4, p: 5, q: 4 }, // delta = 2k
    { a: 1, b: 2, p: 3, q: 4 }, // delta = k/2 (pick even k)
    { a: 2, b: 3, p: 5, q: 6 }, // delta = k/2
    { a: 3, b: 2, p: 2, q: 1 }, // delta = k
    { a: 4, b: 5, p: 6, q: 5 }, // delta = 2k
  ];
  const rp = sample(ratioPairs);
  // Gunakan b*q sebagai kelipatan agar delta selalu bulat positif
  const mult = randInt(2, 6);
  const bVal = rp.b * rp.q * mult;
  const aInit = rp.a * rp.q * mult;
  const aFinal = rp.p * rp.b * mult;
  const delta = aFinal - aInit;
  const totalNow = aFinal + bVal;
  const totalInit = aInit + bVal;

  const scenarios = [
    { group1: "peserta pria", group2: "peserta wanita", place: "sebuah diklat", verb: "bergabung", totalLabel: "seluruh peserta diklat" },
    { group1: "buku fiksi", group2: "buku nonfiksi", place: "rak perpustakaan", verb: "ditambahkan", totalLabel: "seluruh buku di rak" },
    { group1: "pegawai laki-laki", group2: "pegawai perempuan", place: "suatu divisi", verb: "diterima", totalLabel: "seluruh pegawai divisi" },
  ];
  const sc = sample(scenarios);

  const unitWord = sc.group1.startsWith("buku") ? "buku" : "orang";
  const ansLabel = `${formatNumber(totalNow)} ${unitWord}`;
  const distractors = [
    `${formatNumber(totalInit)} ${unitWord}`,
    `${formatNumber(aFinal)} ${unitWord}`,
    `${formatNumber(totalNow + delta)} ${unitWord}`,
    `${formatNumber(Math.max(1, totalNow - delta))} ${unitWord}`,
    `${formatNumber(bVal)} ${unitWord}`,
  ];

  return {
    id: `pb-hots-ubah-rasio-${Math.random().toString(36).slice(2, 8)}`,
    kind: "concept",
    prompt: `Perbandingan jumlah ${sc.group1} dan ${sc.group2} di ${sc.place} mula-mula ${rp.a} : ${rp.b}. Setelah ${delta} ${sc.group1} baru ${sc.verb}, perbandingannya menjadi ${rp.p} : ${rp.q}. Berapakah jumlah ${sc.totalLabel} sekarang?`,
    subtext: "Perubahan Rasio · HOTS",
    options: makeFourOptions(ansLabel, distractors),
    correctAnswer: ansLabel,
    tip: `Samakan rasio ${sc.group2} (tetap) ke KPK(${rp.b}, ${rp.q}) = ${lcm(rp.b, rp.q)}:\nMula-mula ${rp.a} : ${rp.b} = ${(rp.a * lcm(rp.b, rp.q)) / rp.b} : ${lcm(rp.b, rp.q)}, menjadi ${(rp.p * lcm(rp.b, rp.q)) / rp.q} : ${lcm(rp.b, rp.q)}.\nSelisih rasio ${sc.group1} bernilai ${delta} → jumlah sekarang = ${formatNumber(aFinal)} + ${formatNumber(bVal)} = ${formatNumber(totalNow)} ${unitWord}.`,
  };
}

// =========================================================================
// GENERATOR UTAMA
// =========================================================================

export function generatePerbandinganQuestion(
  topic: PerbandinganTopic = "all",
  level: PerbandinganLevel = "dasar"
): GameQuestion {
  if (level === "lanjutan") {
    return generatePerbandinganHotsQuestion(topic);
  }

  let targetTopic = topic;
  if (topic === "all") {
    targetTopic = sample(["konsep", "senilai", "berbalik"]) as PerbandinganTopic;
  }

  const q =
    targetTopic === "konsep"
      ? generateKonsepRasioQuestion()
      : targetTopic === "senilai"
        ? generatePerbandinganSenilaiQuestion()
        : generatePerbandinganBerbalikQuestion();

  return {
    ...q,
    id: `pb-std-${q.kind}-${Math.random().toString(36).slice(2, 8)}`,
  };
}

export function generatePerbandinganSet(
  topic: PerbandinganTopic,
  count: number,
  level: PerbandinganLevel = "dasar"
): GameQuestion[] {
  const list: GameQuestion[] = [];
  for (let i = 0; i < count; i++) {
    list.push(generatePerbandinganQuestion(topic, level));
  }
  return list;
}

/**
 * Menghitung batas waktu dinamis per soal pada mode SURVIVAL Arena Perbandingan (dalam detik):
 * - Mulai 45 detik di soal awal
 * - Berkurang perlahan 1.5 detik per nomor soal
 * - Paling cepat mentok di 10 detik
 */
export function getPerbandinganSurvivalTimeLimitSec(questionNumber: number = 1): number {
  const qNum = Math.max(1, questionNumber);
  const calculated = Math.round(45 - (qNum - 1) * 1.5);
  return Math.max(10, calculated);
}

export const PERBANDINGAN_TEMPLATE_META: {
  id: string;
  difficulty: "standard" | "hots";
  label: string;
}[] = [
  { id: "pb-std-konsep", difficulty: "standard", label: "Konsep Rasio 2/3 Objek" },
  { id: "pb-std-senilai", difficulty: "standard", label: "Perbandingan Senilai" },
  { id: "pb-std-berbalik", difficulty: "standard", label: "Perbandingan Berbalik Nilai" },
  { id: "pb-std-skala-peta", difficulty: "standard", label: "Skala Peta ↔ Jarak Sebenarnya" },
  { id: "pb-std-denah-luas", difficulty: "standard", label: "Skala Denah → Luas Sebenarnya" },
  { id: "pb-std-bbm-jarak", difficulty: "standard", label: "Senilai: Konsumsi BBM & Jarak" },
  { id: "pb-std-produksi-mesin", difficulty: "standard", label: "Senilai: Unit Produksi & Waktu" },
  { id: "pb-std-pakan-ternak", difficulty: "standard", label: "Berbalik Nilai: Stok Pakan Ternak" },
  { id: "pb-std-pekerja-hari", difficulty: "standard", label: "Berbalik Nilai: Tambahan Pekerja" },
  { id: "pb-std-bagi-uang-3", difficulty: "standard", label: "Pembagian Anggaran Rasio 3 Pos" },
  { id: "prb-std-mesin-cetak-waktu", difficulty: "standard", label: "Berbalik Nilai: Mesin Cetak & Waktu" },
  { id: "pb-hots-proyek", difficulty: "hots", label: "Proyek Terhenti (Tambahan Pekerja)" },
  { id: "pb-hots-campuran3", difficulty: "hots", label: "Perbandingan Gabungan 3 Variabel" },
  { id: "pb-hots-berantai3", difficulty: "hots", label: "Rasio Berantai 3 Objek Beda Skala" },
  { id: "pb-hots-ubah-rasio", difficulty: "hots", label: "Perubahan Rasio Anggota" },
  { id: "pb-hots-kerja-bersama", difficulty: "hots", label: "Kerja Bersama 2 Orang/Mesin" },
  { id: "pb-hots-pipa-bocor", difficulty: "hots", label: "Keran Isi vs Pipa Bocor" },
  { id: "pb-hots-pakan-bertahap", difficulty: "hots", label: "Stok Pakan Bertahap (Ternak Berubah)" },
  { id: "pb-hots-rasio-uang-transfer", difficulty: "hots", label: "Transfer Uang Mengubah Rasio" },
  { id: "pb-hots-proyek-ganti-jam", difficulty: "hots", label: "Proyek 3 Variabel (Jam/Hari)" },
  { id: "pb-hots-kerja-bergantian", difficulty: "hots", label: "Kerja Bergantian (A lalu A+B)" },
  { id: "prb-hots-pekerja-tambah-kurang", difficulty: "hots", label: "Perubahan Pekerja & Selisih Waktu" },
];

export function generatePerbandinganByTemplateId(templateId: string): GameQuestion | null {
  if (templateId === "pb-std-konsep") return generatePerbandinganQuestion("konsep", "dasar");
  if (templateId === "pb-std-senilai") return generatePerbandinganQuestion("senilai", "dasar");
  if (templateId === "pb-std-berbalik") return generatePerbandinganQuestion("berbalik", "dasar");
  const extraStd = generatePerbandinganStdExtra(templateId);
  if (extraStd) return extraStd;
  if (templateId === "pb-hots-proyek") return generatePerbandinganHotsQuestion("all", "proyek");
  if (templateId === "pb-hots-campuran3") return generatePerbandinganHotsQuestion("all", "campuran3");
  if (templateId === "pb-hots-berantai3") return generatePerbandinganHotsQuestion("all", "berantai3");
  if (templateId === "pb-hots-ubah-rasio") return generatePerbandinganHotsQuestion("all", "ubah-rasio");
  if (templateId === "pb-hots-kerja-bersama") return generatePerbandinganHotsQuestion("all", "kerja-bersama");
  if (templateId === "pb-hots-pipa-bocor") return generatePerbandinganHotsQuestion("all", "pipa-bocor");
  if (templateId === "pb-hots-pakan-bertahap") return generatePerbandinganHotsQuestion("all", "pakan-bertahap");
  if (templateId === "pb-hots-rasio-uang-transfer") return generatePerbandinganHotsQuestion("all", "rasio-uang-transfer");
  if (templateId === "pb-hots-proyek-ganti-jam") return generatePerbandinganHotsQuestion("all", "proyek-ganti-jam");
  if (templateId === "pb-hots-kerja-bergantian") return generatePerbandinganHotsQuestion("all", "kerja-bergantian");
  if (templateId === "prb-hots-pekerja-tambah-kurang") return generatePerbandinganHotsQuestion("all", "pekerja-tambah-kurang");
  return null;
}
