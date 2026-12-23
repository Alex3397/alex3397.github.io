const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const VERSAO_ATUAL = fs.readFileSync(path.join(__dirname, "..", "service-worker.js"), "utf8")
  .match(/const VERSAO = "([^"]+)"/)[1];

function ambiente() {
  const armazenados = new Map();
  const eventos = {};
  const requisicoes = [];
  const opcoesRequisicoes = [];
  const arquivosPrecache = [];
  let arvore = {
    sha: "versao1",
    tree: [
      { type: "tree", path: "rpg/personagens" },
      { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "arquivo1" }
    ]
  };
  let falharArquivo = false;
  let falharExclusao = false;
  let imagemDisponivel = false;
  let imagemLocalAusente = false;
  let semRede = false;
  let conteudoArquivo = () => ({ versao: arvore.sha });
  let conteudoImagem = () => "retrato";
  const caches = {
    async open(nome) {
      if (!armazenados.has(nome)) {
        const dados = new Map();
        armazenados.set(nome, {
          async put(url, resposta) { dados.set(String(url), resposta.clone()); },
          async match(url) { return dados.get(String(url))?.clone(); },
          async delete(url) { return dados.delete(String(url)); },
          async addAll(urls) {
            if (new Set(urls).size !== urls.length) throw new Error("URLs duplicadas");
            arquivosPrecache.push(...urls);
          }
        });
      }
      return armazenados.get(nome);
    },
    async has(nome) { return armazenados.has(nome); },
    async keys() { return [...armazenados.keys()]; },
    async delete(nome) {
      if (falharExclusao) throw new Error("Falha ao remover cache antigo");
      return armazenados.delete(nome);
    }
  };
  const self = {
    registration: { scope: "https://site.test/" },
    location: { origin: "https://site.test" },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener(tipo, funcao) { eventos[tipo] = funcao; }
  };
  async function fetch(url, opcoes) {
    requisicoes.push(String(url));
    opcoesRequisicoes.push(opcoes);
    if (semRede) throw new TypeError("Rede indisponível");
    if (String(url).includes("/git/trees/")) return Response.json(arvore);
    if (String(url).includes("fonts.googleapis.com")) {
      return new Response("url(https://fonts.gstatic.com/a.woff2) url(https://fonts.gstatic.com/a.woff2)");
    }
    if (/\/(?:imagensPersonagens|imagens\/(?:personagens|npcs))\//.test(String(url))) {
      if (imagemLocalAusente && String(url).startsWith("https://site.test/")) return new Response("", { status: 404 });
      return imagemDisponivel ? new Response(conteudoImagem(String(url))) : new Response("", { status: 404 });
    }
    if (falharArquivo) return new Response("", { status: 503 });
    return Response.json(conteudoArquivo(String(url)));
  }
  const contexto = vm.createContext({ self, caches, fetch, URL, Response, Headers, console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "service-worker.js"), "utf8"), contexto);
  return {
    caches, eventos, requisicoes, opcoesRequisicoes, arquivosPrecache,
    atualizar: () => contexto.atualizar(() => {}),
    offline: (url) => contexto.respostaOffline({ url }),
    definirArvore: (valor) => { arvore = valor; },
    definirConteudo: (funcao) => { conteudoArquivo = funcao; },
    definirImagem: (funcao) => { conteudoImagem = funcao; },
    falharArquivo: (valor) => { falharArquivo = valor; },
    falharExclusao: (valor) => { falharExclusao = valor; },
    imagemDisponivel: (valor) => { imagemDisponivel = valor; },
    imagemLocalAusente: (valor) => { imagemLocalAusente = valor; },
    semRede: (valor) => { semRede = valor; }
  };
}

