/* =========================================================
   전경 — 3D 책상 장면 (three.js)
   - 책상+컴퓨터+키보드+마우스(models/desk-setup.glb)·의자(models/chair.glb) + 책상 위 물건(코드로 만든 도형)
   - 360° 천천히 저절로 돌고, 끌면 손을 놓은 뒤에도 미끄러지듯 멈춤 (← → 키도 됨)
   - 전경 위에 마우스를 올리면 자동 회전이 잠시 멈춤 (누르기 쉽게)
   - 의자를 누르면 책상 쪽으로 조금 들어감 (다시 누르면 빠짐)
   - 다이어리·의자 위에 투명 버튼을 매번 맞춰 둠 (다이어리 버튼은 desk.js 가 사용)
   단위는 cm. 책상 왼쪽 뒤 모서리 근처가 (0, 0, 0), y 가 위쪽.
   ========================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ----- 바꿔도 되는 값 ----- */
var DRAG_SPEED = 0.3;              // 1px 끌 때 도는 각도
var AUTO_SPEED = 5;                // 저절로 도는 속도 (초당 각도). 0 이면 저절로 돌지 않음
var FRICTION = 0.94;               // 손을 놓은 뒤 미끄러짐 (1 에 가까울수록 오래 미끄러짐)
var AUTO_DELAY = 2.5;              // 손을 뗀 뒤 자동 회전이 다시 시작되기까지(초)
var CHAIR_OUT = 104, CHAIR_IN = 90; // 의자 위치(깊이). 누르면 OUT → IN
var TOP = 74.15;                   // 책상 유리 윗면 높이 (table.glb)
var VIEW_H = 112;                  // 화면 세로에 보이는 범위의 절반(cm). 작을수록 크게 보임
var INK = 0x4a4446;                // 물건 테두리 선 색
var STEEL_COLOR = 0x9a9ea3;        // 책상 스텐 프레임 색 (은회색). 밝게 하려면 숫자를 키우세요 (예: 0xb4b8bc)
var GLASS_SHADOW = 0.06;           // 유리 상판이 바닥에 드리우는 옅은 그림자 진하기 (0 이면 없음)
var STEEL_SHINE = 0.8;             // 프레임 반사 세기. 높을수록 번쩍임
var STEEL_METAL = 0.75;            // 금속 느낌 (1 이면 완전 금속 — 각도에 따라 하얗게 날아감)

var canvas = document.getElementById('ovCanvas');
var stage = document.getElementById('ovStage');
var desk = document.getElementById('desk');
var diaryBtn = document.getElementById('ovDiary');
var chairBtn = document.getElementById('ovChairBtn');

/* ----- 렌더러·장면·조명 ----- */
var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

var scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4d6, 0.5));

var PIVOT = new THREE.Vector3(60, 0, 58);   // 이 점을 중심으로 돕니다
var world = new THREE.Group();               // 돌아가는 판
world.position.copy(PIVOT);
scene.add(world);
var inner = new THREE.Group();
inner.position.copy(PIVOT).multiplyScalar(-1);
world.add(inner);

var sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(PIVOT.x + 120, 320, PIVOT.z + 160);
sun.target.position.copy(PIVOT);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 5;
sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 50, far: 800 });
scene.add(sun, sun.target);

// 바닥: 그림자만 보이는 투명한 판
var floor = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.ShadowMaterial({ opacity: 0.13 }));
floor.rotation.x = -Math.PI / 2;
floor.position.set(PIVOT.x, 0, PIVOT.z);
floor.receiveShadow = true;
inner.add(floor);

/* ----- 아이소메트릭 카메라 (정투영) ----- */
var LOOK = new THREE.Vector3(60, 42, 52);
var camera = new THREE.OrthographicCamera(-VIEW_H * 1.5, VIEW_H * 1.5, VIEW_H, -VIEW_H, 1, 3000);
camera.position.copy(LOOK).add(new THREE.Vector3(600, 600, 600));
camera.lookAt(LOOK);

