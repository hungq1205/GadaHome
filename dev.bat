@echo off
rem Runs the React source (web\) with live reload and opens it at http://localhost:5180
cd /d "%~dp0web"
if not exist node_modules call npm install
call npm run dev
