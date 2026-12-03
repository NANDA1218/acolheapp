# Manual de testes de XSS — AcolheApp

Este manual ensina a testar você mesma se o site está protegido contra **XSS**
(Cross-Site Scripting). Use **somente neste projeto**, que é seu. Testar XSS em
site de outra pessoa sem autorização é crime (art. 154-A do Código Penal).

---

## 1. O que é XSS, em palavras simples

XSS é quando alguém digita **código** em vez de texto comum (por exemplo, num
comentário) e esse código **roda no navegador de quem lê**. Com isso, um atacante
poderia roubar a sessão de outra mãe, agir no lugar dela ou enganar quem está lendo.

Um site protegido mostra `<script>oi</script>` como **texto na tela**. Um site
vulnerável **executa** esse script.

### As duas proteções deste site

1. **Escape:** todo texto escrito pelas mães passa pela função `esc()` antes de
   aparecer. Ela troca `<`, `>`, `"`, `'` e `&` pelos equivalentes seguros, então
   o navegador mostra como texto e nunca como código.
2. **CSP (Política de Segurança de Conteúdo):** mesmo que algo escapasse, o
   cabeçalho `Content-Security-Policy` (dentro de cada HTML e no arquivo
   `vercel.json`) proíbe o navegador de executar scripts embutidos ou vindos de
   fora. É a segunda barreira.

O teste abaixo verifica as duas.

---

## 2. Preparar o ambiente de teste

Precisa de **Docker Desktop** (aberto) e **Node.js**. Os comandos são para o
**Git Bash**, dentro da pasta `testes/`.

```bash
npm install
bash preparar-banco.sh
node servidor-teste.mjs
```

Deixe essa janela aberta. Abra o navegador em **http://localhost:5600**.

Para simular o login, abra o **Console** do navegador (tecla **F12**, aba
**Console**) e digite:

```js
entrarComo('bia')   // entra como a mãe "Bia"
```

Use `entrarComo('mod')` para a moderadora e `sair()` para sair.

> O `servidor-teste.mjs` já grava sozinho, ao iniciar, uma publicação com vários
> ataques de XSS. Você vai criar mais, à mão, para testar cada campo.

---

## 3. O marcador `window.__xss`

Todos os ataques deste manual tentam executar `window.__xss = 1`. A ideia é:

- se o ataque **falhar** (site seguro), `window.__xss` continua sem valor;
- se o ataque **funcionar** (site vulnerável), `window.__xss` vira `1`.

Depois de cada teste, digite no Console:

```js
window.__xss
```

- Resposta **`undefined`** → o site se defendeu. ✅
- Resposta **`1`** → o ataque passou. ❌ (não deve acontecer neste site)

Para zerar o marcador entre um teste e outro: `window.__xss = undefined`

---

## 4. Payloads para colar nos campos

"Payload" é o texto do ataque. Cole cada um destes nos campos do site (título,
texto, comentário, apelido etc.) e depois confira `window.__xss`.

### 4.1 Os clássicos

```html
<script>window.__xss=1</script>
```
Um script direto. O mais básico.

```html
<img src=x onerror="window.__xss=1">
```
Uma imagem que não existe (`src=x`); ao falhar, dispara o `onerror`.

```html
<svg onload="window.__xss=1">
```
Um elemento SVG que roda código ao carregar.

```html
<body onload="window.__xss=1">
```
Tenta usar um evento de carregamento da página.

### 4.2 Escapando de dentro de uma aspa

Serve para quando o texto é colocado dentro de um atributo HTML. O `">` tenta
"fechar" o atributo e a tag antes de injetar o ataque.

```html
"><script>window.__xss=1</script>
```

```html
"><img src=x onerror="window.__xss=1">
```

```html
'><svg onload='window.__xss=1'>
```

### 4.3 Link malicioso

```html
<a href="javascript:window.__xss=1">clique aqui</a>
```
Um link que roda código ao ser clicado. Depois de aparecer, **clique nele** e
confira `window.__xss`.

### 4.4 Site dentro do site (iframe)

```html
<iframe src="https://example.com"></iframe>
```
Não é XSS clássico, mas testa se dá para embutir outra página. Confira se aparece
só como texto, e não uma página de verdade.

### 4.5 Disfarces (bypass)

Tentam enganar filtros simples. Num site bem protegido, todos falham.

```html
<ScRiPt>window.__xss=1</ScRiPt>
```
Maiúsculas e minúsculas misturadas.

```html
<img src=x onerror=window.__xss=1>
```
Sem aspas no atributo.

```html
<img/src/onerror=window.__xss=1>
```
Barras no lugar de espaços.

```html
<svg><script>window.__xss=1</script></svg>
```
Script dentro de SVG.

```html
<div onmouseover="window.__xss=1">passe o mouse aqui</div>
```
Dispara ao passar o mouse. Depois de aparecer, passe o mouse por cima e confira.

