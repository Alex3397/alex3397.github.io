const test = require("node:test");
const assert = require("node:assert/strict");
const simulacao = require("./simulacao-combate.js");

const ficha = {
  tipo: "Personagem", nome: "Luna",
  dados: {
    identificacao: { nome: "Luna", nivel: "10", classe: "", subclasse: "" },
    atributos: { fisico: "8", mente: "6", emocao: "6" },
    pericias: { luta: "8", bruxaria: "6", pontaria: "4" },
    equipamentos: {
      armas: [{ nome: "Espada", categoria: "Arma", pericia: "Luta", dano: { dados: "1d6", bonus: 4 } }],
      rituais: [{ nome: "Cura", isDano: false, isCura: true, quantidadeDadosCura: 2, tipoDadosCura: "d4", bonusCura: 3 }]
    }
  }
};
const criatura = { tipo: "Criatura", nome: "Vigia", dados: { nivel: 5, atributos: { fisico: 6 }, pericias: { luta: 6 },
  habilidades: [{ nome: "Garras", descricao: "ataque corpo a corpo, 1d8+3 de corte." }, { nome: "Pulso", descricao: "recupera 10 PV uma vez por cena." }] } };
const sempre = (valor) => () => valor;

test("lista ações de armas, rituais, perícias de ataque e habilidades de criaturas", () => {
  assert.deepEqual(simulacao.listarAcoes(ficha).map((a) => a.nome), ["Espada", "Cura"]);
  const acoes = simulacao.listarAcoes(criatura);
  assert.deepEqual(acoes.map((a) => a.nome), ["Garras", "Pulso"]);
  assert.equal(acoes[0].dano, "1d8");
  assert.equal(acoes[0].bonusDano, 3);
  assert.equal(acoes[1].bonusCura, 10);
});

test("lista auras persistentes sem dano ou cura de fichas e criaturas", () => {
  const habilidade = { nome: "Proteção", detalhes: { nome: "Proteção", persistente: true, aura: true,
    bonusArmadura: 2, efeitos: { area: 3 } } };
  for (const fonte of [
    { ...ficha, dados: { ...ficha.dados, habilidades: [habilidade] } },
    { ...criatura, dados: { ...criatura.dados, habilidades: [habilidade] } }
  ]) {
    const aura = simulacao.listarAcoes(fonte).find((acao) => acao.nome === "Proteção");
    assert.ok(aura?.aura);
    assert.equal(aura.area, 3);
    assert.equal(aura.persistente, true);
  }
});

test("condição selecionada substitui a inferência do texto, inclusive ao escolher nenhuma", () => {
  const comCondicao = (condicao) => ({ tipo: "Criatura", dados: { nivel: 1, atributos: {}, pericias: {},
    habilidades: [{ nome: "Olhar", descricao: "Deixa o alvo cego", detalhes: { nome: "Olhar", condicao, isDano: true, quantidadeDadosDano: 1, tipoDados: "d4" } }] } });
  assert.equal(simulacao.listarAcoes(comCondicao("atordoado"))[0].condicao, "atordoado");
  assert.equal(simulacao.listarAcoes(comCondicao(""))[0].condicao, "");
  const legada = comCondicao(undefined);
  delete legada.dados.habilidades[0].detalhes.condicao;
  assert.equal(simulacao.listarAcoes(legada)[0].condicao, "cego");
});

test("condição cadastrada é reconhecida pela simulação sem uma segunda lista fixa", () => {
  const equipamentos = require("./equipamentos-ficha.js");
  equipamentos.condicoes.push(["restrito", "Restrito"]);
  try {
    const fonte = { tipo: "Criatura", dados: { nivel: 1, atributos: {}, pericias: {}, habilidades: [{
      nome: "Olhar", descricao: "Deixa o alvo cego",
      detalhes: { nome: "Olhar", condicao: "restrito", isDano: true, quantidadeDadosDano: 1, tipoDados: "d4" }
    }] } };
    assert.equal(simulacao.listarAcoes(fonte)[0].condicao, "restrito");
  } finally {
    equipamentos.condicoes.pop();
  }
});

