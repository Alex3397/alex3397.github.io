const test = require("node:test");
const assert = require("node:assert/strict");
const combate = require("./combate-solo.js");

const jogador = { nome: "Ana", vida: 20, vidaMaxima: 20, defesa: 1, nivel: 1, iniciativa: 10 };
const goblin = { nome: "Goblin", vida: 6, vidaMaxima: 6, defesa: 0, nivel: 1, iniciativa: 5 };
const golpe = { nome: "Golpe", tipo: "Arma", pericia: "luta", dano: "1d6" };
const tiro = { nome: "Tiro", tipo: "Arma", pericia: "pontaria", dano: "1d6", alcanceTexto: "Longo" };
const bruxaria = { nome: "Ataque de Bruxaria", tipo: "Ataque", pericia: "bruxaria", dano: "1d6" };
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

test("o alcance vem do texto da arma ou do ritual; sem alcance a ação não vale", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.mover(c, 2, 4);
  assert.ok(combate.distancia(c.combatentes[0], c.combatentes[1]) <= 12);
  assert.throws(() => combate.usarAcao(c, "inimigo-1", bruxaria, dano(6)), /não tem alcance definido/);
  assert.equal(combate.alcance({ alcanceTexto: "Médio" }), 8);
  assert.equal(combate.alcance({ alcanceTexto: "Pessoal" }), 0);
  assert.deepEqual([0, 7, "25", 100, 250].map((n) => combate.alcance({ alcanceTexto: n })), [0, 7, 25, 100, 100]);
  assert.equal(combate.alcance(bruxaria), null);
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

test("criaturas nunca hesitam, nem com instinto 1", () => {
  const ctx = (valor) => ({ acoesDe: () => [golpe], resolver: () => dano(4), rng: () => valor });
  const c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99 }] });
  const atacado = combate.turnoAutomatico(c, ctx(0));
  assert.equal(atacado.combatentes[0].vida, 17);
  assert.equal(combate.distancia(atacado.combatentes[0], atacado.combatentes[1]), 1);
});

test("NPCs hesitam e podem ser convencidos a lutar contra os seus", () => {
  const npc = { ...goblin, nome: "Rex", tipo: "npc", iniciativa: 99, ia: { distancia: 1 }, nivel: 2 };
  let c = combate.iniciar({ jogador, inimigos: [npc, { ...goblin, iniciativa: 1 }] });
  const ctx = { acoesDe: () => [golpe], resolver: () => dano(4), rng: () => 0 };
  c = combate.turnoAutomatico(c, ctx);
  assert.match(c.historico.at(-1), /hesita/);
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-1").hesitou, true);
  c = combate.finalizarTurno(c);
  assert.throws(() => combate.convencer(c, "inimigo-1", 99), /longe/);
  c = combate.mover(c, c.combatentes[1].x - 3, c.combatentes[1].y);
  const falha = combate.convencer(c, "inimigo-1", 9);
  assert.equal(falha.combatentes[1].lado, "inimigo");
  const ok = combate.convencer(c, "inimigo-1", 10);
  assert.equal(ok.combatentes[1].lado, "aliado");
  assert.match(combate.resumo(ok), /NPCs convencidos: Rex/);
  const vez = combate.finalizarTurno(combate.finalizarTurno(ok));
  assert.equal(combate.atual(vez).id, "inimigo-1");
  const depois = combate.turnoAutomatico(vez, { ...ctx, rng: () => 0.5 });
  assert.match(depois.historico.at(-1), /Rex/);
  assert.equal(depois.combatentes[0].vida, 20);
});

test("a distância usa hexágonos", () => {
  assert.equal(combate.distancia({ x: 0, y: 0 }, { x: 1, y: 0 }), 1);
  assert.equal(combate.distancia({ x: 0, y: 0 }, { x: 0, y: 1 }), 1);
  assert.equal(combate.distancia({ x: 1, y: 1 }, { x: 2, y: 0 }), 1);
  assert.equal(combate.distancia({ x: 0, y: 0 }, { x: 2, y: 2 }), 3);
});

test("derrota quando o personagem cai", () => {
  let c = combate.iniciar({ jogador: { ...jogador, vida: 2 }, inimigos: [{ ...goblin, iniciativa: 99 }] });
  c = combate.turnoAutomatico(c, { acoesDe: () => [tiro], resolver: () => dano(9), rng: () => 0.5 });
  assert.equal(combate.resultado(c), "derrota");
});

