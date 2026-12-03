-- =====================================================================
--  ACOLHEAPP — ATUALIZAR UM BANCO JÁ CRIADO
--  Use só se o seu banco foi criado com uma versão anterior do
--  1-criar-banco.sql. Deixa o banco igual à versão atual, sem apagar
--  nenhuma conta, publicação ou comentário.
--  SQL Editor > New query > cole tudo > Run. Pode rodar mais de uma vez.
--  No fim aparece uma tabela: todas as linhas devem mostrar "RLS ativo = true".
-- =====================================================================


-- 1. Tabela de opiniões (se ainda não existir)
create table if not exists public.opinioes (
  id        bigint generated always as identity primary key,
  autora    uuid default auth.uid() references public.perfis (id) on delete set null,
  tipo      text not null check (tipo in ('elogio', 'sugestao', 'problema', 'outro')),
  nota      smallint not null check (nota between 1 and 5),
  mensagem  text check (char_length(mensagem) <= 2000),
  lida      boolean not null default false,
  criado_em timestamptz not null default now()
);


-- 2. Regras de conteúdo (valem para tudo que for escrito daqui em diante)
do $$
declare
  regra record;
begin
  for regra in select * from (values
    ('publicacoes', 'publicacoes_titulo_valido', 'check (char_length(btrim(titulo)) between 3 and 120)'),
    ('publicacoes', 'publicacoes_texto_valido',  'check (char_length(texto) <= 5000 and btrim(texto) <> '''')'),
    ('comentarios', 'comentarios_texto_valido',  'check (char_length(texto) <= 2000 and btrim(texto) <> '''')'),
    ('denuncias',   'denuncias_motivo_valido',   'check (char_length(btrim(motivo)) between 3 and 500)'),
    ('conteudos',   'conteudos_tamanhos',        'check (char_length(categoria) <= 60 and char_length(titulo) <= 150 and char_length(fonte_nome) <= 150 and char_length(texto) <= 5000 and btrim(texto) <> '''')'),
    ('conteudos',   'conteudos_link_seguro',     'check (fonte_url ~* ''^https?://[^\s<>"]+$'' and char_length(fonte_url) <= 500)')
  ) as r(tabela, nome, definicao)
  loop
    if not exists (select 1 from pg_constraint where conname = regra.nome) then
      execute format('alter table public.%I add constraint %I %s not valid',
                     regra.tabela, regra.nome, regra.definicao);
    end if;
  end loop;
end $$;


-- 3. Índices
create index if not exists publicacoes_tema_recente on public.publicacoes (tema, criado_em desc);
create index if not exists publicacoes_autora       on public.publicacoes (autora, criado_em);
create index if not exists comentarios_publicacao   on public.comentarios (publicacao_id, criado_em);
create index if not exists comentarios_autora       on public.comentarios (autora, criado_em);
create index if not exists denuncias_denunciante    on public.denuncias (denunciante, criado_em);
create index if not exists denuncias_publicacao     on public.denuncias (publicacao_id);
create index if not exists denuncias_comentario     on public.denuncias (comentario_id);
create index if not exists opinioes_autora          on public.opinioes (autora, criado_em);


-- 4. Funções (versões atuais)
create or replace function public.is_moderadora()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select moderadora from public.perfis where id = auth.uid()), false);
$$;

create or replace function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  apelido text := left(btrim(coalesce(new.raw_user_meta_data ->> 'apelido', '')), 40);
begin
  if coalesce((new.raw_user_meta_data ->> 'aceite_termos')::boolean, false) is not true then
    raise exception 'É preciso aceitar os Termos de Uso e a Política de Privacidade.';
  end if;
  if char_length(apelido) < 2 then
    apelido := 'Mãe';
  end if;

  insert into public.perfis (id, apelido, cidade, aceite_termos_em)
  values (new.id, apelido,
          nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'cidade', '')), 60), ''),
          now());
  return new;
end;
$$;

create or replace function public.excluir_minha_conta()
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Você precisa estar logada.';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

create or replace function public.estatisticas()
returns json
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_moderadora() then
    raise exception 'Apenas a moderadora pode ver as estatísticas.';
  end if;

  return json_build_object(
    'maes_cadastradas',      (select count(*) from public.perfis),
    'publicacoes',           (select count(*) from public.publicacoes),
    'comentarios',           (select count(*) from public.comentarios),
    'denuncias_abertas',     (select count(*) from public.denuncias where situacao = 'aberta'),
    'ativas_ultimos_7_dias', (select count(distinct autora) from (
                                select autora from public.publicacoes where criado_em > now() - interval '7 days'
                                union all
                                select autora from public.comentarios where criado_em > now() - interval '7 days'
                              ) a),
    'novas_ultimos_7_dias',  (select count(*) from public.perfis where criado_em > now() - interval '7 days'),
    'opinioes',              (select count(*) from public.opinioes),
    'nota_media',            (select round(avg(nota), 1) from public.opinioes)
  );
end;
$$;

create or replace function public.marcar_editado()
returns trigger
language plpgsql
as $$
begin
  new.editado_em := now();
  return new;
end;
$$;

create or replace function public.limitar_por_hora()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  total integer;
begin
  perform pg_advisory_xact_lock(hashtext(tg_table_name || coalesce(auth.uid()::text, '')));

  execute format(
    'select count(*) from %I.%I where %I = $1 and criado_em > now() - interval ''1 hour''',
    tg_table_schema, tg_table_name, tg_argv[0])
  into total using auth.uid();

  if total >= tg_argv[1]::integer then
    raise exception 'Limite por hora atingido. Aguarde um pouco e tente de novo.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;


-- 5. Gatilhos
drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

drop trigger if exists publicacoes_marcar_editado on public.publicacoes;
create trigger publicacoes_marcar_editado
  before update on public.publicacoes
  for each row execute function public.marcar_editado();
drop trigger if exists comentarios_marcar_editado on public.comentarios;
create trigger comentarios_marcar_editado
  before update on public.comentarios
  for each row execute function public.marcar_editado();

drop trigger if exists publicacoes_limite on public.publicacoes;
create trigger publicacoes_limite
  before insert on public.publicacoes
  for each row execute function public.limitar_por_hora('autora', '10');
drop trigger if exists comentarios_limite on public.comentarios;
create trigger comentarios_limite
  before insert on public.comentarios
  for each row execute function public.limitar_por_hora('autora', '60');
drop trigger if exists denuncias_limite on public.denuncias;
create trigger denuncias_limite
  before insert on public.denuncias
  for each row execute function public.limitar_por_hora('denunciante', '20');
drop trigger if exists opinioes_limite on public.opinioes;
create trigger opinioes_limite
  before insert on public.opinioes
  for each row execute function public.limitar_por_hora('autora', '5');

revoke execute on function public.limitar_por_hora()          from public, anon, authenticated;
revoke execute on function public.marcar_editado()            from public, anon, authenticated;
revoke execute on function public.criar_perfil_novo_usuario() from public, anon, authenticated;
revoke execute on function public.is_moderadora()       from public, anon;
revoke execute on function public.excluir_minha_conta() from public, anon;
revoke execute on function public.estatisticas()        from public, anon;
grant  execute on function public.is_moderadora()       to authenticated;
grant  execute on function public.excluir_minha_conta() to authenticated;
grant  execute on function public.estatisticas()        to authenticated;


-- 6. RLS ligado em TODAS as tabelas e regras de acesso atuais
alter table public.perfis      enable row level security;
alter table public.publicacoes enable row level security;
alter table public.comentarios enable row level security;
alter table public.denuncias   enable row level security;
alter table public.conteudos   enable row level security;
alter table public.opinioes    enable row level security;

-- apaga as regras antigas destas tabelas e cria as atuais
do $$
declare
  p record;
begin
  for p in select policyname, tablename from pg_policies
           where schemaname = 'public'
             and tablename in ('perfis', 'publicacoes', 'comentarios', 'denuncias', 'conteudos', 'opinioes')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy "perfis: logadas veem"
  on public.perfis for select to authenticated using (true);
create policy "perfis: editar o próprio"
  on public.perfis for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "publicacoes: logadas veem"
  on public.publicacoes for select to authenticated using (true);
create policy "publicacoes: criar as próprias"
  on public.publicacoes for insert to authenticated with check (autora = (select auth.uid()));
create policy "publicacoes: editar as próprias"
  on public.publicacoes for update to authenticated
  using (autora = (select auth.uid())) with check (autora = (select auth.uid()));
create policy "publicacoes: apagar as próprias ou moderadora"
  on public.publicacoes for delete to authenticated
  using (autora = (select auth.uid()) or (select public.is_moderadora()));

create policy "comentarios: logadas veem"
  on public.comentarios for select to authenticated using (true);
create policy "comentarios: criar os próprios"
  on public.comentarios for insert to authenticated with check (autora = (select auth.uid()));
create policy "comentarios: editar os próprios"
  on public.comentarios for update to authenticated
  using (autora = (select auth.uid())) with check (autora = (select auth.uid()));
create policy "comentarios: apagar os próprios ou moderadora"
  on public.comentarios for delete to authenticated
  using (autora = (select auth.uid()) or (select public.is_moderadora()));

create policy "denuncias: logadas criam"
  on public.denuncias for insert to authenticated
  with check (denunciante = (select auth.uid())
              and (publicacao_id is not null or comentario_id is not null));
create policy "denuncias: moderadora vê"
  on public.denuncias for select to authenticated using ((select public.is_moderadora()));
create policy "denuncias: moderadora resolve"
  on public.denuncias for update to authenticated
  using ((select public.is_moderadora())) with check ((select public.is_moderadora()));

create policy "conteudos: todos leem"
  on public.conteudos for select to anon, authenticated using (true);
create policy "conteudos: moderadora cria"
  on public.conteudos for insert to authenticated with check ((select public.is_moderadora()));
create policy "conteudos: moderadora edita"
  on public.conteudos for update to authenticated
  using ((select public.is_moderadora())) with check ((select public.is_moderadora()));
create policy "conteudos: moderadora apaga"
  on public.conteudos for delete to authenticated using ((select public.is_moderadora()));

create policy "opinioes: logadas enviam"
  on public.opinioes for insert to authenticated with check (autora = (select auth.uid()));
create policy "opinioes: autora ou moderadora veem"
  on public.opinioes for select to authenticated
  using (autora = (select auth.uid()) or (select public.is_moderadora()));
create policy "opinioes: moderadora marca como lida"
  on public.opinioes for update to authenticated
  using ((select public.is_moderadora())) with check ((select public.is_moderadora()));
create policy "opinioes: moderadora apaga"
  on public.opinioes for delete to authenticated using ((select public.is_moderadora()));


-- 7. Permissões por coluna (iguais às do 1-criar-banco.sql)
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on public.perfis, public.publicacoes, public.comentarios,
                public.denuncias, public.conteudos, public.opinioes to authenticated;
grant select on public.conteudos to anon;
grant delete on public.publicacoes, public.comentarios, public.conteudos, public.opinioes to authenticated;

grant update (apelido, cidade, apresentacao) on public.perfis to authenticated;
grant insert (tema, titulo, texto), update (tema, titulo, texto) on public.publicacoes to authenticated;
grant insert (publicacao_id, texto), update (texto) on public.comentarios to authenticated;
grant insert (publicacao_id, comentario_id, motivo), update (situacao) on public.denuncias to authenticated;
grant insert (tipo, categoria, titulo, texto, fonte_nome, fonte_url),
      update (tipo, categoria, titulo, texto, fonte_nome, fonte_url) on public.conteudos to authenticated;
grant insert (tipo, nota, mensagem), update (lida) on public.opinioes to authenticated;


-- 8. Conferência: todas as tabelas devem mostrar "RLS ativo = true"
select c.relname            as tabela,
       c.relrowsecurity     as "RLS ativo",
       count(p.policyname)  as regras
from pg_class c
join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
where c.relkind = 'r'
group by c.relname, c.relrowsecurity
order by c.relname;
