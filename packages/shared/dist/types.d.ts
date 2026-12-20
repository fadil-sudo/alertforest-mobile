export type Locale = 'id' | 'en';
export type RiskLevel = 'low' | 'moderate' | 'critical';
export type UserRole = 'citizen' | 'admin_operator' | 'admin_super';
export interface GeoPoint {
    lat: number;
    lon: number;
}
export interface Hotspot {
    id: string;
    location: GeoPoint;
    /** Confidence deteksi satelit 0-100 (bukan skor risiko area). */
    confidence: number;
    /** Fire Radiative Power, MW. */
    frpMw: number;
    detectedAt: string;
    source: 'firms' | 'sipongi' | 'community' | 'simulation';
    distanceKm?: number;
    bearingDeg?: number;
}
export interface RiskAssessment {
    areaName: string;
    center: GeoPoint;
    /** Skor risiko area 0-100 (model ML / fallback rumus). */
    score: number;
    level: RiskLevel;
    reasons: string[];
    nearestHotspotKm: number | null;
    hotspotCountInRadius: number;
    radiusKm: number;
    wind: {
        speedKmh: number;
        directionDeg: number;
        towardArea: boolean;
    };
    updatedAt: string;
    dataAgeMinutes: number;
    model: 'ml' | 'formula-fallback' | 'simulation';
}
export interface SafePoint {
    id: string;
    name: string;
    location: GeoPoint;
    capacity: number;
    occupancy: number;
    status: 'active' | 'full' | 'closed';
    facilities: string[];
    verified: boolean;
}
export type ReportKind = 'incident' | 'safe_point';
export type ReportStatus = 'pending' | 'approved' | 'rejected';
export interface CommunityReport {
    id: string;
    kind: ReportKind;
    description: string;
    location: GeoPoint;
    photoUrl?: string;
    status: ReportStatus;
    createdAt: string;
}
/** Ambang level mengikuti contoh desain: 25 Low, 52 Moderate, 95 Critical. */
export declare function levelFromScore(score: number): RiskLevel;
