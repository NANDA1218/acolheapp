-- Imita o mínimo do Supabase: papéis, esquema auth e auth.uid()
create role anon nologin;
create role authenticated nologin;
create role authenticator login password 'senha' noinherit;
grant anon, authenticated to authenticator;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
-- Projetos novos do Supabase NÃO dão permissões automáticas nas tabelas novas;
-- por isso este banco de teste também não dá (as permissões vêm do 1-criar-banco.sql).
