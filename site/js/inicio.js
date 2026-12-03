(async () => {
  const atual = await montarTopo();
  if (atual) {
    document.getElementById('acoes-inicio').innerHTML =
      '<a class="botao" href="comunidade.html">Ir para as conversas</a>';
  }
  if (!db) return;
  const { data } = await db.from('conteudos').select('texto').eq('tipo', 'apoio');
  if (data && data.length) {
    const caixa = document.getElementById('mensagem-do-dia');
    caixa.textContent = '“' + data[Math.floor(Math.random() * data.length)].texto + '”';
    caixa.hidden = false;
  }
})();
