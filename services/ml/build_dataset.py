"""Dataset skor risiko: positif titik api FIRMS SP, negatif titik acak musim sama."""
import random, requests, pandas as pd
from concurrent.futures import ThreadPoolExecutor
random.seed(42)
hot=pd.read_csv('/tmp/hotspots-history.csv',header=0,names=['source','lat','lon','bright','scan','track','acq_date','acq_time','sat','inst','conf','ver','bt','frp','dn','type'],usecols=['lat','lon','acq_date']).drop_duplicates()
hot=hot.sample(min(250,len(hot)),random_state=42)
samples=[(h.lat,h.lon,h.acq_date,1) for h in hot.itertuples()]
dates=hot.acq_date.unique().tolist()
samples+=[(random.uniform(-9,-5.5),random.uniform(105,114),random.choice(dates),0) for _ in range(250)]
def fetch(s):
    lat,lon,date,fire=s
    try:
        r=requests.get('https://archive-api.open-meteo.com/v1/archive',params={
          'latitude':lat,'longitude':lon,'start_date':date,'end_date':date,
          'daily':'temperature_2m_max,wind_speed_10m_max,precipitation_sum',
          'hourly':'relative_humidity_2m','timezone':'Asia/Jakarta'},timeout=30).json()
        hum=[x for x in r['hourly']['relative_humidity_2m'] if x is not None]
        return [lat,lon,date,r['daily']['temperature_2m_max'][0],sum(hum)/len(hum),
                r['daily']['wind_speed_10m_max'][0],r['daily']['precipitation_sum'][0] or 0,fire]
    except Exception:
        return None
import time
rows=[]
for s in samples:
    r=fetch(s)
    if r: rows.append(r)
    time.sleep(0.15)
df=pd.DataFrame(rows,columns=['lat','lon','date','temp_max','humidity','wind_max','precip','fire'])
df.to_csv('/home/hatch/workspace/alertforest-mobile/services/ml/dataset.csv',index=False)
print(df.groupby('fire').size().to_dict())
print(df.groupby('fire')[['temp_max','humidity','wind_max','precip']].mean().round(1).to_string())
