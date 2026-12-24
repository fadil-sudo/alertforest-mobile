"""Rate limiter sederhana per IP, 60 permintaan per menit."""
import time
from collections import defaultdict

from fastapi import Request
from fastapi.responses import JSONResponse

_hits = defaultdict(list)
async def rate_limiter(request: Request, call_next):
    ip = request.client.host if request.client else 'unknown'
    now = time.time()
    _hits[ip] = [t for t in _hits[ip] if now - t < 60]
    if len(_hits[ip]) >= 60:
        return JSONResponse({'detail': 'terlalu banyak permintaan'}, status_code=429)
    _hits[ip].append(now)
    return await call_next(request)
