const marcadorGithub = (() => {
  // Para trocar o marcador, altere apenas este nome. Ele deve existir somente nos arquivos JSON do GitHub:
  // com o valor true, a ficha do GitHub substitui a cópia local sem pedir decisão (a local vai para os backups).
  const campo = "usarDadosGithub";

  const obrigatorio = (dados) => Boolean(dados) && typeof dados === "object" && dados[campo] === true;

  function remover(dados) {
    if (!dados || typeof dados !== "object" || !(campo in dados)) return dados;
    const { [campo]: _ignorado, ...resto } = dados;
    return resto;
  }

  return { campo, obrigatorio, remover };
})();

if (typeof module !== "undefined" && module.exports) module.exports = marcadorGithub;
