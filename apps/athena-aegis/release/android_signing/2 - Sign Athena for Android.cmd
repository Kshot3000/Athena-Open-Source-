@echo off
rem ANDROID-RELEASE-1: for every version, after it was built and checked.
rem Signing publishes nothing.
setlocal
title Sign Athena for Android
set "KEY=%USERPROFILE%\Athena Android key\athena-android.p12"
set "JAVA=%~dp0tools\java\bin"
set "TOOL=%~dp0tools\apksigner.jar"
set "UNSIGNED=%~dp0tools\Athena-@VERSION@-android-unsigned.apk"
set "SIGNED=%~dp0Athena-@VERSION@-android.apk"
echo.
if not exist "%KEY%" (
  echo There is no Android key yet. Open "1 - Make the Android key" first.
  goto done
)
if not exist "%UNSIGNED%" (
  echo Part of this folder is missing. Unpack the whole folder first, then start again.
  goto done
)
echo You are about to sign Athena @VERSION@ for Android.
echo Nothing is published by it. Nothing shows while you type the password.
echo.
if exist "%SIGNED%" del "%SIGNED%"
"%JAVA%\java.exe" -jar "%TOOL%" sign --ks "%KEY%" --ks-key-alias athena --v4-signing-enabled false --out "%SIGNED%" "%UNSIGNED%" 2>nul
if errorlevel 1 goto failed
"%JAVA%\java.exe" -jar "%TOOL%" verify "%SIGNED%"
if errorlevel 1 goto failed
echo.
echo Done. Athena @VERSION@ is signed. The file is in this folder:
echo Athena-@VERSION@-android.apk
goto done
:failed
if exist "%SIGNED%" del "%SIGNED%"
echo.
echo Nothing was signed. Most likely it was not the right password. Start again.
:done
echo.
pause
