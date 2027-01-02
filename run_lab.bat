@echo off
chcp 65001 >nul
setlocal
title WAF Resilience Lab

set "HERE=%~dp0"
set "PY=C:\Users\Theo\AppData\Local\Programs\Python\Python313\python.exe"
if not exist "%PY%" set "PY=py -3"

echo ============================================================
echo  WAF RESILIENCE LAB - uso exclusivo em laboratorio autorizado
echo ============================================================
echo.

REM Alvo simulado (WAF ingenuo) para testar o dashboard localmente
start "lab_target" /min cmd /c ""%PY%" "%HERE%lab_target.py" 8080"

echo [1/2] Alvo simulado: http://127.0.0.1:8080  (/search  /login)
echo [2/2] Subindo dashboard em http://127.0.0.1:8099 ...
echo.
timeout /t 2 >nul
start "" http://127.0.0.1:8099

cd /d "%HERE%"
"%PY%" -m uvicorn backend.main:app --host 127.0.0.1 --port 8099

endlocal
