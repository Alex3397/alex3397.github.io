const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const solo = require("./solo.js");
const simulacao = require("./simulacao-combate.js");

const fixo = (...valores) => { let i = 0; return () => valores[i++ % valores.length]; };

test("oráculo responde sim até o limite da chance e aplica a nuance do d6", () => {
  // d20 = 10 (0.45 -> 10), d6 = 1 (0.0)
  const r = solo.oraculo("cinquenta", fixo(0.45, 0));
  assert.deepEqual([r.d20, r.d6, r.sim, r.texto], [10, 1, true, "Sim, e…"]);
  const n = solo.oraculo("cinquenta", fixo(0.5, 0.99));
  assert.deepEqual([n.d20, n.d6, n.sim, n.texto], [11, 6, false, "Não, mas…"]);
  assert.equal(solo.oraculo("provavel", fixo(0, 0.5)).texto, "Sim");
  assert.throws(() => solo.oraculo("invalida"));
});

test("caos só afeta a cena quando o d10 é menor ou igual ao fator", () => {
  assert.equal(solo.testarCaos(5, fixo(0.5)).tipo, "normal");   // d10 = 6
  assert.equal(solo.testarCaos(5, fixo(0.4)).tipo, "alterada"); // d10 = 5
  assert.equal(solo.testarCaos(5, fixo(0.3)).tipo, "interrompida"); // d10 = 4
});

test("rolarTabela sorteia por entrada e por coluna", () => {
  const simples = solo.rolarTabela({ id: "t", nome: "T", entradas: ["a", "b"] }, fixo(0.99));
  assert.equal(simples.resultados[0].indice, 2);
  assert.equal(simples.texto, "b");
  const colunas = solo.rolarTabela({ id: "c", nome: "C", colunas: { x: ["1", "2"], y: ["3"] } }, fixo(0));
  assert.equal(colunas.texto, "x: 1 · y: 3");
  assert.throws(() => solo.rolarTabela({ id: "v", entradas: [] }));
});

test("todas as tabelas do repositório têm o número de entradas igual ao dado", () => {
  const pasta = path.join(__dirname, "..", "rpg", "solo", "tabelas");
  const arquivos = fs.readdirSync(pasta).filter((a) => a.endsWith(".json"));
  assert.ok(arquivos.length > 0);
  for (const arquivo of arquivos) {
    const tabela = JSON.parse(fs.readFileSync(path.join(pasta, arquivo), "utf8"));
    const lados = Number(tabela.dado.slice(1));
    const listas = tabela.entradas ? [tabela.entradas] : Object.values(tabela.colunas);
    for (const lista of listas) assert.equal(lista.length, lados, arquivo);
    assert.doesNotThrow(() => solo.rolarTabela(tabela));
  }
});

test("encerrar a cena ajusta o caos entre 1 e 9 e avança a cena", () => {
  let e = solo.novoEstado();
  e = solo.encerrarCena(e, false);
  assert.deepEqual([e.caos, e.cena], [6, 2]);
  e = { ...e, caos: 9 };
  assert.equal(solo.encerrarCena(e, false).caos, 9);
  assert.equal(solo.encerrarCena({ ...e, caos: 1 }, true).caos, 1);
});

test("diário registra, valida e exporta em Markdown", () => {
  let e = { ...solo.novoEstado(), titulo: "Teste", objetivo: "Achar a raiz" };
  e = solo.registrar(e, "oraculo", "  Sim, e…  ");
  e = solo.registrar(e, "nota", "   ");
  e = solo.adicionarItem(e, "npcs", "Maia");
  e = solo.adicionarItem(e, "npcs", "Maia");
  assert.equal(e.entradas.length, 1);
  assert.deepEqual(e.npcs, ["Maia"]);
  const md = solo.paraMarkdown(e);
  assert.match(md, /# Teste/);
  assert.match(md, /- \*\*Oráculo:\*\* Sim, e…/);
  assert.match(md, /## NPCs\n- Maia/);
  assert.throws(() => solo.validar({ ...e, caos: 12 }));
  assert.throws(() => solo.adicionarItem(e, "outra", "x"));
});

test("personagem da ficha entra no estado, limita recursos e aparece no Markdown", () => {
  const pasta = path.join(__dirname, "..", "rpg", "personagens");
  const arquivo = fs.readdirSync(pasta).find((a) => a.startsWith("ficha-brock"));
  const dados = JSON.parse(fs.readFileSync(path.join(pasta, arquivo), "utf8"));
  const personagem = solo.resumoPersonagem("local:1", dados);
  assert.equal(personagem.vidaMaxima, Number(dados.recursos["vida-maxima"]));
  let e = solo.definirPersonagem(solo.novoEstado(), personagem);
  e = solo.ajustarRecurso(e, "vida", 99999);
  assert.equal(e.personagem.vida, personagem.vidaMaxima);
  e = solo.ajustarRecurso(e, "vida", -5);
  assert.equal(e.personagem.vida, 0);
  assert.match(solo.paraMarkdown(e), /\*\*Personagem:\*\* Brock/);
  assert.throws(() => solo.ajustarRecurso(solo.novoEstado(), "vida", 1));
  assert.throws(() => solo.validar({ ...e, personagem: { ...e.personagem, vida: e.personagem.vidaMaxima + 1 } }));
});

test("teste de perícia usa as regras da ficha e compara com a dificuldade", () => {
  const pasta = path.join(__dirname, "..", "rpg", "personagens");
  const arquivo = fs.readdirSync(pasta).find((a) => a.startsWith("ficha-brock"));
  const dados = JSON.parse(fs.readFileSync(path.join(pasta, arquivo), "utf8"));
  const fonte = { id: "local:1", nome: dados.identificacao.nome, dados, tipo: "Personagem" };
  const acao = { tipo: "Teste", atributo: "fisico", pericia: "luta", dano: "", bonusDano: 0, cura: "", bonusCura: 0, ataque: true };
  const resolucao = simulacao.resolver(fonte, acao, () => 0.99);
  assert.ok(resolucao.teste.total > 0);
  const texto = solo.textoTeste(resolucao, "Luta + Físico", resolucao.teste.total + 1);
  assert.match(texto, /falha$/);
  assert.match(solo.textoTeste(resolucao, "Luta + Físico", 1), /sucesso$/);
  assert.doesNotMatch(solo.textoTeste(resolucao, "Luta + Físico", 0), /DT/);
});

function carregarTabelas() {
  const pasta = path.join(__dirname, "..", "rpg", "solo", "tabelas");
  return Object.fromEntries(fs.readdirSync(pasta).map((a) => [a.replace(".json", ""), JSON.parse(fs.readFileSync(path.join(pasta, a), "utf8"))]));
}
const bestiario = () => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "rpg", "bestiario", "criaturas.json"), "utf8"));
const catalogoLoot = () => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "rpg", "solo", "loot-catalogo.json"), "utf8"));

test("calabouço é repetível pela semente, conectado, com chaves alcançáveis e mapa sem texto", () => {
  const geradores = require("./geradores-solo.js");
  const tabelas = carregarTabelas();
  for (const forma of ["linear", "ramificada", "circular"]) {
    for (const salas of [3, 6, 9, 20]) {
      const a = geradores.calabouco(tabelas, { semente: 123 + salas, forma, salas, tema: "selva" });
      assert.deepEqual(a, geradores.calabouco(tabelas, { semente: 123 + salas, forma, salas, tema: "selva" }));
      const alcance = () => {
        const vistos = new Set([1]);
        const fila = [1];
        while (fila.length) for (const p of a.salas[fila.pop() - 1].portas) if (!vistos.has(p)) { vistos.add(p); fila.push(p); }
        return vistos;
      };
      assert.equal(alcance().size, a.salas.length, `${forma} ${salas}`);
      assert.equal(new Set(a.salas.map((s) => `${s.x},${s.y}`)).size, a.salas.length);
      assert.ok(a.salas.at(-1).chefe);
      assert.ok(!/<text/.test(a.mapaSvg) && a.mapaSvg.startsWith("<svg"));
      const chaves = a.salas.flatMap((sala) => sala.chaves.map(([x, y]) => ({ sala: sala.numero, porta: a.trancadas.find(([m, n]) => m === x && n === y) })));
      assert.equal(chaves.length, a.trancadas.length);
      assert.ok(geradores.resolvivel(a.salas, a.trancadas, chaves), `solucionável ${forma} ${salas}`);
    }
  }
});

