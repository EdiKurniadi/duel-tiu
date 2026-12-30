import {
  buildCleanNumericOptions,
  gcd,
  pick,
  pickTemplate,
  randInt,
  simplifyFraction,
  type ProceduralQuestionBase,
} from "./seeded-rng";

const NAMES = [
  "Andi", "Budi", "Citra", "Dina", "Eko", "Fani", "Gilang", "Hani",
  "Indra", "Joko", "Laras", "Raka", "Nadia", "Rizky", "Sinta", "Taufik",
];

function distinctNames(count: number): string[] {
  const pool = [...NAMES];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

interface UmurTemplate {
  id: string;
  generate: () => ProceduralQuestionBase;
}

// =========================================================================
// 6 TEMPLATE STANDARD (40 detik)
// =========================================================================

const STANDARD_TEMPLATES: UmurTemplate[] = [
  {
    id: "umr-std-rasio-jumlah",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const [r1, r2] = pick([[2, 3], [2, 5], [3, 4], [3, 5], [3, 7], [4, 5], [4, 7]]);
      const k = randInt(3, 9);
      const a = r1 * k;
      const b = r2 * k;
      const sum = a + b;
      const askFirst = Math.random() < 0.5;
      const ans = askFirst ? a : b;
      const asked = askFirst ? n1 : n2;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -3, 3, 4, 6], (n) => `${n} tahun`
      );
      return {
        templateId: "umr-std-rasio-jumlah",
        topicLabel: "Masalah Umur",
        prompt: `Perbandingan umur ${n1} dan ${n2} saat ini adalah ${r1} : ${r2}. Jika jumlah umur mereka ${sum} tahun, berapakah umur ${asked} sekarang?`,
        options,
        correctKey,
        explanation: `Total rasio = ${r1} + ${r2} = ${r1 + r2}. Nilai 1 bagian = ${sum} / ${r1 + r2} = ${k}. Umur ${asked} = ${askFirst ? r1 : r2} × ${k} = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-std-rasio-selisih-nanti",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const [r1, r2] = pick([[2, 5], [3, 5], [2, 3], [3, 7], [4, 7], [3, 8]]);
      const k = randInt(3, 7);
      const a = r1 * k;
      const diff = (r2 - r1) * k;
      const future = randInt(3, 8);
      const ans = a + future;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-future, -4, -2, 2, 4, 6], (n) => `${n} tahun`
      );
      return {
        templateId: "umr-std-rasio-selisih-nanti",
        topicLabel: "Masalah Umur",
        prompt: `Perbandingan umur ${n1} dan ${n2} sekarang adalah ${r1} : ${r2}. Jika selisih umur mereka ${diff} tahun, berapakah umur ${n1} ${future} tahun yang akan datang?`,
        options,
        correctKey,
        explanation: `Selisih rasio = ${r2} − ${r1} = ${r2 - r1} bagian = ${diff} tahun → 1 bagian = ${k}. Umur ${n1} sekarang = ${a} tahun. ${future} tahun lagi = ${a} + ${future} = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-std-kelipatan-jumlah",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const mult = pick([2, 3, 4, 5]);
      const b = randInt(6, 16);
      const a = mult * b;
      const sum = a + b;
      const askOlder = Math.random() < 0.6;
      const ans = askOlder ? a : b;
      const asked = askOlder ? n1 : n2;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-8, -5, -3, 3, 5, 8], (n) => `${n} tahun`
      );
      return {
        templateId: "umr-std-kelipatan-jumlah",
        topicLabel: "Masalah Umur",
        prompt: `Saat ini umur ${n1} adalah ${mult} kali umur ${n2}. Jika jumlah umur mereka berdua ${sum} tahun, berapakah umur ${asked} sekarang?`,
        options,
        correctKey,
        explanation: `Misalkan umur ${n2} = x, maka ${n1} = ${mult}x. Total: ${mult + 1}x = ${sum} → x = ${b}. Jadi umur ${asked} = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-std-selisih-konstan",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const aNow = randInt(18, 38);
      const bNow = aNow + randInt(4, 15);
      const ago = randInt(3, 8);
      const fut = randInt(3, 8);
      const ans = (aNow + fut) + (bNow + fut);
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-fut * 2, -6, -4, 4, 6, 10], (n) => `${n} tahun`
      );
      return {
        templateId: "umr-std-selisih-konstan",
        topicLabel: "Masalah Umur",
        prompt: `${ago} tahun yang lalu, umur ${n1} adalah ${aNow - ago} tahun dan umur ${n2} adalah ${bNow - ago} tahun. Berapakah jumlah umur mereka berdua ${fut} tahun yang akan datang?`,
        options,
        correctKey,
        explanation: `Umur sekarang: ${n1} = ${aNow}, ${n2} = ${bNow}. ${fut} tahun lagi masing-masing bertambah ${fut}, sehingga jumlah = ${aNow + fut} + ${bNow + fut} = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-std-lebih-tua",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const b = randInt(12, 32);
      const d = randInt(4, 14);
      const a = b + d;
      const sum = a + b;
      const askOlder = Math.random() < 0.5;
      const ans = askOlder ? a : b;
      const asked = askOlder ? n1 : n2;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (n) => `${n} tahun`
      );
      return {
        templateId: "umr-std-lebih-tua",
        topicLabel: "Masalah Umur",
        prompt: `Umur ${n1} ${d} tahun lebih tua daripada umur ${n2}. Jika jumlah umur mereka saat ini ${sum} tahun, berapakah umur ${asked}?`,
        options,
        correctKey,
        explanation: `2×${n2} + ${d} = ${sum} → ${n2} = ${b} tahun, ${n1} = ${a} tahun. Jadi umur ${asked} = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-std-rasio-lalu",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const [r1, r2] = pick([[1, 2], [2, 3], [2, 5], [3, 4], [3, 5]]);
      const k = randInt(4, 9);
      const ago = randInt(2, 6);
      const aNow = r1 * k + ago;
      const bNow = r2 * k + ago;
      const { options, correctKey } = buildCleanNumericOptions(
        bNow, [-ago, -5, -3, 3, 5, 7], (n) => `${n} tahun`
      );
      return {
        templateId: "umr-std-rasio-lalu",
        topicLabel: "Masalah Umur",
        prompt: `${ago} tahun yang lalu, perbandingan umur ${n1} dan ${n2} adalah ${r1} : ${r2}. Jika umur ${n1} sekarang ${aNow} tahun, berapakah umur ${n2} sekarang?`,
        options,
        correctKey,
        explanation: `${ago} tahun lalu, umur ${n1} = ${aNow - ago} (${r1} bagian → 1 bagian = ${k}). Maka umur ${n2} ${ago} tahun lalu = ${r2 * k} tahun, sehingga sekarang = ${r2 * k} + ${ago} = ${bNow} tahun.`,
      };
    },
  },
  {
    id: "umr-std-rata-gabung",
    generate: () => {
      const n = pick([4, 5, 6]);
      const avg = randInt(20, 30);
      const delta = pick([1, 2, 3]);
      const newAvg = avg + delta;
      const addedAge = newAvg + n * delta;
      const { options, correctKey } = buildCleanNumericOptions(
        addedAge, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-std-rata-gabung",
        topicLabel: "Umur · Gabungan",
        prompt: `Rata-rata umur ${n} peserta pelatihan adalah ${avg} tahun. Ketika 1 peserta baru bergabung, rata-rata umur kelompok menjadi ${newAvg} tahun. Berapa umur peserta baru itu?`,
        options,
        correctKey,
        explanation: `Total awal = ${n * avg}. Total baru = ${(n + 1) * newAvg}. Umur peserta baru = ${(n + 1) * newAvg} − ${n * avg} = ${addedAge} tahun.`,
      };
    },
  },
  {
    id: "umr-std-keluarga-lahir",
    generate: () => {
      const diff = randInt(23, 34);
      const childNow = randInt(5, 18);
      const parentNow = childNow + diff;
      const sumNow = parentNow + childNow;
      const fut = randInt(3, 8);
      const ans = childNow + fut;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-fut, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-std-keluarga-lahir",
        topicLabel: "Umur · Selisih Kelahiran",
        prompt: `Ketika anaknya lahir, umur seorang ayah adalah ${diff} tahun. Saat ini jumlah umur ayah dan anak tersebut ${sumNow} tahun. Berapakah umur anak itu ${fut} tahun yang akan datang?`,
        options,
        correctKey,
        explanation: `Selisih umur selalu tetap ${diff} tahun. 2 × umur anak + ${diff} = ${sumNow} → umur anak sekarang = ${childNow} tahun. ${fut} tahun lagi = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-std-tahun-lahir",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const yearA = randInt(1988, 2002);
      const diff = randInt(3, 9);
      const targetYear = pick([2025, 2026, 2027, 2028, 2030]);
      const ageA = targetYear - yearA;
      const bIsYounger = Math.random() < 0.5;
      const ageB = bIsYounger ? ageA - diff : ageA + diff;
      const relText = bIsYounger ? `${diff} tahun lebih muda` : `${diff} tahun lebih tua`;
      const sum = ageA + ageB;
      const { options, correctKey } = buildCleanNumericOptions(
        sum, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-std-tahun-lahir",
        topicLabel: "Umur · Tahun Kelahiran",
        prompt: `${n1} lahir pada tahun ${yearA}. ${n2} ${relText} daripada ${n1}. Berapakah jumlah umur keduanya pada tahun ${targetYear}?`,
        options,
        correctKey,
        explanation: `Tahun ${targetYear}: umur ${n1} = ${targetYear} − ${yearA} = ${ageA} tahun, umur ${n2} = ${ageB} tahun. Jumlah = ${ageA} + ${ageB} = ${sum} tahun.`,
      };
    },
  },
  {
    id: "umr-std-selisih-rasio-lalu",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const [a, b] = pick([[2, 3], [2, 5], [3, 5], [3, 4], [4, 7]]);
      const mult = randInt(3, 7);
      const k = randInt(2, 6);
      const diff = (b - a) * mult;
      const aNow = a * mult + k;
      const bNow = b * mult + k;
      const askOlder = Math.random() < 0.5;
      const ans = askOlder ? bNow : aNow;
      const who = askOlder ? n2 : n1;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-k, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-std-selisih-rasio-lalu",
        topicLabel: "Umur · Rasio Lalu & Selisih",
        prompt: `${k} tahun yang lalu, perbandingan umur ${n1} dan ${n2} adalah ${a} : ${b}. Jika selisih umur mereka sekarang adalah ${diff} tahun, berapakah umur ${who} sekarang?`,
        options,
        correctKey,
        explanation: `Selisih rasio = ${b} − ${a} = ${b - a} bagian = ${diff} tahun → 1 bagian = ${mult} tahun. Umur ${k} tahun lalu: ${n1} = ${a * mult}, ${n2} = ${b * mult}. Umur ${who} sekarang = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-std-selisih-tahun-bulan",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const y1 = randInt(1, 3);
      const m1 = randInt(2, 10);
      const addM = randInt(6, 18);
      const total1 = y1 * 12 + m1;
      const total2 = total1 + addM;
      const y2 = Math.floor(total2 / 12);
      const m2 = total2 % 12;
      const fmtYM = (y: number, m: number) =>
        m === 0 ? `${y} tahun` : `${y} tahun ${m} bulan`;
      const askMonths = Math.random() < 0.55;
      const { options, correctKey } = askMonths
        ? buildCleanNumericOptions(addM, [-4, -3, -2, -1, 1, 2, 3, 4], (x) => `${x} bulan`)
        : buildCleanNumericOptions(
            addM,
            [-5, -3, -2, 2, 3, 5],
            (x) => fmtYM(Math.floor(x / 12), x % 12)
          );
      return {
        templateId: "umr-std-selisih-tahun-bulan",
        topicLabel: "Umur · Selisih Tahun & Bulan",
        prompt: `Masa kerja ${n1} adalah ${fmtYM(y1, m1)}, sedangkan masa kerja ${n2} adalah ${fmtYM(y2, m2)}. Berapakah selisih masa kerja keduanya?`,
        options,
        correctKey,
        explanation: `Ubah ke bulan: ${n1} = ${y1}×12 + ${m1} = ${total1} bulan, ${n2} = ${y2}×12 + ${m2} = ${total2} bulan. Selisih = ${total2} − ${total1} = ${addM} bulan (${fmtYM(Math.floor(addM / 12), addM % 12)}).`,
      };
    },
  },
];

// =========================================================================
// 6 TEMPLATE HOTS (90 detik) — 100% GENERATIF MURNI (TANPA PRESET!)
// =========================================================================

const HOTS_TEMPLATES: UmurTemplate[] = [
  {
    id: "umr-hots-dua-periode",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      // Generatif murni: cari pasangan umur bersih dengan rasio sederhana di 2 periode berbeda
      let a = 16;
      let b = 26;
      let ago = 6;
      let fut = 6;
      let rAgo: [number, number] = [1, 2];
      let rFut: [number, number] = [5, 7];

      for (let attempt = 0; attempt < 200; attempt++) {
        const candA = randInt(12, 36);
        const candDiff = randInt(4, 24);
        const candB = candA + candDiff;
        const candAgo = randInt(2, Math.min(8, candA - 4));
        const candFut = randInt(2, 10);
        const g1 = gcd(candA - candAgo, candB - candAgo);
        const g2 = gcd(candA + candFut, candB + candFut);
        if (g1 < 2 || g2 < 2) continue;
        const ra = simplifyFraction(candA - candAgo, candB - candAgo);
        const rf = simplifyFraction(candA + candFut, candB + candFut);
        if (ra[0] <= 7 && ra[1] <= 9 && rf[0] <= 7 && rf[1] <= 9 && (ra[0] !== rf[0] || ra[1] !== rf[1])) {
          a = candA;
          b = candB;
          ago = candAgo;
          fut = candFut;
          rAgo = ra;
          rFut = rf;
          break;
        }
      }

      const askSum = Math.random() < 0.5;
      const ans = askSum ? a + b : a;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-8, -5, -4, 4, 5, 8], (n) => `${n} tahun`
      );
      return {
        templateId: "umr-hots-dua-periode",
        topicLabel: "Umur · Dua Periode",
        prompt: `${ago} tahun yang lalu, perbandingan umur ${n1} dan ${n2} adalah ${rAgo[0]} : ${rAgo[1]}. ${fut} tahun yang akan datang, perbandingannya menjadi ${rFut[0]} : ${rFut[1]}. Berapakah ${askSum ? `jumlah umur ${n1} dan ${n2}` : `umur ${n1}`} sekarang?`,
        options,
        correctKey,
        explanation: `Dari sistem persamaan (${n1}−${ago})/(${n2}−${ago}) = ${rAgo[0]}/${rAgo[1]} dan (${n1}+${fut})/(${n2}+${fut}) = ${rFut[0]}/${rFut[1]}, diperoleh umur ${n1} = ${a} tahun dan ${n2} = ${b} tahun${askSum ? ` (jumlah = ${ans} tahun)` : ""}.`,
      };
    },
  },
  {
    id: "umr-hots-tiga-orang",
    generate: () => {
      const [n1, n2, n3] = distinctNames(3);
      // Rasio berantai dengan nilai tengah BERBEDA sehingga wajib disamakan (KPK)
      const [a1, b1, b2, c2] = pick([
        [2, 3, 4, 5], // 8:12:15 (sum 35)
        [1, 2, 3, 4], // 3:6:8 (sum 17)
        [3, 4, 2, 3], // 3:4:6 (sum 13)
        [2, 5, 3, 4], // 6:15:20 (sum 41)
        [3, 2, 5, 4], // 15:10:8 (sum 33)
        [1, 3, 2, 5], // 2:6:15 (sum 23)
      ]);
      const midLcm = (b1 * b2) / gcd(b1, b2);
      const rA = a1 * (midLcm / b1);
      const rB = midLcm;
      const rC = c2 * (midLcm / b2);
      const k = randInt(2, 4);
      const a = rA * k;
      const b = rB * k;
      const c = rC * k;
      const fut = randInt(3, 6);
      const sumFuture = a + b + c + 3 * fut;
      const totalR = rA + rB + rC;
      const { options, correctKey } = buildCleanNumericOptions(
        c, [-8, -5, -3, 3, 5, 8], (n) => `${n} tahun`
      );
      return {
        templateId: "umr-hots-tiga-orang",
        topicLabel: "Umur · Rasio Berantai 3 Orang",
        prompt: `Saat ini perbandingan umur ${n1} : ${n2} = ${a1} : ${b1} dan ${n2} : ${n3} = ${b2} : ${c2}. Jika ${fut} tahun lagi jumlah umur mereka bertiga ${sumFuture} tahun, berapakah umur ${n3} sekarang?`,
        options,
        correctKey,
        explanation: `Samakan bagian ${n2} ke KPK(${b1}, ${b2}) = ${midLcm} → ${rA} : ${rB} : ${rC} (total ${totalR} bagian). Jumlah sekarang = ${sumFuture} − 3(${fut}) = ${a + b + c}. Umur ${n3} = (${rC}/${totalR}) × ${a + b + c} = ${c} tahun.`,
      };
    },
  },
  {
    id: "umr-hots-rata-ganti",
    generate: () => {
      const n = pick([4, 5, 6]);
      const avg = randInt(22, 34);
      const deltaAvg = pick([2, 3, 4]);
      const newAvg = avg + deltaAvg;
      const oldAge = randInt(19, 28);
      const newAge = oldAge + n * deltaAvg;
      const { options, correctKey } = buildCleanNumericOptions(
        newAge, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-rata-ganti",
        topicLabel: "Umur · Rata-rata",
        prompt: `Rata-rata umur ${n} pegawai adalah ${avg} tahun. Setelah 1 pegawai berumur ${oldAge} tahun digantikan pegawai baru, rata-ratanya naik menjadi ${newAvg} tahun. Berapakah umur pegawai baru tersebut?`,
        options,
        correctKey,
        explanation: `Kenaikan total umur = ${n} × (${newAvg} − ${avg}) = +${n * deltaAvg} tahun. Umur pegawai baru = ${oldAge} + ${n * deltaAvg} = ${newAge} tahun.`,
      };
    },
  },
  {
    id: "umr-hots-dua-orang-ganti",
    generate: () => {
      const n = pick([6, 8, 10]);
      const avg = randInt(24, 34);
      const deltaAvg = pick([1, 2, 3]);
      const newAvg = avg + deltaAvg;
      const a1 = randInt(20, 26);
      const a2 = a1 + pick([2, 4, 6]); // paritas sama agar rata-rata bulat bersih
      const newSum = a1 + a2 + n * deltaAvg;
      const ans = newSum / 2;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-dua-orang-ganti",
        topicLabel: "Umur · Penggantian 2 Pegawai",
        prompt: `Rata-rata umur ${n} pegawai adalah ${avg} tahun. Setelah 2 pegawai berumur ${a1} tahun dan ${a2} tahun digantikan oleh 2 pegawai baru, rata-ratanya naik menjadi ${newAvg} tahun. Berapakah rata-rata umur 2 pegawai baru tersebut?`,
        options,
        correctKey,
        explanation: `Kenaikan total umur = ${n} × (${newAvg} − ${avg}) = +${n * deltaAvg} tahun. Total umur 2 pegawai baru = ${a1} + ${a2} + ${n * deltaAvg} = ${newSum} → rata-rata = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-hots-kelipatan-berubah",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      // Answer-first: sekarang A = m*B; k tahun lagi A = n*B (n < m)
      const [m, n, k, bNow] = pick([
        [4, 2, 6, 6], [4, 2, 8, 8], [4, 2, 10, 10],
        [3, 2, 5, 5], [3, 2, 8, 8], [3, 2, 10, 10],
        [5, 3, 6, 6], [5, 2, 9, 3], [5, 3, 4, 4], [4, 3, 5, 10],
      ]);
      const aNow = m * bNow;
      const askOlder = Math.random() < 0.6;
      const ans = askOlder ? aNow : bNow;
      const asked = askOlder ? n1 : n2;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-kelipatan-berubah",
        topicLabel: "Umur · Perubahan Kelipatan",
        prompt: `Sekarang umur ${n1} adalah ${m} kali umur ${n2}. ${k} tahun yang akan datang, umur ${n1} menjadi ${n} kali umur ${n2}. Berapakah umur ${asked} sekarang?`,
        options,
        correctKey,
        explanation: `${m}b + ${k} = ${n}(b + ${k}) → ${m - n}b = ${k * (n - 1)} → b = ${bNow}, sehingga ${n1} = ${aNow} tahun. Jadi umur ${asked} = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-hots-tiga-periode-keluarga",
    generate: () => {
      const childNow = randInt(6, 14);
      const mult = pick([3, 4]);
      const fatherNow = mult * childNow;
      const diffFM = randInt(2, 6);
      const motherNow = fatherNow - diffFM;
      const ago = randInt(2, 5);
      const sumAgo = fatherNow + motherNow + childNow - 3 * ago;
      const fut = randInt(3, 7);
      const askMother = Math.random() < 0.5;
      const ans = askMother ? motherNow + fut : childNow + fut;
      const who = askMother ? "ibu" : "anak";
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-fut, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-tiga-periode-keluarga",
        topicLabel: "Umur · Keluarga 3 Orang",
        prompt: `Saat ini umur ayah adalah ${mult} kali umur anaknya, dan umur ibu ${diffFM} tahun lebih muda daripada ayah. Jika ${ago} tahun lalu jumlah umur ketiganya ${sumAgo} tahun, berapakah umur ${who} ${fut} tahun yang akan datang?`,
        options,
        correctKey,
        explanation: `Jumlah umur sekarang = ${sumAgo} + 3(${ago}) = ${fatherNow + motherNow + childNow}. Misal anak = x, ayah = ${mult}x, ibu = ${mult}x − ${diffFM} → ${2 * mult + 1}x − ${diffFM} = ${fatherNow + motherNow + childNow} → x = ${childNow}, ayah = ${fatherNow}, ibu = ${motherNow}. ${fut} tahun lagi umur ${who} = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-hots-saat-lahir",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const bNow = randInt(16, 28);
      const diff = randInt(4, Math.min(12, bNow - 4));
      const aNow = bNow + diff;
      const bThen = bNow - diff;
      const fut = pick([0, 3, 5]);
      const ans = bNow + fut;
      const askText = fut === 0 ? `berapakah umur ${n2} sekarang?` : `berapakah umur ${n2} ${fut} tahun lagi?`;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-saat-lahir",
        topicLabel: "Umur · Refleksi Dua Periode",
        prompt: `Saat ini umur ${n1} adalah ${aNow} tahun. Ketika umur ${n1} sama dengan umur ${n2} sekarang, umur ${n2} saat itu adalah ${bThen} tahun. ${askText.charAt(0).toUpperCase()}${askText.slice(1)}`,
        options,
        correctKey,
        explanation: `Selisih umur selalu tetap: ${aNow} − B = B − ${bThen} → 2B = ${aNow + bThen} → umur ${n2} sekarang = ${bNow} tahun${fut > 0 ? `. ${fut} tahun lagi = ${ans} tahun` : ""}.`,
      };
    },
  },
  {
    id: "umr-hots-perbandingan-kuadrat",
    generate: () => {
      const [n1, n2] = distinctNames(2);
      const b = randInt(10, 20);
      const diff = randInt(2, 8);
      const a = b + diff;
      const prod = a * b;
      const sum = a + b;
      const { options, correctKey } = buildCleanNumericOptions(
        sum, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-perbandingan-kuadrat",
        topicLabel: "Umur · Hasil Kali & Selisih",
        prompt: `${n1} ${diff} tahun lebih tua daripada ${n2}. Jika hasil kali umur keduanya saat ini adalah ${prod}, berapakah jumlah umur mereka berdua?`,
        options,
        correctKey,
        explanation: `Cari dua bilangan berselisih ${diff} yang hasil kalinya ${prod}: yaitu ${a} dan ${b} (${a} × ${b} = ${prod}). Jumlah umur = ${a} + ${b} = ${sum} tahun.`,
      };
    },
  },
  {
    id: "umr-hots-kelompok-masuk-keluar",
    generate: () => {
      const n = pick([5, 7, 9]); // n+1 genap agar total 2 orang baru mudah genap
      const avg = randInt(22, 30);
      const deltaAvg = pick([1, 2, -1]);
      const newAvg = avg + deltaAvg;
      const totalOld = n * avg;
      const totalNew = (n + 1) * newAvg; // 1 keluar, 2 masuk => n + 1 anggota
      const outAge = randInt(20, 28);
      let twoNewSum = totalNew - (totalOld - outAge);
      // Pastikan genap agar rata-rata 2 anggota baru bulat bersih
      const adjOut = twoNewSum % 2 === 0 ? outAge : outAge + 1;
      twoNewSum = totalNew - (totalOld - adjOut);
      const ans = twoNewSum / 2;
      const changeWord = newAvg > avg ? "naik" : "turun";
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-kelompok-masuk-keluar",
        topicLabel: "Umur · Rata-rata Masuk & Keluar",
        prompt: `Rata-rata umur ${n} anggota tim adalah ${avg} tahun. Seorang anggota berumur ${adjOut} tahun keluar dan digantikan oleh 2 anggota baru sehingga rata-rata tim (kini ${n + 1} orang) ${changeWord} menjadi ${newAvg} tahun. Berapakah rata-rata umur 2 anggota baru tersebut?`,
        options,
        correctKey,
        explanation: `Total awal = ${n} × ${avg} = ${totalOld}. Total akhir = ${n + 1} × ${newAvg} = ${totalNew}. Jumlah umur 2 anggota baru = ${totalNew} − (${totalOld} − ${adjOut}) = ${twoNewSum} → rata-rata = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-hots-rasio-tiga-dua-waktu",
    generate: () => {
      const [n1, n2, n3] = distinctNames(3);
      const [r1, r2, r3] = pick([[2, 3, 5], [1, 2, 4], [2, 3, 4], [1, 3, 5], [2, 4, 5]]);
      const mult = randInt(3, 6);
      const tFut = randInt(3, 7);
      const sumNow = (r1 + r2 + r3) * mult;
      const sumFut = sumNow + 3 * tFut;
      const askPast = randInt(2, Math.min(4, r1 * mult - 1));
      const aFut = r2 * mult;
      const ans = aFut - askPast;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-rasio-tiga-dua-waktu",
        topicLabel: "Umur · Rasio 3 Orang Lintas Waktu",
        prompt: `Perbandingan umur ${n1} : ${n2} : ${n3} saat ini adalah ${r1} : ${r2} : ${r3}. Jika ${tFut} tahun yang akan datang jumlah umur ketiganya menjadi ${sumFut} tahun, berapakah umur ${n2} ${askPast} tahun yang lalu?`,
        options,
        correctKey,
        explanation: `Jumlah umur sekarang = ${sumFut} − 3(${tFut}) = ${sumNow} tahun. Total rasio = ${r1 + r2 + r3} → 1 bagian = ${mult} tahun. Umur ${n2} sekarang = ${aFut} tahun, sehingga ${askPast} tahun lalu = ${ans} tahun.`,
      };
    },
  },
  {
    id: "umr-hots-tiga-orang-dua-periode",
    generate: () => {
      const [n1, n2, n3] = distinctNames(3);
      const [p, q] = pick([[2, 4], [3, 5], [2, 6], [4, 6], [3, 7]]);
      const mult = randInt(3, 5);
      const kPast = randInt(3, 6);
      const aPast = p * mult;
      const bPast = q * mult;
      const aNow = aPast + kPast;
      const bNow = bPast + kPast;
      const sumNowAB = aNow + bNow;
      const avgNowAB = sumNowAB / 2; // selalu bulat karena p+q genap
      const d = randInt(3, 8);
      const isOlder = Math.random() < 0.6;
      const cNow = isOlder ? avgNowAB + d : avgNowAB - d;
      const mFut = randInt(3, 7);
      const ans = cNow + mFut;
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-6, -4, -2, 2, 4, 6], (x) => `${x} tahun`
      );
      return {
        templateId: "umr-hots-tiga-orang-dua-periode",
        topicLabel: "Umur · Rata-rata & Rasio 3 Orang",
        prompt: `${kPast} tahun lalu perbandingan umur ${n1} dan ${n2} adalah ${p} : ${q}, dan jumlah umur mereka sekarang adalah ${sumNowAB} tahun. Jika umur ${n3} sekarang ${d} tahun lebih ${isOlder ? "tua" : "muda"} dari rata-rata umur ${n1} dan ${n2} sekarang, berapakah umur ${n3} ${mFut} tahun yang akan datang?`,
        options,
        correctKey,
        explanation: `Jumlah umur ${n1}+${n2} ${kPast} tahun lalu = ${sumNowAB} − ${2 * kPast} = ${aPast + bPast}. Rata-rata umur ${n1} & ${n2} sekarang = ${sumNowAB} ÷ 2 = ${avgNowAB} tahun. Umur ${n3} sekarang = ${avgNowAB} ${isOlder ? "+" : "−"} ${d} = ${cNow} tahun → ${mFut} tahun lagi = ${ans} tahun.`,
      };
    },
  },
];

export function generateUmurQuestion(
  difficulty: "standard" | "hots",
  recentIds: string[] = []
): ProceduralQuestionBase {
  const pool = difficulty === "standard" ? STANDARD_TEMPLATES : HOTS_TEMPLATES;
  const tpl = pickTemplate(pool, recentIds);
  return tpl.generate();
}

export const UMUR_TEMPLATE_META: { id: string; difficulty: "standard" | "hots" }[] = [
  ...STANDARD_TEMPLATES.map((t) => ({ id: t.id, difficulty: "standard" as const })),
  ...HOTS_TEMPLATES.map((t) => ({ id: t.id, difficulty: "hots" as const })),
];

export function generateUmurByTemplateId(templateId: string): ProceduralQuestionBase | null {
  const tpl = [...STANDARD_TEMPLATES, ...HOTS_TEMPLATES].find((t) => t.id === templateId);
  return tpl ? tpl.generate() : null;
}
