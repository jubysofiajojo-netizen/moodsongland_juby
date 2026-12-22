import {
  CURATOR_INFO,
  CLASSES_META,
  STELES_DATA,
  CANNED_COMMENTS,
  toDirectImageUrl,
  createPlaceholderCover
} from "../data.js?v=31";
import { createStore } from "./store.mjs?v=31";
import { setupMusic } from "./music.mjs";
import { CHARACTERS_DATA } from "./characters.mjs?v=9";
import {
  SEL_DIMENSIONS,
  createLogbookStore,
  buildNavigatorCertificateSvg,
  certificateSvgToPngBlob
} from "./logbook.mjs?v=31";
import { AVATAR_OPTIONS, createAvatarStore, formatDisplayName } from "./avatar.mjs?v=34";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

const store = createStore();
const logbookStore = createLogbookStore();
const avatarStore = createAvatarStore();
let scene = null;
let openLogbookModal = () => {};
let currentClassId = null;
let currentArtworkId = null;
let currentChartTab = "cover";
let theme = "morning";
let lighting = "day";
let reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false;
let toastTimer = null;

function toast(msg) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("visible"), 4200);
}

// =========================================================================
// 主題、光線、減少動態與音樂
// =========================================================================
function applyTheme(t) {
  theme = t;
  document.documentElement.dataset.theme = t;
  $$(".theme-switch button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.theme === t)));
  scene?.setTheme(t);
}

function applyLighting(v) {
  lighting = v;
  $("#lighting").value = v;
  const dayBtn = $("#day-toggle");
  if (dayBtn) {
    dayBtn.textContent = v === "night" ? "☀ 切換白天" : "☾ 切換夜晚";
    dayBtn.setAttribute("aria-pressed", String(v === "night"));
  }
  scene?.setLighting(v);
}

function applyReduced(v) {
  reduced = v;
  document.documentElement.dataset.reduced = String(v);
  const btn = $("#motion");
  btn.setAttribute("aria-pressed", String(v));
  btn.textContent = v ? "◌ 動態已暫停" : "◌ 減少動態";
  scene?.setReduced(v);
}

const musicPlayer = setupMusic({
  button: $("#music"),
  slider: $("#music-volume"),
  output: $("#music-volume-output"),
  audio: $("#background-music"),
  initialVolume: 0.35,
  onError: toast
});

// =========================================================================
// 左側導覽列：班級畫境島與作品搜尋
// =========================================================================
function renderSidebar() {
  const term = $("#search").value.trim().toLowerCase();
  const classFilter = $("#group").value;
  const allArtworks = store.getAllArtworks();

  if (term || classFilter) {
    const matched = allArtworks.filter((a) => {
      const matchClass = !classFilter || a.className === classFilter;
      const matchTerm =
        !term ||
        a.studentName.toLowerCase().includes(term) ||
        a.songTitle.toLowerCase().includes(term) ||
        a.moodDescription.toLowerCase().includes(term) ||
        a.className.includes(term) ||
        a.seatNumber.includes(term);
      return matchClass && matchTerm;
    });

    $("#search-status").textContent = `找到 ${matched.length} 件作品`;
    $("#course-list").innerHTML =
      matched
        .map((a) => {
          const cls = CLASSES_META.find((c) => c.id === a.className);
          return `
            <button class="course-entry artwork-entry" data-open-artwork="${esc(a.id)}">
              <span class="num" style="background:${cls?.themeColor || "#ff8fa3"}">${esc(a.className)}</span>
              <span class="course-name">
                ${esc(a.songTitle)}
                <small>${esc(a.seatNumber)}號 ${esc(a.studentName)} · 🎨 ${a.coverVotes} · 🎵 ${a.musicVotes}</small>
              </span>
              <span class="visited">↗</span>
            </button>
          `;
        })
        .join("") || '<p class="no-results">找不到相符的作品，試試別的關鍵字吧！</p>';
    return;
  }

  $("#search-status").textContent = `全學年共收錄 ${allArtworks.length} 件心音作品`;
  $("#course-list").innerHTML = CLASSES_META.map((cls) => {
    const items = allArtworks.filter((a) => a.className === cls.id);
    const totalVotes = items.reduce((sum, a) => sum + a.coverVotes + a.musicVotes, 0);
    return `
      <button class="course-entry ${currentClassId === cls.id ? "active" : ""}" data-focus-island="${esc(cls.id)}">
        <span class="num" style="background:${cls.themeColor}">${esc(cls.id)}</span>
        <span class="course-name">
          ${esc(cls.name.replace(cls.id + " ", ""))}
          <small>${items.length} 件作品 · ${esc(cls.moodTag)} · ❤️ ${totalVotes}</small>
        </span>
        <span class="visited">↗</span>
      </button>
    `;
  }).join("");
}

// =========================================================================
// 場景上方焦點資訊 & 班級快速作品列
// =========================================================================
function updateFocusUI(islandId) {
  const heading = $(".map-heading");
  const eyebrow = heading.querySelector(".eyebrow");
  const title = heading.querySelector("p");
  const hint = $("#focus-hint");
  const bar = $("#class-artwork-bar");
  const overviewBtn = $("#overview");

  if (islandId === "interior") {
    heading.hidden = true;
    overviewBtn.hidden = true;
    bar.hidden = true;
    return;
  }

  heading.hidden = false;
  overviewBtn.hidden = false;
  currentClassId = islandId;

  if (!islandId) {
    heading.classList.remove("focused");
    eyebrow.textContent = "HEART-SOUND ARCHIPELAGO · 8 座漂浮藝術群島";
    title.textContent = "心音畫境島全景";
    hint.textContent = "WASD／方向鍵漫遊 · 滑鼠拖曳旋轉 · 點擊島嶼或畫架";
    bar.hidden = true;
  } else if (islandId === "center") {
    heading.classList.add("focused");
    eyebrow.textContent = "CENTRAL CURATOR ISLAND · 出生點";
    title.textContent = "心音畫境・策展主島";
    hint.textContent = "點擊中央美術館進入四面牆主題展，或點擊發光藝術碑與島主啾比";
    bar.hidden = false;
    bar.innerHTML = `
      <button class="bar-chip primary" data-enter-museum="center">🏛️ 進入中央美術館 ↗</button>
      ${STELES_DATA.map(
        (s) =>
          `<button class="bar-chip" data-open-stele="${esc(s.id)}"><i style="background:${s.color}"></i>${esc(s.order)}｜${esc(s.title)}</button>`
      ).join("")}
    `;
  } else {
    const cls = CLASSES_META.find((c) => c.id === islandId);
    const items = store.getByClass(islandId);
    heading.classList.add("focused");
    eyebrow.textContent = `CLASS GALLERY · ${cls?.paletteName || ""}主題島`;
    title.textContent = cls?.name || islandId;
    hint.textContent = "點擊島中央美術館進入牆面相框展廳，或點擊畫架／精靈互動";
    bar.hidden = false;
    bar.innerHTML = `
      <button class="bar-chip primary" data-enter-museum="${esc(cls?.id)}">🏛️ 進入 ${esc(cls?.id)} 美術館 ↗</button>
      <button class="bar-chip" data-open-logbook="${esc(cls?.id)}">🧭 航行成長日誌</button>
      ${items
        .map(
          (a) =>
            `<button class="bar-chip" data-open-artwork="${esc(a.id)}">${esc(a.seatNumber)} ${esc(a.studentName)}《${esc(a.songTitle)}》</button>`
        )
        .join("")}
    `;
  }
  renderSidebar();
}

// =========================================================================
// 島主啾比與情緒精靈對話框
// =========================================================================
let activeChar = null;
let activeCharLineIdx = 0;

function openCharacterModal(charId) {
  const char = CHARACTERS_DATA.find((c) => c.id === charId);
  if (!char) return;
  activeChar = char;
  activeCharLineIdx = 0;

  $("#char-avatar").textContent = char.emoji;
  $("#char-avatar").style.borderColor = char.color;
  $("#char-role").textContent = char.role;
  $("#char-name").textContent = char.name;
  $("#char-speech").textContent = char.lines[0];

  const allArt = store.getAllArtworks();
  const moodHints = {
    jubi: ["期待", "開心", "平靜"],
    heart: ["安心", "舒服", "放鬆"],
    teardrop: ["失望", "疲憊"],
    lightning: ["緊張", "害怕"],
    fire: ["生氣", "煩躁", "興奮"],
    cloud: ["平靜", "放鬆", "無聊"],
    star: ["開心", "快樂", "期待"]
  };
  let rec = store.getArtwork(char.recommendedId);
  if (!rec && allArt.length) {
    const prefs = moodHints[char.id] || [];
    rec = allArt.find((a) => prefs.includes(a.moodTag)) || allArt[0];
  }
  const goBtn = $("#char-go-song");
  if (rec) {
    goBtn.hidden = false;
    goBtn.textContent = `🎵 聽代表我心情的作品：《${rec.songTitle}》 ↗`;
    goBtn.dataset.recArtwork = rec.id;
  } else {
    goBtn.hidden = true;
  }

  const dlg = $("#character-dialog");
  if (!dlg.open) dlg.showModal();
}

// =========================================================================
// 中央主島 4 座發光互動藝術碑燈箱
// =========================================================================
function openSteleModal(steleId) {
  const stele = STELES_DATA.find((s) => s.id === steleId);
  if (!stele) return;

  $("#stele-badge").textContent = `${stele.order} · ${stele.badge}`;
  $("#stele-badge").style.background = stele.color;
  $("#stele-title").textContent = stele.title;
  $("#stele-summary").textContent = stele.summary;

  if (stele.isLeaderboard) {
    renderLeaderboardContent();
  } else {
    let html = "";
    if (stele.swatches) {
      html += `<div class="swatch-grid">
        ${stele.swatches
          .map(
            (sw) => `
          <div class="swatch-card">
            <div class="swatch-colors">
              ${sw.colors.map((c) => `<span style="background:${c}"></span>`).join("")}
            </div>
            <h4>${esc(sw.label)}</h4>
            <p>${esc(sw.desc)}</p>
          </div>`
          )
          .join("")}
      </div>`;
    }
    html += (stele.sections || [])
      .map(
        (sec) => `
      <section class="stele-section">
        <h3>${esc(sec.heading)}</h3>
        <p>${esc(sec.body).replace(/\n/g, "<br>")}</p>
      </section>`
      )
      .join("");
    $("#stele-body").innerHTML = html;
  }

  const dlg = $("#stele-dialog");
  if (!dlg.open) dlg.showModal();
}

function renderLeaderboardContent() {
  const coverTop = store.getTopCoverCharts(8);
  const musicTop = store.getTopMusicCharts(8);
  const list = currentChartTab === "cover" ? coverTop : musicTop;

  $("#stele-body").innerHTML = `
    <div class="chart-tabs" role="tablist">
      <button type="button" class="${currentChartTab === "cover" ? "active" : ""}" data-chart-tab="cover">🎨 最佳封面設計榜</button>
      <button type="button" class="${currentChartTab === "music" ? "active" : ""}" data-chart-tab="music">🎵 人氣單曲榜</button>
    </div>
    <p class="chart-tip">點擊排行榜上的任一作品，即可直接傳送至該班級浮島並開啟作品燈箱！</p>
    <div class="chart-list">
      ${list
        .map((a, idx) => {
          const cls = CLASSES_META.find((c) => c.id === a.className);
          const score = currentChartTab === "cover" ? a.coverVotes : a.musicVotes;
          const scoreLabel = currentChartTab === "cover" ? "🎨 視覺人氣" : "🎵 心音共鳴";
          const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`;
          return `
            <button type="button" class="chart-row" data-teleport-artwork="${esc(a.id)}">
              <span class="chart-rank">${medal}</span>
              <span class="chart-class" style="background:${cls?.themeColor || "#ff8fa3"}">${esc(a.className)}</span>
              <span class="chart-info">
                <strong>${esc(a.songTitle)}</strong>
                <small>${esc(a.seatNumber)}號 ${esc(a.studentName)}</small>
              </span>
              <span class="chart-score">${scoreLabel} <b>${score}</b></span>
            </button>
          `;
        })
        .join("")}
    </div>
  `;
}

// =========================================================================
// 心音畫境・作品燈箱視窗
// =========================================================================
function openArtworkModal(artworkId) {
  const art = store.getArtwork(artworkId);
  if (!art) return;
  currentArtworkId = artworkId;

  const cls = CLASSES_META.find((c) => c.id === art.className);
  const directUrl = toDirectImageUrl(art.coverImageUrl);
  const fallbackSvg = createPlaceholderCover(art);

  const imgEl = $("#artwork-img");
  imgEl.src = fallbackSvg;
  if (directUrl) {
    const loaderImg = new Image();
    loaderImg.onload = () => {
      if (currentArtworkId === art.id) imgEl.src = directUrl;
    };
    loaderImg.src = directUrl;
  }
  imgEl.alt = `${art.className} ${art.studentName} 的專輯封面：${art.songTitle}`;

  $("#artwork-class-badge").textContent = `${art.className} ${cls?.name.replace(art.className + " ", "") || ""} · ${art.seatNumber} 號`;
  $("#artwork-class-badge").style.background = cls?.themeColor || "#ff8fa3";
  $("#artwork-title").textContent = art.songTitle;
  $("#artwork-artist").textContent = `創作者：${art.studentName}`;
  $("#artwork-mood").textContent = art.moodDescription;

  const sunoLink = $("#artwork-suno-link");
  sunoLink.href = art.sunoUrl || "https://suno.com/";

  updateArtworkVotesAndComments(art);

  const dlg = $("#artwork-dialog");
  if (!dlg.open) dlg.showModal();

  // 每次開啟作品燈箱時背景抓取最新雲端票數與留言，不需整頁重整就能看到大家的新留言
  store.loadRemote().then((ok) => {
    if (ok && currentArtworkId === artworkId) {
      const fresh = store.getArtwork(artworkId);
      if (fresh) {
        updateArtworkVotesAndComments(fresh);
        renderSidebar();
      }
    }
  });
}

function updateArtworkVotesAndComments(art) {
  const coverBtn = $("#vote-cover-btn");
  const musicBtn = $("#vote-music-btn");
  $("#cover-votes-count").textContent = art.coverVotes;
  $("#music-votes-count").textContent = art.musicVotes;

  coverBtn.classList.toggle("voted", art.hasVotedCover);
  musicBtn.classList.toggle("voted", art.hasVotedMusic);
  coverBtn.querySelector(".vote-status").textContent = art.hasVotedCover ? "✓ 已給讚" : "+1 視覺人氣";
  musicBtn.querySelector(".vote-status").textContent = art.hasVotedMusic ? "✓ 已共鳴" : "+1 心音共鳴";

  const commentsEl = $("#artwork-comments-list");
  commentsEl.innerHTML =
    (art.comments || [])
      .slice()
      .reverse()
      .map((c) => `<div class="comment-bubble">${esc(c)}</div>`)
      .join("") || '<p class="small">還沒有留言，快送出第一張暖心貼紙吧！</p>';
}

function stepClassArtwork(delta) {
  const art = store.getArtwork(currentArtworkId);
  if (!art) return;
  const list = store.getByClass(art.className);
  if (!list.length) return;
  const idx = list.findIndex((a) => a.id === art.id);
  const next = list[(idx + delta + list.length) % list.length];
  openArtworkModal(next.id);
}

// =========================================================================
// 事件綁定
// =========================================================================
function bindEvents() {
  // 歡迎看板
  $("#welcome-message").textContent = CURATOR_INFO.welcomeMessage;
  $("#welcome-note").textContent = CURATOR_INFO.curatorNote;
  $("#start-explore-btn").addEventListener("click", () => {
    $("#welcome-banner").hidden = true;
    openAvatarModal();
  });
  $("#open-welcome-btn").addEventListener("click", () => {
    $("#welcome-banner").hidden = false;
  });

  // 側邊欄與控制列收合
  $("#rail-toggle").addEventListener("click", () => {
    const nav = $("#island-navigation");
    const next = nav.hidden;
    nav.hidden = !next;
    $(".workspace").classList.toggle("rail-collapsed", !next);
    $("#rail-toggle").setAttribute("aria-expanded", String(next));
    $("#rail-toggle").textContent = next ? "◧ 收合導覽" : "◨ 開啟導覽";
    window.dispatchEvent(new Event("resize"));
  });

  $("#controls-toggle").addEventListener("click", () => {
    const bar = $("#display-controls");
    const next = bar.hidden;
    bar.hidden = !next;
    $("#controls-toggle").setAttribute("aria-expanded", String(next));
  });

  // 搜尋與篩選
  $("#search").addEventListener("input", renderSidebar);
  $("#group").addEventListener("change", renderSidebar);

  // 光線與音樂
  $("#lighting").addEventListener("change", (e) => applyLighting(e.target.value));
  $("#day-toggle").addEventListener("click", () => applyLighting(lighting === "night" ? "day" : "night"));
  $("#motion").addEventListener("click", () => applyReduced(!reduced));
  $("#music").addEventListener("click", () => musicPlayer.toggle());

  // 導覽與傳送按鈕
  $("#overview").addEventListener("click", () => scene?.overview());
  $("#fly-center-btn").addEventListener("click", () => scene?.focusIsland("center"));
  $("#open-avatar-btn").addEventListener("click", () => openAvatarModal());
  $("#open-logbook-btn").addEventListener("click", () => openLogbookModal(currentClassId && currentClassId !== "center" ? currentClassId : "601"));
  $("#open-charts-btn").addEventListener("click", () => {
    scene?.focusIsland("center");
    openSteleModal("stele-4");
  });
  $("#help").addEventListener("click", () => $("#help-dialog").showModal());

  // 全域點擊代理
  document.addEventListener("click", (e) => {
    const closeBtn = e.target.closest(".dialog-close");
    if (closeBtn) {
      closeBtn.closest("dialog")?.close();
      return;
    }

    const focusBtn = e.target.closest("[data-focus-island]");
    if (focusBtn) {
      scene?.focusIsland(focusBtn.dataset.focusIsland);
      return;
    }

    const museumBtn = e.target.closest("[data-enter-museum]");
    if (museumBtn) {
      scene?.enterBuilding(museumBtn.dataset.enterMuseum);
      return;
    }

    const logbookBtn = e.target.closest("[data-open-logbook]");
    if (logbookBtn) {
      openLogbookModal(logbookBtn.dataset.openLogbook);
      return;
    }

    const steleBtn = e.target.closest("[data-open-stele]");
    if (steleBtn) {
      openSteleModal(steleBtn.dataset.openStele);
      return;
    }

    const artBtn = e.target.closest("[data-open-artwork]");
    if (artBtn) {
      const id = artBtn.dataset.openArtwork;
      scene?.focusArtwork(id);
      openArtworkModal(id);
      return;
    }

    const teleportBtn = e.target.closest("[data-teleport-artwork]");
    if (teleportBtn) {
      const id = teleportBtn.dataset.teleportArtwork;
      $("#stele-dialog").close();
      scene?.focusArtwork(id);
      openArtworkModal(id);
      return;
    }

    const chartTabBtn = e.target.closest("[data-chart-tab]");
    if (chartTabBtn) {
      currentChartTab = chartTabBtn.dataset.chartTab;
      renderLeaderboardContent();
      return;
    }

    const themeBtn = e.target.closest("[data-theme]");
    if (themeBtn) {
      applyTheme(themeBtn.dataset.theme);
      return;
    }
  });

  // 雙重人氣投票
  $("#vote-cover-btn").addEventListener("click", () => {
    if (!currentArtworkId) return;
    const res = store.voteCover(currentArtworkId);
    updateArtworkVotesAndComments(res.artwork);
    renderSidebar();
    toast(res.ok ? "🎨 已為這張專輯封面投下視覺人氣票！" : "你已經幫這張封面按過讚囉！");
  });

  $("#vote-music-btn").addEventListener("click", () => {
    if (!currentArtworkId) return;
    const res = store.voteMusic(currentArtworkId);
    updateArtworkVotesAndComments(res.artwork);
    renderSidebar();
    toast(res.ok ? "🎵 已為這首心音旋律投下共鳴票！" : "你已經幫這首音樂共鳴過囉！");
  });

  // 自訂留言送出
  $("#comment-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!currentArtworkId) return;
    const input = $("#comment-input");
    const res = store.addComment(currentArtworkId, input.value);
    if (res.ok) {
      input.value = "";
      updateArtworkVotesAndComments(res.artwork);
      toast("❤️ 暖心留言已張貼！");
    }
  });

  // 上一幅 / 下一幅
  $("#artwork-prev").addEventListener("click", () => stepClassArtwork(-1));
  $("#artwork-next").addEventListener("click", () => stepClassArtwork(1));

  // 角色對話框互動
  $("#char-next-line").addEventListener("click", () => {
    if (!activeChar) return;
    activeCharLineIdx = (activeCharLineIdx + 1) % activeChar.lines.length;
    $("#char-speech").textContent = activeChar.lines[activeCharLineIdx];
  });
  $("#char-go-song").addEventListener("click", (e) => {
    const artId = e.currentTarget.dataset.recArtwork;
    if (!artId) return;
    $("#character-dialog").close();
    openArtworkModal(artId);
  });

  // 渲染罐頭貼紙按鈕並直接綁定點擊事件
  $("#canned-stickers").innerHTML = CANNED_COMMENTS.map(
    (text) => `<button type="button" class="sticker-btn" data-canned="${esc(text)}">${esc(text)}</button>`
  ).join("");
  $("#canned-stickers").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-canned]");
    if (!btn || !currentArtworkId) return;
    const res = store.addComment(currentArtworkId, btn.dataset.canned);
    if (res.ok) {
      updateArtworkVotesAndComments(res.artwork);
      toast("❤️ 已送出暖心貼紙！");
    }
  });

  // 航行成長日誌與心靈領航員證書
  let selectedSelIds = [];
  let teacherMode = false;
  let teacherPasscode = "";
  let lastCertSvg = "";

  function renderSelPicker() {
    $("#sel-pills").innerHTML = SEL_DIMENSIONS.map((d) => {
      const active = selectedSelIds.includes(d.id);
      return `<button type="button" class="sel-pill ${active ? "selected" : ""}" data-sel-id="${esc(d.id)}">${esc(d.label)}</button>`;
    }).join("");

    const scaffoldBox = $("#sel-scaffold-box");
    const chosen = SEL_DIMENSIONS.filter((d) => selectedSelIds.includes(d.id));
    if (chosen.length) {
      scaffoldBox.hidden = false;
      scaffoldBox.innerHTML = chosen
        .map((d) => `<div><strong>${esc(d.shortLabel)} 寫作提示：</strong>${esc(d.scaffold)}</div>`)
        .join("");
    } else {
      scaffoldBox.hidden = true;
      scaffoldBox.innerHTML = "";
    }
  }

  function validateLogForm() {
    const author = $("#log-author").value.trim();
    const content = $("#log-content").value.trim();
    const len = content.length;
    const countEl = $("#log-char-count");
    countEl.textContent = `${len} / 30 字`;
    countEl.classList.toggle("ok", len >= 30);

    const ready =
      Boolean(author) &&
      selectedSelIds.length >= 1 &&
      selectedSelIds.length <= 2 &&
      $("#chk-privacy").checked &&
      $("#chk-caring").checked &&
      len >= 30;
    $("#log-submit-btn").disabled = !ready;
  }

  function renderLogbookWall() {
    const cls = $("#logbook-filter-class").value;
    const approved = logbookStore.getApprovedByClass(cls);
    $("#logbook-approved-list").innerHTML =
      approved
        .map(
          (l) => `
        <article class="log-card">
          <div class="log-card-head">
            <strong>${esc(l.classId)} · ${esc(l.author)}</strong>
            <span class="small">${new Date(l.createdAt).toLocaleDateString("zh-TW")}</span>
          </div>
          <div class="log-card-tags">
            ${(l.selTags || []).map((t) => `<span class="log-tag-chip">${esc(t)}</span>`).join("")}
          </div>
          <p class="log-card-body">${esc(l.content)}</p>
        </article>`
        )
        .join("") || '<p class="small">目前本班尚未有已公開的成長日誌，快成為第一位領航員吧！</p>';

    const modPanel = $("#teacher-mod-panel");
    const tBtn = $("#teacher-mode-btn");
    tBtn.classList.toggle("active", teacherMode);
    tBtn.textContent = teacherMode ? "🔓 已開啟教師審核" : "🔑 教師審核模式";
    modPanel.hidden = !teacherMode;

    if (teacherMode) {
      const allLogs = logbookStore.getAllByClass("");
      const statusOrder = { pending: 0, approved: 1, rejected: 2 };
      allLogs.sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));
      const pendingCnt = allLogs.filter((l) => l.status === "pending").length;
      const statusText = { pending: "⏳ 待審核", approved: "✅ 已公開", rejected: "🙈 已隱藏" };
      modPanel.querySelector("h4").textContent = `🛡️ 教師審核管理區（全學年待審核 ${pendingCnt} 筆／共 ${allLogs.length} 筆）`;
      $("#teacher-mod-list").innerHTML =
        allLogs
          .map(
            (l) => `
          <article class="log-card">
            <div class="log-card-head">
              <strong>${esc(l.classId)} · ${esc(l.author)}</strong>
              <span>${statusText[l.status] || l.status}</span>
            </div>
            <p class="log-card-body">${esc(l.content)}</p>
            <div class="mod-actions">
              <button type="button" data-mod-id="${esc(l.id)}" data-mod-status="approved">✓ 通過公開</button>
              <button type="button" data-mod-id="${esc(l.id)}" data-mod-status="rejected">✕ 隱藏</button>
            </div>
          </article>`
          )
          .join("") || '<p class="small">目前全學年尚無任何日誌紀錄。</p>';
    }
  }

  openLogbookModal = function (classId = "601") {
    const valid = ["601", "602", "603", "604", "605", "606", "607"].includes(classId) ? classId : "601";
    $("#logbook-filter-class").value = valid;
    $("#log-class").value = valid;
    renderSelPicker();
    renderLogbookWall();
    validateLogForm();
    const dlg = $("#logbook-dialog");
    if (!dlg.open) dlg.showModal();
  }

  $("#logbook-filter-class").addEventListener("change", renderLogbookWall);
  $("#sel-pills").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-sel-id]");
    if (!btn) return;
    const id = btn.dataset.selId;
    if (selectedSelIds.includes(id)) {
      selectedSelIds = selectedSelIds.filter((x) => x !== id);
    } else {
      if (selectedSelIds.length >= 2) {
        toast("最多選擇 2 個最有感的成長方向喔！");
        return;
      }
      selectedSelIds.push(id);
    }
    renderSelPicker();
    validateLogForm();
  });

  ["#log-author", "#chk-privacy", "#chk-caring", "#log-content"].forEach((sel) => {
    $(sel).addEventListener("input", validateLogForm);
    $(sel).addEventListener("change", validateLogForm);
  });

  $("#teacher-mode-btn").addEventListener("click", async () => {
    if (teacherMode) {
      teacherMode = false;
      teacherPasscode = "";
      renderLogbookWall();
      return;
    }
    const code = window.prompt("請輸入教師審核密碼：");
    if (code === null) return;
    const trimmed = code.trim();
    if (!trimmed) {
      toast("請輸入密碼。");
      return;
    }
    toast("正在驗證教師權限…");
    const verified = await logbookStore.verifyTeacher(trimmed);
    if (verified) {
      teacherMode = true;
      teacherPasscode = trimmed;
      renderLogbookWall();
      toast("🔓 已進入教師審核模式，正在同步最新日誌…");
      const ok = await logbookStore.loadRemote();
      if (ok) renderLogbookWall();
    } else {
      toast("密碼不正確，請再試一次。");
    }
  });

  $("#teacher-mod-list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mod-id]");
    if (!btn) return;
    logbookStore.setStatus(btn.dataset.modId, btn.dataset.modStatus, teacherPasscode);
    renderLogbookWall();
    toast(btn.dataset.modStatus === "approved" ? "✓ 已通過並公開至班級日誌牆" : "已將該日誌隱藏");
  });

  $("#logbook-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const classId = $("#log-class").value;
    const author = $("#log-author").value.trim();
    const content = $("#log-content").value.trim();
    const selTags = SEL_DIMENSIONS.filter((d) => selectedSelIds.includes(d.id)).map((d) => d.shortLabel);

    logbookStore.submitLog({
      classId,
      author,
      selTags,
      responsibleChecked: true,
      content
    });

    lastCertSvg = buildNavigatorCertificateSvg({ classId, author, selTags });
    $("#certificate-sheet").innerHTML = `<img alt="心靈領航員證書" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(lastCertSvg)}">`;

    $("#log-author").value = "";
    $("#log-content").value = "";
    $("#chk-privacy").checked = false;
    $("#chk-caring").checked = false;
    selectedSelIds = [];
    renderSelPicker();
    validateLogForm();
    renderLogbookWall();

    $("#logbook-dialog").close();
    $("#certificate-dialog").showModal();
    toast("🎉 航行成長日誌已送出（待老師審核公開），恭喜獲得心靈領航員證書！");
  });

  $("#download-cert-png").addEventListener("click", async () => {
    if (!lastCertSvg) return;
    try {
      const blob = await certificateSvgToPngBlob(lastCertSvg);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "心靈領航員證書.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast("證書 PNG 產生失敗，請使用列印／另存 PDF 功能。");
    }
  });
  $("#print-cert-btn").addEventListener("click", () => window.print());

  // 我的小畫家替身換裝 Modal
  let avatarDraft = avatarStore.getProfile();

  function renderAvatarForm() {
    $("#avatar-role-tabs").innerHTML = AVATAR_OPTIONS.roles
      .map(
        (r) =>
          `<button type="button" class="${avatarDraft.role === r.id ? "selected" : ""}" data-av-role="${r.id}">${esc(r.label)}</button>`
      )
      .join("");

    const isStudent = avatarDraft.role === "student";
    $("#avatar-student-fields").hidden = !isStudent;
    $("#avatar-guest-fields").hidden = isStudent;
    $("#av-guest-label").textContent =
      avatarDraft.role === "teacher" ? "老師稱呼（免填座號）" : "家長／來賓稱呼（免填座號）";
    $("#av-nick-guest").placeholder =
      avatarDraft.role === "teacher" ? "例：視覺藝術老師" : "例：小叡媽媽／來賓小畫家";

    $("#avatar-hair-styles").innerHTML = AVATAR_OPTIONS.hairStyles
      .map(
        (h) =>
          `<button type="button" class="sel-pill ${avatarDraft.hairStyle === h.id ? "selected" : ""}" data-av-hair="${h.id}">${esc(h.label)}</button>`
      )
      .join("");

    $("#avatar-hats").innerHTML = AVATAR_OPTIONS.hats
      .map(
        (h) =>
          `<button type="button" class="sel-pill ${avatarDraft.hat === h.id ? "selected" : ""}" data-av-hat="${h.id}">${esc(h.label)}</button>`
      )
      .join("");

    $("#avatar-hair-colors").innerHTML = AVATAR_OPTIONS.hairColors
      .map(
        (c) =>
          `<button type="button" class="color-dot ${avatarDraft.hairColor === c.hex ? "selected" : ""}" style="background:${c.hex}" title="${esc(c.name)}" data-av-hcolor="${c.hex}"></button>`
      )
      .join("");

    $("#avatar-outfit-colors").innerHTML = AVATAR_OPTIONS.outfitColors
      .map(
        (c) =>
          `<button type="button" class="color-dot ${avatarDraft.outfitColor === c.hex ? "selected" : ""}" style="background:${c.hex}" title="${esc(c.name)}" data-av-ocolor="${c.hex}"></button>`
      )
      .join("");
  }

  function openAvatarModal() {
    avatarDraft = avatarStore.getProfile();
    $("#av-class").value = avatarDraft.classId || "601";
    $("#av-seat").value = avatarDraft.seatNumber || "01";
    if (avatarDraft.role === "student") {
      $("#av-nick-student").value = avatarDraft.nickname || "小畫家";
    } else {
      $("#av-nick-guest").value = avatarDraft.nickname || (avatarDraft.role === "teacher" ? "策展老師" : "來賓小畫家");
    }
    renderAvatarForm();
    const dlg = $("#avatar-dialog");
    if (!dlg.open) dlg.showModal();
  }

  $("#avatar-dialog").addEventListener("click", (e) => {
    const r = e.target.closest("[data-av-role]");
    if (r) {
      avatarDraft.role = r.dataset.avRole;
      renderAvatarForm();
      return;
    }
    const h = e.target.closest("[data-av-hair]");
    if (h) {
      avatarDraft.hairStyle = h.dataset.avHair;
      renderAvatarForm();
      return;
    }
    const hat = e.target.closest("[data-av-hat]");
    if (hat) {
      avatarDraft.hat = hat.dataset.avHat;
      renderAvatarForm();
      return;
    }
    const hc = e.target.closest("[data-av-hcolor]");
    if (hc) {
      avatarDraft.hairColor = hc.dataset.avHcolor;
      renderAvatarForm();
      return;
    }
    const oc = e.target.closest("[data-av-ocolor]");
    if (oc) {
      avatarDraft.outfitColor = oc.dataset.avOcolor;
      renderAvatarForm();
    }
  });

  $("#avatar-skip-btn").addEventListener("click", () => {
    const saved = avatarStore.saveProfile(avatarDraft);
    scene?.setPlayerProfile(saved);
    $("#avatar-dialog").close();
  });

  $("#avatar-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (avatarDraft.role === "student") {
      avatarDraft.classId = $("#av-class").value;
      avatarDraft.seatNumber = $("#av-seat").value.trim();
      avatarDraft.nickname = $("#av-nick-student").value.trim() || "小畫家";
    } else {
      avatarDraft.nickname =
        $("#av-nick-guest").value.trim() || (avatarDraft.role === "teacher" ? "策展老師" : "來賓小畫家");
    }
    const saved = avatarStore.saveProfile(avatarDraft);
    scene?.setPlayerProfile(saved);
    $("#avatar-dialog").close();
    toast(`🎨 歡迎 ${formatDisplayName(saved)}！快走進美術館逛逛吧！`);
  });

  // 觸控 D-Pad
  const dpadMap = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  };
  $$(".dpad-btn").forEach((btn) => {
    const dir = dpadMap[btn.dataset.dir];
    if (!dir) return;
    const start = (e) => {
      e.preventDefault();
      scene?.setMoveInput(dir[0], dir[1]);
    };
    const stop = () => scene?.setMoveInput(0, 0);
    btn.addEventListener("pointerdown", start);
    btn.addEventListener("pointerup", stop);
    btn.addEventListener("pointerleave", stop);
    btn.addEventListener("pointercancel", stop);
  });
}

