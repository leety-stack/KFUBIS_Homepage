# 한방유비스 대표홈페이지 개편 — 방향 시안

B2B·B2G(대기업·공공기관) 대응을 위한 한방유비스 대표홈페이지 개편 시안입니다.
반응형(PC·태블릿·모바일), 국문/영문, 공통 관리자(CMS)를 포함합니다.

## 보는 방법

`시안/index.html`을 브라우저로 열면 시안 4종과 관리자 화면을 기기 목업으로 비교해 볼 수 있습니다.

| 파일 | 내용 |
|---|---|
| `시안/A_기업정통형.html` | 전체 화면 사진 + 큰 영문 타이포, 사업분야 바로가기 |
| `시안/B_프로젝트형.html` | 흰 바탕, 실적 목록 중심 (줄을 누르면 사례 펼침) |
| `시안/C_프로젝트하이라이트형.html` | 대표 프로젝트 사진 + 정보 패널, 실적증명·회사소개서 바로가기 줄, 지표·면허·발주처·공지 게시판 |
| `시안/D_라이프사이클형.html` | 기획→설계→감리→성능시험→운영 5단계, 발주처 유형별 하는 일, 대표 사례, 본부별 문의 |
| `시안/관리자.html` | 공통 관리자 23개 화면 (대시보드, 메인 구성, 배너, 메뉴, 페이지 편집, 팝업, 게시판 6종, 접수함 3종, 설정 5종, 관리자 3종) — 페이지 편집·검색 노출·접속 통계·변경 이력은 "옵션" 표시, 숨기려면 `admin-views.js`의 HIDDEN에 넣기 |
| 첫 화면 계열사 선택 | 시안 A~D 공통 `시안/gate.js` — 들어오면 한방·한방유비스·케이유비스·AI 계열사 중 선택, 한방유비스는 바로 메인. 하단 Family Site도 함께. `?gate=1` 다시 보기, `?gate=0` 끄기 |

각 시안 주소 끝에 `?lang=en`을 붙이면 영문으로 열립니다.

## 서버에 올려 주소로 보기 (Docker + nginx)

서버에서는 배포용 `docker-compose.prod.yml`을 씁니다(`docker-compose.yml`은 개발용 원본이라 그대로 둠).

| 서비스 | 내용 | NPM에서 넘길 곳 |
|---|---|---|
| `kfubis-design` (nginx) | 시안: `시안` 폴더를 그대로 연결 | `kfubis-design` : `80` |
| 〃 | 관리자 화면: `admin/`을 빌드해 이미지에 넣음 | `kfubis-design` : `8081` (관리자용 주소 따로) |
| `pocketbase` | 관리자 CMS 서버. 두 주소 모두 `/api/`를 여기로 넘김 | 직접 열지 않음 |

```
~/Deploy/KFUBIS_Homepage/
├─ docker-compose.yml                     ← 개발용 원본 (git pull 로 갱신)
├─ docker-compose.prod.yml                ← 서버 배포용
├─ kfubis-design.conf                     ← nginx 설정 (시안 80, 관리자 8081)
├─ kfubis-design.Dockerfile(.dockerignore) ← 관리자 화면 빌드 + nginx 이미지
├─ .env                                   ← 서버에만 (PocketBase 계정, COMPOSE_FILE)
├─ 시안/  admin/  server/  제안서/
```

1. 서버 `.env`에 `COMPOSE_FILE=docker-compose.prod.yml`과 PocketBase 계정(`.env.example` 참고)을 적음 — 그러면 `-f` 없이 `docker compose ...`가 항상 배포용을 씀
2. 저장소 폴더에서 `docker compose -f docker-compose.prod.yml up -d --build` (PocketBase + 시안 + 관리자 화면)
3. Nginx Proxy Manager(NPM)에 Proxy Host 두 개: 시안 주소 → `kfubis-design:80`, 관리자 주소 → `kfubis-design:8081`

