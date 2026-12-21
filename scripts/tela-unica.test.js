const test = require("node:test");
const assert = require("node:assert/strict");
const solo = require("./solo.js");
const calaboucoSolo = require("./calabouco-solo.js");
const telaUnica = require("./tela-unica.js");

const personagem = { fonte: "local:a", nome: "Kaelen", nivel: 2, vida: 10, vidaMaxima: 10, determinacao: 5, determinacaoMaxima: 5, furtividadeGuardados: [] };
const comPersonagem = (extra = {}) => ({ ...solo.novoEstado(), personagem, local: "Refeitório", ...extra });
const tabelas = new Map([
  ["perigos", { id: "perigos", nome: "Perigos", entradas: ["Armadilha antiga."] }],
  ["tesouros", { id: "tesouros", nome: "Tesouros", entradas: ["Baú enferrujado."] }],
  ["npcs", { id: "npcs", nome: "NPCs", colunas: { papel: ["Mercador"], atitude: ["Amistoso"] } }]
]);

test("relógio: o dia começa às 8 h e vira o dia depois das 24 h", () => {
  assert.equal(telaUnica.relogio({ dia: 1, horas: 0 }).texto, "Dia 1, 08:00");
  assert.equal(telaUnica.relogio({ dia: 3, horas: 6.5 }).texto, "Dia 3, 14:30");
  assert.equal(telaUnica.relogio({ dia: 3, horas: 17 }).texto, "Dia 4, 01:00");
  assert.equal(telaUnica.relogio(null, 30).texto, "Dia 2, 14:00");
  assert.equal(telaUnica.relogio({ dia: 1, horas: 1 / 3600 * 75 }).textoCompleto, "Dia 1, 08:01:15");
});

test("rótulo do Fator de Caos", () => {
  assert.deepEqual([1, 5, 8, 9].map(telaUnica.rotuloCaos), ["Controlado", "Estável", "Instável", "Caótico"]);
});

test("pontos da cena: repetem com a mesma cena, não ocupam o personagem nem os círculos e passam na validação", () => {
  const base = solo.desenharRitual(comPersonagem(), { nome: "Chama", duracao: "cena" });
  const a = telaUnica.gerarPontos(base, tabelas);
  assert.deepEqual(a, telaUnica.gerarPontos(base, tabelas));
  assert.ok(a.some((p) => p.tipo === "inimigo") && a.some((p) => p.tipo === "loot"));
  const aqui = solo.posicaoNoMapa(base);
  assert.ok(a.every((p) => !(p.x === aqui.x && p.y === aqui.y)));
  assert.equal(new Set(a.map((p) => `${p.x},${p.y}`)).size, a.length);
  const pronto = telaUnica.definirPontos(base, a);
  assert.doesNotThrow(() => solo.validar(pronto));
  assert.notDeepEqual(telaUnica.gerarPontos({ ...base, cena: 2 }, tabelas).map((p) => `${p.x},${p.y}`), a.map((p) => `${p.x},${p.y}`));
});

test("Fator de Caos alto traz mais inimigos", () => {
  const inimigos = (caos) => telaUnica.gerarPontos(comPersonagem({ caos }), tabelas).filter((p) => p.tipo === "inimigo").length;
  assert.equal(inimigos(5), 1);
  assert.equal(inimigos(8), 2);
});

test("só gera pontos uma vez por cena e local, e nunca em calabouço ou combate", () => {
  const base = comPersonagem();
  assert.equal(telaUnica.precisaGerar(base), true);
  const pronto = telaUnica.definirPontos(base, telaUnica.gerarPontos(base, tabelas));
  assert.equal(telaUnica.precisaGerar(pronto), false);
  assert.equal(telaUnica.precisaGerar({ ...pronto, cena: 2 }), true);
  assert.equal(telaUnica.precisaGerar({ ...pronto, local: "Outro" }), true);
  assert.equal(telaUnica.precisaGerar({ ...base, combate: {} }), false);
  assert.equal(telaUnica.precisaGerar({ ...solo.novoEstado() }), false);
});

test("resolver um ponto some do mapa e registra no diário", () => {
  const base = comPersonagem();
  const pronto = telaUnica.definirPontos(base, telaUnica.gerarPontos(base, tabelas));
  const alvo = pronto.pontos[0];
  const novo = telaUnica.resolverPonto(pronto, alvo.id, "Contornou o perigo.");
  assert.equal(telaUnica.marcadoresDoMapa(novo).some((m) => m.id === alvo.id), false);
  assert.equal(novo.entradas.at(-1).texto, "Contornou o perigo.");
  assert.equal(telaUnica.resolverPonto(pronto, "inexistente"), pronto);
});

