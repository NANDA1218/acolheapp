// Funções usadas por todas as páginas.

const TEMAS = {
  'rotina':       'Rotina e cuidados',
  'escola':       'Escola e inclusão',
  'terapias':     'Terapias',
  'direitos':     'Direitos e benefícios',
  'saude-da-mae': 'Saúde da mãe',
  'conquistas':   'Conquistas',
  'desabafo':     'Desabafo',
};

const TIPOS_OPINIAO = {
  'elogio':   'Elogio',
  'sugestao': 'Sugestão de melhoria',
  'problema': 'Algo não funcionou',
  'outro':    'Outro assunto',
};
const NOTAS_OPINIAO = { 1: '😞 Nada', 2: '😕 Pouco', 3: '😐 Mais ou menos', 4: '🙂 Bastante', 5: '😍 Muito' };

const configurado =
  typeof SUPABASE_URL === 'string' && /^https?:\/\//.test(SUPABASE_URL) &&
  typeof SUPABASE_CHAVE_PUBLICA === 'string' && !SUPABASE_CHAVE_PUBLICA.startsWith('COLE_AQUI');

// A CSP das páginas aceita qualquer *.supabase.co; esta regra extra (que se
// soma à das páginas) limita as conexões ao endereço exato do projeto.
if (configurado) {
  const csp = document.createElement('meta');
  csp.httpEquiv = 'Content-Security-Policy';
  csp.content = `connect-src 'self' ${new URL(SUPABASE_URL).origin}`;
  document.head.append(csp);
}

const db = configurado ? window.supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA) : null;