test("todos os geradores funcionam, repetem pela semente e respeitam campos travados", () => {
  const geradores = require("./geradores-solo.js");
  const tabelas = carregarTabelas();
  const opcoes = { bestiario: bestiario(), catalogo: catalogoLoot(), pontas: ["O diário de Ana"], nivel: 10 };
  for (const id of Object.keys(geradores.lista)) {
    const a = geradores.gerar(id, tabelas, { ...opcoes, semente: 99 });
    assert.deepEqual(a, geradores.gerar(id, tabelas, { ...opcoes, semente: 99 }), id);
    assert.ok(a.campos.length > 2 && a.campos.every((c) => c.texto && !/undefined/.test(c.texto)), id);
    const alvo = a.campos[1];
    const b = geradores.gerar(id, tabelas, { ...opcoes, semente: 99, travados: { [alvo.chave]: "TRAVADO" } });
    assert.equal(b.campos[1].texto, "TRAVADO");
    assert.deepEqual(b.campos.filter((c) => c.chave !== alvo.chave), a.campos.filter((c) => c.chave !== alvo.chave), id);
    assert.match(geradores.paraMarkdown(a), /semente 99/);
  }
});

test("encontro e criatura usam o bestiário perto do nível pedido", () => {
  const geradores = require("./geradores-solo.js");
  const tabelas = carregarTabelas();
  const b = bestiario();
  const c = geradores.gerar("criatura", tabelas, { semente: 5, nivel: 20, bestiario: b });
  assert.match(c.campos[0].texto, /nível 20/);
  const e = geradores.gerar("encontro", tabelas, { semente: 5, nivel: 5, bestiario: b });
  assert.ok(e.campos.find((x) => x.chave === "criaturas").texto.includes("×"));
});

test("chefes só saem de criaturas marcadas e as demais nunca são chefes", () => {
  const geradores = require("./geradores-solo.js");
  const tabelas = carregarTabelas();
  const b = bestiario().map((criatura) => ({ ...criatura, chefe: false }));
  const sem = geradores.gerar("encontro", tabelas, { semente: 4, nivel: 10, bestiario: b, chefe: true });
  assert.match(sem.campos.find((x) => x.chave === "criaturas").texto, /marcada como chefe/);
  const marcado = b.map((x, i) => (i === 0 ? { ...x, chefe: true } : x));
  for (let semente = 1; semente <= 20; semente++) {
    const e = geradores.gerar("encontro", tabelas, { semente, nivel: 10, bestiario: marcado, chefe: true });
    assert.ok(e.campos.find((x) => x.chave === "criaturas").texto.includes(`1× ${marcado[0].nome}`));
    const comum = geradores.gerar("criatura", tabelas, { semente, nivel: 10, bestiario: marcado });
    assert.ok(!comum.campos[0].texto.startsWith(marcado[0].nome));
    const c = geradores.gerar("criatura", tabelas, { semente, nivel: 10, bestiario: marcado, chefe: true });
    assert.ok(c.campos[0].texto.startsWith(marcado[0].nome));
  }
});

test("a sala do chefe do calabouço usa criatura marcada como chefe", () => {
  const geradores = require("./geradores-solo.js");
  const semChefes = bestiario().map((criatura) => ({ ...criatura, chefe: false }));
  const b = semChefes.map((x, i) => (i === 1 ? { ...x, chefe: true } : x));
  const r = geradores.gerar("calabouco", carregarTabelas(), { semente: 8, nivel: 10, bestiario: b });
  const sala = r.salas.find((s) => s.chefe);
  assert.ok(sala.conteudo.includes(`Chefe do bestiário: ${b[1].nome}`));
  const sem = geradores.gerar("calabouco", carregarTabelas(), { semente: 8, nivel: 10, bestiario: semChefes });
  assert.ok(!sem.salas.some((s) => s.conteudo.includes("Chefe do bestiário")));
});

test("fases e recompensas do chefe aparecem no encontro e são validadas", () => {
  const geradores = require("./geradores-solo.js");
  const bes = require("./bestiario.js");
  const [a, b] = bestiario();
  const { id: _id, imagem: _img, ...faseB } = b;
  const chefe = { ...a, chefe: true, fases: [faseB], recompensas: [{ tipo: catalogoLoot()[0].tipo, nome: catalogoLoot()[0].nome, quantidade: 2 }] };
  const lista = [chefe, b];
  assert.doesNotThrow(() => bes.validar(lista));
  const e = geradores.gerar("encontro", carregarTabelas(), { semente: 2, nivel: 10, bestiario: lista, chefe: true, catalogo: catalogoLoot() });
  assert.match(e.campos.find((x) => x.chave === "fases").texto, new RegExp(`Fase 2: ${b.nome}`));
  assert.match(e.campos.find((x) => x.chave === "recompensas").texto, new RegExp(`2× ${catalogoLoot()[0].nome.replace(/[()/]/g, "\\$&")}`));
  assert.equal(e.itens.length, 2);
  assert.equal(e.itens[0].nome, catalogoLoot()[0].nome);
  assert.throws(() => bes.validar([{ ...chefe, fases: ["outra-criatura"] }, b]), /inválida/);
  assert.throws(() => bes.validar([{ ...chefe, fases: [{ ...faseB, chefe: true }] }, b]), /inválida/);
  assert.throws(() => bes.validar([{ ...chefe, fases: [{ ...faseB, vida: -1 }] }, b]), /inválida/);
  assert.throws(() => bes.validar([{ ...b, fases: [a.id] }, a]), /inválida/);
  assert.throws(() => bes.validar([{ ...chefe, recompensas: [{ nome: "x", quantidade: 0, tipo: "item" }] }, b]), /inválida/);
  assert.throws(() => bes.validar([{ ...chefe, recompensas: [{ tipo: "item", nome: "Item criado", quantidade: 1, descricao: "livre" }] }, b]), /inválida/);
});

test("o bestiário aceita a marcação de chefe apenas como booleano", () => {
  const bes = require("./bestiario.js");
  const base = bestiario()[0];
  assert.ok(bes.criaturaValida({ ...base, chefe: true }));
  assert.ok(bes.criaturaValida(base));
  assert.ok(!bes.criaturaValida({ ...base, chefe: "sim" }));
});

test("o catálogo de loot do solo está em dia com rpg/equipamentos", () => {
  assert.deepEqual(catalogoLoot(), require("./gerar-loot-catalogo.js").catalogo());
});

test("o gerador de loot devolve itens que o chão do repositório aceita", () => {
  const r = require("./geradores-solo.js").gerar("loot", carregarTabelas(), { semente: 3, quantidade: 10, catalogo: catalogoLoot() });
  assert.ok(r.itens.length > 0);
  for (const { tipo, item } of r.itens) assert.equal(require("./inventario-ficha.js").itemChaoValido(tipo, item), true);
  assert.ok(r.itens.every((i) => i.tipo !== "ritual"));
});

test("calabouço e ruínas sorteiam itens para o chão só quando recebem o catálogo", () => {
  const geradores = require("./geradores-solo.js");
  const tabelas = carregarTabelas();
  const sem = geradores.gerar("calabouco", tabelas, { semente: 9, salas: 12 });
  assert.deepEqual(sem.itens, []);
  const com = geradores.gerar("calabouco", tabelas, { semente: 9, salas: 12, catalogo: catalogoLoot() });
  assert.ok(com.itens.length > 0);
  assert.equal(com.campos.filter((c) => c.texto.includes("Item: ")).length, com.itens.length);
  assert.ok(geradores.gerar("ruinas", tabelas, { semente: 4, andares: 8, catalogo: catalogoLoot() }).itens.length > 0);
});

