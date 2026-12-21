// Controle por voz e narração em voz alta do modo solo: reconhece frases em português, executa as mesmas ações dos botões e lê o que acontece.
// Usa os recursos nativos do navegador (SpeechRecognition e speechSynthesis); a interpretação das frases fica em `voz-solo.js`.
(() => {
  const $ = (id) => document.getElementById(id);
  const V = vozSolo;
  const chaveVoz = "solo-voz-ativa";
  const chaveNarracao = "solo-narracao-ativa";
  const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
  const sintese = window.speechSynthesis;
  const tela = () => window.soloTela;
  const ponte = () => window.soloTelaVoz;

  const ler = (chave) => { try { return localStorage.getItem(chave) === "1"; } catch { return false; } };
  const gravar = (chave, valor) => { try { localStorage.setItem(chave, valor ? "1" : "0"); } catch { /* sem armazenamento */ } };

  let vozAtiva = false;
  let narracaoAtiva = false;
  let reconhecedor = null;
  let falando = 0;
  let ultimaFala = "";
  const recentes = [];

  // ---------- Fala ----------
  function pedacos(texto) {
    const frases = texto.match(/[^.!?;:]+[.!?;:]*\s*/g) || [texto];
    const partes = [];
    for (const f of frases) {
      if (partes.length && partes[partes.length - 1].length + f.length < 180) partes[partes.length - 1] += f; else partes.push(f);
    }
    return partes.map((p) => p.trim()).filter(Boolean);
  }

  function falar(texto, { forcar = false, guardar = true } = {}) {
    const limpo = String(texto || "").replace(/\s+/g, " ").trim();
    if (!limpo) return;
    if (guardar) ultimaFala = limpo;
    recentes.push({ texto: V.normalizar(limpo), em: Date.now() });
    if (recentes.length > 20) recentes.shift();
    if (!sintese || (!narracaoAtiva && !forcar)) return;
    for (const parte of pedacos(limpo)) {
      const fala = new SpeechSynthesisUtterance(parte);
      fala.lang = "pt-BR";
      const fim = () => { falando = Math.max(0, falando - 1); if (!falando) retomarEscuta(); };
      fala.onend = fim;
      fala.onerror = fim;
      if (!falando) pausarEscuta();
      falando += 1;
      sintese.speak(fala);
    }
  }

  function silenciar() {
    sintese?.cancel();
    falando = 0;
    retomarEscuta();
  }

  // Evita ler duas vezes o mesmo fato (diário e aviso curto costumam repetir o texto).
  const jaDito = (texto) => {
    const n = V.normalizar(texto);
    return n && recentes.some((r) => Date.now() - r.em < 4000 && (r.texto.includes(n) || n.includes(r.texto)));
  };

  // ---------- Escuta ----------
  function pausarEscuta() { try { reconhecedor?.stop(); } catch { /* já parado */ } }
  function retomarEscuta() {
    if (!vozAtiva || falando || !reconhecedor) return;
    try { reconhecedor.start(); } catch { /* já escutando */ }
  }

  function marcarBotoes() {
    $("tu-btn-voz").setAttribute("aria-pressed", String(vozAtiva));
    $("tu-btn-voz").classList.toggle("tu-ouvindo", vozAtiva);
    $("tu-btn-narrar").setAttribute("aria-pressed", String(narracaoAtiva));
  }

  function definirNarracao(valor, avisar = true) {
    narracaoAtiva = Boolean(valor) && Boolean(sintese);
    gravar(chaveNarracao, narracaoAtiva);
    if (!narracaoAtiva) sintese?.cancel();
    marcarBotoes();
    if (avisar) tela()?.aviso(narracaoAtiva ? "Narração em voz alta ligada." : "Narração em voz alta desligada.");
  }

  function ligarVoz() {
    if (!Reconhecimento) { tela()?.aviso("Este navegador não tem reconhecimento de voz. Use o Chrome ou o Edge."); return; }
    if (!reconhecedor) {
      reconhecedor = new Reconhecimento();
      reconhecedor.lang = "pt-BR";
      reconhecedor.continuous = true;
      reconhecedor.interimResults = false;
      reconhecedor.maxAlternatives = 1;
      reconhecedor.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i += 1) {
          if (e.results[i].isFinal && !falando) executarTexto(e.results[i][0].transcript);
        }
      };
      reconhecedor.onend = () => setTimeout(retomarEscuta, 250);
      reconhecedor.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          desligarVoz();
          tela()?.aviso("O microfone foi bloqueado. Libere o microfone para este site e ative a voz de novo.");
        }
      };
    }
    vozAtiva = true;
    gravar(chaveVoz, true);
    marcarBotoes();
    if (!narracaoAtiva) definirNarracao(true, false);
    falar(`Controle por voz ligado. Diga ajuda para ouvir os comandos. ${V.narrativa(tela().estado())}`, { forcar: true });
    if (!falando) retomarEscuta();
  }

  function desligarVoz() {
    vozAtiva = false;
    gravar(chaveVoz, false);
    pausarEscuta();
    marcarBotoes();
  }

  // ---------- Execução dos comandos ----------
  const visivel = (b) => !b.disabled && b.getClientRects().length > 0 && !b.closest("[hidden]");

  function respostaModal(texto) {
    const botoes = ponte().opcoesDoModal();
    const rotulos = botoes.slice(0, -1).map((b) => b.textContent);
    const i = V.escolherOpcao(texto, rotulos);
    if (i < 0) return falar(`Diga uma das opções: ${[...rotulos, "Cancelar"].join(", ")}.`);
    botoes[i].click();
  }

  function executarTexto(texto) {
    const estado = tela()?.estado();
    if (!estado) return;
    if (ponte().opcoesDoModal().length) return respostaModal(texto);
    const comando = V.interpretar(texto, { vista: ponte().vista(), calabouco: Boolean(estado.calabouco) });
    if (!comando) return;
    Promise.resolve(executar(comando, estado)).catch((erro) => falar(erro.message || String(erro), { forcar: true }));
  }

  const dizer = (texto) => falar(texto, { forcar: true });

  function descreverPerto(estado) {
    const pos = solo.posicaoNoMapa(estado);
    const perto = ponte().marcadores().map((m, i) => ({ m, i })).filter(({ m }) => Math.abs(m.x - pos.x) + Math.abs(m.y - pos.y) <= 1);
    return perto.length ? `Perto de você: ${perto.map(({ m, i }) => `${i + 1}, ${m.rotulo}`).join("; ")}.` : "";
  }

  function marcadorDe(n) {
    const lista = ponte().marcadores();
    const m = lista[n - 1];
    if (!m) throw new Error(lista.length ? `Só há ${lista.length} ${lista.length === 1 ? "ponto" : "pontos"} de interesse.` : "Não há nada de interesse por perto.");
    return m;
  }

  function botaoPorNome(nome, raiz = document) {
    const alvo = V.normalizar(nome);
    const botoes = [...raiz.querySelectorAll("button")].filter(visivel);
    const rotulo = (b) => V.normalizar(`${b.getAttribute("aria-label") || ""} ${b.textContent}`);
    return botoes.find((b) => V.normalizar(b.textContent) === alvo) || botoes.find((b) => rotulo(b).includes(alvo));
  }

  function inimigosVivos(estado) { return (estado.combate?.combatentes || []).filter((c) => c.lado !== "jogador" && c.vida > 0); }

  function alvoDoCombate(estado, n) {
    const vivos = inimigosVivos(estado);
    return vivos.find((c) => c.id.split("-")[1] === String(n)) || vivos[n - 1] || vivos[0];
  }

  const hexDe = (c) => document.querySelector(`#combate-grade button[data-x="${c.x}"][data-y="${c.y}"]`);

  function minhaVez(estado) {
    const c = estado.combate;
    return Boolean(c) && c.combatentes.find((x) => x.id === c.ordem[c.turno])?.lado === "jogador";
  }

  function escolherAcao(nome) {
    const alvo = V.normalizar(nome);
    const seletor = $("combate-acao");
    const opcao = [...seletor.options].find((o) => V.normalizar(o.textContent).includes(alvo));
    if (!opcao) throw new Error(`Não achei a ação ${nome}. Diga listar ações.`);
    seletor.value = opcao.value;
    seletor.dispatchEvent(new Event("change"));
    return opcao.textContent;
  }

  function confirmarAcaoDoCombate() {
    const agir = $("combate-confirmar-acao");
    if (agir.disabled) return dizer($("combate-pendente").textContent || "Não é possível agir assim. Diga aproximar do inimigo e tente de novo.");
    agir.click();
  }

  function agirNoCombate(estado, nome, n) {
    if (!minhaVez(estado)) return dizer("Aguarde: não é a sua vez.");
    const rotulo = nome ? escolherAcao(nome) : null;
    if (n !== null || nome === null) {
      const alvo = alvoDoCombate(estado, n || 1);
      if (!alvo) return dizer("Não há inimigos de pé.");
      hexDe(alvo)?.click();
    } else {
      // Sem alvo dito: tenta o próprio personagem (cura e defesa) e, se não servir, o primeiro inimigo.
      const eu = estado.combate.combatentes.find((c) => c.lado === "jogador");
      hexDe(eu)?.click();
      if ($("combate-confirmar-acao").disabled) { hexDe(eu)?.click(); const alvo = alvoDoCombate(estado, 1); if (alvo) hexDe(alvo)?.click(); }
    }
    if (rotulo) falar(`Ação: ${rotulo}.`, { forcar: true, guardar: false });
    confirmarAcaoDoCombate();
  }

  function aproximar(estado, n) {
    if (!minhaVez(estado)) return dizer("Aguarde: não é a sua vez.");
    const alvo = alvoDoCombate(estado, n);
    if (!alvo) return dizer("Não há inimigos de pé.");
    const posicao = (x, y) => [x + (y % 2) * 0.5, y * 0.87];
    const [ax, ay] = posicao(alvo.x, alvo.y);
    const candidatos = [...document.querySelectorAll("#combate-grade .combate-alcance")]
      .map((b) => { const [px, py] = posicao(Number(b.dataset.x), Number(b.dataset.y)); return { b, d: Math.hypot(px - ax, py - ay) }; })
      .sort((a, b) => a.d - b.d);
    if (!candidatos.length) return dizer("Não há casas ao alcance do movimento.");
    candidatos[0].b.click();
    const mover = $("combate-confirmar-mover");
    if (mover.disabled) return dizer($("combate-pendente").textContent);
    mover.click();
    dizer(`Você se aproximou de ${alvo.nome}.`);
  }

  async function executar(c, estado) {
    const a = tela();
    const p = ponte();
    switch (c.tipo) {
      case "ajuda": return dizer(V.ajuda);
      case "repetir": return dizer(ultimaFala || "Não há nada para repetir.");
      case "silenciar": return silenciar();
      case "desligar-voz": desligarVoz(); return dizer("Controle por voz desligado.");
      case "vista":
        if (c.vista === "narrativa") {
          if (p.vista() === "combate") return dizer("Termine o combate antes de voltar à narrativa.");
          if (estado.calabouco) return dizer("Saia do calabouço antes de voltar à narrativa.");
          p.explorar(false);
          return dizer(`${V.textoDeVista("narrativa")} ${V.narrativa(a.estado())}`);
        }
        if (p.vista() === "combate") return dizer("Você está em combate.");
        p.explorar(true);
        return dizer(`${V.textoDeVista(p.vista())} ${V.descreverMarcadores(p.marcadores(), solo.posicaoNoMapa(a.estado()))}`);
      case "narrar": return dizer(V.narrativa(estado));
      case "status": return dizer(V.textoStatus(estado.personagem));
      case "hora": return dizer($("tu-relogio").textContent);
      case "oraculo": {
        $("chance").value = c.chance;
        $("pergunta").value = c.pergunta;
        $("perguntar").click();
        return dizer($("resposta-oraculo").textContent || "O oráculo não respondeu.");
      }
      case "fim-cena": {
        $("tu-fim-cena").click();
        if (c.controle === null) return;
        await new Promise((r) => setTimeout(r, 0));
        const botoes = p.opcoesDoModal();
        botoes[c.controle ? 0 : 1]?.click();
        return;
      }
      case "descanso": {
        const botao = $(`descanso-${c.nivel}`);
        if (botao.disabled) return dizer("Não é possível descansar agora.");
        botao.click();
        return;
      }
      case "painel":
        if (c.painel === "assimilacoes") return $("abrir-assimilacoes").click();
        p.abrirFolha(c.painel);
        return c.painel === "diario" ? dizer(V.narrativa(estado, 8)) : dizer("Mochila aberta. Diga usar e o nome do item, ou fechar janela.");
      case "fechar": return p.fecharFolha();
      case "pericia": {
        const alvo = V.normalizar(c.nome);
        const opcao = [...$("pericia").options].find((o) => V.normalizar(o.textContent).includes(alvo));
        if (!opcao) return dizer(`Não achei a perícia ${c.nome}.`);
        $("pericia").value = opcao.value;
        $("pericia").dispatchEvent(new Event("change"));
        $("testar").click();
        return dizer($("resultado-teste").textContent || "Não foi possível testar agora.");
      }
      case "iniciar-combate":
        if ($("combate-iniciar").disabled) return dizer("Não há encontro pronto. Explore e enfrente uma ameaça.");
        return $("combate-iniciar").click();
      case "fim-turno": return $("combate-turno").disabled ? dizer("Não é possível encerrar o turno agora.") : $("combate-turno").click();
      case "fugir": return $("combate-fugir").click();
      case "listar-acoes": return dizer([...$("combate-acao").options].map((o, i) => `${i + 1}: ${o.textContent}`).join(". "));
      case "listar-inimigos": return dizer([...document.querySelectorAll("#combate-inimigos li")].map((li) => li.textContent).join(". ") || "Não há inimigos.");
      case "atacar": return agirNoCombate(estado, null, c.alvo);
      case "usar": return agirNoCombate(estado, c.nome, c.alvo);
      case "aproximar": return aproximar(estado, c.alvo);
      case "confirmar-combate": {
        const botao = [$("combate-confirmar-acao"), $("combate-confirmar-mover")].find((b) => !b.disabled);
        return botao ? botao.click() : dizer("Não há nada para confirmar.");
      }
      case "listar": {
        if (p.vista() === "narrativa") p.explorar(true);
        return dizer(V.descreverMarcadores(p.marcadores(), solo.posicaoNoMapa(a.estado())));
      }
      case "marcador": {
        if (p.vista() === "narrativa") p.explorar(true);
        const m = marcadorDe(c.n);
        let acao = c.acao;
        if (acao === "pegar" && m.tipo === "chao") acao = m.itens?.length ? `pegar-chao:${m.itens[0].id}` : "pegar-chao";
        const acoes = telaUnica.cartaoDoMarcador(m).acoes;
        if (!acoes.some((x) => x.id === acao)) return dizer(`Aqui não dá para isso. Opções para ${m.rotulo}: ${acoes.map((x) => x.rotulo).join(", ")}.`);
        await p.agirNoMarcador(m, acao);
        return;
      }
      case "direcao": {
        if (p.vista() === "narrativa") p.explorar(true);
        if (p.vista() !== "mapa") return dizer(p.vista() === "combate" ? "No combate, diga aproximar do inimigo." : "No calabouço, diga ir para a sala e o número.");
        const pos = solo.posicaoNoMapa(estado);
        const x = Math.max(0, Math.min(solo.mapa.largura - 1, pos.x + c.dx * c.passos));
        const y = Math.max(0, Math.min(solo.mapa.altura - 1, pos.y + c.dy * c.passos));
        if (x === pos.x && y === pos.y) return dizer("Você está na borda do mapa.");
        a.atualizar(solo.moverNoMapa(estado, x, y));
        a.passarHoras(c.passos / 6);
        return dizer(`Você se moveu. ${descreverPerto(a.estado()) || "Nada de interesse por perto."}`);
      }
      case "sala": {
        if (c.acao === "ir") {
          a.atualizar(calaboucoSolo.mover(estado, c.n));
          a.passarHoras(1 / 6);
          return dizer($("calabouco-info").textContent);
        }
        const id = { enfrentar: "calabouco-enfrentar", resolver: "calabouco-resolver", sair: "calabouco-sair" }[c.acao];
        return visivel($(id)) ? $(id).click() : dizer("Isso não é possível nesta sala agora.");
      }
      case "listar-salas": return dizer($("calabouco-info").textContent);
      case "usar-item": {
        const alvo = V.normalizar(c.nome);
        const botao = [...document.querySelectorAll('button[aria-label^="Usar "]')].filter(visivel).find((b) => V.normalizar(b.getAttribute("aria-label")).includes(alvo));
        return botao ? botao.click() : dizer(`Não achei o item ${c.nome}. Diga mochila para abrir a lista.`);
      }
      case "botao": {
        const aberta = p.opcoesDoModal().length;
        const botao = botaoPorNome(c.nome, aberta ? $("tu-modal") : document);
        return botao ? botao.click() : dizer(`Não achei um botão chamado ${c.nome}.`);
      }
      default: return dizer("Não entendi. Diga ajuda para ouvir os comandos.");
    }
  }

  // ---------- Leitura automática do que acontece ----------
  let entradasLidas = null;

  function lerNovasEntradas() {
    const estado = tela()?.estado();
    if (!estado) return;
    const total = estado.entradas.length;
    if (entradasLidas === null || total < entradasLidas) { entradasLidas = total; return; }
    const novas = estado.entradas.slice(entradasLidas);
    entradasLidas = total;
    if (!narracaoAtiva) return;
    const textos = novas.slice(-4).map((e) => e.texto).filter((t) => !jaDito(t));
    if (textos.length) falar(textos.join(" "));
  }

  function observar(id, aoMudar, opcoes = { childList: true, characterData: true, subtree: true }) {
    const alvo = $(id);
    if (alvo) new MutationObserver(aoMudar).observe(alvo, opcoes);
  }

  function ligarLeitura() {
    observar("tu-feed", lerNovasEntradas);
    observar("status-solo", () => { const t = $("status-solo").textContent; if (t && narracaoAtiva && !jaDito(t)) falar(t); });
    observar("combate-aviso", () => { const t = $("combate-aviso").textContent; if (t && narracaoAtiva && !jaDito(t)) falar(t); });
    let linhas = 0;
    observar("combate-log", () => {
      const itens = [...document.querySelectorAll("#combate-log li")].map((li) => li.textContent);
      const novas = itens.length >= linhas ? itens.slice(linhas) : itens;
      linhas = itens.length;
      if (narracaoAtiva && novas.length) falar(novas.slice(-3).join(" "));
    });
    observar("combate-status", () => { const t = $("combate-status").textContent; if (t && narracaoAtiva && !jaDito(t)) falar(t, { guardar: false }); });
    observar("tu-modal", () => {
      const botoes = ponte().opcoesDoModal();
      if (!botoes.length || !narracaoAtiva) return;
      const caixa = $("tu-modal");
      falar(`${caixa.querySelector("h2")?.textContent || ""}. ${caixa.querySelector("p")?.textContent || ""} Diga: ${botoes.map((b) => b.textContent).join(", ")}.`);
    }, { childList: true, attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("solo-vista", (e) => {
      if (!narracaoAtiva) return;
      const estado = tela().estado();
      falar(e.detail.vista === "narrativa" ? `${V.textoDeVista("narrativa")} ${V.narrativa(estado)}` : V.textoDeVista(e.detail.vista));
    });
  }

  // ---------- Início ----------
  function iniciar() {
    if (!$("tu-btn-voz") || !tela()) return false;
    if (!Reconhecimento) { $("tu-btn-voz").disabled = true; $("tu-btn-voz").title = "Este navegador não tem reconhecimento de voz."; }
    if (!sintese) { $("tu-btn-narrar").disabled = true; $("tu-btn-narrar").title = "Este navegador não lê textos em voz alta."; }
    $("tu-btn-voz").addEventListener("click", () => (vozAtiva ? (desligarVoz(), dizer("Controle por voz desligado.")) : ligarVoz()));
    $("tu-btn-narrar").addEventListener("click", () => definirNarracao(!narracaoAtiva));
    document.addEventListener("keydown", (e) => {
      if (!e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "v") { e.preventDefault(); $("tu-btn-voz").click(); }
      else if (k === "n") { e.preventDefault(); $("tu-btn-narrar").click(); }
      else if (k === "r") { e.preventDefault(); dizer(ultimaFala || V.narrativa(tela().estado())); }
    });
    narracaoAtiva = ler(chaveNarracao) && Boolean(sintese);
    marcarBotoes();
    ligarLeitura();
    lerNovasEntradas();
    if (ler(chaveVoz) && Reconhecimento) ligarVoz();
    window.soloVoz = { executarTexto, falar: dizer };
    return true;
  }

  window.addEventListener("load", () => { if (!iniciar()) setTimeout(iniciar, 500); });
})();
