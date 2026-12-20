const test = require("node:test");
const assert = require("node:assert/strict");
const prop = require("./propriedades-equipamento.js");
const simulacao = require("./simulacao-combate.js");
const combate = require("./combate-solo.js");

test("propriedades de arma somam bônus, ignoram nomes desconhecidos e separam o que é narrativo", () => {
  const e = prop.efeitoArma(["precisa", "Pesada", "Alcance", "Recarga", "Inventada"]);
  assert.deepEqual([e.teste, e.dano, e.alcanceExtra], [1, 2, 1]);
  assert.equal(e.aplicadas.length, 3);
  assert.match(e.notas[0], /^Recarga:/);
});

test("características de armadura aceitam a grafia antiga e somam redução, perícias, imunidades e passivas", () => {
  const e = prop.efeitoArmadura(["Reforçada", "Mágica", "Flexível", "Silenciosa", "Resistência a frio", "Resistente a fogo", "Regenerativa"]);
  assert.equal(e.reducao, 2);
  assert.deepEqual(e.pericias, { acrobacia: 1, atletismo: 1, furtividade: 1 });
  assert.deepEqual(e.imunidades.sort(), ["em chamas", "lento"]);
  assert.deepEqual(e.passivas, ["regenerando"]);
});

test("a ação da arma carrega os bônus das propriedades", () => {
  const ficha = { tipo: "Personagem", nome: "L", dados: { identificacao: { nome: "L", nivel: "1" }, atributos: { fisico: "6" }, pericias: { luta: "6" },
    equipamentos: { armas: [{ nome: "Lança", pericia: "Luta", dano: { dados: "1d6", bonus: 1 }, propriedades: ["Precisa", "Brutal", "Quebra-armadura", "Não letal", "Alcance"] }] } } };
  const a = simulacao.listarAcoes(ficha).find((x) => x.tipo === "Arma");
  assert.deepEqual([a.bonusDano, a.bonusTestePericia, a.perfura, a.naoLetal, a.alcanceExtra], [4, 1, 2, true, 1]);
});

const jogador = { nome: "Ana", vida: 20, vidaMaxima: 20, defesa: 0, nivel: 1, iniciativa: 10 };
const alvo = (vida, defesa) => ({ nome: "Goblin", vida, vidaMaxima: 10, defesa, nivel: 1, iniciativa: 5 });
const golpe = (extra) => ({ nome: "Golpe", tipo: "Arma", pericia: "luta", dano: "1d6", ...extra });
const usar = (inimigo, acao, valor) => {
  let c = combate.iniciar({ jogador, inimigos: [inimigo] });
  const e = c.combatentes[1];
  c = combate.mover(c, e.x - 1, e.y);
  return combate.usarAcao(c, "inimigo-1", acao, { efeitos: [{ tipo: "dano", valor }] });
};

test("combate: Alcance soma casas e Arremesso garante alcance mínimo", () => {
  assert.equal(combate.alcanceEfetivo(jogador, golpe({ alcanceTexto: "1", alcanceExtra: 1 })), 2);
  assert.equal(combate.alcanceEfetivo(jogador, golpe({ alcanceTexto: "1", alcanceMin: 3 })), 3);
});

test("combate: Quebra-armadura ignora armadura sem somar dano e Não letal para em 1 PV", () => {
  assert.equal(usar(alvo(10, 3), golpe({ perfura: 2 }), 6).combatentes[1].vida, 5);
  assert.equal(usar(alvo(10, 1), golpe({ perfura: 2 }), 6).combatentes[1].vida, 4);
  const letal = usar(alvo(4, 0), golpe(), 9).combatentes[1];
  const naoLetal = usar(alvo(4, 0), golpe({ naoLetal: true }), 9).combatentes[1];
  assert.deepEqual([letal.vida, naoLetal.vida], [0, 1]);
  assert.equal(usar(alvo(1, 2), golpe({ naoLetal: true }), 9).combatentes[1].vida, 1);
});

test("atualizarNomes troca grafias antigas e preserva nomes desconhecidos", () => {
  assert.deepEqual(prop.atualizarNomes(["Resistência a frio", "reforçada", "Inventada"], "armadura"), ["Resistente a frio", "Reforçada", "Inventada"]);
  assert.deepEqual(prop.atualizarNomes(["precisa", "Precisa"], "arma"), ["Precisa"]);
});
