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

E. FITUR HAPUS VIDEO (WAJIB UNTUK DELETE CLOUDINARY)
Fitur hapus memakai Supabase Edge Function agar Cloudinary API Secret tidak pernah dikirim ke browser.

1. Di Supabase Dashboard > SQL Editor, jalankan bagian migrasi di akhir supabase.sql (perintah ALTER TABLE menambah kolom cloudinary_thumbnail_public_id). Ini diperlukan agar thumbnail yang di-upload terpisah juga dapat dihapus.
2. Pastikan policy RLS pada tabel videos berikut tetap ada (sudah tercantum di supabase.sql):
   create policy "Owners can delete videos" on public.videos
   for delete to authenticated using (auth.uid() = user_id);
3. Install Supabase CLI di komputer/Termux yang mendukung, lalu login dan link project:
   supabase login
   supabase link --project-ref PROJECT_REF_KAMU
4. Atur secrets server (ambil API Key dan API Secret di Cloudinary Dashboard > Settings > API Keys):
   supabase secrets set CLOUDINARY_CLOUD_NAME=enagkqh7 CLOUDINARY_API_KEY=API_KEY_KAMU CLOUDINARY_API_SECRET=API_SECRET_KAMU
   Jangan menaruh API Secret di config.js, GitHub Pages, atau membagikannya ke orang lain.
5. Deploy fungsi dari folder project:
   supabase functions deploy delete-video
   SUPABASE_URL dan SUPABASE_ANON_KEY tersedia otomatis sebagai environment Supabase Edge Functions.
6. Upload ulang app.js, index.html, config.js, dan style.css ke GitHub Pages. Folder supabase/functions hanya untuk source Edge Function; deploy fungsi menggunakan Supabase CLI, bukan GitHub Pages.

Setelah deploy, login dengan akun pemilik video, buka videonya, lalu tekan Delete video dan konfirmasi. Fungsi memeriksa pemilik berdasarkan JWT/RLS, menghapus asset video Cloudinary, lalu menghapus record Supabase. Jika fungsi belum di-deploy atau Cloudinary secret salah, penghapusan akan gagal dengan pesan error dan record database tidak sengaja dihapus.

Catatan: versi ini menghapus file video utama dan thumbnail yang di-upload terpisah. Untuk video lama yang dibuat sebelum kolom cloudinary_thumbnail_public_id tersedia, file thumbnail lama mungkin tertinggal di Cloudinary; record video dan file video utama tetap dapat dihapus.
