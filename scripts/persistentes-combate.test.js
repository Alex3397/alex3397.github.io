const test = require("node:test");
const assert = require("node:assert/strict");
const p = require("./persistentes-combate.js");

const poderes = [{ nome: "Escudo", custo: 2 }, { nome: "Foco", custo: 3 }, { nome: "Aura", custo: 0 }];

test("ativar cobra os PD na hora e várias podem ser ligadas no mesmo turno", () => {
  let e = p.ativar({ ativos: [], determinacao: 6 }, poderes[0]);
  e = p.ativar(e, poderes[1]);
  assert.deepEqual(e, { ativos: ["Escudo", "Foco"], determinacao: 1 });
  assert.throws(() => p.ativar(e, poderes[0]), /já está ativa/);
  assert.throws(() => p.ativar({ ativos: [], determinacao: 1 }, poderes[1]), /insuficiente/);
});

test("manter cobra de novo, encerra as recusadas e ignora as gratuitas", () => {
  const estado = { ativos: ["Escudo", "Foco", "Aura"], determinacao: 4 };
  assert.deepEqual(p.pendentes(estado.ativos, poderes).map((x) => x.nome), ["Escudo", "Foco"]);
  const r = p.manter(estado, poderes, ["Escudo"]);
  assert.deepEqual(r, { ativos: ["Escudo", "Aura"], determinacao: 2, mantidas: ["Escudo"], encerradas: ["Foco"] });
  assert.throws(() => p.manter(estado, poderes, ["Escudo", "Foco"]), /insuficiente/);
  assert.equal(p.manter(estado, poderes, []).determinacao, 4);
});

test("desativar não custa nada", () => {
  assert.deepEqual(p.desativar({ ativos: ["Escudo"], determinacao: 3 }, "Escudo"), { ativos: [], determinacao: 3 });
});