test("sincronização offline usa token somente na árvore da API e não o armazena", async () => {
  const a = ambiente();
  const mensagens = [];
  const porta = { postMessage: (mensagem) => mensagens.push(mensagem), close() {} };
  let tarefa;
  a.eventos.message({ data: { tipo: "sincronizar", token: "token-de-teste" }, ports: [porta], waitUntil: (p) => { tarefa = p; } });
  await tarefa;
  const indice = a.requisicoes.findIndex((url) => url.includes("/git/trees/"));
  assert.equal(a.opcoesRequisicoes[indice].headers.Authorization, "Bearer token-de-teste");
  assert.equal(a.opcoesRequisicoes[indice].redirect, "error");
  assert.ok(a.opcoesRequisicoes.filter((_, i) => i !== indice).every((opcoes) => !opcoes?.headers?.Authorization));
  assert.ok(mensagens.some((mensagem) => mensagem.tipo === "pronto"));
  const meta = await a.caches.open("fichas-meta-v1");
  const snapshot = await (await meta.match("https://site.test/snapshot-fichas")).text();
  assert.doesNotMatch(snapshot, /token-de-teste/);
});

test("requisições offline simultâneas com e sem token são serializadas sem misturar credenciais", async () => {
  const a = ambiente();
  const tarefas = [];
  const porta = () => ({ postMessage() {}, close() {} });
  for (const token of [undefined, "token-de-teste"]) {
    a.eventos.message({ data: { tipo: "sincronizar", token }, ports: [porta()], waitUntil: (p) => tarefas.push(p) });
  }
  await Promise.all(tarefas);
  const arvores = a.requisicoes.flatMap((url, i) => url.includes("/git/trees/") ? [a.opcoesRequisicoes[i]] : []);
  assert.equal(arvores.length, 2);
  assert.equal(arvores[0].headers, undefined);
  assert.equal(arvores[1].headers.Authorization, "Bearer token-de-teste");
});

test("instala mesmo quando o CSS repete URLs de fontes", async () => {
  const ambienteTeste = ambiente();
  let instalacao;
  ambienteTeste.eventos.install({ waitUntil(promessa) { instalacao = promessa; } });
  await instalacao;
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/scripts/tela-cheia.js"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/scripts/moldura-simbolos.js"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/fundo-moldura.webp"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/aura-chamas.svg"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/aura-raios.svg"));
  for (const terreno of ["floresta", "rocha"]) {
    assert.ok(ambienteTeste.arquivosPrecache.includes(`https://site.test/rpg/imagens/terrenos/${terreno}.svg`));
  }
  for (let i = 1; i <= 33; i++) {
    assert.ok(ambienteTeste.arquivosPrecache.includes(`https://site.test/rpg/imagens/rituais/otimizados/ritual-${String(i).padStart(2, "0")}.webp`));
  }
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/otimizados/circulos-popup.webp"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/otimizados/letras-popup.webp"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/otimizados/letras-fundo-1.svg"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/otimizados/letras-fundo-2.svg"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/otimizados/faixa-horizontal.svg"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/otimizados/faixa-vertical.svg"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/otimizados/faixa-dourada-horizontal.svg"));
  assert.ok(ambienteTeste.arquivosPrecache.includes("https://site.test/rpg/imagens/rituais/otimizados/faixa-dourada-vertical.svg"));
  for (const letra of "abcdefghijklmnopqrstuvwxyz") {
    assert.ok(ambienteTeste.arquivosPrecache.includes(`https://site.test/rpg/imagens/rituais/alfabeto/simbolo-${letra}.svg`));
  }
  for (const url of ambienteTeste.arquivosPrecache) {
    if (!url.startsWith("https://site.test/")) continue;
    const caminho = decodeURIComponent(new URL(url).pathname).slice(1);
    if (caminho) assert.ok(fs.existsSync(path.join(__dirname, "..", caminho)), `Recurso ausente: ${caminho}`);
  }
});