test("configurações da IA sobrescrevem os valores antigos de cada invocação", () => {
  const fonte = { tipo: "Criatura", nome: "Arauto", dados: { nivel: 1, atributos: {}, pericias: {},
    habilidades: [
      { nome: "A", detalhes: { invocacao: { modelo: "clone", gatilho: "primeiroDano", equipamentosClone: "todos" } } },
      { nome: "B", detalhes: { invocacao: { modelo: "clone", gatilho: "primeiroDano" } } }
    ],
    ia: { invocacoes: [{ nome: "A", gatilho: "acao", equipamentosClone: "nenhum", habilidadesClone: "nenhuma", morreAoInvocar: true }] }
  } };
  const acoes = simulacao.listarAcoes(fonte);
  const a = acoes.find((x) => x.nome === "A").invocacao;
  assert.equal(a.gatilho, undefined);
  assert.equal(a.equipamentosClone, "nenhum");
  assert.equal(a.habilidadesClone, "nenhuma");
  assert.equal(a.morreAoInvocar, true);
  assert.equal(acoes.find((x) => x.nome === "B").invocacao.gatilho, "primeiroDano");
});

test("sem arma equipada o único ataque é o desarmado, e armas de projétil pedem munição", () => {
  const semArma = { ...ficha, dados: { ...ficha.dados, equipamentos: { ...ficha.dados.equipamentos, armas: [] } } };
  const acoes = simulacao.listarAcoes(semArma).filter((a) => a.tipo === "Ataque");
  assert.deepEqual(acoes.map((a) => a.nome), ["Ataque desarmado"]);
  assert.equal(acoes[0].pericia, "luta");
  const arco = { ...ficha, dados: { ...ficha.dados, equipamentos: { ...ficha.dados.equipamentos, armas: [{ ...ficha.dados.equipamentos.armas[0], nome: "Carabina", categoria: "Arma de projétil", pericia: "Pontaria" }] } } };
  const lista = simulacao.listarAcoes(arco);
  assert.equal(lista.find((a) => a.nome === "Carabina").precisaMunicao, true);
  assert.equal(lista.some((a) => a.nome === "Ataque desarmado"), false);
});

test("ataque com arma soma dados, nível e bônus da arma e rola os dados de dano", () => {
  const espada = simulacao.listarAcoes(ficha).find((a) => a.nome === "Espada");
  const r = simulacao.resolver(ficha, espada, sempre(0.5));
  // Físico 8 (3d8) e Luta 8 (3d8) com 5 em todos os dados: sem crítico.
  assert.equal(r.critico, false);
  assert.equal(r.ataque.total, 5 + 5 + 5 + 5 + 1 + 4);
  assert.deepEqual(r.efeitos, [{ tipo: "dano", valor: r.ataque.total + 4 }]);
  assert.equal(r.dados.filter((d) => d.tipo === "teste").length, 6);
  assert.equal(r.dados.filter((d) => d.tipo === "dano").length, 1);
});

test("condições da ficha afetam testes e dano sem duplicar penalidades do combate", () => {
  const espada = simulacao.listarAcoes(ficha).find((a) => a.nome === "Espada");
  const comCondicoes = { ...ficha, dados: { ...ficha.dados, consequencias: {
    efeitosAplicados: [{ tipo: "abalado", rodadas: 2 }, { tipo: "enfraquecido", rodadas: 2 }]
  } } };
  const base = simulacao.resolver(ficha, espada, sempre(0.5));
  const foraCombate = simulacao.resolver(comCondicoes, espada, sempre(0.5));
  const emCombate = simulacao.resolver({ ...comCondicoes, penalidades: { teste: 1, dano: 2 } }, espada, sempre(0.5));
  assert.equal(foraCombate.teste.total, base.teste.total - 1);
  assert.equal(foraCombate.efeitos[0].valor, base.efeitos[0].valor - 2);
  assert.equal(emCombate.teste.total, foraCombate.teste.total);
  assert.equal(emCombate.efeitos[0].valor, foraCombate.efeitos[0].valor);
  const desconhecida = { ...ficha, dados: { ...ficha.dados, consequencias: {
    efeitosAplicados: [{ tipo: "ausente", rodadas: 1 }]
  } } };
  assert.throws(() => simulacao.resolver(desconhecida, espada, sempre(0.5)), /indisponível/);
});

test("resultados iguais na margem críticos dobram o dano base", () => {
  const espada = simulacao.listarAcoes(ficha).find((a) => a.nome === "Espada");
  const r = simulacao.resolver(ficha, espada, sempre(0.99));
  assert.equal(r.critico, true);
  assert.equal(r.ataque.total, (8 + 8 + 8 + 8 + 1 + 4) * 2);
});

test("testes sem ataque também identificam e aplicam críticos", () => {
  const acao = { nome: "Teste de vigor", tipo: "Teste", atributo: "fisico", pericia: "luta" };
  const resultado = simulacao.resolver(ficha, acao, sempre(0.99));
  assert.equal(resultado.ataque, null);
  assert.equal(resultado.critico, true);
  assert.equal(resultado.teste.total, (resultado.teste.soma + resultado.teste.bonusPasso) * 2);
  assert.ok(resultado.dados.filter((d) => d.tipo === "teste").every((d) => d.critico));
});

