-- Some Supabase projects do not auto-grant table privileges on objects created via SQL.
-- The admin panel writes through the service_role key (server only), and signed-in admins read via RLS.
-- Additive only: grants privileges, never removes any.
grant usage on schema public to service_role, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant select on all tables in schema public to authenticated;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
