const test = require("node:test");
const assert = require("node:assert/strict");
const equipamentos = require("./equipamentos-ficha.js");

test("aceita fichas anteriores e valida equipamentos e seleção", () => {
  assert.equal(equipamentos.valido(undefined), true);
  const dados = equipamentos.vazio();
  dados.armas.push({ nome: "Espada", bonus: "4" });
  dados.rituais.push({
    nome: "Ritual", bonus: "2", descricao: "Descrição", resistencia: "Teste",
    efeito: "Efeito", dano: "Dano", cura: "Cura", rodadas: "3"
  });
  dados.armaduras.push({ nome: "Armadura", bonus: "12" });
  dados.armaduraEquipada = 0;
  dados.defesaSemArmadura = "8";
  assert.equal(equipamentos.valido(dados), true);
  assert.equal(equipamentos.valido({ ...dados, armaduraEquipada: 1 }), false);
  assert.equal(equipamentos.valido({ ...dados, armaduras: [{ nome: "Cota", bonus: "" }] }), false);
  assert.equal(equipamentos.valido({ ...dados, armas: [{ nome: "Espada", bonus: "-1" }] }), false);
  assert.equal(equipamentos.valido({ ...dados, rituais: [{ nome: "Ritual", bonus: "2" }] }), true);
});

test("aceita os detalhes comuns e rejeita valores inválidos em qualquer equipamento", () => {
  const dados = equipamentos.vazio();
  const item = {
    nome: "Item", bonus: "2", efeito: "Atordoamento", dano: "2d6",
    cura: "1d4", rodadas: "3", resistencia: "Vigor"
  };
  for (const tipo of ["armas", "rituais", "armaduras"]) {
    assert.equal(equipamentos.valido({ ...dados, [tipo]: [item] }), true);
    for (const campo of ["efeito", "dano", "cura", "rodadas", "resistencia"]) {
      assert.equal(equipamentos.valido({ ...dados, [tipo]: [{ ...item, [campo]: 2 }] }), false);
    }
  }
});

test("preserva e valida o tipo de efeito de rituais sem invalidar fichas antigas", () => {
  const dados = equipamentos.vazio();
  for (const tipoEfeito of [undefined, "dano", "cura"]) {
    assert.equal(equipamentos.valido({ ...dados, rituais: [{ nome: "Ritual", bonus: "0", tipoEfeito }] }), true);
  }
  assert.equal(equipamentos.valido({ ...dados, rituais: [{ nome: "Ritual", bonus: "0", tipoEfeito: "outro" }] }), false);
  assert.equal(equipamentos.unificarDados({ nome: "Ritual", bonus: "0", tipoEfeito: "cura", dano: "d4" }).tipoEfeito, "cura");
});

test("combina dados antigos de dano e cura sem alterar o item original", () => {
  const antigo = { nome: "Ritual", bonus: "2", dano: "2d6", cura: "1d8" };
  const unificado = equipamentos.unificarDados(antigo);
  assert.deepEqual(unificado, { nome: "Ritual", bonus: "2", dano: "2d6 + 1d8" });
  assert.deepEqual(equipamentos.unificarDados(unificado), unificado);
  assert.equal(antigo.cura, "1d8");
  assert.deepEqual(equipamentos.unificarDados({ nome: "Ritual", bonus: "0", cura: "d4" }),
    { nome: "Ritual", bonus: "0", dano: "d4" });
  assert.deepEqual(equipamentos.unificarDados({ nome: "Ritual", bonus: "0", dano: "d6", cura: "" }),
    { nome: "Ritual", bonus: "0", dano: "d6" });
  assert.equal(equipamentos.unificarDados({ dano: "d6", cura: "texto antigo" }).dano, "d6 + texto antigo");
});

test("rola e soma todos os dados de dano, incluindo grupos de tipos diferentes", () => {
  const valores = [0, 0.99, 0.5];
  assert.deepEqual(equipamentos.rolarDano("2d6 + d8", () => valores.shift()), {
    dados: [{ lados: 6, valor: 1 }, { lados: 6, valor: 6 }, { lados: 8, valor: 5 }],
    total: 12
  });
  assert.deepEqual(equipamentos.rolarDano("  "), { dados: [], total: 0 });
});

test("rejeita expressões de dano inválidas antes de rolar", () => {
  for (const expressao of ["informação antiga", "0d6", "d1", "101d6", "50d6+51d8", "d6+", "2d6+4"]) {
    assert.throws(() => equipamentos.rolarDano(expressao, () => {
      throw new Error("Não deveria rolar");
    }), equipamentos.ErroDadosDano);
  }
});