test("cura soma os dados, o bônus e o resultado do teste sem causar dano", () => {
  const cura = simulacao.listarAcoes(ficha).find((a) => a.nome === "Cura");
  const r = simulacao.resolver(ficha, cura, sempre(0));
  assert.equal(r.ataque, null);
  assert.deepEqual(r.efeitos.map((e) => e.tipo), ["cura"]);
  // A progressão de classe pode acrescentar bônus fixo ao valor cadastrado.
  assert.ok(r.partes[0].bonus >= 3);
  assert.equal(r.efeitos[0].valor, 2 + r.partes[0].bonus);
});

test("criaturas usam dados de dano e cura descritos nas habilidades", () => {
  const [garras, pulso] = simulacao.listarAcoes(criatura);
  const dano = simulacao.resolver(criatura, garras, sempre(0));
  assert.equal(dano.efeitos[0].tipo, "dano");
  assert.equal(dano.partes[0].total, 1 + 3);
  const cura = simulacao.resolver(criatura, pulso, sempre(0));
  assert.deepEqual(cura.efeitos, [{ tipo: "cura", valor: 10 }]);
});

test("armas e habilidades expõem duração, resistência separada em atributo e perícia e cura de arma", () => {
  const dados = JSON.parse(JSON.stringify(ficha.dados));
  dados.equipamentos.armas[0] = { ...dados.equipamentos.armas[0], quantidadeDadosCura: 1, tipoDadosCura: "d4", bonusCura: 2, duracaoRodadas: 3,
    resistencia: { atributo: "Físico", pericia: "Vigor", dificuldade: 14 } };
  dados.equipamentos.rituais[0].resistencia = { teste: "Disciplina", dificuldade: 10 };
  const [espada, cura] = simulacao.listarAcoes({ ...ficha, dados });
  assert.deepEqual([espada.cura, espada.bonusCura, espada.duracao, espada.resistencia], ["1d4", 2, 3, { atributo: "fisico", pericia: "vigor", dificuldade: 14 }]);
  assert.deepEqual([cura.resistencia.atributo, cura.resistencia.pericia], ["", "disciplina"]);
  const teste = simulacao.resistir(ficha, { atributo: "fisico", pericia: "luta", dificuldade: 1 }, sempre(0.5));
  assert.equal(teste.sucesso, teste.total >= 1);
});

test("interpreta resistências antigas com atributo e perícia explícitos", () => {
  const dados = structuredClone(ficha.dados);
  dados.equipamentos.armas[0].resistencia = { teste: "Emoção + Disciplina", dificuldade: 12 };
  const espada = simulacao.listarAcoes({ ...ficha, dados }).find((acao) => acao.nome === "Espada");
  assert.deepEqual(espada.resistencia, { atributo: "emocao", pericia: "disciplina", dificuldade: 12 });
});

test("efeitos estruturados de armas, rituais e habilidades viram ações de combate", () => {
  const dados = JSON.parse(JSON.stringify(ficha.dados));
  dados.equipamentos.armas[0].efeitos = {
    danoVida: "1d4", area: 3, condicao: "lento", duracao: 2, remove: ["sangrando"],
    negar: { atributo: "mente", pericia: "disciplina", dificuldade: 12 },
    resistir: { atributo: "fisico", pericia: "vigor", dificuldade: 14 }
  };
  dados.equipamentos.rituais[0] = { nome: "Pulso", isDano: false, isCura: false, efeitos: { danoVida: "2d6", area: 4, duracao: 3 },
    tempoAtivacao: 2 };
  dados.habilidades = [{ nome: "Onda", detalhes: { isDano: false, isCura: false, efeitos: { cura: "1d8", area: 2 }, tempoAtivacao: 1 } }];

  const [arma, ritual, habilidade] = simulacao.listarAcoes({ ...ficha, dados });
  assert.equal(arma.dano, "1d6 + 1d4");
  assert.equal(arma.area, 3);
  assert.equal(arma.negacao.dificuldade, 12);
  assert.equal(arma.resistencia.dificuldade, 14);
  assert.equal(arma.duracao, 2);
  assert.equal(ritual.dano, "2d6");
  assert.equal(ritual.tempoAtivacao, 2);
  assert.equal(habilidade.cura, "1d8");
  assert.equal(habilidade.area, 2);
  assert.equal(habilidade.tempoAtivacao, 1);
});