test("validar rejeita combate corrompido", () => {
  const c = combate.iniciar({ jogador, inimigos: [goblin] });
  assert.throws(() => combate.validar({ ...c, turno: 9 }), /inválidos/);
  assert.throws(() => combate.validar({ ...c, combatentes: [c.combatentes[0], { ...c.combatentes[1], vida: 99 }] }), /inválidos/);
});

const veneno = { nome: "Veneno", tipo: "Habilidade", pericia: "bruxaria", dano: "1d6", alcanceTexto: 12, duracao: 2, resistencia: { atributo: "fisico", pericia: "vigor", dificuldade: 12 } };

test("resistência reduz o dano à metade e evita o efeito contínuo", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20 }] });
  c = combate.mover(c, 2, 4);
  const resistiu = combate.usarAcao(c, "inimigo-1", veneno, dano(8), () => ({ total: 15, dificuldade: 12, sucesso: true }));
  assert.equal(resistiu.combatentes[1].vida, 16);
  assert.equal(resistiu.combatentes[1].efeitos, undefined);
  assert.match(resistiu.historico.at(-1), /resiste \(15 contra 12\)/);
  const falhou = combate.usarAcao(c, "inimigo-1", veneno, dano(8), () => ({ total: 5, dificuldade: 12, sucesso: false }));
  assert.equal(falhou.combatentes[1].vida, 12);
  assert.equal(falhou.combatentes[1].efeitos[0].rodadas, 2);
});

test("efeitos com duração agem no início do turno do alvo, ignoram a defesa e expiram", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20, defesa: 5 }] });
  c = combate.mover(c, 2, 4);
  c = combate.usarAcao(c, "inimigo-1", veneno, dano(8), () => ({ total: 1, dificuldade: 12, sucesso: false }));
  assert.equal(c.combatentes[1].vida, 17);
  c = combate.finalizarTurno(c);
  assert.equal(c.combatentes[1].vida, 9);
  assert.equal(c.combatentes[1].efeitos[0].rodadas, 1);
  c = combate.finalizarTurno(combate.finalizarTurno(c));
  assert.equal(c.combatentes[1].vida, 1);
  assert.equal(c.combatentes[1].efeitos, undefined);
});

test("efeito contínuo pode derrotar o alvo sem ação do jogador", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 10, vidaMaxima: 10 }] });
  c = combate.mover(c, 2, 4);
  c = combate.usarAcao(c, "inimigo-1", { ...veneno, resistencia: null }, dano(8));
  c = combate.finalizarTurno(c);
  assert.equal(combate.resultado(c), "vitoria");
});

const teia = { nome: "Teia", tipo: "Habilidade", alcanceTexto: 12, duracao: 2, condicao: "imobilizado", resistencia: { dificuldade: 12 } };

test("condição falha na resistência: imobilizado não se move e expira ao fim dos turnos do alvo", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 5 }] });
  const falha = () => ({ total: 1, dificuldade: 12, sucesso: false });
  const resiste = combate.usarAcao(c, "inimigo-1", teia, { efeitos: [] }, () => ({ total: 20, dificuldade: 12, sucesso: true }));
  assert.equal(resiste.combatentes[1].condicoes, undefined);
  c = combate.usarAcao(c, "inimigo-1", teia, { efeitos: [] }, falha);
  assert.equal(combate.movimentoDe(c.combatentes[1]), 0);
  c = combate.finalizarTurno(c);
  assert.throws(() => combate.mover(c, 0, 0), /Movimento insuficiente: restam 0/);
  c = combate.finalizarTurno(combate.finalizarTurno(c));
  assert.equal(c.combatentes[1].condicoes[0].rodadas, 1);
});

test("lento reduz o movimento à metade e atordoado faz perder o turno", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.usarAcao(c, "inimigo-1", { ...teia, condicao: "lento", resistencia: null, duracao: 1 }, { efeitos: [] });
  assert.equal(combate.movimentoDe(c.combatentes[1]), 3);
  let d = combate.iniciar({ jogador, inimigos: [goblin] });
  d = combate.usarAcao(d, "inimigo-1", { ...teia, condicao: "atordoado", resistencia: null, duracao: 1 }, { efeitos: [] });
  d = combate.finalizarTurno(d);
  assert.equal(combate.atual(d).id, "jogador");
  assert.match(d.historico.join(" "), /atordoado e perde o turno/);
});

