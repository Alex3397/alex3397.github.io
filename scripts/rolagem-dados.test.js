const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const progressaoFicha = require("./progressao-ficha.js");
const progressaoClasses = require("./progressao-classes.js");
const equipamentosFicha = require("./equipamentos-ficha.js");
const habilidadesFicha = require("./habilidades-ficha.js");

function ambiente({ capturarPreparacao = false } = {}) {
  class Elemento {
    constructor() {
      this.value = "";
      this.textContent = "";
      this.dataset = {};
      this.children = [];
      this.listeners = {};
      this.classList = { contains: () => false, toggle() {} };
    }
    get value() { return this.valor; }
    set value(valor) { this.valor = String(valor); }
    addEventListener(tipo, funcao) {
      (this.listeners[tipo] ||= []).push(funcao);
    }
    disparar(tipo, evento = {}) {
      for (const funcao of this.listeners[tipo] || []) funcao({ target: this, preventDefault() {}, ...evento });
    }
    dispatchEvent(evento) { this.disparar(evento.type); }
    append(...filhos) { this.children.push(...filhos); }
    add(filho) { this.children.push(filho); if (this.children.length === 1) this.value = filho.value; }
    get options() { return this.children; }
    replaceChildren(...filhos) { this.children = filhos; }
    setAttribute() {}
    focus() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
  }
  const elementos = new Map();
  const obter = (seletor) => {
    if (!elementos.has(seletor)) elementos.set(seletor, new Elemento());
    return elementos.get(seletor);
  };
  const ficha = obter(".cartao-ficha");
  ficha.querySelector = obter;
  ficha.querySelectorAll = () => [];
  obter(".painel-rolagem").querySelector = obter;
  obter('.metadado-nivel [name="nivel"]').value = "1";
  for (const recurso of ["vida", "determinacao"]) {
    obter(`[name="${recurso}-atual"]`).value = "10";
    obter(`[name="${recurso}-maxima"]`).value = "20";
  }
  const botoes = ["vida", "determinacao"].map((recurso) => {
    const botao = new Elemento();
    botao.dataset.recurso = recurso;
    return botao;
  });
  const document = {
    querySelector: obter,
    querySelectorAll: (seletor) => seletor === ".acionar-dado-continuo" ? botoes : [],
    createElement: () => new Elemento(),
    createDocumentFragment: () => new Elemento(),
    body: { classList: { contains: () => false } }
  };
  const janela = { matchMedia: () => ({ matches: true }), addEventListener() {}, animarDados3D() {} };
  const contexto = vm.createContext({
    document,
    window: janela,
    localStorage: { getItem: () => null },
    progressaoFicha,
    progressaoClasses,
    equipamentosFicha,
    habilidadesFicha,
    combateSolo: require("./combate-solo.js"),
    regrasCatalogo: { assinar() {} },
    Option: class { constructor(texto, valor) { this.textContent = texto; this.value = valor; } },
    simbolosPopups: { sortear() {} },
    criarCampoDadosDano: (configuracao) => {
      configuracao.dano = "1d4";
      return new Elemento();
    },
    Event: class { constructor(type) { this.type = type; } }
  });
  let codigo = fs.readFileSync(path.join(__dirname, "rolagem-dados.js"), "utf8");
  if (capturarPreparacao) codigo = codigo.replace("  function prepararSelecionadas(elementos) {",
    "  window.prepararSelecionadas = prepararSelecionadas;\n  function prepararSelecionadas(elementos) {");
  vm.runInContext(codigo, contexto);
  return {
    obter,
    janela,
    contexto,
    abrir: (recurso) => botoes.find((botao) => botao.dataset.recurso === recurso).disparar("click"),
    enviar: (modo) => obter(".formulario-dano-continuo").disparar("submit", { submitter: { value: modo } })
  };
}

test("prepara habilidade estruturada sem custo legado usando o custo automático", () => {
  const a = ambiente({ capturarPreparacao: true });
  const detalhes = { isDano: true, quantidadeDadosDano: 2, tipoDados: "d6", tipoCusto: "ativo" };
  let custo = "";
  a.contexto.interfaceHabilidades = {
    custoBase: () => custo,
    detalhesParaRolagem: () => detalhes,
    estaAtiva: () => false
  };
  const elemento = { querySelector: () => ({ value: "Raio" }) };
  const [poder] = a.janela.prepararSelecionadas([elemento]);
  assert.equal(poder.custo, progressaoClasses.calcularCustoPD(detalhes));
  assert.equal(poder.custo, 1);
  custo = "inválido";
  assert.throws(() => a.janela.prepararSelecionadas([elemento]), /custo inteiro/);
  custo = "";
  a.contexto.interfaceHabilidades.detalhesParaRolagem = () => ({ nome: "Raio" });
  assert.throws(() => a.janela.prepararSelecionadas([elemento]), /custo inteiro/);
});

