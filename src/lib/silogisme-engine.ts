import {
  buildFourOptions,
  pick,
  pickTemplate,
  type ProceduralQuestionBase,
} from "./seeded-rng";

interface EntityScenario {
  a: string; // sub-kelompok A
  b: string; // kategori B
  c: string; // kategori C (turunan B)
  d: string; // atribut sebagian
  negB: string;
  negC: string;
  negA: string;
  person: string;
}

const SCENARIOS: EntityScenario[] = [
  { a: "peserta yang lulus SKD", b: "memenuhi passing grade", c: "berhak mengikuti SKB", d: "mendapat nilai tinggi", negB: "tidak memenuhi passing grade", negC: "tidak berhak mengikuti SKB", negA: "tidak lulus SKD", person: "Raka" },
  { a: "pegawai berprestasi", b: "disiplin hadir tepat waktu", c: "mendapat apresiasi pimpinan", d: "bekerja di unit pusat", negB: "tidak disiplin hadir tepat waktu", negC: "tidak mendapat apresiasi pimpinan", negA: "bukan pegawai berprestasi", person: "Dina" },
  { a: "dokumen tender", b: "telah diverifikasi panitia", c: "diarsipkan secara digital", d: "berasal dari luar daerah", negB: "belum diverifikasi panitia", negC: "belum diarsipkan secara digital", negA: "bukan dokumen tender", person: "Berkas X" },
  { a: "mahasiswa penerima beasiswa", b: "memiliki IPK di atas 3,5", c: "aktif mengikuti kegiatan riset", d: "berasal dari fakultas teknik", negB: "tidak memiliki IPK di atas 3,5", negC: "tidak aktif mengikuti kegiatan riset", negA: "bukan penerima beasiswa", person: "Sinta" },
  { a: "pelamar CPNS", b: "mengunggah ijazah asli", c: "lolos seleksi administrasi", d: "memilih formasi analis", negB: "tidak mengunggah ijazah asli", negC: "tidak lolos seleksi administrasi", negA: "bukan pelamar CPNS", person: "Budi" },
  { a: "anggota tim audit", b: "menguasai akuntansi publik", c: "menandatangani pakta integritas", d: "bertugas di luar kota", negB: "tidak menguasai akuntansi publik", negC: "tidak menandatangani pakta integritas", negA: "bukan anggota tim audit", person: "Indra" },
  { a: "atlet nasional", b: "menjalani latihan rutin", c: "terdaftar di pelatnas", d: "berasal dari cabang renang", negB: "tidak menjalani latihan rutin", negC: "tidak terdaftar di pelatnas", negA: "bukan atlet nasional", person: "Gilang" },
  { a: "buku referensi", b: "memiliki nomor ISBN", c: "tercatat di katalog perpustakaan", d: "diterbitkan tahun ini", negB: "tidak memiliki nomor ISBN", negC: "tidak tercatat di katalog perpustakaan", negA: "bukan buku referensi", person: "Buku Y" },
  { a: "kendaraan dinas", b: "lulus uji emisi", c: "diizinkan beroperasi di kawasan kota", d: "berwarna hitam", negB: "tidak lulus uji emisi", negC: "tidak diizinkan beroperasi di kawasan kota", negA: "bukan kendaraan dinas", person: "Mobil Z" },
  { a: "karyawan baru", b: "mengikuti orientasi kerja", c: "memahami kode etik instansi", d: "ditempatkan di bidang data", negB: "tidak mengikuti orientasi kerja", negC: "tidak memahami kode etik instansi", negA: "bukan karyawan baru", person: "Laras" },
  { a: "peneliti senior", b: "mempublikasikan jurnal ilmiah", c: "mendapat tunjangan riset", d: "menekuni bidang energi", negB: "tidak mempublikasikan jurnal ilmiah", negC: "tidak mendapat tunjangan riset", negA: "bukan peneliti senior", person: "Taufik" },
  { a: "laporan keuangan", b: "disusun sesuai standar akuntansi", c: "siap diaudit BPK", d: "memuat lampiran pajak", negB: "tidak disusun sesuai standar akuntansi", negC: "belum siap diaudit BPK", negA: "bukan laporan keuangan", person: "Laporan M" },
];

interface ImplicationScenario {
  p: string;
  q: string;
  r: string;
  s: string;
  negP: string;
  negQ: string;
  negR: string;
  negS: string;
  ctx: string;
}

