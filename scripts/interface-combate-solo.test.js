const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const combateSolo = require("./combate-solo.js");

test("modo solo mostra aviso antes da rolagem e continua após a escolha", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "solo.html"), "utf8")
    .replace(/<script[^>]*><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only" });
  const { window } = dom;
  combateSolo.definirGrade(10, 8);
  const c = combateSolo.iniciar({
    jogador: { nome: "Jogador", vida: 20, vidaMaxima: 20, defesa: 0, nivel: 1, iniciativa: 5 },
    inimigos: [{ nome: "Criatura", tipo: "criatura", dados: {}, vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 10 }]
  });

  Object.assign(c.combatentes[0], { x: 4, y: 4 });
  Object.assign(c.combatentes[1], { x: 5, y: 4 });
  c.avisoAtaquePendente = { atacanteId: "inimigo-1", alvoId: "jogador",
    acao: { nome: "Golpe", tipo: "Arma", alcanceTexto: "1" } };
  let estado = { personagem: { nome: "Jogador", vida: 20, vidaMaxima: 20, determinacao: 0, determinacaoMaxima: 0 },
    ativos: [], combate: c };
  let rolagens = 0;
  window.combateSolo = combateSolo;
  window.simulacaoCombate = { resolver: () => { rolagens++; return { teste: { total: 10 }, efeitos: [{ tipo: "dano", valor: 5 }] }; } };
  window.equipamentoSolo = { persistentes: () => [], acoes: () => [], armaPrincipal: () => null, resolver: (...args) => window.simulacaoCombate.resolver(...args),
    containers: () => ({}), armadura: () => ({ defesa: 0 }) };
  window.itensCombate = { acoes: () => [], comMunicao: (acoes) => acoes };
  window.persistentesCombate = { pendentes: () => [] };
  window.solo = { ajustarRecurso: (base, campo, valor) => ({ ...base, personagem: { ...base.personagem, [campo]: valor } }) };
  const contexto = dom.getInternalVMContext();
  vm.runInContext(fs.readFileSync(path.join(__dirname, "interface-combate-solo.js"), "utf8"), contexto);
  window.criarCombateSolo({ obterEstado: () => estado, atualizar: (novo) => { estado = novo; },
    obterFonte: () => ({ dados: {} }), obterFontes: () => new Map(), obterAcoes: () => [],
    obterEncontro: () => null, aviso: () => {}, aoVencer: () => {} }).desenhar();
  try {
    assert.match(window.document.getElementById("combate-reacao").textContent, /vai atacar/);
    assert.equal(rolagens, 0);
    [...window.document.querySelectorAll("#combate-reacao button")].find((b) => b.textContent === "Não reagir").click();
    assert.equal(rolagens, 1);
    assert.equal(estado.personagem.vida, 15);
    assert.equal(combateSolo.atual(estado.combate).id, "jogador");
  } finally { window.close(); }
});

