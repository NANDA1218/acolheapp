-- =====================================================================
--  CONTEÚDOS INICIAIS (área de informações e mensagens de apoio)
--  Como usar: no SQL Editor do Supabase, cole este arquivo e clique em "Run".
--
--  IMPORTANTE: revise os textos antes de abrir o site para as mães.
--  Leis e regras de benefícios mudam; confira cada fonte no link.
--  Depois, novos conteúdos podem ser criados pela página de Moderação.
-- =====================================================================

insert into public.conteudos (tipo, categoria, titulo, texto, fonte_nome, fonte_url) values
('informacao', 'Direitos', 'Autismo é deficiência para todos os efeitos legais',
 'A Lei 12.764/2012 (Lei Berenice Piana) criou a Política Nacional de Proteção dos Direitos da Pessoa com Transtorno do Espectro Autista. Ela garante que a pessoa autista seja considerada pessoa com deficiência para todos os efeitos legais, com acesso aos mesmos direitos. A lei também prevê acompanhante especializado na sala de aula comum, quando a necessidade for comprovada.',
 'Lei 12.764/2012 — Planalto', 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12764.htm'),

('informacao', 'Direitos', 'Carteira de Identificação da Pessoa com TEA (Ciptea)',
 'A Lei 13.977/2020 (Lei Romeo Mion) criou a Ciptea, uma carteira que facilita o acesso a atendimento prioritário em serviços públicos e privados. Ela é emitida gratuitamente por órgãos estaduais ou municipais. Procure a secretaria de saúde, assistência social ou direitos da pessoa com deficiência da sua cidade para saber como pedir.',
 'Lei 13.977/2020 — Planalto', 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2020/lei/l13977.htm'),

('informacao', 'Escola e inclusão', 'Escola não pode recusar matrícula nem cobrar a mais',
 'A Lei Brasileira de Inclusão (Lei 13.146/2015) garante educação inclusiva em todos os níveis. Escolas particulares não podem cobrar valores adicionais nas mensalidades por causa da deficiência do aluno. Recusar matrícula por causa da deficiência é crime. Se isso acontecer, registre por escrito e procure a Secretaria de Educação, o Conselho Tutelar, a Defensoria Pública ou o Ministério Público.',
 'Lei 13.146/2015 — Planalto', 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm'),

('informacao', 'Benefícios', 'Benefício de Prestação Continuada (BPC)',
 'O BPC paga um salário mínimo por mês à pessoa com deficiência cuja família tem baixa renda, conforme os critérios do INSS. Não é preciso ter contribuído com o INSS. Para pedir, a família precisa estar inscrita no CadÚnico (feito no CRAS da sua cidade). O pedido é feito pelo aplicativo ou site Meu INSS, ou pelo telefone 135.',
 'INSS — gov.br', 'https://www.gov.br/inss/pt-br'),

('informacao', 'Saúde e terapias', 'Planos de saúde e terapias',
 'As regras da ANS determinam que os planos de saúde cubram os métodos e técnicas indicados pelo médico para o tratamento de pessoas com transtornos globais do desenvolvimento, incluindo o autismo, sem limite de número de sessões com psicólogos, fonoaudiólogos, terapeutas ocupacionais e fisioterapeutas. Em caso de negativa, peça a recusa por escrito e registre reclamação na ANS (telefone 0800 701 9656).',
 'Agência Nacional de Saúde Suplementar — gov.br', 'https://www.gov.br/ans/pt-br'),

('informacao', 'Saúde e terapias', 'Onde buscar atendimento pelo SUS',
 'A porta de entrada é a Unidade Básica de Saúde (UBS) do seu bairro. De lá, a criança pode ser encaminhada para serviços especializados, como o CAPSi (Centro de Atenção Psicossocial Infantojuvenil) e os Centros Especializados em Reabilitação (CER). Leve relatórios e exames que você já tiver.',
 'Ministério da Saúde — gov.br', 'https://www.gov.br/saude/pt-br'),

('informacao', 'Saúde da mãe', 'Cuidar de quem cuida',
 'Cansaço, tristeza e sensação de solidão são comuns em mães atípicas. Pedir ajuda não é fraqueza. A UBS pode encaminhar para atendimento psicológico pelo SUS. Em momentos de crise, o CVV (Centro de Valorização da Vida) atende de graça e a qualquer hora pelo telefone 188.',
 'CVV', 'https://cvv.org.br'),

-- Mensagens de apoio
('apoio', null, null, 'Você não está sozinha. Aqui tem outras mães que entendem o seu caminho.', null, null),
('apoio', null, null, 'Cada pequena conquista do seu filho também é uma conquista sua.', null, null),
('apoio', null, null, 'Descansar também é cuidar. Você merece uma pausa.', null, null),
('apoio', null, null, 'Não existe mãe perfeita. Existe mãe presente, e você está aqui.', null, null),
('apoio', null, null, 'Dias difíceis passam. A sua força fica.', null, null),
('apoio', null, null, 'Pedir ajuda é um ato de coragem, não de fraqueza.', null, null),
('apoio', null, null, 'Você conhece o seu filho melhor do que ninguém. Confie no que você sente.', null, null),
('apoio', null, null, 'Compartilhar o que você vive pode ajudar outra mãe hoje.', null, null),
('apoio', null, null, 'Tudo bem não dar conta de tudo. Um passo de cada vez.', null, null),
('apoio', null, null, 'O amor que você dá todos os dias faz diferença, mesmo quando ninguém vê.', null, null);
