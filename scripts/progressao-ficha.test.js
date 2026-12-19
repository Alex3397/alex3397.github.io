const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const progressao = require("./progressao-ficha.js");

test("a aura é quase invisível até o nível 5 e cresce até atingir o máximo no nível 100", () => {
  const intensidades = Array.from({ length: 100 }, (_, indice) => progressao.intensidadeAura(indice + 1));
  assert.ok(intensidades[0] > 0);
  assert.ok(intensidades[4] <= 0.03);
  assert.ok(intensidades[14] >= 0.15 && intensidades[14] <= 0.17);
  assert.equal(intensidades[99], 1);
  assert.equal(progressao.intensidadeAura(200), 1);
  for (let i = 1; i < intensidades.length; i += 1) {
    assert.ok(intensidades[i] > intensidades[i - 1]);
  }
  assert.throws(() => progressao.intensidadeAura(0), /nível/i);
});

test("atualiza indicadores somente para alterações dos recursos e acompanha a ocultação de NPC", () => {
  let leituras = 0;
  const campo = (valor) => ({
    get value() { leituras += 1; return valor; },
    set value(novo) { valor = novo; },
    classList: { contains: () => false }
  });
  const campos = {
    "vida-atual": campo("10"), "vida-maxima": campo("20"),
    "determinacao-atual": campo("20"), "determinacao-maxima": campo("20")
  };
  let entrada;
  let mudancaClasse;
  let npcOculto = false;
  const formulario = {
    dataset: {},
    querySelector: (seletor) => campos[seletor.match(/name="([^"]+)"/)[1]],
    addEventListener: (tipo, funcao) => { if (tipo === "input") entrada = funcao; }
  };
  const contexto = vm.createContext({
    module: { exports: {} },
    document: { body: { classList: { contains: () => npcOculto } } },
    MutationObserver: class {
      constructor(funcao) { mudancaClasse = funcao; }
      observe() {}
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "progressao-ficha.js"), "utf8"), contexto);
  contexto.criarIndicadoresEstado(formulario);
  assert.equal(formulario.dataset.estadoVida, "ferido");
  leituras = 0;
  entrada({ target: {} });
  assert.equal(leituras, 0);
  campos["vida-atual"].value = "5";
  entrada({ target: campos["vida-atual"] });
  assert.equal(formulario.dataset.estadoVida, "baixo");
  assert.equal("sangueRetrato" in formulario.dataset, false);
  campos["vida-atual"].value = "4";
  entrada({ target: campos["vida-atual"] });
  assert.equal("sangueRetrato" in formulario.dataset, true);
  assert.equal("vidaExtrema" in formulario.dataset, false);
  campos["vida-atual"].value = "0.5";
  entrada({ target: campos["vida-atual"] });
  assert.equal("vidaExtrema" in formulario.dataset, true);
  campos["vida-atual"].value = "4";
  entrada({ target: campos["vida-atual"] });
  assert.equal("vidaExtrema" in formulario.dataset, false);
  campos["determinacao-atual"].value = "10";
  entrada({ target: campos["determinacao-atual"] });
  assert.equal(formulario.dataset.estadoSanidade, "ferido");
  campos["determinacao-atual"].value = "5";
  entrada({ target: campos["determinacao-atual"] });
  assert.equal(formulario.dataset.estadoSanidade, "baixo");
  campos["determinacao-atual"].value = "1";
  entrada({ target: campos["determinacao-atual"] });
  assert.equal(formulario.dataset.estadoSanidade, "critico");
  campos["determinacao-atual"].value = "0";
  entrada({ target: campos["determinacao-atual"] });
  assert.equal(formulario.dataset.estadoSanidade, "colapso");
  assert.equal(formulario.dataset.estadoVida, "baixo");
  npcOculto = true;
  mudancaClasse();
  assert.equal(formulario.dataset.estadoVida, undefined);
  assert.equal(formulario.dataset.estadoSanidade, undefined);
  assert.equal("sangueRetrato" in formulario.dataset, false);
  npcOculto = false;
  mudancaClasse();
  assert.equal(formulario.dataset.estadoVida, "baixo");
  assert.equal(formulario.dataset.estadoSanidade, "colapso");
  assert.equal("sangueRetrato" in formulario.dataset, true);
  campos["determinacao-atual"].value = "20";
  entrada({ target: campos["determinacao-atual"] });
  assert.equal(formulario.dataset.estadoSanidade, undefined);
  assert.equal(formulario.dataset.estadoVida, "baixo");
});

