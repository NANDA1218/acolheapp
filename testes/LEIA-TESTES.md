# Como repetir os testes

Opcional. Serve para conferir a segurança de novo depois de mudar o SQL ou o site.
Precisa de **Docker Desktop** (aberto) e **Node.js** instalados. Os comandos são para o **Git Bash**, dentro desta pasta `testes/`.

## 1. Instalar (só na primeira vez)

```bash
npm install
```

## 2. Testes do banco (RLS, sessão, CSRF, injeção de SQL, flood, LGPD)

```bash
bash preparar-banco.sh
node teste-banco.mjs
```

O primeiro comando sobe um PostgreSQL e um PostgREST (o mesmo motor do Supabase) com o banco do projeto e quatro usuárias de teste. O segundo roda 66 testes e mostra `RESULTADO: 66 de 66 testes passaram.`

Rode `bash preparar-banco.sh` de novo antes de cada execução, para começar com o banco limpo.

## 3. Testar o site no navegador (XSS, edição, atualização automática)

```bash
bash preparar-banco.sh
node servidor-teste.mjs
```

Abra `http://localhost:5600`. O servidor grava publicações com ataques de XSS e simula o login. No console do navegador (F12), use:

```js
entrarComo('ana')   // mãe comum
entrarComo('bia')   // outra mãe (autora dos ataques de XSS)
entrarComo('mod')   // moderadora
sair()
```

Em todas as páginas, os ataques precisam aparecer **como texto**, e `window.__xss` precisa continuar `undefined`.

## 4. Desligar

```bash
docker rm -f pg-teste rest-teste
```

## Arquivos

| Arquivo | Para que serve |
| --- | --- |
| `banco-falso-supabase.sql` | Imita o mínimo do Supabase: papéis `anon`/`authenticated`, tabela de logins e `auth.uid()` |
| `usuarias-de-teste.sql` | Cria Ana, Bia, Moderadora e Robô |
| `preparar-banco.sh` | Sobe o banco de teste com o SQL do projeto |
| `teste-banco.mjs` | Os 66 testes automáticos |
| `servidor-teste.mjs` | Serve o site ligado ao banco de teste, com login simulado |

Nada desta pasta vai para a internet: publique apenas a pasta `site/`.
