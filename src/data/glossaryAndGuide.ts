export interface GlossaryItem {
  istilah: string;
  kategori: 'Terminologi Inti KAK' | 'Status Zona & Geofence' | 'Indikator & Densitas' | 'Kualitas & Moda';
  definisi_operasional: string;
  perbedaan_kunci: string;
  contoh_konkret: string;
  rumus_atau_aturan?: string;
}

export const GLOSSARY_ITEMS: GlossaryItem[] = [
  {
    istilah: 'Gerak Teknis',
    kategori: 'Terminologi Inti KAK',
    definisi_operasional:
      'Perubahan estimasi posisi antarobservasi yang dapat terjadi akibat handover BTS, cell reselection, atau noise sinyal tanpa perpindahan fisik perangkat.',
    perbedaan_kunci:
      'BUKAN segmen pergerakan dan BUKAN perjalanan. Tidak menambah stok ENTRY/EXIT maupun OD.',
    contoh_konkret:
      'Perangkat diam di rumah di Jakarta, namun berpindah dari Cell-101 ke Cell-102 sejauh 280 m dengan radius ketidakpastian u = 450 m.',
    rumus_atau_aturan: 'Δd ≤ (u₁ + u₂) atau pola ping-pong antar menara BTS dalam jendela singkat.',
  },
  {
    istilah: 'Pergerakan (Segmen)',
    kategori: 'Terminologi Inti KAK',
    definisi_operasional:
      'Perpindahan fisik terverifikasi antara dua lokasi berurutan yang lolos uji jarak minimum, batas ketidakpastian, dan ambang kecepatan wajar.',
    perbedaan_kunci:
      'Satu perjalanan (trip) dapat tersusun atas beberapa segmen pergerakan (misal transit B, C, D).',
    contoh_konkret:
      'Segmen Bekasi (A) → Kab. Bekasi (B) pukul 07.00–08.00 merupakan 1 segmen fisik.',
    rumus_atau_aturan: 'Δd ≥ jarak_fisik_min dan v = Δd / Δt ≤ 1.000 km/jam.',
  },
  {
    istilah: 'Perjalanan (Trip)',
    kategori: 'Terminologi Inti KAK',
    definisi_operasional:
      'Perpindahan satu arah antar lokasi aktivitas yang valid; dapat terdiri atas satu atau beberapa segmen maupun pergantian moda.',
    perbedaan_kunci:
      'Titik transit singkat (10–15 menit) tidak dipecah menjadi tujuan trip baru, melainkan digabung menjadi 1 trip utuh.',
    contoh_konkret:
      'Rute A → B (transit) → C (transit) → D (transit) → E (tinggal 4 jam) dihitung sebagai 4 segmen fisik tetapi 1 Perjalanan (Trip) A→E.',
    rumus_atau_aturan: 'Tujuan akhir memenuhi batas waktu tinggal minimal (STL).',
  },
  {
    istilah: 'PERGERAKAN (Kontraktual)',
    kategori: 'Terminologi Inti KAK',
    definisi_operasional:
      'Satuan tabulasi resmi pelaporan: perjalanan OD antarkabupaten/kota yang memenuhi syarat STL dan cakupan, bukan jumlah segmen teknis.',
    perbedaan_kunci:
      'Harus melintasi batas kabupaten/kota yang berbeda DAN lolos syarat STL (3 jam intraprovinsi / 6 jam antarprovinsi).',
    contoh_konkret:
      'Dwell 4 jam di Kota Bandung: lolos PERGERAKAN kontraktual jika berasal dari Bekasi (intraprovinsi Jabar, STL 3 jam), tetapi BELUM lolos jika berasal dari DKI Jakarta (antarprovinsi, STL 6 jam).',
    rumus_atau_aturan: 'Origin_KabKota ≠ Dest_KabKota AND Dwell_Tujuan ≥ STL_Cakupan.',
  },
  {
    istilah: 'Orang / Perangkat (Token)',
    kategori: 'Terminologi Inti KAK',
    definisi_operasional:
      'Token pelanggan unik merepresentasikan 1 perangkat/SIM dalam data pengamatan, bukan otomatis 1 individu manusia unik.',
    perbedaan_kunci:
      'Estimasi jumlah orang adalah fitur opsional dan memerlukan kalibrasi bobot ekspansi per operator serta koreksi multi-SIM, bukan faktor arbitrer.',
    contoh_konkret:
      'Seseorang yang membawa 2 ponsel aktif menghasilkan 2 token unik. Jangan menjumlahkan orang unik harian menjadi orang unik periode.',
    rumus_atau_aturan: 'Estimasi Orang = Σ (Token_op × Bobot_op × Koreksi_MultiSIM).',
  },
  {
    istilah: 'Homebase / OD Aktual',
    kategori: 'Terminologi Inti KAK',
    definisi_operasional:
      'Homebase adalah zona domisili perangkat yang dievaluasi 3 bulan sebelum periode pemantauan. OD aktual adalah pasangan asal–tujuan aktivitas nyata.',
    perbedaan_kunci:
      'Perjalanan OD aktual tidak selalu berawal dari homebase rumah (misal perjalanan lanjutan dari kota singgah).',
    contoh_konkret:
      'Pemudik ber-homebase Jakarta yang menginap 2 hari di Bandung lalu pergi ke Yogyakarta memiliki OD kedua Bandung → Yogyakarta.',
  },
  {
    istilah: 'Mesin Status Zona (ENTRY / EXIT / STAY / INITIAL_PRESENT)',
    kategori: 'Status Zona & Geofence',
    definisi_operasional:
      'Mesin status untuk mencatat keberadaan token terhadap zona administratif: OUTSIDE→INSIDE = ENTRY, INSIDE→OUTSIDE = EXIT, INSIDE→INSIDE = STAY.',
    perbedaan_kunci:
      'Observasi pertama yang langsung berada di dalam zona dicatat INITIAL_PRESENT (bukan ENTRY). Status UNKNOWN/AMBIGUOUS tidak boleh memaksakan ENTRY/EXIT.',
    contoh_konkret:
      'Perubahan langsung A → B mencatat EXIT A dan ENTRY B diestimasi pada titik tengah waktu antarobservasi.',
    rumus_atau_aturan: 'Lingkaran simpul: pasti di dalam jika d + u ≤ r; pasti di luar jika d − u > r; lainnya AMBIGU.',
  },
  {
    istilah: 'Stok N(z,t) & Rekonsiliasi Stok',
    kategori: 'Indikator & Densitas',
    definisi_operasional:
      'Jumlah token unik berstatus INSIDE di zona z pada snapshot waktu t dengan batas usia observasi (TTL). Token yang melewati TTL berubah menjadi UNKNOWN.',
    perbedaan_kunci:
      'Kedaluwarsa TTL dan inisialisasi dicatat sebagai koreksi status sehingga arus bersih event (E − X) tetap terpisah dari perubahan stok akibat TTL.',
    contoh_konkret:
      'Zona A (2 km²): stok awal 100 + entry 30 − exit 10 = 120 token (60/km²). Jika 5 token kedaluwarsa TTL, stok akhir = 115 (57,5/km²) namun arus bersih tetap +20.',
    rumus_atau_aturan: 'N_akhir = N_awal + E − X + Koreksi_Status; Densitas ρ(z,t) = N(z,t) / A(z).',
  },
  {
    istilah: 'Dwell Time & Gap Sinyal',
    kategori: 'Kualitas & Moda',
    definisi_operasional:
      'Dwell adalah estimasi durasi tinggal berdasarkan bukti observasi terkonfirmasi di zona yang sama. Gap sinyal adalah jeda panjang tanpa data observasi.',
    perbedaan_kunci:
      'Gap sinyal panjang BUKAN bukti tinggal; durasi gap tidak otomatis dijumlahkan ke dwell tujuan.',
    contoh_konkret:
      'Token terakhir terlihat pukul 07.25 lalu muncul lagi pukul 11.25 (gap 4 jam): dicatat GAP_SINYAL dan tidak dipaksakan lolos STL 3 jam.',
  },
  {
    istilah: 'Kunjungan Simpul & Inferensi Moda',
    kategori: 'Kualitas & Moda',
    definisi_operasional:
      'Kunjungan simpul membutuhkan bukti masuk–tinggal–keluar dan konsistensi lintasan. Moda disimpulkan dari kecepatan, jaringan, simpul, dan skor kualitas.',
    perbedaan_kunci:
      'Dwell simpul (menit) berbeda dari STL tujuan (jam). Jika bukti tidak memadai, segmen diberi label UNKNOWN / ROAD_UNKNOWN / AMBIGUOUS_NODE dan tetap dihitung pada share moda.',
    contoh_konkret:
      'Kecepatan 456 km/jam antara Bandara Soetta (2000 m) dan Radin Inten II → PESAWAT. Kecepatan 186 km/jam lewat Halim–Padalarang → KA_CEPAT.',
  },
];

