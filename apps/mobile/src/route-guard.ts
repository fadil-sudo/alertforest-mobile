// Penjaga rute evakuasi: cek garis rute OSRM terhadap zona bahaya
// hazard.ts, dan bila memotong, coba reroute lewat waypoint penghindar.
// Tiap kandidat WAJIB dicek ulang; yang masih memotong dibuang.
// Tanpa rute aman: keputusan stop_call_112, UI berhenti mengarahkan.
import {
  buildHazardZones, decideReroute,
  type FirePoint, type HazardZone, type LatLon, type RerouteDecision, type Wind,
} from './hazard';

export type GuardedRoute = {
  route: LatLon[];
  distanceKm: number | null;
  durationMin: number | null;
  decision: RerouteDecision;
  zones: HazardZone[];
  rerouted: boolean;
};

async function osrm(points: LatLon[]): Promise<{ route: LatLon[]; km: number; min: number } | null> {
  try {
    const coords = points.map((p) => `${p.lon},${p.lat}`).join(';');
    const r = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`,
    );
    const j = await r.json();
    const r0 = j.routes?.[0];
    if (!r0) return null;
    return {
      route: r0.geometry.coordinates.map(([lon, lat]: number[]) => ({ lat, lon })),
      km: r0.distance / 1000, min: Math.max(1, Math.round(r0.duration / 60)),
    };
  } catch {
    return null;
  }
}

export async function guardedRoute(
  user: LatLon, destination: LatLon, fires: FirePoint[], wind: Wind | null,
  alternativeSafePoints: LatLon[] = [],
): Promise<GuardedRoute> {
  const zones = buildHazardZones(fires, wind);
  const base = await osrm([user, destination]);
  const route = base?.route ?? [user, destination];
  const decision = decideReroute({ user, route, destination, zones, alternativeSafePoints });

  if (decision.action !== 'reroute') {
    return { route, distanceKm: base?.km ?? null, durationMin: base?.min ?? null, decision, zones, rerouted: false };
  }
  // Coba waypoint penghindar satu-satu, cek ulang tiap kandidat.
  for (const wp of decision.avoidWaypoints) {
    const cand = await osrm([user, wp, destination]);
    if (!cand) continue;
    const recheck = decideReroute({ user, route: cand.route, destination, zones, alternativeSafePoints });
    if (!recheck.check.intersects) {
      return {
        route: cand.route, distanceKm: cand.km, durationMin: cand.min, zones, rerouted: true,
        decision: { ...recheck, action: 'keep', reason: `Rute dialihkan menghindari zona bahaya. ${recheck.reason}` },
      };
    }
  }
  // Semua kandidat gagal: jangan arahkan lewat api.
  const stop: RerouteDecision = alternativeSafePoints.length
    ? { ...decision, action: 'switch_destination', reason: 'Tidak ada rute aman ke titik ini. Pindah ke titik aman lain.' }
    : { ...decision, action: 'stop_call_112', reason: 'Tidak ada rute aman yang ditemukan. Berhenti di tempat terbuka yang aman dan hubungi 112/BPBD.' };
  return { route, distanceKm: base?.km ?? null, durationMin: base?.min ?? null, decision: stop, zones, rerouted: false };
}

/** Teks banner peringatan untuk layar navigasi. Null = rute bersih. */
export function rerouteBanner(g: GuardedRoute | null): { title: string; body: string; color: string } | null {
  if (!g) return null;
  if (g.rerouted)
    return { title: 'Rute dialihkan', body: g.decision.reason, color: '#FF6B00' };
  if (g.decision.action === 'stop_call_112')
    return { title: 'Tidak ada rute aman', body: g.decision.reason, color: '#E52421' };
  if (g.decision.action === 'switch_destination')
    return { title: 'Pindah titik aman', body: g.decision.reason, color: '#E52421' };
  if (g.decision.action === 'reroute')
    return { title: 'Api memasuki jalurmu', body: g.decision.reason, color: '#E52421' };
  return null;
}
