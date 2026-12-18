@echo off
cd /d "%~dp0"
set CSC_IDENTITY_AUTO_DISCOVERY=false

echo ===================================================
echo   Removing previous build output
echo ===================================================
if exist "dist\win-unpacked" rd /s /q "dist\win-unpacked"

echo ===================================================
echo   Building installer and portable version
echo ===================================================
echo.
call npx electron-builder --win
echo.
echo ===================================================
echo   Build finished. Files are in the dist folder.
echo ===================================================
