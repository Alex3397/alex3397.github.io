const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const habilidades = require("./habilidades-ficha.js");

test("encontra habilidades antigas pelo nome sem confundir arquivos diferentes", () => {
  const arquivos = [
    { type: "file", name: "infusao_de_ervas.json" },
    { type: "file", name: "infusao_de_ervas_maior.json" },
    { type: "dir", name: "infusao-de-ervas.json" }
  ];
  assert.deepEqual(habilidades.arquivosPorNome(arquivos, "Infusão de Ervas"), [arquivos[0]]);
  assert.deepEqual(habilidades.arquivosPorNome(arquivos, "Sem correspondência"), []);
  const duplicado = { type: "file", name: "infusao-de-ervas.json" };
  assert.equal(habilidades.arquivosPorNome([...arquivos, duplicado], "Infusão de Ervas").length, 2);
});

test("exibe detalhes quando o nome do JSON difere do arquivo, mas rejeita nomes de arquivo ambíguos", async () => {
  // DOM e rede mínimos isolam o comportamento do popup sem depender do navegador ou do catálogo remoto.
  class Elemento {
    constructor() {
      this.children = [];
      this.listeners = {};
      this.classList = { add() {}, contains: () => false };
    }
    append(...filhos) { this.children.push(...filhos); }
    replaceChildren() { this.children = []; }
    addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; }
    setAttribute() {}
    showModal() {}
  }
  const titulo = new Elemento();
  const conteudo = new Elemento();
  const status = new Elemento();
  const dialogo = new Elemento();
  const fechar = new Elemento();
  dialogo.querySelector = (seletor) => ({ h2: titulo, ".conteudo-habilidade": conteudo,
    ".menu-ficha-dialog-status": status, button: fechar })[seletor];
  const entradas = { nome: new Elemento(), custo: new Elemento(), descricao: new Elemento() };
  entradas.nome.value = "Círculo de Raízes";
  entradas.custo.value = "3 PD";
  entradas.descricao.value = "Resumo";
  const item = new Elemento();
  item.querySelector = (seletor) => seletor.startsWith(".nome") ? entradas.nome
    : seletor.startsWith(".custo") ? entradas.custo : entradas.descricao;
  item.closest = () => ({ querySelector: (seletor) => ({ value: seletor.includes("nivel") ? "1" : "" }) });
  const arquivos = [{ type: "file", name: "circulo_de_raizes.json" }];
  let leituras = 0;
  let respostaApi = { ok: true, json: async () => arquivos };
  let nomesEncontrados = ["circulo_de_raizes.json"];
  let falharBruto = false;
  let falharApiArquivo = false;
  const habilidade = () => ({ nome: "Circuito de Raízes", descricao: "Detalhes", custo: 3, tipoDados: "d8",
    bonusPericia: { nome: "Medicina", bonus: 1 }, bonusAtributo: { nome: "Mente", bonus: 0 },
    resistencia: { teste: "Vigor", dificuldade: 12 },
    invocacao: { modelo: "bestiario", criaturaId: "susurros", limiteUsos: 2 } });
  const contexto = vm.createContext({
    simbolosPopups: { sortear() {} },
    progressaoClasses: { habilidade: (nome, classe, subclasse, nivel, detalhes) => detalhes },
    document: {
      body: Object.assign(new Elemento(), { classList: { contains: () => false } }),
      createElement: (tipo) => tipo === "dialog" ? dialogo : new Elemento()
    },
    fetch: async (url) => {
      if (url.includes("api.github.com") && url.includes("Habilidades/")) {
        return falharApiArquivo ? { ok: false, status: 503 } : { ok: true, json: async () => habilidade() };
      }
      if (url.includes("api.github.com")) return respostaApi;
      leituras += 1;
      if (falharBruto) throw new Error("Conexão direta indisponível");
      if (!nomesEncontrados.some((nome) => url.endsWith(`/${nome}`))) return { ok: false, status: 404 };
      return { ok: true, json: async () => habilidade() };
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"), contexto);
  contexto.criarInterfaceHabilidades(new Elemento(), true).preparar(item);
  await entradas.nome.listeners.click();
  assert.equal(leituras, 1);
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Tipo de dado:" && linha.children[1].textContent === "d8"));
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Bônus de perícia:" && linha.children[1].textContent === "Medicina: +1"));
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Bônus de atributo:" && linha.children[1].textContent === "Mente: +0"));
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Resistência:" && linha.children[1].textContent === "Vigor · Dificuldade: 12"));
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Invocação:" && linha.children[1].textContent === "Criatura do bestiário"));
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Criatura:" && linha.children[1].textContent === "susurros"));
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Limite de usos:" && linha.children[1].textContent === "2"));
  assert.match(status.textContent, /Circuito de Raízes/);

  arquivos.push({ type: "file", name: "circulo-de-raizes.json" });
  await entradas.nome.listeners.click();
  assert.equal(leituras, 1);
  assert.match(status.textContent, /Mais de uma habilidade/);

  respostaApi = { ok: false, status: 403, headers: { get: () => "0" } };
  await entradas.nome.listeners.click();
  assert.equal(leituras, 3);
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Tipo de dado:" && linha.children[1].textContent === "d8"));
  assert.match(status.textContent, /limite.*Confirme.*Circuito de Raízes/i);

  nomesEncontrados.push("circulo-de-raizes.json");
  await entradas.nome.listeners.click();
  assert.match(status.textContent, /Mais de uma habilidade/);

  nomesEncontrados = [];
  await entradas.nome.listeners.click();
  assert.match(status.textContent, /limite.*API.*não encontrou/i);
  assert.ok(conteudo.children.some((linha) => linha.children[1].textContent === "Resumo"));

  respostaApi = { ok: false, status: 403, headers: { get: () => "1" } };
  nomesEncontrados = ["circulo_de_raizes.json"];
  const antes = leituras;
  await entradas.nome.listeners.click();
  assert.equal(leituras, antes + 2);
  assert.match(status.textContent, /HTTP 403.*detalhes encontrados/i);

  arquivos.splice(1);
  respostaApi = { ok: true, json: async () => arquivos };
  falharBruto = true;
  await entradas.nome.listeners.click();
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Tipo de dado:" && linha.children[1].textContent === "d8"));

  falharApiArquivo = true;
  await entradas.nome.listeners.click();
  assert.match(status.textContent, /Conexão direta indisponível.*HTTP 503/);
});

test("busca direta deduplica nomes e expõe falhas em vez de tratar como arquivo ausente", async () => {
  const chamadas = [];
  const resultados = await habilidades.buscarDiretamente("Luz", async (nome, aceitarAusente) => {
    chamadas.push([nome, aceitarAusente]);
    return { nome: "Luz" };
  });
  assert.deepEqual(chamadas, [["luz.json", true]]);
  assert.equal(resultados.length, 1);
  await assert.rejects(habilidades.buscarDiretamente("Luz azul", async () => { throw new Error("rede indisponível"); }), /rede indisponível/);
});

test("mostra detalhes da habilidade selecionada e ignora resposta atrasada de seleção anterior", async () => {
  class Elemento {
    constructor() { this.children = []; this.listeners = {}; this.dataset = {}; this.value = ""; this.classList = { add() {} }; }
    append(...filhos) { this.children.push(...filhos); }
    prepend(...filhos) { this.children.unshift(...filhos); }
    replaceChildren() { this.children = []; }
    add(filho) { this.children.push(filho); }
    addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; }
    setAttribute() {}
    setCustomValidity() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    dispatchEvent() {}
    querySelectorAll() { return []; }
  }
  const titulo = new Elemento();
  const conteudo = new Elemento();
  const status = new Elemento();
  const dialogo = new Elemento();
  dialogo.querySelector = (seletor) => ({ h2: titulo, ".conteudo-habilidade": conteudo,
    ".menu-ficha-dialog-status": status, button: new Elemento() })[seletor];
  const entradas = { nome: new Elemento(), custo: new Elemento(), descricao: new Elemento() };
  const acoes = new Elemento();
  const item = new Elemento();
  item.querySelector = (seletor) => seletor.startsWith(".nome") ? entradas.nome
    : seletor.startsWith(".custo") ? entradas.custo : seletor.startsWith(".descricao") ? entradas.descricao : acoes;
  let liberar;
  const lenta = new Promise((resolve) => { liberar = resolve; });
  let primeiroDialogo = true;
  const contexto = vm.createContext({
    equipamentosFicha: require("./equipamentos-ficha.js"),
    document: {
      body: new Elemento(),
      createElement(tipo) {
        if (tipo === "dialog" && primeiroDialogo) { primeiroDialogo = false; return dialogo; }
        return new Elemento();
      }
    },
    Option: class extends Elemento { constructor(texto, valor) { super(); this.textContent = texto; this.value = valor; } },
    Event: class { constructor(type) { this.type = type; } },
    simbolosPopups: { sortear() {} },
    fetch: async (url) => {
      if (url.includes("api.github.com")) return Response.json([
        { type: "file", name: "lenta.json" }, { type: "file", name: "rapida.json" }
      ]);
      if (url.endsWith("lenta.json")) { await lenta; return Response.json({ nome: "Lenta", descricao: "Antiga", custo: 1 }); }
      return Response.json({ nome: "Rápida", descricao: "Atual", custo: 2,
        invocacao: { modelo: "clone", quantidade: 1, porResultado: 0, alcance: 2, percentualVida: 50 } });
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"), contexto);
  contexto.criarInterfaceHabilidades(new Elemento(), false).preparar(item);
  acoes.children[0].listeners.click();
  await new Promise((resolve) => setImmediate(resolve));
  const [seletor, previa, botao] = conteudo.children;
  seletor.value = "lenta.json";
  const respostaLenta = seletor.listeners.change();
  seletor.value = "rapida.json";
  await seletor.listeners.change();
  liberar();
  await respostaLenta;
  assert.equal(botao.disabled, false);
  assert.ok(previa.children.some((linha) => linha.children[0].textContent === "Descrição:" && linha.children[1].textContent === "Atual"));
  botao.listeners.click();
  assert.equal(entradas.nome.value, "Rápida");
  assert.equal(entradas.custo.value, "2 PD");
  const descendentes = (elemento) => [elemento, ...elemento.children.flatMap(descendentes)];
  const modelo = descendentes(item).find((elemento) => elemento.textContent === "Modelo de invocação");
  assert.equal(modelo.children[0].value, "clone");
});

test("consulta detalhes para rolagem sem substituir os dados salvos da ficha", async () => {
  const elementos = { nome: { value: "Toque da Podridão" }, custo: {}, descricao: {} };
  const item = { querySelector: (seletor) => seletor.startsWith(".nome") ? elementos.nome
    : seletor.startsWith(".custo") ? elementos.custo : elementos.descricao };
  const dialogo = {
    setAttribute() {}, addEventListener() {},
    querySelector() { return { addEventListener() {} }; }
  };
  let consultas = 0;
  const contexto = vm.createContext({
    document: { body: { append() {} }, createElement: () => dialogo },
    fetch: async (url) => {
      consultas += 1;
      return url.includes("api.github.com")
        ? Response.json([{ type: "file", name: "toque_da_podridao.json" }])
        : Response.json({ nome: "Toque da Podridão", descricao: "Descrição", custo: 2,
          bonusPericia: { nome: "Luta ou Bruxaria", bonus: 3 } });
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"), contexto);
  const interfaceHabilidades = contexto.criarInterfaceHabilidades({}, true);
  await interfaceHabilidades.consultarParaRolagem(item);
  assert.equal(interfaceHabilidades.detalhesParaRolagem(item).bonusPericia.nome, "Luta ou Bruxaria");
  assert.equal(interfaceHabilidades.coletar(item).detalhes, undefined);
  await interfaceHabilidades.consultarParaRolagem(item);
  assert.equal(consultas, 2);
  elementos.nome.value = "Outra habilidade";
  assert.equal(interfaceHabilidades.detalhesParaRolagem(item), undefined);
  await assert.rejects(interfaceHabilidades.consultarParaRolagem(item), /Nenhuma habilidade correspondente/);
});

test("edita os detalhes em um diálogo ligado à habilidade e impede fechamento com valor inválido", () => {
  class Elemento {
    constructor(tipo = "") {
      this.tipo = tipo;
      this.children = [];
      this.listeners = {};
      this.dataset = {};
      this.validity = { valid: true };
      this.value = "";
      this.checked = false;
      this.open = false;
    }
    append(...filhos) {
      filhos.forEach((filho) => { filho.parent = this; this.children.push(filho); });
    }
    prepend(...filhos) {
      filhos.forEach((filho) => { filho.parent = this; });
      this.children.unshift(...filhos);
    }
    addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; }
    dispatchEvent(evento) { this.ultimoEvento = evento.type; }
    setAttribute() {}
    setCustomValidity(mensagem) { this.validity.valid = !mensagem; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    reportValidity() { this.validadeExibida = true; }
    closest(tipo) { return this.tipo === tipo ? this : this.parent?.closest(tipo); }
    descendentes() { return this.children.flatMap((filho) => [filho, ...filho.descendentes()]); }
    querySelector(seletor) {
      if (seletor === "input:invalid, select:invalid" || seletor === ".detalhes-editaveis input:invalid, .detalhes-editaveis select:invalid") {
        return this.descendentes().find((filho) => ["input", "select"].includes(filho.tipo) && !filho.validity.valid) || null;
      }
      return this.seletores?.[seletor] || null;
    }
    querySelectorAll(seletor) {
      return seletor === ".detalhes-editaveis [data-campo]" || seletor === "[data-campo]"
        ? this.descendentes().filter((filho) => filho.dataset.campo) : [];
    }
  }
  const dialogoLeitura = new Elemento("dialog");
  dialogoLeitura.seletores = {
    h2: new Elemento(), ".conteudo-habilidade": new Elemento(),
    ".menu-ficha-dialog-status": new Elemento(), button: new Elemento()
  };
  let primeiroDialogo = true;
  const contexto = vm.createContext({
    simbolosPopups: { sortear() {} },
    equipamentosFicha: require("./equipamentos-ficha.js"),
    fetch: () => new Promise(() => {}),
    Event: class { constructor(type) { this.type = type; } },
    document: {
      body: new Elemento(),
      createElement(tipo) {
        if (tipo === "dialog" && primeiroDialogo) {
          primeiroDialogo = false;
          return dialogoLeitura;
        }
        return new Elemento(tipo);
      }
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"), contexto);
  const lista = new Elemento();
  const habilidade = new Elemento();
  const nome = new Elemento("input");
  nome.value = "Cura";
  const acoes = new Elemento();
  habilidade.seletores = {
    ".nome-habilidade input, .nome-habilidade textarea, .nome-habilidade output": nome,
    ".custo-habilidade input, .custo-habilidade output": new Elemento("input"),
    ".descricao-poder textarea, .descricao-poder output": new Elemento("textarea"),
    ".acoes-habilidade": acoes
  };
  habilidade.append(acoes);
  lista.append(habilidade);
  const interfaceHabilidades = contexto.criarInterfaceHabilidades(lista, false);
  interfaceHabilidades.preparar(habilidade);
  const botao = acoes.children.find((filho) => filho.textContent === "Detalhes");
  const dialogo = habilidade.children.find((filho) => filho.tipo === "dialog");
  assert.ok(botao);
  botao.listeners.click();
  assert.equal(dialogo.open, true);
  const campo = dialogo.descendentes().find((filho) => filho.dataset.campo === "quantidadeDadosCura");
  campo.value = "2";
  campo.listeners.input();
  assert.equal(interfaceHabilidades.coletar(habilidade).detalhes.quantidadeDadosCura, 2);
  const concluir = dialogo.descendentes().find((filho) => filho.textContent === "Concluir");
  campo.validity.valid = false;
  concluir.listeners.click();
  assert.equal(dialogo.open, true);
  assert.equal(campo.validadeExibida, true);
  assert.equal(interfaceHabilidades.podeSalvar(), false);
  campo.validity.valid = true;
  concluir.listeners.click();
  assert.equal(dialogo.open, false);
  assert.equal(interfaceHabilidades.podeSalvar(), true);
  assert.equal(habilidade.ultimoEvento, "input");
  assert.equal(interfaceHabilidades.coletar(habilidade).detalhes.isDano, false);
  assert.equal(interfaceHabilidades.coletar(habilidade).detalhes.invocacao, undefined);
  const grupo = dialogo.descendentes().find((filho) => filho.tipo === "fieldset" && filho.children.some((item) => item.textContent === "Invocação"));
  const controle = (rotulo) => grupo.descendentes().find((filho) => filho.tipo === "label" && filho.textContent === rotulo).children[0];
  const modelo = controle("Modelo de invocação");
  modelo.value = "clone";
  modelo.listeners.change();
  const dificuldade = controle("Dificuldade do teste de manutenção");
  dificuldade.value = "20";
  dificuldade.listeners.change();
  assert.equal(interfaceHabilidades.coletar(habilidade).detalhes.invocacao.modelo, "clone");
  assert.equal(interfaceHabilidades.coletar(habilidade).detalhes.invocacao.manutencaoDificuldade1, 20);
  modelo.value = "";
  modelo.listeners.change();
  assert.equal(interfaceHabilidades.coletar(habilidade).detalhes.invocacao, undefined);
});

test("editor carrega criaturas e preserva configuração de invocação ao reabrir", async () => {
  const dom = new JSDOM(`<body><div id="lista"><div class="poder">
    <div class="nome-habilidade"><input value="Gestar"></div>
    <div class="custo-habilidade"><input value="0"></div>
    <div class="descricao-poder"><textarea></textarea></div><div class="acoes-habilidade"></div>
    </div></div></body>`, { runScripts: "outside-only", url: "https://site.test/rpg/criatura-editar.html" });
  const { window } = dom;
  window.equipamentosFicha = require("./equipamentos-ficha.js");
  window.simbolosPopups = { sortear() {} };
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.fetch = async () => ({ ok: true, json: async () => [{ id: "susurros", nome: "Susurros" }] });
  window.eval(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"));
  const item = window.document.querySelector(".poder");
  const editor = window.criarInterfaceHabilidades(window.document.getElementById("lista"), false);
  editor.preparar(item);
  const config = { modelo: "bestiario", criaturaId: "susurros", quantidade: 2, porResultado: 5, alcance: 1, limite: 6, percentualVida: 100, atributo: "mente", pericia: "bruxaria", gatilho: "primeiroDano" };
  editor.carregar(item, { detalhes: { nome: "Gestar", invocacao: config } });
  item.querySelector('[aria-label="Detalhes da habilidade"]').click();
  await new Promise((resolve) => setImmediate(resolve));
  const labels = [...item.querySelectorAll("fieldset label")];
  const campo = (nome) => labels.find((label) => label.textContent.startsWith(nome)).querySelector("input, select");
  assert.equal(campo("Criatura").value, "susurros");
  assert.equal(campo("Perícia do teste").value, "bruxaria");
  for (const nome of ["Quando invocar", "Equipamentos copiados pelo clone", "Habilidades copiadas pelo clone", "Limite de invocados ativos", "Duração em turnos do invocado", "Vida fixa do invocado",
    "Quando o invocador morrer", "Após falhar na manutenção", "Material necessário para invocar", "Duração vinculada ao ritual"]) {
    assert.equal(labels.some((label) => label.textContent.startsWith(nome)), false, nome);
  }
  campo("Perícia do teste de manutenção").value = "bruxaria";
  campo("Perícia do teste de manutenção").dispatchEvent(new window.Event("change", { bubbles: true }));
  campo("Dificuldade do teste de manutenção").value = "25";
  campo("Dificuldade do teste de manutenção").dispatchEvent(new window.Event("change", { bubbles: true }));
  campo("Usos por batalha").value = "3";
  campo("Usos por batalha").dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(editor.coletar(item).detalhes.invocacao.limite, undefined);
  assert.equal(editor.coletar(item).detalhes.invocacao.vidaFixa, undefined);
  assert.equal(editor.coletar(item).detalhes.invocacao.manutencaoPericia1, "bruxaria");
  assert.equal(editor.coletar(item).detalhes.invocacao.manutencaoDificuldade1, 25);
  assert.equal(editor.coletar(item).detalhes.invocacao.gatilho, "primeiroDano");
  assert.equal(editor.coletar(item).detalhes.invocacao.limiteUsos, 3);
  assert.equal(editor.coletar(item).detalhes.invocacao.criaturaId, "susurros");
  assert.equal(editor.podeSalvar(), true);
  dom.window.close();
});

test("editor agrupa opções, restringe dados e duração e configura aura", () => {
  const dom = new JSDOM(`<body><div id="lista"><div class="poder">
    <div class="nome-habilidade"><input value="Aura"></div><div class="descricao-poder"><textarea></textarea></div>
    <div class="acoes-habilidade"></div></div></div></body>`, { runScripts: "outside-only" });
  const { window } = dom;
  window.equipamentosFicha = require("./equipamentos-ficha.js");
  window.simbolosPopups = { sortear() {} };
  window.eval(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"));
  const item = window.document.querySelector(".poder");
  const editor = window.criarInterfaceHabilidades(window.document.getElementById("lista"), false, { semCusto: true });
  editor.preparar(item);
  const dialogo = item.querySelector(".detalhes-editaveis");
  assert.deepEqual([...dialogo.querySelectorAll(".detalhes-marcadores label")].map((e) => e.textContent), ["Dano", "Cura", "Persistente", "Aura"]);
  assert.equal(dialogo.querySelector("details summary").textContent, "Invocação");
  const manutencao = dialogo.querySelector(".detalhes-manutencao");
  assert.deepEqual([...manutencao.querySelectorAll("label")].map((e) => e.firstChild.textContent), [
    "Perícia do teste de manutenção", "Dificuldade do teste de manutenção"
  ]);
  assert.doesNotMatch(dialogo.textContent, /Ao falhar na manutenção/);
  const dado = dialogo.querySelector('[data-campo="danoSanidade"]');
  assert.ok([...dado.options].some((e) => e.value === "20d18"));
  assert.ok(![...dado.options].some((e) => e.value === "21d20" || e.value === "1d3"));
  const teste = dialogo.querySelector('[data-campo="resistencia.teste"]');
  const pericia = dialogo.querySelector('[data-campo="bonusPericia.nome"]');
  const atributo = dialogo.querySelector('[data-campo="bonusAtributo.nome"]');
  assert.equal(teste.tagName, "SELECT");
  assert.ok([...teste.options].some((e) => e.value === "mente + disciplina"));
  assert.ok([...teste.options].some((e) => e.value === "fisico + vigor"));
  assert.equal(pericia.tagName, "SELECT");
  assert.equal(atributo.tagName, "SELECT");
  teste.value = "mente + disciplina";
  teste.dispatchEvent(new window.Event("change"));
  assert.equal(editor.coletar(item).detalhes.resistencia.teste, "mente + disciplina");
  const duracao = dialogo.querySelector('[data-campo="duracaoRodadas"]');
  assert.equal(duracao.parentElement.nextElementSibling.querySelector('[data-campo="tempoAtivacao"]').dataset.campo, "tempoAtivacao");
  duracao.value = "1.5";
  assert.equal(duracao.checkValidity(), false);
  duracao.value = "3";
  duracao.dispatchEvent(new window.Event("input"));
  const raio = dialogo.querySelector('[data-campo="efeitos.area"]');
  raio.value = "2";
  raio.dispatchEvent(new window.Event("input"));
  const aura = dialogo.querySelector('[data-campo="aura"]');
  aura.checked = true;
  aura.dispatchEvent(new window.Event("input"));
  const alcance = dialogo.querySelector('[data-campo="alcance"]');
  assert.equal(alcance.value, "0");
  assert.equal(alcance.disabled, true);
  assert.equal(editor.coletar(item).detalhes.efeitos.area, 3);
  assert.equal(editor.coletar(item).detalhes.duracaoRodadas, 3);
  dom.window.close();
});

test("valores anteriores desconhecidos permanecem visíveis sem permitir novas entradas livres", () => {
  const dom = new JSDOM(`<body><div id="lista"><div class="poder">
    <div class="nome-habilidade"><input value="Legada"></div><div class="descricao-poder"><textarea></textarea></div>
    <div class="acoes-habilidade"></div></div></div></body>`, { runScripts: "outside-only" });
  const { window } = dom;
  window.equipamentosFicha = require("./equipamentos-ficha.js");
  window.simbolosPopups = { sortear() {} };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.eval(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"));
  const item = window.document.querySelector(".poder");
  const editor = window.criarInterfaceHabilidades(window.document.getElementById("lista"), false, { semCusto: true });
  editor.preparar(item);
  editor.carregar(item, { detalhes: { nome: "Legada", resistencia: { teste: "Vigor ou Disciplina", dificuldade: 12 } } });
  const dialogo = item.querySelector(".detalhes-editaveis");
  const teste = dialogo.querySelector('[data-campo="resistencia.teste"]');
  assert.equal(teste.value, "Vigor ou Disciplina");
  assert.equal(teste.selectedOptions[0].disabled, true);
  dialogo.querySelector(".menu-ficha-dialog-fechar").click();
  assert.equal(editor.coletar(item).detalhes.resistencia.teste, "Vigor ou Disciplina");
  teste.value = "fisico + vigor";
  teste.dispatchEvent(new window.Event("change"));
  assert.equal(editor.coletar(item).detalhes.resistencia.teste, "fisico + vigor");
  dom.window.close();
});

test("efeito seleciona uma condição e preserva o texto legado na descrição", () => {
  const dom = new JSDOM(`<body><div id="lista"><div class="poder">
    <div class="nome-habilidade"><input value="Legada"></div><div class="descricao-poder"><textarea>Descrição inicial</textarea></div>
    <div class="acoes-habilidade"></div></div></div></body>`, { runScripts: "outside-only" });
  const { window } = dom;
  window.equipamentosFicha = require("./equipamentos-ficha.js");
  window.simbolosPopups = { sortear() {} };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.eval(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"));
  const item = window.document.querySelector(".poder");
  const editor = window.criarInterfaceHabilidades(window.document.getElementById("lista"), false, { semCusto: true });
  editor.preparar(item);
  editor.carregar(item, { detalhes: { nome: "Legada", efeito: "Texto antigo", efeitos: { condicao: "cego" } } });
  const dialogo = item.querySelector(".detalhes-editaveis");
  const efeito = dialogo.querySelector('[data-campo="condicao"]');
  assert.equal(efeito.tagName, "SELECT");
  assert.equal(efeito.value, "cego");
  assert.equal([...efeito.options].some((opcao) => opcao.value === "Texto antigo"), false);
  efeito.value = "atordoado";
  efeito.dispatchEvent(new window.Event("change"));
  dialogo.querySelector(".menu-ficha-dialog-confirmar").click();
  const detalhes = editor.coletar(item).detalhes;
  assert.equal(detalhes.condicao, "atordoado");
  assert.equal(detalhes.efeitos.condicao, "atordoado");
  assert.equal(detalhes.efeito, undefined);
  assert.equal(detalhes.descricao, "Descrição inicial\n\nTexto antigo");
  assert.equal(item.querySelector(".descricao-poder textarea").value, detalhes.descricao);
  dom.window.close();
});

test("habilidades de criaturas funcionam sem campo de custo no editor e na ficha jogável", async () => {
  for (const jogavel of [false, true]) {
    const dom = new JSDOM(`<body><form class="cartao-ficha"><input name="nivel" value="1">
      <div id="lista"><div class="poder"><div class="titulo-poder">
      <label class="nome-habilidade"><input value="Garras"></label></div>
      <label class="descricao-poder"><textarea>Descrição</textarea></label><div class="acoes-habilidade"></div>
      </div></div></form></body>`, { runScripts: "outside-only", url: "https://site.test/rpg/criatura.html" });
    const { window } = dom;
    window.equipamentosFicha = require("./equipamentos-ficha.js");
    window.simbolosPopups = { sortear() {} };
    window.fetch = async (url) => ({ ok: true, json: async () => url.includes("Habilidades?")
      ? [{ type: "file", name: "golpe.json" }]
      : url.includes("Habilidades/") ? { nome: "Golpe", descricao: "Ataque", custo: 4 } : [] });
    window.progressaoClasses = { habilidade: (_nome, _classe, _subclasse, _nivel, detalhes) => detalhes };
    window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    window.HTMLDialogElement.prototype.close = function () { this.open = false; };
    window.eval(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"));
    const item = window.document.querySelector(".poder");
    const editor = window.criarInterfaceHabilidades(window.document.getElementById("lista"), jogavel, { semCusto: true });
    editor.preparar(item);
    editor.carregar(item, { detalhes: { nome: "Garras", descricao: "Descrição", custo: 12, persistente: true } });
    assert.equal(item.querySelector(".custo-habilidade"), null);
    if (jogavel) {
      item.querySelector(".nome-habilidade input").click();
      const dialogo = window.document.querySelector(".dialogo-habilidade");
      assert.equal(dialogo.querySelector(".conteudo-habilidade").textContent.includes("Custo"), false);
      assert.equal(dialogo.querySelector(".conteudo-habilidade").textContent.includes("PD"), false);
    } else {
      item.querySelector('[aria-label="Detalhes da habilidade"]').click();
      const dialogo = item.querySelector(".detalhes-editaveis");
      assert.doesNotMatch(dialogo.textContent, /manutenção em PD/);
      dialogo.querySelector(".menu-ficha-dialog-confirmar").click();
      assert.equal(editor.coletar(item).detalhes.custo, 12);
      [...item.querySelectorAll("button")].find((botao) => botao.textContent === "Escolher do repositório").click();
      await new Promise((resolve) => setTimeout(resolve, 10));
      const selecao = window.document.querySelector('[aria-label="Habilidade do repositório"]');
      selecao.value = "golpe.json";
      selecao.dispatchEvent(new window.Event("change"));
      await new Promise((resolve) => setTimeout(resolve, 10));
      const escolha = window.document.querySelector("body > .dialogo-habilidade");
      assert.doesNotMatch(escolha.querySelector(".previa-habilidade-repositorio").textContent, /Custo/);
      [...escolha.querySelectorAll("button")].find((botao) => botao.textContent === "Adicionar").click();
      assert.equal(item.querySelector(".nome-habilidade input").value, "Golpe");
      assert.equal(item.querySelector(".custo-habilidade"), null);
    }
    dom.window.close();
  }
});

test("ajusta a largura de valores não editáveis, inclusive quando estão vazios", () => {
  const estilo = () => ({ fontStyle: "normal", fontWeight: "400", fontSize: "16px", fontFamily: "serif",
    letterSpacing: "0", paddingLeft: "0", paddingRight: "0", borderLeftWidth: "0", borderRightWidth: "0", gap: "0" });
  const campo = (placeholder) => ({
    value: "", dataset: { placeholder },
    style: { removeProperty() {} },
    parentElement: { dataset: {}, style: { removeProperty() {} } }
  });
  const custo = campo("Custo");
  const classe = campo("Classe");
  const subclasse = campo("Subclasse");
  const medidos = [];
  const medidor = { measureText(texto) { medidos.push(texto); return { width: texto.length * 5 }; } };
  const contexto = vm.createContext({
    getComputedStyle: estilo,
    progressaoClasses: require("./progressao-classes.js"),
    document: { querySelector: () => ({ clientWidth: 500, querySelector: () => ({ getBoundingClientRect: () => ({ width: 50 }) }) }) }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"), contexto);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "metadados-ficha.js"), "utf8"), contexto);
  contexto.ajustarLargurasCustos({
    querySelectorAll: (seletor) => seletor.includes(".custo-habilidade output") ? [custo] : []
  }, medidor);
  contexto.ajustarMetadadosFicha(classe, subclasse, medidor);
  assert.ok(medidos.includes("CUSTO"));
  assert.ok(medidos.includes("CLASSE"));
  assert.ok(medidos.includes("SUBCLASSE"));
  assert.equal(custo.style.width, "27px");

  classe.value = "Guerreiro";
  subclasse.value = "Boticária";
  contexto.ajustarMetadadosFicha(classe, subclasse, medidor);
  assert.equal(classe.parentElement.dataset.arquetipo, "marcial");
  assert.equal(subclasse.parentElement.dataset.arquetipo, "suporte");
  classe.value = "Desconhecida";
  subclasse.value = "Necromante";
  contexto.ajustarMetadadosFicha(classe, subclasse, medidor);
  assert.equal(classe.parentElement.dataset.arquetipo, undefined);
  assert.equal(subclasse.parentElement.dataset.arquetipo, "mistico");
});

test("custo editável acompanha detalhes e nível, preservando passiva legada até ser marcada ativa", async () => {
  const dom = new JSDOM(`<body><div class="cartao-ficha">
    <input name="nivel" value="1"><input name="classe" value=""><input name="subclasse" value="">
    <div id="lista"><div class="poder"><div class="nome-habilidade"><input value="Raio"></div>
    <div class="custo-habilidade"><input value="0 PD"></div>
    <div class="descricao-poder"><textarea></textarea></div><div class="acoes-habilidade"></div></div></div>
    </div></body>`, { runScripts: "outside-only", url: "https://site.test/rpg/ficha-rpg-editavel.html" });
  const { window } = dom;
  const classes = require("./progressao-classes.js");
  window.progressaoClasses = { ...classes, carregar: () => Promise.resolve() };
  window.progressaoFicha = require("./progressao-ficha.js");
  window.equipamentosFicha = require("./equipamentos-ficha.js");
  window.simbolosPopups = { sortear() {} };
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.eval(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"));
  const item = window.document.querySelector(".poder");
  const editor = window.criarInterfaceHabilidades(window.document.getElementById("lista"), false);
  editor.preparar(item);
  editor.carregar(item, { detalhes: { nome: "Raio", custo: 0, isDano: true, quantidadeDadosDano: 1, tipoDados: "d6" } });
  await new Promise((resolve) => setImmediate(resolve));
  const custo = item.querySelector(".custo-habilidade input");
  assert.equal(custo.value, "0 PD");
  assert.equal(custo.readOnly, true);
  const tipo = item.querySelector('[data-campo="tipoCusto"]');
  tipo.value = "ativo";
  tipo.dispatchEvent(new window.Event("change", { bubbles: true }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(custo.value, "1 PD");
  const quantidade = item.querySelector('[data-campo="quantidadeDadosDano"]');
  quantidade.value = "4";
  quantidade.dispatchEvent(new window.Event("input", { bubbles: true }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(custo.value, "2 PD");
  const nivel = window.document.querySelector('[name="nivel"]');
  nivel.value = "30";
  nivel.dispatchEvent(new window.Event("input", { bubbles: true }));
  await new Promise((resolve) => setImmediate(resolve));
  const salvo = editor.coletar(item);
  assert.equal(salvo.custo, "0 PD");
  assert.equal(salvo.detalhes.tipoCusto, "ativo");
  const esperado = classes.habilidade("Raio", "", "", 30, { ...salvo.detalhes, custo: 0 }).custo;
  assert.equal(custo.value, `${esperado} PD`);
  const fonte = { tipo: "Personagem", dados: { identificacao: { nivel: "30" }, habilidades: [{ nome: "Raio", ...salvo }] } };
  const acao = require("./equipamento-solo.js").acoes(fonte).find((a) => a.nome === "Raio");
  assert.equal(acao.custoPD, esperado);
  custo.value = "7 PD";
  editor.carregar(item, { detalhes: { nome: "Raio", custo: 7 } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(custo.value, "7 PD");
  assert.equal(custo.readOnly, false);
  dom.window.close();
});

test("habilidade persistente ativa só se aplica a rolagens compatíveis", () => {
  const furtiva = { persistente: true, bonusPericia: { nome: "Furtividade ou Crime", bonus: 2 } };
  assert.equal(habilidades.persistenteCompativel(furtiva, ["Crime"], false), true);
  assert.equal(habilidades.persistenteCompativel(furtiva, ["Luta"], true), false);
  assert.equal(habilidades.persistenteCompativel({ persistente: true, isDano: true }, ["Luta"], true), true);
  assert.equal(habilidades.persistenteCompativel({ ...furtiva, persistente: false }, ["Crime"], false), false);
  assert.equal(habilidades.custoPersistente({ custo: "3" }), 3);
  assert.throws(() => habilidades.custoPersistente({ custo: "passiva" }));
});

test("soma apenas bônus de armadura positivos e válidos das habilidades ativas", () => {
  assert.equal(habilidades.bonusArmaduraTotal([{ bonusArmadura: 48 }, { bonusArmadura: 2 }, { bonusArmadura: 0 }, { bonusArmadura: "x" }, null, {}]), 50);
  assert.equal(habilidades.bonusArmaduraTotal([]), 0);
});
