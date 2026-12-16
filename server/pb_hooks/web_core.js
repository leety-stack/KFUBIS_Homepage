/// <reference path="../pb_data/types.d.ts" />
// 홈페이지(사용자 화면) 공통 — 요청 정보·글자 처리·메뉴·머리글/바닥글 틀
// 모든 내용은 관리자 DB에서 읽음: 메뉴(menus)·회사 정보(site_settings)·검색 노출(seo_*)·다국어 문구(i18n)·팝업(popups)
const I = require(`${__hooks}/web_i18n.js`);

const esc = (s) => String(s === undefined || s === null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
// 관리자 편집기 글(HTML): 스크립트·이벤트 속성·javascript: 주소 제거 (관리자만 쓰지만 계정 도용 대비)
// 주소 값이 스크립트인지: 문자 참조(&#x61; &colon;)를 풀고 공백·제어 문자를 뺀 뒤 판단 (브라우저가 그렇게 읽음)
const decodeEnt = (v) => String(v).replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);?/g, (_, d) => String.fromCharCode(+d))
  .replace(/&colon;/gi, ":").replace(/&tab;/gi, "\t").replace(/&newline;/gi, "\n").replace(/&lpar;/gi, "(").replace(/&rpar;/gi, ")");
const badUrl = (v) => { // 붙여 넣은 사진(data:image png·jpg·gif·webp)은 둠, svg는 스크립트가 들어갈 수 있어 막음
  const u = decodeEnt(v).replace(/[\x00-\x20]+/g, "");
  return /^(javascript|vbscript|data):/i.test(u) && !/^data:image\/(png|jpe?g|gif|webp)[;,]/i.test(u);
};
const URL_ATTR = /^(href|src|xlink:href|action|formaction|background|poster|srcset|data)$/i;
const cleanTag = (tag) => tag.replace(/([\s/"'])([^\s/>"'=]+)(\s*=\s*("[^"]*"|'[^']*'|[^\s>]*))?/g, (all, pre, name, eqv, val) => {
  if (/^on/i.test(name) || /^(srcdoc|formaction)$/i.test(name)) return pre; // 이벤트 속성
  const v = val ? val.replace(/^["']|["']$/g, "") : "";
  if (URL_ATTR.test(name) && badUrl(v)) return `${pre}${name}="#"`;
  if (/^style$/i.test(name) && /javascript|expression\s*\(|behavior|-moz-binding/i.test(decodeEnt(v))) return pre;
  return all;
});
const clean = (h) => String(h || "")
  .replace(/<(script|style|object|embed|form|textarea|select|template|noscript)[\s\S]*?<\/\1\s*>/gi, "")
  .replace(/<\/?(script|style|object|embed|link|meta|base|form|input|button|textarea|select|template|noscript|frame|frameset|applet)\b[^>]*>/gi, "")
  .replace(/<iframe\b(?![^>]*src\s*=\s*["']https:\/\/(www\.)?(youtube(-nocookie)?\.com|player\.vimeo\.com)\/)[^>]*>[\s\S]*?<\/iframe>/gi, "")
  .replace(/<[a-z][a-z0-9:-]*\b[^>]*>/gi, cleanTag);
// 검색 노출 "head 추가 코드"(최고 관리자만): meta·link 와 분석 도구 스크립트만 넣음 — 그 밖의 태그·허용 안 된 주소의 스크립트는 뺌
const HEAD_HOSTS = /^https:\/\/(www\.googletagmanager\.com|www\.google-analytics\.com|wcs\.naver\.net|t1\.daumcdn\.net|t1\.kakaocdn\.net|static\.cloudflareinsights\.com)\//i;
const headSafe = (h) => {
  const out = [];
  String(h || "").replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>|<(meta|link)\b[^>]*>/gi, (all, attrs, inner, tag) => {
    if (tag) { if (!/\brel\s*=\s*["']?(import|preload)/i.test(all)) out.push(cleanTag(all)); return ""; }
    const src = (String(attrs).match(/\bsrc\s*=\s*["']([^"']+)["']/i) || [])[1];
    if (src ? HEAD_HOSTS.test(src) && !inner.trim() : !/<\/?[a-z]/i.test(inner)) out.push(all);
    return "";
  });
  return out.join("\n");
};
const json = (r, f) => { try { const s = r.getString(f); return s && s !== "null" ? JSON.parse(s) : null; } catch (_) { return null; } };
const day = (v) => (v ? String(v).slice(0, 10).replace(/-/g, ".") : "");
const fileUrl = (r, name, thumb) => (name ? `/api/files/${r.collection().name}/${r.id}/${encodeURIComponent(name)}${thumb ? "?thumb=" + thumb : ""}` : "");
const list = (coll, filter, sort, limit, offset, params) => { try { return $app.findRecordsByFilter(coll, filter, sort || "", limit || 0, offset || 0, params || {}); } catch (e) { console.log("web list", coll, e); return []; } };
const count = (coll, filter, params) => { try { return list(coll, filter, "", 0, 0, params).length; } catch (_) { return 0; } };
const first = (coll, filter, params) => { try { return $app.findFirstRecordByFilter(coll, filter, params || {}); } catch (_) { return null; } };
const nowStr = () => new Date().toISOString().replace("T", " ");
const isMobileUA = (ua) => /Mobi|iPhone|Android.*Mobile/i.test(String(ua || ""));

// ── 자주 읽는 설정(문구·메뉴·회사 정보·검색 노출 기본값)은 VM마다 기억 ──
// 관리자가 이 컬렉션을 고치면 web.pb.js 가 판 번호(web_ver)를 올림 → 모든 VM이 다음 요청에서 다시 읽음 (안전하게 1분마다도 새로 읽음)
const CACHED = ["i18n", "menus", "site_settings", "seo_site"];
let MEMO = { v: -1, t: 0 };
const ver = () => { try { return Number($app.store().get("web_ver")) || 0; } catch (_) { return 0; } };
const bump = () => { try { $app.store().set("web_ver", ver() + 1); } catch (_) {} };
function memo() {
  const v = ver(), now = Date.now();
  if (MEMO.v !== v || now - MEMO.t > 60000) {
    const dict = {};
    list("i18n", "key != ''").forEach((r) => (dict[r.getString("key")] = { ko: r.getString("ko"), en: r.getString("en") }));
    MEMO = { v, t: now, dict, st: first("site_settings", "id != ''"), seo: first("seo_site", "id != ''"), menus: list("menus", "visible = true", "sort,created") };
  }
  return MEMO;
}

// ── 요청마다 하나: 언어·경로·문구·메뉴 ──
function ctx(e) {
  let path = String(e.request.url.path || "/");
  try { path = decodeURIComponent(path); } catch (_) {}
  let en = false;
  if (path === "/en" || path.indexOf("/en/") === 0) { en = true; path = path.slice(3) || "/"; }
  if (path.length > 1) path = path.replace(/\/+$/, "");
  const lang = en ? "en" : "ko";
  const q = (k) => String(e.request.url.query().get(k) || "");
  const c = { e, en, lang, path, q, base: en ? "/en" : "", ua: e.request.userAgent ? e.request.userAgent() : "" };
  // 관리자가 넣은 주소: 바깥 주소는 그대로, 홈페이지 주소는 영문이면 /en 붙임, 스크립트 주소는 막음
  c.url = (p) => (badUrl(p || "") ? "#" : /^(https?:|mailto:|tel:|#)/.test(p || "") ? p : (c.base + (p === "/" && en ? "" : p || "/")) || "/");
  // 다른 언어 주소. 상세 글에 영문이 없으면 화면이 c.altEn(영문 목록)을 정해 둠 → [ENG]가 404로 가지 않게
  c.alt = (toEn) => (toEn && c.altEn ? c.altEn : (toEn ? "/en" : "") + (path === "/" ? (toEn ? "" : "/") : path) || "/");

  // 다국어 문구
  const M = memo();
  const dict = M.dict;
  c.T = (k, vars) => {
    const d = I.DEF[k] || ["", k, k], v = dict[k] || {};
    let s = en ? (v.en || d[2] || v.ko || d[1]) : (v.ko || d[1]);
    if (vars) for (const n in vars) s = s.split("{" + n + "}").join(String(vars[n]));
    return s;
  };
  c.V = (v) => (en ? I.EN[v] || v : v); // 선택 값 영문 표시
  c.L = (r, f) => (en ? r.getString(f + "_en") || "" : r.getString(f + "_ko")); // 국/영문 칸
  c.LL = (o) => (o ? (en ? o.en || o.ko || "" : o.ko || "") : ""); // {ko,en}

  // 회사 정보·검색 노출 기본값
  c.st = M.st;
  c.seo = M.seo;
  c.S = (f) => (c.st ? c.st.getString(f) : "");

  // 메뉴 (보이기 켠 것, 영문 사이트는 영문 이름 있는 것만)
  const ms = M.menus.filter((m) => !en || m.getString("name_en"));
  const byId = {}; ms.forEach((m) => (byId[m.id] = m));
  c.tops = ms.filter((m) => !m.getString("parent"));
  c.kids = (m) => ms.filter((x) => x.getString("parent") === m.id);
  c.bySlug = {}; ms.forEach((m) => { const s = m.getString("slug").replace(/^\/+|\/+$/g, ""); if (s) c.bySlug[s] = m; });
  c.parentOf = (m) => byId[m.getString("parent")] || null;
  c.name = (m) => (en ? m.getString("name_en") : m.getString("name_ko"));
  c.href = (m) => {
    const t = m.getString("link_type");
    if (t === "url") return badUrl(m.getString("target")) ? "#" : m.getString("target") || "#";
    if (t === "none") { const k = c.kids(m)[0]; return k ? c.href(k) : "#"; }
    return c.url("/" + m.getString("slug").replace(/^\/+/, ""));
  };
  c.nw = (m) => (m.getBool("new_window") ? ' target="_blank" rel="noopener"' : "");
  // 게시판 목록 주소 (상세 글 링크용): 분류가 맞는 메뉴 > 분류 없는 메뉴 > 아무거나
  c.boardMenu = (board, cat) => {
    const all = ms.filter((m) => m.getString("link_type") === "board" && m.getString("target") === board);
    return all.find((m) => cat && m.getString("cat").split(",").map((x) => x.trim()).indexOf(cat) >= 0) || all.find((m) => !m.getString("cat")) || all[0] || null;
  };
  c.boardUrl = (board, cat) => { const m = c.boardMenu(board, cat); return m ? c.url("/" + m.getString("slug")) : c.url("/"); };
  c.appMenu = (app) => ms.find((m) => m.getString("link_type") === "app" && m.getString("target") === app) || null;
  c.appUrl = (app, fallback) => { const m = c.appMenu(app); return m ? c.url("/" + m.getString("slug")) : c.url(fallback || "/"); };
  return c;
}

// ── 페이지 틀 ──
// o: { title, desc, body, main(메인 화면), top(현재 1단 메뉴), img(공유 이미지), status, popupMain }
function page(c, o) {
  const T = c.T, S = c.S;
  const siteName = (c.seo && c.seo.getString("site_name")) || (c.en ? S("name_en") : S("name_ko")) || "한방유비스";
  // 검색 노출: 관리자 "검색 노출 › 페이지별"에 같은 주소가 있으면 그 제목·설명
  const sp = first("seo_pages", "path = {:p}", { p: c.path });
  let title = (sp && (c.en ? sp.getString("title_en") : sp.getString("title"))) || (o.title ? `${o.title} | ${siteName}` : siteName);
  if (o.main && !sp) title = siteName + ((c.seo && c.seo.getString("subtitle")) ? " | " + c.seo.getString("subtitle") : "");
  const desc = (sp && (c.en ? sp.getString("description_en") : sp.getString("description"))) || o.desc || (c.seo ? (c.en ? c.seo.getString("description_en") : c.seo.getString("description")) : "") || "";
  const siteUrl = ((c.seo && c.seo.getString("site_url")) || "").replace(/\/+$/, "");
  const canon = siteUrl + c.url(c.path);
  const og = o.img || (c.seo && c.seo.getString("og_image") ? fileUrl(c.seo, c.seo.getString("og_image"), "1200x630") : "/assets/img/hero_airport.jpg");
  const verify = (name, v) => (!v ? "" : /^\s*</.test(v) ? v : `<meta name="${name}" content="${esc(v)}">`);
  const head = `<!doctype html>
<html lang="${c.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${c.seo && c.seo.getString("keywords") ? `<meta name="keywords" content="${esc(c.seo.getString("keywords"))}">` : ""}
<link rel="canonical" href="${esc(canon)}">
<link rel="alternate" hreflang="ko" href="${esc(siteUrl + c.alt(false))}">
${c.altEn ? "" : `<link rel="alternate" hreflang="en" href="${esc(siteUrl + c.alt(true))}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(siteName)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(/^https?:/.test(og) ? og : siteUrl + og)}"><meta property="og:url" content="${esc(canon)}">
${verify("naver-site-verification", c.seo ? c.seo.getString("naver") : "")}
${verify("google-site-verification", c.seo ? c.seo.getString("google") : "")}
<link rel="icon" href="/assets/img/favicon.png">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<link rel="stylesheet" href="/assets/site.css?v=3">
<link rel="stylesheet" href="/assets/a11y.css?v=1">
${c.seo ? headSafe(c.seo.getString("head_extra")) : ""}
</head>`;
  return head + `
<body class="${o.main ? "home" : "sub"}"${o.main ? ' data-reveal=".head,.biz a,.case>a,.cards>a"' : ' data-reveal=".works>a,.certs>div,.execs>div,.cards>a"'}>
<a class="skip" href="#main">${esc(T("skip"))}</a>
${header(c, o)}
<main id="main" tabindex="-1">
${o.body}
</main>
${footer(c)}
${mobileMenu(c)}
<div class="mcta"><a href="tel:${esc(S("tel").replace(/[^0-9+]/g, ""))}">${c.en ? "Call" : "전화 문의"}</a><a class="p" href="${c.appUrl("inquiry", "/contact")}">${esc(T("header.contact"))}</a></div>
${popups(c, o)}
${o.gate ? `<script>window.KF_GATE=${JSON.stringify(o.gate).replace(/</g, "\\u003c")};</script><script src="/assets/gate.js?v=1" defer></script>` : ""}
<script src="/assets/site.js?v=2" defer></script>
<script src="/assets/motion.js?v=1" defer></script>
</body>
</html>`;
}

function header(c, o) {
  const T = c.T;
  const mobile = isMobileUA(c.ua);
  const tops = c.tops.filter((m) => m.getBool("show_pc"));
  const cur = o.top ? o.top.id : "";
  return `<header class="hd-site" id="hd">
 <div class="wrap hd">
  <a class="logo" href="${c.url("/")}"><img class="d" src="${logo(c, true)}" alt="${esc(c.en ? c.S("name_en") || "Hanbang UBIS" : c.S("name_ko") || "한방유비스(주)")}"><img class="w" src="${logo(c, false)}" alt="${esc(c.en ? c.S("name_en") || "Hanbang UBIS" : c.S("name_ko") || "한방유비스(주)")}"></a>
  <nav aria-label="${c.en ? "Main menu" : "주 메뉴"}" style="flex:1;display:flex;justify-content:center"><ul class="gnb">${tops.map((m) => `<li${m.id === cur ? ' class="on"' : ""}><a href="${esc(c.href(m))}"${c.nw(m)}${m.id === cur ? ' aria-current="true"' : ""}>${esc(c.name(m))}</a></li>`).join("")}</ul></nav>
  <div class="util"><a class="lg" href="${esc(c.alt(false))}" ${!c.en ? 'aria-current="true"' : ""} lang="ko">KOR</a><a class="lg" href="${esc(c.alt(true))}" ${c.en ? 'aria-current="true"' : ""} lang="en">ENG</a><a class="hcta" href="${c.appUrl("inquiry", "/contact")}">${esc(T("header.contact"))}</a><button type="button" class="allmenu" aria-controls="mm" aria-expanded="false"><span class="bar"></span><span class="sr-only">${esc(T("header.menu"))}</span></button></div>
 </div>
 <div class="mega"><div class="in">${tops.map((m) => `<ul>${c.kids(m).filter((k) => k.getBool("show_pc")).map((k) => `<li><a href="${esc(c.href(k))}"${c.nw(k)}>${esc(c.name(k))}</a></li>`).join("")}</ul>`).join("")}</div></div>
</header>`;
}

function mobileMenu(c) {
  const tops = c.tops.filter((m) => m.getBool("show_mo"));
  return `<nav class="mmenu" id="mm" aria-label="${esc(c.T("header.menu"))}">
 <div class="x"><img src="${logo(c, false)}" alt="" style="width:140px"><button type="button">×<span class="sr-only">${esc(c.T("header.close"))}</span></button></div>
 <div class="lgs"><a href="${esc(c.alt(false))}" lang="ko"${!c.en ? ' aria-current="true"' : ""}>KOR</a><a href="${esc(c.alt(true))}" lang="en"${c.en ? ' aria-current="true"' : ""}>ENG</a></div>
 ${tops.map((m) => {
    const ks = c.kids(m).filter((k) => k.getBool("show_mo"));
    if (!ks.length) return `<a class="one" href="${esc(c.href(m))}"${c.nw(m)}>${esc(c.name(m))}</a>`;
    return `<details><summary>${esc(c.name(m))}</summary><ul>${ks.map((k) => `<li><a href="${esc(c.href(k))}"${c.nw(k)}>${esc(c.name(k))}</a></li>`).join("")}</ul></details>`;
  }).join("\n ")}
</nav>`;
}

function logo(c, dark) {
  const f = dark ? "logo_dark" : "logo_light";
  return c.st && c.st.getString(f) ? fileUrl(c.st, c.st.getString(f)) : dark ? "/assets/img/logo_w.png" : "/assets/img/logo_a.png";
}

function footer(c) {
  const T = c.T, S = c.S;
  const fam = (json(c.st, "family") || []).filter((f) => f && f.name).map((f) => (badUrl(f.url || "") ? Object.assign({}, f, { url: "" }) : f));
  const sns = (json(c.st, "sns") || []).filter((x) => x && x.url && !badUrl(x.url));
  const name = c.en ? S("name_en") || S("name_ko") : S("name_ko");
  return `<footer class="ft"><div class="wrap">
 <div class="top"><div><a class="pv" href="${c.url("/privacy")}">${esc(T("footer.privacy"))}</a><a href="${c.url("/terms")}">${esc(T("footer.terms"))}</a><a href="${c.url("/email-policy")}">${esc(T("footer.noemail"))}</a><a href="${c.url("/sitemap")}">${esc(T("footer.sitemap"))}</a></div>
  ${fam.length ? `<form class="fam"><select name="s" aria-label="Family Site ${c.en ? "(opens in a new window)" : "(선택한 사이트는 새 창으로 열림)"}"><option value="">Family Site</option>${fam.map((f) => `<option value="${esc(f.url || "")}"${f.url ? "" : " disabled"}>${esc(f.name)}</option>`).join("")}</select><button type="submit" title="${c.en ? "Open in a new window" : "새 창으로 이동"}">${esc(T("footer.move"))}</button></form>` : ""}</div>
 <img src="${logo(c, true)}" alt="${esc(name)}">
 <p>${esc(name)}${S("ceo") && !c.en ? ` · ${esc(T("footer.ceo"))} ${esc(S("ceo"))}` : ""} · ${esc(c.en ? S("addr_en") || S("addr_ko") : S("addr_ko"))}<br>TEL ${esc(S("tel"))}${S("fax") ? ` · FAX ${esc(S("fax"))}` : ""}${S("email") ? ` · ${esc(S("email"))}` : ""}${S("biz_no") ? ` · ${esc(T("footer.bizno"))} ${esc(S("biz_no"))}` : ""}</p>
 ${sns.length ? `<p class="sns">${sns.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>`).join("")}</p>` : ""}
 <p style="margin-top:10px">COPYRIGHT © KFUBIS. ALL RIGHTS RESERVED.</p>
</div></footer>`;
}

// 팝업: 기간·노출(관리자 "팝업 관리"), 기기별, 메인/모든 페이지/국문/영문
function popups(c, o) {
  const mobile = isMobileUA(c.ua);
  const T = c.T;
  const now = nowStr();
  const ps = list("popups", "visible = true && (start = '' || start <= {:n}) && (end = '' || end >= {:n})", "sort,created", 10, 0, { n: now }).filter((p) => {
    const pg = p.getString("pages") || "메인 화면만";
    if (pg === "메인 화면만" && !o.main) return false;
    if (pg === "국문 사이트만" && c.en) return false;
    if (pg === "영문 사이트만" && !c.en) return false;
    if (mobile ? !p.getBool("show_mo") : !p.getBool("show_pc")) return false;
    if (c.en && !p.getString("head_en") && p.getString("kind") !== "이미지") return false;
    return true;
  });
  if (!ps.length) return "";
  const AREA = ["1/1", "1/2", "1/3", "2/1", "2/2", "2/3", "3/1", "3/2", "3/3"]; // pos 0~8: 위왼쪽 → 아래오른쪽
  const hide = { "오늘 하루 보지 않기": [1, "popup.today"], "7일 동안 보지 않기": [7, "popup.week"], "다시 보지 않기": [-1, "popup.never"] };
  return `<div class="pops">${ps.map((p) => {
    const kind = p.getString("kind") || "글", pos = p.getInt("pos"), w = p.getInt("width") || 360;
    const a = (AREA[pos] || "1/1").split("/");
    const img = (mobile && p.getString("image_mo")) || p.getString("image");
    const alt = c.en ? p.getString("alt_en") || p.getString("alt_ko") : p.getString("alt_ko");
    const head = c.en ? p.getString("head_en") : p.getString("head_ko"), body = c.en ? p.getString("body_en") : p.getString("body_ko");
    const link = p.getString("link");
    const ho = hide[p.getString("close_opt")] || hide["오늘 하루 보지 않기"];
    let inner = "";
    if (kind !== "글" && img) inner += `<img src="${fileUrl(p, img)}" alt="${esc(alt)}">`;
    if (kind !== "이미지") inner += `<div class="pb"><h2>${esc(head || p.getString("title"))}</h2>${body ? `<p>${esc(body)}</p>` : ""}</div>`;
    if (link) inner = `<a href="${esc(c.url(link))}">${inner}</a>`;
    return `<section class="pop" data-id="${p.id}" hidden role="dialog" aria-label="${esc(head || p.getString("title"))}" style="grid-row:${a[0]};grid-column:${a[1]};width:${w}px;justify-self:${a[1] === "1" ? "start" : a[1] === "3" ? "end" : "center"}">${inner}<div class="pf"><button type="button" data-hide="${ho[0]}">${esc(T(ho[1]))}</button><button type="button" data-close>${esc(T("popup.close"))} ×</button></div></section>`;
  }).join("")}</div>`;
}

module.exports = { CACHED, bump, headSafe, esc, clean, badUrl, json, day, fileUrl, list, count, first, nowStr, ctx, page, isMobileUA };