const IMPL_SCENARIOS: ImplicationScenario[] = [
  { p: "hujan turun deras", q: "jalan menjadi licin", r: "kendaraan melaju pelan", s: "waktu tempuh bertambah lama", negP: "hujan tidak turun deras", negQ: "jalan tidak licin", negR: "kendaraan tidak melaju pelan", negS: "waktu tempuh tidak bertambah lama", ctx: "Hari ini" },
  { p: "server mengalami gangguan", q: "portal pendaftaran tidak bisa diakses", r: "jadwal diperpanjang panitia", s: "pengumuman revisi diterbitkan", negP: "server tidak mengalami gangguan", negQ: "portal pendaftaran dapat diakses", negR: "jadwal tidak diperpanjang panitia", negS: "pengumuman revisi tidak diterbitkan", ctx: "Pagi ini" },
  { p: "peserta terlambat hadir", q: "peserta tidak boleh masuk ruang ujian", r: "peserta dinyatakan gugur", s: "nama peserta dicoret dari daftar hadir", negP: "peserta tidak terlambat hadir", negQ: "peserta boleh masuk ruang ujian", negR: "peserta tidak dinyatakan gugur", negS: "nama peserta tidak dicoret dari daftar hadir", ctx: "Saat ujian" },
  { p: "inflasi meningkat tajam", q: "daya beli masyarakat menurun", r: "bank sentral menyesuaikan suku bunga", s: "biaya cicilan kredit berubah", negP: "inflasi tidak meningkat tajam", negQ: "daya beli masyarakat tidak menurun", negR: "bank sentral tidak menyesuaikan suku bunga", negS: "biaya cicilan kredit tidak berubah", ctx: "Tahun ini" },
  { p: "rapat dimulai tepat waktu", q: "seluruh agenda selesai lebih awal", r: "tim dapat pulang sebelum sore", s: "ruang rapat ditutup lebih cepat", negP: "rapat tidak dimulai tepat waktu", negQ: "tidak seluruh agenda selesai lebih awal", negR: "tim tidak dapat pulang sebelum sore", negS: "ruang rapat tidak ditutup lebih cepat", ctx: "Pada sesi ini" },
  { p: "nilai TIU mencapai ambang batas", q: "peluang lulus SKD terbuka", r: "peserta mulai menyiapkan materi SKB", s: "jadwal latihan wawancara dibuat", negP: "nilai TIU belum mencapai ambang batas", negQ: "peluang lulus SKD belum terbuka", negR: "peserta belum menyiapkan materi SKB", negS: "jadwal latihan wawancara belum dibuat", ctx: "Pada simulasi" },
  { p: "listrik di gedung padam", q: "pendingin ruangan mati", r: "suhu ruang rapat meningkat", s: "diskusi dipindahkan ke aula terbuka", negP: "listrik di gedung tidak padam", negQ: "pendingin ruangan tidak mati", negR: "suhu ruang rapat tidak meningkat", negS: "diskusi tidak dipindahkan ke aula terbuka", ctx: "Siang ini" },
  { p: "dokumen persyaratan lengkap", q: "berkas diteruskan ke verifikator", r: "kartu ujian segera diterbitkan", s: "peserta mendapat jadwal sesi", negP: "dokumen persyaratan tidak lengkap", negQ: "berkas tidak diteruskan ke verifikator", negR: "kartu ujian tidak diterbitkan", negS: "peserta belum mendapat jadwal sesi", ctx: "Dalam seleksi" },
];

interface DeMorganScenario {
  subject: string;
  x: string;
  y: string;
  negX: string;
  negY: string;
}

const DEMORGAN_SCENARIOS: DeMorganScenario[] = [
  { subject: "peserta ujian", x: "membawa kartu peserta", y: "membawa KTP asli", negX: "tidak membawa kartu peserta", negY: "tidak membawa KTP asli" },
  { subject: "pegawai dinas", x: "mengenakan seragam lengkap", y: "hadir sebelum pukul 08.00", negX: "tidak mengenakan seragam lengkap", negY: "datang setelah pukul 08.00" },
  { subject: "anggota rapat", x: "membaca notula", y: "menandatangani daftar hadir", negX: "tidak membaca notula", negY: "tidak menandatangani daftar hadir" },
  { subject: "dokumen proyek", x: "memiliki tanda tangan manajer", y: "dilampiri rincian biaya", negX: "tidak memiliki tanda tangan manajer", negY: "tidak dilampiri rincian biaya" },
  { subject: "pelamar formasi", x: "berpendidikan S1", y: "menguasai analisis data", negX: "tidak berpendidikan S1", negY: "tidak menguasai analisis data" },
];

interface DisjointScenario {
  a: string;
  b: string;
  negB: string;
  c: string;
  subject: string;
}

const DISJOINT_SCENARIOS: DisjointScenario[] = [
  { a: "kendaraan pribadi", b: "masuk jalur busway", negB: "diizinkan masuk jalur busway", c: "mobil dinas operasional", subject: "Mobil X" },
  { a: "berkas belum lengkap", b: "lolos seleksi administrasi", negB: "bisa lolos seleksi administrasi", c: "berkas yang telah diverifikasi", subject: "Berkas B" },
  { a: "peserta yang tidak membawa KTP", b: "memasuki ruang ujian CAT", negB: "boleh memasuki ruang ujian CAT", c: "peserta resmi sesi pagi", subject: "Tamu K" },
  { a: "tanaman kaktus", b: "membutuhkan air berlebih setiap hari", negB: "membutuhkan air berlebih setiap hari", c: "tanaman hidroponik", subject: "Tanaman P" },
  { a: "anggota magang", b: "menyetujui dokumen anggaran utama", negB: "berhak menyetujui dokumen anggaran utama", c: "pejabat pembuat komitmen", subject: "Raka" },
  { a: "produk kedaluwarsa", b: "diedarkan ke gerai resmi", negB: "boleh diedarkan ke gerai resmi", c: "produk lolos uji mutu", subject: "Sampel Q" },
];

interface DilemmaScenario {
  p: string;
  q: string;
  r: string;
  s: string;
  negQ: string;
  negS: string;
  ctx: string;
}

