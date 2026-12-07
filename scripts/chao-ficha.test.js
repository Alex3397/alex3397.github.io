const test = require("node:test");
const assert = require("node:assert/strict");
const chao = require("./chao-ficha.js");
const sincronizacao = require("./sincronizacao-fichas.js");
const inventario = require("./inventario-ficha.js");

const item = { nome: "Atadura", descricao: "Cura", categoria: "cura", empilhavel: true, peso: 0.2, largura: 1, altura: 1 };
const id = "11111111-1111-4111-8111-111111111111";
const ana = { id: "local:ana", nome: "Ana" };
const bia = { id: "local:bia", nome: "Bia" };

test("identidade do chão permanece no navegador e separa dispositivos", () => {
  const armazenamento = () => {
    const valores = new Map();
    return { getItem: (chave) => valores.get(chave) ?? null, setItem: (chave, valor) => valores.set(chave, valor) };
  };
  const primeiro = armazenamento();
  const segundo = armazenamento();
  const anaPrimeiro = chao.identidade("personagem", " Ana ", primeiro);
  assert.equal(anaPrimeiro.nome, "Ana");
  assert.equal(chao.identidade("personagem", "Ana", primeiro).id, anaPrimeiro.id);
  assert.notEqual(chao.identidade("personagem", "Ana", segundo).id, anaPrimeiro.id);
  assert.equal(chao.identidade("", "Ana", primeiro), null);
  assert.equal(chao.identidade("personagem", "Ana", primeiro, "imagens/personagens/ana.png").retrato, "imagens/personagens/ana.png");
  assert.equal(chao.identidade("personagem", "Ana", primeiro, "data:image/png;base64,AAAA").retrato, undefined);
});

function servidor() {
  let conteudo = null;
  let sha = null;
  let perderResposta = false;
  return {
    perderResposta: () => { perderResposta = true; },
    async buscar(url, opcoes) {
      if (opcoes.method === "GET") return conteudo === null ? { status: 404, ok: false }
        : { status: 200, ok: true, json: async () => ({ type: "file", sha, encoding: "base64", content: conteudo }) };
      const body = JSON.parse(opcoes.body);
      if ((body.sha || null) !== sha) return { status: 409, ok: false };
      const bytes = sincronizacao.bytesBase64(body.content);
      sha = await sincronizacao.hashGit(bytes);
      conteudo = body.content;
      if (perderResposta) {
        perderResposta = false;
        throw new TypeError("Conexão interrompida após a gravação");
      }
      return { status: 200, ok: true, json: async () => ({ content: { sha } }) };
    }
  };
}

test("publica, reserva e retira de forma idempotente mesmo se a resposta da gravação se perder", async () => {
  const api = servidor();
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  api.perderResposta();
  await motor.adicionar([item]);
  assert.equal((await motor.ler()).dados.itens.length, 1);
  await motor.reservar(id, ana);
  await motor.retirar(id, ana);
  await motor.retirar(id, ana);
  const entrada = (await motor.ler()).dados.itens[0];
  assert.equal(entrada.retirado, true);
  assert.equal(entrada.reservado.nome, "Ana");
});

test("recusa dados inválidos e impede retirar ou desmarcar a marcação de outro personagem", async () => {
  const api = servidor();
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  await motor.adicionar([item]);
  await motor.reservar(id, ana);
  await assert.rejects(motor.reservar(id, bia, true), /não marcou/);
  await assert.rejects(motor.retirar(id, bia), /não está marcado/);
  await motor.reservar(id, ana, true);
  await motor.reservar(id, bia);
  assert.equal((await motor.ler()).dados.itens[0].marcacoes[0].nome, "Bia");
  assert.equal(chao.valido({ versao: 1, itens: [{ id, item, reservado: null, retirado: true }] }), false);
  await assert.rejects(chao.criar({ buscar: api.buscar }).reservar(id, ana), /token/);
});

