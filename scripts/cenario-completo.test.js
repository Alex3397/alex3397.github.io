const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const solo = require("./solo.js");
const combate = require("./combate-solo.js");
const sim = require("./simulacao-combate.js");
const geradores = require("./geradores-solo.js");
const gerCriaturas = require("./gerador-criaturas.js");
const inventario = require("./inventario-ficha.js");
const assimilacoes = require("./assimilacoes-ficha.js");

const raiz = path.join(__dirname, "..", "rpg");
const ler = (...partes) => JSON.parse(fs.readFileSync(path.join(raiz, ...partes), "utf8"));
const tabelas = Object.fromEntries(fs.readdirSync(path.join(raiz, "solo", "tabelas")).map((a) => [a.replace(".json", ""), ler("solo", "tabelas", a)]));
const catalogo = ler("solo", "loot-catalogo.json");
const dadosFicha = ler("personagens", fs.readdirSync(path.join(raiz, "personagens")).find((a) => /^ficha-.*\.json$/.test(a)));
const uuid = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";

test("cenário completo: ficha → combate com crítico → loot no chão → mochila → PD a 5% → assimilação → descanso, tudo coerente", () => {
  // Ficha jogável e diário
  let estado = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("local:cenario", dadosFicha));
  const antes = { ...estado.personagem };
  assert.ok(antes.vidaMaxima > 0 && antes.determinacaoMaxima > 20);

  // Ação e combate com uma criatura comum (antes do MONISTA-1 não há paranormais)
  const criatura = gerCriaturas.gerarCriatura({ semente: 21, nivel: 1, paranormal: false });
  assert.equal(criatura.paranormal, false);
  const jogador = { nome: antes.nome, vida: antes.vida, vidaMaxima: antes.vidaMaxima, defesa: 0, nivel: antes.nivel, iniciativa: 10 };
  let c = combate.iniciar({ jogador, inimigos: [{ nome: criatura.nome, vida: 3, vidaMaxima: 3, defesa: 0, nivel: 1, iniciativa: 1 }] });
  const alvo = c.combatentes.find((x) => x.lado !== "jogador");
  c = combate.mover(c, alvo.x - 1, alvo.y);
  const fonte = { tipo: "Personagem", nome: antes.nome, dados: dadosFicha };
  const acao = sim.listarAcoes(fonte).find((a) => a.tipo === "Arma" && a.ataque);
  const resolucao = sim.resolver(fonte, acao, () => 0.999);
  assert.equal(resolucao.critico, true, "dados máximos iguais são crítico");
  assert.ok(resolucao.efeitos.some((e) => e.tipo === "dano" && e.valor > 0));
  c = combate.usarAcao(c, alvo.id, acao, resolucao);
  assert.equal(combate.resultado(c), "vitoria");
  estado = solo.registrar(estado, "combate", combate.resumo(c));

  // Loot do catálogo → chão → mochila (e a mesma entrada não pode ser recebida duas vezes)
  const loot = geradores.gerar("loot", tabelas, { semente: 5, nivel: 3, catalogo });
  assert.ok(loot.titulo);
  const achado = catalogo.find((i) => i.recurso);
  const entrada = { id: uuid, tipo: achado.recurso.tipo, item: achado.recurso.item };
  const inv = { mochila: { nome: "Mochila", descricao: "", peso: 1, colunas: 6, linhas: 6, equipado: true, itens: [] }, rig: null };
  const comLoot = inventario.receberDoChao(inv, entrada);
  assert.equal(comLoot.mochila.itens.length, 1);
  assert.throws(() => inventario.receberDoChao(comLoot, entrada), /já foi recebido/);
  estado = solo.registrar(estado, "loot", `Pegou ${achado.nome} do chão.`);

  // Dano e PD caindo até 5% disparam o limiar de Assimilação; a carta fica na ficha
  const maximo = estado.personagem.determinacaoMaxima;
  const pd = Math.floor(maximo / 20);
  const antesPd = estado.personagem.determinacao;
  estado = solo.perderDeterminacao(estado, antesPd - pd);
  assert.equal(estado.personagem.determinacao, pd);
  assert.ok(assimilacoes.limiarAtingido(antesPd, pd, maximo), "5% ou menos de PD é o gatilho do teste de Assimilação");
  estado = solo.definirAssimilacoes(estado, assimilacoes.adicionar(assimilacoes.vazio(), "vigorosa"));
  estado = solo.receberDano(estado, 2).estado;

  // Descanso completo: PV e PD voltam ao máximo, a carta e o diário continuam
  const descanso = solo.descansar(estado, "completo", () => 0.9);
  estado = descanso.estado;
  assert.equal(estado.personagem.vida, estado.personagem.vidaMaxima);
  assert.equal(estado.personagem.determinacao, estado.personagem.determinacaoMaxima);
  assert.deepEqual(estado.personagem.assimilacoes.cartas.map((x) => x.id), ["vigorosa"]);
  assert.deepEqual(estado.entradas.map((e) => e.tipo), ["combate", "loot", "descanso"]);

  // A ficha gravada fica coerente com o diário e o inventário não muda
  const ficha = solo.aplicarNaFicha(dadosFicha, estado);
  assert.equal(Number(ficha.recursos["vida-atual"]), estado.personagem.vida);
  assert.equal(Number(ficha.recursos["determinacao-atual"]), estado.personagem.determinacao);
  assert.deepEqual(ficha.assimilacoes.cartas.map((x) => x.id), ["vigorosa"]);
  assert.deepEqual(ficha.mochila, dadosFicha.mochila);
  assert.deepEqual(ficha.atributos, dadosFicha.atributos);
});