test("cartas de Assimilação da ficha entram no personagem e ajustam a Vida máxima como na ficha", () => {
  const dados = { identificacao: { nome: "A", nivel: 1 }, recursos: { "vida-maxima": 100, "vida-atual": 100, "determinacao-maxima": 40, "determinacao-atual": 40 },
    assimilacoes: { cartas: [{ id: "vigorosa", niveis: [1] }] } };
  let e = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("f", dados));
  assert.deepEqual(e.personagem.assimilacoes, { cartas: [{ id: "vigorosa", niveis: [1] }] });
  e = solo.definirAssimilacoes(e, { cartas: [] });
  assert.equal(e.personagem.vidaMaxima, 60);
  assert.equal(e.personagem.vida, 60);
  e = solo.definirAssimilacoes(e, { cartas: [{ id: "anatomica", niveis: [1] }] });
  assert.deepEqual([e.personagem.vidaMaxima, e.personagem.vida], [90, 90]);
  assert.throws(() => solo.definirAssimilacoes(e, { cartas: [{ id: "x", niveis: [1] }] }));
  assert.doesNotThrow(() => solo.validar(e));
  assert.deepEqual(solo.resumoPersonagem("f", { ...dados, assimilacoes: undefined }).assimilacoes, { cartas: [] });
});

test("o que o solo altera volta para a ficha sem perder os outros campos", () => {
  const dados = { schemaVersion: 1, retrato: "x.png", identificacao: { nome: "A", nivel: 1 },
    recursos: { "vida-maxima": "100", "vida-atual": "100", "determinacao-maxima": "40", "determinacao-atual": "40", defesa: "5" },
    habilidades: [{ custo: "0", ativa: false, detalhes: { nome: "Pele", persistente: true } }, { custo: "1", detalhes: { nome: "Golpe" } }],
    assimilacoes: { cartas: [] } };
  let e = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("f", dados));
  e = solo.ajustarRecurso(solo.ajustarRecurso(e, "vida", 30), "determinacao", 2);
  e = solo.definirAssimilacoes(e, { cartas: [{ id: "vigorosa", niveis: [1] }] });
  e = solo.alternarAtivo(e, "Pele");
  const ficha = solo.aplicarNaFicha(dados, e);
  assert.deepEqual(ficha.recursos, { "vida-maxima": "140", "vida-atual": "70", "determinacao-maxima": "40", "determinacao-atual": "2", defesa: "5" });
  assert.deepEqual(ficha.assimilacoes, { cartas: [{ id: "vigorosa", niveis: [1] }] });
  assert.equal(ficha.habilidades[0].ativa, true);
  assert.equal("ativa" in ficha.habilidades[1], false);
  assert.equal(ficha.retrato, "x.png");
  assert.equal(dados.recursos["vida-atual"], "100");
  assert.deepEqual(solo.ativosDaFicha(ficha), ["Pele"]);
  assert.deepEqual(solo.ativosDaFicha(dados), []);
  const desligada = solo.aplicarNaFicha(ficha, solo.alternarAtivo(e, "Pele"));
  assert.equal("ativa" in desligada.habilidades[0], false);
});

test("itens usados saem do inventário da ficha e depois são descontados do estado", () => {
  const ficha = { recursos: {}, inventario: { mochila: { itens: [
    { tipo: "item", quantidade: 2, item: { nome: "Kit" } }, { tipo: "item", quantidade: 1, item: { nome: "Corda" } }] } } };
  let e = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("local:x", { ...ficha, identificacao: { nome: "A" } }));
  e = solo.usarItem(solo.usarItem(solo.usarItem(e, "mochila:Kit", 2), "mochila:Kit", 2), "mochila:Corda", 1);
  const nova = solo.aplicarNaFicha(ficha, e);
  assert.deepEqual(nova.inventario.mochila.itens, []);
  assert.equal(ficha.inventario.mochila.itens.length, 2);
  assert.deepEqual(solo.descontarUsados({ "mochila:Kit": 3 }, { "mochila:Kit": 2 }), { "mochila:Kit": 1 });
});

test("sanidade: perda não passa de zero e o controle volta com 1 PD", () => {
  const pasta = path.join(__dirname, "..", "rpg", "personagens");
  const dados = JSON.parse(fs.readFileSync(path.join(pasta, fs.readdirSync(pasta).find((a) => a.startsWith("ficha-brock"))), "utf8"));
  let e = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("local:1", dados));
  e = solo.perderDeterminacao(e, 99999);
  assert.equal(e.personagem.determinacao, 0);
  assert.equal(solo.semControle(e), true);
  assert.equal(solo.dificuldadeControle, 14);
  e = solo.recuperarControle(e);
  assert.equal(e.personagem.determinacao, 1);
  assert.equal(solo.semControle(e), false);
});

test("catálogo de loot traz os rituais como pergaminhos aceitos pelo chão", () => {
  const catalogo = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "rpg", "solo", "loot-catalogo.json"), "utf8"));
  const rituais = catalogo.filter((i) => i.tipo === "ritual");
  assert.ok(rituais.length > 0);
  for (const r of rituais) {
    assert.equal(r.recurso.tipo, "pergaminho");
    assert.equal(require("./inventario-ficha.js").itemChaoValido("pergaminho", r.recurso.item), true);
  }
});

test("descanso recupera PV e PD por tipo, gasta tempo e encerra habilidades mantidas", () => {
  const base = { ...solo.novoEstado(), caos: 3, ativos: ["Postura"], personagem: { fonte: "x", nome: "A", nivel: 1, vida: 10, vidaMaxima: 100, determinacao: 0, determinacaoMaxima: 40, assimilacoes: { cartas: [] } } };
  const curto = solo.descansar(base, "curto", fixo(0.9)); // d10 = 10, sem interrupção
  assert.deepEqual([curto.estado.personagem.vida, curto.estado.personagem.determinacao, curto.estado.horas], [20, 4, 1]);
  assert.deepEqual(curto.estado.ativos, ["Postura"]);
  const longo = solo.descansar(base, "longo", fixo(0.9));
  assert.deepEqual([longo.estado.personagem.vida, longo.estado.personagem.determinacao, longo.estado.horas, longo.estado.ativos], [60, 20, 8, []]);
  const completo = solo.descansar(base, "completo", fixo(0)); // sem teste de caos
  assert.deepEqual([completo.estado.personagem.vida, completo.estado.personagem.determinacao, completo.estado.horas, completo.interrompido], [100, 40, 24, false]);
  assert.equal(completo.estado.entradas.at(-1).tipo, "descanso");
  assert.throws(() => solo.descansar(base, "inexistente"));
});

test("descanso interrompido pelo caos recupera só metade e nunca passa do máximo", () => {
  const base = { ...solo.novoEstado(), caos: 9, personagem: { fonte: "x", nome: "A", nivel: 1, vida: 95, vidaMaxima: 100, determinacao: 40, determinacaoMaxima: 40, assimilacoes: { cartas: [] } } };
  const r = solo.descansar(base, "longo", fixo(0.3)); // d10 = 4: par, interrompida
  assert.equal(r.interrompido, true);
  assert.deepEqual([r.estado.personagem.vida, r.ganhoDeterminacao], [100, 0]);
  const fraco = solo.descansar({ ...base, personagem: { ...base.personagem, vida: 10 } }, "longo", fixo(0.3));
  assert.equal(fraco.estado.personagem.vida, 35);
});

test("cenário guarda só o nome do arquivo e entra no Markdown", () => {
  const e = solo.definirCenario(solo.novoEstado(), "ruina-antiga.jpg");
  assert.match(solo.paraMarkdown(e), /\*\*Cenário:\*\* ruina antiga/);
  assert.equal("cenario" in solo.definirCenario(e, ""), false);
  assert.throws(() => solo.definirCenario(e, "../x.png"));
});

