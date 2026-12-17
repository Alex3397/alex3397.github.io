const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash, webcrypto } = require("node:crypto");
const sincronizacao = require("./sincronizacao-fichas.js");
const equipamentos = require("./equipamentos-ficha.js");
const { compararDadosSincronizacao } = require("./interface-sincronizacao.js");

if (!globalThis.crypto) globalThis.crypto = webcrypto;

function ambiente() {
  const dados = new Map();
  const arquivos = new Map();
  const requisicoes = [];
  let confirmar = true;
  let escolha = "local";
  let falharPut = false;
  let antesDoPut;
  let antesDaEscolha;
  let numero = 0;
  const armazenamento = {
    async ler(id) { return structuredClone(dados.get(id)); },
    async salvar(id, valor) { dados.set(id, structuredClone(valor)); },
    novoId() { return `local-${String(++numero).padStart(32, "0")}`; },
    async escolherVersaoRemota(id, novoId, ficha, meta, anterior) {
      dados.set(novoId, structuredClone(ficha));
      dados.set(`sincronizacao:${novoId}`, structuredClone(meta));
      dados.set(`sincronizacao:${id}`, { ...structuredClone(anterior), ativo: false });
    },
    async substituirVersaoRemota(id, anterior, ficha, meta) {
      if (JSON.stringify(dados.get(id)) !== JSON.stringify(anterior)) throw new Error("A ficha local mudou durante a escolha");
      const historico = dados.get(`backups-progressao:${id}`) || [];
      dados.set(`backups-progressao:${id}`, [...historico, { ficha: structuredClone(anterior) }]);
      dados.set(id, structuredClone(ficha));
      dados.set(`sincronizacao:${id}`, structuredClone(meta));
    }
  };
  const shaGit = (bytes) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  function definirArquivo(caminho, bytes) {
    bytes = Buffer.from(bytes);
    const sha = shaGit(bytes);
    arquivos.set(caminho, { bytes, sha });
    return sha;
  }
  async function buscar(url, opcoes) {
    requisicoes.push({ url, opcoes });
    const caminho = decodeURIComponent(new URL(url).pathname.split("/contents/")[1] || "");
    if (url.includes("/git/blobs/")) {
      const sha = url.split("/").pop();
      const arquivo = [...arquivos.values()].find((item) => item.sha === sha);
      return Response.json({ encoding: "base64", content: arquivo.bytes.toString("base64") });
    }
    if (opcoes.method === "PUT") {
      if (antesDoPut) await antesDoPut(caminho);
      if (falharPut) return new Response("", { status: 503 });
      const corpo = JSON.parse(opcoes.body);
      const anterior = arquivos.get(caminho);
      if ((anterior && anterior.sha !== corpo.sha) || (!anterior && corpo.sha)) return new Response("", { status: 409 });
      const sha = definirArquivo(caminho, Buffer.from(corpo.content, "base64"));
      return Response.json({ content: { sha } });
    }
    if (opcoes.method === "DELETE") {
      const corpo = JSON.parse(opcoes.body);
      if (arquivos.get(caminho)?.sha !== corpo.sha) return new Response("", { status: 409 });
      arquivos.delete(caminho);
      return Response.json({ content: null, commit: { sha: "a".repeat(40) } });
    }
    if (/^rpg\/equipamentos\/(?:Itens|Armas|Armaduras(?:\/(?:Capacetes|Pernas|Coletes))?|Rituais|Habilidades|Mochilas|Rigs)$/.test(caminho)) {
      const prefixo = `${caminho}/`;
      const entradas = new Map();
      for (const nome of arquivos.keys()) {
        if (!nome.startsWith(prefixo)) continue;
        const partes = nome.slice(prefixo.length).split("/");
        entradas.set(partes[0], { type: partes.length > 1 ? "dir" : "file", name: partes[0] });
      }
      return Response.json([...entradas.values()]);
    }
    const arquivo = arquivos.get(caminho);
    return arquivo ? Response.json({ type: "file", sha: arquivo.sha }) : new Response("", { status: 404 });
  }
  const avisos = [];
  const motivos = [];
  const motor = sincronizacao.criar({
    armazenamento, buscar, token: () => "token-de-teste",
    escolher: async (conflito) => { motivos.push(conflito.motivo); if (antesDaEscolha) await antesDaEscolha(); return escolha; },
    confirmarNova: async () => confirmar,
    converterPng: async (retrato) => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, ...Buffer.from(retrato)]),
    validar: (ficha) => Boolean(ficha && ficha.identificacao), equipamentos,
    avisar: (mensagem) => avisos.push(mensagem),
    locks: { request: async (_nome, funcao) => funcao() }
  });
  return {
    armazenamento, dados, arquivos, requisicoes, avisos, motivos, motor, definirArquivo,
    confirmar: (valor) => { confirmar = valor; },
    escolher: (valor) => { escolha = valor; },
    falhar: (valor) => { falharPut = valor; },
    antesDoPut: (funcao) => { antesDoPut = funcao; },
    antesDaEscolha: (funcao) => { antesDaEscolha = funcao; }
  };
}

const id = "local-11111111111111111111111111111111";
const ficha = () => ({ identificacao: { nome: "Heroína", nivel: "1" }, retrato: "data:image/png;base64,AAAA", origemRepositorio: null });
const destino = `rpg/personagens/ficha-heroina-${id.slice(6)}.json`;

test("sincroniza novamente o retrato alterado e atualiza o caminho na ficha", async () => {
  const a = ambiente();
  const dados = ficha();
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id, true);
  const primeiro = JSON.parse(a.arquivos.get(destino).bytes.toString()).retrato;
  assert.ok(a.arquivos.has(`rpg/${primeiro}`));
  dados.retrato = "data:image/png;base64,BBBB";
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id);
  const segundo = JSON.parse(a.arquivos.get(destino).bytes.toString()).retrato;
  assert.notEqual(segundo, primeiro);
  assert.ok(a.arquivos.has(`rpg/${segundo}`));
});