test("cego limita o alcance a 1; silenciado e desarmado bloqueiam tipos de ação", () => {
  const base = combate.iniciar({ jogador, inimigos: [goblin] });
  const com = (tipo) => ({ ...base, combatentes: base.combatentes.map((x) => x.id === "jogador" ? { ...x, condicoes: [{ tipo, rodadas: 2, origem: "x" }] } : x) });
  assert.throws(() => combate.usarAcao(com("cego"), "inimigo-1", tiro, dano(3)), /fora de alcance \(1 casa/);
  assert.throws(() => combate.usarAcao(com("silenciado"), "inimigo-1", { ...veneno }, dano(3)), /silenciado/);
  assert.throws(() => combate.usarAcao(com("desarmado"), "inimigo-1", tiro, dano(3)), /desarmado/);
});

test("penalidadesDe indica medo e enfraquecimento", () => {
  const eu = { condicoes: [{ tipo: "amedrontado", rodadas: 1, origem: "x" }, { tipo: "enfraquecido", rodadas: 1, origem: "x" }] };
  assert.deepEqual(combate.penalidadesDe(eu), { medo: true, dano: 2, teste: 0 });
  assert.deepEqual(combate.penalidadesDe({}), { medo: false, dano: 0, teste: 0 });
});

test("vulnerável ignora a armadura, sangrando fere no início do turno e derrubado limita movimento e alcance", () => {
  const com = (tipo) => {
    const base = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20, defesa: 4 }] });
    return { ...base, combatentes: base.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, condicoes: [{ tipo, rodadas: 2, origem: "x" }] } : x) };
  };
  let c = combate.mover(com("vulneravel"), 2, 4);
  c = combate.usarAcao(c, "inimigo-1", { ...veneno, resistencia: null, duracao: 0 }, dano(5));
  assert.equal(c.combatentes[1].vida, 15);
  c = combate.finalizarTurno(com("sangrando"));
  assert.equal(c.combatentes[1].vida, 18);
  c = combate.finalizarTurno(com("em chamas"));
  assert.equal(c.combatentes[1].vida, 17);
  c = combate.finalizarTurno(com("envenenado"));
  assert.equal(c.combatentes[1].vida, 18);
  assert.equal(combate.movimentoDe(com("derrubado").combatentes[1]), 3);
  const eu = { id: "x", movimento: 6, condicoes: [{ tipo: "derrubado", rodadas: 1, origem: "x" }] };
  assert.equal(combate.alcanceEfetivo(eu, tiro), 1);
});

test("condições novas: penalidades acumulam, benefícios curam e protegem, confuso e fascinado mudam as ações", () => {
  const k = (...tipos) => ({ condicoes: tipos.map((tipo) => ({ tipo, rodadas: 1, origem: "x" })) });
  assert.deepEqual(combate.penalidadesDe(k("exausto", "abalado", "inspirado")), { medo: false, dano: 2, teste: 1 });
  assert.equal(combate.penalidadesDe(k("apavorado")).medo, true);
  assert.equal(combate.movimentoDe({ movimento: 6, ...k("acelerado") }), 8);
  assert.equal(combate.movimentoDe({ movimento: 6, ...k("fatigado") }), 3);
  assert.equal(combate.movimentoDe({ movimento: 6, ...k("agarrado", "acelerado") }), 0);
  assert.equal(combate.defesaDe({ defesa: 4, ...k("protegido") }), 6);
  assert.equal(combate.defesaDe({ defesa: 1, ...k("desprevenido") }), 0);
  assert.equal(combate.defesaDe({ defesa: 4, ...k("paralisado") }), 0);
  assert.match(combate.motivoBloqueio(k("fascinado"), { tipo: "Arma", dano: "1d6" }), /fascinado/);
  const base = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 10, vidaMaxima: 20 }] });
  const regen = { ...base, combatentes: base.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, ...k("regenerando") } : x) };
  assert.equal(combate.finalizarTurno(regen).combatentes[1].vida, 12);
  const surdo = { ...base, combatentes: base.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, tipo: "npc", ...k("surdo") } : x) };
  assert.throws(() => combate.convencer(surdo, "inimigo-1", 99), /surdo/);
});

