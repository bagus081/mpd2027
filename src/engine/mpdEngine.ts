import {
  NetworkCorridor,
  NodeVisit,
  ODCell,
  PhysicalSegment,
  ProcessedEvent,
  RawEvent,
  RulesConfig,
  SimulationOutput,
  TransportMode,
  TransportNode,
  TripRecord,
  ZoneIntervalMetric,
  ZonePolygon,
  ZonePresenceState,
  ZoneSnapshot,
  ZoneTransitionType,
} from '../types/mpd';
import {
  distanceToPolygonBoundaryMeters,
  distanceToPolylineMeters,
  evaluateCircleGeofence,
  formatTimeShortWIB,
  formatWIB,
  haversineDistanceKm,
  haversineDistanceMeters,
  pointInPolygon,
} from './geodesic';

export const ALGORITMA_VERSI = 'MPV-Engine-1.0-Rev02';

export const DEFAULT_RULES_CONFIG: RulesConfig = {
  versi_konfigurasi: 'v1.0-Rev02',
  nama_konfigurasi: 'Standar KAK Angleb 2026 Rev.02',
  stl_intraprovinsi_jam: 3,
  stl_antarprovinsi_jam: 6,
  window_time_menit: 60,
  ttl_observasi_menit: 180,
  buffer_histeresis_m: 120,
  konfirmasi_berulang_k: 1,
  ambang_kecepatan_anomali_kmh: 1000,
  ambang_gap_menit: 120,
  ambang_handover_kecepatan_pingpong_kmh: 120,
  jarak_fisik_min_m: 350,
  dwell_simpul_min_menit: 5,
  batas_akurasi_maks_m: 1500,
  skor_kualitas_min: 0.45,
  aktifkan_estimasi_populasi: false,
  bobot_ekspansi_operator: {
    TELKOMSEL_SIM: 2.1,
    INDOSAT_SIM: 3.4,
    XL_SIM: 3.8,
    SMARTFREN_SIM: 5.5,
  },
  faktor_koreksi_multisim: 0.84,
};

function findZoneForPoint(
  lat: number,
  lon: number,
  zones: ZonePolygon[]
): { zone: ZonePolygon | null; distEdgeM: number } {
  for (const z of zones) {
    if (pointInPolygon(lat, lon, z.poligon)) {
      const distEdgeM = distanceToPolygonBoundaryMeters(lat, lon, z.poligon);
      return { zone: z, distEdgeM };
    }
  }
  let minEdge = Infinity;
  for (const z of zones) {
    const d = distanceToPolygonBoundaryMeters(lat, lon, z.poligon);
    if (d < minEdge) minEdge = d;
  }
  return { zone: null, distEdgeM: minEdge };
}

function findNearestNode(
  lat: number,
  lon: number,
  uMeters: number,
  nodes: TransportNode[]
): {
  node: TransportNode | null;
  distM: number | null;
  status: 'INSIDE' | 'OUTSIDE' | 'AMBIGUOUS';
} {
  let bestNode: TransportNode | null = null;
  let bestDist = Infinity;
  for (const n of nodes) {
    const d = haversineDistanceMeters(lat, lon, n.latitude, n.longitude);
    if (d < bestDist) {
      bestDist = d;
      bestNode = n;
    }
  }
  if (!bestNode) {
    return { node: null, distM: null, status: 'OUTSIDE' };
  }
  const status = evaluateCircleGeofence(bestDist, uMeters, bestNode.radius_m);
  // Only report as inside/ambiguous if reasonably close (e.g. within 2x radius or 3km)
  if (bestDist <= Math.max(bestNode.radius_m * 1.5, 2500)) {
    return { node: bestNode, distM: Math.round(bestDist), status };
  }
  return { node: bestNode, distM: Math.round(bestDist), status: 'OUTSIDE' };
}

