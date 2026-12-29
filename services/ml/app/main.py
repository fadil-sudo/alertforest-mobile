"""ML service AlertForest: predict, smoke, alert, report."""
from fastapi import FastAPI

from app.core.logger import logger
from app.core.middleware import rate_limiter
from app.routers import alert, predict, report, smoke, voice

app = FastAPI(title='AlertForest ML Service')
app.middleware('http')(rate_limiter)
app.include_router(predict.router)
app.include_router(smoke.router)
app.include_router(report.router)
app.include_router(alert.router)
app.include_router(voice.router)
@app.get('/health')
def health():
    logger.info('health check')
    return {'ok': True, 'model': 'lightgbm-v1-auc-0.894'}
