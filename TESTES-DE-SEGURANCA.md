# Relatório de testes de segurança e funcionamento

**Projeto:** AcolheApp, rede de apoio para mães atípicas
**Data dos testes:** 30/11/2026
**Resultado:** 92 de 92 testes automáticos do banco aprovados e 21 verificações no navegador aprovadas. Todos os problemas encontrados durante os testes foram corrigidos antes deste relatório.

Este documento pode ser anexado ao relatório do projeto de extensão como evidência dos cuidados com a segurança e com a LGPD.

---

## 1. Como os testes foram feitos

| Item | Ambiente |
| --- | --- |
| Banco de dados | PostgreSQL 16 com o mesmo SQL do projeto (`banco/1-criar-banco.sql` e `2-conteudos-iniciais.sql`) |
| API | PostgREST 12, o mesmo programa que o Supabase usa para ligar o site ao banco |
| Login | Tokens JWT assinados, como os que o Supabase entrega quando a mãe entra no site |
| Site | As páginas reais da pasta `site/`, abertas no navegador (Chromium) e ligadas ao banco de teste |
| Usuárias de teste | Ana e Bia (mães), Moderadora e Robô (conta usada para simular spam) |

**Limite dos testes:** o sistema de login do Supabase (cadastro, e-mail de confirmação, troca de senha e limites de tentativas de senha) só existe no Supabase real e não pôde ser testado aqui. Ele deve ser conferido pelo checklist do Passo 8 do `LEIA-ME.md`, depois de conectar o site.

Para repetir os testes, veja `testes/LEIA-TESTES.md`.

---

## 2. Testes automáticos do banco (92 de 92 aprovados)

### 2.1 Regras de acesso (RLS) e permissões por coluna: 29 testes

| Tentativa | Resultado |
| --- | --- |
| Publicar, comentar e editar o que é seu | Permitido |
| Publicar ou comentar em nome de outra mãe | Bloqueado |
| Inventar a data de uma publicação, o que distorceria o relatório | Bloqueado |
| Editar ou apagar a publicação de outra mãe | Bloqueado |
| Editar o comentário de outra mãe | Bloqueado |
| Transferir a própria publicação para outra mãe ou mudar a data original | Bloqueado |
| Promover-se a moderadora | Bloqueado |
| Editar ou apagar o perfil de outra mãe | Bloqueado |
| Criar uma denúncia já marcada como "resolvida" | Bloqueado |
| Mãe comum ver ou encerrar denúncias | Bloqueado |
| Mãe comum criar ou apagar conteúdos informativos | Bloqueado |
| Moderadora reescrever o texto de uma mãe (ela só pode apagar) | Bloqueado |
| Mãe comum ver as estatísticas | Bloqueado |
| Chamar funções internas do banco pela internet | Bloqueado |
| Acessar a tabela de logins (e-mails e senhas) pela internet | Bloqueado |

### 2.1b Opiniões das mães: 19 testes

| Tentativa | Resultado |
| --- | --- |
| Mãe envia opinião com nota, assunto e texto (ou só a nota) | Aceito |
| Enviar opinião em nome de outra mãe | Bloqueado |
| Enviar opinião já marcada como "lida" ou com data inventada | Bloqueado |
| Nota fora de 1 a 5, assunto inexistente, texto com mais de 2.000 caracteres | Recusados pelo banco |
| Mãe ler a opinião de outra mãe | Bloqueado (cada uma vê só as suas) |
| Mãe comum marcar como lida ou apagar opinião | Bloqueado |
| Alterar o texto de uma opinião já enviada | Bloqueado para todas, inclusive a moderadora |
| Moderadora vê todas, marca como lida; estatísticas mostram total e nota média | Funciona |
| Visitante sem login enviar ou ler opiniões | Bloqueado |

### 2.2 Visitante sem login: 9 testes

O visitante **não** lê conversas, comentários, perfis nem denúncias. Também **não** publica, não apaga, não exclui contas e não vê estatísticas. Ele **lê apenas** as informações públicas e as mensagens de apoio.

### 2.3 Sessão (tokens de login): 7 testes

| Token enviado | Resultado |
| --- | --- |
| Token válido | Aceito |
| Assinatura falsa | Recusado (401) |
| Token vencido | Recusado (401) |
| Token "sem assinatura" (`alg: none`) | Recusado (401) |
| Token forjado de administrador (`service_role`) | Recusado (401) |
| Token adulterado para trocar de usuária | Recusado (401) |
| Texto sem sentido no lugar do token | Recusado (401) |

