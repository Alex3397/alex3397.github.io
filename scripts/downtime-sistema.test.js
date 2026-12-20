const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const d = require("./downtime-sistema.js");

const ler = (n) => JSON.parse(fs.readFileSync(`${__dirname}/../rpg/downtime/${n}.json`, "utf8"));
const config = ler("categorias");
const eventos = ler("eventos");
const catalogo = ler("acoes").acoes;
const acao = (id) => catalogo.find((a) => a.id === id);
const ctx = (extra = {}) => ({ config, eventos, rng: () => 0.01, ...extra });
const fixo = (v) => () => v;

test("o catálogo e as interações do repositório são válidos e as ações livres podem ser salvas", () => {
  catalogo.forEach((a) => assert.doesNotThrow(() => d.validarAcao(a, config), a.id));
  assert.equal(new Set(catalogo.map((a) => a.id)).size, catalogo.length);
  for (const i of config.interacoes) assert.ok(d.minutos(i.tempo, config.unidades) > 0);
  const livre = d.acaoLivre({ nome: "Pintar o abrigo", complexidade: "simples", custo: { materiais: 1 } }, config);
  const salvo = d.salvarNoCatalogo(catalogo, livre, config);
  assert.equal(salvo.acao.id, "pintar-o-abrigo");
  assert.throws(() => d.acaoLivre({ nome: "", complexidade: "simples" }, config));
  assert.throws(() => d.acaoLivre({ nome: "x", complexidade: "simples", teste: { atributo: "fisico", pericia: "dado" } }, config));
});

test("o tempo escala com a complexidade e auxiliares o reduzem", () => {
  assert.equal(d.minutos({ valor: 2, unidade: "dias" }, config.unidades), 2880);
  assert.equal(d.formatarTempo(90), "1 h 30 min");
  assert.equal(d.formatarTempo(3 * 10080), "3 sem");
  let e = d.novoEstado("f", config);
  e = d.recrutarNpc(e, { nome: "Briar", especialidades: ["Ofício"] });
  const reparo = acao("reparar-equipamento");
  const sozinho = d.duracao(e, reparo, "jogador", [], config);
  const ajudado = d.duracao(e, reparo, "jogador", ["npc-1"], config);
  assert.equal(sozinho, 2880);
  assert.ok(ajudado < sozinho);
});

test("iniciar uma tarefa exige estoque e desconta o custo", () => {
  const vazio = { ...d.novoEstado("f", config), estoque: {} };
  assert.throws(() => d.iniciarTarefa(vazio, acao("reparar-equipamento"), {}, config), /insuficiente/);
  const e = d.iniciarTarefa({ ...vazio, estoque: { pecas: 5 } }, acao("reparar-equipamento"), {}, config);
  assert.equal(e.estoque.pecas, 3);
});

test("projeto longo avança por etapas, pausa e conclui com recompensa", () => {
  let e = { ...d.novoEstado("f", config), estoque: { racao: 10, pecas: 10, materiais: 10, combustivel: 5 } };
  e = d.recrutarNpc(e, { nome: "Briar" });
  e = d.iniciarTarefa(e, acao("projeto-veiculo"), { executor: "jogador" }, config);
  assert.equal(e.estoque.pecas, 4);
  const total = e.tarefas[0].minutosTotais;
  let r = d.avancar(e, Math.floor(total / 2), ctx());
  assert.ok(r.estado.tarefas[0].etapa > 1);
  r.estado = d.pausarTarefa(r.estado, "tarefa-1");
  const gasto = r.estado.tarefas[0].minutosGastos;
  r = d.avancar(r.estado, 60, ctx());
  assert.equal(r.estado.tarefas[0].minutosGastos, gasto);
  let e2 = d.retomarTarefa(r.estado, "tarefa-1");
  r = d.avancar(e2, total, ctx({ testar: () => ({ sucesso: true, texto: "ok" }), complicacoes: false }));
  assert.equal(r.estado.tarefas[0].status, "concluida");
  assert.doesNotThrow(() => d.validarEstado(r.estado));
});

