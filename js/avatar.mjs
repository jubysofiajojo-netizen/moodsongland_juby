import * as THREE from "three";
import { GAS_API_URL } from "../data.js?v=29";

const AVATAR_KEY = "heart-sound-avatar-v1";

export const AVATAR_OPTIONS = {
  roles: [
    { id: "student", label: "🎒 我是學生" },
    { id: "parent", label: "👨‍👩‍👧 我是家長／來賓" },
    { id: "teacher", label: "🎨 我是老師" }
  ],
  hairStyles: [
    { id: "short", label: "俐落短髮" },
    { id: "spiky", label: "陽光刺蝟頭" },
    { id: "sidepart", label: "帥氣旁分頭" },
    { id: "ponytail", label: "俏麗高馬尾" },
    { id: "buns", label: "可愛雙丸子" }
  ],
  hairColors: [
    { hex: "#6b4423", name: "栗子棕" },
    { hex: "#2b262d", name: "星空黑" },
    { hex: "#d9a441", name: "奶油金" },
    { hex: "#e87a90", name: "蜜桃粉" },
    { hex: "#8e6cc9", name: "薰衣草紫" }
  ],
  outfitColors: [
    { hex: "#ff8fa3", name: "珊瑚粉" },
    { hex: "#7fd4b3", name: "薄荷綠" },
    { hex: "#7cc6fe", name: "晴空藍" },
    { hex: "#ffd972", name: "奶油黃" },
    { hex: "#bfa5f5", name: "薰衣草紫" },
    { hex: "#ffad7a", name: "蜜桃橘" }
  ],
  hats: [
    { id: "beret", label: "🎨 畫家貝雷帽" },
    { id: "bow", label: "🎀 可愛蝴蝶結" },
    { id: "none", label: "✨ 無頭飾" }
  ]
};

export function defaultProfile() {
  return {
    visitorKey: "v_" + Math.random().toString(36).slice(2, 10),
    role: "student",
    classId: "601",
    seatNumber: "01",
    nickname: "小畫家",
    hairStyle: "ponytail",
    hairColor: "#6b4423",
    outfitColor: "#7cc6fe",
    hat: "beret",
    configured: false
  };
}

export function formatDisplayName(p) {
  if (!p) return "小畫家";
  const nick = String(p.nickname || "").trim() || "小畫家";
  if (p.role === "teacher") return `🎨 ${nick}`;
  if (p.role === "parent") return `👨‍👩‍👧 ${nick}`;
  const seat = String(p.seatNumber || "").trim();
  return seat ? `${p.classId}-${seat} ${nick}` : `${p.classId} ${nick}`;
}

