import {
  buildCleanNumericOptions,
  buildFourOptions,
  formatIdNumber,
  lcm,
  pick,
  pickTemplate,
  randInt,
  shuffle,
  simplifyFraction,
  type ProceduralQuestionBase,
} from "./seeded-rng";

interface CeritaTemplate {
  id: string;
  generate: () => ProceduralQuestionBase;
}

const STANDARD_TEMPLATES: CeritaTemplate[] = [
  {
    id: "crt-std-nilai-hilang",
    generate: () => {
      const targetAvg = randInt(72, 86);
      const n = pick([4, 5]);
      const baseScores = Array.from({ length: n - 1 }, () =>
        targetAvg + randInt(-10, 10)
      );
      const sumSoFar = baseScores.reduce((a, b) => a + b, 0);
      const needed = n * targetAvg - sumSoFar;
      if (needed < 55 || needed > 100) {
        return STANDARD_TEMPLATES[0].generate();
      }
      const { options, correctKey } = buildCleanNumericOptions(
        needed, [-6, -4, -2, 2, 4, 6], (x) => `${x}`
      );
      return {
        templateId: "crt-std-nilai-hilang",
        topicLabel: "Statistika · Rata-rata",
        prompt: `Nilai ujian seorang peserta dari ${n - 1} mata uji adalah ${baseScores.join(", ")}. Berapa nilai minimal pada mata uji terakhir agar rata-ratanya tepat ${targetAvg}?`,
        options,
        correctKey,
        explanation: `Total target = ${n} × ${targetAvg} = ${n * targetAvg}. Jumlah ${n - 1} nilai = ${sumSoFar}. Nilai terakhir = ${n * targetAvg} − ${sumSoFar} = ${needed}.`,
      };
    },
  },
  {
    id: "crt-std-pythagoras",
    generate: () => {
      const [a0, b0, c0] = pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]]);
      const k = pick([1, 2, 3]);
      const a = a0 * k;
      const b = b0 * k;
      const c = c0 * k;
      const { options, correctKey } = buildCleanNumericOptions(
        c, [-4, -2, -1, 1, 2, 4], (x) => `${x} cm`
      );
      return {
        templateId: "crt-std-pythagoras",
        topicLabel: "Geometri · Pythagoras",
        prompt: `Sebuah persegi panjang memiliki panjang ${b} cm dan lebar ${a} cm. Berapakah panjang diagonal persegi panjang tersebut?`,
        options,
        correctKey,
        explanation: `Diagonal = √(${b}² + ${a}²) = √(${b * b + a * a}) = ${c} cm (tripel Pythagoras ${a0}-${b0}-${c0}).`,
      };
    },
  },
  {
    id: "crt-std-lingkaran",
    generate: () => {
      const r = pick([7, 14, 21, 28]);
      const askArea = Math.random() < 0.5;
      if (askArea) {
        const area = (22 * r * r) / 7;
        const { options, correctKey } = buildCleanNumericOptions(
          area, [-154, -88, -44, 44, 88, 154], (x) => `${formatIdNumber(x)} cm²`
        );
        return {
          templateId: "crt-std-lingkaran",
          topicLabel: "Geometri · Lingkaran",
          prompt: `Berapakah luas sebuah lingkaran yang memiliki jari-jari ${r} cm? (Gunakan π = 22/7)`,
          options,
          correctKey,
          explanation: `Luas = πr² = (22/7) × ${r} × ${r} = ${formatIdNumber(area)} cm².`,
        };
      }
      const circ = (2 * 22 * r) / 7;
      const { options, correctKey } = buildCleanNumericOptions(
        circ, [-22, -14, -11, 11, 14, 22], (x) => `${formatIdNumber(x)} cm`
      );
      return {
        templateId: "crt-std-lingkaran",
        topicLabel: "Geometri · Lingkaran",
        prompt: `Berapakah keliling sebuah lingkaran berjari-jari ${r} cm? (Gunakan π = 22/7)`,
        options,
        correctKey,
        explanation: `Keliling = 2πr = 2 × (22/7) × ${r} = ${formatIdNumber(circ)} cm.`,
      };
    },
  },
  {
    id: "crt-std-jabat-tangan",
    generate: () => {
      const n = randInt(6, 15);
      const ans = (n * (n - 1)) / 2;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-n, -5, -3, 3, 5, n], (x) => `${x} kali`
      );
      return {
        templateId: "crt-std-jabat-tangan",
        topicLabel: "Kombinatorika · Jabat Tangan",
        prompt: `Dalam sebuah rapat terdapat ${n} peserta yang masing-masing saling berjabat tangan tepat satu kali. Berapa banyak jabat tangan yang terjadi?`,
        options,
        correctKey,
        explanation: `Gunakan C(${n}, 2) = ${n} × ${n - 1} / 2 = ${ans} kali.`,
      };
    },
  },
  {
    id: "crt-std-peluang-bola",
    generate: () => {
      const red = randInt(2, 6);
      const blue = randInt(2, 6);
      const green = randInt(2, 5);
      const total = red + blue + green;
      const [num, den] = simplifyFraction(red, total);
      const correct = `${num}/${den}`;
      const d1 = simplifyFraction(blue, total);
      const d2 = simplifyFraction(green, total);
      const d3 = simplifyFraction(Math.max(1, red - 1), total);
      const d4 = simplifyFraction(red + 1, total);
      const { options, correctKey } = buildFourOptions(correct, [
        `${d1[0]}/${d1[1]}`,
        `${d2[0]}/${d2[1]}`,
        `${d3[0]}/${d3[1]}`,
        `${d4[0]}/${d4[1]}`,
      ]);
      return {
        templateId: "crt-std-peluang-bola",
        topicLabel: "Peluang Dasar",
        prompt: `Sebuah kotak berisi ${red} bola merah, ${blue} bola biru, dan ${green} bola hijau. Jika diambil 1 bola secara acak, berapakah peluang terambil bola merah?`,
        options,
        correctKey,
        explanation: `Total bola = ${red} + ${blue} + ${green} = ${total}. Peluang merah = ${red}/${total} = ${correct}.`,
      };
    },
  },
  {
    id: "crt-std-balok",
    generate: () => {
      const p = randInt(6, 15);
      const l = randInt(4, 10);
      const t = randInt(3, 8);
      const vol = p * l * t;
      const { options, correctKey } = buildCleanNumericOptions(
        vol, [-60, -40, -20, 20, 40, 60], (x) => `${formatIdNumber(x)} cm³`
      );
      return {
        templateId: "crt-std-balok",
        topicLabel: "Geometri · Bangun Ruang",
        prompt: `Sebuah balok memiliki panjang ${p} cm, lebar ${l} cm, dan tinggi ${t} cm. Berapakah volume balok tersebut?`,
        options,
        correctKey,
        explanation: `Volume = p × l × t = ${p} × ${l} × ${t} = ${formatIdNumber(vol)} cm³.`,
      };
    },
  },
  {
    id: "crt-std-tabung",
    generate: () => {
      const r = pick([7, 14]);
      const t = randInt(5, 15);
      const vol = ((22 * r * r) / 7) * t;
      const { options, correctKey } = buildCleanNumericOptions(
        vol, [-308, -154, -77, 77, 154, 308], (x) => `${formatIdNumber(x)} cm³`
      );
      return {
        templateId: "crt-std-tabung",
        topicLabel: "Geometri · Tabung",
        prompt: `Sebuah wadah berbentuk tabung memiliki jari-jari alas ${r} cm dan tinggi ${t} cm. Berapakah volume wadah tersebut? (π = 22/7)`,
        options,
        correctKey,
        explanation: `Volume = πr²t = (22/7) × ${r}² × ${t} = ${formatIdNumber(vol)} cm³.`,
      };
    },
  },
  {
    id: "crt-std-dadu-jumlah",
    generate: () => {
      const target = pick([5, 6, 7, 8, 9, 10]);
      const waysMap: Record<number, number> = { 5: 4, 6: 5, 7: 6, 8: 5, 9: 4, 10: 3 };
      const ways = waysMap[target];
      const [num, den] = simplifyFraction(ways, 36);
      const correct = `${num}/${den}`;
      const { options, correctKey } = buildFourOptions(correct, [
        "1/6", "1/9", "1/12", "5/36", "7/36", "1/4",
      ]);
      return {
        templateId: "crt-std-dadu-jumlah",
        topicLabel: "Peluang · Dua Dadu",
        prompt: `Dua buah dadu dilempar bersama-sama satu kali. Berapakah peluang munculnya jumlah mata dadu tepat ${target}?`,
        options,
        correctKey,
        explanation: `Banyak pasangan berjumlah ${target} ada ${ways} dari 36 ruang sampel. Peluang = ${ways}/36 = ${correct}.`,
      };
    },
  },
  {
    id: "crt-std-skala-luas",
    generate: () => {
      const k = pick([2, 3, 4]);
      const origArea = pick([16, 20, 24, 25, 30, 36, 40]);
      const newArea = origArea * k * k;
      const trap = origArea * k;
      const { options, correctKey } = buildCleanNumericOptions(
        newArea, [trap - newArea, -origArea, origArea, 2 * origArea].filter((d) => d !== 0), (x) => `${formatIdNumber(x)} cm²`
      );
      return {
        templateId: "crt-std-skala-luas",
        topicLabel: "Geometri · Faktor Skala",
        prompt: `Suatu persegi memiliki luas ${origArea} cm². Jika panjang setiap sisinya diperbesar menjadi ${k} kali semula, berapakah luas persegi yang baru?`,
        options,
        correctKey,
        explanation: `Jika sisi diperbesar ${k}×, maka luas berubah sebesar ${k}² = ${k * k}×. Luas baru = ${k * k} × ${origArea} = ${formatIdNumber(newArea)} cm².`,
      };
    },
  },
  {
    id: "crt-std-median-modus",
    generate: () => {
      const count = pick([7, 9]);
      const base = randInt(68, 78);
      const sorted = Array.from({ length: count }, (_, i) => base + i * 2 + randInt(0, 1));
      const shuffledScores = shuffle(sorted);
      const askMedian = Math.random() < 0.6;
      if (askMedian) {
        const median = sorted[Math.floor(count / 2)];
        const { options, correctKey } = buildCleanNumericOptions(
          median, [-4, -3, -2, -1, 1, 2, 3, 4], (x) => `${x}`
        );
        return {
          templateId: "crt-std-median-modus",
          topicLabel: "Statistika · Median Data",
          prompt: `Diketahui nilai latihan ${count} peserta sebagai berikut: ${shuffledScores.join(", ")}. Berapakah median dari data tersebut?`,
          options,
          correctKey,
          explanation: `Urutkan data: ${sorted.join(", ")}. Nilai tengah (data ke-${Math.floor(count / 2) + 1}) adalah ${median}.`,
        };
      }
      const range = sorted[sorted.length - 1] - sorted[0];
      const { options, correctKey } = buildCleanNumericOptions(
        range, [-5, -3, -2, 2, 3, 5], (x) => `${x}`
      );
      return {
        templateId: "crt-std-median-modus",
        topicLabel: "Statistika · Jangkauan Data",
        prompt: `Diketahui data skor kuis ${count} peserta: ${shuffledScores.join(", ")}. Berapakah jangkauan (selisih nilai terbesar dan terkecil) data tersebut?`,
        options,
        correctKey,
        explanation: `Nilai tertinggi = ${sorted[sorted.length - 1]}, terendah = ${sorted[0]}. Jangkauan = ${sorted[sorted.length - 1]} − ${sorted[0]} = ${range}.`,
      };
    },
  },
  {
    id: "crt-std-kpk-jadwal",
    generate: () => {
      const [a, b] = pick([[4, 6], [6, 8], [4, 5], [5, 6], [6, 9], [6, 10], [8, 12], [9, 12]]);
      const period = lcm(a, b);
      const { options, correctKey } = buildCleanNumericOptions(
        period, [-6, -4, -2, 2, 4, 6, 8], (x) => `${x} hari lagi`
      );
      return {
        templateId: "crt-std-kpk-jadwal",
        topicLabel: "Logika Bilangan · KPK Jadwal",
        prompt: `Andi berlatih renang setiap ${a} hari sekali, sedangkan Budi berlatih setiap ${b} hari sekali. Jika hari ini mereka berlatih bersama, berapa hari lagi mereka akan berlatih bersama kembali?`,
        options,
        correctKey,
        explanation: `Gunakan KPK(${a}, ${b}) = ${period}. Jadi mereka berlatih bersama lagi ${period} hari dari sekarang.`,
      };
    },
  },
  {
    id: "crt-std-kerja-bersama-multi-unit",
    generate: () => {
      const c = pick([
        { u1: 1, t1: 8, u2: 2, t2: 16, target: 3, ans: 12 },   // 1/8 + 1/8 = 1/4 per hari => 3 unit = 12 hari
        { u1: 1, t1: 6, u2: 2, t2: 24, target: 4, ans: 16 },   // 1/6 + 1/12 = 1/4 => 4 unit = 16 hari
        { u1: 2, t1: 10, u2: 3, t2: 10, target: 5, ans: 10 },  // 1/5 + 3/10 = 1/2 => 5 unit = 10 hari
        { u1: 1, t1: 4, u2: 1, t2: 12, target: 3, ans: 9 },    // 1/4 + 1/12 = 1/3 => 3 unit = 9 hari
        { u1: 2, t1: 12, u2: 3, t2: 12, target: 5, ans: 12 },  // 1/6 + 1/4 = 5/12 => 5 unit = 12 hari
        { u1: 1, t1: 10, u2: 2, t2: 10, target: 6, ans: 20 },  // 1/10 + 2/10 = 3/10 => 6 unit = 20 hari
      ]);
      const obj = pick(["lukisan", "modul", "rak buku", "meja belajar", "spanduk"]);
      const { options, correctKey } = buildCleanNumericOptions(
        c.ans, [-4, -3, -2, 2, 3, 4, 6], (x) => `${x} hari`
      );
      return {
        templateId: "crt-std-kerja-bersama-multi-unit",
        topicLabel: "Soal Cerita · Kerja Bersama Multi-Unit",
        prompt: `Tina dapat menyelesaikan ${c.u1} ${obj} dalam ${c.t1} hari, sedangkan Rina dapat menyelesaikan ${c.u2} ${obj} dalam ${c.t2} hari. Jika keduanya bekerja bersama-sama, berapa hari yang dibutuhkan untuk menyelesaikan ${c.target} ${obj}?`,
        options,
        correctKey,
        explanation: `Laju Tina = ${c.u1}/${c.t1} per hari dan laju Rina = ${c.u2}/${c.t2} per hari. Total laju bersama untuk 1 ${obj} menghasilkan waktu ${c.target} ${obj} = ${c.ans} hari.`,
      };
    },
  },
];