test("instala os cenários e retratos do bestiário usados na batalha offline", async () => {
  const a = ambiente();
  let instalacao;
  a.eventos.install({ waitUntil(promessa) { instalacao = promessa; } });
  await instalacao;
  const bestiario = require("../rpg/bestiario/criaturas.json");
  assert.ok(a.arquivosPrecache.includes("https://site.test/rpg/bestiario/criaturas.json"));
  for (const criatura of bestiario) {
    if (criatura.imagem?.startsWith("imagens/bestiario/")) {
      assert.ok(a.arquivosPrecache.includes(`https://site.test/rpg/${criatura.imagem}`), criatura.imagem);
    }
  }
  for (const arquivo of fs.readdirSync(path.join(__dirname, "../rpg/imagens/cenarios"))) {
    if (/^\d+\.jpg$/.test(arquivo)) {
      assert.ok(a.arquivosPrecache.includes(`https://site.test/rpg/imagens/cenarios/${arquivo}`), arquivo);
    }
  }
});

test("instala todas as imagens de equipamentos para uso offline", async () => {
  const a = ambiente();
  let instalacao;
  a.eventos.install({ waitUntil(promessa) { instalacao = promessa; } });
  await instalacao;
  const precache = new Set(a.arquivosPrecache.map((url) => decodeURIComponent(new URL(url).pathname).slice(1)));
  for (const pasta of ["armadura", "itens", "mochilas"]) {
    const raiz = path.join(__dirname, "../rpg/imagens", pasta);
    for (const arquivo of fs.readdirSync(raiz, { recursive: true, withFileTypes: true })) {
      if (!arquivo.isFile() || arquivo.name.startsWith(".")) continue;
      const relativo = path.relative(path.join(__dirname, ".."), path.join(arquivo.parentPath, arquivo.name)).split(path.sep).join("/");
      assert.ok(precache.has(relativo), `Imagem fora da cópia offline: ${relativo}`);
    }
  }
});

test("busca imagens decorativas no cache antes da rede e baixa quando faltam", async () => {
  const a = ambiente();
  const cache = await a.caches.open(VERSAO_ATUAL);
  const url = "https://site.test/rpg/imagens/rituais/otimizados/ritual-01.webp";
  await cache.put(url, new Response("imagem salva"));
  async function buscar(endereco) {
    let resposta;
    a.eventos.fetch({
      request: { method: "GET", url: endereco, headers: new Headers() },
      respondWith(promessa) { resposta = promessa; }
    });
    return resposta;
  }
  assert.equal(await (await buscar(`${url}?v=1`)).text(), "imagem salva");
  assert.equal(a.requisicoes.length, 0);
  const outra = "https://site.test/rpg/imagens/rituais/alfabeto/simbolo-a.svg";
  assert.equal((await buscar(outra)).ok, true);
  assert.equal(a.requisicoes.length, 1);
  assert.ok(await cache.match(outra));
});

test("reutiliza retrato inalterado e baixa novamente quando seu conteúdo muda", async () => {
  const a = ambiente();
  a.imagemDisponivel(true);
  const arvore = (shaArvore, shaImagem) => ({
    sha: shaArvore,
    tree: [
      { type: "tree", path: "rpg/personagens" },
      { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "ficha" },
      { type: "blob", path: "rpg/imagens/personagens/heroi.png", sha: shaImagem }
    ]
  });

  a.definirArvore(arvore("v1", "imagem1"));
  await a.atualizar();
  let resposta;
  const urlRetrato = "https://site.test/rpg/imagens/personagens/heroi.png";
  a.eventos.fetch({
    request: { method: "GET", url: urlRetrato, headers: new Headers() },
    respondWith(promessa) { resposta = promessa; }
  });
  assert.equal(await (await resposta).text(), "retrato");
  await a.atualizar();
  a.definirArvore(arvore("v2", "imagem1"));
  await a.atualizar();
  assert.equal(a.requisicoes.filter((url) => url.includes("/imagens/personagens/heroi.png")).length, 1);
  a.definirArvore(arvore("v3", "imagem2"));
  await a.atualizar();
  assert.equal(a.requisicoes.filter((url) => url.includes("/imagens/personagens/heroi.png")).length, 2);
});