export function buildPainterAvatar(profile = {}) {
  const p = { ...defaultProfile(), ...profile };
  const g = new THREE.Group();
  const skin = "#ffe0c1";
  const hairColor = p.hairColor || "#6b4423";
  const outfitColor = p.outfitColor || "#7cc6fe";
  const irisColor = "#5a76a6";

  const mStd = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
  const addPart = (parent, geo, c, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mStd(c));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const addBall = (parent, r, c, x = 0, y = 0, z = 0) =>
    addPart(parent, new THREE.SphereGeometry(r, 12, 10), c, x, y, z);

  // 四肢（支援 animateCharacterWalk）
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
    addPart(arm, new THREE.CylinderGeometry(0.075, 0.065, 0.26, 8), outfitColor, 0, -0.11);
    addBall(arm, 0.077, skin, 0, -0.27, 0);
    if (side < 0) limbs.leftArm = arm;
    else limbs.rightArm = arm;
  }
  g.userData.limbs = limbs;

  // 身體與中性小畫家服裝（畫家工作服＋休閒長褲，男女皆宜）
  addPart(g, new THREE.CylinderGeometry(0.19, 0.22, 0.42, 10), outfitColor, 0, 0.62);
  addPart(g, new THREE.BoxGeometry(0.36, 0.19, 0.26), "#4d4b66", 0, 0.37);
  addPart(g, new THREE.BoxGeometry(0.21, 0.18, 0.035), "#fff8ef", 0, 0.76, 0.17);
  addPart(g, new THREE.BoxGeometry(0.055, 0.12, 0.045), p.role === "teacher" ? "#ffd166" : "#ffad7a", 0, 0.7, 0.2);

  // 頭部與耳朵
  addBall(g, 0.335, skin, 0, 1.075, 0);
  addBall(g, 0.072, skin, -0.33, 1.06, 0);
  addBall(g, 0.072, skin, 0.33, 1.06, 0);

  // 髮帽與瀏海（不遮擋眼睛）
  addPart(g, new THREE.SphereGeometry(0.35, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), hairColor, 0, 1.095, 0);
  for (const side of [-1, 1]) {
    const bang = addBall(g, 0.14, hairColor, side * 0.175, 1.27, 0.2);
    bang.scale.set(0.85, 1.15, 0.45);
  }

  // 髮型變化
  if (p.hairStyle === "ponytail") {
    const tie = addPart(g, new THREE.TorusGeometry(0.08, 0.026, 8, 12), "#ff8fa3", 0, 1.16, -0.34);
    tie.rotation.x = Math.PI / 3;
    const pTail = addPart(g, new THREE.CapsuleGeometry(0.095, 0.28, 6, 10), hairColor, 0, 1.02, -0.44);
    pTail.rotation.x = -0.5;
    const pTip = addPart(g, new THREE.ConeGeometry(0.095, 0.2, 10), hairColor, 0, 0.79, -0.53);
    pTip.rotation.x = Math.PI - 0.25;
  } else if (p.hairStyle === "buns") {
    for (const side of [-1, 1]) {
      addBall(g, 0.14, hairColor, side * 0.28, 1.32, -0.06);
    }
  } else if (p.hairStyle === "spiky") {
    for (const [sx, sy, sz, rz, rx] of [
      [0, 1.48, 0.08, 0, 0.25],
      [-0.14, 1.44, 0.1, 0.35, 0.2],
      [0.14, 1.44, 0.1, -0.35, 0.2],
      [-0.08, 1.45, -0.1, 0.2, -0.25],
      [0.08, 1.45, -0.1, -0.2, -0.25]
    ]) {
      const spike = addPart(g, new THREE.ConeGeometry(0.09, 0.24, 6), hairColor, sx, sy, sz);
      spike.rotation.set(rx, 0, rz);
    }
  } else if (p.hairStyle === "sidepart") {
    const sweep = addBall(g, 0.16, hairColor, -0.08, 1.34, 0.22);
    sweep.scale.set(1.5, 0.7, 0.55);
    sweep.rotation.z = 0.25;
  }

  // 日系 Q 版大眼＋腮紅＋微笑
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

  // 頭飾
  if (p.hat === "beret") {
    const brim = addPart(g, new THREE.CylinderGeometry(0.38, 0.36, 0.1, 16), outfitColor, 0, 1.42, -0.02);
    brim.rotation.z = -0.12;
    addPart(g, new THREE.SphereGeometry(0.33, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), outfitColor, -0.02, 1.45, -0.02);
    addBall(g, 0.085, "#ffd166", -0.03, 1.78, -0.02);
  } else if (p.hat === "bow") {
    for (const side of [-1, 1]) {
      const wing = addBall(g, 0.12, "#ff8fa3", side * 0.12, 1.44, 0.04);
      wing.scale.set(1.2, 0.75, 0.5);
      wing.rotation.z = side * 0.25;
    }
    addBall(g, 0.06, "#ff5c7c", 0, 1.44, 0.06);
  }

  return g;
}

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

export function createAvatarStore() {
  const storage = safeStorage();
  let profile = defaultProfile();
  let visitorsByRoom = {};

  try {
    const raw = storage.getItem(AVATAR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        profile = { ...profile, ...parsed };
      }
    }
  } catch {
    // ignore
  }

  function saveProfile(next) {
    profile = { ...profile, ...next, configured: true };
    try {
      storage.setItem(AVATAR_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
    return profile;
  }

  async function recordVisit(roomId) {
    if (!GAS_API_URL || !roomId) return;
    try {
      await fetch(GAS_API_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "visit",
          roomId,
          visitorKey: profile.visitorKey,
          displayName: formatDisplayName(profile),
          role: profile.role,
          avatar: {
            hairStyle: profile.hairStyle,
            hairColor: profile.hairColor,
            outfitColor: profile.outfitColor,
            hat: profile.hat,
            role: profile.role
          }
        })
      });
    } catch {
      // ignore offline
    }
  }

  async function loadRecentVisitors() {
    if (!GAS_API_URL) return visitorsByRoom;
    try {
      const res = await fetch(`${GAS_API_URL}?t=${Date.now()}`);
      if (!res.ok) return visitorsByRoom;
      const data = await res.json();
      if (data?.visitors && typeof data.visitors === "object") {
        visitorsByRoom = data.visitors;
      }
    } catch {
      // ignore offline
    }
    return visitorsByRoom;
  }

  function getVisitorsForRoom(roomId) {
    const list = visitorsByRoom[roomId] || [];
    const now = Date.now();
    const ONLINE_WINDOW_MS = 3 * 60 * 1000;
    return list
      .filter((v) => v.visitorKey !== profile.visitorKey)
      .map((v) => {
        const ts = v.timestamp ? Date.parse(v.timestamp) : NaN;
        const isOnline = Number.isFinite(ts) && now - ts <= ONLINE_WINDOW_MS;
        return { ...v, isOnline };
      })
      .sort((a, b) => Number(b.isOnline) - Number(a.isOnline))
      .slice(0, 5);
  }

  return {
    getProfile: () => ({ ...profile }),
    saveProfile,
    recordVisit,
    loadRecentVisitors,
    getVisitorsForRoom
  };
}