test("cenário: parede bloqueia caminho e linha de visão, terreno difícil custa 2", () => {
  const base = combate.iniciar({ jogador, inimigos: [{ ...goblin }], obstaculos: [{ x: 3, y: 4, tipo: "parede" }, { x: 1, y: 3, tipo: "dificil" }] });
  const eu = combate.atual(base);
  const jog = base.combatentes.find((x) => x.lado === "jogador");
  assert.equal(combate.obstaculoEm(base, 3, 4), "parede");
  assert.equal(combate.custosDe(base, jog).has("3,4"), false);
  assert.equal(combate.custosDe(base, jog).get("1,3"), 2);
  assert.throws(() => combate.mover({ ...base, turno: base.ordem.indexOf("jogador") }, 3, 4), /parede/);
  const a = { x: 1, y: 4 };
  assert.equal(combate.linhaLivre(base, a, { x: 5, y: 4 }), false);
  assert.equal(combate.linhaLivre(base, a, { x: 5, y: 2 }), true);
  assert.equal(combate.linhaLivre(base, a, { x: 2, y: 4 }), true);
  assert.ok(eu);
  assert.throws(() => combate.iniciar({ jogador, inimigos: [goblin], obstaculos: [] }) && combate.validar({ ...base, obstaculos: [{ x: 99, y: 0, tipo: "parede" }] }), /inválidos/);
});

test("gerarObstaculos não ocupa as colunas iniciais e mantém a grade atravessável", () => {
  for (let i = 0; i < 50; i++) {
    const obstaculos = combate.gerarObstaculos();
    assert.ok(obstaculos.every((o) => o.x >= 2 && o.x <= combate.largura - 3));
    const base = combate.iniciar({ jogador, inimigos: [goblin], obstaculos });
    const jog = base.combatentes.find((x) => x.lado === "jogador");
    const inimigo = base.combatentes.find((x) => x.lado === "inimigo");
    assert.ok(combate.custosDe(base, jog).has(`${inimigo.x},${inimigo.y}`));
  }
});

test("cobertura: +2 de armadura para quem está nela, sem bloquear a visão nem o movimento", () => {
  const base = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20, defesa: 1 }], obstaculos: [{ x: 3, y: 4, tipo: "cobertura" }] });
  assert.equal(combate.linhaLivre(base, { x: 1, y: 4 }, { x: 5, y: 4 }), true);
  assert.equal(combate.custosDe(base, base.combatentes[0]).get("3,4"), 2);
  const fora = combate.usarAcao(combate.mover(base, 2, 4), "inimigo-1", { ...golpe, alcanceTexto: "8" }, dano(5));
  assert.equal(fora.combatentes[1].vida, 16);
  const emCobertura = { ...base, combatentes: base.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, x: 3, y: 4 } : x) };
  const abrigado = combate.usarAcao(emCobertura, "inimigo-1", { ...golpe, alcanceTexto: "8" }, dano(5));
  assert.equal(abrigado.combatentes[1].vida, 18);
  assert.match(abrigado.historico.at(-1), /cobertura/);
});

test("armadura: condições passivas valem o combate todo e imunidades barram condições", () => {
  const base = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 10, vidaMaxima: 20 }] });
  const com = (campos) => ({ ...base, combatentes: base.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, ...campos } : x) });
  const passiva = com({ passivas: ["regenerando", "protegido"] });
  assert.equal(combate.defesaDe(passiva.combatentes[1]), goblin.defesa + 2);
  assert.equal(combate.finalizarTurno(passiva).combatentes[1].vida, 12);
  assert.throws(() => combate.validar(com({ passivas: ["nada"] })), /inválid/);
  assert.throws(() => combate.validar(com({ imunidades: "lento" })), /inválid/);
});