test("guarda offline retratos referenciados pelo JSON mesmo com nomes diferentes da ficha", async () => {
  const a = ambiente();
  a.imagemDisponivel(true);
  const caminho = "rpg/imagensPersonagens/retrato-abcd.png";
  a.definirConteudo(() => ({ retrato: "imagensPersonagens/retrato-abcd.png" }));
  a.definirArvore({
    sha: "v-retrato",
    tree: [
      { type: "tree", path: "rpg/personagens" },
      { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "ficha" },
      { type: "blob", path: caminho, sha: "imagem" }
    ]
  });
  await a.atualizar();
  const cache = await a.caches.open("fichas-dados-v-retrato");
  assert.equal(await (await cache.match(`https://site.test/${caminho}`)).text(), "retrato");
  assert.equal(await (await cache.match("https://site.test/rpg/imagens/npcs/retrato-abcd.png")).text(), "retrato");
});

test("usa o retrato migrado quando uma ficha antiga ainda referencia a pasta anterior", async () => {
  const a = ambiente();
  a.imagemDisponivel(true);
  a.definirConteudo(() => ({ retrato: "imagensPersonagens/retrato-abcd.png" }));
  a.definirArvore({
    sha: "v-migrado",
    tree: [
      { type: "tree", path: "rpg/npcs" },
      { type: "blob", path: "rpg/npcs/ficha-heroi.json", sha: "ficha" },
      { type: "blob", path: "rpg/imagens/npcs/retrato-abcd.png", sha: "imagem" }
    ]
  });
  await a.atualizar();
  const cache = await a.caches.open("fichas-dados-v-migrado");
  assert.equal(await (await cache.match("https://site.test/rpg/imagens/npcs/retrato-abcd.png")).text(), "retrato");
});

test("busca o retrato legado no repositório se o servidor local já mudou de pasta", async () => {
  const a = ambiente();
  a.imagemDisponivel(true);
  a.imagemLocalAusente(true);
  a.definirConteudo(() => ({ retrato: "imagensPersonagens/retrato-abcd.png" }));
  a.definirArvore({
    sha: "v-antigo",
    tree: [
      { type: "tree", path: "rpg/npcs" },
      { type: "blob", path: "rpg/npcs/ficha-heroi.json", sha: "ficha" },
      { type: "blob", path: "rpg/imagensPersonagens/retrato-abcd.png", sha: "imagem" }
    ]
  });
  await a.atualizar();
  const cache = await a.caches.open("fichas-dados-v-antigo");
  assert.equal(await (await cache.match("https://site.test/rpg/imagens/npcs/retrato-abcd.png")).text(), "retrato");
  assert.ok(a.requisicoes.includes("https://raw.githubusercontent.com/Alex3397/alex3397.github.io/v-antigo/rpg/imagensPersonagens/retrato-abcd.png"));
});

test("migra retratos do cache antigo antes de removê-lo ao ativar", async () => {
  const a = ambiente();
  const caminho = "rpg/imagensPersonagens/retrato-abcd.png";
  const tree = [
    { type: "blob", path: "rpg/npcs/ficha-heroi.json", sha: "ficha" },
    { type: "blob", path: caminho, sha: "imagem" }
  ];
  const dados = await a.caches.open("fichas-dados-v-antigo");
  await dados.put("https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/npcs/ficha-heroi.json",
    Response.json({ retrato: "imagensPersonagens/retrato-abcd.png" }));
  const meta = await a.caches.open("fichas-meta-v1");
  await meta.put("https://site.test/snapshot-fichas", Response.json({ sha: "v-antigo", tree, cache: "fichas-dados-v-antigo" }));
  const cacheAntigo = await a.caches.open("site-v82");
  await cacheAntigo.put(`https://site.test/${caminho}`, new Response("retrato antigo"));
  let ativacao;
  a.eventos.activate({ waitUntil(promessa) { ativacao = promessa; } });
  await ativacao;
  assert.equal(await a.caches.has("site-v82"), false);
  assert.equal(await (await dados.match("https://site.test/rpg/imagens/npcs/retrato-abcd.png")).text(), "retrato antigo");
  a.semRede(true);
  let resposta;
  a.eventos.fetch({
    request: { method: "GET", url: "https://site.test/rpg/imagens/npcs/retrato-abcd.png", headers: new Headers() },
    respondWith(promessa) { resposta = promessa; }
  });
  assert.equal(await (await resposta).text(), "retrato antigo");
});

