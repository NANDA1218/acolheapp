let temaAtual = '';
let maiorIdVisto = 0;

// A cada 30 s avisa se há publicações novas, sem mexer na lista enquanto a mãe lê.
async function verificarNovidades() {
  if (document.hidden) return;
  let consulta = db.from('publicacoes').select('id').order('id', { ascending: false }).limit(1);
  if (temaAtual) consulta = consulta.eq('tema', temaAtual);
  const { data } = await consulta;
  const botao = document.getElementById('botao-novidades');
  botao.hidden = !(data && data.length && data[0].id > maiorIdVisto);
}

async function carregarPublicacoes() {
  document.getElementById('botao-novidades').hidden = true;
  const lista = document.getElementById('lista-publicacoes');
  let consulta = db
    .from('publicacoes')
    .select('id, tema, titulo, texto, criado_em, perfis!publicacoes_autora_fkey(apelido), comentarios!comentarios_publicacao_id_fkey(count)')
    .order('criado_em', { ascending: false })
    .limit(100);
  if (temaAtual) consulta = consulta.eq('tema', temaAtual);

  const { data, error } = await consulta;
  if (error) { aviso(traduzirErro(error)); return; }

  if (!data.length) {
    lista.innerHTML = '<li class="vazio">Ainda não há publicações aqui. Que tal escrever a primeira?</li>';
    return;
  }

  maiorIdVisto = Math.max(maiorIdVisto, ...data.map((p) => p.id));
  lista.innerHTML = data.map((p) => {
    const resumo = p.texto.length > 220 ? p.texto.slice(0, 220) + '…' : p.texto;
    const total = p.comentarios && p.comentarios[0] ? p.comentarios[0].count : 0;
    return `
      <li class="cartao">
        <span class="etiqueta">${esc(TEMAS[p.tema] || p.tema)}</span>
        <h3><a href="publicacao.html?id=${p.id}">${esc(p.titulo)}</a></h3>
        <p class="meta">por ${esc(p.perfis ? p.perfis.apelido : 'mãe')} · ${formatarData(p.criado_em)}</p>
        <p class="texto-publicacao">${esc(resumo)}</p>
        <a href="publicacao.html?id=${p.id}">${total === 1 ? '1 comentário' : total + ' comentários'} · Ler e responder</a>
      </li>`;
  }).join('');
}

function montarFiltros() {
  const filtros = document.getElementById('filtros');
  const opcoes = [['', 'Todos'], ...Object.entries(TEMAS)];
  filtros.innerHTML = opcoes.map(([valor, nome]) =>
    `<button type="button" data-tema="${valor}" aria-pressed="${valor === temaAtual}">${esc(nome)}</button>`
  ).join('');
  filtros.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    temaAtual = b.dataset.tema;
    montarFiltros();
    carregarPublicacoes();
  }));
}

function configurarFormulario() {
  const form = document.getElementById('form-publicar');
  const abrir = document.getElementById('abrir-form');

  document.getElementById('tema').innerHTML = '<option value="">Escolha um tema</option>' +
    Object.entries(TEMAS).map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('');

  const alternar = (mostrar) => {
    form.classList.toggle('oculto', !mostrar);
    abrir.classList.toggle('oculto', mostrar);
    abrir.setAttribute('aria-expanded', mostrar);
    if (mostrar) document.getElementById('tema').focus();
  };
  abrir.addEventListener('click', () => alternar(true));
  document.getElementById('cancelar').addEventListener('click', () => { form.reset(); alternar(false); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    limparAviso();
    const tema = document.getElementById('tema').value;
    const titulo = document.getElementById('titulo').value.trim();
    const texto = document.getElementById('texto').value.trim();
    if (!tema) return aviso('Escolha um tema.');
    if (titulo.length < 3) return aviso('Escreva um título com pelo menos 3 letras.');
    if (!texto) return aviso('Escreva o texto da publicação.');

    const botao = document.getElementById('botao-publicar');
    botao.disabled = true;
    const { error } = await db.from('publicacoes').insert({ tema, titulo, texto });
    botao.disabled = false;
    if (error) return aviso(traduzirErro(error));

    form.reset();
    alternar(false);
    aviso('Publicação feita! Obrigada por compartilhar.', 'sucesso');
    temaAtual = '';
    montarFiltros();
    carregarPublicacoes();
  });
}

(async () => {
  await montarTopo();
  if (!db) return;
  const { perfil } = await exigirLogin();
  document.getElementById('boas-vindas').textContent =
    `Olá, ${perfil ? perfil.apelido : 'mãe'}! Este é um espaço de respeito e acolhimento.`;
  configurarFormulario();
  montarFiltros();
  await carregarPublicacoes();
  document.getElementById('botao-novidades').addEventListener('click', () => {
    carregarPublicacoes();
    window.scrollTo({ top: document.getElementById('filtros').offsetTop - 20, behavior: 'smooth' });
  });
  setInterval(verificarNovidades, 30000);
  document.addEventListener('visibilitychange', verificarNovidades);
})();
