import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "../vendor/CSS2DRenderer.js";
import { placeOverviewLabels } from "./overview-labels.mjs";
import { createSeascape } from "./seascape.mjs?v=15";
import { createInterior } from "./interior.mjs?v=34";
import { CHARACTERS_DATA, buildCharacterMesh, animateCharacterWalk } from "./characters.mjs?v=9";
import { CLASSES_META, STELES_DATA } from "../data.js?v=29";

const RAINBOW_COLORS = ["#ff8fa3", "#ffad7a", "#ffd972", "#7fd4b3", "#7cc6fe", "#bfa5f5"];

export function createScene(
  host,
  { artworks, onSelectIsland, onSelectStele, onSelectArtwork, onSelectCharacter, onSelectVisitor, onEnterMuseum, onSelectLogbook, onFocusChange, onFailure }
) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0xf7eaf2);

  // 讓懸浮標籤上的滾輪事件也能傳遞給 OrbitControls
  host.addEventListener(
    "wheel",
    (e) => {
      if (e.target === renderer.domElement) return;
      renderer.domElement.dispatchEvent(
        new WheelEvent("wheel", {
          deltaX: e.deltaX,
          deltaY: e.deltaY,
          deltaZ: e.deltaZ,
          deltaMode: e.deltaMode,
          clientX: e.clientX,
          clientY: e.clientY,
          ctrlKey: e.ctrlKey,
          shiftKey: e.shiftKey,
          altKey: e.altKey,
          metaKey: e.metaKey,
          cancelable: true,
          bubbles: false
        })
      );
      e.preventDefault();
    },
    { passive: false }
  );

  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "心音畫境島 3D 互動場景，可拖曳旋轉、WASD 移動或點擊畫架");

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  host.appendChild(labelRenderer.domElement);

  const mapExtent = 44;
  const mapWidth = 115;
  const camera = new THREE.OrthographicCamera(-50, 50, 38, -38, 0.1, 360);
  const cameraOffset = new THREE.Vector3(44, 58, 68);
  camera.position.copy(cameraOffset).add(new THREE.Vector3(0, 3, 0));
  camera.lookAt(0, 3, 0);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minZoom = 0.45;
  controls.maxZoom = 11;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI / 2.45;
  controls.target.set(0, 3, 0);
  controls.update();

  // 光源
  const ambient = new THREE.HemisphereLight(0xfff5e8, 0xc7b8dc, 1.95);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff6eb, 2.4);
  sun.position.set(-34, 62, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, {
    left: -mapExtent * 1.25,
    right: mapExtent * 1.25,
    top: mapExtent * 1.25,
    bottom: -mapExtent * 1.25,
    near: 1,
    far: 200
  });
  sun.shadow.bias = -0.001;
  scene.add(sun);

  // 材質工廠
  const matCache = new Map();
  const mat = (color, extra = {}) => {
    const key = color + JSON.stringify(extra);
    if (!matCache.has(key)) {
      matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.82, flatShading: true, ...extra }));
    }
    return matCache.get(key);
  };

  const cream = mat("#fff3e2");
  const rock = mat("#cfc5d4");
  const grass = mat("#e3ebd0");
  const wood = mat("#caa88d");
  const white = mat("#fffaf4");
  const dark = mat("#6c5d7a");
  const gold = mat("#ffd166");
  const warmGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4a1,
    emissive: 0xffcf70,
    emissiveIntensity: 0.35
  });

  // 海面
  const waterMat = new THREE.MeshBasicMaterial({ color: "#dcecf4" });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), waterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -1.25;
  scene.add(ocean);

  const shadowOcean = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.ShadowMaterial({ color: 0x514260, opacity: 0.14 })
  );
  shadowOcean.rotation.x = -Math.PI / 2;
  shadowOcean.position.y = -1.24;
  shadowOcean.receiveShadow = true;
  scene.add(shadowOcean);

  // 基礎幾何建構器
  const mesh = (parent, geo, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (p, w, h, d, m, x = 0, y = 0, z = 0) => mesh(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (p, r1, r2, h, m, x = 0, y = 0, z = 0, n = 10) =>
    mesh(p, new THREE.CylinderGeometry(r1, r2, h, n), m, x, y, z);
  const ball = (p, r, m, x = 0, y = 0, z = 0) => mesh(p, new THREE.IcosahedronGeometry(r, 1), m, x, y, z);
  const cone = (p, r, h, m, x = 0, y = 0, z = 0) => mesh(p, new THREE.ConeGeometry(r, h, 8), m, x, y, z);
  const torus = (p, r, t, m, x = 0, y = 0, z = 0) => mesh(p, new THREE.TorusGeometry(r, t, 8, 24), m, x, y, z);

  // 建立浮島基底
  function createIslandBase(x, z, r, accentColor, elevation = 0) {
    const g = new THREE.Group();
    g.position.set(x, elevation, z);
    g.userData.radius = r;
    g.userData.elevation = elevation;
    scene.add(g);

    const depth = elevation + 1.6;
    cyl(g, r * 0.96, r * 1.08, depth, rock, 0, 0.2 - depth / 2, 0, 9);
    for (let band = 1; band < 3; band++) {
      const t = band / 3;
      const rad = r * (0.97 + 0.1 * t);
      cyl(g, rad + 0.02, rad + 0.03, 0.12, cream, 0, 0.2 - depth * t, 0, 9);
    }
    cyl(g, r, r, 0.28, mat(accentColor), 0, 0.16, 0, 9);
    g.userData.land = cyl(g, r * 0.97, r * 0.98, 0.22, grass, 0, 0.36, 0, 9);
    // 海面淺灘光環
    cyl(g, r * 1.16, r * 1.14, 0.04, mat("#eef4fa", { transparent: true, opacity: 0.7 }), 0, -1.2 - elevation, 0, 12);
    return g;
  }

  const locations = new Map();
  const pickables = [];
  const islandLabels = [];
  const buildingLabels = [];
  const logbookLabels = [];
  const steleLabels = [];
  const outdoorActors = [];
  const artworkMeshes = new Map(); // artworkId -> { group, worldPos }
  const animated = [];

  // =========================================================================
  // 1. 中央主島：【心音畫境・策展主島】
  // =========================================================================
  const centerGroup = createIslandBase(0, 0, 9.5, "#ffad7a", 3.2);
  centerGroup.userData.islandId = "center";
  locations.set("center", centerGroup);

  // 中央策展燈塔 & 調色盤廣場
  cyl(centerGroup, 3.2, 3.5, 0.24, cream, 0, 0.56, 0, 16);
  cyl(centerGroup, 1.15, 1.45, 0.55, white, 0, 0.95, 0, 10);
  cyl(centerGroup, 0.72, 1.05, 5.4, white, 0, 3.8, 0, 10);
  for (const [idx, y] of [2.0, 3.4, 4.8].entries()) {
    cyl(centerGroup, 0.86, 0.9, 0.24, mat(RAINBOW_COLORS[idx * 2]), 0, y, 0, 12);
  }
  cyl(centerGroup, 1.25, 1.25, 0.32, mat("#7cc6fe"), 0, 6.6, 0, 12);
  cyl(centerGroup, 0.75, 0.75, 0.85, warmGlow, 0, 7.2, 0, 12);
  cone(centerGroup, 1.4, 0.75, mat("#ff8fa3"), 0, 7.95, 0);
  const halo = torus(centerGroup, 1.18, 0.08, gold, 0, 8.85, 0);
  halo.rotation.x = Math.PI / 2.2;
  animated.push({ obj: halo, kind: "spinY" });
  centerGroup.traverse((m) => {
    if (m.isMesh) {
      m.userData.building = "center";
      m.userData.island = "center";
      pickables.push(m);
    }
  });

  // 中央主島藝術雕塑：大型調色盤、巨型彩色蠟筆、畫筆、立體畫框
  const paletteGroup = new THREE.Group();
  paletteGroup.position.set(-2.3, 0.52, 2.2);
  paletteGroup.rotation.y = 0.45;
  centerGroup.add(paletteGroup);
  const pDisc = cyl(paletteGroup, 1.45, 1.48, 0.1, cream, 0, 0, 0, 16);
  pDisc.scale.set(1.22, 1, 0.88);
  for (const [px, pz, pc] of [
    [-0.9, -0.25, "#ff8fa3"],
    [-0.45, -0.68, "#ffd972"],
    [0.18, -0.75, "#7cc6fe"],
    [0.75, -0.45, "#7fd4b3"],
    [0.9, 0.1, "#bfa5f5"],
    [-0.78, 0.38, "#ffad7a"]
  ]) {
    ball(paletteGroup, 0.2, mat(pc), px, 0.12, pz);
  }

  // 巨型彩色蠟筆與畫筆
  for (const [cx, cz, cc, h] of [
    [-4.2, -1.2, "#ff6b6b", 2.1],
    [-3.7, -0.8, "#ffd43b", 1.8],
    [-4.4, -0.5, "#4dabf7", 2.3]
  ]) {
    const cr = new THREE.Group();
    cr.position.set(cx, 0.48, cz);
    centerGroup.add(cr);
    cyl(cr, 0.16, 0.16, h, mat(cc), 0, h / 2, 0, 10);
    cyl(cr, 0.17, 0.17, h * 0.45, dark, 0, h * 0.45, 0, 10);
    cone(cr, 0.16, 0.44, mat(cc), 0, h + 0.22, 0);
  }
  for (const [bx, bz, bc] of [
    [3.8, -1.6, "#bfa5f5"],
    [4.2, -1.1, "#7fd4b3"]
  ]) {
    const br = new THREE.Group();
    br.position.set(bx, 0.48, bz);
    centerGroup.add(br);
    cyl(br, 0.08, 0.11, 1.8, wood, 0, 0.9, 0, 10);
    cyl(br, 0.11, 0.11, 0.28, white, 0, 1.9, 0, 10);
    cone(br, 0.12, 0.44, mat(bc), 0, 2.24, 0);
  }

  // 中央主島 4 座大型發光互動藝術碑
  const steleAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  STELES_DATA.forEach((stele, idx) => {
    const angle = steleAngles[idx];
    const dist = 6.1;
    const sx = Math.cos(angle) * dist;
    const sz = Math.sin(angle) * dist;

    const sg = new THREE.Group();
    sg.position.set(sx, 0.48, sz);
    sg.lookAt(0, 0.48, 0);
    centerGroup.add(sg);

    // 底座
    box(sg, 1.65, 0.45, 1.05, cream, 0, 0.22, 0);
    // 發光碑身
    const glowMat = new THREE.MeshStandardMaterial({
      color: stele.color,
      emissive: stele.color,
      emissiveIntensity: 0.45,
      roughness: 0.25
    });
    box(sg, 1.25, 2.1, 0.28, glowMat, 0, 1.5, 0);
    // 畫框邊條
    box(sg, 1.42, 0.14, 0.36, gold, 0, 2.55, 0);
    box(sg, 1.42, 0.14, 0.36, gold, 0, 0.48, 0);
    // 頂部懸浮晶體
    const crystal = ball(sg, 0.26, glowMat, 0, 3.05, 0);
    animated.push({ obj: crystal, kind: "bob", baseY: 3.05, phase: idx * 1.4 });

    sg.traverse((m) => {
      if (m.isMesh) {
        m.userData.steleId = stele.id;
        m.userData.island = "center";
        pickables.push(m);
      }
    });

    // 展碑懸浮標籤（精簡小徽章，不遮擋中央島風景）
    const btn = document.createElement("button");
    btn.className = "stele-label";
    const shortOrder = stele.id === "stele-4" ? "🏆 風雲榜" : stele.order;
    btn.innerHTML = `<span class="stele-dot" style="background:${stele.color}"></span><span>${shortOrder}</span>`;
    btn.title = `${stele.order}｜${stele.title}`;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectStele?.(stele.id);
    });
    const labelObj = new CSS2DObject(btn);
    labelObj.position.set(0, 3.25, 0);
    sg.add(labelObj);
    steleLabels.push({ id: stele.id, button: btn, object: labelObj });
  });

  // =========================================================================
  // 2. 7 座班級畫境島（601～607）+ 環形 25 座 3D 音樂播放器畫架
  // =========================================================================
  const classPositions = [
    { x: -29, z: -13, elevation: 1.4 }, // 601
    { x: -33, z: 12, elevation: 0.5 },  // 602
    { x: -16, z: 32, elevation: 2.6 },  // 603
    { x: 14, z: 33, elevation: 0.8 },   // 604
    { x: 33, z: 13, elevation: 1.8 },   // 605
    { x: 28, z: -14, elevation: 3.4 },  // 606
    { x: -1, z: -31, elevation: 2.1 }   // 607
  ];

  function createEasel(parent, x, z, angleY, artwork, themeColor) {
    const eg = new THREE.Group();
    eg.position.set(x, 0.48, z);
    eg.rotation.y = angleY;
    parent.add(eg);

    // 木質三腳畫架
    for (const dx of [-0.26, 0.26]) {
      const leg = box(eg, 0.06, 1.35, 0.06, wood, dx, 0.65, 0);
      leg.rotation.z = -dx * 0.22;
    }
    const backLeg = box(eg, 0.06, 1.3, 0.06, wood, 0, 0.62, -0.28);
    backLeg.rotation.x = 0.28;

    // 畫布與立體畫框
    const hasArt = Boolean(artwork);
    const frameMat = hasArt ? gold : cream;
    const canvasColor = hasArt ? artwork.moodColor || themeColor : "#f2ece1";
    const canvasMat = hasArt
      ? new THREE.MeshStandardMaterial({
          color: canvasColor,
          emissive: canvasColor,
          emissiveIntensity: 0.22,
          roughness: 0.45
        })
      : mat("#ede6da");

    const frameGroup = new THREE.Group();
    frameGroup.position.set(0, 1.08, 0.06);
    frameGroup.rotation.x = -0.14;
    eg.add(frameGroup);

    box(frameGroup, 0.92, 0.84, 0.07, frameMat, 0, 0, 0);
    box(frameGroup, 0.78, 0.7, 0.09, canvasMat, 0, 0, 0.01);

    // 3D 立體音樂播放器底座條 + 播放鍵造型
    if (hasArt) {
      box(frameGroup, 0.74, 0.14, 0.11, dark, 0, -0.46, 0.02);
      const playGem = ball(frameGroup, 0.07, mat("#ff8fa3", { emissive: "#ff5c7c", emissiveIntensity: 0.6 }), -0.22, -0.46, 0.08);
      animated.push({ obj: playGem, kind: "pulse", phase: Math.random() * 6 });
      // 進度條裝飾
      box(frameGroup, 0.36, 0.035, 0.03, mat(themeColor, { emissive: themeColor, emissiveIntensity: 0.4 }), 0.08, -0.46, 0.08);

      // 如果沒有自訂封面圖，加上立體幾何色彩筆觸讓畫布更有藝術感
      box(frameGroup, 0.28, 0.28, 0.03, mat("#ffffff", { transparent: true, opacity: 0.55 }), -0.16, 0.12, 0.06);
      ball(frameGroup, 0.14, mat(themeColor), 0.18, -0.06, 0.06);

      eg.traverse((m) => {
        if (m.isMesh) {
          m.userData.artworkId = artwork.id;
          m.userData.island = artwork.className;
          pickables.push(m);
        }
      });

      const worldPos = new THREE.Vector3();
      eg.getWorldPosition(worldPos);
      artworkMeshes.set(artwork.id, { group: eg, islandId: artwork.className, localPos: eg.position.clone() });
    } else {
      eg.traverse((m) => {
        if (m.isMesh) {
          m.userData.island = parent.userData.islandId;
          pickables.push(m);
        }
      });
    }
    return eg;
  }

  CLASSES_META.forEach((cls, idx) => {
    const pos = classPositions[idx];
    const g = createIslandBase(pos.x, pos.z, 7.6, cls.themeColor, pos.elevation);
    g.userData.islandId = cls.id;
    locations.set(cls.id, g);

    // 班級島中央美術館建築（點擊進入 3D 室內展廳）
    const museum = new THREE.Group();
    museum.position.set(0, 0.48, 0);
    g.add(museum);
    box(museum, 3.2, 0.22, 2.8, cream, 0, 0.11, 0);
    box(museum, 2.7, 1.85, 2.3, white, 0, 1.15, 0);
    const roof = cone(museum, 2.25, 1.0, mat(cls.themeColor), 0, 2.55, 0);
    roof.rotation.y = Math.PI / 4;
    // 美術館門廊與玻璃天窗裝飾
    box(museum, 0.9, 1.25, 0.12, mat(cls.accentColor), 0, 0.85, 1.18);
    for (const sx of [-1.05, 1.05]) cyl(museum, 0.12, 0.14, 1.85, cream, sx, 1.15, 1.15, 8);
    museum.traverse((m) => {
      if (m.isMesh) {
        m.userData.building = cls.id;
        m.userData.island = cls.id;
        pickables.push(m);
      }
    });

    const enterBtn = document.createElement("button");
    enterBtn.className = "building-label";
    enterBtn.innerHTML = `<span>🏛️ 進入 ${cls.id} 美術館 ↗</span>`;
    enterBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      enterBuilding(cls.id);
    });
    const bLabel = new CSS2DObject(enterBtn);
    bLabel.position.set(0, 3.3, 0);
    g.add(bLabel);
    buildingLabels.push({ id: cls.id, button: enterBtn, object: bLabel });

    // 該班級的作品（最多支援 26 座畫架環形排列：外圈 16 座 + 內圈 10 座）
    const classArtworks = artworks.filter((a) => a.className === cls.id);
    const totalSlots = cls.easelSlots || 26;
    const outerCount = 16;
    const innerCount = totalSlots - outerCount;

    for (let s = 0; s < totalSlots; s++) {
      const isOuter = s < outerCount;
      const ringIndex = isOuter ? s : s - outerCount;
      const ringTotal = isOuter ? outerCount : innerCount;
      const ringRadius = isOuter ? 5.35 : 3.15;
      const angle = (ringIndex / ringTotal) * Math.PI * 2 + (isOuter ? 0 : Math.PI / innerCount);
      const ex = Math.cos(angle) * ringRadius;
      const ez = Math.sin(angle) * ringRadius;
      const art = classArtworks[s] || null;
      // 畫架面向外側或斜向觀眾方便點擊
      createEasel(g, ex, ez, Math.atan2(ex, ez), art, cls.themeColor);
    }

    // 班級島上的快速傳送門拱門（回主島）
    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 0.48, -6.4);
    g.add(portalGroup);
    const portalArch = torus(
      portalGroup,
      0.75,
      0.09,
      mat("#bfa5f5", { emissive: "#9775fa", emissiveIntensity: 0.45 }),
      0,
      0.95,
      0
    );
    portalArch.rotation.z = 0;
    const portalCore = mesh(
      portalGroup,
      new THREE.CircleGeometry(0.65, 16),
      new THREE.MeshBasicMaterial({ color: "#e5dbff", transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
      0,
      0.95,
      0
    );
    animated.push({ obj: portalCore, kind: "pulse", phase: idx });
    portalGroup.traverse((m) => {
      if (m.isMesh) {
        m.userData.teleportTo = "center";
        pickables.push(m);
      }
    });

    // 班級島「🧭 航行成長日誌」發光心靈燈塔地標（位於島嶼前緣入口處）
    const logTower = new THREE.Group();
    logTower.position.set(4.5, 0.48, 4.5);
    g.add(logTower);
    cyl(logTower, 0.58, 0.72, 0.28, cream, 0, 0.14, 0, 10);
    cyl(logTower, 0.34, 0.44, 1.35, white, 0, 0.95, 0, 10);
    const beaconGlowMat = new THREE.MeshStandardMaterial({
      color: "#ffd166",
      emissive: "#ffb703",
      emissiveIntensity: 0.75,
      roughness: 0.25
    });
    const beaconGem = ball(logTower, 0.32, beaconGlowMat, 0, 1.88, 0);
    animated.push({ obj: beaconGem, kind: "bob", baseY: 1.88, phase: idx * 0.9 });
    cone(logTower, 0.48, 0.42, mat(cls.accentColor), 0, 2.28, 0);
    logTower.traverse((m) => {
      if (m.isMesh) {
        m.userData.logbookClass = cls.id;
        m.userData.island = cls.id;
        pickables.push(m);
      }
    });

    const logBtn = document.createElement("button");
    logBtn.className = "stele-label logbook-label";
    logBtn.innerHTML = `<span class="stele-dot" style="background:#ffd166"></span><span>🧭 航行成長日誌</span>`;
    logBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectLogbook?.(cls.id);
    });
    const logLabelObj = new CSS2DObject(logBtn);
    logLabelObj.position.set(0, 2.75, 0);
    logTower.add(logLabelObj);
    logbookLabels.push({ id: cls.id, button: logBtn, object: logLabelObj });

    // 班級島 3D 懸浮班級畫牌
    const btn = document.createElement("button");
    btn.className = "island-label";
    btn.dataset.island = cls.id;
    const plate = document.createElement("span");
    plate.className = "island-name-plate";
    plate.style.borderColor = cls.themeColor;
    const badge = document.createElement("b");
    badge.textContent = cls.id;
    badge.style.background = cls.themeColor;
    plate.append(badge, document.createTextNode(cls.name.replace(cls.id + " ", "")));
    btn.append(plate);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      focusIsland(cls.id);
    });
    const labelObj = new CSS2DObject(btn);
    labelObj.position.set(0, 4.4, 0);
    g.add(labelObj);
    islandLabels.push({ id: cls.id, object: labelObj, button: btn });
  });

  // 中央主島標籤
  {
    const btn = document.createElement("button");
    btn.className = "island-label center";
    btn.dataset.island = "center";
    const plate = document.createElement("span");
    plate.className = "island-name-plate";
    const badge = document.createElement("b");
    badge.textContent = "✦";
    plate.append(badge, document.createTextNode("心音畫境・策展主島"));
    btn.append(plate);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      focusIsland("center");
    });
    const labelObj = new CSS2DObject(btn);
    labelObj.position.set(0, 9.8, 0);
    centerGroup.add(labelObj);
    islandLabels.push({ id: "center", object: labelObj, button: btn });

    // 中央主島美術館入口按鈕（進入四面牆策展館）
    const enterBtn = document.createElement("button");
    enterBtn.className = "building-label";
    enterBtn.innerHTML = `<span>🏛️ 進入中央美術館 ↗</span>`;
    enterBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      enterBuilding("center");
    });
    const bLabel = new CSS2DObject(enterBtn);
    bLabel.position.set(0, 9.8, 0);
    centerGroup.add(bLabel);
    buildingLabels.push({ id: "center", button: enterBtn, object: bLabel });
  }

  // 放置戶外走動角色：島主啾比於中央主島，6 位情緒精靈分佈於各班級畫境島（慢速悠閒散步）
  const actorPlacements = [
    { char: CHARACTERS_DATA[0], islandId: "center", r: 3.4, speed: 0.16 },
    { char: CHARACTERS_DATA[1], islandId: "601", r: 2.25, speed: 0.17 },
    { char: CHARACTERS_DATA[2], islandId: "605", r: 2.25, speed: 0.15 },
    { char: CHARACTERS_DATA[3], islandId: "602", r: 2.25, speed: 0.18 },
    { char: CHARACTERS_DATA[4], islandId: "606", r: 2.25, speed: 0.17 },
    { char: CHARACTERS_DATA[5], islandId: "603", r: 2.25, speed: 0.14 },
    { char: CHARACTERS_DATA[6], islandId: "604", r: 2.25, speed: 0.16 }
  ];
  actorPlacements.forEach(({ char, islandId, r, speed }, idx) => {
    const islandGroup = locations.get(islandId);
    if (!islandGroup) return;
    const cg = buildCharacterMesh(char.id);
    cg.scale.setScalar(1.0);
    islandGroup.add(cg);
    cg.traverse((m) => {
      if (m.isMesh) {
        m.userData.characterId = char.id;
        m.userData.island = islandId;
        pickables.push(m);
      }
    });

    const pBtn = document.createElement("button");
    pBtn.className = "person-label" + (char.id === "jubi" ? " island-host" : "");
    pBtn.innerHTML = `<span>${char.emoji} ${char.name}</span>`;
    pBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectCharacter?.(char.id);
    });
    const pLabel = new CSS2DObject(pBtn);
    pLabel.position.set(0, 1.85, 0);
    cg.add(pLabel);

    outdoorActors.push({
      id: char.id,
      islandId,
      g: cg,
      button: pBtn,
      r,
      speed,
      phase: idx * 1.3
    });
  });

  // 島嶼底層 mesh 全部加入 pickables（點擊島嶼即可聚焦）
  for (const [id, g] of locations) {
    g.traverse((o) => {
      if (o.isMesh && !o.userData.island) {
        o.userData.island = id;
        pickables.push(o);
      }
    });
  }

  // =========================================================================
  // 3. 彩虹光橋連結各島（精靈也可以走在彩虹上方！）
  // =========================================================================
  const rainbowCurves = [];
  function createRainbowBridge(fromId, toId) {
    const a = locations.get(fromId);
    const b = locations.get(toId);
    if (!a || !b) return;

    const dir = new THREE.Vector3(b.position.x - a.position.x, 0, b.position.z - a.position.z);
    const dist = dir.length();
    dir.normalize();

    const start = new THREE.Vector3(
      a.position.x + dir.x * (a.userData.radius - 0.3),
      a.position.y + 0.45,
      a.position.z + dir.z * (a.userData.radius - 0.3)
    );
    const end = new THREE.Vector3(
      b.position.x - dir.x * (b.userData.radius - 0.3),
      b.position.y + 0.45,
      b.position.z - dir.z * (b.userData.radius - 0.3)
    );

    const mid = start.clone().lerp(end, 0.5);
    mid.y += Math.max(1.8, dist * 0.08);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    rainbowCurves.push(curve);
    const pts = curve.getPoints(24);

    // 3 條並排彩虹光帶
    const nx = -dir.z;
    const nz = dir.x;
    const bridgeGroup = new THREE.Group();
    scene.add(bridgeGroup);

    [-0.45, 0, 0.45].forEach((offsetSide, bandIdx) => {
      const bandPts = pts.map((p) => new THREE.Vector3(p.x + nx * offsetSide, p.y, p.z + nz * offsetSide));
      const bandCurve = new THREE.CatmullRomCurve3(bandPts);
      const color = RAINBOW_COLORS[(bandIdx * 2) % RAINBOW_COLORS.length];
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(bandCurve, 24, 0.19, 6, false),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.28,
          transparent: true,
          opacity: 0.88,
          roughness: 0.3
        })
      );
      tube.receiveShadow = true;
      bridgeGroup.add(tube);
    });

    // 橋上小光球柱
    for (let i = 4; i < pts.length - 3; i += 5) {
      for (const side of [-0.72, 0.72]) {
        const p = pts[i];
        const orb = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.11, 1),
          warmGlow
        );
        orb.position.set(p.x + nx * side, p.y + 0.42, p.z + nz * side);
        bridgeGroup.add(orb);
      }
    }
  }

  // 中央主島連到 601, 603, 605, 607；外圍班級島環狀相連
  for (const target of ["601", "603", "605", "607"]) {
    createRainbowBridge("center", target);
  }
  const classIds = CLASSES_META.map((c) => c.id);
  for (let i = 0; i < classIds.length; i++) {
    createRainbowBridge(classIds[i], classIds[(i + 1) % classIds.length]);
  }

  // 安排精靈在彩虹光橋上方漫步
  const bridgeWalkers = [];
  [
    { char: CHARACTERS_DATA[6], curveIdx: 0, phase: 0.2 },
    { char: CHARACTERS_DATA[5], curveIdx: 1, phase: 0.6 },
    { char: CHARACTERS_DATA[2], curveIdx: 2, phase: 0.4 }
  ].forEach(({ char, curveIdx, phase }) => {
    const curve = rainbowCurves[curveIdx];
    if (!curve) return;
    const bg = buildCharacterMesh(char.id);
    bg.scale.setScalar(1.0);
    scene.add(bg);
    bg.traverse((m) => {
      if (m.isMesh) {
        m.userData.characterId = char.id;
        pickables.push(m);
      }
    });
    const bBtn = document.createElement("button");
    bBtn.className = "person-label";
    bBtn.innerHTML = `<span>${char.emoji} ${char.name}</span>`;
    bBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectCharacter?.(char.id);
    });
    const bLabel = new CSS2DObject(bBtn);
    bLabel.position.set(0, 1.9, 0);
    bg.add(bLabel);
    bridgeWalkers.push({ g: bg, curve, phase, button: bBtn });
  });

  // =========================================================================
  // 4. 漂浮色票 & 微光音符粒子
  // =========================================================================
  const floatParticles = [];
  const anchors = [...locations.values()];
  for (let i = 0; i < 42; i++) {
    const anchor = anchors[i % anchors.length].position.clone();
    const pg = new THREE.Group();
    scene.add(pg);
    const color = RAINBOW_COLORS[i % RAINBOW_COLORS.length];
    const pMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.38,
      transparent: true,
      opacity: 0.82,
      roughness: 0.25
    });

    if (i % 2 === 0) {
      // 漂浮色票
      const swatch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.06), pMat);
      pg.add(swatch);
    } else {
      // 微光音符粒子（圓頭 + 符桿）
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), pMat);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), pMat);
      stem.position.set(0.13, 0.22, 0);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.04), pMat);
      flag.position.set(0.22, 0.42, 0);
      pg.add(head, stem, flag);
    }

    floatParticles.push({
      g: pg,
      anchor,
      phase: i * 0.62,
      radius: 3.5 + (i % 6) * 1.1,
      height: 5.2 + (i % 5) * 0.9,
      speed: 0.14 + (i % 3) * 0.04
    });
  }

  // 海景環境
  const environment = createSeascape(scene, locations);

  // =========================================================================
  // 5. 動畫循環、WASD / 觸控移動、相機飛翔與點擊拾取
  // =========================================================================
  let reduced = false;
  let frame = null;
  let flight = null;
  let selected = null;
  let elapsed = 0;
  let last = 0;
  let rendering = false;
  let layoutKey = "";

  // 鍵盤與虛擬方向鍵移動狀態
  const keys = new Set();
  let touchMove = { x: 0, z: 0 };

  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      keys.add(e.code);
      invalidate();
    }
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  function applyRoamingMovement(dt) {
    let mx = touchMove.x;
    let mz = touchMove.z;
    if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
    if (mx === 0 && mz === 0) return false;

    flight = null;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    const speed = (22 / Math.max(0.6, camera.zoom * 0.7)) * Math.max(dt, 0.016);
    const delta = new THREE.Vector3()
      .addScaledVector(right, mx * speed)
      .addScaledVector(forward, -mz * speed);

    // 限制在群島範圍內
    const nextTarget = controls.target.clone().add(delta);
    if (Math.hypot(nextTarget.x, nextTarget.z) < 55) {
      controls.target.copy(nextTarget);
      camera.position.add(delta);
    }
    return true;
  }

  function layoutLabels() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;

    // 聚焦某座島時隱藏該島重複的名牌（上方已有導覽標題與進入美術館按鈕），讓風景完整呈現
    islandLabels.forEach((l) => {
      l.button.style.visibility = selected && l.id === selected ? "hidden" : "visible";
    });
    // 展碑小徽章只在聚焦中央主島時顯示
    const showSteles = selected === "center";
    steleLabels.forEach((s) => {
      s.button.style.visibility = showSteles ? "visible" : "hidden";
    });
    buildingLabels.forEach((b) => {
      b.button.style.visibility = b.id === selected ? "visible" : "hidden";
    });
    logbookLabels.forEach((lb) => {
      lb.button.style.visibility = lb.id === selected ? "visible" : "hidden";
    });
    outdoorActors.forEach((a) => {
      a.button.style.visibility = a.islandId === selected || (!selected && camera.zoom > 1.5) ? "visible" : "hidden";
    });

    const key = [w, h, selected || "", camera.zoom.toFixed(2), ...camera.matrixWorld.elements.map((n) => n.toFixed(2))].join(",");
    if (key === layoutKey) return;
    layoutKey = key;

    const entries = islandLabels.map((l) => {
      const p = l.object.getWorldPosition(new THREE.Vector3()).project(camera);
      const plate = l.button.querySelector(".island-name-plate");
      return {
        ...l,
        w: plate?.offsetWidth || 100,
        h: plate?.offsetHeight || 32,
        rawX: ((p.x + 1) * w) / 2,
        rawY: ((-p.y + 1) * h) / 2
      };
    });

    placeOverviewLabels(entries, w, h);
    for (const l of entries) {
      l.button.style.left = `${l.x - l.rawX}px`;
      l.button.style.top = `${l.y - l.rawY}px`;
    }
  }

  function render(now = 0) {
    frame = null;
    rendering = true;
    const dt = Math.min((now - last) / 1000, 0.05) || 0;
    last = now;

    if (interior.active) {
      renderer.shadowMap.autoUpdate = true;
      interior.render(dt, reduced);
      renderer.shadowMap.autoUpdate = false;
      rendering = false;
      if (!reduced) frame = requestAnimationFrame(render);
      return;
    }

    const moved = applyRoamingMovement(dt);

    if (!reduced) {
      elapsed += dt;
      environment.update(dt);
      for (const a of outdoorActors) {
        const t = elapsed * a.speed + a.phase;
        const nx = Math.cos(t) * a.r;
        const nz = Math.sin(t) * a.r;
        const dx = -Math.sin(t) * a.r * a.speed;
        const dz = Math.cos(t) * a.r * a.speed;
        const walkPhase = elapsed * 4.0 + a.phase;
        a.g.position.set(nx, 0.48 + Math.abs(Math.sin(walkPhase)) * 0.05, nz);
        a.g.rotation.y = Math.atan2(dx, dz);
        animateCharacterWalk(a.g, walkPhase, true);
      }
      for (const bw of bridgeWalkers) {
        const raw = (elapsed * 0.055 + bw.phase) % 2;
        const tNorm = raw <= 1 ? raw : 2 - raw;
        const u = 0.08 + tNorm * 0.84;
        const dirSign = raw <= 1 ? 1 : -1;
        const pt = bw.curve.getPointAt(u);
        const tan = bw.curve.getTangentAt(u);
        const walkPhase = elapsed * 4.2 + bw.phase * 10;
        bw.g.position.set(pt.x, pt.y + 0.18 + Math.abs(Math.sin(walkPhase)) * 0.04, pt.z);
        bw.g.rotation.y = Math.atan2(tan.x * dirSign, tan.z * dirSign);
        animateCharacterWalk(bw.g, walkPhase, true);
      }
      animated.forEach((item) => {
        if (item.kind === "spinY") item.obj.rotation.y = elapsed * 0.45;
        if (item.kind === "bob") item.obj.position.y = item.baseY + Math.sin(elapsed * 2 + item.phase) * 0.14;
        if (item.kind === "pulse") {
          const s = 1 + Math.sin(elapsed * 2.5 + item.phase) * 0.12;
          item.obj.scale.setScalar(s);
        }
      });
      for (const p of floatParticles) {
        const t = elapsed * p.speed + p.phase;
        p.g.position.set(
          p.anchor.x + Math.sin(t) * p.radius,
          p.anchor.y + p.height + Math.sin(t * 1.5) * 0.7,
          p.anchor.z + Math.cos(t) * p.radius
        );
        p.g.rotation.y = elapsed * 0.7 + p.phase;
      }
    }

    if (flight && !reduced) {
      const t = Math.min((performance.now() - flight.start) / 680, 1);
      const s = t * t * t * (10 + t * (-15 + 6 * t));
      controls.target.lerpVectors(flight.targetFrom, flight.targetTo, s);
      const orbit = new THREE.Spherical(
        THREE.MathUtils.lerp(flight.orbitFrom.radius, flight.orbitTo.radius, s),
        THREE.MathUtils.lerp(flight.orbitFrom.phi, flight.orbitTo.phi, s),
        THREE.MathUtils.lerp(flight.orbitFrom.theta, flight.orbitTo.theta, s)
      );
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(orbit));
      camera.zoom = Math.exp(THREE.MathUtils.lerp(Math.log(flight.zoomFrom), Math.log(flight.zoomTo), s));
      camera.updateProjectionMatrix();
      if (t === 1) {
        camera.position.copy(flight.to);
        controls.target.copy(flight.targetTo);
        camera.zoom = flight.zoomTo;
        flight = null;
        controls.enableDamping = !reduced;
      }
    }

    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
    layoutLabels();
    rendering = false;

    if (!reduced || flight || moved || keys.size > 0 || touchMove.x !== 0 || touchMove.z !== 0) {
      frame = requestAnimationFrame(render);
    }
  }

  function invalidate() {
    if (frame === null && !rendering) {
      frame = requestAnimationFrame(render);
    }
  }

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const worldWidth = mapWidth * (w < 520 ? 0.92 : 1);
    camera.left = -worldWidth / 2;
    camera.right = worldWidth / 2;
    camera.top = worldWidth / (w / h) / 2;
    camera.bottom = -camera.top;
    layoutKey = "";
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
    interior.resize();
    invalidate();
  }

  new ResizeObserver(resize).observe(host);
  window.addEventListener("resize", resize);

  controls.addEventListener("change", invalidate);
  controls.addEventListener("start", () => {
    flight = null;
    controls.enableDamping = !reduced;
  });

  function fly(target, zoom, position = null) {
    const destination = position || target.clone().add(cameraOffset);
    if (reduced) {
      controls.target.copy(target);
      camera.position.copy(destination);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      controls.update();
      flight = null;
    } else {
      const orbitFrom = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      const orbitTo = new THREE.Spherical().setFromVector3(destination.clone().sub(target));
      orbitTo.theta =
        orbitFrom.theta + Math.atan2(Math.sin(orbitTo.theta - orbitFrom.theta), Math.cos(orbitTo.theta - orbitFrom.theta));
      flight = {
        start: performance.now(),
        to: destination.clone(),
        targetFrom: controls.target.clone(),
        targetTo: target.clone(),
        orbitFrom,
        orbitTo,
        zoomFrom: camera.zoom,
        zoomTo: zoom
      };
    }
    invalidate();
  }

  const interior = createInterior(renderer, host, {
    artworks,
    onExit: leaveInterior,
    onSelectStele,
    onSelectArtwork,
    onSelectCharacter,
    onSelectVisitor,
    onInvalidate: invalidate
  });

  function enterBuilding(id) {
    interior.enter(id);
    controls.enabled = false;
    flight = null;
    labelRenderer.domElement.hidden = true;
    onFocusChange?.("interior");
    onEnterMuseum?.(id);
    invalidate();
  }

  function leaveInterior() {
    interior.leave();
    controls.enabled = true;
    labelRenderer.domElement.hidden = false;
    onEnterMuseum?.(null);
    onFocusChange?.(selected || "center");
    invalidate();
  }

  function focusIsland(id) {
    if (interior.active) leaveInterior();
    const g = locations.get(id);
    if (!g) return;
    selected = id;
    islandLabels.forEach((l) => l.button.classList.toggle("selected", l.id === id));
    onFocusChange?.(id);
    onSelectIsland?.(id);

    const phone = host.clientWidth < 540;
    const target = g.position.clone();
    target.y += id === "center" ? 1.8 : 1.0;
    const zoom = ((camera.right - camera.left) * (phone ? 0.72 : 0.42)) / (g.userData.radius * 2);
    fly(target, Math.min(controls.maxZoom, Math.max(1.2, zoom)));
  }

  function focusArtwork(artworkId) {
    const info = artworkMeshes.get(artworkId);
    if (!info) return;
    focusIsland(info.islandId);
  }

  function overview() {
    if (interior.active) leaveInterior();
    selected = null;
    islandLabels.forEach((l) => l.button.classList.remove("selected"));
    onFocusChange?.(null);
    const target = new THREE.Vector3(0, 3, 0);
    const zoom = host.clientWidth < 540 ? 0.92 : 1.05;
    fly(target, zoom, target.clone().add(cameraOffset));
  }

  // 點擊與 Hover 互動
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  let down = null;

  renderer.domElement.addEventListener("pointerdown", (e) => {
    down = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener("pointermove", (e) => {
    if (interior.active) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    const interactive =
      hit &&
      (hit.object.userData.characterId ||
        hit.object.userData.logbookClass ||
        hit.object.userData.artworkId ||
        hit.object.userData.steleId ||
        hit.object.userData.building ||
        hit.object.userData.teleportTo ||
        hit.object.userData.island);
    renderer.domElement.style.cursor = interactive ? "pointer" : "grab";
  });

  renderer.domElement.addEventListener("pointerup", (e) => {
    if (interior.active || !down) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    if (!hit) return;

    const u = hit.object.userData;
    if (u.characterId) {
      onSelectCharacter?.(u.characterId);
    } else if (u.logbookClass) {
      onSelectLogbook?.(u.logbookClass);
    } else if (u.steleId) {
      onSelectStele?.(u.steleId);
    } else if (u.artworkId) {
      onSelectArtwork?.(u.artworkId);
    } else if (u.teleportTo) {
      focusIsland(u.teleportTo);
    } else if (u.building && selected === u.building) {
      enterBuilding(u.building);
    } else if (u.island) {
      focusIsland(u.island);
    }
  });

  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    if (frame) cancelAnimationFrame(frame);
    onFailure?.();
  });

  // 初始聚焦中央主島（出生點）
  resize();
  focusIsland("center");

  return {
    overview,
    focusIsland,
    focusArtwork,
    enterBuilding,
    setPlayerProfile(profile) {
      interior.setPlayerProfile(profile);
    },
    setVisitors(list) {
      interior.setVisitors(list);
    },
    setMoveInput(dx, dz) {
      if (interior.active) {
        interior.setMoveInput(dx, dz);
        return;
      }
      touchMove = { x: dx, z: dz };
      if (dx !== 0 || dz !== 0) invalidate();
    },
    setTheme(t) {
      layoutKey = "";
      const waterColor = t === "night" ? "#1e1a36" : t === "mist" ? "#d5e4f2" : "#dcecf4";
      waterMat.color.set(waterColor);
      renderer.setClearColor(waterColor);
      invalidate();
    },
    setLighting(v) {
      renderer.shadowMap.needsUpdate = true;
      const night = v === "night";
      const dusk = v === "dusk";
      ambient.intensity = night ? 1.55 : dusk ? 1.8 : 1.95;
      sun.intensity = night ? 0.75 : dusk ? 1.65 : 2.4;
      sun.color.set(night ? "#d9c6f2" : dusk ? "#ffd59e" : "#fff6eb");
      warmGlow.emissiveIntensity = night ? 2.4 : dusk ? 1.2 : 0.35;
      environment.setLighting(v);
      invalidate();
    },
    setReduced(v) {
      reduced = v;
      controls.enableDamping = !v;
      if (v && frame) {
        cancelAnimationFrame(frame);
        frame = null;
      }
      invalidate();
    }
  };
}
