@echo off
cd /d "%~dp0"
title Regina - servidor local
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1
pause
