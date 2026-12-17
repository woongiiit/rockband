@echo off
setlocal
node "%~dp0Tools\update-phone.cjs"
if errorlevel 1 (
    pause
    exit /b 1
)
