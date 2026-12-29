"""VO realtime Rimba: teks persis yang tampil diubah jadi suara saat itu juga.

Suara laki-laki Indonesia gratis (edge-tts, id-ID-ArdiNeural) dituning
mendekati karakter Rimba pilihan Fadil: anak laki-laki berani, antusias
lembut (pitch dinaikkan). Hasil disimpan cache per teks agar kalimat yang
sama tidak disintesis ulang. Rekaman VO tetap cadangan offline di aplikasi.
"""
import hashlib

import edge_tts
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

router = APIRouter(prefix="/voice", tags=["voice"])

VOICE = "id-ID-ArdiNeural"
PITCH = "+18Hz"
RATE = "+2%"
_cache: dict[str, bytes] = {}
_CACHE_MAX = 200


@router.get("/speak")
async def speak(text: str = Query(..., min_length=1, max_length=400)) -> Response:
    clean = " ".join(text.split())
    key = hashlib.sha256(clean.encode("utf-8")).hexdigest()
    audio = _cache.get(key)
    if audio is None:
        try:
            communicate = edge_tts.Communicate(clean, VOICE, pitch=PITCH, rate=RATE)
            chunks: list[bytes] = []
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    chunks.append(chunk["data"])
            audio = b"".join(chunks)
        except Exception as exc:  # layanan suara gagal: aplikasi memakai cadangan
            raise HTTPException(status_code=502, detail=f"VO gagal: {exc}") from exc
        if not audio:
            raise HTTPException(status_code=502, detail="VO kosong")
        if len(_cache) >= _CACHE_MAX:
            _cache.clear()
        _cache[key] = audio
    return Response(content=audio, media_type="audio/mpeg",
                    headers={"Cache-Control": "public, max-age=86400"})
