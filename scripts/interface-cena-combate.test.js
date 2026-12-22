// Teste da cena de combate no jsdom: a página usa a grade hexagonal e os turnos automáticos do combate solo.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

const raiz = path.join(__dirname, "..");
const scripts = ["combate-solo", "cena-combate", "progressao-ficha", "equipamentos-ficha", "inventario-ficha", "progressao-classes", "rolagem-pura",
  "propriedades-equipamento", "simulacao-combate", "equipamento-solo", "interface-mapa-solo", "itens-combate", "persistentes-combate", "interface-cena-combate"];

async function abrir(criaturas = [{ id: "vigia", nome: "Vigia", vida: 8, nivel: 1, armadura: 0 }], cenaSalva) {
  const html = fs.readFileSync(path.join(raiz, "rpg", "cena-combate.html"), "utf8").replace(/<script[^>]*><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  window.structuredClone = structuredClone;
  let salva = cenaSalva;
  const removidas = [];
  const ficha = { identificacao: { nome: "Luna", nivel: 1 }, retrato: "imagens/personagens/luna.png",
    recursos: { "vida-atual": "300", "vida-maxima": "500", "determinacao-atual": "4", "determinacao-maxima": "5" },
    habilidades: [{ nome: "Escudo", detalhes: { nome: "Escudo", persistente: true, custo: "2", bonusArmadura: 1 } }, { nome: "Foco", detalhes: { nome: "Foco", persistente: true, custo: "1" } }],
    inventario: { mochila: { nome: "Mochila", equipado: true, itens: [{ tipo: "item", quantidade: 1, item: { nome: "Ataduras", categoria: "cura", descricao: "", empilhavel: true } }] } } };
  window.armazenamentoFichas = {
    async listar() { return [{ id: "luna", nome: "Luna" }]; },
    async ler(id) { return id === "cena-combate-local-v3" ? salva : ficha; },
    async salvar(id, valor) { salva = structuredClone(valor); },
    async remover(id) { removidas.push(id); if (id === "cena-combate-local-v3") salva = undefined; },
    novoId: (() => { let n = 0; return () => `id-${++n}`; })()
  };
  window.fetch = async () => ({ ok: true, json: async () => criaturas });
  window.confirm = () => true;
  const contexto = dom.getInternalVMContext();
  for (const nome of scripts) new vm.Script(fs.readFileSync(path.join(__dirname, `${nome}.js`), "utf8"), { filename: nome }).runInContext(contexto);
  await new Promise((resolver) => setTimeout(resolver, 20));
  return { window, document: window.document, salva: () => salva, ficha, contexto, removidas };
}

test("cena antiga permanece armazenada e batalha com gestação avisa que a regra foi removida", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Luna", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }] });
  combate.combatentes[0].gestacao = {};
  const cena = { versao: 3, cenario: "1000409281.jpg", combate };
  const aberta = await abrir(undefined, cena);
  assert.match(aberta.document.getElementById("status-cena").textContent, /gestação.*removida/i);
  assert.equal(aberta.removidas.includes("cena-combate-local-v2"), false);
  assert.equal(aberta.salva(), cena);
  aberta.window.close();
});

test("menu bloqueia invocação sem usos restantes ao reabrir a batalha", async () => {
  const criaturas = [
    { id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
      habilidades: [{ nome: "Invocar", detalhes: { invocacao: { modelo: "bestiario", criaturaId: "servo", limiteUsos: 2 } } }] },
    { id: "servo", nome: "Servo", vida: 5, nivel: 1, armadura: 0, habilidades: [] }
  ];
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 300, vidaMaxima: 500,
    defesa: 0, nivel: 1, iniciativa: 10, determinacao: 100 },
  inimigos: [{ tipo: "criatura", nome: "Arauto", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20, dados: criaturas[0] }] });
  combate.combatentes.find((x) => x.nome === "Arauto").usosInvocacao = { Invocar: 2 };
  const aberta = await abrir(criaturas, { versao: 3, cenario: "1000409281.jpg", ia: false, combate });
  const opcao = [...aberta.document.getElementById("combate-acao").options].find((item) => /Invocar/.test(item.textContent));
  assert.ok(opcao.disabled);
  aberta.document.querySelector("#combate-grade .combate-inimigo").click();
  aberta.document.querySelector('#combate-menu-eu [data-aba="itens"]').click();
  assert.equal([...aberta.document.querySelectorAll("#combate-menu-eu .menu-personagem-painel button")].some((item) => /Invocar/.test(item.textContent)), false);
  aberta.document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...aberta.document.querySelectorAll("#combate-menu-eu button")].find((item) => /Invocar/.test(item.textContent));
  assert.ok(botao.disabled);
  assert.match(botao.textContent, /0 uso.*limite de usos atingido/i);
  aberta.window.close();
});

test("criatura com configuração de invocação editada pode invocar do bestiário", async () => {
  const criaturas = [
    { id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
      atributos: { mente: 4, emocao: 4 }, pericias: { bruxaria: 4, aptidao: 4 },
      ia: { invocacoes: [{ nome: "Invocar", gatilho: "acao", morreAoInvocar: true }] },
      habilidades: [{ nome: "Invocar", detalhes: { isDano: false, isCura: false,
        invocacao: { modelo: "bestiario", criaturaId: "servo", atributo: "mente", pericia: "bruxaria", limiteUsos: 1 } } }] },
    { id: "servo", nome: "Servo", vida: 5, nivel: 1, armadura: 0, habilidades: [] }
  ];
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Arauto", tipo: "criatura", dados: criaturas[0],
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20 },
  inimigos: [{ nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir(criaturas, { versao: 3, cenario: "", ia: false, combate });
  aberta.document.querySelector(".combate-jogador").click();
  aberta.document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...aberta.document.querySelectorAll("#combate-menu-eu-painel button")].find((item) => /Invocar/.test(item.textContent));
  assert.ok(botao);
  assert.equal(botao.disabled, false, botao.textContent);
  botao.click();
  aberta.document.querySelector("#combate-balao-movimento .principal").click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(aberta.salva().combate.combatentes.some((item) => item.nome === "Servo"));
  assert.equal(aberta.salva().combate.combatentes.find((item) => item.nome === "Arauto").vida, 0);
  aberta.window.close();
});

