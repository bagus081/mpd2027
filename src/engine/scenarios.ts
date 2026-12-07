import {
  AcceptanceTestResult,
  RawEvent,
  RulesConfig,
  ScenarioPreset,
} from '../types/mpd';
import { MASTER_CORRIDORS, MASTER_NODES, MASTER_ZONES } from '../data/masterSpatial';
import { DEFAULT_RULES_CONFIG, runMPDSimulation } from '../engine/mpdEngine';

/**
 * Deterministic PRNG (Mulberry32) agar setiap simulasi dengan seed sama 100% dapat diulang
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoFromWib(dateStr: string, hour: number, minute = 0, second = 0): string {
  // dateStr: '2026-03-28' -> konversi ke UTC (WIB - 7 jam)
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hour - 7, minute, second);
  return new Date(utcMs).toISOString();
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'U01_AE',
    kode: 'U01',
    nama: 'Rute A → B → C → D → E (Transit vs Tujuan STL)',
    kategori: 'UJI_KAK',
    seed: 202601,
    ringkasan:
      '4 segmen fisik, 1 perjalanan OD A→E, 1 PERGERAKAN kontraktual (transit B, C, D tidak menjadi tujuan).',
    deskripsi_detail:
      'Mereproduksi contoh utama KAK hal. 4: Token berangkat dari Kota Bekasi (A) pukul 07.00 WIB, transit singkat di Kab. Bekasi (B 08.00–08.10), Karawang (C 09.00–09.15), Purwakarta (D 10.00–10.10), lalu tinggal terverifikasi di Kota Bandung (E 11.00–15.00, dwell 4 jam lolos STL 3 jam intraprovinsi).',
  },
  {
    id: 'U02_BATAS',
    kode: 'U02',
    nama: 'Pelintasan Batas Zona (OUT → IN → OUT)',
    kategori: 'UJI_KAK',
    seed: 202602,
    ringkasan: '1 ENTRY, 1 EXIT; stok akhir zona kembali ke stok awal.',
    deskripsi_detail:
      'Menguji mesin status zona saat token bergerak dari luar zona menuju dalam Kab. Karawang (ENTRY), menetap sementara (STAY), lalu keluar kembali (EXIT), termasuk menguji efek buffer/histeresis batas.',
  },
  {
    id: 'U03_HANDOVER',
    kode: 'U03',
    nama: 'Handover BTS Tanpa Perpindahan Fisik',
    kategori: 'UJI_KAK',
    seed: 202603,
    ringkasan: 'Gerak teknis terdeteksi (>0), namun 0 segmen valid dan 0 trip.',
    deskripsi_detail:
      'Token diam di DKI Jakarta tetapi mengalami perpindahan estimasi posisi antar menara BTS (cell_id berubah bolak-balik dalam radius ketidakpastian u). Mesin aturan memisahkannya sebagai Gerak Teknis, bukan Pergerakan fisik.',
  },
  {
    id: 'U04_GAP_AMBIGU',
    kode: 'U04',
    nama: 'Gap Sinyal Panjang & Posisi Ambigu Batas',
    kategori: 'UJI_KAK',
    seed: 202604,
    ringkasan:
      'Tidak memaksakan ENTRY/EXIT; status UNKNOWN/AMBIGUOUS dan koreksi stok tercatat.',
    deskripsi_detail:
      'Token mengalami ketidakpastian tinggi (u > jarak ke tepi batas) dan gap sinyal > 3 jam. Sesuai KAK, gap sinyal bukan bukti tinggal dan posisi ambigu tidak dipaksakan memicu perpindahan zona.',
  },
  {
    id: 'U05_DENSITAS',
    kode: 'U05',
    nama: 'Contoh Numerik Zona A: Densitas & TTL (120 → 115)',
    kategori: 'UJI_KAK',
    seed: 202605,
    ringkasan:
      'Luas 2 km², stok awal 100, entry 30, exit 10 → 120 (60/km²); dengan 5 TTL expired → 115 (57,5/km²).',
    deskripsi_detail:
      'Mereproduksi persis contoh numerik KAK hal. 3 pada Zona A dengan luas kalibrasi 2 km². Memperlihatkan pemisahan Net Flow Event (+20) dengan penurunan stok akibat kedaluwarsa observasi (TTL).',
    customZoneOverrides: {
      'ZONA-A': { luas_km2: 2.0 },
    },
    initialStockOverride: {
      'ZONA-A': 100,
    },
    customRulesOverride: {
      ttl_observasi_menit: 180,
      window_time_menit: 60,
    },
  },
  {
    id: 'U06_STL_OD',
    kode: 'U06',
    nama: 'Uji STL 3 Jam Intraprovinsi vs 6 Jam Antarprovinsi',
    kategori: 'UJI_KAK',
    seed: 202606,
    ringkasan:
      'Dwell 4 jam lolos di intraprovinsi (3 jam), namun gagal di antarprovinsi (6 jam).',
    deskripsi_detail:
      'Membandingkan dua token identik berdurasi tinggal 4 jam di tujuan: Token-1 bergerak intraprovinsi Jawa Barat (lolos STL 3 jam → sah PERGERAKAN OD), Token-2 bergerak antarprovinsi DKI Jakarta → Bandung (belum lolos STL 6 jam → tidak dihitung OD kontraktual).',
  },
  {
    id: 'U07_MULTIMODA',
    kode: 'U07',
    nama: 'Perjalanan Multimoda & Kunjungan Simpul',
    kategori: 'UJI_KAK',
    seed: 202607,
    ringkasan:
      'Segmen moda terpisah (Mobil → KRL/KA Cepat → Bus, plus Feri & Pesawat + UNKNOWN tetap dihitung).',
    deskripsi_detail:
      'Menguji inferensi moda berbasis kecepatan kandidat, simpul geofence (Soetta 2000m, Halim 250m, Bakauheni 750m, KCIC 200m, Terminal A 200m), dan koridor jaringan, termasuk segmen UNKNOWN yang tetap masuk denominator share moda.',
  },
  {
    id: 'SINTETIS_ANGLEB',
    kode: 'SIM_CUSTOM',
    nama: 'Simulasi Angkutan Lebaran Multi-Token (Generator)',
    kategori: 'SINTETIS',
    seed: 202699,
    ringkasan:
      'Dataset sintetis multi-token lintas Jakarta–Bandung–Merak–Bakauheni dengan noise, handover & gap.',
    deskripsi_detail:
      'Gunakan panel Generator Sintetis untuk mengatur jumlah token, seed, tingkat noise GPS/BTS, probabilitas handover, dan gap sinyal.',
  },
];

export interface SyntheticGeneratorOptions {
  seed: number;
  tokenCount: number;
  noiseLevelM: number;
  handoverProb: number;
  gapProb: number;
}

export function generateEventsForScenario(
  scenarioId: string,
  genOpts: SyntheticGeneratorOptions
): RawEvent[] {
  const d = '2026-03-28';

  if (scenarioId === 'U01_AE') {
    return [
      // Token tinggal di A sebelum 07:00
      {
        event_id: 'U01-01',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 6, 0),
        latitude: -6.245,
        longitude: 107.002,
        cell_id: 'BKS-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
        homebase_zona_id: 'ZONA-A',
      },
      {
        event_id: 'U01-02',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 0),
        latitude: -6.246,
        longitude: 107.003,
        cell_id: 'BKS-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
        homebase_zona_id: 'ZONA-A',
      },
      // Transit B (08.00 - 08.10)
      {
        event_id: 'U01-03',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 8, 0),
        latitude: -6.265,
        longitude: 107.145,
        cell_id: 'CKR-12',
        akurasi_horizontal_m: 45,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U01-04',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 8, 10),
        latitude: -6.266,
        longitude: 107.147,
        cell_id: 'CKR-12',
        akurasi_horizontal_m: 45,
        sumber_estimasi: 'GPS',
      },
      // Transit C (09.00 - 09.15)
      {
        event_id: 'U01-05',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 9, 0),
        latitude: -6.345,
        longitude: 107.345,
        cell_id: 'KRW-08',
        akurasi_horizontal_m: 50,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U01-06',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 9, 15),
        latitude: -6.346,
        longitude: 107.347,
        cell_id: 'KRW-08',
        akurasi_horizontal_m: 50,
        sumber_estimasi: 'GPS',
      },
      // Transit D (10.00 - 10.10)
      {
        event_id: 'U01-07',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 10, 0),
        latitude: -6.565,
        longitude: 107.435,
        cell_id: 'PWK-04',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U01-08',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 10, 10),
        latitude: -6.566,
        longitude: 107.436,
        cell_id: 'PWK-04',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'GPS',
      },
      // Tinggal terverifikasi di E (11.00 - 15.00, dwell 4 jam)
      {
        event_id: 'U01-09',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 11, 0),
        latitude: -6.912,
        longitude: 107.603,
        cell_id: 'BDG-19',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U01-10',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 12, 30),
        latitude: -6.9121,
        longitude: 107.6031,
        cell_id: 'BDG-19',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U01-11',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 14, 0),
        latitude: -6.9122,
        longitude: 107.6032,
        cell_id: 'BDG-19',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U01-12',
        token: 'TOK-AE-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 15, 0),
        latitude: -6.9122,
        longitude: 107.6032,
        cell_id: 'BDG-19',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      },
    ];
  }

  if (scenarioId === 'U02_BATAS') {
    // OUT (di luar semua zona poligon, mis. Laut Jawa / selatan Bandung -7.12, 107.60) -> IN (Kota Bandung) -> OUT
    return [
      {
        event_id: 'U02-01',
        token: 'TOK-BTS-001',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 8, 0),
        latitude: -7.12,
        longitude: 107.60,
        cell_id: 'OUT-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U02-02',
        token: 'TOK-BTS-001',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 8, 45),
        latitude: -6.92,
        longitude: 107.60,
        cell_id: 'BDG-05',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U02-03',
        token: 'TOK-BTS-001',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 9, 30),
        latitude: -6.915,
        longitude: 107.602,
        cell_id: 'BDG-05',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U02-04',
        token: 'TOK-BTS-001',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 10, 30),
        latitude: -7.14,
        longitude: 107.61,
        cell_id: 'OUT-02',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
    ];
  }

  if (scenarioId === 'U03_HANDOVER') {
    // Token diam di Jakarta Pusat, tetapi cell_id & posisi estimasi bergeser karena handover BTS (u=450m, d~280m, ping-pong)
    return [
      {
        event_id: 'U03-01',
        token: 'TOK-HND-001',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 9, 0),
        latitude: -6.200,
        longitude: 106.840,
        cell_id: 'JKT-CELL-101',
        akurasi_horizontal_m: 450,
        sumber_estimasi: 'CELL_ID',
      },
      {
        event_id: 'U03-02',
        token: 'TOK-HND-001',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 9, 3),
        latitude: -6.2022,
        longitude: 106.8418,
        cell_id: 'JKT-CELL-102',
        akurasi_horizontal_m: 500,
        sumber_estimasi: 'CELL_ID',
      },
      {
        event_id: 'U03-03',
        token: 'TOK-HND-001',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 9, 6),
        latitude: -6.2001,
        longitude: 106.8401,
        cell_id: 'JKT-CELL-101',
        akurasi_horizontal_m: 450,
        sumber_estimasi: 'CELL_ID',
      },
      {
        event_id: 'U03-04',
        token: 'TOK-HND-001',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 9, 10),
        latitude: -6.2019,
        longitude: 106.8388,
        cell_id: 'JKT-CELL-103',
        akurasi_horizontal_m: 480,
        sumber_estimasi: 'TA',
      },
      {
        event_id: 'U03-05',
        token: 'TOK-HND-001',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 9, 14),
        latitude: -6.2002,
        longitude: 106.8402,
        cell_id: 'JKT-CELL-101',
        akurasi_horizontal_m: 420,
        sumber_estimasi: 'CELL_ID',
      },
    ];
  }

  if (scenarioId === 'U04_GAP_AMBIGU') {
    return [
      // Masuk Zona A secara jelas
      {
        event_id: 'U04-01',
        token: 'TOK-GAP-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 0),
        latitude: -6.245,
        longitude: 107.005,
        cell_id: 'BKS-10',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'GPS',
      },
      // Posisi sangat dekat batas (106.9504, jarak ke tepi ~44 m) dengan akurasi u=850 m -> AMBIGU!
      {
        event_id: 'U04-02',
        token: 'TOK-GAP-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 25),
        latitude: -6.245,
        longitude: 106.9504,
        cell_id: 'BDR-99',
        akurasi_horizontal_m: 850,
        sumber_estimasi: 'CELL_ID',
      },
      // Gap sinyal panjang 4 jam (11:25 WIB) tanpa observasi antara
      {
        event_id: 'U04-03',
        token: 'TOK-GAP-001',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 11, 25),
        latitude: -6.244,
        longitude: 107.004,
        cell_id: 'BKS-10',
        akurasi_horizontal_m: 2200,
        sumber_estimasi: 'CELL_ID',
      },
    ];
  }

  if (scenarioId === 'U05_DENSITAS') {
    // Zona A: stok awal 100, entry 30, exit 10 -> 120; 5 token kedaluwarsa TTL (>180 mnt) sebelum 12:00 WIB -> 115!
    const events: RawEvent[] = [];
    let eid = 1;

    // 5 token masuk pukul 07:30 WIB dan diam tanpa ping lagi -> pada 12:00 WIB usia = 270 mnt > TTL 180 mnt -> expired!
    for (let i = 1; i <= 5; i++) {
      const tok = `TOK-ZONA-A-TTL-${i}`;
      events.push({
        event_id: `U05-${eid++}`,
        token: tok,
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 10),
        latitude: -6.22,
        longitude: 106.92, // JKT (outside Zona A)
        cell_id: 'JKT-01',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      });
      events.push({
        event_id: `U05-${eid++}`,
        token: tok,
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 30),
        latitude: -6.24,
        longitude: 107.00, // Inside Zona A
        cell_id: 'BKS-01',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      });
    }

    // 15 token masuk pukul 10:30 WIB dan tetap aktif hingga 11:45 WIB (tidak exit, tidak TTL expired)
    for (let i = 1; i <= 15; i++) {
      const tok = `TOK-ZONA-A-STAY-${i}`;
      events.push({
        event_id: `U05-${eid++}`,
        token: tok,
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 10, 10),
        latitude: -6.22,
        longitude: 106.92, // Outside Zona A
        cell_id: 'JKT-01',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      });
      events.push({
        event_id: `U05-${eid++}`,
        token: tok,
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 10, 30),
        latitude: -6.245,
        longitude: 107.005, // Inside Zona A (ENTRY #6..20)
        cell_id: 'BKS-02',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      });
      events.push({
        event_id: `U05-${eid++}`,
        token: tok,
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 11, 45),
        latitude: -6.246,
        longitude: 107.006, // Stay fresh inside Zona A
        cell_id: 'BKS-02',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      });
    }

    // 10 token masuk pukul 10:40 WIB lalu keluar pukul 11:30 WIB (10 ENTRY + 10 EXIT)
    for (let i = 1; i <= 10; i++) {
      const tok = `TOK-ZONA-A-PASS-${i}`;
      events.push({
        event_id: `U05-${eid++}`,
        token: tok,
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 10, 20),
        latitude: -6.22,
        longitude: 106.92, // Outside
        cell_id: 'JKT-01',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      });
      events.push({
        event_id: `U05-${eid++}`,
        token: tok,
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 10, 40),
        latitude: -6.25,
        longitude: 107.00, // ENTRY #21..30
        cell_id: 'BKS-03',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      });
      events.push({
        event_id: `U05-${eid++}`,
        token: tok,
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 11, 30),
        latitude: -6.25,
        longitude: 107.12, // EXIT #1..10 (Kab Bekasi)
        cell_id: 'CKR-01',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      });
    }

    return events;
  }

  if (scenarioId === 'U06_STL_OD') {
    return [
      // Token 1: Intraprovinsi (Kota Bekasi -> Kota Bandung), dwell 4 jam -> LOLOS STL 3 jam -> PERGERAKAN kontraktual
      {
        event_id: 'U06-01',
        token: 'TOK-INTRA-01',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 0),
        latitude: -6.245,
        longitude: 107.002,
        cell_id: 'BKS-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U06-01B',
        token: 'TOK-INTRA-01',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 8, 15),
        latitude: -6.345,
        longitude: 107.345,
        cell_id: 'KRW-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U06-02',
        token: 'TOK-INTRA-01',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 9, 30),
        latitude: -6.912,
        longitude: 107.602,
        cell_id: 'BDG-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U06-03',
        token: 'TOK-INTRA-01',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 11, 0),
        latitude: -6.9121,
        longitude: 107.6021,
        cell_id: 'BDG-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U06-03B',
        token: 'TOK-INTRA-01',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 12, 15),
        latitude: -6.9121,
        longitude: 107.6021,
        cell_id: 'BDG-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U06-04',
        token: 'TOK-INTRA-01',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 13, 30),
        latitude: -6.9122,
        longitude: 107.6022,
        cell_id: 'BDG-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'WIFI',
      },
      // Token 2: Antarprovinsi (DKI Jakarta -> Kota Bandung), dwell 4 jam -> GAGAL STL 6 jam
      {
        event_id: 'U06-05',
        token: 'TOK-ANTAR-02',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 7, 0),
        latitude: -6.18,
        longitude: 106.83,
        cell_id: 'JKT-01',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U06-05B',
        token: 'TOK-ANTAR-02',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 8, 15),
        latitude: -6.345,
        longitude: 107.345,
        cell_id: 'KRW-02',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U06-06',
        token: 'TOK-ANTAR-02',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 9, 30),
        latitude: -6.915,
        longitude: 107.605,
        cell_id: 'BDG-02',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U06-07',
        token: 'TOK-ANTAR-02',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 11, 0),
        latitude: -6.9151,
        longitude: 107.6051,
        cell_id: 'BDG-02',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U06-07B',
        token: 'TOK-ANTAR-02',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 12, 15),
        latitude: -6.9151,
        longitude: 107.6051,
        cell_id: 'BDG-02',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U06-08',
        token: 'TOK-ANTAR-02',
        operator: 'INDOSAT_SIM',
        timestamp_utc: isoFromWib(d, 13, 30),
        latitude: -6.9152,
        longitude: 107.6052,
        cell_id: 'BDG-02',
        akurasi_horizontal_m: 35,
        sumber_estimasi: 'WIFI',
      },
    ];
  }

  if (scenarioId === 'U07_MULTIMODA') {
    return [
      // Token Multimoda 1: Jakarta -> Halim -> KCIC Padalarang -> Terminal Leuwi Panjang (Bus + KA Cepat + Bus)
      {
        event_id: 'U07-01',
        token: 'TOK-MM-RAIL',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 0),
        latitude: -6.3088,
        longitude: 106.8825, // Terminal Kp Rambutan
        cell_id: 'JKT-TRM',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U07-02',
        token: 'TOK-MM-RAIL',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 15),
        latitude: -6.2666,
        longitude: 106.891, // Halim
        cell_id: 'JKT-HLM',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U07-03',
        token: 'TOK-MM-RAIL',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 7, 45),
        latitude: -6.8425,
        longitude: 107.497, // KCIC Padalarang (~93km dalam 0.5 jam = ~186 km/jam!)
        cell_id: 'BDG-KCIC',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U07-04',
        token: 'TOK-MM-RAIL',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 8, 5),
        latitude: -6.9457,
        longitude: 107.5944, // Terminal Leuwi Panjang (~15.7km dalam 20 mnt = 47 km/jam -> BUS!)
        cell_id: 'BDG-TRM',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U07-04B',
        token: 'TOK-MM-RAIL',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 9, 45),
        latitude: -6.9457,
        longitude: 107.5944,
        cell_id: 'BDG-TRM',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U07-04C',
        token: 'TOK-MM-RAIL',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 11, 25),
        latitude: -6.9458,
        longitude: 107.5945,
        cell_id: 'BDG-TRM',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U07-04D',
        token: 'TOK-MM-RAIL',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 13, 0),
        latitude: -6.9458,
        longitude: 107.5945,
        cell_id: 'BDG-TRM',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U07-05',
        token: 'TOK-MM-RAIL',
        operator: 'TELKOMSEL_SIM',
        timestamp_utc: isoFromWib(d, 14, 30),
        latitude: -6.9458,
        longitude: 107.5945, // Dwell > 6 jam
        cell_id: 'BDG-TRM',
        akurasi_horizontal_m: 30,
        sumber_estimasi: 'WIFI',
      },
      // Token Multimoda 2: Pesawat Soetta -> Radin Inten II + dwell > 6 jam
      {
        event_id: 'U07-06',
        token: 'TOK-MM-AIR',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 8, 0),
        latitude: -6.1256,
        longitude: 106.6559, // Soetta
        cell_id: 'TNG-CGK',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U07-07',
        token: 'TOK-MM-AIR',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 8, 25),
        latitude: -5.2423,
        longitude: 105.1789, // Radin Inten II (~190km dalam 25 mnt = 456 km/jam -> PESAWAT!)
        cell_id: 'LPG-TKG',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U07-07B',
        token: 'TOK-MM-AIR',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 10, 5),
        latitude: -5.2424,
        longitude: 105.179,
        cell_id: 'LPG-TKG',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U07-07C',
        token: 'TOK-MM-AIR',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 11, 45),
        latitude: -5.2424,
        longitude: 105.179,
        cell_id: 'LPG-TKG',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U07-07D',
        token: 'TOK-MM-AIR',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 13, 25),
        latitude: -5.2424,
        longitude: 105.179,
        cell_id: 'LPG-TKG',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'WIFI',
      },
      {
        event_id: 'U07-08',
        token: 'TOK-MM-AIR',
        operator: 'XL_SIM',
        timestamp_utc: isoFromWib(d, 15, 0),
        latitude: -5.2424,
        longitude: 105.179, // Dwell > 6 jam
        cell_id: 'LPG-TKG',
        akurasi_horizontal_m: 40,
        sumber_estimasi: 'WIFI',
      },
      // Token 3: Segmen berstatus UNKNOWN (akurasi sangat buruk, di luar koridor)
      {
        event_id: 'U07-09',
        token: 'TOK-MM-UNK',
        operator: 'SMARTFREN_SIM',
        timestamp_utc: isoFromWib(d, 9, 0),
        latitude: -6.25,
        longitude: 107.30,
        cell_id: 'UNK-01',
        akurasi_horizontal_m: 1450,
        sumber_estimasi: 'LAINNYA',
      },
      {
        event_id: 'U07-10',
        token: 'TOK-MM-UNK',
        operator: 'SMARTFREN_SIM',
        timestamp_utc: isoFromWib(d, 10, 0),
        latitude: -6.58,
        longitude: 107.42,
        cell_id: 'UNK-02',
        akurasi_horizontal_m: 1450,
        sumber_estimasi: 'LAINNYA',
      },
      {
        event_id: 'U07-10B',
        token: 'TOK-MM-UNK',
        operator: 'SMARTFREN_SIM',
        timestamp_utc: isoFromWib(d, 11, 30),
        latitude: -6.5801,
        longitude: 107.4201,
        cell_id: 'UNK-02',
        akurasi_horizontal_m: 60,
        sumber_estimasi: 'GPS',
      },
      {
        event_id: 'U07-11',
        token: 'TOK-MM-UNK',
        operator: 'SMARTFREN_SIM',
        timestamp_utc: isoFromWib(d, 13, 30),
        latitude: -6.5802,
        longitude: 107.4202,
        cell_id: 'UNK-02',
        akurasi_horizontal_m: 60,
        sumber_estimasi: 'GPS',
      },
    ];
  }

  // Generator Data Sintetis Deterministik dengan Seed
  const rng = createSeededRng(genOpts.seed);
  const ops: RawEvent['operator'][] = [
    'TELKOMSEL_SIM',
    'INDOSAT_SIM',
    'XL_SIM',
    'SMARTFREN_SIM',
  ];
  const corridors: [number, number][][] = [
    // JKT -> Bekasi -> Karawang -> Purwakarta -> Bandung
    [
      [-6.21, 106.84],
      [-6.24, 107.00],
      [-6.26, 107.15],
      [-6.33, 107.35],
      [-6.57, 107.43],
      [-6.91, 107.60],
    ],
    // JKT -> Tangerang -> Merak -> Bakauheni
    [
      [-6.20, 106.82],
      [-6.15, 106.63],
      [-5.9317, 105.9997],
      [-5.8711, 105.7524],
    ],
    // Soetta -> Radin Inten II (Udara)
    [
      [-6.1256, 106.6559],
      [-5.2423, 105.1789],
    ],
  ];

  const generated: RawEvent[] = [];
  let evId = 1;
  const count = Math.max(2, Math.min(40, genOpts.tokenCount));

  for (let t = 0; t < count; t++) {
    const token = `SIM-TOK-${String(t + 1).padStart(3, '0')}`;
    const op = ops[Math.floor(rng() * ops.length)];
    const route = corridors[t % corridors.length];
    const startHour = 6 + Math.floor(rng() * 3);
    let curMin = startHour * 60;

    for (let wp = 0; wp < route.length; wp++) {
      const [baseLat, baseLon] = route[wp];
      const jitterLat = ((rng() - 0.5) * 2 * genOpts.noiseLevelM) / 110540;
      const jitterLon = ((rng() - 0.5) * 2 * genOpts.noiseLevelM) / 110000;
      const lat = Number((baseLat + jitterLat).toFixed(5));
      const lon = Number((baseLon + jitterLon).toFixed(5));
      const acc = Math.round(25 + rng() * genOpts.noiseLevelM);

      generated.push({
        event_id: `SIM-${evId++}`,
        token,
        operator: op,
        timestamp_utc: isoFromWib(
          d,
          Math.floor(curMin / 60),
          curMin % 60
        ),
        latitude: lat,
        longitude: lon,
        cell_id: `CELL-${t % 5}-${wp}`,
        akurasi_horizontal_m: acc,
        sumber_estimasi: acc < 80 ? 'GPS' : acc < 300 ? 'TA' : 'CELL_ID',
      });

      // Peluang handover BTS (gerak teknis tanpa perpindahan fisik)
      if (rng() < genOpts.handoverProb) {
        curMin += 3;
        generated.push({
          event_id: `SIM-${evId++}`,
          token,
          operator: op,
          timestamp_utc: isoFromWib(
            d,
            Math.floor(curMin / 60),
            curMin % 60
          ),
          latitude: Number((lat + 0.0018).toFixed(5)),
          longitude: Number((lon + 0.0015).toFixed(5)),
          cell_id: `CELL-HND-${wp}`,
          akurasi_horizontal_m: 450,
          sumber_estimasi: 'CELL_ID',
        });
        curMin += 3;
        generated.push({
          event_id: `SIM-${evId++}`,
          token,
          operator: op,
          timestamp_utc: isoFromWib(
            d,
            Math.floor(curMin / 60),
            curMin % 60
          ),
          latitude: lat,
          longitude: lon,
          cell_id: `CELL-${t % 5}-${wp}`,
          akurasi_horizontal_m: acc,
          sumber_estimasi: 'CELL_ID',
        });
      }

      // Peluang gap sinyal di tengah perjalanan
      if (wp === 1 && rng() < genOpts.gapProb) {
        curMin += 155;
      } else {
        curMin += route.length === 2 ? 28 : 48;
      }
    }

    // Tambahkan dwell di tujuan (3.5 sampai 6.5 jam)
    const dwellTotalMin = 210 + Math.floor(rng() * 190);
    const [endLat, endLon] = route[route.length - 1];
    curMin += Math.round(dwellTotalMin / 2);
    generated.push({
      event_id: `SIM-${evId++}`,
      token,
      operator: op,
      timestamp_utc: isoFromWib(d, Math.floor(curMin / 60), curMin % 60),
      latitude: endLat,
      longitude: endLon,
      cell_id: `CELL-${t % 5}-DEST`,
      akurasi_horizontal_m: 30,
      sumber_estimasi: 'WIFI',
    });
    curMin += Math.round(dwellTotalMin / 2);
    generated.push({
      event_id: `SIM-${evId++}`,
      token,
      operator: op,
      timestamp_utc: isoFromWib(d, Math.floor(curMin / 60), curMin % 60),
      latitude: endLat,
      longitude: endLon,
      cell_id: `CELL-${t % 5}-DEST`,
      akurasi_horizontal_m: 30,
      sumber_estimasi: 'WIFI',
    });
  }

  return generated;
}

/**
 * Menjalankan seluruh 7 skenario uji penerimaan minimum KAK (U01–U07) secara deterministik
 */