test("renomeia o retrato ao mudar o nome sem apagar a imagem anterior", async () => {
  const a = ambiente();
  const dados = ficha();
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id, true);
  const anterior = JSON.parse(a.arquivos.get(destino).bytes).retrato;
  dados.identificacao.nome = "Nova Heroína";
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id);
  const atual = JSON.parse(a.arquivos.get(destino).bytes).retrato;
  assert.match(atual, /^imagens\/personagens\/nova-heroina-[a-f0-9]{64}\.png$/);
  assert.ok(a.arquivos.has(`rpg/${anterior}`));
  assert.ok(a.arquivos.has(`rpg/${atual}`));
});

test("migra referência antiga sincronizada sem alterar nem apagar o retrato original", async () => {
  const a = ambiente();
  const antigo = "imagens/npcs/retrato-antigo.png";
  a.definirArquivo(`rpg/${antigo}`, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]));
  const dados = { ...ficha(), tipoFicha: "npc", retrato: antigo };
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id, true);
  const caminho = `rpg/npcs/ficha-heroina-${id.slice(6)}.json`;
  const anterior = JSON.parse(a.arquivos.get(caminho).bytes);
  anterior.retrato = antigo;
  const meta = await a.armazenamento.ler(`sincronizacao:${id}`);
  meta.sha = a.definirArquivo(caminho, JSON.stringify(anterior));
  meta.retratos = 1;
  await a.armazenamento.salvar(`sincronizacao:${id}`, meta);
  await a.motor.executar(id);
  const atual = JSON.parse(a.arquivos.get(caminho).bytes);
  assert.match(atual.retrato, /^imagens\/npcs\/heroina-[a-f0-9]{64}\.png$/);
  assert.ok(a.arquivos.has(`rpg/${antigo}`));
  assert.equal((await a.armazenamento.ler(id)).retrato, antigo);
});

test("publica imagem de catálogo por conteúdo e reutiliza arquivo existente", async () => {
  const a = ambiente();
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const caminho = await a.motor.publicarImagemCatalogo(bytes, "image/png");
  assert.match(caminho, /^imagens\/itens\/catalogo\/recurso-[a-f0-9]{64}\.png$/);
  assert.deepEqual([...a.arquivos.get(`rpg/${caminho}`).bytes], [...bytes]);
  assert.equal(await a.motor.publicarImagemCatalogo(bytes, "image/png"), caminho);
  assert.equal(a.requisicoes.filter((req) => req.opcoes.method === "PUT").length, 1);
  await assert.rejects(a.motor.publicarImagemCatalogo(bytes, "image/svg+xml"), /imagem/);
});

test("criação de recurso não substitui nem reaproveita um arquivo existente", async () => {
  const a = ambiente();
  const item = { nome: "Atadura", descricao: "Cura" };
  await a.motor.publicarItemCatalogo("Itens", item, () => true, { somenteCriar: true });
  await assert.rejects(a.motor.publicarItemCatalogo("Itens", item, () => true, { somenteCriar: true }), /Já existe/);
});

test("publicações removem preços legados sem alterar os outros dados ou a cópia local", async () => {
  const a = ambiente();
  const dados = ficha();
  dados.equipamentos = { ...equipamentos.vazio(), armas: [
    { nome: "Espada", descricao: "Antiga", dano: { dados: "1d6", tipo: "", bonus: 0 }, peso: 2, preco: "antigo" }
  ] };
  assert.equal(equipamentos.valido(dados.equipamentos), true);
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id, true);
  assert.equal(JSON.parse(a.arquivos.get(destino).bytes.toString()).equipamentos.armas[0].preco, undefined);
  const publicada = JSON.parse(a.arquivos.get("rpg/equipamentos/Armas/espada.json").bytes.toString());
  assert.equal(publicada.preco, undefined);
  assert.equal(publicada.descricao, "Antiga");
  assert.equal((await a.armazenamento.ler(id)).equipamentos.armas[0].preco, "antigo");

  const caminho = "rpg/equipamentos/Itens/atadura.json";
  const anterior = { nome: "Atadura", descricao: "Cura", preco: 10 };
  a.definirArquivo(caminho, Buffer.from(JSON.stringify(anterior)));
  await a.motor.atualizarItemCatalogo("Itens", "Itens/atadura.json", anterior, { ...anterior, descricao: "Nova" }, () => true);
  assert.deepEqual(JSON.parse(a.arquivos.get(caminho).bytes.toString()), { nome: "Atadura", descricao: "Nova" });
});

