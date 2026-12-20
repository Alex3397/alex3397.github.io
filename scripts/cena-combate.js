const cenaCombate = (() => {
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/cenas";
  const idValido = (id) => typeof id === "string" && /^[a-f0-9]{32}$/.test(id);
  const shaValido = (sha) => typeof sha === "string" && /^[a-f0-9]{40}$/i.test(sha);

  function validar(cena) {
    if (!cena || cena.versao !== 1 || typeof cena.nome !== "string" || !cena.nome.trim()
      || cena.nome.length > 100 || !Array.isArray(cena.participantes)
      || cena.participantes.length < 1 || cena.participantes.length > 50
      || cena.participantes.some((nome) => typeof nome !== "string" || !nome.trim() || nome.length > 100)
      || !Number.isSafeInteger(cena.rodada) || cena.rodada < 1
      || !Number.isSafeInteger(cena.turno) || cena.turno < 0 || cena.turno >= cena.participantes.length
      || !["ativa", "pausada", "encerrada"].includes(cena.estado)) {
      throw new Error("Os dados da cena são inválidos.");
    }
    return cena;
  }

  function avancar(cena) {
    validar(cena);
    if (cena.estado !== "ativa") throw new Error("A cena precisa estar ativa para avançar o turno.");
    const turno = (cena.turno + 1) % cena.participantes.length;
    return validar({ ...cena, turno, rodada: cena.rodada + (turno === 0 ? 1 : 0) });
  }

  function criarRepositorio({ buscar = fetch, token = () => "" } = {}) {
    function url(id) {
      if (!idValido(id)) throw new Error("Identificação de cena inválida.");
      return `${api}/${id}.json`;
    }
    async function requisitar(endereco, opcoes) {
      let resposta;
      try {
        resposta = await buscar(endereco, { ...opcoes, redirect: "error", cache: "no-store" });
      } catch {
        throw new Error("Não foi possível acessar o GitHub. Verifique a conexão e tente novamente.");
      }
      if (!resposta.ok) {
        if (resposta.status === 409 || (resposta.status === 422 && opcoes.method === "PUT")) {
          throw new Error("A cena mudou no GitHub ou não pôde ser criada. Atualize a cena antes de tentar novamente.");
        }
        if (resposta.status === 404) throw new Error("Cena não encontrada ou sem permissão de acesso.");
        if (resposta.status === 403 || resposta.status === 429) {
          throw new Error("Acesso negado ou limite do GitHub atingido. Verifique o token e tente novamente mais tarde.");
        }
        throw new Error(`O GitHub não conseguiu processar a cena (HTTP ${resposta.status}).`);
      }
      return resposta.json();
    }
    function cabecalhos() {
      const valor = token();
      return { Accept: "application/vnd.github+json", ...(valor ? { Authorization: `Bearer ${valor}` } : {}) };
    }
    async function carregar(id) {
      const resultado = await requisitar(`${url(id)}?ref=master`, { method: "GET", headers: cabecalhos() });
      if (resultado.type !== "file" || !shaValido(resultado.sha) || resultado.encoding !== "base64"
        || typeof resultado.content !== "string") throw new Error("O GitHub retornou uma cena inválida.");
      let cena;
      try {
        const bytes = Uint8Array.from(atob(resultado.content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
        cena = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      } catch {
        throw new Error("Não foi possível ler os dados da cena.");
      }
      return { cena: validar(cena), sha: resultado.sha };
    }
    async function salvar(id, cena, sha = null) {
      validar(cena);
      if (sha !== null && !shaValido(sha)) throw new Error("Versão da cena inválida.");
      if (!token()) throw new Error("Conecte um token do GitHub com permissão de escrita antes de publicar.");
      const bytes = new TextEncoder().encode(JSON.stringify(cena, null, 2) + "\n");
      const conteudo = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
      const resultado = await requisitar(url(id), {
        method: "PUT",
        headers: { ...cabecalhos(), "Content-Type": "application/json" },
        body: JSON.stringify({ message: `Atualizar cena de combate ${id}`, content: conteudo, branch: "master", ...(sha ? { sha } : {}) })
      });
      if (!shaValido(resultado.content?.sha)) {
        throw new Error("O GitHub não confirmou a publicação. Atualize a cena antes de tentar novamente.");
      }
      return resultado.content.sha;
    }
    return { carregar, salvar };
  }
  return { idValido, validar, avancar, criarRepositorio };
})();

if (typeof module !== "undefined" && module.exports) module.exports = cenaCombate;
