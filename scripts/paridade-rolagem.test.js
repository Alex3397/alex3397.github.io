const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const simulacao = require("./simulacao-combate.js");
const pura = require("./rolagem-pura.js");
const progressao = require("./progressao-ficha.js");

const raiz = path.join(__dirname, "..", "rpg");
const fichas = ["personagens", "npcs"].flatMap((pasta) => fs.readdirSync(path.join(raiz, pasta)).filter((a) => /^ficha-.*\.json$/.test(a))
  .map((a) => ({ nome: a, dados: JSON.parse(fs.readFileSync(path.join(raiz, pasta, a), "utf8")) })));
const semente = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };

test("a mesma semente dá o mesmo teste na ficha (rolagem-pura) e no solo (simulacao-combate) para todas as perícias de todas as fichas", () => {
  let comparados = 0;
  for (const { nome, dados } of fichas) {
    const fonte = { tipo: "Personagem", nome: dados.identificacao.nome, dados };
    const testes = ["luta", "pontaria", "bruxaria"].filter((pericia) => pericia in (dados.pericias || {}))
      .map((pericia) => ({ id: `teste:${pericia}`, tipo: "Ataque", nome: `Teste de ${pericia}`, pericia, atributo: pericia === "bruxaria" ? "mente" : "fisico", dano: "", bonusDano: 0, cura: "", bonusCura: 0, ataque: true }));
    const acoes = [...simulacao.listarAcoes(fonte).filter((a) => a.pericia && !a.dano), ...testes];
    for (const acao of acoes) {
      const a = simulacao.resolver(fonte, acao, semente(7));
      const b = simulacao.resolver(fonte, acao, semente(7));
      assert.deepEqual(a.teste, b.teste, `${nome}: ${acao.nome} é repetível pela semente`);
      // Reconstrói com as peças puras, na mesma ordem de sorteio.
      const aleatorio = semente(7);
      const grupos = a.grupos.map((g) => ({ lados: g.lados, base: progressao.quantidadeDados(g.lados) }));
      const sorteados = pura.rolarGrupos(grupos, 0, aleatorio);
      const planos = sorteados.map((g) => g.valores.map((valor) => ({ lados: g.lados, valor })));
      assert.deepEqual(planos.map((g) => g.map((d) => d.valor)), a.grupos.map((g) => g.dados.map((d) => d.valor)), `${nome}: dados de ${acao.nome}`);
      const critico = progressao.identificarCriticos(a.nivel, planos).length > 0;
      const calculo = progressao.calcularRolagem(a.nivel, planos.flat(), critico);
      const bonus = (Number(acao.bonusTestePericia) || 0) + (Number(acao.bonusTesteAtributo) || 0);
      const total = pura.totalTeste({ calculo, critico, maiorPasso: Math.max(...planos.flat().map((d) => d.lados)), parcelas: bonus ? [{ nome: "bônus", valor: bonus }] : [], minimo: 0 }).total;
      if (!fonte.dados.penalidades) assert.equal(a.teste.total, total, `${nome}: total de ${acao.nome}`);
      comparados += 1;
    }
  }
  assert.ok(comparados > 20, `comparou ${comparados} testes`);
});