test("sincronização preserva peças modulares, colete, posições e recebimentos na ficha publicada", async () => {
  const a = ambiente();
  const dados = ficha();
  dados.inventario = {
    mochila: null,
    bolsos: { nome: "Bolsos", descricao: "Espaço das roupas.", peso: 0, colunas: 2, linhas: 2, equipado: true,
      itens: [{ tipo: "item", item: { nome: "Lanterna", descricao: "Luz", categoria: "ferramenta", empilhavel: false, largura: 1, altura: 1, peso: 0.3 },
        quantidade: 1, x: 0, y: 0, rotacao: false }] },
    rig: { nome: "Colete", descricao: "", peso: 1, colunas: 2, linhas: 3, equipado: true,
      armaduraEmbutida: true, reducaoDano: 25, categoriaPeso: "pesada", bonusPericias: 0, penalidades: ["Tarkov (informativo): giro -2%"],
      itens: [{ tipo: "item", item: { nome: "Atadura", descricao: "Cura", categoria: "cura", empilhavel: true, largura: 1, altura: 1, peso: 0.2 },
        quantidade: 1, x: 1, y: 2, rotacao: false }] },
    recebimentosChao: ["11111111-1111-4111-8111-111111111111"]
  };
  dados.equipamentos = equipamentos.definirSelecao({ ...equipamentos.vazio(), armaduras: [
    { nome: "Elmo", slot: "cabeca", reducaoDano: 3, categoriaPeso: "leve", bonusPericias: 2, peso: 1 }
  ] }, { cabeca: 0, tronco: null, pernas: null });
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id, true);
  const publicado = JSON.parse(a.arquivos.get(destino).bytes.toString());
  assert.deepEqual(publicado.inventario, dados.inventario);
  assert.deepEqual(publicado.equipamentos, dados.equipamentos);
  const colete = JSON.parse(a.arquivos.get("rpg/equipamentos/Rigs/colete.json").bytes.toString());
  assert.equal(colete.reducaoDano, 25);
  assert.equal(colete.categoriaPeso, "pesada");
  assert.equal(colete.bonusPericias, 0);
  assert.deepEqual(colete.penalidades, dados.inventario.rig.penalidades);
  assert.equal("itens" in colete, false);
  assert.equal("equipado" in colete, false);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Itens/atadura.json").bytes.toString()).nome, "Atadura");
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Itens/lanterna.json").bytes.toString()).nome, "Lanterna");
  assert.equal(a.arquivos.has("rpg/equipamentos/Mochilas/bolsos.json"), false);
});

test("sincroniza contêiner equipado e equipamentos guardados sem publicar posições ou contêiner desequipado", async () => {
  const a = ambiente();
  const dados = ficha();
  dados.equipamentos = { ...equipamentos.vazio(), armas: [{ nome: "Espada", bonus: "1", dano: "1d6" }] };
  dados.inventario = {
    mochila: { nome: "Bolsa", descricao: "Viagem", peso: 1, colunas: 2, linhas: 2, equipado: true,
      itens: [{ tipo: "arma", item: { nome: "Adaga", bonus: "0", dano: "1d4", peso: 1, largura: 1, altura: 1 },
        quantidade: 1, x: 1, y: 1, rotacao: false }] },
    rig: { nome: "Colete guardado", descricao: "", peso: 1, colunas: 2, linhas: 2, equipado: false,
      armaduraEmbutida: false, reducaoDano: 0, itens: [] }
  };
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id, true);
  for (const caminho of ["Armas/espada.json", "Armas/adaga.json", "Mochilas/bolsa.json"]) {
    assert.ok(a.arquivos.has(`rpg/equipamentos/${caminho}`), caminho);
  }
  assert.equal(a.arquivos.has("rpg/equipamentos/Rigs/colete_guardado.json"), false);
  const mochila = JSON.parse(a.arquivos.get("rpg/equipamentos/Mochilas/bolsa.json").bytes.toString());
  assert.equal("itens" in mochila, false);
  assert.equal("equipado" in mochila, false);
});

test("item legado incompleto impede publicação antes de qualquer escrita", async () => {
  const a = ambiente();
  const dados = ficha();
  dados.inventario = {
    mochila: { nome: "Bolsa", descricao: "", peso: 1, colunas: 2, linhas: 2, equipado: true,
      itens: [{ tipo: "item", item: { nome: "Atadura", categoria: "cura", largura: 1, altura: 1, peso: 1 },
        quantidade: 1, x: 0, y: 0, rotacao: false }] },
    rig: null
  };
  await a.armazenamento.salvar(id, dados);
  await assert.rejects(a.motor.executar(id, true), /item "Atadura".*revise seus campos/);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, 0);
});

test("sincroniza também contêineres recolhidos e guardados na mochila", async () => {
  const a = ambiente();
  const dados = ficha();
  dados.inventario = {
    mochila: { nome: "Mochila equipada", descricao: "", peso: 1, colunas: 4, linhas: 2, equipado: true,
      itens: [
        { tipo: "mochila", item: { nome: "Bolsa recolhida", descricao: "", peso: 1, colunas: 4, linhas: 4, largura: 2, altura: 2 },
          quantidade: 1, x: 0, y: 0, rotacao: false },
        { tipo: "rig", item: { nome: "Colete recolhido", descricao: "", peso: 2, colunas: 2, linhas: 3, largura: 2, altura: 2,
          armaduraEmbutida: true, reducaoDano: 6 }, quantidade: 1, x: 2, y: 0, rotacao: false }
      ] },
    rig: null
  };
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id, true);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Mochilas/bolsa_recolhida.json").bytes).colunas, 4);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Rigs/colete_recolhido.json").bytes).reducaoDano, 6);
  assert.deepEqual(JSON.parse(a.arquivos.get(destino).bytes).inventario, dados.inventario);
});

test("não cria colisão ao guardar um exemplar do mesmo modelo de mochila equipada", () => {
  const modelo = { nome: "Bolsa", descricao: "", peso: 1, colunas: 4, linhas: 4 };
  const dados = { inventario: {
    mochila: { ...modelo, equipado: true, itens: [
      { tipo: "mochila", item: { linhas: 4, colunas: 4, nome: "Bolsa", peso: 1, descricao: "", largura: 2, altura: 2 },
        quantidade: 1, x: 0, y: 0, rotacao: false }
    ] }, rig: null
  } };
  const catalogo = sincronizacao.prepararCatalogo(dados, equipamentos);
  assert.equal(catalogo.itens.filter((entrada) => entrada.pasta === "Mochilas").length, 1);
});

