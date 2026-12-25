@echo off
setlocal
for %%B in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Google\Chrome\Application\chrome.exe") do (
 if exist "%%~B" (
  start "" "%%~B" --app="file:///%~dp0index.html"
  exit /b
 )
)
start "" "%~dp0index.html"
