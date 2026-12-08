/* =========================================================
   Desk 페이지
   1. 전경 → 다이어리   2. 다이어리 화면 크기 맞추기   3. 설명서 접기   4. 도구
   ========================================================= */
(function () {
  /* ----- 0. 이 컴퓨터만 초기화: 주소 끝에 #reset 을 붙여 열면 (예: …/desk.html#reset)
     이 컴퓨터 브라우저에 저장된 방명록 메모지·노트 글·테이프·포스트잇·보양롤 자국을 모두 지웁니다.
     다른 컴퓨터(전시장 컴퓨터)의 기록은 건드리지 않아요. 지우기 전에 한 번 더 물어봐요. */
  if (location.hash === '#reset') {
    history.replaceState(null, '', location.pathname + location.search);   // 주소에서 #reset 지우기
    if (window.confirm('이 컴퓨터에 저장된 방명록 메모지, 노트 글, 붙인 테이프·포스트잇·보양롤을 모두 지울까요?\n(다른 컴퓨터의 기록은 그대로예요)')) {
      Object.keys(localStorage).filter(function (k) { return k.indexOf('tomeru-') === 0; }).forEach(function (k) { localStorage.removeItem(k); });
      window.alert('지웠어요. 방명록 번호도 N.0001 부터 다시 시작해요.');
    }
  }
  var desk = document.getElementById('desk');
  var stage = document.getElementById('stage');
  var noteText = document.getElementById('noteLeft');   // 다이어리에 들어오면 왼쪽 쪽에 바로 쓸 수 있게
  var note = document.getElementById('note');
  // 노트 위에 놓이는 것(메모지·도구 효과)의 겹침 순서: 새로 놓거나 잡은 것이 맨 위
  var topZ = 10;
  function bringTop() { return ++topZ; }

  /* ----- 2. 다이어리 화면을 창 크기에 맞춰 줄이기 (Figma 1920 × 1258 기준) ----- */
  function fitStage() {
    var s = Math.min(desk.clientWidth / 1920, desk.clientHeight / 1258);
    stage.style.setProperty('--s', s.toFixed(4));
  }
  fitStage();
  var t;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fitStage, 100); });

  /* ----- 1. 전경 → 다이어리 ----- */
  var overview = document.getElementById('overview');
  var ovDiary = document.getElementById('ovDiary');
  var ovEnter = ovDiary;   // 다이어리 위 투명 버튼
  ovEnter.addEventListener('click', function () {
    // 전경은 다이어리 위치를 중심으로 커지며 사라짐
    var o = overview.getBoundingClientRect(), r = ovDiary.getBoundingClientRect();
    overview.style.transformOrigin = (r.left + r.width / 2 - o.left) + 'px ' + (r.top + r.height / 2 - o.top) + 'px';
    desk.classList.add('is-entered');
    setTimeout(function () { noteText.focus({ preventScroll: true }); }, 900);
  });
  document.getElementById('backDesk').addEventListener('click', function () {
    desk.classList.remove('is-entered');
    ovEnter.focus({ preventScroll: true });
  });

  /* ----- 3. 설명서 접기 / 펼치기 ----- */
  var manual = document.getElementById('manual');
  var manualToggle = document.getElementById('manualToggle');
  // 설명서 어디를 눌러도 빠지고, 빠진 상태에서 삐져나온 부분을 누르면 돌아옴
  manual.addEventListener('click', function () {
    var folded = manual.classList.toggle('is-folded');
    manualToggle.setAttribute('aria-expanded', String(!folded));
  });

  /* ----- 4. 도구: 누르면 켜지고, 다시 누르면 꺼짐 ----- */
  desk.querySelectorAll('.tool[data-tool]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var on = btn.getAttribute('aria-pressed') !== 'true';
      if (on) offOthers(btn);                       // 한 번에 하나만: 다른 도구는 먼저 끄기
      btn.setAttribute('aria-pressed', String(on));
      btn.querySelectorAll('img').forEach(function (im) {   // 켜면 아이콘이 진한 핑크(#DA84A5)
        im.src = im.getAttribute('src').replace(/(-on)?\.svg$/, on ? '-on.svg' : '.svg');
      });
      // 라바콘 사진은 처음 쓸 때 불러옵니다 (안 쓰면 안 불러옴)
      if (btn.dataset.tool === 'cone' && !document.getElementById('fxCone')) {
        var cone = document.createElement('img');
        cone.className = 'fx-cone';
        cone.id = 'fxCone';
        cone.src = 'images/home-cone.png';   // 홈 Application 칸과 같은 라바콘 사진
        cone.alt = '';
        cone.width = 1024;
        cone.height = 683;
        note.appendChild(cone);
        cone.getBoundingClientRect();   // 붙인 직후 한 번 그려야 떨어지는 움직임이 보입니다
      }
      desk.classList.toggle('use-' + btn.dataset.tool, on);
      showGuide(btn.dataset.tool, on);           // 켠 도구의 사용설명서 (끄면 닫힘)
      if (btn.dataset.tool === 'fence' && on) desk.querySelector('.fx-fence').style.translate = '';   // 켤 때마다 Figma 자리에서
      if (btn.dataset.tool === 'tape') tapeMode(null);   // 테이프 도구를 켜고 끌 때마다 종류는 다시 고르기
      if (btn.dataset.tool === 'eraser') padMode(null);  // 패턴 포스트잇도
      if (on) {                                     // 켠 도구가 지금까지 놓인 것들 위로
        var t = btn.dataset.tool;
        var els = t === 'cone' ? [document.getElementById('fxCone')] : t === 'fence' ? [desk.querySelector('.fx-fence')] : [];
        Array.prototype.forEach.call(els, function (el) { if (el) el.style.zIndex = bringTop(); });
      }
    });
  });

  /* ----- 4-1. 방명록 메모지 (Figma 'Component') -----
     1) 트레이 왼쪽 메모지 누름 → 색 고르기 창(color_default)
     2) 색 고름(color_select) → 그 색 30% 메모지가 마우스를 따라다님
     3) 누른 자리에 100% 로 붙음 → 이름·글 쓰기 (글이 길면 세로로 늘어남)
     4) 다 쓰고 메모지 밖을 누르면 날짜·시간이 찍히고 저장. 아무것도 안 쓰면 떼어짐.
     Esc 또는 메모지 버튼을 다시 누르면 취소. */
  var MEMO_KEY = 'tomeru-memos';
  var MEMO = 180;                                    // 메모지 한 변 (Figma)
  var memoBtn = document.getElementById('memoBtn');
  var colors = document.getElementById('postitColors');
  var ghost = document.getElementById('memoGhost');
  var memoLayer = document.getElementById('memoLayer');
  var memoColor = null;

  function memoLoad() { try { return JSON.parse(localStorage.getItem(MEMO_KEY)) || []; } catch (e) { return []; } }
  function memoStore(all) { try { localStorage.setItem(MEMO_KEY, JSON.stringify(all)); } catch (e) {} }
  function stamp(d) {                                // Figma: 2026.12.07 5:05
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0') +
      ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function toStage(e) {                              // 화면 좌표 → Figma 1920 판 좌표
    var r = stage.getBoundingClientRect(), sc = r.width / stage.offsetWidth;
    return { x: (e.clientX - r.left) / sc, y: (e.clientY - r.top) / sc };
  }
  function grow(ta) {                               // 글이 길면 세로로 늘어남 (다 쓴 상태는 글 칸 105, 쓰는 중은 123)
    var min = ta.closest('.memo.is-done') ? 105 : 123;
    ta.style.height = 'auto'; ta.style.height = Math.max(min, ta.scrollHeight) + 'px';
  }

  function memoMode(on) {
    desk.classList.toggle('is-memo', on);
    memoBtn.setAttribute('aria-pressed', String(on));
    if (!on) {
      desk.classList.remove('is-placing'); memoColor = null;
      colors.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-checked', 'false'); });
    }
  }
  memoBtn.addEventListener('click', function () {
    var on = !desk.classList.contains('is-memo');
    if (on) offOthers(memoBtn);
    memoMode(on);
  });
  // 도구는 한 번에 하나만 — 새로 누른 것이 최우선. 이전에 켜 둔 도구(와 방명록 메모지 붙이기)는 자동으로 꺼짐
  function offOthers(except) {
    desk.querySelectorAll('.tool[data-tool][aria-pressed="true"]').forEach(function (o) { if (o !== except) o.click(); });
    if (except !== memoBtn && desk.classList.contains('is-memo')) memoMode(false);
  }
  colors.querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function (e) {
      colors.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); });
      memoColor = b.dataset.color;
      ghost.dataset.color = memoColor;
      var p = toStage(e);
      ghost.style.transform = 'translate(' + (p.x - MEMO / 2) + 'px,' + (p.y - MEMO / 2) + 'px)';
      desk.classList.add('is-placing');
    });
  });
  stage.addEventListener('pointermove', function (e) {
    if (!desk.classList.contains('is-placing')) return;
    var p = toStage(e);
    ghost.style.transform = 'translate(' + (p.x - MEMO / 2) + 'px,' + (p.y - MEMO / 2) + 'px)';
  });
  // 붙이기: 메모지 판(붙이는 동안엔 화면 전체를 덮음)을 누르면 그 자리에
  memoLayer.addEventListener('pointerdown', function (e) {
    if (!desk.classList.contains('is-placing') || e.target !== memoLayer) return;
    e.preventDefault();
    var p = toStage(e);
    var m = { id: Date.now().toString(36), color: memoColor, x: Math.round(p.x - MEMO / 2), y: Math.round(p.y - MEMO / 2), name: '', text: '', at: '' };
    memoMode(false);
    var el = memoEl(m, true);
    m.spread = tagSpread(el);                     // 노트 위에 붙였으면 지금 장(펼침)에 속함
    setTimeout(function () { el.querySelector('.memo-name').focus({ preventScroll: true }); }, 30);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && desk.classList.contains('is-memo')) memoMode(false); });

  // 라바콘 문진: 메모지 위에 올려 두면(라바콘이 더 위에 있고, 라바콘 아랫부분이 메모지와 겹치면) 그 메모지는 고정
  function pinnedByCone(el) {
    var cone = document.getElementById('fxCone');
    if (!cone || !desk.classList.contains('use-cone')) return false;
    if ((+cone.style.zIndex || 0) < (+el.style.zIndex || 0)) return false;   // 메모지가 라바콘보다 위면 눌린 게 아님
    var c = cone.getBoundingClientRect(), m = el.getBoundingClientRect();
    var base = { left: c.left + c.width * 0.12, right: c.right - c.width * 0.12, top: c.top + c.height * 0.55, bottom: c.bottom - c.height * 0.04 };
    return base.left < m.right && base.right > m.left && base.top < m.bottom && base.bottom > m.top;
  }

  function memoNo(m) {                              // 번호가 없던 예전 메모지는 쓴 시간 순서로 매김
    var n = m.no;
    if (!n) { var all = memoLoad().slice().sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); }); n = all.findIndex(function (o) { return o.id === m.id; }) + 1 || all.length + 1; }
    return 'N.' + String(n).padStart(4, '0');
  }
  function memoEl(m, fresh) {
    var el = document.createElement('div');
    el.className = 'memo' + (fresh ? ' is-new' : '') + (m.at ? ' is-done' : '');
    el.dataset.color = m.color;
    if (m.spread) el.dataset.spread = m.spread;
    el.memo = m;                                  // 겹침 순서를 다시 맞출 때 씀
    el.style.left = m.x + 'px'; el.style.top = m.y + 'px';
    el.style.zIndex = bringTop();             // 저장된 순서대로 쌓이고, 새로 붙인 게 맨 위
    var head = document.createElement('div'); head.className = 'memo-head';
    var name = document.createElement('input');
    name.className = 'memo-name'; name.type = 'text'; name.maxLength = 12; name.placeholder = '이름'; name.value = m.name;
    name.setAttribute('aria-label', '이름');
    var time = document.createElement('span'); time.className = 'memo-time'; time.textContent = m.at ? stamp(new Date(m.at)) : '';
    head.append(name);
    // 다 쓴 메모지 아래 줄: 왼쪽 번호(N.0001) · 오른쪽 날짜와 시간 (Figma Component)
    var foot = document.createElement('div'); foot.className = 'memo-foot';
    var no = document.createElement('span'); no.className = 'memo-no'; no.textContent = m.at ? memoNo(m) : '';
    foot.append(no, time);
    var text = document.createElement('textarea');
    text.className = 'memo-text'; text.placeholder = '내용을 입력해주세요.'; text.value = m.text; text.maxLength = 400;
    text.setAttribute('aria-label', '메모 내용');
    el.append(head, text, foot);
    memoLayer.appendChild(el);
    grow(text);
    if (m.at) { name.readOnly = true; text.readOnly = true; }
    text.addEventListener('input', function () { grow(text); });
    name.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); text.focus(); } });
    // 다 썼을 때 = 메모지 밖을 누르거나 포커스가 밖으로 나감
    el.finish = function () {
      if (el.classList.contains('is-done') || !el.isConnected) return;
      var nm = name.value.trim(), tx = text.value.trim();
      if (!nm && !tx) { el.remove(); return; }      // 아무것도 안 쓰면 떼어짐
      m.name = nm; m.text = tx; m.at = new Date().toISOString();
      var prev = memoLoad();
      m.no = Math.max(prev.length, prev.reduce(function (mx, o) { return Math.max(mx, o.no || 0); }, 0)) + 1;   // 다음 번호 (번호 없던 예전 메모지 수도 셈)
      time.textContent = stamp(new Date(m.at)); no.textContent = memoNo(m);
      el.classList.add('is-done'); name.readOnly = true; text.readOnly = true; grow(text);
      m.order = Date.now(); m.spread = tagSpread(el);
      var all = memoLoad(); all.push(m); memoStore(all);
      cloudMemo(m);                                 // 사이트 저장소에도 (다른 기기에서도 보이게)
      backup({ kind: '방명록 메모지', no: 'N.' + String(m.no).padStart(4, '0'), name: m.name, text: m.text, color: m.color, at: stamp(new Date(m.at)) });
    };
    // 끌어서 옮기기 — 다 쓴 메모지는 아무 데나 잡고, 쓰는 중인 메모지는 글칸 바깥(가장자리)을 잡고 끌기
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || desk.classList.contains('is-placing')) return;
      if (!el.classList.contains('is-done') && (e.target === name || e.target === text)) return;
      e.preventDefault(); e.stopPropagation();
      if (pinnedByCone(el) || pinnedByTape(el)) {                        // 라바콘이 위에 올라가 있으면 못 움직임
        el.classList.remove('is-pinned'); void el.offsetWidth; el.classList.add('is-pinned');
        return;
      }
      var start = toStage(e), ox = m.x, oy = m.y, moved = false;
      el.style.zIndex = bringTop();                 // 잡은 메모지를 맨 위로
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      el.classList.add('is-dragging');
      function move(ev) {
        var p = toStage(ev);
        m.x = Math.round(ox + p.x - start.x); m.y = Math.round(oy + p.y - start.y);
        m.x = Math.max(-MEMO / 2, Math.min(1920 - MEMO / 2, m.x));
        m.y = Math.max(0, Math.min(1258 - 60, m.y));
        el.style.left = m.x + 'px'; el.style.top = m.y + 'px';
        moved = true;
      }
      function up() {
        el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        el.classList.remove('is-dragging');
        if (!moved) { if (!el.classList.contains('is-done')) text.focus(); return; }
        if (el.classList.contains('is-done')) {      // 저장된 자리 고치기 (맨 위로 온 순서도 저장)
          m.order = Date.now(); m.spread = tagSpread(el);
          var all = memoLoad().filter(function (o) { return o.id !== m.id; });
          all.push(m); memoStore(all);
          cloudMemo(m);
        }
      }
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
    el.addEventListener('focusout', function () {
      setTimeout(function () { if (!el.contains(document.activeElement)) el.finish(); }, 0);
    });
    return el;
  }
  memoLoad().forEach(function (m) { memoEl(m, false); });   // 지금까지 붙은 메모지
  document.addEventListener('pointerdown', function (e) {
    memoLayer.querySelectorAll('.memo:not(.is-done)').forEach(function (el) { if (!el.contains(e.target)) el.finish(); });
  }, true);
  function renderMemos() {                         // 저장된 메모지 다시 그리기 (쓰는 중·끄는 중인 것은 그대로)
    if (memoLayer.querySelector('.memo.is-dragging')) return;
    memoLayer.querySelectorAll('.memo.is-done').forEach(function (n) { n.remove(); });
    memoLoad().forEach(function (m) { memoEl(m, false); });
    restack(); applyPageItems();
  }
  window.addEventListener('storage', function (e) { if (e.key === MEMO_KEY) renderMemos(); });

  // 도구 사용설명서: 도구를 켜면 그 도구 것만 열리고(다른 설명서는 닫힘), 쓰기 시작하면 노트 뒤로 숨음
  function guideOf(tool) { return desk.querySelector('.tool-guide[data-guide="' + tool + '"]'); }
  function showGuide(tool, on) {
    var g = guideOf(tool);
    if (!g) return;
    if (on) {
      desk.querySelectorAll('.tool-guide.is-open').forEach(function (o) { o.classList.remove('is-open'); });
      g.classList.remove('is-tucked'); g.classList.add('is-open');
      g.style.zIndex = bringTop();                  // 설명서도 '최신이 위로' 순서에 (뒤이어 나오는 펜스·라바콘은 그 위)
    } else g.classList.remove('is-open');
    g.setAttribute('aria-hidden', String(!on));
  }
  function tuckGuide(tool) { var g = guideOf(tool); if (g && g.classList.contains('is-open')) g.classList.add('is-tucked'); }
  // 보양롤을 붙이기 시작하거나, 지우개(패턴 포스트잇)로 노트를 누르면 그 설명서도 숨김
  note.addEventListener('pointerdown', function () {
    if (desk.classList.contains('use-roll')) tuckGuide('roll');
    if (desk.classList.contains('use-eraser')) tuckGuide('eraser');
  }, true);
  // 노트 뒤로 숨은 상태에서 삐져나온 부분을 누르면 다시 앞으로
  desk.querySelectorAll('.tool-guide').forEach(function (g) {
    g.addEventListener('click', function () { if (g.classList.contains('is-tucked')) g.classList.remove('is-tucked'); });
  });

  /* ----- 5. 보양롤: 노트 위를 끌면 테이프가 붙음 ----- */
  var layer = document.getElementById('rollLayer');
  var roller = document.getElementById('rollCursor');
  var MIN_LEN = 24;          // 이보다 짧게 끌면 붙지 않음
  var ROLLER_X = 22.5, ROLLER_Y = 45;   // 롤러 사진에서 몸통 가운데 (desk.css 의 transform-origin 과 같게)
  var drag = null;

  function toLocal(e) {      // 화면 좌표 → 노트 안 좌표 (화면 배율 고려)
    var r = note.getBoundingClientRect(), s = r.width / note.offsetWidth;
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  function turn(deg) {       // 왼쪽으로 끌 때도 핑크 띠가 위, 손잡이가 아래로 오도록 뒤집기
    return 'rotate(' + deg + 'deg)' + (Math.abs(deg) > 90 ? ' scaleY(-1)' : '');
  }
  function moveRoller(p, deg) {   // 자리 옮김도 transform 으로 (left/top 을 바꾸면 매번 다시 그려져 잔상이 생김)
    roller.style.transform = 'translate(' + (p.x - ROLLER_X) + 'px,' + (p.y - ROLLER_Y) + 'px) ' + turn(deg);
  }
  // 손으로 뜯은 끝: 양쪽 가장자리를 들쭉날쭉하게 (가끔 크게 한 번 꺾임)
  function tornClip() {
    function edge() {
      var pts = [], n = 9, jog = Math.floor(Math.random() * n);
      for (var i = 0; i <= n; i++) {
        var d = Math.random() * 10 + (i === jog || i === jog + 1 ? 13 : 0);
        pts.push([d, (i / n) * 100]);
      }
      return pts;
    }
    var L = edge(), R = edge(), out = [];
    R.forEach(function (p) { out.push('calc(100% - ' + p[0].toFixed(1) + 'px) ' + p[1].toFixed(1) + '%'); });
    L.reverse().forEach(function (p) { out.push(p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + '%'); });
    return 'polygon(' + out.join(', ') + ')';
  }

  layer.addEventListener('pointerenter', function () { layer.classList.add('is-hover'); });
  layer.addEventListener('pointerleave', function () { if (!drag) layer.classList.remove('is-hover'); });
  layer.addEventListener('pointerdown', function (e) {
    var p = toLocal(e);
    var tape = document.createElement('div');
    tape.className = 'roll-tape is-drawing';
    tape.style.zIndex = bringTop();
    tape.style.left = p.x + 'px';
    tape.style.top = p.y + 'px';
    tape.style.width = '0px';
    tape.style.clipPath = tornClip();
    layer.insertBefore(tape, roller);
    tape.roll = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), x: Math.round(p.x), y: Math.round(p.y), w: 0, deg: 0, clip: tape.style.clipPath, order: Date.now() };
    drag = { x: p.x, y: p.y, el: tape, len: 0 };
    layer.setPointerCapture(e.pointerId);
  });
  layer.addEventListener('pointermove', function (e) {
    var p = toLocal(e);
    if (!drag) { moveRoller(p, 0); return; }
    var dx = p.x - drag.x, dy = p.y - drag.y;
    var deg = Math.atan2(dy, dx) * 180 / Math.PI;
    drag.len = Math.hypot(dx, dy);
    drag.el.style.width = drag.len + 'px';
    drag.el.style.transform = turn(deg);
    drag.el.roll.w = Math.round(drag.len); drag.el.roll.deg = Math.round(deg * 10) / 10;
    moveRoller(p, deg);
  });
  function endRoll() {
    if (!drag) return;
    drag.el.classList.remove('is-drawing');
    if (drag.len < MIN_LEN) drag.el.remove(); else { tagSpread(drag.el); saveRoll(drag.el); }   // 저장 (새로 고쳐도 남음)
    drag = null;
  }
  layer.addEventListener('pointerup', endRoll);
  layer.addEventListener('pointercancel', endRoll);
  // 붙인 테이프를 두 번 누르면 떼어짐
  layer.addEventListener('dblclick', function (e) {
    var t = e.target.closest('.roll-tape');
    if (t) { dropRoll(t); t.remove(); }
  });

  /* ----- 6. 노트 쓰기: 줄을 누르면 그 줄부터, 쪽 번호 탭으로 넘기기 (1~11쪽) -----
     Figma '예시': 첫 펼침은 오른쪽 01, 다음 펼침은 왼쪽 02 · 오른쪽 03 … 마지막 펼침은 10 · 11.
     첫 펼침의 왼쪽(번호 없는 쪽)도 쓸 수 있고 '0쪽'으로 저장됩니다.
     쓴 글은 이 컴퓨터 브라우저에 쪽마다 저장('tomeru-notebook-v2') → 새로 고쳐도, 전시 끝나도 남아 있음.
     브라우저 방문 기록(사이트 데이터)을 지우면 함께 지워지니, 전시가 끝나면 Shift + Alt + D 로 파일을 먼저 챙기세요. */
  var KEY = 'tomeru-notebook-v2';
  var LAST = 11;                        // 마지막 쪽 번호
  var SPREADS = Math.floor(LAST / 2) + 1;   // 펼침 수 (11쪽 → 6)
  var ROWS = 25;                        // 한 쪽 줄 수 (desk.css 의 .note-text 높이와 같게)
  var LINE = 26.9;                      // 줄 간격(px) (desk.css 의 line-height 와 같게)
  var FLIP_MS = 750;                    // 책장 넘어가는 시간
  var sides = { l: document.getElementById('noteLeft'), r: document.getElementById('noteRight') };
  var prevBtn = document.getElementById('pagePrev');
  var nextBtn = document.getElementById('pageNext');
  var prevNo = document.getElementById('pagePrevNo');
  var nextNo = document.getElementById('pageNo');
  var spread = 1, flipping = false;

  function leftOf(sp) { return sp === 1 ? 0 : sp * 2 - 2; }
  function rightOf(sp) { return sp * 2 - 1; }
  function two(n) { return String(n).padStart(2, '0'); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function store(all) { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {} }
  function textOf(n) { return (load()[n] || {}).t || ''; }
  function tabs() {
    nextNo.textContent = two(rightOf(spread));
    prevNo.textContent = spread === 1 ? '' : two(leftOf(spread));
    prevBtn.hidden = spread === 1;                       // 첫 펼침 왼쪽은 번호 탭 없음 (Figma)
    prevBtn.setAttribute('aria-label', '이전 쪽으로 (지금 ' + leftOf(spread) + '쪽)');
    nextBtn.setAttribute('aria-label', spread === SPREADS ? '마지막 쪽 (' + rightOf(spread) + '쪽)' : '다음 쪽으로 (지금 ' + rightOf(spread) + '쪽)');
    nextBtn.classList.toggle('is-last', spread === SPREADS);
  }
  function show() {
    sides.l.value = textOf(leftOf(spread));
    sides.r.value = textOf(rightOf(spread));
    tabs();
  }
  function save() {
    var all = load(), now = new Date().toISOString(), changed = [];
    [[leftOf(spread), sides.l], [rightOf(spread), sides.r]].forEach(function (x) {
      var t = x[1].value.replace(/\s+$/, '');
      if ((all[x[0]] || {}).t === t || (!t && !all[x[0]])) return;   // 바뀐 쪽만
      all[x[0]] = { t: t, at: now }; changed.push(x[0]);
    });
    if (!changed.length) return;
    store(all);
    changed.forEach(function (n) { cloudPage(n, all[n]); });   // 사이트 저장소에도
  }

  // 책장 한 장: 앞면 = 지금 쪽, 뒷면 = 넘긴 뒤 반대편에 올 쪽. 노트 사진에서 그 쪽 부분을 잘라 씁니다.
  function face(cls, pageX, textLeft, text) {
    var f = document.createElement('div');
    f.className = 'leaf-face ' + cls;
    f.style.backgroundPosition = (-pageX) + 'px -14px';
    var t = document.createElement('div');
    t.className = 'leaf-text';
    t.style.left = textLeft + 'px';
    t.textContent = text;
    f.appendChild(t);
    return f;
  }
  function turnPage(step) {         // (보양롤의 turn() 과 이름이 겹치지 않게 따로)
    if (flipping) return;
    var to = spread + step;
    if (to < 1 || to > SPREADS) return;
    save();
    var next = step > 0;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { spread = to; show(); applyPageItems(); return; }
    flipping = true;
    // 오른쪽 쪽(589~1148px)이 스프링(576px)을 축으로 왼쪽으로 넘어감 — 이전 쪽은 반대로
    hidePageItems();                                // 이 장에 붙은 메모지·테이프는 넘어가는 종이와 함께 사라짐
    var leaf = document.createElement('div');
    leaf.className = 'leaf ' + (next ? 'leaf--next' : 'leaf--prev');
    if (next) {
      leaf.appendChild(face('leaf-front', 589, 57, sides.r.value));
      leaf.appendChild(face('leaf-back', 4, 42, textOf(leftOf(to))));
    } else {
      leaf.appendChild(face('leaf-front', 4, 42, sides.l.value));
      leaf.appendChild(face('leaf-back', 589, 57, textOf(rightOf(to))));
    }
    note.insertBefore(leaf, document.getElementById('rollLayer'));
    // 넘기는 동안 아래에 드러나는 쪽은 바로 새 쪽으로
    if (next) sides.r.value = textOf(rightOf(to)); else sides.l.value = textOf(leftOf(to));
    var anim = leaf.animate(
      [{ transform: 'perspective(2400px) rotateY(0deg)' }, { transform: 'perspective(2400px) rotateY(' + (next ? -180 : 180) + 'deg)' }],
      { duration: FLIP_MS, easing: 'cubic-bezier(0.45, 0.05, 0.25, 1)' }
    );
    var done = false;
    function end() {                    // 애니메이션이 끝나면 (창이 가려져 멈춰도 시간이 지나면) 마무리
      if (done) return; done = true;
      spread = to; show(); applyPageItems();      // 넘긴 장에 붙어 있던 것들이 나타남
      leaf.remove(); flipping = false;
    }
    anim.onfinish = end;
    setTimeout(end, FLIP_MS + 150);
  }
  // 쪽 번호를 직접 눌렀을 때만 넘김. 누른 뒤엔 탭에서 포커스를 빼서, 이어서 누른 Space·Enter 로 또 넘어가지 않게
  nextBtn.addEventListener('click', function () { turnPage(1); nextBtn.blur(); });
  prevBtn.addEventListener('click', function () { turnPage(-1); prevBtn.blur(); });

  Object.keys(sides).forEach(function (k) {
    var ta = sides[k], before = '';
    // 줄을 누르면: 아직 글이 없는 아래 줄이면 그 줄까지 빈 줄을 채우고 거기에 커서
    ta.addEventListener('pointerdown', function (e) {
      if (desk.classList.contains('use-roll')) return;
      var r = ta.getBoundingClientRect(), sc = r.height / ta.offsetHeight;   // 화면 배율
      var row = Math.max(0, Math.min(ROWS - 1, Math.floor((e.clientY - r.top) / sc / LINE)));
      var lines = ta.value.split('\n').length;
      if (row >= lines) {
        e.preventDefault();
        ta.value += '\n'.repeat(row - lines + 1);
        ta.focus({ preventScroll: true });
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    });
    // 쪽을 넘치면 더 쓰지 않음 (한 쪽 25줄)
    ta.addEventListener('beforeinput', function () { before = ta.value; });
    ta.addEventListener('input', function () {
      if (ta.scrollHeight > ta.clientHeight + 2) {
        var pos = Math.max(0, ta.selectionStart - (ta.value.length - before.length));
        ta.value = before; ta.setSelectionRange(pos, pos);
      }
      save();
    });
    ta.addEventListener('scroll', function () { ta.scrollTop = 0; });
    // 노트 글 백업: 쓰다가 다른 곳을 누르면(바뀐 경우만) 한 번 보냄 — 글자마다 보내지 않아 100건을 아낌
    ta.addEventListener('focusout', function () {
      var n = k === 'l' ? leftOf(spread) : rightOf(spread), t = ta.value.replace(/\s+$/, '');
      if (!t || sentPages[n] === t) return;
      sentPages[n] = t;
      backup({ kind: '노트 ' + (n === 0 ? '첫 장 왼쪽' : n + '쪽'), no: '', name: '', text: t, color: '', at: stamp(new Date()) });
    });
  });
  // 다른 탭에서 쓴 것도 바로 반영
  window.addEventListener('storage', function (e) { if (e.key === KEY && !flipping) show(); });

  // 전체 내려받기 — 엑셀에서 한글이 깨지지 않도록 BOM 을 붙인 CSV (쪽, 내용, 마지막 저장 시각)
  document.getElementById('stackExport').addEventListener('click', function () {
    save();
    var all = load(), rows = [['쪽', '내용', '마지막 저장']];
    for (var n = 0; n <= LAST; n++) {
      var p = all[n];
      if (p && p.t) rows.push([n === 0 ? '첫 장 왼쪽' : n, p.t, p.at ? new Date(p.at).toLocaleString('ko-KR') : '']);
    }
    // 방명록 메모지
    memoLoad().forEach(function (m) {
      rows.push(['메모지 (' + m.color + ')', (m.name ? m.name + ': ' : '') + m.text, stamp(new Date(m.at))]);
    });
    // 예전 방식(남기기 버튼 · 펼침 단위 저장)에 남은 글도 함께
    try {
      (JSON.parse(localStorage.getItem('tomeru-guestbook')) || []).forEach(function (e) {
        rows.push(['예전 방명록 ' + e.no, e.text + (e.name ? ' — ' + e.name : ''), new Date(e.at).toLocaleString('ko-KR')]);
      });
      var old = JSON.parse(localStorage.getItem('tomeru-notebook')) || {};
      Object.keys(old).forEach(function (k) {
        if (old[k].l || old[k].r) rows.push(['예전 노트 ' + k, [old[k].l, old[k].r].filter(Boolean).join(' / '), old[k].at ? new Date(old[k].at).toLocaleString('ko-KR') : '']);
      });
    } catch (err) {}
    var csv = rows.map(function (r) {
      return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'tomeru-notebook-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  // 숨긴 내려받기 버튼 대신: Shift + Alt(Option) + D (글 쓰는 중에도 됨)
  document.addEventListener('keydown', function (e) {
    if (e.shiftKey && e.altKey && e.code === 'KeyD') {
      e.preventDefault();
      document.getElementById('stackExport').click();
    }
  });

  show();

  /* ----- 7. 휴지통: 책상 위 도구를 끌어서 옮기고, 휴지통에 놓으면 지우기 -----
     끌 수 있는 것: 라바콘, 펜스(테두리), 마스킹 테이프, 보양롤 자국. 방명록 메모지는 지울 수 없어요. */
  var trash = document.getElementById('trash');
  function overTrash(e) {
    var r = trash.getBoundingClientRect(), pad = 24;
    return e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad && e.clientY < r.bottom + pad;
  }
  function toolOf(el) {
    if (el.classList.contains('fx-cone')) return 'cone';
    if (el.classList.contains('fx-fence')) return 'fence';
    if (el.classList.contains('mtape')) return 'mtape';
    if (el.classList.contains('pad')) return 'pad';
    return null;
  }
  function throwAway(el) {
    // 휴지통 가운데로 빨려 들어가며 작아짐.
    // 테이프·보양롤 자국은 시작점이 회전 축이라, 시작점을 휴지통으로 옮기고 길이를 줄여서 들어가게 함
    var sr = stage.getBoundingClientRect(), sc = sr.width / stage.offsetWidth;
    var tb = trash.getBoundingClientRect();
    var tx = (tb.left + tb.width / 2 - sr.left) / sc, ty = (tb.top + tb.height / 2 - sr.top) / sc;   // 휴지통 가운데 (판 좌표)
    var t0 = (el.style.translate || '0px 0px').split(' '), ox = parseFloat(t0[0]) || 0, oy = parseFloat(t0[1]) || 0;
    var frames;
    if (el.classList.contains('mtape') || el.classList.contains('roll-tape')) {
      var sx, sy;                                    // 테이프 시작점 (판 좌표, 옮긴 만큼 빼고)
      if (el.geo) { sx = el.geo.x1; sy = el.geo.y1; }
      else { sx = note.offsetLeft + el.offsetLeft; sy = note.offsetTop + el.offsetTop + el.offsetHeight / 2; }
      var w = el.offsetWidth;
      frames = [
        { translate: ox + 'px ' + oy + 'px', width: w + 'px', opacity: 1 },
        { translate: (tx - sx) + 'px ' + (ty - sy) + 'px', width: Math.min(w, 60) + 'px', opacity: 0.9, offset: 0.55 },
        { translate: (tx - sx) + 'px ' + (ty - sy) + 'px', width: '0px', opacity: 0 }
      ];
    } else {
      var eb = el.getBoundingClientRect();
      var cx = (eb.left + eb.width / 2 - sr.left) / sc, cy = (eb.top + eb.height / 2 - sr.top) / sc;
      var nx = ox + tx - cx, ny = oy + ty - cy;
      frames = [
        { translate: ox + 'px ' + oy + 'px', scale: '1', opacity: 1 },
        { translate: nx + 'px ' + ny + 'px', scale: '0.15', opacity: 0 }
      ];
    }
    el.style.pointerEvents = 'none';
    var anim = el.animate(frames, { duration: 380, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' });
    trash.classList.remove('is-gulp'); void trash.offsetWidth; trash.classList.add('is-gulp');
    setTimeout(function () {
      el.style.opacity = '0';                        // 처음 자리에서 다시 번쩍 보이지 않게
      anim.cancel(); el.style.pointerEvents = '';
      setTimeout(function () { el.style.opacity = ''; }, 700);
      var tool = toolOf(el);
      el.style.translate = '';
      if (tool === 'mtape') { dropTape(el); el.remove(); return; }   // 마스킹 테이프는 저장에서도 지움
      if (tool === 'pad') { dropPad(el); el.remove(); return; }      // 패턴 포스트잇도
      if (!tool) { dropRoll(el); el.remove(); return; }   // 보양롤 자국은 저장에서도 지움
      var btn = desk.querySelector('.tool[data-tool="' + tool + '"]');
      if (btn && btn.getAttribute('aria-pressed') === 'true') btn.click();   // 도구 끄기 (다시 켜면 처음 자리에)
    }, 400);
  }
  stage.addEventListener('pointerdown', function (e) {
    var el = e.target.closest('.fx-cone, .fx-fence, .roll-tape, .mtape, .pad');
    if (!el || e.button !== 0) return;
    if (el.classList.contains('roll-tape') && e.detail > 1) return;   // 두 번 누르기(떼기)는 그대로
    e.preventDefault(); e.stopPropagation();
    var r = stage.getBoundingClientRect(), sc = r.width / stage.offsetWidth;
    var t = (el.style.translate || '0px 0px').split(' ');
    var ox = parseFloat(t[0]) || 0, oy = parseFloat(t[1]) || 0, sx = e.clientX, sy = e.clientY;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    el.style.zIndex = bringTop();                     // 잡은 것을 맨 위로
    if (el.geo) el.geo.order = Date.now();
    if (el.roll) el.roll.order = Date.now();
    tuckGuide(({ mtape: 'tape', pad: 'eraser' })[toolOf(el)] || toolOf(el) || 'roll');                  // 도구를 움직이기 시작하면 그 설명서는 노트 뒤로
    el.classList.add('is-grabbed'); desk.classList.add('is-trashing');
    function move(ev) {
      el.style.translate = (ox + (ev.clientX - sx) / sc) + 'px ' + (oy + (ev.clientY - sy) / sc) + 'px';
      trash.classList.toggle('is-over', overTrash(ev));
    }
    function up(ev) {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.classList.remove('is-grabbed'); desk.classList.remove('is-trashing'); trash.classList.remove('is-over');
      if (ev.type === 'pointerup' && overTrash(ev)) throwAway(el);
      else { if (el.matches('.mtape, .pad, .roll-tape')) tagSpread(el);   // 옮긴 자리에 맞춰 장 다시 정하기
        if (el.classList.contains('mtape') && el.geo) saveTape(el);
        if (el.classList.contains('roll-tape')) saveRoll(el); }   // 옮긴 자리 저장
      if (el.classList.contains('pad') && el.geo && ev.type === 'pointerup' && !overTrash(ev)) savePad(el);
    }
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }, true);

  /* ----- 8. 사이트 저장소 (온라인 판에서만) -----
     노트 글('pages')과 방명록 메모지('memos')를 이 사이트의 저장소에도 저장합니다.
     → 아이맥에서 쓴 것을 노트북에서 같은 계정으로 열어도 그대로 보이고, 브라우저 기록을 지워도 남아요.
     저장소에 닿지 못하는 곳(내 컴퓨터에서 바로 연 로컬 판, 인터넷이 끊겼을 때)은 지금처럼 이 컴퓨터에만 저장되고,
     다음에 연결되면 빠진 것을 저장소로 올립니다. */
  var cloud = null;
  var pageTimers = {}, chains = {};
  function once(key, job) {                         // 같은 문서에는 한 번에 하나씩만 쓰기
    var run = function () { return job().catch(function () {}); };
    chains[key] = (chains[key] || Promise.resolve()).then(run, run);
  }
  function cloudPage(n, p) {
    if (!cloud) return;
    clearTimeout(pageTimers[n]);
    pageTimers[n] = setTimeout(function () {        // 글을 쓰는 동안은 잠깐 모았다가 한 번에
      once('p' + n, function () { return cloud.collection('pages').doc('p' + n).set({ n: n, t: p.t, at: p.at }); });
    }, 900);
  }
  function cloudMemo(m) {
    if (!cloud) return;
    var body = { id: m.id, color: m.color, x: m.x, y: m.y, name: m.name, text: m.text, at: m.at, order: m.order || 0, no: m.no || 0, spread: m.spread || 0 };
    once('m' + m.id, function () { return cloud.collection('memos').doc(m.id).set(body); });
  }
  (async function () {
    if (!window.claude || typeof window.claude.use !== 'function') return;   // 로컬 판: 이 컴퓨터에만 저장
    var db = null;
    try { db = await window.claude.use('db'); } catch (e) { db = null; }
    if (!db) return;
    cloud = db;
    var firstPages = true, firstMemos = true;
    // 노트 쪽
    db.collection('pages').onSnapshot(function (snap) {
      var all = load(), local = JSON.stringify(all), seen = {};
      snap.docs.forEach(function (d) {
        var v = d.data(); if (!v) return;
        seen[v.n] = true;
        var mine = all[v.n];
        if (!mine || (v.at || '') > (mine.at || '')) all[v.n] = { t: v.t || '', at: v.at || '' };
      });
      if (firstPages && !snap.metadata.fromCache) {   // 이 컴퓨터에만 있던 쪽은 저장소로 올림
        firstPages = false;
        Object.keys(all).forEach(function (n) {
          if (!seen[n] && all[n] && all[n].t) cloudPage(+n, all[n]);
        });
      }
      if (JSON.stringify(all) !== local) {
        store(all);
        var typing = document.activeElement === sides.l || document.activeElement === sides.r;
        if (!flipping && !typing) show();
      }
    }, function () {});
    // 방명록 메모지
    // 방명록 초기화 표시: 저장소의 초기화 시각이 이 컴퓨터가 마지막으로 본 것과 다르면, 이 컴퓨터의 메모지도 비움
    // (이걸 먼저 확인해야 지운 메모지가 이 컴퓨터에서 다시 올라가지 않아요)
    try {
      var rs = await db.collection('meta').doc('memos').get();
      var resetAt = rs.exists ? (rs.data().resetAt || '') : '';
      if (resetAt && resetAt !== (localStorage.getItem('tomeru-memos-reset') || '')) {
        localStorage.setItem('tomeru-memos-reset', resetAt);
        memoStore([]); renderMemos();
      }
    } catch (e) {}
    db.collection('memos').onSnapshot(function (snap) {
      var mine = memoLoad(), byId = {};
      mine.forEach(function (m) { byId[m.id] = m; });
      var cloudIds = {};
      snap.docs.forEach(function (d) {
        var v = d.data(); if (!v || !v.id) return;
        cloudIds[v.id] = true;
        var l = byId[v.id];
        if (!l || (v.order || 0) >= (l.order || 0)) byId[v.id] = Object.assign({}, v);
      });
      if (firstMemos && !snap.metadata.fromCache) {   // 이 컴퓨터에만 있던 메모지는 저장소로 올림
        firstMemos = false;
        mine.forEach(function (m) { if (!cloudIds[m.id] && m.at) cloudMemo(m); });
      }
      var merged = Object.keys(byId).map(function (k) { return byId[k]; })
        .sort(function (a, b) { return (a.order || Date.parse(a.at) || 0) - (b.order || Date.parse(b.at) || 0); });
      if (JSON.stringify(merged) !== JSON.stringify(mine)) { memoStore(merged); renderMemos(); }
    }, function () {});
  })();

  /* ----- 9. 마스킹 테이프: 종류 고르고, 책상 위를 끌면 끈 길이만큼 붙음 -----
     붙은 테이프는 끌어서 옮기거나 휴지통에 버릴 수 있어요.
     테이프가 메모지 위에 붙어 있으면(테이프가 더 위) 그 메모지는 테이프를 떼기 전까지 움직일 수 없어요. */
  var tapeTypes = document.getElementById('tapeTypes');
  var tapeLayer = document.getElementById('tapeLayer');
  var tapeKind = null, tapeDraw = null;
  function tapeMode(kind) {
    tapeKind = kind;
    tapeTypes.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.tape === kind)); });
    desk.classList.toggle('is-taping', !!kind);
  }
  tapeTypes.querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () { tapeMode(tapeKind === b.dataset.tape ? null : b.dataset.tape); });
  });
  function placeTape(t) {
    var dx = t.x2 - t.x1, dy = t.y2 - t.y1;
    t.el.style.width = Math.max(1, Math.hypot(dx, dy)) + 'px';
    t.el.style.transform = 'translate(' + t.x1 + 'px,' + t.y1 + 'px) rotate(' + Math.atan2(dy, dx) + 'rad)';
  }
  stage.addEventListener('pointerdown', function (e) {
    if (!tapeKind || e.button !== 0) return;
    if (e.target.closest('.tray, .tape-types, .postit-colors, .trash, .back-desk, .page-tab, .tool-guide, .manual, .mtape')) return;
    e.preventDefault(); e.stopPropagation();
    tuckGuide('tape');
    var p = toStage(e);
    var el = document.createElement('div');
    el.className = 'mtape mtape--' + tapeKind + ' is-drawing';
    el.style.zIndex = bringTop();
    tapeLayer.appendChild(el);
    tapeDraw = { el: el, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: tapeKind, x1: p.x, y1: p.y, x2: p.x, y2: p.y, order: Date.now() };
    el.geo = tapeDraw;
    placeTape(tapeDraw);
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  }, true);
  stage.addEventListener('pointermove', function (e) {
    if (!tapeDraw) return;
    var p = toStage(e); tapeDraw.x2 = p.x; tapeDraw.y2 = p.y; placeTape(tapeDraw);
  });
  function endTape() {
    if (!tapeDraw) return;
    var t = tapeDraw; tapeDraw = null;
    t.el.classList.remove('is-drawing');
    if (Math.hypot(t.x2 - t.x1, t.y2 - t.y1) < 24) { t.el.remove(); return; }   // 너무 짧으면 안 붙음
    tagSpread(t.el);
    saveTape(t.el);
  }
  stage.addEventListener('pointerup', endTape);
  stage.addEventListener('pointercancel', endTape);
  // 테이프가 메모지를 붙잡고 있는지: 테이프 중심선이 메모지와 겹치고, 테이프가 메모지보다 위에 있으면
  function pinnedByTape(memo) {
    var mz = +memo.style.zIndex || 0;
    var r = { l: memo.offsetLeft, t: memo.offsetTop, r: memo.offsetLeft + memo.offsetWidth, b: memo.offsetTop + memo.offsetHeight };
    return Array.prototype.some.call(tapeLayer.querySelectorAll('.mtape'), function (el) {
      var g = el.geo; if (!g || (+el.style.zIndex || 0) < mz || el.classList.contains('is-other-page')) return false;   // 다른 장 테이프는 무시
      var tr = (el.style.translate || '0px 0px').split(' '), ox = parseFloat(tr[0]) || 0, oy = parseFloat(tr[1]) || 0;   // 끌어서 옮긴 만큼
      var len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1), n = Math.max(2, Math.ceil(len / 8));
      for (var i = 0; i <= n; i++) {
        var x = g.x1 + ox + (g.x2 - g.x1) * i / n, y = g.y1 + oy + (g.y2 - g.y1) * i / n;
        if (x > r.l && x < r.r && y > r.t && y < r.b) return true;
      }
      return false;
    });
  }

  /* ----- 10. 마스킹 테이프 저장: 새로 고쳐도 그 자리에 남음 (이 컴퓨터 + 사이트 저장소) -----
     지운 테이프는 '지움' 표시로 남겨서, 다른 기기에서 되살아나지 않게 해요. */
  var TAPE_KEY = 'tomeru-tapes';
  function tapeLoad() { try { return JSON.parse(localStorage.getItem(TAPE_KEY)) || []; } catch (e) { return []; } }
  function tapeStore(all) { try { localStorage.setItem(TAPE_KEY, JSON.stringify(all)); } catch (e) {} }
  function tapeBody(g, el) {
    var tr = (el && el.style.translate || '0px 0px').split(' ');
    return { id: g.id, kind: g.kind, x1: Math.round(g.x1), y1: Math.round(g.y1), x2: Math.round(g.x2), y2: Math.round(g.y2),
             dx: Math.round(parseFloat(tr[0]) || 0), dy: Math.round(parseFloat(tr[1]) || 0), order: g.order || Date.now(), gone: !!g.gone, spread: +(el && el.dataset.spread) || 0 };
  }
  function putTape(body) {
    var all = tapeLoad().filter(function (t) { return t.id !== body.id; }); all.push(body); tapeStore(all);
    if (cloud) once('t' + body.id, function () { return cloud.collection('tapes').doc(body.id).set(body); });
  }
  function saveTape(el) { if (el.geo && el.geo.id) putTape(tapeBody(el.geo, el)); }
  function dropTape(el) { if (el.geo && el.geo.id) { el.geo.gone = true; putTape(tapeBody(el.geo, el)); } }
  function tapeEl(t) {
    var el = document.createElement('div');
    el.className = 'mtape mtape--' + (t.kind === 'dots' ? 'dots' : 'strips');
    el.geo = { id: t.id, kind: t.kind, x1: t.x1, y1: t.y1, x2: t.x2, y2: t.y2, order: t.order };
    el.geo.el = el;
    if (t.spread) el.dataset.spread = t.spread;
    if (t.dx || t.dy) el.style.translate = t.dx + 'px ' + t.dy + 'px';
    tapeLayer.appendChild(el);
    placeTape(el.geo);
    return el;
  }
  function renderTapes() {
    if (tapeDraw || tapeLayer.querySelector('.is-grabbed')) return;
    tapeLayer.querySelectorAll('.mtape').forEach(function (n) { n.remove(); });
    tapeLoad().forEach(function (t) { if (!t.gone) tapeEl(t); });
    restack(); applyPageItems();
  }
  // 메모지와 테이프를 붙인(옮긴) 시간 순서대로 다시 쌓기 → 새로 고쳐도 위아래가 그대로
  function restack() {
    var items = [];
    memoLayer.querySelectorAll('.memo').forEach(function (el) { var m = el.memo || {}; items.push([m.order || Date.parse(m.at) || Date.now(), el]); });
    if (window.tapeLayerReady) tapeLayer.querySelectorAll('.mtape, .pad').forEach(function (el) { items.push([(el.geo && el.geo.order) || 0, el]); });
    note.querySelectorAll('.roll-tape').forEach(function (el) { items.push([(el.roll && el.roll.order) || 0, el]); });
    items.sort(function (a, b) { return a[0] - b[0]; });
    topZ = 10;
    items.forEach(function (it) { it[1].style.zIndex = bringTop(); });
  }
  window.tapeLayerReady = true;
  renderTapes();
  window.addEventListener('storage', function (e) { if (e.key === TAPE_KEY) renderTapes(); });
  // 사이트 저장소의 테이프도 받아 오기 (온라인 판)
  (async function () {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    var db = null;
    try { db = await window.claude.use('db'); } catch (e) { db = null; }
    if (!db) return;
    var first = true;
    db.collection('tapes').onSnapshot(function (snap) {
      var mine = tapeLoad(), byId = {}, inCloud = {};
      mine.forEach(function (t) { byId[t.id] = t; });
      snap.docs.forEach(function (d) {
        var v = d.data(); if (!v || !v.id) return;
        inCloud[v.id] = true;
        var l = byId[v.id];
        if (!l || v.gone || (!l.gone && (v.order || 0) >= (l.order || 0))) byId[v.id] = Object.assign({}, v);
      });
      if (first && !snap.metadata.fromCache) {        // 이 컴퓨터에만 있던 테이프는 저장소로 올림
        first = false;
        mine.forEach(function (t) { if (!inCloud[t.id]) once('t' + t.id, function () { return db.collection('tapes').doc(t.id).set(t); }); });
      }
      var merged = Object.keys(byId).map(function (k) { return byId[k]; });
      if (JSON.stringify(merged) !== JSON.stringify(mine)) { tapeStore(merged); renderTapes(); }
    }, function () {});
  })();

  /* ----- 11. 패턴 포스트잇: 종류 고르기 → 마우스를 따라오는 반투명 포스트잇 → 누른 자리에 붙음 -----
     붙은 포스트잇은 끌어서 옮기거나 휴지통에 버릴 수 있고, 새로 고쳐도 남아요 (이 컴퓨터 + 사이트 저장소). */
  var PAD_KEY = 'tomeru-pads';
  var PAD_W = { net: 283, punch: 283, 'net-mini': 143, 'punch-mini': 143 }, PAD_H = 201;
  var padTypes = document.getElementById('padTypes'), padGhost = document.getElementById('padGhost');
  var padKind = null;
  function padMode(kind) {
    padKind = kind;
    padTypes.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.pad === kind)); });
    desk.classList.toggle('is-padding', !!kind);
    if (kind) padGhost.className = 'pad-ghost pad--' + kind;
  }
  padTypes.querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function (e) {
      padMode(padKind === b.dataset.pad ? null : b.dataset.pad);
      if (padKind) { var p = toStage(e); padGhost.style.transform = 'translate(' + (p.x - PAD_W[padKind] / 2) + 'px,' + (p.y - PAD_H / 2) + 'px)'; }
    });
  });
  stage.addEventListener('pointermove', function (e) {
    if (!padKind) return;
    var p = toStage(e);
    padGhost.style.transform = 'translate(' + (p.x - PAD_W[padKind] / 2) + 'px,' + (p.y - PAD_H / 2) + 'px)';
  });
  stage.addEventListener('pointerdown', function (e) {
    if (!padKind || e.button !== 0) return;
    if (e.target.closest('.tray, .pad-types, .tape-types, .postit-colors, .trash, .back-desk, .page-tab, .tool-guide')) return;
    e.preventDefault(); e.stopPropagation();
    tuckGuide('eraser');
    var p = toStage(e);
    var g = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: padKind,
              x: Math.round(p.x - PAD_W[padKind] / 2), y: Math.round(p.y - PAD_H / 2), order: Date.now() };
    var el = padEl(g); tagSpread(el);              // (붙는 움직임이 시작되기 전에 자리를 잼)
    el.classList.add('is-new'); el.style.zIndex = bringTop();
    savePad(el);
    padMode(null);                                  // 한 장 붙이면 끝 (또 붙이려면 종류를 다시 고르기)
  }, true);
  function padEl(g) {
    var el = document.createElement('div');
    el.className = 'pad pad--' + g.kind;
    el.geo = g;
    if (g.spread) el.dataset.spread = g.spread;
    el.style.transform = 'translate(' + g.x + 'px,' + g.y + 'px)';
    if (g.dx || g.dy) el.style.translate = g.dx + 'px ' + g.dy + 'px';
    tapeLayer.appendChild(el);
    return el;
  }
  function padLoad() { try { return JSON.parse(localStorage.getItem(PAD_KEY)) || []; } catch (e) { return []; } }
  function padStore(all) { try { localStorage.setItem(PAD_KEY, JSON.stringify(all)); } catch (e) {} }
  function padBody(el) {
    var g = el.geo, tr = (el.style.translate || '0px 0px').split(' ');
    return { id: g.id, kind: g.kind, x: g.x, y: g.y, dx: Math.round(parseFloat(tr[0]) || 0), dy: Math.round(parseFloat(tr[1]) || 0), order: g.order || Date.now(), gone: !!g.gone, spread: +el.dataset.spread || 0 };
  }
  function putPad(body) {
    var all = padLoad().filter(function (t) { return t.id !== body.id; }); all.push(body); padStore(all);
    if (cloud) once('d' + body.id, function () { return cloud.collection('pads').doc(body.id).set(body); });
  }
  function savePad(el) { if (el.geo) putPad(padBody(el)); }
  function dropPad(el) { if (el.geo) { el.geo.gone = true; putPad(padBody(el)); } }
  function renderPads() {
    if (tapeLayer.querySelector('.pad.is-grabbed')) return;
    tapeLayer.querySelectorAll('.pad').forEach(function (n) { n.remove(); });
    padLoad().forEach(function (g) { if (!g.gone) padEl(g); });
    restack(); applyPageItems();
  }
  renderPads();
  window.addEventListener('storage', function (e) { if (e.key === PAD_KEY) renderPads(); });
  (async function () {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    var db = null;
    try { db = await window.claude.use('db'); } catch (e) { db = null; }
    if (!db) return;
    var first = true;
    db.collection('pads').onSnapshot(function (snap) {
      var mine = padLoad(), byId = {}, inCloud = {};
      mine.forEach(function (t) { byId[t.id] = t; });
      snap.docs.forEach(function (d) {
        var v = d.data(); if (!v || !v.id) return;
        inCloud[v.id] = true;
        var l = byId[v.id];
        if (!l || v.gone || (!l.gone && (v.order || 0) >= (l.order || 0))) byId[v.id] = Object.assign({}, v);
      });
      if (first && !snap.metadata.fromCache) {
        first = false;
        mine.forEach(function (t) { if (!inCloud[t.id]) once('d' + t.id, function () { return db.collection('pads').doc(t.id).set(t); }); });
      }
      var merged = Object.keys(byId).map(function (k) { return byId[k]; });
      if (JSON.stringify(merged) !== JSON.stringify(mine)) { padStore(merged); renderPads(); }
    }, function () {});
  })();

  /* ----- 12. Netlify Forms 백업 (공개 주소 tomeru-desk.netlify.app 에서만) -----
     방명록 메모지를 다 쓰거나 노트 글을 쓰고 다른 곳을 누르면 Netlify 에도 한 건씩 저장 →
     노트북에서 app.netlify.com › tomeru-desk › Forms › guestbook 에서 볼 수 있어요.
     무료 요금제는 한 달 100건까지. 넘어도 화면과 이 컴퓨터 저장은 그대로예요. */
  var sentPages = {};
  function backup(f) {
    if (!/\.netlify\.app$/.test(location.hostname)) return;   // 로컬 판·claude.ai 판에서는 보내지 않음
    var body = new URLSearchParams({ 'form-name': 'guestbook', kind: f.kind, no: f.no, name: f.name, text: f.text, color: f.color, at: f.at });
    fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString(), keepalive: true }).catch(function () {});
  }

  /* ----- 13. 노트 장(펼침)에 붙은 물건: 쪽을 넘기면 함께 넘어감 -----
     메모지·마스킹 테이프·패턴 포스트잇·보양롤 자국을 노트 위에 붙이면 그때 펼쳐진 장(1~6)에 속해요.
     다른 장으로 넘기면 숨고, 그 장으로 돌아오면 다시 보여요. 노트 바깥에 붙인 것은 항상 보여요. */
  var NOTE_AREA = { l: 390, t: 200, r: 1530, b: 1010 };   // 노트 종이 부분 (Figma 1920 판 좌표)
  function tagSpread(el) {
    var sr = stage.getBoundingClientRect(), sc = sr.width / stage.offsetWidth, b = el.getBoundingClientRect();
    var cx = (b.left + b.width / 2 - sr.left) / sc, cy = (b.top + b.height / 2 - sr.top) / sc;
    var on = cx > NOTE_AREA.l && cx < NOTE_AREA.r && cy > NOTE_AREA.t && cy < NOTE_AREA.b;
    if (on) el.dataset.spread = spread; else delete el.dataset.spread;
    return on ? spread : 0;
  }
  function applyPageItems() {
    stage.querySelectorAll('[data-spread]').forEach(function (el) {
      el.classList.toggle('is-other-page', +el.dataset.spread !== spread);
    });
  }
  function hidePageItems() {
    stage.querySelectorAll('[data-spread]').forEach(function (el) { if (+el.dataset.spread === spread) el.classList.add('is-other-page'); });
  }
  applyPageItems();

  /* ----- 14. 보양롤 자국 저장: 새로 고쳐도 붙인 자리·붙인 장에 그대로 (이 컴퓨터 + 사이트 저장소) ----- */
  var ROLL_KEY = 'tomeru-rolls';
  function rollLoad() { try { return JSON.parse(localStorage.getItem(ROLL_KEY)) || []; } catch (e) { return []; } }
  function rollStore(all) { try { localStorage.setItem(ROLL_KEY, JSON.stringify(all)); } catch (e) {} }
  function rollBody(el) {
    var r = el.roll, tr = (el.style.translate || '0px 0px').split(' ');
    return { id: r.id, x: r.x, y: r.y, w: r.w, deg: r.deg, clip: r.clip, order: r.order || Date.now(),
             dx: Math.round(parseFloat(tr[0]) || 0), dy: Math.round(parseFloat(tr[1]) || 0),
             spread: +el.dataset.spread || 0, gone: !!r.gone };
  }
  function putRoll(body) {
    var all = rollLoad().filter(function (t) { return t.id !== body.id; }); all.push(body); rollStore(all);
    if (cloud) once('r' + body.id, function () { return cloud.collection('rolls').doc(body.id).set(body); });
  }
  function saveRoll(el) { if (el.roll) putRoll(rollBody(el)); }
  function dropRoll(el) { if (el.roll) { el.roll.gone = true; putRoll(rollBody(el)); } }
  function rollEl(r) {
    var el = document.createElement('div');
    el.className = 'roll-tape';
    el.roll = { id: r.id, x: r.x, y: r.y, w: r.w, deg: r.deg, clip: r.clip, order: r.order };
    el.style.left = r.x + 'px'; el.style.top = r.y + 'px'; el.style.width = r.w + 'px';
    el.style.clipPath = r.clip; el.style.transform = turn(r.deg);
    if (r.dx || r.dy) el.style.translate = r.dx + 'px ' + r.dy + 'px';
    if (r.spread) el.dataset.spread = r.spread;
    layer.insertBefore(el, roller);
    return el;
  }
  function renderRolls() {
    if (drag || note.querySelector('.roll-tape.is-grabbed')) return;
    note.querySelectorAll('.roll-tape').forEach(function (n) { n.remove(); });
    rollLoad().forEach(function (r) { if (!r.gone) rollEl(r); });
    restack(); applyPageItems();
  }
  renderRolls();
  window.addEventListener('storage', function (e) { if (e.key === ROLL_KEY) renderRolls(); });
  (async function () {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    var db = null;
    try { db = await window.claude.use('db'); } catch (e) { db = null; }
    if (!db) return;
    var first = true;
    db.collection('rolls').onSnapshot(function (snap) {
      var mine = rollLoad(), byId = {}, inCloud = {};
      mine.forEach(function (t) { byId[t.id] = t; });
      snap.docs.forEach(function (d) {
        var v = d.data(); if (!v || !v.id) return;
        inCloud[v.id] = true;
        var l = byId[v.id];
        if (!l || v.gone || (!l.gone && (v.order || 0) >= (l.order || 0))) byId[v.id] = Object.assign({}, v);
      });
      if (first && !snap.metadata.fromCache) {
        first = false;
        mine.forEach(function (t) { if (!inCloud[t.id]) once('r' + t.id, function () { return db.collection('rolls').doc(t.id).set(t); }); });
      }
      var merged = Object.keys(byId).map(function (k) { return byId[k]; });
      if (JSON.stringify(merged) !== JSON.stringify(mine)) { rollStore(merged); renderRolls(); }
    }, function () {});
  })();
})();
