import { GAS_API_URL } from "../data.js?v=31";

const LOGBOOK_KEY = "heart-sound-logbook-v1";

export const SEL_DIMENSIONS = [
  {
    id: "self-awareness",
    label: "🌱 自我覺察（認識情緒與想法）",
    shortLabel: "🌱 自我覺察",
    scaffold: "我更懂得辨認自己生氣、焦慮或難過的原因，也更了解自己在意什麼。"
  },
  {
    id: "art-expression",
    label: "🎨 藝術表達（色彩與圖案魔法）",
    shortLabel: "🎨 藝術表達",
    scaffold: "我學會用冷暖色調、線條粗細或象徵圖案，把說不出口的心情畫成專輯封面。"
  },
  {
    id: "self-management",
    label: "🧘 自我管理（排解憂慮與傷心）",
    shortLabel: "🧘 自我管理",
    scaffold: "當心情低落或壓力大時，我找到了透過畫畫、聽音樂或深呼吸來安頓自己的方法。"
  },
  {
    id: "social-awareness",
    label: "🤝 社會覺察與同理心（站在他人立場）",
    shortLabel: "🤝 社會覺察與同理心",
    scaffold: "看同學的畫與聽他的歌時，我能體會別人的處境與需求，原來大家也有類似的煩惱。"
  },
  {
    id: "relationship-skills",
    label: "💡 人際技巧（健康化解衝突與助人）",
    shortLabel: "💡 人際技巧",
    scaffold: "我從別人的故事學到如何和平溝通、化解衝突，也懂得用暖心留言去安慰與支持同學。"
  }
];

const DEFAULT_APPROVED_LOGS = [
  {
    id: "log_seed_601_1",
    classId: "601",
    author: "03號 珊瑚小畫家",
    selTags: ["🎨 藝術表達", "🧘 自我管理"],
    responsibleChecked: true,
    content: "課程前，生氣或緊張時我只會把悶氣憋在心裡；課程後，我發現用強烈的暖色線條把心情畫出來，再聽著自己設計的 AI 旋律，心裡真的舒暢很多！",
    status: "approved",
    createdAt: "2026-12-05T10:20:00Z"
  },
  {
    id: "log_seed_604_1",
    classId: "604",
    author: "07號 奶油小音符",
    selTags: ["🌱 自我覺察", "🤝 社會覺察與同理心"],
    responsibleChecked: true,
    content: "課程前，我以為只有開心的心情才適合寫成歌；課程後，我發現原來每個人都會有疲憊或失望的時候，聽完同學的歌也讓我覺得被深深理解了。",
    status: "approved",
    createdAt: "2026-12-05T11:10:00Z"
  }
];

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