test("marcadores reúnem pontos, círculos de ritual e itens do chão, sem hexágonos repetidos", () => {
  const base = solo.desenharRitual(comPersonagem(), { nome: "Chama", duracao: "cena" });
  const pronto = telaUnica.definirPontos(base, telaUnica.gerarPontos(base, tabelas));
  const chao = [{ id: "i1", quantidade: 2, item: { nome: "Ração", descricao: "Comida." } }, { id: "i2", quantidade: 1, item: { nome: "Corda" } }];
  const m = telaUnica.marcadoresDoMapa(pronto, chao);
  assert.ok(m.some((x) => x.origem === "ritual" && x.rotulo === "Círculo: Chama"));
  assert.equal(m.find((x) => x.itemId === "i1").rotulo, "Ração ×2");
  assert.equal(new Set(m.map((x) => `${x.x},${x.y}`)).size, m.length);
  assert.ok(m.every((x) => x.icone));
});

test("muitos itens no chão viram um único marcador com ação por item", () => {
  const chao = Array.from({ length: 9 }, (_, i) => ({ id: `i${i}`, quantidade: 1, item: { nome: `Item ${i}` } }));
  const m = telaUnica.marcadoresDoMapa(comPersonagem(), chao);
  assert.equal(m.length, 1);
  const acoes = telaUnica.cartaoDoMarcador(m[0]).acoes.map((a) => a.id);
  assert.equal(acoes.length, 7);
  assert.equal(acoes[0], "pegar-chao:i0");
});

test("o cartão leva a miniatura do marcador, quando existe", () => {
  assert.equal(telaUnica.cartaoDoMarcador({ tipo: "npc", rotulo: "x", miniatura: "data:a" }).miniatura, "data:a");
  assert.equal(telaUnica.cartaoDoMarcador({ tipo: "npc", rotulo: "x" }).miniatura, null);
});

test("cartões do mapa oferecem ações simples e sempre permitem ir até lá", () => {
  const ids = (tipo) => telaUnica.cartaoDoMarcador({ tipo, rotulo: "x" }).acoes.map((a) => a.id);
  assert.deepEqual(ids("inimigo"), ["enfrentar", "esgueirar", "investigar", "mover"]);
  assert.ok(ids("npc").includes("falar") && ids("loot").includes("pegar") && ids("chao").includes("pegar-chao"));
  assert.ok(["inimigo", "npc", "loot", "perigo", "ritual", "chao"].every((t) => ids(t).at(-1) === "mover"));
});

test("cartão da sala: vizinha, porta trancada e sala atual", () => {
  const gerado = { titulo: "Ruína", salas: [
    { numero: 1, x: 0, y: 0, portas: [2], tipo: "entrada", chaves: [] },
    { numero: 2, x: 1, y: 0, portas: [1, 3], tipo: "combate", chaves: [] },
    { numero: 3, x: 2, y: 0, portas: [2], tipo: "tesouro", chaves: [] }], trancadas: [[2, 3]], itens: [] };
  const estado = calaboucoSolo.abrir(comPersonagem(), gerado, { nome: "Ruínas" });
  const c = estado.calabouco;
  const atual = telaUnica.cartaoDaSala(c, calaboucoSolo.salaAtual(c), calaboucoSolo);
  assert.deepEqual(atual.acoes.map((a) => a.id), ["investigar-sala", "sair-calabouco"]);
  const vizinha = telaUnica.cartaoDaSala(c, c.salas[1], calaboucoSolo);
  assert.equal(vizinha.acoes[0].id, "ir-sala");
  const noCombate = { ...c, atual: 2 };
  const combate = telaUnica.cartaoDaSala(noCombate, noCombate.salas[1], calaboucoSolo);
  assert.equal(combate.acoes[0].id, "enfrentar-sala");
  const trancada = telaUnica.cartaoDaSala(noCombate, noCombate.salas[2], calaboucoSolo);
  assert.match(trancada.texto, /trancada/);
  assert.equal(telaUnica.iconeDaSala({ visitada: false }, true), "🔒");
  assert.equal(telaUnica.iconeDaSala({ visitada: true, tipo: "chefe", resolvida: false }, false), "💀");
});

test("guardas pedem confirmação para gastar PD, usar item, encerrar sessão e escrever no repositório", () => {
  const botao = (...seletores) => ({ matches: (s) => s.split(",").some((parte) => seletores.includes(parte.trim())) });
  assert.equal(telaUnica.guardaDoElemento(botao("#usar-acao"), { gastarPD: true, custoPD: 2, pd: 5 }).titulo, "Gastar determinação?");
  assert.equal(telaUnica.guardaDoElemento(botao("#usar-acao"), { gastarPD: true, custoPD: 0, pd: 5 }), null);
  assert.equal(telaUnica.guardaDoElemento(botao("#usar-acao"), { gastarPD: false, custoPD: 2, pd: 5 }), null);
  assert.match(telaUnica.guardaDoElemento(botao("#inventario button"), { nomeItem: "Kit médico" }).texto, /Kit médico/);
  assert.equal(telaUnica.guardaDoElemento(botao("#inventario button"), {}), null);
  assert.ok(telaUnica.guardaDoElemento(botao("#fim-sessao")));
  assert.match(telaUnica.guardaDoElemento(botao("#chao-lista button"), {}).titulo, /repositório/);
  assert.equal(telaUnica.guardaDoElemento(botao("#descanso-curto"), {}), null);
});

