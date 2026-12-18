import * as THREE from "three";
import { CSS2DRenderer, CSS2DObject } from "../vendor/CSS2DRenderer.js";
import {
  CLASSES_META,
  STELES_DATA,
  toDirectImageUrl,
  createPlaceholderCover
} from "../data.js?v=28";
import { CHARACTERS_DATA, buildCharacterMesh, animateCharacterWalk } from "./characters.mjs?v=9";

export function createInterior(
  renderer,
  host,
  { artworks, onExit, onSelectStele, onSelectArtwork, onSelectCharacter, onInvalidate }
) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f3ecf8");

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 80);
  const playerPos = new THREE.Vector3(0, 2.15, 4.8);
  let yaw = 0;
  let pitch = -0.04;
  let fov = 58;
  const keys = new Set();
  let touchMove = { x: 0, z: 0 };

  function syncCameraPose() {
    camera.position.copy(playerPos);
    const euler = new THREE.Euler(pitch, yaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);
  }

  window.addEventListener("keydown", (e) => {
    if (!active) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      keys.add(e.code);
      onInvalidate?.();
    }
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  renderer.domElement.addEventListener(
    "wheel",
    (e) => {
      if (!active) return;
      e.preventDefault();
      fov = THREE.MathUtils.clamp(fov + e.deltaY * 0.03, 32, 74);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      onInvalidate?.();
    },
    { passive: false }
  );

  // 基礎環境光與上方美術館打燈
  scene.add(new THREE.HemisphereLight("#fff8ee", "#c7b8d8", 1.85));
  const topLight = new THREE.DirectionalLight("#fff5e4", 1.6);
  topLight.position.set(5, 14, 7);
  topLight.castShadow = true;
  scene.add(topLight);

  const matCache = new Map();
  const mat = (c, extra = {}) => {
    const k = c + JSON.stringify(extra);
    if (!matCache.has(k)) {
      matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, ...extra }));
    }
    return matCache.get(k);
  };
  const add = (parent, geo, c, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, typeof c === "string" ? mat(c) : c);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (p, w, h, d, c, x = 0, y = 0, z = 0) => add(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
  const cyl = (p, r1, r2, h, c, x = 0, y = 0, z = 0) =>
    add(p, new THREE.CylinderGeometry(r1, r2, h, 16), c, x, y, z);

  // 室內標籤層
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.style.cssText =
    "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2;";
  labelRenderer.domElement.hidden = true;
  host.appendChild(labelRenderer.domElement);

  // 返回戶外按鈕 & 室內提示
  const exitBtn = document.createElement("button");
  exitBtn.id = "exit-interior";
  exitBtn.className = "interior-exit";
  exitBtn.textContent = "← 返回戶外群島";
  exitBtn.hidden = true;
  exitBtn.addEventListener("click", onExit);
  host.appendChild(exitBtn);

  const noteEl = document.createElement("p");
  noteEl.className = "interior-note";
  noteEl.hidden = true;
  host.appendChild(noteEl);

  // 載入作品圖片紋理（支援 Google Drive 轉換與佔位圖防呆）
  const texCache = new Map();
  function getArtworkTexture(art) {
    if (texCache.has(art.id)) return texCache.get(art.id);
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff7eb";
    ctx.fillRect(0, 0, 400, 400);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(art.id, tex);

    const drawFromSrc = (src, allowFallback) => {
      const img = new Image();
      if (allowFallback && src.startsWith("http")) img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.clearRect(0, 0, 400, 400);
        ctx.drawImage(img, 0, 0, 400, 400);
        tex.needsUpdate = true;
        onInvalidate?.();
      };
      img.onerror = () => {
        if (allowFallback) drawFromSrc(createPlaceholderCover(art), false);
      };
      img.src = src;
    };

    const direct = toDirectImageUrl(art.coverImageUrl);
    drawFromSrc(direct || createPlaceholderCover(art), Boolean(direct));
    return tex;
  }

  // 製作畫框底下名牌紋理（顯示座號與歌名）
  function getNameplateTexture(art, bgColor) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bgColor || "#ffad7a";
    ctx.fillRect(0, 0, 512, 96);

    const label = `${art.seatNumber} ${art.songTitle || "心音創作曲"}`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let fontSize = 36;
    ctx.font = `bold ${fontSize}px 'Microsoft JhengHei', sans-serif`;
    while (ctx.measureText(label).width > 470 && fontSize > 20) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px 'Microsoft JhengHei', sans-serif`;
    }
    ctx.fillText(label, 256, 50);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 製作中央館四面牆策展主題看板紋理
  function getSteleTexture(stele) {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fffcf6";
    ctx.fillRect(0, 0, 640, 420);

    ctx.fillStyle = stele.color;
    ctx.fillRect(0, 0, 640, 86);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px 'Microsoft JhengHei', sans-serif";
    ctx.fillText(`${stele.order} · ${stele.badge}`, 32, 54);

    ctx.fillStyle = "#392d4b";
    ctx.font = "bold 36px 'Microsoft JhengHei', sans-serif";
    ctx.fillText(stele.title, 32, 155);

    ctx.fillStyle = "#6c5e7b";
    ctx.font = "24px 'Microsoft JhengHei', sans-serif";
    const text = stele.summary || "";
    const line1 = text.slice(0, 22);
    const line2 = text.slice(22, 44);
    ctx.fillText(line1, 32, 225);
    if (line2) ctx.fillText(line2, 32, 265);

    ctx.fillStyle = stele.color;
    ctx.beginPath();
    ctx.roundRect(32, 325, 220, 52, 26);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px 'Microsoft JhengHei', sans-serif";
    ctx.fillText("點擊展開詳細內容 ↗", 48, 359);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 軌道射燈組件（上方打燈）
  function addGallerySpotlight(parent, x, y, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    parent.add(g);

    cyl(g, 0.1, 0.18, 0.36, "#3a3548", 0, 0, 0).rotation.x = 0.55;
    const bulbMat = new THREE.MeshStandardMaterial({
      color: "#fff4d2",
      emissive: "#ffe08a",
      emissiveIntensity: 1.4
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), bulbMat);
    bulb.position.set(0, -0.06, 0.08);
    g.add(bulb);

    const light = new THREE.PointLight("#ffe8b3", 2.2, 7.5, 1.6);
    light.position.set(0, -0.25, 0.45);
    g.add(light);
  }

  // 共用出口木門
  function createExitDoor(parent, x, z) {
    const door = new THREE.Group();
    door.position.set(x, 0, z);
    parent.add(door);
    box(door, 2.2, 3.4, 0.28, "#b99d8a", 0, 1.7, 0);
    box(door, 1.8, 3.0, 0.31, "#8ec7c2", 0, 1.55, 0);
    cyl(door, 0.08, 0.08, 0.25, "#ffd166", 0.65, 1.4, 0.18).rotation.x = Math.PI / 2;
    door.traverse((m) => {
      if (m.isMesh) m.userData.exitRoom = true;
    });

    const btn = document.createElement("button");
    btn.className = "interior-door";
    btn.textContent = "🚪 出口 · 回到群島";
    btn.addEventListener("click", onExit);
    const obj = new CSS2DObject(btn);
    obj.position.set(0, 3.6, 0);
    door.add(obj);
    door.userData.doorBtn = btn;
    return door;
  }

  // =========================================================================
  // 1. 中央主島室內博物館（四個牆面各展四個策展主題 + 上方打燈）
  // =========================================================================
  const rooms = new Map();

  function buildCenterMuseum() {
    const g = new THREE.Group();
    g.visible = false;
    scene.add(g);

    const W = 18;
    const D = 16;
    box(g, W, 0.3, D, "#f7e7d0", 0, -0.15, 0);
    for (let x = -8; x <= 8; x += 1.6) {
      box(g, 0.03, 0.01, D - 0.4, "#dfc6a6", x, 0.005, 0);
    }

    const walls = [
      box(g, W, 4.8, 0.2, "#fff8f0", 0, 2.4, -D / 2),
      box(g, 0.2, 4.8, D, "#fcf2e8", -W / 2, 2.4, 0),
      box(g, 0.2, 4.8, D, "#fcf2e8", W / 2, 2.4, 0),
      box(g, W, 4.8, 0.2, "#fff8f0", 0, 2.4, D / 2)
    ];
    // 室內天花板與採光天窗
    box(g, W, 0.2, D, "#fffaf5", 0, 4.9, 0);
    box(g, 7.5, 0.08, 5.5, new THREE.MeshBasicMaterial({ color: "#fffef8" }), 0, 4.78, 0);

    // 踢腳線與中央展廳長椅
    box(g, W - 0.2, 0.2, 0.14, "#7c5295", 0, 0.1, -D / 2 + 0.12);
    box(g, 0.14, 0.2, D - 0.2, "#7c5295", -W / 2 + 0.12, 0.1, 0);
    box(g, 0.14, 0.2, D - 0.2, "#7c5295", W / 2 - 0.12, 0.1, 0);
    box(g, W - 0.2, 0.2, 0.14, "#7c5295", 0, 0.1, D / 2 - 0.12);

    // 中央圓形地毯與雕塑長椅
    cyl(g, 3.2, 3.2, 0.05, "#f6bdd1", 0, 0.025, 0);
    box(g, 3.4, 0.22, 1.1, "#ffad7a", 0, 0.65, 0);
    for (const sx of [-1.3, 1.3]) box(g, 0.24, 0.55, 0.85, "#6c5d7a", sx, 0.28, 0);

    const pickables = [];
    // 四面牆分別展示四個策展主題 + 上方打燈
    const wallSpots = [
      { stele: STELES_DATA[0], x: 0, y: 2.5, z: -D / 2 + 0.2, ry: 0 },
      { stele: STELES_DATA[1], x: -W / 2 + 0.2, y: 2.5, z: 0, ry: Math.PI / 2 },
      { stele: STELES_DATA[2], x: W / 2 - 0.2, y: 2.5, z: 0, ry: -Math.PI / 2 },
      { stele: STELES_DATA[3], x: -2.4, y: 2.5, z: D / 2 - 0.2, ry: Math.PI }
    ];

    wallSpots.forEach(({ stele, x, y, z, ry }) => {
      const frame = new THREE.Group();
      frame.position.set(x, y, z);
      frame.rotation.y = ry;
      g.add(frame);

      box(frame, 5.2, 3.2, 0.14, "#e2b86b", 0, 0, 0);
      box(frame, 4.85, 2.85, 0.15, "#ffffff", 0, 0, 0.02);
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 2.65),
        new THREE.MeshStandardMaterial({ map: getSteleTexture(stele), roughness: 0.45 })
      );
      board.position.set(0, 0, 0.11);
      frame.add(board);

      // 上方打燈
      addGallerySpotlight(frame, -1.4, 1.95, 0.45, 0);
      addGallerySpotlight(frame, 1.4, 1.95, 0.45, 0);

      frame.traverse((m) => {
        if (m.isMesh) {
          m.userData.steleId = stele.id;
          pickables.push(m);
        }
      });
    });

    const door = createExitDoor(g, 5.4, D / 2 - 0.18);
    door.traverse((m) => {
      if (m.isMesh) pickables.push(m);
    });

    rooms.set("center", { group: g, walls, pickables, doorBtn: door.userData.doorBtn, width: W, depth: D, title: "心音畫境・中央美術館（四大策展主題）" });
  }

  // =========================================================================
  // 2. 各班級室內美術館（601～607，牆上相框式排列最多 26 件作品 + 上方打燈）
  // =========================================================================
  function ensureClassMuseum(classId) {
    if (rooms.has(classId)) return rooms.get(classId);
    const cls = CLASSES_META.find((c) => c.id === classId);
    if (!cls) return null;

    const g = new THREE.Group();
    g.visible = false;
    scene.add(g);

    const W = 22;
    const D = 16;
    box(g, W, 0.3, D, "#f8efe2", 0, -0.15, 0);
    for (let x = -10; x <= 10; x += 1.6) {
      box(g, 0.03, 0.01, D - 0.4, "#e3d3bc", x, 0.005, 0);
    }

    const walls = [
      box(g, W, 4.8, 0.2, "#fffaf5", 0, 2.4, -D / 2),
      box(g, 0.2, 4.8, D, "#fdf4ec", -W / 2, 2.4, 0),
      box(g, 0.2, 4.8, D, "#fdf4ec", W / 2, 2.4, 0),
      box(g, W, 4.8, 0.2, "#fffaf5", 0, 2.4, D / 2)
    ];
    // 室內天花板與採光天窗
    box(g, W, 0.2, D, "#fffaf5", 0, 4.9, 0);
    box(g, 9.0, 0.08, 5.5, new THREE.MeshBasicMaterial({ color: "#fffef8" }), 0, 4.78, 0);

    // 班級主題色踢腳線與中央長椅
    box(g, W - 0.2, 0.24, 0.14, cls.themeColor, 0, 0.12, -D / 2 + 0.12);
    box(g, 0.14, 0.24, D - 0.2, cls.themeColor, -W / 2 + 0.12, 0.12, 0);
    box(g, 0.14, 0.24, D - 0.2, cls.themeColor, W / 2 - 0.12, 0.12, 0);
    box(g, W - 0.2, 0.24, 0.14, cls.themeColor, 0, 0.12, D / 2 - 0.12);

    box(g, 3.8, 0.22, 1.1, cls.themeColor, 0, 0.65, 0);
    for (const sx of [-1.4, 1.4]) box(g, 0.24, 0.55, 0.85, "#5c4d66", sx, 0.28, 0);

    // 26 個牆面相框掛位（北牆 9 + 西牆 6 + 東牆 6 + 南牆 5 = 26）
    const frameSpots = [];
    for (let i = 0; i < 9; i++) {
      frameSpots.push({ x: -8.8 + i * 2.2, y: 2.45, z: -D / 2 + 0.18, ry: 0 });
    }
    for (let i = 0; i < 6; i++) {
      frameSpots.push({ x: -W / 2 + 0.18, y: 2.45, z: -5.5 + i * 2.2, ry: Math.PI / 2 });
    }
    for (let i = 0; i < 6; i++) {
      frameSpots.push({ x: W / 2 - 0.18, y: 2.45, z: -5.5 + i * 2.2, ry: -Math.PI / 2 });
    }
    for (let i = 0; i < 5; i++) {
      frameSpots.push({ x: -8.2 + i * 2.2, y: 2.45, z: D / 2 - 0.18, ry: Math.PI });
    }

    const classArtworks = artworks.filter((a) => a.className === classId);
    const pickables = [];

    frameSpots.forEach((pos, idx) => {
      const art = classArtworks[idx] || null;
      const frame = new THREE.Group();
      frame.position.set(pos.x, pos.y, pos.z);
      frame.rotation.y = pos.ry;
      g.add(frame);

      const borderMat = art ? "#d9ae5f" : "#dfd8cc";
      box(frame, 1.75, 1.75, 0.1, borderMat, 0, 0, 0);
      box(frame, 1.54, 1.54, 0.11, "#fffdf9", 0, 0, 0.02);

      if (art) {
        const artMat = new THREE.MeshStandardMaterial({
          map: getArtworkTexture(art),
          roughness: 0.45
        });
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.38), artMat);
        pic.position.set(0, 0, 0.085);
        frame.add(pic);
        // 作品名牌（顯示孩子們的歌名）
        box(frame, 1.38, 0.24, 0.04, cls.themeColor, 0, -1.07, 0.04);
        const plateMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.34, 0.22),
          new THREE.MeshBasicMaterial({ map: getNameplateTexture(art, cls.themeColor) })
        );
        plateMesh.position.set(0, -1.07, 0.065);
        frame.add(plateMesh);

        // 每兩幅共用或單幅打燈
        if (idx % 2 === 0) {
          addGallerySpotlight(frame, 0, 1.65, 0.42, 0);
        }

        frame.traverse((m) => {
          if (m.isMesh) {
            m.userData.artworkId = art.id;
            pickables.push(m);
          }
        });
      } else {
        // 待展相框
        box(frame, 1.34, 1.34, 0.02, "#f3eee6", 0, 0, 0.08);
      }
    });

    const door = createExitDoor(g, 7.6, D / 2 - 0.18);
    door.traverse((m) => {
      if (m.isMesh) pickables.push(m);
    });

    const entry = { group: g, walls, pickables, doorBtn: door.userData.doorBtn, width: W, depth: D, title: `${cls.name}・室內美術館` };
    rooms.set(classId, entry);
    return entry;
  }

  // =========================================================================
  // 3. 室內走動角色（島主啾比 + 6 位情緒精靈）
  // =========================================================================
  const indoorActors = [];
  const actorGroup = new THREE.Group();
  scene.add(actorGroup);
  const actorPickables = [];

  // 室內順時針外圈觀賞路徑點（沿四面牆畫作排列，完全繞過中央長椅且不交叉碰撞）
  const GALLERY_SPOTS = [
    { x: -5.2, z: -4.8, lookAt: [-5.2, -8] },
    { x: 0, z: -4.8, lookAt: [0, -8] },
    { x: 5.2, z: -4.8, lookAt: [5.2, -8] },
    { x: 6.4, z: -2.2, lookAt: [10, -2.2] },
    { x: 6.4, z: 2.2, lookAt: [10, 2.2] },
    { x: 3.4, z: 4.5, lookAt: [3.4, 8] },
    { x: -1.6, z: 4.5, lookAt: [-1.6, 8] },
    { x: -6.4, z: 2.2, lookAt: [-10, 2.2] },
    { x: -6.4, z: -2.2, lookAt: [-10, -2.2] }
  ];

  CHARACTERS_DATA.forEach((char, idx) => {
    const meshGroup = buildCharacterMesh(char.id);
    meshGroup.scale.setScalar(1.05);
    actorGroup.add(meshGroup);

    const btn = document.createElement("button");
    btn.className = "person-label" + (char.id === "jubi" ? " island-host" : "");
    btn.innerHTML = `<span>${char.emoji} ${char.name}</span>`;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectCharacter?.(char.id);
    });
    const labelObj = new CSS2DObject(btn);
    labelObj.position.set(0, 1.95, 0);
    meshGroup.add(labelObj);

    const startIdx = (idx * 3) % GALLERY_SPOTS.length;
    const startSpot = GALLERY_SPOTS[startIdx];
    meshGroup.position.set(startSpot.x, 0, startSpot.z);

    const actorObj = {
      id: char.id,
      g: meshGroup,
      button: btn,
      visibleInRoom: false,
      spotIdx: startIdx,
      pauseTimer: 2 + (idx % 3) * 1.5,
      walkPhase: idx * 1.2,
      speed: 1.0
    };
    meshGroup.traverse((m) => {
      if (m.isMesh) {
        m.userData.characterId = char.id;
        m.userData.actor = actorObj;
        actorPickables.push(m);
      }
    });
    indoorActors.push(actorObj);
  });

  buildCenterMuseum();

  let active = false;
  let currentRoomId = null;
  let elapsed = 0;

  // 點擊拾取與第一人稱視角拖曳環顧
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  let down = null;
  let lastDrag = null;

  renderer.domElement.addEventListener("pointerdown", (e) => {
    if (!active) return;
    down = { x: e.clientX, y: e.clientY };
    lastDrag = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener("pointermove", (e) => {
    if (!active) return;
    if (lastDrag && (e.buttons & 1 || e.pointerType === "touch")) {
      const dx = e.clientX - lastDrag.x;
      const dy = e.clientY - lastDrag.y;
      lastDrag = { x: e.clientX, y: e.clientY };
      yaw += dx * 0.0045;
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.0035, -0.55, 0.55);
      syncCameraPose();
      onInvalidate?.();
      return;
    }
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const room = rooms.get(currentRoomId);
    const visibleActors = actorPickables.filter((m) => m.userData.actor?.visibleInRoom);
    const list = [...visibleActors, ...(room?.pickables || [])];
    const hit = raycaster.intersectObjects(list, false)[0];
    renderer.domElement.style.cursor = hit ? "pointer" : "grab";
  });

  window.addEventListener("pointerup", () => {
    lastDrag = null;
  });

  renderer.domElement.addEventListener("pointerup", (e) => {
    lastDrag = null;
    if (!active || !down) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const room = rooms.get(currentRoomId);
    const visibleActors = actorPickables.filter((m) => m.userData.actor?.visibleInRoom);
    const list = [...visibleActors, ...(room?.pickables || [])];
    const hit = raycaster.intersectObjects(list, false)[0];
    if (!hit) return;

    const u = hit.object.userData;
    if (u.characterId) {
      onSelectCharacter?.(u.characterId);
    } else if (u.steleId) {
      onSelectStele?.(u.steleId);
    } else if (u.artworkId) {
      onSelectArtwork?.(u.artworkId);
    } else if (u.exitRoom) {
      onExit?.();
    }
  });

  function enter(id) {
    if (id !== "center") ensureClassMuseum(id);
    for (const [key, r] of rooms) {
      r.group.visible = key === id;
      if (r.doorBtn) r.doorBtn.style.visibility = key === id ? "visible" : "hidden";
    }
    const room = rooms.get(id);
    if (!room) return;
    currentRoomId = id;
    active = true;
    playerPos.set(0, 2.15, 4.8);
    yaw = 0;
    pitch = -0.04;
    fov = 58;
    camera.fov = fov;
    syncCameraPose();

    // 每個展廳只安排島主啾比 + 2 位精靈安靜觀賞作品，避免室內擁擠頭暈
    const roomIdx = id === "center" ? 0 : Math.max(0, Number(id) - 601);
    const activeIds = new Set([
      "jubi",
      CHARACTERS_DATA[1 + (roomIdx % 6)].id,
      CHARACTERS_DATA[1 + ((roomIdx + 3) % 6)].id
    ]);
    indoorActors.forEach((a) => {
      a.visibleInRoom = activeIds.has(a.id);
      a.g.visible = a.visibleInRoom;
      a.button.style.visibility = a.visibleInRoom ? "visible" : "hidden";
    });

    exitBtn.hidden = false;
    noteEl.hidden = false;
    noteEl.textContent = `${room.title}｜拖曳環顧四周・WASD／方向鍵室內漫步・點牆上畫作或出口離開`;
    labelRenderer.domElement.hidden = false;
    resize();
    onInvalidate?.();
  }

  function leave() {
    active = false;
    currentRoomId = null;
    keys.clear();
    touchMove = { x: 0, z: 0 };
    lastDrag = null;
    exitBtn.hidden = true;
    noteEl.hidden = true;
    labelRenderer.domElement.hidden = true;
  }

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    labelRenderer.setSize(w, h);
  }

  function render(dt, reduced) {
    if (!active) return;
    if (!reduced) {
      elapsed += dt;
      for (const a of indoorActors) {
        if (!a.visibleInRoom) continue;
        const target = GALLERY_SPOTS[a.spotIdx];
        if (a.pauseTimer > 0) {
          a.pauseTimer -= dt;
          // 停下欣賞畫作或聊天，面向畫作
          const targetYaw = Math.atan2(target.lookAt[0] - a.g.position.x, target.lookAt[1] - a.g.position.z);
          let diff = targetYaw - a.g.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          a.g.rotation.y += diff * Math.min(1, dt * 4);
          a.g.position.y = 0;
          animateCharacterWalk(a.g, 0, false);
          if (a.pauseTimer <= 0) {
            // 只有在下一個位置沒有其他精靈佔用時才出發
            const nextIdx = (a.spotIdx + 1) % GALLERY_SPOTS.length;
            const nextSpot = GALLERY_SPOTS[nextIdx];
            const blocked = indoorActors.some(
              (o) =>
                o.visibleInRoom &&
                o !== a &&
                (o.spotIdx === nextIdx || Math.hypot(o.g.position.x - nextSpot.x, o.g.position.z - nextSpot.z) < 1.8)
            );
            if (!blocked) {
              a.spotIdx = nextIdx;
            } else {
              a.pauseTimer = 1.2;
            }
          }
          continue;
        }

        const dx = target.x - a.g.position.x;
        const dz = target.z - a.g.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.22) {
          a.g.position.x = target.x;
          a.g.position.z = target.z;
          a.pauseTimer = 3.5 + Math.random() * 2.5;
          animateCharacterWalk(a.g, 0, false);
          continue;
        }

        const dirX = dx / dist;
        const dirZ = dz / dist;

        // 檢查前方是否有其他精靈，若有則禮貌停步讓行，並維持最小安全距離避免身體重疊
        let shouldYield = false;
        for (const o of indoorActors) {
          if (!o.visibleInRoom || o === a) continue;
          const ox = o.g.position.x - a.g.position.x;
          const oz = o.g.position.z - a.g.position.z;
          const d = Math.hypot(ox, oz);
          if (d < 1.75 && ox * dirX + oz * dirZ > 0) {
            shouldYield = true;
          }
          if (d > 0.001 && d < 1.4) {
            const push = (1.4 - d) * 0.5;
            a.g.position.x -= (ox / d) * push;
            a.g.position.z -= (oz / d) * push;
          }
        }

        if (shouldYield) {
          a.g.position.y = 0;
          animateCharacterWalk(a.g, 0, false);
          continue;
        }

        const vx = dirX * a.speed;
        const vz = dirZ * a.speed;

        a.g.position.x += vx * dt;
        a.g.position.z += vz * dt;
        a.walkPhase += dt * 4.8;
        a.g.position.y = Math.abs(Math.sin(a.walkPhase)) * 0.045;
        a.g.rotation.y = Math.atan2(vx, vz);
        animateCharacterWalk(a.g, a.walkPhase, true);
      }
    }

    // 第一人稱室內漫步（WASD / 方向鍵 / 觸控方向鍵，自動貼牆與繞過長椅）
    const room = rooms.get(currentRoomId);
    if (room) {
      let mx = touchMove.x;
      let mz = touchMove.z;
      if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;

      if (mx !== 0 || mz !== 0) {
        const len = Math.hypot(mx, mz);
        const nx = mx / len;
        const nz = mz / len;
        const step = 4.6 * Math.max(dt, 0.016);
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);

        const nextX = THREE.MathUtils.clamp(
          playerPos.x + (rightX * nx + fwdX * -nz) * step,
          -room.width / 2 + 1.25,
          room.width / 2 - 1.25
        );
        const nextZ = THREE.MathUtils.clamp(
          playerPos.z + (rightZ * nx + fwdZ * -nz) * step,
          -room.depth / 2 + 1.25,
          room.depth / 2 - 1.25
        );

        // 避開中央長椅
        const bx = 2.25;
        const bz = 0.95;
        if (Math.abs(nextX) < bx && Math.abs(nextZ) < bz) {
          if (Math.abs(playerPos.x) >= bx) playerPos.z = nextZ;
          else if (Math.abs(playerPos.z) >= bz) playerPos.x = nextX;
        } else {
          playerPos.x = nextX;
          playerPos.z = nextZ;
        }
        syncCameraPose();
      }
    }

    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  return {
    get active() {
      return active;
    },
    get roomId() {
      return currentRoomId;
    },
    setMoveInput(dx, dz) {
      touchMove = { x: dx, z: dz };
      if (dx !== 0 || dz !== 0) onInvalidate?.();
    },
    enter,
    leave,
    resize,
    render
  };
}
