/* =========================================================
   첫 화면을 덮는 반투명 막
   - 문지르면 그 자리만 투명해지고, 일정 부분 걷히면 전부 사라집니다.
   - 스크롤(휠)하거나 '바로 보기'를 눌러도 걷힙니다.
   - 같은 창에서 다시 홈으로 오면 막 없이 보입니다.
   - 주소 끝에 ?intro 를 붙이면 항상 막이 보입니다.
   - 주소 끝에 ?kiosk 를 붙이면(전시장용) 아무 입력이 없을 때 막이 다시 덮입니다.
   ========================================================= */
(function () {
  // ---- 바꿔도 되는 값 ----
  var CLEAR_AT = 0.45;          // 이만큼(45%) 걷히면 전부 사라짐
  var BRUSH = 150;              // 문지르는 붓 크기(반지름, px) — 클수록 넓게 걷힘
  var BRUSH_STRENGTH = 0.12;    // 한 번 지날 때 걷히는 정도(0~1) — 작을수록 연하게, 여러 번 문질러야 맑아짐
  var WHEEL_TO_CLEAR = 600;     // 이만큼 스크롤하면 걷힘
  var KIOSK_IDLE_SEC = 60;      // 전시장 모드: 입력이 없으면 몇 초 뒤 다시 덮을지
  var FILM_COLOR = "rgba(247, 244, 245, 0.74)"; // 트레이싱지 색과 불투명도
  var LOGO_COLOR = "#DB84A5";   // 막 위 로고 색
  var STORAGE_KEY = "tomeru-film-cleared";

  var film = document.getElementById("film");
  var canvas = document.getElementById("filmCanvas");
  var skip = document.getElementById("filmSkip");
  var heroImg = document.querySelector(".hero-img");
  if (!film || !canvas) return;

  var params = new URLSearchParams(location.search);
  var kiosk = params.has("kiosk");
  var forceIntro = params.has("intro") || kiosk;

  var ctx = canvas.getContext("2d");
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var logoImg = null;
  var meshImg = null;           // 그물망 그래픽 (images/pattern-tape.svg)
  var covered = true;
  var lastPoint = null;
  var wheelSum = 0;

  // 걷힌 정도를 세기 위한 칸(가로 40 × 세로 24)
  var COLS = 40, ROWS = 24;
  var cells = new Uint8Array(COLS * ROWS);
  var clearedCount = 0;

  function alreadyCleared() {
    try { return sessionStorage.getItem(STORAGE_KEY) === "1"; } catch (e) { return false; }
  }
  function rememberCleared() {
    try { sessionStorage.setItem(STORAGE_KEY, "1"); } catch (e) {}
  }

  // ---- 막 그리기 ----
  function drawFilm() {
    var w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, w, h);

    // 1) 아래 사진을 아주 흐리게 비치게 (작게 줄였다가 키우면 흐려짐)
    if (heroImg && heroImg.complete && heroImg.naturalWidth) {
      var small = document.createElement("canvas");
      small.width = Math.max(8, Math.round(w / 28));
      small.height = Math.max(8, Math.round(h / 28));
      var sctx = small.getContext("2d");
      drawCover(sctx, heroImg, small.width, small.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(small, 0, 0, w, h);
    } else {
      ctx.fillStyle = "#e9e3e5";
      ctx.fillRect(0, 0, w, h);
    }

    // 2) 트레이싱지 막
    ctx.fillStyle = FILM_COLOR;
    ctx.fillRect(0, 0, w, h);

    // 3) 그물망 그래픽 (홈 화면 테이프 띠와 같은 파일)
    if (meshImg) drawMesh(w, h);

    // 4) 막에 인쇄된 로고
    if (logoImg) {
      var lw = Math.min(560, w * 0.5);
      var lh = lw * (logoImg.height / logoImg.width);
      ctx.drawImage(logoImg, (w - lw) / 2, (h - lh) / 2 - h * 0.03, lw, lh);
    }

    cells.fill(0);
    clearedCount = 0;
    canvas.style.opacity = "";
  }

  // 사진을 화면에 꽉 차게(아래 기준) 그리기 — CSS object-fit: cover 와 같음
  function drawCover(c, img, w, h) {
    var ir = img.naturalWidth / img.naturalHeight, r = w / h;
    var dw, dh;
    if (ir > r) { dh = h; dw = h * ir; } else { dw = w; dh = w / ir; }
    c.drawImage(img, (w - dw) / 2, h - dh, dw, dh);
  }

  // 그물망 그래픽을 화면 가득 이어 붙이기.
  // 원본(2877 × 434)에서 칸 10줄(위 38px ~ 396px)만 잘라 위아래로 반복합니다.
  // 자르는 위치가 칸 가운데라 이어 붙인 자리가 잘 보이지 않습니다.
  var MESH_W = 2877, MESH_TOP = 38, MESH_BAND = 358;
  function drawMesh(w, h) {
    for (var y = 0; y < h; y += MESH_BAND) {
      for (var x = -10; x < w; x += MESH_W) {
        ctx.drawImage(meshImg, 0, MESH_TOP, MESH_W, MESH_BAND, x, y, MESH_W, MESH_BAND);
      }
    }
  }
  function loadMesh() {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        // SVG 를 한 번 그림으로 만들어 두면 반복해서 그릴 때 빠릅니다
        var c = document.createElement("canvas");
        c.width = 2877; c.height = 434;
        c.getContext("2d").drawImage(img, 0, 0, 2877, 434);
        resolve(c);
      };
      img.onerror = function () { resolve(null); };
      img.src = "images/pattern-tape.svg";
    });
  }

  // 흰색 로고 SVG 를 불러와 색만 바꾸기 (파일을 더블클릭해 열어도 동작)
  function loadLogo() {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        var scale = 8; // 크게 그려도 선명하도록
        var c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        var cx = c.getContext("2d");
        cx.drawImage(img, 0, 0, c.width, c.height);
        cx.globalCompositeOperation = "source-in";
        cx.fillStyle = LOGO_COLOR;
        cx.fillRect(0, 0, c.width, c.height);
        resolve(c);
      };
      img.onerror = function () { resolve(null); };
      img.src = "images/logo-wordmark.svg";
    });
  }

  // ---- 문질러서 지우기 ----
  // 가장자리로 갈수록 부드럽게 옅어지는 붓 — 한 번에 다 지우지 않고 조금씩 걷어 냅니다
  function eraseAt(x, y) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, BRUSH);
    g.addColorStop(0, "rgba(0,0,0," + BRUSH_STRENGTH + ")");
    g.addColorStop(0.35, "rgba(0,0,0," + BRUSH_STRENGTH * 0.75 + ")");
    g.addColorStop(0.7, "rgba(0,0,0," + BRUSH_STRENGTH * 0.25 + ")");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, BRUSH, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    markCells(x, y);
  }

  function markCells(x, y) {
    var w = window.innerWidth, h = window.innerHeight;
    var cw = w / COLS, ch = h / ROWS, r = BRUSH * 0.45;
    var c0 = Math.max(0, Math.floor((x - r) / cw)), c1 = Math.min(COLS - 1, Math.floor((x + r) / cw));
    var r0 = Math.max(0, Math.floor((y - r) / ch)), r1 = Math.min(ROWS - 1, Math.floor((y + r) / ch));
    for (var row = r0; row <= r1; row++) {
      for (var col = c0; col <= c1; col++) {
        var i = row * COLS + col;
        if (!cells[i]) { cells[i] = 1; clearedCount++; }
      }
    }
    if (clearedCount / cells.length >= CLEAR_AT) clearFilm();
  }

  function strokeTo(x, y) {
    if (lastPoint) {
      var dx = x - lastPoint.x, dy = y - lastPoint.y;
      var dist = Math.hypot(dx, dy), step = BRUSH * 0.25;
      for (var d = step; d < dist; d += step) {
        if (!covered) return;
        eraseAt(lastPoint.x + (dx * d) / dist, lastPoint.y + (dy * d) / dist);
      }
    }
    if (covered) eraseAt(x, y);
    lastPoint = { x: x, y: y };
  }

  canvas.addEventListener("pointermove", function (e) {
    if (!covered) return;
    // 마우스는 올리기만 해도, 터치는 문지를 때 지워짐
    if (e.pointerType !== "mouse" && e.buttons === 0) return;
    film.classList.add("is-rubbing");
    strokeTo(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointerdown", function (e) {
    lastPoint = null;
    strokeTo(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointerleave", function () { lastPoint = null; });

  // 스크롤로 걷기
  window.addEventListener("wheel", function (e) {
    if (!covered || e.deltaY <= 0) return;
    wheelSum += e.deltaY;
    canvas.style.opacity = String(Math.max(0, 1 - wheelSum / WHEEL_TO_CLEAR));
    if (wheelSum >= WHEEL_TO_CLEAR) clearFilm();
  }, { passive: true });

  // 키보드로 걷기
  window.addEventListener("keydown", function (e) {
    if (!covered) return;
    if (["ArrowDown", "PageDown", " ", "Enter"].indexOf(e.key) > -1 && document.activeElement !== skip) {
      e.preventDefault();
      clearFilm();
    }
  });

  skip.addEventListener("click", clearFilm);

  // ---- 막 걷기 / 다시 덮기 ----
  function clearFilm() {
    if (!covered) return;
    covered = false;
    rememberCleared();
    film.classList.add("is-clearing");
    document.body.classList.remove("is-covered");
    setTimeout(function () {
      if (!covered) film.hidden = true;
    }, 900);
  }

  function coverFilm() {
    covered = true;
    document.dispatchEvent(new Event("tomeru:cover")); // 로고 선 그리기도 처음부터 다시
    wheelSum = 0;
    lastPoint = null;
    window.scrollTo(0, 0);
    film.hidden = false;
    film.classList.remove("is-clearing", "is-rubbing");
    document.body.classList.add("is-covered");
    drawFilm();
  }

  // ---- 시작 ----
  if (alreadyCleared() && !forceIntro) {
    covered = false;
    film.hidden = true;
    document.body.classList.remove("is-covered");
  } else {
    drawFilm();
    Promise.all([loadLogo(), loadMesh()]).then(function (r) {
      logoImg = r[0]; meshImg = r[1];
      if (covered && clearedCount === 0) drawFilm();
    });
    if (heroImg && !heroImg.complete) {
      heroImg.addEventListener("load", function () { if (covered && clearedCount === 0) drawFilm(); });
    }
  }

  window.addEventListener("resize", function () {
    if (covered && clearedCount === 0) drawFilm();
  });

  // ---- 전시장 모드: 입력이 없으면 다시 덮기 ----
  if (kiosk) {
    var idleTimer;
    var resetIdle = function () {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(function () {
        if (!covered) {
          if (!logoImg) Promise.all([loadLogo(), loadMesh()]).then(function (r) { logoImg = r[0]; meshImg = r[1]; coverFilm(); });
          else coverFilm();
        }
      }, KIOSK_IDLE_SEC * 1000);
    };
    ["pointermove", "pointerdown", "wheel", "keydown", "touchstart", "scroll"].forEach(function (ev) {
      window.addEventListener(ev, resetIdle, { passive: true });
    });
    resetIdle();
  }
})();

/* =========================================================
   홈 가운데 로고: 화면에 들어오면 안내선 → 로고 순서로 그리기
   (움직임은 style.css 의 '스크롤해서 로고가 보이면' 부분에서 조절)
   ========================================================= */
(function () {
  var board = document.querySelector(".brand-board");
  if (!board || !("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // 소개 글을 한 글자씩 나눠 두기 (타이핑 효과). 줄바꿈 <br> 은 그대로 둡니다.
  var tagline = board.querySelector(".brand-tagline");
  if (tagline) {
    tagline.setAttribute("aria-label", tagline.innerHTML.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim());
    var i = 0;
    Array.prototype.slice.call(tagline.childNodes).forEach(function (node) {
      if (node.nodeType !== 3) return;               // 글자 덩어리만
      var frag = document.createDocumentFragment();
      node.textContent.replace(/\s+/g, " ").split("").forEach(function (c) {
        var s = document.createElement("span");
        s.className = "ch";
        s.setAttribute("aria-hidden", "true");
        s.style.setProperty("--i", i++);
        s.textContent = c;
        frag.appendChild(s);
      });
      tagline.replaceChild(frag, node);
    });
  }

  board.classList.add("is-ready");          // 그리기 전 상태 (선 접힘, 로고 숨김)
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        board.classList.add("is-drawn");
        io.unobserve(board);
      }
    });
  }, { threshold: 0.45 });
  io.observe(board);

  // 전시장 모드에서 막이 다시 덮이면 처음 상태로
  document.addEventListener("tomeru:cover", function () {
    board.classList.remove("is-drawn");
    io.observe(board);
  });
})();

