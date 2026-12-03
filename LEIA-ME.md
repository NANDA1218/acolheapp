# AcolheApp — rede de apoio para mães atípicas: como colocar o site no ar

Este pacote tem o site pronto (HTML, CSS e JavaScript) e o banco de dados pronto para o **Supabase**. Você só precisa:

1. criar o banco no Supabase (copiar e colar 2 arquivos);
2. colar 2 informações em `site/js/config.js`;
3. publicar a pasta `site` na internet.

Tempo estimado: **30 a 45 minutos**. Custo: **R$ 0**.

---

## O que tem em cada pasta

```
banco/
  1-criar-banco.sql          → cria as tabelas, as regras de segurança e as funções
  2-conteudos-iniciais.sql   → informações sobre direitos e mensagens de apoio
  3-consultas-relatorio.sql  → números para o relatório (usar no fim do projeto)
  4-atualizar-banco.sql      → só para banco criado com uma versão anterior (veja Problemas comuns)
site/
  index.html                 → página inicial
  cadastro.html, entrar.html, nova-senha.html → criar conta, entrar, trocar senha
  comunidade.html            → conversas (lista de publicações)
  publicacao.html            → uma publicação com os comentários
  perfil.html                → editar perfil e excluir conta
  informacoes.html           → informações sobre direitos, escola, saúde
  apoio.html                 → mensagens de apoio
  opiniao.html               → "Sua opinião": nota, elogios, sugestões e problemas
  moderacao.html             → só para a moderadora: números, denúncias, opiniões e conteúdos
  termos.html, privacidade.html → Termos de Uso e Política de Privacidade
  css/estilo.css             → cores e visual
  js/config.js               → ÚNICO arquivo que precisa ser editado
  js/vendor/                 → biblioteca oficial do Supabase (não mexer)
vercel.json                  → configuração da Vercel: publica só a pasta site e liga as proteções
testes/                      → testes de segurança (opcional, não vai para a internet)
TESTES-DE-SEGURANCA.md       → relatório dos testes (pode ir para o relatório do projeto)
```

---

## Passo 1 — Criar a conta e o projeto no Supabase

1. Acesse **https://supabase.com** e clique em **Start your project**. Entre com uma conta do GitHub ou com e-mail.
2. Clique em **New project**.
3. Preencha:
   - **Name:** `acolheapp` (ou outro nome)
   - **Database Password:** crie uma senha forte e **guarde-a** (não vai para o site).
   - **Region:** escolha **South America (São Paulo)**.
4. Clique em **Create new project** e espere uns 2 minutos até terminar.

## Passo 2 — Criar o banco de dados

1. No menu da esquerda, clique em **SQL Editor**.
2. Clique em **New query** (ou no **+**).
3. Abra o arquivo `banco/1-criar-banco.sql` no Bloco de Notas, copie **tudo** (Ctrl+A, Ctrl+C) e cole no editor.
4. Clique em **Run** (ou Ctrl+Enter). No fim aparece uma tabela com as 6 tabelas do banco: a coluna **RLS ativo** deve mostrar **true** em todas.
5. Clique em **New query** de novo, cole **tudo** de `banco/2-conteudos-iniciais.sql` e clique em **Run**.
6. Confira em **Table Editor** (menu da esquerda): devem aparecer as tabelas `perfis`, `publicacoes`, `comentarios`, `denuncias`, `conteudos` e `opinioes`, cada uma com o selo de segurança RLS ativo.

> Se o Supabase mostrar um aviso perguntando se quer rodar uma consulta "destrutiva" ou com RLS, clique em **Run this query** / confirmar. Rode cada arquivo **uma vez só**. Se precisar recomeçar do zero, veja "Problemas comuns" no fim.

## Passo 3 — Configurar o login por e-mail

1. Menu da esquerda: **Authentication** → **Sign In / Providers** (em algumas versões, **Providers**) → **Email**.
   - Deixe **Enable Email provider** ligado.
   - **Confirm email:** deixe **DESLIGADO**. Assim a mãe cria a conta e já entra direto no site, sem esperar e-mail de confirmação. (O envio gratuito do Supabase tem limite de poucos e-mails por hora, e com a confirmação ligada o cadastro trava quando várias mães entram ao mesmo tempo.)
     Com isso desligado, o site não precisa de nenhuma mudança: ele já entra direto quando o Supabase libera a sessão.
     **Cuidados por causa disso:** como o e-mail não é conferido, uma mãe que digitar o e-mail errado não conseguirá recuperar a senha depois. O site já pede o e-mail com atenção; avise nos encontros para conferirem. Para evitar cadastros falsos de robôs, ative o CAPTCHA (item 5 abaixo).