export const FORMULAS_REFERENCE = [
  {
    judul: 'Jarak Geodesik (Haversine)',
    rumus: 'a = sin²(Δφ/2) + cos φ₁ · cos φ₂ · sin²(Δλ/2);   d = 2R · asin(√a),   R = 6.371 km',
    catatan: 'Seluruh sudut φ (lintang) dan λ (bujur) dikonversi ke radian sebelum perhitungan.',
  },
  {
    judul: 'Durasi & Kecepatan Antarobservasi',
    rumus: 'Δt = (t₂ − t₁) jam;   v = d / Δt (km/jam) untuk Δt > 0',
    catatan: 'Flag investigasi otomatis aktif jika v > 1.000 km/jam. Kecepatan segmen bergerak dipisah dari kecepatan rata-rata trip.',
  },
  {
    judul: 'Evaluasi Geofence Lingkaran & Ketidakpastian',
    rumus: 'Pasti Dalam: d + u ≤ r  |  Pasti Luar: d − u > r  |  Ambigu: lainnya  |  Luas = π(r/1000)² km²',
    catatan: 'd = jarak pusat simpul (m), u = akurasi horizontal (m), r = radius simpul (m).',
  },
  {
    judul: 'Densitas & Rekonsiliasi Stok Zona',
    rumus: 'ρ(z,t) = N(z,t) / A(z)   [token/km²]  |  N_akhir = N_awal + E − X + Koreksi_Status',
    catatan: 'Densitas rata-rata = Σ[N(z,tᵢ) × Δtᵢ] / [A(z) × ΣΔtᵢ].',
  },
];