test("soma o teste uma vez ao efeito da habilidade após o crítico dos dados", () => {
  const dados = progressao.calcularDadosDano(1, [{ lados: 6, valor: 6 }, { lados: 6, valor: 6 }]);
  assert.equal(dados.total, 24);
  assert.equal(progressao.calcularEfeitoHabilidade(dados.total, 3, 10), 37);
  assert.equal(progressao.calcularEfeitoHabilidade(dados.total, 3), 27);
  assert.throws(() => progressao.calcularEfeitoHabilidade(4, 0, -1), /inválidos/);
});

test("classifica vida nos limites de ferido, baixo e crítico", () => {
  for (const [atual, maximo, estado] of [[51, 100, null], [50, 100, "ferido"], [26, 100, "ferido"],
    [25, 100, "baixo"], [1, 100, "baixo"], [0, 100, "critico"], ["", 100, null],
    [1, 0, null], [-1, 100, null], [101, 100, null]]) {
    assert.equal(progressao.estadoRecurso(atual, maximo), estado);
  }
});

test("classifica sanidade em um ponto e zero sem alterar a validação de recursos", () => {
  for (const [atual, maximo, estado] of [[2, 100, "baixo"], [1, 100, "critico"], [1, 1, "critico"],
    [0, 100, "colapso"], [1, 0, null], [1, "", null], [1, "Infinity", null], ["", 100, null]]) {
    assert.equal(progressao.estadoSanidade(atual, maximo), estado);
  }
});

const atributos = { fisico: "4", mente: "4", emocao: "4" };
const nomesPericias = [
  "acrobacia", "animais", "aptidao", "atletismo", "bruxaria", "carisma", "crime", "disciplina", "enganacao", "furtividade",
  "inspecionar", "intimidar", "intuicao", "luta", "medicina", "metalurgia", "percepcao", "pontaria", "sobrevivencia", "vigor"
];
const pericias = Object.fromEntries(nomesPericias.map((nome) => [nome, "4"]));

test("calcula a quantidade de dados de cada passo da escala", () => {
  const quantidades = [2, 2, 3, 3, 4, 4, 5, 5, 6];
  quantidades.forEach((quantidade, indice) => {
    assert.equal(progressao.quantidadeDados((indice + 2) * 2), quantidade);
  });
  assert.throws(() => progressao.quantidadeDados(3), /par entre 4 e 20/);
  assert.throws(() => progressao.quantidadeDados(22), /par entre 4 e 20/);
});

test("aplica o bônus de cada passo apenas uma vez", () => {
  const bonus = [1, 2, 2, 3, 3, 4, 4, 5, 6];
  bonus.forEach((esperado, indice) => {
    const lados = (indice + 2) * 2;
    const dados = Array.from({ length: progressao.quantidadeDados(lados) }, () => ({ lados, valor: 1 }));
    const resultado = progressao.calcularRolagem(1, dados);
    assert.equal(resultado.bonus, esperado);
    assert.equal(resultado.total, Math.min(2, dados.length) + esperado);
  });
});

