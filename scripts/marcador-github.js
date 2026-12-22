const marcadorGithub = (() => {
  // O marcador fica somente no GitHub, em rpg/usar-dados-github.json: { "usarDadosGithub": true }.
  // Com true, as fichas do GitHub podem substituir as locais sem pedir decisão.
  const url = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/usar-dados-github.json?ref=master";

  async function consultar({ buscar = fetch, token } = {}) {
    const valorToken = token?.();
    const resposta = await buscar(url, {
      cache: "no-store",
      redirect: "error",
      headers: {
        Accept: "application/vnd.github.raw+json",
        ...(valorToken ? { Authorization: `Bearer ${valorToken}` } : {}),
        "X-GitHub-Api-Version": "2022-11-28"
      }
    });
    if (!resposta.ok) {
      const erro = new Error(`Não foi possível consultar a configuração de importação no GitHub (HTTP ${resposta.status}).`);
      erro.status = resposta.status;
      throw erro;
    }
    const dados = await resposta.json();
    if (!dados || typeof dados.usarDadosGithub !== "boolean") {
      throw new Error("A configuração de importação do GitHub é inválida.");
    }
    return dados.usarDadosGithub;
  }

  async function obrigatorio(opcoes) {
    try { return await consultar(opcoes); } catch (erro) { return false; }
  }

  return { consultar, obrigatorio };
})();

if (typeof module !== "undefined" && module.exports) module.exports = marcadorGithub;
