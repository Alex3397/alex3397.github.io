const configuracoesMestre = (() => {
  const caminho = "rpg/regras/configuracoes-mestre.json";
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io";
  const chaveCache = "configuracoes-mestre-publicadas-v1";
  const vazio = () => ({ versao: 1, revisao: 0, progresso: {}, regras: [] });
  let compartilhado = vazio();
  let inicializacao = Promise.resolve();
  const assinantes = new Set();
  const validadores = new Set();

  function validar(dados) {
    if (!dados || dados.versao !== 1 || !dados.progresso || typeof dados.progresso !== "object"
      || Array.isArray(dados.progresso) || !Array.isArray(dados.regras)
      || (dados.revisao !== undefined && (!Number.isSafeInteger(dados.revisao) || dados.revisao < 0))) {
      throw new Error("As configurações compartilhadas são inválidas.");
    }
    for (const validarDados of validadores) validarDados(dados);
    return dados;
  }

  function atualizar(dados) {
    compartilhado = structuredClone(validar(dados));
    for (const assinar of assinantes) assinar(obter());
  }

  function obter() { return structuredClone(compartilhado); }
  function assinar(funcao) {
    assinantes.add(funcao);
    funcao(obter());
    return () => assinantes.delete(funcao);
  }
  function registrarValidador(funcao) {
    funcao(obter());
    validadores.add(funcao);
  }

  async function carregar(buscar = fetch) {
    const resposta = await buscar(`../${caminho}`, { cache: "no-cache" });
    if (!resposta.ok) throw new Error(`Não foi possível carregar as configurações compartilhadas (HTTP ${resposta.status}).`);
    const remoto = validar(await resposta.json());
    const salvo = typeof localStorage === "undefined" ? null : localStorage.getItem(chaveCache);
    const cache = salvo ? validar(JSON.parse(salvo)) : null;
    atualizar(cache && (cache.revisao || 0) > (remoto.revisao || 0) ? cache : remoto);
    return obter();
  }
  function definirInicializacao(promessa) { inicializacao = promessa; }
  function pronto() { return inicializacao; }

  async function publicar({ token, alterar, confirmar, buscar = fetch }) {
    if (!token) throw new Error("Conecte um token do GitHub para publicar.");
    const headers = { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28" };
    const url = `${api}/contents/${caminho}`;
    const resposta = await buscar(`${url}?ref=master`, { headers, cache: "no-store", redirect: "error" });
    let remoto = vazio();
    let sha;
    if (resposta.status !== 404) {
      if (!resposta.ok) throw new Error(`Não foi possível consultar o GitHub (HTTP ${resposta.status}).`);
      const arquivo = await resposta.json();
      if (arquivo.type !== "file" || !/^[a-f0-9]{40}$/i.test(arquivo.sha)
        || arquivo.encoding !== "base64" || typeof arquivo.content !== "string") {
        throw new Error("O GitHub retornou um arquivo de configurações inválido.");
      }
      const bytes = Uint8Array.from(atob(arquivo.content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
      remoto = validar(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
      sha = arquivo.sha;
    }
    const novo = await alterar(structuredClone(remoto), confirmar);
    if ((remoto.revisao || 0) >= Number.MAX_SAFE_INTEGER) throw new Error("Limite de revisões das configurações atingido.");
    novo.revisao = (remoto.revisao || 0) + 1;
    validar(novo);
    const bytes = new TextEncoder().encode(`${JSON.stringify(novo, null, 2)}\n`);
    let binario = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const gravado = await buscar(url, {
      method: "PUT", cache: "no-store", redirect: "error",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Atualizar configurações do mestre", content: btoa(binario), branch: "master", ...(sha ? { sha } : {}) })
    });
    if (!gravado.ok) throw new Error(`Não foi possível publicar no GitHub (HTTP ${gravado.status}). As alterações locais foram preservadas.`);
    atualizar(novo);
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(chaveCache, JSON.stringify(novo));
      } catch (erro) {
        throw new Error("As configurações foram publicadas no GitHub, mas não foi possível guardar a cópia local. As edições locais foram preservadas.", { cause: erro });
      }
    }
    return novo;
  }

  return { obter, assinar, registrarValidador, carregar, definirInicializacao, pronto, publicar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = configuracoesMestre;