2. **Authentication** → **URL Configuration**:
   - **Site URL:** o endereço do site depois de publicado (Passo 5), por exemplo `https://acolheapp.vercel.app`.
   - **Redirect URLs:** adicione `https://SEU-ENDERECO/**`. Para testar no computador, adicione também o endereço que o Live Server mostra, por exemplo `http://127.0.0.1:5501/**` e `http://localhost:5500/**`.
   Sem isso, os links de troca de senha que chegam por e-mail não voltam para o site. O valor que vem de fábrica (`http://localhost:3000`) não atrapalha o login nem o cadastro; ele só importa para os links enviados por e-mail.
3. Senha mínima: em **Authentication** → **Sign In / Providers** → **Email** (em algumas versões, **Policies** ou **Passwords**), coloque **Minimum password length = 8**. O site já pede 8 caracteres; esta configuração garante a regra também no servidor.
4. (Opcional) **Authentication** → **Emails** (ou **Email Templates**): traduza para o português os textos dos e-mails de confirmação e de troca de senha.
5. **Limites de tentativas (rate limit):** em **Authentication** → **Rate Limits**, confira estes valores. Eles são aplicados pelo Supabase, por endereço de internet (IP), e valem mesmo para quem não usa o site:

   | Limite | Valor recomendado | Observação |
   | --- | --- | --- |
   | Sign ups and sign ins (cadastros e logins) | 30 a cada 5 minutos por IP (padrão) | **No encontro de lançamento**, as mães usam a mesma internet (mesmo IP). Suba para **100** no dia e volte ao padrão depois, senão as últimas mães ficam bloqueadas |
   | E-mails enviados (recuperar senha) | 4 por hora (padrão do e-mail gratuito) | Com **Confirm email** desligado, só o "Esqueci minha senha" usa e-mail. Para mais, ligue um SMTP próprio (Resend ou Brevo, gratuitos) |
   | Renovação de sessão (token refresh) | padrão | Não mexer |

   O site ainda tem um limite extra no navegador: 5 senhas erradas em 5 minutos, 5 cadastros em 10 minutos e 3 pedidos de nova senha em 10 minutos. Ele serve só para dar um tempo a quem erra várias vezes; quem barra robôs de verdade é o limite do Supabase acima e os limites por hora das publicações, comentários e denúncias, que já estão no banco.
6. (Opcional) Se aparecerem cadastros de robôs, ative o CAPTCHA em **Authentication** → **Attack Protection**.
7. **Data API** (em **Project Settings** → **Data API**, ou **Integrations** → **Data API**): deixe **LIGADA**. É por ela que o site conversa com o banco; desligada, nada funciona. Confira só duas coisas:
   - **Exposed schemas:** apenas `public` (o padrão). Não acrescente outros.
   - Se aparecer a opção de **expor tabelas novas automaticamente** ("automatically expose new tables"), pode deixar **desligada**: os arquivos SQL do projeto já liberam exatamente o que o site precisa, coluna por coluna.
   A Data API ligada não é um risco por si só: quem decide o que cada pessoa vê ou altera são as regras de segurança (RLS) e as permissões gravadas pelo `1-criar-banco.sql`.
8. **Sessão:** em **Authentication** → **Sessions** (ou **Settings**), deixe **Detect and revoke potentially compromised refresh tokens** (rotação de tokens) **ligado** (vem ligado). Se existir a opção **Secure password change** / **Require reauthentication**, ligue: assim, para trocar a senha pelo perfil, o Supabase pede confirmação.

## Passo 4 — Ligar o site ao banco

1. No Supabase, clique em **Connect** (no topo) ou vá em **Project Settings** → **API** / **API Keys**.
2. Copie:
   - **Project URL** — algo como `https://abcdefgh.supabase.co`
   - A chave pública: **anon public** (começa com `eyJ...`) **ou** **publishable** (começa com `sb_publishable_...`). Qualquer uma das duas funciona.
3. Abra `site/js/config.js` e cole nos lugares indicados:

```js
const SUPABASE_URL = 'https://abcdefgh.supabase.co';
const SUPABASE_CHAVE_PUBLICA = 'eyJhbGciOi...';
```

4. Salve o arquivo.

> **Nunca** use a chave **service_role** ou **secret** no site. Ela dá acesso total ao banco e ignora todas as regras de segurança.

## Passo 5 — Publicar o site (grátis)

**Use a Vercel** (grátis). O arquivo `vercel.json`, na raiz do projeto, cuida de duas coisas sozinho:

- publica **só a pasta `site`**. As pastas `banco` e `testes` não vão para a internet;
- liga as proteções extras: o site não pode ser aberto dentro de outro site e só conversa com o **seu** projeto do Supabase.