test("modo solo pausa a IA para o teste manual de NPC morrendo", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "solo.html"), "utf8")
    .replace(/<script[^>]*><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only" });
  const { window } = dom;
  combateSolo.definirGrade(10, 8);
  let combate = combateSolo.iniciar({
    jogador: { nome: "Jogador", vida: 20, vidaMaxima: 20, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "NPC", tipo: "npc", fonteId: "npc", vida: 1, vidaMaxima: 1, defesa: 0, nivel: 1, iniciativa: 5 }]
  });
  combate = combateSolo.usarAcao(combate, "inimigo-1",
    { nome: "Tiro", tipo: "Arma", alcanceTexto: "Longo" }, { efeitos: [{ tipo: "dano", valor: 1 }] });
  let estado = { personagem: { nome: "Jogador", vida: 20, vidaMaxima: 20 }, ativos: [], combate };
  window.combateSolo = combateSolo;
  window.simulacaoCombate = {};
  window.equipamentoSolo = { persistentes: () => [], acoes: () => [], armaPrincipal: () => null, containers: () => ({}), armadura: () => ({ defesa: 0 }),
    resolver: () => ({ teste: { total: 15, critico: false }, dados: [{ tipo: "teste", valor: 15 }] }) };
  window.itensCombate = { acoes: () => [], comMunicao: (acoes) => acoes };
  window.persistentesCombate = { pendentes: () => [] };
  window.solo = { ajustarRecurso: (base, campo, valor) => ({ ...base, personagem: { ...base.personagem, [campo]: valor } }) };
  vm.runInContext(fs.readFileSync(path.join(__dirname, "interface-combate-solo.js"), "utf8"), dom.getInternalVMContext());
  const ui = window.criarCombateSolo({ obterEstado: () => estado, atualizar: (novo) => { estado = novo; ui.desenhar(); },
    obterFonte: () => ({ dados: {} }), obterFontes: () => new Map([["npc", { dados: {} }]]), obterAcoes: () => [],
    obterEncontro: () => null, aviso: () => {}, aoVencer: () => {} });
  try {
    ui.ligar();
    ui.desenhar();
    window.document.getElementById("combate-turno").click();
    assert.equal(combateSolo.atual(estado.combate).id, "inimigo-1");
    assert.match(window.document.getElementById("combate-status").textContent, /Físico \+ Vigor/);
    assert.equal(window.document.getElementById("combate-turno").disabled, false);
    window.document.getElementById("combate-teste-morte").click();
    assert.equal(estado.combate.combatentes[1].consequencias.dificuldadeMorte, 12);
    assert.match(estado.combate.historico.at(-1), /15 contra 10, sucesso/);
    window.document.getElementById("combate-teste-morte").click();
    assert.equal(estado.combate.combatentes[1].consequencias.dificuldadeMorte, 14);
    window.document.getElementById("combate-turno").click();
    assert.equal(combateSolo.atual(estado.combate).id, "jogador");
  } finally { window.close(); }
});

test("IA de NPC ativa, mantém e encerra persistente conforme a determinação", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "solo.html"), "utf8")
    .replace(/<script[^>]*><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only" });
  const { window } = dom;
  combateSolo.definirGrade(10, 8);
  const combate = combateSolo.iniciar({
    jogador: { nome: "Jogador", vida: 20, vidaMaxima: 20, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "NPC", tipo: "npc", fonteId: "npc", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1,
      determinacao: 4, determinacaoMaxima: 4, iniciativa: 5 }]
  });
  let estado = { personagem: { nome: "Jogador", vida: 20, vidaMaxima: 20 }, ativos: [], combate };
  window.combateSolo = combateSolo;
  window.simulacaoCombate = {};
  window.equipamentoSolo = { persistentes: () => [{ nome: "Escudo", custo: 2 }],
    acoes: () => [], armaPrincipal: () => null, containers: () => ({}),
    armadura: (_dados, ativos) => ({ defesa: ativos.includes("Escudo") ? 3 : 0 }) };
  window.itensCombate = { acoes: () => [], comMunicao: (acoes) => acoes };
  window.persistentesCombate = require("./persistentes-combate.js");
  window.solo = { ajustarRecurso: (base, campo, valor) => ({ ...base, personagem: { ...base.personagem, [campo]: valor } }) };
  vm.runInContext(fs.readFileSync(path.join(__dirname, "interface-combate-solo.js"), "utf8"), dom.getInternalVMContext());
  const ui = window.criarCombateSolo({ obterEstado: () => estado, atualizar: (novo) => { estado = novo; ui.desenhar(); },
    obterFonte: () => ({ dados: {} }), obterFontes: () => new Map([["npc", { dados: {} }]]), obterAcoes: () => [],
    obterEncontro: () => null, aviso: () => {}, aoVencer: () => {} });
  try {
    ui.ligar();
    ui.desenhar();
    const inimigo = () => estado.combate.combatentes.find((x) => x.id === "inimigo-1");
    window.document.getElementById("combate-turno").click();
    assert.equal(inimigo().determinacao, 2);
    assert.equal(inimigo().defesa, 3);
    window.document.getElementById("combate-turno").click();
    assert.equal(inimigo().determinacao, 0);
    assert.equal(inimigo().defesa, 3);
    window.document.getElementById("combate-turno").click();
    assert.equal(inimigo().determinacao, 0);
    assert.equal(inimigo().defesa, 0);
    assert.equal(inimigo().ativos.includes("Escudo"), false);
  } finally { window.close(); }
});
