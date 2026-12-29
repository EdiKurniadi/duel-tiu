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