/* ----- 도형 도우미: 상자 + 선화 테두리 ----- */
function mat(color, extra) {
  return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.6, metalness: 0 }, extra || {}));
}
function box(w, h, d, material, x, y, z, parent) {
  var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  var edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: INK }));
  m.add(edges);
  (parent || inner).add(m);
  return m;
}
function canvasTexture(w, h, draw) {
  var c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  var t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ----- 책상 위 물건 ----- */
var WHITE = mat(0xf4f2f1), SIDE = mat(0xd9d7d6), PINK = mat(0xe48fb0), PINK_D = mat(0xd27f9f);

// 컴퓨터·키보드·마우스는 desk-setup.glb 안에 들어 있어요

// 종이 더미
[[0, 0, 0], [1.5, -1, 0.05], [-1, 1.2, -0.04]].forEach(function (p, i) {
  var s = box(26, 0.9, 20, mat(0xfbfafa), 21 + p[0], TOP + i * 0.9, 48 + p[1]);
  s.rotation.y = p[2];
});

// 라바콘 문진
var cone = new THREE.Group();
inner.add(cone);
box(10, 1.2, 10, PINK_D, 15, TOP, 19, cone);
var coneBody = new THREE.Mesh(new THREE.ConeGeometry(4.2, 14, 40), PINK);
coneBody.position.set(15, TOP + 1.2 + 7, 19);
coneBody.castShadow = true;
cone.add(coneBody);
var band = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.65, 3, 40, 1, true), mat(0xfbfafa));
band.position.set(15, TOP + 1.2 + 6.8, 19);
cone.add(band);

// 다이어리 (누르면 다이어리 화면으로)
var diary = new THREE.Group();
inner.add(diary);
box(30, 0.6, 21, mat(0xd9799e), 104, TOP, 42.5, diary);                  // 핑크 표지
var pageTex = canvasTexture(600, 388, function (g, w, h) {
  g.fillStyle = '#fbfafa'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d8d2d4'; g.lineWidth = 2;
  for (var y = 60; y < h - 20; y += 44) {
    g.beginPath(); g.moveTo(40, y); g.lineTo(w / 2 - 24, y); g.moveTo(w / 2 + 24, y); g.lineTo(w - 40, y); g.stroke();
  }
  g.fillStyle = '#d9799e'; g.fillRect(w / 2 - 4, 0, 8, h);             // 가운데 핑크 선
});
box(28.4, 1, 19.4, [mat(0xe9e5e6), mat(0xe9e5e6), new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.7 }), WHITE, mat(0xe9e5e6), mat(0xe9e5e6)], 104, TOP + 0.6, 42.5, diary);

/* ----- 유리 상판의 옅은 그림자 -----
   진짜 그림자로 하면 물건 그림자만큼 진해져서, 상판 크기의 옅은 판을 해가 비추는 방향으로 바닥에 옮겨 둡니다. */
var glass = null, glassShadow = null, glassCenter = new THREE.Vector3();
var SUN_DIR = new THREE.Vector3();
function makeGlassShadow(mesh) {
  if (!GLASS_SHADOW) return;
  mesh.geometry.computeBoundingBox();
  var b = mesh.geometry.boundingBox, size = b.getSize(new THREE.Vector3());
  b.getCenter(glassCenter);
  glass = mesh;
  var shape = new THREE.Shape(), w = size.x * 100, d = size.z * 100, r = 0.6;
  shape.moveTo(-w / 2 + r, -d / 2); shape.lineTo(w / 2 - r, -d / 2); shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  shape.lineTo(w / 2, d / 2 - r); shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  shape.lineTo(-w / 2 + r, d / 2); shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  shape.lineTo(-w / 2, -d / 2 + r); shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  glassShadow = new THREE.Mesh(new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color: 0x3a3034, transparent: true, opacity: GLASS_SHADOW, depthWrite: false }));
  glassShadow.rotation.x = -Math.PI / 2;
  glassShadow.renderOrder = 1;
  scene.add(glassShadow);
}
function placeGlassShadow() {
  if (!glassShadow) return;
  var c = glass.localToWorld(tmpV.copy(glassCenter));      // 상판 가운데 (회전 반영)
  SUN_DIR.copy(sun.position).sub(sun.target.position).normalize();
  glassShadow.position.set(c.x - SUN_DIR.x * c.y / SUN_DIR.y, 0.05, c.z - SUN_DIR.z * c.y / SUN_DIR.y);
  glassShadow.rotation.z = world.rotation.y;               // 바닥에 누운 판이라 z 축이 세로축
}