- 바깥에 연 포트는 없습니다. nginx는 NPM과 외부 네트워크 `web-network`(먼저 만들어져 있어야 함)로, PocketBase와는 내부 네트워크 `app-network`로 연결됩니다.
- PocketBase가 꺼져 있어도 nginx는 뜨고 `/api/`만 502가 됩니다.
- 반영: 시안은 `git pull`만 하면 새로고침으로 반영. `admin/`이 바뀌면 `docker compose -f docker-compose.prod.yml up -d --build kfubis-design`, `server/`가 바뀌면 `docker compose -f docker-compose.prod.yml up -d --build pocketbase`, `.conf`만 바뀌면 `docker compose -f docker-compose.prod.yml restart kfubis-design`
- 관리자 화면은 주소 맨 앞(`/`)에서 열려야 해서(로고 `/logo_a.png` 등) 시안과 포트를 나눴습니다.
- 시안 짧은 주소 `/a` `/b` `/c` `/d` `/admin`(`/admin`은 시안의 관리자 화면 그림). `/a?lang=en`처럼 뒤에 붙이는 것도 그대로 동작
- PocketBase 관리 화면(`/_/`, 메일 SMTP 설정 등)은 nginx로 열지 않음 — 필요하면 NPM에서 `kfubis-cms-pocketbase:8090`으로 따로 넘기고 Access List로 막아 둘 것
- 개발용 `docker-compose.yml`(PocketBase 설정 등)이 바뀌면 `docker-compose.prod.yml`에도 같이 반영해야 합니다.
- 검색엔진 노출 막기(noindex)가 기본으로 켜져 있고, 시안 비밀번호 보호는 `.conf`·compose의 주석을 풀면 켜집니다.

## 공통 원칙

- B2B 요소: 3초 가치 제안, 숫자·발주처 신뢰 지표, 사례(과제·수행·결과), 발주처 유형별 안내, 필수 3칸 간편 문의
- 관리자: 오픈 후 글·사진·메뉴·팝업·계정을 담당자가 직접 고쳐 개발자 작업이 필요 없게 설계
- 애니메이션: `시안/motion.js` 공통 사용, 사용자의 "동작 줄이기" 설정을 따름

## 참고

- 사진·로고는 현재 홈페이지(kfubis.co.kr) 자산이며 사진과 실적 이름의 짝은 확인 전입니다.
- 게시판 글·날짜, 관리자 화면의 숫자는 화면 구성을 보여 주기 위한 예시입니다.

## 개발 (관리자) — 1~5단계 완료

| 폴더 | 내용 |
|---|---|
| `server/` | PocketBase 0.39.4 — `pb_migrations/`(데이터 구조·권한 규칙·초기 데이터), `pb_hooks/`, Dockerfile |
| `admin/` | 관리자 화면 — React + Vite + TypeScript, 개발 포트 5183 |

**로컬 실행**
```bash
# 1) PocketBase (8095) — 윈도우 실행 파일은 server/bin/ 에 직접 받기 (저장소에 안 올림)
cd server && ./bin/pocketbase.exe serve --http=127.0.0.1:8095 --dir pb_data --migrationsDir pb_migrations --hooksDir pb_hooks
# 2) 관리자 화면 (5183, /api 는 8095로 넘김)
cd admin && npm install && npm run dev
```
- 개발용 첫 계정: `admin@kfubis.local` / `kfubis-dev-1234` (운영은 `.env`의 `CMS_ADMIN_EMAIL`·`CMS_ADMIN_PASSWORD`로 처음 한 번 생성 — 반드시 바꿀 것)
- 권한은 서버에서도 확인: 역할(`roles.perms`)의 메뉴별 단계 0 없음 · 1 보기 · 2 수정(임시저장까지) · 3 게시. 최고 관리자는 전부.
- 점검: `py -3.10 server/tests/perm_test.py`(서버 96개), `admin/tests/ui_test.py`(1단계 13개), `ui_test2.py`(2단계 24개), `ui_test3.py`(3단계 26개), `ui_test4.py`(4단계 25개), `ui_test5.py`(5단계 22개). 메일까지 확인하려면 시험용 SMTP 수신기를 띄우고 `MAILBOX=수신 파일` 지정

