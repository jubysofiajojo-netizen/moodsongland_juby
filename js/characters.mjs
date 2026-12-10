import * as THREE from "three";

export const CHARACTERS_DATA = [
  {
    id: "jubi",
    name: "島主啾比",
    emoji: "🎨",
    role: "策展島主",
    color: "#ffd166",
    accent: "#7c5295",
    lines: [
      "歡迎來到心音畫境島！每一座島嶼裡面都有一座室內美術館喔，快點建築物進去看看牆上的作品吧！",
      "哪首歌最代表你今天的心情呢？走進各班美術館，聽聽大家用色彩和旋律寫下的故事吧！"
    ],
    recommendedId: "601-01"
  },
  {
    id: "heart",
    name: "心心",
    emoji: "❤️",
    role: "溫暖・愛與感謝精靈",
    color: "#ff758f",
    accent: "#ff4d6d",
    lines: [
      "謝謝你願意分享自己的心情，看見你把溫暖畫進封面裡，我的心也跟著暖呼呼的！",
      "哪首歌最代表我的心情？就是這首充滿愛與感謝的作品，聽完覺得被緊緊擁抱了❤️"
    ],
    recommendedId: "601-12"
  },
  {
    id: "teardrop",
    name: "小淚滴",
    emoji: "💧",
    role: "同理・釋放精靈",
    color: "#74c0fc",
    accent: "#339af0",
    lines: [
      "謝謝你陪我一起哭⋯⋯有時候心裡下起小雨沒關係，哭完之後天空就會慢慢放晴的。",
      "哪首歌最代表我的心情？這首歌像一場溫柔的雨，讓我知道難過的時候不是只有我一個人💧"
    ],
    recommendedId: "605-16"
  },
  {
    id: "lightning",
    name: "閃閃",
    emoji: "⚡",
    role: "緊張・心跳精靈",
    color: "#ffe066",
    accent: "#f08c00",
    lines: [
      "喀滋喀滋！考卷發下來或上台報告前，我的心臟就像閃電一樣噗通噗通跳個不停！",
      "這首歌把那種「心跳加速」的感覺抓得太準了，聽完突然覺得緊張也變得很有力量⚡"
    ],
    recommendedId: "601-01"
  },
  {
    id: "fire",
    name: "小焰",
    emoji: "🔥",
    role: "熱血・勇氣精靈",
    color: "#ff7b54",
    accent: "#e8590c",
    lines: [
      "生氣或熱血沸騰的時候，心裡就像有一團火在燃燒！用濃烈的暖色系畫出來超帥的！",
      "哪首歌最代表我的心情？聽這首熱血的旋律，感覺又能勇敢衝刺最後一棒了🔥"
    ],
    recommendedId: "601-04"
  },
  {
    id: "cloud",
    name: "棉棉",
    emoji: "☁️",
    role: "平靜・放空精靈",
    color: "#e5dbff",
    accent: "#845ef7",
    lines: [
      "呼——深呼吸三秒鐘，把煩惱交給風吹走，像雲朵一樣輕飄飄地待在安靜的角落吧。",
      "這首歌的節奏好舒服，每次聽都覺得自己躺在軟綿綿的雲朵上☁️"
    ],
    recommendedId: "603-03"
  },
  {
    id: "star",
    name: "星兒",
    emoji: "⭐",
    role: "快樂・希望精靈",
    color: "#ffd43b",
    accent: "#f59f00",
    lines: [
      "閃閃發亮！每一種情緒都是獨一無二的寶石，謝謝你讓我看見這麼棒的創作！",
      "哪首歌最代表我的心情？這首超級快樂的歌，聽完心情直接亮起來⭐"
    ],
    recommendedId: "604-05"
  }
];

function addEyes(group, y, z, color = "#2b213a") {
  const eyeMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
  for (const sx of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eye.position.set(sx, y, z);
    group.add(eye);
  }
}

function addLimbs(group, bodyColor) {
  const mat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.7 });
  const limbs = {};

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.18, 0.3, 0);
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.18, 4, 6), mat);
  leftLeg.position.y = -0.12;
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);
  group.add(leftLegPivot);
  limbs.leftLeg = leftLegPivot;

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.18, 0.3, 0);
  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.18, 4, 6), mat);
  rightLeg.position.y = -0.12;
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);
  group.add(rightLegPivot);
  limbs.rightLeg = rightLegPivot;

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.38, 0.72, 0);
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 6), mat);
  leftArm.position.y = -0.1;
  leftArm.rotation.z = 0.28;
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);
  group.add(leftArmPivot);
  limbs.leftArm = leftArmPivot;

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.38, 0.72, 0);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 6), mat);
  rightArm.position.y = -0.1;
  rightArm.rotation.z = -0.28;
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);
  group.add(rightArmPivot);
  limbs.rightArm = rightArmPivot;

  group.userData.limbs = limbs;
}

