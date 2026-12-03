const publicacaoId = Number(new URLSearchParams(location.search).get('id'));
const INTERVALO_ATUALIZACAO = 15000;
let eu = null;
let publicacao = null;
let assinaturaComentarios = '';
let editandoComentario = false;

const souAutora = (autoraId) => eu && autoraId === eu.user.id;
const souModeradora = () => eu && eu.perfil && eu.perfil.moderadora;
const editadoTexto = (item) => item.editado_em ? ` · editado em ${formatarData(item.editado_em)}` : '';


async function carregarPublicacao() {
  const { data: p, error } = await db
    .from('publicacoes')
    .select('id, tema, titulo, texto, criado_em, editado_em, autora, perfis!publicacoes_autora_fkey(apelido)')
    .eq('id', publicacaoId)
    .maybeSingle();

  if (error) { aviso(traduzirErro(error)); return false; }
  if (!p) {
    document.getElementById('publicacao').innerHTML =
      '<p class="vazio">Esta publicação não existe ou foi removida.</p>';
    document.getElementById('form-comentario').classList.add('oculto');
    return false;
  }
  publicacao = p;
  mostrarPublicacao();
  return true;
}

function mostrarPublicacao() {
  const p = publicacao;
  document.title = p.titulo + ' — ' + NOME_DO_SITE;
  const caixa = document.getElementById('publicacao');
  caixa.innerHTML = `
    <span class="etiqueta">${esc(TEMAS[p.tema] || p.tema)}</span>
    <h1>${esc(p.titulo)}</h1>
    <p class="meta">por ${esc(p.perfis ? p.perfis.apelido : 'mãe')} · ${formatarData(p.criado_em)}${editadoTexto(p)}</p>
    <p class="texto-publicacao">${esc(p.texto)}</p>
    <div class="acoes">
      ${souAutora(p.autora) ? '<button type="button" class="botao-link" id="editar-publicacao">Editar</button>' : ''}
      <button type="button" class="botao-link" id="denunciar-publicacao">Denunciar</button>
      ${souAutora(p.autora) || souModeradora() ? '<button type="button" class="botao-link" id="apagar-publicacao">Apagar publicação</button>' : ''}
    </div>`;

  document.getElementById('denunciar-publicacao')
    .addEventListener('click', () => denunciar({ publicacaoId: p.id }));

  const editar = document.getElementById('editar-publicacao');
  if (editar) editar.addEventListener('click', editarPublicacao);

  const apagar = document.getElementById('apagar-publicacao');
  if (apagar) apagar.addEventListener('click', async () => {
    if (!confirm('Apagar esta publicação e todos os comentários dela? Isso não pode ser desfeito.')) return;
    const { error } = await db.from('publicacoes').delete().eq('id', p.id);
    if (error) return aviso(traduzirErro(error));
    location.href = 'comunidade.html';
  });
}

function editarPublicacao() {
  const p = publicacao;
  const opcoes = Object.entries(TEMAS).map(([v, n]) =>
    `<option value="${v}"${v === p.tema ? ' selected' : ''}>${esc(n)}</option>`).join('');
  document.getElementById('publicacao').innerHTML = `
    <h1>Editar publicação</h1>
    <form id="form-editar" class="editando" novalidate>
      <div><label for="editar-tema">Tema</label><select id="editar-tema">${opcoes}</select></div>
      <div><label for="editar-titulo">Título</label>
        <input type="text" id="editar-titulo" maxlength="120" value="${esc(p.titulo)}"></div>
      <div><label for="editar-texto">Texto</label>
        <textarea id="editar-texto" maxlength="5000">${esc(p.texto)}</textarea></div>
      <div class="acoes">
        <button class="botao" type="submit" id="salvar-publicacao">Salvar</button>
        <button class="botao-link" type="button" id="cancelar-edicao">Cancelar</button>
      </div>
    </form>`;

  document.getElementById('cancelar-edicao').addEventListener('click', mostrarPublicacao);
  document.getElementById('form-editar').addEventListener('submit', async (e) => {
    e.preventDefault();
    limparAviso();
    const tema = document.getElementById('editar-tema').value;
    const titulo = document.getElementById('editar-titulo').value.trim();
    const texto = document.getElementById('editar-texto').value.trim();
    if (titulo.length < 3) return aviso('Escreva um título com pelo menos 3 letras.');
    if (!texto) return aviso('Escreva o texto da publicação.');

    const botao = document.getElementById('salvar-publicacao');
    botao.disabled = true;
    const { data, error } = await db.from('publicacoes')
      .update({ tema, titulo, texto }).eq('id', p.id).select('editado_em');
    botao.disabled = false;
    if (error) return aviso(traduzirErro(error));
    if (!data.length) return aviso('Não foi possível salvar. Apenas a autora pode editar.');

    Object.assign(publicacao, { tema, titulo, texto, editado_em: data[0].editado_em });
    mostrarPublicacao();
    aviso('Publicação atualizada.', 'sucesso');
  });
}


