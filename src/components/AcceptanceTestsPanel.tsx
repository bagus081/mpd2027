import React, { useMemo } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { AcceptanceTestResult, RulesConfig } from '../types/mpd';
import { runAllAcceptanceTests } from '../engine/scenarios';

interface AcceptanceTestsPanelProps {
  config: RulesConfig;
  onLoadScenarioToMap: (scenarioId: string) => void;
}

const TEST_TO_SCENARIO_ID: Record<string, string> = {
  U01: 'U01_AE',
  U02: 'U02_BATAS',
  U03: 'U03_HANDOVER',
  U04: 'U04_GAP_AMBIGU',
  U05: 'U05_DENSITAS',
  U06: 'U06_STL_OD',
  U07: 'U07_MULTIMODA',
};

export const AcceptanceTestsPanel: React.FC<AcceptanceTestsPanelProps> = ({
  config,
  onLoadScenarioToMap,
}) => {
  const results: AcceptanceTestResult[] = useMemo(
    () => runAllAcceptanceTests(config),
    [config]
  );

  const passedCount = results.filter((r) => r.lulus).length;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Suite Uji Penerimaan Minimum KAK (U01–U07)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Verifikasi otomatis seluruh skenario deterministik terhadap ground truth spesifikasi teknis MPD Angleb 2026 Rev.02.
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-sm font-bold tabular-nums">
            <span
              className={
                passedCount === results.length
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }
            >
              {passedCount} / {results.length} Lulus Ground Truth
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {results.map((res) => (
          <article
            key={res.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {res.judul}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {res.deskripsi}
                  </p>
                </div>
                {res.lulus ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 whitespace-nowrap shrink-0 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    LULUS
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 whitespace-nowrap shrink-0 dark:text-red-400">
                    <XCircle className="h-4 w-4" />
                    GAGAL
                  </span>
                )}
              </div>

              <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                <span className="font-semibold">Kriteria Lulus KAK:</span>{' '}
                {res.kriteria_lulus}
              </div>

              <table className="mt-3 w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-1.5 font-medium">Metrik Uji</th>
                    <th className="py-1.5 font-medium">Ekspektasi</th>
                    <th className="py-1.5 font-medium">Aktual Mesin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {res.detail_evaluasi.map((d) => (
                    <tr key={d.metrik}>
                      <td className="py-1.5 text-slate-700 dark:text-slate-300">
                        {d.metrik}
                      </td>
                      <td className="py-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {d.ekspektasi}
                      </td>
                      <td
                        className={`py-1.5 font-mono text-[11px] font-semibold ${
                          d.cocok
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {d.aktual}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {res.catatan}
              </p>
              <button
                type="button"
                onClick={() =>
                  onLoadScenarioToMap(TEST_TO_SCENARIO_ID[res.id] ?? 'U01_AE')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-sky-600 dark:hover:bg-sky-500"
              >
                <Play className="h-3 w-3" />
                <span>Inspeksi di Peta</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
