@echo off
rem ANDROID-RELEASE-1: once, before the first Android version people get.
rem The key stays in KEYS, on this PC. Java asks for the password itself, so it
rem is never saved and never on a command line.
setlocal
title Athena's Android key
set "KEYS=%USERPROFILE%\Athena Android key"
set "KEY=%KEYS%\athena-android.p12"
set "JAVA=%~dp0tools\java\bin"
echo.
if exist "%KEY%" (
  echo You already have an Android key in %KEYS%
  echo Nothing was changed.
  goto done
)
if not exist "%JAVA%\keytool.exe" (
  echo Part of this folder is missing. Unpack the whole folder first, then start again.
  goto done
)
echo This makes the key that every Android version of Athena is signed with.
echo.
echo Choose a password of 6 characters or more, with plain letters and numbers,
echo and keep it in your password manager. You type it again for every new version.
echo Nothing shows while you type: that is normal. It asks for it twice.
echo.
if not exist "%KEYS%" mkdir "%KEYS%"
"%JAVA%\keytool.exe" -genkeypair -keystore "%KEY%" -storetype PKCS12 -alias athena -keyalg RSA -keysize 4096 -sigalg SHA256withRSA -validity 18250 -dname "CN=Athena Aegis Systems"
if errorlevel 1 goto failed
if not exist "%KEY%" goto failed
echo.
echo Done. Your key is in %KEYS%
echo.
echo Now copy that folder to a USB stick and keep it somewhere safe.
echo If the key or its password is lost, Athena on people's phones can never be
echo updated again. Never send anyone the file athena-android.p12.
goto done
:failed
echo.
echo No key was made. Close this window and start again.
:done
echo.
pause
