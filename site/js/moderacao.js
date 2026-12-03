async function carregarNumeros() {
  const { data, error } = await db.rpc('estatisticas');
  if (error) return aviso(traduzirErro(error));
  const itens = [
    ['maes_cadastradas', 'Mães cadastradas'],
    ['ativas_ultimos_7_dias', 'Ativas nos últimos 7 dias'],
    ['novas_ultimos_7_dias', 'Novas nos últimos 7 dias'],
    ['publicacoes', 'Publicações'],
    ['comentarios', 'Comentários'],
    ['denuncias_abertas', 'Denúncias abertas'],
    ['opinioes', 'Opiniões recebidas'],
    ['nota_media', 'Nota média (de 1 a 5)'],
  ];
  document.getElementById('numeros').innerHTML = itens
    .filter(([chave]) => chave in data)
    .map(([chave, nome]) => {
      const valor = data[chave] === null ? '—' : Number(data[chave]).toLocaleString('pt-BR');
      return `<div class="numero"><strong>${esc(valor)}</strong>${nome}</div>`;
    }).join('');
}

let filtroOpinioes = 'nao-lidas';

async function carregarOpinioes() {
  const lista = document.getElementById('opinioes');
  let consulta = db
    .from('opinioes')
    .select('id, tipo, nota, mensagem, lida, criado_em, perfis!opinioes_autora_fkey(apelido)')
    .order('criado_em', { ascending: false })
    .limit(100);
  if (filtroOpinioes === 'nao-lidas') consulta = consulta.eq('lida', false);
  const { data, error } = await consulta;
  if (error) { lista.innerHTML = `<li class="vazio">${esc(traduzirErro(error))}</li>`; return; }

  if (!data.length) {
    lista.innerHTML = `<li class="vazio">${filtroOpinioes === 'nao-lidas' ? 'Nenhuma opinião nova.' : 'Nenhuma opinião recebida ainda.'}</li>`;
    return;
  }

  lista.innerHTML = data.map((o) => `
    <li class="cartao opiniao${o.lida ? '' : ' nao-lida'}">
      <div class="opiniao-topo">
        <span class="etiqueta">${esc(TIPOS_OPINIAO[o.tipo] || o.tipo)}</span>
        <span class="opiniao-nota" title="Nota ${Number(o.nota)} de 5">${NOTAS_OPINIAO[o.nota] || ''}</span>
      </div>
      ${o.mensagem ? `<p class="texto-publicacao">${esc(o.mensagem)}</p>` : '<p class="meta">(sem texto, só a nota)</p>'}
      <p class="meta">${esc(o.perfis ? o.perfis.apelido : 'Conta apagada')} · ${formatarData(o.criado_em)}</p>
      <div class="acoes">
        ${o.lida ? '<span class="meta">Lida ✓</span>' : `<button class="botao botao-pequeno" type="button" data-lida="${o.id}">Marcar como lida</button>`}
        <button class="botao-link" type="button" data-apagar-opiniao="${o.id}">Apagar</button>
      </div>
    </li>`).join('');

  lista.querySelectorAll('[data-lida]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const { error: erro } = await db.from('opinioes').update({ lida: true }).eq('id', Number(b.dataset.lida));
    if (erro) { b.disabled = false; return aviso(traduzirErro(erro)); }
    carregarOpinioes();
  }));

  lista.querySelectorAll('[data-apagar-opiniao]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Apagar esta opinião? Ela deixa de contar no relatório.')) return;
    const { error: erro } = await db.from('opinioes').delete().eq('id', Number(b.dataset.apagarOpiniao));
    if (erro) return aviso(traduzirErro(erro));
    carregarOpinioes();
    carregarNumeros();
  }));
}

function configurarFiltroOpinioes() {
  const botoes = document.querySelectorAll('#filtro-opinioes button');
  botoes.forEach((b) => b.addEventListener('click', () => {
    filtroOpinioes = b.dataset.filtro;
    botoes.forEach((x) => x.setAttribute('aria-pressed', x === b));
    carregarOpinioes();
  }));
}