test("NPCs trabalham em paralelo, ficam ocupados e a manutenção consome ração", () => {
  let e = { ...d.novoEstado("f", config), estoque: { racao: 3, materiais: 0 } };
  e = d.recrutarNpc(e, { nome: "Briar", especialidades: ["sobrevivencia"], manutencao: { racao: 1 } });
  e = d.iniciarTarefa(e, acao("forragear"), { executor: "npc-1" }, config);
  assert.equal(e.npcs[0].status, "ocupado");
  assert.throws(() => d.iniciarTarefa(e, acao("forragear"), { executor: "npc-1" }, config), /disponível/);
  const r = d.avancar(e, e.tarefas[0].minutosTotais, ctx({ rng: fixo(0.0), complicacoes: false }));
  assert.equal(r.estado.tarefas[0].status, "concluida");
  assert.equal(r.estado.npcs[0].status, "disponivel");
  assert.ok(r.estado.estoque.racao > 3 - 3);
  const faminto = d.avancar({ ...r.estado, estoque: { racao: 0 }, ultimaManutencaoDia: r.estado.relogioMin / 1440 | 0 }, 1440, ctx());
  assert.equal(faminto.estado.npcs[0].lealdade, r.estado.npcs[0].lealdade - 1);
});

test("recrutamento cria NPC, e ações exigem especialidade", () => {
  let e = { ...d.novoEstado("f", config), estoque: { racao: 5 } };
  e = d.iniciarTarefa(e, acao("recrutar-ajudante"), {}, config);
  const r = d.avancar(e, e.tarefas[0].minutosTotais, ctx({ testar: () => ({ sucesso: true }), complicacoes: false }));
  assert.equal(r.estado.npcs.length, 1);
  assert.equal(r.estado.npcs[0].funcao, "Ajudante");
  const exige = { ...acao("meditar"), id: "x", exige: { especialidade: "medicina", minLealdade: 2 } };
  assert.throws(() => d.iniciarTarefa(r.estado, exige, {}, config), /Exige/);
  const com = d.recrutarNpc(r.estado, { nome: "Dra. Mira", especialidades: ["medicina"], lealdade: 4 });
  assert.doesNotThrow(() => d.iniciarTarefa(com, exige, {}, config));
});

test("interações mudam a lealdade, gastam tempo e podem gerar missões", () => {
  let e = d.recrutarNpc(d.novoEstado("f", config), { nome: "Briar", lealdade: 3 });
  const ok = d.interagir(e, "npc-1", "ajudar", ctx({ testar: () => ({ sucesso: true, texto: "ok" }) }));
  assert.equal(ok.estado.npcs[0].lealdade, 5);
  assert.equal(ok.estado.relogioMin, 180);
  assert.equal(ok.estado.missoes.length, 1);
  assert.equal(ok.estado.missoes[0].origem.id, "npc-1");
  const ruim = d.interagir(e, "npc-1", "conflito", ctx({ testar: () => ({ sucesso: false }) }));
  assert.equal(ruim.estado.npcs[0].lealdade, 1);
  assert.throws(() => d.interagir(e, "npc-9", "conversar", ctx()));
});

