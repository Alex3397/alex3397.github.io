const assimilacoesFicha = (() => {
  const catalogo = typeof assimilacoesCatalogo !== "undefined" ? assimilacoesCatalogo : require("./assimilacoes-catalogo.js");
  const arte = typeof assimilacoesArte !== "undefined" ? assimilacoesArte : require("./assimilacoes-arte.js");
  const NIVEIS = 5;
  const ORDEM_TIPOS = ["evolutiva", "adaptativa", "inoportuna"];

  const vazio = () => ({ cartas: [] });

  function valido(estado) {
    if (estado === undefined) return true;
    if (estado === null || typeof estado !== "object" || Array.isArray(estado) || !Array.isArray(estado.cartas)) return false;
    const ids = new Set();
    return estado.cartas.every((carta) => {
      if (carta === null || typeof carta !== "object" || !catalogo.porId(carta.id) || ids.has(carta.id)) return false;
      ids.add(carta.id);
      return Array.isArray(carta.niveis) && new Set(carta.niveis).size === carta.niveis.length
        && carta.niveis.every((nivel) => Number.isInteger(nivel) && nivel >= 1 && nivel <= NIVEIS);
    });
  }

  function adicionar(estado, id) {
    if (!catalogo.porId(id)) throw new Error("Carta de Assimilação desconhecida.");
    if (estado.cartas.some((carta) => carta.id === id)) throw new Error("O personagem já possui esta carta.");
    return { cartas: [...estado.cartas, { id, niveis: [] }] };
  }

  const remover = (estado, id) => ({ cartas: estado.cartas.filter((carta) => carta.id !== id) });

  function definirNivel(estado, id, nivel, ativo) {
    if (!Number.isInteger(nivel) || nivel < 1 || nivel > NIVEIS) throw new Error("Nível de Assimilação inválido.");
    return {
      cartas: estado.cartas.map((carta) => {
        if (carta.id !== id) return carta;
        const niveis = new Set(carta.niveis);
        if (ativo) niveis.add(nivel);
        else niveis.delete(nivel);
        return { ...carta, niveis: [...niveis].sort((a, b) => a - b) };
      })
    };
  }

  // Dispara ao cruzar de menos de 50% para pelo menos 50% de PD gastos, ou quando uma única perda já equivale à metade do máximo.
  function limiarAtingido(anterior, atual, maximo) {
    if (![anterior, atual, maximo].every(Number.isFinite) || maximo <= 0 || atual >= anterior) return false;
    const cruzou = (maximo - atual) * 2 >= maximo && (maximo - anterior) * 2 < maximo;
    return cruzou || (anterior - atual) * 2 >= maximo;
  }

  // Um d6 por tipo; vencem os tipos com o maior resultado (empates resultam em mais de um tipo).
  function rolarTeste(aleatorio = Math.random) {
    const resultados = ORDEM_TIPOS.map((tipo) => ({ tipo, valor: Math.floor(aleatorio() * 6) + 1 }));
    const maior = Math.max(...resultados.map((item) => item.valor));
    return { resultados, tipos: resultados.filter((item) => item.valor === maior).map((item) => item.tipo) };
  }

  const SVG = "http://www.w3.org/2000/svg";

  function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  }

  function criarArte(carta) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 120 120");
    svg.setAttribute("class", "carta-arte");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.innerHTML = arte.ilustracao(carta.id);
    return svg;
  }

  function criarCarta(carta, nivelAtivo, aoNivel, aoVirar, iniciarVirada) {
    const tipo = catalogo.TIPOS[carta.tipo];
    const elemento = criarElemento("div", `carta-assimilacao carta-${carta.tipo}`);
    elemento.tabIndex = 0;
    elemento.setAttribute("role", "group");
    elemento.setAttribute("aria-roledescription", "carta");
    elemento.dataset.carta = carta.id;
    const rotulo = `${carta.nome}, ${carta.valor} de ${tipo.naipe}, ${tipo.nome}`;
    elemento.setAttribute("aria-label", `${rotulo}. Pressione Enter ou Espaço para virar a carta.`);
    elemento.title = "Clique para virar a carta";
    const giro = criarElemento("div", "carta-giro");

    const frente = criarElemento("div", "carta-face carta-frente");
    frente.append(
      criarElemento("span", "carta-canto carta-canto-superior", carta.canto),
      criarArte(carta),
      criarElemento("h4", "carta-titulo", carta.nome),
      criarElemento("span", "carta-canto carta-canto-inferior", carta.canto)
    );

    const verso = criarElemento("div", "carta-face carta-verso");
    verso.inert = true;
    verso.setAttribute("aria-hidden", "true");
    const cabecalho = criarElemento("header", "carta-cabecalho");
    cabecalho.append(
      criarElemento("span", "carta-canto", carta.canto),
      criarElemento("h4", "carta-titulo", `Mutação ${carta.nome}`),
      criarElemento("small", "", tipo.nome)
    );
    const lista = criarElemento("ol", "carta-niveis");
    carta.niveis.forEach((descricao, indice) => {
      const nivel = indice + 1;
      const item = criarElemento("li", "carta-nivel");
      const label = criarElemento("label");
      const caixa = document.createElement("input");
      caixa.type = "checkbox";
      caixa.checked = nivelAtivo(nivel);
      caixa.setAttribute("aria-label", `Nível ${nivel} de ${carta.nome} desbloqueado`);
      caixa.addEventListener("change", () => {
        item.classList.toggle("nivel-ativo", caixa.checked);
        aoNivel(nivel, caixa.checked);
      });
      item.classList.toggle("nivel-ativo", caixa.checked);
      label.append(caixa, criarElemento("strong", "", `Nível ${nivel}`));
      item.append(label, criarElemento("p", "", descricao));
      lista.append(item);
    });
    verso.append(cabecalho, lista);
    giro.append(frente, verso);
    elemento.append(giro);

    function aplicarVirada(virada) {
      elemento.classList.toggle("virada", virada);
      frente.inert = virada;
      frente.setAttribute("aria-hidden", String(virada));
      verso.inert = !virada;
      verso.setAttribute("aria-hidden", String(!virada));
      elemento.title = virada ? "Clique para ver a frente da carta" : "Clique para virar a carta";
    }
    function virar() {
      const virada = !elemento.classList.contains("virada");
      aplicarVirada(virada);
      aoVirar(virada);
    }
    if (iniciarVirada) aplicarVirada(true);
    elemento.addEventListener("click", (evento) => {
      if (evento.target instanceof Element && evento.target.closest("input, label, button, a")) return;
      virar();
    });
    elemento.addEventListener("keydown", (evento) => {
      if (evento.target !== elemento || (evento.key !== "Enter" && evento.key !== " ")) return;
      evento.preventDefault();
      virar();
    });
    return elemento;
  }

  // Cria a gaveta lateral, o modal de teste e liga a observação da Determinação.
  function criar({ raiz, atual, maximo, aoAlterar, carregada = () => true, aleatorio = Math.random }) {
    let estado = vazio();
    let ultimo = Number(atual.value);
    let destacados = new Set();
    let filtro = "todas";
    let aberta = false;
    let origemFoco = null;
    let inicioToque = null;
    const viradas = new Set();

    const aba = criarElemento("button", "aba-gaveta-assimilacoes", "Assimilações");
    aba.type = "button";
    aba.setAttribute("aria-expanded", "false");
    aba.setAttribute("aria-controls", "gaveta-assimilacoes");
    aba.title = "Abrir gaveta de Assimilações (Alt + G ou deslize da borda direita)";
    const fundo = criarElemento("div", "gaveta-assimilacoes-fundo");
    fundo.hidden = true;
    const gaveta = criarElemento("aside", "gaveta-assimilacoes");
    gaveta.id = "gaveta-assimilacoes";
    gaveta.setAttribute("aria-label", "Gaveta de cartas de Assimilação");
    gaveta.inert = true;

    const cabecalho = criarElemento("header", "gaveta-cabecalho");
    const fechar = criarElemento("button", "gaveta-fechar", "×");
    fechar.type = "button";
    fechar.setAttribute("aria-label", "Fechar gaveta de Assimilações");
    cabecalho.append(criarElemento("h2", "", "Assimilações"), fechar);
    const testar = criarElemento("button", "gaveta-testar", "Realizar teste de Assimilação");
    testar.type = "button";
    const dica = criarElemento("p", "gaveta-dica", "Deslize para a direita ou pressione Esc para fechar. Clique em uma carta para virá-la.");
    const resumoTeste = criarElemento("p", "gaveta-resumo-teste");
    resumoTeste.setAttribute("role", "status");
    const statusGaveta = criarElemento("p", "texto-acessivel");
    statusGaveta.setAttribute("role", "status");
    statusGaveta.setAttribute("aria-live", "polite");
    const secaoPossuidas = criarElemento("section", "gaveta-secao");
    const listaPossuidas = criarElemento("div", "gaveta-cartas");
    secaoPossuidas.append(criarElemento("h3", "", "Cartas do personagem"), listaPossuidas);
    const secaoCatalogo = criarElemento("section", "gaveta-secao");
    const filtros = criarElemento("div", "gaveta-filtros");
    filtros.setAttribute("role", "group");
    filtros.setAttribute("aria-label", "Filtrar cartas do catálogo");
    const listaCatalogo = criarElemento("div", "gaveta-cartas");
    secaoCatalogo.append(criarElemento("h3", "", "Escolher novas cartas"), filtros, listaCatalogo);
    const corpo = criarElemento("div", "gaveta-corpo");
    corpo.append(testar, dica, resumoTeste, statusGaveta, secaoPossuidas, secaoCatalogo);
    gaveta.append(cabecalho, corpo);

    const dialogo = criarElemento("dialog", "menu-ficha-dialog dialogo-assimilacao");
    dialogo.setAttribute("aria-labelledby", "titulo-teste-assimilacao");
    const conteudoDialogo = criarElemento("div", "menu-ficha-dialog-conteudo");
    const fecharDialogo = criarElemento("button", "menu-ficha-dialog-fechar", "×");
    fecharDialogo.type = "button";
    fecharDialogo.setAttribute("aria-label", "Fechar teste de Assimilação");
    const tituloDialogo = criarElemento("h2", "", "Teste de Assimilação");
    tituloDialogo.id = "titulo-teste-assimilacao";
    const aviso = criarElemento("p", "menu-ficha-dialog-descricao");
    const explicacao = criarElemento("p", "menu-ficha-dialog-descricao",
      "Rola-se 1d6 para cada tipo. O maior resultado indica de qual tipo o jogador deve puxar ou escolher cartas; empates indicam mais de um tipo.");
    const resultadosTeste = criarElemento("ul", "resultados-assimilacao");
    resultadosTeste.setAttribute("role", "status");
    resultadosTeste.setAttribute("aria-live", "polite");
    const acoesDialogo = criarElemento("div", "acoes-assimilacao");
    const rolar = criarElemento("button", "menu-ficha-dialog-confirmar", "Rolar dados");
    rolar.type = "button";
    const concluir = criarElemento("button", "menu-ficha-dialog-confirmar", "Concluir e abrir gaveta");
    concluir.type = "button";
    concluir.hidden = true;
    const abrirSemTeste = criarElemento("button", "menu-ficha-dialog-cancelar", "Abrir gaveta");
    abrirSemTeste.type = "button";
    acoesDialogo.append(rolar, concluir, abrirSemTeste);
    conteudoDialogo.append(fecharDialogo, tituloDialogo, aviso, explicacao, resultadosTeste, acoesDialogo);
    dialogo.append(conteudoDialogo);

    raiz.append(aba, fundo, gaveta, dialogo);

    const nomesTipos = (tipos) => tipos.map((tipo) => `${catalogo.TIPOS[tipo].rotulo} (${catalogo.TIPOS[tipo].naipe} ${catalogo.TIPOS[tipo].simbolo})`).join(" e ");

    function alterar() {
      aoAlterar();
    }

    function criarSlot(carta, possuida) {
      const slot = criarElemento("div", "carta-slot");
      const existente = estado.cartas.find((item) => item.id === carta.id);
      const chaveVirada = `${possuida ? "p" : "c"}:${carta.id}`;
      const elemento = criarCarta(carta, (nivel) => Boolean(existente && existente.niveis.includes(nivel)), (nivel, ativo) => {
        estado = definirNivel(estado, carta.id, nivel, ativo);
        statusGaveta.textContent = `${carta.nome}: nível ${nivel} ${ativo ? "marcado" : "desmarcado"}.`;
        alterar();
      }, (virada) => {
        if (virada) viradas.add(chaveVirada);
        else viradas.delete(chaveVirada);
      }, viradas.has(chaveVirada));
      if (!possuida && !existente) {
        // Cartas do catálogo ainda sem dono não guardam níveis; os controles só valem depois de adicioná-las.
        elemento.querySelectorAll(".carta-verso input").forEach((caixa) => { caixa.disabled = true; });
      }
      elemento.classList.toggle("carta-destacada", destacados.has(carta.tipo));
      const acao = criarElemento("button", "carta-acao", possuida ? "Remover" : existente ? "Já possui" : "Adicionar");
      acao.type = "button";
      acao.disabled = !possuida && Boolean(existente);
      acao.setAttribute("aria-label", `${possuida ? "Remover" : "Adicionar"} carta ${carta.nome}`);
      acao.addEventListener("click", () => {
        if (possuida) {
          estado = remover(estado, carta.id);
          statusGaveta.textContent = `Carta ${carta.nome} removida.`;
        } else {
          estado = adicionar(estado, carta.id);
          statusGaveta.textContent = `Carta ${carta.nome} adicionada.`;
        }
        desenhar();
        alterar();
      });
      slot.append(elemento, acao);
      return slot;
    }

    function desenharFiltros() {
      const opcoes = [...(destacados.size ? [["sorteadas", "Sorteadas"]] : []), ["todas", "Todas"],
        ...ORDEM_TIPOS.map((tipo) => [tipo, catalogo.TIPOS[tipo].rotulo])];
      filtros.replaceChildren(...opcoes.map(([valor, texto]) => {
        const botao = criarElemento("button", "gaveta-filtro", texto);
        botao.type = "button";
        botao.setAttribute("aria-pressed", String(filtro === valor));
        botao.addEventListener("click", () => {
          filtro = valor;
          desenhar();
        });
        return botao;
      }));
    }

    function desenhar() {
      // O catálogo é carregado de forma assíncrona; a gaveta é redesenhada quando a ficha chama carregar().
      if (!catalogo.CARTAS.length) return;
      if (filtro === "sorteadas" && !destacados.size) filtro = "todas";
      listaPossuidas.replaceChildren();
      if (!estado.cartas.length) listaPossuidas.append(criarElemento("p", "gaveta-vazio", "Nenhuma carta de Assimilação até agora."));
      estado.cartas.forEach(({ id }) => listaPossuidas.append(criarSlot(catalogo.porId(id), true)));
      desenharFiltros();
      const visiveis = catalogo.CARTAS.filter((carta) => filtro === "todas" ? true
        : filtro === "sorteadas" ? destacados.has(carta.tipo) : carta.tipo === filtro);
      listaCatalogo.replaceChildren(...visiveis.map((carta) => criarSlot(carta, false)));
    }

    function abrir() {
      if (aberta) return;
      aberta = true;
      origemFoco = document.activeElement;
      gaveta.inert = false;
      gaveta.classList.add("aberta");
      fundo.hidden = false;
      aba.setAttribute("aria-expanded", "true");
      document.body.classList.add("gaveta-assimilacoes-aberta");
      fechar.focus({ preventScroll: true });
    }

    function fecharGaveta() {
      if (!aberta) return;
      aberta = false;
      gaveta.classList.remove("aberta");
      gaveta.inert = true;
      fundo.hidden = true;
      aba.setAttribute("aria-expanded", "false");
      document.body.classList.remove("gaveta-assimilacoes-aberta");
      if (origemFoco instanceof HTMLElement && document.contains(origemFoco)) origemFoco.focus({ preventScroll: true });
      else aba.focus({ preventScroll: true });
    }

    function abrirTeste(mensagem) {
      aviso.textContent = mensagem;
      resultadosTeste.replaceChildren();
      rolar.hidden = false;
      concluir.hidden = true;
      if (typeof simbolosPopups !== "undefined") simbolosPopups.sortear(dialogo);
      if (!dialogo.open) dialogo.showModal();
      rolar.focus();
    }

    function rolarEExibir() {
      const teste = rolarTeste(aleatorio);
      resultadosTeste.replaceChildren(...teste.resultados.map(({ tipo, valor }) => {
        const dadosTipo = catalogo.TIPOS[tipo];
        const vencedor = teste.tipos.includes(tipo);
        const item = criarElemento("li", `resultado-assimilacao resultado-${tipo}${vencedor ? " resultado-vencedor" : ""}`);
        item.append(criarElemento("span", "resultado-naipe", dadosTipo.simbolo),
          criarElemento("strong", "", `${dadosTipo.nome} (${dadosTipo.naipe})`),
          criarElemento("span", "resultado-valor", String(valor)));
        if (vencedor) item.append(criarElemento("em", "", "Tipo sorteado"));
        return item;
      }));
      resultadosTeste.append(criarElemento("li", "resultado-resumo", `Resultado: puxe ou escolha cartas ${teste.tipos.length > 1 ? "dos tipos" : "do tipo"} ${nomesTipos(teste.tipos)}.`));
      destacados = new Set(teste.tipos);
      filtro = teste.tipos.length === 1 ? teste.tipos[0] : "sorteadas";
      resumoTeste.textContent = `Último teste: ${nomesTipos(teste.tipos)}.`;
      rolar.hidden = true;
      concluir.hidden = false;
      concluir.focus();
      desenhar();
    }

    // O ajuste manual do campo (evento confiável) só é avaliado ao confirmar a edição, não a cada tecla.
    function observar(evento) {
      const novo = Number(atual.value);
      const max = Number(maximo.value);
      const anterior = ultimo;
      if (evento.type === "input" && evento.isTrusted) return;
      if (!Number.isFinite(novo)) return;
      ultimo = novo;
      const oculto = document.body.classList.contains("ficha-npc-valores-ocultos")
        && (!atual.classList.contains("valor-npc-revelado") || !maximo.classList.contains("valor-npc-revelado"));
      if (!carregada() || oculto || !limiarAtingido(anterior, novo, max)) return;
      abrirTeste(`Você gastou ${max - novo} de ${max} PD de Determinação (pelo menos 50%). O personagem atingiu o limiar de risco de Assimilação.`);
    }

    atual.addEventListener("input", observar);
    atual.addEventListener("change", observar);
    aba.addEventListener("click", () => (aberta ? fecharGaveta() : abrir()));
    fechar.addEventListener("click", fecharGaveta);
    fundo.addEventListener("click", fecharGaveta);
    testar.addEventListener("click", () => abrirTeste("Teste de Assimilação solicitado manualmente."));
    rolar.addEventListener("click", rolarEExibir);
    concluir.addEventListener("click", () => {
      dialogo.close();
      abrir();
    });
    abrirSemTeste.addEventListener("click", () => {
      dialogo.close();
      abrir();
    });
    fecharDialogo.addEventListener("click", () => dialogo.close());
    dialogo.addEventListener("click", (evento) => {
      if (evento.target === dialogo) dialogo.close();
    });
    document.addEventListener("keydown", (evento) => {
      if (evento.key === "Escape" && aberta && !dialogo.open) {
        evento.preventDefault();
        fecharGaveta();
      } else if (evento.altKey && !evento.ctrlKey && !evento.metaKey && evento.key.toLowerCase() === "g" && !dialogo.open) {
        evento.preventDefault();
        if (aberta) fecharGaveta();
        else abrir();
      }
    });

    // Deslizar da borda direita para a esquerda abre; deslizar para a direita sobre a gaveta fecha.
    document.addEventListener("touchstart", (evento) => {
      const toque = evento.touches[0];
      inicioToque = evento.touches.length === 1 && toque
        ? { x: toque.clientX, y: toque.clientY, dentro: gaveta.contains(evento.target) || evento.target === fundo } : null;
    }, { passive: true });
    document.addEventListener("touchend", (evento) => {
      const toque = evento.changedTouches[0];
      const inicio = inicioToque;
      inicioToque = null;
      if (!inicio || !toque) return;
      const dx = toque.clientX - inicio.x;
      const horizontal = Math.abs(dx) > Math.abs(toque.clientY - inicio.y) * 1.5;
      if (!aberta && horizontal && dx <= -60 && inicio.x >= window.innerWidth - 40) abrir();
      else if (aberta && horizontal && dx >= 60 && inicio.dentro) fecharGaveta();
    }, { passive: true });

    desenhar();

    return {
      carregar(dados) {
        estado = dados ? { cartas: dados.cartas.map((carta) => ({ id: carta.id, niveis: [...carta.niveis] })) } : vazio();
        ultimo = Number(atual.value);
        desenhar();
      },
      coletar: () => ({ cartas: estado.cartas.map((carta) => ({ id: carta.id, niveis: [...carta.niveis] })) }),
      abrir,
      fechar: fecharGaveta,
      abrirTeste
    };
  }

  return { NIVEIS, vazio, valido, adicionar, remover, definirNivel, limiarAtingido, rolarTeste, criar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = assimilacoesFicha;
