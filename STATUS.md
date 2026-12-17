# RockBand · 락밴드 키우기 Status

- **Path:** `games/RockBand/`
- **Version:** v0.2.0 (`versionCode=3`, 인앱 OTA 패치 지원)
- **Summary:** 골목 버스킹에서 스타디움까지 성장하는 세로형 Android/Web 방치·리듬 육성 게임.

## Current Goal / Active Focus
- 외부 HTTPS 기반 인앱 차분 패치(OTA 업데이트) 구현 및 검증 완료 (2026-12-17).
- 다음 단계: 실제 외부 HTTPS 호스팅(Vercel / GitHub Pages 등)에 `Builds/Patch/`를 올려 실기기 1회 설치 → 패치 감지 → 패치 적용 E2E 확인, 또는 게임 콘텐츠 고도화 진행.

## Backlog / Next Tasks
- [x] 외부 HTTPS 차분 OTA 패치 엔진 구현 (`PatchManager.java`, `BandActivity.java`, `AndroidManifest.xml`)
- [x] 인앱 업데이트 안내·진행률·URL 설정 UI 구현 (`Web/patch.js`, `Web/index.html`, `Web/sheets.css`)
- [x] PC 패치 번들 빌더(`Tools/build-patch.cjs`, `Build-Patch.cmd`) 및 APK 기준 해시 임베딩(`BuildAndroid.ps1`)
- [x] OTA 패치 자동화 테스트(`Tests/patch.cjs`) 및 전체 회귀 검증 완료
- [x] GitHub 저장소(`https://github.com/woongiiit/rockband`) 커밋·푸시 및 `docs/` 패치 번들 배포 준비 완료 (`RockBand.apk`에 기본 URL `https://woongiiit.github.io/rockband` 내장)
- [x] GitHub Pages (`https://woongiiit.github.io/rockband/manifest.json`) 활성화 및 정상 응답 확인 완료 (2026-12-17)
- [ ] 실기기 1회 APK 설치(`Builds/RockBand.apk` v0.2.0) → 테스트 패치(v0.2.1)로 인앱 업데이트 실전 확인
- [ ] 락밴드 키우기 게임 콘텐츠/밸런스 고도화 작업 선정

## Key Paths
- `Web/` — 게임 HTML/JS/CSS(`index.html`, `game.js`, `rules.js`, `music.js`, `patch.js`) 및 에셋(`Web/art`)
- `Android/` — Android WebView 프로젝트 (`kr.riff.onemore`, `BandActivity.java`, `PatchManager.java`)
- `Tools/` — 폰 ADB 업데이트(`update-phone.cjs`), OTA 패치 번들 빌더(`build-patch.cjs`)
- `Tests/` — 경제(`economy.cjs`), 폰 업데이트(`update-phone.cjs`), OTA 패치(`patch.cjs`), 모바일 E2E(`play.cjs`), 레이아웃(`layout.cjs`)
- `Builds/` — 테스트 APK (`RockBand.apk`), 패치 출력 폴더 (`Builds/Patch/`)
- `BuildAndroid.ps1`, `Build-Patch.cmd`, `Update-Phone.cmd` — 빌드·패치·배포 스크립트

## Verification Commands
PowerShell에서 `games/RockBand` 폴더를 기준으로 실행:
```powershell
.\BuildAndroid.ps1
node --test Tests/patch.cjs
node --test Tests/economy.cjs
node --test Tests/update-phone.cjs
node Tests/play.cjs
node Tests/layout.cjs
```

## Known Issues / Notes
- Playwright 런타임은 공용 폴더(`../../shared/tools/node_modules/playwright-core`)를 사용합니다.
- `AndroidManifest.xml`에 `INTERNET` 권한이 추가되었으며 `usesCleartextTraffic="false"`로 HTTPS 주소만 허용합니다.
- 일반 브라우저(`window.BandUpdater` 없음)에서는 네트워크 요청을 전혀 발생시키지 않으므로 오프라인 테스트(`play.cjs`, `layout.cjs`)와 100% 호환됩니다.