test("soma a quantidade de maiores dados para cada faixa, inclusive depois do nível 59", () => {
  const dados = [1, 6, 3, 5, 2, 4].map((valor) => ({ lados: 6, valor }));
  // Testa os dois lados de cada faixa e o limite máximo para detectar mudanças acidentais na regra.
  const casos = [
    [1, 2], [9, 2], [10, 2], [19, 2], [20, 2], [29, 2],
    [30, 3], [39, 3], [40, 4], [49, 4], [50, 5], [59, 5], [60, 5], [100, 5]
  ];
  casos.forEach(([nivel, quantidade]) => {
    const resultado = progressao.calcularRolagem(nivel, dados);
    assert.equal(resultado.indices.length, quantidade);
    assert.equal(resultado.soma, [6, 5, 4, 3, 2].slice(0, quantidade).reduce((a, b) => a + b, 0));
    assert.equal(resultado.total, resultado.soma + 2);
  });
});

test("soma os dois maiores resultados empatados no nível inicial e aplica o bônus uma vez", () => {
  const dados = [
    { lados: 12, valor: 12 }, { lados: 12, valor: 12 }, { lados: 12, valor: 5 },
    { lados: 12, valor: 1 }, { lados: 14, valor: 1 }
  ];
  assert.deepEqual(progressao.calcularRolagem(1, dados), { indices: [0, 1], soma: 24, bonus: 4, total: 28 });
  assert.deepEqual(progressao.calcularRolagem(1, dados, true), { indices: [0, 1], soma: 24, bonus: 4, total: 56 });
  assert.deepEqual(progressao.calcularRolagem(1, [{ lados: 4, valor: 4 }]), {
    indices: [0], soma: 4, bonus: 1, total: 5
  });
});

test("combina dados de passos diferentes, preserva empates e limita a soma aos dados disponíveis", () => {
  const dados = [
    { lados: 20, valor: 1 }, { lados: 6, valor: 6 }, { lados: 8, valor: 6 }, { lados: 4, valor: 3 }
  ];
  assert.deepEqual(progressao.calcularRolagem(10, dados), { indices: [1, 2], soma: 12, bonus: 6, total: 18 });
  assert.deepEqual(progressao.calcularRolagem(50, [{ lados: 4, valor: 4 }]), {
    indices: [0], soma: 4, bonus: 1, total: 5
  });
  assert.throws(() => progressao.calcularRolagem(0, dados), /nível/i);
  assert.throws(() => progressao.calcularRolagem(1, []), /inválidos/);
  assert.throws(() => progressao.calcularRolagem(1, [{ lados: 6, valor: 7 }]), /inválidos/);
});

test("calcula o dano com os dois maiores dados de cada grupo e os bônus da arma e do nível", () => {
  const grupos = [
    [7, 5, 2].map((valor) => ({ lados: 8, valor })),
    [11, 9, 4, 3].map((valor) => ({ lados: 12, valor }))
  ];
  assert.deepEqual(progressao.calcularDano(10, grupos, 4), {
    maiores: [[0, 1], [0, 1]], somaDados: 32, bonusNivel: 1, bonusEquipamento: 4,
    criticos: [], danoBase: 37, total: 37
  });
  const dadoMinimo = progressao.calcularDano(60, [[{ lados: 4, valor: 4 }]], 0);
  assert.equal(dadoMinimo.total, 10);
  assert.deepEqual(dadoMinimo.maiores, [[0]]);
  assert.throws(() => progressao.calcularDano(1, grupos, -1), /bônus/i);
});