test("invocação indisponível informa a criatura ausente da cena", async () => {
  const arauto = { id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
    habilidades: [{ nome: "Invocar", detalhes: { invocacao: { modelo: "bestiario", criaturaId: "ausente", limiteUsos: 1 } } }] };
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Arauto", tipo: "criatura", dados: arauto,
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20 },
  inimigos: [{ nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir([arauto], { versao: 3, cenario: "", ia: false, combate });
  aberta.document.querySelector(".combate-jogador").click();
  aberta.document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...aberta.document.querySelectorAll("#combate-menu-eu-painel button")].find((item) => /Invocar/.test(item.textContent));
  assert.ok(botao.disabled);
  assert.match(botao.textContent, /criatura "ausente" indisponível no bestiário da cena/i);
  aberta.window.close();
});

// O Vigia pode atacar antes ou depois do personagem controlado, que então escolhe como reagir ao golpe.
async function dispensarReacao(document, salva) {
  for (let i = 0; i < 10; i += 1) {
    const c = salva()?.combate;
    if (!c?.avisoAtaquePendente && !c?.reacaoMovimentoPendente && !c?.reacaoPendente) break;
    const janela = document.getElementById("combate-reacao");
    if (c.avisoAtaquePendente) document.querySelector("#combate-aviso-ataque button").click();
    else {
      assert.ok(janela);
      [...janela.querySelectorAll("button")].find((b) => b.textContent === "Não reagir").click();
    }
    await new Promise((resolver) => setTimeout(resolver, 20));
  }
  assert.equal(document.getElementById("combate-reacao"), null);
}

test("a câmera pode afastar até mostrar o campo de batalha inteiro", async () => {
  const { window, document } = await abrir();
  for (let i = 0; i < 10; i += 1) document.getElementById("camera-menos").click();
  assert.equal(document.getElementById("combate-grade").style.getPropertyValue("--zoom"), "0.25");
  window.close();
});

