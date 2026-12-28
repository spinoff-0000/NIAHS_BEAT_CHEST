# 니아의 비트주머니 (`NiaH's Beat Chest`)

《이터널 리턴(Eternal Return)》의 캐릭터 **'니아(NiaH)'**를 테마로 제작된 **비영리·비공식 2차 창작 웹 리듬게임**입니다.  
**Beat(비트) + Chest(상자 · 담는 것)** 컨셉의 네온 아케이드 UI와 `.osu` 채보 파서, 공식 유튜브 임베드 플레이어를 결합해 별도의 설치 없이 브라우저에서 바로 플레이할 수 있습니다.

---

## ⚠️ 2차 창작 및 저작권 안내

- 본 프로젝트는 개인 팬이 제작한 **비영리·비공식 2차 창작 팬게임**이며, **주식회사 님블뉴런(Nimble Neuron)**의 공식 제작·지원 서비스가 아닙니다.
- 광고, 후원, 유료 판매 등 **일체의 상업적 이용을 금지**합니다.
- 게임 내 수록된 외부 음원은 음원 파일을 직접 배포하지 않고 **YouTube 공식 임베드 플레이어(IFrame API)**를 통해 재생되며, 영상의 저작권·조회수·광고 수익은 전액 원저작자 및 채널 게시자에게 귀속됩니다.
- 원저작권자 또는 영상 게시자의 요청이나 정책 변경이 있을 경우, 수록된 곡은 사전 안내 없이 즉시 사용 중단(제거)될 수 있습니다.

---

## ✨ 주요 기능

- **가변 키 모드 & 키 커스터마이징**: `4키` / `5키` / `6키` / `8키` 지원 및 레인별 키 바인딩 설정
- **4단계 난이도 티어**: `골드` / `다이아` / `미스릴` / `이터니티`
- **`.osu` 채보 지원**: `.osu` 포맷 파싱(일반 노트 · 롱노트) 및 난이도/키 모드 적응
- **YouTube 공식 임베드 + 내장 신스 트랙**: 유튜브 MV 연동 재생 및 네트워크 없이 테스트 가능한 WebAudio 내장 신스 데모 제공
- **게임플레이 편의 기능**: 배속 조절(`1.0x ~ 9.0x`), 판정 오프셋(ms) 보정, 효과음 볼륨 조절, 키보드 전용 내비게이션(곡 선택 · 일시정지 · 결과 화면)
- **타이틀 BGM & 스마트 덕킹**: 타이틀 진입 시 랜덤 BGM 무한 루프 재생, 곡 선택 화면 볼륨 감소 및 유튜브 미리보기 재생 시 자동 음소거(`0`) 전환

---

## 🛠️ 기술 스택

- **Frontend**: React 19, TypeScript, Vite 6
- **UI & Icons**: Custom Neon Glassmorphism CSS, Lucide React
- **Audio & Engine**: HTML5 Canvas (`RhythmCanvas`), Web Audio API (`synthMusic`, `synthSfx`), YouTube IFrame Player API

---

## 🚀 실행 및 빌드

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev

# 타입 체크
npm run typecheck

# 프로덕션 빌드
npm run build

# 빌드 결과 미리보기
npm run preview
```

---

## 📁 프로젝트 구조

```text
├── docs/
│   └── PROJECT_PLAN.md         # 기획, 2차 창작 규정 및 아키텍처 문서
├── public/
│   ├── charts/                 # .osu 채보 데이터
│   ├── images/emoticons/       # 니아 테마 이모티콘 리소스
│   ├── sounds/                 # 타이틀 BGM 오디오 파일
│   ├── favicon.svg             # 파비콘 (NBC 심볼)
│   └── og-intro.png            # OG 공유 이미지
├── src/
│   ├── components/
│   │   ├── RhythmCanvas.tsx    # 리듬게임 노트 렌더러 및 판정 엔진
│   │   └── YouTubeStage.tsx    # 유튜브 공식 임베드 플레이어 래퍼
│   ├── data/
│   │   └── demoSongs.ts        # 수록곡 메타데이터 및 데모 차트
│   ├── styles/
│   │   └── niah-theme.css      # 네온 아케이드 / 글래스모피즘 스타일
│   ├── types/
│   │   └── rhythm.ts           # 게임 설정, 차트, 결과 타입 정의
│   ├── utils/
│   │   ├── osuParser.ts        # .osu 채보 파서 및 키/티어 변환
│   │   ├── synthMusic.ts       # WebAudio 내장 신스 트랙 생성기
│   │   ├── synthSfx.ts         # UI 및 키 입력 효과음
│   │   ├── titleBgm.ts         # 타이틀 BGM 재생 및 볼륨 덕킹 컨트롤러
│   │   └── youtube.ts          # 유튜브 URL/ID 파싱 유틸
│   ├── App.tsx                 # 메인 화면 흐름 및 상태 관리
│   └── main.tsx                # 엔트리 포인트
├── index.html
├── package.json
└── vite.config.ts
```
