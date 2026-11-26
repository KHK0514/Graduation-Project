# ARK-LINK — 현실과 동기화된 디스토피아 생존게임

종합설계(졸업작품) 프로젝트. 현실의 걸음 수와 날씨가 게임 속 방주의 생존 전력이 되는 수집·생존 게임입니다.

> 걸음 → 전력(Wh) → 방주 유지 → 부족하면 정전·동면 → 다시 걸으면 회복

## 현재 상태 (2026-11)

| 구분 | 상태 |
|---|---|
| 서버 데모 (Node.js + MySQL) | ✅ 실행 확인. 정산 테스트 15개 통과, 아래 시연 시나리오 API 전부 동작 확인 (MySQL 8.0 / MariaDB 10.11) |
| 앱 데모 (React Native) | ⏳ 팀원이 빌드 진행 중 |
| 정식 버전 | 📋 계획 수립 완료, 1단계부터 진행 예정 |

## 문서

- [`CLAUDE.md`](CLAUDE.md) — 정식 버전 개발 규칙 (기술 스택, 게임 수치, 설계 규칙). Claude Code가 자동으로 읽는 파일
- [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) — 데모 → 정식 버전 9단계 구현 계획, 팀 결정 사항, 결정 필요 항목
- 설계보고서: Notion 「삼위일체_설계보고서」 (팀 내부)

## 팀 결정 사항 (설계보고서와 다른 점)

- 서버: Spring Boot → **Node.js + TypeScript + Express**
- DB: **MySQL 8.4 LTS**로 통일
- 로그인: 1차 **구글**, 이후 카카오·네이버
- 날씨: OpenWeatherMap → **기상청 API**, 지역 코드는 기상청 격자(nx, ny)
- 푸시 알림 문구: 세계관 말투

---

아래는 **데모** 실행 안내입니다. 데모는 지도 교수님께 **핵심 루프가 실제로 동작함**을 보여드리기 위해 만들었습니다.

```
ark-demo/
├─ server/                 Node.js + TypeScript + Express + MySQL
│  ├─ sql/schema.sql       테이블 + 데모 데이터 (사용자 1명, 동물 2마리)
│  ├─ src/rules.ts         게임 수치 (설계 보고서 2.4절)
│  ├─ src/settlement.ts    정산 엔진 (순수 함수, DB 없음)
│  ├─ src/settlement.test.ts  정산 규칙 테스트 15개
│  ├─ src/arkService.ts    DB 읽기·쓰기, 트랜잭션
│  ├─ src/routes.ts        API
│  └─ src/index.ts         서버 실행
└─ app/                    React Native (Expo) + TypeScript
   ├─ App.tsx              방주 메인 화면
   ├─ app.json             Health Connect 권한·플러그인 설정
   ├─ assets/              방공호 배경, 탐색자
   └─ src/
      ├─ stepService.ts    Health Connect 걸음 읽기 (+ 가짜 모드)
      ├─ useArk.ts         접속 시 정산 흐름 (UC-01)
      ├─ api.ts            서버 호출
      └─ components/       전력 패널, 동물 카드, 정산 팝업, 시연 패널, 조명 연출
```

## 담당 영역

| 팀원 | 주로 볼 파일 |
|---|---|
| A. 클라이언트 | `app/App.tsx`, `app/src/components/*`, `app/src/useArk.ts` |
| B. 서버 | `server/src/*`, `server/sql/schema.sql` |
| C. 연동·콘텐츠·검증 | `app/src/stepService.ts`, `app/app.json`, `app/assets/*`, 시연 시나리오 |

---

## 1. 서버 실행 (팀원 B)

준비물: Node.js 22 이상, MySQL 8.4

```bash
cd server
npm install
cp .env.example .env        # DB 비밀번호 입력
npm run db:reset            # 개발용: DB를 지우고 마이그레이션 + 데모 데이터 (기존 데이터는 지워짐)
npm test                    # 정산 규칙·API 검증 테스트
npm run dev                 # http://localhost:4000/api/health
```

데이터를 지우지 않고 새 마이그레이션만 적용할 때는 `npm run db:migrate`.

확인:

```bash
curl http://localhost:4000/api/ark
curl -X POST http://localhost:4000/api/debug/add-steps -H "Content-Type: application/json" -d '{"steps":1000}'
curl -X POST http://localhost:4000/api/debug/advance   -H "Content-Type: application/json" -d '{"hours":24}'
```

### API

| 메서드 | 주소 | 설명 |
|---|---|---|
| GET | `/api/ark` | 방주·동물·날씨·도감 상태 |
| POST | `/api/sync` | 접속 시 정산 `{ requestId, steps?, from?, to? }` |
| POST | `/api/ark/power-saving` | 절전 모드 `{ on }` |
| POST | `/api/animals/:id/wake` | 동면 동물 깨우기 (10Wh) |
| GET | `/api/rules` | 게임 수치 |
| POST | `/api/debug/add-steps` | 시연: 걸음 추가 `{ steps }` |
| POST | `/api/debug/advance` | 시연: 시간 경과 `{ hours }` |
| POST | `/api/debug/energy` | 시연: 전력 직접 설정 `{ wh }` |
| POST | `/api/debug/weather` | 시연: 날씨 `{ type: CLEAR·CLOUDY·RAIN·SNOW·HEAT·ALERT }` |
| POST | `/api/debug/reset` | 시연: 처음 상태로 |