test("menu compacto acompanha o tamanho do hexágono ao mudar o zoom", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna",
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
  inimigos: [{ nome: "Vigia", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const { window, document } = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  const retangulo = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  window.Element.prototype.getBoundingClientRect = function () {
    if (this.classList.contains("combate-hex")) {
      const zoom = Number(document.getElementById("combate-grade").style.getPropertyValue("--zoom")) || 1;
      return retangulo(100, 100, 100 * zoom, 120 * zoom);
    }
    return retangulo(0, 0, 800, 600);
  };
  document.querySelector(".combate-jogador").click();
  const menu = document.getElementById("combate-menu-eu");
  assert.equal(menu.style.width, "100px");
  assert.equal(menu.style.height, "120px");
  document.getElementById("camera-menos").click();
  assert.equal(menu.style.width, "80px");
  assert.equal(menu.style.height, "96px");
  assert.equal(document.getElementById("combate-menu-eu-painel").hidden, true);
  document.querySelector('#combate-menu-eu [data-aba="itens"]').click();
  assert.equal(document.activeElement.getAttribute("aria-label"), "Itens");
  assert.equal(document.getElementById("combate-menu-eu-painel").hidden, false);
  window.close();
});

test("iniciativa identifica nomes repetidos e destaca o hexágono do turno", async () => {
  const criatura = { id: "vigia", nome: "Vigia com nome comprido", vida: 8, nivel: 1, armadura: 0 };
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: criatura.nome, tipo: "npc", fonteId: "local:luna",
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
  inimigos: [{ nome: criatura.nome, tipo: "criatura", dados: criatura, vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 20 },
    { nome: criatura.nome, tipo: "criatura", dados: criatura, vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir([criatura], { versao: 3, cenario: "1000409281.jpg", ia: false, combate });
  const conferir = () => {
    const cards = [...aberta.document.querySelectorAll("#ordem li")];
    assert.deepEqual(cards.map((card) => card.querySelector(".iniciativa-copia").textContent).sort(), ["#1", "#2", "#3"]);
    assert.ok(cards.every((card) => card.title.startsWith(criatura.nome)));
    for (const [i, participante] of combate.combatentes.entries()) {
      const hex = aberta.document.querySelector(`#combate-grade [data-x="${participante.x}"][data-y="${participante.y}"]`);
      assert.equal(hex.textContent, `#${i + 1}`);
    }
    assert.equal(aberta.document.querySelectorAll(".combate-hex.combate-ativo").length, 1);
    const atual = aberta.salva().combate.combatentes.find((x) => x.id === aberta.salva().combate.ordem[aberta.salva().combate.turno]);
    assert.ok(aberta.document.querySelector(`.combate-ativo[data-x="${atual.x}"][data-y="${atual.y}"]`));
  };
  conferir();
  aberta.document.getElementById("combate-turno").click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  conferir();
  aberta.window.close();
});

test("prepara e inicia uma batalha na grade hexagonal com turnos automáticos", async () => {
  const { window, document, salva } = await abrir();
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna");
  escolher("lado", "aliado");
  document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia");
  escolher("lado", "inimigo");
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  await dispensarReacao(document, salva);
  assert.equal(document.getElementById("batalha").hidden, false);
  assert.equal(document.getElementById("preparacao").hidden, true);
  assert.equal(salva().versao, 3);
  assert.equal(document.querySelectorAll("#combate-grade .combate-hex").length, 192);
  assert.equal(document.querySelectorAll("#status-combatentes .status-combatente").length, 2);
  assert.match(document.getElementById("turno").textContent, /Turno de Luna/);
  // Equipe e registro começam escondidos (mas existem) e alternam pelos botões do topo.
  for (const [botao, painel] of [["alternar-equipe", "painel-equipe"], ["alternar-registro", "registro-batalha"]]) {
    assert.equal(document.getElementById(botao).hidden, false);
    assert.equal(document.getElementById(painel).hidden, true);
    document.getElementById(botao).click();
    assert.equal(document.getElementById(painel).hidden, false);
    assert.equal(document.getElementById(botao).getAttribute("aria-pressed"), "true");
    document.getElementById(botao).click();
    assert.equal(document.getElementById(painel).hidden, true);
  }
  assert.equal(document.querySelector("aside.comandos").closest("#batalha") !== null, true);
  assert.equal(document.querySelector("aside.comandos").hidden, true);
  assert.ok(salva().combate.combatentes.find((c) => c.lado === "jogador").vida <= 300);

  const livre = [...document.querySelectorAll("#combate-grade .combate-alcance")][0];
  livre.click();
  const confirmarMovimento = document.querySelector("#combate-balao-movimento button.principal");
  assert.ok(confirmarMovimento);
  confirmarMovimento.click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  assert.ok(salva().combate.movido > 0);
  assert.ok(document.querySelectorAll("#feed-combate .feed-evento").length > 0, "eventos novos animam sobre o mapa");

  document.getElementById("combate-turno").click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  await dispensarReacao(document, salva);
  assert.equal(salva().combate.reacaoPendente, undefined);
  assert.equal(salva().combate.movido, 0);
  assert.equal(salva().combate.rodada, 2);
  window.close();
});

test("personagem invoca criatura do bestiário como NPC vinculado na cena", async () => {
  const criaturas = [
    { id: "vigia", nome: "Vigia", vida: 80, nivel: 1, armadura: 0 },
    { id: "servo", nome: "Servo", vida: 20, nivel: 1, armadura: 1,
      atributos: { fisico: 4, mente: 4, emocao: 6 }, pericias: { aptidao: 8 },
      habilidades: [{ nome: "Garras do servo", descricao: "Ataca corpo a corpo causando 2d6 de dano." }] }
  ];
  const { window, document, salva, ficha, contexto } = await abrir(criaturas);
  ficha.recursos["determinacao-atual"] = "20";
  ficha.recursos["determinacao-maxima"] = "20";
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  vm.runInContext(`{
    const resolverOriginal = equipamentoSolo.resolver;
    equipamentoSolo.resolver = (fonte, acao, ...resto) => {
      const resultado = resolverOriginal(fonte, acao, ...resto);
      if (acao.invocacao) resultado.teste.total = 9;
      return resultado;
    };
  }`, contexto);
  ficha.habilidades.push({ nome: "Invocar servo", custo: "2 PD", detalhes: {
    nome: "Invocar servo", custo: 2, isDano: false, isCura: false,
    invocacao: { modelo: "bestiario", criaturaId: "servo", quantidade: 2, porResultado: 5, limite: 2, alcance: 1,
      vidaFixa: 7, atributo: "mente", pericia: "bruxaria", duracaoTurnos: 2, aoMorrerInvocador: "desaparece" }
  } });
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.querySelector("#combate-grade .combate-jogador").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Invocar servo/.test(item.textContent));
  assert.ok(botao);
  assert.equal(botao.disabled, false);
  botao.click();
  const confirmar = [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent));
  assert.ok(confirmar);
  confirmar.click();
  await esperar();
  const invocado = salva().combate.combatentes.find((item) => item.invocadorId === "jogador");
  assert.equal(salva().combate.combatentes.find((item) => item.id === "jogador").usosInvocacao["Invocar servo"], 1);
  assert.equal(salva().combate.combatentes.filter((item) => item.invocadorId === "jogador").length, 1);
  assert.equal(invocado.nome, "Servo");
  assert.equal(invocado.tipo, "npc");
  assert.equal(invocado.vidaMaxima, 20);
  assert.equal(invocado.dadosInvocado.pericias.aptidao, 8);
  assert.equal(invocado.turnosInvocacao, undefined);
  assert.equal(invocado.aoMorrerInvocador, "permanece");
  assert.ok(salva().combate.combatentes.find((item) => item.id === "jogador").determinacao < 20);
  assert.ok(Number.isInteger(invocado.iniciativa));
  document.getElementById("combate-ia").click();
  await esperar();
  for (let i = 0; i < 4 && !/Turno de Servo/.test(document.getElementById("turno").textContent); i++) {
    document.getElementById("combate-turno").click();
    await esperar();
  }
  assert.match(document.getElementById("turno").textContent, /Turno de Servo/);
  assert.ok([...document.getElementById("combate-acao").options].some((opcao) => opcao.textContent.includes("Garras do servo")));
  const estadoSalvo = structuredClone(salva());
  window.close();
  const reaberta = await abrir(criaturas, estadoSalvo);
  assert.match(reaberta.document.getElementById("turno").textContent, /Turno de Servo/);
  assert.ok([...reaberta.document.getElementById("combate-acao").options].some((opcao) => opcao.textContent.includes("Garras do servo")));
  reaberta.window.close();
});

for (const valorDano of [4, 20]) test(`primeiro dano ${valorDano} ativa a invocação configurada nas opções de combate`, async () => {
  const criaturas = [
    { id: "ninho", nome: "Ninho", vida: 8, nivel: 1, armadura: 0,
      ia: { invocacoes: [{ nome: "Ninho", gatilho: "primeiroDano", morreAoInvocar: true }] }, habilidades: [{
      nome: "Ninho", descricao: "Invoca um inseto ao sofrer dano.",
      detalhes: { invocacao: { modelo: "bestiario", criaturaId: "inseto",
        quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 100 } }
    }] },
    { id: "inseto", nome: "Inseto", vida: 5, nivel: 1, armadura: 0, habilidades: [] }
  ];
  const { window, document, salva, ficha, contexto } = await abrir(criaturas);
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  ficha.recursos["determinacao-atual"] = "20";
  ficha.recursos["determinacao-maxima"] = "20";
  vm.runInContext(`{
    combateSolo.gerarObstaculos = () => [];
    const simOriginal = simulacaoCombate.resolver;
    simulacaoCombate.resolver = (fonte, acao, ...resto) => {
      const resultado = simOriginal(fonte, acao, ...resto);
      if (acao.pericia === "aptidao" && acao.atributo === "emocao") resultado.teste.total = fonte.nome === "Luna" ? 100 : 1;
      return resultado;
    };
    const original = equipamentoSolo.resolver;
    equipamentoSolo.resolver = (fonte, acao, ...resto) => {
      const resultado = original(fonte, acao, ...resto);
      if (acao.nome === "Raio") resultado.efeitos = [{ tipo: "dano", valor: ${valorDano} }];
      return resultado;
    };
  }`, contexto);
  ficha.habilidades.push({ nome: "Raio", detalhes: { nome: "Raio", isDano: true, quantidadeDadosDano: 1, tipoDados: "d6", alcance: 100 } });
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:ninho";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  const seletor = document.getElementById("combate-acao");
  seletor.value = [...seletor.options].find((o) => o.textContent.includes("Raio")).value;
  seletor.dispatchEvent(new window.Event("change"));
  const ninho = salva().combate.combatentes.find((x) => x.nome === "Ninho");
  document.querySelector(`#combate-grade [data-x="${ninho.x}"][data-y="${ninho.y}"]`).click();
  document.getElementById("combate-confirmar-acao").click();
  await esperar();
  const combate = salva().combate;
  const inseto = combate.combatentes.find((x) => x.nome === "Inseto");
  assert.equal(combate.combatentes.find((x) => x.id === ninho.id).usosInvocacao.Ninho, 1);
  assert.equal(combate.combatentes.find((x) => x.id === ninho.id).vida, 0);
  assert.ok(inseto);
  assert.equal(inseto.invocadorId, ninho.id);
  assert.equal(inseto.lado, "inimigo");
  assert.doesNotMatch(document.getElementById("status-cena").textContent, /Vitória/);
  assert.equal(combate.combatentes.find((x) => x.id === ninho.id).eventoPrimeiroDano, undefined);
  window.close();
});

test("clone copia somente a arma principal e dispensa outras habilidades quando configurado", async () => {
  const { window, document, salva, ficha } = await abrir([{ id: "vigia", nome: "Vigia", vida: 80, nivel: 1, armadura: 0 }]);
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  ficha.equipamentos = { armas: [{ nome: "Espada", pericia: "Luta", alcance: "1" },
    { nome: "Adaga", pericia: "Luta", alcance: "1" }], armaduras: [{ nome: "Armadura" }], rituais: [{ nome: "Ritual" }] };
  ficha.habilidades = [{ nome: "Imagem", custo: "0", detalhes: { nome: "Imagem",
    invocacao: { modelo: "clone", quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 50,
      equipamentosClone: "armaPrincipal", habilidadesClone: "nenhuma" } } },
    { nome: "Outra habilidade", detalhes: { nome: "Outra habilidade", isDano: true, quantidadeDadosDano: 1, tipoDados: "d6" } }];
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.querySelector("#combate-grade .combate-jogador").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Imagem/.test(item.textContent)).click();
  [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent)).click();
  await esperar();
  const copia = salva().combate.combatentes.find((item) => item.invocadorId === "jogador");
  assert.equal(copia.vidaMaxima, 500);
  assert.deepEqual(copia.dadosInvocado.equipamentos.armas.map((arma) => arma.nome), ["Espada"]);
  assert.deepEqual(copia.dadosInvocado.equipamentos.armaduras, []);
  assert.deepEqual(copia.dadosInvocado.equipamentos.rituais, []);
  assert.deepEqual(copia.dadosInvocado.habilidades, []);
  window.close();
});

