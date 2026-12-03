-- =====================================================================
--  CONSULTAS PARA O RELATÓRIO DO PROJETO
--  Rode no SQL Editor do Supabase (uma consulta por vez: selecione o
--  trecho e clique em "Run"). Os resultados podem ser exportados em CSV.
-- =====================================================================

-- 1. Totais gerais
select
  (select count(*) from public.perfis)      as maes_cadastradas,
  (select count(*) from public.publicacoes) as publicacoes,
  (select count(*) from public.comentarios) as comentarios;

-- 2. Mães ativas por semana (publicaram ou comentaram na semana)
select date_trunc('week', criado_em)::date as semana,
       count(distinct autora)               as maes_ativas
from (
  select autora, criado_em from public.publicacoes
  union all
  select autora, criado_em from public.comentarios
) atividade
group by 1
order by 1;

-- 3. Novos cadastros por semana
select date_trunc('week', criado_em)::date as semana, count(*) as novos_cadastros
from public.perfis
group by 1
order by 1;

-- 4. Publicações por tema (mostra o que mais preocupa as mães)
select tema, count(*) as publicacoes
from public.publicacoes
group by tema
order by publicacoes desc;

-- 5. Publicações que receberam resposta de outra mãe
--    (indica que a rede de apoio está funcionando)
select
  count(*)                                         as publicacoes,
  count(*) filter (where respondidas.id is not null) as com_resposta
from public.publicacoes p
left join lateral (
  select c.id from public.comentarios c
  where c.publicacao_id = p.id and c.autora <> p.autora
  limit 1
) respondidas on true;

-- 6. Denúncias recebidas e resolvidas
select situacao, count(*) from public.denuncias group by situacao;

-- 7. Opiniões: quantas, nota média e quantas deram nota 4 ou 5
--    (bom indicador de que o projeto está ajudando)
select
  count(*)                              as opinioes,
  round(avg(nota), 1)                   as nota_media,
  count(*) filter (where nota >= 4)     as satisfeitas,
  round(100.0 * count(*) filter (where nota >= 4) / nullif(count(*), 0)) as percentual_satisfeitas
from public.opinioes;

-- 8. Opiniões por tipo (elogio, sugestão, problema, outro)
select tipo, count(*) as opinioes, round(avg(nota), 1) as nota_media
from public.opinioes
group by tipo
order by opinioes desc;

-- 9. Texto das opiniões, para citar no relatório (sem identificar a mãe)
select criado_em::date as data, tipo, nota, mensagem
from public.opinioes
where mensagem is not null
order by criado_em desc;

-- 10. Tornar uma mãe moderadora (troque o e-mail e rode)
-- update public.perfis set moderadora = true
-- where id = (select id from auth.users where email = 'email-da-aluna@exemplo.com');
