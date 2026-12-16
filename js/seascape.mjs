import * as THREE from "three";

export function createSeascape(scene, locations) {
  const materials = new Map();
  const mat = (c, extra = {}) => {
    const key = c + JSON.stringify(extra);
    if (!materials.has(key)) {
      materials.set(key, new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, flatShading: true, ...extra }));
    }
    return materials.get(key);
  };
  const add = (p, geo, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.receiveShadow = true;
    p.add(o);
    return o;
  };

  const cream = mat("#fff3e2");
  const mint = mat("#b3dfce");
  const teal = mat("#8ec7c2");
  const pink = mat("#f6bdd1");
  const lavender = mat("#ccb8ee");
  const rock = mat("#c2c6d4");
  const white = mat("#fffaf4");

  const maxDist = Math.max(
    ...[...locations.values()].map((g) => Math.hypot(g.position.x, g.position.z) + g.userData.radius)
  );
  const routeScale = Math.max(1, (maxDist + 8) / 42);

  // 遠景粉彩群山與樹林
  const coast = new THREE.Group();
  coast.name = "distant-landscape";
  scene.add(coast);
  const landCenters = [
    [42, -52, 15, 1.5, 0.65],
    [-56, -8, 17, 0.65, 1.8],
    [60, 28, 14, 0.7, 1.5],
    [-25, 56, 13, 1.3, 0.7]
  ];
  for (const [x, z, r, sx, sz] of landCenters) {
    const lx = x * routeScale;
    const lz = z * routeScale;
    const land = add(coast, new THREE.CylinderGeometry(r, r * 1.08, 2.8, 10), cream, lx, -0.4, lz);
    land.scale.set(sx * routeScale, 1, sz * routeScale);
    for (let i = 0; i < 4; i++) {
      const mx = lx + Math.sin(i * 2.2) * r * 0.55 * sx;
      const mz = lz + Math.cos(i * 2.2) * r * 0.36 * sz;
      const h = 4.2 + (i % 3) * 2.1;
      add(coast, new THREE.ConeGeometry(2.8 + (i % 2), h, 6), rock, mx, 0.9 + h / 2, mz);
      add(coast, new THREE.ConeGeometry(1.2, 1.8, 6), cream, mx, 0.9 + h - 0.6, mz);
    }
    for (let i = 0; i < 12; i++) {
      const tx = lx + Math.sin(i * 2.4) * r * 0.72 * sx;
      const tz = lz + Math.cos(i * 1.7) * r * 0.65 * sz;
      add(coast, new THREE.CylinderGeometry(0.1, 0.14, 1.3, 6), mat("#c8a88d"), tx, 1.5, tz);
      const crownColor = i % 3 === 0 ? teal : i % 3 === 1 ? mint : i % 2 ? pink : lavender;
      const crown = add(coast, new THREE.IcosahedronGeometry(0.85, 1), crownColor, tx, 2.7, tz);
      crown.scale.y = 1.15;
    }
  }

  // 波光水紋
  const waveMaterial = new THREE.MeshBasicMaterial({
    color: "#fff8f0",
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const waves = [];
  for (let i = 0; i < 48; i++) {
    const x = Math.sin(i * 8.17) * 48 * routeScale;
    const z = Math.cos(i * 5.31) * 44 * routeScale;
    if ([...locations.values()].some((g) => Math.hypot(x - g.position.x, z - g.position.z) < g.userData.radius + 2.2)) {
      continue;
    }
    const w = add(scene, new THREE.RingGeometry(0.9, 1.08, 28, 1, Math.PI * 0.1, Math.PI * 1.35), waveMaterial, x, -1.215, z);
    w.rotation.x = -Math.PI / 2;
    waves.push({ w, phase: i * 0.37 });
  }

  // 航行藝術小船
  const ships = [];
  const shipRoutes = [
    [42, 42, 0],
    [42, 42, 1.55],
    [42, 42, 3.1],
    [42, 42, 4.7]
  ];
  for (const [i, route] of shipRoutes.entries()) {
    const g = new THREE.Group();
    scene.add(g);
    const hull = add(
      g,
      new THREE.CylinderGeometry(0.82, 0.5, 0.42, 7),
      mat(["#ff9bb0", "#7cc6fe", "#bfa5f5", "#7fd4b3"][i]),
      0,
      0.1
    );
    hull.scale.set(0.78, 1, 1.75);
    add(g, new THREE.BoxGeometry(0.88, 0.56, 1.02), cream, 0, 0.55, 0.05);
    add(g, new THREE.CylinderGeometry(0.04, 0.04, 2.1, 6), mat("#c5a482"), 0, 1.38, -0.3);
    const sail = add(g, new THREE.ConeGeometry(0.8, 1.6, 3), white, 0.04, 1.68, -0.28);
    sail.scale.z = 0.08;
    add(g, new THREE.BoxGeometry(0.44, 0.24, 0.05), mat("#ffd670"), 0.18, 2.42, -0.3);
    const wake = add(g, new THREE.RingGeometry(0.52, 0.68, 20, 1, Math.PI * 0.2, Math.PI * 0.6), waveMaterial, 0, -0.02, -1.4);
    wake.rotation.x = -Math.PI / 2;
    ships.push({ g, route: [route[0] * routeScale, route[1] * routeScale, route[2]], wake });
  }

  // 馬卡龍蓬鬆雲朵
  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: "#fffcf7",
    roughness: 1,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });
  const clouds = [];
  const cloudHeights = [10, 17, 24, 13, 21, 28, 15, 25, 12, 19, 27, 16];
  const cloudRadius = maxDist + 6;
  for (let i = 0; i < 12; i++) {
    const angle = (i + 0.23) * (Math.PI / 6);
    const radius = cloudRadius + (i % 3) * 3.5;
    const g = new THREE.Group();
    const base = new THREE.Vector3(Math.cos(angle) * radius, cloudHeights[i], Math.sin(angle) * radius);
    g.position.copy(base);
    g.scale.setScalar(0.85 + (i % 4) * 0.14);
    scene.add(g);
    for (const [x, y, r] of [
      [-1.1, 0, 0.85],
      [0, 0.3, 1.25],
      [1.2, 0, 0.9],
      [0.5, -0.2, 1.0]
    ]) {
      const m = add(g, new THREE.SphereGeometry(r, 10, 7), cloudMaterial, x, y, 0);
      m.scale.set(1.3, 0.65, 0.72);
    }
    clouds.push({ g, base, phase: angle });
  }

  // 中央燈塔掃光（加長光束並微向下傾斜，能掃過周邊班級島嶼與海面）
  const center = locations.get("center");
  const beacon = new THREE.Group();
  beacon.position.copy(center.position).add(new THREE.Vector3(0, 7.6, 0));
  scene.add(beacon);
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: "#ffe9a8",
    transparent: true,
    opacity: 0.13,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  for (const side of [-1, 1]) {
    const beamLen = 58;
    const cone = add(
      beacon,
      new THREE.CylinderGeometry(0, 6.2, beamLen, 24, 1, true),
      beamMaterial,
      side * (beamLen / 2) * 0.99,
      -3.8,
      0
    );
    cone.rotation.z = side * (Math.PI / 2 - 0.13);
  }
  const light = new THREE.PointLight("#ffe9ae", 2.4, 24, 1.4);
  beacon.add(light);
  add(beacon, new THREE.SphereGeometry(0.85, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffe7a2", transparent: true, opacity: 0.45 }));

  // =========================================================================
  // 海洋生態：跳躍海豚、短暫滑翔飛魚群、浮起噴水鯨魚
  // =========================================================================
  const seaY = -1.25;

  // 1. 跳躍海豚（2 隻在不同海域輪流躍出水面）
  const dolphinMat = mat("#64b5f6", { roughness: 0.4 });
  const dolphins = [];
  const dolphinSpots = [
    { cx: -19, cz: 14, yaw: 0.6, period: 11, offset: 1.5 },
    { cx: 22, cz: -26, yaw: -0.9, period: 13, offset: 6.5 }
  ];
  for (const spot of dolphinSpots) {
    const dg = new THREE.Group();
    scene.add(dg);
    const body = add(dg, new THREE.CapsuleGeometry(0.24, 0.95, 6, 10), dolphinMat, 0, 0, 0);
    body.rotation.x = Math.PI / 2;
    const snout = add(dg, new THREE.ConeGeometry(0.14, 0.36, 8), dolphinMat, 0, -0.04, 0.72);
    snout.rotation.x = Math.PI / 2;
    const dorsal = add(dg, new THREE.ConeGeometry(0.12, 0.32, 4), dolphinMat, 0, 0.28, -0.05);
    dorsal.rotation.x = -0.35;
    const tail = add(dg, new THREE.BoxGeometry(0.55, 0.06, 0.22), dolphinMat, 0, 0, -0.72);
    tail.rotation.y = 0.2;
    const splash = add(scene, new THREE.RingGeometry(0.45, 0.72, 18), waveMaterial, spot.cx, seaY + 0.03, spot.cz);
    splash.rotation.x = -Math.PI / 2;
    dolphins.push({ g: dg, splash, ...spot });
  }

  // 2. 一群飛魚（6 隻小飛魚短暫飛出水面滑翔）
  const fishMat = mat("#a5e6f7", { roughness: 0.3, metalness: 0.2 });
  const wingMat = mat("#e3f7ff", { transparent: true, opacity: 0.8 });
  const flyingSchool = {
    g: new THREE.Group(),
    fishes: [],
    cx: 16,
    cz: 20,
    yaw: -0.7,
    period: 15,
    offset: 4.0
  };
  scene.add(flyingSchool.g);
  for (let i = 0; i < 6; i++) {
    const fg = new THREE.Group();
    const fBody = add(fg, new THREE.ConeGeometry(0.08, 0.42, 6), fishMat, 0, 0, 0);
    fBody.rotation.x = -Math.PI / 2;
    for (const sx of [-1, 1]) {
      const wing = add(fg, new THREE.BoxGeometry(0.28, 0.02, 0.12), wingMat, sx * 0.16, 0.02, 0.02);
      wing.rotation.z = sx * 0.2;
    }
    fg.position.set((i % 3 - 1) * 0.85, (i % 2) * 0.25, -Math.floor(i / 3) * 0.9);
    flyingSchool.g.add(fg);
    flyingSchool.fishes.push({ fg, phase: i * 0.7 });
  }

  // 3. 鯨魚偶爾浮起來噴水
  const whaleMat = mat("#5c8ec4", { roughness: 0.5 });
  const bellyMat = mat("#d6e9f8", { roughness: 0.6 });
  const whale = {
    g: new THREE.Group(),
    drops: [],
    splash: null,
    cx: -14,
    cz: -24,
    period: 18,
    offset: 2.0
  };
  scene.add(whale.g);
  const wBody = add(whale.g, new THREE.CapsuleGeometry(0.95, 2.6, 8, 12), whaleMat, 0, 0, 0);
  wBody.rotation.x = Math.PI / 2;
  wBody.scale.set(1.0, 0.82, 1.0);
  const wBelly = add(whale.g, new THREE.CapsuleGeometry(0.82, 2.2, 8, 12), bellyMat, 0, -0.22, 0);
  wBelly.rotation.x = Math.PI / 2;
  const wTail = add(whale.g, new THREE.BoxGeometry(1.75, 0.14, 0.65), whaleMat, 0, 0.15, -2.05);
  wTail.rotation.x = 0.15;
  for (const sx of [-1, 1]) {
    const fin = add(whale.g, new THREE.BoxGeometry(0.95, 0.12, 0.45), whaleMat, sx * 1.05, -0.25, 0.4);
    fin.rotation.y = sx * -0.45;
  }
  whale.splash = add(scene, new THREE.RingGeometry(1.2, 1.85, 24), waveMaterial, whale.cx, seaY + 0.03, whale.cz);
  whale.splash.rotation.x = -Math.PI / 2;

  // 鯨魚噴水粒子
  const spoutMat = new THREE.MeshBasicMaterial({ color: "#effaff", transparent: true, opacity: 0.85 });
  for (let i = 0; i < 14; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 3) * 0.03, 6, 6), spoutMat);
    scene.add(d);
    whale.drops.push({ m: d, angle: (i / 14) * Math.PI * 2, speed: 0.8 + (i % 4) * 0.25, phase: (i % 5) * 0.18 });
  }

  let time = 0;
  function update(dt) {
    time += dt;
    waves.forEach(({ w, phase }) => {
      const scale = 0.85 + (Math.sin(time * 0.75 + phase) + 1) * 0.22;
      w.scale.set(scale, scale, 1);
      w.rotation.z = Math.sin(time * 0.14 + phase) * 0.28;
    });
    for (const s of ships) {
      const [rx, rz, phase] = s.route;
      const a = time * 0.025 + phase;
      s.g.position.set(Math.cos(a) * rx, -1.2 + Math.sin(time * 1.5 + phase) * 0.04, Math.sin(a) * rz);
      s.g.rotation.y = Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz);
      s.wake.position.y = -1.215 - s.g.position.y;
      s.wake.scale.setScalar(0.9 + Math.sin(time * 2 + phase) * 0.08);
    }
    for (const c of clouds) {
      c.g.position.x = c.base.x + Math.sin(time * 0.025 + c.phase) * 1.6;
      c.g.position.z = c.base.z + Math.cos(time * 0.018 + c.phase) * 1.3;
      c.g.position.y = c.base.y + Math.sin(time * 0.012 + c.phase) * 0.25;
    }
    beacon.rotation.y = time * 0.28;

    // 海豚跳出水面動畫（每 period 秒躍出 2.4 秒）
    for (const d of dolphins) {
      const cyc = (time + d.offset) % d.period;
      const jumpDur = 2.4;
      if (cyc < jumpDur) {
        const p = cyc / jumpDur; // 0 -> 1
        const forwardDist = (p - 0.5) * 6.5;
        const arcY = Math.sin(p * Math.PI) * 2.4 - 0.55;
        d.g.visible = arcY > seaY - 0.6;
        d.g.position.set(
          d.cx + Math.sin(d.yaw) * forwardDist,
          seaY + arcY,
          d.cz + Math.cos(d.yaw) * forwardDist
        );
        d.g.rotation.y = d.yaw;
        d.g.rotation.x = -Math.cos(p * Math.PI) * 0.85;
        d.splash.visible = p < 0.25 || p > 0.75;
        d.splash.position.set(d.g.position.x, seaY + 0.03, d.g.position.z);
        d.splash.scale.setScalar(0.8 + ((p * 4) % 1) * 1.1);
      } else {
        d.g.visible = false;
        d.splash.visible = false;
      }
    }

    // 飛魚群短暫飛出滑翔動畫
    {
      const cyc = (time + flyingSchool.offset) % flyingSchool.period;
      const flyDur = 3.0;
      if (cyc < flyDur) {
        const p = cyc / flyDur;
        const dist = (p - 0.5) * 10.5;
        const height = Math.sin(p * Math.PI) * 1.6 - 0.2;
        flyingSchool.g.visible = height > -0.15;
        flyingSchool.g.position.set(
          flyingSchool.cx + Math.sin(flyingSchool.yaw) * dist,
          seaY + height,
          flyingSchool.cz + Math.cos(flyingSchool.yaw) * dist
        );
        flyingSchool.g.rotation.y = flyingSchool.yaw;
        flyingSchool.g.rotation.x = -Math.cos(p * Math.PI) * 0.35;
        for (const f of flyingSchool.fishes) {
          f.fg.position.y = Math.sin(time * 16 + f.phase) * 0.08;
        }
      } else {
        flyingSchool.g.visible = false;
      }
    }

    // 鯨魚浮出水面並噴水
    {
      const cyc = (time + whale.offset) % whale.period;
      const surfaceDur = 7.5;
      if (cyc < surfaceDur) {
        const p = cyc / surfaceDur;
        const lift = Math.sin(p * Math.PI);
        whale.g.visible = true;
        whale.g.position.set(whale.cx, seaY - 0.85 + lift * 1.15, whale.cz);
        whale.g.rotation.y = 0.5;
        whale.splash.visible = lift > 0.25;
        whale.splash.scale.setScalar(0.9 + Math.sin(time * 3) * 0.15);

        const spouting = p > 0.2 && p < 0.8;
        for (const drop of whale.drops) {
          drop.m.visible = spouting;
          if (spouting) {
            const sp = (time * 1.35 + drop.phase) % 1;
            const spread = sp * 1.35 * drop.speed;
            const py = whale.g.position.y + 0.65 + sp * 3.1 - sp * sp * 2.2;
            drop.m.position.set(
              whale.cx + 0.5 + Math.cos(drop.angle) * spread,
              py,
              whale.cz + 0.9 + Math.sin(drop.angle) * spread
            );
          }
        }
      } else {
        whale.g.visible = false;
        whale.splash.visible = false;
        whale.drops.forEach((d) => (d.m.visible = false));
      }
    }
  }
  update(0);

  return {
    update,
    setLighting(v) {
      beamMaterial.opacity = v === "night" ? 0.26 : v === "dusk" ? 0.18 : 0.12;
      light.intensity = v === "night" ? 4.5 : 2.4;
    }
  };
}
