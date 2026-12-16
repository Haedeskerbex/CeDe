@echo off
cd /d "%~dp0"
choice /C BCEU /M "Brave [B], Chrome [C], Edge [E], Chromium [U]"
if errorlevel 1 set "browser=brave"
if errorlevel 2 set "browser=chrome"
if errorlevel 3 set "browser=edge"
if errorlevel 4 set "browser=chromium"
py -3 install.py %browser%
pause
