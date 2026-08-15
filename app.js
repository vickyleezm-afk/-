const photos = window.PHOTO_DATA?.photos || [];
const storageKey = "medical-style-selector-v1";

const labels = {
  project: {
    all: "全部",
    shape: "轮廓/注射/塑形",
    laser: "光电/抗衰/修复",
    skin: "皮肤管理/肤质改善",
    clinic: "到院体验/空间确认",
    doctor: "医生沟通/信任建立",
    reference: "美学偏好/参考灵感"
  },
  style: {
    clean: "专业洁净",
    "natural-glow": "自然透亮",
    "precision-tech": "精准科技",
    "defined-contour": "轮廓精致",
    "trusted-pro": "可信专业",
    "soft-refined": "柔和精致",
    "natural-safe": "自然保守",
    "refined-lift": "精致提升",
    "young-bright": "年轻活力",
    "premium-clean": "高级干净"
  },
  tag: {
    laser: "光电抗衰",
    skin: "皮肤管理",
    clinic: "机构环境",
    beauty: "美学护理",
    shape: "微整塑形",
    doctor: "医生形象",
    reference: "参考灵感"
  },
  priority: {
    recommended: "推荐",
    talking: "沟通",
    backup: "备选"
  }
};

function label(type, value) {
  return labels[type]?.[value] || value;
}

function tagsOf(photo) {
  if (Array.isArray(photo.tags)) return photo.tags;
  if (!photo.tags) return [];
  return [photo.tags];
}

const state = {
  activeProject: "all",
  activeStatus: "all",
  query: "",
  currentId: null,
  decisions: {},
  fields: {
    clientName: "",
    doctorName: "",
    goalText: "",
    doctorNote: "",
    riskLevel: "低风险沟通"
  }
};

const $ = (id) => document.getElementById(id);

function loadState() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return;
  try {
    const saved = JSON.parse(raw);
    Object.assign(state.decisions, saved.decisions || {});
    Object.assign(state.fields, saved.fields || {});
  } catch {
    localStorage.removeItem(storageKey);
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify({
    decisions: state.decisions,
    fields: state.fields
  }));
}

function decisionOf(id) {
  return state.decisions[id] || { status: "none", note: "" };
}

function setDecision(id, status) {
  const existing = decisionOf(id);
  state.decisions[id] = { ...existing, status };
  saveState();
  render();
}

function projects() {
  return ["all", ...Array.from(new Set(photos.map((photo) => photo.project)))];
}

function filteredPhotos() {
  return photos.filter((photo) => {
    const decision = decisionOf(photo.id);
    const haystack = [
      photo.title,
      photo.originalName,
      photo.project,
      label("project", photo.project),
      photo.style,
      label("style", photo.style),
      ...tagsOf(photo),
      ...tagsOf(photo).map((tag) => label("tag", tag))
    ].join(" ").toLowerCase();
    const matchesProject = state.activeProject === "all" || photo.project === state.activeProject;
    const matchesStatus = state.activeStatus === "all" || decision.status === state.activeStatus;
    const matchesQuery = !state.query || haystack.includes(state.query.toLowerCase());
    return matchesProject && matchesStatus && matchesQuery;
  });
}

function renderFilters() {
  $("projectFilters").innerHTML = projects().map((project) => `
    <button class="${state.activeProject === project ? "active" : ""}" data-project="${project}">${label("project", project)}</button>
  `).join("");
}

function renderGallery() {
  const list = filteredPhotos();
  $("gallery").innerHTML = list.map((photo) => {
    const decision = decisionOf(photo.id);
    const statusClass = decision.status === "none" ? "" : `is-${decision.status}`;
    return `
      <article class="photo-card ${statusClass}" data-id="${photo.id}">
        <button class="image-button" data-open="${photo.id}">
          <img src="${photo.src}" alt="${photo.title}" loading="lazy" />
          <span class="badge">${photo.id}</span>
        </button>
        <div class="card-meta">
          <div>
            <strong>${label("style", photo.style)}</strong>
            <span>${label("project", photo.project)}</span>
          </div>
          <small>${label("priority", photo.priority)}</small>
        </div>
        <div class="quick-actions">
          <button data-id="${photo.id}" data-status="like" class="${decision.status === "like" ? "selected" : ""}">喜欢</button>
          <button data-id="${photo.id}" data-status="hold" class="${decision.status === "hold" ? "selected" : ""}">待定</button>
          <button data-id="${photo.id}" data-status="reject" class="${decision.status === "reject" ? "selected" : ""}">排除</button>
        </div>
      </article>
    `;
  }).join("") || `<div class="empty">没有匹配的照片，换个筛选条件试试。</div>`;
}

function renderStats() {
  const counts = { like: 0, hold: 0, reject: 0 };
  Object.values(state.decisions).forEach((item) => {
    if (counts[item.status] !== undefined) counts[item.status] += 1;
  });
  const finished = counts.like + counts.hold + counts.reject;
  $("likedCount").textContent = counts.like;
  $("holdCount").textContent = counts.hold;
  $("rejectCount").textContent = counts.reject;
  $("progressText").textContent = `${finished} / ${photos.length}`;
  $("progressBar").style.width = `${photos.length ? (finished / photos.length) * 100 : 0}%`;
}

