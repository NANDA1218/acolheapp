// =====================================================================
//  SERVIDOR DE TESTE DO SITE
//  Serve a pasta site/ em http://localhost:5600 ligada ao banco de teste
//  (PostgREST em localhost:3333), sem precisar do Supabase.
//  - /rest/v1/*  é repassado ao banco de teste (mesma origem, respeita a CSP)
//  - js/config.js é trocado por uma versão de teste com login simulado:
//    no console do navegador, use  entrarComo('ana' | 'bia' | 'mod')  e  sair()
//  - ao iniciar, grava publicações com ataques de XSS para testar o site
// =====================================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const PASTA_SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const API = 'http://localhost:3333';
const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!!';
const USUARIAS = {
  ana: { id: '11111111-1111-1111-1111-111111111111', email: 'ana@t.com' },
  bia: { id: '22222222-2222-2222-2222-222222222222', email: 'bia@t.com' },
  mod: { id: '33333333-3333-3333-3333-333333333333', email: 'mod@t.com' },
};

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(sub) {
  const cab = b64({ alg: 'HS256', typ: 'JWT' }) + '.' +
    b64({ role: 'authenticated', sub, exp: Math.floor(Date.now() / 1000) + 12 * 3600 });
  return cab + '.' + crypto.createHmac('sha256', SEGREDO).update(cab).digest('base64url');
}
for (const u of Object.values(USUARIAS)) u.token = token(u.id);

// ---------------------------------------------- dados com ataques de XSS
const ATAQUES = [
  '<img src=x onerror="window.__xss=1">',
  '<script>window.__xss=1</script>',
  '"><svg onload="window.__xss=1">',
  "'; window.__xss=1; '",
  '<a href="javascript:window.__xss=1">clique</a>',
  '<iframe src="https://example.com"></iframe>',
];
async function api(caminho, quem, corpo, metodo = 'POST') {
  const r = await fetch(API + caminho, {
    method: metodo,
    headers: { Authorization: 'Bearer ' + USUARIAS[quem].token, 'Content-Type': 'application/json', Prefer: caminho === '/denuncias' ? 'return=minimal' : 'return=representation' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(caminho + ' ' + r.status + ' ' + t);
  return t ? JSON.parse(t) : null;
}
async function semear() {
  await api('/perfis?id=eq.' + USUARIAS.bia.id, 'bia', { apelido: '<img src=x onerror="window.__xss=1">', apresentacao: ATAQUES[1] }, 'PATCH');
  const [p] = await api('/publicacoes', 'bia', { tema: 'desabafo', titulo: ATAQUES[0], texto: ATAQUES.join('\n') });
  await api('/comentarios', 'bia', { publicacao_id: p.id, texto: ATAQUES.join('\n') });
  await api('/denuncias', 'bia', { publicacao_id: p.id, motivo: ATAQUES[2] });
  await api('/conteudos', 'mod', { tipo: 'informacao', categoria: ATAQUES[3], titulo: ATAQUES[0], texto: ATAQUES[1], fonte_nome: ATAQUES[2], fonte_url: 'https://exemplo.gov.br/lei' });
  await api('/opinioes', 'bia', { tipo: 'sugestao', nota: 4, mensagem: ATAQUES.join('\n') });
  // link "javascript:" na fonte agora é barrado pelo próprio banco (teste-banco.mjs)
  console.log('Dados com ataques de XSS gravados (publicação ' + p.id + ').');
}

// ---------------------------------------------------- config.js de teste
const configTeste = `
const SUPABASE_URL = location.origin;
const SUPABASE_CHAVE_PUBLICA = 'chave-de-teste';
const NOME_DO_SITE = 'AcolheApp';
(() => {
  const USUARIAS = ${JSON.stringify(USUARIAS)};
  const atual = () => USUARIAS[localStorage.getItem('teste_usuaria')] || null;
  window.entrarComo = (q) => { localStorage.setItem('teste_usuaria', q); location.reload(); };
  window.sair = () => { localStorage.removeItem('teste_usuaria'); location.reload(); };
  const criar = window.supabase.createClient;
  window.supabase.createClient = (url, chave) => {
    const fetchTeste = (entrada, opcoes = {}) => {
      const h = new Headers(opcoes.headers || {});
      const u = atual();
      if (u) h.set('Authorization', 'Bearer ' + u.token); else h.delete('Authorization');
      return fetch(entrada, { ...opcoes, headers: h });
    };
    const cliente = criar(url, chave, { global: { fetch: fetchTeste }, auth: { persistSession: false, autoRefreshToken: false } });
    const sessao = () => { const u = atual(); return u ? { user: { id: u.id, email: u.email }, access_token: u.token } : null; };
    Object.defineProperty(cliente, 'auth', { value: {
      getSession: async () => ({ data: { session: sessao() }, error: null }),
      signOut: async () => { localStorage.removeItem('teste_usuaria'); return { error: null }; },
      signInWithPassword: async () => ({ error: { message: 'Login real não existe no ambiente de teste. Use entrarComo().' } }),
      signUp: async () => ({ error: { message: 'Cadastro real não existe no ambiente de teste.' } }),
      resetPasswordForEmail: async () => ({ error: null }),
      updateUser: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    } });
    return cliente;
  };
})();
`;

// ------------------------------------------------------------- servidor
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/rest/v1/')) {
    const corpo = await new Promise((ok) => { const p = []; req.on('data', (c) => p.push(c)); req.on('end', () => ok(Buffer.concat(p))); });
    const cab = { ...req.headers }; delete cab.host; delete cab['content-length'];
    const r = await fetch(API + url.pathname.slice(8) + url.search, { method: req.method, headers: cab, body: corpo.length ? corpo : undefined });
    const h = {}; r.headers.forEach((v, k) => { if (!['content-encoding', 'transfer-encoding', 'connection'].includes(k)) h[k] = v; });
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  if (url.pathname === '/js/config.js') { res.writeHead(200, { 'Content-Type': TIPOS['.js'] }); res.end(configTeste); return; }
  const arquivo = path.normalize(path.join(PASTA_SITE, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (!arquivo.startsWith(PASTA_SITE) || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) { res.writeHead(404); res.end('não encontrado'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(arquivo).pipe(res);
});

if (!process.argv.includes('--sem-ataques')) await semear();
servidor.listen(5600, () => console.log('Site de teste em http://localhost:5600'));

// usado pelos testes no navegador para simular outra mãe escrevendo
export { api };
