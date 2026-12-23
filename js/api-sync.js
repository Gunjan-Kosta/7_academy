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

  // Use same-origin API on localhost or Render; point to Render API when hosted on Netlify/other static domains.
  const API_BASE = /^(localhost|127\.0\.0\.1)$/i.test(location.hostname) || location.hostname.endsWith('.onrender.com')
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
    const page = location.pathname.toLowerCase();
    if (!page.endsWith('courses.html')) return;
    const grid = document.querySelector('.course-grid');
    if (!grid) return;
    try {
      const courses = await fetchJson('/api/courses');
      if (!Array.isArray(courses) || courses.length === 0) return;
      grid.innerHTML = courses
        .map((c, idx) => {
          const img = safeUrl(c.image_url) || 'images/class-room.jpg';
          return `
            <div class="course-card card-glass" data-category="${esc(c.category)}" data-aos="fade-up" data-aos-duration="600" data-aos-delay="${(idx % 3) * 100}">
              <div class="course-img-wrapper">
                ${c.badge ? `<span class="course-badge">${esc(c.badge)}</span>` : ''}
                <img loading="lazy" src="${esc(img)}" alt="${esc(c.title)}">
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
      if (window.AOS && typeof window.AOS.refresh === 'function') window.AOS.refresh();
    } catch {
      // Keep static fallback courses
    }
  }

  // ── Faculty Page ─────────────────────────────────────────────
  async function syncFaculty() {
    const page = location.pathname.toLowerCase();
    if (!page.endsWith('faculty.html')) return;
    const grid = document.querySelector('.faculty-grid');
    if (!grid) return;
    try {
      const faculty = await fetchJson('/api/faculty');
      if (!Array.isArray(faculty) || faculty.length === 0) return;
      grid.innerHTML = faculty
        .map((f, idx) => {
          const img = safeUrl(f.image_url) || 'images/logo.png';
          return `
            <div class="faculty-card card-glass" data-aos="fade-up" data-aos-duration="600" data-aos-delay="${(idx % 3) * 100}">
              <div class="faculty-img-wrapper">
                <img loading="lazy" src="${esc(img)}" alt="${esc(f.name)} - ${esc(f.designation || 'Faculty')}">
              </div>
              <div class="faculty-info">
                <span class="designation">${esc(f.designation || 'Faculty')}</span>
                <h3>${esc(f.name)}</h3>
              </div>
            </div>`;
        })
        .join('');
      if (window.AOS && typeof window.AOS.refresh === 'function') window.AOS.refresh();
    } catch {
      // Keep static fallback faculty
    }
  }

  // ── Results Page ─────────────────────────────────────────────
  async function syncResults() {
    const page = location.pathname.toLowerCase();
    if (!page.endsWith('results.html')) return;
    const firstResult = document.querySelector('.result-card');
    const grid = firstResult ? firstResult.parentElement : null;
    if (!grid) return;
    try {
      const results = await fetchJson('/api/results');
      if (!Array.isArray(results) || results.length === 0) return;
      grid.innerHTML = results
        .map((r, idx) => {
          const img = safeUrl(r.image_url) || 'images/logo.png';
          return `
            <div class="result-card card-glass" data-aos="fade-up" data-aos-duration="600" data-aos-delay="${(idx % 4) * 100}">
              <div class="result-header" style="margin-bottom: 0;">
                <div class="result-img-wrapper">
                  <img loading="lazy" src="${esc(img)}" alt="${esc(r.student_name)} Topper">
                </div>
                <div class="result-name-rank">
                  <h3>${esc(r.student_name)}</h3>
                  ${r.rank || r.class ? `<small>${esc([r.class, r.rank, r.year].filter(Boolean).join(' • '))}</small>` : ''}
                </div>
                ${r.percentage ? `<div class="result-percentage-badge">${esc(r.percentage)}</div>` : ''}
              </div>
            </div>`;
        })
        .join('');
      if (window.AOS && typeof window.AOS.refresh === 'function') window.AOS.refresh();
    } catch {
      // Keep static fallback results
    }
  }

  // ── Gallery Page ─────────────────────────────────────────────
  async function syncGallery() {
    const page = location.pathname.toLowerCase();
    if (!page.endsWith('gallery.html')) return;
    const grid = document.querySelector('.gallery-grid');
    if (!grid) return;
    try {
      const items = await fetchJson('/api/gallery');
      if (!Array.isArray(items) || items.length === 0) return;
      grid.innerHTML = items
        .map((g, idx) => {
          const img = safeUrl(g.image_url) || 'images/class-room.jpg';
          return `
            <div class="gallery-item" data-category="${esc(g.category || 'general')}" data-aos="fade-up" data-aos-duration="500" data-aos-delay="${(idx % 3) * 100}">
              <img loading="lazy" src="${esc(img)}" alt="${esc(g.title || '7 Academy Gallery')}">
              <div class="gallery-img-overlay">
                <i class="fa-solid fa-magnifying-glass-plus"></i>
                <h4>${esc(g.title || '7 Academy')}</h4>
                ${g.caption ? `<p>${esc(g.caption)}</p>` : ''}
              </div>
            </div>`;
        })
        .join('');

      // Re-bind lightbox click events for newly injected gallery items
      const lightbox = document.getElementById('lightbox');
      const lbImg = document.querySelector('.lightbox-img');
      const lbCaption = document.querySelector('.lightbox-caption');
      if (lightbox && lbImg) {
        grid.querySelectorAll('.gallery-item').forEach((el) => {
          el.addEventListener('click', () => {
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
          });
        });
      }
      if (window.AOS && typeof window.AOS.refresh === 'function') window.AOS.refresh();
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
