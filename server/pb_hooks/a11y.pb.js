/// <reference path="../pb_data/types.d.ts" />
// 웹 접근성 인증(KWCAG 2.2): 게시·노출하는 글에 사진이 있으면 "사진 설명(대체 텍스트)" 필수
// 규칙은 a11y_utils.js (국문 설명은 항상, 영문 제목이 있으면 영문 설명도, 페이지 게시본 블록 사진마다)
onRecordCreateRequest((e) => {
  require(`${__hooks}/a11y_utils.js`).check(e.collection.name, e.record);
  e.next();
}, "works", "news", "rnd", "certs", "timeline", "banners", "popups");

onRecordUpdateRequest((e) => {
  require(`${__hooks}/a11y_utils.js`).check(e.collection.name, e.record);
  e.next();
}, "works", "news", "rnd", "certs", "timeline", "banners", "popups");

onRecordUpdateRequest((e) => {
  const b = e.requestInfo().body || {};
  if (b.live !== undefined) require(`${__hooks}/a11y_utils.js`).checkPage(e.record); // 게시할 때만 (임시저장은 그대로)
  e.next();
}, "pages");
