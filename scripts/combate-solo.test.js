const test = require("node:test");
const assert = require("node:assert/strict");
const combate = require("./combate-solo.js");

const jogador = { nome: "Ana", vida: 20, vidaMaxima: 20, defesa: 1, nivel: 1, iniciativa: 10 };
const goblin = { nome: "Goblin", vida: 6, vidaMaxima: 6, defesa: 0, nivel: 1, iniciativa: 5 };
const golpe = { nome: "Golpe", tipo: "Arma", pericia: "luta", dano: "1d6" };
const tiro = { nome: "Tiro", tipo: "Arma", pericia: "pontaria", dano: "1d6" };
const dano = (valor) => ({ efeitos: [{ tipo: "dano", valor }] });

test("iniciar ordena por iniciativa e posiciona sem sobrepor", () => {
  const c = combate.iniciar({ jogador, inimigos: [goblin, { ...goblin, iniciativa: 15 }] });
  assert.deepEqual(c.ordem, ["inimigo-2", "jogador", "inimigo-1"]);
  const casas = new Set(c.combatentes.map((x) => `${x.x},${x.y}`));
  assert.equal(casas.size, 3);
});

test("mover respeita limite de movimento, grade e ocupação", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  assert.equal(combate.atual(c).id, "jogador");
  c = combate.mover(c, 4, 4);
  assert.throws(() => combate.mover(c, 9, 4), /Movimento insuficiente/);
  assert.throws(() => combate.mover(c, 20, 0), /fora da grade/);
  const alvo = c.combatentes[1];
  assert.throws(() => combate.mover(c, alvo.x, alvo.y), /ocupada/);
});

test("ação corpo a corpo exige alcance 1 e aplica armadura", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, defesa: 2 }] });
  assert.throws(() => combate.usarAcao(c, "inimigo-1", golpe, dano(5)), /fora de alcance/);
  const inimigo = c.combatentes[1];
  c = combate.mover(c, inimigo.x - 1, inimigo.y);
  c = combate.usarAcao(c, "inimigo-1", golpe, dano(5));
  assert.equal(c.combatentes[1].vida, 3);
  assert.equal(c.estatisticas.danoCausado, 3);
  assert.throws(() => combate.usarAcao(c, "inimigo-1", golpe, dano(5)), /já foi usada/);
});

test("ataque à distância alcança 8 casas", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.mover(c, 2, 4);
  assert.ok(combate.distancia(c.combatentes[0], c.combatentes[1]) <= 8);
  c = combate.usarAcao(c, "inimigo-1", tiro, dano(6));
  assert.equal(combate.resultado(c), "vitoria");
  assert.match(combate.resumo(c), /vitória.*Derrotados: Goblin/);
});

test("chefe troca de fase ao zerar a vida", () => {
  const chefe = { ...goblin, nome: "Chefe", proximasFases: [{ nome: "Chefe Furioso", vidaMaxima: 10, defesa: 1, nivel: 2 }] };
  let c = combate.iniciar({ jogador, inimigos: [chefe] });
  c = combate.usarAcao(c, "inimigo-1", tiro, dano(6));
  assert.equal(c.combatentes[1].nome, "Chefe Furioso");
  assert.equal(c.combatentes[1].vida, 10);
  assert.equal(combate.resultado(c), null);
  assert.match(combate.resumo(c), /Chefe → Chefe Furioso/);
});

test("finalizarTurno avança a ordem e a rodada, pulando caídos", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.finalizarTurno(c);
  assert.equal(combate.atual(c).id, "inimigo-1");
  c = combate.finalizarTurno(c);
  assert.equal(c.rodada, 2);
  assert.equal(combate.atual(c).id, "jogador");
});

test("turno do inimigo aproxima e ataca; instinto 1 só se move", () => {
  const ctx = (valor) => ({ acoesDe: () => [golpe], resolver: () => dano(4), rng: () => valor });
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99 }] });
  const atacado = combate.turnoInimigo(c, ctx(0.5));
  assert.equal(atacado.combatentes[0].vida, 17);
  assert.equal(combate.distancia(atacado.combatentes[0], atacado.combatentes[1]), 1);
  const hesita = combate.turnoInimigo(c, ctx(0));
  assert.equal(hesita.combatentes[0].vida, 20);
  assert.match(hesita.historico.at(-1), /hesita/);
});

test("derrota quando o personagem cai", () => {
  let c = combate.iniciar({ jogador: { ...jogador, vida: 2 }, inimigos: [{ ...goblin, iniciativa: 99 }] });
  c = combate.turnoInimigo(c, { acoesDe: () => [tiro], resolver: () => dano(9), rng: () => 0.5 });
  assert.equal(combate.resultado(c), "derrota");
});

test("validar rejeita combate corrompido", () => {
  const c = combate.iniciar({ jogador, inimigos: [goblin] });
  assert.throws(() => combate.validar({ ...c, turno: 9 }), /inválidos/);
  assert.throws(() => combate.validar({ ...c, combatentes: [c.combatentes[0], { ...c.combatentes[1], vida: 99 }] }), /inválidos/);
});