### 2.4 CSRF (ataque vindo de outro site): 3 testes

O login fica guardado no navegador e vai em um cabeçalho (`Authorization`), não em cookie. Por isso, um site malicioso que tente enviar um formulário escondido para o banco chega **sem** a identidade da mãe.

| Ataque | Resultado |
| --- | --- |
| Formulário de outro site tentando publicar | Recusado (401) |
| Outro site tentando "excluir a conta" | Recusado (401) |
| Contas apagadas pelos ataques | Nenhuma |

### 2.5 Injeção de SQL e dados inválidos: 13 testes

| Tentativa | Resultado |
| --- | --- |
| Texto com `'; drop table ...` | Tratado como texto comum; a tabela continuou intacta |
| Filtro malformado | Recusado, sem vazar dados |
| Texto com mais de 5.000 caracteres, tema inexistente, título curto, comentário vazio, apelido longo | Todos recusados pelo banco |
| Comentário ou título só com espaços | Recusados pelo banco |
| Denúncia que não aponta nenhum conteúdo | Recusada pelo banco |
| Link `javascript:` ou com aspas na fonte de uma informação (mesmo vindo da moderadora) | Recusado pelo banco |

### 2.6 Flood, spam e carga: 6 testes

| Tentativa | Resultado |
| --- | --- |
| Robô tentando 13 publicações seguidas | Só 10 aceitas (limite de 10 por hora) |
| Robô enviando 70 comentários **ao mesmo tempo** | Exatamente 60 aceitos (limite de 60 por hora, sem brecha com envios simultâneos) |
| Robô tentando 23 denúncias | Só 20 aceitas (limite de 20 por hora) |
| Robô tentando 8 opiniões | Só 5 aceitas (limite de 5 por hora) |
| Outra mãe publicando durante o spam | Funcionou normalmente: o limite vale por conta |
| 500 leituras simultâneas | Todas respondidas sem erro, em cerca de 5,5 segundos num computador comum |

### 2.7 Exclusão de conta (LGPD, art. 18): 6 testes

A mãe exclui a própria conta e somem o login, o perfil, as publicações e os comentários dela. As denúncias que ela fez continuam registradas para o relatório, mas **sem identificar quem denunciou**. O mesmo vale para as opiniões que ela enviou. As outras contas não são afetadas.

---

## 3. Verificações no navegador (21 de 21 aprovadas)

### 3.1 XSS (código malicioso escrito por usuárias)

Foram gravados no banco seis ataques diferentes, como apelido, título, texto, comentário, motivo de denúncia e conteúdo informativo:

```
<img src=x onerror="...">        <script>...</script>
"><svg onload="...">             '; ... ; '
<a href="javascript:...">        <iframe src="..."></iframe>
link de fonte "javascript:..."
```

| Página | Ataques executados | Elementos perigosos criados |
| --- | --- | --- |
| Conversas | 0 | 0 (aparecem como texto) |
| Publicação e comentários | 0 | 0 |
| Título da aba do navegador | 0 | aparece como texto |
| Moderação (denúncia e conteúdos) | 0 | 0 |
| Informações (link `javascript:` na fonte) | 0 | link descartado |
| Meu perfil | 0 | apelido aparece como texto dentro do campo |

**Segunda barreira (CSP):** mesmo se um ataque escapasse, a Política de Segurança de Conteúdo bloqueou no navegador:
- evento embutido (`onerror=`): bloqueado;
- `<script>` inserido na página: bloqueado;
- script vindo de outro site: bloqueado.

### 3.2 Funcionamento

| Verificação | Resultado |
| --- | --- |
| Página fechada sem login | Manda para "Entrar" |
| Comentar | Funcionou |
| Editar o próprio comentário | Funcionou e mostra "editado em ..." |
| Editar a própria publicação (tema, título e texto) | Funcionou e mostra "editado em ..." |
| Botões "Editar" e "Apagar" no conteúdo de outra mãe | Não aparecem |
| Comentário novo de outra mãe | Apareceu sozinho em 10 segundos, sem recarregar a página |
| Publicação nova de outra mãe | Botão "Há publicações novas" apareceu em 18 segundos; ao clicar, a lista atualizou |
| Moderadora apaga conteúdo denunciado | Conteúdo removido, denúncia encerrada, números atualizados |
| Mãe comum abre a Moderação | "Esta página é só para a moderadora" e o link não aparece no menu |
| Excluir conta pela tela | Conta e dados apagados do banco |
| Redirecionamento malicioso (`entrar.html?volta=https://site-malicioso.com`) | Ignorado: foi para as conversas do próprio site. Também recusa `//site`, `javascript:` e outras variações |
| Erros no console nas 12 páginas | Nenhum |

