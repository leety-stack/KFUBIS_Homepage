import type { FieldDef } from "./components/fields";
import { showDate, type Rec } from "./lib/pb";
import type { MenuKey } from "./menu";

export interface Col { label: string; get: (r: Rec) => string; mobileHide?: boolean }
export interface BoardDef {
  key: MenuKey; collection: string; title: string; desc: string;
  titleField: string; enField?: string; catField: string; cats: string[];
  sort: string; search: string[]; cols: Col[]; fields: FieldDef[];
  badges?: (r: Rec) => string[];
}

const daysLeft = (d?: string) => (d ? Math.ceil((new Date(d.slice(0, 10)).getTime() - Date.now()) / 864e5) : null);

export const BOARDS: Record<string, BoardDef> = {
  works: {
    key: "works", collection: "works", title: "실적 관리", titleField: "name_ko", enField: "name_en", catField: "type",
    desc: '홈페이지 "실적"과 메인 "수행 사례"에 보이는 내용입니다. 사례(과제·수행·결과)를 채운 실적만 사례로 보입니다.',
    cats: ["공공·국가기간", "초고층·복합", "산업·플랜트"], sort: "-year,sort", search: ["name_ko", "name_en", "client"],
    cols: [{ label: "연도", get: (r) => String(r.year || "") }, { label: "프로젝트", get: (r) => r.name_ko }, { label: "유형", get: (r) => r.type, mobileHide: true }, { label: "범위", get: (r) => r.scope, mobileHide: true }],
    badges: (r) => [r.main ? "메인" : ""].filter(Boolean),
    fields: [
      { name: "type", label: "시설 유형", type: "select", options: ["공공·국가기간", "초고층·복합", "산업·플랜트"] },
      { name: "scope", label: "수행 범위", type: "select", options: ["설계", "감리", "설계+감리", "성능위주설계"] },
      { name: "client", label: "발주처명", type: "text" }, { name: "year", label: "수행 연도", type: "year" },
      { name: "name_ko", label: "프로젝트명 (국문)", type: "text", required: true, full: true },
      { name: "name_en", label: "프로젝트명 (영문)", type: "text", full: true, placeholder: "비워 두면 영문 사이트에서 숨김" },
      { name: "scale", label: "규모 (층수/연면적)", type: "text", placeholder: "예: B6F~38F / 303,737㎡" }, { name: "location", label: "위치", type: "text" },
      { name: "task_ko", label: "사례 — 과제 (국문)", type: "text" }, { name: "task_en", label: "사례 — 과제 (영문)", type: "text" },
      { name: "work_ko", label: "사례 — 수행 (국문)", type: "text" }, { name: "work_en", label: "사례 — 수행 (영문)", type: "text" },
      { name: "result_ko", label: "사례 — 결과 (국문)", type: "text" }, { name: "result_en", label: "사례 — 결과 (영문)", type: "text" },
      { name: "image", label: "대표 사진", type: "image" },
      { name: "image_alt", label: "사진 설명 (대체 텍스트) — 국문", type: "text", placeholder: "예: 인천국제공항 제2여객터미널 전경", help: "사진을 볼 수 없는 분께 읽어 주는 글 — 사진에 무엇이 있는지 한 문장으로. 사진이 있으면 게시할 때 꼭 필요 (웹 접근성)" }, { name: "image_alt_en", label: "사진 설명 (대체 텍스트) — 영문", type: "text", placeholder: "영문 제목이 있으면 필수" },
      { name: "main", label: '메인 "수행 사례"에 보이기', type: "bool" },
      { name: "client_hidden", label: "발주처명 숨기기 (비공개 실적)", type: "bool" },
    ],
  },
  news: {
    key: "news", collection: "news", title: "소식·보도자료", titleField: "title_ko", enField: "title_en", catField: "cat",
    desc: "새소식·보도자료·수상 소식을 올립니다. 게시일을 미래로 정하면 그날 자동으로 홈페이지에 보입니다.",
    cats: ["새소식", "보도자료", "수상"], sort: "-pinned,-publish_at,-created", search: ["title_ko", "title_en"],
    cols: [{ label: "구분", get: (r) => r.cat }, { label: "제목", get: (r) => r.title_ko }, { label: "게시일", get: (r) => showDate(r.publish_at), mobileHide: true }, { label: "조회", get: (r) => (r.views ? Number(r.views).toLocaleString() : "0"), mobileHide: true }],
    badges: (r) => [r.pinned ? "상단 고정" : "", r.status === "게시" && r.publish_at && new Date(r.publish_at) > new Date() ? "예약" : ""].filter(Boolean),
    fields: [
      { name: "cat", label: "구분", type: "select", options: ["새소식", "보도자료", "수상"], required: true },
      { name: "publish_at", label: "게시일 (미래 날짜면 그날 자동 게시)", type: "date" },
      { name: "event_date", label: "행사 날짜 (있으면)", type: "date" },
      { name: "title_ko", label: "제목 (국문)", type: "text", required: true, full: true },
      { name: "title_en", label: "제목 (영문)", type: "text", full: true, placeholder: "비워 두면 영문 사이트에서 숨김" },
      { name: "body_ko", label: "본문 (국문)", type: "editor" }, { name: "body_en", label: "본문 (영문)", type: "editor" },
      { name: "image", label: "대표 사진", type: "image" }, { name: "photos", label: "사진 여러 장 (본문 아래 사진 모음, 40장까지)", type: "files", multiple: true, accept: "image/*" }, { name: "attachments", label: "첨부 파일 (5개까지)", type: "files", multiple: true },
      { name: "image_alt", label: "대표 사진 설명 — 국문", type: "text", placeholder: "예: 수여식 단체 사진", help: "사진을 볼 수 없는 분께 읽어 주는 글 — 사진에 무엇이 있는지 한 문장으로. 사진이 있으면 게시할 때 꼭 필요 (웹 접근성)" }, { name: "image_alt_en", label: "대표 사진 설명 — 영문", type: "text", placeholder: "영문 제목이 있으면 필수" },
      { name: "photos_alt", label: "사진 모음 설명 — 국문", type: "text", placeholder: "예: UBIS ONE AI 업무포털 시연회 현장 사진", help: "사진을 볼 수 없는 분께 읽어 주는 글 — 사진에 무엇이 있는지 한 문장으로. 사진이 있으면 게시할 때 꼭 필요 (웹 접근성)" }, { name: "photos_alt_en", label: "사진 모음 설명 — 영문", type: "text", placeholder: "영문 제목이 있으면 필수" },
      { name: "pinned", label: "목록 맨 위에 고정", type: "bool" },
    ],
  },
  rnd: {
    key: "rnd", collection: "rnd", title: "R&D 과제", titleField: "title_ko", enField: "title_en", catField: "state",
    desc: "연구개발 페이지의 수행 과제 목록입니다.", cats: ["수행 중", "완료"], sort: "-start,-created", search: ["title_ko", "title_en", "org"],
    cols: [{ label: "상태", get: (r) => r.state }, { label: "과제명", get: (r) => r.title_ko }, { label: "기간", get: (r) => [showDate(r.start).slice(0, 7), showDate(r.end).slice(0, 7)].filter(Boolean).join(" ~ "), mobileHide: true }],
    fields: [
      { name: "state", label: "상태", type: "select", options: ["수행 중", "완료"] }, { name: "org", label: "발주 기관", type: "text" },
      { name: "start", label: "시작일", type: "date" }, { name: "end", label: "종료일", type: "date" },
      { name: "title_ko", label: "과제명 (국문)", type: "text", required: true, full: true },
      { name: "title_en", label: "과제명 (영문)", type: "text", full: true, placeholder: "비워 두면 영문 사이트에서 숨김" },
      { name: "summary_ko", label: "요약 (국문)", type: "area" }, { name: "summary_en", label: "요약 (영문)", type: "area" },
      { name: "image", label: "대표 사진", type: "image" },
      { name: "image_alt", label: "사진 설명 (대체 텍스트) — 국문", type: "text", placeholder: "예: 소방 로봇 시험 장면", help: "사진을 볼 수 없는 분께 읽어 주는 글 — 사진에 무엇이 있는지 한 문장으로. 사진이 있으면 게시할 때 꼭 필요 (웹 접근성)" }, { name: "image_alt_en", label: "사진 설명 (대체 텍스트) — 영문", type: "text", placeholder: "영문 제목이 있으면 필수" },
    ],
  },
  certs: {
    key: "certs", collection: "certs", title: "인증·수상·특허", titleField: "name_ko", enField: "name_en", catField: "cat",
    desc: "회사소개 \"인증·수상\"에 쓰입니다. 유효기간을 넣으면 끝나기 30일 전에 대시보드에 알려 줍니다.",
    cats: ["인증", "수상", "특허", "면허"], sort: "cat,-issued,-created", search: ["name_ko", "name_en", "no", "org"],
    cols: [{ label: "구분", get: (r) => r.cat }, { label: "이름", get: (r) => r.name_ko }, { label: "받은 날", get: (r) => showDate(r.issued), mobileHide: true }, { label: "유효기간", get: (r) => showDate(r.expires), mobileHide: true }],
    badges: (r) => { const d = daysLeft(r.expires); return d !== null && d <= 30 ? [d < 0 ? "만료" : "만료 임박"] : []; },
    fields: [
      { name: "cat", label: "구분", type: "select", options: ["인증", "수상", "특허", "면허"], required: true },
      { name: "org", label: "발급 기관", type: "text" }, { name: "no", label: "번호", type: "text" },
      { name: "issued", label: "받은 날", type: "date" }, { name: "expires", label: "유효기간 끝나는 날 (있으면)", type: "date" },
      { name: "name_ko", label: "이름 (국문)", type: "text", required: true, full: true },
      { name: "name_en", label: "이름 (영문)", type: "text", full: true, placeholder: "비워 두면 영문 사이트에서 숨김" },
      { name: "image", label: "증서 이미지", type: "image" },
      { name: "image_alt", label: "증서 설명 (대체 텍스트) — 국문", type: "text", placeholder: "예: 대통령 표창장, 2023년 11월 9일, 한방유비스", help: "사진을 볼 수 없는 분께 읽어 주는 글 — 사진에 무엇이 있는지 한 문장으로. 사진이 있으면 게시할 때 꼭 필요 (웹 접근성)" }, { name: "image_alt_en", label: "증서 설명 (대체 텍스트) — 영문", type: "text", placeholder: "영문 제목이 있으면 필수" },
    ],
  },
  execs: {
    key: "execs", collection: "executives", title: "임원진", titleField: "name_ko", enField: "name_en", catField: "group",
    desc: '회사소개 "임원진"에 보이는 사진과 약력입니다. 순서 칸의 숫자가 작을수록 앞에 나옵니다.',
    cats: ["경영진", "설계사업본부", "감리사업본부", "방재연구소", "R&D센터", "경영기획본부", "해외지사"], sort: "sort,created", search: ["name_ko", "name_en", "title_ko"],
    cols: [{ label: "소속", get: (r) => r.group }, { label: "이름", get: (r) => r.name_ko }, { label: "직함", get: (r) => r.title_ko, mobileHide: true }, { label: "순서", get: (r) => String(r.sort ?? ""), mobileHide: true }],
    fields: [
      { name: "group", label: "소속 (묶음)", type: "select", options: ["경영진", "설계사업본부", "감리사업본부", "방재연구소", "R&D센터", "경영기획본부", "해외지사"] },
      { name: "sort", label: "순서", type: "text" },
      { name: "name_ko", label: "이름 (국문)", type: "text", required: true }, { name: "name_en", label: "이름 (영문)", type: "text", placeholder: "비워 두면 영문 사이트에서 숨김" },
      { name: "title_ko", label: "직함·소속 (국문)", type: "text", placeholder: "예: 전무이사 / 설계사업본부" }, { name: "title_en", label: "직함·소속 (영문)", type: "text" },
      { name: "profile_ko", label: "약력 (국문) — 학력·경력·자격·수상", type: "editor" }, { name: "profile_en", label: "약력 (영문)", type: "editor" },
      { name: "photo", label: "사진", type: "image" },
    ],
  },
  timeline: {
    key: "timeline", collection: "timeline", title: "연혁", titleField: "text_ko", enField: "text_en", catField: "era",
    desc: '회사소개 "연혁"에 연도별로 보입니다. 구간(2020 ~ 등)은 연도로 자동 정해집니다. 사진을 넣고 "크게 보이기"를 켜면 구간마다 사진 카드로 보입니다.',
    cats: ["2020 ~", "2010 ~ 2019", "2000 ~ 2009", "1970 ~ 1999", "1947 ~ 1969"], sort: "-year,-month,-created", search: ["text_ko", "text_en"],
    cols: [{ label: "연도", get: (r) => String(r.year || "") + (r.month ? "." + String(r.month).padStart(2, "0") : "") }, { label: "내용", get: (r) => r.text_ko }, { label: "영문", get: (r) => (r.text_en ? "입력" : "—"), mobileHide: true }],
    badges: (r) => [r.highlight ? "사진 카드" : ""].filter(Boolean),
    fields: [
      { name: "year", label: "연도", type: "year", required: true }, { name: "month", label: "월 (모르면 비움)", type: "text", placeholder: "1~12" },
      { name: "text_ko", label: "내용 (국문)", type: "text", required: true, full: true },
      { name: "text_en", label: "내용 (영문)", type: "text", full: true, placeholder: "비워 두면 영문 사이트에서 숨김" },
      { name: "photo", label: "사진 (있으면)", type: "image" },
      { name: "photo_alt", label: "사진 설명 (대체 텍스트) — 국문", type: "text", placeholder: "예: 성수동 사옥 이전 기념 사진", help: "사진을 볼 수 없는 분께 읽어 주는 글 — 사진에 무엇이 있는지 한 문장으로. 사진이 있으면 게시할 때 꼭 필요 (웹 접근성)" }, { name: "photo_alt_en", label: "사진 설명 (대체 텍스트) — 영문", type: "text", placeholder: "영문 제목이 있으면 필수" },
      { name: "highlight", label: "사진과 함께 크게 보이기", type: "bool" },
    ],
  },
  downloads: {
    key: "downloads", collection: "downloads", title: "자료실", titleField: "name_ko", enField: "name_en", catField: "cat",
    desc: '회사소개서·면허 사본 등 내려받는 자료입니다. "요청 후 발송"으로 두면 이름·회사명을 받고 메일로 보냅니다.',
    cats: ["회사소개서", "면허·등록증", "인증서", "카탈로그"], sort: "cat,-created", search: ["name_ko", "name_en"],
    cols: [{ label: "구분", get: (r) => r.cat }, { label: "자료명", get: (r) => r.name_ko }, { label: "공개", get: (r) => r.access || "누구나", mobileHide: true }, { label: "내려받기", get: (r) => String(r.download_count || 0), mobileHide: true }],
    fields: [
      { name: "cat", label: "구분", type: "select", options: ["회사소개서", "면허·등록증", "인증서", "카탈로그"], required: true },
      { name: "access", label: "공개 방식", type: "select", options: ["누구나", "요청 후 발송"] },
      { name: "name_ko", label: "자료명 (국문)", type: "text", required: true, full: true },
      { name: "name_en", label: "자료명 (영문)", type: "text", full: true },
      { name: "file_ko", label: "파일 (국문판)", type: "files" }, { name: "file_en", label: "파일 (영문판)", type: "files" },
    ],
  },
  jobs: {
    key: "jobs", collection: "jobs", title: "채용공고", titleField: "title", enField: "title_en", catField: "state",
    desc: "인재채용 페이지 공고입니다.", cats: ["모집 중", "마감"], sort: "-created", search: ["title", "title_en", "part"],
    cols: [{ label: "상태", get: (r) => r.state }, { label: "공고명", get: (r) => r.title }, { label: "부문", get: (r) => r.part, mobileHide: true }, { label: "마감", get: (r) => (r.until_filled ? "채용 시 마감" : showDate(r.due)), mobileHide: true }],
    fields: [
      { name: "part", label: "모집 부문", type: "text" }, { name: "career", label: "경력", type: "select", options: ["신입", "경력 3년 이상", "경력 5년 이상", "무관"] },
      { name: "due", label: "마감일", type: "date" }, { name: "state", label: "상태", type: "select", options: ["모집 중", "마감"] },
      { name: "until_filled", label: "마감일 없이 채용 시 마감", type: "bool" },
      { name: "title", label: "공고명", type: "text", required: true, full: true },
      { name: "title_en", label: "공고명 (영문)", type: "text", full: true, placeholder: "비워 두면 영문 사이트에서 숨김" },
      { name: "part_en", label: "모집 부문 (영문)", type: "text" },
      { name: "body", label: "공고 내용", type: "editor" },
      { name: "body_en", label: "공고 내용 (영문)", type: "editor" },
      { name: "online_apply", label: "홈페이지에서 온라인 지원 받기", type: "bool" },
    ],
  },
};
