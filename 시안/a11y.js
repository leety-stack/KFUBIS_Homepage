/* 시안 공통 접근성 (KWCAG 2.2 · WCAG 2.1 AA)
   - 본문 바로가기 링크 (반복 영역 건너뛰기)
   - 국문/영문 버튼: 선택 상태(aria-pressed), 영문 버튼에 lang
   - 휴대폰 메뉴 버튼: 열림 상태(aria-expanded)
   - Family Site: 새 창으로 열린다고 알림
   - 새 창 링크(target=_blank): "새 창" 알림
   setLang() 뒤에 불러야 함 (setLang을 감싸서 상태를 맞춤) */
(function () {
  var en = function () { return document.documentElement.lang === 'en'; };

  // 본문 바로가기
  var main = document.querySelector('main') || document.getElementById('main');
  if (main) {
    if (!main.id) main.id = 'main';
    main.setAttribute('tabindex', '-1');
    var sk = document.createElement('a'); sk.className = 'skip'; sk.href = '#' + main.id; sk.textContent = en() ? 'Skip to content' : '본문 바로가기';
    sk.addEventListener('click', function (e) { e.preventDefault(); main.focus(); main.scrollIntoView(); });
    document.body.insertBefore(sk, document.body.firstChild);
  }

  // 국문/영문 버튼
  function langState() {
    document.querySelectorAll('button[data-l]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.l === document.documentElement.lang ? 'true' : 'false');
      if (b.dataset.l === 'en') b.setAttribute('lang', 'en'); // 보이는 글자(KOR/ENG)가 그대로 이름 — aria-label 을 달면 이름이 어긋남
    });
    if (sk) sk.textContent = en() ? 'Skip to content' : '본문 바로가기';
    document.querySelectorAll('.fam select, footer select, select[name=s]').forEach(function (s) { s.setAttribute('aria-label', en() ? 'Family Site (opens in a new window)' : 'Family Site (선택한 사이트는 새 창으로 열림)'); });
    document.querySelectorAll('.fam button, footer form button, form:has(select[name=s]) button').forEach(function (b) { b.setAttribute('title', en() ? 'Open in a new window' : '새 창으로 이동'); });
  }
  if (typeof window.setLang === 'function') {
    var orig = window.setLang;
    window.setLang = function (l) { orig(l); langState(); };
  }
  langState();

  // 휴대폰 메뉴 버튼: 화면에 보이는 글자(MENU)와 읽는 이름을 맞추고 열림 상태 알림
  document.querySelectorAll('.ham, .mtop button').forEach(function (b) {
    var nav = document.getElementById('mnav') || document.querySelector('.mnav');
    b.removeAttribute('aria-label');
    if (nav) { if (!nav.id) nav.id = 'mnav'; b.setAttribute('aria-controls', nav.id); }
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', function () { setTimeout(function () { b.setAttribute('aria-expanded', nav && (nav.classList.contains('open') || getComputedStyle(nav).display !== 'none') ? 'true' : 'false'); }, 0); });
  });

  // 새 창 링크 알림
  document.querySelectorAll('a[target=_blank]').forEach(function (a) {
    if (!a.querySelector('.sr-only')) { var s = document.createElement('span'); s.className = 'sr-only'; s.textContent = en() ? ' (opens in a new window)' : ' (새 창)'; a.appendChild(s); }
  });
})();
