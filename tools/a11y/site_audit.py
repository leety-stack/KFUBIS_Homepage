"""홈페이지 전체 점검 — 첫 화면부터 링크를 따라 모든 화면을 열어 봄 (개발 서버 127.0.0.1:8095)
- 깨진 링크(4xx·5xx), 웹 접근성 자동 검사(axe, WCAG 2.1 A·AA), 휴대폰 가로 넘침, 깨진 사진, 스크립트 오류
사용: py -3.10 tools/a11y/site_audit.py [최대 화면 수]
"""
import json, pathlib, re, sys
from urllib.parse import urljoin, urlparse
import requests
from playwright.sync_api import sync_playwright

B = "http://127.0.0.1:8095"
MAX = int(sys.argv[1]) if len(sys.argv) > 1 else 400
AXE = (pathlib.Path(__file__).parent / "node_modules/axe-core/axe.min.js").read_text(encoding="utf-8")
RUN = """async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] } });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes.slice(0, 2).map(x => x.target.join(' ')) })); }"""
SKIP = re.compile(r"^/(api|_|download)/|\.(pdf|jpg|png|xml|txt|css|js)$")

# 1) 링크 따라가며 주소 모으기 (HTML만, 같은 사이트만)
seen, queue, status, links_from = set(), ["/", "/en", "/sitemap", "/en/sitemap"], {}, {}
while queue and len(seen) < MAX:
    p = queue.pop(0)
    if p in seen: continue
    seen.add(p)
    r = requests.get(B + p, headers={"User-Agent": "Mozilla/5.0 Chrome/120 audit"}, allow_redirects=False)
    status[p] = r.status_code
    if r.status_code in (301, 302):
        loc = urlparse(urljoin(B + p, r.headers.get("Location", "")))
        if loc.netloc == urlparse(B).netloc and loc.path not in seen: queue.append(loc.path + (("?" + loc.query) if loc.query else ""))
        continue
    if r.status_code != 200 or "text/html" not in r.headers.get("Content-Type", ""): continue
    for href in re.findall(r'href="([^"#]+)"', r.text):
        u = urlparse(urljoin(B + p, href.replace("&amp;", "&")))
        if u.netloc != urlparse(B).netloc: continue
        q = u.path + (("?" + u.query) if u.query else "")
        links_from.setdefault(q, p)
        if SKIP.search(u.path): continue
        if q not in seen and q not in queue: queue.append(q)
# 파일 링크(사진·첨부·자료실)는 응답만 확인
files = [q for q in links_from if SKIP.search(urlparse(q).path) and not q.startswith("/_/")]
for q in files:
    status[q] = requests.get(B + q, allow_redirects=True, stream=True).status_code

bad = {p: s for p, s in status.items() if s >= 400}
pages = [p for p, s in status.items() if s == 200 and not SKIP.search(urlparse(p).path)]
print(f"화면 {len(pages)}개 · 파일 링크 {len(files)}개 · 깨진 링크 {len(bad)}개")
for p, s in bad.items(): print(f"   !! {s} {p}  (링크 있던 화면: {links_from.get(p, '-')})")

# 2) 화면마다 PC·휴대폰으로 열어 검사
issues = 0
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for vn, vp in [("PC", (1440, 900)), ("폰", (390, 844))]:
        ctx = br.new_context(viewport={"width": vp[0], "height": vp[1]}, reduced_motion="reduce")
        ctx.add_init_script("try{sessionStorage.setItem('kf_gate','seen')}catch(e){}")
        for p in pages:
            pg = ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "404" not in m.text else None)
            pg.goto(B + p + ("&" if "?" in p else "?") + "gate=0", wait_until="load")
            pg.evaluate("async()=>{for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,30))}scrollTo(0,0)}"); pg.wait_for_timeout(300)
            pg.add_script_tag(content=AXE); vs = pg.evaluate(RUN)
            over = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            broken = pg.evaluate("[...document.images].filter(i=>i.complete&&i.naturalWidth===0&&!i.closest('[hidden]')).map(i=>i.getAttribute('src'))")
            prob = []
            if vs: prob.append("axe " + ", ".join(f"{v['id']}({v['n']}) {v['ex'][:1]}" for v in vs))
            if over > 1: prob.append(f"가로 넘침 {over}px")
            if broken: prob.append(f"깨진 사진 {broken[:2]}")
            if errs: prob.append(f"스크립트 오류 {errs[:2]}")
            if prob: issues += 1; print(f"   !! [{vn}] {p}: " + " | ".join(prob))
            pg.close()
        ctx.close()
print(f"\n검사한 화면 {len(pages)}개 × PC·폰, 문제 있는 화면 {issues}개, 깨진 링크 {len(bad)}개")
