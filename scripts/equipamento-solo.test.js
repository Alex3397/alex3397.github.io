const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const equipamentoSolo = require("./equipamento-solo.js");
const solo = require("./solo.js");
const simulacao = require("./simulacao-combate.js");

const ler = (pasta, prefixo) => {
  const dir = path.join(__dirname, "..", "rpg", pasta);
  return JSON.parse(fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((a) => a.startsWith(prefixo))), "utf8"));
};

test("armadura soma a redução de dano das peças equipadas e das habilidades persistentes ativas", () => {
  const dados = ler("personagens", "ficha-brock");
  const resumo = equipamentoSolo.armadura(dados);
  assert.equal(resumo.protecao, true);
  assert.equal(resumo.defesa, resumo.pecas.reduce((s, p) => s + p.reducaoDano, 0) + (resumo.colete?.reducaoDano || 0));
  const poder = equipamentoSolo.persistentes(dados).find((p) => p.bonusArmadura > 0);
  assert.ok(poder);
  assert.equal(equipamentoSolo.armadura(dados, [poder.nome]).defesa, resumo.defesa + poder.bonusArmadura);
});

test("efeitos estruturados das armaduras equipadas são exportados como respostas de combate", () => {
  const dados = ler("personagens", "ficha-brock");
  const indice = Object.values(dados.equipamentos.armadurasEquipadas).find((valor) => valor !== null);
  assert.notEqual(indice, undefined);
  dados.equipamentos.armaduras[indice].efeitos = {
    danoVida: "1d4", danoSanidade: "", cura: "", curaSanidade: "", area: 2, condicao: "abalado", duracao: 2,
    remove: ["envenenado"], negar: { atributo: "mente", pericia: "disciplina", dificuldade: 8 },
    resistir: { atributo: "", pericia: "", dificuldade: 0 }
  };
  const resposta = equipamentoSolo.efeitosArmadura(dados).efeitos[0];
  assert.equal(resposta.tipo, "Armadura");
  assert.equal(resposta.dano, "1d4");
  assert.equal(resposta.duracao, 0);
  assert.equal(resposta.duracaoCondicao, 2);
  assert.equal(resposta.area, 2);
  assert.equal(resposta.condicao, "abalado");
  assert.deepEqual(resposta.remove, ["envenenado"]);
  assert.deepEqual(resposta.negacao, { atributo: "mente", pericia: "disciplina", dificuldade: 8 });
});

test("sem proteção equipada a defesa vem do valor da ficha", () => {
  const dados = { equipamentos: { armaduras: [], armadurasEquipadas: { cabeca: null, tronco: null, pernas: null } }, recursos: { defesa: "12" } };
  assert.equal(equipamentoSolo.armadura(dados).defesa, 12);
});

test("ações agrupam armas, rituais e habilidades (sem ataques genéricos) e leem o custo em PD", () => {
  const dados = ler("npcs", "ficha-k-len");
  const acoes = equipamentoSolo.acoes({ id: "x", nome: "K", dados, tipo: "NPC" });
  const grupos = new Set(acoes.map((a) => a.grupo));
  assert.ok(grupos.has("Armas") && !grupos.has("Ataques"));
  assert.equal(equipamentoSolo.custoPD({ custo: "12 PD" }), 12);
  assert.equal(equipamentoSolo.custoPD({}), 0);
  const arma = acoes.find((a) => a.grupo === "Armas");
  const resolucao = simulacao.resolver({ id: "x", nome: "K", dados, tipo: "NPC" }, arma, () => 0.5);
  assert.ok(resolucao.efeitos.some((e) => e.tipo === "dano"));
});

test("mochila, colete e bolsos listam itens e descontam os usados", () => {
  const dados = { inventario: {
    mochila: { itens: [{ item: { nome: "Componentes" }, quantidade: 5 }] },
    rig: { itens: [{ item: { nome: "Corda" }, quantidade: 1 }] },
    bolsos: { itens: [{ item: { nome: "Chave" }, quantidade: 1 }] }
  } };
  const lista = equipamentoSolo.containers(dados);
  assert.deepEqual(lista.map((c) => c.id), ["mochila", "rig", "bolsos"]);
  const mochila = lista.find((c) => c.id === "mochila");
  const componentes = mochila.itens.find((i) => i.total > 1);
  assert.ok(componentes);
  const restante = equipamentoSolo.containers(dados, { [componentes.chave]: 2 }).find((c) => c.id === "mochila")
    .itens.find((i) => i.chave === componentes.chave);
  assert.equal(restante.quantidade, componentes.total - 2);
});

test("estado: dano reduzido pela armadura, cura limitada, PD e itens", () => {
  const dados = ler("personagens", "ficha-brock");
  let e = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem("l:1", dados));
  const antes = e.personagem.vida;
  const dano = solo.receberDano(e, 30, 20);
  assert.equal(dano.efetivo, 10);
  assert.equal(dano.estado.personagem.vida, antes - 10);
  assert.equal(solo.receberDano(e, 5, 20).efetivo, 0);
  assert.equal(solo.receberCura(dano.estado, 999).estado.personagem.vida, e.personagem.vidaMaxima);
  assert.throws(() => solo.gastarDeterminacao(e, e.personagem.determinacao + 1));
  assert.equal(solo.gastarDeterminacao(e, 2).personagem.determinacao, e.personagem.determinacao - 2);
  assert.deepEqual(solo.alternarAtivo(solo.alternarAtivo(e, "A"), "A").ativos, []);
  assert.throws(() => solo.usarItem(solo.usarItem(e, "m:i", 1), "m:i", 1));
  assert.throws(() => solo.receberDano(solo.novoEstado(), 1));
});

