import {
  buildFourOptions,
  formatRupiah,
  pick,
  pickTemplate,
  randInt,
  shuffle,
  type ProceduralQuestionBase,
} from "./seeded-rng";

const S1 = "Pernyataan (1) SAJA cukup, tetapi (2) SAJA tidak cukup.";
const S2 = "Pernyataan (2) SAJA cukup, tetapi (1) SAJA tidak cukup.";
const BOTH = "DUA pernyataan BERSAMA-SAMA cukup, tetapi SATU pernyataan SAJA tidak cukup.";
const EITHER = "Pernyataan (1) SAJA cukup ATAU pernyataan (2) SAJA cukup.";
const NEITHER = "Pernyataan (1) dan (2) TIDAK cukup untuk menjawab pertanyaan.";

type DsKey = "S1" | "S2" | "BOTH" | "EITHER" | "NEITHER";

const DS_TEXT: Record<DsKey, string> = { S1, S2, BOTH, EITHER, NEITHER };

function buildDsOptions(correctKey: DsKey) {
  const correct = DS_TEXT[correctKey];
  const others = (Object.keys(DS_TEXT) as DsKey[])
    .filter((k) => k !== correctKey)
    .map((k) => DS_TEXT[k]);
  return buildFourOptions(correct, shuffle(others).slice(0, 3));
}

interface KdTemplate {
  id: string;
  label: string;
  generate: () => ProceduralQuestionBase;
}

// =========================================================================
// 6 TEMPLATE STANDARD (45 detik) — FORMAT KECUKUPAN DATA
// =========================================================================