test("identifica críticos por tipo de dado e dobra o dano total", () => {
  const grupo = (lados, valores) => valores.map((valor) => ({ lados, valor }));
  const fisico = grupo(8, [7, 7, 2]);
  const luta = grupo(12, [11, 9, 4, 3]);
  const critico = progressao.calcularDano(10, [fisico, luta], 4);
  assert.deepEqual(critico.criticos, [{ grupo: 0, indices: [0, 1] }]);
  assert.equal(critico.danoBase, 39);
  assert.equal(critico.total, 78);
  assert.equal(progressao.calcularDano(1, [fisico], 0).total, 28);
  assert.equal(progressao.calcularDano(49, [fisico], 0).criticos.length, 1);
  assert.equal(progressao.calcularDano(50, [fisico], 0).criticos.length, 0);
  assert.equal(progressao.calcularDano(60, [grupo(20, [18, 18, 18])], 0).criticos.length, 1);
  assert.equal(progressao.calcularDano(10, [grupo(20, [17, 17])], 0).criticos.length, 0);
  assert.deepEqual(progressao.calcularDano(10, [grupo(8, [7]), grupo(8, [7])], 0).criticos,
    [{ grupo: 0, indices: [0] }, { grupo: 1, indices: [0] }]);
  assert.equal(progressao.calcularDano(50, [grupo(8, [7, 7]), grupo(8, [7])], 0).criticos.length, 2);
  assert.equal(progressao.calcularDano(10, [grupo(20, [18]), grupo(18, [18])], 0).criticos.length, 0);
  assert.equal(progressao.calcularDano(10, [grupo(8, [8, 7])], 0).criticos.length, 0);
  assert.equal(progressao.calcularDano(10, [grupo(2, [2, 2])], 0).criticos.length, 0);
});

test("identifica críticos dos dados de dano separadamente e respeita a faixa de nível", () => {
  const dados = [{ lados: 6, valor: 6 }, { lados: 6, valor: 6 }, { lados: 8, valor: 7 }];
  assert.deepEqual(progressao.identificarCriticos(49, [dados]), [{ grupo: 0, indices: [0, 1] }]);
  assert.deepEqual(progressao.identificarCriticos(50, [dados]), []);
  assert.deepEqual(progressao.identificarCriticos(50, [[...dados, { lados: 6, valor: 6 }]]),
    [{ grupo: 0, indices: [0, 1, 3] }]);
  assert.deepEqual(progressao.identificarCriticos(1, [[{ lados: 6, valor: 6 }, { lados: 8, valor: 6 }]]), []);
  assert.deepEqual(progressao.identificarCriticos(1, [[]]), []);
  assert.deepEqual(progressao.calcularDadosDano(49, dados), { criticos: [0, 1], soma: 19, total: 38 });
  assert.deepEqual(progressao.calcularDadosDano(50, dados), { criticos: [], soma: 19, total: 19 });
  assert.deepEqual(progressao.calcularDadosDano(1, []), { criticos: [], soma: 0, total: 0 });
});

test("calcula pontos iniciais, marcos e limites de progressão", () => {
  assert.deepEqual(progressao.analisar(1, atributos, pericias).atributos, { total: 5, gastos: 0, restantes: 5 });
  assert.equal(progressao.analisar(1, atributos, pericias).pericias.restantes, 10);
  assert.equal(progressao.analisar(2, atributos, pericias).pericias.total, 12);
  assert.equal(progressao.analisar(3, atributos, pericias).atributos.total, 6);
  assert.equal(progressao.analisar(50, atributos, pericias).pericias.total, 108);
  assert.equal(progressao.analisar(50, atributos, pericias).atributos.total, 21);
  assert.equal(progressao.analisar(61, atributos, pericias).atributos.total, 25);
  assert.equal(progressao.analisar(69, atributos, pericias).atributos.total, 27);
  assert.equal(progressao.analisar(100, atributos, pericias).pericias.total, 180);
  assert.equal(progressao.analisar(100, atributos, pericias).atributos.total, 27);
});

test("identifica excesso de pontos e limite de perícia no nível 1", () => {
  const analise = progressao.analisar(1, { ...atributos, fisico: "16" }, { ...pericias, bruxaria: "12" });
  assert.equal(analise.atributos.restantes, -1);
  assert.deepEqual(analise.periciasAcimaDoLimite, ["bruxaria"]);
  assert.equal(analise.irregular, true);
  assert.equal(progressao.analisar(2, atributos, { ...pericias, bruxaria: "12" }).irregular, false);
  assert.throws(() => progressao.analisar(0, atributos, pericias), /nível/i);
  assert.throws(() => progressao.analisar(1, atributos, { ...pericias, bruxaria: "3" }), /pares/);
});