async function carregarDenuncias() {
  const lista = document.getElementById('denuncias');
  const { data, error } = await db
    .from('denuncias')
    .select('id, motivo, criado_em, publicacao_id, comentario_id, publicacoes!denuncias_publicacao_id_fkey(titulo, texto), comentarios!denuncias_comentario_id_fkey(texto, publicacao_id)')
    .eq('situacao', 'aberta')
    .order('criado_em');
  if (error) return aviso(traduzirErro(error));

  if (!data.length) { lista.innerHTML = '<li class="vazio">Nenhuma denúncia aberta.</li>'; return; }

  lista.innerHTML = data.map((d) => {
    let alvo = '<p class="meta">(o conteúdo denunciado já foi apagado)</p>';
    let link = '';
    if (d.comentarios) {
      alvo = `<p><strong>Comentário:</strong></p><p class="texto-publicacao">${esc(d.comentarios.texto)}</p>`;
      link = `<a href="publicacao.html?id=${d.comentarios.publicacao_id}" target="_blank" rel="noopener">Ver conversa</a>`;
    } else if (d.publicacoes) {
      alvo = `<p><strong>Publicação:</strong> ${esc(d.publicacoes.titulo)}</p><p class="texto-publicacao">${esc(d.publicacoes.texto.slice(0, 400))}</p>`;
      link = `<a href="publicacao.html?id=${d.publicacao_id}" target="_blank" rel="noopener">Ver publicação</a>`;
    }
    const temConteudo = d.comentarios || d.publicacoes;
    return `
      <li class="cartao">
        <p class="meta">Denúncia de ${formatarData(d.criado_em)} · Motivo: <strong>${esc(d.motivo)}</strong></p>
        ${alvo}
        <div class="acoes">
          ${link}
          ${temConteudo ? `<button class="botao botao-perigo botao-pequeno" type="button" data-remover="${d.id}">Apagar conteúdo</button>` : ''}
          <button class="botao botao-secundario botao-pequeno" type="button" data-resolver="${d.id}">Manter e encerrar denúncia</button>
        </div>
      </li>`;
  }).join('');

  const porId = Object.fromEntries(data.map((d) => [d.id, d]));

  lista.querySelectorAll('[data-resolver]').forEach((b) => b.addEventListener('click', async () => {
    await resolver(Number(b.dataset.resolver));
  }));

  lista.querySelectorAll('[data-remover]').forEach((b) => b.addEventListener('click', async () => {
    const d = porId[b.dataset.remover];
    if (!confirm('Apagar este conteúdo para sempre?')) return;
    const consulta = d.comentarios
      ? db.from('comentarios').delete().eq('id', d.comentario_id)
      : db.from('publicacoes').delete().eq('id', d.publicacao_id);
    const { error: erro } = await consulta;
    if (erro) return aviso(traduzirErro(erro));
    await resolver(d.id);
  }));
}

async function resolver(id) {
  const { error } = await db.from('denuncias').update({ situacao: 'resolvida' }).eq('id', id);
  if (error) return aviso(traduzirErro(error));
  carregarDenuncias();
  carregarNumeros();
}

async function carregarConteudos() {
  const { data, error } = await db.from('conteudos').select('*').order('tipo').order('id');
  if (error) return aviso(traduzirErro(error));
  const lista = document.getElementById('lista-conteudos');
  lista.innerHTML = data.map((c) => `
    <li class="cartao">
      <span class="etiqueta">${c.tipo === 'apoio' ? 'Mensagem de apoio' : esc(c.categoria || 'Informação')}</span>
      ${c.titulo ? `<h3>${esc(c.titulo)}</h3>` : ''}
      <p class="texto-publicacao">${esc(c.texto)}</p>
      <div class="acoes"><button type="button" class="botao-link" data-apagar="${c.id}">Apagar</button></div>
    </li>`).join('') || '<li class="vazio">Nenhum conteúdo.</li>';

  lista.querySelectorAll('[data-apagar]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Apagar este conteúdo?')) return;
    const { error: erro } = await db.from('conteudos').delete().eq('id', Number(b.dataset.apagar));
    if (erro) return aviso(traduzirErro(erro));
    carregarConteudos();
  }));
}

function configurarFormulario() {
  const tipo = document.getElementById('tipo');
  const atualizarCampos = () => document.querySelectorAll('.so-informacao')
    .forEach((el) => el.classList.toggle('oculto', tipo.value === 'apoio'));
  tipo.addEventListener('change', atualizarCampos);
  atualizarCampos();

  document.getElementById('form-conteudo').addEventListener('submit', async (e) => {
    e.preventDefault();
    limparAviso();
    const valor = (id) => document.getElementById(id).value.trim() || null;
    const novo = { tipo: tipo.value, texto: valor('texto') };
    if (!novo.texto) return aviso('Escreva o texto.');
    if (novo.tipo === 'informacao') {
      Object.assign(novo, {
        categoria: valor('categoria'), titulo: valor('titulo'),
        fonte_nome: valor('fonte_nome'), fonte_url: valor('fonte_url'),
      });
      if (!novo.titulo) return aviso('Informações precisam de um título.');
      if (!novo.fonte_nome) return aviso('Indique a fonte da informação.');
      if (novo.fonte_url && !/^https?:\/\/[^\s<>"]+$/i.test(novo.fonte_url)) {
        return aviso('O link da fonte precisa começar com https:// (ou http://).');
      }
    }
    const { error } = await db.from('conteudos').insert(novo);
    if (error) return aviso(traduzirErro(error));
    e.target.reset();
    atualizarCampos();
    aviso('Conteúdo publicado.', 'sucesso');
    carregarConteudos();
  });
}

(async () => {
  await montarTopo();
  if (!db) return;
  const { perfil } = await exigirLogin();
  if (!perfil || !perfil.moderadora) {
    document.getElementById('conteudo').innerHTML =
      '<h1>Moderação</h1><p class="aviso aviso-info">Esta página é só para a moderadora.</p>';
    return;
  }
  configurarFormulario();
  carregarNumeros();
  carregarDenuncias();
  configurarFiltroOpinioes();
  carregarOpinioes();
  carregarConteudos();
})();
