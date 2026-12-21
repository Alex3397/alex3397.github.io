const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const solo = require("./solo.js");

const raiz = path.join(__dirname, "..", "rpg");
const fichas = ["personagens", "npcs"].flatMap((pasta) => fs.readdirSync(path.join(raiz, pasta))
  .filter((arquivo) => /^ficha-.*\.json$/.test(arquivo)).map((arquivo) => ({ nome: `${pasta}/${arquivo}`, dados: JSON.parse(fs.readFileSync(path.join(raiz, pasta, arquivo), "utf8")) })));

// Campos que o solo tem o direito de alterar; todo o resto precisa voltar idêntico.
function semCamposDoSolo(dados) {
  const c = JSON.parse(JSON.stringify(dados));
  for (const k of ["vida-atual", "vida-maxima", "determinacao-atual", "determinacao-maxima"]) if (c.recursos) delete c.recursos[k];
  if (c.identificacao) delete c.identificacao.nivel;
  delete c.furtividadeGuardados;
  delete c.assimilacoes;
  if (Array.isArray(c.habilidades)) c.habilidades = c.habilidades.map((h) => { const { ativa, ...resto } = h || {}; return resto; });
  return c;
}

test("há fichas reais para testar", () => assert.ok(fichas.length >= 10));

for (const { nome, dados } of fichas) {
  test(`uma sessão do solo preserva a ficha inteira: ${nome}`, () => {
    let estado = solo.definirPersonagem(solo.novoEstado(), solo.resumoPersonagem(`remoto:${nome}`, dados));
    estado = { ...estado, ativos: solo.ativosDaFicha(dados), usados: {} };
    estado = solo.receberDano(estado, 3).estado;
    estado = solo.perderDeterminacao(estado, 1);
    estado = solo.receberCura(estado, 1).estado;
    const original = JSON.stringify(dados);
    const gravada = solo.aplicarNaFicha(dados, estado);
    assert.equal(JSON.stringify(dados), original, "não pode alterar a ficha de entrada");
    assert.deepEqual(semCamposDoSolo(gravada), semCamposDoSolo(dados));
    assert.equal(gravada.schemaVersion, dados.schemaVersion);
    const regravada = solo.aplicarNaFicha(gravada, solo.definirPersonagem(estado, solo.resumoPersonagem(`remoto:${nome}`, gravada)));
    assert.deepEqual(regravada, gravada, "gravar duas vezes não muda mais nada");
    assert.equal(solo.resumoPersonagem("x", gravada).vida, estado.personagem.vida);
  });
}

test("a validação do solo aceita todas as fichas do repositório e recusa fichas quebradas", () => {
  const { valida } = require("./validacao-ficha-solo.js");
  for (const { nome, dados } of fichas) assert.equal(valida(dados), true, nome);
  const base = fichas[0].dados;
  assert.equal(valida({ ...base, schemaVersion: 2 }), false);
  assert.equal(valida({ ...base, habilidades: [] }), false);
  assert.equal(valida({ ...base, identificacao: { ...base.identificacao, nivel: 5 } }), false);
  assert.equal(valida(null), false);
});
