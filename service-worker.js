// Atualize a versão ao alterar os recursos locais para não modificar o cache da instalação ativa.
const VERSAO = "site-v358";
const META = "fichas-meta-v1";
const PREFIXO = "fichas-dados-";
const ARVORE = "https://api.github.com/repos/Alex3397/alex3397.github.io/git/trees/master?recursive=1";
const API = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents";
const BRUTO = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/";
const chaveMeta = new URL("snapshot-fichas", self.registration.scope).href;
const arquivos = [
  "", "index.html", "projetos.html", "manifest.webmanifest", "vampiro/ficha.html", "css/vampiro-ficha.css", "scripts/vampiro-regras.js", "scripts/vampiro-ficha.js",
  "css/styles.css", "css/tela-unica.css", "css/ficha-rpg.css", "css/assistente-ficha.css", "css/menu-ficha.css", "css/catalogo-mestre.css", "css/bestiario.css", "css/criatura.css", "css/gaveta-ia.css", "css/localizacoes.css", "css/inventario-ficha.css", "css/assimilacoes.css", "css/cena-combate.css", "css/solo.css",
  "rpg/regras/criação de ficha.md", "rpg/regras/cálculos da ficha.md", "rpg/regras/dano, combate e testes.md", "rpg/regras/progressão de classe e subclasse.md", "rpg/regras/progressão de nível.md", "rpg/regras/tamanho-lancer.md", "rpg/regras/configuracoes-mestre.json",
  "corpo.svg", "moldura.svg", "cv.svg", "arabesco.svg", "cabecalho.svg", "scripts/vendor/sha1.min.js",
  "images/foto.jpg", "favicons/site/favicon.png", "favicons/site/favicon.svg",
  "favicons/rpg/favicon.png", "favicons/rpg/favicon.svg", "favicons/rpg/icone-192.png", "favicons/rpg/icone-512.png",
  "pdfs/Brasil Ecommerce - Analise de Produtos e Pedidos.pdf", "pdfs/Open Finance - Analise Financeira.pdf",
  "certificados/Certificado Analise de dados com Python.pdf", "certificados/Certificado Excel para análise de dados.pdf",
  "certificados/Certificado Gestao de Tempo.pdf", "certificados/Certificado Power BI.pdf",
  "rpg/assimilacoes/evolutivas.json", "rpg/assimilacoes/adaptativas.json", "rpg/assimilacoes/inoportunas.json", "rpg/progressao/arquetipos.json", "rpg/bestiario/criaturas.json", "rpg/menu-ficha.html", "rpg/ficha-rpg-editavel.html", "rpg/ficha-rpg-jogavel.html", "rpg/catalogo-mestre.html", "rpg/bestiario.html", "rpg/criatura.html", "rpg/criatura-editar.html", "rpg/localizacoes.html", "rpg/cena-combate.html", "rpg/solo.html", ...["eventos", "locais", "npcs", "reviravoltas", "ganchos", "clima", "tesouros", "perigos", "rumores", "sonhos", "comportamento-criaturas", "nhps", "nomes", "assimilacao-gatilhos", "salas", "armadilhas", "enigmas", "chefes", "inimigos", "ruinas", "mundo-sonhos", "localidades", "facoes", "faccoes-detalhes", "missoes", "viagem", "campanha", "criaturas-extras"].map((id) => `rpg/solo/tabelas/${id}.json`), "rpg/solo/loot-catalogo.json", ...["categorias", "acoes", "eventos"].map((id) => `rpg/downtime/${id}.json`),
  ...["1000409281", "1000409282", "1000409293", "1000409302", "1000409728", "1000409781", "1000409782", "1000410980", "1000411232", "1000411233", "1000411234", "1000411235", "1000411236", "1000411237"].map((nome) => `rpg/imagens/cenarios/${nome}.jpg`),
  ...["floresta", "rocha"].map((nome) => `rpg/imagens/terrenos/${nome}.svg`),
  ...["vigia-de-cinzas", "coracao-do-brejo", "cao-da-ferida", "costureira-rubra", "arauto-da-febre",
    "peregrino-do-ponteiro", "jardineiro-do-ocaso", "eco-das-horas", "guardiao-da-ampulheta", "mariposa-do-crepusculo",
    "escriba-sem-rosto", "bibliotecario-do-vazio", "mascara-interrogadora", "cartografo-cego", "coruja-de-vidro",
    "enguia-de-antena", "dancarino-de-estatica", "coro-das-frequencias", "motor-da-tempestade", "estilhaco-de-neon",
    "rasga-selo", "arauto-dos-susurros", "nekroklang", "susurros", "sarkoth",
    "lobo-da-estrada", "cao-selvagem-da-estrada", "lobo-faminto", "cobra-cinza", "crocodilo-da-pedreira", "lagarto-de-escamas-claras", "gaviao-da-serra", "gaviao-das-torres", "condor-das-torres", "vespa-de-carapaca", "aranha-gigante", "besouro-cinzenta", "bandido-cicatrizado", "bandido-da-estrada", "capanga-do-canion"].map((nome) => `rpg/imagens/bestiario/${nome}.webp`),
  "rpg/imagens/rituais/fundo-moldura.webp", "rpg/imagens/rituais/molduras/moldura.svg", "rpg/imagens/rituais/papel-rasgado.svg", "rpg/imagens/rituais/aura-chamas.svg", "rpg/imagens/rituais/aura-raios.svg", "rpg/imagens/rituais/aura-garras.svg", "rpg/imagens/rituais/aura-carnificina.svg",
  ...["configuracoes-mestre", "regras-catalogo", "interface-regras-catalogo", "moldura-simbolos", "tela-cheia", "armazenamento-fichas", "retrato-ficha", "fundo-ficha", "metadados-ficha", "simbolos-popups", "habilidades-ficha", "consequencias-rpg", "furtividade-guardados", "assimilacoes-catalogo", "assimilacoes-arte", "assimilacoes-ficha",
    "equipamentos-ficha", "tela-unica", "interface-tela-unica", "inventario-ficha", "interface-inventario", "progressao-ficha", "progressao-classes", "assistente-ficha-dados", "assistente-ficha", "visualizacao-progressao", "descricoes-caracteristicas", "ajuda-caracteristicas", "repositorio-fichas", "marcador-github", "importacao-github", "sincronizacao-fichas", "chao-ficha", "interface-sincronizacao", "menu-ficha", "catalogo-mestre", "bestiario", "criatura-ficha", "criatura-rolagem", "voltar", "localizacoes", "dado-3d", "rolagem-dados", "rolagem-pura", "propriedades-equipamento", "ajuste-dados", "offline", "cena-combate", "simulacao-combate", "interface-cena-combate", "solo", "downtime-solo", "downtime-sistema", "downtime-dados", "calendario-downtime", "interface-downtime", "combate-solo", "interface-combate-solo", "interface-mapa-solo", "calabouco-solo", "interface-calabouco-solo", "mundo-solo", "interface-mundo-solo", "sessao-solo", "opcoes-select", "cartao-personagem", "retrato-procedural", "ficha-gerada", "gerador-criaturas", "geradores-solo", "equipamento-solo", "itens-combate", "persistentes-combate", "gaveta-ia", "interface-solo", "validacao-ficha-solo"]
    .map((nome) => `scripts/${nome}.js`),
  "rpg/imagens/rituais/otimizados/circulos-popup.webp", "rpg/imagens/rituais/otimizados/letras-popup.webp",
  "rpg/imagens/rituais/otimizados/letras-fundo-1.svg", "rpg/imagens/rituais/otimizados/letras-fundo-2.svg",
  "rpg/imagens/rituais/otimizados/faixa-horizontal.svg", "rpg/imagens/rituais/otimizados/faixa-vertical.svg",
  "rpg/imagens/rituais/otimizados/faixa-dourada-horizontal.svg", "rpg/imagens/rituais/otimizados/faixa-dourada-vertical.svg",
  ...Array.from({ length: 33 }, (_, i) => `rpg/imagens/rituais/otimizados/ritual-${String(i + 1).padStart(2, "0")}.webp`),
  ...[..."abcdefghijklmnopqrstuvwxyz".split(""), "dois-pontos", "exclamacao", "interrogacao", "ponto", "ponto-e-virgula", "virgula"].map((letra) => `rpg/imagens/rituais/alfabeto/simbolo-${letra}.svg`),
  ...["aguia", "alto-reflexo", "anatomica", "anfibia", "astuta", "atenta", "atrofiada", "calcificada", "capivara", "cavalo", "corroida", "desfocada", "desgastada", "desordenada", "esguia", "fauna", "feromonios", "fisiologica", "flora", "fungi", "girafa", "gisoles-vegetal", "hedionda", "imponente", "inquieta", "insegura", "instavel", "involuntaria", "marinha", "preguica", "presa", "primata", "pujante", "reptil", "sensitiva", "sensivel", "silvestre", "sudoripara", "vigorosa"].map((id) => `rpg/imagens/assimilacoes/otimizados/${id}.webp`)
];

