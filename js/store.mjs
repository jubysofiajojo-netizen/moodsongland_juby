import { ARTWORKS_DATA, GAS_API_URL } from "../data.js?v=29";

const STORAGE_KEY = "heart-sound-artscape-v1";

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return {
      getItem: () => null,
      setItem: () => {}
    };
  }
}

export function createStore() {
  const storage = safeStorage();
  let saved = { votes: {}, comments: {}, userVoted: {} };

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        saved = {
          votes: parsed.votes || {},
          comments: parsed.comments || {},
          userVoted: parsed.userVoted || {}
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }

  function persist() {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // ignore quota/private mode errors
    }
  }

  async function syncToGAS(payload) {
    if (!GAS_API_URL) return;
    try {
      await fetch(GAS_API_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
    } catch {
      // fail silently offline; localStorage still holds state
    }
  }

  let remoteData = null;

  async function loadRemote() {
    if (!GAS_API_URL) return false;
    try {
      const res = await fetch(`${GAS_API_URL}?t=${Date.now()}`);
      if (!res.ok) return false;
      const data = await res.json();
      if (data && typeof data === "object") {
        remoteData = {
          votes: data.votes || {},
          comments: data.comments || {}
        };
        return true;
      }
    } catch {
      // ignore offline
    }
    return false;
  }

  function getArtwork(id) {
    const base = ARTWORKS_DATA.find((a) => a.id === id);
    if (!base) return null;
    const vLocal = saved.votes[id] || {};
    const vRemote = remoteData?.votes?.[id] || {};
    const coverVotes = (Number(base.coverVotes) || 0) + Math.max(Number(vLocal.cover) || 0, Number(vRemote.cover) || 0);
    const musicVotes = (Number(base.musicVotes) || 0) + Math.max(Number(vLocal.music) || 0, Number(vRemote.music) || 0);
    const mergedComments = [...(base.comments || []), ...(remoteData?.comments?.[id] || [])];
    for (const c of saved.comments[id] || []) {
      if (!mergedComments.includes(c)) mergedComments.push(c);
    }
    return {
      ...base,
      coverVotes,
      musicVotes,
      comments: mergedComments,
      hasVotedCover: Boolean(saved.userVoted[`${id}:cover`]),
      hasVotedMusic: Boolean(saved.userVoted[`${id}:music`])
    };
  }

  function getAllArtworks() {
    return ARTWORKS_DATA.map((a) => getArtwork(a.id));
  }

  function getByClass(className) {
    return getAllArtworks().filter((a) => a.className === className);
  }

  function voteCover(id) {
    const key = `${id}:cover`;
    if (saved.userVoted[key]) {
      return { ok: false, reason: "already_voted", artwork: getArtwork(id) };
    }
    saved.votes[id] = saved.votes[id] || { cover: 0, music: 0 };
    saved.votes[id].cover = (saved.votes[id].cover || 0) + 1;
    saved.userVoted[key] = true;
    persist();
    syncToGAS({ action: "vote", type: "cover", id });
    return { ok: true, artwork: getArtwork(id) };
  }

  function voteMusic(id) {
    const key = `${id}:music`;
    if (saved.userVoted[key]) {
      return { ok: false, reason: "already_voted", artwork: getArtwork(id) };
    }
    saved.votes[id] = saved.votes[id] || { cover: 0, music: 0 };
    saved.votes[id].music = (saved.votes[id].music || 0) + 1;
    saved.userVoted[key] = true;
    persist();
    syncToGAS({ action: "vote", type: "music", id });
    return { ok: true, artwork: getArtwork(id) };
  }

  function addComment(id, text) {
    const clean = String(text || "").trim().slice(0, 120);
    if (!clean) return { ok: false, artwork: getArtwork(id) };
    saved.comments[id] = saved.comments[id] || [];
    saved.comments[id].push(clean);
    persist();
    syncToGAS({ action: "comment", id, text: clean });
    return { ok: true, artwork: getArtwork(id) };
  }

  function getTopCoverCharts(limit = 10) {
    return getAllArtworks()
      .sort((a, b) => b.coverVotes - a.coverVotes || b.musicVotes - a.musicVotes)
      .slice(0, limit);
  }

  function getTopMusicCharts(limit = 10) {
    return getAllArtworks()
      .sort((a, b) => b.musicVotes - a.musicVotes || b.coverVotes - a.coverVotes)
      .slice(0, limit);
  }

  return {
    getArtwork,
    getAllArtworks,
    getByClass,
    voteCover,
    voteMusic,
    addComment,
    getTopCoverCharts,
    getTopMusicCharts,
    loadRemote
  };
}
