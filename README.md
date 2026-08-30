# 7 Academy Coaching Institute Website

A modern, production-ready, fully responsive static website developed for **7 Academy**, a premier educational institute located in **Baloda Bazar, Chhattisgarh, India**, founded and directed by **Yogesh Kulhade**.

## 🚀 Key Features

1. **Light & Dark Theme Switch**: Full visual theme toggle integrated using CSS Variables and LocalStorage persistence.
2. **Dynamic Notice Ticker**: High-visibility scrolling announcements banner at the top of all pages.
3. **Typing Subheadings**: Responsive typing text animations on the Hero banner.
4. **Animated Stat Counters**: Numerical counters running when scrolling into viewport (powered by `IntersectionObserver`).
5. **Interactive Courses Grid**: Real-time search engine and tab category selector for course programs.
6. **Masonry Photo Wall & Lightbox**: Dynamic gallery with native lightbox popup and Arrow Keys keyboard controls.
7. **Stepped Timeline & Accordions**: Stepped timeline for admission steps and custom collapsible FAQ elements.
8. **Validated Contact Form**: Full form submission check (Name, Indian phone format standard, Email, Course details) showing a custom success modal upon submission.
9. **SEO Optimization**: Fully integrated Schema Markup, canonical references, Open Graph labels, sitemaps, and robots.txt.
10. **Floating CTAs**: Persistent float shortcuts for direct WhatsApp, Phone call, and back-to-top scrolling.

## 🛠️ Technology Stack

* **Structure**: HTML5
* **Styling**: Custom CSS3 (with CSS variables and animations)
* **Logic**: Vanilla JavaScript ES6
* **Typography**: Google Fonts (Poppins)
* **Icons**: Font Awesome v6.4.0
* **Animations**: AOS (Animate On Scroll) Library

## 📂 Project Structure

```
7-academy/
│
├── index.html          # Homepage
├── about.html          # About page
├── courses.html        # Filterable & searchable courses
├── results.html        # Academic toppers and records
├── gallery.html        # Lightbox masonry photo wall
├── faculty.html        # Expert mentoring profiles
├── contact.html        # Map details & validated inquiry form
├── robots.txt          # SEO Crawl rules
├── sitemap.xml         # XML Sitemap
├── README.md           # Documentation
│
├── css/
│   ├── style.css       # Core stylesheets & tokens
│   └── responsive.css  # Mobile/tablet responsiveness
│
└── js/
    └── main.js         # Core JS interactive scripts
```

## 💻 Local Testing & Setup

To view and test the website locally:

1. Clone or download the directory `7-academy/`.
2. Launch a local web server inside the directory (e.g., using VS Code's "Live Server" extension, or command line tools).
3. If python is installed, run:
   ```bash
   python -m http.server 8000
   ```
   Open `http://localhost:8000` in your web browser.
