"""Triage foto laporan warga: deteksi asap dan api YOLOv8n ONNX (D-Fire).

Model memberi kotak + skor per kelas smoke/fire. smoke_score adalah skor
deteksi asap tertinggi 0-100, bukan probabilitas terkalibrasi.
"""
import io, os
from pathlib import Path
from urllib.parse import urlparse

import numpy as np
import onnxruntime as ort
import requests
from fastapi import APIRouter, HTTPException
from PIL import Image
from pydantic import BaseModel, HttpUrl

router = APIRouter(prefix='/report', tags=['report'])
MODEL_PATH = Path(os.getenv('REPORT_MODEL_PATH', 'app/model/fire-smoke-yolov8n.onnx'))
ALLOWED_HOSTS = {h.strip() for h in os.getenv('REPORT_PHOTO_HOSTS', '').split(',') if h.strip()}
_session = None

class TriageRequest(BaseModel):
    photo_url: HttpUrl

def session():
    global _session
    if _session is None:
        if not MODEL_PATH.exists():
            raise HTTPException(503, 'model triage belum terpasang')
        _session = ort.InferenceSession(str(MODEL_PATH), providers=['CPUExecutionProvider'])
    return _session

def fetch_image(url: str) -> Image.Image:
    host = urlparse(url).hostname or ''
    if ALLOWED_HOSTS and host not in ALLOWED_HOSTS:
        raise HTTPException(400, 'host foto tidak diizinkan')
    r = requests.get(url, timeout=20, stream=True)
    r.raise_for_status()
    data = r.raw.read(10 * 1024 * 1024 + 1)
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(413, 'foto lebih dari 10 MB')
    return Image.open(io.BytesIO(data)).convert('RGB')

def letterbox(img: Image.Image, size=640):
    scale = min(size / img.height, size / img.width)
    resized = img.resize((round(img.width * scale), round(img.height * scale)))
    canvas = Image.new('RGB', (size, size), (114, 114, 114))
    canvas.paste(resized, (0, 0))
    x = np.asarray(canvas, dtype=np.float32) / 255.0
    return x.transpose(2, 0, 1)[None], scale

@router.post('/triage')
def triage(req: TriageRequest):
    try:
        img = fetch_image(str(req.photo_url))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(502, f'foto tidak bisa diambil: {e}')
    x, scale = letterbox(img)
    out = session().run(None, {session().get_inputs()[0].name: x})[0][0]  # [6, 8400]
    detections = []
    for cx, cy, w, h, smoke, fire in out.T:
        cls, score = ('smoke', smoke) if smoke >= fire else ('fire', fire)
        if score < 0.25:
            continue
        detections.append({
            'label': cls, 'score': round(float(score) * 100),
            'box': [round(float(v / scale)) for v in (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)],
        })
    detections.sort(key=lambda d: -d['score'])
    smoke_score = max([d['score'] for d in detections if d['label'] == 'smoke'], default=0)
    fire_score = max([d['score'] for d in detections if d['label'] == 'fire'], default=0)
    label = 'fire' if fire_score >= 50 else 'smoke' if smoke_score >= 50 else 'uncertain' if detections else 'none'
    return {'smoke_score': smoke_score, 'fire_score': fire_score, 'label': label,
            'detections': detections[:10], 'source': 'yolov8n-dfire-onnx',
            'note': 'skor deteksi, bukan probabilitas terkalibrasi; verifikasi manusia tetap wajib'}