const DILEMMA_SCENARIOS: DilemmaScenario[] = [
  { p: "tim menambah anggaran riset", q: "inovasi produk dipercepat", r: "tim menjalin kerja sama kampus", s: "biaya uji coba lebih hemat", negQ: "inovasi produk melambat", negS: "biaya uji coba membengkak", ctx: "Tahun ini" },
  { p: "jalan utama diperbaiki", q: "arus kendaraan dialihkan ke jalur timur", r: "jembatan baru selesai tepat waktu", s: "kepadatan lalu lintas berkurang", negQ: "arus kendaraan tetap di jalur utama", negS: "kepadatan lalu lintas meningkat", ctx: "Bulan depan" },
  { p: "peserta memilih jalur umum", q: "nilai ambang batas reguler berlaku", r: "peserta memilih jalur cumlaude", s: "syarat akreditasi unggul wajib dilampirkan", negQ: "nilai ambang batas reguler tidak berlaku", negS: "syarat akreditasi unggul tidak diperlukan", ctx: "Pada seleksi ini" },
  { p: "rapat digelar secara daring", q: "peserta daerah mudah bergabung", r: "rapat digelar secara luring", s: "diskusi teknis berlangsung lebih interaktif", negQ: "peserta daerah sulit bergabung", negS: "diskusi teknis kurang interaktif", ctx: "Pekan ini" },
  { p: "panitia membuka sesi tambahan", q: "antrean peserta berkurang", r: "panitia menambah perangkat komputer", s: "waktu tunggu registrasi lebih singkat", negQ: "antrean peserta menumpuk", negS: "waktu tunggu registrasi makin lama", ctx: "Saat ujian" },
  { p: "pasokan bahan baku meningkat", q: "harga jual tetap stabil", r: "permintaan pasar menurun", s: "stok gudang bertambah", negQ: "harga jual melonjak", negS: "stok gudang berkurang", ctx: "Pada kuartal ini" },
];

interface SilogismeTemplate {
  id: string;
  generate: () => ProceduralQuestionBase;
}