/* ----- 책상·의자 모델 ----- */
var chair = null, chairZ = CHAIR_OUT, chairTarget = CHAIR_OUT;
var loader = new GLTFLoader();
function glassy(m, o, color, opacity) {   // 배경이 투명한 화면에서는 굴절 대신 반투명으로
  m.transmission = 0; m.transparent = true; m.opacity = opacity; m.color.set(color);
  m.depthWrite = false; o.renderOrder = 2;
}
function place(obj, x, z, turn) {
  obj.scale.setScalar(100);                 // 모델은 m, 장면은 cm
  obj.rotation.y = turn * Math.PI / 180;
  var b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3());
  obj.position.set(x - c.x, -b.min.y, z - c.z);
  obj.userData.offsetZ = obj.position.z - z;
}
loader.load(canvas.dataset.table, function (gltf) {
  var t = gltf.scene;
  t.traverse(function (o) {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    if (o.material.name === 'FrostedGlass') { glassy(o.material, o, 0xdcebe6, 0.5); o.castShadow = false; makeGlassShadow(o); }
    if (o.material.name === 'ClearPad') { o.material.transparent = true; o.material.opacity = 0.4; }
    if (o.material.name === 'BrushedStainless') {
      // 스텐 프레임: 밝은 조명을 비추면 하얗게 날아가서, 은회색 바탕 + 반사를 줄여 어느 각도에서도 금속 결이 보이게
      o.material.color.set(STEEL_COLOR);
      o.material.envMapIntensity = STEEL_SHINE;
      o.material.metalness = STEEL_METAL;
      o.material.anisotropy = 0.4;
    }
    // 컴퓨터·키보드·마우스 (desk_viewer.html 과 같은 재질 보정)
    if (o.material.name === 'BlackGlass') { o.material.clearcoat = 1; o.material.clearcoatRoughness = 0.02; o.material.envMapIntensity = 1.6; }
    if (o.material.name === 'MouseWhite') { o.material.clearcoat = 0.8; o.material.clearcoatRoughness = 0.05; }
    if (o.material.name === 'Aluminum_Bead') o.material.envMapIntensity = 1.2;
  });
  place(t, 60, 35, 0);
  inner.add(t);
  requestRender();
});
loader.load(canvas.dataset.chair, function (gltf) {
  chair = gltf.scene;
  chair.traverse(function (o) {
    if (!o.isMesh) return;
    o.castShadow = true;
    if (o.material.name === 'Acrylic_SmokeClear') { glassy(o.material, o, 0x5e595e, 0.42); o.material.clearcoat = 0.4; o.material.envMapIntensity = 1.2; }
    if (o.material.name === 'Chrome_Stainless') o.material.envMapIntensity = 1.4;
  });
  place(chair, 60, CHAIR_OUT, 180);         // 책상을 마주 봄
  inner.add(chair);
  requestRender();
});

/* ----- 그리기 ----- */
var yaw = 0;                 // 지금 각도 (제한 없음, 360° 계속 돎)
var vel = 0;                 // 초당 도는 각도
var dragging = false, hovering = false, idle = AUTO_DELAY;
var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
function resize() {
  var r = stage.getBoundingClientRect();
  if (!r.width) return false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(r.width, r.height, false);
  var aspect = r.width / r.height;
  camera.left = -VIEW_H * aspect; camera.right = VIEW_H * aspect;
  camera.updateProjectionMatrix();
  return true;
}
// 물체가 화면에서 차지하는 사각형 → 투명 버튼 위치
var tmpBox = new THREE.Box3(), tmpV = new THREE.Vector3();
function screenRect(obj) {
  tmpBox.setFromObject(obj);
  var minX = 1, minY = 1, maxX = -1, maxY = -1;
  for (var i = 0; i < 8; i++) {
    tmpV.set(i & 1 ? tmpBox.max.x : tmpBox.min.x, i & 2 ? tmpBox.max.y : tmpBox.min.y, i & 4 ? tmpBox.max.z : tmpBox.min.z).project(camera);
    minX = Math.min(minX, tmpV.x); maxX = Math.max(maxX, tmpV.x);
    minY = Math.min(minY, tmpV.y); maxY = Math.max(maxY, tmpV.y);
  }
  // 0~1 (왼쪽 위 기준)
  return { x: (minX + 1) / 2, y: (1 - maxY) / 2, w: (maxX - minX) / 2, h: (maxY - minY) / 2 };
}
function putButton(btn, r) {
  btn.style.left = (r.x * 100) + '%'; btn.style.top = (r.y * 100) + '%';
  btn.style.width = (r.w * 100) + '%'; btn.style.height = (r.h * 100) + '%';
}
function autoOn() { return AUTO_SPEED > 0 && !reduce.matches && !hovering && !dragging; }