1. Envie o projeto para o GitHub (`git push`).
2. Acesse **https://vercel.com** → **Sign Up** e entre com a conta do GitHub.
3. Clique em **Add New…** → **Project**, ache o repositório do AcolheApp e clique em **Import**.
4. Na tela de configuração, **não mude nada** (Framework Preset: *Other*; Root Directory: `./`) e clique em **Deploy**.
5. Em segundos aparece o endereço, por exemplo `https://acolheapp.vercel.app`. Para trocar o nome: **Settings** → **Domains**.
6. Volte ao **Passo 3.2** e coloque esse endereço em **Site URL** e **Redirect URLs**.

Depois disso, todo `git push` publica a nova versão automaticamente.

> **Se trocar de projeto no Supabase:** troque o endereço `https://....supabase.co` no `site/js/config.js` **e também** dentro do `vercel.json`. Se ficar só em um dos dois, o site não consegue falar com o banco.

**Por que não o GitHub Pages?** Ele não permite configurar as proteções extras, e publicaria o repositório inteiro (com `banco` e `testes`) a menos que se monte uma automação. Funcionaria, porque cada página já tem a sua própria CSP, mas a Vercel é mais simples e mais protegida.

**Testar no computador antes de publicar:** no VS Code, instale a extensão **Live Server**, clique com o botão direito em `site/index.html` → **Open with Live Server** (abre em `http://localhost:5500`). Abrir o arquivo com dois cliques também mostra as páginas, mas o login por link de e-mail só funciona por um endereço `http://` ou `https://`.

## Passo 6 — Virar moderadora

1. No site publicado, crie a **sua** conta pela página **Criar conta**.
2. No Supabase, abra o **SQL Editor**, cole o comando abaixo trocando o e-mail pelo seu, e clique em **Run**:

```sql
update public.perfis set moderadora = true
where id = (select id from auth.users where email = 'seu-email@exemplo.com');
```

3. Saia e entre de novo no site. Vai aparecer **Moderação** no menu.

Na página de Moderação você vê os números do projeto, analisa denúncias e cria novas informações e mensagens de apoio.

## Passo 7 — Ajustar os textos antes de abrir para as mães

- [ ] Em `site/termos.html` e `site/privacidade.html`, trocar tudo que está entre **[COLCHETES]**: seu nome, curso, faculdade, professor, e-mail de contato, datas e o que acontece com os dados no fim do projeto.
- [ ] Revisar as informações da página **Informações** (vieram de `2-conteudos-iniciais.sql`). Leis e regras de benefícios mudam; confira cada link de fonte.
- [ ] (Opcional) Trocar o nome do site em `site/js/config.js` (`NOME_DO_SITE`) e as cores em `site/css/estilo.css` (bloco `:root` no início).

## Passo 8 — Testar tudo (checklist)

Faça com duas contas (a sua e uma de teste):

- [ ] Criar conta sem marcar "Li e aceito" → o site impede.
- [ ] Criar conta normalmente → **entra direto** nas conversas, sem e-mail de confirmação.
- [ ] Escrever uma publicação, filtrar por tema, abrir e comentar.
- [ ] **Editar** a publicação e o comentário: aparece "editado em ...".
- [ ] Com a outra conta: comentar, **denunciar** a publicação. Confirmar que **não** aparecem os botões "Editar" e "Apagar" no conteúdo da outra pessoa.
- [ ] Deixar a publicação aberta numa conta e comentar pela outra (outro navegador ou celular): o comentário aparece sozinho em até 15 segundos. Na lista de conversas, uma publicação nova faz aparecer o botão "Há publicações novas" em até 30 segundos.
- [ ] Como moderadora: ver a denúncia em **Moderação**, apagar o conteúdo ou encerrar a denúncia.
- [ ] Em **Meu perfil**: alterar o apelido; depois **excluir a conta de teste** e conferir que ela sumiu.
- [ ] **Esqueci minha senha**: chega o e-mail e a troca funciona.
- [ ] Clicar em **Deixar minha opinião** (faixa no fim das páginas), dar uma nota e enviar. Como moderadora, ver a opinião em **Moderação** e marcar como lida.
- [ ] Abrir o site no celular e conferir o menu.
- [ ] Sair e tentar abrir `comunidade.html` → o site manda para a tela de entrar.

---

## Como o banco protege os dados (para explicar no relatório)

