const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const solo = require("./solo.js");
const mundoSolo = require("./mundo-solo.js");
const geradores = require("./geradores-solo.js");
const downtimeSistema = require("./downtime-sistema.js");
const calendario = require("./calendario-downtime.js");
const calabouco = require("./calabouco-solo.js");

const raiz = path.join(__dirname, "..", "rpg");
const tabelas = Object.fromEntries(fs.readdirSync(path.join(raiz, "solo", "tabelas")).map((a) => [a.replace(".json", ""), JSON.parse(fs.readFileSync(path.join(raiz, "solo", "tabelas", a), "utf8"))]));
const contexto = { geradores, tabelas };
const personagem = { fonte: "x", nome: "Ana", nivel: 3, vida: 10, vidaMaxima: 50, determinacao: 5, determinacaoMaxima: 30, assimilacoes: { cartas: [] } };
const novo = (extra = {}) => ({ ...solo.novoEstado(), caos: 5, personagem, ...extra });

test("morte do personagem: fica no diário, sobe o caos e não apaga a ficha", () => {
  const e = solo.registrarMorte(novo({ local: "Ruína do Norte" }), "caiu num poço de esporos");
  assert.equal(e.personagem.vida, 0);
  assert.equal(e.caos, 6);
  assert.deepEqual(e.mortes, [{ nome: "Ana", nivel: 3, cena: 1, local: "Ruína do Norte", causa: "caiu num poço de esporos" }]);
  assert.match(e.entradas.at(-1).texto, /Ana .* morreu em Ruína do Norte/);
  assert.equal(solo.registrarMorte({ ...e, caos: 9 }, "").caos, 9, "o caos não passa de 9");
  assert.throws(() => solo.registrarMorte(solo.novoEstado()), /personagem/i);
  assert.throws(() => solo.validar({ ...e, mortes: [{ nome: 1 }] }));
});

test("a morte do jogador entra no mundo: NPCs conhecidos honram a memória e facções esquecem metade", () => {
  let mundo = mundoSolo.novoMundo({ semente: 5, ...contexto, npcs: 6, faccoes: 2 });
  const conhecido = mundo.npcs[0];
  mundo = mundoSolo.marcarEncontrado(mundo, conhecido.id);
  mundo = mundoSolo.agirFaccao(mundo, mundo.faccoes[0].id, "ajudar");
  const r = mundoSolo.registrarMorteDoJogador(mundo, { nome: "Ana", causa: "em combate", local: "Vila" });
  assert.equal(r.mundo.historico.at(-1).tipo === "npc" || r.mundo.historico.some((e) => e.tipo === "jogador"), true);
  assert.equal(r.mundo.npcs[0].objetivo, "honrar a memória de Ana");
  assert.equal(r.mundo.npcs[1].objetivo, mundo.npcs[1].objetivo, "quem não a conheceu não muda");
  assert.equal(r.mundo.reputacao[mundo.faccoes[0].id], 5);
  assert.doesNotThrow(() => mundoSolo.validar(r.mundo));
  assert.throws(() => mundoSolo.registrarMorteDoJogador(mundo, {}), /nome/);
});

test("quando um NPC morre, aliados e parentes passam a honrá-lo, rivais ocupam o espaço e as relações para ele somem", () => {
  const mundo = mundoSolo.novoMundo({ semente: 9, ...contexto, npcs: 6 });
  const [morto, aliado, rival] = mundo.npcs;
  aliado.relacoes = [{ com: morto.id, tipo: "aliado" }];
  rival.relacoes = [{ com: morto.id, tipo: "rival" }];
  let achou = null;
  for (let dias = 30; dias <= 36000 && !achou; dias += 30) {
    const futuro = mundoSolo.avancar(mundo, dias, { caos: 9, ...contexto }).mundo;
    const m = futuro.npcs.find((n) => n.id === morto.id);
    if (!m.vivo) achou = futuro;
  }
  assert.ok(achou, "o NPC morre com o tempo");
  assert.ok(achou.npcs.every((n) => !n.relacoes.some((r) => r.com === morto.id)), "ninguém mantém relação com o morto");
  const a = achou.npcs.find((n) => n.id === aliado.id);
  const r = achou.npcs.find((n) => n.id === rival.id);
  if (a.vivo) assert.ok(/^honrar a memória de /.test(a.objetivo) || a.objetivo !== aliado.objetivo);
  if (r.vivo) assert.ok(/^ocupar o espaço de /.test(r.objetivo) || r.objetivo !== rival.objetivo);
});

