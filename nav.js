/* =========================================================
   상단 메뉴 고정
   - 메뉴는 style.css 에서 화면 위에 고정(position: fixed)
   - 조금이라도 스크롤하면 is-scrolled → 반투명 흰 띠 + 검정 글자
   - 흰 배경 페이지(About, 제품 상세)는 메뉴 높이만큼 본문을 아래로 내려 가리지 않게
   ========================================================= */
(function () {
  var header = document.querySelector('.site-header');
  if (!header) return;
  var pushDown = header.classList.contains('site-header--dark') && !document.body.classList.contains('page-insta');

  function fit() {
    if (pushDown && !header.classList.contains('is-scrolled')) document.body.style.paddingTop = header.offsetHeight + 'px';
  }
  function onScroll() {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  fit(); onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', fit);   // 스크롤 안 한 상태일 때만 다시 잼
})();