---

## 4. Problemas encontrados nos testes e corrigidos

| Problema | Risco | Correção |
| --- | --- | --- |
| Uma mãe podia enviar a data da publicação | Distorcer os números do relatório | Permissão por coluna: só tema, título e texto podem ser enviados |
| Uma denúncia podia nascer como "resolvida" | Esconder denúncias da moderadora | Só a moderadora muda a situação da denúncia |
| Ligações ambíguas entre tabelas | Página de conversas daria erro no Supabase | Ligações indicadas explicitamente nas consultas |
| Biblioteca do Supabase carregada de outro site, sem versão fixa | Se esse site fosse invadido, o código malicioso rodaria no site | Biblioteca oficial (versão 2.120.0) copiada para dentro do projeto |
| Scripts escritos dentro das páginas | Impedia uma CSP rígida | Todos os scripts foram para arquivos `.js` |
| Sem limite de envios | Spam e robôs | Limite por hora por conta, aplicado no banco |
| Erro no console ao mandar para o login | Apenas aparência | Corrigido |

---

## 5. Proteções do projeto

| Ameaça | Proteção |
| --- | --- |
| Acesso indevido aos dados | RLS em todas as tabelas, permissões por coluna, área de conversas só para quem fez login |
| XSS | Todo texto das usuárias é tratado como texto (`esc()`), CSP sem scripts embutidos, links só `http`/`https` (conferido no site e no banco), links externos com `rel="noopener noreferrer"`. A CSP só permite conexões com o endereço exato do projeto no Supabase (testado: outro projeto `*.supabase.co` e sites de fora são bloqueados) |
| CSRF | Login por token no cabeçalho, não por cookie |
| Roubo ou falsificação de sessão | Tokens assinados que vencem em 1 hora e se renovam sozinhos; "Sair" encerra a sessão no servidor; sair em uma aba fecha as páginas restritas nas outras |
| Cookies | O site não cria cookies. O login fica no armazenamento do navegador (localStorage) e só é enviado ao banco no cabeçalho `Authorization`, por isso não há CSRF. A proteção desse armazenamento contra roubo é a CSP, que impede scripts de fora |
| Vazamento de detalhes internos | Erros técnicos do banco não aparecem na tela, só uma mensagem simples |
| Clickjacking (site dentro de outro) | `frame-ancestors 'none'` e `X-Frame-Options: DENY` no arquivo `vercel.json` |
| Injeção de SQL | O site não monta SQL; a API usa consultas parametrizadas |
| Spam e robôs | Limites por hora no banco; limites de login do Supabase |
| DDoS | Site estático em CDN (Vercel), que absorve muito tráfego; API do Supabase com limites próprios; índices no banco deixam os limites por hora e as listas rápidos mesmo com muitos dados; atualizações automáticas param quando a aba fica escondida. Um ataque grande de verdade só pode ser contido pelos provedores, não pelo código do site |
| Senha fraca | Mínimo de 8 caracteres; senha guardada criptografada pelo Supabase |
| Dados de crianças (LGPD) | Nenhum dado da criança é pedido; aviso para não expor crianças nas conversas |

---

## 6. O que fica por conta da configuração do Supabase

Estes itens não são código e precisam ser ajustados no painel (ver `LEIA-ME.md`):

- [ ] Mínimo de 8 caracteres para a senha (Authentication → Policies / Passwords).
- [ ] Site URL e Redirect URLs corretos (evita links de e-mail apontando para outro site).
- [ ] Limites de tentativas de login (Authentication → Rate Limits): manter os padrões.
- [ ] Nunca usar a chave `service_role`/`secret` no site.
- [ ] Data API ligada, expondo apenas o schema `public`.
- [ ] Rotação de tokens de sessão ligada (padrão).
- [ ] Opcional: CAPTCHA no cadastro (Authentication → Attack Protection), se aparecerem cadastros de robôs.
