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

async function abrir(criaturas = [{ id: "vigia", nome: "Vigia", vida: 8, nivel: 1, armadura: 0 }]) {
  const html = fs.readFileSync(path.join(raiz, "rpg", "cena-combate.html"), "utf8").replace(/<script[^>]*><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  let salva;
  const ficha = { identificacao: { nome: "Luna", nivel: 1 }, retrato: "imagens/personagens/luna.png",
    recursos: { "vida-atual": "300", "vida-maxima": "500", "determinacao-atual": "4", "determinacao-maxima": "5" },
    habilidades: [{ nome: "Escudo", detalhes: { nome: "Escudo", persistente: true, custo: "2", bonusArmadura: 1 } }, { nome: "Foco", detalhes: { nome: "Foco", persistente: true, custo: "1" } }],
    inventario: { mochila: { nome: "Mochila", equipado: true, itens: [{ tipo: "item", quantidade: 1, item: { nome: "Ataduras", categoria: "cura", descricao: "", empilhavel: true } }] } } };
  window.armazenamentoFichas = {
    async listar() { return [{ id: "luna", nome: "Luna" }]; },
    async ler(id) { return id === "cena-combate-local-v3" ? salva : ficha; },
    async salvar(id, valor) { salva = structuredClone(valor); },
    async remover(id) { if (id === "cena-combate-local-v3") salva = undefined; },
    novoId: (() => { let n = 0; return () => `id-${++n}`; })()
  };
  window.fetch = async () => ({ ok: true, json: async () => criaturas });
  window.confirm = () => true;
  const contexto = dom.getInternalVMContext();
  for (const nome of scripts) new vm.Script(fs.readFileSync(path.join(__dirname, `${nome}.js`), "utf8"), { filename: nome }).runInContext(contexto);
  await new Promise((resolver) => setTimeout(resolver, 20));
  return { window, document: window.document, salva: () => salva, ficha };
}

// O Vigia pode atacar antes ou depois do personagem controlado, que então escolhe como reagir ao golpe.
async function dispensarReacao(document, salva) {
  if (!salva().combate.reacaoPendente) return;
  const janela = document.getElementById("combate-reacao");
  assert.ok(janela);
  [...janela.querySelectorAll("button")].find((b) => b.textContent === "Não reagir").click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  assert.equal(document.getElementById("combate-reacao"), null);
}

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
  assert.equal(document.querySelectorAll("#combate-grade .combate-hex").length, 80);
  assert.equal(document.querySelectorAll("#status-combatentes .status-combatente").length, 2);
  assert.match(document.getElementById("turno").textContent, /Turno de Luna/);
  assert.ok(salva().combate.combatentes.find((c) => c.lado === "jogador").vida <= 300);

  const livre = [...document.querySelectorAll("#combate-grade .combate-alcance")][0];
  livre.click();
  assert.equal(document.getElementById("combate-confirmar-mover").disabled, false);
  document.getElementById("combate-confirmar-mover").click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  assert.ok(salva().combate.movido > 0);

  document.getElementById("combate-turno").click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  await dispensarReacao(document, salva);
  assert.equal(salva().combate.reacaoPendente, undefined);
  assert.equal(salva().combate.movido, 0);
  assert.equal(salva().combate.rodada, 2);
  window.close();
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

test("persistentes: ativar cobra PD na hora sem gastar a ação e cada turno pede para manter", async () => {
  const { window, document, salva, ficha } = await abrir();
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
