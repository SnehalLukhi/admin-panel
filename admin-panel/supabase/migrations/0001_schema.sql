-- AI Photography Admin Panel: schema
-- Run in the Supabase SQL editor (or `supabase db push`). Idempotent where practical.
-- Security model: RLS is ON everywhere. Signed-in admins may READ; every WRITE goes through
-- Next.js server actions using the service-role key (never exposed to the browser).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- admins
do $$ begin
  create type public.admin_role as enum ('super_admin', 'admin', 'editor', 'viewer');
exception when duplicate_object then null; end $$;

create table if not exists public.admin_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  role        public.admin_role not null default 'viewer',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger admin_profiles_updated before update on public.admin_profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_profiles where id = auth.uid() and is_active);
$$;

-- ---------------------------------------------------------------- modules
-- A module is a kind of content (AI Photography, Hairstyle, Beard, Cartoon ...).
-- It decides which fields the category / template forms show, so new content types need no code.
create table if not exists public.modules (
  key              text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  name             text not null,
  singular_label   text not null default 'Template',
  description      text,
  icon             text not null default 'layers',
  sort_order       integer not null default 0,
  is_active        boolean not null default true,
  category_fields  text[] not null default '{}',
  template_fields  text[] not null default '{}',
  default_cost     integer not null default 10 check (default_cost >= 0),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger modules_updated before update on public.modules
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- categories
create table if not exists public.categories (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[A-Za-z0-9_-]{1,64}$'),  -- the public id the mobile API uses
  module_key     text not null references public.modules(key) on update cascade,
  parent_id      uuid references public.categories(id) on delete restrict,
  is_group       boolean not null default false,
  name           text not null,
  description    text,
  subtitle       text,
  gender         text check (gender in ('male','female','all')),
  image_path     text,           -- category cover image
  media_path     text,           -- carousel entries: video or image shown in the carousel
  media_type     text check (media_type in ('image','video')),
  timing_seconds numeric(8,2),   -- carousel entries: how long to show the entry
  sort_order     integer not null default 0,
  is_active      boolean not null default true,    -- enabled / disabled
  is_published   boolean not null default false,   -- visible to the mobile API
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index if not exists categories_module_idx on public.categories (module_key, sort_order);
create index if not exists categories_parent_idx on public.categories (parent_id, sort_order);
create trigger categories_updated before update on public.categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- templates
create table if not exists public.templates (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null check (slug ~ '^[A-Za-z0-9_-]{1,120}$'),  -- the public id the mobile API uses
  category_id        uuid not null references public.categories(id) on delete restrict,
  name               text not null,
  description        text,
  preview_path       text,       -- storage path ("templates/x.jpg") or a legacy path starting with "/"
  before_path        text,       -- Beard / Fun: "before" photo
  gender             text check (gender in ('male','female','all')),
  aspect_ratio       text not null default '9:16',
  cost_coins         integer not null default 10 check (cost_coins >= 0),
  num_inputs         integer not null default 1 check (num_inputs >= 0),
  min_people         integer not null default 1 check (min_people >= 0),
  prompt             text,
  negative_prompt    text,
  style_title_prompt text,
  style_desc_prompt  text,
  value              text,       -- value sent to the generate API (hair style, beard preset, cartoon type ...)
  color              text,       -- Fun styles: hair colour sent to the generate API
  sub_title          text,
  params             jsonb not null default '{}'::jsonb,   -- any extra supported parameter
  sort_order         integer not null default 0,
  is_active          boolean not null default true,
  is_published       boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (category_id, slug)
);
create index if not exists templates_category_idx on public.templates (category_id, sort_order);
create index if not exists templates_slug_idx on public.templates (slug);
create trigger templates_updated before update on public.templates
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- media
create table if not exists public.media_assets (
  id          uuid primary key default gen_random_uuid(),
  bucket      text not null default 'media',
  path        text not null unique,
  name        text not null,
  kind        text not null check (kind in ('image','video')),
  mime        text,
  size_bytes  bigint,
  folder      text not null default 'general',
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists media_assets_created_idx on public.media_assets (created_at desc);

-- Home / intro / premium screen content (header + description + media), ordered inside a group.
create table if not exists public.home_slots (
  id          uuid primary key default gen_random_uuid(),
  group_key   text not null check (group_key ~ '^[a-z0-9_]{2,40}$'),
  slot_key    text not null,
  title       text,
  description text,
  media_path  text,
  media_type  text not null default 'image' check (media_type in ('image','video')),
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (group_key, slot_key)
);
create trigger home_slots_updated before update on public.home_slots
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- AI + credits + settings
create table if not exists public.ai_features (
  key               text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  name              text not null,
  description       text,
  provider          text not null default 'ailab',
  endpoint          text,
  module_key        text references public.modules(key) on update cascade on delete set null,
  token_cost        integer not null default 1 check (token_cost >= 0),
  max_upload_mb     integer not null default 10 check (max_upload_mb > 0),
  allowed_formats   text[] not null default '{jpeg,png}',
  is_enabled        boolean not null default true,
  config            jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now()
);
create trigger ai_features_updated before update on public.ai_features
  for each row execute function public.set_updated_at();

-- Allowed values for a feature (cartoon types, beard presets, image sizes ...).
create table if not exists public.ai_options (
  id           uuid primary key default gen_random_uuid(),
  feature_key  text not null references public.ai_features(key) on update cascade on delete cascade,
  value        text not null,
  label        text,
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  unique (feature_key, value)
);

create table if not exists public.app_settings (
  key         text primary key check (key ~ '^[a-z0-9_.]{2,80}$'),
  value       jsonb not null default 'null'::jsonb,
  group_key   text not null default 'general',
  description text,
  updated_by  uuid references auth.users(id) on delete set null,
  updated_at  timestamptz not null default now()
);
create trigger app_settings_updated before update on public.app_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- audit
create table if not exists public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  actor_email text,
  action      text not null,       -- create | update | delete | reorder | login | upload ...
  entity      text not null,       -- category | template | media | setting ...
  entity_id   text,
  summary     text,
  details     jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity, entity_id);

-- ---------------------------------------------------------------- reorder (atomic, whitelisted)
create or replace function public.reorder_rows(p_table text, p_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_table not in ('categories', 'templates', 'home_slots') then
    raise exception 'reorder not allowed for %', p_table;
  end if;
  execute format(
    'update public.%I t set sort_order = o.ord - 1 from unnest($1) with ordinality as o(id, ord) where t.id = o.id',
    p_table
  ) using p_ids;
end $$;
revoke all on function public.reorder_rows(text, uuid[]) from public, anon, authenticated;
grant execute on function public.reorder_rows(text, uuid[]) to service_role;

-- ---------------------------------------------------------------- RLS
-- Read-only for signed-in admins; no insert/update/delete policies exist, so writes need the service role.
do $$
declare t text;
begin
  foreach t in array array['modules','categories','templates','media_assets','home_slots','ai_features','ai_options','app_settings','audit_logs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admins read" on public.%I', t);
    execute format('create policy "admins read" on public.%I for select to authenticated using (public.is_admin())', t);
  end loop;
end $$;

alter table public.admin_profiles enable row level security;
drop policy if exists "read own or admin" on public.admin_profiles;
create policy "read own or admin" on public.admin_profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800,
        array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Public read of objects is implied by public = true. Uploads/deletes use the service role only.
