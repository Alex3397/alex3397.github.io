const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const { WebSocket } = require("ws");
const { JSDOM } = require("jsdom");
const { criarServidor } = require("../server.js");

function cliente(url) {
  const socket = new WebSocket(url);
  const fila = [];
  const espera = [];
  socket.on("message", (dados) => {
    const mensagem = JSON.parse(dados.toString());
    if (espera.length) espera.shift()(mensagem);
    else fila.push(mensagem);
  });
  return { socket, proxima: () => fila.length ? Promise.resolve(fila.shift()) : new Promise((resolve) => espera.push(resolve)) };
}

test("servidor LAN sincroniza clientes, valida ações e envia o estado a quem entra depois", async (t) => {
  const servidor = criarServidor();
  servidor.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  const porta = servidor.address().port;
  const url = `ws://127.0.0.1:${porta}`;
  const primeiro = cliente(url);
  const segundo = cliente(url);
  t.after(async () => {
    primeiro.socket.terminate();
    segundo.socket.terminate();
    await new Promise((resolve, reject) => servidor.close((erro) => erro ? reject(erro) : resolve()));
  });
  const pagina = await fetch(`http://127.0.0.1:${porta}/`);
  assert.equal(pagina.status, 200);
  assert.match(await pagina.text(), /Mesa LAN/);
  assert.equal((await primeiro.proxima()).estado.personagens[0].vida, 20);
  assert.equal((await segundo.proxima()).estado.personagens[0].vida, 20);

  primeiro.socket.send(JSON.stringify({ tipo: "atualizar_vida", personagemId: "p1", valor: -5 }));
  assert.equal((await primeiro.proxima()).estado.personagens[0].vida, 15);
  assert.equal((await segundo.proxima()).estado.personagens[0].vida, 15);
  segundo.socket.send(JSON.stringify({ tipo: "rolagem_dado", autor: "Jogador", resultado: 18 }));
  assert.equal((await primeiro.proxima()).estado.ultimaRolagem.resultado, 18);
  assert.equal((await segundo.proxima()).estado.historico.length, 2);

  primeiro.socket.send(JSON.stringify({ tipo: "atualizar_vida", personagemId: "p1", valor: "5" }));
  assert.equal((await primeiro.proxima()).tipo, "erro");
  primeiro.socket.send("{");
  assert.equal((await primeiro.proxima()).mensagem, "JSON inválido.");
  primeiro.socket.send(JSON.stringify({ tipo: "rolagem_dado", autor: "Jogador", resultado: 21 }));
  assert.equal((await primeiro.proxima()).tipo, "erro");
  const terceiro = cliente(url);
  t.after(() => terceiro.socket.terminate());
  const estado = (await terceiro.proxima()).estado;
  assert.equal(estado.personagens[0].vida, 15);
  assert.equal(estado.ultimaRolagem.autor, "Jogador");
  terceiro.socket.terminate();
});

test("interface envia ações e apresenta o estado e erros recebidos", () => {
  const pasta = path.join(__dirname, "..", "public");
  const dom = new JSDOM(fs.readFileSync(path.join(pasta, "index.html"), "utf8"), {
    url: "http://192.168.1.10:3000/", runScripts: "outside-only"
  });
  let conexao;
  class WebSocketFalso {
    static OPEN = 1;
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      this.eventos = {};
      this.enviadas = [];
      conexao = this;
    }
    addEventListener(tipo, funcao) { this.eventos[tipo] = funcao; }
    send(valor) { this.enviadas.push(JSON.parse(valor)); }
  }
  dom.window.WebSocket = WebSocketFalso;
  dom.window.eval(fs.readFileSync(path.join(pasta, "client.js"), "utf8"));
  assert.equal(conexao.url, "ws://192.168.1.10:3000");
  conexao.eventos.open();
  dom.window.document.getElementById("perder-vida").click();
  assert.equal(conexao.enviadas[0].valor, -5);
  conexao.eventos.message({ data: JSON.stringify({ tipo: "estado", estado: {
    personagens: [{ nome: "Guerreiro", vida: 15, vidaMaxima: 20 }],
    ultimaRolagem: { autor: "Guerreiro", resultado: 18 }, historico: ["Teste"]
  } }) });
  assert.match(dom.window.document.getElementById("personagens").textContent, /15\/20/);
  assert.match(dom.window.document.getElementById("ultima-rolagem").textContent, /18/);
  conexao.eventos.message({ data: JSON.stringify({ tipo: "erro", mensagem: "Ação inválida" }) });
  assert.equal(dom.window.document.getElementById("status").textContent, "Ação inválida");
  conexao.eventos.close();
  assert.equal(dom.window.document.getElementById("rolar").disabled, true);
  dom.window.close();
});
