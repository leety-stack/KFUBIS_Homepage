"""서버 권한 규칙 점검 — 개발 서버(127.0.0.1:8095)에 실제로 요청해 본다.
사용: py -3.10 server/tests/perm_test.py   (개발용 초기 계정 기준)
"""
import json, os, sys, pathlib, urllib.request, urllib.error, datetime

B = os.environ.get("PB", "http://127.0.0.1:8095")
ADMIN = (os.environ.get("CMS_ADMIN_EMAIL", "admin@kfubis.local"), os.environ.get("CMS_ADMIN_PASSWORD", "kfubis-dev-1234"))
ok = fail = 0

def req(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(B + path, data=data, method=method, headers={"Content-Type": "application/json", **({"Authorization": token} if token else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read() or b"{}")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")

def login(email, pw):
    s, d = req("POST", "/api/collections/users/auth-with-password", {"identity": email, "password": pw})
    return d.get("token") if s == 200 else None

def check(name, cond):
    global ok, fail
    cond = bool(cond)
    print(("  OK  " if cond else "  !!  ") + name); ok += cond; fail += (not cond)

top = login(*ADMIN); check("최고 관리자 로그인", bool(top))
_st0 = req("GET", "/api/collections/site_settings/records", token=top)[1]["items"][0]; _spam0 = _st0.get("spam") or {"deny_words": "", "deny_ips": "", "per_hour": 5}
req("PATCH", f"/api/collections/site_settings/records/{_st0['id']}", {"spam": {**_spam0, "per_hour": 0}}, token=top)  # 시험 중에는 접수 한도 끔
roles = {r["name"]: r["id"] for r in req("GET", "/api/collections/roles/records?perPage=50", token=top)[1]["items"]}

# 테스트 계정 만들기 (있으면 지우고)
def mkuser(email, role):
    s, d = req("GET", "/api/collections/users/records?perPage=500", token=top)  # 메일로 걸러 찾기는 막혀 있어 목록에서 찾음
    for u in d.get("items", []):
        if u.get("email") == email: req("DELETE", f"/api/collections/users/records/{u['id']}", token=top)
    s, d = req("POST", "/api/collections/users/records", {"email": email, "password": "test-12345", "passwordConfirm": "test-12345", "name": role, "role": roles[role], "status": "사용", "verified": True}, token=top)
    return d.get("id")
import urllib.parse
bonbu_id = mkuser("bonbu@test.local", "본부 담당")
hr_id = mkuser("hr@test.local", "채용 담당")
bonbu = login("bonbu@test.local", "test-12345"); hr = login("hr@test.local", "test-12345")
check("본부 담당·채용 담당 로그인", bool(bonbu and hr))

# 밖에서 가입 막힘
s, _ = req("POST", "/api/collections/users/records", {"email": "x@x.x", "password": "12345678", "passwordConfirm": "12345678"})
check(f"비로그인 가입 차단 ({s})", s in (400, 403))

# 공개 읽기: 게시만
s, d = req("GET", "/api/collections/works/records?perPage=50"); check(f"비로그인 실적 목록 = 게시 {d.get('totalItems')}건", s == 200 and all(i["status"] == "게시" for i in d["items"]))

# 본부 담당(실적 수정=2): 임시저장 가능, 게시·삭제 불가
s, d = req("POST", "/api/collections/works/records", {"name_ko": "권한 테스트", "status": "임시저장"}, token=bonbu); check(f"본부 담당 실적 임시저장 ({s})", s == 200); wid = d.get("id")
s, _ = req("POST", "/api/collections/works/records", {"name_ko": "권한 테스트2", "status": "게시"}, token=bonbu); check(f"본부 담당 실적 게시 차단 ({s})", s in (400, 403))
s, _ = req("GET", f"/api/collections/works/records/{wid}"); check(f"비로그인은 임시저장 글 못 봄 ({s})", s == 404)
s, _ = req("DELETE", f"/api/collections/works/records/{wid}", token=bonbu); check(f"본부 담당 실적 삭제 차단 ({s})", s in (400, 403, 404))
s, _ = req("POST", "/api/collections/news/records", {"cat": "새소식", "title_ko": "x", "status": "임시저장"}, token=bonbu); check(f"본부 담당 소식 쓰기 차단 ({s})", s in (400, 403))

# 자기 역할 올리기 차단
s, _ = req("PATCH", f"/api/collections/users/records/{bonbu_id}", {"role": roles["최고 관리자"]}, token=bonbu); check(f"자기 역할 바꾸기 차단 ({s})", s in (400, 403, 404))
s, _ = req("PATCH", f"/api/collections/users/records/{bonbu_id}", {"name": "본부 담당(이름 변경)"}, token=bonbu); check(f"자기 이름 바꾸기는 가능 ({s})", s == 200)
s, _ = req("PATCH", f"/api/collections/roles/records/{roles['본부 담당']}", {"perms": {"works": 3}}, token=bonbu); check(f"역할 권한 고치기 차단 ({s})", s in (400, 403, 404))

# 채용 담당(채용 게시=3): 게시 가능, 실적은 못 씀
s, d = req("POST", "/api/collections/jobs/records", {"title": "권한 테스트 공고", "status": "게시"}, token=hr); check(f"채용 담당 공고 게시 ({s})", s == 200); jid = d.get("id")
s, _ = req("POST", "/api/collections/works/records", {"name_ko": "x", "status": "임시저장"}, token=hr); check(f"채용 담당 실적 쓰기 차단 ({s})", s in (400, 403))

# 소식 예약 게시: 미래 날짜는 비로그인에게 안 보임
fut = (datetime.date.today() + datetime.timedelta(days=10)).isoformat() + " 00:00:00.000Z"
s, d = req("POST", "/api/collections/news/records", {"cat": "새소식", "title_ko": "예약 테스트", "status": "게시", "publish_at": fut}, token=top); nid = d.get("id")
s, _ = req("GET", f"/api/collections/news/records/{nid}"); check(f"예약 게시 글은 그날 전까지 안 보임 ({s})", s == 404)

# 중지 계정 로그인 차단
req("PATCH", f"/api/collections/users/records/{hr_id}", {"status": "중지"}, token=top)
check("중지된 계정 로그인 차단", login("hr@test.local", "test-12345") is None)

# ── 2단계: 사이트 구성 ──
s, d = req("GET", "/api/collections/banners/records?perPage=50"); check(f"비로그인 배너 = 보이게 켠 것만 {d.get('totalItems')}건", s == 200 and all(i["visible"] for i in d["items"]))
s, d = req("GET", "/api/collections/popups/records?perPage=50"); check(f"비로그인 팝업 = 기간 안·켠 것만 ({d.get('totalItems')}건)", s == 200)
s, _ = req("POST", "/api/collections/menus/records", {"name_ko": "x", "visible": False}, token=bonbu); check(f"본부 담당 메뉴 추가 차단 ({s})", s in (400, 403))
s, _ = req("POST", "/api/collections/popups/records", {"title": "x"}, token=hr); check(f"채용 담당 팝업 추가 차단 ({s})", s in (400, 403))
# 배너 수정(2)만 있는 역할: 저장은 되고 보이게 켜기는 막힘
s, d = req("POST", "/api/collections/roles/records", {"name": "시험 배너 수정", "perms": {"banner": 2}, "sort": 99}, token=top); tr = d.get("id")
tu = mkuser("bn2@test.local", "시험 배너 수정") if tr and roles.update({"시험 배너 수정": tr}) is None else None
bn2 = login("bn2@test.local", "test-12345")
s, d = req("POST", "/api/collections/banners/records", {"title_ko": "시험 배너", "visible": False}, token=bn2); check(f"배너 수정 권한 — 숨김으로 만들기 ({s})", s == 200); bid = d.get("id")
s, _ = req("PATCH", f"/api/collections/banners/records/{bid}", {"visible": True}, token=bn2); check(f"배너 수정 권한 — 보이게 켜기 차단 ({s})", s in (400, 403, 404))
s, _ = req("PATCH", f"/api/collections/banners/records/{bid}", {"title_ko": "시험 배너(고침)"}, token=bn2); check(f"배너 수정 권한 — 글 고치기 ({s})", s == 200)
req("DELETE", f"/api/collections/banners/records/{bid}", token=top)
if tu: req("DELETE", f"/api/collections/users/records/{tu}", token=top)
if tr: req("DELETE", f"/api/collections/roles/records/{tr}", token=top)

# ── 3단계: 접수함 ──
import time, requests
MAIL = os.environ.get("MAILBOX")  # 시험용 메일 수신기 파일 (없으면 메일 내용 확인은 건너뜀)
def mails(): return open(MAIL, encoding="utf-8").read() if MAIL and os.path.exists(MAIL) else ""
_st = req("GET", "/api/collections/site_settings/records", token=top)[1]["items"][0]; _de = dict(_st.get("dept_emails") or {})
req("PATCH", f"/api/collections/site_settings/records/{_st['id']}", {"dept_emails": {**_de, "감리사업본부": "supervision@kfubis.local"}}, token=top)  # 알림 받을 본부 메일 (시험 뒤 되돌림)
m0 = len(mails())
s, d = req("POST", "/api/collections/inquiries/records", {"org": "시험도시공사", "name": "이시험", "tel": "02-000-0000", "email": "client@test.local", "org_type": "공공기관", "field": "감리", "message": "감리 문의 시험", "agree": True}); iid = d.get("id")
check(f"비로그인 문의 접수 ({s})", s == 200)
s, _ = req("POST", "/api/collections/inquiries/records", {"org": "x", "name": "x", "tel": "1", "agree": True, "status": "완료"}); check(f"비로그인은 상태를 못 정함 ({s})", s in (400, 403))
s, _ = req("POST", "/api/collections/inquiries/records", {"org": "x", "name": "x", "tel": "1", "agree": False}); check(f"개인정보 동의 없으면 접수 안 됨 ({s})", s in (400, 403))
s, _ = req("GET", "/api/collections/inquiries/records"); check(f"비로그인은 문의 목록 못 봄 ({_.get('totalItems', 0)}건)", _.get("totalItems", 0) == 0)
s, d = req("GET", f"/api/collections/inquiries/records/{iid}", token=top)
check(f"자동 배정 = {d.get('dept')} · 상태 {d.get('status')}", d.get("dept") == "감리사업본부" and d.get("status") == "신규")
time.sleep(1); check("담당 본부 알림 메일 도착" + ("" if MAIL else " (수신기 없음 — 건너뜀)"), (not MAIL) or "supervision@kfubis.local" in mails()[m0:])
# 본부 담당 범위: 감리사업본부 사람만 봄
def mkdept(email, dept):
    uid = mkuser(email, "본부 담당"); req("PATCH", f"/api/collections/users/records/{uid}", {"dept": dept}, token=top); return uid
sv_id = mkdept("sv@test.local", "감리사업본부"); ds_id = mkdept("ds@test.local", "설계사업본부")
sv = login("sv@test.local", "test-12345"); ds = login("ds@test.local", "test-12345")
s, _ = req("GET", f"/api/collections/inquiries/records/{iid}", token=sv); check(f"감리본부 담당은 자기 문의 봄 ({s})", s == 200)
s, _ = req("GET", f"/api/collections/inquiries/records/{iid}", token=ds); check(f"설계본부 담당은 감리 문의 못 봄 ({s})", s == 404)
s, _ = req("POST", "/api/cms/reply", {"collection": "inquiries", "id": iid, "subject": "답변 시험", "body": "검토 후 연락드리겠습니다."}, token=ds); check(f"다른 본부는 답장 못 보냄 ({s})", s in (403, 404))
m1 = len(mails())
s, d = req("POST", "/api/cms/reply", {"collection": "inquiries", "id": iid, "subject": "답변 시험", "body": "검토 후 연락드리겠습니다.", "status": "처리 중"}, token=sv)
check(f"담당 본부 답장 메일 ({s} {d.get('message', '')})", s == 200)
time.sleep(1); check("답장 메일 도착" + ("" if MAIL else " (건너뜀)"), (not MAIL) or "client@test.local" in mails()[m1:])
s, d = req("GET", f"/api/collections/inquiries/records/{iid}", token=top); check(f"답장 후 상태·기록 ({d.get('status')}, 기록 {len(d.get('log') or [])}건)", d.get("status") == "처리 중" and len(d.get("log") or []) >= 2)
# 실적증명: 발급 파일 올리고 첨부해서 보내기
s, d = req("POST", "/api/collections/certreqs/records", {"org": "시험공사", "name": "정시험", "tel": "1", "email": "cert@test.local", "project": "인천국제공항 — 설계", "purpose": "입찰 제출", "agree": True}); cid = d.get("id")
check(f"비로그인 실적증명 요청 ({s})", s == 200)
pdf = next(iter(__import__("glob").glob(os.path.join(os.path.dirname(__file__), "..", "..", "제안서", "*.pdf"))), None)
r = requests.patch(f"{B}/api/collections/certreqs/records/{cid}", headers={"Authorization": top}, files={"issued_file": ("실적증명서.pdf", open(pdf, "rb"), "application/pdf")})
check(f"발급 파일 올리기 ({r.status_code})", r.status_code == 200)
s, _ = req("GET", f"/api/files/certreqs/{cid}/{r.json().get('issued_file')}"); check(f"발급 파일은 비로그인에게 안 보임 ({s})", s in (403, 404))
m2 = len(mails())
s, d = req("POST", "/api/cms/reply", {"collection": "certreqs", "id": cid, "subject": "실적증명서 발급", "body": "첨부합니다.", "status": "발급 완료", "attach": True}, token=top)
check(f"실적증명서 첨부 메일 ({s} {d.get('message', '')})", s == 200)
time.sleep(1); check("첨부 메일 도착" + ("" if MAIL else " (건너뜀)"), (not MAIL) or ("cert@test.local" in mails()[m2:] and "application/pdf" in mails()[m2:]))
# 입사 지원: 온라인 지원 안 받는 공고는 거절
s, d = req("POST", "/api/collections/jobs/records", {"title": "시험 공고(닫힘)", "status": "게시", "state": "모집 중", "online_apply": False}, token=top); j1 = d.get("id")
s, d = req("POST", "/api/collections/jobs/records", {"title": "시험 공고(열림)", "status": "게시", "state": "모집 중", "online_apply": True}, token=top); j2 = d.get("id")
s, _ = req("POST", "/api/collections/applications/records", {"job": j1, "name": "홍시험", "tel": "1", "email": "ap@test.local", "agree": True}); check(f"온라인 지원 안 받는 공고 거절 ({s})", s == 400)
s, d = req("POST", "/api/collections/applications/records", {"job": j2, "name": "홍시험", "tel": "1", "email": "ap@test.local", "agree": True}); aid = d.get("id"); check(f"온라인 지원 접수 ({s})", s == 200)
s, d = req("GET", f"/api/collections/applications/records/{aid}", token=top); check(f"개인정보 삭제일 자동 지정 ({(d.get('delete_after') or '')[:10]})", bool(d.get("delete_after")))
for c, i in [("inquiries", iid), ("certreqs", cid), ("applications", aid), ("jobs", j1), ("jobs", j2)]:
    if i: req("DELETE", f"/api/collections/{c}/records/{i}", token=top)
for i in [sv_id, ds_id]: req("DELETE", f"/api/collections/users/records/{i}", token=top)

# ── 4단계: 계정·로그인 ──
import re as _re
def raw_login(email, pw): return requests.post(f"{B}/api/collections/users/auth-with-password", json={"identity": email, "password": pw})
lk_id = mkuser("lock@test.local", "본부 담당")
for _ in range(5): raw_login("lock@test.local", "wrong-pw")
r = raw_login("lock@test.local", "test-12345"); check(f"5번 틀리면 잠김 — 맞는 비밀번호도 거절 ({r.status_code})", r.status_code == 400 and "잠겼" in r.text)
s, _ = req("POST", "/api/cms/users/unlock", {"id": lk_id}, token=bonbu); check(f"최고 관리자 아니면 잠금 못 풂 ({s})", s == 403)
s, _ = req("POST", "/api/cms/users/unlock", {"id": lk_id}, token=top); check(f"잠금 풀기 ({s})", s == 200)
check("잠금 푼 뒤 로그인", raw_login("lock@test.local", "test-12345").status_code == 200)
s, d = req("GET", "/api/collections/login_logs/records?perPage=200&filter=" + urllib.parse.quote('email="lock@test.local"'), token=top)
check(f"로그인 기록 남음 (실패·잠금·성공 {d.get('totalItems')}건)", d.get("totalItems", 0) >= 7 and any("잠금" in (x["reason"] or "") for x in d["items"]))
s, d = req("GET", "/api/collections/login_logs/records", token=bonbu); check(f"권한 없으면 로그인 기록 못 봄 ({d.get('totalItems', 0)}건)", d.get("totalItems", 0) == 0)
# 계정 만들기 (임시 비밀번호) — 메일 인증·2단계 인증 없음
for u in req("GET", "/api/collections/users/records?perPage=500", token=top)[1].get("items", []):
    if u.get("email") == "new@test.local": req("DELETE", f"/api/collections/users/records/{u['id']}", token=top)
body = {"email": "new@test.local", "password": "temp-1234", "passwordConfirm": "temp-1234", "name": "새 계정", "role": roles["홍보 담당"], "status": "사용"}
s, _ = req("POST", "/api/collections/users/records", body, token=bonbu); check(f"최고 관리자 아니면 계정 못 만듦 ({s})", s in (400, 403))
s, d = req("POST", "/api/collections/users/records", body, token=top); inv = d.get("id")
check(f"계정 만들기 → 임시 비밀번호 표시 ({s})", s == 200 and d.get("pw_temp") is True and d.get("verified") is True)
nt = login("new@test.local", "temp-1234"); check("임시 비밀번호로 로그인", bool(nt))
s, _ = req("PATCH", f"/api/collections/users/records/{inv}", {"pw_temp": False}, token=nt); check(f"본인이 임시 표시만 지우기 막힘 ({s})", s in (400, 403, 404))
s, _ = req("PATCH", f"/api/collections/users/records/{inv}", {"locked_until": "", "last_login": "2030-01-01 00:00:00.000Z"}, token=nt); check(f"본인이 잠금·접속 시각 고치기 막힘 ({s})", s in (400, 403, 404))
s, _ = req("PATCH", f"/api/collections/users/records/{inv}", {"oldPassword": "wrong-0000", "password": "mine-5678", "passwordConfirm": "mine-5678"}, token=nt); check(f"지금 비밀번호 틀리면 못 바꿈 ({s})", s == 400)
s, d = req("PATCH", f"/api/collections/users/records/{inv}", {"oldPassword": "temp-1234", "password": "mine-5678", "passwordConfirm": "mine-5678"}, token=nt)
check(f"본인이 바꾸면 임시 해제 ({s})", s == 200 and d.get("pw_temp") is False)
nt2 = login("new@test.local", "mine-5678"); check("새 비밀번호로 로그인", bool(nt2))
s, d = req("PATCH", f"/api/collections/users/records/{inv}", {"password": "reset-9999", "passwordConfirm": "reset-9999"}, token=top)
check(f"최고 관리자가 초기화 → 다시 임시 ({s})", s == 200 and d.get("pw_temp") is True)
r = requests.post(f"{B}/api/collections/users/auth-refresh", headers={"Authorization": nt2}); check(f"초기화하면 예전 로그인 풀림 ({r.status_code})", r.status_code == 401)
# 모든 기기 로그아웃
old = login("lock@test.local", "test-12345")
s, _ = req("POST", "/api/cms/users/logout-all", {"id": lk_id}, token=top)
r = requests.post(f"{B}/api/collections/users/auth-refresh", headers={"Authorization": old}); check(f"모든 기기 로그아웃 → 예전 토큰 무효 ({r.status_code})", r.status_code == 401)
r = requests.post(f"{B}/api/collections/users/request-otp", json={"email": "lock@test.local"}); check(f"메일 인증번호 로그인은 꺼져 있음 ({r.status_code})", r.status_code >= 400)
for i in [lk_id, inv]:
    if i: req("DELETE", f"/api/collections/users/records/{i}", token=top)

# 역할 삭제: 쓰는 계정이 있거나 최고 관리자 역할이면 막음
s, _ = req("DELETE", f"/api/collections/roles/records/{roles['채용 담당']}", token=top); check(f"쓰는 계정 있는 역할 삭제 차단 ({s})", s == 400)
s, _ = req("DELETE", f"/api/collections/roles/records/{roles['최고 관리자']}", token=top); check(f"최고 관리자 역할 삭제 차단 ({s})", s == 400)
s, d = req("POST", "/api/collections/roles/records", {"name": "삭제시험 역할", "perms": {"dash": 1}}, token=top)
s, _ = req("DELETE", f"/api/collections/roles/records/{d.get('id')}", token=top); check(f"안 쓰는 역할은 삭제 ({s})", s == 204)

# ── 5단계: 다국어·페이지·검색 노출·접속 통계·변경 이력 ──
promo_id = mkuser("promo@test.local", "홍보 담당"); promo = login("promo@test.local", "test-12345")
s, d = req("POST", "/api/collections/roles/records", {"name": "시험 페이지 수정", "perms": {"page": 2, "history": 1}}, token=top); r2 = d.get("id")
s, d = req("POST", "/api/collections/users/records", {"email": "pg2@test.local", "password": "test-12345", "passwordConfirm": "test-12345", "name": "페이지 수정", "role": r2, "status": "사용"}, token=top); pg2_id = d.get("id")
pg2 = login("pg2@test.local", "test-12345")
# 다국어 문구
s, d = req("GET", "/api/collections/i18n/records?perPage=200"); check(f"다국어 문구 공개 읽기 ({d.get('totalItems')}개)", s == 200 and d.get("totalItems", 0) >= 10)
ik = d["items"][0]
s, _ = req("PATCH", f"/api/collections/i18n/records/{ik['id']}", {"en": "x"}); check(f"비로그인 문구 수정 막힘 ({s})", s in (403, 404))
s, _ = req("PATCH", f"/api/collections/i18n/records/{ik['id']}", {"en": "x"}, token=bonbu); check(f"권한 없으면 문구 수정 막힘 ({s})", s in (403, 404))
s, _ = req("PATCH", f"/api/collections/i18n/records/{ik['id']}", {"en": ik["en"] + " (test)"}, token=promo); check(f"홍보 담당 문구 수정 ({s})", s == 200)
# 페이지: 임시저장은 홈페이지에 안 보이고 게시해야 보임
s, d = req("GET", "/api/collections/pages/records"); check(f"비로그인은 페이지 원본(임시저장 포함) 못 봄 ({d.get('totalItems', 0)}건)", d.get("totalItems", 0) == 0)
pid = next(x for x in req("GET", "/api/collections/pages/records?perPage=100", token=top)[1]["items"] if x["slug"] == "company/ceo")["id"]
s, page0 = req("GET", "/api/site/page?slug=company/ceo"); check(f"홈페이지용 페이지 읽기 ({s}, 블록 {len(page0.get('blocks', []))})", s == 200 and page0.get("blocks"))
nb = [dict(page0["blocks"][0], h={"ko": "시험 제목", "en": "Test"})] + page0["blocks"][1:]
s, _ = req("PATCH", f"/api/collections/pages/records/{pid}", {"draft": nb, "live": nb}, token=pg2); check(f"'수정' 권한은 게시 못 함 ({s})", s in (400, 403, 404))
s, _ = req("PATCH", f"/api/collections/pages/records/{pid}", {"draft": nb}, token=pg2); check(f"'수정' 권한은 임시저장 가능 ({s})", s == 200)
check("임시저장은 홈페이지에 안 보임", req("GET", "/api/site/page?slug=company/ceo")[1]["blocks"][0]["h"]["ko"] != "시험 제목")
s, _ = req("PATCH", f"/api/collections/pages/records/{pid}", {"live": nb, "published": "2026-11-26 00:00:00.000Z"}, token=promo); check(f"'게시' 권한으로 게시 ({s})", s == 200)
check("게시하면 홈페이지에 보임", req("GET", "/api/site/page?slug=company/ceo")[1]["blocks"][0]["h"]["ko"] == "시험 제목")
# 검색 노출
s, d = req("GET", "/api/collections/seo_site/records"); site = d["items"][0]; check("검색 노출 사이트 설정 공개 읽기", s == 200 and site.get("site_name"))
s, _ = req("PATCH", f"/api/collections/seo_site/records/{site['id']}", {"naver": "test-code"}, token=promo); check(f"홍보 담당(수정) 사이트 설정 저장 ({s})", s == 200)
s, _ = req("POST", "/api/collections/seo_pages/records", {"label": "x", "path": "/x"}, token=promo); check(f"'수정' 권한은 검색 설정 페이지 추가 못 함 ({s})", s in (400, 403))
req("PATCH", f"/api/collections/seo_site/records/{site['id']}", {"naver": ""}, token=top)
sm = requests.get(f"{B}/sitemap.xml"); check(f"sitemap.xml ({sm.status_code})", sm.status_code == 200 and "/company/ceo" in sm.text and 'hreflang="en"' in sm.text)
rb = requests.get(f"{B}/robots.txt").text; check("robots.txt (사이트맵 주소·관리자 제외)", "Sitemap:" in rb and "Disallow: /api/" in rb)
# 접속 통계
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/120"}
import uuid
sid = "t" + uuid.uuid4().hex[:12]
st0 = req("GET", "/api/cms/stats?days=1", token=top)[1]
requests.post(f"{B}/api/site/hit", json={"path": "/", "ref": "https://search.naver.com/search?q=소방감리", "sid": sid}, headers=UA)
requests.post(f"{B}/api/site/hit", json={"path": "/projects", "ref": "https://kfubis.co.kr/", "sid": sid}, headers=UA)
requests.post(f"{B}/api/site/hit", json={"path": "/", "sid": "t" + uuid.uuid4().hex[:12], "utm": "expo2026", "lang": "en"}, headers=UA)
requests.post(f"{B}/api/site/hit", json={"path": "/", "sid": "bot1"}, headers={"User-Agent": "Googlebot/2.1"})
s, d = req("GET", "/api/collections/visits/records"); check(f"비로그인은 접속 기록 못 봄 ({s})", s in (403, 404) or d.get("totalItems", 0) == 0)
s, _ = req("GET", "/api/cms/stats", token=bonbu); check(f"권한 없으면 통계 못 봄 ({s})", s == 403)
s, st = req("GET", "/api/cms/stats?days=1", token=promo)
src = {x["name"]: x["n"] for x in st.get("sources", [])}; src0 = {x["name"]: x["n"] for x in st0.get("sources", [])}
check(f"방문자 2명 늘고 로봇 제외 ({st0.get('visitors')}→{st.get('visitors')})", st.get("visitors", 0) - st0.get("visitors", 0) == 2)
check("들어온 곳: 네이버 검색·홍보 링크 (처음 연 페이지 기준)", src.get("네이버 검색", 0) - src0.get("네이버 검색", 0) == 1 and src.get("홍보 링크", 0) - src0.get("홍보 링크", 0) == 1)
check("홍보 링크 꼬리표·영문 방문 집계", any(x["name"] == "expo2026" for x in st.get("utms", [])) and st.get("en", 0) >= 1)
# 변경 이력·되돌리기
def logs(rid): return req("GET", "/api/collections/change_log/records?sort=-created&perPage=20&filter=" + urllib.parse.quote(f'rec_id="{rid}"'), token=top)[1].get("items", [])
L = logs(pid); check(f"페이지 변경이 이력에 남음 ({len(L)}건, 누가: {L[0]['who_name'] if L else '-'})", len(L) >= 2 and L[0]["who_name"] == "홍보 담당" and "live" in L[0]["fields"])
s, _ = req("GET", "/api/collections/change_log/records", token=bonbu); check(f"권한 없으면 이력 못 봄 ({_.get('totalItems', 0)}건)", _.get("totalItems", 0) == 0)
s, _ = req("POST", "/api/cms/history/revert", {"id": L[0]["id"]}, token=pg2); check(f"'보기' 권한은 되돌리기 못 함 ({s})", s == 403)
s, _ = req("POST", "/api/cms/history/revert", {"id": L[0]["id"]}, token=top); check(f"게시 되돌리기 ({s})", s == 200)
check("되돌리면 홈페이지도 이전 게시본", req("GET", "/api/site/page?slug=company/ceo")[1]["blocks"][0]["h"]["ko"] == page0["blocks"][0]["h"]["ko"])
s, _ = req("POST", "/api/cms/history/revert", {"id": L[0]["id"]}, token=top); check(f"같은 변경 두 번 되돌리기 막힘 ({s})", s == 400)
# 충돌: 그 뒤 또 바뀌면 409, force 로 강제
s, w = req("POST", "/api/collections/i18n/records", {"key": "test.history", "area": "시험", "ko": "이력 시험 문구"}, token=top); nid2 = w.get("id")
req("PATCH", f"/api/collections/i18n/records/{nid2}", {"ko": "이력 시험 문구 v2"}, token=top)
req("PATCH", f"/api/collections/i18n/records/{nid2}", {"ko": "이력 시험 문구 v3"}, token=top)
L = logs(nid2); v2 = [x for x in L if x["action"] == "수정"][-1]
s, d = req("POST", "/api/cms/history/revert", {"id": v2["id"]}, token=top); check(f"뒤에 또 바뀐 변경은 확인 요청 ({s})", s == 409)
s, _ = req("POST", "/api/cms/history/revert", {"id": v2["id"], "force": True}, token=top)
check(f"확인 후 되돌리기 ({s})", s == 200 and req("GET", f"/api/collections/i18n/records/{nid2}", token=top)[1].get("ko") == "이력 시험 문구")
req("DELETE", f"/api/collections/i18n/records/{nid2}", token=top)
dl = [x for x in logs(nid2) if x["action"] == "삭제"][0]
s, _ = req("POST", "/api/cms/history/revert", {"id": dl["id"]}, token=top); check(f"삭제 되돌리기 → 다시 만듦 ({s})", s == 200 and req("GET", f"/api/collections/i18n/records/{nid2}", token=top)[0] == 200)
ad = [x for x in logs(nid2) if x["action"] == "추가"][0]
s, _ = req("POST", "/api/cms/history/revert", {"id": ad["id"]}, token=top); check(f"추가 되돌리기 → 지움 ({s})", s == 200 and req("GET", f"/api/collections/i18n/records/{nid2}", token=top)[0] == 404)
ul = logs(promo_id); check("계정 이력에 비밀번호 안 남음", bool(ul) and all("password" not in json.dumps(x["after"] or {}) and "tokenKey" not in json.dumps(x["after"] or {}) for x in ul))
req("PATCH", f"/api/collections/i18n/records/{ik['id']}", {"en": ik["en"]}, token=top)
for i in [promo_id, pg2_id]: req("DELETE", f"/api/collections/users/records/{i}", token=top)
req("DELETE", f"/api/collections/roles/records/{r2}", token=top)

# ── 기존 관리자 기능 (연혁·스팸 막기·검색 기본설정·사이트맵·통계 항목·조회수) ──
promo2_id = mkuser("promo2@test.local", "홍보 담당"); promo2 = login("promo2@test.local", "test-12345")
s, t1 = req("POST", "/api/collections/timeline/records", {"year": 2013, "month": 3, "text_ko": "시험 연혁", "status": "게시"}, token=promo2)
check(f"연혁 등록 → 구간 자동 ({s}, {t1.get('era')})", s == 200 and t1.get("era") == "2010 ~ 2019")
s, t2 = req("POST", "/api/collections/timeline/records", {"year": 2024, "text_ko": "시험 연혁 임시", "status": "임시저장"}, token=promo2)
s, d = req("GET", "/api/collections/timeline/records?perPage=200&filter=" + urllib.parse.quote('text_ko~"시험 연혁"'))
check(f"비로그인은 게시한 연혁만 봄 ({d.get('totalItems')}건)", d.get("totalItems") == 1)
s, _ = req("PATCH", f"/api/collections/timeline/records/{t1['id']}", {"year": 2021}, token=promo2); check(f"연도 바꾸면 구간도 ({req('GET', f'/api/collections/timeline/records/{t1[chr(105)+chr(100)]}', token=top)[1].get('era')})", req("GET", f"/api/collections/timeline/records/{t1['id']}", token=top)[1].get("era") == "2020 ~")
s, _ = req("POST", "/api/collections/timeline/records", {"year": 2020, "text_ko": "x", "status": "게시"}, token=bonbu); check(f"권한 없으면 연혁 못 넣음 ({s})", s in (400, 403))
for x in [t1, t2]: req("DELETE", f"/api/collections/timeline/records/{x['id']}", token=top)
# 스팸 막기
base = {"org": "스팸시험", "name": "x", "tel": "1", "agree": True, "message": "문의"}
r = requests.post(f"{B}/api/collections/inquiries/records", json={**base, "website": "http://x.example"}); check(f"숨은 칸 채운 자동 접수 막힘 ({r.status_code})", r.status_code == 400)
r = requests.post(f"{B}/api/collections/inquiries/records", json={**base, "message": "a http://1.x http://2.x http://3.x"}); check(f"링크 3개 이상 막힘 ({r.status_code})", r.status_code == 400)
req("PATCH", f"/api/collections/site_settings/records/{_st['id']}", {"spam": {"deny_words": "카지노\nseo service", "deny_ips": "", "per_hour": 0}}, token=top)
r = requests.post(f"{B}/api/collections/inquiries/records", json={**base, "message": "Best SEO Service for you"}); check(f"금지어 막힘 (대소문자 무시) ({r.status_code})", r.status_code == 400)
req("PATCH", f"/api/collections/site_settings/records/{_st['id']}", {"spam": {"deny_words": "", "deny_ips": "127.0.0.*", "per_hour": 0}}, token=top)
r = requests.post(f"{B}/api/collections/inquiries/records", json=base); check(f"차단 IP 막힘 ({r.status_code})", r.status_code == 400)
req("PATCH", f"/api/collections/site_settings/records/{_st['id']}", {"spam": {"deny_words": "", "deny_ips": "", "per_hour": 1}}, token=top)
r0 = requests.post(f"{B}/api/collections/inquiries/records", json=base)  # 한도 1건: 첫 건은 받고
if r0.status_code == 200: req("DELETE", f"/api/collections/inquiries/records/{r0.json()['id']}", token=top)
r = requests.post(f"{B}/api/collections/inquiries/records", json=base); check(f"시간당 접수 한도 넘으면 막힘 ({r0.status_code}→{r.status_code})", r.status_code == 400)
req("PATCH", f"/api/collections/site_settings/records/{_st['id']}", {"spam": {"deny_words": "", "deny_ips": "", "per_hour": 0}}, token=top)
s, d = req("POST", "/api/collections/inquiries/records", base, token=None); check(f"정상 문의는 접수 ({s})", s == 200)
if d.get("id"): req("DELETE", f"/api/collections/inquiries/records/{d['id']}", token=top)
s, _ = req("GET", "/api/collections/form_hits/records"); check(f"접수 기록(IP)은 아무도 못 봄 ({s})", s in (403, 404) or _.get("totalItems", 0) == 0)
# 검색 노출 기본설정: 추가 머리 태그는 최고 관리자만
site2 = req("GET", "/api/collections/seo_site/records")[1]["items"][0]
s, _ = req("PATCH", f"/api/collections/seo_site/records/{site2['id']}", {"keywords": "소방설계, 소방감리"}, token=promo2); check(f"홍보 담당 키워드 저장 ({s})", s == 200)
s, _ = req("PATCH", f"/api/collections/seo_site/records/{site2['id']}", {"head_extra": "<script>x</script>"}, token=promo2); check(f"추가 머리 태그는 최고 관리자만 ({s})", s in (400, 403, 404))
s, _ = req("PATCH", f"/api/collections/seo_site/records/{site2['id']}", {"head_extra": "<meta name='x' content='1'>"}, token=top); check(f"최고 관리자는 추가 머리 태그 저장 ({s})", s == 200)
req("PATCH", f"/api/collections/seo_site/records/{site2['id']}", {"head_extra": "", "keywords": site2.get("keywords", "")}, token=top)
# 사이트맵 우선순위·제외
sp = next(x for x in req("GET", "/api/collections/seo_pages/records?perPage=50")[1]["items"] if x["path"] == "/projects")
req("PATCH", f"/api/collections/seo_pages/records/{sp['id']}", {"priority": 0.8, "changefreq": "weekly"}, token=top)
sm = requests.get(f"{B}/sitemap.xml").text; check("사이트맵에 우선순위·갱신 주기", "<priority>0.8</priority>" in sm and "<changefreq>weekly</changefreq>" in sm)
req("PATCH", f"/api/collections/seo_pages/records/{sp['id']}", {"no_sitemap": True}, token=top)
check("사이트맵에서 빼기", not _re.search(r"<loc>https?://[^/<]+/projects<", requests.get(f"{B}/sitemap.xml").text))
req("PATCH", f"/api/collections/seo_pages/records/{sp['id']}", {"no_sitemap": False, "priority": 0, "changefreq": ""}, token=top)
# 통계: 기기·브라우저·OS·검색어·시간대·들어온 사이트
requests.post(f"{B}/api/site/hit", json={"path": "/", "ref": "https://search.naver.com/search.naver?query=%EC%86%8C%EB%B0%A9%EC%84%A4%EA%B3%84", "sid": "t" + uuid.uuid4().hex[:12]}, headers={"User-Agent": "Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36"})
s, st = req("GET", "/api/cms/stats?days=1", token=top)
check("통계: 기기·브라우저·OS·검색어·시간대·사이트·접속 기록", any(x["name"] == "모바일" for x in st.get("devices", [])) and any(x["name"] == "Android" for x in st.get("oses", [])) and any(x["name"] == "소방설계" for x in st.get("keywords", [])) and sum(st.get("hours", [])) > 0 and st.get("recent") and "ip" not in json.dumps(st.get("recent")[0]).lower())
# 소식 조회수
s, nw = req("POST", "/api/collections/news/records", {"cat": "새소식", "title_ko": "조회수 시험", "status": "게시", "publish_at": "2026-01-01 00:00:00.000Z", "event_date": "2026-01-05 00:00:00.000Z"}, token=top)
for _ in range(3): requests.post(f"{B}/api/site/view", json={"coll": "news", "id": nw.get("id")})
check(f"소식 조회수·행사 날짜 ({req('GET', f'/api/collections/news/records/{nw.get(chr(105)+chr(100))}', token=top)[1].get('views')})", req("GET", f"/api/collections/news/records/{nw.get('id')}", token=top)[1].get("views") == 3)
req("DELETE", f"/api/collections/news/records/{nw.get('id')}", token=top)
req("DELETE", f"/api/collections/users/records/{promo2_id}", token=top)

# ── 웹 접근성: 사진 설명(대체 텍스트) 없으면 게시·노출 막힘 ──
_img = open(next(pathlib.Path(__file__).resolve().parents[2].joinpath("server", "pb_seed").glob("*.jpg")), "rb").read()
def up(coll, data, files, rid=None, token=None):
    url = f"{B}/api/collections/{coll}/records" + (f"/{rid}" if rid else "")
    r = (requests.patch if rid else requests.post)(url, headers={"Authorization": token or top}, data=data, files=files)
    return r.status_code, (r.json() if r.content else {})
s, w1 = up("works", {"name_ko": "접근성 시험 실적", "status": "임시저장"}, {"image": ("a.jpg", _img, "image/jpeg")})
check(f"사진 있는 실적 임시저장은 설명 없어도 됨 ({s})", s == 200)
s, _ = up("works", {"status": "게시"}, None, w1.get("id")); check(f"사진 설명 없으면 게시 막힘 ({s})", s == 400 and "대체 텍스트" in json.dumps(_, ensure_ascii=False))
s, _ = up("works", {"status": "게시", "image_alt": "시험 건물 전경", "name_en": "Test project"}, None, w1.get("id")); check(f"영문 제목 있으면 영문 설명도 필요 ({s})", s == 400)
s, _ = up("works", {"status": "게시", "image_alt": "시험 건물 전경", "name_en": "Test project", "image_alt_en": "Test building"}, None, w1.get("id")); check(f"설명 넣으면 게시 ({s})", s == 200)
req("DELETE", f"/api/collections/works/records/{w1.get('id')}", token=top)
s, _ = up("works", {"name_ko": "사진 없는 실적", "status": "게시"}, None); check(f"사진 없는 글은 설명 없이 게시 ({s})", s == 200)
if _.get("id"): req("DELETE", f"/api/collections/works/records/{_['id']}", token=top)
s, bn = up("banners", {"title_ko": "접근성 배너", "visible": "true"}, {"image": ("b.jpg", _img, "image/jpeg")}); check(f"배너 사진 설명 없으면 노출 막힘 ({s})", s == 400)
s, bn = up("banners", {"title_ko": "접근성 배너", "visible": "true", "alt_ko": "시험 배너 사진"}, {"image": ("b.jpg", _img, "image/jpeg")}); check(f"배너 설명 넣으면 노출 ({s})", s == 200)
if bn.get("id"): req("DELETE", f"/api/collections/banners/records/{bn['id']}", token=top)
s, nw2 = up("news", {"cat": "새소식", "title_ko": "사진 모음 시험", "status": "게시", "publish_at": "2026-01-01 00:00:00.000Z"}, [("photos", ("p1.jpg", _img, "image/jpeg")), ("photos", ("p2.jpg", _img, "image/jpeg"))]); check(f"사진 모음 설명 없으면 게시 막힘 ({s})", s == 400)
pg_ = next(x for x in req("GET", "/api/collections/pages/records?perPage=100", token=top)[1]["items"] if x["slug"] == "company/ceo")
bl = [dict(b) for b in (pg_.get("live") or [])]
withimg = [i for i, b in enumerate(bl) if b.get("img")]
check(f"처음 넣은 페이지 사진에 설명 채워짐 ({len(withimg)}개)", withimg and all((bl[i].get("alt") or {}).get("ko") for i in withimg))
if withimg:
    nb2 = [dict(b) for b in bl]; nb2[withimg[0]] = {**nb2[withimg[0]], "alt": {"ko": "", "en": ""}}
    s, _ = req("PATCH", f"/api/collections/pages/records/{pg_['id']}", {"draft": nb2}, token=top); check(f"페이지 임시저장은 설명 없어도 됨 ({s})", s == 200)
    s, _ = req("PATCH", f"/api/collections/pages/records/{pg_['id']}", {"draft": nb2, "live": nb2}, token=top); check(f"페이지 게시는 블록 사진 설명 필요 ({s})", s == 400)
    req("PATCH", f"/api/collections/pages/records/{pg_['id']}", {"draft": pg_["draft"]}, token=top)

# 정리
req("PATCH", f"/api/collections/site_settings/records/{_st0['id']}", {"spam": _spam0}, token=top)
req("PATCH", f"/api/collections/site_settings/records/{_st['id']}", {"dept_emails": _de}, token=top)
for c, i in [("works", wid), ("jobs", jid), ("news", nid)]:
    if i: req("DELETE", f"/api/collections/{c}/records/{i}", token=top)
for i in [bonbu_id, hr_id]: req("DELETE", f"/api/collections/users/records/{i}", token=top)
print(f"\n{ok}개 통과, {fail}개 실패"); sys.exit(1 if fail else 0)