function inferTransportMode(
  seg: {
    speedKmh: number;
    distKm: number;
    durasiJam: number;
    lat1: number;
    lon1: number;
    lat2: number;
    lon2: number;
    node1: TransportNode | null;
    node1Status: string;
    node2: TransportNode | null;
    node2Status: string;
    qualityScore: number;
    isGapFlightCandidate: boolean;
  },
  corridors: NetworkCorridor[]
): { moda: TransportMode; alasan: string } {
  if (seg.qualityScore < 0.35) {
    return {
      moda: 'UNKNOWN',
      alasan: `Skor kualitas rendah (${seg.qualityScore.toFixed(2)}); bukti tidak memadai untuk klasifikasi moda.`,
    };
  }

  const midLat = (seg.lat1 + seg.lat2) / 2;
  const midLon = (seg.lon1 + seg.lon2) / 2;

  let minRoadDist = Infinity;
  let minRailDist = Infinity;
  let minSeaDist = Infinity;
  let minAirDist = Infinity;

  for (const c of corridors) {
    const d1 = distanceToPolylineMeters(seg.lat1, seg.lon1, c.koordinat);
    const d2 = distanceToPolylineMeters(seg.lat2, seg.lon2, c.koordinat);
    const dMid = distanceToPolylineMeters(midLat, midLon, c.koordinat);
    const avgD = (d1 + d2 + dMid) / 3;
    if (c.tipe === 'JALAN' && avgD < minRoadDist) minRoadDist = avgD;
    if (c.tipe === 'REL' && avgD < minRailDist) minRailDist = avgD;
    if (c.tipe === 'AIR' && avgD < minSeaDist) minSeaDist = avgD;
    if (c.tipe === 'UDARA' && avgD < minAirDist) minAirDist = avgD;
  }

  const bothAirports =
    seg.node1?.tipe === 'BANDARA' &&
    seg.node2?.tipe === 'BANDARA' &&
    seg.node1.simpul_id !== seg.node2.simpul_id;

  const bothPorts =
    seg.node1?.tipe === 'PELABUHAN' &&
    seg.node2?.tipe === 'PELABUHAN' &&
    seg.node1.simpul_id !== seg.node2.simpul_id;

  const nearKCIC =
    seg.node1?.tipe === 'STASIUN_KCIC' || seg.node2?.tipe === 'STASIUN_KCIC';
  const nearIntercityRail =
    seg.node1?.tipe === 'STASIUN_KA_ANTARKOTA' ||
    seg.node2?.tipe === 'STASIUN_KA_ANTARKOTA';
  const nearUrbanRail =
    seg.node1?.tipe === 'STASIUN_KRL' && seg.node2?.tipe === 'STASIUN_KRL';
  const nearTerminal =
    seg.node1?.tipe === 'TERMINAL_TIPE_A' ||
    seg.node2?.tipe === 'TERMINAL_TIPE_A' ||
    seg.node1?.tipe === 'TERMINAL_TIPE_B' ||
    seg.node2?.tipe === 'TERMINAL_TIPE_B';

  if (
    (bothAirports && seg.speedKmh >= 220) ||
    (seg.speedKmh >= 300 && seg.speedKmh <= 850 && (bothAirports || minAirDist < 15000 || seg.isGapFlightCandidate))
  ) {
    return {
      moda: 'PESAWAT',
      alasan: `Kecepatan ${seg.speedKmh.toFixed(1)} km/jam (kandidat 300–850) + pasangan/koridor bandara${seg.isGapFlightCandidate ? ' & gap penerbangan' : ''}.`,
    };
  }

  if (
    seg.speedKmh >= 140 &&
    seg.speedKmh <= 260 &&
    (nearKCIC || minRailDist < 3500)
  ) {
    return {
      moda: 'KA_CEPAT',
      alasan: `Kecepatan ${seg.speedKmh.toFixed(1)} km/jam (kandidat 150–250) pada koridor rel cepat / stasiun KCIC.`,
    };
  }

  if (
    (bothPorts || minSeaDist < 4500) &&
    seg.speedKmh >= 10 &&
    seg.speedKmh <= 42
  ) {
    return {
      moda: 'KAPAL_FERI',
      alasan: `Kecepatan ${seg.speedKmh.toFixed(1)} km/jam (kandidat 10–40) pada lintasan air & simpul pelabuhan.`,
    };
  }

  if (
    nearUrbanRail &&
    seg.speedKmh >= 15 &&
    seg.speedKmh <= 55 &&
    minRailDist < 2500
  ) {
    return {
      moda: 'KA_PERKOTAAN',
      alasan: `Urutan stasiun KRL + koridor rel pada kecepatan ${seg.speedKmh.toFixed(1)} km/jam (kandidat 15–55).`,
    };
  }

  if (
    (nearIntercityRail || minRailDist < 1800) &&
    seg.speedKmh >= 40 &&
    seg.speedKmh <= 115
  ) {
    return {
      moda: 'KA_ANTARKOTA',
      alasan: `Koridor rel & simpul stasiun pada kecepatan ${seg.speedKmh.toFixed(1)} km/jam (kandidat 40–100).`,
    };
  }

  if (seg.node1Status === 'AMBIGUOUS' && seg.node2Status === 'AMBIGUOUS') {
    return {
      moda: 'AMBIGUOUS_NODE',
      alasan: 'Kedua ujung segmen berada dalam zona ambigu simpul; tidak memaksakan moda spesifik.',
    };
  }

  if (minRoadDist < 8000) {
    if (nearTerminal && seg.speedKmh >= 20 && seg.speedKmh <= 75) {
      return {
        moda: 'BUS',
        alasan: `Jaringan jalan + bukti simpul terminal pada kecepatan ${seg.speedKmh.toFixed(1)} km/jam (kandidat 20–75).`,
      };
    }
    if (seg.speedKmh > 60 && seg.speedKmh <= 95) {
      return {
        moda: 'MOBIL',
        alasan: `Jaringan jalan tol/arteri pada kecepatan ${seg.speedKmh.toFixed(1)} km/jam (kandidat 15–90).`,
      };
    }
    if (seg.speedKmh >= 15 && seg.speedKmh <= 60) {
      return {
        moda: 'MOBIL',
        alasan: `Jaringan jalan pada kecepatan ${seg.speedKmh.toFixed(1)} km/jam (kandidat mobil/motor tanpa terminal).`,
      };
    }
    if (seg.speedKmh > 0 && seg.speedKmh < 15) {
      return {
        moda: 'MOTOR',
        alasan: `Jaringan jalan kecepatan rendah ${seg.speedKmh.toFixed(1)} km/jam (kandidat 10–60).`,
      };
    }
    return {
      moda: 'ROAD_UNKNOWN',
      alasan: `Berada di jaringan jalan namun kecepatan ${seg.speedKmh.toFixed(1)} km/jam di luar profil kandidat standar.`,
    };
  }

  return {
    moda: 'UNKNOWN',
    alasan: `Tidak cocok dengan koridor jaringan maupun pasangan simpul (v=${seg.speedKmh.toFixed(1)} km/jam).`,
  };
}

export interface RunSimulationParams {
  rawEvents: RawEvent[];
  zones: ZonePolygon[];
  nodes: TransportNode[];
  corridors: NetworkCorridor[];
  config: RulesConfig;
  skenarioId: string;
  seed: number;
  initialStockOverride?: Record<string, number>;
}