test("missões: aceitar, delegar, pausar, concluir, recusar e expirar", () => {
  let e = { ...d.novoEstado("f", config), estoque: { racao: 10, combustivel: 3 } };
  e = d.recrutarNpc(e, { nome: "Briar", lealdade: 3 });
  const modelo = eventos.missoes[0];
  const gerar = () => d.criarMissao(e, { titulo: "Favor", complexidade: "simples", custo: { racao: 1 }, recompensas: { lealdade: 2, recursos: { racao: 1 } }, consequencia: { lealdade: -1, texto: "x" }, prazoDias: 2, origem: { tipo: "npc", id: "npc-1" } }, config);
  assert.ok(modelo.titulo);
  let a = d.delegarMissao(gerar(), "missao-1", "npc-1", config);
  assert.equal(a.missoes[0].status, "delegada");
  assert.equal(a.npcs[0].status, "ocupado");
  a = d.pausarMissao(a, "missao-1");
  assert.equal(a.npcs[0].status, "disponivel");
  a = d.retomarMissao(a, "missao-1");
  const fim = d.avancar(a, a.tarefas[0].minutosTotais, ctx({ rng: fixo(0), complicacoes: false }));
  assert.equal(fim.estado.missoes[0].status, "concluida");
  assert.equal(fim.estado.npcs[0].lealdade, 5);
  const recusada = d.recusarMissao(gerar(), "missao-1");
  assert.equal(recusada.missoes[0].status, "recusada");
  assert.equal(recusada.npcs[0].lealdade, 2);
  const expirada = d.avancar(gerar(), 3 * 1440, ctx());
  assert.equal(expirada.estado.missoes[0].status, "expirada");
  const manual = d.concluirMissao(gerar(), "missao-1");
  assert.equal(manual.estado.missoes[0].status, "concluida");
});

test("complicações são opcionais e deterministas", () => {
  const a = d.rolarComplicacao(eventos, "oficina", fixo(0.99));
  assert.equal(a.gravidade, "grave");
  assert.deepStrictEqual(a, d.rolarComplicacao(eventos, "oficina", fixo(0.99)));
  let e = { ...d.novoEstado("f", config), estoque: { pecas: 5 } };
  e = d.iniciarTarefa(e, acao("reparar-equipamento"), {}, config);
  const total = e.tarefas[0].minutosTotais;
  const com = d.avancar(e, total, ctx({ rng: fixo(0.0), testar: () => ({ sucesso: true }) }));
  assert.equal(com.complicacoes.length, 1);
  const sem = d.avancar(e, total, ctx({ rng: fixo(0.0), testar: () => ({ sucesso: true }), complicacoes: false }));
  assert.equal(sem.complicacoes.length, 0);
});

test("ação livre não salva pode ser iniciada", () => {
  const acao = d.acaoLivre({ nome: "Pintar o abrigo", complexidade: "simples" }, config);
  const e = d.iniciarTarefa(d.novoEstado(config), acao, {}, config);
  assert.equal(e.tarefas.length, 1);
});

test("ritual bloqueado antes do MONISTA-1 e efeitos do mundo", () => {
  const acoes = ler("acoes").acoes;
  const ritual = acoes.find((a) => a.id === "estudar-ritual");
  const e = d.novoEstado("x", config);
  assert.throws(() => d.iniciarTarefa(e, ritual, { rituaisLiberados: false }, config), /MONISTA-1/);
  assert.ok(d.iniciarTarefa(d.ajustarEstoque(e, "materiais", 1), ritual, { rituaisLiberados: true }, config).tarefas.length);
  const rumor = acoes.find((a) => a.id === "colher-rumores");
  let n = d.iniciarTarefa(e, rumor, {}, config);
  const r = d.avancar(n, 60 * 24, { config, eventos, rng: () => 0.9, complicacoes: false, testar: () => ({ sucesso: true, texto: "ok" }), mundo: { rumor: () => "Rumor colhido: algo se move." } });
  assert.ok(r.ocorrencias.some((o) => /Rumor colhido/.test(o.texto)));
});

test("NPC recrutado do mundo some quando morre no mundo", () => {
  let e = d.recrutarNpc(d.novoEstado("x", config), { nome: "Ana", funcao: "Médica", mundoId: "n1" });
  e = d.sincronizarMundo(e, { npcs: [{ id: "n1", vivo: true }] });
  assert.equal(e.npcs[0].status, "disponivel");
  e = d.sincronizarMundo(e, { npcs: [{ id: "n1", vivo: false }] });
  assert.equal(e.npcs[0].status, "ausente");
});
