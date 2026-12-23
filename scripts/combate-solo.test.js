const test = require("node:test");
const assert = require("node:assert/strict");
const combate = require("./combate-solo.js");

const jogador = { nome: "Ana", vida: 20, vidaMaxima: 20, defesa: 1, nivel: 1, iniciativa: 10 };
const goblin = { nome: "Goblin", vida: 6, vidaMaxima: 6, defesa: 0, nivel: 1, iniciativa: 5 };
const golpe = { nome: "Golpe", tipo: "Arma", pericia: "luta", dano: "1d6" };
const tiro = { nome: "Tiro", tipo: "Arma", pericia: "pontaria", dano: "1d6", alcanceTexto: "Longo" };
const bruxaria = { nome: "Ataque de Bruxaria", tipo: "Ataque", pericia: "bruxaria", dano: "1d6" };
const dano = (valor) => ({ efeitos: [{ tipo: "dano", valor }] });

test("persistente automática lenta só ativa ao concluir e paga uma vez", () => {
  let c = combate.iniciar({ jogador: { ...jogador, determinacao: 5, determinacaoMaxima: 5 }, inimigos: [goblin] });
  c = combate.iniciarPersistenteAutomatica(c, { nome: "Proteção", custo: 2, tempoAtivacao: 2 });
  assert.equal(combate.atual(c).determinacao, 3);
  assert.ok(!(combate.atual(c).ativos || []).includes("Proteção"));
  c = combate.validar(JSON.parse(JSON.stringify(c)));
  c = combate.finalizarTurno(c);
  c = combate.finalizarTurno(c);
  assert.ok(!(combate.atual(c).ativos || []).includes("Proteção"));
  c = combate.finalizarTurno(c, undefined, undefined, undefined, undefined, undefined, undefined,
    (estado, id) => ({ ...estado, combatentes: estado.combatentes.map((x) => x.id === id ? { ...x, defesa: 7 } : x) }));
  const conjurador = c.combatentes.find((x) => x.id === "jogador");
  assert.ok(conjurador.ativos.includes("Proteção"));
  assert.equal(conjurador.determinacao, 3);
  assert.equal(conjurador.defesa, 7);
});

test("persistente automática interrompida não concede bônus", () => {
  let c = combate.iniciar({ jogador: { ...jogador, determinacao: 5, determinacaoMaxima: 5 }, inimigos: [goblin] });
  c = combate.iniciarPersistenteAutomatica(c, { nome: "Proteção", custo: 2, tempoAtivacao: 2 });
  c = combate.finalizarTurno(c);
  c = combate.usarAcao(c, "jogador", { ...tiro, ataque: false }, dano(2), undefined,
    () => ({ total: 0, dificuldade: 2, sucesso: false }));
  const conjurador = c.combatentes.find((x) => x.id === "jogador");
  assert.equal(conjurador.concentracao, undefined);
  assert.ok(!(conjurador.ativos || []).includes("Proteção"));
  assert.equal(conjurador.determinacao, 3);
});

test("IA ativa aura persistente mesmo sem inimigos dentro do raio e não a repete", () => {
  let c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5 }, inimigos: [{ ...goblin, iniciativa: 10, tipo: "criatura" }] });
  c = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 1 : 8, y: 1 })) };
  const aura = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    persistente: true, dano: "1d6", alvosArea: "inimigos" };
  const opcoes = { acoesDe: () => [aura], resolver: () => dano(2), rng: () => 0.5 };
  c = combate.turnoAutomatico(c, opcoes);
  assert.equal(c.auras.length, 1);
  assert.ok(combate.atual(c).ativos.includes("Aura"));
  c = combate.finalizarTurno(c);
  c = combate.finalizarTurno(c);
  c = combate.turnoAutomatico(c, opcoes);
  assert.equal(c.auras.length, 1);
});

test("encerrar manutenção interrompe aura ainda em conjuração", () => {
  let c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5 }, inimigos: [{ ...goblin, iniciativa: 10 }] });
  const aura = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true, persistente: true, tempoAtivacao: 2 };
  c = combate.usarAcao(c, "inimigo-1", aura, dano(1));
  c = { ...c, combatentes: c.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, ativos: [] } : x) };
  c = combate.limparAurasPersistentes(c);
  assert.equal(combate.atual(c).concentracao, undefined);
  assert.match(c.historico.at(-1), /interrompe Aura/);
});

test("invocações respeitam usos por combatente e habilidade, inclusive após salvar", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  const acao = { nome: "Servo", invocacao: { alcance: 1, limiteUsos: 2 } };
  const executar = (estado) => estado;
  assert.throws(() => combate.usarInvocacao(c, { ...acao, invocacao: { alcance: 1, limiteUsos: 0 } }, {}, executar), /limite de usos/i);
  c = combate.usarInvocacao(c, acao, {}, executar);
  c = combate.validar(JSON.parse(JSON.stringify(c)));
  assert.equal(combate.usosInvocacaoRestantes(combate.atual(c), acao), 1);
  assert.equal(combate.usosInvocacaoRestantes(combate.atual(c), { ...acao, nome: "Outra" }), 2);
  assert.equal(combate.usosInvocacaoRestantes(c.combatentes.find((x) => x.id === "inimigo-1"), acao), 2);
  c = combate.usarInvocacao({ ...c, agiu: false }, acao, {}, executar);
  assert.throws(() => combate.usarInvocacao({ ...c, agiu: false }, acao, {}, executar), /limite de usos/i);
  const nova = combate.iniciar({ jogador, inimigos: [goblin] });
  assert.equal(combate.usosInvocacaoRestantes(combate.atual(nova), acao), 2);
  assert.equal(combate.usosInvocacaoRestantes(combate.atual(nova), { ...acao, invocacao: { alcance: 1 } }), 1);
});

test("invocação com concentração só consome uso ao terminar", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  const acao = { nome: "Servo", invocacao: { alcance: 1, limiteUsos: 1 }, tempoAtivacao: 1 };
  c = combate.usarInvocacao(c, acao, {}, (estado) => estado);
  assert.equal(combate.usosInvocacaoRestantes(combate.atual(c), acao), 1);
  c = combate.finalizarTurno(c, undefined, undefined, undefined, (estado) => estado);
  assert.equal(combate.usosInvocacaoRestantes(c.combatentes.find((x) => x.id === "jogador"), acao), 0);
});

test("invocação com aura aplica o dano aos alvos após concluir a concentração", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5, defesa: 0 },
    inimigos: [{ ...goblin, iniciativa: 20, vida: 20, vidaMaxima: 20 }] });
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 4 : 5, y: 4 })) };
  const acao = { nome: "Consagração de teste", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    alvosArea: "inimigos", areaIndiscriminada: true, duracao: 2, tempoAtivacao: 1, invocacao: { alcance: 1 } };
  const executar = (base, invocador) => combate.invocar(base, { invocadorId: invocador.id,
    fichas: [{ ...goblin, nome: "Invocado", dadosInvocado: {} }], alcance: 1 });
  estado = combate.usarInvocacao(estado, acao, dano(3), executar);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 20);
  estado = combate.finalizarTurno(estado, undefined, undefined, undefined, executar);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 14);
  assert.equal(estado.auras.length, 1);
  assert.ok(estado.combatentes.some((x) => x.nome === "Invocado"));
});

test("aura persistente com invocação só entra em ação após a concentração", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5, defesa: 0 },
    inimigos: [{ ...goblin, iniciativa: 20, vida: 30, vidaMaxima: 30 }] });
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 4 : 5, y: 4 })) };
  const acao = { nome: "Consagração", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    persistente: true, alvosArea: "inimigos", areaIndiscriminada: true, tempoAtivacao: 2, invocacao: { alcance: 1 } };
  const executar = (base, invocador) => combate.invocar(base, { invocadorId: invocador.id,
    fichas: [{ ...goblin, nome: "Invocado", dadosInvocado: {} }], alcance: 1 });
  estado = combate.usarInvocacao(estado, acao, dano(3), executar);
  assert.equal(estado.auras?.length || 0, 0);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 20);
  assert.equal(combate.atual(estado).concentracao.turnosRestantes, 2);
  estado = combate.finalizarTurno(estado, undefined, undefined, undefined, executar);
  estado = combate.finalizarTurno(estado, undefined, undefined, undefined, executar);
  const antes = estado.combatentes.find((x) => x.id === "jogador").vida;
  estado = combate.finalizarTurno(estado, undefined, undefined, undefined, executar);
  assert.equal(estado.auras.length, 1);
  assert.ok(estado.combatentes.some((x) => x.nome === "Invocado"));
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, antes - 6);
});

test("aura persistente independente espera cinco turnos, sobrevive ao salvamento e fere quem entra", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5, defesa: 0 },
    inimigos: [{ ...goblin, iniciativa: 20, vida: 30, vidaMaxima: 30 }] });
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 4 : 7, y: 4 })) };
  const acao = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    persistente: true, alvosArea: "inimigos", areaIndiscriminada: true, tempoAtivacao: 5 };
  estado = combate.usarAcao(estado, "inimigo-1", acao, dano(3));
  for (let i = 0; i < 4; i++) {
    estado = combate.finalizarTurno(estado);
    assert.equal(estado.auras?.length || 0, 0);
    estado = combate.finalizarTurno(estado);
  }
  estado = combate.validar(JSON.parse(JSON.stringify(estado)));
  estado = combate.finalizarTurno(estado);
  assert.equal(estado.auras.length, 1);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 20);
  estado = combate.mover(estado, 6, 4);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 17);
});

test("batalhas salvas com a regra removida são rejeitadas sem alterar o estado", () => {
  const c = combate.iniciar({ jogador, inimigos: [goblin] });
  for (const legado of [{ gestacao: {} }, { nascimentoPendente: {} }, { eventoInvocacaoGestacao: {} }, { reducoesDefesa: [] },
    { concentracao: { acao: { gestacao: {} } } }]) {
    const salva = { ...c, combatentes: c.combatentes.map((x, i) => i ? x : { ...x, ...legado }) };
    const antes = JSON.stringify(salva);
    assert.throws(() => combate.validar(salva), /gestação.*removida/i);
    assert.equal(JSON.stringify(salva), antes);
  }
});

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

