const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

function ambiente(copia, buscar) {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "catalogo-mestre.html"), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://site.test/rpg/catalogo-mestre.html" });
  const { window } = dom;
  window.structuredClone = structuredClone;
  window.TextEncoder = TextEncoder;
  window.TextDecoder = TextDecoder;
  if (buscar) window.fetch = buscar;
  if (copia) window.localStorage.setItem("catalogo-regras-v1", copia);
  window.simbolosPopups = { sortear() {} };
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const arquivos = [...(buscar ? ["configuracoes-mestre.js"] : []), "regras-catalogo.js", "propriedades-equipamento.js", "equipamentos-ficha.js", "combate-solo.js", "itens-combate.js", "interface-regras-catalogo.js"];
  const codigo = arquivos.map((arquivo) => fs.readFileSync(path.join(__dirname, arquivo), "utf8")).join("\n");
  window.eval(`${codigo}\nwindow.__regras = { regrasCatalogo, propriedadesEquipamento, equipamentosFicha, combateSolo, itensCombate };`);
  return dom;
}

test("publica regras locais e outro navegador carrega o JSON compartilhado", async () => {
  let remoto = { versao: 1, progresso: {}, regras: [] };
  const buscar = async (url, opcoes) => {
    if (!url.startsWith("https://api.github.com/")) return { ok: true, json: async () => structuredClone(remoto) };
    if (opcoes.method === "PUT") {
      remoto = JSON.parse(Buffer.from(JSON.parse(opcoes.body).content, "base64").toString("utf8"));
      return { ok: true };
    }
    return { ok: true, status: 200, json: async () => ({ type: "file", sha: "a".repeat(40),
      encoding: "base64", content: Buffer.from(JSON.stringify(remoto)).toString("base64") }) };
  };
  const dom = ambiente(undefined, buscar);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const regras = dom.window.__regras.regrasCatalogo;
  regras.salvar({ tipo: "condicao", chave: "bencao", nome: "Bênção", descricao: "", parametros: { benefico: true } });
  await regras.publicar("token-teste", () => false);
  assert.equal(remoto.regras[0].nome, "Bênção");
  assert.equal(JSON.parse(dom.window.localStorage.getItem("catalogo-regras-v1")).regras.length, 0);
  const outra = ambiente(undefined, buscar);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(outra.window.__regras.combateSolo.efeitosCondicao.bencao.benefico, true);
  dom.window.close();
  outra.window.close();
});

test("não substitui regra remota diferente sem confirmação e preserva edição local", async () => {
  const remota = { tipo: "condicao", chave: "bencao", nome: "Bênção", descricao: "", parametros: { benefico: false } };
  let puts = 0;
  const buscar = async (url, opcoes) => {
    const dados = { versao: 1, progresso: {}, regras: [remota] };
    if (!url.startsWith("https://api.github.com/")) return { ok: true, json: async () => dados };
    if (opcoes.method === "PUT") { puts++; return { ok: true }; }
    return { ok: true, status: 200, json: async () => ({ type: "file", sha: "a".repeat(40),
      encoding: "base64", content: Buffer.from(JSON.stringify(dados)).toString("base64") }) };
  };
  const dom = ambiente(undefined, buscar);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const regras = dom.window.__regras.regrasCatalogo;
  regras.salvar({ ...remota, parametros: { benefico: true } });
  await assert.rejects(regras.publicar("token-teste", () => false), /cancelada/);
  assert.equal(puts, 0);
  assert.equal(JSON.parse(dom.window.localStorage.getItem("catalogo-regras-v1")).regras.length, 1);
  dom.window.close();
});

test("edição de condição atualiza efeito já ativo e persiste após recarregar", () => {
  const dom = ambiente();
  const { window } = dom;
  const { combateSolo } = window.__regras;
  const eu = { vida: 10, movimento: 6, condicoes: [{ tipo: "lento", rodadas: 2, origem: "Teste" }] };
  assert.equal(combateSolo.movimentoDe(eu), 3);
  [...window.document.querySelectorAll("#cartoes-regras-catalogo button")].find((b) => b.textContent === "Lento").click();
  const mov = window.document.querySelector('[name="parametro.mov"]');
  mov.value = JSON.stringify("zero");
  window.document.querySelector("#form-regra-catalogo").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(combateSolo.movimentoDe(eu), 0);
  const copia = window.localStorage.getItem("catalogo-regras-v1");
  dom.window.close();
  const recarregada = ambiente(copia);
  assert.equal(recarregada.window.__regras.combateSolo.movimentoDe(eu), 0);
  recarregada.window.close();
});

