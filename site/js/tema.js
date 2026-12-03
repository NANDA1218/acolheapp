// Aplica o tema (claro ou escuro) antes de a página aparecer, para não piscar.
// A escolha fica guardada no navegador; sem escolha, segue o tema do aparelho.
(function () {
  var tema = 'claro';
  try {
    var salvo = localStorage.getItem('tema');
    if (salvo === 'claro' || salvo === 'escuro') tema = salvo;
    else if (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) tema = 'escuro';
  } catch (e) { /* sem armazenamento: fica no claro */ }
  document.documentElement.setAttribute('data-tema', tema);
})();
