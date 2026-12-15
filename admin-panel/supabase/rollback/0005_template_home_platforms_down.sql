-- Undo 0005_template_home_platforms.sql.
-- Only run this after the admin code that uses these columns has been rolled back:
-- dropping a column discards the Android / iOS / Both choice saved on templates and home items.
drop index if exists public.templates_platforms_idx;
drop index if exists public.home_slots_platforms_idx;
alter table public.templates  drop column if exists platforms;
alter table public.home_slots drop column if exists platforms;
