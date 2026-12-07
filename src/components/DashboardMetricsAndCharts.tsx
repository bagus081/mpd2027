import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  GitMerge,
  Navigation,
  PieChart,
  Users,
} from 'lucide-react';
import { RulesConfig, SimulationOutput, TransportMode } from '../types/mpd';
import { ContextualHelpPopover } from './ContextualHelpPopover';

interface DashboardMetricsAndChartsProps {
  output: SimulationOutput;
  config: RulesConfig;
  compactMode?: boolean;
}

const MODE_LABELS: Record<TransportMode, string> = {
  PESAWAT: 'Pesawat',
  KA_CEPAT: 'KA Cepat',
  KA_ANTARKOTA: 'KA Antarkota',
  KA_PERKOTAAN: 'KA Perkotaan (KRL)',
  KAPAL_FERI: 'Kapal Laut / Feri',
  BUS: 'Bus',
  MOBIL: 'Mobil',
  MOTOR: 'Motor',
  ROAD_UNKNOWN: 'Jalan (Tak Teridentifikasi)',
  AMBIGUOUS_NODE: 'Simpul Ambigu',
  UNKNOWN: 'UNKNOWN',
};

const MODE_PALETTE: Record<TransportMode, string> = {
  PESAWAT: '#0284c7',
  KA_CEPAT: '#4f46e5',
  KA_ANTARKOTA: '#7c3aed',
  KA_PERKOTAAN: '#8b5cf6',
  KAPAL_FERI: '#0891b2',
  BUS: '#d97706',
  MOBIL: '#059669',
  MOTOR: '#65a30d',
  ROAD_UNKNOWN: '#64748b',
  AMBIGUOUS_NODE: '#f59e0b',
  UNKNOWN: '#94a3b8',
};

