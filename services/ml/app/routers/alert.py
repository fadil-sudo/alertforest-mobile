"""Alert dini cerdas AlertForest, metode sendiri.

Tangga jarak api satelit (10/5/3 km) tetap pemicu utama karena api yang
mendekat adalah bahaya langsung. Indeks asap dan skor risiko lahan hanya
penguat: keduanya bisa menaikkan level satu tingkat bila bukti asap kuat,
tetapi tidak pernah menciptakan Critical sendirian tanpa api dekat.
Pengecualian satu: asap sangat kuat plus risiko sangat tinggi tanpa api
terdeteksi dibaca sebagai kemungkinan api tersembunyi dan dinaikkan ke
Siaga untuk diverifikasi manusia, bukan peringatan resmi.
"""
from datetime import datetime, timezone

import requests
from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix='/alert', tags=['alert'])
ALERT_CHECK = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1/alert-check'
ML_ONLINE = 'https://fadilahnuryasin-alertforest-ml.hf.space'
LEVELS = ['aman', 'siaga', 'peringatan', 'critical']
ACTIONS = {
    'aman': 'Tetap pantau. Belum ada api dekat yang terdeteksi satelit.',
    'siaga': 'Siapkan tas siaga dan dokumen penting. Pantau arah asap dan kabar warga sekitar.',
    'peringatan': 'Bersiap meninggalkan area. Periksa rute ke titik aman terdekat dan bantu warga rentan.',
    'critical': 'Segera bergerak ke titik aman mengikuti rute evakuasi. Jangan menunggu api terlihat.',
}


class AssessRequest(BaseModel):
    lat: float
    lon: float


def _post(url, payload, timeout=30):
    try:
        r = requests.post(url, json=payload, timeout=timeout)
        return r.json() if r.ok else None
    except Exception:
        return None


def _smoke(lat, lon):
    try:  # terintegrasi: pakai router smoke langsung
        from app.routers.smoke import SpreadRequest, spread
        return spread(SpreadRequest(lat=lat, lon=lon))
    except Exception:
        return _post(f'{ML_ONLINE}/smoke/spread', {'lat': lat, 'lon': lon})


def _risk(lat, lon):
    try:  # terintegrasi: pakai router predict langsung
        from app.routers.predict import RiskRequest, risk
        return risk(RiskRequest(lat=lat, lon=lon))
    except Exception:
        return _post(f'{ML_ONLINE}/predict/risk', {'lat': lat, 'lon': lon})


def _base_level(nearest_km):
    if nearest_km is None:
        return 'aman'
    if nearest_km <= 3:
        return 'critical'
    if nearest_km <= 5:
        return 'peringatan'
    if nearest_km <= 10:
        return 'siaga'
    return 'aman'


@router.post('/assess')
def assess(req: AssessRequest):
    fire = _post(ALERT_CHECK, {'lat': req.lat, 'lon': req.lon}) or {}
    smoke_data = _smoke(req.lat, req.lon) or {}
    risk_data = _risk(req.lat, req.lon) or {}
    nearest_km = fire.get('nearestKm')
    smoke = smoke_data.get('smokeIndex')
    risk_score = risk_data.get('score')

    level = _base_level(nearest_km)
    reasons = []
    if nearest_km is not None:
        reasons.append(f'Titik api satelit terdekat {nearest_km:.1f} km dari lokasimu.')
    else:
        reasons.append('Jarak titik api terdekat tidak tersedia saat ini.')
    if smoke is not None:
        reasons.append(f'Indeks asap {smoke}/100 ({smoke_data.get("indication", "")}).')
    if risk_score is not None:
        reasons.append(f'Skor risiko lahan {risk_score}/100 dari model LightGBM.')

    # Penguat: asap kuat menaikkan satu tingkat, Critical tetap butuh api <=5 km.
    escalated = False
    if smoke is not None and smoke >= 70:
        idx = LEVELS.index(level)
        if level == 'siaga':
            level, escalated = 'peringatan', True
        elif level == 'peringatan' and (risk_score or 0) >= 40:
            level, escalated = 'critical', True
        elif level == 'aman' and (risk_score or 0) >= 75:
            level, escalated = 'siaga', True
            reasons.append('Asap dan risiko sama-sama sangat tinggi tanpa api '
                           'terdeteksi: kemungkinan api tersembunyi, perlu verifikasi.')
    if escalated and level != 'siaga':
        reasons.append('Level dinaikkan satu tingkat karena asap kuat menguatkan bukti api dekat.')

    # Keyakinan bukti 0-100: jarak dominan, asap dan risiko penguat.
    dist_part = 0 if nearest_km is None else max(0, 50 - nearest_km * 3)
    confidence = round(dist_part + (smoke or 0) * 0.3 + (risk_score or 0) * 0.2)

    return {
        'level': level,
        'baseLevelFromDistance': _base_level(nearest_km),
        'escalatedBySmokeRisk': escalated,
        'confidence': min(100, confidence),
        'reasons': reasons,
        'action': ACTIONS[level],
        'nearestKm': nearest_km,
        'nearestFire': fire.get('nearest'),
        'smokeIndex': smoke,
        'riskScore': risk_score,
        'sources': ['NASA FIRMS via alert-check', 'CAMS via Open-Meteo',
                    'model LightGBM AlertForest'],
        'checkedAt': datetime.now(timezone.utc).isoformat(),
    }
