// scripts/seed.js
// Runs the schema and inserts default data into Render PostgreSQL.
// Usage: npm run seed

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { query, exec, dialect } = require('../db/connection');

async function seed() {
  console.log(`\n🌱 Starting database seed (${dialect})...\n`);

  // ── 1. Run Schema ──────────────────────────────────────────
  const schemaFile = dialect === 'sqlite' ? 'schema.sqlite.sql' : 'schema.sql';
  const schemaSQL = fs.readFileSync(
    path.join(__dirname, '../db', schemaFile),
    'utf-8'
  );
  await exec(schemaSQL);
  console.log(`✅ Schema applied (${schemaFile})`);

  // ── 2. Admin User ──────────────────────────────────────────
  const username = process.env.ADMIN_USERNAME || 'admin';
  const rawPassword = process.env.ADMIN_PASSWORD || 'Admin@7Academy2024';
  const hashed = await bcrypt.hash(rawPassword, 12);

  await query(
    `INSERT INTO admins (username, password)
     VALUES ($1, $2)
     ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password`,
    [username, hashed]
  );
  console.log(`✅ Admin user "${username}" created/updated`);

  // ── 3. Site Settings ───────────────────────────────────────
  const settings = [
    { key: 'phone',         value: '+91-9109194017',                  label: 'Phone Number',         group_name: 'contact' },
    { key: 'whatsapp',      value: 'https://wa.me/919109194017',      label: 'WhatsApp Link',        group_name: 'contact' },
    { key: 'email',         value: 'info@7academy.in',                label: 'Email Address',        group_name: 'contact' },
    { key: 'address',       value: 'Near Bus Stand, Baloda Bazar, Chhattisgarh - 493332', label: 'Address', group_name: 'contact' },
    { key: 'map_embed',     value: 'https://maps.google.com/?q=Baloda+Bazar,Chhattisgarh', label: 'Google Maps URL', group_name: 'contact' },
    { key: 'stat_students', value: '2000+',                           label: 'Students Stat',        group_name: 'stats' },
    { key: 'stat_results',  value: '98%',                             label: 'Results Stat',         group_name: 'stats' },
    { key: 'stat_faculty',  value: '10+',                             label: 'Faculty Stat',         group_name: 'stats' },
    { key: 'stat_years',    value: '15+',                             label: 'Years of Excellence',  group_name: 'stats' },
    { key: 'hero_tagline',  value: 'Excellence in Education',         label: 'Hero Tagline',         group_name: 'homepage' },
    { key: 'hero_subtitle', value: 'Baloda Bazar\'s Most Trusted Coaching Institute', label: 'Hero Subtitle', group_name: 'homepage' },
  ];

  for (const s of settings) {
    await query(
      `INSERT INTO site_settings (key, value, label, group_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (key) DO NOTHING`,
      [s.key, s.value, s.label, s.group_name]
    );
  }
  console.log(`✅ ${settings.length} site settings seeded`);

  // ── 4. Notices ─────────────────────────────────────────────
  const notices = [
    { icon: 'fa-solid fa-star',         text: 'Admissions open for Academic Session 2026-27! Register today.', sort_order: 1 },
    { icon: 'fa-solid fa-bell',         text: 'New Batches starting next Monday for Classes 9, 10, and 12 (Board Prep).', sort_order: 2 },
    { icon: 'fa-solid fa-gift',         text: 'Scholarship Eligibility Test (7-SET) Scheduled on 12th July. Up to 100% tuition concession.', sort_order: 3 },
    { icon: 'fa-solid fa-circle-info',  text: 'Free counseling and demo classes available with Director Yogesh Kulhade.', sort_order: 4 },
  ];

  const existingNotices = await query('SELECT COUNT(*) AS cnt FROM notices');
  if (Number(existingNotices.rows[0].cnt) === 0) {
    for (const n of notices) {
      await query(
        `INSERT INTO notices (icon, text, sort_order)
         VALUES ($1, $2, $3)`,
        [n.icon, n.text, n.sort_order]
      );
    }
    console.log(`✅ ${notices.length} notices seeded`);
  } else {
    console.log(`⏭️  Notices already present (${existingNotices.rows[0].cnt}), skipping`);
  }

  // ── 5. Courses ─────────────────────────────────────────────
  const courses = [
    {
      title: 'Primary Schooling Program', badge: 'Primary Schooling', category: 'schooling',
      description: 'Focuses on building reading, logical mathematics concepts, and general basics in a fun, smart visual classroom environment. All subjects covered.',
      duration: 'Full Year', level: 'Nursery - V',
      image_url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?q=80&w=600&auto=format&fit=crop',
      sort_order: 1,
    },
    {
      title: 'Middle School Foundation', badge: 'Middle Schooling', category: 'schooling',
      description: 'Develops logical fundamentals in Mathematics, Sciences, English Grammar, and analytical concepts. Prepares students for board challenges early on.',
      duration: '1 Year', level: 'VI - VIII',
      image_url: 'https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?q=80&w=600&auto=format&fit=crop',
      sort_order: 2,
    },
    {
      title: 'Board Achievers Program', badge: 'High School Boards', category: 'schooling',
      description: 'Comprehensive preparation for ICSE, CBSE, and CGBSE boards. Dedicated conceptual lectures for all subjects with weekly tests and mock board sheets.',
      duration: '1 Year', level: 'IX & X',
      image_url: 'https://images.unsplash.com/photo-1577896851231-70ef18881754?q=80&w=600&auto=format&fit=crop',
      sort_order: 3,
    },
    {
      title: 'Commerce Board Achievers', badge: 'Higher Secondary', category: 'commerce',
      description: 'Specialized coaching for Accountancy, Economics, and Business Studies (BST). High-scoring study modules and chapter notes to ensure board merits.',
      duration: '1 Year', level: 'XI & XII',
      image_url: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?q=80&w=600&auto=format&fit=crop',
      sort_order: 4,
    },
    {
      title: 'B.Com Academy Support', badge: 'Undergraduate', category: 'college',
      description: 'Detailed semester coaching for undergraduate B.Com students. Special focus on corporate law, financial accounting, taxation, and business economics.',
      duration: 'Semesters', level: 'B.Com',
      image_url: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?q=80&w=600&auto=format&fit=crop',
      sort_order: 5,
    },
    {
      title: 'M.Com Advanced Support', badge: 'Postgraduate', category: 'college',
      description: 'Concept-clarity mentoring for M.Com postgraduates. Focuses on advanced accounting, corporate tax planning, statistics, and organisational behaviour.',
      duration: 'Semesters', level: 'M.Com',
      image_url: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?q=80&w=600&auto=format&fit=crop',
      sort_order: 6,
    },
    {
      title: 'Mathematics Special', badge: 'Special Program', category: 'mathematics',
      description: 'Intensive mathematics mastery program covering advanced algebra, calculus, and problem-solving techniques for board and competitive examinations.',
      duration: 'Flexible', level: 'All Classes',
      image_url: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?q=80&w=600&auto=format&fit=crop',
      sort_order: 7,
    },
  ];

  const existingCourses = await query('SELECT COUNT(*) AS cnt FROM courses');
  if (Number(existingCourses.rows[0].cnt) === 0) {
    for (const c of courses) {
      await query(
        `INSERT INTO courses (title, description, badge, category, duration, level, image_url, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [c.title, c.description, c.badge, c.category, c.duration, c.level, c.image_url, c.sort_order]
      );
    }
    console.log(`✅ ${courses.length} courses seeded`);
  } else {
    console.log(`⏭️  Courses already present (${existingCourses.rows[0].cnt}), skipping`);
  }

  // ── 6. Faculty ─────────────────────────────────────────────
  const faculty = [
    { name: 'Mr. Yogesh Kulhade', designation: 'Founder & Director', image_url: 'images/founder.jpg', sort_order: 1 },
    { name: 'Ms. Kajal Kulhade',  designation: 'Faculty',             image_url: 'images/kajal.jpg',   sort_order: 2 },
  ];

  const existingFaculty = await query('SELECT COUNT(*) AS cnt FROM faculty');
  if (Number(existingFaculty.rows[0].cnt) === 0) {
    for (const f of faculty) {
      await query(
        `INSERT INTO faculty (name, designation, image_url, sort_order)
         VALUES ($1, $2, $3, $4)`,
        [f.name, f.designation, f.image_url, f.sort_order]
      );
    }
    console.log(`✅ ${faculty.length} faculty members seeded`);
  } else {
    console.log(`⏭️  Faculty already present (${existingFaculty.rows[0].cnt}), skipping`);
  }

  // ── 7. Results & Gallery (if empty) ────────────────────────
  const existingResults = await query('SELECT COUNT(*) AS cnt FROM results');
  if (Number(existingResults.rows[0].cnt) === 0) {
    const results = [
      { student_name: 'Garima Kanwar',       percentage: '95.9%',  rank: 'Topper', class: 'Board Exam', year: 2025, image_url: 'images/garima.png',    sort_order: 1 },
      { student_name: 'Suryansh Chandrakar', percentage: '95.25%', rank: 'Topper', class: 'Board Exam', year: 2025, image_url: 'images/suryansh.png',  sort_order: 2 },
      { student_name: 'Priyanshu Kanwar',    percentage: '91.4%',  rank: 'Topper', class: 'Board Exam', year: 2025, image_url: 'images/priyanshu.png', sort_order: 3 },
      { student_name: 'Piyush Patel',        percentage: '83.56%', rank: 'Merit',  class: 'Board Exam', year: 2025, image_url: 'images/piyush.png',    sort_order: 4 },
    ];
    for (const r of results) {
      await query(
        `INSERT INTO results (student_name, percentage, rank, class, year, image_url, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [r.student_name, r.percentage, r.rank, r.class, r.year, r.image_url, r.sort_order]
      );
    }
    console.log(`✅ ${results.length} results seeded`);
  } else {
    console.log(`⏭️  Results already present (${existingResults.rows[0].cnt}), skipping`);
  }

  const existingGallery = await query('SELECT COUNT(*) AS cnt FROM gallery');
  if (Number(existingGallery.rows[0].cnt) === 0) {
    const gallery = [
      { title: 'Smart Classroom',  image_url: 'images/class-room.jpg',      caption: 'Premium AC classroom with projector & smart board', category: 'classroom', sort_order: 1 },
      { title: 'Academy Entrance', image_url: 'images/class-reception.jpg', caption: 'Welcome lobby of 7 Academy, Baloda Bazar',          category: 'classroom', sort_order: 2 },
    ];
    for (const g of gallery) {
      await query(
        `INSERT INTO gallery (title, image_url, caption, category, sort_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [g.title, g.image_url, g.caption, g.category, g.sort_order]
      );
    }
    console.log(`✅ ${gallery.length} gallery items seeded`);
  } else {
    console.log(`⏭️  Gallery already present (${existingGallery.rows[0].cnt}), skipping`);
  }

  console.log('\n🎉 Seed completed successfully!\n');
  process.exit(0);
}

seed().catch((err) => {
  console.error('\n❌ Seed failed:', err.message);
  process.exit(1);
});