test("peso, volume e armadura reduzem os dados do teste e armadura leve soma bônus", () => {
  const dados = ler("personagens", "ficha-brock");
  const pesada = structuredClone(dados);
  pesada.equipamentos.armaduras.forEach((a) => { a.categoriaPeso = "pesada"; });
  const leve = structuredClone(dados);
  leve.equipamentos.armaduras.forEach((a) => { a.categoriaPeso = "leve"; a.bonusPericias = 3; });
  const fonte = (d) => ({ tipo: "Ficha", nome: "T", dados: d });
  const acao = { pericia: "furtividade", atributo: "" };
  const base = equipamentoSolo.ajustar(fonte({ ...dados, inventario: { ...dados.inventario } }), acao);
  const aj = (d) => equipamentoSolo.ajustar(fonte(d), acao);
  assert.ok(aj(pesada).fonte.dados.dataLados.furtividade <= base.fonte.dados.dataLados.furtividade);
  assert.equal(aj(leve).acao.bonusTestePericia, equipamentoSolo.carga(leve).bonusPericias);
  assert.ok(equipamentoSolo.carga(pesada).passosArmadura >= 1);
  assert.equal(equipamentoSolo.ajustar({ tipo: "Criatura", dados: {} }, acao).acao, acao);
});

test("bônus de armadura de habilidade persistente acompanha a progressão de classe e nível", () => {
  const classes = require("./progressao-classes.js");
  const dados = ler("personagens", "ficha-brock");
  const poder = equipamentoSolo.persistentes(dados).find((p) => p.bonusArmadura > 0);
  const detalhes = [...(dados.equipamentos.rituais || []), ...(dados.habilidades || []).map((h) => h.detalhes).filter(Boolean)].find((d) => d.nome === poder.nome);
  const id = dados.identificacao;
  const esperado = classes.habilidade(poder.nome, id.classe, id.subclasse, Number(id.nivel) || 1, { ...detalhes }).bonusArmadura;
  assert.equal(poder.bonusArmadura, Math.max(0, Math.trunc(Number(esperado))));
});

test("habilidades persistentes ativas somam bônus de perícia, atributo, dano e cura à ação certa", () => {
  const dados = { identificacao: { nivel: "1" }, equipamentos: { rituais: [{ nome: "Fúria", persistente: true, custo: 3, isDano: true, bonusDano: 2,
    bonusPericia: { nome: "Luta", bonus: 3 }, bonusAtributo: { nome: "Físico", bonus: 1 } }] } };
  assert.equal(equipamentoSolo.persistentes(dados)[0].custo, 3);
  const luta = { nome: "Soco", pericia: "luta", atributo: "fisico", ataque: true };
  assert.deepEqual(equipamentoSolo.bonusAtivos(dados, ["Fúria"], luta), { bonusTestePericia: 3, bonusTesteAtributo: 1, bonusDano: 0, bonusCura: 0, poderesDano: [{ nome: "Fúria", dano: "", bonusDano: 2 }] });
  assert.deepEqual(equipamentoSolo.bonusAtivos(dados, [], luta), { bonusTestePericia: 0, bonusTesteAtributo: 0, bonusDano: 0, bonusCura: 0, poderesDano: [] });
  assert.equal(equipamentoSolo.bonusAtivos(dados, ["Fúria"], { nome: "Tiro", pericia: "pontaria", atributo: "mente", ataque: true }).bonusTestePericia, 0);
});

test("persistente ativa de criatura modifica a ação sem modificar seus dados", () => {
  const dados = { nivel: 1, habilidades: [{ nome: "Fúria", detalhes: { nome: "Fúria", persistente: true,
    bonusPericia: { nome: "Luta", bonus: 3 }, bonusAtributo: { nome: "Físico", bonus: 1 } } }] };
  const acao = { nome: "Soco", pericia: "luta", atributo: "fisico", ataque: true };
  const resultado = equipamentoSolo.ajustar({ tipo: "Criatura", dados, ativos: ["Fúria"] }, acao);
  assert.equal(resultado.acao.bonusTestePericia, 3);
  assert.equal(resultado.acao.bonusTesteAtributo, 1);
  assert.equal(acao.bonusTestePericia, undefined);
});

test("persistentes de habilidade cobram o custo calculado e rolam o dano dela no ataque", () => {
  const dados = { identificacao: { nivel: "1" }, equipamentos: { armas: [] },
    habilidades: [{ nome: "Fúria", custo: "12 pd", detalhes: { nome: "Fúria", persistente: true, custo: 0, isDano: true, quantidadeDadosDano: 2, tipoDados: 6, bonusDano: 3 } }] };
  const [poder] = equipamentoSolo.persistentes(dados);
  assert.equal(poder.custo, 3);
  const acao = { nome: "Soco", pericia: "luta", atributo: "fisico", ataque: true };
  const { poderesDano } = equipamentoSolo.bonusAtivos(dados, ["Fúria"], acao);
  assert.equal(poderesDano.length, 1);
  assert.equal(poderesDano[0].bonusDano, 3);
  assert.equal(equipamentoSolo.armaPrincipal([{ id: "ataque:desarmado", tipo: "Ataque" }, { tipo: "Arma", nome: "A" }, { tipo: "Arma", nome: "B" }]).nome, "A");
});
