/// <reference path="../pb_data/types.d.ts" />
// 홈페이지 개발(시안 A 기업정통형 확정, 12/16) — 관리자 DB와 화면 연결에 필요한 것
// - 메뉴: 게시판 분류(cat, 쉼표로 여러 개), 연결 방식 "기능 화면(app)" 추가, 시안 A 메뉴 구조로 정리(주소로 찾아 고치고 없으면 만듦)
// - 메인 구성: 사진 파일 칸(images), 바로가기(quick) 추가, 새소식 카드를 첫 화면 바로 아래로, 발주처 띠 숨김
//   사업분야·발주처별 안내·회사 소개 숫자·바로가기 기본 내용
// - 메인 배너 1번 문구: "소방에서 안전까지"로 (내부 검토 의견 ①②), 사실 나열 줄 삭제
// - 페이지 편집: 메뉴별 기본 내용(관리자 "페이지 편집"에서 고침), 검색 노출 › 페이지별 기본 제목
// - 새소식 4건 (시안에 있던 제목, 본문은 관리자에서 채움)
migrate((app) => {
  // ── 메뉴 칸 ──
  const mc = app.findCollectionByNameOrId("menus");
  const lt = mc.fields.getByName("link_type");
  if (lt.values.indexOf("app") < 0) lt.values = lt.values.concat(["app"]);
  if (!mc.fields.getByName("cat")) mc.fields.add(new TextField({ name: "cat", max: 200 }));
  app.save(mc);

  const bySlug = {};
  app.findRecordsByFilter("menus", "id != ''", "", 0, 0).forEach((r) => (bySlug[r.getString("slug")] = r));
  // 옛 주소 → 새 주소 (R&D Center는 연구개발 아래로)
  if (bySlug["business/rnd"] && !bySlug["rnd/center"]) { bySlug["rnd/center"] = bySlug["business/rnd"]; delete bySlug["business/rnd"]; }
  const seen = {};
  const put = (slug, ko, en, type, target, o) => {
    o = o || {};
    let r = bySlug[slug];
    if (!r) r = new Record(mc);
    r.set("slug", slug); r.set("name_ko", ko); r.set("name_en", en); r.set("link_type", type); r.set("target", target || "");
    r.set("cat", o.cat || ""); r.set("parent", o.parent || ""); r.set("sort", o.sort || 0);
    r.set("visible", o.visible !== false); r.set("show_pc", o.pc !== false); r.set("show_mo", o.mo !== false);
    r.set("new_window", false);
    app.save(r);
    seen[r.id] = 1;
    return r;
  };
  const tree = [
    ["company", "회사소개", "Company", "none", "", {}, [
      ["company/ceo", "인사말", "CEO Message", "page", "company/ceo"],
      ["company/vision", "경영이념", "Vision", "page", "company/vision"],
      ["company/history", "연혁", "History", "board", "timeline"],
      ["company/org", "조직도", "Organization", "page", "company/org"],
      ["company/executives", "임원진", "Executives", "board", "execs", { visible: false }], // 임원진 자료 받으면 보이기
      ["company/certs", "인증·수상", "Certifications", "board", "certs"],
      ["company/location", "오시는 길", "Location", "app", "location"]]],
    ["business", "사업분야", "Business", "none", "", {}, [
      ["business/design", "설계", "Design", "page", "business/design"],
      ["business/supervision", "감리", "Supervision", "page", "business/supervision"],
      ["business/research", "방재연구", "Fire Research", "page", "business/research"]]],
    ["projects", "주요실적", "Projects", "board", "works", {}, [
      ["projects/public", "공공·국가기간시설", "Public", "board", "works", { cat: "공공·국가기간" }],
      ["projects/highrise", "초고층·복합시설", "High-rise", "board", "works", { cat: "초고층·복합" }],
      ["projects/industrial", "산업·플랜트", "Industrial", "board", "works", { cat: "산업·플랜트" }],
      ["projects/certificate", "실적증명 요청", "Project Certificate", "app", "certreq"]]],
    ["rnd", "연구개발", "R&D", "none", "", {}, [
      ["rnd/center", "R&D Center", "R&D Center", "page", "rnd/center"],
      ["rnd/projects", "수행과제", "Projects", "board", "rnd"],
      ["rnd/patents", "특허", "Patents", "board", "certs", { cat: "특허" }]]],
    ["esg", "ESG", "ESG", "none", "", {}, [
      ["esg/environment", "환경경영", "Environment", "page", "esg/environment"],
      ["esg/safety", "안전보건", "Safety & Health", "page", "esg/safety"],
      ["esg/quality", "품질경영", "Quality", "page", "esg/quality"],
      ["esg/social", "사회공헌", "Social Contribution", "page", "esg/social"]]],
    ["pr", "홍보센터", "PR", "none", "", {}, [
      ["pr/news", "새소식", "News", "board", "news", { cat: "새소식,수상" }],
      ["pr/press", "보도자료", "Press", "board", "news", { cat: "보도자료" }],
      ["pr/downloads", "회사소개서", "Brochure", "board", "downloads"],
      ["pr/video", "홍보영상", "Video", "app", "video"]]],
    ["careers", "인재채용", "Careers", "none", "", {}, [
      ["careers/jobs", "채용공고", "Jobs", "board", "jobs"],
      ["careers/apply", "입사지원", "Apply", "app", "apply"]]],
    ["contact", "사업 문의", "Contact", "app", "inquiry", { pc: false, mo: false }, []], // 머리글 오른쪽 버튼·하단 버튼이 이 주소로 감
  ];
  tree.forEach((t, i) => {
    const top = put(t[0], t[1], t[2], t[3], t[4], Object.assign({ sort: (i + 1) * 10 }, t[5]));
    t[6].forEach((k, j) => put(k[0], k[1], k[2], k[3], k[4], Object.assign({ parent: top.id, sort: (j + 1) * 10 }, k[5] || {})));
  });
  // 위 목록에 없는 메뉴는 지우지 않고 숨김 (관리자가 만든 메뉴일 수 있음)
  Object.keys(bySlug).forEach((s) => { const r = bySlug[s]; if (!seen[r.id]) { r.set("visible", false); app.save(r); } });

  // ── 메인 구성 ──
  const sc = app.findCollectionByNameOrId("main_sections");
  if (!sc.fields.getByName("images")) sc.fields.add(new FileField({ name: "images", maxSelect: 30, maxSize: 15728640, mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["400x300", "800x0", "1200x0"] }));
  app.save(sc);
  const sec = {};
  app.findRecordsByFilter("main_sections", "id != ''", "", 0, 0).forEach((r) => (sec[r.getString("key")] = r));
  const S = (key, name, sort, visible, settings, merge) => {
    let r = sec[key];
    if (!r) { r = new Record(sc); r.set("key", key); r.set("name", name); }
    let cur = {};
    try { const s = r.getString("settings"); cur = s && s !== "null" ? JSON.parse(s) : {}; } catch (_) {}
    r.set("settings", merge ? Object.assign({}, settings, cur) : Object.assign(cur, settings));
    r.set("sort", sort); r.set("visible", visible);
    if (name) r.set("name", name);
    app.save(r);
  };
  S("gate", "", 10, sec.gate ? sec.gate.getBool("visible") : true, {}, true);
  if (sec.gate) { // 우리 회사 설명도 새 문구로
    const g = JSON.parse(sec.gate.getString("settings") || "{}");
    (g.companies || []).forEach((x) => { if (x.me && x.desc === "공항·초고층·플랜트의 소방설계와 감리") x.desc = "소방에서 안전까지, 사람과 공간을 지키는 엔지니어링"; });
    sec.gate.set("settings", g); app.save(sec.gate);
  }
  S("hero", "첫 화면 (메인 배너)", 20, true, { interval: 6 });
  S("news", "새소식 카드", 30, true, { count: 4, source: "새소식 + 보도자료", title_ko: "새소식", title_en: "News", sub_ko: "한방유비스의 소식을 전합니다", sub_en: "Latest from Hanbang UBIS" }, true);
  S("biz", "사업분야", 40, true, {
    title_ko: "사업분야", title_en: "Business", sub_ko: "설계부터 감리, 연구, R&D까지 네 개 본부가 맡고 있습니다", sub_en: "Four divisions covering design, supervision, research and R&D",
    items: [
      { img: "/assets/img/p_tower1.jpg", alt_ko: "초고층 업무·주거 건축물", alt_en: "High-rise office and residential buildings", h_ko: "설계사업본부", h_en: "Design", p_ko: "건축물 용도와 공간 특성에 맞춘 종합 방재계획, 국내외 기준 적용 설계", p_en: "Fire strategy and system design under Korean and international codes", link: "/business/design" },
      { img: "/assets/img/p_tower4.jpg", alt_ko: "도심 초고층 빌딩 외관", alt_en: "Downtown high-rise exterior", h_ko: "감리사업본부", h_en: "Supervision", p_ko: "소방·전기·통신·기계 감리 — 초고층, 국가기간시설, 대형 건축물", p_en: "Fire, electrical, telecom and mechanical supervision", link: "/business/supervision" },
      { img: "/assets/img/p_tower3.jpg", alt_ko: "초고층 주거·복합 단지", alt_en: "High-rise residential complex", h_ko: "방재연구소", h_en: "Fire Research", p_ko: "성능위주설계, 화재·피난 시뮬레이션, 국내외 방재기준 연구", p_en: "Performance-based design and fire safety research", link: "/business/research" },
      { img: "/assets/img/p_data.jpg", alt_ko: "데이터와 AI 기술을 나타낸 이미지", alt_en: "Image representing data and AI", h_ko: "R&D Center", h_en: "R&D Center", p_ko: "AI 소방설계 솔루션 개발, 과학기술정보통신부 지정 소방안전 빅데이터센터", p_en: "AI fire engineering; designated Fire Safety Big Data Center", link: "/rnd/center" }] }, true);
  S("who", "발주처별 안내", 50, true, {
    title_ko: "이런 발주처와 일합니다", title_en: "Who we work with", sub_ko: "발주처마다 확인하는 것이 다릅니다. 필요한 것부터 보여 드립니다.", sub_en: "What each client asks, and what we provide",
    items: [
      { h_ko: "공공기관 · 공기업", h_en: "Public agencies", q_ko: "\"국가시설을 맡겨도 되나?\"", q_en: "“Can they handle national facilities?”", li_ko: "공항·정부청사 수행 실적\n1급 면허, ISO 인증\n실적증명서 발급", li_en: "Airport, government building track record\nClass 1 license, ISO certifications\nProject certificates on request" },
      { h_ko: "대기업 · 시행사", h_en: "Enterprises & developers", q_ko: "\"우리 같은 건물을 해 봤나?\"", q_en: "“Have they done buildings like ours?”", li_ko: "초고층·사옥 설계\n성능위주설계 심의 대응\nAI 설계 검토(ATC+)", li_en: "Supertall and HQ buildings\nPerformance-based design reviews\nAI design review (ATC+)" },
      { h_ko: "건설사 · 설계사무소", h_en: "Builders & architects", q_ko: "\"공정에 맞춰 대응하나?\"", q_en: "“Can they keep up with our schedule?”", li_ko: "소방 분야 협력 설계\n소방·전기·통신 통합 감리\n해외 기준(NFPA) 적용", li_en: "Fire design as subconsultant\nIntegrated supervision\nInternational codes (NFPA)" },
      { h_ko: "산업시설 · 플랜트", h_en: "Industrial & plants", q_ko: "\"특수 위험을 아나?\"", q_en: "“Do they know special hazards?”", li_ko: "제철·배터리·발전 시설\n특수소화설비 설계\n화재 위험성 평가", li_en: "Steel, battery and power plants\nSpecial suppression systems\nFire risk assessment" }] }, true);
  S("nums", "회사 소개 · 숫자", 60, true, {
    title_ko: "1947년 설립", title_en: "Since 1947", img: "/assets/img/p_lotte.jpg", alt_ko: "롯데월드타워", alt_en: "Lotte World Tower",
    text_ko: "조선소방기자재(주)로 출발해 1970년 정부종합청사에 국내 첫 스프링클러 설비를 시공했고, 이후 공항·초고층·산업시설의 소방설계와 감리를 맡아 왔습니다.",
    text_en: "Founded as Chosun Fire Equipment, we installed Korea's first sprinkler system at the Government Complex in 1970 and have since worked on the country's major airports, supertall towers and plants.",
    items: [{ v: "76", ko: "특허", en: "Patents" }, { v: "20", ko: "수상·인증", en: "Awards & certifications" }, { v: "1급", ko: "소방시설 설계·감리업", en: "Class 1 license" }] });
  S("cases", "수행 사례", 70, true, { title_ko: "수행 사례", title_en: "Case Studies" }, true);
  S("quick", "바로가기", 80, true, { title_ko: "바로가기", title_en: "Quick Links", items: [
    { ko: "회사소개서", en: "Company Profile", url: "/pr/downloads" }, { ko: "인증·면허 현황", en: "Certifications", url: "/company/certs" },
    { ko: "사업 문의", en: "Project Inquiry", url: "/contact" }, { ko: "오시는 길", en: "Location", url: "/company/location" }] }, true);
  S("video", "홍보영상", 90, sec.video ? sec.video.getBool("visible") : false, {}, true);
  S("inq", "사업 문의", 100, true, {}, true);
  S("clients", "발주처 이름 띠", 110, false, {}, true); // 내부 검토 의견 ⑤ 삭제 — 다시 쓰려면 관리자에서 보이기

  // ── 메인 배너 1번 문구 (내부 검토 의견 ①②) ──
  try {
    const b = app.findFirstRecordByFilter("banners", "title_ko = '공항·초고층·플랜트의 소방설계와 감리'");
    b.set("title_ko", "소방에서 안전까지,\n사람과 공간을 지키는 엔지니어링");
    b.set("title_en", "From fire protection to total safety —\nengineering that protects people and places");
    b.set("desc_ko", ""); b.set("desc_en", "");
    app.save(b);
  } catch (_) {}

  // ── 페이지 편집 기본 내용 ──
  const pc = app.findCollectionByNameOrId("pages");
  const T = (ko, en) => ({ ko, en });
  const hero = (ko, en, sko, sen) => ({ t: "hero", img: "", bg: "", sub: T(sko || "", sen || ""), h: T(ko, en) });
  const text = (hko, hen, pko, pen, t) => ({ t: t || "text", img: "", bg: "", h: T(hko, hen), p: T(pko, pen) });
  const cta = (ko, en) => ({ t: "cta", bg: "", link: "inquiry", h: T(ko, en), p: T("사업 문의", "Contact us") });
  const P = {
    "company/vision": ["회사소개 › 경영이념", [
      hero("사람과 공간을 지키는 엔지니어링", "Engineering that protects people and places", "경영이념", "Vision"),
      text("소방에서 안전까지", "From fire protection to total safety", "1947년 소방기자재로 출발한 한방유비스는 소방설계·감리를 넘어 건축물 전 생애의 화재·재난 안전을 책임지는 종합 안전 엔지니어링 회사로 나아갑니다.", "Starting with fire equipment in 1947, Hanbang UBIS is growing beyond fire protection design and supervision into total safety engineering across the life of a building."),
      { t: "nums", bg: "#f1f5f9", items: [{ v: "1947", l: T("설립", "Founded") }, { v: "76", l: T("특허", "Patents") }, { v: "20", l: T("수상·인증", "Awards & certifications") }] },
      text("기술로 신뢰를 쌓습니다", "Building trust through technology", "국내외 기준을 정확히 적용하고, 성능위주설계와 AI·데이터 기술로 더 안전한 공간을 설계합니다.", "We apply domestic and international codes precisely and design safer spaces with performance-based design, AI and data.", "text2")]],
    "company/org": ["회사소개 › 조직도", [
      hero("조직도", "Organization", "본부별 담당 업무", "Divisions"),
      text("설계사업본부", "Design Division", "건축물 용도·공간 특성에 맞춘 종합 방재계획과 소방시설 설계", "Fire strategy and fire protection system design"),
      text("감리사업본부", "Supervision Division", "소방·전기·통신·기계 감리 — 초고층, 국가기간시설, 대형 건축물", "Fire, electrical, telecom and mechanical supervision", "text2"),
      text("방재연구소", "Fire Research Institute", "성능위주설계, 화재·피난 시뮬레이션, 방재기준 연구", "Performance-based design, fire and evacuation simulation"),
      text("R&D Center", "R&D Center", "AI 소방설계 솔루션 개발, 소방안전 빅데이터센터 운영", "AI fire engineering and the Fire Safety Big Data Center", "text2"),
      cta("담당 본부로 바로 연결해 드립니다", "We will connect you to the right division")]],
    "business/design": ["사업분야 › 설계", [
      hero("소방설계", "Fire Protection Design", "설계사업본부", "Design Division"),
      text("건축물에 맞춘 종합 방재계획", "Fire strategy tailored to each building", "건축물 용도와 공간 특성을 분석해 소화·경보·피난·제연 설비를 종합적으로 계획하고, 국내 화재안전기준과 NFPA 등 해외 기준을 적용해 설계합니다.", "We analyze each building's use and spaces to plan suppression, alarm, evacuation and smoke control systems under Korean codes and international standards such as NFPA."),
      text("주요 분야", "Main fields", "공항·정부청사 등 국가기간시설, 초고층·복합시설, 제철·배터리·발전 등 산업 플랜트", "National infrastructure such as airports and government buildings, supertall and mixed-use buildings, and industrial plants", "text2"),
      cta("설계 문의를 남겨 주세요", "Ask us about fire protection design")]],
    "business/supervision": ["사업분야 › 감리", [
      hero("감리", "Supervision", "감리사업본부", "Supervision Division"),
      text("소방·전기·통신 통합 감리", "Integrated fire, electrical and telecom supervision", "설계 도서대로 시공되는지 공정마다 확인하고, 시험·검사와 준공까지 책임지고 관리합니다.", "We check every stage of construction against the design and manage testing, inspection and completion."),
      text("대표 수행", "Representative work", "인천국제공항 1·2단계 감리, 잠실 롯데월드타워 초고층 감리 등", "Incheon International Airport phases 1 and 2, Lotte World Tower supertall supervision and more", "text2"),
      cta("감리 문의를 남겨 주세요", "Ask us about supervision")]],
    "business/research": ["사업분야 › 방재연구", [
      hero("방재연구", "Fire Research", "방재연구소", "Fire Research Institute"),
      text("성능위주설계", "Performance-based design", "화재·피난 시뮬레이션으로 건축물의 실제 위험을 분석하고, 성능위주설계 심의에 대응합니다.", "We analyze real risks with fire and evacuation simulation and support performance-based design reviews."),
      text("방재기준 연구", "Fire safety standards research", "국내외 방재기준을 연구하고 화재 위험성 평가를 수행합니다.", "We research domestic and international standards and carry out fire risk assessments.", "text2"),
      cta("연구·평가 문의를 남겨 주세요", "Ask us about research and assessment")]],
    "rnd/center": ["연구개발 › R&D Center", [
      hero("R&D Center", "R&D Center", "AI와 데이터로 여는 소방 엔지니어링", "Fire engineering powered by AI and data"),
      text("AI 소방설계 솔루션", "AI fire design solutions", "설계 도서 검토를 돕는 AI 솔루션(ATC+) 등 소방설계에 인공지능을 적용하는 기술을 개발합니다.", "We develop AI for fire protection design, including the ATC+ design review solution."),
      text("소방안전 빅데이터센터", "Fire Safety Big Data Center", "과학기술정보통신부 지정 소방안전 빅데이터센터로서 화재·안전 데이터를 모으고 활용합니다.", "As the Fire Safety Big Data Center designated by the Ministry of Science and ICT, we collect and use fire and safety data.", "text2")]],
    "esg/environment": ["ESG › 환경경영", [hero("환경경영", "Environment", "ESG", "ESG"), text("환경을 생각하는 엔지니어링", "Engineering with the environment in mind", "내용은 관리자 \"페이지 편집\"에서 입력합니다.", "Content to be entered in the admin page editor.")]],
    "esg/safety": ["ESG › 안전보건", [hero("안전보건", "Safety & Health", "ESG", "ESG"), text("일하는 사람이 안전한 현장", "Safe sites for everyone", "내용은 관리자 \"페이지 편집\"에서 입력합니다.", "Content to be entered in the admin page editor.")]],
    "esg/quality": ["ESG › 품질경영", [hero("품질경영", "Quality", "ESG", "ESG"), text("품질경영", "Quality management", "내용은 관리자 \"페이지 편집\"에서 입력합니다.", "Content to be entered in the admin page editor.")]],
    "esg/social": ["ESG › 사회공헌", [hero("사회공헌", "Social Contribution", "ESG", "ESG"), text("함께 안전한 사회", "A safer society together", "내용은 관리자 \"페이지 편집\"에서 입력합니다.", "Content to be entered in the admin page editor.")]],
  };
  const now = new Date().toISOString().replace("T", " ");
  Object.keys(P).forEach((slug) => {
    let r; try { r = app.findFirstRecordByFilter("pages", "slug = {:s}", { s: slug }); return; } catch (_) {} // 이미 있으면 그대로
    r = new Record(pc);
    r.set("name", P[slug][0]); r.set("slug", slug); r.set("draft", P[slug][1]); r.set("live", P[slug][1]); r.set("published", now);
    app.save(r);
  });

  // ── 검색 노출 › 페이지별 (없는 주소만) ──
  const sp = app.findCollectionByNameOrId("seo_pages");
  const have = {};
  app.findRecordsByFilter("seo_pages", "id != ''", "", 0, 0).forEach((r) => (have[r.getString("path")] = 1));
  let n = 100;
  tree.forEach((t) => [[t[0], t[1], t[2]]].concat(t[6].map((k) => [k[0], k[1], k[2]])).forEach((m) => {
    const path = "/" + m[0];
    n += 10;
    if (have[path]) return;
    const r = new Record(sp);
    r.set("label", m[1]); r.set("path", path); r.set("title", `${m[1]} | 한방유비스`); r.set("title_en", `${m[2]} | Hanbang UBIS`); r.set("sort", n);
    app.save(r);
  }));

  // ── 새소식 (시안에 있던 제목 — 대표 사진·본문은 관리자에서) ──
  if (!app.findRecordsByFilter("news", "id != ''", "", 1, 0).length) {
    const nc = app.findCollectionByNameOrId("news");
    const file = (f) => { try { return $filesystem.fileFromPath("pb_seed/" + f); } catch (_) { return null; } };
    [["수상", "기후에너지환경부 장관 표창 수상", "Received Minister of Climate, Energy and Environment Commendation", "2025-11-20", "p_tower3.jpg", "초고층 주거·복합 단지", "High-rise residential complex"],
     ["수상", "중소벤처기업부 장관 표창 수상", "Received Minister of SMEs and Startups Commendation", "2025-10-02", "p_tower1.jpg", "초고층 업무·주거 건축물", "High-rise office and residential buildings"],
     ["새소식", "전통시장 AI 전기화재 예방 시스템 국가 R&D 과제 선정", "Selected for national R&D: AI electrical fire prevention for traditional markets", "2025-06-12", "p_data.jpg", "데이터와 AI 기술을 나타낸 이미지", "Image representing data and AI"],
     ["새소식", "2026년 신입·경력 사원 채용 안내", "2026 new graduate and experienced recruitment", "2025-05-30", "p_night.jpg", "도시 야경", "City at night"]].forEach((x) => {
      const r = new Record(nc);
      r.set("cat", x[0]); r.set("title_ko", x[1]); r.set("title_en", x[2]); r.set("publish_at", x[3] + " 09:00:00.000Z"); r.set("status", "게시");
      r.set("body_ko", `<p>${x[1]}</p>`); r.set("body_en", `<p>${x[2]}</p>`);
      const f = file(x[4]); if (f) { r.set("image", f); r.set("image_alt", x[5]); r.set("image_alt_en", x[6]); }
      app.save(r);
    });
  }
}, (app) => {});
