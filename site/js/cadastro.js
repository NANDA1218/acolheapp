const LIMITE_CADASTRO = { max: 5, janela: 10 * 60 * 1000 }; // 5 tentativas em 10 minutos

montarTopo();

document.getElementById('form-cadastro').addEventListener('submit', async (e) => {
  e.preventDefault();
  limparAviso();
  const apelido = document.getElementById('apelido').value.trim();
  const cidade = document.getElementById('cidade').value.trim();
  const email = document.getElementById('email').value.trim();
  const senha = document.getElementById('senha').value;
  const aceite = document.getElementById('aceite').checked;

  if (apelido.length < 2) return aviso('Escreva um apelido com pelo menos 2 letras.');
  if (!email.includes('@')) return aviso('Escreva um e-mail válido.');
  if (senha.length < 8) return aviso('A senha precisa ter pelo menos 8 caracteres.');
  if (!aceite) return aviso('Para criar a conta, é preciso aceitar os Termos de Uso e a Política de Privacidade.');
  if (!db) return aviso('Não foi possível conectar. Tente novamente mais tarde.');

  const espera = minutosDeEspera('cadastro', LIMITE_CADASTRO.max, LIMITE_CADASTRO.janela);
  if (espera) return avisoDeEspera(espera);
  registrarTentativa('cadastro', LIMITE_CADASTRO.janela);

  const botao = document.getElementById('botao-enviar');
  botao.disabled = true;
  const { data, error } = await db.auth.signUp({
    email,
    password: senha,
    options: {
      data: { apelido, cidade, aceite_termos: true },
      emailRedirectTo: new URL('entrar.html', location.href).href,
    },
  });
  botao.disabled = false;

  if (error) return aviso(traduzirErro(error));

  if (data.session) {
    location.href = 'comunidade.html';
  } else {
    document.getElementById('form-cadastro').reset();
    aviso('Conta criada! Enviamos um link para o seu e-mail. Clique nele para confirmar e depois entre no site.', 'sucesso');
  }
});
