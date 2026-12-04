const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const habilidades = require("./habilidades-ficha.js");

test("encontra habilidades antigas pelo nome sem confundir arquivos diferentes", () => {
  const arquivos = [
    { type: "file", name: "infusao_de_ervas.json" },
    { type: "file", name: "infusao_de_ervas_maior.json" },
    { type: "dir", name: "infusao-de-ervas.json" }
  ];
  assert.deepEqual(habilidades.arquivosPorNome(arquivos, "Infusão de Ervas"), [arquivos[0]]);
  assert.deepEqual(habilidades.arquivosPorNome(arquivos, "Sem correspondência"), []);
  const duplicado = { type: "file", name: "infusao-de-ervas.json" };
  assert.equal(habilidades.arquivosPorNome([...arquivos, duplicado], "Infusão de Ervas").length, 2);
});

test("exibe detalhes quando o nome do JSON difere do arquivo, mas rejeita nomes de arquivo ambíguos", async () => {
  class Elemento {
    constructor() {
      this.children = [];
      this.listeners = {};
      this.classList = { add() {}, contains: () => false };
    }
    append(...filhos) { this.children.push(...filhos); }
    replaceChildren() { this.children = []; }
    addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; }
    setAttribute() {}
    showModal() {}
  }
  const titulo = new Elemento();
  const conteudo = new Elemento();
  const status = new Elemento();
  const dialogo = new Elemento();
  const fechar = new Elemento();
  dialogo.querySelector = (seletor) => ({ h2: titulo, ".conteudo-habilidade": conteudo,
    ".menu-ficha-dialog-status": status, button: fechar })[seletor];
  const entradas = { nome: new Elemento(), custo: new Elemento(), descricao: new Elemento() };
  entradas.nome.value = "Círculo de Raízes";
  entradas.custo.value = "3 PD";
  entradas.descricao.value = "Resumo";
  const item = new Elemento();
  item.querySelector = (seletor) => seletor.startsWith(".nome") ? entradas.nome
    : seletor.startsWith(".custo") ? entradas.custo : entradas.descricao;
  const arquivos = [{ type: "file", name: "circulo_de_raizes.json" }];
  let leituras = 0;
  const contexto = vm.createContext({
    simbolosPopups: { sortear() {} },
    document: {
      body: Object.assign(new Elemento(), { classList: { contains: () => false } }),
      createElement: (tipo) => tipo === "dialog" ? dialogo : new Elemento()
    },
    fetch: async (url) => {
      if (url.includes("api.github.com")) return { ok: true, json: async () => arquivos };
      leituras += 1;
      return { ok: true, json: async () => ({ nome: "Circuito de Raízes", descricao: "Detalhes", custo: 3, tipoDados: "d8" }) };
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "habilidades-ficha.js"), "utf8"), contexto);
  contexto.criarInterfaceHabilidades(new Elemento(), true).preparar(item);
  await entradas.nome.listeners.click();
  assert.equal(leituras, 1);
  assert.ok(conteudo.children.some((linha) => linha.children[0].textContent === "Tipo de dado:" && linha.children[1].textContent === "d8"));
  assert.match(status.textContent, /Circuito de Raízes/);

  arquivos.push({ type: "file", name: "circulo-de-raizes.json" });
  await entradas.nome.listeners.click();
  assert.equal(leituras, 1);
  assert.match(status.textContent, /Mais de uma habilidade/);
});
