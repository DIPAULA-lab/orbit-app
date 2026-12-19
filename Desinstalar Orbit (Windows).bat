@echo off
rem Dois cliques para desligar e remover o Orbit neste Windows. Os dados (Orbit\dados) nunca sao apagados.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\orbit-windows.ps1" desinstalar
echo.
pause
