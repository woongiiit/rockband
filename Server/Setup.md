# 카카오 로그인과 밴드 랭킹 연결

v0.6.0에는 로그인과 랭킹 코드가 들어 있다. 두 서비스 설정이 비어 있을 때는 기기 닉네임, 내 기록, 예시 비교만 열린다. 이미 계정 연동용 APK를 설치했다면 서버 설정을 마친 뒤 웹 패치만 받으면 된다.

## 1. Supabase 프로젝트 만들기

1. [Supabase 대시보드](https://supabase.com/dashboard)에서 게임 전용 프로젝트를 생성한다. 데이터베이스 비밀번호는 따로 보관한다.
2. **SQL Editor → New query**에서 [ranking.sql](ranking.sql) 전체를 붙여 넣고 한 번 실행한다. 전용 스키마와 랭킹 등록·조회·삭제 함수가 생성된다.
3. **Authentication → URL Configuration → Redirect URLs**에 아래 주소를 한 줄 그대로 등록한다. 앱으로 돌아오는 주소다.

   `kr.riff.onemore://login/callback`

4. **Authentication → Sign In / Providers → Kakao**에서 **Callback URL**을 복사한다. 보통 아래 형식이며 이 주소는 다음 단계에서 카카오에 입력한다.

   `https://<프로젝트 ID>.supabase.co/auth/v1/callback`

## 2. 카카오 개발자 앱 만들기

1. [카카오디벨로퍼스](https://developers.kakao.com/console/app)에서 로그인하고 앱을 만든다. 앱 이름과 사업자·개인 정보는 실제 운영 주체에 맞게 입력한다.
2. **앱 설정 → 앱 → 플랫폼 키 → REST API 키**에서 카카오 로그인 리다이렉트 URI에 위에서 복사한 **HTTPS Callback URL**을 추가한다.
3. 같은 화면에서 **카카오 로그인 클라이언트 시크릿**을 확인하고 활성화한다. 미발급 상태라면 생성한다. REST API 키와 시크릿은 다음 단계의 Supabase 인증 설정에만 직접 입력한다. 채팅이나 GitHub, APK에 복사하지 않는다.
4. **제품 설정 → 카카오 로그인 → 일반**에서 카카오 로그인을 활성화한다. **동의항목**은 [Supabase 카카오 설정 안내](https://supabase.com/docs/guides/auth/social-sign-in/auth-kakao)에 따라 프로필 닉네임과 프로필 사진을 설정한다. 이 게임은 이메일과 친구 목록을 쓰지 않는다. 로그인 과정에서 Supabase Auth가 받는 카카오 프로필과 다른 플레이어에게 공개하는 게임 닉네임은 별개다.

## 3. Supabase에서 카카오 연결

1. **Authentication → Sign In / Providers → Kakao**를 활성화한다.
2. Client ID에 **REST API 키**, Client Secret에 **카카오 로그인 클라이언트 시크릿**을 넣는다.
3. 이메일 수집이 필요 없으므로 **Allow users without an email**을 활성화하고 저장한다.
4. 프로젝트 **Connect** 또는 **Project Settings → API Keys**에서 프로젝트 URL과 `sb_publishable_`로 시작하는 **Publishable key**를 확인한다. [공개 키와 서버 전용 키의 차이](https://supabase.com/docs/guides/api/api-keys)를 확인한다.

## 4. 게임에 연결

두 공개값만 전달하면 다음 패치 작업에서 연결할 수 있다. 직접 설정한다면 [Web/account.json](../Web/account.json)의 두 빈 문자열만 채운다. URL 끝에는 슬래시를 넣지 않는다.

```json
{
  "url": "https://<프로젝트 ID>.supabase.co",
  "publishableKey": "sb_publishable_<공개 키>"
}
```

`sb_secret_` 키, service_role 키, JWT 서명 키, DB 비밀번호, 카카오 시크릿은 절대로 넣지 않는다. 설정 파일은 GitHub Pages에 공개된다. 빌드 도구가 형식과 필드 이름을 검사한다.

기존 배포 버전보다 높은 버전으로 패치를 생성하고 테스트한 뒤 같은 Pages 주소에 배포한다. 웹 패치 최소 버전 코드는 3을 유지한다. 온라인 기능은 네이티브 버전 코드 4 이상이 필요하다. 기존 앱을 삭제하면 진행도가 지워지므로 같은 서명의 [APK](../Builds/RockBand.apk)를 **업데이트 설치**한다.

## 5. 실제 연결 확인

1. 새 APK에서 **랭킹 → 닉네임 설정**을 누른다. 닉네임은 한글·영문·숫자 2~10자로 저장한다.
2. **카카오 로그인**을 눌러 브라우저에서 인증한 뒤 게임으로 돌아온다. 브라우저에 앱 열기 확인이 뜨면 허용한다. [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)와 [모바일 복귀 주소](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)를 사용한다.
3. **랭킹 등록 → 공개하기**를 누른다. 다른 계정에서도 별도 닉네임으로 등록해 팬·실력·합주 순위와 밴드 비교를 확인한다. 게임 기록은 **기록 갱신**을 누른 시점에 반영된다.
4. **공개 기록 삭제**는 랭킹 행과 공개 닉네임을 삭제한다. 로그아웃은 현재 기기의 인증 세션을 지운다. 게임 초기화와 로그인, 카카오 서비스 연결 해제, 계정 삭제는 각각 별개다. 앱에는 카카오 계정으로 세이브를 복원하는 기능이 없다.

### 문제가 있을 때

- ‘새 APK 필요’가 뜨면 버전 코드 4 APK가 설치되어 있는지 확인한다. ‘온라인 랭킹 준비 중’만 뜨면 패치에 포함된 공개값 두 개를 확인한다.
- 카카오 인증 중 오류가 나면 카카오에 등록한 HTTPS 주소, 클라이언트 시크릿 활성화, 이메일 미수집 허용 설정을 확인한다.
- 인증 뒤 게임으로 돌아오지 않으면 Supabase에 입력한 앱 복귀 주소와 브라우저의 외부 앱 열기 설정을 확인한다. 인증을 시작한 기기에서 완료한다.
- 로그인 후 순위 조회만 실패하면 SQL 실행 성공 여부와 프로젝트 Data API의 public 스키마 노출 설정을 확인한다. 랭킹 테이블은 private 스키마에 두고 RPC만 사용한다.
- 공개 테스트용이다. 서버에서 입력 범위와 성장 조건은 검증하지만 변조된 로컬 기록을 완전히 판별할 수 없다. 상금이나 순위 보상을 도입하기 전에는 주요 플레이 기록을 서버에서 검증하도록 변경한다.
