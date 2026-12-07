/* =========================================================
   15초 동안 움직임이 없으면 (Figma '15초 이상 움직임 없을 경우')
   화면 전체가 반투명하게 흐려지고 브랜드 문장과 라바콘이 떠오릅니다.
   모든 페이지 맨 아래에 <script src="idle.js"></script> 한 줄만 넣으면 됩니다
   (화면 요소는 이 파일이 직접 만들고, 모양은 style.css 의 .idle 부분).
   마우스·키보드·스크롤·터치 중 하나라도 있으면 시간을 다시 셉니다.
   ========================================================= */
(function () {
  var IDLE_SEC = 15;            // 몇 초 동안 가만히 있으면 보일지

  // 화면 요소 만들기 — 글을 바꾸려면 아래 문장을 고치세요
  var idle = document.createElement('div');
  idle.className = 'idle';
  idle.id = 'idle';
  idle.hidden = true;
  idle.setAttribute('role', 'dialog');
  idle.setAttribute('aria-modal', 'true');
  idle.setAttribute('aria-label', 'Tomeru 소개');
  idle.tabIndex = -1;            // 화면 전체에 초점을 둬서 X 버튼에 네모 테두리가 생기지 않게
  idle.innerHTML =
    '<p class="idle-text">Rapid Response to Messy Workspaces,<br>Anytime, Anywhere.' +
    '<span>언제, 어디서든<br>어지러운 현장 신속 배치</span></p>' +
    '<button class="idle-close" type="button" aria-label="닫기"></button>' +
    '<img class="idle-cone" src="images/idle-cone.svg" alt="" width="244" height="267">';
  document.body.appendChild(idle);
  var close = idle.querySelector('.idle-close');
  var timer, last = null;

  function show() {
    if (document.body.classList.contains('is-covered')) return restart();   // 홈 첫 화면 막이 덮여 있을 땐 쉬기
    last = document.activeElement;
    idle.hidden = false;
    requestAnimationFrame(function () { idle.classList.add('is-on'); });
    idle.focus({ preventScroll: true });
  }
  function hide() {
    idle.classList.remove('is-on');
    setTimeout(function () { idle.hidden = true; }, 600);
    if (last && last.focus) last.focus({ preventScroll: true });   // 쓰던 곳(예: 방명록 글칸)으로 돌아가기
    restart();
  }
  function restart() {
    clearTimeout(timer);
    timer = setTimeout(show, IDLE_SEC * 1000);
  }
  ['mousemove', 'keydown', 'wheel', 'scroll', 'touchstart', 'pointerdown', 'input'].forEach(function (ev) {
    window.addEventListener(ev, function () { if (idle.hidden) restart(); }, { passive: true, capture: true });
  });
  close.addEventListener('click', hide);
  idle.addEventListener('click', function (e) { if (e.target !== close) hide(); });   // 화면 아무 곳이나 눌러도 닫힘
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !idle.hidden) hide(); });
  restart();
})();
