(() => {
  const status = document.getElementById("status");
  const botoes = [...document.querySelectorAll("button")];
  const protocolo = location.protocol === "https:" ? "wss:" : "ws:";
  const conexao = new WebSocket(`${protocolo}//${location.host}`);

  function enviar(acao) {
    if (conexao.readyState !== WebSocket.OPEN) {
      status.textContent = "Sem conexão com a mesa; a ação não foi enviada.";
      return;
    }
    conexao.send(JSON.stringify(acao));
  }

  function renderizar(estado) {
    const personagens = document.getElementById("personagens");
    personagens.replaceChildren(...estado.personagens.map((personagem) => {
      const item = document.createElement("li");
      item.textContent = `${personagem.nome}: ${personagem.vida}/${personagem.vidaMaxima} de vida`;
      return item;
    }));
    const rolagem = estado.ultimaRolagem;
    document.getElementById("ultima-rolagem").textContent = rolagem
      ? `${rolagem.autor}: ${rolagem.resultado} no d20.` : "Nenhuma rolagem.";
    document.getElementById("historico").replaceChildren(...estado.historico.map((texto) => {
      const item = document.createElement("li");
      item.textContent = texto;
      return item;
    }));
  }

  conexao.addEventListener("open", () => {
    status.textContent = "Conectado à mesa.";
    botoes.forEach((botao) => { botao.disabled = false; });
  });
  conexao.addEventListener("close", () => {
    status.textContent = "Conexão encerrada. Recarregue a página para reconectar.";
    botoes.forEach((botao) => { botao.disabled = true; });
  });
  conexao.addEventListener("error", () => { status.textContent = "Erro de conexão com a mesa."; });
  conexao.addEventListener("message", (evento) => {
    try {
      const mensagem = JSON.parse(evento.data);
      if (mensagem.tipo === "estado") renderizar(mensagem.estado);
      else if (mensagem.tipo === "erro") status.textContent = mensagem.mensagem;
    } catch (erro) {
      status.textContent = `Resposta inválida da mesa: ${erro.message}`;
    }
  });
  document.getElementById("perder-vida").addEventListener("click", () => enviar({ tipo: "atualizar_vida", personagemId: "p1", valor: -5 }));
  document.getElementById("recuperar-vida").addEventListener("click", () => enviar({ tipo: "atualizar_vida", personagemId: "p1", valor: 5 }));
  document.getElementById("rolar").addEventListener("click", () => enviar({
    tipo: "rolagem_dado", autor: document.getElementById("autor").value,
    resultado: Math.floor(Math.random() * 20) + 1
  }));
})();