test("recupera ficha e retrato legado migrado pelo service worker sem rede", async () => {
  for (const caminho of ["rpg/imagensPersonagens/retrato-abcd.png", "rpg/imagens/npcs/retrato-abcd.png"]) {
    const a = ambiente();
    a.imagemDisponivel(true);
    a.imagemLocalAusente(caminho.includes("imagensPersonagens"));
    a.definirConteudo(() => ({ retrato: "imagensPersonagens/retrato-abcd.png" }));
    a.definirArvore({
      sha: "v-retrato-offline",
      tree: [
        { type: "tree", path: "rpg/npcs" },
        { type: "blob", path: "rpg/npcs/ficha-heroi.json", sha: "ficha" },
        { type: "blob", path: caminho, sha: "imagem" }
      ]
    });
    await a.atualizar();
    a.semRede(true);
    async function buscar(url) {
      let resposta;
      a.eventos.fetch({
        request: { method: "GET", url, headers: new Headers() },
        respondWith(promessa) { resposta = promessa; }
      });
      return resposta;
    }
    const ficha = await buscar("https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/npcs/ficha-heroi.json");
    assert.equal(ficha.headers.get("X-LancerLore-Offline"), "1");
    assert.equal((await ficha.json()).retrato, "imagensPersonagens/retrato-abcd.png");
    const imagem = await buscar("https://site.test/rpg/imagens/npcs/retrato-abcd.png");
    assert.equal(await imagem.text(), "retrato");
  }
});

test("mantém o retrato anterior offline quando uma atualização parcial falha", async () => {
  const a = ambiente();
  a.imagemDisponivel(true);
  const ficha = { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "ficha" };
  const imagem = (sha) => ({ type: "blob", path: "rpg/imagens/personagens/heroi.png", sha });
  a.definirImagem(() => "retrato antigo");
  a.definirArvore({ sha: "v-antiga", tree: [ficha, imagem("antiga")] });
  await a.atualizar();
  a.definirImagem(() => "retrato novo");
  a.definirConteudo((url) => url.includes("ficha-outro.json")
    ? { retrato: "imagensPersonagens/ausente.png" } : {});
  a.definirArvore({ sha: "v-falha", tree: [ficha, imagem("nova"),
    { type: "blob", path: "rpg/personagens/ficha-outro.json", sha: "nova-ficha" }] });
  await assert.rejects(a.atualizar(), /Retrato ausente/);
  a.semRede(true);
  let resposta;
  a.eventos.fetch({
    request: { method: "GET", url: "https://site.test/rpg/imagens/personagens/heroi.png", headers: new Headers() },
    respondWith(promessa) { resposta = promessa; }
  });
  assert.equal(await (await resposta).text(), "retrato antigo");
});

test("não substitui retrato perdido do snapshot por uma imagem de outra versão", async () => {
  const a = ambiente();
  a.imagemDisponivel(true);
  const url = "https://site.test/rpg/imagens/personagens/heroi.png";
  a.definirArvore({
    sha: "v-retrato",
    tree: [
      { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "ficha" },
      { type: "blob", path: "rpg/imagens/personagens/heroi.png", sha: "imagem" }
    ]
  });
  await a.atualizar();
  await (await a.caches.open("fichas-dados-v-retrato")).delete(url);
  await (await a.caches.open("site-v131")).put(url, new Response("imagem de outra versão"));
  a.semRede(true);
  let resposta;
  a.eventos.fetch({
    request: { method: "GET", url, headers: new Headers() },
    respondWith(promessa) { resposta = promessa; }
  });
  await assert.rejects(resposta, /Rede indisponível/);
});

