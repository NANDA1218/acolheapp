// =====================================================================
//  TESTES DE SEGURANÇA DO BANCO (RLS, permissões, sessão, CSRF, flood,
//  injeção de SQL e limites). Roda contra um PostgreSQL + PostgREST local
//  que imita o Supabase (veja testes/LEIA-TESTES.md).
// =====================================================================
import { PostgrestClient } from '@supabase/postgrest-js';
import crypto from 'node:crypto';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!!';
const API = process.env.API || 'http://localhost:3333';
const ANA = '11111111-1111-1111-1111-111111111111';
const BIA = '22222222-2222-2222-2222-222222222222';
const MOD = '33333333-3333-3333-3333-333333333333';
const ROBO = '44444444-4444-4444-4444-444444444444';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(corpo, segredo = SEGREDO, alg = 'HS256') {
  const cab = b64({ alg, typ: 'JWT' }) + '.' + b64(corpo);
  if (alg === 'none') return cab + '.';
  return cab + '.' + crypto.createHmac('sha256', segredo).update(cab).digest('base64url');
}
const agora = () => Math.floor(Date.now() / 1000);
const tokenDe = (sub) => token({ role: 'authenticated', sub, exp: agora() + 3600 });
const cli = (tk) => new PostgrestClient(API, { headers: tk ? { Authorization: 'Bearer ' + tk } : {} });
const ana = cli(tokenDe(ANA)), bia = cli(tokenDe(BIA)), mod = cli(tokenDe(MOD)), robo = cli(tokenDe(ROBO));
const anon = cli(null);

const resultados = [];
let grupo = '';
function secao(nome) { grupo = nome; console.log('\n== ' + nome + ' =='); }
function ok(nome, cond, extra) {
  resultados.push({ grupo, nome, passou: !!cond });
  console.log((cond ? '  OK    ' : '  FALHA ') + nome + (cond ? '' : '  -> ' + JSON.stringify(extra)));
}
const negado = (r) => !!r.error || (Array.isArray(r.data) && r.data.length === 0);
const http = (caminho, opcoes = {}) => fetch(API + caminho, opcoes);

// ------------------------------------------------------------------ RLS
secao('1. Regras de acesso (RLS) e permissões por coluna');

let r = await ana.from('publicacoes').insert({ tema: 'escola', titulo: 'Publicação da Ana', texto: 'Olá' }).select('id').single();
ok('mãe publica normalmente', !r.error, r.error);
const pid = r.data.id;

r = await bia.from('comentarios').insert({ publicacao_id: pid, texto: 'Força!' }).select('id').single();
ok('outra mãe comenta', !r.error, r.error);
const cid = r.data.id;

r = await bia.from('publicacoes').insert({ tema: 'escola', titulo: 'Falsa', texto: 'x', autora: ANA });
ok('NÃO publica em nome de outra mãe (autora forjada)', !!r.error, r);

r = await bia.from('publicacoes').insert({ tema: 'escola', titulo: 'Data falsa', texto: 'x', criado_em: '2020-01-01' });
ok('NÃO inventa a data da publicação (protege o relatório)', !!r.error, r);

r = await bia.from('comentarios').insert({ publicacao_id: pid, texto: 'x', autora: ANA });
ok('NÃO comenta em nome de outra mãe', !!r.error, r);

r = await bia.from('publicacoes').update({ titulo: 'Hackeado' }).eq('id', pid).select();
ok('NÃO edita publicação de outra mãe', negado(r), r);

r = await bia.from('publicacoes').delete().eq('id', pid).select();
ok('NÃO apaga publicação de outra mãe', negado(r), r);

r = await ana.from('comentarios').update({ texto: 'Hackeado' }).eq('id', cid).select();
ok('NÃO edita comentário de outra mãe', negado(r), r);

r = await ana.from('publicacoes').update({ titulo: 'Publicação da Ana (editada)' }).eq('id', pid).select('editado_em').single();
ok('autora edita a própria publicação e fica marcado "editado"', !r.error && r.data.editado_em, r);