test("consequências da ficha modificam movimento e defesa sem alterar valores base", () => {
  const c = combate.iniciar({ jogador: { ...jogador, movimento: 6, defesa: 5,
    consequencias: { condicoes: [{ tipo: "vida", valor: 5 }, { tipo: "vida", valor: 11 },
      { tipo: "vida", valor: 14, turnos: 1 }], dificuldadeMorte: 10 } }, inimigos: [goblin] });
  const eu = combate.atual(c);
  assert.equal(combate.movimentoDe(eu), 1);
  assert.equal(combate.defesaDe(eu), 3);
  assert.equal(eu.movimento, 6);
  assert.equal(eu.defesa, 5);
  assert.equal(combate.movimentoDe({ ...eu, consequencias: { ...eu.consequencias, condicoes: [] } }), 6);
  assert.equal(combate.defesaDe({ ...eu, consequencias: { ...eu.consequencias, condicoes: [] } }), 5);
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

test("área restrita a inimigos não atinge aliados, seja centrada em alvo ou no chão", () => {
  const c = combate.iniciar({ jogador, aliados: [{ ...goblin, nome: "Aliado" }], inimigos: [goblin, goblin] });
  const posicoes = { jogador: [4, 4], "aliado-1": [6, 4], "inimigo-1": [7, 4], "inimigo-2": [7, 5] };
  const estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const acao = { ...tiro, area: 3, alvosArea: "inimigos" };
  const conferir = (resultado) => {
    assert.equal(resultado.combatentes.find((x) => x.id === "jogador").vida, 20);
    assert.equal(resultado.combatentes.find((x) => x.id === "aliado-1").vida, 6);
    assert.equal(resultado.combatentes.find((x) => x.id === "inimigo-1").vida, 3);
    assert.equal(resultado.combatentes.find((x) => x.id === "inimigo-2").vida, 3);
  };
  conferir(combate.usarAcao(estado, "inimigo-1", acao, dano(3)));
  conferir(combate.usarAcaoNoChao(estado, 7, 4, acao, dano(3)));
  conferir(combate.usarAcao(estado, "aliado-1", acao, dano(3)));
  assert.throws(() => combate.usarAcaoNoChao(estado, 7, 4, { ...acao, alvosArea: "inválido" }, dano(3)), /filtro/i);
  const comCondicao = combate.usarAcao(estado, "aliado-1", { ...acao, condicao: "imobilizado" }, dano(3));
  assert.equal(comCondicao.combatentes.find((x) => x.id === "aliado-1").condicoes, undefined);
  assert.equal(comCondicao.combatentes.find((x) => x.id === "inimigo-1").condicoes[0].tipo, "imobilizado");
  const semFiltro = combate.usarAcaoNoChao(estado, 7, 4, { ...acao, alvosArea: undefined }, dano(3));
  assert.equal(semFiltro.combatentes.find((x) => x.id === "aliado-1").vida, 3);
});

test("área restrita a inimigos reconhece jogador e aliados como adversários de criaturas", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5 }, aliados: [{ ...goblin, nome: "Aliado" }],
    inimigos: [{ ...goblin, iniciativa: 20 }, goblin] });
  const posicoes = { jogador: [6, 4], "aliado-1": [6, 5], "inimigo-1": [7, 4], "inimigo-2": [7, 5] };
  const estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const depois = combate.usarAcaoNoChao(estado, 6, 4, { ...tiro, area: 3, alvosArea: "inimigos" }, dano(3));
  assert.equal(depois.combatentes.find((x) => x.id === "jogador").vida, 18);
  assert.equal(depois.combatentes.find((x) => x.id === "aliado-1").vida, 3);
  assert.equal(depois.combatentes.find((x) => x.id === "inimigo-1").vida, 6);
  assert.equal(depois.combatentes.find((x) => x.id === "inimigo-2").vida, 6);
});

test("aura acompanha conjurador, afeta todos no raio por turno e expira após salvar", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0 }, aliados: [{ ...goblin, nome: "Aliado" }],
    inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20 }] });
  const posicoes = { jogador: [4, 4], "aliado-1": [5, 4], "inimigo-1": [6, 4] };
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const acao = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    areaIndiscriminada: true, alvosArea: "todos", duracao: 1 };
  estado = combate.usarAcao(estado, "jogador", acao, dano(1));
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 19);
  assert.equal(estado.combatentes.find((x) => x.id === "aliado-1").vida, 5);
  assert.equal(estado.combatentes.find((x) => x.id === "inimigo-1").vida, 20);
  estado = combate.validar(JSON.parse(JSON.stringify(estado)));
  estado = combate.mover(estado, 5, 3);
  estado = combate.finalizarTurno(estado);
  assert.equal(estado.combatentes.find((x) => x.id === "aliado-1").vida, 4);
  estado = combate.finalizarTurno(estado);
  assert.equal(estado.combatentes.find((x) => x.id === "inimigo-1").vida, 18);
  estado = combate.finalizarTurno(estado);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 18);
  estado = combate.finalizarTurno(estado);
  assert.equal(estado.auras.length, 0);
});

test("entrar em aura hostil causa dano e respeita resistência", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0, iniciativa: 5 },
    inimigos: [{ ...goblin, iniciativa: 20, vida: 20, vidaMaxima: 20 }] });
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 1 : 4, y: 4 })) };
  const acao = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    alvosArea: "inimigos", areaIndiscriminada: true, duracao: 2, resistencia: {} };
  const resistir = () => ({ total: 15, dificuldade: 10, sucesso: true });
  estado = combate.usarAcao(estado, "inimigo-1", acao, dano(4), resistir);
  estado = combate.finalizarTurno(estado, resistir);
  estado = combate.mover(estado, 3, 4, resistir);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 18);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").x, 3);
});

test("mover a origem faz inimigo entrar na aura; uma entrada fatal interrompe o deslocamento", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0, iniciativa: 5, vida: 2 },
    inimigos: [{ ...goblin, iniciativa: 20, vida: 20, vidaMaxima: 20 }] });
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 1 : 4, y: 4 })) };
  const acao = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    alvosArea: "inimigos", areaIndiscriminada: true, duracao: 2 };
  estado = combate.usarAcao(estado, "inimigo-1", acao, dano(3));
  estado = combate.mover(estado, 2, 4);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 0);

  estado = combate.iniciar({ jogador: { ...jogador, defesa: 0, iniciativa: 5, vida: 2 },
    inimigos: [{ ...goblin, iniciativa: 20, vida: 20, vidaMaxima: 20 }] });
  estado = { ...estado, combatentes: estado.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 1 : 4, y: 4 })) };
  estado = combate.usarAcao(estado, "inimigo-1", acao, dano(3));
  estado = combate.finalizarTurno(estado);
  estado = combate.mover(estado, 3, 4);
  const alvo = estado.combatentes.find((x) => x.id === "jogador");
  assert.equal(alvo.vida, 0);
  assert.equal(alvo.x, 3);
});

test("aura restrita a inimigos mantém o filtro nos turnos seguintes e permite resistência", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0 }, aliados: [{ ...goblin, nome: "Aliado" }],
    inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20 }] });
  const posicoes = { jogador: [4, 4], "aliado-1": [5, 4], "inimigo-1": [4, 5] };
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const acao = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    areaIndiscriminada: true, alvosArea: "inimigos", duracao: 2, resistencia: {} };
  const resistir = () => ({ total: 15, dificuldade: 10, sucesso: true });
  estado = combate.usarAcao(estado, "jogador", acao, dano(4), resistir);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 20);
  assert.equal(estado.combatentes.find((x) => x.id === "aliado-1").vida, 6);
  assert.equal(estado.combatentes.find((x) => x.id === "inimigo-1").vida, 18);
  estado = combate.finalizarTurno(estado, resistir);
  assert.equal(estado.combatentes.find((x) => x.id === "aliado-1").vida, 6);
  estado = combate.finalizarTurno(estado, resistir);
  assert.equal(estado.combatentes.find((x) => x.id === "inimigo-1").vida, 16);
});

test("aura persistente sem duração permanece ativa e termina quando desativada", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0 }, inimigos: [{ ...goblin, vida: 30, vidaMaxima: 30 }] });
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 4 : 5, y: 4 })) };
  const acao = { nome: "Aura persistente", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    persistente: true, areaIndiscriminada: true, alvosArea: "inimigos", duracao: 0 };
  estado = combate.usarAcao(estado, "jogador", acao, dano(1));
  assert.equal(estado.auras.length, 1);
  assert.deepEqual(estado.combatentes.find((x) => x.id === "jogador").ativos, ["Aura persistente"]);
  for (let i = 0; i < 6; i++) estado = combate.finalizarTurno(estado);
  assert.equal(estado.auras.length, 1);
  estado = { ...estado, combatentes: estado.combatentes.map((x) => x.id === "jogador" ? { ...x, ativos: [] } : x) };
  estado = combate.limparAurasPersistentes(estado);
  assert.equal(estado.auras.length, 0);
});

test("interromper concentração remove ativação pendente da aura persistente", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0, ativos: ["Aura"] }, inimigos: [goblin] });
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 4 : 5, y: 4 })) };
  const acao = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    persistente: true, tempoAtivacao: 2, alvosArea: "inimigos" };
  estado = combate.usarAcao(estado, "jogador", acao, dano(1));
  estado = combate.finalizarTurno(estado);
  estado = combate.usarAcao(estado, "jogador", golpe, dano(1), undefined, () => ({ sucesso: false, total: 0 }));
  const conjurador = estado.combatentes.find((x) => x.id === "jogador");
  assert.equal(conjurador.concentracao, undefined);
  assert.deepEqual(conjurador.ativos, []);
  assert.equal(estado.auras?.length || 0, 0);
});

test("IA aproxima-se para usar aura pessoal, que não é conjurada de novo enquanto ativa", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5, defesa: 0 },
    inimigos: [{ ...goblin, iniciativa: 20, vida: 20, vidaMaxima: 20 }] });
  const posicoes = { jogador: [4, 4], "inimigo-1": [7, 4] };
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const acao = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    areaIndiscriminada: true, alvosArea: "inimigos", duracao: 2, dano: "1d4" };
  const opcoes = { acoesDe: () => [acao], resolver: () => dano(2), rng: () => 0.5 };
  estado = combate.turnoAutomatico(estado, opcoes);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 18);
  assert.equal(estado.auras.length, 1);
  assert.equal(estado.agiu, true);
  estado = combate.turnoAutomatico({ ...estado, agiu: false }, opcoes);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 18);
  assert.equal(estado.auras.length, 1);
});

test("IA ativa aura persistente com concentração e não repete o custo", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5, defesa: 0 },
    inimigos: [{ ...goblin, tipo: "npc", iniciativa: 20, determinacao: 4, determinacaoMaxima: 4 }] });
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 4 : 5, y: 4 })) };
  const aura = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true, persistente: true,
    tempoAtivacao: 2, custoPD: 2, dano: "1d4", alvosArea: "inimigos", areaIndiscriminada: true };
  const opcoes = { acoesDe: () => [aura], resolver: () => dano(2), rng: () => 0.5 };
  estado = combate.turnoAutomatico(estado, opcoes);
  const conjurador = estado.combatentes[1];
  assert.equal(conjurador.determinacao, 2);
  assert.deepEqual(conjurador.ativos, ["Aura"]);
  assert.equal(conjurador.concentracao.turnosRestantes, 2);
  assert.equal(estado.auras?.length || 0, 0);
  estado = combate.finalizarTurno(estado);
  estado = combate.finalizarTurno(estado);
  estado = combate.finalizarTurno(estado);
  assert.equal(estado.auras.length, 1);
  assert.equal(estado.combatentes[1].determinacao, 2);
});

test("IA usa invocação com aura persistente pelo caminho de invocação, sem repetir", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5, defesa: 0 },
    inimigos: [{ ...goblin, iniciativa: 20, vida: 20, vidaMaxima: 20 }] });
  const estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 4 : 5, y: 4 })) };
  const aura = { nome: "Convocação", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true, persistente: true,
    dano: "1d4", alvosArea: "inimigos", invocacao: { alcance: 1, limiteUsos: 2 } };
  let invocacoes = 0;
  const opcoes = { acoesDe: () => [aura], resolver: () => dano(1), podeInvocar: () => true,
    executarInvocacao: (base) => { invocacoes++; return combate.invocar(base, { invocadorId: "inimigo-1",
      fichas: [{ ...goblin, nome: "Servo", dadosInvocado: {} }], alcance: 1 }); }, rng: () => 0.8 };
  const proximo = combate.turnoAutomatico(estado, opcoes);
  assert.equal(invocacoes, 1);
  assert.equal(proximo.auras.length, 1);
  combate.turnoAutomatico({ ...proximo, agiu: false }, opcoes);
  assert.equal(invocacoes, 1);
});

test("dano recorrente da aura exige concentração e deixa de agir após derrota do conjurador", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 5, defesa: 0 },
    inimigos: [{ ...goblin, iniciativa: 10, vida: 20, vidaMaxima: 20 }] });
  const posicoes = { jogador: [4, 4], "inimigo-1": [5, 4] };
  let estado = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const aura = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    alvosArea: "inimigos", areaIndiscriminada: true, duracao: 2 };
  let testes = 0;
  const concentracao = () => { testes++; return { sucesso: false, total: 1 }; };
  estado = combate.usarAcao(estado, "inimigo-1", aura, dano(2), undefined, concentracao);
  estado = combate.finalizarTurno(estado, undefined, concentracao);
  const conjuracao = { ...tiro, nome: "Conjuração", tempoAtivacao: 2 };
  estado = combate.usarAcao(estado, "inimigo-1", conjuracao, dano(1));
  estado = combate.finalizarTurno(estado, undefined, concentracao);
  estado = combate.finalizarTurno(estado, undefined, concentracao);
  assert.equal(testes, 1);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").concentracao, undefined);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 14);
  estado = combate.usarAcao(estado, "inimigo-1", tiro, dano(20));
  estado = combate.finalizarTurno(estado);
  assert.equal(estado.auras.length, 0);
  assert.equal(estado.combatentes.find((x) => x.id === "jogador").vida, 14);
});