test("arma com Recarga gasta a ação do próximo turno de quem atirou", () => {
  const arma = { ...tiro, recarga: true };
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 60, vidaMaxima: 60 }] });
  const inimigo = c.combatentes[1];
  c = combate.mover(c, inimigo.x - 1, inimigo.y);
  c = combate.usarAcao(c, "inimigo-1", arma, dano(1));
  assert.equal(c.combatentes[0].recarregando, true);
  let proximo = combate.finalizarTurno(c);
  while (combate.atual(proximo).lado !== "jogador") proximo = combate.finalizarTurno(proximo);
  assert.equal(proximo.agiu, true);
  assert.equal(proximo.combatentes[0].recarregando, undefined);
  assert.throws(() => combate.usarAcao(proximo, "inimigo-1", arma, dano(1)), /já foi usada/);
  const depois = combate.finalizarTurno(proximo);
  let livre = depois;
  while (combate.atual(livre).lado !== "jogador") livre = combate.finalizarTurno(livre);
  assert.equal(livre.agiu, false);
});

const duelo = () => {
  let c = combate.iniciar({ jogador: { ...jogador, determinacao: 10, determinacaoMaxima: 10 }, inimigos: [{ ...goblin, iniciativa: 50 }] });
  const inimigo = c.combatentes[1];
  return { ...c, combatentes: c.combatentes.map((x) => x.id === "jogador" ? { ...x, x: inimigo.x - 1, y: inimigo.y } : x) };
};
const ataqueAoJogador = { efeitos: [{ tipo: "dano", valor: 8 }, { tipo: "sanidade", valor: 4 }], teste: { total: 10 } };
const comPendente = (c) => ({ ...c, reacaoPendente: { atacanteId: "inimigo-1", acao: golpe, resolucao: ataqueAoJogador } });

test("dano de sanidade tira PD do personagem e a resistência reduz à metade", () => {
  const c = duelo();
  const sofrido = combate.usarAcao({ ...c, turno: 0, ordem: ["inimigo-1", "jogador"] }, "jogador", { ...golpe, resistencia: { dificuldade: 5 } }, ataqueAoJogador, () => ({ sucesso: true, total: 9, dificuldade: 5 }));
  const jog = sofrido.combatentes[0];
  assert.equal(jog.determinacao, 8);
  assert.equal(jog.vida, 20 - Math.max(0, 4 - 1));
});

test("reagir com sucesso evita o golpe e a reação seguinte do round tem um passo a mais de penalidade", () => {
  const c = { ...duelo(), ordem: ["inimigo-1", "jogador"], turno: 0 };
  assert.equal(combate.passosDeReacao(c), 0);
  const evitado = combate.resolverReacao(comPendente(c), "esquivar", 12);
  assert.equal(evitado.combatentes[0].vida, 20);
  assert.equal(evitado.combatentes[0].determinacao, 10);
  assert.equal(evitado.reacaoPendente, undefined);
  assert.equal(combate.passosDeReacao(evitado), 1);
});

test("defender corta o golpe pela metade, contra-atacar revida e falhar sofre tudo", () => {
  const c = { ...duelo(), ordem: ["inimigo-1", "jogador"], turno: 0 };
  assert.equal(combate.resolverReacao(comPendente(c), "defender", 10).combatentes[0].determinacao, 8);
  const revide = combate.resolverReacao(comPendente(c), "contra-atacar", 12);
  assert.equal(revide.combatentes[1].vida, 0);
  const falha = combate.resolverReacao(comPendente(c), "esquivar", 3);
  assert.equal(falha.combatentes[0].vida, 20 - 7);
  assert.equal(falha.combatentes[0].determinacao, 6);
});

test("o contador de reações zera quando volta a vez do personagem", () => {
  const c = { ...duelo(), ordem: ["inimigo-1", "jogador"], turno: 0, reacoes: 3 };
  assert.equal(combate.finalizarTurno({ ...c, agiu: true }).reacoes, 0);
});

