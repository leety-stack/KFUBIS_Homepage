"""홈페이지 ↔ 관리자 통합 점검 — 관리자 API로 바꾼 것이 홈페이지(PocketBase가 만드는 화면)에 그대로 나오는지
사용: py -3.10 server/tests/site_test.py   (개발 서버 127.0.0.1:8095, 개발용 초기 계정)
만든 시험 데이터는 끝날 때 지우고, 바꾼 값은 되돌림
"""
import io, os, re, sys, time, uuid, json, html as H
import requests

B = os.environ.get("PB", "http://127.0.0.1:8095")
ADMIN = (os.environ.get("CMS_ADMIN_EMAIL", "admin@kfubis.local"), os.environ.get("CMS_ADMIN_PASSWORD", "kfubis-dev-1234"))
ok = fail = 0
undo = []  # 끝날 때 거꾸로 실행


def check(name, cond, extra=""):
    global ok, fail
    cond = bool(cond)
    print(("  OK  " if cond else "  !!  ") + name + (f"  ({extra})" if extra and not cond else ""))
    ok += cond; fail += (not cond)


tok = requests.post(f"{B}/api/collections/users/auth-with-password", json={"identity": ADMIN[0], "password": ADMIN[1]}).json()["token"]
AH = {"Authorization": tok}
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/120 site_test"}
MO = {"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 site_test"}


def api(method, coll, rid="", data=None, files=None, q=""):
    url = f"{B}/api/collections/{coll}/records" + (f"/{rid}" if rid else "") + q
    if files:
        r = requests.request(method, url, headers=AH, data=data or {}, files=files)
    else:
        r = requests.request(method, url, headers=AH, json=data)
    try: body = r.json()
    except Exception: body = {}
    return r.status_code, body


def make(coll, data, files=None):
    s, d = api("POST", coll, data=data, files=files)
    if s == 200: undo.append(lambda c=coll, i=d["id"]: api("DELETE", c, i))
    else: print("     생성 실패", coll, s, json.dumps(d, ensure_ascii=False)[:300])
    return d if s == 200 else {}


def patch(coll, rid, data, files=None):
    s0, before = api("GET", coll, rid)
    keep = {k: before.get(k) for k in data}
    s, d = api("PATCH", coll, rid, data=data, files=files)
    if s == 200: undo.append(lambda c=coll, i=rid, k=keep: api("PATCH", c, i, data=k))
    else: print("     수정 실패", coll, s, json.dumps(d, ensure_ascii=False)[:300])
    return d


def first(coll, flt):
    s, d = api("GET", coll, q="?perPage=1&filter=" + requests.utils.quote(flt))
    return (d.get("items") or [None])[0]


def page(path, hdr=None):
    r = requests.get(B + path, headers=hdr or UA, allow_redirects=False)
    return r.status_code, r.text, r


def txt(h):  # 화면 글자만 (태그 제거)
    return H.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", re.sub(r"<(script|style)[\s\S]*?</\1>", "", h))))


def jpg():
    from PIL import Image
    b = io.BytesIO(); Image.new("RGB", (64, 48), (30, 60, 120)).save(b, "JPEG"); return b.getvalue()


def pdf():
    return b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"


TAG = "통합시험" + uuid.uuid4().hex[:5]
print("== 0. 모든 메뉴 주소")
menus = api("GET", "menus", q="?perPage=200&filter=visible=true")[1]["items"]
for m in menus:
    p = "/" + m["slug"]
    s, h, _ = page(p)
    if m["link_type"] == "none": check(f"{p} → 첫 하위 메뉴로 이동", s == 302, s)
    else: check(f"{p} 열림 · 제목에 메뉴 이름", s == 200 and H.escape(m["name_ko"]) in h, s)
    if m.get("name_en"):
        s, h, _ = page("/en" + p); check(f"/en{p} 열림", s in (200, 302), s)

