/// <reference path="../pb_data/types.d.ts" />
// 기존 관리자(kfubis.com/admin)에 있던 기능을 개편 관리자에도 (12/01 기존 관리자 둘러보기 결과)
// - 연혁 관리(timeline): 연도·월·국문·영문 — 기존 "연혁 관리"
// - 약관 설정: 이용약관·개인정보처리방침, 개인정보 보호책임자, 발신 메일, SNS 채널, 스팸 막기(금지어·차단 IP)
// - 사이트 기본설정: 부제·사이트 설명·키워드·추가 머리 태그(최고 관리자만)
// - 사이트맵 설정: 페이지별 우선순위·갱신 주기·제외
// - 방문 통계: 기기·브라우저·OS·시간대·검색어·들어온 사이트 (IP는 저장 안 함)
// - 소식: 행사 날짜, 조회수 / 실적: 규모, 위치
const TOP = "@request.auth.role.locked = true";
const LV = (k, n) => `@request.auth.role.perms.${k} >= ${n}`;

migrate((app) => {
  const k = "timeline";
  app.save(new Collection({
    name: "timeline", type: "base",
    listRule: `${TOP} || ${LV(k, 1)} || status = '게시'`, viewRule: `${TOP} || ${LV(k, 1)} || status = '게시'`,
    createRule: `${TOP} || ${LV(k, 3)} || (${LV(k, 2)} && @request.body.status != '게시')`,
    updateRule: `${TOP} || ${LV(k, 3)} || (${LV(k, 2)} && @request.body.status != '게시')`,
    deleteRule: `${TOP} || ${LV(k, 3)}`,
    fields: [
      { name: "era", type: "select", maxSelect: 1, values: ["2020 ~", "2010 ~ 2019", "2000 ~ 2009", "1970 ~ 1999", "1947 ~ 1969"] }, // 연도로 자동
      { name: "year", type: "number", required: true, onlyInt: true, min: 1900, max: 2100 },
      { name: "month", type: "number", onlyInt: true, min: 0, max: 12 },
      { name: "text_ko", type: "text", required: true, max: 300, presentable: true },
      { name: "text_en", type: "text", max: 400 },
      { name: "photo", type: "file", maxSelect: 1, maxSize: 15728640, mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["400x300", "1200x0"] },
      { name: "highlight", type: "bool" }, // 사진과 함께 크게 보이기
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["임시저장", "게시"] },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_timeline_year ON timeline (year)"],
  }));

  // 스팸 막기 — 같은 IP 접수 횟수 세기용 (하루 뒤 지움, 관리자도 못 봄)
  app.save(new Collection({ name: "form_hits", type: "base", listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [{ name: "ip", type: "text", max: 64 }, { name: "coll", type: "text", max: 30 }, { name: "created", type: "autodate", onCreate: true, onUpdate: false }],
    indexes: ["CREATE INDEX idx_form_hits ON form_hits (ip, created)"] }));

  const st = app.findCollectionByNameOrId("site_settings");
  st.fields.add(new EditorField({ name: "terms_ko", maxSize: 500000 }));
  st.fields.add(new EditorField({ name: "terms_en", maxSize: 500000 }));
  st.fields.add(new EditorField({ name: "privacy_ko", maxSize: 500000 }));
  st.fields.add(new EditorField({ name: "privacy_en", maxSize: 500000 }));
  st.fields.add(new TextField({ name: "privacy_officer", max: 100 }));
  st.fields.add(new TextField({ name: "privacy_email", max: 200 }));
  st.fields.add(new TextField({ name: "mail_from_name", max: 100 }));
  st.fields.add(new TextField({ name: "mail_from", max: 200 }));
  st.fields.add(new JSONField({ name: "sns", maxSize: 5000 }));   // [{name, url}]
  st.fields.add(new JSONField({ name: "spam", maxSize: 20000 }));  // {deny_words, deny_ips, per_hour}
  app.save(st);
  const s = app.findFirstRecordByFilter("site_settings", "id != ''");
  s.set("spam", { deny_words: "", deny_ips: "", per_hour: 5 });
  s.set("sns", []);
  app.save(s);

  const seo = app.findCollectionByNameOrId("seo_site");
  seo.fields.add(new TextField({ name: "subtitle", max: 100 }));
  seo.fields.add(new TextField({ name: "description", max: 300 }));
  seo.fields.add(new TextField({ name: "description_en", max: 300 }));
  seo.fields.add(new TextField({ name: "keywords", max: 300 }));
  seo.fields.add(new TextField({ name: "head_extra", max: 10000 })); // 분석·인증용 태그 — 최고 관리자만
  seo.updateRule = `${TOP} || (${LV("seo", 2)} && @request.body.head_extra:isset = false)`;
  app.save(seo);

  const sp = app.findCollectionByNameOrId("seo_pages");
  sp.fields.add(new NumberField({ name: "priority", min: 0, max: 1 }));
  sp.fields.add(new SelectField({ name: "changefreq", maxSelect: 1, values: ["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"] }));
  sp.fields.add(new BoolField({ name: "no_sitemap" }));
  app.save(sp);

  const v = app.findCollectionByNameOrId("visits");
  for (const n of ["device", "browser", "os", "ref_host", "keyword"]) v.fields.add(new TextField({ name: n, max: n === "keyword" ? 100 : 60 }));
  v.fields.add(new NumberField({ name: "hour", onlyInt: true, min: 0, max: 23 }));
  app.save(v);

  const news = app.findCollectionByNameOrId("news");
  news.fields.add(new DateField({ name: "event_date" }));
  news.fields.add(new NumberField({ name: "views", onlyInt: true, min: 0 }));
  app.save(news);

  const works = app.findCollectionByNameOrId("works");
  works.fields.add(new TextField({ name: "scale", max: 200 }));
  works.fields.add(new TextField({ name: "location", max: 300 }));
  app.save(works);

  try {
    const r = app.findFirstRecordByFilter("roles", "name = '홍보 담당'");
    const p = JSON.parse(r.getString("perms") || "{}"); p.timeline = 3; r.set("perms", p); app.save(r);
  } catch (_) {}
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("timeline")); } catch (_) {}
  try { app.delete(app.findCollectionByNameOrId("form_hits")); } catch (_) {}
  const rm = (c, ns) => { const x = app.findCollectionByNameOrId(c); ns.forEach((n) => x.fields.removeByName(n)); app.save(x); };
  rm("site_settings", ["terms_ko", "terms_en", "privacy_ko", "privacy_en", "privacy_officer", "privacy_email", "mail_from_name", "mail_from", "sns", "spam"]);
  rm("seo_site", ["subtitle", "description", "description_en", "keywords", "head_extra"]);
  rm("seo_pages", ["priority", "changefreq", "no_sitemap"]);
  rm("visits", ["device", "browser", "os", "ref_host", "keyword", "hour"]);
  rm("news", ["event_date", "views"]);
  rm("works", ["scale", "location"]);
});