test("o sonho fica mais fundo com o que as NHPs e o jogador fazem e repete no mesmo dia", () => {
  let mundo = mundoSolo.novoMundo({ semente: 12, ...contexto, nhps: 2 });
  const raso = mundoSolo.sonhar(mundo, { tabelas });
  assert.equal(raso.profundidade, 0);
  mundo = mundoSolo.avancar(mundo, 150, { caos: 5, ...contexto }).mundo;
  const nhp = mundo.nhps[0];
  mundo = mundoSolo.intervir({ ...mundo, nhps: mundo.nhps.map((n) => (n.id === nhp.id ? { ...n, descoberta: true } : n)) }, nhp.id, "apoiar");
  mundo = mundoSolo.agirFaccao(mundo, mundo.faccoes[0].id, "ajudar");
  const fundo = mundoSolo.sonhar(mundo, { tabelas });
  assert.ok(fundo.profundidade >= 2);
  assert.deepEqual(fundo, mundoSolo.sonhar(mundo, { tabelas }));
  assert.ok(fundo.visoes.some((v) => /fio que você mexeu/.test(v.texto)));
  assert.ok(fundo.visoes.some((v) => /cochicha seu nome/.test(v.texto)));
  const camadas = tabelas["mundo-sonhos"].colunas.camada;
  const inicio = Math.floor((camadas.length - 4) * fundo.profundidade / 3);
  assert.ok(camadas.indexOf(fundo.camada) >= inicio && camadas.indexOf(fundo.camada) < inicio + 4, "a camada vem da janela da profundidade");
  const morte = mundoSolo.registrarMorteDoJogador(mundo, { nome: "Ana" }).mundo;
  assert.ok(mundoSolo.sonhar(morte, { tabelas }).visoes.some((v) => /lápide/.test(v.texto)));
});

test("descanso entre sessões: cada dia é um descanso completo e o limite é de 30 dias", () => {
  const r = solo.descansoEntreSessoes(novo(), 3);
  assert.equal(r.horas, 72);
  assert.equal(r.estado.personagem.vida, 50);
  assert.equal(r.estado.horas, 72);
  assert.equal(r.estado.entradas.filter((e) => e.tipo === "descanso").length, 3);
  assert.throws(() => solo.descansoEntreSessoes(novo(), 0));
  assert.throws(() => solo.descansoEntreSessoes(novo(), 31));
});

test("nível no fim da sessão: 5 cenas ou 2 marcos; marcos de sessões anteriores não contam", () => {
  const dados = { atributos: { fisico: 3, mente: 3, emocao: 3 }, pericias: {} };
  let e = solo.registrarMarco(solo.registrarMarco(novo(), "Calabouço concluído."), "Chefe derrotado.");
  const r = solo.encerrarSessao(e, dados);
  assert.equal(r.marcos, 2);
  assert.equal(r.subiu, true);
  assert.equal(r.estado.personagem.nivel, 4);
  const seguinte = solo.encerrarSessao(solo.registrarMarco(r.estado, "Só um."), dados);
  assert.equal(seguinte.marcos, 1);
  assert.equal(seguinte.subiu, false);
  e = novo();
  for (let i = 0; i < solo.cenasParaNivel; i++) e = solo.encerrarCena(e, true);
  assert.equal(solo.encerrarSessao(e, dados).subiu, true);
});

test("concluir um calabouço registra o marco uma única vez", () => {
  const e = calabouco.abrir(novo(), geradores.gerar("calabouco", tabelas, { semente: 4, nivel: 3, paranormais: false }), { nome: "Teste", semente: 4 });
  let atual = e;
  for (let i = 0; i < 40 && !atual.calabouco.concluido; i++) {
    const c = atual.calabouco;
    const sala = c.salas.find((s) => s.n === c.atual);
    if (!sala.resolvida) atual = calabouco.resolver(atual);
    const destino = c.salas.find((s) => !s.resolvida && s.n !== c.atual && calabouco.podeMover?.(atual, s.n));
    if (!destino) break;
    try { atual = calabouco.mover(atual, destino.n); } catch { break; }
  }
  const marcos = atual.entradas.filter((x) => x.tipo === "marco");
  assert.ok(marcos.length <= 1);
  if (atual.calabouco.concluido) assert.equal(marcos.length, 1);
});

test("calendário de downtime ordena prazos, conclusões e manutenção e separa as tarefas pausadas", () => {
  const config = JSON.parse(fs.readFileSync(path.join(raiz, "downtime", "categorias.json"), "utf8"));
  const catalogo = JSON.parse(fs.readFileSync(path.join(raiz, "downtime", "acoes.json"), "utf8")).acoes.filter((a) => !Object.keys(a.custo || {}).length && !a.exige);
  let e = { ...downtimeSistema.novoEstado("f", config), estoque: { racao: 5 } };
  e = downtimeSistema.recrutarNpc(e, { nome: "Briar", especialidades: ["sobrevivencia"], manutencao: { racao: 1 } });
  e = downtimeSistema.criarMissao(e, { titulo: "Entregar a encomenda", objetivo: "Levar ao posto", complexidade: "simples", prazoDias: 3 }, config);
  e = downtimeSistema.iniciarTarefa(e, catalogo[0], {}, config);
  e = downtimeSistema.iniciarTarefa(e, catalogo[1], {}, config);
  e = downtimeSistema.pausarTarefa(e, e.tarefas[1].id);
  const cal = calendario.montar(e);
  assert.equal(cal.agora.dia, 0);
  const tipos = cal.itens.map((i) => i.tipo);
  assert.ok(tipos.includes("prazo") && tipos.includes("tarefa") && tipos.includes("manutencao"));
  assert.deepEqual(cal.itens.map((i) => i.min), [...cal.itens.map((i) => i.min)].sort((a, b) => a - b));
  assert.equal(cal.itens.find((i) => i.tipo === "prazo").dia, 3);
  assert.equal(cal.semData.length, 1);
  assert.ok(calendario.porDia(cal).every((g) => g.itens.every((i) => i.dia === g.dia)));
  const perto = calendario.montar({ ...e, relogioMin: 2 * 1440 + 600 });
  assert.equal(perto.itens.find((i) => i.tipo === "prazo").urgente, true);
});
