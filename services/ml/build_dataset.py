"""Dataset v2: cuaca hari kejadian + kekeringan 14 hari sebelumnya."""
import random, requests, pandas as pd, time
from datetime import date, timedelta
random.seed(42)
hot=pd.read_csv('/tmp/hotspots-history.csv',header=0,
  names=['source','lat','lon','bright','scan','track','acq_date','acq_time','sat','inst','conf','ver','bt','frp','dn','type'],
  usecols=['lat','lon','acq_date']).drop_duplicates()
hot=hot.sample(min(250,len(hot)),random_state=42)
samples=[(h.lat,h.lon,h.acq_date,1) for h in hot.itertuples()]
dates=hot.acq_date.unique().tolist()
samples+=[(random.uniform(-9,-5.5),random.uniform(105,114),random.choice(dates),0) for _ in range(250)]
def fetch(s):
    lat,lon,day,fire=s
    end=date.fromisoformat(day); start=end-timedelta(days=14)
    try:
        r=requests.get('https://archive-api.open-meteo.com/v1/archive',params={
          'latitude':lat,'longitude':lon,'start_date':str(start),'end_date':day,
          'daily':'temperature_2m_max,wind_speed_10m_max,precipitation_sum',
          'hourly':'relative_humidity_2m','timezone':'Asia/Jakarta'},timeout=30).json()
        d=r['daily']; precip=[p or 0 for p in d['precipitation_sum']]
        hum=[x for x in r['hourly']['relative_humidity_2m'][-24:] if x is not None]
        dry=0
        for p in reversed(precip[:-1]):
            if p<1: dry+=1
            else: break
        return [lat,lon,day,d['temperature_2m_max'][-1],sum(hum)/len(hum),min(hum),
                d['wind_speed_10m_max'][-1],precip[-1],sum(precip[-8:-1]),dry,fire]
    except Exception:
        return None
rows=[]
for s in samples:
    r=fetch(s)
    if r: rows.append(r)
    time.sleep(0.15)
df=pd.DataFrame(rows,columns=['lat','lon','date','temp_max','humidity','humidity_min','wind_max','precip','precip_7d','dry_days','fire'])
df.to_csv('/home/hatch/workspace/alertforest-mobile/services/ml/dataset.csv',index=False)
print(df.groupby('fire').size().to_dict())
print(df.groupby('fire')[['temp_max','humidity','humidity_min','wind_max','precip','precip_7d','dry_days']].mean().round(1).to_string())
