@echo off
cd /d "%~dp0"
adb.exe get-state || goto error
adb.exe forward tcp:17649 localabstract:lume.cloudstream.debug || goto error
start "" Lume.exe
exit /b
:error
echo Verifique o ADB e conecte somente um aparelho autorizado.
pause
