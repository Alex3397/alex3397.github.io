const assimilacoesCatalogo = (() => {
  const VALORES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  // A ordem dos arquivos define a ordem dos tipos; a ordem das cartas em cada JSON define o valor (Ás a Rei).
  const ARQUIVOS = ["evolutivas", "adaptativas", "inoportunas"];
  const TIPOS = {};
  const CARTAS = [];

  function definir(lista) {
    Object.keys(TIPOS).forEach((chave) => delete TIPOS[chave]);
    CARTAS.length = 0;
    lista.forEach(({ tipo, cartas }) => {
      TIPOS[tipo.id] = tipo;
      cartas.forEach(({ id, nome, niveis, condicao }, indice) => CARTAS.push({
        id, nome, tipo: tipo.id, niveis, condicao,
        valor: VALORES[indice],
        simbolo: tipo.simbolo,
        naipe: tipo.naipe,
        canto: `${VALORES[indice]} ${tipo.simbolo}`
      }));
    });
  }

  async function carregar(base = "../rpg/assimilacoes/") {
    const lista = await Promise.all(ARQUIVOS.map(async (arquivo) => {
      const resposta = await fetch(`${base}${arquivo}.json`);
      if (!resposta.ok) throw new Error(`Não foi possível carregar as cartas de Assimilação (${arquivo}).`);
      return resposta.json();
    }));
    definir(lista);
  }

  const porId = (id) => CARTAS.find((carta) => carta.id === id);

  return { TIPOS, CARTAS, ARQUIVOS, definir, carregar, porId };
})();

if (typeof module !== "undefined" && module.exports) {
  const fs = require("node:fs");
  const path = require("node:path");
  assimilacoesCatalogo.definir(assimilacoesCatalogo.ARQUIVOS.map((arquivo) => JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "rpg", "assimilacoes", `${arquivo}.json`), "utf8"))));
  module.exports = assimilacoesCatalogo;
}