// Imagens de equipamentos referenciadas pelos JSONs (relativas a rpg/imagens); precisam funcionar sem rede.
const imagensEquipamentos = [
  ["armadura/capacetes", ["Capacete (10).png", "Capacete (11).png", "Capacete (12).png", "Capacete (13).png", "Capacete (14).png", "Capacete (15).png", "Capacete (16).png", "Capacete (17).png", "Capacete (18).png", "Capacete (2).png", "Capacete (3).png", "Capacete (4).png", "Capacete (5).png", "Capacete (6).png", "Capacete (7).png", "Capacete (8).png", "Capacete (9).png", "Capacete.png", "Capate (1).png"]],
  ["armadura/pernas", ["Leve.png", "Normal.png", "Ocultista Leve.png", "Ocultista Normal.png", "Ocultista Pesada.png", "Padrão.png", "Pesada.png"]],
  ["itens/catalogo", ["007a5abfa17486787ea316f15ceb2d35a4bfcf68274f059fc79f6e437a2d1927", "06ec1c5ab5a6910a72daf75600225dad7f5897d9891bd6555fff163f538b88a6", "11b1835657f979f2af1c3ea94bf3b68ab32f8c9da4c21b102047c2184d2375d0", "173451f721dfe3d65f9b71c6462a59723e606421b30d6f346624a3b7a7d0b4d9", "1bfb07dbc1dca89a9d1e059cbbe6ce6ab2bb20f7f262e841e6c1341e228edd2c", "1d197fa25f9f4498d8a28c134fd5a61fef71f9935dd5c24dc0dda97099d01f35", "20e3bb8e6fed4838890622e193aa08c42a9795f175df9b01ef7f4529cb71dc43", "3e35de93f9fe15f2ddc98c63436b7d9f7cebdbf4086f961bdc2def5e27a406d1", "5874d8d71d8b6a3beab871d6784a422be533915c1404e7d8994e616a6b87ae58", "657b59b5ffbb463f3ceddfed17cb2131954607fe6e2ad0e0d0b3eb56a6af5b89", "81918968752afe8c55bc17c6683cb367402ee46913701f89f29355fd4f922f08", "95302a0baa34d70112d3f70a2f4812ce2db70c0a70cf3636a243c344eb7c1421", "a330ad46b04b3117789ea4bd17a6f9a97c4d10756a00c1f80a60ef50de5c7140", "b0cbdb2bd155e58b343a8a942dace36e38df7464571b748501a132d01e7cb8fb", "bb06a568c279f431dadad4501871797941e89719e7757db2f3582357ef38c518", "c491324d0b18edaa8fe482ef9bb308e128d22b5e7fd871f8ea9fd5cf4509d611", "c5456b137179d230ca7ca4a5afd6771290feafc143cf404811e85bb20c1e1cc7", "cbf3e0a708fe6a93cb673fcdaca690338a2e8245b86638ea2454ad6d240837ba", "cc8b68f4fe6c809367886b076cabafc033758594cff0814b6373143ef26a5775", "eeac0333042a6c19d5444a109c39d1bc3131626e0a1a3ceac201f88dc4cc8bed", "ef4a69f7cd9a7e40a1a966672c6476a0601e00b7a7256c65c0e92ee69649beb2", "f5ea56f8d1283ff4218d4369fd3c407c197f51073b23ca0c782f3effaaab9066"], (nome) => `recurso-${nome}.jpg`],
  ["mochilas/costas", ["3V G Paratus.png", "5.11 Tactical Rush.png", "6SH118.png", "Army Pack.png", "Attack Inventory.png", "Beta 2.png", "COMM 3 BVS.png", "Camelbak Tri Zip.png", "Day Pack.png", "Dragon Egg MkII.png", "Duffel.png", "Eberlestock F5.png", "F4 Terminator.png", "Flyye MBSS.png", "Gruppa 99 T20.png", "Gruppa 99 T30.png", "Gruppa 99 T31.png", "Gunslinger.png", "Hazard 4 Takedown.png", "Hazard Drawbridge.png", "Hazard Pillbox.png", "LBT-1476A 3Day Miliatry.png", "LBT-1476A 3Day.png", "LBT-2670.png", "LK 3F.png", "Mystery Ranch 2 Day Assault Pack.png", "Mystery Ranch NICE Frame Load Sling.png", "Mystery Ranch Terraframe.png", "Oakley Mechanism.png", "Partizans.png", "Pilgrim.png", "Ranch Blackjack.png", "SATL Foliage.png", "Sanitar.png", "Santas Pilgrim.png", "ScavBP.png", "Sling.png", "T Bag.png", "Tasmanian Tiger.png", "Tasmanian trooper.png", "Tehinkom RK PT.png", "Vertx Ready.png", "Wartech Berkut VV 102.png"]],
  ["mochilas/rigs", ["Rig (1).png", "Rig (10).png", "Rig (11).png", "Rig (12).png", "Rig (13).png", "Rig (14).png", "Rig (15).png", "Rig (16).png", "Rig (17).png", "Rig (18).png", "Rig (19).png", "Rig (2).png", "Rig (20).png", "Rig (21).png", "Rig (22).png", "Rig (23).png", "Rig (24).png", "Rig (25).png", "Rig (26).png", "Rig (27).png", "Rig (28).png", "Rig (29).png", "Rig (3).png", "Rig (4).png", "Rig (5).png", "Rig (6).png", "Rig (7).png", "Rig (8).png", "Rig (9).png"]]
].flatMap(([pasta, nomes, nome = (arquivo) => arquivo]) => nomes.map((arquivo) => `rpg/imagens/${pasta}/${nome(arquivo)}`));
arquivos.push(...imagensEquipamentos);

