-- CyrilGood18 database schema. Run this entire file in Supabase > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Creator',
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '',
  category text not null default 'Other',
  video_url text not null,
  thumbnail_url text,
  cloudinary_public_id text,
  cloudinary_thumbnail_public_id text,
  view_count bigint not null default 0,
  like_count bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(video_id,user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references public.profiles(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(subscriber_id,creator_id),
  check (subscriber_id <> creator_id)
);

-- Create a profile automatically for every new account.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id,display_name)
  values(new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Keep like_count synchronized with likes table.
create or replace function public.sync_video_like_count()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if TG_OP = 'INSERT' then
    update public.videos set like_count = like_count + 1 where id = NEW.video_id;
    return NEW;
  elsif TG_OP = 'DELETE' then
    update public.videos set like_count = greatest(0,like_count - 1) where id = OLD.video_id;
    return OLD;
  end if;
  return null;
end;
$$;
drop trigger if exists likes_count_insert on public.likes;
create trigger likes_count_insert after insert on public.likes for each row execute procedure public.sync_video_like_count();
drop trigger if exists likes_count_delete on public.likes;
create trigger likes_count_delete after delete on public.likes for each row execute procedure public.sync_video_like_count();

alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.subscriptions enable row level security;

create policy "Profiles are publicly readable" on public.profiles for select using (true);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "Published videos are public" on public.videos for select using (true);
create policy "Signed in users can upload videos" on public.videos for insert to authenticated with check (auth.uid() = user_id);
create policy "Owners can update videos" on public.videos for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owners can delete videos" on public.videos for delete to authenticated using (auth.uid() = user_id);

create policy "Likes are public" on public.likes for select using (true);
create policy "Users manage own likes" on public.likes for insert to authenticated with check (auth.uid() = user_id);
create policy "Users remove own likes" on public.likes for delete to authenticated using (auth.uid() = user_id);

create policy "Comments are public" on public.comments for select using (true);
create policy "Signed in users comment as themselves" on public.comments for insert to authenticated with check (auth.uid() = user_id);
create policy "Users delete own comments" on public.comments for delete to authenticated using (auth.uid() = user_id);

create policy "Subscriptions visible to all" on public.subscriptions for select using (true);
create policy "Users subscribe as themselves" on public.subscriptions for insert to authenticated with check (auth.uid() = subscriber_id);
create policy "Users unsubscribe themselves" on public.subscriptions for delete to authenticated using (auth.uid() = subscriber_id);

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.videos, public.likes, public.comments, public.subscriptions to anon, authenticated;
grant insert, update, delete on public.profiles to authenticated;
grant insert, update, delete on public.videos to authenticated;
grant insert, delete on public.likes to authenticated;
grant insert, delete on public.comments to authenticated;
grant insert, delete on public.subscriptions to authenticated;


-- Safe migration for an existing CyrilGood18 database (also safe to re-run).
alter table public.videos
  add column if not exists cloudinary_thumbnail_public_id text;