r = await ana.from('publicacoes').update({ autora: BIA }).eq('id', pid);
ok('NÃO transfere a publicação para outra mãe', !!r.error, r);

r = await ana.from('publicacoes').update({ criado_em: '2020-01-01' }).eq('id', pid);
ok('NÃO altera a data original', !!r.error, r);

r = await bia.from('comentarios').update({ texto: 'Força, Ana!' }).eq('id', cid).select('editado_em').single();
ok('autora edita o próprio comentário', !r.error && r.data.editado_em, r);

r = await bia.from('perfis').update({ moderadora: true }).eq('id', BIA);
ok('NÃO se promove a moderadora', !!r.error, r);

r = await bia.from('perfis').update({ apelido: 'invadido' }).eq('id', ANA).select();
ok('NÃO edita perfil de outra mãe', negado(r), r);

r = await bia.from('perfis').update({ apelido: 'Bia S.' }).eq('id', BIA).select();
ok('edita o próprio perfil', !r.error && r.data.length === 1, r);

r = await bia.from('perfis').delete().eq('id', ANA);
ok('NÃO apaga perfil de outra mãe', negado(r) || !!r.error, r);

r = await bia.from('denuncias').insert({ publicacao_id: pid, motivo: 'teste', situacao: 'resolvida' });
ok('NÃO cria denúncia já "resolvida"', !!r.error, r);

r = await bia.from('denuncias').insert({ publicacao_id: pid, motivo: 'conteúdo ofensivo' });
ok('mãe denuncia', !r.error, r.error);

r = await bia.from('denuncias').select('*');
ok('mãe comum NÃO vê denúncias', negado(r), r);

r = await bia.from('denuncias').update({ situacao: 'resolvida' }).neq('id', 0).select();
ok('mãe comum NÃO encerra denúncias', negado(r), r);

r = await bia.from('conteudos').insert({ tipo: 'apoio', texto: 'invasão' });
ok('mãe comum NÃO cria conteúdo informativo', !!r.error, r);

r = await bia.from('conteudos').delete().neq('id', 0).select();
ok('mãe comum NÃO apaga conteúdos', negado(r), r);

r = await mod.from('conteudos').insert({ tipo: 'apoio', texto: 'Mensagem nova da moderadora' });
ok('moderadora cria conteúdo', !r.error, r.error);

r = await mod.from('publicacoes').update({ titulo: 'Moderada' }).eq('id', pid).select();
ok('moderadora NÃO reescreve texto das mães (só pode apagar)', negado(r), r);

r = await bia.rpc('estatisticas');
ok('mãe comum NÃO vê estatísticas', !!r.error, r);

r = await mod.rpc('estatisticas');
ok('moderadora vê estatísticas', !r.error && r.data.maes_cadastradas === 4, r);

r = await bia.rpc('limitar_por_hora');
ok('NÃO chama funções internas pela API', !!r.error, r);

r = await bia.rpc('criar_perfil_novo_usuario');
ok('NÃO chama a função de criação de perfil', !!r.error, r);

r = await http('/users', { headers: { Authorization: 'Bearer ' + tokenDe(BIA), 'Accept-Profile': 'auth' } });
ok('NÃO acessa a tabela de logins (auth.users) pela API', r.status >= 400, r.status);

// ------------------------------------------------------------ opiniões
secao('1b. Opiniões (elogios, sugestões, problemas)');

r = await ana.from('opinioes').insert({ tipo: 'elogio', nota: 5, mensagem: 'Amei o espaço!' }).select('id').single();
ok('mãe envia opinião', !r.error, r.error);
const oid = r.data.id;

r = await bia.from('opinioes').insert({ tipo: 'sugestao', nota: 4, mensagem: 'Poderia ter um grupo por cidade.' });
ok('outra mãe envia opinião', !r.error, r.error);

r = await ana.from('opinioes').insert({ tipo: 'outro', nota: 3 });
ok('opinião só com nota (sem texto) é aceita', !r.error, r.error);

r = await bia.from('opinioes').insert({ tipo: 'elogio', nota: 5, autora: ANA });
ok('NÃO envia opinião em nome de outra mãe', !!r.error, r);