test("publicação do mestre confirma substituição e preserva alterações simultâneas", async () => {
  const a = ambiente();
  const caminho = "rpg/equipamentos/Itens/atadura.json";
  await a.motor.publicarItemCatalogo("Itens", { nome: "Atadura", descricao: "Primeira versão" }, () => {
    throw new Error("Não deve pedir confirmação para um arquivo novo");
  });
  const anterior = a.arquivos.get(caminho).sha;
  await assert.rejects(a.motor.publicarItemCatalogo("Itens", { nome: "Atadura", descricao: "Outra versão" }, () => false), /cancelada/);
  assert.equal(a.arquivos.get(caminho).sha, anterior);
  a.antesDoPut(() => a.definirArquivo(caminho, Buffer.from("alteração simultânea")));
  await assert.rejects(a.motor.publicarItemCatalogo("Itens", { nome: "Atadura", descricao: "Outra versão" }, () => true), /HTTP 409/);
  assert.equal(a.arquivos.get(caminho).bytes.toString(), "alteração simultânea");
});

test("edição do catálogo preserva o caminho original mesmo ao alterar o nome", async () => {
  const a = ambiente();
  const caminho = "rpg/equipamentos/Armaduras/Capacetes/elmo.json";
  const anterior = { nome: "Elmo", peso: 1 };
  a.definirArquivo(caminho, Buffer.from(JSON.stringify(anterior)));
  const atualizado = { nome: "Elmo novo", peso: 2 };
  let confirmado;
  await a.motor.atualizarItemCatalogo("Armaduras", "Armaduras/Capacetes/elmo.json", anterior, atualizado, (arquivo) => {
    confirmado = arquivo;
    return true;
  });
  assert.equal(confirmado, caminho);
  assert.deepEqual(JSON.parse(a.arquivos.get(caminho).bytes.toString()), atualizado);
  assert.equal(a.arquivos.size, 1);
});

test("edição do catálogo recusa versões antigas, cancelamento e gravação concorrente", async () => {
  const a = ambiente();
  const caminho = "rpg/equipamentos/Mochilas/bolsa.json";
  const anterior = { nome: "Bolsa", peso: 1 };
  const atualizado = { nome: "Bolsa", peso: 2 };
  a.definirArquivo(caminho, Buffer.from(JSON.stringify({ nome: "Bolsa", peso: 3 })));
  await assert.rejects(a.motor.atualizarItemCatalogo("Mochilas", "Mochilas/bolsa.json", anterior, atualizado, () => true), /mudou no GitHub/);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, 0);
  a.definirArquivo(caminho, Buffer.from(JSON.stringify(anterior)));
  await assert.rejects(a.motor.atualizarItemCatalogo("Mochilas", "Mochilas/bolsa.json", anterior, atualizado, () => false), /cancelada/);
  a.antesDoPut(() => a.definirArquivo(caminho, Buffer.from("alteração simultânea")));
  await assert.rejects(a.motor.atualizarItemCatalogo("Mochilas", "Mochilas/bolsa.json", anterior, atualizado, () => true), /HTTP 409/);
  assert.equal(a.arquivos.get(caminho).bytes.toString(), "alteração simultânea");
});

test("remoção do catálogo exige confirmação e preserva alterações concorrentes", async () => {
  const a = ambiente();
  const caminho = "rpg/equipamentos/Armaduras/Capacetes/elmo.json";
  const origem = "Armaduras/Capacetes/elmo.json";
  const anterior = { nome: "Elmo", peso: 1 };
  a.definirArquivo(caminho, Buffer.from(JSON.stringify(anterior)));
  await assert.rejects(a.motor.removerItemCatalogo("Armaduras", origem, anterior, () => false), /cancelada/);
  assert.ok(a.arquivos.has(caminho));
  await assert.rejects(a.motor.removerItemCatalogo("Armaduras", origem, { ...anterior, peso: 2 }, () => true), /mudou no GitHub/);
  await assert.rejects(a.motor.removerItemCatalogo("Armaduras", origem, anterior, () => {
    a.definirArquivo(caminho, Buffer.from("alteração simultânea"));
    return true;
  }), /HTTP 409/);
  assert.equal(a.arquivos.get(caminho).bytes.toString(), "alteração simultânea");
  a.definirArquivo(caminho, Buffer.from(JSON.stringify(anterior)));
  await a.motor.removerItemCatalogo("Armaduras", origem, anterior, (arquivo) => arquivo === caminho);
  assert.equal(a.arquivos.has(caminho), false);
  await assert.rejects(a.motor.removerItemCatalogo("Armaduras", "../ficha.json", anterior, () => true), /caminho/);
});

test("confirma publicação, envia retrato antes da ficha e não reenvia versão inalterada", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  a.confirmar(false);
  await a.motor.executar(id, true);
  assert.equal(a.arquivos.size, 0);
  a.confirmar(true);
  await a.motor.executar(id, true);
  const puts = a.requisicoes.filter((r) => r.opcoes.method === "PUT");
  assert.equal(puts.length, 2);
  assert.match(puts[0].url, /imagens\/personagens/);
  assert.match(puts[1].url, /personagens/);
  const remota = JSON.parse(a.arquivos.get(destino).bytes);
  assert.match(remota.retrato, /^imagens\/personagens\/heroina-[a-f0-9]{64}\.png$/);
  assert.equal((await a.armazenamento.ler(id)).retrato, ficha().retrato);
  await a.motor.executar(id);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, 2);
  assert.ok(a.requisicoes.every((r) => r.opcoes.headers.Authorization === "Bearer token-de-teste"));
});

