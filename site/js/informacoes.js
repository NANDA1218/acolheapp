(async () => {
  await montarTopo();
  const caixa = document.getElementById('conteudos');
  if (!db) { caixa.innerHTML = '<p class="vazio">Nenhum conteúdo publicado ainda.</p>'; return; }

  const { data, error } = await db
    .from('conteudos')
    .select('categoria, titulo, texto, fonte_nome, fonte_url')
    .eq('tipo', 'informacao')
    .order('categoria')
    .order('id');
  if (error) return aviso(traduzirErro(error));
  if (!data.length) { caixa.innerHTML = '<p class="vazio">Nenhum conteúdo publicado ainda.</p>'; return; }

  const grupos = {};
  data.forEach((c) => { (grupos[c.categoria || 'Geral'] ||= []).push(c); });

  const linkSeguro = (url) => /^https?:\/\//i.test(url || '') ? url : null;
  caixa.innerHTML = Object.entries(grupos).map(([categoria, itens]) => `
    <h2>${esc(categoria)}</h2>
    ${itens.map((c) => {
      const url = linkSeguro(c.fonte_url);
      const fonte = c.fonte_nome
        ? `<p class="meta">Fonte: ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(c.fonte_nome)}</a>` : esc(c.fonte_nome)}</p>`
        : '';
      return `<div class="cartao"><h3>${esc(c.titulo || '')}</h3><p class="texto-publicacao">${esc(c.texto)}</p>${fonte}</div>`;
    }).join('')}`).join('');
})();