`/api/debug/*`는 `.env`에 `ENABLE_DEBUG_API=true`가 있을 때만 켜집니다. 테스터 배포 때는 반드시 `false`로 두세요.

### 구현된 규칙

- 100보 = 1Wh, 최대 200Wh, 유지비 1Wh/시간, 절전 시 절반
- 날씨 배율 (맑음·흐림·비·눈·폭염·경보), 경보는 대피 모드(소모 1.0, 보너스 1.5)
- 시간당 12,000보 초과 무효, 하루 걸음 충전 150Wh 상한 (한국 시간 0시 기준)
- 잔여 30% 이하 LOW_POWER, 0Wh BLACKOUT, 방전 24시간마다 동물 1마리 동면, 72시간이면 동면 동물이 떠남 (도감 기록은 유지)
- 같은 `requestId` 재전송 시 이전 결과 반환, 이미 정산한 걸음 구간은 거부
- 전력은 0.01Wh 단위 정수로 저장

### 설계 보고서와 다른 점 (데모 단순화)

- 로그인 없음: 사용자 1번 고정 (`X-User-Id` 헤더로 바꿀 수 있음)
- 날씨: OpenWeatherMap 대신 `TB_USER.weather_type` 하나로, 시연 패널에서 바꿈
- 부화기·수동 발전·푸시 알림은 아직 없음
- 설계 보고서 구조도에는 Spring Boot로 되어 있으나, 팀 결정(A안)에 따라 Node.js로 구현 → **보고서도 수정 필요**

---

## 2. 앱 실행 (팀원 A, C)

> Health Connect는 네이티브 기능이라 **Expo Go 앱에서는 동작하지 않습니다.** 개발 빌드(dev build)가 필요합니다.

준비물: Node.js, Android Studio (SDK + 에뮬레이터) 또는 USB 디버깅이 켜진 안드로이드 폰

```bash
# 1) 새 Expo 프로젝트 생성
npx create-expo-app@latest ark-app --template blank-typescript
cd ark-app

# 2) 이 폴더(app/)의 App.tsx, app.json, src/, assets/bunker.jpg, assets/explorer.png 를 덮어쓰기
#    .env.example 을 .env 로 복사한 뒤 서버 주소 입력

# 3) 패키지 설치
npx expo install expo-dev-client expo-build-properties
npm install react-native-health-connect

# 4) 네이티브 프로젝트 생성 후 빌드·실행 (폰 연결 또는 에뮬레이터 실행 상태)
npx expo prebuild --clean
npx expo run:android
```

이후에는 `npx expo start --dev-client`로 코드 수정이 바로 반영됩니다.

### 서버 주소

| 실행 환경 | `.env`의 `EXPO_PUBLIC_API_URL` |
|---|---|
| 안드로이드 에뮬레이터 | `http://10.0.2.2:4000` |
| 실제 폰 (노트북과 같은 와이파이) | `http://노트북IP:4000` (예: `http://192.168.0.12:4000`) |
| 서버를 배포한 경우 | 배포 주소 |

노트북 IP 확인: Windows `ipconfig`, Mac `ipconfig getifaddr en0`. 연결이 안 되면 노트북 방화벽에서 4000번 포트를 허용하세요.

### 걸음 모드

- `EXPO_PUBLIC_STEP_MODE=health-connect` : 실제 걸음 (실제 폰)
- `EXPO_PUBLIC_STEP_MODE=mock` : 가짜 걸음 (에뮬레이터 개발, 시연 대비)
- 앱 실행 중에도 시연 패널에서 바꿀 수 있습니다.

### Health Connect 체크리스트 (팀원 C)

- [ ] 폰에 화면 잠금(PIN·패턴·비밀번호)이 설정되어 있어야 Health Connect가 데이터를 저장합니다.
- [ ] 삼성 헬스 등 걸음을 기록하는 앱에서 Health Connect 동기화가 켜져 있는지 확인
- [ ] 앱 첫 실행 때 걸음 읽기 권한 요청이 뜨는지, 거부하면 배너가 뜨는지
- [ ] 앱 화면의 걸음과 삼성 헬스 걸음 비교
- [ ] 안드로이드 14 미만 폰에서 Health Connect 미설치 시 설치 배너가 뜨는지
- [ ] 이전에 `expo-health-connect`를 설치했다면 제거 (같이 있으면 빌드 오류)
- [ ] Play 스토어에 올릴 때는 Play Console에서 건강 데이터 접근 신고가 필요 (승인에 시간이 걸림). 데모용 직접 설치에는 해당 없음

---

