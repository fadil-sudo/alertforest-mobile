"""Peta sebaran asap dan api AlertForest, metode sendiri.

Gagasan: asap dibaca dari tiga lapis yang saling mengoreksi.
1. Komposisi udara permukaan CAMS lewat Open-Meteo: CO penanda pembakaran,
   PM2.5 dan aerosol optical depth penanda partikel asap.
2. Konfirmasi satelit: metadata lintasan Sentinel-5P CO NRTI terakhir dari
   STAC Copernicus (tanpa kunci untuk pencarian; unduh piksel butuh akun
   gratis Copernicus) dan berkas Himawari-9 terakhir di S3 publik NOAA.
3. Arah sebaran: angin Open-Meteo diadvaksi 1/3/6 jam menjadi kerucut
   proyeksi, desa di hilir angin mendapat peringatan lebih dulu.
NO2 tinggi dengan CO normal dibaca polusi industri, bukan asap kebakaran,
penting untuk Karawang-Bekasi-Tangerang.
"""
import math
from datetime import datetime, timezone
import requests
from fastapi import APIRouter
from pydantic import BaseModel
router = APIRouter(prefix='/smoke', tags=['smoke'])
DIRS = ['Utara','Timur Laut','Timur','Tenggara','Selatan','Barat Daya','Barat','Barat Laut']
class SpreadRequest(BaseModel):
    lat: float
    lon: float
def _get(url, **kw):
    try:
        r = requests.get(url, timeout=20, **kw)
        return r.json() if r.ok else None
    except Exception:
        return None
def s5p_latest(bbox):
    try:
        r = requests.post('https://stac.dataspace.copernicus.eu/v1/search', timeout=20, json={
            'collections': ['sentinel-5p-l2-co-nrti'], 'bbox': bbox, 'limit': 1})
        f = r.json()['features'][0]
        return {'id': f['id'], 'datetime': f['properties'].get('datetime')}
    except Exception:
        return None
def himawari_latest():
    now = datetime.now(timezone.utc)
    prefix = f"AHI-L2-FLDK-ISatSS/{now:%Y/%m/%d}/"
    try:
        r = requests.get('https://noaa-himawari9.s3.amazonaws.com/',
                         params={'list-type': '2', 'prefix': prefix, 'max-keys': 1}, timeout=20)
        return {'prefix': prefix, 'available': '<Contents>' in r.text}
    except Exception:
        return None
@router.post('/spread')
def spread(req: SpreadRequest):
    aq = _get('https://air-quality-api.open-meteo.com/v1/air-quality', params={
        'latitude': req.lat, 'longitude': req.lon,
        'current': 'carbon_monoxide,pm2_5,aerosol_optical_depth,nitrogen_dioxide'})
    wx = _get('https://api.open-meteo.com/v1/forecast', params={
        'latitude': req.lat, 'longitude': req.lon,
        'current': 'wind_speed_10m,wind_direction_10m'})
    cur = (aq or {}).get('current', {})
    co, pm, aod, no2 = (cur.get(k) or 0 for k in
        ('carbon_monoxide', 'pm2_5', 'aerosol_optical_depth', 'nitrogen_dioxide'))
    # Indeks asap 0-100: CO dan partikel dominan, NO2 sendiri tidak menaikkan.
    smoke = round(min(100, co / 40 + pm * 0.8 + aod * 60))
    industrial = no2 > 60 and co < 800
    if industrial:
        smoke = round(smoke * 0.5)
    wind = (wx or {}).get('current', {})
    speed, direction = wind.get('wind_speed_10m') or 0, wind.get('wind_direction_10m') or 0
    toward = (direction + 180) % 360
    cone = []
    for hours in (1, 3, 6):
        dist = speed * hours
        dlat = dist * math.cos(math.radians(toward)) / 111
        dlon = dist * math.sin(math.radians(toward)) / (111 * math.cos(math.radians(req.lat)))
        cone.append({'hours': hours, 'distanceKm': round(dist, 1),
                     'lat': round(req.lat + dlat, 4), 'lon': round(req.lon + dlon, 4)})
    bbox = [req.lon - 0.65, req.lat - 0.5, req.lon + 0.65, req.lat + 0.5]
    return {
        'smokeIndex': smoke,
        'indication': 'asap pembakaran' if smoke >= 40 else 'tidak ada indikasi asap kuat',
        'industrialPollutionLikely': industrial,
        'air': {'co': co, 'pm25': pm, 'aod': aod, 'no2': no2, 'source': 'CAMS via Open-Meteo'},
        'wind': {'speedKmh': speed, 'from': DIRS[round(direction / 45) % 8],
                 'toward': DIRS[round(toward / 45) % 8]},
        'spreadCone': cone,
        'sentinel5pLatestPass': s5p_latest(bbox),
        'himawari9': himawari_latest(),
        'checkedAt': datetime.now(timezone.utc).isoformat(),
    }