test("primeiro dano efetivo registra gatilho apenas uma vez, inclusive em golpe fatal", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 10, vidaMaxima: 10, defesa: 2 }] });
  c = combate.usarAcao(c, "inimigo-1", tiro, dano(2));
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-1").eventoPrimeiroDano, undefined);
  c = combate.usarAcao({ ...c, agiu: false }, "inimigo-1", tiro, dano(20));
  const alvo = c.combatentes.find((x) => x.id === "inimigo-1");
  assert.equal(alvo.vida, 0);
  assert.equal(alvo.primeiroDanoRecebido, true);
  assert.equal(alvo.eventoPrimeiroDano, true);
});

test("dano posterior não reativa o gatilho mesmo após cura", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 10, vidaMaxima: 10 }] });
  c = combate.usarAcao(c, "inimigo-1", tiro, dano(3));
  c = { ...c, agiu: false, combatentes: c.combatentes.map((x) => {
    if (x.id !== "inimigo-1") return x;
    const { eventoPrimeiroDano: _, ...resto } = x;
    return { ...resto, vida: resto.vidaMaxima };
  }) };
  c = combate.usarAcao(c, "inimigo-1", tiro, dano(3));
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-1").eventoPrimeiroDano, undefined);
});

test("transição de fase preserva a habilidade que recebeu o primeiro dano", () => {
  const dados = { habilidades: [{ nome: "Ninho" }] };
  const proxima = { nome: "Fase seguinte", vidaMaxima: 10, defesa: 0, nivel: 2, dados: { habilidades: [] } };
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, dados, proximasFases: [proxima] }] });
  c = combate.usarAcao(c, "inimigo-1", tiro, dano(6));
  const chefe = c.combatentes.find((x) => x.id === "inimigo-1");
  assert.equal(chefe.eventoPrimeiroDano, true);
  assert.equal(chefe.fontePrimeiroDano.dados.habilidades[0].nome, "Ninho");
  c = { ...c, agiu: false, combatentes: c.combatentes.map((x) => {
    if (x.id !== chefe.id) return x;
    const { eventoPrimeiroDano: _, fontePrimeiroDano: __, ...resto } = x;
    return resto;
  }) };
  c = combate.usarAcao(c, "inimigo-1", tiro, dano(2));
  assert.equal(c.combatentes.find((x) => x.id === chefe.id).eventoPrimeiroDano, undefined);
});

test("dano contínuo fatal resolve gatilho antes de pular o turno do derrotado", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 1, vidaMaxima: 1,
    condicoes: [{ tipo: "em chamas", rodadas: 2, origem: "Teste" }] }] });
  let resolvido = false;
  c = combate.finalizarTurno(c, undefined, undefined, undefined, undefined, undefined, (estado) => {
    const alvo = estado.combatentes.find((x) => x.id === "inimigo-1");
    if (!alvo.eventoPrimeiroDano) return estado;
    resolvido = true;
    const semEvento = { ...estado, combatentes: estado.combatentes.map((x) => {
      if (x.id !== alvo.id) return x;
      const { eventoPrimeiroDano: _, ...resto } = x;
      return resto;
    }) };
    return combate.invocar(semEvento, { invocadorId: alvo.id, fichas: [{ ...goblin, nome: "Inseto", dadosInvocado: {} }],
      centro: alvo, alcance: 1, permitirInvocadorMorto: true });
  });
  assert.equal(resolvido, true);
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-1").vida, 0);
  assert.equal(c.combatentes.find((x) => x.nome === "Inseto").invocadorId, "inimigo-1");
  assert.equal(combate.resultado(c), null);
});

test("efeitos da armadura só disparam após dano efetivo e não entram em recursão", () => {
  const c = combate.iniciar({
    jogador: { ...jogador, efeitosArmadura: [{ tipo: "Armadura", nome: "Reflexo", area: 1, duracao: 0, duracaoCondicao: 0, remove: [] }] },
    inimigos: [{ ...goblin, vida: 5, efeitosArmadura: [{ tipo: "Armadura", nome: "Reflexo", area: 1, duracao: 0, duracaoCondicao: 0, remove: [] }],
      condicoes: [{ tipo: "envenenado", rodadas: 2, origem: "Teste" }] }]
  });
  let acionamentos = 0;
  const resolverEfeitosArmadura = () => {
    acionamentos++;
    return [{
      acao: { tipo: "Armadura", nome: "Reflexo", area: 1, duracao: 0, duracaoCondicao: 1, remove: ["envenenado"], condicao: "abalado", alcanceTexto: "0" },
      resolucao: { efeitos: [{ tipo: "dano", valor: 3 }, { tipo: "cura", valor: 2 }] }
    }];
  };
  const resultado = combate.usarAcao(c, "inimigo-1", tiro, dano(2), undefined, undefined, resolverEfeitosArmadura);
  assert.equal(acionamentos, 1);
  assert.equal(resultado.combatentes.find((x) => x.id === "jogador").vida, 18);
  assert.equal(resultado.combatentes.find((x) => x.id === "inimigo-1").vida, 5);
  assert.deepEqual(resultado.combatentes.find((x) => x.id === "inimigo-1").condicoes || [], []);
  assert.equal(resultado.combatentes.find((x) => x.id === "jogador").condicoes[0].tipo, "abalado");
});

test("armadura não dispara quando defesa bloqueia todo o dano", () => {
  const c = combate.iniciar({ jogador, inimigos: [{ ...goblin, defesa: 20, efeitosArmadura: [{ tipo: "Armadura", nome: "Reflexo", area: 1, duracao: 0, duracaoCondicao: 0, remove: [] }] }] });
  let acionamentos = 0;
  const resultado = combate.usarAcao(c, "inimigo-1", tiro, dano(2), undefined, undefined, () => {
    acionamentos++;
    return [];
  });
  assert.equal(resultado.combatentes.find((x) => x.id === "inimigo-1").vida, goblin.vida);
  assert.equal(acionamentos, 0);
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

test("obstáculos menores podem ser atravessados, mas não ocupados; paredes antigas continuam bloqueando", () => {
  const inicial = combate.iniciar({ jogador: { ...jogador, tamanho: 2 }, inimigos: [goblin] });
  const grande = { ...inicial.combatentes[0], x: 1, y: 3 };
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "jogador" ? grande : { ...x, x: 9, y: 6 }),
    obstaculos: [{ x: 4, y: 3, tipo: "parede", tamanho: 1 }] };
  assert.equal(combate.posicaoPermitida(c, grande, 3, 3, true), true);
  assert.equal(combate.posicaoPermitida(c, grande, 3, 3), false);
  assert.equal(combate.custosDe(c, grande, 6).get("5,3"), 4);
  assert.equal(combate.mover(c, 5, 3).combatentes[0].x, 5);
  const alta = { ...c, obstaculos: [{ x: 4, y: 3, tipo: "parede", tamanho: 2 }] };
  assert.equal(combate.posicaoPermitida(alta, grande, 3, 3, true), false);
  const antiga = { ...c, obstaculos: [{ x: 4, y: 3, tipo: "parede" }] };
  assert.equal(combate.posicaoPermitida(antiga, grande, 3, 3, true), false);
});

test("visão passa sobre obstáculos do tamanho do observador ou menores", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [goblin] });
  const c = { ...inicial, obstaculos: [{ x: 3, y: 4, tipo: "parede", tamanho: 1 }] };
  const a = { x: 1, y: 4, tamanho: 1 };
  const b = { x: 5, y: 4 };
  assert.equal(combate.linhaLivre(c, a, b), true);
  assert.equal(combate.linhaLivre({ ...c, obstaculos: [{ x: 3, y: 4, tipo: "parede", tamanho: 2 }] }, a, b), false);
});

test("cobertura dimensionada protege apenas unidades de tamanho igual ou menor, inclusive em outra casa ocupada", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20, tamanho: 2 }] });
  const alvo = inicial.combatentes[1];
  const casa = combate.casasOcupadas(alvo)[1];
  const comCobertura = (tamanho) => ({ ...inicial, obstaculos: [{ ...casa, tipo: "cobertura", tamanho }] });
  assert.equal(combate.usarAcao(comCobertura(1), alvo.id, tiro, dano(4)).combatentes[1].vida, 16);
  assert.equal(combate.usarAcao(comCobertura(2), alvo.id, tiro, dano(4)).combatentes[1].vida, 18);
  const legado = { ...inicial, obstaculos: [{ ...casa, tipo: "cobertura" }] };
  assert.equal(combate.usarAcao(legado, alvo.id, tiro, dano(4)).combatentes[1].vida, 18);
});

test("personagens e NPCs que chegam a zero ficam morrendo, sem virar restos; criaturas não", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [
    { ...goblin, nome: "NPC", tipo: "npc" }, { ...goblin, nome: "Criatura", tipo: "criatura" }
  ] });
  const estado = combate.usarAcao(inicial, "inimigo-1", tiro, dano(6));
  const npc = estado.combatentes.find((x) => x.id === "inimigo-1");
  assert.equal(npc.morrendo, true);
  assert.equal(combate.motivoBloqueio(npc, tiro).includes("não pode agir"), true);
  assert.ok(!combate.restosDisponiveis(estado).some((r) => r.id === npc.id));
  assert.equal(combate.validar(JSON.parse(JSON.stringify(estado))).combatentes[1].morrendo, true);
  const seguinte = combate.usarAcao({ ...estado, agiu: false }, "inimigo-2", tiro, dano(6));
  assert.equal(seguinte.combatentes.find((x) => x.id === "inimigo-2").morrendo, undefined);
  assert.ok(combate.restosDisponiveis(seguinte).some((r) => r.id === "inimigo-2"));
  const ataque = combate.iniciar({ jogador: { ...jogador, tipo: "npc", defesa: 0, vida: 5, iniciativa: 1 },
    inimigos: [{ ...goblin, iniciativa: 10 }] });
  const caido = combate.usarAcao(ataque, "jogador", tiro, dano(5));
  assert.equal(caido.combatentes.find((x) => x.id === "jogador").morrendo, true);
  const criaturaControlada = combate.iniciar({ jogador: { ...jogador, tipo: "criatura", defesa: 0, vida: 5, iniciativa: 1 },
    inimigos: [{ ...goblin, iniciativa: 10 }] });
  const criatura = combate.usarAcao(criaturaControlada, "jogador", tiro, dano(5));
  assert.equal(criatura.combatentes.find((x) => x.id === "jogador").morrendo, undefined);
});

test("morrendo permanece ocupando o mapa, pode ser atacado ou curado e mantém combate aberto", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc" }] });
  let c = combate.usarAcao(inicial, "inimigo-1", tiro, dano(6));
  const alvo = c.combatentes[1];
  assert.equal(combate.resultado(c), null);
  assert.equal(combate.ocupanteEm(c, alvo.x, alvo.y).id, alvo.id);
  assert.equal(combate.posicaoPermitida(c, c.combatentes[0], alvo.x, alvo.y), false);
  c = combate.usarAcao({ ...c, agiu: false }, alvo.id, tiro, dano(3));
  assert.equal(c.combatentes[1].morrendo, true);
  assert.match(c.historico.join(" "), /atacado enquanto morria.*Físico \+ Vigor/);
  const turno = combate.finalizarTurno(c);
  assert.equal(combate.atual(turno).id, alvo.id);
  assert.match(turno.historico.at(-1), /Físico \+ Vigor manualmente no início do turno/);
  c = combate.usarAcao({ ...c, agiu: false }, alvo.id,
    { nome: "Cura", tipo: "Habilidade", alcanceTexto: "Longo" }, { efeitos: [{ tipo: "cura", valor: 3 }] });
  assert.equal(c.combatentes[1].vida, 3);
  assert.equal(c.combatentes[1].morrendo, undefined);
  assert.equal(combate.ocupanteEm(c, alvo.x, alvo.y).id, alvo.id);
});