test("publica NPC novo na pasta de NPCs após confirmação", async () => {
  const a = ambiente();
  const npc = { ...ficha(), tipoFicha: "npc" };
  await a.armazenamento.salvar(id, npc);
  a.confirmar(false);
  await a.motor.executar(id, true);
  assert.equal(a.arquivos.size, 0);
  a.confirmar(true);
  await a.motor.executar(id, true);
  const caminho = `rpg/npcs/ficha-heroina-${id.slice(6)}.json`;
  const remoto = JSON.parse(a.arquivos.get(caminho).bytes);
  assert.equal(remoto.tipoFicha, "npc");
  assert.match(remoto.retrato, /^imagens\/npcs\/heroina-[a-f0-9]{64}\.png$/);
  assert.ok(a.arquivos.has(`rpg/${remoto.retrato}`));
  assert.equal(a.arquivos.has(destino), false);
});

test("republica retrato antigo na pasta correta sem perder a referência local", async () => {
  const a = ambiente();
  const antigo = "imagensPersonagens/lev.png";
  a.definirArquivo(`rpg/${antigo}`, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]));
  await a.armazenamento.salvar(id, { ...ficha(), tipoFicha: "npc", retrato: antigo });
  await a.motor.executar(id, true);
  const remoto = JSON.parse(a.arquivos.get(`rpg/npcs/ficha-heroina-${id.slice(6)}.json`).bytes);
  assert.match(remoto.retrato, /^imagens\/npcs\/heroina-[a-f0-9]{64}\.png$/);
  assert.ok(a.arquivos.has(`rpg/${remoto.retrato}`));
  assert.equal((await a.armazenamento.ler(id)).retrato, antigo);
});

test("migra retrato incorporado mesmo quando a ficha já estava sincronizada", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  const anterior = JSON.parse(a.arquivos.get(destino).bytes);
  anterior.retrato = "imagensPersonagens/retrato-antigo.png";
  const sha = a.definirArquivo(destino, JSON.stringify(anterior));
  const meta = await a.armazenamento.ler(`sincronizacao:${id}`);
  delete meta.retratos;
  meta.sha = sha;
  await a.armazenamento.salvar(`sincronizacao:${id}`, meta);
  await a.motor.executar(id);
  const atual = JSON.parse(a.arquivos.get(destino).bytes);
  assert.match(atual.retrato, /^imagens\/personagens\/heroina-[a-f0-9]{64}\.png$/);
  assert.equal((await a.armazenamento.ler(id)).retrato, ficha().retrato);
});

test("publica e atualiza os quatro catálogos, preservando itens removidos e renomeados", async () => {
  const a = ambiente();
  const dados = { ...ficha(), retrato: null, habilidades: [{
    nome: "Ataque Rápido", custo: "2 PD", descricao: "Rápido",
    detalhes: { nome: "Ataque Rápido", isDano: true, isCura: false, quantidadeDadosDano: 1,
      quantidadeDadosCura: 0, tipoDados: "d6", bonusArmadura: 0, bonusDano: 0, bonusCura: 0,
      efeito: "", duracao: "", resistencia: { teste: "", dificuldade: 0 },
      bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 } }
  }], equipamentos: { ...equipamentos.vazio(),
    armas: [{ nome: "Espada", dano: { dados: "1d6", tipo: "cortante", bonus: 1 } }],
    rituais: [{ nome: "Cura", isDano: true, isCura: true, quantidadeDadosDano: 1,
      quantidadeDadosCura: 2, tipoDados: "d8", tipoDadosCura: "d6" }],
    armaduras: [{ nome: "Couro", reducaoDano: 2 }]
  } };
  await a.armazenamento.salvar(id, dados);
  a.definirArquivo("rpg/equipamentos/Habilidades/ataque-rapido.json", JSON.stringify({ nome: "Antigo" }));
  await a.motor.executar(id, true);
  const nomes = ["Armas/espada", "Rituais/cura", "Armaduras/couro", "Habilidades/ataque-rapido"];
  for (const nome of nomes) assert.ok(a.arquivos.has(`rpg/equipamentos/${nome}.json`), nome);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Habilidades/ataque-rapido.json").bytes).custo, 2);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Rituais/cura.json").bytes).isCura, true);
  assert.deepEqual(JSON.parse(a.arquivos.get(destino).bytes).equipamentos, dados.equipamentos);
  const puts = a.requisicoes.filter((r) => r.opcoes.method === "PUT").length;
  await a.motor.executar(id);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, puts);
  const escritasFicha = a.requisicoes.filter((r) => r.opcoes.method === "PUT" && r.url.includes("/personagens/")).length;
  a.definirArquivo("rpg/equipamentos/Armas/espada.json", '{"nome":"Outra versão"}');
  await a.motor.executar(id, true);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Armas/espada.json").bytes).dano.bonus, 1);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT" && r.url.includes("/personagens/")).length, escritasFicha);
  dados.equipamentos.armas[0].dano.bonus = 4;
  dados.equipamentos.rituais[0].nome = "Cura Maior";
  dados.equipamentos.armaduras = [];
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Armas/espada.json").bytes).dano.bonus, 4);
  assert.ok(a.arquivos.has("rpg/equipamentos/Rituais/cura.json"));
  assert.ok(a.arquivos.has("rpg/equipamentos/Rituais/cura_maior.json"));
  assert.ok(a.arquivos.has("rpg/equipamentos/Armaduras/couro.json"));
});

test("bloqueia habilidades sem detalhes e não publica nem substitui o catálogo", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, { ...ficha(), retrato: null,
    habilidades: [{ nome: "Ataque", custo: "1", descricao: "Ataque" }] });
  a.definirArquivo("rpg/equipamentos/Habilidades/ataque.json", '{"nome":"Ataque","custo":5}');
  await assert.rejects(a.motor.executar(id, true), /Preencha e conclua os detalhes.*Ataque/);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, 0);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Habilidades/ataque.json").bytes).custo, 5);
  const parcial = await a.armazenamento.ler(id);
  parcial.habilidades[0].detalhes = { nome: "Ataque", isDano: true };
  await a.armazenamento.salvar(id, parcial);
  await assert.rejects(a.motor.executar(id, true), /Preencha e conclua os detalhes.*Ataque/);
  assert.equal(JSON.parse(a.arquivos.get("rpg/equipamentos/Habilidades/ataque.json").bytes).custo, 5);
});