**동작하는 것**
- 1단계: 로그인, 대시보드, 게시판 6종(실적·소식·R&D·인증·자료실·채용 — 목록·필터·검색·노출 스위치·편집 팝업·국문/영문·사진·첨부·달력·예약 게시)
- 2단계: 메뉴 관리(2단 구조·끌어서 순서·노출·연결할 곳), 메인 배너(PC·모바일 사진·국/영문·기간·순서·미리보기), 팝업(기간·위치 9칸·크기·기기·페이지·닫기 옵션·미리보기), 메인 화면 구성(첫 화면 계열사 선택 회사 목록, 영역 순서·노출·설정)
- 3단계: 문의 관리·실적증명 요청·입사 지원 접수함(상태·본부 배정·내부 메모·답장 메일·처리 기록·엑셀 내려받기, 실적증명서 PDF 첨부 발송), 회사 정보(하단 문구·로고·Family Site·본부 알림 메일)
- 4단계: 관리자 계정(최고 관리자가 임시 비밀번호로 계정 만들기·비밀번호 초기화 → 본인이 첫 로그인 때 변경, 역할·부서·사용 중지·잠금 풀기·모든 기기 로그아웃, 머리 줄 [비밀번호 변경]), 역할·권한(역할 추가·삭제, 메뉴별 없음/보기/수정/게시 단계, 문의 볼 범위), 로그인 기록(성공·실패·잠김, IP·기기, 로그인 규칙: 연속 실패 잠금·잠금 시간·자동 로그아웃). 메일 인증·2단계 인증은 쓰지 않음
- 5단계: 페이지 편집(블록 쌓기·국/영문·PC/모바일 미리보기·사진 보관함·임시저장/게시, 메뉴 관리에서 페이지 연결), 다국어 문구(고정 글자 국/영문, 영문 미입력 걸러 보기), 검색 노출(페이지별 제목·설명·검색 결과 미리보기, 대표 이미지·네이버/구글 확인 코드, sitemap.xml·robots.txt 자동), 접속 통계(방문자·페이지뷰·문의 전환·영문 방문, 일별 그래프, 들어온 곳·홍보 링크·많이 본 페이지·문의 기관 유형, CSV), 변경 이력·되돌리기(누가·언제·무엇을, 전·후 비교, 되돌리기)
- 옵션 4종(페이지 편집·검색 노출·접속 통계·변경 이력)은 노란 "옵션" 표시. 숨기려면 `admin/src/menu.ts` 의 `HIDDEN`에 키를 넣는다. 초기 배너·팝업·페이지 사진은 `server/pb_seed/`

**접수함 동작 (server/pb_hooks)**
- 홈페이지 양식은 비로그인으로 접수만 가능(상태·담당·메모는 못 넣음, 개인정보 동의 필수). 첨부 파일은 보호 — 권한 있는 관리자만 받음
- 문의 분야 → 담당 본부 자동 배정, 본부 알림 메일(회사 정보의 본부 메일). "본부 담당" 역할은 자기 본부 문의만 봄
- 답장: `POST /api/cms/reply` (권한·본부 확인 후 발송, 처리 기록 남김). 메일은 PocketBase 설정(/_/ › Settings › Mail)의 SMTP로 나감 — **운영 전 회사 메일 SMTP 등록 필요**
- 계정(accounts.pb.js): 연속 실패 시 잠금, 로그인 기록, 최고 관리자가 만들거나 바꾼 비밀번호는 임시(`pw_temp`) — 본인이 바꾸면 해제, `/api/cms/users/unlock·logout-all`, `/api/cms/login-rules`. 쓰는 계정이 있는 역할·최고 관리자 역할은 삭제 막음
- 변경 이력(history.pb.js): 게시판·사이트 구성·회사 정보·페이지·문구·검색 설정·역할·계정을 관리자 화면에서 바꾸면 `change_log`에 전·후 값을 남김(비밀번호 제외). `POST /api/cms/history/revert` — 수정은 이전 값으로, 추가는 지움, 삭제는 다시 만듦(사진·첨부 파일은 복구 안 됨). 그 뒤 같은 칸이 또 바뀌었으면 409로 확인 요청. 3년 보관
- 홈페이지(사용자단)가 쓸 공개 API(site.pb.js): `GET /api/site/page?slug=` 게시본 블록, `POST /api/site/hit {path, ref, utm, sid, lang}` 페이지 열 때 한 번(이름·IP 저장 안 함, 로봇 제외, 400일 보관), `GET /api/collections/i18n/records` 고정 문구, `GET /api/collections/seo_pages|seo_site/records` 검색 설정, `/sitemap.xml`·`/robots.txt`. 통계는 `GET /api/cms/stats?days=`(관리자)
- 매일 09:00: 개인정보 기한(접수 후 180일) 지난 입사 지원서 삭제, 1영업일 넘은 신규 문의를 관리자 메일로 알림
## 홈페이지 (사용자 화면) — 시안 A 기업정통형 확정 (12/16)

PocketBase가 요청마다 관리자 DB를 읽어 화면을 만든다(별도 빌드 없음). 관리자에서 고치면 새로고침만으로 반영.

