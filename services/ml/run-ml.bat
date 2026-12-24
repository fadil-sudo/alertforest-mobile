@echo off
cd /d C:\Users\User\AlertForestMobile\services\ml
.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
