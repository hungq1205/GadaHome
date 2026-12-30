@echo off
rem Serves this folder at http://localhost:8000 and opens the Gada app (hero first, then search).
rem The app is built into site\ from the React source in web\ (see web\README.md).
rem OpenStreetMap tiles need an http address (not a double-clicked file) and an internet connection.
cd /d "%~dp0"
start "" http://localhost:8000/site/
python -m http.server 8000