test("marcações simultâneas são preservadas e a disputa exige decisão do mestre", async () => {
  const api = servidor();
  const mestre = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  await mestre.adicionar([item]);
  let leituras = 0;
  let liberar;
  let escritas = Promise.resolve();
  const barreira = new Promise((resolve) => { liberar = resolve; });
  const buscar = async (url, opcoes) => {
    if (opcoes.method === "PUT") {
      const escrita = escritas.then(() => api.buscar(url, opcoes));
      escritas = escrita.then(() => undefined, () => undefined);
      return escrita;
    }
    const resposta = await api.buscar(url, opcoes);
    if (opcoes.method === "GET" && leituras < 2) {
      leituras++;
      if (leituras === 2) liberar();
      await barreira;
    }
    return resposta;
  };
  const jogador = () => chao.criar({ buscar, token: () => "teste" });
  const resultado = await Promise.allSettled([jogador().reservar(id, ana), jogador().reservar(id, bia)]);
  assert.equal(resultado.filter((r) => r.status === "fulfilled").length, 2);
  const itens = (await mestre.ler()).dados.itens;
  assert.equal(itens.length, 1);
  assert.deepEqual(new Set(itens[0].marcacoes.map((pessoa) => pessoa.id)), new Set([ana.id, bia.id]));
  await assert.rejects(mestre.retirar(id, ana), /mestre precisa decidir/);
  await mestre.decidir(id, bia.id);
  await assert.rejects(mestre.retirar(id, ana), /outro personagem/);
  await mestre.retirar(id, bia);
  assert.equal((await mestre.ler()).dados.itens[0].reservado.id, bia.id);
});

test("novas marcações anulam decisão anterior e mantêm versões legadas legíveis", async () => {
  const api = servidor();
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  await motor.adicionar([item]);
  assert.equal((await motor.ler()).dados.versao, 1);
  await motor.reservar(id, ana);
  await motor.decidir(id, ana.id);
  await motor.reservar(id, bia);
  const dados = (await motor.ler()).dados;
  assert.equal(dados.versao, 3);
  assert.equal(dados.itens[0].reservado, null);
  await assert.rejects(motor.retirar(id, ana), /mestre precisa decidir/);
});

test("adiciona novos objetos ao chão versão 3 e permite cancelar a escolha", async () => {
  const api = servidor();
  const ids = [id, "22222222-2222-4222-8222-222222222222"];
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => ids.shift() });
  await motor.adicionar([item]);
  await motor.reservar(id, ana);
  await motor.reservar(id, bia);
  await motor.decidir(id, bia.id);
  await motor.reservar(id, bia, true);
  await motor.adicionar([{ ...item, nome: "Outro" }]);
  const dados = (await motor.ler()).dados;
  assert.equal(dados.versao, 3);
  assert.equal(dados.itens[0].reservado, null);
  assert.deepEqual(dados.itens[1].marcacoes, []);
  await motor.retirar(id, ana);
});

test("o recebimento preserva o comprovante mesmo após remover o item e recusa falta de espaço", () => {
  const mochila = { nome: "Mochila", descricao: "", peso: 1, colunas: 1, linhas: 1, equipado: true, itens: [] };
  const dados = { mochila, rig: null };
  const resultado = inventario.receberDoChao(dados, { id, item });
  assert.equal(resultado.mochila.itens.length, 1);
  assert.deepEqual(resultado.recebimentosChao, [id]);
  const semItem = { ...resultado, mochila: { ...resultado.mochila, itens: [] } };
  assert.throws(() => inventario.receberDoChao(semItem, { id, item }), /já foi recebido/);
  assert.throws(() => inventario.receberDoChao({ ...dados, mochila: resultado.mochila },
    { id: "22222222-2222-4222-8222-222222222222", item }), /espaço/);
  assert.equal(dados.mochila.itens.length, 0);
});