test("teste de morte registra dificuldade crescente, consequências e acerto crítico", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc" }] });
  let c = combate.usarAcao(inicial, "inimigo-1", tiro, dano(6));
  const teste = (total, critico = false, dados = [3, 4]) => ({
    teste: { total, critico }, dados: dados.map((valor) => ({ tipo: "teste", valor }))
  });
  c = combate.resolverTesteMorte(c, "inimigo-1", teste(10));
  assert.equal(c.combatentes[1].consequencias.dificuldadeMorte, 12);
  c = combate.resolverTesteMorte(c, "inimigo-1", teste(11), 8);
  assert.equal(c.combatentes[1].consequencias.dificuldadeMorte, 14);
  assert.deepEqual(c.combatentes[1].consequencias.condicoes, [{ tipo: "vida", valor: 8 }]);
  c = combate.validar(JSON.parse(JSON.stringify(c)));
  c = combate.resolverTesteMorte(c, "inimigo-1", teste(14, true));
  assert.equal(c.combatentes[1].vida, 1);
  assert.equal(c.combatentes[1].morrendo, undefined);
  assert.equal(c.combatentes[1].consequencias.dificuldadeMorte, 10);
});

test("falha crítica causa morte e resultado 20 estabiliza sem remover do mapa", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc" }] });
  const caido = combate.usarAcao(inicial, "inimigo-1", tiro, dano(6));
  const teste = { teste: { total: 2, critico: false }, dados: [{ tipo: "teste", valor: 1 }, { tipo: "teste", valor: 1 }] };
  const morto = combate.resolverTesteMorte(caido, "inimigo-1", teste);
  assert.equal(morto.combatentes[1].morrendo, undefined);
  assert.equal(combate.resultado(morto), "vitoria");
  assert.ok(combate.restosDisponiveis(morto).some((r) => r.id === "inimigo-1"));
  const estavel = combate.resolverTesteMorte(caido, "inimigo-1",
    { teste: { total: 2, critico: false }, dados: [{ tipo: "teste", valor: 2 }] }, 20);
  const alvo = estavel.combatentes[1];
  assert.equal(alvo.estabilizado, true);
  assert.equal(alvo.morrendo, undefined);
  assert.equal(combate.ocupanteEm(estavel, alvo.x, alvo.y).id, alvo.id);
  assert.equal(combate.resultado(estavel), null);
  assert.ok(!combate.restosDisponiveis(estavel).some((r) => r.id === alvo.id));
  const curado = combate.usarAcao({ ...estavel, agiu: false }, alvo.id,
    { nome: "Cura", tipo: "Habilidade", alcanceTexto: "Longo" }, { efeitos: [{ tipo: "cura", valor: 3 }] });
  assert.equal(curado.combatentes[1].vida, 3);
  assert.equal(curado.combatentes[1].estabilizado, undefined);
  assert.equal(curado.combatentes[1].consequencias.estabilizado, undefined);
});

test("sorteio do teste de morte registra a consequência e o olho sorteado", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc" }] });
  const caido = combate.usarAcao(inicial, "inimigo-1", tiro, dano(6));
  const rolagem = { teste: { total: 3, critico: false }, dados: [{ tipo: "teste", valor: 3 }] };
  const valores = [0.31, 0.8];
  const proximo = combate.sortearTesteMorte(caido, "inimigo-1", rolagem, () => valores.shift());
  assert.deepEqual(proximo.combatentes[1].consequencias.condicoes, [{ tipo: "vida", valor: 7, olho: "esquerdo" }]);
  assert.equal(proximo.combatentes[1].consequencias.dificuldadeMorte, 12);
});

test("cura no chão e conjuração podem alcançar personagens morrendo", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc" }, goblin] });
  let c = combate.usarAcao(inicial, "inimigo-1", tiro, dano(6));
  const alvo = c.combatentes[1];
  const cura = { nome: "Cura", tipo: "Habilidade", alcanceTexto: "Longo", area: 2 };
  const resultado = { efeitos: [{ tipo: "cura", valor: 3 }] };
  const area = combate.usarAcaoNoChao({ ...c, agiu: false }, alvo.x, alvo.y, cura, resultado);
  assert.equal(area.combatentes[1].vida, 3);
  assert.equal(area.combatentes[1].morrendo, undefined);
  c = combate.usarAcao({ ...c, agiu: false }, alvo.id, { ...cura, area: 0, tempoAtivacao: 1 }, resultado);
  c = combate.finalizarTurno(c);
  assert.equal(c.combatentes[1].vida, 3);
  assert.equal(c.combatentes[1].morrendo, undefined);
});

test("item de cura aplicado em aliado morrendo recupera PV e remove a condição", () => {
  const itens = require("./itens-combate.js");
  const [kit] = itens.acoes([{ equipado: true, itens: [{ tipo: "item", nome: "Ataduras", quantidade: 1, total: 1, chave: "bolsos:Ataduras" }] }]);
  const inicial = combate.iniciar({ jogador, aliados: [{ ...goblin, nome: "Caído", tipo: "npc" }], inimigos: [goblin] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "jogador" ? { ...x, x: 4, y: 4 }
    : x.id === "aliado-1" ? { ...x, x: 5, y: 4, vida: 0, morrendo: true, consequencias: { condicoes: [], dificuldadeMorte: 16 } } : x) };
  const proximo = combate.usarAcao(c, "aliado-1", kit, { efeitos: [{ tipo: "cura", valor: 3 }] });
  assert.equal(proximo.combatentes[1].vida, 3);
  assert.equal(proximo.combatentes[1].morrendo, undefined);
  assert.equal(proximo.combatentes[1].consequencias.dificuldadeMorte, 10);
  const semCura = combate.usarAcao(c, "aliado-1", kit, { efeitos: [{ tipo: "cura", valor: 0 }] });
  assert.equal(semCura.combatentes[1].morrendo, true);
});

test("item misto de área aplica cura aos alvos caídos, não ao usuário", () => {
  const inicial = combate.iniciar({ jogador: { ...jogador, vida: 15 }, aliados: [{ ...goblin, nome: "Caído", tipo: "npc" }], inimigos: [goblin] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "jogador" ? { ...x, x: 4, y: 4 }
    : x.id === "aliado-1" ? { ...x, x: 5, y: 4, vida: 0, morrendo: true } : x) };
  const kit = { nome: "Item misto", tipo: "Item", alcanceTexto: "1", area: 2 };
  const proximo = combate.usarAcao(c, "aliado-1", kit, { efeitos: [{ tipo: "dano", valor: 0 }, { tipo: "cura", valor: 3 }] });
  assert.equal(proximo.combatentes[1].vida, 3);
  assert.equal(proximo.combatentes[1].morrendo, undefined);
  assert.equal(proximo.combatentes[0].vida, 18);
});

test("IA socorre aliado morrendo com item acessível, desloca-se e consome a unidade", () => {
  const itens = require("./itens-combate.js");
  const [kit] = itens.acoes([{ equipado: true, itens: [{ tipo: "item", nome: "Ataduras", quantidade: 1, total: 1, chave: "bolsos:Ataduras" }] }]);
  const inicial = combate.iniciar({ jogador: { ...jogador, iniciativa: 1 }, aliados: [{ ...goblin, nome: "Socorrista", tipo: "npc", iniciativa: 20 }], inimigos: [goblin] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "jogador" ? { ...x, x: 5, y: 4, vida: 0, morrendo: true }
    : x.id === "aliado-1" ? { ...x, x: 2, y: 4 } : { ...x, x: 9, y: 4 }) };
  const proximo = combate.turnoAutomatico(c, { acoesDe: () => [], itensDe: () => [kit],
    resolver: () => ({ efeitos: [{ tipo: "cura", valor: 4 }] }), rng: () => 0.5 });
  assert.equal(proximo.combatentes[0].vida, 4);
  assert.equal(proximo.combatentes[0].morrendo, undefined);
  assert.equal(proximo.combatentes[1].usados["bolsos:Ataduras"], 1);
  assert.ok(combate.distancia(proximo.combatentes[0], proximo.combatentes[1]) <= 1);
});

test("IA não gasta item para socorrer inimigo morrendo nem alvo fora de alcance imediato", () => {
  const kit = { tipo: "Item", nome: "Kit", alcanceTexto: "1", cura: "1d6", chaveItem: "kit", totalItem: 1 };
  const inicial = combate.iniciar({ jogador: { ...jogador, iniciativa: 1 }, aliados: [{ ...goblin, nome: "Socorrista", tipo: "npc", iniciativa: 20, movimento: 1 }],
    inimigos: [{ ...goblin, tipo: "npc" }, goblin] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "jogador" ? { ...x, x: 8, y: 4, vida: 0, morrendo: true }
    : x.id === "aliado-1" ? { ...x, x: 2, y: 4 } : x.id === "inimigo-1" ? { ...x, x: 3, y: 4, vida: 0, morrendo: true }
    : { ...x, x: 9, y: 4 }) };
  const proximo = combate.turnoAutomatico(c, { acoesDe: () => [], itensDe: () => [kit],
    resolver: () => { throw new Error("Não deveria consumir o item."); }, rng: () => 0.5 });
  assert.equal(proximo.combatentes[0].morrendo, true);
  assert.equal(proximo.combatentes[2].morrendo, true);
  assert.equal(proximo.combatentes[1].usados, undefined);
});

test("reforços e invocações respeitam as casas de quem está morrendo", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc" }] });
  let c = combate.usarAcao(inicial, "inimigo-1", tiro, dano(6));
  const caido = c.combatentes[1];
  const casas = combate.casasInvocacao(c, c.combatentes[0], caido, 100);
  assert.ok(!casas.some((casa) => casa.x === caido.x && casa.y === caido.y));
  c = combate.adicionarCombatentes(c, { inimigos: [goblin] });
  const reforco = c.combatentes.at(-1);
  assert.notDeepEqual([reforco.x, reforco.y], [caido.x, caido.y]);
});

test("dano contínuo no início do turno não pula quem acabou de ficar morrendo", () => {
  const c = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc", vida: 2,
    efeitos: [{ nome: "Ferida", tipo: "dano", valor: 3, rodadas: 1, origem: "Ana" }] }] });
  const proximo = combate.finalizarTurno(c);
  assert.equal(combate.atual(proximo).id, "inimigo-1");
  assert.equal(combate.atual(proximo).morrendo, true);
  assert.match(proximo.historico.join(" "), /Físico \+ Vigor manualmente no início do turno/);
});

test("aura continua atingindo combatente que começou o turno morrendo", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc" }] });
  let c = combate.usarAcao(inicial, "inimigo-1", tiro, dano(6));
  c = { ...c, auras: [{ origemId: "jogador", rodadas: 2, recemCriada: true,
    acao: { nome: "Aura", tipo: "Habilidade", area: 20, alvosArea: "inimigos" }, resolucao: dano(2) }] };
  c = combate.finalizarTurno(c);
  assert.equal(combate.atual(c).morrendo, true);
  assert.match(c.historico.join(" "), /atacado enquanto morria/);
});

test("migração preserva derrotados antigos e reposiciona morrendo sobrepostos", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc" }, goblin] });
  const { morrendoVersao: _, ...base } = inicial;
  const legado = { ...base, combatentes: inicial.combatentes.map((x, i) => i === 1
    ? { ...x, vida: 0, morrendo: true, x: inicial.combatentes[0].x, y: inicial.combatentes[0].y }
    : i === 2 ? { ...x, tipo: "npc", vida: 0 } : x) };
  const migrado = combate.migrarMorrendo(legado);
  assert.equal(migrado.combatentes[1].morrendo, true);
  assert.notDeepEqual([migrado.combatentes[1].x, migrado.combatentes[1].y], [inicial.combatentes[0].x, inicial.combatentes[0].y]);
  assert.equal(migrado.combatentes[2].morrendo, undefined);
  assert.equal(combate.migrarMorrendo(migrado), migrado);
});

