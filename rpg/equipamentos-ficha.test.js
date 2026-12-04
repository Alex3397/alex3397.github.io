const test = require("node:test");
const assert = require("node:assert/strict");
const equipamentos = require("./equipamentos-ficha.js");

test("aceita fichas anteriores e valida equipamentos, seleção e detalhes de rituais", () => {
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
  assert.equal(equipamentos.valido({ ...dados, rituais: [{ nome: "Ritual", bonus: "2" }] }), false);
});