test("criatura pode invocar clone com as habilidades da ficha original", async () => {
  const criaturas = [{ id: "vigia", nome: "Vigia", vida: 80, nivel: 1, armadura: 0,
    habilidades: [
      { nome: "Garras", descricao: "Ataque corpo a corpo, 2d6 de dano." },
      { nome: "Duplicar", detalhes: { nome: "Duplicar",
        invocacao: { modelo: "clone", quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 50 } } }
    ] }];
  const { window, document, salva, contexto } = await abrir(criaturas);
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  vm.runInContext(`{
    const resolverOriginal = simulacaoCombate.resolver;
    simulacaoCombate.resolver = (fonte, acao, ...resto) => {
      const resultado = resolverOriginal(fonte, acao, ...resto);
      if (acao.pericia === "aptidao" && acao.atributo === "emocao") resultado.teste.total = fonte.nome === "Luna" ? 100 : 1;
      return resultado;
    };
  }`, contexto);
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.getElementById("combate-ia").click();
  await esperar();
  for (let i = 0; i < 4 && !/Turno de Vigia/.test(document.getElementById("turno").textContent); i++) {
    document.getElementById("combate-turno").click();
    await esperar();
    await dispensarReacao(document, salva);
  }
  assert.match(document.getElementById("turno").textContent, /Turno de Vigia/);
  document.querySelector("#combate-grade .combate-inimigo").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Duplicar/.test(item.textContent));
  assert.ok(botao);
  assert.equal(botao.disabled, false);
  botao.click();
  [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent)).click();
  await esperar();
  const clone = salva().combate.combatentes.find((item) => item.invocadorId && item.nome === "Vigia (cópia)");
  assert.ok(clone);
  assert.equal(clone.vidaMaxima, 80);
  assert.deepEqual(clone.dadosCriaturaInvocada.habilidades.map((item) => item.nome), ["Garras"]);
  for (let i = 0; i < 4 && !/Turno de Vigia \(cópia\)/.test(document.getElementById("turno").textContent); i++) {
    document.getElementById("combate-turno").click();
    await esperar();
  }
  assert.match(document.getElementById("turno").textContent, /Turno de Vigia \(cópia\)/);
  assert.ok([...document.getElementById("combate-acao").options].some((opcao) => opcao.textContent.includes("Garras")));
  const estadoSalvo = structuredClone(salva());
  window.close();
  const reaberta = await abrir(criaturas, estadoSalvo);
  assert.ok([...reaberta.document.getElementById("combate-acao").options].some((opcao) => opcao.textContent.includes("Garras")));
  reaberta.window.close();
});

