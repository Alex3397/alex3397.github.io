const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("alterna os marcos completos pelo título sem exibir a instrução", () => {
  class Elemento {
    constructor() {
      this.children = [];
      this.listeners = {};
      this.classList = { contains: () => false };
      this.dataset = {};
    }
    append(...filhos) { this.children.push(...filhos); }
    replaceChildren(...filhos) { this.children = filhos; }
    setAttribute(nome, valor) { this.atributos = { ...this.atributos, [nome]: valor }; }
    addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    disparar(tipo, evento = {}) { this.listeners[tipo]({ preventDefault() {}, ...evento }); }
  }
  const campo = new Elemento();
  campo.value = "Guerreiro";
  const nivel = { value: "1", classList: { contains: () => false } };
  const ficha = new Elemento();
  ficha.querySelector = (seletor) => seletor === '[name="nivel"]' ? nivel : campo;
  ficha.querySelectorAll = () => [campo];
  const body = new Elemento();
  const contexto = {
    document: { body, querySelector: () => ficha, createElement: () => new Elemento() },
    window: { addEventListener() {} },
    progressaoClasses: {
      obter: () => [{ nome: "Habilidade", marcos: [[1, "Inicial"], [10, "Avançado"]] }],
      personalizacao: () => null,
      arquetipo: () => "marcial",
      arquetiposDisponiveis: () => ["marcial"]
    },
    progressaoFicha: { nivelValido: () => true },
    simbolosPopups: { sortear() {} },
    setTimeout, clearTimeout
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "visualizacao-progressao.js"), "utf8"), contexto);
  const dialogo = body.children[0];
  const conteudo = dialogo.children[0];
  const cabecalho = conteudo.children[1];
  const [titulo, alternar] = cabecalho.children;
  const lista = conteudo.children[2];
  assert.equal(conteudo.children.length, 3);
  campo.disparar("keydown", { key: "Enter" });
  assert.equal(dialogo.open, true);
  assert.equal(lista.children.length, 2);
  titulo.disparar("keydown", { key: "Enter" });
  assert.equal(lista.children.length, 3);
  titulo.disparar("keydown", { key: " " });
  assert.equal(lista.children.length, 2);
  assert.equal(alternar.atributos["aria-label"], "Editar progressão");
  alternar.disparar("click");
  assert.equal(alternar.atributos["aria-label"], "Visualizar progressão");
  alternar.disparar("click");
  assert.equal(alternar.atributos["aria-label"], "Editar progressão");
});
