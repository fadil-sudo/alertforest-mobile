/**
 * AlertForest — prototipe reroute navigasi menghindari api.
 * Modul TypeScript murni, tanpa dependensi, bisa jalan di Expo maupun Node.
 *
 * Metode sendiri:
 * 1. Tiap titik api FIRMS menjadi zona bahaya: inti lingkaran di sekitar api
 *    (radius membesar mengikuti FRP) + kerucut asap searah angin bertiup.
 * 2. Garis rute dicek memotong poligon bahaya atau masuk jarak aman minimum.
 * 3. Keputusan: tetap, reroute tujuan sama, pindah titik aman, atau berhenti
 *    dan hubungi 112/BPBD bila tidak ada rute aman.
 * 4. Karena OSRM publik tidak mendukung avoid-polygon, reroute dicoba lewat
 *    waypoint penghindar di sisi utara/selatan api dengan jarak bertingkat;
 *    tiap kandidat rute WAJIB dicek ulang terhadap poligon sebelum dipakai.
 */

export interface LatLon { lat: number; lon: number }
export interface FirePoint extends LatLon {
  frpMw?: number;
  confidence?: string;
  detectedAt?: string;
}
export interface Wind {
  /** Arah angin bertiup MENUJU, derajat dari utara searah jarum jam. */
  towardDeg: number;
  speedKmh: number;
}
export interface HazardZone {
  fire: FirePoint;
  coreRadiusKm: number;
  coneLengthKm: number;
  /** Poligon inti, koordinat GeoJSON [lon, lat], tertutup. */
  core: number[][];
  /** Poligon kerucut asap, null bila angin tidak diketahui. */
  cone: number[][] | null;
}
export interface RouteCheck {
  intersects: boolean;
  minDistanceToFireKm: number;
  closestPoint: LatLon | null;
  hitZoneIndex: number | null;
}
export type RerouteAction = 'keep' | 'reroute' | 'switch_destination' | 'stop_call_112';
export interface RerouteDecision {
  action: RerouteAction;
  reason: string;
  check: RouteCheck;
  /** Kandidat waypoint penghindar, urut dari offset terkecil. */
  avoidWaypoints: LatLon[];
  alternativeDestination: LatLon | null;
}

const R_EARTH_KM = 6371;
const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function haversineKm(a: LatLon, b: LatLon): number {
  const dp = rad(b.lat - a.lat);
  const dl = rad(b.lon - a.lon);
  const x = Math.sin(dp / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dl / 2) ** 2;
  return 2 * R_EARTH_KM * Math.asin(Math.sqrt(x));
}

/** Titik tujuan dari titik awal, bearing derajat, jarak km. */
export function destinationPoint(from: LatLon, bearingDeg: number, distanceKm: number): LatLon {
  const d = distanceKm / R_EARTH_KM;
  const br = rad(bearingDeg);
  const p1 = rad(from.lat);
  const l1 = rad(from.lon);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(br));
  const l2 = l1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: deg(p2), lon: deg(l2) };
}

/**
 * Radius inti dari FRP: api kecil tetap diberi ruang aman minimum 1 km,
 * api besar membesar mengikuti akar FRP, dibatasi 5 km agar tidak
 * menutup seluruh kota. Titik awal metode sendiri, belum terkalibrasi.
 */
export function coreRadiusKm(fire: FirePoint): number {
  const frp = fire.frpMw ?? 0;
  return clamp(0.75 + Math.sqrt(Math.max(0, frp)) * 0.5, 1, 5);
}

export function buildHazardZone(fire: FirePoint, wind?: Wind | null): HazardZone {
  const radius = coreRadiusKm(fire);
  const core: number[][] = [];
  for (let i = 0; i <= 36; i++) {
    const p = destinationPoint(fire, i * 10, radius);
    core.push([p.lon, p.lat]);
  }
  let cone: number[][] | null = null;
  let coneLengthKm = 0;
  if (wind && wind.speedKmh > 0) {
    // Asap bergerak sejauh kecepatan angin dalam 1 jam, dibatasi 2–12 km,
    // lebar kerucut ±25 derajat dari arah tiup.
    coneLengthKm = clamp(wind.speedKmh, 2, 12);
    cone = [[fire.lon, fire.lat]];
    for (let a = -25; a <= 25; a += 5) {
      const p = destinationPoint(fire, wind.towardDeg + a, coneLengthKm);
      cone.push([p.lon, p.lat]);
    }
    cone.push([fire.lon, fire.lat]);
  }
  return { fire, coreRadiusKm: radius, coneLengthKm, core, cone };
}

export function buildHazardZones(fires: FirePoint[], wind?: Wind | null): HazardZone[] {
  return fires.map((f) => buildHazardZone(f, wind));
}

/** Ray casting, poligon GeoJSON [lon, lat]. */
export function pointInPolygon(point: LatLon, polygon: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], yi = polygon[i][1];
    const xj = polygon[j][0], yj = polygon[j][1];
    const crosses = yi > point.lat !== yj > point.lat &&
      point.lon < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function segmentsIntersect(a: LatLon, b: LatLon, c: LatLon, d: LatLon): boolean {
  const orient = (p: LatLon, q: LatLon, r: LatLon): number =>
    Math.sign((q.lon - p.lon) * (r.lat - p.lat) - (q.lat - p.lat) * (r.lon - p.lon));
  const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
  return o1 !== o2 && o3 !== o4;
}