export function runAllAcceptanceTests(
  baseConfig: RulesConfig
): AcceptanceTestResult[] {
  const results: AcceptanceTestResult[] = [];
  const defaultGen: SyntheticGeneratorOptions = {
    seed: 2026,
    tokenCount: 12,
    noiseLevelM: 40,
    handoverProb: 0.25,
    gapProb: 0.1,
  };

  // U01 / A-E
  {
    const ev = generateEventsForScenario('U01_AE', defaultGen);
    const out = runMPDSimulation({
      rawEvents: ev,
      zones: MASTER_ZONES,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: { ...DEFAULT_RULES_CONFIG, ...baseConfig },
      skenarioId: 'U01_AE',
      seed: 202601,
    });
    const segOk = out.summary.pergerakan_segmen_fisik === 4;
    const tripOk = out.summary.perjalanan_trip_valid === 1;
    const kontrakOk = out.summary.pergerakan_kontraktual === 1;
    const odOk =
      out.trips[0]?.origin_zona_id === 'ZONA-A' &&
      out.trips[0]?.dest_zona_id === 'ZONA-E';

    results.push({
      id: 'U01',
      judul: 'U01 / A–E (Transit vs Tujuan STL)',
      deskripsi: 'Rute A → B → C → D → E (5 kab/kota satu provinsi, dwell E 4 jam).',
      kriteria_lulus: '4 segmen, 1 trip; transit tidak menjadi tujuan.',
      lulus: segOk && tripOk && kontrakOk && odOk,
      detail_evaluasi: [
        {
          metrik: 'Segmen Fisik',
          ekspektasi: '4',
          aktual: String(out.summary.pergerakan_segmen_fisik),
          cocok: segOk,
        },
        {
          metrik: 'Perjalanan (Trip Valid)',
          ekspektasi: '1',
          aktual: String(out.summary.perjalanan_trip_valid),
          cocok: tripOk,
        },
        {
          metrik: 'PERGERAKAN (Kontraktual)',
          ekspektasi: '1 (A→E)',
          aktual: `${out.summary.pergerakan_kontraktual} (${out.trips[0]?.origin_zona_id ?? '-'}→${out.trips[0]?.dest_zona_id ?? '-'})`,
          cocok: kontrakOk && odOk,
        },
      ],
      catatan: 'B, C, D hanya transit 10–15 menit sehingga digabung menjadi 4 segmen dari 1 trip A→E.',
    });
  }

  // U02 / batas zona
  {
    const ev = generateEventsForScenario('U02_BATAS', defaultGen);
    const out = runMPDSimulation({
      rawEvents: ev,
      zones: MASTER_ZONES,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: { ...DEFAULT_RULES_CONFIG, ...baseConfig, konfirmasi_berulang_k: 1 },
      skenarioId: 'U02_BATAS',
      seed: 202602,
    });
    const zE = out.zoneMetrics.find((z) => z.zona_id === 'ZONA-E');
    const eOk = zE?.entry_event === 1;
    const xOk = zE?.exit_event === 1;
    const sOk = zE?.stok_akhir === zE?.stok_awal;

    results.push({
      id: 'U02',
      judul: 'U02 / Batas Zona (OUT→IN→OUT)',
      deskripsi: 'Observasi dari luar zona masuk ke Zona E lalu keluar kembali.',
      kriteria_lulus: 'OUT→IN→OUT: 1 entry, 1 exit; stok akhir kembali awal.',
      lulus: Boolean(eOk && xOk && sOk),
      detail_evaluasi: [
        {
          metrik: 'Event ENTRY Zona E',
          ekspektasi: '1',
          aktual: String(zE?.entry_event ?? 0),
          cocok: Boolean(eOk),
        },
        {
          metrik: 'Event EXIT Zona E',
          ekspektasi: '1',
          aktual: String(zE?.exit_event ?? 0),
          cocok: Boolean(xOk),
        },
        {
          metrik: 'Stok Akhir vs Stok Awal',
          ekspektasi: `${zE?.stok_awal ?? 0}`,
          aktual: `${zE?.stok_akhir ?? -1}`,
          cocok: Boolean(sOk),
        },
      ],
      catatan: 'Transisi diestimasi di titik tengah antarobservasi.',
    });
  }

  // U03 / handover
  {
    const ev = generateEventsForScenario('U03_HANDOVER', defaultGen);
    const out = runMPDSimulation({
      rawEvents: ev,
      zones: MASTER_ZONES,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: { ...DEFAULT_RULES_CONFIG, ...baseConfig },
      skenarioId: 'U03_HANDOVER',
      seed: 202603,
    });
    const hOk = out.summary.gerak_teknis_handover >= 3;
    const sOk = out.summary.pergerakan_segmen_fisik === 0;
    const tOk = out.summary.perjalanan_trip_valid === 0;

    results.push({
      id: 'U03',
      judul: 'U03 / Handover BTS',
      deskripsi: 'Perubahan seluler antar menara BTS dalam lingkaran ketidakpastian tanpa perpindahan fisik.',
      kriteria_lulus: 'Perubahan BTS tanpa bukti fisik: 0 segmen valid, 0 trip.',
      lulus: hOk && sOk && tOk,
      detail_evaluasi: [
        {
          metrik: 'Gerak Teknis (Handover)',
          ekspektasi: '>= 3',
          aktual: String(out.summary.gerak_teknis_handover),
          cocok: hOk,
        },
        {
          metrik: 'Segmen Fisik Valid',
          ekspektasi: '0',
          aktual: String(out.summary.pergerakan_segmen_fisik),
          cocok: sOk,
        },
        {
          metrik: 'Trip Valid',
          ekspektasi: '0',
          aktual: String(out.summary.perjalanan_trip_valid),
          cocok: tOk,
        },
      ],
      catatan: 'Gerak teknis tidak pernah dihitung sebagai pergerakan maupun perjalanan.',
    });
  }

  // U04 / gap & ambigu
  {
    const ev = generateEventsForScenario('U04_GAP_AMBIGU', defaultGen);
    const out = runMPDSimulation({
      rawEvents: ev,
      zones: MASTER_ZONES,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: { ...DEFAULT_RULES_CONFIG, ...baseConfig },
      skenarioId: 'U04_GAP_AMBIGU',
      seed: 202604,
    });
    const zA = out.zoneMetrics.find((z) => z.zona_id === 'ZONA-A');
    const noForcedEntryExit =
      (zA?.entry_event ?? 0) === 0 && (zA?.exit_event ?? 0) === 0;
    const hasUnknownOrAmbig =
      out.summary.ambigu_total > 0 && out.summary.gap_sinyal_total > 0;
    const stockCorrectionRecorded = (zA?.koreksi_inisialisasi ?? 0) >= 1;

    results.push({
      id: 'U04',
      judul: 'U04 / Gap Sinyal & Posisi Ambigu',
      deskripsi: 'Event batas dengan u=850m serta gap 4 jam dengan u=2200m.',
      kriteria_lulus: 'Tidak memaksakan entry/exit; status unknown dan koreksi stok tercatat.',
      lulus: noForcedEntryExit && hasUnknownOrAmbig && stockCorrectionRecorded,
      detail_evaluasi: [
        {
          metrik: 'ENTRY/EXIT Dipaksakan',
          ekspektasi: '0 / 0',
          aktual: `${zA?.entry_event ?? 0} / ${zA?.exit_event ?? 0}`,
          cocok: noForcedEntryExit,
        },
        {
          metrik: 'Ambigu & Gap Terdeteksi',
          ekspektasi: '>=1 & >=1',
          aktual: `${out.summary.ambigu_total} & ${out.summary.gap_sinyal_total}`,
          cocok: hasUnknownOrAmbig,
        },
        {
          metrik: 'Koreksi Stok Tercatat',
          ekspektasi: 'Tercatat (>=1)',
          aktual: `Inis: ${zA?.koreksi_inisialisasi ?? 0}, TTL: ${zA?.koreksi_ttl ?? 0}`,
          cocok: stockCorrectionRecorded,
        },
      ],
      catatan: 'Gap sinyal tidak dihitung sebagai bukti dwell dan posisi ambigu ditahan.',
    });
  }

  // U05 / densitas (tanpa TTL expired & dengan 5 TTL expired)
  {
    const ev = generateEventsForScenario('U05_DENSITAS', defaultGen);
    const zonesU05 = MASTER_ZONES.map((z) =>
      z.zona_id === 'ZONA-A' ? { ...z, luas_km2: 2.0 } : z
    );

    const outNoTtl = runMPDSimulation({
      rawEvents: ev,
      zones: zonesU05,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: { ...DEFAULT_RULES_CONFIG, ttl_observasi_menit: 600, window_time_menit: 60 },
      skenarioId: 'U05_DENSITAS',
      seed: 202605,
      initialStockOverride: { 'ZONA-A': 100 },
    });
    const zNoTtl = outNoTtl.zoneMetrics.find((z) => z.zona_id === 'ZONA-A');

    const outWithTtl = runMPDSimulation({
      rawEvents: ev,
      zones: zonesU05,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: { ...DEFAULT_RULES_CONFIG, ttl_observasi_menit: 180, window_time_menit: 60 },
      skenarioId: 'U05_DENSITAS',
      seed: 202605,
      initialStockOverride: { 'ZONA-A': 100 },
    });
    const zWithTtl = outWithTtl.zoneMetrics.find((z) => z.zona_id === 'ZONA-A');

    const ok120 =
      zNoTtl?.stok_akhir === 120 && zNoTtl?.densitas_akhir_token_km2 === 60;
    const ok115 =
      zWithTtl?.stok_akhir === 115 &&
      zWithTtl?.densitas_akhir_token_km2 === 57.5 &&
      zWithTtl?.net_flow_event === 20;

    results.push({
      id: 'U05',
      judul: 'U05 / Densitas & Rekonsiliasi Stok Zona A',
      deskripsi: 'Luas 2 km², stok awal 100, entry 30, exit 10, dan uji 5 token kedaluwarsa TTL.',
      kriteria_lulus: 'Contoh zona A: 120 token, 60 token/km²; dengan TTL: 115 dan 57,5.',
      lulus: Boolean(ok120 && ok115),
      detail_evaluasi: [
        {
          metrik: 'Stok & Densitas (Tanpa TTL)',
          ekspektasi: '120 token / 60 token/km²',
          aktual: `${zNoTtl?.stok_akhir ?? 0} token / ${zNoTtl?.densitas_akhir_token_km2 ?? 0} token/km²`,
          cocok: Boolean(ok120),
        },
        {
          metrik: 'Stok & Densitas (5 TTL Expired)',
          ekspektasi: '115 token / 57.5 token/km²',
          aktual: `${zWithTtl?.stok_akhir ?? 0} token / ${zWithTtl?.densitas_akhir_token_km2 ?? 0} token/km²`,
          cocok: Boolean(ok115),
        },
        {
          metrik: 'Arus Bersih Event (E − X)',
          ekspektasi: '+20',
          aktual: `+${zWithTtl?.net_flow_event ?? 0}`,
          cocok: zWithTtl?.net_flow_event === 20,
        },
      ],
      catatan: 'Koreksi kedaluwarsa TTL menurunkan stok tanpa mengubah arus bersih event E − X.',
    });
  }

  // U06 / STL & OD
  {
    const ev = generateEventsForScenario('U06_STL_OD', defaultGen);
    const out = runMPDSimulation({
      rawEvents: ev,
      zones: MASTER_ZONES,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: { ...DEFAULT_RULES_CONFIG, ...baseConfig },
      skenarioId: 'U06_STL_OD',
      seed: 202606,
    });
    const odTotal = out.odMatrix.reduce((a, c) => a + c.pergerakan_kontraktual, 0);
    const ok =
      out.summary.perjalanan_trip_valid === 1 &&
      out.summary.pergerakan_kontraktual === 1 &&
      odTotal === out.summary.pergerakan_kontraktual;

    results.push({
      id: 'U06',
      judul: 'U06 / STL 3/6 Jam & Konsistensi OD',
      deskripsi: 'Dwell 4 jam intraprovinsi (lolos STL 3 jam) vs antarprovinsi (gagal STL 6 jam).',
      kriteria_lulus: '3/6 jam diterapkan sesuai cakupan; OD total = trip valid kontraktual.',
      lulus: ok,
      detail_evaluasi: [
        {
          metrik: 'Trip Intraprovinsi (Dwell 4j vs STL 3j)',
          ekspektasi: 'Lolos (1)',
          aktual: `${out.trips.filter((t) => t.cakupan === 'INTRAPROVINSI' && t.lolos_stl).length}`,
          cocok:
            out.trips.filter((t) => t.cakupan === 'INTRAPROVINSI' && t.lolos_stl)
              .length === 1,
        },
        {
          metrik: 'Trip Antarprovinsi (Dwell 4j vs STL 6j)',
          ekspektasi: 'Belum Lolos (0)',
          aktual: `${out.trips.filter((t) => t.cakupan === 'ANTARPROVINSI' && t.lolos_stl).length}`,
          cocok:
            out.trips.filter((t) => t.cakupan === 'ANTARPROVINSI' && t.lolos_stl)
              .length === 0,
        },
        {
          metrik: 'Total Matriks OD == PERGERAKAN Kontraktual',
          ekspektasi: `${out.summary.pergerakan_kontraktual}`,
          aktual: `${odTotal}`,
          cocok: odTotal === out.summary.pergerakan_kontraktual,
        },
      ],
      catatan: 'Aturan STL otomatis membedakan cakupan intraprovinsi dan antarprovinsi.',
    });
  }

  // U07 / multimoda
  {
    const ev = generateEventsForScenario('U07_MULTIMODA', defaultGen);
    const out = runMPDSimulation({
      rawEvents: ev,
      zones: MASTER_ZONES,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: { ...DEFAULT_RULES_CONFIG, ...baseConfig },
      skenarioId: 'U07_MULTIMODA',
      seed: 202607,
    });
    const hasRailAndBus =
      out.segments.some((s) => s.moda === 'KA_CEPAT') &&
      out.segments.some((s) => s.moda === 'BUS');
    const hasAir = out.segments.some((s) => s.moda === 'PESAWAT');
    const hasUnknownCounted = out.modeShare.some((m) => m.moda === 'UNKNOWN');
    const totalPct = out.modeShare.reduce((a, b) => a + b.persentase_segmen, 0);

    results.push({
      id: 'U07',
      judul: 'U07 / Multimoda & UNKNOWN Tetap Dihitung',
      deskripsi: 'Kombinasi Bus, KA Cepat, Pesawat, dan segmen berkualitas rendah (UNKNOWN).',
      kriteria_lulus: 'Segmen moda terpisah; moda utama sesuai aturan; UNKNOWN tetap dihitung.',
      lulus: hasRailAndBus && hasAir && hasUnknownCounted && Math.abs(totalPct - 100) <= 1,
      detail_evaluasi: [
        {
          metrik: 'Segmen KA Cepat + Bus + Pesawat',
          ekspektasi: 'Terpisah per segmen',
          aktual: `${out.segments.map((s) => s.moda).join(', ')}`,
          cocok: hasRailAndBus && hasAir,
        },
        {
          metrik: 'UNKNOWN dalam Share Moda',
          ekspektasi: 'Tetap dihitung (>0%)',
          aktual: `${out.modeShare.find((m) => m.moda === 'UNKNOWN')?.persentase_segmen ?? 0}%`,
          cocok: hasUnknownCounted,
        },
        {
          metrik: 'Total Share Moda Segmen',
          ekspektasi: '100%',
          aktual: `${totalPct.toFixed(1)}%`,
          cocok: Math.abs(totalPct - 100) <= 1,
        },
      ],
      catatan: 'Moda utama trip diambil dari moda dengan jarak tempuh terbesar di antara segmen pembentuknya.',
    });
  }

  return results;
}