r = await bia.from('opinioes').insert({ tipo: 'elogio', nota: 5, lida: true });
ok('NÃO envia opinião já marcada como "lida"', !!r.error, r);

r = await bia.from('opinioes').insert({ tipo: 'elogio', nota: 5, criado_em: '2020-01-01' });
ok('NÃO inventa a data da opinião (protege o relatório)', !!r.error, r);

r = await bia.from('opinioes').insert({ tipo: 'elogio', nota: 6 });
ok('nota fora de 1 a 5 é recusada', !!r.error, r);

r = await bia.from('opinioes').insert({ tipo: 'invalido', nota: 3 });
ok('tipo inexistente é recusado', !!r.error, r);

r = await bia.from('opinioes').insert({ tipo: 'outro', nota: 3, mensagem: 'x'.repeat(2001) });
ok('texto acima de 2.000 caracteres é recusado', !!r.error, r);

r = await bia.from('opinioes').select('id').eq('id', oid);
ok('mãe NÃO lê a opinião de outra mãe', negado(r), r);

r = await ana.from('opinioes').select('id');
ok('mãe vê só as próprias opiniões', !r.error && r.data.length === 2, r);

r = await ana.from('opinioes').update({ lida: true }).eq('id', oid).select();
ok('mãe comum NÃO marca opinião como lida', negado(r), r);

r = await ana.from('opinioes').update({ mensagem: 'trocado' }).eq('id', oid);
ok('NINGUÉM altera o texto de uma opinião enviada', !!r.error, r);

r = await bia.from('opinioes').delete().eq('id', oid).select();
ok('mãe comum NÃO apaga opiniões', negado(r), r);

r = await mod.from('opinioes').select('id');
ok('moderadora vê todas as opiniões', !r.error && r.data.length === 3, r);

r = await mod.from('opinioes').update({ lida: true }).eq('id', oid).select('lida').single();
ok('moderadora marca opinião como lida', !r.error && r.data.lida === true, r);

r = await mod.rpc('estatisticas');
ok('estatísticas mostram total de opiniões e nota média', !r.error && r.data.opinioes === 3 && Number(r.data.nota_media) === 4, r);

r = await anon.from('opinioes').insert({ tipo: 'elogio', nota: 5 });
ok('visitante sem login NÃO envia opinião', !!r.error, r);

r = await anon.from('opinioes').select('*');
ok('visitante sem login NÃO lê opiniões', negado(r), r);

// ------------------------------------------------------------ visitante
secao('2. Visitante sem login');

r = await anon.from('publicacoes').select('*');
ok('NÃO lê conversas', negado(r), r);
r = await anon.from('comentarios').select('*');
ok('NÃO lê comentários', negado(r), r);
r = await anon.from('perfis').select('*');
ok('NÃO lê perfis', negado(r), r);
r = await anon.from('denuncias').select('*');
ok('NÃO lê denúncias', negado(r), r);
r = await anon.from('conteudos').select('id').eq('tipo', 'informacao');
ok('lê as informações públicas', !r.error && r.data.length === 7, r);
r = await anon.from('publicacoes').insert({ tema: 'escola', titulo: 'anônimo', texto: 'x' });
ok('NÃO publica', !!r.error, r);
r = await anon.from('conteudos').delete().neq('id', 0).select();
ok('NÃO apaga conteúdos', negado(r), r);
r = await anon.rpc('excluir_minha_conta');
ok('NÃO chama "excluir conta"', !!r.error, r);
r = await anon.rpc('estatisticas');
ok('NÃO vê estatísticas', !!r.error, r);

// --------------------------------------------------------------- sessão
secao('3. Sessão (tokens de login)');

const tentar = async (tk) => (await http('/publicacoes?select=id', { headers: { Authorization: 'Bearer ' + tk } })).status;

ok('token válido funciona', (await tentar(tokenDe(ANA))) === 200);
ok('token com assinatura falsa é recusado',
  (await tentar(token({ role: 'authenticated', sub: ANA, exp: agora() + 3600 }, 'segredo-errado-segredo-errado-123456'))) === 401);