| Tabela | O que guarda | Quem vê | Quem altera |
| --- | --- | --- | --- |
| `perfis` | apelido, cidade (opcional), "sobre mim", data do aceite dos termos | só mães logadas | cada uma o seu (apelido, cidade, sobre mim). Ninguém consegue virar moderadora pelo site |
| `publicacoes` | tema, título, texto, autora, data, data de edição | só mães logadas | a autora edita e apaga; a moderadora só apaga. Máximo de 10 por hora por conta |
| `comentarios` | texto, autora, data, data de edição | só mães logadas | a autora edita e apaga; a moderadora só apaga. Máximo de 60 por hora por conta |
| `denuncias` | o que foi denunciado, motivo, situação | só a moderadora | qualquer mãe cria; só a moderadora encerra |
| `conteudos` | informações e mensagens de apoio | qualquer pessoa | só a moderadora |
| `opinioes` | nota de 1 a 5, assunto (elogio, sugestão, problema, outro) e texto opcional | a própria mãe (as dela) e a moderadora (todas) | qualquer mãe logada envia, sem poder alterar depois; só a moderadora marca como lida e apaga. Máximo de 5 por hora por conta |

- E-mail e senha ficam no sistema de login do Supabase (`auth.users`), com a senha criptografada. O site nunca vê a senha.
- **Nenhum dado da criança** é pedido ou guardado (LGPD, arts. 11 e 14).
- As regras são aplicadas **dentro do banco** (RLS, Row Level Security). Mesmo quem tentar burlar o site não consegue ler ou mudar o que não pode.
- O cadastro só é criado se a mãe marcar o aceite dos termos, e a data do aceite fica registrada (prova do consentimento).
- A mãe pode **excluir a própria conta**, e isso apaga perfil, publicações e comentários (LGPD, art. 18).
- Denúncias continuam registradas mesmo depois que o conteúdo é apagado, para entrar no relatório.
- Se a mãe excluir a conta, as opiniões e denúncias que ela enviou ficam guardadas **sem o nome dela** (só contam nos números).
- Cada mãe só consegue enviar os campos necessários. Ninguém inventa datas, muda a autora de um texto ou marca uma denúncia como resolvida.
- Limites por hora contra spam e robôs, aplicados no próprio banco.
- Os testes de segurança (RLS, sessão, CSRF, XSS, injeção de SQL e flood) e seus resultados estão em `TESTES-DE-SEGURANCA.md`.

## Números para o relatório

- Na página **Moderação**: mães cadastradas, ativas nos últimos 7 dias, publicações, comentários, denúncias, opiniões recebidas e **nota média**.
- **Opiniões das mães** são a melhor prova de que o projeto está ajudando: as consultas 7, 8 e 9 de `banco/3-consultas-relatorio.sql` mostram a nota média, o percentual de mães satisfeitas (nota 4 ou 5) e os textos para citar no relatório (sem identificar ninguém).
- No arquivo `banco/3-consultas-relatorio.sql`: mães ativas **por semana**, cadastros por semana, publicações por tema e quantas publicações receberam resposta de outra mãe. Rode cada consulta no SQL Editor e use **Export → CSV** para levar ao Excel ou Google Planilhas e fazer gráficos.

## Limites do plano gratuito do Supabase

- Banco de até 500 MB: suficiente para milhares de publicações.
- O projeto é **pausado depois de 7 dias sem nenhum acesso**. Durante o projeto isso não acontece, porque as mães estão usando. Se pausar, entre no painel do Supabase e clique em **Restore**.
- Poucos e-mails por hora no envio gratuito (veja o Passo 3).
- Os limites podem mudar; confira em https://supabase.com/pricing.

## Problemas comuns

| O que aparece | O que fazer |
| --- | --- |
| "Você não tem permissão para fazer isso", "Olá, mãe!" sem o seu apelido, ou "A área de opiniões ainda não está disponível" | O banco foi criado com uma versão anterior do `1-criar-banco.sql`. Rode `banco/4-atualizar-banco.sql` no SQL Editor e recarregue o site com Ctrl+F5. Ele não apaga nada e pode ser rodado mais de uma vez |
| Depois de criar a conta aparece "Enviamos um link para o seu e-mail" em vez de entrar direto | A opção **Confirm email** ainda está ligada no Supabase. Desligue (Passo 3) |
| "E-mail ou senha incorretos" logo após criar a conta | Mesma causa: a conta ainda precisa de confirmação. Desligue **Confirm email** (Passo 3) |
| O link do e-mail abre uma página de erro ou o endereço errado | Ajuste **Site URL** e **Redirect URLs** (Passo 3.2) |
| "Muitas tentativas seguidas" | Limite de e-mails do plano gratuito. Com **Confirm email** desligado só o "Esqueci minha senha" envia e-mail; aguarde alguns minutos |
| "Database error saving new user" ao criar conta | O arquivo `1-criar-banco.sql` não foi rodado inteiro. Rode de novo num projeto limpo |
| Página **Moderação** diz "só para a moderadora" | Rode o comando do Passo 6 com o e-mail certo, saia e entre de novo |
| "relation already exists" ao rodar o SQL | O arquivo já tinha sido rodado. Para recomeçar do zero: **Project Settings → General → Delete project**, crie outro e repita o Passo 2 |
