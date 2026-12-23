// js/api-sync.js
// Progressive enhancement: syncs public 7 Academy pages with the Express REST API.
// Existing static HTML remains intact as fallback if the API is unreachable or empty.

(() => {
  'use strict';

  function esc(val) {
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
    if (/^(https?:\/\/|\/|images\/)/i.test(trimmed)) return trimmed;
    return '';
  }

  // Matches /courses, /courses/, /courses.html (works on both Netlify pretty URLs and Render/localhost)
  function isPage(name) {
    const clean = location.pathname.toLowerCase().replace(/\/+$/, '').replace(/\.html$/, '');
    return clean === `/${name}` || clean.endsWith(`/${name}`);
  }

  // Use same-origin API on localhost or Render; point to Render API when hosted on Netlify/other static domains.
  const API_BASE =
    /^(localhost|127\.0\.0\.1)$/i.test(location.hostname) || location.hostname.endsWith('.onrender.com')
      ? ''
      : 'https://seven-academy.onrender.com';

  async function fetchJson(url, retries = 2) {
    const sep = url.includes('?') ? '&' : '?';
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(`${API_BASE}${url}${sep}_t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, (attempt + 1) * 4000));
        }
      }
    }
    throw lastErr;
  }

  function refreshAos() {
    if (window.AOS) {
      if (typeof window.AOS.refreshHard === 'function') window.AOS.refreshHard();
      else if (typeof window.AOS.refresh === 'function') window.AOS.refresh();
    }
  }

  // ── Notices Ticker ───────────────────────────────────────────
  async function syncNotices() {
    const ticker = document.querySelector('.notice-ticker-wrapper .ticker-content');
    if (!ticker) return;
    try {
      const notices = await fetchJson('/api/notices');
      if (!Array.isArray(notices) || notices.length === 0) return;
      ticker.innerHTML = notices
        .map(
          (n) => `
          <div class="ticker-item">
            <i class="${esc(n.icon || 'fa-solid fa-star')}"></i> ${esc(n.text)}
          </div>`
        )
        .join('');
    } catch {
      // Keep static fallback notices
    }
  }

  // ── Courses Page ─────────────────────────────────────────────
  async function syncCourses() {
    if (!isPage('courses')) return;
    const grid = document.querySelector('.course-grid');
    if (!grid) return;
    try {
      const courses = await fetchJson('/api/courses');
      if (!Array.isArray(courses) || courses.length === 0) return;
      grid.innerHTML = courses
        .map((c) => {
          const img = safeUrl(c.image_url) || 'images/class-room.jpg';
          return `
            <div class="course-card card-glass" data-category="${esc(c.category)}">
              <div class="course-img-wrapper">
                ${c.badge ? `<span class="course-badge">${esc(c.badge)}</span>` : ''}
                <img loading="lazy" src="${esc(img)}" alt="${esc(c.title)}" onerror="this.onerror=null;this.src='images/class-room.jpg'">
              </div>
              <div class="course-body">
                <div class="course-meta">
                  ${c.duration ? `<span><i class="fa-solid fa-calendar"></i> ${esc(c.duration)}</span>` : ''}
                  ${c.level ? `<span><i class="fa-solid fa-user"></i> ${esc(c.level)}</span>` : ''}
                </div>
                <h3>${esc(c.title)}</h3>
                <p>${esc(c.description)}</p>
                <div class="course-footer">
                  <span class="course-price">${esc(c.level || c.category)}</span>
                  <a href="contact.html" class="btn btn-primary btn-sm">Enroll Now</a>
                </div>
              </div>
            </div>`;
        })
        .join('');
      refreshAos();
    } catch {
      // Keep static fallback courses
    }
  }

  // ── Faculty Page ─────────────────────────────────────────────
  async function syncFaculty() {
    if (!isPage('faculty')) return;
    const grid = document.querySelector('.faculty-grid');
    if (!grid) return;
    try {
      const faculty = await fetchJson('/api/faculty');
      if (!Array.isArray(faculty) || faculty.length === 0) return;

      // Adapt inline 2-column cap cleanly when admin adds 3+ (or 1) faculty members
      if (faculty.length === 2) {
        grid.style.maxWidth = '700px';
        grid.style.gridTemplateColumns = 'repeat(2, 1fr)';
      } else if (faculty.length === 1) {
        grid.style.maxWidth = '360px';
        grid.style.gridTemplateColumns = '1fr';
      } else {
        grid.style.maxWidth = '100%';
        grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(260px, 1fr))';
      }

      grid.innerHTML = faculty
        .map((f) => {
          const img = safeUrl(f.image_url) || 'images/logo.png';
          return `
            <div class="faculty-card card-glass">
              <div class="faculty-img-wrapper">
                <img loading="lazy" src="${esc(img)}" alt="${esc(f.name)} - ${esc(f.designation || 'Faculty')}" onerror="this.onerror=null;this.src='images/logo.png'">
              </div>
              <div class="faculty-info">
                <span class="designation">${esc(f.designation || 'Faculty')}</span>
                <h3>${esc(f.name)}</h3>
              </div>
            </div>`;
        })
        .join('');
      refreshAos();
    } catch {
      // Keep static fallback faculty
    }
  }

  // ── Results Page ─────────────────────────────────────────────
  async function syncResults() {
    if (!isPage('results')) return;
    const firstResult = document.querySelector('.result-card');
    const grid = firstResult ? firstResult.parentElement : null;
    if (!grid) return;
    try {
      const results = await fetchJson('/api/results');
      if (!Array.isArray(results) || results.length === 0) return;
      grid.innerHTML = results
        .map((r) => {
          const img = safeUrl(r.image_url) || 'images/logo.png';
          const meta = [r.class, r.rank, r.year].filter(Boolean).join(' • ');
          return `
            <div class="result-card card-glass">
              <div class="result-header" style="margin-bottom: ${r.description ? '12px' : '0'};">
                <div class="result-img-wrapper">
                  <img loading="lazy" src="${esc(img)}" alt="${esc(r.student_name)} Topper" onerror="this.onerror=null;this.src='images/logo.png'">
                </div>
                <div class="result-name-rank">
                  <h3>${esc(r.student_name)}</h3>
                  ${meta ? `<small>${esc(meta)}</small>` : ''}
                </div>
                ${r.percentage ? `<div class="result-percentage-badge">${esc(r.percentage)}</div>` : ''}
              </div>
              ${r.description ? `<p style="margin:0;color:var(--text-muted);font-size:0.9rem;">${esc(r.description)}</p>` : ''}
            </div>`;
        })
        .join('');
      refreshAos();
    } catch {
      // Keep static fallback results
    }
  }

  // ── Gallery Page ─────────────────────────────────────────────
  function bindGalleryLightbox(grid) {
    const lightbox = document.getElementById('lightbox');
    const lbImg = document.querySelector('.lightbox-img');
    const lbCaption = document.querySelector('.lightbox-caption');
    const lbClose = document.querySelector('.lightbox-close');
    const lbPrev = document.querySelector('.lightbox-prev');
    const lbNext = document.querySelector('.lightbox-next');
    if (!lightbox || !lbImg) return;

    const items = Array.from(grid.querySelectorAll('.gallery-item'));
    let currentIndex = 0;

    function showAt(idx) {
      if (items.length === 0) return;
      currentIndex = (idx + items.length) % items.length;
      const el = items[currentIndex];
      const imgEl = el.querySelector('img');
      const titleEl = el.querySelector('h4');
      const pEl = el.querySelector('p');
      if (!imgEl) return;
      lbImg.src = imgEl.src;
      if (lbCaption) {
        lbCaption.textContent = [titleEl?.textContent, pEl?.textContent].filter(Boolean).join(' - ');
      }
      lightbox.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }

    function hide() {
      lightbox.style.display = 'none';
      document.body.style.overflow = 'auto';
    }

    items.forEach((el, idx) => {
      el.addEventListener('click', () => showAt(idx));
    });

    if (lbClose) lbClose.onclick = hide;
    lightbox.onclick = (e) => {
      if (e.target === lightbox) hide();
    };
    if (lbPrev) {
      lbPrev.onclick = (e) => {
        e.stopPropagation();
        showAt(currentIndex - 1);
      };
    }
    if (lbNext) {
      lbNext.onclick = (e) => {
        e.stopPropagation();
        showAt(currentIndex + 1);
      };
    }
    document.onkeydown = (e) => {
      if (lightbox.style.display !== 'flex') return;
      if (e.key === 'Escape') hide();
      else if (e.key === 'ArrowRight') showAt(currentIndex + 1);
      else if (e.key === 'ArrowLeft') showAt(currentIndex - 1);
    };
  }

  async function syncGallery() {
    if (!isPage('gallery')) return;
    const grid = document.querySelector('.gallery-grid');
    if (!grid) return;
    try {
      const items = await fetchJson('/api/gallery');
      if (!Array.isArray(items) || items.length === 0) return;
      grid.innerHTML = items
        .map((g) => {
          const img = safeUrl(g.image_url) || 'images/class-room.jpg';
          return `
            <div class="gallery-item" data-category="${esc(g.category || 'general')}">
              <img loading="lazy" src="${esc(img)}" alt="${esc(g.title || '7 Academy Gallery')}" onerror="this.onerror=null;this.src='images/class-room.jpg'">
              <div class="gallery-img-overlay">
                <i class="fa-solid fa-magnifying-glass-plus"></i>
                <h4>${esc(g.title || '7 Academy')}</h4>
                ${g.caption ? `<p>${esc(g.caption)}</p>` : ''}
              </div>
            </div>`;
        })
        .join('');
      bindGalleryLightbox(grid);
      refreshAos();
    } catch {
      // Keep static fallback gallery
    }
  }

  // ── Footer / Contact Settings ────────────────────────────────
  async function syncSettings() {
    try {
      const settings = await fetchJson('/api/settings');
      if (!settings || typeof settings !== 'object') return;

      if (settings.address) {
        document.querySelectorAll('.footer-contact-info .fa-location-dot').forEach((icon) => {
          const span = icon.parentElement?.querySelector('span');
          if (span) span.textContent = settings.address;
        });
      }
      if (settings.phone) {
        document.querySelectorAll('.footer-contact-info .fa-phone').forEach((icon) => {
          const span = icon.parentElement?.querySelector('span');
          if (span) span.textContent = settings.phone;
        });
      }
      if (settings.email) {
        document.querySelectorAll('.footer-contact-info .fa-envelope').forEach((icon) => {
          const span = icon.parentElement?.querySelector('span');
          if (span) {
            span.innerHTML = `<a href="mailto:${esc(settings.email)}" style="color: inherit; text-decoration: none;">${esc(settings.email)}</a>`;
          }
        });
      }
    } catch {
      // Keep static fallback contact info
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    syncNotices();
    syncCourses();
    syncFaculty();
    syncResults();
    syncGallery();
    syncSettings();
  });
})();