ok('token vencido é recusado',
  (await tentar(token({ role: 'authenticated', sub: ANA, exp: agora() - 60 }))) === 401);
ok('token "sem assinatura" (alg none) é recusado',
  (await tentar(token({ role: 'authenticated', sub: ANA }, '', 'none'))) === 401);
ok('token forjado de administrador (service_role) é recusado',
  (await tentar(token({ role: 'service_role', exp: agora() + 3600 }, 'chute-de-segredo-qualquer-1234567890'))) === 401);
const adulterado = tokenDe(BIA).split('.');
adulterado[1] = b64({ role: 'authenticated', sub: ANA, exp: agora() + 3600 });
ok('token adulterado (trocar a usuária) é recusado', (await tentar(adulterado.join('.'))) === 401);
ok('token de lixo é recusado', (await tentar('abc.def.ghi')) === 401);

// ----------------------------------------------------------------- CSRF
secao('4. CSRF (ataque vindo de outro site)');

// Um site malicioso pode fazer o navegador enviar um formulário para a API,
// mas não consegue anexar o token (ele fica no navegador, não em cookie).
r = await http('/publicacoes', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://site-malicioso.com' },
  body: 'tema=escola&titulo=CSRF&texto=ataque',
});
ok('formulário de outro site sem token é recusado', r.status === 401 || r.status === 403, r.status);

r = await http('/rpc/excluir_minha_conta', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://site-malicioso.com' },
  body: '{}',
});
ok('"excluir conta" disparado por outro site é recusado', r.status === 401 || r.status === 403, r.status);

const ainda = await mod.from('perfis').select('id');
ok('nenhuma conta foi apagada pelos ataques', ainda.data.length === 4, ainda.data);

// ------------------------------------------------------ injeção de SQL
secao('5. Injeção de SQL e dados inválidos');

r = await ana.from('publicacoes').select('id').eq('titulo', "x'; drop table public.publicacoes; --");
ok('texto com comando SQL é tratado como texto comum', !r.error && r.data.length === 0, r);
r = await ana.from('publicacoes').select('id').eq('id', pid);
ok('tabela continua intacta', r.data.length === 1);
r = await ana.from('publicacoes').select('id').or("titulo.eq.x),id.gt.(0");
ok('filtro malformado é recusado sem vazar dados', !!r.error || r.data.every((p) => p.id), r);
r = await ana.from('publicacoes').insert({ tema: 'escola', titulo: 'ok', texto: 'x'.repeat(5001) });
ok('texto acima de 5.000 caracteres é recusado', !!r.error, r);
r = await ana.from('publicacoes').insert({ tema: 'invalido', titulo: 'tema', texto: 'x' });
ok('tema inexistente é recusado', !!r.error, r);
r = await ana.from('publicacoes').insert({ tema: 'escola', titulo: 'ab', texto: 'x' });
ok('título curto demais é recusado', !!r.error, r);
r = await ana.from('comentarios').insert({ publicacao_id: pid, texto: '' });
ok('comentário vazio é recusado', !!r.error, r);
r = await bia.from('perfis').update({ apelido: 'x'.repeat(41) }).eq('id', BIA);
ok('apelido longo demais é recusado', !!r.error, r);
r = await ana.from('comentarios').insert({ publicacao_id: pid, texto: '     ' });
ok('comentário só com espaços é recusado', !!r.error, r);
r = await ana.from('publicacoes').insert({ tema: 'escola', titulo: '   ', texto: 'x' });
ok('título só com espaços é recusado', !!r.error, r);
r = await ana.from('denuncias').insert({ motivo: 'denúncia sem alvo' });
ok('denúncia sem apontar conteúdo é recusada', !!r.error, r);
r = await mod.from('conteudos').insert({ tipo: 'informacao', titulo: 't', texto: 'x', fonte_nome: 'f', fonte_url: 'javascript:alert(1)' });
ok('link "javascript:" na fonte é recusado pelo banco (mesmo vindo da moderadora)', !!r.error, r);
r = await mod.from('conteudos').insert({ tipo: 'informacao', titulo: 't', texto: 'x', fonte_nome: 'f', fonte_url: 'https://exemplo.gov.br/"onmouseover="x' });
ok('link com aspas (tentativa de quebrar o HTML) é recusado', !!r.error, r);

