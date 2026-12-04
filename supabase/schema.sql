-- ============================================================================
-- AI Comment Moderator — Supabase PostgreSQL Schema & Row-Level Security (RLS)
-- GLA University, Mathura • B.Tech (CSE) Group No. G (Session 2026-27)
-- ============================================================================

-- 1. Create public.profiles table linked to Supabase auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'Human Moderator'
    check (role in ('Lead Researcher', 'Human Moderator')),
  group_name text not null default 'Group No. G',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Enable Row-Level Security (RLS)
alter table public.profiles enable row level security;

-- 3. RLS Policies: Users can read, insert, and update their own profile row
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 4. Optional trigger to automatically populate public.profiles on new signups
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role, group_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'role', 'Human Moderator'),
    coalesce(new.raw_user_meta_data ->> 'group_name', 'Group No. G')
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email,
        role = excluded.role,
        group_name = excluded.group_name,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- 5. Bulk Batch Moderation Reports Table (Optional Cloud Sync)
-- ============================================================================

create table if not exists public.batch_reports (
  id text primary key,
  user_id uuid references auth.users (id) on delete cascade not null,
  title text not null,
  created_at timestamptz not null default now(),
  summary jsonb not null,
  items jsonb not null
);

alter table public.batch_reports enable row level security;

create policy "Users can view their own batch reports"
  on public.batch_reports
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own batch reports"
  on public.batch_reports
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own batch reports"
  on public.batch_reports
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own batch reports"
  on public.batch_reports
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 6. Developer API Keys Table (Per-User SHA-256 Hashed Keys)
-- ============================================================================

create table if not exists public.api_keys (
  id text primary key,
  user_id uuid references auth.users (id) on delete cascade not null,
  key_name text not null,
  key_prefix text not null,
  key_hash text not null unique,
  requests_count integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.api_keys enable row level security;

create policy "Users can view their own API keys"
  on public.api_keys
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own API keys"
  on public.api_keys
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own API keys"
  on public.api_keys
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own API keys"
  on public.api_keys
  for delete
  to authenticated
  using (auth.uid() = user_id);


