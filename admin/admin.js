// admin/admin.js
// Frontend controller for the 7 Academy Admin Panel.
// Talks to /api/auth/login and JWT-protected /api/admin/* endpoints.

(() => {
  'use strict';

  const TOKEN_KEY = '7academy_admin_token';
  const USER_KEY = '7academy_admin_user';
  const SECTION_KEY = '7academy_admin_section';

  const VALID_SECTIONS = new Set([
    'dashboard',
    'notices',
    'courses',
    'faculty',
    'results',
    'gallery',
    'enquiries',
    'settings',
  ]);

  function safeStorageGet(storage, key) {
    try {
      return storage.getItem(key) || '';
    } catch {
      return '';
    }
  }

  function safeStorageSet(storage, key, val) {
    try {
      storage.setItem(key, val);
    } catch {
      // Ignore storage quota/privacy restrictions
    }
  }

  function safeStorageRemove(storage, key) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage restrictions
    }
  }

  function getSavedSection() {
    // 1. URL hash: /admin/#faculty
    const hashSection = location.hash.replace(/^#\/?/, '').trim().toLowerCase();
    if (VALID_SECTIONS.has(hashSection)) return hashSection;

    // 2. URL path: /admin/faculty
    const pathMatch = location.pathname.toLowerCase().match(/^\/admin\/([a-z-]+)\/?$/);
    if (pathMatch && VALID_SECTIONS.has(pathMatch[1])) return pathMatch[1];

    // 3. localStorage & sessionStorage fallback
    const fromLocal = safeStorageGet(localStorage, SECTION_KEY).toLowerCase();
    if (VALID_SECTIONS.has(fromLocal)) return fromLocal;

    const fromSession = safeStorageGet(sessionStorage, SECTION_KEY).toLowerCase();
    if (VALID_SECTIONS.has(fromSession)) return fromSession;

    return 'dashboard';
  }

  // ── State ────────────────────────────────────────────────────
  const state = {
    token: localStorage.getItem(TOKEN_KEY) || '',
    username: localStorage.getItem(USER_KEY) || 'Admin',
    currentSection: getSavedSection(),
    cache: {
      notices: [],
      courses: [],
      faculty: [],
      results: [],
      gallery: [],
      enquiries: [],
      settings: [],
    },
  };

  // ── DOM Refs ─────────────────────────────────────────────────
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const loginScreen = $('#login-screen');
  const loginForm = $('#login-form');
  const loginUsername = $('#login-username');
  const loginPassword = $('#login-password');
  const loginError = $('#login-error');
  const loginBtn = $('#login-btn');
  const pwdToggle = $('#pwd-toggle');

  const appEl = $('#app');
  const sidebar = $('#sidebar');
  const sidebarClose = $('#sidebar-close');
  const hamburgerBtn = $('#hamburger-btn');
  const logoutBtn = $('#logout-btn');
  const topBarTitle = $('#top-bar-title');
  const contentArea = $('#content-area');
  const nbNotices = $('#nb-notices');
  const nbEnquiries = $('#nb-enquiries');

  const modalOverlay = $('#modal-overlay');
  const modalTitle = $('#modal-title');
  const modalBody = $('#modal-body');
  const modalClose = $('#modal-close');

  const confirmOverlay = $('#confirm-overlay');
  const confirmMessage = $('#confirm-message');
  const confirmCancel = $('#confirm-cancel');
  const confirmOk = $('#confirm-ok');

  const toastContainer = $('#toast-container');

  // Mobile sidebar overlay
  const sidebarOverlay = document.createElement('div');
  sidebarOverlay.className = 'sidebar-overlay';
  document.body.appendChild(sidebarOverlay);

  // ── Utilities ────────────────────────────────────────────────
  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    if (/^(https?:\/\/|\/|images\/|\.\.\/images\/)/i.test(trimmed)) {
      return trimmed.startsWith('images/') ? `../${trimmed}` : trimmed;
    }
    return '';
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  function timeAgo(iso) {
    if (!iso) return '';
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return formatDate(iso);
  }

  function showToast(message, type = 'info') {
    const iconMap = {
      success: 'fa-check-circle',
      error: 'fa-exclamation-circle',
      info: 'fa-info-circle',
    };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<i class="fas ${iconMap[type] || iconMap.info}"></i><span>${escapeHtml(message)}</span>`;
    toastContainer.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  function openModal(title, html, onMount) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalOverlay.classList.remove('hidden');
    if (typeof onMount === 'function') onMount(modalBody);
  }

  function closeModal() {
    modalOverlay.classList.add('hidden');
    modalBody.innerHTML = '';
  }

  function confirmAction(message) {
    return new Promise((resolve) => {
      confirmMessage.textContent = message || 'Are you sure? This action cannot be undone.';
      confirmOverlay.classList.remove('hidden');

      const cleanup = (result) => {
        confirmOverlay.classList.add('hidden');
        confirmOk.removeEventListener('click', onOk);
        confirmCancel.removeEventListener('click', onCancel);
        confirmOverlay.removeEventListener('click', onBackdrop);
        resolve(result);
      };

      const onOk = () => cleanup(true);
      const onCancel = () => cleanup(false);
      const onBackdrop = (e) => {
        if (e.target === confirmOverlay) cleanup(false);
      };

      confirmOk.addEventListener('click', onOk);
      confirmCancel.addEventListener('click', onCancel);
      confirmOverlay.addEventListener('click', onBackdrop);
    });
  }

  function showLoading() {
    contentArea.innerHTML = `
      <div class="loading-center">
        <i class="fas fa-circle-notch spin-icon"></i>
        <span>Loading data...</span>
      </div>`;
  }

  function showSectionError(msg) {
    contentArea.innerHTML = `
      <div class="card">
        <div class="card-body empty-msg">
          <i class="fas fa-triangle-exclamation" style="font-size:1.8rem;color:var(--danger);margin-bottom:.75rem;display:block"></i>
          <p>${escapeHtml(msg)}</p>
        </div>
      </div>`;
  }

  function closeMobileSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('show');
  }

  // ── API Helper ───────────────────────────────────────────────
  async function api(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }

    const res = await fetch(path, { ...options, headers });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (res.status === 401 || res.status === 403) {
      // Only force logout for authenticated endpoints, not login attempts
      if (!path.startsWith('/api/auth/login')) {
        handleLogout(false);
        showToast('Session expired. Please log in again.', 'error');
      }
      throw new Error((data && data.error) || 'Authentication failed.');
    }

    if (!res.ok) {
      throw new Error((data && data.error) || `Request failed (${res.status})`);
    }
    return data;
  }

  function updateBadges() {
    const activeNotices = state.cache.notices.filter((n) => n.is_active).length;
    const unreadEnquiries = state.cache.enquiries.filter((e) => !e.is_read).length;
    nbNotices.textContent = activeNotices > 0 ? String(activeNotices) : '';
    nbEnquiries.textContent = unreadEnquiries > 0 ? String(unreadEnquiries) : '';
  }

  async function refreshBadgesQuietly() {
    try {
      const [notices, enquiries] = await Promise.all([
        api('/api/admin/notices'),
        api('/api/admin/enquiries'),
      ]);
      state.cache.notices = Array.isArray(notices) ? notices : [];
      state.cache.enquiries = Array.isArray(enquiries) ? enquiries : [];
      updateBadges();
    } catch {
      // Silent background refresh
    }
  }

  // ── Auth Flow ────────────────────────────────────────────────
  function showLogin() {
    appEl.classList.add('hidden');
    loginScreen.classList.remove('hidden');
    loginError.classList.add('hidden');
  }

  function showApp() {
    loginScreen.classList.add('hidden');
    appEl.classList.remove('hidden');
    const badge = $('.admin-badge');
    if (badge) {
      badge.innerHTML = `<i class="fas fa-shield-alt"></i> ${escapeHtml(state.username || 'Admin')}`;
    }
    const initial = SECTION_LOADERS[state.currentSection] ? state.currentSection : 'dashboard';
    navigate(initial, { updateHash: true, replaceHash: true });
    if (initial !== 'dashboard') {
      refreshBadgesQuietly();
    }
  }

  function handleLogout(notify = true) {
    state.token = '';
    state.username = 'Admin';
    safeStorageRemove(localStorage, TOKEN_KEY);
    safeStorageRemove(localStorage, USER_KEY);
    if (notify) {
      safeStorageRemove(localStorage, SECTION_KEY);
      safeStorageRemove(sessionStorage, SECTION_KEY);
      state.currentSection = 'dashboard';
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', '/admin/#dashboard');
      }
    }
    closeModal();
    closeMobileSidebar();
    showLogin();
    if (notify) showToast('Logged out successfully.', 'info');
  }

  // ── Navigation ───────────────────────────────────────────────
  const SECTION_TITLES = {
    dashboard: 'Dashboard',
    notices: 'Notices',
    courses: 'Courses',
    faculty: 'Faculty',
    results: 'Results',
    gallery: 'Gallery',
    enquiries: 'Enquiries',
    settings: 'Settings',
  };

  const SECTION_LOADERS = {
    dashboard: loadDashboard,
    notices: loadNotices,
    courses: loadCourses,
    faculty: loadFaculty,
    results: loadResults,
    gallery: loadGallery,
    enquiries: loadEnquiries,
    settings: loadSettings,
  };

  function navigate(section, opts = {}) {
    if (!SECTION_LOADERS[section]) section = 'dashboard';
    state.currentSection = section;
    safeStorageSet(localStorage, SECTION_KEY, section);
    safeStorageSet(sessionStorage, SECTION_KEY, section);

    const targetHash = `#${section}`;
    const targetUrl = `/admin/${targetHash}`;
    if (opts.updateHash !== false) {
      if (location.pathname !== '/admin/' || location.hash !== targetHash) {
        if (opts.replaceHash && window.history && typeof window.history.replaceState === 'function') {
          window.history.replaceState(null, '', targetUrl);
        } else {
          location.hash = targetHash;
        }
      }
    }

    $$('.nav-item[data-section]').forEach((el) => {
      el.classList.toggle('active', el.dataset.section === section);
    });
    topBarTitle.textContent = SECTION_TITLES[section] || 'Dashboard';
    closeMobileSidebar();
    SECTION_LOADERS[section]();
  }

  // ── 1. Dashboard ─────────────────────────────────────────────
  async function loadDashboard() {
    showLoading();
    try {
      const [notices, courses, faculty, results, gallery, enquiries] = await Promise.all([
        api('/api/admin/notices'),
        api('/api/admin/courses'),
        api('/api/admin/faculty'),
        api('/api/admin/results'),
        api('/api/admin/gallery').catch(() => []),
        api('/api/admin/enquiries'),
      ]);

      state.cache.notices = notices;
      state.cache.courses = courses;
      state.cache.faculty = faculty;
      state.cache.results = results;
      state.cache.gallery = Array.isArray(gallery) ? gallery : [];
      state.cache.enquiries = enquiries;
      updateBadges();

      const unreadCount = enquiries.filter((e) => !e.is_read).length;
      const recent = enquiries.slice(0, 5);

      contentArea.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Welcome back, ${escapeHtml(state.username)}</h1>
            <p>Manage website content, courses, faculty, results, gallery, and enquiries.</p>
          </div>
          <a href="../index.html" target="_blank" class="btn-secondary">
            <i class="fas fa-external-link-alt"></i> View Site
          </a>
        </div>

        <div class="stats-grid">
          <div class="stat-card" data-goto="notices">
            <div class="stat-icon notices"><i class="fas fa-bullhorn"></i></div>
            <div class="stat-info"><h3>${notices.length}</h3><p>Notices</p></div>
          </div>
          <div class="stat-card" data-goto="courses">
            <div class="stat-icon courses"><i class="fas fa-book-open"></i></div>
            <div class="stat-info"><h3>${courses.length}</h3><p>Courses</p></div>
          </div>
          <div class="stat-card" data-goto="faculty">
            <div class="stat-icon faculty"><i class="fas fa-chalkboard-teacher"></i></div>
            <div class="stat-info"><h3>${faculty.length}</h3><p>Faculty</p></div>
          </div>
          <div class="stat-card" data-goto="results">
            <div class="stat-icon results"><i class="fas fa-trophy"></i></div>
            <div class="stat-info"><h3>${results.length}</h3><p>Results</p></div>
          </div>
          <div class="stat-card" data-goto="gallery">
            <div class="stat-icon gallery"><i class="fas fa-images"></i></div>
            <div class="stat-info"><h3>${state.cache.gallery.length}</h3><p>Gallery Items</p></div>
          </div>
          <div class="stat-card" data-goto="enquiries">
            <div class="stat-icon enquiries"><i class="fas fa-envelope"></i></div>
            <div class="stat-info"><h3>${unreadCount} / ${enquiries.length}</h3><p>Unread Enquiries</p></div>
          </div>
        </div>

        <div class="dashboard-grid">
          <div class="card">
            <div class="card-header">
              <h3>Recent Enquiries</h3>
              <button class="btn-text" data-goto="enquiries">View all</button>
            </div>
            <div class="card-body">
              ${
                recent.length === 0
                  ? '<p class="empty-msg">No enquiries received yet.</p>'
                  : recent
                      .map(
                        (e) => `
                  <div class="enquiry-row ${e.is_read ? '' : 'unread'}">
                    <div class="enquiry-info">
                      <strong>${escapeHtml(e.name)} ${!e.is_read ? '<span class="badge badge-new">New</span>' : ''}</strong>
                      <span>${escapeHtml(e.phone || e.email || '')}</span>
                      ${e.course ? `<span class="enquiry-course">${escapeHtml(e.course)}</span>` : ''}
                    </div>
                    <span class="time">${escapeHtml(timeAgo(e.created_at))}</span>
                  </div>`
                      )
                      .join('')
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Quick Actions</h3>
            </div>
            <div class="card-body">
              <div class="quick-actions">
                <button class="action-btn" id="qa-notice"><i class="fas fa-plus"></i> Add Notice</button>
                <button class="action-btn" id="qa-course"><i class="fas fa-plus"></i> Add Course</button>
                <button class="action-btn" id="qa-faculty"><i class="fas fa-plus"></i> Add Faculty</button>
                <button class="action-btn" id="qa-result"><i class="fas fa-plus"></i> Add Result</button>
                <button class="action-btn" id="qa-gallery"><i class="fas fa-plus"></i> Add Photo</button>
                <button class="action-btn" data-goto="settings"><i class="fas fa-sliders-h"></i> Site Settings</button>
              </div>
            </div>
          </div>
        </div>`;

      $$('[data-goto]', contentArea).forEach((el) => {
        el.addEventListener('click', () => navigate(el.dataset.goto));
      });
      $('#qa-notice')?.addEventListener('click', () => openNoticeModal());
      $('#qa-course')?.addEventListener('click', () => openCourseModal());
      $('#qa-faculty')?.addEventListener('click', () => openFacultyModal());
      $('#qa-result')?.addEventListener('click', () => openResultModal());
      $('#qa-gallery')?.addEventListener('click', () => openGalleryModal());
    } catch (err) {
      showSectionError(`Failed to load dashboard: ${err.message}`);
    }
  }

  // ── 2. Notices ───────────────────────────────────────────────
  async function loadNotices() {
    showLoading();
    try {
      const notices = await api('/api/admin/notices');
      state.cache.notices = notices;
      updateBadges();

      contentArea.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Notice Ticker</h1>
            <p>Manage scrolling announcements displayed across the website.</p>
          </div>
          <button class="btn-primary" id="btn-add-notice"><i class="fas fa-plus"></i> Add Notice</button>
        </div>

        <div class="card">
          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Icon</th>
                  <th>Notice Text</th>
                  <th>Order</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${
                  notices.length === 0
                    ? '<tr><td colspan="5" class="empty">No notices found. Click "Add Notice" to create one.</td></tr>'
                    : notices
                        .map(
                          (n) => `
                    <tr>
                      <td><i class="${escapeHtml(n.icon || 'fa-solid fa-star')}" style="color:var(--warn)"></i></td>
                      <td class="text-cell">${escapeHtml(n.text)}</td>
                      <td>${escapeHtml(n.sort_order)}</td>
                      <td><span class="badge ${n.is_active ? 'badge-success' : 'badge-muted'}">${n.is_active ? 'Active' : 'Hidden'}</span></td>
                      <td class="actions">
                        <button class="btn-icon edit" data-edit="${n.id}" title="Edit"><i class="fas fa-pen"></i></button>
                        <button class="btn-icon delete" data-del="${n.id}" title="Delete"><i class="fas fa-trash"></i></button>
                      </td>
                    </tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>`;

      $('#btn-add-notice').addEventListener('click', () => openNoticeModal());
      $$('[data-edit]', contentArea).forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = notices.find((n) => String(n.id) === btn.dataset.edit);
          if (item) openNoticeModal(item);
        });
      });
      $$('[data-del]', contentArea).forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!(await confirmAction('Delete this notice permanently?'))) return;
          try {
            await api(`/api/admin/notices/${btn.dataset.del}`, { method: 'DELETE' });
            showToast('Notice deleted.', 'success');
            loadNotices();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      showSectionError(`Failed to load notices: ${err.message}`);
    }
  }

  function openNoticeModal(item = null) {
    const isEdit = Boolean(item);
    openModal(
      isEdit ? 'Edit Notice' : 'Add Notice',
      `<form id="notice-form">
        <div class="form-group">
          <label for="n-text">Notice Text *</label>
          <textarea id="n-text" rows="3" required placeholder="e.g. Admissions open for 2026-27!">${escapeHtml(item ? item.text : '')}</textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="n-icon">Font Awesome Icon Class</label>
            <input type="text" id="n-icon" value="${escapeHtml(item ? item.icon : 'fa-solid fa-star')}" placeholder="fa-solid fa-star" />
            <small>Examples: fa-solid fa-star, fa-solid fa-bell, fa-solid fa-gift</small>
          </div>
          <div class="form-group">
            <label for="n-order">Sort Order</label>
            <input type="number" id="n-order" value="${item ? Number(item.sort_order) || 0 : 0}" />
          </div>
        </div>
        <div class="form-group">
          <label style="display:flex;align-items:center;gap:.5rem;cursor:pointer;">
            <input type="checkbox" id="n-active" style="width:auto;" ${!item || item.is_active ? 'checked' : ''} />
            <span>Active (visible on website)</span>
          </label>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-secondary" data-close-modal>Cancel</button>
          <button type="submit" class="btn-primary">${isEdit ? 'Save Changes' : 'Create Notice'}</button>
        </div>
      </form>`,
      (body) => {
        $('[data-close-modal]', body).addEventListener('click', closeModal);
        $('#notice-form', body).addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            text: $('#n-text', body).value.trim(),
            icon: $('#n-icon', body).value.trim() || 'fa-solid fa-star',
            sort_order: Number($('#n-order', body).value) || 0,
            is_active: $('#n-active', body).checked,
          };
          if (!payload.text) return showToast('Notice text is required.', 'error');
          try {
            if (isEdit) {
              await api(`/api/admin/notices/${item.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
              });
              showToast('Notice updated.', 'success');
            } else {
              await api('/api/admin/notices', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              showToast('Notice created.', 'success');
            }
            closeModal();
            if (state.currentSection === 'notices' || state.currentSection === 'dashboard') {
              SECTION_LOADERS[state.currentSection]();
            } else {
              refreshBadgesQuietly();
            }
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    );
  }

  // ── 3. Courses ───────────────────────────────────────────────
  async function loadCourses() {
    showLoading();
    try {
      const courses = await api('/api/admin/courses');
      state.cache.courses = courses;

      contentArea.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Courses</h1>
            <p>Manage coaching programs displayed on the Courses page.</p>
          </div>
          <button class="btn-primary" id="btn-add-course"><i class="fas fa-plus"></i> Add Course</button>
        </div>

        <div class="card">
          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Level</th>
                  <th>Duration</th>
                  <th>Order</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${
                  courses.length === 0
                    ? '<tr><td colspan="7" class="empty">No courses found. Click "Add Course" to create one.</td></tr>'
                    : courses
                        .map(
                          (c) => `
                    <tr>
                      <td class="text-cell"><strong>${escapeHtml(c.title)}</strong>${c.badge ? `<br><small>${escapeHtml(c.badge)}</small>` : ''}</td>
                      <td><span class="badge badge-cat-${escapeHtml(c.category)}">${escapeHtml(c.category)}</span></td>
                      <td>${escapeHtml(c.level || '—')}</td>
                      <td>${escapeHtml(c.duration || '—')}</td>
                      <td>${escapeHtml(c.sort_order)}</td>
                      <td><span class="badge ${c.is_active ? 'badge-success' : 'badge-muted'}">${c.is_active ? 'Active' : 'Hidden'}</span></td>
                      <td class="actions">
                        <button class="btn-icon edit" data-edit="${c.id}" title="Edit"><i class="fas fa-pen"></i></button>
                        <button class="btn-icon delete" data-del="${c.id}" title="Delete"><i class="fas fa-trash"></i></button>
                      </td>
                    </tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>`;

      $('#btn-add-course').addEventListener('click', () => openCourseModal());
      $$('[data-edit]', contentArea).forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = courses.find((c) => String(c.id) === btn.dataset.edit);
          if (item) openCourseModal(item);
        });
      });
      $$('[data-del]', contentArea).forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!(await confirmAction('Delete this course permanently?'))) return;
          try {
            await api(`/api/admin/courses/${btn.dataset.del}`, { method: 'DELETE' });
            showToast('Course deleted.', 'success');
            loadCourses();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      showSectionError(`Failed to load courses: ${err.message}`);
    }
  }

  function openCourseModal(item = null) {
    const isEdit = Boolean(item);
    const categories = ['schooling', 'commerce', 'college', 'mathematics'];
    openModal(
      isEdit ? 'Edit Course' : 'Add Course',
      `<form id="course-form">
        <div class="form-group">
          <label for="c-title">Course Title *</label>
          <input type="text" id="c-title" required value="${escapeHtml(item ? item.title : '')}" placeholder="e.g. Board Achievers Program" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="c-category">Category *</label>
            <select id="c-category" required>
              ${categories
                .map(
                  (cat) =>
                    `<option value="${cat}" ${item && item.category === cat ? 'selected' : ''}>${cat.charAt(0).toUpperCase() + cat.slice(1)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="c-badge">Badge Label</label>
            <input type="text" id="c-badge" value="${escapeHtml(item ? item.badge : '')}" placeholder="e.g. High School Boards" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="c-duration">Duration</label>
            <input type="text" id="c-duration" value="${escapeHtml(item ? item.duration : '')}" placeholder="e.g. 1 Year" />
          </div>
          <div class="form-group">
            <label for="c-level">Class / Level</label>
            <input type="text" id="c-level" value="${escapeHtml(item ? item.level : '')}" placeholder="e.g. IX & X" />
          </div>
        </div>
        <div class="form-group">
          <label for="c-desc">Description *</label>
          <textarea id="c-desc" rows="3" required placeholder="Brief description of the course">${escapeHtml(item ? item.description : '')}</textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="c-image">Image URL</label>
            <input type="text" id="c-image" value="${escapeHtml(item ? item.image_url : '')}" placeholder="https://... or images/..." />
          </div>
          <div class="form-group">
            <label for="c-order">Sort Order</label>
            <input type="number" id="c-order" value="${item ? Number(item.sort_order) || 0 : 0}" />
          </div>
        </div>
        ${
          isEdit
            ? `<div class="form-group">
                <label style="display:flex;align-items:center;gap:.5rem;cursor:pointer;">
                  <input type="checkbox" id="c-active" style="width:auto;" ${item.is_active ? 'checked' : ''} />
                  <span>Active (visible on website)</span>
                </label>
              </div>`
            : ''
        }
        <div class="modal-footer">
          <button type="button" class="btn-secondary" data-close-modal>Cancel</button>
          <button type="submit" class="btn-primary">${isEdit ? 'Save Changes' : 'Create Course'}</button>
        </div>
      </form>`,
      (body) => {
        $('[data-close-modal]', body).addEventListener('click', closeModal);
        $('#course-form', body).addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            title: $('#c-title', body).value.trim(),
            category: $('#c-category', body).value,
            badge: $('#c-badge', body).value.trim(),
            duration: $('#c-duration', body).value.trim(),
            level: $('#c-level', body).value.trim(),
            description: $('#c-desc', body).value.trim(),
            image_url: $('#c-image', body).value.trim(),
            sort_order: Number($('#c-order', body).value) || 0,
          };
          if (isEdit) payload.is_active = $('#c-active', body).checked;
          if (!payload.title || !payload.description) {
            return showToast('Title and description are required.', 'error');
          }
          try {
            if (isEdit) {
              await api(`/api/admin/courses/${item.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
              });
              showToast('Course updated.', 'success');
            } else {
              await api('/api/admin/courses', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              showToast('Course created.', 'success');
            }
            closeModal();
            SECTION_LOADERS[state.currentSection]();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    );
  }

  // ── 4. Faculty ───────────────────────────────────────────────
  async function loadFaculty() {
    showLoading();
    try {
      const faculty = await api('/api/admin/faculty');
      state.cache.faculty = faculty;

      contentArea.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Faculty</h1>
            <p>Manage mentor and teacher profiles shown on the Faculty page.</p>
          </div>
          <button class="btn-primary" id="btn-add-faculty"><i class="fas fa-plus"></i> Add Faculty</button>
        </div>

        ${
          faculty.length === 0
            ? '<div class="card"><div class="card-body empty-msg">No faculty members added yet.</div></div>'
            : `<div class="faculty-admin-grid">
                ${faculty
                  .map((f) => {
                    const img = safeUrl(f.image_url) || '../images/logo.png';
                    return `
                  <div class="card faculty-admin-card">
                    <img src="${escapeHtml(img)}" alt="${escapeHtml(f.name)}" class="faculty-thumb" onerror="this.src='../images/logo.png'" />
                    <div class="faculty-admin-info">
                      <h3>${escapeHtml(f.name)}</h3>
                      <p>${escapeHtml(f.designation || 'Faculty Member')}</p>
                      <span class="badge ${f.is_active ? 'badge-success' : 'badge-muted'}">${f.is_active ? 'Active' : 'Hidden'}</span>
                    </div>
                    <div class="faculty-admin-actions">
                      <button class="btn-icon edit" data-edit="${f.id}" title="Edit"><i class="fas fa-pen"></i></button>
                      <button class="btn-icon delete" data-del="${f.id}" title="Delete"><i class="fas fa-trash"></i></button>
                    </div>
                  </div>`;
                  })
                  .join('')}
              </div>`
        }`;

      $('#btn-add-faculty').addEventListener('click', () => openFacultyModal());
      $$('[data-edit]', contentArea).forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = faculty.find((f) => String(f.id) === btn.dataset.edit);
          if (item) openFacultyModal(item);
        });
      });
      $$('[data-del]', contentArea).forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!(await confirmAction('Remove this faculty member?'))) return;
          try {
            await api(`/api/admin/faculty/${btn.dataset.del}`, { method: 'DELETE' });
            showToast('Faculty member deleted.', 'success');
            loadFaculty();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      showSectionError(`Failed to load faculty: ${err.message}`);
    }
  }

  function openFacultyModal(item = null) {
    const isEdit = Boolean(item);
    openModal(
      isEdit ? 'Edit Faculty Member' : 'Add Faculty Member',
      `<form id="faculty-form">
        <div class="form-group">
          <label for="f-name">Full Name *</label>
          <input type="text" id="f-name" required value="${escapeHtml(item ? item.name : '')}" placeholder="e.g. Mr. Yogesh Kulhade" />
        </div>
        <div class="form-group">
          <label for="f-desig">Designation</label>
          <input type="text" id="f-desig" value="${escapeHtml(item ? item.designation : '')}" placeholder="e.g. Founder & Director" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="f-image">Image URL / Path</label>
            <input type="text" id="f-image" value="${escapeHtml(item ? item.image_url : '')}" placeholder="images/founder.jpg or https://..." />
          </div>
          <div class="form-group">
            <label for="f-order">Sort Order</label>
            <input type="number" id="f-order" value="${item ? Number(item.sort_order) || 0 : 0}" />
          </div>
        </div>
        ${
          isEdit
            ? `<div class="form-group">
                <label style="display:flex;align-items:center;gap:.5rem;cursor:pointer;">
                  <input type="checkbox" id="f-active" style="width:auto;" ${item.is_active ? 'checked' : ''} />
                  <span>Active (visible on website)</span>
                </label>
              </div>`
            : ''
        }
        <div class="modal-footer">
          <button type="button" class="btn-secondary" data-close-modal>Cancel</button>
          <button type="submit" class="btn-primary">${isEdit ? 'Save Changes' : 'Add Faculty'}</button>
        </div>
      </form>`,
      (body) => {
        $('[data-close-modal]', body).addEventListener('click', closeModal);
        $('#faculty-form', body).addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            name: $('#f-name', body).value.trim(),
            designation: $('#f-desig', body).value.trim(),
            image_url: $('#f-image', body).value.trim(),
            sort_order: Number($('#f-order', body).value) || 0,
          };
          if (isEdit) payload.is_active = $('#f-active', body).checked;
          if (!payload.name) return showToast('Name is required.', 'error');
          try {
            if (isEdit) {
              await api(`/api/admin/faculty/${item.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
              });
              showToast('Faculty member updated.', 'success');
            } else {
              await api('/api/admin/faculty', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              showToast('Faculty member added.', 'success');
            }
            closeModal();
            SECTION_LOADERS[state.currentSection]();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    );
  }

  // ── 5. Results ───────────────────────────────────────────────
  async function loadResults() {
    showLoading();
    try {
      const results = await api('/api/admin/results');
      state.cache.results = results;

      contentArea.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Results & Toppers</h1>
            <p>Manage student toppers and board achievements displayed on the Results page.</p>
          </div>
          <button class="btn-primary" id="btn-add-result"><i class="fas fa-plus"></i> Add Result</button>
        </div>

        <div class="card">
          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Score</th>
                  <th>Rank</th>
                  <th>Class</th>
                  <th>Year</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${
                  results.length === 0
                    ? '<tr><td colspan="7" class="empty">No results added yet. Click "Add Result" to create one.</td></tr>'
                    : results
                        .map(
                          (r) => `
                    <tr>
                      <td><strong>${escapeHtml(r.student_name)}</strong></td>
                      <td>${escapeHtml(r.percentage || '—')}</td>
                      <td>${escapeHtml(r.rank || '—')}</td>
                      <td>${escapeHtml(r.class || '—')}</td>
                      <td>${escapeHtml(r.year || '—')}</td>
                      <td><span class="badge ${r.is_active ? 'badge-success' : 'badge-muted'}">${r.is_active ? 'Active' : 'Hidden'}</span></td>
                      <td class="actions">
                        <button class="btn-icon edit" data-edit="${r.id}" title="Edit"><i class="fas fa-pen"></i></button>
                        <button class="btn-icon delete" data-del="${r.id}" title="Delete"><i class="fas fa-trash"></i></button>
                      </td>
                    </tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>`;

      $('#btn-add-result').addEventListener('click', () => openResultModal());
      $$('[data-edit]', contentArea).forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = results.find((r) => String(r.id) === btn.dataset.edit);
          if (item) openResultModal(item);
        });
      });
      $$('[data-del]', contentArea).forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!(await confirmAction('Delete this student result?'))) return;
          try {
            await api(`/api/admin/results/${btn.dataset.del}`, { method: 'DELETE' });
            showToast('Result deleted.', 'success');
            loadResults();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      showSectionError(`Failed to load results: ${err.message}`);
    }
  }

  function openResultModal(item = null) {
    const isEdit = Boolean(item);
    openModal(
      isEdit ? 'Edit Result' : 'Add Result',
      `<form id="result-form">
        <div class="form-row">
          <div class="form-group">
            <label for="r-name">Student Name *</label>
            <input type="text" id="r-name" required value="${escapeHtml(item ? item.student_name : '')}" placeholder="e.g. Garima Verma" />
          </div>
          <div class="form-group">
            <label for="r-pct">Percentage / Score</label>
            <input type="text" id="r-pct" value="${escapeHtml(item ? item.percentage : '')}" placeholder="e.g. 98.5%" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="r-rank">Rank / Title</label>
            <input type="text" id="r-rank" value="${escapeHtml(item ? item.rank : '')}" placeholder="e.g. District Topper" />
          </div>
          <div class="form-group">
            <label for="r-class">Class</label>
            <input type="text" id="r-class" value="${escapeHtml(item ? item.class : '')}" placeholder="e.g. Class XII Commerce" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="r-year">Academic Year</label>
            <input type="number" id="r-year" value="${item && item.year ? Number(item.year) : new Date().getFullYear()}" />
          </div>
          <div class="form-group">
            <label for="r-order">Sort Order</label>
            <input type="number" id="r-order" value="${item ? Number(item.sort_order) || 0 : 0}" />
          </div>
        </div>
        <div class="form-group">
          <label for="r-image">Photo URL / Path</label>
          <input type="text" id="r-image" value="${escapeHtml(item ? item.image_url : '')}" placeholder="images/garima.png or https://..." />
        </div>
        <div class="form-group">
          <label for="r-desc">Description / Quote</label>
          <textarea id="r-desc" rows="2" placeholder="Optional achievement notes">${escapeHtml(item ? item.description : '')}</textarea>
        </div>
        ${
          isEdit
            ? `<div class="form-group">
                <label style="display:flex;align-items:center;gap:.5rem;cursor:pointer;">
                  <input type="checkbox" id="r-active" style="width:auto;" ${item.is_active ? 'checked' : ''} />
                  <span>Active (visible on website)</span>
                </label>
              </div>`
            : ''
        }
        <div class="modal-footer">
          <button type="button" class="btn-secondary" data-close-modal>Cancel</button>
          <button type="submit" class="btn-primary">${isEdit ? 'Save Changes' : 'Add Result'}</button>
        </div>
      </form>`,
      (body) => {
        $('[data-close-modal]', body).addEventListener('click', closeModal);
        $('#result-form', body).addEventListener('submit', async (e) => {
          e.preventDefault();
          const yearRaw = $('#r-year', body).value.trim();
          const payload = {
            student_name: $('#r-name', body).value.trim(),
            percentage: $('#r-pct', body).value.trim(),
            rank: $('#r-rank', body).value.trim(),
            class: $('#r-class', body).value.trim(),
            year: yearRaw ? Number(yearRaw) : null,
            image_url: $('#r-image', body).value.trim(),
            description: $('#r-desc', body).value.trim(),
            sort_order: Number($('#r-order', body).value) || 0,
          };
          if (isEdit) payload.is_active = $('#r-active', body).checked;
          if (!payload.student_name) return showToast('Student name is required.', 'error');
          try {
            if (isEdit) {
              await api(`/api/admin/results/${item.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
              });
              showToast('Result updated.', 'success');
            } else {
              await api('/api/admin/results', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              showToast('Result added.', 'success');
            }
            closeModal();
            SECTION_LOADERS[state.currentSection]();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    );
  }

  // ── 6. Gallery ───────────────────────────────────────────────
  async function loadGallery() {
    showLoading();
    try {
      const items = await api('/api/admin/gallery');
      state.cache.gallery = items;

      contentArea.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Gallery</h1>
            <p>Manage photos shown in the Gallery masonry wall.</p>
          </div>
          <button class="btn-primary" id="btn-add-gallery"><i class="fas fa-plus"></i> Add Photo</button>
        </div>

        ${
          items.length === 0
            ? '<div class="card"><div class="card-body empty-msg">No gallery photos added yet.</div></div>'
            : `<div class="gallery-admin-grid">
                ${items
                  .map((g) => {
                    const img = safeUrl(g.image_url) || '../images/logo.png';
                    return `
                  <div class="gallery-thumb-card">
                    <img src="${escapeHtml(img)}" alt="${escapeHtml(g.title || 'Gallery photo')}" onerror="this.src='../images/logo.png'" />
                    <div class="gallery-thumb-title">
                      ${escapeHtml(g.title || g.category || 'Untitled')}
                      ${!g.is_active ? ' <span class="badge badge-muted">Hidden</span>' : ''}
                    </div>
                    <div class="gallery-thumb-overlay">
                      <span class="badge badge-new">${escapeHtml(g.category || 'general')}</span>
                      <div style="display:flex;gap:.5rem;">
                        <button class="btn-icon edit" data-edit="${g.id}" title="Edit"><i class="fas fa-pen"></i></button>
                        <button class="btn-icon delete" data-del="${g.id}" title="Delete"><i class="fas fa-trash"></i></button>
                      </div>
                    </div>
                  </div>`;
                  })
                  .join('')}
              </div>`
        }`;

      $('#btn-add-gallery').addEventListener('click', () => openGalleryModal());
      $$('[data-edit]', contentArea).forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = items.find((g) => String(g.id) === btn.dataset.edit);
          if (item) openGalleryModal(item);
        });
      });
      $$('[data-del]', contentArea).forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!(await confirmAction('Delete this gallery item?'))) return;
          try {
            await api(`/api/admin/gallery/${btn.dataset.del}`, { method: 'DELETE' });
            showToast('Gallery item deleted.', 'success');
            loadGallery();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      showSectionError(`Failed to load gallery: ${err.message}`);
    }
  }

  function openGalleryModal(item = null) {
    const isEdit = Boolean(item);
    openModal(
      isEdit ? 'Edit Gallery Photo' : 'Add Gallery Photo',
      `<form id="gallery-form">
        <div class="form-group">
          <label for="g-title">Title</label>
          <input type="text" id="g-title" value="${escapeHtml(item ? item.title : '')}" placeholder="e.g. Smart Classroom" />
        </div>
        <div class="form-group">
          <label for="g-image">Image URL / Path *</label>
          <input type="text" id="g-image" required value="${escapeHtml(item ? item.image_url : '')}" placeholder="images/class-room.jpg or https://..." />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="g-cat">Category</label>
            <input type="text" id="g-cat" value="${escapeHtml(item ? item.category : 'general')}" placeholder="e.g. classrooms, events, toppers" />
          </div>
          <div class="form-group">
            <label for="g-order">Sort Order</label>
            <input type="number" id="g-order" value="${item ? Number(item.sort_order) || 0 : 0}" />
          </div>
        </div>
        <div class="form-group">
          <label for="g-caption">Caption</label>
          <textarea id="g-caption" rows="2" placeholder="Optional caption shown in lightbox">${escapeHtml(item ? item.caption : '')}</textarea>
        </div>
        ${
          isEdit
            ? `<div class="form-group">
                <label style="display:flex;align-items:center;gap:.5rem;cursor:pointer;">
                  <input type="checkbox" id="g-active" style="width:auto;" ${item.is_active ? 'checked' : ''} />
                  <span>Active (visible on website)</span>
                </label>
              </div>`
            : ''
        }
        <div class="modal-footer">
          <button type="button" class="btn-secondary" data-close-modal>Cancel</button>
          <button type="submit" class="btn-primary">${isEdit ? 'Save Changes' : 'Add Photo'}</button>
        </div>
      </form>`,
      (body) => {
        $('[data-close-modal]', body).addEventListener('click', closeModal);
        $('#gallery-form', body).addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            title: $('#g-title', body).value.trim(),
            image_url: $('#g-image', body).value.trim(),
            category: $('#g-cat', body).value.trim() || 'general',
            caption: $('#g-caption', body).value.trim(),
            sort_order: Number($('#g-order', body).value) || 0,
          };
          if (isEdit) payload.is_active = $('#g-active', body).checked;
          if (!payload.image_url) return showToast('Image URL is required.', 'error');
          try {
            if (isEdit) {
              await api(`/api/admin/gallery/${item.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
              });
              showToast('Gallery photo updated.', 'success');
            } else {
              await api('/api/admin/gallery', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              showToast('Gallery photo added.', 'success');
            }
            closeModal();
            SECTION_LOADERS[state.currentSection]();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    );
  }

  // ── 7. Enquiries ─────────────────────────────────────────────
  async function loadEnquiries() {
    showLoading();
    try {
      const enquiries = await api('/api/admin/enquiries');
      state.cache.enquiries = enquiries;
      updateBadges();

      contentArea.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Enquiries</h1>
            <p>View and manage admission enquiries submitted via the Contact form.</p>
          </div>
        </div>

        <div class="card">
          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact</th>
                  <th>Course</th>
                  <th>Message</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${
                  enquiries.length === 0
                    ? '<tr><td colspan="6" class="empty">No enquiries received yet.</td></tr>'
                    : enquiries
                        .map(
                          (e) => `
                    <tr class="${e.is_read ? '' : 'row-unread'}">
                      <td><strong>${escapeHtml(e.name)}</strong> ${!e.is_read ? '<span class="badge badge-new">New</span>' : ''}</td>
                      <td>
                        <div>${escapeHtml(e.phone || '—')}</div>
                        ${e.email ? `<small>${escapeHtml(e.email)}</small>` : ''}
                      </td>
                      <td>${escapeHtml(e.course || '—')}</td>
                      <td class="text-cell">${escapeHtml(e.message || '—')}</td>
                      <td class="time">${escapeHtml(formatDate(e.created_at))}</td>
                      <td class="actions">
                        ${
                          !e.is_read
                            ? `<button class="btn-icon mark-read" data-read="${e.id}" title="Mark as Read"><i class="fas fa-check"></i></button>`
                            : ''
                        }
                        <button class="btn-icon delete" data-del="${e.id}" title="Delete"><i class="fas fa-trash"></i></button>
                      </td>
                    </tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>`;

      $$('[data-read]', contentArea).forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api(`/api/admin/enquiries/${btn.dataset.read}/read`, { method: 'PATCH' });
            showToast('Marked as read.', 'success');
            loadEnquiries();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      $$('[data-del]', contentArea).forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!(await confirmAction('Delete this enquiry permanently?'))) return;
          try {
            await api(`/api/admin/enquiries/${btn.dataset.del}`, { method: 'DELETE' });
            showToast('Enquiry deleted.', 'success');
            loadEnquiries();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      showSectionError(`Failed to load enquiries: ${err.message}`);
    }
  }

  // ── 8. Settings ──────────────────────────────────────────────
  async function loadSettings() {
    showLoading();
    try {
      const settings = await api('/api/admin/settings');
      state.cache.settings = settings;

      const groups = {};
      settings.forEach((s) => {
        const g = s.group_name || 'general';
        if (!groups[g]) groups[g] = [];
        groups[g].push(s);
      });

      const groupNames = Object.keys(groups);
      contentArea.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Site Settings</h1>
            <p>Update contact details, statistics counters, and homepage copy.</p>
          </div>
        </div>

        ${
          groupNames.length === 0
            ? '<div class="card"><div class="card-body empty-msg">No settings found. Run <code>npm run seed</code> to populate defaults.</div></div>'
            : `<form id="settings-form">
                ${groupNames
                  .map(
                    (g) => `
                  <div class="card settings-card">
                    <div class="card-header">
                      <h3>${escapeHtml(g.charAt(0).toUpperCase() + g.slice(1))}</h3>
                    </div>
                    <div class="card-body">
                      ${groups[g]
                        .map(
                          (s) => `
                        <div class="form-group">
                          <label for="setting-${escapeHtml(s.key)}">${escapeHtml(s.label || s.key)}</label>
                          <input type="text" id="setting-${escapeHtml(s.key)}" name="${escapeHtml(s.key)}" value="${escapeHtml(s.value || '')}" />
                          <small>${escapeHtml(s.key)}</small>
                        </div>`
                        )
                        .join('')}
                    </div>
                  </div>`
                  )
                  .join('')}
                <div class="form-actions">
                  <button type="submit" class="btn-primary" id="save-settings-btn">
                    <i class="fas fa-save"></i> Save All Settings
                  </button>
                </div>
              </form>`
        }`;

      const form = $('#settings-form', contentArea);
      if (form) {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = $('#save-settings-btn', form);
          const payload = {};
          $$('input[name]', form).forEach((inp) => {
            payload[inp.name] = inp.value;
          });
          btn.disabled = true;
          try {
            const res = await api('/api/admin/settings', {
              method: 'PUT',
              body: JSON.stringify(payload),
            });
            showToast(res.message || 'Settings saved.', 'success');
          } catch (err) {
            showToast(err.message, 'error');
          } finally {
            btn.disabled = false;
          }
        });
      }
    } catch (err) {
      showSectionError(`Failed to load settings: ${err.message}`);
    }
  }

  // ── Event Wiring ─────────────────────────────────────────────
  pwdToggle?.addEventListener('click', () => {
    const isPwd = loginPassword.type === 'password';
    loginPassword.type = isPwd ? 'text' : 'password';
    pwdToggle.innerHTML = `<i class="fas fa-eye${isPwd ? '-slash' : ''}"></i>`;
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    const username = loginUsername.value.trim();
    const password = loginPassword.value;

    loginBtn.disabled = true;
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      state.token = data.token;
      state.username = data.username || username;
      localStorage.setItem(TOKEN_KEY, state.token);
      localStorage.setItem(USER_KEY, state.username);
      loginForm.reset();
      showToast(`Welcome, ${state.username}!`, 'success');
      showApp();
    } catch (err) {
      loginError.textContent = err.message || 'Invalid credentials.';
      loginError.classList.remove('hidden');
    } finally {
      loginBtn.disabled = false;
    }
  });

  logoutBtn?.addEventListener('click', () => handleLogout(true));

  $$('.nav-item[data-section]').forEach((item) => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(item.dataset.section);
    });
  });

  hamburgerBtn?.addEventListener('click', () => {
    sidebar.classList.add('open');
    sidebarOverlay.classList.add('show');
  });
  sidebarClose?.addEventListener('click', closeMobileSidebar);
  sidebarOverlay.addEventListener('click', closeMobileSidebar);

  modalClose?.addEventListener('click', closeModal);
  modalOverlay?.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalOverlay.classList.contains('hidden')) {
      closeModal();
    }
  });

  // Support browser back/forward and manual hash changes
  window.addEventListener('hashchange', () => {
    if (!state.token) return;
    const next = location.hash.replace(/^#\/?/, '').trim().toLowerCase();
    if (next && SECTION_LOADERS[next] && next !== state.currentSection) {
      navigate(next, { updateHash: false });
    }
  });

  // ── Boot ─────────────────────────────────────────────────────
  if (state.token) {
    showApp();
  } else {
    showLogin();
  }
})();
