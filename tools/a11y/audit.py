"""시안 접근성 자동 검사 (axe-core, WCAG 2.1 A·AA = KWCAG 2.2 기반)
사용: py -3.10 audit.py [파일 …]
"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

D = pathlib.Path(__file__).resolve().parents[2] / "시안"
AXE = (pathlib.Path(__file__).parent / "node_modules/axe-core/axe.min.js").read_text(encoding="utf-8")
FILES = sys.argv[1:] or ["A_기업정통형.html", "B_프로젝트형.html", "C_프로젝트하이라이트형.html", "D_라이프사이클형.html"]
RUN = """async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] } });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, ex: v.nodes.slice(0, 4).map(x => x.target.join(' ') + ' :: ' + (x.failureSummary || '').split('\\n').slice(1, 3).join(' / ')) })); }"""

total = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for f in FILES:
        for name, vp, q in [("PC", (1440, 900), "?gate=0"), ("폰", (390, 844), "?gate=0"), ("PC 영문", (1440, 900), "?gate=0&lang=en"), ("첫 화면 선택", (1440, 900), "?gate=1")]:
            pg = b.new_page(viewport={"width": vp[0], "height": vp[1]})
            pg.goto((D / f).as_uri() + q); pg.wait_for_timeout(500)
            pg.evaluate("async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,40))}scrollTo(0,0)}"); pg.wait_for_timeout(700)
            pg.add_script_tag(content=AXE)
            vs = pg.evaluate(RUN)
            key = f"{f} [{name}]"; total[key] = vs
            print(f"== {key}: 위반 {len(vs)}종 {sum(v['n'] for v in vs)}곳")
            for v in vs:
                print(f"   - {v['id']} ({v['impact']}) {v['n']}곳: {v['help']}")
                for e in v["ex"][:2]: print("        ", e[:220])
            pg.close()
(pathlib.Path(__file__).parent / "result.json").write_text(json.dumps(total, ensure_ascii=False, indent=1), encoding="utf-8")
