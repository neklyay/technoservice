-- Только для локального PostgreSQL WASM и тестов.
create role anon; create role authenticated;
create schema auth;
create table auth.users(id uuid primary key,email text not null unique,raw_user_meta_data jsonb not null default '{}',local_digest text);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;