export function animateCharacterWalk(group, phase, isWalking) {
  const limbs = group.userData.limbs;
  if (!limbs) return;
  if (isWalking) {
    const swing = Math.sin(phase) * 0.55;
    limbs.leftLeg.rotation.x = swing;
    limbs.rightLeg.rotation.x = -swing;
    limbs.leftArm.rotation.x = -swing * 0.75;
    limbs.rightArm.rotation.x = swing * 0.75;
  } else {
    limbs.leftLeg.rotation.x *= 0.85;
    limbs.rightLeg.rotation.x *= 0.85;
    limbs.leftArm.rotation.x *= 0.85;
    limbs.rightArm.rotation.x *= 0.85;
  }
}

export function buildCharacterMesh(charId) {
  const spec = CHARACTERS_DATA.find((c) => c.id === charId) || CHARACTERS_DATA[0];
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    emissive: spec.color,
    emissiveIntensity: 0.12,
    roughness: 0.55
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.6 });

  if (charId === "jubi") {
    // 島主啾比：日系 Q 版小美女（清晰五官＋瀏海＋高馬尾＋畫家貝雷帽）
    const skin = "#ffe0c1";
    const hairColor = "#8b5a3c";
    const dressColor = "#b197fc";
    const hatColor = "#ffd166";
    const irisColor = "#607eaa";
    const mStd = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
    const addPart = (p, geo, c, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mStd(c));
      m.position.set(x, y, z);
      m.castShadow = true;
      p.add(m);
      return m;
    };
    const addBall = (p, r, c, x = 0, y = 0, z = 0) => addPart(p, new THREE.SphereGeometry(r, 12, 10), c, x, y, z);

    // 四肢（對應 animateCharacterWalk）
    const limbs = {};
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.105, 0.3, 0);
      g.add(leg);
      addPart(leg, new THREE.CylinderGeometry(0.065, 0.07, 0.24, 8), "#fff4e8", 0, -0.1);
      addPart(leg, new THREE.BoxGeometry(0.13, 0.1, 0.23), "#4d4b66", 0, -0.25, 0.04);
      if (side < 0) limbs.leftLeg = leg;
      else limbs.rightLeg = leg;

      const arm = new THREE.Group();
      arm.position.set(side * 0.225, 0.77, 0);
      g.add(arm);
      addPart(arm, new THREE.CylinderGeometry(0.075, 0.065, 0.26, 8), dressColor, 0, -0.11);
      addBall(arm, 0.077, skin, 0, -0.27, 0);
      if (side < 0) limbs.leftArm = arm;
      else limbs.rightArm = arm;
    }
    g.userData.limbs = limbs;

    // 身體與小洋裝＋白領結
    addPart(g, new THREE.CylinderGeometry(0.18, 0.22, 0.42, 10), dressColor, 0, 0.62);
    addPart(g, new THREE.CylinderGeometry(0.2, 0.29, 0.22, 12), dressColor, 0, 0.43);
    addPart(g, new THREE.BoxGeometry(0.21, 0.19, 0.035), "#fff8ef", 0, 0.76, 0.17);
    addPart(g, new THREE.BoxGeometry(0.055, 0.13, 0.045), "#ff8fa3", 0, 0.7, 0.2);

    // 頭部、耳朵與頭髮（完全不干擾五官）
    addBall(g, 0.335, skin, 0, 1.075, 0);
    addBall(g, 0.072, skin, -0.33, 1.06, 0);
    addBall(g, 0.072, skin, 0.33, 1.06, 0);
    addPart(g, new THREE.SphereGeometry(0.35, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), hairColor, 0, 1.095, 0);
    for (const side of [-1, 1]) {
      const bang = addBall(g, 0.145, hairColor, side * 0.175, 1.27, 0.2);
      bang.scale.set(0.85, 1.15, 0.45);
    }

    // 可愛高馬尾（在後腦勺，搭配珊瑚粉髮圈）
    const tie = addPart(g, new THREE.TorusGeometry(0.08, 0.026, 8, 12), "#ff8fa3", 0, 1.16, -0.34);
    tie.rotation.x = Math.PI / 3;
    const pTail = addPart(g, new THREE.CapsuleGeometry(0.095, 0.3, 6, 10), hairColor, 0, 1.02, -0.45);
    pTail.rotation.x = -0.5;
    const pTip = addPart(g, new THREE.ConeGeometry(0.095, 0.22, 10), hairColor, 0, 0.78, -0.54);
    pTip.rotation.x = Math.PI - 0.25;

    // 層次感日系大眼＋腮紅＋微笑
    for (const side of [-1, 1]) {
      const x = side * 0.125;
      const outline = addBall(g, 0.087, "#41354f", x, 1.09, 0.297);
      outline.scale.set(0.8, 1.22, 0.28);
      const eye = addBall(g, 0.069, irisColor, x, 1.085, 0.316);
      eye.scale.set(0.76, 1.18, 0.28);
      const pupil = addBall(g, 0.037, "#293247", x, 1.085, 0.333);
      pupil.scale.set(0.7, 1.3, 0.25);
      addBall(g, 0.024, "#ffffff", x - 0.018, 1.122, 0.346);
      addBall(g, 0.011, "#fffdf4", x + 0.02, 1.066, 0.347);
      const cheek = addBall(g, 0.049, "#edacb1", side * 0.235, 1.0, 0.257);
      cheek.scale.set(1, 0.45, 0.2);
    }
    const smile = addPart(g, new THREE.TorusGeometry(0.055, 0.009, 5, 12, Math.PI), "#a9696c", 0, 0.97, 0.317);
    smile.rotation.z = Math.PI;

    // 畫家貝雷帽（經典蓬鬆帽冠＋毛球）
    const brim = addPart(g, new THREE.CylinderGeometry(0.38, 0.36, 0.1, 16), hatColor, 0, 1.42, -0.02);
    brim.rotation.z = -0.12;
    addPart(g, new THREE.SphereGeometry(0.33, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hatColor, -0.02, 1.45, -0.02);
    addBall(g, 0.085, "#7c5295", -0.03, 1.78, -0.02);
  } else if (charId === "heart") {
    // 心形狀的人
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.35);
    shape.bezierCurveTo(0.45, -0.05, 0.48, 0.42, 0.22, 0.48);
    shape.bezierCurveTo(0.06, 0.52, 0, 0.36, 0, 0.32);
    shape.bezierCurveTo(0, 0.36, -0.06, 0.52, -0.22, 0.48);
    shape.bezierCurveTo(-0.48, 0.42, -0.45, -0.05, 0, -0.35);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
    geo.center();
    const mesh = new THREE.Mesh(geo, mainMat);
    mesh.position.y = 0.78;
    mesh.castShadow = true;
    g.add(mesh);
    addEyes(g, 0.82, 0.22);
    addLimbs(g, spec.accent);
  } else if (charId === "teardrop") {
    // 淚滴形狀的人
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), mainMat);
    drop.scale.set(0.95, 1.15, 0.9);
    drop.position.y = 0.7;
    drop.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 12), mainMat);
    tip.position.y = 1.12;
    tip.castShadow = true;
    g.add(drop, tip);
    addEyes(g, 0.76, 0.33);
    addLimbs(g, spec.accent);
  } else if (charId === "lightning") {
    // 閃電形狀的人
    const shape = new THREE.Shape();
    shape.moveTo(0.1, 0.55);
    shape.lineTo(-0.3, 0.05);
    shape.lineTo(0.02, 0.05);
    shape.lineTo(-0.15, -0.5);
    shape.lineTo(0.32, 0.12);
    shape.lineTo(-0.02, 0.12);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04 });
    geo.center();
    const mesh = new THREE.Mesh(geo, mainMat);
    mesh.position.y = 0.84;
    mesh.castShadow = true;
    g.add(mesh);
    addEyes(g, 0.9, 0.18);
    addLimbs(g, spec.accent);
  } else if (charId === "fire") {
    // 火形狀的人
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), mainMat);
    base.position.y = 0.68;
    base.castShadow = true;
    const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.7, 9), mainMat);
    flame1.position.y = 1.12;
    const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 8), accentMat);
    flame2.position.set(0.14, 1.0, 0);
    flame2.rotation.z = -0.3;
    g.add(base, flame1, flame2);
    addEyes(g, 0.74, 0.33);
    addLimbs(g, spec.accent);
  } else if (charId === "cloud") {
    // 雲朵形狀的人
    for (const [cx, cy, cz, r] of [
      [0, 0.78, 0, 0.34],
      [-0.28, 0.7, 0, 0.25],
      [0.28, 0.7, 0, 0.25],
      [0, 0.96, 0, 0.24]
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mainMat);
      puff.position.set(cx, cy, cz);
      puff.castShadow = true;
      g.add(puff);
    }
    addEyes(g, 0.78, 0.32);
    addLimbs(g, spec.accent);
  } else {
    // 星星形狀的人
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 0.5 : 0.22;
      const x = Math.sin(a) * r;
      const y = Math.cos(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04 });
    geo.center();
    const mesh = new THREE.Mesh(geo, mainMat);
    mesh.position.y = 0.84;
    mesh.castShadow = true;
    g.add(mesh);
    addEyes(g, 0.85, 0.18);
    addLimbs(g, spec.accent);
  }

  g.userData.characterId = charId;
  return g;
}