var last = 0, running = false, sized = false;
function frame(now) {
  running = false;
  if (desk.classList.contains('is-entered') || document.hidden) return;   // 다이어리 화면·다른 탭일 때는 쉬기
  var dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
  last = now;
  if (!sized) sized = resize();
  if (!sized) return;

  // 회전: 끄는 중이면 손 따라, 놓으면 미끄러지다가, 잠시 뒤 천천히 저절로
  if (!dragging) {
    idle += dt;
    var target = autoOn() && idle > AUTO_DELAY ? AUTO_SPEED : 0;
    var k = Math.pow(FRICTION, dt * 60);              // 화면 주사율과 상관없이 같은 느낌
    vel = target + (vel - target) * k;
    if (Math.abs(vel) < 0.02 && target === 0) vel = 0;
    yaw += vel * dt;
  }
  // 의자 부드럽게 이동
  var chairMoving = false;
  if (chair) {
    chairZ += (chairTarget - chairZ) * (1 - Math.pow(0.86, dt * 60));
    if (Math.abs(chairTarget - chairZ) < 0.05) chairZ = chairTarget;
    chair.position.z = chairZ + chair.userData.offsetZ;
    chairMoving = chairZ !== chairTarget;
  }
  yaw %= 360;
  world.rotation.y = yaw * Math.PI / 180;
  scene.updateMatrixWorld();
  placeGlassShadow();
  renderer.render(scene, camera);
  putButton(diaryBtn, screenRect(diary));
  if (chair) putButton(chairBtn, screenRect(chair));

  // 움직임이 남아 있거나 곧 자동 회전이 시작되면 다음 장면도 그림
  if (dragging || vel !== 0 || chairMoving || autoOn()) requestRender();
  else last = 0;
}
function requestRender() {
  if (!running) { running = true; requestAnimationFrame(frame); }
}
requestRender();

/* ----- 끌어서 돌리기 (360°) ----- */
var dragX = 0, dragT = 0;
stage.addEventListener('pointerdown', function (e) {
  if (e.target.closest('.ov-hit')) return;     // 버튼 위에서는 돌리지 않음
  dragging = true; dragX = e.clientX; dragT = performance.now(); vel = 0;
  stage.setPointerCapture(e.pointerId);
  stage.classList.add('is-dragging');
  requestRender();
});
stage.addEventListener('pointermove', function (e) {
  if (!dragging) return;
  var now = performance.now(), d = (e.clientX - dragX) * DRAG_SPEED, t = Math.max((now - dragT) / 1000, 0.008);
  yaw += d;
  vel = vel * 0.6 + (d / t) * 0.4;             // 손을 놓을 때 이어갈 속도
  dragX = e.clientX; dragT = now;
  requestRender();
});
function endDrag() {
  if (!dragging) return;
  dragging = false; idle = 0;
  if (performance.now() - dragT > 80) vel = 0;  // 멈춘 채로 손을 떼면 미끄러지지 않음
  vel = Math.max(-720, Math.min(720, vel));
  stage.classList.remove('is-dragging');
  requestRender();
}
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
stage.addEventListener('pointerenter', function () { hovering = true; });
stage.addEventListener('pointerleave', function () { hovering = false; idle = 0; requestRender(); });
stage.addEventListener('keydown', function (e) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  vel += e.key === 'ArrowRight' ? 90 : -90;     // 톡 밀면 미끄러지며 돎
  idle = 0;
  requestRender();
});

/* ----- 의자 넣기 / 빼기 ----- */
chairBtn.addEventListener('click', function () {
  var tucked = chairTarget === CHAIR_OUT;
  chairTarget = tucked ? CHAIR_IN : CHAIR_OUT;
  chairBtn.setAttribute('aria-pressed', String(tucked));
  chairBtn.setAttribute('aria-label', tucked ? '의자 빼기' : '의자 넣기');
  requestRender();
});

window.addEventListener('resize', function () { sized = false; requestRender(); });
document.addEventListener('visibilitychange', function () { last = 0; requestRender(); });
// 다이어리에서 전경으로 돌아오면 다시 그리기
new MutationObserver(requestRender).observe(desk, { attributes: true, attributeFilter: ['class'] });