test("os NPCs andam para hexágonos livres com o relógio e ninguém pisa em outro ponto, no jogador ou num círculo", () => {
  const base = comPersonagem();
  const comNpc = telaUnica.definirPontos(base, [{ id: "p1", tipo: "npc", nome: "Viajante", texto: "x", x: 2, y: 2, semente: 1, nivel: 1, resolvido: false }, { id: "p2", tipo: "loot", nome: "Baú", texto: "x", x: 3, y: 2, semente: 2, nivel: 1, resolvido: false }]);
  const sempre = () => 0;
  let atual = comNpc;
  for (let i = 0; i < 30; i++) {
    const antes = atual.pontos[0];
    atual = telaUnica.moverNpcs(atual, Math.random, { chance: 1 });
    const npc = atual.pontos[0];
    assert.ok(telaUnica.vizinhos(antes.x, antes.y).some((v) => v.x === npc.x && v.y === npc.y), "anda só um hexágono por vez");
    const aqui = solo.posicaoNoMapa(atual);
    assert.ok(npc.x >= 0 && npc.x < telaUnica.mapa.largura && npc.y >= 0 && npc.y < telaUnica.mapa.altura);
    assert.notDeepEqual([npc.x, npc.y], [3, 2]);
    assert.notDeepEqual([npc.x, npc.y], [aqui.x, aqui.y]);
  }
  assert.equal(telaUnica.vizinhos(2, 2).length, 6);
  assert.deepEqual(telaUnica.vizinhos(0, 0).map((v) => [v.x, v.y]), [[1, 0], [0, 1]]);
  assert.deepEqual(atual.pontos[1], comNpc.pontos[1]);
  assert.equal(telaUnica.moverNpcs(comNpc, () => 0.99, { chance: 0.1 }), comNpc);
  assert.equal(telaUnica.moverNpcs(comNpc, sempre, { chance: 1, ignorar: ["p1"] }), comNpc);
});

test("a busca remove o dado de Furtividade com o valor exato do d6 e acha o jogador ao perder o último", () => {
  const base = comPersonagem();
  const ponto = (id, tipo) => ({ id, tipo, nome: id, texto: "x", x: 5, y: 5, semente: 1, nivel: 1, resolvido: false });
  const pronto = telaUnica.definirPontos({ ...base, personagem: { ...base.personagem, furtividadeGuardados: [{ lados: 8, valor: 3 }, { lados: 6, valor: 5 }] } },
    [ponto("a", "inimigo"), { ...ponto("b", "npc"), x: 6 }, { ...ponto("c", "loot"), x: 7 }]);
  const rolar = (...d6) => { let i = 0; return () => (d6[i++] - 0.5) / 6; };
  const errou = telaUnica.procurarJogador(pronto, rolar(1, 2));
  assert.equal(errou.estado, pronto);
  assert.equal(errou.achadoPor, null);
  const parcial = telaUnica.procurarJogador(pronto, rolar(3, 1));
  assert.deepEqual(parcial.estado.personagem.furtividadeGuardados, [{ lados: 6, valor: 5 }]);
  assert.equal(parcial.achadoPor, null);
  const achado = telaUnica.procurarJogador(pronto, rolar(3, 5));
  assert.deepEqual(achado.estado.personagem.furtividadeGuardados, []);
  assert.equal(achado.achadoPor.id, "b");
  assert.ok(achado.estado.entradas.at(-1).texto.includes("encontrou você"));
  const semDados = telaUnica.definirPontos(comPersonagem(), pronto.pontos);
  assert.equal(telaUnica.procurarJogador(semDados, rolar(3, 5)).eventos.length, 0);
});

test("vista: narrativa por padrão, exploração e combate só fora da cena", () => {
  assert.equal(telaUnica.escolherVista({}), "narrativa");
  assert.equal(telaUnica.escolherVista({ explorando: true }), "mapa");
  assert.equal(telaUnica.escolherVista({ explorando: true, calabouco: true }), "calabouco");
  assert.equal(telaUnica.escolherVista({ explorando: false, combate: true, calabouco: true }), "combate");
});

test("texto narrado da cena", () => {
  const texto = telaUnica.narrativa({ cena: 2, local: "Raízes", objetivo: "achar a fonte", entradas: [{ texto: "Você chegou" }, { texto: "Ouviu um ruído." }] });
  assert.match(texto, /^Cena 2, Raízes\. Objetivo: achar a fonte\. Você chegou\. Ouviu um ruído\.$/);
  assert.match(telaUnica.narrativa({ cena: 1, entradas: [] }), /Nada aconteceu ainda/);
});
