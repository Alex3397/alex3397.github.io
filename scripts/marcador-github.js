const marcadorGithub = (() => {
  // O marcador fica somente no GitHub, em rpg/usar-dados-github.json: { "usarDadosGithub": true }.
  // Com true, as fichas do GitHub substituem as locais sem pedir decisão (a local vai para os backups).
  const url = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/usar-dados-github.json?ref=master";

  async function obrigatorio({ buscar = fetch, token }) {
    try {
      const resposta = await buscar(url, {
        cache: "no-store",
        redirect: "error",
        headers: {
          Accept: "application/vnd.github.raw+json",
          Authorization: `Bearer ${token()}`,
          "X-GitHub-Api-Version": "2022-11-28"
        }
      });
      if (!resposta.ok) return false;
      return (await resposta.json())?.usarDadosGithub === true;
    } catch (erro) {
      return false;
    }
  }

  return { obrigatorio };
})();

if (typeof module !== "undefined" && module.exports) module.exports = marcadorGithub;
