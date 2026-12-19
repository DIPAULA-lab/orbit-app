@echo off
rem Dois cliques para instalar (ou atualizar) o Orbit neste Windows. Os dados (Orbit\dados) nunca sao apagados.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\orbit-windows.ps1" instalar
echo.
pause
