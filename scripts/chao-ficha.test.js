const test = require("node:test");
const assert = require("node:assert/strict");
const chao = require("./chao-ficha.js");
const sincronizacao = require("./sincronizacao-fichas.js");
const inventario = require("./inventario-ficha.js");
const equipamentos = require("./equipamentos-ficha.js");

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

test("remove itens disponíveis individualmente e em lote sem apagar comprovantes", async () => {
  const api = servidor();
  const ids = [id, "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"];
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => ids.shift() });
  await motor.adicionar([{ ...item, preco: 10 }, item, item]);
  assert.equal((await motor.ler()).dados.itens[0].item.preco, undefined);
  const segundo = "22222222-2222-4222-8222-222222222222";
  const terceiro = "33333333-3333-4333-8333-333333333333";
  await motor.reservar(segundo, ana);
  await motor.retirar(segundo, ana);
  await motor.removerDisponiveis([id]);
  api.perderResposta();
  await motor.removerDisponiveis([segundo, terceiro]);
  const itens = (await motor.ler()).dados.itens;
  assert.equal(itens.length, 1);
  assert.equal(itens[0].id, segundo);
  assert.equal(itens[0].retirado, true);
  await assert.rejects(motor.removerDisponiveis([]), /válidos/);
});

test("publica marcações em lote numa única gravação e permite repetição após resposta perdida", async () => {
  const api = servidor();
  const segundo = "22222222-2222-4222-8222-222222222222";
  const ids = [id, segundo];
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => ids.shift() });
  await motor.adicionar([item, item]);
  await motor.reservar(segundo, bia);
  api.perderResposta();
  const resultado = await motor.reservarLote(ana, [{ id, marcar: true }, { id: segundo, marcar: true }]);
  assert.deepEqual(resultado.itens.map((entrada) => entrada.marcacoes.map((pessoa) => pessoa.id)), [[ana.id], [bia.id, ana.id]]);
  await motor.reservarLote(ana, [{ id, marcar: false }, { id: segundo, marcar: false }]);
  await motor.reservarLote(ana, [{ id, marcar: false }, { id: segundo, marcar: false }]);
  assert.deepEqual((await motor.ler()).dados.itens.map((entrada) => entrada.marcacoes.map((pessoa) => pessoa.id)), [[], [bia.id]]);
});

test("lote é atômico se um item tiver sido removido ou recolhido", async () => {
  const api = servidor();
  const segundo = "22222222-2222-4222-8222-222222222222";
  const ids = [id, segundo];
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => ids.shift() });
  await motor.adicionar([item, item]);
  await motor.removerDisponiveis([segundo]);
  await assert.rejects(motor.reservarLote(ana, [{ id, marcar: true }, { id: segundo, marcar: true }]), /não está mais disponível/);
  assert.equal(chao.marcacoes((await motor.ler()).dados.itens[0]).length, 0);
});

test("retira em lote os itens permitidos e preserva disputas e comprovantes em resposta perdida", async () => {
  const api = servidor();
  const segundo = "22222222-2222-4222-8222-222222222222";
  const terceiro = "33333333-3333-4333-8333-333333333333";
  const ids = [id, segundo, terceiro];
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => ids.shift() });
  await motor.adicionar([item, item, item]);
  await motor.reservarLote(ana, [id, segundo, terceiro].map((id) => ({ id, marcar: true })));
  await motor.reservar(segundo, bia);
  await motor.removerDisponiveis([terceiro]);
  api.perderResposta();
  const resultado = await motor.retirarLote([id, segundo, terceiro], ana);
  assert.equal(resultado.dados.itens.find((entrada) => entrada.id === id).reservado.id, ana.id);
  assert.equal(resultado.dados.itens.find((entrada) => entrada.id === id).retirado, true);
  assert.equal(resultado.dados.itens.find((entrada) => entrada.id === segundo).retirado, false);
  assert.deepEqual(resultado.recusados.map((entrada) => entrada.id), [segundo, terceiro]);
  assert.match(resultado.recusados[0].motivo, /mestre/);
  const repeticao = await motor.retirarLote([id], ana);
  assert.equal(repeticao.dados.itens.filter((entrada) => entrada.retirado).length, 1);
  assert.deepEqual(repeticao.recusados, []);
  await assert.rejects(motor.retirarLote([id, id], ana), /inválida/);
});

