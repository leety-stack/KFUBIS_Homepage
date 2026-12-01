import pathlib
from playwright.sync_api import sync_playwright
D=pathlib.Path(__file__).resolve().parents[2] / "시안"
AE="()=>{const a=document.activeElement;return (a.className||a.tagName)+'|'+(a.innerText||a.getAttribute('aria-label')||'').trim().slice(0,20)}"
with sync_playwright() as p:
    b=p.chromium.launch()
    for f in ["A_기업정통형","B_프로젝트형","C_프로젝트하이라이트형","D_라이프사이클형"]:
        pg=b.new_page(viewport={"width":1440,"height":900}); pg.goto((D/f"{f}.html").as_uri()+"?gate=0"); pg.wait_for_timeout(400)
        pg.keyboard.press("Tab"); first=pg.evaluate(AE)
        ol=pg.evaluate("()=>getComputedStyle(document.activeElement).outlineStyle+' '+getComputedStyle(document.activeElement).outlineWidth")
        pg.keyboard.press("Enter"); pg.wait_for_timeout(200); after=pg.evaluate("()=>document.activeElement.id||document.activeElement.tagName")
        # 메뉴 Tab 으로 지나가며 하위 메뉴가 보이는지
        pg.goto((D/f"{f}.html").as_uri()+"?gate=0"); pg.wait_for_timeout(300)
        sub=False; outl=[]
        for i in range(12):
            pg.keyboard.press("Tab")
            st=pg.evaluate("()=>{const a=document.activeElement;const cs=getComputedStyle(a);return [cs.outlineStyle!=='none'&&parseFloat(cs.outlineWidth)>=2, !!(a.closest('li')&&a.closest('li').querySelector('.sub')&&getComputedStyle(a.closest('li').querySelector('.sub')).display!=='none') || !!(document.querySelector('.mega')&&getComputedStyle(document.querySelector('.mega')).display!=='none')]}")
            outl.append(st[0]); sub=sub or st[1]
        print(f, "| 첫 Tab:", first, "| 초점 선:", ol, "| Enter →", after, "| 초점 선 보임", f"{sum(outl)}/{len(outl)}", "| 키보드로 하위 메뉴", sub)
        # 첫 화면 계열사 선택: Tab 이 창 안에서만
        pg.goto((D/f"{f}.html").as_uri()+"?gate=1"); pg.wait_for_timeout(600)
        inside=[]
        for i in range(14):
            pg.keyboard.press("Tab"); inside.append(pg.evaluate("()=>!!document.activeElement.closest('.gt')"))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(1300)
        print("   계열사 선택: Tab 14번 모두 창 안", all(inside), "| Esc 뒤 초점", pg.evaluate("()=>document.activeElement.id||document.activeElement.tagName"), "| 창 닫힘", pg.locator(".gt").count()==0)
        pg.close()