export function createLogbookStore() {
  const storage = safeStorage();
  let logs = [...DEFAULT_APPROVED_LOGS];

  try {
    const raw = storage.getItem(LOGBOOK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) {
        logs = parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  function persist() {
    try {
      storage.setItem(LOGBOOK_KEY, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }

  async function syncLogToGAS(payload) {
    if (!GAS_API_URL) return;
    try {
      await fetch(GAS_API_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
    } catch {
      // ignore offline
    }
  }

  async function loadRemote() {
    if (!GAS_API_URL) return false;
    try {
      const res = await fetch(`${GAS_API_URL}?t=${Date.now()}`);
      if (!res.ok) return false;
      const data = await res.json();
      if (Array.isArray(data?.logs)) {
        const remoteIds = new Set(data.logs.map((r) => r && r.id).filter(Boolean));
        // 若學生在舊版離線／未接通雲端前曾在本機送出過日誌，開站時自動補傳至雲端試算表
        for (const localLog of logs) {
          if (localLog.id && !localLog.id.startsWith("log_seed_") && !remoteIds.has(localLog.id)) {
            syncLogToGAS({ action: "logbook", ...localLog });
          }
        }
        const byId = new Map(logs.map((l) => [l.id, l]));
        for (const remoteLog of data.logs) {
          if (remoteLog && remoteLog.id) byId.set(remoteLog.id, remoteLog);
        }
        logs = [...byId.values()];
        persist();
        return true;
      }
    } catch {
      // ignore offline
    }
    return false;
  }

  function getApprovedByClass(classId) {
    return logs
      .filter((l) => l.classId === classId && l.status === "approved")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function getAllByClass(classId) {
    return logs
      .filter((l) => !classId || l.classId === classId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function getPendingCount() {
    return logs.filter((l) => l.status === "pending").length;
  }

  function submitLog({ classId, author, selTags, responsibleChecked, content }) {
    const entry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      classId,
      author: String(author || "").trim(),
      selTags: [...selTags],
      responsibleChecked: Boolean(responsibleChecked),
      content: String(content || "").trim(),
      status: "pending",
      createdAt: new Date().toISOString()
    };
    logs.unshift(entry);
    persist();
    syncLogToGAS({ action: "logbook", ...entry });
    return entry;
  }

  function setStatus(logId, status, passcode = "") {
    const item = logs.find((l) => l.id === logId);
    if (!item) return null;
    item.status = status;
    persist();
    syncLogToGAS({ action: "moderate", id: logId, status, passcode: String(passcode || "").trim() });
    return item;
  }

  async function verifyTeacher(passcode) {
    if (!GAS_API_URL) return false;
    try {
      const res = await fetch(
        `${GAS_API_URL}?action=verify&passcode=${encodeURIComponent(String(passcode || "").trim())}&t=${Date.now()}`
      );
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data?.ok);
    } catch {
      return false;
    }
  }

  return {
    getApprovedByClass,
    getAllByClass,
    getPendingCount,
    submitLog,
    setStatus,
    verifyTeacher,
    loadRemote
  };
}

function escXml(str) {
  return String(str ?? "").replace(/[<>&'"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c])
  );
}

export function buildNavigatorCertificateSvg({ classId, author, selTags }) {
  const today = new Date().toLocaleDateString("zh-TW", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const tagsLine = (selTags || []).join("  ·  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="720" viewBox="0 0 1080 720">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff8ee"/>
        <stop offset="50%" stop-color="#fdf0f6"/>
        <stop offset="100%" stop-color="#eef6fb"/>
      </linearGradient>
      <linearGradient id="seal" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffd166"/>
        <stop offset="100%" stop-color="#ff8fa3"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="720" fill="url(#bg)"/>
    <rect x="28" y="28" width="1024" height="664" rx="26" fill="none" stroke="#c89f53" stroke-width="6"/>
    <rect x="44" y="44" width="992" height="632" rx="18" fill="none" stroke="#bfa5f5" stroke-width="2" stroke-dasharray="10 6"/>
    <text x="540" y="108" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="bold" letter-spacing="5" fill="#7c5295">HEART-SOUND ARTSCAPE · SEL CERTIFICATE</text>
    <text x="540" y="168" text-anchor="middle" font-family="'Microsoft JhengHei', sans-serif" font-size="46" font-weight="bold" fill="#392d4b">🏅 心靈領航員證書</text>
    <line x1="280" y1="196" x2="800" y2="196" stroke="#e2b86b" stroke-width="2"/>
    <text x="540" y="255" text-anchor="middle" font-family="'Microsoft JhengHei', sans-serif" font-size="22" fill="#6c5e7b">茲頒發給　${escXml(classId)} 班</text>
    <text x="540" y="330" text-anchor="middle" font-family="'Microsoft JhengHei', sans-serif" font-size="48" font-weight="bold" fill="#7c5295">${escXml(author)}</text>
    <text x="540" y="395" text-anchor="middle" font-family="'Microsoft JhengHei', sans-serif" font-size="21" fill="#392d4b">完成「心音畫境島」情緒專輯創作、跨班賞析與航行成長日誌反思，</text>
    <text x="540" y="430" text-anchor="middle" font-family="'Microsoft JhengHei', sans-serif" font-size="21" fill="#392d4b">展現安全創作、自我覺察與溫暖同理心，特頒此證以資鼓勵！</text>
    <rect x="190" y="468" width="700" height="54" rx="27" fill="#ffffff" fill-opacity="0.88" stroke="#d5c5df" stroke-width="2"/>
    <text x="540" y="502" text-anchor="middle" font-family="'Microsoft JhengHei', sans-serif" font-size="20" font-weight="bold" fill="#e06d53">${escXml(tagsLine)}</text>
    <circle cx="885" cy="585" r="56" fill="url(#seal)" fill-opacity="0.9"/>
    <circle cx="885" cy="585" r="46" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="4 4"/>
    <text x="885" y="580" text-anchor="middle" font-family="'Microsoft JhengHei', sans-serif" font-size="16" font-weight="bold" fill="#ffffff">心音畫境島</text>
    <text x="885" y="604" text-anchor="middle" font-family="'Microsoft JhengHei', sans-serif" font-size="14" font-weight="bold" fill="#ffffff">島主紀念印</text>
    <text x="190" y="595" font-family="'Microsoft JhengHei', sans-serif" font-size="18" fill="#6c5e7b">頒發日期：${escXml(today)}</text>
    <text x="190" y="625" font-family="'Microsoft JhengHei', sans-serif" font-size="16" fill="#6c5e7b">策展指導：視覺藝術島主 啾比</text>
  </svg>`;
}

export function certificateSvgToPngBlob(svgText) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 720;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, 1080, 720);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG export failed"));
      }, "image/png");
    };
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  });
}