## 3. 시연 시나리오 (5분)

시작 전: 시연 패널 → **초기화** (120Wh, 동물 2마리, 맑음)

| 시간 | 할 일 | 말할 내용 |
|---|---|---|
| 0:00 | 앱 실행 | 접속하면 지난 접속 이후를 한 번에 정산합니다 (지연 정산) |
| 0:30 | **걸음 동기화** | 실제 폰의 Health Connect 걸음이 100보 = 1Wh로 충전됩니다 |
| 1:30 | 시연 패널 → **+3일** (120Wh → 48Wh) | 유지비 하루 24Wh, 30% 이하로 떨어지면 조명이 깜빡입니다 |
| 2:00 | **0Wh** → **+1일** | 정전: 부화가 멈추고, 24시간마다 동물이 1마리씩 동면합니다 |
| 2:45 | **+5,000보** | 걸으면 즉시 복구됩니다. 처벌이 아니라 회복 가능한 페널티 |
| 3:15 | 동면 동물 **깨우기** | 10Wh로 깨울 수 있습니다 |
| 3:40 | 날씨 **비 → 경보** | 비 오는 날은 소모 1.3배 대신 걸음 보너스, 경보 때는 야외 활동을 유도하지 않습니다 |
| 4:20 | 다음 단계 설명 | 부화·도감, 실제 날씨 연동, 알림, 테스터 2주 검증 |

**시연 영상을 미리 녹화**해 두세요. 현장에서 와이파이나 서버 문제가 생기면 영상으로 대체합니다.

시연 패널 여는 법: 화면 왼쪽 위 제목을 길게 누르거나, 오른쪽 아래 **DEMO** 버튼.

---

## 4. 다음 단계

1. 부화기 (전력 주입 → 부화 → 도감 등록)
2. 실제 날씨 (OpenWeatherMap, 지역 격자 3시간 캐시)
3. 로그인, 수동 발전, 푸시 알림
4. 동물 그림 적용 (`AnimalCard.tsx`의 원형 자리를 이미지로 교체)
5. 서버 배포 후 테스터 2주 검증

## 5. 확인 결과와 남은 확인 사항

- 서버: **실행 확인 완료.** `npm install` → `db:init` → `npm test`(15개 통과) → `npm run dev` 후 시연 시나리오의 모든 API가 기대대로 동작함 (MySQL 8.0, Windows MariaDB 10.11 모두).
- 서버 알려진 문제: 정산 직후 60초 이내의 짧은 걸음 구간을 **새 requestId**로 다시 보내면 중복 충전됨 (겹침 검사의 60초 여유 때문). 시연에는 영향 없음. 정식 버전 1단계에서 수정 예정.
- 시연 팁: 0:30 걸음 동기화에서 약 1,200보 넘게 들어오면 +3일 후에도 LOW_POWER(30%)까지 안 떨어져 조명 깜빡임이 안 나올 수 있음. 필요하면 +3일 전에 전력을 120Wh로 설정.
- 앱: 문법·타입 구조만 점검. 실제 빌드, Health Connect 권한 화면, 화면 배치는 미확인
- `react-native-health-connect` 함수 이름은 공식 문서 기준으로 작성. 걸음 합계 필드(`COUNT_TOTAL`)는 라이브러리 버전에 따라 다를 수 있으니 처음 연동할 때 결과를 `console.log`로 확인

## 6. Windows에서 서버 실행할 때 자주 겪는 문제

| 증상 | 원인과 해결 |
|---|---|
| `Cannot find package 'dotenv'` | `npm install`을 안 했거나 실패함. `server` 폴더에서 다시 `npm install` |
| `npm warn install-scripts ... esbuild` | 새 npm이 설치 스크립트를 건너뛴다는 안내. 무시해도 됨 |
| 명령이 멈춘 것처럼 보임, 창 제목이 "선택 명령 프롬프트" | 창을 클릭해 선택 모드가 됨. **Esc** |
| `auth_gssapi_client` / `Access denied for user 'root'` | `.env`의 DB 비밀번호가 틀렸거나, 3306에 MySQL이 아닌 **MariaDB**가 떠 있음. `sc query state= all \| findstr /i "mysql maria"`로 확인 |
| MySQL과 MariaDB를 같이 써야 함 | MySQL 8.4를 **3307 포트로 side-by-side 설치**하고 `.env`에 `DB_PORT=3307`, `DB_HOST=127.0.0.1` |
| MySQL Workbench가 MariaDB 접속 중 오류로 꺼짐 | Workbench는 MariaDB와 호환이 좋지 않음. MariaDB는 HeidiSQL 사용 |
| `EADDRINUSE :::4000` | 서버가 이미 켜져 있음. 기존 창에서 Ctrl+C |

명령은 한 줄씩 입력하고, 프롬프트(`C:\...\server>`)가 다시 나온 뒤 다음 줄을 입력하세요. `npm run db:reset`은 데이터를 지우므로 처음 한 번(또는 초기화할 때)만 실행합니다.
