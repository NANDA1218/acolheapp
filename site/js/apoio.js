(async () => {
  await montarTopo();
  const destaque = document.getElementById('mensagem-sorteada');
  if (!db) { destaque.textContent = 'Nenhuma mensagem cadastrada ainda.'; return; }

  const { data, error } = await db.from('conteudos').select('texto').eq('tipo', 'apoio').order('id');
  if (error) return aviso(traduzirErro(error));
  if (!data.length) { destaque.textContent = 'Nenhuma mensagem cadastrada ainda.'; return; }

  let ultima = -1;
  const sortear = () => {
    let i;
    do { i = Math.floor(Math.random() * data.length); } while (data.length > 1 && i === ultima);
    ultima = i;
    destaque.textContent = '“' + data[i].texto + '”';
  };
  sortear();
  document.getElementById('outra').addEventListener('click', sortear);
  document.getElementById('todas').innerHTML =
    data.map((m) => `<li class="cartao">${esc(m.texto)}</li>`).join('');
})();
