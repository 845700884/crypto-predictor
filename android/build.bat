@echo off
set JAVA_HOME=
set PATH=%PATH%;C:\Program Files\Microsoft\jdk-17.0.15.6-hotspot\bin
gradlew.bat assembleDebug --no-daemon --stacktrace
pause