const STANDARD_TEMPLATES: KdTemplate[] = [
  {
    id: "kd-std-umur",
    label: "Kecukupan Data: Masalah Umur",
    generate: () => {
      const [n1, n2] = pick([["Andi", "Budi"], ["Rina", "Sinta"], ["Deni", "Eko"], ["Tania", "Wulan"]]);
      const diff = randInt(4, 10);
      const b = randInt(16, 26);
      const a = b + diff;
      const mode = pick(["BOTH", "S2", "NEITHER"] as const);

      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-std-umur",
          topicLabel: "Kecukupan Data · Umur",
          prompt: `Berapakah umur ${n1} sekarang?\n(1) Umur ${n1} ${diff} tahun lebih tua daripada ${n2}.\n(2) Jumlah umur ${n1} dan ${n2} adalah ${a + b} tahun.`,
          options,
          correctKey,
          explanation: `Pernyataan (1) saja hanya memberi selisih; (2) saja hanya memberi jumlah. Bersama-sama membentuk sistem 2 persamaan sehingga umur ${n1} = ${a} tahun.`,
        };
      }
      if (mode === "S2") {
        const { options, correctKey } = buildDsOptions("S2");
        return {
          templateId: "kd-std-umur",
          topicLabel: "Kecukupan Data · Umur",
          prompt: `Berapakah umur ${n1} sekarang?\n(1) Umur ${n1} lebih tua daripada ${n2}.\n(2) Tiga tahun yang lalu umur ${n1} adalah ${a - 3} tahun.`,
          options,
          correctKey,
          explanation: `Pernyataan (1) tidak memberi angka pasti. Pernyataan (2) langsung menentukan umur ${n1} sekarang = ${a - 3} + 3 = ${a} tahun.`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-std-umur",
        topicLabel: "Kecukupan Data · Umur",
        prompt: `Berapakah umur ${n1} sekarang?\n(1) Umur ${n1} ${diff} tahun lebih tua daripada ${n2}.\n(2) Umur ${n2} ${diff} tahun lebih muda daripada ${n1}.`,
        options,
        correctKey,
        explanation: `Kedua pernyataan memuat informasi yang persis sama (selisih umur = ${diff}), sehingga umur pasti ${n1} tidak dapat ditentukan.`,
      };
    },
  },
  {
    id: "kd-std-kecepatan",
    label: "Kecukupan Data: Kecepatan, Jarak & Waktu",
    generate: () => {
      const dist = pick([60, 90, 120, 150]);
      const v = pick([40, 50, 60]);
      const mode = pick(["BOTH", "S1", "NEITHER"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-std-kecepatan",
          topicLabel: "Kecukupan Data · Kecepatan",
          prompt: `Berapa jam waktu tempuh mobil dari Kota A ke Kota B?\n(1) Jarak Kota A ke Kota B adalah ${dist} km.\n(2) Kecepatan rata-rata mobil adalah ${v} km/jam.`,
          options,
          correctKey,
          explanation: `Untuk menghitung waktu ($t = s/v$), baik jarak (1) maupun kecepatan (2) harus diketahui bersama-sama.`,
        };
      }
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-std-kecepatan",
          topicLabel: "Kecukupan Data · Kecepatan",
          prompt: `Berapa jam waktu tempuh mobil dari Kota A ke Kota B?\n(1) Mobil berangkat pukul 08.00 dan tiba pukul 10.30 tanpa berhenti.\n(2) Jarak Kota A ke Kota B adalah ${dist} km.`,
          options,
          correctKey,
          explanation: `Pernyataan (1) saja langsung memberi durasi 2,5 jam. Pernyataan (2) tanpa kecepatan belum cukup.`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-std-kecepatan",
        topicLabel: "Kecukupan Data · Kecepatan",
        prompt: `Berapa jam waktu tempuh mobil dari Kota A ke Kota B?\n(1) Jarak Kota A ke Kota B adalah ${dist} km.\n(2) Mobil sempat berhenti istirahat 30 menit di tengah jalan.`,
        options,
        correctKey,
        explanation: `Tanpa informasi kecepatan maupun jam berangkat/tiba, waktu tempuh total tidak dapat dihitung.`,
      };
    },
  },
  {
    id: "kd-std-aritmatika",
    label: "Kecukupan Data: Untung & Harga Jual",
    generate: () => {
      const modal = pick([80000, 100000, 120000, 150000]);
      const pct = pick([10, 20, 25]);
      const untung = (modal * pct) / 100;
      const mode = pick(["BOTH", "S1"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-std-aritmatika",
          topicLabel: "Kecukupan Data · Aritmatika",
          prompt: `Berapa rupiah keuntungan bersih pedagang dari penjualan 1 unit barang?\n(1) Harga beli barang tersebut ${formatRupiah(modal)}.\n(2) Persentase keuntungan yang diperoleh adalah ${pct}%.`,
          options,
          correctKey,
          explanation: `Masing-masing pernyataan saja belum cukup. Bersama-sama: untung = ${pct}% × ${formatRupiah(modal)} = ${formatRupiah(untung)}.`,
        };
      }
      const { options, correctKey } = buildDsOptions("S1");
      return {
        templateId: "kd-std-aritmatika",
        topicLabel: "Kecukupan Data · Aritmatika",
        prompt: `Berapa rupiah keuntungan bersih pedagang dari penjualan 1 unit barang?\n(1) Harga beli ${formatRupiah(modal)} dan harga jual ${formatRupiah(modal + untung)}.\n(2) Persentase keuntungan barang tersebut ${pct}%.`,
        options,
        correctKey,
        explanation: `Pernyataan (1) saja langsung memberi untung = ${formatRupiah(untung)}. Pernyataan (2) tanpa nominal modal tidak cukup.`,
      };
    },
  },
  {
    id: "kd-std-geometri",
    label: "Kecukupan Data: Luas Persegi Panjang",
    generate: () => {
      const p = randInt(8, 14);
      const l = randInt(4, 7);
      const mode = pick(["BOTH", "NEITHER", "S2"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-std-geometri",
          topicLabel: "Kecukupan Data · Geometri",
          prompt: `Berapakah luas persegi panjang ABCD?\n(1) Keliling persegi panjang tersebut adalah ${2 * (p + l)} cm.\n(2) Panjangnya ${p - l} cm lebih panjang daripada lebarnya.`,
          options,
          correctKey,
          explanation: `Dari (1) didapat $p + l = ${p + l}$ dan dari (2) didapat $p - l = ${p - l}$. Bersama-sama menentukan $p = ${p}, l = ${l}$, sehingga luas = ${p * l} cm².`,
        };
      }
      if (mode === "S2") {
        const { options, correctKey } = buildDsOptions("S2");
        return {
          templateId: "kd-std-geometri",
          topicLabel: "Kecukupan Data · Geometri",
          prompt: `Berapakah luas persegi panjang ABCD?\n(1) Panjang salah satu sisinya adalah ${p} cm.\n(2) Bangun tersebut adalah persegi dengan sisi ${l} cm.`,
          options,
          correctKey,
          explanation: `Pernyataan (1) tidak menyebut lebar. Pernyataan (2) langsung menentukan luas = $${l}^2 = ${l * l}$ cm².`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-std-geometri",
        topicLabel: "Kecukupan Data · Geometri",
        prompt: `Berapakah luas persegi panjang ABCD?\n(1) Keliling persegi panjang tersebut adalah ${2 * (p + l)} cm.\n(2) Jumlah panjang dan lebarnya adalah ${p + l} cm.`,
        options,
        correctKey,
        explanation: `Kedua pernyataan ekuivalen ($p + l = ${p + l}$), sehingga nilai $p$ dan $l$ tetap tidak tunggal dan luas belum bisa dipastikan.`,
      };
    },
  },
  {
    id: "kd-std-aljabar",
    label: "Kecukupan Data: Persamaan Linear",
    generate: () => {
      const x = randInt(2, 8);
      const y = randInt(2, 8);
      const sum = x + y;
      const mode = pick(["BOTH", "NEITHER", "S1"] as const);
      if (mode === "NEITHER") {
        const { options, correctKey } = buildDsOptions("NEITHER");
        return {
          templateId: "kd-std-aljabar",
          topicLabel: "Kecukupan Data · Aljabar",
          prompt: `Berapakah nilai $x$?\n(1) $x + y = ${sum}$\n(2) $2x + 2y = ${2 * sum}$`,
          options,
          correctKey,
          explanation: `Persamaan (2) hanyalah kelipatan 2 dari persamaan (1), sehingga sistem bersifat dependen dan nilai $x$ tidak tunggal.`,
        };
      }
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-std-aljabar",
          topicLabel: "Kecukupan Data · Aljabar",
          prompt: `Berapakah nilai $x$?\n(1) $3x - 4 = ${3 * x - 4}$\n(2) $x + y = ${sum}$`,
          options,
          correctKey,
          explanation: `Pernyataan (1) saja langsung memberi $x = ${x}$. Pernyataan (2) memiliki 2 variabel tanpa info tambahan.`,
        };
      }
      const { options, correctKey } = buildDsOptions("BOTH");
      return {
        templateId: "kd-std-aljabar",
        topicLabel: "Kecukupan Data · Aljabar",
        prompt: `Berapakah nilai $x$?\n(1) $x + y = ${sum}$\n(2) $x - y = ${x - y}$`,
        options,
        correctKey,
        explanation: `Masing-masing persamaan saja belum cukup, tetapi bersama-sama dapat dieliminasi untuk memperoleh $x = ${x}$.`,
      };
    },
  },
  {
    id: "kd-std-statistika",
    label: "Kecukupan Data: Rata-rata Nilai",
    generate: () => {
      const n = pick([5, 6, 8, 10]);
      const avg = randInt(72, 86);
      const total = n * avg;
      const mode = pick(["BOTH", "S2"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-std-statistika",
          topicLabel: "Kecukupan Data · Statistika",
          prompt: `Berapakah rata-rata nilai ujian suatu kelompok belajar?\n(1) Jumlah seluruh nilai ujian dalam kelompok adalah ${total}.\n(2) Banyak anggota kelompok belajar tersebut adalah ${n} orang.`,
          options,
          correctKey,
          explanation: `Rata-rata = total nilai ÷ banyak anggota. Kedua pernyataan dibutuhkan bersama-sama: $${total} / ${n} = ${avg}$.`,
        };
      }
      const { options, correctKey } = buildDsOptions("S2");
      return {
        templateId: "kd-std-statistika",
        topicLabel: "Kecukupan Data · Statistika",
        prompt: `Berapakah rata-rata nilai ujian suatu kelompok belajar?\n(1) Nilai tertinggi adalah 95 dan nilai terendah adalah 65.\n(2) Seluruh ${n} anggota mendapat nilai yang sama yaitu ${avg}.`,
        options,
        correctKey,
        explanation: `Nilai tertinggi & terendah saja tidak menentukan rata-rata. Pernyataan (2) langsung memastikan rata-rata = ${avg}.`,
      };
    },
  },
];