test("nova fase respeita seu tamanho e é reposicionada se não couber", () => {
  const chefe = { ...goblin, proximasFases: [{ nome: "Gigante", vidaMaxima: 10, defesa: 0, nivel: 2, dados: { tamanho: 2 } }] };
  const inicial = combate.iniciar({ jogador, inimigos: [chefe] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, x: 9, y: 4 } : x) };
  const resultado = combate.usarAcao(c, "inimigo-1", tiro, dano(6));
  const gigante = resultado.combatentes.find((x) => x.id === "inimigo-1");
  assert.equal(gigante.tamanho, 2);
  assert.equal(combate.casasOcupadas(gigante).length, 3);
  assert.ok(combate.casasOcupadas(gigante).every((p) => p.x >= 0 && p.x < 10 && p.y >= 0 && p.y < 8));
  assert.match(resultado.historico.join(" "), /reposicionado/);
});

test("crescimento de fase aplica aura ao chefe que entrou nela", () => {
  const chefe = { ...goblin, proximasFases: [{ nome: "Gigante", vidaMaxima: 10, defesa: 0, nivel: 2, dados: { tamanho: 3 } }] };
  const inicial = combate.iniciar({ jogador, inimigos: [chefe] });
  const combatentes = inicial.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 1 : 4, y: 4 }));
  const aura = { origemId: "jogador", rodadas: 2, recemCriada: false,
    acao: { nome: "Aura", tipo: "Habilidade", area: 3, alvosArea: "inimigos", areaIndiscriminada: true },
    resolucao: dano(2) };
  const resultado = combate.usarAcao({ ...inicial, combatentes, auras: [aura] }, "inimigo-1", tiro, dano(6));
  assert.equal(resultado.combatentes.find((x) => x.id === "inimigo-1").vida, 8);
});

test("crescimento de fase expande a aura do chefe sobre inimigos", () => {
  const chefe = { ...goblin, proximasFases: [{ nome: "Gigante", vidaMaxima: 10, defesa: 0, nivel: 2, dados: { tamanho: 3 } }] };
  const inicial = combate.iniciar({ jogador, inimigos: [chefe] });
  const combatentes = inicial.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 1 : 4, y: 4 }));
  const aura = { origemId: "inimigo-1", rodadas: 2, recemCriada: false,
    acao: { nome: "Aura", tipo: "Habilidade", area: 3, alvosArea: "inimigos", areaIndiscriminada: true },
    resolucao: dano(2) };
  const resultado = combate.usarAcao({ ...inicial, combatentes, auras: [aura] }, "inimigo-1", tiro, dano(6));
  assert.equal(resultado.combatentes.find((x) => x.id === "jogador").vida, 19);
});

test("não altera a batalha se a nova fase não tiver espaço", () => {
  const chefe = { ...goblin, proximasFases: [{ nome: "Gigante", vidaMaxima: 10, defesa: 0, nivel: 2, dados: { tamanho: 4 } }] };
  const inicial = combate.iniciar({ jogador, inimigos: [chefe] });
  const combatentes = inicial.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 0 : 1, y: 0 }));
  const obstaculos = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 10; x++) {
    if (!(y === 0 && x < 2)) obstaculos.push({ x, y, tipo: "parede" });
  }
  const c = { ...inicial, combatentes, obstaculos };
  const antes = JSON.stringify(c);
  assert.throws(() => combate.usarAcao(c, "inimigo-1", golpe, dano(6)), /Não há espaço/);
  assert.equal(JSON.stringify(c), antes);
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

test("a IA avisa antes de rolar o ataque e só resolve depois da confirmação", () => {
  const c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99 }] });
  const aviso = combate.turnoAutomatico(c, {
    acoesDe: () => [golpe], reagir: true, resolver: () => dano(4), rng: () => 0.5
  });
  assert.ok(aviso.avisoAtaquePendente);
  assert.equal(aviso.combatentes.find((x) => x.lado === "jogador").vida, jogador.vida);
  const pendente = combate.resolverAtaqueAvisado(aviso,
    () => ({ teste: { total: 10 }, efeitos: [{ tipo: "dano", valor: 4 }] }));
  assert.ok(pendente.reacaoPendente);
  assert.equal(pendente.combatentes.find((x) => x.lado === "jogador").vida, jogador.vida);
});

test("reação a ataque em área protege só o jogador, sem anular o efeito nos demais", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0, iniciativa: 5 },
    aliados: [{ ...goblin, nome: "Aliado" }], inimigos: [{ ...goblin, iniciativa: 20 }] });
  const posicoes = { jogador: [4, 4], "aliado-1": [4, 5], "inimigo-1": [5, 4] };
  const base = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const acao = { ...tiro, area: 2, areaIndiscriminada: true, alvosArea: "inimigos" };
  const pendente = { ...base, reacaoPendente: { atacanteId: "inimigo-1", acao,
    resolucao: { teste: { total: 10 }, efeitos: [{ tipo: "dano", valor: 4 }] } } };
  const esquiva = combate.resolverReacao(pendente, "esquivar", 12);
  assert.equal(esquiva.combatentes.find((x) => x.id === "jogador").vida, 20);
  assert.equal(esquiva.combatentes.find((x) => x.id === "aliado-1").vida, 2);
  const defesa = combate.resolverReacao(pendente, "defender", 12);
  assert.equal(defesa.combatentes.find((x) => x.id === "jogador").vida, 18);
  assert.equal(defesa.combatentes.find((x) => x.id === "aliado-1").vida, 2);
});

test("IA avisa antes de lançar aura contra jogador e reação preserva efeitos nos outros alvos", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0, iniciativa: 5 },
    aliados: [{ ...goblin, nome: "Aliado" }], inimigos: [{ ...goblin, iniciativa: 20 }] });
  const posicoes = { jogador: [4, 4], "aliado-1": [5, 5], "inimigo-1": [5, 4] };
  const base = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const acao = { nome: "Aura", tipo: "Habilidade", alcanceTexto: "0", area: 2, aura: true,
    areaIndiscriminada: true, alvosArea: "inimigos", duracao: 2, dano: "1d4" };
  const aviso = combate.turnoAutomatico(base, { acoesDe: () => [acao], reagir: true,
    resolver: () => { throw new Error("Não deve rolar antes do aviso"); }, rng: () => 0.5 });
  assert.ok(aviso.avisoAtaquePendente);
  const pendente = combate.resolverAtaqueAvisado(aviso,
    () => ({ teste: { total: 10 }, efeitos: [{ tipo: "dano", valor: 4 }] }));
  const depois = combate.resolverReacao(pendente, "esquivar", 12);
  assert.equal(depois.combatentes.find((x) => x.id === "jogador").vida, 20);
  assert.equal(depois.combatentes.find((x) => x.id === "aliado-1").vida, 2);
  assert.equal(depois.auras.length, 1);
});

test("IA avisa jogador atingido pela área mesmo quando outro aliado é o centro", () => {
  const c = combate.iniciar({ jogador: { ...jogador, defesa: 0, iniciativa: 5 },
    aliados: [{ ...goblin, nome: "Aliado" }], inimigos: [{ ...goblin, iniciativa: 20 }] });
  const posicoes = { jogador: [4, 4], "aliado-1": [5, 4], "inimigo-1": [6, 4] };
  const base = { ...c, combatentes: c.combatentes.map((x) => ({ ...x, x: posicoes[x.id][0], y: posicoes[x.id][1] })) };
  const acao = { ...golpe, area: 2, areaIndiscriminada: true, alvosArea: "inimigos" };
  const aviso = combate.turnoAutomatico(base, { acoesDe: () => [acao], reagir: true,
    resolver: () => { throw new Error("Não deve rolar antes do aviso"); }, rng: () => 0.5 });
  assert.equal(aviso.avisoAtaquePendente.alvoId, "aliado-1");
  assert.equal(aviso.avisoAtaquePendente.reacaoAlvoId, "jogador");
  const pendente = combate.resolverAtaqueAvisado(aviso,
    () => ({ teste: { total: 10 }, efeitos: [{ tipo: "dano", valor: 4 }] }));
  const depois = combate.resolverReacao(pendente, "esquivar", 12);
  assert.equal(depois.combatentes.find((x) => x.id === "jogador").vida, 20);
  assert.equal(depois.combatentes.find((x) => x.id === "aliado-1").vida, 2);
});

test("entrar na zona de ameaça pausa a IA e permite atacar como reação sem gastar a ação do turno", () => {
  const c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99 }] });
  const aviso = combate.turnoAutomatico(c, {
    acoesDe: () => [golpe], reagir: true, zonaAmeaca: 1, resolver: () => dano(4), rng: () => 0.5
  });
  assert.ok(aviso.reacaoMovimentoPendente);
  const antes = aviso.combatentes.find((x) => x.id === "inimigo-1");
  assert.equal(combate.distancia(antes, aviso.combatentes.find((x) => x.id === "jogador")), 1);
  const reacao = combate.resolverReacaoMovimento(aviso, "atacar", golpe, () => dano(2));
  assert.equal(reacao.combatentes.find((x) => x.id === "inimigo-1").vida, goblin.vida - 2);
  assert.equal(reacao.agiu, false);
  assert.equal(reacao.turno, aviso.turno);
  assert.equal(reacao.reacoes, 1);
});

test("criatura derrotada na reação de movimento não pode retomar seu turno", () => {
  const inicial = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99 }, { ...goblin, iniciativa: 1 }] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, x: 8, y: 4 }
    : x.id === "inimigo-2" ? { ...x, x: 9, y: 0 } : x) };
  const aviso = combate.turnoAutomatico(c, {
    acoesDe: () => [golpe], reagir: true, zonaAmeaca: 1, resolver: () => dano(4), rng: () => 0.5
  });
  const reacao = combate.resolverReacaoMovimento(aviso, "atacar", golpe, () => dano(20));
  assert.equal(combate.atual(reacao).vida, 0);
  const depois = combate.turnoAutomatico(reacao, {
    acoesDe: () => [golpe], reagir: true, zonaAmeaca: 1, resolver: () => { throw new Error("Não deve rolar ataque"); }, rng: () => 0.5
  });
  assert.equal(depois.avisoAtaquePendente, undefined);
  assert.throws(() => combate.usarAcao(reacao, "jogador", golpe, dano(4)), /derrotado/i);
  assert.throws(() => combate.mover(reacao, 0, 0), /derrotado/i);
  assert.notEqual(combate.atual(combate.finalizarTurno(reacao)).id, combate.atual(reacao).id);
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

test("tamanhos ocupam a forma de Lancer e o alcance parte da borda", () => {
  for (const [tamanho, quantidade] of [[0.5, 1], [1, 1], [2, 3], [3, 7], [4, 12]]) {
    const casas = combate.casasOcupadas({ x: 5, y: 4, tamanho });
    assert.equal(casas.length, quantidade);
    assert.equal(new Set(casas.map(({ x, y }) => `${x},${y}`)).size, quantidade);
  }
  const grande = { x: 5, y: 4, tamanho: 2 };
  assert.equal(combate.distancia(grande, { x: 7, y: 4 }), 1);
  assert.equal(combate.distancia({ x: 5, y: 4 }, { x: 7, y: 4 }), 2);
  assert.throws(() => combate.casasOcupadas({ x: 0, y: 0, tamanho: 5 }), /Tamanho/);
});

test("linha de visão alcançável usa o mesmo par de casas que está dentro do alcance", () => {
  const c = { obstaculos: [{ x: 4, y: 3, tipo: "parede" }] };
  const a = { x: 2, y: 3, tamanho: 2 };
  const b = { x: 6, y: 3, tamanho: 2 };
  assert.equal(combate.distancia(a, b), 3);
  assert.equal(combate.linhaLivre(c, a, b), true);
  assert.equal(combate.linhaLivre(c, a, b, 3), false);
});