test("próxima cena ajusta o caos, sorteia o caos da nova cena e rola um evento quando afetada", () => {
  const tabela = { id: "eventos", nome: "Eventos", entradas: ["A", "B"] };
  // d10 = 4 (par, dentro do fator 4): interrompida; evento d2 = 2
  const r = solo.proximaCena({ ...solo.novoEstado(), caos: 3 }, false, tabela, fixo(0.3, 0.9));
  assert.deepEqual([r.estado.cena, r.estado.caos, r.teste.tipo], [2, 4, "interrompida"]);
  assert.match(r.estado.entradas.at(-1).texto, /Evento: B$/);
  const normal = solo.proximaCena(solo.novoEstado(), true, tabela, fixo(0.99));
  assert.equal(normal.teste.tipo, "normal");
  assert.doesNotMatch(normal.estado.entradas.at(-1).texto, /Evento/);
});

test("resumo de sessão junta cenas, testes, tempo, recursos e fios em aberto", () => {
  let e = solo.adicionarItem(solo.novoEstado(), "fios", "Achar a chave");
  e = solo.registrar(e, "teste", "x");
  const r = solo.resumoSessao({ ...e, horas: 30 });
  assert.match(r, /1 cena\(s\).*1 teste\(s\).*1 dia\(s\) e 6 h.*fios em aberto: Achar a chave/);
});

test("o chão pertence ao local: itens novos ficam no local onde foram vistos", () => {
  let e = solo.definirLocal(solo.novoEstado(), "Ruínas");
  e = solo.marcarChao(e, ["a", "b"]);
  assert.equal(solo.visivelNoLocal(e, "a"), true);
  const outro = solo.definirLocal(e, "Vila");
  assert.equal(solo.visivelNoLocal(outro, "a"), false);
  const novo = solo.marcarChao(outro, ["a", "b", "c"]);
  assert.deepEqual([solo.visivelNoLocal(novo, "c"), solo.visivelNoLocal(novo, "a")], [true, false]);
  assert.equal(solo.visivelNoLocal(solo.definirLocal(novo, "Ruínas"), "a"), true);
  assert.equal(solo.marcarChao(novo, []), novo);
  assert.deepEqual(Object.keys(solo.marcarChao(novo, ["c"]).chaoLocal), ["c"]);
  assert.equal(solo.visivelNoLocal(solo.novoEstado(), "x"), true);
});

test("aplicarNaFicha só altera o que o solo muda e preserva o restante da ficha", () => {
  const dados = { schemaVersion: 3, tipoFicha: "npc", origemRepositorio: { pasta: "NPCs", arquivo: "a.json" }, retrato: "r", fundo: "f", furtividadeGuardados: [4, 5],
    identificacao: { nome: "A", nivel: 5 }, recursos: { "vida-atual": "9", "vida-maxima": "20", "determinacao-atual": "3", "determinacao-maxima": "10", defesa: "2" },
    inventario: { mochila: { itens: [] }, recebimentosChao: ["id1"] }, equipamentos: { armas: [] } };
  const estado = { ...solo.novoEstado(), personagem: { fonte: "x", nome: "A", nivel: 5, vida: 12, vidaMaxima: 20, determinacao: 1, determinacaoMaxima: 10, assimilacoes: { cartas: [] } } };
  const nova = solo.aplicarNaFicha(dados, estado);
  assert.deepEqual([nova.recursos["vida-atual"], nova.recursos["determinacao-atual"], nova.recursos.defesa], ["12", "1", "2"]);
  for (const campo of ["schemaVersion", "tipoFicha", "origemRepositorio", "retrato", "fundo", "furtividadeGuardados", "identificacao", "inventario", "equipamentos"]) {
    assert.deepEqual(nova[campo], dados[campo], campo);
  }
  assert.equal(dados.recursos["vida-atual"], "9");
});

test("Furtividade guardada: guarda até 6, vai à ficha, entra só em ataques e é gasta no ataque", () => {
  const base = { ...solo.novoEstado(), personagem: { fonte: "x", nome: "A", nivel: 1, vida: 5, vidaMaxima: 5, determinacao: 5, determinacaoMaxima: 5, assimilacoes: { cartas: [] } } };
  let e = solo.guardarFurtividade(base, { lados: 8, valor: 5 });
  assert.deepEqual(solo.modificadoresRolagem(e, { tipo: "Arma", ataque: true }).furtivos, [{ lados: 8, valor: 5 }]);
  assert.equal(solo.modificadoresRolagem(e, { tipo: "Teste", ataque: true }).furtivos, undefined);
  assert.deepEqual(solo.aplicarNaFicha({ recursos: {}, identificacao: {} }, e).furtividadeGuardados, [{ lados: 8, valor: 5 }]);
  for (let i = 0; i < 5; i += 1) e = solo.guardarFurtividade(e, { lados: 6, valor: 1 });
  assert.throws(() => solo.guardarFurtividade(e, { lados: 6, valor: 1 }));
  assert.equal(solo.descartarFurtividade(e, 0).personagem.furtividadeGuardados.length, 5);
  const usado = solo.concluirRolagem(e, { furtivos: [{ lados: 8, valor: 5 }], bonusFurtivo: 5 });
  assert.deepEqual(usado.personagem.furtividadeGuardados, []);
  assert.match(usado.entradas.at(-1).texto, /Furtividade guardada usada \(\+5\)/);
  assert.equal(solo.concluirRolagem(e, { furtivos: [] }), e);
});

test("dados extras: ajuste fica no estado, respeita limites e zera", () => {
  const e = solo.definirAjuste(solo.novoEstado(), 2);
  assert.equal(solo.modificadoresRolagem(e, { tipo: "Teste" }).ajusteDados, 2);
  assert.equal(solo.definirAjuste(e, -99).ajuste, -10);
  assert.equal("ajuste" in solo.definirAjuste(e, 0), false);
});

test("arma Vampírica cura o portador com a porcentagem do dano causado, limitada ao máximo", () => {
  const base = { ...solo.novoEstado(), personagem: { fonte: "x", nome: "A", nivel: 1, vida: 5, vidaMaxima: 8, determinacao: 5, determinacaoMaxima: 5, assimilacoes: { cartas: [] } } };
  const r = solo.rouboDeVida(base, { nome: "Espada", rouboVida: 25 }, 15);
  assert.equal(r.personagem.vida, 8);
  assert.match(r.entradas.at(-1).texto, /drenou 3 PV \(25% do dano\)/);
  assert.equal(solo.rouboDeVida(base, { nome: "Espada", rouboVida: 0 }, 15), base);
  assert.equal(solo.rouboDeVida(base, { nome: "Espada", rouboVida: 10 }, 9).personagem.vida, 5);
});

test("interpretarDuracao lê textos de habilidades e rituais", () => {
  const d = (t) => solo.interpretarDuracao(t);
  assert.equal(d("Instantâneo").tipo, "instantanea");
  assert.deepEqual([d("A cena").tipo, d("Até o fim da cena").terminaComCena], ["cena", true]);
  assert.deepEqual([d("Até 3 rodadas").rodadas, d("Próximo turno").tipo], [3, "turno"]);
  assert.equal(d("Próximo combate").tipo, "combate");
  assert.equal(d("Enquanto o ritual estiver ativo").terminaComCena, false);
  assert.equal(d("").tipo, "indefinida");
});

test("efeitos mantidos por uma cena terminam no fim da cena; os demais ficam", () => {
  let e = solo.novoEstado();
  e = solo.alternarAtivo(e, "Escudo", "A cena");
  e = solo.alternarAtivo(e, "Pele", "Indefinida");
  e = solo.encerrarCena(e, true);
  assert.deepEqual(e.ativos, ["Pele"]);
  assert.match(e.entradas.at(-1).texto, /Efeitos encerrados com a cena: Escudo/);
  e = solo.alternarAtivo(e, "Pele");
  assert.deepEqual(e.duracoes, {});
});

