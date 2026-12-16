import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Switch, useToast } from "../components/ui";
import { useAuth } from "../lib/auth";
import { dragProps, move, saveOrder } from "../lib/order";
import { errText, fileUrl, pb, type Rec } from "../lib/pb";

export default function MainSections() {
  const { level } = useAuth(); const lv = level("main"); const toast = useToast();
  const [items, setItems] = useState<Rec[]>([]);
  const [curId, setCurId] = useState("");
  const [st, setSt] = useState<any>({});
  const [from, setFrom] = useState<number | null>(null);
  const load = useCallback(async () => { const r = (await pb.collection("main_sections").getFullList({ sort: "sort" })) as Rec[]; setItems(r); return r; }, []);
  const pick = (r: Rec) => { setCurId(r.id); setSt(JSON.parse(JSON.stringify(r.settings || {}))); };
  useEffect(() => { load().then((r) => r[0] && pick(r[0])); }, []); // eslint-disable-line
  const cur = items.find((x) => x.id === curId);
  const ro = lv < 2;
  const locked = items.filter((x) => x.locked), free = items.filter((x) => !x.locked);

  const toggle = async (r: Rec, on: boolean) => {
    try { await pb.collection("main_sections").update(r.id, { visible: on }); toast(`${r.name} 영역을 ${on ? "보이게" : "숨김으로"} 바꿨습니다`); load(); }
    catch (e) { toast("바꾸지 못했습니다 — " + errText(e)); }
  };
  const saveSettings = async () => {
    if (!cur) return;
    try { await pb.collection("main_sections").update(cur.id, { settings: st }); toast("저장했습니다 — 메인 화면에 반영되었습니다"); load(); }
    catch (e) { toast("저장하지 못했습니다 — " + errText(e)); }
  };
  const S = (k: string, v: any) => setSt((p: any) => ({ ...p, [k]: v }));
  const arr = (k: string): any[] => st[k] || [];
  const setRow = (k: string, i: number, f: string, v: any) => S(k, arr(k).map((x, j) => (j === i ? (typeof x === "object" ? { ...x, [f]: v } : v) : x)));
  const addRow = (k: string, v: any) => S(k, [...arr(k), v]);
  const delRow = (k: string, i: number) => S(k, arr(k).filter((_, j) => j !== i));
  // 사진: 이 영역 기록(images)에 올리고 파일 이름을 설정에 넣음. "/assets/…"는 기본 사진
  const imgSrc = (n?: string) => (!n ? "" : n.startsWith("/assets/") ? "/api/site" + n : n.startsWith("/") ? n : cur ? fileUrl(cur, n, "400x300") : "");
  const upload = async (f: File, put: (name: string) => void) => {
    if (!cur) return;
    try {
      const before = new Set<string>(cur.images || []);
      const r = (await pb.collection("main_sections").update(cur.id, { "images+": f })) as Rec;
      const added = ((r.images as string[]) || []).find((x) => !before.has(x));
      setItems((p) => p.map((x) => (x.id === r.id ? { ...x, images: r.images } : x)));
      if (added) put(added);
      toast("사진을 올렸습니다 — 저장을 눌러야 홈페이지에 반영됩니다");
    } catch (e) { toast("올리지 못했습니다 — " + errText(e)); }
  };
  const imgPick = (val: string | undefined, put: (name: string) => void) => <div className="imgpick" style={{ display: "flex", gap: 10, alignItems: "center" }}>
    {val ? <img src={imgSrc(val)} alt="" style={{ width: 96, height: 64, objectFit: "cover", borderRadius: 4, background: "#e5e7eb" }} /> : <span className="help">사진 없음</span>}
    {!ro && <label className="btn sm" style={{ cursor: "pointer" }}>사진 바꾸기<input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f, put); e.target.value = ""; }} /></label>}</div>;
  const tx = (label: string, k: string, o?: { area?: boolean; ph?: string }) => <div className="f full"><label>{label}</label>{o?.area ? <textarea rows={3} value={st[k] || ""} disabled={ro} onChange={(e) => S(k, e.target.value)} /> : <input value={st[k] || ""} disabled={ro} placeholder={o?.ph} onChange={(e) => S(k, e.target.value)} />}</div>;
  const titles = (sub = true) => <div className="grid2" style={{ marginBottom: 14 }}>{tx("영역 제목 (국문)", "title_ko")}{tx("영역 제목 (영문)", "title_en")}{sub && <>{tx("설명 한 줄 (국문)", "sub_ko")}{tx("설명 한 줄 (영문)", "sub_en")}</>}</div>;
  const ri = (k: string, i: number, f: string, ph: string, area?: boolean) => { const x = arr(k)[i] || {}; return area ? <textarea rows={3} value={x[f] || ""} disabled={ro} placeholder={ph} aria-label={ph} onChange={(e) => setRow(k, i, f, e.target.value)} /> : <input value={x[f] || ""} disabled={ro} placeholder={ph} aria-label={ph} onChange={(e) => setRow(k, i, f, e.target.value)} />; };
  const card = (k: string, i: number, children: React.ReactNode) => <div key={i} style={{ border: "1px solid var(--line)", borderRadius: 6, padding: 12, marginBottom: 10, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, position: "relative" }}>{children}{!ro && <button className="btn sm ghost" style={{ position: "absolute", top: 6, right: 6 }} onClick={() => delRow(k, i)} aria-label="삭제">×</button>}</div>;

  const row = (r: Rec, i: number, list: Rec[]) => (
    <li key={r.id} className={(r.id === curId ? "sel " : "") + (r.visible ? "" : "off")} onClick={() => pick(r)}
      {...(r.locked ? {} : dragProps(i, { from, setFrom, enabled: lv >= 2, onDrop: async (a, b) => { const next = move(list, a, b); try { await saveOrder("main_sections", [...locked, ...next].map((x) => x.id), Object.fromEntries(items.map((x) => [x.id, x.sort]))); toast("순서를 바꿨습니다"); load(); } catch (e) { toast(errText(e)); } } }))}>
      <span className="hd2">{r.locked ? "🔒" : "⠿"}</span>
      <span><b>{r.name}</b><small>{summary(r)}</small></span>
      {r.key === "hero" ? <span className="help">항상 보임</span> : lv >= 3 ? <Switch on={!!r.visible} onChange={(v) => toggle(r, v)} label="노출" /> : <span />}
    </li>
  );

  let body: React.ReactNode = null;
  if (cur) switch (cur.key) {
    case "gate": body = <>
      <p className="help" style={{ marginBottom: 10 }}>홈페이지에 들어오면 맨 먼저 뜨는 회사 선택 화면입니다. 한방유비스를 고르면 바로 메인으로, 다른 회사는 그 홈페이지로 이동합니다.</p>
      <div className="f"><label>회사 (순서대로 나옴)</label>
        <table className="gtt"><thead><tr><th>회사</th><th>영문</th><th>홈페이지 주소</th><th>소개 한 줄</th><th>이 사이트</th><th /></tr></thead><tbody>
          {arr("companies").map((c, i) => <tr key={i}>
            <td><input value={c.name} disabled={ro} onChange={(e) => setRow("companies", i, "name", e.target.value)} /></td>
            <td><input value={c.en} disabled={ro} onChange={(e) => setRow("companies", i, "en", e.target.value)} /></td>
            <td><input value={c.url} disabled={ro || c.me} placeholder={c.me ? "(지금 홈페이지)" : "https://"} onChange={(e) => setRow("companies", i, "url", e.target.value)} /></td>
            <td><input value={c.desc} disabled={ro} placeholder="소개 입력" onChange={(e) => setRow("companies", i, "desc", e.target.value)} /></td>
            <td style={{ textAlign: "center" }}><input type="radio" name="me" checked={!!c.me} disabled={ro} onChange={() => S("companies", arr("companies").map((x, j) => ({ ...x, me: j === i })))} /></td>
            <td>{!ro && !c.me && <button className="btn sm ghost" onClick={() => S("companies", arr("companies").filter((_, j) => j !== i))}>×</button>}</td>
          </tr>)}</tbody></table>
        {!ro && <button className="btn sm" style={{ marginTop: 8 }} onClick={() => S("companies", [...arr("companies"), { name: "", en: "", url: "", desc: "", me: false }])}>+ 회사 추가</button>}</div>
      <div className="grid2" style={{ marginTop: 12 }}>
        <div className="f"><label>다시 뜨는 기준</label><select value={st.repeat} disabled={ro} onChange={(e) => S("repeat", e.target.value)}>{["새로 접속할 때마다 한 번", "하루에 한 번", "처음 한 번만"].map((o) => <option key={o}>{o}</option>)}</select></div>
        <div className="f"><label>"다음부터 바로 한방유비스로"</label><select value={st.remember ? "보이기" : "숨기기"} disabled={ro} onChange={(e) => S("remember", e.target.value === "보이기")}><option>보이기</option><option>숨기기</option></select></div>
      </div></>; break;
    case "hero": body = <><p>첫 화면 사진·문구는 <Link to="/banner" style={{ color: "var(--blue)", fontWeight: 700 }}>메인 배너</Link>에서 고칩니다.</p>
      <div className="f" style={{ marginTop: 12, maxWidth: 240 }}><label>넘김 간격</label><select value={st.interval || 6} disabled={ro} onChange={(e) => S("interval", Number(e.target.value))}>{[4, 6, 8, 10].map((n) => <option key={n} value={n}>{n}초</option>)}</select></div></>; break;
    case "clients": body = <div className="f"><label>발주처 이름 (로고는 사용 허락 받은 것만)</label>
      <div className="chiplist">{arr("items").map((x, i) => <span key={i}>{x}{!ro && <button onClick={() => S("items", arr("items").filter((_, j) => j !== i))}>×</button>}</span>)}</div>
      {!ro && <form style={{ display: "flex", gap: 6, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); const i = (e.currentTarget.elements.namedItem("n") as HTMLInputElement); if (i.value.trim()) { S("items", [...arr("items"), i.value.trim()]); i.value = ""; } }}><input name="n" placeholder="발주처 이름" /><button className="btn sm">추가</button></form>}</div>; break;
    case "nums": body = <>{titles(false)}
      <div className="grid2">{tx("소개 글 (국문)", "text_ko", { area: true })}{tx("소개 글 (영문)", "text_en", { area: true })}</div>
      <div className="f"><label>왼쪽 사진</label>{imgPick(st.img, (n) => S("img", n))}</div>
      <div className="grid2">{tx("사진 설명 (국문, 화면 낭독용)", "alt_ko")}{tx("사진 설명 (영문)", "alt_en")}</div>
      <div className="f"><label>숫자 (숫자만 쓰면 0부터 올라가며 보임)</label>
      {arr("items").map((x, i) => <div key={i} className="numrow"><input value={x.v} disabled={ro} onChange={(e) => setRow("items", i, "v", e.target.value)} /><input value={x.ko} disabled={ro} placeholder="설명 (국문)" onChange={(e) => setRow("items", i, "ko", e.target.value)} /><input value={x.en} disabled={ro} placeholder="설명 (영문)" onChange={(e) => setRow("items", i, "en", e.target.value)} />{!ro && <button className="btn sm ghost" onClick={() => S("items", arr("items").filter((_, j) => j !== i))}>×</button>}</div>)}
      {!ro && <button className="btn sm" onClick={() => S("items", [...arr("items"), { v: "0", ko: "", en: "" }])}>+ 숫자 추가</button>}</div></>; break;
    case "biz": body = <>{titles()}
      <div className="f"><label>사업 (사진 위에 이름·설명이 보이고, 누르면 연결 주소로 이동)</label>
      {arr("items").map((_, i) => card("items", i, <>
        <div style={{ gridColumn: "1 / -1" }}>{imgPick(arr("items")[i].img, (n) => setRow("items", i, "img", n))}</div>
        {ri("items", i, "h_ko", "이름 (국문)")}{ri("items", i, "h_en", "이름 (영문)")}
        {ri("items", i, "p_ko", "설명 (국문)")}{ri("items", i, "p_en", "설명 (영문)")}
        {ri("items", i, "alt_ko", "사진 설명 (국문)")}{ri("items", i, "alt_en", "사진 설명 (영문)")}
        {ri("items", i, "link", "연결 주소 (예: /business/design)")}</>))}
      {!ro && <button className="btn sm" onClick={() => addRow("items", { img: "", h_ko: "", h_en: "", p_ko: "", p_en: "", alt_ko: "", alt_en: "", link: "" })}>+ 사업 추가</button>}</div></>; break;
    case "who": body = <>{titles()}
      <div className="f"><label>발주처 유형 (목록은 한 줄에 하나)</label>
      {arr("items").map((_, i) => card("items", i, <>
        {ri("items", i, "h_ko", "유형 (국문)")}{ri("items", i, "h_en", "유형 (영문)")}
        {ri("items", i, "q_ko", "질문 (국문)")}{ri("items", i, "q_en", "질문 (영문)")}
        {ri("items", i, "li_ko", "목록 (국문)", true)}{ri("items", i, "li_en", "목록 (영문)", true)}</>))}
      {!ro && <button className="btn sm" onClick={() => addRow("items", { h_ko: "", h_en: "", q_ko: "", q_en: "", li_ko: "", li_en: "" })}>+ 유형 추가</button>}</div></>; break;
    case "quick": body = <>{titles(false)}
      <div className="f"><label>바로가기 (주소는 /pr/downloads 처럼 홈페이지 주소, 또는 https://)</label>
      {arr("items").map((_, i) => <div key={i} className="numrow">{ri("items", i, "ko", "이름 (국문)")}{ri("items", i, "en", "이름 (영문)")}{ri("items", i, "url", "주소")}{!ro && <button className="btn sm ghost" onClick={() => delRow("items", i)} aria-label="삭제">×</button>}</div>)}
      {!ro && <button className="btn sm" onClick={() => addRow("items", { ko: "", en: "", url: "" })}>+ 바로가기 추가</button>}</div></>; break;
    case "cases": body = <>{titles()}<div className="f" style={{ maxWidth: 240 }}><label>보일 개수</label><select value={st.count || 3} disabled={ro} onChange={(e) => S("count", Number(e.target.value))}>{[3, 4, 6].map((n) => <option key={n} value={n}>{n}건</option>)}</select></div>
      <p className="help" style={{ marginTop: 10 }}><Link to="/works" style={{ textDecoration: "underline" }}>실적 관리</Link>에서 "메인 수행 사례에 보이기"를 켠 실적이 나옵니다.</p></>; break;
    case "news": body = <>{titles()}<p className="help" style={{ marginBottom: 10 }}>첫 화면 바로 아래에 대표 사진 + 제목 카드로 보이고, 누르면 그 글로 이동합니다. 사진은 소식 관리의 "대표 사진"을 씁니다.</p><div className="grid2"><div className="f"><label>보일 개수</label><select value={st.count || 4} disabled={ro} onChange={(e) => S("count", Number(e.target.value))}>{[3, 4, 6].map((n) => <option key={n} value={n}>{n}건</option>)}</select></div>
      <div className="f"><label>가져올 글</label><select value={st.source} disabled={ro} onChange={(e) => S("source", e.target.value)}>{["새소식 + 보도자료", "새소식만", "상단 고정 글만"].map((o) => <option key={o}>{o}</option>)}</select></div></div></>; break;
    case "video": body = <>{titles(false)}<div className="f"><label>YouTube 주소</label><input value={st.youtube || ""} disabled={ro} placeholder="https://www.youtube.com/watch?v=..." onChange={(e) => S("youtube", e.target.value)} /><span className="help">웹 접근성 인증: 한글 자막을 켠 영상을 올리세요 (유튜브 스튜디오 › 자막). 말소리가 없는 영상은 내용을 설명하는 글이 따로 있어야 합니다. 홍보센터 › 홍보영상 메뉴도 이 영상을 보여 줍니다.</span></div></>; break;
    default: body = titles();
  }

  return (
    <section className="view on">
      <div className="ph"><div><h1>메인 화면 구성</h1><p>메인 화면에 나오는 영역의 순서와 노출을 정합니다. 맨 위 두 영역(🔒)은 자리가 고정이고, 나머지는 끌어서 순서를 바꿉니다.</p></div></div>
      <div className="mm">
        <section className="panel"><div className="panel-hd"><h2>영역 순서</h2><span className="help">⠿ 끌어서 순서 변경</span></div>
          <div className="panel-bd"><ul className="secs">{locked.map((r, i) => row(r, i, locked))}{free.map((r, i) => row(r, i, free))}</ul></div></section>
        <section className="panel"><div className="panel-hd"><h2>{cur ? cur.name + " 설정" : "영역 설정"}</h2>{cur && lv >= 2 && <button className="btn navy sm" onClick={saveSettings}>저장</button>}</div>
          <div className="panel-bd">{body}</div>
          <div className="panel-bd" style={{ borderTop: "1px solid var(--line)" }}><b style={{ fontSize: 13 }}>화면 순서 미리보기</b>
            <div className="mini">{items.filter((x) => x.visible || x.key === "hero").map((x) => <div key={x.id} className={"mini-b mb-" + x.key}>{x.name}</div>)}</div></div>
        </section>
      </div>
    </section>
  );
}

function summary(r: Rec): string {
  const s = r.settings || {};
  switch (r.key) {
    case "gate": return (s.companies || []).map((c: any) => c.name).join(" · ");
    case "hero": return `메인 배너 · ${s.interval || 6}초마다 넘김`;
    case "biz": case "who": return `${s.title_ko || ""} · ${(s.items || []).length}개`;
    case "quick": return (s.items || []).map((x: any) => x.ko).join(" · ");
    case "clients": return `${(s.items || []).length}곳`;
    case "nums": return (s.items || []).map((x: any) => x.v).join(" · ");
    case "cases": return `실적에서 메인 노출 ${s.count || 3}건`;
    case "news": return `최근 ${s.count || 4}건 · ${s.source || ""}`;
    case "video": return s.youtube ? "영상 연결됨" : "영상 주소 없음";
    default: return s.title_ko || "";
  }
}