test("retirada em lote reavalia disputas concorrentes antes de gravar", async () => {
  const api = servidor();
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  await motor.adicionar([item]);
  await motor.reservar(id, ana);
  let concorrer = true;
  const jogador = chao.criar({ token: () => "teste", buscar: async (url, opcoes) => {
    if (opcoes.method === "PUT" && concorrer) {
      concorrer = false;
      await motor.reservar(id, bia);
    }
    return api.buscar(url, opcoes);
  } });
  const resultado = await jogador.retirarLote([id], ana);
  assert.match(resultado.recusados[0].motivo, /mestre/);
  assert.equal((await motor.ler()).dados.itens[0].retirado, false);
});

test("limpeza concorrente preserva itens novos e item recolhido antes da gravação", async () => {
  const api = servidor();
  const ids = [id, "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"];
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => ids.shift() });
  await motor.adicionar([item, item]);
  await motor.reservar(id, ana);
  let concorrencia = true;
  const buscar = async (url, opcoes) => {
    if (opcoes.method === "PUT" && concorrencia) {
      concorrencia = false;
      await motor.retirar(id, ana);
      await motor.adicionar([{ ...item, nome: "Novo" }]);
    }
    return api.buscar(url, opcoes);
  };
  const limpeza = chao.criar({ buscar, token: () => "teste" });
  await limpeza.removerDisponiveis([id, "22222222-2222-4222-8222-222222222222"]);
  const itens = (await motor.ler()).dados.itens;
  assert.deepEqual(itens.map((entrada) => [entrada.id, entrada.retirado]), [
    [id, true], ["33333333-3333-4333-8333-333333333333", false]
  ]);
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
    { id: "22222222-2222-4222-8222-222222222222", item: { ...item, nome: "Outro" } }), /espaço/);
  assert.equal(dados.mochila.itens.length, 0);
});

test("itens empilháveis iguais do chão somam na mesma pilha da mochila", () => {
  const dados = { mochila: { nome: "Mochila", descricao: "", peso: 1, colunas: 1, linhas: 1, equipado: true, itens: [] }, rig: null };
  const segundo = "22222222-2222-4222-8222-222222222222";
  const um = inventario.receberDoChao(dados, { id, item, quantidade: 2 });
  const dois = inventario.receberDoChao(um, { id: segundo, item, quantidade: 3 });
  assert.equal(dois.mochila.itens.length, 1);
  assert.equal(dois.mochila.itens[0].quantidade, 5);
  assert.deepEqual(dois.recebimentosChao, [id, segundo]);
  assert.equal(inventario.valido(dois), true);
  const naoEmpilha = { ...item, empilhavel: false };
  const grande = { ...dados, mochila: { ...dados.mochila, colunas: 2 } };
  const a = inventario.receberDoChao(grande, { id, item: naoEmpilha });
  assert.equal(inventario.receberDoChao(a, { id: segundo, item: naoEmpilha }).mochila.itens.length, 2);
});

test("transferir um item empilhável soma à pilha do destino", () => {
  const caixa = (itens) => ({ nome: "C", descricao: "", peso: 0, colunas: 2, linhas: 2, equipado: true, itens });
  const entrada = (quantidade) => ({ tipo: "item", item: { ...item, peso: 0.2 }, quantidade, x: 0, y: 0, rotacao: false });
  const dados = { mochila: { ...caixa([entrada(2)]), peso: 1 }, bolsos: caixa([entrada(1)]), rig: null };
  dados.bolsos.peso = 0;
  const novo = inventario.transferir(dados, "mochila", "bolsos", 0);
  assert.equal(novo.bolsos.itens.length, 1);
  assert.equal(novo.bolsos.itens[0].quantidade, 3);
  assert.equal(novo.mochila.itens.length, 0);
});