async function carregarComentarios({ forcar = false } = {}) {
  const { data, error } = await db
    .from('comentarios')
    .select('id, texto, criado_em, editado_em, autora, perfis!comentarios_autora_fkey(apelido)')
    .eq('publicacao_id', publicacaoId)
    .order('criado_em', { ascending: true });
  if (error) { if (forcar) aviso(traduzirErro(error)); return; }

  // só redesenha se algo mudou (evita a tela "piscar")
  const assinatura = JSON.stringify(data.map((c) => [c.id, c.editado_em]));
  if (!forcar && assinatura === assinaturaComentarios) return;
  assinaturaComentarios = assinatura;

  const lista = document.getElementById('lista-comentarios');
  if (!data.length) {
    lista.innerHTML = '<p class="meta">Ninguém comentou ainda. Deixe uma palavra de apoio!</p>';
    return;
  }

  lista.innerHTML = data.map((c) => `
    <div class="comentario" data-id="${c.id}">
      <p class="meta"><strong>${esc(c.perfis ? c.perfis.apelido : 'mãe')}</strong> · ${formatarData(c.criado_em)}${editadoTexto(c)}</p>
      <p class="texto-publicacao">${esc(c.texto)}</p>
      <div class="acoes">
        ${souAutora(c.autora) ? '<button type="button" class="botao-link" data-acao="editar">Editar</button>' : ''}
        <button type="button" class="botao-link" data-acao="denunciar">Denunciar</button>
        ${souAutora(c.autora) || souModeradora() ? '<button type="button" class="botao-link" data-acao="apagar">Apagar</button>' : ''}
      </div>
    </div>`).join('');

  data.forEach((c) => { lista.querySelector(`[data-id="${c.id}"]`).dataset.texto = c.texto; });
}

function editarComentario(bloco) {
  editandoComentario = true;
  const id = Number(bloco.dataset.id);
  const original = bloco.dataset.texto;
  const conteudoAntigo = bloco.innerHTML;

  bloco.innerHTML = `
    <form class="editando" novalidate>
      <label for="editar-comentario-${id}">Editar comentário</label>
      <textarea id="editar-comentario-${id}" maxlength="2000">${esc(original)}</textarea>
      <div class="acoes">
        <button class="botao botao-pequeno" type="submit">Salvar</button>
        <button class="botao-link" type="button" data-cancelar>Cancelar</button>
      </div>
    </form>`;

  bloco.querySelector('[data-cancelar]').addEventListener('click', () => {
    bloco.innerHTML = conteudoAntigo;
    editandoComentario = false;
  });
  bloco.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const texto = bloco.querySelector('textarea').value.trim();
    if (!texto) return aviso('Escreva o comentário.');
    const { data, error } = await db.from('comentarios').update({ texto }).eq('id', id).select('id');
    if (error) return aviso(traduzirErro(error));
    if (!data.length) return aviso('Não foi possível salvar. Apenas a autora pode editar.');
    editandoComentario = false;
    carregarComentarios({ forcar: true });
  });
}

document.getElementById('lista-comentarios').addEventListener('click', async (e) => {
  const botao = e.target.closest('[data-acao]');
  if (!botao) return;
  const bloco = botao.closest('.comentario');
  const id = Number(bloco.dataset.id);

  if (botao.dataset.acao === 'denunciar') return denunciar({ comentarioId: id });
  if (botao.dataset.acao === 'editar') return editarComentario(bloco);
  if (botao.dataset.acao === 'apagar') {
    if (!confirm('Apagar este comentário?')) return;
    const { error } = await db.from('comentarios').delete().eq('id', id);
    if (error) return aviso(traduzirErro(error));
    carregarComentarios({ forcar: true });
  }
});

document.getElementById('form-comentario').addEventListener('submit', async (e) => {
  e.preventDefault();
  limparAviso();
  const campo = document.getElementById('comentario');
  const texto = campo.value.trim();
  if (!texto) return aviso('Escreva o comentário.');

  const botao = document.getElementById('botao-comentar');
  botao.disabled = true;
  const { error } = await db.from('comentarios').insert({ publicacao_id: publicacaoId, texto });
  botao.disabled = false;
  if (error) return aviso(traduzirErro(error));
  campo.value = '';
  carregarComentarios({ forcar: true });
});

// Busca comentários novos só com a aba aberta e ninguém editando.
function atualizarSozinho() {
  setInterval(() => {
    if (!document.hidden && !editandoComentario) carregarComentarios();
  }, INTERVALO_ATUALIZACAO);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !editandoComentario) carregarComentarios();
  });
}

(async () => {
  await montarTopo();
  if (!db) return;
  eu = await exigirLogin();
  if (!publicacaoId) { location.href = 'comunidade.html'; return; }
  if (await carregarPublicacao()) {
    await carregarComentarios({ forcar: true });
    atualizarSozinho();
  }
})();
