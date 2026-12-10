-- Run once in Supabase Dashboard > SQL Editor for an existing CyrilGood18 project.
alter table public.videos
  add column if not exists cloudinary_thumbnail_public_id text;
