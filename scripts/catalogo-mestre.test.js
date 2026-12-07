const test = require("node:test");
const assert = require("node:assert/strict");
const catalogo = require("./catalogo-mestre.js");
const equipamentos = require("./equipamentos-ficha.js");

test("modelos com nome aceitam os formatos e dimensões esperados", () => {
  for (const [tipo, modelo] of Object.entries(catalogo.modelos)) {
    const item = { ...structuredClone(modelo), nome: "Exemplo" };
    assert.doesNotThrow(() => catalogo.validar(tipo, item, equipamentos), tipo);
  }
});

test("rejeita dimensões, armas e rigs inválidos", () => {
  assert.throws(() => catalogo.validar("Itens", { ...catalogo.modelos.Itens, nome: "Atadura", largura: 0 }, equipamentos), /dimensões/);
  assert.throws(() => catalogo.validar("Armas", { ...catalogo.modelos.Armas, nome: "Espada", dano: { dados: "abc" } }, equipamentos), /dados/);
  assert.throws(() => catalogo.validar("Rigs", { ...catalogo.modelos.Rigs, nome: "Rig", armaduraEmbutida: "sim" }, equipamentos), /armadura/);
});
