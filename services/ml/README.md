# AlertForest ML Service

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --reload --port 8000
```

Endpoint: `GET /health`, `POST /predict/risk`.
Model XGBoost/LightGBM menggantikan fallback rumus di tahap data nyata.
