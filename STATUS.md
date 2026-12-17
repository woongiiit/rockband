# RockBand · 락밴드 키우기 Status

- **Path:** `games/RockBand/`
- **Version:** v0.3.0 (B급 1인 인디 손그림 전면 리뉴얼 + 짠내 스토리라인 + 6단계 UI 진화 + 장비 실물 배치)
- **Summary:** 월세 35만 원 텅 빈 원룸에서 중고 기타 한 대로 시작해 월드 락 페스티벌 헤드라이너까지 성장하는 유쾌한 1인 인디 감성 Android/Web 게임.

## Current Goal / Active Focus
- 사용자가 **시안 A ("힘을 뺀 1인개발 짠내 일상툰/낙서풍")** 콘셉을 최종 선택함 (`Design/ConceptA-Ref.jpg`, `Design/ConceptA-StyleGuide.md` 저장 완료).
- 다음 즉시 작업: 시안 A 화풍으로 `Web/art/` 22종 리소스 재생성 → 전체 테스트 검증 → `v0.4.0` OTA 패치 배포.

## Backlog / Next Tasks
- [x] 외부 HTTPS 차분 OTA 패치 엔진 및 GitHub Pages (`https://woongiiit.github.io/rockband`) 배포·실기기 검증 완료
- [x] 기본 OTA 패치 주소 APK 영구 임베드 완료
- [x] 모바일 상단 헤더 잘림·오버플로우 수정 및 360px 회귀 테스트 추가 (`v0.3.1` OTA 배포 완료)
- [x] 짠내/개그 스토리라인 & 밴드 성장 일기, 6단계 UI 진화(`data-tier="0..5"`), 방 안 장비 실물 배치(`#props`) 구현
- [x] 신규 콘셉 아트 시안 3종 제시 및 **시안 A** 최종 확정 (`Design/ConceptA-Ref.jpg`, `Design/ConceptA-StyleGuide.md`)
- [ ] **시안 A ("힘 뺀 짠내 일상툰/낙서풍")** 기준으로 `Web/art/` 22종 재생성·교체 및 `v0.4.0` OTA 패치 배포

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
