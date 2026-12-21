const test = require("node:test");
const assert = require("node:assert/strict");
const cena = require("./cena-combate.js");
const combateSolo = require("./combate-solo.js");

const combate = combateSolo.iniciar({
  jogador: { nome: "Heroína", nivel: 1, vida: 10, vidaMaxima: 10, defesa: 0, iniciativa: 5 },
  inimigos: [{ nome: "Vigia", nivel: 1, vida: 8, vidaMaxima: 8, defesa: 0, iniciativa: 3 }]
});

test("aceita uma cena com combate hexagonal válido", () => {
  const salva = { versao: 3, cenario: "", combate };
  assert.equal(cena.validar(salva), salva);
});

test("recusa cenas antigas ou com combate corrompido", () => {
  assert.throws(() => cena.validar({ versao: 2, participantes: [], turno: 0, rodada: 1, cenario: "", historico: [] }), /inválidos/);
  assert.throws(() => cena.validar({ versao: 3, cenario: 1, combate }), /inválidos/);
  assert.throws(() => cena.validar({ versao: 3, cenario: "", ia: "não", combate }), /inválidos/);
  assert.throws(() => cena.validar({ versao: 3, cenario: "", combate: { ...combate, combatentes: [] } }), /inválidos/);
  assert.throws(() => cena.validar(undefined), /inválidos/);
});