test("mapa de exploração: mover, desenhar o círculo do ritual no hexágono do personagem e apagar com a cena", () => {
  let e = solo.novoEstado();
  assert.deepEqual(solo.posicaoNoMapa(e), { x: 5, y: 4 });
  assert.throws(() => solo.moverNoMapa(e, 10, 0), /fora do mapa/);
  e = solo.moverNoMapa(e, 2, 3);
  e = solo.desenharRitual(e, { nome: "Escudo de cinzas", duracao: "A cena" });
  e = solo.desenharRitual(e, { nome: "Escudo de cinzas", duracao: "A cena" });
  e = solo.desenharRitual(solo.moverNoMapa(e, 3, 3), { nome: "Marca", duracao: "Indefinida" });
  assert.equal(solo.marcasDoLocal(e).length, 2);
  assert.deepEqual(solo.marcasDoLocal(e).map((m) => [m.x, m.y]), [[2, 3], [3, 3]]);
  const m = solo.marcasDoLocal(e)[0];
  assert.ok(m.imagem >= 1 && m.imagem <= solo.mapa.imagensRitual);
  assert.equal(solo.desenharRitual(solo.novoEstado(), { nome: "Escudo de cinzas" }).mapa.marcas[0].imagem, m.imagem);
  solo.validar(e);
  e = solo.encerrarCena(e, true);
  assert.deepEqual(solo.marcasDoLocal(e).map((x) => x.nome), ["Marca"]);
  assert.match(e.entradas.at(-1).texto, /Círculos apagados com a cena: Escudo de cinzas/);
  assert.equal(solo.marcasDoLocal(solo.definirLocal(e, "Outro lugar")).length, 0);
  assert.throws(() => solo.validar({ ...e, mapa: { marcas: [{ x: 99, y: 0, nome: "A", imagem: 1, duracao: "", local: "" }] } }));
});

test("subir de nível ajusta os máximos, preserva o dano e grava o nível na ficha", () => {
  const dados = { identificacao: { nome: "A", nivel: "9" }, atributos: { fisico: "8", mente: "8", emocao: "6" },
    pericias: { vigor: "6", sobrevivencia: "4", disciplina: "6" },
    recursos: { "vida-maxima": "100", "vida-atual": "90", "determinacao-maxima": "50", "determinacao-atual": "50" }, assimilacoes: { cartas: [] } };
  let e = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("f", dados));
  e = solo.subirNivel(e, dados);
  const p = e.personagem;
  // nível 10: bônus +1 → PV +8+10, PD +14+6
  assert.deepEqual([p.nivel, p.vidaMaxima, p.vida, p.determinacaoMaxima], [10, 118, 108, 70]);
  assert.match(e.entradas.at(-1).texto, /nível 10/);
  const ficha = solo.aplicarNaFicha(dados, e);
  assert.equal(ficha.identificacao.nivel, "10");
  assert.equal(ficha.recursos["vida-maxima"], "118");
  assert.equal(ficha.recursos["determinacao-maxima"], "70");
});

test("sequência: dano, ritual, equipar e saque gravados na ficha e relidos iguais ao estado", () => {
  const dados = { identificacao: { nome: "B", nivel: "3" }, recursos: { "vida-maxima": "40", "vida-atual": "40", "determinacao-maxima": "20", "determinacao-atual": "20" },
    assimilacoes: { cartas: [] }, equipamentos: { armas: [{ nome: "Faca" }] }, inventario: { mochila: { itens: [{ tipo: "item", quantidade: 1, item: { nome: "Corda" } }] } },
    furtividadeGuardados: [], retrato: "r.png" };
  let e = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("f", dados));
  e = solo.receberDano(e, 15).estado;
  e = solo.gastarDeterminacao(e, 5);
  e = solo.definirAssimilacoes(e, { cartas: [{ id: "vigorosa", niveis: [1] }] });
  e = solo.usarItem(e, "mochila:Corda", 1);
  const ficha = solo.aplicarNaFicha(dados, e);
  const relida = JSON.parse(JSON.stringify(ficha));
  const volta = solo.resumoPersonagem("f", relida);
  assert.deepEqual([volta.vida, volta.determinacao, volta.vidaMaxima], [e.personagem.vida, e.personagem.determinacao, e.personagem.vidaMaxima]);
  assert.deepEqual(relida.assimilacoes, { cartas: [{ id: "vigorosa", niveis: [1] }] });
  assert.deepEqual(relida.inventario.mochila.itens, []);
  assert.deepEqual([relida.equipamentos, relida.retrato], [dados.equipamentos, "r.png"]);
});

test("loot gerado só chega à mochila ao ser pego do chão, respeitando espaço e sem repetir o recebimento", () => {
  const geradores = require("./geradores-solo.js");
  const inventario = require("./inventario-ficha.js");
  const r = geradores.gerar("loot", carregarTabelas(), { semente: 5, catalogo: catalogoLoot(), quantidade: 3 });
  assert.ok(r.itens.length > 0);
  const mochila = { nome: "Mochila", descricao: "", peso: 1, colunas: 8, linhas: 8, equipado: true, itens: [] };
  const base = { mochila, rig: null };
  const { tipo, item } = r.itens[0];
  const entrada = { id: "11111111-1111-4111-8111-111111111111", tipo, item };
  // sem pegar, nada entra na mochila
  assert.equal(base.mochila.itens.length, 0);
  const depois = inventario.receberDoChao(base, entrada);
  assert.equal(depois.mochila.itens.length, 1);
  assert.deepEqual(depois.recebimentosChao, [entrada.id]);
  assert.equal(inventario.valido(depois), true);
  assert.throws(() => inventario.receberDoChao({ ...base, mochila: { ...mochila, colunas: 0, linhas: 0 } }, entrada));
  assert.throws(() => inventario.receberDoChao({ mochila: null, rig: null }, entrada));
});

test("personagem sem mochila equipa, troca e retira mochila e usa bolsos e colete com os limites da grade", () => {
  const inv = require("./inventario-ficha.js");
  const modelo = (colunas, linhas) => ({ nome: "Mochila", descricao: "", peso: 1, colunas, linhas });
  const entrada = (nome, x, y, extra = {}) => ({ tipo: "item", quantidade: 1, rotacao: false, x, y, item: { nome, descricao: "", peso: 0.1, largura: 1, altura: 1, ...extra } });
  let dados = inv.vazio();
  assert.throws(() => inv.receberDoChao(dados, { id: "11111111-1111-4111-8111-111111111111", tipo: "item", item: entrada("Corda", 0, 0).item }), /espaço|inválidos|Equipe/);
  dados = { ...dados, mochila: { ...inv.trocarModelo(null, modelo(2, 1), "mochila"), equipado: true } };
  dados = { ...dados, mochila: inv.adicionar(dados.mochila, "mochila", entrada("Corda", 0, 0)) };
  dados = { ...dados, mochila: inv.adicionar(dados.mochila, "mochila", entrada("Faca", 1, 0)) };
  assert.throws(() => inv.adicionar(dados.mochila, "mochila", entrada("Pedra", 0, 0)), /espaço/);
  assert.throws(() => inv.trocarModelo(dados.mochila, modelo(1, 1), "mochila"), /não cabem|inválido/);
  dados = { ...dados, mochila: inv.trocarModelo(dados.mochila, modelo(4, 4), "mochila") };
  assert.equal(dados.mochila.itens.length, 2);
  const bolsos = { ...dados, bolsos: { ...dados.bolsos, equipado: true } };
  const movido = inv.transferir(bolsos.bolsos.itens.length ? bolsos : { ...bolsos, bolsos: inv.adicionar(bolsos.bolsos, "bolsos", entrada("Isca", 0, 0)) }, "bolsos", "mochila", 0);
  assert.equal(movido.mochila.itens.length, 3);
  assert.equal(inv.valido(movido), true);
  assert.equal(inv.removerContainer(movido, "mochila").mochila, null);
  assert.throws(() => inv.adicionar(inv.trocarModelo(null, { nome: "Colete", descricao: "", peso: 1, colunas: 2, linhas: 2, armaduraEmbutida: false, reducaoDano: 0 }, "rig"), "rig", entrada("Pedra", 0, 0)), /colete/i);
});

test("a recompensa da missão inclui um item do catálogo destinado ao chão", () => {
  const geradores = require("./geradores-solo.js");
  const m = geradores.gerar("missao", carregarTabelas(), { semente: 3, catalogo: catalogoLoot() });
  assert.equal(m.itens.length, 1);
  assert.equal(m.campos.find((c) => c.chave === "itemRecompensa").texto, m.itens[0].nome);
  assert.deepEqual(geradores.gerar("missao", carregarTabelas(), { semente: 3 }).itens, []);
});