test("recolhe itens do chão nos bolsos de ficha legada e impede excesso", () => {
  const legado = { mochila: null, rig: null };
  const recebido = inventario.receberDoChao(legado, { id, item: { ...item, largura: 2, altura: 2 } }, "bolsos");
  assert.equal(recebido.bolsos.itens.length, 1);
  assert.equal(recebido.mochila, null);
  assert.throws(() => inventario.receberDoChao(recebido,
    { id: "22222222-2222-4222-8222-222222222222", item: { ...item, nome: "Outro" } }, "bolsos"), /espaço/);
  assert.deepEqual(recebido.recebimentosChao, [id]);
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

test("equipa contêiner do chão sem sobrescrever outro e respeita armadura do tronco", () => {
  const mochila = { id, tipo: "mochila", item: { nome: "Bolsa", descricao: "", peso: 1, colunas: 2, linhas: 2 } };
  const vazio = { mochila: null, rig: null };
  const recebido = inventario.equiparDoChao(vazio, mochila, equipamentos.vazio());
  assert.equal(recebido.mochila.equipado, true);
  assert.deepEqual(recebido.mochila.itens, []);
  assert.deepEqual(recebido.recebimentosChao, [id]);
  assert.throws(() => inventario.equiparDoChao(recebido, mochila, equipamentos.vazio()), /já foi recebido/);
  assert.throws(() => inventario.equiparDoChao({ ...vazio, mochila: { ...recebido.mochila, equipado: false } }, mochila, equipamentos.vazio()), /já existe/i);
  const rig = { id, tipo: "rig", item: { nome: "Colete", descricao: "", peso: 1, colunas: 2, linhas: 2, armaduraEmbutida: true, reducaoDano: 3 } };
  const ativos = { ...equipamentos.vazio(), armaduras: [{ nome: "Cota", reducaoDano: 3 }], armaduraEquipada: 0 };
  assert.throws(() => inventario.equiparDoChao(vazio, rig, ativos), /armadura do tronco/);
  assert.equal(inventario.equiparDoChao(vazio, rig, equipamentos.vazio()).rig.equipado, true);
  assert.equal(vazio.rig, null);
});

test("pergaminho de ritual vai ao chão e usar ou aprender consome o pergaminho", async () => {
  const ritual = { nome: "Mãos Sepulcrais", custo: 3, descricao: "x", isDano: true, isCura: false, quantidadeDadosDano: 3, quantidadeDadosCura: 0, tipoDados: "d12", tipoDadosCura: "", bonusArmadura: 0, bonusDano: 0, bonusCura: 0, efeito: "", duracao: "", persistente: false };
  const pergaminho = { nome: "Pergaminho: Mãos Sepulcrais", descricao: "", peso: 0.1, largura: 1, altura: 1, ritual };
  assert.equal(inventario.itemChaoValido("pergaminho", pergaminho), true);
  assert.equal(inventario.itemChaoValido("pergaminho", { ...pergaminho, ritual: { ...ritual, nome: "" } }), false);
  assert.equal(inventario.itemChaoValido("pergaminho", { ...pergaminho, ritual: undefined }), false);
  const api = servidor();
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  await motor.adicionar([{ tipo: "pergaminho", item: pergaminho }]);
  const entrada = (await motor.ler()).dados.itens[0];
  const dados = { mochila: { nome: "Mochila", descricao: "", peso: 1, colunas: 2, linhas: 2, equipado: true, itens: [] }, rig: null };
  const comPergaminho = inventario.receberDoChao(dados, entrada);
  assert.equal(inventario.valido(comPergaminho), true);
  const usado = inventario.usarPergaminho(comPergaminho, "mochila", 0);
  assert.equal(usado.ritual.nome, "Mãos Sepulcrais");
  assert.equal(usado.inventario.mochila.itens.length, 0);
  const ativos = equipamentos.vazio();
  const aprendido = inventario.aprenderPergaminho(comPergaminho, ativos, "mochila", 0);
  assert.deepEqual(aprendido.equipamentos.rituais.map((r) => r.nome), ["Mãos Sepulcrais"]);
  assert.equal(aprendido.inventario.mochila.itens.length, 0);
  assert.throws(() => inventario.aprenderPergaminho(comPergaminho, aprendido.equipamentos, "mochila", 0), /já conhece/);
  assert.equal(comPergaminho.mochila.itens.length, 1);
});

test("custo de aprender pergaminho é 10x o de uso, reduzido pela análise até o custo de uso", () => {
  const r = { custo: 3 };
  assert.equal(require("./inventario-ficha.js").custoUsarPergaminho(r), 3);
  assert.equal(require("./inventario-ficha.js").custoAprenderPergaminho(r), 30);
  assert.equal(require("./inventario-ficha.js").custoAprenderPergaminho(r, 12), 18);
  assert.equal(require("./inventario-ficha.js").custoAprenderPergaminho(r, 99), 3);
});

test("análise do pergaminho salva o custo e reduz cumulativamente", async () => {
  const ritual = { nome: "R", custo: 3, descricao: "x", isDano: false, isCura: false, quantidadeDadosDano: 0, quantidadeDadosCura: 0, tipoDados: "d6", tipoDadosCura: "", bonusArmadura: 0, bonusDano: 0, bonusCura: 0, efeito: "", duracao: "", persistente: false };
  const api = servidor();
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  await motor.adicionar([{ tipo: "pergaminho", item: { nome: "P", descricao: "", peso: 0.1, largura: 1, altura: 1, ritual } }]);
  const entrada = (await motor.ler()).dados.itens[0];
  const dados = { mochila: { nome: "Mochila", descricao: "", peso: 1, colunas: 2, linhas: 2, equipado: true, itens: [] }, rig: null };
  const inv = inventario.receberDoChao(dados, entrada);
  const a = inventario.analisarPergaminho(inv, "mochila", 0, 12);
  assert.equal(a.custoAprender, 18);
  assert.equal(inventario.valido(a.inventario), true);
  const b = inventario.analisarPergaminho(a.inventario, "mochila", 0, 20);
  assert.equal(b.custoAprender, 3);
  assert.equal(inventario.custoAprenderAtual(b.inventario.mochila.itens[0].item), 3);
  assert.equal(inv.mochila.itens[0].item.custoAprender, undefined);
});

test("falha na análise (total < 12) rola 1d12 por PD de custo do ritual", () => {
  const inv = require("./inventario-ficha.js");
  const r = { custo: 3 };
  const seq = [0, 0.5, 0.99];
  const falha = inv.sanidadeAnalise(r, 11, () => seq.shift());
  assert.deepEqual(falha, { falhou: true, dados: [1, 7, 12], dano: 20 });
  assert.deepEqual(inv.sanidadeAnalise(r, 12), { falhou: false, dados: [], dano: 0 });
});

test("ponta a ponta: loot de ritual vai ao chão, é retirado, analisado e aprendido pela ficha", async () => {
  const catalogo = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "rpg", "solo", "loot-catalogo.json"), "utf8"));
  const achado = catalogo.find((i) => i.tipo === "ritual" && i.recurso);
  const api = servidor();
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  await motor.adicionar([{ tipo: achado.recurso.tipo, item: achado.recurso.item }]);
  await motor.reservar(id, ana);
  const retirada = (await motor.retirar(id, ana)).itens.find((e) => e.id === id);
  const dados = { mochila: { nome: "Mochila", descricao: "", peso: 1, colunas: 4, linhas: 4, equipado: true, itens: [] }, rig: null };
  let ficha = inventario.receberDoChao(dados, retirada);
  assert.equal(ficha.mochila.itens[0].tipo, "pergaminho");
  const uso = inventario.custoUsarPergaminho(achado.recurso.item.ritual);
  assert.equal(inventario.custoAprenderAtual(ficha.mochila.itens[0].item), uso * 10);
  // duas análises acumulam e não passam do custo de uso
  ficha = inventario.analisarPergaminho(ficha, "mochila", 0, 5).inventario;
  const segunda = inventario.analisarPergaminho(ficha, "mochila", 0, 5);
  assert.equal(segunda.custoAprender, Math.max(uso, uso * 10 - 10));
  const falha = inventario.sanidadeAnalise(achado.recurso.item.ritual, 11, () => 0);
  assert.equal(falha.dano, uso);
  const aprendido = inventario.aprenderPergaminho(segunda.inventario, equipamentos.vazio(), "mochila", 0);
  assert.equal(aprendido.equipamentos.rituais[0].nome, achado.nome);
  assert.equal(aprendido.inventario.mochila.itens.length, 0);
  assert.throws(() => inventario.receberDoChao(ficha, retirada), /já foi recebido/);
});

test("descartar a recuperação devolve o item retirado ao chão e só vale para quem o reservou", async () => {
  const api = servidor();
  const motor = chao.criar({ buscar: api.buscar, token: () => "teste", gerarId: () => id });
  await motor.adicionar([item]);
  await motor.reservar(id, ana);
  await motor.retirar(id, ana);
  await assert.rejects(() => motor.descartarRetirada(id, bia), /recuperação pendente/);
  await motor.descartarRetirada(id, ana);
  const entrada = (await motor.ler()).dados.itens[0];
  assert.equal(entrada.retirado, false);
  assert.equal(entrada.reservado, null);
  assert.deepEqual(entrada.marcacoes, []);
  await motor.reservar(id, bia);
  await motor.retirar(id, bia);
});
