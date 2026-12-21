// Dados do downtime: catálogo e estado por personagem em JSON editável no repositório (rpg/downtime/), com cópia local no navegador.
const downtimeDados = (() => {
  const base = "downtime/";
  const chaveToken = "fichas-github-token-sessao";
  const chaveAcoes = "downtime-acoes-local";
  const chaveEstado = (id) => `downtime-estado-${id}`;
  const idSeguro = (id) => String(id || "sem-ficha").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sem-ficha";
  const chaveRamo = "downtime-ramo";
  // Sem ramo definido o GitHub usa o ramo padrão; o ramo guardado em localStorage permite salvar em outro (testes, revisão).
  const endereco = (caminho) => {
    const ramo = localStorage.getItem(chaveRamo);
    return `https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/${caminho}${ramo ? `?ref=${encodeURIComponent(ramo)}` : ""}`;
  };

  const lerJson = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Não foi possível carregar ${url}.`);
    return r.json();
  };
  const lerLocal = (chave, padrao) => {
    try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; }
  };

  async function carregarCatalogo() {
    const [config, eventos, acoes] = await Promise.all(["categorias", "eventos", "acoes"].map((n) => lerJson(`${base}${n}.json`)));
    const locais = lerLocal(chaveAcoes, []);
    const ids = new Set(acoes.acoes.map((a) => a.id));
    return { config, eventos, acoes: [...acoes.acoes, ...locais.filter((a) => a && !ids.has(a.id))] };
  }

  const guardarAcaoLocal = (acao) => localStorage.setItem(chaveAcoes, JSON.stringify([...lerLocal(chaveAcoes, []).filter((a) => a.id !== acao.id), acao]));

  // O arquivo do repositório vale se não houver cópia local; a cópia local é a que o jogo atualiza.
  async function carregarEstado(personagem, config, sistema) {
    const id = idSeguro(personagem);
    const local = lerLocal(chaveEstado(id), null);
    if (local) return sistema.validarEstado(local);
    try { return sistema.validarEstado(await lerJson(`${base}estado/${id}.json`)); } catch { return sistema.novoEstado(personagem, config); }
  }
  const salvarEstado = (estado) => localStorage.setItem(chaveEstado(idSeguro(estado.personagem)), JSON.stringify(estado));

  const paraBase64 = (texto) => btoa(String.fromCharCode(...new TextEncoder().encode(texto)));

  // Grava um JSON no repositório (exige o token do GitHub informado na página do bestiário).
  async function salvarNoRepositorio(caminho, objeto, mensagem) {
    const token = localStorage.getItem(chaveToken) || "";
    if (!token) throw new Error("Informe o token do GitHub (página do bestiário) para salvar no repositório.");
    const cabecalho = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
    let sha;
    const atual = await fetch(endereco(caminho), { headers: cabecalho });
    if (atual.ok) sha = (await atual.json()).sha;
    else if (atual.status !== 404) throw new Error(`GitHub respondeu ${atual.status}.`);
    const r = await fetch(endereco(caminho), { method: "PUT", headers: cabecalho, body: JSON.stringify({ message: mensagem, content: paraBase64(`${JSON.stringify(objeto, null, 2)}\n`), sha, ...(localStorage.getItem(chaveRamo) ? { branch: localStorage.getItem(chaveRamo) } : {}) }) });
    if (!r.ok) throw new Error(`Não foi possível salvar: GitHub respondeu ${r.status}.`);
  }

  return { idSeguro, carregarCatalogo, guardarAcaoLocal, carregarEstado, salvarEstado, salvarNoRepositorio };
})();

if (typeof module !== "undefined" && module.exports) module.exports = downtimeDados;
