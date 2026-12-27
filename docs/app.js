const DEFAULT_SOURCE_URL = "https://c3h999.github.io/serepo/apps.json";

const state = {
  source: null,
  filter: "all",
  sourceUrl: DEFAULT_SOURCE_URL,
};

function resolveSourceUrl() {
  if (location.protocol.startsWith("http") && !location.hostname.includes("localhost") && location.hostname !== "127.0.0.1") {
    return new URL("./apps.json", location.href).toString();
  }
  return DEFAULT_SOURCE_URL;
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "—";
  const mb = bytes / (1024 * 1024);
  if (mb >= 10) return `${mb.toFixed(1)} МБ`;
  if (mb >= 1) return `${mb.toFixed(2)} МБ`;
  return `${Math.round(bytes / 1024)} КБ`;
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

async function copySourceUrl(customToast) {
  try {
    await navigator.clipboard.writeText(state.sourceUrl);
  } catch {
    const input = document.createElement("textarea");
    input.value = state.sourceUrl;
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  }
  const label = document.getElementById("copy-btn-label");
  label.textContent = "Скопировано";
  showToast(customToast || "Ссылка источника скопирована");
  setTimeout(() => {
    label.textContent = "Скопировать";
  }, 1800);
}

function initTheme() {
  const saved = localStorage.getItem("serepo-theme");
  const theme = saved || (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  applyTheme(theme);

  document.getElementById("theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("serepo-theme", next);
  });
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#0A0A0C" : "#F3F3F5");
}

function initAutoHideTopbar() {
  const topbar = document.getElementById("topbar");
  let lastY = window.scrollY;
  window.addEventListener(
    "scroll",
    () => {
      const y = window.scrollY;
      if (y > 90 && y - lastY > 6) {
        topbar.classList.add("is-hidden");
      } else if (lastY - y > 4 || y < 50) {
        topbar.classList.remove("is-hidden");
      }
      lastY = y;
    },
    { passive: true }
  );
}

function wireQuickAdd() {
  const url = state.sourceUrl;
  const enc = encodeURIComponent(url);
  document.getElementById("source-url").textContent = url;
  document.getElementById("btn-feather").href = `feather://source/${url}`;
  document.getElementById("btn-altstore").href = `altstore://source?url=${enc}`;
  document.getElementById("btn-sidestore").href = `sidestore://source?url=${enc}`;
  document.getElementById("btn-scarlet").href = `scarlet://repo=${url}`;

  document.getElementById("copy-url-btn").addEventListener("click", () => copySourceUrl());
  document.getElementById("btn-esign").addEventListener("click", () => {
    copySourceUrl("Скопировано! Вставьте в ESign / KSign → Источники → +");
  });
}

function appKind(app) {
  return app.bundleIdentifier.includes("soundcloud") ? "mod" : "native";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderApps() {
  const grid = document.getElementById("apps-grid");
  const apps = (state.source?.apps || []).filter((a) =>
    state.filter === "all" ? true : appKind(a) === state.filter
  );

  if (apps.length === 0) {
    grid.innerHTML = `<div class="glass-card app-card"><p class="app-subtitle">В этой категории пока нет приложений.</p></div>`;
    return;
  }

  grid.innerHTML = apps
    .map((app, i) => {
      const latest = app.versions?.[0] || {};
      const displayTag = app._meta?.displayTag || `v${app.version || latest.version}`;
      const tags = (app._meta?.tags || [])
        .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
        .join("");
      const minOs = latest.minOSVersion || app._meta?.minOSVersion || "17.0";
      const versionsCount = app.versions?.length || 1;

      return `
        <article class="glass-card app-card" style="animation-delay: ${i * 55}ms">
          <div class="app-top">
            <img src="${escapeHtml(app.iconURL)}" alt="${escapeHtml(app.name)}" class="app-icon" loading="lazy" />
            <div class="app-meta">
              <div class="app-title-row">
                <h3 class="app-name">${escapeHtml(app.name)}</h3>
                <span class="ver-badge">${escapeHtml(displayTag)}</span>
              </div>
              <p class="app-dev">${escapeHtml(app.developerName)}</p>
            </div>
          </div>

          <p class="app-subtitle">${escapeHtml(app.subtitle)}</p>

          ${tags ? `<div class="tags">${tags}</div>` : ""}

          <div class="whats-new">
            <div class="whats-new-label">
              <span>Последнее обновление</span>
              <span>${escapeHtml(formatDate(latest.date || app.versionDate))}</span>
            </div>
            <p class="whats-new-text">${escapeHtml(latest.localizedDescription || app.versionDescription || "Актуальная сборка")}</p>
          </div>

          <div class="app-specs">
            <span>iOS ${escapeHtml(minOs)}+</span>
            <span>${escapeHtml(formatBytes(latest.size || app.size))}</span>
          </div>

          <div class="app-actions">
            <a class="btn btn-primary" href="${escapeHtml(latest.downloadURL || app.downloadURL)}">
              Скачать .ipa
            </a>
            <button
              type="button"
              class="btn btn-ghost"
              data-open-app="${escapeHtml(app.bundleIdentifier)}"
            >
              Подробнее (${versionsCount})
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-open-app]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const app = state.source.apps.find((a) => a.bundleIdentifier === btn.dataset.openApp);
      if (app) openModal(app);
    });
  });
}

function openModal(app) {
  const backdrop = document.getElementById("modal-backdrop");
  document.getElementById("modal-icon").src = app.iconURL;
  document.getElementById("modal-icon").alt = app.name;
  document.getElementById("modal-title").textContent = app.name;
  document.getElementById("modal-bundle").textContent = app.bundleIdentifier;

  const versionsHtml = (app.versions || [])
    .map(
      (v, idx) => `
      <div class="version-row">
        <div class="version-row-top">
          <div>
            <strong>v${escapeHtml(v.version)}${v.buildVersion ? ` (${escapeHtml(v.buildVersion)})` : ""}</strong>
            ${idx === 0 ? `<span class="ver-badge" style="margin-left:6px">Актуальная</span>` : ""}
          </div>
          <a class="btn btn-ghost" style="padding:6px 11px;font-size:0.78rem" href="${escapeHtml(v.downloadURL)}">
            .ipa · ${escapeHtml(formatBytes(v.size))}
          </a>
        </div>
        <div class="version-row-meta">${escapeHtml(formatDate(v.date))} · iOS ${escapeHtml(v.minOSVersion || "17.0")}+</div>
        ${v.localizedDescription ? `<p class="version-row-notes">${escapeHtml(v.localizedDescription)}</p>` : ""}
      </div>
    `
    )
    .join("");

  document.getElementById("modal-body").innerHTML = `
    <p class="modal-desc">${escapeHtml(app.localizedDescription)}</p>
    <div class="version-list">${versionsHtml}</div>
  `;

  backdrop.classList.add("open");
  backdrop.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  const backdrop = document.getElementById("modal-backdrop");
  backdrop.classList.remove("open");
  backdrop.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function initInteractions() {
  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.filter = btn.dataset.filter;
      renderApps();
    });
  });

  document.querySelectorAll("[data-guide]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-guide]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const mode = btn.dataset.guide;
      document.getElementById("guide-cert").classList.toggle("hidden", mode !== "cert");
      document.getElementById("guide-alt").classList.toggle("hidden", mode !== "alt");
    });
  });

  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
}

async function loadSource() {
  try {
    const res = await fetch("./apps.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.source = await res.json();

    const count = state.source.apps?.length || 0;
    document.getElementById("stats-pill").textContent = `${count} прил.`;
    if (state.source.generatedAt) {
      document.getElementById("updated-label").textContent = `Актуально на ${formatDate(state.source.generatedAt)} · автообновление GitHub Actions`;
    }
    renderApps();
  } catch (err) {
    document.getElementById("apps-grid").innerHTML = `
      <div class="glass-card app-card">
        <h3 class="app-name">Не удалось загрузить apps.json</h3>
        <p class="app-subtitle">${escapeHtml(err.message)}</p>
      </div>
    `;
  }
}

state.sourceUrl = resolveSourceUrl();
initTheme();
initAutoHideTopbar();
wireQuickAdd();
initInteractions();
loadSource();
