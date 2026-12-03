// O link do e-mail faz um login temporário; aqui só a senha é trocada.
montarTopo();

document.getElementById('form-senha').addEventListener('submit', async (e) => {
  e.preventDefault();
  limparAviso();
  if (!db) return aviso('Não foi possível conectar. Tente novamente mais tarde.');
  const senha = document.getElementById('senha').value;
  if (senha.length < 8) return aviso('A senha precisa ter pelo menos 8 caracteres.');

  const { data: { session } } = await db.auth.getSession();
  if (!session) return aviso('O link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".');

  const botao = e.submitter;
  if (botao) botao.disabled = true;
  const { error } = await db.auth.updateUser({ password: senha });
  if (botao) botao.disabled = false;
  if (error) return aviso('Não foi possível trocar a senha. ' + traduzirErro(error));
  aviso('Senha alterada! Indo para as conversas...', 'sucesso');
  setTimeout(() => { location.href = 'comunidade.html'; }, 1500);
});