const fontes = [
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
  "https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&display=swap",
  "https://fonts.googleapis.com/css2?family=New+Rocker&display=swap"
];

let sincronizacao;

// Descobre as classes a partir de arquetipos.json e guarda cada arquivo de progressão e as bases das habilidades.
async function precarregarProgressao(cache) {
  const url = (caminho) => new URL(caminho, self.registration.scope).href;
  const ler = async (caminho) => {
    try {
      const resposta = await fetch(url(caminho));
      if (!resposta || !resposta.ok) return null;
      await cache.put(url(caminho), resposta.clone());
      return await resposta.json();
    } catch {
      return null;
    }
  };
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const regras = await ler("rpg/progressao/arquetipos.json");
  const classes = [...new Set(Object.values(regras?.arquetipos || {}).flat().map(normalizar).filter(Boolean))];
  const habilidades = new Set();
  await Promise.all(classes.map(async (classe) => {
    const arquivo = await ler(`rpg/progressao/${classe}.json`);
    for (const item of arquivo?.habilidades || []) habilidades.add(normalizar(item.nome).replace(/ /g, "_"));
  }));
  await Promise.all([...habilidades].map((nome) => ler(`rpg/equipamentos/Habilidades/${nome}.json`)));
}

self.addEventListener("install", (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(VERSAO);
    await cache.addAll(arquivos.map((caminho) => new URL(caminho, self.registration.scope).href));
    await precarregarProgressao(cache);
    for (const url of fontes) {
      const resposta = await fetch(url);
      if (!resposta.ok) throw new Error(`Fonte indisponível: HTTP ${resposta.status}`);
      const css = await resposta.clone().text();
      await cache.put(url, resposta);
      const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((item) => item[1]))];
      await cache.addAll(urls);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil((async () => {
    const dados = await snapshot();
    const nomes = await caches.keys();
    if (dados && await caches.has(dados.cache)) {
      const destino = await caches.open(dados.cache);
      for (const nome of nomes.filter((item) => item.startsWith("site-") && item !== VERSAO)) {
        const antigo = await caches.open(nome);
        for (const item of dados.tree) {
          if (item.type !== "blob" || !/^rpg\/(?:imagensPersonagens|imagens\/(?:personagens|npcs))\/[a-z0-9-]+\.png$/i.test(item.path)) continue;
          const url = new URL(item.path, self.registration.scope).href;
          const alias = new URL(item.path.replace(/^rpg\/imagensPersonagens\//i, "rpg/imagens/npcs/"), self.registration.scope).href;
          const imagem = await antigo.match(url);
          if (imagem && !await destino.match(url)) await destino.put(url, imagem.clone());
          if (imagem && alias !== url && !await destino.match(alias)) await destino.put(alias, imagem);
        }
      }
    }
    await self.clients.claim();
    for (const nome of nomes) {
      if (nome.startsWith("site-") && nome !== VERSAO) await caches.delete(nome);
    }
  })());
});

async function snapshot() {
  const cache = await caches.open(META);
  const resposta = await cache.match(chaveMeta);
  return resposta ? resposta.json() : null;
}

function urlBruta(caminho, referencia = "master") {
  return BRUTO.replace(/master\/$/, `${referencia}/`) + caminho.split("/").map(encodeURIComponent).join("/");
}

async function atualizarRetratos(itens, anteriores = [], cacheDados, cacheAnterior, referencia) {
  const shasAntigos = new Map(anteriores.map((item) => [item.path, item.sha]));
  const shasAtuais = new Map(itens.filter((item) => item.type === "blob").map((item) => [item.path, item.sha]));
  const personagens = itens.filter((item) => item.type === "blob" && /^rpg\/(personagens|npcs)\/ficha-[a-z0-9-]+\.json$/i.test(item.path));
  const caminhos = new Map();
  for (const item of personagens) {
    const nome = item.path.split("/").pop().replace(/^ficha-/i, "").replace(/\.json$/i, "");
    const tipo = item.path.startsWith("rpg/npcs/") ? "npcs" : "personagens";
    const padrao = `rpg/imagens/${tipo}/${nome}.png`;
    if (!caminhos.has(padrao)) caminhos.set(padrao, false);
    const resposta = await cacheDados.match(urlBruta(item.path));
    if (!resposta) throw new Error(`Ficha ausente da cópia offline: ${item.path}`);
    const ficha = await resposta.json();
    if (typeof ficha.retrato === "string" && /^(?:imagensPersonagens|imagens\/(?:personagens|npcs))\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(ficha.retrato)) {
      const original = `rpg/${ficha.retrato}`;
      const migrado = original.replace(/^rpg\/imagensPersonagens\//i, "rpg/imagens/npcs/");
      caminhos.set(shasAtuais.has(migrado) ? migrado : original, true);
    }
  }
  for (const [caminho, obrigatorio] of caminhos) {
    if (!shasAtuais.has(caminho)) {
      if (obrigatorio) throw new Error(`Retrato ausente no repositório: ${caminho}`);
      continue;
    }
    const url = new URL(caminho, self.registration.scope).href;
    const alias = caminho.replace(/^rpg\/imagensPersonagens\//i, "rpg/imagens/npcs/");
    const urlAlias = new URL(alias, self.registration.scope).href;
    let imagem = cacheAnterior && shasAtuais.get(caminho) === shasAntigos.get(caminho)
      ? await cacheAnterior.match(url) : null;
    if (!imagem) imagem = await fetch(urlBruta(caminho, referencia));
    if (imagem.ok) {
      await cacheDados.put(url, imagem.clone());
      if (alias !== caminho) await cacheDados.put(urlAlias, imagem);
    }
    else throw new Error(`Retrato ${caminho}: HTTP ${imagem.status}`);
  }
}

async function atualizar(notificar, token = null) {
  const resposta = await fetch(ARVORE, { cache: "no-store", ...(token
    ? { headers: { Authorization: `Bearer ${token}` }, redirect: "error" } : {}) });
  if (!resposta.ok) throw new Error(`GitHub respondeu HTTP ${resposta.status}`);
  const arvore = await resposta.json();
  if (arvore.truncated || !Array.isArray(arvore.tree) || !arvore.sha) throw new Error("O GitHub retornou uma lista incompleta");
  const itens = arvore.tree.filter((item) => item.type === "blob" && /^rpg\/(personagens|npcs)\//.test(item.path));
  const equipamentos = arvore.tree.filter((item) => item.type === "blob" && /^rpg\/equipamentos\//.test(item.path));
  if (!itens.length && !equipamentos.length) throw new Error("Os dados de RPG ainda não foram publicados neste repositório");
  const anterior = await snapshot();
  if (anterior && anterior.sha === arvore.sha && await caches.has(anterior.cache)) {
    const cache = await caches.open(anterior.cache);
    await atualizarRetratos(arvore.tree, anterior.tree, cache, cache, arvore.sha);
    if (!anterior.retratosNoSnapshot) {
      const meta = await caches.open(META);
      await meta.put(chaveMeta, new Response(JSON.stringify({ ...anterior, retratosNoSnapshot: true }),
        { headers: { "Content-Type": "application/json" } }));
    }
    return;
  }
  const nomeCache = `${PREFIXO}${arvore.sha}`;
  const cache = await caches.open(nomeCache);
  const antigo = anterior && await caches.has(anterior.cache) ? await caches.open(anterior.cache) : null;
  const shasAntigos = new Map((anterior?.tree || []).map((item) => [item.path, item.sha]));
  let atual = 0;
  let indice = 0;
  let erroDownload;
  try {
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (indice < itens.length && !erroDownload) {
        const item = itens[indice++];
        try {
          const url = urlBruta(item.path);
          let arquivo = antigo && shasAntigos.get(item.path) === item.sha ? await antigo.match(url) : null;
          if (!arquivo) {
            arquivo = await fetch(urlBruta(item.path, arvore.sha));
            if (!arquivo.ok) throw new Error(`${item.path}: HTTP ${arquivo.status}`);
          }
          await cache.put(url, arquivo);
          notificar({ tipo: "progresso", atual: ++atual, total: itens.length });
        } catch (erro) {
          erroDownload = erro;
        }
      }
    }));
    if (erroDownload) throw erroDownload;
    if (antigo) {
      for (const item of equipamentos) {
        if (shasAntigos.get(item.path) !== item.sha) continue;
        const url = urlBruta(item.path);
        const arquivo = await antigo.match(url);
        if (arquivo) await cache.put(url, arquivo);
      }
    }
    await atualizarRetratos(arvore.tree, anterior?.tree, cache, antigo, arvore.sha);
    const meta = await caches.open(META);
    await meta.put(chaveMeta, new Response(JSON.stringify({ sha: arvore.sha, tree: arvore.tree, cache: nomeCache, retratosNoSnapshot: true }),
      { headers: { "Content-Type": "application/json" } }));
  } catch (erro) {
    if (!anterior || anterior.cache !== nomeCache) await caches.delete(nomeCache);
    throw erro;
  }
  if (anterior && anterior.cache !== nomeCache) {
    try {
      await caches.delete(anterior.cache);
    } catch (erro) {
      console.warn("Não foi possível remover a cópia offline anterior.", erro);
    }
  }
}

self.addEventListener("message", (evento) => {
  if (evento.data?.tipo !== "sincronizar" || !evento.ports[0]) return;
  const porta = evento.ports[0];
  const anterior = sincronizacao || Promise.resolve();
  const iniciar = () => {
    if (evento.data.token !== undefined && (typeof evento.data.token !== "string" || !evento.data.token.trim())) {
      throw new Error("O token informado para a atualização offline é inválido");
    }
    return atualizar((dados) => porta.postMessage(dados), evento.data.token);
  };
  const tarefa = anterior.then(iniciar, iniciar);
  sincronizacao = tarefa;
  evento.waitUntil(tarefa.then(
    () => porta.postMessage({ tipo: "pronto" }),
    (erro) => porta.postMessage({ tipo: "erro", mensagem: erro.message })
  ).finally(() => {
    if (sincronizacao === tarefa) sincronizacao = null;
    porta.close();
  }));
});

async function respostaOffline(request) {
  const dados = await snapshot();
  if (!dados) return null;
  const url = new URL(request.url);
  const cache = await caches.open(dados.cache);
  if (request.url.startsWith(BRUTO)) {
    const caminho = decodeURIComponent(url.pathname.slice(new URL(BRUTO).pathname.length));
    const resposta = await cache.match(urlBruta(caminho));
    if (resposta) return marcarOffline(resposta);
    if (!dados.tree.some((item) => item.path === caminho && item.type === "blob")) {
      return new Response("Arquivo não encontrado na cópia offline.", { status: 404 });
    }
    return null;
  }
  const prefixoApi = `${new URL(API).pathname}/`;
  if (url.origin !== "https://api.github.com" || !url.pathname.startsWith(prefixoApi)) return null;
  const pasta = decodeURIComponent(url.pathname.slice(prefixoApi.length));
  const item = dados.tree.find((entrada) => entrada.path === pasta);
  if (item?.type === "blob") {
    const resposta = await cache.match(urlBruta(pasta));
    return resposta && marcarOffline(resposta);
  }
  const prefixo = `${pasta}/`;
  const entradas = dados.tree.filter((entrada) => entrada.path.startsWith(prefixo)
    && !entrada.path.slice(prefixo.length).includes("/"))
    .map((entrada) => ({ name: entrada.path.slice(prefixo.length), type: entrada.type === "tree" ? "dir" : "file" }));
  if (!item || item.type !== "tree") return new Response("Pasta não encontrada na cópia offline.", { status: 404 });
  return new Response(JSON.stringify(entradas), { headers: { "Content-Type": "application/json" } });
}

function marcarOffline(resposta) {
  const headers = new Headers(resposta.headers);
  headers.set("X-LancerLore-Offline", "1");
  return new Response(resposta.body, { status: resposta.status, statusText: resposta.statusText, headers });
}

self.addEventListener("fetch", (evento) => {
  if (evento.request.method !== "GET" || evento.request.headers.has("Authorization")) return;
  const url = new URL(evento.request.url);
  const remoto = evento.request.url.startsWith(BRUTO)
    || (url.origin === "https://api.github.com" && url.pathname.startsWith(`${new URL(API).pathname}/`));
  if (remoto) {
    evento.respondWith((async () => {
      try {
        const resposta = await fetch(evento.request);
        if (resposta.ok || ![403, 429, 500, 502, 503, 504].includes(resposta.status)) return resposta;
        return await respostaOffline(evento.request) || resposta;
      } catch (erro) {
        const alternativa = await respostaOffline(evento.request);
        if (alternativa) return alternativa;
        throw erro;
      }
    })());
    return;
  }
  if (url.origin === self.location.origin) {
    evento.respondWith((async () => {
      const cache = await caches.open(VERSAO);
      const chave = new URL(url.pathname, url.origin).href;
      const imagensRituais = new URL("rpg/imagens/rituais/otimizados/", self.registration.scope).pathname;
      const alfabeto = new URL("rpg/imagens/rituais/alfabeto/", self.registration.scope).pathname;
      const imagensAssimilacoes = new URL("rpg/imagens/assimilacoes/otimizados/", self.registration.scope).pathname;
      if (url.pathname.startsWith(imagensRituais) || url.pathname.startsWith(alfabeto) || url.pathname.startsWith(imagensAssimilacoes)) {
        const salva = await cache.match(chave);
        if (salva) return salva;
      }
      const diretoriosRetratos = ["imagensPersonagens", "imagens/personagens", "imagens/npcs"];
      const diretorioRetrato = diretoriosRetratos.find((diretorio) =>
        url.pathname.startsWith(new URL(`rpg/${diretorio}/`, self.registration.scope).pathname));
      let exigirRetratoSnapshot = false;
      if (diretorioRetrato) {
        const prefixo = new URL(`rpg/${diretorioRetrato}/`, self.registration.scope).pathname;
        const nome = url.pathname.slice(prefixo.length);
        if (/^[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(nome)) {
          const dados = await snapshot();
          const caminhoImagem = `rpg/${diretorioRetrato}/${nome}`;
          const antigo = diretorioRetrato === "imagens/npcs" ? `rpg/imagensPersonagens/${nome}` : caminhoImagem;
          const sincronizado = dados?.tree.some((item) => item.type === "blob" && (item.path === caminhoImagem || item.path === antigo));
          if (sincronizado) {
            const cacheDados = await caches.open(dados.cache);
            exigirRetratoSnapshot = Boolean(dados.retratosNoSnapshot);
            const salva = await cacheDados.match(chave) || (!exigirRetratoSnapshot && await cache.match(chave));
            if (salva) return salva;
          }
        }
      }
      try {
        const resposta = await fetch(evento.request);
        if (resposta.ok) await cache.put(chave, resposta.clone());
        return resposta;
      } catch (erro) {
        const salva = !exigirRetratoSnapshot && await cache.match(chave);
        if (salva) return salva;
        throw erro;
      }
    })());
  } else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    evento.respondWith((async () => {
      const cache = await caches.open(VERSAO);
      try {
        const resposta = await fetch(evento.request);
        if (resposta.ok) await cache.put(evento.request, resposta.clone());
        return resposta;
      } catch (erro) {
        const salva = await cache.match(evento.request);
        if (salva) return salva;
        throw erro;
      }
    })());
  }
});