test("publica catálogo de ficha sincronizada antes desta atualização sem regravar a ficha", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, { ...ficha(), retrato: null, equipamentos: { ...equipamentos.vazio(),
    armas: [{ nome: "Espada", dano: { dados: "1d6" } }] } });
  await a.motor.executar(id, true);
  const caminho = "rpg/equipamentos/Armas/espada.json";
  a.arquivos.delete(caminho);
  const meta = await a.armazenamento.ler(`sincronizacao:${id}`);
  meta.catalogo = 1;
  await a.armazenamento.salvar(`sincronizacao:${id}`, meta);
  const escritasFicha = a.requisicoes.filter((r) => r.opcoes.method === "PUT" && r.url.includes("/personagens/")).length;
  await a.motor.executar(id);
  assert.ok(a.arquivos.has(caminho));
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT" && r.url.includes("/personagens/")).length, escritasFicha);
});

test("converte equipamentos antigos preservando a ficha original e avisa sobre dados descartados", async () => {
  const a = ambiente();
  const dados = { ...ficha(), retrato: null, equipamentos: { ...equipamentos.vazio(),
    armas: [{ nome: "Lâmina", bonus: "3", dano: "1d6 + 1d8" }],
    armaduras: [{ nome: "Manto", bonus: "5", dano: "1d4", slot: "cabeca", categoriaPeso: "leve",
      bonusPericias: 2, imagem: "data:image/png;base64,AAAA", largura: 2, altura: 3 }],
    rituais: [{ nome: "Ritual", bonus: "6", dano: "1d20 + 2d14 + 2d20", cura: "2d8", tipoEfeito: "ambos" }]
  } };
  await a.armazenamento.salvar(id, dados);
  await a.motor.executar(id, true);
  const arma = JSON.parse(a.arquivos.get("rpg/equipamentos/Armas/lamina.json").bytes);
  assert.equal(arma.dano.dados, "1d6 + 1d8");
  const armadura = JSON.parse(a.arquivos.get("rpg/equipamentos/Armaduras/Capacetes/manto.json").bytes);
  assert.equal(armadura.reducaoDano, 5);
  assert.deepEqual([armadura.slot, armadura.categoriaPeso, armadura.bonusPericias, armadura.imagem, armadura.largura, armadura.altura],
    ["cabeca", "leve", 2, "data:image/png;base64,AAAA", 2, 3]);
  const ritual = JSON.parse(a.arquivos.get("rpg/equipamentos/Rituais/ritual.json").bytes);
  assert.deepEqual([ritual.isDano, ritual.quantidadeDadosDano, ritual.tipoDados], [true, 3, "d20"]);
  assert.deepEqual([ritual.isCura, ritual.quantidadeDadosCura, ritual.tipoDadosCura], [true, 2, "d8"]);
  assert.deepEqual(JSON.parse(a.arquivos.get(destino).bytes).equipamentos, dados.equipamentos);
  assert.match(a.avisos.at(-1), /possível perda de dados.*Lâmina.*Ritual.*Manto/);
});

test("detecta nomes duplicados e colisões ambíguas antes de publicar", async () => {
  const a = ambiente();
  const dados = { ...ficha(), retrato: null, equipamentos: { ...equipamentos.vazio(),
    armas: [{ nome: "Espada", dano: { dados: "1d6" } }, { nome: "Éspada", dano: { dados: "1d8" } }] } };
  await a.armazenamento.salvar(id, dados);
  await assert.rejects(a.motor.executar(id, true), /itens diferentes com o mesmo nome/);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, 0);
  dados.equipamentos.armas.pop();
  await a.armazenamento.salvar(id, dados);
  a.definirArquivo("rpg/equipamentos/Armas/espada.json", "{}");
  a.definirArquivo("rpg/equipamentos/Armas/espada_.json", "{}");
  await assert.rejects(a.motor.executar(id, true), /Mais de um arquivo corresponde/);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, 0);
});

test("atualiza armadura existente na subpasta e detecta colisões com a raiz", async () => {
  const a = ambiente();
  const caminho = "rpg/equipamentos/Armaduras/Capacetes/elmo.json";
  await a.armazenamento.salvar(id, { ...ficha(), retrato: null, equipamentos: { ...equipamentos.vazio(),
    armaduras: [{ nome: "Elmo", slot: "cabeca", reducaoDano: 5 }] } });
  a.definirArquivo(caminho, "{}");
  await a.motor.executar(id, true);
  assert.equal(JSON.parse(a.arquivos.get(caminho).bytes).reducaoDano, 5);
  assert.equal(a.arquivos.has("rpg/equipamentos/Armaduras/elmo.json"), false);
  a.definirArquivo("rpg/equipamentos/Armaduras/elmo.json", "{}");
  const total = a.requisicoes.filter((r) => r.opcoes.method === "PUT").length;
  await assert.rejects(a.motor.executar(id, true), /Mais de um arquivo corresponde/);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, total);
});