function segmentHitsPolygon(a: LatLon, b: LatLon, polygon: number[][]): boolean {
  if (pointInPolygon(a, polygon) || pointInPolygon(b, polygon)) return true;
  for (let i = 0; i < polygon.length - 1; i++) {
    const c = { lon: polygon[i][0], lat: polygon[i][1] };
    const d = { lon: polygon[i + 1][0], lat: polygon[i + 1][1] };
    if (segmentsIntersect(a, b, c, d)) return true;
  }
  return false;
}

/** Jarak titik ke segmen, proyeksi lokal km. */
export function distancePointToSegmentKm(p: LatLon, a: LatLon, b: LatLon): { km: number; closest: LatLon } {
  const kx = 111.32 * Math.cos(rad(p.lat));
  const ky = 110.57;
  const px = 0, py = 0;
  const ax = (a.lon - p.lon) * kx, ay = (a.lat - p.lat) * ky;
  const bx = (b.lon - p.lon) * kx, by = (b.lat - p.lat) * ky;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  const cx = ax + t * dx, cy = ay + t * dy;
  return {
    km: Math.hypot(px - cx, py - cy),
    closest: { lat: p.lat + cy / ky, lon: p.lon + cx / kx },
  };
}

/**
 * Cek garis rute terhadap semua zona bahaya.
 * `route` urutan titik dari posisi user ke tujuan.
 */
export function checkRoute(route: LatLon[], zones: HazardZone[]): RouteCheck {
  let minDistanceToFireKm = Infinity;
  let closestPoint: LatLon | null = null;
  let hitZoneIndex: number | null = null;
  zones.forEach((zone, zi) => {
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i], b = route[i + 1];
      const { km, closest } = distancePointToSegmentKm(zone.fire, a, b);
      if (km < minDistanceToFireKm) {
        minDistanceToFireKm = km;
        closestPoint = closest;
      }
      if (hitZoneIndex === null &&
        (segmentHitsPolygon(a, b, zone.core) || (zone.cone !== null && segmentHitsPolygon(a, b, zone.cone)))) {
        hitZoneIndex = zi;
      }
    }
  });
  return {
    intersects: hitZoneIndex !== null,
    minDistanceToFireKm: Number.isFinite(minDistanceToFireKm) ? minDistanceToFireKm : -1,
    closestPoint,
    hitZoneIndex,
  };
}

export function pointInHazard(point: LatLon, zones: HazardZone[]): boolean {
  return zones.some((z) => pointInPolygon(point, z.core) || (z.cone !== null && pointInPolygon(point, z.cone)));
}

/**
 * Kandidat waypoint penghindar: tegak lurus garis user→api, kedua sisi,
 * offset bertingkat radius+2, +5, +8 km. Pemanggil mencoba tiap kandidat
 * ke OSRM lalu mengecek ulang rute hasilnya; kandidat yang rutenya masih
 * memotong poligon dibuang.
 */
export function avoidWaypointCandidates(user: LatLon, zone: HazardZone): LatLon[] {
  const bearing = deg(Math.atan2(
    Math.sin(rad(zone.fire.lon - user.lon)) * Math.cos(rad(zone.fire.lat)),
    Math.cos(rad(user.lat)) * Math.sin(rad(zone.fire.lat)) -
      Math.sin(rad(user.lat)) * Math.cos(rad(zone.fire.lat)) * Math.cos(rad(zone.fire.lon - user.lon)),
  ));
  const out: LatLon[] = [];
  for (const extra of [2, 5, 8]) {
    const offset = zone.coreRadiusKm + extra;
    out.push(destinationPoint(zone.fire, bearing - 90, offset));
    out.push(destinationPoint(zone.fire, bearing + 90, offset));
  }
  return out;
}

export interface DecideInput {
  user: LatLon;
  route: LatLon[];
  destination: LatLon;
  zones: HazardZone[];
  alternativeSafePoints?: LatLon[];
}

/**
 * Keputusan reroute. Urutan keselamatan:
 * tujuan di dalam bahaya → pindah titik aman lain / berhenti;
 * rute memotong bahaya → reroute tujuan sama lewat waypoint;
 * rute bersih → tetap.
 * Bila semua kandidat reroute gagal dicek ulang, pemanggil wajib
 * menaikkan keputusan menjadi switch_destination atau stop_call_112.
 */
export function decideReroute(input: DecideInput): RerouteDecision {
  const check = checkRoute(input.route, input.zones);
  const alternatives = (input.alternativeSafePoints ?? []).filter((p) => !pointInHazard(p, input.zones));

  if (pointInHazard(input.destination, input.zones)) {
    if (alternatives.length > 0) {
      return {
        action: 'switch_destination',
        reason: 'Titik aman tujuan berada di dalam zona bahaya api/asap, pindah ke titik aman lain.',
        check, avoidWaypoints: [], alternativeDestination: alternatives[0],
      };
    }
    return {
      action: 'stop_call_112',
      reason: 'Titik aman tujuan berada di dalam zona bahaya dan tidak ada titik aman lain. Berhenti di tempat terbuka yang aman dan hubungi 112/BPBD.',
      check, avoidWaypoints: [], alternativeDestination: null,
    };
  }

  if (!check.intersects) {
    return {
      action: 'keep',
      reason: `Rute bersih, jarak terdekat ke api ${check.minDistanceToFireKm.toFixed(1)} km.`,
      check, avoidWaypoints: [], alternativeDestination: null,
    };
  }

  const zone = input.zones[check.hitZoneIndex ?? 0];
  return {
    action: 'reroute',
    reason: `Rute memotong zona bahaya, jarak terdekat ke api ${check.minDistanceToFireKm.toFixed(1)} km. Hitung ulang menghindari area itu, tujuan tetap sama.`,
    check,
    avoidWaypoints: avoidWaypointCandidates(input.user, zone),
    alternativeDestination: alternatives[0] ?? null,
  };
}
