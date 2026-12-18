@echo off
title Tuition System - Local Dev Launcher
echo Starting Tuition System Backend (port 3001) and Frontend (port 5174)...

set "PATH=C:\Program Files\nodejs;%PATH%"

start "Tuition Backend (Port 3001)" cmd /k "cd /d "%~dp0backend" && npm.cmd run seed && npm.cmd run start:dev"
start "Tuition Frontend (Port 5174)" cmd /k "cd /d "%~dp0frontend" && npm.cmd run dev"

echo.
echo Both servers are launching in separate windows!
echo Wait a few seconds, then open: http://localhost:5174
timeout /t 5 >nul
start http://localhost:5174
