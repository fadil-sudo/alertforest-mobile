---
title: AlertForest ML Service
emoji: 🌲
colorFrom: green
colorTo: red
sdk: gradio
sdk_version: 5.49.1
app_port: 7860
pinned: false
---

# AlertForest ML Service

Skor risiko kebakaran hutan dan lahan dari model LightGBM (AUC 0,894),
dilatih dari riwayat hotspot NASA FIRMS dan cuaca arsip Open-Meteo.

POST /predict/risk dengan {"lat": -6.13, "lon": 107.27}
