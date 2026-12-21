const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const solo = require("./solo.js");
const mundoSolo = require("./mundo-solo.js");
const geradores = require("./geradores-solo.js");

const raiz = path.join(__dirname, "..", "rpg");
const tabelas = Object.fromEntries(fs.readdirSync(path.join(raiz, "solo", "tabelas")).map((a) => [a.replace(".json", ""), JSON.parse(fs.readFileSync(path.join(raiz, "solo", "tabelas", a), "utf8"))]));
const semente = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
const personagem = { fonte: "x", nome: "Ana", nivel: 3, vida: 40, vidaMaxima: 40, determinacao: 20, determinacaoMaxima: 20, assimilacoes: { cartas: [] } };

// Playtest automático: uma aventura de 5 cenas (oráculo, tabela de eventos, caos e fim de cena), sessão, descanso e mundo, repetida com várias sementes.
function jogarAventura(n) {
  const rng = semente(n);
  let estado = solo.definirPersonagem(solo.novoEstado(), personagem);
  estado = { ...estado, titulo: "Aventura de teste", objetivo: "Chegar ao posto antes do anoitecer" };
  const respostas = [];
  for (let cena = 1; cena <= 5; cena++) {
    const pergunta = Object.keys(solo.chances)[Math.floor(rng() * 5)];
    const r = solo.oraculo(pergunta, rng);
    respostas.push(r);
    estado = solo.registrar(estado, "oraculo", `${r.chance}: ${r.texto}`);
    const proxima = solo.proximaCena(estado, rng() < 0.6, tabelas.eventos, rng);
    estado = proxima.estado;
    if (proxima.teste.tipo === "interrompida") estado = solo.receberDano(estado, 5).estado;
  }
  const sessao = solo.encerrarSessao(estado, { atributos: { fisico: 3, mente: 3, emocao: 3 }, pericias: {} });
  const descanso = solo.descansoEntreSessoes(sessao.estado, 1, rng);
  return { estado: descanso.estado, respostas, sessao };
}

test("playtest: 200 aventuras de 5 cenas fecham com diário válido, caos no limite e descanso completo", () => {
  const sim = { total: 0, sim: 0 };
  for (let n = 1; n <= 200; n++) {
    const { estado, respostas, sessao } = jogarAventura(n);
    assert.doesNotThrow(() => solo.validar(estado));
    assert.ok(estado.caos >= 1 && estado.caos <= 9);
    assert.equal(estado.personagem.vida, estado.personagem.vidaMaxima, "o descanso completo cura tudo");
    assert.equal(sessao.cenas, 5);
    assert.ok(estado.entradas.some((e) => e.tipo === "sessao"));
    for (const r of respostas) { sim.total += 1; if (r.sim) sim.sim += 1; }
  }
  const taxa = sim.sim / sim.total;
  assert.ok(taxa > 0.4 && taxa < 0.6, `taxa de "sim" no oráculo fora do esperado: ${taxa}`);
});

test("playtest: o mundo atravessa 5 anos de aventuras sem quebrar e as consequências do jogador ficam no histórico", () => {
  const contexto = { geradores, tabelas };
  let mundo = mundoSolo.novoMundo({ semente: 33, ...contexto, npcs: 10 });
  for (let ano = 0; ano < 5; ano++) {
    mundo = mundoSolo.avancar(mundo, mundoSolo.diasPorAno, { caos: 5, ...contexto }).mundo;
    assert.doesNotThrow(() => mundoSolo.validar(mundo));
    mundo = mundoSolo.registrarMorteDoJogador(mundo, { nome: `Herói ${ano + 1}` }).mundo;
  }
  assert.match(mundo.historico.filter((e) => e.tipo === "jogador").at(-1).texto, /Herói 5/);
  assert.ok(mundo.historico.length <= 200, "o histórico tem limite");
  assert.ok(mundo.localidades.filter((l) => l.estado !== "em ruínas").length >= 5);
});