test("não sobrescreve uma alteração simultânea no catálogo e permite tentar novamente", async () => {
  const a = ambiente();
  const caminho = "rpg/equipamentos/Armas/espada.json";
  await a.armazenamento.salvar(id, { ...ficha(), retrato: null, equipamentos: { ...equipamentos.vazio(),
    armas: [{ nome: "Espada", dano: { dados: "1d6" } }] } });
  a.definirArquivo(caminho, "{}");
  let mudou = false;
  a.antesDoPut(async (arquivo) => {
    if (arquivo === caminho && !mudou) {
      mudou = true;
      a.definirArquivo(caminho, '{"nome":"Outra versão"}');
    }
  });
  await assert.rejects(a.motor.executar(id, true), /HTTP 409/);
  assert.equal(JSON.parse(a.arquivos.get(caminho).bytes).nome, "Outra versão");
  assert.equal(a.arquivos.has(destino), false);
  await a.motor.executar(id, true);
  assert.equal(JSON.parse(a.arquivos.get(caminho).bytes).nome, "Espada");
});

test("não publica NPC vinculado à pasta de personagens", async () => {
  const a = ambiente();
  const npc = { ...ficha(), tipoFicha: "npc", origemRepositorio: { pasta: "Personagens", arquivo: "ficha-outra.json" } };
  await a.armazenamento.salvar(id, npc);
  await assert.rejects(a.motor.executar(id, true), /vinculada a um arquivo de personagem/);
  assert.equal(a.arquivos.size, 0);
});

test("detecta conflito e preserva as duas versões quando a decisão é adiada", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  const remota = { ...ficha(), identificacao: { nome: "Remota", nivel: "2" } };
  a.definirArquivo(destino, JSON.stringify(remota));
  const local = { ...ficha(), identificacao: { nome: "Local", nivel: "3" } };
  await a.armazenamento.salvar(id, local);
  a.escolher("cancelar");
  await a.motor.executar(id);
  assert.deepEqual(a.motivos, ["alterada"]);
  assert.deepEqual(await a.armazenamento.ler(id), local);
  const conflito = await a.armazenamento.ler(`conflito-sincronizacao:${id}`);
  assert.deepEqual(conflito.local, local);
  assert.deepEqual(conflito.remoto, remota);
  assert.equal(JSON.parse(a.arquivos.get(destino).bytes).identificacao.nome, "Remota");
  const chamadas = a.requisicoes.length;
  await a.motor.executar(id);
  assert.equal(a.requisicoes.length, chamadas);
});

test("publica a versão local escolhida mesmo quando ela não mudou", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, { ...ficha(), retrato: null });
  await a.motor.executar(id, true);
  const remota = JSON.parse(a.arquivos.get(destino).bytes);
  remota.identificacao.nome = "Alterada remotamente";
  a.definirArquivo(destino, JSON.stringify(remota));
  a.escolher("local");
  await a.motor.executar(id);
  assert.equal(JSON.parse(a.arquivos.get(destino).bytes).identificacao.nome, "Heroína");
});

test("versão remota cria cópia sem apagar a local nem reenviar a antiga", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  a.definirArquivo(destino, JSON.stringify({ ...ficha(), identificacao: { nome: "Remota", nivel: "4" } }));
  a.escolher("remoto");
  await a.motor.executar(id);
  const novoId = "local-00000000000000000000000000000001";
  assert.equal((await a.armazenamento.ler(id)).identificacao.nome, "Heroína");
  assert.equal((await a.armazenamento.ler(novoId)).identificacao.nome, "Remota");
  assert.equal((await a.armazenamento.ler(`sincronizacao:${id}`)).ativo, false);
  await a.motor.executar(novoId);
  assert.equal(JSON.parse(a.arquivos.get(destino).bytes).identificacao.nome, "Remota");
});

test("guarda o retrato remoto incorporado na cópia local para funcionar offline", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  const remota = JSON.parse(a.arquivos.get(destino).bytes);
  remota.identificacao.nome = "Remota";
  a.definirArquivo(destino, JSON.stringify(remota));
  a.escolher("remoto");
  await a.motor.executar(id);
  const copia = await a.armazenamento.ler("local-00000000000000000000000000000001");
  assert.match(copia.retrato, /^data:image\/png;base64,/);
  assert.deepEqual(Buffer.from(copia.retrato.split(",")[1], "base64"),
    a.arquivos.get(`rpg/${remota.retrato}`).bytes);
});

test("importa a versão remota na mesma ficha e preserva a versão local", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  const remota = JSON.parse(a.arquivos.get(destino).bytes);
  remota.identificacao.nome = "Remota";
  a.definirArquivo(destino, JSON.stringify(remota));
  a.escolher("importar");
  await a.motor.executar(id);
  const importada = await a.armazenamento.ler(id);
  assert.equal(importada.identificacao.nome, "Remota");
  assert.match(importada.retrato, /^data:image\/png;base64,/);
  assert.deepEqual((await a.armazenamento.ler(`backups-progressao:${id}`))[0].ficha, ficha());
  const puts = a.requisicoes.filter((r) => r.opcoes.method === "PUT").length;
  await a.motor.executar(id);
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, puts);
});

test("não importa se a ficha local ou remota mudar durante a escolha", async () => {
  for (const alterada of ["local", "remota"]) {
    const a = ambiente();
    await a.armazenamento.salvar(id, ficha());
    await a.motor.executar(id, true);
    a.definirArquivo(destino, JSON.stringify({ ...ficha(), identificacao: { nome: "Remota", nivel: "2" } }));
    a.escolher("importar");
    a.antesDaEscolha(async () => {
      if (alterada === "local") await a.armazenamento.salvar(id, { ...ficha(), identificacao: { nome: "Editada", nivel: "3" } });
      else a.definirArquivo(destino, JSON.stringify({ ...ficha(), identificacao: { nome: "Outra", nivel: "3" } }));
    });
    await assert.rejects(a.motor.executar(id), /mudou durante a escolha/);
    assert.equal((await a.armazenamento.ler(id)).identificacao.nome, alterada === "local" ? "Editada" : "Heroína");
    assert.equal(await a.armazenamento.ler(`backups-progressao:${id}`), undefined);
  }
});