export function runMPDSimulation(params: RunSimulationParams): SimulationOutput {
  const {
    rawEvents,
    zones,
    nodes,
    corridors,
    config,
    skenarioId,
    seed,
    initialStockOverride = {},
  } = params;

  const seenEventIds = new Set<string>();
  const seenTokenTimes = new Map<string, RawEvent>();

  // Tahap 1: Validasi koordinat, timestamp, kunci, duplikasi dan kualitas awal
  const validated: { raw: RawEvent; valid: boolean; reason: string; duplicate: boolean }[] = [];

  for (const ev of rawEvents) {
    const tMs = Date.parse(ev.timestamp_utc);
    const coordsValid =
      Number.isFinite(ev.latitude) &&
      Number.isFinite(ev.longitude) &&
      ev.latitude >= -90 &&
      ev.latitude <= 90 &&
      ev.longitude >= -180 &&
      ev.longitude <= 180;

    if (!ev.event_id || !ev.token || !coordsValid || Number.isNaN(tMs)) {
      validated.push({
        raw: ev,
        valid: false,
        reason: 'Koordinat, token, atau timestamp UTC tidak valid.',
        duplicate: false,
      });
      continue;
    }

    if (seenEventIds.has(ev.event_id)) {
      validated.push({
        raw: ev,
        valid: false,
        reason: `Duplikasi kunci event_id (${ev.event_id}).`,
        duplicate: true,
      });
      continue;
    }
    seenEventIds.add(ev.event_id);

    const tokenTimeKey = `${ev.token}__${ev.timestamp_utc}`;
    const existingSameTime = seenTokenTimes.get(tokenTimeKey);
    if (existingSameTime) {
      const distSameTime = haversineDistanceMeters(
        existingSameTime.latitude,
        existingSameTime.longitude,
        ev.latitude,
        ev.longitude
      );
      validated.push({
        raw: ev,
        valid: false,
        reason:
          distSameTime > 200
            ? `Konflik timestamp: koordinat berbeda ${Math.round(distSameTime)} m pada waktu yang sama.`
            : 'Duplikasi observasi token pada timestamp identik.',
        duplicate: true,
      });
      continue;
    }
    seenTokenTimes.set(tokenTimeKey, ev);
    validated.push({ raw: ev, valid: true, reason: 'Valid', duplicate: false });
  }

  // Tahap 2: Kelompokkan & urutkan event per token secara kronologis
  const eventsByToken = new Map<string, typeof validated>();
  for (const item of validated) {
    const list = eventsByToken.get(item.raw.token) ?? [];
    list.push(item);
    eventsByToken.set(item.raw.token, list);
  }
  for (const list of eventsByToken.values()) {
    list.sort(
      (a, b) => Date.parse(a.raw.timestamp_utc) - Date.parse(b.raw.timestamp_utc)
    );
  }

  const processedEvents: ProcessedEvent[] = [];
  const physicalSegments: PhysicalSegment[] = [];
  const trips: TripRecord[] = [];
  const nodeVisits: NodeVisit[] = [];

  let segCounter = 1;
  let tripCounter = 1;
  let visitCounter = 1;

  // Track stok events for interval metrics
  const zoneEntries: { zona_id: string; token: string; timeMs: number }[] = [];
  const zoneExits: { zona_id: string; token: string; timeMs: number }[] = [];
  const zoneInitialPresent: { zona_id: string; token: string; timeMs: number }[] = [];
  const zoneAmbiguousResolutions: { zona_id: string; token: string; timeMs: number; delta: number }[] = [];

  // Tahap 3, 4, 5, 6 per token
  for (const [token, tokenItems] of eventsByToken.entries()) {
    let confirmedZoneState: ZonePresenceState = 'OUTSIDE';
    let confirmedZoneId: string | null = null;
    let pendingCandidateZoneId: string | null = null;
    let pendingCandidateCount = 0;

    let prevValidEvent: ProcessedEvent | null = null;
    const validTokenEvents: ProcessedEvent[] = [];
    const tokenNodeTrack: {
      node: TransportNode;
      enterMs: number;
      lastMs: number;
      enterWib: string;
      lastWib: string;
      samples: number;
    }[] = [];
    let activeNodeVisit: {
      node: TransportNode;
      enterMs: number;
      lastMs: number;
      enterWib: string;
      lastWib: string;
      samples: number;
    } | null = null;

    for (let idx = 0; idx < tokenItems.length; idx++) {
      const item = tokenItems[idx];
      const raw = item.raw;
      const tMs = Date.parse(raw.timestamp_utc);
      const wib = formatWIB(raw.timestamp_utc);

      if (!item.valid) {
        processedEvents.push({
          ...raw,
          waktu_lokal_wib: wib,
          valid: false,
          alasan_validasi: item.reason,
          duplikat: item.duplicate,
          jarak_sebelumnya_km: 0,
          durasi_sebelumnya_jam: 0,
          kecepatan_kmh: 0,
          status_zona_sebelum: confirmedZoneState,
          status_zona_sesudah: 'UNKNOWN',
          zona_id: null,
          zona_nama: null,
          transisi_zona: 'NONE',
          estimasi_waktu_melintas_utc: null,
          simpul_terdekat_id: null,
          simpul_status: 'OUTSIDE',
          jarak_ke_simpul_m: null,
          klasifikasi_gerak: 'DATA_TIDAK_VALID',
          skor_kualitas: 0,
          flag_investigasi: true,
          alasan_keputusan: item.reason,
        });
        continue;
      }

      const { zone: rawZone, distEdgeM } = findZoneForPoint(
        raw.latitude,
        raw.longitude,
        zones
      );
      const nearestNode = findNearestNode(
        raw.latitude,
        raw.longitude,
        raw.akurasi_horizontal_m,
        nodes
      );

      // Evaluasi kualitas posisi & ambiguitas batas zona
      const qualityAcc = Math.max(
        0,
        1 - raw.akurasi_horizontal_m / Math.max(config.batas_akurasi_maks_m * 1.5, 1)
      );
      const sourceBonus =
        raw.sumber_estimasi === 'GPS'
          ? 0.25
          : raw.sumber_estimasi === 'WIFI'
            ? 0.2
            : raw.sumber_estimasi === 'TA'
              ? 0.1
              : 0;
      const skorKualitas = Math.min(1, Math.max(0.1, qualityAcc * 0.75 + sourceBonus));

      const isBoundaryAmbiguous =
        raw.akurasi_horizontal_m > config.batas_akurasi_maks_m ||
        (distEdgeM < config.buffer_histeresis_m &&
          raw.akurasi_horizontal_m > distEdgeM * 1.15);

      let jarakKm = 0;
      let durasiJam = 0;
      let kecepatanKmh = 0;
      let klasifikasiGerak: ProcessedEvent['klasifikasi_gerak'] = 'DIAM';
      let flagInvestigasi = false;
      const decisionReasons: string[] = [];

      if (prevValidEvent) {
        const prevMs = Date.parse(prevValidEvent.timestamp_utc);
        durasiJam = Math.max(0, (tMs - prevMs) / 3600000);
        jarakKm = haversineDistanceKm(
          prevValidEvent.latitude,
          prevValidEvent.longitude,
          raw.latitude,
          raw.longitude
        );
        kecepatanKmh = durasiJam > 0 ? jarakKm / durasiJam : 0;

        const durasiMenit = durasiJam * 60;
        const jarakMeter = jarakKm * 1000;
        const combinedUncertainty =
          prevValidEvent.akurasi_horizontal_m + raw.akurasi_horizontal_m;

        // Cek apakah ini penerbangan antar bandara saat ada gap
        const prevNodeObj = prevValidEvent.simpul_terdekat_id
          ? nodes.find((n) => n.simpul_id === prevValidEvent!.simpul_terdekat_id) ?? null
          : null;
        const isFlightAirportPair =
          prevNodeObj?.tipe === 'BANDARA' &&
          nearestNode.node?.tipe === 'BANDARA' &&
          prevNodeObj.simpul_id !== nearestNode.node.simpul_id &&
          kecepatanKmh >= 220 &&
          kecepatanKmh <= config.ambang_kecepatan_anomali_kmh;

        // Cek ping-pong handover dengan event berikutnya
        const nextValidRaw = tokenItems
          .slice(idx + 1)
          .find((x) => x.valid)?.raw;
        let isPingPongBack = false;
        if (nextValidRaw) {
          const dtNextMin =
            (Date.parse(nextValidRaw.timestamp_utc) - tMs) / 60000;
          const distBackToPrev = haversineDistanceMeters(
            prevValidEvent.latitude,
            prevValidEvent.longitude,
            nextValidRaw.latitude,
            nextValidRaw.longitude
          );
          if (
            dtNextMin <= 20 &&
            distBackToPrev <= Math.max(450, combinedUncertainty) &&
            jarakMeter > 250 &&
            (kecepatanKmh > config.ambang_handover_kecepatan_pingpong_kmh ||
              raw.cell_id !== prevValidEvent.cell_id)
          ) {
            isPingPongBack = true;
          }
        }

        if (kecepatanKmh > config.ambang_kecepatan_anomali_kmh) {
          klasifikasiGerak = 'ANOMALI_KECEPATAN';
          flagInvestigasi = true;
          decisionReasons.push(
            `Flag investigasi: v=${kecepatanKmh.toFixed(1)} km/jam > ${config.ambang_kecepatan_anomali_kmh} km/jam.`
          );
        } else if (durasiMenit > config.ambang_gap_menit && !isFlightAirportPair) {
          klasifikasiGerak = 'GAP_SINYAL';
          flagInvestigasi = true;
          decisionReasons.push(
            `Gap sinyal panjang Δt=${Math.round(durasiMenit)} menit (> ${config.ambang_gap_menit} menit); bukan bukti tinggal.`
          );
        } else if (isBoundaryAmbiguous) {
          klasifikasiGerak = 'AMBIGU_POSISI';
          decisionReasons.push(
            `Posisi ambigu pada batas zona/akurasi rendah (u=${raw.akurasi_horizontal_m} m, tepi=${Math.round(distEdgeM)} m).`
          );
        } else if (
          isPingPongBack ||
          (raw.cell_id !== prevValidEvent.cell_id &&
            jarakMeter > 30 &&
            (jarakMeter <= combinedUncertainty ||
              jarakMeter < config.jarak_fisik_min_m)) ||
          (jarakMeter > 30 &&
            jarakMeter < config.jarak_fisik_min_m &&
            raw.sumber_estimasi !== 'GPS')
        ) {
          klasifikasiGerak = 'GERAK_TEKNIS_HANDOVER';
          decisionReasons.push(
            `Gerak teknis (handover BTS ${prevValidEvent.cell_id}→${raw.cell_id}): Δd=${Math.round(jarakMeter)} m, u₁+u₂=${combinedUncertainty} m${isPingPongBack ? ', pola ping-pong' : ''}; 0 segmen fisik.`
          );
        } else if (jarakMeter >= config.jarak_fisik_min_m) {
          klasifikasiGerak = 'PERGERAKAN_FISIK';
          decisionReasons.push(
            `Pergerakan fisik terverifikasi: Δd=${jarakKm.toFixed(2)} km dalam ${(durasiJam * 60).toFixed(1)} menit (v=${kecepatanKmh.toFixed(1)} km/jam).`
          );
        } else {
          klasifikasiGerak = 'DIAM';
          decisionReasons.push(
            `Stasioner/diam dalam sel/lokasi yang sama (Δd=${Math.round(jarakMeter)} m).`
          );
        }
      } else {
        if (isBoundaryAmbiguous) {
          klasifikasiGerak = 'AMBIGU_POSISI';
          decisionReasons.push(
            `Observasi awal berstatus AMBIGU (u=${raw.akurasi_horizontal_m} m).`
          );
        } else {
          klasifikasiGerak = 'DIAM';
          decisionReasons.push('Observasi awal token pada pemantauan.');
        }
      }

      // Tahap 4: Mesin status zona (usulan MPV)
      const statusSebelum: ZonePresenceState =
        prevValidEvent?.status_zona_sesudah ?? confirmedZoneState;
      let statusSesudah: ZonePresenceState = confirmedZoneState;
      let transisiZona: ZoneTransitionType = 'NONE';
      let estimasiMelintasUtc: string | null = null;
      let resolvedZoneId: string | null = confirmedZoneId;

      if (
        isBoundaryAmbiguous ||
        klasifikasiGerak === 'ANOMALI_KECEPATAN' ||
        klasifikasiGerak === 'GAP_SINYAL'
      ) {
        // UNKNOWN/AMBIGUOUS tidak menghasilkan ENTRY/EXIT terkonfirmasi
        statusSesudah =
          klasifikasiGerak === 'GAP_SINYAL' ? 'UNKNOWN' : 'AMBIGUOUS';
        transisiZona = 'AMBIGUOUS_HOLD';
        resolvedZoneId = confirmedZoneId;
        decisionReasons.push(
          'Mesin status zona: mempertahankan status tanpa memaksakan ENTRY/EXIT.'
        );
      } else if (klasifikasiGerak === 'GERAK_TEKNIS_HANDOVER') {
        // Handover tidak boleh memicu perpindahan zona fisik
        statusSesudah = confirmedZoneState;
        transisiZona = confirmedZoneState === 'INSIDE' ? 'STAY' : 'NONE';
        resolvedZoneId = confirmedZoneId;
        decisionReasons.push(
          'Handover BTS tidak memicu transisi zona ENTRY/EXIT.'
        );
      } else {
        const observedZoneId = rawZone ? rawZone.zona_id : null;
        const isFirstObservation = prevValidEvent === null;

        if (isFirstObservation) {
          if (observedZoneId) {
            statusSesudah = 'INSIDE';
            resolvedZoneId = observedZoneId;
            transisiZona = 'INITIAL_PRESENT';
            confirmedZoneState = 'INSIDE';
            confirmedZoneId = observedZoneId;
            zoneInitialPresent.push({
              zona_id: observedZoneId,
              token,
              timeMs: tMs,
            });
            decisionReasons.push(
              `Observasi pertama di dalam ${rawZone!.nama}: dicatat INITIAL_PRESENT (bukan ENTRY).`
            );
          } else {
            statusSesudah = 'OUTSIDE';
            resolvedZoneId = null;
            transisiZona = 'NONE';
            confirmedZoneState = 'OUTSIDE';
            confirmedZoneId = null;
          }
        } else {
          // Periksa konfirmasi berulang k
          if (observedZoneId !== confirmedZoneId) {
            if (pendingCandidateZoneId === observedZoneId) {
              pendingCandidateCount += 1;
            } else {
              pendingCandidateZoneId = observedZoneId;
              pendingCandidateCount = 1;
            }

            if (pendingCandidateCount >= config.konfirmasi_berulang_k) {
              const prevMs = Date.parse(prevValidEvent!.timestamp_utc);
              const midMs = Math.round((prevMs + tMs) / 2);
              estimasiMelintasUtc = new Date(midMs).toISOString();

              if (confirmedZoneId && !observedZoneId) {
                // INSIDE -> OUTSIDE = EXIT
                transisiZona = 'EXIT';
                statusSesudah = 'OUTSIDE';
                zoneExits.push({
                  zona_id: confirmedZoneId,
                  token,
                  timeMs: midMs,
                });
                decisionReasons.push(
                  `Transisi INSIDE→OUTSIDE: EXIT dari ${confirmedZoneId} (est. ${formatTimeShortWIB(estimasiMelintasUtc)} WIB).`
                );
                confirmedZoneState = 'OUTSIDE';
                confirmedZoneId = null;
                resolvedZoneId = null;
              } else if (!confirmedZoneId && observedZoneId) {
                // OUTSIDE -> INSIDE = ENTRY
                transisiZona = 'ENTRY';
                statusSesudah = 'INSIDE';
                zoneEntries.push({
                  zona_id: observedZoneId,
                  token,
                  timeMs: midMs,
                });
                decisionReasons.push(
                  `Transisi OUTSIDE→INSIDE: ENTRY ke ${rawZone!.nama} (est. ${formatTimeShortWIB(estimasiMelintasUtc)} WIB).`
                );
                confirmedZoneState = 'INSIDE';
                confirmedZoneId = observedZoneId;
                resolvedZoneId = observedZoneId;
              } else if (
                confirmedZoneId &&
                observedZoneId &&
                confirmedZoneId !== observedZoneId
              ) {
                // A -> B: catat EXIT A dan ENTRY B
                transisiZona = 'ENTRY';
                statusSesudah = 'INSIDE';
                zoneExits.push({
                  zona_id: confirmedZoneId,
                  token,
                  timeMs: midMs,
                });
                zoneEntries.push({
                  zona_id: observedZoneId,
                  token,
                  timeMs: midMs,
                });
                decisionReasons.push(
                  `Perubahan zona ${confirmedZoneId}→${observedZoneId}: mencatat EXIT ${confirmedZoneId} & ENTRY ${observedZoneId}.`
                );
                confirmedZoneState = 'INSIDE';
                confirmedZoneId = observedZoneId;
                resolvedZoneId = observedZoneId;
              }
              pendingCandidateZoneId = null;
              pendingCandidateCount = 0;
            } else {
              // Menunggu konfirmasi ke-k
              statusSesudah = confirmedZoneState;
              transisiZona = 'AMBIGUOUS_HOLD';
              resolvedZoneId = confirmedZoneId;
              decisionReasons.push(
                `Menunggu konfirmasi berulang (${pendingCandidateCount}/${config.konfirmasi_berulang_k}) untuk mencegah ping-pong batas.`
              );
            }
          } else {
            pendingCandidateZoneId = null;
            pendingCandidateCount = 0;
            if (observedZoneId) {
              if (statusSebelum === 'UNKNOWN' || statusSebelum === 'AMBIGUOUS') {
                zoneAmbiguousResolutions.push({
                  zona_id: observedZoneId,
                  token,
                  timeMs: tMs,
                  delta: 0,
                });
              }
              transisiZona = 'STAY';
              statusSesudah = 'INSIDE';
              confirmedZoneState = 'INSIDE';
              resolvedZoneId = observedZoneId;
            } else {
              transisiZona = 'NONE';
              statusSesudah = 'OUTSIDE';
              confirmedZoneState = 'OUTSIDE';
              resolvedZoneId = null;
            }
          }
        }
      }

      // Kunjungan simpul (butuh masuk-tinggal-keluar atau urutan observasi simpul)
      if (nearestNode.node && nearestNode.status === 'INSIDE') {
        if (
          activeNodeVisit &&
          activeNodeVisit.node.simpul_id === nearestNode.node.simpul_id
        ) {
          activeNodeVisit.lastMs = tMs;
          activeNodeVisit.lastWib = wib;
          activeNodeVisit.samples += 1;
        } else {
          if (activeNodeVisit) {
            tokenNodeTrack.push(activeNodeVisit);
          }
          activeNodeVisit = {
            node: nearestNode.node,
            enterMs: tMs,
            lastMs: tMs,
            enterWib: wib,
            lastWib: wib,
            samples: 1,
          };
        }
      } else if (activeNodeVisit && nearestNode.status === 'OUTSIDE') {
        // Token keluar dari simpul
        const dwellMin = (activeNodeVisit.lastMs - activeNodeVisit.enterMs) / 60000;
        const confirmed =
          dwellMin >= config.dwell_simpul_min_menit ||
          activeNodeVisit.samples >= 2;
        nodeVisits.push({
          kunjungan_id: `KNJ-${String(visitCounter++).padStart(3, '0')}`,
          simpul_id: activeNodeVisit.node.simpul_id,
          simpul_nama: activeNodeVisit.node.nama,
          tipe_simpul: activeNodeVisit.node.tipe,
          token,
          waktu_masuk_utc: new Date(activeNodeVisit.enterMs).toISOString(),
          waktu_keluar_utc: raw.timestamp_utc,
          waktu_masuk_wib: activeNodeVisit.enterWib,
          waktu_keluar_wib: wib,
          dwell_menit: Math.round(dwellMin),
          konsisten_lintasan: true,
          terkonfirmasi: confirmed,
          alasan_keputusan: confirmed
            ? `Bukti masuk–tinggal (${Math.round(dwellMin)} mnt)–keluar simpul terpenuhi.`
            : `Dwell simpul (${Math.round(dwellMin)} mnt) di bawah batas ${config.dwell_simpul_min_menit} mnt.`,
        });
        activeNodeVisit = null;
      }

      const processed: ProcessedEvent = {
        ...raw,
        waktu_lokal_wib: wib,
        valid: true,
        alasan_validasi: 'Lolos validasi struktur & koordinat',
        duplikat: false,
        jarak_sebelumnya_km: Number(jarakKm.toFixed(3)),
        durasi_sebelumnya_jam: Number(durasiJam.toFixed(4)),
        kecepatan_kmh: Number(kecepatanKmh.toFixed(1)),
        status_zona_sebelum: statusSebelum,
        status_zona_sesudah: statusSesudah,
        zona_id: resolvedZoneId,
        zona_nama:
          zones.find((z) => z.zona_id === resolvedZoneId)?.nama ?? null,
        transisi_zona: transisiZona,
        estimasi_waktu_melintas_utc: estimasiMelintasUtc,
        simpul_terdekat_id: nearestNode.node?.simpul_id ?? null,
        simpul_status: nearestNode.status,
        jarak_ke_simpul_m: nearestNode.distM,
        klasifikasi_gerak: klasifikasiGerak,
        skor_kualitas: Number(skorKualitas.toFixed(2)),
        flag_investigasi: flagInvestigasi,
        alasan_keputusan: decisionReasons.join(' '),
      };

      processedEvents.push(processed);
      validTokenEvents.push(processed);

      // Buat Segmen Fisik jika PERGERAKAN_FISIK (atau pergerakan antar simpul valid)
      if (
        prevValidEvent &&
        klasifikasiGerak === 'PERGERAKAN_FISIK' &&
        durasiJam > 0
      ) {
        const prevNode = prevValidEvent.simpul_terdekat_id
          ? nodes.find((n) => n.simpul_id === prevValidEvent!.simpul_terdekat_id) ?? null
          : null;
        const modeRes = inferTransportMode(
          {
            speedKmh: kecepatanKmh,
            distKm: jarakKm,
            durasiJam,
            lat1: prevValidEvent.latitude,
            lon1: prevValidEvent.longitude,
            lat2: raw.latitude,
            lon2: raw.longitude,
            node1: prevNode,
            node1Status: prevValidEvent.simpul_status,
            node2: nearestNode.node,
            node2Status: nearestNode.status,
            qualityScore: (prevValidEvent.skor_kualitas + skorKualitas) / 2,
            isGapFlightCandidate:
              durasiJam * 60 > 30 &&
              prevNode?.tipe === 'BANDARA' &&
              nearestNode.node?.tipe === 'BANDARA',
          },
          corridors
        );

        physicalSegments.push({
          segmen_id: `SEG-${String(segCounter++).padStart(4, '0')}`,
          token,
          operator: raw.operator,
          event_asal_id: prevValidEvent.event_id,
          event_tujuan_id: raw.event_id,
          waktu_mulai_utc: prevValidEvent.timestamp_utc,
          waktu_selesai_utc: raw.timestamp_utc,
          waktu_mulai_wib: prevValidEvent.waktu_lokal_wib,
          waktu_selesai_wib: wib,
          zona_asal_id: prevValidEvent.zona_id,
          zona_tujuan_id: resolvedZoneId,
          lat_asal: prevValidEvent.latitude,
          lon_asal: prevValidEvent.longitude,
          lat_tujuan: raw.latitude,
          lon_tujuan: raw.longitude,
          jarak_geodesik_km: Number(jarakKm.toFixed(2)),
          jarak_jaringan_km: Number((jarakKm * 1.12).toFixed(2)),
          durasi_jam: Number(durasiJam.toFixed(3)),
          kecepatan_bergerak_kmh: Number(kecepatanKmh.toFixed(1)),
          moda: modeRes.moda,
          alasan_moda: modeRes.alasan,
          simpul_asal_id:
            prevValidEvent.simpul_status !== 'OUTSIDE'
              ? prevValidEvent.simpul_terdekat_id
              : null,
          simpul_tujuan_id:
            nearestNode.status !== 'OUTSIDE'
              ? nearestNode.node?.simpul_id ?? null
              : null,
          skor_kualitas: Number(
            ((prevValidEvent.skor_kualitas + skorKualitas) / 2).toFixed(2)
          ),
          trip_id: null,
        });
      }

      prevValidEvent = processed;
    }

    // Tutup kunjungan simpul jika masih berada di simpul saat akhir simulasi
    if (activeNodeVisit) {
      const dwellMin = (activeNodeVisit.lastMs - activeNodeVisit.enterMs) / 60000;
      const confirmed = dwellMin >= config.dwell_simpul_min_menit;
      nodeVisits.push({
        kunjungan_id: `KNJ-${String(visitCounter++).padStart(3, '0')}`,
        simpul_id: activeNodeVisit.node.simpul_id,
        simpul_nama: activeNodeVisit.node.nama,
        tipe_simpul: activeNodeVisit.node.tipe,
        token,
        waktu_masuk_utc: new Date(activeNodeVisit.enterMs).toISOString(),
        waktu_keluar_utc: new Date(activeNodeVisit.lastMs).toISOString(),
        waktu_masuk_wib: activeNodeVisit.enterWib,
        waktu_keluar_wib: activeNodeVisit.lastWib,
        dwell_menit: Math.round(dwellMin),
        konsisten_lintasan: activeNodeVisit.samples >= 2,
        terkonfirmasi: confirmed,
        alasan_keputusan: confirmed
          ? `Tercatat tinggal di simpul ${Math.round(dwellMin)} mnt hingga akhir window.`
          : `Belum ada bukti keluar & dwell (${Math.round(dwellMin)} mnt) di bawah ambang.`,
      });
    }

    // Tahap 5: Bangun episode zona & identifikasi Perjalanan (Trip) berdasarkan STL
    const tokenSegs = physicalSegments.filter((s) => s.token === token);
    if (tokenSegs.length > 0) {
      // Kumpulkan episode stay per zona untuk setiap event valid
      interface ZoneEpisode {
        zona_id: string;
        provinsi: string;
        startMs: number;
        endMs: number;
        dwellHours: number;
        firstEvent: ProcessedEvent;
        lastEvent: ProcessedEvent;
      }

      const episodes: ZoneEpisode[] = [];
      for (const ev of validTokenEvents) {
        if (!ev.zona_id || ev.status_zona_sesudah !== 'INSIDE') continue;
        const evMs = Date.parse(ev.timestamp_utc);
        const zObj = zones.find((z) => z.zona_id === ev.zona_id);
        const prov = zObj?.provinsi ?? 'UNK';
        const lastEp = episodes[episodes.length - 1];

        if (lastEp && lastEp.zona_id === ev.zona_id) {
          const deltaMin = (evMs - lastEp.endMs) / 60000;
          // Gap sinyal BUKAN bukti tinggal
          if (
            deltaMin <= config.ambang_gap_menit &&
            ev.klasifikasi_gerak !== 'GAP_SINYAL'
          ) {
            lastEp.dwellHours += deltaMin / 60;
            lastEp.endMs = evMs;
            lastEp.lastEvent = ev;
          } else {
            episodes.push({
              zona_id: ev.zona_id,
              provinsi: prov,
              startMs: evMs,
              endMs: evMs,
              dwellHours: 0,
              firstEvent: ev,
              lastEvent: ev,
            });
          }
        } else {
          episodes.push({
            zona_id: ev.zona_id,
            provinsi: prov,
            startMs: evMs,
            endMs: evMs,
            dwellHours: 0,
            firstEvent: ev,
            lastEvent: ev,
          });
        }
      }

      if (episodes.length >= 2) {
        let originEpIdx = 0;
        for (let i = 1; i < episodes.length; i++) {
          const originEp = episodes[originEpIdx];
          const currEp = episodes[i];
          if (currEp.zona_id === originEp.zona_id) continue;

          const isSameProvince = originEp.provinsi === currEp.provinsi;
          const stlNeeded = isSameProvince
            ? config.stl_intraprovinsi_jam
            : config.stl_antarprovinsi_jam;
          const isFinalEpisode = i === episodes.length - 1;
          const lolosStl = currEp.dwellHours >= stlNeeded - 1e-6;

          if (lolosStl || isFinalEpisode) {
            // Segmen yang membentuk perjalanan ini
            const tripSegs = tokenSegs.filter(
              (s) =>
                Date.parse(s.waktu_mulai_utc) >= originEp.endMs - 1000 &&
                Date.parse(s.waktu_selesai_utc) <= currEp.startMs + 1000
            );

            if (tripSegs.length === 0) continue;

            const tripId = `TRP-${String(tripCounter++).padStart(4, '0')}`;
            tripSegs.forEach((s) => {
              s.trip_id = tripId;
            });

            const totalDist = tripSegs.reduce(
              (acc, s) => acc + s.jarak_geodesik_km,
              0
            );
            const departUtc = tripSegs[0].waktu_mulai_utc;
            const arriveUtc = tripSegs[tripSegs.length - 1].waktu_selesai_utc;
            const tripDurJam = Math.max(
              0.01,
              (Date.parse(arriveUtc) - Date.parse(departUtc)) / 3600000
            );

            // Moda utama: moda dengan jarak tempuh terpanjang (KAK U07 multimoda)
            const distByMode = new Map<TransportMode, number>();
            const modesSet: TransportMode[] = [];
            for (const s of tripSegs) {
              distByMode.set(
                s.moda,
                (distByMode.get(s.moda) ?? 0) + s.jarak_geodesik_km
              );
              if (!modesSet.includes(s.moda)) modesSet.push(s.moda);
            }
            let mainMode: TransportMode = 'UNKNOWN';
            let maxModeDist = -1;
            for (const [m, d] of distByMode.entries()) {
              if (d > maxModeDist) {
                maxModeDist = d;
                mainMode = m;
              }
            }

            const transitZones = episodes
              .slice(originEpIdx + 1, i)
              .map((ep) => ep.zona_id)
              .filter((zid) => zid !== originEp.zona_id && zid !== currEp.zona_id);

            const originZona = zones.find((z) => z.zona_id === originEp.zona_id);
            const destZona = zones.find((z) => z.zona_id === currEp.zona_id);
            const cakupan: TripRecord['cakupan'] =
              originEp.zona_id === currEp.zona_id
                ? 'INTRAZONA'
                : isSameProvince
                  ? 'INTRAPROVINSI'
                  : 'ANTARPROVINSI';

            const contractual =
              lolosStl && originEp.zona_id !== currEp.zona_id;

            trips.push({
              trip_id: tripId,
              token,
              operator: currEp.firstEvent.operator,
              origin_zona_id: originEp.zona_id,
              origin_zona_nama: originZona?.nama ?? originEp.zona_id,
              dest_zona_id: currEp.zona_id,
              dest_zona_nama: destZona?.nama ?? currEp.zona_id,
              waktu_berangkat_utc: departUtc,
              waktu_tiba_utc: arriveUtc,
              waktu_berangkat_wib: formatWIB(departUtc),
              waktu_tiba_wib: formatWIB(arriveUtc),
              durasi_trip_jam: Number(tripDurJam.toFixed(2)),
              dwell_tujuan_jam: Number(currEp.dwellHours.toFixed(2)),
              stl_diterapkan_jam: stlNeeded,
              cakupan,
              lolos_stl: lolosStl,
              pergerakan_kontraktual: contractual,
              jumlah_segmen: tripSegs.length,
              segmen_ids: tripSegs.map((s) => s.segmen_id),
              total_jarak_km: Number(totalDist.toFixed(2)),
              kecepatan_rata_trip_kmh: Number(
                (totalDist / tripDurJam).toFixed(1)
              ),
              moda_utama: mainMode,
              daftar_moda: modesSet,
              transit_zona_ids: transitZones,
              alasan_keputusan: lolosStl
                ? `Dwell di tujuan ${currEp.dwellHours.toFixed(1)} jam >= STL ${stlNeeded} jam (${cakupan}); transit ${transitZones.length} zona bukan tujuan. Sah sebagai ${contractual ? 'PERGERAKAN kontraktual' : 'trip lokal'}.`
                : `Dwell di tujuan hanya ${currEp.dwellHours.toFixed(1)} jam < STL ${stlNeeded} jam (${cakupan}); belum memenuhi syarat tujuan aktivitas kontraktual.`,
            });

            if (lolosStl) {
              originEpIdx = i;
            }
          }
        }
      }
    }
  }

  // Urutkan semua processedEvents secara global berdasarkan timestamp
  processedEvents.sort(
    (a, b) => Date.parse(a.timestamp_utc) - Date.parse(b.timestamp_utc)
  );

  // Tentukan interval simulasi
  const validTimes = processedEvents
    .filter((e) => e.valid)
    .map((e) => Date.parse(e.timestamp_utc));
  const minTimeMs =
    validTimes.length > 0 ? Math.min(...validTimes) : Date.now();
  const maxTimeMs =
    validTimes.length > 0 ? Math.max(...validTimes) : minTimeMs + 3600000;

  // Bulatkan batas window ke jam penuh atau gunakan minTime..maxTime
  const stepMs = Math.max(5, config.window_time_menit) * 60000;
  const startWindowMs = Math.floor(minTimeMs / stepMs) * stepMs;
  const endWindowMs = Math.max(
    startWindowMs + stepMs,
    Math.ceil((maxTimeMs + 1) / stepMs) * stepMs
  );

  // Hitung Snapshot per batas waktu [t_0, t_1) dengan TTL observasi
  const snapshots: ZoneSnapshot[] = [];
  const ttlMs = config.ttl_observasi_menit * 60000;

  // Tracking status terakhir per token pada waktu snapshot t
  const validSorted = processedEvents.filter((e) => e.valid);

  for (let t = startWindowMs; t <= endWindowMs; t += stepMs) {
    const perZona: ZoneSnapshot['per_zona'] = {};
    for (const z of zones) {
      perZona[z.zona_id] = {
        stok: initialStockOverride[z.zona_id] ?? 0,
        densitas: 0,
        entry_kumulatif: 0,
        exit_kumulatif: 0,
        ttl_expired_kumulatif: 0,
      };
    }

    // Cek posisi token pada waktu snapshot t
    const tokenLastState = new Map<
      string,
      { zona_id: string | null; status: ZonePresenceState; lastTimeMs: number }
    >();

    for (const ev of validSorted) {
      const evMs = Date.parse(ev.timestamp_utc);
      if (evMs > t) break;
      tokenLastState.set(ev.token, {
        zona_id: ev.zona_id,
        status: ev.status_zona_sesudah,
        lastTimeMs: evMs,
      });
    }

    for (const st of tokenLastState.values()) {
      if (st.zona_id && st.status === 'INSIDE' && perZona[st.zona_id]) {
        if (t - st.lastTimeMs > ttlMs) {
          perZona[st.zona_id].ttl_expired_kumulatif += 1;
        } else {
          perZona[st.zona_id].stok += 1;
        }
      }
    }

    // Jika ada stok awal override (mis. U05 Zona A = 100), tambahkan entry-exit kumulatif terhadap stok awal
    for (const z of zones) {
      const baseInit = initialStockOverride[z.zona_id] ?? 0;
      const entriesUntilT = zoneEntries.filter(
        (e) => e.zona_id === z.zona_id && e.timeMs <= t
      ).length;
      const exitsUntilT = zoneExits.filter(
        (e) => e.zona_id === z.zona_id && e.timeMs <= t
      ).length;
      perZona[z.zona_id].entry_kumulatif = entriesUntilT;
      perZona[z.zona_id].exit_kumulatif = exitsUntilT;

      if (baseInit > 0) {
        // Jika menggunakan model stok agregat + token teramati, pastikan stok konsisten:
        // Di sini token teramati sudah masuk hitungan perZona[z.zona_id].stok;
        // Untuk zona dengan initialStockOverride, stok akhir = baseInit + entries - exits - ttl_expired
        const ttlLost = perZona[z.zona_id].ttl_expired_kumulatif;
        perZona[z.zona_id].stok = Math.max(
          0,
          baseInit + entriesUntilT - exitsUntilT - ttlLost
        );
      }
      perZona[z.zona_id].densitas = Number(
        (perZona[z.zona_id].stok / Math.max(0.01, z.luas_km2)).toFixed(2)
      );
    }

    const isoSnap = new Date(t).toISOString();
    snapshots.push({
      snapshot_utc: isoSnap,
      snapshot_wib: formatWIB(isoSnap),
      per_zona: perZona,
    });
  }

  // Indikator Zona & Rekonsiliasi Stok selama keseluruhan interval
  const zoneMetrics: ZoneIntervalMetric[] = zones.map((z) => {
    const stokAwal = initialStockOverride[z.zona_id] ?? 0;
    const entries = zoneEntries.filter((e) => e.zona_id === z.zona_id);
    const exits = zoneExits.filter((e) => e.zona_id === z.zona_id);
    const initPresents = zoneInitialPresent.filter(
      (e) => e.zona_id === z.zona_id
    );

    const lastSnap = snapshots[snapshots.length - 1]?.per_zona[z.zona_id];
    const ttlExpired = lastSnap?.ttl_expired_kumulatif ?? 0;

    // Hitung stok akhir sesuai rumus rekonsiliasi:
    // N akhir = N awal + E - X + koreksi status (inisialisasi, kedaluwarsa, resolusi ambigu)
    const koreksiInis = stokAwal > 0 ? 0 : initPresents.length;
    const koreksiTtl = -ttlExpired;
    const koreksiAmbigu = zoneAmbiguousResolutions
      .filter((r) => r.zona_id === z.zona_id)
      .reduce((acc, r) => acc + r.delta, 0);
    const koreksiTotal = koreksiInis + koreksiTtl + koreksiAmbigu;

    const entryCount = entries.length;
    const exitCount = exits.length;
    const stokAkhir = Math.max(
      0,
      stokAwal + entryCount - exitCount + koreksiTotal
    );

    const avgDensitas =
      snapshots.length > 0
        ? snapshots.reduce(
            (acc, s) => acc + (s.per_zona[z.zona_id]?.densitas ?? 0),
            0
          ) / snapshots.length
        : 0;

    const tripMasuk = trips.filter(
      (tr) => tr.pergerakan_kontraktual && tr.dest_zona_id === z.zona_id
    ).length;
    const tripKeluar = trips.filter(
      (tr) => tr.pergerakan_kontraktual && tr.origin_zona_id === z.zona_id
    ).length;

    // Estimasi populasi opsional (per operator bobot ekspansi * koreksi multi-SIM)
    let estimasiOrang: number | null = null;
    let densitasOrang: number | null = null;
    if (config.aktifkan_estimasi_populasi) {
      const tokensInZone = new Map<string, string>();
      for (const ev of validSorted) {
        if (ev.zona_id === z.zona_id && ev.status_zona_sesudah === 'INSIDE') {
          tokensInZone.set(ev.token, ev.operator);
        }
      }
      let weightedSum = 0;
      for (const op of tokensInZone.values()) {
        const w = config.bobot_ekspansi_operator[op] ?? 2.5;
        weightedSum += w * config.faktor_koreksi_multisim;
      }
      // Jika ada stokAwal sintetis, skalakan proporsional dengan rata-rata bobot
      if (stokAwal > 0) {
        weightedSum = stokAkhir * 2.4 * config.faktor_koreksi_multisim;
      }
      estimasiOrang = Math.round(weightedSum);
      densitasOrang = Number(
        (estimasiOrang / Math.max(0.01, z.luas_km2)).toFixed(2)
      );
    }

    return {
      zona_id: z.zona_id,
      zona_nama: z.nama,
      provinsi: z.provinsi,
      luas_km2: z.luas_km2,
      interval_mulai_wib: formatWIB(new Date(startWindowMs).toISOString()),
      interval_selesai_wib: formatWIB(new Date(endWindowMs).toISOString()),
      stok_awal: stokAwal,
      entry_event: entryCount,
      exit_event: exitCount,
      token_unik_masuk: new Set(entries.map((e) => e.token)).size,
      token_unik_keluar: new Set(exits.map((e) => e.token)).size,
      koreksi_inisialisasi: koreksiInis,
      koreksi_ttl: koreksiTtl,
      koreksi_ambigu: koreksiAmbigu,
      koreksi_total: koreksiTotal,
      stok_akhir: stokAkhir,
      net_flow_event: entryCount - exitCount,
      trip_masuk_kontraktual: tripMasuk,
      trip_keluar_kontraktual: tripKeluar,
      net_flow_od_kontraktual: tripMasuk - tripKeluar,
      densitas_akhir_token_km2: Number(
        (stokAkhir / Math.max(0.01, z.luas_km2)).toFixed(2)
      ),
      densitas_rata_token_km2: Number(avgDensitas.toFixed(2)),
      estimasi_orang: estimasiOrang,
      densitas_orang_km2: densitasOrang,
    };
  });

  // Matriks OD (hanya trip valid)
  const odMap = new Map<string, TripRecord[]>();
  for (const tr of trips) {
    if (!tr.lolos_stl) continue;
    const key = `${tr.origin_zona_id}__${tr.dest_zona_id}`;
    const list = odMap.get(key) ?? [];
    list.push(tr);
    odMap.set(key, list);
  }
  const odMatrix: ODCell[] = [];
  for (const [key, list] of odMap.entries()) {
    const [oId, dId] = key.split('__');
    const oZona = zones.find((z) => z.zona_id === oId);
    const dZona = zones.find((z) => z.zona_id === dId);
    odMatrix.push({
      origin_zona_id: oId,
      origin_nama: oZona?.nama ?? oId,
      dest_zona_id: dId,
      dest_nama: dZona?.nama ?? dId,
      jumlah_trip_valid: list.length,
      pergerakan_kontraktual: list.filter((x) => x.pergerakan_kontraktual)
        .length,
      rata_jarak_km: Number(
        (
          list.reduce((a, b) => a + b.total_jarak_km, 0) / list.length
        ).toFixed(2)
      ),
      rata_durasi_jam: Number(
        (
          list.reduce((a, b) => a + b.durasi_trip_jam, 0) / list.length
        ).toFixed(2)
      ),
    });
  }

  // Mode share (termasuk UNKNOWN per KAK)
  const validTripsForShare = trips.filter((t) => t.lolos_stl);
  const allModes = new Set<TransportMode>([
    ...physicalSegments.map((s) => s.moda),
    ...validTripsForShare.map((t) => t.moda_utama),
  ]);
  const modeShare = Array.from(allModes).map((m) => {
    const segCount = physicalSegments.filter((s) => s.moda === m).length;
    const tripCount = validTripsForShare.filter((t) => t.moda_utama === m).length;
    return {
      moda: m,
      jumlah_trip: tripCount,
      jumlah_segmen: segCount,
      persentase_trip:
        validTripsForShare.length > 0
          ? Number(((tripCount / validTripsForShare.length) * 100).toFixed(1))
          : 0,
      persentase_segmen:
        physicalSegments.length > 0
          ? Number(((segCount / physicalSegments.length) * 100).toFixed(1))
          : 0,
    };
  });

  const uniqueTokens = new Set(validSorted.map((e) => e.token));
  let estimasiOrangTotal: number | null = null;
  if (config.aktifkan_estimasi_populasi) {
    let totalW = 0;
    for (const tok of uniqueTokens) {
      const sampleEv = validSorted.find((e) => e.token === tok);
      const w = sampleEv
        ? config.bobot_ekspansi_operator[sampleEv.operator] ?? 2.5
        : 2.5;
      totalW += w * config.faktor_koreksi_multisim;
    }
    estimasiOrangTotal = Math.round(totalW);
  }

  return {
    metadata: {
      algoritma_versi: ALGORITMA_VERSI,
      rules_versi: config.versi_konfigurasi,
      master_versi: zones[0]?.versi_master ?? 'Master-Angleb-2026-v1',
      seed,
      skenario_id: skenarioId,
      waktu_proses_iso: new Date().toISOString(),
      interval_mulai_utc: new Date(startWindowMs).toISOString(),
      interval_selesai_utc: new Date(endWindowMs).toISOString(),
    },
    summary: {
      total_raw_events: rawEvents.length,
      valid_events: validSorted.length,
      invalid_or_duplicate_events: rawEvents.length - validSorted.length,
      gerak_teknis_handover: validSorted.filter(
        (e) => e.klasifikasi_gerak === 'GERAK_TEKNIS_HANDOVER'
      ).length,
      pergerakan_segmen_fisik: physicalSegments.length,
      perjalanan_trip_valid: validTripsForShare.length,
      pergerakan_kontraktual: trips.filter((t) => t.pergerakan_kontraktual)
        .length,
      token_unik: uniqueTokens.size,
      estimasi_orang_total: estimasiOrangTotal,
      kunjungan_simpul_terkonfirmasi: nodeVisits.filter((v) => v.terkonfirmasi)
        .length,
      flag_investigasi_total: processedEvents.filter((e) => e.flag_investigasi)
        .length,
      gap_sinyal_total: validSorted.filter(
        (e) => e.klasifikasi_gerak === 'GAP_SINYAL'
      ).length,
      ambigu_total: validSorted.filter(
        (e) => e.klasifikasi_gerak === 'AMBIGU_POSISI'
      ).length,
    },
    events: processedEvents,
    segments: physicalSegments,
    trips,
    nodeVisits,
    zoneMetrics,
    snapshots,
    odMatrix,
    modeShare,
  };
}