test("não troca o snapshot offline quando falta o retrato referenciado", async () => {
  const a = ambiente();
  await a.atualizar();
  a.definirConteudo(() => ({ retrato: "imagensPersonagens/retrato-ausente.png" }));
  a.definirArvore({
    sha: "v-sem-retrato",
    tree: [
      { type: "tree", path: "rpg/personagens" },
      { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "alterada" }
    ]
  });
  await assert.rejects(a.atualizar(), /Retrato ausente/);
  const url = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/personagens/ficha-heroi.json";
  assert.equal((await (await a.offline(url)).json()).versao, "versao1");
});

test("mantém obrigatório o retrato referenciado por outra ficha", async () => {
  const a = ambiente();
  a.definirConteudo((url) => url.includes("ficha-heroi.json")
    ? { retrato: "imagensPersonagens/retrato-alias.png" } : {});
  a.definirArvore({
    sha: "v-referencia",
    tree: [
      { type: "tree", path: "rpg/personagens" },
      { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "hero" },
      { type: "blob", path: "rpg/personagens/ficha-retrato-alias.json", sha: "alias" }
    ]
  });
  await assert.rejects(a.atualizar(), /Retrato ausente/);
});

test("não intercepta nem armazena requisições autenticadas ao GitHub", () => {
  const a = ambiente();
  let interceptada = false;
  a.eventos.fetch({
    request: {
      method: "GET",
      url: "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/personagens/ficha-heroi.json",
      headers: new Headers({ Authorization: "Bearer token-de-teste" })
    },
    respondWith() { interceptada = true; }
  });
  assert.equal(interceptada, false);
});

test("avisa quando os dados ainda não foram publicados", async () => {
  const a = ambiente();
  a.definirArvore({ sha: "vazio", tree: [{ type: "blob", path: "README.md", sha: "abc" }] });
  await assert.rejects(a.atualizar(), /ainda não foram publicados/);
  assert.equal(await a.caches.has("fichas-dados-vazio"), false);
});

test("preserva o snapshot completo quando o download falha e identifica respostas offline", async () => {
  const a = ambiente();
  await a.atualizar();
  assert.ok(a.requisicoes.some((url) => url.includes("/versao1/rpg/personagens/ficha-heroi.json")));
  const url = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/personagens/ficha-heroi.json";
  const resposta = await a.offline(url);
  assert.equal(resposta.headers.get("X-LancerLore-Offline"), "1");
  assert.equal((await resposta.json()).versao, "versao1");
  const lista = await a.offline("https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/personagens?ref=master");
  assert.equal((await lista.json())[0].name, "ficha-heroi.json");
  assert.equal((await a.offline("https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/personagens/inexistente.json")).status, 404);
  const downloadsAntes = a.requisicoes.filter((item) => item.includes("/versao1/")).length;
  await a.atualizar();
  assert.equal(a.requisicoes.filter((item) => item.includes("/versao1/")).length, downloadsAntes);
  assert.equal(a.requisicoes.filter((item) => item.includes("/imagens/personagens/heroi.png")).length, 0);

  a.definirArvore({
    sha: "versao2",
    tree: [
      { type: "tree", path: "rpg/personagens" },
      { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "arquivo2" }
    ]
  });
  a.falharArquivo(true);
  await assert.rejects(a.atualizar(), /HTTP 503/);
  assert.equal((await (await a.offline(url)).json()).versao, "versao1");
  assert.equal(await a.caches.has("fichas-dados-versao2"), false);
});