test("rejeita ficha remota cujo conteúdo não corresponde ao SHA", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  a.definirArquivo(destino, JSON.stringify({ ...ficha(), identificacao: { nome: "Remota", nivel: "2" } }));
  a.arquivos.get(destino).bytes = Buffer.from(JSON.stringify(ficha()));
  a.escolher("importar");
  await assert.rejects(a.motor.executar(id), /não corresponde à versão/);
  assert.deepEqual(await a.armazenamento.ler(id), ficha());
});

test("falhas e edições durante o envio mantêm alterações pendentes para nova tentativa", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  a.falhar(true);
  await assert.rejects(a.motor.executar(id, true), /HTTP 503/);
  assert.deepEqual(await a.armazenamento.ler(id), ficha());
  a.falhar(false);
  let alterou = false;
  a.antesDoPut(async (caminho) => {
    if (!alterou && caminho === destino) {
      alterou = true;
      await a.armazenamento.salvar(id, { ...ficha(), identificacao: { nome: "Editada", nivel: "2" } });
    }
  });
  assert.deepEqual(await a.motor.executar(id), { pendente: true });
  await a.motor.executar(id);
  assert.equal(JSON.parse(a.arquivos.get(destino).bytes).identificacao.nome, "Editada");
});

test("não substitui alteração remota ocorrida depois da comparação", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  const local = { ...ficha(), identificacao: { nome: "Local", nivel: "2" } };
  await a.armazenamento.salvar(id, local);
  let alterou = false;
  a.antesDoPut(async (caminho) => {
    if (!alterou && caminho === destino) {
      alterou = true;
      a.definirArquivo(destino, JSON.stringify({ ...ficha(), identificacao: { nome: "Outro dispositivo", nivel: "3" } }));
    }
  });
  await assert.rejects(a.motor.executar(id), /HTTP 409/);
  assert.equal(JSON.parse(a.arquivos.get(destino).bytes).identificacao.nome, "Outro dispositivo");
  assert.deepEqual(await a.armazenamento.ler(id), local);
});

test("pergunta antes de recriar ficha removida remotamente e preserva a local", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  a.arquivos.delete(destino);
  a.escolher("remoto");
  await a.motor.executar(id);
  assert.equal(a.arquivos.has(destino), false);
  assert.deepEqual(a.motivos, ["removida"]);
  assert.deepEqual(await a.armazenamento.ler(id), ficha());
  assert.equal((await a.armazenamento.ler(`sincronizacao:${id}`)).ativo, false);
  assert.equal((await a.armazenamento.ler(`conflito-sincronizacao:${id}`)).remoto, null);
});

test("informa ausência de referência ao sincronizar pela primeira vez com arquivo existente", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  a.definirArquivo(destino, JSON.stringify(ficha()));
  a.escolher("cancelar");
  await a.motor.executar(id, true);
  assert.deepEqual(a.motivos, ["sem-referencia"]);
  assert.deepEqual(await a.armazenamento.ler(id), ficha());
  assert.equal(a.requisicoes.filter((r) => r.opcoes.method === "PUT").length, 0);
});

test("não publica em destino antigo após a ficha ser vinculada a outro arquivo", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, ficha());
  await a.motor.executar(id, true);
  const outra = { ...ficha(), origemRepositorio: { pasta: "Personagens", arquivo: "ficha-outra.json" } };
  await a.armazenamento.salvar(id, outra);
  await assert.rejects(a.motor.executar(id), /vinculada a outro arquivo/);
  assert.deepEqual(await a.armazenamento.ler(id), outra);
  assert.equal(JSON.parse(a.arquivos.get(destino).bytes).identificacao.nome, "Heroína");
});

test("não envia uma ficha local inválida", async () => {
  const a = ambiente();
  await a.armazenamento.salvar(id, { identificacao: null });
  await assert.rejects(a.motor.executar(id, true), /ficha local está inválida/);
  assert.equal(a.requisicoes.length, 0);
});

test("compara campos aninhados e listas, distinguindo valores ausentes de nulos", () => {
  const local = { identificacao: { nome: "Heroína", nivel: 2 }, itens: [{ nome: "Espada" }, "Escudo"], vazio: null };
  const remoto = { identificacao: { nivel: 1, nome: "Heroína" }, itens: [{ nome: "Machado" }], novo: false };
  assert.deepEqual(compararDadosSincronizacao(local, remoto), [
    { caminho: "$.identificacao.nivel", local: "2", remoto: "1" },
    { caminho: "$.itens[0].nome", local: '"Espada"', remoto: '"Machado"' },
    { caminho: "$.itens[1]", local: '"Escudo"', remoto: "(campo ausente)" },
    { caminho: "$.vazio", local: "null", remoto: "(campo ausente)" },
    { caminho: "$.novo", local: "(campo ausente)", remoto: "false" }
  ]);
  assert.deepEqual(compararDadosSincronizacao({ a: 1, b: [] }, { b: [], a: 1 }), []);
});

test("mostra mudanças de tipo e oculta dados de imagens diferentes", () => {
  const local = { retrato: "data:image/png;base64,AAAA", equipamento: { imagem: "data:image/png;base64,BBBB" } };
  const remoto = { retrato: "data:image/png;base64,CCCC", equipamento: [] };
  const diferencas = compararDadosSincronizacao(local, remoto);
  assert.deepEqual(diferencas[0], {
    caminho: "$.retrato", local: '"[imagem incorporada]"', remoto: '"[imagem incorporada]"'
  });
  assert.match(diferencas[1].local, /\[imagem incorporada\]/);
  assert.equal(diferencas[1].remoto, "[]");
  assert.doesNotMatch(JSON.stringify(diferencas), /AAAA|BBBB|CCCC/);
});
