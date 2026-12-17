@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "VER=%~1"
set "NOTES=%~2"
if "%VER%"=="" (
  set /p "VER=패치 버전 입력 (예: 0.2.1, 비우면 기본 버전 사용): "
)
if "%NOTES%"=="" (
  set /p "NOTES=패치 안내 문구 (선택, Enter로 건너뛰기): "
)
if "%VER%"=="" (
  node "%~dp0Tools\build-patch.cjs" --out "%~dp0docs" --notes "%NOTES%"
) else (
  node "%~dp0Tools\build-patch.cjs" --out "%~dp0docs" --version "%VER%" --notes "%NOTES%"
)
if errorlevel 1 (
  echo.
  echo 패치 번들 생성에 실패했습니다.
  pause
  exit /b 1
)
type nul > "%~dp0docs\.nojekyll"
echo.
echo docs\ 폴더가 갱신되었습니다. GitHub에 커밋·푸시하면 GitHub Pages(https://woongiiit.github.io/rockband)로 배포됩니다.
pause
