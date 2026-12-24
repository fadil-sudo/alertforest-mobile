"""Latih LightGBM skor risiko dari dataset cuaca + riwayat titik api."""
import pandas as pd, lightgbm as lgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score, classification_report
df=pd.read_csv('/home/hatch/workspace/alertforest-mobile/services/ml/dataset.csv')
X,y=df[['temp_max','humidity','humidity_min','wind_max','precip','precip_7d','dry_days']],df['fire']
Xtr,Xte,ytr,yte=train_test_split(X,y,test_size=0.25,random_state=42,stratify=y)
model=lgb.LGBMClassifier(n_estimators=200,learning_rate=0.05,num_leaves=15,random_state=42,verbose=-1)
model.fit(Xtr,ytr)
pred=model.predict_proba(Xte)[:,1]
print('AUC',round(roc_auc_score(yte,pred),3))
print(classification_report(yte,pred>0.5,target_names=['tidak terbakar','terbakar']))
print('kepentingan fitur',dict(zip(X.columns,model.feature_importances_)))
model.booster_.save_model('/home/hatch/workspace/alertforest-mobile/services/ml/risk_model.txt')
# uji dua skenario
for nama,row in [('Sumberreja musim hujan',[30,84,60,12,5,40,0]),('kering kemarau',[35,55,35,25,0,0,14])]:
    p=model.predict_proba(pd.DataFrame([row],columns=X.columns))[0,1]
    print(nama,round(p*100))