const STANDARD_TEMPLATES: SilogismeTemplate[] = [
  {
    id: "sil-std-ponens",
    generate: () => {
      const s = pick(SCENARIOS);
      const correct = `${s.person} ${s.b}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${s.person} ${s.negB}.`,
        `Sebagian ${s.a} ${s.negB}.`,
        "Tidak dapat ditarik kesimpulan.",
      ]);
      return {
        templateId: "sil-std-ponens",
        topicLabel: "Silogisme · Modus Ponens",
        prompt: `Semua ${s.a} pasti ${s.b}. ${s.person} adalah ${s.a}. Kesimpulan yang paling tepat adalah ...`,
        options,
        correctKey,
        explanation: `Kaidah Modus Ponens: Semua A adalah B, dan X termasuk A, maka X pasti B (${correct}).`,
      };
    },
  },
  {
    id: "sil-std-tollens",
    generate: () => {
      const s = pick(SCENARIOS);
      const correct = `${s.person} ${s.negA}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${s.person} adalah ${s.a}.`,
        `Sebagian ${s.a} ${s.negB}.`,
        "Tidak dapat ditarik kesimpulan.",
      ]);
      return {
        templateId: "sil-std-tollens",
        topicLabel: "Silogisme · Modus Tollens",
        prompt: `Semua ${s.a} pasti ${s.b}. Ternyata ${s.person} ${s.negB}. Kesimpulan yang sah adalah ...`,
        options,
        correctKey,
        explanation: `Kaidah Modus Tollens: Semua A adalah B, dan X bukan B, maka X bukan A (${correct}).`,
      };
    },
  },
  {
    id: "sil-std-hipotetis",
    generate: () => {
      const s = pick(SCENARIOS);
      const correct = `Semua ${s.a} pasti ${s.c}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Semua yang ${s.c} adalah ${s.a}.`,
        `Sebagian ${s.a} ${s.negC}.`,
        `Semua yang ${s.b} adalah ${s.a}.`,
      ]);
      return {
        templateId: "sil-std-hipotetis",
        topicLabel: "Silogisme · Hipotetis",
        prompt: `Semua ${s.a} pasti ${s.b}. Semua yang ${s.b} pasti ${s.c}. Kesimpulan yang valid adalah ...`,
        options,
        correctKey,
        explanation: `Silogisme Hipotetis (rantai): A → B dan B → C menghasilkan A → C (${correct}). Arah sebaliknya belum tentu berlaku.`,
      };
    },
  },
  {
    id: "sil-std-sebagian",
    generate: () => {
      const s = pick(SCENARIOS);
      const correct = `Sebagian yang ${s.b} juga ${s.d}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Semua yang ${s.b} pasti ${s.d}.`,
        `Semua yang ${s.d} adalah ${s.a}.`,
        `Tidak ada yang ${s.b} yang ${s.d}.`,
      ]);
      return {
        templateId: "sil-std-sebagian",
        topicLabel: "Silogisme · Kuantor Sebagian",
        prompt: `Semua ${s.a} pasti ${s.b}. Sebagian ${s.a} ${s.d}. Kesimpulan yang benar adalah ...`,
        options,
        correctKey,
        explanation: `Jika ada premis "sebagian", kesimpulan juga bersifat "sebagian": bagian A yang memiliki sifat D otomatis juga bersifat B.`,
      };
    },
  },
  {
    id: "sil-std-rantai-2",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const correct = `Jika ${s.p}, maka ${s.r}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Jika ${s.r}, maka ${s.p}.`,
        `Jika ${s.negP}, maka ${s.negR}.`,
        `Jika ${s.q}, maka ${s.p}.`,
      ]);
      return {
        templateId: "sil-std-rantai-2",
        topicLabel: "Silogisme · Rantai 2 Premis",
        prompt: `Jika ${s.p}, maka ${s.q}. Jika ${s.q}, maka ${s.r}. Pernyataan yang secara logis pasti benar adalah ...`,
        options,
        correctKey,
        explanation: `Transitivitas implikasi: (P → Q) dan (Q → R) menghasilkan P → R. Invers (~P → ~R) dan konvers (R → P) tidak otomatis valid.`,
      };
    },
  },
  {
    id: "sil-std-kontraposisi",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const correct = `Jika ${s.negQ}, maka ${s.negP}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Jika ${s.q}, maka ${s.p}.`,
        `Jika ${s.negP}, maka ${s.negQ}.`,
        `Jika ${s.p}, maka ${s.negQ}.`,
      ]);
      return {
        templateId: "sil-std-kontraposisi",
        topicLabel: "Silogisme · Kontraposisi",
        prompt: `Pernyataan yang ekuivalen (setara secara logika) dengan kalimat "Jika ${s.p}, maka ${s.q}" adalah ...`,
        options,
        correctKey,
        explanation: `Ekuivalensi implikasi (P → Q) adalah kontraposisinya (~Q → ~P): "${correct}".`,
      };
    },
  },
  {
    id: "sil-std-ekuivalensi-atau",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const correct = `${s.negP.charAt(0).toUpperCase()}${s.negP.slice(1)} atau ${s.q}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${s.p.charAt(0).toUpperCase()}${s.p.slice(1)} atau ${s.q}.`,
        `${s.negP.charAt(0).toUpperCase()}${s.negP.slice(1)} dan ${s.negQ}.`,
        `${s.p.charAt(0).toUpperCase()}${s.p.slice(1)} dan ${s.negQ}.`,
      ]);
      return {
        templateId: "sil-std-ekuivalensi-atau",
        topicLabel: "Silogisme · Ekuivalensi Disjungsi",
        prompt: `Pernyataan yang ekuivalen secara logika dengan "Jika ${s.p}, maka ${s.q}" adalah ...`,
        options,
        correctKey,
        explanation: `Identitas logika implikasi: (P → Q) ≡ (~P ∨ Q). Jadi setara dengan "${correct}".`,
      };
    },
  },
  {
    id: "sil-std-semua-tidak",
    generate: () => {
      const d = pick(DISJOINT_SCENARIOS);
      const correct = `${d.subject} tidak ${d.negB}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${d.subject} pasti ${d.b}.`,
        `${d.subject} adalah ${d.c}.`,
        "Tidak dapat ditarik kesimpulan yang pasti.",
      ]);
      return {
        templateId: "sil-std-semua-tidak",
        topicLabel: "Silogisme · Universal Negatif",
        prompt: `Tidak ada ${d.a} yang ${d.negB}. ${d.subject} termasuk ${d.a}. Kesimpulan yang sah adalah ...`,
        options,
        correctKey,
        explanation: `Karena seluruh ${d.a} terpisah dari himpunan "${d.negB}", maka ${d.subject} pasti tidak ${d.negB}.`,
      };
    },
  },
  {
    id: "sil-std-konjungsi-implikasi",
    generate: () => {
      const d = pick(DEMORGAN_SCENARIOS);
      const person = pick(["Bima", "Citra", "Fajar", "Nadia", "Taufik"]);
      const correct = `${person} diperbolehkan mengikuti sesi.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${person} tidak diperbolehkan mengikuti sesi.`,
        `${person} hanya memenuhi salah satu syarat.`,
        "Tidak dapat dipastikan apakah diperbolehkan atau tidak.",
      ]);
      return {
        templateId: "sil-std-konjungsi-implikasi",
        topicLabel: "Silogisme · Syarat Majemuk",
        prompt: `Jika ${d.subject} ${d.x} dan ${d.y}, maka diperbolehkan mengikuti sesi. ${person} adalah ${d.subject} yang ${d.x} serta ${d.y}. Kesimpulan yang tepat adalah ...`,
        options,
        correctKey,
        explanation: `Kedua syarat konjungsi (P ∧ Q) terpenuhi seluruhnya, sehingga menurut Modus Ponens kesimpulannya pasti: "${correct}".`,
      };
    },
  },
  {
    id: "sil-std-sebagian-negatif",
    generate: () => {
      const s = pick(SCENARIOS);
      const correct = `Sebagian yang ${s.d} ${s.negA}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Semua yang ${s.d} ${s.negA}.`,
        `Semua yang ${s.d} adalah ${s.a}.`,
        `Sebagian ${s.a} ${s.negB}.`,
      ]);
      return {
        templateId: "sil-std-sebagian-negatif",
        topicLabel: "Silogisme · Sebagian Negatif",
        prompt: `Semua ${s.a} pasti ${s.b}. Sebagian yang ${s.d} ternyata ${s.negB}. Kesimpulan yang sah adalah ...`,
        options,
        correctKey,
        explanation: `Karena seluruh A berada di dalam B, maka sebagian D yang tidak termasuk B pasti tidak mungkin termasuk A ("${correct}").`,
      };
    },
  },
  {
    id: "sil-std-modus-tollens-proses",
    generate: () => {
      const sc = pick([
        {
          obj: "tas produksi",
          proc: "melewati proses penjahitan dan finishing",
          check: "dilakukan pengecekan kualitas",
          item: "Tas yang diproduksi hari ini",
          notCheck: "belum dicek kualitasnya",
          ans: "Tas yang diproduksi hari ini belum melewati proses penjahitan dan finishing.",
          wrong1: "Tas yang diproduksi hari ini sudah melewati tahap finishing.",
          wrong2: "Sebagian tas yang belum dicek kualitasnya sudah siap kirim.",
          wrong3: "Tas yang diproduksi hari ini hanya melewati proses penjahitan.",
        },
        {
          obj: "berkas pelamar",
          proc: "lolos seleksi administrasi",
          check: "menerima kartu ujian SKD",
          item: "Berkas milik Rina",
          notCheck: "belum menerima kartu ujian SKD",
          ans: "Berkas milik Rina belum lolos seleksi administrasi.",
          wrong1: "Berkas milik Rina pasti sedang dicetak kartu ujiannya.",
          wrong2: "Rina pasti tetap mengikuti ujian SKD gelombang kedua.",
          wrong3: "Sebagian berkas yang belum mendapat kartu ujian sudah lolos administrasi.",
        },
        {
          obj: "produk pangan",
          proc: "lulus uji laboratorium BPOM",
          check: "ditempeli label izin edar resmi",
          item: "Sampel produk kemasan X",
          notCheck: "belum memiliki label izin edar resmi",
          ans: "Sampel produk kemasan X belum lulus uji laboratorium BPOM.",
          wrong1: "Sampel produk kemasan X sudah lulus uji laboratorium namun kehabisan label.",
          wrong2: "Produk kemasan X boleh diedarkan secara terbatas.",
          wrong3: "Semua produk yang belum berlabel sudah diuji ulang.",
        },
        {
          obj: "laporan anggaran",
          proc: "selesai direviu inspektorat",
          check: "memperoleh tanda tangan pengesahan",
          item: "Laporan anggaran triwulan III",
          notCheck: "belum memperoleh tanda tangan pengesahan",
          ans: "Laporan anggaran triwulan III belum selesai direviu inspektorat.",
          wrong1: "Laporan anggaran triwulan III sudah selesai direviu inspektorat.",
          wrong2: "Laporan anggaran triwulan III pasti ditolak permanen.",
          wrong3: "Sebagian laporan yang belum disahkan sudah selesai direviu.",
        },
        {
          obj: "peserta pelatihan",
          proc: "menyelesaikan seluruh modul wajib",
          check: "diterbitkan sertifikat kelulusan",
          item: "Dodi",
          notCheck: "belum diterbitkan sertifikat kelulusan",
          ans: "Dodi belum menyelesaikan seluruh modul wajib.",
          wrong1: "Dodi sudah menyelesaikan seluruh modul wajib namun sertifikatnya hilang.",
          wrong2: "Dodi pasti tidak mengikuti pelatihan sejak awal.",
          wrong3: "Dodi telah lulus dengan nilai minimum.",
        },
      ]);
      const { options, correctKey } = buildFourOptions(sc.ans, [
        sc.wrong1,
        sc.wrong2,
        sc.wrong3,
      ]);
      return {
        templateId: "sil-std-modus-tollens-proses",
        topicLabel: "Silogisme · Modus Tollens",
        prompt: `Semua ${sc.obj} yang sudah ${sc.proc} pasti ${sc.check}. ${sc.item} ${sc.notCheck}. Berdasarkan kedua pernyataan tersebut, simpulan yang tepat adalah ...`,
        options,
        correctKey,
        explanation: `Gunakan Modus Tollens: P → Q dan ¬Q, maka ¬P. Karena ${sc.item.toLowerCase()} ${sc.notCheck}, maka simpulan pastinya adalah "${sc.ans}".`,
      };
    },
  },
];