test("posiciona unidades grandes sem sobreposição ou ultrapassar os limites", () => {
  const c = combate.iniciar({ jogador: { ...jogador, tamanho: 2 },
    inimigos: [{ ...goblin, tamanho: 3 }] });
  const [a, b] = c.combatentes;
  const casasA = combate.casasOcupadas(a);
  const casasB = combate.casasOcupadas(b);
  assert.ok([...casasA, ...casasB].every((p) => p.x >= 0 && p.y >= 0 && p.x < combate.largura && p.y < combate.altura));
  assert.ok(casasA.every((p) => !casasB.some((o) => o.x === p.x && o.y === p.y)));
  assert.equal(combate.ocupanteEm(c, casasA[1].x, casasA[1].y).id, a.id);
  assert.equal(combate.posicaoPermitida(c, a, combate.largura - 1, 0), false);
});

test("bloqueia posição ocupada, permite atravessar menor e encerra movimento ao engajar igual", () => {
  const base = combate.iniciar({ jogador: { ...jogador, tamanho: 2, movimento: 12, iniciativa: 99 },
    inimigos: [{ ...goblin, tamanho: 1, iniciativa: 1 }] });
  const c = { ...base, combatentes: base.combatentes.map((x) => ({ ...x, x: x.id === "jogador" ? 1 : 4, y: 3 })) };
  const eu = combate.atual(c);
  assert.equal(combate.posicaoPermitida(c, eu, 3, 3), false);
  assert.equal(combate.posicaoPermitida(c, eu, 3, 3, true), true);
  assert.ok(combate.custosDe(c, eu).has("6,3"));
  const igual = { ...c, combatentes: c.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, tamanho: 2 } : x) };
  assert.equal(combate.posicaoPermitida(igual, eu, 3, 3, true), false);
  assert.equal(combate.custosDe(igual, eu, 3).has("6,3"), false);
  const engajado = combate.mover(igual, 2, 3);
  assert.equal(engajado.movido, combate.movimentoDe(combate.atual(engajado)));
  assert.throws(() => combate.mover(engajado, 1, 3), /Movimento insuficiente/);
});

test("migração de batalha antiga reposiciona sobreposições e preserva o original", () => {
  const base = combate.iniciar({ jogador: { ...jogador, iniciativa: 99 }, inimigos: [goblin] });
  const antigo = { ...base, tamanhos: undefined, combatentes: base.combatentes.map((x) =>
    ({ ...x, x: x.id === "jogador" ? 3 : 4, y: 4 })) };
  const antes = JSON.stringify(antigo);
  const migrado = combate.migrarTamanhos(antigo, (x) => x.id === "jogador" ? 2 : 1);
  assert.equal(JSON.stringify(antigo), antes);
  assert.equal(migrado.tamanhos, 1);
  assert.match(migrado.historico.at(-1), /reposicionados/);
  const casas = migrado.combatentes.flatMap(combate.casasOcupadas).map((p) => `${p.x},${p.y}`);
  assert.equal(new Set(casas).size, casas.length);
  assert.equal(combate.migrarTamanhos(migrado, () => 1), migrado);
});

test("personagem que cai fica morrendo em vez de encerrar o combate", () => {
  let c = combate.iniciar({ jogador: { ...jogador, vida: 2 }, inimigos: [{ ...goblin, iniciativa: 99 }] });
  c = combate.turnoAutomatico(c, { acoesDe: () => [tiro], resolver: () => dano(9), rng: () => 0.5 });
  assert.equal(combate.resultado(c), null);
  assert.equal(c.combatentes[0].morrendo, true);
});

test("o combate continua após a queda do personagem controlado enquanto houver aliados vivos", () => {
  const inicial = combate.iniciar({ jogador, aliados: [{ ...goblin, nome: "Aliada" }], inimigos: [goblin] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "jogador" ? { ...x, vida: 0 } : x) };
  assert.equal(combate.resultado(c), null);
  const semEquipe = { ...c, combatentes: c.combatentes.map((x) => x.id === "aliado-1" ? { ...x, vida: 0 } : x) };
  assert.equal(combate.resultado(semEquipe), "derrota");
});

test("a IA se cura e consome um item de colete quando está ferida", () => {
  const item = { tipo: "Item", nome: "Kit de cura", alcanceTexto: "0", cura: "1d6",
    chaveItem: "colete:Kit de cura", totalItem: 1 };
  const c = combate.iniciar({
    jogador,
    inimigos: [{ ...goblin, iniciativa: 99, vida: 2 }]
  });
  const resultado = combate.turnoAutomatico(c, {
    acoesDe: () => [],
    itensDe: () => [item],
    resolver: () => ({ efeitos: [{ tipo: "cura", valor: 4 }] }),
    rng: () => 0.5
  });
  const inimigo = resultado.combatentes.find((x) => x.id === "inimigo-1");
  assert.equal(inimigo.vida, 6);
  assert.equal(inimigo.usados["colete:Kit de cura"], 1);
});

test("a IA usa e consome itens ofensivos de colete", () => {
  const item = { tipo: "Item", nome: "Bomba", alcanceTexto: "10", dano: "1d6",
    chaveItem: "colete:Bomba", totalItem: 1 };
  const c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 99 }] });
  const resultado = combate.turnoAutomatico(c, {
    acoesDe: () => [],
    itensDe: () => [item],
    resolver: () => dano(3),
    rng: () => 0.5
  });
  assert.equal(resultado.combatentes.find((x) => x.id === "jogador").vida, jogador.vida - 2);
  assert.equal(resultado.combatentes.find((x) => x.id === "inimigo-1").usados["colete:Bomba"], 1);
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

test("registra o dado de medo usado no teste de resistência", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20 }] });
  c = combate.mover(c, 2, 4);
  c = combate.usarAcao(c, "inimigo-1", veneno, dano(8),
    () => ({ total: 5, dificuldade: 12, sucesso: false, medo: { valor: 11, invalidados: 2 } }));
  assert.match(c.historico.join("\n"), /dado de medo 11, 2 dado\(s\) invalidado\(s\) na resistência/);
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

test("restrições de uma condição ativa seguem os parâmetros atuais da regra", () => {
  const anterior = combate.efeitosCondicao.silenciado;
  const eu = { vida: 10, condicoes: [{ tipo: "silenciado", rodadas: 2, origem: "Teste" }] };
  try {
    assert.match(combate.motivoBloqueio(eu, { tipo: "Habilidade" }), /silenciado/);
    combate.efeitosCondicao.silenciado = { bloqueia: "Arma" };
    assert.equal(combate.motivoBloqueio(eu, { tipo: "Habilidade" }), "");
    assert.match(combate.motivoBloqueio(eu, { tipo: "Arma" }), /silenciado/);
    combate.efeitosCondicao.silenciado = { bloqueia: "Ofensiva" };
    assert.match(combate.motivoBloqueio(eu, { tipo: "Habilidade", dano: "1d4" }), /silenciado/);
    assert.equal(combate.motivoBloqueio(eu, { tipo: "Item", dano: "1d4" }), "");
  } finally {
    combate.efeitosCondicao.silenciado = anterior;
  }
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
    assert.ok(combate.custosDe({ ...base, combatentes: [jog] }, jog).has(`${inimigo.x},${inimigo.y}`));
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
  assert.equal(revide.combatentes[1].eventoPrimeiroDano, true);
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

test("invocados recebem ficha, vínculo e iniciativa própria sem interromper o turno", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 10 }, inimigos: [goblin] });
  const fichas = [8, 18].map((iniciativa) => ({
    nome: "Sussurro", nivel: 1, vida: 12, vidaMaxima: 12, defesa: 0, iniciativa,
    dadosInvocado: { identificacao: { nome: "Sussurro" }, recursos: { "vida-maxima": "12" } }
  }));
  const novo = combate.invocar(c, { invocadorId: "jogador", fichas, limite: 2 });
  const invocados = novo.combatentes.filter((x) => x.invocadorId === "jogador");
  assert.equal(invocados.length, 2);
  assert.deepEqual(invocados.map((x) => x.iniciativa), [8, 18]);
  assert.ok(invocados.every((x) => x.tipo === "npc" && x.lado === "aliado"));
  assert.equal(combate.atual(novo).id, combate.atual(c).id);
  assert.equal(new Set(novo.combatentes.map((x) => `${x.x},${x.y}`)).size, novo.combatentes.length);
  assert.throws(() => combate.invocar(novo, { invocadorId: "jogador", fichas: [fichas[0]], limite: 2 }), /limite/i);
});

test("morte do invocador não remove invocados de rituais antigos", () => {
  let c = combate.iniciar({ jogador: { ...jogador, vida: 2, vidaMaxima: 2, defesa: 0 }, inimigos: [{ ...goblin, iniciativa: 20 }] });
  const ficha = { ...goblin, dadosInvocado: {} };
  c = combate.invocar(c, { invocadorId: "jogador", origem: "Famélicos", fichas: [ficha], vinculoRitual: "proprio" });
  c = combate.usarAcao(c, "jogador", tiro, dano(3));
  assert.equal(c.combatentes.find((x) => x.id === "invocado-1").vida, 6);
});

test("falha na manutenção pode tornar independente um invocado vinculado ao ritual", () => {
  const ficha = { ...goblin, nome: "Servo", dadosInvocado: {} };
  const manutencao = { testes: [{ atributo: "", pericia: "disciplina", dificuldade: 10 }], aoFalhar: "inimigo" };
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.invocar(c, { invocadorId: "jogador", origem: "Ritual", fichas: [ficha], manutencao, vinculoRitual: "proprio" });
  while (combate.atual(c).id !== "inimigo-1") c = combate.finalizarTurno(c);
  do { c = combate.finalizarTurno(c, undefined, undefined, undefined, undefined, () => ({ total: 1 })); }
  while (combate.atual(c).id !== "jogador");
  const servo = c.combatentes.find((x) => x.nome === "Servo");
  assert.equal(servo.independente, true);
  assert.equal(servo.vinculoRitual, undefined);
  assert.equal(servo.aoMorrerInvocador, "permanece");
});

test("manutenção testa uma vez por habilidade no início dos turnos seguintes e aplica a falha configurada", () => {
  const ficha = { nome: "Cópia", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 8, dadosInvocado: {} };
  const manutencao = { testes: [{ atributo: "", pericia: "bruxaria", dificuldade: 15 },
    { atributo: "mente", pericia: "disciplina", dificuldade: 20 }], aoFalhar: "inimigo" };
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.invocar(c, { invocadorId: "jogador", origem: "Imagem", fichas: [ficha, ficha], manutencao });
  const testes = [];
  const rolar = (invocador, teste) => {
    testes.push([invocador.id, teste.pericia]);
    return { total: teste.pericia === "bruxaria" ? 14 : 21, sucesso: teste.pericia !== "bruxaria" };
  };
  while (combate.atual(c).id !== "inimigo-1") c = combate.finalizarTurno(c, undefined, undefined, undefined, undefined, rolar);
  assert.equal(testes.length, 0);
  c = combate.finalizarTurno(c, undefined, undefined, undefined, undefined, rolar);
  assert.equal(combate.atual(c).id, "jogador");
  assert.deepEqual(testes, [["jogador", "bruxaria"]]);
  assert.ok(c.combatentes.filter((x) => x.invocadorId === "jogador").every((x) => x.independente && !x.manutencaoInvocacao));
  assert.match(c.historico.join("\n"), /falha.*manutenção/i);
  assert.doesNotThrow(() => combate.validar(JSON.parse(JSON.stringify(c))));
});