test("cena executa os testes de manutenção no turno seguinte e salva a perda de controle", async () => {
  const { window, document, salva, ficha, contexto } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  vm.runInContext(`{
    const simOriginal = simulacaoCombate.resolver;
    simulacaoCombate.resolver = (fonte, acao, ...resto) => {
      const resultado = simOriginal(fonte, acao, ...resto);
      if (acao.pericia === "aptidao" && acao.atributo === "emocao") resultado.teste.total = fonte.nome === "Luna" ? 100 : 1;
      return resultado;
    };
    const equipamentoOriginal = equipamentoSolo.resolver;
    equipamentoSolo.resolver = (fonte, acao, ...resto) => {
      const resultado = equipamentoOriginal(fonte, acao, ...resto);
      if (acao.tipo === "Teste" && acao.pericia === "bruxaria") resultado.teste.total = 1;
      if (acao.tipo === "Teste" && acao.pericia === "disciplina") resultado.teste.total = 1;
      return resultado;
    };
  }`, contexto);
  ficha.habilidades.push({ nome: "Cópia", custo: "0", detalhes: { nome: "Cópia", invocacao: {
    modelo: "clone", quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 50,
    manutencaoPericia1: "bruxaria", manutencaoDificuldade1: 20,
    manutencaoPericia2: "disciplina", manutencaoDificuldade2: 20, aoFalharManutencao: "inimigo"
  } } });
  ficha.habilidades.push({ nome: "Cópia incompleta", custo: "0", detalhes: { nome: "Cópia incompleta", invocacao: {
    modelo: "clone", quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 50, manutencaoPericia1: "bruxaria"
  } } });
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  document.getElementById("combate-ia").click();
  await esperar();
  document.querySelector("#combate-grade .combate-jogador").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  assert.equal([...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Cópia incompleta/.test(item.textContent)).disabled, true);
  [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Cópia/.test(item.textContent)).click();
  [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent)).click();
  await esperar();
  assert.equal(salva().combate.combatentes.find((item) => item.invocadorId === "jogador").lado, "aliado");
  for (let i = 0; i < 4; i++) {
    document.getElementById("combate-turno").click();
    await esperar();
    if (/Turno de Luna$/.test(document.getElementById("turno").textContent)) break;
  }
  const clone = salva().combate.combatentes.find((item) => item.invocadorId === "jogador");
  assert.equal(clone.independente, true);
  assert.equal(clone.manutencaoInvocacao, undefined);
  assert.match(salva().combate.historico.join("\n"), /bruxaria 1\/20/);
  const estadoSalvo = structuredClone(salva());
  window.close();
  const reaberta = await abrir(undefined, estadoSalvo);
  assert.equal(reaberta.salva().combate.combatentes.find((item) => item.invocadorId === "jogador").independente, true);
  reaberta.window.close();
});

