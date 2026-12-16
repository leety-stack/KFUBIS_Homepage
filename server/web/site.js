/* 한방유비스 대표홈페이지 — 공통 동작
   머리글·휴대폰 메뉴·메인 배너(자동 넘김 + 정지 버튼)·팝업·접수 양식·접속 통계·소식 조회수
   웹 접근성(KWCAG 2.2): 자동으로 넘어가는 배너는 정지 버튼 제공, 동작 줄이기 설정이면 자동 넘김 안 함 */
(function () {
  var html = document.documentElement, EN = html.lang === 'en';
  var $ = function (s, p) { return (p || document).querySelector(s); };
  var $$ = function (s, p) { return [].slice.call((p || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── 머리글: 내리면 흰 바탕 ──
  var hd = $('header.hd-site');
  if (hd && !document.body.classList.contains('sub')) {
    var onScroll = function () { hd.classList.toggle('solid', scrollY > 60); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  // ── 전체 하위메뉴(마우스 올림): 칸마다 위 1단 메뉴 바로 아래에 오게 (로고·오른쪽 버튼 폭이 달라도 맞음) ──
  var gl = $$('.gnb>li'), mi = $('.mega .in');
  function megaAlign() {
    if (!mi || !gl.length) return;
    mi.style.paddingLeft = '';
    var x = gl[0].getBoundingClientRect().left - mi.getBoundingClientRect().left;
    mi.style.paddingLeft = Math.max(0, Math.round(x)) + 'px';
  }
  if (mi) { mi.classList.add('js'); megaAlign(); addEventListener('resize', megaAlign); addEventListener('load', megaAlign); }

  // ── 휴대폰 전체 메뉴 ──
  var mm = $('#mm'), mb = $('.allmenu');
  function mmOpen(o) {
    if (!mm) return;
    mm.classList.toggle('open', o); mb && mb.setAttribute('aria-expanded', o ? 'true' : 'false');
    document.body.style.overflow = o ? 'hidden' : '';
    if (o) { var x = $('.x button', mm); x && x.focus(); } else mb && mb.focus();
  }
  mb && mb.addEventListener('click', function () { mmOpen(true); });
  mm && $('.x button', mm).addEventListener('click', function () { mmOpen(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && mm && mm.classList.contains('open')) mmOpen(false); });

  // ── Family Site ──
  $$('form.fam').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = f.s.value; if (v) window.open(v, '_blank', 'noopener'); });
  });

  // ── 새 창 링크 알림 ──
  $$('a[target=_blank]').forEach(function (a) {
    if (!a.querySelector('.sr-only')) { var s = document.createElement('span'); s.className = 'sr-only'; s.textContent = EN ? ' (opens in a new window)' : ' (새 창)'; a.appendChild(s); }
  });

  // ── 메인 배너: 일정 시간마다 천천히 넘김 (12/11 검토의견 ③), 정지·재생 버튼 ──
  var vis = $('.visual');
  if (vis) {
    var sl = $$('.slide', vis), i = 0, iv = (+vis.dataset.interval || 6) * 1000, timer = null, playing = sl.length > 1 && !reduce, t0 = 0;
    var cur = $('#cur'), cap = $('#cap'), prog = $('#prog'), pp = $('.pp', vis);
    var ICON = { pause: '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="1" y="1" width="3.5" height="10"/><rect x="7.5" y="1" width="3.5" height="10"/></svg>', play: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z"/></svg>' };
    function show(n) {
      sl[i].classList.remove('on'); sl[i].setAttribute('aria-hidden', 'true');
      i = (n + sl.length) % sl.length;
      sl[i].classList.add('on'); sl[i].removeAttribute('aria-hidden');
      $$('a', vis).forEach(function (a) { var on = sl[i].contains(a); a.tabIndex = on || !a.closest('.slide') ? 0 : -1; });
      if (cur) cur.textContent = (i + 1 < 10 ? '0' : '') + (i + 1);
      if (cap) cap.textContent = sl[i].dataset.cap || '';
      restart();
    }
    function tick() {
      if (!playing) return;
      var p = Math.min((performance.now() - t0) / iv, 1);
      if (prog) prog.style.width = (p * 100) + '%';
      if (p >= 1) { show(i + 1); return; }
      timer = requestAnimationFrame(tick);
    }
    function restart() {
      cancelAnimationFrame(timer); t0 = performance.now();
      if (prog) prog.style.width = playing ? '0%' : ((i + 1) / sl.length * 100) + '%';
      if (playing) timer = requestAnimationFrame(tick);
    }
    function setPlay(on) {
      playing = on && sl.length > 1;
      if (pp) { pp.innerHTML = playing ? ICON.pause : ICON.play; pp.setAttribute('aria-label', playing ? (EN ? 'Pause slideshow' : '자동 넘김 정지') : (EN ? 'Play slideshow' : '자동 넘김 재생')); }
      restart();
    }
    if (sl.length) {
      var prev = $('.prev', vis), next = $('.next', vis);
      prev && prev.addEventListener('click', function () { show(i - 1); });
      next && next.addEventListener('click', function () { show(i + 1); });
      pp && pp.addEventListener('click', function () { userPaused = playing; setPlay(!playing); });
      var userPaused = false;
      // 마우스를 올리거나 키보드로 안에 들어오면 잠시 멈춤 (읽는 중에 넘어가지 않게)
      var hold = function (h) { if (userPaused || reduce || sl.length < 2) return; if (h) { playing = false; cancelAnimationFrame(timer); } else setPlay(true); };
      vis.addEventListener('mouseenter', function () { hold(true); });
      vis.addEventListener('mouseleave', function () { hold(false); });
      vis.addEventListener('focusin', function () { hold(true); });
      vis.addEventListener('focusout', function (e) { if (!vis.contains(e.relatedTarget)) hold(false); });
      document.addEventListener('visibilitychange', function () { if (document.hidden) { cancelAnimationFrame(timer); } else if (playing) restart(); });
      sl.forEach(function (s, k) { if (k) s.setAttribute('aria-hidden', 'true'); });
      show(0); setPlay(playing);
    }
  }

  // ── 팝업: "오늘 하루/7일/다시 보지 않기" ──
  $$('.pop').forEach(function (p) {
    var key = 'kf_pop_' + p.dataset.id, until = +localStorage.getItem(key) || 0;
    if (until > Date.now()) { p.remove(); return; }
    p.hidden = false;
    var close = function () { p.remove(); };
    $$('[data-close]', p).forEach(function (b) { b.addEventListener('click', close); });
    $$('[data-hide]', p).forEach(function (b) {
      b.addEventListener('click', function () {
        var d = +b.dataset.hide, t;
        if (d < 0) t = 4e12; else { var x = new Date(); x.setHours(24, 0, 0, 0); t = x.getTime() + (d - 1) * 864e5; }
        localStorage.setItem(key, String(t)); close();
      });
    });
  });

  // ── 접수 양식 (사업 문의·실적증명 요청·입사 지원·자료 요청) ──
  $$('form[data-coll]').forEach(function (f) {
    var msg = $('.msg', f), btn = $('button[type=submit]', f);
    var say = function (t, ok) { if (!msg) return; msg.textContent = t; msg.className = 'msg ' + (ok ? 'ok' : 'err'); };
    var label = function (el) { var l = el.id && f.querySelector('label[for="' + el.id + '"] > span'); if (l) { l = l.cloneNode(true); [].forEach.call(l.querySelectorAll('.req'), function (x) { x.remove(); }); } return ((l && l.textContent) || el.getAttribute('aria-label') || el.name).replace(/\*|\(필수\)|\(required\)/gi, '').trim(); };
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); });
      // 1) 빈 필수 칸: 어느 칸인지 글자로 알리고 그 칸으로 초점 (입력한 값은 지우지 않음)
      var bad = $$('[required]', f).filter(function (x) { return x.type === 'checkbox' ? !x.checked : !String(x.value).trim(); })[0]
        || $$('input[type=email]', f).filter(function (x) { return x.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.value); })[0];
      if (bad) {
        bad.setAttribute('aria-invalid', 'true');
        say(bad.type === 'checkbox' ? (EN ? 'Please agree to the collection of personal information.' : '개인정보 수집·이용에 동의해 주세요.')
          : bad.type === 'email' && bad.value ? (EN ? 'Please check the email address.' : '메일 주소 형식을 확인해 주세요.')
          : (EN ? 'Please fill in: ' : '다음 칸을 입력해 주세요: ') + label(bad), false);
        bad.focus(); return;
      }
      var fd = new FormData(f);
      if (fd.get('agree')) fd.set('agree', 'true');
      fd.set('lang', EN ? 'en' : 'ko');
      if (f.dataset.coll === 'inquiries') fd.set('source', (sessionStorage.getItem('kf_ref') || '') + ' → ' + location.pathname);
      $$('input[type=file]', f).forEach(function (x) { if (!x.files.length) fd.delete(x.name); });
      btn.disabled = true; say(EN ? 'Sending…' : '보내는 중입니다…', true);
      fetch('/api/collections/' + f.dataset.coll + '/records', { method: 'POST', body: fd })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (x) {
          btn.disabled = false;
          if (x.ok) { f.reset(); say(f.dataset.done || (EN ? 'Thank you. We will contact you within one business day.' : '접수되었습니다. 1영업일 안에 연락드립니다.'), true); msg && msg.focus(); return; }
          var d = (x.j && x.j.data) || {}, k = Object.keys(d)[0], el = k && f.elements[k];
          if (el && el.focus) { el.setAttribute('aria-invalid', 'true'); el.focus(); say(label(el) + ': ' + (d[k].message || (EN ? 'please check' : '값을 확인해 주세요')), false); }
          else say((x.j && x.j.message) || (EN ? 'Could not send. Please call us.' : '접수하지 못했습니다. 전화로 문의해 주세요.'), false);
        })
        .catch(function () { btn.disabled = false; say(EN ? 'Network error. Please try again.' : '연결이 끊겼습니다. 다시 시도해 주세요.', false); });
    });
  });

  // ── 소식 조회수 ──
  var nv = $('[data-view-news]');
  if (nv && !sessionStorage.getItem('kf_v_' + nv.dataset.viewNews)) {
    sessionStorage.setItem('kf_v_' + nv.dataset.viewNews, '1');
    fetch('/api/site/view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ coll: 'news', id: nv.dataset.viewNews }) }).catch(function () {});
  }

  // ── 접속 통계 (이름·IP 저장 안 함, 탭마다 무작위 값) ──
  try {
    var sid = sessionStorage.getItem('kf_sid');
    if (!sid) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('kf_sid', sid); }
    if (!sessionStorage.getItem('kf_ref')) sessionStorage.setItem('kf_ref', document.referrer ? document.referrer.replace(/^https?:\/\//, '').slice(0, 120) : '직접 입력');
    var utm = new URLSearchParams(location.search).get('utm_source') || '';
    fetch('/api/site/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ path: location.pathname.replace(/^\/en(?=\/|$)/, '') || '/', ref: document.referrer, utm: utm, sid: sid, lang: EN ? 'en' : 'ko' }) }).catch(function () {});
  } catch (_) {}
})();