test("aplica valores diretos à vida e à sanidade, respeitando os limites e notificando a ficha", () => {
  const a = ambiente();
  const valor = a.obter("#valor-efeito-continuo");
  const tipo = a.obter("#tipo-efeito-continuo");
  const vida = a.obter('[name="vida-atual"]');
  const sanidade = a.obter('[name="determinacao-atual"]');
  let entradas = 0;
  vida.addEventListener("input", () => entradas++);
  sanidade.addEventListener("input", () => entradas++);

  a.abrir("vida");
  valor.value = "3";
  a.enviar("manual");
  assert.equal(vida.value, "7");
  assert.equal(a.obter(".cabecalho-rolagem strong").textContent, "Efeito aplicado");
  a.abrir("vida");
  assert.equal(valor.value, "");
  tipo.value = "cura";
  valor.value = "99";
  a.enviar("manual");
  assert.equal(vida.value, "20");
  a.abrir("determinacao");
  valor.value = "99";
  a.enviar("manual");
  assert.equal(sanidade.value, "0");
  a.abrir("determinacao");
  tipo.value = "cura";
  valor.value = "4";
  a.enviar("manual");
  assert.equal(sanidade.value, "4");
  assert.equal(entradas, 4);
});

test("popups apresentam condições compatíveis e aplicam a duração escolhida", () => {
  const a = ambiente();
  const aplicadas = [];
  a.contexto.consequenciasFicha = { aplicarCondicao: (tipo, rodadas) => aplicadas.push({ tipo, rodadas }) };
  a.abrir("vida");
  let opcoes = a.obter("#condicao-recurso").options.map((o) => o.value);
  assert.ok(opcoes.includes("sangrando"));
  assert.ok(!opcoes.includes("confuso"));
  a.obter("#condicao-recurso").value = "sangrando";
  a.obter("#duracao-condicao-recurso").value = "3";
  a.obter(".confirmar-condicao-recurso").disparar("click");
  assert.deepEqual(aplicadas, [{ tipo: "sangrando", rodadas: 3 }]);
  a.abrir("determinacao");
  opcoes = a.obter("#condicao-recurso").options.map((o) => o.value);
  assert.ok(opcoes.includes("confuso"));
  assert.ok(!opcoes.includes("sangrando"));
});

test("rejeita valores diretos inválidos sem alterar o recurso e preserva a rolagem", () => {
  const a = ambiente();
  const valor = a.obter("#valor-efeito-continuo");
  const vida = a.obter('[name="vida-atual"]');
  a.abrir("vida");
  for (const entrada of ["", "-1", "1.5", "9007199254740992"]) {
    valor.value = entrada;
    a.enviar("manual");
    assert.equal(vida.value, "10");
    assert.match(a.obter("#status-dano-continuo").textContent, /inteiro/);
    assert.equal(a.obter(".dialogo-dano-continuo").open, true);
  }
  vida.value = "";
  valor.value = "1";
  a.enviar("manual");
  assert.equal(vida.value, "");
  assert.match(a.obter("#status-dano-continuo").textContent, /válidos/);
  vida.value = "10";
  a.enviar("dados");
  assert.ok(Number(vida.value) >= 6 && Number(vida.value) <= 9);
  assert.equal(a.obter(".dialogo-dano-continuo").open, false);
  assert.equal(a.obter(".cabecalho-rolagem strong").textContent, "Rolagem de dados");
});

test("aceita zero e não exige nível válido para aplicar um valor direto", () => {
  const a = ambiente();
  a.obter('.metadado-nivel [name="nivel"]').value = "";
  a.abrir("vida");
  a.obter("#valor-efeito-continuo").value = "0";
  a.enviar("manual");
  assert.equal(a.obter('[name="vida-atual"]').value, "10");
  assert.equal(a.obter(".dialogo-dano-continuo").open, false);
});