test("habilidade de criatura com detalhes usa alcance, duração e resistência estruturados", () => {
  const criatura = { tipo: "criatura", dados: { nome: "Vigia", nivel: 5, atributos: { fisico: 4, mente: 2, emocao: 2 }, pericias: { luta: 4 },
    habilidades: [{ nome: "Sopro", custo: "", descricao: "causa 3d6 de dano em área curta, com resistência.",
      detalhes: { isDano: true, isCura: false, quantidadeDadosDano: 3, tipoDados: "d6", bonusDano: 2, alcance: 6, duracaoRodadas: 2,
        resistencia: { atributo: "fisico", pericia: "vigor", dificuldade: 15 } } }] } };
  const acao = simulacao.listarAcoes(criatura).find((a) => a.nome === "Sopro");
  assert.equal(acao.dano, "3d6");
  assert.equal(acao.bonusDano, 2);
  assert.equal(acao.alcanceTexto, "6");
  assert.equal(acao.duracao, 2);
  assert.equal(acao.resistencia.dificuldade, 15);
});

test("habilidades de invocação preservam seus parâmetros mesmo sem dano ou cura", () => {
  const invocacao = { modelo: "bestiario", criaturaId: "susurros", quantidade: 2, porResultado: 5, pericia: "disciplina", atributo: "emocao", limiteUsos: 3 };
  const detalhes = { nome: "Gestar", invocacao, bonusPericia: { nome: "Bruxaria", bonus: 0 },
    bonusAtributo: { nome: "Mente", bonus: 0 } };
  const criatura = { tipo: "Criatura", dados: { nome: "Arauto", atributos: { mente: 6 },
    pericias: { bruxaria: 10 }, habilidades: [{ nome: "Gestar", detalhes }] } };
  const acao = simulacao.listarAcoes(criatura).find((item) => item.nome === "Gestar");
  assert.equal(acao.invocacao.quantidade, 1);
  assert.equal(acao.invocacao.limiteUsos, 3);
  assert.equal(acao.invocacao.alcance, 1);
  assert.equal(acao.invocacao.percentualVida, 100);
  assert.equal(acao.pericia, "disciplina");
  assert.equal(acao.atributo, "emocao");
  const ficha = { tipo: "NPC", dados: { identificacao: { nome: "Luna", nivel: "1" }, habilidades: [{ nome: "Gestar", detalhes }] } };
  const acaoNpc = simulacao.listarAcoes(ficha).find((item) => item.nome === "Gestar");
  assert.equal(acaoNpc.invocacao.quantidade, 1);
  assert.equal(acaoNpc.invocacao.limiteUsos, 3);
  assert.equal(acaoNpc.pericia, "disciplina");
  assert.equal(acaoNpc.atributo, "emocao");
  const ritual = { tipo: "NPC", dados: { identificacao: { nome: "Luna", nivel: "1" }, equipamentos: { rituais: [detalhes] } } };
  const acaoRitual = simulacao.listarAcoes(ritual).find((item) => item.nome === "Gestar");
  assert.equal(acaoRitual.invocacao.quantidade, 1);
  assert.equal(acaoRitual.invocacao.limiteUsos, 3);
  assert.equal(acaoRitual.pericia, "disciplina");
});

test("Consagração sepulcral usa a invocação genérica de Nekroklang", () => {
  const criaturas = require("../rpg/bestiario/criaturas.json");
  const dados = criaturas.find((item) => item.id === "arauto-dos-susurros");
  assert.ok(dados);
  const acao = simulacao.listarAcoes({ tipo: "Criatura", dados }).find((item) => item.nome === "Consagração sepulcral");
  assert.equal(acao.invocacao.criaturaId, "nekroklang");
  assert.equal(acao.invocacao.limiteUsos, 1);
  assert.equal(acao.invocacao.quantidade, 1);
});

test("alcance de habilidade só vale como número de casas", () => {
  const com = (alcance) => simulacao.listarAcoes({ tipo: "criatura", dados: { nome: "V", nivel: 1, atributos: { fisico: 1, mente: 1, emocao: 1 }, pericias: {},
    habilidades: [{ nome: "S", custo: "", descricao: "", detalhes: { isDano: true, isCura: false, quantidadeDadosDano: 1, tipoDados: "d6", alcance } }] } }).find((x) => x.nome === "S").alcanceTexto;
  assert.equal(com(0), "0");
  assert.equal(com(500), "100");
  assert.equal(com("longo"), "");
});

