import { SimulationOutput } from '../types/mpd';

export type ExportDatasetType =
  | 'events'
  | 'segments'
  | 'trips'
  | 'nodeVisits'
  | 'zoneMetrics'
  | 'odMatrix'
  | 'all_json';

function escapeCsvValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvWithMetadata(
  rows: Record<string, unknown>[],
  output: SimulationOutput,
  datasetName: string
): string {
  const metaLines = [
    `# MPV_DATASET=${datasetName}`,
    `# ALGORITMA_VERSI=${output.metadata.algoritma_versi}`,
    `# RULES_VERSI=${output.metadata.rules_versi}`,
    `# MASTER_VERSI=${output.metadata.master_versi}`,
    `# SKENARIO_ID=${output.metadata.skenario_id}`,
    `# SEED=${output.metadata.seed}`,
    `# INTERVAL_UTC=${output.metadata.interval_mulai_utc} s/d ${output.metadata.interval_selesai_utc}`,
    `# SATUAN=jarak:km | durasi:jam | kecepatan:km/jam | akurasi:meter | densitas:token/km2`,
  ];

  if (rows.length === 0) {
    return `${metaLines.join('\n')}\n# Tidak ada baris data pada dataset ini.\n`;
  }

  const headers = Object.keys(rows[0]);
  const csvRows = [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvValue(row[h])).join(',')),
  ];

  return `${metaLines.join('\n')}\n${csvRows.join('\n')}`;
}

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSimulationData(
  output: SimulationOutput,
  dataset: ExportDatasetType,
  format: 'csv' | 'json'
) {
  const stamp = `${output.metadata.skenario_id}_seed${output.metadata.seed}`;

  if (format === 'json' || dataset === 'all_json') {
    const payload =
      dataset === 'all_json'
        ? {
            metadata: {
              ...output.metadata,
              satuan: {
                jarak: 'km',
                durasi: 'jam',
                kecepatan: 'km/jam',
                akurasi: 'meter',
                luas: 'km2',
                densitas: 'token/km2',
              },
            },
            summary: output.summary,
            events: output.events,
            segments: output.segments,
            trips: output.trips,
            nodeVisits: output.nodeVisits,
            zoneMetrics: output.zoneMetrics,
            odMatrix: output.odMatrix,
            modeShare: output.modeShare,
          }
        : {
            metadata: {
              ...output.metadata,
              dataset,
              satuan: {
                jarak: 'km',
                durasi: 'jam',
                kecepatan: 'km/jam',
                akurasi: 'meter',
                densitas: 'token/km2',
              },
            },
            data: output[dataset],
          };

    triggerDownload(
      JSON.stringify(payload, null, 2),
      `mpv_${dataset}_${stamp}.json`,
      'application/json;charset=utf-8;'
    );
    return;
  }

  const rows = output[dataset] as unknown as Record<string, unknown>[];
  const csvContent = toCsvWithMetadata(rows, output, dataset);
  triggerDownload(
    csvContent,
    `mpv_${dataset}_${stamp}.csv`,
    'text/csv;charset=utf-8;'
  );
}