test("NPC gerado vira uma ficha completa e o solo acompanha as mudanças feitas nela", () => {
  const geradores = require("./geradores-solo.js");
  const gerada = require("./ficha-gerada.js");
  const retrato = require("./retrato-procedural.js");
  const progressao = require("./progressao-ficha.js");
  const r = geradores.gerar("npc", carregarTabelas(), { semente: 11 });
  const svg = retrato.svg(r.semente, { marca: "chifres" });
  assert.equal(svg, retrato.svg(r.semente, { marca: "chifres" }));
  assert.match(svg, /^<svg/);
  const ficha = gerada.criarFichaNpc(r.campos, { semente: r.semente, nivel: 7, retrato: retrato.dataUrlSvg(svg), id: "abc" });
  assert.equal(ficha.tipoFicha, "npc");
  assert.equal(require("./retrato-ficha.js").valido(ficha.retrato), true);
  const situacao = progressao.analisar(7, ficha.atributos, ficha.pericias);
  assert.equal(situacao.irregular, false);
  assert.equal(situacao.atributos.restantes, 0);
  assert.equal(situacao.pericias.restantes, 0);
  assert.equal(ficha.recursos["vida-maxima"], String(progressao.calcularRecursos(7, ficha.atributos, ficha.pericias).vida));
  assert.equal(Object.keys(ficha.dataLados).length, 23);
  assert.deepEqual(gerada.criarFichaNpc(r.campos, { semente: r.semente, nivel: 7, id: "abc" }).pericias, ficha.pericias);

  let e = solo.registrarCriado(solo.novoEstado(), gerada.resumo(ficha));
  assert.equal(e.criados.length, 1);
  assert.ok(e.npcs.includes(ficha.identificacao.nome));
  assert.equal(solo.sincronizarCriados(e, [ficha]), e);
  const editada = { ...ficha, identificacao: { ...ficha.identificacao, nome: "Nome Novo", nivel: "8" } };
  const depois = solo.sincronizarCriados(e, [editada]);
  assert.equal(depois.criados[0].nome, "Nome Novo");
  assert.equal(depois.criados[0].nivel, 8);
  assert.ok(depois.npcs.includes("Nome Novo") && !depois.npcs.includes(ficha.identificacao.nome));
  assert.match(depois.entradas.at(-1).texto, /nível/);
  assert.doesNotThrow(() => solo.validar(depois));
});

test("NPC acima do nível 200 vira NHP e a geração automática monta a ficha sem botões", () => {
  const geradores = require("./geradores-solo.js");
  const gerada = require("./ficha-gerada.js");
  const retrato = require("./retrato-procedural.js");
  const progressao = require("./progressao-ficha.js");
  const auto = gerada.gerarNpcAutomatico({ geradores, tabelas: carregarTabelas(), semente: 21, nivel: 250, id: "n1", retratoProcedural: retrato });
  const { ficha } = auto;
  assert.equal(ficha.identificacao.nivel, "250");
  assert.equal(ficha.origemSolo.tipo, "nhp");
  assert.equal(ficha.tipoFicha, "npc");
  assert.equal(gerada.resumo(ficha).tipo, "nhp");
  assert.equal(ficha.recursos["vida-maxima"], String(progressao.calcularRecursos(250, ficha.atributos, ficha.pericias).vida));
  assert.equal(progressao.analisar(250, ficha.atributos, ficha.pericias).irregular, false);
  assert.notEqual(retrato.svg(21, { nhp: true }), retrato.svg(21));
  assert.equal(gerada.gerarNpcAutomatico({ geradores, tabelas: carregarTabelas(), semente: 21, nivel: 5000 }).ficha.identificacao.nivel, "1000");
  assert.equal(gerada.gerarNpcAutomatico({ geradores, tabelas: carregarTabelas(), semente: 21, nivel: 20 }).ficha.origemSolo.tipo, "npc");
  assert.doesNotThrow(() => solo.validar(solo.registrarCriado(solo.novoEstado(), gerada.resumo(ficha))));
});

test("relógio e estado do mundo avançam de forma determinística e podem ser exportados", () => {
  const geradores = require("./geradores-solo.js");
  const mundoSolo = require("./mundo-solo.js");
  const tabelas = carregarTabelas();
  const contexto = { geradores, tabelas };
  const mundo = mundoSolo.novoMundo({ semente: 5, ...contexto, localidades: 4, nhps: 2 });
  assert.equal(mundo.localidades.length, 4);
  assert.equal(mundo.nhps.length, 2);
  assert.ok(mundo.nhps.every((n) => n.alvo === "universo"));
  assert.equal(mundoSolo.relogio(1).estacao, "Primeira estação");
  assert.equal(mundoSolo.relogio(mundoSolo.diasPorAno + 1).ano, 2);

  const a = mundoSolo.avancar(mundo, 720, { caos: 5, ...contexto });
  assert.deepEqual(a, mundoSolo.avancar(mundo, 720, { caos: 5, ...contexto }));
  assert.equal(a.mundo.dia, 721);
  assert.equal(mundo.dia, 1, "o mundo original não é alterado");
  const em = (passo) => passo.mundo.dia;
  const dividido = mundoSolo.avancar(mundoSolo.avancar(mundo, 300, { caos: 5, ...contexto }).mundo, 420, { caos: 5, ...contexto });
  assert.equal(em(dividido), 721);
  assert.deepEqual(dividido.mundo.localidades, a.mundo.localidades);
  assert.ok(a.eventos.length > 0);
  assert.ok(a.eventos.some((e) => e.tipo === "nhp"), "NHPs agem sozinhas");
  assert.deepEqual(mundoSolo.importar(mundoSolo.exportar(a.mundo)), a.mundo);
  assert.throws(() => mundoSolo.importar('{"versao":1}'), /inválidos/);
  assert.throws(() => mundoSolo.avancar(mundo, 0, contexto), /dias/);

  const caotico = mundoSolo.avancar(mundo, 1800, { caos: 9, ...contexto }).mundo;
  const calmo = mundoSolo.avancar(mundo, 1800, { caos: 1, ...contexto }).mundo;
  const gravidade = (m) => m.localidades.reduce((t, l) => t + ["florescendo", "estável", "em crise", "em ruínas"].indexOf(l.estado), 0) / m.localidades.length;
  assert.ok(gravidade(caotico) >= gravidade(calmo));

  assert.throws(() => mundoSolo.intervir(mundo, mundo.nhps[0].id, "apoiar"), /MONISTA-1/);
  const depois = mundoSolo.avancar(mundo, 130, { caos: 5, ...contexto }).mundo;
  const apoiado = mundoSolo.intervir(depois, depois.nhps[0].id, "apoiar");
  assert.equal(apoiado.nhps[0].progresso, Math.min(99, depois.nhps[0].progresso + 30));
  assert.throws(() => mundoSolo.intervir(apoiado, depois.nhps[0].id, "impedir"), /neste período/);
  assert.equal(mundoSolo.resumo(a.mundo).relogio.ano, 3);
  assert.ok(mundoSolo.paraDiario(a.eventos).every((l) => /^Dia \d+:/.test(l.texto)));
});