test("manutenção bem-sucedida continua ativa e exige resolução explícita", () => {
  const ficha = { nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 8, dadosInvocado: {} };
  const manutencao = { testes: [{ atributo: "mente", pericia: "", dificuldade: 10 }], aoFalhar: "desaparece" };
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.invocar(c, { invocadorId: "jogador", origem: "Ritual", fichas: [ficha], manutencao });
  c = combate.finalizarTurno(c);
  c = combate.finalizarTurno(c);
  assert.throws(() => combate.finalizarTurno(c), /teste de manutenção/i);
  c = combate.finalizarTurno(c, undefined, undefined, undefined, undefined, () => ({ total: 10, sucesso: true }));
  assert.equal(c.combatentes.find((x) => x.nome === "Servo").lado, "aliado");
  assert.deepEqual(c.combatentes.find((x) => x.nome === "Servo").manutencaoInvocacao, manutencao);
  assert.match(c.historico.join("\n"), /mantém.*invocação/i);
});

test("invocado independente pode atacar antigos aliados e impede vitória antecipada", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 20 }, goblin] });
  c = { ...c, combatentes: c.combatentes.map((x) => x.id === "inimigo-1"
    ? { ...x, independente: true, x: 6, y: 4 }
    : x.id === "inimigo-2" ? { ...x, x: 7, y: 4 } : { ...x, x: 0, y: 0 }) };
  c = combate.turnoAutomatico(c, { acoesDe: () => [golpe], resolver: () => dano(3), rng: () => 0.5 });
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-2").vida, 3);
  const semInimigos = { ...c, combatentes: c.combatentes.map((x) => x.id === "inimigo-2" ? { ...x, vida: 0 } : x) };
  assert.equal(combate.resultado(semInimigos), null);
});

test("equipes adicionais e independentes combatem todos os grupos rivais", () => {
  const c = combate.iniciar({ jogador, aliados: [{ ...goblin, nome: "Parceiro" }], inimigos: [
    { ...goblin, nome: "Equipe vermelha" },
    { ...goblin, nome: "Equipe verde", equipe: "equipe-3" },
    { ...goblin, nome: "Isolado", independente: true },
    { ...goblin, nome: "Outro isolado", independente: true }
  ] });
  const [eu, parceiro, vermelho, verde, isolado, outro] = c.combatentes;
  assert.equal(combate.hostis(eu, parceiro), false);
  assert.equal(combate.hostis(vermelho, verde), true);
  assert.equal(combate.hostis(isolado, outro), true);
  assert.equal(combate.hostis(eu, isolado), true);
  const semJogador = { ...c, combatentes: c.combatentes.map((x) =>
    x.lado === "jogador" || x.lado === "aliado" ? { ...x, vida: 0 } : x) };
  assert.equal(combate.resultado(semJogador), null);
  const vencedor = { ...semJogador, combatentes: semJogador.combatentes.map((x) =>
    x.id !== verde.id ? { ...x, vida: 0 } : x) };
  assert.equal(combate.resultado(vencedor), "derrota");
});

test("invocações e conversão mantêm a equipe correspondente", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc", equipe: "equipe-3" }] });
  const alvo = c.combatentes[1];
  c = combate.invocar(c, { invocadorId: alvo.id, fichas: [{ ...goblin, dadosInvocado: {} }] });
  assert.equal(c.combatentes.at(-1).equipe, "equipe-3");
  assert.equal(combate.hostis(c.combatentes[1], c.combatentes.at(-1)), false);
  c = { ...c, combatentes: c.combatentes.map((x) => x.id === alvo.id ? { ...x, x: 2, y: 4 } : x) };
  c = combate.convencer(c, alvo.id, 100);
  assert.equal(c.combatentes.find((x) => x.id === alvo.id).equipe, undefined);
  assert.equal(combate.hostis(c.combatentes[0], c.combatentes.find((x) => x.id === alvo.id)), false);
});

test("IA de uma equipe escolhe e ataca outra equipe, não apenas o jogador", () => {
  const inicial = combate.iniciar({ jogador: { ...jogador, iniciativa: 1 }, inimigos: [
    { ...goblin, iniciativa: 20 }, { ...goblin, nome: "Rival", equipe: "equipe-3", vida: 20, vidaMaxima: 20, iniciativa: 5 }
  ] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => ({ ...x,
    x: x.id === "jogador" ? 0 : x.id === "inimigo-1" ? 4 : 5, y: 4 })) };
  const proximo = combate.turnoAutomatico(c, { acoesDe: () => [tiro], resolver: () => dano(3), rng: () => 0.5 });
  assert.equal(proximo.combatentes[2].vida, 17);
  assert.equal(proximo.combatentes[0].vida, jogador.vida);
  assert.equal(proximo.estatisticas.danoCausado, 0);
  assert.equal(proximo.estatisticas.danoSofrido, 0);
});

test("dano de uma equipe rival interrompe concentração de outra sem contar para o jogador", () => {
  const inicial = combate.iniciar({ jogador: { ...jogador, iniciativa: 1 }, inimigos: [
    { ...goblin, iniciativa: 20 }, { ...goblin, nome: "Rival", equipe: "equipe-3", vida: 20, vidaMaxima: 20, iniciativa: 5 }
  ] });
  const c = { ...inicial, combatentes: inicial.combatentes.map((x) => ({ ...x,
    x: x.id === "jogador" ? 0 : x.id === "inimigo-1" ? 4 : 5, y: 4,
    ...(x.id === "inimigo-2" ? { concentracao: { turnosRestantes: 1, acao: { nome: "Conjuração" }, resolucao: {}, alvoId: x.id } } : {})
  })) };
  let dificuldade;
  const proximo = combate.usarAcao(c, "inimigo-2", tiro, dano(3), undefined, (_, valor) => {
    dificuldade = valor;
    return { sucesso: false, total: 0 };
  });
  assert.equal(dificuldade, 3);
  assert.equal(proximo.combatentes[2].concentracao, undefined);
  assert.equal(proximo.estatisticas.danoCausado, 0);
});

test("dano contínuo entre equipes rivais não entra no resumo aliado", () => {
  const inicial = combate.iniciar({ jogador: { ...jogador, iniciativa: 1 }, inimigos: [
    { ...goblin, iniciativa: 20 }, { ...goblin, nome: "Rival", equipe: "equipe-3", vida: 20, vidaMaxima: 20, iniciativa: 5 }
  ] });
  let c = { ...inicial, combatentes: inicial.combatentes.map((x) => ({ ...x,
    x: x.id === "jogador" ? 0 : x.id === "inimigo-1" ? 4 : 5, y: 4 })) };
  c = combate.usarAcao(c, "inimigo-2", { ...tiro, duracao: 2 }, dano(3));
  c = combate.finalizarTurno(JSON.parse(JSON.stringify(c)));
  assert.equal(c.combatentes[2].vida, 14);
  assert.equal(c.estatisticas.danoCausado, 0);
  assert.equal(c.estatisticas.danoSofrido, 0);
});

test("turno perdido não dispensa manutenção e a falha pode encerrar invocados vinculados", () => {
  const ficha = { nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 8, dadosInvocado: {} };
  const manutencao = { testes: [{ atributo: "", pericia: "disciplina", dificuldade: 10 }], aoFalhar: "desaparece" };
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.invocar(c, { invocadorId: "jogador", origem: "Servo", fichas: [ficha], manutencao });
  c = combate.invocar(c, { invocadorId: "invocado-1", fichas: [{ ...ficha, nome: "Vinculado" }], aoMorrerInvocador: "desaparece" });
  c = combate.finalizarTurno(c);
  while (combate.atual(c).id !== "inimigo-1") c = combate.finalizarTurno(c);
  c = { ...c, combatentes: c.combatentes.map((x) => x.id === "jogador"
    ? { ...x, condicoes: [{ tipo: "atordoado", rodadas: 1, origem: "Teste" }] } : x) };
  c = combate.finalizarTurno(c, undefined, undefined, undefined, undefined, () => ({ total: 1 }));
  assert.equal(c.combatentes.find((x) => x.nome === "Servo").independente, true);
  assert.equal(c.combatentes.find((x) => x.nome === "Vinculado").vida, 5);
  assert.match(c.historico.join("\n"), /perde o turno/);
});

test("invocados ocupam somente casas livres dentro do alcance, inclusive terreno difícil", () => {
  let c = combate.iniciar({ jogador: { ...jogador, iniciativa: 50 }, inimigos: [goblin] });
  const invocador = combate.atual(c);
  const proximas = [];
  for (let x = 0; x < combate.largura; x++) for (let y = 0; y < combate.altura; y++) {
    if (combate.distancia(invocador, { x, y }) === 1 && !c.combatentes.some((p) => p.x === x && p.y === y)) proximas.push({ x, y });
  }
  assert.ok(proximas.length >= 2);
  const [unicaLivre, ...outras] = proximas;
  c = { ...c, obstaculos: [{ ...unicaLivre, tipo: "dificil" }, ...outras.map((p) => ({ ...p, tipo: "parede" }))] };
  const ficha = { nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 2, dadosInvocado: {} };
  assert.throws(() => combate.invocar(c, { invocadorId: "jogador", fichas: [ficha, ficha], alcance: 1 }), /espaço.*alcance/i);
  const novo = combate.invocar(c, { invocadorId: "jogador", fichas: [ficha], alcance: 1 });
  const servo = novo.combatentes.find((x) => x.nome === "Servo");
  assert.deepEqual({ x: servo.x, y: servo.y }, unicaLivre);
  assert.throws(() => combate.invocar(c, { invocadorId: "jogador", fichas: [ficha], alcance: 0 }), /espaço.*alcance/i);
});

test("restos no mapa e corpos derrotados são recursos distintos e consumidos uma vez", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  c = combate.adicionarRestos(c, 2, 2);
  assert.throws(() => combate.adicionarRestos(c, 2, 2), /restos/i);
  assert.equal(combate.restosDisponiveis(c).length, 1);
  assert.equal(combate.restosDisponiveis(combate.removerRestos(c, 2, 2)).length, 0);
  c = combate.consumirRestos(c, 2, 2);
  assert.equal(combate.restosDisponiveis(c).length, 0);
  assert.throws(() => combate.consumirRestos(c, 2, 2), /restos/i);
  c = combate.usarAcao(c, "inimigo-1", tiro, dano(20));
  const corpo = c.combatentes.find((x) => x.id === "inimigo-1");
  assert.equal(combate.restosDisponiveis(c)[0].id, corpo.id);
  c = combate.consumirRestos(c, corpo.x, corpo.y);
  assert.equal(combate.restosDisponiveis(c).length, 0);
  assert.equal(c.combatentes.find((x) => x.id === corpo.id).corpoConsumido, true);
  assert.doesNotThrow(() => combate.validar(JSON.parse(JSON.stringify(c))));
});

test("conjuração é cancelada sem travar o turno se os restos forem consumidos antes da conclusão", () => {
  let c = combate.iniciar({ jogador, inimigos: [goblin] });
  const eu = combate.atual(c);
  const ponto = { x: eu.x + 1, y: eu.y };
  c = combate.adicionarRestos(c, ponto.x, ponto.y);
  const acao = { nome: "Reanimar", tipo: "Habilidade", tempoAtivacao: 1, invocacao: { alcance: 1, materialInvocacao: "restos" } };
  c = combate.usarInvocacao(c, acao, { efeitos: [] }, () => { throw new Error("Não deveria invocar."); }, ponto);
  c = combate.consumirRestos(c, ponto.x, ponto.y);
  c = combate.finalizarTurno(c);
  assert.equal(c.combatentes.find((x) => x.id === "jogador").concentracao, undefined);
  assert.match(c.historico.join("\n"), /perde a conjuração.*restos/);
});

