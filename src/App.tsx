import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  ConfigVersion,
  EstimationSource,
  RawEvent,
  RulesConfig,
} from './types/mpd';
import {
  MASTER_CORRIDORS,
  MASTER_NODES,
  MASTER_ZONES,
} from './data/masterSpatial';
import {
  DEFAULT_RULES_CONFIG,
  runMPDSimulation,
} from './engine/mpdEngine';
import {
  SCENARIO_PRESETS,
  SyntheticGeneratorOptions,
  generateEventsForScenario,
} from './engine/scenarios';
import { MainTab, TopHeader } from './components/TopHeader';
import { GisMapPanel } from './components/GisMapPanel';
import { PlaybackBar } from './components/PlaybackBar';
import {
  DashboardMetricsAndCharts,
  KpiStrip,
} from './components/DashboardMetricsAndCharts';
import { AuditAndInspectionPanel } from './components/AuditAndInspectionPanel';
import { RulesEnginePanel } from './components/RulesEnginePanel';
import { AcceptanceTestsPanel } from './components/AcceptanceTestsPanel';
import { GlossaryAndGuidePanel } from './components/GlossaryAndGuidePanel';
import { ExportModal } from './components/ExportModal';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('peta');
  const [darkMode, setDarkMode] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [selectedScenarioId, setSelectedScenarioId] =
    useState<string>('U01_AE');

  const [rulesConfig, setRulesConfig] = useState<RulesConfig>(
    DEFAULT_RULES_CONFIG
  );
  const [configVersions, setConfigVersions] = useState<ConfigVersion[]>([
    {
      id: 'init-rev02',
      timestamp: new Date().toISOString(),
      catatan: 'Konfigurasi bawaan KAK Angleb 2026 Rev.02',
      config: DEFAULT_RULES_CONFIG,
    },
  ]);

  const [genOpts, setGenOpts] = useState<SyntheticGeneratorOptions>({
    seed: 202699,
    tokenCount: 10,
    noiseLevelM: 45,
    handoverProb: 0.3,
    gapProb: 0.15,
  });

  // Sandbox: event tambahan dari klik peta
  const [addPingMode, setAddPingMode] = useState(false);
  const [customEvents, setCustomEvents] = useState<RawEvent[]>([]);
  const [sandboxAccM, setSandboxAccM] = useState(35);
  const [sandboxSource, setSandboxSource] = useState<EstimationSource>('GPS');

  // Playback & seleksi
  const [selectedToken, setSelectedToken] = useState<string>('ALL');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const activePreset = useMemo(
    () =>
      SCENARIO_PRESETS.find((p) => p.id === selectedScenarioId) ??
      SCENARIO_PRESETS[0],
    [selectedScenarioId]
  );

  // Zona aktif (dengan override U05 bila dipilih)
  const effectiveZones = useMemo(() => {
    if (!activePreset.customZoneOverrides) return MASTER_ZONES;
    return MASTER_ZONES.map((z) => {
      const ov = activePreset.customZoneOverrides?.[z.zona_id];
      return ov ? { ...z, ...ov } : z;
    });
  }, [activePreset]);

  // Aturan efektif (menggabungkan rulesConfig + override khusus skenario misal U05 jika masih default)
  const effectiveRules = useMemo<RulesConfig>(() => {
    if (
      activePreset.id === 'U05_DENSITAS' &&
      rulesConfig.versi_konfigurasi === DEFAULT_RULES_CONFIG.versi_konfigurasi
    ) {
      return { ...rulesConfig, ...activePreset.customRulesOverride };
    }
    return rulesConfig;
  }, [rulesConfig, activePreset]);

  const rawEvents = useMemo(() => {
    const base = generateEventsForScenario(selectedScenarioId, genOpts);
    return [...base, ...customEvents];
  }, [selectedScenarioId, genOpts, customEvents]);

  const simulationOutput = useMemo(() => {
    return runMPDSimulation({
      rawEvents,
      zones: effectiveZones,
      nodes: MASTER_NODES,
      corridors: MASTER_CORRIDORS,
      config: effectiveRules,
      skenarioId: activePreset.id,
      seed:
        activePreset.id === 'SINTETIS_ANGLEB'
          ? genOpts.seed
          : activePreset.seed,
      initialStockOverride: activePreset.initialStockOverride,
    });
  }, [rawEvents, effectiveZones, effectiveRules, activePreset, genOpts.seed]);

  // Rentang waktu playback
  const { minTimeMs, maxTimeMs, eventTimesSorted, uniqueTokens } =
    useMemo(() => {
      const validEvs = simulationOutput.events.filter((e) => e.valid);
      const times = validEvs.map((e) => Date.parse(e.timestamp_utc));
      const minT = times.length > 0 ? Math.min(...times) : Date.now();
      const maxT = times.length > 0 ? Math.max(...times) : minT + 3600000;
      const sortedUniqueTimes = Array.from(new Set(times)).sort(
        (a, b) => a - b
      );
      const toks = Array.from(new Set(validEvs.map((e) => e.token))).sort();
      return {
        minTimeMs: minT,
        maxTimeMs: maxT,
        eventTimesSorted: sortedUniqueTimes,
        uniqueTokens: toks,
      };
    }, [simulationOutput.events]);

  const [playbackTimeMs, setPlaybackTimeMs] = useState<number>(maxTimeMs);

  // Reset playback ke akhir skenario setiap kali skenario/event berubah
  useEffect(() => {
    setPlaybackTimeMs(maxTimeMs);
    setIsPlaying(false);
    setSelectedToken('ALL');
  }, [selectedScenarioId, maxTimeMs]);

  // Timer animasi playback
  useEffect(() => {
    if (!isPlaying) return;
    const stepSizeMs = Math.max(
      60000,
      Math.round((maxTimeMs - minTimeMs) / 40)
    );
    const interval = window.setInterval(() => {
      setPlaybackTimeMs((prev) => {
        const next = prev + stepSizeMs * speedMultiplier;
        if (next >= maxTimeMs) {
          setIsPlaying(false);
          return maxTimeMs;
        }
        return next;
      });
    }, 350);
    return () => window.clearInterval(interval);
  }, [isPlaying, minTimeMs, maxTimeMs, speedMultiplier]);

  const handleSelectScenario = (scenarioId: string) => {
    setSelectedScenarioId(scenarioId);
    setCustomEvents([]);
    setAddPingMode(false);
    setSelectedEventId(null);
  };

  const handleMapClickAddPing = (lat: number, lon: number) => {
    const targetToken =
      selectedToken !== 'ALL'
        ? selectedToken
        : uniqueTokens[0] ?? 'TOK-SANDBOX-01';
    const tokenEvents = rawEvents
      .filter((e) => e.token === targetToken)
      .sort(
        (a, b) => Date.parse(a.timestamp_utc) - Date.parse(b.timestamp_utc)
      );
    const lastEv = tokenEvents[tokenEvents.length - 1];
    const nextMs = lastEv
      ? Date.parse(lastEv.timestamp_utc) + 15 * 60000
      : Date.now();

    const newEv: RawEvent = {
      event_id: `USR-${customEvents.length + 1}`,
      token: targetToken,
      operator: lastEv?.operator ?? 'TELKOMSEL_SIM',
      timestamp_utc: new Date(nextMs).toISOString(),
      latitude: Number(lat.toFixed(5)),
      longitude: Number(lon.toFixed(5)),
      cell_id:
        sandboxSource === 'CELL_ID'
          ? `CELL-USR-${customEvents.length + 1}`
          : lastEv?.cell_id ?? 'GPS-USR',
      akurasi_horizontal_m: sandboxAccM,
      sumber_estimasi: sandboxSource,
    };

    setCustomEvents((prev) => [...prev, newEv]);
    setSelectedEventId(newEv.event_id);
  };

  const handleSaveConfigVersion = (catatan: string, versiBaru: string) => {
    const updated: RulesConfig = {
      ...rulesConfig,
      versi_konfigurasi: versiBaru,
    };
    setRulesConfig(updated);
    setConfigVersions((prev) => [
      {
        id: `ver-${Date.now()}`,
        timestamp: new Date().toISOString(),
        catatan,
        config: updated,
      },
      ...prev,
    ]);
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    const nextT = eventTimesSorted.find((t) => t > playbackTimeMs);
    setPlaybackTimeMs(nextT ?? maxTimeMs);
  };

  const handleStepBack = () => {
    setIsPlaying(false);
    const prevTimes = eventTimesSorted.filter((t) => t < playbackTimeMs);
    setPlaybackTimeMs(
      prevTimes.length > 0 ? prevTimes[prevTimes.length - 1] : minTimeMs
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenExport={() => setExportOpen(true)}
      />

      {/* Bar Konteks Workspace */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {activePreset.kode}: {activePreset.nama}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              Aturan {effectiveRules.versi_konfigurasi}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              Seed {simulationOutput.metadata.seed}
            </span>
            <span aria-hidden="true">·</span>
            <span>Data Sintetis (Angkutan Lebaran 2026)</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('panduan')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>Panduan & Istilah</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span>Terang</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" />
                  <span>Gelap</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Konten Utama */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6">
        {activeTab === 'peta' && (
          <div className="space-y-5">
            {/* Layout 2-Zona Sandbox: Kiri Kontrol Skenario, Kanan Peta GIS + Playback */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              {/* Panel Kontrol Skenario & Generator */}
              <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
                <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Pilih Skenario & Data
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('aturan')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>Aturan</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {SCENARIO_PRESETS.map((preset) => {
                      const active = preset.id === selectedScenarioId;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSelectScenario(preset.id)}
                          className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                            active
                              ? 'border-sky-600 bg-sky-50/80 dark:border-sky-500 dark:bg-sky-950/60'
                              : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-mono text-[11px] font-bold ${
                                active
                                  ? 'text-sky-700 dark:text-sky-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {preset.kode}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {preset.kategori === 'UJI_KAK'
                                ? 'Uji KAK'
                                : 'Generator'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {preset.nama}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Penjelasan Skenario Aktif */}
                <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Ringkasan & Target Skenario
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {activePreset.deskripsi_detail}
                  </p>
                  <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                    <strong>Output Acuan:</strong> {activePreset.ringkasan}
                  </div>
                </section>

                {/* Kontrol Generator Sintetis jika dipilih */}
                {selectedScenarioId === 'SINTETIS_ANGLEB' && (
                  <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                          Generator Data Sintetis
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setGenOpts((o) => ({
                            ...o,
                            seed: Math.floor(100000 + Math.random() * 899999),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline dark:text-sky-400"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Acak Seed</span>
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label
                          htmlFor="gen-seed"
                          className="block font-medium text-slate-700 dark:text-slate-300"
                        >
                          Seed Deterministik
                        </label>
                        <input
                          id="gen-seed"
                          type="number"
                          value={genOpts.seed}
                          onChange={(e) =>
                            setGenOpts((o) => ({
                              ...o,
                              seed: Number(e.target.value) || 1,
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                      </div>

                      <div>
                        <label className="block font-medium text-slate-700 dark:text-slate-300">
                          Jumlah Token: {genOpts.tokenCount} perangkat
                        </label>
                        <input
                          type="range"
                          min={2}
                          max={30}
                          value={genOpts.tokenCount}
                          onChange={(e) =>
                            setGenOpts((o) => ({
                              ...o,
                              tokenCount: Number(e.target.value),
                            }))
                          }
                          className="mt-1 w-full"
                        />
                      </div>

                      <div>
                        <label className="block font-medium text-slate-700 dark:text-slate-300">
                          Noise Akurasi (u): ±{genOpts.noiseLevelM} m
                        </label>
                        <input
                          type="range"
                          min={15}
                          max={600}
                          step={15}
                          value={genOpts.noiseLevelM}
                          onChange={(e) =>
                            setGenOpts((o) => ({
                              ...o,
                              noiseLevelM: Number(e.target.value),
                            }))
                          }
                          className="mt-1 w-full"
                        />
                      </div>

                      <div>
                        <label className="block font-medium text-slate-700 dark:text-slate-300">
                          Probabilitas Handover BTS:{' '}
                          {Math.round(genOpts.handoverProb * 100)}%
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={0.8}
                          step={0.05}
                          value={genOpts.handoverProb}
                          onChange={(e) =>
                            setGenOpts((o) => ({
                              ...o,
                              handoverProb: Number(e.target.value),
                            }))
                          }
                          className="mt-1 w-full"
                        />
                      </div>

                      <div>
                        <label className="block font-medium text-slate-700 dark:text-slate-300">
                          Probabilitas Gap Sinyal:{' '}
                          {Math.round(genOpts.gapProb * 100)}%
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={0.5}
                          step={0.05}
                          value={genOpts.gapProb}
                          onChange={(e) =>
                            setGenOpts((o) => ({
                              ...o,
                              gapProb: Number(e.target.value),
                            }))
                          }
                          className="mt-1 w-full"
                        />
                      </div>
                    </div>
                  </section>
                )}

                {/* Kontrol Sandbox Tambah Ping di Peta */}
                {(addPingMode || customEvents.length > 0) && (
                  <section className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900 dark:bg-sky-950/30">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-sky-950 dark:text-sky-200">
                        Parameter Ping Interaktif ({customEvents.length})
                      </h3>
                      {customEvents.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCustomEvents([])}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 hover:underline dark:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>
                    <div className="mt-3 space-y-2.5 text-xs">
                      <div>
                        <label className="block font-medium text-slate-700 dark:text-slate-300">
                          Akurasi Horizontal (u): {sandboxAccM} m
                        </label>
                        <input
                          type="range"
                          min={20}
                          max={2000}
                          step={20}
                          value={sandboxAccM}
                          onChange={(e) =>
                            setSandboxAccM(Number(e.target.value))
                          }
                          className="mt-1 w-full"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700 dark:text-slate-300">
                          Sumber Estimasi
                        </label>
                        <select
                          value={sandboxSource}
                          onChange={(e) =>
                            setSandboxSource(
                              e.target.value as EstimationSource
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="GPS">GPS (presisi tinggi)</option>
                          <option value="TA">TA (Timing Advance)</option>
                          <option value="CELL_ID">CELL_ID (menara BTS)</option>
                        </select>
                      </div>
                    </div>
                  </section>
                )}
              </aside>

              {/* Stage Utama: Peta GIS + Playback Timeline */}
              <div className="space-y-4 lg:col-span-8 xl:col-span-9">
                <GisMapPanel
                  output={simulationOutput}
                  zones={effectiveZones}
                  nodes={MASTER_NODES}
                  corridors={MASTER_CORRIDORS}
                  config={effectiveRules}
                  playbackTimeMs={playbackTimeMs}
                  selectedToken={selectedToken}
                  selectedEventId={selectedEventId}
                  onSelectEvent={setSelectedEventId}
                  addPingMode={addPingMode}
                  onToggleAddPingMode={() => setAddPingMode((v) => !v)}
                  onMapClickAddPing={handleMapClickAddPing}
                />

                <PlaybackBar
                  minTimeMs={minTimeMs}
                  maxTimeMs={maxTimeMs}
                  playbackTimeMs={playbackTimeMs}
                  isPlaying={isPlaying}
                  speedMultiplier={speedMultiplier}
                  onChangeTime={(ms) => {
                    setIsPlaying(false);
                    setPlaybackTimeMs(ms);
                  }}
                  onTogglePlay={() => {
                    if (playbackTimeMs >= maxTimeMs) {
                      setPlaybackTimeMs(minTimeMs);
                    }
                    setIsPlaying((p) => !p);
                  }}
                  onStepForward={handleStepForward}
                  onStepBack={handleStepBack}
                  onReset={() => {
                    setIsPlaying(false);
                    setPlaybackTimeMs(minTimeMs);
                  }}
                  onChangeSpeed={setSpeedMultiplier}
                  tokens={uniqueTokens}
                  selectedToken={selectedToken}
                  onChangeToken={setSelectedToken}
                />
              </div>
            </div>

            {/* Strip KPI dengan Penjelasan Istilah */}
            <KpiStrip output={simulationOutput} config={effectiveRules} />

            {/* Tabel Audit Keterlacakan */}
            <AuditAndInspectionPanel
              output={simulationOutput}
              selectedEventId={selectedEventId}
              onSelectEvent={setSelectedEventId}
            />
          </div>
        )}

        {activeTab === 'analitik' && (
          <DashboardMetricsAndCharts
            output={simulationOutput}
            config={effectiveRules}
          />
        )}

        {activeTab === 'aturan' && (
          <RulesEnginePanel
            config={rulesConfig}
            versions={configVersions}
            onChangeConfig={setRulesConfig}
            onSaveVersion={handleSaveConfigVersion}
            onRestoreVersion={(v) => setRulesConfig(v.config)}
          />
        )}

        {activeTab === 'uji' && (
          <AcceptanceTestsPanel
            config={rulesConfig}
            onLoadScenarioToMap={(id) => {
              handleSelectScenario(id);
              setActiveTab('peta');
            }}
          />
        )}

        {activeTab === 'panduan' && (
          <GlossaryAndGuidePanel
            onTryScenario={(id) => {
              handleSelectScenario(id);
              setActiveTab('peta');
            }}
          />
        )}
      </main>

      {/* Footer Ringkas */}
      <footer className="border-t border-slate-200 bg-white py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>
            MPV Simulator — Prototipe Simulasi & Visualisasi Mobile Positioning Data (Angkutan Lebaran 2026)
          </span>
          <span>
            Acuan: Spesifikasi Teknis MPD Angleb 2026 Rev.02 · Data sintetis sebagai default
          </span>
        </div>
      </footer>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        output={simulationOutput}
      />
    </div>
  );
}