/* =========================================================
   히어로 사진 넘기기
   ========================================================= */
(function () {
  var HERO_INTERVAL = 5000;      // 사진 한 장이 머무는 시간(ms)
  var slides = document.querySelectorAll(".hero-slide");
  if (slides.length < 2) return;
  var cur = 0, timer = null;

  function go(step) {
    slides[cur].classList.remove("is-current");
    cur = (cur + step + slides.length) % slides.length;
    slides[cur].classList.add("is-current");
  }
  function next() { go(1); }

  // 양옆 쉐브론으로 직접 넘기기 — 누른 뒤에는 자동 넘김 시간을 처음부터 다시 셈
  document.querySelectorAll(".hero-nav").forEach(function (btn) {
    btn.addEventListener("click", function () {
      go(btn.classList.contains("hero-nav--prev") ? -1 : 1);
      stop(); update();
    });
  });
  function start() { if (!timer) timer = setInterval(next, HERO_INTERVAL); }
  function stop() { clearInterval(timer); timer = null; }

  // 첫 화면 막이 덮여 있는 동안은 첫 사진에 머뭄 (막의 흐린 배경과 맞도록)
  function update() {
    if (document.hidden || document.body.classList.contains("is-covered")) stop();
    else start();
  }
  document.addEventListener("visibilitychange", update);
  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  // 막이 다시 덮이면 첫 사진으로
  document.addEventListener("tomeru:cover", function () {
    slides[cur].classList.remove("is-current");
    cur = 0;
    slides[0].classList.add("is-current");
  });
  update();
})();