test("a IA prefere habilidades; NPCs gastam PD e só usam as que podem pagar, criaturas não têm PD", () => {
  const raio = { nome: "Raio", tipo: "Habilidade", pericia: "bruxaria", dano: "1d6", alcanceTexto: "Longo", custoPD: 3 };
  const ctx = { acoesDe: () => [golpe, raio], resolver: () => dano(4), rng: () => 0.9 };
  const npc = { ...goblin, nome: "Rex", tipo: "npc", iniciativa: 99, ia: { distancia: 1 }, determinacao: 4, determinacaoMaxima: 4 };
  let c = combate.iniciar({ jogador, inimigos: [npc] });
  c = combate.turnoAutomatico(c, ctx);
  assert.match(c.historico.at(-1), /Raio/);
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-1").determinacao, 1);
  c = combate.turnoAutomatico(combate.finalizarTurno(combate.finalizarTurno(c)), ctx);
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-1").determinacao, 1);
  assert.match(c.historico.at(-1), /Golpe/);

  const criatura = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99 }] });
  const r = combate.turnoAutomatico(criatura, ctx);
  assert.match(r.historico.at(-1), /Raio/);
  assert.equal(r.combatentes.find((x) => x.id === "inimigo-1").determinacao, undefined);
});

test("a IA à distância fica na melhor distância e usa a ação que alcança dali, sem correr para o corpo a corpo", () => {
  const ctx = { acoesDe: () => [golpe, tiro], resolver: () => dano(1), rng: () => 0 };
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99, ia: { distancia: 4 } }] });
  c = combate.turnoAutomatico(c, ctx);
  const [eu, inimigo] = [c.combatentes[0], c.combatentes[1]];
  assert.equal(combate.distancia(eu, inimigo), 4);
  assert.match(c.historico.at(-1), /Tiro/);
});

test("a IA só usa as ações liberadas pelo mestre", () => {
  const ctx = { acoesDe: () => [golpe, tiro], resolver: () => dano(1), rng: () => 0 };
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99, ia: { acoes: ["Golpe"] } }] });
  for (let i = 0; i < 4 && !/Golpe/.test(c.historico.at(-1)); i++) {
    c = combate.turnoAutomatico(c, ctx);
    c = combate.finalizarTurno(combate.finalizarTurno(c));
  }
  assert.ok(c.historico.some((t) => /Golpe/.test(t)));
  assert.ok(!c.historico.some((t) => /Tiro/.test(t)));
  assert.throws(() => combate.validar({ ...c, combatentes: c.combatentes.map((x) => ({ ...x, ia: { distancia: 0 } })) }), /inválidos/);
});

test("o contra-ataque usa o dano rolado com a arma principal", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 30, vidaMaxima: 30, iniciativa: 99 }] });
  const resolucao = { teste: { total: 3 }, efeitos: [{ tipo: "dano", valor: 5 }] };
  c = { ...c, reacaoPendente: { atacanteId: "inimigo-1", acao: golpe, resolucao } };
  const depois = combate.resolverReacao(c, "contra-atacar", 10, undefined, 12);
  assert.equal(depois.combatentes.find((x) => x.id === "inimigo-1").vida, 18);
});

test("reforços entram na batalha vencida sem mudar o turno", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = { ...c, combatentes: c.combatentes.map((x) => (x.lado === "inimigo" ? { ...x, vida: 0 } : x)) };
  assert.equal(combate.resultado(c), "vitoria");
  const atual = combate.atual(c).id;
  const novo = combate.adicionarCombatentes(c, { aliados: [{ ...goblin, nome: "Aliado", tipo: "npc" }], inimigos: [{ ...goblin, nome: "Orc", iniciativa: 50 }, goblin] });
  assert.equal(combate.resultado(novo), null);
  assert.equal(combate.atual(novo).id, atual);
  assert.deepEqual(novo.combatentes.map((x) => x.id).slice(2), ["aliado-1", "inimigo-2", "inimigo-3"]);
  assert.equal(new Set(novo.combatentes.map((x) => `${x.x},${x.y}`)).size, novo.combatentes.length);
  assert.throws(() => combate.adicionarCombatentes(c, {}), /pelo menos um/);
});

test("a IA vem da ficha: a criatura usa as ações e a distância salvas em dados.ia", () => {
  const arqueiro = { ...goblin, iniciativa: 99, dados: { ia: { acoes: ["Tiro"], distancia: 3 } } };
  let c = combate.iniciar({ jogador, inimigos: [arqueiro] });
  c = combate.turnoAutomatico(c, { acoesDe: () => [golpe, tiro], resolver: () => dano(1), rng: () => 0 });
  assert.equal(combate.distancia(c.combatentes[0], c.combatentes[1]), 3);
  assert.match(c.historico.at(-1), /Tiro/);
  assert.equal(combate.iaDe({ ia: { distancia: 99 } }), undefined);
  assert.deepEqual(combate.iaDe({ ia: { distancia: 5 } }), { distancia: 5 });
});

