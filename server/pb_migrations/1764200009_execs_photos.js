/// <reference path="../pb_data/types.d.ts" />
// 기존 홈페이지 내용 옮기기 준비
// - 임원진(executives) 게시판: 사진·이름·직함·소속·약력 (기존 홈페이지 "임원진소개")
// - 소식(news)에 사진 여러 장(photos): 기존 소식은 본문이 사진 위주
const TOP = "@request.auth.role.locked = true";
const LV = (k, n) => `@request.auth.role.perms.${k} >= ${n}`;

migrate((app) => {
  const k = "execs";
  app.save(new Collection({
    name: "executives", type: "base",
    listRule: `${TOP} || ${LV(k, 1)} || status = '게시'`, viewRule: `${TOP} || ${LV(k, 1)} || status = '게시'`,
    createRule: `${TOP} || ${LV(k, 3)} || (${LV(k, 2)} && @request.body.status != '게시')`,
    updateRule: `${TOP} || ${LV(k, 3)} || (${LV(k, 2)} && @request.body.status != '게시')`,
    deleteRule: `${TOP} || ${LV(k, 3)}`,
    fields: [
      { name: "group", type: "select", maxSelect: 1, values: ["경영진", "설계사업본부", "감리사업본부", "방재연구소", "R&D센터", "경영기획본부", "해외지사"] },
      { name: "name_ko", type: "text", required: true, max: 50, presentable: true },
      { name: "name_en", type: "text", max: 100 },
      { name: "title_ko", type: "text", max: 100 },   // 직함 · 소속  예: 전무이사 / 설계사업본부
      { name: "title_en", type: "text", max: 150 },
      { name: "profile_ko", type: "editor", maxSize: 200000 }, // 학력·경력·자격·수상
      { name: "profile_en", type: "editor", maxSize: 200000 },
      { name: "photo", type: "file", maxSelect: 1, maxSize: 15728640, mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["400x500", "800x0"] },
      { name: "sort", type: "number" },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["임시저장", "게시"] },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  }));

  const news = app.findCollectionByNameOrId("news");
  news.fields.add(new FileField({ name: "photos", maxSelect: 40, maxSize: 15728640, mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"], thumbs: ["400x300", "1200x0"] }));
  app.save(news);

  // 홍보 담당은 임원진도 게시까지
  try {
    const r = app.findFirstRecordByFilter("roles", "name = '홍보 담당'");
    const p = JSON.parse(r.getString("perms") || "{}"); p.execs = 3; r.set("perms", p); app.save(r);
  } catch (_) {}
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("executives")); } catch (_) {}
  const news = app.findCollectionByNameOrId("news"); news.fields.removeByName("photos"); app.save(news);
});