// =========================================================================
// 6 TEMPLATE HOTS (90 detik) — JEBAKAN KUADRAT, RASIO, PELUANG & KETERBAGIAN
// =========================================================================

const HOTS_TEMPLATES: KdTemplate[] = [
  {
    id: "kd-hots-aljabar-kuadrat",
    label: "Kecukupan Data: Jebakan Kuadrat & Tanda",
    generate: () => {
      const k = randInt(3, 9);
      const mode = pick(["BOTH", "NEITHER"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-hots-aljabar-kuadrat",
          topicLabel: "Kecukupan Data · Aljabar HOTS",
          prompt: `Berapakah nilai bilangan real $x$?\n(1) $x^2 = ${k * k}$\n(2) $x < 0$`,
          options,
          correctKey,
          explanation: `(1) menghasilkan $x = ${k}$ atau $x = -${k}$ (belum tunggal). (2) saja memberi rentang tak hingga. Bersama-sama memastikan $x = -${k}$.`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-hots-aljabar-kuadrat",
        topicLabel: "Kecukupan Data · Aljabar HOTS",
        prompt: `Berapakah nilai bilangan real $x$?\n(1) $x^2 = ${k * k}$\n(2) $|x| = ${k}$`,
        options,
        correctKey,
        explanation: `Baik (1) maupun (2) sama-sama menghasilkan dua solusi ($x = ${k}$ atau $x = -${k}$), sehingga nilai $x$ tetap tidak tunggal.`,
      };
    },
  },
  {
    id: "kd-hots-rasio-berantai",
    label: "Kecukupan Data: Rasio Berantai 3 Orang",
    generate: () => {
      const total = 350;
      const mode = pick(["BOTH", "NEITHER"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-hots-rasio-berantai",
          topicLabel: "Kecukupan Data · Rasio HOTS",
          prompt: `Diketahui perbandingan buku milik A : B = 2 : 3. Berapakah banyak buku milik C?\n(1) Perbandingan buku milik B : C = 4 : 5.\n(2) Jumlah seluruh buku A, B, dan C adalah ${total} buah.`,
          options,
          correctKey,
          explanation: `(1) saja hanya membentuk rasio gabungan A : B : C = 8 : 12 : 15 tanpa total. (2) saja belum menghubungkan C. Bersama-sama menentukan C = 150 buah.`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-hots-rasio-berantai",
        topicLabel: "Kecukupan Data · Rasio HOTS",
        prompt: `Diketahui perbandingan buku milik A : B = 2 : 3. Berapakah banyak buku milik C?\n(1) Perbandingan buku milik B : C = 4 : 5.\n(2) Buku milik B lebih banyak daripada buku milik A.`,
        options,
        correctKey,
        explanation: `Tidak ada informasi jumlah atau selisih nominal, sehingga ukuran skala rasio tidak dapat ditentukan.`,
      };
    },
  },
  {
    id: "kd-hots-peluang-kombinasi",
    label: "Kecukupan Data: Peluang Tanpa Pengembalian",
    generate: () => {
      const { options, correctKey } = buildDsOptions("BOTH");
      return {
        templateId: "kd-hots-peluang-kombinasi",
        topicLabel: "Kecukupan Data · Peluang HOTS",
        prompt: `Sebuah kotak hanya berisi bola merah dan bola biru. Jika diambil 2 bola sekaligus tanpa pengembalian, berapakah peluang keduanya berwarna merah?\n(1) Perbandingan jumlah bola merah dan biru adalah 2 : 3.\n(2) Total seluruh bola dalam kotak adalah 10 buah.`,
        options,
        correctKey,
        explanation: `Berbeda dengan pengambilan dengan pengembalian, rasio (1) saja TIDAK cukup karena rumus $\\frac{m(m-1)}{N(N-1)}$ bergantung pada jumlah bola sebenarnya $N$. Bersama (2), diperoleh $m = 4, N = 10$ → peluang $= \\frac{2}{15}$.`,
      };
    },
  },
  {
    id: "kd-hots-proyek-berbalik",
    label: "Kecukupan Data: Proyek Terhenti",
    generate: () => {
      const c = pick([
        { w1: 12, done: 8, stop: 4, remTarget: 12 },
        { w1: 15, done: 10, stop: 4, remTarget: 12 },
        { w1: 18, done: 9, stop: 4, remTarget: 12 },
        { w1: 24, done: 6, stop: 4, remTarget: 12 },
      ]);
      const totalDays = c.done + c.remTarget + c.stop;
      const mode = pick(["EITHER", "BOTH"] as const);
      if (mode === "EITHER") {
        const { options, correctKey } = buildDsOptions("EITHER");
        return {
          templateId: "kd-hots-proyek-berbalik",
          topicLabel: "Kecukupan Data · Proyek HOTS",
          prompt: `Suatu proyek direncanakan selesai dalam ${totalDays} hari oleh ${c.w1} pekerja. Setelah berjalan beberapa hari, proyek sempat terhenti ${c.stop} hari. Berapa tambahan pekerja agar proyek selesai tepat waktu?\n(1) Proyek sudah dikerjakan selama ${c.done} hari sebelum berhenti.\n(2) Sisa waktu efektif setelah berhenti adalah ${c.remTarget} hari.`,
          options,
          correctKey,
          explanation: `Dari (1) saja: sisa efektif = ${totalDays} − ${c.done} − ${c.stop} = ${c.remTarget} hari (cukup). Dari (2) saja: sisa efektif = ${c.remTarget} hari sehingga sisa awal = ${c.remTarget + c.stop} hari (juga cukup). Jadi (1) SAJA atau (2) SAJA cukup.`,
        };
      }
      const { options, correctKey } = buildDsOptions("BOTH");
      return {
        templateId: "kd-hots-proyek-berbalik",
        topicLabel: "Kecukupan Data · Proyek HOTS",
        prompt: `Suatu proyek dikerjakan oleh ${c.w1} pekerja dan sempat terhenti ${c.stop} hari di tengah jalan. Berapa tambahan pekerja agar selesai tepat waktu?\n(1) Target awal proyek adalah ${totalDays} hari.\n(2) Sebelum terhenti, proyek sudah berjalan ${c.done} hari.`,
        options,
        correctKey,
        explanation: `Masing-masing pernyataan saja belum cukup. Bersama-sama: sisa hari awal = ${c.remTarget + c.stop} dan sisa efektif = ${c.remTarget}, sehingga tambahan pekerja dapat dihitung pasti.`,
      };
    },
  },
  {
    id: "kd-hots-geometri-ruang",
    label: "Kecukupan Data: Volume Tabung",
    generate: () => {
      const mode = pick(["BOTH", "S1", "EITHER"] as const);
      if (mode === "EITHER") {
        const { options, correctKey } = buildDsOptions("EITHER");
        return {
          templateId: "kd-hots-geometri-ruang",
          topicLabel: "Kecukupan Data · Geometri HOTS",
          prompt: `Diketahui sebuah tabung memiliki tinggi 10 cm. Berapakah volume tabung tersebut?\n(1) Jari-jari alas tabung adalah 7 cm.\n(2) Keliling alas tabung adalah 44 cm. ($\\pi = \\frac{22}{7}$)`,
          options,
          correctKey,
          explanation: `Pernyataan (1) langsung memberi $r = 7$ cm. Pernyataan (2) juga memberi $r = 7$ cm dari $2\\pi r = 44$. Jadi (1) saja ATAU (2) saja sudah cukup.`,
        };
      }
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-hots-geometri-ruang",
          topicLabel: "Kecukupan Data · Geometri HOTS",
          prompt: `Diketahui sebuah tabung memiliki tinggi 10 cm. Berapakah volume tabung tersebut?\n(1) Luas alas tabung adalah 154 cm².\n(2) Jari-jari alas tabung kurang dari 10 cm.`,
          options,
          correctKey,
          explanation: `Dengan tinggi 10 cm, luas alas 154 cm² (1) langsung memberi $V = 154 \\times 10 = 1.540$ cm³. Pernyataan (2) hanya memberi batas atas jari-jari, belum cukup.`,
        };
      }
      const { options, correctKey } = buildDsOptions("BOTH");
      return {
        templateId: "kd-hots-geometri-ruang",
        topicLabel: "Kecukupan Data · Geometri HOTS",
        prompt: `Berapakah volume sebuah tabung tertutup?\n(1) Luas alas tabung adalah 154 cm².\n(2) Tinggi tabung adalah 12 cm.`,
        options,
        correctKey,
        explanation: `Volume tabung = Luas alas × tinggi. Kedua pernyataan wajib diketahui bersama-sama: $154 \\times 12 = 1.848$ cm³.`,
      };
    },
  },
  {
    id: "kd-hots-sifat-bilangan",
    label: "Kecukupan Data: Uji Keterbagian Bilangan",
    generate: () => {
      const mode = pick(["BOTH", "NEITHER", "S2"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-hots-sifat-bilangan",
          topicLabel: "Kecukupan Data · Teori Bilangan",
          prompt: `Apakah bilangan bulat positif $n$ habis dibagi 12?\n(1) $n$ habis dibagi 3.\n(2) $n$ habis dibagi 4.`,
          options,
          correctKey,
          explanation: `Karena FPB(3, 4) = 1, bilangan yang habis dibagi 3 dan 4 sekaligus pasti habis dibagi KPK(3, 4) = 12. Kedua pernyataan bersama-sama cukup.`,
        };
      }
      if (mode === "S2") {
        const { options, correctKey } = buildDsOptions("S2");
        return {
          templateId: "kd-hots-sifat-bilangan",
          topicLabel: "Kecukupan Data · Teori Bilangan",
          prompt: `Apakah bilangan bulat positif $n$ habis dibagi 6?\n(1) $n$ adalah bilangan genap.\n(2) $n$ habis dibagi 18.`,
          options,
          correctKey,
          explanation: `(1) saja belum cukup (mis. $n = 4$ tidak habis dibagi 6). (2) saja cukup karena setiap kelipatan 18 pasti kelipatan 6.`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-hots-sifat-bilangan",
        topicLabel: "Kecukupan Data · Teori Bilangan",
        prompt: `Apakah bilangan bulat positif $n$ habis dibagi 8?\n(1) $n$ habis dibagi 2.\n(2) $n$ habis dibagi 4.`,
        options,
        correctKey,
        explanation: `Setiap kelipatan 4 otomatis kelipatan 2. Contoh $n = 4$ memenuhi (1) & (2) tetapi tidak habis dibagi 8, sedangkan $n = 8$ habis dibagi 8. Tidak cukup.`,
      };
    },
  },
];

export function generateKecukupanDataQuestion(
  difficulty: "standard" | "hots",
  recentIds: string[] = []
): ProceduralQuestionBase {
  const pool = difficulty === "standard" ? STANDARD_TEMPLATES : HOTS_TEMPLATES;
  return pickTemplate(pool, recentIds).generate();
}

export const KD_TEMPLATE_META: {
  id: string;
  difficulty: "standard" | "hots";
  label: string;
}[] = [
  ...STANDARD_TEMPLATES.map((t) => ({ id: t.id, difficulty: "standard" as const, label: t.label })),
  ...HOTS_TEMPLATES.map((t) => ({ id: t.id, difficulty: "hots" as const, label: t.label })),
];

export function generateKecukupanDataByTemplateId(
  templateId: string
): ProceduralQuestionBase | null {
  const tpl = [...STANDARD_TEMPLATES, ...HOTS_TEMPLATES].find((t) => t.id === templateId);
  return tpl ? tpl.generate() : null;
}