// =========================================================================
// 初始化 3D 場景與資料
// =========================================================================
async function init() {
  bindEvents();
  renderSidebar();
  applyTheme(theme);
  applyLighting(lighting);
  applyReduced(reduced);

  // 若已設定 GAS_API_URL，背景同步全校即時票數、留言與成長日誌
  Promise.all([store.loadRemote(), logbookStore.loadRemote()]).then(([sOk, lOk]) => {
    if (sOk) renderSidebar();
    if (lOk && $("#logbook-dialog")?.open) renderLogbookWall();
  });

  let hasWebGL = false;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    hasWebGL = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    hasWebGL = false;
  }

  if (!hasWebGL) {
    $("#map-status").textContent = "此瀏覽器暫不支援 WebGL 3D，請使用左側導覽列瀏覽所有作品與排行榜。";
    return;
  }

  let visitorPollTimer = null;
  let activeMuseumRoomId = null;

  async function syncRoomVisitors(roomId, sendHeartbeat = false) {
    if (!roomId || activeMuseumRoomId !== roomId) return;
    if (sendHeartbeat) {
      avatarStore.recordVisit(roomId);
    }
    await avatarStore.loadRecentVisitors();
    if (activeMuseumRoomId === roomId) {
      scene?.setVisitors(avatarStore.getVisitorsForRoom(roomId));
    }
  }

  try {
    const { createScene } = await import("./scene.mjs?v=34");
    scene = createScene($("#scene"), {
      artworks: store.getAllArtworks(),
      onSelectIsland: () => {},
      onSelectStele: openSteleModal,
      onSelectArtwork: openArtworkModal,
      onSelectCharacter: openCharacterModal,
      onSelectVisitor: (v) =>
        toast(
          v.isOnline
            ? `🟢 ${v.displayName} 目前正在這間美術館逛展喔！`
            : `👋 ${v.displayName} 剛來逛過這間美術館喔！`
        ),
      onEnterMuseum: async (roomId) => {
        if (visitorPollTimer) {
          clearInterval(visitorPollTimer);
          visitorPollTimer = null;
        }
        activeMuseumRoomId = roomId || null;
        if (!roomId) return;
        await syncRoomVisitors(roomId, true);
        visitorPollTimer = setInterval(() => {
          if (document.hidden || activeMuseumRoomId !== roomId) return;
          syncRoomVisitors(roomId, true);
        }, 18000);
      },
      onSelectLogbook: openLogbookModal,
      onFocusChange: updateFocusUI,
      onFailure: () => {
        $("#map-status").hidden = false;
        $("#map-status").textContent = "3D 場景暫時中斷，請重新整理或使用左側清單探索。";
      }
    });
    scene.setPlayerProfile(avatarStore.getProfile());
    scene.setTheme(theme);
    scene.setLighting(lighting);
    scene.setReduced(reduced);
    $("#map-status").hidden = true;
  } catch (err) {
    console.error(err);
    $("#map-status").hidden = false;
    $("#map-status").textContent = "3D 群島載入失敗，請使用左側清單探索作品。";
  }
}

init();