try:
    # ───────── 1. 메뉴 관리 ─────────
    print("== 1. 메뉴 관리")
    vis = next(m for m in menus if m["slug"] == "company/vision")
    patch("menus", vis["id"], {"name_ko": "경영이념" + TAG})
    s, h, _ = page("/company/ceo")
    check("메뉴 이름 바꾸면 머리글·전체 메뉴·하위 탭에 반영", h.count("경영이념" + TAG) >= 3, h.count("경영이념" + TAG))
    patch("menus", vis["id"], {"visible": False})
    s, h, _ = page("/company/vision"); check("메뉴 숨기면 그 주소는 404", s == 404, s)
    s, h, _ = page("/company/ceo"); check("숨긴 메뉴는 머리글·탭에서 빠짐", "경영이념" + TAG not in h)
    patch("menus", vis["id"], {"visible": True})
    pc = next(m for m in menus if m["slug"] == "company/org")
    patch("menus", pc["id"], {"show_pc": False})
    s, h, _ = page("/"); gnb = re.search(r'class="mega"[\s\S]*?</header>', h).group(0)
    check("PC 표시 끄면 PC 전체 메뉴에서 빠짐", "/company/org" not in gnb)
    mm = re.search(r'<nav class="mmenu"[\s\S]*?</nav>', h).group(0)
    check("모바일 메뉴에는 그대로", "/company/org" in mm)
    patch("menus", pc["id"], {"show_pc": True})
    # 게시판 분류
    pub = next(m for m in menus if m["slug"] == "projects/public")
    w1 = make("works", {"name_ko": "산업시험" + TAG, "name_en": "Ind " + TAG, "type": "산업·플랜트", "scope": "설계", "year": 2026, "status": "게시", "client": "시험발주처" + TAG})
    s, h, _ = page("/projects/public"); check("분류 메뉴(공공)에는 다른 분류 실적 안 보임", "산업시험" + TAG not in h)
    patch("menus", pub["id"], {"cat": "공공·국가기간,산업·플랜트"})
    s, h, _ = page("/projects/public"); check("분류를 여러 개 고르면 함께 보이고 분류 탭이 생김", "산업시험" + TAG in h and 'class="tabs"' in h)
    s, h, _ = page("/projects/public?type=" + requests.utils.quote("산업·플랜트")); check("분류 탭으로 거르기", "산업시험" + TAG in h)
    # 새 메뉴 + 새 페이지
    top = next(m for m in menus if m["slug"] == "company")
    pg_new = make("pages", {"name": "회사소개 › 시험", "slug": "company/t" + TAG[-5:], "draft": [{"t": "text", "h": {"ko": "새쪽" + TAG, "en": ""}, "p": {"ko": "본문", "en": ""}}], "live": [{"t": "text", "h": {"ko": "새쪽" + TAG, "en": ""}, "p": {"ko": "본문", "en": ""}}], "published": "2026-12-16 00:00:00.000Z"})
    m_new = make("menus", {"name_ko": "시험메뉴" + TAG, "name_en": "", "slug": "company/t" + TAG[-5:], "link_type": "page", "target": "company/t" + TAG[-5:], "parent": top["id"], "visible": True, "show_pc": True, "show_mo": True, "sort": 999})
    s, h, _ = page("/company/t" + TAG[-5:]); check("새 메뉴 + 새 페이지 → 바로 열림", s == 200 and "새쪽" + TAG in h, s)
    s, h, _ = page("/en/company/ceo"); check("영문 이름 없는 메뉴는 영문 사이트에서 숨김", "시험메뉴" + TAG not in h)
    s, h, _ = page("/sitemap"); check("사이트맵 화면에 새 메뉴", "시험메뉴" + TAG in h)
    # 외부 링크 메뉴
    m_url = make("menus", {"name_ko": "외부" + TAG, "name_en": "Ext", "slug": "company/x" + TAG[-5:], "link_type": "url", "target": "https://example.com/", "new_window": True, "parent": top["id"], "visible": True, "show_pc": True, "show_mo": True, "sort": 1000})
    s, h, _ = page("/company/ceo"); check("외부 링크 메뉴는 그 주소 + 새 창", re.search(r'href="https://example\.com/"[^>]*target="_blank"', h))
    s, h, r = page("/company/x" + TAG[-5:]); check("외부 링크 메뉴 주소로 직접 와도 이동", s == 302 and r.headers.get("Location") == "https://example.com/", s)
    patch("menus", m_url["id"], {"target": "java	script:alert(1)"})
    s, h, _ = page("/company/ceo"); check("스크립트 주소(javascript:)를 넣은 메뉴는 링크가 막힘", "script:alert" not in h)
    s, h, _ = page("/company/x" + TAG[-5:]); check("스크립트 주소 메뉴로 직접 와도 이동 안 함", s == 404, s)
    patch("menus", vis["id"], {"visible": False})
    check("숨긴 메뉴 주소는 sitemap.xml 에서 빠짐", "/company/vision<" not in requests.get(f"{B}/sitemap.xml").text)
    patch("menus", vis["id"], {"visible": True})
    # 기능 화면 메뉴
    contact = next(m for m in menus if m["slug"] == "contact")
    s, h, _ = page("/"); check("머리글 [사업 문의] → 사업 문의 메뉴 주소", 'class="hcta" href="/contact"' in h)
    patch("menus", contact["id"], {"slug": "inquiry" + TAG[-3:]})
    s, h, _ = page("/"); check("사업 문의 메뉴 주소를 바꾸면 머리글·하단 버튼도 따라감", f'href="/inquiry{TAG[-3:]}"' in h)
    patch("menus", contact["id"], {"slug": "contact"})

    # ───────── 2. 메인 배너 ─────────
    print("== 2. 메인 배너")
    bn = make("banners", {"title_ko": "배너" + TAG, "title_en": "", "desc_ko": "설명" + TAG, "btn_ko": "버튼" + TAG, "link": "/projects", "sort": 1, "visible": True, "alt_ko": "시험 사진", "alt_en": ""}, files={"image": ("b.jpg", jpg(), "image/jpeg")})
    s, h, _ = page("/"); check("배너 추가 → 메인 첫 화면", "배너" + TAG in h and "설명" + TAG in h and '>버튼' + TAG in h)
    check("배너 사진·대체 글", re.search(r'<img src="/api/files/banners/' + bn.get("id", "x") + r'/[^"]+" alt="시험 사진"', h))
    s, h, _ = page("/en"); check("영문 제목 없는 배너는 영문 사이트에서 숨김", "배너" + TAG not in h)
    patch("banners", bn["id"], {"start": "2099-01-01 00:00:00.000Z"})
    s, h, _ = page("/"); check("시작일 전이면 숨김", "배너" + TAG not in h)
    patch("banners", bn["id"], {"start": "", "end": "2000-01-01 00:00:00.000Z"})
    s, h, _ = page("/"); check("종료일 지나면 숨김", "배너" + TAG not in h)
    patch("banners", bn["id"], {"end": "", "visible": False})
    s, h, _ = page("/"); check("노출 끄면 숨김", "배너" + TAG not in h)
    patch("banners", bn["id"], {"visible": True})
    hero = first("main_sections", "key='hero'")
    patch("main_sections", hero["id"], {"settings": {**(hero.get("settings") or {}), "interval": 8}})
    s, h, _ = page("/"); check("넘김 간격 → 화면 data-interval", 'data-interval="8"' in h)
    check("배너 2장 이상이면 정지·이전·다음 버튼", 'class="pp"' in h and 'class="prev"' in h)

    # ───────── 3. 메인 화면 구성 ─────────
    print("== 3. 메인 화면 구성")
    secs = api("GET", "main_sections", q="?perPage=50&sort=sort")[1]["items"]
    byk = {x["key"]: x for x in secs}
    s, h, _ = page("/")
    order = [k for k in ["s-news", "s-biz", "s-who", "s-about", "s-cases", "s-quick", "s-inq"] if k in h]
    check("새소식 카드가 첫 화면 바로 다음", h.find('class="visual"') < h.find('id="s-news"') < h.find('id="s-biz"'))
    patch("main_sections", byk["news"]["id"], {"sort": 95})
    s, h, _ = page("/"); check("순서 바꾸면 화면 순서도 바뀜", h.find('id="s-cases"') < h.find('id="s-news"'))
    patch("main_sections", byk["biz"]["id"], {"visible": False})
    s, h, _ = page("/"); check("영역 숨기면 빠짐", 'id="s-biz"' not in h)
    st = dict(byk["who"]["settings"]); st["title_ko"] = "발주처" + TAG
    patch("main_sections", byk["who"]["id"], {"settings": st})
    s, h, _ = page("/"); check("영역 제목 바꾸면 반영", "발주처" + TAG in h)
    sq = dict(byk["quick"]["settings"]); sq["items"] = sq["items"] + [{"ko": "바로" + TAG, "en": "", "url": "/careers/jobs"}]
    patch("main_sections", byk["quick"]["id"], {"settings": sq})
    s, h, _ = page("/"); check("바로가기 추가", f'href="/careers/jobs">바로{TAG}' in h)
    s, h, _ = page("/en"); check("영문 이름 없는 바로가기는 영문에서 숨김", "바로" + TAG not in h)
    sq2 = dict(sq); sq2["items"] = sq["items"] + [{"ko": "나쁜" + TAG, "en": "", "url": "javascript:alert(1)"}]
    patch("main_sections", byk["quick"]["id"], {"settings": sq2})
    s, h, _ = page("/"); check("바로가기 주소에 스크립트를 넣어도 링크로 안 나감", "javascript:alert" not in h and "나쁜" + TAG in h)
    # 사업분야 사진 올리기 → 설정에 파일 이름
    s, d = api("PATCH", "main_sections", byk["biz"]["id"], data={}, files={"images+": ("biz.jpg", jpg(), "image/jpeg")})
    newimg = (d.get("images") or [""])[-1]
    sb = dict(byk["biz"]["settings"]); sb["items"] = [dict(sb["items"][0], img=newimg)] + sb["items"][1:]
    patch("main_sections", byk["biz"]["id"], {"settings": sb, "visible": True})
    s, h, _ = page("/"); check("사업분야 사진 바꾸면 올린 사진으로", f"/api/files/main_sections/{byk['biz']['id']}/{newimg}" in h, newimg)
    undo.append(lambda: api("PATCH", "main_sections", byk["biz"]["id"], data={"images-": [newimg]}))
    vid = byk["video"]
    patch("main_sections", vid["id"], {"visible": True, "settings": {"youtube": "https://youtu.be/dQw4w9WgXcQ"}})
    s, h, _ = page("/"); check("홍보영상 주소 넣고 켜면 메인에 영상", "youtube-nocookie.com/embed/dQw4w9WgXcQ" in h)
    s, h, _ = page("/pr/video"); check("홍보센터 › 홍보영상에도 같은 영상", "embed/dQw4w9WgXcQ" in h)
    gate = byk["gate"]
    s, h, _ = page("/"); check("첫 화면 계열사 선택 설정 → 화면 스크립트", "window.KF_GATE" in h and "/assets/gate.js" in h)
    s, h, _ = page("/company/ceo"); check("계열사 선택은 메인에서만", "KF_GATE" not in h)

    # ───────── 4. 소식 ─────────
    print("== 4. 소식·보도자료")
    n1 = make("news", {"cat": "새소식", "title_ko": "소식" + TAG, "title_en": "", "body_ko": '<p>본문' + TAG + '</p><script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">링크</a><iframe src="https://evil.example/"></iframe>', "status": "게시", "publish_at": "2026-12-15 00:00:00.000Z", "pinned": True, "image_alt": "시험 대표 사진"},
              files={"image": ("n.jpg", jpg(), "image/jpeg"), "attachments": ("자료.pdf", pdf(), "application/pdf")})
    s, h, _ = page("/"); check("새 소식 → 메인 새소식 카드(대표 사진·제목·링크)", f'href="/pr/news/{n1.get("id")}"' in h and "소식" + TAG in h and 'alt="시험 대표 사진"' in h)
    s, h, _ = page("/pr/news"); check("새소식 목록", "소식" + TAG in h)
    s, h, _ = page("/pr/press"); check("보도자료 목록에는 안 나옴", "소식" + TAG not in h)
    s, h, _ = page(f"/pr/news/{n1.get('id')}")
    check("상세 열림 · 본문", s == 200 and "본문" + TAG in h, s)
    body = re.search(r'<div class="ed">([\s\S]*?)</div>\s*\n', h)
    b = body.group(1) if body else h
    check("편집기 글의 스크립트 제거", "<script>alert(1)" not in b)
    check("이벤트 속성(onerror) 제거", "onerror" not in b)
    check("javascript: 주소 제거", "javascript:" not in b)
    check("허용 안 된 iframe 제거", "evil.example" not in b)
    check("첨부 파일 내려받기 링크", re.search(r'href="/api/files/news/[^"]+\.pdf" download', h))
    v0 = api("GET", "news", n1["id"])[1].get("views", 0)
    requests.post(f"{B}/api/site/view", json={"coll": "news", "id": n1["id"]})
    check("조회수 +1", api("GET", "news", n1["id"])[1].get("views", 0) == v0 + 1)
    s, h, _ = page(f"/en/pr/news/{n1.get('id')}"); check("영문 제목 없는 글은 영문 상세 404", s == 404, s)
    s, h, r = page(f"/pr/press/{n1.get('id')}"); check("다른 분류 메뉴 주소로 오면 맞는 메뉴로 이동", s == 301 and r.headers.get("Location", "").endswith(f"/pr/news/{n1.get('id')}"), s)
    n2 = make("news", {"cat": "보도자료", "title_ko": "예약" + TAG, "status": "게시", "publish_at": "2099-01-01 00:00:00.000Z"})
    s, h, _ = page("/pr/press"); check("예약 게시(미래) 글은 목록에 안 보임", "예약" + TAG not in h)
    s, h, _ = page(f"/pr/press/{n2.get('id')}"); check("예약 글 상세 404", s == 404, s)
    patch("news", n2["id"], {"publish_at": "2026-12-01 00:00:00.000Z", "status": "임시저장"})
    s, h, _ = page("/pr/press"); check("임시저장 글은 안 보임", "예약" + TAG not in h)
    patch("news", n2["id"], {"status": "게시"})
    s, h, _ = page("/pr/press"); check("게시로 바꾸면 보도자료 목록에", "예약" + TAG in h)
    s, h, _ = page(f"/pr/news/{n1.get('id')}"); check("이전/다음 글은 같은 메뉴 분류 안에서", "예약" + TAG not in re.search(r'class="prevnext"[\s\S]*?</ul>', h).group(0))
    s, h, _ = page("/pr/news?q=" + requests.utils.quote("소식" + TAG)); check("검색", "소식" + TAG in h and "1</b>" in h)

    # ───────── 5. 실적 ─────────
    print("== 5. 실적")
    w2 = make("works", {"name_ko": "메인실적" + TAG, "name_en": "Main " + TAG, "type": "초고층·복합", "scope": "감리", "year": 2025, "status": "게시", "main": True, "sort": -1, "client": "숨김발주처" + TAG, "client_hidden": True,
                        "task_ko": "과제" + TAG, "work_ko": "수행" + TAG, "result_ko": "결과" + TAG, "image_alt": "실적 사진", "image_alt_en": "Project photo"}, files={"image": ("w.jpg", jpg(), "image/jpeg")})
    s, h, _ = page("/"); check("메인 수행 사례에 보이기 → 메인", "메인실적" + TAG in h and "과제" + TAG in h)
    s, h, _ = page("/projects/highrise"); check("분류 메뉴(초고층)에 나옴", "메인실적" + TAG in h)
    check("발주처 숨김이면 목록에 발주처 안 보임", "숨김발주처" + TAG not in h)
    s, h, _ = page(f"/projects/{w2.get('id')}"); check("상세 · 발주처 숨김", s == 200 and "숨김발주처" + TAG not in h and "결과" + TAG in h, s)
    check("상세에서 실적증명 요청(실적 이름 채워서)", "/projects/certificate?project=" in h)
    s, h, _ = page("/projects?q=" + requests.utils.quote("숨김발주처" + TAG)); check("숨긴 발주처 이름으로는 검색 안 됨", "메인실적" + TAG not in h)
    s, h, _ = page("/projects?q=" + requests.utils.quote("시험발주처" + TAG)); check("보이는 발주처 이름으로 검색", "산업시험" + TAG in h)
    s, h, _ = page("/en/projects"); check("영문 이름 있는 실적은 영문 목록에", "Main " + TAG in h)

    # ───────── 6. 인증·특허·R&D·연혁·임원진 ─────────
    print("== 6. 인증·특허·R&D·연혁·임원진")
    c1 = make("certs", {"cat": "특허", "name_ko": "특허" + TAG, "name_en": "Pat " + TAG, "org": "특허청", "no": "10-" + TAG[-5:], "status": "게시"})
    s, h, _ = page("/rnd/patents"); check("특허 → 연구개발 › 특허", "특허" + TAG in h)
    s, h, _ = page("/company/certs?q=" + requests.utils.quote(TAG)); check("특허 → 인증·수상(전체)에도", "특허" + TAG in h)
    s, h, _ = page("/company/certs?cat=" + requests.utils.quote("인증")); check("인증 탭에서는 빠짐", "특허" + TAG not in h)
    r1 = make("rnd", {"title_ko": "과제" + TAG, "title_en": "", "org": "과기정통부", "state": "수행 중", "start": "2026-01-01 00:00:00.000Z", "summary_ko": "요약" + TAG, "status": "게시"})
    s, h, _ = page("/rnd/projects"); check("R&D 과제 목록·요약", "과제" + TAG in h and "요약" + TAG in h)
    t1 = make("timeline", {"year": 1970, "month": 5, "text_ko": "연혁" + TAG, "text_en": "Hist " + TAG, "status": "게시"})
    t2 = make("timeline", {"year": 2024, "text_ko": "최근" + TAG, "status": "게시"})
    s, h, _ = page("/company/history"); check("연혁 · 연도 구간으로 묶임", "연혁" + TAG in h and "1970 ~ 1999" in h and h.find("최근" + TAG) < h.find("연혁" + TAG))
    s, h, _ = page("/en/company/history"); check("영문 연혁 없는 항목은 영문에서 빠짐", "Hist " + TAG in h and "최근" + TAG not in h)
    ex = make("executives", {"group": "경영진", "name_ko": "임원" + TAG, "name_en": "Exec", "title_ko": "대표" + TAG, "profile_ko": "<p>약력" + TAG + "</p>", "status": "게시", "sort": 1})
    em = next(m for m in api("GET", "menus", q="?perPage=200")[1]["items"] if m["slug"] == "company/executives")
    patch("menus", em["id"], {"visible": True})
    s, h, _ = page("/company/executives"); check("임원진 메뉴 켜면 임원 목록·약력", s == 200 and "임원" + TAG in h and "약력" + TAG in h, s)

    # ───────── 7. 자료실 ─────────
    print("== 7. 자료실")
    d1 = make("downloads", {"cat": "회사소개서", "name_ko": "소개서" + TAG, "name_en": "", "access": "누구나", "status": "게시"}, files={"file_ko": ("profile.pdf", pdf(), "application/pdf")})
    d2 = make("downloads", {"cat": "카탈로그", "name_ko": "요청자료" + TAG, "access": "요청 후 발송", "status": "게시"}, files={"file_ko": ("secret.pdf", pdf(), "application/pdf")})
    s, h, _ = page("/pr/downloads"); check("자료 목록 · 받기 버튼", "소개서" + TAG in h and f'/download/{d1.get("id")}?f=ko' in h)
    check("요청 후 발송 자료는 받기 버튼 대신 요청 양식", "요청자료" + TAG in h and f'/download/{d2.get("id")}' not in h and 'data-coll="inquiries"' in h)
    c0 = api("GET", "downloads", d1["id"])[1].get("download_count") or 0
    s, h, r = page(f"/download/{d1.get('id')}?f=ko"); check("받기 → 파일로 이동 · 받은 횟수 +1", s == 302 and "/api/files/downloads/" in r.headers.get("Location", "") and (api("GET", "downloads", d1["id"])[1].get("download_count") or 0) == c0 + 1, s)
    s, h, _ = page(f"/download/{d2.get('id')}"); check("요청 후 발송 자료는 직접 받기 막힘", s == 404, s)
    s, h, _ = page("/"); check("배너 [회사소개서 받기] → 자료실", 'href="/pr/downloads"' in h)

    # ───────── 8. 채용·입사 지원 ─────────
    print("== 8. 채용·입사 지원")
    j1 = make("jobs", {"title": "채용" + TAG, "part": "설계", "career": "경력 3년 이상", "until_filled": True, "state": "모집 중", "online_apply": True, "body": "<p>업무" + TAG + "</p>", "status": "게시"})
    s, h, _ = page("/careers/jobs"); check("채용공고 목록", "채용" + TAG in h)
    s, h, _ = page(f"/careers/jobs/{j1.get('id')}"); check("상세 · [지원하기] → 입사지원(공고 선택됨)", "업무" + TAG in h and f"/careers/apply?job={j1.get('id')}" in h)
    s, h, _ = page(f"/careers/apply?job={j1.get('id')}"); check("입사지원 양식에 공고 미리 선택", f'value="{j1.get("id")}" selected' in h)
    s, d = (lambda r: (r.status_code, r.json()))(requests.post(f"{B}/api/collections/applications/records", headers=UA, data={"job": j1["id"], "name": "지원자" + TAG, "tel": "010-1111-2222", "email": "a@test.local", "agree": "true", "lang": "ko"}, files={"resume": ("cv.pdf", pdf(), "application/pdf")}))
    check("홈페이지에서 지원서 접수(이력서 첨부)", s == 200, s)
    if s == 200: undo.append(lambda i=d["id"]: api("DELETE", "applications", i))
    check("접수한 지원서 첨부는 비로그인으로 못 받음", requests.get(f"{B}/api/files/applications/{d.get('id')}/{(d.get('resume') or ['x'])[0]}").status_code in (403, 404))
    patch("jobs", j1["id"], {"state": "마감"})
    s, h, _ = page(f"/careers/jobs/{j1.get('id')}"); check("마감하면 [지원하기] 사라짐", "/careers/apply?job=" not in h)
    s, h, _ = page("/en/careers/jobs"); check("영문 공고명 없으면 영문 사이트에서 숨김", "채용" + TAG not in h)
    s, h, _ = page(f"/careers/jobs/{j1.get('id')}"); check("영문 없는 글의 [ENG]는 영문 목록으로 (404 아님)", 'href="/en/careers/jobs" aria-current' not in h and 'lang="en">ENG' in h and 'href="/en/careers/jobs"' in h)
    patch("jobs", j1["id"], {"title_en": "Job " + TAG, "part_en": "Design", "body_en": "<p>Duty " + TAG + "</p>"})
    s, h, _ = page("/en/careers/jobs"); check("영문 공고명 넣으면 영문 목록에 영문으로", "Job " + TAG in h and "채용" + TAG not in h)
    s, h, _ = page(f"/en/careers/jobs/{j1.get('id')}"); check("영문 상세 = 영문 내용·부문", "Duty " + TAG in h and ">Design<" in h)

    # ───────── 9. 팝업 ─────────
    print("== 9. 팝업")
    pp = make("popups", {"title": "팝업" + TAG, "kind": "글", "head_ko": "팝업제목" + TAG, "body_ko": "내용", "pos": 8, "width": 333, "show_pc": True, "show_mo": False, "pages": "메인 화면만", "close_opt": "7일 동안 보지 않기", "visible": True, "sort": 1})
    s, h, _ = page("/"); check("팝업 → 메인 · 위치·크기·닫기 옵션", "팝업제목" + TAG in h and "grid-row:3;grid-column:3;width:333px" in h and 'data-hide="7"' in h)
    s, h, _ = page("/company/ceo"); check("메인 화면만 → 하위 페이지엔 없음", "팝업제목" + TAG not in h)
    s, h, _ = page("/", MO); check("모바일 표시 끄면 휴대폰에서 안 뜸", "팝업제목" + TAG not in h)
    patch("popups", pp["id"], {"pages": "모든 페이지"})
    s, h, _ = page("/company/ceo"); check("모든 페이지 → 하위 페이지에도", "팝업제목" + TAG in h)
    s, h, _ = page("/en"); check("영문 제목 없는 글 팝업은 영문 사이트에서 안 뜸", "팝업제목" + TAG not in h)
    patch("popups", pp["id"], {"end": "2000-01-01 00:00:00.000Z"})
    s, h, _ = page("/"); check("기간 지나면 안 뜸", "팝업제목" + TAG not in h)

    # ───────── 10. 회사 정보·문구·검색 노출·페이지 편집 ─────────
    print("== 10. 회사 정보·다국어 문구·검색 노출·페이지 편집")
    ss = first("site_settings", "id!=''")
    patch("site_settings", ss["id"], {"tel": "02-0000-" + TAG[-4:], "privacy_ko": "<h2>처리방침" + TAG + "</h2><script>x</script>", "family": [{"name": "패밀리" + TAG, "url": "https://example.org/"}], "sns": [{"name": "블로그" + TAG, "url": "https://blog.example/"}]})
    s, h, _ = page("/"); check("대표 전화 → 바닥글·하단 버튼·문의 영역", h.count("02-0000-" + TAG[-4:]) >= 2 and "tel:020000" in h)
    check("Family Site·SNS → 바닥글", "패밀리" + TAG in h and "블로그" + TAG in h)
    s, h, _ = page("/privacy"); check("개인정보처리방침 = 회사 정보의 글 (스크립트 제거)", "처리방침" + TAG in h and "<script>x" not in h)
    i18 = first("i18n", "key='header.contact'")
    patch("i18n", i18["id"], {"ko": "상담" + TAG})
    s, h, _ = page("/"); check("다국어 문구 고치면 화면 글자 바뀜", 'class="hcta" href="/contact">상담' + TAG in h)
    sp = first("seo_pages", "path='/company/ceo'")
    if sp: patch("seo_pages", sp["id"], {"title": "제목" + TAG, "description": "설명" + TAG})
    else: sp = make("seo_pages", {"label": "인사말", "path": "/company/ceo", "title": "제목" + TAG, "description": "설명" + TAG})
    s, h, _ = page("/company/ceo"); check("검색 노출 › 페이지별 제목·설명 → <title>·description", f"<title>제목{TAG}</title>" in h and f'content="설명{TAG}"' in h)
    seo = first("seo_site", "id!=''")
    patch("seo_site", seo["id"], {"site_url": "https://test" + TAG[-4:] + ".example", "naver": "NV" + TAG})
    s, h, _ = page("/company/ceo"); check("사이트 주소 → canonical·hreflang", f'rel="canonical" href="https://test{TAG[-4:]}.example/company/ceo"' in h and f'hreflang="en" href="https://test{TAG[-4:]}.example/en/company/ceo"' in h)
    check("네이버 확인 코드 → meta", f'name="naver-site-verification" content="NV{TAG}"' in h)
    patch("seo_site", seo["id"], {"head_extra": f'<meta name="x-t" content="H{TAG}"><script src="https://www.googletagmanager.com/gtag/js?id=G-{TAG[-4:]}"></script><script>window.dl{TAG[-4:]}=1</script><script src="https://evil.example/x.js"></script><iframe src="https://evil.example/"></iframe><div onclick="x">d</div>'})
    s, h, _ = page("/company/ceo")
    check("head 추가 코드: meta·허용된 분석 스크립트·인라인 스크립트는 들어감", f'content="H{TAG}"' in h and f"gtag/js?id=G-{TAG[-4:]}" in h and f"window.dl{TAG[-4:]}=1" in h)
    check("head 추가 코드: 허용 안 된 주소 스크립트·iframe·그 밖의 태그는 빠짐", "evil.example" not in h and 'onclick="x"' not in h)
    sm = requests.get(f"{B}/sitemap.xml").text
    check("sitemap.xml 에 사이트 주소·메뉴 주소", f"https://test{TAG[-4:]}.example/company/ceo" in sm)
    check("sitemap.xml 에 기능 화면 메뉴(오시는 길·사업 문의)도", "/company/location<" in sm and "/contact<" in sm)
    ceo = first("pages", "slug='company/ceo'")
    live0 = ceo["live"]
    dr = json.loads(json.dumps(live0)); dr[0]["h"]["ko"] = "임시" + TAG
    patch("pages", ceo["id"], {"draft": dr})
    s, h, _ = page("/company/ceo"); check("페이지 임시저장은 홈페이지에 안 보임", "임시" + TAG not in h)
    patch("pages", ceo["id"], {"live": dr, "published": "2026-12-16 01:00:00.000Z"})
    s, h, _ = page("/company/ceo"); check("게시하면 홈페이지에 반영", "임시" + TAG in h)

    s, h, _ = page("/business/design"); check("설계: 카드 목록(업무 분야·번호 붙은 절차)·실적 카드(설계 실적 자동)", 'class="cards-g' in h and '<ol class="cards-g' in h and 'class="blk b-works' in h and h.count('class="wk"') >= 3)
    check("머리글 하위메뉴는 1단 메뉴 위치에 맞춰 정렬(site.js megaAlign)", "megaAlign" in requests.get(B + "/assets/site.js").text)
    s, h, _ = page("/company/ci"); check("CI: 로고 설명(페이지 편집)·로고 파일·색상 HEX/RGB/CSS 변수·글꼴", "심볼" in h and "/assets/img/logo_a.png" in h and "#187EC3" in h and "24, 126, 195" in h and "var(--navy)" in h and "Pretendard" in h)
    s, h, _ = page("/en/company/ci"); check("CI 영문", "Colors" in h and "Typography" in h)
    check("CI 심볼·로고 그림 파일", all(requests.get(B + u).status_code == 200 for u in ["/assets/img/ci_symbol.png", "/assets/img/logo_a.png", "/assets/img/logo_w.png"]))
    mn = first("menus", "slug='company/ci'")
    patch("menus", mn["id"], {"name_ko": "씨아이" + TAG})
    s, h, _ = page("/company/certs"); check("메뉴 이름 고치면 바로 반영 (기억해 둔 메뉴 새로 읽음)", "씨아이" + TAG in h)

    # ───────── 11. 홈페이지 양식 → 접수함 ─────────
    print("== 11. 홈페이지 양식 → 접수함")
    ss2 = api("GET", "site_settings", ss["id"])[1]
    patch("site_settings", ss["id"], {"spam": {**(ss2.get("spam") or {}), "per_hour": 0}})
    post = lambda coll, data: requests.post(f"{B}/api/collections/{coll}/records", headers=UA, data=data)
    r = post("inquiries", {"org": "기관" + TAG, "name": "홍길동", "tel": "010-0000-0000", "field": "감리", "message": "문의" + TAG, "agree": "true", "lang": "ko", "source": "/contact"})
    check("사업 문의 접수", r.status_code == 200, r.status_code)
    if r.status_code == 200:
        rid = r.json()["id"]; undo.append(lambda i=rid: api("DELETE", "inquiries", i))
        got = api("GET", "inquiries", rid)[1]
        check("접수함에 들어옴 · 분야로 담당 본부 자동 배정 · 상태 신규", got.get("status") == "신규" and got.get("dept") == "감리사업본부", f'{got.get("status")} {got.get("dept")}')
    check("동의 안 하면 접수 안 됨", post("inquiries", {"org": "x", "name": "x", "tel": "1", "agree": "false"}).status_code != 200)
    check("상태를 넣어 보내면 거절", post("inquiries", {"org": "x", "name": "x", "tel": "1", "agree": "true", "status": "완료"}).status_code != 200)
    check("숨은 칸(website) 채우면 스팸으로 거절", post("inquiries", {"org": "x", "name": "x", "tel": "1", "agree": "true", "website": "http://spam"}).status_code == 400)
    check("비로그인은 접수 목록을 못 봄", requests.get(f"{B}/api/collections/inquiries/records").json().get("totalItems", 0) == 0)
    r = post("certreqs", {"org": "기관", "name": "홍", "tel": "1", "email": "c@test.local", "project": "실적" + TAG, "agree": "true", "lang": "ko"})
    check("실적증명 요청 접수", r.status_code == 200, r.status_code)
    if r.status_code == 200: undo.append(lambda i=r.json()["id"]: api("DELETE", "certreqs", i))
    s, h, _ = page("/projects/certificate?project=" + requests.utils.quote("롯데<b>")); check("실적증명 양식: 주소의 실적 이름 미리 채움(글자 이스케이프)", 'value="롯데&lt;b&gt;"' in h)

    # ───────── 12. 접속 통계 ─────────
    print("== 12. 접속 통계")
    sid = "st" + uuid.uuid4().hex[:10]
    requests.post(f"{B}/api/site/hit", headers=UA, json={"path": "/company/ceo", "ref": "https://search.naver.com/?query=" + requests.utils.quote("한방유비스"), "sid": sid, "lang": "ko"})
    import sqlite3, pathlib  # 접속 기록은 관리자 API로도 목록을 못 봄(통계만) → DB에서 직접 확인
    db = sqlite3.connect(pathlib.Path(__file__).resolve().parents[1] / "pb_data" / "data.db")
    v = db.execute("select path, src, keyword from visits where sid = ?", (sid,)).fetchone()
    check("페이지 열림 기록 · 들어온 곳·검색어", v == ("/company/ceo", "네이버 검색", "한방유비스"), v)
    undo.append(lambda: (db.execute("delete from visits where sid = ?", (sid,)), db.commit()))

    # ───────── 13. 안전·오류 처리 ─────────
    print("== 13. 안전·오류 처리")
    s, h, _ = page("/assets/..%2f..%2fpb_data/data.db"); check("화면 파일 주소로 상위 폴더(DB) 못 읽음", s in (400, 404) and "SQLite" not in h, s)
    s, h, _ = page("/assets/../pb_hooks/web_core.js"); check("화면 파일 주소로 서버 코드 못 읽음", "findRecordsByFilter" not in h, s)
    s, h, _ = page("/pr/news?q=" + requests.utils.quote("' || 1=1 || '")); check("검색어로 필터 조작 안 됨(0건)", s == 200 and "소식" + TAG not in h, s)
    s, h, _ = page("/pr/news?q=" + requests.utils.quote('"><script>alert(9)</script>')); check("검색어 화면에 그대로 안 나옴(이스케이프)", "<script>alert(9)" not in h)
    s, h, _ = page("/company/" + requests.utils.quote("<script>x</script>")); check("이상한 주소 → 404, 주소 글자 이스케이프", s == 404 and "<script>x" not in h, s)
    s, h, _ = page("/pr/news/abc"); check("잘못된 글 번호 → 404", s == 404, s)
    s, h, _ = page("/pr/news?page=99999"); check("없는 쪽 번호 → 빈 목록(오류 아님)", s == 200, s)
    s, h, _ = page("/pr/news?page=-3"); check("음수 쪽 번호 → 1쪽", s == 200, s)
    s, h, _ = page("/company/ceo/"); check("끝에 / 붙어도 열림", s == 200, s)
    s, h, _ = page("/en/"); check("/en/ 열림", s == 200, s)
    r = requests.head(B + "/company/ceo", headers=UA); check("HEAD 요청", r.status_code in (200, 405), r.status_code)
    s, h, _ = page("/api/collections/users/records"); check("관리자 계정 목록은 비로그인 불가", '"email"' not in h)
    s, h, _ = page("/_/"); check("PocketBase 기본 관리 화면 주소는 그대로", s in (200, 301, 302, 307), s)
    for p in ["/", "/company/ceo", "/pr/news"]:
        s, h, _ = page(p)
        check(f"{p}: lang·skip 링크·main·h1 하나", '<html lang="ko">' in h and 'class="skip"' in h and '<main id="main"' in h and len(re.findall(r"<h1[ >]", h)) == 1, len(re.findall(r"<h1[ >]", h)))

    # ───────── 14. 속도 ─────────
    print("== 14. 응답 속도 (서버에서 화면 만드는 시간)")
    worst = []
    for _ in range(30): requests.get(B + "/company/org", headers=UA)  # 스크립트 엔진 여러 개가 화면 코드를 처음 읽는 시간은 빼고 잼
    for p in ["/", "/en", "/company/ceo", "/company/history", "/projects", "/pr/news", "/pr/downloads", "/careers/apply", "/contact", "/sitemap"]:
        ts = []
        for _ in range(9):
            t = time.perf_counter(); requests.get(B + p, headers=UA); ts.append((time.perf_counter() - t) * 1000)
        ts.sort(); worst.append((p, ts[4]))
    for p, ms in worst: print(f"       {p:<18} {ms:6.0f} ms (중앙값)")
    check("모든 화면 중앙값 300ms 안", all(ms < 300 for _, ms in worst), max(ms for _, ms in worst))
finally:
    for f in reversed(undo):
        try: f()
        except Exception as e: print("     되돌리기 실패", e)
    print(f"\n{ok}개 통과, {fail}개 실패")
