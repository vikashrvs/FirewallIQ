@echo off
cd /d "%~dp0"
python live.py --open
if errorlevel 1 pause