test("MONISTA-1 se cria alguns meses depois do início: criaturas atacam as cidades e só então rituais e NHPs valem", () => {
  const geradores = require("./geradores-solo.js");
  const mundoSolo = require("./mundo-solo.js");
  const contexto = { geradores, tabelas: carregarTabelas() };
  const mundo = mundoSolo.novoMundo({ semente: 8, ...contexto });
  assert.equal(mundoSolo.rituaisLiberados(mundo), false);
  assert.equal(mundoSolo.rituaisLiberados(null), true);
  assert.equal(mundoSolo.resumo(mundo).diasParaMonista, mundoSolo.diasAteMonista - 1);

  const antes = mundoSolo.avancar(mundo, mundoSolo.diasAteMonista - 5, contexto);
  assert.equal(antes.mundo.monista, false);
  assert.equal(mundoSolo.rituaisLiberados(antes.mundo), false);
  assert.ok(antes.mundo.nhps.every((n) => n.progresso === 0 && n.agentes.length === 0), "NHPs dormem antes do MONISTA-1");
  assert.ok(antes.eventos.some((e) => /inquieta/.test(e.texto)), "há um presságio");

  const durante = mundoSolo.avancar(antes.mundo, 10, contexto);
  assert.equal(durante.mundo.monista, true);
  assert.equal(mundoSolo.rituaisLiberados(durante.mundo), true);
  const evento = durante.eventos.find((e) => e.tipo === "monista");
  assert.ok(evento && /se cria a si mesmo/.test(evento.texto));
  const vivasAntes = antes.mundo.localidades.filter((l) => l.estado !== "em ruínas").length;
  assert.equal(durante.eventos.filter((e) => e.tipo === "localidade" && /Criaturas paranormais atacam/.test(e.texto)).length, vivasAntes);
  assert.equal(durante.eventos.filter((e) => e.tipo === "monista" && /se cria a si mesmo/.test(e.texto)).length, 1);
  const depois = durante.mundo.localidades;
  const sobreviventes = depois.filter((l) => l.estado !== "em ruínas");
  assert.ok(sobreviventes.length >= Math.min(5, vivasAntes) && sobreviventes.length <= Math.max(5, Math.ceil(vivasAntes / 4)), "só as maiores cidades sobrevivem");
  const maiorAntes = Math.max(...antes.mundo.localidades.map((l) => l.populacao));
  assert.ok(sobreviventes.some((l) => l.populacao <= maiorAntes), "a sobrevivente fica devastada");
  assert.ok(durante.mundo.npcs.every((n) => !n.vivo || depois.find((l) => l.id === n.localId).estado !== "em ruínas"), "ninguém vivo permanece nas ruínas");
  const longo = mundoSolo.avancar(durante.mundo, 1500, { caos: 9, ...contexto }).mundo;
  assert.ok(longo.localidades.filter((l) => l.estado !== "em ruínas").length >= 5, "o mundo nunca fica com menos de 5 localidades vivas");
  assert.ok(vivasAntes >= 5 && sobreviventes.length >= 5, "ao menos 5 localidades sobrevivem");
  assert.ok(depois.filter((l) => l.estado === "em ruínas").every((l) => l.ruina), "ruínas ganham descrição");
});

test("facções reagem ao jogador, horas fracionárias passam e mortes afetam relações", () => {
  const geradores = require("./geradores-solo.js");
  const mundoSolo = require("./mundo-solo.js");
  const contexto = { geradores, tabelas: carregarTabelas() };
  const mundo = mundoSolo.novoMundo({ semente: 5, ...contexto });
  const id = mundo.faccoes[0].id;
  const ajudada = mundoSolo.agirFaccao(mundo, id, "ajudar");
  assert.equal(ajudada.reputacao[id], 10);
  assert.throws(() => mundoSolo.agirFaccao(ajudada, id, "prejudicar"), /período/);
  const meia = mundoSolo.passarHoras(mundo, 0.5, contexto).mundo;
  assert.equal(meia.horas, 0.5);
  assert.equal(mundoSolo.passarHoras(mundo, 6 / 3600, contexto).mundo.horas, 6 / 3600, "um combate de uma rodada passa segundos");
  assert.equal(mundoSolo.passarHoras(meia, 23.5, contexto).mundo.dia, mundo.dia + 1);
  const apos = mundoSolo.avancar(mundo, 130, { caos: 9, ...contexto }).mundo;
  const ruina = apos.localidades.find((l) => l.estado === "em ruínas");
  assert.ok(ruina, "o MONISTA-1 deixa ruínas");
  const explorada = mundoSolo.explorarRuina(apos, ruina.id);
  assert.ok(explorada.semente > 0 && explorada.nome === ruina.nome && explorada.mundo.localidades.find((l) => l.id === ruina.id).explorada);
  assert.throws(() => mundoSolo.explorarRuina(explorada.mundo, ruina.id), /já foram/);
  const npc = mundoSolo.marcarEncontrado(mundo, mundo.npcs[0].id);
  assert.equal(npc.npcs[0].encontrado, true);
  assert.throws(() => mundoSolo.marcarEncontrado(npc, mundo.npcs[0].id), /já encontrou/);
});

test("NPCs, facções e agentes das NHPs vivem sozinhos e o sonho mostra o que o personagem não viu", () => {
  const geradores = require("./geradores-solo.js");
  const mundoSolo = require("./mundo-solo.js");
  const tabelas = carregarTabelas();
  const contexto = { geradores, tabelas };
  const mundo = mundoSolo.novoMundo({ semente: 12, ...contexto, npcs: 8, faccoes: 3 });
  assert.equal(mundo.faccoes.length, 3);
  assert.ok(mundo.faccoes.every((f) => f.nome && f.ideal && f.segredo));
  assert.ok(mundo.localidades.every((l) => l.faccaoId && mundo.faccoes.some((f) => f.id === l.faccaoId)));
  assert.equal(mundo.npcs.length, 8);

  const futuro = mundoSolo.avancar(mundo, 3600, { caos: 6, ...contexto }).mundo;
  assert.ok(futuro.npcs.some((n) => !n.vivo) || futuro.npcs.length > 8, "NPCs envelhecem, morrem ou deixam descendentes");
  assert.ok(futuro.nhps.some((n) => n.agentes.length > 0), "NHPs arregimentam agentes");
  assert.ok(futuro.npcs.every((n) => !n.servoDe || futuro.nhps.some((h) => h.id === n.servoDe)));
  assert.ok(futuro.faccoes.some((f) => f.forca !== mundo.faccoes.find((x) => x.id === f.id).forca));
  assert.deepEqual(mundoSolo.importar(mundoSolo.exportar(futuro)), futuro);

  const recente = mundoSolo.avancar(mundo, 400, { caos: 5, ...contexto }).mundo;
  const sonho = mundoSolo.sonhar(recente, { tabelas });
  assert.deepEqual(sonho, mundoSolo.sonhar(recente, { tabelas }));
  assert.ok(sonho.visoes.length >= 1 && sonho.camada && sonho.simbolo && sonho.guardiao);
  assert.ok(sonho.visoes.every((v) => ["passado", "intencao", "futuro"].includes(v.tipo) && v.texto));
  assert.ok(sonho.visoes.some((v) => v.tipo === "intencao"));

  const horas = mundoSolo.passarHoras(mundo, 8, contexto);
  assert.equal(horas.mundo.dia, 1);
  assert.equal(horas.mundo.horas, 8);
  const dia = mundoSolo.passarHoras(horas.mundo, 20, contexto);
  assert.equal(dia.mundo.dia, 2);
  assert.equal(dia.mundo.horas, 4);

  const antigo = JSON.parse(JSON.stringify(mundo));
  for (const k of ["npcs", "faccoes", "horas", "diaMonista", "monista", "pressagio", "ultimaIntervencao"]) delete antigo[k];
  for (const n of antigo.nhps) delete n.agentes;
  assert.doesNotThrow(() => mundoSolo.avancar(mundoSolo.importar(JSON.stringify(antigo)), 40, contexto));
});

test("gerador de facções é repetível e preenche todas as colunas", () => {
  const geradores = require("./geradores-solo.js");
  const r = geradores.gerar("faccao", carregarTabelas(), { semente: 4 });
  assert.deepEqual(r, geradores.gerar("faccao", carregarTabelas(), { semente: 4 }));
  assert.deepEqual(r.campos.map((c) => c.chave), ["nome", "forma", "ideal", "metodo", "recurso", "fraqueza", "lider", "rival", "segredo", "simbolo"]);
});