test("atualiza somente o nível local com o valor válido do repositório", () => {
  const ficha = {
    identificacao: { nome: "Heroína", nivel: "9", classe: "Guerreira" },
    atributos: { fisico: "8" },
    recursos: { "vida-atual": "3", "vida-maxima": "20" },
    retrato: "imagem"
  };
  const atualizada = progressao.comNivel(ficha, "10");
  assert.deepEqual(atualizada, { ...ficha, identificacao: { ...ficha.identificacao, nivel: "10" } });
  assert.equal(ficha.identificacao.nivel, "9");
  assert.throws(() => progressao.comNivel(ficha, "0"), /nível/i);
});

test("recalcula vida e sanidade nos marcos de nível", () => {
  assert.deepEqual(progressao.calcularRecursos(1, atributos, pericias), { vida: 28, determinacao: 32 });
  assert.deepEqual(progressao.calcularRecursos(9, atributos, pericias), { vida: 28, determinacao: 32 });
  assert.deepEqual(progressao.calcularRecursos(10, atributos, pericias), { vida: 40, determinacao: 44 });
  assert.deepEqual(progressao.calcularRecursos(20, atributos, pericias), { vida: 52, determinacao: 56 });
  assert.deepEqual(progressao.calcularRecursos(1, { fisico: "8", mente: "12", emocao: "12" }, {
    ...pericias, vigor: "14", sobrevivencia: "14", disciplina: "8"
  }), { vida: 80, determinacao: 88 });
  const maximos = Object.fromEntries(nomesPericias.map((nome) => [nome, "20"]));
  assert.deepEqual(progressao.calcularRecursos(50, { fisico: "20", mente: "20", emocao: "20" }, maximos), {
    vida: 440, determinacao: 460
  });
});

test("preserva dano ao mudar o máximo e inicializa recurso vazio", () => {
  assert.equal(progressao.ajustarAtual("5", "14", 20), 11);
  assert.equal(progressao.ajustarAtual("5", "14", 8), 0);
  assert.equal(progressao.ajustarAtual("", "", 14), 14);
  assert.equal(progressao.ajustarAtual("7", "", 14), 7);
  assert.throws(() => progressao.ajustarAtual("-1", "14", 20), /inválido/);
});

test("aplica dano e cura ao recurso dentro dos limites, rejeitando valores inválidos", () => {
  assert.equal(progressao.aplicarEfeitoRecurso("7", "10", 4, "dano"), 3);
  assert.equal(progressao.aplicarEfeitoRecurso("3", "10", 9, "dano"), 0);
  assert.equal(progressao.aplicarEfeitoRecurso("7", "10", 2, "cura"), 9);
  assert.equal(progressao.aplicarEfeitoRecurso("7", "10", 5, "cura"), 10);
  for (const [atual, maximo] of [["", "10"], ["5", ""], ["11", "10"], ["-1", "10"]]) {
    assert.throws(() => progressao.aplicarEfeitoRecurso(atual, maximo, 1, "dano"), /válidos/);
  }
  assert.throws(() => progressao.aplicarEfeitoRecurso("5", "10", 1, "outro"), /inválido/);
});

test("abre o painel para pontos ou ajustes e fecha ao concluir a distribuição", () => {
  const situacao = (atributos, pericias, irregular = false) => ({
    atributos: { restantes: atributos },
    pericias: { restantes: pericias },
    irregular
  });
  assert.equal(progressao.estadoPainel(situacao(0, 0), null, true).aberto, false);
  assert.equal(progressao.estadoPainel(situacao(1, 0), null, false).aberto, true);
  assert.equal(progressao.estadoPainel(situacao(0, 1), null, false).aberto, true);
  assert.equal(progressao.estadoPainel(situacao(-1, 0, true), null, false).aberto, true);
  const pontos = progressao.estadoPainel(situacao(0, 2), null, false);
  assert.equal(progressao.estadoPainel(situacao(0, 1), pontos, false).aberto, false);
  assert.equal(progressao.estadoPainel(situacao(0, 3), pontos, false).aberto, true);
  assert.equal(progressao.estadoPainel(situacao(0, 0), pontos, true).aberto, false);
  const semPontos = progressao.estadoPainel(situacao(0, 0), null, false);
  assert.equal(progressao.estadoPainel(situacao(0, 0), semPontos, true).aberto, true);
});

