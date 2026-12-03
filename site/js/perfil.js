(async () => {
  await montarTopo();
  if (!db) return;
  const { user, perfil } = await exigirLogin();

  document.getElementById('apelido').value = perfil ? perfil.apelido : '';
  document.getElementById('cidade').value = (perfil && perfil.cidade) || '';
  document.getElementById('apresentacao').value = (perfil && perfil.apresentacao) || '';
  document.getElementById('info-conta').textContent =
    `E-mail da conta: ${user.email}` +
    (perfil ? ` · Termos aceitos em ${formatarData(perfil.aceite_termos_em)}` : '');

  document.getElementById('form-perfil').addEventListener('submit', async (e) => {
    e.preventDefault();
    limparAviso();
    const apelido = document.getElementById('apelido').value.trim();
    const cidade = document.getElementById('cidade').value.trim() || null;
    const apresentacao = document.getElementById('apresentacao').value.trim() || null;
    if (apelido.length < 2) return aviso('Escreva um apelido com pelo menos 2 letras.');

    const botao = document.getElementById('botao-salvar');
    botao.disabled = true;
    const { error } = await db.from('perfis').update({ apelido, cidade, apresentacao }).eq('id', user.id);
    botao.disabled = false;
    if (error) return aviso(traduzirErro(error));
    aviso('Perfil atualizado.', 'sucesso');
  });

  const { data: minhas } = await db
    .from('publicacoes')
    .select('id, titulo, tema, criado_em')
    .eq('autora', user.id)
    .order('criado_em', { ascending: false });
  document.getElementById('minhas-publicacoes').innerHTML = minhas && minhas.length
    ? minhas.map((p) => `
        <li class="cartao">
          <span class="etiqueta">${esc(TEMAS[p.tema] || p.tema)}</span>
          <h3><a href="publicacao.html?id=${p.id}">${esc(p.titulo)}</a></h3>
          <p class="meta">${formatarData(p.criado_em)}</p>
        </li>`).join('')
    : '<li class="vazio">Você ainda não publicou nada.</li>';

  document.getElementById('excluir-conta').addEventListener('click', async () => {
    if (!confirm('Tem certeza? Sua conta, publicações e comentários serão apagados para sempre.')) return;
    const { error } = await db.rpc('excluir_minha_conta');
    if (error) return aviso(traduzirErro(error));
    saindo = true;
    await db.auth.signOut({ scope: 'local' });
    alert('Sua conta foi excluída. Obrigada por ter participado.');
    location.href = 'index.html';
  });
})();
