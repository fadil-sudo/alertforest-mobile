"""ML service AlertForest: predict, smoke, alert, report."""
from fastapi import FastAPI
from app.routers import predict
app = FastAPI(title='AlertForest ML Service')
app.include_router(predict.router)
@app.get('/health')
def health():
    return {'ok': True, 'model': 'lightgbm-v1-auc-0.894'}