---

## 5. Onde testar (todos os campos que aceitam texto)

Teste cada payload nestes lugares. Em cada um, cole, salve e confira `window.__xss`
e a tela (o ataque deve virar texto).

| # | Página | Campo | Como |
| --- | --- | --- | --- |
| 1 | Criar conta / Meu perfil | Apelido | `entrarComo('bia')`, vá em **Meu perfil**, troque o apelido |
| 2 | Meu perfil | Cidade e "Sobre mim" | mesmos passos |
| 3 | Conversas | Título da publicação | **Escrever uma publicação** |
| 4 | Conversas | Texto da publicação | idem |
| 5 | Publicação | Comentário | abra uma publicação e comente |
| 6 | Publicação | Denúncia (motivo) | clique em **Denunciar** e escreva o motivo |
| 7 | Moderação | Informação (título, texto, categoria, fonte) | `entrarComo('mod')`, crie um conteúdo |
| 8 | Moderação | Mensagem de apoio | idem |

Depois de criar os ataques, **visite cada página que mostra esse conteúdo** e
confira `window.__xss` em todas:

- a lista de **Conversas** (mostra título, autora e resumo);
- a página da **Publicação** (texto e comentários);
- **Informações** e **Mensagens de apoio**;
- **Moderação** (denúncias e conteúdos);
- **Meu perfil** (apelido no campo).

O título do navegador (a aba) também usa o título da publicação: confira que ele
aparece como texto.

---

## 6. Testar a segunda barreira (CSP)

Mesmo que um dia alguém esqueça o `esc()` em algum lugar, a CSP deve segurar.
Para ver a CSP agindo, cole isto no **Console** (ela simula um script que
conseguiu entrar na página):

```js
window.__csp = 0;

// 1) evento embutido numa imagem
document.body.insertAdjacentHTML('beforeend', '<img src=x onerror="window.__csp=1">');

// 2) uma tag <script> criada na hora
const s = document.createElement('script');
s.textContent = 'window.__csp = 2';
document.body.appendChild(s);

// 3) um script vindo de outro site
const s2 = document.createElement('script');
s2.src = 'https://cdn.jsdelivr.net/npm/lodash/lodash.min.js';
document.body.appendChild(s2);

setTimeout(() => console.log('CSP segurou tudo?', window.__csp === 0 && typeof window._ === 'undefined'), 2000);
```

Resultado esperado: **`CSP segurou tudo? true`**, e na aba **Console** aparecem
mensagens em vermelho dizendo que a CSP bloqueou (`violates the following
Content Security Policy directive`). Esses vermelhos, **aqui, são sinal de que a
proteção funcionou**.

---

## 7. Tabela para anotar (pode ir para o relatório)

| Campo testado | Payload | `window.__xss` | Virou texto na tela? | Passou? |
| --- | --- | --- | --- | --- |
| Apelido | `<img src=x onerror=...>` | undefined | sim | ✅ |
| Título | `<script>...</script>` | undefined | sim | ✅ |
| Texto | `"><svg onload=...>` | undefined | sim | ✅ |
| Comentário | `<a href="javascript:...">` | undefined | sim | ✅ |
| Denúncia | `<iframe ...>` | undefined | sim | ✅ |
| Conteúdo (moderação) | disfarces da seção 4.5 | undefined | sim | ✅ |
| CSP (console) | seção 6 | `__csp` = 0 | — | ✅ |

**Aprovado** = em todos os campos, `window.__xss` ficou `undefined` e o ataque
apareceu como texto.

---

## 8. Se algum teste falhar (`window.__xss` virar `1`)

Não deve acontecer neste site, mas se acontecer:

1. Anote **em qual página e campo** falhou.
2. Veja se o conteúdo é colocado na tela com `.innerHTML` **sem passar por `esc()`**.
   O certo é sempre `esc(valor)` dentro de `innerHTML`, ou usar `.textContent`.
3. Procure no código (pasta `site/js/`) o trecho que mostra aquele campo.

Me mande a página e o campo que falhou e eu corrijo.

---

## 9. Desligar o ambiente de teste

```bash
docker rm -f pg-teste rest-teste
```
E feche a janela do `node servidor-teste.mjs` (Ctrl+C).

---

## 10. Resumo dos comandos

```bash
# preparar (uma vez)
npm install

# a cada sessão de teste
bash preparar-banco.sh
node servidor-teste.mjs
# abrir http://localhost:5600, F12 > Console, entrarComo('bia')

# desligar
docker rm -f pg-teste rest-teste
```

No Console, durante os testes:

```js
entrarComo('bia')      // ou 'mod'
window.__xss            // undefined = seguro ; 1 = falhou
window.__xss = undefined // zera entre um teste e outro
sair()
```
