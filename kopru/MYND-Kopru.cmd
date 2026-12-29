@echo off
chcp 65001 >nul
title MYND Kopru
where node >nul 2>nul || (echo Node.js kurulu degil: https://nodejs.org & pause & exit /b 1)
node "%~dp0kopru.mjs" %*
pause