const HOTS_TEMPLATES: SilogismeTemplate[] = [
  {
    id: "sil-hots-rantai-4-tollens",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const correct = `${s.ctx}, ${s.negP}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${s.ctx}, ${s.p}.`,
        `${s.ctx}, ${s.q}.`,
        `${s.ctx}, ${s.r}.`,
        "Tidak dapat ditarik kesimpulan yang pasti.",
      ]);
      return {
        templateId: "sil-hots-rantai-4-tollens",
        topicLabel: "Silogisme · Rantai 4 Premis",
        prompt: `Jika ${s.p}, maka ${s.q}. Jika ${s.q}, maka ${s.r}. Jika ${s.r}, maka ${s.s}. ${s.ctx}, ${s.negS}. Kesimpulan yang paling tepat adalah ...`,
        options,
        correctKey,
        explanation: `Rantai P → Q → R → S menghasilkan P → S. Karena ~S terjadi, menurut Modus Tollens berlaku ~P ("${correct}").`,
      };
    },
  },
  {
    id: "sil-hots-demorgan-implikasi",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const d = pick(DEMORGAN_SCENARIOS);
      const correct = `${s.p[0].toUpperCase()}${s.p.slice(1)}, namun ada ${d.subject} yang ${d.negX} atau ${d.negY}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Jika ${s.negP}, maka tidak ada ${d.subject} yang ${d.x} dan ${d.y}.`,
        `${s.p[0].toUpperCase()}${s.p.slice(1)}, namun semua ${d.subject} ${d.negX} dan ${d.negY}.`,
        `Jika ${s.p}, maka ada ${d.subject} yang ${d.negX} dan ${d.negY}.`,
      ]);
      return {
        templateId: "sil-hots-demorgan-implikasi",
        topicLabel: "Silogisme · Negasi Majemuk",
        prompt: `Negasi yang sah dari pernyataan "Jika ${s.p}, maka semua ${d.subject} ${d.x} dan ${d.y}" adalah ...`,
        options,
        correctKey,
        explanation: `Gunakan hukum ~(P → Q) ≡ P ∧ ~Q, lalu terapkan De Morgan pada ~[Semua (X ∧ Y)] ≡ Ada (~X ∨ ~Y): "${correct}".`,
      };
    },
  },
  {
    id: "sil-hots-kuantor-3premis",
    generate: () => {
      const s = pick(SCENARIOS);
      const correct = `Sebagian yang ${s.d} ${s.negC}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Semua yang ${s.d} ${s.negC}.`,
        `Sebagian yang ${s.c} adalah ${s.a}.`,
        `Semua yang ${s.b} juga ${s.d}.`,
      ]);
      return {
        templateId: "sil-hots-kuantor-3premis",
        topicLabel: "Silogisme · Kuantor 3 Premis",
        prompt: `Semua ${s.a} pasti ${s.b}. Tidak ada yang ${s.b} yang ${s.c}. Sebagian yang ${s.d} adalah ${s.a}. Kesimpulan yang valid adalah ...`,
        options,
        correctKey,
        explanation: `Sebagian D termasuk A → termasuk B → karena tidak ada B yang C, maka sebagian D pasti bukan C ("${correct}").`,
      };
    },
  },
  {
    id: "sil-hots-disjungsi-implikasi",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const correct = `${s.ctx}, ${s.negP}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${s.ctx}, ${s.p}.`,
        `${s.ctx}, ${s.q}.`,
        "Tidak dapat ditarik kesimpulan yang pasti.",
      ]);
      return {
        templateId: "sil-hots-disjungsi-implikasi",
        topicLabel: "Silogisme · Disjungsi & Implikasi",
        prompt: `Jika ${s.p}, maka ${s.q}. ${s.negQ[0].toUpperCase()}${s.negQ.slice(1)} atau ${s.r}. ${s.ctx}, ${s.negR}. Kesimpulan yang sah adalah ...`,
        options,
        correctKey,
        explanation: `Dari (~Q ∨ R) dan ~R (Silogisme Disjungtif) diperoleh ~Q. Digabung dengan P → Q (Modus Tollens) menghasilkan ~P ("${correct}").`,
      };
    },
  },
  {
    id: "sil-hots-jebakan-tidak-sah",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const isAffirmConsequent = Math.random() < 0.5;
      const fact = isAffirmConsequent ? s.r : s.negP;
      const correct = `Tidak dapat dipastikan apakah ${s.p} atau tidak.`;
      const altDistractor = isAffirmConsequent
        ? `${s.ctx}, ${s.p} pasti terjadi.`
        : `${s.ctx}, ${s.negR} pasti terjadi.`;
      const { options, correctKey } = buildFourOptions(correct, [
        altDistractor,
        `${s.ctx}, ${s.q} pasti terjadi.`,
        `${s.ctx}, ${s.negQ} pasti terjadi.`,
      ]);
      return {
        templateId: "sil-hots-jebakan-tidak-sah",
        topicLabel: "Silogisme · Analisis Validitas",
        prompt: `Jika ${s.p}, maka ${s.q}. Jika ${s.q}, maka ${s.r}. ${s.ctx}, ${fact}. Kesimpulan yang paling tepat berdasarkan logika formal adalah ...`,
        options,
        correctKey,
        explanation: isAffirmConsequent
          ? `Jebakan afirmasi konsekuen: dari P → R dan terjadinya R, kita tidak bisa menyimpulkan P pasti terjadi (mungkin ada sebab lain).`
          : `Jebakan ingkaran anteseden: dari P → R dan terjadinya ~P, kita tidak bisa menyimpulkan ~R pasti terjadi.`,
      };
    },
  },
  {
    id: "sil-hots-kuantor-negasi-kompleks",
    generate: () => {
      const s = pick(SCENARIOS);
      const correct = `Sebagian yang ${s.d} ${s.negA}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Semua yang ${s.d} ${s.negA}.`,
        `Semua yang ${s.a} pasti ${s.d}.`,
        `Sebagian yang ${s.a} ${s.negC}.`,
      ]);
      return {
        templateId: "sil-hots-kuantor-negasi-kompleks",
        topicLabel: "Silogisme · Rantai Kuantor & Negasi",
        prompt: `Semua ${s.a} pasti ${s.b}. Semua yang ${s.b} pasti ${s.c}. Sebagian yang ${s.d} ternyata ${s.negC}. Kesimpulan yang sah adalah ...`,
        options,
        correctKey,
        explanation: `Dari A → B → C diperoleh semua A pasti C. Sebagian D bukan C, sehingga bagian D tersebut pasti bukan A ("${correct}").`,
      };
    },
  },
  {
    id: "sil-hots-dilema-konstruktif",
    generate: () => {
      const d = pick(DILEMMA_SCENARIOS);
      const correct = `${d.ctx}, ${d.q} atau ${d.s}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${d.ctx}, ${d.q} dan ${d.s} sekaligus pasti terjadi.`,
        `${d.ctx}, ${d.negQ} dan ${d.negS}.`,
        "Tidak dapat ditarik kesimpulan apa pun.",
      ]);
      return {
        templateId: "sil-hots-dilema-konstruktif",
        topicLabel: "Silogisme · Dilema Konstruktif",
        prompt: `Jika ${d.p}, maka ${d.q}. Jika ${d.r}, maka ${d.s}. ${d.ctx}, ${d.p} atau ${d.r}. Kesimpulan yang sah adalah ...`,
        options,
        correctKey,
        explanation: `Kaidah Dilema Konstruktif: (P → Q) ∧ (R → S) ∧ (P ∨ R) ⇒ (Q ∨ S). Tidak otomatis keduanya terjadi bersamaan.`,
      };
    },
  },
  {
    id: "sil-hots-bikondisional",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const negateFirst = Math.random() < 0.5;
      const fact = negateFirst ? s.negP : s.negQ;
      const correct = negateFirst ? `${s.ctx}, ${s.negQ}.` : `${s.ctx}, ${s.negP}.`;
      const wrong1 = negateFirst ? `${s.ctx}, ${s.q}.` : `${s.ctx}, ${s.p}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        wrong1,
        "Tidak dapat dipastikan karena hanya syarat cukup.",
        `${s.ctx}, keduanya tetap terjadi.`,
      ]);
      return {
        templateId: "sil-hots-bikondisional",
        topicLabel: "Silogisme · Bikondisional (↔)",
        prompt: `Suatu kebijakan menetapkan: "${s.p} jika dan hanya jika ${s.q}." ${s.ctx}, ${fact}. Kesimpulan yang paling tepat adalah ...`,
        options,
        correctKey,
        explanation: `Bikondisional (P ↔ Q) berlaku dua arah (P → Q sekaligus Q → P). Karena itu ~P memastikan ~Q, dan ~Q juga memastikan ~P.`,
      };
    },
  },
  {
    id: "sil-hots-hanya-jika-jebakan",
    generate: () => {
      const s = pick(IMPL_SCENARIOS);
      const isValidTollens = Math.random() < 0.5;
      if (isValidTollens) {
        const correct = `${s.ctx}, ${s.negP}.`;
        const { options, correctKey } = buildFourOptions(correct, [
          `${s.ctx}, ${s.p}.`,
          `${s.ctx}, ${s.q}.`,
          "Tidak dapat dipastikan apakah hal pertama terjadi.",
        ]);
        return {
          templateId: "sil-hots-hanya-jika-jebakan",
          topicLabel: "Silogisme · Jebakan 'Hanya Jika'",
          prompt: `Diketahui: "${s.p} hanya jika ${s.q}." ${s.ctx}, ${s.negQ}. Kesimpulan yang sah adalah ...`,
          options,
          correctKey,
          explanation: `Kalimat "P hanya jika Q" setara dengan implikasi P → Q (bukan Q → P). Karena terjadi ~Q, dengan Modus Tollens diperoleh ~P.`,
        };
      }
      const correct = `Tidak dapat dipastikan apakah ${s.p} atau tidak.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `${s.ctx}, ${s.p} pasti terjadi.`,
        `${s.ctx}, ${s.negP} pasti terjadi.`,
        `${s.ctx}, ${s.negQ} akan menyusul.`,
      ]);
      return {
        templateId: "sil-hots-hanya-jika-jebakan",
        topicLabel: "Silogisme · Jebakan 'Hanya Jika'",
        prompt: `Diketahui: "${s.p} hanya jika ${s.q}." ${s.ctx}, ${s.q}. Kesimpulan yang paling tepat adalah ...`,
        options,
        correctKey,
        explanation: `"P hanya jika Q" berarti P → Q (Q adalah syarat perlu, bukan syarat cukup). Mengetahui Q terjadi tidak otomatis memastikan P terjadi.`,
      };
    },
  },
  {
    id: "sil-hots-sebagian-rantai-3",
    generate: () => {
      const s = pick(SCENARIOS);
      const correct = `Sebagian yang ${s.d} pasti ${s.c}.`;
      const { options, correctKey } = buildFourOptions(correct, [
        `Semua yang ${s.d} pasti ${s.c}.`,
        `Sebagian yang ${s.d} ${s.negC}.`,
        `Semua yang ${s.c} pasti ${s.d}.`,
      ]);
      return {
        templateId: "sil-hots-sebagian-rantai-3",
        topicLabel: "Silogisme · Rantai 3 Premis Campuran",
        prompt: `Sebagian yang ${s.d} adalah ${s.a}. Semua ${s.a} pasti ${s.b}. Tidak ada yang ${s.b} yang ${s.negC}. Kesimpulan yang sah adalah ...`,
        options,
        correctKey,
        explanation: `"Tidak ada B yang bukan C" setara dengan "Semua B pasti C". Rantai premis: sebagian D → A → B → C, sehingga "${correct}".`,
      };
    },
  },
  {
    id: "sil-hots-evaluasi-dua-argumen",
    generate: () => {
      const sc = pick([
        {
          a1: "Digitalisasi antrean rumah sakit dapat mengurangi waktu tunggu pasien karena pasien memperoleh jadwal kedatangan sebelum tiba di lokasi.",
          a2: "Efektivitas antrean digital tetap bergantung pada ketersediaan jaringan internet dan pendampingan bagi pasien lanjut usia.",
          ans: "Argumen 2 tidak membantah Argumen 1, melainkan menambahkan syarat pendukung agar manfaatnya optimal.",
          w1: "Argumen 1 dan Argumen 2 saling bertentangan secara langsung.",
          w2: "Argumen 2 membuktikan bahwa digitalisasi antrean selalu gagal diterapkan.",
          w3: "Argumen 1 menyatakan bahwa pasien lanjut usia tidak memerlukan jadwal kedatangan.",
          exp: "Argumen 1 menjelaskan manfaat digitalisasi, sedangkan Argumen 2 menyebutkan faktor syarat pelaksanaannya. Keduanya tidak bertentangan, justru saling melengkapi.",
        },
        {
          a1: "Penambahan jalur sepeda dapat mengurangi kemacetan kota apabila sebagian pengguna kendaraan pribadi beralih menggunakan sepeda.",
          a2: "Pembangunan jalur sepeda selalu menurunkan kemacetan di seluruh kota tanpa memandang kebiasaan transportasi warganya.",
          ans: "Argumen 2 mengabaikan syarat bersyarat yang diajukan Argumen 1 sehingga keduanya bertentangan dalam cakupan klaim.",
          w1: "Argumen 1 dan Argumen 2 memiliki kekuatan pembuktian dan syarat yang identik.",
          w2: "Argumen 1 memperkuat klaim mutlak pada Argumen 2.",
          w3: "Kedua argumen sama-sama menyatakan jalur sepeda tidak berguna.",
          exp: "Argumen 1 bersyarat ('apabila warga beralih'), sedangkan Argumen 2 membuat klaim mutlak ('selalu tanpa memandang kebiasaan'). Perbedaan klaim ini menimbulkan pertentangan logis.",
        },
        {
          a1: "Pelatihan keamanan siber dapat menekan risiko kebocoran data akibat kelalaian pegawai dalam membuka surel mencurigakan.",
          a2: "Penerapan autentikasi dua faktor juga penting untuk melindungi akun kedinasan meskipun kata sandi pegawai bocor.",
          ans: "Kedua argumen saling melengkapi karena membahas dua lapisan perlindungan yang berbeda.",
          w1: "Argumen 2 membantah manfaat pelatihan keamanan siber pada Argumen 1.",
          w2: "Argumen 1 menyimpulkan autentikasi dua faktor tidak diperlukan lagi.",
          w3: "Kedua argumen saling bertentangan karena berbeda istilah teknis.",
          exp: "Argumen 1 menekankan aspek kompetensi manusia, sementara Argumen 2 menekankan perlindungan teknis akun. Keduanya saling melengkapi.",
        },
        {
          a1: "Penambahan jumlah petugas loket front office akan mempercepat waktu tunggu pemohon di ruang pelayanan publik.",
          a2: "Kecepatan layanan publik tidak hanya ditentukan oleh jumlah petugas, tetapi juga oleh penyederhanaan prosedur dan kesiapan sistem digital.",
          ans: "Argumen 2 memperluas sudut pandang Argumen 1 dengan menegaskan adanya faktor lain yang turut memengaruhi hasil.",
          w1: "Argumen 2 menyatakan penambahan petugas selalu memperlambat layanan.",
          w2: "Argumen 1 dan Argumen 2 sama-sama menolak penggunaan sistem digital.",
          w3: "Argumen 1 secara tegas melarang penyederhanaan prosedur layanan.",
          exp: "Argumen 2 tidak meniadakan peran jumlah petugas ('tidak hanya ditentukan oleh...'), melainkan menekankan faktor tambahan agar layanan benar-benar cepat.",
        },
      ]);
      const { options, correctKey } = buildFourOptions(sc.ans, [sc.w1, sc.w2, sc.w3]);
      return {
        templateId: "sil-hots-evaluasi-dua-argumen",
        topicLabel: "Penalaran Logis · Evaluasi Dua Argumen",
        prompt: `Argumen 1: ${sc.a1}\nArgumen 2: ${sc.a2}\nPernyataan evaluasi yang paling tepat adalah ...`,
        options,
        correctKey,
        explanation: sc.exp,
      };
    },
  },
];

export function generateSilogismeQuestion(
  difficulty: "standard" | "hots",
  recentIds: string[] = []
): ProceduralQuestionBase {
  const pool = difficulty === "standard" ? STANDARD_TEMPLATES : HOTS_TEMPLATES;
  const tpl = pickTemplate(pool, recentIds);
  return tpl.generate();
}

export const SILOGISME_TEMPLATE_META: { id: string; difficulty: "standard" | "hots" }[] = [
  ...STANDARD_TEMPLATES.map((t) => ({ id: t.id, difficulty: "standard" as const })),
  ...HOTS_TEMPLATES.map((t) => ({ id: t.id, difficulty: "hots" as const })),
];

export function generateSilogismeByTemplateId(templateId: string): ProceduralQuestionBase | null {
  const tpl = [...STANDARD_TEMPLATES, ...HOTS_TEMPLATES].find((t) => t.id === templateId);
  return tpl ? tpl.generate() : null;
}
