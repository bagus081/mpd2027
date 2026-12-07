import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import { SimulationOutput } from '../types/mpd';

interface AuditAndInspectionPanelProps {
  output: SimulationOutput;
  selectedEventId: string | null;
  onSelectEvent: (eventId: string) => void;
}

type AuditSubTab = 'events' | 'segments' | 'trips' | 'nodes' | 'zones';

export const AuditAndInspectionPanel: React.FC<
  AuditAndInspectionPanelProps
> = ({ output, selectedEventId, onSelectEvent }) => {
  const [subTab, setSubTab] = useState<AuditSubTab>('events');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyFlags, setOnlyFlags] = useState(false);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return output.events.filter((ev) => {
      if (onlyFlags && !ev.flag_investigasi && ev.klasifikasi_gerak !== 'GERAK_TEKNIS_HANDOVER' && ev.klasifikasi_gerak !== 'AMBIGU_POSISI') {
        return false;
      }
      if (!q) return true;
      return (
        ev.event_id.toLowerCase().includes(q) ||
        ev.token.toLowerCase().includes(q) ||
        ev.klasifikasi_gerak.toLowerCase().includes(q) ||
        ev.alasan_keputusan.toLowerCase().includes(q) ||
        (ev.zona_nama ?? '').toLowerCase().includes(q)
      );
    });
  }, [output.events, searchQuery, onlyFlags]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Header & Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {[
            { id: 'events', label: `Log Audit Event (${output.events.length})` },
            { id: 'segments', label: `Segmen Fisik (${output.segments.length})` },
            { id: 'trips', label: `Trip & PERGERAKAN (${output.trips.length})` },
            { id: 'nodes', label: `Simpul (${output.nodeVisits.length})` },
            { id: 'zones', label: `Rekonsiliasi Zona (${output.zoneMetrics.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as AuditSubTab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {subTab === 'events' && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer dark:text-slate-300">
              <input
                type="checkbox"
                checked={onlyFlags}
                onChange={(e) => setOnlyFlags(e.target.checked)}
              />
              <span>Hanya Handover / Anomali / Ambigu</span>
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari token, event, alasan..."
                className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              />
            </div>
          </div>
        )}
      </div>

      {/* Konten Tabel Audit */}
      <div className="max-h-[420px] overflow-auto">
        {subTab === 'events' && (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/95 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Event / Token</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Waktu (WIB)</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Zona & Transisi</th>
                <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Δd / Kec / u</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Klasifikasi Gerak</th>
                <th className="px-3 py-2.5 font-semibold">Alasan Keputusan (Keterlacakan)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredEvents.map((ev) => {
                const isSelected = ev.event_id === selectedEventId;
                return (
                  <tr
                    key={ev.event_id}
                    onClick={() => onSelectEvent(ev.event_id)}
                    className={`cursor-pointer transition-colors hover:bg-sky-50/60 dark:hover:bg-sky-950/30 ${
                      isSelected ? 'bg-sky-50 dark:bg-sky-950/50' : ''
                    }`}
                  >
                    <td className="px-3 py-2.5 align-top whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {ev.event_id}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {ev.token} · {ev.cell_id}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 align-top font-mono text-[11px] text-slate-700 whitespace-nowrap tabular-nums dark:text-slate-300">
                      {ev.waktu_lokal_wib.slice(11)}
                      <div className="text-slate-400">
                        {ev.latitude.toFixed(4)}, {ev.longitude.toFixed(4)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 align-top whitespace-nowrap">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {ev.zona_nama ?? 'Luar Zona'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {ev.status_zona_sebelum} → {ev.status_zona_sesudah} ({ev.transisi_zona})
                      </div>
                    </td>
                    <td className="px-3 py-2.5 align-top text-right font-mono text-[11px] whitespace-nowrap tabular-nums">
                      <div>{ev.jarak_sebelumnya_km.toFixed(2)} km</div>
                      <div className="text-slate-500">
                        {ev.kecepatan_kmh} km/j · u={ev.akurasi_horizontal_m}m
                      </div>
                    </td>
                    <td className="px-3 py-2.5 align-top whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold">
                        {ev.klasifikasi_gerak === 'PERGERAKAN_FISIK' ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            PERGERAKAN_FISIK
                          </span>
                        ) : ev.klasifikasi_gerak === 'GERAK_TEKNIS_HANDOVER' ? (
                          <span className="text-amber-700 dark:text-amber-400">
                            GERAK_TEKNIS (HANDOVER)
                          </span>
                        ) : ev.flag_investigasi || ev.klasifikasi_gerak === 'AMBIGU_POSISI' ? (
                          <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            {ev.klasifikasi_gerak}
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400">
                            {ev.klasifikasi_gerak}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Skor: {ev.skor_kualitas.toFixed(2)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 align-top text-slate-700 dark:text-slate-300">
                      {ev.alasan_keputusan}
                    </td>
                  </tr>
                );
              })}
              {filteredEvents.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Tidak ada event yang cocok dengan filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {subTab === 'segments' && (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/95 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Segmen / Token</th>
                <th className="px-3 py-2.5 font-semibold">Asal → Tujuan</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jarak (Geodesik / Jaringan)</th>
                <th className="px-3 py-2.5 font-semibold text-right">Durasi / Kecepatan</th>
                <th className="px-3 py-2.5 font-semibold">Moda & Alasan Inferensi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {output.segments.map((s) => (
                <tr key={s.segmen_id}>
                  <td className="px-3 py-2.5 align-top whitespace-nowrap">
                    <div className="font-mono font-semibold">{s.segmen_id}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {s.token} · {s.trip_id ?? 'Non-trip'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top whitespace-nowrap">
                    <div>
                      {s.zona_asal_id ?? 'OUT'} → {s.zona_tujuan_id ?? 'OUT'}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {s.waktu_mulai_wib.slice(11, 16)} – {s.waktu_selesai_wib.slice(11, 16)} WIB
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top text-right font-mono tabular-nums whitespace-nowrap">
                    <div>{s.jarak_geodesik_km} km</div>
                    <div className="text-[11px] text-slate-500">
                      jaringan ~{s.jarak_jaringan_km} km
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top text-right font-mono tabular-nums whitespace-nowrap">
                    <div>{(s.durasi_jam * 60).toFixed(0)} mnt</div>
                    <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                      {s.kecepatan_bergerak_kmh} km/jam
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {s.moda}
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      {s.alasan_moda}
                    </div>
                  </td>
                </tr>
              ))}
              {output.segments.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    0 segmen fisik valid pada skenario ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {subTab === 'trips' && (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/95 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Trip / Token</th>
                <th className="px-3 py-2.5 font-semibold">OD Aktual & Transit</th>
                <th className="px-3 py-2.5 font-semibold text-right">Dwell vs STL</th>
                <th className="px-3 py-2.5 font-semibold">Status Kontraktual</th>
                <th className="px-3 py-2.5 font-semibold">Moda & Alasan Keputusan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {output.trips.map((t) => (
                <tr key={t.trip_id}>
                  <td className="px-3 py-2.5 align-top whitespace-nowrap">
                    <div className="font-mono font-semibold">{t.trip_id}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {t.token} · {t.jumlah_segmen} segmen
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {t.origin_zona_nama} → {t.dest_zona_nama}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Cakupan: {t.cakupan} · Transit:{' '}
                      {t.transit_zona_ids.length > 0
                        ? t.transit_zona_ids.join(', ')
                        : 'Langsung'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top text-right font-mono tabular-nums whitespace-nowrap">
                    <div>{t.dwell_tujuan_jam} jam</div>
                    <div className="text-[11px] text-slate-500">
                      syarat STL {t.stl_diterapkan_jam} jam
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top whitespace-nowrap">
                    {t.pergerakan_kontraktual ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Sah PERGERAKAN
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Tidak Dihitung OD
                      </span>
                    )}
                    <div className="font-mono text-[11px] text-slate-500">
                      {t.total_jarak_km} km · {t.kecepatan_rata_trip_kmh} km/j
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      Utama: {t.moda_utama} ({t.daftar_moda.join(' + ')})
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      {t.alasan_keputusan}
                    </div>
                  </td>
                </tr>
              ))}
              {output.trips.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    0 perjalanan (trip) terbentuk pada skenario ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {subTab === 'nodes' && (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/95 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Kunjungan / Token</th>
                <th className="px-3 py-2.5 font-semibold">Simpul & Tipe</th>
                <th className="px-3 py-2.5 font-semibold">Waktu Masuk – Keluar (WIB)</th>
                <th className="px-3 py-2.5 font-semibold text-right">Dwell Simpul</th>
                <th className="px-3 py-2.5 font-semibold">Status & Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {output.nodeVisits.map((v) => (
                <tr key={v.kunjungan_id}>
                  <td className="px-3 py-2.5 font-mono">
                    <div className="font-semibold">{v.kunjungan_id}</div>
                    <div className="text-[11px] text-slate-500">{v.token}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {v.simpul_nama}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {v.simpul_id} · {v.tipe_simpul}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">
                    {v.waktu_masuk_wib.slice(11, 16)} – {v.waktu_keluar_wib.slice(11, 16)} WIB
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {v.dwell_menit} mnt
                  </td>
                  <td className="px-3 py-2.5">
                    <div
                      className={`font-semibold ${
                        v.terkonfirmasi
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {v.terkonfirmasi ? 'Terkonfirmasi' : 'Belum Terkonfirmasi'}
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      {v.alasan_keputusan}
                    </div>
                  </td>
                </tr>
              ))}
              {output.nodeVisits.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Tidak ada kunjungan geofence simpul terdeteksi pada skenario ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {subTab === 'zones' && (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/95 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Zona</th>
                <th className="px-3 py-2.5 text-right font-semibold">Luas (km²)</th>
                <th className="px-3 py-2.5 text-right font-semibold">Awal</th>
                <th className="px-3 py-2.5 text-right font-semibold">+Entry</th>
                <th className="px-3 py-2.5 text-right font-semibold">−Exit</th>
                <th className="px-3 py-2.5 text-right font-semibold">Koreksi</th>
                <th className="px-3 py-2.5 text-right font-semibold">Akhir</th>
                <th className="px-3 py-2.5 text-right font-semibold">Densitas (tok/km²)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {output.zoneMetrics.map((z) => (
                <tr key={z.zona_id}>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {z.zona_nama}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {z.zona_id} · {z.provinsi}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {z.luas_km2.toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {z.stok_awal}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    +{z.entry_event}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-red-700 dark:text-red-400">
                    -{z.exit_event}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {z.koreksi_total >= 0 ? `+${z.koreksi_total}` : z.koreksi_total}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                    {z.stok_akhir}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                    {z.densitas_akhir_token_km2.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
