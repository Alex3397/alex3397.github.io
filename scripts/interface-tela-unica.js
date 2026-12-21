// Tela única do modo solo: reorganiza os painéis existentes em palco, lateral, dock e gavetas, sem mudar os IDs que o resto do solo usa.
// Carregada antes de interface-solo.js; conversa com ele pelo gancho `window.soloTelaGancho` e pela API `window.soloTela`.
(() => {
  const $ = (id) => document.getElementById(id);
  const T = telaUnica;
  // A tela é narrativa enquanto o personagem está numa cena; "explorando" leva ao mapa e o combate toma a tela sozinho.
  let explorando = false;
  const api = () => window.soloTela;
  const chaveTutorial = "solo-tutorial-visto";
  const el = (tag, atributos = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(atributos)) {
      if (k === "class") e.className = v; else if (k === "texto") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    e.append(...filhos);
    return e;
  };
  const painel = (id) => document.querySelector(`[aria-labelledby="${id}"]`);

  // ---------- Gavetas (folhas) e menu Mestre ----------
  const folhas = new Map();
  let abertaAgora = null;
  let origemFoco = null;

  function criarFolha(id, titulo, ...conteudo) {
    const corpo = el("div", { class: "tu-folha-corpo" }, ...conteudo);
    const fechar = el("button", { type: "button", class: "tu-fechar", "aria-label": "Fechar", texto: "✕", onclick: () => fecharFolha() });
    const folha = el("section", { id: `tu-folha-${id}`, class: `tu-folha tu-folha-${id}`, role: "dialog", "aria-label": titulo, hidden: "" },
      el("header", {}, el("h2", { texto: titulo }), fechar), corpo);
    $("tu-folhas").append(folha);
    folhas.set(id, folha);
    return corpo;
  }

  function abrirFolha(id) {
    const folha = folhas.get(id);
    if (!folha) return;
    if (abertaAgora === id) return fecharFolha();
    fecharFolha(false);
    origemFoco = document.activeElement;
    folha.hidden = false;
    abertaAgora = id;
    document.body.classList.add("tu-folha-aberta");
    for (const b of document.querySelectorAll("[aria-controls^='tu-folha-']")) b.setAttribute("aria-expanded", String(b.getAttribute("aria-controls") === `tu-folha-${id}`));
    folha.querySelector(".tu-fechar").focus({ preventScroll: true });
  }

  function fecharFolha(devolverFoco = true) {
    if (!abertaAgora) return;
    folhas.get(abertaAgora).hidden = true;
    abertaAgora = null;
    document.body.classList.remove("tu-folha-aberta");
    for (const b of document.querySelectorAll("[aria-controls^='tu-folha-']")) b.setAttribute("aria-expanded", "false");
    if (devolverFoco) origemFoco?.focus?.({ preventScroll: true });
  }

  const mestre = [["aventura", "Aventura"], ["personagem", "Personagem"], ["mundo", "Relógio e mundo"], ["downtime", "Downtime"], ["tabelas", "Tabelas"],
    ["gerador", "Geradores manuais"], ["dados", "Dados extras e Furtividade"], ["regras", "Regras"], ["rastreadores", "Rastreadores"]];

  function montarFolhas() {
    const adotar = (id, destino) => { const p = painel(`t-${id}`); if (p) destino.append(p); };
    const acao = criarFolha("acao", "Ações e poderes"); adotar("acao", acao);
    const pericia = criarFolha("pericia", "Teste de perícia"); adotar("pericia", pericia);
    const descanso = criarFolha("descanso", "Descanso"); adotar("descanso", descanso);
    const diario = criarFolha("diario", "Diário"); adotar("diario", diario);
    const oraculo = criarFolha("oraculo", "Oráculo"); adotar("oraculo", oraculo);
    const mochila = criarFolha("mochila", "Mochila, defesa e chão");
    for (const id of ["inventario", "defesa", "chao"]) adotar(id, mochila);

    const lista = [];
    for (const [id, titulo] of mestre) {
      const p = painel(`t-${id}`);
      if (!p) continue;
      lista.push(el("details", { id: `tu-mestre-${id}`, class: "tu-mestre-bloco" }, el("summary", { texto: titulo }), p));
    }
    const preparo = $("combate-preparo");
    if (preparo) lista.push(el("details", { id: "tu-mestre-combate", class: "tu-mestre-bloco" }, el("summary", { texto: "Combate: NPCs, iniciar e loot" }), preparo));
    criarFolha("mestre", "Mestre: configurações avançadas", el("p", { class: "tu-dica", texto: "Tudo aqui roda sozinho no jogo normal. Use só para ajustar, gerar à mão ou exportar." }), ...lista);

    const palco = $("tu-palco");
    for (const id of ["mapa", "calabouco", "combate"]) { const p = painel(`t-${id}`); if (p) palco.prepend(p); }
    const cenario = $("cenario-imagem");
    if (cenario) palco.prepend(cenario);
    const controle = painel("t-controle");
    if (controle) $("tu-lateral").prepend(controle);
  }

  function abrirMestre(secao) {
    if (abertaAgora !== "mestre") abrirFolha("mestre");
    const bloco = $(`tu-mestre-${secao}`);
    if (bloco) { bloco.open = true; bloco.scrollIntoView({ block: "start" }); }
  }

  // ---------- Confirmação ----------
  function pedir({ titulo, texto, opcoes = [{ id: "ok", rotulo: "Confirmar", principal: true }] }) {
    const modal = $("tu-modal");
    return new Promise((resolver) => {
      const foco = document.activeElement;
      const fechar = (valor) => { modal.hidden = true; modal.replaceChildren(); document.removeEventListener("keydown", tecla, true); foco?.focus?.({ preventScroll: true }); resolver(valor); };
      const tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); fechar(null); } };
      document.addEventListener("keydown", tecla, true);
      const botoes = [...opcoes.map((o) => el("button", { type: "button", class: o.principal ? "principal" : "", texto: o.rotulo, onclick: () => fechar(o.id) })),
        el("button", { type: "button", texto: "Cancelar", onclick: () => fechar(null) })];
      modal.replaceChildren(el("div", { class: "tu-modal-caixa" }, el("h2", { id: "tu-modal-titulo", texto: titulo }), el("p", { texto: texto || "" }), el("div", { class: "tu-modal-botoes" }, ...botoes)));
      modal.hidden = false;
      botoes[0].focus();
    });
  }

  function contextoDeConfirmacao(botao) {
    const opcao = $("acao").selectedOptions[0]?.textContent || "";
    return {
      gastarPD: $("gastar-pd").checked, custoPD: Number(/\((\d+) PD\)/.exec(opcao)?.[1] || 0), pd: Number($("determinacao").value) || 0,
      nomeItem: /^Usar (.+)$/.exec(botao.getAttribute("aria-label") || "")?.[1] || "", rotuloDescanso: botao.textContent.trim()
    };
  }

  // Captura o clique antes dos tratadores existentes; depois de confirmar, repete o clique já liberado.
  document.addEventListener("click", (e) => {
    const botao = e.target instanceof Element ? e.target.closest("button") : null;
    if (!botao) return;
    if (botao.dataset.confirmado) { delete botao.dataset.confirmado; return; }
    const guarda = T.guardaDoElemento(botao, contextoDeConfirmacao(botao));
    if (!guarda) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    pedir({ titulo: guarda.titulo, texto: guarda.texto, opcoes: [{ id: "ok", rotulo: guarda.ok, principal: true }] }).then((r) => {
      if (r !== "ok") return;
      botao.dataset.confirmado = "1";
      botao.click();
    });
  }, true);

  // ---------- Feed, topo, dock ----------
  const iconesDiario = { oraculo: "🔮", rolagem: "🎲", loot: "🎁", item: "🧪", combate: "⚔️", nota: "📝", descanso: "🛏", mundo: "🌍", cena: "🎬" };

  function desenharTopo(estado) {
    $("tu-aventura").textContent = estado.titulo || "Aventura sem título";
    $("tu-cena").textContent = estado.cena;
    $("tu-caos").textContent = estado.caos;
    $("tu-caos-rotulo").textContent = T.rotuloCaos(estado.caos);
    $("tu-relogio").textContent = T.relogio(api().mundo(), estado.horas || 0).textoCompleto;
  }

  function desenharFeed(estado) {
    const ultimas = estado.entradas.slice(-8).reverse();
    $("tu-feed").replaceChildren(...(ultimas.length ? ultimas : [null]).map((e) => e
      ? el("li", {}, el("span", { "aria-hidden": "true", texto: iconesDiario[e.tipo] || "•" }), " ", el("span", { texto: e.texto }))
      : el("li", { class: "tu-vazio-feed", texto: "Nada aconteceu ainda. Toque num marcador do mapa para começar." })));
  }

  function barra(rotulo, valor, max, classe) {
    const pct = max > 0 ? Math.max(0, Math.min(100, (valor / max) * 100)) : 0;
    const preenchimento = el("span", { class: "tu-barra-cheio" });
    preenchimento.style.width = `${pct}%`;
    return el("div", { class: `tu-barra ${classe}`, role: "img", "aria-label": `${rotulo} ${valor} de ${max}` }, preenchimento, el("span", { class: "tu-barra-texto", texto: `${rotulo} ${valor}/${max}` }));
  }

  function montarDock() {
    const dock = $("tu-dock");
    const botao = (id, icone, rotulo, acao) => el("button", { type: "button", id: `tu-d-${id}`, class: "tu-d-btn", onclick: acao }, el("span", { class: "tu-d-icone", "aria-hidden": "true", texto: icone }), el("span", { texto: rotulo }));
    dock.replaceChildren(
      el("div", { class: "tu-d-pessoa" },
        el("img", { id: "tu-d-retrato", alt: "", width: "56", height: "56", hidden: "" }),
        el("div", { class: "tu-d-nome" }, el("strong", { id: "tu-d-nome", texto: "Sem personagem" }), el("small", { id: "tu-d-sub" })),
        el("div", { id: "tu-d-barras", class: "tu-d-barras" })),
      el("div", { class: "tu-d-acoes" },
        botao("mover", "👣", "Mover", () => focarMapa()),
        botao("atacar", "⚔️", "Atacar", () => acaoDoTurno(false)),
        botao("rituais", "🔮", "Rituais", () => acaoDoTurno(true)),
        botao("mochila", "🎒", "Mochila", () => abrirFolha("mochila")),
        botao("assimilacoes", "🧬", "Assimilações", () => $("abrir-assimilacoes").click()),
        botao("descansar", "🛏", "Descansar", () => abrirFolha("descanso")),
        botao("pericia", "🎯", "Testar perícia", () => abrirFolha("pericia"))),
      el("button", { type: "button", id: "tu-d-defesa", class: "tu-d-defesa", onclick: () => abrirFolha("mochila") }));
  }

  function definirExploracao(valor) {
    explorando = Boolean(valor);
    desenharPalco(api().estado());
    desenharNarrativa(api().estado());
  }

  function focarMapa() {
    fecharFolha(false);
    if ($("tu-palco").dataset.vista === "narrativa") definirExploracao(true);
    const palco = $("tu-palco");
    palco.classList.add("tu-pulso");
    setTimeout(() => palco.classList.remove("tu-pulso"), 1600);
    api().aviso(palco.dataset.vista === "combate" ? "No seu turno, toque num hexágono para mover." : "Toque num hexágono do mapa para mover o personagem.");
  }

  function acaoDoTurno(ritual) {
    const emCombate = $("tu-palco").dataset.vista === "combate";
    const seletor = $(emCombate ? "combate-acao" : "acao");
    if (ritual) {
      const opcao = [...seletor.querySelectorAll("optgroup")].find((g) => g.label === "Rituais")?.querySelector("option");
      if (!opcao) return api().aviso("Este personagem não tem rituais disponíveis.");
      seletor.value = opcao.value;
      seletor.dispatchEvent(new Event("change"));
    }
    if (emCombate) { fecharFolha(false); seletor.focus(); seletor.scrollIntoView({ block: "center" }); } else abrirFolha("acao");
  }

  function desenharDock(estado) {
    const p = estado.personagem;
    const imgCartao = document.querySelector("#cartao-personagem img");
    const retrato = $("tu-d-retrato");
    retrato.hidden = !(p && imgCartao?.src && !imgCartao.hidden);
    if (!retrato.hidden) { retrato.src = imgCartao.src; retrato.alt = `Retrato de ${p.nome}`; }
    $("tu-d-nome").textContent = p?.nome || "Sem personagem";
    $("tu-d-sub").textContent = p ? `Nível ${p.nivel}` : "";
    $("tu-d-barras").replaceChildren(...(p ? [barra("PV", p.vida, p.vidaMaxima, "tu-pv"), barra("PD · Sanidade", p.determinacao, p.determinacaoMaxima, "tu-pd")] : []));
    for (const id of ["atacar", "rituais", "descansar", "pericia", "mochila", "assimilacoes"]) $(`tu-d-${id}`).disabled = !p;
    $("tu-d-assimilacoes").title = $("resumo-assimilacoes").textContent;
    $("tu-d-defesa").textContent = `🛡 ${$("resumo-defesa").textContent.slice(0, 80)}`;
  }

  function desenharPalco(estado) {
    const ativo = !$("combate-ativo").hidden;
    const vista = T.escolherVista({ combate: ativo, calabouco: Boolean(estado.calabouco), explorando });
    $("tu-palco").dataset.vista = vista;
    $("tu-vazio").hidden = Boolean(estado.personagem);
    const loot = !$("combate-loot").hidden;
    let botaoLoot = $("tu-loot");
    if (loot && !botaoLoot) $("tu-lateral").querySelector(".tu-fluxo").prepend(el("button", { type: "button", id: "tu-loot", texto: "🎁 Deixar o loot no chão", onclick: () => $("combate-loot").click() }));
    if (!loot && botaoLoot) botaoLoot.remove();
  }

  function desenharNarrativa(estado) {
    $("tu-narrativa-titulo").textContent = `Cena ${estado.cena}${estado.local ? ` · ${estado.local}` : ""}`;
    $("tu-narrativa-objetivo").textContent = estado.objetivo ? `Objetivo: ${estado.objetivo}` : "";
    const entradas = estado.entradas.slice(-6);
    $("tu-narrativa-texto").replaceChildren(...(entradas.length ? entradas : [null]).map((e) => el("p", {}, ...(e
      ? [el("span", { "aria-hidden": "true", texto: `${iconesDiario[e.tipo] || "•"} ` }), e.texto]
      : ["A cena começa. Diga ou toque em “Explorar” para olhar ao redor, ou pergunte ao oráculo."]))));
    $("tu-nar-combate").disabled = $("combate-iniciar").disabled || !estado.personagem;
    for (const id of ["tu-nar-explorar", "tu-nar-oraculo", "tu-nar-fim-cena"]) $(id).disabled = !estado.personagem;
  }

  // ---------- Cartões de ação nos marcadores ----------
  const cartao = () => $("tu-cartao");
  let cartaoDe = null;
  const fecharCartao = () => { cartao().hidden = true; cartao().replaceChildren(); cartaoDe = null; };

  function mostrarCartao(dados, executar) {
    cartao().replaceChildren(
      el("button", { type: "button", class: "tu-fechar", "aria-label": "Fechar cartão", texto: "✕", onclick: fecharCartao }),
      ...(dados.miniatura ? [el("img", { class: "tu-cartao-mini", src: dados.miniatura, alt: "", width: "56", height: "56" })] : []),
      el("h3", { texto: dados.titulo }),
      el("p", { texto: dados.texto }),
      el("div", { class: "tu-cartao-acoes" }, ...dados.acoes.map((a) => el("button", { type: "button", class: a.principal ? "principal" : "", texto: a.rotulo, onclick: async () => {
        fecharCartao();
        try { await executar(a.id); } catch (erro) { api().aviso(erro.message || String(erro)); }
      } }))));
    cartao().hidden = false;
    cartao().querySelector("button:not(.tu-fechar)")?.focus({ preventScroll: true });
  }

  let pontoEmCombate = null;
  const registrar = (tipo, texto) => api().atualizar(solo.registrar(api().estado(), tipo, texto));
  const resolver = (id, texto) => api().atualizar(T.resolverPonto(api().estado(), id, texto));

  function irPara(m) {
    api().atualizar(solo.moverNoMapa(api().estado(), m.x, m.y));
    api().passarHoras(1 / 6);
  }

  async function agirNoMarcador(m, acao) {
    const a = api();
    const ponto = m.ponto || {};
    if (acao === "mover") return irPara(m);
    if (acao.startsWith("pegar-chao")) {
      const itemId = acao.includes(":") ? acao.slice(acao.indexOf(":") + 1) : m.itemId;
      const nome = m.itens?.find((i) => i.id === itemId)?.nome || m.rotulo;
      const r = await pedir({ titulo: "Pegar do chão?", texto: `${nome} sai do chão do repositório e vai para a sua mochila (grava no GitHub).`, opcoes: [{ id: "ok", rotulo: "Pegar", principal: true }] });
      return r === "ok" ? a.pegarDoChao(itemId) : undefined;
    }
    if (acao === "enfrentar") {
      pontoEmCombate = m.id;
      return a.iniciarEncontro({ semente: ponto.semente, nivel: ponto.nivel });
    }
    if (acao === "esgueirar") {
      const r = a.testar({ atributo: "fisico", pericia: "Furtividade", dificuldade: 12 + Math.min(4, Math.floor(ponto.nivel / 4)), rotulo: "Esgueirar-se" });
      if (r.sucesso) return resolver(m.id, `Esgueirou-se para longe de ${m.rotulo}.`);
      registrar("combate", `${m.rotulo} notou você!`);
      pontoEmCombate = m.id;
      return a.iniciarEncontro({ semente: ponto.semente, nivel: ponto.nivel });
    }
    if (acao === "investigar") {
      const r = a.testar({ atributo: "mente", pericia: "Investigação", dificuldade: 10, rotulo: `Investigar ${m.rotulo}` });
      return registrar("nota", r.sucesso ? `Investigou ${m.rotulo}: ${m.texto}` : `Investigou ${m.rotulo}, mas não descobriu nada de novo.`);
    }
    if (acao === "contornar") {
      const r = a.testar({ atributo: "fisico", pericia: "Acrobacia", dificuldade: 12, rotulo: `Contornar ${m.rotulo}` });
      return r.sucesso ? resolver(m.id, `Contornou o perigo: ${m.texto}`) : registrar("nota", `Falhou ao contornar: ${m.texto}`);
    }
    if (acao === "falar") {
      // O NPC continua no mapa: a ficha é criada só na primeira conversa e as seguintes apenas retomam o diálogo.
      if (ponto.conversou) return registrar("nota", `Conversou de novo com ${m.rotulo}.`);
      const ficha = await a.criarNpc({ semente: ponto.semente, nivel: ponto.nivel });
      const nome = ficha?.identificacao?.nome || m.rotulo;
      const atual = api().estado();
      return a.atualizar(solo.registrar(T.atualizarPonto(atual, m.id, { conversou: true, nome: nome.slice(0, 80) }), "nota", `Conversou com ${nome}; a ficha do NPC foi guardada.`));
    }
    if (acao === "despedir") return resolver(m.id, `${m.rotulo} seguiu o seu caminho.`);
    if (acao === "pegar") {
      const gerado = await a.gerarLoot(ponto.semente);
      const itens = gerado.itens || [];
      const nomes = itens.map((i) => i.nome).join(", ") || "nada de valor";
      if (itens.length) {
        const r = await pedir({ titulo: "Deixar o loot no chão?", texto: `Achou: ${nomes}. Para pegar, ele é gravado no chão do repositório (precisa de token com escrita).`, opcoes: [{ id: "ok", rotulo: "Gravar no chão", principal: true }, { id: "anotar", rotulo: "Só anotar no diário" }] });
        if (!r) return;
        if (r === "ok") {
          try { await a.deixarNoChao(itens); } catch (erro) { a.aviso(`Sem acesso ao chão (${erro.message}); o achado foi só anotado.`); }
        }
      }
      return resolver(m.id, `Vasculhou o local e achou: ${nomes}.`);
    }
  }

  function aoMarcador(m) { mostrarCartao(T.cartaoDoMarcador(m), (acao) => agirNoMarcador(m, acao)); cartaoDe = m.id; }

  function aoSala(sala) {
    const c = api().estado().calabouco;
    mostrarCartao(T.cartaoDaSala(c, sala, calaboucoSolo), async (acao) => {
      const a = api();
      if (acao === "ir-sala") { a.atualizar(calaboucoSolo.mover(a.estado(), sala.n)); a.passarHoras(1 / 6); }
      else if (acao === "enfrentar-sala") $("calabouco-enfrentar").click();
      else if (acao === "resolver-sala") $("calabouco-resolver").click();
      else if (acao === "sair-calabouco") $("calabouco-sair").click();
      else if (acao === "investigar-sala") {
        const r = a.testar({ atributo: "mente", pericia: "Investigação", dificuldade: 10, rotulo: "Investigar a sala" });
        registrar("nota", r.sucesso ? `Investigou a sala ${sala.n}: ${sala.texto}` : `Investigou a sala ${sala.n}, sem novidades.`);
      }
    });
  }

  // ---------- Fluxo da lateral ----------
  function ligarFluxo() {
    $("tu-fim-turno").addEventListener("click", () => {
      if ($("combate-ativo").hidden) return api().aviso("Não há combate em andamento.");
      $("combate-turno").click();
    });
    $("tu-nar-explorar").addEventListener("click", () => definirExploracao(true));
    $("tu-nar-oraculo").addEventListener("click", () => $("tu-oraculo-rapido").click());
    $("tu-nar-combate").addEventListener("click", () => $("combate-iniciar").click());
    $("tu-nar-fim-cena").addEventListener("click", () => $("tu-fim-cena").click());
    $("tu-fim-cena").addEventListener("click", async () => {
      const r = await pedir({ titulo: "Finalizar a cena?", texto: "O Fator de Caos é testado e a próxima cena começa. Você manteve o controle da cena?",
        opcoes: [{ id: "controle-sim", rotulo: "Mantive o controle", principal: true }, { id: "controle-nao", rotulo: "Perdi o controle" }] });
      if (!r) return;
      explorando = false;
      $(r).click();
    });
    $("tu-oraculo-rapido").addEventListener("click", () => {
      $("perguntar").click();
      const resposta = $("resposta-oraculo").textContent;
      if (resposta) api().aviso(resposta);
    });
    $("tu-btn-oraculo").addEventListener("click", () => abrirFolha("oraculo"));
    $("tu-btn-tutorial").addEventListener("click", reabrirTutorial);
    $("tu-btn-diario").addEventListener("click", () => abrirFolha("diario"));
    $("tu-btn-mestre").addEventListener("click", () => abrirFolha("mestre"));
    const alternarLateral = (abrir) => {
      const aberta = $("tu-lateral").classList.toggle("aberta", abrir);
      $("tu-btn-lateral").setAttribute("aria-expanded", String(aberta));
      if (aberta) $("tu-lateral-fechar").focus({ preventScroll: true }); else if (abrir === false) $("tu-btn-lateral").focus({ preventScroll: true });
    };
    $("tu-btn-lateral").addEventListener("click", () => alternarLateral());
    $("tu-lateral-fechar").addEventListener("click", () => alternarLateral(false));
    // Tocar fora do painel "Agora" também o fecha.
    document.addEventListener("pointerdown", (e) => {
      if (!$("tu-lateral").classList.contains("aberta") || !(e.target instanceof Element)) return;
      if (!e.target.closest("#tu-lateral, #tu-btn-lateral, #tu-modal")) alternarLateral(false);
    });
    document.addEventListener("click", (e) => {
      const alvo = e.target instanceof Element ? e.target.closest("[data-tu-abrir]") : null;
      if (alvo) abrirMestre(alvo.dataset.tuAbrir.replace(/^mestre-/, ""));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !$("tu-modal").hidden) return;
      if (!cartao().hidden) fecharCartao(); else if ($("tu-lateral").classList.contains("aberta")) alternarLateral(false); else fecharFolha();
    });
    $("tu-folhas").addEventListener("click", (e) => { if (e.target === $("tu-folhas")) fecharFolha(); });
    // Resposta do oráculo, resultado de teste e avisos aparecem como notificação curta.
    const toast = $("status-solo");
    let limpar = 0;
    new MutationObserver(() => { clearTimeout(limpar); if (toast.textContent) limpar = setTimeout(() => { toast.textContent = ""; }, 6000); }).observe(toast, { childList: true, characterData: true, subtree: true });
  }

  // ---------- Primeira partida ----------
  const passosTutorial = [
    "Bem-vindo ao modo solo! A cena aparece como texto. Toque em 🧭 Explorar para abrir o mapa, ou em ⚔️ Iniciar combate para lutar.",
    "No mapa, toque num hexágono para mover o seu personagem (★). Cada passo gasta tempo do jogo.",
    "Toque nos ícones (⚔️ 👤 🎁 ⚠️) para ver as ações: enfrentar, falar, pegar, investigar. NPCs andam pelo mapa, um hexágono por vez.",
    "A barra de baixo tem as ações do seu turno (Mover, Atacar, Rituais, Mochila...), a Vida (PV) e a Sanidade (PD).",
    "No topo: 🔮 Oráculo responde perguntas de sim ou não, 📖 Diário guarda o que aconteceu e ⚙ Mestre reúne as configurações. Finalize a cena quando ela terminar.",
    "Em ⚙ Mestre › Personagem você escolhe ou cria a ficha. O jogo grava no navegador sozinho; o envio ao GitHub só acontece quando você pedir.",
    "Para rever este guia, toque em ❓ no topo."
  ];
  let passo = 0;

  function mostrarTutorial(forcar = false) {
    const caixa = $("tu-tutorial");
    let visto = false;
    try { visto = localStorage.getItem(chaveTutorial) === "1"; } catch { visto = true; }
    if ((visto && !forcar) || !api().estado().personagem) { caixa.hidden = true; return; }
    const encerrar = () => { try { localStorage.setItem(chaveTutorial, "1"); } catch { /* sem armazenamento */ } passo = 0; caixa.hidden = true; };
    caixa.replaceChildren(el("p", { texto: `Dica ${passo + 1}/${passosTutorial.length}: ${passosTutorial[passo]}` }),
      el("button", { type: "button", class: "principal", texto: passo + 1 < passosTutorial.length ? "Próxima" : "Entendi", onclick: () => { passo += 1; if (passo >= passosTutorial.length) encerrar(); else mostrarTutorial(true); } }),
      el("button", { type: "button", texto: "Pular", onclick: encerrar }));
    caixa.hidden = false;
  }

  const tutorialAberto = () => !$("tu-tutorial").hidden;

  function reabrirTutorial() {
    if (!api().estado().personagem) return;
    fecharFolha(false);
    passo = 0;
    mostrarTutorial(true);
    $("tu-tutorial").scrollIntoView?.({ block: "nearest" });
  }

  // ---------- Automação ----------
  function automatizar(estado) {
    const a = api();
    if (!a.tabelas.size) return;
    if (estado.personagem && !a.mundo() && !$("mundo-criar").disabled && !automatizar.criando) {
      automatizar.criando = true;
      queueMicrotask(() => { $("mundo-criar").click(); automatizar.criando = false; });
    }
    if (T.precisaGerar(estado)) {
      queueMicrotask(() => {
        const e = a.estado();
        if (T.precisaGerar(e)) a.atualizar(T.definirPontos(e, T.gerarPontos(e, a.tabelas)));
      });
    }
  }

  function desenharTudo() {
    if (!api()) return;
    const estado = api().estado();
    desenharTopo(estado);
    desenharFeed(estado);
    desenharDock(estado);
    desenharPalco(estado);
    desenharNarrativa(estado);
    if (!tutorialAberto()) mostrarTutorial();
    automatizar(estado);
  }

  // Miniaturas dos inimigos e NPCs do mapa: geradas uma vez por ponto (mesma semente da ficha/encontro criados depois) e redesenhadas ao chegar.
  const miniaturas = new Map();
  function miniaturaDoMarcador(m) {
    const p = m.ponto;
    if (!p || !["inimigo", "npc"].includes(p.tipo)) return null;
    const chave = `${p.tipo}:${p.semente}:${p.nivel}`;
    if (miniaturas.has(chave)) return miniaturas.get(chave);
    miniaturas.set(chave, null);
    Promise.resolve().then(() => api().miniaturaDoPonto(p)).then((url) => {
      if (!url) return miniaturas.delete(chave);
      miniaturas.set(chave, url);
      api().desenharMapa();
    }).catch(() => miniaturas.delete(chave));
    return null;
  }

  window.soloTelaGancho = {
    aoDesenhar: desenharTudo,
    aoMudar(antes, novo) {
      if (antes !== novo) setTimeout(() => desenharTopo(api().estado()), 0);
    },
    aoVitoria() {
      if (!pontoEmCombate) return;
      const id = pontoEmCombate;
      pontoEmCombate = null;
      setTimeout(() => { if (api().estado().pontos?.some((p) => p.id === id && !p.resolvido)) resolver(id, "Venceu o combate."); }, 0);
    },
    aoChao() {
      const assinatura = api().itensChao().map((i) => i.id).join();
      if (assinatura === window.soloTelaGancho.ultimaAssinatura) return;
      window.soloTelaGancho.ultimaAssinatura = assinatura;
      api().atualizar(api().estado());
    },
    marcadores: () => (api() ? T.marcadoresDoMapa(api().estado(), api().itensChao()).map((m) => ({ ...m, miniatura: miniaturaDoMarcador(m) })) : []),
    aoMarcador,
    aoSala,
    iconeSala: T.iconeDaSala
  };

  // ---------- Relógio do jogo ----------
  // Um segundo do jogo a cada segundo real, com a tela visível e fora de combate; os NPCs do mapa andam enquanto ele roda.
  function relogioAtivo() {
    const a = api();
    if (!a || document.visibilityState === "hidden" || !$("combate-ativo").hidden) return false;
    const estado = a.estado();
    return Boolean(estado.personagem && !estado.combate && a.mundo());
  }

  const segundosPorTurno = 10;
  let segundosNoTurno = 0;

  // A cada turno (10 s de jogo) inimigos e NPCs procuram o jogador; achado, o inimigo luta e o NPC só avisa no diário.
  function procurarNoTurno() {
    const a = api();
    const r = T.procurarJogador(a.estado(), Math.random);
    if (!r.eventos.length) return false;
    a.atualizar(r.estado);
    if (!r.achadoPor) return false;
    if (r.achadoPor.tipo === "inimigo") {
      pontoEmCombate = r.achadoPor.id;
      a.iniciarEncontro({ semente: r.achadoPor.semente, nivel: r.achadoPor.nivel });
      return true;
    }
    return false;
  }

  function tiqueDoRelogio() {
    if (!relogioAtivo()) return;
    const a = api();
    a.passarHoras(1 / 3600);
    desenharTopo(a.estado());
    segundosNoTurno += 1;
    if (segundosNoTurno >= segundosPorTurno) {
      segundosNoTurno = 0;
      if (!a.estado().calabouco && procurarNoTurno()) return;
    }
    if (a.estado().calabouco || !$("tu-modal").hidden) return;
    const estado = a.estado();
    const movido = T.moverNpcs(estado, Math.random, { ignorar: cartaoDe ? [cartaoDe] : [] });
    if (movido !== estado) a.atualizar(movido);
  }

  setInterval(tiqueDoRelogio, 1000);

  montarFolhas();
  montarDock();
  ligarFluxo();
})();
