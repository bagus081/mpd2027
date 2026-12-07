import React, { useState } from 'react';
import { History, RotateCcw, Save } from 'lucide-react';
import { ConfigVersion, RulesConfig } from '../types/mpd';
import { DEFAULT_RULES_CONFIG } from '../engine/mpdEngine';
import { ContextualHelpPopover } from './ContextualHelpPopover';

interface RulesEnginePanelProps {
  config: RulesConfig;
  versions: ConfigVersion[];
  onChangeConfig: (next: RulesConfig) => void;
  onSaveVersion: (catatan: string, versiBaru: string) => void;
  onRestoreVersion: (version: ConfigVersion) => void;
}

export const RulesEnginePanel: React.FC<RulesEnginePanelProps> = ({
  config,
  versions,
  onChangeConfig,
  onSaveVersion,
  onRestoreVersion,
}) => {
  const [versionTag, setVersionTag] = useState('v1.1-Kalibrasi');
  const [versionNote, setVersionNote] = useState('');

  const updateField = <K extends keyof RulesConfig>(
    key: K,
    val: RulesConfig[K]
  ) => {
    onChangeConfig({ ...config, [key]: val });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Kolom Parameter Mesin Aturan */}
      <div className="space-y-5 lg:col-span-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Parameter Mesin Aturan (Rules Engine)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Ubah parameter di bawah untuk menguji sensitivitas hasil secara langsung pada peta, grafik, dan log audit.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeConfig({ ...DEFAULT_RULES_CONFIG })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Standar Rev.02</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* STL Intraprovinsi */}
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="stl-intra"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  STL Intraprovinsi: {config.stl_intraprovinsi_jam} jam
                </label>
                <ContextualHelpPopover
                  title="STL Tujuan Intraprovinsi"
                  description="Batas waktu tinggal minimal (Stay Time Limit) di tujuan dalam provinsi yang sama agar perjalanan sah menjadi tujuan aktivitas."
                  formula="Standar KAK Rev.02 = 3 jam"
                />
              </div>
              <input
                id="stl-intra"
                type="range"
                min={1}
                max={8}
                step={0.5}
                value={config.stl_intraprovinsi_jam}
                onChange={(e) =>
                  updateField('stl_intraprovinsi_jam', Number(e.target.value))
                }
                className="mt-2.5 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>1 jam</span>
                <span>Standar: 3 jam</span>
                <span>8 jam</span>
              </div>
            </div>

            {/* STL Antarprovinsi */}
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="stl-inter"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  STL Antarprovinsi: {config.stl_antarprovinsi_jam} jam
                </label>
                <ContextualHelpPopover
                  title="STL Tujuan Antarprovinsi"
                  description="Batas waktu tinggal minimal untuk perjalanan lintas batas provinsi agar lolos sebagai PERGERAKAN kontraktual."
                  formula="Standar KAK Rev.02 = 6 jam"
                />
              </div>
              <input
                id="stl-inter"
                type="range"
                min={2}
                max={12}
                step={0.5}
                value={config.stl_antarprovinsi_jam}
                onChange={(e) =>
                  updateField('stl_antarprovinsi_jam', Number(e.target.value))
                }
                className="mt-2.5 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>2 jam</span>
                <span>Standar: 6 jam</span>
                <span>12 jam</span>
              </div>
            </div>

            {/* TTL Observasi */}
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ttl-obs"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Batas Usia Observasi (TTL): {config.ttl_observasi_menit} menit
                </label>
                <ContextualHelpPopover
                  title="Time-To-Live (TTL) Stok Zona"
                  description="Token yang tidak memiliki pembaruan observasi melebihi TTL akan kedaluwarsa menjadi UNKNOWN dan mengurangi stok aktif N(z,t)."
                />
              </div>
              <input
                id="ttl-obs"
                type="range"
                min={30}
                max={480}
                step={15}
                value={config.ttl_observasi_menit}
                onChange={(e) =>
                  updateField('ttl_observasi_menit', Number(e.target.value))
                }
                className="mt-2.5 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>30 mnt</span>
                <span>180 mnt</span>
                <span>480 mnt</span>
              </div>
            </div>

            {/* Window Time */}
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="window-time"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Window Snapshot: {config.window_time_menit} menit
                </label>
                <ContextualHelpPopover
                  title="Interval Window Snapshot"
                  description="Ukuran interval waktu [t₀, t₁) untuk mengevaluasi stok N(z,t) dan densitas rata-rata zona."
                />
              </div>
              <input
                id="window-time"
                type="range"
                min={15}
                max={180}
                step={15}
                value={config.window_time_menit}
                onChange={(e) =>
                  updateField('window_time_menit', Number(e.target.value))
                }
                className="mt-2.5 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>15 mnt</span>
                <span>60 mnt</span>
                <span>180 mnt</span>
              </div>
            </div>

            {/* Buffer Histeresis */}
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="buffer-hist"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Buffer / Histeresis Batas: {config.buffer_histeresis_m} m
                </label>
                <ContextualHelpPopover
                  title="Buffer Histeresis Batas Zona"
                  description="Sabuk penyangga di sekitar tepi poligon atau lingkaran simpul untuk mencegah ping-pong ENTRY/EXIT saat akurasi sinyal rendah."
                />
              </div>
              <input
                id="buffer-hist"
                type="range"
                min={0}
                max={500}
                step={20}
                value={config.buffer_histeresis_m}
                onChange={(e) =>
                  updateField('buffer_histeresis_m', Number(e.target.value))
                }
                className="mt-2.5 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>0 m</span>
                <span>120 m</span>
                <span>500 m</span>
              </div>
            </div>

            {/* Konfirmasi Berulang k */}
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="konfirmasi-k"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Konfirmasi Berulang (k): {config.konfirmasi_berulang_k} event
                </label>
                <ContextualHelpPopover
                  title="Konfirmasi Berulang Batas Zona"
                  description="Jumlah observasi berturut-turut di zona baru yang diperlukan sebelum mengonfirmasi ENTRY/EXIT. Nilai k ≥ 2 meredam ping-pong batas."
                />
              </div>
              <input
                id="konfirmasi-k"
                type="range"
                min={1}
                max={3}
                step={1}
                value={config.konfirmasi_berulang_k}
                onChange={(e) =>
                  updateField('konfirmasi_berulang_k', Number(e.target.value))
                }
                className="mt-2.5 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>1 (langsung)</span>
                <span>2</span>
                <span>3 (ketat)</span>
              </div>
            </div>

            {/* Jarak Fisik Min & Ambang Kecepatan Anomali */}
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <label
                htmlFor="jarak-min"
                className="text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Jarak Perpindahan Fisik Min: {config.jarak_fisik_min_m} m
              </label>
              <input
                id="jarak-min"
                type="range"
                min={100}
                max={1500}
                step={50}
                value={config.jarak_fisik_min_m}
                onChange={(e) =>
                  updateField('jarak_fisik_min_m', Number(e.target.value))
                }
                className="mt-2.5 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>100 m</span>
                <span>350 m</span>
                <span>1.500 m</span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <label
                htmlFor="kec-anomali"
                className="text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Ambang Anomali Kecepatan: {config.ambang_kecepatan_anomali_kmh} km/jam
              </label>
              <input
                id="kec-anomali"
                type="range"
                min={600}
                max={1500}
                step={50}
                value={config.ambang_kecepatan_anomali_kmh}
                onChange={(e) =>
                  updateField(
                    'ambang_kecepatan_anomali_kmh',
                    Number(e.target.value)
                  )
                }
                className="mt-2.5 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                <span>600 km/j</span>
                <span>Standar: 1.000 km/j</span>
                <span>1.500 km/j</span>
              </div>
            </div>
          </div>

          {/* Estimasi Populasi Opsional */}
          <div className="mt-5 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Estimasi Populasi Terkalibrasi (Opsional, Bukan Default)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Sesuai KAK: Estimasi orang memerlukan bobot ekspansi per operator & koreksi multi-SIM, bukan faktor arbitrer.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={config.aktifkan_estimasi_populasi}
                  onChange={(e) =>
                    updateField('aktifkan_estimasi_populasi', e.target.checked)
                  }
                />
                <span>Aktifkan Estimasi Orang</span>
              </label>
            </div>

            {config.aktifkan_estimasi_populasi && (
              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Faktor Koreksi Multi-SIM: {config.faktor_koreksi_multisim.toFixed(2)}
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={1.0}
                    step={0.02}
                    value={config.faktor_koreksi_multisim}
                    onChange={(e) =>
                      updateField(
                        'faktor_koreksi_multisim',
                        Number(e.target.value)
                      )
                    }
                    className="mt-1.5 w-full"
                  />
                </div>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  <div>Bobot Ekspansi Operator Aktif:</div>
                  <div className="mt-1">
                    Tsel: {config.bobot_ekspansi_operator.TELKOMSEL_SIM} · Isat:{' '}
                    {config.bobot_ekspansi_operator.INDOSAT_SIM} · XL:{' '}
                    {config.bobot_ekspansi_operator.XL_SIM}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Kolom Simpan & Riwayat Versi Konfigurasi */}
      <div className="space-y-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <Save className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Simpan Versi Konfigurasi
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Setiap ekspor CSV/JSON dan log audit menyimpan versi aturan aktif untuk keterlacakan penuh.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!versionTag.trim()) return;
              onSaveVersion(
                versionNote.trim() || 'Penyesuaian parameter aturan',
                versionTag.trim()
              );
              setVersionNote('');
            }}
            className="mt-4 space-y-3"
          >
            <div>
              <label
                htmlFor="ver-tag"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Label Versi
              </label>
              <input
                id="ver-tag"
                type="text"
                value={versionTag}
                onChange={(e) => setVersionTag(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="ver-note"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Catatan Perubahan
              </label>
              <input
                id="ver-note"
                type="text"
                value={versionNote}
                onChange={(e) => setVersionNote(e.target.value)}
                placeholder="Contoh: Uji sensitivitas STL 4 jam"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              Simpan Versi Konfigurasi
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Riwayat Versi ({versions.length})
            </h3>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-auto">
            {versions.map((v) => {
              const isCurrent =
                v.config.versi_konfigurasi === config.versi_konfigurasi;
              return (
                <div
                  key={v.id}
                  className={`rounded-lg border p-3 text-xs ${
                    isCurrent
                      ? 'border-sky-300 bg-sky-50/70 dark:border-sky-800 dark:bg-sky-950/40'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {v.config.versi_konfigurasi}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRestoreVersion(v)}
                      className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
                    >
                      Muat
                    </button>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                    {v.catatan}
                  </p>
                  <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                    STL {v.config.stl_intraprovinsi_jam}/
                    {v.config.stl_antarprovinsi_jam}j · TTL{' '}
                    {v.config.ttl_observasi_menit}m · Buf{' '}
                    {v.config.buffer_histeresis_m}m
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
