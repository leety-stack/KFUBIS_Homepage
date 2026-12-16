/// <reference path="../pb_data/types.d.ts" />
// 홈페이지(사용자 화면) 주소
//  GET /assets/...      — 화면용 파일(server/web: 스타일·스크립트·기본 그림), 관리자 미리보기는 /api/site/assets/...
//  GET /download/{id}   — 자료실 파일 받기(받은 횟수 +1) ?f=ko|en
//  GET /{경로}, /en/{경로} — 화면 (web_views.js). /api, /_ 등 더 구체적인 주소가 먼저 잡힘
// 다국어 문구 기본값(web_i18n.js)은 관리자 "다국어 문구"에 없는 것만 처음 실행 때 넣음

routerAdd("GET", "/assets/{path...}", $apis.static($os.dirFS(`${__hooks}/../web`), false));
// 관리자 화면 미리보기용 (관리자 주소는 /api 만 PocketBase로 넘김)
routerAdd("GET", "/api/site/assets/{path...}", $apis.static($os.dirFS(`${__hooks}/../web`), false));

routerAdd("GET", "/download/{id}", (e) => {
  const id = String(e.request.pathValue("id") || "");
  const l = e.request.url.query().get("f") === "en" ? "en" : "ko";
  let r;
  try { r = $app.findFirstRecordByFilter("downloads", "id = {:id} && status = '게시' && access != '요청 후 발송'", { id }); } catch (_) { return e.string(404, "Not found"); }
  const f = r.getString("file_" + l) || r.getString("file_ko") || r.getString("file_en");
  if (!f) return e.string(404, "Not found");
  try { $app.db().newQuery("UPDATE downloads SET download_count = COALESCE(download_count, 0) + 1 WHERE id = {:id}").bind({ id }).execute(); } catch (_) {}
  return e.redirect(302, `/api/files/downloads/${r.id}/${encodeURIComponent(f)}?download=1`);
});

routerAdd("GET", "/{path...}", (e) => require(`${__hooks}/web_views.js`).handle(e));

onBootstrap((e) => {
  e.next();
  try {
    const DEF = require(`${__hooks}/web_i18n.js`).DEF;
    const have = {};
    $app.findRecordsByFilter("i18n", "key != ''", "", 0, 0).forEach((r) => (have[r.getString("key")] = 1));
    const col = $app.findCollectionByNameOrId("i18n");
    let n = 0;
    Object.keys(DEF).forEach((k) => {
      if (have[k]) return;
      const r = new Record(col);
      r.set("key", k); r.set("area", DEF[k][0]); r.set("ko", DEF[k][1]); r.set("en", DEF[k][2]);
      $app.save(r); n++;
    });
    if (n) console.log("i18n: 기본 문구", n, "건 추가");
  } catch (err) { console.log("i18n seed", err); }
});

// 문구·메뉴·회사 정보·검색 노출 기본값을 고치면 홈페이지가 기억해 둔 값을 다시 읽게 함 (web_core.js memo)
["i18n", "menus", "site_settings", "seo_site"].forEach((coll) => {
  onRecordAfterCreateSuccess((e) => { require(`${__hooks}/web_core.js`).bump(); e.next(); }, coll);
  onRecordAfterUpdateSuccess((e) => { require(`${__hooks}/web_core.js`).bump(); e.next(); }, coll);
  onRecordAfterDeleteSuccess((e) => { require(`${__hooks}/web_core.js`).bump(); e.next(); }, coll);
});
