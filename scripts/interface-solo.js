(async () => {
  if (typeof configuracoesMestre !== "undefined") await configuracoesMestre.pronto();
  const $ = (id) => document.getElementById(id);
  const idsTabelas = ["eventos", "locais", "npcs", "reviravoltas", "ganchos", "clima", "tesouros", "perigos", "rumores",
    "sonhos", "comportamento-criaturas", "nhps", "nomes", "assimilacao-gatilhos", "salas", "armadilhas", "enigmas", "chefes", "inimigos", "ruinas", "mundo-sonhos",
    "localidades", "facoes", "faccoes-detalhes", "missoes", "viagem", "campanha", "criaturas-extras"];
  const nomesListas = { fios: "Fios da trama", npcs: "NPCs", locais: "Locais" };
  const tabelas = new Map();
  const fontes = new Map();
  let estado = carregar();

  function aviso(texto) { $("status-solo").textContent = texto; }

  function carregar() {
    try {
      const salvo = localStorage.getItem(solo.chave);
      const lido = salvo ? solo.validar(JSON.parse(salvo)) : solo.novoEstado();
      if (lido.combate) combateSolo.validar(lido.combate);
      return lido;
    } catch {
      return solo.novoEstado();
    }
  }

  function salvar() {
    try { localStorage.setItem(solo.chave, JSON.stringify(estado)); }
    catch { aviso("Não foi possível salvar neste navegador."); }
    agendarGravacaoFicha();
  }

  let sincronizarCriadasInicial = null;
  let interfaceEquipamentos = null;
  let interfaceInventario = null;
  let interfaceCarregadaPara = null;
  let inventarioAlterado = false;

  // Id da ficha no IndexedDB: fichas do repositório viram `remoto:[npc:]arquivo` ao serem gravadas.
  function idFichaLocal(fonte) {
    if (fonte.id.startsWith("local:")) return fonte.id.slice(6);
    const caminho = fonte.id.replace(/^snapshot:/, "");
    return `remoto:${caminho.startsWith("rpg/npcs/") ? "npc:" : ""}${caminho.split("/").pop()}`;
  }

  // A mesma interface de equipamentos, mochila e colete da ficha jogável; as alterações voltam à ficha pelo `gravarFicha`.
  function iniciarInterfaceInventario() {
    const aoAlterar = () => { inventarioAlterado = true; agendarGravacaoFicha(); };
    interfaceEquipamentos = criarInterfaceEquipamentos({
      raiz: $("painel-equipamentos-solo"), defesa: $("solo-defesa"), aoAlterar,
      aoGuardar: (tipo, indice) => interfaceInventario.guardarEquipamento(tipo, indice),
      aoAtualizarDefesa: () => desenharDefesa()
    });
    interfaceInventario = criarInterfaceInventario({
      secao: document.querySelector(".secao-mochila"), secaoColete: document.querySelector(".secao-colete"),
      equipamentos: interfaceEquipamentos, defesa: $("solo-defesa"), aplicarColete: interfaceEquipamentos.aplicarColete, aoAlterar,
      identidadeChao: () => {
        const fonte = fonteAtual();
        return fonte ? chaoFicha.identidade(idFichaLocal(fonte), fonte.nome, localStorage, fonte.dados?.retrato) : null;
      },
      origemChao: () => fonteAtual()?.dados?.origemRepositorio || null,
      filtroChao: (entrada) => solo.visivelNoLocal(estado, entrada.id),
      aoVerChao: (itens) => marcarChao(itens),
      salvarAgora: async () => { await gravarFicha(true); return true; },
      pergaminhos: {
        bloqueio: () => (rituaisLiberados() ? "" : "Ainda não há rituais: eles só respondem depois que o MONISTA-1 se cria."),
        determinacao: () => estado.personagem?.determinacao || 0,
        gastarDeterminacao: (custo) => atualizar(solo.gastarDeterminacao(estado, custo)),
        rolarInspecionar: () => {
          const fonte = fonteAtual();
          if (!fonte) throw new Error("Escolha uma ficha.");
          const resolucao = equipamentoSolo.resolver(fonte, { tipo: "Teste", atributo: "mente", pericia: "inspecionar", dano: "", bonusDano: 0,
            cura: "", bonusCura: 0, ataque: true });
          return { total: resolucao.teste.total, texto: solo.textoTeste(resolucao, "Mente + Inspecionar", Number.NaN) };
        },
        perderDeterminacao: (dano) => atualizar(solo.perderDeterminacao(estado, dano)),
        aoAnalisar: (rolagem, custo, sanidade) => atualizar(solo.registrar(estado, "teste",
          `${rolagem.texto} · custo de aprender: ${custo} PD${sanidade?.dano ? ` · falha: −${sanidade.dano} PD de sanidade` : ""}`)),
        aoUsar: (ritual, custo) => atualizar(solo.registrar(estado, "acao", `${estado.personagem.nome} usou o pergaminho de ${ritual.nome} (${custo} PD).`)),
        aoAprender: (ritual, custo) => atualizar(solo.registrar(estado, "acao", `${estado.personagem.nome} aprendeu o ritual ${ritual.nome} (${custo} PD).`))
      }
    });
  }

  function carregarInterfaceInventario(forcar = false) {
    const fonte = fonteAtual();
    const chave = fonte?.dados?.inventario ? fonte.id : null;
    if (!forcar && chave === interfaceCarregadaPara) return;
    interfaceCarregadaPara = chave;
    const painel = $("painel-equipamentos-solo");
    painel.inert = !chave;
    if (!chave) return;
    try {
      $("solo-defesa").value = fonte.dados.recursos?.defesa ?? "";
      interfaceEquipamentos.carregar(fonte.dados.equipamentos, fonte.dados.inventario?.rig);
      interfaceInventario.carregar(fonte.dados.inventario);
    } catch (erro) {
      interfaceCarregadaPara = null;
      painel.inert = true;
      aviso(`Não foi possível abrir equipamentos e mochila: ${erro.message}`);
    }
  }

  let temporizadorFicha = null;
  let gravacaoFicha = Promise.resolve();

  function agendarGravacaoFicha() {
    clearTimeout(temporizadorFicha);
    temporizadorFicha = setTimeout(() => { gravacaoFicha = gravacaoFicha.then(gravarFicha); }, 400);
  }

  // Grava o que mudou no solo na ficha, pelo mesmo armazenamento da ficha jogável; fichas do repositório viram cópia local (`remoto:`).
  async function gravarFicha(forcar = false) {
    const fonte = fontes.get(estado.personagem?.fonte);
    if (!fonte || typeof armazenamentoFichas === "undefined") return;
    const instantaneo = estado;
    try {
      const repositorio = fonte.id.startsWith("snapshot:");
      let id = fonte.id.slice(fonte.id.indexOf(":") + 1);
      let base = fonte.dados;
      if (repositorio) {
        const arquivo = id.split("/").pop();
        const npc = id.startsWith("rpg/npcs/");
        id = `remoto:${npc ? "npc:" : ""}${arquivo}`;
        base = (await armazenamentoFichas.ler(id)) || { ...fonte.dados, origemRepositorio: { pasta: npc ? "NPCs" : "Personagens", arquivo } };
      } else {
        base = (await armazenamentoFichas.ler(id)) || fonte.dados;
      }
      if (inventarioAlterado && interfaceCarregadaPara === fonte.id) {
        base = { ...base, equipamentos: interfaceEquipamentos.coletar(), inventario: interfaceInventario.coletar() };
      }
      const novo = solo.aplicarNaFicha(base, instantaneo);
      if (JSON.stringify(novo) === JSON.stringify(base) && !forcar && !inventarioAlterado && !Object.keys(instantaneo.usados || {}).length) return;
      await armazenamentoFichas.salvar(id, novo, true);
      fonte.dados = novo;
      const mudouPelaInterface = inventarioAlterado;
      inventarioAlterado = false;
      estado = { ...estado, usados: solo.descontarUsados(estado.usados, instantaneo.usados) };
      try { localStorage.setItem(solo.chave, JSON.stringify(estado)); } catch { /* o aviso já foi dado ao salvar */ }
      desenharInventario();
      if (!mudouPelaInterface || Object.keys(instantaneo.usados || {}).length) carregarInterfaceInventario(true);
      if (repositorio) {
        fontes.delete(fonte.id);
        fontes.set(`local:${id}`, { ...fonte, id: `local:${id}` });
        estado = { ...estado, personagem: { ...estado.personagem, fonte: `local:${id}` } };
        fonteAssimilacao = `local:${id}`;
        try { localStorage.setItem(solo.chave, JSON.stringify(estado)); } catch { /* o aviso já foi dado ao salvar */ }
        desenharSeletorFichas();
        aviso("Ficha gravada como cópia local; o arquivo do repositório não muda.");
      } else {
        aviso("Ficha gravada.");
      }
    } catch (erro) {
      aviso(`Não foi possível gravar a ficha: ${erro.message}`);
    }
  }

  let cancelarDados = null;
  function animarDados(resolucao) {
    if (cancelarDados) cancelarDados();
    cancelarDados = null;
    if (!$("dado-3d").checked || typeof window.animarDados3D !== "function") return;
    const dados = (resolucao.dados || []).map((d) => ({ canvas: document.createElement("canvas"), lados: d.lados, valor: d.valor, critico: d.critico, dano: d.tipo === "dano", cura: d.tipo === "cura" }));
    if (!dados.length) return;
    $("area-dados").hidden = false;
    const reduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    cancelarDados = window.animarDados3D(dados, !reduzido, { ficha: document.querySelector("main"), painel: $("painel-dados"), area: $("area-dados") });
    setTimeout(() => { if (cancelarDados) { cancelarDados(); cancelarDados = null; } }, 4500);
  }
  function rolarComModificadores(fonte, acao) {
    const resolucao = equipamentoSolo.resolver({ ...fonte, ativos: estado.ativos || [] }, { ...acao, ...solo.modificadoresRolagem(estado, acao) });
    animarDados(resolucao);
    return resolucao;
  }
  function atualizar(novo) {
    const antes = estado;
    estado = novo;
    salvar();
    desenhar();
    window.soloTelaGancho?.aoMudar(antes, novo);
  }

  function adicionarFonte(id, dados, tipo) {
    const nome = dados?.identificacao?.nome;
    if (typeof nome === "string" && nome.trim() && !fontes.has(id)) fontes.set(id, { id, nome, dados, tipo });
  }

  // Mesma ficha pode existir como cópia local e como arquivo do repositório; mostra uma só por nome e tipo (a atual, depois a local).
  function fontesVisiveis() {
    const atual = estado.personagem?.fonte || "";
    const escolhidas = new Map();
    for (const f of fontes.values()) {
      const chave = `${f.tipo}|${f.nome.trim().toLocaleLowerCase("pt-BR")}`;
      const anterior = escolhidas.get(chave);
      const pontos = (x) => (x.id === atual ? 2 : x.id.startsWith("local:") ? 1 : 0);
      if (!anterior || pontos(f) > pontos(anterior)) escolhidas.set(chave, f);
    }
    return [...escolhidas.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }

  function desenharGaleriaFichas(visiveis, atual) {
    const raiz = $("galeria-fichas");
    const cartoes = visiveis.map((f) => ({ f, c: cartaoPersonagem.montar(f.dados) }));
    const assinatura = JSON.stringify([atual, cartoes.map(({ f, c }) => [f.id, f.nome, f.tipo, c?.nivel, c?.classe, c?.retrato?.length])]);
    if (raiz.dataset.assinatura === assinatura) return;
    raiz.dataset.assinatura = assinatura;
    const grupos = [["Personagem", "Personagens"], ["NPC", "NPCs"]].map(([tipo, titulo]) => {
      const itens = cartoes.filter(({ f }) => f.tipo === tipo);
      if (!itens.length) return null;
      const secao = document.createElement("section");
      const h = document.createElement("h3");
      h.textContent = titulo;
      const lista = document.createElement("div");
      lista.className = "galeria-fichas-lista";
      lista.append(...itens.map(({ f, c }) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "galeria-ficha";
        b.setAttribute("aria-pressed", String(f.id === atual));
        const moldura = document.createElement("span");
        moldura.className = "galeria-ficha-retrato";
        if (c?.retrato) {
          const img = document.createElement("img");
          img.src = c.retrato;
          img.alt = "";
          img.loading = "lazy";
          moldura.append(img);
        } else moldura.textContent = f.nome.trim().charAt(0).toLocaleUpperCase("pt-BR");
        const nome = document.createElement("strong");
        nome.textContent = f.nome;
        const detalhe = document.createElement("small");
        detalhe.textContent = [c?.nivel && `Nível ${c.nivel}`, c?.classe].filter(Boolean).join(" · ") || tipo;
        b.append(moldura, nome, detalhe);
        b.addEventListener("click", () => {
          $("ficha").value = f.id;
          $("ficha").dispatchEvent(new Event("change"));
        });
        return b;
      }));
      secao.append(h, lista);
      return secao;
    }).filter(Boolean);
    raiz.replaceChildren(...grupos);
  }

  function desenharSeletorFichas() {
    const atual = estado.personagem?.fonte || "";
    const visiveis = fontesVisiveis();
    const opcoes = [new Option("Nenhum (sem ficha)", "", false, !atual), ...visiveis
      .map((f) => new Option(`${f.nome} · ${f.tipo}`, f.id, false, f.id === atual))];
    if (atual && !visiveis.some((f) => f.id === atual)) opcoes.push(new Option(`${estado.personagem.nome} (ficha indisponível)`, atual, false, true));
    opcoesSelect.atualizar($("ficha"), opcoes);
    desenharGaleriaFichas(visiveis, atual);
  }

  const pastaCenarios = "../rpg/imagens/cenarios/";

  function desenharCenario() {
    const atual = estado.cenario || "";
    const seletor = $("cenario");
    if (atual && ![...seletor.options].some((o) => o.value === atual)) seletor.append(new Option(localizacoes.nomeLegivel(atual), atual));
    seletor.value = atual;
    const imagem = $("cenario-imagem");
    imagem.hidden = !atual;
    if (atual) { imagem.src = pastaCenarios + encodeURIComponent(atual); imagem.alt = localizacoes.nomeLegivel(atual); }
  }

  async function carregarCenarios() {
    try {
      const nomes = await localizacoes.listar();
      $("cenario").replaceChildren(new Option("Nenhum", ""), ...nomes.map((n) => new Option(localizacoes.nomeLegivel(n), n)));
      desenharCenario();
    } catch (erro) { aviso(`Cenários indisponíveis: ${erro.message}`); }
  }

  async function carregarFichas() {
    try {
      for (const ficha of await armazenamentoFichas.listar()) {
        adicionarFonte(`local:${ficha.id}`, await armazenamentoFichas.ler(ficha.id), ficha.npc ? "NPC" : "Personagem");
      }
      if ("caches" in window) {
        const meta = await caches.open("fichas-meta-v1");
        const resposta = await meta.match(new URL("../snapshot-fichas", location.href).href);
        const snapshot = resposta ? await resposta.json() : null;
        if (Array.isArray(snapshot?.tree) && typeof snapshot.cache === "string") {
          const cache = await caches.open(snapshot.cache);
          for (const item of snapshot.tree) {
            if (item.type !== "blob" || !/^rpg\/(personagens|npcs)\/ficha-[a-z0-9-]+\.json$/i.test(item.path)) continue;
            const npc = item.path.startsWith("rpg/npcs/");
            const arquivo = item.path.split("/").pop();
            if (fontes.has(`local:remoto:${npc ? "npc:" : ""}${arquivo}`)) continue;
            const salvo = await cache.match(`https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/${item.path}`);
            if (salvo) adicionarFonte(`snapshot:${item.path}`, await salvo.json(), npc ? "NPC" : "Personagem");
          }
        }
      }
    } catch (erro) {
      aviso(`Não foi possível ler todas as fichas: ${erro.message}`);
    }
    if (estado.combate && (estado.combate.tamanhos !== 1 || estado.combate.morrendoVersao !== 1)) {
      try {
        let migrado = combateSolo.migrarTamanhos(estado.combate, (p) => p.tamanho ?? p.dados?.tamanho
          ?? fontes.get(p.lado === "jogador" ? estado.personagem?.fonte : p.fonteId)?.dados?.identificacao?.tamanho
          ?? (p.tipo === "criatura" ? 1 : 0.5));
        migrado = combateSolo.migrarMorrendo(migrado);
        const atualizado = { ...estado, combate: migrado };
        localStorage.setItem(solo.chave, JSON.stringify(atualizado));
        estado = atualizado;
        const mensagem = migrado.historico[migrado.historico.length - 1];
        if (/^(Tamanhos atualizados;|Morrendo reposicionados:)/.test(mensagem)) aviso(mensagem);
      } catch (erro) {
        aviso(`Não foi possível atualizar a batalha salva: ${erro.message}`);
        return;
      }
    }
    desenharSeletorFichas();
    desenharPericias();
    desenhar();
    desenharAcoes();
    if (sincronizarCriadasInicial) await sincronizarCriadasInicial();
    selecionarFichaCriada();
  }

  const chaveCriacao = "solo-criar-ficha";

  // Depois do assistente, escolhe como personagem a ficha nova que apareceu no armazenamento.
  function selecionarFichaCriada() {
    let anteriores = null;
    try { anteriores = JSON.parse(sessionStorage.getItem(chaveCriacao) || "null"); sessionStorage.removeItem(chaveCriacao); } catch { return; }
    if (!Array.isArray(anteriores)) return;
    const nova = [...fontes.values()].filter((f) => f.id.startsWith("local:") && !anteriores.includes(f.id) && f.tipo === "Personagem").pop();
    if (!nova) return aviso("Nenhuma ficha nova foi criada.");
    $("ficha").value = nova.id;
    $("ficha").dispatchEvent(new Event("change"));
    aviso(`Ficha criada: ${nova.nome}. Ela já é o personagem do solo.`);
  }

  const documentosRegras = ["criação de ficha.md", "cálculos da ficha.md", "dano, combate e testes.md", "progressão de nível.md", "progressão de classe e subclasse.md"];

  // As regras são lidas dos mesmos arquivos de rpg/regras/, sem copiar o texto.
  function iniciarRegrasEAjuda() {
    const mostrarAjuda = () => {
      $("ajuda-teste").textContent = [$("atributo").value, $("pericia").value].filter(Boolean).map((c) => descricoesCaracteristicas[c] && `${c.charAt(0).toUpperCase()}${c.slice(1)}: ${descricoesCaracteristicas[c]}`).filter(Boolean).join("\n");
    };
    $("ajuda-teste").style.whiteSpace = "pre-line";
    $("atributo").addEventListener("change", mostrarAjuda);
    $("pericia").addEventListener("change", mostrarAjuda);
    new MutationObserver(mostrarAjuda).observe($("pericia"), { childList: true });
    mostrarAjuda();
    $("regra").replaceChildren(...documentosRegras.map((nome) => new Option(nome.replace(/\.md$/, ""), nome)));
    const ler = async () => {
      try {
        const r = await fetch(`../rpg/regras/${encodeURIComponent($("regra").value)}`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        $("regra-texto").textContent = await r.text();
      } catch (erro) { $("regra-texto").textContent = `Não foi possível abrir as regras: ${erro.message}`; }
    };
    $("regra").addEventListener("change", ler);
    $("regra-detalhes").addEventListener("toggle", () => { if ($("regra-detalhes").open && !$("regra-texto").textContent) ler(); });
  }

  function iniciarCriacaoEsincronizacao() {
    $("criar-personagem").addEventListener("click", () => {
      try { sessionStorage.setItem(chaveCriacao, JSON.stringify([...fontes.keys()])); } catch { /* segue sem selecionar a ficha nova */ }
      location.href = "ficha-rpg-editavel.html?solo=1";
    });
    window.addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
    $("gravar-ficha-agora").addEventListener("click", async () => {
      await gravarFicha(true);
    });
    if (typeof criarInterfaceSincronizacao !== "function") return;
    const idLocal = () => {
      const fonte = estado.personagem?.fonte || "";
      return fonte.startsWith("local:") ? fonte.slice(6) : null;
    };
    criarInterfaceSincronizacao({
      acoes: $("sincronizacao-ficha"),
      chave: idLocal,
      disponivel: () => Boolean(fontes.get(estado.personagem?.fonte)),
      salvar: async () => {
        clearTimeout(temporizadorFicha);
        await gravacaoFicha;
        await gravarFicha(true);
        if (!idLocal()) { $("status-ficha").textContent = "A ficha não ficou salva neste navegador; nada foi sincronizado."; return false; }
        return true;
      },
      substituirFicha: async (operacao) => { await operacao(); location.reload(); },
      validar: validacaoFichaSolo.valida,
      mostrarStatus: (texto) => { $("status-ficha").textContent = texto; }
    });
  }

  function desenharPericias() {
    const fonte = fontes.get(estado.personagem?.fonte);
    const select = $("pericia");
    const anterior = select.value;
    const pericias = fonte ? Object.keys(simulacaoCombate.perfil(fonte).pericias).sort((a, b) => a.localeCompare(b, "pt-BR")) : [];
    opcoesSelect.atualizar(select, pericias.map((p) => new Option(p.charAt(0).toUpperCase() + p.slice(1), p)));
    if (pericias.includes(anterior)) select.value = anterior;
    select.disabled = $("testar").disabled = !fonte;
  }

  let assimilacao = null;
  // Cartão visual do personagem: retrato, fundo e barras de Vida e Determinação lidos da ficha.
  function desenharCartao(dados) {
    const raiz = $("cartao-personagem");
    const c = cartaoPersonagem.montar(dados);
    raiz.hidden = !c;
    if (!c) { raiz.replaceChildren(); return; }
    raiz.style.backgroundImage = c.fundo ? `linear-gradient(rgba(0,0,0,.65),rgba(0,0,0,.65)), url("${c.fundo}")` : "";
    const img = document.createElement("img");
    img.alt = `Retrato de ${c.nome}`;
    img.width = img.height = 64;
    img.hidden = !c.retrato;
    if (c.retrato) img.src = c.retrato;
    const info = document.createElement("div");
    const titulo = document.createElement("strong");
    titulo.textContent = c.nome;
    const sub = document.createElement("span");
    sub.textContent = ["nível " + c.nivel, c.classe, c.subclasse].filter(Boolean).join(" · ");
    const barra = (nome, b) => {
      const el = document.createElement("div");
      el.className = `cartao-barra cartao-${b.estado}`;
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", `${nome} ${b.atual} de ${b.maximo}`);
      const preenchimento = document.createElement("span");
      preenchimento.style.width = `${b.pct}%`;
      el.append(preenchimento);
      return el;
    };
    info.append(titulo, sub, barra("Vida", c.vida), barra("Determinação", c.determinacao));
    raiz.replaceChildren(img, info);
  }

  let fonteAssimilacao = null;

  const nomesCartas = (cartas) => cartas.map((c) => `${assimilacoesCatalogo.porId(c.id)?.nome || c.id} (nível ${Math.max(...c.niveis)})`).join(", ") || "nenhuma";

  // Reaproveita a gaveta e o teste de Assimilação da ficha; o campo de PD escondido avisa o componente quando a PD do solo muda.
  function iniciarAssimilacao() {
    if (typeof assimilacoesFicha === "undefined" || typeof assimilacoesCatalogo === "undefined") return;
    assimilacao = assimilacoesFicha.criar({
      raiz: document.body,
      atual: $("assimilacao-pd"),
      maximo: $("assimilacao-pd-max"),
      aoAlterar: () => {
        try {
          const antes = estado.personagem.assimilacoes.cartas;
          const novo = solo.definirAssimilacoes(estado, assimilacao.coletar());
          atualizar(solo.registrar(novo, "assimilacao", `Cartas de Assimilação: ${nomesCartas(novo.personagem.assimilacoes.cartas)} (antes: ${nomesCartas(antes)}).`));
        } catch (erro) { aviso(erro.message); }
      },
      fontes: () => {
        const dados = fonteAtual()?.dados;
        return dados ? [["emocao", "Emoção"], ["aptidao", "Aptidão"]].map(([chave, nome]) => ({ nome, lados: Number(dados.dataLados?.[chave] ?? dados.atributos?.[chave] ?? dados.pericias?.[chave]) }))
          .filter((f) => f.lados >= 2) : [];
      },
      animar: () => {
        let preferencia = null;
        try { preferencia = localStorage.getItem("ficha-rpg-animacao-dados"); } catch { /* usa o padrão do sistema */ }
        return preferencia ? preferencia === "ativada" : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      }
    });
    assimilacoesCatalogo.carregar().then(() => assimilacao.carregar(estado.personagem?.assimilacoes)).catch(() => aviso("Não foi possível carregar as cartas de Assimilação."));
    $("abrir-assimilacoes").addEventListener("click", () => assimilacao.abrir());
  }

  function sincronizarAssimilacao() {
    const p = estado.personagem;
    $("assimilacao-solo").hidden = !p || !assimilacao;
    if (!p || !assimilacao) { fonteAssimilacao = null; return; }
    const campo = $("assimilacao-pd");
    const anterior = Number(campo.value);
    $("assimilacao-pd-max").value = p.determinacaoMaxima;
    if (fonteAssimilacao !== p.fonte) {
      fonteAssimilacao = p.fonte;
      campo.value = p.determinacao;
      assimilacao.carregar(p.assimilacoes);
    } else if (anterior !== p.determinacao) {
      campo.value = p.determinacao;
      if (assimilacoesFicha.limiarAtingido(anterior, p.determinacao, p.determinacaoMaxima)) {
        estado = solo.registrar(estado, "assimilacao", `A Determinação caiu para ${p.determinacao} de ${p.determinacaoMaxima} PD (5% ou menos): limiar de Assimilação atingido.`);
        salvar();
      }
      campo.dispatchEvent(new Event("change"));
    }
    $("resumo-assimilacoes").textContent = `Cartas: ${nomesCartas(p.assimilacoes?.cartas || [])}.`;
  }

  let acoes = [];
  let encontroAtual = null;
  const painelCombate = criarCombateSolo({ obterEstado: () => estado, atualizar: (novo) => atualizar(novo), obterFonte: () => fonteComAtivos(), obterFontes: () => fontes,
    obterAcoes: () => acoes, obterEncontro: () => encontroAtual, aviso, miniatura: (o) => miniaturaCombatente(o),
    aoVencer: () => {
      encontroAtual = null;
      const sala = estado.calabouco && calaboucoSolo.salaAtual(estado.calabouco);
      if (sala && !sala.resolvida && ["combate", "chefe"].includes(sala.tipo)) atualizar(calaboucoSolo.resolver(estado));
      window.soloTelaGancho?.aoVitoria();
    },
    aoTerminar: (segundos) => painelMundo?.passarHoras(segundos / 3600),
    rituaisLiberados: () => rituaisLiberados(),
    levarLoot: async (itens) => {
      await chaoRepositorio().adicionar(itens.map(({ tipo, item }) => ({ tipo, item })));
      atualizar(solo.registrar(estado, "loot", `Loot do combate deixado no chão: ${itens.map((i) => i.nome).join(", ")}.`));
      await desenharChao();
    } });
  const painelMapa = criarMapaSolo({ obterEstado: () => estado, atualizar: (novo) => atualizar(novo), aoMover: () => painelMundo?.passarHoras(1 / 6),
    obterJogador: () => miniaturaJogador(), obterMarcadores: () => window.soloTelaGancho?.marcadores() || [], aoMarcador: (m, botao) => window.soloTelaGancho?.aoMarcador(m, botao) });
  const fonteAtual = () => fontes.get(estado.personagem?.fonte);
  const fonteComAtivos = () => { const f = fonteAtual(); return f ? { ...f, ativos: estado.ativos || [] } : f; };
  const painelCalabouco = interfaceCalaboucoSolo.criar({ $, obterEstado: () => estado, atualizar: (novo) => atualizar(novo), aviso,
    aoMover: () => painelMundo?.passarHoras(1 / 6),
    aoEscolher: (sala, botao) => window.soloTelaGancho?.aoSala(sala, botao), icone: (sala, trancada) => window.soloTelaGancho?.iconeSala(sala, trancada) || (sala.visitada ? "" : "?"),
    aoEnfrentar: async (sala) => {
      const nivel = estado.calabouco.nivel;
      encontroAtual = geradoresSolo.gerar("encontro", tabelas, { semente: (estado.calabouco.semente + sala.n * 131) >>> 0, nivel, chefe: sala.tipo === "chefe", paranormais: rituaisLiberados(),
        bestiario: await carregarExterno("bestiario", "bestiario/criaturas.json"), catalogo: await carregarExterno("catalogo", "solo/loot-catalogo.json") });
      window.soloGuardarCriaturasGeradas?.(encontroAtual);
      $("combate-iniciar").click();
    },
    aoSair: async (itens) => {
      if (!itens.length) return;
      await chaoRepositorio().adicionar(itens.map(({ tipo, item }) => ({ tipo, item })));
      atualizar(solo.registrar(estado, "loot", `Tesouros do calabouço deixados no chão: ${itens.map((i) => i.item.nome).join(", ")}.`));
      await desenharChao();
    } });
  let painelMundo = null;
  // O teste do downtime combina atributo e perícia da ficha do personagem; sem a perícia na ficha o módulo sorteia um d20.
  const testarDowntime = (teste, dificuldade) => {
    const fonte = fontes.get(estado.personagem?.fonte);
    if (!fonte) return null;
    try {
      const resolucao = rolarComModificadores(fonte, { tipo: "Teste", atributo: teste.atributo, pericia: teste.pericia, dano: "", bonusDano: 0, cura: "", bonusCura: 0, ataque: true });
      const texto = solo.textoTeste(resolucao, `${teste.pericia} + ${teste.atributo}`, dificuldade);
      atualizar(solo.concluirRolagem(estado, resolucao));
      return { sucesso: resolucao.teste.total >= dificuldade, texto };
    } catch { return null; }
  };
  const painelDowntime = interfaceDowntime.criar({ raiz: $("dt-raiz"), aviso, baixar, obterSolo: () => estado, atualizarSolo: (novo) => atualizar(novo), ajustarRecurso: solo.ajustarRecurso,
    testar: testarDowntime, passarHoras: (h) => painelMundo?.passarHoras(h), mundo: () => painelMundo,
    eventoDia: (dia) => downtimeSolo.eventoDoDia(estado, dia),
    combate: async (ev) => { encontroAtual = await gerarEncontroDowntime(); $("combate-iniciar").click(); }, registrar: (texto) => atualizar(solo.registrar(estado, "descanso", texto)) });

  // Ataques durante o downtime abrem um combate com um encontro do nível do personagem.
  async function gerarEncontroDowntime() {
    const encontro = geradoresSolo.gerar("encontro", tabelas, { semente: Math.floor(Math.random() * 2 ** 32), nivel: estado.personagem.nivel, chefe: false, paranormais: rituaisLiberados(),
      bestiario: await carregarExterno("bestiario", "bestiario/criaturas.json"), catalogo: await carregarExterno("catalogo", "solo/loot-catalogo.json") });
    window.soloGuardarCriaturasGeradas?.(encontro);
    return encontro;
  }

  // Antes de o MONISTA-1 se criar não existem rituais; sem mundo criado, nada é bloqueado.
  const rituaisLiberados = () => !painelMundo || painelMundo.rituaisLiberados();

  function desenharAcoes() {
    const fonte = fonteAtual();
    acoes = fonte ? equipamentoSolo.acoes(fonte).filter((a) => a.grupo !== "Rituais" || rituaisLiberados()) : [];
    const select = $("acao");
    const anterior = select.value;
    const grupos = [...new Set(acoes.map((a) => a.grupo))].map((nome) => {
      const og = document.createElement("optgroup");
      og.label = nome;
      acoes.forEach((a, i) => { if (a.grupo === nome) og.append(new Option(`${a.nome}${a.custoPD ? ` (${a.custoPD} PD)` : ""}`, String(i))); });
      return og;
    });
    opcoesSelect.atualizar(select, grupos);
    if (anterior && acoes[Number(anterior)]) select.value = anterior;
    select.disabled = $("usar-acao").disabled = !acoes.length;
    mostrarAcao();
  }

  function mostrarAcao() {
    const a = acoes[Number($("acao").value)];
    $("descricao-acao").textContent = a ? [a.pericia && `Perícia: ${a.pericia}`, a.atributo && `Atributo: ${a.atributo}`,
      a.dano && `Dano: ${a.dano}${a.bonusDano ? ` +${a.bonusDano}` : ""}`, a.cura && `Cura: ${a.cura}`, a.descricao, ...(a.efeitosPropriedades || [])].filter(Boolean).join(" · ") : "";
  }

  // Defesa final: armadura + bônus de condições passivas da armadura (ex.: protegido).
  function defesaComEfeitos(dados) {
    const a = equipamentoSolo.armadura(dados, estado.ativos || []);
    const { passivas, imunidades } = equipamentoSolo.efeitosArmadura(dados);
    return { ...a, passivas, imunidades, defesa: combateSolo.defesaDe({ defesa: a.defesa, passivas }) };
  }

  function desenharDefesa() {
    const fonte = fonteAtual();
    const lista = $("pecas-armadura");
    const persistentes = $("persistentes");
    $("receber-dano").disabled = !estado.personagem;
    if (!fonte) {
      $("resumo-defesa").textContent = "Escolha um personagem.";
      lista.replaceChildren();
      persistentes.hidden = true;
      return;
    }
    const a = defesaComEfeitos(fonte.dados);
    const bonusEfeito = a.defesa - a.defesaBase - a.bonusAtivo;
    $("resumo-defesa").textContent = `Defesa ${a.defesa}${a.bonusAtivo || bonusEfeito ? ` (base ${a.defesaBase}${a.bonusAtivo ? ` + ${a.bonusAtivo} de habilidades` : ""}${bonusEfeito ? ` ${bonusEfeito > 0 ? "+" : "−"} ${Math.abs(bonusEfeito)} de efeitos` : ""})` : ""} · redução de dano ${a.defesa}`;
    const c = equipamentoSolo.carga(fonte.dados);
    const extras = [c.passosPeso && `peso −${c.passosPeso} passo(s)`, c.passosVolume && `volume −${c.passosVolume} passo(s)`,
      c.passosArmadura && `armadura pesada −${c.passosArmadura} passo(s)`, c.bonusPericias && `armadura leve +${c.bonusPericias} em Furtividade, Atletismo, Acrobacia e Vigor`].filter(Boolean);
    $("resumo-defesa").textContent += extras.length ? ` · Penalidades e bônus: ${extras.join("; ")}` : "";
    lista.replaceChildren(...[...a.pecas, ...(a.colete ? [{ slot: "Colete", ...a.colete }] : [])].map((p) => {
      const li = document.createElement("li");
      li.textContent = `${p.slot}: ${p.nome} (RD ${p.reducaoDano})`;
      return li;
    }));
    if (a.passivas.length) lista.append(Object.assign(document.createElement("li"), { textContent: `Condições passivas: ${a.passivas.join(", ")}` }));
    if (a.imunidades.length) lista.append(Object.assign(document.createElement("li"), { textContent: `Imune a: ${a.imunidades.join(", ")}` }));
    if (!a.pecas.length && !a.colete) lista.append(Object.assign(document.createElement("li"), { textContent: "Sem armadura equipada." }));
    const poderes = equipamentoSolo.persistentes(fonte.dados);
    persistentes.hidden = !poderes.length;
    persistentes.replaceChildren(persistentes.firstElementChild || document.createElement("legend"), ...poderes.map((p) => {
      const rotulo = document.createElement("label");
      rotulo.className = "solo-marca";
      const caixa = document.createElement("input");
      caixa.type = "checkbox";
      caixa.checked = (estado.ativos || []).includes(p.nome);
      caixa.disabled = Boolean(estado.combate);
      caixa.title = estado.combate ? "Em combate, ative ou desative no painel de combate." : "";
      caixa.addEventListener("change", () => {
        try {
          const ligando = !(estado.ativos || []).includes(p.nome);
          const pago = ligando && p.custo ? solo.gastarDeterminacao(estado, p.custo) : estado;
          const novo = solo.alternarAtivo(pago, p.nome, p.duracao);
          atualizar(ligando && p.custo ? solo.registrar(novo, "acao", `${p.nome} ativada (−${p.custo} PD).`) : novo);
        } catch (erro) { caixa.checked = !caixa.checked; aviso(erro.message); }
      });
      const duracao = solo.interpretarDuracao(p.duracao);
      const notas = [p.custo && `${p.custo} PD ao ativar`, p.bonusArmadura && `+${p.bonusArmadura} de armadura`,
        p.bonusPericia && `${p.bonusPericia.bonus >= 0 ? "+" : ""}${p.bonusPericia.bonus} em ${p.bonusPericia.nome}`, p.bonusAtributo && `${p.bonusAtributo.bonus >= 0 ? "+" : ""}${p.bonusAtributo.bonus} em ${p.bonusAtributo.nome}`,
        p.bonusDano && `+${p.bonusDano} de dano`, p.bonusCura && `+${p.bonusCura} de cura`, duracao.terminaComCena && "termina com a cena",
        p.resistencia && `resistência ${p.resistencia.pericia || p.resistencia.atributo || p.resistencia.teste || ""} ${p.resistencia.dificuldade}`.replace(/\s+/g, " ")].filter(Boolean);
      rotulo.append(caixa, ` ${p.nome}${notas.length ? ` (${notas.join("; ")})` : ""}`);
      return rotulo;
    }));
  }

  const chaveToken = "fichas-github-token-sessao";
  const lerToken = () => $("chao-token").value.trim() || localStorage.getItem(chaveToken);
  const chaoRepositorio = () => {
    const campo = $("chao-token").value.trim();
    if (campo) { localStorage.setItem(chaveToken, campo); $("chao-token").value = ""; }
    return chaoFicha.criar({ token: lerToken });
  };

  async function identidadeDoChao() {
    let fonte = fontes.get(estado.personagem?.fonte);
    if (!fonte) throw new Error("Escolha um personagem.");
    if (fonte.id.startsWith("snapshot:")) {
      await gravarFicha(true);
      fonte = fontes.get(estado.personagem?.fonte);
    }
    if (!fonte?.id.startsWith("local:")) throw new Error("Não foi possível preparar a ficha local para o chão.");
    return { fonte, personagem: chaoFicha.identidade(fonte.id.slice(6), fonte.nome, localStorage, fonte.dados?.retrato) };
  }

  function marcarChao(itens) {
    const novo = solo.marcarChao(estado, itens.map((e) => e.id));
    if (novo === estado) return;
    estado = novo;
    try { localStorage.setItem(solo.chave, JSON.stringify(estado)); } catch { /* o aviso já foi dado ao salvar */ }
  }

  let itensDoChao = [];
  async function desenharChao() {
    const lista = $("chao-lista");
    try {
      const { dados } = await chaoRepositorio().ler();
      marcarChao(dados.itens);
      const itens = dados.itens.filter((e) => !e.retirado && solo.visivelNoLocal(estado, e.id));
      itensDoChao = itens;
      window.soloTelaGancho?.aoChao();
      lista.replaceChildren(...(itens.length ? itens : [null]).map((entrada) => {
        const li = document.createElement("li");
        if (!entrada) { li.textContent = estado.local ? `Nada no chão em ${estado.local}.` : "Nada no chão."; return li; }
        const total = entrada.quantidade > 1 ? ` ×${entrada.quantidade}` : "";
        li.append(`${entrada.item.nome}${total}${entrada.item.descricao ? ` — ${entrada.item.descricao}` : ""} `);
        const pegar = document.createElement("button");
        pegar.type = "button";
        pegar.textContent = "Pegar na mochila";
        pegar.setAttribute("aria-label", `Pegar ${entrada.item.nome} na mochila`);
        pegar.addEventListener("click", () => pegarDoChao(entrada.id));
        li.append(pegar);
        return li;
      }));
    } catch (erro) { lista.replaceChildren(Object.assign(document.createElement("li"), { textContent: erro.message })); }
  }

  async function pegarDoChao(id) {
    try {
      const motor = chaoRepositorio();
      const { fonte, personagem } = await identidadeDoChao();
      const idFicha = fonte.id.slice(6);
      const base = (await armazenamentoFichas.ler(idFicha)) || fonte.dados;
      const atual = (await motor.ler()).dados.itens.find((e) => e.id === id);
      if (!atual) throw new Error("O item não está mais no chão.");
      inventarioFicha.receberDoChao(base.inventario, atual, "mochila");
      await motor.reservar(id, personagem);
      const { recusados } = await motor.retirarLote([id], personagem);
      if (recusados.length) throw new Error(`${atual.item.nome}: ${recusados[0].motivo}.`);
      const retirado = (await motor.ler()).dados.itens.find((e) => e.id === id);
      const novo = { ...base, inventario: inventarioFicha.receberDoChao(base.inventario, retirado, "mochila") };
      await armazenamentoFichas.salvar(idFicha, novo, true);
      fonte.dados = novo;
      carregarInterfaceInventario(true);
      atualizar(solo.registrar(estado, "loot", `Pegou do chão: ${atual.item.nome}${atual.quantidade > 1 ? ` ×${atual.quantidade}` : ""}.`));
      await desenharChao();
    } catch (erro) { aviso(`Não foi possível pegar o item: ${erro.message}`); }
  }

  function desenharInventario() {
    const fonte = fonteAtual();
    const area = $("inventario");
    if (!fonte) return area.replaceChildren(Object.assign(document.createElement("p"), { textContent: "Escolha um personagem." }));
    area.replaceChildren(...equipamentoSolo.containers(fonte.dados, estado.usados || {}).map((c) => {
      const bloco = document.createElement("div");
      const titulo = document.createElement("h3");
      titulo.textContent = `${c.rotulo}: ${c.nome}${c.equipado ? "" : " (não equipado)"}`;
      const ul = document.createElement("ul");
      if (!c.itens.length) ul.append(Object.assign(document.createElement("li"), { textContent: "Vazio." }));
      for (const item of c.itens) {
        const li = document.createElement("li");
        li.append(`${item.nome} ×${item.quantidade}`);
        if (c.equipado && item.tipo === "item" && item.quantidade > 0) {
          const usar = document.createElement("button");
          usar.type = "button";
          usar.textContent = "Usar";
          usar.setAttribute("aria-label", `Usar ${item.nome}`);
          usar.addEventListener("click", () => {
            try {
              atualizar(solo.registrar(solo.usarItem(estado, item.chave, item.total), "item", `Usou ${item.nome}${item.descricao ? `: ${item.descricao}` : ""}`));
            } catch (erro) { aviso(erro.message); }
          });
          li.append(" ", usar);
        }
        ul.append(li);
      }
      bloco.append(titulo, ul);
      return bloco;
    }));
  }

  function desenharControle() {
    const sem = solo.semControle(estado);
    $("painel-sem-controle").hidden = !sem;
    const pronto = sem && Boolean(fonteAtual());
    $("ajuste-dados").addEventListener("change", (e) => atualizar(solo.definirAjuste(estado, e.target.value)));
    $("guardar-furtividade").addEventListener("click", () => {
      const fonte = fonteAtual();
      if (!fonte) return aviso("Escolha uma ficha.");
      try {
        const r = equipamentoSolo.resolver(fonte, { tipo: "Teste", atributo: "", pericia: "furtividade", dano: "", bonusDano: 0, cura: "", bonusCura: 0, ataque: false });
        let novo = estado;
        for (const d of r.dados.filter((x) => x.tipo === "teste")) novo = solo.guardarFurtividade(novo, { lados: d.lados, valor: d.valor });
        atualizar(solo.registrar(novo, "teste", `Furtividade guardada: ${novo.personagem.furtividadeGuardados.map((d) => d.valor).join(" + ")}.`));
      } catch (erro) { aviso(erro.message); }
    });
    $("descartar-furtividade").addEventListener("click", () => atualizar({ ...estado, personagem: { ...estado.personagem, furtividadeGuardados: [] } }));
    $("acao-descontrole").disabled = $("recuperar-controle").disabled = !pronto;
  }

  function desenhar() {
    painelCombate.desenhar();
    painelMapa.desenhar();
    painelCalabouco.desenhar();
    painelDowntime.aoMudarPersonagem();
    desenharControle();
    carregarInterfaceInventario();
    sincronizarAssimilacao();
    desenharDefesa();
    desenharInventario();
    const p = estado.personagem;
    $("resumo-personagem").textContent = p ? `${p.nome} · nível ${p.nivel}` : "Nenhum personagem escolhido.";
    desenharCartao(p ? fonteAtual()?.dados : null);
    $("recursos").hidden = !p;
    $("ajuste-dados").value = estado.ajuste || 0;
    const guardados = p?.furtividadeGuardados || [];
    $("furtividade-guardada").textContent = guardados.length ? `Guardados: ${guardados.map((d) => `d${d.lados}=${d.valor}`).join(", ")}` : "Nenhum dado guardado.";
    $("guardar-furtividade").disabled = !p;
    $("descartar-furtividade").disabled = !guardados.length;
    if (p) {
      $("vida").max = p.vidaMaxima;
      $("vida").value = p.vida;
      $("determinacao").max = p.determinacaoMaxima;
      $("determinacao").value = p.determinacao;
      $("vida").labels[0].textContent = `PV (máx. ${p.vidaMaxima})`;
      $("determinacao").labels[0].textContent = `PD (máx. ${p.determinacaoMaxima})`;
    }
    $("titulo").value = estado.titulo;
    $("objetivo").value = estado.objetivo;
    $("cena").textContent = estado.cena;
    $("caos").textContent = estado.caos;
    desenharCenario();
    $("local").value = estado.local || "";
    opcoesSelect.atualizar($("locais-conhecidos"), estado.locais.map((l) => new Option(l)));
    for (const tipo of Object.keys(solo.descansos)) $(`descanso-${tipo}`).disabled = !p;
    $("gravar-ficha-agora").disabled = !p || !fontes.has(p.fonte);
    $("subir-nivel").disabled = !p;
    $("registrar-morte").disabled = !p;
    const horas = estado.horas || 0;
    $("tempo-jogo").textContent = `Tempo de jogo: ${Math.floor(horas / 24)} dia(s) e ${horas % 24} h`;
    const diario = $("diario");
    diario.replaceChildren(...estado.entradas.map((e) => {
      const li = document.createElement("li");
      const forte = document.createElement("strong");
      forte.textContent = `Cena ${e.cena} · ${e.tipo}: `;
      li.append(forte, e.texto);
      return li;
    }));
    diario.lastElementChild?.scrollIntoView({ block: "nearest" });
    const area = $("rastreadores");
    area.replaceChildren(...Object.keys(nomesListas).map((lista) => {
      const bloco = document.createElement("div");
      const titulo = document.createElement("h3");
      titulo.textContent = nomesListas[lista];
      const ul = document.createElement("ul");
      estado[lista].forEach((item, indice) => {
        const li = document.createElement("li");
        const remover = document.createElement("button");
        remover.type = "button";
        remover.textContent = "×";
        remover.setAttribute("aria-label", `Remover ${item}`);
        remover.addEventListener("click", () => atualizar(solo.removerItem(estado, lista, indice)));
        li.append(item, " ", remover);
        ul.append(li);
      });
      const campo = document.createElement("input");
      campo.maxLength = 120;
      campo.setAttribute("aria-label", `Adicionar a ${nomesListas[lista]}`);
      const adicionar = document.createElement("button");
      adicionar.type = "button";
      adicionar.textContent = "Adicionar";
      adicionar.addEventListener("click", () => atualizar(solo.adicionarItem(estado, lista, campo.value)));
      campo.addEventListener("keydown", (e) => { if (e.key === "Enter") adicionar.click(); });
      bloco.append(titulo, ul, campo, adicionar);
      return bloco;
    }));
    window.soloTelaGancho?.aoDesenhar();
  }

  function baixar(nome, tipo, conteudo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function carregarTabelas() {
    const resultados = await Promise.allSettled(idsTabelas.map(async (id) => {
      const resposta = await fetch(`solo/tabelas/${id}.json`);
      if (!resposta.ok) throw new Error(id);
      tabelas.set(id, await resposta.json());
    }));
    const falhas = resultados.filter((r) => r.status === "rejected").length;
    if (falhas) aviso(`${falhas} tabela(s) não puderam ser carregadas.`);
    const select = $("tabela");
    select.replaceChildren(...idsTabelas.filter((id) => tabelas.has(id)).map((id) => new Option(tabelas.get(id).nome, id)));
    mostrarUso();
    window.soloTelaGancho?.aoDesenhar();
  }

  function mostrarUso() {
    $("uso-tabela").textContent = tabelas.get($("tabela").value)?.uso || "";
  }

  // Geradores: dados externos (bestiário e catálogo de itens) são carregados na primeira vez que forem necessários.
  const externos = {};
  const chaveBestiarioLocal = "solo-bestiario-local";
  async function carregarExterno(nome, url) {
    if (!externos[nome]) {
      externos[nome] = fetch(url).then((r) => (r.ok ? r.json() : [])).catch(() => []).then((lista) => {
        if (nome !== "bestiario") return lista;
        let locais = [];
        try { locais = JSON.parse(localStorage.getItem(chaveBestiarioLocal) || "[]"); } catch { /* armazenamento local inválido */ }
        const ids = new Set(lista.map((c) => c.id));
        return [...lista, ...locais.filter((c) => c && !ids.has(c.id))];
      });
    }
    return externos[nome];
  }

  const camposDoGerador = { calabouco: ["forma", "tema", "qtd"], ruinas: ["qtd"], sonhos: ["qtd"], viagem: ["qtd"], loot: ["qtd"], npc: ["nivel"],
    criatura: ["nivel", "chefe", "tipocriatura"], encontro: ["nivel", "chefe"] };
  const rotuloQtd = { calabouco: "Salas (3 a 20)", ruinas: "Andares (1 a 8)", sonhos: "Camadas (1 a 7)", viagem: "Etapas (1 a 8)", loot: "Achados (1 a 10)" };
  const opcaoQtd = { calabouco: "salas", ruinas: "andares", sonhos: "camadas", viagem: "etapas", loot: "quantidade" };

  function iniciarGeradores() {
    let ultimo = null;
    const tipo = $("gerador-tipo");
    tipo.replaceChildren(...Object.entries(geradoresSolo.lista).map(([id, g]) => new Option(g.nome, id)));
    const mostrarOpcoes = () => {
      const usa = camposDoGerador[tipo.value] || [];
      $("gerador-forma-caixa").hidden = $("gerador-tema-caixa").hidden = !usa.includes("forma");
      $("gerador-qtd-caixa").hidden = !usa.includes("qtd");
      $("gerador-nivel-caixa").hidden = !usa.includes("nivel");
      $("gerador-chefe-caixa").hidden = !usa.includes("chefe");
      $("gerador-tipocriatura-caixa").hidden = !usa.includes("tipocriatura");
      $("gerador-qtd-rotulo").textContent = rotuloQtd[tipo.value] || "Quantidade";
    };
    tipo.addEventListener("change", mostrarOpcoes);
    mostrarOpcoes();

    function desenharResultado(r) {
      const mapa = $("resultado-mapa");
      mapa.hidden = !r.mapaSvg;
      mapa.innerHTML = r.mapaSvg || "";
      $("resultado-titulo").hidden = false;
      $("resultado-titulo").textContent = `${r.titulo} · semente ${r.semente}`;
      $("resultado-campos").replaceChildren(...r.campos.map((c) => {
        const li = document.createElement("li");
        const rotulo = document.createElement("label");
        rotulo.className = "solo-marca";
        const caixa = document.createElement("input");
        caixa.type = "checkbox";
        caixa.dataset.chave = c.chave;
        caixa.setAttribute("aria-label", `Travar ${c.rotulo}`);
        const forte = document.createElement("strong");
        forte.textContent = `${c.rotulo}: `;
        rotulo.append(caixa, " ", forte, c.texto);
        li.append(rotulo);
        return li;
      }));
      $("gerar-salvar").disabled = $("gerar-exportar").disabled = false;
      $("gerar-chao").hidden = !r.itens?.length;
      $("gerar-ficha").hidden = r.id !== "npc";
      $("gerar-bestiario").hidden = !r.ficha;
      const retrato = $("gerar-retrato");
      retrato.hidden = r.id !== "npc" && !r.ficha;
      if (r.ficha) retrato.src = retratoProcedural.dataUrlSvg(geradorCriaturas.imagemSvg(r.ficha));
      if (r.id === "npc") retrato.src = retratoProcedural.dataUrlSvg(retratoProcedural.svg(r.semente, { marca: r.campos.find((c) => c.chave === "marca")?.texto, nhp: Number($("gerador-nivel").value) > fichaGerada.nivelNhp }));
    }

    async function registrarFichaNpc(ficha) {
      const idFicha = armazenamentoFichas.novoId();
      await armazenamentoFichas.salvar(idFicha, ficha, true);
      fontes.set(`local:${idFicha}`, { id: `local:${idFicha}`, nome: ficha.identificacao.nome, dados: ficha, tipo: ficha.origemSolo.tipo === "nhp" ? "NHP" : "NPC" });
      desenharSeletorFichas();
      atualizar(solo.registrar(solo.registrarCriado(estado, fichaGerada.resumo(ficha)), "nota", `História do ${ficha.origemSolo.tipo === "nhp" ? "NHP" : "NPC"}: atitude ${ficha.origemSolo.atitude.toLowerCase()}; segredo: ${ficha.origemSolo.segredo}`));
    }

    // Cria e salva um NPC/NHP sem botão; a tela de jogo chama isto quando alguém surge no mundo.
    async function criarNpcAutomatico({ semente, nivel = 3 } = {}) {
      const { ficha } = fichaGerada.gerarNpcAutomatico({ geradores: geradoresSolo, tabelas, semente: semente ?? Math.floor(Math.random() * 2 ** 32), nivel, id: armazenamentoFichas.novoId(), retratoProcedural });
      await registrarFichaNpc(ficha);
      return ficha;
    }
    window.soloCriarNpcAutomatico = criarNpcAutomatico;
    window.soloRegistrarFichaNpc = registrarFichaNpc;

    $("gerador-tipocriatura").replaceChildren(new Option("Aleatório", ""), ...Object.entries(geradorCriaturas.tipos).map(([id, t]) => new Option(`${t.nome}${t.paranormal ? "" : " (comum)"}`, id)));

    // Salva a criatura gerada no bestiário (com imagem própria em PNG). Sem token do GitHub, guarda no navegador e o solo passa a usá-la.
    async function salvarNoBestiario(ficha) {
      const { semente, tipo, ...criatura } = ficha;
      const token = localStorage.getItem("fichas-github-token-sessao") || "";
      if (!token) {
        const locais = JSON.parse(localStorage.getItem(chaveBestiarioLocal) || "[]");
        if (!locais.some((c) => c.id === ficha.id || c.nome === ficha.nome)) localStorage.setItem(chaveBestiarioLocal, JSON.stringify([...locais, criatura].slice(-100)));
        externos.bestiario = null;
        return "local";
      }
      const repo = bestiarioRepositorio.criar({ token: () => token });
      const { criaturas, sha } = await repo.carregar();
      const base64 = async (fase) => (await retratoProcedural.paraPng(geradorCriaturas.imagemSvg(ficha, fase), 256)).split(",")[1];
      const enviar = async (caminho, fase) => { await repo.salvarImagem(caminho, await base64(fase)); return caminho; };
      criatura.imagem = await enviar(`imagens/bestiario/${ficha.id}.png`, 0);
      for (const [i, f] of (criatura.fases || []).entries()) f.imagem = await enviar(`imagens/bestiario/${ficha.id}-fase-${i + 1}.png`, i + 1);
      await repo.salvar([...criaturas, { ...criatura, id: bestiarioRepositorio.novoId(criatura.nome, criaturas) }], sha);
      externos.bestiario = null;
      return "repositorio";
    }

    // O jogo guarda sozinho as criaturas geradas (criatura avulsa ou encontro), sem botão.
    async function guardarCriaturasGeradas(resultado) {
      const fichas = [resultado?.ficha, ...(resultado?.criaturas || [])].filter((f) => f && f.semente !== undefined);
      const vistos = new Set();
      for (const ficha of fichas) {
        if (vistos.has(ficha.id)) continue;
        vistos.add(ficha.id);
        try { await salvarNoBestiario(ficha); } catch (erro) { aviso(`Não foi possível guardar ${ficha.nome}: ${erro.message}`); }
      }
      return vistos.size;
    }
    window.soloGuardarCriaturasGeradas = guardarCriaturasGeradas;

    $("gerar-bestiario").addEventListener("click", async () => {
      const ficha = ultimo?.ficha;
      if (!ficha) return;
      try {
        const onde = await salvarNoBestiario(ficha);
        $("gerar-bestiario").hidden = true;
        aviso(onde === "local" ? `${ficha.nome} foi guardada neste navegador (sem token do GitHub).` : `${ficha.nome} foi salva no bestiário.`);
      } catch (erro) { aviso(`Não foi possível salvar no bestiário: ${erro.message}`); }
    });

    $("gerar-ficha").addEventListener("click", async () => {
      if (ultimo?.id !== "npc") return;
      try {
        const nivel = Number($("gerador-nivel").value) || Number(fonteAtual()?.dados?.identificacao?.nivel) || 3;
        const marca = ultimo.campos.find((c) => c.chave === "marca")?.texto;
        const retrato = await retratoProcedural.paraPng(retratoProcedural.svg(ultimo.semente, { marca, nhp: nivel > fichaGerada.nivelNhp }));
        const ficha = fichaGerada.criarFichaNpc(ultimo.campos, { semente: ultimo.semente, nivel, retrato, id: armazenamentoFichas.novoId() });
        await registrarFichaNpc(ficha);
        $("gerar-ficha").hidden = true;
        aviso("Ficha de NPC salva; ela aparece no menu de fichas como se fosse sua.");
      } catch (erro) { aviso(`Não foi possível salvar a ficha: ${erro.message}`); }
    });

    // Traz para o solo as mudanças feitas nas fichas criadas por ele (editor da ficha ou sincronização).
    async function sincronizarCriadas() {
      if (!estado.criados?.length || typeof armazenamentoFichas === "undefined") return;
      try {
        const fichas = [];
        const ligacao = {};
        for (const item of await armazenamentoFichas.listar()) {
          const dados = await armazenamentoFichas.ler(item.id);
          if (!dados?.origemSolo?.id) continue;
          fichas.push(dados);
          ligacao[dados.origemSolo.id] = `local:${item.id}`;
          const fonte = fontes.get(`local:${item.id}`);
          if (fonte) { fonte.dados = dados; fonte.nome = dados.identificacao.nome; }
        }
        const novo = solo.sincronizarCriados(estado, fichas, ligacao);
        if (novo !== estado) { desenharSeletorFichas(); atualizar(novo); }
      } catch { /* sem acesso ao armazenamento: tenta de novo no próximo foco */ }
    }
    window.addEventListener("focus", sincronizarCriadas);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) sincronizarCriadas(); });
    sincronizarCriadasInicial = sincronizarCriadas;

    $("gerar").addEventListener("click", async () => {
      const id = tipo.value;
      try {
        const travados = {};
        if (ultimo?.id === id) {
          for (const caixa of $("resultado-campos").querySelectorAll("input:checked")) {
            travados[caixa.dataset.chave] = ultimo.campos.find((c) => c.chave === caixa.dataset.chave)?.texto;
          }
        }
        const fonte = fonteAtual();
        const nivel = Number($("gerador-nivel").value) || Number(fonte?.dados?.identificacao?.nivel) || 5;
        const opcoes = { semente: $("gerador-semente").value, travados, nivel, chefe: $("gerador-chefe").checked, forma: $("gerador-forma").value, tema: $("gerador-tema").value, tipoCriatura: $("gerador-tipocriatura").value, paranormais: rituaisLiberados(),
          [opcaoQtd[id] || "quantidade"]: $("gerador-qtd").value,
          pontas: [...(estado.fios || []), ...(estado.npcs || []), ...(estado.locais || [])] };
        if (["nhp", "criatura", "encontro", "calabouco"].includes(id)) opcoes.bestiario = await carregarExterno("bestiario", "bestiario/criaturas.json");
        if (["loot", "calabouco", "ruinas", "encontro", "missao"].includes(id)) opcoes.catalogo = await carregarExterno("catalogo", "solo/loot-catalogo.json");
        ultimo = geradoresSolo.gerar(id, tabelas, opcoes);
        if (id === "encontro") encontroAtual = ultimo;
        if (["criatura", "encontro"].includes(id)) guardarCriaturasGeradas(ultimo);
        $("gerador-semente").placeholder = String(ultimo.semente);
        desenharResultado(ultimo);
      } catch (erro) { aviso(`Não foi possível gerar: ${erro.message}`); }
    });
    $("gerar-chao").addEventListener("click", async () => {
      if (!ultimo?.itens?.length) return;
      try {
        await chaoRepositorio().adicionar(ultimo.itens.map(({ tipo, item }) => ({ tipo, item })));
        atualizar(solo.registrar(estado, "loot", `Loot deixado no chão: ${ultimo.itens.map((i) => i.nome).join(", ")}.`));
        $("gerar-chao").hidden = true;
        await desenharChao();
      } catch (erro) { aviso(`Não foi possível enviar ao chão: ${erro.message}`); }
    });
    $("gerar-salvar").addEventListener("click", () => {
      if (ultimo) atualizar(solo.registrar(estado, "gerador", geradoresSolo.paraMarkdown(ultimo)));
    });
    $("gerar-exportar").addEventListener("click", () => {
      if (ultimo) baixar(`${ultimo.id}-${ultimo.semente}.md`, "text/markdown", geradoresSolo.paraMarkdown(ultimo));
    });
  }

  // Miniaturas do mapa e do combate: retrato da ficha (personagem ou NPC) ou imagem da criatura (do bestiário ou gerada).
  const urlRetrato = (dados) => (dados?.retrato && retratoFicha.valido(dados.retrato) ? retratoFicha.caminhoAtual(dados.retrato) : null);
  const urlCriatura = (criatura) => {
    if (!criatura) return null;
    if (criatura.imagem) return criatura.imagem;
    try { return retratoProcedural.dataUrlSvg(geradorCriaturas.imagemSvg(criatura)); } catch { return null; }
  };
  // Sem retrato na ficha, usa um retrato procedural estável (pelo nome), só para a miniatura.
  const retratoDeReserva = (nome) => retratoProcedural.dataUrlSvg(retratoProcedural.svg([...String(nome || "?")].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0), 7) >>> 0));
  const miniaturaJogador = () => { const f = fonteAtual(); return f ? urlRetrato(f.dados) || retratoDeReserva(f.nome) : null; };
  const miniaturaCombatente = (o) => {
    if (o.lado === "jogador") return miniaturaJogador();
    if (o.tipo === "npc") { const f = fontes.get(o.fonteId); return f ? urlRetrato(f.dados) || retratoDeReserva(f.nome) : null; }
    return urlCriatura({ ...o.dados, imagem: o.imagem || o.dados?.imagem });
  };

  async function expor() {
    const catalogo = () => carregarExterno("catalogo", "solo/loot-catalogo.json");
    const bestiario = () => carregarExterno("bestiario", "bestiario/criaturas.json");
    // O mesmo encontro serve de prévia no mapa e de combate de verdade, para a miniatura não divergir da criatura.
    const encontros = new Map();
    const encontroDoPonto = async (semente, nivel) => {
      const chave = `${semente}:${nivel}`;
      if (!encontros.has(chave)) encontros.set(chave, geradoresSolo.gerar("encontro", tabelas, { semente, nivel, chefe: false, paranormais: rituaisLiberados(), bestiario: await bestiario(), catalogo: await catalogo() }));
      return encontros.get(chave);
    };
    window.soloTela = {
      miniaturaDoPonto: async (ponto) => {
        if (ponto.tipo === "npc") {
          return fichaGerada.gerarNpcAutomatico({ geradores: geradoresSolo, tabelas, semente: ponto.semente, nivel: ponto.nivel, id: "previa", retratoProcedural }).ficha.retrato;
        }
        if (ponto.tipo !== "inimigo") return null;
        return urlCriatura((await encontroDoPonto(ponto.semente, ponto.nivel)).criaturas?.[0]);
      },
      desenharMapa: () => painelMapa.desenhar(),
      estado: () => estado, atualizar, tabelas, aviso, fonte: () => fonteAtual(), mundo: () => painelMundo?.obterMundo?.(),
      passarHoras: (h) => painelMundo?.passarHoras(h), itensChao: () => itensDoChao, pegarDoChao, atualizarChao: desenharChao,
      testar: ({ atributo, pericia, dificuldade, rotulo }) => {
        const fonte = fonteAtual();
        if (!fonte) throw new Error("Escolha um personagem primeiro.");
        const resolucao = rolarComModificadores(fonte, { tipo: "Teste", atributo, pericia, dano: "", bonusDano: 0, cura: "", bonusCura: 0, ataque: true });
        const texto = solo.textoTeste(resolucao, rotulo || `${pericia} + ${atributo}`, dificuldade);
        atualizar(solo.concluirRolagem(estado, resolucao));
        return { sucesso: resolucao.teste.total >= dificuldade, texto };
      },
      iniciarEncontro: async ({ semente, nivel, chefe = false }) => {
        encontroAtual = chefe ? geradoresSolo.gerar("encontro", tabelas, { semente, nivel, chefe, paranormais: rituaisLiberados(), bestiario: await bestiario(), catalogo: await catalogo() }) : await encontroDoPonto(semente, nivel);
        window.soloGuardarCriaturasGeradas?.(encontroAtual);
        $("combate-iniciar").click();
      },
      criarNpc: (opcoes) => window.soloCriarNpcAutomatico(opcoes),
      gerarLoot: async (semente) => geradoresSolo.gerar("loot", tabelas, { semente, quantidade: 1, nivel: Number(fonteAtual()?.dados?.identificacao?.nivel) || 5, catalogo: await catalogo() }),
      deixarNoChao: async (itens) => { await chaoRepositorio().adicionar(itens.map(({ tipo, item }) => ({ tipo, item }))); await desenharChao(); }
    };
  }

  function iniciar() {
    expor();
    $("chance").replaceChildren(...Object.entries(solo.chances).map(([id, c]) => new Option(c.nome, id, false, id === "cinquenta")));
    desenhar();
    $("titulo").addEventListener("change", (e) => atualizar({ ...estado, titulo: e.target.value.trim() }));
    $("objetivo").addEventListener("change", (e) => atualizar({ ...estado, objetivo: e.target.value.trim() }));
    $("tabela").addEventListener("change", mostrarUso);

    $("ficha").addEventListener("change", (e) => {
      const fonte = fontes.get(e.target.value);
      if (e.target.value && !fonte) return;
      fonteAssimilacao = null;
      atualizar({ ...solo.definirPersonagem(estado, fonte ? solo.resumoPersonagem(fonte.id, fonte.dados) : null), ativos: solo.ativosDaFicha(fonte?.dados), usados: {} });
      desenharPericias();
      desenharAcoes();
    });
    for (const recurso of ["vida", "determinacao"]) {
      $(recurso).addEventListener("change", (e) => atualizar(solo.ajustarRecurso(estado, recurso, e.target.value)));
    }
    $("acao").addEventListener("change", mostrarAcao);
    let curaPendente = 0;
    $("usar-acao").addEventListener("click", () => {
      const fonte = fonteAtual();
      const acao = acoes[Number($("acao").value)];
      if (!fonte || !acao) return aviso("Escolha uma ficha e uma ação.");
      try {
        let proximo = estado;
        if ($("gastar-pd").checked && acao.custoPD) proximo = solo.gastarDeterminacao(proximo, acao.custoPD);
        const resolucao = rolarComModificadores(fonte, acao);
        const efeitos = resolucao.efeitos.map((e) => `${e.tipo === "dano" ? "dano" : e.tipo === "sanidade" ? "dano de sanidade" : "cura"} ${e.valor}`).join(", ");
        const teste = resolucao.teste ? solo.textoTeste(resolucao, acao.nome, Number.NaN) : `${resolucao.autor} · ${acao.nome}`;
        const texto = `${teste}${efeitos ? ` → ${efeitos}` : ""}${acao.custoPD && $("gastar-pd").checked ? ` (−${acao.custoPD} PD)` : ""}`;
        curaPendente = resolucao.efeitos.filter((e) => e.tipo === "cura").reduce((soma, e) => soma + e.valor, 0);
        $("aplicar-cura").hidden = !curaPendente;
        $("resultado-acao").textContent = texto;
        let final = solo.registrar(solo.concluirRolagem(proximo, resolucao), "acao", texto);
        if (acao.grupo === "Rituais") {
          const { x, y } = solo.posicaoNoMapa(final);
          final = solo.registrar(solo.desenharRitual(final, { nome: acao.nome, duracao: acao.duracaoTexto }), "acao", `O círculo de ${acao.nome} foi desenhado no chão, no hexágono ${x + 1},${y + 1}.`);
        }
        atualizar(final);
      } catch (erro) {
        aviso(erro.message);
      }
    });
    $("acao-descontrole").addEventListener("click", () => {
      const fonte = fonteAtual();
      if (!fonte || !acoes.length) return aviso("A ficha não tem ações para sortear.");
      try {
        const acao = acoes[crypto.getRandomValues(new Uint32Array(1))[0] % acoes.length];
        const resolucao = rolarComModificadores(fonte, acao);
        const efeitos = resolucao.efeitos.map((e) => `${e.tipo === "dano" ? "dano" : "cura"} ${e.valor}`).join(", ");
        const teste = resolucao.teste ? solo.textoTeste(resolucao, acao.nome, Number.NaN) : `${resolucao.autor} · ${acao.nome}`;
        const texto = `Sem controle (0 PD), ação aleatória: ${teste}${efeitos ? ` → ${efeitos}` : ""}`;
        $("resultado-controle").textContent = texto;
        atualizar(solo.registrar(solo.concluirRolagem(estado, resolucao), "acao", texto));
      } catch (erro) { aviso(erro.message); }
    });
    $("recuperar-controle").addEventListener("click", () => {
      const fonte = fonteAtual();
      const dificuldade = solo.dificuldadeControle;
      if (!fonte) return;
      try {
        const atributo = $("atributo-controle").value;
        const resolucao = rolarComModificadores(fonte, { tipo: "Teste", atributo, pericia: "disciplina", dano: "", bonusDano: 0, cura: "", bonusCura: 0, ataque: false });
        const ok = resolucao.teste.total >= dificuldade;
        const texto = `${solo.textoTeste(resolucao, `Disciplina + ${$("atributo-controle").selectedOptions[0].textContent}`, dificuldade)}${ok ? " · retomou o controle com 1 PD" : ""}`;
        $("resultado-controle").textContent = texto;
        const registrado = solo.registrar(solo.concluirRolagem(estado, resolucao), "teste", texto);
        atualizar(ok ? solo.recuperarControle(registrado) : registrado);
      } catch (erro) { aviso(erro.message); }
    });
    $("aplicar-cura").addEventListener("click", () => {
      try {
        const r = solo.receberCura(estado, curaPendente);
        curaPendente = 0;
        $("aplicar-cura").hidden = true;
        atualizar(solo.registrar(r.estado, "cura", `Recuperou ${r.efetivo} PV.`));
      } catch (erro) { aviso(erro.message); }
    });
    $("receber-dano").addEventListener("click", () => {
      const fonte = fonteAtual();
      if (!fonte) return;
      try {
        const reducao = defesaComEfeitos(fonte.dados).defesa;
        const bruto = Math.max(0, Math.trunc(Number($("dano-recebido").value)) || 0);
        const r = solo.receberDano(estado, bruto, reducao);
        $("dano-recebido").value = "";
        atualizar(solo.registrar(r.estado, "dano", `Recebeu ${bruto} de dano, reduzido por ${reducao} de armadura: perdeu ${r.efetivo} PV.`));
        if (r.estado.personagem.vida === 0) aviso("O personagem chegou a 0 PV.");
      } catch (erro) { aviso(erro.message); }
    });
    $("testar").addEventListener("click", () => {
      const fonte = fontes.get(estado.personagem?.fonte);
      const pericia = $("pericia").value;
      if (!fonte || !pericia) return aviso("Escolha uma ficha e uma perícia.");
      const atributo = $("atributo").value;
      if (!atributo) return aviso("Escolha um atributo: todo teste combina atributo e perícia.");
      try {
        const resolucao = rolarComModificadores(fonte, { tipo: "Teste", atributo, pericia, dano: "", bonusDano: 0,
          cura: "", bonusCura: 0, ataque: true });
        const rotulo = `${$("pericia").selectedOptions[0].textContent} + ${$("atributo").selectedOptions[0].textContent}`;
        const texto = solo.textoTeste(resolucao, rotulo, Number($("dificuldade").value));
        $("resultado-teste").textContent = texto;
        atualizar(solo.registrar(solo.concluirRolagem(estado, resolucao), "teste", texto));
      } catch (erro) {
        aviso(`Não foi possível rolar o teste: ${erro.message}`);
      }
    });

    $("perguntar").addEventListener("click", () => {
      const r = solo.oraculo($("chance").value);
      const pergunta = $("pergunta").value.trim();
      const texto = `${pergunta ? `${pergunta} ` : ""}→ ${r.texto} (d20 ${r.d20}, d6 ${r.d6}; ${solo.chances[r.chance].nome})`;
      $("resposta-oraculo").textContent = r.texto;
      $("pergunta").value = "";
      atualizar(solo.registrar(estado, "oraculo", texto));
    });

    $("rolar-tabela").addEventListener("click", () => {
      const tabela = tabelas.get($("tabela").value);
      if (!tabela) return aviso("Tabela indisponível.");
      const r = solo.rolarTabela(tabela);
      $("resultado-tabela").textContent = r.texto;
      atualizar(solo.registrar(estado, "tabela", `${r.nome} → ${r.texto}`));
    });

    $("testar-caos").addEventListener("click", () => {
      const r = solo.testarCaos(estado.caos);
      atualizar(solo.registrar(estado, "caos", `d10 ${r.d10} contra Fator ${estado.caos}: ${r.texto}.`));
      aviso(r.texto);
    });
    for (const [id, manteve] of [["controle-sim", true], ["controle-nao", false]]) {
      $(id).addEventListener("click", () => {
        try {
          const r = solo.proximaCena(estado, manteve, tabelas.get("eventos"));
          atualizar(r.estado);
          aviso(r.teste.texto);
        } catch (erro) { aviso(erro.message); }
      });
    }

    $("local").addEventListener("change", async () => {
      const antes = estado.local || "";
      const nome = $("local").value.trim();
      if (nome === antes) return;
      let novo = solo.definirLocal(estado, nome);
      let texto = `${antes ? `Saiu de ${antes}` : "Mudou de local"}${nome ? `; foi para ${nome}` : ""}.`;
      try {
        const { dados } = await chaoRepositorio().ler();
        const aqui = dados.itens.filter((e) => !e.retirado && solo.visivelNoLocal(novo, e.id));
        const ficou = dados.itens.filter((e) => !e.retirado && solo.visivelNoLocal(estado, e.id) && !solo.visivelNoLocal(novo, e.id));
        if (ficou.length) texto += ` Deixou ${ficou.length} item(ns) no chão de ${antes || "antes"}.`;
        if (aqui.length) texto += ` No chão daqui: ${aqui.slice(0, 8).map((e) => e.item.nome).join(", ")}${aqui.length > 8 ? ` e mais ${aqui.length - 8}` : ""}.`;
      } catch { /* sem acesso ao chão: o local muda mesmo assim */ }
      if (nome && !novo.locais.includes(nome)) novo = solo.adicionarItem(novo, "locais", nome);
      atualizar(solo.registrar(novo, "nota", texto));
      await desenharChao();
    });
    $("fim-sessao").addEventListener("click", () => {
      try {
        const fonte = fontes.get(estado.personagem?.fonte);
        const r = solo.encerrarSessao(estado, fonte?.dados || {});
        const dias = Number($("dias-entre-sessoes").value) || 1;
        const descanso = solo.descansoEntreSessoes(r.estado, dias);
        atualizar(descanso.estado);
        painelMundo?.passarHoras(descanso.horas);
        const base = r.subiu ? `Sessão encerrada com novo nível (${r.cenas} cenas, ${r.marcos} marco(s)). Distribua os pontos na ficha jogável.` : `Sessão encerrada. São necessárias ${solo.cenasParaNivel} cenas ou ${solo.marcosParaNivel} marcos para subir de nível (jogadas: ${r.cenas}; marcos: ${r.marcos}).`;
        aviso(`${base} ${descanso.dias} dia(s) de descanso completo passaram.`);
      } catch (erro) { aviso(erro.message); }
    });

    $("cenario").addEventListener("change", () => {
      const nome = $("cenario").value;
      const novo = solo.definirCenario(estado, nome);
      atualizar(nome ? solo.registrar(novo, "nota", `Cenário: ${localizacoes.nomeLegivel(nome)}.`) : novo);
    });
    for (const tipo of Object.keys(solo.descansos)) {
      $(`descanso-${tipo}`).addEventListener("click", () => {
        try {
          const r = solo.descansar(estado, tipo);
          atualizar(r.estado);
          painelMundo?.passarHoras(solo.descansos[tipo].horas);
          aviso(r.interrompido ? "Descanso interrompido: narre o evento." : "Descanso registrado.");
        } catch (erro) { aviso(erro.message); }
      });
    }
    $("registrar-marco").addEventListener("click", () => {
      const texto = $("nota").value.trim();
      if (!texto) { aviso("Escreva o marco no campo de nota."); return; }
      atualizar(solo.registrarMarco(estado, texto));
      $("nota").value = "";
      aviso("Marco registrado.");
    });
    $("registrar-morte").addEventListener("click", () => {
      try {
        const p = estado.personagem;
        const causa = prompt(`Como ${p.nome} morreu? (opcional; cancelar não registra a morte)`);
        if (causa === null) return;
        const novo = solo.registrarMorte(estado, causa);
        atualizar(novo);
        painelMundo?.registrarMorte({ nome: p.nome, causa, local: novo.local || "" });
        aviso("Morte registrada. Escolha outra ficha para continuar; o mundo vai reagir.");
      } catch (erro) { aviso(erro.message); }
    });
    $("subir-nivel").addEventListener("click", () => {
      try {
        const fonte = fontes.get(estado.personagem?.fonte);
        atualizar(solo.subirNivel(estado, fonte?.dados || {}));
        aviso("Nível aumentado e gravado na ficha; distribua os pontos novos na ficha jogável.");
      } catch (erro) { aviso(erro.message); }
    });
    $("anotar").addEventListener("click", () => {
      atualizar(solo.registrar(estado, "nota", $("nota").value));
      $("nota").value = "";
    });
    $("nota").addEventListener("keydown", (e) => { if (e.key === "Enter") $("anotar").click(); });

    $("exportar-md").addEventListener("click", () => baixar("diario-solo.md", "text/markdown", solo.paraMarkdown(estado)));
    $("exportar-json").addEventListener("click", () => baixar("diario-solo.json", "application/json", JSON.stringify(estado, null, 2)));
    $("importar").addEventListener("change", async (e) => {
      const arquivo = e.target.files[0];
      e.target.value = "";
      if (!arquivo || arquivo.size > 2_000_000) return aviso("Arquivo inválido ou grande demais.");
      try {
        fonteAssimilacao = null;
        atualizar(solo.validar(JSON.parse(await arquivo.text())));
        aviso("Aventura importada.");
      } catch {
        aviso("O arquivo não é um diário solo válido.");
      }
    });
    $("sessao-exportar").addEventListener("click", () => {
      try {
        const downtime = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k.startsWith("downtime-estado-")) downtime[k.slice("downtime-estado-".length)] = JSON.parse(localStorage.getItem(k));
        }
        baixar("sessao-solo.json", "application/json", sessaoSolo.empacotar({ diario: estado, mundo: painelMundo?.obterMundo(), downtime }));
      } catch (erro) { aviso(erro.message); }
    });
    $("sessao-importar").addEventListener("change", async (e) => {
      const arquivo = e.target.files[0];
      e.target.value = "";
      if (!arquivo) return;
      try {
        const sessao = sessaoSolo.desempacotar(await arquivo.text());
        if (!confirm("Importar a sessão substitui o diário, o mundo e o downtime atuais. Continuar?")) return;
        for (const [id, e2] of Object.entries(sessao.downtime || {})) localStorage.setItem(`downtime-estado-${id}`, JSON.stringify(e2));
        if (sessao.mundo) painelMundo?.definirMundo(sessao.mundo);
        if (sessao.diario) { fonteAssimilacao = null; atualizar(sessao.diario); }
        painelDowntime.aoMudarPersonagem();
        aviso("Sessão importada.");
      } catch (erro) { aviso(erro.message); }
    });
    $("nova").addEventListener("click", () => {
      if (confirm("Apagar a aventura atual? Exporte antes se quiser guardá-la.")) fonteAssimilacao = null, atualizar(solo.novoEstado());
    });
    iniciarInterfaceInventario();
    iniciarCriacaoEsincronizacao();
    iniciarRegrasEAjuda();
    painelCombate.ligar();
    $("chao-atualizar").addEventListener("click", desenharChao);
    iniciarAssimilacao();
    desenhar();
    iniciarGeradores();
    painelMundo = interfaceMundoSolo.ligar({ $, tabelas, caos: () => estado.caos, registrar: (linhas) => atualizar(linhas.reduce((e, l) => solo.registrar(e, l.tipo, l.texto), estado)), aviso, baixar, aoMudar: desenharAcoes,
      aoExplorar: async (r) => {
        if (estado.calabouco) throw new Error("Já há um calabouço aberto; saia dele antes de explorar outra ruína.");
        const nivel = Number(fonteAtual()?.dados?.identificacao?.nivel) || 5;
        const gerado = geradoresSolo.gerar("calabouco", tabelas, { semente: r.semente, salas: 8, nivel, tema: "ruina-terra", paranormais: true,
          bestiario: await carregarExterno("bestiario", "bestiario/criaturas.json"), catalogo: await carregarExterno("catalogo", "solo/loot-catalogo.json") });
        atualizar(calaboucoSolo.abrir(estado, gerado, { nome: `Ruínas de ${r.nome}`, semente: r.semente, nivel }));
      },
      aoEncontrar: async (npc, base) => {
        const { ficha } = fichaGerada.gerarNpcAutomatico({ geradores: geradoresSolo, tabelas, semente: (base ^ [...npc.id].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0), 7)) >>> 0, nivel: 3, id: armazenamentoFichas.novoId(), retratoProcedural });
        ficha.identificacao.nome = npc.nome;
        await window.soloRegistrarFichaNpc(ficha);
      } });
    desenharAcoes();
    carregarTabelas();
    carregarCenarios();
    Promise.resolve(typeof progressaoClasses !== "undefined" ? progressaoClasses.carregar() : null).catch(() => {}).then(carregarFichas).then(() => desenharChao());
  }

  iniciar();
})();
