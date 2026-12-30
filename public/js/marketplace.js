(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[c]);
  const safeExternalUrl = (value) => {
    try {
      const url = new URL(String(value ?? ""));
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return "";
      return url.href;
    } catch {
      return "";
    }
  };
  const safeInternalReturnTo = (value) => {
    const fallback = "/dashboard.html";
    if (typeof value !== "string" || !value.trim()) return fallback;
    try {
      const url = new URL(value, window.location.origin);
      if (url.origin !== window.location.origin || !url.pathname.startsWith("/") || url.pathname.startsWith("//")) return fallback;
      return `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return fallback;
    }
  };
  window.BHMarketplaceSecurity = Object.freeze({ safeExternalUrl, safeInternalReturnTo });
  const money = (amount, currency = "USD") => {
    const symbol = currency === "LRD" ? "LRD" : "USD";
    return new Intl.NumberFormat("en-US", { style: "currency", currency: symbol, maximumFractionDigits: 0 }).format(Number(amount || 0));
  };
  const showMessage = (node, message, type = "info") => {
    if (!node) return;
    node.textContent = message;
    node.className = `bh-message ${type}`;
    node.hidden = false;
  };
  const hideMessage = (node) => { if (node) node.hidden = true; };
  const waitForAuth = () => window.BHAuthReady || new Promise((resolve) => window.addEventListener("bh-auth-ready", () => resolve(), { once: true }));

  async function api(path, { method = "GET", body, auth = false } = {}) {
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth) {
      const token = await window.BHAuth?.getIdToken?.();
      if (!token) throw new Error("Please sign in to continue.");
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store"
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.detail || payload.message || payload.status || `Request failed (${response.status}).`);
    }
    return payload;
  }

  function projectCard(project) {
    const skills = (project.required_skills || []).slice(0, 4).map((skill) => `<span class="bh-chip">${esc(skill)}</span>`).join("");
    const action = project.status === "published" ? `<a href="/project-detail.html?id=${encodeURIComponent(project.id)}" class="button button-primary">VIEW PROJECT</a>` : '<span class="bh-chip">Not publicly listed</span>';
    return `
      <article class="bh-project-card">
        <div class="bh-card-top"><span class="bh-category">${esc(project.category)}</span><span class="bh-status">${esc(project.status)}</span></div>
        <h3>${esc(project.title)}</h3>
        <p class="bh-card-description">${esc(project.description)}</p>
        <div class="bh-project-meta">
          <span><strong>Location</strong> ${esc(project.location)}</span>
          <span><strong>Budget</strong> ${esc(money(project.budget, project.currency))}</span>
          <span><strong>Duration</strong> ${esc(project.duration)}</span>
        </div>
        <div class="bh-chip-row">${skills}</div>
        ${action}
      </article>`;
  }

  function builderCard(builder) {
    const skills = (builder.skills || []).slice(0, 4).map((skill) => `<span class="bh-chip">${esc(skill)}</span>`).join("");
    const initial = esc((builder.display_name || "B").trim().charAt(0).toUpperCase());
    const avatarUrl = safeExternalUrl(builder.avatar_url);
    return `
      <article class="bh-builder-card">
        <div class="bh-builder-avatar">${avatarUrl ? `<img src="${esc(avatarUrl)}" alt="">` : initial}</div>
        <h3>${esc(builder.display_name)}</h3>
        <p class="bh-builder-location">${esc(builder.location || "Location not listed")}</p>
        <p>${esc(builder.bio || "BuilderHub community member.")}</p>
        <div class="bh-chip-row">${skills}</div>
        <a class="text-link" href="/builder.html?uid=${encodeURIComponent(builder.id)}">VIEW PROFILE →</a>
      </article>`;
  }

  async function initProjects() {
    const list = $("projectList");
    if (!list) return;
    const count = $("projectCount");
    const empty = $("emptyState");
    const status = $("projectLoadMessage");
    let projects = [];
    try {
      projects = await api("/api/gaihp/marketplace/projects");
      if (!Array.isArray(projects)) throw new Error("The marketplace returned an unexpected response.");
      hideMessage(status);
    } catch (error) {
      list.innerHTML = "";
      if (count) count.textContent = "Unavailable";
      if (empty) empty.hidden = true;
      showMessage(status, `Marketplace is not ready yet: ${error.message}`, "error");
      return;
    }

    const search = $("projectSearch");
    const category = $("categoryFilter");
    const location = $("locationFilter");
    const clear = $("clearFilters");

    const categories = [...new Set(projects.map((p) => p.category).filter(Boolean))].sort();
    if (category) {
      const selected = category.value;
      category.innerHTML = '<option value="">All categories</option>' + categories.map((value) => `<option value="${esc(value)}">${esc(value)}</option>`).join("");
      category.value = selected;
    }

    function render() {
      const term = (search?.value || "").trim().toLowerCase();
      const selectedCategory = category?.value || "";
      const selectedLocation = (location?.value || "").trim().toLowerCase();
      const filtered = projects.filter((p) => {
        const text = [p.title, p.description, p.category, p.project_type, p.location, ...(p.required_skills || [])].join(" ").toLowerCase();
        return text.includes(term) && (!selectedCategory || p.category === selectedCategory) && (!selectedLocation || String(p.location || "").toLowerCase().includes(selectedLocation));
      });
      list.innerHTML = filtered.map(projectCard).join("");
      if (count) count.textContent = `${filtered.length} ${filtered.length === 1 ? "project" : "projects"}`;
      if (empty) empty.hidden = filtered.length !== 0;
    }

    [search, category, location].filter(Boolean).forEach((control) => {
      control.addEventListener("input", render);
      control.addEventListener("change", render);
    });
    clear?.addEventListener("click", () => {
      if (search) search.value = "";
      if (category) category.value = "";
      if (location) location.value = "";
      render();
    });
    render();
  }

  async function initProjectDetail() {
    const root = $("projectDetail");
    if (!root) return;
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      root.innerHTML = '<div class="bh-empty-state"><h2>Project not found</h2><p>No project ID was supplied.</p></div>';
      return;
    }
    try {
      const p = await api(`/api/gaihp/marketplace/projects/${encodeURIComponent(id)}`);
      document.title = `${p.title} | BuilderHub`;
      root.innerHTML = `
        <article class="bh-detail-card">
          <div class="bh-detail-heading">
            <span class="bh-category">${esc(p.category)}</span>
            <span class="bh-status">${esc(p.status)}</span>
            <h1>${esc(p.title)}</h1>
            <p>${esc(p.location)}</p>
          </div>
          <div class="bh-detail-grid">
            <div class="bh-detail-main">
              <section><h2>Project Description</h2><p>${esc(p.description)}</p></section>
              <section><h2>Required Skills</h2><div class="bh-chip-row">${(p.required_skills || []).map((s) => `<span class="bh-chip">${esc(s)}</span>`).join("") || "Not specified"}</div></section>
              <section><h2>Additional Requirements</h2><p>${esc(p.requirements || "No additional requirements listed.")}</p></section>
            </div>
            <aside class="bh-detail-sidebar">
              <h2>Project Information</h2>
              <div class="bh-info-row"><span>Project Type</span><strong>${esc(p.project_type)}</strong></div>
              <div class="bh-info-row"><span>Budget</span><strong>${esc(money(p.budget, p.currency))}</strong></div>
              <div class="bh-info-row"><span>Duration</span><strong>${esc(p.duration)}</strong></div>
              <div class="bh-info-row"><span>Expected Start</span><strong>${esc(p.start_date || "Flexible")}</strong></div>
              <div class="bh-info-row"><span>Status</span><strong>${esc(p.status)}</strong></div>
              <a href="/sign-in.html?type=builder" class="button button-primary">JOIN AS A BUILDER</a>
            </aside>
          </div>
        </article>`;
    } catch (error) {
      root.innerHTML = `<div class="bh-empty-state"><h2>Project unavailable</h2><p>${esc(error.message)}</p><a href="/projects.html" class="button button-primary">BACK TO PROJECTS</a></div>`;
    }
  }

  async function initProjectCreate() {
    const form = $("projectCreateForm");
    if (!form) return;
    const message = $("formMessage");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      hideMessage(message);
      const button = $("submitProject");
      if (button) { button.disabled = true; button.textContent = "PUBLISHING…"; }
      try {
        await waitForAuth();
        await window.BHAuth.requireAuth();
        const data = new FormData(form);
        const payload = {
          title: String(data.get("title") || "").trim(),
          category: String(data.get("category") || "").trim(),
          project_type: String(data.get("project_type") || "").trim(),
          description: String(data.get("description") || "").trim(),
          location: String(data.get("location") || "").trim(),
          budget: Number(data.get("budget")),
          currency: String(data.get("currency") || "USD"),
          start_date: String(data.get("start_date") || "") || null,
          duration: String(data.get("duration") || "").trim(),
          required_skills: String(data.get("required_skills") || "").split(",").map((s) => s.trim()).filter(Boolean),
          requirements: String(data.get("requirements") || "").trim() || null
        };
        const created = await api("/api/gaihp/marketplace/projects", { method: "POST", body: payload, auth: true });
        showMessage(message, "Your project is now published on BuilderHub.", "success");
        form.reset();
        if (created.id) window.location.href = `/project-detail.html?id=${encodeURIComponent(created.id)}`;
      } catch (error) {
        showMessage(message, error.message, "error");
      } finally {
        if (button) { button.disabled = false; button.textContent = "PUBLISH PROJECT"; }
      }
    });
  }

  async function initBuilders() {
    const list = $("builderList");
    if (!list) return;
    const status = $("builderLoadMessage");
    try {
      const builders = await api("/api/gaihp/marketplace/builders");
      list.innerHTML = builders.length ? builders.map(builderCard).join("") : "";
      if (!builders.length) showMessage(status, "No public builder profiles have been published yet.", "info");
      else hideMessage(status);
    } catch (error) {
      showMessage(status, `Builder directory is not ready yet: ${error.message}`, "error");
    }
  }

  async function initBuilderDetail() {
    const root = $("builderDetail");
    if (!root) return;
    const uid = new URLSearchParams(window.location.search).get("id");
    if (!uid) {
      root.innerHTML = '<div class="bh-empty-state"><h2>Builder not found</h2><p>No profile ID was supplied.</p></div>';
      return;
    }
    try {
      const b = await api(`/api/gaihp/marketplace/builders/${encodeURIComponent(uid)}`);
      const avatarUrl = safeExternalUrl(b.avatar_url);
      const portfolioUrl = safeExternalUrl(b.portfolio_url);
      root.innerHTML = `
        <article class="bh-builder-profile">
          <div class="bh-builder-avatar large">${avatarUrl ? `<img src="${esc(avatarUrl)}" alt="">` : esc((b.display_name || "B").charAt(0).toUpperCase())}</div>
          <h1>${esc(b.display_name)}</h1><p class="bh-builder-location">${esc(b.location || "Location not listed")}</p>
          <p>${esc(b.bio || "BuilderHub community member.")}</p>
          <h2>Skills and Services</h2><div class="bh-chip-row">${(b.skills || []).map((s) => `<span class="bh-chip">${esc(s)}</span>`).join("") || "Not listed"}</div>
          ${portfolioUrl ? `<p><a class="text-link" href="${esc(portfolioUrl)}" target="_blank" rel="noopener noreferrer">VIEW PORTFOLIO ↗</a></p>` : ""}
        </article>`;
    } catch (error) {
      root.innerHTML = `<div class="bh-empty-state"><h2>Profile unavailable</h2><p>${esc(error.message)}</p></div>`;
    }
  }

  async function initProfile() {
    const form = $("profileForm");
    if (!form) return;
    const message = $("profileMessage");
    try {
      await waitForAuth();
      const user = await window.BHAuth.requireAuth();
      const display = $("displayName");
      if (display && !display.value) display.value = user.displayName || "";
      const accountType = $("accountType");
      const requestedType = new URLSearchParams(window.location.search).get("type");
      if (accountType && ["builder", "client"].includes(requestedType)) accountType.value = requestedType;
      try {
        const profile = await api("/api/gaihp/marketplace/me/profile", { auth: true });
        if (profile) {
          if (accountType) accountType.value = profile.account_type || accountType.value;
          if ($("displayName")) $("displayName").value = profile.display_name || "";
          if ($("bio")) $("bio").value = profile.bio || "";
          if ($("location")) $("location").value = profile.location || "";
          if ($("skills")) $("skills").value = (profile.skills || []).join(", ");
          if ($("portfolioUrl")) $("portfolioUrl").value = profile.portfolio_url || "";
          if ($("avatarUrl")) $("avatarUrl").value = profile.avatar_url || "";
          const visibility = form.querySelector('[name="is_public"]');
          if (visibility) visibility.checked = Boolean(profile.is_public);
        }
      } catch (profileError) {
        showMessage(message, `Profile data could not be loaded yet: ${profileError.message}`, "error");
      }
    } catch (error) {
      showMessage(message, error.message, "error");
      return;
    }
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      hideMessage(message);
      const button = $("saveProfile");
      if (button) { button.disabled = true; button.textContent = "SAVING…"; }
      try {
        const data = new FormData(form);
        await api("/api/gaihp/marketplace/profile", {
          method: "POST",
          auth: true,
          body: {
            account_type: String(data.get("account_type")),
            display_name: String(data.get("display_name") || "").trim(),
            bio: String(data.get("bio") || "").trim() || null,
            location: String(data.get("location") || "").trim() || null,
            skills: String(data.get("skills") || "").split(",").map((s) => s.trim()).filter(Boolean),
            portfolio_url: String(data.get("portfolio_url") || "").trim() || null,
            avatar_url: String(data.get("avatar_url") || "").trim() || null,
            is_public: Boolean(data.get("is_public"))
          }
        });
        showMessage(message, "Your BuilderHub profile has been saved.", "success");
        window.setTimeout(() => { window.location.href = "/dashboard.html"; }, 700);
      } catch (error) {
        showMessage(message, error.message, "error");
      } finally {
        if (button) { button.disabled = false; button.textContent = "SAVE PROFILE"; }
      }
    });
  }

  async function initDashboard() {
    const root = $("dashboardProjects");
    if (!root) return;
    const message = $("dashboardMessage");
    try {
      await waitForAuth();
      const user = await window.BHAuth.requireAuth();
      const email = $("dashboardEmail");
      if (email) email.textContent = user.email || user.displayName || "Signed-in member";
      const identity = await api("/api/gaihp/identity/me", { auth: true });
      const adminLink = $("adminLink");
      if (adminLink && (identity.roles || []).some((role) => ["admin", "platform_operator"].includes(role))) adminLink.hidden = false;
      $("signOutButton")?.addEventListener("click", async () => {
        await window.BHAuth.signOut();
        window.location.href = "/sign-in.html";
      });
      const projects = await api("/api/gaihp/marketplace/me/projects", { auth: true });
      root.innerHTML = projects.length ? projects.map(projectCard).join("") : '<div class="bh-empty-state"><h3>No projects yet</h3><p>Projects you publish will appear here.</p><a class="button button-primary" href="/project-create.html">POST A PROJECT</a></div>';
      hideMessage(message);
    } catch (error) {
      showMessage(message, error.message, "error");
    }
  }


  async function initAdmin() {
    const root = $("adminProjects");
    if (!root) return;
    const message = $("adminMessage");
    try {
      await waitForAuth();
      await window.BHAuth.requireAuth();
      const projects = await api("/api/gaihp/marketplace/admin/projects", { auth: true });
      if (!projects.length) {
        root.innerHTML = '<div class="bh-empty-state"><h3>No projects to moderate</h3><p>New marketplace projects will appear here.</p></div>';
        hideMessage(message);
        return;
      }
      root.innerHTML = projects.map((project) => `
        <article class="bh-admin-card" data-project-id="${esc(project.id)}">
          <div class="bh-admin-main">
            <div class="bh-card-top"><span class="bh-category">${esc(project.category)}</span><span class="bh-status">${esc(project.status)}</span></div>
            <h3>${esc(project.title)}</h3>
            <p>${esc(project.location)} · ${esc(money(project.budget, project.currency))} · ${esc(project.duration)}</p>
            <p class="bh-admin-description">${esc(project.description)}</p>
          </div>
          <div class="bh-admin-actions">
            <label>Status
              <select data-admin-status>
                <option value="published" ${project.status === "published" ? "selected" : ""}>Published</option>
                <option value="closed" ${project.status === "closed" ? "selected" : ""}>Closed</option>
                <option value="removed" ${project.status === "removed" ? "selected" : ""}>Removed</option>
              </select>
            </label>
            <button class="button button-primary" type="button" data-admin-save>UPDATE STATUS</button>
          </div>
        </article>`).join("");
      hideMessage(message);
      root.querySelectorAll("[data-admin-save]").forEach((button) => {
        button.addEventListener("click", async () => {
          const card = button.closest("[data-project-id]");
          const projectId = card?.dataset.projectId;
          const status = card?.querySelector("[data-admin-status]")?.value;
          if (!projectId || !status) return;
          button.disabled = true;
          button.textContent = "UPDATING…";
          try {
            await api(`/api/gaihp/marketplace/projects/${encodeURIComponent(projectId)}/status?status=${encodeURIComponent(status)}`, { method: "PATCH", auth: true });
            await initAdmin();
          } catch (error) {
            showMessage(message, error.message, "error");
          } finally {
            button.disabled = false;
            button.textContent = "UPDATE STATUS";
          }
        });
      });
    } catch (error) {
      root.innerHTML = "";
      showMessage(message, error.message, "error");
    }
  }

  async function initAuthPage() {
    const signInForm = $("signInForm");
    const signUpForm = $("signUpForm");
    if (!signInForm || !signUpForm) return;
    const message = $("authMessage");
    await waitForAuth();
    if (!window.BHAuth?.configured) {
      showMessage(message, "Account registration and sign-in are waiting for the Firebase Web API key to be configured on this staging service. Public marketplace browsing remains available.", "error");
      signInForm.querySelectorAll("input,button").forEach((el) => { el.disabled = true; });
      signUpForm.querySelectorAll("input,select,button").forEach((el) => { el.disabled = true; });
      return;
    }
    const showSignUp = $("showSignUp");
    const showSignIn = $("showSignIn");
    const switchLabel = $("authSwitchLabel");
    const requestedType = new URLSearchParams(window.location.search).get("type");
    if (["builder", "client"].includes(requestedType)) $("signUpType").value = requestedType;
    showSignUp?.addEventListener("click", () => {
      signInForm.hidden = true; signUpForm.hidden = false;
      if (showSignUp) showSignUp.hidden = true;
      if (showSignIn) showSignIn.hidden = false;
      if (switchLabel) switchLabel.textContent = "Already have an account?";
      hideMessage(message);
    });
    showSignIn?.addEventListener("click", () => {
      signUpForm.hidden = true; signInForm.hidden = false;
      if (showSignUp) showSignUp.hidden = false;
      if (showSignIn) showSignIn.hidden = true;
      if (switchLabel) switchLabel.textContent = "New to BuilderHub?";
      hideMessage(message);
    });
    signInForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const email = $("signInEmail").value.trim();
        await window.BHAuth.signIn(email, $("signInPassword").value);
        window.location.href = safeInternalReturnTo(new URLSearchParams(window.location.search).get("returnTo"));
      } catch (error) {
        showMessage(message, error.message, "error");
      }
    });
    signUpForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const type = $("signUpType").value;
        await window.BHAuth.signUp($("signUpEmail").value.trim(), $("signUpPassword").value, $("signUpName").value.trim());
        window.location.href = `/profile.html?type=${encodeURIComponent(type)}`;
      } catch (error) {
        showMessage(message, error.message, "error");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const menuToggle = $("menuToggle");
    const nav = $("mainNavigation");
    menuToggle?.addEventListener("click", () => {
      const opened = nav?.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(Boolean(opened)));
    });
    initProjects();
    initProjectDetail();
    initProjectCreate();
    initBuilders();
    initBuilderDetail();
    initProfile();
    initDashboard();
    initAdmin();
    initAuthPage();
  });
})();
