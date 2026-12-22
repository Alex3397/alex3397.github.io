const test = require("node:test");
const assert = require("node:assert/strict");
const itens = require("./itens-combate.js");
const combate = require("./combate-solo.js");

const entrada = (nome, quantidade, extra = {}) => ({ chave: `mochila:${nome}`, nome, tipo: "item", descricao: "", quantidade, total: 2, ...extra });

test("só itens equipados, com efeito e quantidade viram ações", () => {
  const acoes = itens.acoes([
    { equipado: true, itens: [entrada("Ataduras", 1), entrada("Corda", 1), entrada("Kit Médico Avançado", 0), entrada("Item raro", 1, { efeito: { cura: "1d4" } })] },
    { equipado: false, itens: [entrada("Ataduras", 1)] }
  ]);
  assert.deepEqual(acoes.map((a) => a.nome), ["Usar Ataduras", "Usar Item raro"]);
  assert.equal(acoes[0].alcanceTexto, "0");
  assert.equal(acoes[0].cura, "1d6");
  assert.equal(acoes[1].cura, "1d4");
});

test("itens dos bolsos podem ser usados e sua munição fica disponível", () => {
  const bolsos = [{ id: "bolsos", equipado: false, itens: [entrada("Ataduras", 1, { chave: "bolsos:Ataduras" })] }];
  const [ataduras] = itens.acoes(bolsos);
  assert.equal(ataduras.chaveItem, "bolsos:Ataduras");
  const base = combate.iniciar({
    jogador: { nome: "Ana", vida: 5, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Goblin", vida: 6, vidaMaxima: 6, defesa: 0, nivel: 1, iniciativa: 5 }]
  });
  const depois = combate.usarAcao(base, "jogador", ataduras, { efeitos: [{ tipo: "cura", valor: 3 }] });
  assert.equal(depois.combatentes.find((x) => x.id === "jogador").vida, 8);
  const [tiro] = itens.comMunicao([{ tipo: "Arma", nome: "Pistola", precisaMunicao: true }], [{
    id: "bolsos", equipado: false, itens: [entrada("Cartucho", 2, { chave: "bolsos:Cartucho", categoria: "municao" })]
  }]);
  assert.equal(tiro.chaveItem, "bolsos:Cartucho");
});

test("usar um item remove as condições listadas e aplica a condição positiva em si", () => {
  const base = combate.iniciar({ jogador: { nome: "Ana", vida: 10, vidaMaxima: 20, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Goblin", vida: 6, vidaMaxima: 6, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const sofrendo = { ...base, combatentes: base.combatentes.map((x) => x.lado === "jogador"
    ? { ...x, condicoes: [{ tipo: "sangrando", rodadas: 3, origem: "x" }, { tipo: "lento", rodadas: 3, origem: "x" }] } : x) };
  const [atadura] = itens.acoes([{ equipado: true, itens: [entrada("Ataduras", 1)] }]);
  let c = combate.usarAcao(sofrendo, "jogador", atadura, { efeitos: [{ tipo: "cura", valor: 4 }] });
  const eu = c.combatentes.find((x) => x.lado === "jogador");
  assert.equal(eu.vida, 14);
  assert.deepEqual(eu.condicoes.map((k) => k.tipo), ["lento"]);
  const [estimulante] = itens.acoes([{ equipado: true, itens: [entrada("Analgésicos / Estimulante", 1)] }]);
  c = combate.usarAcao(base, "jogador", estimulante, { efeitos: [] });
  assert.deepEqual(c.combatentes.find((x) => x.lado === "jogador").condicoes.map((k) => [k.tipo, k.rodadas]), [["inspirado", 3]]);
});

test("efeito vazio do item não anula a tabela por nome", () => {
  const [a] = itens.acoes([{ equipado: true, itens: [entrada("Ataduras", 1, { efeito: { cura: "", duracao: 0, condicao: "", remove: [] } })] }]);
  assert.equal(a.cura, "1d6");
});

test("arma de projétil usa a munição do recipiente equipado e fica sem munição quando ela acaba", () => {
  const tiro = { nome: "Carabina", tipo: "Arma", precisaMunicao: true };
  const containers = (quantidade) => [{ equipado: true, itens: [{ chave: "mochila:Munições", nome: "Munições", tipo: "item", categoria: "municao", quantidade, total: 5 }] }];
  const [com] = itens.comMunicao([tiro], containers(2));
  assert.equal(com.chaveItem, "mochila:Munições");
  assert.equal(com.totalItem, 5);
  const [sem] = itens.comMunicao([tiro], containers(0));
  assert.equal(sem.semMunicao, true);
  const [livre] = itens.comMunicao([tiro], containers(0), true);
  assert.equal(livre.semMunicao, undefined);
  assert.equal(livre.chaveItem, undefined);
  assert.deepEqual(itens.comMunicao([{ nome: "Espada", tipo: "Arma" }], containers(0)), [{ nome: "Espada", tipo: "Arma" }]);
});

test("campos novos do efeito viram a ação: dados, área, testes e alcance de arremesso", () => {
  const efeito = { danoVida: "3d8", danoSanidade: "1d6", cura: "", curaSanidade: "1d4", area: 3, condicao: "lento", duracao: 2, remove: [],
    negar: { atributo: "fisico", pericia: "acrobacia", dificuldade: 24 }, resistir: { atributo: "fisico", pericia: "vigor", dificuldade: 0 } };
  const [granada] = itens.acoes([{ equipado: true, itens: [entrada("Granada", 1, { efeito })] }]);
  assert.equal(granada.dano, "3d8");
  assert.equal(granada.curaSanidade, "1d4");
  assert.equal(granada.area, 3);
  assert.equal(granada.alcanceTexto, "5");
  assert.deepEqual(granada.negacao, { atributo: "fisico", pericia: "acrobacia", dificuldade: 24 });
  assert.equal(granada.resistencia, null);
  assert.match(itens.resumo(granada), /dano à vida 3d8.*área 3 casas.*negar fisico \+ acrobacia 24/);
});
