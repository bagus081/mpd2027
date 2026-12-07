export type EstimationSource = 'GPS' | 'TA' | 'CELL_ID' | 'WIFI' | 'LAINNYA';

export type NodeType =
  | 'BANDARA'
  | 'STASIUN_KA_ANTARKOTA'
  | 'STASIUN_KCIC'
  | 'STASIUN_KRL'
  | 'TERMINAL_TIPE_A'
  | 'TERMINAL_TIPE_B'
  | 'PELABUHAN';

export type NetworkType = 'JALAN' | 'REL' | 'AIR' | 'UDARA';

export type ZonePresenceState = 'OUTSIDE' | 'INSIDE' | 'UNKNOWN' | 'AMBIGUOUS';

export type ZoneTransitionType =
  | 'NONE'
  | 'INITIAL_PRESENT'
  | 'ENTRY'
  | 'EXIT'
  | 'STAY'
  | 'EXPIRED_TTL'
  | 'AMBIGUOUS_HOLD';

export type MotionClassification =
  | 'DIAM'
  | 'GERAK_TEKNIS_HANDOVER'
  | 'PERGERAKAN_FISIK'
  | 'ANOMALI_KECEPATAN'
  | 'GAP_SINYAL'
  | 'AMBIGU_POSISI'
  | 'DATA_TIDAK_VALID';

export type TransportMode =
  | 'PESAWAT'
  | 'KA_CEPAT'
  | 'KA_ANTARKOTA'
  | 'KA_PERKOTAAN'
  | 'KAPAL_FERI'
  | 'BUS'
  | 'MOBIL'
  | 'MOTOR'
  | 'ROAD_UNKNOWN'
  | 'AMBIGUOUS_NODE'
  | 'UNKNOWN';

export interface LatLon {
  lat: number;
  lon: number;
}

export interface ZonePolygon {
  zona_id: string;
  nama: string;
  kode_bps: string;
  provinsi: string;
  poligon: [number, number][]; // [lat, lon]
  luas_km2: number;
  centroid: [number, number];
  warna: string;
  versi_master: string;
}

export interface TransportNode {
  simpul_id: string;
  nama: string;
  tipe: NodeType;
  zona_id: string;
  latitude: number;
  longitude: number;
  radius_m: number;
  versi_master: string;
  keterangan: string;
}

export interface NetworkCorridor {
  koridor_id: string;
  nama: string;
  tipe: NetworkType;
  koordinat: [number, number][]; // [lat, lon]
}

export interface RawEvent {
  event_id: string;
  token: string;
  operator: 'TELKOMSEL_SIM' | 'INDOSAT_SIM' | 'XL_SIM' | 'SMARTFREN_SIM';
  timestamp_utc: string; // ISO UTC
  latitude: number;
  longitude: number;
  cell_id: string;
  akurasi_horizontal_m: number;
  sumber_estimasi: EstimationSource;
  elevasi_m?: number;
  akurasi_vertikal_m?: number;
  homebase_zona_id?: string;
  jadwal_id?: string;
  ground_truth_label?: string;
}

export interface RulesConfig {
  versi_konfigurasi: string;
  nama_konfigurasi: string;
  stl_intraprovinsi_jam: number; // default 3
  stl_antarprovinsi_jam: number; // default 6
  window_time_menit: number; // snapshot interval e.g. 60
  ttl_observasi_menit: number; // max age before UNKNOWN e.g. 90
  buffer_histeresis_m: number; // boundary buffer e.g. 150
  konfirmasi_berulang_k: number; // consecutive confirmations e.g. 1 or 2
  ambang_kecepatan_anomali_kmh: number; // default 1000
  ambang_gap_menit: number; // gap threshold e.g. 90
  ambang_handover_kecepatan_pingpong_kmh: number; // ping-pong or uncertainty overlap
  jarak_fisik_min_m: number; // min physical displacement after uncertainty
  dwell_simpul_min_menit: number; // min node dwell
  batas_akurasi_maks_m: number; // max u before flagging low quality
  skor_kualitas_min: number; // 0-1
  // Optional Population Estimation (disabled by default per KAK)
  aktifkan_estimasi_populasi: boolean;
  bobot_ekspansi_operator: Record<string, number>;
  faktor_koreksi_multisim: number;
}

export interface ConfigVersion {
  id: string;
  timestamp: string;
  catatan: string;
  config: RulesConfig;
}

export interface ProcessedEvent extends RawEvent {
  waktu_lokal_wib: string;
  valid: boolean;
  alasan_validasi: string;
  duplikat: boolean;
  jarak_sebelumnya_km: number;
  durasi_sebelumnya_jam: number;
  kecepatan_kmh: number;
  status_zona_sebelum: ZonePresenceState;
  status_zona_sesudah: ZonePresenceState;
  zona_id: string | null;
  zona_nama: string | null;
  transisi_zona: ZoneTransitionType;
  estimasi_waktu_melintas_utc: string | null;
  simpul_terdekat_id: string | null;
  simpul_status: 'INSIDE' | 'OUTSIDE' | 'AMBIGUOUS';
  jarak_ke_simpul_m: number | null;
  klasifikasi_gerak: MotionClassification;
  skor_kualitas: number;
  flag_investigasi: boolean;
  alasan_keputusan: string;
}

