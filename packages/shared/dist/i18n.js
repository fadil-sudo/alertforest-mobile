"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.translations = void 0;
exports.t = t;
// Dwibahasa ID + EN sejak scaffold (keputusan 16 Des 2026). Default: Indonesia.
exports.translations = {
    id: {
        appTagline: 'Kenali Risikonya. Bersiap Lebih Awal.',
        tabHome: 'Beranda', tabMap: 'Peta', tabReport: 'Lapor', tabLearn: 'Belajar',
        currentAreaRisk: 'Risiko Area Saat Ini',
        low: 'Rendah', moderate: 'Sedang', critical: 'Kritis',
        viewRiskDetails: 'Lihat Detail Risiko',
        nearestHotspot: 'Hotspot terdekat',
        hotspotsInRadius: 'hotspot dalam radius',
        lastUpdated: 'Terakhir diperbarui',
        reportIncident: 'Lapor Insiden', reportSafePoint: 'Lapor Titik Aman',
        mapTitle: 'Peta Hotspot', learnTitle: 'Edukasi & Keselamatan',
        adminTitle: 'Dashboard Admin AlertForest',
        verificationQueue: 'Antrean Verifikasi Laporan',
    },
    en: {
        appTagline: 'Know the Risk. Prepare Early.',
        tabHome: 'Home', tabMap: 'Map', tabReport: 'Report', tabLearn: 'Learn',
        currentAreaRisk: 'Current Area Risk',
        low: 'Low', moderate: 'Moderate', critical: 'Critical',
        viewRiskDetails: 'View Risk Details',
        nearestHotspot: 'Nearest hotspot',
        hotspotsInRadius: 'hotspots within radius',
        lastUpdated: 'Last updated',
        reportIncident: 'Report Incident', reportSafePoint: 'Report Safe Point',
        mapTitle: 'Hotspot Map', learnTitle: 'Education & Safety',
        adminTitle: 'AlertForest Admin Dashboard',
        verificationQueue: 'Report Verification Queue',
    },
};
function t(locale, key) {
    return exports.translations[locale][key];
}
