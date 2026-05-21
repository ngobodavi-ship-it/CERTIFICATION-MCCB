@echo off
chcp 65001 >nul
title Serveur MCCB - NE PAS FERMER
color 0A

echo.
echo ============================================================
echo    PORTAIL MCCB - Serveur de test local
echo ============================================================
echo.
echo  Demarrage du serveur en cours...
echo.

REM Se placer dans le dossier où se trouve ce fichier .bat
cd /d "%~dp0"

REM Verifier que Python est installe
python --version >nul 2>&1
if errorlevel 1 (
    echo  ERREUR : Python n'est pas installe ou pas dans le PATH.
    echo.
    echo  Solution : reinstalle Python depuis https://www.python.org/downloads/
    echo  et coche bien "Add Python to PATH" pendant l'installation.
    echo.
    pause
    exit /b 1
)

REM Lancer le navigateur sur localhost:8000 apres 2 secondes
start "" cmd /c "timeout /t 2 >nul && start http://localhost:8000"

echo  Serveur demarre sur : http://localhost:8000
echo.
echo  Le navigateur va s'ouvrir automatiquement dans 2 secondes.
echo.
echo ============================================================
echo  ATTENTION : NE FERME PAS CETTE FENETRE !
echo  Pour arreter le serveur : appuie sur Ctrl+C ou ferme la fenetre.
echo ============================================================
echo.

REM Lancer le serveur Python
python -m http.server 8000

pause