test("publica e recolhe objetos físicos sem perder dados ou quebrar chão legado", async () => {
  const api = servidor();
  let sequencia = 0;
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste",
    gerarId: () => `${String(++sequencia).padStart(8, "0")}-1111-4111-8111-111111111111` });
  await motor.adicionar([item]);
  assert.equal((await motor.ler()).dados.versao, 1);
  const recursos = [
    { tipo: "arma", item: { nome: "Espada", dano: { dados: "1d6" }, peso: 2, largura: 1, altura: 3 } },
    { tipo: "armadura", item: { nome: "Elmo", reducaoDano: 5, slot: "cabeca", peso: 1, largura: 2, altura: 2 } },
    { tipo: "mochila", item: { nome: "Bolsa", descricao: "Viagem", peso: 1, colunas: 5, linhas: 5 } },
    { tipo: "rig", item: { nome: "Colete", descricao: "", peso: 2, colunas: 2, linhas: 3, armaduraEmbutida: true, reducaoDano: 6 } }
  ];
  await motor.adicionar(recursos);
  let { dados } = await motor.ler();
  assert.equal(dados.versao, 2);
  assert.equal(dados.itens.length, 5);
  let inventarioLocal = { mochila: { nome: "Mochila", descricao: "", peso: 1, colunas: 5, linhas: 5, equipado: true, itens: [] }, rig: null };
  for (const entrada of dados.itens.slice(1)) {
    await motor.reservar(entrada.id, ana);
    await motor.retirar(entrada.id, ana);
    inventarioLocal = inventario.receberDoChao(inventarioLocal, entrada);
  }
  assert.deepEqual(inventarioLocal.mochila.itens.map((entrada) => entrada.tipo), ["arma", "armadura", "mochila", "rig"]);
  assert.deepEqual(inventarioLocal.mochila.itens.slice(2).map(({ item }) => [item.largura, item.altura]), [[2, 2], [2, 2]]);
  assert.equal(inventarioLocal.mochila.itens[0].item.dano.dados, "1d6");
  assert.equal(inventario.valido(inventarioLocal), true);
  assert.throws(() => inventario.receberDoChao(inventarioLocal, dados.itens[1]), /já foi recebido/);
  await assert.rejects(motor.adicionar([{ tipo: "ritual", item: { nome: "Magia" } }]), /não pode ser enviado/);
  await assert.rejects(motor.adicionar([{ tipo: "rig", item: { ...recursos[3].item, itens: [item] } }]), /não pode ser enviado/);
  dados = (await motor.ler()).dados;
  assert.equal(dados.itens.length, 5);
});

test("recusa recolher objeto grande antes de retirá-lo do chão", () => {
  const dados = { mochila: { nome: "Bolsa", descricao: "", peso: 1, colunas: 1, linhas: 1, equipado: true, itens: [] }, rig: null };
  const colete = { nome: "Colete", descricao: "", peso: 2, colunas: 2, linhas: 3, armaduraEmbutida: true, reducaoDano: 6 };
  assert.throws(() => inventario.receberDoChao(dados, { id, tipo: "rig", item: colete }), /espaço/);
  assert.equal(dados.mochila.itens.length, 0);
});

test("recolhe itens permitidos no colete e respeita a posição escolhida", () => {
  const rig = { nome: "Colete", descricao: "", peso: 1, colunas: 2, linhas: 2, equipado: true,
    armaduraEmbutida: false, reducaoDano: 0, itens: [] };
  const dados = { mochila: null, rig };
  const recebido = inventario.receberDoChao(dados, { id, item }, "rig", { x: 1, y: 1, rotacao: false });
  assert.deepEqual([recebido.rig.itens[0].x, recebido.rig.itens[0].y], [1, 1]);
  assert.throws(() => inventario.receberDoChao(dados, { id, item: { ...item, categoria: "ferramenta" } }, "rig"), /aceita apenas/);
  assert.throws(() => inventario.receberDoChao(dados, { id, item }, "rig", { x: 2, y: 0, rotacao: false }), /espaço/);
});