test("Regeneração de Determinação devolve PD no início do turno, até o máximo", () => {
  const com = (maxima) => {
    const base = combate.iniciar({ jogador: { ...jogador, determinacao: 3, determinacaoMaxima: maxima }, inimigos: [{ ...goblin, iniciativa: 50 }] });
    return { ...base, combatentes: base.combatentes.map((x) => x.id === "jogador" ? { ...x, condicoes: [{ tipo: "regeneracao de determinacao", rodadas: 3, origem: "x" }] } : x) };
  };
  assert.equal(combate.finalizarTurno(com(10)).combatentes.find((x) => x.id === "jogador").determinacao, 5);
  assert.equal(combate.finalizarTurno(com(4)).combatentes.find((x) => x.id === "jogador").determinacao, 4);
});

test("ação em área atinge quem está perto do alvo e o teste de negação anula o efeito", () => {
  const base = combate.iniciar({ jogador: { ...jogador, determinacao: 2, determinacaoMaxima: 10 }, inimigos: [{ ...goblin, vida: 10, vidaMaxima: 10 }, { ...goblin, vida: 10, vidaMaxima: 10 }] });
  const alvo = base.combatentes.find((x) => x.id === "inimigo-1");
  const vizinho = base.combatentes.find((x) => x.id === "inimigo-2");
  const posicionado = { ...base, combatentes: base.combatentes.map((x) => x.id === "inimigo-2" ? { ...x, x: alvo.x, y: Math.min(combate.altura - 1, alvo.y + 1) } : x), agiu: false };
  const granada = { nome: "Granada", tipo: "Item", alcanceTexto: "20", dano: "1d6", area: 2, negacao: { atributo: "fisico", pericia: "", dificuldade: 10 } };
  const resolucao = { efeitos: [{ tipo: "dano", valor: 5 }, { tipo: "curaSanidade", valor: 3 }] };
  const eu = posicionado.combatentes[0];
  const naoNega = combate.usarAcao({ ...posicionado, combatentes: posicionado.combatentes.map((x) => x.id === eu.id ? { ...x, x: alvo.x, y: alvo.y } : x) }, "inimigo-1", granada, resolucao, () => ({ total: 1, dificuldade: 10, sucesso: false }));
  assert.equal(naoNega.combatentes.find((x) => x.id === "inimigo-1").vida, 5);
  assert.equal(naoNega.combatentes.find((x) => x.id === "inimigo-2").vida, 5);
  assert.equal(naoNega.combatentes.find((x) => x.id === "jogador").determinacao, 5);
  const nega = combate.usarAcao({ ...posicionado, combatentes: posicionado.combatentes.map((x) => x.id === eu.id ? { ...x, x: alvo.x, y: alvo.y } : x) }, "inimigo-1", granada, resolucao, () => ({ total: 12, dificuldade: 10, sucesso: true }));
  assert.equal(nega.combatentes.find((x) => x.id === "inimigo-1").vida, 10);
  assert.equal(nega.combatentes.find((x) => x.id === "inimigo-2").vida, 10);
  assert.match(nega.historico.join("\n"), /nega Granada/);
});

test("item com duração e cura de sanidade mantém a batalha válida", () => {
  const base = combate.iniciar({ jogador: { ...jogador, determinacao: 2, determinacaoMaxima: 10 }, inimigos: [goblin] });
  const kit = { nome: "Kit", tipo: "Item", alcanceTexto: "0", cura: "1d6", curaSanidade: "1d6", condicao: "regeneracao de determinacao", duracao: 3 };
  const depois = combate.usarAcao(base, "jogador", kit, { efeitos: [{ tipo: "cura", valor: 2 }, { tipo: "curaSanidade", valor: 3 }] }, () => null);
  const eu = depois.combatentes.find((x) => x.id === "jogador");
  assert.equal(eu.determinacao, 5);
  assert.equal(eu.condicoes[0].tipo, "regeneracao de determinacao");
  assert.ok(!(eu.efeitos || []).some((e) => e.tipo === "curaSanidade"));
});
