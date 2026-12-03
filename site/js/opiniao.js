const form = document.getElementById('form-opiniao');
const mensagem = document.getElementById('mensagem');
const contador = document.getElementById('contador');
const agradecimento = document.getElementById('agradecimento');

mensagem.addEventListener('input', () => {
  contador.textContent = `${mensagem.value.length} de 2000 caracteres`;
});

async function carregarMinhas(userId) {
  const { data, error } = await db
    .from('opinioes')
    .select('id, tipo, nota, mensagem, lida, criado_em')
    .eq('autora', userId)
    .order('criado_em', { ascending: false })
    .limit(20);
  if (error || !data.length) { document.getElementById('minhas').hidden = true; return; }

  document.getElementById('lista-minhas').innerHTML = data.map((o) => `
    <li class="cartao opiniao">
      <div class="opiniao-topo">
        <span class="etiqueta">${esc(TIPOS_OPINIAO[o.tipo] || o.tipo)}</span>
        <span class="opiniao-nota" title="Nota ${Number(o.nota)} de 5">${NOTAS_OPINIAO[o.nota] || ''}</span>
      </div>
      ${o.mensagem ? `<p class="texto-publicacao">${esc(o.mensagem)}</p>` : ''}
      <p class="meta">${formatarData(o.criado_em)} · ${o.lida ? 'Lida pela equipe ✓' : 'Aguardando leitura'}</p>
    </li>`).join('');
  document.getElementById('minhas').hidden = false;
}

(async () => {
  await montarTopo();
  if (!db) return;
  const { user } = await exigirLogin();
  carregarMinhas(user.id);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    limparAviso();
    const nota = form.querySelector('input[name="nota"]:checked');
    const tipo = form.querySelector('input[name="tipo"]:checked');
    if (!nota) return aviso('Escolha quanto o AcolheApp tem te ajudado.');
    if (!tipo) return aviso('Escolha sobre o que é a sua opinião.');

    const botao = document.getElementById('botao-enviar');
    botao.disabled = true;
    const { error } = await db.from('opinioes').insert({
      nota: Number(nota.value),
      tipo: tipo.value,
      mensagem: mensagem.value.trim() || null,
    });
    botao.disabled = false;
    if (error) return aviso(traduzirErro(error));

    form.reset();
    contador.textContent = '0 de 2000 caracteres';
    form.hidden = true;
    agradecimento.hidden = false;
    agradecimento.scrollIntoView({ behavior: 'smooth', block: 'center' });
    carregarMinhas(user.id);
  });

  document.getElementById('botao-outra').addEventListener('click', () => {
    agradecimento.hidden = true;
    form.hidden = false;
    limparAviso();
  });
})();