function render() {
  renderFilters();
  renderGallery();
  renderStats();
}

function openDetail(id) {
  const photo = photos.find((item) => item.id === id);
  if (!photo) return;
  state.currentId = id;
  $("detailImage").src = photo.src;
  $("detailImage").alt = photo.title;
  $("detailProject").textContent = label("project", photo.project);
  $("detailTitle").textContent = `${photo.id} ${photo.title}`;
  $("detailStyle").textContent = `${label("style", photo.style)} · ${tagsOf(photo).map((tag) => label("tag", tag)).join(" / ")}`;
  $("photoNote").value = decisionOf(id).note || "";
  $("detailDialog").showModal();
}

function selectedBy(status) {
  return photos.filter((photo) => decisionOf(photo.id).status === status);
}

function summaryText() {
  const liked = selectedBy("like");
  const hold = selectedBy("hold");
  const rejected = selectedBy("reject");
  const noteLines = photos
    .map((photo) => ({ photo, decision: decisionOf(photo.id) }))
    .filter((item) => item.decision.note)
    .map((item) => `${item.photo.id} ${label("style", item.photo.style)}: ${item.decision.note}`);

  return [
    `医美风格确认单`,
    `顾客：${state.fields.clientName || "未填写"}`,
    `医生/咨询师：${state.fields.doctorName || "未填写"}`,
    `沟通风险：${state.fields.riskLevel}`,
    `本次目标：${state.fields.goalText || "未填写"}`,
    ``,
    `喜欢方向（${liked.length}）：${liked.map((p) => `${p.id}-${label("style", p.style)}`).join("，") || "无"}`,
    `待定方向（${hold.length}）：${hold.map((p) => `${p.id}-${label("style", p.style)}`).join("，") || "无"}`,
    `排除方向（${rejected.length}）：${rejected.map((p) => `${p.id}-${label("style", p.style)}`).join("，") || "无"}`,
    ``,
    `顾客反馈：`,
    noteLines.join("\n") || "无",
    ``,
    `医生建议：${state.fields.doctorNote || "未填写"}`,
    `生成时间：${new Date().toLocaleString()}`
  ].join("\n");
}

function showSummary() {
  const text = summaryText();
  $("summaryContent").innerHTML = `<pre>${text.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]))}</pre>`;
  $("summaryDialog").showModal();
}

function bindFields() {
  ["clientName", "doctorName", "goalText", "doctorNote", "riskLevel"].forEach((id) => {
    const el = $(id);
    el.addEventListener("input", () => {
      state.fields[id] = el.value;
      saveState();
    });
  });
  hydrateFields();
}

function hydrateFields() {
  ["clientName", "doctorName", "goalText", "doctorNote", "riskLevel"].forEach((id) => {
    $(id).value = state.fields[id] || "";
  });
}

document.addEventListener("click", (event) => {
  const project = event.target.closest("[data-project]")?.dataset.project;
  if (project) {
    state.activeProject = project;
    render();
    return;
  }

  const statusBtn = event.target.closest("[data-status]");
  if (statusBtn && statusBtn.dataset.id) {
    setDecision(statusBtn.dataset.id, statusBtn.dataset.status);
    return;
  }

  const openId = event.target.closest("[data-open]")?.dataset.open;
  if (openId) openDetail(openId);
});

$("statusTabs").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-status]");
  if (!button) return;
  state.activeStatus = button.dataset.status;
  $("statusTabs").querySelectorAll("button").forEach((item) => item.classList.toggle("active", item === button));
  renderGallery();
});

$("searchInput").addEventListener("input", (event) => {
  state.query = event.target.value.trim();
  renderGallery();
});

$("clearFilters").addEventListener("click", () => {
  state.activeProject = "all";
  state.activeStatus = "all";
  state.query = "";
  $("searchInput").value = "";
  $("statusTabs").querySelectorAll("button").forEach((button) => {
    button.classList.toggle("active", button.dataset.status === "all");
  });
  render();
});

$("resetSession").addEventListener("click", () => {
  state.decisions = {};
  state.fields = {
    clientName: "",
    doctorName: "",
    goalText: "",
    doctorNote: "",
    riskLevel: "低风险沟通"
  };
  localStorage.removeItem(storageKey);
  hydrateFields();
  render();
});

$("closeDialog").addEventListener("click", () => $("detailDialog").close());
$("closeSummary").addEventListener("click", () => $("summaryDialog").close());
$("exportBtn").addEventListener("click", showSummary);
$("compareBtn").addEventListener("click", () => {
  state.activeStatus = "like";
  $("statusTabs").querySelectorAll("button").forEach((button) => {
    button.classList.toggle("active", button.dataset.status === "like");
  });
  renderGallery();
});

document.querySelector(".decision-row").addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action || !state.currentId) return;
  setDecision(state.currentId, action);
});

$("photoNote").addEventListener("input", (event) => {
  if (!state.currentId) return;
  const existing = decisionOf(state.currentId);
  state.decisions[state.currentId] = { ...existing, note: event.target.value };
  saveState();
});

$("copySummary").addEventListener("click", async () => {
  await navigator.clipboard.writeText(summaryText());
  $("copySummary").textContent = "已复制";
  setTimeout(() => $("copySummary").textContent = "复制确认单", 1200);
});

loadState();
bindFields();
render();