test("invocados antigos não desaparecem ao chegar à antiga duração", () => {
  let c = combate.iniciar({ jogador: { ...jogador, iniciativa: 50 }, inimigos: [{ ...goblin, iniciativa: 1 }] });
  c = combate.invocar(c, { invocadorId: "jogador", duracaoTurnos: 2,
    fichas: [{ nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 20, dadosInvocado: {} }] });
  c = combate.finalizarTurno(c);
  assert.equal(combate.atual(c).nome, "Servo");
  c = combate.finalizarTurno(c);
  assert.equal(c.combatentes.find((x) => x.nome === "Servo").vida, 5);
  c = combate.finalizarTurno(c);
  c = combate.finalizarTurno(c);
  assert.equal(combate.atual(c).nome, "Servo");
  c = combate.finalizarTurno(c);
  assert.equal(c.combatentes.find((x) => x.nome === "Servo").vida, 5);
  assert.equal(combate.restosDisponiveis(c).some((resto) => resto.id === "invocado-1"), false);
});

test("invocados antigos permanecem quando o invocador morre", () => {
  let c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 50 }] });
  const ficha = { nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 2, dadosInvocado: {} };
  c = combate.invocar(c, { invocadorId: "jogador", fichas: [ficha], aoMorrerInvocador: "desaparece" });
  c = combate.invocar(c, { invocadorId: "invocado-1", fichas: [{ ...ficha, nome: "Outro" }], aoMorrerInvocador: "desaparece" });
  c = combate.invocar(c, { invocadorId: "jogador", fichas: [{ ...ficha, nome: "Independente" }] });
  c = combate.usarAcao(c, "jogador", tiro, dano(50));
  assert.equal(c.combatentes.find((x) => x.nome === "Servo").vida, 5);
  assert.equal(c.combatentes.find((x) => x.nome === "Outro").vida, 5);
  assert.equal(c.combatentes.find((x) => x.nome === "Independente").vida, 5);
  assert.equal(combate.resultado(c), null);
});

test("turnos perdidos não encerram invocações antigas", () => {
  let c = combate.iniciar({ jogador: { ...jogador, iniciativa: 50 }, inimigos: [{ ...goblin, iniciativa: 1 }] });
  c = combate.invocar(c, { invocadorId: "jogador", duracaoTurnos: 1,
    fichas: [{ nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 20,
      dadosInvocado: {}, condicoes: [{ tipo: "atordoado", rodadas: 1, origem: "Teste" }] }] });
  c = combate.finalizarTurno(c);
  assert.equal(c.combatentes.find((x) => x.nome === "Servo").vida, 5);
  assert.match(c.historico.join("\n"), /perde o turno/);
});

test("invocação com concentração mantém o ponto escolhido até a conclusão", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 50 }, inimigos: [{ ...goblin, iniciativa: 1 }] });
  const ponto = { x: c.combatentes[0].x + 1, y: c.combatentes[0].y };
  const acao = { nome: "Invocar", tipo: "Habilidade", tempoAtivacao: 1, invocacao: { alcance: 2 } };
  let local;
  const executar = (estado, invocador, poder, resolucao, centro) => {
    local = centro;
    return combate.invocar(estado, { invocadorId: invocador.id, centro,
      fichas: [{ nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 2, dadosInvocado: {} }] });
  };
  let estado = combate.usarInvocacao(c, acao, { efeitos: [] }, executar, ponto);
  assert.ok(combate.atual(estado).concentracao);
  assert.equal(estado.combatentes.length, 2);
  estado = combate.finalizarTurno(estado, undefined, undefined, undefined, executar);
  assert.deepEqual(local, ponto);
  assert.equal(estado.combatentes.length, 3);
});

test("IA só invoca quando pode pagar e respeita as ações permitidas", () => {
  const c = combate.iniciar({ jogador, inimigos: [{ ...goblin, tipo: "npc", iniciativa: 50, determinacao: 2, determinacaoMaxima: 2 }] });
  const acao = { nome: "Invocar", tipo: "Habilidade", custoPD: 2, invocacao: { alcance: 1 } };
  const executar = (estado, invocador) => combate.invocar(estado, { invocadorId: invocador.id,
    fichas: [{ nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 2, dadosInvocado: {} }] });
  const opcoes = { acoesDe: () => [acao], resolver: () => ({ efeitos: [] }), podeInvocar: () => true,
    executarInvocacao: executar, rng: () => 0.3 };
  const resultado = combate.turnoAutomatico(c, opcoes);
  assert.equal(resultado.combatentes.find((x) => x.id === "inimigo-1").determinacao, 0);
  assert.equal(resultado.combatentes.find((x) => x.nome === "Servo").lado, "inimigo");
  const semPd = { ...c, combatentes: c.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, determinacao: 1 } : x) };
  assert.equal(combate.turnoAutomatico(semPd, opcoes).combatentes.some((x) => x.nome === "Servo"), false);
  const bloqueado = { ...c, combatentes: c.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, dados: { ia: { acoes: [] } } } : x) };
  assert.equal(combate.turnoAutomatico(bloqueado, opcoes).combatentes.some((x) => x.nome === "Servo"), false);
});

test("morre somente após invocar com sucesso, nos modos manual e automático", () => {
  const c = combate.iniciar({ jogador: { ...jogador, iniciativa: 50 }, inimigos: [{ ...goblin, iniciativa: 1 }] });
  const acao = { nome: "Invocar", tipo: "Habilidade", invocacao: { alcance: 1, morreAoInvocar: true } };
  const executar = (estado, invocador) => combate.invocar(estado, { invocadorId: invocador.id,
    fichas: [{ nome: "Servo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 2, dadosInvocado: {} }] });
  const resultado = combate.usarInvocacao(c, acao, { efeitos: [] }, executar);
  assert.equal(resultado.combatentes.find((x) => x.id === "jogador").vida, 0);
  assert.equal(resultado.combatentes.find((x) => x.id === "jogador").morrendo, undefined);
  assert.equal(resultado.combatentes.find((x) => x.nome === "Servo").vida, 5);
  assert.equal(resultado.combatentes.find((x) => x.id === "jogador").eventoPrimeiroDano, undefined);
  assert.equal(combate.resultado(resultado), null);
  const falha = combate.usarInvocacao(c, acao, { efeitos: [] }, (estado) => estado);
  assert.equal(falha.combatentes.find((x) => x.id === "jogador").vida, jogador.vida);
  const inimigo = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 50 }] });
  const automatico = combate.turnoAutomatico(inimigo, { acoesDe: () => [acao], resolver: () => ({ efeitos: [] }),
    podeInvocar: () => true, executarInvocacao: executar, rng: () => 0 });
  assert.equal(automatico.combatentes.find((x) => x.id === "inimigo-1").vida, 0);
  assert.equal(automatico.combatentes.find((x) => x.nome === "Servo").vida, 5);
});

test("IA entrega o local de invocação escolhido ao executor", () => {
  const c = combate.iniciar({ jogador, inimigos: [{ ...goblin, iniciativa: 50 }] });
  const acao = { nome: "Reanimar", tipo: "Habilidade", invocacao: { alcance: 1, materialInvocacao: "restos" } };
  const ponto = { x: combate.atual(c).x - 1, y: combate.atual(c).y };
  let recebido;
  combate.turnoAutomatico(c, {
    acoesDe: () => [acao], resolver: () => ({ efeitos: [] }), podeInvocar: () => true,
    centroInvocacao: () => ponto, rng: () => 0,
    executarInvocacao: (estado, eu, poder, resolucao, centro) => { recebido = centro; return estado; }
  });
  assert.deepEqual(recebido, ponto);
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
  assert.equal(naoNega.combatentes.filter((x) => x.lado === "inimigo" && x.eventoPrimeiroDano).length, 2);
  assert.equal(naoNega.combatentes.find((x) => x.id === "jogador").determinacao, 5);
  const nega = combate.usarAcao({ ...posicionado, combatentes: posicionado.combatentes.map((x) => x.id === eu.id ? { ...x, x: alvo.x, y: alvo.y } : x) }, "inimigo-1", granada, resolucao, () => ({ total: 12, dificuldade: 10, sucesso: true }));
  assert.equal(nega.combatentes.find((x) => x.id === "inimigo-1").vida, 10);
  assert.equal(nega.combatentes.find((x) => x.id === "inimigo-2").vida, 10);
  assert.match(nega.historico.join("\n"), /nega Granada/);
});

test("ação com área pode ser centrada em um hexágono vazio e atinge todos no raio", () => {
  const base = combate.iniciar({ jogador, aliados: [{ ...goblin, nome: "Aliada" }],
    inimigos: [{ ...goblin, vida: 10, vidaMaxima: 10 }, { ...goblin, vida: 10, vidaMaxima: 10 }] });
  const posicionado = { ...base, combatentes: base.combatentes.map((x) => ({
    ...x, x: ({ jogador: 1, "aliado-1": 4, "inimigo-1": 6, "inimigo-2": 9 })[x.id], y: 4
  })) };
  const acao = { nome: "Granada", tipo: "Item", alcanceTexto: "5", area: 3 };
  const depois = combate.usarAcaoNoChao(posicionado, 5, 4, acao, dano(5));

  assert.equal(depois.combatentes.find((x) => x.id === "aliado-1").vida, 1);
  assert.equal(depois.combatentes.find((x) => x.id === "inimigo-1").vida, 5);
  assert.equal(depois.combatentes.find((x) => x.id === "inimigo-2").vida, 10);
  assert.throws(() => combate.usarAcaoNoChao(posicionado, 5, 4, { ...acao, area: 1 }, dano(5)), /área/);
});

test("conjuração com tempo de ativação bloqueia ações e só aplica o efeito ao concluir", () => {
  const base = combate.iniciar({ jogador: { ...jogador, iniciativa: 20 },
    inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20, iniciativa: 5 }] });
  const acao = { nome: "Raio", tipo: "Habilidade", pericia: "bruxaria", alcanceTexto: "10", tempoAtivacao: 2 };
  let c = combate.usarAcao(base, "inimigo-1", acao, dano(4));
  assert.equal(c.combatentes.find((x) => x.id === "jogador").concentracao.turnosRestantes, 2);
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-1").vida, 20);
  assert.equal(combate.movimentoDe(c.combatentes.find((x) => x.id === "jogador")), 0);

  c = combate.finalizarTurno(c);
  assert.equal(c.combatentes.find((x) => x.id === "jogador").concentracao.turnosRestantes, 1);
  c = combate.finalizarTurno(c);
  assert.equal(combate.atual(c).id, "jogador");
  assert.equal(c.agiu, true);
  c = combate.finalizarTurno(c);
  assert.equal(c.combatentes.find((x) => x.id === "jogador").concentracao, undefined);
  assert.equal(c.combatentes.find((x) => x.id === "inimigo-1").vida, 16);
});

test("dano recebido exige teste de Mente/Emoção + Disciplina para manter concentração", () => {
  const base = combate.iniciar({ jogador: { ...jogador, iniciativa: 20 },
    inimigos: [{ ...goblin, vida: 20, vidaMaxima: 20, iniciativa: 5 }] });
  const conjuracao = { nome: "Raio", tipo: "Habilidade", pericia: "bruxaria", alcanceTexto: "10", tempoAtivacao: 2 };
  let c = combate.usarAcao(base, "inimigo-1", conjuracao, dano(4));
  const atacante = { nome: "Golpe", tipo: "Arma", alcanceTexto: "10" };
  c = { ...c, turno: c.ordem.indexOf("inimigo-1"), agiu: false };
  const teste = (sucesso) => (alvo, dificuldade) => ({ total: sucesso ? dificuldade : dificuldade - 1, dificuldade, sucesso });
  c = combate.usarAcao(c, "jogador", atacante, dano(3), undefined, teste(false));
  assert.equal(c.combatentes.find((x) => x.id === "jogador").concentracao, undefined);
  assert.match(c.historico.at(-1), /falha no teste de concentração/);

  let mantida = combate.usarAcao(base, "inimigo-1", conjuracao, dano(4));
  mantida = { ...mantida, turno: mantida.ordem.indexOf("inimigo-1"), agiu: false };
  mantida = combate.usarAcao(mantida, "jogador", atacante, dano(3), undefined, teste(true));
  assert.equal(mantida.combatentes.find((x) => x.id === "jogador").concentracao.turnosRestantes, 2);
  assert.match(mantida.historico.at(-1), /mantém a concentração/);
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
