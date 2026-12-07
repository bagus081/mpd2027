/**
 * Fungsi perhitungan geodesik dan geofence sesuai KAK MPD Angleb 2026 Rev.02
 * Jari-jari bumi R = 6.371 km
 */

export const EARTH_RADIUS_KM = 6.371 * 1000; // 6371 km

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Jarak geodesik Haversine (km)
 * a = sin²(Δφ/2) + cos φ₁ cos φ₂ sin²(Δλ/2)
 * d = 2R asin(√a), R = 6.371 km
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const dPhi = toRadians(lat2 - lat1);
  const dLambda = toRadians(lon2 - lon1);

  const sinDPhi = Math.sin(dPhi / 2);
  const sinDLambda = Math.sin(dLambda / 2);

  const a =
    sinDPhi * sinDPhi +
    Math.cos(phi1) * Math.cos(phi2) * sinDLambda * sinDLambda;
  const clampedA = Math.min(1, Math.max(0, a));
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(clampedA));
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  return haversineDistanceKm(lat1, lon1, lat2, lon2) * 1000;
}

/**
 * Ray-casting Point-in-Polygon untuk poligon [lat, lon][]
 */
export function pointInPolygon(
  lat: number,
  lon: number,
  polygon: [number, number][]
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];

    const intersect =
      yi > lon !== yj > lon &&
      lat < ((xj - xi) * (lon - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Jarak minimum dari sebuah titik ke segmen garis (dalam meter)
 * Digunakan untuk menghitung kedekatan batas poligon (buffer/histeresis)
 * dan kedekatan koridor jaringan jalan/rel/air.
 */
export function distancePointToSegmentMeters(
  lat: number,
  lon: number,
  p1: [number, number],
  p2: [number, number]
): number {
  const [lat1, lon1] = p1;
  const [lat2, lon2] = p2;

  // Proyeksi lokal equirectangular untuk efisiensi & presisi jarak pendek
  const cosLat = Math.cos(toRadians((lat1 + lat2) / 2));
  const kx = 111320 * cosLat;
  const ky = 110540;

  const x = (lon - lon1) * kx;
  const y = (lat - lat1) * ky;
  const dx = (lon2 - lon1) * kx;
  const dy = (lat2 - lat1) * ky;

  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(x, y);
  }
  let t = (x * dx + y * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = t * dx;
  const projY = t * dy;
  return Math.hypot(x - projX, y - projY);
}

export function distanceToPolygonBoundaryMeters(
  lat: number,
  lon: number,
  polygon: [number, number][]
): number {
  if (polygon.length < 2) return Infinity;
  let minDist = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % polygon.length];
    const dist = distancePointToSegmentMeters(lat, lon, p1, p2);
    if (dist < minDist) minDist = dist;
  }
  return minDist;
}

export function distanceToPolylineMeters(
  lat: number,
  lon: number,
  polyline: [number, number][]
): number {
  if (polyline.length < 2) return Infinity;
  let minDist = Infinity;
  for (let i = 0; i < polyline.length - 1; i++) {
    const dist = distancePointToSegmentMeters(
      lat,
      lon,
      polyline[i],
      polyline[i + 1]
    );
    if (dist < minDist) minDist = dist;
  }
  return minDist;
}

/**
 * Evaluasi geofence lingkaran dengan mempertimbangkan ketidakpastian posisi u (meter):
 * Pasti di dalam: d + u <= r
 * Pasti di luar: d - u > r
 * Lainnya: AMBIGUOUS
 */
export function evaluateCircleGeofence(
  distanceMeters: number,
  uncertaintyMeters: number,
  radiusMeters: number
): 'INSIDE' | 'OUTSIDE' | 'AMBIGUOUS' {
  if (distanceMeters + uncertaintyMeters <= radiusMeters) {
    return 'INSIDE';
  }
  if (distanceMeters - uncertaintyMeters > radiusMeters) {
    return 'OUTSIDE';
  }
  return 'AMBIGUOUS';
}

export function circleAreaKm2(radiusMeters: number): number {
  const rKm = radiusMeters / 1000;
  return Math.PI * rKm * rKm;
}

export function formatWIB(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return 'Invalid Time';
  // UTC+7 (WIB)
  const wibDate = new Date(date.getTime() + 7 * 3600 * 1000);
  const yyyy = wibDate.getUTCFullYear();
  const mm = String(wibDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wibDate.getUTCDate()).padStart(2, '0');
  const hh = String(wibDate.getUTCHours()).padStart(2, '0');
  const min = String(wibDate.getUTCMinutes()).padStart(2, '0');
  const ss = String(wibDate.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss} WIB`;
}

export function formatTimeShortWIB(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return '--:--';
  const wibDate = new Date(date.getTime() + 7 * 3600 * 1000);
  const hh = String(wibDate.getUTCHours()).padStart(2, '0');
  const min = String(wibDate.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}