test("diminui nível com backup e permite corrigir pontos excedentes manualmente", async () => {
  function elemento() {
    const eventos = {};
    return {
      eventos, dataset: {}, classList: { toggle() {} }, hidden: false,
      addEventListener(tipo, funcao) { eventos[tipo] = funcao; },
      setAttribute() {}, append() {}, replaceChildren() {}, scrollIntoView() {}
    };
  }
  const nomes = [".resumo-progressao", ".aviso-progressao", ".subir-nivel", ".diminuir-nivel",
    ".redistribuir-pontos", ".selecionar-backup", ".baixar-backup-progressao", ".grupo-backup-progressao"];
  const partes = Object.fromEntries(nomes.map((nome) => [nome, elemento()]));
  const painel = { ...elemento(), open: true, querySelector: (nome) => partes[nome] };
  const nivel = { ...elemento(), value: "2" };
  const atributosTeste = { ...atributos };
  const periciasTeste = { ...pericias, acrobacia: "16", animais: "16", aptidao: "16", atletismo: "16" };
  const campos = [...Object.entries(atributosTeste), ...Object.entries(periciasTeste)].map(([name, value]) => {
    const controle = elemento();
    const linha = { append() {}, querySelector: () => controle, classList: { toggle() {} } };
    return {
      ...elemento(), name, value, tagName: "INPUT",
      getAttribute: () => `Valor de ${name}`,
      closest: (seletor) => seletor === ".grade-atributos" ? name in atributosTeste : linha
    };
  });
  const formulario = {
    inert: false,
    style: { setProperty(nome, valor) { this[nome] = Number(valor); } },
    querySelector: () => nivel,
    querySelectorAll: () => campos
  };
  const salvos = new Map();
  const storage = {
    async ler(id) { return salvos.get(id); },
    async salvar(id, valor) { salvos.set(id, valor); },
    async adicionarBackup(id, backup) {
      const lista = [...(salvos.get(`backups-progressao:${id}`) || []), backup];
      salvos.set(`backups-progressao:${id}`, lista);
      return lista;
    }
  };
  const contexto = vm.createContext({
    module: { exports: {} },
    document: { querySelector: () => painel, createElement: elemento },
    armazenamentoFichas: storage, confirm: () => true
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "progressao-ficha.js"), "utf8"), contexto);
  const ficha = { identificacao: { nome: "NPC", nivel: "2" }, atributos: atributosTeste, pericias: periciasTeste };
  let salvamentos = 0;
  const interfaceProgressao = contexto.criarInterfaceProgressao({
    formulario, chave: "npc", coletarDados: () => ficha,
    atualizarDado() {}, atualizarRecursos() {}, mostrarStatus(m) { throw new Error(m); },
    agendarSalvamento() { salvamentos += 1; }
  });
  await interfaceProgressao.preparar(ficha);
  interfaceProgressao.habilitar();
  assert.equal(formulario.style["--intensidade-aura"], progressao.intensidadeAura(2));
  await partes[".diminuir-nivel"].eventos.click();
  assert.equal(nivel.value, 1);
  assert.equal(formulario.style["--intensidade-aura"], progressao.intensidadeAura(1));
  assert.match(partes[".resumo-progressao"].textContent, /Perícias: reduza 14/);
  assert.equal(partes[".diminuir-nivel"].disabled, true);
  assert.equal(salvos.get("nivel-manual:npc"), 1);
  assert.equal(salvos.get("backups-progressao:npc")[0].ficha.identificacao.nivel, "2");
  assert.equal(salvamentos, 1);
  partes[".subir-nivel"].eventos.click();
  assert.equal(formulario.style["--intensidade-aura"], progressao.intensidadeAura(2));
});
