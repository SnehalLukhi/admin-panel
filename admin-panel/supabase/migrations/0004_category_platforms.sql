-- Which apps a category is shown in. Existing and new categories default to every platform.
alter table public.categories
  add column if not exists platforms text[] not null default '{android,ios}'
  check (platforms <@ array['android','ios']::text[]);
create index if not exists categories_platforms_idx on public.categories using gin (platforms);
