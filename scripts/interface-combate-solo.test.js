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
  window.equipamentoSolo = { persistentes: () => [], acoes: () => [], armaPrincipal: () => null,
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
