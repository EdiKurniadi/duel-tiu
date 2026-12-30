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
  {
    id: "kd-std-perbandingan-rasio",
    label: "Kecukupan Data: Rasio & Jumlah/Selisih",
    generate: () => {
      const [a, b] = pick([[2, 3], [3, 4], [3, 5], [4, 5]]);
      const k = randInt(4, 12);
      const valA = a * k;
      const valB = b * k;
      const mode = pick(["BOTH", "S1", "S2"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-std-perbandingan-rasio",
          topicLabel: "Kecukupan Data · Rasio",
          prompt: `Berapakah banyak buku milik Andi?\n(1) Perbandingan banyak buku Andi dan Budi adalah ${a} : ${b}.\n(2) Jumlah buku Andi dan Budi adalah ${valA + valB} buah.`,
          options,
          correctKey,
          explanation: `Rasio saja (1) tidak memberi nilai nyata; jumlah saja (2) tidak membedakan bagian. Bersama-sama: Andi = $\\frac{${a}}{${a + b}} \\times ${valA + valB} = ${valA}$ buku.`,
        };
      }
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-std-perbandingan-rasio",
          topicLabel: "Kecukupan Data · Rasio",
          prompt: `Diketahui perbandingan buku Andi dan Budi adalah ${a} : ${b}. Berapakah banyak buku Andi?\n(1) Selisih buku mereka adalah ${Math.abs(valB - valA)} buah.\n(2) Banyak buku keduanya masing-masing kurang dari 80 buah.`,
          options,
          correctKey,
          explanation: `Dengan rasio ${a}:${b}, selisih ${Math.abs(valB - valA)} buah (1) langsung menentukan 1 bagian = ${k} sehingga Andi = ${valA}. Pernyataan (2) hanya memberi batas atas.`,
        };
      }
      const { options, correctKey } = buildDsOptions("S2");
      return {
        templateId: "kd-std-perbandingan-rasio",
        topicLabel: "Kecukupan Data · Rasio",
        prompt: `Diketahui perbandingan buku Andi dan Budi adalah ${a} : ${b}. Berapakah banyak buku Andi?\n(1) Jumlah buku mereka adalah bilangan genap.\n(2) Jumlah seluruh buku mereka adalah ${valA + valB} buah.`,
        options,
        correctKey,
        explanation: `Pernyataan (1) terlalu umum. Pernyataan (2) langsung menghasilkan buku Andi = ${valA} buah.`,
      };
    },
  },
  {
    id: "kd-std-pecahan-persen",
    label: "Kecukupan Data: Persentase & Pecahan",
    generate: () => {
      const base = pick([120, 160, 200, 240, 400]);
      const pct = pick([15, 20, 25, 40]);
      const part = (base * pct) / 100;
      const mode = pick(["S1", "EITHER", "BOTH"] as const);
      if (mode === "EITHER") {
        const { options, correctKey } = buildDsOptions("EITHER");
        return {
          templateId: "kd-std-pecahan-persen",
          topicLabel: "Kecukupan Data · Persen & Pecahan",
          prompt: `Berapakah nilai bilangan positif $x$?\n(1) $${pct}\\%$ dari $x$ adalah ${part}.\n(2) $\\frac{1}{4}$ dari $x$ adalah ${base / 4}.`,
          options,
          correctKey,
          explanation: `Masing-masing pernyataan (1) maupun (2) membentuk satu persamaan linear dengan satu variabel yang langsung menghasilkan $x = ${base}$.`,
        };
      }
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-std-pecahan-persen",
          topicLabel: "Kecukupan Data · Persen & Pecahan",
          prompt: `Berapakah nilai bilangan positif $x$?\n(1) $${pct}\\%$ dari $x$ sama dengan ${part}.\n(2) $x$ lebih besar daripada 50.`,
          options,
          correctKey,
          explanation: `Pernyataan (1) langsung memberi $x = ${part} \\div ${pct}\\% = ${base}$. Pernyataan (2) hanya memberi batas bawah.`,
        };
      }
      const { options, correctKey } = buildDsOptions("BOTH");
      return {
        templateId: "kd-std-pecahan-persen",
        topicLabel: "Kecukupan Data · Persen & Pecahan",
        prompt: `Berapakah nilai $y$?\n(1) $y$ adalah $${pct}\\%$ dari $x$.\n(2) Nilai $x = ${base}$.`,
        options,
        correctKey,
        explanation: `Tanpa nilai $x$ di (2), (1) saja tidak cukup. Bersama-sama diperoleh $y = ${pct}\\% \\times ${base} = ${part}$.`,
      };
    },
  },
  {
    id: "kd-std-deret-aritmatika",
    label: "Kecukupan Data: Suku Deret Aritmatika",
    generate: () => {
      const u1 = randInt(3, 12);
      const b = randInt(2, 6);
      const n = pick([8, 10, 12]);
      const un = u1 + (n - 1) * b;
      const mode = pick(["BOTH", "S1", "EITHER"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-std-deret-aritmatika",
          topicLabel: "Kecukupan Data · Deret",
          prompt: `Suatu barisan aritmatika memiliki suku ke-${n} ($U_{${n}}$). Berapakah nilai $U_{${n}}$?\n(1) Suku pertama $U_1 = ${u1}$.\n(2) Beda antar suku yang berurutan adalah $b = ${b}$.`,
          options,
          correctKey,
          explanation: `Rumus $U_n = U_1 + (n-1)b$ membutuhkan suku pertama dan beda sekaligus. Bersama-sama: $U_{${n}} = ${u1} + ${n - 1}(${b}) = ${un}$.`,
        };
      }
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-std-deret-aritmatika",
          topicLabel: "Kecukupan Data · Deret",
          prompt: `Diketahui suku pertama barisan aritmatika adalah $U_1 = ${u1}$. Berapakah nilai $U_{${n}}$?\n(1) Suku ke-3 barisan tersebut adalah ${u1 + 2 * b}.\n(2) Semua suku barisan bernilai bilangan bulat positif.`,
          options,
          correctKey,
          explanation: `Dari $U_1$ dan $U_3$ (1), beda $b = ${b}$ dapat dihitung sehingga $U_{${n}} = ${un}$. Pernyataan (2) tidak cukup.`,
        };
      }
      const { options, correctKey } = buildDsOptions("EITHER");
      return {
        templateId: "kd-std-deret-aritmatika",
        topicLabel: "Kecukupan Data · Deret",
        prompt: `Diketahui barisan aritmatika dengan suku pertama $U_1 = ${u1}$. Berapakah nilai $U_{${n}}$?\n(1) Beda barisan tersebut adalah $b = ${b}$.\n(2) Suku ke-4 barisan tersebut adalah ${u1 + 3 * b}.`,
        options,
        correctKey,
        explanation: `Baik (1) maupun (2) bersama $U_1$ masing-masing menentukan $b = ${b}$, sehingga $U_{${n}} = ${un}$.`,
      };
    },
  },
  {
    id: "kd-std-keliling-segitiga",
    label: "Kecukupan Data: Keliling Segitiga Siku-Siku",
    generate: () => {
      const [a, b, c] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]]);
      const mode = pick(["BOTH", "EITHER", "S1"] as const);
      if (mode === "EITHER") {
        const { options, correctKey } = buildDsOptions("EITHER");
        return {
          templateId: "kd-std-keliling-segitiga",
          topicLabel: "Kecukupan Data · Geometri",
          prompt: `Sebuah segitiga siku-siku memiliki salah satu sisi siku-siku sepanjang ${a} cm. Berapakah keliling segitiga tersebut?\n(1) Sisi siku-siku lainnya sepanjang ${b} cm.\n(2) Sisi miring (hipotenusa) segitiga tersebut sepanjang ${c} cm.`,
          options,
          correctKey,
          explanation: `Dengan teorema Pythagoras, mengetahui 1 sisi siku-siku lain (1) ATAU sisi miring (2) masing-masing sudah cukup untuk mencari sisi ketiga dan kelilingnya (${a + b + c} cm).`,
        };
      }
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-std-keliling-segitiga",
          topicLabel: "Kecukupan Data · Geometri",
          prompt: `Sebuah segitiga siku-siku memiliki salah satu sisi siku-siku sepanjang ${a} cm. Berapakah keliling segitiga tersebut?\n(1) Luas segitiga tersebut adalah ${(a * b) / 2} cm².\n(2) Salah satu sudut lancipnya kurang dari 60°.`,
          options,
          correctKey,
          explanation: `Dari luas dan satu sisi siku-siku (1), sisi siku-siku lain = ${b} cm lalu sisi miring = ${c} cm sehingga keliling = ${a + b + c} cm. Pernyataan (2) tidak cukup.`,
        };
      }
      const { options, correctKey } = buildDsOptions("BOTH");
      return {
        templateId: "kd-std-keliling-segitiga",
        topicLabel: "Kecukupan Data · Geometri",
        prompt: `Berapakah keliling sebuah segitiga siku-siku?\n(1) Panjang salah satu sisi siku-sikunya adalah ${a} cm.\n(2) Panjang sisi siku-siku lainnya adalah ${b} cm.`,
        options,
        correctKey,
        explanation: `Satu sisi siku-siku saja belum cukup. Bersama-sama diperoleh sisi miring = $\\sqrt{${a}^2 + ${b}^2} = ${c}$ cm, sehingga keliling = ${a + b + c} cm.`,
      };
    },
  },
  {
    id: "kd-std-kelipatan-bilangan",
    label: "Kecukupan Data: Kelipatan Bilangan Bulat",
    generate: () => {
      const k = pick([3, 4, 5, 6]);
      const target = 2 * k;
      const higher = 4 * k;
      const swap = Math.random() < 0.5;
      if (!swap) {
        const { options, correctKey } = buildDsOptions("S2");
        return {
          templateId: "kd-std-kelipatan-bilangan",
          topicLabel: "Kecukupan Data · Kelipatan",
          prompt: `Apakah bilangan bulat positif $n$ merupakan kelipatan ${target}?\n(1) $n$ merupakan kelipatan ${k}.\n(2) $n$ merupakan kelipatan ${higher}.`,
          options,
          correctKey,
          explanation: `Pernyataan (1) tidak cukup karena kelipatan ${k} belum tentu kelipatan ${target} (mis. $n = ${k}$). Pernyataan (2) cukup karena setiap kelipatan ${higher} pasti juga kelipatan ${target}.`,
        };
      }
      const { options, correctKey } = buildDsOptions("S1");
      return {
        templateId: "kd-std-kelipatan-bilangan",
        topicLabel: "Kecukupan Data · Kelipatan",
        prompt: `Apakah bilangan bulat positif $n$ merupakan kelipatan ${target}?\n(1) $n$ merupakan kelipatan ${higher}.\n(2) $n$ merupakan kelipatan ${k}.`,
        options,
        correctKey,
        explanation: `Pernyataan (1) cukup karena setiap kelipatan ${higher} pasti merupakan kelipatan ${target}. Pernyataan (2) tidak cukup karena $n = ${k}$ bukan kelipatan ${target}.`,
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
  {
    id: "kd-hots-ketaksamaan-tanda",
    label: "Kecukupan Data: Ketaksamaan & Tanda Bilangan",
    generate: () => {
      const mode = pick(["BOTH", "S2", "NEITHER"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-hots-ketaksamaan-tanda",
          topicLabel: "Kecukupan Data · Ketaksamaan",
          prompt: `Diketahui $x$ dan $y$ bilangan real. Apakah $x \\times y > 0$?\n(1) $x < 0$\n(2) $y < 0$`,
          options,
          correctKey,
          explanation: `Masing-masing pernyataan hanya menentukan tanda satu variabel. Bersama-sama: negatif × negatif = positif ($xy > 0$ pasti "Ya").`,
        };
      }
      if (mode === "S2") {
        const { options, correctKey } = buildDsOptions("S2");
        return {
          templateId: "kd-hots-ketaksamaan-tanda",
          topicLabel: "Kecukupan Data · Ketaksamaan",
          prompt: `Diketahui $a$ dan $b$ bilangan real bukan nol. Apakah $a > b$?\n(1) $a^2 > b^2$\n(2) $a - b > 3$`,
          options,
          correctKey,
          explanation: `(1) tidak cukup karena $a = -5, b = 2$ memenuhi $a^2 > b^2$ padahal $a < b$. (2) langsung memastikan $a > b + 3 > b$ ("Ya").`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-hots-ketaksamaan-tanda",
        topicLabel: "Kecukupan Data · Ketaksamaan",
        prompt: `Diketahui $x$ dan $y$ bilangan real bukan nol. Apakah $x > y$?\n(1) $x^2 > y^2$\n(2) $x + y \\neq 0$`,
        options,
        correctKey,
        explanation: `Uji dua pasangan yang memenuhi (1) dan (2): $(x=3, y=1)$ memberi $x > y$ (Ya), sedangkan $(x=-3, y=1)$ memberi $x < y$ (Tidak). Jadi tidak cukup.`,
      };
    },
  },
  {
    id: "kd-hots-kecepatan-susul",
    label: "Kecukupan Data: Kecepatan Menyusul",
    generate: () => {
      const mode = pick(["BOTH", "EITHER", "NEITHER"] as const);
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-hots-kecepatan-susul",
          topicLabel: "Kecukupan Data · Kecepatan HOTS",
          prompt: `Andi dan Budi berangkat dari kota yang sama menuju tujuan yang sama. Andi berangkat lebih dulu dengan kecepatan 40 km/jam, lalu Budi menyusul dengan kecepatan 60 km/jam. Berapa jam waktu yang dibutuhkan Budi untuk menyusul Andi?\n(1) Andi berangkat pukul 07.00.\n(2) Budi berangkat pukul 08.00.`,
          options,
          correctKey,
          explanation: `Untuk menghitung jarak awal Andi dibutuhkan selisih jam berangkat keduanya. Bersama-sama: selisih = 1 jam → jarak awal 40 km → waktu susul = $\\frac{40}{60-40} = 2$ jam.`,
        };
      }
      if (mode === "EITHER") {
        const { options, correctKey } = buildDsOptions("EITHER");
        return {
          templateId: "kd-hots-kecepatan-susul",
          topicLabel: "Kecukupan Data · Kecepatan HOTS",
          prompt: `Mobil A melaju 50 km/jam di depan mobil B yang melaju 70 km/jam pada jalur searah. Berapa jam lagi mobil B menyusul mobil A?\n(1) Jarak kedua mobil saat ini adalah 40 km.\n(2) Mobil A berangkat 48 menit lebih awal dari titik yang sama.`,
          options,
          correctKey,
          explanation: `(1) langsung memberi $\\Delta s = 40$ km → $t = 40/20 = 2$ jam. (2) juga memberi $\\Delta s = 50 \\times \\frac{48}{60} = 40$ km → $t = 2$ jam. Jadi (1) saja ATAU (2) saja cukup.`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-hots-kecepatan-susul",
        topicLabel: "Kecukupan Data · Kecepatan HOTS",
        prompt: `Andi berangkat lebih dulu dari Budi menuju kota yang sama. Berapa menit waktu yang dibutuhkan Budi untuk menyusul Andi?\n(1) Budi berangkat 30 menit setelah Andi.\n(2) Kecepatan Budi lebih cepat daripada kecepatan Andi.`,
        options,
        correctKey,
        explanation: `Tanpa nilai kecepatan spesifik keduanya (atau rasionya), selisih waktu berangkat dan info "lebih cepat" tidak cukup untuk menentukan waktu menyusul secara pasti.`,
      };
    },
  },
  {
    id: "kd-hots-statistika-median",
    label: "Kecukupan Data: Rata-rata Gabungan Dua Kelas",
    generate: () => {
      const mode = pick(["S1", "BOTH", "NEITHER"] as const);
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-hots-statistika-median",
          topicLabel: "Kecukupan Data · Statistika HOTS",
          prompt: `Rata-rata nilai ujian Kelas A adalah 70 dan Kelas B adalah 85. Berapakah rata-rata nilai gabungan kedua kelas?\n(1) Perbandingan banyak siswa Kelas A dan Kelas B adalah 2 : 1.\n(2) Nilai tertinggi di kedua kelas tersebut adalah 98.`,
          options,
          correctKey,
          explanation: `Untuk rata-rata gabungan cukup diketahui rasio jumlah siswa: $\\frac{2(70)+1(85)}{3} = 75$. Pernyataan (2) tidak relevan.`,
        };
      }
      if (mode === "BOTH") {
        const { options, correctKey } = buildDsOptions("BOTH");
        return {
          templateId: "kd-hots-statistika-median",
          topicLabel: "Kecukupan Data · Statistika HOTS",
          prompt: `Berapakah rata-rata nilai gabungan Kelas A (20 siswa) dan Kelas B (30 siswa)?\n(1) Rata-rata nilai Kelas A adalah 76.\n(2) Rata-rata nilai Kelas B adalah 86.`,
          options,
          correctKey,
          explanation: `Kedua rata-rata kelas diperlukan bersama-sama untuk menghitung $\\frac{20(76)+30(86)}{50} = 82$.`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-hots-statistika-median",
        topicLabel: "Kecukupan Data · Statistika HOTS",
        prompt: `Rata-rata nilai Kelas A adalah 74 dan Kelas B adalah 84. Berapakah rata-rata nilai gabungan kedua kelas?\n(1) Jumlah seluruh siswa kedua kelas adalah 50 orang.\n(2) Nilai terendah di Kelas B lebih tinggi dari rata-rata Kelas A.`,
        options,
        correctKey,
        explanation: `Total 50 siswa saja tanpa mengetahui komposisi/rasio masing-masing kelas tidak menentukan rata-rata gabungan secara unik.`,
      };
    },
  },
  {
    id: "kd-hots-aritmatika-margin",
    label: "Kecukupan Data: Persentase Untung / Diskon",
    generate: () => {
      const mode = pick(["S1", "EITHER", "BOTH"] as const);
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-hots-aritmatika-margin",
          topicLabel: "Kecukupan Data · Aritmatika HOTS",
          prompt: `Berapakah persentase keuntungan seorang pedagang terhadap harga belinya?\n(1) Perbandingan harga beli dan harga jual adalah 4 : 5.\n(2) Selisih harga jual dan harga beli adalah Rp50.000.`,
          options,
          correctKey,
          explanation: `Jebakan klasik! Rasio harga beli : harga jual = 4 : 5 (1) langsung memastikan untung $\\frac{5-4}{4} \\times 100\\% = 25\\%$ tanpa perlu nominal rupiah. Pernyataan (2) saja tidak cukup tanpa harga beli.`,
        };
      }
      if (mode === "EITHER") {
        const { options, correctKey } = buildDsOptions("EITHER");
        return {
          templateId: "kd-hots-aritmatika-margin",
          topicLabel: "Kecukupan Data · Aritmatika HOTS",
          prompt: `Sebuah barang dijual dengan keuntungan tertentu. Berapakah persentase keuntungan terhadap harga belinya?\n(1) Harga jual sama dengan $\\frac{6}{5}$ kali harga beli.\n(2) Keuntungan bersih sama dengan 20% dari harga beli.`,
          options,
          correctKey,
          explanation: `(1) langsung memberi untung $\\frac{1}{5} = 20\\%$. (2) juga langsung menyatakan untung = 20%. Jadi masing-masing cukup sendiri.`,
        };
      }
      const { options, correctKey } = buildDsOptions("BOTH");
      return {
        templateId: "kd-hots-aritmatika-margin",
        topicLabel: "Kecukupan Data · Aritmatika HOTS",
        prompt: `Berapakah persentase keuntungan yang diperoleh dari penjualan sebuah jaket?\n(1) Harga beli jaket tersebut Rp200.000.\n(2) Jaket dijual dengan laba bersih Rp40.000.`,
        options,
        correctKey,
        explanation: `Nominal laba (2) dan harga beli (1) dibutuhkan bersama-sama untuk menghitung $\\frac{40.000}{200.000} \\times 100\\% = 20\\%$.`,
      };
    },
  },
  {
    id: "kd-hots-perbandingan-positif-pq",
    label: "Kecukupan Data: Apakah p > q? (Positif)",
    generate: () => {
      const mode = pick(["S1", "S2", "NEITHER"] as const);
      const d = randInt(4, 12);
      const s = randInt(16, 32);
      if (mode === "S1") {
        const { options, correctKey } = buildDsOptions("S1");
        return {
          templateId: "kd-hots-perbandingan-positif-pq",
          topicLabel: "Kecukupan Data · Pertidaksamaan",
          prompt: `Jika $p$ dan $q$ adalah bilangan positif, apakah $p > q$?\n(1) $p - q = ${d}$\n(2) $p + q = ${s}$`,
          options,
          correctKey,
          explanation: `Dari (1), $p - q = ${d} > 0 \\implies p > q$ (pasti Ya, cukup). Dari (2), jumlah $p + q = ${s}$ tidak menentukan mana yang lebih besar.`,
        };
      }
      if (mode === "S2") {
        const { options, correctKey } = buildDsOptions("S2");
        return {
          templateId: "kd-hots-perbandingan-positif-pq",
          topicLabel: "Kecukupan Data · Pertidaksamaan",
          prompt: `Jika $p$ dan $q$ adalah bilangan positif, apakah $p > q$?\n(1) $p + q = ${s}$\n(2) $q - p = ${d}$`,
          options,
          correctKey,
          explanation: `Dari (2), $q - p = ${d} > 0 \\implies q > p$, sehingga pertanyaan 'apakah $p > q$?' dapat dijawab pasti 'Tidak' (cukup). Pernyataan (1) saja tidak cukup.`,
        };
      }
      const { options, correctKey } = buildDsOptions("NEITHER");
      return {
        templateId: "kd-hots-perbandingan-positif-pq",
        topicLabel: "Kecukupan Data · Pertidaksamaan",
        prompt: `Jika $p$ dan $q$ adalah bilangan positif, apakah $p > q$?\n(1) $p + q = ${s}$\n(2) $|p - q| = ${d}$`,
        options,
        correctKey,
        explanation: `Dari (1) maupun (2) bersama-sama, kita hanya tahu selisihnya ${d}, tetapi tidak tahu apakah $p$ yang lebih besar atau $q$ yang lebih besar.`,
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