// Todo texto vindo do banco passa por aqui antes de ir para o HTML (contra XSS)
function esc(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function formatarData(iso) {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function aviso(mensagem, tipo = 'erro') {
  const caixa = document.getElementById('aviso');
  if (!caixa) { alert(mensagem); return; }
  caixa.className = 'aviso aviso-' + tipo;
  caixa.textContent = mensagem;
  caixa.hidden = false;
  caixa.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function limparAviso() {
  const caixa = document.getElementById('aviso');
  if (caixa) caixa.hidden = true;
}

// Limite de tentativas no navegador (login, cadastro, "esqueci a senha").
// É só uma proteção de conforto: quem barra robôs de verdade são os limites
// do Supabase (LEIA-ME, Passo 3) e os limites por hora do banco.
function lerTentativas(chave, janelaMs) {
  try {
    const lista = JSON.parse(localStorage.getItem('tentativas:' + chave) || '[]');
    return lista.filter((t) => Date.now() - t < janelaMs);
  } catch { return []; }
}

// minutos que faltam para liberar (0 = liberado)
function minutosDeEspera(chave, max, janelaMs) {
  const lista = lerTentativas(chave, janelaMs);
  if (lista.length < max) return 0;
  return Math.max(1, Math.ceil((lista[0] + janelaMs - Date.now()) / 60000));
}

function registrarTentativa(chave, janelaMs) {
  try {
    const lista = lerTentativas(chave, janelaMs);
    lista.push(Date.now());
    localStorage.setItem('tentativas:' + chave, JSON.stringify(lista));
  } catch { /* navegador sem armazenamento */ }
}

function zerarTentativas(chave) {
  try { localStorage.removeItem('tentativas:' + chave); } catch { /* navegador sem armazenamento */ }
}

function avisoDeEspera(minutos) {
  aviso(`Muitas tentativas seguidas. Por segurança, aguarde ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} e tente de novo.`);
}

// Mensagens técnicas do banco não aparecem na tela (não revelam detalhes
// internos); vão só para o console, para quem estiver depurando.
function traduzirErro(erro) {
  const m = (erro && erro.message) || String(erro);
  if (m.includes('Invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (m.includes('Email not confirmed')) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (m.includes('User already registered')) return 'Já existe uma conta com este e-mail. Tente entrar.';
  if (m.includes('Password should') || m.includes('weak_password')) return 'Senha fraca: use pelo menos 8 caracteres, misturando letras e números.';
  if (m.includes('rate limit') || m.includes('Limite por hora')) return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.';
  if (m.includes('JWT expired') || m.includes('invalid JWT')) return 'Sua sessão expirou. Saia e entre de novo.';
  if (m.includes('permission denied') || m.includes('row-level security')) return 'Você não tem permissão para fazer isso.';
  if (m.includes('violates check constraint')) return 'O texto está vazio ou maior do que o permitido.';
  if (m.includes('Failed to fetch')) return 'Sem conexão com o servidor. Verifique sua internet.';
  if (m.includes("table 'public.opinioes'") || m.includes('relation "public.opinioes"'))
    return 'A área de opiniões ainda não está disponível. Tente novamente mais tarde.';
  if (m.includes('aceitar os Termos')) return 'É preciso aceitar os Termos de Uso e a Política de Privacidade.';
  if (m.includes('Auth session missing')) return 'Sua sessão terminou. Entre de novo.';
  console.error(erro);
  return 'Algo deu errado. Tente de novo em instantes.';
}

// Quem está logada e o perfil dela (ou null). Fica guardado durante a
// página para não consultar o banco duas vezes (topo + conteúdo).
let usuariaAtualPromessa = null;
function usuariaAtual() {
  usuariaAtualPromessa ||= (async () => {
    if (!db) return null;
    const { data: { session } } = await db.auth.getSession();
    if (!session) return null;
    const { data: perfil } = await db.from('perfis').select('*').eq('id', session.user.id).maybeSingle();
    return { user: session.user, perfil };
  })();
  return usuariaAtualPromessa;
}

let saindo = false;

async function sairDaConta() {
  saindo = true;
  await db.auth.signOut();
  location.href = 'index.html';
}

// Páginas fechadas: sem login, vai para a tela de entrar. Se a mãe sair em
// outra aba, esta aba também fecha a sessão.
async function exigirLogin() {
  const atual = await usuariaAtual();
  if (!atual) {
    const volta = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    location.replace('entrar.html?volta=' + volta);
    return new Promise(() => {});
  }
  db.auth.onAuthStateChange((evento) => {
    if (evento === 'SIGNED_OUT' && !saindo) location.replace('entrar.html');
  });
  return atual;
}

// Tema claro / escuro (a escolha fica guardada no navegador)
const ICONE_LUA = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const ICONE_SOL = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

function aparenciaAtual() {
  return document.documentElement.getAttribute('data-tema') === 'escuro' ? 'escuro' : 'claro';
}

function atualizarBotaoTema(botao) {
  const escuro = aparenciaAtual() === 'escuro';
  botao.innerHTML = escuro ? ICONE_SOL : ICONE_LUA;
  botao.setAttribute('aria-label', escuro ? 'Usar tema claro' : 'Usar tema escuro');
  botao.title = escuro ? 'Tema claro' : 'Tema escuro';
}

function trocarTema(botao) {
  const novo = aparenciaAtual() === 'escuro' ? 'claro' : 'escuro';
  document.documentElement.setAttribute('data-tema', novo);
  try { localStorage.setItem('tema', novo); } catch { /* navegador sem armazenamento */ }
  atualizarBotaoTema(botao);
}

// cor fixa por pessoa, calculada a partir do id
function corDoAvatar(id) {
  let soma = 0;
  for (const letra of String(id)) soma = (soma * 31 + letra.charCodeAt(0)) >>> 0;
  return 'avatar-cor-' + (soma % 4);
}

function inicialDe(nome) {
  const letra = String(nome || '').trim().charAt(0);
  return letra ? letra.toLocaleUpperCase('pt-BR') : '♥';
}

// "Acolhe" + "App" colorido, como no logo
function marcaHtml() {
  const partes = /^(.+?)(App)$/.exec(NOME_DO_SITE);
  return partes ? `${esc(partes[1])}<span class="marca-app">${esc(partes[2])}</span>` : esc(NOME_DO_SITE);
}

async function montarTopo() {
  document.title = document.title ? document.title + ' — ' + NOME_DO_SITE : NOME_DO_SITE;
  const topo = document.getElementById('topo');
  if (!topo) return null;

  const atual = await usuariaAtual();
  const pagina = location.pathname.split('/').pop() || 'index.html';
  const link = (href, texto) =>
    `<a href="${href}"${pagina === href ? ' aria-current="page"' : ''}>${texto}</a>`;

  let menu = link('informacoes.html', 'Informações') + link('apoio.html', 'Mensagens de apoio');
  let direita = '<button type="button" class="botao-icone" id="botao-tema"></button>';

  if (atual) {
    const perfil = atual.perfil || {};
    const apelido = perfil.apelido || 'Mãe';
    const moderadora = !!perfil.moderadora;
    menu = link('comunidade.html', 'Conversas') + menu + link('perfil.html', 'Meu perfil');
    if (moderadora) menu += link('moderacao.html', 'Moderação');

    const desde = perfil.criado_em
      ? new Date(perfil.criado_em).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      : '';
    const avatar = (classe) =>
      `<span class="avatar ${classe} ${corDoAvatar(atual.user.id)}" aria-hidden="true">${esc(inicialDe(apelido))}</span>`;

    direita += `
      <div class="conta">
        <button type="button" class="botao-avatar" id="botao-avatar" aria-haspopup="true"
                aria-expanded="false" aria-controls="painel-conta" title="Minha conta">
          ${avatar('')}<span class="leitor">Abrir menu da minha conta</span>
        </button>
        <div class="painel-conta" id="painel-conta" hidden>
          <div class="painel-cabeca">
            ${avatar('avatar-grande')}
            <div>
              <strong class="painel-nome">${esc(apelido)}</strong>
              <span class="painel-email">${esc(atual.user.email || '')}</span>
              ${moderadora ? '<span class="etiqueta etiqueta-mod">Moderadora</span>' : ''}
            </div>
          </div>
          <ul class="painel-dados">
            ${perfil.cidade ? `<li><span>Cidade</span>${esc(perfil.cidade)}</li>` : ''}
            ${desde ? `<li><span>Membro desde</span>${esc(desde)}</li>` : ''}
          </ul>
          <div class="painel-links">
            <a href="perfil.html">Ver meu perfil</a>
            <a href="opiniao.html">Deixar minha opinião</a>
            ${moderadora ? '<a href="moderacao.html">Moderação</a>' : ''}
          </div>
          <button type="button" class="botao botao-sair" id="botao-sair">Sair</button>
        </div>
      </div>`;
  } else {
    menu += link('entrar.html', 'Entrar') + '<a class="botao botao-pequeno" href="cadastro.html">Criar conta</a>';
  }

  direita += '<button type="button" class="botao-menu" id="botao-menu" aria-expanded="false" aria-controls="menu-principal" title="Menu"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span class="leitor">Menu</span></button>';

  topo.innerHTML = `
    <div class="topo-conteudo">
      <a class="marca" href="index.html">
        <img src="img/logo-icone.png" alt="" class="marca-logo" width="44" height="44">
        <span class="marca-nome">${marcaHtml()}</span>
      </a>
      <nav id="menu-principal" aria-label="Menu principal">${menu}</nav>
      <div class="topo-direita">${direita}</div>
    </div>`;

  document.getElementById('botao-menu').addEventListener('click', (e) => {
    const nav = document.getElementById('menu-principal');
    const aberto = nav.classList.toggle('aberto');
    e.currentTarget.setAttribute('aria-expanded', aberto);
  });

  const botaoTema = document.getElementById('botao-tema');
  atualizarBotaoTema(botaoTema);
  botaoTema.addEventListener('click', () => trocarTema(botaoTema));

  // painel da conta: fecha ao clicar fora ou com Esc
  const botaoAvatar = document.getElementById('botao-avatar');
  if (botaoAvatar) {
    const painel = document.getElementById('painel-conta');
    const abrir = (sim) => {
      painel.hidden = !sim;
      botaoAvatar.setAttribute('aria-expanded', sim);
    };
    botaoAvatar.addEventListener('click', (e) => { e.stopPropagation(); abrir(painel.hidden); });
    document.addEventListener('click', (e) => { if (!painel.hidden && !painel.contains(e.target)) abrir(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !painel.hidden) { abrir(false); botaoAvatar.focus(); }
    });
  }

  const botaoSair = document.getElementById('botao-sair');
  if (botaoSair) botaoSair.addEventListener('click', () => {
    botaoSair.disabled = true;
    sairDaConta();
  });

  montarChamadaOpiniao(pagina);
  return atual;
}

// Convite para opinar: faixa grande só nestas páginas; nas outras, um link
// discreto no rodapé (para não aparecer, por exemplo, logo abaixo de um desabafo).
const PAGINAS_COM_FAIXA = ['index.html', 'perfil.html'];

function montarChamadaOpiniao(pagina) {
  const rodape = document.querySelector('body > footer');
  if (!rodape || pagina === 'opiniao.html' || document.getElementById('chamada-opiniao')) return;

  if (!PAGINAS_COM_FAIXA.includes(pagina)) {
    const linkTermos = rodape.querySelector('a[href="termos.html"]');
    if (linkTermos && !rodape.querySelector('a[href="opiniao.html"]')) {
      linkTermos.parentElement.insertAdjacentHTML('beforeend',
        ' · <a href="opiniao.html" class="link-opiniao" id="chamada-opiniao">💛 Deixe sua opinião</a>');
    }
    return;
  }

  const faixa = document.createElement('section');
  faixa.id = 'chamada-opiniao';
  faixa.className = 'chamada-opiniao';
  faixa.setAttribute('aria-label', 'Deixe sua opinião');
  faixa.innerHTML = `
    <div class="chamada-conteudo">
      <span class="chamada-icone" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 13.2l-2.3-2.2a1.5 1.5 0 0 1 2.3-1.9 1.5 1.5 0 0 1 2.3 1.9z" fill="currentColor"/></svg>
      </span>
      <div class="chamada-texto">
        <h2>Sua opinião é muito importante 💛</h2>
        <p>Conte o que você gostou, o que podemos melhorar ou se algo não funcionou. Leva menos de 1 minuto.</p>
      </div>
      <a class="botao" href="opiniao.html">Deixar minha opinião</a>
    </div>`;
  rodape.before(faixa);
}

async function denunciar({ publicacaoId = null, comentarioId = null }) {
  const resposta = prompt('Conte em poucas palavras o motivo da denúncia (a moderadora vai analisar):');
  if (resposta === null) return;
  const motivo = resposta.trim();
  if (motivo.length < 3) { aviso('Escreva o motivo da denúncia.'); return; }
  if (motivo.length > 500) { aviso('O motivo pode ter no máximo 500 caracteres.'); return; }
  const { error } = await db.from('denuncias').insert({
    publicacao_id: publicacaoId, comentario_id: comentarioId, motivo,
  });
  if (error) aviso(traduzirErro(error));
  else aviso('Denúncia enviada. Obrigada por ajudar a cuidar da comunidade.', 'sucesso');
}
