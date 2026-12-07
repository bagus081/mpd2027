import React, { useMemo, useState } from 'react';
import { BookOpen, Compass, Play, Search } from 'lucide-react';
import {
  FORMULAS_REFERENCE,
  GLOSSARY_ITEMS,
  MODE_MATRIX_REV02,
  USER_GUIDE_STEPS,
} from '../data/glossaryAndGuide';

interface GlossaryAndGuidePanelProps {
  onTryScenario: (scenarioId: string) => void;
}

export const GlossaryAndGuidePanel: React.FC<GlossaryAndGuidePanelProps> = ({
  onTryScenario,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');

  const filteredGlossary = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GLOSSARY_ITEMS.filter((item) => {
      if (catFilter !== 'ALL' && item.kategori !== catFilter) return false;
      if (!q) return true;
      return (
        item.istilah.toLowerCase().includes(q) ||
        item.definisi_operasional.toLowerCase().includes(q) ||
        item.perbedaan_kunci.toLowerCase().includes(q) ||
        item.contoh_konkret.toLowerCase().includes(q)
      );
    });
  }, [search, catFilter]);

  return (
    <div className="space-y-6">
      {/* Bagian 1: Panduan Penggunaan Intuitif */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sky-700 dark:text-sky-400">
              <Compass className="h-4 w-4" />
              <span className="text-xs font-semibold">
                Panduan Penggunaan Aplikasi
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              Cara Menggunakan MPV Simulator dalam 5 Langkah
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              MPV dirancang untuk memahami, menguji, dan menelusuri transformasi event Mobile Positioning Data (MPD) menjadi indikator gerak teknis, segmen pergerakan, perjalanan OD, kunjungan simpul, dan densitas zona secara transparan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onTryScenario('U01_AE')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-600"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Coba Rute A→E (U01)</span>
            </button>
            <button
              type="button"
              onClick={() => onTryScenario('U07_MULTIMODA')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>Coba Multimoda (U07)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {USER_GUIDE_STEPS.map((st) => (
            <div
              key={st.langkah}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div>
                <div className="font-mono text-xs font-bold text-sky-700 dark:text-sky-400">
                  Langkah {st.langkah}
                </div>
                <h3 className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                  {st.judul}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {st.aksi}
                </p>
              </div>
              <div className="mt-3 border-t border-slate-200 pt-2.5 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <strong className="text-slate-700 dark:text-slate-200">
                  Hasil:
                </strong>{' '}
                {st.hasil}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bagian 2: Glosarium & Terminologi Wajib Dipisahkan */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sky-700 dark:text-sky-400">
              <BookOpen className="h-4 w-4" />
              <span className="text-xs font-semibold">
                Kamus Istilah & Definisi Operasional KAK
              </span>
            </div>
            <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
              Terminologi yang Wajib Dipisahkan & Konsep Spasial-Temporal
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter kategori glosarium"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Semua Kategori</option>
              <option value="Terminologi Inti KAK">Terminologi Inti KAK</option>
              <option value="Status Zona & Geofence">Status Zona & Geofence</option>
              <option value="Indikator & Densitas">Indikator & Densitas</option>
              <option value="Kualitas & Moda">Kualitas & Moda</option>
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari istilah..."
                className="w-52 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredGlossary.map((g) => (
            <article
              key={g.istilah}
              className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {g.istilah}
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {g.kategori}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {g.definisi_operasional}
              </p>
              <div className="mt-2.5 rounded bg-amber-50/80 px-2.5 py-1.5 text-[11px] text-amber-950 dark:bg-amber-950/40 dark:text-amber-200">
                <strong>Pembeda Kunci:</strong> {g.perbedaan_kunci}
              </div>
              <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-400">
                <strong>Contoh:</strong> {g.contoh_konkret}
              </p>
              {g.rumus_atau_aturan && (
                <div className="mt-2 rounded bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {g.rumus_atau_aturan}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Bagian 3: Rumus Matematis & Matriks Moda Rev.02 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Formula Spasial, Temporal & Densitas
          </h3>
          <div className="mt-4 space-y-3">
            {FORMULAS_REFERENCE.map((f) => (
              <div
                key={f.judul}
                className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {f.judul}
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-sky-800 dark:text-sky-300">
                  {f.rumus}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {f.catatan}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Matriks Geofence Simpul & Kecepatan Moda (Rev.02)
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 font-semibold">Moda</th>
                  <th className="py-2 font-semibold">Kecepatan Kandidat</th>
                  <th className="py-2 font-semibold">Bukti & Radius Contoh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {MODE_MATRIX_REV02.map((m) => (
                  <tr key={m.moda}>
                    <td className="py-2.5 font-semibold text-slate-900 dark:text-white">
                      {m.moda}
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-sky-700 dark:text-sky-400">
                      {m.kecepatan}
                    </td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-300">
                      {m.bukti}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
            <strong>Kamus Data Input Minimum:</strong> Event (<code>event_id</code>, <code>token</code>, <code>operator</code>, <code>timestamp_utc</code>, <code>latitude</code>, <code>longitude</code>, <code>cell_id</code>, <code>akurasi_horizontal_m</code>, <code>sumber_estimasi</code>) dan Master (<code>zona_id</code>, <code>kode_bps</code>, <code>poligon</code>, <code>luas_km2</code>, <code>simpul_id</code>, <code>tipe</code>, <code>geofence</code>, <code>versi_master</code>).
          </div>
        </section>
      </div>
    </div>
  );
};