test("calabouço das ruínas é jogável: revela salas, exige resolver, abre portas com chaves e devolve o loot ao concluir", () => {
  const geradores = require("./geradores-solo.js");
  const calabouco = require("./calabouco-solo.js");
  const tabelas = carregarTabelas();
  const r = geradores.gerar("calabouco", tabelas, { semente: 21, salas: 8, forma: "ramificada", tema: "ruina-terra" });
  let e = solo.definirLocal(solo.novoEstado(), "Beira do mundo");
  e = calabouco.abrir(e, r, { nome: "Ruínas de Teste", semente: 21, nivel: 5 });
  assert.equal(e.local, "Ruínas de Teste");
  assert.throws(() => calabouco.abrir(e, r), /já há/i);
  assert.deepEqual(calabouco.visiveis(e.calabouco).map((s) => s.n).includes(1), true);
  assert.ok(calabouco.visiveis(e.calabouco).length < e.calabouco.salas.length, "salas distantes ficam na névoa");
  assert.throws(() => calabouco.mover(e, 99), /porta/);
  assert.throws(() => calabouco.sair({ ...e, calabouco: { ...e.calabouco, atual: e.calabouco.salas[1].n } }), /entrada/);

  // Percorre o calabouço resolvendo as salas e coletando chaves até concluir.
  let passos = 0;
  while (!e.calabouco.concluido && passos++ < 200) {
    const c = e.calabouco;
    const aqui = calabouco.salaAtual(c);
    if (!aqui.resolvida) { e = calabouco.resolver(e); continue; }
    const proxima = c.salas.filter((s) => aqui.portas.includes(s.n) && !calabouco.trancada(c, aqui.n, s.n) && !s.visitada)[0]
      || c.salas.find((s) => !s.visitada && c.salas.some((v) => v.visitada && v.portas.includes(s.n) && !calabouco.trancada(c, v.n, s.n)));
    if (!proxima) break;
    const caminho = (de, para) => { const fila = [[de, [de]]]; const vistos = new Set([de]); while (fila.length) { const [n, rota] = fila.shift(); if (n === para) return rota; for (const p of c.salas.find((s) => s.n === n).portas) if (!vistos.has(p) && c.salas.find((s) => s.n === p).visitada || p === para) { if (vistos.has(p)) continue; vistos.add(p); fila.push([p, [...rota, p]]); } } return null; };
    const rota = caminho(aqui.n, proxima.n);
    assert.ok(rota, "há caminho até a próxima sala");
    for (const n of rota.slice(1)) e = calabouco.mover(e, n);
  }
  assert.equal(e.calabouco.concluido, true, "o chefe pode ser alcançado e vencido");
  const saida = calabouco.sair(e);
  assert.equal(saida.estado.calabouco, undefined);
  assert.equal(saida.estado.local, "Beira do mundo");
  assert.equal(saida.itens.length, r.itens.length);
  assert.ok(saida.estado.entradas.some((x) => x.tipo === "calabouco"));
  assert.throws(() => solo.validar({ ...e, calabouco: { ...e.calabouco, atual: 99 } }));
});

test("criaturas paranormais só existem depois do MONISTA-1 e o bestiário não tem robôs gigantes", () => {
  const geradores = require("./geradores-solo.js");
  const bestiarioDados = require("../rpg/bestiario/criaturas.json");
  const tabelas = carregarTabelas();
  assert.ok(bestiarioDados.every((c) => typeof c.paranormal === "boolean"), "toda criatura declara se é paranormal");
  assert.ok(bestiarioDados.filter((c) => !c.paranormal).length >= 10, "há criaturas comuns cadastradas");
  assert.ok(!bestiarioDados.some((c) => /mecha|drone|plataforma|robô/i.test(c.descricao)), "sem robôs gigantes");
  const antes = geradores.gerar("encontro", tabelas, { semente: 5, nivel: 5, bestiario: bestiarioDados, paranormais: false });
  assert.ok(antes.criaturas.length > 0 && antes.criaturas.every((c) => c.paranormal !== true));
  const semNenhuma = geradores.gerar("encontro", tabelas, { semente: 5, nivel: 5, bestiario: bestiarioDados.filter((c) => c.paranormal), paranormais: false });
  assert.ok(semNenhuma.criaturas.length > 0 && semNenhuma.criaturas.every((c) => c.paranormal === false), "o gerador cria criaturas comuns");
  assert.throws(() => geradores.gerar("criatura", tabelas, { semente: 5, paranormais: false, tipoCriatura: "morto" }), /MONISTA-1/);
  const comumGerada = geradores.gerar("criatura", tabelas, { semente: 5, paranormais: false, bestiario: bestiarioDados });
  assert.equal(comumGerada.ficha.paranormal, false);
  assert.ok(!comumGerada.campos.some((x) => x.chave === "mutacao"));
  const depois = geradores.gerar("encontro", tabelas, { semente: 5, nivel: 5, bestiario: bestiarioDados, paranormais: true });
  assert.ok(depois.criaturas.length > 0);
});

test("calendário da Lore: o MONISTA-1 cai no dia 1 de 2998 U (7898 DT) e o solo começa meses antes", () => {
  const mundoSolo = require("./mundo-solo.js");
  assert.equal(mundoSolo.dataUniversal(120, 120).anoU, 2998);
  assert.equal(mundoSolo.dataUniversal(120, 120).diaDoAno, 1);
  assert.equal(mundoSolo.dataUniversal(120, 120).anoDT, 7898);
  const inicio = mundoSolo.dataUniversal(1, 120);
  assert.equal(inicio.anoU, 2997);
  assert.equal(inicio.diaDoAno, 242);
});

test("encerrar sessão só sobe de nível com cenas suficientes e o downtime é jogado dia a dia", () => {
  const dados = { identificacao: { nome: "A", nivel: 1 }, recursos: { "vida-maxima": 100, "vida-atual": 40, "determinacao-maxima": 40, "determinacao-atual": 10 } };
  let e = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("f", dados));
  let r = solo.encerrarSessao(e, dados);
  assert.equal(r.subiu, false);
  e = { ...r.estado, cena: r.estado.cena + solo.cenasParaNivel };
  r = solo.encerrarSessao(e, dados);
  assert.equal(r.subiu, true);
  assert.equal(r.estado.personagem.nivel, 2);
  assert.equal(solo.encerrarSessao(solo.novoEstado()).subiu, false);

  const downtime = require("./downtime-solo.js");
  assert.equal(solo.descansos.completo.horas, 24);
  assert.throws(() => downtime.iniciar(0));
  assert.throws(() => downtime.iniciar(31));
  let dt = downtime.iniciar(2);
  let estado = { ...r.estado, caos: 9 };
  let dia = downtime.jogarDia(estado, dt, () => 0.15);
  assert.equal(dia.estado.personagem.vida, dia.estado.personagem.vidaMaxima);
  assert.equal(dia.estado.horas, (estado.horas || 0) + 24);
  assert.ok(downtime.ehAtaque(dia.evento));
  assert.equal(dia.fim, false);
  dia = downtime.jogarDia(dia.estado, dia.downtime, () => 0.99);
  assert.equal(dia.evento.tipo, "tranquilo");
  assert.equal(dia.fim, true);
  assert.throws(() => downtime.jogarDia(dia.estado, dia.downtime));
  assert.doesNotThrow(() => solo.validar(dia.estado));
});

test("mapa do calabouço mostra só salas visitadas e vizinhas, e cresce ao explorar", () => {
  const geradores = require("./geradores-solo.js");
  const calabouco = require("./calabouco-solo.js");
  const r = geradores.gerar("calabouco", carregarTabelas(), { semente: 21, salas: 8, forma: "ramificada", tema: "ruina-terra" });
  let e = calabouco.abrir(solo.definirLocal(solo.novoEstado(), "Beira"), r, { nome: "Ruínas", semente: 21, nivel: 5 });
  const antes = calabouco.mapaVisitado(e.calabouco);
  assert.equal(antes.visitadas, 1);
  assert.equal(antes.total, 8);
  assert.ok(antes.salas.every((s) => s.visitada || antes.ligacoes.some((l) => l.de === s.n || l.para === s.n)));
  const vizinha = e.calabouco.salas.find((s) => calabouco.salaAtual(e.calabouco).portas.includes(s.n) && !calabouco.trancada(e.calabouco, 1, s.n));
  if (vizinha) {
    e = calabouco.mover(e, vizinha.n);
    assert.equal(calabouco.mapaVisitado(e.calabouco).visitadas, 2);
    assert.equal(calabouco.mapaVisitado(e.calabouco).salas.find((s) => s.atual).n, vizinha.n);
  }
});
