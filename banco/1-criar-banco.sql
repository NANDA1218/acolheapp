-- =====================================================================
--  ACOLHEAPP — CRIAÇÃO DO BANCO DE DADOS
--  No Supabase: SQL Editor > New query > cole TODO este arquivo > Run.
--  Rode apenas uma vez, num projeto novo.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. TABELAS
-- ---------------------------------------------------------------------

-- E-mail e senha ficam no login do Supabase (auth.users). Aqui só o mínimo
-- (LGPD). Nenhum dado da criança é guardado.
create table public.perfis (
  id               uuid primary key references auth.users (id) on delete cascade,
  apelido          text not null check (char_length(apelido) between 2 and 40),
  cidade           text check (char_length(cidade) <= 60),
  apresentacao     text check (char_length(apresentacao) <= 300),
  moderadora       boolean not null default false,
  aceite_termos_em timestamptz not null,
  criado_em        timestamptz not null default now()
);

create table public.publicacoes (
  id         bigint generated always as identity primary key,
  autora     uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  tema       text not null check (tema in (
               'rotina', 'escola', 'terapias', 'direitos',
               'saude-da-mae', 'conquistas', 'desabafo')),
  titulo     text not null,
  texto      text not null,
  criado_em  timestamptz not null default now(),
  editado_em timestamptz,
  constraint publicacoes_titulo_valido check (char_length(btrim(titulo)) between 3 and 120),
  constraint publicacoes_texto_valido  check (char_length(texto) <= 5000 and btrim(texto) <> '')
);

create table public.comentarios (
  id            bigint generated always as identity primary key,
  publicacao_id bigint not null references public.publicacoes (id) on delete cascade,
  autora        uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  texto         text not null,
  criado_em     timestamptz not null default now(),
  editado_em    timestamptz,
  constraint comentarios_texto_valido check (char_length(texto) <= 2000 and btrim(texto) <> '')
);

-- Se o conteúdo denunciado for apagado, a denúncia fica (para o relatório).
create table public.denuncias (
  id            bigint generated always as identity primary key,
  publicacao_id bigint references public.publicacoes (id) on delete set null,
  comentario_id bigint references public.comentarios (id) on delete set null,
  denunciante   uuid default auth.uid() references public.perfis (id) on delete set null,
  motivo        text not null,
  situacao      text not null default 'aberta' check (situacao in ('aberta', 'resolvida')),
  criado_em     timestamptz not null default now(),
  constraint denuncias_motivo_valido check (char_length(btrim(motivo)) between 3 and 500)
);

-- Informações e mensagens de apoio (escritas pela moderadora).
create table public.conteudos (
  id         bigint generated always as identity primary key,
  tipo       text not null check (tipo in ('informacao', 'apoio')),
  categoria  text,
  titulo     text,
  texto      text not null,
  fonte_nome text,
  fonte_url  text,
  criado_em  timestamptz not null default now(),
  constraint conteudos_tamanhos check (
    char_length(categoria) <= 60 and char_length(titulo) <= 150 and char_length(fonte_nome) <= 150
    and char_length(texto) <= 5000 and btrim(texto) <> ''),
  constraint conteudos_link_seguro check (fonte_url ~* '^https?://[^\s<>"]+$' and char_length(fonte_url) <= 500)
);

-- Opiniões sobre a plataforma. Se a mãe apagar a conta, a opinião fica sem o nome.
create table public.opinioes (
  id        bigint generated always as identity primary key,
  autora    uuid default auth.uid() references public.perfis (id) on delete set null,
  tipo      text not null check (tipo in ('elogio', 'sugestao', 'problema', 'outro')),
  nota      smallint not null check (nota between 1 and 5),
  mensagem  text check (char_length(mensagem) <= 2000),
  lida      boolean not null default false,
  criado_em timestamptz not null default now()
);

-- Índices: deixam rápidas as listas, os filtros, os limites por hora e a
-- exclusão de conta (que apaga em cascata).
create index publicacoes_recentes     on public.publicacoes (criado_em desc);
create index publicacoes_tema_recente on public.publicacoes (tema, criado_em desc);
create index publicacoes_autora       on public.publicacoes (autora, criado_em);
create index comentarios_publicacao   on public.comentarios (publicacao_id, criado_em);
create index comentarios_autora       on public.comentarios (autora, criado_em);
create index denuncias_situacao       on public.denuncias (situacao);
create index denuncias_denunciante    on public.denuncias (denunciante, criado_em);
create index denuncias_publicacao     on public.denuncias (publicacao_id);
create index denuncias_comentario     on public.denuncias (comentario_id);
create index opinioes_autora          on public.opinioes (autora, criado_em);