export const KpiStrip: React.FC<{
  output: SimulationOutput;
  config: RulesConfig;
}> = ({ output, config }) => {
  const s = output.summary;

  const cards = [
    {
      label: 'Gerak Teknis',
      value: s.gerak_teknis_handover,
      sub: `dari ${s.total_raw_events} raw event`,
      accent: 'text-amber-700 dark:text-amber-400',
      icon: Activity,
      helpTitle: 'Gerak Teknis (Handover BTS)',
      helpDesc:
        'Perubahan estimasi posisi antarobservasi akibat handover BTS atau noise dalam radius ketidakpastian tanpa bukti perpindahan fisik.',
      helpFormula: 'Δd ≤ (u₁ + u₂) atau pola ping-pong seluler → 0 segmen',
    },
    {
      label: 'Pergerakan (Segmen)',
      value: s.pergerakan_segmen_fisik,
      sub: 'perpindahan fisik valid',
      accent: 'text-emerald-700 dark:text-emerald-400',
      icon: Navigation,
      helpTitle: 'Pergerakan (Segmen Fisik)',
      helpDesc:
        'Perpindahan fisik terverifikasi antara dua lokasi berurutan. Satu trip dapat tersusun atas beberapa segmen transit.',
      helpFormula: 'Δd ≥ jarak_fisik_min & v ≤ 1.000 km/jam',
    },
    {
      label: 'Perjalanan (Trip)',
      value: s.perjalanan_trip_valid,
      sub: `${output.trips.length} total kandidat trip`,
      accent: 'text-sky-700 dark:text-sky-400',
      icon: GitMerge,
      helpTitle: 'Perjalanan (Trip Valid)',
      helpDesc:
        'Perpindahan satu arah antar lokasi aktivitas yang memenuhi STL. Titik transit singkat (mis. 10–15 menit) tidak dipecah menjadi tujuan baru.',
      helpFormula: 'Dwell tujuan ≥ STL (3j intra / 6j antarprovinsi)',
    },
    {
      label: 'PERGERAKAN (Kontrak)',
      value: s.pergerakan_kontraktual,
      sub: 'satuan tabulasi OD',
      accent: 'text-indigo-700 dark:text-indigo-400',
      icon: BarChart3,
      helpTitle: 'PERGERAKAN (Satuan Kontraktual)',
      helpDesc:
        'Satuan tabulasi resmi: perjalanan OD antarkabupaten/kota yang lolos STL dan cakupan, BUKAN jumlah segmen teknis.',
      helpFormula: 'Origin_KabKota ≠ Dest_KabKota & Lolos STL',
    },
    {
      label: 'Token Unik (Perangkat)',
      value: s.token_unik,
      sub: config.aktifkan_estimasi_populasi
        ? `est. ${s.estimasi_orang_total ?? 0} orang`
        : 'kalibrasi orang nonaktif',
      accent: 'text-slate-900 dark:text-white',
      icon: Users,
      helpTitle: 'Orang vs Perangkat (Token)',
      helpDesc:
        'Token unik merepresentasikan perangkat/SIM, bukan otomatis individu manusia unik. Estimasi orang bersifat opsional dengan koreksi multi-SIM.',
      helpFormula: 'Estimasi = Σ (Token × Bobot_Op × Koreksi_MultiSIM)',
    },
    {
      label: 'Kunjungan Simpul',
      value: s.kunjungan_simpul_terkonfirmasi,
      sub: `${s.flag_investigasi_total} flag investigasi`,
      accent: 'text-cyan-700 dark:text-cyan-400',
      icon: PieChart,
      helpTitle: 'Kunjungan Simpul & Flag Investigasi',
      helpDesc:
        'Kunjungan simpul terkonfirmasi memerlukan bukti masuk–tinggal–keluar dan konsistensi lintasan pada geofence bandara, stasiun, terminal, atau pelabuhan.',
      helpFormula: 'Pasti Dalam: d + u ≤ r  |  Pasti Luar: d − u > r',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{c.label}</span>
              </div>
              <ContextualHelpPopover
                title={c.helpTitle}
                description={c.helpDesc}
                formula={c.helpFormula}
              />
            </div>
            <div
              className={`mt-2 font-mono text-2xl font-bold tabular-nums ${c.accent}`}
            >
              {c.value}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 truncate dark:text-slate-400">
              {c.sub}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const DashboardMetricsAndCharts: React.FC<
  DashboardMetricsAndChartsProps
> = ({ output, config }) => {
  // Pilih zona default yang memiliki aktivitas terbanyak
  const activeZones = useMemo(
    () =>
      output.zoneMetrics.filter(
        (z) =>
          z.stok_awal > 0 ||
          z.stok_akhir > 0 ||
          z.entry_event > 0 ||
          z.exit_event > 0 ||
          z.trip_masuk_kontraktual > 0 ||
          z.trip_keluar_kontraktual > 0
      ),
    [output.zoneMetrics]
  );

  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const effectiveZoneId = useMemo(() => {
    if (
      selectedZoneId &&
      output.zoneMetrics.some((z) => z.zona_id === selectedZoneId)
    ) {
      return selectedZoneId;
    }
    return activeZones[0]?.zona_id ?? output.zoneMetrics[0]?.zona_id ?? 'ZONA-A';
  }, [selectedZoneId, activeZones, output.zoneMetrics]);

  const [hoveredSnapIdx, setHoveredSnapIdx] = useState<number | null>(null);

  // Data untuk Time-Series Zona Terpilih
  const seriesData = useMemo(() => {
    return output.snapshots.map((snap, idx) => {
      const data = snap.per_zona[effectiveZoneId] ?? {
        stok: 0,
        densitas: 0,
        entry_kumulatif: 0,
        exit_kumulatif: 0,
        ttl_expired_kumulatif: 0,
      };
      return {
        idx,
        label: snap.snapshot_wib.slice(11, 16),
        fullWib: snap.snapshot_wib,
        ...data,
      };
    });
  }, [output.snapshots, effectiveZoneId]);

  const maxSeriesStock = Math.max(
    5,
    ...seriesData.map((d) =>
      Math.max(d.stok, d.entry_kumulatif, d.exit_kumulatif)
    )
  );

  // Pipeline Funnel Steps
  const funnelSteps = [
    {
      label: '1. Raw Event Observasi',
      value: output.summary.total_raw_events,
      color: '#64748b',
      note: 'Total ping masuk (termasuk noise & duplikat)',
    },
    {
      label: '2. Event Lolos Validasi',
      value: output.summary.valid_events,
      color: '#0284c7',
      note: 'Koordinat, kunci & timestamp valid',
    },
    {
      label: '3. Gerak Teknis (Handover)',
      value: output.summary.gerak_teknis_handover,
      color: '#d97706',
      note: 'Disaring agar tidak menjadi segmen fisik',
    },
    {
      label: '4. Pergerakan (Segmen Fisik)',
      value: output.summary.pergerakan_segmen_fisik,
      color: '#059669',
      note: 'Perpindahan fisik terverifikasi',
    },
    {
      label: '5. Perjalanan (Trip Valid)',
      value: output.summary.perjalanan_trip_valid,
      color: '#2563eb',
      note: 'Menggabungkan transit menjadi 1 arah tujuan STL',
    },
    {
      label: '6. PERGERAKAN (Kontraktual)',
      value: output.summary.pergerakan_kontraktual,
      color: '#4f46e5',
      note: 'OD antarkabupaten/kota lolos STL & cakupan',
    },
  ];
  const maxFunnel = Math.max(1, ...funnelSteps.map((s) => s.value));

  // Matriks OD Zones (hanya zona yang terlibat OD atau 5 zona utama)
  const odZones = useMemo(() => {
    const involvedIds = new Set<string>();
    for (const c of output.odMatrix) {
      involvedIds.add(c.origin_zona_id);
      involvedIds.add(c.dest_zona_id);
    }
    if (involvedIds.size === 0) {
      return output.zoneMetrics.slice(0, 5);
    }
    return output.zoneMetrics.filter((z) => involvedIds.has(z.zona_id));
  }, [output.odMatrix, output.zoneMetrics]);

  return (
    <div className="space-y-5">
      <KpiStrip output={output} config={config} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Grafik 1: Corong Transformasi MPD */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pipeline Transformasi Event MPD → PERGERAKAN
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Memisahkan gerak teknis handover dari segmen fisik, trip, dan satuan tabulasi kontraktual.
              </p>
            </div>
            <ContextualHelpPopover
              title="Corong Transformasi MPD"
              description="Menunjukkan bagaimana observasi mentah disaring dari noise/handover, digabung antar-transit, hingga menghasilkan angka PERGERAKAN kontraktual."
            />
          </div>

          <div className="space-y-3">
            {funnelSteps.map((step) => {
              const pct = Math.max(
                step.value > 0 ? 4 : 0,
                Math.round((step.value / maxFunnel) * 100)
              );
              return (
                <div key={step.label}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {step.label}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                      {step.value}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: step.color,
                      }}
                    />
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {step.note}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Grafik 2: Time-Series Stok, Entry, Exit & TTL per Zona */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Dinamika Stok N(z,t), Entry (E) & Exit (X) per Snapshot
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Interval {config.window_time_menit} menit · TTL kedaluwarsa {config.ttl_observasi_menit} menit.
              </p>
            </div>
            <select
              value={effectiveZoneId}
              onChange={(e) => setSelectedZoneId(e.target.value)}
              aria-label="Pilih zona untuk grafik time-series"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {output.zoneMetrics.map((z) => (
                <option key={z.zona_id} value={z.zona_id}>
                  {z.zona_nama}
                </option>
              ))}
            </select>
          </div>

          {seriesData.length > 0 ? (
            <div className="relative">
              <svg
                viewBox="0 0 560 210"
                className="w-full overflow-visible"
                role="img"
                aria-label="Grafik garis stok, entry, dan exit per zona"
              >
                {/* Grid horizontal */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = 175 - t * 145;
                  const val = Math.round(t * maxSeriesStock);
                  return (
                    <g key={t}>
                      <line
                        x1={42}
                        y1={y}
                        x2={545}
                        y2={y}
                        stroke="currentColor"
                        className="text-slate-200 dark:text-slate-800"
                        strokeWidth={1}
                      />
                      <text
                        x={36}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-slate-400 font-mono text-[10px]"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Area & Garis Stok N(z,t) */}
                {(() => {
                  const pts = seriesData.map((d, i) => {
                    const x =
                      seriesData.length === 1
                        ? 290
                        : 48 + (i / (seriesData.length - 1)) * 490;
                    const y = 175 - (d.stok / maxSeriesStock) * 145;
                    return { x, y, d };
                  });
                  const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
                  const areaPath =
                    pts.length > 1
                      ? `M ${pts[0].x},175 L ${pts
                          .map((p) => `${p.x},${p.y}`)
                          .join(' L ')} L ${pts[pts.length - 1].x},175 Z`
                      : '';

                  const entryPts = seriesData
                    .map((d, i) => {
                      const x =
                        seriesData.length === 1
                          ? 290
                          : 48 + (i / (seriesData.length - 1)) * 490;
                      const y =
                        175 - (d.entry_kumulatif / maxSeriesStock) * 145;
                      return `${x},${y}`;
                    })
                    .join(' ');

                  const exitPts = seriesData
                    .map((d, i) => {
                      const x =
                        seriesData.length === 1
                          ? 290
                          : 48 + (i / (seriesData.length - 1)) * 490;
                      const y =
                        175 - (d.exit_kumulatif / maxSeriesStock) * 145;
                      return `${x},${y}`;
                    })
                    .join(' ');

                  return (
                    <>
                      {areaPath && (
                        <path
                          d={areaPath}
                          fill="#0284c7"
                          fillOpacity={0.12}
                        />
                      )}
                      {pts.length > 1 && (
                        <>
                          <polyline
                            fill="none"
                            stroke="#0284c7"
                            strokeWidth={2.5}
                            points={polyline}
                          />
                          <polyline
                            fill="none"
                            stroke="#059669"
                            strokeWidth={1.75}
                            strokeDasharray="4 3"
                            points={entryPts}
                          />
                          <polyline
                            fill="none"
                            stroke="#dc2626"
                            strokeWidth={1.75}
                            strokeDasharray="4 3"
                            points={exitPts}
                          />
                        </>
                      )}

                      {pts.map((p, i) => (
                        <g key={i}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={hoveredSnapIdx === i ? 6 : 4}
                            fill="#0284c7"
                            stroke="#ffffff"
                            strokeWidth={1.5}
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredSnapIdx(i)}
                            onMouseLeave={() => setHoveredSnapIdx(null)}
                          />
                          <text
                            x={p.x}
                            y={195}
                            textAnchor="middle"
                            className="fill-slate-500 font-mono text-[10px]"
                          >
                            {p.d.label}
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>

              {/* Legenda & Hover Detail */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
                    Stok N(z,t)
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <span className="h-0.5 w-3 border-t-2 border-dashed border-emerald-600" />
                    Entry Kumulatif
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <span className="h-0.5 w-3 border-t-2 border-dashed border-red-600" />
                    Exit Kumulatif
                  </span>
                </div>

                {hoveredSnapIdx !== null && seriesData[hoveredSnapIdx] && (
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {seriesData[hoveredSnapIdx].label} WIB · Stok:{' '}
                    <b>{seriesData[hoveredSnapIdx].stok}</b> · ρ:{' '}
                    <b>{seriesData[hoveredSnapIdx].densitas}</b>/km² · TTL Exp:{' '}
                    <b>{seriesData[hoveredSnapIdx].ttl_expired_kumulatif}</b>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="py-10 text-center text-xs text-slate-500">
              Belum ada data snapshot pada skenario ini.
            </p>
          )}
        </section>

        {/* Grafik 3: Share Moda & Profil Kecepatan */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Share Moda Segmen & Trip (Termasuk UNKNOWN)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Sesuai KAK: segmen/trip berstatus UNKNOWN tetap dihitung dalam total pembagi 100%.
              </p>
            </div>
            <ContextualHelpPopover
              title="Share Moda & UNKNOWN"
              description="Moda disimpulkan dari kecepatan kandidat, kedekatan koridor jalan/rel/air/udara, dan pasangan simpul. Label UNKNOWN tidak dibuang dari denominator."
              formula="Share Moda m = (Trip_m / Total_Trip_Valid) × 100%"
            />
          </div>

          {output.modeShare.length > 0 ? (
            <div className="space-y-4">
              {/* Stacked Proportion Bar */}
              <div className="flex h-5 w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                {output.modeShare.map((m) => (
                  <div
                    key={m.moda}
                    title={`${MODE_LABELS[m.moda]}: ${m.persentase_segmen}% segmen`}
                    style={{
                      width: `${m.persentase_segmen}%`,
                      backgroundColor: MODE_PALETTE[m.moda] ?? '#94a3b8',
                    }}
                    className="h-full transition-all duration-300"
                  />
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2 font-medium">Moda Transportasi</th>
                      <th className="py-2 text-right font-medium">Segmen</th>
                      <th className="py-2 text-right font-medium">Share Segmen</th>
                      <th className="py-2 text-right font-medium">Trip Utama</th>
                      <th className="py-2 text-right font-medium">Share Trip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {output.modeShare.map((m) => (
                      <tr key={m.moda}>
                        <td className="py-2 font-medium text-slate-800 dark:text-slate-200">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-sm shrink-0"
                              style={{
                                backgroundColor:
                                  MODE_PALETTE[m.moda] ?? '#94a3b8',
                              }}
                            />
                            <span>{MODE_LABELS[m.moda]}</span>
                          </span>
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {m.jumlah_segmen}
                        </td>
                        <td className="py-2 text-right font-mono font-semibold tabular-nums">
                          {m.persentase_segmen.toFixed(1)}%
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {m.jumlah_trip}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {m.persentase_trip.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800">
              Tidak ada segmen pergerakan fisik pada skenario ini (mis. skenario handover BTS atau posisi diam).
            </div>
          )}
        </section>

        {/* Grafik 4: Densitas & Rekonsiliasi Stok per Zona */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Rekonsiliasi Stok & Densitas Zona (token/km²)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                N akhir = N awal + E − X + Koreksi Status. Memisahkan arus bersih event vs OD kontraktual.
              </p>
            </div>
            <ContextualHelpPopover
              title="Rekonsiliasi Stok & Net Flow"
              description="Menampilkan koreksi inisialisasi (INITIAL_PRESENT) dan kedaluwarsa TTL secara eksplisit agar perubahan stok selalu seimbang."
              formula="ρ = N(z,t)/A(z)  |  Net Flow Event = E − X"
            />
          </div>

          <div className="space-y-3">
            {activeZones.length > 0 ? (
              activeZones.map((zm) => {
                const maxBar = Math.max(
                  1,
                  ...activeZones.map((z) =>
                    Math.max(z.stok_awal, z.stok_akhir)
                  )
                );
                const wPct = Math.round((zm.stok_akhir / maxBar) * 100);
                return (
                  <div
                    key={zm.zona_id}
                    className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {zm.zona_nama}{' '}
                        <span className="font-normal text-slate-500">
                          ({zm.luas_km2.toFixed(1)} km²)
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                        {zm.stok_akhir} token · {zm.densitas_akhir_token_km2} token/km²
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-sky-600"
                        style={{ width: `${Math.max(3, wPct)}%` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                      <span>Awal: {zm.stok_awal}</span>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        +E: {zm.entry_event}
                      </span>
                      <span className="text-red-700 dark:text-red-400">
                        −X: {zm.exit_event}
                      </span>
                      <span>
                        Koreksi: {zm.koreksi_total >= 0 ? '+' : ''}
                        {zm.koreksi_total} (Inis {zm.koreksi_inisialisasi}, TTL{' '}
                        {zm.koreksi_ttl})
                      </span>
                      <span>
                        Net Event: {zm.net_flow_event >= 0 ? '+' : ''}
                        {zm.net_flow_event}
                      </span>
                      <span>
                        Net OD: {zm.net_flow_od_kontraktual >= 0 ? '+' : ''}
                        {zm.net_flow_od_kontraktual}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="py-8 text-center text-xs text-slate-500">
                Belum ada stok zona terdeteksi pada skenario ini.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Grafik 5: Matriks Asal-Tujuan (OD Matrix Heatmap) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Matriks Asal–Tujuan (OD Matrix) Perjalanan Valid & PERGERAKAN Kontraktual
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Baris = Asal Aktivitas (Origin) · Kolom = Tujuan Aktivitas Lolos STL (Destination). Total OD = {output.summary.pergerakan_kontraktual} PERGERAKAN kontraktual.
            </p>
          </div>
          <ContextualHelpPopover
            title="Matriks Asal–Tujuan (OD)"
            description="Pasangan asal–tujuan aktivitas aktual yang memenuhi syarat batas waktu tinggal (STL). Transit singkat tidak muncul sebagai tujuan di matriks ini."
            formula="Σ OD_ij = PERGERAKAN Kontraktual"
          />
        </div>

        {output.odMatrix.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className="border border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    Asal \ Tujuan
                  </th>
                  {odZones.map((colZ) => (
                    <th
                      key={colZ.zona_id}
                      className="border border-slate-200 bg-slate-50 px-3 py-2 text-center font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {colZ.zona_id.replace('ZONA-', '')}
                      <div className="text-[10px] font-normal text-slate-500">
                        {colZ.zona_nama.split(' ')[1] ?? colZ.zona_nama}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {odZones.map((rowZ) => (
                  <tr key={rowZ.zona_id}>
                    <td className="border border-slate-200 bg-slate-50/70 px-3 py-2 font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200">
                      {rowZ.zona_nama}
                    </td>
                    {odZones.map((colZ) => {
                      const cell = output.odMatrix.find(
                        (c) =>
                          c.origin_zona_id === rowZ.zona_id &&
                          c.dest_zona_id === colZ.zona_id
                      );
                      const count = cell?.pergerakan_kontraktual ?? 0;
                      const isDiag = rowZ.zona_id === colZ.zona_id;
                      return (
                        <td
                          key={colZ.zona_id}
                          className={`border border-slate-200 px-3 py-2.5 text-center font-mono tabular-nums dark:border-slate-700 ${
                            isDiag
                              ? 'bg-slate-100/60 text-slate-400 dark:bg-slate-800/30'
                              : count > 0
                                ? 'bg-sky-50 font-bold text-sky-900 dark:bg-sky-950/70 dark:text-sky-200'
                                : 'text-slate-400'
                          }`}
                        >
                          {count > 0 ? (
                            <div>
                              <div className="text-sm">{count}</div>
                              <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                                {cell!.rata_jarak_km} km
                              </div>
                            </div>
                          ) : (
                            '0'
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800">
            Belum ada perjalanan OD lolos STL pada skenario ini.
          </div>
        )}
      </section>
    </div>
  );
};
