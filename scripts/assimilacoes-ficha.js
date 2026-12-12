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

  const FAIXA_TIPO = { baixa: "inoportuna", media: "evolutiva", alta: "adaptativa" };
  const CARTAS_POR_DADO = 2;
  const quantidadeDados = (lados) => Math.floor(lados / 4) + 1;

  // Posição relativa do resultado no dado: até 25% é baixa, a partir de 75% é alta; o restante é média.
  function classificarDado(valor, lados) {
    if (!Number.isInteger(lados) || lados < 2 || !Number.isInteger(valor) || valor < 1 || valor > lados) {
      throw new Error("Resultado de dado inválido.");
    }
    const posicao = (valor - 1) / (lados - 1);
    return posicao <= 0.25 ? "baixa" : posicao >= 0.75 ? "alta" : "media";
  }

  // Cada fonte ({ nome, lados }) vem da ficha e rola a mesma quantidade de dados usada nas demais rolagens.
  function rolarTeste(fontes, aleatorio = Math.random) {
    return fontes.flatMap(({ nome, lados }) => Array.from({ length: quantidadeDados(lados) }, (_, indice) => {
      const valor = Math.floor(aleatorio() * lados) + 1;
      const faixa = classificarDado(valor, lados);
      return { nome, lados, valor, faixa, tipo: FAIXA_TIPO[faixa], indice: indice + 1, total: quantidadeDados(lados) };
    }));
  }

  function embaralhar(lista, aleatorio) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i -= 1) {
      const j = Math.floor(aleatorio() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  // Cada dado gera cartas: baixos viram Inoportunas involuntárias; médios e altos colocam cartas Evolutivas ou
  // Adaptativas na pilha. O jogador escolhe metade (arredondada para cima) dos dados com carta na pilha, nunca todas.
  function montarPilha(rolagens, possuidas, aleatorio = Math.random) {
    const usadas = new Set(possuidas);
    const sortear = (tipo, quantidade) => {
      const sorteadas = embaralhar(catalogo.CARTAS.filter((carta) => carta.tipo === tipo && !usadas.has(carta.id)), aleatorio)
        .slice(0, quantidade).map((carta) => carta.id);
      sorteadas.forEach((id) => usadas.add(id));
      return sorteadas;
    };
    const involuntarias = rolagens.filter((rolagem) => rolagem.faixa === "baixa").flatMap(() => sortear("inoportuna", 1));
    const dadosDaPilha = rolagens.filter((rolagem) => rolagem.faixa !== "baixa");
    const pilha = embaralhar(dadosDaPilha.flatMap((rolagem) => sortear(rolagem.tipo, CARTAS_POR_DADO)), aleatorio);
    const escolhas = pilha.length < 2 ? pilha.length : Math.min(Math.ceil(dadosDaPilha.length / 2), pilha.length - 1);
    return { involuntarias, pilha, escolhas };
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
  function criar({ raiz, atual, maximo, aoAlterar, carregada = () => true, aleatorio = Math.random, fontes = () => [], animar = () => true }) {
    let estado = vazio();
    let ultimo = Number(atual.value);
    let destacados = new Set();
    let filtro = "todas";
    let aberta = false;
    let origemFoco = null;
    let inicioToque = null;
    const viradas = new Set();
    const montadores = new Map();
    let limparDados = () => {};
    let rodada = 0;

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
      "Rolam-se os dados de Emoção e Aptidão da ficha. Cada dado gera cartas: baixos geram Assimilações involuntárias (Inoportunas); médios e altos colocam Evolutivas e Adaptativas numa pilha, da qual você escolhe às cegas metade (arredondada para cima) dos dados da pilha.");
    const palco = criarElemento("div", "palco-dados-assimilacao");
    palco.hidden = true;
    const areaDados = criarElemento("div", "area-dados-assimilacao");
    areaDados.setAttribute("aria-hidden", "true");
    areaDados.hidden = true;
    const painelOculto = criarElemento("div");
    painelOculto.hidden = true;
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
    const pilha = criarElemento("section", "pilha-assimilacao");
    pilha.hidden = true;
    conteudoDialogo.append(fecharDialogo, tituloDialogo, aviso, explicacao, palco, painelOculto, resultadosTeste, pilha, acoesDialogo);
    // A área dos dados fica fora do conteúdo observado por dado-3d.js para evitar laços de mutação.
    dialogo.append(conteudoDialogo, areaDados);

    raiz.append(aba, fundo, gaveta, dialogo);

    const observador = typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entradas) => entradas.forEach(({ target, isIntersecting }) => {
        const montar = montadores.get(target);
        if (montar) montar(isIntersecting);
      }), { root: corpo, rootMargin: "500px 0px" })
      : null;

    const nomesTipos = (tipos) => tipos.map((tipo) => `${catalogo.TIPOS[tipo].rotulo} (${catalogo.TIPOS[tipo].naipe} ${catalogo.TIPOS[tipo].simbolo})`).join(" e ");

    function alterar() {
      aoAlterar();
    }

    // Cada slot reserva a altura da carta e só monta o conteúdo pesado (3D e SVG) enquanto está perto da área visível.
    function criarSlot(carta, possuida) {
      const slot = criarElemento("div", "carta-slot");
      const reserva = criarElemento("div", "carta-reserva");
      slot.append(reserva);
      montadores.set(slot, (visivel) => {
        if (visivel && !slot.querySelector(".carta-assimilacao")) slot.replaceChildren(...montarSlot(carta, possuida));
        else if (!visivel && slot.querySelector(".carta-assimilacao")) slot.replaceChildren(reserva);
      });
      if (observador) observador.observe(slot);
      else montadores.get(slot)(true);
      return slot;
    }

    function montarSlot(carta, possuida) {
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
      return [elemento, acao];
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
      if (observador) observador.disconnect();
      montadores.clear();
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

    function encerrarDados() {
      rodada += 1;
      limparDados();
      limparDados = () => {};
      palco.hidden = true;
      areaDados.hidden = true;
    }

    function abrirTeste(mensagem) {
      encerrarDados();
      aviso.textContent = mensagem;
      resultadosTeste.replaceChildren();
      pilha.replaceChildren();
      pilha.hidden = true;
      rolar.hidden = false;
      concluir.hidden = true;
      if (typeof simbolosPopups !== "undefined") simbolosPopups.sortear(dialogo);
      if (!dialogo.open) dialogo.showModal();
      rolar.focus();
    }

    function criarCostas(tipo, rotulo) {
      const costas = criarElemento("button", `carta-assimilacao carta-${tipo} carta-costas`);
      costas.type = "button";
      costas.setAttribute("aria-label", rotulo);
      costas.append(criarElemento("span", "carta-costas-simbolo", catalogo.TIPOS[tipo].simbolo));
      return costas;
    }

    function revelar(costas, id) {
      const carta = catalogo.porId(id);
      const elemento = criarCarta(carta, (nivel) => estado.cartas.some((item) => item.id === id && item.niveis.includes(nivel)),
        (nivel, ativo) => {
          estado = definirNivel(estado, id, nivel, ativo);
          alterar();
        }, () => {}, false);
      elemento.classList.add("carta-revelada");
      costas.replaceWith(elemento);
    }

    // As cartas já estão sorteadas; o jogador escolhe às cegas e tudo é revelado ao terminar a última escolha.
    function montarPilhaVisual({ involuntarias, pilha: ids, escolhas }) {
      const escolhidas = [];
      const instrucao = criarElemento("p", "pilha-instrucao");
      instrucao.setAttribute("role", "status");
      instrucao.setAttribute("aria-live", "polite");
      const grupos = criarElemento("div", "pilha-grupos");
      const revelacoes = [];
      const atualizar = () => {
        const faltam = escolhas - escolhidas.length;
        instrucao.textContent = faltam
          ? `Escolha ${faltam} ${faltam === 1 ? "carta" : "cartas"} entre as ${ids.length} da pilha, viradas para baixo.`
          : "Todas as escolhas feitas.";
      };

      function finalizar() {
        const ganhas = [...involuntarias, ...escolhidas];
        ganhas.forEach((id) => {
          if (!estado.cartas.some((carta) => carta.id === id)) estado = adicionar(estado, id);
        });
        revelacoes.forEach(({ costas, id }) => revelar(costas, id));
        grupos.querySelectorAll(".carta-costas").forEach((costas) => {
          costas.classList.add("carta-descartada");
          costas.disabled = true;
        });
        destacados = new Set(ganhas.map((id) => catalogo.porId(id).tipo));
        filtro = "sorteadas";
        resumoTeste.textContent = ganhas.length ? `Último teste: ${ganhas.map((id) => catalogo.porId(id).nome).join(", ")}.`
          : "Último teste: nenhuma carta nova.";
        instrucao.textContent = ganhas.length ? `Cartas reveladas: ${ganhas.length}.` : "Nenhuma carta nova neste teste.";
        statusGaveta.textContent = instrucao.textContent;
        concluir.hidden = false;
        concluir.focus();
        desenhar();
        alterar();
      }

      if (involuntarias.length) {
        const leque = criarElemento("div", "pilha-leque");
        involuntarias.forEach((id) => {
          const costas = criarCostas("inoportuna", "Carta involuntária virada para baixo");
          costas.disabled = true;
          revelacoes.push({ costas, id });
          leque.append(costas);
        });
        const grupo = criarElemento("div", "pilha-grupo");
        grupo.append(criarElemento("h4", "", `Involuntárias (Inoportunas): ${involuntarias.length}`), leque);
        grupos.append(grupo);
      }
      if (ids.length) {
        const leque = criarElemento("div", "pilha-leque");
        const botoes = ids.map((id, posicao) => {
          const costas = criarCostas(catalogo.porId(id).tipo, `Carta ${posicao + 1} de ${ids.length} da pilha, virada para baixo`);
          costas.addEventListener("click", () => {
            if (escolhidas.length >= escolhas) return;
            escolhidas.push(id);
            costas.disabled = true;
            costas.classList.add("carta-escolhida");
            revelacoes.push({ costas, id });
            atualizar();
            if (escolhidas.length === escolhas) {
              botoes.forEach((outro) => { outro.disabled = true; });
              finalizar();
            }
          });
          return costas;
        });
        leque.append(...botoes);
        const grupo = criarElemento("div", "pilha-grupo");
        grupo.append(criarElemento("h4", "", `Pilha de escolha: ${ids.length} cartas`), leque);
        grupos.append(grupo);
      }
      pilha.replaceChildren(instrucao, grupos);
      pilha.hidden = false;
      atualizar();
      if (!escolhas) finalizar();
    }

    function exibirResultados(rolagens) {
      resultadosTeste.replaceChildren(...rolagens.map((rolagem) => {
        const dadosTipo = catalogo.TIPOS[rolagem.tipo];
        const descricao = rolagem.lados === 2 ? "moeda" : `d${rolagem.lados} ${rolagem.indice}/${rolagem.total}`;
        const item = criarElemento("li", `resultado-assimilacao resultado-${rolagem.tipo}`);
        item.append(criarElemento("span", "resultado-naipe", dadosTipo.simbolo),
          criarElemento("strong", "", `${rolagem.nome} (${descricao})`),
          criarElemento("em", "", `${{ baixa: "baixa", media: "média", alta: "alta" }[rolagem.faixa]} → ${dadosTipo.rotulo}`),
          criarElemento("span", "resultado-valor", String(rolagem.valor)));
        return item;
      }));
    }

    function rolarEExibir() {
      const entradas = fontes().filter(({ lados }) => Number.isInteger(lados) && lados >= 2);
      if (!entradas.length) {
        resultadosTeste.replaceChildren(criarElemento("li", "resultado-resumo", "Não foi possível ler Emoção e Aptidão na ficha."));
        return;
      }
      encerrarDados();
      const minha = rodada;
      const rolagens = rolarTeste(entradas, aleatorio);
      rolar.hidden = true;
      resultadosTeste.replaceChildren();
      pilha.replaceChildren();
      pilha.hidden = true;
      const animado = Boolean(animar()) && typeof window !== "undefined" && typeof window.animarDados3D === "function";
      const mostrar = () => {
        if (minha !== rodada) return;
        exibirResultados(rolagens);
        resumoTeste.textContent = "Teste de Assimilação em andamento.";
        montarPilhaVisual(montarPilha(rolagens, estado.cartas.map((carta) => carta.id), aleatorio));
      };
      if (typeof window !== "undefined" && typeof window.animarDados3D === "function") {
        palco.hidden = false;
        areaDados.hidden = false;
        const cenas = rolagens.map(({ lados, valor }) => {
          const canvas = document.createElement("canvas");
          canvas.width = 120;
          canvas.height = 120;
          return { canvas, lados, valor, grupo: 0 };
        });
        limparDados = window.animarDados3D(cenas, animado, { ficha: palco, painel: painelOculto, area: areaDados });
      }
      if (animado) setTimeout(mostrar, 1900);
      else mostrar();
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
    dialogo.addEventListener("close", encerrarDados);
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

  return { NIVEIS, vazio, valido, adicionar, remover, definirNivel, limiarAtingido, classificarDado, rolarTeste, montarPilha, criar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = assimilacoesFicha;
