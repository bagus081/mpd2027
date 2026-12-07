import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Layers,
  MapPin,
  Maximize2,
  PlusCircle,
} from 'lucide-react';
import {
  NetworkCorridor,
  ProcessedEvent,
  RulesConfig,
  SimulationOutput,
  TransportMode,
  TransportNode,
  ZonePolygon,
} from '../types/mpd';

interface GisMapPanelProps {
  output: SimulationOutput;
  zones: ZonePolygon[];
  nodes: TransportNode[];
  corridors: NetworkCorridor[];
  config: RulesConfig;
  playbackTimeMs: number;
  selectedToken: string;
  selectedEventId: string | null;
  onSelectEvent: (eventId: string) => void;
  addPingMode: boolean;
  onToggleAddPingMode: () => void;
  onMapClickAddPing: (lat: number, lon: number) => void;
}

const MODE_COLORS: Record<TransportMode, string> = {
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

function getDensityColor(densitas: number, maxDensitas: number): string {
  if (densitas <= 0) return '#94a3b8';
  const ratio = Math.min(1, densitas / Math.max(maxDensitas, 0.05));
  if (ratio > 0.75) return '#dc2626';
  if (ratio > 0.45) return '#d97706';
  if (ratio > 0.2) return '#0284c7';
  return '#059669';
}

export const GisMapPanel: React.FC<GisMapPanelProps> = ({
  output,
  zones,
  nodes,
  corridors,
  config,
  playbackTimeMs,
  selectedToken,
  selectedEventId,
  onSelectEvent,
  addPingMode,
  onToggleAddPingMode,
  onMapClickAddPing,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{
    tileLayer?: L.TileLayer;
    zonesLayer: L.LayerGroup;
    corridorsLayer: L.LayerGroup;
    nodesLayer: L.LayerGroup;
    tracksLayer: L.LayerGroup;
    eventsLayer: L.LayerGroup;
  } | null>(null);

  const [showZones, setShowZones] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showNodes, setShowNodes] = useState(true);
  const [showCorridors, setShowCorridors] = useState(true);
  const [showUncertainty, setShowUncertainty] = useState(true);
  const [showBaseTiles, setShowBaseTiles] = useState(true);
  const [showLayerMenu, setShowLayerMenu] = useState(false);

  const addPingModeRef = useRef(addPingMode);
  addPingModeRef.current = addPingMode;
  const onMapClickRef = useRef(onMapClickAddPing);
  onMapClickRef.current = onMapClickAddPing;
  const onSelectEventRef = useRef(onSelectEvent);
  onSelectEventRef.current = onSelectEvent;

  // Inisialisasi peta Leaflet sekali saja
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-6.42, 106.95],
      zoom: 9,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control.scale({ metric: true, imperial: false, position: 'bottomright' }).addTo(map);

    const tileLayer = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      }
    ).addTo(map);

    const zonesLayer = L.layerGroup().addTo(map);
    const corridorsLayer = L.layerGroup().addTo(map);
    const nodesLayer = L.layerGroup().addTo(map);
    const tracksLayer = L.layerGroup().addTo(map);
    const eventsLayer = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (addPingModeRef.current) {
        onMapClickRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapInstanceRef.current = map;
    layersRef.current = {
      tileLayer,
      zonesLayer,
      corridorsLayer,
      nodesLayer,
      tracksLayer,
      eventsLayer,
    };

    const resizeObs = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObs.observe(mapContainerRef.current);

    return () => {
      resizeObs.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Toggle tile layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layers = layersRef.current;
    if (!map || !layers || !layers.tileLayer) return;
    if (showBaseTiles) {
      if (!map.hasLayer(layers.tileLayer)) {
        layers.tileLayer.addTo(map);
      }
    } else {
      if (map.hasLayer(layers.tileLayer)) {
        map.removeLayer(layers.tileLayer);
      }
    }
  }, [showBaseTiles]);

  // Cursor style when addPingMode is active
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el) return;
    el.style.cursor = addPingMode ? 'crosshair' : '';
  }, [addPingMode]);

  // Render ulang semua layer GIS saat data, filter, atau playbackTime berubah
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;

    layers.zonesLayer.clearLayers();
    layers.corridorsLayer.clearLayers();
    layers.nodesLayer.clearLayers();
    layers.tracksLayer.clearLayers();
    layers.eventsLayer.clearLayers();

    // 1. Layer Zona Administratif & Heatmap Densitas
    if (showZones) {
      const maxDensitas = Math.max(
        0.1,
        ...output.zoneMetrics.map((m) => m.densitas_akhir_token_km2)
      );

      for (const z of zones) {
        const zm = output.zoneMetrics.find((m) => m.zona_id === z.zona_id);
        const densitas = zm?.densitas_akhir_token_km2 ?? 0;
        const fillColor = showHeatmap
          ? getDensityColor(densitas, maxDensitas)
          : z.warna;
        const fillOpacity = showHeatmap
          ? densitas > 0
            ? 0.24
            : 0.06
          : 0.1;

        const poly = L.polygon(z.poligon, {
          color: z.warna,
          weight: 1.75,
          opacity: 0.85,
          fillColor,
          fillOpacity,
        });

        poly.bindPopup(`
          <div style="min-width:220px">
            <div style="font-weight:700;font-size:13px;margin-bottom:4px">${z.nama}</div>
            <div style="font-size:11px;color:#64748b;margin-bottom:8px">${z.zona_id} · BPS ${z.kode_bps} · ${z.provinsi}</div>
            <table style="width:100%;font-size:11px;border-collapse:collapse">
              <tr><td>Luas Wilayah</td><td style="text-align:right;font-family:monospace">${z.luas_km2.toFixed(2)} km²</td></tr>
              <tr><td>Stok Awal / Akhir</td><td style="text-align:right;font-family:monospace">${zm?.stok_awal ?? 0} / <b>${zm?.stok_akhir ?? 0}</b></td></tr>
              <tr><td>Entry (E) / Exit (X)</td><td style="text-align:right;font-family:monospace">+${zm?.entry_event ?? 0} / -${zm?.exit_event ?? 0}</td></tr>
              <tr><td>Net Flow Event</td><td style="text-align:right;font-family:monospace">${(zm?.net_flow_event ?? 0) >= 0 ? '+' : ''}${zm?.net_flow_event ?? 0}</td></tr>
              <tr><td>Koreksi Status</td><td style="text-align:right;font-family:monospace">${zm?.koreksi_total ?? 0}</td></tr>
              <tr><td>Densitas Akhir</td><td style="text-align:right;font-family:monospace"><b>${densitas.toFixed(2)}</b> token/km²</td></tr>
            </table>
          </div>
        `);
        poly.addTo(layers.zonesLayer);

        // Label zona ringkas
        const label = L.marker(z.centroid, {
          interactive: false,
          icon: L.divIcon({
            className: '',
            html: `<div style="transform:translate(-50%,-50%);background:rgba(255,255,255,0.88);color:#0f172a;border:1px solid rgba(15,23,42,0.15);border-radius:4px;padding:1px 5px;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 1px 2px rgba(0,0,0,0.08)">${z.zona_id.replace('ZONA-', '')}: ${zm?.stok_akhir ?? 0} tok</div>`,
          }),
        });
        label.addTo(layers.zonesLayer);
      }
    }

    // 2. Layer Jaringan Transportasi (Jalan, Rel, Air, Udara)
    if (showCorridors) {
      for (const c of corridors) {
        const color =
          c.tipe === 'REL'
            ? '#6366f1'
            : c.tipe === 'AIR'
              ? '#0891b2'
              : c.tipe === 'UDARA'
                ? '#0284c7'
                : '#475569';
        const dashArray =
          c.tipe === 'UDARA'
            ? '6 6'
            : c.tipe === 'AIR'
              ? '4 4'
              : c.tipe === 'REL'
                ? '8 3'
                : undefined;

        const line = L.polyline(c.koordinat, {
          color,
          weight: c.tipe === 'JALAN' ? 2.5 : 2,
          opacity: 0.55,
          dashArray,
        });
        line.bindTooltip(`${c.nama} (${c.tipe})`, { sticky: true });
        line.addTo(layers.corridorsLayer);
      }
    }

    // 3. Layer Simpul & Geofence + Buffer
    if (showNodes) {
      for (const n of nodes) {
        const visitCount = output.nodeVisits.filter(
          (v) => v.simpul_id === n.simpul_id && v.terkonfirmasi
        ).length;

        const circle = L.circle([n.latitude, n.longitude], {
          radius: n.radius_m,
          color: n.tipe === 'BANDARA' ? '#0284c7' : n.tipe === 'PELABUHAN' ? '#0891b2' : '#4f46e5',
          weight: 1.5,
          fillOpacity: 0.14,
        });

        // Buffer/histeresis ring
        const bufferCircle = L.circle([n.latitude, n.longitude], {
          radius: n.radius_m + config.buffer_histeresis_m,
          color: '#94a3b8',
          weight: 1,
          dashArray: '3 3',
          fillOpacity: 0,
        });

        const dot = L.circleMarker([n.latitude, n.longitude], {
          radius: 5,
          color: '#ffffff',
          weight: 1.5,
          fillColor:
            n.tipe === 'BANDARA'
              ? '#0284c7'
              : n.tipe === 'PELABUHAN'
                ? '#0891b2'
                : '#4f46e5',
          fillOpacity: 1,
        });

        const areaKm2 = Math.PI * Math.pow(n.radius_m / 1000, 2);
        const popupHtml = `
          <div style="min-width:210px">
            <div style="font-weight:700;font-size:13px">${n.nama}</div>
            <div style="font-size:11px;color:#64748b;margin-bottom:6px">${n.simpul_id} · ${n.tipe}</div>
            <div style="font-size:11px;margin-bottom:4px">Radius Geofence: <b style="font-family:monospace">${n.radius_m} m</b> (Luas ${areaKm2.toFixed(3)} km²)</div>
            <div style="font-size:11px;margin-bottom:4px">Kunjungan Terkonfirmasi: <b style="font-family:monospace">${visitCount}</b></div>
            <div style="font-size:11px;color:#475569">${n.keterangan}</div>
          </div>
        `;
        circle.bindPopup(popupHtml);
        dot.bindPopup(popupHtml);
        dot.bindTooltip(`${n.nama} (r=${n.radius_m}m)`);

        bufferCircle.addTo(layers.nodesLayer);
        circle.addTo(layers.nodesLayer);
        dot.addTo(layers.nodesLayer);
      }
    }

    // Filter events sesuai token terpilih & playbackTimeMs
    const visibleEvents = output.events.filter((ev) => {
      if (!ev.valid) return false;
      if (selectedToken !== 'ALL' && ev.token !== selectedToken) return false;
      return Date.parse(ev.timestamp_utc) <= playbackTimeMs;
    });

    // 4. Layer Segmen Fisik & Gerak Teknis (Handover)
    const eventsByTok = new Map<string, ProcessedEvent[]>();
    for (const ev of visibleEvents) {
      const list = eventsByTok.get(ev.token) ?? [];
      list.push(ev);
      eventsByTok.set(ev.token, list);
    }

    // Gambar garis handover & gap antar event yang belum selesai atau non-fisik
    for (const tokEvents of eventsByTok.values()) {
      for (let i = 1; i < tokEvents.length; i++) {
        const prev = tokEvents[i - 1];
        const curr = tokEvents[i];

        if (curr.klasifikasi_gerak === 'GERAK_TEKNIS_HANDOVER') {
          const line = L.polyline(
            [
              [prev.latitude, prev.longitude],
              [curr.latitude, curr.longitude],
            ],
            {
              color: '#d97706',
              weight: 2,
              dashArray: '4 4',
              opacity: 0.9,
            }
          );
          line.bindTooltip(
            `Gerak Teknis (Handover BTS): ${prev.cell_id} → ${curr.cell_id} (${curr.jarak_sebelumnya_km.toFixed(2)} km)`,
            { sticky: true }
          );
          line.addTo(layers.tracksLayer);
        } else if (
          curr.klasifikasi_gerak === 'ANOMALI_KECEPATAN' ||
          curr.klasifikasi_gerak === 'GAP_SINYAL'
        ) {
          const line = L.polyline(
            [
              [prev.latitude, prev.longitude],
              [curr.latitude, curr.longitude],
            ],
            {
              color: '#dc2626',
              weight: 2,
              dashArray: '2 6',
              opacity: 0.85,
            }
          );
          line.bindTooltip(
            `${curr.klasifikasi_gerak}: ${curr.kecepatan_kmh} km/jam`,
            { sticky: true }
          );
          line.addTo(layers.tracksLayer);
        }
      }
    }

    // Gambar segmen fisik terverifikasi berwarna moda
    const visibleSegments = output.segments.filter((s) => {
      if (selectedToken !== 'ALL' && s.token !== selectedToken) return false;
      return Date.parse(s.waktu_selesai_utc) <= playbackTimeMs;
    });

    for (const seg of visibleSegments) {
      const color = MODE_COLORS[seg.moda] ?? '#0284c7';
      const line = L.polyline(
        [
          [seg.lat_asal, seg.lon_asal],
          [seg.lat_tujuan, seg.lon_tujuan],
        ],
        {
          color,
          weight: 3.5,
          opacity: 0.9,
        }
      );
      line.bindPopup(`
        <div style="min-width:220px">
          <div style="font-weight:700;font-size:12px">${seg.segmen_id} · ${seg.moda}</div>
          <div style="font-size:11px;color:#64748b;margin-bottom:6px">${seg.token} · ${seg.trip_id ?? 'Non-trip'}</div>
          <div style="font-size:11px">Jarak Geodesik: <b style="font-family:monospace">${seg.jarak_geodesik_km} km</b></div>
          <div style="font-size:11px">Durasi: <b style="font-family:monospace">${(seg.durasi_jam * 60).toFixed(0)} mnt</b> · Kec: <b style="font-family:monospace">${seg.kecepatan_bergerak_kmh} km/jam</b></div>
          <div style="font-size:11px;margin-top:4px;color:#334155">${seg.alasan_moda}</div>
        </div>
      `);
      line.addTo(layers.tracksLayer);
    }

    // 5. Layer Event Ping, Lingkaran Ketidakpastian u, dan Posisi Token Terakhir
    for (const ev of visibleEvents) {
      const isSelected = ev.event_id === selectedEventId;
      const dotColor =
        ev.klasifikasi_gerak === 'PERGERAKAN_FISIK'
          ? '#059669'
          : ev.klasifikasi_gerak === 'GERAK_TEKNIS_HANDOVER'
            ? '#d97706'
            : ev.flag_investigasi || ev.klasifikasi_gerak === 'AMBIGU_POSISI'
              ? '#dc2626'
              : '#0284c7';

      if (showUncertainty) {
        const uCircle = L.circle([ev.latitude, ev.longitude], {
          radius: ev.akurasi_horizontal_m,
          color: dotColor,
          weight: 1,
          opacity: 0.45,
          fillColor: dotColor,
          fillOpacity: 0.08,
        });
        uCircle.addTo(layers.eventsLayer);
      }

      const marker = L.circleMarker([ev.latitude, ev.longitude], {
        radius: isSelected ? 8 : 5,
        color: isSelected ? '#0f172a' : '#ffffff',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: dotColor,
        fillOpacity: 0.95,
      });

      marker.on('click', () => {
        onSelectEventRef.current(ev.event_id);
      });

      marker.bindPopup(`
        <div style="min-width:235px">
          <div style="font-weight:700;font-size:12px">${ev.event_id} · ${ev.token}</div>
          <div style="font-size:11px;color:#64748b;margin-bottom:6px">${ev.waktu_lokal_wib}</div>
          <div style="font-size:11px">Klasifikasi: <b>${ev.klasifikasi_gerak}</b></div>
          <div style="font-size:11px">Transisi Zona: <b>${ev.transisi_zona}</b> (${ev.zona_nama ?? 'Luar Zona'})</div>
          <div style="font-size:11px">Akurasi (u): <span style="font-family:monospace">${ev.akurasi_horizontal_m} m</span> · Sel: <span style="font-family:monospace">${ev.cell_id}</span></div>
          <div style="font-size:11px">Jarak/Kec: <span style="font-family:monospace">${ev.jarak_sebelumnya_km} km · ${ev.kecepatan_kmh} km/jam</span></div>
          <div style="font-size:11px;margin-top:6px;padding:6px;background:#f8fafc;border-radius:6px;color:#334155">${ev.alasan_keputusan}</div>
        </div>
      `);
      marker.addTo(layers.eventsLayer);
    }

    // Marker Posisi Aktif Terakhir per Token
    for (const [tok, tokEvents] of eventsByTok.entries()) {
      const lastEv = tokEvents[tokEvents.length - 1];
      const badge = L.marker([lastEv.latitude, lastEv.longitude], {
        interactive: false,
        icon: L.divIcon({
          className: '',
          html: `<div style="transform:translate(10px,-18px);background:#0f172a;color:#ffffff;border-radius:4px;padding:2px 6px;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25)">${tok}</div>`,
        }),
      });
      badge.addTo(layers.eventsLayer);
    }
  }, [
    output,
    zones,
    nodes,
    corridors,
    config,
    playbackTimeMs,
    selectedToken,
    selectedEventId,
    showZones,
    showHeatmap,
    showNodes,
    showCorridors,
    showUncertainty,
  ]);

  const handleFitBounds = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const validEvs = output.events.filter((e) => e.valid);
    if (validEvs.length > 0) {
      const bounds = L.latLngBounds(
        validEvs.map((e) => [e.latitude, e.longitude] as [number, number])
      );
      map.fitBounds(bounds.pad(0.25), { maxZoom: 13 });
    } else {
      map.setView([-6.42, 106.95], 9);
    }
  };

  return (
    <div className="relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Toolbar Peta Ringkas */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Peta GIS Spasial & Jejak MPD
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAddPingMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              addPingMode
                ? 'border-sky-600 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-950 dark:text-sky-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>
              {addPingMode ? 'Klik Peta untuk Tambah Ping' : 'Tambah Ping di Peta'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleFitBounds}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Fokus Rute</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowLayerMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Layer GIS</span>
            </button>

            {showLayerMenu && (
              <div className="absolute right-0 top-9 z-[1000] w-60 rounded-lg border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                <p className="mb-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Kontrol Layer Spasial
                </p>
                <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showZones}
                      onChange={(e) => setShowZones(e.target.checked)}
                    />
                    <span>Poligon Zona Administratif</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showHeatmap}
                      onChange={(e) => setShowHeatmap(e.target.checked)}
                    />
                    <span>Heatmap Densitas (token/km²)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showNodes}
                      onChange={(e) => setShowNodes(e.target.checked)}
                    />
                    <span>Simpul & Geofence + Buffer</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showCorridors}
                      onChange={(e) => setShowCorridors(e.target.checked)}
                    />
                    <span>Jaringan Jalan / Rel / Laut / Udara</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showUncertainty}
                      onChange={(e) => setShowUncertainty(e.target.checked)}
                    />
                    <span>Lingkaran Ketidakpastian (u)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showBaseTiles}
                      onChange={(e) => setShowBaseTiles(e.target.checked)}
                    />
                    <span>Peta Dasar Kartografi</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mode tambah ping banner informatif */}
      {addPingMode && (
        <div className="flex items-center justify-between gap-2 border-b border-sky-200 bg-sky-50 px-3.5 py-2 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-200">
          <div className="flex items-center gap-2">
            <Crosshair className="h-3.5 w-3.5 shrink-0" />
            <span>
              Mode Interaktif Aktif: Klik titik mana saja pada peta untuk menambahkan observasi ping baru (+15 menit dari ping terakhir) dan melihat rekalkulasi otomatis.
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleAddPingMode}
            className="font-semibold underline whitespace-nowrap"
          >
            Selesai
          </button>
        </div>
      )}

      {/* Kanvas Leaflet */}
      <div className="relative h-[430px] sm:h-[500px] w-full">
        <div ref={mapContainerRef} className="h-full w-full z-0" />

        {/* Legenda Ringkas di pojok kiri bawah peta */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] max-w-xs rounded-lg border border-slate-200/90 bg-white/92 px-3 py-2 text-[11px] text-slate-700 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/92 dark:text-slate-200">
          <div className="mb-1 font-semibold text-slate-900 dark:text-white">
            Legenda Jejak & Simpul
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-4 rounded-sm bg-emerald-600" />
              <span>Segmen Fisik</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-600" />
              <span>Handover BTS</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-indigo-600 bg-indigo-500/20" />
              <span>Geofence Simpul</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" />
              <span>Anomali / Gap</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
