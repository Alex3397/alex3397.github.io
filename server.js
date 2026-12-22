const express = require("express");
const http = require("node:http");
const path = require("node:path");
const { WebSocket, WebSocketServer } = require("ws");

function criarServidor() {
  const app = express();
  app.use(express.static(path.join(__dirname, "public")));
  const servidor = http.createServer(app);
  const conexoes = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const estado = {
    personagens: [{ id: "p1", nome: "Guerreiro", vida: 20, vidaMaxima: 20 }],
    ultimaRolagem: null,
    historico: []
  };

  servidor.on("upgrade", (requisicao, socket, head) => {
    const origem = requisicao.headers.origin;
    if (origem) {
      let permitida = false;
      try {
        const url = new URL(origem);
        permitida = ["http:", "https:"].includes(url.protocol) && url.host === requisicao.headers.host;
      } catch {
        permitida = false;
      }
      if (!permitida) {
        socket.destroy();
        return;
      }
    }
    conexoes.handleUpgrade(requisicao, socket, head, (cliente) => conexoes.emit("connection", cliente));
  });

  const enviar = (cliente, mensagem) => {
    if (cliente.readyState === WebSocket.OPEN) cliente.send(JSON.stringify(mensagem));
  };
  const transmitir = (mensagem) => {
    for (const cliente of conexoes.clients) enviar(cliente, mensagem);
  };

  conexoes.on("connection", (cliente) => {
    enviar(cliente, { tipo: "estado", estado });
    cliente.on("message", (dados, binario) => {
      let acao;
      try {
        if (binario) throw new Error("Envie uma mensagem JSON em texto.");
        acao = JSON.parse(dados.toString());
        if (!acao || typeof acao !== "object" || Array.isArray(acao)) throw new Error("A ação deve ser um objeto.");
        let registro;
        if (acao.tipo === "atualizar_vida") {
          const personagem = estado.personagens.find((p) => p.id === acao.personagemId);
          if (!personagem) throw new Error("Personagem não encontrado.");
          if (!Number.isSafeInteger(acao.valor) || Math.abs(acao.valor) > 10000) throw new Error("A alteração de vida deve ser um inteiro entre -10000 e 10000.");
          const anterior = personagem.vida;
          personagem.vida = Math.max(0, Math.min(personagem.vidaMaxima, anterior + acao.valor));
          registro = `${personagem.nome}: vida ${anterior} → ${personagem.vida}.`;
        } else if (acao.tipo === "rolagem_dado") {
          const autor = typeof acao.autor === "string" ? acao.autor.trim() : "";
          if (!autor || autor.length > 80) throw new Error("Informe um autor com até 80 caracteres.");
          if (!Number.isInteger(acao.resultado) || acao.resultado < 1 || acao.resultado > 20) throw new Error("O resultado do d20 deve estar entre 1 e 20.");
          estado.ultimaRolagem = { autor, resultado: acao.resultado };
          registro = `${autor} rolou ${acao.resultado} no d20.`;
        } else {
          throw new Error("Tipo de ação desconhecido.");
        }
        estado.historico.push(registro);
        if (estado.historico.length > 100) estado.historico.shift();
        transmitir({ tipo: "estado", estado });
      } catch (erro) {
        enviar(cliente, { tipo: "erro", mensagem: erro instanceof SyntaxError ? "JSON inválido." : erro.message });
      }
    });
    cliente.on("error", (erro) => console.error("Erro na conexão WebSocket:", erro.message));
  });
  return servidor;
}

if (require.main === module) {
  const servidor = criarServidor();
  servidor.on("error", (erro) => {
    console.error("Não foi possível iniciar o servidor:", erro.message);
    process.exitCode = 1;
  });
  servidor.listen(3000, "0.0.0.0", () => console.log("Mesa LAN disponível na porta 3000."));
}

module.exports = { criarServidor };
