/// <reference path="../pb_data/types.d.ts" />
// 기존 관리자에 있던 동작
// - 연혁: 연도로 구간(2020 ~ / 2010 ~ 2019 …) 자동
// - 홈페이지 양식(문의·실적증명·입사 지원) 스팸 막기: 숨은 칸, 금지어, 차단 IP, 같은 IP 시간당 접수 한도
//   (기존 상담 관리 15,000여 건 대부분이 스팸이었음)
// - 소식 조회수: POST /api/site/view {coll: "news", id}

onRecordCreate((e) => {
  const y = e.record.getInt("year");
  e.record.set("era", y >= 2020 ? "2020 ~" : y >= 2010 ? "2010 ~ 2019" : y >= 2000 ? "2000 ~ 2009" : y >= 1970 ? "1970 ~ 1999" : "1947 ~ 1969");
  e.next();
}, "timeline");
onRecordUpdate((e) => {
  const y = e.record.getInt("year");
  e.record.set("era", y >= 2020 ? "2020 ~" : y >= 2010 ? "2010 ~ 2019" : y >= 2000 ? "2000 ~ 2009" : y >= 1970 ? "1970 ~ 1999" : "1947 ~ 1969");
  e.next();
}, "timeline");

onRecordCreateRequest((e) => {
  if (e.auth) return e.next(); // 관리자가 직접 넣는 것은 그대로
  const b = e.requestInfo().body || {};
  const ip = String(e.realIP() || "");
  let sp = { deny_words: "", deny_ips: "", per_hour: 5 };
  try { const s = $app.findFirstRecordByFilter("site_settings", "id != ''").getString("spam"); if (s && s !== "null") sp = Object.assign(sp, JSON.parse(s)); } catch (_) {}
  const reject = (why) => { console.log("spam blocked", e.collection.name, why, ip); throw new BadRequestError("접수할 수 없습니다. 내용을 확인하시거나 전화로 문의해 주세요."); };
  if (String(b.website || "").trim()) reject("hidden field"); // 사람에게는 안 보이는 칸 — 채워져 있으면 자동 프로그램
  const ips = String(sp.deny_ips || "").split(/[\s,]+/).filter(Boolean);
  if (ips.some((x) => ip === x || (x.endsWith("*") && ip.startsWith(x.slice(0, -1))))) reject("deny ip");
  const text = ["message", "name", "org", "project", "purpose", "career", "intro"].map((k) => String(b[k] || "")).join(" ").toLowerCase();
  const words = String(sp.deny_words || "").split(/[\n,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (words.some((w) => text.includes(w))) reject("deny word");
  if ((text.match(/https?:\/\//g) || []).length >= 3) reject("links");
  const lim = Number(sp.per_hour) || 0;
  if (lim > 0 && ip) {
    const since = new Date(Date.now() - 3600e3).toISOString().replace("T", " ");
    let n = 0;
    try { n = $app.countRecords("form_hits", $dbx.and($dbx.hashExp({ ip: ip }), $dbx.exp("created >= {:s}", { s: since }))); } catch (_) {}
    if (n >= lim) reject("rate");
  }
  e.next();
  if (lim > 0 && ip) try { const h = new Record($app.findCollectionByNameOrId("form_hits")); h.set("ip", ip); h.set("coll", e.collection.name); $app.save(h); } catch (_) {}
}, "inquiries", "certreqs", "applications");

routerAdd("POST", "/api/site/view", (e) => {
  const b = e.requestInfo().body || {};
  if (b.coll !== "news") return e.json(400, { message: "지원하지 않는 게시판" });
  try {
    $app.db().newQuery("UPDATE news SET views = COALESCE(views, 0) + 1 WHERE id = {:id} AND status = '게시'").bind({ id: String(b.id || "") }).execute();
  } catch (_) {}
  return e.noContent(204);
});

// 접수 한도 세기용 기록은 하루 지나면 지움
cronAdd("formHitsClean", "15 4 * * *", () => {
  try { $app.db().newQuery("DELETE FROM form_hits WHERE created < {:c}").bind({ c: new Date(Date.now() - 864e5).toISOString().replace("T", " ") }).execute(); } catch (_) {}
});
