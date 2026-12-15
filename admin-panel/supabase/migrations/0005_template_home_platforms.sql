-- Android / iOS / Both for templates and home screen items, the same way categories already have it (0004).
--
-- Additive only:
--   * adds one column to templates and one to home_slots, defaulting to both platforms,
--     so every existing row keeps showing in every app exactly as before;
--   * adds two indexes.
-- No existing column, constraint, id or row is changed or removed. Safe to run more than once.
-- Rollback: supabase/rollback/0005_template_home_platforms_down.sql

alter table public.templates
  add column if not exists platforms text[] not null default '{android,ios}'
  check (cardinality(platforms) > 0 and platforms <@ array['android','ios']::text[]);
create index if not exists templates_platforms_idx on public.templates using gin (platforms);

alter table public.home_slots
  add column if not exists platforms text[] not null default '{android,ios}'
  check (cardinality(platforms) > 0 and platforms <@ array['android','ios']::text[]);
create index if not exists home_slots_platforms_idx on public.home_slots using gin (platforms);