function factorial(n: number): number {
  let out = 1;
  for (let i = 2; i <= n; i++) out *= i;
  return out;
}

function nCr(n: number, r: number): number {
  return factorial(n) / (factorial(r) * factorial(n - r));
}

const HOTS_TEMPLATES: CeritaTemplate[] = [
  {
    id: "crt-hots-rata-rasio",
    generate: () => {
      // Answer-first: avgP = avgAll + d1, avgW = avgAll - d2, nP = k*d2, nW = k*d1
      const avgAll = randInt(74, 82);
      const [d1, d2] = pick([[2, 3], [3, 2], [2, 5], [3, 4], [4, 3], [3, 5], [4, 5], [2, 1]]);
      const k = randInt(3, 8);
      const avgP = avgAll + d1;
      const avgW = avgAll - d2;
      const nP = k * d2;
      const nW = k * d1;
      const total = nP + nW;
      const { options, correctKey } = buildCleanNumericOptions(
        nP, [nW - nP, -6, -4, -3, 3, 4, 6].filter((d) => d !== 0), (x) => `${x} orang`
      );
      return {
        templateId: "crt-hots-rata-rasio",
        topicLabel: "Statistika · Rasio Kelompok",
        prompt: `Rata-rata nilai TIU peserta pria adalah ${avgP} dan peserta wanita adalah ${avgW}. Jika rata-rata gabungan seluruh ${total} peserta adalah ${avgAll}, berapakah banyak peserta pria?`,
        options,
        correctKey,
        explanation: `Perbandingan selisih ke rata-rata gabungan: nP : nW = (${avgAll} − ${avgW}) : (${avgP} − ${avgAll}) = ${d2} : ${d1}. Jumlah pria = (${d2}/${d1 + d2}) × ${total} = ${nP} orang.`,
      };
    },
  },
  {
    id: "crt-hots-kombinasi-bersyarat",
    generate: () => {
      const p = randInt(4, 7);
      const w = randInt(4, 6);
      const pickP = 2;
      const pickW = pick([1, 2]);
      const cP = nCr(p, pickP);
      const cW = nCr(w, pickW);
      const ans = cP * cW;
      const addTrap = cP + cW;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [addTrap - ans, -20, -12, -10, 10, 12, 20].filter((d) => d !== 0), (x) => `${formatIdNumber(x)} cara`
      );
      return {
        templateId: "crt-hots-kombinasi-bersyarat",
        topicLabel: "Kombinatorika · Bersyarat",
        prompt: `Dari ${p} pegawai pria dan ${w} pegawai wanita akan dibentuk tim audit yang terdiri atas ${pickP} pria dan ${pickW} wanita. Berapa banyak cara membentuk tim tersebut?`,
        options,
        correctKey,
        explanation: `Gunakan aturan perkalian kombinasi: C(${p}, ${pickP}) × C(${w}, ${pickW}) = ${cP} × ${cW} = ${formatIdNumber(ans)} cara (bukan dijumlahkan).`,
      };
    },
  },
  {
    id: "crt-hots-peluang-tanpa-kembali",
    generate: () => {
      const red = randInt(3, 6);
      const blue = randInt(3, 6);
      const total = red + blue;
      const [num, den] = simplifyFraction(red * (red - 1), total * (total - 1));
      const correct = `${num}/${den}`;
      const [rNum, rDen] = simplifyFraction(red * red, total * total);
      const [sNum, sDen] = simplifyFraction(red, total);
      const [bNum, bDen] = simplifyFraction(blue * (blue - 1), total * (total - 1));
      const { options, correctKey } = buildFourOptions(correct, [
        `${rNum}/${rDen}`,
        `${sNum}/${sDen}`,
        `${bNum}/${bDen}`,
        "1/4",
        "1/3",
        "1/5",
      ]);
      return {
        templateId: "crt-hots-peluang-tanpa-kembali",
        topicLabel: "Peluang · Tanpa Pengembalian",
        prompt: `Sebuah kotak berisi ${red} bola merah dan ${blue} bola biru. Jika diambil 2 bola sekaligus secara acak tanpa pengembalian, berapakah peluang keduanya berwarna merah?`,
        options,
        correctKey,
        explanation: `P(merah, merah) = (${red}/${total}) × (${red - 1}/${total - 1}) = ${red * (red - 1)}/${total * (total - 1)} = ${correct}.`,
      };
    },
  },
  {
    id: "crt-hots-permutasi-duduk",
    generate: () => {
      const n = pick([4, 5, 6]);
      const blockWays = factorial(n - 1);
      const ans = blockWays * 2;
      const allWays = factorial(n);
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [blockWays - ans, allWays - ans, -12, -8, 8, 12, 24].filter((d) => d !== 0), (x) => `${formatIdNumber(x)} susunan`
      );
      return {
        templateId: "crt-hots-permutasi-duduk",
        topicLabel: "Kombinatorika · Duduk Berdampingan",
        prompt: `Sebanyak ${n} peserta wawancara akan duduk berjajar dalam satu baris kursi. Jika 2 peserta tertentu harus selalu duduk berdampingan, ada berapa banyak susunan duduk yang mungkin?`,
        options,
        correctKey,
        explanation: `Ikat 2 peserta menjadi 1 kelompok sehingga tersisa ${n - 1} objek (${n - 1}! = ${formatIdNumber(blockWays)}). Di dalam kelompok ada 2! = 2 posisi. Total = ${formatIdNumber(blockWays)} × 2 = ${formatIdNumber(ans)} susunan.`,
      };
    },
  },
  {
    id: "crt-hots-air-tabung",
    generate: () => {
      // Answer-first: bak P x L dicelupi balok p x l x t -> Δh = (p*l*t)/(P*L) bulat bersih
      const configs = [
        { P: 20, L: 15, p: 10, l: 10, t: 9 },  // 900/300 = 3
        { P: 25, L: 16, p: 10, l: 10, t: 12 }, // 1200/400 = 3
        { P: 20, L: 12, p: 8, l: 6, t: 10 },   // 480/240 = 2
        { P: 30, L: 20, p: 15, l: 10, t: 8 },  // 1200/600 = 2
        { P: 24, L: 15, p: 12, l: 10, t: 12 }, // 1440/360 = 4
        { P: 25, L: 20, p: 10, l: 10, t: 15 }, // 1500/500 = 3
        { P: 30, L: 16, p: 12, l: 10, t: 16 }, // 1920/480 = 4
      ];
      const cfg = pick(configs);
      const vol = cfg.p * cfg.l * cfg.t;
      const base = cfg.P * cfg.L;
      const rise = vol / base;
      const initH = randInt(12, 22);
      const askFinal = Math.random() < 0.5;
      const ans = askFinal ? initH + rise : rise;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-2, -1, 1, 2, 3, 4], (x) => `${x} cm`
      );
      return {
        templateId: "crt-hots-air-tabung",
        topicLabel: "Geometri · Volume & Tinggi Air",
        prompt: `Sebuah akuarium berbentuk balok berukuran alas ${cfg.P} cm × ${cfg.L} cm berisi air setinggi ${initH} cm. Sebuah balok logam padat berukuran ${cfg.p} cm × ${cfg.l} cm × ${cfg.t} cm dicelupkan hingga tenggelam seluruhnya. Berapakah ${askFinal ? "tinggi air sekarang" : "kenaikan tinggi air"}?`,
        options,
        correctKey,
        explanation: `Volume logam = ${cfg.p} × ${cfg.l} × ${cfg.t} = ${formatIdNumber(vol)} cm³. Luas alas akuarium = ${cfg.P} × ${cfg.L} = ${formatIdNumber(base)} cm². Kenaikan air = ${formatIdNumber(vol)} / ${formatIdNumber(base)} = ${rise} cm${askFinal ? `, sehingga tinggi air menjadi ${initH} + ${rise} = ${ans} cm` : ""}.`,
      };
    },
  },
  {
    id: "crt-hots-rata-dua-tahap",
    generate: () => {
      // Answer-first: n peserta rata-rata avg1, ditambah 2 peserta baru -> avg2 bulat bersih
      const n = pick([6, 8, 10, 12, 14]);
      const avg1 = randInt(68, 80);
      const delta = pick([1, 2, 3]);
      const avg2 = avg1 + delta;
      const sum2 = (n + 2) * avg2 - n * avg1;
      const ans = sum2 / 2;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (x) => `${x}`
      );
      return {
        templateId: "crt-hots-rata-dua-tahap",
        topicLabel: "Statistika · Perubahan Rata-rata",
        prompt: `Rata-rata nilai tryout ${n} peserta adalah ${avg1}. Setelah nilai 2 peserta susulan digabungkan, rata-rata keseluruhan naik menjadi ${avg2}. Berapakah rata-rata nilai kedua peserta susulan tersebut?`,
        options,
        correctKey,
        explanation: `Total awal = ${n} × ${avg1} = ${n * avg1}. Total baru = ${n + 2} × ${avg2} = ${(n + 2) * avg2}. Jumlah nilai 2 peserta = ${sum2}, sehingga rata-ratanya = ${sum2} / 2 = ${ans}.`,
      };
    },
  },
  {
    id: "crt-hots-diagram-venn",
    generate: () => {
      const both = randInt(8, 18);
      const onlyA = randInt(10, 22);
      const onlyB = randInt(10, 22);
      const none = randInt(3, 10);
      const total = both + onlyA + onlyB + none;
      const nA = both + onlyA;
      const nB = both + onlyB;
      const askBoth = Math.random() < 0.6;
      const ans = askBoth ? both : onlyA;
      const promptEnd = askBoth
        ? "Berapa orang yang menyukai kedua cabang olahraga tersebut?"
        : "Berapa orang yang hanya menyukai futsal saja?";
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (x) => `${x} orang`
      );
      return {
        templateId: "crt-hots-diagram-venn",
        topicLabel: "Himpunan · Diagram Venn",
        prompt: `Dari ${total} pegawai yang disurvei, ${nA} orang menyukai futsal, ${nB} orang menyukai bulu tangkis, dan ${none} orang tidak menyukai keduanya. ${promptEnd}`,
        options,
        correctKey,
        explanation: `Yang menyukai minimal satu = ${total} − ${none} = ${total - none}. Suka keduanya = ${nA} + ${nB} − ${total - none} = ${both} orang${askBoth ? "" : `. Hanya futsal = ${nA} − ${both} = ${onlyA} orang`}.`,
      };
    },
  },
  {
    id: "crt-hots-permutasi-siklis",
    generate: () => {
      const n = pick([5, 6, 7]);
      const ans = 2 * factorial(n - 2);
      const { options, correctKey } = buildCleanNumericOptions(
        ans,
        [factorial(n - 2) - ans, factorial(n - 1) - ans, -12, 24, 48].filter((d) => d !== 0),
        (x) => `${formatIdNumber(x)} cara`
      );
      return {
        templateId: "crt-hots-permutasi-siklis",
        topicLabel: "Kombinatorika · Permutasi Siklis",
        prompt: `${n} orang peserta rapat akan duduk mengelilingi sebuah meja bundar. Jika 2 orang tertentu wajib duduk berdampingan, berapa banyak susunan tempat duduk berbeda yang mungkin terjadi?`,
        options,
        correctKey,
        explanation: `Gabungkan 2 orang yang berdampingan sebagai 1 blok → ada ${n - 1} objek melingkar: (${n - 1} − 1)! = ${n - 2}! = ${formatIdNumber(factorial(n - 2))}. Posisi di dalam blok dapat bertukar (2! = 2). Total = 2 × ${formatIdNumber(factorial(n - 2))} = ${formatIdNumber(ans)} cara.`,
      };
    },
  },
  {
    id: "crt-hots-peluang-komplemen",
    generate: () => {
      const red = randInt(2, 4);
      const blue = randInt(3, 5);
      const total = red + blue;
      const totalPairs = nCr(total, 2);
      const noRedPairs = nCr(blue, 2);
      const [num, den] = simplifyFraction(totalPairs - noRedPairs, totalPairs);
      const correct = `$\\frac{${num}}{${den}}$`;
      const [cNum, cDen] = simplifyFraction(noRedPairs, totalPairs);
      const { options, correctKey } = buildFourOptions(correct, [
        `$\\frac{${cNum}}{${cDen}}$`,
        `$\\frac{${Math.max(1, num - 1)}}{${den}}$`,
        `$\\frac{${Math.min(den - 1, num + 1)}}{${den}}$`,
        `$\\frac{${red}}{${total}}$`,
      ]);
      return {
        templateId: "crt-hots-peluang-komplemen",
        topicLabel: "Peluang · Aturan Komplemen",
        prompt: `Sebuah kotak berisi ${red} bola merah dan ${blue} bola biru. Jika diambil 2 bola sekaligus secara acak, berapakah peluang terambilnya paling sedikit 1 bola merah?`,
        options,
        correctKey,
        explanation: `Gunakan komplemen: P(tidak ada merah) = C(${blue},2)/C(${total},2) = ${noRedPairs}/${totalPairs}. Maka P(minimal 1 merah) = 1 − ${noRedPairs}/${totalPairs} = ${totalPairs - noRedPairs}/${totalPairs} = ${correct}.`,
      };
    },
  },
  {
    id: "crt-hots-geometri-arsir",
    generate: () => {
      if (Math.random() < 0.5) {
        const p = randInt(10, 18);
        const l = randInt(6, 12);
        const w = pick([1, 2]);
        const outerArea = (p + 2 * w) * (l + 2 * w);
        const innerArea = p * l;
        const pathArea = outerArea - innerArea;
        const { options, correctKey } = buildCleanNumericOptions(
          pathArea, [-16, -12, -8, 8, 12, 16], (x) => `${formatIdNumber(x)} m²`
        );
        return {
          templateId: "crt-hots-geometri-arsir",
          topicLabel: "Geometri · Luas Jalan Setapak",
          prompt: `Sebuah taman berbentuk persegi panjang berukuran ${p} m × ${l} m dikelilingi jalan setapak selebar ${w} m di sekeliling bagian luarnya. Berapakah luas jalan setapak tersebut?`,
          options,
          correctKey,
          explanation: `Ukuran luar = (${p}+${2 * w}) × (${l}+${2 * w}) = ${p + 2 * w} × ${l + 2 * w} = ${outerArea} m². Luas jalan = ${outerArea} − ${innerArea} = ${pathArea} m².`,
        };
      }
      const s = pick([14, 28]);
      const r = s / 2;
      const sqArea = s * s;
      const circArea = Math.round((22 * r * r) / 7);
      const shaded = sqArea - circArea;
      const { options, correctKey } = buildCleanNumericOptions(
        shaded, [-28, -14, -7, 7, 14, 28], (x) => `${formatIdNumber(x)} cm²`
      );
      return {
        templateId: "crt-hots-geometri-arsir",
        topicLabel: "Geometri · Daerah Diarsir",
        prompt: `Sebuah lingkaran menyinggung keempat sisi dalam sebuah persegi yang memiliki panjang sisi ${s} cm. Berapakah luas daerah di dalam persegi namun di luar lingkaran? ($\\pi = \\frac{22}{7}$)`,
        options,
        correctKey,
        explanation: `Luas persegi = ${s}² = ${sqArea} cm². Jari-jari lingkaran r = ${r} cm → Luas lingkaran = $\\frac{22}{7} \\times ${r}^2 = ${circArea}$ cm². Luas arsir = ${sqArea} − ${circArea} = ${shaded} cm².`,
      };
    },
  },
  {
    id: "crt-hots-debit-tandon",
    generate: () => {
      const c = pick([
        { p: 100, l: 60, t: 50, rIn: 20, rOut: 5 },  // 300 L / 15 = 20 mnt
        { p: 120, l: 50, t: 60, rIn: 24, rOut: 6 },  // 360 L / 18 = 20 mnt
        { p: 100, l: 80, t: 60, rIn: 22, rOut: 6 },  // 480 L / 16 = 30 mnt
        { p: 120, l: 60, t: 50, rIn: 18, rOut: 6 },  // 360 L / 12 = 30 mnt
        { p: 100, l: 50, t: 60, rIn: 15, rOut: 5 },  // 300 L / 10 = 30 mnt
        { p: 80, l: 50, t: 60, rIn: 20, rOut: 4 },   // 240 L / 16 = 15 mnt
      ]);
      const volL = (c.p * c.l * c.t) / 1000;
      const netRate = c.rIn - c.rOut;
      const mins = volL / netRate;
      const { options, correctKey } = buildCleanNumericOptions(
        mins, [-8, -5, -3, 3, 5, 8], (x) => `${x} menit`
      );
      return {
        templateId: "crt-hots-debit-tandon",
        topicLabel: "Geometri & Debit · Tandon Bocor",
        prompt: `Sebuah bak mandi berbentuk balok berukuran ${c.p} cm × ${c.l} cm × ${c.t} cm diisi air dari keran berdebit ${c.rIn} liter/menit. Ternyata ada kebocoran di dasarnya sebesar ${c.rOut} liter/menit. Berapa menit waktu untuk memenuhi bak dari keadaan kosong?`,
        options,
        correctKey,
        explanation: `Volume = (${c.p}×${c.l}×${c.t}) ÷ 1.000 = ${volL} liter. Debit bersih = ${c.rIn} − ${c.rOut} = ${netRate} liter/menit. Waktu = ${volL} ÷ ${netRate} = ${mins} menit.`,
      };
    },
  },
  {
    id: "crt-hots-stabilitas-data-rentang",
    generate: () => {
      const names = ["Arif", "Budi", "Citra", "Dedi"];
      const winIdx = randInt(0, 3);
      const ranges = [20, 30, 40, 50];
      const baseVals = names.map(() => randInt(32, 52) * 10);
      const rows = names.map((nm, i) => {
        const span = i === winIdx ? ranges[0] : ranges[1 + ((i + winIdx) % 3)];
        const b = baseVals[i];
        const vals = [b, b + Math.round(span * 0.4), b + Math.round(span * 0.2), b + span];
        return { name: nm, vals, span };
      });
      const winner = rows[winIdx];
      const { options, correctKey } = buildFourOptions(
        winner.name,
        names.filter((n) => n !== winner.name)
      );
      const tableText = rows
        .map((r) => `${r.name}: ${r.vals.join(", ")}`)
        .join(" | ");
      return {
        templateId: "crt-hots-stabilitas-data-rentang",
        topicLabel: "Soal Cerita · Stabilitas Data",
        prompt: `Berikut data pengeluaran 4 bulan (dalam ribu rupiah) milik empat pegawai:\n${tableText}\nSiapakah yang memiliki pengeluaran paling stabil (selisih nilai tertinggi dan terendah paling kecil)?`,
        options,
        correctKey,
        explanation: `Hitung rentang (maks − min): ${rows
          .map((r) => `${r.name} = ${r.span}`)
          .join(", ")}. Rentang terkecil adalah milik ${winner.name} (${winner.span}), sehingga paling stabil.`,
      };
    },
  },
];

export function generateCeritaExtraQuestion(
  difficulty: "standard" | "hots",
  recentIds: string[] = []
): ProceduralQuestionBase {
  const pool = difficulty === "standard" ? STANDARD_TEMPLATES : HOTS_TEMPLATES;
  const tpl = pickTemplate(pool, recentIds);
  return tpl.generate();
}

export const CERITA_TEMPLATE_META: { id: string; difficulty: "standard" | "hots" }[] = [
  ...STANDARD_TEMPLATES.map((t) => ({ id: t.id, difficulty: "standard" as const })),
  ...HOTS_TEMPLATES.map((t) => ({ id: t.id, difficulty: "hots" as const })),
];

export function generateCeritaByTemplateId(templateId: string): ProceduralQuestionBase | null {
  const tpl = [...STANDARD_TEMPLATES, ...HOTS_TEMPLATES].find((t) => t.id === templateId);
  return tpl ? tpl.generate() : null;
}
