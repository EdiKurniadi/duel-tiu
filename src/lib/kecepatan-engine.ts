import {
  buildCleanNumericOptions,
  formatClock,
  formatIdNumber,
  pick,
  pickTemplate,
  randInt,
  type ProceduralQuestionBase,
} from "./seeded-rng";

const NAMES = [
  "Andi", "Budi", "Citra", "Dina", "Eko", "Fani", "Gilang", "Hani",
  "Indra", "Joko", "Laras", "Raka", "Nadia", "Rizky", "Sinta", "Taufik",
];

const CITIES: [string, string][] = [
  ["Kota A", "Kota B"],
  ["Jakarta", "Bandung"],
  ["Semarang", "Yogyakarta"],
  ["Surabaya", "Malang"],
  ["Medan", "Binjai"],
  ["Makassar", "Maros"],
  ["Solo", "Magelang"],
  ["Palembang", "Prabumulih"],
];

interface KecepatanTemplate {
  id: string;
  generate: () => ProceduralQuestionBase;
}

function twoNames(): [string, string] {
  const a = pick(NAMES);
  const b = pick(NAMES.filter((n) => n !== a));
  return [a, b];
}

function durationText(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} menit`;
  if (m === 0) return `${h} jam`;
  return `${h} jam ${m} menit`;
}

// =========================================================================
// 7 TEMPLATE STANDARD (40 detik)
// =========================================================================

const STANDARD_TEMPLATES: KecepatanTemplate[] = [
  {
    id: "kjw-std-jarak",
    generate: () => {
      const [a] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v, mins] = pick([
        [40, 45], [40, 90], [40, 135], [48, 75], [50, 90], [50, 150],
        [60, 45], [60, 75], [60, 90], [60, 150], [64, 75], [72, 75],
        [72, 125], [80, 45], [80, 90], [80, 135], [90, 80], [90, 100],
      ]);
      const dist = (v * mins) / 60;
      const { options, correctKey } = buildCleanNumericOptions(
        dist, [-30, -20, -15, -10, 10, 15, 20, 30], (n) => `${formatIdNumber(n)} km`
      );
      return {
        templateId: "kjw-std-jarak",
        topicLabel: "Kecepatan, Jarak & Waktu",
        prompt: `${a} berkendara dari ${c1} ke ${c2} dengan kecepatan rata-rata ${v} km/jam selama ${durationText(mins)}. Berapa jarak kedua kota tersebut?`,
        options,
        correctKey,
        explanation: `Jarak = Kecepatan × Waktu = ${v} × (${mins}/60) = ${dist} km.`,
      };
    },
  },
  {
    id: "kjw-std-jam-tiba",
    generate: () => {
      const [a] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v, durMin] = pick([
        [40, 90], [40, 150], [50, 120], [50, 180], [60, 75], [60, 90],
        [60, 150], [60, 210], [72, 125], [75, 120], [80, 90], [80, 135],
      ]);
      const dist = (v * durMin) / 60;
      const startTotal = pick([6, 7, 8, 9, 10]) * 60 + pick([0, 15, 30, 45]);
      const arrive = startTotal + durMin;
      const { options, correctKey } = buildCleanNumericOptions(
        arrive, [-45, -30, -15, 15, 30, 45, 60], (n) => `Pukul ${formatClock(n)}`
      );
      return {
        templateId: "kjw-std-jam-tiba",
        topicLabel: "Kecepatan, Jarak & Waktu",
        prompt: `${a} berangkat dari ${c1} pukul ${formatClock(startTotal)} menuju ${c2} yang berjarak ${dist} km dengan kecepatan ${v} km/jam. Pukul berapa ${a} tiba?`,
        options,
        correctKey,
        explanation: `Waktu tempuh = ${dist} / ${v} jam = ${durMin} menit (${durationText(durMin)}). Pukul ${formatClock(startTotal)} + ${durationText(durMin)} = pukul ${formatClock(arrive)}.`,
      };
    },
  },
  {
    id: "kjw-std-kecepatan",
    generate: () => {
      const [c1, c2] = pick(CITIES);
      const [v, durMin] = pick([
        [36, 100], [40, 90], [45, 120], [48, 75], [50, 150], [60, 90],
        [60, 150], [64, 75], [72, 75], [75, 120], [80, 90], [90, 80],
      ]);
      const dist = (v * durMin) / 60;
      const { options, correctKey } = buildCleanNumericOptions(
        v, [-15, -12, -8, -5, 5, 8, 12, 15], (n) => `${n} km/jam`
      );
      return {
        templateId: "kjw-std-kecepatan",
        topicLabel: "Kecepatan, Jarak & Waktu",
        prompt: `Sebuah mobil menempuh jarak ${dist} km dari ${c1} ke ${c2} dalam waktu ${durationText(durMin)}. Berapakah kecepatan rata-rata mobil tersebut?`,
        options,
        correctKey,
        explanation: `Kecepatan = Jarak / Waktu = ${dist} / (${durMin}/60) = ${v} km/jam.`,
      };
    },
  },
  {
    id: "kjw-std-konversi-ms",
    generate: () => {
      const k = randInt(2, 8);
      const kmh = k * 18;
      const ms = k * 5;
      const { options, correctKey } = buildCleanNumericOptions(
        ms, [-10, -5, -4, 4, 5, 10, 15], (n) => `${n} m/detik`
      );
      return {
        templateId: "kjw-std-konversi-ms",
        topicLabel: "Kecepatan, Jarak & Waktu",
        prompt: `Kecepatan ${kmh} km/jam setara dengan berapa meter per detik (m/detik)?`,
        options,
        correctKey,
        explanation: `Kalikan dengan 5/18: ${kmh} × 5/18 = ${ms} m/detik.`,
      };
    },
  },
  {
    id: "kjw-std-konversi-kmh",
    generate: () => {
      const [a] = twoNames();
      const k = randInt(2, 7);
      const ms = k * 5;
      const kmh = k * 18;
      const { options, correctKey } = buildCleanNumericOptions(
        kmh, [-18, -12, -6, 6, 12, 18], (n) => `${n} km/jam`
      );
      return {
        templateId: "kjw-std-konversi-kmh",
        topicLabel: "Kecepatan, Jarak & Waktu",
        prompt: `${a} bergerak dengan kecepatan ${ms} m/detik. Berapakah kecepatannya dalam satuan km/jam?`,
        options,
        correctKey,
        explanation: `Kalikan dengan 18/5: ${ms} × 18/5 = ${kmh} km/jam.`,
      };
    },
  },
  {
    id: "kjw-std-waktu-menit",
    generate: () => {
      const [a] = twoNames();
      const [v, mins] = pick([
        [24, 15], [30, 20], [36, 25], [40, 18], [45, 20], [48, 25],
        [54, 20], [60, 12], [60, 24], [60, 35], [72, 15], [80, 27],
      ]);
      const dist = (v * mins) / 60;
      const { options, correctKey } = buildCleanNumericOptions(
        mins, [-10, -6, -5, -3, 3, 5, 6, 10], (n) => `${n} menit`
      );
      return {
        templateId: "kjw-std-waktu-menit",
        topicLabel: "Kecepatan, Jarak & Waktu",
        prompt: `${a} mengendarai motor sejauh ${dist} km dengan kecepatan ${v} km/jam. Berapa menit waktu tempuh yang dibutuhkan?`,
        options,
        correctKey,
        explanation: `Waktu = (${dist} / ${v}) × 60 menit = ${mins} menit.`,
      };
    },
  },
  {
    id: "kjw-std-kecepatan-target",
    generate: () => {
      const [a] = twoNames();
      const [v, durMin] = pick([
        [50, 90], [60, 75], [60, 120], [72, 75], [75, 120], [80, 90], [45, 120],
      ]);
      const dist = (v * durMin) / 60;
      const start = pick([7, 8, 9]) * 60 + pick([0, 30]);
      const target = start + durMin;
      const { options, correctKey } = buildCleanNumericOptions(
        v, [-15, -10, -5, 5, 10, 15], (n) => `${n} km/jam`
      );
      return {
        templateId: "kjw-std-kecepatan-target",
        topicLabel: "Kecepatan, Jarak & Waktu",
        prompt: `${a} berangkat pukul ${formatClock(start)} menuju kantor berjarak ${dist} km. Jika harus tiba tepat pukul ${formatClock(target)}, berapa kecepatan rata-rata minimalnya?`,
        options,
        correctKey,
        explanation: `Waktu tersedia = ${durationText(durMin)} (${durMin}/60 jam). Kecepatan = ${dist} / (${durMin}/60) = ${v} km/jam.`,
      };
    },
  },
  {
    id: "kjw-std-istirahat",
    generate: () => {
      const [n1] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v, driveMin] = pick([
        [50, 120], [60, 90], [60, 150], [72, 125], [80, 90], [80, 135],
      ]);
      const restMin = pick([15, 20, 30, 45]);
      const dist = (v * driveMin) / 60;
      const startTotal = pick([6, 7, 8, 9]) * 60 + pick([0, 15, 30]);
      const arriveTotal = startTotal + driveMin + restMin;
      const { options, correctKey } = buildCleanNumericOptions(
        arriveTotal, [-restMin, -30, -15, 15, 30, 45], (n) => `Pukul ${formatClock(n)}`
      );
      return {
        templateId: "kjw-std-istirahat",
        topicLabel: "Kecepatan · Jeda Istirahat",
        prompt: `${n1} berangkat pukul ${formatClock(startTotal)} dari ${c1} menuju ${c2} sejauh ${dist} km dengan kecepatan ${v} km/jam. Di tengah perjalanan, ia istirahat ${restMin} menit. Pukul berapa ia tiba di ${c2}?`,
        options,
        correctKey,
        explanation: `Waktu berkendara = ${dist} / ${v} jam = ${driveMin} menit. Total waktu = ${driveMin} + ${restMin} = ${driveMin + restMin} menit. Tiba pukul ${formatClock(startTotal)} + ${durationText(driveMin + restMin)} = pukul ${formatClock(arriveTotal)}.`,
      };
    },
  },
  {
    id: "kjw-std-selisih-waktu",
    generate: () => {
      const [n1, n2] = twoNames();
      const [c1, c2] = pick(CITIES);
      const c = pick([
        { dist: 120, v1: 40, v2: 60 }, // 180 - 120 = 60 mnt
        { dist: 120, v1: 60, v2: 80 }, // 120 - 90 = 30 mnt
        { dist: 150, v1: 50, v2: 75 }, // 180 - 120 = 60 mnt
        { dist: 180, v1: 45, v2: 60 }, // 240 - 180 = 60 mnt
        { dist: 90, v1: 45, v2: 60 },  // 120 - 90 = 30 mnt
        { dist: 100, v1: 40, v2: 50 }, // 150 - 120 = 30 mnt
        { dist: 140, v1: 40, v2: 70 }, // 210 - 120 = 90 mnt
        { dist: 120, v1: 48, v2: 60 }, // 150 - 120 = 30 mnt
      ]);
      const t1 = Math.round((c.dist / c.v1) * 60);
      const t2 = Math.round((c.dist / c.v2) * 60);
      const diff = t1 - t2;
      const { options, correctKey } = buildCleanNumericOptions(
        diff, [-20, -15, -10, 10, 15, 20, 30], (n) => `${n} menit`
      );
      return {
        templateId: "kjw-std-selisih-waktu",
        topicLabel: "Kecepatan · Selisih Waktu Tiba",
        prompt: `${n1} dan ${n2} menempuh jarak ${c.dist} km dari ${c1} ke ${c2} dengan keberangkatan bersamaan. Jika kecepatan ${n1} ${c.v1} km/jam dan kecepatan ${n2} ${c.v2} km/jam, berapa menit selisih waktu tiba keduanya?`,
        options,
        correctKey,
        explanation: `Waktu ${n1} = (${c.dist}/${c.v1}) × 60 = ${t1} menit. Waktu ${n2} = (${c.dist}/${c.v2}) × 60 = ${t2} menit. Selisih = ${t1} − ${t2} = ${diff} menit.`,
      };
    },
  },
  {
    id: "kjw-std-berangkat-mundur",
    generate: () => {
      const [n1] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v, durMin] = pick([
        [40, 75], [40, 90], [45, 80], [50, 90], [60, 75],
        [60, 90], [60, 105], [72, 75], [80, 90], [90, 60],
      ]);
      const dist = (v * durMin) / 60;
      const arriveTotal = pick([9, 10, 11, 12, 13, 14]) * 60 + pick([0, 15, 30, 45]);
      const departTotal = arriveTotal - durMin;
      const { options, correctKey } = buildCleanNumericOptions(
        departTotal, [-45, -30, -15, 15, 30, 45], (n) => `Pukul ${formatClock(n)}`
      );
      return {
        templateId: "kjw-std-berangkat-mundur",
        topicLabel: "Kecepatan · Jam Berangkat",
        prompt: `${n1} harus tiba di ${c2} tepat pukul ${formatClock(arriveTotal)}. Jika jarak dari ${c1} ke ${c2} adalah ${dist} km dan kecepatan rata-ratanya ${v} km/jam, paling lambat pukul berapa ${n1} harus berangkat?`,
        options,
        correctKey,
        explanation: `Waktu tempuh = ${dist} / ${v} jam = ${durMin} menit (${durationText(durMin)}). Jam berangkat = pukul ${formatClock(arriveTotal)} − ${durationText(durMin)} = pukul ${formatClock(departTotal)}.`,
      };
    },
  },
  {
    id: "kjw-std-putaran-lintasan",
    generate: () => {
      const [n1] = twoNames();
      const c = pick([
        { lapM: 400, laps: 5, speedMPerMin: 200 }, // 2000 / 200 = 10 mnt
        { lapM: 400, laps: 6, speedMPerMin: 160 }, // 2400 / 160 = 15 mnt
        { lapM: 400, laps: 9, speedMPerMin: 240 }, // 3600 / 240 = 15 mnt
        { lapM: 500, laps: 6, speedMPerMin: 250 }, // 3000 / 250 = 12 mnt
        { lapM: 500, laps: 8, speedMPerMin: 200 }, // 4000 / 200 = 20 mnt
        { lapM: 600, laps: 5, speedMPerMin: 150 }, // 3000 / 150 = 20 mnt
        { lapM: 300, laps: 10, speedMPerMin: 250 },// 3000 / 250 = 12 mnt
      ]);
      const totalM = c.lapM * c.laps;
      const mins = totalM / c.speedMPerMin;
      const { options, correctKey } = buildCleanNumericOptions(
        mins, [-5, -4, -2, 2, 4, 5, 6], (n) => `${n} menit`
      );
      return {
        templateId: "kjw-std-putaran-lintasan",
        topicLabel: "Kecepatan · Putaran Lintasan",
        prompt: `${n1} berlari mengelilingi lintasan berbentuk lingkaran sepanjang ${c.lapM} meter sebanyak ${c.laps} putaran dengan kecepatan konstan ${c.speedMPerMin} meter/menit. Berapa menit total waktu lari ${n1}?`,
        options,
        correctKey,
        explanation: `Total jarak = ${c.laps} × ${c.lapM} = ${totalM} m. Waktu = ${totalM} ÷ ${c.speedMPerMin} = ${mins} menit.`,
      };
    },
  },
  {
    id: "kec-std-jam-berangkat-tiba",
    generate: () => {
      const [n1] = twoNames();
      const c = pick([
        { v: 6, durMin: 30 },   // 3 km
        { v: 20, durMin: 15 },  // 5 km
        { v: 24, durMin: 45 },  // 18 km
        { v: 40, durMin: 45 },  // 30 km
        { v: 36, durMin: 30 },  // 18 km
        { v: 48, durMin: 15 },  // 12 km
        { v: 32, durMin: 45 },  // 24 km
        { v: 50, durMin: 90 },  // 75 km
        { v: 60, durMin: 45 },  // 45 km
        { v: 44, durMin: 30 },  // 22 km
      ]);
      const place = pick([
        ["rumah", "kantor"],
        ["pasar", "rumah"],
        ["rumah", "taman"],
        ["terminal", "stasiun"],
        ["kampus", "perpustakaan"],
      ]);
      const startTotal = pick([7, 8, 9, 10, 11]) * 60 + pick([0, 15, 30]);
      const arriveTotal = startTotal + c.durMin;
      const dist = (c.v * c.durMin) / 60;
      const { options, correctKey } = buildCleanNumericOptions(
        dist, [-4, -3, -2, -1, 1, 2, 3, 4], (n) => `${n} km`
      );
      return {
        templateId: "kec-std-jam-berangkat-tiba",
        topicLabel: "Kecepatan · Dari Jam Berangkat & Tiba",
        prompt: `${n1} berangkat dari ${place[0]} ke ${place[1]} pukul ${formatClock(startTotal)} dengan kecepatan rata-rata ${c.v} km/jam dan tiba pukul ${formatClock(arriveTotal)}. Berapakah jarak dari ${place[0]} ke ${place[1]}?`,
        options,
        correctKey,
        explanation: `Lama perjalanan = ${c.durMin} menit = ${c.durMin / 60} jam. Jarak = kecepatan × waktu = ${c.v} × ${c.durMin / 60} = ${dist} km.`,
      };
    },
  },
];

// =========================================================================
// 7 TEMPLATE HOTS (90 detik)
// =========================================================================

const HOTS_TEMPLATES: KecepatanTemplate[] = [
  {
    id: "kjw-hots-papasan-sama",
    generate: () => {
      const [n1, n2] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v1, v2] = pick([[40, 60], [45, 55], [50, 70], [40, 80], [35, 45], [55, 65]]);
      const durMin = pick([60, 90, 120, 150, 180]);
      const dist = ((v1 + v2) * durMin) / 60;
      const startTotal = pick([7, 8, 9]) * 60 + pick([0, 15, 30]);
      const meetTotal = startTotal + durMin;
      const { options, correctKey } = buildCleanNumericOptions(
        meetTotal, [-45, -30, -15, 15, 30, 45], (n) => `Pukul ${formatClock(n)}`
      );
      return {
        templateId: "kjw-hots-papasan-sama",
        topicLabel: "Kecepatan · Berpapasan",
        prompt: `Jarak ${c1} dan ${c2} adalah ${dist} km. Pukul ${formatClock(startTotal)}, ${n1} berangkat dari ${c1} (${v1} km/jam) dan ${n2} berangkat dari ${c2} (${v2} km/jam) saling mendekat. Pukul berapa keduanya berpapasan?`,
        options,
        correctKey,
        explanation: `t = ${dist} / (${v1} + ${v2}) = ${dist}/${v1 + v2} jam = ${durMin} menit. Pukul ${formatClock(startTotal)} + ${durationText(durMin)} = pukul ${formatClock(meetTotal)}.`,
      };
    },
  },
  {
    id: "kjw-hots-papasan-beda",
    generate: () => {
      const [n1, n2] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v1, v2] = pick([[40, 60], [50, 70], [40, 50], [60, 40], [45, 75]]);
      const leadMin = pick([30, 60]);
      const leadDist = (v1 * leadMin) / 60;
      const afterMin = pick([60, 90, 120]);
      const remDist = ((v1 + v2) * afterMin) / 60;
      const totalDist = leadDist + remDist;
      const start1 = pick([7, 8]) * 60;
      const start2 = start1 + leadMin;
      const meetTotal = start2 + afterMin;
      const { options, correctKey } = buildCleanNumericOptions(
        meetTotal, [-45, -30, -15, 15, 30, 45], (n) => `Pukul ${formatClock(n)}`
      );
      return {
        templateId: "kjw-hots-papasan-beda",
        topicLabel: "Kecepatan · Beda Waktu",
        prompt: `Jarak ${c1}–${c2} adalah ${totalDist} km. ${n1} berangkat dari ${c1} pukul ${formatClock(start1)} (${v1} km/jam). ${n2} berangkat dari ${c2} pukul ${formatClock(start2)} (${v2} km/jam). Pukul berapa mereka berpapasan?`,
        options,
        correctKey,
        explanation: `Saat ${n2} berangkat, ${n1} sudah menempuh ${leadDist} km. Sisa jarak = ${remDist} km. Waktu berpapasan = ${remDist} / (${v1} + ${v2}) jam = ${afterMin} menit setelah pukul ${formatClock(start2)} → pukul ${formatClock(meetTotal)}.`,
      };
    },
  },
  {
    id: "kjw-hots-susul",
    generate: () => {
      const [n1, n2] = twoNames();
      const [v1, v2] = pick([[40, 60], [45, 60], [50, 75], [40, 50], [60, 80], [48, 72]]);
      const leadMin = pick([30, 45, 60]);
      const leadDist = (v1 * leadMin) / 60;
      const catchMin = Math.round((leadDist / (v2 - v1)) * 60);
      const start1 = pick([7, 8, 9]) * 60;
      const start2 = start1 + leadMin;
      const catchTotal = start2 + catchMin;
      const { options, correctKey } = buildCleanNumericOptions(
        catchTotal, [-45, -30, -15, 15, 30, 45], (n) => `Pukul ${formatClock(n)}`
      );
      return {
        templateId: "kjw-hots-susul",
        topicLabel: "Kecepatan · Menyusul",
        prompt: `${n1} berangkat pukul ${formatClock(start1)} dengan kecepatan ${v1} km/jam. Pukul ${formatClock(start2)}, ${n2} menyusul melalui rute sama dengan kecepatan ${v2} km/jam. Pukul berapa ${n2} menyusul ${n1}?`,
        options,
        correctKey,
        explanation: `Selisih jarak awal = ${v1} × (${leadMin}/60) = ${leadDist} km. Waktu susul = ${leadDist} / (${v2} − ${v1}) jam = ${catchMin} menit setelah pukul ${formatClock(start2)} → pukul ${formatClock(catchTotal)}.`,
      };
    },
  },
  {
    id: "kjw-hots-harmonis",
    generate: () => {
      const [n1] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v1, v2, avg] = pick([
        [30, 60, 40], [40, 60, 48], [60, 90, 72],
        [40, 120, 60], [20, 60, 30], [50, 75, 60],
        [60, 100, 75], [36, 60, 45],
      ]);
      const arith = (v1 + v2) / 2;
      const deltas = [arith - avg, -6, -4, 4, 6, 8].filter((d) => d !== 0);
      const { options, correctKey } = buildCleanNumericOptions(
        avg, deltas, (n) => `${n} km/jam`
      );
      return {
        templateId: "kjw-hots-harmonis",
        topicLabel: "Kecepatan · Pulang-Pergi",
        prompt: `${n1} berkendara dari ${c1} ke ${c2} dengan kecepatan ${v1} km/jam, lalu pulang kembali melalui rute sama dengan kecepatan ${v2} km/jam. Berapa kecepatan rata-rata seluruh perjalanan?`,
        options,
        correctKey,
        explanation: `Gunakan rata-rata harmonis: v̄ = (2 × ${v1} × ${v2}) / (${v1} + ${v2}) = ${avg} km/jam (jebakan: rata-rata biasa ${arith} km/jam).`,
      };
    },
  },
  {
    id: "kjw-hots-dua-segmen-istirahat",
    generate: () => {
      const [n1] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v1, m1] = pick([[40, 90], [48, 75], [50, 90], [60, 60], [60, 75]]);
      const [v2, m2] = pick([[60, 90], [72, 50], [80, 45], [80, 90], [90, 60]]);
      const restMin = pick([15, 20, 30]);
      const d1 = (v1 * m1) / 60;
      const d2 = (v2 * m2) / 60;
      const startTotal = pick([6, 7, 8]) * 60 + pick([0, 15, 30]);
      const totalDur = m1 + restMin + m2;
      const arriveTotal = startTotal + totalDur;
      const { options, correctKey } = buildCleanNumericOptions(
        arriveTotal, [-restMin, -30, -15, 15, 30, 45], (n) => `Pukul ${formatClock(n)}`
      );
      return {
        templateId: "kjw-hots-dua-segmen-istirahat",
        topicLabel: "Kecepatan · Dua Segmen & Istirahat",
        prompt: `${n1} berangkat pukul ${formatClock(startTotal)} dari ${c1} ke ${c2}. Ia menempuh ${d1} km pertama (${v1} km/jam), beristirahat ${restMin} menit, lalu melanjutkan sisa ${d2} km (${v2} km/jam). Pukul berapa ${n1} tiba di ${c2}?`,
        options,
        correctKey,
        explanation: `Segmen 1 = ${d1}/${v1} jam = ${m1} menit. Istirahat = ${restMin} menit. Segmen 2 = ${d2}/${v2} jam = ${m2} menit. Total = ${totalDur} menit (${durationText(totalDur)}) → tiba pukul ${formatClock(arriveTotal)}.`,
      };
    },
  },
  {
    id: "kjw-hots-papasan-istirahat",
    generate: () => {
      const [n1, n2] = twoNames();
      const [c1, c2] = pick(CITIES);
      const [v1, v2] = pick([[40, 60], [60, 40], [50, 70], [60, 60], [45, 75]]);
      const restMin = pick([30, 60]);
      const meetMin = pick([120, 150, 180].filter((m) => m > restMin));
      const d1 = (v1 * (meetMin - restMin)) / 60;
      const d2 = (v2 * meetMin) / 60;
      const totalDist = d1 + d2;
      const startTotal = pick([7, 8, 9]) * 60;
      const meetTotal = startTotal + meetMin;
      const { options, correctKey } = buildCleanNumericOptions(
        meetTotal, [-restMin, -30, -15, 15, 30, 45], (n) => `Pukul ${formatClock(n)}`
      );
      return {
        templateId: "kjw-hots-papasan-istirahat",
        topicLabel: "Kecepatan · Berpapasan & Istirahat",
        prompt: `Jarak ${c1}–${c2} adalah ${totalDist} km. Pukul ${formatClock(startTotal)}, ${n1} berangkat dari ${c1} (${v1} km/jam) dan ${n2} dari ${c2} (${v2} km/jam). Di tengah jalan, ${n1} sempat istirahat ${restMin} menit sedangkan ${n2} melaju terus. Pukul berapa mereka berpapasan?`,
        options,
        correctKey,
        explanation: `Selama ${restMin} menit ${n1} berhenti, ${n2} melaju sejauh ${(v2 * restMin) / 60} km. Sisa jarak = ${totalDist - (v2 * restMin) / 60} km dibagi kecepatan gabung (${v1 + v2} km/jam) = ${meetMin - restMin} menit. Total waktu = ${meetMin} menit → pukul ${formatClock(meetTotal)}.`,
      };
    },
  },
  {
    id: "kjw-hots-kereta-jembatan",
    generate: () => {
      const k = pick([2, 3, 4, 5]); // kelipatan 18 km/jam -> k*5 m/s
      const vKmh = k * 18;
      const vMs = k * 5;
      const minSec = Math.max(12, Math.ceil(220 / vMs));
      const sec = randInt(minSec, Math.max(minSec + 18, 38));
      const totalLen = vMs * sec;
      const validTrains = [100, 120, 150, 180, 200].filter((l) => l <= totalLen - 80);
      const trainLen = validTrains.length > 0 ? pick(validTrains) : Math.round(totalLen * 0.4);
      const bridgeLen = totalLen - trainLen;
      const { options, correctKey } = buildCleanNumericOptions(
        sec, [-8, -6, -4, 4, 6, 8], (n) => `${n} detik`
      );
      return {
        templateId: "kjw-hots-kereta-jembatan",
        topicLabel: "Kecepatan · Kereta & Jembatan",
        prompt: `Sebuah kereta sepanjang ${trainLen} m melaju dengan kecepatan ${vKmh} km/jam. Berapa detik waktu yang dibutuhkan agar seluruh badan kereta melewati jembatan sepanjang ${bridgeLen} m?`,
        options,
        correctKey,
        explanation: `Ubah kecepatan: ${vKmh} × 5/18 = ${vMs} m/detik. Total jarak = ${trainLen} + ${bridgeLen} = ${totalLen} m. Waktu = ${totalLen} / ${vMs} = ${sec} detik.`,
      };
    },
  },
  {
    id: "kjw-hots-rasio-kecepatan",
    generate: () => {
      const [n1] = twoNames();
      const [v1, v2, t1] = pick([
        [40, 60, 90], [40, 50, 100], [50, 75, 90], [60, 80, 120],
        [45, 60, 80], [60, 90, 60], [30, 45, 90],
      ]);
      const t2 = (v1 * t1) / v2;
      const saved = t1 - t2;
      const { options, correctKey } = buildCleanNumericOptions(
        saved, [-15, -10, -5, 5, 10, 15], (n) => `${n} menit`
      );
      return {
        templateId: "kjw-hots-rasio-kecepatan",
        topicLabel: "Kecepatan · Penghematan Waktu",
        prompt: `Dengan kecepatan ${v1} km/jam, ${n1} menempuh rute kerjanya selama ${t1} menit. Jika kecepatan ditingkatkan menjadi ${v2} km/jam, berapa menit waktu yang berhasil dihemat?`,
        options,
        correctKey,
        explanation: `Berbalik nilai: t2 = (${v1}/${v2}) × ${t1} = ${t2} menit. Waktu yang dihemat = ${t1} − ${t2} = ${saved} menit.`,
      };
    },
  },
  {
    id: "kjw-hots-perahu-arus",
    generate: () => {
      const c = pick([
        { v: 15, cur: 5, dist: 40 }, // down=20 (2j), up=10 (4j), sum=6j
        { v: 18, cur: 6, dist: 48 }, // down=24 (2j), up=12 (4j), sum=6j
        { v: 12, cur: 4, dist: 32 }, // down=16 (2j), up=8  (4j), sum=6j
        { v: 20, cur: 4, dist: 48 }, // down=24 (2j), up=16 (3j), sum=5j
        { v: 15, cur: 3, dist: 36 }, // down=18 (2j), up=12 (3j), sum=5j
        { v: 16, cur: 4, dist: 60 }, // down=20 (3j), up=12 (5j), sum=8j
        { v: 14, cur: 2, dist: 48 }, // down=16 (3j), up=12 (4j), sum=7j
      ]);
      const tDown = c.dist / (c.v + c.cur);
      const tUp = c.dist / (c.v - c.cur);
      const total = tDown + tUp;
      const { options, correctKey } = buildCleanNumericOptions(
        total, [-3, -2, -1, 1, 2, 3], (n) => `${n} jam`
      );
      return {
        templateId: "kjw-hots-perahu-arus",
        topicLabel: "Kecepatan · Perahu & Arus Sungai",
        prompt: `Sebuah perahu melaju dengan kecepatan ${c.v} km/jam di air tenang pada sungai berarus ${c.cur} km/jam. Jika perahu berlayar pulang-pergi menempuh jarak ${c.dist} km searah arus lalu kembali melawan arus, berapa jam total waktu pelayaran?`,
        options,
        correctKey,
        explanation: `Searah arus: ${c.v} + ${c.cur} = ${c.v + c.cur} km/jam → ${tDown} jam. Melawan arus: ${c.v} − ${c.cur} = ${c.v - c.cur} km/jam → ${tUp} jam. Total = ${tDown} + ${tUp} = ${total} jam.`,
      };
    },
  },
  {
    id: "kjw-hots-lintasan-melingkar",
    generate: () => {
      const [n1, n2] = twoNames();
      const opposite = Math.random() < 0.5;
      if (opposite) {
        const c = pick([
          { L: 400, v1: 6, v2: 4 },  // 40 dtk
          { L: 600, v1: 7, v2: 5 },  // 50 dtk
          { L: 600, v1: 8, v2: 4 },  // 50 dtk
          { L: 800, v1: 6, v2: 4 },  // 80 dtk
          { L: 1200, v1: 9, v2: 6 }, // 80 dtk
          { L: 900, v1: 5, v2: 4 },  // 100 dtk
        ]);
        const sec = c.L / (c.v1 + c.v2);
        const { options, correctKey } = buildCleanNumericOptions(
          sec, [-20, -15, -10, 10, 15, 20], (n) => `${n} detik`
        );
        return {
          templateId: "kjw-hots-lintasan-melingkar",
          topicLabel: "Kecepatan · Lintasan Melingkar",
          prompt: `${n1} dan ${n2} mulai berlari bersamaan dari titik yang sama pada lintasan melingkar sepanjang ${c.L} m dengan arah berlawanan. Jika kecepatan mereka masing-masing ${c.v1} m/detik dan ${c.v2} m/detik, setelah berapa detik keduanya pertama kali berpapasan?`,
          options,
          correctKey,
          explanation: `Berlawanan arah → kecepatan relatif = ${c.v1} + ${c.v2} = ${c.v1 + c.v2} m/detik. Waktu berpapasan = ${c.L} ÷ ${c.v1 + c.v2} = ${sec} detik.`,
        };
      }
      const c = pick([
        { L: 400, v1: 8, v2: 6 },  // 200 dtk
        { L: 400, v1: 9, v2: 5 },  // 100 dtk
        { L: 600, v1: 9, v2: 6 },  // 200 dtk
        { L: 600, v1: 10, v2: 5 }, // 120 dtk
        { L: 800, v1: 10, v2: 6 }, // 200 dtk
        { L: 1200, v1: 11, v2: 7 },// 300 dtk
      ]);
      const sec = c.L / (c.v1 - c.v2);
      const { options, correctKey } = buildCleanNumericOptions(
        sec, [-40, -30, -20, 20, 30, 40], (n) => `${n} detik`
      );
      return {
        templateId: "kjw-hots-lintasan-melingkar",
        topicLabel: "Kecepatan · Lintasan Melingkar",
        prompt: `${n1} (${c.v1} m/detik) dan ${n2} (${c.v2} m/detik) mulai berlari bersamaan dan searah dari titik start lintasan melingkar sepanjang ${c.L} m. Setelah berapa detik ${n1} menyusul (mendahului 1 putaran penuh) ${n2}?`,
        options,
        correctKey,
        explanation: `Searah → kecepatan relatif = ${c.v1} − ${c.v2} = ${c.v1 - c.v2} m/detik. Waktu mendahului 1 putaran = ${c.L} ÷ ${c.v1 - c.v2} = ${sec} detik.`,
      };
    },
  },
  {
    id: "kjw-hots-kereta-berpapasan",
    generate: () => {
      const c = pick([
        { l1: 140, l2: 160, k1: 2, k2: 3 }, // v1=10, v2=15 -> 300/25 = 12 dtk
        { l1: 150, l2: 200, k1: 3, k2: 4 }, // v1=15, v2=20 -> 350/35 = 10 dtk
        { l1: 180, l2: 180, k1: 2, k2: 4 }, // v1=10, v2=20 -> 360/30 = 12 dtk
        { l1: 200, l2: 250, k1: 3, k2: 3 }, // v1=15, v2=15 -> 450/30 = 15 dtk
        { l1: 120, l2: 160, k1: 2, k2: 2 }, // v1=10, v2=10 -> 280/20 = 14 dtk
        { l1: 160, l2: 240, k1: 2, k2: 3 }, // v1=10, v2=15 -> 400/25 = 16 dtk
      ]);
      const v1Kmh = c.k1 * 18;
      const v2Kmh = c.k2 * 18;
      const v1Ms = c.k1 * 5;
      const v2Ms = c.k2 * 5;
      const totalL = c.l1 + c.l2;
      const sec = totalL / (v1Ms + v2Ms);
      const { options, correctKey } = buildCleanNumericOptions(
        sec, [-4, -3, -2, 2, 3, 4, 6], (n) => `${n} detik`
      );
      return {
        templateId: "kjw-hots-kereta-berpapasan",
        topicLabel: "Kecepatan · Dua Kereta Berpapasan",
        prompt: `Kereta A (${c.l1} m) melaju ${v1Kmh} km/jam dan kereta B (${c.l2} m) melaju ${v2Kmh} km/jam dari arah berlawanan pada rel sejajar. Berapa detik waktu yang diperlukan sejak kedua ujung depan bertemu hingga seluruh badan kedua kereta saling melewati?`,
        options,
        correctKey,
        explanation: `Ubah ke m/detik: ${v1Kmh} → ${v1Ms} m/d dan ${v2Kmh} → ${v2Ms} m/d (jumlah ${v1Ms + v2Ms} m/d). Total panjang = ${c.l1} + ${c.l2} = ${totalL} m. Waktu = ${totalL} ÷ ${v1Ms + v2Ms} = ${sec} detik.`,
      };
    },
  },
  {
    id: "kec-hots-jalan-kaki-vs-sepeda",
    generate: () => {
      const c = pick([
        { tWalk: 60, k: 6, vBike: 18 }, // tBike = 10 mnt = 1/6 jam => dist = 3 km, vWalk = 3 km/jam
        { tWalk: 50, k: 5, vBike: 24 }, // tBike = 10 mnt = 1/6 jam => dist = 4 km, vWalk = 4.8 (skip ask walk)
        { tWalk: 60, k: 4, vBike: 16 }, // tBike = 15 mnt = 1/4 jam => dist = 4 km, vWalk = 4 km/jam
        { tWalk: 90, k: 3, vBike: 18 }, // tBike = 30 mnt = 1/2 jam => dist = 9 km, vWalk = 6 km/jam
        { tWalk: 80, k: 4, vBike: 15 }, // tBike = 20 mnt = 1/3 jam => dist = 5 km
        { tWalk: 75, k: 5, vBike: 20 }, // tBike = 15 mnt = 1/4 jam => dist = 5 km, vWalk = 4 km/jam
        { tWalk: 90, k: 6, vBike: 24 }, // tBike = 15 mnt = 1/4 jam => dist = 6 km, vWalk = 4 km/jam
      ]);
      const tBike = c.tWalk / c.k;
      const dist = (c.vBike * tBike) / 60;
      const vWalkInt = (dist * 60) / c.tWalk;
      const canAskWalk = Number.isInteger(vWalkInt);
      const askDist = !canAskWalk || Math.random() < 0.6;
      const ans = askDist ? dist : vWalkInt;
      const unit = askDist ? "km" : "km/jam";
      const { options, correctKey } = buildCleanNumericOptions(
        ans, [-3, -2, -1, 1, 2, 3, 4], (n) => `${n} ${unit}`
      );
      return {
        templateId: "kec-hots-jalan-kaki-vs-sepeda",
        topicLabel: "Kecepatan · Jalan Kaki vs Sepeda",
        prompt: askDist
          ? `Jarak antara rumah dan taman dapat ditempuh dalam waktu ${c.tWalk} menit dengan berjalan kaki, dan ${c.k} kali lebih cepat jika naik sepeda. Jika kecepatan bersepeda adalah ${c.vBike} km/jam, berapakah jarak rumah ke taman?`
          : `Jarak antara rumah dan taman dapat ditempuh dalam waktu ${c.tWalk} menit dengan berjalan kaki, dan ${c.k} kali lebih cepat jika naik sepeda. Jika kecepatan bersepeda adalah ${c.vBike} km/jam, berapakah kecepatan berjalan kaki?`,
        options,
        correctKey,
        explanation: askDist
          ? `Waktu naik sepeda = ${c.tWalk} ÷ ${c.k} = ${tBike} menit = 1/${60 / tBike} jam. Jarak = ${c.vBike} × 1/${60 / tBike} = ${dist} km.`
          : `Karena sepeda ${c.k} kali lebih cepat, kecepatan jalan kaki = ${c.vBike} ÷ ${c.k} = ${vWalkInt} km/jam.`,
      };
    },
  },
];

export function generateKecepatanQuestion(
  difficulty: "standard" | "hots",
  recentIds: string[] = []
): ProceduralQuestionBase {
  const pool = difficulty === "standard" ? STANDARD_TEMPLATES : HOTS_TEMPLATES;
  const tpl = pickTemplate(pool, recentIds);
  return tpl.generate();
}

export const KECEPATAN_TEMPLATE_META: { id: string; difficulty: "standard" | "hots" }[] = [
  ...STANDARD_TEMPLATES.map((t) => ({ id: t.id, difficulty: "standard" as const })),
  ...HOTS_TEMPLATES.map((t) => ({ id: t.id, difficulty: "hots" as const })),
];

export function generateKecepatanByTemplateId(templateId: string): ProceduralQuestionBase | null {
  const tpl = [...STANDARD_TEMPLATES, ...HOTS_TEMPLATES].find((t) => t.id === templateId);
  return tpl ? tpl.generate() : null;
}
