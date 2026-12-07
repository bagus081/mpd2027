import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { SimulationOutput } from '../types/mpd';
import { ExportDatasetType, exportSimulationData } from '../utils/exportUtils';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  output: SimulationOutput;
}

const DATASET_OPTIONS: { id: ExportDatasetType; label: string; count: (o: SimulationOutput) => number }[] = [
  { id: 'events', label: 'Tabel Event & Alasan Keputusan (Log Audit)', count: (o) => o.events.length },
  { id: 'segments', label: 'Tabel Pergerakan (Segmen Fisik)', count: (o) => o.segments.length },
  { id: 'trips', label: 'Tabel Perjalanan (Trip) & PERGERAKAN Kontraktual', count: (o) => o.trips.length },
  { id: 'nodeVisits', label: 'Tabel Kunjungan Simpul', count: (o) => o.nodeVisits.length },
  { id: 'zoneMetrics', label: 'Agregat Zona, Densitas & Rekonsiliasi Stok', count: (o) => o.zoneMetrics.length },
  { id: 'odMatrix', label: 'Matriks Asal–Tujuan (OD Matrix)', count: (o) => o.odMatrix.length },
  { id: 'all_json', label: 'Paket Lengkap Simulasi (Semua Tabel + Metadata)', count: (o) => o.events.length },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  output,
}) => {
  const [selectedDataset, setSelectedDataset] =
    useState<ExportDatasetType>('events');
  const [format, setFormat] = useState<'csv' | 'json'>('csv');

  if (!open) return null;

  const effectiveFormat = selectedDataset === 'all_json' ? 'json' : format;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ekspor Data Simulasi MPD"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Ekspor Hasil Simulasi & Log Audit
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              File ekspor menyertakan metadata satuan, interval waktu, versi aturan, versi master, dan seed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog ekspor"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Pilih Dataset
            </label>
            <div className="mt-2 space-y-1.5">
              {DATASET_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition-colors ${
                    selectedDataset === opt.id
                      ? 'border-sky-600 bg-sky-50/70 text-sky-950 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-100'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="export-dataset"
                      checked={selectedDataset === opt.id}
                      onChange={() => setSelectedDataset(opt.id)}
                    />
                    <span>{opt.label}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {opt.count(output)} baris
                  </span>
                </label>
              ))}
            </div>
          </div>

          {selectedDataset !== 'all_json' && (
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Format Berkas
              </span>
              <div className="mt-2 flex gap-2">
                {(['csv', 'json'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`rounded-lg border px-4 py-1.5 font-mono text-xs font-semibold uppercase ${
                      format === fmt
                        ? 'border-sky-600 bg-sky-700 text-white dark:bg-sky-600'
                        : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-lg bg-slate-50 p-3 font-mono text-[11px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            <div>Skenario: {output.metadata.skenario_id} · Seed: {output.metadata.seed}</div>
            <div>Rules: {output.metadata.rules_versi} · Master: {output.metadata.master_versi}</div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              exportSimulationData(output, selectedDataset, effectiveFormat);
              onClose();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh {effectiveFormat.toUpperCase()}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