// ----------------------------------------------------- flood / DDoS
secao('6. Flood, spam e carga');

let aceitas = 0;
for (let i = 0; i < 13; i++) {
  const x = await robo.from('publicacoes').insert({ tema: 'desabafo', titulo: 'spam ' + i, texto: 'spam' });
  if (!x.error) aceitas++;
}
ok('robô consegue no máximo 10 publicações por hora (13 tentativas)', aceitas === 10, aceitas);

aceitas = 0;
const comentariosRobo = await Promise.all(Array.from({ length: 70 }, (_, i) =>
  robo.from('comentarios').insert({ publicacao_id: pid, texto: 'spam ' + i })));
aceitas = comentariosRobo.filter((x) => !x.error).length;
ok('robô consegue no máximo 60 comentários por hora (70 tentativas simultâneas)', aceitas === 60, aceitas);

aceitas = 0;
for (let i = 0; i < 23; i++) {
  const x = await robo.from('denuncias').insert({ publicacao_id: pid, motivo: 'denúncia em massa ' + i });
  if (!x.error) aceitas++;
}
ok('robô consegue no máximo 20 denúncias por hora (23 tentativas)', aceitas === 20, aceitas);

aceitas = 0;
for (let i = 0; i < 8; i++) {
  const x = await robo.from('opinioes').insert({ tipo: 'outro', nota: 1, mensagem: 'spam ' + i });
  if (!x.error) aceitas++;
}
ok('robô consegue no máximo 5 opiniões por hora (8 tentativas)', aceitas === 5, aceitas);

r = await ana.from('publicacoes').insert({ tema: 'escola', titulo: 'Mãe normal', texto: 'ok' });
ok('o spam do robô não bloqueia as outras mães', !r.error, r.error);

const inicio = Date.now();
const rajada = await Promise.all(Array.from({ length: 500 }, () =>
  http('/publicacoes?select=id&limit=20', { headers: { Authorization: 'Bearer ' + tokenDe(ANA) } })
    .then((x) => x.status).catch(() => 0)));
const tempo = Date.now() - inicio;
ok(`500 leituras simultâneas respondidas sem erro (${tempo} ms)`, rajada.every((s) => s === 200), rajada.filter((s) => s !== 200).length);

// ------------------------------------------------------- exclusão / LGPD
secao('7. Exclusão de conta (LGPD)');

r = await bia.rpc('excluir_minha_conta');
ok('mãe exclui a própria conta', !r.error, r.error);
r = await mod.from('perfis').select('id').eq('id', BIA);
ok('perfil apagado', r.data.length === 0);
r = await mod.from('comentarios').select('id').eq('id', cid);
ok('comentários dela apagados', r.data.length === 0);
r = await mod.from('denuncias').select('id, denunciante').eq('motivo', 'conteúdo ofensivo');
ok('denúncia que ela fez continua registrada, sem identificar quem denunciou', r.data.length === 1 && r.data[0].denunciante === null, r.data);
r = await mod.from('opinioes').select('id, autora').eq('mensagem', 'Poderia ter um grupo por cidade.');
ok('opinião que ela deu continua no relatório, sem identificar quem enviou', r.data.length === 1 && r.data[0].autora === null, r.data);
r = await mod.from('perfis').select('id');
ok('outras contas não foram afetadas', r.data.length === 3);

// ---------------------------------------------------------------- fim
const falhas = resultados.filter((x) => !x.passou);
console.log(`\nRESULTADO: ${resultados.length - falhas.length} de ${resultados.length} testes passaram.`);
if (falhas.length) console.log('Falharam: ' + falhas.map((f) => f.nome).join('; '));
process.exit(falhas.length ? 1 : 0);
