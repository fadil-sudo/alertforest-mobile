"""Tambah NDVI MODIS dan gambut BNPB ke dataset."""
import requests, pandas as pd, time
from datetime import date
df=pd.read_csv('/home/hatch/workspace/alertforest-mobile/services/ml/dataset.csv')
def ndvi(lat,lon,day):
    d=date.fromisoformat(day); doy=d.timetuple().tm_yday
    start=f"A{d.year}{max(1,doy-32):03d}"; end=f"A{d.year}{doy:03d}"
    try:
        r=requests.get('https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset',params={
          'latitude':lat,'longitude':lon,'startDate':start,'endDate':end,
          'kmAboveBelow':0,'kmLeftRight':0},timeout=25).json()
        vals=[s['data'][0]/10000 for s in r['subset'] if s['band']=='250m_16_days_NDVI' and -2000<s['data'][0]<=10000]
        return vals[-1] if vals else None
    except Exception: return None
def peat(lat,lon):
    try:
        r=requests.get('https://gis.bnpb.go.id/server/rest/services/InAWARE/Global_forest_watch2/MapServer/3/query',
          params={'geometry':f'{lon},{lat}','geometryType':'esriGeometryPoint','inSR':4326,
          'spatialRel':'esriSpatialRelIntersects','returnCountOnly':'true','f':'json'},timeout=30).json()
        return 1 if r.get('count',0)>0 else 0
    except Exception: return 0
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(16) as ex:
    df['ndvi']=list(ex.map(lambda r: ndvi(r.lat,r.lon,r.date), df.itertuples()))
with ThreadPoolExecutor(16) as ex:
    df['peat']=list(ex.map(lambda r: peat(r.lat,r.lon), df.itertuples()))
print(df.groupby('fire')[['ndvi','peat']].agg(['mean','count']).round(3).to_string())
df.to_csv('/home/hatch/workspace/alertforest-mobile/services/ml/dataset.csv',index=False)
