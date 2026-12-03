const LIMITE_LOGIN = { max: 5, janela: 5 * 60 * 1000 };   // 5 senhas erradas em 5 minutos
const LIMITE_RESET = { max: 3, janela: 10 * 60 * 1000 };  // 3 pedidos de nova senha em 10 minutos

// Para onde ir depois de entrar (só páginas deste site)
const volta = new URLSearchParams(location.search).get('volta');
const destino = volta && /^[a-z-]+\.html(\?[\w=&-]*)?$/.test(volta) ? volta : 'comunidade.html';

(async () => {
  const atual = await montarTopo();
  if (atual) location.href = destino;
})();

document.getElementById('form-entrar').addEventListener('submit', async (e) => {
  e.preventDefault();
  limparAviso();
  if (!db) return aviso('Não foi possível conectar. Tente novamente mais tarde.');
  const email = document.getElementById('email').value.trim();
  const senha = document.getElementById('senha').value;
  if (!email || !senha) return aviso('Preencha e-mail e senha.');

  const espera = minutosDeEspera('login', LIMITE_LOGIN.max, LIMITE_LOGIN.janela);
  if (espera) return avisoDeEspera(espera);

  const botao = document.getElementById('botao-entrar');
  botao.disabled = true;
  const { error } = await db.auth.signInWithPassword({ email, password: senha });
  botao.disabled = false;
  if (error) {
    if (error.message.includes('Invalid login credentials')) registrarTentativa('login', LIMITE_LOGIN.janela);
    return aviso(traduzirErro(error));
  }
  zerarTentativas('login');
  location.href = destino;
});

document.getElementById('esqueci').addEventListener('click', async () => {
  limparAviso();
  if (!db) return aviso('Não foi possível conectar. Tente novamente mais tarde.');
  const email = document.getElementById('email').value.trim();
  if (!email.includes('@')) return aviso('Escreva seu e-mail no campo acima e clique de novo em "Esqueci minha senha".', 'info');
  const espera = minutosDeEspera('reset', LIMITE_RESET.max, LIMITE_RESET.janela);
  if (espera) return avisoDeEspera(espera);
  registrarTentativa('reset', LIMITE_RESET.janela);
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: new URL('nova-senha.html', location.href).href,
  });
  if (error) return aviso(traduzirErro(error));
  aviso('Se existir uma conta com este e-mail, enviamos um link para criar uma nova senha.', 'sucesso');
});