test("nova condição integra seletores e combate e rejeita parâmetros inválidos", () => {
  const dom = ambiente();
  const { window } = dom;
  window.document.querySelector("#criar-regra-catalogo").click();
  const form = window.document.querySelector("#form-regra-catalogo");
  form.elements.nome.value = "Paralisia espectral";
  form.querySelector('[name="parametro.perdeTurno"]').value = "true";
  form.querySelector('[name="parametro.dominio"]').value = JSON.stringify("ambos");
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  const { equipamentosFicha, combateSolo, regrasCatalogo } = window.__regras;
  assert.ok(equipamentosFicha.condicoes.some(([valor]) => valor === "paralisia espectral"));
  assert.equal(combateSolo.efeitosCondicao["paralisia espectral"].perdeTurno, true);
  assert.equal(combateSolo.efeitosCondicao["paralisia espectral"].dominio, "ambos");
  assert.equal(regrasCatalogo.validar({ tipo: "condicao", chave: "x", nome: "x", descricao: "", parametros: { pv: 101 } }), false);
  assert.equal(regrasCatalogo.validar({ tipo: "condicao", chave: "x", nome: "x", descricao: "", parametros: { dominio: "outro" } }), false);
  dom.window.close();
});

test("alteração de propriedade é usada pelas armas existentes", () => {
  const dom = ambiente();
  const { window } = dom;
  const propriedades = window.__regras.propriedadesEquipamento;
  assert.equal(propriedades.efeitoArma(["Precisa"]).teste, 2);
  [...window.document.querySelectorAll("#cartoes-regras-catalogo button")].find((b) => b.textContent === "Precisa").click();
  const form = window.document.querySelector("#form-regra-catalogo");
  form.querySelector('[name="parametro.teste"]').value = "5";
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(propriedades.efeitoArma(["Precisa"]).teste, 5);
  dom.window.close();
});

test("características editam perícias e condições sem perder dados anteriores", () => {
  const dom = ambiente();
  const { window } = dom;
  const propriedades = window.__regras.propriedadesEquipamento;
  [...window.document.querySelectorAll("#cartoes-regras-catalogo button")].find((b) => b.textContent === "Flexível").click();
  const form = window.document.querySelector("#form-regra-catalogo");
  assert.equal(form.querySelector('[name="pericia.acrobacia"]').value, "1");
  form.querySelector('[name="pericia.acrobacia"]').value = "3";
  const passivas = form.querySelector('[name="parametro.passivas"]');
  [...passivas.options].find((o) => o.value === "protegido").selected = true;
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  const efeito = propriedades.efeitoArmadura(["Flexível"]);
  assert.equal(efeito.pericias.acrobacia, 3);
  assert.equal(efeito.pericias.atletismo, 1);
  assert.deepEqual([...efeito.passivas], ["protegido"]);
  dom.window.close();
});

test("condições personalizadas determinam o alcance dos itens e refletem edições", () => {
  const dom = ambiente();
  const { regrasCatalogo, itensCombate } = dom.window.__regras;
  const regra = { tipo: "condicao", chave: "bencao", nome: "Bênção", descricao: "", parametros: { benefico: true } };
  const recipientes = [{ equipado: true, itens: [{ tipo: "item", nome: "Poção", chave: "pocao", quantidade: 1, total: 1,
    efeito: { condicao: "bencao", duracao: 2 } }] }];
  regrasCatalogo.salvar(regra);
  assert.equal(itensCombate.acoes(recipientes)[0].alcanceTexto, "0");
  regrasCatalogo.salvar({ ...regra, parametros: { benefico: false } });
  assert.equal(itensCombate.acoes(recipientes)[0].alcanceTexto, "5");
  dom.window.close();
});

test("a IA usa uma condição benéfica personalizada em si", () => {
  const dom = ambiente();
  const { regrasCatalogo, combateSolo, itensCombate } = dom.window.__regras;
  regrasCatalogo.salvar({ tipo: "condicao", chave: "bencao", nome: "Bênção", descricao: "", parametros: { benefico: true } });
  const recipientes = [{ equipado: true, itens: [{ tipo: "item", nome: "Poção", chave: "pocao", quantidade: 1, total: 1,
    efeito: { condicao: "bencao", duracao: 2 } }] }];
  const batalha = combateSolo.iniciar({
    jogador: { nome: "Jogador", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 1 },
    inimigos: [{ nome: "Criatura", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 20 }]
  });
  const resultado = combateSolo.turnoAutomatico(batalha, {
    acoesDe: () => [], itensDe: () => itensCombate.acoes(recipientes),
    resolver: () => ({ efeitos: [] }), rng: () => 0.5
  });
  assert.ok(resultado.combatentes.find((c) => c.id === "inimigo-1").condicoes.some((c) => c.tipo === "bencao"));
  dom.window.close();
});

test("uma condição personalizada pode causar dano à sanidade por turno", () => {
  const dom = ambiente();
  const { regrasCatalogo, combateSolo } = dom.window.__regras;
  regrasCatalogo.salvar({ tipo: "condicao", chave: "tormento", nome: "Tormento", descricao: "",
    parametros: { dominio: "mental", pd: -2 } });
  const batalha = combateSolo.iniciar({
    jogador: { nome: "Jogador", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 1,
      determinacao: 5, determinacaoMaxima: 10, condicoes: [{ tipo: "tormento", rodadas: 2, origem: "Ficha" }] },
    inimigos: [{ nome: "Criatura", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 20 }]
  });
  const proxima = combateSolo.finalizarTurno(batalha);
  assert.equal(proxima.combatentes.find((c) => c.id === "jogador").determinacao, 3);
  dom.window.close();
});
