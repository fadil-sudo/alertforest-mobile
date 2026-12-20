# AlertForest

Sistem peringatan dini karhutla: mobile app untuk warga, web dashboard untuk
admin tim AlertForest, satu backend. Blueprint lengkap:
`~/workspace/goals/alertforest-mobile-app-development/files/blueprint-alertforest-mobile.md`

## Struktur

```
apps/mobile      Expo (React Native) — user/warga, Android dulu
apps/admin       Next.js — dashboard admin tim AlertForest
apps/api         Express TypeScript — API backend (tahap 1: simulasi Harjosari)
services/ml      FastAPI Python — prediksi risiko (fallback rumus, model ML menyusul)
packages/shared  Token desain, tipe data, i18n ID/EN
docker-compose   PostgreSQL/PostGIS (+ Valhalla profile routing)
```

## Menjalankan

```bash
npm install
npm run dev:api      # :4000  /health /risk/current /hotspots /safe-points
npm run dev:admin    # :3000
npm run dev:mobile   # Expo — scan QR dengan Expo Go (Android)
cd services/ml && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --port 8000   # /health /predict/risk
```

Keputusan terkunci: dwibahasa ID+EN, 3 level risiko (Low/Moderate/Critical),
primary `#064E3B` + varian `#006855`, wilayah demo Harjosari Pekanbaru,
Evacuation basis REVISI + Route Preview, fokus AI v1 model prediksi risiko.