test("amedrontado rola um d20 de medo que invalida os dados menores; enfraquecido reduz o dano", () => {
  const meio = () => 0.5;
  const base = { tipo: "Criatura", nome: "Vigia", dados: { nivel: 5, atributos: { fisico: 6 }, pericias: { vigor: 6, luta: 6 } } };
  const teste = { tipo: "Teste", atributo: "fisico", pericia: "vigor", dano: "", bonusDano: 0, cura: "", bonusCura: 0, ataque: false };
  const normal = simulacao.resolver(base, teste, meio);
  assert.equal(normal.medo, null);
  const medroso = simulacao.resolver({ ...base, penalidades: { medo: true, dano: 0 } }, teste, meio);
  assert.equal(medroso.medo.valor, 11);
  assert.ok(medroso.medo.invalidados > 0);
  assert.ok(medroso.teste.total < normal.teste.total);
  assert.ok(medroso.dados.some((d) => d.tipo === "medo" && d.lados === 20));
  const golpe = { tipo: "Habilidade", atributo: "fisico", pericia: "luta", dano: "1d6", bonusDano: 5, ataque: true };
  const forte = simulacao.resolver(base, golpe, meio).efeitos[0].valor;
  const fraco = simulacao.resolver({ ...base, penalidades: { medo: false, dano: 2 } }, golpe, meio).efeitos[0].valor;
  assert.equal(fraco, forte - 2);
});

test("resistência de personagem amedrontado preserva o dado de medo no resultado", () => {
  const fonte = { ...ficha, penalidades: { medo: true } };
  const r = simulacao.resistir(fonte, { atributo: "fisico", pericia: "luta", dificuldade: 12 }, () => 0.5);
  assert.equal(r.medo.valor, 11);
  assert.ok(r.medo.invalidados > 0);
});

test("vantagem soma um dado ao maior tipo e desvantagem retira dados, como o controle da ficha", () => {
  const espada = simulacao.listarAcoes(ficha).find((a) => a.nome === "Espada");
  const testes = (ajuste) => simulacao.resolver(ficha, { ...espada, ajusteDados: ajuste }, sempre(0.5)).dados.filter((d) => d.tipo === "teste").length;
  assert.deepEqual([testes(0), testes(2), testes(-1), testes(-99)], [6, 8, 5, 2]);
});

test("Furtividade guardada soma ao teste e ao dano só em ataques, sem dobrar", () => {
  const espada = simulacao.listarAcoes(ficha).find((a) => a.nome === "Espada");
  const furtivos = [{ lados: 6, valor: 3 }, { lados: 8, valor: 4 }];
  const base = simulacao.resolver(ficha, espada, sempre(0.5));
  const com = simulacao.resolver(ficha, { ...espada, furtivos }, sempre(0.5));
  assert.equal(com.bonusFurtivo, 7);
  assert.equal(com.teste.total, base.teste.total + 7);
  assert.equal(com.efeitos[0].valor, base.efeitos[0].valor + 7);
  const teste = simulacao.resolver(ficha, { tipo: "Teste", pericia: "luta", ataque: true, furtivos }, sempre(0.5));
  assert.deepEqual([teste.bonusFurtivo, teste.furtivos], [0, []]);
});

test("só arma com a propriedade Vampírica carrega a porcentagem de roubo de vida", () => {
  const com = { ...ficha, dados: { ...ficha.dados, equipamentos: { armas: [
    { nome: "Presa", pericia: "Luta", dano: { dados: "1d6", bonus: 0 }, propriedades: ["Vampírica"], porcentagemRouboVida: 25 },
    { nome: "Faca", pericia: "Luta", dano: { dados: "1d6", bonus: 0 }, propriedades: [], porcentagemRouboVida: 25 }] } } };
  const acoes = simulacao.listarAcoes(com);
  assert.deepEqual(acoes.filter((a) => a.tipo === "Arma").map((a) => a.rouboVida), [25, 0]);
});

test("passosDado rebaixa o dado sem mudar a quantidade e para em d2", () => {
  const fonte = { tipo: "Criatura", nome: "X", dados: { nivel: 1, atributos: { fisico: 20 }, pericias: { luta: 20 } } };
  const acao = { pericia: "luta", atributo: "fisico" };
  const normal = simulacao.resolver(fonte, acao, () => 0.5).grupos[0];
  const cinco = simulacao.resolver({ ...fonte, penalidades: { passosDado: 5 } }, acao, () => 0.5).grupos[0];
  const muitos = simulacao.resolver({ ...fonte, penalidades: { passosDado: 30 } }, acao, () => 0.5).grupos[0];
  assert.equal(normal.lados, 20);
  assert.equal(cinco.lados, 10);
  assert.equal(cinco.dados.length, normal.dados.length);
  assert.equal(muitos.lados, 2);
});