export const MODE_MATRIX_REV02 = [
  {
    moda: 'Pesawat',
    kecepatan: '300 – 850 km/jam',
    bukti: 'Pasangan bandara, jadwal, gap penerbangan; Halim 250 m, Soekarno-Hatta 2.000 m',
  },
  {
    moda: 'KA Antarkota / KA Cepat',
    kecepatan: '40 – 100 / 150 – 250 km/jam',
    bukti: 'Koridor rel, jadwal perjalanan, geofence stasiun 150 m / 200 m',
  },
  {
    moda: 'KA Perkotaan (KRL)',
    kecepatan: '15 – 55 km/jam',
    bukti: 'Urutan stasiun rel perkotaan; radius 100 m',
  },
  {
    moda: 'Kapal Laut / Feri',
    kecepatan: '15 – 40 / 10 – 30 km/jam',
    bukti: 'Lintasan air & jadwal pelayaran; Pelabuhan Bakauheni & Merak 750 m',
  },
  {
    moda: 'Bus / Mobil / Motor',
    kecepatan: '20 – 75 / 15 – 90 / 10 – 60 km/jam',
    bukti: 'Jaringan jalan arteri/tol; Terminal Tipe A 200 m, Tipe B 100 m',
  },
];

export const USER_GUIDE_STEPS = [
  {
    langkah: '01',
    judul: 'Pilih Skenario KAK atau Generator Sintetis',
    aksi: 'Buka tab "Peta & Simulasi" dan pilih salah satu skenario uji KAK (misal U01 A→E atau U07 Multimoda) di panel kiri, atau atur seed, jumlah token, dan tingkat noise untuk data sintetis baru.',
    hasil: 'Sistem langsung menjalankan 7 tahap pemrosesan MPD secara deterministik dan memetakan zona, simpul, serta jejak pergerakan pada peta GIS.',
  },
  {
    langkah: '02',
    judul: 'Putar Timeline Waktu & Inspeksi Layer GIS',
    aksi: 'Gunakan kontrol Play/Pause/Step di bawah peta untuk memantau perpindahan token per waktu lokal (WIB). Aktifkan/nonaktifkan layer Heatmap Densitas, Geofence Simpul, Ring Ketidakpastian (u), atau Jaringan Koridor.',
    hasil: 'Anda dapat melihat perbedaan visual antara titik ping handover (garis putus-putus amber) vs segmen fisik valid (garis tegas berwarna moda) dan lingkaran akurasi u.',
  },
  {
    langkah: '03',
    judul: 'Telusuri Alasan Keputusan di Log Audit',
    aksi: 'Klik marker atau buka tabel "Log Audit Event", "Segmen Fisik", dan "Trip & PERGERAKAN" di bawah peta. Gunakan pencarian atau filter token untuk menelusuri jejak satu perangkat.',
    hasil: 'Setiap baris menampilkan jarak geodesik Haversine, Δt, kecepatan, transisi status zona, dan alasan keputusan yang dapat dipertanggungjawabkan.',
  },
  {
    langkah: '04',
    judul: 'Uji Sensitivitas Parameter di Mesin Aturan',
    aksi: 'Buka tab "Mesin Aturan", ubah STL (3/6 jam), TTL observasi, buffer histeresis batas, atau konfirmasi berulang (k), lalu simpan sebagai versi konfigurasi baru.',
    hasil: 'Anda dapat melihat dampak langsung perubahan aturan terhadap jumlah PERGERAKAN kontraktual, densitas zona, dan redaman ping-pong batas.',
  },
  {
    langkah: '05',
    judul: 'Verifikasi Uji KAK (U01–U07) & Ekspor Laporan',
    aksi: 'Buka tab "Uji KAK (U01–U07)" untuk mengecek kecocokan mesin terhadap ground truth KAK, lalu klik "Ekspor Data" di pojok kanan atas untuk mengunduh CSV/JSON lengkap dengan metadata.',
    hasil: 'Seluruh tabel event, segmen, trip, kunjungan simpul, agregat zona, dan matriks OD siap diaudit dan dilaporkan.',
  },
];
