/// <reference path="../pb_data/types.d.ts" />
// 홈페이지 내용 채우기(12/16) — 메뉴·칸만 (실제 내용은 server/import/load.py 가 관리자 API로 넣음)
// - 채용공고 영문 칸(title_en·part_en·body_en): 영문 사이트에도 공고가 보이게
// - 메뉴: 회사소개 › CI (기능 화면 "ci"), 인재채용 › 인재상·복리후생 (페이지), 홍보센터 › 관계법령 (페이지), 임원진 보이기
// - 검색 노출 › 페이지별: 새 주소
migrate((app) => {
  const jc = app.findCollectionByNameOrId("jobs");
  if (!jc.fields.getByName("title_en")) jc.fields.add(new TextField({ name: "title_en", max: 300 }));
  if (!jc.fields.getByName("part_en")) jc.fields.add(new TextField({ name: "part_en", max: 200 }));
  if (!jc.fields.getByName("body_en")) jc.fields.add(new EditorField({ name: "body_en" }));
  app.save(jc);

  const mc = app.findCollectionByNameOrId("menus");
  const one = (slug) => { try { return app.findFirstRecordByFilter("menus", "slug = {:s}", { s: slug }); } catch (_) { return null; } };
  const put = (slug, parentSlug, ko, en, type, target, sort) => {
    const p = one(parentSlug);
    if (!p) return;
    let r = one(slug);
    if (!r) { r = new Record(mc); r.set("show_pc", true); r.set("show_mo", true); r.set("visible", true); r.set("new_window", false); r.set("cat", ""); }
    r.set("slug", slug); r.set("parent", p.id); r.set("name_ko", ko); r.set("name_en", en); r.set("link_type", type); r.set("target", target); r.set("sort", sort);
    app.save(r);
  };
  // 같은 1단 메뉴 안 순서: 기존 순서 사이에 끼움
  const sortOf = (slug) => { const r = one(slug); return r ? r.getInt("sort") : 0; };
  put("company/ci", "company", "CI", "CI", "app", "ci", sortOf("company/certs") + 1);
  put("careers/talent", "careers", "인재상·복리후생", "Talent & Benefits", "page", "careers/talent", sortOf("careers/jobs") - 1);
  put("pr/laws", "pr", "관계법령", "Related Laws", "page", "pr/laws", sortOf("pr/video") + 1);
  const ex = one("company/executives");
  if (ex) { ex.set("visible", true); app.save(ex); }

  // CI 화면 위 소개 글 (관리자 "페이지 편집" › company/ci 에서 고침)
  let ci = null;
  try { ci = app.findFirstRecordByFilter("pages", "slug = 'company/ci'"); } catch (_) {}
  if (!ci) {
    ci = new Record(app.findCollectionByNameOrId("pages"));
    const bl = [
      { t: "hero", h: { ko: "CI", en: "Corporate Identity" }, sub: { ko: "회사소개", en: "Company" }, img: "", bg: "" },
      { t: "text", img: "", bg: "", h: { ko: "물과 불이 마주 선 심볼", en: "A symbol where water meets fire" },
        p: { ko: "한방유비스의 심볼은 파란 면과 빨간 면이 서로 마주 보는 모양입니다.\n빨강은 불을, 파랑은 그 불을 다스리는 물과 안전을 뜻하며, 두 면이 맞물려 화재로부터 사람과 공간을 지키는 소방 엔지니어링을 나타냅니다.\n아래의 UBIS는 영문 회사명 Korea Fire Protection UBIS의 이름입니다.",
          en: "The Hanbang UBIS symbol shows a blue shape and a red shape facing each other.\nRed stands for fire and blue for the water and safety that control it; together they express fire protection engineering that keeps people and places safe.\nUBIS below is the name in our English company name, Korea Fire Protection UBIS." } },
    ];
    ci.set("name", "회사소개 › CI"); ci.set("slug", "company/ci"); ci.set("draft", bl); ci.set("live", bl); ci.set("published", new Date().toISOString().replace("T", " "));
    app.save(ci);
  }

  const sp = app.findCollectionByNameOrId("seo_pages");
  [["/company/ci", "CI", "CI"], ["/careers/talent", "인재상·복리후생", "Talent & Benefits"], ["/pr/laws", "관계법령", "Related Laws"]].forEach((x, i) => {
    try { app.findFirstRecordByFilter("seo_pages", "path = {:p}", { p: x[0] }); return; } catch (_) {}
    const r = new Record(sp);
    r.set("label", x[1]); r.set("path", x[0]); r.set("title", `${x[1]} | 한방유비스`); r.set("title_en", `${x[2]} | Hanbang UBIS`); r.set("sort", 900 + i);
    app.save(r);
  });
}, (app) => {
  ["company/ci", "careers/talent", "pr/laws"].forEach((s) => { try { app.delete(app.findFirstRecordByFilter("menus", "slug = {:s}", { s })); } catch (_) {} });
  ["/company/ci", "/careers/talent", "/pr/laws"].forEach((p) => { try { app.delete(app.findFirstRecordByFilter("seo_pages", "path = {:p}", { p })); } catch (_) {} });
  const jc = app.findCollectionByNameOrId("jobs");
  ["title_en", "part_en", "body_en"].forEach((n) => { if (jc.fields.getByName(n)) jc.fields.removeByName(n); });
  app.save(jc);
});
