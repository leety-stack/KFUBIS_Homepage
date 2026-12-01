// 웹 접근성 인증(KWCAG 2.2): 사진 설명(대체 텍스트) 확인 — a11y.pb.js 에서 require
// 컬렉션별 [게시·노출 조건, [사진 칸, 국문 설명 칸, 영문 설명 칸]…, 영문 사이트에 보이는지 판단할 칸]
const RULES = {
  works: [(r) => r.getString("status") === "게시", [["image", "image_alt", "image_alt_en"]], "name_en"],
  news: [(r) => r.getString("status") === "게시", [["image", "image_alt", "image_alt_en"], ["photos", "photos_alt", "photos_alt_en"]], "title_en"],
  rnd: [(r) => r.getString("status") === "게시", [["image", "image_alt", "image_alt_en"]], "title_en"],
  certs: [(r) => r.getString("status") === "게시", [["image", "image_alt", "image_alt_en"]], "name_en"],
  timeline: [(r) => r.getString("status") === "게시", [["photo", "photo_alt", "photo_alt_en"]], "text_en"],
  banners: [(r) => r.getBool("visible"), [["image", "alt_ko", "alt_en"], ["image_mo", "alt_ko", "alt_en"]], "title_en"],
  popups: [(r) => r.getBool("visible") && r.getString("kind") !== "글", [["image", "alt_ko", "alt_en"], ["image_mo", "alt_ko", "alt_en"]], "head_en"],
};
const MSG_KO = "사진 설명(대체 텍스트)을 넣어야 게시할 수 있습니다 — 사진을 볼 수 없는 분께 읽어 주는 글입니다 (웹 접근성).";
const MSG_EN = "영문 제목이 있는 글은 영문 사진 설명도 넣어야 게시할 수 있습니다 (웹 접근성).";
const blank = (s) => !String(s || "").trim();

module.exports = {
  /** 게시·노출하려는 레코드의 사진 설명 확인 — 빠졌으면 BadRequestError */
  check(name, r) {
    const RL = RULES[name];
    if (!RL || !RL[0](r)) return;
    const hasEn = !blank(r.getString(RL[2]));
    for (const [img, ko, en] of RL[1]) {
      let has = [].concat(r.getStringSlice(img)).filter((x) => !blank(x)).length > 0;
      try { if (!has) has = r.getUnsavedFiles(img).length > 0; } catch (_) {} // 지금 올리는 사진
      if (!has) continue;
      if (blank(r.getString(ko))) throw new BadRequestError(MSG_KO);
      if (hasEn && blank(r.getString(en))) throw new BadRequestError(MSG_EN);
    }
  },
  /** 페이지 게시본(live) 블록 사진마다 설명 */
  checkPage(r) {
    const s = r.getString("live"); if (!s || s === "null") return;
    let bl = []; try { bl = JSON.parse(s); } catch (_) { return; }
    bl.forEach((b, i) => {
      if (!b || !b.img) return;
      if (!b.alt || blank(b.alt.ko)) throw new BadRequestError(`${i + 1}번째 블록 사진에 설명(대체 텍스트)이 없습니다. 넣어야 게시할 수 있습니다 (웹 접근성).`);
      const hasEn = ["h", "p", "sub"].some((k) => b[k] && !blank(b[k].en));
      if (hasEn && blank(b.alt.en)) throw new BadRequestError(`${i + 1}번째 블록에 영문 글이 있어 영문 사진 설명도 넣어야 게시할 수 있습니다 (웹 접근성).`);
    });
  },
};
