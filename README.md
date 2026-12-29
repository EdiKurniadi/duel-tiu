# Duel TIU Instansi

Game duel 1v1 persiapan **TIU SKD CPNS** dengan mekanik cepat ala *Smartest Country* dan palet warna khas **lesinaja.id**. Pemain memilih **Kementerian atau Lembaga Pusat** (mengacu struktur Kabinet Merah Putih & LPNK/Lembaga Negara peserta SSCASN) lalu bertanding menjawab 5 soal TIU untuk menaikkan Elo pribadi dan Elo instansi.

## Fitur Utama

- **Tanpa Login (Guest Otomatis):** Profil, nickname, instansi pilihan, statistik, tantangan harian, dan riwayat duel tersimpan otomatis di `localStorage`.
- **23 Kementerian & Lembaga Pusat SSCASN (CASN Nasional 2026):** Lengkap dengan **logo resmi** yang dibundel lokal di `public/logos/` (14 Kementerian + 9 Lembaga), pencarian cepat, dan filter `Semua` / `Kementerian` / `Lembaga`.
- **2 Format Duel (5 soal, semua topik TIU):**
  - **Standard (Reguler):** Maksimal **45 detik/soal**
  - **HOTS:** Maksimal **90 detik/soal**, **bonus +50% Elo** saat menang
- **8 Pilihan Topik TIU:** Campuran TIU, Hitung Cepat, Deret & Pola, Perbandingan, Silogisme, Figural (SVG), Penalaran Analitis, dan Soal Cerita.
- **Dual Elo System:** Elo Pribadi (mulai `1200`, `K=32`) & Elo Instansi (berpusat di `1500`, `K=8`).
- **Lawan Acak (Ranked) & Lawan Teman (Unranked):**
  - Ranked melawan rival simulasi realistis dengan status jawab real-time.
  - Unranked menggunakan **tautan / kode tantangan ber-seed** sehingga kedua pemain mengerjakan **5 soal yang persis sama**.
- **Pengaturan Display:** Kurangi animasi, Kartu soal gelap/terang, dan Efek suara (Web Audio API).
- **Pembahasan Lengkap:** Mendukung rumus matematika (KaTeX) dan gambar figural SVG.

## Menjalankan di Lokal

```bash
npm install
npm run dev
```

## Build Produksi

```bash
npm run build
npm run preview
```

## Upload ke Repository GitHub Baru

```bash
cd duel-tiu-instansi
git init
git add .
git commit -m "Initial commit: Duel TIU Instansi MVP"
git branch -M main
git remote add origin https://github.com/USERNAME/REPO-BARU.git
git push -u origin main
```

Deploy sangat mudah ke **Vercel**, **Netlify**, atau **Cloudflare Pages** (framework preset: `Vite`, build command: `npm run build`, output directory: `dist`).