export interface PhysicalSegment {
  segmen_id: string;
  token: string;
  operator: string;
  event_asal_id: string;
  event_tujuan_id: string;
  waktu_mulai_utc: string;
  waktu_selesai_utc: string;
  waktu_mulai_wib: string;
  waktu_selesai_wib: string;
  zona_asal_id: string | null;
  zona_tujuan_id: string | null;
  lat_asal: number;
  lon_asal: number;
  lat_tujuan: number;
  lon_tujuan: number;
  jarak_geodesik_km: number;
  jarak_jaringan_km: number;
  durasi_jam: number;
  kecepatan_bergerak_kmh: number;
  moda: TransportMode;
  alasan_moda: string;
  simpul_asal_id: string | null;
  simpul_tujuan_id: string | null;
  skor_kualitas: number;
  trip_id: string | null;
}

export interface TripRecord {
  trip_id: string;
  token: string;
  operator: string;
  origin_zona_id: string;
  origin_zona_nama: string;
  dest_zona_id: string;
  dest_zona_nama: string;
  waktu_berangkat_utc: string;
  waktu_tiba_utc: string;
  waktu_berangkat_wib: string;
  waktu_tiba_wib: string;
  durasi_trip_jam: number;
  dwell_tujuan_jam: number;
  stl_diterapkan_jam: number;
  cakupan: 'INTRAPROVINSI' | 'ANTARPROVINSI' | 'INTRAZONA';
  lolos_stl: boolean;
  pergerakan_kontraktual: boolean;
  jumlah_segmen: number;
  segmen_ids: string[];
  total_jarak_km: number;
  kecepatan_rata_trip_kmh: number;
  moda_utama: TransportMode;
  daftar_moda: TransportMode[];
  transit_zona_ids: string[];
  alasan_keputusan: string;
}

export interface NodeVisit {
  kunjungan_id: string;
  simpul_id: string;
  simpul_nama: string;
  tipe_simpul: NodeType;
  token: string;
  waktu_masuk_utc: string;
  waktu_keluar_utc: string;
  waktu_masuk_wib: string;
  waktu_keluar_wib: string;
  dwell_menit: number;
  konsisten_lintasan: boolean;
  terkonfirmasi: boolean;
  alasan_keputusan: string;
}

export interface StockCorrection {
  jenis: 'INISIALISASI' | 'KEDALUWARSA_TTL' | 'RESOLUSI_AMBIGU';
  jumlah: number;
  keterangan: string;
}

export interface ZoneIntervalMetric {
  zona_id: string;
  zona_nama: string;
  provinsi: string;
  luas_km2: number;
  interval_mulai_wib: string;
  interval_selesai_wib: string;
  stok_awal: number;
  entry_event: number;
  exit_event: number;
  token_unik_masuk: number;
  token_unik_keluar: number;
  koreksi_inisialisasi: number;
  koreksi_ttl: number;
  koreksi_ambigu: number;
  koreksi_total: number;
  stok_akhir: number;
  net_flow_event: number;
  trip_masuk_kontraktual: number;
  trip_keluar_kontraktual: number;
  net_flow_od_kontraktual: number;
  densitas_akhir_token_km2: number;
  densitas_rata_token_km2: number;
  estimasi_orang: number | null;
  densitas_orang_km2: number | null;
}

export interface ZoneSnapshot {
  snapshot_utc: string;
  snapshot_wib: string;
  per_zona: Record<
    string,
    {
      stok: number;
      densitas: number;
      entry_kumulatif: number;
      exit_kumulatif: number;
      ttl_expired_kumulatif: number;
    }
  >;
}

export interface ODCell {
  origin_zona_id: string;
  origin_nama: string;
  dest_zona_id: string;
  dest_nama: string;
  jumlah_trip_valid: number;
  pergerakan_kontraktual: number;
  rata_jarak_km: number;
  rata_durasi_jam: number;
}

export interface SimulationSummary {
  total_raw_events: number;
  valid_events: number;
  invalid_or_duplicate_events: number;
  gerak_teknis_handover: number;
  pergerakan_segmen_fisik: number;
  perjalanan_trip_valid: number;
  pergerakan_kontraktual: number;
  token_unik: number;
  estimasi_orang_total: number | null;
  kunjungan_simpul_terkonfirmasi: number;
  flag_investigasi_total: number;
  gap_sinyal_total: number;
  ambigu_total: number;
}

export interface SimulationOutput {
  metadata: {
    algoritma_versi: string;
    rules_versi: string;
    master_versi: string;
    seed: number;
    skenario_id: string;
    waktu_proses_iso: string;
    interval_mulai_utc: string;
    interval_selesai_utc: string;
  };
  summary: SimulationSummary;
  events: ProcessedEvent[];
  segments: PhysicalSegment[];
  trips: TripRecord[];
  nodeVisits: NodeVisit[];
  zoneMetrics: ZoneIntervalMetric[];
  snapshots: ZoneSnapshot[];
  odMatrix: ODCell[];
  modeShare: {
    moda: TransportMode;
    jumlah_trip: number;
    jumlah_segmen: number;
    persentase_trip: number;
    persentase_segmen: number;
  }[];
}

export interface AcceptanceTestResult {
  id: string;
  judul: string;
  deskripsi: string;
  kriteria_lulus: string;
  lulus: boolean;
  detail_evaluasi: {
    metrik: string;
    ekspektasi: string;
    aktual: string;
    cocok: boolean;
  }[];
  catatan: string;
}

export interface ScenarioPreset {
  id: string;
  kode: string;
  nama: string;
  kategori: 'UJI_KAK' | 'SINTETIS';
  ringkasan: string;
  seed: number;
  deskripsi_detail: string;
  customRulesOverride?: Partial<RulesConfig>;
  customZoneOverrides?: Record<string, { luas_km2: number }>;
  initialStockOverride?: Record<string, number>;
}
