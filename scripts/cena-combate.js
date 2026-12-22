// A cena de combate guarda o combate hexagonal do modo solo (combate-solo.js) junto com o cenário escolhido.
const cenaCombate = (() => {
  const chave = "cena-combate-local-v3";
  const chaveAntiga = "cena-combate-local-v2";
  const combate = typeof module !== "undefined" && module.exports ? require("./combate-solo.js") : combateSolo;

  function validar(cena) {
    if (!cena || cena.versao !== 3 || typeof cena.cenario !== "string"
      || (cena.ia !== undefined && typeof cena.ia !== "boolean")
      || (cena.observador !== undefined && typeof cena.observador !== "boolean")) throw new Error("Os dados da batalha local são inválidos.");
    combate.validar(cena.combate);
    return cena;
  }

  return { chave, chaveAntiga, validar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = cenaCombate;
