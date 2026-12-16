/// <reference path="../pb_data/types.d.ts" />
// 홈페이지 화면 — 메인·하위 페이지(페이지 편집 블록)·게시판·기능 화면(오시는 길·문의·실적증명·입사 지원·홍보영상)·정책 문서
// 주소: /경로 (국문), /en/경로 (영문). 메뉴 관리의 "메뉴 주소"가 그대로 주소가 됨
const W = require(`${__hooks}/web_core.js`);
const { esc, clean, json, day, fileUrl, list, first } = W;

const TOP_IMG = { company: "hero_coast.jpg", business: "p_tower1.jpg", projects: "hero_airport.jpg", rnd: "p_data.jpg", esg: "p_tower3.jpg", pr: "hero_complex.jpg", careers: "p_night.jpg", contact: "p_tower4.jpg" };
const PER = 12;

// ── 자주 쓰는 조각 ──
// 사진 설명(국/영문 칸): 영문 사이트는 영문 설명, 없으면 국문
const altOf = (c, r, f) => (c.en ? r.getString(f + "_en") || r.getString(f) : r.getString(f));
// 메인 구역 머리: 배경 큰 글자 + 제목 + 부제 + (더 보기)
const secHead = (id, bgw, h, more) => `<div class="head"><div>${bgw ? `<span class="bgw" aria-hidden="true" data-t="${esc(bgw)}"></span>` : ""}<h2 class="tit" id="${id}">${esc(h.t)}</h2>${h.s ? `<p class="tit-s">${esc(h.s)}</p>` : ""}</div>${more || ""}</div>`;
const moreLink = (href, label, title) => `<a class="more" href="${esc(href)}">${esc(label)}<span class="sr-only"> — ${esc(title)}</span></a>`;
const emptyBox = (c) => `<div class="empty">${esc(c.T("board.empty"))}</div>`;
// 4자리 년도 (연도만 아는 인증·수상은 1월 1일로 저장)
const yearOf = (v) => String(v || "").slice(0, 4);

function handle(e) {
  const c = W.ctx(e);
  const p = c.path;
  try {
    if (p === "/") return e.html(200, mainView(c));
    const slug = p.slice(1);
    const fixed = { privacy: policyView, terms: policyView, "email-policy": policyView, sitemap: sitemapView };
    const m = c.bySlug[slug];
    if (m) return menuView(c, m);
    const k = slug.lastIndexOf("/");
    if (k > 0) {
      const pm = c.bySlug[slug.slice(0, k)];
      if (pm && pm.getString("link_type") === "board") return detailView(c, pm, slug.slice(k + 1));
    }
    if (fixed[slug]) return e.html(200, fixed[slug](c, slug));
    // 숨긴 메뉴의 주소는 페이지가 있어도 열지 않음 (메뉴 없이 만든 페이지는 주소로 열림)
    if (first("menus", "slug = {:s} && visible = false", { s: slug })) return notFound(c);
    const pr = first("pages", "slug = {:s} && published != ''", { s: slug });
    if (pr) return e.html(200, pageView(c, null, pr));
    return notFound(c);
  } catch (err) {
    console.log("web error", p, err);
    return e.html(500, W.page(c, { title: "Error", body: `<div class="wrap cont"><div class="empty">${c.en ? "A temporary error occurred. Please try again shortly." : "일시적인 오류가 생겼습니다. 잠시 뒤 다시 시도해 주세요."}</div></div>` }));
  }
}

function notFound(c) {
  return c.e.html(404, W.page(c, { title: c.T("error.404"), body: subWrap(c, { title: c.T("error.404"), body: `<div class="empty"><p style="font-size:18px;font-weight:600;color:var(--ink)">${esc(c.T("error.404_s"))}</p><p style="margin-top:24px"><a class="btn" href="${c.url("/")}">${esc(c.T("error.home"))}</a></p></div>` }) }));
}