| 파일 | 내용 |
|---|---|
| `server/pb_hooks/web.pb.js` | 주소: `/assets/…`(server/web), `/download/{id}`(자료실, 받은 횟수 +1), `/{경로}`·`/en/{경로}` |
| `server/pb_hooks/web_core.js` | 공통: 언어·메뉴·문구·머리글·바닥글·모바일 메뉴·팝업·검색 노출 태그 |
| `server/pb_hooks/web_views.js` | 메인, 하위 페이지(페이지 편집 블록), 게시판 목록·상세, 기능 화면(오시는 길·사업 문의·실적증명 요청·입사 지원·홍보영상), 개인정보처리방침·이용약관·이메일무단수집거부·사이트맵, 404 |
| `server/pb_hooks/web_i18n.js` | 고정 문구 기본값 — 관리자 "다국어 문구"에 없는 키는 서버 시작 때 넣음 |
| `server/web/` | `site.css`·`site.js`(배너 자동 넘김·정지, 양식 접수, 팝업, 접속 통계)·`gate.js`(계열사 선택)·기본 사진 |

- 메뉴 = 주소: 관리자 "메뉴 관리"의 메뉴 주소가 그대로 홈페이지 주소. 연결 방식 페이지(페이지 편집) · 게시판(분류 골라 일부만) · 기능 화면 · 외부 링크 · 하위 메뉴만
- 메인 순서·내용: "메인 화면 구성" (배너는 "메인 배너", 새소식 카드는 소식 관리의 대표 사진·제목)
- 영문: `/en/…`. 영문 이름·제목이 빈 메뉴·글은 영문 사이트에서 숨김
- 점검: 모든 주소 응답·axe(WCAG 2.1 AA) 0건·양식 접수 확인 (12/16)
- CI: 회사소개 › CI (기능 화면 "ci") — 로고 파일·심볼·색상(HEX·RGB·CSS 변수)·글꼴·사용 기준. 로고 설명 글은 "페이지 편집" › company/ci
- 속도: 문구·메뉴·회사 정보·검색 노출 기본값은 서버가 기억해 둠. 관리자에서 고치면 바로 새로 읽음(최대 1분 안에는 어떤 경우든 새로 읽음)
- 검색 노출 "head 추가 코드": `<meta>`·`<link>`, 분석 도구 주소(구글 태그·애널리틱스, 네이버·카카오 분석, Cloudflare)의 스크립트, 태그 없는 인라인 스크립트만 들어감. 그 밖의 태그는 화면에 나가지 않음
- 시험: `server/tests/site_test.py` (관리자 API로 바꾼 것이 홈페이지에 나오는지 210개), `tools/a11y/site_audit.py` (모든 화면 PC·휴대폰 axe·깨진 링크·가로 넘침)

### 옛 홈페이지 내용 옮기기 (`server/import/`, 저장소에 안 올림)
- `extract.py` → `data.json`(옛 사이트 kfubis.co.kr 에서 뽑은 실적·R&D·소식·임원진·연혁·인증·페이지 글), `load.py` → 관리자 API로 넣기(사진은 옛 사이트에서 받아 올림, 사진 설명 포함)
- 운영 서버에 넣을 때: `CMS_ADMIN_EMAIL=… CMS_ADMIN_PASSWORD=… py -3.10 server/import/load.py --pb https://운영주소` — 여러 번 실행해도 같은 글은 새로 만들지 않음. 페이지 편집 내용은 관리자가 손대지 않은 페이지만 바꿈(`--only 주소,주소` / `--force-pages`)
- 방재사업본부(k-UBIS로 이전) 내용은 옮기지 않음. 영문은 옛 사이트에 읽을 만한 영문이 있던 것 + 실적·R&D·소식 제목은 새로 번역

**운영 배포:** `docker compose -f docker-compose.prod.yml up -d --build` (nginx 설정 `kfubis-design.conf` 는 `nginx -t` 통과 확인, 12/16). 운영 전 할 일: 서버 `.env`(관리자 계정), PocketBase `/_/` › Settings › Mail 에 회사 SMTP 등록(답장·본부 알림 메일), 검색 노출 › 사이트 주소 입력, 옛 사이트 내용 옮기기(위 `load.py`).

## 웹 접근성 (KWCAG 2.2 인증 대비)

- 인증 심사는 옵션(비용 별도), 구축 완료 후 진행. 개발은 처음부터 기준에 맞춤 — 항목별 정리: `docs/웹접근성_인증_대응.md`
- 시안 공통: `시안/a11y.css`·`a11y.js` (본문 바로가기·초점 표시·언어/메뉴 상태·새 창 알림), 첫 화면 계열사 선택은 대화상자 규칙
- 관리자: 사진마다 사진 설명(대체 텍스트) 칸, 설명 없으면 게시·노출 안 됨 (`server/pb_hooks/a11y.pb.js`)
- 자동 검사: `tools/a11y` 에서 `npm install` 후 `py -3.10 audit.py`(axe-core), 키보드 점검 `py -3.10 keys.py`
