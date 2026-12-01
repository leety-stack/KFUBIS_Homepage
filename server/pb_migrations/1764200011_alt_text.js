/// <reference path="../pb_data/types.d.ts" />
// 웹 접근성 인증(KWCAG 2.2) — 홈페이지에 나오는 모든 사진에 "사진 설명(대체 텍스트)" 칸
// 게시·노출할 때 사진이 있으면 설명이 있어야 함 (hooks/a11y.pb.js 에서 확인)
const T = (name, max) => new TextField({ name, max: max || 300 });

migrate((app) => {
  const add = (coll, names, max) => { const c = app.findCollectionByNameOrId(coll); names.forEach((n) => c.fields.add(T(n, max))); app.save(c); };
  for (const c of ["works", "news", "rnd", "certs"]) add(c, ["image_alt", "image_alt_en"]);
  add("news", ["photos_alt", "photos_alt_en"]);
  add("timeline", ["photo_alt", "photo_alt_en"]);
  add("banners", ["alt_ko", "alt_en"]);
  add("popups", ["alt_ko", "alt_en"], 2000); // 이미지 팝업은 그림 속 글을 모두 적음

  // 이미 들어 있는 것 채우기 (처음 넣은 표본 · 시험 데이터)
  // 영문 제목이 있으면 영문 설명도 (영문 제목 + " photo")
  const EN = { works: ["name_en", "image_alt_en"], news: ["title_en", "image_alt_en"], rnd: ["title_en", "image_alt_en"], certs: ["name_en", "image_alt_en"], banners: ["title_en", "alt_en"], popups: ["head_en", "alt_en"] };
  const fill = (coll, img, alt, from) => {
    try {
      app.findAllRecords(coll).forEach((r) => {
        if (!r.getString(img)) return;
        let ch = false;
        if (!r.getString(alt)) { r.set(alt, from(r)); ch = true; }
        const en = EN[coll];
        if (en && r.getString(en[0]) && !r.getString(en[1])) { r.set(en[1], r.getString(en[0]) + (coll === "popups" ? "" : " photo")); ch = true; }
        if (ch) app.saveNoValidate(r);
      });
    } catch (_) {}
  };
  fill("works", "image", "image_alt", (r) => r.getString("name_ko") + " 전경");
  fill("news", "image", "image_alt", (r) => r.getString("title_ko") + " 사진");
  fill("rnd", "image", "image_alt", (r) => r.getString("title_ko") + " 대표 이미지");
  fill("certs", "image", "image_alt", (r) => r.getString("name_ko") + " 증서");
  fill("banners", "image", "alt_ko", (r) => r.getString("title_ko") || r.getString("big") || "메인 배너 사진");
  fill("popups", "image", "alt_ko", (r) => [r.getString("head_ko"), r.getString("body_ko")].filter(Boolean).join(" ") || r.getString("title"));
  // 페이지 블록 사진: alt 가 없으면 블록 제목으로
  try {
    app.findAllRecords("pages").forEach((p) => {
      let ch = false;
      for (const k of ["draft", "live"]) {
        const s = p.getString(k); if (!s || s === "null") continue;
        const bl = JSON.parse(s);
        bl.forEach((b) => { if (b.img && !(b.alt && b.alt.ko)) { b.alt = { ko: ((b.h && b.h.ko) || (b.sub && b.sub.ko) || "페이지") + " 사진", en: (b.h && b.h.en) ? b.h.en + " photo" : "" }; ch = true; } });
        p.set(k, bl);
      }
      if (ch) app.saveNoValidate(p);
    });
  } catch (_) {}
}, (app) => {
  const rm = (coll, names) => { const c = app.findCollectionByNameOrId(coll); names.forEach((n) => c.fields.removeByName(n)); app.save(c); };
  for (const c of ["works", "news", "rnd", "certs"]) rm(c, ["image_alt", "image_alt_en"]);
  rm("news", ["photos_alt", "photos_alt_en"]); rm("timeline", ["photo_alt", "photo_alt_en"]);
  rm("banners", ["alt_ko", "alt_en"]); rm("popups", ["alt_ko", "alt_en"]);
});