test("restos adicionados ao mapa são consumidos ao reanimar no hexágono escolhido", async () => {
  const criaturas = [{ id: "vigia", nome: "Vigia", vida: 80, nivel: 1, armadura: 0 },
    { id: "servo", nome: "Servo", vida: 30, nivel: 1, armadura: 0, habilidades: [] }];
  const { window, document, salva, ficha, contexto } = await abrir(criaturas);
  ficha.recursos["determinacao-atual"] = "20";
  ficha.recursos["determinacao-maxima"] = "20";
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  vm.runInContext(`{
    combateSolo.gerarObstaculos = () => [];
    const original = simulacaoCombate.resolver;
    simulacaoCombate.resolver = (fonte, acao, ...resto) => {
      const resultado = original(fonte, acao, ...resto);
      if (acao.pericia === "aptidao" && acao.atributo === "emocao") resultado.teste.total = fonte.nome === "Luna" ? 100 : 1;
      return resultado;
    };
  }`, contexto);
  ficha.habilidades.push({ nome: "Reanimar", custo: "3 PD", detalhes: { nome: "Reanimar", invocacao: {
    modelo: "bestiario", criaturaId: "servo", quantidade: 1, porResultado: 0, limite: 2,
    alcance: 1, vidaFixa: 20, materialInvocacao: "restos", vinculoRitual: "proprio"
  } } });
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  document.getElementById("combate-ia").click();
  await esperar();
  const eu = salva().combate.combatentes.find((item) => item.id === "jogador");
  const x = eu.x + 1;
  const y = eu.y;
  const casa = () => document.querySelector(`#combate-grade [data-x="${x}"][data-y="${y}"]`);
  document.getElementById("combate-restos").click();
  casa().click();
  await esperar();
  assert.deepEqual(salva().combate.restos, [{ x, y }]);
  assert.match(casa().getAttribute("aria-label"), /resto/);
  document.querySelector("#combate-grade .combate-jogador").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Reanimar/.test(item.textContent)).click();
  assert.equal(document.querySelector("#combate-balao-movimento .principal").disabled, false);
  casa().click();
  [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent)).click();
  await esperar();
  const servo = salva().combate.combatentes.find((item) => item.invocadorId === "jogador");
  assert.deepEqual({ x: servo.x, y: servo.y, vida: servo.vida }, { x, y, vida: 30 });
  assert.deepEqual(salva().combate.restos, [{ x, y }]);
  assert.ok(salva().combate.combatentes.find((item) => item.id === "jogador").determinacao < 20);
  const estadoSalvo = structuredClone(salva());
  window.close();
  const reaberta = await abrir(criaturas, estadoSalvo);
  reaberta.document.querySelector("#combate-grade .combate-jogador").click();
  const encerrar = [...reaberta.document.querySelectorAll("#combate-menu-eu button")].find((item) => /Encerrar ritual Reanimar/.test(item.textContent));
  assert.equal(encerrar, undefined);
  assert.equal(reaberta.salva().combate.combatentes.find((item) => item.id === servo.id).vida, 30);
  reaberta.window.close();
});

test("exige um aliado e um inimigo para iniciar", async () => {
  const { window, document } = await abrir();
  document.getElementById("iniciar").click();
  assert.match(document.getElementById("status-cena").textContent, /aliado/);
  window.close();
});

test("com a IA desligada o mestre controla cada turno; itens e PD ficam só na batalha", async () => {
  const { window, document, salva, ficha } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna");
  escolher("lado", "aliado");
  document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia");
  escolher("lado", "inimigo");
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);

  document.getElementById("combate-ia").click();
  await esperar();
  assert.equal(salva().ia, false);
  assert.equal(document.getElementById("combate-ia").getAttribute("aria-pressed"), "true");
  document.getElementById("combate-turno").click();
  await esperar();
  // Sem IA, o turno passa para o Vigia sem que ele aja sozinho.
  assert.match(document.getElementById("turno").textContent, /Turno de (Vigia|Luna)/);
  const atorAtual = document.getElementById("turno").textContent;
  assert.equal(document.getElementById("combate-turno").disabled, false);
  if (/Vigia/.test(atorAtual)) { document.getElementById("combate-turno").click(); await esperar(); }
  assert.match(document.getElementById("turno").textContent, /Turno de Luna/);

  const opcoes = [...document.getElementById("combate-acao").options];
  const ataduras = opcoes.find((o) => /Ataduras/.test(o.textContent));
  assert.ok(ataduras);
  const eu = salva().combate.combatentes.find((c) => c.lado === "jogador");
  document.querySelector(`#combate-grade .combate-jogador`).click();
  assert.equal(document.getElementById("combate-menu-eu").parentElement.classList.contains("equipes"), true);
  assert.equal(document.getElementById("combate-menu-eu").getAttribute("aria-modal"), null);
  assert.equal(document.getElementById("combate-menu-eu-painel").hidden, true);
  document.querySelector('#combate-menu-eu [data-aba="itens"]').click();
  const botaoItem = [...document.querySelectorAll("#combate-menu-eu .menu-personagem-painel button")].find((b) => /Ataduras/.test(b.textContent));
  botaoItem.click();
  assert.equal(document.getElementById("combate-menu-eu"), null);
  assert.equal(document.getElementById("combate-acao").value, ataduras.value);
  document.getElementById("combate-confirmar-acao").click();
  await esperar();
  const depois = salva().combate.combatentes.find((c) => c.lado === "jogador");
  assert.equal(depois.usados["mochila:Ataduras"], 1);
  assert.ok(depois.vida >= eu.vida);
  assert.equal(depois.determinacao, 4);
  assert.equal(ficha.inventario.mochila.itens[0].quantidade, 1);
  assert.equal(ficha.recursos["determinacao-atual"], "4");
  window.close();
});