test("sincronização não baixa equipamentos antecipadamente e mantém listagens offline", async () => {
  const a = ambiente();
  const pastas = ["Armas", "Rituais", "Armaduras", "Habilidades"];
  a.definirArvore({
    sha: "catalogo",
    tree: [
      { type: "tree", path: "rpg/equipamentos" },
      ...pastas.flatMap((pasta) => [
        { type: "tree", path: `rpg/equipamentos/${pasta}` },
        { type: "blob", path: `rpg/equipamentos/${pasta}/item.json`, sha: pasta }
      ]),
      { type: "tree", path: "rpg/equipamentos/Armaduras/Capacetes" },
      { type: "blob", path: "rpg/equipamentos/Armaduras/Capacetes/elmo.json", sha: "elmo" }
    ]
  });
  a.definirConteudo(() => ({ nome: "Item", bonus: "1" }));
  await a.atualizar();
  assert.equal(a.requisicoes.filter((url) => url.includes("/equipamentos/")).length, 0);
  const lista = await a.offline("https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos/Armas");
  assert.equal((await lista.json())[0].name, "item.json");
  assert.equal(await a.offline("https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/equipamentos/Armas/item.json"), null);
});

test("preserva equipamentos antigos apenas quando sua versão não mudou", async () => {
  const a = ambiente();
  const arvore = (sha, itemSha) => ({ sha, tree: [
    { type: "tree", path: "rpg/equipamentos" },
    { type: "tree", path: "rpg/equipamentos/Armas" },
    { type: "blob", path: "rpg/equipamentos/Armas/item.json", sha: itemSha }
  ] });
  const url = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/equipamentos/Armas/item.json";
  a.definirArvore(arvore("v1", "item1"));
  await a.atualizar();
  await (await a.caches.open("fichas-dados-v1")).put(url, Response.json({ nome: "Antigo" }));
  a.definirArvore(arvore("v2", "item1"));
  await a.atualizar();
  assert.equal((await (await a.offline(url)).json()).nome, "Antigo");
  a.definirArvore(arvore("v3", "item2"));
  await a.atualizar();
  assert.equal(await a.offline(url), null);
});

test("mantém o snapshot novo quando a limpeza do anterior falha", async (t) => {
  const a = ambiente();
  await a.atualizar();
  a.definirArvore({
    sha: "versao2",
    tree: [
      { type: "tree", path: "rpg/personagens" },
      { type: "blob", path: "rpg/personagens/ficha-heroi.json", sha: "arquivo2" }
    ]
  });
  const aviso = console.warn;
  t.after(() => { console.warn = aviso; });
  console.warn = () => {};
  a.falharExclusao(true);
  await a.atualizar();
  assert.equal(await a.caches.has("fichas-dados-versao2"), true);
  const url = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/personagens/ficha-heroi.json";
  assert.equal((await (await a.offline(url)).json()).versao, "versao2");
});

test("instalação descobre as classes em arquetipos.json e guarda progressões e habilidades", async () => {
  const a = ambiente();
  a.definirConteudo((url) => {
    if (url.endsWith("progressao/arquetipos.json")) return { arquetipos: { marcial: ["guerreiro", "lutador"] }, aliasesClasses: { guerreiro: ["guerreira"] } };
    if (url.endsWith("progressao/guerreiro.json")) return { classe: "guerreiro", habilidades: [{ nome: "Golpe Forte", marcos: {} }] };
    return { versao: "x" };
  });
  let instalacao;
  a.eventos.install({ waitUntil: (p) => { instalacao = p; } });
  await instalacao;
  const cache = await a.caches.open(VERSAO_ATUAL);
  assert.ok(await cache.match("https://site.test/rpg/progressao/guerreiro.json"));
  assert.ok(await cache.match("https://site.test/rpg/equipamentos/Habilidades/golpe_forte.json"));
  assert.ok(a.requisicoes.includes("https://site.test/rpg/progressao/lutador.json"));
  assert.ok(!a.requisicoes.some((url) => /guerreira\.json|indice\.json|regras\.json/.test(url)));
});
