"""Skor risiko kebakaran dari model LightGBM, cuaca Open-Meteo."""
from datetime import date, timedelta
from pathlib import Path

import lightgbm as lgb
import pandas as pd
import requests
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix='/predict', tags=['predict'])
MODEL = lgb.Booster(model_file=str(Path(__file__).parent.parent / 'model' / 'risk_model.txt'))
FEATURES = ['temp_max','humidity','humidity_min','wind_max','precip','precip_7d','dry_days']
class RiskRequest(BaseModel):
    lat: float
    lon: float
def weather_features(lat, lon):
    end = date.today(); start = end - timedelta(days=14)
    r = requests.get('https://archive-api.open-meteo.com/v1/archive', params={
        'latitude': lat, 'longitude': lon, 'start_date': str(start), 'end_date': str(end),
        'daily': 'temperature_2m_max,wind_speed_10m_max,precipitation_sum',
        'hourly': 'relative_humidity_2m', 'timezone': 'Asia/Jakarta'}, timeout=30).json()
    d = r['daily']; precip = [p or 0 for p in d['precipitation_sum']]
    hum = [x for x in r['hourly']['relative_humidity_2m'][-24:] if x is not None]
    dry = 0
    for p in reversed(precip[:-1]):
        if p < 1: dry += 1
        else: break
    return [d['temperature_2m_max'][-1], sum(hum)/len(hum), min(hum),
            d['wind_speed_10m_max'][-1], precip[-1], sum(precip[-8:-1]), dry]
@router.post('/risk')
def risk(req: RiskRequest):
    try:
        feats = weather_features(req.lat, req.lon)
    except Exception as e:
        raise HTTPException(502, f'cuaca tidak tersedia: {e}')
    score = round(float(MODEL.predict(pd.DataFrame([feats], columns=FEATURES))[0]) * 100)
    level = 'critical' if score >= 75 else 'moderate' if score >= 40 else 'low'
    return {'score': score, 'level': level, 'source': 'model-lightgbm-v1',
            'features': dict(zip(FEATURES, feats))}