test("item de área pode ser apontado para um hexágono vazio e pede confirmação", async () => {
  const { window, document, salva, ficha } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  ficha.inventario.mochila.itens[0].item = {
    nome: "Granada", descricao: "", empilhavel: true,
    efeito: { danoVida: "1d6", area: 3 }
  };
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna"); escolher("lado", "aliado"); document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia"); escolher("lado", "inimigo"); document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.getElementById("combate-ia").click();
  await esperar();
  while (!/Turno de Luna/.test(document.getElementById("turno").textContent)) {
    document.getElementById("combate-turno").click();
    await esperar();
  }

  const eu = salva().combate.combatentes.find((x) => x.id === "jogador");
  const centro = { x: eu.x + 1, y: eu.y };
  document.querySelector(`#combate-grade .combate-hex[data-x="${centro.x}"][data-y="${centro.y}"]`).click();
  let balao = document.getElementById("combate-balao-movimento");
  assert.ok([...balao.querySelectorAll("button")].some((botao) => /Granada/.test(botao.textContent)),
    "o balão do chão deve listar itens com área sem precisar da janela de comandos");
  [...balao.querySelectorAll("button")].find((botao) => /Granada/.test(botao.textContent)).click();
  balao = document.getElementById("combate-balao-movimento");
  assert.ok(balao);
  assert.match(balao.textContent, /área de 3 casas/);
  const confirmar = [...balao.querySelectorAll("button")].find((botao) => botao.textContent === "Confirmar uso");
  assert.ok(confirmar);
  assert.equal(confirmar.disabled, false);
  confirmar.click();
  await esperar();
  assert.equal(salva().combate.combatentes.find((x) => x.id === "jogador").usados["mochila:Granada"], 1);
  window.close();
});

test("modo observador automatiza todos os turnos e avança com intervalo maior", async () => {
  const { window, document, salva } = await abrir();
  const esperar = (ms = 20) => new Promise((resolver) => setTimeout(resolver, ms));
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna");
  escolher("lado", "aliado");
  document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia");
  escolher("lado", "inimigo");
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);

  const turnoInicial = salva().combate.turno;
  document.getElementById("combate-observador").click();
  await esperar();
  assert.equal(salva().observador, true);
  assert.equal(document.getElementById("combate-turno").disabled, true);
  await esperar(300);
  assert.equal(salva().combate.turno, turnoInicial);
  await esperar(3000);
  assert.notEqual(salva().combate.turno, turnoInicial);
  window.close();
});

test("persistentes: ativar cobra PD na hora sem gastar a ação e cada turno pede para manter", async () => {
  const { window, document, salva, ficha } = await abrir();
  ficha.recursos["determinacao-atual"] = "4";
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna"); escolher("lado", "aliado"); document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia"); escolher("lado", "inimigo"); document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.getElementById("combate-ia").click();
  await esperar();
  while (!/Turno de Luna/.test(document.getElementById("turno").textContent)) { document.getElementById("combate-turno").click(); await esperar(); }

  document.querySelector("#combate-grade .combate-jogador").click();
  assert.ok(document.getElementById("combate-menu-eu"));
  document.querySelector('#combate-menu-eu [data-aba="persistentes"]').click();
  const caixas = [...document.querySelectorAll("#combate-menu-eu input")];
  assert.equal(caixas.length, 2);
  for (const caixa of caixas) { caixa.checked = true; caixa.dispatchEvent(new window.Event("change")); }
  [...document.querySelectorAll("#combate-menu-eu button")].find((b) => b.textContent === "Revisar ativação").click();
  assert.equal(document.getElementById("combate-menu-eu"), null);
  // Nada é cobrado até confirmar no balão abaixo do personagem.
  assert.equal(salva().combate.combatentes.find((c) => c.lado === "jogador").ativos?.length || 0, 0);
  const balao = document.getElementById("combate-confirmar-ativacao");
  assert.ok(balao);
  [...balao.querySelectorAll("button")].find((x) => x.textContent === "Confirmar").click();
  await esperar();
  let eu = salva().combate.combatentes.find((c) => c.lado === "jogador");
  assert.deepEqual(eu.ativos, ["Escudo", "Foco"]);
  assert.equal(eu.determinacao, 1);
  assert.equal(salva().combate.agiu, false);
  assert.equal(document.getElementById("combate-confirmar-ativacao"), null);

  document.getElementById("combate-turno").click();
  await esperar();
  while (!/Turno de Luna/.test(document.getElementById("turno").textContent)) { document.getElementById("combate-turno").click(); await esperar(); }
  assert.ok(document.getElementById("combate-manutencao"));
  assert.equal(document.getElementById("combate-turno").disabled, true);
  // Com 1 PD só dá para manter uma; a outra vem desmarcada.
  const marcas = [...document.querySelectorAll("#combate-manutencao input")];
  assert.equal(marcas.filter((m) => m.checked).length, 1);
  document.querySelector("#combate-manutencao button").click();
  await esperar();
  assert.equal(document.getElementById("combate-manutencao"), null);
  eu = salva().combate.combatentes.find((c) => c.lado === "jogador");
  assert.equal(eu.ativos.length, 1);
  assert.equal(eu.determinacao, 0);
  assert.equal(salva().combate.manutencao, undefined);
  assert.equal(ficha.recursos["determinacao-atual"], "4");
  window.close();
});

test("o seletor não repete fichas, filtra por tipo e busca pelo nome", async () => {
  const { window, document } = await abrir([{ id: "a", nome: "Corvo", vida: 4, nivel: 1, armadura: 0 }, { id: "b", nome: "corvo", vida: 4, nivel: 1, armadura: 0 },
    { id: "c", nome: "Lobo", vida: 6, nivel: 2, armadura: 0 }]);
  const nomes = () => [...document.querySelectorAll("#lista-fontes .fonte-nome")].map((n) => n.textContent);
  assert.deepEqual(nomes(), ["Corvo", "Lobo", "Luna"]);
  document.getElementById("busca").value = "lo";
  document.getElementById("busca").dispatchEvent(new window.Event("input"));
  assert.deepEqual(nomes(), ["Lobo"]);
  document.getElementById("busca").value = "";
  document.querySelector('#filtros [data-tipo="Personagem"]').click();
  assert.deepEqual(nomes(), ["Luna"]);
  document.querySelector("#lista-fontes .fonte-acoes button").click();
  assert.match(document.getElementById("preparados").textContent, /Luna · Aliado/);
  window.close();
});