// ───────────────────────── 메인 ─────────────────────────
function mainView(c) {
  const T = c.T;
  const secs = list("main_sections", "visible = true || key = 'hero'", "sort");
  let body = "", gate = null;
  secs.forEach((s) => {
    const st = json(s, "settings") || {};
    const k = s.getString("key");
    const tt = (d, sub) => ({ t: (c.en ? st.title_en : st.title_ko) || d, s: (c.en ? st.sub_en : st.sub_ko) || sub || "" });
    const img = (name, thumb) => (!name ? "" : name.charAt(0) === "/" ? name : fileUrl(s, name, thumb));
    if (k === "gate") {
      const cos = (st.companies || []).filter((x) => x && x.name).map((x) => ({ name: x.name, en: x.en || "", url: x.url || "", desc: c.en ? x.desc_en || "" : x.desc || "", me: !!x.me, img: x.img ? img(x.img, "800x0") : "" }));
      if (cos.length > 1) gate = { companies: cos, repeat: st.repeat || "", remember: st.remember !== false };
    } else if (k === "hero") body += heroSec(c, st);
    else if (k === "news") body += newsSec(c, st, tt(T("main.news"), T("main.news_s")));
    else if (k === "biz") {
      const items = (st.items || []).filter((x) => x && (c.en ? x.h_en || x.h_ko : x.h_ko));
      if (!items.length) return;
      const h = tt(c.en ? "Business" : "사업분야");
      body += `<section class="sec" aria-labelledby="s-biz"><div class="wrap">${secHead("s-biz", "Business", h)}</div>
 <div class="biz">${items.map((x) => `<a href="${esc(c.url(x.link || "#"))}"><img src="${esc(img(x.img, "1200x0"))}" alt="${esc(c.en ? x.alt_en || x.alt_ko : x.alt_ko)}"><div class="t"><h3>${esc(c.en ? x.h_en || x.h_ko : x.h_ko)}</h3><p>${esc(c.en ? x.p_en || "" : x.p_ko || "")}</p></div></a>`).join("")}</div></section>`;
    } else if (k === "who") {
      const items = (st.items || []).filter((x) => x && (c.en ? x.h_en : x.h_ko));
      if (!items.length) return;
      const h = tt(c.en ? "Who we work with" : "이런 발주처와 일합니다");
      const lines = (t) => String(t || "").split("\n").map((x) => x.trim()).filter(Boolean);
      body += `<section class="sec" style="padding-top:0" aria-labelledby="s-who"><div class="wrap">${secHead("s-who", "Clients", h)}
 <div class="target">${items.map((x) => `<div><h3>${esc(c.en ? x.h_en : x.h_ko)}</h3>${(c.en ? x.q_en : x.q_ko) ? `<p class="q">${esc(c.en ? x.q_en : x.q_ko)}</p>` : ""}<ul>${lines(c.en ? x.li_en : x.li_ko).map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`).join("")}</div></div></section>`;
    } else if (k === "nums") {
      const items = (st.items || []).filter((x) => x && x.v);
      const h = tt(c.en ? "Since 1947" : "1947년 설립");
      const text = c.en ? st.text_en : st.text_ko;
      body += `<section class="about" aria-labelledby="s-about"><div class="img" role="img" aria-label="${esc(c.en ? st.alt_en || st.alt_ko || "" : st.alt_ko || "")}" style="background-image:url('${esc(img(st.img || "/assets/img/p_lotte.jpg", "1200x0"))}')"></div>
 <div class="txt"><h2 class="tit" id="s-about">${esc(h.t)}</h2>${text ? `<p>${esc(text)}</p>` : ""}
  ${items.length ? `<dl>${items.map((x) => { const n = String(x.v).replace(/[^0-9]/g, ""); return `<div><dt>${esc(c.en ? x.en || x.ko : x.ko)}</dt><dd>${n && n === String(x.v) ? `<span data-count="${n}">${esc(x.v)}</span>` : esc(x.v)}</dd></div>`; }).join("")}</dl>` : ""}</div></section>`;
    } else if (k === "cases") {
      const ws = list("works", "status = '게시' && main = true" + (c.en ? " && name_en != ''" : ""), "sort,-year", Number(st.count) || 3);
      if (!ws.length) return;
      const h = tt(T("main.cases"), T("main.cases_s"));
      body += `<section class="sec" aria-labelledby="s-cases"><div class="wrap">
 ${secHead("s-cases", "Projects", h, moreLink(c.boardUrl("works"), T("main.cases_more"), h.t))}
 <div class="case">${ws.map((w) => caseCard(c, w)).join("")}</div></div></section>`;
    } else if (k === "clients") {
      const items = (st.items || []).filter(Boolean);
      if (!items.length) return;
      body += `<div class="clients"><div class="wrap"><h2 class="lb">${esc((c.en ? st.title_en : st.title_ko) || T("main.clients"))}</h2><ul>${items.map((x) => `<li>${esc(typeof x === "string" ? x : c.en ? x.en || x.ko : x.ko)}</li>`).join("")}</ul></div></div>`;
    } else if (k === "quick") {
      const items = (st.items || []).filter((x) => x && (c.en ? x.en : x.ko) && x.url);
      if (!items.length) return;
      const h = tt(T("main.quick"));
      body += `<section class="sec quickw" style="padding:80px 0" aria-labelledby="s-quick"><div class="wrap"><div class="head" style="margin-bottom:24px"><h2 class="tit" id="s-quick">${esc(h.t)}</h2></div>
 <div class="quick">${items.map((x) => `<a href="${esc(c.url(x.url))}"${/^https?:/.test(x.url) ? ' target="_blank" rel="noopener"' : ""}>${esc(c.en ? x.en : x.ko)}</a>`).join("")}</div></div></section>`;
    } else if (k === "video") {
      const id = ytId(st.youtube);
      if (!id) return;
      const h = tt(T("main.video"));
      body += `<section class="sec" aria-labelledby="s-video"><div class="wrap">${secHead("s-video", "Video", { t: h.t })}
 <div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?rel=0&amp;cc_load_policy=1&amp;hl=${c.lang}" title="${esc(h.t)}" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div></div></section>`;
    } else if (k === "inq") {
      const h = tt(c.en ? "Project Inquiry" : "사업 문의");
      body += `<section class="sec inq" id="inquiry" aria-labelledby="s-inq"><div class="wrap">
 <div><h2 class="tit" id="s-inq">${esc(h.t)}</h2><p class="lead">${esc(h.s || T("main.inq_lead"))}</p>${c.S("tel") ? `<p class="tel"><a href="tel:${esc(c.S("tel").replace(/[^0-9+]/g, ""))}">${esc(c.S("tel"))}</a></p>` : ""}</div>
 ${inquiryForm(c, true)}</div></section>`;
    }
  });
  return W.page(c, { main: true, body: `<h1 class="sr-only">${esc(T("main.h1"))}</h1>` + body, gate, popupMain: true });
}

function heroSec(c, st) {
  const T = c.T;
  const mobile = W.isMobileUA(c.ua);
  const bs = list("banners", "visible = true && (start = '' || start <= {:n}) && (end = '' || end >= {:n})", "sort,created", 10, 0, { n: W.nowStr() })
    .filter((b) => !c.en || b.getString("title_en"));
  if (!bs.length) return "";
  const prof = c.boardMenu("downloads", "회사소개서") || c.boardMenu("downloads");
  const big = (t) => { const m = String(t || "").match(/^(.*?)\s+(since\s+\d{4})$/i); return m ? `${esc(m[1])}<br><em>${esc(m[2])}</em>` : esc(t); };
  const link = (l) => (l === "#inquiry" || l === "#inq" ? c.appUrl("inquiry", "/contact") : c.url(l));
  const n = bs.length;
  return `<section class="visual" data-interval="${Number(st.interval) || 6}" aria-roledescription="carousel" aria-label="${c.en ? "Main banner" : "메인 배너"}">
${bs.map((b, i) => {
    const img = (mobile && b.getString("image_mo")) || b.getString("image");
    const alt = c.en ? b.getString("alt_en") || b.getString("alt_ko") : b.getString("alt_ko");
    const title = c.L(b, "title"), desc = c.L(b, "desc"), btn = c.L(b, "btn"), lk = b.getString("link");
    return ` <div class="slide${i === 0 ? " on" : ""}" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${n}" data-cap="${esc(alt)}">
  ${img ? `<picture>${b.getString("image_mo") ? `<source media="(max-width:560px)" srcset="${fileUrl(b, b.getString("image_mo"), "800x0")}">` : ""}<img src="${fileUrl(b, img, "1200x0").replace("?thumb=1200x0", "")}" alt="${esc(alt)}"${i ? ' loading="lazy"' : ""}></picture>` : ""}
  <div class="vtxt"><div class="wrap">
   ${b.getString("big") ? `<span class="big" aria-hidden="true">${big(b.getString("big"))}</span>` : ""}
   <h2>${esc(title).replace(/\n/g, "<br>")}</h2>${desc ? `<p>${esc(desc)}</p>` : ""}
   <div class="btns">${btn && lk ? `<a class="p" href="${esc(link(lk))}">${esc(btn)}</a>` : `<a class="p" href="${c.appUrl("inquiry", "/contact")}">${esc(T("main.cta"))}</a>`}${prof ? `<a href="${c.url("/" + prof.getString("slug"))}">${esc(T("main.profile"))}</a>` : ""}</div>
  </div></div>
 </div>`;
  }).join("\n")}
 <div class="vbar"><div class="wrap">${n > 1 ? `<span class="arr"><button type="button" class="prev" aria-label="${esc(T("main.prev"))}">&lsaquo;</button><button type="button" class="pp" aria-label=""></button><button type="button" class="next" aria-label="${esc(T("main.next"))}">&rsaquo;</button></span><span class="num"><b id="cur">01</b> / ${n < 10 ? "0" + n : n}</span><span class="prog" aria-hidden="true"><i id="prog"></i></span>` : ""}<span class="cap" id="cap" aria-hidden="true"></span></div></div>
</section>`;
}

function newsImg(c, r, thumb) {
  const img = r.getString("image") || (r.getStringSlice("photos")[0] || "");
  const alt = altOf(c, r, r.getString("image") ? "image_alt" : "photos_alt");
  return img ? `<img src="${fileUrl(r, img, thumb || "400x300")}" alt="${esc(alt)}" loading="lazy">` : `<span class="noimg"><img src="/assets/img/logo_w.png" alt=""></span>`;
}
function newsCard(c, r, hx) {
  const href = c.boardUrl("news", r.getString("cat")) + "/" + r.id;
  return `<a class="card" href="${esc(href)}"><div class="ph">${newsImg(c, r)}</div><span class="k">${esc(c.V(r.getString("cat")))}</span><${hx || "h3"}>${esc(c.L(r, "title"))}</${hx || "h3"}><span class="dt">${esc(day(r.getString("publish_at") || r.getString("created")))}</span></a>`;
}
function newsSec(c, st, h) {
  const src = st.source || "새소식 + 보도자료";
  let f = "status = '게시' && (publish_at = '' || publish_at <= {:n})" + (c.en ? " && title_en != ''" : "");
  if (src === "새소식만") f += " && cat = '새소식'"; else if (src === "상단 고정 글만") f += " && pinned = true";
  const rs = list("news", f, "-pinned,-publish_at,-created", Number(st.count) || 4, 0, { n: W.nowStr() });
  if (!rs.length) return "";
  const more = c.boardMenu("news", src === "새소식만" ? "새소식" : "") || c.boardMenu("news", "새소식");
  return `<section class="sec mnews" aria-labelledby="s-news"><div class="wrap">
 ${secHead("s-news", "News", h, more ? moreLink(c.url("/" + more.getString("slug")), c.T("main.more"), h.t) : "")}
 <div class="cards">${rs.map((r) => newsCard(c, r)).join("")}</div></div></section>`;
}

function caseCard(c, w) {
  const img = w.getString("image");
  const alt = altOf(c, w, "image_alt");
  const row = (k, f) => { const v = c.L(w, f); return v ? `<dt>${esc(c.T(k))}</dt><dd>${esc(v)}</dd>` : ""; };
  const dl = row("works.task", "task") + row("works.work", "work") + row("works.result", "result");
  return `<a href="${esc(c.boardUrl("works", w.getString("type")) + "/" + w.id)}"><div class="ph">${img ? `<img src="${fileUrl(w, img, "1200x0")}" alt="${esc(alt)}" loading="lazy">` : ""}</div><div class="k">${esc(c.V(w.getString("type")))}</div><h3>${esc(c.en ? w.getString("name_en") : w.getString("name_ko"))}</h3>${dl ? `<dl>${dl}</dl>` : ""}</a>`;
}

// 실적 카드 (주요실적 목록·페이지 "실적 카드" 블록 공통)
function workCard(c, w, href, hx) {
  const img = w.getString("image"), h = hx || "h3";
  return `<a class="wk" href="${esc(href)}"><div class="ph">${img ? `<img src="${fileUrl(w, img, "1200x0")}" alt="${esc(altOf(c, w, "image_alt"))}" loading="lazy">` : `<span class="noimg">${esc(c.T("works.noimg"))}</span>`}</div>
 <p class="k"><span>${esc(c.V(w.getString("type")))}</span><span>${esc(c.V(w.getString("scope")))}</span></p><${h}>${esc(c.en ? w.getString("name_en") : w.getString("name_ko"))}</${h}><p>${[w.getInt("year") || "", w.getBool("client_hidden") ? "" : esc(w.getString("client"))].filter(Boolean).join(" · ")}</p></a>`;
}

const ytId = (u) => { const m = String(u || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ""; };

// ───────────────────────── 하위 페이지 틀 ─────────────────────────
// 1단 메뉴 이름(작은 제목) + 현재 메뉴 이름(h1) + 위치(빵 부스러기) + 같은 단계 메뉴 탭
function subWrap(c, o) {
  const top = o.top, cur = o.cur;
  const bg = o.img || "/assets/img/" + (TOP_IMG[top ? top.getString("slug") : ""] || "hero_complex.jpg");
  let lnb = "";
  if (top) {
    const items = (top.getString("link_type") !== "none" ? [top] : []).concat(c.kids(top)).filter((m) => m.getBool("show_pc") || m.getBool("show_mo") || (cur && m.id === cur.id));
    if (items.length > 1) lnb = `<nav class="lnb" aria-label="${esc(c.name(top))}"><div class="wrap"><ul>${items.map((m) => `<li><a href="${esc(c.href(m))}"${c.nw(m)}${cur && m.id === cur.id ? ' aria-current="page"' : ""}>${esc(m.id === top.id && c.kids(top).length ? c.T("board.all") : c.name(m))}</a></li>`).join("")}</ul></div></nav>`;
  }
  const crumbs = [`<li><a href="${c.url("/")}">${esc(c.T("header.home"))}</a></li>`];
  if (top && (!cur || top.id !== cur.id)) crumbs.push(`<li><a href="${esc(c.href(top))}">${esc(c.name(top))}</a></li>`);
  if (o.extraCrumb) crumbs.push(`<li><a href="${esc(o.extraCrumb[1])}">${esc(o.extraCrumb[0])}</a></li>`);
  crumbs.push(`<li aria-current="page">${esc(o.crumbTitle || o.title)}</li>`);
  return `<div class="svis" style="background-image:url('${esc(bg)}')"><div class="wrap"><small>${esc(top ? (c.en ? c.name(top) : top.getString("name_en") || c.name(top)) : "")}</small><h1>${esc(o.title)}</h1><nav aria-label="${c.en ? "Breadcrumb" : "현재 위치"}"><ol class="crumb">${crumbs.join("")}</ol></nav></div></div>
${lnb}
<div class="cont${o.flush ? " flush" : ""}" style="${o.flush ? "padding:0" : ""}">${o.flush ? o.body : `<div class="wrap">${o.body}</div>`}</div>`;
}

function topOf(c, m) { let t = m; while (t && t.getString("parent")) { const p = c.parentOf(t); if (!p) break; t = p; } return t; }

function menuView(c, m) {
  const t = m.getString("link_type"), target = m.getString("target");
  if (t === "url") return W.badUrl(target) ? notFound(c) : c.e.redirect(302, target || c.url("/"));
  if (t === "none") { const k = c.kids(m)[0]; return k ? c.e.redirect(302, c.href(k)) : notFound(c); }
  const top = topOf(c, m);
  const slug = m.getString("slug");
  // 같은 주소의 "페이지 편집" 내용이 있으면 페이지(또는 게시판·기능 화면 위 소개 글)로 씀
  const pr = first("pages", "slug = {:s}", { s: t === "page" ? target || slug : slug });
  if (t === "page") return c.e.html(200, pageView(c, m, pr, top));
  const intro = pr ? blocksOf(c, pr) : { hero: null, html: "" };
  const o = { c, m, top, intro, title: c.name(m) };
  let r;
  if (t === "board") r = boardList(o, target, m.getString("cat"));
  else if (t === "app") r = appView(o, target);
  if (!r) return notFound(c);
  return c.e.html(200, W.page(c, { title: c.name(m), top, desc: r.desc || "", body: subWrap(c, { top, cur: m, title: c.name(m), img: intro.hero && intro.hero.img, body: intro.html + r.body, flush: r.flush }) }));
}

// ───────────────────────── 페이지 편집 블록 ─────────────────────────
function blocksOf(c, pr) {
  if (!pr) return { hero: null, html: "" };
  const s = pr.getString("live");
  const bl = s && s !== "null" ? JSON.parse(s) : [];
  const L = c.LL;
  const img = (n, t) => (n ? fileUrl(pr, n, t || "1600x0") : "");
  const dark = (hex) => { const m = String(hex || "").match(/^#?([0-9a-f]{6})$/i); if (!m) return false; const v = parseInt(m[1], 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) < 140; };
  let hero = null, html = "";
  bl.forEach((b, i) => {
    const bg = b.bg ? ` style="background:${esc(b.bg)}"` : "";
    const cls = "blk" + (dark(b.bg) ? " dark" : "");
    if (b.t === "hero") {
      if (!hero) { hero = { img: b.img ? img(b.img) : "", sub: L(b.sub), h: L(b.h) }; return; }
      html += `<section class="${cls} b-text noimg"${bg}><div class="wrap"><div>${L(b.sub) ? `<p style="color:var(--red);font-weight:700">${esc(L(b.sub))}</p>` : ""}<h2>${esc(L(b.h))}</h2></div></div></section>`;
    } else if (b.t === "text" || b.t === "text2") {
      html += `<section class="${cls} b-text${b.t === "text2" ? " rev" : ""}${b.img ? "" : " noimg"}"${bg}><div class="wrap"><div>${L(b.h) ? `<h2>${esc(L(b.h))}</h2>` : ""}<p>${esc(L(b.p))}</p></div>${b.img ? `<img src="${img(b.img)}" alt="${esc(L(b.alt))}" loading="lazy">` : ""}</div></section>`;
    } else if (b.t === "nums") {
      const its = (b.items || []).filter((x) => x && x.v);
      if (its.length) html += `<section class="${cls}"${bg}><div class="wrap"><div class="b-nums">${its.map((x) => { const n = String(x.v).replace(/[^0-9]/g, ""); return `<div><b>${n && n === String(x.v) ? `<span data-count="${n}">${esc(x.v)}</span>` : esc(x.v)}</b><span>${esc(L(x.l))}</span></div>`; }).join("")}</div></div></section>`;
    } else if (b.t === "cards") {
      const its = (b.cards || []).filter((x) => x && L(x.h));
      if (its.length) html += `<section class="${cls} b-cards"${bg}><div class="wrap">${L(b.h) ? `<h2>${esc(L(b.h))}</h2>` : ""}<${b.numbered ? "ol" : "ul"} class="cards-g n${Math.min(its.length, 4)}">${its.map((x, k) => `<li>${b.numbered ? `<span class="no" aria-hidden="true">${String(k + 1).padStart(2, "0")}</span>` : ""}<h3>${esc(L(x.h))}</h3>${L(x.p) ? `<p>${esc(L(x.p))}</p>` : ""}</li>`).join("")}</${b.numbered ? "ol" : "ul"}></div></section>`;
    } else if (b.t === "works") {
      // 실적 관리의 수행 범위로 골라 표시 (설계·감리를 고르면 "설계+감리" 실적도 포함)
      const sc = String(b.scope || "");
      const P = { sc };
      const f = "status = '게시'" + (sc ? (sc === "설계" || sc === "감리" ? " && (scope = {:sc} || scope = '설계+감리')" : " && scope = {:sc}") : "") + (c.en ? " && name_en != ''" : "");
      const n = Math.min(Number(b.count) || 6, 12);
      const all = list("works", f, "sort,-year", 0, 0, P); // 사진 있는 실적 먼저 (같은 조건 안에서는 정렬 순서대로)
      const ws = all.filter((w) => w.getString("image")).concat(all.filter((w) => !w.getString("image"))).slice(0, n);
      if (ws.length) html += `<section class="${cls} b-works"${bg}><div class="wrap"><div class="head">${L(b.h) ? `<h2>${esc(L(b.h))}</h2>` : "<span></span>"}<a class="more" href="${esc(c.boardUrl("works"))}">${esc(c.T("main.cases_more"))}<span class="sr-only"> — ${esc(L(b.h))}</span></a></div><div class="works">${ws.map((w) => workCard(c, w, c.boardUrl("works", w.getString("type")) + "/" + w.id, "h3")).join("")}</div></div></section>`;
    } else if (b.t === "sign") {
      html += `<section class="${cls}"${bg} style="padding-top:0"><div class="wrap"><p class="b-sign">${esc(L(b.p))}<b>${esc(L(b.h))}</b></p></div></section>`;
    } else if (b.t === "cta") {
      const href = !b.link || b.link === "inquiry" ? c.appUrl("inquiry", "/contact") : c.url(b.link);
      html += `<section class="blk b-cta"><div class="wrap"${bg}><strong>${esc(L(b.h))}</strong><a href="${esc(href)}">${esc(L(b.p) || c.T("header.contact"))}</a></div></section>`;
    } else if (b.t === "links") {
      const ls = (b.links || []).filter((x) => x && x.url);
      html += `<section class="${cls} b-links"${bg}><div class="wrap">${L(b.h) ? `<h2>${esc(L(b.h))}</h2>` : ""}<ul>${ls.map((x) => `<li><a href="${esc(c.url(x.url))}"${/^https?:/.test(x.url) ? ' target="_blank" rel="noopener"' : ""}>${esc(L(x.t))}</a>${L(x.sub) ? `<small>${esc(L(x.sub))}</small>` : ""}</li>`).join("")}</ul></div></section>`;
    }
  });
  return { hero, html };
}

function pageView(c, m, pr, top) {
  const title = m ? c.name(m) : pr ? pr.getString("name").split("›").pop().trim() : "";
  const bl = blocksOf(c, pr && pr.getString("published") ? pr : null);
  const body = bl.html || `<div class="wrap cont"><div class="empty">${esc(c.T("page.ready"))}</div></div>`;
  return W.page(c, { title, top, body: subWrap(c, { top, cur: m, title: (bl.hero && bl.hero.h) || title, crumbTitle: title, img: bl.hero && bl.hero.img, body, flush: true }) });
}

// ───────────────────────── 게시판 목록 ─────────────────────────
function pager(c, pg, total, per, keep) {
  const pages = Math.ceil(total / per);
  if (pages <= 1) return "";
  const q = (n) => "?" + Object.keys(keep).filter((k) => keep[k]).map((k) => `${k}=${encodeURIComponent(keep[k])}`).concat(n > 1 ? [`page=${n}`] : []).join("&");
  const from = Math.max(1, pg - 4), to = Math.min(pages, from + 9);
  let h = "";
  if (pg > 1) h += `<a href="${esc(q(pg - 1))}">‹<span class="sr-only">${c.en ? "Previous page" : "이전 쪽"}</span></a>`;
  for (let i = from; i <= to; i++) h += i === pg ? `<span aria-current="page">${i}</span>` : `<a href="${esc(q(i))}">${i}<span class="sr-only">${esc(c.T("board.page"))}</span></a>`;
  if (pg < pages) h += `<a href="${esc(q(pg + 1))}">›<span class="sr-only">${c.en ? "Next page" : "다음 쪽"}</span></a>`;
  return `<nav class="pager" aria-label="${c.en ? "Pages" : "쪽 이동"}">${h}</nav>`;
}
function tabsHtml(c, name, opts, cur, keep) {
  const q = (v) => "?" + Object.keys(keep).filter((k) => keep[k] && k !== name).map((k) => `${k}=${encodeURIComponent(keep[k])}`).concat(v ? [`${name}=${encodeURIComponent(v)}`] : []).join("&");
  return `<nav class="tabs" aria-label="${c.en ? "Category" : "분류"}">${[""].concat(opts).map((v) => `<a href="${esc(q(v) === "?" ? "?" : q(v))}"${v === cur ? ' aria-current="true"' : ""}>${esc(v ? c.V(v) : c.T("board.all"))}</a>`).join("")}</nav>`;
}
function searchHtml(c, q, keep) {
  return `<form class="srch" method="get" role="search">${Object.keys(keep).filter((k) => keep[k] && k !== "q").map((k) => `<input type="hidden" name="${esc(k)}" value="${esc(keep[k])}">`).join("")}<label class="sr-only" for="bq">${esc(c.T("board.search_ph"))}</label><input id="bq" name="q" value="${esc(q)}" placeholder="${esc(c.T("board.search_ph"))}"><button type="submit">${esc(c.T("board.search"))}</button></form>`;
}
// 메뉴의 "게시판 분류"는 쉼표로 여러 개 가능 (예: 새소식,수상)
const splitCats = (v) => String(v || "").split(",").map((x) => x.trim()).filter(Boolean);
const catIn = (field, cats, P) => (cats.length ? " && (" + cats.map((x, i) => { P["mc" + i] = x; return `${field} = {:mc${i}}`; }).join(" || ") + ")" : "");
const cnt = (c, n) => `<p class="cnt">${c.T("board.total", { n: `<b>${n}</b>` })}</p>`;

const BOARD_CATS = {
  works: ["type", ["공공·국가기간", "초고층·복합", "산업·플랜트"]], news: ["cat", ["새소식", "보도자료", "수상"]],
  rnd: ["state", ["수행 중", "완료"]], certs: ["cat", ["인증", "수상", "특허", "면허"]], downloads: ["cat", ["회사소개서", "면허·등록증", "인증서", "카탈로그"]],
  jobs: ["state", ["모집 중", "마감"]], execs: ["group", []], timeline: ["era", []],
};

// 게시판 목록: 메뉴의 연결 대상(board)마다 BOARD_VIEWS 의 함수 하나. 분류 탭·검색·쪽 이동은 boardList 가 공통으로 준비
function boardList(o, board, mcat) {
  const c = o.c, T = c.T;
  const pg = Math.max(1, parseInt(c.q("page")) || 1);
  const q = c.q("q").trim().slice(0, 50);
  const def = BOARD_CATS[board];
  if (!def) return null;
  const catField = def[0];
  const mcats = splitCats(mcat);
  // 하위 메뉴가 이미 분류별로 나뉘어 있으면(예: 주요실적 › 공공·초고층·산업) 화면 안 분류 탭은 안 보임
  const subCats = c.kids(o.m).some((k) => k.getString("link_type") === "board" && k.getString("target") === board && k.getString("cat"));
  const opts = mcats.length > 1 ? mcats : mcats.length || subCats ? [] : def[1];
  const cat = opts.indexOf(c.q(catField)) >= 0 ? c.q(catField) : "";
  const keep = {}; keep[catField] = cat; keep.q = q;
  const tabs = opts.length ? tabsHtml(c, catField, opts, cat, keep) : "<span></span>";
  const P = { n: W.nowStr(), cat, q };
  const catF = cat ? ` && ${catField} = {:cat}` : catIn(catField, mcats, P);
  const tools = (n, gap) => `<div class="tools">${tabs}${searchHtml(c, q, keep)}</div>${cnt(c, n)}<div style="height:${gap}px"></div>`;

  return BOARD_VIEWS[board] ? BOARD_VIEWS[board]({ c, T, o, q, keep, P, catF, pg, tools }) : null;
}

const BOARD_VIEWS = {
  works(b) {
    const { c, T, o, q, keep, P, catF, pg, tools } = b;
    let f = "status = '게시'" + catF + (c.en ? " && name_en != ''" : "") + (q ? " && (name_ko ~ {:q} || name_en ~ {:q} || (client ~ {:q} && client_hidden = false))" : "");
    const all = list("works", f, "-year,sort", 0, 0, P);
    const rs = all.slice((pg - 1) * PER, pg * PER);
    const items = rs.map((w) => {
      return workCard(c, w, c.url("/" + o.m.getString("slug")) + "/" + w.id);
    });
    const cr = c.appMenu("certreq");
    return { body: o.intro.html + tools(all.length, 20) +
      (items.length ? `<div class="works">${items.join("")}</div>` : emptyBox(c)) + pager(c, pg, all.length, PER, keep) +
      (cr ? `<p style="text-align:center;margin-top:50px"><a class="btn" href="${c.url("/" + cr.getString("slug"))}">${esc(T("works.certreq"))} →</a></p>` : "") };
  },

  news(b) {
    const { c, T, o, q, keep, P, catF, pg, tools } = b;
    const f = "status = '게시' && (publish_at = '' || publish_at <= {:n})" + catF + (c.en ? " && title_en != ''" : "") + (q ? " && (title_ko ~ {:q} || title_en ~ {:q})" : "");
    const all = list("news", f, "-pinned,-publish_at,-created", 0, 0, P);
    const rs = all.slice((pg - 1) * PER, pg * PER);
    return { body: tools(all.length, 20) +
      (rs.length ? `<div class="cards">${rs.map((r) => newsCard(c, r, "h2")).join("")}</div>` : emptyBox(c)) + pager(c, pg, all.length, PER, keep) };
  },

  rnd(b) {
    const { c, T, o, q, keep, P, catF, pg, tools } = b;
    const f = "status = '게시'" + catF + (c.en ? " && title_en != ''" : "") + (q ? " && (title_ko ~ {:q} || title_en ~ {:q} || org ~ {:q})" : "");
    const all = list("rnd", f, "-start,-created", 0, 0, P);
    const rs = all.slice((pg - 1) * PER, pg * PER);
    const per = (r) => [day(r.getString("start")).slice(0, 7), day(r.getString("end")).slice(0, 7)].filter(Boolean).join(" ~ ");
    return { body: tools(all.length, 20) +
      (rs.length ? `<ul class="rnd">${rs.map((r) => {
        const img = r.getString("image"), sum = c.L(r, "summary");
        return `<li><details><summary><span class="tbl">${r.getString("state") ? `<span class="tag${r.getString("state") === "수행 중" ? " on" : ""}">${esc(c.V(r.getString("state")))}</span>` : ""}</span><h2 style="font-size:17px;font-weight:600">${esc(c.L(r, "title"))}</h2><span class="p">${esc(r.getString("org"))}${r.getString("org") && per(r) ? "<br>" : ""}${esc(per(r))}</span></summary>
 <div class="b${img ? "" : " noimg"}">${img ? `<img src="${fileUrl(r, img, "400x300")}" alt="${esc(altOf(c, r, "image_alt"))}" loading="lazy">` : ""}<div><dl class="spec" style="grid-template-columns:110px 1fr;font-size:15px"><dt>${esc(T("rnd.org"))}</dt><dd>${esc(r.getString("org") || "-")}</dd><dt>${esc(T("rnd.period"))}</dt><dd>${esc(per(r) || "-")}</dd></dl>${sum ? `<p style="margin-top:16px;white-space:pre-line">${esc(sum)}</p>` : ""}</div></div></details></li>`;
      }).join("")}</ul>` : emptyBox(c)) + pager(c, pg, all.length, PER, keep) };
  },

  certs(b) {
    const { c, T, o, q, keep, P, catF, pg, tools } = b;
    const f = "status = '게시'" + catF + (c.en ? " && name_en != ''" : "") + (q ? " && (name_ko ~ {:q} || name_en ~ {:q} || no ~ {:q})" : "");
    const all = list("certs", f, "cat,-issued,-created", 0, 0, P);
    const per = 24, rs = all.slice((pg - 1) * per, pg * per);
    return { body: tools(all.length, 20) +
      (rs.length ? `<div class="certs">${rs.map((r) => {
        const img = r.getString("image"), alt = altOf(c, r, "image_alt");
        return `<div class="ct"><div class="ph">${img ? `<a href="${fileUrl(r, img)}" target="_blank" rel="noopener"><img src="${fileUrl(r, img, "400x0")}" alt="${esc(alt)}" loading="lazy"></a>` : `<span class="noimg" aria-hidden="true">${esc(c.V(r.getString("cat")))}</span>`}</div><p class="k">${esc(c.V(r.getString("cat")))}</p><h2 style="font-size:17px;line-height:1.4;margin-top:2px">${esc(c.L(r, "name"))}</h2><p>${[esc(r.getString("org")), esc(r.getString("no")), esc(yearOf(r.getString("issued")))].filter(Boolean).join(" · ")}</p></div>`;
      }).join("")}</div>` : emptyBox(c)) + pager(c, pg, all.length, per, keep) };
  },

  downloads(b) {
    const { c, T, o, q, keep, P, catF, pg, tools } = b;
    const f = "status = '게시'" + catF + (c.en ? " && name_en != ''" : "") + (q ? " && (name_ko ~ {:q} || name_en ~ {:q})" : "");
    const all = list("downloads", f, "cat,-created", 0, 0, P);
    const rs = all.slice((pg - 1) * PER, pg * PER);
    const btn = (r, l) => (r.getString("file_" + l) ? `<a class="btn sm" href="/download/${r.id}?f=${l}">${esc(T("dl." + l))} ↓<span class="sr-only"> ${esc(c.L(r, "name"))}</span></a>` : "");
    return { body: tools(all.length, 16) +
      (rs.length ? `<table class="tbl"><caption class="sr-only">${esc(o.title)}</caption><thead><tr><th scope="col" class="c mh">${esc(T("board.cat"))}</th><th scope="col">${esc(T("dl.name"))}</th><th scope="col" class="c">${esc(T("dl.file"))}</th></tr></thead><tbody>${rs.map((r) => {
        const req = r.getString("access") === "요청 후 발송";
        return `<tr><td class="c mh"><span class="tag">${esc(c.V(r.getString("cat")))}</span></td><td>${esc(c.L(r, "name"))}${req ? `<details style="margin-top:10px"><summary class="btn sm" style="display:inline-flex">${esc(T("dl.request"))}</summary><p style="font-size:14px;color:var(--sub);margin:12px 0">${esc(T("dl.req_lead"))}</p>${reqForm(c, r)}</details>` : ""}</td><td class="c" style="white-space:nowrap">${req ? "" : btn(r, "ko") + " " + btn(r, "en")}</td></tr>`;
      }).join("")}</tbody></table>` : emptyBox(c)) + pager(c, pg, all.length, PER, keep) };
  },

  jobs(b) {
    const { c, T, o, q, keep, P, catF, pg, tools } = b;
    const f = "status = '게시'" + catF + (c.en ? " && title_en != ''" : "") + (q ? " && (title ~ {:q} || title_en ~ {:q} || part ~ {:q})" : "");
    const all = list("jobs", f, "-created", 0, 0, P);
    const rs = all.slice((pg - 1) * PER, pg * PER);
    return { body: tools(all.length, 16) +
      (rs.length ? `<table class="tbl"><caption class="sr-only">${esc(o.title)}</caption><thead><tr><th scope="col" class="c">${esc(T("jobs.state"))}</th><th scope="col">${esc(T("board.title"))}</th><th scope="col" class="mh">${esc(T("jobs.part"))}</th><th scope="col" class="mh">${esc(T("jobs.career"))}</th><th scope="col" class="c mh">${esc(T("jobs.due"))}</th></tr></thead><tbody>${rs.map((r) =>
        `<tr><td class="c"><span class="tag${r.getString("state") === "모집 중" ? " on" : ""}">${esc(c.V(r.getString("state")))}</span></td><td><a href="${esc(c.url("/" + o.m.getString("slug")) + "/" + r.id)}">${esc(jobT(c, r, "title"))}</a></td><td class="mh">${esc(jobT(c, r, "part"))}</td><td class="mh">${esc(c.V(r.getString("career")))}</td><td class="c mh">${esc(r.getBool("until_filled") ? T("jobs.until") : day(r.getString("due")))}</td></tr>`).join("")}</tbody></table>` : emptyBox(c)) + pager(c, pg, all.length, PER, keep) };
  },

  timeline(b) {
    const { c, T, o, q, keep, P, catF, pg, tools } = b;
    const rs = list("timeline", "status = '게시'" + (c.en ? " && text_en != ''" : ""), "-year,-month,-created");
    if (!rs.length) return { body: emptyBox(c) };
    const eras = []; rs.forEach((r) => { const e = r.getString("era"); if (eras.indexOf(e) < 0) eras.push(e); });
    return { body: eras.map((era) => {
      const its = rs.filter((r) => r.getString("era") === era);
      const hl = its.filter((r) => r.getBool("highlight") && r.getString("photo"));
      const years = []; its.forEach((r) => { if (years.indexOf(r.getInt("year")) < 0) years.push(r.getInt("year")); });
      return `<section class="tl-era"><h2>${esc(era)}</h2><div>${hl.length ? `<div class="tl-hl">${hl.map((r) => `<figure><img src="${fileUrl(r, r.getString("photo"), "1200x0")}" alt="${esc(altOf(c, r, "photo_alt"))}" loading="lazy"><figcaption><b>${r.getInt("year")}${r.getInt("month") ? "." + String(r.getInt("month")).padStart(2, "0") : ""}</b>${esc(c.L(r, "text"))}</figcaption></figure>`).join("")}</div>` : ""}
${years.map((y) => `<div class="tl-y"><b>${y}</b><ul>${its.filter((r) => r.getInt("year") === y).map((r) => `<li><span>${r.getInt("month") ? String(r.getInt("month")).padStart(2, "0") : ""}</span>${esc(c.L(r, "text"))}</li>`).join("")}</ul></div>`).join("")}</div></section>`;
    }).join("") };
  },

  execs(b) {
    const { c, T, o, q, keep, P, catF, pg, tools } = b;
    const rs = list("executives", "status = '게시'" + (c.en ? " && name_en != ''" : ""), "sort,created");
    if (!rs.length) return { body: emptyBox(c) };
    const groups = []; rs.forEach((r) => { const g = r.getString("group"); if (groups.indexOf(g) < 0) groups.push(g); });
    return { body: groups.map((g) => `<section class="grp">${groups.length > 1 ? `<h2 class="grp-h">${esc(c.V(g || ""))}</h2>` : ""}<div class="execs">${rs.filter((r) => r.getString("group") === g).map((r) => {
      const ph = r.getString("photo"), prof = c.en ? r.getString("profile_en") : r.getString("profile_ko");
      return `<div class="ex"><div class="ph">${ph ? `<img src="${fileUrl(r, ph, "400x500")}" alt="" loading="lazy">` : ""}</div><h3>${esc(c.L(r, "name"))}</h3><p>${esc(c.L(r, "title"))}</p>${prof ? `<details><summary>${esc(T("execs.profile"))}<span class="sr-only"> — ${esc(c.L(r, "name"))}</span></summary><div class="ed">${clean(prof)}</div></details>` : ""}</div>`;
    }).join("")}</div></section>`).join("") };
  },
};

// 채용공고 국/영문 (국문 칸 이름에 _ko 가 없음)
const jobT = (c, r, f) => (c.en ? r.getString(f + "_en") || r.getString(f) : r.getString(f));

// 요청 후 발송 자료 → 사업 문의 접수함으로 (분야 "기타", 내용에 자료명)
function reqForm(c, r) {
  const T = c.T, id = "d" + r.id;
  return `<form class="qform wide" data-coll="inquiries" data-done="${esc(T("dl.req_done"))}" novalidate>
 <input type="hidden" name="field" value="기타"><input type="hidden" name="message" value="${esc("[자료 요청] " + r.getString("name_ko"))}">
 ${hp(c)}
 <label class="f" for="${id}o"><span>${esc(T("form.org"))} <span class="req">*</span></span><input id="${id}o" name="org" required autocomplete="organization"></label>
 <label class="f" for="${id}n"><span>${esc(T("form.name"))} <span class="req">*</span></span><input id="${id}n" name="name" required autocomplete="name"></label>
 <label class="f" for="${id}t"><span>${esc(T("form.tel"))} <span class="req">*</span></span><input id="${id}t" name="tel" required type="tel" autocomplete="tel"></label>
 <label class="f" for="${id}e"><span>${esc(T("form.email"))} <span class="req">*</span></span><input id="${id}e" name="email" required type="email" autocomplete="email"></label>
 ${agreeRow(c, id, T("dl.request"))}
</form>`;
}

// ───────────────────────── 게시판 상세 ─────────────────────────
function detailView(c, m, id) {
  const T = c.T, board = m.getString("target"), top = topOf(c, m);
  if (!/^[a-z0-9]{15}$/.test(id)) return notFound(c);
  const listUrl = c.url("/" + m.getString("slug"));
  let r = null, body = "", title = "", desc = "", img = "";
  const navHtml = (ids, key) => {
    const i = ids.findIndex((x) => x.id === r.id);
    const a = ids[i - 1], b = ids[i + 1];
    const li = (lb, x) => `<li><span>${esc(lb)}</span>${x ? `<a href="${esc(listUrl + "/" + x.id)}">${esc(key(x))}</a>` : `<em>${esc(T("board.none"))}</em>`}</li>`;
    return `<ul class="prevnext">${li(T("board.prev"), a)}${li(T("board.next"), b)}</ul>`;
  };
  if (board === "news") {
    r = first("news", "id = {:id} && status = '게시' && (publish_at = '' || publish_at <= {:n})" + (c.en ? " && title_en != ''" : ""), { id, n: W.nowStr() });
    if (!r) return notFound(c);
    const mc = m.getString("cat");
    if (mc && splitCats(mc).indexOf(r.getString("cat")) < 0) { const right = c.boardMenu("news", r.getString("cat")); if (right && right.id !== m.id) return c.e.redirect(301, c.url("/" + right.getString("slug")) + "/" + r.id); }
    title = c.L(r, "title");
    const html = clean(c.en ? r.getString("body_en") : r.getString("body_ko"));
    desc = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 150);
    const main = r.getString("image");
    img = main ? fileUrl(r, main, "1200x0") : "";
    const photos = r.getStringSlice("photos"), files = r.getStringSlice("attachments");
    const palt = altOf(c, r, "photos_alt");
    const NP = { n: W.nowStr() };
    const sibs = list("news", "status = '게시' && (publish_at = '' || publish_at <= {:n})" + catIn("cat", splitCats(mc), NP) + (c.en ? " && title_en != ''" : ""), "-pinned,-publish_at,-created", 0, 0, NP);
    body = `<article data-view-news="${r.id}"><div class="view-h"><p class="k">${esc(c.V(r.getString("cat")))}</p><h2>${esc(title)}</h2><p class="meta"><span>${esc(T("board.date"))} ${esc(day(r.getString("publish_at") || r.getString("created")))}</span>${r.getString("event_date") ? `<span>${esc(T("board.event"))} ${esc(day(r.getString("event_date")))}</span>` : ""}<span>${esc(T("board.views"))} ${r.getInt("views") + 1}</span></p></div>
 <div class="view-b">${main && html.indexOf(main) < 0 ? `<img class="lead-img" src="${fileUrl(r, main, "1200x0")}" alt="${esc(altOf(c, r, "image_alt"))}">` : ""}<div class="ed">${html}</div>
 ${photos.length ? `<h3 class="sr-only">${esc(T("board.photos"))}</h3><div class="gal">${photos.map((p, i) => `<a href="${fileUrl(r, p)}" target="_blank" rel="noopener"><img src="${fileUrl(r, p, "400x300")}" alt="${esc(palt + (photos.length > 1 ? ` (${i + 1}/${photos.length})` : ""))}" loading="lazy"></a>`).join("")}</div>` : ""}
 ${files.length ? `<div class="files"><h3>${esc(T("board.files"))}</h3><ul>${files.map((f) => `<li><a href="${fileUrl(r, f)}" download>${esc(f.replace(/_[a-z0-9]{10}(\.\w+)$/i, "$1"))}</a></li>`).join("")}</ul></div>` : ""}</div></article>
 ${navHtml(sibs, (x) => c.L(x, "title"))}`;
  } else if (board === "works") {
    r = first("works", "id = {:id} && status = '게시'" + (c.en ? " && name_en != ''" : ""), { id });
    if (!r) return notFound(c);
    title = c.en ? r.getString("name_en") : r.getString("name_ko");
    const im = r.getString("image");
    img = im ? fileUrl(r, im, "1200x0") : "";
    const row = (k, v) => (v ? `<dt>${esc(T(k))}</dt><dd>${esc(v)}</dd>` : "");
    const mc = m.getString("cat");
    const WP = {};
    const sibs = list("works", "status = '게시'" + catIn("type", splitCats(mc), WP) + (c.en ? " && name_en != ''" : ""), "-year,sort", 0, 0, WP);
    const story = row("works.task", c.L(r, "task")) + row("works.work", c.L(r, "work")) + row("works.result", c.L(r, "result"));
    desc = [c.V(r.getString("type")), c.V(r.getString("scope")), r.getInt("year") || ""].filter(Boolean).join(" · ");
    const cr = c.appMenu("certreq");
    body = `<div class="view-h"><p class="k">${esc(c.V(r.getString("type")))}</p><h2>${esc(title)}</h2></div>
 <div class="view-b"><div class="wk-view">${im ? `<img src="${img}" alt="${esc(altOf(c, r, "image_alt"))}">` : `<div class="wk"><div class="ph"><span class="noimg">${esc(T("works.noimg"))}</span></div></div>`}
 <dl class="spec">${row("works.type", c.V(r.getString("type")))}${row("works.scope", c.V(r.getString("scope")))}${r.getBool("client_hidden") ? "" : row("works.client", r.getString("client"))}${row("works.year", r.getInt("year") ? String(r.getInt("year")) : "")}${row("works.scale", r.getString("scale"))}${row("works.location", r.getString("location"))}</dl></div>
 ${story ? `<dl class="spec" style="margin-top:40px">${story}</dl>` : ""}
 ${cr ? `<p style="margin-top:30px"><a class="btn" href="${esc(c.url("/" + cr.getString("slug")) + "?project=" + encodeURIComponent(r.getString("name_ko")))}">${esc(T("works.certreq"))} →</a></p>` : ""}</div>
 ${navHtml(sibs, (x) => (c.en ? x.getString("name_en") : x.getString("name_ko")))}`;
  } else if (board === "jobs") {
    r = first("jobs", "id = {:id} && status = '게시'" + (c.en ? " && title_en != ''" : ""), { id });
    if (!r) return notFound(c);
    title = jobT(c, r, "title");
    const open = r.getString("state") === "모집 중" && r.getBool("online_apply");
    const ap = c.appMenu("apply");
    body = `<div class="view-h"><p class="k">${esc(c.V(r.getString("state")))}</p><h2>${esc(title)}</h2></div>
 <div class="view-b"><dl class="spec">${r.getString("part") ? `<dt>${esc(T("jobs.part"))}</dt><dd>${esc(jobT(c, r, "part"))}</dd>` : ""}<dt>${esc(T("jobs.career"))}</dt><dd>${esc(c.V(r.getString("career")) || "-")}</dd><dt>${esc(T("jobs.due"))}</dt><dd>${esc(r.getBool("until_filled") ? T("jobs.until") : day(r.getString("due")) || "-")}</dd></dl>
 <div class="ed" style="margin-top:40px">${clean(jobT(c, r, "body"))}</div>
 ${open && ap ? `<p style="margin-top:40px;text-align:center"><a class="btn p" href="${esc(c.url("/" + ap.getString("slug")) + "?job=" + r.id)}">${esc(T("jobs.apply"))}</a></p>` : ""}</div>`;
  } else return notFound(c);
  // 국문 화면에서 이 글에 영문이 없으면 [ENG]는 영문 목록으로
  if (!c.en && !r.getString(board === "works" ? "name_en" : "title_en")) c.altEn = "/en/" + m.getString("slug");
  body += `<div class="view-f"><a class="btn" href="${esc(listUrl)}">${esc(T("board.list"))}</a></div>`;
  return c.e.html(200, W.page(c, { title: `${title} | ${c.name(m)}`, top, desc, img, body: subWrap(c, { top, cur: m, title: c.name(m), extraCrumb: [c.name(m), listUrl], crumbTitle: title, body }) }));
}

// ───────────────────────── 기능 화면 ─────────────────────────
const hp = (c) => `<label class="hp" aria-hidden="true">${esc(c.T("form.hp"))}<input name="website" tabindex="-1" autocomplete="off"></label>`;
function agreeRow(c, id, sendLabel) {
  const T = c.T;
  return `<p class="full note">${esc(T("form.privacy")).replace(/\n/g, "<br>")} <a href="${c.url("/privacy")}" target="_blank" rel="noopener" style="text-decoration:underline">${esc(T("form.privacy_link"))}</a></p>
 <div class="full agree"><label for="${id}ag"><input type="checkbox" id="${id}ag" name="agree" value="true" required> <span>${esc(T("form.agree"))} <span class="req">(${esc(T("form.req"))})</span></span></label><button type="submit">${esc(sendLabel || T("form.send"))}</button></div>
 <p class="msg" role="status" aria-live="polite" tabindex="-1"></p>`;
}
const opt = (c, vals, sel) => `<option value="">${esc(c.T("form.choose"))}</option>` + vals.map((v) => `<option value="${esc(v)}"${v === sel ? " selected" : ""}>${esc(c.V(v))}</option>`).join("");
const fld = (c, id, key, name, o) => `<label class="f${o && o.full ? " full" : ""}" for="${id}"><span>${esc(c.T(key))}${o && o.req ? ` <span class="req">*<span class="sr-only">${esc(c.T("form.req"))}</span></span>` : ""}</span>${o && o.area ? `<textarea id="${id}" name="${name}"${o.req ? " required" : ""} maxlength="${o.max || 5000}"></textarea>` : o && o.sel ? `<select id="${id}" name="${name}"${o.req ? " required" : ""}>${o.sel}</select>` : `<input id="${id}" name="${name}"${o && o.req ? " required" : ""} type="${(o && o.type) || "text"}"${o && o.ac ? ` autocomplete="${o.ac}"` : ""}${o && o.val ? ` value="${esc(o.val)}"` : ""}${o && o.multi ? " multiple" : ""}>`}</label>`;
const FIELDS = ["설계", "감리", "성능위주설계", "연구개발·AI", "기타"];

function inquiryForm(c, short) {
  const T = c.T, id = short ? "mq" : "iq";
  if (short) return `<form class="qform" data-coll="inquiries" data-done="${esc(T("form.done"))}" novalidate>
 ${hp(c)}
 ${fld(c, id + "n", "form.name", "name", { req: 1, ac: "name" })}${fld(c, id + "o", "form.org", "org", { req: 1, ac: "organization" })}${fld(c, id + "t", "form.tel", "tel", { req: 1, type: "tel", ac: "tel" })}
 ${fld(c, id + "f", "form.field", "field", { sel: opt(c, FIELDS), full: 1 })}
 ${fld(c, id + "m", "form.message", "message", { area: 1, full: 1 })}
 ${agreeRow(c, id)}
</form>`;
  return `<form class="qform wide" data-coll="inquiries" data-done="${esc(T("form.done"))}" novalidate enctype="multipart/form-data">
 ${hp(c)}
 ${fld(c, id + "o", "form.org", "org", { req: 1, ac: "organization" })}${fld(c, id + "ot", "form.org_type", "org_type", { sel: opt(c, ["공공기관", "대기업·건설사", "연구기관", "해외", "기타"]) })}
 ${fld(c, id + "n", "form.name", "name", { req: 1, ac: "name" })}${fld(c, id + "p", "form.position", "position", {})}
 ${fld(c, id + "t", "form.tel", "tel", { req: 1, type: "tel", ac: "tel" })}${fld(c, id + "e", "form.email", "email", { type: "email", ac: "email" })}
 ${fld(c, id + "f", "form.field", "field", { sel: opt(c, FIELDS), full: 1 })}
 ${fld(c, id + "m", "form.message", "message", { area: 1, full: 1 })}
 ${fld(c, id + "a", "form.files", "attachments", { type: "file", multi: 1, full: 1 })}
 ${agreeRow(c, id)}
</form>`;
}

function appView(o, app) {
  const c = o.c, T = c.T, S = c.S;
  if (app === "location") {
    const addr = c.en ? S("addr_en") || S("addr_ko") : S("addr_ko");
    const qa = S("addr_ko").replace(/^\(\d+\)\s*/, "");
    return { body: `<div class="loc"><div class="map"><iframe title="${esc(T("loc.map"))}" src="https://maps.google.com/maps?q=${encodeURIComponent(qa)}&amp;hl=${c.lang}&amp;z=16&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
 <div><h2 class="sr-only">${esc(o.title)}</h2><dl><dt>${esc(T("loc.addr"))}</dt><dd>${esc(addr)}</dd>${S("tel") ? `<dt>${esc(T("loc.tel"))}</dt><dd><a href="tel:${esc(S("tel").replace(/[^0-9+]/g, ""))}">${esc(S("tel"))}</a></dd>` : ""}${S("fax") ? `<dt>${esc(T("loc.fax"))}</dt><dd>${esc(S("fax"))}</dd>` : ""}${S("email") ? `<dt>${esc(T("loc.email"))}</dt><dd><a href="mailto:${esc(S("email"))}">${esc(S("email"))}</a></dd>` : ""}</dl>
 <p class="maps"><a class="btn sm" href="https://map.naver.com/p/search/${encodeURIComponent(qa)}" target="_blank" rel="noopener">${esc(T("loc.naver"))}</a><a class="btn sm" href="https://map.kakao.com/?q=${encodeURIComponent(qa)}" target="_blank" rel="noopener">${esc(T("loc.kakao"))}</a><a class="btn sm" href="https://www.google.com/maps/search/${encodeURIComponent(qa)}" target="_blank" rel="noopener">${esc(T("loc.google"))}</a></p></div></div>` };
  }
  if (app === "inquiry") {
    return { body: `<div class="inq-page" style="max-width:980px"><p class="tit-s" style="margin:0 0 30px">${esc(T("main.inq_lead"))}${S("tel") ? ` · TEL <a href="tel:${esc(S("tel").replace(/[^0-9+]/g, ""))}">${esc(S("tel"))}</a>` : ""}</p>${inquiryForm(c, false)}</div>` };
  }
  if (app === "certreq") {
    const id = "cq";
    return { body: `<div style="max-width:980px"><p class="tit-s" style="margin:0 0 30px">${esc(T("certreq.lead"))}</p>
<form class="qform wide" data-coll="certreqs" data-done="${esc(T("certreq.done"))}" novalidate>
 ${hp(c)}
 ${fld(c, id + "o", "form.org", "org", { req: 1, ac: "organization" })}${fld(c, id + "n", "form.name", "name", { req: 1, ac: "name" })}
 ${fld(c, id + "t", "form.tel", "tel", { req: 1, type: "tel", ac: "tel" })}${fld(c, id + "e", "form.email", "email", { req: 1, type: "email", ac: "email" })}
 ${fld(c, id + "p", "certreq.project", "project", { req: 1, full: 1, val: c.q("project").slice(0, 300) })}
 ${fld(c, id + "u", "certreq.purpose", "purpose", { full: 1 })}
 ${fld(c, id + "m", "form.message", "message", { area: 1, full: 1, max: 3000 })}
 ${agreeRow(c, id, T("certreq.send"))}
</form></div>` };
  }
  if (app === "apply") {
    const jobs = list("jobs", "status = '게시' && state = '모집 중' && online_apply = true" + (c.en ? " && title_en != ''" : ""), "-created");
    if (!jobs.length) return { body: `<div class="empty">${esc(T("apply.none"))}${c.boardMenu("jobs") ? `<p style="margin-top:20px"><a class="btn" href="${c.boardUrl("jobs")}">${esc(c.name(c.boardMenu("jobs")))}</a></p>` : ""}</div>` };
    const id = "ap", sel = c.q("job");
    return { body: `<div style="max-width:980px"><form class="qform wide" data-coll="applications" data-done="${esc(T("apply.done"))}" novalidate enctype="multipart/form-data">
 ${hp(c)}
 <label class="f full" for="${id}j"><span>${esc(T("apply.job"))} <span class="req">*<span class="sr-only">${esc(T("form.req"))}</span></span></span><select id="${id}j" name="job" required><option value="">${esc(T("form.choose"))}</option>${jobs.map((j) => `<option value="${j.id}"${j.id === sel ? " selected" : ""}>${esc(jobT(c, j, "title"))}</option>`).join("")}</select></label>
 ${fld(c, id + "n", "form.name", "name", { req: 1, ac: "name" })}${fld(c, id + "t", "form.tel", "tel", { req: 1, type: "tel", ac: "tel" })}
 ${fld(c, id + "e", "form.email", "email", { req: 1, type: "email", ac: "email" })}${fld(c, id + "c", "apply.career", "career", {})}
 ${fld(c, id + "m", "apply.message", "message", { area: 1, full: 1, max: 3000 })}
 ${fld(c, id + "r", "apply.resume", "resume", { type: "file", multi: 1, full: 1 })}
 ${agreeRow(c, id, T("apply.send"))}
</form></div>` };
  }
  if (app === "video") {
    const v = first("main_sections", "key = 'video'");
    const id = v ? ytId((json(v, "settings") || {}).youtube) : "";
    return { body: id ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?rel=0&amp;cc_load_policy=1&amp;hl=${c.lang}" title="${esc(o.title)}" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>` : `<div class="empty">${esc(T("video.none"))}</div>` };
  }
  if (app === "sitemap") return { body: sitemapBody(c) };
  if (app === "ci") return { body: ciBody(c) };
  return null;
}

// ───────────────────────── CI (로고·색상·글꼴) ─────────────────────────
// 로고 설명 글은 "페이지 편집"의 같은 주소(company/ci) 페이지가 이 화면 위에 나옴. 색·글꼴 값은 홈페이지 스타일(site.css)과 같은 값
const CI_COLORS = [
  ["UBIS Blue", "유비스 블루", "#187EC3", "--ci-blue", "심볼 왼쪽 면", "Left shape of the symbol"],
  ["UBIS Red", "유비스 레드", "#E50522", "--ci-red", "심볼 오른쪽 면", "Right shape of the symbol"],
  ["Navy", "네이비", "#1D395E", "--navy", "홈페이지 대표색 — 바닥글·버튼·제목 띠", "Main web color — footer, buttons, bands"],
  ["Accent Red", "강조 레드", "#BC1616", "--red", "홈페이지 강조색 — 메뉴 선택·작은 제목", "Accent — active menu, eyebrow text"],
  ["Ink", "본문 글자", "#222222", "--ink", "본문 글자", "Body text"],
  ["Sub", "보조 글자", "#5F5F5F", "--sub", "설명·날짜 등 보조 글자", "Secondary text"],
  ["Line", "구분선", "#DDDDDD", "--line", "표·카드 테두리", "Borders"],
  ["Background", "바탕", "#F4F5F7", "--bg", "회색 바탕 구역", "Light background"],
];
const rgbOf = (hex) => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255].join(", "); };
function ciBody(c) {
  const en = c.en, ko = (k, e) => (en ? e : k);
  const name = en ? c.S("name_en") || "Hanbang UBIS" : c.S("name_ko") || "한방유비스(주)";
  const dl = (href, label) => `<a class="btn sm" href="${href}" download>${esc(label)} ↓</a>`;
  return `<div class="ci">
 <section aria-labelledby="ci-logo"><h2 id="ci-logo">${ko("시그니처", "Signature")}</h2>
  <p class="ci-lead">${ko("심볼과 국문·영문 회사명을 한 덩어리로 묶은 기본 로고입니다. 밝은 바탕에는 컬러, 어두운 바탕에는 흰색 로고를 씁니다.", "The symbol combined with the Korean and English company names. Use the color logo on light backgrounds and the white logo on dark backgrounds.")}</p>
  <div class="ci-logos"><figure><div class="pv"><img src="/assets/img/logo_a.png" alt="${esc(name + ko(" 컬러 로고", " color logo"))}"></div><figcaption>${ko("컬러 — 밝은 바탕", "Color — light backgrounds")} ${dl("/assets/img/logo_a.png", "PNG")}</figcaption></figure>
  <figure><div class="pv dk"><img src="/assets/img/logo_w.png" alt="${esc(name + ko(" 흰색 로고", " white logo"))}"></div><figcaption>${ko("흰색 — 어두운 바탕", "White — dark backgrounds")} ${dl("/assets/img/logo_w.png", "PNG")}</figcaption></figure></div>
 </section>
 <section aria-labelledby="ci-sym"><h2 id="ci-sym">${ko("심볼", "Symbol")}</h2>
  <div class="ci-sym"><div class="pv"><img src="/assets/img/ci_symbol.png" alt="${ko("한방유비스 심볼 — 파란 면과 빨간 면이 마주 보고 아래에 UBIS 글자", "Hanbang UBIS symbol — a blue and a red shape facing each other above the word UBIS")}"></div>
  <ul><li><b class="sw-dot" style="background:#187EC3"></b>${ko("파란 면 — 유비스 블루", "Blue shape — UBIS Blue")}</li><li><b class="sw-dot" style="background:#E50522"></b>${ko("빨간 면 — 유비스 레드", "Red shape — UBIS Red")}</li><li><b class="sw-dot" style="background:#000"></b>${ko("UBIS 글자 — 검정 (어두운 바탕에서는 흰색)", "UBIS wordmark — black (white on dark backgrounds)")}</li></ul></div>
 </section>
 <section aria-labelledby="ci-color"><h2 id="ci-color">${ko("색상", "Colors")}</h2>
  <p class="ci-lead">${ko("로고 색 2가지와 홈페이지에 쓰는 색입니다. 홈페이지 스타일(CSS)에서는 변수 이름으로 씁니다.", "Two logo colors and the web colors. In the site stylesheet (CSS) they are used as variables.")}</p>
  <ul class="ci-colors">${CI_COLORS.map((x) => `<li><span class="sw" style="background:${x[2]}" aria-hidden="true"></span><h3>${esc(en ? x[0] : x[1])}</h3><p class="u">${esc(en ? x[5] : x[4])}</p>
   <dl><dt>HEX</dt><dd><code>${x[2]}</code></dd><dt>RGB</dt><dd><code>${rgbOf(x[2])}</code></dd><dt>CSS</dt><dd><code>var(${x[3]})</code></dd></dl></li>`).join("")}</ul>
  <pre class="ci-code" tabindex="0" aria-label="CSS"><code>:root {
${CI_COLORS.map((x) => `  ${x[3]}: ${x[2].toLowerCase()};`).join("\n")}
}</code></pre>
 </section>
 <section aria-labelledby="ci-font"><h2 id="ci-font">${ko("글꼴", "Typography")}</h2>
  <p class="ci-lead">${ko("홈페이지 글꼴은 Pretendard(무료 글꼴, SIL 오픈 폰트 라이선스)입니다. 없는 환경에서는 맑은 고딕으로 보입니다.", "The web typeface is Pretendard (free, SIL Open Font License), falling back to Malgun Gothic.")}</p>
  <div class="ci-font">${[["700", ko("굵게 · 제목", "Bold · Headings")], ["600", ko("약간 굵게 · 소제목", "SemiBold · Subheadings")], ["400", ko("보통 · 본문", "Regular · Body")]].map((w) => `<div><p class="smp" style="font-weight:${w[0]}">${ko("사람과 공간을 지키는 엔지니어링", "Engineering that protects people and places")}</p><p class="u">Pretendard ${w[0]} — ${esc(w[1])}</p></div>`).join("")}</div>
  <pre class="ci-code" tabindex="0" aria-label="CSS"><code>font-family: Pretendard, "Malgun Gothic", sans-serif;</code></pre>
 </section>
 <section aria-labelledby="ci-rule"><h2 id="ci-rule">${ko("사용 기준", "Usage")}</h2>
  <ul class="ci-rules"><li>${ko("로고 둘레에는 심볼 너비의 절반 이상 여백을 둡니다.", "Keep clear space of at least half the symbol width around the logo.")}</li>
  <li>${ko("화면에서 시그니처는 가로 120px보다 작게 쓰지 않습니다. 더 작을 때는 심볼만 씁니다.", "Do not use the signature narrower than 120px on screen; use the symbol alone instead.")}</li>
  <li>${ko("로고의 비율·색을 바꾸거나 기울이거나 그림자·테두리를 넣지 않습니다.", "Do not stretch, recolor, rotate or add shadows or outlines to the logo.")}</li>
  <li>${ko("사진 위에 놓을 때는 글자가 또렷하게 보이는 밝기의 바탕에 놓습니다.", "On photos, place the logo only where it stays clearly legible.")}</li></ul>
 </section>
</div>`;
}

// ───────────────────────── 정책 문서·사이트맵 ─────────────────────────
function policyView(c, slug) {
  const T = c.T, S = c.S;
  let title, html;
  if (slug === "email-policy") { title = T("footer.noemail"); html = `<p>${esc(T("noemail.body"))}</p>`; }
  else if (slug === "terms") { title = T("footer.terms"); html = clean(c.en ? S("terms_en") || S("terms_ko") : S("terms_ko")); }
  else {
    title = T("footer.privacy");
    html = clean(c.en ? S("privacy_en") || S("privacy_ko") : S("privacy_ko"));
    if (S("privacy_officer")) html += `<h2>${c.en ? "Privacy Officer" : "개인정보 보호책임자"}</h2><p>${esc(S("privacy_officer"))}${S("privacy_email") ? ` · <a href="mailto:${esc(S("privacy_email"))}">${esc(S("privacy_email"))}</a>` : ""}</p>`;
  }
  if (!String(html).replace(/<[^>]+>/g, "").trim()) html = `<p>${esc(T("page.ready"))}</p>`;
  return W.page(c, { title, body: subWrap(c, { title, body: `<div class="policy"><div class="ed">${html}</div></div>` }) });
}
function sitemapBody(c) {
  return `<div class="sitemap">${c.tops.filter((m) => m.getBool("show_pc") || m.getBool("show_mo") || c.kids(m).length).map((m) => `<section><h2><a href="${esc(c.href(m))}">${esc(c.name(m))}</a></h2><ul>${c.kids(m).map((k) => `<li><a href="${esc(c.href(k))}"${c.nw(k)}>${esc(c.name(k))}</a></li>`).join("")}</ul></section>`).join("")}</div>`;
}
function sitemapView(c) {
  const title = c.T("footer.sitemap");
  return W.page(c, { title, body: subWrap(c, { title, body: sitemapBody(c) }) });
}

module.exports = { handle };