-- ---------------------------------------------------------------------
-- 2. FUNÇÕES
-- ---------------------------------------------------------------------

create or replace function public.is_moderadora()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select moderadora from public.perfis where id = auth.uid()), false);
$$;

-- Cria o perfil quando uma mãe se cadastra (dados vêm do formulário).
-- Corta textos longos para que um cadastro feito fora do site não quebre.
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

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- Direito de exclusão (LGPD, art. 18): apaga o login e, em cascata,
-- perfil, publicações e comentários.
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

create trigger publicacoes_marcar_editado
  before update on public.publicacoes
  for each row execute function public.marcar_editado();
create trigger comentarios_marcar_editado
  before update on public.comentarios
  for each row execute function public.marcar_editado();

-- Anti-flood: limite por hora para cada conta, aplicado no banco (vale
-- mesmo para quem tentar usar a API sem passar pelo site).
--   argumento 1 = coluna da autora, argumento 2 = limite por hora
create or replace function public.limitar_por_hora()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  total integer;
begin
  -- fila por usuária: envios simultâneos não furam o limite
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

create trigger publicacoes_limite
  before insert on public.publicacoes
  for each row execute function public.limitar_por_hora('autora', '10');
create trigger comentarios_limite
  before insert on public.comentarios
  for each row execute function public.limitar_por_hora('autora', '60');
create trigger denuncias_limite
  before insert on public.denuncias
  for each row execute function public.limitar_por_hora('denunciante', '20');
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


-- ---------------------------------------------------------------------
-- 3. SEGURANÇA (RLS): quem pode ver e mudar o quê
--    "(select auth.uid())" é calculado uma vez por consulta, não por linha.
-- ---------------------------------------------------------------------

alter table public.perfis      enable row level security;
alter table public.publicacoes enable row level security;
alter table public.comentarios enable row level security;
alter table public.denuncias   enable row level security;
alter table public.conteudos   enable row level security;
alter table public.opinioes    enable row level security;

-- PERFIS: logadas veem; cada uma edita só o próprio.
create policy "perfis: logadas veem"
  on public.perfis for select to authenticated using (true);
create policy "perfis: editar o próprio"
  on public.perfis for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- PUBLICAÇÕES: logadas veem; a autora cria, edita e apaga; a moderadora apaga.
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

-- COMENTÁRIOS: mesmas regras das publicações.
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

-- DENÚNCIAS: logadas denunciam (sempre apontando um conteúdo);
-- só a moderadora vê e encerra.
create policy "denuncias: logadas criam"
  on public.denuncias for insert to authenticated
  with check (denunciante = (select auth.uid())
              and (publicacao_id is not null or comentario_id is not null));
create policy "denuncias: moderadora vê"
  on public.denuncias for select to authenticated using ((select public.is_moderadora()));
create policy "denuncias: moderadora resolve"
  on public.denuncias for update to authenticated
  using ((select public.is_moderadora())) with check ((select public.is_moderadora()));

-- CONTEÚDOS: todos leem (até sem login); só a moderadora escreve.
create policy "conteudos: todos leem"
  on public.conteudos for select to anon, authenticated using (true);
create policy "conteudos: moderadora cria"
  on public.conteudos for insert to authenticated with check ((select public.is_moderadora()));
create policy "conteudos: moderadora edita"
  on public.conteudos for update to authenticated
  using ((select public.is_moderadora())) with check ((select public.is_moderadora()));
create policy "conteudos: moderadora apaga"
  on public.conteudos for delete to authenticated using ((select public.is_moderadora()));

-- OPINIÕES: logadas enviam e veem as suas; a moderadora vê todas,
-- marca como lida e apaga.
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


-- ---------------------------------------------------------------------
-- 4. PERMISSÕES POR COLUNA
--    Além do RLS, cada uma só escreve nas colunas necessárias: ninguém
--    inventa datas, troca a autora, vira moderadora ou cria denúncia
--    já "resolvida". Projetos novos do Supabase não dão permissão
--    nenhuma sozinhos, então tudo fica escrito aqui.
-- ---------------------------------------------------------------------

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

-- Conferência: todas as tabelas devem mostrar "RLS ativo = true".
-- Pronto! Agora rode o arquivo 2-conteudos-iniciais.sql.
select c.relname            as tabela,
       c.relrowsecurity     as "RLS ativo",
       count(p.policyname)  as regras
from pg_class c
join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
where c.relkind = 'r'
group by c.relname, c.relrowsecurity
order by c.relname;