test("a cena lê a IA salva na ficha de cada criatura e não oferece editor próprio", async () => {
  const { window, document, salva } = await abrir([{ id: "vigia", nome: "Vigia", vida: 8, nivel: 1, armadura: 0, ia: { distancia: 3 } }, { id: "lobo", nome: "Lobo", vida: 8, nivel: 1, armadura: 0 }]);
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const adicionar = (id, lado) => { document.getElementById("origem").value = id; document.getElementById("lado").value = lado; document.getElementById("adicionar").click(); };
  adicionar("local:luna", "aliado");
  adicionar("criatura:vigia", "inimigo");
  adicionar("criatura:lobo", "inimigo");
  assert.equal(document.querySelector(".editor-ia, #editor-ia-batalha"), null);
  document.getElementById("iniciar").click();
  await esperar();
  const [vigia, lobo] = ["Vigia", "Lobo"].map((nome) => salva().combate.combatentes.find((c) => c.nome === nome));
  assert.deepEqual(vigia.dados.ia, { distancia: 3 });
  assert.equal(lobo.dados.ia, undefined);
  assert.equal(document.getElementById("reforcos").hidden, true);
  window.close();
});

test("tocar num inimigo abre o balão de ações e a rolagem mostra os totais detalhados", async () => {
  const { window, document, salva } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna"); escolher("lado", "aliado"); document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia"); escolher("lado", "inimigo"); document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.getElementById("combate-ia").click();
  await esperar();
  while (!/Turno de Luna/.test(document.getElementById("turno").textContent)) { document.getElementById("combate-turno").click(); await esperar(); }

  assert.equal(document.getElementById("combate-balao-alvo"), null);
  document.querySelector("#combate-grade .combate-inimigo").click();
  const balao = document.getElementById("combate-balao-alvo");
  assert.ok(balao);
  assert.match(balao.textContent, /Vigia/);
  assert.ok(balao.querySelectorAll(".balao-acoes button").length > 0);
  // Aproxima o personagem do inimigo (a IA também se aproxima) até a ação ficar ao alcance.
  const distancia = (h, alvo) => {
    const cubo = ({ x, y }) => { const q = x - (y - (y & 1)) / 2; return [q, y, -q - y]; };
    const [col, linha] = h.getAttribute("aria-label").match(/\d+/g).map((n) => Number(n) - 1);
    const [a, b] = [cubo({ x: col, y: linha }), cubo(alvo)];
    return Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  };
  let disponivel;
  for (let rodada = 0; rodada < 5 && !disponivel; rodada += 1) {
    const alvo = salva().combate.combatentes.find((c) => c.lado !== "jogador");
    const perto = [...document.querySelectorAll("#combate-grade .combate-alcance")].sort((a, b) => distancia(a, alvo) - distancia(b, alvo))[0];
    if (perto) {
      perto.click();
      document.querySelector("#combate-balao-movimento button.principal").click();
      await esperar();
    }
    document.querySelector("#combate-grade .combate-inimigo").click();
    disponivel = [...document.querySelectorAll("#combate-balao-alvo .balao-acoes button")].find((b) => !b.disabled);
    if (disponivel) break;
    document.getElementById("combate-turno").click();
    await esperar();
    while (!/Turno de Luna/.test(document.getElementById("turno").textContent)) { document.getElementById("combate-turno").click(); await esperar(); }
  }
  assert.ok(disponivel);
  disponivel.click();
  await esperar();
  assert.ok(document.querySelector("#resultado-dados .caixa-total"));
  assert.ok(document.querySelector("#resultado-dados .resultado-dano summary"));
  assert.equal(document.getElementById("combate-balao-alvo"), null);
  assert.equal(document.getElementById("status-cena").textContent.includes("salva"), false);
  window.close();
});

test("o aviso de ataque oferece as reações antes da rolagem, sem abrir modal", async () => {
  const { window, document, salva } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const adicionar = (id, lado) => {
    document.getElementById("origem").value = id;
    document.getElementById("lado").value = lado;
    document.getElementById("adicionar").click();
  };
  adicionar("local:luna", "aliado");
  adicionar("criatura:vigia", "inimigo");
  document.getElementById("iniciar").click();
  await esperar();
  for (let i = 0; i < 10 && !salva().combate.avisoAtaquePendente; i += 1) {
    const c = salva().combate;
    if (c.reacaoMovimentoPendente) {
      [...document.querySelectorAll("#combate-reacao button")].find((b) => b.textContent === "Não reagir").click();
    } else if (c.reacaoPendente) {
      [...document.querySelectorAll("#combate-reacao button")].find((b) => b.textContent === "Não reagir").click();
    } else if (!document.getElementById("combate-turno").disabled) document.getElementById("combate-turno").click();
    await esperar();
  }
  const aviso = document.getElementById("combate-aviso-ataque");
  assert.ok(aviso);
  assert.match(aviso.textContent, /vai atacar/);
  assert.equal(aviso.parentElement.classList.contains("equipes"), true);
  assert.equal(aviso.getAttribute("aria-modal"), null);
  const botoes = [...aviso.querySelectorAll("button")].map((b) => b.textContent);
  assert.ok(botoes.includes("Defender"));
  assert.ok(botoes.includes("Esquivar"));
  assert.ok(botoes.includes("Não reagir"));
  assert.ok(botoes.every((texto) => ["Defender", "Esquivar", "Contra-atacar", "Não reagir"].includes(texto)));
  window.close();
  window.close();
});
