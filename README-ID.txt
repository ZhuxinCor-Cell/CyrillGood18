CYRILGOOD18 — WEBSITE VIDEO ONLINE
==================================

Isi paket:
- index.html / style.css / app.js : tampilan dan fungsi website.
- config.js : tempat URL/key Supabase dan konfigurasi Cloudinary.
- supabase.sql : struktur database, login profile, video, likes, komentar, subscriptions.

A. SIAPKAN BACKEND SUPABASE (free tier)
1. Buat project di https://supabase.com
2. Buka SQL Editor > New query.
3. Salin seluruh isi file supabase.sql, lalu klik Run.
4. Buka Project Settings > API.
5. Salin Project URL dan anon/public key.

B. SIAPKAN PENYIMPANAN VIDEO CLOUDINARY
1. Buat akun di https://cloudinary.com
2. Buka Settings > Upload > Upload presets.
3. Buat upload preset baru, set Signing Mode = Unsigned.
4. Untuk preset video, gunakan resource type auto/video (Cloudinary unsigned preset).
   Pastikan preset mengizinkan upload video. Catat nama preset dan Cloud Name.
5. Jika upload thumbnail sendiri ingin dipakai, preset yang sama harus mengizinkan image juga.
   Jika konfigurasi preset membatasi format, buat preset unsigned terpisah untuk image dan sesuaikan app.js.
6. Catatan: batas ukuran, durasi, dan kuota mengikuti paket Cloudinary. Jangan menganggap free tier tanpa batas.

C. ISI config.js
Ganti:
YOUR_SUPABASE_PROJECT_URL -> URL project Supabase
YOUR_SUPABASE_ANON_PUBLIC_KEY -> anon/public key Supabase
YOUR_CLOUDINARY_CLOUD_NAME -> Cloudinary Cloud Name
YOUR_UNSIGNED_UPLOAD_PRESET -> nama unsigned upload preset

Anon/public key memang digunakan di frontend; keamanan database ditangani oleh RLS policies di supabase.sql.
JANGAN pernah memasukkan Supabase service_role key atau Cloudinary API secret ke file frontend.

D. DEPLOY
Upload seluruh isi folder ini ke hosting static seperti Vercel, Netlify, atau GitHub Pages.
Untuk Vercel: import repository, Framework Preset = Other, Build Command kosong, Output Directory = .
Website dapat dibuka setelah deployment. Login, upload dan database akan bekerja setelah konfigurasi Supabase + Cloudinary benar.

PENTING
- Website ini menggunakan Supabase Auth, Database, dan Cloudinary upload langsung dari browser.
- Video metadata disimpan di Supabase; file video disimpan di Cloudinary.
- Ini starter project, belum memiliki moderasi konten, laporan video, proteksi hak cipta, atau panel admin.
- Siapa pun yang punya akses upload preset unsigned dapat menggunakannya. Batasi preset/kuota di dashboard Cloudinary dan pantau pemakaian.
- Pastikan ukuran file sesuai batas layanan. Video besar mungkin perlu upload terpecah/chunked dan penyesuaian backend.
- Untuk produksi, aktifkan verifikasi email, captcha/rate limits, kebijakan moderasi, dan batasi upload sesuai kebutuhan.
